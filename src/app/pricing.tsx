"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import snapshot from "./discovery.json";
import { refreshed, type Show } from "./events";

type Quote = { id: string; date: string; ranges: string[] };
type Feed = { updated: number; records: Quote[] };
const Prices = createContext<Feed | null>(null);
const feedUrl = "https://raw.githubusercontent.com/KFinny-Personal/Ticketmaster/event-data/prices.json";
const catalogTime = Date.parse(snapshot.updated);
// A daily feed can miss one refresh. Never let it override a newer catalog.
const maxAge = 48 * 60 * 60 * 1000;

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// All four supported markets are in the US. Keep unexpected codes, including
// plausible-looking but invalid three-letter codes, out of dollar quotes.
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
function formatRanges(input: unknown): string[] {
  const labels = new Set<string>();
  if (!Array.isArray(input)) return [];
  for (const range of input) {
    if (!object(range)) continue;
    const { min, max, currency, type } = range;
    if (currency !== "USD" || typeof min !== "number" || typeof max !== "number" ||
        !Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min ||
        max > Number.MAX_SAFE_INTEGER / 100) continue;
    const kind = typeof type === "string" ? type.toLowerCase() : type;
    if (kind !== undefined && kind !== "standard" && kind !== "resale") continue;
    const price = min === max ? money.format(min) : money.format(min) + "–" + money.format(max);
    labels.add((kind === "resale" ? "Resale" : "Event") + " · " + price);
  }
  return [...labels];
}

function parseFeed(data: unknown): Feed | null {
  if (!object(data) || !Array.isArray(data.records) || typeof data.updated !== "string") return null;
  // The publisher emits UTC ISO times. Round-trip to reject normalized dates
  // such as February 30, which Date.parse can silently move into March.
  const updated = Date.parse(data.updated);
  const now = Date.now();
  if (!Number.isFinite(updated) || updated < catalogTime || updated > now || now - updated >= maxAge ||
      new Date(updated).toISOString() !== data.updated.replace(/(:\d\d)Z$/, "$1.000Z")) return null;

  const records: Quote[] = [];
  for (const item of data.records) {
    if (!object(item) || typeof item.id !== "string" || typeof item.date !== "string" ||
        !Array.isArray(item.ranges)) continue;
    const ranges = formatRanges(item.ranges);
    // An explicitly empty quote is valid. An entirely malformed one must not
    // shadow a good record for the same date or the bundled fallback.
    if (item.ranges.length && !ranges.length) continue;
    records.push({ id: item.id, date: item.date, ranges });
  }
  return { updated, records };
}

export function PriceProvider({ children }: { children: ReactNode }) {
  const [feed, setFeed] = useState<Feed | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let expiry: ReturnType<typeof setTimeout> | undefined;
    fetch(feedUrl, { credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal })
      .then(async res => {
        if (!res.ok) return;
        const next = parseFeed(await res.json());
        if (!next || controller.signal.aborted) return;
        setFeed(next);
        expiry = setTimeout(() => setFeed(null), next.updated + maxAge - Date.now());
      })
      .catch(() => { /* The bundled event catalog remains available offline. */ })
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); clearTimeout(expiry); controller.abort(); };
  }, []);
  return <Prices.Provider value={feed}>{children}</Prices.Provider>;
}

// An event-wide price cannot be used for a particular seat or a group total.
export function useEventPrice(show: Show) {
  const feed = useContext(Prices);
  const match = feed?.records.find(item => item.id === show.id && item.date === show.localDate);
  const checked = feed && match ? new Date(feed.updated).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    timeZone: "America/Los_Angeles", timeZoneName: "short"
  }) : refreshed;
  return { checked, ranges: match?.ranges ?? formatRanges(show.priceRanges) };
}
