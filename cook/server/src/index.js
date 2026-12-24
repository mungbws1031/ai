// POST /api/recipe — 유튜브 링크(또는 붙여넣은 글) → 레시피 JSON.
// POST /api/menu — 어린이집 식단표 사진(base64 JPEG) → 날짜별 점심·간식.
// POST /api/channel — 유튜브 채널(@핸들) → 최근 영상 목록(레시피 횟수는 안 씀).
// 아무것도 저장하지 않는다. 로그에는 오류 코드만 남긴다(링크·글·기기 번호 금지).
import { linkKind, videoIdFrom, fetchVideoText, handleFrom, fetchChannelVideos } from "./youtube.js";
import { askClaude, cleanRecipe } from "./recipe.js";
import { takeQuota } from "./limits.js";
import { askMenu, cleanMenu } from "./menu.js";

const MAX_IMAGE = 4000000;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const ORIGINS = new Set(["capacitor://localhost", "https://localhost", "https://mungbws1031.github.io"]);
const DEVICE_RE = /^[A-Za-z0-9-]{16,64}$/;
const STATUS = {
  bad_input: 400, not_youtube: 400, video_not_found: 404, channel_not_found: 404, device_limit: 429,
  global_limit: 429, upstream: 502, origin: 403, not_found: 404, method: 405,
};

function cors(origin) {
  return origin ? {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Device-Id",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  } : {};
}
function send(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) },
  });
}
const fail = (reason, origin) => send({ ok: false, reason }, STATUS[reason] || 502, origin);

export async function handle(req, env, deps = {}) {
  const d = { fetchVideoText, fetchChannelVideos, askClaude, askMenu, now: Date.now, ...deps };
  const path = new URL(req.url).pathname;
  if (path !== "/api/recipe" && path !== "/api/menu" && path !== "/api/channel") return fail("not_found", null);
  const isMenu = path === "/api/menu";
  const isChannel = path === "/api/channel";
  const origin = req.headers.get("Origin");
  if (!origin || !ORIGINS.has(origin)) return fail("origin", null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return fail("method", origin);

  try {
    const device = req.headers.get("X-Device-Id") || "";
    let body;
    try { body = await req.json(); } catch { body = null; }
    if (!DEVICE_RE.test(device) || !body || typeof body !== "object") return fail("bad_input", origin);
    const quota = () => takeQuota(env.QUOTA, device, d.now(), {
      device: parseInt(env.DEVICE_DAILY, 10) || 10,
      global: parseInt(env.GLOBAL_DAILY, 10) || 300,
    });

    if (isChannel) {
      const handle = typeof body.handle === "string" ? handleFrom(body.handle) : null;
      if (!handle) return fail("bad_input", origin);
      const cq = await takeQuota(env.QUOTA, device, d.now(), {
        device: parseInt(env.CHANNEL_DEVICE_DAILY, 10) || 40,
        global: parseInt(env.CHANNEL_GLOBAL_DAILY, 10) || 2000,
      }, "c");
      if (cq !== "ok") return fail(cq, origin);
      const r = await d.fetchChannelVideos(handle, env.YOUTUBE_API_KEY);
      return send({ ok: true, handle: r.handle, title: r.title, videos: r.videos }, 200, origin);
    }

    if (isMenu) {
      const img = body.image;
      if (typeof img !== "string" || !img || img.length > MAX_IMAGE || !B64_RE.test(img)) return fail("bad_input", origin);
      const q = await quota();
      if (q !== "ok") return fail(q, origin);
      return send(cleanMenu(await d.askMenu(img, env)), 200, origin);
    }

    let text, source = null;
    if (typeof body.url === "string" && body.url.trim()) {
      const kind = linkKind(body.url);
      if (kind === "other_sns") return fail("not_youtube", origin);
      const id = kind === "youtube" ? videoIdFrom(body.url) : null;
      if (!id) return fail("bad_input", origin);
      const v = await d.fetchVideoText(id, env.YOUTUBE_API_KEY);
      text = v.text;
      source = { videoId: id, title: v.title, channel: v.channel };
    } else if (typeof body.text === "string") {
      text = body.text.trim();
      if (text.length < 20 || text.length > 8000) return fail("bad_input", origin);
    } else return fail("bad_input", origin);

    const q = await quota();
    if (q !== "ok") return fail(q, origin);

    const raw = await d.askClaude(text, env);
    return send(cleanRecipe(raw, source), 200, origin);
  } catch (e) {
    const code = e && typeof e.code === "string" && STATUS[e.code] ? e.code : "upstream";
    console.error(isChannel ? "channel_error" : isMenu ? "menu_error" : "recipe_error", code);
    return fail(code, origin);
  }
}

export default { fetch: (req, env) => handle(req, env) };
