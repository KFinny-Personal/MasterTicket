// Only public event IDs, dates and validated price ranges may leave this process.
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";

const { events } = JSON.parse(readFileSync(new URL("../src/app/discovery.json", import.meta.url)));
const key = process.env.TICKETMASTER_API_KEY;
const output = process.argv[2];
const matched = new Map();

function validRanges(ranges) {
  if (!Array.isArray(ranges)) return [];
  return ranges.flatMap(({ min, max, currency, type }) => {
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || min > max ||
        !/^[A-Z]{3}$/.test(currency)) return [];
    return [{ min, max, currency, type: type === "resale" ? "resale" : "standard" }];
  });
}

async function query(batch) {
  const ids = batch.map(e => e.id);
  const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
  url.search = new URLSearchParams({ id: ids.join(","), size: String(ids.length), locale: "en-us", apikey: key });
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    console.error("Discovery HTTP status", res.status);
    throw Error();
  }
  const data = await res.json();
  for (const event of data._embedded?.events || []) {
    const item = batch.find(e => e.id === event.id && e.localDate === event.dates?.start?.localDate);
    if (item) matched.set(item.id, { id: item.id, date: item.localDate, ranges: validRanges(event.priceRanges) });
  }
}

try {
  if (!output || !/^[a-zA-Z0-9_-]{12,128}$/.test(key || "")) throw Error();
  for (let i = 0; i < events.length; i += 40) {
    if (i) await pause(400);
    await query(events.slice(i, i + 40));
  }
  if (!matched.size) throw Error();
  const records = Array.from(matched.values());
  const payload = JSON.stringify({ updated: new Date().toISOString(), records }, null, 2) + "\n";
  if (payload.includes(key) || /apikey=|TICKETMASTER_API_KEY|consumer_secret/i.test(payload)) throw Error();
  writeFileSync(output, payload, { flag: "wx" });
  console.log("Matched", records.length, "of", events.length, "events. With ranges:", records.filter(e => e.ranges.length).length);
} catch {
  console.error("Price refresh incomplete. Kept the previous feed.");
  process.exitCode = 1;
}
