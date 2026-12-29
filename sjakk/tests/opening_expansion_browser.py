# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the expanded workshop from the Vyrdepil catalogue."""
import os
from pathlib import Path
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8173").rstrip("/")
pictures = Path(os.environ["SJAKK_SCREENSHOTS"]) if "SJAKK_SCREENSHOTS" in os.environ else None


def square(page, coord):
    return page.locator(f'#board [data-square="{coord}"]')


def move(page, origin, target):
    square(page, origin).click()
    square(page, target).click()


def open_workshop(page):
    page.locator('[data-open=openings]').click()
    page.locator('.family button').first.click()
    page.locator('#setup summary').first.click()
    expect(page.get_by_label("Opning i verkstaden")).to_have_value("italiensk")


def snapshot(page, name):
    if pictures:
        pictures.mkdir(parents=True, exist_ok=True)
        page.locator("#activity").screenshot(path=pictures / name, animations="disabled")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("SJAKK_CHROMIUM"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 390, "height": 920}, has_touch=True)
    outside = []
    errors = []
    context.on("request", lambda request: outside.append(request.url) if urlsplit(request.url).netloc != urlsplit(base).netloc else None)

    def attach():
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        return page

    page = attach()
    page.goto(base + "/")
    page.locator('a[href="sjakk/index.html"]').first.click()
    expect(page.locator("#offline")).to_have_text("Klar utan nett", timeout=35000)
    open_workshop(page)
    search = page.get_by_label("Søk etter opning, variant eller ECO")
    search.focus()
    page.keyboard.type("Dronninggambit Chigorin")
    expect(page.get_by_label("Opning i verkstaden")).to_have_value("dronninggambit")
    expect(page.locator("#setup [role=status]")).to_contain_text("33 teoriliner")
    page.keyboard.press("Tab")
    expect(page.get_by_label("Opningsgruppe")).to_be_focused()
    page.get_by_label("Motspel").select_option("chigorin")
    expect(page.locator("#setup [role=status]")).to_contain_text("3 teoriliner")
    page.get_by_label("Motspel").select_option("")
    assert page.get_by_label("Lengd på repetisjonen").locator("option").count() == 3
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role("button", name="Start repetisjon").click()
    for index, (san, target, description) in enumerate([
        ("e6", "e6", "vernar"), ("c6", "c6", "slavisk"), ("dxc4", "c4", "tek bonden"),
        ("Nc6", "c6", "Chigorin"), ("e5", "e5", "Albin")
    ]):
        move(page, "c2", "c4")
        expect(page.locator("#move-status")).to_contain_text("Motspel: " + san)
        expect(page.locator("#move-status")).to_contain_text(description)
        expect(square(page, target)).to_have_attribute("aria-label", target + ", svart " + ("springar" if san == "Nc6" else "bonde"))
        if san == "Nc6":
            expect(page.locator("#board .board-arrows path")).to_have_count(1)
            page.get_by_role("button", name="Hint 1 av 4").click()
            expect(page.locator("#move-status")).to_contain_text("springaren på c6 d4")
            snapshot(page, "Opningsverkstad – Dronninggambit på mobil.png")
        if index < 4:
            page.get_by_role("button", name="Les teorien").click()
            page.get_by_role("button", name="Start repetisjon").click()
    page.close()

    context.set_offline(True)
    page = attach()
    page.set_viewport_size({"width": 1366, "height": 960})
    page.goto(base + "/sjakk/")
    expect(page.locator("#offline")).to_have_text("Klar utan nett", timeout=35000)
    open_workshop(page)
    page.get_by_label("Opningsgruppe").select_option(label="Flankeopningar")
    expect(page.get_by_label("Opning i verkstaden").locator("option")).to_have_count(3)
    page.get_by_label("Opning i verkstaden").select_option("reti")
    expect(page.locator(".opening-explanation")).to_contain_text("Réti")
    page.get_by_label("Opningsgruppe").select_option("")
    page.get_by_label("Søk etter opning, variant eller ECO").fill("Semi-Tarrasch")
    page.get_by_label("Opning i verkstaden").select_option("dronninggambit")
    page.get_by_label("Motspel").select_option("semi-tarrasch")
    page.get_by_label("Lengd på repetisjonen").select_option("8")
    page.get_by_label("Di side i opningsøvinga").select_option("b")
    expect(page.locator("#setup [role=status]")).to_contain_text("3 teoriliner")
    page.get_by_text("Teoriliner frå opningsboka", exact=True).click()
    snapshot(page, "Opningsverkstad – Semi-Tarrasch på skrivebord.png")
    page.get_by_role("button", name="Start repetisjon").click()
    expect(square(page, "c4")).to_have_attribute("aria-label", "c4, kvit bonde")
    move(page, "e7", "e6")
    expect(page.locator("#move-status")).to_contain_text("Dokumentert teoritrekk")
    expect(page.locator("#turn-text")).to_contain_text("Svart")
    assert not outside, outside
    assert not errors, errors
    print("Fem svar på Dronninggambit, retningspil og Chigorin-hint, mobil og tastatur, gruppefilter, tre lengder og fråkopla Semi-Tarrasch med svart.")
