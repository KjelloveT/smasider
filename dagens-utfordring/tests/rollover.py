"""Lokal nettlesartest. Krev Python med Playwright og Chromium."""

import json
import re
import shutil
import unittest
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class DailyRoundTest(unittest.TestCase):
    def setUp(self):
        root = Path(__file__).resolve().parents[2]
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=root))
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.url = f"http://127.0.0.1:{server.server_port}/dagens-utfordring/"
        playwright = sync_playwright().start()
        self.addCleanup(playwright.stop)
        self.browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        self.addCleanup(self.browser.close)
        self.news_available = True

    def player(self, instant):
        page = self.browser.new_context(timezone_id="Europe/Oslo").new_page()
        page.clock.install(time=datetime.fromisoformat(instant))

        def news(route):
            if self.news_available:
                payload = {"app": "dagens-utfordring", "version": 1, "questions": {}}
                route.fulfill(content_type="application/json", body=json.dumps(payload))
            else:
                route.abort()

        page.route("**/data/news.json", news)
        page.goto(self.url)
        return page

    def start(self, page):
        page.get_by_role("button", name="Vis oppgåva").click()

    def state(self, page):
        return page.evaluate("VyrdepilStorage.getGameState('dagens-utfordring')")

    def test_transition_with_unstarted_round_and_failed_news(self):
        page = self.player("2026-12-06T23:59:50+01:00")
        page.get_by_role("button", name="Vis oppgåva").wait_for()
        self.news_available = False
        page.clock.fast_forward(15000)
        retry = page.get_by_role("button", name="Prøv att")
        retry.wait_for()
        self.assertIsNone(self.state(page))
        self.news_available = True
        retry.click()
        self.start(page)
        self.assertEqual(self.state(page)["date"], "2026-12-07")
        other = self.player("2026-12-07T08:00:00+01:00")
        self.start(other)
        self.assertEqual(self.state(page)["tasks"], self.state(other)["tasks"])

    def test_saved_december_six_round_crosses_version_boundary(self):
        page = self.player("2026-12-06T23:59:45+01:00")
        self.start(page)
        saved = self.state(page)
        self.assertEqual(saved["date"], "2026-12-06")
        answer = saved["tasks"][0]["questions"][0]["answer"]
        page.get_by_role("button", name=answer, exact=True).click()
        draft = self.state(page)["step"]["draft"]
        self.assertIsNotNone(draft)
        page.clock.fast_forward(20000)
        self.news_available = False
        page.reload()
        page.get_by_role("button", name=re.compile("Hopp over")).wait_for()
        resumed = self.state(page)
        for key in ["date", "tasks", "results"]:
            self.assertEqual(resumed[key], saved[key])
        self.assertEqual(resumed["step"]["draft"], draft)

    def test_players_midnight_and_saved_result(self):
        first = self.player("2027-01-18T12:00:00+01:00")
        second = self.player("2027-01-18T23:59:45+01:00")
        first.get_by_text("Sjå på urskiva og vel klokkeslettet ho viser.", exact=True).wait_for()
        self.start(first)
        first.get_by_text("Kva er klokka?", exact=True).wait_for()
        self.start(second)
        initial = self.state(second)
        self.assertEqual(initial["date"], "2027-01-18")
        self.assertEqual(initial["tasks"], self.state(first)["tasks"])
        self.assertIn("kims", [task["kind"] for task in initial["tasks"]])

        # Answer one clock question so the reload must restore a real draft.
        answer = initial["tasks"][0]["questions"][0]["answer"]
        second.get_by_role("button", name=answer, exact=True).click()
        draft = self.state(second)["step"]["draft"]
        self.assertIsNotNone(draft)
        second.clock.fast_forward(20000)
        self.news_available = False
        second.reload()
        skip = second.get_by_role("button", name=re.compile("Hopp over"))
        skip.wait_for()
        resumed = self.state(second)
        for key in ["date", "tasks", "results"]:
            self.assertEqual(resumed[key], initial[key])
        self.assertEqual(resumed["step"]["draft"], draft)

        for index, task in enumerate(initial["tasks"]):
            if index:
                self.start(second)
            if task["kind"] == "kims":
                second.clock.fast_forward(8000)
            while skip.is_visible():
                skip.click()
            label = "Sjå resultatet" if index == 5 else "Neste steg"
            second.get_by_role("button", name=label).click()

        completed = self.state(second)
        self.assertEqual(completed["phase"], "result")
        self.assertEqual(len(completed["results"]), 6)
        second.reload()
        second.get_by_role("button", name="Opne dagens utfordring").click()
        # The newer schedule needs only the fixed bank, even if news is offline.
        second.get_by_role("button", name="Vis oppgåva").wait_for()
        self.assertEqual(self.state(second), completed)
        self.assertFalse(second.get_by_role("button", name="Prøv att").is_visible())
        self.start(second)
        self.assertEqual(self.state(second)["date"], "2027-01-19")


if __name__ == "__main__":
    unittest.main()
