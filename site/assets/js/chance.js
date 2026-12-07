// How likely each recorded device is to be obtainable. These are our choices, not measurements.
// Safety rule: an estimate is never shown as nearly as sure as a record that says 24/7. In the frozen test,
// devices the model scored highest were really listed 24/7 only about 77% of the time.
export const CEILING = .75;
export function chance(d, time = "night"){
  const night = time === "night";
  if (d.field) return {yes:.95, staff:night ? .15 : .75, locked:night ? .05 : .2, missing:.02}[d.field];
  if (d.p247 === undefined) return d.hours === "24/7" ? .95 : d.hours ? (night ? .05 : .8) : .5;
  if (night) return d.hours === "24/7" ? .97 : d.hours ? .05 : Math.min(CEILING, Math.max(.03, d.p247));
  return d.hours === "24/7" ? .97 : d.hours ? .85 : CEILING;
}
/** A place the team checked replaces the map record within 25 m of it, so it is not counted twice. */
export function merge(mapped, mine){
  const near = (a, b) => Math.hypot((a.lat-b.lat)*111000, (a.lon-b.lon)*111000*Math.cos(a.lat*Math.PI/180)) < 25;
  return [...mapped.filter(d => !mine.some(m => near(d, m))), ...mine];
}
