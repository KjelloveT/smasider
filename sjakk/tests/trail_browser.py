# SPDX-License-Identifier: GPL-3.0-only
"""Run with tests/serve.py and SJAKK_CHROMIUM pointing at Chromium."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os, re
url="http://127.0.0.1:8173/sjakk/"
out=Path(os.getenv("SJAKK_TEST_OUTPUT","/tmp/sjakk-ui"))
out.mkdir(exist_ok=True)
errors=[]
def page(width):
    p=b.new_page(viewport={"width":width,"height":900 if width>700 else 844}, reduced_motion="reduce", has_touch=width<700)
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("request",lambda r:errors.append(r.url) if r.url.startswith("http") and not r.url.startswith("http://127.0.0.1:8173/") else None)
    p.set_default_timeout(20000)
    p.goto(url.split('/sjakk/')[0]+'/',timeout=45000)
    p.locator('a[href="sjakk/index.html"]').first.click()
    expect(p.locator('#board .square')).to_have_count(64)
    expect(p.locator('#offline')).to_have_text('Klar utan nett',timeout=45000)
    return p
def click(q):
    p.locator(q).first.click()
def text(name):
    p.get_by_text(name,exact=True).first.click()
def home():
    click('[data-open=home]')
def enter(mode):
    click('[data-open='+mode+']')
def square(name):
    click('#board [data-square='+name+']')
def hint():
    click('#primary-actions button:has-text("Hint")')
def state():
    return p.evaluate("VyrdepilStorage.getGameState('sjakk')")
def snap(title):
    p.evaluate('scrollTo(0,0)')
    p.wait_for_timeout(220)
    p.screenshot(path=out/f"{p.viewport_size['width']}-{title}.jpg",quality=87,full_page=True)
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),title
def form(side='local',clock='0'):
    enter('play')
    p.get_by_label("Motspelar").select_option(side)
    click(f'input[name=clock][value="{clock}"]')
def run(width):
    global p
    p=page(width)
    print('width',width,flush=True)
    snap('01-start')
    enter('map')
    snap('02-kart')
    assert p.locator('.landscape button').count()==8
    click('.landscape button')
    snap('03-verda')
    click('.steps button')
    snap('04-oppdrag')
    text('Sjå døme')
    text('Vis resultatet')
    text('Prøv sjølv')
    square('b2')
    snap('05-feil')
    hint();hint()
    assert p.locator('[data-guide=file]').count()==8
    hint()
    assert p.locator('[data-guide=meet]').get_attribute('data-square')=='a1'
    snap('06-hint')
    square('a1')
    message=p.locator('#move-status').inner_text()
    assert 'klarte' in message
    before=state()
    square('h3')
    assert state()==before and p.locator('#move-status').inner_text()==message
    snap('07-rett')
    if width==390:
        i_step=0
        for squares,shape,expected in [('h8','file',set('h'+i for i in '12345678')),('b3 c3 d3 e3','rank',set(i+'3' for i in 'abcdefgh')),('f2 f3 f4 f5','file',set('f'+i for i in '12345678')),('b2 c3 d4 e5','diagonal',set(f'{i}{j}' for j,i in enumerate('abcdefgh',1)))]:
            text('Prøv i ei ny stilling')
            for sq in ['f3','h1 h8','c6 d6 e6 f6 g6','c3 c4 c5 c6 c7'][i_step].split():square(sq)
            i_step+=1
            text('Neste oppdrag');hint();hint()
            for i in range(2):
                actual=p.locator('[data-guide='+shape+']').evaluate_all('cells=>cells.map(c=>c.dataset.square)')
                assert set(actual)==expected,(shape,actual)
                text('Snu brettet')
            for sq in squares.split():square(sq)
    home()
    enter('openings')
    p.wait_for_selector('.family')
    assert p.locator('.family').count()==28
    snap('08-opningar')
    p.locator('.portal input').fill('Dronninggambit')
    click('.family button')
    p.wait_for_selector('#work')
    snap('09-plan')
    text('Øv sjølv')
    hint()
    home()
    form('machine','3+2')
    snap('10-klokke')
    p.get_by_label('Motspelar').select_option('local')
    text('Start partiet')
    square('e2');square('e4')
    snap('11-spel')
    home()
    click('#settings')
    snap('12-innstillingar')
    click('#close-dialog')
    enter('puzzles')
    p.wait_for_selector('#work')
    hint()
    snap('13-notter')
    home();enter('boards')
    snap('14-tavleval')
    click('.steps button');snap('15-tavle')
    home();enter('training')
    snap('16-fordjuping')
    click('.steps button');hint()
    home();click('#last-game')
    snap('17-parti')
    click('.steps button')
    snap('18-analyse')
    assert not errors,errors
    p.close()

with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv("SJAKK_CHROMIUM"),args=['--no-sandbox'])
    for size in [390,1280,320]:run(size)
    p=page(390)
    enter('map');click('.trail-next button')
    bank=p.evaluate("""async()=>{
        const {lessons}=await import('/sjakk/js/lessons.mjs');
        const {course,checks}=await import('/sjakk/js/progresjon.mjs');
        const {Exercise}=await import('/sjakk/js/exercises.mjs');
        const actions=l=>l.squares||[new Exercise(l).answers()[0]];
        return lessons.map(l=>[l.id,actions(l),actions(course(l).task),checks[l.id]]);
    }""")
    p.context.set_offline(True)
    def play(actions):
        for code in actions:
            square(code[:2])
            if len(code)>2:square(code[2:4])
            if len(code)>4:text(dict(q='dronning',r='tårn',n='springar',b='løpar')[code[4]])
    for i,(key,first,second,quiz) in enumerate(bank):
        if i==5:text('Snu brettet')
        text('Sjå døme');text('Vis resultatet')
        if key=='gaffel':assert p.locator('#board .board-arrows path').count()==2
        text('Prøv sjølv')
        if key=='gaffel':
            play(['e3d5']);expect(p.locator('#move-status')).to_contain_text('ikkje tårnet')
            text('Prøv att')
        play(first)
        if key=='gaffel':play(['f5h6'])
        assert key not in state()['completed']
        text('Prøv i ei ny stilling')
        assert not p.locator('#board .board-arrows path').count()
        play(second)
        if key=='gaffel':
            play(['e5g6']);text('Prøv motspelet');play(['g6f5'])
        if quiz:
            text('Forklar kvifor');text(quiz[2])
            assert key not in state()['completed']
            text(quiz[1])
        assert key in state()['completed'],key
        print(i+1,key,flush=True)
        if i<39:click('#primary-actions button')
    assert len(state()['completed'])==40
    p.reload();p.wait_for_selector('#continue')
    assert len(state()['completed'])==40
    for i,first in enumerate(['a2a3','b2b3','c2c3','d2d3','e2e3','f2f3','g2g3','h2h3','a2a4','b2b4','c2c4']):
        form();text('Start partiet')
        for move in (first,'e7e5','g1f3'):
            square(move[:2]);square(move[2:])
        home()
        assert len(state()['games'])==min(10,i+1)
    p.reload();p.wait_for_selector('#last-game')
    games=state()['games']
    assert len(set(games))==10 and 'c4' in games[0] and 'b3' in games[-1]
    p.evaluate("""() => VyrdepilStorage.setGameState('sjakk',{version:2,remember:true,rememberGame:true,completed:{a1:2},last:'a1',lastGame:VyrdepilStorage.getGameState('sjakk').games[0]})""")
    p.reload();p.wait_for_selector('#last-game')
    click('#continue');home()
    assert state()['completed']['a1']['level']==2 and len(state()['games'])==1
    click('#settings')
    for k in ('framgang','partihistorikk'):
        text('Slett '+k);text('Stadfest sletting av '+k)
    click('#close-dialog');p.reload();p.wait_for_selector('#home')
    assert not state()['games'] and not state()['completed']
    assert not errors,errors
    print('OK: 40, ten games, reload, migration and deletion')
