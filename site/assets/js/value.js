// The three layers: where help is slow tonight, which unknown device to go and check,
// and which closed one would matter most if it were opened. Same rules as model/check.py.
import { seconds, CAP, K, DEPTH } from "./route.js";

const ORDERS = [];
for (let n = 0; n <= K; n++){
  const out = [], go = pre => { for (let i = 0; i < n; i++) if (!pre.includes(i)){ const s = [...pre, i]; out.push(s); if (s.length < DEPTH) go(s); } };
  go([]); ORDERS.push(out);
}

/** One caller: their nearest devices and, for every search order, when the helper would be back. */
export function prepare(home, devices){
  const near = devices.map((d,i) => [seconds(home, d.pos), i]).sort((a,b) => a[0]-b[0]).slice(0, K).map(x => x[1]);
  const orders = ORDERS[near.length].map(s => {
    let t = 0, here = home;
    return [s, s.map(j => { const pos = devices[near[j]].pos; t += seconds(here, pos); here = pos; return Math.min(CAP, t + seconds(here, home)); })];
  });
  return { home, near, orders };
}

/** Expected seconds of the best search order, given one estimate per nearby device. */
export function best(orders, p){
  let low = CAP;
  for (const [s, back] of orders){
    let alive = 1, e = 0;
    for (let k = 0; k < s.length; k++){ e += alive*p[s[k]]*back[k]; alive *= 1 - p[s[k]]; }
    e += alive*CAP;
    if (e < low) low = e;
  }
  return low;
}

/** Evenly spaced spots across a box [south, west, north, east], about `step` metres apart. */
export function spots([s, w, n, e], step = 150){
  const dy = step/111000, dx = step/(111000*Math.cos((s+n)/2*Math.PI/180)), out = [];
  for (let lat = s + dy/2; lat < n; lat += dy) for (let lon = w + dx/2; lon < e; lon += dx) out.push([lat, lon]);
  return { points: out, dy, dx };
}

/**
 * devices: [{pos, p, unknown, shut}]. Returns the time at every spot and two rankings.
 * check: average seconds saved by learning an unknown device's answer (never negative).
 * open:  seconds saved if a device listed as shut at night were open all the time.
 * Both are totals over spots; `n` counts the spots that gain at least one second.
 */
export function layers(devices, points){
  const check = devices.map(() => ({total:0, n:0})), open = devices.map(() => ({total:0, n:0})), times = [];
  for (const home of points){
    const c = prepare(home, devices), local = c.near.map(i => devices[i].p), now = best(c.orders, local);
    times.push(now);
    c.near.forEach((i, j) => {
      const d = devices[i], what = v => { const q = local.slice(); q[j] = v; return best(c.orders, q); };
      const add = (list, gain) => { if (gain > 0) list[i].total += gain; if (gain >= 1) list[i].n++; };
      if (d.unknown) add(check, now - (d.p*what(1) + (1 - d.p)*what(0)));
      if (d.shut) add(open, now - what(.97));
    });
  }
  const rank = list => list.map((v,i) => ({...v, i})).filter(v => v.n > 0).sort((a,b) => b.total - a.total);
  return { times, check: rank(check), open: rank(open) };
}

/**
 * People in each spot's square, from a population grid {north, west, dlat, dlon, rows, cols, people}.
 * Each grid cell goes to the spot square its centre falls in; cells outside the box are left out.
 */
export function peopleAt(pop, [s, w], grid){
  const cols = grid.points.filter(p => p[0] === grid.points[0][0]).length, rows = grid.points.length / cols;
  const out = new Array(grid.points.length).fill(0);
  for (let r = 0; r < pop.rows; r++) for (let c = 0; c < pop.cols; c++){
    const v = pop.people[r*pop.cols + c]; if (!v) continue;
    const i = Math.floor((pop.north - (r + .5)*pop.dlat - s) / grid.dy), j = Math.floor((pop.west + (c + .5)*pop.dlon - w) / grid.dx);
    if (i >= 0 && i < rows && j >= 0 && j < cols) out[i*cols + j] += v;
  }
  return out;
}
