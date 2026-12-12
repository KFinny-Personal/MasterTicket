from playwright.sync_api import sync_playwright
from ticket_navigation import open_order
from pathlib import Path
import os
out = Path(__file__).resolve().parent.parent / "test-results"
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 engine=os.getenv('ENGINE','chromium');w=int(os.getenv('WIDTH','430'))
 b=getattr(p,engine).launch()
 page=b.new_page(viewport={'width':w,'height':932 if w==430 else 844},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='no-preference')
 page.set_default_timeout(8000)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)[:200]))
 page.goto(os.getenv('URL','http://127.0.0.1:3000/'),wait_until='domcontentloaded')
 page.wait_for_selector('.ready')
 def snap(name):
  page.wait_for_timeout(350)
  page.screenshot(path=out/(engine+str(w)+'-mappreview-'+name+'.png'),scale='css')
 def tap(s):page.get_by_role('button',name=s,exact=True).first.tap()
 def dims():return page.locator('.mapScroll').evaluate('el=>[el.clientWidth,el.scrollWidth,el.scrollLeft,el.scrollTop]')
 def count():return page.locator('.dot.chosen').count()
 tap('My Tickets')
 open_order(page)
 page.wait_for_selector('.eventDetails')
 tap('View seat map')
 page.wait_for_selector('.seatMap[open]')
 snap('base')
 assert page.locator('.dot').count()==559 and count()==6
 assert page.locator('.useSeats b').count()==0
 # Check every blue & checked location, including the direction of numbering.
 expected={4:{5},5:{10},6:set(range(3,9)),7:set(range(4,15)),15:{10}}
 expected.update({r:set(range(1,15)) for r in range(8,13)})
 def points(selector):
  return {tuple(map(int,label.replace('Row ','').split(', seat '))) for label in page.locator(selector).evaluate_all("dots => dots.map(d => d.getAttribute('aria-label'))")}
 assert points('.dot.available')=={(r,n) for r,seats in expected.items() for n in seats}
 assert points('.dot.chosen')=={(6,n) for n in range(9,15)}
 assert points('.dot.pink')=={(16,4),(16,5)}
 assert all(row>15 for row,_ in points('.dot.unknown'))
 assert page.locator('.dot.unknown[role=button], .dot.pink[role=button]').count()==0
 def x(n):
  return page.get_by_label(f'Row 6, seat {n}',exact=True).evaluate("g => g.transform.baseVal.getItem(0).matrix.e")
 assert x(14)<x(9)<x(1)
 assert 'Dec 11 snapshot' in page.locator('.mapCounts').inner_text()
 assert page.locator('.mapToolbar').evaluate('el=>el.scrollWidth<=el.clientWidth')
 assert page.locator('.seatMap').evaluate('el=>el.scrollWidth<=el.clientWidth')
 assert page.locator('[aria-label="Section"] option').count()==22
 if engine=='chromium':
  client=page.context.new_cdp_session(page)
  def touch(typ,pts):client.send('Input.dispatchTouchEvent',{'type':'touch'+typ,'touchPoints':[{'x':x,'y':y,'id':j+1,'radiusX':2,'radiusY':2} for j,(x,y) in enumerate(pts)]})
  touch('Start',[(120,350),(215,350)])
  for i in range(1,11):touch('Move',[(120-6*i,350),(215+7*i,350)])
  touch('End',[])
  snap('pinch')
  d=dims();print('PINCH',d,count(),flush=True)
  assert d[1]>2*d[0] and count()==6
  touch('Start',[(150,450)])
  for i in range(1,11):touch('Move',[(150+6*i,450-12*i)])
  touch('End',[])
  page.wait_for_timeout(120)
  drag=dims()
  print('DRAG',drag,count(),flush=True)
  assert drag[2]<d[2] and drag[3]>d[3] and count()==6
  tap('Fit section')
  page.wait_for_timeout(250)
  assert dims()==[w,w,0,0]
 tap('Enlarge seats')
 snap('zoom')
 assert dims()[1]==2*w
 tap('Shrink seats')
 page.wait_for_timeout(320)
 assert dims()==[w,w,0,0]
 page.locator('[aria-label="Jump to row"]').select_option('19')
 snap('jump')
 assert dims()[3]>100
 page.locator('select[aria-label="Section"]').select_option('105A')
 page.wait_for_timeout(100)
 assert dims()==[w,w,0,0]
 assert count()==0
 page.locator('select[aria-label="Section"]').select_option('107B')
 tap('Row 6, seat 9')
 assert count()==5
 tap('Row 7, seat 4')
 assert count()==6
 assert 'No seat price listed' in page.locator('.mapStatus').inner_text()
 assert not page.locator('.useSeats b').count()
 tap('Remove 107B-7-4')
 assert count()==5
 tap('Row 7, seat 4')
 for n in [1,2,3]:tap('Row 8, seat '+str(n))
 assert count()==8
 assert 'limit reached' in page.locator('.mapStatus').inner_text()
 snap('many')
 page.locator('.useSeats').tap()
 assert page.locator('.orderSeats button').count()==8
 assert ['107B','7','4'] in [c.locator('b').all_inner_texts() for c in page.locator('.orderTicket').all()]
 page.reload(wait_until='domcontentloaded')
 page.wait_for_selector('.ready')
 tap('My Tickets')
 open_order(page)
 page.wait_for_selector('.eventDetails')
 assert page.locator('.orderSeats button').count()==8
 tap('View seat map')
 page.wait_for_selector('.seatMap[open]')
 tap('Reset')
 assert count()==6
 tap('Close seat map')
 assert page.locator('.orderSeats button').count()==8
 assert not errs,errs
 print(engine,w,'map checks passed')
 b.close()
