import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (p) => readFileSync(join(root, p), "utf8");

test("wrangler.toml 설정", () => {
  const t = read("wrangler.toml");
  for (const s of ['main = "src/index.js"', 'MODEL = "claude-haiku-5-5"', 'DEVICE_DAILY = "10"', 'GLOBAL_DAILY = "300"', 'binding = "QUOTA"'])
    assert.ok(t.includes(s), s);
});

test("키 모양 글이 서버 폴더에 없다", () => {
  const walk = (d) => readdirSync(d).flatMap((n) => {
    if (n === "node_modules" || n === ".wrangler" || n === "package-lock.json") return [];
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  for (const f of walk(root)) {
    const s = readFileSync(f, "utf8");
    assert.ok(!/sk-ant-[A-Za-z0-9]/.test(s) && !/AIza[0-9A-Za-z_-]{20}/.test(s), f);
  }
});

test("배포 워크플로", () => {
  const w = readFileSync(join(root, "../../.github/workflows/cook-server.yml"), "utf8");
  assert.match(w, /npm test/);
  assert.match(w, /wrangler deploy/);
  assert.match(w, /refs\/heads\/main/);
});
