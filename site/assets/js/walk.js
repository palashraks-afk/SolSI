const TO_RADIANS = Math.PI / 180;
const CELL_DEGREES = 0.001;
const SNAP_LIMIT = 85;
export const WALK_SPEED = 1.4;

export function metres(a, b) {
  const dLat = (b[0] - a[0]) * TO_RADIANS;
  const dLon = (b[1] - a[1]) * TO_RADIANS;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * TO_RADIANS) * Math.cos(b[0] * TO_RADIANS) * Math.sin(dLon / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

class MinHeap {
  values = [];

  push(entry) {
    let i = this.values.length;
    this.values.push(entry);
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.values[parent][0] <= entry[0]) break;
      this.values[i] = this.values[parent];
      i = parent;
    }
    this.values[i] = entry;
  }

  pop() {
    const first = this.values[0];
    const last = this.values.pop();
    if (this.values.length === 0) return first;
    let i = 0;
    while (2 * i + 1 < this.values.length) {
      let child = 2 * i + 1;
      if (this.values[child + 1]?.[0] < this.values[child][0]) child += 1;
      if (this.values[child][0] >= last[0]) break;
      this.values[i] = this.values[child];
      i = child;
    }
    this.values[i] = last;
    return first;
  }
}

function distances(adjacency, origin, parent) {
  const result = new Float64Array(adjacency.length).fill(Infinity);
  const next = new MinHeap();
  result[origin] = 0;
  next.push([0, origin]);
  while (next.values.length) {
    const [distance, node] = next.pop();
    if (distance !== result[node]) continue;
    for (const [neighbor, length] of adjacency[node]) {
      const alternative = distance + length;
      if (alternative < result[neighbor]) {
        result[neighbor] = alternative;
        if (parent) parent[neighbor] = node;
        next.push([alternative, neighbor]);
      }
    }
  }
  return result;
}

export function contains(bounds, point) {
  return point[0] >= bounds[0] && point[0] <= bounds[2] && point[1] >= bounds[1] && point[1] <= bounds[3];
}

export function createWalkGraph(graph) {
  const { nodes, edges, bounds } = graph;
  const forward = nodes.map(() => []);
  const backward = nodes.map(() => []);
  const grid = new Map();
  nodes.forEach((point, i) => {
    const key = point.map(v => Math.floor(v / CELL_DEGREES)).join(",");
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(i);
  });
  for (const [a, b, length] of edges) {
    forward[a].push([b, length]);
    backward[b].push([a, length]);
  }

  function snap(point) {
    const lat = Math.floor(point[0] / CELL_DEGREES);
    const lon = Math.floor(point[1] / CELL_DEGREES);
    const lonRadius = Math.ceil(1 / Math.max(.01, Math.cos(point[0] * TO_RADIANS)));
    let best = null, gap = SNAP_LIMIT;
    for (let y = lat - 1; y <= lat + 1; y += 1) {
      for (let x = lon - lonRadius; x <= lon + lonRadius; x += 1) {
        for (const i of grid.get(`${y},${x}`) ?? []) {
          const distance = metres(point, nodes[i]);
          if (distance <= gap) {
            best = i;
            gap = distance;
          }
        }
      }
    }
    return best === null ? null : { index: best, gap };
  }

  return {
    source: graph.source,
    from(origin) {
      if (!contains(bounds, origin)) return null;
      const start = snap(origin);
      if (!start) return null;
      const parent = new Int32Array(nodes.length).fill(-1);
      const out = distances(forward, start.index, parent);
      const back = distances(backward, start.index);
      const estimate = point => {
        if (!contains(bounds, point)) return { method: "straight_line" };
        if (metres(origin, point) < 1) return { method: "network", outbound: 0, inbound: 0 };
        const end = snap(point);
        if (!end) return { method: "no_connection" };
        const gap = start.gap + end.gap;
        return Number.isFinite(out[end.index])
          ? { method: "network", outbound: out[end.index] + gap, inbound: back[end.index] + gap }
          : { method: "no_connection" };
      };
      estimate.pathTo = point => {
        if (!contains(bounds, point)) return null;
        if (metres(origin, point) < 1) return [origin, point];
        const end = snap(point);
        if (!end || !Number.isFinite(out[end.index])) return null;
        const path = [];
        for (let node = end.index; node !== -1; node = parent[node]) path.push(nodes[node]);
        return [origin, ...path.reverse(), point];
      };
      return estimate;
    },
  };
}
