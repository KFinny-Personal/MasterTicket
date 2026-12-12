# MasterTicket

An independent, mobile-first event browsing prototype originally designed as Finny. It includes event search, Watchlist, a zoomable seating chart, six editable assigned-seat previews and a swipeable carousel. All passes are marked as samples. Seat choices stay in browser storage. The project cannot issue tickets or reserve seats.

Open **My Tickets → Upcoming** and tap **View Tickets** on the John Summit poster to see the order. Tap **View Tickets** again to open the carousel, or choose an individual seat card. Back returns to the order and then the event list. The gold All Access preset opens its five-pass order directly. Tap the order menu to edit seats, switch rows or undo a switch. Under More Options, the area sketch links to Apple Maps and View seat map opens the interactive seating chart. Upgrade, Transfer and Sell open local previews. Choose a seat, then swipe between tickets or tap the edge of a neighboring card. Desktop users can also use the arrow buttons or arrow keys. On iPhone, **View in Wallet** opens the Wallet app. On other devices and for the gold All Access preset, the Wallet preview adds a sample to a temporary demo wallet that clears when you leave My Tickets or reload. These previews never create real passes, send tickets, list seats for sale or change your saved selections.

In **Account → Edit Details**, choose **5 FLGA10 General Admission tickets** to preview five unassigned tickets with the Artist Presale badge. The preset returns you to Upcoming and stays on this device after a reload. Undo restores the previous selection. The assigned-seat preset starts with Section 107B, Row 6, seats 9–14. The backup buttons switch the order to a block of six adjacent seats from the Dec 11 map snapshot.

## Local preview

Use Node 24 and npm. Run the following commands and open [localhost:3000](http://localhost:3000).

```sh
npm ci
npm run dev
```

Run `npm run typecheck` and `npm run build` to check the app and generate a static export in `out/`. The included public event snapshot works offline apart from external images and links. Section 107B uses the December 11, 2026 morning screenshot. Other sections use the December 10 snapshot. Availability and prices can change.

## Project files

- [Editing guide](EDITING.md) covers components, data and configuration.
- [Application source](src/app) includes the Next.js screens, seat map, preview carousel and styles.
- [Public assets](public) contains icons, photos, fonts and the web app manifest.
- [Design references](docs/screens) show the earlier Finny prototype. [Seat data](docs/seat-snapshots) contains captured reference tables.
- [Browser checks](tests) cover seat switching, map interactions and the event flow. With the local app running, install Python Playwright, Pillow, and the Playwright WebKit and Chromium browsers, then run each Python script from the project root.

## Configuration

The browser does not need an API key. The local catalog updater and GitHub Actions use separate copies of the Discovery key. Use `npm run events:key` to set it privately and `npm run events:refresh` to update the snapshot. Keep keys out of source files, client environment variables and static exports. GitHub Actions secrets are separate from local settings.

The web app is a standalone frontend. The separate Hi.Events installation and Docker are not runtime dependencies. The original template license is preserved. Third-party names, images and fonts remain subject to their respective rights.

## Event pricing

[Refresh event prices](https://github.com/KFinny-Personal/Ticketmaster/actions/workflows/event-prices.yml) runs daily at 14:17 UTC or manually on main. It uses the repository secret `TICKETMASTER_API_KEY` only for the Discovery request step. The workflow writes public event IDs, dates, price ranges and a check time to `prices.json` on the separate `event-data` branch. No static rebuild is needed to display new ranges.

The app matches the event ID and date before showing a range. An empty range means that no price was supplied. The saved $137.24 per seat applies only to the December 10 snapshot for Section 107B, Row 2, seats 1–5 at the December 11 show. Other seats link to the official price check. A range is never used to calculate a seat price or total. If the network is unavailable, the bundled catalog and saved map still work.

## GitHub Pages preview

[Open the interactive sample](https://kfinny-personal.github.io/Ticketmaster/). Each push to `main` runs `npm run build:pages`. After the build succeeds, GitHub Actions publishes the static export to GitHub Pages. [View deployment runs](https://github.com/KFinny-Personal/Ticketmaster/actions/workflows/deploy-pages.yml).

Run `npm run build:pages` to build the preview with the repository path prefix. To check that exact export, serve the contents of `out/` under `/Ticketmaster/`. For ordinary local development use `npm run dev` at the root URL. The Pages build uses the checked-in event snapshot and requires no API credentials.
