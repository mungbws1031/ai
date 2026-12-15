"""Run with python trip-planner/tests/test_quick.py (Playwright + Chromium)."""
from datetime import datetime, timezone
from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright


class QuickTrips(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[1]
        cls.url = "https://trip.test/"
        cls.files = {cls.url + path.name: path for path in cls.root.glob("*") if path.is_file()}
        cls.files[cls.url] = cls.root / "index.html"
        api = sync_playwright().start()
        cls.addClassCleanup(api.stop)
        cls.browser = api.chromium.launch()
        cls.addClassCleanup(cls.browser.close)

    def mobile(self, width=390, theme="light"):
        page = self.browser.new_page(
            viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
            locale="ko-KR", color_scheme=theme, timezone_id="Asia/Seoul", service_workers="block",
        )
        self.addCleanup(page.close)
        # Only serve the checked-out static files. No external requests or booking actions.
        def serve(route):
            path = self.files.get(route.request.url)
            if path:
                route.fulfill(path=path)
            else:
                route.abort()
        page.route("**/*", serve)
        # Friday in Korea. 'This weekend' is tomorrow and exercises short lead warnings.
        page.clock.set_fixed_time(datetime(2026, 12, 18, 3, tzinfo=timezone.utc))
        page.set_default_timeout(4000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        self.addCleanup(self.assertEqual, errors, [])
        page.goto(self.url)
        page.locator('[data-act="intro-start"][data-to="new"]').click()
        page.locator(".home-btn").click()
        page.locator(".hh-quick").wait_for()
        return page

    def check_width(self, page):
        self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))

    def test_overseas(self):
        page = self.mobile()
        self.assertEqual(page.locator('[data-act="go-quick"]').count(), 1)
        page.locator(".hh-lead + .hh-quick").click()
        page.locator(".qk[open]").wait_for()
        self.assertEqual(page.locator(".q-row").count(), 8)
        self.assertIn("여권", page.locator(".qk").inner_text())
        for lead, tight in [("wk", 8), ("14", 0), ("7", 0), ("3", 2)]:
            page.locator(f'[data-act="q-lead"][data-v="{lead}"]').click()
            self.assertEqual(page.locator(".q-row.tight").count(), tight)
        page.locator('.q-row[data-id="jp-fukuoka"]').click()
        self.assertEqual(page.locator("#w-start").input_value(), "2026-12-21")
        self.assertEqual(page.locator("#w-nights").inner_text(), "2박 3일")
        self.create_trip(page)
        tasks = page.locator(".q-mode").inner_text()
        self.assertIn("항공권", tasks)
        self.assertIn("지금 바로", tasks)
        self.assertNotIn("지났어요", tasks)

    def test_mobile_scope_switch(self):
        for width in (320, 390):
            for theme in ("light", "dark"):
                with self.subTest(width=width, theme=theme):
                    page = self.mobile(width, theme)
                    page.locator(".hh-quick").click()
                    page.locator('.q-lead [data-v="wk"]').click()
                    page.locator('.scope-tabs [data-v="kr"]').click()
                    page.locator(".scope-tabs + .qk[open] + h2").wait_for()
                    self.assertEqual(page.locator(".q-row.tight").count(), 2)
                    self.assertEqual(page.locator(".q-row").count(), 4)
                    self.assertNotRegex(page.locator(".qk").inner_text(), "항공권|여권|비자|undefined")
                    prices = page.locator(".q-row .rk-price").all_inner_texts()
                    page.locator('.q-transport [data-v="car"]').click()
                    self.assertNotEqual(prices, page.locator(".q-row .rk-price").all_inner_texts())
                    self.check_width(page)
                    page.locator(".q-row").first.click()
                    self.assertEqual(page.locator("#w-start").input_value(), "2026-12-19")
                    self.check_width(page)
                    page.locator('[data-act="w-back"]').click()
                    page.locator('.qk[open] .q-transport [data-v="car"][aria-pressed="true"]').wait_for()
                    page.locator('.q-lead [data-v="0"]').click()
                    self.assertEqual(page.locator(".q-row").first.get_attribute("data-id"), "kr-gyeongju")
                    page.locator('.scope-tabs [data-v="intl"]').click()
                    self.assertEqual(page.locator(".q-row").count(), 8)
                    self.assertEqual(page.locator(".q-transport").count(), 0)
                    self.assertEqual(page.locator('.q-lead [aria-pressed="true"]').get_attribute("data-v"), "7")
                    self.assertIn("항공권", page.locator(".qk").inner_text())
                    self.check_width(page)
                    page.close()

    def create_trip(self, page):
        page.locator('[data-act="w-next"]').click()
        for member in ("adult-f", "adult-m", "child-f"):
            page.locator(f'[data-act="qc"][data-k="{member}"][data-d="1"]').click()
        page.locator('[data-act="qc-apply"]').click()
        page.locator('[data-act="w-next"]').click()
        page.locator('[data-act="w-create"]').click()
        page.locator(".trip-body").wait_for()

    def test_leave_today(self):
        page = self.mobile(320, "dark")
        page.locator('[data-act="go-scope"][data-v="kr"]').click()
        page.locator(".qk summary").click()
        page.locator('.q-lead [data-v="0"]').click()
        page.locator('.q-transport [data-v="car"]').click()
        page.locator(".q-row").first.click()
        self.assertEqual(page.locator("#w-start").input_value(), "2026-12-18")
        self.create_trip(page)
        self.assertIn("오늘 출발", page.locator(".q-mode").inner_text())
        self.assertNotIn("내일까지", page.locator(".q-mode").inner_text())

    def test_domestic_itineraries(self):
        for mode in ("air", "car"):  # 'air' means standard transport (KTX on these routes).
            page = self.mobile(360, "dark")
            for city in ("gangneung", "gyeongju", "busan", "yeosu"):
                with self.subTest(mode=mode, city=city):
                    page.locator('[data-act="go-scope"][data-v="kr"]').click()
                    page.locator(".qk summary").click()
                    page.locator('.q-lead [data-v="3"]').click()
                    page.locator(f'.q-transport [data-v="{mode}"]').click()
                    row = page.locator(f'.q-row[data-id="kr-{city}"]')
                    name = row.locator("strong").inner_text().split(" · ")[0]
                    row.click()
                    self.assertEqual(page.locator("#w-nights").inner_text(), "1박 2일")
                    self.assertEqual(page.locator(".mode3 [aria-pressed=true]").get_attribute("data-v"), mode)
                    self.create_trip(page)
                    self.assertEqual(page.locator("h1").inner_text(), name)
                    trip = page.evaluate("JSON.parse(localStorage['chaenggyeo-trip-v1']).trips.at(-1)")
                    self.assertEqual((trip["courseId"], trip["from"], trip["mode"]), ("kr-" + city, "서울", mode))
                    tasks = page.locator(".trip-body").inner_text()
                    self.assertIn("지금 바로", tasks)
                    self.assertNotRegex(tasks, "여권|항공권|eSIM|환전|지났어요")
                    self.assertEqual("KTX 승차권" in tasks, mode != "car")
                    self.assertEqual("차 점검하기" in tasks, mode == "car")
                    page.locator('.tabs a[href$="/plan"]').click()
                    page.locator(".days").wait_for()
                    self.assertEqual(page.locator(".days .day").count(), 2)
                    self.assertEqual("KTX" in page.locator(".days").inner_text(), mode != "car")
                    page.locator('.tabs a[href$="/pack"]').click()
                    page.locator(".door").wait_for()
                    pack = page.locator(".trip-body").inner_text()
                    self.assertNotRegex(pack, "여권|기내|항공")
                    self.assertEqual("하이패스" in pack, mode == "car")
                    page.reload()
                    self.assertEqual(page.locator("h1").inner_text(), name)
                    page.locator(".home-btn").click()
                    page.locator('[data-act="go-scope"]').first.wait_for()
            page.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
