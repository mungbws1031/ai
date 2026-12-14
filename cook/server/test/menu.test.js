import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanMenu, MENU_SCHEMA, MENU_PROMPT } from "../src/menu.js";

const NOT = { ok: false, reason: "not_menu" };

test("식단표가 아니면 not_menu", () => {
  assert.deepEqual(cleanMenu({ ok: false, year: null, month: null, days: [] }), NOT);
  assert.deepEqual(cleanMenu(null), NOT);
  assert.deepEqual(cleanMenu({ ok: true, year: 2026, month: 12, days: [] }), NOT);
});

test("날짜는 1~31 정수만, 같은 날은 합치고 중복 제거, 오름차순", () => {
  const r = cleanMenu({ ok: true, year: 2026, month: 12, days: [
    { day: 0, lunch: ["가"], snack: [] }, { day: 32, lunch: ["나"], snack: [] },
    { day: 1.5, lunch: ["다"], snack: [] }, { day: "3", lunch: ["라"], snack: [] },
    { day: 5, lunch: ["카레라이스"], snack: ["우유"] },
    { day: 2, lunch: ["미역국"], snack: [] },
    { day: 5, lunch: ["카레라이스", "깍두기"], snack: ["바나나"] },
  ] });
  assert.deepEqual(r, { ok: true, year: 2026, month: 12, days: [
    { day: 2, lunch: ["미역국"], snack: [] },
    { day: 5, lunch: ["카레라이스", "깍두기"], snack: ["우유", "바나나"] },
  ] });
});

test("이름은 다듬고 1~20자만, 하루 최대 8개", () => {
  const long = "가".repeat(21);
  const r = cleanMenu({ ok: true, year: 2026, month: 12, days: [
    { day: 1, lunch: ["  카레라이스 ", "", long, 7, "가".repeat(20), "a", "b", "c", "d", "e", "f", "g"], snack: [] },
  ] });
  assert.deepEqual(r.days[0].lunch, ["카레라이스", "가".repeat(20), "a", "b", "c", "d", "e", "f"]);
});

test("연·월이 이상하면 null", () => {
  const d = [{ day: 1, lunch: ["밥"], snack: [] }];
  for (const [y, m] of [[1999, 0], [3000, 13], ["2026", "12"], [null, null]]) {
    const r = cleanMenu({ ok: true, year: y, month: m, days: d });
    assert.equal(r.year, null); assert.equal(r.month, null);
  }
  const ok = cleanMenu({ ok: true, year: 2026, month: 12, days: d });
  assert.equal(ok.year, 2026); assert.equal(ok.month, 12);
});

test("메뉴가 하나도 없는 날은 버린다", () => {
  const r = cleanMenu({ ok: true, year: 2026, month: 12, days: [{ day: 1, lunch: [""], snack: [] }, { day: 2, lunch: ["밥"] }] });
  assert.deepEqual(r.days, [{ day: 2, lunch: ["밥"], snack: [] }]);
});

test("스키마와 지시문", () => {
  assert.deepEqual(MENU_SCHEMA.required.sort(), ["days", "month", "ok", "year"]);
  assert.ok(MENU_PROMPT.includes("지어내지"));
});

test("식단 읽기는 레시피보다 시간을 더 준다(30초, 앱 35초 안)", async () => {
  const { MENU_TIMEOUT_MS } = await import("../src/menu.js");
  assert.equal(MENU_TIMEOUT_MS, 30000);
});
