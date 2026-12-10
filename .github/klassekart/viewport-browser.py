"""Measure the usable Klassekart viewport through /klassekart/.

python .github/klassekart/viewport-browser.py http://127.0.0.1:18266 [Chromium]
Use the same command with the Azure origin to check the deployed layout.
KLASSEKART_TEST_PROXY is optional. The desktop zoom cases use the effective CSS
viewport and device pixel ratio of the indicated zoom.
"""
import os
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


CASES = [
    (1903, 768, 1, False, 480),
    (1280, 720, 1, False, 440),
    (1280, 720, 1.25, False, 245),
    (1280, 720, 1.5, False, 190),
    (1366, 768, 1.25, False, 290),
    (1366, 768, 1.5, False, 220),
    (1100, 430, 1, False, 105),
    (390, 844, 1, True, 260),
    (390, 590, 1, True, 140),
]


def measure(page):
    return page.evaluate("""async () => {
        await new Promise(requestAnimationFrame);
        const rect = id => document.getElementById(id).getBoundingClientRect();
        const main = rect('main'), wrap = rect('canvas-wrap'), plan = rect('canvas');
        const visible = Math.max(0, Math.min(plan.bottom, wrap.bottom, innerHeight) -
            Math.max(plan.top, wrap.top, 0));
        return {
            main: main.height, mainWidth: main.width, sidebar: rect('sidebar').height,
            wrap: wrap.height, visible, planTop: plan.top, planHeight: plan.height,
            viewWidth: innerWidth, viewHeight: innerHeight, scrollY, pageHeight: document.scrollingElement.scrollHeight,
            contentWidth: document.documentElement.clientWidth, pageWidth: document.scrollingElement.scrollWidth
        };
    }""")


def check(page, case, target):
    width, height, zoom, mobile, minimum_visible = case
    response = page.goto(target, wait_until="domcontentloaded", timeout=85000)
    assert response.ok and urlsplit(page.url).path == "/klassekart/"
    expect(page.locator(".tab-item.active .tab-name")).to_be_visible()
    expect(page.locator("#draft-status")).to_have_text("Lagra på denne eininga")
    expect(page.locator(".vp-site-footer")).to_be_attached()
    home = measure(page)
    assert home["main"] >= (555 if mobile else 520), (case, home)
    assert home["wrap"] >= (375 if mobile else 475), (case, home)
    assert home["mainWidth"] >= home["contentWidth"] - 25, (case, home)
    assert home["pageWidth"] <= home["viewWidth"], (case, home)
    assert home["visible"] >= minimum_visible, (case, home)

    # The page can reveal the lower part of the editor without squeezing it
    # into the space left over under the tool row.
    page.evaluate("() => window.scrollTo(0, document.getElementById('canvas').getBoundingClientRect().top + scrollY)")
    scrolled = measure(page)
    assert scrolled["scrollY"] > 0
    assert scrolled["visible"] >= min(300, scrolled["viewHeight"] - 40), (case, scrolled)

    if height <= 590:
        fit = page.get_by_role("button", name="Tilpass kartet til skjermen")
        fit.click()
        expect(fit).to_have_attribute("aria-pressed", "true")
        fitted = measure(page)
        assert fitted["planHeight"] < fitted["viewHeight"], (case, fitted)
        page.evaluate("() => window.scrollTo(0, document.getElementById('canvas').getBoundingClientRect().top + scrollY)")
        assert abs(measure(page)["visible"] - fitted["planHeight"]) <= 2, (case, fitted)

    print(f"{width}×{height} @ {zoom:g} ({home['viewWidth']}×{home['viewHeight']} CSS): "
          f"kartpanel {home['wrap']:.0f}px, synleg rutenett {home['visible']:.0f}px "
          f"før og {scrolled['visible']:.0f}px etter sidescroll", flush=True)


if __name__ == "__main__":
    target = sys.argv[1].rstrip("/") + "/klassekart/"
    proxy = os.environ.get("KLASSEKART_TEST_PROXY")
    if proxy:
        parsed = urlsplit(proxy)
        proxy = {"server": f"{parsed.scheme}://{parsed.hostname}:{parsed.port}"}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=sys.argv[2] if len(sys.argv) > 2 else None,
                                             proxy=proxy)
        for case in CASES:
            width, height, zoom, mobile, _ = case
            page = browser.new_page(viewport={"width": int(width / zoom), "height": int(height / zoom)},
                                    device_scale_factor=zoom, is_mobile=mobile, has_touch=mobile,
                                    ignore_https_errors=bool(proxy))
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            check(page, case, target)
            assert not errors, errors
            page.context.close()
        browser.close()

