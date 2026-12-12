// Recognition models. Manufacturer references are linked on the relevant models.
const dark = "#243344";
const white = "#f5f7f8";
const orange = "#ed641e";

const circle = Array.from({ length: 32 }, (_, i) => {
  const angle = 2 * Math.PI * i / 32;
  return [Math.cos(angle), Math.sin(angle)];
});

function skin(rows, color, opacity = 1, caps = true) {
  const faces = caps ? [{ vertices: rows[0], color, opacity }] : [];
  for (let i = 1; i < rows.length; i++) {
    const prior = rows[i - 1], next = rows[i];
    for (let j = 0; j < prior.length; j++) {
      const k = (j + 1) % prior.length;
      faces.push({ vertices: [prior[j], next[j], next[k], prior[k]], color, opacity });
    }
  }
  if (caps) faces.push({ vertices: rows.at(-1).slice().reverse(), color, opacity });
  return faces;
}

function loft(center, profile, color, opacity = 1) {
  const [cx, cy, cz] = center;
  return skin(profile.map(([y, rx, rz = rx]) => circle.map(([x, z]) => [
    cx + x * rx, cy + y, cz + z * rz,
  ])), color, opacity);
}

function ellipsoid(center, [rx, ry, rz], color) {
  const profile = Array.from({ length: 13 }, (_, i) => {
    const angle = Math.PI * i / 12;
    const span = Math.max(.002, Math.sin(angle));
    return [-ry * Math.cos(angle), rx * span, rz * span];
  });
  return loft(center, profile, color);
}

function roundedRect(width, height, radius) {
  const points = [];
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (width / 2 - radius);
    const cy = (corner < 2 ? 1 : -1) * (height / 2 - radius);
    for (let i = 0; i <= 5; i++) {
      const angle = (corner + i / 5) * Math.PI / 2;
      points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  }
  return points;
}

function panelCap([x, y, z], width, height, radius, direction, color, opacity) {
  // Smaller cap faces let overlapping controls sort against the housing locally.
  const across = Math.ceil(width / .18), down = Math.ceil(height / .18);
  const faces = [];
  function point(column, row) {
    const v = (row / down - .5) * height;
    const corner = Math.max(0, Math.abs(v) - height / 2 + radius);
    const edge = width / 2 - radius + Math.sqrt(Math.max(0, radius ** 2 - corner ** 2));
    return [x + (2 * column / across - 1) * edge, y + v, z];
  }
  for (let row = 0; row < down; row++) {
    for (let col = 0; col < across; col++) {
      const vertices = [point(col,row),point(col+1,row),point(col+1,row+1),point(col,row+1)];
      faces.push({ vertices: direction > 0 ? vertices : vertices.reverse(), color, opacity });
    }
  }
  return faces;
}

function panel([x, y, z], [width, height, depth], radius, color, opacity = 1) {
  const edge = Math.min(depth * .3, radius * .45);
  const rings = [[-depth / 2, edge], [-depth / 2 + edge, 0],
    [depth / 2 - edge, 0], [depth / 2, edge]];
  // The XY loop is counterclockwise. Reverse it for a loft along Z.
  const sides = skin(rings.map(([offset, inset]) =>
    roundedRect(width - 2 * inset, height - 2 * inset, radius - inset)
      .reverse().map(([u, v]) => [x + u, y + v, z + offset])
  ), color, opacity, false);
  for (const direction of [-1, 1]) {
    sides.push(...panelCap([x,y,z+direction*depth/2], width-2*edge, height-2*edge,
      radius-edge, direction, color, opacity));
  }
  return sides;
}

function decal([x, y, z], [w, h], label, color) {
  return { vertices: [[x-w/2,y-h/2,z], [x+w/2,y-h/2,z], [x+w/2,y+h/2,z], [x-w/2,y+h/2,z]], color, label };
}

function frontDisc([x, y, z], radius, depth, color) {
  return loft([0, 0, 0], [[-depth/2,radius*.91],[-depth*.23,radius],
    [depth*.24,radius],[depth/2,radius*.87]], color)
    .map(face => ({ ...face, vertices: face.vertices.map(([a,b,c]) => [x+a,y-c,z+b]) }));
}

function cross([x, y, z], size, color) {
  return [
    ...panel([x,y,z], [size,size*.32,.014], .03, color),
    ...panel([x,y,z+.008], [size*.32,size,.014], .03, color),
  ];
}

function unit(vector) {
  const length = Math.hypot(...vector);
  return vector.map(value => value / length);
}

function difference(a, b) {
  return a.map((value, axis) => value - b[axis]);
}

function tubePath(points, radius, color) {
  const rows = points.map((p, i) => {
    const [x,y,z] = unit(difference(points[Math.min(i+1, points.length-1)], points[Math.max(i-1, 0)]));
    const side = Math.abs(z) < .98 ? unit([y,-x,0]) : unit([0,z,-y]);
    const [a,b,c] = side;
    const binormal = [b*z-c*y,c*x-a*z,a*y-b*x];
    return Array.from({ length: 12 }, (_, j) => {
      const angle = 2 * Math.PI * j / 12;
      return p.map((value, axis) => value + radius *
        (Math.cos(angle) * side[axis] + Math.sin(angle) * binormal[axis]));
    });
  });
  return skin(rows, color);
}

function aed() {
  // 21 x 19 x 7.2 cm housing, shown standing on its back edge.
  return [
    ...panel([0,0,-.02], [2.60,2.35,.86], .33, "#334c60"),
    ...panel([0,0,.38], [2.48,2.23,.19], .29, "#517286"),
    ...panel([-.43,.03,.48], [1.56,1.64,.11], .24, "#20394c"),
    ...panel([-.43,.03,.55], [1.39,1.46,.11], .20, "#c8dce0"),
    ...panel([-.43,-.15,.62], [.94,.77,.016], .10, "#a7c0c8"),
    // Two pad shapes are visible under the cartridge cover.
    ...panel([-.61,.01,.64], [.30,.40,.025], .13, white),
    ...panel([-.23,-.27,.64], [.30,.40,.025], .13, white),
    ...tubePath([[-.62,-.19,.645],[-.66,-.49,.645],[-.58,-.55,.645],[-.27,-.55,.645],[-.23,-.47,.645]], .024, dark),
    ...panel([-.43,.80,.62], [.90,.29,.18], .11, "#277a42"),
    decal([-.43,.80,.72], [.58,.17], "PULL", white),
    ...frontDisc([.81,.64,.49], .128,.075,"#299251"),
    decal([.81,.64,.535], [.145,.19], "⏻", white),
    ...frontDisc([.81,.30,.49], .112,.065,"#2766a8"),
    decal([.81,.30,.53], [.12,.16], "i", white),
    ...frontDisc([.81,-.18,.49], .19,.09,"#e87224"),
    decal([.81,-.18,.55], [.20,.26], "ϟ", white),
    ...frontDisc([.77,.89,.48], .042,.032,"#79d65b"),
    ...Array.from({ length: 5 }, (_, i) =>
      panel([.78,-.59-i*.067,.483],[.32-i*.019,.021,.015],.010,dark)).flat(),
    decal([-.42,-.91,.481], [.90,.15], "AED", white),
    ...panel([.39,-.08,-.47], [1.05,1.60,.09], .14, "#263e50"),
    ...panel([-.62,.61,-.47], [.53,.19,.08], .06, "#253745"),
  ];
}

function naloxone() {
  return [
    ...loft([0,0,0], [[-.57,.35],[-.52,.43],[-.34,.46],[.11,.45],[.27,.37],[.45,.19],
      [.89,.153],[1.08,.121],[1.13,.085]], "#e6edf0"),
    ...panel([0,.02,0], [1.44,.22,.46], .11, "#edf3f5"),
    ...panel([0,.02,.30], [.75,.22,.36], .10, "#dce6eb"),
    ...frontDisc([0,.02,.49], .044,.026, "#bccbd2"),
    ...loft([0,0,0], [[-1.11,.32],[-1.08,.40],[-.94,.40],[-.90,.28],
      [-.87,.21],[-.56,.21]], "#bf2c34"),
    ...loft([0,0,0], [[1.129,.033],[1.134,.027]], "#536671"),
  ];
}

function autoInjector(labelColor, name) {
  // The clear twist cap encloses the orange guard on the current version.
  return [
    ...loft([0,0,0], [[-.90,.258,.218],[-.83,.272,.236],[-.70,.272,.236]], "#ecedef"),
    ...loft([0,0,0], Array.from({ length: 13 }, (_, i) => [-.70 + i * 1.43/12,.274,.238]), labelColor),
    ...loft([0,0,0], [[.73,.274,.238],[1.09,.272,.236],[1.22,.250,.218],
      [1.29,.198,.184]], "#ecedef"),
    ...panel([0,.72,.247], [.36,.35,.031], .12, "#323e48"),
    ...panel([0,.73,.269], [.235,.228,.020], .08, "#e5eef0"),
    ...panel([0,.73,.283], [.143,.12,.013], .052, "#47aa57"),
    decal([0,.29,.255], [.49,.22], name, "#202833"),
    decal([0,.06,.255], [.43,.13], name.endsWith("Jr") ? "0.15 mg" : "0.3 mg", "#202833"),
    ...loft([0,0,0], [[-.94,.280,.243],[-.88,.281,.244],[-.83,.278,.240]], "#f5f8fa"),
    ...loft([0,0,0], [[-1.36,.133,.120],[-1.33,.185,.166],[-.89,.208,.177]], "#ed661f"),
    ...loft([0,0,0], [[-1.46,.219,.196],[-1.42,.279,.248],[-1.32,.298,.266],
      [-.95,.299,.266],[-.92,.281,.251]], "#a8c9d8", .34),
    ...loft([0,0,0], [[-1.48,.203,.198],[-1.45,.220,.213]], "#b7d6df", .61),
    decal([0,-1.18,.276], [.44,.29], ["TWIST TO", "REMOVE CAP"], "#303e49"),
  ];
}

function tourniquet() {
  return [
    ...tubePath([[-1.44,-.38,0],[-1.23,-.38,-.33],[-.67,-.37,-.45],[.48,-.37,-.45],
      [1.07,-.37,-.29],[1.21,-.37,-.06],[1.11,-.37,.20],[.74,-.37,.32]], .099, "#252a2f"),
    ...panel([-.18,-.18,.17], [2.48,.46,.13], .13, "#333a40"),
    ...panel([-1.30,-.18,.22], [.36,.37,.13], .17, "#b3202f"),
    ...panel([.11,.02,.225], [1.49,.54,.17], .15, "#20282e"),
    ...tubePath([[-.62,.37,.38],[-.39,.37,.38],[-.18,.37,.38],[.33,.37,.38],[.53,.37,.38],[.77,.37,.38]], .093, "#192228"),
    ...Array.from({ length: 7 }, (_, i) => tubePath([[-.57+i*.20,.37,.38],
      [-.522+i*.20,.37,.38]], .104, "#333d42")).flat(),
    ...tubePath([[.56,.21,.35],[.56,.53,.35],[.80,.53,.35],[.80,.21,.35]], .071, "#242e35"),
    ...panel([.64,.55,.37], [.51,.18,.14], .07, "#c7c9c9"),
    decal([.64,.55,.447], [.32,.105], "TIME", dark),
    ...tubePath([[.91,-.42,.30],[1.26,-.42,.30],[1.26,.01,.30],[.91,.01,.30],[.91,-.42,.30]], .064, "#19232b"),
  ];
}

function lifeRing() {
  const segments = 64, sections = 16;
  function point(i, j) {
    const u = i * 2 * Math.PI / segments, v = j * 2 * Math.PI / sections;
    const radius = .90 + .241 * Math.cos(v);
    return [radius*Math.cos(u), radius*Math.sin(u), .176*Math.sin(v)];
  }
  const faces = [];
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sections; j++) {
      const color = i % 16 < 3 || i % 16 === 15 ? white : orange;
      faces.push({ vertices: [point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)], color });
    }
  }
  for (let quarter = 0; quarter < 4; quarter++) {
    const rope = Array.from({ length: 17 }, (_, i) => {
      const angle = (quarter + i/16) * Math.PI / 2;
      const radius = 1.087 + Math.sin(i*Math.PI/16)*.20;
      return [radius*Math.cos(angle),radius*Math.sin(angle),.055];
    });
    faces.push(...tubePath(rope, .027, "#e4dbbd"));
  }
  return faces;
}

function person() {
  const tone = "#a76b49", shirt = "#3b667d", pants = "#344052";
  const model = [
    ...ellipsoid([0,1.41,0],[.164,.219,.170],tone),
    ...ellipsoid([0,1.52,-.026],[.166,.134,.167],"#302722"),
    ...ellipsoid([0,1.39,.157],[.030,.044,.028],tone),
    ...loft([0,0,0], [[1.11,.10,.09],[1.25,.093,.083]], tone),
    ...loft([0,0,0], [[.34,.212,.126],[.59,.205,.123],[.80,.25,.139],
      [1.00,.316,.143],[1.12,.205,.113],[1.17,.112,.093]], shirt),
    ...ellipsoid([0,.29,0],[.252,.175,.145], pants),
  ];
  for (const side of [-1,1]) {
    model.push(
      ...ellipsoid([side*.16,1.405,-.003],[.025,.052,.032],tone),
      ...ellipsoid([side*.316,.987,0],[.097,.156,.109],shirt),
      ...loft([side*.386,.72,0], [[-.15,.060,.058],[.00,.070,.076],
        [.22,.077,.082]],tone),
      ...loft([side*.428,.39,.01], [[-.15,.045,.046],[.04,.059,.062],
        [.22,.061,.057]],tone),
      ...ellipsoid([side*.445,.187,.025],[.048,.099,.047],tone),
      ...loft([side*.13,0,0], [[-.51,.089,.093],[-.22,.116,.121],
        [.04,.130,.141],[.29,.128,.139]], pants),
      ...loft([side*.151,0,0], [[-1.22,.055,.070],[-.91,.080,.087],
        [-.70,.085,.090],[-.49,.089,.094]], pants),
      ...ellipsoid([side*.154,-1.258,.070],[.087,.065,.149],dark),
      ...ellipsoid([side*.244,-.13,.024],[.024,.070,.071],white),
      ...ellipsoid([side*.254,-.13,.030],[.022,.053,.055],orange),
    );
  }
  return model;
}

function firstAidKit() {
  return [
    ...panel([0,-.11,-.12],[2.43,1.65,.77],.25,"#245b4a"),
    ...panel([0,-.11,.28],[2.44,1.66,.19],.25,"#173b33"),
    ...panel([0,-.11,.42],[2.41,1.61,.24],.24,"#32795a"),
    ...tubePath([[-.42,.66,.04],[-.42,.99,.04],[-.32,1.09,.04],
      [.32,1.09,.04],[.42,.99,.04],[.42,.66,.04]], .091, "#253732"),
    ...panel([-.77,.54,.52],[.25,.30,.12],.055,"#283837"),
    ...panel([.77,.54,.52],[.25,.30,.12],.055,"#283837"),
    ...cross([0,-.08,.55],.68,white),
    decal([0,-.60,.57],[1.03,.155],"FIRST AID",white),
  ];
}

function extinguisher() {
  return [
    ...loft([0,0,0], [[-1.17,.36],[-1.14,.422],[-1.04,.46],[.31,.46],
      [.46,.425],[.59,.31],[.64,.18]], "#c32c32"),
    ...loft([0,0,0], [[.64,.17],[.73,.18],[.78,.139]], "#9b8252"),
    ...panel([.08,.82,0],[.64,.15,.25],.052,dark),
    ...panel([.16,.98,0],[.79,.115,.23],.045,dark),
    ...frontDisc([-.04,.79,.20],.142,.087,"#485259"),
    ...frontDisc([-.04,.79,.251],.105,.015,white),
    decal([-.04,.79,.261],[.12,.118],"◴","#386746"),
    ...panel([0,-.28,.449],[.58,.78,.035],.06,"#ede5d9"),
    decal([0,-.17,.471],[.41,.18],"ABC", "#31373c"),
    ...tubePath([[-.15,.82,0],[-.41,.80,.03],[-.57,.64,.06],[-.59,.34,.075],
      [-.57,.09,.086],[-.56,-.24,.091],[-.54,-.51,.094]], .051, "#263139"),
    ...tubePath([[-.54,-.44,.094],[-.53,-.69,.098]], .074, "#263139"),
    ...loft([0,0,0], [[-1.18,.40],[-1.09,.455]], "#97252b"),
  ];
}

function emergencyPhone() {
  return [
    ...panel([0,-.06,-.08],[1.44,2.18,.52],.15,"#235785"),
    ...panel([0,-.04,.214],[1.19,1.91,.12],.105,"#bac9d0"),
    ...panel([0,.66,.282],[.89,.31,.05],.055,"#163c65"),
    decal([0,.66,.313],[.77,.19],"EMERGENCY",white),
    ...Array.from({ length: 5 }, (_, i) =>
      panel([0,.34-i*.073,.282],[.55,.032,.014],.016,"#4b5b67")).flat(),
    ...frontDisc([0,-.44,.29],.235,.10,"#55616b"),
    ...frontDisc([0,-.44,.353],.164,.075,"#bd2c38"),
    decal([0,-.75,.28],[.42,.12],"CALL",dark),
    ...loft([0,0,0], [[1.02,.24,.23],[1.21,.24,.23],[1.27,.19,.18]], "#367ab9"),
  ];
}

const epipenLabel = "https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/019430Orig1s120lbl.pdf#page=20";

export const EQUIPMENT_MODELS = {
  aed: { title: "Philips HeartStart OnSite AED", size: 1.62, mesh: aed,
    reference: "https://www.documents.philips.com/doclib/enc/fetch/577817/577818/21272985/HS1_Defibrillator_Owner_s_Manual%2C_%28ENG%29_Edition_14.pdf#page=3" },
  naloxone: { title: "Narcan-style nasal spray device", size: 1.23, mesh: naloxone,
    reference: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/208411Orig1s009lbl.pdf" },
  bleed: { title: "CAT Gen 7–style tourniquet", size: 1.56, mesh: tourniquet,
    reference: "https://www.narescue.com/downloadable/download/sample/sample_id/141/#page=2" },
  drowning: { title: "Life ring", size: 1.43, mesh: lifeRing },
  firstaid: { title: "First-aid kit", size: 1.44, mesh: firstAidKit },
  extinguisher: { title: "Fire extinguisher", size: 1.34, mesh: extinguisher },
  phone: { title: "Emergency call box", size: 1.39, mesh: emergencyPhone },
  "epipen-twist": { title: "EpiPen auto-injector", size: 1.53, mesh: () => autoInjector("#e3b725","EpiPen"), reference: epipenLabel },
  "epipen-jr-twist": { title: "EpiPen Jr auto-injector", size: 1.53, mesh: () => autoInjector("#86bd64","EpiPen Jr"), reference: epipenLabel },
  "outer-thigh": { title: "Full-body view of outer thighs", size: 1.58, centerY: .16, mesh: person },
};
