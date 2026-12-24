"""OpenWrt 공유기 어댑터 (LuCI JSON-RPC).

⚠ 실기기 미검증. 공유기에 `luci-mod-rpc` 패키지가 설치돼 있어야 한다.
방화벽 규칙 `kidnet_<mac>` (lan → wan, 해당 MAC, REJECT)을 추가/삭제한다.
"""
import json
import urllib.request

from . import RouterError


class OpenWrtRouter:
    def __init__(self, host, user, password, timeout=5):
        self.base = "http://%s/cgi-bin/luci/rpc" % host
        self.user, self.password, self.timeout = user, password, timeout
        self.token = None

    def _call(self, path, method, params):
        body = json.dumps({"id": 1, "method": method, "params": params}).encode()
        url = self.base + path + ("?auth=" + self.token if self.token else "")
        req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                data = json.loads(r.read().decode())
        except Exception as e:  # 네트워크, JSON 오류 모두
            raise RouterError("공유기에 연결하지 못했어요: %s" % e)
        if data.get("error"):
            raise RouterError("공유기 오류: %s" % data["error"])
        return data.get("result")

    def _login(self):
        self.token = None
        tok = self._call("/auth", "login", [self.user, self.password])
        if not tok:
            raise RouterError("공유기 로그인 실패 (아이디/비밀번호 확인)")
        self.token = tok

    def _uci(self, method, params):
        if not self.token:
            self._login()
        try:
            return self._call("/uci", method, params)
        except RouterError:
            self._login()  # 토큰 만료 시 한 번 재시도
            return self._call("/uci", method, params)

    @staticmethod
    def _section(mac):
        return "kidnet_" + mac.replace(":", "").lower()

    def _apply(self):
        self._uci("commit", ["firewall"])
        self._call("/sys", "exec", ["/etc/init.d/firewall reload"])

    def block(self, mac):
        self._uci("section", ["firewall", "rule", self._section(mac), {
            "name": self._section(mac), "src": "lan", "dest": "wan",
            "src_mac": mac, "target": "REJECT", "proto": "all"}])
        self._apply()

    def unblock(self, mac):
        self._uci("delete", ["firewall", self._section(mac)])
        self._apply()

    def test(self):
        self._login()
        return "OpenWrt 공유기에 로그인했어요."
