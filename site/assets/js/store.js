// Field records kept in this browser only. Every value is treated as untrusted when read back.
const KEY = "fr-field-v1", KINDS = ["aed","naloxone","epinephrine","bleed","firstaid","extinguisher","lifering","phone","er","pharmacy"], REACH = ["yes","staff","locked","missing"];
const validCoordinate = (value, bound) => (typeof value === "number" || typeof value === "string" && value.trim() !== "") &&
  Number.isFinite(Number(value)) && Math.abs(Number(value)) <= bound;
export const clean = r => r && KINDS.includes(r.kind) && REACH.includes(r.reach) && validCoordinate(r.lat, 90) && validCoordinate(r.lon, 180)
  ? {kind:r.kind, reach:r.reach, lat:+r.lat, lon:+r.lon, hours:String(r.hours||"").slice(0,60), where:String(r.where||"").slice(0,120), checked:String(r.checked||"").slice(0,25)} : null;
export function read(){ try { return (JSON.parse(localStorage.getItem(KEY)) || []).map(clean).filter(Boolean); } catch { return []; } }
export function write(rows){ try { localStorage.setItem(KEY, JSON.stringify(rows)); return true; } catch { return false; } }
export const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
