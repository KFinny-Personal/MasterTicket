"""Exercise device-local preferences and recovery on a touch viewport."""

import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


URL = os.getenv("URL", "http://127.0.0.1:43574/Ticketmaster/")
ENGINE = os.getenv("ENGINE", "webkit")
ORIGIN = urlsplit(URL)._replace(path="", query="", fragment="").geturl()
KEY = "masterticket.preferences.v1"
FRIDAY = "vvG1IZ_oAM_0ZM"
SATURDAY = "vvG1IZ_2TeSLQM"
LONG_NAME = "W" * 48
CITY = "Hollywood, California, US"


def open_app(browser, raw=None, blocked=False):
    state = {"cookies": [], "origins": []}
    if raw is not None:
        state["origins"].append({"origin": ORIGIN, "localStorage": [{"name": KEY, "value": raw}]})
    page = browser.new_page(viewport={"width": 430, "height": 932}, device_scale_factor=3,
                            is_mobile=True, has_touch=True, reduced_motion="reduce", storage_state=state)
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    if blocked:
        page.add_init_script("""Object.defineProperty(window, "localStorage", {
            get() { throw new DOMException("Storage disabled", "SecurityError"); }
        });""")
    page.route("https://s1.ticketm.net/**", lambda route: route.abort())
    page.route("**/event-data/prices.json", lambda route: route.abort())
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_selector(".ready .feature")
    return page, errors


def tap(page, title):
    page.get_by_role("button", name=title, exact=True).tap()


def reload(page):
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector(".ready .feature")


def stored(page):
    return page.evaluate("key => JSON.parse(localStorage.getItem(key))", KEY)


def checked(page, name, value):
    expect(page.get_by_role("switch", name=name, exact=True)).to_have_attribute(
        "aria-checked", "true" if value else "false"
    )


def check_badges(page, unread):
    for badge in ["nav em", ".account em"]:
        if unread:
            expect(page.locator(badge)).to_have_text("2")
        else:
            expect(page.locator(badge)).to_have_count(0)


def open_show(page, date):
    page.locator(".search").tap()
    page.get_by_role("searchbox").fill("John Summit")
    page.locator(".sheet .rowMain").filter(has_text=date).tap()
    expect(page.locator(".eventHead")).to_be_visible()


def close_show(page):
    tap(page, "Back to feed")
    expect(page.locator(".eventPage")).to_have_count(0)


def check_account(page):
    expect(page.locator(".account h1")).to_have_text(LONG_NAME)
    expect(page.locator(".account header small").first).to_have_text("kylefinberg@icloud.com")
    checked(page, "Location Content", False)
    checked(page, "Notifications", False)
    check_badges(page, False)
    page.evaluate("document.fonts.ready")
    assert page.locator(".account h1").evaluate("""title => {
        const rect = title.getBoundingClientRect();
        const email = title.nextElementSibling.getBoundingClientRect();
        return [document.documentElement, title.closest('.account'), title.parentElement, title]
            .every(el => el.scrollWidth <= el.clientWidth + 1 && el.clientWidth > 0)
            && title.scrollHeight <= title.clientHeight + 1
            && rect.left >= 0 && rect.right <= innerWidth + 1 && rect.bottom <= email.top;
    }"""), "Long display name overflows or obscures the account email"


def persistent(browser):
    page, errors = open_app(browser)
    open_show(page, "Fri 11 Dec")
    tap(page, "Bookmark event")
    tap(page, "Event options")
    tap(page, "Add favorite")
    close_show(page)
    open_show(page, "Sat 12 Dec")
    bookmark = page.get_by_role("button", name="Bookmark event", exact=True)
    expect(bookmark).to_have_attribute("aria-pressed", "false")
    bookmark.tap()
    tap(page, "Event options")
    # The second date must already recognize the artist followed on Friday.
    tap(page, "Remove favorite")
    tap(page, "Event options")
    tap(page, "Add favorite")
    close_show(page)

    tap(page, "Watchlist")
    saved = page.locator(".watch .savedList .row")
    expect(saved).to_have_count(2)
    expect(saved.first).to_contain_text("Fri 11 Dec")
    expect(saved.last).to_contain_text("Sat 12 Dec")
    tap(page, "Clear")
    tap(page, "Favorites")
    expect(saved).to_have_count(1)
    expect(saved).to_contain_text("John Summit")

    tap(page, "Account")
    check_badges(page, True)
    tap(page, "My Inbox")
    tap(page, "Mark all as read")
    check_badges(page, False)
    for switch in ["Location Content", "Notifications"]:
        checked(page, switch, True)
        page.get_by_role("switch", name=switch, exact=True).tap()
    tap(page, "Location")
    tap(page, CITY)
    page.set_viewport_size({"width": 320, "height": 568})
    tap(page, "Edit Details")
    name = page.get_by_label("Display name")
    expect(name).to_have_value("Kyle Finberg")
    name.fill(LONG_NAME)
    tap(page, "Save changes")
    check_account(page)
    prefs = stored(page)
    assert prefs["saved"] == [FRIDAY, SATURDAY] and prefs["likes"] == ["John Summit"], prefs
    assert prefs["recent"] == [] and prefs["city"] == CITY, prefs

    reload(page)
    expect(page.locator(".location")).to_have_text(CITY)
    expect(page.locator(".home")).not_to_contain_text("Recently Browsed Events")
    tap(page, "Account")
    check_account(page)
    tap(page, "Favorites")
    expect(saved).to_have_count(1)
    expect(saved).to_contain_text("John Summit")
    tap(page, "Events")
    expect(saved).to_have_count(2)
    expect(page.locator(".watch")).not_to_contain_text("Recently Browsed Events")
    saved.filter(has_text="Fri 11 Dec").locator(".mark").tap()
    expect(saved).to_have_count(1)
    expect(saved).to_contain_text("Sat 12 Dec")
    reload(page)
    tap(page, "Watchlist")
    expect(saved).to_have_count(1)
    expect(saved).to_contain_text("Sat 12 Dec")
    tap(page, "Favorites")
    expect(saved).to_have_count(1)
    assert stored(page)["saved"] == [SATURDAY]
    assert not errors, errors
    page.close()


def recovery(browser):
    page, errors = open_app(browser, raw="{broken")
    tap(page, "Account")
    expect(page.locator(".account h1")).to_have_text("Kyle Finberg")
    check_badges(page, True)
    page.get_by_role("switch", name="Notifications").tap()
    reload(page)
    tap(page, "Account")
    checked(page, "Notifications", False)
    assert not errors, errors
    page.close()

    mixed = {"city": "unknown", "profile": "x" * 49, "inbox": -7, "options": [0, 8, "1"],
             "saved": [SATURDAY, "gone", SATURDAY, 0, None], "likes": ["John Summit", "John Summit", 3],
             "recent": []}
    page, errors = open_app(browser, raw=json.dumps(mixed))
    expect(page.locator(".location")).to_have_text("Los Angeles, California, US")
    tap(page, "Account")
    check_badges(page, True)
    expect(page.locator(".account h1")).to_have_text("Kyle Finberg")
    checked(page, "Location Content", True)
    checked(page, "Notifications", False)
    tap(page, "Watchlist")
    expect(page.locator(".watch .savedList .row")).to_have_count(1)
    expect(page.locator(".watch .savedList")).to_contain_text("Sat 12 Dec")
    tap(page, "Favorites")
    expect(page.locator(".watch .savedList .row")).to_have_count(1)
    expect(page.locator(".watch .savedList")).to_contain_text("John Summit")
    assert not errors, errors
    page.close()


def unavailable(browser):
    page, errors = open_app(browser, blocked=True)
    tap(page, "Account")
    expect(page.locator(".account header [role=status]")).to_contain_text("reload")
    page.get_by_role("switch", name="Notifications").tap()
    tap(page, "Watchlist")
    page.locator(".watch .row .mark").first.tap()
    expect(page.locator(".watch .savedList")).to_contain_text("John Summit")
    tap(page, "Account")
    checked(page, "Notifications", False)
    reload(page)
    tap(page, "Account")
    checked(page, "Notifications", True)
    tap(page, "Watchlist")
    expect(page.locator(".watch")).to_contain_text("No Events Added")
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    browser = getattr(pw, ENGINE).launch()
    for test in [persistent, recovery, unavailable]:
        test(browser)
        print(ENGINE, test.__name__, "passed", flush=True)
    browser.close()
