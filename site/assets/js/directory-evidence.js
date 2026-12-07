// Directory evidence is descriptive. No listed schedule or stock is a live availability check.
import { metres } from "./walk.js";

export const DIRECTORY_VERSION = 1;
export const NEARBY_RADIUS = 40_000;
const LOCAL_OSM_SNAPSHOTS = { inland_osm: "CA", losangeles: "CA", sandiego: "CA", sf: "CA", dc_osm: "DC" };
const DAY = 86_400_000;
const FIELD_FRESH_DAYS = 30;
const SOURCE_FRESH_DAYS = 180;
const RESTRICTED = new Set(["no", "private", "customers", "permit", "delivery", "staff", "employees", "students", "destination", "police"]);
const PUBLIC = new Set(["yes", "public", "permissive"]);
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function additionalJurisdiction(entry, hasStartingPoint) {
  if (/^(?:equipment|naloxone)-/.test(entry.key)) return entry.jurisdiction;
  return hasStartingPoint ? LOCAL_OSM_SNAPSHOTS[entry.key] : null;
}

function day(value) {
  const date = typeof value === "string" ? value.slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === date ? date : null;
}

function freshness(date, now, limit) {
  if (!date) return "unknown";
  const days = (now - Date.parse(date + "T00:00:00Z")) / DAY;
  return days < 0 ? "unknown" : days >= limit + 1 ? "stale" : "recent";
}

export function listingEvidence(row, now = new Date()) {
  const source = row.recordSource;
  const observedOn = day(row.checked ?? row.observed_on ?? row.provider_reported_on);
  const snapshotOn = day(source?.extract_timestamp) ?? day(source?.fetched_on);
  const sourceCheckedOn = day(source?.fetched_on);
  const type = row.field ? "field-observation" : row.provider_listed ? "publisher-provider" :
    row.reported_equipment || row.coordinate_kind === "registry_point" ? "publisher-equipment" :
    row.coordinate_kind === "facility_point" ? "facility" : "mapped-equipment";
  const age = source?.refresh_status === "stale" ? "stale" :
    freshness(observedOn ?? (type === "mapped-equipment" ? snapshotOn : null),
      now, row.field ? FIELD_FRESH_DAYS : SOURCE_FRESH_DAYS);
  const rawAccess = typeof row.access === "string" ? row.access.trim().toLowerCase() : "";
  const fieldRestricted = ["locked", "missing", "staff"].includes(row.field);
  const contradiction = (row.field === "yes" && RESTRICTED.has(rawAccess)) ||
    (fieldRestricted && PUBLIC.has(rawAccess)) || row.conflicted === true;
  const access = contradiction ? "conflicting" : RESTRICTED.has(rawAccess) || fieldRestricted ? "restricted" :
    row.field === "yes" && age === "recent" ? "field-reported" :
    PUBLIC.has(rawAccess) && age === "recent" ? "source-reported-public" : "unknown";
  const coordinateKind = row.coordinate_kind || (row.field ? "field_point" : "unknown");
  const exactPoint = ["mapped_point", "field_point"].includes(coordinateKind);
  return {
    type,
    sourceId: source?.id ?? null,
    sourceUrl: source?.url ?? null,
    observedOn,
    snapshotOn,
    sourceCheckedOn,
    freshness: age,
    coordinateKind,
    access,
    stock: type === "publisher-provider" ? "unknown" : null,
    schedule: { raw: row.opening_hours_raw || row.hours || null, timezone: row.timezone || null, sourceId: source?.id ?? null },
    routeEligible: exactPoint && ["field-reported", "source-reported-public"].includes(access) && row.kind !== "pharmacy" && type !== "publisher-provider",
  };
}

// Only unambiguous same-day schedules are supported. Callers must establish local holiday status.
export function reportedSchedule({ raw, timezone, freshness, isHoliday }, at = new Date()) {
  if (!raw || !timezone || freshness !== "recent" || isHoliday !== false) return "unknown";
  let local;
  try {
    local = Object.fromEntries(new Intl.DateTimeFormat("en", {
      timeZone: timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(at).map(part => [part.type, part.value]));
  } catch {
    return "unknown";
  }
  if (raw === "24/7") return "reported-open";
  const span = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))? ([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]|24):([0-5]\d)$/.exec(raw);
  if (!span) return "unknown";
  const [, first, last = first, startHour, startMin, endHour, endMin] = span;
  const start = Number(startHour) * 60 + Number(startMin);
  const end = Number(endHour) * 60 + Number(endMin);
  if (end <= start || end > 1440) return "unknown";
  const firstDay = WEEKDAYS.indexOf(first), lastDay = WEEKDAYS.indexOf(last);
  if (lastDay < firstDay) return "unknown";
  const today = WEEKDAYS.indexOf(local.weekday.slice(0, 2));
  const time = Number(local.hour) * 60 + Number(local.minute);
  return today >= firstDay && today <= lastDay && time >= start && time < end ? "reported-open" : "reported-closed";
}

const ACCESS_RANK = { "field-reported": 0, "source-reported-public": 1, unknown: 2, conflicting: 3, restricted: 4 };

// Callers supply source-scoped identities. Different sources may describe the same place.
export function addListing(byIdentity, identity, row) {
  const key = JSON.stringify([identity, row.kind]);
  const variants = byIdentity.get(key) ?? new Map();
  const version = JSON.stringify([row.lat, row.lon, row.name, row.where, row.hours, row.access, row.coordinate_kind]);
  if (!variants.has(version)) variants.set(version, row);
  byIdentity.set(key, variants);
}

export function listingVariants(byIdentity) {
  return [...byIdentity.values()].flatMap(versions => [...versions.values()].map(row =>
    versions.size > 1 ? { ...row, conflicted: true } : row));
}

export function rankListings(rows, origin, { radius = Infinity, walkFrom, now } = {}) {
  return rows
    .filter(row => !row.level && !row.rule && Number.isFinite(row.lat) && Number.isFinite(row.lon) &&
      Math.abs(row.lat) <= 90 && Math.abs(row.lon) <= 180)
    .map(row => ({ row, direct: metres(origin, [row.lat, row.lon]) }))
    .filter(({ direct }) => direct <= radius)
    .map(entry => {
      const evidence = listingEvidence(entry.row, now);
      const path = evidence.routeEligible ? walkFrom?.([entry.row.lat, entry.row.lon]) : null;
      const network = path?.method === "network"
        ? { ...path, inbound: Number.isFinite(path.inbound) ? path.inbound : null }
        : path ?? null;
      return { ...entry, evidence, network, routeMethod: network?.method ?? "straight_line" };
    })
    .sort((a, b) => ACCESS_RANK[a.evidence.access] - ACCESS_RANK[b.evidence.access] || a.direct - b.direct);
}
