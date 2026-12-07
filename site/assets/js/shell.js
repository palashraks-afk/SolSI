// Shared header, footer and small helpers used by every page.
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAGES = [["find.html","Find equipment"],["index.html","Learn & take action"],["results.html","Research & results"],["improve.html","Community impact"],["about.html","About"]];

export const MARK = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path fill="#DC2626" d="M24 5h16a4 4 0 0 1 4 4v11h11a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H44v11a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V44H9a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4h11V9a4 4 0 0 1 4-4z"/><path fill="#fff" d="M32 45c-9-5.6-12.5-11-12.5-15.4A6.2 6.2 0 0 1 32 26.8a6.2 6.2 0 0 1 12.5 2.8C44.5 34 41 39.4 32 45z"/></svg>`;

export const WARN = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>`;
const KIND = {"find.html":"Demo","improve.html":"Demo","field.html":"Team tool","results.html":"Research"};

/** Safe to call twice: pages with 3D call it early so the header survives a library failure. */
export function shell(current){
  if (document.querySelector("header.nav")) return;
  const top = document.createElement("div");
  top.innerHTML = `<div class="alarm"><b>Emergency? Call 911 now.</b><span>This is a student research prototype. Do not rely on it in a real emergency.</span>${KIND[current] ? `<span class="kind">${KIND[current]}</span>` : ""}</div>`;
  const head = document.createElement("header");
  head.className = "nav";
  head.innerHTML = `<a class="brand" href="index.html">${MARK}Fastest Reach</a>
    <nav aria-label="Main">${PAGES.map(([h,t])=>`<a href="${h}"${h===current?' aria-current="page"':""}>${t}</a>`).join("")}</nav>
    <a class="proto" href="about.html#limits">${WARN}Research prototype</a>`;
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
