"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { refreshed, type Show } from "./events";

type Range = { currency: string; min: number; max: number; type?: string };
type Quote = { id: string; date: string; ranges: Range[] };
type Feed = { updated: string; records: Quote[] };
const Prices = createContext<Feed | null>(null);
const feedUrl = "https://raw.githubusercontent.com/KFinny-Personal/Ticketmaster/event-data/prices.json";

export function PriceProvider({ children }: { children: ReactNode }) {
  const [feed, setFeed] = useState<Feed | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    fetch(feedUrl, { credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal })
      .then(async res => {
        if (!res.ok) return;
        const data: Feed = await res.json();
        if (Array.isArray(data?.records) && Number.isFinite(Date.parse(data.updated))) setFeed(data);
      })
      .catch(() => { /* The bundled event catalog remains available offline. */ })
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, []);
  return <Prices.Provider value={feed}>{children}</Prices.Provider>;
}

function formatRange(r: Range) {
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: r.currency });
  const prefix = r.type?.toLowerCase() === "resale" ? "Resale" : "Event";
  const price = r.min === r.max ? money.format(r.min) : money.format(r.min) + "–" + money.format(r.max);
  return prefix + " · " + price;
}

// An event-wide price cannot be used for a particular seat or a group total.
export function useEventPrice(show: Show) {
  const feed = useContext(Prices);
  const match = feed?.records.find(item => item?.id === show.id && item.date === show.localDate);
  const ranges = match ? match.ranges : show.priceRanges;
  const valid = Array.isArray(ranges) ? ranges.filter(r =>
    r && typeof r.currency === "string" && /^[A-Z]{3}$/.test(r.currency) &&
    Number.isFinite(r.min) && Number.isFinite(r.max) && r.min >= 0 && r.max >= r.min
  ) : [];
  const checked = feed && match ? new Date(feed.updated).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    timeZone: "America/Los_Angeles", timeZoneName: "short"
  }) : refreshed;
  return { checked, ranges: valid.map(formatRange) };
}
