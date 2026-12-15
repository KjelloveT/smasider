"""Run against a local checkout served by python -m http.server.

Requires Python Playwright and Chromium. Usage:
python .github/klassekart/browser-smoke.py http://127.0.0.1:8000 [chromium executable]
"""
import struct
import sys

from playwright.sync_api import expect, sync_playwright


def png_size(page):
    with page.expect_download() as capture:
        page.locator("#btn-export-png").click()
    with capture.value.path().open("rb") as image:
        header = image.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n"
    return struct.unpack(">II", header[16:24])


def run(page, url):
    errors = []
    page.set_default_timeout(6000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "/klassekart/")
    tabs = page.locator(".tab-name")
    active = page.locator(".tab-item.active .tab-name")
    plus = page.locator("#btn-new-tab")
    dialog = page.get_by_role("dialog", name="Nytt klasseoppsett")
    name = dialog.get_by_label("Namn på oppsettet")
    canvas = page.locator("#canvas")
    expect(active).to_have_text("Hovudoppsett")
    assert canvas.bounding_box()["width"] > 1700
    assert canvas.evaluate("el => el.getBoundingClientRect().right <= el.parentElement.getBoundingClientRect().right")
    assert canvas.evaluate("el => getComputedStyle(el).backgroundSize.split(', ')[0]") == "40px 40px"
    assert png_size(page) == (2480, 1680)

    page.locator("#btn-add-students").click()
    page.locator("#student-input").fill("Prøveelev A\nPrøveelev B")
    page.locator("#btn-students-ok").click()
    page.locator("#btn-layout").click()
    page.locator('[data-layout="rows"]').click()
    expect(canvas.locator(".desk")).to_have_count(2)
    plus.click()
    expect(dialog).to_be_visible()
    expect(name).to_be_focused()
    name.fill("   ")
    name.press("Enter")
    expect(dialog).to_be_visible()
    name.press("Escape")
    expect(dialog).not_to_be_visible()
    expect(plus).to_be_focused()
    expect(tabs).to_have_count(1)

    plus.press("Enter")
    name.fill("Prøveoppsett")
    dialog.get_by_role("button", name="Lag oppsett").click()
    expect(tabs).to_have_text(["Hovudoppsett", "Prøveoppsett"])
    expect(active).to_have_text("Prøveoppsett")
    expect(canvas.locator(".desk")).to_have_count(2)

    page.locator('.furniture-item[data-type="kateter"]').drag_to(canvas, target_position={"x": 1530, "y": 100})
    furniture = canvas.locator(".furniture")
    expect(furniture).to_have_count(1)
    start_x = furniture.evaluate("el => el.offsetLeft")
    assert start_x > 1200 and start_x % 40 == 0
    box = furniture.bounding_box()
    page.mouse.move(box["x"] + 20, box["y"] + 20)
    page.mouse.down()
    page.mouse.move(box["x"] + 60, box["y"] + 20, steps=4)
    page.mouse.up()
    expect(furniture).to_have_css("left", f"{start_x + 40}px")

    page.locator(".tab-item").filter(has_text="Hovudoppsett").click()
    expect(furniture).to_have_count(0)
    page.locator(".tab-item").filter(has_text="Prøveoppsett").click()
    expect(furniture).to_have_css("left", f"{start_x + 40}px")
    assert png_size(page)[0] > 2480

    page.locator("#btn-file").click()
    page.locator("#save-name").fill("Fiktiv klasse")
    page.locator("#btn-save-ok").click()
    page.reload()
    expect(active).to_have_text("Prøveoppsett")
    page.locator("#btn-file").click()
    page.locator("#load-list").get_by_role("button", name="Hent").click()
    expect(furniture).to_have_css("left", f"{start_x + 40}px")

    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth") == 390
    assert canvas.evaluate("el => el.clientWidth >= el.querySelector('.furniture').offsetLeft + el.querySelector('.furniture').offsetWidth")
    furniture.scroll_into_view_if_needed()
    assert page.locator("#canvas-wrap").evaluate("el => el.scrollLeft") > 0
    expect(furniture).to_have_css("left", f"{start_x + 40}px")
    assert png_size(page)[0] > 2480
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=sys.argv[2] if len(sys.argv) > 2 else None)
        run(browser.new_page(viewport={"width": 2125, "height": 1253}), sys.argv[1].rstrip("/"))
        print("Klassekart: fane, breidd, flytting, lagring og PNG-eksport OK.")
