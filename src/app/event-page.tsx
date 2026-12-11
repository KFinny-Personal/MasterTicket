import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CalendarDays,
  MapPin,
  ExternalLink,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  EllipsisVertical,
  SlidersHorizontal,
  Ticket,
  X,
} from "lucide-react";
import { Sheet } from "./sheet";
import { Artwork } from "./artwork";
import { refreshed, type Show } from "./events";
import { VenueMap, groups, mapped, type OpenMap } from "./venue-map";
import { dec11SelectedCount, snapshotDate } from "./section107b";
import "./event.css";
import { useEventPrice } from "./pricing";

export type EventProps = {
  show: Show;
  saved: boolean;
  toggle: () => void;
  close: () => void;
  quick: boolean;
  openMap: OpenMap;
  more: () => void;
  info: (title: string) => void;
};
const filters = [
  "All sections",
  "107B",
  ...mapped.filter((section) => section !== "107B"),
];
function EventFacts({ show }: { show: Show }) {
  const statuses: Record<string, string> = {
    onsale: "On sale",
    offsale: "Off sale",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    rescheduled: "Rescheduled",
    postponed: "Postponed",
  };
  const status = statuses[show.status] ?? "Check event page";
  const pricing = useEventPrice(show);
  return (
    <details className="eventFacts">
      <summary>
        {status} · Event information <ChevronDown size={18} />
      </summary>
      <div>
        <b>{show.venue}</b>
        <p>
          {[show.venueAddress, show.city, show.state, show.venuePostalCode]
            .filter(Boolean)
            .join(", ")}
        </p>
        {show.lineup.length > 1 && <p>{show.lineup.join(" · ")}</p>}
        {show.ticketLimit && <p>{show.ticketLimit}</p>}
        <p>Price check · {pricing.checked}</p>
        {!pricing.ranges.length && <p>Ticketmaster Discovery returned no price range for this date.</p>}
        {show.eventNotice && <p>{show.eventNotice}</p>}
        <p>
          Updated {refreshed} · Check the official listing for current
          availability and prices.
        </p>
        {show.seatMapUrl && (
          <a href={show.seatMapUrl} target="_blank" rel="noopener noreferrer">
            Official seating chart <ExternalLink size={15} />
          </a>
        )}
        {show.venueUrl && (
          <a href={show.venueUrl} target="_blank" rel="noopener noreferrer">
            Venue information <ExternalLink size={15} />
          </a>
        )}
      </div>
    </details>
  );
}
function Loading({ skip }: { skip: () => void }) {
  return (
    <button className="loading" onClick={skip} aria-label="Skip loading">
      <Ticket size={40} fill="#666" />
      <span>Loading...</span>
    </button>
  );
}
function Skeleton({ skip }: { skip: () => void }) {
  return (
    <button className="skeleton" onClick={skip} aria-label="Skip loading">
      <span>
        <i />
      </span>
      <span>
        <i />
        <i />
      </span>
      <i />
      {Array.from({ length: 8 }, (_, i) => (
        <span className="ghost" key={i}>
          <i />
          <i />
          <i />
        </span>
      ))}
    </button>
  );
}

export function EventPage({
  show,
  saved,
  toggle,
  close,
  quick,
  openMap,
  more,
  info,
}: EventProps) {
  const pricing = useEventPrice(show);
  const [phase, setPhase] = useState(0),
    [leaving, setLeaving] = useState(false),
    [notice, setNotice] = useState(true);
  const [amount, setAmount] = useState(dec11SelectedCount),
    [filter, setFilter] = useState("All sections"),
    [selection, setSelection] = useState("All sections");
  const [sheet, setSheet] = useState("");
  const touch = useRef({ x: 0, y: 0 }),
    list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (show.index !== 0) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = (quick ? [240, 520, 900] : [4200, 6600, 8600]).map((ms, i) =>
      setTimeout(() => setPhase((p) => Math.max(p, i + 1)), reduce ? 0 : ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [quick, show.index]);
  const backButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    // Native autofocus scrolls the entire phone while this surface slides in.
    backButton.current?.focus({ preventScroll: true });
  }, []);
  const exitTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(exitTimer.current), []);
  function back() {
    if (exitTimer.current !== undefined) return;
    setLeaving(true);
    exitTimer.current = window.setTimeout(
      close,
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 380,
    );
  }
  function apply(f: string) {
    setFilter(f);
    setSelection(f);
    setSheet("");
    list.current?.scrollTo(0, 0);
  }
  const skip = () => setPhase(3);
  const rows = groups.filter(
    (row) =>
      (filter === "All sections" || filter === row.section) &&
      row.to - row.from + 1 >= amount,
  );
  const [, day, month] = show.date.split(" ");
  return (
    <article
      onKeyDown={(e) => {
        if (e.key === "Escape" && !sheet && !document.querySelector("dialog[open]")) back();
      }}
      className={"eventPage" + (leaving ? " leaving" : "")}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current.x,
          dy = e.changedTouches[0].clientY - touch.current.y;
        if (
          !sheet &&
          e.target instanceof Element &&
          !e.target.closest(".arena") &&
          ((touch.current.x < 26 && dx > 70 && Math.abs(dy) < 60) ||
            (touch.current.y < 105 && dy > 78))
        )
          back();
      }}
    >
      <header className="eventHead">
        <button ref={backButton} onClick={back} aria-label="Back to feed">
          <ChevronLeft size={34} />
        </button>
        <div>
          {show.title.toUpperCase()}
          <small>
            {show.date.slice(0, 3)} • {month} {day} •{" "}
            {show.time}
          </small>
          <small>{show.venue}</small>
        </div>
        <button
          aria-label="Bookmark event"
          aria-pressed={saved}
          onClick={toggle}
        >
          <Bookmark size={23} fill={saved ? "currentColor" : "none"} />
        </button>
        <button aria-label="Event options" onClick={more}>
          <EllipsisVertical size={20} />
        </button>
      </header>
      {show.index !== 0 ? (
        <div className="realEvent scroll">
          <Artwork show={show} label={show.name} />
          <section>
            <small>{show.genre}</small>
            <h1>{show.title}</h1>
            <div>
              <CalendarDays />
              <span>
                <b>
                  {show.weekday}, {month} {day}, {show.year}
                </b>
                {show.time} · Local time
              </span>
            </div>
            <div>
              <MapPin />
              <span>
                <b>{show.venue}</b>
                {show.city}, {show.state}
              </span>
            </div>
            {pricing.ranges.map(label => <p className="eventRange" key={label}>{label}</p>)}
            <a href={show.url} target="_blank" rel="noopener noreferrer">
              Check prices on Ticketmaster <ExternalLink size={18} />
            </a>
            <EventFacts show={show} />
            <p>Ticketmaster Discovery · Updated {refreshed}</p>
          </section>
        </div>
      ) : phase === 0 ? (
        <Skeleton skip={skip} />
      ) : (
        <>
          {phase === 1 ? (
            <div className="venue">
              <Loading skip={skip} />
            </div>
          ) : (
            <VenueMap
              openMap={openMap}
              section={filter === "All sections" ? "107B" : filter}
            />
          )}
          <div className="tools">
            {show.index === 0 && (
              <button
                className="openSection"
                onClick={() =>
                  openMap(filter === "All sections" ? "107B" : filter)
                }
              >
                Seat map
              </button>
            )}
            <button onClick={() => setSheet("Quantity")}>
              {amount} Ticket{amount === 1 ? "" : "s"}
              <ChevronDown size={19} />
            </button>
            <button
              onClick={() => {
                setSelection(filter);
                setSheet("Filters");
              }}
            >
              <SlidersHorizontal size={18} />
              Filters{filter !== "All sections" ? " (1)" : ""}
            </button>
          </div>
          {phase < 3 ? (
            <div className="waiting">
              <Loading skip={skip} />
            </div>
          ) : (
            <div className="listings scroll" ref={list}>
              {show.url && (
                <a
                  className="officialEvent"
                  href={show.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Check prices on Ticketmaster <ExternalLink size={15} />
                </a>
              )}
              {pricing.ranges.map(label => <p className="eventRange" key={label}>{label}</p>)}
              <EventFacts show={show} />
              <div className="captureTitle">
                <b>Seats together</b>
                <span>{filter === "All sections" ? "Dec 10–11 snapshots" : snapshotDate(filter) + " snapshot"} · Not live</span>
              </div>
              <div className="pay">
                <b>Pay in 4</b>Buy Now, Pay Later
                <button onClick={() => info("Payment options")}>
                  More Info
                </button>
              </div>
              {filter !== "All sections" && (
                <button
                  className="clearFilter"
                  onClick={() => apply("All sections")}
                >
                  {filter} <X size={15} />
                </button>
              )}
              {!rows.length && (
                <div className="emptyRuns">
                  No matching groups in the saved map. Try a smaller group or
                  another section.
                </div>
              )}
              {rows.map((row, i) => (
                <button
                  key={[row.section, row.row, row.from].join("-")}
                  className="listing"
                  style={{ animationDelay: Math.min(i, 6) * 35 + "ms" }}
                  onClick={() =>
                    openMap(row.section, String(row.row), row.from, amount)
                  }
                >
                  <span className="rowSymbol">{row.section}</span>
                  <span>
                    <b>
                      Sec {row.section} · Row {row.row}
                    </b>
                    <span>
                      {row.from === row.to
                        ? "Seat " + row.from
                        : "Seats " + row.from + "–" + row.to}
                      {row.kind === "resale" ? " · Resale" : ""}
                    </span>
                  </span>
                  <b>View seats</b>
                </button>
              ))}
            </div>
          )}
          {notice && (
            <div className="notice">
              <button onClick={() => info("Legal")}>
                By continuing past this page, you agree to our{" "}
                <u>terms of use</u>.
              </button>
              <button
                aria-label="Dismiss terms"
                onClick={() => setNotice(false)}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </>
      )}
      {sheet && (
        <Sheet title={sheet} close={() => setSheet("")}>
            {sheet === "Quantity" &&
              [1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  className="option"
                  onClick={() => {
                    list.current?.scrollTo(0, 0);
                    setAmount(n);
                    setSheet("");
                  }}
                >
                  {n} Ticket{n === 1 ? "" : "s"}
                  {n === amount && <Check />}
                </button>
              ))}
            {sheet === "Filters" && (
              <>
                <div className="filterOptions scroll">
                {filters.map((f) => (
                  <button
                    className="option"
                    key={f}
                    aria-pressed={selection === f}
                    onClick={() => setSelection(f)}
                  >
                    {f === "All sections" ? f : "Section " + f}
                    {selection === f && <Check />}
                  </button>
                ))}
                </div>
                <button
                  className="primary filterSubmit"
                  onClick={() => apply(selection)}
                >
                  Show matching rows
                </button>
              </>
            )}
        </Sheet>
      )}
    </article>
  );
}
