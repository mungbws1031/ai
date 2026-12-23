"""Run with python -m unittest discover -s mold-quote -v (Playwright + Chromium)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from math import ceil
from pathlib import Path
from shutil import which
from threading import Thread
from unittest import TestCase

from playwright.sync_api import sync_playwright


class LocalApp(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class QuoteTest(TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parent.parent
        handler = partial(LocalApp, directory=str(root))
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        cls.url = f"http://127.0.0.1:{server.server_port}/mold-quote/"
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=which("chromium"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.page = self.browser.new_page()
        self.addCleanup(self.page.close)
        self.page.set_default_timeout(4000)
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        self.page.goto(self.url)
        self.page.locator(".adv summary").click()

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def choose(self, key, value):
        self.page.locator(f'label:has(input[name="{key}"][value="{value}"]) > span').click()

    def fill(self, key, value):
        self.page.locator(f'input[name="{key}"]').fill(str(value))

    def text(self, selector):
        return self.page.locator(selector).inner_text()

    def test_qdm_breakpoint_and_totals(self):
        self.choose("type", "qdm")
        self.choose("slides", 0)
        self.page.locator(".box summary").click()
        for qty, shots, sets, total in [
            (60000, 30928, 1, 31886080),
            (97000, 50000, 1, 47361997),
            (97001, 50001, 2, 54152415),
        ]:
            with self.subTest(qty=qty):
                self.fill("qty", qty)
                self.assertIn(f"{shots:,}회", self.text("#quoteInfo"))
                self.assertIn(f"{sets}벌", self.text("#compareRows .selected"))
                self.assertIn(f"{sets * 6790000:,}원", self.text("#costSummary"))
                self.assertIn(f"{total:,}원", self.text("#costSummary .sum"))
                self.assertEqual(self.text("#unitTotal"), "418.3원")
                self.assertIn("97,001개", self.text("#cmpText"))
                self.assertIn("간이 금형이" if sets == 1 else "일반 금형이", self.text("#typeRec"))
                self.assertEqual("금형 수명" in self.text("#warnBox"), sets > 1)
                self.assertIn(f"교체 {sets-1}회", self.text("#schedList"))
                self.assertIn(f"교체 {sets-1}회", self.text("#moldSub"))
        # At the first replacement the curve jumps by the cost of one tool.
        points = self.page.locator("#cmp path").last.get_attribute("d")[1:].split("L")
        x0, y0 = map(float, points[3].split(","))
        x1, y1 = map(float, points[4].split(","))
        self.assertAlmostEqual(x0, x1, delta=0.01)
        self.assertGreater(y0, y1)
        self.assertAlmostEqual(x1, float(self.page.locator("#cmp circle").last.get_attribute("cx")), delta=0.01)

    def test_reference_range(self):
        self.choose("slides", 0)
        self.choose("cav", 1)
        for name, value in [("L", 200), ("W", 150), ("H", 50)]:
            self.fill(name, value)
        self.assertIn("20.2%", self.text("#marketRange"))
        self.choose("cav", 2)
        self.assertFalse(self.page.locator("#marketRange").is_visible())

    def test_setup_and_supplier_inputs(self):
        self.choose("slides", 0)
        self.fill("wOverride", 50)
        self.fill("qty", 1000)
        self.assertAlmostEqual(self.page.evaluate("last.r.unitItems[2][1]"), 214)
        self.fill("runnerInput", 18)
        self.fill("cycleInput", 20)
        self.page.locator("[name=setupMode]").select_option("monthly")
        for qty, fee in [(1000,200000),(10000,200000),(20000,120000),(35000,0),(60000,0)]:
            self.fill("qty", qty)
            self.assertAlmostEqual(self.page.evaluate("last.r.unitItems[2][1]*last.p.qty"), fee)
            self.assertEqual(self.page.evaluate("[last.r.shotG,last.r.cycle]"), [118,20])
            self.assertTrue(self.page.evaluate("totalCost(last.r,last.p.qty)===last.r.total"))
        self.page.locator("[name=stdLife]").select_option("100000")
        self.fill("qty", 194001)
        self.assertIn("2벌", self.text("#moldSub"))
        self.page.locator("[name=runner]").select_option("hot")
        self.fill("hotInput", 6000000)
        self.assertIn("6,000,000원", self.page.locator("#moldTable").text_content())
        self.page.reload()
        self.assertEqual(self.page.evaluate("last.p.hotInput"), 6000000)

    def test_all_tool_lives(self):
        for key, life in [("qdm", 50000), ("std", 500000), ("pre", 1000000)]:
            self.choose("type", key)
            for cavities, percent in [(1, 0), (1, 3), (1, 6.43), (2, 19.5), (16, 30)]:
                self.choose("cav", cavities)
                self.fill("defect", percent)
                # Integer basis points, independent of JavaScript floating-point arithmetic.
                yield_bp = 10000 - round(percent * 100)
                capacity = life * cavities * yield_bp // 10000
                for qty in [capacity, capacity + 1, 2 * capacity + 1]:
                    with self.subTest(key=key, cavities=cavities, reject=percent, qty=qty):
                        self.fill("qty", qty)
                        shots = ceil(qty * 10000 / (yield_bp * cavities))
                        sets = ceil(shots / life)
                        self.assertIn(f"{shots:,}회", self.text("#quoteInfo"))
                        self.assertIn(f"{sets}벌", self.text("#moldSub"))
                        self.assertEqual("금형 수명" in self.text("#warnBox"), sets > 1)
                        self.assertTrue(self.page.evaluate("last.r.total === totalCost(last.r,last.p.qty)"))

    def test_fractional_defect_boundaries(self):
        # Exercise every hundredth of a percent without rounding the rate in the quote.
        mismatch = self.page.evaluate("""()=>{
            for (let bp=0; bp<=3000; bp++){
                for (const cav of [1,2,4,8,16]){
                    const p = {cav, defect:bp/100};
                    for (const life of [50000,500000,1000000]){
                        const count = (life/10000)*cav*(10000-bp);
                        if (acceptedCapacity(life,p)!==count || requiredShots(count,p)!==life
                            || requiredShots(count+1,p)<=life) return {p,life,count};
                    }
                }
            }
            return null;
        }""")
        self.assertIsNone(mismatch)

    def test_production_cost_and_time(self):
        self.choose("slides", 0)
        self.fill("qty", 7000)
        self.fill("wOverride", 50)
        self.fill("price", 3000)
        self.fill("post", 21)
        self.fill("lot", 3000)
        shots = ceil(7000 / 1.94)
        # 80.64 tonnes requires the 110-tonne press, billed at 32,000 won/hour.
        shot_g = 50 * 2 * 1.18
        cycle = 2.8 * 2**2 + 1.5 + shot_g / 60 + 5
        resin = shot_g / 2 / 1000 * 3000 * 1.03
        machine = 32000 * cycle / 3600 / 2
        setup = (2 * 32000 + 150000) / 3000
        unit = ((resin + machine + setup) / 0.97 + 21) * 1.15
        self.assertAlmostEqual(self.page.evaluate("last.r.unit"), unit)
        self.assertIn(f"{ceil(shots * cycle / 72000)}일", self.text("#schedList li:last-child"))
        self.assertIn(f"{round(unit * 7000):,}원", self.page.locator("#costSummary").text_content())

    def test_invalid_values_and_last_valid_quote(self):
        self.fill("qty", 60000)
        for name, value in [
            ("defect", -1), ("defect", 30.01), ("defect", 100), ("wOverride", -1000),
            ("qty", 0), ("qty", 1.5), ("qty", ""), ("lot", 0), ("lot", 3.5),
            ("t", 8.1), ("L", 4), ("W", 1201), ("H", 0), ("price", -1),
            ("post", -1), ("qty", "1e30"), ("wOverride", "1e300")
        ]:
            with self.subTest(name=name, value=value):
                field = self.page.locator(f'input[name="{name}"]')
                previous = field.input_value()
                self.fill(name, value)
                self.assertTrue(self.page.locator("#inputError").is_visible())
                self.assertFalse(self.page.locator(".totals").is_visible())
                self.assertTrue(self.page.locator("#copyBtn").is_disabled())
                self.assertTrue(self.page.locator("#printBtn").is_disabled())
                self.assertEqual(self.page.evaluate("JSON.parse(localStorage.getItem(STORE)).qty"), "60000")
                self.fill(name, previous)
                self.assertTrue(self.page.locator(".totals").is_visible())

    def test_existing_storage_presets_and_reset(self):
        self.page.evaluate("""localStorage.setItem('moldQuote.v2', JSON.stringify({
            type:'pre', mat:'PC', price:'4100', lifters:'4', wOverride:'27.5', qty:'80999'
        }))""")
        self.page.reload()
        self.assertEqual(self.page.evaluate("[last.p.type,last.p.price,last.p.lifters,last.r.w,last.p.qty]"),
                         ["pre", 4100, 4, 27.5, 80999])
        self.page.locator('[data-preset="2"]').click()
        self.assertEqual(self.page.evaluate("[last.p.mat,last.p.price,last.p.wOverride]"), ["PP", 2100, 0])
        self.choose("mat", "ABS")
        self.assertEqual(self.page.evaluate("last.p.price"), 2900)
        self.page.locator('[name=lifters]').select_option("1")
        self.assertIn("경사핀 2개", self.text("#schedList"))
        self.page.locator("#openBtn").click()
        self.assertTrue(self.page.locator("#sec.open .mv").is_visible())
        self.page.locator("[data-view=plate]").click()
        self.assertTrue(self.page.locator("#plate").is_visible())
        self.assertFalse(self.page.locator("#sec").is_visible())
        self.page.locator("#resetBtn").click()
        self.assertTrue(self.page.locator("#sec:not(.open)").is_visible())
        self.assertFalse(self.page.locator("#plate").is_visible())
        self.assertEqual(self.page.evaluate("[last.p.type,last.p.lifters,last.p.qty]"), ["std", 0, 20000])

    def test_design_and_press_constraints(self):
        self.choose("cav", 4)
        self.page.locator("[name=runner]").select_option("hot")
        self.assertIn("핫러너", self.text("#cmpLimit"))
        self.choose("type", "qdm")
        self.choose("mat", "PA66GF")
        self.choose("slides", 3)
        self.choose("finish", "gloss")
        self.fill("t", 5)
        self.fill("L", 1200)
        self.fill("W", 1200)
        for message in ["슬라이드", "핫러너", "고광택", "1,300톤", "유리섬유", "살두께"]:
            self.assertIn(message, self.text("#warnBox"))
        self.assertIn("용량 범위", self.text("#typeRec"))
        self.fill("L", 5)
        self.fill("W", 5)
        self.fill("H", 1)
        self.assertIn("빈 내부", self.text("#warnBox"))
        self.assertTrue(self.page.evaluate("""[...document.querySelectorAll('svg rect')].every(
            rect => rect.width.baseVal.value >= 0 && rect.height.baseVal.value >= 0)"""))

    def test_copy_and_print(self):
        self.choose("slides", 0)
        self.choose("type", "qdm")
        self.fill("qty", 97001)
        self.page.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=self.url)
        self.page.locator("#copyBtn").click()
        self.page.wait_for_function("document.getElementById('copyBtn').textContent === '복사했습니다'")
        summary = self.page.evaluate("navigator.clipboard.readText()")
        for part in ["54,152,415원", "50,001회", "교체 1회", "부가세 별도", "금형 수명"]:
            self.assertIn(part, summary)
        self.page.evaluate("Object.defineProperty(navigator, 'clipboard', {value:undefined})")
        self.page.locator("#copyBtn").click()
        self.assertEqual(self.page.locator("#copyText").input_value(), summary)
        self.assertTrue(self.page.locator("#manualCopy").is_visible())
        pdf = self.page.pdf(format="A4")
        self.assertTrue(pdf.startswith(b"%PDF"))
        self.assertFalse(self.page.locator(".box").evaluate("el=>el.open"))

    def test_viewports_and_large_orders(self):
        self.fill("qty", 100000000)
        self.assertLess(self.page.locator("#cmp path").last.get_attribute("d").count("L"), 520)
        self.assertNotIn("NaN", self.text("#result"))
        self.page.locator(".box summary").click()
        for width in [320, 360, 390, 768, 915, 1280]:
            self.page.set_viewport_size({"width": width, "height": 850})
            self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width)

    def test_default_budget_and_migration(self):
        self.page.reload()
        self.assertFalse(self.page.locator(".adv").evaluate("el=>el.open"))
        self.choose("slides", 0)
        self.choose("cav", 1)
        for dims, price in [((200,150,50),15000000), ((400,300,60),40000000)]:
            for key, value in zip("LWH", dims):
                self.fill(key,value)
            self.assertEqual(self.page.evaluate("last.r.mold"),price)
            self.assertIn("예비비 포함",self.text("#moldSub"))
        self.page.evaluate("""localStorage.setItem(STORE, JSON.stringify({
            budgetMode:'cost', cav:'1', slides:'0', L:'200', W:'150', H:'50', qty:'12345'
        }))""")
        self.page.reload()
        self.assertEqual(self.page.evaluate("[last.p.qty,last.r.mold]"),[12345,15000000])
        self.page.locator(".adv summary").click()
        self.page.locator("[name=budgetMode]").select_option("cost")
        self.page.reload()
        self.assertEqual(self.page.evaluate("last.r.mold"),11970000)
        self.page.locator("#resetBtn").click()
        self.assertEqual(self.page.locator("[name=budgetMode]").input_value(),"reserve")

    def test_size_budget(self):
        self.choose("slides", 0)
        self.choose("cav", 1)
        mode = self.page.locator("[name=budgetMode]")
        for dims, price, extra in [((80,60,20),624,0), ((200,150,50),1197,303), ((400,300,60),2747,1253)]:
            mode.select_option("cost")
            for key, value in zip("LWH", dims):
                self.fill(key,value)
            before = self.page.evaluate("last.r")
            self.assertEqual(before["mold"], price*10000)
            self.assertEqual(self.page.locator("#budgetNotice").is_visible(), bool(extra))
            mode.select_option("reserve")
            after = self.page.evaluate("last.r")
            self.assertEqual(after["total"]-before["total"], extra*10000)
            self.assertEqual(after["unit"], before["unit"])
            self.assertEqual(after["mold"], (price+extra)*10000)
        self.fill("qty",485001)
        self.assertEqual(self.page.evaluate("last.r.tooling"),80000000)
        self.assertIn("예비비",self.text("#compareTitle"))
        self.assertIn("예비비 12,530,000원", self.page.evaluate("quoteText(last.p,last.r)"))
        self.page.emulate_media(media="print")
        self.page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
        self.assertFalse(self.page.locator("#actualCheck").is_visible())
        self.assertIn("예비비",self.text("#conditions"))
        self.page.emulate_media(media="screen")
        self.page.evaluate("window.dispatchEvent(new Event('afterprint'))")
        self.choose("cav",2)
        self.assertEqual(self.page.evaluate("last.r.reserve"),0)

    def test_actual_quote(self):
        self.choose("slides",0)
        self.choose("cav",1)
        for key, value in zip("LWH",(200,150,50)):
            self.fill(key,value)
        self.page.locator("#actualCheck summary").click()
        actual = self.page.locator("#actualPrice")
        for amount, msg in [(0,"정수"),(11970000,"같습니다"),(10000000,"높습니다"),(15000000,"20.2%")]:
            actual.fill(str(amount))
            self.assertIn(msg,self.text("#actualDelta"))
        self.page.locator("[name=budgetMode]").select_option("cost")
        self.assertIn("20.2%",self.text("#actualDelta"))
        self.assertNotIn("actualPrice",self.page.evaluate("JSON.stringify(localStorage)"))
        self.fill("H",51)
        self.assertEqual(actual.input_value(),"")

    def test_size_limits(self):
        self.assertEqual(self.page.evaluate("""() => [[100,150],[101,100],[101,150],[299,350],
            [300,350],[300,450],[400,550,true]].map(([L,ton,over]) =>
            moldReference({L,W:50,H:20,cav:1},{ton,over})?.eligible ?? false)"""),
            [False,False,True,True,False,True,False])
