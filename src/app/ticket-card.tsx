import { useState } from "react";
import { ArtistPass } from "./artist-pass";
import { RotateCw } from "lucide-react";
import "./event-ticket-card.css";
import { dec11Selection } from "./section107b";
import type { Seat } from "./tickets";

// The same local artwork is already loaded on Upcoming.
export const ticketArt = { backgroundImage: "url(" + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp)" };
const fields = ["Section", "Row", "Seat"] as const;

// Decorative artwork only. The pattern contains no seat, order, or admission data.
function drawPattern(variant: number) {
  const paths = ["M0 0h9v32H0z M11 0h2v32h-2z M243 0h3v32h-3z M248 0h7v32h-7z"];
  let state = 1257 + variant;
  for (let row = 0; row < 8; row++) {
    let draw = true;
    for (let x = 16; x < 240;) {
      state = (state * 48271) % 2147483647;
      const width = Math.min(1 + state % 4, 240 - x);
      if (draw) paths.push(`M${x} ${row * 4}h${width}v4h-${width}z`);
      x += width;
      draw = !draw;
    }
  }
  return paths.join(" ");
}

const decorativePatterns = [0, 1, 2, 3].map(drawPattern);

function PreviewGraphic() {
  const [variant, setVariant] = useState(0);
  return (
    <div className="sampleGraphic">
      <button type="button" className="barcodeCaption" aria-label="Refresh preview graphic"
        onClick={() => setVariant((index) => (index + 1) % decorativePatterns.length)}>
        Screenshots won&apos;t get you in <RotateCw size={17} aria-hidden="true" />
      </button>
      <div className="barcodeStage" role="img" aria-label="Decorative ticket graphic">
        <svg className="barcode" viewBox="0 0 255 32" preserveAspectRatio="none"
          aria-hidden="true" focusable="false" shapeRendering="crispEdges">
          <path d={decorativePatterns[variant]} />
        </svg>
        <span className="barcodeSweep" aria-hidden="true" />
      </div>
    </div>
  );
}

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
}: TicketCardProps) {
  if (seat.admission === "artist") return <ArtistPass position={position} />;
  return <EventTicketCard seat={seat} price={price} position={position} />;
}

type TicketCardProps = {
  seat: Seat;
  price: string;
  position: string;
};

function EventTicketCard({ seat, price, position }: TicketCardProps) {
  const isGA = seat.admission === "ga";
  return (
    <article className="ticketCard eventTicketCard" aria-label={position}>
      <div className="ticketBrand">ticketmaster</div>
      <div className="ticketArtwork">
        <PreviewGraphic />
        <div className="picture" style={ticketArt} />
      </div>
      <div className="passInfo">
        <header className="eventTicketType">
          <h2>{isGA ? "Artist Presale" : isStandardAdult(seat, price) ? "Standard Adult" : "Selected seat"}</h2>
          <p>{isGA ? "General Admission Ticket" : "Reserved Seat Ticket"}</p>
        </header>
        {isGA ? <GeneralAdmissionFields section={seat.Section} /> : (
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
        )}
        <div className="ticketVenue">All Public Gates</div>
      </div>
    </article>
  );
}
