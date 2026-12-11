import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Armchair,
  Check,
  Undo2,
} from "lucide-react";
import { art, catalog } from "./events";
import "./tickets.css";

const history = [
  { name: "Creed", image: "creed", date: "Sat 21 Nov", place: "BMO Stadium" },
  {
    name: "Ella Langley",
    image: "ella",
    date: "Fri 16 Oct",
    place: "Kia Forum",
  },
  {
    name: "Foo Fighters",
    image: "foo",
    date: "Sat 05 Sep",
    place: "Hollywood Bowl",
  },
];
const fields = ["Section", "Row", "Seat"] as const;
export type Seat = Record<(typeof fields)[number], string>;
export const defaults: Seat[] = ["2", "5", "4", "3", "1"].map((Seat) => ({
  Section: "107B",
  Row: "2",
  Seat,
}));
const key = "masterticket.preview.107b.v3";
export function listedPrice(seat: Seat) {
  return seat.Section === "107B" &&
    seat.Row === "2" &&
    ["1", "2", "3", "4", "5"].includes(seat.Seat)
    ? "$137.24"
    : "";
}
const valid = (value: unknown) =>
  typeof value === "string" &&
  /^[A-Za-z0-9 -]{1,6}$/.test(value) &&
  !!value.trim();
export function readSeats(): Seat[] {
  if (typeof window === "undefined") return defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (
      Array.isArray(saved) &&
      saved.length > 0 &&
      saved.length <= 8 &&
      saved.every((s) => s && fields.every((field) => valid(s[field])))
    )
      return saved;
  } catch {
    /* The in-memory tickets are still available when storage is blocked. */
  }
  return defaults;
}
export function storeSeats(next: Seat[]) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
// Only the five-seat groups checked in the December 10 seat map.
// Row 2, seats 1–5 restores the initial preview in its original order.
const backupRows = Array.from({ length: 11 }, (_, i) => String(i + 2));
const presets = [1, 6].map((first) => ({
  range: first === 1 ? "1–5" : "6–10",
  groups: backupRows.map((row) => ({
    row,
    seats:
      row === "2" && first === 1
        ? defaults
        : Array.from({ length: 5 }, (_, i) => ({
            Section: "107B",
            Row: row,
            Seat: String(first + i),
          })),
  })),
}));
function sameGroup(a: Seat[], b: Seat[]) {
  return (
    a.length === b.length &&
    b.every((seat) =>
      a.some((other) => fields.every((field) => other[field] === seat[field])),
    )
  );
}

// Code 39 symbol table. Every character is nine elements (five bars,
// four spaces) totalling twelve modules; "1" is a bar module, "0" a space.
const code39: Record<string, string> = {
  "0": "101001101101",
  "1": "110100101011",
  "2": "101100101011",
  "3": "110110010101",
  "4": "101001101011",
  "5": "110100110101",
  "6": "101100110101",
  "7": "101001011011",
  "8": "110100101101",
  "9": "101100101101",
  A: "110101001011",
  B: "101101001011",
  C: "110110100101",
  D: "101011001011",
  E: "110101100101",
  F: "101101100101",
  G: "101010011011",
  H: "110101001101",
  I: "101101001101",
  J: "101011001101",
  K: "110101010011",
  L: "101101010011",
  M: "110110101001",
  N: "101011010011",
  O: "110101101001",
  P: "101101101001",
  Q: "101010110011",
  R: "110101011001",
  S: "101101011001",
  T: "101011011001",
  U: "110010101011",
  V: "100110101011",
  W: "110011010101",
  X: "100101101011",
  Y: "110010110101",
  Z: "100110110101",
  "-": "100101011011",
  ".": "110010101101",
  " ": "100110101101",
  $: "100100100101",
  "/": "100100101001",
  "+": "100101001001",
  "%": "101001001001",
  "*": "100101101101",
};
const barcodeAlphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";

/** Encodes a value as Code 39 modules, with start/stop guards and gaps. */
function barcodePattern(value: string) {
  const clean = value
    .toUpperCase()
    .replace(/[^0-9A-Z\-. $/+%]/g, "")
    .slice(0, 30);
  if (!clean) return "";
  return ["*", ...clean, "*"].map((char) => code39[char] ?? "").join("0");
}

/** The scannable payload printed on the pass for a given seat. */
export function ticketCode(seat: Seat) {
  return `JS26-${seat.Section}-R${seat.Row}-S${seat.Seat}`.toUpperCase();
}

function Barcode({ value }: { value: string }) {
  const pattern = barcodePattern(value);
  if (!pattern) return null;
  const unit = 2;
  const height = 84;
  const quiet = 10 * unit; // quiet zone required either side of the symbol
  const bars: { start: number; width: number }[] = [];
  let module = 0;
  for (let i = 0; i < pattern.length; ) {
    if (pattern[i] === "1") {
      let run = 1;
      while (pattern[i + run] === "1") run += 1;
      bars.push({ start: module, width: run });
      module += run;
      i += run;
    } else {
      module += 1;
      i += 1;
    }
  }
  return (
    <svg
      className="barcode"
      viewBox={`0 0 ${module * unit + quiet * 2} ${height}`}
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      {bars.map((bar) => (
        <rect
          key={bar.start}
          x={quiet + bar.start * unit}
          y={0}
          width={bar.width * unit}
          height={height}
          fill="#101820"
        />
      ))}
    </svg>
  );
}

type EditorProps = {
  previous: Seat[] | null;
  switchSeats: (seats: Seat[], undo?: boolean) => void;
  seats: Seat[];
  profile: string;
  save: (seats: Seat[], name: string, stored: boolean) => void;
};
export function TicketEditor({
  seats,
  profile,
  save,
  switchSeats,
  previous,
}: EditorProps) {
  const [draft, setDraft] = useState(seats);
  const [name, setName] = useState(profile);
  const ready =
    !!name.trim() && draft.every((s) => fields.every((f) => valid(s[f])));
  return (
    <form
      className="ticketEditor"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const next = draft.map((s) => ({
          Section: s.Section.trim().toUpperCase(),
          Row: s.Row.trim().toUpperCase(),
          Seat: s.Seat.trim().toUpperCase(),
        }));
        save(next, name.trim(), storeSeats(next));
      }}
    >
      <div className="editShow">
        <span className="picture" style={art(catalog[0])} />
        <div>
          <h2>John Summit</h2>
          <small>
            {catalog[0].date} · {catalog[0].time}
          </small>
        </div>
        <span className="sample">SEAT PREVIEW</span>
      </div>
      <section
        className="quickSeats"
        aria-label="Switch all five seat previews"
      >
        <div className="quickTitle">
          <h2>Switch all 5</h2>
          <strong>Section 107B</strong>
        </div>
        <small>Tap a row to save all five and open My Tickets.</small>
        {presets.map(({ range, groups }) => (
          <div
            className="quickGroup"
            key={range}
            role="group"
            aria-label={"Seats " + range}
          >
            <div className="quickRange">
              <b>Seats {range}</b>
              <span>
                {range === "1–5"
                  ? "Row 2 restores the original five"
                  : "Alternate group"}
              </span>
            </div>
            <div className="quickRows">
              {groups.map((group) => {
                const current = sameGroup(group.seats, seats);
                return (
                  <button
                    key={group.row}
                    type="button"
                    aria-label={"Row " + group.row + ", seats " + range}
                    aria-pressed={current}
                    onClick={() => switchSeats(group.seats)}
                  >
                    {current && <Check size={13} aria-hidden="true" />}
                    <span>Row</span>
                    <b>{group.row}</b>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="quickFeedback">
          <span role="status">Saved seat map · No reservations</span>
          {previous && (
            <button type="button" onClick={() => switchSeats(previous, true)}>
              <Undo2 size={16} />
              Undo
            </button>
          )}
        </div>
      </section>
      <h2 className="individualHeading">Edit individual seats</h2>
      <div className="editorGrid">
        <span>Ticket</span>
        {fields.map((f) => (
          <span key={f}>{f}</span>
        ))}
        {draft.map((s, i) => (
          <div className="editorLine" key={i}>
            <b>{i + 1}</b>
            {fields.map((f) => (
              <input
                key={f}
                type="text"
                maxLength={6}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-label={"Ticket " + (i + 1) + " " + f}
                required
                value={s[f]}
                onChange={(e) => {
                  const value = e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9 -]/g, "");
                  setDraft((current) =>
                    current.map((row, n) =>
                      n === i ? { ...row, [f]: value } : row,
                    ),
                  );
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <small>Edits stay in this browser and do not reserve seats.</small>
      <label className="nameField">
        Display name
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={48}
        />
      </label>
      <button className="primary" disabled={!ready} type="submit">
        Save changes
      </button>
    </form>
  );
}

export function MyTickets({
  notice,
  undo,
  help,
  openMap,
  seats,
}: {
  notice: string;
  undo?: () => void;
  help: () => void;
  openMap: () => void;
  seats: Seat[];
}) {
  const [past, setPast] = useState(false),
    [index, setIndex] = useState<number | null>(null),
    [loading, setLoading] = useState(!notice);
  const [leaving, setLeaving] = useState(false);
  const [direction, setDirection] = useState("forward");
  function move(next: number) {
    if (index === null || next === index || next < 0 || next >= seats.length)
      return;
    setDirection(next > index ? "forward" : "backward");
    setIndex(next);
  }
  const start = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);
  function back() {
    setLeaving(true);
    setTimeout(() => {
      setIndex(null);
      setLeaving(false);
    }, 250);
  }
  const show = catalog[0];
  const seat = index === null ? null : seats[index];
  const code = seat ? ticketCode(seat) : "";
  return (
    <>
      <header className="walletHeader" inert={seat !== null}>
        <button className="mapLink" onClick={openMap}>
          Seat map
        </button>
        <h1>My Events</h1>
        <button onClick={help}>Help</button>
      </header>
      <div className="walletTabs" inert={seat !== null}>
        <button aria-pressed={!past} onClick={() => setPast(false)}>
          Upcoming ({seats.length})
        </button>
        <button aria-pressed={past} onClick={() => setPast(true)}>
          Past (3)
        </button>
      </div>
      <div
        className="walletBody scroll"
        key={String(past)}
        inert={seat !== null}
      >
        {loading ? (
          <LoaderCircle className="spin" aria-label="Loading events" />
        ) : past ? (
          history.map(({ image, name, date, place }) => (
            <article className="pastCard" key={image}>
              <div
                className="picture"
                style={{ backgroundImage: "url(/photos/" + image + ".webp)" }}
              />
              <div>
                <small>{date} · Past event</small>
                <h2>{name}</h2>
                <p>{place}</p>
              </div>
            </article>
          ))
        ) : (
          <section className="eventCard">
            <button
              className="eventCover"
              aria-label="Preview John Summit seats"
              onClick={() => setIndex(0)}
            >
              <span className="picture" style={art(show)}>
                <b>{show.date}</b>
              </span>
              <span className="walletText">
                <strong>JOHN SUMMIT: CTRL ESCAPE TOUR</strong>
                <span>
                  {show.time} · {show.venue}
                </span>
              </span>
            </button>
            <div className="seatList">
              {seats.map((s, i) => (
                <button
                  key={i}
                  aria-label={"Open ticket " + (i + 1)}
                  onClick={() => setIndex(i)}
                >
                  <span className="seatGlyph">
                    <Armchair size={21} />
                  </span>
                  <span>
                    <b>
                      Sec {s.Section} · Row {s.Row} · Seat {s.Seat}
                    </b>
                    <small>
                      {listedPrice(s) ? "Standard Adult" : "Seat preview"}
                    </small>
                  </span>
                  <strong className="seatPrice">{listedPrice(s)}</strong>
                  <ChevronRight size={20} />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      {notice && !past && index === null && (
        <div className="seatResult">
          <span role="status">
            <Check size={17} aria-hidden="true" />
            {notice}
          </span>
          {undo && (
            <button type="button" onClick={undo}>
              <Undo2 size={16} aria-hidden="true" />
              Undo
            </button>
          )}
        </div>
      )}
      {index !== null && seat && (
        <article
          className={"pass" + (leaving ? " closing" : "")}
          onTouchStart={(e) => {
            start.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
            };
          }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - start.current.x,
              dy = e.changedTouches[0].clientY - start.current.y;
            if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
            if (start.current.x < 32 && dx > 0) back();
            else
              move(
                Math.max(
                  0,
                  Math.min(seats.length - 1, index + (dx < 0 ? 1 : -1)),
                ),
              );
          }}
        >
          <header className="walletHeader">
            <button aria-label="Back to Upcoming" onClick={back}>
              <ChevronLeft size={27} />
            </button>
            <div className="pager">
              <button
                disabled={index === 0}
                aria-label="Previous ticket"
                onClick={() => move(index - 1)}
              >
                <ChevronLeft />
              </button>
              <h1 aria-live="polite" aria-atomic="true">
                Seat {index + 1} of {seats.length}
              </h1>
              <button
                disabled={index === seats.length - 1}
                aria-label="Next ticket"
                onClick={() => move(index + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </header>
          <div className="scroll passBody">
            <div
              className="picture"
              role="img"
              aria-label="John Summit"
              style={art(show)}
            />
            <div className="passInfo">
              <div>
                <h2>JOHN SUMMIT: CTRL ESCAPE TOUR</h2>
                <p>
                  {show.date} · {show.time}
                </p>
                <p>{show.venue}</p>
              </div>
              <div className={"seatInfo " + direction} key={index}>
                {fields.map((f) => (
                  <div key={f}>
                    {f === "Section" ? "SEC" : f.toUpperCase()}
                    <strong className={seat[f].length > 4 ? "longValue" : ""}>
                      {seat[f]}
                    </strong>
                  </div>
                ))}
              </div>
              <div className="seatSummary">
                <div>
                  <span>
                    {listedPrice(seat) ? "Standard Adult" : "Selected seat"}
                  </span>
                  <b>{listedPrice(seat) || "Price unknown"}</b>
                </div>
                <div className="barcodeArea">
                  <Barcode value={code} />
                  <span className="barcodeText">{code}</span>
                </div>
              </div>
            </div>
          </div>
        </article>
      )}
    </>
  );
}
