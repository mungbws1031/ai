"""게임 시간 규칙 엔진 — 입출력 없음, 상태는 JSON으로 저장 가능한 dict.

모든 시각은 집 PC의 현지 시각(naive datetime)이다.
"""
import secrets
from datetime import datetime, timedelta

HALF_HOUR = 1800


def new_child(name):
    return {
        "id": secrets.token_hex(4),
        "name": name,
        "weekday_min": 60,
        "weekend_min": 120,
        "bed_start": "22:00",
        "bed_end": "07:00",
        "devices": [],
        "today": None,
    }


def _fresh_today(now):
    return {
        "date": now.date().isoformat(),
        "used_sec": 0,
        "extra_sec": 0,
        "mode": "open",
        "homework_until": None,
        "override": False,
        "weekend_today": False,
    }


def roll_day(child, now):
    """날짜가 바뀌었으면(또는 처음이면) 오늘 기록을 새로 만든다 — 자정 리셋."""
    today = child.get("today")
    if not today or today.get("date") != now.date().isoformat():
        child["today"] = _fresh_today(now)


def quota_sec(child):
    today = child["today"]
    day = datetime.fromisoformat(today["date"])
    weekend = day.weekday() >= 5 or today["weekend_today"]
    return (child["weekend_min"] if weekend else child["weekday_min"]) * 60


def remaining_sec(child):
    t = child["today"]
    return max(0, quota_sec(child) + t["extra_sec"] - t["used_sec"])


def _minutes(hhmm):
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def in_bedtime(child, now):
    start, end = _minutes(child["bed_start"]), _minutes(child["bed_end"])
    cur = now.hour * 60 + now.minute
    if start == end:
        return False
    if start < end:
        return start <= cur < end
    return cur >= start or cur < end  # 자정을 넘는 구간


def status(child, now):
    roll_day(child, now)
    t = child["today"]
    if in_bedtime(child, now) and not t["override"]:
        return "bedtime"
    return t["mode"]


def tick(child, now, dt_sec):
    """시계 스레드가 dt_sec마다 부른다. now는 이번 구간의 끝 시각."""
    roll_day(child, now)
    t = child["today"]
    if t["mode"] == "game":
        start = now - timedelta(seconds=dt_sec)
        if t["override"] or not in_bedtime(child, start):
            t["used_sec"] += dt_sec
        if remaining_sec(child) == 0:
            t["mode"] = "blocked"
            t["override"] = False  # 예외로 준 시간이 끝나면 취침 규칙이 다시 적용
        elif in_bedtime(child, now) and not t["override"]:
            t["mode"] = "open"  # 취침 시간엔 카운트를 멈춘다 (차단은 status가 처리)
    if t["mode"] == "homework" and t["homework_until"]:
        if now >= datetime.fromisoformat(t["homework_until"]):
            t["mode"] = "blocked"
            t["homework_until"] = None
            t["override"] = False


# ---- 부모 버튼 ----

def start_game(child, now):
    roll_day(child, now)
    if remaining_sec(child) <= 0:
        raise ValueError("오늘 게임 시간을 다 썼어요. +30분을 눌러 주세요.")
    if in_bedtime(child, now) and not child["today"]["override"]:
        raise ValueError("취침 시간이에요. +30분으로 예외를 줄 수 있어요.")
    child["today"]["mode"] = "game"


def stop_now(child, now):
    roll_day(child, now)
    child["today"]["mode"] = "blocked"
    child["today"]["homework_until"] = None
    child["today"]["override"] = False


def reopen(child, now):
    roll_day(child, now)
    child["today"]["mode"] = "open"
    child["today"]["homework_until"] = None
    child["today"]["override"] = False


def add_30(child, now):
    roll_day(child, now)
    t = child["today"]
    if in_bedtime(child, now):
        t["override"] = True  # 취침 중 예외 — 이 30분이 끝나거나 끄기/다시 열기를 누르면 풀림
    t["extra_sec"] += HALF_HOUR
    t["mode"] = "game"
    t["homework_until"] = None


def homework_30(child, now):
    roll_day(child, now)
    t = child["today"]
    t["mode"] = "homework"
    t["homework_until"] = (now + timedelta(seconds=HALF_HOUR)).isoformat()
    if in_bedtime(child, now):
        t["override"] = True


def set_weekend_today(child, now, on):
    roll_day(child, now)
    child["today"]["weekend_today"] = bool(on)


def desired_blocks(state, now):
    """mac → 지금 막아야 하면 True."""
    out = {}
    for child in state["children"]:
        st = status(child, now)
        for dev in child["devices"]:
            if st in ("bedtime", "blocked"):
                out[dev["mac"]] = True
            elif dev.get("game_only"):
                out[dev["mac"]] = st != "game"
            else:
                out[dev["mac"]] = False
    return out
