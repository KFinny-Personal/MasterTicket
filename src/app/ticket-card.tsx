import { Ticket } from "lucide-react";
import { catalog } from "./events";
import type { Seat } from "./tickets";

// The same local artwork is already loaded on Upcoming.
export const ticketArt = { backgroundImage: "url(" + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp)" };
const fields = ["Section", "Row", "Seat"] as const;

export function TicketCard({
  seat,
  price,
  position,
}: {
  seat: Seat;
  price: string;
  position: string;
}) {
  return (
    <div className="ticketCard">
      <div className="ticketBrand">masterticket</div>
      <div className="ticketPosition">
        <Ticket size={15} aria-hidden="true" />
        {position}
      </div>
      <div className="ticketArtwork">
        <div className="sampleGraphic">
          <strong>SAMPLE</strong>
          <span>Not valid for entry</span>
        </div>
        <div className="picture" style={ticketArt} />
      </div>
      <div className="passInfo">
        <h2>{price ? "Standard Adult" : "Selected seat"}</h2>
        <p>{price || "Price unknown"}</p>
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
        <div className="ticketVenue">{catalog[0].venue}</div>
      </div>
    </div>
  );
}
