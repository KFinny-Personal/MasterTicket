"""Exercise the ticket carousel with trusted Chromium touch input and CSS motion."""
import os
import time

from playwright.sync_api import expect, sync_playwright

url = os.getenv("URL", "http://127.0.0.1:3000/")
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                            is_mobile=True, has_touch=True, reduced_motion="no-preference")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    cdp = page.context.new_cdp_session(page)

    def touch(kind, x=0, y=365, timestamp=None):
        event = {"type": "touch" + kind, "touchPoints": []}
        if kind in ("Start", "Move"):
            event["touchPoints"] = [{"x": x, "y": y, "id": 1}]
        if timestamp is not None:
            event["timestamp"] = timestamp
        cdp.send("Input.dispatchTouchEvent", event)

    def tap(name):
        page.get_by_role("button", name=name, exact=True).tap()

    def settled(ticket):
        active = page.locator(".ticketSlide:not([inert])")
        expect(active.locator(".ticketPosition")).to_have_text(f"Ticket {ticket} of 5")
        page.wait_for_function("target => Math.abs(window.trackPage() - target) < 0.002",
                               arg=ticket - 1)
        expect(active.locator(".sampleGraphic strong")).to_have_text("SAMPLE")
        expect(active.locator(".seatInfo strong")).to_have_text(["107B", "2", "25431"[ticket-1]])
        assert page.evaluate("""() => window.samples.length === 5 && window.samples.every(
          (node, i) => node === document.querySelectorAll('.sampleGraphic strong')[i] &&
          node.textContent === 'SAMPLE')"""), "Sample graphics changed during navigation"

    page.goto(url, wait_until="domcontentloaded", timeout=35000)
    page.wait_for_selector(".ready", timeout=20000)
    tap("My Tickets")
    tap("Open ticket 1")
    page.locator(".pass").evaluate("el => Promise.all(el.getAnimations().map(a => a.finished))")
    page.evaluate("""() => {
        window.trackPage = () => {
            const rail = document.querySelector('.ticketTrack').getBoundingClientRect();
            const view = document.querySelector('.ticketViewport').getBoundingClientRect();
            return (view.left + (view.width - rail.width) / 2 - rail.left) / rail.width;
        };
        window.samples = [...document.querySelectorAll('.sampleGraphic strong')];
        window.touchLog = [];
        for (const type of ['pointerdown', 'pointerup', 'pointercancel']) {
            document.addEventListener(type, e => {
                if (e.isTrusted && e.pointerType === 'touch') window.touchLog.push([type, e.timeStamp]);
            }, true);
        }
    }""")
    settled(1)

    # Observe actual travel under the finger, then release past the distance threshold.
    touch("Start", 290)
    for x in (270, 248, 226, 205, 184, 162, 140, 120):
        touch("Move", x)
        page.wait_for_timeout(48)
        if x == 205:
            midway = page.evaluate("window.trackPage()")
            assert 0.18 < midway < 0.26, midway
            expect(page.locator(".ticketSlide:not([inert]) .ticketPosition")).to_have_text("Ticket 1 of 5")
    touch("End")
    settled(2)

    # A short held drag snaps back. The same distance in 65 ms must advance.
    touch("Start", 270)
    touch("Move", 230)
    touch("Move", 196)
    page.wait_for_timeout(160)
    touch("End")
    settled(2)
    # Explicit input timestamps keep rendering delays out of velocity calculations.
    start = time.time() - 0.070
    for kind, ms, x in (("Start", 0, 270), ("Move", 18, 244), ("Move", 35, 219),
                        ("Move", 50, 196), ("End", 65, 196)):
        touch(kind, x, timestamp=start + ms / 1000)
    settled(3)
    down, up = page.evaluate("window.touchLog.slice(-2)")
    assert down[0] == "pointerdown" and up[0] == "pointerup" and abs(up[1] - down[1] - 65) < 2

    touch("Start", 290)
    touch("Move", 215)
    touch("Move", 135)
    page.wait_for_function("() => window.trackPage() > 2.3")
    touch("Cancel")
    settled(3)
    assert page.evaluate("window.touchLog.at(-1)[0]") == "pointercancel"

    # Stretch the native CSS transition so even a busy runner can grab it mid-flight.
    cdp.send("Animation.enable")
    cdp.send("Animation.setPlaybackRate", {"playbackRate": 0.15})
    try:
        touch("Start", 290)
        touch("Move", 225)
        touch("Move", 150)
        touch("End")
        page.wait_for_function("() => window.trackPage() > 2.45")
        touch("Start", 135)
        grabbed = page.evaluate("window.trackPage()")
        assert 2.4 < grabbed < 2.99, grabbed
        page.wait_for_timeout(150)
        assert abs(page.evaluate("window.trackPage()") - grabbed) < 0.01
        touch("Move", 210)
        touch("Move", 310)
        page.wait_for_function("origin => window.trackPage() < origin - 0.35", arg=grabbed)
    finally:
        cdp.send("Animation.setPlaybackRate", {"playbackRate": 1})
        cdp.send("Animation.disable")
    touch("End")
    settled(3)

    # A short viewport needs vertical native scrolling without changing the ticket.
    page.set_viewport_size({"width": 320, "height": 568})
    page.wait_for_function("""() => {
        const body = document.querySelector('.passBody');
        return body.scrollHeight > body.clientHeight + 10;
    }""")
    touch("Start", 160, 340)
    for y in (310, 275, 235, 200, 165):
        touch("Move", 160, y)
        page.wait_for_timeout(35)
    touch("End")
    page.wait_for_function("() => document.querySelector('.passBody').scrollTop > 10")
    settled(3)

    touch("Start", 7, 245)
    touch("Move", 55, 245)
    touch("Move", 120, 245)
    touch("End")
    expect(page.locator(".pass")).to_have_count(0)
    expect(page.locator(".orderSeats button")).to_have_count(5)
    expect(page.get_by_role("button", name="Upcoming (5)")).to_have_attribute("aria-pressed", "true")
    assert not errors, errors
    browser.close()
    print(f"Chromium touch passed: intermediate {midway:.2f}, slow swipe, hold, 65 ms flick, "
          f"cancel, re-grab {grabbed:.2f}, reversal, narrow scroll, SAMPLE stability and edge Back")
