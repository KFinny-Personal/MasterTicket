import { showLayer } from "./dialog-history";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { defaults, listedPrice, sameGroup, seatId as id, type Seat } from "./tickets";
import { dec11OpenCount, dec11SelectedCount, isOffered, sections, snapshotDate, type Point } from "./section107b";
import { catalog } from "./events";
import "./seat-map.css";

const money = (count: number) => "$" + ((count * 13724) / 100).toFixed(2);

type Position = { x: number; y: number };
const limitZoom = (value: number) => Math.min(4, Math.max(1, value));

/** Scroll coordinates stay in CSS pixels. Pinching preserves the point under the fingers. */
function useChartNavigation() {
  const view = useRef<HTMLDivElement>(null);
  const surface = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, Position>());
  const start = useRef({
    x: 0,
    y: 0,
    distance: 0,
    left: 0,
    top: 0,
    magnification: 1,
  });
  const moved = useRef(false);
  const frame = useRef(0);
  const current = useRef(1);
  const [zoom, setZoom] = useState(1);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function render(level: number, left: number, top: number) {
    const el = view.current,
      svg = surface.current;
    if (!el || !svg) return;
    if (level !== current.current) {
      // Avoid reconciling hundreds of SVG nodes on each pointer event.
      svg.style.width = level * 100 + "%";
      svg.classList.toggle("numbered", level >= 1.65);
      current.current = level;
    }
    el.scrollTo(left, top);
  }
  function goTo(level: number, left: number, top: number, animate = true) {
    const el = view.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    const before = current.current,
      x = el.scrollLeft,
      y = el.scrollTop;
    setZoom(level);
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      render(level, left, top);
      return;
    }
    const begin = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - begin) / 220)),
        k = 1 - Math.pow(1 - t, 3);
      render(
        before + (level - before) * k,
        x + (left - x) * k,
        y + (top - y) * k,
      );
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  function step(by: number) {
    const el = view.current;
    if (!el) return;
    const next = limitZoom(zoom + by),
      ratio = next / current.current;
    const anchor = el.scrollTop < 10 ? el.clientWidth : el.clientWidth / 2;
    const top =
      el.scrollTop < 10
        ? 0
        : (el.scrollTop + el.clientHeight / 2) * ratio - el.clientHeight / 2;
    goTo(next, (el.scrollLeft + anchor) * ratio - anchor, top);
  }
  function midpoint() {
    const [a, b] = Array.from(pointers.current.values());
    return b
      ? {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          distance: Math.hypot(a.x - b.x, a.y - b.y),
        }
      : { ...a, distance: 0 };
  }
  function rebase() {
    const el = view.current!;
    start.current = {
      ...midpoint(),
      left: el.scrollLeft,
      top: el.scrollTop,
      magnification: current.current,
    };
  }
  function point(e: ReactPointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  function down(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || pointers.current.size >= 2) return;
    cancelAnimationFrame(frame.current);
    // Capture on the original target, so a stationary tap still reaches its seat.
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, point(e));
    moved.current = pointers.current.size > 1;
    rebase();
  }
  function move(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, point(e));
    const a = start.current,
      b = midpoint();
    if (!moved.current && Math.hypot(a.x - b.x, a.y - b.y) < 6) return;
    moved.current = true;
    const next = limitZoom(
      a.magnification * (a.distance ? b.distance / a.distance : 1),
    );
    const ratio = next / a.magnification;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() =>
      render(next, (a.left + a.x) * ratio - b.x, (a.top + a.y) * ratio - b.y),
    );
  }
  function up(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(e.pointerId)) return;
    if (pointers.current.size) rebase();
    else requestAnimationFrame(() => setZoom(current.current));
  }
  return {
    view,
    surface,
    zoom,
    goTo,
    step,
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: up,
      onLostPointerCapture: up,
      onClickCapture: (e: React.MouseEvent<HTMLDivElement>) => {
        if (moved.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
    },
  };
}

export function SeatMap({
  seats,
  initialSection = "107B",
  initialRow,
  suggestedFrom,
  suggestedCount,
  dismiss,
  apply,
}: {
  seats: Seat[];
  initialSection?: string;
  initialRow?: string;
  suggestedFrom?: number;
  suggestedCount?: number;
  dismiss: () => void;
  apply: (next: Seat[]) => void;
}) {
  const hasArtist = seats.some(s => s.admission === "artist");
  const hasGA = seats.some(s => s.admission === "ga");
  const [section, setSection] = useState(
    Object.hasOwn(sections, initialSection) || (hasGA && initialSection === "FLGA10") || (hasArtist && initialSection === "Backstage") ? initialSection : "107B",
  );
  const [draft, setDraft] = useState(seats);
  const { view, surface, zoom, goTo, step, handlers } = useChartNavigation();
  const [tip, setTip] = useState("");
  const [info, setInfo] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const [focusRow, setFocusRow] = useState(() => {
    if (!sections[section] || !initialRow || section !== initialSection) return "";
    if (!suggestedFrom && sameGroup(seats, defaults)) return "";
    return sections[section].some(([r]) => String(r) === initialRow)
      ? initialRow
      : "";
  });

  useEffect(() => {
    const dialog = modal.current!;
    return showLayer(dialog);
  }, []);

  const unassignedSection = section === "FLGA10" || section === "Backstage";
  const points = sections[section] ?? [];
  const xs = points.map((p) => p[2]),
    ys = points.map((p) => p[3]);
  const x0 = Math.min(...xs) - 28,
    y0 = Math.min(...ys) - 18;
  const width = Math.max(180, Math.max(...xs) - x0 + 14);
  const height = Math.max(...ys) - y0 + 18;
  const rowEdges = new Map<number, Point>();
  for (const point of points) {
    if ((rowEdges.get(point[0])?.[2] ?? Infinity) > point[2])
      rowEdges.set(point[0], point);
  }
  const rows = Array.from(rowEdges.values());
  const chosen = new Set(draft.map(id));
  function jumpTo(row: string, animate = true) {
    const el = view.current;
    const positions = points.filter((p) => p[0] === Number(row));
    if (!positions.length || !el) return;
    // A listing can start midway through a row, beyond the initial viewport.
    const targets = positions.filter(([, seat]) => {
      if (
        section === initialSection &&
        row === initialRow &&
        suggestedFrom &&
        suggestedCount
      )
        return seat >= suggestedFrom && seat < suggestedFrom + suggestedCount;
      return chosen.has(id({ Section: section, Row: row, Seat: String(seat) }));
    });
    if (!targets.length) targets.push(positions[0]);
    const x = targets.map((p) => p[2]);
    const y = targets.map((p) => p[3]);
    const leftEdge = Math.min(...x);
    const rightEdge = Math.max(...x);
    const upperEdge = Math.min(...y);
    const lowerEdge = Math.max(...y);
    // Fit the entire group, including the seat circles and a small margin.
    const level = limitZoom(
      Math.min(
        Math.max(2, width / 170),
        width / (rightEdge - leftEdge + 24),
        (width * el.clientHeight) / (el.clientWidth * (lowerEdge - upperEdge + 24)),
      ),
    );
    const px = (el.clientWidth * level) / width;
    const left = ((leftEdge + rightEdge) / 2 - x0) * px - el.clientWidth / 2;
    const top = ((upperEdge + lowerEdge) / 2 - y0) * px - el.clientHeight / 2;
    goTo(level, left, top, animate);
    const open = positions.filter((p) => isOffered(p[4])).length;
    setTip(section === "107B" && Number(row) > 15
      ? "Row " + row + " · Availability unknown"
      : "Row " + row + " · " + open + " marked available in snapshot");
  }
  const firstJump = useRef({ row: focusRow, jumpTo });
  useEffect(() => {
    const first = firstJump.current;
    if (first.row) first.jumpTo(first.row, false);
  }, []);
  const available = points.filter(
    ([r, s, , , state]) =>
      isOffered(state) && !chosen.has(id({ Section: section, Row: String(r), Seat: String(s) })),
  ).length;
  const suggested =
    section === initialSection &&
    focusRow === initialRow &&
    suggestedFrom &&
    suggestedCount
      ? Array.from({ length: suggestedCount }, (_, i) => ({
          Section: section,
          Row: focusRow,
          Seat: String(suggestedFrom + i),
        }))
      : [];
  const known = draft.every((s) => listedPrice(s));
  function toggle(s: Seat) {
    setInfo("");
    if (chosen.has(id(s))) {
      setDraft(draft.filter((v) => id(v) !== id(s)));
      setTip(s.admission === "artist" ? "Removed backstage pass " + s.passNumber : s.admission === "ga" ? "Removed one FLGA10 general admission ticket" : "Removed " + s.Section + " · Row " + s.Row + " · Seat " + s.Seat);
    } else if (draft.length < 8) {
      setDraft([...draft, s]);
      setTip(
        s.Section +
          " · Row " +
          s.Row +
          " · Seat " +
          s.Seat +
          (listedPrice(s) ? " · " + listedPrice(s) + " saved Dec 10" : " · No seat price listed"),
      );
    } else setTip("8-seat limit reached. Remove a seat first.");
  }
  function changeSection(next: string) {
    setSection(next);
    goTo(1, 0, 0, false);
    setFocusRow("");
    setTip("");
    view.current?.scrollTo(0, 0);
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
            {hasArtist && <option value="Backstage">Backstage</option>}
            {hasGA && <option value="FLGA10">Section FLGA10</option>}
            {Object.keys(sections).map((s) => (
              <option key={s} value={s}>
                Section {s}
              </option>
            ))}
          </select>
        </label>
        {!unassignedSection && <>
        <label className="rowJump">
          Row {focusRow}
          <ChevronDown size={15} />
          <select
            aria-label="Jump to row"
            value={focusRow}
            onChange={(e) => {
              setFocusRow(e.target.value);
              if (e.target.value) jumpTo(e.target.value);
              else changeSection(section);
            }}
          >
            <option value="">All rows</option>
            {rows.map(([r]) => (
              <option key={r} value={r}>
                Row {r}
              </option>
            ))}
          </select>
        </label>
        <div className="mapScale">
          <button
            aria-label="Enlarge seats"
            disabled={zoom >= 3.99}
            onClick={() => step(1)}
          >
            <Plus />
          </button>
          <button
            aria-label="Shrink seats"
            disabled={zoom <= 1.01}
            onClick={() => step(-1)}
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
        </>}
      </div>
      {unassignedSection ? (
        <section className="gaMapInfo"><h2>{section === "Backstage" ? "Artist Pass · All Access" : "FLGA10 · General Admission"}</h2><p>This section has no assigned rows or seats.</p></section>
      ) : <>
      <div className="mapCounts">
        <b>
          {section === "107B"
            ? `${dec11OpenCount} open · ${dec11SelectedCount} selected in capture`
            : `${available} open · ${points.length} mapped`}
        </b>
        <span>{snapshotDate(section)} snapshot · Not live</span>
      </div>
      <div className="mapWindow">
        <div className="mapScroll" ref={view} {...handlers}>
          <svg
            viewBox={[x0, y0, width, height].join(" ")}
            ref={surface}
            aria-label={"Section " + section + " seat positions"}
          >
            {focusRow && (
              <polyline
                className="rowFocus"
                aria-hidden="true"
                points={points
                  .filter(([r]) => String(r) === focusRow)
                  .map(([, , x, y]) => x + "," + y)
                  .join(" ")}
              />
            )}
            {rows.map(([r, , x, y]) => (
              <text
                className="rowLabel"
                aria-hidden="true"
                x={x - 16}
                y={y + 2.8}
                key={r}
              >
                {r}
              </text>
            ))}
            {points.map(([r, n, x, y, state]) => {
              const seat = {
                Section: section,
                Row: String(r),
                Seat: String(n),
              };
              const key = id(seat),
                on = chosen.has(key),
                disabled = !isOffered(state) && state !== "selected" && !on;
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
        <span>{section === "107B" ? "Pink (type unknown)" : "Resale"}</span>
        <span>Selected</span>
        <span>Unavailable</span>
        {section === "107B" && <span>Unobserved</span>}
      </div>
      </>}
      <footer>
        <div className="draftActions">
          <div className="mapStatus" role="status">
            {tip || (unassignedSection ? "Your ticket selection" : "Pinch to zoom. Drag to move. Tap to select.")}
          </div>
          {draft.length > 0 && (
            <button
              onClick={() => {
                setDraft([]);
                setTip("Tap seats to start a new group.");
                setInfo("");
              }}
            >
              Clear
            </button>
          )}
        </div>
        {suggested.length > 0 && !sameGroup(draft, suggested) && (
          <button
            className="groupPick"
            onClick={() => {
              jumpTo(focusRow, false);
              setDraft(suggested);
              setTip("Row " + focusRow + " selected · " + (suggested.every(s => listedPrice(s)) ? "Dec 10 prices" : "No seat price listed"));
              setInfo("");
            }}
          >
            Preview Row {focusRow} ·{" "}
            {suggested.length === 1
              ? "Seat " + suggested[0].Seat
              : "Seats " +
                suggested[0].Seat +
                "–" +
                suggested[suggested.length - 1].Seat}
          </button>
        )}
        <div className={"seatRail" + (draft.length > 5 ? " many" : "")}>
          {draft.map((s, i) => (
            <button
              key={id(s)}
              aria-label={s.admission === "artist" ? "Remove backstage artist pass " + s.passNumber : s.admission === "ga" ? "Remove FLGA10 ticket " + (i + 1) : "Remove " + [s.Section, s.Row, s.Seat].join("-")}
              onClick={() => toggle(s)}
            >
              <span>
                <small>
                  {s.Section}{!s.admission && " · R" + s.Row}
                </small>
                <b>{s.admission === "artist" ? "Pass " + s.passNumber : s.admission === "ga" ? "GA · " + (i + 1) : "Seat " + s.Seat}</b>
                <small className="mapPrice">
                  {listedPrice(s) || "Unpriced"}
                </small>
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
        <small>
          {known && draft.length ? "Dec 10 prices" : "Seat preview"} · {catalog[0].url && <a href={catalog[0].url} target="_blank" rel="noopener noreferrer">Check Ticketmaster prices ↗</a>}
        </small>
      </footer>
    </dialog>
  );
}
