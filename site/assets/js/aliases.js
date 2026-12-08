// Everyday and brand names for equipment, shared by Find and Devices.
// Keys are Find item keys (icons.js). Names only: this never reads a description of an emergency.

export const ALIASES = {
  aed: ["AED", "defibrillator", "defib", "automated external defibrillator", "heart defibrillator", "heart starter",
    "HeartStart", "LIFEPAK", "ZOLL AED", "Powerheart"],
  naloxone: ["naloxone", "Narcan", "Kloxxado", "Rextovy", "Zimhi", "overdose reversal", "opioid overdose spray", "overdose spray"],
  epinephrine: ["epinephrine", "epinephrine auto-injector", "adrenaline", "EpiPen", "Epi pen", "EpiPen Jr", "Auvi-Q",
    "Adrenaclick", "auto-injector", "allergy pen"],
  bleed: ["bleeding-control kit", "bleeding control kit", "bleed kit", "Stop the Bleed kit", "Stop the Bleed", "tourniquet",
    "trauma kit", "hemostatic gauze"],
  firstaid: ["first-aid kit", "first aid kit", "first aid", "medical kit", "med kit", "bandages"],
  extinguisher: ["fire extinguisher", "extinguisher"],
  lifering: ["life ring", "lifering", "life buoy", "lifebuoy", "ring buoy", "rescue ring", "throw ring", "life preserver"],
  phone: ["emergency phone", "SOS phone", "call box", "emergency call box", "blue light phone", "help point"],
  er: ["emergency room", "ER", "emergency department", "A&E"],
  hospital: ["hospital"],
  station: ["fire station", "EMS station", "ambulance station"],
  pharmacy: ["pharmacy", "drugstore", "chemist"],
};

const norm = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9&' ]+/g, " ").replace(/\s+/g, " ").trim();
const INDEX = Object.entries(ALIASES).flatMap(([key, names]) => names.map(name => ({ key, name, n: norm(name) })));

/**
 * Equipment that a typed name refers to, best first.
 * Whole-name matches come first, then names that start with what was typed (for suggestions while typing).
 * Two-letter names such as "ER" only match exactly, so "er" in "fire" never counts.
 * keys: limit to these item keys (optional).
 * Returns [{ key, name }] with one entry per key; name is the alias that matched.
 */
export function findEquipment(text, keys = null) {
  const q = norm(text);
  if (!q) return [];
  const allowed = keys ? new Set(keys) : null;
  const scored = [];
  for (const entry of INDEX) {
    if (allowed && !allowed.has(entry.key)) continue;
    let rank = -1;
    if (entry.n === q) rank = 0;
    else if (q.length >= 3 && new RegExp(`(?:^| )${escape(entry.n)}(?: |$)`).test(q)) rank = 1; // "where is the nearest narcan"
    else if (q.length >= 2 && entry.n.length > 2 && entry.n.startsWith(q)) rank = 2; // typing "defi"
    else if (q.length >= 3 && entry.n.length > 2 && entry.n.split(" ").some(word => word.startsWith(q))) rank = 3; // "bleed" → "Stop the Bleed"
    if (rank >= 0) scored.push({ ...entry, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || a.n.length - b.n.length);
  const seen = new Set(), out = [];
  for (const { key, name } of scored) if (!seen.has(key)) { seen.add(key); out.push({ key, name }); }
  return out;
}

function escape(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
