// 모은 글 → AI(구조화 출력) → 검사·정리. 지어내지 않게 하고, 이상한 값은 서버가 바로잡는다.
import Anthropic from "@anthropic-ai/sdk";

const str = { type: "string" };
const strArr = { type: "array", items: str };
function obj(properties) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

export const RECIPE_SCHEMA = obj({
  ok: { type: "boolean" },
  name: str,
  servings: { type: "number" },
  ingredients: { type: "array", items: obj({ n: str, a: { anyOf: [{ type: "number" }, { type: "null" }] }, u: str }) },
  steps: { type: "array", items: obj({ text: str, sec: { type: "integer" }, estimated: { type: "boolean" }, sig: str }) },
  warnings: strArr,
  kid: obj({ tip: str, changes: strArr, allergens: strArr, choking: strArr, splitBefore: { type: "integer" } }),
});

export const PROMPT = `너는 요리 초보 부모를 돕는 레시피 정리 도우미야. 사용자가 유튜브 영상의 제목·설명·댓글(또는 직접 붙여넣은 글)을 준다. 그 글에 들어 있는 레시피를 정해진 JSON 형식으로 정리해.

꼭 지킬 것:
- 글에 없는 재료나 양을 지어내지 마세요. 글에 있는 것만 옮긴다.
- 글에 레시피(재료와 만드는 순서)가 없으면 ok를 false로 하고, name은 "", servings는 2, 나머지 배열은 빈 배열, kid의 글은 "", splitBefore는 0으로 둔다.
- name: 요리 이름만 짧게(예: "마약계란"). 채널 이름·이모지·광고 문구는 빼기.
- servings: 글에 적힌 인분. 없으면 2.
- 재료 ingredients: n은 재료 이름, a는 숫자 양, u는 단위. 단위는 큰술·작은술·컵·ml·g·개·모·대·줌·약간 중에서 맞추고, 맞출 수 없으면 글에 적힌 단위를 그대로 쓴다. "밥숟가락"은 큰술, "티스푼"은 작은술, "종이컵"은 컵으로 본다. 1/2 같은 분수는 0.5처럼 숫자로. 양이 글에 없으면 a는 null, u는 "약간"으로 하고 warnings에 "영상 글에 ○○ 양이 없어서 '약간'으로 적었어요"를 한 줄 넣는다.
- 단계 steps.text: "중불에서 3분 볶아요"처럼 불 세기·시간·동작이 드러나는 짧은 해요체 한 문장. 한 단계에 한 가지 일.
- steps.sec: 글에 시간이 있으면 그 초(estimated false). 글에 없고 불을 쓰는 단계면 보통 걸리는 시간(estimated true). 불을 쓰지 않는 손질 단계면 0(estimated false).
- steps.sig: 다음으로 넘어가도 되는 눈에 보이는 신호를 짧게(예: "바닥이 노릇한 갈색이면 뒤집기"). 모르면 "".
- kid: 미취학(4~6세)·초등학생 아이와 같이 먹을 때. tip은 한두 문장. changes에는 매운맛 빼기·덜기, 간 약간 줄이기, 한입 크기로 자르기, 뜨거움 주의 같은 바꿀 점. allergens에는 재료 중 알레르기를 일으킬 수 있는 것(계란·우유·밀·메밀·대두·땅콩·견과·새우·게·고등어·조개류·복숭아·토마토 등). choking에는 떡·포도·방울토마토·견과·사탕·소시지 통째처럼 목에 걸릴 수 있는 것. 매운 재료를 넣기 전에 아이 몫을 덜어 둘 수 있으면 splitBefore에 그 단계 번호(1부터), 아니면 0.
- 모든 글은 한국어로.`;

// 앱은 35초를 기다린다: 유튜브 6초×2 + AI 20초(다시 시도 없음) = 32초
export const AI_TIMEOUT_MS = 20000;
export const AI_RETRIES = 0;

export async function askClaude(text, env) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: AI_TIMEOUT_MS, maxRetries: AI_RETRIES });
  let msg;
  try {
    msg = await client.messages.create({
      model: env.MODEL,
      max_tokens: 4096,
      thinking: { type: "disabled" },
      system: PROMPT,
      messages: [{ role: "user", content: text }],
      output_config: { format: { type: "json_schema", schema: RECIPE_SCHEMA } },
    });
  } catch { throw { code: "upstream" }; }
  if (msg.stop_reason !== "end_turn") throw { code: "upstream" };
  const block = msg.content.find((b) => b.type === "text");
  try { return JSON.parse(block.text); } catch { throw { code: "upstream" }; }
}

const NO_RECIPE = { ok: false, reason: "no_recipe" };
const s = (v) => (typeof v === "string" ? v.trim() : "");
const strList = (v) => (Array.isArray(v) ? v.map(s).filter(Boolean).slice(0, 20) : []);

export function cleanRecipe(raw, source) {
  if (!raw || raw.ok !== true) return NO_RECIPE;
  const ingredients = (Array.isArray(raw.ingredients) ? raw.ingredients : [])
    .map((i) => ({
      n: s(i?.n),
      a: typeof i?.a === "number" && isFinite(i.a) && i.a > 0 ? Math.round(i.a * 100) / 100 : null,
      u: s(i?.u),
    }))
    .filter((i) => i.n)
    .map((i) => (i.a === null && !i.u ? { ...i, u: "약간" } : i))
    .slice(0, 40);
  const rawSteps = (Array.isArray(raw.steps) ? raw.steps : [])
    .map((st) => {
      const n = typeof st?.sec === "number" && isFinite(st.sec) ? Math.round(st.sec) : 0;
      return { text: s(st?.text), sec: Math.min(7200, Math.max(0, n)), estimated: st?.estimated === true, sig: s(st?.sig) };
    });
  // 아이 몫 덜기(splitBefore, 1부터)는 빈 단계를 걸러 낸 뒤의 번호로 옮긴다. 가리키던 단계가 지워졌으면 0
  const kept = [];
  rawSteps.forEach((st, i) => { if (st.text) kept.push(i + 1); });
  const steps = rawSteps.filter((st) => st.text).slice(0, 30);
  if (!ingredients.length || !steps.length) return NO_RECIPE;
  const sv = raw.servings;
  const k = raw.kid || {};
  const at = Number.isInteger(k.splitBefore) ? kept.indexOf(k.splitBefore) + 1 : 0;
  const split = at > 0 && at <= steps.length ? at : 0;
  return {
    ok: true,
    name: Array.from(s(raw.name)).slice(0, 40).join("") || "내 레시피",
    servings: Number.isInteger(sv) && sv >= 1 && sv <= 20 ? sv : 2,
    ingredients,
    steps,
    source: source || null,
    warnings: strList(raw.warnings),
    kid: { tip: s(k.tip), changes: strList(k.changes), allergens: strList(k.allergens), choking: strList(k.choking), splitBefore: split },
  };
}
