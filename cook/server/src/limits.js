// 하루 사용 횟수 세기. 날짜는 한국 시간(UTC+9) 기준, KV 키는 이틀 뒤 저절로 지워진다.
// KV는 원자적이지 않아 같은 순간에 몰리면 한도를 몇 번 넘길 수 있다.
// 괜찮다 — Anthropic 콘솔의 월 지출 상한이 마지막 안전판이다.
const TTL = 172800;

export function kstDay(nowMs) {
  return new Date(nowMs + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// prefix 를 주면 따로 센다(채널 목록처럼 가벼운 호출은 레시피 횟수와 분리).
export async function takeQuota(kv, deviceId, nowMs, limits, prefix = "") {
  const day = kstDay(nowMs);
  const dKey = `${prefix}d:${day}:${deviceId}`;
  const gKey = `${prefix}g:${day}`;
  const [d, g] = await Promise.all([kv.get(dKey), kv.get(gKey)]);
  const dn = parseInt(d, 10) || 0;
  const gn = parseInt(g, 10) || 0;
  if (dn >= limits.device) return "device_limit";
  if (gn >= limits.global) return "global_limit";
  // 같은 키에 1초에 여러 번 쓰면 KV가 거절할 수 있다 — 세기는 최선만 다하고 변환은 막지 않는다.
  await Promise.all([
    kv.put(dKey, String(dn + 1), { expirationTtl: TTL }).catch(() => {}),
    kv.put(gKey, String(gn + 1), { expirationTtl: TTL }).catch(() => {}),
  ]);
  return "ok";
}
