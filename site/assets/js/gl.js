// One small helper for every 3D scene: sizing, lights, and drawing only while visible.
import * as THREE from "../../vendor/three/three.module.min.js";
import { loop } from "./shell.js";
export { THREE };

export function stage(el, {fov = 35, z = 10, shadows = false} = {}){
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:"high-performance"}); }
  catch { el.insertAdjacentHTML("beforeend", `<div class="tag">This 3D view needs WebGL, which is not available here.</div>`); return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .1, 400);
  camera.position.z = z;
  const pointer = new THREE.Vector2(9, 9);
  el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); pointer.set((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1); });
  el.addEventListener("pointerleave", () => pointer.set(9, 9));
  let draw = () => {};
  const api = { renderer, scene, camera, pointer, size:{w:1,h:1}, onSize:null,
    run(frame){ draw = loop(el, (t, dt) => { frame(t, dt); renderer.render(scene, camera); }); draw(); return draw; } };
  new ResizeObserver(() => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1; api.size = {w,h};
    renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); api.onSize?.(w,h); draw();
  }).observe(el);
  return api;
}
export function lights(scene, {key = 2.4, fill = 1.1, shadows = false} = {}){
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8275, fill));
  const d = new THREE.DirectionalLight(0xffffff, key); d.position.set(4, 8, 6);
  if (shadows){ d.castShadow = true; d.shadow.mapSize.set(1024,1024); const c = d.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; }
  scene.add(d); return d;
}
export const mat = (color, rough = .55, metal = .05) => new THREE.MeshStandardMaterial({color, roughness:rough, metalness:metal});
export function paint(w, h, fn){
  const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function rounded(w, h, d, r){
  const s = new THREE.Shape(), x = -w/2, y = -h/2;
  s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
  const g = new THREE.ExtrudeGeometry(s, {depth:d, bevelEnabled:true, bevelSize:.06, bevelThickness:.06, bevelSegments:4, curveSegments:10});
  g.translate(0,0,-d/2); return g;
}
