import { useEffect, useState } from "react";
import { Ticket } from "lucide-react";
import { catalog } from "./events";
import { useEventPrice } from "./pricing";
import { dec11Selection } from "./section107b";
import type { Seat } from "./tickets";

// The same local artwork is already loaded on Upcoming.
export const ticketArt = { backgroundImage: "url(" + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp)" };
const fields = ["Section", "Row", "Seat"] as const;

// --- Demo rotating barcode (visual only, not validated) -------------------
// The pass keeps SAMPLE and "Not valid for entry", so the code is a mockup
// element. Production would sign server-side and validate single-use at /scan.
const code39: Record<string, string> = {
  "0": "101001101101", "1": "110100101011", "2": "101100101011",
  "3": "110110010101", "4": "101001101011", "5": "110100110101",
  "6": "101100110101", "7": "101001011011", "8": "110100101101",
  "9": "101100101101", A: "110101001011", B: "101101001011",
  C: "110110100101", D: "101011001011", E: "110101100101",
  F: "101101100101", G: "101010011011", H: "110101001101",
  I: "101101001101", J: "101011001101", K: "110101010011",
  L: "101101010011", M: "110110101001", N: "101011010011",
  O: "110101101001", P: "101101101001", Q: "101010110011",
  R: "110101011001", S: "101101011001", T: "101011011001",
  U: "110010101011", V: "100110101011", W: "110011010101",
  X: "100101101011", Y: "110010110101", Z: "100110110101",
  "-": "100101011011", ".": "110010101101", " ": "100110101101",
  $: "100100100101", "/": "100100101001", "+": "100101001001",
  "%": "101001001001", "*": "100101101101",
};

const code39Safe = (value: string) =>
  value.toUpperCase().replace(/[^0-9A-Z\-. ]/g, "");

function barcodePattern(value: string) {
  const clean = code39Safe(value).slice(0, 26);
  if (!clean) return "";
  return ["*", ...clean, "*"].map((ch) => code39[ch] ?? "").join("0");
}

async function demoSign(payload: string): Promise<string> {
  try {
    if (globalThis.crypto?.subtle) {
      const enc = new TextEncoder();
      const k = await crypto.subtle.importKey(
        "raw",
        enc.encode("DEMO-ONLY-not-a-real-secret"),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const sig = await crypto.subtle.sign("HMAC", k, enc.encode(payload));
      return [...new Uint8Array(sig)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 6)
        .toUpperCase();
    }
  } catch {
    /* insecure origin — fall through to the demo hash */
  }
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(6, "0").toUpperCase();
}

const ROTATE_MS = 15000;

function seatCode(seat: Seat) {
  const raw = seat.admission === "ga"
    ? seat.gaId
    : `${seat.Section}-${seat.Row}-${seat.Seat}`;
  return code39Safe(raw).slice(0, 12) || "SEAT";
}

function useRotatingCode(seat: Seat) {
  const [state, setState] = useState({ code: "", cycle: 0 });
  const base = seatCode(seat);
  useEffect(() => {
    let alive = true;
    let nonce = 0;
    async function refresh() {
      nonce += 1;
      const ts = Math.floor(Date.now() / 1000) % 4096;
      const payload =
        "MT" + base +
        nonce.toString(16).padStart(2, "0").toUpperCase() +
        ts.toString(16).padStart(3, "0").toUpperCase();
      const sig = await demoSign(payload);
      if (alive) setState((s) => ({ code: payload + sig, cycle: s.cycle + 1 }));
    }
    refresh();
    const id = setInterval(refresh, ROTATE_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [base]);
  return state;
}

function Barcode({ value }: { value: string }) {
  const pattern = barcodePattern(value);
  if (!pattern) return null;
  const unit = 2;
  const height = 60;
  const quiet = 8 * unit;
  const bars: { start: number; width: number }[] = [];
  let module = 0;
  for (let i = 0; i < pattern.length; ) {
    if (pattern[i] === "1") {
      let run = 1;
      while (pattern[i + run] === "1") run += 1;
      bars.push({ start: module, width: run });
      module += run;
      i += run;
    } else {
      module += 1;
      i += 1;
    }
  }
  return (
    <svg
      className="barcode"
      viewBox={`0 0 ${module * unit + quiet * 2} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      {bars.map((bar) => (
        <rect
          key={bar.start}
          x={quiet + bar.start * unit}
          y={0}
          width={bar.width * unit}
          height={height}
          fill="#101820"
        />
      ))}
    </svg>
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
}: {
  seat: Seat;
  price: string;
  position: string;
}) {
  const pricing = useEventPrice(catalog[0]);
  const { code, cycle } = useRotatingCode(seat);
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
          <div className="barcodeStage" key={cycle}>
            <Barcode value={code} />
            <span className="barcodeSweep" aria-hidden="true" />
          </div>
          <div className="barcodeProgress" key={"p" + cycle} aria-hidden="true">
            <i />
          </div>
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
