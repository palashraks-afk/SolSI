import { HOME, SITES, SCENARIOS, buildReplay } from "./replay-model.js";

const clip = n => Math.max(0, Math.min(1, n));
const expand = (p, low, high) => clip((p - low) / (high - low));
const duration = value => {
  const time = Math.round(value);
  return Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
};
const firstStop = run => run.helpers[0]?.attempts[0];
const defaultReplay = buildReplay(SCENARIOS.closing, 2);

export function streetFrame(replay, progress) {
  const p = clip(progress);
  const nearest = replay.runs.find(run => run.id === "nearest");
  const lifegrid = replay.runs.find(run => run.id === "lifegrid");
  const closestDoor = firstStop(nearest), plannedDoor = firstStop(lifegrid);
  const baseline = closestDoor?.arrival ?? nearest.end, planned = plannedDoor?.arrival ?? lifegrid.end;
  return {
    progress: p, replay, nearest, lifegrid, closestDoor, plannedDoor,
    baselineTime: p === 1 ? nearest.end : baseline * expand(p, 0, 1 / 3) + (nearest.end - baseline) * expand(p, 2 / 3, 1),
    plannedTime: p === 1 ? lifegrid.end : planned * expand(p, 1 / 3, 2 / 3) + (lifegrid.end - planned) * expand(p, 2 / 3, 1),
  };
}

function copy(frame) {
  const { closestDoor, plannedDoor, lifegrid, nearest } = frame;
  const door = stop => stop
    ? stop.site.name + " is " + (stop.reachable ? "reachable." : "locked.")
    : "No cabinet was reached before the search ended.";
  const finish = run => run.returned ? duration(run.end) : "no AED";
  return [
    ["Start with the same street.", "Two strategies search the same fictional neighborhood. Cabinet access is revealed at the door."],
    ["Check the closest cabinet.", door(closestDoor)],
    ["Follow Lifegrid’s plan.", door(plannedDoor) + " The model uses access estimates to choose its search order."],
    ["Compare the first returns.", "Closest-first: " + finish(nearest) + ". Lifegrid: " + finish(lifegrid) + ". All times are simulated."],
  ];
}

function drawPlan(canvas, frame) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  const map = ([lat, lon]) => [width * (.45 + lon * 205), height * (.72 - lat * 305)];
  function dot(position, label, color) {
    const [x, y] = map(position);
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "700 16px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y);
  }
  ctx.fillStyle = "#dce6dd";
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  ctx.strokeStyle = "#bccdbd";
  for (let x = 26; x < width; x += 42) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 18; y < height; y += 42) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  for (const [run, time, color] of [[frame.nearest, frame.baselineTime, "#a6572e"], [frame.lifegrid, frame.plannedTime, "#176553"]]) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (const helper of run.helpers) for (const leg of helper.legs) {
      const fraction = expand(time, leg.start, Math.max(leg.start + .001, leg.end));
      if (!fraction) continue;
      const [x, y] = map(leg.from), [toX, toY] = map(leg.to);
      ctx.moveTo(x, y);
      ctx.lineTo(x + (toX - x) * fraction, y + (toY - y) * fraction);
    }
    ctx.stroke();
  }
  dot(HOME, "S", "#23423e");
  for (const site of SITES) dot(site.pos, site.id, "#416557");
}

export function mountStreetStory(root, getReplay = () => defaultReplay) {
  if (!root) return () => {};
  const stage = root.querySelector("[data-street-pin]");
  const renderHost = root.querySelector("[data-street-viewport]");
  const fallback = root.querySelector("canvas");
  const heading = root.querySelector("[data-street-heading]");
  const caption = root.querySelector("[data-street-caption]");
  const meter = root.querySelector("progress");
  const chapters = [...root.querySelectorAll("[data-street-chapter]")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame, active = -1, pending, snapshot;
  let shown = false, loaded = false;

  const render = (p, activeOverride = null) => {
    const progress = clip(p);
    const replay = getReplay();
    if (!replay) return;
    const current = activeOverride ?? Math.min(3, Math.floor(progress * 3 + .0001));
    if (frame?.progress === progress && current === active && replay === snapshot) return;
    frame = streetFrame(replay, progress);
    if (current !== active || replay !== snapshot) {
      active = current;
      snapshot = replay;
      [heading.textContent, caption.textContent] = copy(frame)[current];
      chapters.forEach((button, index) => button.setAttribute("aria-current", index === current ? "step" : "false"));
    }
    meter.value = progress;
    if (!shown) drawPlan(fallback, frame);
    renderHost.dispatchEvent(new Event("street-frame"));
  };
  const stickyTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  const readScroll = () => {
    pending = null;
    if (motion.matches) return;
    const span = root.offsetHeight - stage.offsetHeight;
    if (span <= 0) return;
    const p = clip((stickyTop() - root.getBoundingClientRect().top) / span);
    const chapter = Math.round(p * 3) / 3;
    render(Math.abs(chapter - p) * span <= 2 ? chapter : p);
  };
  const onScroll = () => { if (pending == null) pending = requestAnimationFrame(readScroll); };
  const go = index => {
    const p = index / 3;
    render(p, index);
    if (!motion.matches) {
      const target = scrollY + root.getBoundingClientRect().top - stickyTop() +
        (root.offsetHeight - stage.offsetHeight) * p;
      scrollTo({ top: target, behavior: "instant" });
    }
  };
  chapters.forEach((button, index) => button.addEventListener("click", () => go(index)));
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || loaded) return;
    loaded = true;
    observer.disconnect();
    import("./street-scene.js").then(({ createStreet }) => {
      shown = createStreet(renderHost, () => frame);
      if (shown) {
        root.dataset.streetRenderer = "3d";
        fallback.hidden = true;
      }
    }).catch(() => drawPlan(fallback, frame));
  }, { rootMargin: "260px" });
  observer.observe(stage);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll, { passive: true });
  render(0);
  readScroll();
  return () => render(frame?.progress ?? 0, active);
}
