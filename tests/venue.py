from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out = Path(__file__).resolve().parent.parent / "test-results"
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 engine=os.getenv('ENGINE','webkit')
 b=getattr(p,engine).launch()
 page=b.new_page(viewport={'width':430,'height':932},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='reduce')
 page.set_default_timeout(7500)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)[:180]))
 page.goto(os.getenv('URL','http://127.0.0.1:3000/'),wait_until='domcontentloaded')
 page.wait_for_selector('.ready')
 page.wait_for_function("document.fonts.status==='loaded'",timeout=35000)
 def tap(label): page.get_by_role('button',name=label,exact=True).first.tap()
 def snap(s):
  page.wait_for_timeout(200)
  page.screenshot(timeout=35000,path=out/('venue-'+engine+'-'+s+'.png'),scale='css')
 def loc(s):return page.locator(s).first
 loc('.search').tap()
 loc('input').fill('john summit')
 page.locator('.sheet .rowMain').filter(has_text='Sat 12 Dec').tap()
 loc('.eventFacts summary').tap()
 assert '8 ticket' in loc('.eventFacts').inner_text()
 assert '0A0064FFC2CDF6B7' in loc('.eventFacts a').get_attribute('href')
 assert not page.locator('.arena').count()
 snap('sat')
 tap('Back to feed')
 page.wait_for_selector('.eventPage',state='detached')
 loc('.search').tap()
 loc('input').fill('john summit')
 page.locator('.sheet .rowMain').filter(has_text='Fri 11 Dec').tap()
 page.wait_for_selector('.listing')
 tap('Dismiss terms')
 snap('fri')
 assert '107B · Row 2' in loc('.listing').inner_text()
 assert 'Seats 6–10' in loc('.listing').inner_text()
 assert '0A00651177664037' in loc('.eventFacts a').get_attribute('href')
 tap('Expand venue')
 tap('Zoom in')
 snap('expanded')
 tap('Reset map')
 tap('Collapse venue')
 page.locator('[aria-label="Open section 107B"] path').tap()
 page.wait_for_selector('.seatMap[open]')
 assert loc('select[aria-label="Section"]').input_value()=='107B'
 tap('Close seat map')
 page.locator('.listing').filter(has_text='Sec 107B · Row 3').first.tap()
 page.wait_for_selector('.seatMap[open]')
 snap('row3')
 assert loc('select[aria-label="Jump to row"]').input_value()=='3'
 tap('Preview Row 3 · Seats 1–5')
 assert page.locator('.dot.chosen').count()==5
 assert 'Unpriced' in loc('.seatRail').inner_text()
 assert all('R3' in t for t in page.locator('.seatRail button').all_inner_texts())
 assert page.locator('.useSeats b').count()==0
 snap('group')
 tap('Close seat map')
 tap('5 Tickets')
 tap('3 Tickets')
 tap('Filters')
 tap('Section 106A')
 tap('Show matching rows')
 assert '106A' in loc('.listing').inner_text()
 loc('.listing').tap()
 assert loc('select[aria-label="Section"]').input_value()=='106A'
 tap('Close seat map')
 tap('Back to feed')
 assert not errors,errors
 print(engine,'separate shows, public map links, 107B rows, venue zoom, section taps, filters and opening 106A passed')
 b.close()
