// 유튜브 링크에서 영상 ID를 뽑고, YouTube Data API v3로 제목·설명·댓글 글을 모은다.
const OTHER_SNS = /(^|\.)(instagram\.com|tiktok\.com|facebook\.com|fb\.watch)$/i;
const YT_HOST = /(^|\.)(youtube\.com|youtu\.be)$/i;
const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const MAX_TEXT = 12000;
export const YT_TIMEOUT_MS = 6000; // 유튜브 호출 2번 + AI 1번이 앱 대기(35초) 안에 끝나게

function parse(input) {
  try { return new URL(String(input ?? "").trim()); } catch { return null; }
}

export function linkKind(input) {
  const u = parse(input);
  if (!u || !/^https?:$/.test(u.protocol)) return "bad";
  if (OTHER_SNS.test(u.hostname)) return "other_sns";
  return YT_HOST.test(u.hostname) ? "youtube" : "bad";
}

export function videoIdFrom(url) {
  const u = parse(url);
  if (!u || !YT_HOST.test(u.hostname)) return null;
  let id = null;
  if (/youtu\.be$/i.test(u.hostname)) id = u.pathname.split("/")[1];
  else if (u.pathname === "/watch") id = u.searchParams.get("v");
  else {
    const m = u.pathname.match(/^\/(shorts|live|embed)\/([^/]+)/);
    if (m) id = m[2];
  }
  return id && ID_RE.test(id) ? id : null;
}

async function getJson(url, fetchFn) {
  let res;
  try { res = await fetchFn(url, { signal: AbortSignal.timeout(YT_TIMEOUT_MS) }); }
  catch { throw { code: "upstream" }; }
  if (!res.ok) return { status: res.status, body: null };
  try { return { status: res.status, body: await res.json() }; }
  catch { throw { code: "upstream" }; }
}

export async function fetchVideoText(id, key, fetchFn = fetch) {
  const base = "https://www.googleapis.com/youtube/v3";
  const k = encodeURIComponent(key);
  const v = await getJson(`${base}/videos?part=snippet&id=${id}&key=${k}`, fetchFn);
  if (!v.body) throw { code: "upstream" };
  const sn = v.body.items?.[0]?.snippet;
  if (!sn) throw { code: "video_not_found" };

  let comments = [];
  try {
    const c = await getJson(
      `${base}/commentThreads?part=snippet&videoId=${id}&order=relevance&maxResults=10&textFormat=plainText&key=${k}`,
      fetchFn);
    comments = (c.body?.items || [])
      .map((it) => it?.snippet?.topLevelComment?.snippet?.textOriginal)
      .filter((t) => typeof t === "string" && t.trim());
  } catch { comments = []; } // 댓글은 없어도 된다

  const title = String(sn.title || "");
  const channel = String(sn.channelTitle || "");
  let text = `제목:\n${title}\n\n설명:\n${sn.description || ""}`;
  if (comments.length) text += `\n\n댓글:\n${comments.map((t) => "- " + t).join("\n")}`;
  return { title, channel, text: text.slice(0, MAX_TEXT) };
}

// ---- 채널의 최근 영상 목록 ----
const HANDLE_RE = /^@[\p{L}\p{N}._-]{1,60}$/u;
const CHANNEL_VIDEOS = 12;

// "@핸들", "핸들", 채널 주소에서 @핸들만 뽑는다. 아니면 null.
export function handleFrom(input) {
  const t = String(input ?? "").trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) {
    const u = parse(t);
    if (!u || !YT_HOST.test(u.hostname) || /youtu\.be$/i.test(u.hostname)) return null;
    let seg;
    try { seg = decodeURIComponent(u.pathname.split("/")[1] || ""); } catch { return null; }
    return HANDLE_RE.test(seg) ? seg : null;
  }
  const h = t.startsWith("@") ? t : "@" + t;
  return HANDLE_RE.test(h) ? h : null;
}

export async function fetchChannelVideos(handle, key, fetchFn = fetch) {
  const base = "https://www.googleapis.com/youtube/v3";
  const k = encodeURIComponent(key);
  const c = await getJson(
    `${base}/channels?part=snippet,contentDetails&forHandle=${encodeURIComponent(handle)}&key=${k}`, fetchFn);
  if (!c.body) throw { code: "upstream" };
  const ch = c.body.items?.[0];
  const uploads = ch?.contentDetails?.relatedPlaylists?.uploads;
  if (!ch || typeof uploads !== "string" || !/^[A-Za-z0-9_-]+$/.test(uploads)) throw { code: "channel_not_found" };
  const p = await getJson(
    `${base}/playlistItems?part=snippet&playlistId=${uploads}&maxResults=${CHANNEL_VIDEOS}&key=${k}`, fetchFn);
  if (!p.body) throw { code: "upstream" };
  const videos = (p.body.items || []).map((it) => it?.snippet).filter(Boolean)
    .filter((sn) => ID_RE.test(sn.resourceId?.videoId || "") && !/^(Private|Deleted) video$/i.test(sn.title || ""))
    .map((sn) => {
      const th = sn.thumbnails?.medium?.url || sn.thumbnails?.default?.url || "";
      return {
        id: sn.resourceId.videoId,
        title: String(sn.title || "").slice(0, 150),
        thumb: /^https:\/\/i\d?\.ytimg\.com\//.test(th) ? th : "",
        published: String(sn.publishedAt || ""),
      };
    });
  return { handle, title: String(ch.snippet?.title || handle).slice(0, 80), videos };
}
