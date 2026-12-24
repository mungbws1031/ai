import json, os, tempfile, unittest
import storage
from routers import get_router, RouterError
from routers.demo import DemoRouter


class StorageRouterTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "state.json")

    def test_save_load_roundtrip(self):
        s = storage.load_state(self.path)
        self.assertEqual(s["router"], {"type": "demo"})
        s["children"].append({"name": "민준"})
        storage.save_state(self.path, s)
        self.assertEqual(storage.load_state(self.path)["children"][0]["name"], "민준")

    def test_save_is_atomic(self):
        storage.save_state(self.path, storage.load_state(self.path))
        self.assertEqual(os.listdir(self.dir), ["state.json"])
        with open(self.path, encoding="utf-8") as f:
            json.load(f)

    def test_demo_router_logs(self):
        r = get_router({"type": "demo"})
        self.assertIsInstance(r, DemoRouter)
        r.block("AA:AA:AA:AA:AA:01")
        self.assertEqual(r.log[-1], ("block", "AA:AA:AA:AA:AA:01"))

    def test_unknown_router_type_raises(self):
        with self.assertRaises(ValueError):
            get_router({"type": "nope"})

    def test_router_error_is_exception(self):
        self.assertTrue(issubclass(RouterError, Exception))


if __name__ == "__main__":
    unittest.main()


# ---------------- Task 3: 서버 ----------------
import threading
import urllib.request
import urllib.error
from datetime import datetime

import server
import core as core_mod
from routers import RouterError as RErr

TAB = "AA:AA:AA:AA:AA:01"


class FlakyRouter:
    def __init__(self):
        self.fail = False
        self.log = []

    def block(self, mac):
        if self.fail:
            raise RErr("공유기 응답 없음")
        self.log.append(("block", mac))

    def unblock(self, mac):
        if self.fail:
            raise RErr("공유기 응답 없음")
        self.log.append(("unblock", mac))

    def test(self):
        return "ok"


class Clock:
    def __init__(self, t):
        self.t = t

    def __call__(self):
        return self.t


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "state.json")
        self.clock = Clock(datetime(2026, 12, 7, 10, 0))
        self.router = FlakyRouter()
        self.app = server.App(self.path, clock=self.clock, router=self.router)
        self.httpd = server.make_server(self.app, "127.0.0.1", 0)
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.token = None

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()

    def req(self, method, path, body=None, token="auto"):
        tok = self.token if token == "auto" else token
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request("http://127.0.0.1:%d%s" % (self.port, path), data=data, method=method)
        r.add_header("Content-Type", "application/json")
        if tok:
            r.add_header("X-Kidnet-Token", tok)
        try:
            with urllib.request.urlopen(r) as resp:
                return resp.status, json.loads(resp.read().decode() or "{}")
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read().decode() or "{}")

    def login(self):
        self.req("POST", "/api/setup", {"pin": "1234"}, token=None)
        _, b = self.req("POST", "/api/login", {"pin": "1234"}, token=None)
        self.token = b["token"]

    def add_kid(self):
        _, s = self.req("POST", "/api/children", {"name": "민준"})
        cid = s["children"][0]["id"]
        code, s = self.req("PUT", "/api/children/" + cid, {
            "name": "민준", "weekday_min": 60, "weekend_min": 120,
            "bed_start": "22:00", "bed_end": "07:00",
            "devices": [{"mac": TAB.lower(), "name": "태블릿", "game_only": False}]})
        self.assertEqual(code, 200)
        return cid

    def test_setup_then_login_flow(self):
        _, s = self.req("GET", "/api/status", token=None)
        self.assertTrue(s["needs_setup"])
        self.assertEqual(self.req("POST", "/api/setup", {"pin": "1234"}, token=None)[0], 200)
        self.assertEqual(self.req("POST", "/api/setup", {"pin": "9999"}, token=None)[0], 403)
        self.assertEqual(self.req("POST", "/api/login", {"pin": "0000"}, token=None)[0], 401)
        code, b = self.req("POST", "/api/login", {"pin": "1234"}, token=None)
        self.assertEqual(code, 200)
        self.assertTrue(b["token"])

    def test_api_requires_token(self):
        self.login()
        self.assertEqual(self.req("GET", "/api/state", token=None)[0], 401)
        self.assertEqual(self.req("GET", "/api/state", token="bad")[0], 401)
        self.assertEqual(self.req("GET", "/api/state")[0], 200)

    def test_action_start_game_and_snapshot(self):
        self.login(); cid = self.add_kid()
        code, s = self.req("POST", "/api/children/%s/action" % cid, {"action": "start_game"})
        self.assertEqual(code, 200)
        kid = s["children"][0]
        self.assertEqual(kid["status"], "game")
        self.assertEqual(kid["remaining_sec"], 3600)
        self.assertEqual(kid["devices"][0]["mac"], TAB)  # 대문자 정규화
        self.app.step(60)
        _, s = self.req("GET", "/api/state")
        self.assertEqual(s["children"][0]["remaining_sec"], 3540)

    def test_unknown_action_400(self):
        self.login(); cid = self.add_kid()
        self.assertEqual(self.req("POST", "/api/children/%s/action" % cid, {"action": "boom"})[0], 400)

    def test_reconcile_on_startup(self):
        self.login(); self.add_kid()
        self.clock.t = datetime(2026, 12, 7, 22, 30)
        r2 = FlakyRouter()
        server.App(self.path, clock=self.clock, router=r2)
        self.assertIn(("block", TAB), r2.log)

    def test_router_failure_flagged_and_retried(self):
        self.login(); cid = self.add_kid()
        self.app.retry_backoff = 0
        self.router.fail = True
        self.req("POST", "/api/children/%s/action" % cid, {"action": "stop_now"})
        _, s = self.req("GET", "/api/state")
        self.assertTrue(s["router"]["error"])
        self.assertNotEqual(self.app.state["applied"].get(TAB), True)
        self.router.fail = False
        self.app.step(1)
        _, s = self.req("GET", "/api/state")
        self.assertIsNone(s["router"]["error"])
        self.assertTrue(self.app.state["applied"][TAB])

    def test_concurrent_actions(self):
        self.login(); cid = self.add_kid()
        ts = [threading.Thread(target=self.req, args=("POST", "/api/children/%s/action" % cid, {"action": "add_30"}))
              for _ in range(10)]
        [t.start() for t in ts]; [t.join() for t in ts]
        self.assertEqual(self.app.state["children"][0]["today"]["extra_sec"], 18000)
        with open(self.path, encoding="utf-8") as f:
            json.load(f)

    def test_invalid_settings_rejected(self):
        self.login(); cid = self.add_kid()
        before = json.dumps(self.app.state["children"])
        base = {"name": "민준", "weekday_min": 60, "weekend_min": 120, "bed_start": "22:00",
                "bed_end": "07:00", "devices": []}
        for bad in ({"devices": [{"mac": "zz", "name": "x", "game_only": False}]},
                    {"weekday_min": -5}, {"bed_start": "25:00"}, {"name": ""}):
            body = dict(base); body.update(bad)
            self.assertEqual(self.req("PUT", "/api/children/" + cid, body)[0], 400, bad)
        self.assertEqual(json.dumps(self.app.state["children"]), before)

    def test_delete_child_unblocks_its_devices(self):
        self.login(); cid = self.add_kid()
        self.req("POST", "/api/children/%s/action" % cid, {"action": "stop_now"})
        self.assertTrue(self.app.state["applied"][TAB])
        self.assertEqual(self.req("DELETE", "/api/children/" + cid)[0], 200)
        self.assertIn(("unblock", TAB), self.router.log)

    # ---- 최종 리뷰 수정 ----
    def test_router_io_does_not_hold_state_lock(self):
        import time
        self.login(); cid = self.add_kid()
        slow = threading.Event()
        def block(mac):
            slow.wait(1.5)
        self.router.block = block
        with self.app.lock:
            core_mod.stop_now(self.app.state["children"][0], self.clock())
        th = threading.Thread(target=self.app.step, args=(1,)); th.start()
        time.sleep(0.2)
        t0 = time.monotonic(); code, _ = self.req("GET", "/api/state")
        took = time.monotonic() - t0
        slow.set(); th.join()
        self.assertEqual(code, 200)
        self.assertLess(took, 0.5)

    def test_failing_router_backs_off(self):
        self.login(); cid = self.add_kid()
        calls = []
        def block(mac):
            calls.append(mac); raise RErr("timeout")
        self.router.block = block
        self.req("POST", "/api/children/%s/action" % cid, {"action": "stop_now"})
        n = len(calls)
        for _ in range(5):
            self.app.step(1)
        self.assertEqual(len(calls), n)

    def test_pin_guess_lockout(self):
        self.req("POST", "/api/setup", {"pin": "1234"}, token=None)
        for _ in range(5):
            self.assertEqual(self.req("POST", "/api/login", {"pin": "0000"}, token=None)[0], 401)
        self.assertEqual(self.req("POST", "/api/login", {"pin": "1234"}, token=None)[0], 429)

    def test_change_pin_revokes_old_tokens(self):
        self.login(); old = self.token
        code, b = self.req("POST", "/api/pin", {"old_pin": "1234", "new_pin": "567890"})
        self.assertEqual(code, 200)
        self.assertEqual(self.req("GET", "/api/state", token=old)[0], 401)
        self.assertEqual(self.req("GET", "/api/state", token=b["token"])[0], 200)
        self.assertEqual(self.req("POST", "/api/login", {"pin": "567890"}, token=None)[0], 200)
        self.assertEqual(self.req("POST", "/api/pin", {"old_pin": "0000", "new_pin": "1111"}, token=b["token"])[0], 401)

    def test_switching_router_unblocks_on_old_router(self):
        self.login(); cid = self.add_kid()
        self.req("POST", "/api/children/%s/action" % cid, {"action": "stop_now"})
        self.assertEqual(self.req("PUT", "/api/router", {"type": "demo"})[0], 200)
        self.assertIn(("unblock", TAB), self.router.log)

    def test_corrupt_state_falls_back_to_backup(self):
        self.login()
        storage.save_state(self.path, self.app.state)
        with open(self.path, "w") as f:
            f.write("")
        self.assertTrue(storage.load_state(self.path)["pin_hash"])

    def test_static_index_served_without_token(self):
        r = urllib.request.urlopen("http://127.0.0.1:%d/" % self.port)
        self.assertEqual(r.status, 200)
