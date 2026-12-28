#!/usr/bin/env python3
"""Prøv Ormritaren i Chromium. Krev Playwright og ein installert Chromium.

Bruk --chromium med absolutt binærsti ved behov. Bruk --url for Azure preview.
Utan --url startar programmet same lokale tenar som utviklinga brukar.
"""

import argparse
import json
import os
import subprocess
from pathlib import Path
from urllib.parse import urlencode

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent
MODULES = ROOT / "ormritaren" / "moduler"
WIDTHS = (320, 375, 390, 437, 768, 1440)
PILOTS = (
    ("grunnkurs", "input", 4, 4),
    ("grunnkurs", "loekker", 4, 4),
    ("grunnkurs", "val", 4, 4),
    ("grunnkurs", "funksjonar", 4, 4),
    ("sannsyn", "to-terningar", 4, 3),
    ("funksjonar", "teikn-graf", 4, 3),
)


def read(path):
    return json.loads(path.read_text())


def route(base, module, lesson, task=None):
    params = {"modul": module, "leksjon": lesson}
    if task is not None:
        params["oppgave"] = task
    return base + "kode.html#" + urlencode(params)


def check_reading(page, base, module, lesson, task):
    page.goto(route(base, module, lesson, task["id"]), wait_until="domcontentloaded")
    card = page.locator(f'[data-task-id="{task["id"]}"]')
    alternatives = card.get_by_role("radio")
    attempted = False
    for index in range(len(task["alternativ"])):
        if index == task["rett"]:
            continue
        alternatives.nth(index).check()
        card.get_by_role("button", name="Prøv igjen" if attempted else "Svar", exact=True).click()
        expect(card.locator(".orm-svartittel")).to_have_text("Ikkje heilt.")
        attempted = True
    alternatives.nth(task["rett"]).check()
    card.get_by_role("button", name="Prøv igjen", exact=True).click()
    expect(card.locator(".orm-svartittel")).to_have_text("Rett!")
    if not task.get("oving"):
        return
    practice = card.locator("details").filter(has_text="Øv meir")
    practice.locator("summary").click()
    for index, exercise in enumerate(task["oving"]):
        if index:
            practice.get_by_role("button", name="Byt øving").click()
        practice.locator("textarea").fill(exercise["vent"])
        practice.get_by_role("button", name="Sjekk øvinga").click()
        expect(practice.get_by_role("status")).to_have_text("Svaret stemmer.")


def check_programs(page, base, modules):
    page.goto(base + "kode.html")
    expect(page.locator("#pythonVersjon")).to_contain_text("3.14.2", timeout=40_000)
    result = page.evaluate("""async modules => {
        let solutions = 0, rejected = 0, practices = 0;
        const failures = [];
        for (const module of modules) {
            for (const lesson of module.leksjonar) {
                for (const task of lesson.oppgaver) {
                    if (task.type === 'les') continue;
                    const solution = await OrmRunner.test(task.loeysing, task.testar);
                    const starter = await OrmRunner.test(task.startkode, task.testar);
                    solutions++;
                    rejected++;
                    if (!solution.length || solution.some(item => !item.ok)) failures.push([task.id, solution]);
                    if (!starter.length || starter.every(item => item.ok)) failures.push([task.id, starter]);
                    for (const exercise of task.kodeoving || []) {
                        const { referanse, oppdrag, ...test } = exercise;
                        const result = await OrmRunner.test(referanse || task.loeysing, [test]);
                        practices++;
                        if (!result.length || result.some(item => !item.ok)) failures.push([task.id, result]);
                    }
                }
            }
        }
        return { solutions, rejected, practices, failures };
    }""", modules)
    assert not result["failures"], result
    return result


def check_integration(page, base, modules):
    page.goto(base + "kode.html")
    expect(page.locator("#koyrKnapp")).to_be_enabled(timeout=40_000)
    page.evaluate("""() => OrmEditor.set('tal = int(input("Tal? "))\nprint(tal + 1)')""".replace("\nprint", "\\nprint"))
    page.locator("#koyrKnapp").click()
    page.locator("#inputFelt").fill("7")
    page.locator("#inputFelt").press("Enter")
    expect(page.locator("#utskrift")).to_contain_text("8")
    page.locator("#filnamn").fill("test-orm.py")
    page.locator("#lagreKnapp").click()
    with page.expect_download() as download_info:
        page.locator("#lastNedKnapp").click()
    assert download_info.value.suggested_filename == "test-orm.py"
    assert "print(tal + 1)" in Path(download_info.value.path()).read_text()
    page.reload()
    expect(page.locator("#filnamn")).to_have_value("test-orm.py")

    page.goto(route(base, "grunnkurs", "feilmeldingar"))
    expect(page.locator(".orm-leksjonstopp")).to_contain_text("Når noko går gale")
    for module in modules[1:]:
        page.goto(route(base, module["id"], module["leksjonar"][0]["id"]))
        expect(page.locator(".orm-leksjonstopp")).to_contain_text(module["leksjonar"][0]["tittel"])
        expect(page.get_by_text("Førebuing og små øvingar", exact=True)).to_be_visible()
    page.goto(base + "kode.html?modul=grunnkurs&leksjon=print")
    expect(page.locator(".orm-leksjonstopp")).to_contain_text("Dei fyrste instruksjonane")
    page.evaluate("""() => OrmFramgang.merk('grunnkurs', 'print', {status:'ferdig'})""")
    page.reload()
    expect(page.locator(".orm-loeyste")).to_contain_text("0 av 3")
    expect(page.get_by_role("button", name="Gjennomgått ✓")).to_be_attached()

    page.goto(route(base, "funksjonar", "teikn-graf"))
    expect(page.locator("#koyrKnapp")).to_be_enabled(timeout=40_000)
    page.locator("#koyrKnapp").click()
    expect(page.locator("#biletboks img")).to_be_visible(timeout=40_000)
    expect(page.get_by_text("Aksar og verdiar", exact=False).first).to_be_visible()
    page.goto(route(base, "funksjonar", "koordinatsystem"))
    expect(page.locator("#koyrKnapp")).to_be_enabled(timeout=40_000)
    page.locator("#koyrKnapp").click()
    expect(page.locator("#turtleStatus")).to_contain_text("Siste strek", timeout=15_000)

    page.goto(base + "kode.html")
    expect(page.locator("#koyrKnapp")).to_be_enabled(timeout=40_000)
    page.evaluate("""() => OrmEditor.set('while True:\\n    pass')""")
    page.locator("#koyrKnapp").click()
    page.locator("#stoppKnapp").click()
    expect(page.locator("#utskrift")).to_contain_text("Du stoppa programmet.")
    print("Integrasjon: inndata, fil og .py-eksport, gamle og nye ruter, fem øyinngangar, graf, turtle og Stopp.", flush=True)


def check_pilots(browser, base, output):
    for width in WIDTHS:
        page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
        for module, lesson, clicks, rows in PILOTS:
            page.goto(route(base, module, lesson), wait_until="domcontentloaded")
            pilot = page.locator(".orm-pilot")
            pilot.locator("summary").focus()
            pilot.locator("summary").press("Enter")
            for _ in range(clicks):
                pilot.locator(".vp-button--primary").click()
            expect(pilot.locator("tbody tr")).to_have_count(rows)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, lesson)
            if output and width in (375, 1440):
                pilot.screenshot(path=str(output / f"{lesson}-{width}.png"), animations="disabled")
        page.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--url")
    cli.add_argument("--chromium")
    cli.add_argument("--bilete", type=Path)
    args = cli.parse_args()
    if args.bilete:
        args.bilete.mkdir(parents=True, exist_ok=True)
    base = args.url or "http://localhost:8097/ormritaren/"
    base = base.rstrip("/") + "/"
    server = None
    try:
        if not args.url:
            server = subprocess.Popen(["node", "serve_ormritaren.js"], cwd=ROOT,
                                      env={**os.environ, "PORT": "8097"}, stdout=subprocess.PIPE,
                                      text=True)
            assert server.stdout.readline().startswith("Ormritaren:")
        modules = [read(MODULES / entry["fil"]) for entry in read(MODULES / "index.json")["modular"]]
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base)
            assert "Ormritaren" in page.title()
            check_integration(page, base, modules)
            check_pilots(browser, base, args.bilete)
            print(f"Pilotane: {len(PILOTS)} inngangar ved {len(WIDTHS)} breidder.", flush=True)
            result = check_programs(page, base, modules)
            print(result, flush=True)
            answers = 0
            for module in modules:
                print("Les i " + module["id"], flush=True)
                for lesson in module["leksjonar"]:
                    for task in lesson["oppgaver"]:
                        if task["type"] == "les":
                            check_reading(page, base, module["id"], lesson["id"], task)
                            answers += len(task["alternativ"])
            print(f"Leseoppgåver: {answers} val og alle tilhøyrande nye øvingar.", flush=True)
            assert not errors, errors
            browser.close()
    finally:
        if server:
            server.terminate()
            server.wait()


if __name__ == "__main__":
    main()
