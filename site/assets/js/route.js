// Same planner as model/route.py. Keep the two in step.
export const SPEED = 2.5, DETOUR = 1.3, CAP = 720, K = 6, DEPTH = 3;
export function seconds(a, b){
  const dx = (a[0]-b[0])*111000, dy = (a[1]-b[1])*111000*Math.cos(a[0]*Math.PI/180);
  return Math.hypot(dx, dy)*DETOUR/SPEED;
}
function outcomes(home, seq){
  let t = 0, here = home, alive = 1; const out = [];
  for (const d of seq){ t += seconds(here, d.pos); here = d.pos; out.push([t + seconds(here, home), alive*d.p]); alive *= 1 - d.p; }
  return out;
}
export function expected(runners){
  const times = [...new Set(runners.flatMap(o => o.map(([t]) => Math.min(t, CAP))).concat(CAP))].sort((a,b)=>a-b);
  let total = 0, prev = 0;
  for (const t of times){
    let alive = 1;
    for (const o of runners) alive *= 1 - o.reduce((s,[tt,p]) => s + (tt <= prev ? p : 0), 0);
    total += alive*(t - prev); prev = t;
  }
  return total;
}
function permutations(n, depth){
  const out = [];
  const go = pre => { for (let i = 0; i < n; i++) if (!pre.includes(i)){ const s = [...pre, i]; out.push(s); if (s.length < depth) go(s); } };
  go([]); return out;
}
export const nearest = (home, devices, n = K) => [...devices].sort((a,b) => seconds(home,a.pos) - seconds(home,b.pos)).slice(0, n);
export const score = (home, routes) => expected(routes.map(r => outcomes(home, r)));
export function plan(home, devices, helpers){
  const near = nearest(home, devices), seqs = permutations(near.length, DEPTH);
  if (!near.length) return [];
  const outs = seqs.map(s => outcomes(home, s.map(i => near[i])));
  const solo = outs.map((o,j) => [expected([o]), j]).sort((a,b) => a[0]-b[0]);
  if (helpers === 1) return [seqs[solo[0][1]].map(i => near[i])];
  let best = Infinity, pick = null;
  for (const [,a] of solo.slice(0, 40)) for (let b = 0; b < seqs.length; b++){
    if (seqs[a].some(i => seqs[b].includes(i))) continue;
    const v = expected([outs[a], outs[b]]);
    if (v < best){ best = v; pick = [a, b]; }
  }
  if (!pick) return [seqs[solo[0][1]].map(i => near[i])];
  return pick.map(j => seqs[j].map(i => near[i]));
}
