// Shared header, footer and small helpers used by every page.
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAGES = [["index.html","Help"],["find.html","Find"],["improve.html","Improve"],["about.html","About"]];

export const MARK = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><ellipse class="mring" cx="32" cy="60" rx="20" ry="7"/><g class="mpin"><path fill="#E4432D" d="M32 2C18.2 2 7 13 7 26.6 7 44 27.4 59.6 30.4 61.8a2.7 2.7 0 0 0 3.2 0C36.6 59.6 57 44 57 26.6 57 13 45.8 2 32 2Z"/><path class="mbolt" fill="#fff" d="M36.5 10 19.5 31.5h10.2L26 47l18.5-23H33.8Z"/></g></svg>`;

const KIND = {"find.html":"Demo","improve.html":"Demo","field.html":"Team tool","results.html":"Research"};

/** Safe to call twice: pages with 3D call it early so the header survives a library failure. */
export function shell(current){
  if (document.querySelector("header.nav")) return;
  const top = document.createElement("div");
  top.innerHTML = `<div class="alarm"><b>Emergency? Call 911 now.</b><span>This is a student research prototype. Do not rely on it in a real emergency.</span>${KIND[current] ? `<span class="kind">${KIND[current]}</span>` : ""}</div>`;
  const head = document.createElement("header");
  head.className = "nav";
  head.innerHTML = `<a class="brand" href="index.html">${MARK}Fastest Reach</a>
    <nav aria-label="Main">${PAGES.map(([h,t])=>`<a href="${h}"${h===current?' aria-current="page"':""}>${t}</a>`).join("")}</nav>`;
  const main = document.querySelector("main");
  if (main){ main.id ||= "main"; main.tabIndex = -1; }
  const skip = Object.assign(document.createElement("a"), {className:"skip", href:"#" + (main?.id || "main"), textContent:"Skip to content"});
  document.body.prepend(skip, top.firstElementChild, head);
  const foot = document.createElement("footer");
  foot.innerHTML = `<p><strong>Fastest Reach</strong> is a planning prototype for the Presidential Super Intelligence (SI) Challenge.</p>
    <p>Device records © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL. Map records can be wrong, old or missing.</p>
    <p>Claude (Anthropic), an SI tool, helped design the idea, analysis and this website. See <a href="about.html">About</a>.</p>`;
  document.body.append(foot);
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}

/** Runs frame(t, dt) only while el is on screen and the tab is visible. */
export function loop(el, frame){
  let on = false, id = 0, last = 0;
  const tick = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; frame(t / 1000, dt); if (on && !still) id = requestAnimationFrame(tick); };
  const set = v => { if (v === on) return; on = v; cancelAnimationFrame(id); if (on) id = requestAnimationFrame(tick); };
  let seen = false;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; set(seen && !document.hidden); }).observe(el);
  document.addEventListener("visibilitychange", () => set(seen && !document.hidden));
  return () => frame(performance.now() / 1000, .016);
}

/** 0..1 progress of a tall section scrolling past its sticky child. */
export function progress(section){
  const r = section.getBoundingClientRect(), span = r.height - innerHeight;
  return span <= 0 ? 1 : Math.min(1, Math.max(0, -r.top / span));
}
export const load = name => fetch(`data/${name}.json`).then(r => { if (!r.ok) throw new Error(name); return r.json(); });
