// Every mapped defibrillator, loaded one map square at a time. Records (c) OpenStreetMap contributors.
import { load } from "./shell.js";

// key, name, latitude, longitude
export const CITIES = [
  ["inland","Redlands, California",34.0556,-117.1825], ["la","Los Angeles, California",34.0500,-118.2500], ["sf","San Francisco, California",37.7793,-122.4193],
  ["seattle","Seattle, Washington",47.6097,-122.3331], ["denver","Denver, Colorado",39.7440,-104.9900], ["chicago","Chicago, Illinois",41.8819,-87.6278],
  ["houston","Houston, Texas",29.7604,-95.3698], ["atlanta","Atlanta, Georgia",33.7550,-84.3900], ["dc","Washington, DC",38.9000,-77.0300],
  ["nyc","New York, New York",40.7549,-73.9840], ["boston","Boston, Massachusetts",42.3570,-71.0630],
  ["zrh","Zurich, Switzerland",47.3769,8.5417], ["cph","Copenhagen, Denmark",55.6761,12.5683], ["london","London, England",51.5155,-0.12],
  ["paris","Paris, France",48.8600,2.3470], ["berlin","Berlin, Germany",52.5170,13.3900], ["vienna","Vienna, Austria",48.2080,16.3720],
  ["taipei","Taipei, Taiwan",25.0440,121.5300], ["tokyo","Tokyo, Japan",35.6820,139.7660]
];

let index = null;
const cache = {};
export const info = async () => index ||= await load("world/index");

async function squares(kind, [lat, lon], dlat, dlon){
  const have = new Set((await info())[kind]), wanted = [];
  for (let y = Math.floor(lat - dlat); y <= Math.floor(lat + dlat); y++)
    for (let x = Math.floor(lon - dlon); x <= Math.floor(lon + dlon); x++) if (have.has(`${y}_${x}`)) wanted.push(`${y}_${x}`);
  const rows = await Promise.all(wanted.map(k => cache[kind + k] ||= load(`world/${kind}/${k}`)));
  return rows.flat();
}
const inside = ([lat, lon], dlat, dlon) => d => Math.abs(d.lat - lat) <= dlat && Math.abs(d.lon - lon) <= dlon;

export async function defibrillators(centre, dlat = .045, dlon = .065){
  return (await squares("aed", centre, dlat, dlon))
    .map(([lat, lon, hours, p247, where]) => ({lat, lon, hours, p247, where})).filter(inside(centre, dlat, dlon));
}
/** Other item types. Only the United States was downloaded for these. */
export async function others(kind, centre, dlat = .06, dlon = .08){
  return (await squares("us", centre, dlat, dlon)).filter(r => r[0] === kind)
    .map(([, lat, lon, name, hours]) => ({lat, lon, hours, where:name})).filter(inside(centre, dlat, dlon));
}
