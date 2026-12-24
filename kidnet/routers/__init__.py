"""공유기 어댑터. 공통: block(mac), unblock(mac), test() -> str. 실패는 RouterError."""


class RouterError(Exception):
    pass


def get_router(cfg):
    kind = (cfg or {}).get("type", "demo")
    if kind == "demo":
        from .demo import DemoRouter
        return DemoRouter()
    if kind == "openwrt":
        from .openwrt import OpenWrtRouter
        return OpenWrtRouter(cfg.get("host", "192.168.1.1"), cfg.get("user", "root"), cfg.get("password", ""))
    raise ValueError("알 수 없는 공유기 종류: %s" % kind)
