// Which ranked pins to show so they never pile up. points are screen positions, best first.
// A pin is hidden when it would sit within gap pixels of a better-ranked pin that is shown.
export function declutter(points, gap) {
  const kept = [];
  return points.map(p => {
    if (kept.some(k => Math.hypot(k.x - p.x, k.y - p.y) < gap)) return false;
    kept.push(p);
    return true;
  });
}
