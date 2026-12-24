"""게임 시간 지킴이 — 집 PC에서 24시간 켜 두는 서버.

실행:  python server.py            (기본 포트 8080)
       python server.py --port 9000
표준 라이브러리만 사용한다.
"""
import argparse
import hashlib
import hmac
import json
import os
import re
import secrets
import socket
import threading
import time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import core
import storage
from routers import RouterError, get_router

HERE = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(HERE, "web")
DEFAULT_STATE = os.path.join(HERE, "data", "state.json")

MAC_RE = re.compile(r"^([0-9A-F]{2}:){5}[0-9A-F]{2}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
PIN_RE = re.compile(r"^\d{4,8}$")

ACTIONS = {
    "start_game": core.start_game,
    "stop_now": core.stop_now,
    "reopen": core.reopen,
    "add_30": core.add_30,
    "homework_30": core.homework_30,
    "weekend_on": lambda c, now: core.set_weekend_today(c, now, True),
    "weekend_off": lambda c, now: core.set_weekend_today(c, now, False),
}


class Unauthorized(Exception):
    pass


class Forbidden(Exception):
    pass


class TooMany(Exception):
    pass


MAX_PIN_FAILS = 5
LOCKOUT_SEC = 60


def _hash_pin(salt, pin):
    return hashlib.sha256((salt + pin).encode()).hexdigest()


def clean_child_settings(body):
    """PUT /api/children/{id} 본문 검증. 잘못되면 ValueError."""
    name = str(body.get("name", "")).strip()
    if not name or len(name) > 20:
        raise ValueError("이름은 1~20자로 적어 주세요.")
    out = {"name": name}
    for key in ("weekday_min", "weekend_min"):
        v = body.get(key)
        if not isinstance(v, int) or isinstance(v, bool) or not 0 <= v <= 600:
            raise ValueError("게임 시간은 0~600분 사이 숫자로 적어 주세요.")
        out[key] = v
    for key in ("bed_start", "bed_end"):
        v = str(body.get(key, ""))
        if not TIME_RE.match(v):
            raise ValueError("취침 시각은 22:00 같은 형식으로 적어 주세요.")
        out[key] = v
    devices, seen = [], set()
    for d in body.get("devices") or []:
        mac = str(d.get("mac", "")).strip().upper().replace("-", ":")
        if not MAC_RE.match(mac):
            raise ValueError("기기 주소(MAC) 형식이 틀렸어요: %s" % d.get("mac"))
        if mac in seen:
            raise ValueError("같은 기기 주소가 두 번 있어요: %s" % mac)
        seen.add(mac)
        devices.append({"mac": mac, "name": str(d.get("name", "")).strip()[:20] or "기기",
                        "game_only": bool(d.get("game_only"))})
    out["devices"] = devices
    return out


class App:
    def __init__(self, state_path=DEFAULT_STATE, clock=datetime.now, router=None):
        self.path = state_path
        self.clock = clock
        self.lock = threading.RLock()      # 상태(state) 보호 — 공유기 통신 중엔 잡지 않는다
        self.io_lock = threading.Lock()    # 공유기 명령을 한 번에 하나씩
        self.state = storage.load_state(state_path)
        self.router = router or get_router(self.state["router"])
        self.router_error = None
        self.retry_backoff = 15            # 공유기 실패 후 자동 재시도까지 기다릴 초
        self._retry_at = 0.0
        self._fails = {}                   # ip -> (실패 횟수, 잠금 해제 시각)
        self._since_save = 0
        self.sync(force=True)
        with self.lock:
            self.save()

    # ---- 저장 / 공유기 반영 ----
    def save(self):
        storage.save_state(self.path, self.state)
        self._since_save = 0

    def _plan(self, now):
        """락 안에서: 공유기에 보낼 명령 목록 [(mac, 막기?)]."""
        desired = core.desired_blocks(self.state, now)
        applied = self.state["applied"]
        for mac in [m for m in applied if m not in desired]:
            desired[mac] = False  # 지워진 기기는 풀어 준다
        known = self._known_macs()
        for mac in [m for m in applied if m not in known and not applied[m]]:
            applied.pop(mac)
        return [(mac, want) for mac, want in desired.items() if applied.get(mac, False) != want]

    def sync(self, force=False):
        """공유기를 화면 상태에 맞춘다. 통신은 상태 락 밖에서 한다(느린 공유기가 화면을 멈추지 않게)."""
        with self.io_lock:
            with self.lock:
                if not force and time.monotonic() < self._retry_at:
                    return
                router = self.router
                plan = self._plan(self.clock())
            done, error = [], None
            for mac, want in plan:
                try:
                    (router.block if want else router.unblock)(mac)
                    done.append((mac, want))
                except RouterError as e:
                    error = str(e)
                    break  # 연결이 안 되면 나머지도 안 될 테니 다음 시도로
                except Exception as e:  # 어댑터 버그도 화면에 보이게
                    error = "공유기 명령 실패: %s" % e
                    break
            with self.lock:
                if router is not self.router:
                    return  # 그 사이 공유기 설정이 바뀜
                applied, known = self.state["applied"], self._known_macs()
                for mac, want in done:
                    if not want and mac not in known:
                        applied.pop(mac, None)
                    else:
                        applied[mac] = want
                self.router_error = error
                self._retry_at = time.monotonic() + self.retry_backoff if error else 0.0
                if done:
                    self.save()

    def reconcile(self, now=None):
        self.sync(force=True)

    def _known_macs(self):
        return {d["mac"] for c in self.state["children"] for d in c["devices"]}

    def step(self, dt=1):
        with self.lock:
            now = self.clock()
            for c in self.state["children"]:
                core.tick(c, now, dt)
            self._since_save += dt
            if self._since_save >= 10:
                self.save()
        self.sync()

    def _changed(self):
        """락 안에서 상태를 바꾼 뒤 부른다: 저장만 하고, 공유기 반영은 락을 푼 뒤 after_change()."""
        self.save()

    def after_change(self):
        self.sync(force=True)  # 부모가 누른 버튼은 바로 반영 시도
        with self.lock:
            return self.snapshot()

    # ---- 화면용 ----
    def snapshot(self):
        now = self.clock()
        kids = []
        for c in self.state["children"]:
            st = core.status(c, now)
            t = c["today"]
            kids.append({
                "id": c["id"], "name": c["name"], "status": st,
                "remaining_sec": core.remaining_sec(c), "quota_sec": core.quota_sec(c),
                "used_sec": t["used_sec"], "extra_sec": t["extra_sec"],
                "homework_until": t["homework_until"], "override": t["override"],
                "weekend_today": t["weekend_today"], "in_bedtime": core.in_bedtime(c, now),
                "weekday_min": c["weekday_min"], "weekend_min": c["weekend_min"],
                "bed_start": c["bed_start"], "bed_end": c["bed_end"],
                "devices": [dict(d, blocked=self.state["applied"].get(d["mac"], False))
                            for d in c["devices"]],
            })
        return {"children": kids,
                "router": {"type": self.state["router"].get("type", "demo"),
                           "host": self.state["router"].get("host", ""),
                           "error": self.router_error},
                "now": now.isoformat(timespec="seconds")}

    # ---- 인증 ----
    def needs_setup(self):
        return not self.state.get("pin_hash")

    def setup(self, pin):
        with self.lock:
            if not self.needs_setup():
                raise Forbidden("이미 PIN이 있어요.")
            if not PIN_RE.match(str(pin)):
                raise ValueError("PIN은 숫자 4~8자리로 정해 주세요.")
            salt = secrets.token_hex(8)
            self.state["pin_salt"], self.state["pin_hash"] = salt, _hash_pin(salt, str(pin))
            self.save()

    def _pin_ok(self, pin):
        return not self.needs_setup() and hmac.compare_digest(
            _hash_pin(self.state["pin_salt"], str(pin)), self.state["pin_hash"])

    def login(self, pin, ip="?"):
        with self.lock:
            n, until = self._fails.get(ip, (0, 0.0))
            if time.monotonic() < until:
                raise TooMany("PIN을 여러 번 틀렸어요. 1분 뒤에 다시 해 주세요.")
            if not self._pin_ok(pin):
                n += 1
                self._fails[ip] = (0, time.monotonic() + LOCKOUT_SEC) if n >= MAX_PIN_FAILS else (n, 0.0)
                raise Unauthorized("PIN이 맞지 않아요.")
            self._fails.pop(ip, None)
            token = secrets.token_urlsafe(24)
            self.state["tokens"] = (self.state["tokens"] + [token])[-20:]
            self.save()
            return token

    def change_pin(self, old, new, ip="?"):
        with self.lock:
            if not self._pin_ok(old):
                raise Unauthorized("지금 PIN이 맞지 않아요.")
            if not PIN_RE.match(str(new)):
                raise ValueError("새 PIN은 숫자 4~8자리로 정해 주세요.")
            salt = secrets.token_hex(8)
            self.state["pin_salt"], self.state["pin_hash"] = salt, _hash_pin(salt, str(new))
            token = secrets.token_urlsafe(24)
            self.state["tokens"] = [token]  # 다른 폰은 모두 다시 로그인
            self.save()
            return token

    def check(self, token):
        if not token or not any(hmac.compare_digest(token, t) for t in self.state["tokens"]):
            raise Unauthorized("다시 로그인해 주세요.")

    # ---- 조작 ----
    def _child(self, cid):
        for c in self.state["children"]:
            if c["id"] == cid:
                return c
        raise KeyError(cid)

    def action(self, cid, name):
        with self.lock:
            if name not in ACTIONS:
                raise ValueError("알 수 없는 버튼이에요.")
            ACTIONS[name](self._child(cid), self.clock())
            self._changed()
        return self.after_change()

    def add_child(self, name):
        with self.lock:
            name = str(name or "").strip()
            if not name or len(name) > 20:
                raise ValueError("이름은 1~20자로 적어 주세요.")
            c = core.new_child(name)
            core.roll_day(c, self.clock())
            self.state["children"].append(c)
            self._changed()
        return self.after_change()

    def update_child(self, cid, body):
        with self.lock:
            clean = clean_child_settings(body)
            c = self._child(cid)
            others = {d["mac"] for o in self.state["children"] if o is not c for d in o["devices"]}
            dup = others & {d["mac"] for d in clean["devices"]}
            if dup:
                raise ValueError("다른 아이에게 이미 등록된 기기예요: %s" % ", ".join(sorted(dup)))
            c.update(clean)
            self._changed()
        return self.after_change()

    def delete_child(self, cid):
        with self.lock:
            c = self._child(cid)
            self.state["children"].remove(c)
            self._changed()
        return self.after_change()

    def set_router(self, body):
        with self.lock:
            kind = body.get("type")
            if kind == "demo":
                cfg = {"type": "demo"}
            elif kind == "openwrt":
                host = str(body.get("host", "")).strip()
                if not host:
                    raise ValueError("공유기 주소를 적어 주세요.")
                old = self.state["router"]
                cfg = {"type": "openwrt", "host": host, "user": str(body.get("user") or "root"),
                       "password": body.get("password") or old.get("password", "")}
            else:
                raise ValueError("지원하지 않는 공유기 종류예요.")
            new_router = get_router(cfg)
        with self.io_lock:
            # 옛 공유기에 걸어 둔 차단을 먼저 풀어 준다(실패해도 진행) — 남은 '유령 차단' 방지
            with self.lock:
                old_router = self.router
                blocked = [m for m, v in self.state["applied"].items() if v]
            for mac in blocked:
                try:
                    old_router.unblock(mac)
                except Exception:
                    pass
            with self.lock:
                self.state["router"] = cfg
                self.router = new_router
                self.state["applied"] = {}  # 새 공유기에는 처음부터 다시 반영
                self._retry_at = 0.0
                self._changed()
        return self.after_change()

    def test_router(self):
        with self.lock:
            try:
                return {"ok": True, "message": self.router.test()}
            except RouterError as e:
                return {"ok": False, "message": str(e)}


def make_handler(app):
    class Handler(BaseHTTPRequestHandler):
        server_version = "kidnet/1"

        def log_message(self, fmt, *args):  # 조용히
            pass

        def _send(self, code, obj):
            body = json.dumps(obj, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _body(self):
            n = int(self.headers.get("Content-Length") or 0)
            if n > 100_000:
                raise ValueError("요청이 너무 커요.")
            raw = self.rfile.read(n) if n else b"{}"
            try:
                data = json.loads(raw.decode() or "{}")
            except ValueError:
                raise ValueError("요청 형식이 잘못됐어요.")
            if not isinstance(data, dict):
                raise ValueError("요청 형식이 잘못됐어요.")
            return data

        def _static(self, path):
            name = "index.html" if path in ("/", "/index.html") else path[len("/web/"):] if path.startswith("/web/") else None
            files = set(os.listdir(WEB_DIR)) if os.path.isdir(WEB_DIR) else set()
            if name not in files:
                self._send(404, {"error": "없는 페이지예요."})
                return
            types = {".html": "text/html; charset=utf-8", ".svg": "image/svg+xml",
                     ".webmanifest": "application/manifest+json", ".png": "image/png"}
            with open(os.path.join(WEB_DIR, name), "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", types.get(os.path.splitext(name)[1], "application/octet-stream"))
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _route(self, method):
            path = self.path.split("?", 1)[0]
            try:
                if not path.startswith("/api/"):
                    if method == "GET":
                        return self._static(path)
                    return self._send(404, {"error": "없는 주소예요."})
                if path == "/api/status" and method == "GET":
                    return self._send(200, {"needs_setup": app.needs_setup()})
                if path == "/api/setup" and method == "POST":
                    app.setup(self._body().get("pin", ""))
                    return self._send(200, {"ok": True})
                if path == "/api/login" and method == "POST":
                    return self._send(200, {"token": app.login(self._body().get("pin", ""), self.client_address[0])})
                app.check(self.headers.get("X-Kidnet-Token"))
                parts = path.strip("/").split("/")  # api, children, id, action
                if path == "/api/pin" and method == "POST":
                    b = self._body()
                    return self._send(200, {"token": app.change_pin(b.get("old_pin", ""), b.get("new_pin", ""))})
                if path == "/api/state" and method == "GET":
                    with app.lock:
                        return self._send(200, app.snapshot())
                if path == "/api/children" and method == "POST":
                    return self._send(200, app.add_child(self._body().get("name")))
                if len(parts) == 4 and parts[1] == "children" and parts[3] == "action" and method == "POST":
                    return self._send(200, app.action(parts[2], self._body().get("action")))
                if len(parts) == 3 and parts[1] == "children" and method == "PUT":
                    return self._send(200, app.update_child(parts[2], self._body()))
                if len(parts) == 3 and parts[1] == "children" and method == "DELETE":
                    return self._send(200, app.delete_child(parts[2]))
                if path == "/api/router" and method == "PUT":
                    return self._send(200, app.set_router(self._body()))
                if path == "/api/router/test" and method == "POST":
                    return self._send(200, app.test_router())
                return self._send(404, {"error": "없는 주소예요."})
            except Unauthorized as e:
                return self._send(401, {"error": str(e)})
            except Forbidden as e:
                return self._send(403, {"error": str(e)})
            except TooMany as e:
                return self._send(429, {"error": str(e)})
            except KeyError:
                return self._send(404, {"error": "아이를 찾지 못했어요."})
            except ValueError as e:
                return self._send(400, {"error": str(e)})

        def do_GET(self):
            self._route("GET")

        def do_POST(self):
            self._route("POST")

        def do_PUT(self):
            self._route("PUT")

        def do_DELETE(self):
            self._route("DELETE")

    return Handler


def make_server(app, host="0.0.0.0", port=8080):
    return ThreadingHTTPServer((host, port), make_handler(app))


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def run_clock(app, stop):
    last = time.monotonic()
    while not stop.wait(1):
        cur = time.monotonic()
        dt = max(1, round(cur - last))
        last = cur
        try:
            app.step(min(dt, 60))
        except Exception as e:  # 시계가 멈추면 안 된다
            print("시계 오류:", e)


def main():
    ap = argparse.ArgumentParser(description="게임 시간 지킴이 서버")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--data", default=DEFAULT_STATE)
    args = ap.parse_args()
    app = App(args.data)
    httpd = make_server(app, "0.0.0.0", args.port)
    stop = threading.Event()
    threading.Thread(target=run_clock, args=(app, stop), daemon=True).start()
    print("게임 시간 지킴이가 켜졌어요.")
    print("엄마·아빠 폰에서 http://%s:%d 으로 접속하세요. (이 창은 닫지 마세요)" % (lan_ip(), args.port))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        with app.lock:
            app.save()


if __name__ == "__main__":
    main()
