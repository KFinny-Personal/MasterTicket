import { showLayer } from "./dialog-history";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { TicketActions, WalletPreview } from "./ticket-actions";
import { EventDetails } from "./event-details";
import { TicketCarousel } from "./ticket-carousel";
import { TicketCard, ticketArt } from "./ticket-card";
import {
  ArrowLeft,
  Info,
  WalletCards,
  X,
  ChevronLeft,
  ChevronRight,
  Armchair,
  Check,
  Undo2,
} from "lucide-react";
import { catalog } from "./events";
import { useEventPrice } from "./pricing";
import "./tickets.css";

const pastEvents = [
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
function normalizeSeat(s: Seat): Seat {
  return {
    Section: s.Section.trim().toUpperCase(),
    Row: s.Row.trim().toUpperCase(),
    Seat: s.Seat.trim().toUpperCase(),
  };
}
// The editor allows hyphens in a field, so use a separator it cannot contain.
function seatId(s: Seat) {
  return [s.Section, s.Row, s.Seat].join(":");
}
export function readSeats(): Seat[] {
  if (typeof window === "undefined") return defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (
      Array.isArray(saved) &&
      saved.length > 0 &&
      saved.length <= 8 &&
      saved.every((s) => s && fields.every((field) => valid(s[field])))
    ) {
      // Keep the first occurrence in the user's order. Only a deliberate
      // subsequent save should change an older preview in local storage.
      const unique = new Map<string, Seat>();
      for (const entry of saved) {
        const seat = normalizeSeat(entry);
        const id = seatId(seat);
        if (!unique.has(id)) unique.set(id, seat);
      }
      return [...unique.values()];
    }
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
export function sameGroup(a: Seat[], b: Seat[]) {
  if (a.length !== b.length) return false;
  const remaining = new Set(a.map(seatId));
  return b.every((seat) => remaining.delete(seatId(seat)));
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
  const next = draft.map(normalizeSeat);
  const ids = next.map(seatId);
  const duplicates = ids.map((id, index) =>
    fields.every((field) => valid(next[index][field])) &&
    ids.indexOf(id) !== ids.lastIndexOf(id),
  );
  const conflicts = duplicates.flatMap((duplicate, i) => duplicate ? [i + 1] : []);
  const ready = !!name.trim() && conflicts.length === 0 &&
    next.every((s) => fields.every((f) => valid(s[f])));
  return (
    <form
      className="ticketEditor"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        save(next, name.trim(), storeSeats(next));
      }}
    >
      <div className="editShow">
        <span className="picture" style={ticketArt} />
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
        <small>Tap a row to save all five seat previews.</small>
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
                aria-invalid={duplicates[i]}
                aria-describedby={duplicates[i] ? "duplicateSeats" : undefined}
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
      {conflicts.length > 0 && (
        <p id="duplicateSeats" role="alert">
          Duplicate seats on tickets {conflicts.join(", ")}. Choose a different
          section, row or seat for each ticket.
        </p>
      )}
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
  edit,
  openMap,
  seats,
}: {
  notice: string;
  undo?: () => void;
  help: () => void;
  edit: () => void;
  openMap: () => void;
  seats: Seat[];
}) {
  const [wallet, setWallet] = useState<string[]>([]);
  const [past, setPast] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [details, setDetails] = useState<"open" | "closing" | null>(null);
  const cover = useRef<HTMLButtonElement | null>(null);
  const viewing = preview !== null;
  const covered = viewing || !!details;

  function openDetails(button: HTMLButtonElement) {
    cover.current = button;
    try {
      window.history.pushState({ orderDetails: true }, "");
    } catch {
      // In-app Back also works in restricted web views.
    }
    setDetails("open");
  }

  function leaveDetails() {
    if (details !== "open") return;
    if (window.history.state?.orderDetails) window.history.back();
    setDetails("closing");
  }

  useEffect(() => {
    if (details !== "closing") return;
    const timer = window.setTimeout(() => setDetails(null), 320);
    return () => clearTimeout(timer);
  }, [details]);

  useLayoutEffect(() => {
    if (!covered && cover.current) {
      cover.current.focus({ preventScroll: true });
      cover.current = null;
    }
  }, [covered]);
  const show = catalog[0];

  // One history entry per viewer, never one per swipe. Safari's own back
  // gesture and the in-app back button both return to the same scrolled list.
  function openPreview(index: number, button: HTMLButtonElement) {
    opener.current = button;
    if (!window.history.state?.ticketPreview) {
      try {
        window.history.pushState({ ticketPreview: index + 1, orderDetails: !!details }, "");
      } catch {
        // Restricted web views still have the in-app controls and edge gesture.
      }
    }
    setPreview(index);
  }

  useEffect(() => {
    function restore() {
      const { ticketPreview: position, orderDetails } = window.history.state ?? {};
      if (orderDetails) {
        setPast(false);
        setDetails("open");
      } else {
        setDetails(current => current ? "closing" : null);
      }
      if (Number.isInteger(position) && position >= 1 && position <= seats.length) {
        setPast(false);
        setPreview(position - 1);
      }
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [seats.length]);
  useLayoutEffect(() => {
    if (!viewing && opener.current) {
      opener.current.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [viewing]);

  return (
    <>
      <header className="walletHeader" inert={covered} aria-hidden={covered}>
        <button className="mapLink" onClick={openMap}>
          Seat map
        </button>
        <h1>My Events</h1>
        <button onClick={help}>Help</button>
      </header>
      <div className="walletTabs" inert={covered} aria-hidden={covered}>
        <button aria-pressed={!past} onClick={() => setPast(false)}>
          Upcoming ({seats.length})
        </button>
        <button aria-pressed={past} onClick={() => setPast(true)}>
          Past (3)
        </button>
      </div>
      <div className="walletBody scroll" key={String(past)} inert={covered} aria-hidden={covered}>
        {past ? (
          pastEvents.map(({ image, name, date, place }) => (
            <article className="pastCard" key={image}>
              <div
                className="picture"
                style={{ backgroundImage: "url(" + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/" + image + ".webp)" }}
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
              aria-label="John Summit event details"
              onClick={event => openDetails(event.currentTarget)}
            >
              <span className="picture" style={ticketArt}>
                <b>{show.date}</b>
              </span>
              <span className="walletText">
                <strong>JOHN SUMMIT: CTRL ESCAPE TOUR</strong>
                <ChevronRight size={18} aria-hidden="true" />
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
                  onClick={(e) => openPreview(i, e.currentTarget)}
                >
                  <span className="seatGlyph">
                    <Armchair size={21} />
                  </span>
                  <span>
                    <b>
                      Sec {s.Section} · Row {s.Row} · Seat {s.Seat}
                    </b>
                    <small>
                      {listedPrice(s) ? "Standard Adult · Dec 10" : "Seat price not listed"}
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
      {!past && <TicketActions seats={seats} viewing={covered} />}
      {notice && !past && !covered && (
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
      {details && (
        <EventDetails
          seats={seats}
          viewing={viewing}
          closing={details === "closing"}
          back={leaveDetails}
          onExited={() => setDetails(null)}
          help={help}
          edit={edit}
          openMap={openMap}
          openPreview={openPreview}
          notice={notice}
          undo={undo}
        />
      )}
      {viewing && (
        <TicketViewer
          fromDetails={!!details}
          seats={seats}
          initialIndex={preview}
          wallet={wallet}
          toggleWallet={(id) => setWallet((items) =>
            items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
          )}
          onClose={() => setPreview(null)}
        />
      )}
    </>
  );
}

function TicketViewer({
  fromDetails,
  seats,
  initialIndex,
  wallet,
  toggleWallet,
  onClose,
}: {
  seats: Seat[];
  fromDetails: boolean;
  initialIndex: number;
  wallet: string[];
  toggleWallet: (id: string) => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [leaving, setLeaving] = useState(false);
  const viewer = useRef<HTMLElement>(null);
  const count = seats.length;
  const info = useRef<HTMLDialogElement>(null);
  const show = catalog[0];
  // Forward should reopen the last viewed seat without adding a browser
  // history entry for each swipe. Never overwrite a dialog or its parent.
  useLayoutEffect(() => {
    const state = window.history.state;
    if (leaving || !state?.ticketPreview || state.previewLayer || state.ticketPreview === index + 1) return;
    try {
      window.history.replaceState({ ...state, ticketPreview: index + 1 }, "");
    } catch {
      // The carousel also works in web views without writable history.
    }
  }, [index, leaving]);
  const current = seats[index];
  const pricing = useEventPrice(show);
  const [walletOpen, setWalletOpen] = useState(false);
  const walletId = [index, current.Section, current.Row, current.Seat].join(":");
  const added = wallet.includes(walletId);

  // All five previews share the already loaded Upcoming artwork. Keep the
  // cards mounted and stable while only the track and page controls change.
  const cards = useMemo(
    () =>
      seats.map((seat, i) => (
        <TicketCard
          key={i}
          seat={seat}
          price={listedPrice(seat)}
          position={`Ticket ${i + 1} of ${seats.length}`}
        />
      )),
    [seats],
  );

  useLayoutEffect(() => {
    viewer.current?.focus({ preventScroll: true });
    const pop = () => { if (!window.history.state?.ticketPreview) setLeaving(true); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    // Also finish if the transition is suppressed or interrupted.
    const timer = window.setTimeout(onClose, 320);
    return () => window.clearTimeout(timer);
  }, [leaving, onClose]);

  function back() {
    if (leaving) return;
    if (window.history.state?.ticketPreview) window.history.back();
    setLeaving(true);
  }

  return (
    <article
      ref={viewer}
      tabIndex={-1}
      aria-label="Ticket previews"
      aria-roledescription="carousel"
      className={"pass" + (leaving ? " closing" : "")}
      onAnimationEnd={(event) => {
        if (
          leaving &&
          event.target === event.currentTarget &&
          event.animationName === "passBack"
        )
          onClose();
      }}
      onKeyDown={(event) => {
        if (info.current?.open || event.metaKey || event.ctrlKey || event.altKey || leaving)
          return;
        switch (event.key) {
          case "ArrowLeft":
            setIndex(Math.max(0, index - 1));
            break;
          case "ArrowRight":
            setIndex(Math.min(count - 1, index + 1));
            break;
          case "Escape":
            back();
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      <header className="walletHeader">
        <button aria-label={fromDetails ? "Back to Event Details" : "Back to Upcoming"} onClick={back}>
          <ArrowLeft size={23} aria-hidden="true" />
        </button>
        <div className="ticketHeading">
          <h1>{show.title}</h1>
          <p>{show.date} · {show.time} · {show.venue}</p>
        </div>
      </header>
      <div className="scroll passBody">
        <TicketCarousel index={index} onChange={setIndex} onBack={back}>
          {cards}
        </TicketCarousel>
      </div>
      <div className="passControls" role="group" aria-label="Ticket navigation">
        <span className="ticketAnnouncement" role="status" aria-atomic="true">
          Ticket {index + 1} of {count}, section {current.Section}, row {current.Row}, seat {current.Seat}
        </span>
        <button
          disabled={index === 0}
          aria-label="Previous ticket"
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className="passDots" aria-hidden="true">
          {seats.map((_, i) => (
            <span key={i} aria-current={index === i ? "true" : undefined} />
          ))}
        </div>
        <button
          disabled={index === count - 1}
          aria-label="Next ticket"
          onClick={() => setIndex(index + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <footer className="passActions">
        <button
          className="walletTrigger"
          aria-label="Apple Wallet preview"
          aria-haspopup="dialog"
          onClick={() => setWalletOpen(true)}
        >
          <WalletCards size={25} aria-hidden="true" />
          <span><small>{added ? "In demo wallet" : "Preview"}</small>Apple Wallet</span>
        </button>
        <button aria-haspopup="dialog" onClick={() => showLayer(info.current!)}>
          <Info size={22} aria-hidden="true" /> Ticket Info
        </button>
      </footer>
      {walletOpen && (
        <WalletPreview
          seat={current}
          added={added}
          toggle={() => toggleWallet(walletId)}
          onClose={() => setWalletOpen(false)}
        />
      )}
      <dialog
        ref={info}
        className="ticketDetails"
        aria-labelledby="ticketDetailsTitle"
        onClick={(event) => {
          if (event.target === event.currentTarget) info.current?.close();
        }}
      >
        <div>
          <header>
            <h2 id="ticketDetailsTitle">Ticket Info</h2>
            <button aria-label="Close ticket info" onClick={() => info.current?.close()}>
              <X size={22} aria-hidden="true" />
            </button>
          </header>
          <h3>{show.title}</h3>
          <p>{show.date} · {show.time}</p>
          <p>{show.venue}</p>
          <dl>
            {fields.map((field) => (
              <div key={field}><dt>{field}</dt><dd>{current[field]}</dd></div>
            ))}
            <div><dt>{listedPrice(current) ? "Seat · Dec 10" : "Seat price"}</dt><dd>{listedPrice(current) || "Not listed"}</dd></div>
            {pricing.ranges.map(label => <div key={label}><dt>Range</dt><dd>{label}</dd></div>)}

          </dl>
          <p>Price check · {pricing.checked}</p>
          {show.url && <a className="officialPriceLink" href={show.url} target="_blank" rel="noopener noreferrer">Check prices on Ticketmaster ↗</a>}
          <p>Sample preview only. This ticket is not valid for entry.</p>
        </div>
      </dialog>
    </article>
  );
}
