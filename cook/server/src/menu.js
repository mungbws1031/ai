// 어린이집 식단표 사진 → 날짜별 점심·간식 메뉴. 사진·결과는 저장하지 않는다.
import Anthropic from "@anthropic-ai/sdk";
import { AI_RETRIES } from "./recipe.js";

// 한 달 치 표는 레시피보다 답이 길다. 앱은 35초를 기다린다(사진 줄이기 포함).
export const MENU_TIMEOUT_MS = 30000;

const str = { type: "string" };
const strArr = { type: "array", items: str };
const intOrNull = { anyOf: [{ type: "integer" }, { type: "null" }] };
function obj(properties) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

export const MENU_SCHEMA = obj({
  ok: { type: "boolean" },
  year: intOrNull,
  month: intOrNull,
  days: { type: "array", items: obj({ day: { type: "integer" }, lunch: strArr, snack: strArr }) },
});

export const MENU_PROMPT = `너는 어린이집 식단표를 정리하는 도우미야. 사용자가 식단표 사진을 준다. 사진에 적힌 날짜별 점심과 간식 메뉴 이름만 정해진 JSON으로 옮겨.

꼭 지킬 것:
- 사진에 없는 메뉴를 지어내지 마세요. 읽기 어려운 글자는 빼고 넘어간다.
- 사진이 식단표가 아니면 ok를 false, year·month는 null, days는 빈 배열로 둔다.
- year·month: 사진에 적힌 연도와 월. 보이지 않으면 null.
- days: 날짜(그 달의 일, 1~31)마다 lunch(점심, 점심에 나오는 국·반찬 포함)와 snack(오전·오후 간식). 아침이 따로 있으면 간식에 넣지 않고 뺀다.
- 메뉴 이름만 짧게(예: "카레라이스", "미역국"). 알레르기 번호, 원산지, 칼로리, 괄호 속 설명은 뺀다.
- 휴원·공휴일처럼 메뉴가 없는 날은 넣지 않는다.
- 모든 글은 한국어로.`;

export async function askMenu(imageB64, env) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: MENU_TIMEOUT_MS, maxRetries: AI_RETRIES });
  let msg;
  try {
    msg = await client.messages.create({
      model: env.MODEL,
      max_tokens: 4096,
      thinking: { type: "disabled" },
      system: MENU_PROMPT,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageB64 } },
        { type: "text", text: "이 식단표를 정리해 줘" },
      ] }],
      output_config: { format: { type: "json_schema", schema: MENU_SCHEMA } },
    });
  } catch { throw { code: "upstream" }; }
  if (msg.stop_reason !== "end_turn") throw { code: "upstream" };
  const block = msg.content.find((b) => b.type === "text");
  try { return JSON.parse(block.text); } catch { throw { code: "upstream" }; }
}

const NOT_MENU = { ok: false, reason: "not_menu" };
const MAX_PER_DAY = 8;
function names(v) {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === "string").map((x) => x.trim())
    .filter((x) => x && Array.from(x).length <= 20);
}
function addUnique(list, more) {
  for (const n of more) if (list.length < MAX_PER_DAY && !list.includes(n)) list.push(n);
}

export function cleanMenu(raw) {
  if (!raw || raw.ok !== true || !Array.isArray(raw.days)) return NOT_MENU;
  const byDay = new Map();
  for (const d of raw.days) {
    if (!d || !Number.isInteger(d.day) || d.day < 1 || d.day > 31) continue;
    const e = byDay.get(d.day) || { day: d.day, lunch: [], snack: [] };
    addUnique(e.lunch, names(d.lunch));
    addUnique(e.snack, names(d.snack));
    byDay.set(d.day, e);
  }
  const days = [...byDay.values()].filter((e) => e.lunch.length || e.snack.length).sort((a, b) => a.day - b.day);
  if (!days.length) return NOT_MENU;
  const okYear = Number.isInteger(raw.year) && raw.year >= 2020 && raw.year <= 2100;
  const okMonth = Number.isInteger(raw.month) && raw.month >= 1 && raw.month <= 12;
  return { ok: true, year: okYear && okMonth ? raw.year : null, month: okYear && okMonth ? raw.month : null, days };
}
