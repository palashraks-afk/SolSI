import { chance } from "./chance.js";
import { CAP, DEPTH, nearest, plan, seconds } from "./route.js";

const metresToDegrees = 1 / 111000;
export const HOME = [0, 0];

// These are invented places and scores for a controlled demo, with no real device locations.
export const SITES = [
  { id: "A", name: "Library lobby", indoor: true, p247: .22, pos: [-40, 65].map(n => n * metresToDegrees) },
  { id: "B", name: "Recreation court", indoor: false, p247: .13, pos: [80, 90].map(n => n * metresToDegrees) },
  { id: "C", name: "Community center entrance", indoor: true, p247: .72, pos: [170, -40].map(n => n * metresToDegrees) },
];

export const SCENARIOS = {
  closing: {
    name: "After closing",
    description: "An evening practice run. Each listing has a location but no hours.",
    access: { A: false, B: false, C: true },
  },
  event: {
    name: "Community event",
    description: "Same map and scores on another evening. The site access conditions can change.",
    access: { A: true, B: false, C: true },
  },
};

export const indoorRule = site => site.indoor ? .15 : .55;

const METHODS = [
  {
    id: "nearest", name: "Closest listing",
    description: "Tries AEDs in order of distance.",
    route: sites => nearest(HOME, sites, DEPTH),
  },
  {
    id: "rule", name: "Indoor/outdoor rule",
    description: "The planner gives indoor listings a lower access score.",
    route: sites => plan(HOME, sites.map(site => ({ ...site, p: indoorRule(site) })), 1)[0],
  },
  {
    id: "lifegrid", name: "Lifegrid",
    description: "The same planner uses the example access scores.",
    route: sites => plan(HOME, sites.map(site => ({ ...site, p: chance(site, "night") })), 1)[0],
  },
];

function run(route, access) {
  const attempts = [];
  const legs = [];
  let time = 0;
  let position = HOME;

  for (const site of route) {
    const arrival = time + seconds(position, site.pos);
    legs.push({ from: position, to: site.pos, start: time, end: arrival, destination: site.name });
    if (arrival > CAP) return { legs, attempts, end: CAP, returned: false };

    const reachable = access[site.id];
    attempts.push({ site, arrival, reachable });
    if (reachable) {
      const finish = arrival + seconds(site.pos, HOME);
      legs.push({ from: site.pos, to: HOME, start: arrival, end: finish, destination: "Start", hasAed: true });
      return { legs, attempts, end: Math.min(finish, CAP), returned: finish <= CAP };
    }
    time = arrival;
    position = site.pos;
  }

  return { legs, attempts, end: time, returned: false };
}

export function buildReplay(scenario) {
  // Plan all three routes from the same listings before revealing the simulated door outcomes.
  const runs = METHODS.map(({ route, ...method }) => {
    const stops = route(SITES);
    return { ...method, stops, ...run(stops, scenario.access) };
  });
  return { runs, duration: Math.ceil(Math.max(...runs.map(run => run.end))) };
}

export function doorAt(run, siteId, time) {
  return run.attempts.find(attempt => attempt.site.id === siteId && time >= attempt.arrival);
}

export function replayFrame(run, time) {
  const clock = Math.min(time, run.end);
  const leg = run.legs.find(segment => clock < segment.end) ?? run.legs.at(-1);
  const progress = Math.max(0, Math.min(1, (clock - leg.start) / (leg.end - leg.start)));
  const position = leg.from.map((point, axis) => point + (leg.to[axis] - point) * progress);

  if (time >= run.end) {
    return { position, status: run.returned ? "Returned with an AED" : "No AED retrieved", done: true };
  }
  return {
    position,
    status: !time ? "Ready" : leg.hasAed ? "Returning with an AED" : "Heading to " + leg.destination,
    done: false,
  };
}
