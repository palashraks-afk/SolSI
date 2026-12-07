// Motion layer for the reel-design branch. Every effect taken from the twelve reference
// reels lives here, grouped by page, in the site's own colours and type.
// research/reel-effects.md says which reel each one came from.
import { still, loop, progress, load } from "./shell.js";
import { ITEMS, ALL, icon } from "./icons.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const make = (tag, cls, html = "") => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const clamp = v => Math.min(1, Math.max(0, v));
const hover = matchMedia("(hover:hover)").matches;
const RED = "#E4432D", INK = "#15181B", PAPER = "#F6F2E9", OPEN = "#0F7A55";

const RUNNER = `<svg width="22" height="22" viewBox="0 0 24 24" fill="#15181B" aria-hidden="true"><circle cx="15" cy="4" r="2.4"/><path d="M9.5 8.2 13 7l3 2.8 3.2.9-.6 2-4-1.1-1.5-1.4-1.6 3.7 3 2.6-.8 5.5-2.2-.3.5-4.4-3.4-2.6-1.8 4.3-4 .4-.2-2.2 3-.4 2.4-6.3-1.8.8-1.1 2.9-2-.8 1.6-4z"/></svg>`;
/** Runs fn once for the element, the first time it is on screen. */
function seen(el, fn, threshold = 0){
  if (!el) return;
  new IntersectionObserver(([e], o) => { if (e.isIntersecting){ o.disconnect(); fn(el); } }, {threshold}).observe(el);
}
/** Calls fn now and after every change inside el (page scripts render late). */
function watch(el, fn){
  if (!el) return;
  const o = new MutationObserver(() => { o.disconnect(); fn(el); o.observe(el, {childList:true, subtree:true}); });
  fn(el); o.observe(el, {childList:true, subtree:true});
}
function canvas(el, draw){
  const c = el.appendChild(document.createElement("canvas")), g = c.getContext("2d");
  let W = 1, H = 1;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = el.clientWidth || 1; H = el.clientHeight || 1; c.width = W*d; c.height = H*d; g.setTransform(d,0,0,d,0,0); };
  size();
  const once = loop(el, (t, dt) => draw(g, W, H, t, dt));
  new ResizeObserver(() => { size(); once(); }).observe(el);
  const pointer = {x:-999, y:-999};
  el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); pointer.x = e.clientX-r.left; pointer.y = e.clientY-r.top; });
  el.addEventListener("pointerleave", () => { pointer.x = pointer.y = -999; });
  return {c, pointer};
}

/* ---------- motion engine: springs for pointers, gliding for scroll ---------- */
const jobs = new Set();
let ticking = false, before = 0;
function frame(now){
  const dt = Math.min(1/30, (now - before)/1000 || 1/60); before = now;
  for (const job of jobs) if (job(dt) === false) jobs.delete(job);
  ticking = jobs.size > 0; if (ticking) requestAnimationFrame(frame);
}
function animate(job){ jobs.add(job); if (!ticking){ ticking = true; before = performance.now(); requestAnimationFrame(frame); } }
/** A mass on a spring. set(target) moves toward it with a little overshoot and settles. */
function spring(apply, values, stiffness = 170, damping = 17){
  const x = values.slice(), v = values.map(() => 0), goal = values.slice();
  const job = dt => {
    let moving = false;
    for (let i = 0; i < x.length; i++){
      v[i] += ((goal[i] - x[i])*stiffness - v[i]*damping)*dt; x[i] += v[i]*dt;
      if (Math.abs(v[i]) > .004 || Math.abs(goal[i] - x[i]) > .004) moving = true;
    }
    apply(x, v); return moving;
  };
  return (...next) => { next.forEach((n,i) => goal[i] = n); animate(job); };
}
/** Scroll-linked values that ease toward the scroll position instead of jumping with it. */
function scrub(el, read, apply, rate = 8){
  let at = null;
  const once = loop(el, (t, dt) => { const goal = read(); at = at === null || still ? goal : at + (goal - at)*(1 - Math.exp(-rate*dt)); apply(at); });
  once();
}
/** Buttons lean toward the cursor and spring back. */
function magnetic(){
  if (!hover || still) return;
  const made = new WeakMap();
  const to = (b, x, y) => { let s = made.get(b); if (!s) made.set(b, s = spring(([a,c]) => b.style.translate = `${a}px ${c}px`, [0,0], 260, 15)); s(x, y); };
  document.addEventListener("pointermove", e => { const b = e.target.closest?.("main .btn, .peak .btn"); if (!b || b.disabled) return; const r = b.getBoundingClientRect(); to(b, (e.clientX - r.x - r.width/2)*.18, (e.clientY - r.y - r.height/2)*.3); });
  document.addEventListener("pointerout", e => { const b = e.target.closest?.("main .btn, .peak .btn"); if (b && !b.contains(e.relatedTarget)) to(b, 0, 0); });
}

/* ================= shared by every page ================= */
let toastBox;
export function toast(text){
  toastBox ||= document.body.appendChild(make("div", "toasts"));
  toastBox.setAttribute("role", "status");
  const t = toastBox.appendChild(make("div", "toast")); t.textContent = text;
  let left = 3200, from, id;
  const run = () => { from = Date.now(); id = setTimeout(() => t.remove(), left); };
  t.onpointerenter = () => { clearTimeout(id); left -= Date.now() - from; };   // pauses while read
  t.onpointerleave = run; run();
}

/** Kinetic type: letters rise into place. Words stay whole and stay readable to screen readers. */
function rise(h){
  if (still || !h || h.dataset.rise) return;
  h.dataset.rise = "1";
  h.setAttribute("aria-label", h.textContent);
  let i = 0;
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 1) return walk(n);
    const parts = n.textContent.split(/(\s+)/).map(w => {
      if (!w.trim()) return document.createTextNode(w);
      const word = make("span", "kw"); word.setAttribute("aria-hidden", "true");
      for (const ch of w){ const s = word.appendChild(make("span", "kl")); s.textContent = ch; s.style.setProperty("--i", i++); }
      return word;
    });
    n.replaceWith(...parts);
  });
  walk(h);
  seen(h, () => h.classList.add("up"));
}

function countUp(el){
  const text = el.textContent, m = text.match(/^(\d[\d,]*\.?\d*)/);
  if (still || !m) return;
  const to = parseFloat(m[1].replace(/,/g,"")), places = (m[1].split(".")[1] || "").length, rest = text.slice(m[1].length);
  const start = performance.now();
  const tick = now => {
    const k = clamp((now-start)/900), v = to*(1-Math.pow(1-k,3));
    el.textContent = v.toLocaleString("en-US", {minimumFractionDigits:places, maximumFractionDigits:places}) + rest;
    if (k < 1) requestAnimationFrame(tick); else el.textContent = text;
  };
  requestAnimationFrame(tick);
}

function everywhere(page){
  magnetic();
  // kinetic type on headings; the emergency page keeps its heading still
  if (page !== "index.html") $$("main h1, main h2").filter(h => !h.id && !h.closest(".panel,.steps")).forEach(rise);
  // grainy warm glow behind page openings
  const first = $("main > section.block");
  if (first && page !== "index.html") first.classList.add("glow");
  // overshoot pop-in for cards
  if (!still) $$(".card, .stat").forEach((c,i) => { c.classList.add("pop"); c.style.setProperty("--d", (i%4)*70+"ms"); seen(c, () => c.classList.add("in")); });
  // footer: the cursor uncovers a hidden line
  const foot = $("footer");
  if (foot && page !== "find.html" && page !== "improve.html"){
    const lid = make("div", "reveal", `<span>Fastest Reach</span><span class="lit" aria-hidden="true">Reach what opens.</span>`);
    foot.prepend(lid);
    const light = spring(([x,y]) => { lid.style.setProperty("--x", x+"px"); lid.style.setProperty("--y", y+"px"); }, [-300, 40], 140, 18);
    const move = e => { const r = lid.getBoundingClientRect(); light(e.clientX-r.left, e.clientY-r.top); };
    lid.addEventListener("pointermove", move); lid.addEventListener("pointerdown", move);
  }
}

/* five start lights: used while something loads */
const lights = (label) => `<div class="lights" role="status" aria-label="${label}">${"<i></i>".repeat(5)}<span>${label}</span></div>`;

/* ================= Help: calm on purpose ================= */
function help(){
  const card = $("#card");
  watch(card, () => {
    const ol = $(".steps ol", card);
    if (!ol || ol.dataset.lights) return;
    ol.dataset.lights = "1";
    const items = $$("li", ol);
    const bar = make("div", "progress", items.map(() => "<i></i>").join("") + `<span>Tap a step when it is done</span>`);
    ol.before(bar);
    items.forEach((li,i) => {
      li.tabIndex = 0; li.setAttribute("role", "checkbox"); li.setAttribute("aria-checked", "false");
      const tick = () => {
        const on = li.classList.toggle("done"); li.setAttribute("aria-checked", String(on));
        bar.children[i].classList.toggle("on", on);
        const n = $$("li.done", ol).length;
        $("span", bar).textContent = n === items.length ? "All done. Stay with them." : `${n} of ${items.length} done`;
      };
      li.addEventListener("click", tick);
      li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); tick(); } });
    });
  });
  const input = $("#words");
  if (input && !still){                       // typewriter examples
    const lines = ["my dad fell and is not breathing", "her lips are swelling after peanuts", "deep cut, lots of blood", "he is choking"];
    let l = 0, c = 0, dir = 1, wait = 0;
    setInterval(() => {
      if (document.activeElement === input || input.value || wait-- > 0) return;
      c += dir; input.placeholder = "Or type it: " + lines[l].slice(0, c);
      if (c >= lines[l].length){ dir = -1; wait = 22; }
      if (c <= 0){ dir = 1; l = (l+1) % lines.length; }
    }, 70);
  }
}

/* ================= Find ================= */
/** Draws a route line and sends a runner with a trail along it. Called by find.js. */
export function route(path, color, delay){
  if (still || !path?.getTotalLength) return;
  const len = path.getTotalLength(); if (!len) return;
  const dash = path.getAttribute("stroke-dasharray");
  path.removeAttribute("stroke-dasharray");
  const a = path.animate([{strokeDasharray:`${len} ${len}`, strokeDashoffset:len}, {strokeDasharray:`${len} ${len}`, strokeDashoffset:0}], {duration:900, delay, easing:"ease-in-out", fill:"backwards"});
  a.onfinish = () => { if (dash) path.setAttribute("stroke-dasharray", dash); };
  const svg = path.ownerSVGElement;
  const dots = [0,1,2,3,4].map(i => { const c = document.createElementNS("http://www.w3.org/2000/svg","circle"); c.setAttribute("r", 7-i); c.setAttribute("fill", color); c.setAttribute("opacity", 1-i*.19); c.setAttribute("stroke", i ? "none" : "#fff"); c.setAttribute("stroke-width", 2); svg.append(c); return c; });
  const start = performance.now() + delay;
  const tick = now => {
    if (!path.isConnected) return dots.forEach(d => d.remove());
    dots.forEach((d,i) => { const k = ((Math.max(0, now-start)/2600) - i*.018 + 1) % 1, p = path.getPointAtLength(k*path.getTotalLength()); d.setAttribute("cx", p.x); d.setAttribute("cy", p.y); });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Impact rings where the person needing help is placed. */
export function impact(map, latlng){
  if (still) return;
  const p = map.latLngToContainerPoint(latlng), box = map.getContainer();
  for (let i = 0; i < 3; i++){
    const r = box.appendChild(make("div", "ripple")); r.style.cssText = `left:${p.x}px;top:${p.y}px;animation-delay:${i*130}ms`;
    setTimeout(() => r.remove(), 1400);
  }
  box.animate([{transform:"none"},{transform:"translate(4px,-2px)"},{transform:"translate(-3px,2px)"},{transform:"none"}], {duration:200});
}
function find(){
  const out = $("#out"); let said = "";
  watch(out, () => {
    if (out.firstElementChild?.textContent === "Loading…"){ out.innerHTML = lights("Reading the map records"); return; }
    $$(".versus b, .verdict .big", out).forEach(b => { if (!b.dataset.c){ b.dataset.c = "1"; countUp(b); } });
    $$("ol.route li", out).forEach((li,i) => { if (!li.dataset.c){ li.dataset.c = "1"; li.classList.add("slide"); li.style.setProperty("--d", i*90+"ms"); } });
  });
  const select = $("#area");
  const dots = new MutationObserver(() => {
    const name = select.selectedOptions[0]?.textContent;
    if (name && name !== said && !$(".lights", out)){ said = name; toast(`Records loaded: ${name}`); }
  });
  dots.observe(out, {childList:true});
}

/* ================= Improve ================= */
function improve(){
  const out = $("#out"), map = $("#map");
  watch(out, () => {
    if (/Working it out/.test(out.firstElementChild?.textContent || "")){ out.innerHTML = lights("Working it out"); return; }
    const big = $(".verdict .big", out);
    if (big && !big.dataset.c){
      big.dataset.c = "1";
      const share = parseFloat(big.textContent) / 100;
      if (big.textContent.includes("%")){                 // radial dial
        const ring = make("div", "dial", `<svg viewBox="0 0 120 120">${[...Array(40)].map((_,i) => `<line x1="60" y1="6" x2="60" y2="18" transform="rotate(${i*9} 60 60)" style="--d:${i*18}ms" class="${i/40 < share ? "on" : ""}"/>`).join("")}</svg>`);
        big.before(ring); ring.append(big);
      }
      countUp(big);
    }
  });
  if (still || !map) return;
  const circle = e => {                                    // mask transition: the new layer opens in a circle
    const pane = $(".leaflet-overlay-pane", map); if (!pane) return;
    const r = map.getBoundingClientRect(), b = e.target.getBoundingClientRect();
    pane.animate([{clipPath:"circle(0% at 0 50%)"},{clipPath:"circle(200% at 0 50%)"}], {duration:900, easing:"ease-out"});
  };
  $("#layer").addEventListener("click", e => { if (e.target.closest("button")) requestAnimationFrame(() => circle(e)); });
  const pixels = () => {                                   // pixel dissolve when the area changes
    const veil = map.appendChild(make("div", "pixels"));
    veil.innerHTML = [...Array(96)].map(() => `<i style="--d:${Math.random()*600|0}ms"></i>`).join("");
    setTimeout(() => veil.remove(), 1200);
  };
  $("#area").addEventListener("change", pixels); $("#here").addEventListener("click", pixels);
}

/* ================= About ================= */
function about(){
  $$(".stat strong").forEach(s => seen(s, () => setTimeout(() => countUp(s), 120), .6));

  const lede = $(".hero .lede");                          // rebus: pictures inside the sentence
  if (lede) lede.innerHTML = `Fastest Reach works out which lifesaving item <span class="rebus">${icon("aed",22)}${icon("naloxone",22)}${icon("bleed",22)}</span> you can actually get to, and sends two helpers <span class="rebus">${RUNNER}${RUNNER}</span> different ways when nobody knows.`;

  const copy = $(".hero-copy");                           // items that drift away from the cursor
  if (copy && hover && !still){
    const spots = [["aed",78,12],["naloxone",88,40],["epinephrine",72,74],["bleed",90,84],["lifering",62,6]];
    const floats = spots.map(([k,x,y]) => { const f = copy.appendChild(make("div", "float", icon(k,34))); f.style.cssText = `left:${x}%;top:${y}%`; return {f, x:0, y:0, to:spring(([a,b]) => f.style.translate = `${a}px ${b}px`, [0,0], 90, 9)}; });
    copy.addEventListener("pointermove", e => floats.forEach(o => {
      const r = o.f.getBoundingClientRect(), dx = r.x+17-e.clientX - o.x, dy = r.y+17-e.clientY - o.y, d = Math.hypot(dx,dy), push = d < 150 ? (150-d)*.6 : 0;
      o.x = dx/(d||1)*push; o.y = dy/(d||1)*push; o.to(o.x, o.y);
    }));
  }

  const strip = $("#strip")?.parentElement;               // image trail: item icons follow the cursor
  if (strip && hover && !still){
    let last = [0,0], n = 0; const keys = Object.keys(ALL);
    strip.addEventListener("pointermove", e => {
      if (e.target.closest(".item") || Math.hypot(e.clientX-last[0], e.clientY-last[1]) < 70) return;
      last = [e.clientX, e.clientY];
      const r = strip.getBoundingClientRect(), t = strip.appendChild(make("div", "trail", icon(keys[n++ % keys.length], 40)));
      t.style.cssText = `left:${e.clientX-r.left}px;top:${e.clientY-r.top}px`;
      setTimeout(() => t.remove(), 800);
    });
  }

  const look = $$("section.block").find(s => $("a.card", s));
  if (look){
    // a wall of tiles that keep flipping, one for each kind of place
    const keys = Object.keys(ALL), wall = make("div", "wall");
    wall.setAttribute("aria-hidden", "true");
    wall.innerHTML = [...Array(20)].map((_,i) => { const a = keys[i%keys.length], b = keys[(i*3+4)%keys.length];
      return `<div class="flipper"><div style="--c:${ALL[a].color}">${icon(a,38,"#fff")}</div><div class="back">${icon(b,38)}</div></div>`; }).join("");
    look.before(wall);
    if (!still) loop(wall, (() => { let wait = 0; return (t, dt) => { if ((wait -= dt) > 0) return; wait = .35; wall.children[Math.random()*wall.children.length|0].classList.toggle("turned"); }; })());
    // cards start burst apart and gather as they arrive
    const cards = $$("a.card", look);
    if (!still) scrub(look, () => clamp((innerHeight - look.getBoundingClientRect().top) / (innerHeight*.75)), p => {
      const e = (1-p)*(1-p);
      cards.forEach((c,i) => { const a = i*2.4; c.style.translate = `${Math.cos(a)*260*e}px ${Math.sin(a)*190*e}px`; c.style.rotate = `${(i-2)*12*e}deg`; c.style.scale = 1 - e*.25; });
    });
  }

  const dust = $("#dust");
  if (dust){
    const word = dust.appendChild(make("div", "behind", "REACH")); word.setAttribute("aria-hidden", "true");
    if (!still) scrub(dust, () => dust.getBoundingClientRect().top/innerHeight, p => { word.style.translate = `${p*24}vw 0`; }, 5);
    // a crack that tears open into the next section
    const crack = make("div", "crack", `<i></i><b></b>`); dust.after(crack);
    scrub(crack, () => still ? 1 : clamp((innerHeight*.85 - crack.getBoundingClientRect().top)/(innerHeight*.4)), p => crack.style.setProperty("--open", p));
  }

  // the ending: a red field floods in around one action
  const main = $("main"), end = make("section", "peak", `<div class="stick"><div class="flood"></div><div class="words">${icon("aed",90,"#fff")}<h2>Reach what opens.</h2><a class="btn" href="find.html">Try it on a real map</a></div></div>`);
  main.append(end);
  scrub(end, () => still ? 1 : clamp(progress(end)*1.5), p => end.style.setProperty("--p", p), 6);
}

/* ================= How it works ================= */
function how(){
  const intro = $("main > section.block");
  if (intro){
    const h = $("h1", intro);
    if (h && !still){ h.removeAttribute("data-rise"); h.textContent = h.getAttribute("aria-label") || h.textContent; h.classList.add("slit"); seen(h, () => h.classList.add("up")); }   // slit reveal
    // the pin redrawn in characters, lit by the pointer
    const art = intro.appendChild(make("div", "ascii")); art.setAttribute("aria-hidden", "true");
    const mask = document.createElement("canvas"); mask.width = 40; mask.height = 44;
    const m = mask.getContext("2d");
    m.fillStyle = "#f00"; m.fill(new Path2D("M20 1C10 1 3 8 3 17c0 12 14 23 17 26 3-3 17-14 17-26C37 8 30 1 20 1Z"));
    m.fillStyle = "#0f0"; m.fill(new Path2D("M23 6 11 22h7l-3 11 13-17h-8Z"));
    const px = m.getImageData(0,0,40,44).data, set = " .:-=+*#%@";
    const a = canvas(art, (g,W,H,t) => {
      g.clearRect(0,0,W,H); const s = Math.min(W/40, H/44); g.font = `600 ${s*1.25}px 'IBM Plex Mono', monospace`;
      for (let y = 0; y < 44; y++) for (let x = 0; x < 40; x++){
        const i = (y*40+x)*4; if (px[i+3] < 90) continue;
        const bolt = px[i+1] > px[i], d = Math.hypot(x*s - a.pointer.x, y*s - a.pointer.y);
        const v = clamp(.5 + .35*Math.sin(x*.4 + y*.3 - t*2.4) + (d < 70 ? (70-d)/90 : 0));
        g.fillStyle = bolt ? INK : RED; g.fillText(set[Math.max(1, v*(set.length-1)|0)], x*s, y*s+s);
      }
    });
  }

  const night = $("#genie")?.parentElement, list = night && $("ol", night);
  if (list){                                              // line draw, driven by scroll
    const draw = make("div", "linedraw", `<svg viewBox="0 0 760 90" aria-hidden="true"><path d="M20 45H190C250 45 250 12 320 12S400 78 470 78 540 45 600 45H740"/>${[20,320,470,740].map((x,i) => `<circle cx="${x}" cy="${[45,12,78,45][i]}" r="10"/>`).join("")}</svg>`);
    list.before(draw);
    const path = $("path", draw), len = 820;
    path.style.strokeDasharray = len;
    scrub(draw, () => still ? 1 : clamp((innerHeight - draw.getBoundingClientRect().top)/(innerHeight*.6)), k => { path.style.strokeDashoffset = len*(1-k); $$("circle", draw).forEach((c,i) => c.classList.toggle("on", k > i/3.4)); });
  }

  const last = $$("main > section.block").at(-1);
  if (night && last){
    // gravity well: a grid that bends toward the pointer, then you zoom through the door
    const well = make("section", "well", `<div class="stick"><div class="zoom">DOOR</div><p>Everything bends toward the door that opens.</p></div>`);
    last.before(well);
    const stick = $(".stick", well);
    const g0 = canvas(stick, (g,W,H,t) => {
      g.clearRect(0,0,W,H); g.strokeStyle = "#F6F2E933"; g.lineWidth = 1;
      const p = g0.pointer.x < 0 ? {x:W/2 + Math.cos(t*.7)*W*.22, y:H/2 + Math.sin(t*1.1)*H*.2} : g0.pointer;
      const bend = (x,y) => { const dx = p.x-x, dy = p.y-y, k = Math.exp(-(dx*dx+dy*dy)/(2*150*150))*.72; return [x+dx*k, y+dy*k]; };
      const line = (ax,ay,bx,by) => { g.beginPath(); for (let i = 0; i <= 40; i++){ const [x,y] = bend(ax+(bx-ax)*i/40, ay+(by-ay)*i/40); i ? g.lineTo(x,y) : g.moveTo(x,y); } g.stroke(); };
      for (let x = 0; x <= W+44; x += 44) line(x,0,x,H);
      for (let y = 0; y <= H+44; y += 44) line(0,y,W,y);
      g.fillStyle = "#3FE0A1"; g.beginPath(); g.arc(p.x,p.y,9,0,7); g.fill();
    });
    g0.c.className = "grid";
    scrub(well, () => still ? 0 : clamp(progress(well)), p => well.style.setProperty("--z", p), 5);
  }

  if (last){
    // text wraps around a shape that moves and changes shape as you scroll
    const lede = $(".lede", last);
    if (lede){
      const wrap = make("div", "wraps"), blob = make("div", "morph", icon("aed",56,"#fff"));
      const text = make("p", "", `${lede.textContent} The dispatcher can see things this page cannot. Do what they say, even when it differs from what a map suggested. A second helper can run while you stay, and that is when the order of places matters: one goes to the near door that may be shut, the other to the farther one that is listed open all night.`);
      wrap.append(blob, text); lede.replaceWith(wrap);
      scrub(wrap, () => still ? .5 : clamp((innerHeight - wrap.getBoundingClientRect().top)/(innerHeight*.9)), k => { wrap.style.setProperty("--k", k); blob.dataset.s = Math.min(3, k*4|0); });
    }
  }
}

/* ================= The kit ================= */
function kit(){
  const head = $("main > section.block");
  if (head){                                              // stacked 3D lettering that changes word
    const words = ["AED","NALOXONE","EPIPEN","TOURNIQUET"], w = head.appendChild(make("div", "stackword"));
    w.setAttribute("aria-hidden", "true");
    const colors = [RED, "#2456C9", "#C98A0B", OPEN];
    let i = -1;
    const next = () => { i = (i+1)%4; w.style.setProperty("--c", colors[i]); w.innerHTML = [...words[i]].map((c,j) => `<span style="--i:${j}">${c}</span>`).join(""); };
    next(); if (!still) loop(w, (() => { let wait = 2.2; return (t,dt) => { if ((wait -= dt) <= 0){ wait = 2.2; next(); } }; })());
  }

  const split = $("#flipwrap"), cyl = $("#cyl")?.parentElement;
  const entries = Object.entries(ITEMS);

  if (split){
    // record shelf: hover lifts a sleeve and the disc slides out
    const shelf = make("section", "block shelfwrap", `<h2>Pull one off the shelf.</h2><div class="shelf">${entries.map(([k,v]) =>
      `<a class="record" href="index.html#${k}" style="--c:${v.color}"><span class="disc">${icon(k,34)}</span><span class="sleeve">${icon(k,64,"#fff")}<b>${v.name}</b></span></a>`).join("")}</div>`);
    split.before(shelf); rise($("h2", shelf));

    // holographic foil cards that tilt, with a light sweep, behind fluted glass
    const foil = make("section", "block foilwrap", `<h2>Tilt a card.</h2><div class="foils">${entries.map(([k,v]) =>
      `<a class="foilcard" href="index.html#${k}" style="--c:${v.color}">${icon(k,96,"#fff")}<b>${v.short}</b><small>${v.use}</small></a>`).join("")}</div>
      <div class="flutes"><div class="blob">${icon("aed",150,"#fff")}</div><div class="pane">${"<i></i>".repeat(18)}</div><p>Behind ribbed glass: you can see something is there, not whether you can get it. That is a record with no hours.</p></div>`);
    split.after(foil); rise($("h2", foil));
    $$(".foilcard", foil).forEach(c => {
      const tilt = spring(([x,y,s]) => { c.style.setProperty("--x", x*100+"%"); c.style.setProperty("--y", y*100+"%"); c.style.transform = `perspective(700px) rotateY(${(x-.5)*28}deg) rotateX(${(.5-y)*28}deg) scale(${s})`; }, [.5,.5,1], 190, 13);
      c.addEventListener("pointermove", e => { if (still) return; const r = c.getBoundingClientRect(); tilt((e.clientX-r.left)/r.width, (e.clientY-r.top)/r.height, 1.05); });
      c.addEventListener("pointerleave", () => tilt(.5, .5, 1));
    });

    // glitch, shake and shatter when the device is locked
    $("#states").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || still || b.dataset.v !== "2") return;
      const title = $("#fliptitle"), stageEl = $("#flip");
      title.classList.remove("glitch"); void title.offsetWidth; title.classList.add("glitch"); title.dataset.t = "Locked";
      split.animate([0,-14,12,-9,6,-3,0].map(x => ({transform:`translateX(${x}px)`})), {duration:420});
      const glass = stageEl.appendChild(make("div", "shatter"));
      glass.innerHTML = [...Array(22)].map((_,i) => { const x = (i%6)*17 + Math.random()*8, y = (i/6|0)*25 + Math.random()*8;
        return `<i style="left:${x}%;top:${y}%;--dx:${(x-50)*(2+Math.random()*3)}px;--dy:${(y-30)*(3+Math.random()*4)}px;--r:${Math.random()*260-130}deg;clip-path:polygon(${Math.random()*40}% 0,100% ${Math.random()*50}%,${40+Math.random()*60}% 100%,0 ${50+Math.random()*50}%)"></i>`; }).join("");
      setTimeout(() => glass.remove(), 900);
    });
  }

  if (cyl){
    // bookshelf: a spine opens into a full page
    const all = Object.entries(ALL);
    const books = make("section", "block bookwrap", `<h2>Every place on the shelf.</h2><div class="books">${all.map(([k,v],i) =>
      `<button type="button" data-k="${k}" style="--c:${v.color};--h:${210 + (i*37)%70}px">${icon(k,28,"#fff")}<span>${v.name}</span></button>`).join("")}</div>`);
    cyl.after(books); rise($("h2", books));
    const dialog = document.body.appendChild(make("dialog", "page"));
    $(".books", books).addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      const k = b.dataset.k, v = ALL[k], r = b.getBoundingClientRect();
      dialog.style.setProperty("--c", v.color);
      dialog.innerHTML = `<form method="dialog"><button class="btn">Close</button></form>${icon(k,140,"#fff")}<h2>${v.name}</h2><p>${v.use || "Mapped in public records. The model was never trained or tested on this kind of place."}</p><div class="row"><a class="btn" href="find.html?item=${k}">Find one on the map</a>${ITEMS[k] ? `<a class="btn" href="index.html#${k}">Open the first-aid card</a>` : ""}</div>`;
      dialog.showModal();
      if (!still) dialog.animate([{clipPath:`inset(${r.top}px ${innerWidth-r.right}px ${innerHeight-r.bottom}px ${r.left}px round 8px)`},{clipPath:"inset(0px 0px 0px 0px round 0px)"}], {duration:520, easing:"cubic-bezier(.7,0,.2,1)"});
    });
  }
}

/* ================= Results ================= */
const FONT5 = {"0":"111101101101111","1":"010110010010111","2":"111001111100111","3":"111001111001111","4":"101101111001001","5":"111100111001111","6":"111100111101111","7":"111001001001001","8":"111101111101111","9":"111101111001111",",":"000000000010100"};
async function results(){
  const tests = $("#tests")?.parentElement, cmp = $("#c-block");
  const world = await load("world/sample").catch(() => null);

  if (world && cmp){
    // spinning globe of real devices, with the total written in dot type
    const sec = make("section", "globewrap", `<div class="text"><p class="eyebrow" style="color:#ff8c78">The map we learned from</p><div class="dots" role="img" aria-label="${world.total.toLocaleString("en-US")}"></div><p>defibrillators in public map records. A sample of ${world.points.length.toLocaleString("en-US")} is on the globe. Green ones are listed open all night. Drag to turn it.</p></div><div class="globe"></div>`);
    cmp.before(sec);
    const dots = $(".dots", sec);
    dots.innerHTML = [...world.total.toLocaleString("en-US")].map((ch,n) => `<span>${[...FONT5[ch]].map((v,i) => `<i class="${v === "1" ? "on" : ""}" style="--d:${n*70 + i*22}ms"></i>`).join("")}</span>`).join("");
    seen(dots, () => dots.classList.add("in"));
    const pts = world.points.map(([lat,lon,all]) => { const a = lat*Math.PI/180, o = lon*Math.PI/180; return [Math.cos(a)*Math.sin(o), Math.sin(a), Math.cos(a)*Math.cos(o), all]; });
    let spin = -.2, v = .16, grab = null;
    const box = $(".globe", sec);
    canvas(box, (g,W,H,t,dt) => {
      if (grab === null){ v += (.16 - v)*dt; spin += still ? 0 : v*dt; }
      g.clearRect(0,0,W,H);
      const R = Math.min(W,H)*.45, cx = W/2, cy = H/2, tilt = .62, ct = Math.cos(tilt), st = Math.sin(tilt), cs = Math.cos(spin), sn = Math.sin(spin);
      const halo = g.createRadialGradient(cx,cy,R*.8,cx,cy,R*1.18); halo.addColorStop(0,"#E4432D00"); halo.addColorStop(.5,"#E4432D40"); halo.addColorStop(1,"#E4432D00");
      g.fillStyle = halo; g.beginPath(); g.arc(cx,cy,R*1.18,0,7); g.fill();
      const ball = g.createRadialGradient(cx-R*.4,cy-R*.45,R*.1,cx,cy,R); ball.addColorStop(0,"#24303f"); ball.addColorStop(1,"#111821");
      g.fillStyle = ball; g.beginPath(); g.arc(cx,cy,R,0,7); g.fill();
      g.strokeStyle = "#F6F2E916"; g.lineWidth = 1;
      const trace = point => { g.beginPath(); let pen = false; for (let i = 0; i <= 90; i++){ const [la,lo] = point(i/90), x = Math.cos(la)*Math.sin(lo+spin), z = Math.cos(la)*Math.cos(lo+spin), y = Math.sin(la); if (y*st + z*ct < 0){ pen = false; continue; } const X = cx + x*R, Y = cy - (y*ct - z*st)*R; pen ? g.lineTo(X,Y) : g.moveTo(X,Y); pen = true; } g.stroke(); };
      for (let m = 0; m < 12; m++) trace(k => [-Math.PI/2 + k*Math.PI, m*Math.PI/6]);
      for (let q = -2; q <= 2; q++) trace(k => [q*Math.PI/6, k*Math.PI*2]);
      for (const [x,y,z,all] of pts){
        const X = x*cs + z*sn, Z = z*cs - x*sn, Y = y*ct - Z*st, depth = y*st + Z*ct;
        if (depth < 0) continue;
        g.fillStyle = all ? "#3FE0A1" : "#F6F2E9"; g.globalAlpha = .25 + depth*.7;
        g.fillRect(cx + X*R, cy - Y*R, 2.2, 2.2);
      }
      g.globalAlpha = 1;
    });
    box.addEventListener("pointerdown", e => { grab = e.clientX; box.setPointerCapture(e.pointerId); });
    box.addEventListener("pointermove", e => { if (grab !== null){ const d = e.clientX - grab; grab = e.clientX; spin += d*.006; v = d*.2; } });
    box.addEventListener("pointerup", () => grab = null);
  }

  // bar race: the models shuffle in, then sort themselves
  watch($("#cmp-chart"), chart => {
    const rows = $$(".line", chart);
    if (!rows.length || chart.dataset.race || still) return;
    chart.dataset.race = "1";
    const sorted = [...rows], mixed = [...rows].sort(() => Math.random()-.5);
    chart.append(...mixed);
    seen(chart, () => setTimeout(() => {
      const from = new Map(mixed.map(r => [r, r.getBoundingClientRect().top]));
      chart.append(...sorted);
      sorted.forEach((r,i) => r.animate([{transform:`translateY(${from.get(r) - r.getBoundingClientRect().top}px)`},{transform:"none"}], {duration:900, delay:i*30, easing:"cubic-bezier(.7,0,.2,1)", fill:"backwards"}));
    }, 700), .35);
  });

  // 3D bars: where the chosen model is strong and weak
  const after = await load("after").catch(() => null);
  if (after && $("#a-table")){
    const bars = make("div", "iso", after.regions.map((r,i) => `<div style="--h:${(r.model.balanced_accuracy-.5)/.5};--d:${i*60}ms" class="${r.model.balanced_accuracy < .7 ? "weak" : ""}"><b>${Math.round(r.model.balanced_accuracy*100)}%</b><i></i><span>${r.region}</span></div>`).join(""));
    const note = make("p", "small", "Model balanced accuracy by region. The floor of the chart is 50%, which is a coin toss.");
    $("#a-table").parentElement.before(bars, note);
    seen(bars, () => bars.classList.add("in"), .3);
  }

  // headings that resolve from blocks
  $$("#c-block h2, #a-block h2, #k-block h2").forEach(h => {
    if (still) return;
    const text = h.textContent; h.setAttribute("aria-label", text);
    h.removeAttribute("data-rise");
    h.textContent = text;
    seen(h, () => {
      let k = 0;
      const id = setInterval(() => {
        k += 1.4;
        h.textContent = [...text].map((c,i) => i < k || c === " " ? c : "▓▒░█"[Math.random()*4|0]).join("");
        if (k >= text.length){ clearInterval(id); h.textContent = text; }
      }, 40);
    }, .8);
  });
  watch(tests, () => $$(".test", tests).forEach((t,i) => { if (!t.dataset.c && !still){ t.dataset.c = "1"; t.classList.add("pop"); t.style.setProperty("--d", i*120+"ms"); seen(t, () => t.classList.add("in")); } }));
}

/* ================= Field check ================= */
function field(){
  const list = $("#list"), form = $("#form");
  let count = null;
  watch(list, () => {
    const n = list.children.length;
    if (count !== null && n > count){ toast("Saved in this browser"); burst($("#add")); }
    count = n;
    $$("button[data-i]", list).forEach(b => { if (!b.dataset.hold){ b.dataset.hold = "1"; hold(b); } });
  });
  const hours = $("#hours");                              // check on leaving the box
  hours.addEventListener("blur", () => {
    const v = hours.value.trim(), ok = !v || v === "24/7" || /\d{1,2}:\d{2}/.test(v);
    hours.classList.toggle("bad", !ok);
    if (!ok) toast("Hours look unusual. Try 24/7, or Mo-Fr 08:00-16:00");
  });
  const panel = $(".panel"), input = $("#import");        // drop a file anywhere on the panel
  const drop = panel.appendChild(make("p", "drop", "You can also drag an exported file here."));
  for (const type of ["dragover","dragleave","drop"]) panel.addEventListener(type, e => {
    e.preventDefault(); drop.classList.toggle("over", type === "dragover");
    if (type === "drop" && e.dataTransfer.files.length){ input.files = e.dataTransfer.files; input.dispatchEvent(new Event("change", {bubbles:true})); }
  });
  form.addEventListener("invalid", () => toast("Pick a spot on the map first"), true);
}
/** Press and hold to remove, so one stray tap cannot delete a record. */
function hold(button){
  const label = button.textContent;
  button.classList.add("hold"); button.title = "Press and hold to remove";
  let id = 0, ready = false;
  const cancel = () => { clearTimeout(id); button.classList.remove("holding"); };
  const begin = () => { cancel(); button.classList.add("holding"); id = setTimeout(() => { ready = true; crumble(button.closest("li")); button.click(); }, 800); };
  button.addEventListener("click", e => { if (!ready){ e.stopPropagation(); e.preventDefault(); toast(`Hold "${label}" to remove it`); } });
  button.addEventListener("pointerdown", begin);
  for (const t of ["pointerup","pointerleave","pointercancel","keyup"]) button.addEventListener(t, cancel);
  button.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat){ e.preventDefault(); begin(); } });
}
function crumble(li){                                     // the record breaks into dust
  if (!li || still) return;
  const r = li.getBoundingClientRect();
  for (let i = 0; i < 70; i++){
    const d = document.body.appendChild(make("i", "speck")); d.style.cssText = `left:${r.left+Math.random()*r.width}px;top:${r.top+Math.random()*r.height}px`;
    d.animate([{transform:"none",opacity:1},{transform:`translate(${40+Math.random()*120}px,${-60+Math.random()*90}px) scale(.2)`,opacity:0}], {duration:500+Math.random()*500, easing:"ease-out"}).onfinish = () => d.remove();
  }
}
function burst(from){
  if (!from || still) return;
  const r = from.getBoundingClientRect(), colors = [RED, OPEN, "#C98A0B", INK];
  for (let i = 0; i < 26; i++){
    const d = document.body.appendChild(make("i", "speck")); d.style.cssText = `left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;background:${colors[i%4]}`;
    const a = i/26*Math.PI*2, far = 50 + Math.random()*70;
    d.animate([{transform:"none",opacity:1},{transform:`translate(${Math.cos(a)*far}px,${Math.sin(a)*far}px) rotate(200deg)`,opacity:0}], {duration:700, easing:"cubic-bezier(.2,.8,.2,1)"}).onfinish = () => d.remove();
  }
}

const PAGES = {"index.html":help, "find.html":find, "improve.html":improve, "about.html":about, "how.html":how, "kit.html":kit, "results.html":results, "field.html":field};
export async function reel(page){
  document.body.dataset.page = page.replace(".html","");
  everywhere(page);
  await PAGES[page]?.();
  document.body.dataset.reel = "ready";
}
