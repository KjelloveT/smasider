"""Runde 1-regresjonar mot Klassekart si vanlege rute.

Køyr python -m http.server 18247 frå reporota og deretter
python .github/klassekart/round-one-browser.py http://127.0.0.1:18247 [Chromium].
Same test kan køyrast med Azure-førehandsvisinga som adresse.
Krev Python Playwright og Chromium. Kvart tilfelle brukar ein tom profil.
"""
import base64
import json
import os
import struct
import sys
from itertools import combinations
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def click(page, selector):
    page.locator(selector).click()


def add(page, names):
    click(page, "#btn-add-students")
    page.locator("#student-input").fill("\n".join(names))
    click(page, "#btn-students-ok")


def template(page, key, group=4):
    click(page, "#btn-layout")
    click(page, f'[data-layout="{key}"]')
    if key == "groups":
        page.locator("#group-size-select").select_option(str(group))
        click(page, "#btn-apply-layout")


def download(page, selector):
    with page.expect_download() as result:
        click(page, selector)
    return result.value.path().read_bytes()


def import_json(page, payload):
    with page.expect_file_chooser() as chooser:
        click(page, "#btn-import-json")
    chooser.value.set_files({"name": "fiktivt-kart.json", "mimeType": "application/json", "buffer": payload})


def snapshot(page):
    return page.evaluate("() => Storage.captureState()")


def active(page, name):
    expect(page.locator(".tab-item.active .tab-name")).to_have_text(name)


def tab(page, name):
    page.locator(".tab-item").filter(has_text=name).click(position={"x": 24, "y": 14})
    active(page, name)


def new_tab(page, name):
    click(page, "#btn-new-tab")
    page.get_by_label("Namn på oppsettet").fill(name)
    page.get_by_role("button", name="Lag oppsett", exact=True).click()
    active(page, name)


def copy_and_draft(page):
    add(page, ["Fiktiv Åsa", "Fiktiv Per"])
    template(page, "rows")
    new_tab(page, "Fiktiv kopifane")
    add(page, ["Fiktiv Ørn"])
    template(page, "pairs")
    page.locator('.furniture-item[data-type="tekst"]').drag_to(page.locator("#canvas"),
        target_position={"x": 150, "y": 260})
    page.locator(".furn-label").fill("Fiktiv tekst før oppfrisking")
    saved = snapshot(page)
    page.reload()
    active(page, "Fiktiv kopifane")
    assert snapshot(page) == saved
    tab(page, "Hovudoppsett")
    assert len(snapshot(page)["desks"]) == 2
    tab(page, "Fiktiv kopifane")

    click(page, "#btn-file")
    page.locator("#save-name").fill("Fiktiv reserve")
    click(page, "#btn-save-ok")
    exported = download(page, "#btn-export-json")
    assert len(json.loads(exported)["tabs"]) == 2
    click(page, "#modal-file .modal-close")
    click(page, "#btn-clear")
    page.reload()
    active(page, "Fiktiv kopifane")
    assert snapshot(page)["desks"] == []

    click(page, "#btn-file")
    page.locator(".load-item").filter(has_text="Fiktiv reserve").get_by_role("button", name="Hent").click()
    assert snapshot(page) == saved
    click(page, "#btn-clear")
    click(page, "#btn-file")
    import_json(page, exported)
    expect(page.locator(".desk")).to_have_count(3)
    page.reload()
    assert snapshot(page) == saved
    tab(page, "Hovudoppsett")
    assert len(snapshot(page)["desks"]) == 2


def interrupted_swap(page):
    add(page, ["Fiktiv A", "Fiktiv B", "Fiktiv C"])
    template(page, "rows")
    previous = snapshot(page)
    template(page, "pairs")
    recent = snapshot(page)
    desks = page.locator(".desk")
    for history, expected in [("#btn-undo", previous), ("#btn-redo", recent)]:
        click(page, "#btn-swap")
        desks.first.click()
        expect(page.locator(".swap-target")).to_have_count(1)
        click(page, history)
        expect(page.locator("#btn-swap")).not_to_have_class("tb-btn c-purple active")
        expect(page.locator(".swap-target")).to_have_count(0)
        desks.nth(1).click()
        assert snapshot(page) == expected
    click(page, "#btn-swap")
    desks.first.click()
    desks.nth(1).click()
    original_ids = [d["id"] for d in recent["desks"]]
    assert [d["id"] for d in snapshot(page)["desks"]] == [original_ids[1], original_ids[0], original_ids[2]]
    assert len(set(original_ids)) == 3


def flokkdeilar_import(page):
    add(page, ["Fiktiv A", "Fiktiv B"])
    template(page, "rows")
    original = snapshot(page)
    keep, removed = [student["id"] for student in original["students"]]
    # Fixture with one shared ID and one equal name carrying a different ID.
    page.evaluate("""([keep]) => VyrdepilStorage.saveListItem('flokkdeilar', 'lister', {
        id: 'fiktiv-liste', name: 'Fiktiv import', students: [
            { id: keep, name: 'Fiktiv A ny' },
            { id: 'annan-id', name: 'Fiktiv B' },
            { id: 'annan-id', name: 'Fiktivt duplikat' }
        ]
    })""", [keep])
    click(page, "#btn-file")
    click(page, "#btn-import-flokkdeilar")
    button = page.locator("#flokkdeilar-list button")
    dialog = page.get_by_role("dialog", name="Hent elevliste")
    button.click()
    dialog.get_by_role("button", name="Avbryt").click()
    expect(dialog).to_be_hidden()
    assert snapshot(page) == original
    button.click()
    dialog.get_by_role("button", name="Hent lista").click()
    expect(page.locator(".chip-name")).to_have_text(["Fiktiv A ny", "Fiktiv B"])
    imported = snapshot(page)
    assert [d["id"] for d in imported["desks"]] == [keep]
    assert imported["desks"][0] == {**original["desks"][0], "name": "Fiktiv A ny"}
    assert removed not in {s["id"] for s in imported["students"]}
    click(page, "#modal-file .modal-close")
    click(page, "#btn-undo")
    assert snapshot(page) == original
    click(page, "#btn-redo")
    assert snapshot(page) == imported


def plan_boxes(page):
    # Measure rendered desk boxes, then include the chair extension on its rotated side.
    return page.locator("#canvas").evaluate("""async canvas => {
        await new Promise(requestAnimationFrame);
        const root = canvas.getBoundingClientRect();
        return { w: canvas.clientWidth, h: canvas.clientHeight,
            boxes: Array.from(canvas.querySelectorAll('.desk'), desk => {
                const bounds = desk.getBoundingClientRect();
                const x = bounds.left - root.left - canvas.clientLeft;
                const y = bounds.top - root.top - canvas.clientTop;
                const rotation = Number(desk.dataset.rotation);
                return {
                    x, y, left: x - (rotation === 90 ? 12 : 0),
                    top: y - (rotation === 180 ? 12 : 0),
                    right: x + bounds.width + (rotation === 270 ? 12 : 0),
                    bottom: y + bounds.height + (rotation === 0 ? 12 : 0)
                };
            })
        };
    }""")


def png_contains_desks(page, boxes):
    png = download(page, "#btn-export-png")
    assert png[:8] == b"\x89PNG\r\n\x1a\n"
    w, h = struct.unpack(">II", png[16:24])
    assert w >= 2480 and h >= 1680
    found = page.evaluate("""async ({ png, boxes }) => {
        const bytes = Uint8Array.from(atob(png), char => char.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(image.width, image.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return boxes.every(({x, y}) => {
            const [r, g, b] = ctx.getImageData((x + 28) * 2, (y + 28) * 2, 1, 1).data;
            return r === 253 && g === 253 && b === 150;
        });
    }""", {"png": base64.b64encode(png).decode(), "boxes": boxes})
    assert found, "Ein eller fleire pultar manglar i PNG-fila."


def templates_and_png(page):
    for count in [1, 6, 24, 30, 36]:
        present = len(snapshot(page)["students"])
        add(page, [f"Fiktiv elev {i:02}" for i in range(present, count)])
        for key in ["rows", "pairs", "groups", "horseshoe", "longtable", "wall", "circle"]:
            template(page, key)
            plan = plan_boxes(page)
            boxes = plan["boxes"]
            assert len(boxes) == count, (count, key)
            for box in boxes:
                assert 0 <= box["left"] < box["right"] <= plan["w"], (count, key, box)
                assert 0 <= box["top"] < box["bottom"] <= plan["h"], (count, key, box)
            for a, b in combinations(boxes, 2):
                assert (a["right"] <= b["left"] or b["right"] <= a["left"] or
                        a["bottom"] <= b["top"] or b["bottom"] <= a["top"]), (count, key, a, b)
            if count == 36:
                png_contains_desks(page, boxes)


def old_coordinates(page):
    desk = {"id": "fiktiv-eldre", "name": "Fiktiv eldre", "color": "#ffffff",
            "x": -42.5, "y": 975.5, "w": 80, "h": 40, "locked": False, "rotation": 90}
    data = {"students": [{"id": desk["id"], "name": desk["name"], "color": "#ffffff"}],
            "desks": [desk], "furniture": []}
    click(page, "#btn-file")
    import_json(page, json.dumps(data).encode())
    expect(page.locator(".desk")).to_have_count(1)
    page.reload()
    assert snapshot(page) == data
    plan = plan_boxes(page)
    assert 0 <= plan["boxes"][0]["left"] and plan["boxes"][0]["bottom"] <= plan["h"]
    png_contains_desks(page, plan["boxes"])


def touch_drag(dev, x, y, dx, dy):
    dev.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for i in range(1, 9):
        dev.send("Input.dispatchTouchEvent", {"type": "touchMove",
                 "touchPoints": [{"x": x + dx * i / 8, "y": y + dy * i / 8}]})
    dev.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def touch_and_scroll(page):
    add(page, [f"Fiktiv mobil {i:02}" for i in range(19)])
    canvas = page.locator("#canvas")
    chip = page.locator(".student-chip").first
    chip.tap()
    expect(page.locator("#placement-status")).to_be_visible()
    canvas.tap(position={"x": 110, "y": 100})
    expect(canvas.locator(".desk")).to_have_count(1)
    expect(page.locator("#placement-status")).to_be_hidden()
    page.locator('.furniture-item[data-type="kateter"]').tap()
    canvas.tap(position={"x": 120, "y": 220})
    expect(canvas.locator(".furniture")).to_have_count(1)
    dev = page.context.new_cdp_session(page)

    for selector, key in [(".desk", "desks"), (".furniture", "furniture")]:
        item = canvas.locator(selector)
        item.scroll_into_view_if_needed()
        box = item.bounding_box()
        before = snapshot(page)[key][0]
        start_x = box["x"] + 20
        start_y = box["y"] + 18
        touch_drag(dev, start_x, start_y, 43, 43)
        after = snapshot(page)[key][0]
        assert (after["x"], after["y"]) == (before["x"] + 40, before["y"] + 40), (key, before, after)

    area = page.locator("#canvas-wrap")
    box = area.bounding_box()
    touch_drag(dev, box["x"] + 285, box["y"] + 55, -225, 0)
    page.wait_for_function("() => document.querySelector('#canvas-wrap').scrollLeft > 0")
    sidebar = page.locator("#sidebar .sidebar-section").first
    box = sidebar.bounding_box()
    touch_drag(dev, box["x"] + 80, box["y"] + 170, 0, -115)
    page.wait_for_function("() => document.querySelector('#sidebar .sidebar-section').scrollTop > 0")
    assert len(snapshot(page)["desks"]) == 1


def main():
    target = sys.argv[1].rstrip("/") + "/klassekart/"
    proxy = os.environ.get("KLASSEKART_TEST_PROXY")
    if proxy:
        parsed = urlsplit(proxy)
        proxy = {"server": f"{parsed.scheme}://{parsed.hostname}:{parsed.port}"}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=sys.argv[2] if len(sys.argv) > 2 else None,
                                             proxy=proxy)
        for test in [copy_and_draft, interrupted_swap, flokkdeilar_import, templates_and_png,
                     old_coordinates, touch_and_scroll]:
            mobile = test is touch_and_scroll
            page = browser.new_page(viewport={"width": 390, "height": 844} if mobile else
                                    {"width": 1440, "height": 1000}, is_mobile=mobile, has_touch=mobile,
                                    ignore_https_errors=bool(proxy))
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("dialog", lambda dialog: dialog.accept())
            res = page.goto(target, wait_until="domcontentloaded", timeout=60000)
            assert res.ok and urlsplit(page.url).path == "/klassekart/", (res.status, page.url)
            active(page, "Hovudoppsett")
            test(page)
            assert not errors, errors
            print(f"Klassekart: {test.__name__} OK", flush=True)
            page.context.close()
        browser.close()


if __name__ == "__main__":
    main()

