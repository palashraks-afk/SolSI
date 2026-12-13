import { THREE, stage, lights, mat, paint, rounded } from "./gl.js";
import { HOME, SITES } from "./replay-model.js";

const SCALE = 23000;
const point = ([lat, lon], height = 0) => new THREE.Vector3(lon * SCALE, height, -lat * SCALE);
const POSITIONS = [[35, 50, 35], [22, 5.5, 18], [-1, 7, -24], [-33, 42, 3]];
const TARGETS = [[0, 0, -9], [13, 1.4, 8], [-8, 2, -35], [2, 0, -11]];
const tint = { closest: 0xf29c58, lifegrid: 0x176d60 };

function plate(text, color, width = 4.8) {
  const texture = paint(420, 108, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(5, 5, w - 10, h - 10, 21);
    ctx.fill();
    ctx.font = "700 43px system-ui";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = "#f8fffb";
    ctx.fillText(text, w / 2, h / 2 + 2, w - 34);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: true }));
  sprite.scale.set(width, width * .26, 1);
  return sprite;
}

function architecture(world) {
  const block = (size, xyz, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...xyz);
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  };
  const dark = mat(0x57685f, .92), paving = mat(0xd8d2bc, .95), grass = mat(0x98ab89, .91);
  block([150, .55, 180], [0, -.37, -20], grass);
  for (const x of [-8.3, 0, 13.5, 18.7]) {
    block([3.3, .15, 104], [x, -.045, -14], paving);
    block([2.15, .06, 104], [x, .027, -14], dark);
  }
  for (const z of [-36, -15.9, 0, 8.3, 19]) {
    block([79, .14, 3.1], [2, -.055, z], paving);
    block([79, .055, 1.9], [2, .03, z], dark);
  }
  const palette = ["#d7ccb7", "#c69c84", "#9eb1a3", "#c3b5a0"];
  const walls = palette.map(color => new THREE.MeshStandardMaterial({
    roughness: .88,
    map: paint(128, 160, (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      for (let y = 28; y < 140; y += 25) for (let x = 15; x < 117; x += 24) {
        ctx.fillStyle = "#475952";
        ctx.fillRect(x, y, 13, 15);
        ctx.fillStyle = "#95aa9e";
        ctx.fillRect(x + 6, y, 1, 15);
      }
    }),
  }));
  const roof = mat(0xede5d1, .95);
  const blocks = [
    [-15,-26,8,10,7],[-20,-15,7,8,6],[-8,-44,11,7,7],[-16,-38,5,5,6],
    [5,-26,6,12,8],[10,-22,4,7,6],[23,-24,7,9,7],[28,-12,6,11,8],
    [-15,3,7,12,6],[-6,5,4,5,5],[7,3,5,6,4],[23,9,6,10,6],
    [4,14,4,8,6],[-11,17,7,9,5],[12,17,5,7,5],[27,1,7,8,5],
  ];
  blocks.forEach(([x,z,w,h,d], i) => {
    const wall = walls[i % walls.length];
    block([w,h,d], [x,h/2,z], [wall,wall,roof,roof,wall,wall]);
    block([w + .24,.23,d + .24], [x,h + .13,z], roof);
  });
  const leaf = mat(0x536f50), bark = mat(0x776247);
  for (const [x,z] of [[-5,-28],[-4,-22],[-4,-18],[9,-34],[4,-34],[-12,-10],[-16,-5],[-13,12],[19,14],[23,14],[-3,14],[5,-8],[10,-8]]) {
    block([.18,.96,.18],[x,.48,z],bark);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(.75, 0), leaf);
    crown.position.set(x,1.5,z);
    crown.castShadow = true;
    world.add(crown);
  }
}

function cabinet(world, site) {
  const host = new THREE.Group();
  host.position.copy(point(site.pos));
  const shell = new THREE.Mesh(rounded(1.4, 1.65, .32, .11), mat(0xf4eee1));
  shell.position.y = 1.02;
  shell.castShadow = true;
  const state = new THREE.Mesh(rounded(.96, 1.23, .1, .09), mat(0x768579));
  state.position.set(0, 1.05, .25);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, .09, 24), mat(0xc9bd9d));
  const label = plate(site.id + " · AED", "#263d35");
  label.position.set(0, 2.65, 0);
  const open = plate("REACHABLE", "#176553"), locked = plate("LOCKED", "#8d4734");
  open.position.set(0, 3.8, 0); locked.position.copy(open.position);
  open.visible = locked.visible = false;
  host.add(shell, state, base, label, open, locked);
  world.add(host);
  return { open, locked, state };
}

function ink(world, method, replay) {
  const material = new THREE.MeshBasicMaterial({ color: tint[method] });
  const group = new THREE.Group();
  world.add(group);
  const run = replay.runs.find(run => run.id === (method === "closest" ? "nearest" : "lifegrid"));
  const trails = run.helpers.map(helper => helper.legs.map(leg => {
    const curve = new THREE.LineCurve3(point(leg.from, .18), point(leg.to, .18));
    const geometry = new THREE.TubeGeometry(curve, 24, method === "closest" ? .085 : .12, 6, false);
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return { leg, geometry, mesh };
  }));
  const movers = run.helpers.map((helper, index) => {
    const marker = plate(String(index + 1), method === "closest" ? "#92592f" : "#176553", 2.7);
    group.add(marker);
    return { helper, marker };
  });
  return {
    run,
    setTime(time, visible) {
      group.visible = visible;
      if (!visible) return;
      for (const legs of trails) for (const { leg, geometry, mesh } of legs) {
        const fraction = Math.min(1, Math.max(0, (time - leg.start) / Math.max(.001, leg.end - leg.start)));
        mesh.visible = fraction > 0;
        geometry.setDrawRange(0, Math.floor(geometry.index.count * fraction / 6) * 6);
      }
      for (const { helper, marker } of movers) {
        const leg = helper.legs.find(leg => time < leg.end) ?? helper.legs.at(-1);
        const t = Math.min(1, Math.max(0, (time - leg.start) / Math.max(.001, leg.end - leg.start)));
        marker.position.copy(point(leg.from, 1.1).lerp(point(leg.to, 1.1), t));
      }
    },
    dispose() {
      world.remove(group);
      for (const legs of trails) for (const { geometry } of legs) geometry.dispose();
      for (const { marker } of movers) {
        marker.material.map.dispose();
        marker.material.dispose();
      }
      material.dispose();
    },
  };
}

export function createStreet(container, readFrame) {
  const view = stage(container, { fov: 55, shadows: true });
  if (!view) return false;
  const { scene, camera } = view;
  scene.background = new THREE.Color(0xdce6dd);
  scene.fog = new THREE.Fog(0xdce6dd, 48, 114);
  const sun = lights(scene, { key: 2.5, fill: 1.36, shadows: true });
  sun.position.set(-18, 45, 20);
  sun.target.position.set(0, 0, -15);
  scene.add(sun.target);
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 41, bottom: -38, far: 115 });
  architecture(scene);
  const cabinets = SITES.map(site => cabinet(scene, site));
  const start = plate("START", "#23423e");
  start.position.copy(point(HOME, 2.4));
  scene.add(start);

  let sceneCase, closest, lifegrid, cameraPath, lookPath, previous = -1, previousAspect = 0;
  const redraw = view.run(() => {
    const { progress, replay, baselineTime, plannedTime } = readFrame();
    if (replay !== sceneCase) {
      sceneCase = replay;
      closest?.dispose(); lifegrid?.dispose();
      closest = ink(scene, "closest", replay);
      lifegrid = ink(scene, "lifegrid", replay);
      previous = -1;
      const first = closest.run.helpers[0].stops[0].pos;
      const next = lifegrid.run.helpers[0].stops[0].pos;
      const close = point(first), better = point(next);
      const positions = POSITIONS.map(row => new THREE.Vector3(...row));
      const targets = TARGETS.map(row => new THREE.Vector3(...row));
      positions[1].set(close.x + 10, 5.5, close.z + 13);
      targets[1].set(close.x, 1.65, close.z);
      positions[2].set(better.x + 4, 6.9, better.z + 15);
      targets[2].set(better.x, 1.5, better.z);
      cameraPath = new THREE.CatmullRomCurve3(positions);
      lookPath = new THREE.CatmullRomCurve3(targets);
    }
    if (progress !== previous || camera.aspect !== previousAspect) {
      previous = progress;
      previousAspect = camera.aspect;
      const eye = cameraPath.getPoint(progress);
      const aim = lookPath.getPoint(progress);
      const spread = camera.aspect < .85 ? 1.3 : 1;
      camera.position.copy(aim).addScaledVector(eye.sub(aim), spread);
      camera.lookAt(aim);
      closest.setTime(baselineTime, progress > .05);
      lifegrid.setTime(plannedTime, progress > .35);
      const evidence = [
        ...closest.run.helpers.flatMap(helper => helper.attempts.filter(stop => stop.arrival <= baselineTime)),
        ...lifegrid.run.helpers.flatMap(helper => helper.attempts.filter(stop => stop.arrival <= plannedTime)),
      ];
      cabinets.forEach(({ open, locked, state }, index) => {
        const known = evidence.find(stop => stop.site.id === SITES[index].id);
        open.visible = known?.reachable === true;
        locked.visible = known?.reachable === false;
        state.material.color.setHex(open.visible ? 0x39836d : locked.visible ? 0xb2634e : 0x768579);
      });
    }
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) container.addEventListener("street-frame", redraw);
  return true;
}
