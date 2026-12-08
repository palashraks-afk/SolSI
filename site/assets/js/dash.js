// Results dashboard: reads the saved result files and draws them. It never recalculates a published number.
import { load, countUp } from "./shell.js";
const $ = id => document.getElementById(id), pct = v => (v*100).toFixed(1) + "%", n = v => v.toLocaleString("en-US");
const [model, route] = await Promise.all(["model","route"].map(k => load(k).catch(() => null)));
const box = $("dash-panel");

function calibration(){
  if (!model?.calibration) return empty("The calibration file has not been generated.");
  const W = 560, H = 360, L = 56, B = 48, T = 16, R = 16, x = v => L + v*(W-L-R), y = v => H-B - v*(H-B-T);
  const pts = model.calibration, big = Math.max(...pts.map(p => p.n));
  const ticks = [0,.2,.4,.6,.8,1];
  const grid = ticks.map(t => `<line x1="${x(0)}" x2="${x(1)}" y1="${y(t)}" y2="${y(t)}" stroke="#E6DFD3"/><text x="${L-10}" y="${y(t)+4}" text-anchor="end">${t.toFixed(1)}</text><text x="${x(t)}" y="${H-B+20}" text-anchor="middle">${t.toFixed(1)}</text>`).join("");
  const path = pts.map((p,i) => `${i ? "L" : "M"}${x(p.predicted).toFixed(1)} ${y(p.actual).toFixed(1)}`).join(" ");
  const len = pts.slice(1).reduce((a, p, i) => a + Math.hypot(x(p.predicted) - x(pts[i].predicted), y(p.actual) - y(pts[i].actual)), 0) + 2;
  const dots = pts.map((p, k) => `<circle class="pop-dot" style="--d:${300 + k*90}ms" cx="${x(p.predicted)}" cy="${y(p.actual)}" r="${(4 + 9*Math.sqrt(p.n/big)).toFixed(1)}" fill="#0F766E" fill-opacity=".85" stroke="#fff" stroke-width="1.5"><title>Model said ${pct(p.predicted)}, listed 24/7 ${pct(p.actual)}, ${n(p.n)} records</title></circle>`).join("");
  return `<h3>Calibration: predicted against actual</h3><p class="small">How often a device was really listed 24/7, for each band of the model's score.</p>
    <figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="cal-cap" style="font:500 12px Inter,system-ui;fill:#475569">${grid}
      <line x1="${x(0)}" y1="${y(0)}" x2="${x(1)}" y2="${y(1)}" stroke="#0F172A" stroke-dasharray="5 6" stroke-width="1.5"/>
      <path class="draw-line" style="--len:${len.toFixed(0)}" d="${path}" fill="none" stroke="#0F766E" stroke-width="2.5"/>${dots}
      <text x="${(L+W-R)/2}" y="${H-6}" text-anchor="middle" style="fill:#0F172A;font-weight:600">Predicted chance of 24/7</text>
      <text transform="translate(14 ${(T+H-B)/2}) rotate(-90)" text-anchor="middle" style="fill:#0F172A;font-weight:600">Actually listed 24/7</text>
      <g transform="translate(${L+14} ${T+8})" style="fill:#0F172A"><rect width="220" height="52" rx="8" fill="#fff" stroke="#E6DFD3"/><circle cx="16" cy="17" r="5" fill="#0F766E"/><text x="30" y="21">Model, by score band (size = records)</text><line x1="10" x2="24" y1="37" y2="37" stroke="#0F172A" stroke-dasharray="4 4"/><text x="30" y="41">Perfect calibration</text></g>
    </svg><figcaption id="cal-cap">Points below the dashed line mean the model was too sure. Records it scored near ${pct(pts.at(-1).predicted)} were listed 24/7 ${pct(pts.at(-1).actual)} of the time, which is why the Find page caps unlisted devices. No per-band uncertainty intervals were saved, so none are drawn. The exact numbers are in the table further down.</figcaption></figure>`;
}
function bars(title, note, rows, fmt, lower){
  const top = Math.max(...rows.map(r => r[1]));
  return `<h3>${title}</h3><p class="small">${note}</p><div class="hbar">${rows.map(([name, v, ours]) =>
    `<div class="${ours ? "ours" : ""}"><span>${name}</span><span class="track"><i style="--v:${(v/top).toFixed(3)}"></i></span><span class="num">${fmt(v)}</span></div>`).join("")}</div>${lower ? `<p class="small" style="margin-top:12px">${lower}</p>` : ""}`;
}
const empty = msg => `<div class="emptystate">${msg}</div>`;
const TABS = {
  performance: () => model ? bars("Balanced accuracy on the saved places", "50% is no better than guessing. Higher is better.",
      [[model.rows[0].name, model.rows[0].balanced_accuracy], [model.rows[1].name, model.rows[1].balanced_accuracy, true]], pct,
      `H1 <b>failed</b>: the difference was ${(model.h1.difference*100).toFixed(1)} points, 95% interval ${(model.h1.interval[0]*100).toFixed(1)} to ${(model.h1.interval[1]*100).toFixed(1)}, so it may be zero.`) : empty("The model results file has not been generated."),
  calibration,
  simulation: () => route ? bars("Average time to get a device back", `${n(route.trials)} invented emergencies in ${route.places} places. Lower is better. A simulation, not a rescue.`,
      route.rows.map(r => [r.policy, r.mean_s, r.policy.includes("our model")]), v => `${Math.floor(Math.round(v)/60)}:${String(Math.round(v)%60).padStart(2,"0")}`,
      `Assumes running at ${route.assumptions.speed_mps} m/s along a path ${route.assumptions.detour} times the straight line.`) : empty("The simulation file has not been generated."),
  field: () => empty(`<p style="font-weight:600;color:var(--ink)">No field observations yet.</p><p style="margin-top:6px">The team has not carried out the field check, so there is nothing real to compare the estimates with.</p><p style="margin-top:12px"><a class="btn ghost" href="field.html">Open Field check</a></p>`)
};
const tabs = $("dash-tabs");
function show(k){
  for (const b of tabs.children){ const on = b.dataset.k === k; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; }
  box.innerHTML = TABS[k](); box.setAttribute("aria-labelledby", "tab-" + k);
}
tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.k); });
tabs.addEventListener("keydown", e => {
  const list = [...tabs.children], i = list.findIndex(b => b.getAttribute("aria-selected") === "true");
  const j = e.key === "ArrowRight" ? (i+1) % list.length : e.key === "ArrowLeft" ? (i-1+list.length) % list.length : -1;
  if (j >= 0){ e.preventDefault(); show(list[j].dataset.k); list[j].focus(); }
});
show("calibration");

if (route && model){
  const d = route.differences[0];
  $("dash-kpis").innerHTML = `<div><span>Average time saved against nearest-first</span><b data-count="${d.saved_s}" data-dp="1">${d.saved_s} s</b><small>95% interval ${d.low} to ${d.high} s. Simulated.</small></div>
    <div><span>Simulated emergencies</span><b data-count="${route.trials}">${n(route.trials)}</b><small>in ${route.places} places</small></div>
    <div><span>Records in the confirmation test</span><b data-count="${model.confirmation}">${n(model.confirmation)}</b><small>trained on ${n(model.development)} in five cities</small></div>
    <div><span>Pre-written predictions</span><b>${[model.h1, model.h2, route.h3].filter(h => h.passed).length} of 3 held</b><small>H1 failed. H2 passed weakly, H3 by a small margin</small></div>
    <a href="#tests">View full results →</a>`;
  for (const b of document.querySelectorAll("#dash-kpis [data-count]")){ const dp = +b.dataset.dp || 0; countUp(b, +b.dataset.count, v => dp ? v.toFixed(dp) + " s" : Math.round(v).toLocaleString("en-US"), 1100); }
}
