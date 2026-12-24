"""데모 공유기 — 실제로는 아무것도 막지 않고 기록만 남긴다."""


class DemoRouter:
    def __init__(self):
        self.log = []

    def block(self, mac):
        self.log.append(("block", mac))

    def unblock(self, mac):
        self.log.append(("unblock", mac))

    def test(self):
        return "데모 모드예요. 실제 인터넷은 막지 않아요."
