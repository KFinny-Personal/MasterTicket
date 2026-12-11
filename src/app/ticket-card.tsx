import { CalendarDays, MapPin } from "lucide-react";
import { catalog } from "./events";
import type { Seat } from "./tickets";

// Upcoming paints the same local artwork before the carousel opens.
export const ticketArt = { backgroundImage: "url(" + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp)" };
const show = catalog[0];
const fields = ["Section", "Row", "Seat"] as const;

export function TicketCard({
  seat,
  price,
}: {
  seat: Seat;
  price: string;
}) {
  return (
    <div className="ticketCard">
      <div className="picture" style={ticketArt}>
        <h2>{show.name}</h2>
        <p>CTRL ESCAPE TOUR</p>
      </div>
      <div className="seatInfo">
        {fields.map((field) => (
          <div key={field}>
            {field}
            <strong className={seat[field].length > 4 ? "longValue" : ""}>
              {seat[field]}
            </strong>
          </div>
        ))}
      </div>
      <div className="passInfo">
        <p>
          <CalendarDays aria-hidden="true" size={19} />
          {show.date} · {show.time}
        </p>
        <p>
          <MapPin aria-hidden="true" size={19} />
          {show.venue}
        </p>
        <div className="seatSummary">
          <span>{price ? "Standard Adult" : "Selected seat"}</span>
          <b>{price || "Price unknown"}</b>
        </div>
      </div>
      <div className="sampleGraphic">
        <strong>SAMPLE</strong>
        <span>Not valid for entry</span>
      </div>
    </div>
  );
}
