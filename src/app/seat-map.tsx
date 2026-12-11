import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { defaults, listedPrice, type Seat } from "./tickets";
import data from "./seat-data.json";
import "./seat-map.css";

type Point = [number, number, number, number, string];
const sections = data as unknown as Record<string, Point[]>;
const id = (s: Seat) => [s.Section, s.Row, s.Seat].join("-");
const money = (count: number) => "$" + ((count * 13724) / 100).toFixed(2);

export function SeatMap({
  seats,
  dismiss,
  apply,
}: {
  seats: Seat[];
  dismiss: () => void;
  apply: (next: Seat[]) => void;
}) {
  const [section, setSection] = useState("107B");
  const [draft, setDraft] = useState(seats);
  const [zoom, setZoom] = useState(1);
  const [tip, setTip] = useState("");
  const [info, setInfo] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const points = sections[section];
  const xs = points.map((p) => p[2]),
    ys = points.map((p) => p[3]);
  const x0 = Math.min(...xs) - 14,
    y0 = Math.min(...ys) - 18;
  const width = Math.max(180, Math.max(...xs) - x0 + 14);
  const height = Math.max(...ys) - y0 + 18;
  const chosen = new Set(draft.map(id));
  const available = points.filter(
    ([r, s, , , state]) =>
      state !== "unavailable" && !chosen.has([section, r, s].join("-")),
  ).length;
  const known = draft.every((s) => listedPrice(s));
  function toggle(s: Seat) {
    setInfo("");
    if (chosen.has(id(s))) {
      setDraft(draft.filter((v) => id(v) !== id(s)));
      setTip("Removed " + s.Section + " · Row " + s.Row + " · Seat " + s.Seat);
    } else if (draft.length < 8) {
      setDraft([...draft, s]);
      setTip(
        s.Section +
          " · Row " +
          s.Row +
          " · Seat " +
          s.Seat +
          (listedPrice(s) ? " · $137.24" : " · Price unknown"),
      );
    } else setTip("8-seat limit reached. Remove a seat first.");
  }
  function changeSection(next: string) {
    setSection(next);
    setZoom(1);
    setTip("");
    view.current?.scrollTo(0, 0);
  }
  function scale(next: number) {
    const el = view.current!;
    const ratio = next / zoom;
    const anchor =
      el.scrollTop < 10 && section === "107B"
        ? el.clientWidth
        : el.clientWidth / 2;
    const left = (el.scrollLeft + anchor) * ratio - anchor;
    const top =
      el.scrollTop < 10
        ? 0
        : (el.scrollTop + el.clientHeight / 2) * ratio - el.clientHeight / 2;
    setZoom(next);
    requestAnimationFrame(() => el.scrollTo(left, top));
  }
  return (
    <dialog
      className="seatMap"
      aria-label="Seat map"
      ref={modal}
      onCancel={dismiss}
    >
      <header>
        <button aria-label="Close seat map" onClick={dismiss}>
          <ChevronLeft size={28} />
        </button>
        <div>
          <b>John Summit</b>
          <small>Seat preview · Dec 11 at 8:00 PM</small>
        </div>
        <button
          onClick={() => {
            setDraft(defaults);
            changeSection("107B");
            setInfo("");
          }}
        >
          Reset
        </button>
      </header>
      <div className="mapToolbar">
        <label>
          Section {section}
          <ChevronDown size={17} />
          <select
            aria-label="Section"
            value={section}
            onChange={(e) => changeSection(e.target.value)}
          >
            {Object.keys(sections).map((s) => (
              <option key={s} value={s}>
                Section {s}
              </option>
            ))}
          </select>
        </label>
        <div className="mapScale">
          <button
            aria-label="Enlarge seats"
            disabled={zoom >= 3}
            onClick={() => scale(zoom + 1)}
          >
            <Plus />
          </button>
          <button
            aria-label="Shrink seats"
            disabled={zoom <= 1}
            onClick={() => scale(zoom - 1)}
          >
            <Minus />
          </button>
          <button
            aria-label="Fit section"
            onClick={() => changeSection(section)}
          >
            <RotateCcw size={18} />
          </button>
        </div>
      </div>
      <div className="mapCounts">
        <b>
          {available} open · {points.length} mapped
        </b>
        <span>Snapshot · Not live</span>
      </div>
      <div className="mapWindow">
        <div className="mapScroll" ref={view}>
          <svg
            viewBox={[x0, y0, width, height].join(" ")}
            style={{ width: zoom * 100 + "%" }}
            aria-label={"Section " + section + " seat positions"}
          >
            {points.map(([r, n, x, y, state]) => {
              const seat = {
                Section: section,
                Row: String(r),
                Seat: String(n),
              };
              const key = id(seat),
                on = chosen.has(key),
                disabled = state === "unavailable" && !on;
              const name =
                "Row " +
                r +
                ", seat " +
                n +
                (state === "resale" ? ", resale" : "");
              return (
                <g
                  key={key}
                  transform={"translate(" + x + " " + y + ")"}
                  className={"dot " + (on ? "chosen" : state)}
                  role={disabled ? undefined : "button"}
                  aria-label={name}
                  aria-pressed={disabled ? undefined : on}
                  tabIndex={disabled ? undefined : 0}
                  onClick={disabled ? undefined : () => toggle(seat)}
                  onKeyDown={(e) => {
                    if (!disabled && ["Enter", " "].includes(e.key)) {
                      e.preventDefault();
                      toggle(seat);
                    }
                  }}
                >
                  <title>{name}</title>
                  <circle r="8" fill="transparent" />
                  <circle className="spot" r="6.2" stroke="white" />
                  {on ? (
                    <path
                      d="M-3 0l2 2 4-4.5"
                      fill="none"
                      stroke="white"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : (
                    zoom >= 2 &&
                    !disabled && (
                      <text
                        y="2.1"
                        fontSize="5.6"
                        fontWeight="700"
                        textAnchor="middle"
                        fill="white"
                      >
                        {n}
                      </text>
                    )
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="mapLegend">
        <span>Open</span>
        <span>Resale</span>
        <span>Selected</span>
        <span>Unavailable</span>
      </div>
      <footer>
        <div className="mapStatus" role="status">
          {tip || "Tap a seat to add or remove it. Zoom for numbers."}
        </div>
        <div className={"seatRail" + (draft.length > 5 ? " many" : "")}>
          {draft.map((s, i) => (
            <button
              key={id(s) + i}
              aria-label={"Remove " + id(s)}
              onClick={() => toggle(s)}
            >
              <span>
                <small>
                  {s.Section} · R{s.Row}
                </small>
                <b>Seat {s.Seat}</b>
              </span>
              <X size={12} />
            </button>
          ))}
          {!draft.length && <span>No seats selected</span>}
        </div>
        <div className="mapMeta">
          <button onClick={() => setInfo(info === "limit" ? "" : "limit")}>
            Event ticket limit: 8 <u>Info</u>
          </button>
          <button onClick={() => setInfo(info === "pay" ? "" : "pay")}>
            Pay Now or Pay in 4 <u>Info</u>
          </button>
        </div>
        {info && (
          <p>
            {info === "limit"
              ? "Choose up to eight seats across all sections for this event."
              : "Preferred payment options shown for reference. This preview takes no payments."}
          </p>
        )}
        <button
          className="useSeats"
          disabled={!draft.length}
          onClick={() => apply(draft)}
        >
          <Check size={19} /> Save {draft.length} seat
          {draft.length === 1 ? "" : "s"} to preview
          {known && draft.length > 0 && <b>{money(draft.length)}</b>}
        </button>
        <small>Preview only · Not valid for entry</small>
      </footer>
    </dialog>
  );
}
