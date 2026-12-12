"""Exercise the Upcoming order with touch, browser history and a local Pages build."""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from ticket_navigation import close_order, open_order

base = os.getenv("URL", "http://127.0.0.1:43574/Ticketmaster/")
out = Path(os.getenv("EVIDENCE", "test-results/event-details"))
out.mkdir(parents=True, exist_ok=True)
engine = os.getenv("ENGINE", "webkit")


def standalone_css(route):
    response = route.fetch()
    css = re.sub(r"\(display-mode:\s*standalone\)", "(min-width:1px)", response.text())
    css = re.sub(r"env\(safe-area-inset-top[^)]*\)", "59px", css)
    css = re.sub(r"env\(safe-area-inset-bottom[^)]*\)", "34px", css)
    route.fulfill(response=response, body=css)


def run(browser, width, height, installed, motion):
    size = dict(width=width, height=height)
    page = browser.new_page(viewport=size, screen=size, is_mobile=True, has_touch=True,
                            device_scale_factor=3, reduced_motion=motion)
    case = f"{engine}-{width}x{height}-{'standalone' if installed else 'browser'}"
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400
            and urlsplit(r.url).netloc == urlsplit(base).netloc else None)
    page.on("request", lambda r: errors.append(r.method) if r.method not in ("GET", "HEAD", "OPTIONS") else None)
    if installed:
        page.add_init_script("Object.defineProperty(navigator, 'standalone', {value:true})")
        page.route("**/*.css", standalone_css)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).tap()

    def shot(name):
        page.screenshot(path=out / f"{case}-{name}.png", scale="css", animations="disabled")

    def settle(selector):
        page.locator(selector).evaluate("""e => Promise.all(e.getAnimations()
            .map(a => a.finished.catch(() => {})))""")

    def check_ticket(index, seat):
        card = page.locator(".ticketSlide:not([inert])")
        expect(page.locator(".viewerPosition")).to_have_text(f"{index} of 6")
        expect(card.locator(".passInfo h2")).to_have_text("Standard Adult")
        expect(card.locator(".seatInfo strong")).to_have_text(["107B", "6", seat])
        expect(card.locator(".sampleGraphic")).to_contain_text("Screenshots won't get you in")
        expect(card.locator(".ticketVenue")).to_have_text("All Public Gates")
        caption = card.get_by_role("button", name="Refresh preview graphic")
        graphic = card.get_by_role("img", name="Decorative ticket graphic")
        assert caption.bounding_box()["y"] < graphic.bounding_box()["y"]
        original = graphic.locator("path").get_attribute("d")
        caption.tap()
        assert graphic.locator("path").get_attribute("d") != original

    details = page.locator(".eventDetails")
    scroll = page.locator(".detailScroll")
    cards = page.locator(".orderTicket")
    try:
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_selector(".ready .feature")
        tap("My Tickets")
        listing = page.get_by_role("region", name="Enjoy Your Event")
        expect(listing).to_be_visible()
        expect(listing.locator("h3")).to_contain_text("JOHN SUMMIT")
        expect(listing.get_by_role("button", name="Add event to calendar")).to_be_visible()
        expect(page.get_by_role("button", name="Upcoming (1)")).to_have_attribute("aria-pressed", "true")
        expect(page.locator("nav")).to_be_visible()
        shot("upcoming")
        open_order(page)
        page.evaluate("document.fonts.ready")
        shot("details")
        expect(page.get_by_role("navigation")).to_be_hidden()
        expect(details.locator(".viewTickets")).to_be_in_viewport()
        expect(cards).to_have_count(6)
        expect(details.locator(".detailLocation b")).to_contain_text("6")
        expect(details.locator(".orderHeading p")).to_contain_text("6 Tickets")
        assert scroll.evaluate("e=>e.clientWidth===e.scrollWidth && e.scrollHeight>e.clientHeight")
        assert details.evaluate("""e=>[...e.querySelectorAll('h1,button,.orderFields b')].every(
            b=>!b.clientWidth || b.scrollWidth <= b.clientWidth + 1)""")
        dock = details.locator(".ticketTools").bounding_box()
        assert dock["y"] + dock["height"] <= height
        for width_target in [details, scroll]:
            assert width_target.bounding_box()["width"] == width
        tap("View Tickets")
        settle(".pass")
        for i, seat in enumerate(map(str, range(9, 15)), 1):
            if i > 1:
                tap("Next ticket")
            check_ticket(i, seat)
        tap("Ticket Info")
        page.go_back()
        expect(page.locator("dialog[open]")).to_have_count(0)
        check_ticket(6, "14")
        tap("Back to Event Details")
        expect(page.locator(".pass")).to_have_count(0)
        expect(details).to_be_visible()
        tap("Help")
        expect(page.get_by_role("dialog", name="Need Help?")).to_be_visible()
        tap("Close")
        page.get_by_role("tab", name="Extras").tap()
        expect(page.get_by_role("tabpanel")).to_contain_text("No extras")
        page.get_by_role("tab", name="Tickets").tap()
        for label in ["Upgrade", "Transfer", "Sell"]:
            tap(label)
            expect(page.locator(".actionSeats button")).to_have_count(6)
            page.locator(".actionSeats button").last.tap()
            page.locator(".actionPrimary").tap()
            expect(page.locator(".actionReview")).to_be_visible()
            tap("Done")
            expect(page.locator(".actionSheet")).to_have_count(0)

        for i, seat in enumerate(map(str, range(9, 15))):
            expect(cards.nth(i).locator("b")).to_have_text(["107B", "6", seat])
            cards.nth(i).tap()
            settle(".pass")
            before = scroll.evaluate("e=>e.scrollTop")
            check_ticket(i + 1, seat)
            page.go_back()
            expect(page.locator(".pass")).to_have_count(0)
            assert abs(scroll.evaluate("e=>e.scrollTop") - before) < 2
        page.go_forward()
        check_ticket(6, "14")
        tap("Back to Event Details")
        expect(page.locator(".pass")).to_have_count(0)
        scroll.press("End")
        page.wait_for_function("""() => {
            const e=document.querySelector('.detailScroll');
            return e.scrollHeight-e.scrollTop-e.clientHeight < 2;
        }""")
        shot("venue")
        assert abs(details.locator(".ticketTools").bounding_box()["y"] - dock["y"]) < 1
        link = details.locator(".moreOptions a")
        assert link.get_attribute("href").startswith("https://maps.apple.com/?q=Los%20Angeles")
        last = details.locator(".moreOptions button").bounding_box()
        assert last["y"] + last["height"] < dock["y"]
        tap("View seat map")
        expect(page.locator(".seatRail button")).to_have_count(6)
        tap("Close seat map")
        expect(page.locator(".seatMap")).to_have_count(0)
        scroll.press("Home")
        page.wait_for_function("document.querySelector('.detailScroll').scrollTop < 1")
        tap("Order options")
        tap("Edit seats or switch rows")
        tap("Row 12, seats 9–14")
        expect(cards.last.locator("b")).to_have_text(["107B", "12", "14"])
        tap("Undo row switch")
        expect(cards.last.locator("b")).to_have_text(["107B", "6", "14"])
        tap("Edit seats or switch rows")
        page.get_by_label("Ticket 4 Seat", exact=True).fill("8")
        tap("Save changes")
        expect(cards.nth(3).locator("b")).to_have_text(["107B", "6", "8"])
        close_order(page)
        tap("Past (3)")
        expect(details).to_have_count(0)
        expect(page.locator(".pastCard")).to_have_count(3)
        expect(page.locator("nav")).to_be_visible()
        tap("Upcoming (1)")
        open_order(page)
        expect(cards.nth(3).locator("b")).to_have_text(["107B", "6", "8"])
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector(".ready")
        tap("My Tickets")
        open_order(page)
        expect(cards.nth(3).locator("b")).to_have_text(["107B", "6", "8"])
        tap("View seat map")
        page.locator(".seatRail button").first.tap()
        page.locator(".useSeats").tap()
        expect(cards).to_have_count(5)
        expect(details.locator(".detailLocation b")).to_contain_text("5")
        expect(details.locator(".orderHeading p")).to_have_text("5 Tickets")
        close_order(page)
        tap("Past (3)")
        tap("Upcoming (1)")
        open_order(page)
        expect(cards).to_have_count(5)
        close_order(page)
        tap("Home")
        tap("My Tickets")
        open_order(page)
        expect(cards).to_have_count(5)
        assert not errors, errors
        print("PASS", case, motion, flush=True)
    except Exception:
        shot("failure")
        raise
    finally:
        page.close()


with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    for config in [(430, 932, True, "no-preference"), (430, 873, False, "reduce"),
                   (375, 667, False, "reduce"), (320, 568, False, "reduce")]:
        run(browser, *config)
    browser.close()
