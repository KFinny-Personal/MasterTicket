# MasterTicket

An independent, mobile-first event browsing prototype originally designed as Finny. It includes event search, Watchlist, a zoomable seating chart, five editable seat previews and a swipeable carousel. All passes are marked as samples. Seat choices stay in browser storage. The project cannot issue tickets or reserve seats.

## Local preview

Use Node 24 and npm. Run the following commands and open [localhost:3000](http://localhost:3000).

```sh
npm ci
npm run dev
```

Run `npm run typecheck` and `npm run build` to check the app and generate a static export in `out/`. The included public event snapshot works offline apart from external images and links. The interactive map uses a December 10, 2026 snapshot. Availability and prices can change.

## Project files

- [Editing guide](EDITING.md) covers components, data and configuration.
- [Application source](src/app) includes the Next.js screens, seat map, preview carousel and styles.
- [Public assets](public) contains icons, photos, fonts and the web app manifest.
- [Design references](docs/screens) show the earlier Finny prototype. [Seat data](docs/seat-snapshots) contains captured reference tables.
- [Browser checks](tests) cover seat switching, map interactions and the event flow. With the local app running, install Python Playwright and its WebKit and Chromium browsers, then run each Python script from the project root.

## Configuration

The browser does not need an API key. Only the local Discovery refresh tool requires one. Use `npm run events:key` to set it privately and `npm run events:refresh` to update the snapshot. Keep keys out of source files, client environment variables and static exports. GitHub Actions secrets are separate from local settings.

The web app is a standalone frontend. The separate Hi.Events installation and Docker are not runtime dependencies. The original template license is preserved. Third-party names, images and fonts remain subject to their respective rights.

## GitHub Pages preview

[Open the interactive sample](https://kfinny-personal.github.io/MasterTicket/). This branch contains the source for the sample carousel. The public Pages site serves a separate static export from the `gh-pages` branch. It has no runtime secrets or backend.

Run `npm run build:pages` to build the preview with the repository path prefix. To check that exact export, serve the contents of `out/` under `/MasterTicket/`. For ordinary local development use `npm run dev` at the root URL. The Pages build uses the checked-in event snapshot and requires no API credentials.
