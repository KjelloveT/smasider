"""Run from the repository root with Python, Playwright and Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
import pymupdf
import shutil
import unittest
import zipfile

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Workbook(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        cls.base = f'http://127.0.0.1:{server.server_port}/sudoku/'
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('google-chrome') or shutil.which('chromium'))
        cls.addClassCleanup(cls.browser.close)

    def open(self, width=1280, path=''):
        page = self.browser.new_page(viewport={'width': width, 'height': 880}, has_touch=width < 500,
                                     is_mobile=width < 500)
        self.addCleanup(page.close)
        errors = []
        page.on('pageerror', lambda e: errors.append(e.stack))
        self.addCleanup(lambda: self.assertEqual(errors, []))
        page.set_default_timeout(8000)
        page.goto(self.base + path)
        return page

    def check_compass(self, pix):
        # Measure actual black foreground ink, including both tips in R7C7.
        if pix.alpha:
            pix = pymupdf.Pixmap(pix, 0)
        gray = pymupdf.Pixmap(pymupdf.csGRAY, pix) if pix.n != 1 else pix
        w, h, data = gray.width, gray.height, gray.samples
        data = data.translate(bytes(int(value >= 80) for value in range(256)))
        top = next(y for y in range(h) if data[y*w:(y+1)*w].count(0) > .8*w)
        row = data[w*(top+2):w*(top+3)]
        left, right = row.index(0), row.rindex(0)
        cell = (right - left) / 10.08

        def ink(i, dx, dy):
            x = round(left + cell * (i % 10 + .54 + dx))
            y = round(top + cell * (i // 10 + .54 + dy))
            return min(gray.pixel(x+a, y+b)[0] for a in range(-2, 3) for b in range(-2, 3))

        self.assertGreater(ink(0, 0, 0), 220)
        for i, dirs in {16:'L', 18:'U', 47:'U', 48:'R', 59:'U', 64:'U',
                        66:'UD', 71:'D', 93:'U', 94:'R', 99:'L'}.items():
            for direction, (dx, dy) in zip('URDL', [(0,-.2), (.2,0), (0,.2), (-.2,0)]):
                self.assertEqual(ink(i, dx, dy) < 90, direction in dirs, (i, direction))

    def test_mixed(self):
        p = self.open(path='cappydoku.html#compass-51')
        p.locator('#board button').first.click()
        with p.expect_download() as png:
            p.locator('#png').click()
        self.assertEqual(png.value.suggested_filename, 'cappydoku-compass-51.png')
        self.check_compass(pymupdf.Pixmap(png.value.path().read_bytes()))
        p.locator('#workbook').click()
        rows = p.locator('.sdk-work-item')
        expect(rows).to_have_count(1)
        expect(rows.first).to_contain_text('compass-51')
        expect(p.locator('#sdk-work-form [name=level]')).to_have_value('2')
        p.fill('[name=amount]', '1')
        for i, family in enumerate(['cappy-trio', 'cappy-duo', 'cappy-small', 'cappy-classic', 'classic', 'math']):
            p.select_option('#sdk-work-form [name=family]', family)
            if family.startswith('cappy'):
                p.select_option('#sdk-work-form [name=level]', '3' if family == 'cappy-classic' else '2')
            p.click('[data-work-add]')
            expect(rows).to_have_count(i + 2, timeout=20000)
        p.check('[data-work-answers]')
        p.locator('.sdk-rule-choices input').first.check()
        p.click('[data-work-preview]')
        boards = p.locator('.sdk-sheet-puzzle')
        expect(boards).to_have_count(14)
        for i, count in enumerate([20, 42, 20, 20, 8]):
            task, answer = boards.nth(i), boards.nth(i + 7)
            self.assertEqual(task.locator('a').get_attribute('href'), answer.locator('a').get_attribute('href'))
            expect(task.locator('circle')).to_have_count(0)
            expect(answer.locator('circle')).to_have_count(count)
        self.assertEqual(len(set(boards.first.locator('[data-arrow]').evaluate_all(
            'es => es.map(e=>e.dataset.arrow.split("-")[0])'))), 11)
        pdf = p.pdf(format='A4', print_background=False, display_header_footer=False,
              path=os.getenv('WORKBOOK_PDF') or None)
        pages = pymupdf.open(stream=pdf, filetype='pdf')
        self.check_compass(pages[1].get_pixmap(matrix=pymupdf.Matrix(2, 2), colorspace=pymupdf.csGRAY))
        self.assertEqual(len(pages), p.locator('.sdk-a4').count())
        self.assertEqual(sum('compass-51' in page.get_text() for page in pages), 2)
        self.assertTrue(all(593 < float(page.mediabox.width) < 598 for page in pages))
        with p.expect_download(timeout=45000) as download:
            p.click('[data-work-zip]')
        with zipfile.ZipFile(download.value.path()) as z:
            self.assertEqual(len(z.namelist()), 15)
            for name in z.namelist():
                image = pymupdf.Pixmap(z.read(name))
                self.assertGreaterEqual(image.width, 1440)
        p.locator('[data-row=share]').nth(1).click()
        url = p.locator('[data-share-link]').input_value()
        self.assertIn('#trio-v1-2-', url)
        p.goto(url)
        expect(p.locator('#board button')).to_have_count(196)
        p.click('#workbook')
        expect(rows.first).to_contain_text(url.split('#')[1])
        expect(p.locator('#sdk-work-form [name=level]')).to_have_value('2')

    def test_mobile_files(self):
        p = self.open(320, 'index.html#hefte-compass-51')
        expect(p.locator('.sdk-work-item')).to_have_count(1)
        with p.expect_download() as png:
            p.click('[data-row=png]')
        self.check_compass(pymupdf.Pixmap(png.value.path().read_bytes()))
        p.check('[data-work-answers]')
        with p.expect_download() as archive:
            p.click('[data-work-zip]')
        with zipfile.ZipFile(archive.value.path()) as z:
            self.assertEqual(len(z.namelist()), 2)
            self.assertTrue(any(name.startswith('fasit/') for name in z.namelist()))
        p.click('[data-work-preview]')
        self.assertEqual(p.evaluate('document.documentElement.scrollWidth'), 320)
        pages = pymupdf.open(stream=p.pdf(format='A4', print_background=False), filetype='pdf')
        self.assertEqual(len(pages), 2)
        self.check_compass(pages[0].get_pixmap(matrix=pymupdf.Matrix(2, 2), colorspace=pymupdf.csGRAY))

    def test_collection(self):
        p = self.open(390)
        p.click('[data-route=workbook]')
        p.select_option('#sdk-work-form [name=family]', 'cappy-trio')
        p.select_option('#sdk-work-form [name=level]', '2')
        p.fill('[name=amount]', '40')
        p.click('[data-work-add]')
        p.click('[data-work-stop]')
        expect(p.locator('.sdk-work-status')).to_contain_text('Stansa')
        existing = p.locator('.sdk-work-item').count()
        p.click('[data-work-add]')
        expect(p.locator('.sdk-work-item')).to_have_count(existing + 40, timeout=90000)
        expect(p.locator('[data-work-stop]')).to_be_hidden()
        p.click('[data-work-preview]')
        expect(p.locator('.sdk-sheet-puzzle')).to_have_count(existing + 40)
        self.assertEqual(p.evaluate('document.documentElement.scrollWidth'), 390)

    def test_mobile_finish(self):
        for width, height, last in [(390, 750, 0), (320, 640, 4), (390, 780, 3)]:
            with self.subTest(width=width, last=last):
                p = self.open(width, 'cappydoku.html#5-1')
                p.set_viewport_size({'width': width, 'height': height})
                cells = p.locator('#board button')
                moves = [0, 7, 14, 16, 23]
                final = moves.pop(last)
                for i in moves:
                    cells.nth(i).tap()
                expect(p.locator('#board .cap')).to_have_count(4)
                p.reload()
                expect(p.locator('#board .cap')).to_have_count(4)
                cells.nth(final).tap()
                dialog = p.locator('#victory')
                expect(dialog).to_be_visible(timeout=1500)
                expect(dialog.locator('img')).to_be_visible()
                p.wait_for_function('document.querySelector("#victory img").naturalWidth > 0')
                self.assertEqual(dialog.locator('img').evaluate('e=>getComputedStyle(e).animationName'), 'cappy-dance')
                p.locator('#look').tap()
                expect(dialog).to_be_hidden()
                expect(p.locator('#board .cap')).to_have_count(5)
                p.tap('#undo')
                cells.nth(final).tap()
                p.tap('#again')
                expect(dialog).to_be_hidden()
                expect(p.locator('#board .cap')).to_have_count(0)
                expect(p.locator('#level')).to_have_value('5')

    def test_switch_touch(self):
        for width in (320, 390):
            with self.subTest(width=width):
                p = self.open(width, 'cappydoku.html#5-1')
                p.set_viewport_size({'width': width, 'height': width - 4})
                client = p.context.new_cdp_session(p)
                p.wait_for_function('document.fonts.status === "loaded"')
                cells = p.locator('#board button')
                tools = p.locator('.tools')
                p.evaluate("""() => {
                  const board = document.querySelector('#board'), v = visualViewport;
                  const bar = document.querySelector('.tools');
                  const tools = bar.querySelectorAll('[data-tool]:not([hidden])');
                  window.motion = [];
                  window.sample = name => {
                    const bg = getComputedStyle(document.body,'::before');
                    const value = JSON.stringify([scrollY,document.body.scrollTop,board.getBoundingClientRect().top,
                      bar.getBoundingClientRect().top, ...Array.from(tools, b => b.getBoundingClientRect().top),
                      getComputedStyle(document.documentElement).overflowY, v.offsetTop, v.height, v.pageTop,
                      bg.height, bg.transform, bg.backgroundPosition]);
                    if (motion.at(-1)?.[1] !== value) motion.push([name,value]);
                  };
                  for (const name of ['pointerdown','pointerup','touchstart','touchmove','touchend',
                                      'pointercancel','click','scroll','focusin'])
                    document.addEventListener(name, () => sample(name), true);
                  function frame() { sample('frame'); requestAnimationFrame(frame); }
                  frame();
                }""")

                def tap(target, delay=0, drift=0):
                    box = target.bounding_box()
                    x, y = box['x']+box['width']/2, box['y']+box['height']/2
                    for kind in (['Start', 'Move', 'End'] if drift else ['Start', 'End']):
                        client.send('Input.dispatchTouchEvent', {'type': 'touch'+kind,
                                    'touchPoints': [] if kind == 'End' else
                                    [{'x': x, 'y': y + (drift if kind == 'Move' else 0)}]})
                        if kind == 'Start' and delay:
                            p.wait_for_timeout(delay)

                for i, (delay, drift) in enumerate([(0, 0), (240, 0), (65, 9)]):
                    tools.evaluate('''(bar,offset)=>document.body.scrollBy(0,bar.getBoundingClientRect().top - innerHeight + offset)''',
                                   [64, 74, 68][i])
                    self.assertLess(p.locator('#board').bounding_box()['y'], 0)
                    p.evaluate('motion.length=0; sample("start")')
                    for tool, index, mark in [(2, 6+i, 'kryss'), (1, 11+i, 'kapybara')]:
                        button = p.locator(f'[data-tool="{tool}"]')
                        tap(button)
                        expect(button).to_have_attribute('aria-pressed', 'true')
                        expect(button.locator('.vp-selection-mark')).to_be_visible()
                        expect(tools.locator('[aria-pressed="true"]')).to_have_count(1)
                        tap(cells.nth(index), delay, drift)
                        p.wait_for_timeout(120)
                        label = cells.nth(index).get_attribute('aria-label')
                        trace = p.evaluate('sample("end"); motion.slice()')
                        print('switch', width, delay, drift, tool, label, trace[1:3], flush=True)
                        self.assertIn(mark, label)
                        self.assertEqual(len(trace), 1)
                        expect(button).to_have_attribute('aria-pressed', 'true')

    def test_stroke_frames(self):
        for width, zoom in [(320, None), (390, None), (320, False), (390, False), (320, True), (390, True)]:
            classic = zoom is None
            with self.subTest(width=width, zoom=zoom):
                p = self.open(width, 'cappydoku.html#' + ('5-1' if classic else 'trio-51'))
                p.set_viewport_size({'width': width, 'height': 710 if zoom else 840})
                if classic:
                    p.locator('#board button').nth(2).tap()
                    expect(p.locator('#board .cap')).to_have_count(1)
                    p.locator('#board button').nth(1).evaluate('''e => {
                      const child = document.createElement('span');
                      child.style.cssText = 'position:absolute;inset:0';
                      e.append(child);
                    }''')
                if zoom:
                    p.tap('#zoom')
                p.wait_for_function('document.fonts.status === "loaded"')
                board = p.locator('#board')
                client = p.context.new_cdp_session(p)
                p.evaluate("""() => {
                  const board = document.getElementById('board'), v = visualViewport;
                  let prev;
                  window.samples = [];
                  window.record = phase => {
                    const b = board.getBoundingClientRect();
                    const a = [scrollY, b.top, b.left, b.height, v.offsetTop, v.offsetLeft, v.height,
                               board.parentNode.scrollTop, board.parentNode.scrollLeft,
                               document.body.scrollTop, document.documentElement.scrollTop,
                               document.querySelector('.tools').getBoundingClientRect().top,
                               v.pageTop, v.scale, innerHeight];
                    if (!samples.length || a.some((x,i)=>x!==prev[i])) samples.push([phase,...a]);
                    prev = a;
                  };
                  for (const name of ['pointerdown','pointermove','pointerup','pointercancel','focusin',
                                      'touchstart','touchmove','touchend','touchcancel','scroll','click','lostpointercapture'])
                    document.addEventListener(name, () => record(name), true);
                  v.addEventListener('scroll', () => record('visual scroll'));
                  v.addEventListener('resize', () => record('visual resize'));
                  function frame() { record('frame'); requestAnimationFrame(frame); }
                  frame();
                }""")

                def touch(kind, x=0, y=0):
                    client.send('Input.dispatchTouchEvent', {'type': 'touch' + kind,
                                'touchPoints': [] if kind in ('Cancel', 'End') else [{'x': x, 'y': y}]})

                changes = []
                def check_scrollport():
                    self.assertEqual(p.evaluate("""[scrollY, document.documentElement.scrollTop,
                        getComputedStyle(document.documentElement).overflowY,
                        getComputedStyle(document.body).overflowY,
                        getComputedStyle(document.querySelector('#board')).touchAction]"""),
                                     [0, 0, 'hidden', 'auto', 'none'])

                for tool in (('1',) if classic else ('1', '2')):
                    if not classic:
                        p.tap('[data-tool="' + tool + '"]')
                    board.evaluate('''(e,zoom)=>document.body.scrollBy(0,e.getBoundingClientRect().top +
                                      (zoom ? 14 : -50))''', zoom or classic)
                    expected = []
                    paths = [([0, 14, 28], False), ([43, 29, 15], False), ([56, 57, 58, 59], False),
                             ([71, 86, 101], False), ([73, 72, 71, 70], True)]
                    if classic:
                        paths = [([1, 6, 11, 16, 21], False), ([23, 18, 13, 8, 3], False),
                                 ([22, 17, 12, 7, 2], False), ([4, 9, 14, 19, 24], True)]
                    for path, cancel in paths:
                        start, end = path[0], path[-1]
                        a, b = [p.locator('#board button').nth(i).bounding_box() for i in (start, end)]
                        p.evaluate('samples.length=0; record("start")')
                        def point(t):
                            return (a['x'] + a['width']/2 + (b['x'] - a['x'])*t,
                                    a['y'] + a['height']/2 + (b['y'] - a['y'])*t)
                        touch('Start', *point(0))
                        check_scrollport()
                        for step in range(1, 6):
                            touch('Move', *point(step/5))
                            p.wait_for_timeout(32)
                        self.assertGreater(p.locator('#board button', has_text='×').count(), len(expected))
                        check_scrollport()
                        touch('Cancel' if cancel else 'End')
                        p.wait_for_timeout(350)
                        check_scrollport()
                        trace = p.evaluate('record("settled"); samples.slice()')
                        if len(trace) > 1:
                            changes.append([tool, start, trace[:4]])
                        if not cancel:
                            expected.extend(i for i in path if not classic or i != 2)
                        actual = p.locator('#board button').evaluate_all(
                            'es=>es.flatMap((e,i)=>e.getAttribute("aria-label").endsWith(", kryss")?[i]:[])')
                        self.assertEqual(actual, sorted(expected))
                        self.assertEqual(p.locator('#board .cap').count(), int(classic))
                    if tool == '1':
                        # Erase a full mixed column, including the cap at one end.
                        cells = p.locator('#board button')
                        if not classic:
                            cells.nth(42).tap()
                        p.tap('[data-tool="0"]')
                        board.evaluate('e=>document.body.scrollBy(0,e.getBoundingClientRect().top+14)')
                        line = [2, 7, 12, 17, 22] if classic else [42, 28, 14, 0]
                        a, b = [cells.nth(i).bounding_box() for i in (line[0], line[-1])]
                        for abort in (True, False):
                            p.evaluate('samples.length=0; record("erase")')
                            touch('Start', *point(0))
                            check_scrollport()
                            touch('Move', *point(1))
                            p.wait_for_timeout(90)
                            expect(p.locator('#board .cap')).to_have_count(0)
                            expect(p.locator('#board button', has_text='×')).to_have_count(10)
                            touch('Cancel' if abort else 'End')
                            p.wait_for_timeout(350)
                            check_scrollport()
                            trace = p.evaluate('record("erase settled"); samples.slice()')
                            if len(trace) > 1:
                                changes.append(['erase', abort, trace[:4]])
                            if not abort:
                                p.tap('#undo')
                            expect(p.locator('#board .cap')).to_have_count(1)
                            restored = cells.evaluate_all(
                                'es=>es.flatMap((e,i)=>e.textContent==="×"?[i]:[])')
                            self.assertEqual(restored, sorted(expected))
                        if not classic:
                            p.tap('#undo')
                            expect(p.locator('#board .cap')).to_have_count(0)
                    for count in ((10, 5, 0) if classic else (10, 6, 3, 0)):
                        p.evaluate('samples.length=0; record("before undo")')
                        p.tap('#undo')
                        expect(p.locator('#board button[aria-label$=", kryss"]')).to_have_count(count)
                        trace = p.evaluate('record("after undo"); samples.slice()')
                        if len(trace) > 1:
                            changes.append([tool, 'undo', trace[:4]])
                print('trace', width, 'zoom', zoom, 'changes', changes[:2], flush=True)
                self.assertEqual(changes, [])

    def test_upward_swipes(self):
        for width in (320, 390):
            with self.subTest(width=width):
                p = self.open(width, 'cappydoku.html#5-1')
                client = p.context.new_cdp_session(p)
                p.wait_for_function('document.fonts.status === "loaded"')
                p.set_viewport_size({'width': width, 'height': 680})
                p.evaluate("""() => {
                  const board = document.querySelector('#board'), bar = document.querySelector('.tools');
                  const v = visualViewport;
                  window.trace = [];
                  window.sample = () => {
                    const bg = getComputedStyle(document.body, '::before');
                    const state = [scrollY, document.body.scrollTop, board.getBoundingClientRect().top,
                      bar.getBoundingClientRect().top, v.offsetTop, v.pageTop, v.height,
                      bg.height, bg.backgroundPosition, bg.transform];
                    if (trace.at(-1)?.some((x,i)=>x!==state[i]) !== false) trace.push(state);
                  };
                  for (const name of ['touchstart','touchmove','touchend','pointerdown','pointermove',
                                      'pointerup','pointercancel','scroll','resize'])
                    window.addEventListener(name, sample, true);
                  v.addEventListener('resize', sample);
                  v.addEventListener('scroll', sample);
                  function frame() { sample(); requestAnimationFrame(frame); }
                  frame();
                }""")
                cells = p.locator('#board button')
                for tool, columns in [(2, [0, 1]), (1, [2, 3]), (0, [0, 1, 2, 3])]:
                    p.tap(f'[data-tool="{tool}"]')
                    p.locator('#board').evaluate('e=>document.body.scrollBy(0,e.getBoundingClientRect().top+8)')
                    for col in columns:
                        a, b = [cells.nth(i).bounding_box() for i in (20+col, col)]
                        x, y = a['x']+a['width']/2, a['y']+a['height']/2
                        p.evaluate('trace.length=0; sample()')
                        for step in range(9):
                            client.send('Input.dispatchTouchEvent', {
                                'type': 'touchMove' if step else 'touchStart',
                                'touchPoints': [{'x': x, 'y': y + (b['y']-a['y'])*step/8}]})
                            p.wait_for_timeout(24)
                        client.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                        p.wait_for_timeout(350)
                        trace = p.evaluate('sample(); trace.slice()')
                        self.assertEqual(trace[0][0], 0)
                        self.assertGreater(trace[0][1], 0)
                        self.assertEqual(len(trace), 1, trace[:4])
                        for row in range(5):
                            self.assertEqual(cells.nth(row*5+col).text_content(), '' if tool == 0 else '×')
                # Model changes in host height. Only visualViewport.height should change.
                p.evaluate('trace.length=0; sample()')
                for height in (630, 725, 680):
                    p.set_viewport_size({'width': width, 'height': height})
                    p.wait_for_function('h=>visualViewport.height===h', arg=height)
                    p.evaluate('sample()')
                trace = p.evaluate('trace.slice()')
                self.assertGreaterEqual(len(trace), 4)
                self.assertEqual(len({tuple(row[:6]+row[7:]) for row in trace}), 1, trace[:5])
                print('upward', width, '8 strokes stable; resize', trace[0][:8], flush=True)
                p.emulate_media(media='print')
                expect(p.locator('body')).to_have_css('position', 'static')
                expect(cells).to_have_count(25)
                expect(p.locator('#paper-code')).to_be_visible()

    def test_touch_scroll(self):
        for tool in ('1', '2'):
            with self.subTest(tool=tool):
                p = self.open(390, 'cappydoku.html#trio-51')
                p.set_viewport_size({'width': 390, 'height': 710})
                p.tap('#zoom')
                p.tap('[data-tool="' + tool + '"]')
                board = p.locator('#board')
                board.evaluate('e=>document.body.scrollBy(0,e.getBoundingClientRect().top+14)')
                a = p.locator('#board button').first.bounding_box()
                x, y = a['x']+a['width']/2, a['y']+a['height']/2
                client = p.context.new_cdp_session(p)

                def touch(kind, y=None):
                    client.send('Input.dispatchTouchEvent', {'type': 'touch' + kind,
                                'touchPoints': [] if y is None else [{'x': x, 'y': y}]})

                start = p.evaluate('document.body.scrollTop')
                self.assertGreater(start, 0)
                touch('Start', y)
                if tool == '1':
                    expect(p.locator('#board.holding')).to_be_visible()
                positions = []
                for offset in (24, 60, 90, 115):
                    # Spread the four movements over a realistic finger stroke.
                    p.wait_for_timeout(60)
                    touch('Move', y + offset)
                    positions.append(p.evaluate('document.body.scrollTop'))
                touch('End')
                # The provisional × appears before pointerup commits the stroke.
                marked = p.locator('#board button[aria-label$=", kryss"]')
                expect(marked).to_have_count(3)
                expect(p.locator('#undo')).to_be_enabled()
                positions.append(p.evaluate('document.body.scrollTop'))
                print('body scrollTop', tool, start, positions, flush=True)
                self.assertEqual(set(positions), {start})
                # Allow time to lift the finger and reach the toolbar. Chrome
                # can suppress the click on an immediate post-swipe touchend.
                p.wait_for_timeout(350)
                self.assertEqual(p.evaluate('document.body.scrollTop'), start)
                p.tap('#undo')
                expect(marked).to_have_count(0)
                p.evaluate('document.body.scrollTo(0,0)')
                background = '''() => {
                    const layer = getComputedStyle(document.body,'::before');
                    return [layer.backgroundImage, layer.position, layer.height,
                            getComputedStyle(document.body).backgroundImage];
                }'''
                before = p.evaluate(background)
                self.assertIn('url(', before[0])
                self.assertEqual((before[1], before[3]), ('fixed', 'none'))
                touch('Start', 148)
                for pos in (132, 110, 90, 65):
                    touch('Move', pos)
                touch('End')
                p.wait_for_function('document.body.scrollTop > 10', timeout=2000)
                self.assertEqual(p.evaluate('scrollY'), 0)
                self.assertEqual(p.evaluate(background), before)

    def test_victory(self):
        for width, code in [(320, '5-1'), (390, 'trio-51'), (1280, 'compass-51'),
                            (390, 'small-26'), (1280, 'duo-1')]:
            p = self.open(width, 'index.html#hefte-' + code)
            expect(p.locator('.sdk-work-item')).to_have_count(1)
            p.check('[data-work-answers]')
            p.click('[data-work-preview]')
            answer = p.locator('.sdk-sheet-puzzle').last
            indices = answer.locator('circle').evaluate_all('es=>es.map(e=>+e.dataset.animal)')
            self.assertGreaterEqual(len(indices), 5)
            p.goto(answer.locator('a').get_attribute('href'))
            if width == 390:
                p.click('#zoom')
                p.emulate_media(reduced_motion='reduce')
            level = p.locator('#level').input_value()
            for i in indices:
                expect(p.locator('#victory')).to_be_hidden()
                cell = p.locator('#board button').nth(i)
                cell.tap() if width < 500 else cell.click()
            dialog = p.locator('#victory')
            expect(dialog).to_be_visible()
            box = dialog.bounding_box()
            self.assertTrue(0 <= box['x'] and box['x'] + box['width'] <= width)
            self.assertTrue(0 <= box['y'] and box['y'] + box['height'] <= 880)
            if width == 390:
                self.assertEqual(dialog.locator('img').evaluate('e=>getComputedStyle(e).animationName'), 'none')
            p.keyboard.press('Escape')
            expect(dialog).to_be_hidden()
            p.reload()
            expect(p.locator('#board .cap')).to_have_count(len(indices))
            expect(dialog).to_be_hidden()
            p.click('#undo')
            last = p.locator('#board button').nth(indices[-1])
            last.tap() if width < 500 else last.click()
            p.tap('#again') if width < 500 else p.click('#again')
            expect(dialog).to_be_hidden()
            expect(p.locator('#board .cap')).to_have_count(0)
            expect(p.locator('#level')).to_have_value(level)
            self.assertNotIn('#' + code, p.url)

    def test_fresh_entry(self):
        p = self.open(390)
        cells = p.locator('#board button')

        def puzzle():
            expect(p.locator('#viewport')).to_be_visible()
            expect(cells).to_have_count(25)
            expect(p.locator('#progress')).to_have_text('0 av 5 kapybaraar' if not p.locator('#board .cap').count()
                                                       else '1 av 5 kapybaraar')
            self.assertNotRegex(p.locator('main').text_content().lower(), r'fast(?:e)? brett|nylaga|reservebrett|av 100')
            code = p.evaluate('location.hash.slice(1)')
            expect(p.locator('#workbook')).to_have_attribute('href', 'index.html#hefte-' + code)
            expect(p.locator('#paper-code')).to_contain_text(code)
            return code, cells.evaluate_all('es=>es.map(e=>e.dataset.letter).join("")')

        p.click('a[href="cappydoku.html"]')
        first = puzzle()
        self.assertTrue(first[0].startswith('5-v1-0-'))
        cells.first.tap()
        p.reload()
        self.assertEqual(puzzle(), first)
        expect(p.locator('#board .cap')).to_have_count(1)
        p.goto(self.base + 'cappydoku.html')
        second = puzzle()
        p.tap('#resume')
        expect(p.locator('#board .cap')).to_have_count(1)
        self.assertEqual(puzzle(), first)
        p.go_back()
        expect(p.locator('#board .cap')).to_have_count(0)
        self.assertEqual(puzzle(), second)
        p.go_forward()
        expect(p.locator('#board .cap')).to_have_count(1)
        self.assertEqual(puzzle(), first)
        p.goto(self.base + 'cappydoku.html')
        third = puzzle()
        for values in zip(first, second, third):
            self.assertEqual(len(set(values)), 3)
        p.add_init_script('window.Worker = class { constructor() { throw Error("offline"); } };')
        p.goto(self.base + 'cappydoku.html')
        fixed = puzzle()
        self.assertRegex(fixed[0], r'^5-[0-9]+$')
        cells.first.tap()
        p.reload()
        self.assertEqual(puzzle(), fixed)
        expect(p.locator('#board .cap')).to_have_count(1)
        p.goto(self.base + 'cappydoku.html#5-999')
        self.assertNotEqual(puzzle()[0], fixed[0])
        p.goto(self.base + 'cappydoku.html#trio-v1-2-114y4e')
        expect(p.locator('#generation')).to_contain_text('ei anna oppgåve på same nivå')
        expect(p.locator('#retry')).to_have_text('Prøv same brett att')
        p.get_by_role('button', name='Opne ei anna oppgåve').click()
        expect(cells).to_have_count(196)
        self.assertTrue(p.url.endswith('#trio-51'))
        expect(p.locator('#progress')).to_have_text('0 av 42 kapybaraar')

    def test_erase_compass(self):
        p = self.open(1280, 'cappydoku.html#compass-51')
        cells = p.locator('#board button')
        arrows = p.locator('#board .arrow')
        before = arrows.all_text_contents()
        self.assertEqual(len(before), 11)
        cells.nth(15).click()
        p.click('[data-tool="2"]')
        cells.nth(17).click()
        p.click('[data-tool="0"]')
        p.locator('#board').scroll_into_view_if_needed()
        a, b = [cells.nth(i).bounding_box() for i in (15, 18)]
        y = a['y'] + a['height']/2
        p.mouse.move(a['x'] + a['width']/2, y)
        p.mouse.down()
        p.mouse.move(b['x'] + b['width']/2, y)
        p.mouse.up()
        expect(p.locator('#board .cap')).to_have_count(0)
        expect(p.locator('#board button', has_text='×')).to_have_count(0)
        self.assertEqual(arrows.all_text_contents(), before)
        p.keyboard.press('Control+z')
        expect(p.locator('#board .cap')).to_have_count(1)
        expect(p.locator('#board button', has_text='×')).to_have_count(1)
        cells.nth(15).press('Space')
        expect(p.locator('#board .cap')).to_have_count(0)
        self.assertEqual(arrows.all_text_contents(), before)

    def test_vibration(self):
        p = self.open(390, 'cappydoku.html#5-1')
        client = p.context.new_cdp_session(p)
        p.add_init_script("""window.pulses = [];
            navigator.vibrate = ms => { pulses.push(ms); return false; };""")
        p.reload()
        toggle = p.locator('#vibration')
        expect(toggle).to_be_checked()
        cells = p.locator('#board button')
        cells.nth(1).tap()

        def swipe(row):
            p.locator('#board').scroll_into_view_if_needed()
            for kind, index in [('Start', 0), ('Move', 4), ('End', None)]:
                points = []
                if index is not None:
                    box = cells.nth(row*5 + index).bounding_box()
                    points.append({'x': box['x'] + box['width']/2, 'y': box['y'] + box['height']/2})
                client.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': points})
            p.wait_for_timeout(100)

        swipe(0)
        expect(p.locator('#board .cap')).to_have_count(1)
        expect(p.locator('#board button', has_text='×')).to_have_count(4)
        self.assertEqual(p.evaluate('pulses'), [10])
        swipe(0)
        self.assertEqual(p.evaluate('pulses'), [10])
        p.tap('[data-tool="0"]')
        cells.first.tap()
        expect(p.locator('#board button', has_text='×')).to_have_count(3)
        expect(p.locator('#board .cap')).to_have_count(1)
        swipe(0)
        swipe(0)  # No change, so a single undo must restore the mixed row.
        self.assertEqual(p.evaluate('pulses'), [10])
        p.reload()
        p.tap('#undo')
        expect(p.locator('#board button', has_text='×')).to_have_count(3)
        expect(p.locator('#board .cap')).to_have_count(1)
        p.tap('#undo')
        expect(p.locator('#board button', has_text='×')).to_have_count(4)
        swipe(1)
        self.assertEqual(p.evaluate('pulses'), [10])
        toggle.uncheck()
        p.reload()
        expect(toggle).not_to_be_checked()
        swipe(2)
        self.assertEqual(p.evaluate('pulses'), [])
        toggle.check()
        p.evaluate('() => { navigator.vibrate = () => { throw Error("denied"); }; }')
        swipe(3)
        p.add_init_script('Object.defineProperty(navigator,"vibrate",{value:undefined})')
        p.reload()
        expect(toggle).to_be_hidden()
        swipe(4)
        expect(p.locator('#board button', has_text='×')).to_have_count(24)

    def test_hold(self):
        for width, code in [(320, '5-1'), (390, 'trio-51'), (1280, 'trio-51')]:
            p = self.open(width, 'cappydoku.html#' + code)
            cells = p.locator('#board button')
            p.locator('#board').scroll_into_view_if_needed()
            a, b = [cells.nth(i).bounding_box() for i in [0, 2]]
            y = a['y'] + a['height']/2
            x, end = [v['x'] + v['width']/2 for v in [a, b]]
            if width < 500:
                client = p.context.new_cdp_session(p)

                def touch(kind, x=None):
                    client.send('Input.dispatchTouchEvent', {'type': 'touch' + kind,
                                'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
                touch('Start', x)
                expect(p.locator('#board.holding')).to_be_visible()
                touch('Move', end)
                touch('Cancel')
                expect(p.locator('#board button', has_text='×')).to_have_count(0)
                touch('Start', x)
                expect(p.locator('#board.holding')).to_be_visible()
                touch('Move', end)
                touch('End')
            else:
                p.mouse.move(x, y)
                p.mouse.down()
                expect(p.locator('#board.holding')).to_be_visible()
                p.mouse.move(end, y)
                p.mouse.up()
            expect(p.locator('#board button', has_text='×')).to_have_count(3)
            expect(p.locator('#board .cap')).to_have_count(0)
            p.reload()
            p.click('#undo')
            expect(p.locator('#board button', has_text='×')).to_have_count(0)
            cells.first.tap() if width < 500 else cells.first.click()
            expect(p.locator('#board .cap')).to_have_count(1)
            p.locator('#board').scroll_into_view_if_needed()
            a, b = [cells.nth(i).bounding_box() for i in [0, 10 if width == 320 else 28]]
            x, y = a['x'] + a['width']/2, a['y'] + a['height']/2
            end_y = b['y'] + b['height']/2
            if width < 500:
                touch('Start', x)
                expect(p.locator('#board.holding')).to_be_visible()
                y = end_y
                touch('Move', x)
                touch('End')
            else:
                p.mouse.move(x, y)
                p.mouse.down()
                expect(p.locator('#board.holding')).to_be_visible()
                p.mouse.move(x, end_y)
                p.mouse.up()
            expect(p.locator('#board .cap')).to_have_count(1)
            expect(p.locator('#board button', has_text='×')).to_have_count(2)
            p.click('#undo')
            p.click('#zoom')
            p.click('#pan')
            expect(p.locator('#board.panning')).to_be_visible()
            if width == 390:
                view = p.locator('#viewport')
                view.scroll_into_view_if_needed()
                rect = view.bounding_box()
                y = rect['y'] + rect['height'] * .75
                touch('Start', rect['x'] + rect['width'] * .8)
                touch('Move', rect['x'] + rect['width'] * .2)
                touch('End')
                self.assertGreater(view.evaluate('e=>e.scrollLeft'), 0)
                expect(p.locator('#board button', has_text='×')).to_have_count(0)
                expect(p.locator('#board .cap')).to_have_count(1)
            p.click('[data-tool="2"]')
            expect(p.locator('#board.crossing')).to_be_visible()


if __name__ == '__main__':
    unittest.main()
