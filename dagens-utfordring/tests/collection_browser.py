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
    responses = {}

    def do_GET(self):
        if self.path not in self.responses:
            return super().do_GET()
        mime, body = self.responses[self.path][:2]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        for name, value in self.responses[self.path][2:]:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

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
        expect(page.locator('.daily-date')).to_have_attribute('datetime', '2027-01-01')
        return page

    def open(self, page, game, action='Start'):
        page.get_by_role('link', name=f'{action} {game}', exact=True).click()
        expect(page.get_by_role('link', name='Til Dagens utfordringar', exact=True)).to_be_visible()

    def home(self, page, count):
        page.get_by_role('link', name='Til Dagens utfordringar', exact=True).click()
        expect(page.locator('.daily-action[aria-label^="Resultat "]')).to_have_count(count)
        tiers = {1: ('bronse', '2 utfordringar att til sølv.'), 3: ('sølv', '2 utfordringar att til gull.'),
                 5: ('gull', '4 utfordringar att til diamant.'), 9: ('diamant', 'Du fullførte alle ni utfordringane.')}
        if count not in tiers:
            expect(page.get_by_role('dialog')).to_have_count(0)
            return
        name, next_step = tiers[count]
        dialog = page.get_by_role('dialog', name=f'Gratulerer med {name}!')
        expect(dialog).to_be_visible()
        expect(dialog.locator('#daily-award-copy')).to_have_text(next_step)
        expect(dialog.locator('.daily-medal-code')).to_have_text('127')
        expect(dialog.get_by_role('button')).to_be_focused()
        page.keyboard.press('Tab')
        expect(dialog.get_by_role('button')).to_be_focused()
        if count == 1:
            self.capture(page, 'Mobil – gratulasjonen.png')
        page.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        expect(page.locator('.daily-action').first).to_be_focused()
        if count == 1:
            self.capture(page, 'Mobil – etter første dagsmerke.png')
            page.reload(wait_until='domcontentloaded')
            expect(dialog).not_to_be_visible()

    def capture(self, page, name):
        output = os.environ.get('DAILY_SCREENSHOTS')
        if output:
            page.screenshot(path=Path(output, name))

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

    def test_daily_logos_follow_design_registry_and_work_offline(self):
        page = self.player(width=320)
        expected = page.evaluate("""async () => {
          const {logo} = await VyrdepilDesign.loadRegistry();
          return DagensSamling.games.map(([, , , appId]) => appId
            ? logo.files[appId] : '_resources/dagens-utfordringar/Vyrde-stoppeklokke.webp');
        }""")
        logos_ready = """expected => {
          const logos = [...document.querySelectorAll('.daily-card-logo img')];
          return logos.length === expected.length && logos.every((image, i) =>
            image.getAttribute('src') === expected[i] && image.complete && image.naturalWidth > 0);
        }"""
        page.wait_for_function(logos_ready, arg=expected)
        page.wait_for_function('navigator.serviceWorker.controller !== null')
        page.context.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function(logos_ready, arg=expected)
        page.context.set_offline(False)

    def test_responsive_and_routes(self):
        for width, columns in [(320, 2), (390, 2), (900, 3), (1020, 3), (1101, 9), (1280, 9)]:
            page = self.player(width=width, zone='America/Los_Angeles')
            self.assertEqual(page.locator('.daily-card').count(), 9)
            page.wait_for_function("""() => document.querySelectorAll('.daily-card-logo img').length === 9 &&
              [...document.querySelectorAll('.daily-card-logo img')].every(image => image.naturalWidth > 0)""")
            self.assertEqual(page.locator('.daily-cards').evaluate(
                'el => getComputedStyle(el).gridTemplateColumns.split(" ").length'), columns)
            self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), width)
            for card in page.locator('.daily-card').all():
                layout = card.evaluate("""card => {
                  const band = card.querySelector('.daily-card-art');
                  const action = card.querySelector('.daily-action');
                  const tag = band.querySelector('.daily-tag').getBoundingClientRect();
                  const logo = band.querySelector('.daily-card-logo').getBoundingClientRect();
                  const title = card.querySelector('h3');
                  const name = title.getBoundingClientRect();
                  const range = new Range();
                  range.selectNodeContents(title);
                  const text = range.getBoundingClientRect();
                  const frame = card.getBoundingClientRect();
                  const target = action.getBoundingClientRect();
                  return {
                    order: tag.right <= logo.left && tag.top < logo.bottom && tag.bottom > logo.top,
                    fits: logo.right <= frame.right && tag.left >= frame.left,
                    gap: name.top - logo.bottom,
                    titleSize: parseFloat(getComputedStyle(title).fontSize),
                    titleFits: range.getClientRects().length === 1 && text.left >= frame.left && text.right <= frame.right,
                    fullWidth: target.left === frame.left && target.right === frame.right,
                    sameColour: getComputedStyle(band).backgroundColor === getComputedStyle(action).backgroundColor,
                    radius: getComputedStyle(action).borderRadius,
                  };
                }""")
                self.assertTrue(layout['order'] and layout['fits'] and layout['fullWidth'] and layout['sameColour'])
                self.assertGreaterEqual(layout['gap'], 8)
                self.assertTrue(layout['titleFits'], (width, card.locator('h3').inner_text()))
                if width == 1020:
                    self.assertAlmostEqual(layout['titleSize'], 20.56, delta=0.10)
                self.assertEqual(layout['radius'], '0px')
            self.assertGreaterEqual(page.locator('.daily-action').first.bounding_box()['height'], 44)
            for link in page.locator('.daily-card a').all():
                link.focus()
                self.assertTrue(link.evaluate('el => el.matches(":focus-visible")'))
            expect(page.locator('.daily-medals')).to_be_hidden()
            expect(page.get_by_text('Ikkje starta', exact=True)).to_have_count(0)
            expect(page.locator('progress, .daily-count, .daily-next')).to_have_count(0)
            if width == 1280:
                self.capture(page, 'PC – Dagens utfordringar.png')

            page.clock.set_fixed_time(datetime.fromisoformat('2027-01-04T12:00:00+01:00'))
            page.evaluate("""() => {
              const date = Date.parse('2026-12-28');
              for (let offset = 0; offset < 8; offset++) {
                const day = new Date(date + offset * 86400000).toISOString().slice(0, 10);
                VyrdepilStorage.recordDailyChallenge(day, 'vyrderunden', 2);
              }
            }""")
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('.daily-medals .daily-medal')).to_have_count(8)
            self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), width)
            if width >= 900:
                self.assertTrue(page.locator('.daily-medals').evaluate("""medals => {
                  const intro = medals.previousElementSibling.getBoundingClientRect();
                  const row = medals.getBoundingClientRect();
                  return row.left >= intro.right && row.top < intro.bottom;
                }"""))

    def test_cached_game_and_live_status_in_two_tabs(self):
        page = self.player()
        page.evaluate('navigator.serviceWorker.ready')
        page.wait_for_function('navigator.serviceWorker.controller !== null')
        other = page.context.new_page()
        other.clock.install(time=datetime.fromisoformat('2026-12-31T23:05:00+00:00'))
        other.goto(self.base, wait_until='domcontentloaded')
        expect(other.locator('.daily-medals')).to_be_hidden()
        self.open(page, 'Talsmia')
        page.wait_for_function("caches.match(location.href.split('#')[0]).then(Boolean)")
        page.context.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        expression = page.evaluate('DagensOppgaver.numbers(DagensSamling.today()).witnesses[0]')
        page.get_by_label('Rekneuttrykket ditt').fill(expression)
        page.get_by_role('button', name='Sjekk svaret').click()
        expect(other.locator('.daily-action[aria-label="Resultat Talsmia"]')).to_be_visible()
        expect(other.locator('.daily-medals .daily-medal')).to_have_count(1)
        # Bring the game tab forward before returning to the collection.
        page.bring_to_front()
        if other.get_by_role('dialog').count():
            other.get_by_role('button', name='Hald fram', exact=True).click()
            page.bring_to_front()
        page.context.set_offline(False)
        page.get_by_role('link', name='Til Dagens utfordringar', exact=True).click()
        expect(page.locator('.daily-action[aria-label="Resultat Talsmia"]')).to_be_visible()
        page.clock.set_fixed_time(datetime.fromisoformat('2027-01-01T23:01:00+00:00'))
        expect(page.locator('.daily-date')).to_have_attribute('datetime', '2027-01-02')
        expect(page.locator('.daily-action[aria-label^="Resultat "]')).to_have_count(0)
        expect(page.locator('.daily-medals .daily-medal')).to_have_count(1)
        expect(page.get_by_role('dialog')).to_have_count(0)
        page.goto(self.base + 'talsmia/#dagens=2027-01-01/talsmia')
        expect(page.get_by_text('Denne lenkja gjeld ein annan dag.', exact=False)).to_be_visible()
        expect(page.get_by_label('Rekneuttrykket ditt')).to_have_count(0)

    def test_play_all_nine_and_advance_medal(self):
        page = self.player(width=390, zone='America/Los_Angeles')
        self.capture(page, 'Mobil – før første dagsmerke.png')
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
        expect(page.locator('.daily-medals .daily-medal')).to_have_attribute('aria-label', re.compile('^Bronse'))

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
        expect(page.locator('.daily-medals .daily-medal')).to_have_attribute('aria-label', re.compile('^Sølv'))

        self.grid(page, 'Sudoku')
        expect(page.locator('.daily-game-result')).to_contain_text('10 av 10 poeng')
        page.get_by_role('link', name='Prøv Mathdoku', exact=True).click()
        page.wait_for_load_state('domcontentloaded')
        expect(page.locator('#sdk-date-caption')).to_contain_text('Dagens Mathdoku')
        self.home(page, 4)
        self.grid(page, 'Mathdoku')
        self.home(page, 5)
        expect(page.locator('.daily-medals .daily-medal')).to_have_attribute('aria-label', re.compile('^Gull'))

        self.open(page, 'Ordsmia')
        field = page.get_by_label('Ordet ditt')
        expect(field).to_be_visible()
        word = page.evaluate('Game.findLongestPossibleWords(1, DagensOppgaver.letters(DagensSamling.today()).tiles)[0]')
        field.fill(word)
        page.get_by_role('button', name='Sjekk svaret').click()
        expect(page.locator('.daily-game-result')).to_contain_text('10 av 10 poeng')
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
        expect(page.get_by_role('link', name='Prøv Sjakknøtta', exact=True)).to_be_visible()
        self.home(page, 8)
        expect(page.locator('.daily-medals .daily-medal')).to_have_attribute('aria-label', re.compile('^Gull'))
        self.open(page, 'Sjakknøtta')
        self.chess(page)
        expect(page.locator('.daily-game-result')).to_contain_text('7 av 10 poeng')
        expect(page.locator('.daily-game-result')).to_contain_text('Eitt feil forsøk')
        expect(page.locator('.daily-game-result')).to_contain_text('Eitt hint')
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.daily-game-result')).to_contain_text('7 av 10 poeng')
        # Both the result box and the navigation link return to the collection after the ninth puzzle.
        page.locator('.daily-return').get_by_role('link', name='Til Dagens utfordringar', exact=True).click()
        expect(page.locator('.daily-action[aria-label^="Resultat "]')).to_have_count(9)
        dialog = page.get_by_role('dialog', name='Gratulerer med diamant!')
        expect(dialog).to_be_visible()
        expect(dialog.locator('#daily-award-copy')).to_have_text('Du fullførte alle ni utfordringane.')
        page.keyboard.press('Escape')
        expect(page.locator('.daily-medals .daily-medal')).to_have_attribute('aria-label', re.compile('^Diamant'))
        page.get_by_role('link', name='Merkesamlinga mi').click()
        expect(page.locator('.daily-history li')).to_have_count(1)
        expect(page.locator('.daily-history')).to_contain_text('Diamant')

    def chess(self, page):
        expect(page.locator('#work')).to_be_visible()
        moves, wrong = page.evaluate('''async () => {
          const { dailyPuzzleId } = await import('./js/dagsnotter.mjs');
          const { Exercise } = await import('./js/exercises.mjs');
          const { uci } = await import('./js/game.mjs');
          const date = DagensSamling.today();
          const id = dailyPuzzleId(DagensCalendar.ordinal(date), DagensSamling.info(date).level);
          const { puzzles } = await (await fetch('./data/notter.json')).json();
          const ex = new Exercise(puzzles.find(puzzle => puzzle.id === id));
          const wrong = ex.game.legal.map(uci).find(move => !ex.answers().includes(move));
          const moves = [];
          while (!ex.done) {
            const [move] = ex.answers();
            moves.push(move);
            ex.move(move);
          }
          return [moves, wrong];
        }''')
        text_controls = page.locator('#more-moves summary')
        coordinates = page.locator('#coordinate')
        text_controls.click()
        coordinates.fill(wrong)
        coordinates.press('Enter')
        page.get_by_role('button', name='Prøv att').click()
        page.get_by_role('button', name='Hint 1 av 4').click()
        page.reload(wait_until='domcontentloaded')
        text_controls.click()
        expect(coordinates).to_be_visible()
        for move in moves:
            coordinates.fill(move)
            coordinates.press('Enter')

    def test_bad_asset_does_not_overwrite_working_offline_game(self):
        if os.environ.get('DAILY_BASE'):
            self.skipTest('Testen treng ein lokal tenar som kan simulere Azure-fallback.')
        self.addCleanup(QuietHandler.responses.clear)
        page = self.player()
        page.wait_for_function('() => navigator.serviceWorker.controller !== null')
        self.open(page, 'Talsmia')
        expression = page.evaluate('DagensOppgaver.numbers(DagensSamling.today()).witnesses[0]')
        page.get_by_label('Rekneuttrykket ditt').fill(expression)
        page.get_by_role('button', name='Sjekk svaret').click()
        prior, prior_type = page.evaluate("""async () => {
          const url = new URL('js/game.js', location);
          const cached = await caches.match(url);
          return [await cached.text(), cached.headers.get('content-type')];
        }""")
        self.assertIn('parseAndEvaluate', prior)
        wrong = ('text/html; charset=utf-8', b'<!doctype html><title>Feil Azure-fallback</title>')
        QuietHandler.responses['/talsmia/js/game.js'] = wrong
        received = page.evaluate("""async () => {
          const response = await fetch('js/game.js', {cache: 'reload'});
          return [response.status, await response.text()];
        }""")
        self.assertEqual(received, [200, prior])
        for extension, mime in [('js', 'text/html'), ('css', 'text/javascript'),
                                ('json', 'text/plain'), ('wasm', 'text/html')]:
            url = 'bad-fixture.' + extension
            QuietHandler.responses['/talsmia/' + url] = (mime, wrong[1])
            self.assertEqual(page.evaluate("""async url => {
              const response = await fetch(url);
              return [response.status, Boolean(await caches.match(new URL(url, location)))];
            }""", url), [502, False])
        QuietHandler.responses['/talsmia/fresh-only.js'] = ('text/javascript', b'void 1;')
        self.assertTrue(page.evaluate("""async () => {
          const url = new URL('fresh-only.js', location);
          await fetch(url);
          return Boolean(await caches.match(url));
        }"""))
        QuietHandler.responses['/talsmia/fresh-only.js'] = (
            'text/javascript', b'void 0;', ('Cache-Control', 'no-store'))
        self.assertEqual(page.evaluate("""async () => {
          const url = new URL('fresh-only.js', location);
          const response = await fetch(url, {cache: 'reload'});
          return [response.status, Boolean(await caches.match(url))];
        }"""), [200, False])
        page.context.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_text('Godt jobba! Du har løyst dagens oppgåve.')).to_be_visible()
        self.assertEqual(page.evaluate("""async () => [
          typeof Game.parseAndEvaluate,
          (await caches.match(new URL('js/game.js', location))).headers.get('content-type'),
          DagensSamling.records()[DagensSamling.today()].talsmia.status
        ]"""), ['function', prior_type, 3])
        page.context.set_offline(False)

    def test_bad_precache_file_prevents_worker_activation(self):
        if os.environ.get('DAILY_BASE'):
            self.skipTest('Testen treng ein lokal tenar som kan simulere Azure-fallback.')
        self.addCleanup(QuietHandler.responses.clear)
        QuietHandler.responses['/worker-test-start.html'] = ('text/html', b'<!doctype html><title>Tom testside</title>')
        url = '/js/vyrdepil-storage.js?v=5'
        QuietHandler.responses[url] = ('text/html', b'<!doctype html><title>Feil Azure-fallback</title>')
        context = self.browser.new_context()
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(self.base + 'worker-test-start.html')
        worker = page.evaluate("""async () => {
          const registration = await navigator.serviceWorker.register('dagens-cache.js');
          const worker = registration.installing || registration.waiting || registration.active;
          if (!worker) return 'redundant';
          return new Promise(resolve => {
            const check = () => {
              if (['activated', 'redundant'].includes(worker.state)) resolve(worker.state);
            };
            worker.addEventListener('statechange', check);
            check();
          });
        }""")
        self.assertEqual(worker, 'redundant')
        self.assertFalse(page.evaluate('async url => Boolean(await caches.match(url))', url))
        self.assertFalse(page.evaluate('Boolean(navigator.serviceWorker.controller)'))

    def test_old_progress_and_simultaneous_home_tabs(self):
        page = self.player()
        page.evaluate("""() => {
          VyrdepilStorage.recordDailyChallenge('2026-12-31', 'vyrderunden', 2);
          VyrdepilStorage.recordDailyChallenge('2027-01-01', 'vyrderunden', 2);
          VyrdepilStorage.recordDailyChallenge('2027-01-01', 'duldord', 2);
        }""")
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.daily-medals .daily-medal')).to_have_count(2)
        expect(page.get_by_role('dialog')).to_have_count(0)

        second = page.context.new_page()
        second.clock.install(time=datetime.fromisoformat('2026-12-31T23:05:00+00:00'))
        second.goto(self.base, wait_until='domcontentloaded')
        game = page.context.new_page()
        game.clock.install(time=datetime.fromisoformat('2026-12-31T23:05:00+00:00'))
        game.goto(self.base + 'talsmia/#dagens=2027-01-01/talsmia', wait_until='domcontentloaded')
        expression = game.evaluate('DagensOppgaver.numbers(DagensSamling.today()).witnesses[0]')
        game.get_by_label('Rekneuttrykket ditt').fill(expression)
        game.get_by_role('button', name='Sjekk svaret').click()
        for tab in [page, second]:
            expect(tab.locator('.daily-medals .daily-medal').first).to_have_attribute('aria-label', re.compile('^Sølv'))
        game.close()
        page.bring_to_front()
        page.wait_for_function("""() => localStorage.getItem('VyrdepilStorage:daily-award:1:2027-01-01:3') === 'shown'""")
        self.assertEqual(sum(tab.get_by_role('dialog', name='Gratulerer med sølv!').count()
                             for tab in [page, second]), 1)
        for tab in [page, second]:
            tab.reload(wait_until='domcontentloaded')
            expect(tab.locator('.daily-medals .daily-medal')).to_have_count(2)
            expect(tab.get_by_role('dialog')).to_have_count(0)
        page.get_by_role('link', name='Merkesamlinga mi').click()
        expect(page.locator('.daily-streaks')).to_contain_text('Dagleg rekkje 2 dagar')
        expect(page.locator('.daily-history li')).to_have_count(2)


if __name__ == '__main__':
    unittest.main()
