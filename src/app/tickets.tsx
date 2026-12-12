import { showLayer } from "./dialog-history";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { WalletPreview } from "./ticket-actions";
import { EventDetails } from "./event-details";
import { UpcomingEventCard } from "./upcoming-event-card";
import { TicketCarousel } from "./ticket-carousel";
import { TicketCard, isStandardAdult, ticketArt } from "./ticket-card";
import {
  ArrowLeft,
  Info,
  WalletCards,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Undo2,
} from "lucide-react";
import { catalog } from "./events";
import { useEventPrice } from "./pricing";
import { dec11OpenRuns, dec11Selection } from "./section107b";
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
export type Seat = Record<(typeof fields)[number], string> & (
  | { admission?: undefined; gaId?: never }
  | { admission: "ga"; gaId: string }
  | { admission: "artist"; passNumber?: number; gaId?: never }
);
function assignedBlock(row: number, first: number): Seat[] {
  return Array.from({ length: 6 }, (_, n) => ({
    Section: "107B", Row: String(row), Seat: String(first + n),
  }));
}
export const defaults = assignedBlock(dec11Selection.row, dec11Selection.from);
const key = "masterticket.preview.107b.v4";
const previousKey = "masterticket.preview.107b.v3";
const oldStarter = ["2", "5", "4", "3", "1"];
const artistPreset: Seat[] = Array.from({ length: 5 }, (_, index) => ({
  admission: "artist",
  passNumber: index + 1,
  Section: "Backstage",
  Row: "",
  Seat: "",
}));
const floorPresale: Seat[] = Array.from({ length: 5 }, (_, index) => ({
  admission: "ga",
  gaId: "flga10-" + (index + 1),
  Section: "FLGA10",
  Row: "",
  Seat: "",
}));
export function listedPrice(seat: Seat) {
  return !seat.admission && seat.Section === "107B" &&
    seat.Row === "2" &&
    ["1", "2", "3", "4", "5"].includes(seat.Seat)
    ? "$137.24"
    : "";
}
const valid = (value: unknown) =>
  typeof value === "string" &&
  /^[A-Za-z0-9 -]{1,6}$/.test(value) &&
  !!value.trim();
function validTicket(value: unknown): value is Seat {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  if (s.admission === "artist") {
    const n = s.passNumber;
    return s.Section === "Backstage" && s.Row === "" && s.Seat === "" &&
      (n === undefined || (typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= artistPreset.length));
  }
  if (s.admission === "ga") {
    return s.Section === "FLGA10" && s.Row === "" && s.Seat === "" &&
      typeof s.gaId === "string" && /^flga10-[1-5]$/.test(s.gaId);
  }
  return s.admission === undefined && fields.every((f) => valid(s[f]));
}
function normalizeSeat(s: Seat): Seat {
  if (s.admission === "artist") return artistPreset[(s.passNumber ?? 1) - 1];
  if (s.admission === "ga") {
    return { admission: "ga", gaId: s.gaId, Section: "FLGA10", Row: "", Seat: "" };
  }
  return {
    Section: s.Section.trim().toUpperCase(),
    Row: s.Row.trim().toUpperCase(),
    Seat: s.Seat.trim().toUpperCase(),
  };
}
// The editor allows hyphens in a field, so use a separator it cannot contain.
export function seatId(s: Seat) {
  if (s.admission === "artist") return "artist-backstage-" + (s.passNumber ?? 1);
  if (s.admission === "ga") return s.gaId;
  return [s.Section, s.Row, s.Seat].join(":");
}
export function readSeats(): Seat[] {
  if (typeof window === "undefined") return defaults;
  try {
    const current = localStorage.getItem(key);
    const saved = JSON.parse(current ?? localStorage.getItem(previousKey) ?? "null");
    if (
      Array.isArray(saved) &&
      saved.length > 0 &&
      saved.length <= 8 &&
      saved.every(validTicket)
    ) {
      // The original artist preset stored a single pass without a number.
      if (saved.length === 1 && saved[0].admission === "artist" && saved[0].passNumber === undefined) {
        return artistPreset;
      }
      if (current === null && saved.length === oldStarter.length &&
          saved.every((seat, index) => !seat.admission && seat.Section === "107B" &&
            seat.Row === "2" && seat.Seat === oldStarter[index])) {
        return defaults;
      }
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
// Prefer the same seat numbers as the selected group. Offer another block
// from the same run only when all six of its seats are disjoint.
const backups = dec11OpenRuns.flatMap(({ row, from, to }) => {
  if (to - from + 1 < 6) return [];
  const first = Math.min(Math.max(from, dec11Selection.from), to - 5);
  const starts = [first];
  if (from + 5 < first) starts.push(from);
  if (first + 5 < to - 5) starts.push(to - 5);
  return starts.map(start => ({ row, start, end: start + 5, seats: assignedBlock(row, start) }));
});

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
    validTicket(next[index]) &&
    ids.indexOf(id) !== ids.lastIndexOf(id),
  );
  const conflicts = duplicates.flatMap((duplicate, i) => duplicate ? [i + 1] : []);
  const ready = !!name.trim() && conflicts.length === 0 &&
    next.every(validTicket);
  const allUnassigned = draft.every((seat) => seat.admission);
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
        aria-label="Switch ticket previews"
      >
        <div className="quickTitle">
          <h2>Switch tickets</h2>
        </div>
        <button
          className="floorPresalePreset"
          type="button"
          aria-label="Use 5 FLGA10 General Admission tickets"
          aria-pressed={sameGroup(floorPresale, seats)}
          onClick={() => switchSeats(floorPresale)}
        >
          <span><strong>5 FLGA10 General Admission tickets</strong><small>Artist Presale</small></span>
          {sameGroup(floorPresale, seats) ? <Check size={18} /> : <ChevronRight size={18} />}
        </button>
        <button type="button" className="floorPresalePreset artistPreset"
          aria-pressed={sameGroup(artistPreset, seats)} onClick={() => switchSeats(artistPreset)}>
          <span><strong className="goldFoil">{artistPreset.length} Artist Passes · All Access</strong><small>Backstage · Artist Lounge</small></span>
          {sameGroup(artistPreset, seats) ? <Check size={18} /> : <ChevronRight size={18} />}
        </button>
        <button
          className="floorPresalePreset"
          type="button"
          aria-label="Use 6 tickets in row 6, seats 9–14"
          aria-pressed={sameGroup(defaults, seats)}
          onClick={() => switchSeats(defaults)}
        >
          <span><strong>Section 107B · Row 6</strong><small>6 tickets · Seats 9–14</small></span>
          {sameGroup(defaults, seats) ? <Check size={18} /> : <ChevronRight size={18} />}
        </button>
        <div className="quickGroup" role="group" aria-label="Six-seat backups in section 107B">
          <div className="quickRange">
            <b>Six seats together</b>
            <span>Dec 11 map snapshot</span>
          </div>
          <div className="quickRows backupBlocks">
            {backups.map(({ row, start, end, seats: block }) => {
              const current = sameGroup(block, seats);
              return (
                <button
                  key={row + "-" + start}
                  type="button"
                  aria-label={`Row ${row}, seats ${start}–${end}`}
                  aria-pressed={current}
                  onClick={() => switchSeats(block)}
                >
                  {current && <Check size={13} aria-hidden="true" />}
                  <span>Row {row}</span>
                  <b>{start}–{end}</b>
                </button>
              );
            })}
          </div>
        </div>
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
        {allUnassigned ? <span className="gaEditorHeading">Admission</span> : fields.map((f) => (
          <span key={f}>{f}</span>
        ))}
        {draft.map((s, i) => (
          <div className="editorLine" key={i}>
            <b>{i + 1}</b>
            {s.admission ? (
              <div className="gaEditorAssignment">
                <span>{s.Section}<small>{s.admission === "artist" ? "Artist Pass · All Access" : "General Admission"}</small></span>
                <button
                  type="button"
                  aria-label={"Assign a seat to ticket " + (i + 1)}
                  onClick={() => {
                    setDraft((current) => current.map((seat, n) =>
                      n === i ? { Section: "", Row: "", Seat: "" } : seat,
                    ));
                    requestAnimationFrame(() => document.getElementById("editor-section-" + i)?.focus());
                  }}
                >Assign seat</button>
              </div>
            ) : fields.map((f) => (
              <input
                key={f}
                id={f === "Section" ? "editor-section-" + i : undefined}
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
  const [orderOpen, setOrderOpen] = useState(false);
  const orderOpener = useRef<HTMLButtonElement | null>(null);
  const orderRoute = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const viewing = preview !== null;
  const artistOnly = seats.every(seat => seat.admission === "artist");
  const standaloneOrder = orderOpen && !artistOnly;

  function openOrder(button: HTMLButtonElement) {
    orderOpener.current = button;
    if (!window.history.state?.orderDetails) {
      try { window.history.pushState({ orderDetails: true }, ""); } catch {
        // In-app Back also works when the web view restricts history.
      }
    }
    setOrderOpen(true);
  }

  function closeOrder() {
    if (window.history.state?.orderDetails) window.history.back();
    setOrderOpen(false);
  }

  // One history entry per viewer, never one per swipe. Safari's own back
  // gesture and the in-app back button both return to the same scrolled list.
  function openPreview(index: number, button: HTMLButtonElement) {
    opener.current = button;
    if (!window.history.state?.ticketPreview) {
      try {
        window.history.pushState({ ...(standaloneOrder ? { orderDetails: true } : {}), ticketPreview: index + 1 }, "");
      } catch {
        // Restricted web views still have the in-app controls and edge gesture.
      }
    }
    setPreview(index);
  }

  useEffect(() => {
    function restore() {
      const state = window.history.state;
      setOrderOpen(Boolean(state?.orderDetails));
      const position = state?.ticketPreview;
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
  useLayoutEffect(() => {
    if (orderOpen) {
      orderRoute.current?.querySelector<HTMLButtonElement>(".orderBack")?.focus({ preventScroll: true });
    } else if (orderOpener.current) {
      orderOpener.current.focus({ preventScroll: true });
      orderOpener.current = null;
    }
  }, [orderOpen]);

  useEffect(() => {
    // Changing an open order to the artist preset returns to its original
    // single-screen layout. Consume the extra order entry after dialogs close.
    if (!artistOnly || !orderOpen) return;
    function clearOrder() {
      const state = window.history.state;
      if (state?.orderDetails && !state.previewLayer && !state.ticketPreview) window.history.back();
    }
    clearOrder();
    window.addEventListener("popstate", clearOrder);
    return () => window.removeEventListener("popstate", clearOrder);
  }, [artistOnly, orderOpen]);

  const details = (
    <EventDetails
      seats={seats}
      viewing={viewing}
      edit={edit}
      openMap={openMap}
      openPreview={openPreview}
      undo={undo}
      priceFor={listedPrice}
      onBack={standaloneOrder ? closeOrder : undefined}
      onHelp={standaloneOrder ? help : undefined}
    />
  );
  return (
    <>
      <div className="walletOverview" hidden={standaloneOrder}
        inert={standaloneOrder || viewing} aria-hidden={standaloneOrder || viewing}>
        <header className="walletHeader">
          {artistOnly && <button className="mapLink" onClick={openMap}>Seat map</button>}
          <h1 className={artistOnly ? undefined : "myEventsTitle"}>My Events{!artistOnly && <span aria-label="United States">🇺🇸</span>}</h1>
          <button onClick={help}>Help</button>
        </header>
        <div className="walletTabs">
          <button aria-pressed={!past} onClick={() => setPast(false)}>
            Upcoming ({artistOnly ? seats.length : 1})
          </button>
          <button aria-pressed={past} onClick={() => setPast(true)}>
            Past (3)
          </button>
        </div>
        {past ? (
          <div className="walletBody scroll">
            {pastEvents.map(({ image, name, date, place }) => (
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
            ))}
          </div>
        ) : artistOnly ? details : <UpcomingEventCard openDetails={openOrder} />}
        {notice && !past && (
          <div className="seatResult" inert={viewing} aria-hidden={viewing}>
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
      </div>
      {standaloneOrder && <div className="fullOrderRoute" ref={orderRoute}>{details}</div>}
      {viewing && (
        <TicketViewer
          seats={seats}
          initialIndex={preview}
          backLabel={standaloneOrder ? "Back to Event Details" : "Back to Upcoming"}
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

const viewerDate = new Date(catalog[0].localDate + "T12:00:00Z").toLocaleDateString("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function TicketHeaderLine({ text, as: Tag }: { text: string; as: "h1" | "p" }) {
  const lineRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const line = lineRef.current;
    const viewport = line?.parentElement;
    if (!line || !viewport) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let animation: Animation | undefined;

    const measure = () => {
      animation?.cancel();
      const overflow = line.offsetWidth - viewport.clientWidth;
      if (motion.matches || overflow <= 1) return;
      const hold = 3000;
      const travel = overflow / 30 * 1000;
      const duration = 2 * (hold + travel);
      const start = "translateX(0)";
      const end = `translateX(-${overflow}px)`;
      animation = line.animate([
        { transform: start, offset: 0 },
        { transform: start, offset: hold / duration },
        { transform: end, offset: 0.5 },
        { transform: end, offset: 0.5 + hold / duration },
        { transform: start, offset: 1 },
      ], { duration, iterations: Infinity, easing: "linear" });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(line);
    motion.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", measure);
      animation?.cancel();
    };
  }, [text]);

  return <Tag className={"ticketMarquee " + (Tag === "h1" ? "ticketTitleLine" : "ticketDateLine")}><span ref={lineRef}>{text}</span></Tag>;
}

function TicketViewer({
  seats,
  initialIndex,
  backLabel,
  wallet,
  toggleWallet,
  onClose,
}: {
  seats: Seat[];
  initialIndex: number;
  backLabel: string;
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
  const artist = current.admission === "artist";
  const pricing = useEventPrice(show);
  const [walletOpen, setWalletOpen] = useState(false);
  const walletId = seatId(current);
  const added = wallet.includes(walletId);

  // All ticket previews share the already loaded Upcoming artwork. Keep the
  // cards mounted and stable while only the track and page controls change.
  const cards = useMemo(
    () =>
      seats.map((seat, i) => (
        <TicketCard
          key={seatId(seat)}
          seat={seat}
          price={listedPrice(seat)}
          position={`${seat.admission === "artist" ? "Pass" : "Ticket"} ${i + 1} of ${seats.length}`}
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
      className={"pass" + (artist ? "" : " regularViewer") + (leaving ? " closing" : "")}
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
        <button aria-label={backLabel} onClick={back}>
          <ArrowLeft size={23} aria-hidden="true" />
        </button>
        <div className="ticketHeading">
          {artist ? <>
            <h1>{show.title}</h1>
            <p>{show.date} · {show.time} · {show.venue}</p>
          </> : <>
            <TicketHeaderLine as="h1" text={show.title} />
            <TicketHeaderLine as="p" text={`${show.weekday.slice(0, 3)} • ${viewerDate} • ${show.time} - ${show.venue}`} />
          </>}
        </div>
      </header>
      <div className="scroll passBody">
        <TicketCarousel index={index} onChange={setIndex} onBack={back}>
          {cards}
        </TicketCarousel>
      </div>
      <div className="passControls" role="group" aria-label="Ticket navigation">
        <span className="ticketAnnouncement" role="status" aria-atomic="true">
          Ticket {index + 1} of {count}, section {current.Section}, {current.admission === "ga"
            ? "General Admission, Artist Presale"
            : current.admission === "artist" ? "Artist Pass, All Access" : `row ${current.Row}, seat ${current.Seat}`}
        </span>
        <button
          disabled={index === 0}
          aria-label="Previous ticket"
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        {artist ? <div className="passDots" aria-hidden="true">
          {seats.map((_, i) => (
            <span key={i} aria-current={index === i ? "true" : undefined} />
          ))}
        </div> : <span className="viewerPosition" aria-hidden="true">{index + 1} of {count}</span>}
        <button
          disabled={index === count - 1}
          aria-label="Next ticket"
          onClick={() => setIndex(index + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <footer className="passActions">
        {artist ? (
          <button className="walletTrigger" aria-label="Apple Wallet preview"
            aria-haspopup="dialog" onClick={() => setWalletOpen(true)}>
            <WalletCards size={25} aria-hidden="true" />
            <span><small>{added ? "In demo wallet" : "Preview"}</small>Apple Wallet</span>
          </button>
        ) : (
          <a className="viewInWallet" href="shoebox://" onClick={event => {
            const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
            if (!appleMobile) {
              event.preventDefault();
              setWalletOpen(true);
            }
          }}>View in Wallet</a>
        )}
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
            {current.admission === "artist" ? (
              <><div><dt>Pass</dt><dd>Artist Pass</dd></div><div><dt>Access</dt><dd>All Access · Backstage · Artist Lounge</dd></div></>
            ) : current.admission === "ga" ? (
              <>
                <div><dt>Section</dt><dd>{current.Section}</dd></div>
                <div><dt>Admission</dt><dd>General Admission</dd></div>
                <div><dt>Ticket type</dt><dd>Artist Presale</dd></div>
              </>
            ) : fields.map((field) => (
              <div key={field}><dt>{field}</dt><dd>{current[field]}</dd></div>
            ))}
            {isStandardAdult(current, listedPrice(current)) && <div><dt>Ticket type</dt><dd>Standard Adult</dd></div>}
            <div><dt>{current.admission === "ga" ? "Ticket price" : listedPrice(current) ? "Seat · Dec 10" : "Seat price"}</dt><dd>{listedPrice(current) || "Not listed"}</dd></div>
            {pricing.ranges.map(label => <div key={label}><dt>{current.admission === "ga" ? "Event range" : "Range"}</dt><dd>{label}</dd></div>)}

          </dl>
          <p>Price check · {pricing.checked}</p>
          {show.url && <a className="officialPriceLink" href={show.url} target="_blank" rel="noopener noreferrer">Check prices on Ticketmaster ↗</a>}
        </div>
      </dialog>
    </article>
  );
}
