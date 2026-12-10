"""Exercise the two public routes on a local server or Azure PR preview.

python .github/layout/rissverk-banelagar-browser.py http://127.0.0.1:18275 [Chromium]
Set VYRDEPIL_TEST_PROXY if Chromium needs a proxy for the preview.
"""
import json
import os
from pathlib import Path
import re
import struct
import sys
from urllib.parse import urlsplit
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright


SIZES = [(320, 640, True), (390, 844, True), (844, 390, True),
         (768, 1024, False), (1366, 568, False), (1440, 900, False)]


def press(locator, touch):
    locator.tap() if touch else locator.click()


def fits_page(page):
    width = page.viewport_size["width"]
    measured = page.evaluate("document.documentElement.scrollWidth")
    assert measured == width, (width, measured)


def drag(page, start, end, touch):
    if not touch:
        page.mouse.move(*start)
        page.mouse.down()
        page.mouse.move(*end, steps=6)
        page.mouse.up()
        return
    cdp = page.context.new_cdp_session(page)
    cdp.send("Input.dispatchTouchEvent", {
        "type": "touchStart", "touchPoints": [{"x": start[0], "y": start[1]}]})
    for step in range(1, 7):
        x = start[0] + (end[0] - start[0]) * step / 6
        y = start[1] + (end[1] - start[1]) * step / 6
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    cdp.detach()


def rissverk_before_app_catalog(page, target):
    catalog = "**/json/apps.json"
    page.route(catalog, lambda route: route.abort())
    try:
        response = page.goto(target, wait_until="domcontentloaded", timeout=75000)
        assert response.ok and response.url == target, (response.status, response.url)
        expect(page.locator('[data-tool="rect"]')).to_be_visible()
        expect(page.locator(".vp-migrated-intro")).to_have_count(0)
        fits_page(page)
        stage_y = round(page.locator("#stage").bounding_box()["y"])
        assert stage_y < 480, stage_y
        print(f"Rissverk 320×640 utan appkatalog: teikneflata y={stage_y}px", flush=True)
    finally:
        page.unroute(catalog)


def rissverk(page, touch):
    stage = page.locator("#stage")
    toolbar = page.locator(".rv-toolbar")
    tips = page.locator("#tipsBtn")
    rect_tool = page.locator('[data-tool="rect"]')
    expect(rect_tool).to_be_enabled()
    expect(page.locator(".vp-migrated-intro")).to_be_visible(timeout=30000)
    fits_page(page)
    window = page.viewport_size
    stage_y = round(stage.bounding_box()["y"])
    assert stage_y < min(window["height"] - 30, 620), stage_y
    assert tips.bounding_box()["x"] + tips.bounding_box()["width"] <= window["width"]
    title = page.get_by_role("heading", name="Rissverk", exact=True)
    assert title.evaluate("e => {const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length;}") == 1
    if window["width"] <= 844:
        assert toolbar.evaluate("e => e.scrollWidth > e.clientWidth && getComputedStyle(e).overflowX === 'auto'")

    press(tips, touch)
    expect(page.locator("#tipsOverlay")).to_be_visible()
    press(page.locator("#tipsCloseBtn"), touch)
    expect(page.locator("#tipsOverlay")).to_be_hidden()
    press(rect_tool, touch)
    stage.scroll_into_view_if_needed()
    drawing = page.locator("#artboard").bounding_box()
    frame = stage.bounding_box()
    left = max(0, drawing["x"], frame["x"] + 6)
    top = max(0, drawing["y"], frame["y"] + 6)
    right = min(window["width"], drawing["x"] + drawing["width"], frame["x"] + frame["width"] - 6)
    bottom = min(window["height"], drawing["y"] + drawing["height"], frame["y"] + frame["height"] - 6)
    assert right - left >= 85 and bottom - top >= 85, (left, top, right, bottom)
    start = (left + 15, top + 15)
    end = (left + 75, top + 70)
    drag(page, start, end, touch)
    shape = page.locator("#scene rect")
    expect(shape).to_have_count(1)
    press(page.locator('[data-tool="select"]'), touch)
    layer = page.locator("#layerList [role=treeitem]")
    press(layer.locator('[data-action="name"]'), touch)
    expect(layer).to_have_attribute("aria-selected", "true")
    prop = page.locator(".rv-prop-grid .rv-prop-row").filter(has_text="Breidd").locator("input")
    expect(prop).to_be_visible()
    expect(prop).to_be_editable()
    prop_width = page.wait_for_function("""() => {
        const rows = [...document.querySelectorAll('.rv-prop-grid .rv-prop-row')];
        const width = rows.find(row => row.firstElementChild.textContent === 'Breidd');
        return Math.round(width?.querySelector('input')?.getBoundingClientRect().width || 0);
    }""").json_value()
    assert prop_width >= 70, prop_width
    original = float(prop.input_value())
    original_rendered_width = shape.bounding_box()["width"]
    prop.fill(str(round(original) + 23))
    prop.press("Tab")
    assert abs(float(prop.input_value()) - original) > 20
    page.wait_for_function(
        "width => document.querySelector('#scene rect')?.getBoundingClientRect().width > width + 3",
        arg=original_rendered_width,
    )
    fits_page(page)

    for fmt in ("svg", "png"):
        press(page.locator("#exportBtn"), touch)
        press(page.locator(f'[name="exportFormat"][value="{fmt}"]'), touch)
        if fmt == "png":
            press(page.locator('#exportScales [data-scale="1"]'), touch)
        with page.expect_download() as save:
            press(page.locator("#exportGoBtn"), touch)
        download = save.value
        assert download.suggested_filename.endswith("." + fmt)
        exported = download.path().read_bytes()
        if fmt == "svg":
            root = ElementTree.fromstring(exported)
            assert root.tag.endswith("}svg")
            assert root.findall(".//{*}rect")
        else:
            assert exported[:8] == b"\x89PNG\r\n\x1a\n"
            assert struct.unpack(">II", exported[16:24]) == (512, 512)

    print(f"Rissverk {window['width']}×{window['height']}: y={stage_y}, "
          f"Breidd-felt {prop_width}px, Tips, form, lag, SVG og PNG OK", flush=True)


def text_contrast(locator):
    foreground, background = locator.evaluate("""e => {
        let parent = e;
        let bg = getComputedStyle(parent).backgroundColor;
        while (bg === 'rgba(0, 0, 0, 0)' && parent.parentElement) {
            parent = parent.parentElement;
            bg = getComputedStyle(parent).backgroundColor;
        }
        return [getComputedStyle(e).color, bg];
    }""")

    def luminance(color):
        rgb = [float(n) / 255 for n in re.findall(r"[\d.]+", color)[:3]]
        assert len(rgb) == 3, color
        linear = [n / 12.92 if n <= 0.04045 else ((n + 0.055) / 1.055) ** 2.4 for n in rgb]
        return sum(value * weight for value, weight in zip(linear, (0.2126, 0.7152, 0.0722)))

    low, high = sorted(map(luminance, (foreground, background)))
    return (high + 0.05) / (low + 0.05)


def banelagar(page, touch):
    grid = page.locator("#rutenett-vert")
    palette = page.locator(".bl-sidestolpe")
    search = page.locator("#sok")
    extent = page.viewport_size
    w, h = extent["width"], extent["height"]
    cell = lambda x: grid.locator(f'[data-x="{x}"][data-y="1"]')
    expect(cell(3)).to_be_visible(timeout=30000)
    expect(page.locator("#status")).not_to_have_text("Fekk ikkje lasta grafikken. Last sida på nytt.")
    fits_page(page)
    grid_bounds = grid.bounding_box()
    palette_bounds = palette.bounding_box()
    assert grid_bounds["y"] < min(h - 40, 390)
    assert palette_bounds["x"] + palette_bounds["width"] <= w + 1
    assert grid.evaluate("e => e.scrollWidth > e.clientWidth && getComputedStyle(e).overflowX === 'auto'")
    if w in (844, 1366, 1440):
        assert abs(grid_bounds["y"] - palette_bounds["y"]) <= 1
        assert grid_bounds["x"] + grid_bounds["width"] < palette_bounds["x"]

    help_summary = page.locator(".bl-intro summary")
    press(help_summary, touch)
    help_text = page.locator(".bl-intro p").first
    expect(help_text).to_be_visible()
    contrast = text_contrast(help_text)
    assert contrast >= 4.5, contrast
    fits_page(page)
    press(help_summary, touch)
    expect(help_text).to_be_hidden()

    press(search, touch)
    search.fill("lykt")
    tiles = page.locator(".bl-verktoy:visible")
    expect(tiles.first).to_be_visible()
    assert tiles.count() < 15
    tile = tiles.filter(has_text=re.compile("lykt", re.I)).first
    if w == 844:
        page.locator(".bl-arbeidsflate").evaluate("e => e.scrollIntoView({block:'start'})")
    press(tile, touch)
    before = page.evaluate("scrollY")
    press(cell(3), touch)
    expect(cell(3).locator(".bl-pynt")).to_have_count(1)
    if w == 844:
        assert abs(page.evaluate("scrollY") - before) <= 1
    if w == 1366:
        for x in range(25, 29):  # Displayed columns 26–29.
            square = cell(x)
            square.scroll_into_view_if_needed()
            assert square.evaluate("""e => {
                const r = e.getBoundingClientRect();
                return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }""")
            press(square, touch)
            expect(square.locator(".bl-pynt")).to_have_count(1)
        assert grid.evaluate("e => e.scrollLeft") > 0

    if w in (320, 844, 1366):
        name = "Testbane Lykt"
        search.fill("bokstavsokkel")
        press(palette.locator('.bl-verktoy[data-teikn="P"]'), touch)
        socket = grid.locator('[data-x="4"][data-y="6"]')
        press(socket, touch)
        expect(socket).to_have_attribute("data-teikn", "P")
        page.locator("#namn").fill(name)
        press(page.locator("#lagre"), touch)
        expect(page.locator("#status")).to_contain_text(f"Lagra «{name}»")
        page.reload()
        press(page.get_by_role("button", name="Opne", exact=True), touch)
        expect(page.locator("#namn")).to_have_value(name)
        expect(cell(3).locator(".bl-pynt")).to_have_count(1)
        with page.expect_download() as save:
            press(page.get_by_role("button", name="Del", exact=True), touch)
        content = save.value.path().read_bytes()
        exported = json.loads(content)["bane"]
        assert exported["namn"] == name and len(exported["pynt"]) == (5 if w == 1366 else 1)
        press(page.locator("#nybane"), touch)
        expect(cell(3).locator(".bl-pynt")).to_have_count(0)
        with page.expect_file_chooser() as upload:
            press(page.locator("#importer"), touch)
        upload.value.set_files({"name": "testbane.json", "mimeType": "application/json", "buffer": content})
        expect(page.locator("#namn")).to_have_value(name)
        expect(cell(3).locator(".bl-pynt")).to_have_count(1)
    fits_page(page)
    print(f"Banelagar {w}×{h}: bane y={round(grid_bounds['y'])}, "
          f"palett y={round(palette_bounds['y'])}, hjelpetekst {contrast:.1f}:1, søk og plassering OK", flush=True)


CASES = [("rissverk/", rissverk), ("ljodstigen/banelagar.html", banelagar)]


def main():
    proxy = urlsplit(os.environ["VYRDEPIL_TEST_PROXY"]) if os.environ.get("VYRDEPIL_TEST_PROXY") else None
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=str(Path(sys.argv[2]).resolve()) if len(sys.argv) > 2 else None,
            proxy={"server": f"{proxy.scheme}://{proxy.hostname}:{proxy.port}"} if proxy else None,
        )
        for route, test in CASES:
            if len(sys.argv) > 3 and sys.argv[3] not in route:
                continue
            for width, height, touch in SIZES:
                context = browser.new_context(viewport={"width": width, "height": height},
                                              is_mobile=touch, has_touch=touch,
                                              ignore_https_errors=bool(proxy))
                page = context.new_page()
                page.set_default_timeout(8000)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                target = sys.argv[1].rstrip("/") + "/" + route
                if test is rissverk and width == 320:
                    rissverk_before_app_catalog(page, target)
                response = page.goto(target, wait_until="domcontentloaded", timeout=75000)
                canonical = target.removesuffix(".html")
                assert response.ok and response.url in (target, canonical), (response.status, response.url)
                page.evaluate("document.fonts.ready")
                test(page, touch)
                assert not errors, errors
                context.close()
        browser.close()


if __name__ == "__main__":
    main()
