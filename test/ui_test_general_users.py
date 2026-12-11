"""Browser tests for update 002: two sign-up options, general users, Care Coach rename."""
import sys
from playwright.sync_api import sync_playwright
BASE = "http://localhost:5180/index.html"
OUT = sys.argv[1]
errors = []
def check(cond, label):
    print(("PASS  " if cond else "FAIL  ") + label)
    if not cond: errors.append(label)
def no_supervisor_word(page, who):
    txt = page.inner_text("body")
    check("supervisor" not in txt.lower(), f"no 'Supervisor' wording left on {who}'s screen")

with sync_playwright() as p:
    b = p.chromium.launch()
    phone = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    console = []
    def newpage(ctx_kwargs=phone):
        pg = b.new_context(**ctx_kwargs).new_page()
        pg.on("pageerror", lambda e: console.append(str(e))); pg.on("dialog", lambda d: d.accept())
        return pg

    # 1. Landing screen: two options + explainer line
    pg = newpage(); pg.goto(BASE + "#login"); pg.wait_for_selector("text=I'm a general user")
    check(pg.locator("text=I'm a Care Coach").count() == 1, "landing shows both options: general user / Care Coach")
    check(pg.locator("text=General users can sign up and start right away").count() == 1, "explainer line shown below the options")
    pg.screenshot(path=OUT + "/g01_landing.png")

    # 2. New general user signs up and starts immediately
    pg.click("text=I'm a general user"); pg.wait_for_selector("h1:has-text('Create your account')")
    pg.fill("input[autocomplete=name]", "Rekha Nair"); pg.fill("input[type=email]", "rekha@gmail.com"); pg.fill("input[type=password]", "password123")
    pg.click("button:has-text('Create account')")
    pg.wait_for_selector("text=Let's set up your profile")
    check(pg.input_value("main input >> nth=0") == "Rekha Nair", "profile form pre-filled with their name")
    pg.click("text=Save & continue")
    check(pg.locator("text=Please tick the consent box").count() == 1, "cannot continue without consent")
    pg.locator("label:has-text('I agree') input").check()
    pg.screenshot(path=OUT + "/g02_user_profile.png", full_page=True)
    pg.click("text=Save & continue"); pg.wait_for_selector("text=Generate & save plan")
    navs = sorted(t.strip() for t in pg.locator("nav.md\\:hidden button").all_inner_texts())
    check(navs == sorted(["🏃\nMy plan", "📚\nLibrary", "⚙\nAccount"]) or len(navs) == 3, f"general user has 3 tabs only: {navs}")
    pg.click("text=Generate & save plan"); pg.wait_for_selector("text=Day 3")
    check(pg.locator("h1:has-text('My exercise plan')").count() == 1, "general user lands on 'My exercise plan'")
    pg.locator("text=✓ Log session").first.click(); pg.click("text=Save session"); pg.wait_for_timeout(300)
    rec = pg.evaluate("(() => { const p = window.__db.profiles.find(x => x.email==='rekha@gmail.com'); const s = window.__db.seniors.find(x => x.supervisor_id===p.id); return [p.role, p.status, !!s, window.__db.sessions.filter(x=>x.senior_id===s.id).length]; })()")
    check(rec == ["user", "active", True, 1], f"saved as active general user with own record + session: {rec}")
    pg.screenshot(path=OUT + "/g03_user_plan.png")
    no_supervisor_word(pg, "general user")
    # delete account removes their data
    pg.locator("nav button:visible", has_text="Account").click(); pg.wait_for_selector("text=Removes your login, your profile")
    pg.click("button:has-text('Delete my account')"); pg.wait_for_selector("text=I'm a general user")
    left = pg.evaluate("window.__db.seniors.filter(s => s.full_name==='Rekha Nair').length")
    check(left == 0, "general user's 'Delete my account' removes their record too")

    # 3. Existing general user sees only their own record
    pg = newpage(); pg.goto(BASE + "?as=u1"); pg.wait_for_selector("h1:has-text('My exercise plan')")
    check(pg.locator("text=Priya Sharma").count() >= 1 and pg.locator("text=Kamla Devi").count() == 0, "general user sees only their own profile")

    # 4. New Care Coach sign-up waits for approval
    pg = newpage(); pg.goto(BASE + "#login"); pg.click("text=I'm a Care Coach"); pg.wait_for_selector("h1:has-text('Create a Care Coach account')")
    pg.fill("input[autocomplete=name]", "Kiran Coach"); pg.fill("input[type=email]", "kiran@ashiken.org"); pg.fill("input[type=password]", "password123")
    pg.click("button:has-text('Create account')"); pg.wait_for_selector("text=Waiting for approval")
    check(True, "new Care Coach sees 'Waiting for approval'")
    pg.screenshot(path=OUT + "/g04_coach_pending.png")

    # 5. Care Coach cannot see general users
    pg = newpage(); pg.goto(BASE + "?as=s1"); pg.wait_for_selector("text=Kamla Devi")
    check(pg.locator("text=Priya Sharma").count() == 0, "Care Coach does not see general users")
    check(pg.locator("text=Care Coach").count() >= 1, "header shows 'Care Coach' role")
    no_supervisor_word(pg, "Care Coach")

    # 6. Admin sees general users
    a = newpage(dict(viewport={"width": 1280, "height": 900}))
    a.goto(BASE + "?as=a"); a.wait_for_selector("text=Priya Sharma")
    a.select_option("main select", "__general_users")
    names = a.locator("main button .font-medium.text-neutral-800").all_inner_texts()
    check([n.strip() for n in names] == ["Priya Sharma"], f"admin filter 'General users' shows only general users: {names}")
    a.screenshot(path=OUT + "/g05_admin_filter.png")
    a.click("nav >> text=Accounts"); a.click("text=/General users \\(/")
    a.wait_for_selector("text=Arjun Rao")
    check(a.locator("text=Priya Sharma").count() == 1 and a.locator("text=Hasn't set up their profile yet.").count() == 1, "Accounts → General users lists them (with/without profile)")
    a.screenshot(path=OUT + "/g06_admin_general_users.png")
    a.click("text=Open profile & plan"); a.wait_for_selector("text=General user (self-registered)")
    a.click("text=Profile"); a.wait_for_selector("text=This is a general user's own profile")
    check(a.locator("text=Assigned Care Coach").count() == 0, "admin can't assign a general user's own profile to a coach")
    a.click("nav >> text=Reports"); a.wait_for_selector("text=General users (self-registered)")
    check(True, "Reports shows a 'General users' row")
    a.screenshot(path=OUT + "/g07_reports.png")
    files = []
    a.on("download", lambda d: files.append(d.suggested_filename))
    a.click("text=Export all data"); a.wait_for_timeout(1500)
    check(any(f.startswith("ashiken-accounts-") for f in files) and len(files) == 4, f"export now includes accounts list: {files}")
    no_supervisor_word(a, "admin")

    check(not console, f"no JS errors: {console[:3]}")
    b.close()
print("FAILURES:", errors if errors else "none")
