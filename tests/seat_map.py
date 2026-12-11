from playwright.sync_api import sync_playwright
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
 page.wait_for_selector('.eventDetails')
 tap('Seat map')
 page.wait_for_selector('.seatMap[open]')
 snap('base')
 assert page.locator('.dot').count()==559 and count()==5
 assert page.locator('.useSeats b').inner_text()=='$686.20'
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
  assert d[1]>2*d[0] and count()==5
  touch('Start',[(150,450)])
  for i in range(1,11):touch('Move',[(150+6*i,450-12*i)])
  touch('End',[])
  page.wait_for_timeout(120)
  drag=dims()
  print('DRAG',drag,count(),flush=True)
  assert drag[2]<d[2] and drag[3]>d[3] and count()==5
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
 tap('Row 2, seat 2')
 assert count()==4
 tap('Row 3, seat 1')
 assert count()==5
 assert 'No seat price listed' in page.locator('.mapStatus').inner_text()
 assert not page.locator('.useSeats b').count()
 tap('Remove 107B-3-1')
 assert count()==4
 tap('Row 3, seat 1')
 for n in [6,7,8,9]:tap('Row 2, seat '+str(n))
 assert count()==8
 assert 'limit reached' in page.locator('.mapStatus').inner_text()
 snap('many')
 page.locator('.useSeats').tap()
 assert page.locator('.orderSeats button').count()==8
 assert ['107B','3','1'] in [c.locator('b').all_inner_texts() for c in page.locator('.orderTicket').all()]
 page.reload(wait_until='domcontentloaded')
 page.wait_for_selector('.ready')
 tap('My Tickets')
 page.wait_for_selector('.eventDetails')
 assert page.locator('.orderSeats button').count()==8
 tap('Seat map')
 page.wait_for_selector('.seatMap[open]')
 tap('Reset')
 assert count()==5
 tap('Close seat map')
 assert page.locator('.orderSeats button').count()==8
 assert not errs,errs
 print(engine,w,'map checks passed')
 b.close()
