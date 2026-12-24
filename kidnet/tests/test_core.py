import unittest
from datetime import datetime, timedelta
import core

MON = datetime(2026, 12, 7, 10, 0)   # 월요일
SAT = datetime(2026, 12, 12, 10, 0)  # 토요일
TAB = "AA:AA:AA:AA:AA:01"
NIN = "AA:AA:AA:AA:AA:02"


def kid():
    c = core.new_child("민준")
    c["devices"] = [{"mac": TAB, "name": "태블릿", "game_only": False},
                    {"mac": NIN, "name": "닌텐도", "game_only": True}]
    return c


def run(c, now, seconds, step=60):
    t = now
    for _ in range(seconds // step):
        t = t + timedelta(seconds=step)
        core.tick(c, t, step)
    return t


def blocks(c, now):
    return core.desired_blocks({"children": [c]}, now)


class CoreTest(unittest.TestCase):
    def test_new_day_full_quota(self):
        c = kid(); core.roll_day(c, MON)
        self.assertEqual(core.remaining_sec(c), 3600)
        d = kid(); core.roll_day(d, SAT)
        self.assertEqual(core.remaining_sec(d), 7200)

    def test_game_counts_down_and_blocks_at_zero(self):
        c = kid(); core.start_game(c, MON)
        t = run(c, MON, 3600)
        self.assertEqual(core.status(c, t), "blocked")
        self.assertTrue(blocks(c, t)[TAB])

    def test_open_mode_does_not_count(self):
        c = kid(); core.roll_day(c, MON)
        t = run(c, MON, 600)
        self.assertEqual(c["today"]["used_sec"], 0)
        b = blocks(c, t)
        self.assertFalse(b[TAB]); self.assertTrue(b[NIN])

    def test_game_only_device_open_while_game(self):
        c = kid(); core.start_game(c, MON)
        self.assertFalse(blocks(c, MON)[NIN])

    def test_stop_now_keeps_remaining(self):
        c = kid(); core.start_game(c, MON)
        t = run(c, MON, 600)
        core.stop_now(c, t)
        self.assertEqual(core.remaining_sec(c), 3000)
        self.assertEqual(core.status(c, t), "blocked")
        core.start_game(c, t)
        self.assertEqual(core.status(c, t), "game")

    def test_reopen(self):
        c = kid(); core.stop_now(c, MON); core.reopen(c, MON)
        self.assertEqual(core.status(c, MON), "open")

    def test_add_30_during_bedtime_overrides(self):
        night = datetime(2026, 12, 7, 22, 30)
        c = kid(); core.roll_day(c, night)
        self.assertEqual(core.status(c, night), "bedtime")
        core.add_30(c, night)
        self.assertEqual(core.status(c, night), "game")
        self.assertFalse(blocks(c, night)[TAB])

    def test_add_30_when_zero_unblocks(self):
        c = kid(); core.start_game(c, MON)
        t = run(c, MON, 3600)
        core.add_30(c, t)
        self.assertEqual(core.remaining_sec(c), 1800)
        self.assertEqual(core.status(c, t), "game")

    def test_homework_does_not_consume_and_expires(self):
        c = kid(); core.start_game(c, MON)
        t = run(c, MON, 3600)
        core.homework_30(c, t)
        self.assertFalse(blocks(c, t)[TAB])
        self.assertTrue(blocks(c, t)[NIN])
        used = c["today"]["used_sec"]
        t2 = run(c, t, 1800)
        self.assertEqual(c["today"]["used_sec"], used)
        self.assertEqual(core.status(c, t2), "blocked")

    def test_bedtime_wraps_midnight(self):
        c = kid()
        d = datetime(2026, 12, 7)
        self.assertTrue(core.in_bedtime(c, d.replace(hour=22)))
        self.assertTrue(core.in_bedtime(c, d.replace(hour=6, minute=59)))
        self.assertFalse(core.in_bedtime(c, d.replace(hour=7)))
        self.assertFalse(core.in_bedtime(c, d.replace(hour=21, minute=59)))

    def test_bedtime_same_day(self):
        c = kid(); c["bed_start"] = "13:00"; c["bed_end"] = "14:00"
        d = datetime(2026, 12, 7)
        self.assertTrue(core.in_bedtime(c, d.replace(hour=13, minute=30)))
        self.assertFalse(core.in_bedtime(c, d.replace(hour=14)))

    def test_bedtime_stops_game_count(self):
        t0 = datetime(2026, 12, 7, 21, 50)
        c = kid(); core.start_game(c, t0)
        run(c, t0, 1200)
        self.assertEqual(c["today"]["used_sec"], 600)

    def test_restart_after_midnight_resets(self):
        c = kid(); core.start_game(c, MON); run(c, MON, 3600)
        c["today"]["override"] = True
        nxt = MON + timedelta(days=1)
        core.tick(c, nxt, 1)
        self.assertEqual(c["today"]["used_sec"], 0)
        self.assertFalse(c["today"]["override"])
        self.assertEqual(c["today"]["mode"], "open")

    def test_weekend_toggle(self):
        c = kid(); core.set_weekend_today(c, MON, True)
        self.assertEqual(core.remaining_sec(c), 7200)
        core.roll_day(c, MON + timedelta(days=1))
        self.assertFalse(c["today"]["weekend_today"])

    def test_start_game_with_zero_raises(self):
        c = kid(); core.start_game(c, MON); t = run(c, MON, 3600)
        with self.assertRaises(ValueError):
            core.start_game(c, t)

    # ---- 최종 리뷰: 예외(override)가 취침을 하루 종일 꺼 버리던 문제 ----
    def test_daytime_add30_does_not_disable_bedtime(self):
        c = kid(); c["weekday_min"] = 10
        t0 = datetime(2026, 12, 7, 15, 0)
        core.start_game(c, t0); t = run(c, t0, 600)
        core.add_30(c, t); core.stop_now(c, t); core.reopen(c, t)
        night = datetime(2026, 12, 7, 22, 30)
        self.assertEqual(core.status(c, night), "bedtime")
        self.assertTrue(blocks(c, night)[TAB])

    def test_reopen_after_bedtime_override_restores_bedtime(self):
        night = datetime(2026, 12, 7, 22, 30)
        c = kid(); core.add_30(c, night); core.reopen(c, night)
        self.assertEqual(core.status(c, night), "bedtime")

    def test_homework_expiry_in_bedtime_ends_override(self):
        night = datetime(2026, 12, 7, 22, 30)
        c = kid(); core.homework_30(c, night); t = run(c, night, 1800)
        core.reopen(c, t)
        self.assertEqual(core.status(c, t), "bedtime")


if __name__ == "__main__":
    unittest.main()
