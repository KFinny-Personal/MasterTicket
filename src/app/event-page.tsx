import { useEffect, useRef, useState } from "react";
import {
  ArrowRightLeft,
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
  RotateCcw,
  Minus,
  Plus,
} from "lucide-react";
import { art, refreshed, type Show } from "./events";
import "./event.css";

export type EventProps = {
  show: Show;
  saved: boolean;
  toggle: () => void;
  close: () => void;
  quick: boolean;
  openMap: () => void;
  more: () => void;
  info: (title: string) => void;
};
type Filter = "All sections" | "Section 323" | "Section 214" | "Floor";
const filters: Filter[] = [
  "All sections",
  "Section 323",
  "Section 214",
  "Floor",
];
const inventory = [
  12, 15, 17, 19, 21, 22, 23, 24, 28, 29, 30, 31, 5, 8, 9, 3, 4, 5,
].map((row, i) => ({
  row,
  section: i < 12 ? "323" : i < 15 ? "214" : "Floor",
  price: i < 12 ? 45.78 : i < 15 ? 79.5 : 124.5,
}));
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

function Venue({ select }: { select: (f: Filter) => void }) {
  const [zoom, setZoom] = useState(1),
    [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef({ x: 0, y: 0, moved: false });
  function scale(n: number) {
    setZoom(Math.max(1, Math.min(4, n)));
    setOffset({ x: 0, y: 0 });
  }
  return (
    <div className="venue">
      <button
        className="stadium"
        aria-label="Zoom seating map"
        onPointerDown={(e) => {
          drag.current = {
            x: e.clientX - offset.x,
            y: e.clientY - offset.y,
            moved: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId) || zoom === 1)
            return;
          const x = e.clientX - drag.current.x,
            y = e.clientY - drag.current.y;
          if (Math.abs(x - offset.x) + Math.abs(y - offset.y) > 3)
            drag.current.moved = true;
          const clamp = (v: number, n: number) => Math.max(-n, Math.min(n, v));
          setOffset({
            x: clamp(x, (zoom - 1) * 112),
            y: clamp(y, (zoom - 1) * 80),
          });
        }}
        onClick={(e) => {
          if (drag.current.moved) return;
          if (zoom === 1) {
            scale(2.7);
            return;
          }
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left - r.width / 2 - offset.x) / zoom,
            y = (e.clientY - r.top - r.height / 2 - offset.y) / zoom;
          select(
            Math.abs(x) < 52 && Math.abs(y) < 26
              ? "Floor"
              : x < -52
                ? "Section 214"
                : "Section 323",
          );
        }}
      >
        <span
          style={{
            transform:
              "translate(" +
              offset.x +
              "px," +
              offset.y +
              "px) scale(" +
              zoom +
              ")",
          }}
        >
          <i />
          <i />
        </span>
      </button>
      <button className="mapToggle" onClick={() => scale(zoom === 1 ? 2.7 : 1)}>
        <ArrowRightLeft size={21} />
        {zoom === 1 ? "Switch to Map" : "Switch to List"}
      </button>
      {zoom > 1 && (
        <div className="zoom">
          <button aria-label="Zoom in" onClick={() => scale(zoom + 0.5)}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => scale(zoom - 0.5)}>
            <Minus />
          </button>
          <button aria-label="Reset map" onClick={() => scale(1)}>
            <RotateCcw />
          </button>
        </div>
      )}
    </div>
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
  const [phase, setPhase] = useState(0),
    [leaving, setLeaving] = useState(false),
    [notice, setNotice] = useState(true);
  const [amount, setAmount] = useState(2),
    [filter, setFilter] = useState<Filter>("All sections"),
    [selection, setSelection] = useState<Filter>("All sections");
  const [sheet, setSheet] = useState(""),
    [pick, setPick] = useState(inventory[0]);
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
  function back() {
    if (leaving) return;
    setLeaving(true);
    setTimeout(
      close,
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 380,
    );
  }
  function apply(f: Filter) {
    setFilter(f);
    setSelection(f);
    setSheet("");
    list.current?.scrollTo(0, 0);
  }
  const skip = () => setPhase(3);
  const rows = inventory.filter(
    (row) => filter === "All sections" || filter.endsWith(row.section),
  );
  const [, day, month] = show.date.split(" ");
  return (
    <article
      className={"eventPage" + (leaving ? " leaving" : "")}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current.x,
          dy = e.changedTouches[0].clientY - touch.current.y;
        if (
          !sheet &&
          ((touch.current.x < 26 && dx > 70 && Math.abs(dy) < 60) ||
            (touch.current.y < 105 && dy > 78))
        )
          back();
      }}
    >
      <header className="eventHead">
        <button onClick={back} aria-label="Back to feed">
          <ChevronLeft size={34} />
        </button>
        <div>
          {show.title.toUpperCase()}
          <small>
            {show.date.slice(0, 3)} • {month} {day} •{" "}
            {show.time.replace(" ", "")} - {show.venue}
          </small>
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
          <div
            className="picture"
            role="img"
            aria-label={show.name}
            style={art(show)}
          />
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
            <a href={show.url} target="_blank" rel="noopener noreferrer">
              View official event <ExternalLink size={18} />
            </a>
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
            <Venue select={apply} />
          )}
          <div className="tools">
            {show.index === 0 && (
              <button className="openSection" onClick={openMap}>
                Seat map
              </button>
            )}
            <button onClick={() => setSheet("Quantity")}>
              {amount} Ticket{amount === 1 ? "" : "s"}
              <ChevronDown size={19} />
            </button>
            <button onClick={() => setSheet("Filters")}>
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
                  Seat preview · View official event <ExternalLink size={15} />
                </a>
              )}
              <div className="fees">
                <b>We’re All In:</b> Prices include fees (before taxes).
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
              {rows.map((row, i) => (
                <button
                  key={row.section + row.row}
                  className="listing"
                  style={{ animationDelay: Math.min(i, 12) * 70 + "ms" }}
                  onClick={() => {
                    setPick(row);
                    setSheet("Ticket details");
                  }}
                >
                  <span className="miniMap" />
                  <span>
                    <b>
                      {row.section === "Floor" ? "Floor" : "Sec " + row.section}{" "}
                      • Row {row.row}
                    </b>
                    <span>Standard Adult</span>
                  </span>
                  <b>${row.price.toFixed(2)}</b>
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
        <div className="scrim" onClick={() => setSheet("")}>
          <div
            className="sheet scroll"
            role="dialog"
            aria-label={sheet}
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <h2>{sheet}</h2>
              <button aria-label="Close" onClick={() => setSheet("")}>
                <X />
              </button>
            </header>
            {sheet === "Quantity" &&
              [1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  className="option"
                  onClick={() => {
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
                {filters.map((f) => (
                  <button
                    className="option"
                    key={f}
                    onClick={() => setSelection(f)}
                  >
                    {f}
                    {selection === f && <Check />}
                  </button>
                ))}
                <button className="primary" onClick={() => apply(selection)}>
                  Show tickets
                </button>
              </>
            )}
            {sheet === "Ticket details" && (
              <>
                <h2>{show.title}</h2>
                <p>
                  {show.venue}
                  <br />
                  {show.date} • {show.time}
                </p>
                <p>
                  {pick.section === "Floor" ? "Floor" : "Sec " + pick.section} •
                  Row {pick.row}
                  <br />
                  {amount} × ${pick.price.toFixed(2)}
                </p>
                <strong>Subtotal ${(amount * pick.price).toFixed(2)}</strong>
                <p>Demo only · No purchase will be made.</p>
                <button className="primary" onClick={() => setSheet("")}>
                  Back to listings
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
