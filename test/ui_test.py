import sys, re
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5180/index.html"
OUT = sys.argv[1]
errors = []
def check(cond, label):
    print(("PASS  " if cond else "FAIL  ") + label)
    if not cond: errors.append(label)

with sync_playwright() as p:
    b = p.chromium.launch()
    phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx = b.new_context(**phone)
    page = ctx.new_page()
    console = []
    page.on("console", lambda m: m.type == "error" and console.append(m.text))
    page.on("pageerror", lambda e: console.append(str(e)))
    page.on("dialog", lambda d: d.accept())

    # ---- Supervisor 1 ----
    page.goto(BASE + "?as=s1"); page.wait_for_selector("h1:has-text('My seniors')")
    page.wait_for_selector("text=Kamla Devi")
    names = page.locator("main button .font-medium.text-neutral-800").all_inner_texts()
    check(sorted(n.strip() for n in names) == ["Kamla Devi", "Mohan Lal"], "supervisor sees only own seniors: %s" % names)
    page.screenshot(path=OUT + "/01_supervisor_list.png")

    page.click("text=Kamla Devi"); page.wait_for_selector("text=Generate & save plan")
    check(page.locator("input[type=checkbox]:checked").count() == 1, "builder pre-ticks the senior's saved precaution (knee)")
    page.click("text=Generate & save plan"); page.wait_for_selector("text=Day 3")
    check(page.locator("h2:has-text('Day')").count() == 3, "plan generated with 3 days")
    page.screenshot(path=OUT + "/02_plan.png")
    page.locator("text=⇄ Swap").first.click()
    page.locator(".max-h-64 button").first.click()
    page.wait_for_timeout(1200)
    check(page.evaluate("window.__planSaves || 0") >= 1, "hand edit (swap) autosaves to backend")

    page.locator("text=✓ Log session").first.click(); page.wait_for_selector("text=Log a session")
    page.click("button:has-text('Partly done')"); page.locator('.fixed button.w-8', has_text='3').click()
    page.fill("textarea", "Knee felt fine"); page.screenshot(path=OUT + "/03_log_session.png")
    page.click("text=Save session"); page.wait_for_timeout(300)
    page.click("text=/Sessions \\(/"); page.wait_for_selector("text=Knee felt fine")
    check(page.locator("text=Knee felt fine").count() == 1, "logged session appears in history")
    page.screenshot(path=OUT + "/04_sessions.png")

    # new plan keeps history
    page.click("text=New plan"); page.click("text=Intermediate"); page.click("text=Generate & save plan"); page.wait_for_selector("span:text-is('Plan history:')")
    n = page.locator("select").first.locator("option").count(); print('history options', n, page.locator('select').count()); check(n == 2, "second plan creates plan history (2 entries)")

    # add senior requires consent
    page.click("text=←"); page.click("text=+ Add senior")
    page.fill("input >> nth=0", "Lakshmi Iyer")
    page.click("text=Add senior >> nth=-1")
    check(page.locator("text=Please record consent").count() == 1, "new senior blocked until consent recorded")
    page.locator("label:has-text('Consent recorded') input").check()
    page.screenshot(path=OUT + "/05_add_senior.png", full_page=True)
    page.click("text=Add senior >> nth=-1"); page.wait_for_selector("text=Generate & save plan")
    check(page.locator("h1:has-text('Lakshmi Iyer')").count() == 1, "new senior saved and opened")
    owner = page.evaluate("window.__db.seniors.find(s=>s.full_name==='Lakshmi Iyer').supervisor_id")
    check(owner == "s1", "new senior auto-assigned to the supervisor who added it")
    page.locator("nav button:visible", has_text="Library").click(); page.wait_for_selector("text=142 exercises")
    check(page.locator("text=✎ Edit").count() == 0 and page.locator("text=Publish starter library").count() == 0, "supervisor library is read-only")
    check(page.locator("nav button", has_text="Accounts").count() == 0, "Care Coach has no Accounts/Reports tabs")

    # ---- Pending user ----
    pg = ctx.new_page(); pg.goto(BASE + "?as=p"); pg.wait_for_selector("text=Waiting for approval")
    check(True, "pending account sees approval screen"); pg.screenshot(path=OUT + "/06_pending.png"); pg.close()

    # ---- Admin (desktop + phone) ----
    dctx = b.new_context(viewport={"width": 1280, "height": 900})
    a = dctx.new_page(); a.on("pageerror", lambda e: console.append(str(e))); a.on("dialog", lambda d: d.accept())
    a.goto(BASE + "?as=a"); a.wait_for_selector("h1:has-text('Seniors & users')"); a.wait_for_selector("text=Gopal Rao")
    check(a.locator("main button .font-medium.text-neutral-800").count() == 5, "admin sees all 4 seniors + 1 general user")
    a.screenshot(path=OUT + "/07_admin_seniors.png")
    a.select_option("main select", "unassigned")
    check(a.locator("main button .font-medium.text-neutral-800").count() == 1, "admin filter: unassigned = Gopal Rao")
    a.click("text=Gopal Rao"); a.click("text=Profile")
    a.locator("select").last.select_option(label="Ravi Kumar"); a.click("text=Save changes")
    a.wait_for_timeout(300)
    check(a.evaluate("window.__db.seniors.find(s=>s.full_name==='Gopal Rao').supervisor_id") == "s2", "admin reassigns senior to Ravi")
    a.click("nav >> text=Accounts"); a.wait_for_selector("text=Waiting for approval")
    a.screenshot(path=OUT + "/08_team.png")
    a.get_by_role('button', name='Approve', exact=True).click(); a.wait_for_timeout(300)
    check(a.evaluate("window.__db.profiles.find(p=>p.id==='p').status") == "active", "admin approves pending supervisor")
    a.click("nav >> text=Reports"); a.wait_for_selector("text=By Care Coach")
    a.screenshot(path=OUT + "/09_reports.png")
    with a.expect_download() as dl: a.click("text=Export all data")
    check(dl.value.suggested_filename.startswith("ashiken-seniors-"), "CSV export downloads (%s)" % dl.value.suggested_filename)
    a.click("nav >> text=Library"); a.click("text=Publish starter library"); a.wait_for_selector("text=✎ Edit")
    check(a.evaluate("window.__db.exercises.length") == 142, "admin publishes 142-exercise library")
    a.click("nav >> text=Levels"); a.wait_for_selector("text=Main exercises")
    before = a.evaluate("window.__db.exercises.filter(e=>(e.forceExcludeMain||[]).includes('Beginner')).length")
    a.locator("text=Beginner (").nth(1).locator("xpath=../../..").locator("button[title='Remove from this level']").first.click()
    a.wait_for_timeout(200)
    after = a.evaluate("window.__db.exercises.filter(e=>(e.forceExcludeMain||[]).includes('Beginner')).length")
    check(after == before + 1, "admin level edit saved to shared library")
    a.screenshot(path=OUT + "/10_levels.png")

    # admin on phone
    m = b.new_context(**phone).new_page(); m.goto(BASE + "?as=a"); m.wait_for_selector("text=Gopal Rao")
    m.screenshot(path=OUT + "/11_admin_phone.png")

    check(not console, "no JS errors: %s" % console[:3])
    b.close()
print("FAILURES:", errors if errors else "none")
