from playwright.sync_api import sync_playwright
from ticket_navigation import close_order, open_order
from pathlib import Path
import os
out = Path(__file__).resolve().parent.parent / "test-results"
out.mkdir(exist_ok=True)
engine=os.getenv('ENGINE','webkit')
width=int(os.getenv('WIDTH','430'))
with sync_playwright() as p:
 b=getattr(p,engine).launch()
 page=b.new_page(viewport={'width':width,'height':932 if width==430 else 812},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='reduce')
 page.set_default_timeout(8000)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)[:90]))
 page.goto(os.getenv('URL','http://127.0.0.1:3000/'),wait_until='domcontentloaded')
 page.wait_for_selector('.ready')
 page.wait_for_function("document.fonts.status==='loaded'",timeout=35000)
 def tap(label):page.get_by_role('button',name=label,exact=True).tap()
 def snap(n):
  page.screenshot(timeout=35000,path=out/(engine+'-backup-'+n+'.png'),scale='css')
 def edit():
  tap('Account')
  tap('Edit Details')
  page.wait_for_selector('.quickSeats')
 def values():return page.locator('.editorLine input').evaluate_all('els=>els.map(i=>i.value)')
 def check(row,first):
  assert page.locator('.sheet, .scrim, .wallet .spin').count()==0
  assert page.locator('nav [aria-current=page]').get_attribute('aria-label')=='My Tickets'
  assert page.locator('.walletTabs button').first.get_attribute('aria-pressed')=='true'
  assert '(1)' in page.locator('.walletTabs button').first.inner_text()
  open_order(page)
  expect=[str(i) for i in range(first,first+6)]
  assert page.locator('.orderSeats button').count()==6
  assert page.locator('.orderFields b').all_inner_texts()==[v for n in expect for v in ('107B', str(row), n)]
  assert page.locator('.detailScroll').evaluate('el=>el.clientWidth===el.scrollWidth')
  close_order(page)
 def group(row,first):
  edit()
  assert page.locator('.quickRows button').count()==12
  assert page.locator('.sheet').evaluate('el=>el.scrollWidth===el.clientWidth')
  tap(f'Row {row}, seats {first}–{first+5}')
  check(row,first)
  assert page.locator('.seatResult').is_visible()
  assert page.locator('.seatResult').evaluate('el=>el.clientWidth===el.scrollWidth')
  assert page.locator('.seatResult').evaluate('el=>el.getBoundingClientRect().bottom<=document.querySelector("nav").getBoundingClientRect().top+1')
 tap('My Tickets')
 page.locator('.walletTabs button').last.tap()
 page.wait_for_selector('.pastCard')
 group(8,1)
 tap('Undo')
 check(6,9)
 assert page.locator('.seatResult button').count()==0
 for row, starts in [(6,[3]),(7,[9])]+[(n,[9,1]) for n in range(8,13)]:
  for start in starts:group(row,start)
 group(12,9)
 tap('Undo')
 check(12,1)
 group(12,9)
 open_order(page)
 snap('return')
 for i in range(6):
  tap(f'Open ticket {i+1}')
  page.wait_for_selector('.sampleGraphic')
  assert page.locator('.ticketSlide[aria-hidden=false] .seatInfo strong').all_inner_texts()==['107B','12',str(i+9)]
  assert page.locator('.ticketSlide[aria-hidden=false] .barcodeStage').is_visible()
  assert not page.locator('.seatResult').is_visible()
  assert "Screenshots won't get you in" in page.locator('.ticketSlide[aria-hidden=false]').inner_text()
  tap('Back to Event Details')
  page.wait_for_selector('.pass',state='detached')
 page.reload(wait_until='domcontentloaded')
 page.wait_for_selector('.ready')
 tap('My Tickets')
 check(12,9)
 snap('after-reload')
 open_order(page)
 tap('View seat map')
 page.wait_for_selector('.seatMap[open]')
 assert page.locator('.dot.chosen').count()==6
 assert len(page.locator('.seatRail button').all_inner_texts())==6
 assert all('R12' in s for s in page.locator('.seatRail button').all_inner_texts())
 tap('Close seat map')
 close_order(page)
 edit()
 tap('Use 6 tickets in row 6, seats 9–14')
 edit()
 assert values()[2::3]==[str(n) for n in range(9,15)]
 page.get_by_label('Ticket 4 Seat',exact=True).fill('8')
 tap('Save changes')
 tap('My Tickets')
 open_order(page)
 page.wait_for_selector('.orderSeats')
 assert page.locator('.orderTicket').nth(3).locator('b').last.inner_text()=='8'
 close_order(page)
 group(8,1)
 edit()
 tap('Undo')
 open_order(page)
 page.wait_for_selector('.orderSeats')
 assert page.locator('.orderTicket').nth(3).locator('b').last.inner_text()=='8'
 assert not errors,errors
 print(engine,width,'all 12 groups, auto return from Past, reselect, both Undo paths, reload, 6 detail screens, map and manual edits passed')
 b.close()
