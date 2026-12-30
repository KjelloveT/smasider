# SPDX-License-Identifier: GPL-3.0-only
"""Start tests/serve.py on port 8181. Pass viewport width as the first argument."""
from puzzle_move import follow_suggestion
from playwright.sync_api import sync_playwright,expect
import os,sys,json
from pathlib import Path
base='http://127.0.0.1:8181/sjakk/'
Path('proof').mkdir(exist_ok=True)
errors=[]
def click(q): p.locator(q).first.click()
def btn(t):p.get_by_role('button',name=t,exact=True).first.click()
def enter(m):click('[data-open='+m+']')
def move(code):
 for sq in [code[:2],code[2:4]]:click('#board [data-square='+sq+']')
def snap(id):
 p.evaluate('scrollTo(0,0)')
 p.wait_for_timeout(180)
 p.screenshot(path=f'proof/{id}-{width}.jpg',quality=88,full_page=True)
 print(id,p.locator('#move-status').text_content()[:98],p.evaluate("document.documentElement.scrollWidth-innerWidth"))
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
def state():return p.evaluate("VyrdepilStorage.getGameState('sjakk')")
def filt(g,l,c):
 if not p.locator('#setup details').evaluate('e=>e.open'):click('#setup summary')
 for i,v in enumerate([g,l,c]):p.locator('#setup select').nth(i).select_option(v)
 btn('Bruk vala')
def solve():
 for i in range(14):
  if p.get_by_text('Neste nøtt',exact=True).count():return
  click('#primary-actions button:has-text("Hint")')
  if i%4==3:follow_suggestion(p)
 raise AssertionError('solution')
def contrast(i):
 loc=p.locator('.fork-grid button').nth(i)
 expect(loc).to_have_attribute('aria-pressed','true')
 def check(state):
  p.wait_for_timeout(180)
  data=loc.evaluate('''b=>{
   const lum=css=>css.match(/[0-9.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
   const s=getComputedStyle(b),bg=lum(s.backgroundColor);
   return [b,b.querySelector("small")].map(e=>{const fg=lum(getComputedStyle(e).color);return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)})
  }''')
  assert min(data)>=4.5,(i,state,data)
  print('Contrast',i,state,min(data))
 p.mouse.move(0,0)
 loc.evaluate('e=>e.blur()')
 check('default')
 loc.hover()
 assert loc.evaluate("e=>e.matches(':hover')")
 check('hover')
 if i==1:p.screenshot(path=f'proof/hover-{width}.jpg',full_page=True)
 p.mouse.down()
 assert loc.evaluate("e=>e.matches(':active')")
 check('active')
 p.mouse.up()
 p.mouse.move(0,0)
 loc.focus()
 p.keyboard.press('Shift+Tab')
 p.keyboard.press('Tab')
 expect(loc).to_be_focused()
 assert loc.evaluate("e=>e.matches(':focus-visible') && getComputedStyle(e).outlineStyle!=='none'")
 check('keyboard')

def test():
 enter('openings')
 p.locator('.portal input').fill('Dronninggambit')
 btn('Sjå teorien')
 snap('01-start')
 btn('Neste trekk');btn('Neste trekk')
 assert p.locator('.fork-grid button').count()==5
 snap('02-greiner')
 for i in [1,2,3,4,0]:
  p.locator('.fork-grid button').nth(i).click()
  contrast(i)
  if i in [1,2]:snap('03-slavisk' if i==1 else '04-akseptert')
  btn('Neste trekk');btn('Førre trekk')
 btn('Øv sjølv')
 assert not p.locator('#board .board-arrows path').count() and not p.locator('#pilot button').count()
 move('c2c4');btn('Sjå teorien');btn('Øv sjølv');move('c2c4')
 assert 'frå c7' in p.locator('#move-status').text_content()
 snap('05-respons')
 enter('home');enter('training');snap('06-planar')
 p.get_by_text('To vegar til tårnmatt',exact=False).first.click()
 move('c6c7');snap('07-tarn');move('e2a2')
 expect(p.locator('#move-status')).to_contain_text('klarte')
 enter('home');enter('training');p.get_by_text('Bygg ly for kongen',exact=False).first.click()
 move('f1c4');snap('08-ly');move('e1g1')
 expect(p.locator('#move-status')).to_contain_text('klarte')
 enter('home')
 p.evaluate("""ids=>{const s=VyrdepilStorage.getGameState('sjakk');Object.assign(s.completed,Object.fromEntries(['a1',...ids].map(x=>[x,2])));VyrdepilStorage.setGameState('sjakk',s)}""",[x['id'] for x in json.load(open(Path(__file__).resolve().parents[1]/'data/notter-ekstra.json'))['puzzles'][:620]])
 p.reload();expect(p.locator('#offline')).to_have_text('Klar utan nett',timeout=35000)
 ctx.set_offline(True);enter('puzzles')
 p.wait_for_selector('#work');filt('','deep','b')
 expect(p.locator('#setup')).to_contain_text('Ingen lokale')
 snap('09-utan-nett')
 ctx.set_offline(False);p.wait_for_selector('#work',timeout=45000)
 first=state()['stream']['current']
 expect(p.locator('.bank-status')).to_have_text('30 108 nøtter klare utan nett',timeout=120000)
 assert state()['stream']['current']==first
 assert not p.locator('#setup button:has-text("Hent")').count()
 assert int(p.locator('#progress').text_content().split()[-1])>=1600
 click('#setup summary');snap('10-nivaa')
 filt('1','start','w');p.wait_for_selector('#work')
 ids=[]
 for i in range(13):
  uid=state()['stream']['current'];assert uid not in ids;ids.append(uid)
  solve()
  if i==6:snap('11-neste')
  btn('Neste nøtt')
 p.reload();enter('puzzles');p.wait_for_selector('#work')
 s=state();assert s['stream']['current'] not in ids and len(s['completed'])>=635 and s['completed']['a1']['level']==2
 assert all(uid in s['completed'] for uid in ids)
 solve();p.reload();enter('puzzles');p.wait_for_selector('#work')
 assert state()['completed'][s['stream']['current']] and len(state()['completed'])>=636
 filt('taktikk-gaffel','start','b');expect(p.locator('#setup')).to_contain_text('Ingen lokale')
 filt('taktikk-gaffel','deep','b');p.wait_for_selector('#work')
 assert '2 nøtter' in p.locator('#setup').inner_text()
 btn('Hopp over');btn('Hopp over')
 snap('12-alle')
 btn('Øv ein gong til');p.wait_for_selector('#work')
 filt('taktikk-gaffel','mid','w');p.wait_for_selector('#work')
 ctx.set_offline(True);p.reload();enter('puzzles');p.wait_for_selector('#work')
 expect(p.locator('.bank-status')).to_have_text('30 108 nøtter klare utan nett',timeout=60000)
 assert 1000<=int(p.locator('#progress').text_content().split()[-1])<1600
 print('OK',width,errors);assert not errors
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('SJAKK_CHROMIUM'),args=['--no-sandbox'])
 width=int(sys.argv[1])
 ctx=b.new_context(viewport={'width':width,'height':844 if width<700 else 940},has_touch=width<700,reduced_motion='reduce')
 p=ctx.new_page();p.set_default_timeout(7000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 ctx.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') and not r.url.startswith('http://127.0.0.1:8181/') else None)
 p.goto(base);expect(p.locator('#offline')).to_have_text('Klar utan nett',timeout=35000)
 try:test()
 finally:print(errors)
