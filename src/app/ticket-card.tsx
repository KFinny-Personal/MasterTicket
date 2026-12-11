import { Ticket } from "lucide-react";
import { catalog } from "./events";
import { useEventPrice } from "./pricing";
import { dec11Selection } from "./section107b";
import type { Seat } from "./tickets";

// The same local artwork is already loaded on Upcoming.
export const ticketArt = { backgroundImage: "url(" + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp)" };
const fields = ["Section", "Row", "Seat"] as const;

export function isStandardAdult(seat: Seat, capturedPrice: string) {
  const number = Number(seat.Seat);
  return !seat.admission && (Boolean(capturedPrice) || (
    seat.Section === "107B" && seat.Row === String(dec11Selection.row) &&
    Number.isInteger(number) && number >= dec11Selection.from && number <= dec11Selection.to
  ));
}

export function GeneralAdmissionFields({ section }: { section: string }) {
  return (
    <span className="admissionFields">
      <span>Section<strong>{section}</strong></span>
      <b>General Admission</b>
    </span>
  );
}

export function TicketCard({
  seat,
  price,
  position,
}: {
  seat: Seat;
  price: string;
  position: string;
}) {
  const pricing = useEventPrice(catalog[0]);
  const isGA = seat.admission === "ga";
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
        {isGA ? (
          <>
            <h2>Artist Presale</h2>
            <GeneralAdmissionFields section={seat.Section} />
          </>
        ) : (
          <>
            <h2>{isStandardAdult(seat, price) ? "Standard Adult" : "Selected seat"}</h2>
            <p className="seatQuote">
              {price ? price + " · Dec 10 snapshot" : (pricing.ranges[0] || "No seat price listed")}
              {!price && catalog[0].url && (
                <a href={catalog[0].url} target="_blank" rel="noopener noreferrer">Check price ↗</a>
              )}
            </p>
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
          </>
        )}
        <div className="ticketVenue">{catalog[0].venue}</div>
      </div>
    </div>
  );
}
