import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowUpRight, ChevronRight, EllipsisVertical, MapPin,
  Pencil, ScanBarcode, Tickets, Undo2,
} from "lucide-react";
import { artistAccess } from "./artist-pass";
import { catalog } from "./events";
import { TicketActions } from "./ticket-actions";
import { GeneralAdmissionFields, isStandardAdult, ticketArt } from "./ticket-card";
import type { Seat } from "./tickets";
import "./event-details.css";

const show = catalog[0];
const day = new Date(show.localDate + "T12:00:00Z").toLocaleDateString("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const address = [show.venueAddress, show.city, show.state].filter(Boolean).join(", ");
const mapUrl = "https://maps.apple.com/?q=" + encodeURIComponent(show.venue + ", " + address);

type DetailsProps = {
  seats: Seat[];
  viewing: boolean;
  edit: () => void;
  openMap: () => void;
  openPreview: (index: number, button: HTMLButtonElement) => void;
  priceFor: (seat: Seat) => string;
  undo?: () => void;
  onBack?: () => void;
  onHelp?: () => void;
};

export function EventDetails({
  seats, viewing, edit, openMap, openPreview, priceFor, undo, onBack, onHelp,
}: DetailsProps) {
  const [extras, setExtras] = useState(false);
  const [options, setOptions] = useState(false);
  const summary = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const standalone = Boolean(onBack);
  useLayoutEffect(() => {
    const root = scroll.current;
    const hero = summary.current;
    const bar = header.current;
    if (!standalone || !root || !hero || !bar) return;
    const measure = () => {
      setCompact(hero.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(hero);
    root.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      root.removeEventListener("scroll", measure);
    };
  }, [standalone]);
  const count = seats.length;
  const ticketCount = `${count} ${count === 1 ? "Ticket" : "Tickets"}`;

  return (
    <article className={onBack ? "eventDetails standaloneOrder" : "eventDetails"} aria-label="Event Details" inert={viewing} aria-hidden={viewing}>
      {onBack && (
        <header ref={header} className={compact ? "orderBar compact" : "orderBar"}>
          <button className="orderBack" aria-label="Back to My Events" onClick={onBack}><ArrowLeft size={20} /></button>
          {compact ? (
            <>
              <div className="orderBarTitle"><b>{show.title}</b><small>{show.date} · {show.time} · {show.venue}</small></div>
              <button className="compactView" aria-label="View tickets in carousel" onClick={event => openPreview(0, event.currentTarget)}><ScanBarcode size={21} /></button>
            </>
          ) : <button className="orderHelp" onClick={onHelp}>Help</button>}
        </header>
      )}
      <div ref={scroll} className="walletBody detailScroll scroll" tabIndex={0} aria-label="Order and venue">
        <div className="detailPhoto picture" style={ticketArt} />
        <div className="detailContent">
          <section ref={summary} className="detailSummary">
            <p className="detailDate">{show.weekday.slice(0, 3)} • {day} • {show.time}</p>
            <h1>{show.title}</h1>
            <div className="detailLocation">
              <span>{show.venue} - {show.city}, {show.state}</span>
              <b>
                <Tickets size={19} aria-hidden="true" />{ticketCount}
              </b>
            </div>
            <button className="viewTickets" onClick={event => openPreview(0, event.currentTarget)}>
              <ScanBarcode size={21} aria-hidden="true" /> View Tickets
            </button>
          </section>
          <div className="detailTabs" role="tablist" aria-label="Order contents">
            {["Tickets", "Extras"].map((label, i) => (
              <button key={label} role="tab" id={"tab" + label} aria-controls="orderContents"
                aria-selected={extras === !!i} tabIndex={extras === !!i ? 0 : -1}
                onClick={() => setExtras(!!i)}
                onKeyDown={event => {
                  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === "End" || (event.key !== "Home" && !extras);
                  setExtras(next);
                  document.getElementById(next ? "tabExtras" : "tabTickets")?.focus();
                }}>
                {label}
              </button>
            ))}
          </div>
          <section id="orderContents" role="tabpanel" aria-labelledby={extras ? "tabExtras" : "tabTickets"}>
            {extras ? (
              <div className="orderExtras">
                <h2>No extras in this order</h2>
                <p>Parking and VIP packages aren’t included with these tickets.</p>
              </div>
            ) : (
              <>
                <div className="orderHeading">
                  <div>
                    <h2>Order #KF-48261</h2>
                    <p>{ticketCount}</p>
                  </div>
                  <button aria-label="Order options" aria-expanded={options}
                    onClick={() => setOptions(!options)}>
                    <EllipsisVertical size={22} aria-hidden="true" />
                  </button>
                </div>
                {options && (
                  <div className="orderOptions">
                    <button onClick={edit} aria-haspopup="dialog">
                      <Pencil size={18} aria-hidden="true" /> Edit seats or switch rows
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                    {undo && <button onClick={undo}><Undo2 size={18} aria-hidden="true" /> Undo row switch</button>}
                  </div>
                )}
                <div className="orderSeats">
                  {seats.map((seat, index) => {
                    const artist = seat.admission === "artist";
                    const isGA = seat.admission === "ga";
                    const price = priceFor(seat);
                    return (
                      <button key={index} className={artist ? "orderTicket artistOrder" : isGA ? "orderTicket gaOrderTicket" : "orderTicket"}
                        aria-label={`Open ticket ${index + 1}`}
                        aria-describedby={`order-seat-${index} order-badge-${index}`}
                        onClick={event => openPreview(index, event.currentTarget)}>
                        <strong id={`order-badge-${index}`}>
                          {artist ? "Artist Pass" : isGA ? "Artist Presale" : isStandardAdult(seat, price) ? "Standard Adult" : `Ticket ${index + 1}`}
                          <span>{artist ? `Pass ${seat.passNumber} ` : isGA ? `Ticket ${index + 1}` : price ? price + " · Dec 10" : null}</span>
                        </strong>
                        <span id={`order-seat-${index}`}>
                          {artist ? <span className="artistOrderAccess"><b className="goldFoil">All Access</b><small>{artistAccess}</small></span> : isGA ? <GeneralAdmissionFields section={seat.Section} /> : (
                            <span className="orderFields">
                              {(["Section", "Row", "Seat"] as const).map(field => (
                                <span key={field}>{field}<b>{seat[field]}</b></span>
                              ))}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>
          <section className="moreOptions">
            <h2>More Options</h2>
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" aria-label="Open venue in Apple Maps">
              <span className="coliseumMap"><MapPin size={36} aria-hidden="true" /></span>
              <span className="venueAddress">
                <span><b>{show.venue}</b><small>{address}</small></span>
                <ArrowUpRight size={20} aria-hidden="true" />
              </span>
            </a>
            <button onClick={openMap} aria-haspopup="dialog">
              View seat map <ChevronRight size={20} aria-hidden="true" />
            </button>
          </section>
        </div>
      </div>
      <TicketActions seats={seats} viewing={viewing} floating />
    </article>
  );
}
