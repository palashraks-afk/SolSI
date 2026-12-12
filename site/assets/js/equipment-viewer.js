import { EQUIPMENT_MODELS } from "./equipment-models.js";

const START_YAW = -.48;
const START_PITCH = .22;
const TURN = Math.PI / 12;

function normal(a, b, c) {
  const [x, y, z] = b.map((value, i) => value - a[i]);
  const [u, v, w] = c.map((value, i) => value - a[i]);
  return [y * w - z * v, z * u - x * w, x * v - y * u];
}

function draw(ctx, faces, model, yaw, pitch) {
  const { width, height } = ctx.canvas;
  const scale = Math.min(width, height) * .408 / model.size;
  const centerY = model.centerY ?? 0;
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const camera = model.size * 6.5;

  function rotate([x, y, z]) {
    const shifted = y - centerY;
    const depth = -x * sy + z * cy;
    return [x * cy + z * sy, shifted * cp - depth * sp, shifted * sp + depth * cp];
  }

  function project([x, y, depth]) {
    const perspective = camera / (camera - depth);
    return [width / 2 + x * scale * perspective, height / 2 - y * scale * perspective];
  }

  const visible = [];
  for (const face of faces) {
    const rotated = face.vertices.map(rotate);
    const points = rotated.map(project);
    const [nx, ny, nz] = normal(...rotated);
    const depth = rotated.reduce((sum, p) => sum + p[2], 0) / rotated.length;
    // Cull using the perspective camera direction at the face.
    const [ax, ay, az] = rotated[0];
    if (-nx * ax - ny * ay + nz * (camera - az) <= 0) continue;
    const light = Math.max(0, (-nx * .42 + ny * .63 + nz * .65) / Math.hypot(nx, ny, nz));
    const shade = face.label ? 1 : .68 + light * .32;
    const color = "rgb(" + face.rgb.map(channel => Math.round(channel * shade)).join(",") + ")";
    visible.push({ points, depth, color, label: face.label, opacity: face.opacity ?? 1 });
  }

  visible.sort((a, b) => a.depth - b.depth);
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = .85;
  ctx.lineJoin = "round";
  for (const { points, color, label, opacity } of visible) {
    ctx.fillStyle = color;
    if (label) {
      const [bottomLeft, bottomRight, , topLeft] = points;
      const lines = Array.isArray(label) ? label : [label];
      ctx.save();
      ctx.transform(
        bottomRight[0] - bottomLeft[0], bottomRight[1] - bottomLeft[1],
        bottomLeft[0] - topLeft[0], bottomLeft[1] - topLeft[1], topLeft[0], topLeft[1],
      );
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 " + (lines.length > 1 ? ".38" : ".74") + "px system-ui, sans-serif";
      lines.forEach((line, i) => ctx.fillText(line, .5, (i + .5) / lines.length, .97));
      ctx.restore();
      continue;
    }
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    if (opacity === 1) {
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function attachEquipmentViewer(host, key, showPerson) {
  if (!host || !Object.hasOwn(EQUIPMENT_MODELS, key)) return () => {};
  host.innerHTML = `<figure class="equipment-view">
    <figcaption><strong class="model-title"></strong><span class="model-caption"></span><a class="model-reference" target="_blank" rel="noopener" hidden>Model reference</a></figcaption>
    ${showPerson ? `<div class="model-controls model-views" role="group" aria-label="Choose a view">
      <button type="button" data-view="${key}" aria-pressed="true">Auto-injector</button>
      <button type="button" data-view="outer-thigh" aria-pressed="false">Full body</button>
    </div>` : ""}
    <canvas tabindex="0" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home">The 3D view needs canvas support. Use the written steps above.</canvas>
    <div class="model-controls" role="group" aria-label="Rotate the model">
      <button type="button" data-turn="left" aria-label="Turn left">←</button>
      <button type="button" data-turn="right" aria-label="Turn right">→</button>
      <button type="button" data-turn="up" aria-label="Tilt up">↑</button>
      <button type="button" data-turn="down" aria-label="Tilt down">↓</button>
      <button type="button" data-turn="reset">Reset view</button>
    </div>
    <p class="small">Drag to rotate, or use the arrow controls.</p>
  </figure>`;
  const canvas = host.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    host.replaceChildren(Object.assign(document.createElement("p"), {
      textContent: "The 3D view is unavailable here. The written steps are above.",
    }));
    return () => {};
  }
  let model, faces, yaw = START_YAW, pitch = START_PITCH;
  let drag = null;

  function render() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr);
    if (!width || !height || !model) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    draw(ctx, faces, model, yaw, pitch);
  }

  function turn(direction) {
    if (direction === "reset") {
      yaw = START_YAW;
      pitch = START_PITCH;
    } else {
      const [right, up] = { left:[-1,0], right:[1,0], up:[0,1], down:[0,-1] }[direction];
      yaw += right * TURN;
      pitch = Math.max(-1.4, Math.min(1.4, pitch + up * TURN));
    }
    render();
  }

  function selectModel(id) {
    model = EQUIPMENT_MODELS[id];
    faces = model.mesh().map(face => ({
      ...face, rgb: face.color.slice(1).match(/../g).map(hex => parseInt(hex, 16)),
    }));
    canvas.setAttribute("aria-label", model.title + " interactive 3D view");
    host.querySelector(".model-title").textContent = model.title;
    host.querySelector(".model-caption").textContent = id === "outer-thigh"
      ? "Orange markers show the middle of the outer thighs."
      : showPerson ? "Choose Full body to see the outer thighs marked."
        : "Practice illustration. Equipment designs vary.";
    const reference = host.querySelector(".model-reference");
    reference.hidden = !model.reference;
    if (model.reference) reference.href = model.reference;
    else reference.removeAttribute("href");
    for (const button of host.querySelectorAll("[data-view]")) {
      button.setAttribute("aria-pressed", String(button.dataset.view === id));
    }
    turn("reset");
  }

  host.querySelector("figure").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (button?.dataset.turn) turn(button.dataset.turn);
    if (button?.dataset.view) selectModel(button.dataset.view);
  });
  canvas.addEventListener("keydown", event => {
    const direction = { ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down", Home:"reset" }[event.key];
    if (!direction) return;
    event.preventDefault();
    turn(direction);
  });
  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (!drag || !event.isPrimary) return;
    yaw += (event.clientX - drag.x) * .011;
    pitch = Math.max(-1.4, Math.min(1.4, pitch + (event.clientY - drag.y) * .011));
    drag = { x: event.clientX, y: event.clientY };
    render();
  });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });
  const resize = new ResizeObserver(render);
  resize.observe(canvas);
  selectModel(key);
  return () => resize.disconnect();
}
