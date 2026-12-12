"""Exercise GA selection beside mapped seats, including persistence and preset Undo."""
import json
import os
from playwright.sync_api import sync_playwright, expect
from ticket_navigation import close_order, open_order

url = os.getenv("URL", "http://127.0.0.1:43647/Ticketmaster/")
engine = os.getenv("ENGINE", "webkit")
with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    page = browser.new_page(viewport={"width": 430, "height": 932}, is_mobile=True,
                            has_touch=True, device_scale_factor=3, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".ready")

    def tap(label):
        page.get_by_role("button", name=label, exact=True).tap()

    def saved():
        return json.loads(page.evaluate("localStorage.getItem('masterticket.preview.107b.v4')"))

    def preset():
        tap("Account")
        tap("Edit Details")
        tap("Use 5 FLGA10 General Admission tickets")

    preset()
    open_order(page)
    tap("View seat map")
    expect(page.locator('.gaMapInfo')).to_contain_text("no assigned rows or seats")
    expect(page.get_by_label("Section", exact=True)).to_have_value("FLGA10")
    expect(page.locator('.dot, .useSeats b')).to_have_count(0)
    chips = page.locator(".seatRail button")
    expect(chips).to_have_count(5)
    tap("Remove FLGA10 ticket 2")
    expect(chips).to_have_count(4)
    page.get_by_label("Section", exact=True).select_option("107B")
    tap("Row 6, seat 3")
    expect(chips).to_have_count(5)
    expect(page.locator('.useSeats b')).to_have_count(0)
    page.locator(".useSeats").tap()
    expect(page.locator(".seatMap")).to_have_count(0)
    mixed = saved()
    assert [s.get("gaId") for s in mixed] == ["flga10-1","flga10-3","flga10-4","flga10-5",None]
    assert mixed[-1] == {"Section":"107B","Row":"6","Seat":"3"}
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector(".ready")
    tap("My Tickets")
    open_order(page)
    expect(page.locator(".orderTicket").last.locator(".orderFields b")).to_have_text(["107B", "6", "3"])
    close_order(page)
    assert saved() == mixed
    preset()
    tap("Undo")
    assert saved() == mixed
    open_order(page)
    tap("View seat map")
    tap("Clear")
    expect(chips).to_have_count(0)
    expect(page.locator(".useSeats")).to_be_disabled()
    tap("Close seat map")
    assert saved() == mixed and not errors, errors
    print(engine, "passed GA map, one-ticket removal, mixed selection, reload and exact Undo")
    browser.close()
