"""Exercise the frontend-only wallet and management previews without real accounts."""
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from ticket_navigation import close_order, open_order

url = os.getenv("URL", "http://127.0.0.1:3000/")
engine = os.getenv("ENGINE", "webkit")
out = Path(__file__).resolve().parents[1] / "test-results" / os.getenv("RUN", "actions")
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                            is_mobile=True, has_touch=True, reduced_motion="reduce")
    errors, writes = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def record_writes(request):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return
        target = urlsplit(request.url)
        # The Sites host runs a Cloudflare browser check even on an idle page.
        if (request.method == "POST" and target.netloc == urlsplit(url).netloc
                and target.path.startswith("/cdn-cgi/challenge-platform/")):
            return
        writes.append((request.method, target.netloc, target.path))

    page.on("request", record_writes)
    page.set_default_timeout(10000)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".ready")

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    def tap(label):
        button(label).tap()

    def snap(label):
        page.screenshot(path=out / f"{engine}-{label}.png", scale="css")

    def check_bounds(selector):
        page.locator(selector).evaluate("e => Promise.all([...e.getAnimations(), ...(e.closest('.pass')?.getAnimations() ?? [])].map(a => a.finished))")
        assert page.locator(selector).evaluate("""e => {
            const r = e.getBoundingClientRect();
            return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 &&
                r.bottom <= innerHeight + 1 && e.scrollWidth <= e.clientWidth + 1;
        }"""), selector

    tap("My Tickets")
    open_order(page)
    page.wait_for_selector(".orderSeats")
    initial = page.locator(".orderFields b").all_inner_texts()
    labels = [f"Sec {sec} · Row {row} · Seat {seat}" for sec, row, seat in
              (card.locator("b").all_inner_texts() for card in page.locator(".orderFields").all())]
    snap("upcoming")
    for action, option in (("Upgrade", "Floor"), ("Sell", "125.50"), ("Transfer", "Guest 2")):
        tap(action)
        dialog = page.get_by_role("dialog", name=action + " preview")
        expect(dialog).to_be_visible()
        check_bounds(".actionSheet[open]")
        review = dialog.locator(".actionPrimary")
        expect(review).to_be_disabled()
        choices = dialog.locator(".actionSeats button")
        expect(choices).to_have_count(6)
        for i in (0, 4):
            choices.nth(i).tap()
        if action == "Sell":
            field = dialog.get_by_label("Price per ticket ($)")
            for invalid in ("", "0", "-2", "1.005", "abc"):
                field.fill(invalid)
                expect(review).to_be_disabled()
            field.fill(option)
        else:
            dialog.locator("select").select_option(option)
        snap(action.lower())
        review.tap()
        expect(dialog.locator(".actionSeats > div")).to_have_text([labels[0], labels[4]])
        expect(dialog.get_by_role("status")).to_contain_text("$251.00" if action == "Sell" else option)
        snap(action.lower() + "-review")
        tap("Edit")
        expect(dialog.locator("[aria-pressed=true]")).to_have_count(2)
        review.tap()
        tap("Done")
        expect(dialog).to_have_count(0)
        expect(page.locator(".orderFields b")).to_have_text(initial)

    tap("Open ticket 4")
    page.get_by_role("link", name="View in Wallet").tap()
    expect(page.locator(".walletSample dd")).to_have_text(["107B", "6", "12"])
    tap("Add to wallet")
    tap("Close wallet preview")
    tap("Next ticket")
    page.get_by_role("link", name="View in Wallet").tap()
    expect(button("Add to wallet")).to_be_visible()
    tap("Close wallet preview")
    tap("Previous ticket")
    page.get_by_role("link", name="View in Wallet").tap()
    tap("Remove from wallet")
    tap("Close wallet preview")
    tap("Back to Event Details")
    page.wait_for_selector(".pass", state="detached")
    close_order(page)
    tap("Past (3)")
    expect(page.locator(".ticketTools")).to_have_count(0)
    tap("Upcoming (1)")
    open_order(page)
    for width, height in ((375, 667), (320, 568)):
        page.set_viewport_size({"width": width, "height": height})
        check_bounds(".ticketTools")
        tap("Transfer")
        check_bounds(".actionSheet[open]")
        page.locator(".actionSeats button").last.tap()
        page.locator(".actionSheet .actionPrimary").tap()
        tap("Done")
        tap("Open ticket 5")
        check_bounds(".passActions .viewInWallet")
        page.get_by_role("link", name="View in Wallet").tap()
        check_bounds(".actionSheet[open]")
        tap("Add to wallet")
        tap("Remove from wallet")
        tap("Close wallet preview")
        tap("Back to Event Details")
        page.wait_for_selector(".pass", state="detached")
    assert not errors, errors
    assert not writes, writes
    print(engine, "PASS wallet isolation, all actions, invalid prices, review/edit/done, narrow screens, no app writes")
    browser.close()
