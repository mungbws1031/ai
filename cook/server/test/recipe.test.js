import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMPT, RECIPE_SCHEMA, cleanRecipe } from "../src/recipe.js";

const SRC = { videoId: "abcdefghijk", title: "초간단 마약계란", channel: "요리곰" };
const good = (over = {}) => ({
  ok: true, name: "마약계란", servings: 4,
  ingredients: [{ n: "계란", a: 6, u: "개" }, { n: "간장", a: 5, u: "큰술" }],
  steps: [{ text: "끓는 물에 계란을 넣고 중불에서 7분 삶아요.", sec: 420, estimated: false, sig: "" },
          { text: "양념에 담가요.", sec: 0, estimated: false, sig: "" }],
  warnings: [], kid: { tip: "", changes: [], allergens: [], choking: [], splitBefore: 0 },
  source: { videoId: "zzz", title: "가짜", channel: "가짜" },
  ...over,
});

test("PROMPT·SCHEMA 핵심", () => {
  assert.match(PROMPT, /글에 없는 재료나 양을 지어내지 마세요/);
  assert.match(PROMPT, /ok를 false로/);
  for (const k of ["ok", "name", "servings", "ingredients", "steps", "warnings", "kid"])
    assert.ok(RECIPE_SCHEMA.properties[k], k);
  assert.equal(RECIPE_SCHEMA.additionalProperties, false);
  assert.deepEqual([...RECIPE_SCHEMA.required].sort(), Object.keys(RECIPE_SCHEMA.properties).sort());
});

test("cleanRecipe: 정상, source는 유튜브 정보로", () => {
  const r = cleanRecipe(good(), SRC);
  assert.equal(r.ok, true);
  assert.deepEqual(r.source, SRC);
  assert.equal(r.servings, 4);
  assert.equal(r.ingredients.length, 2);
  assert.equal(r.steps[0].sec, 420);
  assert.equal(cleanRecipe(good(), null).source, null);
});

test("cleanRecipe: 레시피 없음", () => {
  const NR = { ok: false, reason: "no_recipe" };
  assert.deepEqual(cleanRecipe(good({ ok: false }), SRC), NR);
  assert.deepEqual(cleanRecipe(good({ ingredients: [] }), SRC), NR);
  assert.deepEqual(cleanRecipe(good({ ingredients: [{ n: " ", a: 1, u: "개" }] }), SRC), NR);
  assert.deepEqual(cleanRecipe(good({ steps: [{ text: "  ", sec: 0, estimated: false, sig: "" }] }), SRC), NR);
  assert.deepEqual(cleanRecipe(null, SRC), NR);
});

test("cleanRecipe: 이상한 값 정리", () => {
  const st = (sec) => ({ text: "볶아요", sec, estimated: true, sig: "" });
  const r = cleanRecipe(good({ steps: [st(-5), st(90.6), st(99999), st("x")] }), SRC);
  assert.deepEqual(r.steps.map((s) => s.sec), [0, 91, 7200, 0]);
  assert.equal(cleanRecipe(good({ steps: Array.from({ length: 35 }, () => st(1)) }), SRC).steps.length, 30);
  const ing = Array.from({ length: 45 }, (_, i) => ({ n: "재료" + i, a: 1, u: "개" }));
  assert.equal(cleanRecipe(good({ ingredients: ing }), SRC).ingredients.length, 40);
  assert.equal(cleanRecipe(good({ name: "" }), SRC).name, "내 레시피");
  for (const s of [0, "넷", 2.5, 99]) assert.equal(cleanRecipe(good({ servings: s }), SRC).servings, 2, String(s));
  const r2 = cleanRecipe(good({ ingredients: [{ n: " 소금 ", a: null, u: "약간" }, { n: "물", a: -1, u: "컵" }] }), SRC);
  assert.deepEqual(r2.ingredients, [{ n: "소금", a: null, u: "약간" }, { n: "물", a: null, u: "컵" }]);
});

test("splitBefore 따라가기", () => {
  const st = (text) => ({ text, sec: 0, estimated: false, sig: "" });
  const kid = (n) => ({ tip: "", changes: [], allergens: [], choking: [], splitBefore: n });
  const steps = [st("  "), st("A"), st("B")];
  assert.equal(cleanRecipe(good({ steps, kid: kid(3) }), SRC).kid.splitBefore, 2);
  assert.equal(cleanRecipe(good({ steps, kid: kid(1) }), SRC).kid.splitBefore, 0);
});

test("이름 자르기", () => {
  const n = cleanRecipe(good({ name: "🍳".repeat(45) }), SRC).name;
  assert.equal(Array.from(n).length, 40);
  assert.doesNotMatch(n, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
});
