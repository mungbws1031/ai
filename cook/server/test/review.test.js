import { test } from "node:test";
import assert from "node:assert/strict";
import { RECIPE_SCHEMA, AI_TIMEOUT_MS, AI_RETRIES } from "../src/recipe.js";
import { YT_TIMEOUT_MS } from "../src/youtube.js";
import { takeQuota } from "../src/limits.js";
import { tryDeviceId } from "../scripts/try.mjs";

test("검토: 서버 전체 시간이 앱 대기(35초) 안에 끝난다", () => {
  assert.ok(2 * YT_TIMEOUT_MS + AI_TIMEOUT_MS * (AI_RETRIES + 1) < 35000);
});

test("검토: 스키마에 type 배열이 없다(anyOf 사용)", () => {
  const walk = (o) => {
    if (!o || typeof o !== "object") return;
    assert.ok(!Array.isArray(o.type), JSON.stringify(o));
    Object.values(o).forEach(walk);
  };
  walk(RECIPE_SCHEMA);
  assert.deepEqual(RECIPE_SCHEMA.properties.ingredients.items.properties.a, { anyOf: [{ type: "number" }, { type: "null" }] });
});

test("검토: 횟수 저장이 실패해도 변환은 막지 않는다", async () => {
  const kv = { get: async () => null, put: async () => { throw new Error("429 too many writes"); } };
  assert.equal(await takeQuota(kv, "abcdefgh-1234-5678", Date.now(), { device: 10, global: 300 }), "ok");
});

test("검토: try 스크립트는 링크마다 다른 기기 번호", () => {
  const a = tryDeviceId(), b = tryDeviceId();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9-]{16,64}$/);
});
