// These simplified 3D shapes are for recognizing equipment during practice.
const teal = "#11756c", dark = "#253746", silver = "#d5e1e8", white = "#f5fbfe";
const orange = "#ed721c";

function rings(sections, points, center, color, tilt = 0) {
  const [cx, cy, cz] = center;
  const circles = sections.map(([y, sx, sz]) => points.map(([x, z]) => [
    cx + x * sx * Math.cos(tilt) - y * Math.sin(tilt),
    cy + x * sx * Math.sin(tilt) + y * Math.cos(tilt),
    cz + z * sz,
  ]));
  const faces = [{ vertices: circles[0], color }];
  for (let row = 1; row < circles.length; row++) {
    const a = circles[row - 1], b = circles[row];
    for (let n = 0; n < a.length; n++) {
      const next = (n + 1) % a.length;
      faces.push({ vertices: [a[n], b[n], b[next], a[next]], color });
    }
  }
  faces.push({ vertices: circles.at(-1).slice().reverse(), color });
  return faces;
}

const round = Array.from({ length: 24 }, (_, i) => {
  const angle = 2 * Math.PI * i / 24;
  return [Math.cos(angle), Math.sin(angle)];
});
const bevel = [[1,.8],[.8,1],[-.8,1],[-1,.8],[-1,-.8],[-.8,-1],[.8,-1],[1,-.8]];

function tube(center, radius, height, color, tilt = 0) {
  return rings([[-height/2, radius, radius], [height/2, radius, radius]], round, center, color, tilt);
}

function box(center, [width, height, depth], color) {
  return rings([[-height/2, width/2, depth/2], [height/2, width/2, depth/2]], bevel, center, color);
}

function oval(center, [rx, ry, rz], color, tilt = 0) {
  const sections = Array.from({ length: 12 }, (_, i) => {
    const angle = Math.PI * i / 11;
    const span = Math.max(.001, Math.sin(angle));
    return [-ry * Math.cos(angle), rx * span, rz * span];
  });
  return rings(sections, round, center, color, tilt);
}

function lifeRing() {
  const length = 48, width = 12;
  const point = (i, j) => {
    const u = i * 2 * Math.PI / length, v = j * 2 * Math.PI / width;
    const radius = .89 + .22 * Math.cos(v);
    return [radius * Math.cos(u), radius * Math.sin(u), .22 * Math.sin(v)];
  };
  const faces = [];
  for (let i = 0; i < length; i++) {
    for (let j = 0; j < width; j++) {
      faces.push({
        vertices: [point(i,j), point(i+1,j), point(i+1,j+1), point(i,j+1)],
        color: i % 12 < 2 ? white : orange,
      });
    }
  }
  return faces;
}

function aed() {
  return [
    ...box([0,-.08,0], [2.45,1.73,.82], "#c12732"),
    ...box([0,-.08,.39], [2.07,1.35,.14], "#eef3f4"),
    ...box([-.30,1.02,0], [.21,.48,.38], dark),
    ...box([.30,1.02,0], [.21,.48,.38], dark),
    ...box([0,1.26,0], [.78,.19,.38], dark),
    ...box([-.3,.22,.49], [1.05,.42,.08], "#2d4d5c"),
    ...box([-.3,.22,.54], [.76,.24,.03], "#73c8c4"),
    ...oval([.64,-.21,.47], [.22,.22,.09], orange),
    ...oval([-.7,-.43,.46], [.10,.10,.06], teal),
  ];
}

function naloxone() {
  return [
    ...tube([0,.18,0], .36, .96, white),
    ...tube([0,.73,0], .17,.25,silver),
    ...tube([0,.99,0], .13,.37,white),
    ...tube([0,1.20,0], .18,.11,dark),
    ...box([0,-.29,0], [1.36,.23,.78], "#e9f1f6"),
    ...tube([0,-.64,0], .19,.62,teal),
    ...tube([0,-.99,0], .38,.16,teal),
  ];
}

function tourniquet() {
  return [
    ...box([0,0,0], [2.65,.48,.16], "#3e4c58"),
    ...box([.2,-.12,.17], [.91,.72,.22], dark),
    ...box([1.21,0,.18], [.36,.64,.36], "#192a36"),
    ...tube([.18,.22,.35], .13,1.29, "#111e29", Math.PI/2),
    ...box([-.95,0,.12], [.52,.39,.12], "#c3343a"),
  ];
}

function autoInjector(labelColor) {
  return [
    ...tube([0,.18,0], .30,2.29,white),
    ...tube([0,.91,0], .29,.58,"#d5e2e8"),
    ...tube([0,-.72,0], .305,1.12,labelColor),
    ...box([0,-.21,.305],[.24,.56,.035],white),
    ...box([0,-.20,.326],[.16,.39,.018],dark),
    ...box([0,-.22,.339],[.11,.29,.015],"#58ac76"),
    ...tube([0,-1.08,0],.315,.20,orange),
    ...tube([0,-1.32,0],.339,.33,"#cedee6"),
  ];
}

function person() {
  const skin = "#b37c5b", top = "#457b9c", trousers = "#324d6a";
  const torso = [[-.36,.33,.21],[-.13,.34,.22],[.20,.38,.21],[.40,.45,.23],[.53,.28,.17]];
  const model = [
    ...oval([0,.86,0],[.235,.30,.22],skin),
    ...tube([0,.56,0],.13,.25,skin),
    ...rings(torso,round,[0,0,0],top),
    ...oval([0,-.41,0],[.37,.27,.23],trousers),
  ];
  for (const side of [-1,1]) {
    model.push(
      ...oval([side*.46,.27,0],[.13,.28,.14],top,side*.22),
      ...oval([side*.58,-.08,0],[.10,.27,.11],skin,side*.28),
      ...oval([side*.66,-.32,.03],[.095,.13,.075],skin),
      ...oval([side*.21,-.76,0],[.205,.50,.20],trousers,side*.09),
      ...oval([side*.25,-1.33,0],[.15,.40,.145],trousers,side*-.04),
      ...oval([side*.26,-1.68,.10],[.16,.11,.24],dark),
      ...oval([side*.392,-.72,.045],[.078,.12,.119],white),
      ...oval([side*.408,-.721,.064],[.077,.086,.107],"#e35418"),
    );
  }
  return model;
}

function firstAidKit() {
  return [
    ...box([0,-.10,0], [2.34,1.64,.82],teal),
    ...box([0,-.10,.39], [2.22,1.46,.12],"#15958b"),
    ...box([-.32,.86,0],[.18,.36,.35],dark),
    ...box([.32,.86,0],[.18,.36,.35],dark),
    ...box([0,1.04,0],[.82,.16,.35],dark),
    ...box([0,-.10,.462],[.84,.24,.038],white),
    ...box([0,-.10,.467],[.24,.82,.038],white),
  ];
}

function extinguisher() {
  return [
    ...tube([0,-.30,0],.48,1.56,"#c63035"),
    ...oval([0,.42,0],[.48,.21,.48],"#c63035"),
    ...tube([0,.68,0],.21,.30,dark),
    ...box([.08,.83,0],[.75,.11,.25],dark),
    ...box([.10,.99,0],[.81,.13,.22],dark),
    ...oval([-.15,.68,.24],[.18,.18,.09],white),
    ...box([0,-.17,.47],[.39,.51,.035],white),
    ...oval([-.42,.73,-.01],[.24,.08,.08],dark,-.37),
    ...tube([-.64,.29,-.04],.085,.78,dark,-.08),
    ...tube([-.67,-.18,-.04],.11,.26,dark,-.08),
  ];
}

function emergencyPhone() {
  return [
    ...box([0,0,0],[1.65,2.37,.55],"#205385"),
    ...box([0,0,.275],[1.38,2.09,.15],"#e7f0f5"),
    ...box([0,.69,.36],[.88,.31,.05],dark),
    ...box([0,.74,.392],[.55,.045,.02],silver),
    ...box([0,.65,.392],[.55,.045,.02],silver),
    ...oval([0,-.40,.37],[.26,.26,.095],"#ca343a"),
    ...oval([0,-.40,.45],[.10,.10,.026],white),
  ];
}

export const EQUIPMENT_MODELS = {
  aed: { title: "AED", size: 1.48, mesh: aed },
  naloxone: { title: "Nasal naloxone device", size: 1.37, mesh: naloxone },
  bleed: { title: "Tourniquet", size: 1.46, mesh: tourniquet },
  drowning: { title: "Life ring", size: 1.19, mesh: lifeRing },
  firstaid: { title: "First-aid kit", size: 1.38, mesh: firstAidKit },
  extinguisher: { title: "Fire extinguisher", size: 1.27, mesh: extinguisher },
  phone: { title: "Emergency call box", size: 1.34, mesh: emergencyPhone },
  "epipen-twist": { title: "EpiPen auto-injector", size: 1.58, mesh: () => autoInjector("#e5ba4a") },
  "epipen-jr-twist": { title: "EpiPen Jr auto-injector", size: 1.58, mesh: () => autoInjector("#70ad68") },
  "outer-thigh": { title: "Full-body view of outer thighs", size: 1.55, centerY: -.28, mesh: person },
};
