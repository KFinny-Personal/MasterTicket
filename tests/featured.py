"""Check wrapping, visual bounds and menus at mobile widths."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "test-results"
out.mkdir(exist_ok=True)
markets = json.loads((root / "src/app/discovery.json").read_text())["markets"]
url = os.environ.get("URL", "http://127.0.0.1:43573/Ticketmaster/")
engine = os.environ.get("ENGINE", "webkit")
with sync_playwright() as p:
    browser = getattr(p, engine).launch()
    page = browser.new_page(viewport={"width": 430, "height": 932}, is_mobile=True,
                            has_touch=True, device_scale_factor=3, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".ready .featured")
    page.wait_for_function("document.fonts.status === 'loaded'")
    card = page.locator(".feature").first
    assert card.locator(".where small").inner_text() == "Los Angeles Memorial Coliseum"
    for n, market in enumerate(markets):
        if n:
            page.locator(".location").tap()
            page.locator(".sheet .option").filter(has_text=market["name"]).tap()
        for width in (430, 375, 320):
            page.set_viewport_size({"width": width, "height": 932})
            page.wait_for_timeout(140)
            if not n:
                card.screenshot(path=out / f"for-you-{engine}-{width}.png", scale="css")
            issues = page.locator(".feature").evaluate_all("""cards => cards.flatMap(card => {
                const rect = el => el.getBoundingClientRect();
                const box = rect(card);
                const heading = card.querySelector('button > strong');
                const details = card.querySelector('.details');
                const menu = rect(card.querySelector('.dots'));
                const where = card.querySelector('.where');
                const children = [heading, where, where.firstElementChild, where.lastElementChild];
                if (children.some(e => e.scrollWidth > e.clientWidth + 1 ||
                  e.scrollHeight > e.clientHeight + 1 || rect(e).bottom > box.bottom + 1) ||
                  rect(heading).bottom > rect(details).top + 1 ||
                  rect(where).right > menu.left + 1 ||
                  heading.querySelector('span')) return [heading.innerText];
                return [];
            })""")
            assert not issues, (width, market["name"], issues)
    assert not errors, errors
    print(engine, "passed all four markets at 430, 375 and 320 pixels")
    browser.close()
