"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import {
  Bookmark,
  ChevronRight,
  EllipsisVertical,
  Search,
  MicVocal,
  Bell,
  Mail,
  MapPin,
  Navigation,
  UserRoundPen,
  SquareCheck,
  CreditCard,
  CircleHelp,
  MessagesSquare,
  Eye,
  ScrollText,
  Info,
  Landmark,
  Check,
  Heart as HeartIcon,
  type LucideIcon,
} from "lucide-react";
import {
  catalog,
  lineup,
  trending,
  refreshed,
  cities,
  venueDay,
  type Show,
} from "./events";
import { MyTickets, TicketEditor, readSeats, seatId, storeSeats } from "./tickets";
import { Sheet } from "./sheet";
import { Artwork } from "./artwork";
import { artistIndex, usePreferences } from "./preferences";
import { TabIcon } from "./tab-icon";
import { SeatMap } from "./seat-map";
import { EventPage } from "./event-page";

function Heart({ on = false }: { on?: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.45"
    >
      <path d="m2.5 6.8 4.4-3.5L12 7l5.1-3.7 4.4 3.5v6.1L12 21l-9.5-8.1Z" />
    </svg>
  );
}
function Pin() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="#76ede2">
      <path d="M4 1h10v10l-5 6-5-6z" />
      <circle cx="9" cy="6" r="2" fill="#131313" />
    </svg>
  );
}

const groups: [string, [string, LucideIcon][]][] = [
  [
    "Personalization",
    [
      ["My Inbox", Mail],
      ["Favorites", HeartIcon],
      ["Location", MapPin],
    ],
  ],
  [
    "Permissions",
    [
      ["Location Content", Navigation],
      ["Notifications", Bell],
    ],
  ],
  [
    "Account",
    [
      ["Edit Details", UserRoundPen],
      ["Security", SquareCheck],
      ["Saved Payment Methods", CreditCard],
    ],
  ],
  [
    "Help & Guidance",
    [
      ["Need Help?", CircleHelp],
      ["Give Us Feedback", MessagesSquare],
      ["Privacy", Eye],
      ["Legal", ScrollText],
    ],
  ],
];
const info: Record<string, string> = {
  Security: "This public preview does not require a sign-in.",
  "Saved Payment Methods":
    "You have no saved payment methods. Payments are disabled in this demo.",
  "Need Help?":
    "Open John Summit in My Tickets, then tap View Tickets. Swipe to compare samples. Use the order menu to edit seats or switch rows. This site cannot reserve seats or issue tickets.",
  Privacy:
    "MasterTicket stores your demo seats in this browser. This demo does not collect your location, send notifications, or connect to a ticketing account.",
  Legal:
    "MasterTicket is an independent interface demo. Event listings come from Ticketmaster Discovery. Seat previews and prices are illustrative. No purchases or valid tickets are issued.",
  "Payment options":
    "Paying in installments would be available at checkout. No payment is collected in this demo.",
};
const tabs = ["Home", "Watchlist", "My Tickets", "Account"];
const hints = ["Artists", "Teams", "Venues", "Comedians"];
function SearchBar({ open }: { open: () => void }) {
  const [word, setWord] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setWord((w) => (w + 1) % 4), 2400);
    return () => clearInterval(timer);
  }, []);
  return (
    <button className="search" onClick={open}>
      <span>
        <Search size={23} />
      </span>
      Search for <b key={word}>{hints[word]}</b>
    </button>
  );
}
function Heading({
  title,
  action,
  label = "View All",
}: {
  title: string;
  action?: () => void;
  label?: string;
}) {
  return (
    <div className="heading">
      <h2>{title}</h2>
      {action && <button onClick={action}>{label}</button>}
    </div>
  );
}
function toggle(ids: number[], i: number) {
  return ids.includes(i) ? ids.filter((n) => n !== i) : [...ids, i];
}
// A Home Screen launch can report a layout height that already excludes the
// status bar, even though viewport-fit=cover draws under it. Use the full
// portrait screen only for that exact mismatch on a full-width iPhone.
function useStandaloneHeight() {
  useLayoutEffect(() => {
    const ios = navigator as Navigator & { standalone?: boolean };
    if (!ios.standalone && !matchMedia("(display-mode: standalone)").matches) return;
    const root = document.documentElement;
    const viewport = window.visualViewport;
    function size() {
      if (viewport && viewport.scale !== 1) return;
      const height = Math.max(window.innerHeight, viewport?.height ?? 0);
      const top = parseFloat(getComputedStyle(root).getPropertyValue("--top"));
      const shortByInset = ios.standalone && screen.width === window.innerWidth &&
        screen.height > screen.width && top > 0 && Math.abs(screen.height - height - top) < 2;
      root.style.setProperty("--installed-height", (shortByInset ? screen.height : height) + "px");
    }
    size();
    window.addEventListener("pageshow", size);
    window.addEventListener("resize", size);
    viewport?.addEventListener("resize", size);
    document.addEventListener("visibilitychange", size);
    return () => {
      window.removeEventListener("pageshow", size);
      window.removeEventListener("resize", size);
      viewport?.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", size);
      root.style.removeProperty("--installed-height");
    };
  }, []);
}

export default function MasterTicket() {
  useStandaloneHeight();
  const [mapOpen, setMapOpen] = useState<{
    section: string;
    row?: string;
    from?: number;
    count?: number;
  } | null>(null);
  function openMap(
    section = "107B",
    row?: string,
    from?: number,
    count?: number,
  ) {
    setMapOpen({ section, row, from, count });
  }
  const [seats, setSeats] = useState(readSeats);
  const [previousSeats, setPreviousSeats] = useState<typeof seats | null>(null);
  const [seatNotice, setSeatNotice] = useState("");
  useEffect(() => {
    if (!seatNotice) return;
    const timer = setTimeout(() => setSeatNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [seatNotice]);
  const [confirmation, setConfirmation] = useState("");
  useEffect(() => {
    if (!confirmation) return;
    const timer = setTimeout(() => setConfirmation(""), 3000);
    return () => clearTimeout(timer);
  }, [confirmation]);
  const [tab, setTab] = useState(0),
    [stage, setStage] = useState(0);
  const { profile, recent, saved, likes, options, city, inbox, change, unavailable } = usePreferences();
  const [today, setToday] = useState<string>();
  useEffect(() => {
    // All four supported markets use Pacific time, including Las Vegas.
    const refreshDay = () => setToday(venueDay("America/Los_Angeles"));
    const timer = window.setInterval(refreshDay, 60_000);
    const first = window.setTimeout(refreshDay, 0);
    window.addEventListener("pageshow", refreshDay);
    document.addEventListener("visibilitychange", refreshDay);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("pageshow", refreshDay);
      document.removeEventListener("visibilitychange", refreshDay);
    };
  }, []);
  const [active, setActive] = useState<Show | null>(null),
    [sheet, setSheet] = useState(""),
    [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(false),
    [draft, setDraft] = useState(""),
    [menu, setMenu] = useState(0);
  const [visited, setVisited] = useState(false);

  useEffect(() => {
    const state = window.history.state;
    const eventId = state?.eventPreview;
    // A fresh document restores an event or Home, never an open modal or
    // ticket viewer. Keep the browser entry in sync with that initial UI.
    if (state?.orderDetails || state?.ticketPreview || state?.previewLayer) {
      const restored = { ...state };
      delete restored.orderDetails;
      delete restored.ticketPreview;
      delete restored.previewLayer;
      try { window.history.replaceState(restored, ""); } catch {
        // In-app navigation still works in restricted web views.
      }
    }
    const times = [1300, 2050, 2900].map((t, i) =>
      setTimeout(
        () => {
          if (i === 0 && eventId) setActive(catalog.find((show) => show.id === eventId) ?? null);
          setStage((s) => Math.max(i + 1, s));
        },
        matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : t,
      ),
    );
    return () => times.forEach(clearTimeout);
  }, []);
  function navigate(i: number) {
    // Leaving through the tab bar should consume the preview's back entry, too.
    if (tab === 2 && i !== 2 && window.history.state?.ticketPreview)
      window.history.back();
    if (tab === i) {
      const panel = document.getElementById("panel-" + i);
      const scroller = panel?.querySelector(".upcomingEvents, .walletBody") ?? panel;
      scroller?.scrollTo({
        top: 0,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    } else setConfirmation("");
    if (i !== 2) setSeatNotice("");
    setTab(i);
    setSheet("");
  }
  function switchSeats(next: typeof seats, undo = false) {
    const stored = storeSeats(next);
    const changed =
      next.length !== seats.length ||
      next.some((s, i) => seatId(s) !== seatId(seats[i]));
    if (undo) setPreviousSeats(null);
    else if (changed) setPreviousSeats(seats);
    setSeats(next);
    setConfirmation("");
    setSeatNotice(
      !stored
        ? "Changes last until reload"
        : undo
          ? "Previous seats restored"
          : next.every(s => s.admission === "artist")
          ? next.length + (next.length === 1 ? " backstage artist pass saved" : " backstage artist passes saved")
          : next.every(s => s.admission === "ga")
            ? "FLGA10 · All " + next.length + " general admission previews saved"
            : "Row " + next[0].Row + " · All " + next.length + " previews saved",
    );
    navigate(2);
  }
  // Give an event one history entry, even when opening its seat map.
  // The on-screen Back control must also work in restricted web views.
  useEffect(() => {
    function pop() {
      const id = window.history.state?.eventPreview;
      const show = catalog.find((item) => item.id === id);
      setMapOpen(null);
      setSheet("");
      if (active && !show) setVisited(true);
      setActive(show ?? null);
    }
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [active]);
  function closeEvent() {
    setVisited(true);
    setActive(null);
    if (window.history.state?.eventPreview) {
      if (window.history.state.previewLayer) {
        // Saving the map goes straight to My Tickets, skipping the event.
        window.history.replaceState({}, "");
        window.history.go(-2);
      } else window.history.back();
    }
  }
  const [eventOpener, setEventOpener] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!active && eventOpener?.isConnected) eventOpener.focus({ preventScroll: true });
  }, [active, eventOpener]);
  function open(i: number) {
    setEventOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (!active && !window.history.state?.eventPreview) {
      try {
        const entry = { eventPreview: catalog[i].id };
        if (window.history.state?.previewLayer) window.history.replaceState(entry, "");
        else window.history.pushState(entry, "");
      } catch {
        // Standalone browsers may restrict history changes.
      }
    }
    change({ recent: [i, ...recent.filter((n) => n !== i)].slice(0, 8) });
    setActive(catalog[i]);
    setSheet("");
  }
  function promptFor(title: string) {
    setQuery("");
    setDraft("");
    setSheet(title);
  }
  function bookmark(i: number) {
    change({ saved: toggle(saved, i) });
  }
  function favorite(i: number) {
    change({ likes: toggle(likes, artistIndex(i)) });
  }
  function list(ids: number[], hearts = false) {
    return ids.map((i) => {
      const show = catalog[i],
        on = hearts ? likes.includes(artistIndex(i)) : saved.includes(i);
      const alternate = !hearts && ids.some((other) => {
        const event = catalog[other];
        return other !== i && event.name === show.name && event.localDate === show.localDate &&
          event.time === show.time && event.venue === show.venue;
      });
      return (
        <div className="row" key={i}>
          <button className="rowMain" onClick={() => open(i)}>
            <Artwork show={show} />
            <span>
              <strong>{alternate ? show.title : show.name}</strong>
              {alternate && <small>{show.status === "offsale" ? "Off sale" : show.status === "onsale" ? "On sale" : "Check event"}</small>}
              <small>
                {hearts
                  ? show.genre
                  : show.date +
                    " · " +
                    show.time +
                    " • " +
                    show.venue +
                    ", " +
                    show.city}
              </small>
            </span>
          </button>
          <button
            className="mark"
            aria-label={(on ? "Remove " : "Save ") + show.name}
            aria-pressed={on}
            onClick={() => (hearts ? favorite(i) : bookmark(i))}
          >
            {hearts ? (
              <Heart on={on} />
            ) : (
              <Bookmark size={21} fill={on ? "currentColor" : "none"} />
            )}
          </button>
        </div>
      );
    });
  }
  function rail(ids: number[]) {
    return (
      <div className="rail smallCards" key={city}>
        {ids.map((i) => {
          const show = catalog[i];
          return (
            <div className={"recentCard " + show.id} key={i}>
              <button onClick={() => open(i)} aria-label={show.title}>
                <Artwork show={show}>
                  <span>{show.date}</span>
                </Artwork>
                <strong>{show.title}</strong>
                <small>
                  {show.time} • {show.venue}
                </small>
              </button>
              <button
                className="dots"
                aria-label={"More about " + show.name}
                onClick={() => {
                  setMenu(i);
                  promptFor("Event options");
                }}
              >
                <EllipsisVertical size={15} />
              </button>
            </div>
          );
        })}
      </div>
    );
  }
  function panel(i: number) {
    return {
      hidden: tab !== i,
      inert: !!active || stage === 0,
      id: "panel-" + i,
      className: "panel scroll " + ["home", "watch", "wallet", "account"][i],
    };
  }
  const { featured, lastMinute, more, local } = lineup(city, today);
  const results = catalog
    .filter((s) =>
      [s.title, s.name, s.genre, s.venue, s.city, s.localDate, s.date, ...s.lineup]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(local.has(b.index)) - Number(local.has(a.index)) ||
        a.localDate.localeCompare(b.localDate),
    );
  return (
    <main className="phone">
      <div className="statusBarSurface" aria-hidden="true" />
      <div {...panel(0)}>
        <button className="location" onClick={() => promptFor("Location")}>
          <Pin />
          {city}
          <ChevronRight size={16} />
        </button>
        <SearchBar open={() => promptFor("Search")} />
        <section className={stage < 3 ? "pending" : "ready"}>
          <Heading title="For You" />
          <div className="rail featured" key={city}>
            {featured.map((i) => {
              const s = catalog[i],
                [, num, month] = s.date.split(" ");
              const artistPrefix = s.name + " - ";
              const artistFirst = s.title.toLowerCase().startsWith(artistPrefix.toLowerCase());
              return (
                <div className={"feature " + s.id} key={i}>
                  <button onClick={() => open(i)}>
                    <Artwork show={s} />
                    <strong>
                      {artistFirst ? (
                        <>
                          {s.name}
                          <br />
                          {s.title.slice(artistPrefix.length)}
                        </>
                      ) : s.title}
                    </strong>
                    <span className="details">
                      <span className="date">
                        <b>{month}</b>
                        <strong>{num}</strong>
                      </span>
                      <span className="where">
                        <span>
                          {s.weekday} • {s.time.replace(" ", "")}{" "}
                          <b>{s.year}</b>
                        </span>
                        <small>
                          <Pin />
                          {s.venue.startsWith(s.city + " ")
                            ? s.venue
                            : [s.city, s.state].filter(Boolean).join(", ") +
                              " · " + s.venue}
                        </small>
                      </span>
                    </span>
                  </button>
                  <button
                    className="dots"
                    aria-label={"More about " + s.name}
                    onClick={() => {
                      setMenu(i);
                      promptFor("Event options");
                    }}
                  >
                    <EllipsisVertical size={19} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
        <section className={stage < 2 ? "pending" : "ready"}>
          <Heading
            title="Featured U.S. Artists"
            action={() => promptFor("Featured U.S. Artists")}
          />
          <div className="rail charts">
            {[0, 3].map((start) => (
              <div key={start}>
                {trending.slice(start, start + 3).map((i, n) => (
                  <div className="row" key={i}>
                    <button className="rowMain" onClick={() => open(i)}>
                      <span className="rank">0{start + n + 1}</span>
                      <Artwork show={catalog[i]} />
                      <span>
                        <strong>{catalog[i].name}</strong>
                        <small>
                          <MicVocal size={13} />
                          {catalog[i].genre}
                        </small>
                      </span>
                    </button>
                    <button
                      className="mark"
                      aria-label={"Favorite " + catalog[i].name}
                      aria-pressed={likes.includes(artistIndex(i))}
                      onClick={() => favorite(i)}
                    >
                      <Heart on={likes.includes(artistIndex(i))} />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
        {!!recent.length && (
          <section className={stage < 3 ? "pending" : "ready"}>
            <Heading
              title="Recently Browsed Events"
              action={() => promptFor("Recently Browsed Events")}
            />
            {rail(recent)}
          </section>
        )}
        <section>
          <Heading title="Coming Up" action={lastMinute.length ? () => promptFor("Coming Up") : undefined} />
          {lastMinute.length ? rail(lastMinute) : <p>No upcoming dates in this saved event list.</p>}
        </section>
        <section>
          <Heading title="More Shows Near You" />
          {rail(more)}
          <p className="feedSource">
            Events from Ticketmaster · Updated {refreshed}
          </p>
        </section>
      </div>
      <div {...panel(1)}>
        <header>
          <h1>WATCHLIST</h1>Keep track of what’s important
        </header>
        <div className="segments">
          {["Events", "Favorites"].map((t, i) => (
            <button
              aria-pressed={favorites === !!i}
              key={t}
              onClick={() => setFavorites(!!i)}
            >
              {i ? (
                <Heart on={favorites} />
              ) : (
                <Bookmark size={16} fill="currentColor" />
              )}
              {t}
            </button>
          ))}
        </div>
        {(favorites ? likes : saved).length ? (
          <div className="savedList">
            {list(favorites ? likes : saved, favorites)}
          </div>
        ) : (
          <div className="empty">
            {favorites ? <Heart /> : <Bookmark size={36} />}
            <hr />
            <strong>No {favorites ? "Favorites" : "Events"} Added</strong>
            <div className="tips">
              <Landmark />
              <div>
                <b>{favorites ? "Add Favorites" : "Save Events"}</b>
                <small>
                  {favorites
                    ? "Tap the heart next to an artist to follow them."
                    : "Easily jump back into events that you have an interest in going to"}
                </small>
              </div>
              <Bell />
              <div>
                <b>Never Miss A Presale</b>
                <small>
                  Set alerts so you never miss out on those presale tickets
                </small>
              </div>
              <Info />
              <div>
                <b>Stay Informed</b>
                <small>
                  Receive alerts and updates about key event information
                </small>
              </div>
            </div>
          </div>
        )}
        {!!recent.length && (
          <section>
            <Heading
              title="Recently Browsed Events"
              label="Clear"
              action={() => change({ recent: [] })}
            />
            {list(recent)}
          </section>
        )}
      </div>
      <div {...panel(2)}>
        {tab === 2 && (
          <MyTickets
            notice={seatNotice}
            undo={
              previousSeats ? () => switchSeats(previousSeats, true) : undefined
            }
            openMap={() => openMap(seats[0].Section, seats[0].Row)}
            seats={seats}
            help={() => promptFor("Need Help?")}
            edit={() => promptFor("Edit Details")}
          />
        )}
      </div>
      <div {...panel(3)}>
        <header>
          <h1>{profile}</h1>
          <small>kylefinberg@icloud.com</small>
          {unavailable && <small role="status">Changes last until you reload this page.</small>}
        </header>
        {groups.map(([title, items]) => (
          <section key={title}>
            <h2>{title}</h2>
            {items.map(([text, Icon], i) => {
              const perm = title === "Permissions";
              return (
                <button
                  key={text}
                  aria-label={text}
                  role={perm ? "switch" : undefined}
                  aria-checked={perm ? options.includes(i) : undefined}
                  onClick={() => {
                    if (perm) change({ options: toggle(options, i) });
                    else if (text === "Favorites") {
                      setFavorites(true);
                      navigate(1);
                    } else promptFor(text);
                  }}
                >
                  <Icon size={16} />
                  {text}
                  <span />
                  {text === "My Inbox" && !!inbox && <em>{inbox}</em>}
                  {perm ? <i /> : <ChevronRight size={16} />}
                </button>
              );
            })}
          </section>
        ))}
      </div>
      <nav inert={!!active || stage === 0} aria-label="Main navigation">
        {tabs.map((t, i) => (
          <button
            key={t}
            aria-current={tab === i ? "page" : undefined}
            aria-label={t}
            onClick={() => navigate(i)}
          >
            <span className="tabIcon" aria-hidden="true">
              <TabIcon index={i} active={tab === i} />
              {i === 3 && !!inbox && <em>{inbox}</em>}
            </span>
            <span className="tabLabel">{t}</span>
          </button>
        ))}
      </nav>
      {stage === 0 && (
        <button
          className="splash"
          aria-label="Open ticketmaster"
          onClick={() => setStage(3)}
        >
          ticketmaster
        </button>
      )}
      {active && (
        <EventPage
          show={active}
          saved={saved.includes(active.index)}
          toggle={() => bookmark(active.index)}
          close={closeEvent}
          openMap={openMap}
          quick={visited}
          more={() => {
            setMenu(active.index);
            promptFor("Event options");
          }}
          info={promptFor}
        />
      )}
      {mapOpen && (
        <SeatMap
          initialSection={mapOpen.section}
          initialRow={mapOpen.row}
          suggestedFrom={mapOpen.from}
          suggestedCount={mapOpen.count}
          seats={seats}
          dismiss={() => setMapOpen(null)}
          apply={(next) => {
            const stored = storeSeats(next);
            setSeats(next);
            setPreviousSeats(null);
            setSeatNotice("");
            setMapOpen(null);
            if (active) closeEvent();
            navigate(2);
            setConfirmation(
              stored ? "Seat preview saved" : "Changes last until reload",
            );
          }}
        />
      )}
      {confirmation && (tab === 3 || tab === 2) && !sheet && (
        <div className="savedNotice" role="status">
          <Check size={18} />
          {confirmation}
        </div>
      )}
      {sheet && (
        <Sheet title={sheet} close={() => setSheet("")}>
            {sheet === "Search" && (
              <>
                <input
                  aria-label="Search artists, venues or cities"
                  type="search"
                  placeholder="Search artists, venues or cities"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {results.length ? (
                  list(results.map((s) => s.index))
                ) : (
                  <p>No matching events. Try a different search.</p>
                )}
              </>
            )}
            {sheet === "Location" &&
              cities.map((c) => (
                <button
                  className="option"
                  key={c}
                  onClick={() => {
                    change({ city: c });
                    document.getElementById("panel-0")?.scrollTo(0, 0);
                    setSheet("");
                  }}
                >
                  {c}
                  {city === c && <Check />}
                </button>
              ))}
            {sheet === "Featured U.S. Artists" && list(trending, true)}
            {sheet === "Recently Browsed Events" && list(recent)}
            {sheet === "Coming Up" && list(lastMinute)}
            {sheet === "My Inbox" && (
              <>
                <p>
                  John Summit · Event reminder
                  <br />
                  Friday, December 11 at 8:00 PM
                </p>
                <p>
                  New events near you
                  <br />
                  Discover this week’s trending artists.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    change({ inbox: 0 });
                    setSheet("");
                  }}
                >
                  Mark all as read
                </button>
              </>
            )}
            {sheet === "Event options" && (
              <>
                <p>{catalog[menu].title}</p>
                <button
                  className="option"
                  onClick={() => {
                    bookmark(menu);
                    setSheet("");
                  }}
                >
                  {saved.includes(menu)
                    ? "Remove from Watchlist"
                    : "Save to Watchlist"}
                  <Bookmark />
                </button>
                {!active && (
                  <button className="option" onClick={() => open(menu)}>
                    View event
                    <ChevronRight />
                  </button>
                )}
                <button
                  className="option"
                  onClick={() => {
                    favorite(menu);
                    setSheet("");
                  }}
                >
                  {likes.includes(artistIndex(menu)) ? "Remove favorite" : "Add favorite"}
                  <Heart />
                </button>
              </>
            )}
            {sheet === "Edit Details" && (
              <TicketEditor
                switchSeats={switchSeats}
                previous={previousSeats}
                seats={seats}
                profile={profile}
                save={(next, name, stored) => {
                  change({ profile: name });
                  setPreviousSeats(null);
                  setSeatNotice("");
                  setSeats(next);
                  setSheet("");
                  setConfirmation(
                    stored
                      ? "Changes saved"
                      : "Storage unavailable · Changes last until reload",
                  );
                }}
              />
            )}
            {sheet === "Give Us Feedback" && (
              <>
                <p>This is a preview. Feedback won’t be sent or saved.</p>
                <input
                  aria-label="Your feedback"
                  placeholder="Your feedback"
                  value={draft}
                  maxLength={48}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={!draft.trim()}
                  onClick={() => setSheet("")}
                >
                  Done
                </button>
              </>
            )}
            {info[sheet] && <p>{info[sheet]}</p>}
        </Sheet>
      )}
    </main>
  );
}
