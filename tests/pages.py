"""Check the Pages subpath, bundled assets and carousel on mobile browsers."""
import os
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright
from ticket_navigation import close_order, open_order

base = os.environ.get("URL", "http://127.0.0.1:43573/Ticketmaster/")
root = urlsplit(base)
errors = []
responses = []


def response(r):
    url = urlsplit(r.url)
    if url.netloc == root.netloc:
        responses.append(url.path)
        if not (url.path.startswith(root.path) and r.status < 400):
            errors.append((r.status, url.path))


with sync_playwright() as pw:
    browser = getattr(pw, os.getenv("ENGINE", "webkit")).launch()
    page = browser.new_page(viewport={"width": 430, "height": 932},
                            is_mobile=True, has_touch=True, device_scale_factor=3,
                            reduced_motion="reduce")
    page.set_default_timeout(30000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", response)
    page.goto(base, wait_until="domcontentloaded")
    page.wait_for_selector(".ready .feature")
    page.wait_for_function("document.fonts.status === 'loaded'")
    assert "JOHN SUMMIT" in page.locator(".feature").first.inner_text().upper()
    for rel in ["manifest", "apple-touch-icon", "icon"]:
        link = page.locator(f'link[rel="{rel}"]').first.get_attribute("href")
        assert link.startswith(root.path), link
        res = page.request.get(urljoin(base, link))
        assert res.ok
        if rel == "manifest":
            data = res.json()
            for key in ["start_url", "id", "scope"]:
                assert urljoin(res.url, data[key]) == base
            for icon in data["icons"]:
                assert page.request.get(urljoin(res.url, icon["src"])).ok

    def tap(name):
        page.get_by_role("button", name=name, exact=True).first.tap()

    tap("My Tickets")
    open_order(page)
    page.wait_for_selector(".orderSeats")
    tap("Open ticket 1")
    page.wait_for_selector(".pass")
    for i in range(1, 7):
        page.locator(".viewerPosition").filter(has_text=f"{i} of 6").wait_for()
        card = page.locator(".ticketSlide:not([inert])")
        assert card.locator(".barcodeStage").is_visible()
        if i < 6:
            tap("Next ticket")
    tap("Ticket Info")
    assert page.locator(".ticketDetails[open] dd").all_inner_texts()[:3] == ["107B", "6", "14"]
    tap("Close ticket info")
    tap("Back to Event Details")
    page.wait_for_selector(".pass", state="detached")
    close_order(page)
    # Switching tabs does not navigate. The document may already be idle
    # while the new card backgrounds are still in flight.
    with page.expect_response(lambda r: urlsplit(r.url).path == root.path + "photos/creed.webp") as creed:
        tap("Past (3)")
    assert creed.value.ok and creed.value.body()
    page.wait_for_selector(".pastCard")
    photos = page.locator(".pastCard .picture")
    assert photos.count() == 3
    photos.evaluate_all(r"""cards => Promise.all(cards.map(async card => {
        const image = new Image();
        const background = getComputedStyle(card).backgroundImage;
        image.src = background.match(/^url\("([^"]+)"\)$/)[1];
        await image.decode();
    }))""")
    assert any(p.endswith(".woff2") for p in responses)
    assert root.path + "photos/summit.webp" in responses
    assert root.path + "photos/creed.webp" in responses
    assert not errors, errors
    print("PASS", base, len(responses), "same-origin responses, icons, manifest, fonts, artwork, six previews and back")
    browser.close()
