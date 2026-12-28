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

from verifiser_ormritaren import dice_order_regressions, probability_regressions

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


def check_review_regressions(page, base, modules):
    page.goto(base + "kode.html")
    expect(page.locator("#pythonVersjon")).to_contain_text("3.14.2", timeout=40_000)
    support = read(MODULES / "bruer.json")
    cases = [
        (task["id"] + "/" + label, source, task["testar"], expected)
        for module in modules for lesson in module["leksjonar"] for task in lesson["oppgaver"]
        for label, source, expected in probability_regressions(task)
    ]
    for id_, task in support["apply"].items():
        cases.extend([
            (id_ + "/løysing", task["loeysing"], task["testar"], True),
            (id_ + "/startkode", task["startkode"], task["testar"], False),
        ])
    check_review_cases(page, cases)
    print(f"{len(cases)} Astra- og bruksvariantar gjennom faktisk Pyodide-worker.", flush=True)
    for module in modules:
        for lesson in module["leksjonar"]:
            for task in lesson["oppgaver"]:
                tests = task.get("testar", []) + task.get("kodeoving", [])
                dice = [(label, source, tests, expected)
                        for label, source, expected in dice_order_regressions(task)]
                if dice:
                    check_review_cases(page, dice)
                    print(f'{task["id"]}: 720 terningrekkjer og {len(dice) - 720} variantar.', flush=True)


def check_review_cases(page, cases):
    failures = page.evaluate("""async cases => {
        const failures = [];
        for (const [id, source, tests, expected] of cases) {
            const result = await OrmRunner.test(source, tests);
            if (!result.length || result.every(test => test.ok) !== expected) failures.push([id, result]);
        }
        return failures;
    }""", cases)
    assert not failures, failures


def check_application_hints(page, base, modules):
    support = read(MODULES / "bruer.json")["apply"]
    checked = 0
    for module in modules:
        for lesson in module["leksjonar"]:
            lesson_id = lesson["id"]
            if lesson_id not in support:
                continue
            page.goto(route(base, module["id"], lesson_id).replace("kode.html#", f"kode.html?hint={lesson_id}#"))
            card = page.locator(f'[data-task-id="bruk-{lesson_id}"]')
            card.locator("xpath=ancestor::details[1]/summary").click()
            button = card.locator(".orm-btn-hint")
            expect(button).to_have_text("Eg treng eit lite hint")
            for count in range(1, 5):
                button.press("Enter")
                expect(card.locator(".orm-hintliste p")).to_have_count(count)
                expect(card.locator(".orm-hintliste pre")).to_have_count(0)
            expect(button).to_have_text("Vis løysingsforslag")
            button.press("Enter")
            expect(card.locator(".orm-hintliste pre")).to_be_visible()
            checked += 1
    assert checked == len(support) == 18
    print(f"{checked} hintstigar prøvde med tastaturet.", flush=True)


def check_library_wait(page, base, modules):
    # Fresh page and worker, so the package has to pass through the route.
    lesson, task = next((lesson, task) for module in modules if module["id"] == "statistikk"
                        for lesson in module["leksjonar"] for task in lesson["oppgaver"]
                        if task["id"] == "diag-3")
    page.goto(route(base, "statistikk", lesson["id"], task["id"]))
    expect(page.locator("#pythonVersjon")).to_contain_text("3.14.2", timeout=40_000)
    card = page.locator('[data-task-id="diag-3"]')
    button = card.get_by_role("button", name="Sjekk svaret", exact=True)
    page.evaluate("source => OrmEditor.set(source)", task["loeysing"])
    delays = []

    def hold_wheel(request):
        if not delays:
            delays.append(request.request.url)
            page.wait_for_timeout(11_000)
            expect(card.locator(".orm-btn-sjekk")).to_have_text("Førebur retting og sjekkar bibliotek …")
        request.continue_()

    page.context.route("**/*matplotlib*.whl", hold_wheel)
    button.click()
    try:
        expect(card.locator(".orm-svartittel")).to_have_text("Svaret stemde i alle prøvene.", timeout=105_000)
        assert len(delays) == 1, "Matplotlib-hjulet passerte ikkje nettlesarruta."
    finally:
        page.context.unroute("**/*matplotlib*.whl", hold_wheel)
    result = page.evaluate("""async () => {
        const phases = [];
        const tests = await OrmRunner.test('while True: pass', [{ type: 'koyrer' }],
                                          phase => phases.push(phase));
        return { tests, phases };
    }""")
    assert result["phases"] == ["foerebuing", "kode"], result
    assert result["tests"][0]["melding"].startswith("Koden brukte for lang tid"), result
    expect(page.locator("#pythonVersjon")).to_contain_text("3.14.2", timeout=40_000)
    expect(page.locator("#status")).to_have_text("Klar", timeout=40_000)
    print("11 sekund ekstra for Matplotlib: diag-3 godkjend. Evig lykkje stoppa i kodefasen.", flush=True)


def check_teacher_preview(page, base, modules):
    page.goto(base)
    teacher = page.locator("#orm-laerarlenkjer")
    page.get_by_text("Førehandsvis leksjonane utan elevdata", exact=True).click()
    expect(teacher.get_by_role("link")).to_have_count(6)
    teacher.get_by_role("link", name="Fyrste stega", exact=True).click()
    expect(page.get_by_text("Lærarførehandsvising.", exact=False)).to_be_visible()
    read_tasks = page.locator('details[data-bolk="oppgaver"]')
    read_tasks.locator(":scope > summary").click()
    expect(page.get_by_role("button", name="Merk som gjennomgått")).to_have_count(0)
    expect(page.locator(".orm-loeyste")).to_have_count(0)
    before = page.evaluate("() => JSON.stringify(OrmFramgang.alle())")
    card = page.locator('[data-task-id="print-2"]')
    card.get_by_role("radio").nth(1).check()
    card.get_by_role("button", name="Svar", exact=True).click()
    expect(card.locator(".orm-svartittel")).to_have_text("Rett!")
    assert page.evaluate("() => JSON.stringify(OrmFramgang.alle())") == before
    next_link = page.get_by_role("link", name="Neste →")
    assert "laerar=1" in next_link.get_attribute("href")
    next_link.click()
    expect(page.get_by_text("Lærarførehandsvising.", exact=False)).to_be_visible()
    assert page.evaluate("() => JSON.stringify(OrmFramgang.alle())") == before

    # Bruk same parent→iframe-melding som redigeringsverktøyet sender.
    page.goto(base)
    page.evaluate("""() => {
        const frame = document.createElement('iframe');
        frame.id = 'orm-test-frame';
        frame.src = 'kode.html?forhandsvis=1';
        document.body.appendChild(frame);
    }""")
    frame = page.frame_locator("#orm-test-frame")
    expect(frame.locator("#panelLeksjon")).to_be_attached()
    page.evaluate("""module => new Promise(resolve => {
        const frame = document.querySelector('#orm-test-frame');
        const send = () => frame.contentWindow.postMessage(
            {type:'ormritaren:leksjon', modul:module, indeks:2}, location.origin);
        if (frame.contentDocument.body?.dataset.forhandsvis === '1') { send(); resolve(); }
        else frame.addEventListener('load', () => { send(); resolve(); }, {once:true});
    })""", modules[0])
    expect(frame.get_by_text("Frå argument til retur", exact=True)).to_be_visible()
    expect(frame.get_by_role("button", name="Merk som gjennomgått")).to_have_count(0)
    assert page.evaluate("() => JSON.stringify(OrmFramgang.alle())") == before
    print("Lærarførehandsvising: opning, svar, navigering og redigeringsramme utan framgangsendring.", flush=True)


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
        expect(page.locator('[data-bolk="grunnlag"],[data-bolk="stotte"]').first).to_be_visible()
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
            check_teacher_preview(page, base, modules)
            check_review_regressions(page, base, modules)
            hint_page = browser.new_page(viewport={"width": 390, "height": 844},
                                         reduced_motion="reduce")
            try:
                check_application_hints(hint_page, base, modules)
            finally:
                hint_page.close()
            wait_page = browser.new_page(service_workers="block")
            try:
                check_library_wait(wait_page, base, modules)
            finally:
                wait_page.close()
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
