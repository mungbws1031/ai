/* 챙겨줘 트립 — 하루 이동경로 지도 애니메이션
 * 지도: Leaflet(vendor/) + OpenStreetMap 타일. 장소 좌표: Photon(OSM) 검색 → 기기에 캐시.
 * 선은 장소 사이 직선이에요 (실제 길은 각 장소의 "길찾기" 링크). */
window.TripRoute = (function () {
  const GEO_KEY = 'chaenggyeo-geo-v1';
  let geo = {};
  try { geo = JSON.parse(localStorage.getItem(GEO_KEY) || '{}'); } catch (e) { /* 비공개 모드 */ }
  const saveGeo = () => { try { localStorage.setItem(GEO_KEY, JSON.stringify(geo)); } catch (e) { /* 무시 */ } };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Leaflet은 처음 지도를 열 때만 불러온다 */
  let lfP = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (lfP) return lfP;
    lfP = new Promise((ok, fail) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet.css'; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = 'vendor/leaflet.js';
      s.onload = () => ok(window.L); s.onerror = () => { lfP = null; fail(new Error('leaflet')); };
      document.head.appendChild(s);
    });
    return lfP;
  }

  /* 두 좌표 사이 거리 (km) */
  function km(a, b) {
    const R = 6371, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /* 장소 이름 → 좌표. 코스 중심에서 250km 넘게 떨어진 결과는 버린다 (동명이인 방지) */
  async function locate(q, center) {
    const key = `${q}@${center[0].toFixed(1)},${center[1].toFixed(1)}`;
    if (key in geo) return geo[key];
    let pt = null;
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${center[0]}&lon=${center[1]}&limit=3`);
      const j = await r.json();
      for (const f of j.features || []) {
        const p = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
        if (km(p, center) <= 250) { pt = p; break; }
      }
      geo[key] = pt; saveGeo();
    } catch (e) { return null; } // 오프라인이면 캐시하지 않고 다음에 다시 시도
    return pt;
  }

  /* 이동 수단 아이콘 (이동 설명 글자로 추정) */
  function mode(t) {
    t = t || '';
    if (/배|페리|보트|호핑|크루즈/.test(t)) return '⛴';
    if (/케이블카|곤돌라|트램/.test(t)) return '🚡';
    if (/지하철|JR|MRT|BTS|전철|열차|기차|신칸센|메트로|모노레일|MTR|라인/.test(t)) return '🚆';
    if (/택시|그랩|렌터카|차로|차 |셔틀|리무진|버스/.test(t)) return '🚌';
    if (/도보|걸어/.test(t)) return '🚶';
    return '🚌';
  }
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  /* slot: 지도를 넣을 요소, spots: [{n,q,t}], center: [lat,lon] */
  async function show(slot, spots, center) {
    slot.innerHTML = `<div class="route-box"><div class="route-map" role="img" aria-label="이동경로 지도"></div>
      <p class="route-cap" aria-live="polite">장소 위치를 찾는 중…</p>
      <div class="route-ctl"><button class="btn small ghost" data-r="replay" disabled>▶ 다시 보기</button><button class="btn small ghost" data-r="close">닫기</button></div></div>`;
    const cap = slot.querySelector('.route-cap'), mapEl = slot.querySelector('.route-map');
    slot.querySelector('[data-r=close]').onclick = () => { stop(); slot.innerHTML = ''; };
    let L;
    try { L = await loadLeaflet(); } catch (e) { cap.textContent = '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; return; }

    const pts = [];
    for (let i = 0; i < spots.length; i++) {
      cap.textContent = `장소 위치를 찾는 중… (${i + 1}/${spots.length})`;
      const p = await locate(spots[i].q, center);
      if (p) pts.push({ ...spots[i], p });
    }
    let k = 0; pts.forEach((x) => { if (!x.meal) x.no = ++k; });
    const nm = (x) => (x.meal ? `🍴${x.n}` : x.n);
    if (!slot.isConnected) return;
    if (!pts.length) { cap.textContent = '장소 위치를 찾지 못했어요. 각 장소의 지도 링크를 눌러 주세요.'; return; }

    const map = L.map(mapEl, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
    const bounds = L.latLngBounds(pts.map((x) => x.p));
    if (pts.length === 1) map.setView(pts[0].p, 14); else map.fitBounds(bounds, { padding: [28, 28] });

    const pin = (x, on) => L.marker(x.p, { icon: L.divIcon({ className: '', html: x.meal ? '<span class="r-pin meal">🍴</span>' : `<span class="r-pin${on ? ' on' : ''}">${x.no}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }), title: x.n, keyboard: false });
    const layer = L.layerGroup().addTo(map);
    const missing = spots.length - pts.length;
    let raf = 0, timer = 0;
    function stop() { cancelAnimationFrame(raf); clearTimeout(timer); }

    function drawAll() {
      layer.clearLayers();
      L.polyline(pts.map((x) => x.p), { color: '#15233F', weight: 4, opacity: 0.85, dashArray: '2 8', lineCap: 'round' }).addTo(layer);
      pts.forEach((x) => pin(x, true).bindTooltip(esc(x.meal ? `${x.meal} · ${x.n}` : x.n)).addTo(layer));
      cap.textContent = `${pts.length}곳 · ${pts.map(nm).join(' → ')}${missing ? ` (위치 못 찾은 곳 ${missing}곳 제외)` : ''}`;
    }

    function play() {
      stop(); layer.clearLayers();
      slot.querySelector('[data-r=replay]').disabled = true;
      if (reduced() || pts.length === 1) { drawAll(); slot.querySelector('[data-r=replay]').disabled = false; return; }
      pin(pts[0], true).addTo(layer);
      cap.textContent = `${pts[0].meal ? '🍴' : '1.'} ${pts[0].n}에서 출발`;
      const mover = L.marker(pts[0].p, { icon: L.divIcon({ className: '', html: '<span class="r-mover">🚌</span>', iconSize: [30, 30], iconAnchor: [15, 15] }), keyboard: false, zIndexOffset: 1000 }).addTo(layer);
      let leg = 1;
      function next() {
        if (leg >= pts.length) { mover.remove(); drawAll(); slot.querySelector('[data-r=replay]').disabled = false; return; }
        const a = pts[leg - 1].p, b = pts[leg].p, to = pts[leg];
        const dist = km(a, b), dur = Math.min(2600, Math.max(900, 500 + dist * 120));
        const line = L.polyline([a, a], { color: '#15233F', weight: 4, opacity: 0.85, lineCap: 'round' }).addTo(layer);
        mover.setIcon(L.divIcon({ className: '', html: `<span class="r-mover">${to.meal ? '🍴' : mode(to.t)}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }));
        cap.textContent = to.meal ? `🍴 ${to.meal} — ${to.n}` : `${to.no}. ${to.n}${to.t ? ` — ${to.t}` : ''}`;
        const t0 = performance.now();
        (function step(now) {
          const k = Math.min(1, (now - t0) / dur), p = lerp(a, b, ease(k));
          line.setLatLngs([a, p]); mover.setLatLng(p);
          if (k < 1) raf = requestAnimationFrame(step);
          else { pin(to, true).addTo(layer); leg++; timer = setTimeout(next, 450); }
        })(t0);
      }
      timer = setTimeout(next, 600);
    }

    slot.querySelector('[data-r=replay]').onclick = play;
    setTimeout(() => { map.invalidateSize(); play(); }, 50);
  }

  return { show, mode };
})();
