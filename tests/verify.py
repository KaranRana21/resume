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
    offenders = page.evaluate("""() => [...document.querySelectorAll('main h1,main h2,main h3,main h4,main p,main article,main .node,header a,footer a')]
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
    archive = urljoin(base, "editions.html")
    shots = os.environ.get("PORTFOLIO_SCREENSHOTS")
    if shots:
        Path(shots).mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as p:
            options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"]}
            if os.environ.get("PORTFOLIO_BROWSER"):
                options["executable_path"] = os.environ["PORTFOLIO_BROWSER"]
            if base.startswith("http://127.0.0.1"):
                options["args"].append("--no-proxy-server")
            browser = p.chromium.launch(**options)
            # Story is the real homepage; prior editions have their own archive route.
            for width in WIDTHS:
                height=900 if width>=1024 else 844
                page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
                errors=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
                response=page.goto(base,wait_until="networkidle")
                assert response.status==200 and page.locator("html").get_attribute("data-theme")=="story"
                assert page.locator("h1").count()==1
                assert page.locator(".story-chapter").evaluate_all("(els)=>els.map(e=>e.id)")==["chapter-2022","chapter-2023","chapter-2026"]
                assert page.locator(".feature").count()==3 and page.locator("#applications .application").count()==4
                assert page.locator("a[href='editions.html']").count()==1
                check_layout(page)
                if width in (320,390,1024,1440):
                    assert page.locator(".cover-actions .primary").evaluate("(e)=>e.getBoundingClientRect().bottom<=innerHeight")
                for anchor in page.locator("a[href^='#']").all():
                    assert page.locator(anchor.get_attribute("href")).count()==1
                for section in ("#experience","#chapter-2022","#chapter-2023","#chapter-2026","#approach","#work","#applications","#projects","#about","#contact"):
                    page.locator(section).scroll_into_view_if_needed()
                    check_layout(page)
                assert not errors,(width,errors)
                if shots and width in (390,1440):
                    page.evaluate("scrollTo(0,0)")
                    page.screenshot(path=str(Path(shots)/f"story-{width}.png"))
                    page.screenshot(path=str(Path(shots)/f"story-full-{width}.png"),full_page=True)
                page.close()
                print(f"PASS Story layout {width}px")
            page=browser.new_page(viewport={"width":1440,"height":900},reduced_motion="reduce")
            page.goto(base,wait_until="networkidle")
            page.keyboard.press("Tab")
            assert page.locator(".skip").evaluate("(e)=>e===document.activeElement")
            page.keyboard.press("Enter")
            page.get_by_role("link",name="Start my story").click()
            assert page.url.endswith("#experience")
            page.get_by_role("link",name="2023 Own the outcome").focus()
            page.keyboard.press("Enter")
            assert page.url.endswith("#chapter-2023")
            page.wait_for_function("""document.querySelector('.journey-index a[href="#chapter-2023"]').getAttribute('aria-current')==='location'""")
            assert page.locator(".reading-progress span").evaluate("(e)=>parseFloat(e.style.getPropertyValue('--read-progress'))>0")
            page.get_by_role("link",name="Next: independence").click()
            assert page.url.endswith("#chapter-2026")
            page.get_by_role("link",name="Continue the story").click()
            assert page.url.endswith("#story-proof")
            page.get_by_role("button",name="AI & tooling").click()
            assert page.locator(".project:visible").count()==2
            page.get_by_role("button",name="All",exact=True).click()
            assert page.locator(".project:visible").count()==6
            page.locator(".feature summary").first.click()
            assert page.locator(".feature details").first.get_attribute("open") is not None
            original_links=page.locator("a[href]").evaluate_all("(els)=>els.map(e=>e.getAttribute('href'))")
            page.get_by_role("link",name="Design archive").click()
            assert page.url.endswith("editions.html")
            archived_links=page.locator("a[href]").evaluate_all("(els)=>els.map(e=>e.getAttribute('href'))")
            assert set(x for x in archived_links if x!="/")<=set(original_links),"prior proof destinations missing"
            assert page.locator("meta[name=robots]").get_attribute("content")=="noindex,follow"
            page.get_by_role("link",name="Story mode").click()
            assert page.url.rstrip("/")==base.rstrip("/")
            page.close()
            print("PASS Story keyboard, chapter index/progress, content, filters and archive")
            for width in (390,768,1440):
                page=browser.new_page(viewport={"width":width,"height":844},reduced_motion="reduce")
                page.goto(base,wait_until="networkidle")
                page.evaluate("document.documentElement.style.fontSize='200%'")
                check_layout(page)
                page.close()
            print("PASS Story 200% text reflow")
            page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,reduced_motion="no-preference")
            page.goto(base,wait_until="networkidle")
            page.get_by_role("link",name="Start my story").tap()
            page.wait_for_timeout(650)
            assert page.url.endswith("#experience")
            page.get_by_role("link",name="2026 Build independently").tap()
            assert page.url.endswith("#chapter-2026")
            check_layout(page)
            page.close()
            print("PASS Story mobile touch navigation")
            page=browser.new_page(viewport={"width":390,"height":844},java_script_enabled=False)
            page.goto(base,wait_until="networkidle")
            assert page.locator(".story-chapter:visible").count()==3
            assert page.locator(".feature:visible").count()==3
            assert page.locator(".project:visible").count()==6
            assert not page.locator(".filters").is_visible()
            check_layout(page);page.close()
            print("PASS Story no JavaScript")
            for width in WIDTHS:
                height = 900 if width >= 1024 else 844
                page = browser.new_page(viewport={"width":width,"height":height}, reduced_motion="reduce")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                response = page.goto(archive, wait_until="networkidle")
                assert response.status == 200
                assert page.locator("html").get_attribute("data-theme") == "orbit"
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
                # All four editions retain one document and proof destinations.
                copy = page.locator("main").text_content()
                links = page.locator("a[href]").evaluate_all("(elements)=>elements.map(e=>e.getAttribute('href'))")
                selector = page.get_by_role("combobox",name="Design theme")
                assert page.locator(".orbit-instrument").is_visible()
                assert not page.locator(".orbit-canvas").is_visible()
                for theme in ("atlas", "editorial", "dark"):
                    selector.select_option(theme)
                    assert page.locator("html").get_attribute("data-theme") == theme
                    assert selector.input_value() == theme
                    assert not page.locator(".orbit-instrument").is_visible()
                    assert page.locator(".atlas-instrument").is_visible() == (theme=="atlas")
                    assert page.locator("main").text_content() == copy
                    assert page.locator("a[href]").evaluate_all("(elements)=>elements.map(e=>e.getAttribute('href'))") == links
                    check_layout(page)
                    if shots and width in (390,1440):
                        page.evaluate("scrollTo(0,0)")
                        page.screenshot(path=str(Path(shots) / f"{theme}-{width}.png"))
                selector.select_option("orbit")
                assert page.locator("html").get_attribute("data-theme") == "orbit"
                assert page.locator(".orbit-instrument").is_visible()
                assert not errors, (width, errors)
                page.close()
                print(f"PASS four appearance layouts {width}px")
            page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
            page.goto(archive, wait_until="networkidle")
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
            page.get_by_role("combobox",name="Design theme").select_option("orbit")
            page.reload(wait_until="networkidle")
            assert page.locator("html").get_attribute("data-theme") == "orbit"
            print("PASS keyboard, filter, proof, application showcase, contact and persisted theme")
            page.close()
            page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,reduced_motion="reduce")
            page.goto(archive,wait_until="networkidle")
            page.get_by_role("button",name="Commerce & CMS").tap()
            assert page.locator(".project:visible").count()==2
            page.get_by_role("button",name="All",exact=True).tap()
            assert page.locator(".project:visible").count()==6
            check_layout(page)
            page.close()
            print("PASS touch filters")
            page=browser.new_page(viewport={"width":844,"height":390},reduced_motion="reduce")
            page.goto(archive,wait_until="networkidle");check_layout(page)
            page.locator("a[href='#contact']").first.click()
            assert page.locator("#contact").is_visible()
            page.close()
            print("PASS short landscape")
            for width in (390, 768, 1440):
                page=browser.new_page(viewport={"width":width,"height":844},reduced_motion="reduce")
                page.goto(archive,wait_until="networkidle")
                page.evaluate("document.documentElement.style.fontSize='200%'")
                check_layout(page)
                for theme in ("atlas","editorial","dark"):
                    page.get_by_role("combobox",name="Design theme").select_option(theme)
                    check_layout(page)
                page.close()
            print("PASS 200% text-size reflow")
            page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
            page.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw new Error('unavailable')}})")
            page.goto(archive,wait_until="networkidle")
            assert page.locator("html").get_attribute("data-theme")=="orbit"
            page.get_by_role("combobox",name="Design theme").select_option("dark")
            assert page.locator("html").get_attribute("data-theme")=="dark"
            page.close()
            print("PASS theme with blocked storage")
            page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
            page.route("**/assets/manrope.woff2",lambda route:route.abort())
            page.goto(archive,wait_until="networkidle")
            check_layout(page)
            page.close()
            print("PASS failed font fallback")
            page=browser.new_page(viewport={"width":390,"height":844},java_script_enabled=False)
            page.goto(archive,wait_until="networkidle")
            assert page.locator(".project:visible").count()==6
            assert page.locator("#applications .application:visible").count()==4
            assert page.locator(".feature:visible").count()==3
            assert not page.locator(".filters").is_visible()
            assert not page.locator(".theme-select").is_visible()
            assert page.locator("html").get_attribute("data-theme")=="orbit"
            assert page.locator(".orbit-poster").is_visible()
            assert not page.locator(".orbit-canvas").is_visible()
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
            page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;
                HTMLCanvasElement.prototype.getContext=function(kind,...args){
                  if(kind==='webgl'||kind==='webgl2')return null;
                  return original.call(this,kind,...args);};""")
            page.goto(archive,wait_until="networkidle")
            page.wait_for_timeout(500)
            assert page.locator(".orbit-poster").is_visible()
            assert not page.locator(".orbit-canvas").is_visible()
            assert page.locator("a[href='#work']").first.is_visible()
            page.close()
            print("PASS Orbit unavailable-WebGL poster fallback")
            page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,reduced_motion="no-preference")
            page.goto(archive,wait_until="networkidle")
            enable=page.get_by_role("button",name="Activate 3D")
            assert enable.is_visible()
            assert not page.locator(".orbit-canvas").is_visible()
            enable.tap()
            page.locator(".orbit-instrument[data-live]").wait_for(timeout=15000)
            page.get_by_role("button",name="Pause motion").tap()
            # Vertical touch gesture over the canvas must keep page scrolling.
            target=page.locator(".orbit-canvas");target.scroll_into_view_if_needed()
            box=target.bounding_box();start_scroll=page.evaluate("scrollY")
            cdp=page.context.new_cdp_session(page)
            tx=box["x"]+box["width"]*.5;ty=min(750,box["y"]+box["height"]*.6)
            cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":tx,"y":ty}]})
            for offset in (20,60,110,155):
                cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":tx,"y":ty-offset}]})
            cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            page.wait_for_timeout(350)
            assert page.evaluate("scrollY")>start_scroll, "vertical touch scroll blocked"
            page.close()
            print("PASS touch opt-in and vertical scrolling through 3D canvas")
            page=browser.new_page(viewport={"width":1440,"height":900})
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            page.goto(archive,wait_until="networkidle")
            page.locator(".orbit-instrument[data-live]").wait_for(timeout=15000)
            assert page.locator(".orbit-canvas").is_visible()
            page.get_by_role("button",name="Rotate view").click()
            page.get_by_role("button",name="Pause motion").click()
            assert page.get_by_role("button",name="Resume motion").get_attribute("aria-pressed")=="true"
            canvas=page.locator(".orbit-canvas")
            box=canvas.bounding_box()
            x=box["x"]+box["width"]*.5;y=box["y"]+box["height"]*.5
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+45,y+18,steps=5);page.mouse.up()
            page.get_by_role("button",name="Resume motion").click()
            check_layout(page)
            page.get_by_role("combobox",name="Design theme").select_option("atlas")
            assert not page.locator(".orbit-instrument").is_visible()
            assert (ROOT / "assets" / "atlas-stack.svg").read_text().count('class="atlas-layer"') == 4
            page.get_by_role("combobox",name="Design theme").select_option("orbit")
            page.locator(".orbit-instrument[data-live]").wait_for(timeout=10000)
            assert not errors, errors
            print("PASS real WebGL Orbit, drag, rotate, pause and theme teardown")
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
