"""Check duplicate recovery, the card link, and the save notice in a fresh profile."""
import json
import os

from playwright.sync_api import expect, sync_playwright
from ticket_navigation import close_order, open_order

url = os.getenv("URL", "http://127.0.0.1:3000/")
engine = os.getenv("ENGINE", "webkit")
key = "masterticket.preview.107b.v3"
new_key = "masterticket.preview.107b.v4"
legacy = [
    {"Section": "107B", "Row": "2", "Seat": value}
    for value in ("2", "2", "4", "3", "1")
]
legacy[1].update(Section="107b ", Row=" 2 ", Seat=" 2")
distinct = [legacy[0], *legacy[2:]]

with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                            is_mobile=True, has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    def tap(label):
        button(label).tap()

    def stored():
        return page.evaluate("key => localStorage.getItem(key)", key)

    def edit():
        tap("Account")
        tap("Edit Details")
        expect(page.locator(".quickRows button")).to_have_count(12)

    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".ready")
    edit()
    field = page.get_by_label("Ticket 2 Seat", exact=True)
    for duplicate in ("9", " 9 "):
        field.fill(duplicate)
        expect(button("Save changes")).to_be_disabled()
        expect(field).to_have_attribute("aria-invalid", "true")
        expect(page.locator("#duplicateSeats")).to_contain_text("1, 2")
    field.fill("10")
    expect(button("Save changes")).to_be_enabled()
    expect(page.locator("#duplicateSeats")).to_have_count(0)

    # The released default is migrated only from v3. A differently ordered,
    # manually saved row remains unchanged, even with the same five positions.
    starter = [{"Section":"107B", "Row":"2", "Seat":x} for x in ["2","5","4","3","1"]]
    for original, expected in [
        (starter, [str(seat) for seat in range(9,15)]),
        (list(reversed(starter)), ["1","3","4","5","2"]),
    ]:
        raw = json.dumps(original)
        page.evaluate("([k,v])=>localStorage.setItem(k,v)", [key, raw])
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector(".ready")
        tap("My Tickets")
        open_order(page)
        expect(page.locator(".orderFields span:last-child b")).to_have_text(expected)
        assert stored() == raw
    # An explicit v4 choice with those same historical coordinates survives reload.
    page.evaluate("([k,v])=>localStorage.setItem(k,v)", [new_key, json.dumps(starter)])
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector(".ready")
    tap("My Tickets")
    open_order(page)
    expect(page.locator(".orderFields span:last-child b")).to_have_text(["2","5","4","3","1"])
    page.evaluate("k=>localStorage.removeItem(k)", new_key)

    # Restore an older five-entry preview. Reading must preserve stored bytes.
    raw = json.dumps(legacy)
    page.evaluate("([k, v]) => localStorage.setItem(k, v)", [key, raw])
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector(".ready")
    tap("My Tickets")
    open_order(page)
    expect(page.locator(".orderFields b")).to_have_text(
        [value for s in distinct for value in ("107B", "2", s["Seat"])])
    expect(page.locator(".orderHeading p")).to_have_text("4 Tickets")
    close_order(page)
    expect(button("Upcoming (1)")).to_be_visible()
    assert stored() == raw
    edit()
    expect(page.locator('.quickRows button[aria-pressed="true"]')).to_have_count(0)
    assert stored() == raw
    tap("Save changes")
    assert stored() == raw
    assert json.loads(page.evaluate("key => localStorage.getItem(key)", new_key)) == distinct

    tap("My Tickets")
    open_order(page)
    tap("View seat map")
    expect(page.locator(".dot.chosen")).to_have_count(4)
    expect(page.locator(".seatRail button")).to_have_count(4)
    expect(page.locator(".useSeats b")).to_have_text("$548.96")
    page.locator(".seatRail button").first.tap()
    expect(page.locator(".seatRail button")).to_have_count(3)
    page.locator(".useSeats").tap()
    expect(page.locator(".savedNotice")).to_be_visible()
    assert page.locator(".savedNotice").evaluate("""notice =>
        notice.getBoundingClientRect().bottom <=
        document.querySelector('.ticketTools').getBoundingClientRect().top
    """), "The save notice covers ticket actions"

    close_order(page)
    edit()
    tap("Row 12, seats 9–14")
    open_order(page)
    tap("Open ticket 2")
    card = page.locator(".ticketSlide:not([inert])")
    expect(card.locator(".barcodeStage")).to_be_visible()
    tap("Ticket Info")
    link = page.locator(".ticketDetails[open] .officialPriceLink")
    # Observe real click targets while preventing any navigation to the provider.
    link.evaluate("""a => {
        a.dataset.activations = '0';
        a.addEventListener('click', event => {
            event.preventDefault();
            a.dataset.activations = String(Number(a.dataset.activations) + 1);
        });
    }""")
    link.click()
    expect(link).to_have_attribute("data-activations", "1")
    link.tap()
    expect(link).to_have_attribute("data-activations", "2")
    link.press("Enter")
    expect(link).to_have_attribute("data-activations", "3")
    tap("Close ticket info")
    tap("Next ticket")
    expect(page.locator(".viewerPosition")).to_have_text("3 of 6")
    assert not errors, errors
    browser.close()
    print(engine, "seat validation, legacy recovery, map totals, notice and price link passed")
