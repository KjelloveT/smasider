# SPDX-License-Identifier: GPL-3.0-only
import json
import os
import sys
from pathlib import Path
from time import monotonic
from urllib.parse import urlparse

from puzzle_move import follow_suggestion
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8173/"
base = base.rstrip("/") + "/"
host = urlparse(base).netloc
run_dir = Path(os.environ.get("SJAKK_TEST_OUTPUT", "/tmp"))
issues = []
requests = set()

def watch(page, context):
    context.on("request", lambda request: requests.add(request.url))
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on("console", lambda message: issues.append(message.text) if message.type == "error" else None)
    page.on("response", lambda response: issues.append(f"{response.status} {response.url}") if response.status >= 400 else None)

def square(page, coordinate):
    return page.locator(f'#board [data-square="{coordinate}"]')

def status(page, content):
    expect(page.locator("#move-status")).to_contain_text(content)

def back(page):
    page.locator('#activity [data-open="home"]').click()

def enter(page, mode):
    if mode in ('teacher','import'):
        page.locator('[data-open=boards]').click()
        page.locator('.steps button').nth(0 if mode=='teacher' else 3).click()
        return
    if mode=='learn':
        page.locator('[data-open=map]').click()
        page.locator('.trail-next button').click()
        return
    page.locator(f'#home [data-open="{mode}"]').click()

def make(page, start, end):
    square(page, start).click()
    square(page, end).click()

with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(
        executable_path=os.environ.get("SJAKK_CHROMIUM"), args=["--no-sandbox"])
    context = chromium.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True, permissions=["clipboard-read", "clipboard-write"])
    page = context.new_page()
    watch(page, context)
    page.set_default_timeout(8000)
    page.goto(base)
    expect(page.locator('a[href="sjakk/index.html"]').first).to_be_visible()
    started = monotonic()
    page.locator('a[href="sjakk/index.html"]').first.click()
    expect(page.locator("#offline")).to_have_text("Klar utan nett", timeout=35000)
    cold = monotonic() - started
    assert page.evaluate("navigator.serviceWorker.controller.scriptURL.endsWith('/sjakk/sw.js')")
    assert page.evaluate("location.pathname").startswith("/sjakk/")
    assert page.evaluate("VyrdepilStorage.getGameState('sjakk')") is None

    enter(page, "learn")
    assert page.locator('#board [tabindex="0"]').count() == 1
    square(page, "a1").focus()
    page.keyboard.press("Enter")
    status(page, "a er lina")
    page.get_by_role("button", name="Prøv i ei ny stilling").click()
    square(page,"f3").click()
    page.get_by_role("button", name="Neste oppdrag").click()
    page.locator('#back').click()
    page.locator('.steps button').nth(5).click()
    square(page, "c6").click()
    status(page, "Snu brettet fyrst")
    page.get_by_role("button", name="Snu brettet").click()
    square(page, "c6").click()
    status(page, "Koordinatane følgjer")
    back(page)
    page.locator('[data-open=map]').click()
    page.locator('.place-4').last.click()
    page.locator('.steps button').nth(5).click()
    make(page, "a7", "a8")
    expect(page.get_by_role("dialog", name="Vel forvandlingsbrikke")).to_be_visible()
    page.get_by_role("button", name="springar", exact=True).focus()
    page.keyboard.press("Enter")
    status(page, "Ved forvandling")
    page.get_by_role("button", name="Innstillingar").click()
    assert not page.get_by_label("Hugs framgang på denne eininga").count()
    assert not page.get_by_label("Hugs siste anonyme parti").count()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog", name="Innstillingar")).not_to_be_visible()
    expect(page.get_by_role("button", name="Innstillingar")).to_be_focused()
    back(page)
    expect(page.get_by_role("button", name="Hald fram ·")).to_be_visible()

    enter(page, "play")
    page.get_by_label("Motspelar").select_option("local")
    page.locator('input[value="10+5"]').check()
    page.get_by_role("button", name="Start partiet").click()
    square(page, "e2").focus()
    page.keyboard.press("Enter")
    page.keyboard.press("ArrowUp")
    page.keyboard.press("ArrowUp")
    expect(square(page, "e4")).to_be_focused()
    page.keyboard.press("Enter")
    expect(square(page, "e4")).to_have_attribute("aria-label", "e4, kvit bonde")
    assert any(value in page.locator("#bottom-clock").inner_text() for value in ["10:05", "10:04", "10:03"])
    square(page, "e7").drag_to(square(page, "e5"))
    expect(square(page, "e5")).to_have_attribute("aria-label", "e5, svart bonde")
    page.get_by_role("button", name="Angre", exact=True).click()
    page.get_by_role("button", name="Stadfest").click()
    expect(square(page, "e7")).to_have_attribute("aria-label", "e7, svart bonde")
    page.get_by_role("button", name="Pause").click()
    make(page, "e7", "e5")
    status(page, "pause")
    page.get_by_role("button", name="Hald fram", exact=True).click()
    page.locator('#tools summary').click(); page.get_by_role("button", name="Gje opp").click()
    page.get_by_role("button", name="Stadfest").click()
    status(page, "Kvit vinn")
    page.get_by_role("button", name="Prøv siste trekk om att").click()
    status(page, "Prøv eit alternativ")
    page.get_by_role("button", name="Motorvurdering").click()
    expect(page.locator("#extra")).to_contain_text("Stockfish 19 Lite", timeout=20000)
    back(page)
    expect(page.get_by_role("button", name="Mine parti")).to_be_visible()
    page.get_by_role("button", name="Mine parti").click()
    page.locator('.steps button').first.click()
    expect(square(page, "e4")).to_have_attribute("aria-label", "e4, kvit bonde")
    back(page)

    enter(page, "play")
    page.get_by_label("Motspelar").select_option("local")
    page.get_by_role("button", name="Start partiet").click()
    page.locator("#more-moves summary").focus()
    page.keyboard.press("Enter")
    for notation in ["f2f3","e7e5","g2g4","d8h4"]:
        field = page.get_by_label("Trekk, til dømes e2e4")
        field.focus()
        page.keyboard.press("Control+a")
        page.keyboard.type(notation)
        page.keyboard.press("Enter")
    status(page, "Sjakk matt. Svart vinn.")
    back(page)

    enter(page, "teacher")
    assert not page.locator("#board .marked").count()
    page.get_by_role("button", name="Vis svar").click()
    assert page.locator("#board .marked").count() == 8
    page.get_by_role("button", name="Skjul svar").click()
    assert not page.locator("#board .marked").count()
    page.get_by_role("button", name="Teikn pil").click()
    square(page, "d4").click()
    square(page, "d6").click()
    assert page.locator("#board .board-arrows path").count() == 1
    page.get_by_role("button", name="Lagre forslag A").click()
    page.get_by_role("button", name="Prøv forslag A").click()
    assert page.locator("#board .board-arrows path").count() == 1
    page.evaluate("window.print = () => { window.printCalled = true; }")
    page.get_by_role("button", name="Skriv ut med eiga fasit").click()
    page.wait_for_timeout(300); assert page.evaluate('window.printCalled')
    assert page.locator(".print-material .print-task").count() == 3
    assert page.locator(".print-material .print-answer h3").count() == 3
    page.get_by_role("button", name="Del oppdraget").click()
    page.get_by_role("button", name="Kopier lenkja").click()
    page.get_by_role("button", name="Vis QR-kode").click()
    expect(page.get_by_role("img", name="QR-kode for lenkja ovanfor")).to_be_visible()
    link = page.evaluate("navigator.clipboard.readText()")
    assert link.endswith("#tavle=1:springar-midten"), link
    page.get_by_role("button", name="Lukk", exact=True).click()
    back(page)

    enter(page, "import")
    page.get_by_label("FEN eller PGN").fill('[White "Testnamn"]\n\n1. e4 (1. d4) e5 {Tekst} 2. Nf3 *')
    page.get_by_role("button", name="Opne på brettet").click()
    page.get_by_role("button", name="Opne hovudlinja").click()
    expect(square(page, "f3")).to_have_attribute("aria-label", "f3, kvit springar")
    with page.expect_download() as download:
        page.locator('#tools summary').click(); page.get_by_role("button", name="Last ned PGN").click()
    contents = Path(download.value.path()).read_text()
    assert "e4 e5 2. Nf3" in contents and "Testnamn" not in contents and "Tekst" not in contents
    back(page)

    enter(page, "import")
    page.get_by_role("button", name="Bygg ei stilling").click()
    page.get_by_role("button", name="Bruk stillinga").click()
    status(page, "Sjekk dei seks FEN-felta")
    square(page, "a1").click()
    page.get_by_label("Brikke som skal setjast ut").select_option("bk")
    square(page, "h8").click()
    page.get_by_label("Brikke som skal setjast ut").select_option("wr")
    square(page, "a2").click()
    page.get_by_role("button", name="Bruk stillinga").click()
    expect(square(page, "a2")).to_have_attribute("aria-label", "a2, kvit tårn")
    page.locator('#tools summary').click(); page.get_by_role("button", name="Del stillinga").click()
    url = page.get_by_role("textbox", name="Delingslenkje").input_value()
    assert "#stilling=1:" in url and "?" not in url
    shared = context.new_page()
    watch(shared, context)
    shared.goto(url)
    expect(square(shared, "a2")).to_have_attribute("aria-label", "a2, kvit tårn")
    shared.close()
    page.get_by_role("button", name="Lukk", exact=True).click()
    back(page)

    enter(page, "openings")
    page.locator('.family button').first.click()
    page.locator(".opening-explanation summary").click()
    expect(page.locator("#extra")).to_contain_text("rokade")
    page.get_by_role("button",name="Øv sjølv").click()
    make(page,'f1','c4')
    expect(square(page, "c4")).to_have_attribute("aria-label", "c4, kvit løpar, markert")
    back(page)

    enter(page, "puzzles")
    page.locator('#setup summary').first.click()
    if os.environ.get("SJAKK_EXTRA") == "1":
        expect(page.locator(".bank-status")).to_have_text("30 108 nøtter klare utan nett",timeout=60000)
    page.locator('#setup').get_by_label("Tema").select_option("1")
    page.get_by_role("button", name="Bruk vala").click()
    for _ in range(4):
        page.get_by_role("button", name="Hint").first.click()
    follow_suggestion(page)
    status(page, "Sjakk matt")
    page.get_by_role("button", name="Neste nøtt").click()
    expect(page.get_by_role("button", name="Hint 1 av 4")).to_be_visible()
    assert not page.locator("#board .marked").count()
    back(page)

    page.close()
    context.set_offline(True)
    page = context.new_page()
    watch(page, context)
    started = monotonic()
    page.goto(base + "sjakk/")
    expect(page.locator("#offline")).to_have_text("Klar utan nett", timeout=20000)
    warm = monotonic() - started
    expect(page.get_by_role("button", name="Hald fram ·")).to_be_visible()
    enter(page, "play")
    page.get_by_role("button", name="Start partiet").click()
    expect(page.locator("#move-status")).to_have_text("Vel brikka du vil flytte, så ruta ho skal til.", timeout=20000)
    make(page, "e2", "e4")
    expect(page.locator("#moves li")).to_have_count(2, timeout=20000)
    page.get_by_role("button", name="Angre", exact=True).click()
    expect(square(page, "e2")).to_have_attribute("aria-label", "e2, kvit bonde")
    expect(page.locator("#moves")).not_to_be_visible()
    back(page)
    enter(page, "puzzles")
    expect(page.get_by_role("button", name="Hint 1 av 4")).to_be_visible()
    page.locator('#setup summary').first.click()
    if os.environ.get("SJAKK_EXTRA") == "1":
        expect(page.locator(".bank-status")).to_have_text("30 108 nøtter klare utan nett",timeout=60000)
    back(page)
    enter(page, "teacher")
    expect(page.get_by_role("button", name="Vis svar")).to_be_visible()
    back(page)
    page.get_by_role("button", name="Innstillingar").click()
    for section in ('framgang','partihistorikk'):
        page.get_by_text('Slett '+section,exact=True).click()
        page.get_by_text('Stadfest sletting av '+section,exact=True).click()
    assert not page.evaluate("VyrdepilStorage.getGameState('sjakk').games") and not page.evaluate("VyrdepilStorage.getGameState('sjakk').completed")

    page.evaluate("""async () => {
      for (const name of await caches.keys()) {
        if (!name.startsWith('vyrdepil-sjakk-')) continue;
        const cache = await caches.open(name);
        for (const item of await cache.keys()) if (item.url.endsWith('.wasm')) await cache.delete(item);
      }
    }""")
    page.close()
    partial = context.new_page()
    watch(partial, context)
    partial.goto(base + "sjakk/")
    expect(partial.locator("#offline")).to_contain_text("Motoren manglar")
    enter(partial, "play")
    partial.get_by_label("Motspelar").select_option("local")
    partial.get_by_role("button", name="Start partiet").click()
    make(partial, "d2", "d4")
    expect(square(partial, "d4")).to_have_attribute("aria-label", "d4, kvit bonde")

    for width in [320, 390, 768, 1280]:
        mobile = chromium.new_context(viewport={"width": width, "height": 900}, has_touch=True, reduced_motion="reduce")
        page = mobile.new_page()
        watch(page, mobile)
        page.goto(base + "sjakk/")
        expect(page.locator('#home [data-open="map"]')).to_be_visible()
        if width in (390, 1280):
            page.screenshot(path=str(run_dir / f"sjakk-start-{width}.png"))
        page.locator('#home [data-open="map"]').tap()
        page.locator('.trail-next button').tap()
        square(page, "a1").tap()
        status(page, "a er lina")
        page.get_by_role("button", name="Prøv i ei ny stilling").click()
        square(page,"f3").click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if width in (390, 1280):
            page.screenshot(path=str(run_dir / f"sjakk-board-{width}.png"))
        mobile.close()

    external = [url for url in requests if urlparse(url).netloc and urlparse(url).netloc != host]
    assert not external, external
    assert not issues, issues
    print(json.dumps({"chromium": chromium.version, "coldReadySeconds": round(cold, 2),
                      "offlineReadySeconds": round(warm, 2), "externalRequests": len(external),
                      "errors": len(issues), "mobileWidths": [320, 390, 768, 1280]}, ensure_ascii=False))
