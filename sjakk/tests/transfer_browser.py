# SPDX-License-Identifier: GPL-3.0-only
"""From the catalogue to each plan, through a reply and replay. Use tests/serve.py."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from puzzle_move import follow_suggestion
import os

out=Path(os.getenv('SJAKK_TEST_OUTPUT','/tmp/sjakk-revisjon'))
out.mkdir(exist_ok=True)
base='http://127.0.0.1:8173/'
errors=[]

def button(label):
    p.get_by_role('button', name=label, exact=True).first.click()

def act(move):
    for square in [move[:2],move[2:4]]:
        p.locator('#board [data-square='+square+']').click()
    if len(move)>4:
        button({'q':'dronning','r':'tårn'}[move[4]])

def shot(name):
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.locator('#activity').screenshot(path=out/f'{width}-{name}.png', animations='disabled')

def enter(mode):
    p.locator('#home [data-open='+mode+']').click()

def home():
    p.locator('#activity [data-open=home]').click()

with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv('SJAKK_CHROMIUM'),args=['--no-sandbox'])
    for width in [390,1280]:
        p=b.new_page(viewport={'width':width,'height':930},has_touch=width==390,reduced_motion='reduce')
        p.set_default_timeout(8000)
        p.on('pageerror', lambda e:errors.append(str(e)))
        p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') and not r.url.startswith(base) else None)
        p.goto(base)
        p.locator('a[href="sjakk/index.html"]').first.click()
        expect(p.locator('#offline')).to_have_text('Klar utan nett',timeout=35000)
        enter('map')
        p.locator('.landscape button').nth(5).click()
        p.locator('.steps button').first.click()
        button('Sjå døme');button('Vis resultatet');shot('gaffel')
        button('Prøv sjølv');act('e3d5');shot('feil');button('Prøv att')
        act('e3f5');act('f5h6')
        button('Prøv i ei ny stilling');shot('overforing')
        act('d3e5');act('e5g6');button('Prøv motspelet');shot('motspel')
        act('g6f5')
        expect(p.locator('#move-status')).to_contain_text('Bonden på g6')
        home();enter('openings')
        p.locator('.family button').first.click()
        button('Neste trekk');button('Neste trekk');shot('teori')
        p.get_by_label('Vel framhald').select_option(index=1)
        button('Førre trekk');button('Øv sjølv')
        assert not p.locator('.board-arrows path').count()
        home();enter('training')
        plans=p.evaluate("""async()=>{
          const {scenarios,extend}=await import('/sjakk/js/scenarios.mjs');
          const {deeperPositions}=await import('/sjakk/js/training.mjs');
          return [...deeperPositions.map(extend),...scenarios].map(l=>[l.title,l.paths[0]]);
        }""")
        p.context.set_offline(True)
        for title,path in plans:
            if width==1280 and title not in ['Ta direkte opposisjon','To vegar til tårnmatt']: continue
            p.locator('#setup button').filter(has_text=title+' ·').first.click()
            button('Sjå planen')
            if title=='Ta direkte opposisjon':shot('opposisjon')
            button('Neste trekk');button('Førre trekk');button('Øv sjølv')
            assert not p.locator('.board-arrows path').count()
            for move in path[::2]:
                act(move)
            expect(p.locator('#move-status')).to_have_attribute('data-state','success')
            button('Sjå trekka om att');button('Neste trekk');button('Til resultatet')
            expect(p.locator('#move-status')).to_have_attribute('data-state','success')
            print(width,title,flush=True)
            p.locator('#back').click()
        home();enter('puzzles')
        for i in range(4):
            p.locator('#primary-actions button:has-text("Hint")').first.click()
        follow_suggestion(p)
        if not p.get_by_text('Neste nøtt',exact=True).count():
            for i in range(4):p.locator('#primary-actions button:has-text("Hint")').first.click()
            follow_suggestion(p)
        button('Sjå trekka om att');shot('nott');button('Til resultatet');button('Neste nøtt')
        assert not errors,errors
        p.close()
