"""Browser checks from the real home page. Run with Python, Playwright and Chromium."""
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import re
import shutil
import unittest

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass


class CollectionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=root))
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        cls.base = os.environ.get('DAILY_BASE', f'http://127.0.0.1:{server.server_port}/')
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        proxy = os.environ.get('HTTPS_PROXY')
        cls.browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),
            proxy={'server': proxy} if proxy and os.environ.get('DAILY_BASE') else None)
        cls.addClassCleanup(cls.browser.close)

    def player(self, width=1280, zone='UTC'):
        context = self.browser.new_context(timezone_id=zone, viewport={'width': width, 'height': 900},
                                           permissions=['clipboard-read', 'clipboard-write'])
        self.addCleanup(context.close)
        page = context.new_page()
        page.set_default_timeout(8000)
        page.clock.install(time=datetime.fromisoformat('2026-12-31T23:05:00+00:00'))
        errors = []
        page.on('pageerror', lambda error: errors.append(error.stack))
        self.addCleanup(lambda: self.assertEqual(errors, []))
        page.goto(self.base, wait_until='domcontentloaded')
        expect(page.locator('.daily-code')).to_have_text('#2027-001')
        return page

    def open(self, page, game, action='Start'):
        page.get_by_role('link', name=f'{action} {game}', exact=True).click()
        expect(page.get_by_role('link', name='Til Dagens utfordringar', exact=True)).to_be_visible()

    def home(self, page, count):
        page.get_by_role('link', name='Til Dagens utfordringar', exact=True).click()
        expect(page.locator('.daily-count')).to_have_text(f'{count} av 8 fullførte')

    def grid(self, page, name):
        self.open(page, name)
        expect(page.locator('[data-cell]').first).to_be_visible()
        data = page.evaluate("""name => {
          const date = DagensSamling.today();
          const puzzle = (name === 'Mathdoku' ? Sudoku.mathDaily : Sudoku.daily).puzzleFor(date);
          const answer = Sudoku.search.solve(Sudoku.constraints.makeModel(puzzle), puzzle.givens).solution;
          return answer.flatMap((value, index) => puzzle.givens[index] ? [] : [[index, value]]);
        }""", name)
        first, _ = data[0]
        cell = page.locator(f'[data-cell="{first}"]')
        cell.click()
        page.locator('[data-mark="1"]').click()
        page.reload(wait_until='domcontentloaded')
        expect(cell).to_be_visible()
        self.assertEqual(page.evaluate("""name => {
          const date = DagensSamling.today();
          const saved = name === 'Mathdoku' ? Sudoku.session.mathDay(date) : Sudoku.session.day(date);
          return saved.marks.filter(Boolean).length;
        }""", name), 1)
        for index, value in data:
            cell = page.locator(f'[data-cell="{index}"]')
            cell.click()
            cell.press(str(value))

    def test_responsive_and_routes(self):
        for width, columns in [(320, 2), (390, 2), (900, 4), (1280, 8)]:
            page = self.player(width=width, zone='America/Los_Angeles')
            self.assertEqual(page.locator('.daily-card').count(), 8)
            self.assertEqual(page.locator('.daily-cards').evaluate(
                'el => getComputedStyle(el).gridTemplateColumns.split(" ").length'), columns)
            self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), width)
            self.assertGreaterEqual(page.locator('.daily-action').first.bounding_box()['height'], 44)
            for link in page.locator('.daily-card a').all():
                link.focus()
                self.assertTrue(link.evaluate('el => el.matches(":focus-visible")'))
        page.get_by_role('link', name='Merkesamlinga mi').click()
        expect(page.get_by_role('heading', name='Dagsmerka dine')).to_be_visible()

    def test_cached_game_and_live_status_in_two_tabs(self):
        page = self.player()
        page.evaluate('navigator.serviceWorker.ready')
        page.wait_for_function('navigator.serviceWorker.controller !== null')
        other = page.context.new_page()
        other.clock.install(time=datetime.fromisoformat('2026-12-31T23:05:00+00:00'))
        other.goto(self.base, wait_until='domcontentloaded')
        expect(other.locator('.daily-count')).to_have_text('0 av 8 fullførte')
        self.open(page, 'Talsmia')
        page.wait_for_function("caches.match(location.href.split('#')[0]).then(Boolean)")
        page.context.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        expression = page.evaluate('DagensOppgaver.numbers(DagensSamling.today()).witnesses[0]')
        page.get_by_label('Rekneuttrykket ditt').fill(expression)
        page.get_by_role('button', name='Sjekk svaret').click()
        expect(other.locator('.daily-count')).to_have_text('1 av 8 fullførte')
        page.context.set_offline(False)
        self.home(page, 1)
        page.clock.set_fixed_time(datetime.fromisoformat('2027-01-01T23:01:00+00:00'))
        expect(page.locator('.daily-code')).to_have_text('#2027-002')
        expect(page.locator('.daily-count')).to_have_text('0 av 8 fullførte')
        page.goto(self.base + 'talsmia/#dagens=2027-01-01/talsmia')
        expect(page.get_by_text('Denne lenkja gjeld ein annan dag.', exact=False)).to_be_visible()
        expect(page.get_by_label('Rekneuttrykket ditt')).to_have_count(0)

    def test_play_all_eight_and_advance_medal(self):
        page = self.player(zone='America/Los_Angeles')
        self.open(page, 'Duldord')
        expect(page.get_by_text('Duldord nr. 151.')).to_be_visible()
        old = page.evaluate('DuldordState.wordForIndex(149)')
        page.get_by_role('button', name='Prøv ordet frå i går', exact=True).click()
        for letter in old:
            page.get_by_role('button', name=re.compile(f'^Bokstaven {letter}(,|$)')).click()
        page.get_by_role('button', name='Send inn gjettet', exact=True).click()
        page.wait_for_timeout(1500)
        self.assertEqual(page.evaluate('DagensSamling.records()[DagensSamling.today()]'), None)
        page.reload(wait_until='domcontentloaded')
        page.evaluate('''async () => {
          const list = (await (await fetch('data/gjettbare.json')).json()).ord;
          const answer = DuldordState.wordForIndex(DuldordState.todayIndex());
          window.testGuesses = list.filter(word => word !== answer && /^[a-zæøå]{5}$/.test(word)).slice(0, 6);
        }''')
        for guess in page.evaluate('testGuesses'):
            for letter in guess:
                page.get_by_role('button', name=re.compile(f'^Bokstaven {letter}(,|$)')).click()
            page.get_by_role('button', name='Send inn gjettet', exact=True).click()
            page.wait_for_timeout(1700)
        expect(page.get_by_text('Ordet var', exact=False).first).to_be_visible()
        page.wait_for_timeout(1400)
        page.keyboard.press('Escape')
        self.home(page, 1)
        expect(page.locator('.daily-earned')).to_contain_text('Bronsemerket')

        self.open(page, 'Talsmia')
        expression = page.evaluate('DagensOppgaver.numbers(DagensSamling.today()).witnesses[0]')
        page.get_by_label('Rekneuttrykket ditt').fill(expression)
        page.get_by_role('button', name='Sjekk svaret').click()
        self.home(page, 2)

        self.open(page, 'Vidfaren')
        answer = page.evaluate('''async () => {
          await GeoData.load();
          return DagensOppgaver.country(DagensSamling.today(), GeoData.get, GeoData.countries).answer.name;
        }''')
        page.get_by_role('button', name=answer, exact=True).click()
        self.home(page, 3)
        expect(page.locator('.daily-earned')).to_contain_text('Sølvmerket')

        self.grid(page, 'Sudoku')
        self.home(page, 4)
        self.grid(page, 'Mathdoku')
        self.home(page, 5)
        expect(page.locator('.daily-earned')).to_contain_text('Gullmerket')

        self.open(page, 'Ordsmia')
        word = page.evaluate('DagensOppgaver.letters(DagensSamling.today()).witness')
        page.get_by_label('Ordet ditt').fill(word)
        page.get_by_role('button', name='Sjekk svaret').click()
        self.home(page, 6)

        self.open(page, 'UvissaOrd')
        answers = page.evaluate("""() => {
          const date = DagensSamling.today();
          return OrdvettSchedule.daily(OrdvettSchedule.collectionLevel(date), date).words.map(word => word.answer);
        }""")
        for answer in answers:
            page.locator('#answer').fill(answer)
            page.locator('#guessButton').click()
            page.locator('#nextButton').click()
        self.home(page, 7)

        self.open(page, 'Vyrderunden')
        for step in range(6):
            page.get_by_role('button', name='Vis oppgåva', exact=True).click()
            if step == 0:
                questions = page.evaluate('DagensRound.read().tasks[0].questions')
                for question in questions:
                    page.get_by_role('button', name=question['answer'], exact=True).click()
            else:
                skips = page.get_by_role('button', name='Hopp over', exact=False)
                while skips.count():
                    skips.first.click()
            page.get_by_role('button', name='Sjå resultat' if step == 5 else 'Neste steg', exact=False).click()
        self.home(page, 8)
        expect(page.locator('.daily-earned')).to_contain_text('Diamantmerket')
        page.get_by_role('link', name='Merkesamlinga mi').click()
        expect(page.locator('.daily-history li')).to_have_count(1)
        expect(page.locator('.daily-history')).to_contain_text('Diamant')


if __name__ == '__main__':
    unittest.main()
