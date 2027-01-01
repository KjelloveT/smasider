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


def game(page, is_touch):
    def tap(selector):
        click_at_centre(page, page.locator(selector), is_touch)

    def solve():
        text = page.locator("#question").inner_text()
        a, _, b, *_ = text.split()
        answer = str(int(a) + int(b))
        choices = page.locator("#answers button").all_text_contents()
        assert len(set(choices)) == 3 and answer in choices
        if is_touch:
            tap(f"#answers button:nth-child({choices.index(answer)+1})")
        else:
            page.keyboard.press(str(choices.index(answer)+1))
        expect(page.locator("#feedback")).to_contain_text("Rett!")

    expect(page.locator("#start")).to_be_enabled()
    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    tap("#next")
    tap("#start")
    expect(page.locator("#menu")).to_be_hidden()
    expect(page.locator("#water")).to_be_visible()
    expect(page.locator("#answers button")).to_have_count(3)
    portrait = page.viewport_size["height"] > page.viewport_size["width"]
    image = "reef-mobile.jpg" if portrait else "reef.jpg"
    page.wait_for_function("""file => getComputedStyle(document.querySelector('#sea'), '::before')
        .backgroundImage.includes(file)""", arg=image)
    solve()
    expect(page.locator("#feedback")).to_be_hidden()
    solve()
    expect(page.locator("#feedback")).to_be_hidden()
    expect(page.locator("#sea")).not_to_have_attribute("data-area", "reef")
    tap("#pause")
    tap("#rest .back")
    expect(page.locator("#level")).to_contain_text("Ut frå land")
    tap(".brand .shop")
    tap('[data-key="6"]')
    expect(page.locator("#garden .placed")).to_have_count(1)
    page.reload()
    tap(".brand .shop")
    expect(page.locator("#garden .placed")).to_have_count(1)
    expect(page.locator("#balance")).to_have_text("0")
    expect(page.locator("#balance img")).to_be_visible()
    tap("#bays button:last-child")
    expect(page.locator("#garden .placed")).to_have_count(1)
    tap('[data-key="12"]')
    expect(page.locator("#receipt")).to_contain_text("manglar 25")
    expect(page.locator("#balance")).to_have_text("0")
    tap("#bays button:first-child")
    expect(page.locator("#garden .placed")).to_have_count(1)
    tap("#home .back")
    tap("#modes button:last-child")
    tap("#start")
    expect(page.locator("#garden")).to_be_hidden()
    expect(page.locator("#status")).to_contain_text("Djuphavet")
    expect(page.locator("#clock")).to_be_visible()
    tap("#motion")
    solve()
    print(f"Kludre Klodrian {page.viewport_size}: svar, butikk og begge spelmåtane OK", flush=True)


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

