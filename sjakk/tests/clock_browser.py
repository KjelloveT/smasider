# SPDX-License-Identifier: GPL-3.0-only
"""Clock controls and ephemeral storage in a fresh browser profile."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv('SJAKK_CHROMIUM'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw new DOMException("Storage blocked","SecurityError")}})""")
    p.goto('http://127.0.0.1:8173/sjakk/')
    p.locator('[data-open=map]').click()
    p.locator('.trail-next button').click()
    p.locator('[data-square=a1]').press('Enter')
    expect(p.locator('#move-status')).to_contain_text('klarte')
    p.locator('[data-open=home]').click()
    expect(p.locator('#continue')).to_be_visible()
    p.locator('.vp-storage-warning button').last.click()
    p.locator('#settings').click()
    expect(p.locator('#dialog-body')).to_contain_text('berre denne økta')
    p.get_by_label('Sterkare kontrast på brettet').check()
    p.locator('#close-dialog').click()
    for name in ['0','1+0','2+1','3+0','3+2','5+0','5+3','10+0','10+5','15+10','30+0','custom']:
        p.locator('[data-open=play]').click()
        p.get_by_label('Motspelar').select_option('local')
        radio=p.locator(f'input[name=clock][value="{name}"]')
        radio.press('Space')
        expect(radio).to_be_checked()
        if name=='custom':
            p.get_by_label('Minutt per side').fill('7')
            p.get_by_label('Sekund etter trekk').fill('13')
        p.get_by_text('Start partiet',exact=True).press('Enter')
        expect(p.locator('#board')).to_have_class('high-contrast')
        if name=='0':expect(p.locator('#bottom-clock')).to_be_hidden()
        else:
            base,bonus=map(int,('7+13' if name=='custom' else name).split('+'))
            expect(p.locator('#top-clock')).to_contain_text(str(base)+':00')
            p.locator('[data-square=e2]').press('Enter')
            p.keyboard.press('ArrowUp');p.keyboard.press('ArrowUp');p.keyboard.press('Enter')
            value=p.locator('#bottom-clock').inner_text().split(' · ')[1]
            m,s=map(int,value.split(':'))
            assert 0 <= base*60 + bonus - (60*m+s) <= 3,(name,value)
        p.locator('[data-open=home]').click()
    assert not errors,errors
    print('OK: 12 tidsval, tastatur, tillegg, kontrast og økt med sperra lagring')
