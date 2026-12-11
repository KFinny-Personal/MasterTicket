import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowUpRight, ChevronRight, EllipsisVertical, MapPin,
  Pencil, ScanBarcode, Tickets, Undo2,
} from "lucide-react";
import { catalog } from "./events";
import { TicketActions } from "./ticket-actions";
import { ticketArt } from "./ticket-card";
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
  closing: boolean;
  back: () => void;
  onExited: () => void;
  help: () => void;
  edit: () => void;
  openMap: () => void;
  openPreview: (index: number, button: HTMLButtonElement) => void;
  notice: string;
  undo?: () => void;
};

export function EventDetails({
  seats, viewing, closing, back, onExited, help, edit, openMap, openPreview, notice, undo,
}: DetailsProps) {
  const [extras, setExtras] = useState(false);
  const [options, setOptions] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const screen = useRef<HTMLElement>(null);
  const count = seats.length;
  useLayoutEffect(() => {
    screen.current?.focus({ preventScroll: true });
  }, []);

  return (
    <article
      ref={screen}
      className={"eventDetails" + (closing ? " closing" : "")}
      aria-label="Event Details"
      tabIndex={-1}
      inert={viewing}
      aria-hidden={viewing}
      onAnimationEnd={event => {
        if (closing && event.target === event.currentTarget && event.animationName === "passBack")
          onExited();
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.defaultPrevented) back();
      }}
    >
      <header className={"detailNav" + (scrolled ? " shaded" : "")}>
        <button aria-label="Back to My Events" onClick={back}>
          <span><ArrowLeft size={21} aria-hidden="true" /></span>
        </button>
        <b aria-hidden="true">Event Details</b>
        <button onClick={help} aria-haspopup="dialog"><span>Help</span></button>
      </header>
      <div className="detailScroll scroll" tabIndex={0} aria-label="Order and venue"
        onScroll={event => setScrolled(event.currentTarget.scrollTop > 65)}>
        <div className="detailPhoto picture" style={ticketArt} />
        <div className="detailContent">
          <section className="detailSummary">
            <p className="detailDate">{show.weekday.slice(0, 3)} • {day} • {show.time}</p>
            <h1>{show.title}</h1>
            <div className="detailLocation">
              <span>{show.venue} - {show.city}, {show.state}</span>
              <b aria-label={count + (count === 1 ? " ticket" : " tickets")}>
                <Tickets size={19} aria-hidden="true" />×{count}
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
                <p>Parking and VIP packages aren’t included with these sample tickets.</p>
              </div>
            ) : (
              <>
                <div className="orderHeading">
                  <div>
                    <h2>Order #MT-48261</h2>
                    <p>×{count} {count === 1 ? "Ticket" : "Tickets"} · Not valid for entry</p>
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
                  {seats.map((seat, index) => (
                    <button key={index} className="orderTicket"
                      aria-label={`View sample ticket ${index + 1}, section ${seat.Section}, row ${seat.Row}, seat ${seat.Seat}`}
                      onClick={event => openPreview(index, event.currentTarget)}>
                      <strong>Sample {index + 1}</strong>
                      <span className="orderFields">
                        {(["Section", "Row", "Seat"] as const).map(field => (
                          <span key={field}>{field}<b>{seat[field]}</b></span>
                        ))}
                      </span>
                    </button>
                  ))}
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
      {notice && <p role="status" className="orderNotice">{notice}</p>}
      <TicketActions seats={seats} viewing={viewing} floating />
    </article>
  );
}
