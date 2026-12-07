// Effect 1: a fluid cursor reveal drawn on the GPU. A trail of points forms one smooth
// liquid shape (metaballs bent by flowing noise) with a crisp edge, lit like a droplet.
import { loop, still } from "./shell.js";

const N = 26;
const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FRAG = `precision highp float;
varying vec2 uv; uniform sampler2D day, night; uniform vec2 res; uniform float time; uniform vec3 pts[${N}];
vec2 hash(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
  return mix(mix(dot(hash(i),f),dot(hash(i+vec2(1,0)),f-vec2(1,0)),u.x), mix(dot(hash(i+vec2(0,1)),f-vec2(0,1)),dot(hash(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }
float field(vec2 q){
  float s=min(res.x,res.y);
  q += s*.085*vec2(noise(q/s*4.2+vec2(time*.45,0.)), noise(q/s*4.2+vec2(4.7,-time*.4)));
  q += s*.030*vec2(noise(q/s*11.+vec2(-time*.8,2.)), noise(q/s*11.+vec2(7.,time*.7)));
  float f=0.;
  for(int i=0;i<${N};i++){ if(pts[i].z>0.){ vec2 d=q-pts[i].xy; f+=pts[i].z*pts[i].z/(dot(d,d)+1.)*exp(-dot(d,d)/(pts[i].z*pts[i].z*3.4)); } }
  return f;
}
void main(){
  vec2 q=vec2(uv.x,1.-uv.y)*res;
  float f=field(q), e=2.0;
  vec2 g=vec2(field(q+vec2(e,0.))-f, field(q+vec2(0.,e))-f);
  float aa=max(length(g),.004);
  float inside=smoothstep(.55-aa, .55+aa, f);
  float rim=inside*(1.-smoothstep(.55, .95, f));
  vec2 n=length(g)>0.? g/length(g) : vec2(0.);
  vec4 a=texture2D(day, uv + n*vec2(1,-1)*(1.-inside)*smoothstep(.18,.55,f)*.012);
  vec4 b=texture2D(night, uv - n*vec2(1,-1)*rim*.028);
  vec3 c=mix(a.rgb, b.rgb, inside);
  c += rim*rim*(.25+.35*max(0.,dot(-n,vec2(-.6,-.8))))*vec3(1.,.86,.8);
  c = mix(c, vec3(.89,.26,.18), inside*(1.-smoothstep(.55,.62+aa,f)));
  gl_FragColor=vec4(c,1.);
}`;

export function liquid(box, canvas, paintScene){
  const gl = canvas.getContext("webgl", {antialias:false, premultipliedAlpha:false});
  const day = document.createElement("canvas"), night = document.createElement("canvas");
  let W = 1, H = 1, dpr = 1, trail = [], pointer = null, lastMove = -9, ready = false;
  if (!gl){ // no GPU: show the day map, still readable
    const c = canvas.getContext("2d");
    new ResizeObserver(() => { W = canvas.width = box.clientWidth; H = canvas.height = box.clientHeight; paintScene(c, W, H, false); }).observe(box);
    return () => new ResizeObserver(() => {}).observe(box);
  }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n), uRes = U("res"), uTime = U("time"), uPts = U("pts[0]");
  const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D,k,v); return t; };
  const tDay = tex(0), tNight = tex(1); gl.uniform1i(U("day"), 0); gl.uniform1i(U("night"), 1);
  function repaint(){
    dpr = Math.min(1.75, devicePixelRatio || 1); W = box.clientWidth || 1; H = box.clientHeight || 1;
    for (const c of [canvas, day, night]){ c.width = Math.round(W*dpr); c.height = Math.round(H*dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    [[day,tDay,false,0],[night,tNight,true,1]].forEach(([c,t,dark,unit]) => { const g = c.getContext("2d"); g.setTransform(dpr,0,0,dpr,0,0); paintScene(g, W, H, dark); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); });
    gl.uniform2f(uRes, W, H); ready = true; render(performance.now()/1000);
  }
  box.addEventListener("pointermove", e => { const r = box.getBoundingClientRect(); pointer = [e.clientX-r.left, e.clientY-r.top]; lastMove = performance.now()/1000; });
  const head = {x:null, y:null};
  function render(t){
    if (!ready) return;
    const idle = t - lastMove > 2.2 || !pointer;
    const target = idle ? [W*(.55 + .27*Math.sin(t*.47)), H*(.5 + .27*Math.sin(t*.71 + 1.2))] : pointer;
    if (head.x === null){ head.x = target[0]; head.y = target[1]; }
    head.x += (target[0]-head.x)*.2; head.y += (target[1]-head.y)*.2;
    trail.push({x:head.x, y:head.y, born:t});
    trail = trail.filter(p => t - p.born < 1.05);
    const R = Math.min(W,H)*.15, arr = new Float32Array(N*3);
    // lead blob, slow satellites and a fading wake
    arr.set([head.x, head.y, R*(still ? 1.7 : 1)], 0);
    for (let i = 1; i < 5; i++){ const a = t*(.9+i*.23) + i*1.7; arr.set([head.x + Math.cos(a)*R*.85, head.y + Math.sin(a*1.31)*R*.7, R*.4], i*3); }
    const wake = N - 5;
    for (let i = 0; i < wake && trail.length; i++){ const p = trail[Math.floor(i/wake*(trail.length-1))], age = (t-p.born)/1.05; arr.set([p.x, p.y, R*.62*Math.pow(Math.max(0,1-age),1.3)], (i+5)*3); }
    gl.uniform1f(uTime, t); gl.uniform3fv(uPts, arr); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return () => { new ResizeObserver(repaint).observe(box); loop(box, render); repaint(); };
}
