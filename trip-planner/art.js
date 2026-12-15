/* 여행지 대표 그림 — 코스마다 직접 그린 SVG 엽서 (외부 사진 없음 · 오프라인에서도 보임) */
(function () {
  'use strict';
  let uid = 0;
  const W = 320, H = 160;

  /* ── 공통 조각 ── */
  const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const sky = (g, a, b) => `<defs>${grad(g, a, b)}</defs><rect width="${W}" height="${H}" fill="url(#${g})"/>`;
  const sun = (x, y, r, c, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`;
  // 부드러운 언덕: pts = [[x,y],...] 왼쪽→오른쪽
  const hills = (c, pts, base = H) => {
    let d = `M0 ${base} L0 ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], mx = (x1 + x2) / 2;
      d += ` Q${x1} ${y1} ${mx} ${(y1 + y2) / 2}`;
    }
    const last = pts[pts.length - 1];
    return `<path d="${d} T${last[0]} ${last[1]} L${W} ${last[1]} L${W} ${base} Z" fill="${c}"/>`;
  };
  const sea = (g, y, a, b) => `<defs>${grad(g, a, b)}</defs><rect y="${y}" width="${W}" height="${H - y}" fill="url(#${g})"/>
    <path d="M20 ${y + 10} h30 M90 ${y + 18} h40 M190 ${y + 12} h34 M250 ${y + 22} h44 M60 ${y + 28} h26" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>`;
  const sand = (c, y) => `<path d="M0 ${H} L0 ${y + 6} Q90 ${y - 6} 180 ${y + 4} T${W} ${y} L${W} ${H} Z" fill="${c}"/>`;
  const palm = (x, y, h, c, lean = 1) => {
    const tx = x + 14 * lean, ty = y - h;
    const leaves = [-160, -120, -60, -20, 20, 200].map((a) => `<ellipse cx="${tx}" cy="${ty}" rx="26" ry="6" fill="${c}" transform="rotate(${a} ${tx} ${ty}) translate(22 0)"/>`).join('');
    return `<path d="M${x} ${y} Q${x + 2 * lean} ${y - h / 2} ${tx} ${ty}" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>${leaves}`;
  };
  const stars = (pts) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r || 1.2}" fill="#fff" opacity=".85"/>`).join('');
  const flakes = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#fff" opacity=".9"/>`).join('');
  const windows = (x, y, w, h, c) => {
    let s = '';
    for (let yy = y + 6; yy < y + h - 6; yy += 9) for (let xx = x + 4; xx < x + w - 5; xx += 8) if ((xx * 7 + yy * 3) % 5 > 1) s += `<rect x="${xx}" y="${yy}" width="3" height="4" fill="${c}"/>`;
    return s;
  };
  const block = (x, w, h, c, win) => `<rect x="${x}" y="${H - h}" width="${w}" height="${h}" fill="${c}"/>${win ? windows(x, H - h, w, h, win) : ''}`;

  /* ── 장면 ── */
  const S = {
    // 오사카성 + 벚꽃
    castle(g) {
      const c = '#4A2F45', x = 160, y = 132;
      const tier = (w, h, yy) => `<rect x="${x - w * .7}" y="${yy - h}" width="${w * 1.4}" height="${h}" fill="#F7EEE6"/><path d="M${x - w - 6} ${yy - h} L${x + w + 6} ${yy - h} L${x + w * .55} ${yy - h - 10} L${x - w * .55} ${yy - h - 10} Z" fill="${c}"/>`;
      const blossom = (cx, cy) => [0, 1, 2, 3, 4].map((i) => `<circle cx="${cx + Math.cos(i * 1.3) * 10}" cy="${cy + Math.sin(i * 1.3) * 7}" r="9" fill="#F7A8B8" opacity=".9"/>`).join('');
      return sky(g, '#FFB89A', '#FFE9CF') + sun(250, 48, 20, '#FFF4DA') +
        hills('#E9A08F', [[0, 120], [80, 108], [170, 118], [260, 104], [320, 114]]) +
        `<path d="M${x - 52} ${y} L${x + 52} ${y} L${x + 42} ${y - 20} L${x - 42} ${y - 20} Z" fill="#8C6A5E"/>` +
        tier(40, 14, y - 20) + tier(31, 13, y - 44) + tier(22, 12, y - 67) +
        `<path d="M${x - 12} ${y - 89} L${x + 12} ${y - 89} L${x} ${y - 102} Z" fill="${c}"/>` +
        hills('#B8706E', [[0, 140], [100, 134], [220, 142], [320, 136]]) +
        `<rect x="38" y="110" width="4" height="30" fill="#6B4A4A"/>${blossom(40, 104)}<rect x="276" y="114" width="4" height="26" fill="#6B4A4A"/>${blossom(278, 108)}`;
    },
    // 도쿄타워 + 후지산
    tower(g) {
      const x = 200, y = 140, h = 112, red = '#E5533C';
      return sky(g, '#7CC6F0', '#E3F4FF') +
        `<path d="M10 132 L92 58 L174 132 Z" fill="#8FA7C8"/><path d="M70 78 L92 58 L114 78 L104 74 L92 82 L80 74 Z" fill="#fff"/>` +
        hills('#9CCFBF', [[0, 132], [120, 126], [320, 130]]) +
        `<path d="M${x - 30} ${y} L${x - 3} ${y - h} L${x + 3} ${y - h} L${x + 30} ${y} L${x + 18} ${y} L${x} ${y - 46} L${x - 18} ${y} Z" fill="${red}"/>` +
        `<rect x="${x - 16}" y="${y - 50}" width="32" height="7" fill="#fff"/><rect x="${x - 10}" y="${y - 84}" width="20" height="6" fill="#fff"/>` +
        `<line x1="${x}" y1="${y - h}" x2="${x}" y2="${y - h - 16}" stroke="${red}" stroke-width="2"/>` +
        block(16, 30, 30, '#5D7D9C', '#CFE6FA') + block(50, 22, 44, '#4E6E8E', '#CFE6FA') + block(256, 28, 38, '#5D7D9C', '#CFE6FA') + block(288, 26, 26, '#4E6E8E', '#CFE6FA');
    },
    // 신사 도리이 + 온천 김
    torii(g) {
      const x = 170, y = 136, r = '#D9442E';
      return sky(g, '#A9DCC8', '#F1FAF0') + sun(70, 44, 16, '#FFF6C9') +
        hills('#7DB89C', [[0, 108], [90, 96], [200, 110], [320, 98]]) +
        hills('#4E8C70', [[0, 128], [110, 120], [230, 130], [320, 124]]) +
        `<rect x="${x - 40}" y="${y - 78}" width="8" height="78" fill="${r}"/><rect x="${x + 32}" y="${y - 78}" width="8" height="78" fill="${r}"/>` +
        `<rect x="${x - 50}" y="${y - 62}" width="100" height="7" fill="${r}"/>` +
        `<path d="M${x - 64} ${y - 86} Q${x} ${y - 78} ${x + 64} ${y - 86} L${x + 58} ${y - 76} Q${x} ${y - 70} ${x - 58} ${y - 76} Z" fill="#2E2A2A"/>` +
        `<path d="M250 120 q-8 -12 0 -24 t0 -24 M266 122 q-8 -12 0 -24 t0 -24 M282 120 q-8 -12 0 -24" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>` +
        `<ellipse cx="268" cy="134" rx="34" ry="8" fill="#BFE6F2"/>`;
    },
    // 열대 바다 + 야자수 (오키나와·나트랑·세부)
    beach(g, o = {}) {
      return sky(g, o.a || '#45BFE8', o.b || '#CDF2FF') + sun(o.sx || 262, 40, 18, '#FFF3B0') +
        `<path d="M220 66 q12 -8 24 0 M236 58 q8 -6 16 0" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>` +
        sea(g + 's', 92, o.s1 || '#1FA6CE', o.s2 || '#6FD9E8') + sand(o.sand || '#F3DCA5', 128) +
        palm(48, 140, 74, '#2D6A4F', 1) + palm(84, 142, 56, '#3B7F5C', -1) + (o.extra || '');
    },
    // 눈 덮인 산 + 오두막
    snow(g) {
      return sky(g, '#9EC3E6', '#EAF3FC') +
        `<path d="M0 120 L70 54 L120 96 L180 40 L250 100 L290 70 L320 92 L320 160 L0 160 Z" fill="#7F98B8"/>` +
        `<path d="M58 66 L70 54 L82 66 L76 64 L70 70 L64 64 Z M166 54 L180 40 L194 54 L187 52 L180 60 L173 52 Z" fill="#fff"/>` +
        hills('#F7FAFE', [[0, 128], [100, 120], [220, 130], [320, 122]]) +
        `<rect x="196" y="110" width="44" height="24" fill="#8A5A44"/><path d="M190 112 L218 92 L246 112 Z" fill="#fff"/><rect x="212" y="120" width="10" height="14" fill="#FFD27A"/>` +
        `<path d="M70 136 l12 -34 l12 34 Z M100 138 l10 -28 l10 28 Z" fill="#3E6B5A"/><path d="M76 120 l6 -12 l6 12 Z M104 124 l6 -10 l6 10 Z" fill="#fff"/>` +
        flakes([[30, 30], [120, 22], [150, 70], [260, 36], [300, 58], [40, 84], [232, 70]]);
    },
    // 야경 스카이라인 + 동방명주
    pearl(g) {
      const x = 150;
      return sky(g, '#1C2654', '#5A4E92') + stars([[30, 20], [80, 34], [130, 16], [240, 28], [290, 18], [200, 44]]) + sun(270, 40, 12, '#FFF1B8') +
        block(10, 28, 52, '#232A52', '#FFD76A') + block(42, 22, 70, '#2A3260', '#FFD76A') + block(200, 30, 82, '#232A52', '#FFD76A') + block(234, 20, 58, '#2A3260', '#FFD76A') + block(258, 28, 96, '#1E2448', '#FFD76A') + block(290, 26, 64, '#2A3260', '#FFD76A') +
        `<line x1="${x}" y1="138" x2="${x}" y2="30" stroke="#C9C3E8" stroke-width="4"/><line x1="${x - 14}" y1="138" x2="${x - 4}" y2="96" stroke="#C9C3E8" stroke-width="3"/><line x1="${x + 14}" y1="138" x2="${x + 4}" y2="96" stroke="#C9C3E8" stroke-width="3"/>` +
        `<circle cx="${x}" cy="92" r="13" fill="#E75A8C"/><circle cx="${x}" cy="56" r="9" fill="#E75A8C"/><circle cx="${x}" cy="74" r="3" fill="#E75A8C"/>` +
        sea(g + 's', 138, '#2C3570', '#151A3C');
    },
    // 만리장성
    wall(g) {
      const ridge = 'M0 112 L40 96 L80 104 L120 78 L160 92 L200 66 L240 84 L280 70 L320 88';
      return sky(g, '#F5B971', '#FDEBD0') + sun(60, 40, 18, '#FFF5D6') +
        `<path d="M0 100 L60 70 L110 92 L170 52 L230 80 L290 56 L320 70 L320 160 L0 160 Z" fill="#C98E62"/>` +
        `<path d="${ridge} L320 160 L0 160 Z" fill="#9A6A48"/>` +
        `<path d="${ridge}" stroke="#E8D2AE" stroke-width="7" fill="none" stroke-linejoin="round"/>` +
        [[40, 96], [120, 78], [200, 66], [280, 70]].map(([x, y]) => `<rect x="${x - 7}" y="${y - 16}" width="14" height="16" fill="#E8D2AE"/><path d="M${x - 9} ${y - 16} h18 l-3 -5 h-12 Z" fill="#7A4E36"/>`).join('') +
        hills('#6E4B35', [[0, 140], [120, 132], [240, 142], [320, 134]]);
    },
    // 홍콩 항구 야경
    harbor(g) {
      return sky(g, '#24305E', '#7E5A9C') + stars([[20, 16], [70, 28], [160, 12], [230, 22], [300, 30]]) +
        `<path d="M0 90 Q60 50 120 78 T240 60 T320 74 L320 120 L0 120 Z" fill="#2A2347"/>` +
        block(18, 22, 66, '#1F2547', '#FFE08A') + block(44, 18, 84, '#262D55', '#9FE3FF') + block(66, 26, 58, '#1F2547', '#FFE08A') + block(100, 20, 98, '#262D55', '#FFE08A') +
        block(124, 28, 74, '#1F2547', '#9FE3FF') + block(156, 16, 88, '#262D55', '#FFE08A') + block(176, 30, 62, '#1F2547', '#FFE08A') + block(210, 22, 104, '#262D55', '#9FE3FF') + block(236, 28, 70, '#1F2547', '#FFE08A') + block(268, 20, 82, '#262D55', '#FFE08A') + block(292, 26, 56, '#1F2547', '#9FE3FF') +
        sea(g + 's', 120, '#2B2F66', '#11142E') +
        `<path d="M40 128 v14 M110 126 v20 M160 130 v12 M220 126 v22 M280 130 v14" stroke="#FFE08A" stroke-width="3" opacity=".5" stroke-linecap="round"/>` +
        `<path d="M190 138 l40 0 l-6 8 h-28 Z" fill="#C8453C"/><path d="M204 138 v-18 l14 14 Z" fill="#F4D7A0"/>`;
    },
    // 타이베이 101
    t101(g) {
      const x = 160;
      let segs = '';
      for (let i = 0; i < 7; i++) { const y = 130 - i * 13; segs += `<path d="M${x - 13} ${y} L${x + 13} ${y} L${x + 17} ${y - 13} L${x - 17} ${y - 13} Z" fill="#4E8C8E"/>`; }
      return sky(g, '#8ED2E6', '#EAF7F4') + sun(250, 44, 16, '#FFF2B5') +
        hills('#7EAE8C', [[0, 96], [70, 78], [150, 94], [240, 74], [320, 92]]) +
        block(20, 30, 40, '#6A8FA0', '#E2F4F8') + block(56, 24, 30, '#7AA0B0', '#E2F4F8') + block(232, 26, 44, '#6A8FA0', '#E2F4F8') + block(264, 34, 32, '#7AA0B0', '#E2F4F8') +
        `<rect x="${x - 16}" y="130" width="32" height="30" fill="#3E7678"/>${segs}<rect x="${x - 7}" y="28" width="14" height="13" fill="#3E7678"/><line x1="${x}" y1="28" x2="${x}" y2="8" stroke="#3E7678" stroke-width="3"/>` +
        `<path d="M0 160 L0 146 Q160 138 320 148 L320 160 Z" fill="#5E8E6E"/>`;
    },
    // 호이안 등불
    lantern(g) {
      const cols = ['#F25C54', '#F7B32B', '#F2545B', '#7BC950', '#F28F3B', '#E85D9E'];
      const string = (y0, sag, n) => {
        let s = `<path d="M0 ${y0} Q160 ${y0 + sag} 320 ${y0}" stroke="#4A2E2A" stroke-width="1.5" fill="none"/>`;
        for (let i = 1; i < n; i++) { const t = i / n, x = 320 * t, y = y0 + sag * 2 * t * (1 - t) * 1.0 + 6; s += `<line x1="${x}" y1="${y - 6}" x2="${x}" y2="${y}" stroke="#4A2E2A"/><ellipse cx="${x}" cy="${y + 8}" rx="8" ry="10" fill="${cols[(i + n) % cols.length]}"/><rect x="${x - 4}" y="${y + 17}" width="8" height="3" fill="#4A2E2A"/>`; }
        return s;
      };
      return sky(g, '#3A2C5C', '#E98B6D') + sun(250, 92, 22, '#FFD59A', .9) +
        `<path d="M0 106 h46 v-18 l20 -12 l20 12 v18 h40 v-26 l22 -14 l22 14 v26 h150 v54 H0 Z" fill="#5A3B3B"/>` +
        `<path d="M40 88 l26 -16 l26 16 Z M120 80 l28 -18 l28 18 Z" fill="#8E3B2E"/>` +
        sea(g + 's', 126, '#5B4A7A', '#2E2448') + string(16, 34, 9) + string(54, 22, 7);
    },
    // 태국 사원 탑 (노을)
    chedi(g) {
      const x = 160, y = 132;
      const stupa = (cx, s, c) => `<path d="M${cx - 30 * s} ${y} L${cx + 30 * s} ${y} L${cx + 24 * s} ${y - 10 * s} L${cx + 18 * s} ${y - 10 * s} Q${cx + 20 * s} ${y - 44 * s} ${cx + 4 * s} ${y - 54 * s} L${cx + 2 * s} ${y - 92 * s} L${cx} ${y - 104 * s} L${cx - 2 * s} ${y - 92 * s} L${cx - 4 * s} ${y - 54 * s} Q${cx - 20 * s} ${y - 44 * s} ${cx - 18 * s} ${y - 10 * s} L${cx - 24 * s} ${y - 10 * s} Z" fill="${c}"/>`;
      return sky(g, '#F28C5B', '#FFD79A') + sun(250, 56, 24, '#FFF1C1') +
        stupa(80, .6, '#9C4F3E') + stupa(240, .55, '#9C4F3E') + stupa(x, 1, '#6E3328') +
        `<rect x="${x - 6}" y="${y - 78}" width="12" height="4" fill="#F7C873"/>` +
        sea(g + 's', y, '#B5553E', '#6E3328') + palm(290, 150, 48, '#4A2A24', -1);
    },
    // 피피섬 석회암 + 롱테일 보트
    karst(g) {
      return sky(g, '#55C4E6', '#D8F4FF') + sun(60, 36, 16, '#FFF6C2') +
        sea(g + 's', 104, '#12A3B8', '#7BDBD8') +
        `<path d="M150 108 Q148 54 176 46 Q204 44 206 76 Q214 92 210 108 Z" fill="#2F7A56"/><path d="M200 108 Q204 70 232 66 Q258 68 256 108 Z" fill="#3F8E63"/><path d="M260 108 Q262 86 282 84 Q300 86 300 108 Z" fill="#2F7A56"/>` +
        `<path d="M160 64 q8 -8 18 -6 M210 80 q8 -6 16 -4" stroke="#8AC79A" stroke-width="3" fill="none"/>` +
        `<path d="M40 132 L120 132 L112 142 L52 142 Z" fill="#8E4B2E"/><path d="M116 132 L138 122" stroke="#8E4B2E" stroke-width="3"/><rect x="58" y="122" width="30" height="10" fill="#F2C14E"/><path d="M60 122 l13 -8 l13 8" stroke="#F25C54" stroke-width="3" fill="none"/>`;
    },
    // 코타키나발루 선셋 바다
    sunset(g) {
      return sky(g, '#F2734A', '#FFD08A') + sun(170, 100, 34, '#FFF0B0') +
        `<path d="M200 60 q14 -10 28 0 M224 52 q10 -8 20 0" stroke="#8A3A2E" stroke-width="2.5" fill="none"/>` +
        sea(g + 's', 106, '#D9644A', '#7C2F3A') +
        `<rect x="130" y="112" width="80" height="4" fill="#FFE3A3" opacity=".7"/><rect x="146" y="122" width="48" height="3" fill="#FFE3A3" opacity=".6"/>` +
        `<path d="M0 160 L0 132 Q80 122 140 140 L140 160 Z" fill="#3E1F2A"/>` + palm(40, 140, 82, '#2B1420', 1) + palm(96, 146, 58, '#2B1420', -1);
    },
    // 싱가포르 마리나베이 + 슈퍼트리
    mbs(g) {
      const tree = (x, h) => `<path d="M${x} 140 L${x - 2} ${140 - h} L${x + 2} ${140 - h} Z" fill="#3E2D6E"/><path d="M${x - 16} ${140 - h} Q${x} ${150 - h} ${x + 16} ${140 - h} L${x + 12} ${134 - h} Q${x} ${140 - h} ${x - 12} ${134 - h} Z" fill="#B24BD6"/>${[-12, -4, 4, 12].map((d) => `<circle cx="${x + d}" cy="${138 - h}" r="1.6" fill="#7CF0C8"/>`).join('')}`;
      return sky(g, '#232A6A', '#C15D9C') + stars([[30, 18], [100, 26], [180, 14], [300, 22]]) + sun(60, 40, 10, '#FFF1B8') +
        block(196, 26, 70, '#2A2C66', '#FFE08A') + block(226, 20, 52, '#33347A', '#FFE08A') + block(290, 30, 84, '#2A2C66', '#FFE08A') +
        `<path d="M100 140 L104 66 L122 66 L124 140 Z M134 140 L138 66 L156 66 L158 140 Z M168 140 L172 66 L190 66 L192 140 Z" fill="#D9DCEB"/>` +
        `<path d="M90 64 L210 58 Q214 62 206 66 L92 70 Z" fill="#F1F2F8"/>` +
        tree(36, 40) + tree(64, 54) + tree(258, 46) +
        sea(g + 's', 140, '#2A2E70', '#141638');
    }
  };

  const BY_COURSE = {
    'jp-kansai': ['castle'], 'jp-tokyo': ['tower'], 'jp-fukuoka': ['torii'],
    'jp-okinawa': ['beach'], 'jp-hokkaido': ['snow'],
    'cn-shanghai': ['pearl'], 'cn-beijing': ['wall'], 'hk-hkmo': ['harbor'], 'tw-taipei': ['t101'],
    'vn-danang': ['lantern'],
    'vn-nhatrang': ['beach', { a: '#5CB8F0', b: '#E4F6FF', s1: '#0E8FC2', s2: '#58C9E0', sx: 70, extra: '<circle cx="250" cy="96" r="22" fill="none" stroke="#E8505B" stroke-width="3"/><path d="M250 74 v44 M228 96 h44 M234 80 l32 32 M266 80 l-32 32" stroke="#E8505B" stroke-width="1.5"/><path d="M244 130 l6 -12 l6 12" stroke="#7A3B3B" stroke-width="3" fill="none"/>' }],
    'th-bangkok': ['chedi'], 'th-phuket': ['karst'],
    'ph-cebu': ['beach', { a: '#3EB6E0', b: '#D6F6FF', s1: '#0BB3B9', s2: '#8DE6DA', sand: '#F7E6BE', extra: '<path d="M190 112 L262 112 L254 122 L198 122 Z" fill="#F2F2F2"/><path d="M180 120 h92 M186 120 l-8 6 M266 120 l8 6" stroke="#5B4A3A" stroke-width="2"/><rect x="214" y="102" width="26" height="10" fill="#2E86C1"/>' }],
    'my-kk': ['sunset'], 'sg-singapore': ['mbs']
  };

  // 코스 id(또는 나라 id)로 엽서 SVG 문자열을 만든다. 꾸밈용이라 화면읽기에서는 숨긴다.
  function scene(courseId, cls) {
    const pick = BY_COURSE[courseId] || ['beach'];
    const g = 'art' + (++uid);
    const body = S[pick[0]](g, pick[1] || {});
    return `<svg class="${cls || 'art'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  window.TripArt = { scene, has: (id) => !!BY_COURSE[id] };
})();
