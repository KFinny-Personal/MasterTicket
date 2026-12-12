"""Reproduce a 59px-short standalone layout on a full iPhone screen."""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright, expect
from ticket_navigation import close_order, open_order

base = os.environ.get("URL", "http://127.0.0.1:43574/Ticketmaster/")
out = Path(os.environ.get("EVIDENCE", "test-results/height"))
out.mkdir(exist_ok=True, parents=True)
engine = os.environ.get("ENGINE", "webkit")

with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    for height, short in [(932, "css"), (932, "both"), (932, ""), (873, "")]:
        page = browser.new_page(viewport={"width": 430, "height": height},
                                screen={"width": 430, "height": height}, is_mobile=True,
                                has_touch=True, device_scale_factor=3, reduced_motion="reduce")
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("Object.defineProperty(navigator, 'standalone', {value: true})")

        if short == "both":
            page.add_init_script("""Object.defineProperty(window,'innerHeight',{value:873});
                Object.defineProperty(window.visualViewport,'height',{value:873});""")

        def standalone(route):
            res = route.fetch()
            css = re.sub(r"\(display-mode:\s*standalone\)", "(min-width:1px)", res.text())
            css = re.sub(r"env\(safe-area-inset-top[^)]*\)", "59px", css)
            css = re.sub(r"env\(safe-area-inset-bottom[^)]*\)", "34px", css)
            if short:
                # Simulate an app whose percentage and dynamic viewport are
                # both shorter than the area where the OS displays the page.
                css = css.replace("100dvh", "873px")
                css += "html,body{height:873px!important}"
            route.fulfill(response=res, body=css)

        page.route("**/*.css", standalone)
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_selector(".ready .feature")
        page.evaluate("document.fonts.ready")

        def tap(name):
            page.get_by_role("button", name=name, exact=True).first.tap()

        tap("My Tickets")
        nav = page.locator("nav")
        assert abs(nav.bounding_box()["y"] + nav.bounding_box()["height"] - height) < 1
        open_order(page)
        seats = page.locator(".orderSeats button")
        expect(seats).to_have_count(6)

        def measure():
            return page.evaluate("""() => {
                const r = s => document.querySelector(s).getBoundingClientRect();
                return [r('.fullOrderRoute').bottom, r('.detailScroll').bottom,
                        r('.orderSeats button:last-child').bottom, r('.ticketTools').top];
            }""")

        case = f"{engine}-{height}-{short or 'normal'}"
        page.locator(".walletBody").evaluate("""el => Promise.all(el.getAnimations({subtree:true})
            .filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{})))""")
        page.screenshot(path=out / (case + ".png"), scale="css", animations="disabled")
        # The order now scrolls. All six cards must be reachable above the dock.
        for seat in seats.all():
            seat.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
            assert seat.evaluate("""el => {
                const r=el.getBoundingClientRect(), s=el.closest('.walletBody').getBoundingClientRect();
                return r.top >= s.top-1 && r.bottom <= s.bottom+1 &&
                    el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }""")
        bottom, scroll, last, actions = measure()
        print(case, bottom, scroll, last, actions, flush=True)
        assert abs(bottom - height) < 1 and last <= scroll + 1 and actions < scroll
        close_order(page)
        for index in [3, 0, 1, 2]:
            box = page.locator("nav button").nth(index).bounding_box()
            page.touchscreen.tap(box["x"] + box["width"] / 2, height - 42)
            page.locator(f"#panel-{index}:not([hidden])").wait_for()
        open_order(page)
        tap("Open ticket 6")
        tap("Back to Event Details")
        page.locator(".pass").wait_for(state="detached")
        assert measure()[2] <= measure()[1] + 1
        close_order(page)
        tap("Account")
        tap("Edit Details")
        tap("Row 8, seats 9–14")
        expect(page.locator(".seatResult")).to_be_visible()
        open_order(page)
        seats.last.scroll_into_view_if_needed()
        assert measure()[2] <= measure()[1] + 1, measure()
        close_order(page)
        tap("Undo")
        assert not errors, errors
        page.close()
    browser.close()
