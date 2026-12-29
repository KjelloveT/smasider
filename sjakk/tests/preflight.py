# SPDX-License-Identifier: GPL-3.0-only
"""Regression tests for Azure-shaped missing assets and service-worker upgrades."""
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import json
import os

from playwright.sync_api import expect, sync_playwright

root = Path(os.environ.get('SJAKK_TEST_ROOT', '.')).resolve()
config = json.loads((root / 'staticwebapp.config.json').read_text())
exclude = set(config['navigationFallback']['exclude'])
assert '/sjakk/*' not in exclude and '/sjakk/' not in exclude
assert {'/sjakk/data/*', '/sjakk/vendor/*', '/sjakk/js/*', '/sjakk/pakke.js'} <= exclude

motor = '/sjakk/vendor/stockfish-19.0.2/stockfish-19-lite-single.wasm'
puzzles = '/sjakk/data/notter.json'
state = {'version': None, 'path': None, 'fault': None}

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.mjs': 'text/javascript', '.wasm': 'application/wasm'}

    def log_message(self, *_):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        for name, value in config['globalHeaders'].items():
            self.send_header(name, value)
        super().end_headers()

    def payload(self, content, mime, status=HTTPStatus.OK):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == state['path']:
            if state['fault'] == 'missing':
                self.send_error(404)
            elif state['fault'] == 'html':
                self.payload((root / 'index.html').read_bytes(), 'text/html')
            elif state['fault'] == 'mime':
                self.payload((root / path[1:]).read_bytes(), 'text/plain')
            return
        if state['version'] and path in ['/sjakk/sw.js', '/sjakk/pakke.js']:
            body = (root / path[1:]).read_text()
            if path.endswith('/pakke.js'):
                body = body.replace('vyrdepil-sjakk-', 'vyrdepil-sjakk-test-' + state['version'] + '-')
            self.payload((body + '\n// ' + state['version']).encode(), 'text/javascript')
            return
        super().do_GET()

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:' + str(server.server_port)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('SJAKK_CHROMIUM'), args=['--no-sandbox'])
    for path, fault in [(motor, 'missing'), (motor, 'html'), (motor, 'mime'),
                        (puzzles, 'missing'), (puzzles, 'html'), (puzzles, 'mime')]:
        state.update(version=None, path=path, fault=fault)
        context = browser.new_context()
        page = context.new_page()
        page.goto(base + '/sjakk/')
        expected = 'Motoren manglar' if path == motor else 'Fråkopla pakke manglar'
        expect(page.locator('#offline')).to_contain_text(expected, timeout=35000)
        assert page.locator('#offline').inner_text().strip() != 'Klar utan nett'
        if path == motor:
            page.close()
            context.set_offline(True)
            page = context.new_page()
            page.goto(base + '/sjakk/')
            expect(page.locator('#offline')).to_contain_text('Motoren manglar', timeout=15000)
            page.locator('[data-open=play]').click()
            page.get_by_label('Motspelar').select_option('local')
            page.get_by_role('button', name='Start partiet').click()
            page.locator('[data-square=e2]').click()
            page.locator('[data-square=e4]').click()
            expect(page.locator('[data-square=e4]')).to_have_attribute('aria-label', 'e4, kvit bonde')
        context.close()
        print('Kald feil kontrollert:', path, fault)

    for index, (path, fault) in enumerate([(motor, 'html'), (puzzles, 'mime')]):
        state.update(version=None, path=None, fault=None)
        context = browser.new_context()
        page = context.new_page()
        page.goto(base + '/')
        link = page.locator('a[href="sjakk/index.html"]').first
        link.click()
        expect(page.locator('#offline')).to_have_text('Klar utan nett', timeout=35000)
        old = page.evaluate('''async withDaily => {
            const names = await caches.keys();
            if (!withDaily || names.includes('vyrdepil-dagens-v1')) return names.sort();
            for (let i = 0; i < 40; i++) {
                await new Promise(resolve => setTimeout(resolve, 100));
                const updated = await caches.keys();
                if (updated.includes('vyrdepil-dagens-v1')) return updated.sort();
            }
            return names.sort();
        }''', (root / 'dagens-cache.js').exists())
        assert sum(name.startswith('vyrdepil-sjakk-') for name in old) == 1
        if (root / 'dagens-cache.js').exists():
            assert 'vyrdepil-dagens-v1' in old
        state.update(version=str(index), path=path, fault=fault)
        page.evaluate("""async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            await registration.update();
            const installing = registration.installing;
            if (installing && installing.state !== 'redundant') await new Promise((resolve, reject) => {
                installing.addEventListener('statechange', () => {
                    if (installing.state === 'redundant') resolve();
                    if (installing.state === 'installed') reject(new Error('Ufullstendig pakke vart installert'));
                });
            });
        }""")
        assert page.evaluate('caches.keys().then(names => names.sort())') == old
        page.close()
        context.set_offline(True)
        page = context.new_page()
        page.goto(base + '/sjakk/')
        expect(page.locator('#offline')).to_have_text('Klar utan nett', timeout=35000)
        page.locator('[data-open=boards]').click()
        page.locator('.steps button').first.click()
        expect(page.locator('.board-ranks')).to_have_text('87654321')
        expect(page.locator('.board-files')).to_have_text('abcdefgh')
        page.get_by_role('button', name='Snu brettet').click()
        expect(page.locator('.board-ranks')).to_have_text('12345678')
        expect(page.locator('.board-files')).to_have_text('hgfedcba')
        assert page.locator('.board-files').bounding_box()['y'] >= page.locator('#board').bounding_box()['y'] + page.locator('#board').bounding_box()['height'] - 1
        context.close()
        print('Komplett cache bevart etter avvist oppdatering:', path, fault)
server.shutdown()
