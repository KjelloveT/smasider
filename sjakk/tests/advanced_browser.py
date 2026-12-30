# SPDX-License-Identifier: GPL-3.0-only
import io
import os
import sys
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8173").rstrip("/")
external = []
errors = []
full_requests = set()

def watch_request(request):
    if urlparse(request.url).netloc != urlparse(base).netloc:
        external.append(request.url)
    if "stockfish-19.0.2-full/" in request.url:
        full_requests.add(urlparse(request.url).path)

def square(page, coord):
    return page.locator(f'#board [data-square="{coord}"]')

def move(page, origin, target):
    square(page, origin).click()
    square(page, target).click()

def home(page):
    page.locator('#activity [data-open="home"]').click()

def start(page, name):
    if name in ('teacher','import'):
        page.locator('[data-open=boards]').click()
        page.locator('.steps button').nth(0 if name=='teacher' else 3).click()
        return
    if name=='learn':
        page.locator('[data-open=map]').click()
        page.locator('.trail-next button').click()
        return
    page.locator(f'#home [data-open="{name}"]').click()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("SJAKK_CHROMIUM"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 1100, "height": 820}, accept_downloads=True)
    context.on('request', watch_request)
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/')
    page.locator('a[href="sjakk/index.html"]').first.click()
    expect(page.locator('#offline')).to_have_text('Klar utan nett', timeout=35000)
    assert not full_requests, full_requests

    start(page, 'import')
    page.get_by_label('FEN eller PGN').fill(
        '[White "Privat namn"]\n\n1. f3 (1. d4 d5 (1... Nf6)) e5 2. g4 Nc6 3. a3 Qh4#'
    )
    page.get_by_role('button', name='Opne på brettet').click()
    page.get_by_role('button', name='Opne med variantar').click()
    page.get_by_role('button', name='Finn vendepunkt').click()
    expect(page.get_by_role('heading', name='Vendepunkt')).to_be_visible(timeout=35000)
    assert page.get_by_role('button', name='Prøv att før', exact=False).count() >= 2
    for _ in range(6):
        page.get_by_role('button', name='Førre trekk').click()
    page.get_by_role('button', name='d4', exact=True).click()
    expect(square(page, 'd4')).to_have_attribute('aria-label', 'd4, kvit bonde')
    page.get_by_role('button', name='Nf6', exact=True).click()
    expect(square(page, 'f6')).to_have_attribute('aria-label', 'f6, svart springar')
    with page.expect_download() as download:
        page.locator('#tools summary').click(); page.get_by_role('button', name='Last ned PGN').click()
    data = download.value.path().read_text()
    assert 'Privat namn' not in data and '( 1... Nf6 )' in data
    home(page)

    start(page, 'openings')
    page.get_by_label('Eg vil øve med').select_option('b')
    page.get_by_text('Med rettleiing',exact=True).first.click()
    move(page, 'b8', 'c6')
    expect(square(page, 'c4')).to_have_attribute('aria-label', 'c4, kvit løpar')
    expect(page.locator('#turn-text')).to_have_text('Svart trekkjer.')
    home(page); start(page, 'training')
    page.get_by_text('Vel forvandling med omtanke').click()
    move(page, 'c7', 'c8')
    page.get_by_role('button', name='tårn', exact=True).click()
    expect(page.locator('#task-text')).to_contain_text('Steng b-lina')
    move(page,'c8','b8')
    expect(page.locator('#move-status')).to_contain_text('held kongen ved kanten')
    page.locator('#back').click()
    page.evaluate('window.print = () => { window.sjakkPrinted = true; }')
    page.get_by_role('button', name='Skriv ut lærarhefte · sluttspel').click()
    page.wait_for_timeout(300); assert page.evaluate('window.sjakkPrinted')
    assert page.locator('.print-material .print-task').count() == 11
    assert page.locator('.print-material .print-answer h3').count() == 11
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    home(page)

    def full_play(tab):
        start(tab, 'play')
        tab.get_by_label('Motspelar').select_option('full')
        tab.get_by_role('button', name='Start partiet').click()
        expect(tab.locator('#move-status')).to_have_text('Vel brikka du vil flytte, så ruta ho skal til.', timeout=30000)
        move(tab, 'e2', 'e4')
        expect(tab.locator('#moves li')).to_have_count(2, timeout=30000)
        expect(tab.locator('#task-text')).to_contain_text('Stockfish 19 Full')

    full_play(page)
    assert any(path.endswith('.wasm') for path in full_requests), full_requests
    page.close()
    context.set_offline(True)
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    if os.environ.get("SJAKK_THEME") == "1":
        page.goto(base + '/sjakk/')
        expect(page.locator('#offline')).to_have_text('Klar utan nett', timeout=30000)
        # Start online to fetch one chosen theme and verify its explicit opt-in.
        context.set_offline(False)
        start(page, 'puzzles')
        page.locator('#setup summary').first.click()
        page.locator('#setup').get_by_label('Tema').select_option('bakre-rad-matt-2')
        page.get_by_role('button', name='Bruk vala').click()
        expect(page.locator('#setup summary')).to_contain_text('Matt på bakre rad')
        expect(page.locator("#work")).to_be_visible(timeout=20000)
        expect(page.locator("#setup > p")).to_contain_text("3000 nøtter")
        assert len(page.evaluate("""async () => (await Promise.all((await caches.keys()).map(async name =>
            (await (await caches.open(name)).keys()).filter(req => req.url.includes('bakre-rad-matt-2.json')).length)))
            .filter(count => count > 0)""")) >= 1
        page.close()
        context.set_offline(True)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/sjakk/')
        start(page, 'puzzles')
        page.locator('#setup summary').first.click()
        page.locator('#setup').get_by_label('Tema').select_option('bakre-rad-matt-2')
        page.get_by_role('button', name='Bruk vala').click()
        expect(page.locator('#setup summary')).to_contain_text('Matt på bakre rad')
        expect(page.locator("#work")).to_be_visible(timeout=20000)
        expect(page.locator("#setup > p")).to_contain_text("3000 nøtter")
        home(page)
    else:
        page.goto(base + '/sjakk/')
    full_play(page)
    assert not errors, errors
    assert not external, external
    print('Variantimport, minst to vendepunkt, svart opning, underforvandling, lokalt hefte og fullmotor offline er verifiserte.')
