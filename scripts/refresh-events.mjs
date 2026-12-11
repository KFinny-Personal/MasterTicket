import {
  readFileSync,
  writeFileSync,
  renameSync,
  statSync,
  rmSync,
} from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const dest = root + "src/app/discovery.json";
const temp = dest + "." + randomUUID();
const markets = [
  ["Los Angeles, California, US", 34.0522, -118.2437, 18],
  ["Hollywood, California, US", 34.0928, -118.3287, 6],
  ["Anaheim, California, US", 33.8366, -117.9143, 15],
  ["Las Vegas, Nevada, US", 36.1147, -115.1728, 15],
];
const pinned = "vvG1IZ_oAM_0ZM";
const keyPath = root + ".env.local";
const events = new Map();
const start = new Date().toISOString().slice(0, 19) + "Z";
const end =
  new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 19) + "Z";
let message =
  "Check that .env.local is owner-only and contains a valid Discovery consumer key.";
function geohash(lat, lon) {
  const range = [
    [-180, 180],
    [-90, 90],
  ];
  let result = "",
    part = 0;
  for (let i = 0; i < 35; i++) {
    const axis = i % 2,
      pair = range[axis],
      mid = (pair[0] + pair[1]) / 2;
    const bit = Number((axis ? lat : lon) >= mid);
    pair[1 - bit] = mid;
    part = part * 2 + bit;
    if (i % 5 === 4) {
      result += "0123456789bcdefghjkmnpqrstuvwxyz"[part];
      part = 0;
    }
  }
  return result;
}
function publicUrl(value, image = false) {
  try {
    const u = new URL(value);
    if (
      !["https:", "http:"].includes(u.protocol) ||
      u.port ||
      u.username ||
      u.password
    )
      return "";
    if (
      image
        ? !/^(?:s[0-9]+\.ticketm\.net|images\.ticketmaster\.com)$/.test(
            u.hostname,
          )
        : !/^(?:www\.)?(?:ticketmaster|livenation)\.com$/.test(u.hostname)
    )
      return "";
    if (!/^\/[\w/.%+~-]+$/.test(u.pathname)) return "";
    return "https://" + u.hostname + u.pathname;
  } catch {
    return "";
  }
}
function artwork(images = []) {
  return images
    .filter((i) => i.ratio === "16_9" && !i.fallback && i.width >= 480)
    .sort((a, b) => Math.abs(a.width - 1100) - Math.abs(b.width - 1100))
    .map((i) => publicUrl(i.url, true))
    .find(Boolean);
}
function publicMap(value) {
  if (!value) return "";
  try {
    const u = new URL(value);
    if (
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      u.port
    )
      return "";
    if (
      u.hostname === "content.resale.ticketmaster.com" &&
      /^\/graphics\/TMResale\/[\w/.%+~-]+\.(png|jpe?g|gif)$/i.test(u.pathname)
    )
      return "https://" + u.hostname + u.pathname;
    if (
      u.hostname !== "mapsapi.tmol.io" ||
      !/^\/maps\/geometry\/\d+\/event\/[\w-]+\/staticImage$/.test(u.pathname)
    )
      return "";
    const map = new URL("https://" + u.hostname + u.pathname);
    for (const field of ["type", "systemId"]) {
      const value = u.searchParams.get(field);
      if (value && /^[a-z0-9_-]{1,20}$/i.test(value))
        map.searchParams.set(field, value);
    }
    return map.href;
  } catch {
    return "";
  }
}
function publicText(value) {
  return typeof value === "string"
    ? value
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";
}
function priceRanges(ranges = []) {
  return ranges
    .filter(
      ({ min, max, currency }) =>
        Number.isFinite(min) &&
        Number.isFinite(max) &&
        min >= 0 &&
        max >= min &&
        /^[A-Z]{3}$/.test(currency),
    )
    .map(({ min, max, currency, type }) => ({
      min,
      max,
      currency,
      type: publicText(type),
    }));
}
function normalize(e) {
  const a = e._embedded?.attractions?.[0],
    v = e._embedded?.venues?.[0],
    d = e.dates?.start;
  const c = e.classifications?.[0];
  if (
    !e.id ||
    !e.name ||
    !v?.name ||
    !v.city?.name ||
    !d?.localDate ||
    d.dateTBD ||
    d.dateTBA ||
    e.test ||
    ["cancelled", "canceled", "postponed"].includes(e.dates?.status?.code) ||
    /parking|fast lane|vip upgrade|club access|ticket add-on|premium upgrade|lounge access|coat check/i.test(
      e.name,
    )
  )
    return;
  const url = publicUrl(e.url),
    eventImage = artwork(e.images) || "",
    image = artwork(a?.images) || eventImage;
  if (!url || !image) return;
  const date = new Date(d.localDate + "T12:00:00Z");
  if (!Number.isFinite(+date)) return;
  const fmt = (opt) =>
    date.toLocaleDateString("en-US", { ...opt, timeZone: "UTC" });
  const genre =
    [c?.genre?.name, c?.segment?.name].find((g) => g && g !== "Undefined") ||
    "Live";
  const time =
    d.localTime && !d.timeTBA && !d.timeTBD
      ? new Date("2000-01-01T" + d.localTime + "Z").toLocaleTimeString(
          "en-US",
          { hour: "numeric", minute: "2-digit", timeZone: "UTC" },
        )
      : "Time TBA";
  return {
    id: e.id,
    name: a?.name || e.name,
    title: e.name,
    venue: v.name,
    city: v.city.name,
    state: v.state?.stateCode || "",
    genre,
    localDate: d.localDate,
    weekday: fmt({ weekday: "long" }),
    date: [
      fmt({ weekday: "short" }),
      d.localDate.slice(-2),
      fmt({ month: "short" }),
    ].join(" "),
    year: d.localDate.slice(0, 4),
    time,
    image,
    url,
    status: e.dates?.status?.code || "",
    localTime: d.timeTBA || d.timeTBD ? "" : d.localTime || "",
    timezone: e.dates?.timezone || v.timezone || "",
    venueAddress: [v.address?.line1, v.address?.line2]
      .filter(Boolean)
      .join(", "),
    venuePostalCode: v.postalCode || "",
    venueUrl: publicUrl(v.url),
    seatMapUrl: publicMap(e.seatmap?.staticUrl),
    ticketLimit: publicText(e.ticketLimit?.info),
    saleStart: e.sales?.public?.startDateTime || "",
    saleEnd: e.sales?.public?.endDateTime || "",
    eventImage: eventImage === image ? "" : eventImage,
    eventNotice: publicText(e.pleaseNote || e.info),
    safeTix: e.ticketing?.safeTix?.enabled ?? null,
    allInclusivePricing: e.ticketing?.allInclusivePricing?.enabled ?? null,
    priceRanges: priceRanges(e.priceRanges),
    lineup: [
      ...new Set(
        (e._embedded?.attractions || []).map((a) => a.name).filter(Boolean),
      ),
    ],
  };
}
async function run() {
  if ((statSync(keyPath).mode & 0o077) !== 0) throw Error();
  const key = parseEnv(readFileSync(keyPath, "utf8")).TICKETMASTER_API_KEY;
  if (!/^[a-zA-Z0-9_-]{12,128}$/.test(key || "")) throw Error();
  async function query(options) {
    message = "Discovery request failed. Previous catalog kept.";
    const url = new URL(
      "https://app.ticketmaster.com/discovery/v2/events.json",
    );
    url.search = new URLSearchParams({
      countryCode: "US",
      locale: "en-us",
      size: "80",
      sort: "relevance,desc",
      includeTest: "no",
      startDateTime: start,
      endDateTime: end,
      ...options,
      apikey: key,
    });
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(18000),
    });
    if (!res.ok) {
      message =
        "Discovery returned HTTP " + res.status + ". Previous catalog kept.";
      throw Error();
    }
    const body = await res.json();
    return (body._embedded?.events || []).map(normalize).filter(Boolean);
  }
  function keep(list, count, unique = true) {
    const ids = [],
      names = new Set();
    for (const event of list) {
      if (ids.includes(event.id) || (unique && names.has(event.name))) continue;
      names.add(event.name);
      ids.push(event.id);
      events.set(event.id, event);
      if (ids.length === count) break;
    }
    return ids;
  }
  const local = [];
  for (const [name, lat, lon, radius] of markets) {
    const options = {
      geoPoint: geohash(lat, lon),
      radius: String(radius),
      unit: "miles",
    };
    const top = await query({ ...options, classificationName: "Music" });
    const soon = await query({ ...options, sort: "date,asc" });
    const popular = keep(top, 22);
    const upcoming = keep(soon, 18, false);
    if (!popular.length || !upcoming.length) {
      message =
        "Insufficient public events for " + name + ". Previous catalog kept.";
      throw Error();
    }
    local.push({ name, popular, upcoming });
  }
  const national = keep(await query({ classificationName: "Music" }), 6);
  if (!national.length) throw Error();
  const summit = await query({ keyword: "John Summit", city: "Los Angeles" });
  keep(summit, 12, false);
  const payload =
    JSON.stringify(
      {
        updated: start,
        pinned,
        markets: local,
        national,
        events: Array.from(events.values()),
      },
      null,
      2,
    ) + "\n";
  message = "Import failed the public-data check.";
  if (
    payload.includes(key) ||
    /apikey[=]|TICKETMASTER_API_KEY|consumer_secret/i.test(payload)
  )
    throw Error();
  writeFileSync(temp, payload, { flag: "wx" });
  renameSync(temp, dest);
  console.log(
    events.size +
      " public events in " +
      local.length +
      " areas. Updated " +
      start,
  );
}
try {
  await run();
} catch {
  console.error(message);
  process.exitCode = 1;
} finally {
  rmSync(temp, { force: true });
}
