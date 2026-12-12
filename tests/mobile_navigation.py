"""Tap the actual label and icon positions, including after a viewport resize."""
from io import BytesIO
import os
import re
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright
from ticket_navigation import close_order, open_order

url = os.environ.get("URL", "http://127.0.0.1:43574/Ticketmaster/")
out = Path(__file__).resolve().parents[1] / "test-results"
out.mkdir(exist_ok=True)


def check(browser, standalone):
    page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                            is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(14000)
    if standalone:
        session = page.context.new_cdp_session(page)
        session.send("Emulation.setSafeAreaInsetsOverride", {
            "insets": {"top": 59, "bottom": 34, "left": 0, "right": 0}})

        def apply_standalone(route):
            response = route.fetch()
            css = re.sub(r"\(display-mode:\s*standalone\)", "(min-width:1px)", response.text())
            route.fulfill(response=response, body=css)
        page.route("**/*.css", apply_standalone)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).first.tap()

    def tab(index, label=True):
        button = page.locator("nav button").nth(index)
        part = button.locator(".tabLabel" if label else ".tabIcon")
        rect = part.bounding_box()
        assert rect and rect["height"] >= 11
        x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
        assert y < page.viewport_size["height"] - (34 if standalone else 0)
        assert button.evaluate("(b, p) => b.contains(document.elementFromPoint(...p))", [x, y])
        page.touchscreen.tap(x, y)
        page.locator(f"#panel-{index}:not([hidden])").wait_for()

    def back():
        button = page.get_by_role("button", name="Back to feed")
        rect = button.bounding_box()
        assert rect["width"] >= 44 and rect["height"] >= 44
        page.touchscreen.tap(rect["x"] + 14, rect["y"] + 19)
        page.locator(".eventPage").wait_for(state="detached")

    def assert_status_surface():
        surface = page.locator(".statusBarSurface")
        assert surface.bounding_box() == {"x": 0, "y": 0, "width": 430, "height": 59}
        assert surface.evaluate("e => getComputedStyle(e).pointerEvents") == "none"
        assert page.locator('meta[name="theme-color"]').first.get_attribute("content") == "#121212"
        # At 3x, the safe-area boundary lies between native rows 176 and 177.
        # Sample its entire width to catch even a one-physical-pixel divider.
        band = page.screenshot(clip={"x": 0, "y": 57, "width": 430, "height": 4},
                               animations="disabled", scale="device")
        image = Image.open(BytesIO(band)).convert("RGB")
        assert image.size == (1290, 12)
        assert image.getcolors(1) == [(1290 * 12, (18, 18, 18))]

    def open_event():
        page.locator(".feature > button").first.tap()
        page.wait_for_selector(".eventHead")
        page.wait_for_timeout(450)

    def assert_header():
        title = page.locator(".eventHead div")
        assert "CTRL ESCAPE TOUR" in title.inner_text()
        assert "Los Angeles Memorial Coliseum" in title.inner_text()
        assert page.locator(".eventHead div, .eventHead small").evaluate_all("""els => els.every(e =>
            e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1 &&
            e.getBoundingClientRect().bottom <= e.closest('header').getBoundingClientRect().bottom &&
            e.getBoundingClientRect().top >= e.closest('header').getBoundingClientRect().top)""")

    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".ready .feature")
    page.wait_for_timeout(380)
    assert page.locator("nav").bounding_box()["y"] == 849
    assert page.locator(".home").bounding_box()["y"] == 0
    assert page.locator(".home").evaluate("el=>getComputedStyle(el).paddingTop") == "59px"
    assert_status_surface()
    prefix = "standalone" if standalone else "webkit"
    page.screenshot(path=out / f"{prefix}-home.png", scale="css")
    open_event()
    assert page.locator(".skeleton").is_visible()
    back()
    tab(2)
    assert_status_surface()
    tap("Past (3)")
    assert_status_surface()
    page.get_by_role("button", name=re.compile(r"^Upcoming \(\d+\)$")).tap()
    open_order(page)
    tap("Open ticket 1")
    page.locator(".pass").evaluate("el=>Promise.all(el.getAnimations().map(a=>a.finished))")
    assert_status_surface()
    tap("Back to Event Details")
    page.locator(".pass").wait_for(state="detached")
    close_order(page)
    tab(3, False)
    tab(1)
    tab(0, False)
    open_event()
    page.wait_for_selector(".listing")
    page.wait_for_timeout(500)
    assert_header()
    if not page.locator(".listings .eventRange").count():
        assert page.locator(".listing").nth(2).evaluate("""e=>e.getBoundingClientRect().bottom <=
            document.querySelector('.notice').getBoundingClientRect().top + 1""")
    page.screenshot(path=out / f"{prefix}-event.png", scale="css")
    for width, height in [(430, 873), (375, 667), (320, 568)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(310)
        assert_header()
        notice = page.locator(".notice").bounding_box()
        listing = page.locator(".listings").bounding_box()
        assert listing["height"] > 80 and listing["y"] + listing["height"] <= notice["y"] + 1
        assert notice["y"] + notice["height"] <= height + 1
        assert page.locator(".tools").evaluate("e=>e.scrollWidth<=e.clientWidth")
    page.locator(".listings").evaluate("e=>e.scrollTop=e.scrollHeight")
    assert page.locator(".listing").last.evaluate("""e=>e.getBoundingClientRect().bottom <=
        document.querySelector('.notice').getBoundingClientRect().top + 1""")
    tap("Dismiss terms")
    back()
    tab(2)
    tab(0)
    page.set_viewport_size({"width": 430, "height": 932})
    open_event()
    page.go_back()
    page.locator(".eventPage").wait_for(state="detached")
    tab(2, False)
    open_order(page)
    tap("Open ticket 5")
    page.wait_for_selector(".pass")
    page.go_back()
    page.locator(".pass").wait_for(state="detached")
    close_order(page)
    tab(0)
    assert not errors, errors
    print(prefix, "PASS icon and label taps, Back during loading, event and ticket history, safe areas, full text, last listing")
    page.close()


with sync_playwright() as pw:
    for engine, standalone in [(pw.webkit, False), (pw.chromium, True)]:
        browser = engine.launch()
        check(browser, standalone)
        browser.close()
