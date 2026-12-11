# Editing MasterTicket

Open the website folder in your editor. With Node 24 installed, run `npm ci` once if you just extracted the ZIP. Run `npm run dev` and open http://localhost:3000. Save a source file to refresh the local preview.

## Where to edit

- `src/app/page.tsx` contains the splash, Home, Watchlist, Account and lower tab bar.
- `src/app/globals.css` controls app sizing, safe areas, global type and navigation.
- `src/app/events.ts` holds the example event catalog.
- `src/app/event-page.tsx` and `event.css` control the venue view and price listings.
- [tickets.tsx](src/app/tickets.tsx) controls the My Tickets tabs, saved tickets, presets and Account seat editor. [tickets.css](src/app/tickets.css) styles the list, editor and viewer.
- [event-details.tsx](src/app/event-details.tsx) and [event-details.css](src/app/event-details.css) render the Upcoming order and its seat cards.
- [ticket-card.tsx](src/app/ticket-card.tsx) renders each ticket preview. [ticket-carousel.tsx](src/app/ticket-carousel.tsx) handles swiping between them.
- [ticket-actions.tsx](src/app/ticket-actions.tsx) and [ticket-actions.css](src/app/ticket-actions.css) implement the Wallet, Transfer, Sell and Upgrade previews.
- `src/app/seat-map.tsx` and `seat-map.css` control the interactive section picker, zoom, and seat selections.
- `src/app/seat-data.json` stores a static snapshot of 22 rendered sections. Each array contains row, seat number, X, Y and captured state. The December 11 crop updates Section 107B for this show. [The seat summary](docs/seat-snapshots/107B-2026-12-11-1036.csv) lists the visible markers row by row. Only the five original December 10 selections have a captured price. The site fetches only a public price feed from GitHub. Ticketmaster Discovery runs in GitHub Actions and cannot supply exact seat quotes.
- `src/app/layout.tsx` and `public/manifest.webmanifest` set the app title and icons.
- `public/photos/` and `public/fonts/` hold the images and fonts.

## Build and publish

Run `npm run build` to export the site into `out/`. Local source edits and builds do not publish to ChatGPT Sites. To update the hosted version, request publication of your edited files to the existing site. The site is public. Anyone with the URL can read profile information included in the source. Seat edits made from the Account screen stay in that browser.

The example seats are unreserved. This mockup has no payment, booking or entry capability.

## Refreshing public events

The Discovery catalog is a snapshot. In this folder on your Mac, run `npm run events:key` to set or replace the Consumer Key in a masked prompt. The key stays in the owner-only, Git-ignored `.env.local`. No Consumer Secret is needed. Avoid sharing the whole working folder.

Run `npm run events:refresh` to update `src/app/discovery.json`. The local script calls Ticketmaster and keeps only public event fields and image links. It leaves the previous snapshot intact if a request fails. The four areas and radii are defined in `scripts/refresh-events.mjs`. Rebuild and republish to update the hosted copy. The public build never contains the key. The GitHub Actions workflow uses the encrypted repository secret to refresh public price ranges independently of this local catalog update.

Only the December 11 John Summit entry opens the sample seat planner. Other event pages link out to official listings. The seat planner has no live inventory, purchases, or ticket issuance.
