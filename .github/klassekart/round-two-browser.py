"""Runde 2-regresjonar mot /klassekart/ lokalt eller på Azure.

python .github/klassekart/round-two-browser.py http://127.0.0.1:18248 [Chromium]
Krev Python Playwright, Chromium, Pillow og Poppler (pdfinfo/pdftoppm/pdftotext).
KLASSEKART_PDF_OUT kan peike på ei mappe for dei fiktive PDF- og PNG-prøvene.
"""
import io
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright


r1 = runpy.run_path(str(Path(__file__).with_name("round-one-browser.py")))
add, click, download, import_json, new_tab, plan_boxes, snapshot, tab, template = (
    r1[key] for key in ("add", "click", "download", "import_json", "new_tab", "plan_boxes", "snapshot", "tab", "template")
)


def native_undo(field, read):
    before = read()
    field.press("End")
    field.press_sequentially("X")
    assert read() == before + "X"
    field.press("Control+z")
    assert read() == before
    field.press("Control+y")
    assert read() == before + "X"


def keyboard_and_colour(page):
    add(page, ["Fiktiv Astrid", "Fiktiv Birk"])
    template(page, "pairs")
    before = snapshot(page)
    click(page, "#btn-add-students")
    field = page.locator("#student-input")
    native_undo(field, field.input_value)
    click(page, "#modal-students .modal-close")
    click(page, "#btn-file")
    field = page.locator("#save-name")
    native_undo(field, field.input_value)
    click(page, "#modal-file .modal-close")
    click(page, "#btn-new-tab")
    field = page.locator("#new-tab-name")
    native_undo(field, field.input_value)
    field.press("Escape")
    assert snapshot(page) == before

    desk = page.locator(".desk").first
    desk.click()
    click(page, "#element-tools [data-action=color]")
    click(page, '#color-picker button[data-color="#BAFCA2"]')
    colored = snapshot(page)
    assert colored["desks"][0]["color"] == "#BAFCA2"
    assert colored["students"][0]["color"] == "#BAFCA2"
    page.locator("#canvas").press("Control+z")
    assert snapshot(page) == before
    assert page.locator(".chip-color").first.evaluate("e => e.style.background") == "rgb(255, 255, 255)"
    page.locator("#canvas").press("Control+y")
    assert snapshot(page) == colored
    assert page.locator(".chip-color").first.evaluate("e => e.style.background") == "rgb(186, 252, 162)"

    desk.click()
    lock = page.get_by_role("button", name="Lås plasseringa ved Bland")
    lock.click()
    expect(lock).to_have_attribute("aria-pressed", "true")
    click(page, "#btn-shuffle")
    assert snapshot(page)["desks"][0]["id"] == before["desks"][0]["id"]
    click(page, "#btn-swap")
    expect(page.locator("#swap-toast")).to_have_text("Vel den første eleven som skal byte plass.")
    page.locator(".desk").first.click()
    page.locator(".desk").last.click()
    click(page, "#btn-swap")
    expect(page.locator("#swap-toast")).to_have_text("Vel den første eleven som skal byte plass.")
    page.keyboard.press("Escape")

    canvas = page.locator("#canvas")
    page.locator('.furniture-item[data-type="tekst"]').drag_to(canvas, target_position={"x": 240, "y": 280})
    label = page.get_by_role("textbox", name="Tekst på kartet")
    label.click()
    native_undo(label, label.text_content)
    page.locator("#canvas").click(position={"x": 430, "y": 320})
    assert snapshot(page)["furniture"][0]["label"] == "TekstX"


def form_and_import(page):
    click(page, "#btn-add-students")
    click(page, "#btn-students-ok")
    field = page.locator("#student-input")
    feedback = page.locator("#student-feedback")
    expect(feedback).to_have_text("Skriv inn minst eitt elevnamn.")
    field.fill("\n".join(f"Fiktiv elev {i}" for i in range(301)))
    click(page, "#btn-students-ok")
    expect(feedback).to_contain_text("høgst 300")
    field.fill("x" * 501)
    click(page, "#btn-students-ok")
    expect(feedback).to_contain_text("500 teikn")
    expect(field).to_have_value("x" * 501)
    field.fill("Fiktivt same namn\nFiktivt same namn\n" + "x" * 500)
    click(page, "#btn-students-ok")
    dialog = page.get_by_role("dialog", name="Like elevnamn")
    dialog.get_by_role("button", name="Avbryt").click()
    expect(field).to_have_value("Fiktivt same namn\nFiktivt same namn\n" + "x" * 500)
    assert snapshot(page)["students"] == []
    click(page, "#btn-students-ok")
    dialog.get_by_role("button", name="Legg til som eigne elevar").click()
    template(page, "pairs")
    state = snapshot(page)
    assert len({student["id"] for student in state["students"]}) == 3
    assert state["students"][0]["name"] == state["students"][1]["name"]

    canvas = page.locator("#canvas")
    page.locator('.furniture-item[data-type="tekst"]').drag_to(canvas, target_position={"x": 210, "y": 315})
    label = page.get_by_role("textbox", name="Tekst på kartet")
    label.click()
    label.press("Control+a")
    page.keyboard.insert_text("ø" * 501)
    expect(label).to_have_text("Tekst")
    label.press("Control+a")
    page.keyboard.insert_text("ø" * 500)
    expect(label).to_have_text("ø" * 500)
    page.locator("#canvas").click(position={"x": 400, "y": 320})

    click(page, "#btn-file")
    name = page.locator("#save-name")
    click(page, "#btn-save-ok")
    expect(page.locator("#save-feedback")).to_have_text("Skriv inn eit namn for oppsettet.")
    name.fill("x" * 501)
    click(page, "#btn-save-ok")
    expect(page.locator("#save-feedback")).to_contain_text("500 teikn")
    expect(name).to_have_value("x" * 501)
    name.fill("Fiktiv kopi")
    click(page, "#btn-save-ok")
    expect(page.locator("#save-feedback")).to_have_text("Lagra på denne eininga")
    name.fill("fiktiv kopi")
    click(page, "#btn-save-ok")
    expect(page.locator("#save-feedback")).to_contain_text("finst alt")
    expect(name).to_have_value("fiktiv kopi")
    expect(page.locator(".load-item")).to_have_count(1)
    original = snapshot(page)
    exported = download(page, "#btn-export-json")
    assert len(json.loads(exported)["students"][-1]["name"]) == 500

    page.evaluate("""() => {
        const feedback = document.getElementById('import-feedback');
        feedback.dataset.changes = '0';
        new MutationObserver(() => {
            feedback.dataset.changes = String(Number(feedback.dataset.changes) + 1);
        }).observe(feedback, { childList: true });
    }""")
    with TemporaryDirectory() as folder:
        file = Path(folder, "fiktiv-ugyldig.json")
        file.write_text("{", encoding="utf-8")
        for _ in range(2):
            changes = int(page.locator("#import-feedback").get_attribute("data-changes"))
            with page.expect_file_chooser() as chooser:
                click(page, "#btn-import-json")
            chooser.value.set_files(file)
            page.wait_for_function("n => Number(document.querySelector('#import-feedback').dataset.changes) > n", arg=changes)
            expect(page.locator("#import-feedback")).to_contain_text("Fila har ugyldig JSON")
            assert snapshot(page) == original
    click(page, "#modal-file .modal-close")
    click(page, "#btn-clear")
    click(page, "#btn-file")
    import_json(page, exported)
    expect(page.locator("#import-feedback")).to_have_text("Oppsettet er henta frå fila.")
    assert snapshot(page) == original


def tab_controls(page):
    add(page, ["Fiktiv Astrid", "Fiktiv Birk"])
    template(page, "rows")
    root = snapshot(page)
    new_tab(page, "Fiktiv arbeidsfane")
    add(page, ["Fiktiv ekstra"])
    template(page, "pairs")
    source = page.get_by_role("button", name="Faneval for Hovudoppsett")
    previous = snapshot(page)
    source.focus()
    source.press("Enter")
    menu = page.get_by_role("dialog", name="Faneval for «Hovudoppsett»")
    rename = menu.get_by_role("button", name="Endre namn")
    rename.focus()
    rename.press("Enter")
    editor = page.get_by_role("dialog", name="Endre namn")
    name = editor.get_by_label("Namn på oppsettet")
    expect(name).to_be_focused()
    name.fill("")
    name.press("Enter")
    assert "Skriv inn" in name.evaluate("el => el.validationMessage")
    name.fill("x" * 501)
    name.press("Enter")
    assert "500 teikn" in name.evaluate("el => el.validationMessage")
    expect(name).to_have_value("x" * 501)
    name.fill("FIKTIV ARBEIDSFANE")
    name.press("Enter")
    expect(editor).to_be_visible()
    assert "finst alt" in name.evaluate("el => el.validationMessage")
    name.fill("Fiktiv hovudfane")
    name.press("Enter")
    expect(editor).to_be_hidden()
    assert snapshot(page) == previous
    menu_button = page.get_by_role("button", name="Faneval for Fiktiv hovudfane")
    menu_button.press("Enter")
    duplicate = page.get_by_role("button", name="Dupliser", exact=True)
    duplicate.press("Enter")
    expect(page.locator(".tab-item.active .tab-name")).to_have_text("Fiktiv hovudfane – kopi")
    assert snapshot(page) == root
    page.get_by_role("button", name="Fiktiv hovudfane", exact=True).dblclick()
    expect(editor).to_be_visible()
    name.fill("Fiktiv omdøypt")
    name.press("Enter")
    expect(page.locator(".tab-item.active .tab-name")).to_have_text("Fiktiv omdøypt")
    page.reload(wait_until="domcontentloaded")
    expect(page.locator("#draft-status")).to_have_text("Lagra på denne eininga")
    expect(page.locator(".tab-item.active .tab-name")).to_have_text("Fiktiv omdøypt")


def storage_unavailable(page):
    add(page, ["Fiktiv lagring"])
    template(page, "rows")
    expect(page.locator("#draft-status")).to_contain_text("Berre i denne fana")
    click(page, "#btn-file")
    page.locator("#save-name").fill("Fiktivt minne")
    click(page, "#btn-save-ok")
    expect(page.locator("#save-feedback")).to_contain_text("Berre i denne fana")


def fit_and_drop(page):
    add(page, ["Fiktiv pult"])
    canvas = page.locator("#canvas")
    chip = page.locator(".student-chip")
    chip.drag_to(page.locator("#toolbar"))
    expect(canvas.locator(".desk")).to_have_count(0)
    chip.drag_to(canvas, target_position={"x": 8, "y": 8})
    assert snapshot(page)["desks"][0]["x"] == 0
    assert snapshot(page)["desks"][0]["y"] == 0

    canvas.click(position={"x": 200, "y": 200})
    fit = page.get_by_role("button", name="Tilpass kartet til skjermen")
    data = snapshot(page)
    png = download(page, "#btn-export-png")
    fit.click()
    expect(fit).to_have_attribute("aria-pressed", "true")
    scale = canvas.evaluate("e => e.getBoundingClientRect().width / e.offsetWidth")
    assert scale < 0.9
    assert snapshot(page) == data
    assert download(page, "#btn-export-png") == png

    board = page.locator('.furniture-item[data-type="kateter"]')
    board.click()
    expect(page.locator("#placement-status")).to_contain_text("Kateter")
    canvas.click(position={"x": 201 * scale, "y": 140 * scale})
    placed = snapshot(page)["furniture"][0]
    assert (placed["x"], placed["y"]) == (160, 120)
    item = canvas.locator(".furniture")
    box = item.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + scale * 43, y + scale * 42, steps=8)
    page.mouse.up()
    moved = snapshot(page)["furniture"][0]
    assert (moved["x"], moved["y"]) == (200, 160)
    fit.click()
    assert snapshot(page)["furniture"][0] == moved


def assert_pdf_pupils(raster, plan_size, boxes):
    image = Image.open(io.BytesIO(raster)).convert("RGB")
    w, h = plan_size
    scale_mm = min(280 / w, 193 / h)
    left_mm = 8.5 + (280 - w * scale_mm) / 2
    top_mm = 8 + (193 - h * scale_mm) / 2
    for box in boxes:
        x = round((left_mm + (box["x"] + 28) * 2 * scale_mm) * image.width / 297)
        y = round((top_mm + (box["y"] + 28) * 2 * scale_mm) * image.height / 210)
        rgb = [image.getpixel((x + dx, y + dy)) for dx in range(-2, 3) for dy in range(-2, 3)]
        assert any(r > 225 and g > 225 and 100 < b < 195 for r, g, b in rgb), (box, x, y)


def print_a4(page):
    add(page, [f"Fiktiv elev {i:02}" for i in range(1, 37)])
    template(page, "wall")
    boxes = plan_boxes(page)["boxes"]
    page.evaluate("() => { window.print = () => { document.body.dataset.printRequested = 'true'; }; }")
    page.get_by_role("button", name="Skriv ut på A4").click()
    expect(page.locator("body")).to_have_attribute("data-print-requested", "true")
    size = page.locator("#print-sheet img").evaluate("e => [e.naturalWidth, e.naturalHeight]")
    assert size[0] > 2480 and size[1] > 1680
    with TemporaryDirectory() as temp:
        pdf = Path(temp, "klassekart-a4.pdf")
        page.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
        info = subprocess.check_output(["pdfinfo", str(pdf)], text=True)
        assert re.search(r"^Pages:\s+1$", info, re.M)
        points = re.search(r"Page size:\s+([\d.]+) x ([\d.]+) pts", info)
        assert points and abs(float(points[1]) - 842) < 2 and abs(float(points[2]) - 595) < 2, info
        assert not subprocess.check_output(["pdftotext", str(pdf), "-"], text=True).strip()
        raster = subprocess.check_output(["pdftoppm", "-r", "144", "-png", "-singlefile", str(pdf)])
        assert_pdf_pupils(raster, size, boxes)
        if folder := os.environ.get("KLASSEKART_PDF_OUT"):
            output = Path(folder)
            output.mkdir(parents=True, exist_ok=True)
            (output / "klassekart-a4.pdf").write_bytes(pdf.read_bytes())
            (output / "klassekart-a4.png").write_bytes(raster)


def main():
    proxy = os.environ.get("KLASSEKART_TEST_PROXY")
    if proxy:
        parsed = urlsplit(proxy)
        proxy = {"server": f"{parsed.scheme}://{parsed.hostname}:{parsed.port}"}
    tests = [keyboard_and_colour, form_and_import, tab_controls, storage_unavailable, fit_and_drop, print_a4]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=sys.argv[2] if len(sys.argv) > 2 else None,
                                             proxy=proxy)
        for test in tests:
            if len(sys.argv) > 3 and test.__name__ not in sys.argv[3:]:
                continue
            page = browser.new_page(viewport={"width": 1440, "height": 1000}, ignore_https_errors=bool(proxy))
            page.set_default_navigation_timeout(80000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("dialog", lambda dialog: dialog.accept())
            if test is storage_unavailable:
                page.add_init_script("window.Storage.prototype.setItem = () => { throw new DOMException('Fullt', 'QuotaExceededError'); };")
            response = page.goto(sys.argv[1].rstrip("/") + "/klassekart/", wait_until="domcontentloaded")
            assert response.ok and urlsplit(page.url).path == "/klassekart/"
            test(page)
            assert not errors, errors
            print(f"Klassekart: {test.__name__} OK", flush=True)
            page.context.close()
        browser.close()


if __name__ == "__main__":
    main()

