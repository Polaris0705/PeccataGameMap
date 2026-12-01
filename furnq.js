/* ================= 새 그림체 가구 (1칸 128px · 가는 선 · 디더 음영) =================
   FURN[k].drawQ(p, t, C, dir) → 그 방향을 그렸으면 true. 못 그린 방향은 room.js 필터 그림으로.
   좌표: 1칸 = 128, 높이는 기본 px × 4.
=================================================================================== */
const QR_CACHE = {};
function qr(hex) {   // 차분한 6단 색 (부분별 색 바꾸기 그대로 따라감)
  hex = (hex || '#888888').toLowerCase(); if (QR_CACHE[hex]) return QR_CACHE[hex];
  const n = parseInt(hex.slice(1), 16), [h, s0, l] = st2Rgb2Hsl(n >> 16 & 255, n >> 8 & 255, n & 255), s = s0 * .82, cl = v => Math.max(0, Math.min(1, v));
  const f = (dl, toh, k, ds) => { const [r, g, b] = st2Hsl2Rgb(toh == null ? h : st2HueTo(h, toh, k), cl(s + (ds || 0)), cl(l + dl)); return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''); };
  const [or, og, ob] = st2Hsl2Rgb(st2HueTo(h, .97, .7), .2, Math.min(.34, .19 + l * .14)), ol = '#' + [or, og, ob].map(v => v.toString(16).padStart(2, '0')).join('');
  return QR_CACHE[hex] = { hl: f(.16, .11, .3, -.1), l: f(.075, .1, .15, -.04), m: f(0), s: f(-.075, .95, .25, .02), d: f(-.15, .95, .4, .03), ol };
}
/* 디더 · 얼룩 · 상자 */
function qD(p, x, y, w, h, col, ph) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (((xx + yy + (ph || 0)) & 1) === 0) p.c(xx, yy, 1, 1, col); }
function qD4(p, x, y, w, h, col) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!(xx & 1) && !(yy & 1) && (((xx >> 1) + (yy >> 1)) & 1)) p.c(xx, yy, 1, 1, col); }
function qMott(p, x, y, w, h, col, seed, n) { for (let i = 0; i < n; i++) { const pw = 6 + hsh(i, seed) % 12, ph = 2 + hsh(seed, i) % 4, px = x + hsh(i * 3, seed + 1) % Math.max(1, w - pw), py = y + hsh(seed + 2, i * 5) % Math.max(1, h - ph); qD(p, px, py, pw, ph, col, i); } }
function qRR(p, x, y, w, h, col, r) { for (let i = 0; i < h; i++) { const e = Math.min(i, h - 1 - i), ins = e < r ? r - Math.round(Math.sqrt(r * r - (r - e - .5) * (r - e - .5))) : 0; p.c(x + ins, y + i, w - ins * 2, 1, col); } }
function qBox(p, x, y, w, h, R, fill) { p.c(x, y, w, h, R.ol); p.c(x + 1, y + 1, w - 2, h - 2, fill || R.m); }
/* 나무 면: 바탕 + 얼룩 + 위 빛 + 아래 그늘 (경계는 디더) */
function qWood(p, x, y, w, h, R, seed, o) { o = o || {}; qBox(p, x, y, w, h, R);
  const X = x + 1, Y = y + 1, W = w - 2, H = h - 2;
  if (!o.flat) qMott(p, X + 2, Y + 2, W - 4, H - 4, R.s, seed || 1, Math.max(1, Math.round(W * H / 700)));
  if (o.top !== false) { p.c(X, Y, W, 1, R.l); if (H > 6) qD(p, X, Y + 1, W, 1, R.l); }
  if (o.bot !== false && H > 5) { p.c(X, Y + H - 2, W, 2, R.s); qD(p, X, Y + H - 3, W, 1, R.s); }
  if (o.left) { p.c(X, Y + 1, 1, H - 2, R.l); }
  if (o.right) { p.c(X + W - 2, Y + 1, 2, H - 2, R.s); qD(p, X + W - 3, Y + 1, 1, H - 2, R.s); } }
/* 서랍: 들어간 테두리 + 앞판 + 손잡이 */
function qDrawer(p, x, y, w, h, R, knob) { p.c(x, y, w, h, R.d); p.c(x + 1, y + 1, w - 2, h - 2, R.m); p.c(x + 1, y + 1, w - 2, 2, R.s); qD(p, x + 1, y + 3, w - 2, 1, R.s); p.c(x + 1, y + h - 2, w - 2, 1, R.l);
  if (knob !== false) qKnob(p, x + (w >> 1), y + (h >> 1) + 1); }
function qKnob(p, cx, cy) { const K = qr('#e6c8a0'); p.el(cx, cy, 3, 3, K.ol); p.el(cx, cy, 2, 2, K.m); p.c(cx - 1, cy - 1, 1, 1, K.hl); p.c(cx + 1, cy + 1, 1, 1, K.s); }
/* 크림빛 번짐: rows = [[y, xL, xR], …] 의 바깥쪽에 성긴 점 */
function qHalo(p, rows, cx, cy, r) {
  for (let k = 3; k >= 1; k--) p.el(cx, cy, Math.round(r * k / 3), Math.round(r * k / 3 * .8), 'rgba(255,236,190,.035)');
  const col = d => `rgba(250,238,206,${[0, .55, .42, .3, .18][d]})`;
  rows.forEach(([y, a, b]) => { for (let d = 1; d <= 4; d++) { if (d >= 3 && ((y + d) & 1)) continue; p.c(a - d - 1, y, 1, 1, col(d)); p.c(b + d, y, 1, 1, col(d)); } });
  const top = rows[0], bot = rows[rows.length - 1];
  for (let d = 1; d <= 4; d++) for (let x = top[1]; x <= top[2]; x++) if (d < 3 || !((x + d) & 1)) p.c(x, top[0] - d, 1, 1, col(d));
  for (let d = 1; d <= 3; d++) for (let x = bot[1]; x <= bot[2]; x++) if (d < 2 || !((x + d) & 1)) p.c(x, bot[0] + d, 1, 1, col(d + 1));
}
/* 갓 (사다리꼴, 오른쪽 빛 · 왼쪽 그늘 · 위아래 테) */
function qShade(p, cx, y0, h, wt, wb, A, glow) {
  const rows = []; for (let i = 0; i <= h; i++) { const hw = Math.round(wt + (wb - wt) * i / h); rows.push([y0 + i, cx - hw, cx + hw - 1]); }
  if (glow) qHalo(p, rows, cx, y0 + h * .55, wb * 1.6);
  rows.forEach(([y, a, b], i) => { const w = b - a + 1;
    p.c(a, y, w, 1, A.ol); if (i === 0 || i === h) return;
    p.c(a + 1, y, w - 2, 1, i < 4 ? A.l : i > h - 4 ? A.s : A.m);
    if (i >= 4 && i <= h - 4) { const sl = Math.round(w * .2), hr = Math.round(w * .3);
      p.c(a + 1, y, Math.max(1, sl - 3), 1, A.s); qD(p, a + sl - 2, y, 4, 1, A.s);
      for (let x = b - hr; x < b - 2; x++) if (((x + y) & 1) === 0 || x > b - hr * .55) p.c(x, y, 1, 1, A.hl);
      if (i % 9 === 4) qD(p, a + sl + 4, y, w - sl - hr - 8, 1, A.l, 1); }
    if (i === 3) p.c(a + 1, y, w - 2, 1, A.s); if (i === h - 4) p.c(a + 1, y, w - 2, 1, A.s); });
  return rows;
}

/* ---------- 협탁 + 탁상 스탠드 (128 × 176) ---------- */
function NSTANDQ(p, t, C) { const { c, el } = p, B = qr(C.b.t), A = qr(C.a.t), M = qr('#c6c2c0');
  // 스탠드
  qShade(p, 64, 6, 46, 21, 44, A, true);
  c(60, 53, 9, 18, M.ol); c(61, 53, 7, 18, M.m); c(61, 53, 2, 18, M.hl); c(66, 53, 1, 18, M.s);
  el(64, 73, 19, 4, M.ol); el(64, 72, 17, 3, M.m); c(54, 71, 12, 1, M.hl); qD(p, 70, 73, 10, 1, M.s);
  // 상판
  qWood(p, 2, 76, 124, 13, B, 3, { right: true }); c(3, 77, 122, 1, B.hl); qD(p, 3, 78, 122, 1, B.hl, 1);
  // 몸통
  c(8, 89, 112, 69, B.ol); c(9, 89, 110, 68, B.m); qMott(p, 11, 92, 106, 62, B.s, 7, 9); c(9, 89, 110, 2, B.d); qD(p, 9, 91, 110, 1, B.d);
  c(116, 91, 3, 66, B.s); qD(p, 115, 91, 1, 66, B.s);
  qDrawer(p, 16, 96, 96, 26, B);
  // 아래 칸 (어두운 서랍)
  c(16, 127, 96, 25, B.ol); c(17, 128, 94, 23, B.s); c(17, 128, 94, 3, B.d); qD(p, 17, 131, 94, 2, B.d); qMott(p, 20, 134, 88, 14, B.d, 9, 3); c(17, 150, 94, 1, B.m);
  c(9, 154, 110, 4, B.s);
  // 다리
  [10, 106].forEach((x, i) => { c(x, 157, 12, 19, B.ol); c(x + 1, 157, 10, 18, B.m); c(x + 1, 157, 2, 18, B.l); c(x + 8, 157, 3, 18, B.s); qD(p, x + 7, 157, 1, 18, B.s); });
  return true;
}
/* ---------- 스탠드 (128 × 320) ---------- */
function LAMPQ(p, t, C) { const { c, el } = p, A = qr(C.a.t), M = qr(C.c.t);
  el(64, 312, 34, 5, 'rgba(60,40,44,.18)');
  qShade(p, 64, 8, 82, 22, 50, A, true);
  c(60, 91, 9, 210, M.ol); c(61, 91, 7, 210, M.m); c(61, 91, 2, 210, M.hl); qD(p, 63, 91, 1, 210, M.l); c(66, 91, 2, 210, M.s);
  c(56, 92, 17, 5, M.ol); c(57, 93, 15, 3, M.l); c(57, 95, 15, 1, M.s);
  c(57, 186, 15, 8, M.ol); c(58, 187, 13, 6, M.m); c(58, 187, 13, 1, M.hl); c(58, 192, 13, 1, M.s);
  el(64, 304, 32, 8, M.ol); el(64, 303, 30, 7, M.m); el(64, 301, 26, 4, M.l); c(44, 299, 20, 1, M.hl); qD(p, 70, 306, 22, 2, M.s);
  return true;
}
/* ---------- 나무 의자 앞 (128 × 184) ---------- */
function CHAIRQ(p, t, C) { const { c, el } = p, B = qr(C.b.t), A = qr(C.a.t);
  // 기둥 (뒷다리가 등받이까지)
  [16, 100].forEach(x => { c(x, 8, 13, 176, B.ol); c(x + 1, 8, 11, 175, B.m); c(x + 1, 8, 2, 175, B.l); c(x + 9, 8, 3, 175, B.s); qD(p, x + 8, 8, 1, 175, B.s); });
  // 위 가로대
  qWood(p, 10, 2, 108, 16, B, 5); c(11, 3, 106, 1, B.hl); qKnob(p, 64, 10);
  // 등받이 천
  c(29, 18, 71, 74, A.ol); c(30, 18, 69, 73, A.m); c(30, 18, 69, 3, A.s); qD(p, 30, 21, 69, 1, A.s); c(30, 21, 2, 68, A.l); qD(p, 32, 21, 1, 68, A.l);
  c(94, 21, 5, 70, A.s); qD(p, 93, 21, 1, 70, A.s); qMott(p, 34, 26, 58, 60, A.s, 11, 5);
  [[48, 44], [80, 44], [64, 62], [48, 78], [80, 78]].forEach(([x, y]) => { c(x - 1, y - 1, 3, 3, A.d); c(x - 1, y - 2, 3, 1, A.l); c(x, y, 1, 1, A.s); });
  // 앉는 자리 (윗면 + 앞 쿠션)
  c(10, 90, 108, 34, A.ol); c(11, 91, 106, 12, A.l); qD(p, 11, 101, 106, 2, A.m); c(11, 103, 106, 19, A.m); c(11, 91, 106, 1, A.hl); qD(p, 11, 92, 106, 1, A.hl);
  c(11, 103, 106, 1, A.s); c(11, 118, 106, 4, A.s); qD(p, 11, 116, 106, 2, A.s); c(11, 104, 2, 14, A.l); c(113, 104, 4, 14, A.s);
  // 앉는 자리 밑 나무 테
  qWood(p, 12, 123, 104, 12, B, 13);
  // 앞다리
  [18, 98].forEach(x => { c(x, 134, 13, 50, B.ol); c(x + 1, 134, 11, 49, B.m); c(x + 1, 134, 2, 49, B.l); c(x + 9, 134, 3, 49, B.s); qD(p, x + 8, 134, 1, 49, B.s); c(x + 1, 134, 11, 2, B.d); });
  c(31, 160, 67, 6, B.ol); c(32, 161, 65, 4, B.m); c(32, 161, 65, 1, B.l); c(32, 164, 65, 1, B.s);
  return true;
}
/* ---------- 책상 앞 (256 × 144) ---------- */
function DESKQ(p, t, C) { const { c, el } = p, B = qr(C.b.t), M = qr(C.c.t), P = qr(C.a.t);
  // 책상 위: 책 두 권 · 종이 · 잉크병
  c(22, 10, 38, 8, P.ol); c(23, 11, 36, 6, P.m); c(23, 11, 36, 1, P.l); c(55, 11, 3, 6, '#efe8dc');
  const P2 = qr('#8c6c76'); c(26, 17, 34, 8, P2.ol); c(27, 18, 32, 6, P2.m); c(27, 18, 32, 1, P2.l); c(55, 18, 3, 6, '#efe8dc');
  c(98, 14, 40, 10, '#6e6266'); c(99, 15, 38, 9, '#f1ece4'); for (let y = 17; y < 23; y += 2) c(102, y, 30 - (y % 4) * 2, 1, '#bfb6b4');
  el(160, 19, 7, 5, '#4a3a3d'); el(160, 18, 6, 4, '#5e5a74'); c(158, 15, 2, 2, '#9a96ac'); for (let i = 0; i < 16; i++) c(163 + i, 16 - i, 1, 1, i < 3 ? '#4a3a3d' : '#efe8dc');
  // 상판
  qWood(p, 0, 24, 256, 34, B, 3); c(1, 25, 254, 1, B.hl); qD(p, 1, 26, 254, 1, B.hl, 1); c(1, 48, 254, 9, B.s); c(1, 48, 254, 1, B.ol); qD(p, 1, 47, 254, 1, B.s);
  // 몸통 앞면
  c(4, 58, 248, 10, B.ol); c(5, 58, 246, 9, B.s); qD(p, 5, 58, 246, 2, B.d);
  // 왼쪽 서랍장
  c(8, 66, 88, 72, B.ol); c(9, 66, 86, 71, B.m); qMott(p, 11, 68, 82, 66, B.s, 9, 4); c(92, 67, 3, 70, B.s);
  qDrawer(p, 14, 71, 76, 28, B); qDrawer(p, 14, 103, 76, 28, B);
  // 가운데 서랍
  qDrawer(p, 104, 66, 80, 20, B);
  // 오른쪽 다리 + 왼쪽 받침
  c(220, 66, 26, 78, B.ol); c(221, 66, 24, 77, B.m); c(221, 66, 3, 77, B.l); c(240, 66, 5, 77, B.s); qD(p, 239, 66, 1, 77, B.s); qMott(p, 225, 70, 14, 68, B.s, 21, 2);
  c(8, 136, 88, 8, B.ol); c(9, 136, 86, 7, B.s); c(9, 136, 86, 1, B.d);
  return true;
}
/* ---------- 책장 앞 (256 × 352) ---------- */
function SHELFQ(p, t, C) { const { c } = p, B = qr(C.b.t);
  const bookCols = ['#8c6c76', '#6e7a92', '#c8b490', '#7a8a72', '#7a6a8a', '#a88070', '#e4dccc', '#6a8486', '#9a6a6a', '#c8b878'];
  // 위 장식 (처마)
  qWood(p, 0, 0, 256, 22, B, 2); c(1, 1, 254, 1, B.hl); qD(p, 1, 2, 254, 1, B.hl, 1); for (let x = 10; x < 246; x += 12) { c(x, 10, 6, 5, B.s); c(x, 10, 6, 1, B.d); }
  // 몸통 + 안쪽
  c(6, 22, 244, 288, B.ol); c(7, 22, 242, 287, B.m); qMott(p, 9, 24, 238, 280, B.s, 5, 10);
  c(18, 28, 220, 196, B.ol); c(19, 29, 218, 194, B.d); c(19, 29, 218, 4, qr(B.d).d); qD(p, 19, 33, 218, 2, qr(B.d).d);
  c(7, 22, 3, 287, B.l); c(244, 22, 5, 287, B.s); qD(p, 243, 22, 1, 287, B.s);
  // 칸마다 책
  for (let r = 0; r < 4; r++) { const y1 = 29 + (r + 1) * 49 - 6, y0 = y1 - 40; let x = 21, i = r * 7 + 1;
    while (x < 232) { const kind = hsh(i, r + 3) % 17, R = qr(bookCols[hsh(i, r) % bookCols.length]);
      if (kind === 0 && x + 30 < 234) { for (let k = 0; k < 3; k++) { const Rk = qr(bookCols[hsh(i, k + 9) % bookCols.length]), bw = 28 - k * 4, by = y1 - 7 - k * 7; c(x + k * 2, by, bw, 7, Rk.ol); c(x + k * 2 + 1, by + 1, bw - 2, 5, Rk.m); c(x + k * 2 + 1, by + 1, bw - 2, 1, Rk.l); c(x + k * 2 + bw - 5, by + 1, 3, 5, '#efe8dc'); } x += 32; i++; continue; }
      if (kind === 1 && (i + r) % 3 === 0 && x + 16 < 234) { const G = qr('#7a8a72'), Pt = qr('#a88070'); c(x + 2, y1 - 12, 12, 12, Pt.ol); c(x + 3, y1 - 11, 10, 11, Pt.m); c(x + 3, y1 - 11, 2, 11, Pt.l); p.el(x + 8, y1 - 17, 7, 6, G.ol); p.el(x + 8, y1 - 17, 6, 5, G.m); c(x + 5, y1 - 21, 3, 2, G.l); x += 18; i++; continue; }
      const bw = 6 + hsh(i, 5) % 5, bh = 26 + hsh(i, 6) % 13; if (x + bw > 234) break;
      const lean = kind === 2 && x + bw + 6 < 234;
      c(x, y1 - bh, bw, bh, R.ol); c(x + 1, y1 - bh + 1, bw - 2, bh - 1, R.m); c(x + 1, y1 - bh + 1, 1, bh - 1, R.l); c(x + bw - 2, y1 - bh + 1, 1, bh - 1, R.s);
      c(x + 1, y1 - bh + 5, bw - 2, 1, R.s); c(x + 1, y1 - 7, bw - 2, 1, '#d6c29a');
      x += bw + (hsh(i, 8) % 4 === 0 ? 1 : 0); if (lean) x += 4; i++; }
    // 선반 판
    c(18, y1, 220, 7, B.ol); c(19, y1 + 1, 218, 5, B.m); c(19, y1 + 1, 218, 1, B.hl); c(19, y1 + 5, 218, 1, B.s);
    if (r < 3) { c(19, y1 + 7, 218, 3, 'rgba(40,24,28,.35)'); qD(p, 19, y1 + 10, 218, 1, 'rgba(40,24,28,.35)'); } }
  // 아래 문 두 짝
  c(7, 224, 242, 4, B.s);
  [[18, 228], [130, 228]].forEach(([x, y], i) => { c(x, y, 108, 72, B.d); c(x + 1, y + 1, 106, 70, B.m); c(x + 1, y + 1, 106, 2, B.s); qD(p, x + 1, y + 3, 106, 1, B.s);
    c(x + 10, y + 10, 88, 52, B.d); c(x + 11, y + 11, 86, 50, B.m); c(x + 11, y + 11, 86, 1, B.s); c(x + 11, y + 60, 86, 1, B.l); qMott(p, x + 14, y + 14, 80, 44, B.s, 30 + i, 3);
    qKnob(p, i ? x + 6 : x + 101, y + 36); });
  // 받침
  qWood(p, 0, 308, 256, 18, B, 4); c(1, 309, 254, 1, B.hl);
  [6, 226].forEach(x => { c(x, 326, 24, 26, B.ol); c(x + 1, 326, 22, 25, B.m); c(x + 1, 326, 3, 25, B.l); c(x + 18, 326, 5, 25, B.s); });
  return true;
}
/* ---------- 침대 앞 (384 × 440) ---------- */
function BEDQ(p, t, C) { const { c, el } = p, A = qr(C.a.t), B = qr(C.b.t), S = qr(C.c.t), W = 384;
  // 머리판
  [0, 360].forEach(x => { c(x, 14, 24, 110, B.ol); c(x + 1, 14, 22, 109, B.m); c(x + 1, 14, 4, 109, B.l); c(x + 17, 14, 6, 109, B.s); qD(p, x + 16, 14, 1, 109, B.s);
    el(x + 12, 12, 13, 11, B.ol); el(x + 12, 12, 12, 10, B.m); el(x + 9, 8, 6, 4, B.l); c(x + 6, 6, 3, 2, B.hl); });
  c(24, 10, 336, 104, B.ol); c(25, 11, 334, 102, B.m); c(25, 11, 334, 2, B.hl); qD(p, 25, 13, 334, 2, B.l); qMott(p, 28, 16, 328, 92, B.s, 3, 14);
  c(48, 28, 288, 70, B.d); c(49, 29, 286, 68, B.m); c(49, 29, 286, 3, B.s); qD(p, 49, 32, 286, 2, B.s); c(49, 96, 286, 1, B.l); qMott(p, 54, 36, 276, 56, B.s, 9, 9);
  // 가운데 장식
  el(192, 60, 24, 12, B.d); el(192, 60, 23, 11, B.m); el(192, 59, 20, 9, B.l); const K = qr('#e6c8a0'); el(192, 60, 12, 6, K.ol); el(192, 60, 11, 5, K.m); c(186, 57, 6, 2, K.hl); c(194, 63, 6, 1, K.s);
  // 옆 프레임
  c(8, 100, 368, 300, B.ol); c(9, 100, 366, 298, B.s); c(9, 100, 6, 298, B.m); c(369, 100, 6, 298, B.m);
  // 매트리스
  c(20, 104, 344, 270, S.ol); c(21, 105, 342, 268, S.m); c(21, 105, 342, 2, S.hl);
  // 베개 두 개 (둥글게)
  [[26, 110], [198, 110]].forEach(([x, y], i) => { qRR(p, x, y, 160, 74, S.ol, 14); qRR(p, x + 1, y + 1, 158, 72, S.m, 13);
    qRR(p, x + 8, y + 3, 144, 6, S.hl, 3); qD(p, x + 8, y + 9, 144, 3, S.hl); c(x + 3, y + 14, 3, 46, S.l);
    qRR(p, x + 8, y + 58, 144, 12, S.s, 5); qD(p, x + 8, y + 55, 144, 3, S.s, 1); c(x + 150, y + 16, 5, 42, S.s); qD(p, x + 147, y + 16, 3, 42, S.s);
    qD(p, x + 112, y + 16, 30, 30, S.hl, 1); c(x + 60, y + 30, 1, 20, S.s); c(x + 61, y + 50, 6, 1, S.s); c(x + 96, y + 22, 1, 10, S.s); });
  // 이불 (접힌 윗단 + 몸판 + 늘어진 끝)
  c(4, 186, 376, 220, A.ol); c(5, 187, 374, 218, A.m); qMott(p, 10, 214, 356, 170, A.s, 17, 16);
  c(5, 187, 374, 18, S.m); c(5, 187, 374, 2, S.hl); qD(p, 5, 189, 374, 2, S.hl); c(5, 201, 374, 4, S.s); qD(p, 5, 199, 374, 2, S.s); c(5, 205, 374, 1, A.ol);
  c(5, 206, 374, 3, A.l); qD(p, 5, 209, 374, 3, A.l);
  for (let y = 222; y < 384; y += 20) for (let x = 20 + (((y - 222) / 20) & 1) * 20; x < 366; x += 40) { c(x, y, 1, 1, A.d); c(x - 1, y - 1, 1, 1, A.l); qD(p, x - 6, y + 2, 13, 1, A.s); }
  [96, 192, 288].forEach((fx, i) => { for (let y = 214; y < 396; y++) { const xx = fx + Math.round(Math.sin(y / 23 + i) * 3); c(xx, y, 1, 1, A.s); if (!(y & 1)) c(xx + 1, y, 1, 1, A.l); } });
  c(5, 206, 6, 196, A.l); qD(p, 11, 206, 2, 196, A.l); c(371, 206, 8, 196, A.s); qD(p, 369, 206, 2, 196, A.s);
  c(5, 390, 374, 14, A.s); qD(p, 5, 385, 374, 5, A.s); c(5, 402, 374, 3, A.d);
  for (let x = 5; x < 379; x++) { const wv = Math.round(Math.sin(x / 9) * 1.5); if (wv > 0) c(x, 405, 1, wv, A.d); }
  // 발판
  qWood(p, 0, 398, 384, 30, B, 7); c(1, 399, 382, 1, B.hl); c(180, 408, 24, 8, K.ol); c(181, 409, 22, 6, K.m); c(181, 409, 22, 1, K.hl);
  [6, 356].forEach(x => { c(x, 428, 22, 12, B.ol); c(x + 1, 428, 20, 11, B.s); });
  return true;
}
(function () {
  const set = (k, fn, dirs) => { if (FURN[k]) FURN[k].drawQ = (p, t, C, dir) => (dirs.includes(dir || 0) ? fn(p, t, C, dir) : false); };
  set('nstand', NSTANDQ, [0, 1, 2, 3]); set('lamp', LAMPQ, [0, 1, 2, 3]); set('chair', CHAIRQ, [0]); set('desk', DESKQ, [0]); set('shelf', SHELFQ, [0]);
})();

/* ================= 침대 (가는 검은 선 · 천 주름 · 디더 음영) ================= */
function qFab(hex) { hex = (hex || '#f6c6d2').toLowerCase(); const key = 'f' + hex; if (QR_CACHE[key]) return QR_CACHE[key];
  const n = parseInt(hex.slice(1), 16), [h, s0, l] = st2Rgb2Hsl(n >> 16 & 255, n >> 8 & 255, n & 255), cl = v => Math.max(0, Math.min(1, v));
  const f = (dl, ds, dh) => { const [r, g, b] = st2Hsl2Rgb((h + (dh || 0) + 1) % 1, cl(s0 + ds), cl(l + dl)); return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''); };
  return QR_CACHE[key] = { hl: f(.06, -.05), l: f(.03, -.02), m: f(0, 0), s: f(-.085, .08, -.01), d: f(-.17, .1, -.02), ol: QK }; }
const QK = '#2b1d20', QB4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/* 밝기 v(0~1) → 5단 색을 4×4 디더로 섞기 */
function qTone(R, v, x, y) { const T = [R.d, R.s, R.m, R.l, R.hl], f = Math.max(0, Math.min(.999, v)) * 4, i = Math.floor(f), th = (QB4[y & 3][x & 3] + .5) / 16; return T[Math.min(4, i + (f - i > th ? 1 : 0))]; }
/* 모양 채우기: inside(x,y) 안쪽을 col(x,y)로, 바깥과 닿는 1px은 선 */
function qFill(p, x0, y0, w, h, inside, col, line) { const M = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x0 + x, y0 + y)) M[y * w + x] = 1;
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && M[y * w + x];
  for (let y = 0; y < h; y++) { let run = -1, rc = null; const flush = xe => { if (run >= 0) p.c(x0 + run, y0 + y, xe - run, 1, rc); run = -1; };
    for (let x = 0; x <= w; x++) { let c = null; if (x < w && M[y * w + x]) c = (line !== null && (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1))) ? (typeof line === 'function' ? line(x0 + x, y0 + y) : line || QK) : col(x0 + x, y0 + y); if (c !== rc) { flush(x); if (c) { run = x; rc = c; } } }
    flush(w); } }
const qLine = (p, pts, col) => { for (let i = 1; i < pts.length; i++) p.ln(Math.round(pts[i - 1][0]), Math.round(pts[i - 1][1]), Math.round(pts[i][0]), Math.round(pts[i][1]), col || QK); };
/* 주름: 시작점에서 휘어 내려가는 가는 선(군데군데 끊김) + 한쪽 그늘 디더 */
function qFold(p, x, y, len, bend, R, seed, inside) { let px = x, gap = hsh(seed, 3) % 3;
  for (let i = 0; i < len; i++) { const t = i / len, xx = Math.round(x + Math.sin(t * 2.6 + seed) * bend * t), yy = y + i; if (inside && !inside(xx, yy)) break;
    if ((i + gap * 7) % 41 < 34 || t < .5) p.c(xx, yy, 1, 1, t > .82 ? R.s : QK);
    for (let k = 1; k <= 3; k++) if (((xx + k + yy) & 1) === 0 || k === 1) { if (!inside || inside(xx + k, yy)) p.c(xx + k, yy, 1, 1, k === 1 ? R.s : R.m === R.s ? R.d : R.s); }
    if (!inside || inside(xx - 1, yy)) p.c(xx - 1, yy, 1, 1, R.l); px = xx; } }
/* 어두운 나무 판 (위 빛줄 + 결 대시) */
function qPlank(p, x, y, w, h, B, seed) { p.c(x, y, w, h, QK); p.c(x + 1, y + 1, w - 2, h - 2, B.m); p.c(x + 1, y + 1, w - 2, 1, B.hl); p.c(x + 1, y + 2, w - 2, 1, B.l);
  if (h > 8) { p.c(x + 1, y + h - 3, w - 2, 2, B.s); qD(p, x + 1, y + h - 4, w - 2, 1, B.s); }
  for (let i = 0; i < Math.round(w * h / 260); i++) { const gw = 8 + hsh(i, seed) % 22, gx = x + 3 + hsh(seed, i * 7) % Math.max(1, w - gw - 6), gy = y + 5 + hsh(i * 3, seed + 1) % Math.max(1, h - 10); p.c(gx, gy, gw, 1, i % 3 ? B.d : B.l); } }
function qPost(p, x, y, w, h, B) { p.c(x, y, w, h, QK); p.c(x + 1, y + 1, w - 2, h - 2, B.m); p.c(x + 2, y + 1, 1, h - 2, B.hl); p.c(x + 3, y + 1, 1, h - 2, B.l); p.c(x + w - 3, y + 1, 2, h - 2, B.s); }
function qFinial(p, cx, cy, r, B) { p.el(cx, cy, r + 1, r + 1, QK); p.el(cx, cy, r, r, B.m); p.el(cx - 1, cy - 1, Math.max(1, r - 2), Math.max(1, r - 2), B.l); p.c(cx - (r >> 1), cy - (r >> 1), 2, 1, B.hl); }
/* 곡선 (2차 베지어) 가는 선 */
function qCurve(p, x0, y0, cx, cy, x1, y1, col, from, to) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4) + 2; let lx = null, ly = null;
  for (let i = Math.round(n * (from || 0)); i <= Math.round(n * (to == null ? 1 : to)); i++) { const t = i / n, x = Math.round((1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1), y = Math.round((1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1); if (x !== lx || y !== ly) p.c(x, y, 1, 1, col || QK); lx = x; ly = y; } }
/* 부드러운 덩어리 그늘 (이불의 불룩한 곳) */
const qBlobs = (seed, n, x, y, w, h) => Array.from({ length: n }, (_, i) => [x + hsh(i, seed) % w, y + hsh(seed, i * 3) % h, 18 + hsh(i * 7, seed) % 34, 8 + hsh(seed + 5, i) % 16]);
const qBlobV = (B, X, Y) => { let v = 0; for (const [bx, by, rx, ry] of B) { const d = ((X - bx) / rx) ** 2 + ((Y - by) / ry) ** 2; if (d < 1) v = Math.max(v, 1 - d); } return v; };
/* 베개: 네 귀가 살짝 뾰족한 둥근 모양 · 가장자리 물결 · 아래 왼쪽 회색 그늘 · 주름 곡선 */
function qPillow(p, x, y, w, h, S, seed) {
  const ins = (X, Y) => { const u = (X - x) / w * 2 - 1, v = (Y - y) / h * 2 - 1, a = Math.atan2(v, u), wob = 1 + .045 * Math.sin(a * 7 + seed) + .025 * Math.sin(a * 13 + seed * 2);
    const ear = Math.abs(u) > .78 && Math.abs(v) > .62 ? .38 : 0; return Math.pow(Math.abs(u), 3.2) + Math.pow(Math.abs(v), 2.6) < wob + ear * (Math.abs(u) - .78) * 3; };
  const bl = qBlobs(seed + 40, 3, x + w * .1, y + h * .45, w * .5, h * .4);
  qFill(p, x - 6, y - 6, w + 12, h + 12, ins, (X, Y) => { const u = (X - x) / w, v = (Y - y) / h; return qTone(S, .86 - v * .3 - Math.max(0, .25 - u) * .6 - qBlobV(bl, X, Y) * .18 + (u > .6 && v < .5 ? .1 : 0), X, Y); });
  qCurve(p, x + w * .2, y + h * .78, x + w * .32, y + h * .55, x + w * .46, y + h * .62, S.s); qCurve(p, x + w * .55, y + h * .2, x + w * .62, y + h * .34, x + w * .58, y + h * .48, S.s, 0, .7);
  qCurve(p, x + w * .06, y + h * .2, x + w * .1, y + h * .5, x + w * .05, y + h * .8, QK, .15, .45);
}
/* 이불: 물결진 윗단 · 불룩한 그늘 · 곡선 주름 · 물결 밑단 (옆 · 밑은 회색 선, 윗단은 검은 선) */
function qBlanket(p, x, y, w, h, A, S, seed, o) { o = o || {};
  const top = X => y + Math.round(3 * Math.sin((X - x) / 23 + seed) + 2 * Math.sin((X - x) / 9 + seed * 2)), hem = X => y + h - 4 + Math.round(Math.sin((X - x) / 11 + seed) * 2 + Math.sin((X - x) / 29) * 2);
  const ins = (X, Y) => X >= x + Math.round(Math.sin(Y / 31 + seed) * 3 + Math.sin(Y / 11) * 1) && X < x + w - Math.round(Math.sin(Y / 27 + seed) * 3 + Math.sin(Y / 9) * 1) && Y >= top(X) && Y < hem(X);
  const bl = qBlobs(seed, Math.round(w * h / 9000) + 2, x, y + 16, w, h - 30).map(b => [b[0], b[1], b[2] * 1.4, b[3] * .6]);
  qFill(p, x - 4, y - 8, w + 8, h + 16, ins, (X, Y) => { const u = (X - x) / w, v = (Y - y) / h; let L = .74 - v * .16 - Math.max(0, u - .84) * 1.6 - Math.max(0, .1 - u) * 1.4 - qBlobV(bl, X, Y) * .16; if (Y > hem(X) - 12) L -= .2; if (Y < top(X) + 4) L += .12; return qTone(A, L, X, Y); },
    (X, Y) => Y < top(X) + 2 ? QK : A.d);
  if (o.fold) { const fh = o.fold; qFill(p, x - 4, y - 8, w + 8, fh + 10, (X, Y) => ins(X, Y) && Y < top(X) + fh, (X, Y) => qTone(S, Y - top(X) < 3 ? .95 : Y - top(X) > fh - 6 ? .45 : .75, X, Y), (X, Y) => Y < top(X) + 2 || Y >= top(X) + fh - 1 ? QK : S.d); }
  const n = Math.max(2, Math.round(w / 60)); for (let i = 0; i < n; i++) { const fx = x + w * (i + .5) / n + (hsh(i, seed) % 24) - 12, fy = y + (o.fold || 0) + 10 + hsh(seed, i) % 30, L = 24 + hsh(i, seed + 2) % 50, bend = (hsh(i, seed + 3) % 2 ? 1 : -1) * (8 + hsh(i, 9) % 14);
    qCurve(p, fx, fy, fx + bend, fy + L * .5, fx + bend * .3, fy + L, i % 2 ? QK : A.s, 0, .8); qCurve(p, fx + 1, fy + 2, fx + bend + 1, fy + L * .5 + 2, fx + bend * .3 + 1, fy + L, A.s, .1, .9); }
}

const NBED = {
  /* 앞 (W 폭: 3칸 384 · 2칸 256), 높이 440 */
  front(p, C, back, W) { const A = qFab(C.a.t), B = qr(C.b.t), S = qFab(C.c.t); W = W || 384; const m = W / 2;
    const HB_BL = qBlobs(3, 6, 20, 30, W - 40, 90);
    if (!back) {   // 머리판: 위 장식 가로대(끝이 말린) + 판 + 홈
      const bot = 128; qFill(p, 14, 28, W - 28, bot - 28, (X, Y) => X >= 14 + (Y > 100 ? 0 : 2) && X < W - 14 - (Y > 100 ? 0 : 2) && Y >= 30 && Y < bot, (X, Y) => qTone(B, .5 + qBlobV(HB_BL, X, Y) * -.08, X, Y), QK);
      p.c(40, 46, W - 80, 1, QK); p.c(40, 47, W - 80, 1, B.l); [[30], [W - 31]].forEach(([x]) => { p.c(x, 50, 1, 70, QK); p.c(x + 1, 50, 1, 70, B.l); });
      const cy = X => 20 + Math.round(Math.sin((X - 6) / (W - 12) * Math.PI) * -3);
      qFill(p, 0, 8, W, 26, (X, Y) => { const e = Math.min(X, W - 1 - X); return Y >= cy(X) - (e < 12 ? Math.round(4 - Math.abs(e - 6) * .7) : 0) && Y < 32 && X >= 2 && X < W - 2; }, (X, Y) => Y - cy(X) < 3 ? B.hl : Y > 27 ? B.s : B.l, QK);
      [[8], [W - 9]].forEach(([x]) => { qCurve(p, x, 30, x + (x < m ? -6 : 6), 22, x, 16); });
    }
    // 프레임 옆 · 매트리스
    p.c(8, 100, W - 16, 300, QK); p.c(9, 100, W - 18, 299, B.s); qD(p, 9, 100, 4, 299, B.m);
    p.c(20, back ? 140 : 104, W - 40, back ? 224 : 270, QK); p.c(21, back ? 141 : 105, W - 42, back ? 222 : 268, S.m); p.c(21, back ? 141 : 105, W - 42, 2, S.hl);
    if (!back) { const pw = (W - 56) / 2; qPillow(p, 26, 104, pw, 84, S, 1); qPillow(p, 30 + pw, 104, pw, 84, S, 2); }
    // 이불
    const ty = back ? 152 : 180; qBlanket(p, 2, ty, W - 4, 398 - ty + 14, A, S, 3, {});
    if (back) { qPlank(p, 0, 96, W, 52, B, 9); [[0], [W - 24]].forEach(([x]) => { qPost(p, x, 92, 24, 60, B); qFinial(p, x + 12, 92, 9, B); }); }
    // 발판
    if (!back) { qPlank(p, 0, 396, W, 32, B, 5); [[6], [W - 28]].forEach(([x]) => { p.c(x, 428, 22, 12, QK); p.c(x + 1, 428, 20, 11, B.s); }); }
    if (back) {   // 뒤에서 본 높은 머리판 (세로 살)
      qFill(p, 10, 300, W - 20, 136, (X, Y) => X >= 10 && X < W - 10 && Y >= 300 && Y < 436, (X, Y) => qTone(B, .4, X, Y));
      for (let x = 24; x < W - 30; x += 26) { p.c(x, 312, 22, 112, QK); p.c(x + 1, 313, 20, 110, B.m); p.c(x + 2, 313, 2, 110, B.l); p.c(x + 18, 313, 2, 110, B.s); }
      p.c(11, 301, W - 22, 2, B.hl); [[0], [W - 24]].forEach(([x]) => { qPost(p, x, 304, 24, 136, B); qFinial(p, x + 12, 304, 10, B); });
    }
    return true; },
  /* 옆 (머리 왼쪽) 384 × 300 */
  side(p, C) { const A = qFab(C.a.t), B = qr(C.b.t), S = qFab(C.c.t);
    p.c(20, 80, 344, 164, QK); p.c(21, 81, 342, 162, B.s);
    p.c(28, 68, 328, 164, QK); p.c(29, 69, 326, 162, S.m); p.c(29, 69, 326, 2, S.hl);
    qPillow(p, 34, 72, 84, 154, S, 4);
    const hem = X => 262 + Math.round(Math.sin(X / 12) * 3 + Math.sin(X / 31) * 2), L = 124, R = 372, topY = X => 60 + (X - L < 14 ? Math.round(14 - Math.sqrt(196 - (14 - (X - L)) ** 2)) : 0) + (R - X < 14 ? Math.round(14 - Math.sqrt(196 - (14 - (R - X)) ** 2)) : 0);
    const ins = (X, Y) => X >= L && X < R && Y >= topY(X) && Y < hem(X);
    qFill(p, L, 56, R - L, 214, ins, (X, Y) => { const top = Y < 224; let v = top ? .72 - (Y - 60) / 164 * .2 : .46 - (Y - 224) / 40 * .3; if (Y < 66) v = .95; if (Math.abs(Y - 224) < 2) v = .25; return qTone(A, v + Math.sin(X / 19) * .04, X, Y); });
    for (let X = L + 2; X < R - 2; X++) p.c(X, 224 + Math.round(Math.sin(X / 21) * 2), 1, 1, QK);
    for (let i = 0; i < 7; i++) { const fx = L + 18 + i * 34 + hsh(i, 7) % 10; qCurve(p, fx, 228, fx + 6, 244, fx + 2, 258, i % 2 ? QK : A.s, 0, .85); }
    for (let i = 0; i < 5; i++) { const fx = L + 26 + i * 46; qCurve(p, fx, 92 + i * 9, fx + 30, 96 + i * 9, fx + 38, 124 + i * 9, i % 2 ? A.s : QK, .1, .8); }
    // 흰 접힘 (머리 쪽)
    qFill(p, L - 6, 58, 34, 196, (X, Y) => X >= L - 4 + Math.round(Math.sin(Y / 16) * 2) && X < L + 26 + Math.round(Math.sin(Y / 13 + 2) * 2) && Y >= 58 + Math.min(10, Math.abs(X - L - 10)) * 0 && Y < 252, (X, Y) => qTone(S, .75 - (X - L) / 60, X, Y));
    qPlank(p, 20, 240, 344, 40, B, 31); [[28], [340]].forEach(([x]) => { p.c(x, 280, 16, 20, QK); p.c(x + 1, 280, 14, 19, B.s); });
    qPost(p, 0, 0, 36, 292, B); qFinial(p, 18, 2, 14, B); p.c(4, 80, 28, 1, B.d); p.c(4, 160, 28, 1, B.d);
    qPost(p, 352, 104, 32, 188, B); qFinial(p, 368, 104, 12, B);
    return true; },
};
/* 작은 침대 (128 × 416, 양옆으로 12씩 넘침) */
function SBEDQ(p, t, C) { const A = qFab(C.a.t), B = qr(C.b.t), S = qFab(C.c.t);
  const top = X => 2 + Math.round(30 * Math.pow((X - 64) / 76, 2));
  qFill(p, -12, 0, 152, 82, (X, Y) => X >= -12 && X < 140 && Y >= top(X) && Y < 80, (X, Y) => { const d = Y - top(X); return d < 2 ? B.hl : d < 4 ? B.l : B.m; });
  qFill(p, 8, 20, 112, 50, (X, Y) => X >= 8 && X < 120 && Y >= top(X) + 18 && Y < 68, (X, Y) => qTone(B, .4, X, Y));
  qFinial(p, 64, 40, 7, B);
  p.c(-8, 64, 144, 316, QK); p.c(-7, 64, 142, 315, B.s);
  p.c(0, 68, 128, 300, QK); p.c(1, 69, 126, 298, S.m); p.c(1, 69, 126, 2, S.hl);
  qPillow(p, 8, 74, 112, 52, S, 5);
  qBlanket(p, -12, 140, 152, 246, A, S, 6, { fold: 20 });
  qPlank(p, -12, 368, 152, 40, B, 8); [[-8], [124]].forEach(([x]) => { p.c(x, 404, 16, 12, QK); p.c(x + 1, 404, 14, 11, B.s); });
  return true; }
/* 천개 침대 (384 × 600): 지붕 천 · 앞 가로대 · 걷어 묶은 앞 커튼 · 가운데 늘어진 장식 천 */
function CANOPYQ(p, t, C) { const A = qFab(C.a.t), B = qr(C.b.t), K = qr('#e6c690');
  NBED.front(p.sub(64, 152), Object.assign({}, C, { a: C.c }), false, 256);
  qFill(p, 20, 384, 344, 70, (X, Y) => X >= 20 && X < 364 && Y >= 384 && Y < 454, (X, Y) => ((X + Y) & 1) || Y > 420 ? null : 'rgba(30,10,20,.25)', null);
  // 지붕 천 (가장자리로 갈수록 디더로 어둡게 · 가운데 단추로 모이는 잔주름)
  qFill(p, 8, 20, 368, 364, (X, Y) => X >= 8 && X < 376 && Y >= 20 && Y < 384, (X, Y) => { const ex = Math.min(X - 8, 375 - X), ey = Math.min(Y - 20, 383 - Y), e = Math.min(ex, ey), a = Math.atan2(Y - 200, X - 192), r = Math.hypot(X - 192, (Y - 200) * 1.1);
    return qTone(A, .56 - Math.max(0, 40 - e) / 40 * .4 + Math.sin(a * 8) * .08 * Math.min(1, r / 90) - (r < 12 ? .15 : 0), X, Y); });
  p.el(192, 200, 7, 6, QK); p.el(192, 200, 6, 5, K.m); p.c(189, 197, 3, 2, K.hl);
  // 옆면 커튼 띠
  [[16, 1], [352, -1]].forEach(([x0, d]) => qFill(p, x0 - 4, 20, 24, 580, (X, Y) => { const w = 12 + Math.round((Math.sin(Y / 18) + 1) * 3); return Y >= 20 && Y < 596 && (d > 0 ? X >= x0 && X < x0 + w : X > x0 + 16 - w && X <= x0 + 16); },
    (X, Y) => qTone(A, .55 + Math.sin(Y / 18 + X / 4) * .18, X, Y)));
  // 기둥 · 가로대
  [8, 364].forEach(x => { qPost(p, x, 10, 12, 590, B); qFinial(p, x + 6, 8, 7, B); });
  qPlank(p, 0, 8, 384, 14, B, 2); qPlank(p, 0, 372, 384, 16, B, 3);
  // 앞 커튼: 가로대에서 묶은 곳까지 대각선으로 걷히고, 묶은 아래로는 바닥까지
  const closed = !!window.HI_CLOSED;
  [[0, 1], [1, -1]].forEach(([side]) => { const mir = X => side ? 383 - X : X;
    const edge = Y => closed ? 192 : Y < 500 ? (() => { const t = (Y - 388) / 112; return 20 + (1 - t) * (1 - t) * 168 + 2 * (1 - t) * t * 96 + t * t * 34; })() : 34 + (Y - 500) * .38 + Math.sin(Y / 9) * 1.5;
    const ins = (X, Y) => { const x = mir(X); return Y >= 388 && Y < 598 && x >= 20 && x < edge(Y) && !(Y > 494 && Y < 506 && x < 22); };
    qFill(p, side ? 192 : 20, 388, 172, 210, ins, (X, Y) => { const x = mir(X), e = edge(Y), u = (x - 20) / Math.max(1, e - 20); return qTone(A, .66 - u * .38 - (Y > 500 ? .08 : 0) + Math.sin(u * 11 + Y / 30) * .1, X, Y); });
    for (let i = 0; i < 6; i++) { const fx = 34 + i * (closed ? 28 : 26), tx = closed ? fx : 26 + i * 2; qLine(p, [[mir(fx), 392], [mir((fx + tx) / 2 + 8), 450], [mir(tx), 494]], i % 3 === 1 ? A.s : QK); }
    if (!closed) { for (let i = 0; i < 4; i++) qLine(p, [[mir(26 + i * 4), 508], [mir(30 + i * 9), 596]], i % 2 ? A.s : QK);
      p.c(side ? 383 - 48 : 18, 494, 30, 10, QK); p.c(side ? 383 - 47 : 19, 495, 28, 8, K.m); p.c(side ? 383 - 47 : 19, 495, 28, 2, K.hl); p.c(side ? 383 - 47 : 19, 501, 28, 1, K.s); }
  });
  // 가운데 늘어진 장식 천 (가로대 아래)
  qFill(p, 20, 386, 344, 44, (X, Y) => Y >= 386 && X >= 20 && X < 364 && Y < 388 + 10 + Math.round(26 * (1 - Math.pow((X - 192) / 172, 2))) - Math.round(Math.abs(Math.sin((X - 20) / 172 * Math.PI)) * 0), (X, Y) => qTone(A, .8 - (Y - 386) / 40 * .35, X, Y));
  for (let i = 1; i < 6; i++) { const fx = 20 + i * 57; qLine(p, [[fx, 390], [fx + (192 - fx) * .1, 398 + Math.round(18 * (1 - Math.pow((fx - 192) / 172, 2)))]], A.s); }
  return true; }
(function () {
  const set = (k, fn) => { if (FURN[k]) FURN[k].drawQ = fn; };
  // 침대 3종 새 그림은 쉬는 중 (HB가 직접 그린 그림을 씀). 다시 켜려면 아래 주석을 풀기
  // set('bed', (p, t, C, dir) => dir === 1 || dir === 3 ? NBED.side(p, C) : NBED.front(p, C, dir === 2, 384));
  // set('sbed', (p, t, C) => SBEDQ(p, t, C));
  // set('canopy', (p, t, C) => CANOPYQ(p, t, C));
})();
