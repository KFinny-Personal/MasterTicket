import { showLayer } from "./dialog-history";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp, ArrowUpCircle, ArrowUpRight, Check, CircleDollarSign, RefreshCw, Send, WalletCards, X,
} from "lucide-react";
import { catalog } from "./events";
import { ticketArt } from "./ticket-card";
import type { Seat } from "./tickets";
import "./ticket-actions.css";

const show = catalog[0];
const actions = { Upgrade: ArrowUpCircle, Sell: CircleDollarSign, Transfer: Send };
const detailActions = { Upgrade: ArrowUp, Transfer: ArrowUpRight, Sell: RefreshCw };
type Action = keyof typeof actions;

function PreviewSheet({
  title, closeLabel, onClose, children,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    return showLayer(ref.current!);
  }, []);
  return (
    <dialog
      className="actionSheet"
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button aria-label={closeLabel} onClick={() => ref.current?.close()}>
            <X size={21} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function WalletPreview({
  seat, added, toggle, onClose,
}: {
  seat: Seat;
  added: boolean;
  toggle: () => void;
  onClose: () => void;
}) {
  return (
    <PreviewSheet title="Apple Wallet preview" closeLabel="Close wallet preview" onClose={onClose}>
      <div className={seat.admission === "artist" ? "walletSample artistWallet" : "walletSample"}>
        <div className="walletBand">
          <span>{seat.admission === "artist" ? "Artist Pass · Design preview" : "ticketmaster"}</span>
        </div>
        <div className="walletPhoto picture" style={ticketArt}>
          <h3>{show.name}</h3>
          <span>{show.date} · {show.time}</span>
        </div>
        <div className="walletVenue">{show.venue}</div>
        {seat.admission === "ga" && <div className="walletPresale">Artist Presale</div>}
        <dl className={seat.admission ? "walletAdmission" : undefined}>
          {seat.admission === "artist" ? (
            <><div><dt>Access</dt><dd className="goldFoil">All Access</dd></div><div><dt>Areas</dt><dd>Backstage · Artist Lounge</dd></div></>
          ) : seat.admission === "ga" ? (
            <>
              <div><dt>Section</dt><dd>{seat.Section}</dd></div>
              <div><dt>Admission</dt><dd>General Admission</dd></div>
            </>
          ) : (["Section", "Row", "Seat"] as const).map((field) => (
            <div key={field}><dt>{field}</dt><dd className={seat[field].length > 4 ? "long" : ""}>{seat[field]}</dd></div>
          ))}
        </dl>
      </div>
      <p role="status" className="actionNote">
        {added && "Added to the wallet preview. "}
        Leaving My Tickets clears this preview.
      </p>
      <button className="actionPrimary" onClick={toggle}>
        {added ? <Check size={19} aria-hidden="true" /> : <WalletCards size={20} aria-hidden="true" />}
        {added ? "Remove from wallet" : "Add to wallet"}
      </button>
    </PreviewSheet>
  );
}

export function TicketActions({ seats, viewing, floating = false }: {
  seats: Seat[];
  viewing: boolean;
  floating?: boolean;
}) {
  const icons = floating ? detailActions : actions;
  const [action, setAction] = useState<Action | null>(null);
  return (
    <>
      <div className="ticketTools" role="group" aria-label="Manage tickets" inert={viewing} aria-hidden={viewing}>
        {(Object.keys(icons) as Action[]).map((label) => {
          const Icon = icons[label];
          return (
            <button key={label} aria-haspopup="dialog" onClick={() => setAction(label)}>
              <Icon size={19} aria-hidden="true" />{label}
            </button>
          );
        })}
      </div>
      {action && <ManagePreview action={action} seats={seats} onClose={() => setAction(null)} />}
    </>
  );
}

function ManagePreview({ action, seats, onClose }: {
  action: Action;
  seats: Seat[];
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [option, setOption] = useState(action === "Transfer" ? "Guest 1" : "Club level");
  const [price, setPrice] = useState("125");
  const [review, setReview] = useState(false);
  const valid = selected.length > 0 && (action !== "Sell" ||
    (/^\d{1,5}(?:\.\d{1,2})?$/.test(price) && Number(price) > 0));
  const count = selected.length;
  const amount = (Number(price) * count).toLocaleString("en-US", {
    style: "currency", currency: "USD",
  });
  const description = {
    Upgrade: "Try a different seating area. Your saved seats won’t change.",
    Transfer: "Choose a recipient.",
    Sell: "Set an asking price.",
  }[action];
  return (
    <PreviewSheet title={action + " preview"} closeLabel="Close preview" onClose={onClose}>
      <div className="actionEvent">
        <span className="picture" style={ticketArt} />
        <div><h3>{show.name}</h3><p>{show.date} · {show.time}</p></div>
      </div>
      <p className="actionNote">{description}</p>
      <div className="actionSeats" role="group" aria-label="Select tickets">
        {seats.map((seat, i) => {
          const checked = selected.includes(i);
          if (review && !checked) return null;
          const unassigned = Boolean(seat.admission);
          const admissionLabel = seat.admission === "artist" ? "Artist Pass · All Access" : "General Admission · Artist Presale";
          const label = unassigned ? `Ticket ${i + 1} · ${seat.Section}` : `Sec ${seat.Section} · Row ${seat.Row} · Seat ${seat.Seat}`;
          const description = unassigned ? (
            <span className="actionAdmission">
              <b>{label}</b>
              <small>{admissionLabel}</small>
            </span>
          ) : label;
          return review ? (
            <div key={i}><Check size={18} aria-hidden="true" />{description}</div>
          ) : (
            <button
              key={i}
              aria-pressed={checked}
              aria-label={unassigned ? `${label}, ${admissionLabel.replace(" · ", ", ")}` : `Ticket ${i + 1}, ${label}`}
              onClick={() => setSelected(checked ? selected.filter((id) => id !== i) : [...selected, i])}
            >
              <span>{checked && <Check size={15} aria-hidden="true" />}</span>{description}
            </button>
          );
        })}
      </div>
      {review ? (
        <>
          <p role="status" className="actionReview">
            {action === "Sell" ? `${count} × $${Number(price).toFixed(2)} = ${amount} total`
              : action === "Transfer" ? `To ${option}` : `New area · ${option}`}
          </p>
          <form method="dialog" className="actionChoices">
            <button type="button" onClick={() => setReview(false)}>Edit</button>
            <button className="actionPrimary">Done</button>
          </form>
        </>
      ) : (
        <>
          {action === "Sell" ? (
            <label className="actionField">Price per ticket ($)
              <input inputMode="decimal" maxLength={8} value={price}
                onChange={(event) => setPrice(event.target.value)}
                aria-invalid={price !== "" && !valid && count > 0} />
            </label>
          ) : (
            <label className="actionField">{action === "Transfer" ? "Recipient" : "New area"}
              <select value={option} onChange={(event) => setOption(event.target.value)}>
                {(action === "Transfer" ? ["Guest 1", "Guest 2"] : ["Club level", "Floor"]).map(
                  (item) => <option key={item} value={item}>{item}</option>,
                )}
              </select>
            </label>
          )}
          <button className="actionPrimary" disabled={!valid} onClick={() => setReview(true)}>
            Review {action.toLowerCase()}{count > 0 && ` (${count})`}
          </button>
        </>
      )}
    </PreviewSheet>
  );
}
