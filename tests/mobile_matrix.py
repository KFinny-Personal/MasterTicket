"""Mobile smoke matrix with two rendering engines and fresh storage per case."""
from playwright.sync_api import sync_playwright
from ticket_navigation import close_order, open_order
import json, os, sys
from pathlib import Path
base = os.environ.get("URL", "http://127.0.0.1:43574/Ticketmaster/")
sizes = [(430, 932), (393, 852), (390, 844), (375, 812), (375, 667), (320, 568)]
out = Path(os.getenv('EVIDENCE','test-results/matrix'))
out.mkdir(exist_ok=True,parents=True)
def run(browser,w,h,motion):
    case = f"{browser.browser_type.name}-{w}x{h}-{motion}"
    p = browser.new_page(viewport={'width':w,'height':h},device_scale_factor=3,has_touch=True,is_mobile=True,reduced_motion=motion)
    p.set_default_timeout(18000)
    errors = []
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("response",lambda r:errors.append((r.status,r.url[:100])) if r.status>=400 else None)
    def tap(label):
        p.get_by_role("button",name=label,exact=True).first.tap()
    def visible(sel):
        p.locator(sel).first.wait_for(state="visible")
    def inside(sel):
        el = p.locator(sel).first
        el.wait_for(state="visible")
        el.evaluate("""e=>Promise.all(e.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{})))""")
        rect = el.bounding_box()
        assert rect and rect['x'] >= -1 and rect['y'] >= -1 and rect['x']+rect['width'] <= w+1 and rect['y']+rect['height'] <= h+1,(case,sel,rect)
    def shot(name):
        if motion=='reduce':
            p.screenshot(path=out/f'{case}-{name}.png',scale='css',timeout=35000)
    try:
        p.goto(base,wait_until="domcontentloaded")
        visible(".ready .feature")
        inside('nav')
        assert p.locator('nav button').count()==4
        assert p.locator('nav button').evaluate_all("""els=>els.every(b=>{let r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})""")
        shot("home")
        tap('Watchlist')
        visible('.watch header')
        tap("Account")
        tap("Edit Details")
        tap("Row 8, seats 9–14")
        visible(".seatResult")
        inside('.seatResult')
        tap("Undo")
        open_order(p)
        visible(".orderSeats")
        assert p.locator(".orderTicket").first.locator("b").all_inner_texts() == ["107B", "6", "9"]
        inside('.ticketTools')
        shot("upcoming")
        tap("Open ticket 5")
        visible('.pass')
        inside('.pass')
        inside('.passActions')
        shot('ticket')
        tap('Previous ticket')
        assert "4 of 6" in p.locator('.viewerPosition').inner_text()
        tap('Ticket Info')
        inside('.ticketDetails')
        tap('Close ticket info')
        tap('Back to Event Details')
        p.locator('.pass').wait_for(state='detached')
        close_order(p)
        tap("Home")
        p.locator('.feature > button').first.tap()
        inside('.eventPage')
        if p.locator('.skeleton').count(): tap('Skip loading')
        visible('.listing')
        inside('.eventHead')
        inside('.notice')
        assert p.locator('.eventHead div,.eventHead small,.tools').evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)")
        if h in (568,932) and not p.locator('.listings .eventRange').count():
            assert p.locator(".listing").first.evaluate("""e=>e.getBoundingClientRect().bottom <=
                document.querySelector('.notice').getBoundingClientRect().top + 1""")
        shot('event')
        tap('Dismiss terms')
        tap('Seat map')
        inside('.seatMap')
        inside('.useSeats')
        shot('seats')
        tap('Close seat map')
        tap('Back to feed')
        p.locator('.eventPage').wait_for(state='detached')
        tap('My Tickets')
        open_order(p)
        visible('.orderSeats')
        assert not errors,errors
        print("PASS",case,flush=True)
    except Exception:
        p.screenshot(path=out/f'{case}-failure.png',scale='css',timeout=45000)
        raise
    finally:
        p.close()

with sync_playwright() as p:
    browser=getattr(p,os.environ.get("ENGINE","webkit")).launch()
    for width,height in sizes:
        for mode in ['reduce','no-preference']:
            run(browser,width,height,mode)
    browser.close()
