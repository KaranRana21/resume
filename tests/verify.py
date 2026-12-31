"""Portfolio browser smoke and layout matrix; run after installing Playwright Chromium.

PORTFOLIO_BROWSER can point to an installed Chromium executable.
PORTFOLIO_URL can point at the deployed HTTPS site; default is a local server.
PORTFOLIO_SCREENSHOTS optionally saves representative desktop/mobile output.
"""
import json
import os
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WIDTHS = (320, 360, 390, 430, 699, 700, 701, 768, 899, 900, 901, 1024, 1440, 1920)

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def end_headers(self):
        for header in json.loads((ROOT / "vercel.json").read_text())["headers"][0]["headers"]:
            self.send_header(header["key"], header["value"])
        super().end_headers()


def check_layout(page):
    page.evaluate("document.fonts.ready")
    size = page.evaluate("({scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth})")
    assert size["scroll"] == size["client"], f"Overflow: {size}"
    offenders = page.evaluate("""() => [...document.querySelectorAll('main h1,main h2, main h3,main p, main article, main .node, header a, footer a')]
        .filter(e => !e.classList.contains("sr-only") && e.getClientRects().length && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2)
        .map(e => [e.tagName,e.textContent.slice(0,70),e.clientWidth,e.scrollWidth])""")
    assert not offenders, f"Content overflow: {offenders}"


def run():
    server = None
    base = os.environ.get("PORTFOLIO_URL")
    if not base:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
    base = base.rstrip("/") + "/"
    shots = os.environ.get("PORTFOLIO_SCREENSHOTS")
    if shots:
        Path(shots).mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as p:
            options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
            if os.environ.get("PORTFOLIO_BROWSER"):
                options["executable_path"] = os.environ["PORTFOLIO_BROWSER"]
            if base.startswith("http://127.0.0.1"):
                options["args"].append("--no-proxy-server")
            browser = p.chromium.launch(**options)
            for width in WIDTHS:
                height = 900 if width >= 1024 else 844
                page = browser.new_page(viewport={"width":width,"height":height}, reduced_motion="reduce")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                response = page.goto(base, wait_until="networkidle")
                assert response.status == 200
                assert page.locator("html").get_attribute("data-theme") == "atlas"
                assert page.locator("h1").count() == 1
                assert page.locator(".feature").count() == 3
                assert page.locator("#applications .application").count() == 4
                check_layout(page)
                for anchor in page.locator("a[href^='#']").all():
                    href = anchor.get_attribute("href")
                    assert page.locator(href).count() == 1, href
                for section in ("#work", "#applications", "#projects", "#experience", "#about", "#contact"):
                    page.locator(section).scroll_into_view_if_needed()
                    check_layout(page)
                assert not errors, (width, errors)
                if shots and width in (390,1440):
                    page.evaluate("scrollTo(0,0)")
                    page.screenshot(path=str(Path(shots) / f"home-{width}.png"))
                    page.screenshot(path=str(Path(shots) / f"full-{width}.png"),full_page=True)
                    page.locator("#work").scroll_into_view_if_needed()
                    page.screenshot(path=str(Path(shots) / f"work-{width}.png"))
                # All three editions retain the same document and proof destinations.
                copy = page.locator("main").text_content()
                links = page.locator("a[href]").evaluate_all("(elements)=>elements.map(e=>e.getAttribute('href'))")
                selector = page.get_by_role("combobox",name="Design theme")
                assert page.locator(".atlas-instrument").is_visible()
                for theme in ("editorial", "dark"):
                    selector.select_option(theme)
                    assert page.locator("html").get_attribute("data-theme") == theme
                    assert selector.input_value() == theme
                    assert not page.locator(".atlas-instrument").is_visible()
                    assert page.locator("main").text_content() == copy
                    assert page.locator("a[href]").evaluate_all("(elements)=>elements.map(e=>e.getAttribute('href'))") == links
                    check_layout(page)
                    if shots and width in (390,1440):
                        page.evaluate("scrollTo(0,0)")
                        page.screenshot(path=str(Path(shots) / f"{theme}-{width}.png"))
                selector.select_option("atlas")
                assert page.locator("html").get_attribute("data-theme") == "atlas"
                assert page.locator(".atlas-instrument").is_visible()
                assert not errors, (width, errors)
                page.close()
                print(f"PASS three appearance layouts {width}px")
            page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
            page.goto(base, wait_until="networkidle")
            page.keyboard.press("Tab")
            assert page.locator(".skip").evaluate("(e)=>e===document.activeElement")
            page.keyboard.press("Enter")
            ai = page.get_by_role("button", name="AI & tooling")
            ai.focus()
            page.keyboard.press("Space")
            assert ai.get_attribute("aria-pressed") == "true"
            assert page.locator(".project:visible").count() == 2
            assert page.locator(".feature:visible").count() == 3
            assert page.locator("#filter-status").inner_text() == "2 projects shown"
            page.get_by_role("button", name="All", exact=True).click()
            assert page.locator(".project:visible").count() == 6
            page.locator(".feature summary").first.click()
            assert page.locator(".feature details").first.get_attribute("open") is not None
            assert page.locator("a[href^='mailto:']").count() == 1
            assert page.get_by_role("link",name="Web apps").get_attribute("href")=="#applications"
            assert page.locator("#applications .application:visible").count()==4
            selector = page.get_by_role("combobox",name="Design theme")
            selector.focus()
            page.keyboard.press("End")
            assert page.locator("html").get_attribute("data-theme") == "dark"
            page.reload(wait_until="networkidle")
            assert page.locator("html").get_attribute("data-theme") == "dark"
            assert page.get_by_role("combobox",name="Design theme").input_value() == "dark"
            page.get_by_role("combobox",name="Design theme").select_option("editorial")
            page.reload(wait_until="networkidle")
            assert page.locator("html").get_attribute("data-theme") == "editorial"
            page.get_by_role("combobox",name="Design theme").select_option("atlas")
            page.reload(wait_until="networkidle")
            assert page.locator("html").get_attribute("data-theme") == "atlas"
            print("PASS keyboard, filter, proof, application showcase, contact and persisted theme")
            page.close()
            page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,reduced_motion="reduce")
            page.goto(base,wait_until="networkidle")
            page.get_by_role("button",name="Commerce & CMS").tap()
            assert page.locator(".project:visible").count()==2
            page.get_by_role("button",name="All",exact=True).tap()
            assert page.locator(".project:visible").count()==6
            check_layout(page)
            page.close()
            print("PASS touch filters")
            page=browser.new_page(viewport={"width":844,"height":390},reduced_motion="reduce")
            page.goto(base,wait_until="networkidle");check_layout(page)
            page.locator("a[href='#contact']").first.click()
            assert page.locator("#contact").is_visible()
            page.close()
            print("PASS short landscape")
            for width in (390, 768, 1440):
                page=browser.new_page(viewport={"width":width,"height":844},reduced_motion="reduce")
                page.goto(base,wait_until="networkidle")
                page.evaluate("document.documentElement.style.fontSize='200%'")
                check_layout(page)
                for theme in ("editorial","dark"):
                    page.get_by_role("combobox",name="Design theme").select_option(theme)
                    check_layout(page)
                page.close()
            print("PASS 200% text-size reflow")
            page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
            page.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw new Error('unavailable')}})")
            page.goto(base,wait_until="networkidle")
            assert page.locator("html").get_attribute("data-theme")=="atlas"
            page.get_by_role("combobox",name="Design theme").select_option("dark")
            assert page.locator("html").get_attribute("data-theme")=="dark"
            page.close()
            print("PASS theme with blocked storage")
            page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
            page.route("**/assets/manrope.woff2",lambda route:route.abort())
            page.goto(base,wait_until="networkidle")
            check_layout(page)
            page.close()
            print("PASS failed font fallback")
            page=browser.new_page(viewport={"width":390,"height":844},java_script_enabled=False)
            page.goto(base,wait_until="networkidle")
            assert page.locator(".project:visible").count()==6
            assert page.locator("#applications .application:visible").count()==4
            assert page.locator(".feature:visible").count()==3
            assert not page.locator(".filters").is_visible()
            assert not page.locator(".theme-select").is_visible()
            assert page.locator("html").get_attribute("data-theme")=="atlas"
            assert page.locator(".atlas-instrument").is_visible()
            assert page.locator("a[href='lab.html']").is_visible()
            check_layout(page)
            page.goto(urljoin(base,"lab.html"),wait_until="networkidle")
            assert page.locator(".hero-picture").is_visible()
            assert not page.locator(".sculpture-tools").is_visible()
            check_layout(page)
            page.close()
            print("PASS no JS, still-image fallback")
            page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
            page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;
                HTMLCanvasElement.prototype.getContext=function(kind,...args){
                    if(kind==='webgl'||kind==='webgl2') return null;
                    return original.call(this,kind,...args);
                };""")
            page.goto(urljoin(base,"lab.html"),wait_until="networkidle")
            page.locator(".hero-stage[data-live='projected']").wait_for()
            page.get_by_role("button",name="Rotate").click()
            page.get_by_role("button",name="Disperse").click()
            assert page.get_by_role("button",name="Reassemble").get_attribute("aria-pressed")=="true"
            page.get_by_role("button",name="Reset view").click()
            assert page.get_by_role("button",name="Disperse").get_attribute("aria-pressed")=="false"
            check_layout(page)
            if shots: page.screenshot(path=str(Path(shots)/"lab-390.png"))
            page.close()
            print("PASS Canvas fallback, rotate, disperse, reset")
            page=browser.new_page(viewport={"width":1440,"height":900})
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            page.goto(base,wait_until="networkidle")
            page.wait_for_timeout(1150)
            check_layout(page)
            assert page.locator(".atlas-svg").evaluate("(e)=>e.complete && e.naturalWidth > 0")
            assert (ROOT / "assets" / "atlas-stack.svg").read_text().count('class="atlas-layer"') == 4
            assert page.locator(".atlas-instrument").is_visible()
            page.locator(".hero-visual").hover(position={"x":30,"y":80})
            page.wait_for_timeout(500)
            check_layout(page)
            page.mouse.move(5,5)
            page.wait_for_timeout(500)
            assert not errors, errors
            page.goto(urljoin(base,"lab.html"),wait_until="networkidle")
            page.locator(".hero-stage[data-live]").wait_for()
            page.get_by_role("button",name="Rotate").click()
            page.get_by_role("button",name="Disperse").click()
            page.get_by_role("button",name="Reset view").click()
            if page.locator(".sculpture-mesh").is_visible():
                page.get_by_role("button",name="X-ray").click()
                assert page.get_by_role("button",name="X-ray").get_attribute("aria-pressed")=="true"
                page.get_by_role("button",name="Reset view").click()
                assert page.get_by_role("button",name="X-ray").get_attribute("aria-pressed")=="false"
            check_layout(page)
            assert not errors, errors
            print("PASS motion and lab",page.locator(".hero-stage").get_attribute("data-live"))
            if shots:page.screenshot(path=str(Path(shots)/"lab-1440.png"))
            page.close()
            browser.close()
    finally:
        if server: server.shutdown()

if __name__ == "__main__":
    run()
