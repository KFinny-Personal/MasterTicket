"""Check price feed isolation, freshness and seat vs event-wide pricing on mobile."""
import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parent.parent
base = os.getenv("URL", "http://127.0.0.1:43574/Ticketmaster/")
engine = os.getenv("ENGINE", "webkit")
feed = "https://raw.githubusercontent.com/KFinny-Personal/Ticketmaster/event-data/prices.json"
out = Path(os.getenv("TEST_RESULTS", str(root / "test-results")))
out.mkdir(parents=True, exist_ok=True)
snapshot = json.loads((root / "src/app/discovery.json").read_text())
catalog_time = datetime.fromisoformat(snapshot["updated"].replace("Z", "+00:00"))
show = next(e for e in snapshot["events"] if e["id"] == snapshot["pinned"])
quote = {"id": show["id"], "date": show["localDate"]}
prices = {"min": 42, "max": 98, "currency": "USD", "type": "standard"}
good = dict(quote, ranges=[prices])
cors = {"Access-Control-Allow-Origin": "*"}
label = "Event · $42.00–$98.00"


def iso(stamp):
    return stamp.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def fixture(page, mode):
    if mode == "actual":
        return
    if mode == "offline":
        page.route(feed, lambda route: route.abort())
        return
    if mode == "bad-json":
        page.route(feed, lambda route: route.fulfill(body="{", content_type="application/json", headers=cors))
        return
    if mode == "http-error":
        page.route(feed, lambda route: route.fulfill(status=503, headers=cors))
        return

    # Separate the age limit from the catalog cutoff, regardless of the test date.
    now = catalog_time + timedelta(hours=2 if mode == "older-catalog" else 96)
    page.clock.set_fixed_time(now)
    updated = iso(now - timedelta(minutes=10))
    records = [good]
    if mode == "other-date":
        records = [dict(good, date="2026-12-12"), dict(good, id="different-event")]
    elif mode == "malformed":
        records = [dict(quote, ranges=[dict(prices, type=9)])]
    elif mode == "neighbors":
        records = [None, [], {}, dict(quote, ranges="wrong"), dict(quote, ranges=[False]),
                   dict(quote, ranges=[
                       None, dict(prices, type=9), dict(prices, type="unknown"),
                       dict(prices, min="42"), dict(prices, min=-1), dict(prices, min=99),
                       dict(prices, max=1e100), dict(prices, currency="ZZZ"),
                       dict(prices, currency="CAD"), prices, prices,
                       dict(prices, type="resale", min=109, max=109),
                   ])]
    elif mode == "older-catalog":
        updated = iso(catalog_time - timedelta(seconds=1))
    elif mode == "stale":
        updated = iso(now - timedelta(hours=49))
    elif mode == "future":
        updated = iso(now + timedelta(minutes=1))
    elif mode == "bad-time":
        updated = [updated]
    elif mode == "bad-records":
        records = {"id": show["id"]}
    data = {"updated": updated, "records": records}
    page.route(feed, lambda route: route.fulfill(json=data, headers=cors))


with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    for mode in ["actual", "event", "other-date", "offline", "malformed", "neighbors",
                 "older-catalog", "stale", "future", "bad-time", "bad-records", "bad-json", "http-error"]:
        page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                                is_mobile=True, has_touch=True, reduced_motion="reduce")
        page.set_default_timeout(20000)
        errors, attempted, received = [], [], []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("request", lambda req: attempted.append(req.url)
                if "app.ticketmaster.com" in req.url or "apikey=" in req.url else None)
        page.on("response", lambda res: received.append(res) if res.url == feed else None)
        fixture(page, mode)
        if mode != "actual":
            # No external artwork requests are needed to test local fixtures.
            page.route("https://s1.ticketm.net/**", lambda route: route.abort())
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_selector(".ready .feature")

        def tap(name):
            page.get_by_role("button", name=name, exact=True).first.tap()

        if mode == "actual":
            page.wait_for_load_state("networkidle")
            assert received and received[0].ok
            data = received[0].json()
            assert any(r["id"] == show["id"] and r["date"] == show["localDate"] for r in data["records"])
            tap("My Tickets")
            tap("Open ticket 1")
            expect(page.locator(".ticketSlide:not([inert]) .seatQuote")).not_to_contain_text("$137.24 · Dec 10")
            tap("Back to Upcoming")
            page.wait_for_selector(".pass", state="detached")
        elif mode not in ("event", "other-date", "offline"):
            page.locator(".feature > button").first.tap()
            page.wait_for_selector(".listings .listing")
            assert received, mode
            ranges = page.locator(".listings .eventRange")
            if mode == "neighbors":
                expect(ranges).to_have_text([label, "Resale · $109.00"])
            else:
                expect(ranges).to_have_count(0)
            page.locator(".eventFacts summary").tap()
            checked = page.locator(".eventFacts p").filter(has_text="Price check")
            expect(checked).to_contain_text(re.compile(r"\b20\d\d\b"))
            assert bool(re.search(r"P[SD]T", checked.inner_text())) == (mode == "neighbors"), mode
            assert not attempted and not errors, (mode, errors)
            print(engine, mode, "passed", flush=True)
            page.close()
            continue

        tap("Account")
        expect(page.locator(".account header h1").first).to_have_text("Kyle Finberg")
        expect(page.locator(".account header small").first).to_have_text("kylefinberg@icloud.com")
        tap("Edit Details")
        expect(page.get_by_label("Display name")).to_have_value("Kyle Finberg")
        tap("Row 8, seats 9–14")
        tap("Open ticket 1")
        active = page.locator(".ticketSlide:not([inert])")
        seat_quote = active.locator(".seatQuote")
        assert "$137.24" not in seat_quote.inner_text()
        assert "0A00651177664037" in seat_quote.locator("a").get_attribute("href")
        if mode == "event":
            expect(seat_quote).to_contain_text(label)
        elif mode != "actual":
            expect(seat_quote).to_contain_text("No seat price listed")
        if mode == "actual":
            page.wait_for_timeout(400)
            page.screenshot(path=out / f"{engine}-price-card.png", scale="css")
        tap("Ticket Info")
        dialog = page.locator(".ticketDetails[open]")
        expect(dialog).to_contain_text("Not listed")
        expect(dialog).to_contain_text(re.compile(r"Price check · .*20\d\d"))
        if mode == "event":
            expect(dialog).to_contain_text(re.compile(r"P[SD]T"))
        if mode == "actual":
            page.screenshot(path=out / f"{engine}-price-info.png", scale="css")
        assert not attempted and not errors, (mode, errors)
        print(engine, mode, "passed", flush=True)
        page.close()
    browser.close()
