import { catalog } from "./events";
import "./artist-pass.css";

export const artistAccess = "Backstage · Artist Lounge";

export function ArtistPass({ position }: { position: string }) {
  const show = catalog[0];
  return (
    <article className="ticketCard artistPass" aria-label="Artist Pass · All Access · Design preview">
      <header className="artistMast"><strong>Artist Pass</strong><span>{position} · Design preview</span></header>
      <div className="artistPortrait" style={{ backgroundImage: `url("${process.env.NEXT_PUBLIC_BASE_PATH || ""}/photos/summit.webp")` }}>
        <div className="artistTitle">
          <p>{show.name}</p>
          <h2 className="goldFoil">All Access</h2>
        </div>
      </div>
      <footer className="artistFoot">
        <strong><span className="goldFoil">{artistAccess}</span></strong>
        <span>{show.venue}</span>
        <span>{show.date} · {show.time}</span>
      </footer>
    </article>
  );
}
