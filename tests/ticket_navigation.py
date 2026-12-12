"""Common navigation for the event listing and its full-screen order."""
from playwright.sync_api import expect


def open_order(page):
    """Start on the non-artist Upcoming listing and open its only event."""
    listing = page.get_by_role("region", name="Enjoy Your Event")
    listing.get_by_role("button", name="View Tickets", exact=True).tap()
    expect(page.get_by_role("article", name="Event Details")).to_be_visible()
    page.locator(".fullOrderRoute").evaluate(
        "el => Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {})))"
    )


def close_order(page):
    page.get_by_role("button", name="Back to My Events", exact=True).tap()
    expect(page.get_by_role("region", name="Enjoy Your Event")).to_be_visible()
