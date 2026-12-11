"""Verify the public price feed and the distinction between seat and event prices."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("URL", "http://127.0.0.1:43574/Ticketmaster/")
feed = "https://raw.githubusercontent.com/KFinny-Personal/Ticketmaster/event-data/prices.json"
out = Path(__file__).resolve().parent.parent / "test-results"
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.webkit.launch()
    for mode in ["actual", "event", "other-date", "offline"]:
        page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                                is_mobile=True, has_touch=True, reduced_motion="reduce")
        page.set_default_timeout(20000)
        errors, attempted, received = [], [], []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("request", lambda req: attempted.append(req.url) if "app.ticketmaster.com" in req.url or "apikey=" in req.url else None)
        page.on("response", lambda res: received.append(res) if res.url == feed else None)
        if mode == "offline":
            page.route(feed, lambda route: route.abort())
        elif mode != "actual":
            date = "2026-12-11" if mode == "event" else "2026-12-12"
            data = {"updated": "2026-12-11T07:50:16Z", "records": [
                {"id": "vvG1IZ_oAM_0ZM", "date": date, "ranges": [
                    {"min": 42, "max": 98, "currency": "USD", "type": "standard"}]}]}
            page.route(feed, lambda route: route.fulfill(json=data, headers={"Access-Control-Allow-Origin": "*"}))
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_selector(".ready .feature")

        def tap(name):
            page.get_by_role("button", name=name, exact=True).first.tap()

        if mode == "actual":
            page.wait_for_load_state("networkidle")
            assert received and received[0].ok
            records = received[0].json()["records"]
            assert any(r["id"] == "vvG1IZ_oAM_0ZM" and r["date"] == "2026-12-11" for r in records)
            tap("My Tickets")
            tap("Open ticket 1")
            expect(page.locator(".ticketSlide:not([inert]) .seatQuote")).to_contain_text("$137.24 · Dec 10")
            tap("Back to Upcoming")
            page.wait_for_selector(".pass",state="detached")
        tap("Account")
        expect(page.locator(".account header h1").first).to_have_text("Kyle Finberg")
        expect(page.locator(".account header small").first).to_have_text("kylefinberg@icloud.com")
        tap("Edit Details")
        expect(page.get_by_label("Display name")).to_have_value("Kyle Finberg")
        tap("Row 3, seats 1–5")
        tap("Open ticket 1")
        active = page.locator(".ticketSlide:not([inert])")
        quote = active.locator(".seatQuote")
        assert "$137.24" not in quote.inner_text()
        assert "0A00651177664037" in quote.locator("a").get_attribute("href")
        if mode == "event":
            expect(quote).to_contain_text("Event · $42.00–$98.00")
        elif mode != "actual":
            expect(quote).to_contain_text("No seat price listed")
        if mode == "actual":
            page.wait_for_timeout(400)
            page.screenshot(path=out/"price-card.png", scale="css")
        tap("Ticket Info")
        dialog = page.locator(".ticketDetails[open]")
        assert "Not listed" in dialog.inner_text()
        if mode == "actual":
            expect(dialog).to_contain_text("PST")
            page.screenshot(path=out/"price-info.png",scale="css")
        assert not attempted and not errors
        print(mode, "passed", flush=True)
        page.close()
    browser.close()
