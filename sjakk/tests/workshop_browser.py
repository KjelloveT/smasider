# SPDX-License-Identifier: GPL-3.0-only
import os
import sys
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8173").rstrip("/")
errors, external = [], []

def click_move(page, origin, target):
    page.locator(f'#board [data-square="{origin}"]').click()
    page.locator(f'#board [data-square="{target}"]').click()

def begin(page):
    page.get_by_role('button',name='Start repetisjon').click()
    expect(page.locator('#turn-text')).to_contain_text('trekkjer')

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get("SJAKK_CHROMIUM"),args=["--no-sandbox"])
    context=browser.new_context(viewport={'width': 390,'height': 900}, has_touch=True)
    context.on('request',lambda request: external.append(request.url) if urlparse(request.url).netloc!=urlparse(base).netloc else None)
    page=context.new_page()
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(base + '/')
    page.locator('a[href="sjakk/index.html"]').first.click()
    expect(page.locator('#offline')).to_have_text('Klar utan nett',timeout=35000)
    page.locator('[data-open=openings]').click()
    page.locator('.family button').first.click()
    page.locator('#setup summary').first.click()
    expect(page.locator('.opening-explanation')).to_contain_text('Italiensk')
    assert page.locator('#board .board-arrows path').count() == 1
    begin(page)
    observed=[]
    for index,(reply, origin, target) in enumerate([('Bc5','d2','d3'),('Nf6','f3','g5'),('Be7','d2','d4')]):
        click_move(page,'f1','c4')
        expect(page.locator('#move-status')).to_contain_text('Bra!')
        observed.append(reply)
        if index < 2:
            variant, threat, square, piece = [
                ('Giuoco Piano', 'f2', 'c5', 'løpar'),
                ('to springarar', 'e4', 'f6', 'springar')
            ][index]
            expect(page.locator('#move-status')).to_contain_text(variant)
            expect(page.locator('#move-status')).to_contain_text(threat)
            expect(page.locator(f'#board [data-square="{square}"]')).to_have_attribute(
                'aria-label', f'{square}, svart {piece}')
        if index == 0:
            click_move(page,'g2','g4')
            expect(page.locator('#move-status')).to_contain_text('Fallgruve')
            expect(page.locator('#board [data-square="g2"]')).to_have_attribute('aria-label','g2, kvit bonde')
            for hint in range(1,5):
                page.get_by_role('button',name=f'Hint {hint} av 4').click()
                if hint == 1:
                    expect(page.locator('#move-status')).to_contain_text('frå c5 mot f2')
            expect(page.locator('#move-status')).to_contain_text('d3')
            expect(page.locator('#move-status')).to_contain_text('c3')
        if index == 1:
            page.get_by_role('button', name='Hint 1 av 4').click()
            expect(page.locator('#move-status')).to_contain_text('f6 trugar e4')
            page.get_by_role('button', name='Hint 2 av 4').click()
            page.get_by_role('button', name='Hint 3 av 4').click()
            page.get_by_role('button', name='Hint 4 av 4').click()
            expect(page.locator('#move-status')).to_contain_text('Ng5')
        click_move(page,origin,target)
        expect(page.get_by_role('button',name='Neste repetisjon')).to_be_visible()
        if index != 2:
            page.get_by_role('button',name='Neste repetisjon').click()
    assert len(set(observed)) == 3
    assert page.evaluate("VyrdepilStorage.getGameState('sjakk').openingRounds['opning-italiensk-w']") == 3

    page.get_by_role('button',name='Innstillingar').click()
    assert not page.get_by_label('Hugs framgang på denne eininga').count()
    page.get_by_role('button',name='Lukk',exact=True).click()
    page.get_by_label('Søk etter opning, variant eller ECO').fill('Berlin')
    expect(page.get_by_label('Opning i verkstaden')).to_have_value('spansk')
    page.get_by_label('Di side i opningsøvinga').select_option('b')
    page.get_by_label('Motspel').select_option('berlin')
    begin(page)
    expect(page.locator('#turn-text')).to_have_text('Svart trekkjer.')
    click_move(page,'g8','f6')
    expect(page.locator('#move-status')).to_contain_text('Rokade')
    click_move(page,'f6','e4')
    expect(page.get_by_role('button',name='Neste repetisjon')).to_be_visible()
    assert page.evaluate("VyrdepilStorage.getGameState('sjakk').openingRounds['opning-spansk-b-berlin']") == 1
    page.close()

    context.set_offline(True)
    page=context.new_page()
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(base + '/sjakk/')
    expect(page.locator('#offline')).to_have_text('Klar utan nett',timeout=35000)
    page.locator('[data-open=openings]').click()
    page.locator('.family button').first.click()
    page.locator('#setup summary').first.click()
    page.get_by_label('Søk etter opning, variant eller ECO').fill('Dronninggambit')
    page.get_by_label('Motspel').select_option('avslege')
    page.get_by_role('button',name='Øv sjølv').click()
    click_move(page,'c2','c4')
    click_move(page,'b1','c3')
    page.get_by_role('button',name='Neste repetisjon').click()
    click_move(page,'c2','c4')
    click_move(page,'g1','f3')
    expect(page.get_by_role('button',name='Neste repetisjon')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not external,external
    assert not errors,errors
    print('Giuoco Piano (c5→f2), to springarar (f6→e4), tre italienske motspel, to godtekne linjer, fire hint, fallgruve, svart Berlin, automatisk framgang og fråkopla verkstad stadfesta.')
