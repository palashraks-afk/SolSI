import { shell } from "./shell.js";
import { chance } from "./chance.js";
import { CAP, DEPTH, DETOUR, SPEED } from "./route.js";
import { HOME, SITES, SCENARIOS, indoorRule, buildReplay, doorAt, replayFrame } from "./replay-model.js";

shell("replay.html");

const $ = id => document.getElementById(id);
const scenario = $("scenario");
const customAccess = $("custom-access");
const slider = $("timeline");
const play = $("play");
const reset = $("reset");
const summary = $("replay-summary");
const clock = $("clock");
const comparison = $("comparison");
const colors = { nearest: "#455b78", rule: "#855820", lifegrid: "#0f766e" };
const PLAYBACK_RATE = 24;
let replay, views, time = 0, frameId = null, lastFrame = null;

function timeText(seconds) {
  const elapsed = Math.floor(seconds);
  return Math.floor(elapsed / 60) + ":" + String(elapsed % 60).padStart(2, "0");
}

function percent(score) {
  return Math.round(score * 100) + "%";
}

for (const [id, entry] of Object.entries(SCENARIOS)) {
  scenario.add(new Option(entry.name, id));
}
scenario.add(new Option("Custom cabinet access", "custom"));

const doorOptions = $("custom-doors");
const doorInputs = SITES.map(site => {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = site.id;
  input.checked = SCENARIOS.closing.access[site.id];

  const label = document.createElement("label");
  label.append(input, site.id + " · " + site.name);
  doorOptions.append(label);
  return input;
});

$("assumptions").textContent = "Each helper can try up to " + DEPTH + " listings. Travel assumes " +
  SPEED + " m/s along paths " + DETOUR + " times the straight-line distance and a " +
  (CAP / 60) + "-minute limit. The maps are schematic. The rule scores shown below are example values for this replay.";
$("inputs").innerHTML = SITES.map(site => [
  "<tr><th scope='row'>" + site.id + " · " + site.name + " (" + (site.indoor ? "indoor" : "outdoor") + ")</th>",
  "<td>" + percent(indoorRule(site)) + "</td><td>" + percent(chance(site, "night")) + "</td></tr>",
].join("")).join("");

function makeView(run) {
  const card = document.createElement("article");
  card.className = "replay-run";
  card.style.setProperty("--route-color", colors[run.id]);
  card.innerHTML = [
    "<header><h2>" + run.name + "</h2><p class='small'>" + run.description + "</p></header>",
    "<div class='replay-state'><strong></strong><span class='replay-time'></span></div>",
    "<canvas class='replay-map' width='480' height='300' aria-hidden='true'></canvas>",
    "<ol class='replay-stops' aria-label='Planned search order'>" + run.stops.map(site =>
      "<li><span class='replay-pin' aria-hidden='true'>" + site.id + "</span><span>" + site.name +
      "<span class='replay-stop-status'></span></span></li>"
    ).join("") + "</ol>",
  ].join("");
  comparison.append(card);
  return {
    canvas: card.querySelector("canvas"),
    status: card.querySelector(".replay-state strong"),
    elapsed: card.querySelector(".replay-time"),
    stops: [...card.querySelectorAll(".replay-stop-status")],
  };
}

// Schematic coordinates calculated from the same offsets as the route planner.
const positions = [HOME, ...SITES.map(site => site.pos)];
const minNorth = Math.min(...positions.map(pos => pos[0]));
const maxNorth = Math.max(...positions.map(pos => pos[0]));
const minEast = Math.min(...positions.map(pos => pos[1]));
const maxEast = Math.max(...positions.map(pos => pos[1]));

function drawMap(canvas, run, position) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  const project = ([north, east]) => [
    69 + (width - 138) * (east - minEast) / (maxEast - minEast),
    48 + (height - 96) * (maxNorth - north) / (maxNorth - minNorth),
  ];
  function path(from, to, color, thickness) {
    ctx.beginPath();
    ctx.moveTo(...project(from));
    ctx.lineTo(...project(to));
    ctx.lineWidth = thickness;
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  function pin(point, label, fill) {
    const [x, y] = project(point);
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y);
  }

  ctx.clearRect(0, 0, width, height);
  ctx.beginPath();
  for (let x = 24; x < width; x += 36) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 24; y < height; y += 36) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.strokeStyle = "#dce7e0";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.setLineDash([8, 8]);
  path(HOME, run.stops[0].pos, "#a3b1ae", 3);
  ctx.setLineDash([]);
  for (const leg of run.legs) {
    if (time <= leg.start) break;
    path(leg.from, time >= leg.end ? leg.to : position, colors[run.id], 5);
  }
  pin(HOME, "S", "#304653");
  for (const site of SITES) {
    const visit = doorAt(run, site.id, time);
    pin(site.pos, site.id, visit ? visit.reachable ? "#166534" : "#9a3412" : "#4a5e64");
  }
  if (time > 0) {
    const [x, y] = project(position);
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = colors[run.id];
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function fastestReturns(runs) {
  const returned = runs.filter(run => run.returned);
  const first = Math.min(...returned.map(run => Math.round(run.end)));
  return returned.filter(run => Math.round(run.end) === first);
}

function update() {
  slider.value = Math.floor(time);
  clock.textContent = timeText(time) + " / " + timeText(replay.duration);
  slider.setAttribute("aria-valuetext", timeText(time) + " of " + timeText(replay.duration) + " simulated");
  reset.disabled = time === 0 && frameId === null;
  replay.runs.forEach((run, index) => {
    const view = views[index];
    const frame = replayFrame(run, time);
    view.status.textContent = frame.status;
    view.elapsed.textContent = timeText(frame.done ? Math.round(run.end) : time);
    run.stops.forEach((site, stopIndex) => {
      const attempt = doorAt(run, site.id, time);
      const status = view.stops[stopIndex];
      status.dataset.outcome = attempt ? attempt.reachable ? "reachable" : "locked" : "";
      status.textContent = attempt
        ? (attempt.reachable ? "Accessible" : "Locked") + " at " + timeText(Math.round(attempt.arrival))
        : frame.done ? "Not visited" : "Pending";
    });
    drawMap(view.canvas, run, frame.position);
  });

  let message = "";
  if (time >= replay.duration) {
    const winners = fastestReturns(replay.runs);
    message = winners.length
      ? winners.map(run => run.name).join(" and ") + (winners.length === 1 ? " returned first at " : " tied at ") +
        timeText(Math.round(winners[0].end)) + " in this simulation."
      : "No route brought back an AED within the simulation limit.";
  }
  if (summary.textContent !== message) summary.textContent = message;
}

function pause() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  lastFrame = null;
  play.textContent = time >= replay.duration ? "Play again" : "Play replay";
}

function tick(now) {
  if (lastFrame !== null) time = Math.min(replay.duration, time + (now - lastFrame) * PLAYBACK_RATE / 1000);
  lastFrame = now;
  if (time >= replay.duration) pause();
  else frameId = requestAnimationFrame(tick);
  update();
}

function selectScenario() {
  const isCustom = scenario.value === "custom";
  const entry = isCustom ? {
    access: Object.fromEntries(doorInputs.map(input => [input.value, input.checked])),
    description: "The map and access scores stay the same while you choose which doors open.",
  } : SCENARIOS[scenario.value];
  customAccess.hidden = !isCustom;
  replay = buildReplay(entry);
  time = 0;
  pause();
  $("scenario-description").textContent = entry.description;
  slider.max = replay.duration;
  comparison.replaceChildren();
  views = replay.runs.map(makeView);
  update();
}

play.addEventListener("click", () => {
  if (frameId !== null) {
    pause();
    update();
    return;
  }
  if (time >= replay.duration) time = 0;
  play.textContent = "Pause";
  frameId = requestAnimationFrame(tick);
  update();
});
function renderOutcomeTable() {
  $("outcome-legend").textContent = SITES.map(site => site.id + " · " + site.name).join(" / ");
  const combinations = SITES.reduce((sets, site) => [
    ...sets,
    ...sets.map(sites => [...sites, site]),
  ], [[]]).sort((left, right) => left.length - right.length);
  const rows = $("outcome-rows");

  for (const reachable of combinations) {
    const access = Object.fromEntries(SITES.map(site => [site.id, reachable.includes(site)]));
    const { runs } = buildReplay({ access });
    const winners = fastestReturns(runs);
    const row = document.createElement("tr");
    const heading = document.createElement("th");
    heading.scope = "row";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = reachable.map(site => site.id).join(" + ") || "All locked";
    button.setAttribute("aria-label", reachable.length
      ? "Replay with access at " + reachable.map(site => site.name).join(", ")
      : "Replay with every cabinet locked");
    button.addEventListener("click", () => {
      scenario.value = "custom";
      doorInputs.forEach(input => { input.checked = access[input.value]; });
      selectScenario();
      scenario.focus();
    });
    heading.append(button);
    row.append(heading);

    for (const run of runs) {
      const cell = document.createElement("td");
      const isFastest = winners.includes(run);
      const timeLabel = document.createElement(isFastest ? "strong" : "span");
      timeLabel.textContent = run.returned ? timeText(Math.round(run.end)) : "—";
      if (isFastest) {
        const status = document.createElement("span");
        status.className = "sr";
        status.textContent = " (fastest)";
        timeLabel.append(status);
      }
      cell.append(timeLabel);
      row.append(cell);
    }
    rows.append(row);
  }
}

$("show-results").addEventListener("click", () => {
  time = replay.duration;
  pause();
  update();
});
reset.addEventListener("click", () => {
  time = 0;
  pause();
  update();
});
slider.addEventListener("input", () => {
  time = Number(slider.value);
  pause();
  update();
});
scenario.addEventListener("change", selectScenario);
customAccess.addEventListener("change", selectScenario);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pause();
    update();
  }
});

selectScenario();
renderOutcomeTable();
