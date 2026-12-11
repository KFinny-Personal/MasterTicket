"""Browser Back dismisses only the topmost layer, preserving the underlying screen."""
import os
from playwright.sync_api import sync_playwright, expect

url=os.getenv('URL','http://127.0.0.1:43574/Ticketmaster/')
engine=os.getenv('ENGINE','webkit')
with sync_playwright() as pw:
    b=getattr(pw,engine).launch()
    p=b.new_page(viewport={'width':430,'height':932},has_touch=True,is_mobile=True,device_scale_factor=3,reduced_motion="reduce")
    p.set_default_timeout(10500)
    errors=[]
    p.on('pageerror',lambda err: errors.append(str(err)))
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_selector('.ready')
    def tap(label):
        p.get_by_role('button',name=label,exact=True).first.tap()
    def dismiss(still):
        p.wait_for_selector('dialog[open]')
        p.go_back()
        expect(p.locator('dialog[open]')).to_have_count(0)
        expect(p.locator(still).first).to_be_visible()
        assert p.url==url
    tap('Account')
    tap('Edit Details')
    dismiss('.account')
    tap('My Tickets')
    tap('Transfer')
    dismiss('.seatList')
    tap('Seat map')
    dismiss('.seatList')
    tap('Open ticket 3')
    for control in ('Ticket Info','Apple Wallet preview'):
        tap(control)
        dismiss('.pass')
        expect(p.locator('.ticketSlide:not([inert]) .ticketPosition')).to_have_text('Ticket 3 of 5')
    p.go_back()
    expect(p.locator('.pass')).to_have_count(0)
    p.go_forward()
    expect(p.locator('.ticketSlide:not([inert]) .ticketPosition')).to_have_text('Ticket 3 of 5')
    tap('Back to Upcoming')
    expect(p.locator('.pass')).to_have_count(0)
    tap('Home')
    p.locator('.feature>button').first.tap()
    p.wait_for_selector('.listing')
    for label in ('Filters','5 Tickets','Seat map','Event options'):
        tap(label)
        dismiss('.eventPage')
    p.go_back()
    expect(p.locator('.eventPage')).to_have_count(0)
    tap('My Tickets')
    expect(p.locator('.seatList button')).to_have_count(5)
    assert not errors,errors
    print(engine,'PASS browser Back in edit, action, map, info, wallet, filters, quantity, options, Forward into ticket')
    b.close()
