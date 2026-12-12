"""Exercise listing focus, reducing a saved group and reopening saved seats."""
import os

from playwright.sync_api import expect, sync_playwright
from ticket_navigation import close_order, open_order


def check_sync(page):
    def tap(name):
        page.get_by_role("button", name=name, exact=True).first.tap()

    def open_event():
        page.locator(".search").first.tap()
        page.locator("input").first.fill("john summit")
        page.locator(".sheet .rowMain").filter(has_text="Fri 11 Dec").tap()
        tap("Dismiss terms")

    def check_visible_seats(row, numbers):
        # The dialog is visible while sliding in. Check actual seats only
        # when its entry animation has reached the final screen position.
        page.locator(".seatMap[open]").evaluate("""dialog => Promise.all(
            dialog.getAnimations().map(animation => animation.finished)
        )""")
        # WebKit's IntersectionObserver reports a zero-size box for SVG groups.
        # Check the rendered bounds and hit-test each seat without scrolling.
        for seat in numbers:
            dot = page.locator(f'.dot[aria-label="Row {row}, seat {seat}"]')
            assert dot.evaluate("""dot => {
                const frame = dot.closest(".mapScroll").getBoundingClientRect();
                const rect = dot.getBoundingClientRect();
                const hit = document.elementFromPoint(
                    rect.x + rect.width / 2, rect.y + rect.height / 2
                );
                return rect.width > 0 && rect.height > 0 &&
                       rect.left >= frame.left && rect.right <= frame.right &&
                       rect.top >= frame.top && rect.bottom <= frame.bottom &&
                       hit?.closest(".dot") === dot;
            }"""), f"Row {row}, seat {seat} is clipped or obstructed"

    def check_group(section, row, numbers):
        expect(page.get_by_label("Section", exact=True)).to_have_value(section)
        expect(page.get_by_label("Jump to row")).to_have_value(str(row))
        expect(page.locator(".dot.chosen")).to_have_count(len(numbers))
        expect(page.locator(".seatRail button")).to_have_count(len(numbers))
        for seat in numbers:
            expect(page.get_by_label(f"Remove {section}-{row}-{seat}", exact=True)).to_have_count(1)
        expect(page.locator(".useSeats")).to_contain_text(f"Save {len(numbers)} seats")
        check_visible_seats(row, numbers)

    def save(count):
        page.locator(".useSeats").tap()
        open_order(page)
        expect(page.locator(".orderSeats button")).to_have_count(count)

    tap("My Tickets")
    open_order(page)
    tap("View seat map")
    expect(page.locator(".seatMap[open]")).to_be_visible()
    expect(page.get_by_label("Jump to row")).to_have_value("")
    assert page.locator(".mapScroll").evaluate(
        "view => view.scrollWidth === view.clientWidth && view.scrollTop === 0"
    )
    tap("Close seat map")

    close_order(page)
    tap("Home")
    open_event()
    page.locator(".listing").first.tap()
    tap("Preview Row 6 · Seats 3–8")
    check_group("107B", 6, range(3, 9))
    save(6)

    close_order(page)
    tap("Home")
    open_event()
    tap("6 Tickets")
    tap("3 Tickets")
    page.locator(".listing").first.tap()
    tap("Preview Row 6 · Seats 3–5")
    check_group("107B", 6, range(3, 6))
    save(3)

    close_order(page)
    tap("Home")
    open_event()
    tap("6 Tickets")
    tap("5 Tickets")
    tap("Filters")
    page.emulate_media(reduced_motion="no-preference")
    tap("Section 105B")
    tap("Show matching rows")
    page.locator(".listing").filter(has_text="Sec 105B · Row 31").filter(
        has_text="Seats 12–16"
    ).tap()
    expect(page.locator(".seatMap[open]")).to_be_visible()
    check_visible_seats(31, range(12, 17))
    tap("Preview Row 31 · Seats 12–16")
    check_group("105B", 31, range(12, 17))
    save(5)
    page.emulate_media(reduced_motion="reduce")

    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector(".ready")
    tap("My Tickets")
    open_order(page)
    tap("View seat map")
    check_group("105B", 31, range(12, 17))
    tap("Reset")
    expect(page.get_by_label("Section", exact=True)).to_have_value("107B")
    expect(page.get_by_label("Jump to row")).to_have_value("")
    expect(page.locator(".useSeats b")).to_have_count(0)
    expect(page.locator(".dot.chosen")).to_have_count(6)
    tap("Close seat map")
    expect(page.locator(".orderFields b").first).to_contain_text("105B")


if __name__ == "__main__":
    engine = os.getenv("ENGINE", "webkit")
    with sync_playwright() as p:
        browser = getattr(p, engine).launch()
        page = browser.new_page(
            viewport={"width": 430, "height": 932},
            device_scale_factor=3,
            is_mobile=True,
            has_touch=True,
            reduced_motion="reduce",
        )
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(os.getenv("URL", "http://127.0.0.1:3000/"), wait_until="domcontentloaded")
        page.wait_for_selector(".ready")
        check_sync(page)
        assert not errors, errors
        browser.close()
        print(engine, "seat quantity, listing focus, saved group focus and reset passed")
