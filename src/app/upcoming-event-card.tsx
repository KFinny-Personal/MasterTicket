import { CalendarPlus } from "lucide-react";
import { catalog } from "./events";
import { ticketArt } from "./ticket-card";
import "./upcoming-event-card.css";

const show = catalog[0];
const location = `${show.venue} - ${show.city}, ${show.state}`;
const day = new Date(show.localDate + "T12:00:00Z").toLocaleDateString("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function calendarText(value: string) {
  return value.replaceAll("\\", "\\\\").replace(/\r?\n/g, "\\n")
    .replaceAll(",", "\\,").replaceAll(";", "\\;");
}

function downloadCalendarEvent() {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const localStart = show.localDate.replaceAll("-", "") + "T" +
    (show.localTime || "20:00:00").replaceAll(":", "");
  const calendar = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MasterTicket//Event Calendar//EN",
    "BEGIN:VEVENT", `UID:${show.id}@masterticket.local`, `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${show.timezone || "America/Los_Angeles"}:${localStart}`,
    `SUMMARY:${calendarText(show.title)}`, `LOCATION:${calendarText(location)}`,
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "john-summit.ics";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function UpcomingEventCard({ openDetails }: {
  openDetails: (button: HTMLButtonElement) => void;
}) {
  return (
    <section className="upcomingEvents scroll" aria-labelledby="upcomingEventHeading">
      <div className="upcomingEventBackdrop">
        <div className="upcomingEventBlur" style={ticketArt} aria-hidden="true" />
        <header className="upcomingEventHeading">
          <h2 id="upcomingEventHeading">Enjoy Your Event</h2>
          <button type="button" onClick={downloadCalendarEvent} aria-label="Add event to calendar">
            <CalendarPlus size={23} aria-hidden="true" />
          </button>
        </header>
        <article className="upcomingEventPoster">
          <div className="upcomingEventArt" style={ticketArt} aria-hidden="true" />
          <div className="upcomingEventBody">
            <p className="upcomingEventDate">{show.weekday.slice(0, 3)} • {day} • {show.time}</p>
            <h3>{show.title}</h3>
            <p className="upcomingEventLocation">{location}</p>
          </div>
          <button className="upcomingEventOpen" type="button"
            onClick={event => openDetails(event.currentTarget)}>
            View Tickets
          </button>
        </article>
      </div>
    </section>
  );
}
