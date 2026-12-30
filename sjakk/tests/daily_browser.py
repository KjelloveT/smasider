# SPDX-License-Identifier: GPL-3.0-only
"""Run both apps on one origin from an isolated, locally combined deploy tree."""
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit
import os
import re
import sys

from puzzle_move import follow_suggestion
from playwright.sync_api import expect, sync_playwright

root = Path(sys.argv[1]).resolve()
worker_path = "/dagens-cache.js"
daily_asset = "/js/dagens-samling.js?v=3"
faults = {}


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def log_message(self, *_):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()

    def do_GET(self):
        fault = faults.get(self.path)
        if fault == "html":
            body = (root / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif fault == "missing":
            self.send_error(404)
        else:
            super().do_GET()


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
daily_records = "DagensSamling.records()[DagensSamling.today()]"


def active(page, worker):
    page.wait_for_function("url => navigator.serviceWorker?.controller?.scriptURL === url",
                           arg=base + worker, timeout=35000)


def chess_ready(page):
    active(page, "/sjakk/sw.js")
    expect(page.locator("#offline")).to_have_text("Klar utan nett", timeout=35000)


def fresh_page(context):
    page = context.pages[0]
    page.clock.set_fixed_time(datetime.fromisoformat("2027-01-01T18:05:00+00:00"))
    return page


def earn_medal(page):
    page.get_by_role("link", name="Start Talsmia", exact=True).click()
    page.wait_for_function("typeof DagensOppgaver !== 'undefined' && typeof DagensSamling !== 'undefined'")
    expression = page.evaluate("DagensOppgaver.numbers(DagensSamling.today()).witnesses[0]")
    page.get_by_label("Rekneuttrykket ditt").fill(expression)
    page.get_by_role("button", name="Sjekk svaret").click()
    page.get_by_role("link", name="Til Dagens utfordringar", exact=True).click()
    expect(page.get_by_role("link", name="Resultat Talsmia", exact=True)).to_be_visible()
    page.get_by_role("dialog", name="Gratulerer med bronse!").get_by_role("button").click()
    return page.evaluate(daily_records)


def hub_cache(page):
    source = """async prop => {
      const cache = await caches.open('vyrdepil-dagens-v1');
      const earlier = await cache.match(prop);
      return [earlier.headers.get('content-type'), await earlier.text()];
    }"""
    old = page.evaluate(source, daily_asset)
    for fault, status in [("html", 200), ("missing", 404)]:
        faults[daily_asset] = fault
        try:
            obtained = page.evaluate("async path => { const r = await fetch(path); return [r.status, await r.text()]; }", daily_asset)
            assert obtained[0] == status
            if fault == "html":
                assert obtained[1] == old[1]
            assert page.evaluate(source, daily_asset) == old
        finally:
            del faults[daily_asset]


def move(page, notation):
    for square in (notation[:2], notation[2:4]):
        page.locator(f'#board [data-square="{square}"]').click()


def continuous_puzzles(page):
    prompts = []
    for i in range(12):
        prompts.append(page.locator("#task-text").inner_text())
        if i == 11:
            break
        for hint in range(13):
            if page.get_by_role("button", name="Neste nøtt", exact=True).count():
                break
            page.get_by_role("button", name="Hint", exact=False).first.click()
            if hint%4==3:follow_suggestion(page)
        page.get_by_role("button", name="Neste nøtt", exact=True).click()
    assert len(prompts)==12
    assert any("Vinn materiell" in prompt for prompt in prompts), prompts


with sync_playwright() as p:
    settings = dict(executable_path=os.environ.get("SJAKK_CHROMIUM"), args=["--no-sandbox"],
                    viewport={"width": 1280, "height": 930}, timezone_id="Europe/Oslo")
    for first in ["Dagens", "Sjakkstien"]:
        with TemporaryDirectory(prefix="sjakk-dagens-", ignore_cleanup_errors=True) as profile:
            context = p.chromium.launch_persistent_context(profile, **settings)
            page = fresh_page(context)
            page.goto(base + ("/" if first == "Dagens" else "/sjakk/"))
            if first == "Sjakkstien":
                chess_ready(page)
                page.locator(".vp-brand").first.click()
            active(page, worker_path)
            records = earn_medal(page)
            hub_cache(page)
            page.locator('a[href="sjakk/index.html"]').first.click()
            chess_ready(page)
            page.locator('#home [data-open="puzzles"]').click()
            page.locator('#setup summary').first.click()
            page.locator('#setup').get_by_label("Tema").select_option("taktikk-gaffel")
            page.get_by_role("button", name="Bruk vala").click()
            expect(page.locator("#task-text")).to_contain_text("Vinn materiell")
            names = sorted(page.evaluate("caches.keys()"))
            assert "vyrdepil-dagens-v1" in names
            assert any(name.startswith("vyrdepil-sjakk-") for name in names)
            context.close()

            context = p.chromium.launch_persistent_context(profile, offline=True, **settings)
            page = fresh_page(context)
            page.goto(base + "/sjakk/")
            chess_ready(page)
            page.locator('#home [data-open="play"]').click()
            page.get_by_role("button", name="Start partiet").click()
            expect(page.locator("#move-status")).to_have_text("Vel brikka du vil flytte, så ruta ho skal til.", timeout=35000)
            move(page, "e2e4")
            expect(page.locator("#moves li")).to_have_count(2, timeout=35000)
            page.locator('#activity [data-open="home"]').click()
            page.locator('#home [data-open="puzzles"]').click()
            expect(page.locator('#setup').get_by_label("Tema")).to_have_value("taktikk-gaffel")
            expect(page.locator("#board")).to_be_visible()
            continuous_puzzles(page)
            page.goto(base + '/sjakk/#dagens=2027-01-01/sjakknott', wait_until='domcontentloaded')
            expect(page.locator('#activity-title')).to_have_text('Dagens Sjakknøtta')
            expect(page.locator('#board [data-square]')).to_have_count(64)
            expect(page.locator('#task-text')).to_contain_text('Set matt')
            page.locator(".vp-brand").first.click()
            assert urlsplit(page.url).path == "/", page.url
            active(page, worker_path)
            expect(page.get_by_role("link", name="Resultat Talsmia", exact=True)).to_be_visible()
            expect(page.locator(".daily-medals .daily-medal").first).to_have_attribute("aria-label", re.compile("^Bronse"))
            assert page.evaluate(daily_records) == records
            assert sorted(page.evaluate("caches.keys()")) == names
            context.close()
            print(first + " først: cache-fallback, eigne arbeidarar, motortrekk og valt tema offline, Talsmia og bronse intakte.", flush=True)
server.shutdown()
