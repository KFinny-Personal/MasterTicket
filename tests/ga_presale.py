"""Verify the five-ticket presale preset through its public controls."""
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ticket_navigation import close_order, open_order

URL = os.getenv("URL", "http://127.0.0.1:3000/")
ENGINE = os.getenv("ENGINE", "webkit")
EVIDENCE = Path(os.getenv("EVIDENCE", "test-results/ga-presale"))
KEY = "masterticket.preview.107b.v4"


def simulate_safe_areas(route):
    response = route.fetch()
    css = re.sub(r"\(display-mode:\s*standalone\)", "(min-width:1px)", response.text())
    css = re.sub(r"env\(safe-area-inset-top[^)]*\)", "59px", css)
    css = re.sub(r"env\(safe-area-inset-bottom[^)]*\)", "34px", css)
    route.fulfill(response=response, body=css)


def exercise(browser, width, height):
    size = {"width": width, "height": height}
    page = browser.new_page(viewport=size, screen=size, device_scale_factor=3,
                            is_mobile=True, has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if width == 430:
        page.add_init_script("Object.defineProperty(navigator, 'standalone', {value: true})")
        page.route("**/*.css", simulate_safe_areas)

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    def tap(label):
        button(label).tap()

    def edit():
        tap("Account")
        tap("Edit Details")

    def stored():
        return json.loads(page.evaluate("k => localStorage.getItem(k)", KEY))

    def capture(label):
        page.evaluate("document.fonts.ready")
        page.screenshot(path=EVIDENCE / f"{ENGINE}-{width}-{label}.png",
                        scale="css", animations="disabled")

    def assert_general_admission(locator):
        for text in ("Artist Presale", "FLGA10", "General Admission"):
            expect(locator).to_contain_text(re.compile(text, re.I))
        # Generic references to seat maps or unknown pricing are permitted.
        assert not re.search(r"\$\s*[\d,.]+|\b(?:Row|Seat)\s*(?:#|:)?\s*\d+", locator.inner_text(), re.I)

    def current_ticket(position):
        slide = page.locator(".ticketSlide:not([inert])")
        expect(page.locator(".viewerPosition")).to_have_text(f"{position} of 5")
        assert_general_admission(slide)
        expect(slide.locator(".sampleGraphic")).to_contain_text("Screenshots won't get you in")

    cards = page.locator(".orderTicket")
    try:
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_selector(".ready")
        edit()
        preset = button("Use 5 FLGA10 General Admission tickets")
        expect(preset).to_have_count(1)
        preset.scroll_into_view_if_needed()
        capture("preset")
        preset.tap()

        expect(button("Upcoming (1)")).to_have_attribute("aria-pressed", "true")
        open_order(page)
        expect(cards).to_have_count(5)
        original = stored()
        assert len(original) == len({s["gaId"] for s in original}) == 5
        assert all(s["admission"] == "ga" and s["Section"] == "FLGA10" and
                   not s.get("Row") and not s.get("Seat") for s in original)
        for card in cards.all():
            assert_general_admission(card)
            assert card.evaluate("""e => [e, ...e.querySelectorAll('*')].every(
                x => !x.clientWidth || x.scrollWidth <= x.clientWidth + 1)""")
        cards.first.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        capture("order")

        # Revisit each card directly, which also exercises Back to the same order.
        for i in range(5):
            cards.nth(i).tap()
            current_ticket(i + 1)
            if i == 0:
                fields = page.locator(".ticketSlide:not([inert]) .admissionFields")
                fields.scroll_into_view_if_needed()
                assert fields.evaluate("""e => {
                    const r = e.getBoundingClientRect();
                    const pane = e.closest('.passBody').getBoundingClientRect();
                    return r.top >= pane.top - 1 && r.bottom <= pane.bottom + 1
                        && r.left >= 0 && r.right <= innerWidth + 1;
                }""")
                capture("viewer")
                tap("Ticket Info")
                info = page.get_by_role("dialog")
                expect(info).to_contain_text(re.compile("general admission", re.I))
                expect(info).to_contain_text("FLGA10")
                assert not re.search(r"\b(row|seat)\s*\d+|\$137\.24", info.inner_text(), re.I)
                tap("Close ticket info")
                page.get_by_role("link", name="View in Wallet").tap()
                expect(page.locator(".walletSample")).to_contain_text("FLGA10")
                expect(page.locator(".walletSample")).to_contain_text(re.compile("general admission", re.I))
                tap("Add to wallet")
                tap("Close wallet preview")
            elif i == 1:
                page.get_by_role("link", name="View in Wallet").tap()
                expect(button("Add to wallet")).to_be_visible()
                tap("Close wallet preview")
            tap("Back to Event Details")
            expect(page.locator(".pass")).to_have_count(0)

        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector(".ready")
        tap("My Tickets")
        open_order(page)
        expect(cards).to_have_count(5)
        assert_general_admission(cards.last)
        assert stored() == original
        close_order(page)
        edit()
        tap("Row 8, seats 9–14")
        open_order(page)
        expect(cards).to_have_count(6)
        assert [s["Seat"] for s in stored()] == ["9", "10", "11", "12", "13", "14"]
        assert all(s["Row"] == "8" and s["Section"] == "107B" for s in stored())
        expect(cards.first).not_to_contain_text("Artist Presale")
        close_order(page)
        tap("Undo")
        open_order(page)
        expect(cards).to_have_count(5)
        assert_general_admission(cards.first)
        assert stored() == original
        assert not errors, errors
        print(f"PASS {ENGINE} {width}x{height}: five presale tickets, unique IDs, card navigation, wallet isolation, reload, seated switch and Undo", flush=True)
    except Exception:
        capture("failure")
        raise
    finally:
        page.close()


if __name__ == "__main__":
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        engine = getattr(playwright, ENGINE).launch()
        for viewport in [(430, 932), (320, 568)]:
            exercise(engine, *viewport)
        engine.close()
