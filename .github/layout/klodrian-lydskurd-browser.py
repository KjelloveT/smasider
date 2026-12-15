"""Playwright smoke/regression test for the two public app routes.

python .github/layout/klodrian-lydskurd-browser.py http://127.0.0.1:18271 [Chromium]
Set VYRDEPIL_TEST_PROXY for an HTTPS preview via a local test proxy.
"""
import io
import math
import os
from pathlib import Path
import struct
import sys
from urllib.parse import urlsplit
import wave

from playwright.sync_api import Error, expect, sync_playwright


def measure(locator):
    return locator.evaluate("e => [e.clientWidth, e.clientHeight, e.scrollWidth, e.scrollHeight]")


def click_at_centre(page, locator, touch=False):
    # The app can replace the control while finishing startup or redrawing
    # the tracks. A normal locator action retries against the current DOM
    # and only dispatches if the centre receives the pointer events.
    if touch:
        locator.tap()
    else:
        locator.click()


def swipe_up_on_canvas(page, canvas):
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    dev = page.context.new_cdp_session(page)
    x = box["x"] + box["width"] * 0.35
    y = box["y"] + box["height"] * 0.65
    dev.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    dev.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y - 36}]})
    dev.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    dev.detach()


def game(page, is_touch):
    menu = page.locator("#menuScreen")
    start = page.locator("#btnStart")
    canvas = page.locator("#gameCanvas")
    expect(start).to_be_enabled()
    page.locator(".menu-card").evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
    _, menu_h, _, menu_content = measure(menu)
    assert menu_h >= 260 and menu_content <= menu_h + 1, (menu_h, menu_content)
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    click_at_centre(page, page.locator('.dbtn[data-d="5"]'), is_touch)
    click_at_centre(page, page.locator('.obtn[data-op="×"]'), is_touch)
    click_at_centre(page, start, is_touch)
    expect(menu).to_be_hidden()
    expect(canvas).to_be_visible()
    viewport = page.viewport_size
    width, height, _, _ = measure(canvas)
    assert height >= (155 if viewport["width"] <= 390 else 250), (width, height)
    assert abs(width / height - 16 / 9) < 0.02, (width, height)
    assert page.evaluate("() => G.diff === 5 && G.ops.includes('×') && G.targetLane === 1")

    def step(delta):
        target = page.evaluate("() => G.targetLane") + delta
        if is_touch:
            click_at_centre(page, page.locator("#dUp" if delta < 0 else "#dDown"), is_touch)
        else:
            page.keyboard.press("ArrowUp" if delta < 0 else "ArrowDown")
        page.wait_for_function("lane => G.targetLane === lane", arg=target, timeout=3000)

    if is_touch:
        swipe_up_on_canvas(page, canvas)
        assert page.evaluate("() => G.targetLane") == 0
        step(1)
    step(1)
    assert page.evaluate("() => G.targetLane") == 2
    right_lane = page.evaluate("() => G.gates.find(gate => gate.isCorrect).lane")
    for _ in range(abs(right_lane - 2)):
        step(1 if right_lane > 2 else -1)
    page.wait_for_function("() => G.correct === 1 && G.timeLeft < 89", timeout=15000)
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    point = (box["x"] + box["width"] * 35 / 800, box["y"] + box["height"] * 18 / 450)
    if is_touch:
        page.touchscreen.tap(*point)
    else:
        page.mouse.click(*point)
    expect(menu).to_be_visible()
    expect(canvas).to_be_hidden()
    expect(page.locator('.dbtn.active')).to_have_attribute("data-d", "5")
    expect(page.locator(".obtn.active")).to_have_count(3)
    print(f"Kludre Klodrian {viewport['width']}×{viewport['height']}: meny {menu_h}px, "
          f"spel {width}×{height}px, svar og retur OK", flush=True)


def audio_state(page):
    return page.evaluate("""() => ({
      tracks: LS.state.data.tracks.map(t => ({id:t.id, muted:t.muted, soloed:t.soloed, pan:t.pan})),
      clips: LS.state.data.clips.map(c => ({ id:c.id, trackId:c.trackId, time:c.timeStart, len:c.srcLen })),
      playhead: LS.state.data.view.playhead
    })""")


def assert_tracks(page, count):
    assert page.evaluate("""() => {
        const canvas = document.getElementById('lanesCanvas').getBoundingClientRect();
        const rows = [...document.querySelectorAll('.ls-track-head')];
        return rows.every((row, i) => {
            const box = row.getBoundingClientRect();
            const controls = [...row.querySelectorAll('button, input')].filter(e => e.getClientRects().length);
            return Math.abs(box.top - canvas.top - LS.render.trackTop(i)) < 1 &&
                box.height === LS.render.trackHeight() && row.scrollHeight <= row.clientHeight &&
                controls.every(e => {
                    const rect = e.getBoundingClientRect();
                    return rect.height > 0 && rect.width > 0 &&
                           rect.top >= box.top && rect.bottom <= box.bottom &&
                           rect.left >= box.left && rect.right <= box.right;
                });
        }) && canvas.height === LS.render.rulerHeight() + rows.length * LS.render.trackHeight();
    }"""), audio_state(page)
    expect(page.locator(".ls-track-head")).to_have_count(count)


def assert_mix(page, index, mode, label, touch):
    before = audio_state(page)
    button = page.get_by_role("button", name=f"{label} {index + 1}", exact=True)
    click_at_centre(page, button, touch)
    after = audio_state(page)
    expected = before["tracks"]
    expected[index][mode] = not expected[index][mode]
    assert after["tracks"] == expected, (mode, after)
    assert after["clips"] == before["clips"]
    expect(button).to_have_attribute("aria-pressed", str(expected[index][mode]).lower())


def wav_bytes(freq):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as file:
        file.setparams((1, 2, 12000, 0, "NONE", "not compressed"))
        file.writeframes(b"".join(struct.pack("<h", round(5000 * math.sin(2 * math.pi * freq * i / 12000)))
                                  for i in range(14400)))
    return buffer.getvalue()


def audio(page, is_touch):
    expect(page.locator(".ls-track-head")).to_have_count(2)
    assert_tracks(page, 2)
    assert_mix(page, 0, "muted", "Demp spor", is_touch)
    assert_mix(page, 0, "soloed", "Solo på spor", is_touch)
    for _ in range(3):
        page.locator("#addTrackBtn").click()
    assert_tracks(page, 5)
    assert_mix(page, 0, "muted", "Demp spor", is_touch)
    assert_mix(page, 0, "soloed", "Solo på spor", is_touch)
    assert_mix(page, 3, "muted", "Demp spor", is_touch)
    assert_mix(page, 3, "soloed", "Solo på spor", is_touch)
    pan = page.locator('.ls-track-head').first.locator('input[aria-label^="Panorering"]')
    if is_touch:
        expect(pan).to_be_hidden()
        expect(page.locator(".ls-track-order").first).to_be_hidden()
    else:
        expect(pan).to_be_visible()
        pan.click(position={"x": pan.bounding_box()["width"] - 3, "y": 7})
        assert audio_state(page)["tracks"][0]["pan"] > 0

    files = [{"name": f"syntetisk-{freq}.wav", "mimeType": "audio/wav", "buffer": wav_bytes(freq)}
             for freq in [330, 550]]
    with page.expect_file_chooser() as choice:
        page.locator("#importBtn").click()
    choice.value.set_files(files)
    page.wait_for_function("() => LS.state.data.clips.length === 2")
    before = audio_state(page)
    assert before["clips"][0]["trackId"] == before["tracks"][0]["id"]
    assert abs(before["clips"][1]["time"] - 1.2) < 0.01

    def point(clip, index):
        return page.locator("#lanesCanvas").evaluate("""(e,[clip,index])=>{
            const box = e.getBoundingClientRect();
            return [box.left + LS.render.timeToX(clip.time + clip.len / 2),
                    box.top + LS.render.trackTop(index) + 62];
        }""", [clip, index])

    first = before["clips"][0]
    page.locator(".ls-track-head").nth(1).scroll_into_view_if_needed()
    x, y = point(first, 0)
    _, target_y = point(first, 1)
    if not is_touch:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 12, target_y, steps=10)
        page.mouse.up()
        after = audio_state(page)
        moved = next(clip for clip in after["clips"] if clip["id"] == first["id"])
        assert moved["trackId"] == before["tracks"][1]["id"], moved
        click_at_centre(page, page.get_by_role("button", name="Flytt spor 2 opp", exact=True))
        ordered = audio_state(page)
        assert [t["id"] for t in ordered["tracks"]] == [
            before["tracks"][i]["id"] for i in [1, 0, 2, 3, 4]]
        assert ordered["clips"] == after["clips"]
        assert_tracks(page, 5)
        actual = page.evaluate("""clip => LS.render.clipAt(
              LS.render.timeToX(clip.time + clip.len / 2), LS.render.trackTop(0) + 62)?.id""", moved)
        assert actual == moved["id"]

    page.locator(".ls-track-head-spacer").scroll_into_view_if_needed()
    canvas = page.locator("#lanesCanvas")
    box = canvas.bounding_box()
    if is_touch:
        page.touchscreen.tap(box["x"] + 55, box["y"] + 14)
    else:
        page.mouse.click(box["x"] + 55, box["y"] + 14)
    assert audio_state(page)["playhead"] > 0
    assert_tracks(page, 5)
    first_row = page.locator(".ls-track-head").first
    row_h = round(first_row.bounding_box()["height"])
    _, _, _, contents = measure(first_row)
    viewport = page.viewport_size
    print(f"Lydskurd {viewport['width']}×{viewport['height']}: sporhovud {row_h}px, "
          f"innhald {contents}px, Demp/Solo, klipp og tidsline OK", flush=True)


CASES = [
    ("kludre_klodrian", game, [(844, 390, True), (1366, 568, False), (320, 640, True),
                             (390, 844, True), (1440, 900, False)]),
    ("lydskurd", audio, [(768, 1024, False), (1366, 768, False), (390, 844, True)]),
]


def open_app(page, target):
    for attempt in range(3):
        try:
            response = page.goto(target, wait_until="domcontentloaded", timeout=75000)
            assert response.ok and response.url == target, (response.status, response.url)
            return
        except Error as exc:
            if attempt == 2 or not any(msg in str(exc) for msg in ("ERR_TIMED_OUT", "ERR_CONNECTION_RESET", "Timeout")):
                raise
            print("Prøver same adresse etter mellombels nettfeil.", flush=True)


if __name__ == "__main__":
    proxy_value = os.environ.get("VYRDEPIL_TEST_PROXY")
    proxy = urlsplit(proxy_value) if proxy_value else None
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=str(Path(sys.argv[2]).resolve()) if len(sys.argv) > 2 else None,
            proxy={"server": f"{proxy.scheme}://{proxy.hostname}:{proxy.port}"} if proxy else None)
        for app, test, sizes in CASES:
            if len(sys.argv) > 3 and app not in sys.argv[3:]:
                continue
            for w, h, is_touch in sizes:
                page = browser.new_page(viewport={"width": w, "height": h}, is_mobile=is_touch,
                                        has_touch=is_touch, ignore_https_errors=bool(proxy))
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                open_app(page, sys.argv[1].rstrip("/") + "/" + app + "/")
                test(page, is_touch)
                assert not errors, errors
                page.context.close()
        browser.close()

