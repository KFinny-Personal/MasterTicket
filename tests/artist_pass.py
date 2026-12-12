"""Verify the backstage preset, gold finish and independent ticket state."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ticket_navigation import close_order, open_order

url = os.environ.get("URL", "http://127.0.0.1:43842/Ticketmaster/")
engine = os.environ.get("ENGINE", "webkit")
with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    for width, height, motion in [(430, 932, "no-preference"), (320, 568, "reduce")]:
        page = browser.new_page(viewport={"width": width, "height": height},
                                device_scale_factor=3, is_mobile=True, has_touch=True,
                                reduced_motion=motion)
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        def tap(name):
            page.get_by_role("button", name=name, exact=True).first.tap()

        def editor():
            tap("Account")
            tap("Edit Details")

        def choose_artist():
            editor()
            page.locator(".artistPreset").tap()
            expect(page.locator(".artistOrder")).to_have_count(5)
            expect(page.locator(".eventDetails")).not_to_contain_text("Design preview")
            expect(page.locator(".artistOrder > strong > span")).to_have_text([f"Pass {i}" for i in range(1,6)])

        page.goto(url, wait_until="domcontentloaded")
        page.locator(".ready").first.wait_for()
        choose_artist()
        tap("Undo")
        open_order(page)
        expect(page.locator(".orderTicket")).to_have_count(6)
        close_order(page)
        choose_artist()
        page.reload(wait_until="domcontentloaded")
        page.locator(".ready").first.wait_for()
        tap("My Tickets")
        expect(page.locator(".orderHeading p")).to_have_text("5 Tickets")
        tap("Seat map")
        expect(page.locator(".gaMapInfo")).to_contain_text("Artist Pass")
        tap("Close seat map")
        tap("Open ticket 1")
        card = page.locator(".ticketSlide:not([inert]) .artistPass")
        page.locator(".pass").evaluate("e=>Promise.all(e.getAnimations().map(a=>a.finished))")
        expect(card).to_contain_text("Backstage · Artist Lounge")
        expect(card.locator(".artistMast span")).to_have_text("Pass 1 of 5")
        expect(card).not_to_contain_text("Design preview")
        expect(card).to_have_attribute("aria-label","Artist Pass · All Access")
        foil = card.get_by_role("heading", name="All Access")
        expect(foil).to_be_visible()
        style = foil.evaluate("""e => {
            const s=getComputedStyle(e);
            return [s.animationName,s.backgroundImage,s.backgroundClip];
        }""")
        assert style[0] == ("artistReflection" if motion == "no-preference" else "none"), style
        assert "linear-gradient" in style[1] and style[2] == "text", style
        assert card.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        if os.getenv("EVIDENCE"):
            page.screenshot(path=Path(os.environ["EVIDENCE"]) / f"artist-{engine}-{width}.png", scale="css")
        tap("Apple Wallet preview")
        expect(page.locator(".artistWallet")).to_contain_text("All Access")
        tap("Add to wallet")
        tap("Close wallet preview")
        # Exercise the actual carousel gesture with trusted mobile touch input.
        client = page.context.new_cdp_session(page) if engine == "chromium" else None
        for index in range(2, 6):
            if client:
                box = card.bounding_box()
                x, y = box["x"] + box["width"] * .75, box["y"] + 120
                for kind, step in [("touchStart", 0), ("touchMove", 1), ("touchMove", 2), ("touchMove", 3), ("touchEnd", 3)]:
                    points = [] if kind == "touchEnd" else [{"x": x - step * box["width"] / 7, "y": y}]
                    client.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
            else:
                tap("Next ticket")
            expect(card.locator(".artistMast span")).to_have_text(f"Pass {index} of 5")
            expect(card).not_to_contain_text("Design preview")
            page.locator(".ticketTrack").evaluate("el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})))")
        tap("Apple Wallet preview")
        expect(page.get_by_role("button", name="Add to wallet", exact=True)).to_be_visible()
        tap("Close wallet preview")
        tap("Back to Upcoming")
        editor()
        tap("Use 5 FLGA10 General Admission tickets")
        open_order(page)
        expect(page.locator(".gaOrderTicket")).to_have_count(5)
        # Existing users with the original one-pass preset get the swipeable set.
        page.evaluate("""localStorage.setItem('masterticket.preview.107b.v4',
            JSON.stringify([{admission:'artist',Section:'Backstage',Row:'',Seat:''}]))""")
        page.reload(wait_until="domcontentloaded")
        page.locator(".ready").first.wait_for()
        tap("My Tickets")
        expect(page.locator(".artistOrder")).to_have_count(5)
        assert not errors, errors
        page.close()
        print(f"PASS {engine} {width} {motion}", flush=True)
    browser.close()
