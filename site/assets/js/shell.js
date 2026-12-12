// Shared header, footer and small helpers used by every page.
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Four destinations. Every other page is still served and opens under the destination it belongs to.
const HOW = "tutorial.html?practice=1";
const PAGES = [["index.html","Help"],["find.html","Find"],[HOW,"How to use"],["about.html","About"]];
const SECTION = {"first-aid.html":HOW, "tutorial.html":HOW, "devices.html":"about.html", "improve.html":"about.html",
  "results.html":"about.html", "replay.html":"about.html", "how.html":"about.html", "kit.html":"about.html", "field.html":"about.html", "guide.html":"about.html"};
// How to use joins two pages: equipment tutorials and first-aid steps. [href, label, file]
const HOW_TABS = [[HOW,"Equipment","tutorial.html"],["first-aid.html","First-aid steps","first-aid.html"]];

export const MARK = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path fill="#DC2626" d="M24 5h16a4 4 0 0 1 4 4v11h11a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H44v11a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V44H9a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4h11V9a4 4 0 0 1 4-4z"/><path fill="#fff" d="M32 45c-9-5.6-12.5-11-12.5-15.4A6.2 6.2 0 0 1 32 26.8a6.2 6.2 0 0 1 12.5 2.8C44.5 34 41 39.4 32 45z"/></svg>`;

export const WARN = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>`;
const CALM = new Set(["index.html", "find.html", "first-aid.html", "tutorial.html", "replay.html", "about.html"]);
const KIND = {"guide.html":"Practice","replay.html":"Practice","find.html":"Demo","improve.html":"Demo","field.html":"Team tool","results.html":"Research"};

/** Safe to call twice: pages with 3D call it early so the header survives a library failure. */
export function shell(current){
  if (document.querySelector("header.nav")) return;
  const top = document.createElement("div");
  // Find covers places outside the United States, so it names no single number there.
  const emergency = current === "find.html" || current === "first-aid.html"
    ? "Call your local emergency number now." : "Call 911 now.";
  top.innerHTML = `<div class="alarm"><b>Emergency? ${emergency}</b><span>Lifegrid is a research prototype, not a medical or dispatch service.</span>${KIND[current] ? `<span class="kind">${KIND[current]}</span>` : ""}</div>`;
  const head = document.createElement("header");
  head.className = "nav";
  // aria-current="page" when this is the destination's own page, "true" when it is a page inside it.
  const file = location.pathname.split("/").pop() || "index.html";
  const tab = SECTION[current] || current;
  const mark = h => h !== tab ? "" : h.split("?")[0] === file ? ' aria-current="page"' : ' aria-current="true"';
  head.innerHTML = `<a class="brand" href="index.html">${MARK}Lifegrid</a>
    <nav aria-label="Main">${PAGES.map(([h,t])=>`<a href="${h}"${mark(h)}>${t}</a>`).join("")}</nav>`;
  const main = document.querySelector("main");
  if (main){ main.id ||= "main"; main.tabIndex = -1; }
  if (main && tab === HOW){
    const sub = Object.assign(document.createElement("nav"), {className:"subnav"});
    sub.setAttribute("aria-label", "How to use");
    sub.innerHTML = HOW_TABS.map(([h,t,f]) => `<a href="${h}"${f===file?' aria-current="page"':""}>${t}</a>`).join("");
    main.prepend(sub);
  }
  const skip = Object.assign(document.createElement("a"), {className:"skip", href:"#" + (main?.id || "main"), textContent:"Skip to content"});
  document.body.prepend(skip, top.firstElementChild, head);
  const foot = document.createElement("footer");
  foot.innerHTML = `<div class="foot">
      <div><a class="brand" href="index.html">${MARK}Lifegrid</a><p>Which lifesaving item can you actually reach? A research prototype for the Presidential Super Intelligence (SI) Challenge. In an emergency, call 911.</p></div>
      <div><h4>Product</h4>${PAGES.map(([h,t]) => `<a href="${h}">${t}</a>`).join("")}</div>
      <div><h4>Data</h4><a href="https://www.openstreetmap.org/copyright">Device records © OpenStreetMap contributors, ODbL</a><a href="https://openfreemap.org">Map tiles: OpenFreeMap, © OpenMapTiles</a><a href="https://doi.org/10.5258/SOTON/WP00685">Population: WorldPop 2020, CC BY 4.0</a></div>
      <div><h4>Honesty</h4><p>Records can be wrong, old or missing. Nothing here is live. AI tools helped build it. See <a href="about.html">About</a>.</p></div>
    </div>`;
  document.body.append(foot);
  addEventListener("scroll", () => head.classList.toggle("lifted", scrollY > 8), { passive: true });
  // On phones the nav scrolls sideways: bring the current page's link into view.
  const nav = head.querySelector("nav"), here = nav?.querySelector("[aria-current]");
  if (here && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = here.offsetLeft - (nav.clientWidth - here.offsetWidth) / 2;
  if (!still && !CALM.has(current)) reveal();
  // Motion effects from the team's reference reels (reel.js), trimmed to fit this look.
  import("./reel.js").then(m => m.reel(current)).catch(e => console.error("motion layer", e));
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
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

/** Fades sections up as they scroll into view. Content added later is picked up too. */
const RV = ".block h2,.block>.lede,.block>p,.card,.feature,.test,.panelbox,.stat,.item,.notice,.explain,.chart,.scroll-x,.dash-head";
function reveal(){
  document.documentElement.classList.add("js-reveal");
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  const scan = () => {
    let k = 0;
    for (const el of document.querySelectorAll(RV)){
      if (el.classList.contains("rv") || el.closest(".stick,.finder")) continue;
      el.classList.add("rv"); el.style.setProperty("--rd", `${(k++ % 4) * 70}ms`); io.observe(el);
    }
  };
  scan();
  new MutationObserver(scan).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
}

/** Counts a number up to its value. */
export function countUp(el, to, fmt = v => Math.round(v).toLocaleString("en-US"), ms = 900){
  if (still){ el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const tick = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
