import sys, base64
from playwright.sync_api import sync_playwright
OUT = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:5180/index.html?as=s1"); pg.click("text=Kamla Devi")
    pg.click("text=Generate & save plan"); pg.wait_for_selector("text=Day 3")
    # 1) web: print view hides buttons, shows video links
    pg.emulate_media(media="print")
    hidden = pg.evaluate("[...document.querySelectorAll('.no-print')].every(e => getComputedStyle(e).display === 'none')")
    links = pg.evaluate("[...document.querySelectorAll('.print-only')].filter(e => getComputedStyle(e).display !== 'none').length")
    imgs = pg.evaluate("[...document.querySelectorAll('main img')].filter(i => i.naturalWidth > 0).length")
    print("PRINT: controls hidden:", hidden, "| video-link lines shown:", links, "| photos loaded:", imgs)
    pg.pdf(path=OUT + "/web_print.pdf")
    pg.emulate_media(media="screen")
    # 2) Android path: html2pdf -> blob
    pg.evaluate("() => { window.__ASHIKEN_PDF_TEST = (blob) => { const r = new FileReader(); r.onload = () => { window.__pdf = r.result; }; r.readAsDataURL(blob); }; }")
    pg.click("text=Share / Save PDF")
    pg.wait_for_function("window.__pdf", timeout=120000)
    data = base64.b64decode(pg.evaluate("window.__pdf").split(",")[1])
    open(OUT + "/android_plan.pdf", "wb").write(data)
    print("ANDROID PDF bytes:", len(data), "starts:", data[:5], "errors:", errs)
    b.close()
