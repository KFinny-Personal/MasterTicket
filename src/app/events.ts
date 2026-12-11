import snapshot from "./discovery.json";

const pin = snapshot.events.find((event) => event.id === snapshot.pinned) ?? {
  id: "summit",
  name: "John Summit",
  title: "JOHN SUMMIT - CTRL ESCAPE TOUR",
  localDate: "2026-12-11",
  date: "Fri 11 Dec",
  year: "2026",
  weekday: "Friday",
  time: "8:00 PM",
  venue: "Los Angeles Memorial Coliseum",
  city: "Los Angeles",
  state: "CA",
  genre: "Dance/Electronic",
  image: (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp",
  url: "",
  status: "",
  timezone: "",
  venueAddress: "",
  venuePostalCode: "",
  venueUrl: "",
  seatMapUrl: "",
  ticketLimit: "",
  eventNotice: "",
  localTime: "",
  saleStart: "",
  saleEnd: "",
  eventImage: "",
  safeTix: null,
  allInclusivePricing: null,
  priceRanges: [] as {
    min: number;
    max: number;
    currency: string;
    type: string;
  }[],
  lineup: [] as string[],
};
export const catalog = [
  pin,
  ...snapshot.events.filter((e) => e.id !== pin.id),
].map((show, index) => ({ ...show, index }));
export type Show = (typeof catalog)[number];
const position = new Map(catalog.map((e) => [e.id, e.index]));
function indices(ids: string[]) {
  return ids
    .map((id) => position.get(id))
    .filter((i): i is number => i !== undefined);
}
export const cities = snapshot.markets.map((m) => m.name);
export const trending = indices(snapshot.national);
export const refreshed = new Date(snapshot.updated).toLocaleDateString(
  "en-US",
  {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "America/Los_Angeles",
  },
);
// Discovery stores local calendar dates. Avoid UTC midnight changing a venue's day.
export function venueDay(timezone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone || "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}
export function lineup(city: string, today?: string) {
  const m =
    snapshot.markets.find((m) => m.name === city) ?? snapshot.markets[0];
  const popular = indices(m.popular);
  // Lead the LA rail with the same Friday show as My Tickets.
  // Keep Saturday searchable without showing two Summit cards in this rail.
  const featured = popular.slice(0, 6);
  if (m.name === "Los Angeles, California, US") {
    const summit = featured.findIndex((i) => catalog[i].name === pin.name);
    if (summit > 0) featured[summit] = featured[0];
    if (summit < 0) featured.unshift(0);
    else featured[0] = 0;
    featured.length = Math.min(featured.length, 6);
  }
  const soon = indices(m.upcoming).filter(i => !today || catalog[i].localDate >= today);
  const lastMinute = soon.filter(
    (i, n) => soon.findIndex((j) => catalog[j].name === catalog[i].name) === n,
  );
  return {
    featured,
    lastMinute,
    more: popular.slice(6),
    local: new Set([...popular, ...soon]),
  };
}
