/* ================= 🎎 토큰 + 옷 꾸미기 (지금은 KP 시험 단계) =================
   settings/avatar { open:false }   open 이 꺼져 있으면 KP 화면에서만 보이고 시험할 수 있음
   progress.avatar  { skin, eye, eyeCol, hair, hairCol, top, topCol, bottom, botCol, shoes, shoeCol, one, oneCol, hat, hatCol, acc, accCol }
   progress.wardrobe [ 'top:vest', 'w:<직접 만든 옷 id>', … ]   기본 무료 옷은 따로 안 적어도 가진 것
   wear/{id}  { name, slot, kind:'kp'|'pl', by, cost, sell, pics:{0,1,2}, at }   직접 만든 옷 (48×68 도트)
   avpos/{uid} { room, x, y, tx, ty, t0, dir, seen }   방 안에서 걷는 위치 (실시간)
   그림: 48×68 도트(큰 머리 SD), 방에서는 절반 크기(24×34)로 촘촘하게. 방향 0 앞 · 1 왼쪽 · 2 뒤 · 3 오른쪽(왼쪽 뒤집기)
============================================================================= */
let AVCFG = { open: false }, WEAR = [], AVPOS = [];
const AVU = 4, AVW = 64 * AVU, AVH = 72 * AVU;   // 토큰 도트 4배로 쪼갬: 설계 1칸(예전 도트) = 그림 4×4칸 · 예전 그림(64×72 · 128×144 · 48×68)은 정수배로 늘려서 씀
const avOn = () => !!AVCFG.open;   // 공개 전에는 비밀번호 시험실에서만 보임 (KP 화면에서도 다른 방엔 안 보임)
const SKINS = ['#fbe3cf', '#f6d2b4', '#ecc29e', '#d9a47c', '#b07a52', '#7a4e32'];
const AV_SLOTS = [['hair', '머리'], ['eye', '눈'], ['face', '얼굴'], ['top', '상의'], ['bottom', '하의'], ['one', '한 벌'], ['outer', '겉옷'], ['shoes', '신발'], ['hat', '모자'], ['acc', '액세서리']];
const AV_ITEMS = {
  hair: { bob: ['단발', 0, '#3a2418'], long: ['긴 생머리', 0, '#24160e'], braids: ['양갈래 땋기', 0, '#5a3a24'], short: ['짧은 머리', 0, '#2a1e18'], pony: ['포니테일', 0, '#8a5530'], bun: ['올림머리', 0, '#3a2418'], wavy: ['웨이브', 0, '#c89a5a'] },
  eye: { round: ['기본 눈', 0, '#3a2a20'], big: ['큰 눈', 0, '#3a2a20'], smile: ['반달 눈', 0, '#3a2a20'], sharp: ['날카로운 눈', 0, '#3a2a20'], droop: ['처진 눈', 0, '#3a2a20'] },   // 눈 (모두 공짜) + 자동 깜빡임
  top: { shirt: ['셔츠', 0, '#f4f0e6'], blouse: ['리본 블라우스', 0, '#f8f4ea'], vest: ['셔츠와 조끼', 40, '#5a3a2a'], yagasuri: ['화살깃 기모노', 60, '#8a3a6a'], gakuran: ['학생복 상의', 50, '#24242e'], knit: ['니트', 40, '#8a6a4a'] },
  bottom: { pants: ['바지', 0, '#3a3a44'], skirt: ['스커트', 0, '#3a4a6a'], hakama: ['하카마', 60, '#6a2a3a'], shorts: ['반바지', 30, '#6a5a4a'], long: ['롱스커트', 50, '#2e2a3a'] },
  one: { maid: ['메이드복', 90, '#2a2a34'], kimono: ['기모노', 120, '#a83a4a'], dress: ['드레스', 110, '#5a2a6a'], butler: ['연미복', 100, '#1e1e28'] },
  face: { blush: ['홍조', 0, '#f08a8a'], scar: ['흉터', 0, '#a8665a'] },   // 얼굴: 눈 다음·머리 아래, 피부 위에만 · 색은 기본으로 피부색에 맞춤
  outer: { cardigan: ['가디건', 40, '#c8a878'], blazer: ['재킷', 60, '#2e3448'], longcoat: ['긴 코트', 90, '#5a4636'], cape: ['망토', 70, '#4a2a3a'], coat: ['인버네스 코트', 100, '#5a4a3a'] },   // 겉옷: 원피스 위에 입으면 outerD 그림
  shoes: { shoes: ['구두', 0, '#3a2418'], boots: ['부츠', 40, '#5a3a24'], geta: ['게타', 30, '#a87a4a'], mary: ['메리제인', 40, '#24161e'] },
  hat: { fedora: ['중절모', 60, '#3a3030'], cap: ['학생모', 40, '#1e1e28'], ribbon: ['큰 리본', 30, '#c03050'], bonnet: ['헤드드레스', 40, '#f8f4ea'] },
  acc: { glasses: ['동그란 안경', 30, '#c8a040'], muffler: ['목도리', 40, '#a83a3a'], flower: ['꽃핀', 20, '#f08ab0'], monocle: ['외눈 안경', 40, '#c8a040'] }
};
/* KP가 연구실에서 추가한 기본템 · 바꾼 이름/가격 — avOv/_items { add:{부위:{id:{name,cost,col}}}, names:{부위:{id:이름}}, cost:{부위:{id:가격}} } */
const AV_ITEMS_BASE = JSON.parse(JSON.stringify(AV_ITEMS));
let AVX = {};
function avApplyX() { for (const sl in AV_ITEMS_BASE) { const cur = AV_ITEMS[sl]; Object.keys(cur).forEach(k => delete cur[k]); Object.entries(AV_ITEMS_BASE[sl]).forEach(([k, v]) => { cur[k] = v.slice(); });
  Object.entries((AVX.add || {})[sl] || {}).forEach(([k, v]) => { cur[k] = [v.name || '새 템', v.cost | 0, v.col || '#888888', 1]; });   // 넷째 칸 1 = 추가한 템
  Object.entries((AVX.names || {})[sl] || {}).forEach(([k, n]) => { if (cur[k] && n) cur[k][0] = n; }); Object.entries((AVX.cost || {})[sl] || {}).forEach(([k, c]) => { if (cur[k]) cur[k][1] = c | 0; }); } }
const AV_DEF = { skin: SKINS[0], eye: 'round', eyeCol: '#3a2a20', hair: 'bob', hairCol: '#3a2418', top: 'shirt', topCol: '#f4f0e6', bottom: 'pants', botCol: '#3a3a44', shoes: 'shoes', shoeCol: '#3a2418', one: '', oneCol: '', outer: '', outerCol: '', face: '', faceCol: '', hat: '', hatCol: '', acc: '', accCol: '' };
const avCfgOf = p => { if (!p || !p.avatar) return null; const c = Object.assign({}, AV_DEF, p.avatar); if (c.one === 'coat') { c.outer = 'coat'; c.outerCol = c.oneCol; c.one = ''; } return c; };   // 인버네스 코트: 한 벌 → 겉옷
const avOwns = (p, slot, id) => { if (!id) return true; if (id.startsWith('w:')) return (p.wardrobe || []).includes(id) || avTitleWear(p).includes(id) || (WEAR.find(w => 'w:' + w.id === id) || {}).by === (p === P ? ME.uid : p.id); const it = (AV_ITEMS[slot] || {})[id]; return !!it && (it[1] === 0 || (p.wardrobe || []).includes(slot + ':' + id) || (slot === 'outer' && id === 'coat' && (p.wardrobe || []).includes('one:coat'))); };
function avTitleWear(p) { try { return (typeof KT !== 'undefined' ? KT : []).filter(d => d.wear && ktHas(p, d.id)).map(d => 'w:' + d.wear); } catch (e) { return []; } }

/* ---------- 그리기 (부위별 층 · KP가 덮어쓴 그림이 있으면 그걸로) ---------- */
let AV_SKIP = null;   // 밑그림 만들 때 뺄 층
let AVOV = {};   // avOv/{층 키} { pics:{0,1,2} }  층 키: body · eye:round · hairB:bob · hairF:bob · top:shirt …
const AVC = {};
const avView = dir => dir === 2 ? 2 : dir % 2 ? 1 : 0;
/* ===== 토큰 그림 — 캔버스 64×72. 설계 좌표는 예전 48×68 그대로 쓰고 (+8, +4) 옮겨 그림 =====
   HB 앞판 기준: 머리 17~42 · 목 43~45 · 몸통 46~55 · 팔 51~54 · 다리 56~60 · 발 61 · 머리숱 12~36 */
const AV_OX = 8, AV_OY = 4;
const AV_TOP = 17;
const AV_BODY_MAP = [   // 줄 17~61 · B 피부 · C 그늘
  '....................BBBBBBBB....................',
  '..................BBBBBBBBBBBB..................',
  '................BBBBBBBBBBBBBBBB................',
  '...............BBBBBBBBBBBBBBBBBB...............',
  '..............BBBBBBBBBBBBBBBBBBBB..............',
  '.............BBBBBBBBBBBBBBBBBBBBBB.............',
  '.............BBBBBBBBBBBBBBBBBBBBBB.............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '...........BBBBBBBBBBBBBBBBBBBBBBBBBB...........',
  '...........BBBBBBBBBBBBBBBBBBBBBBBBBB...........',
  '...........BBBBBBBBBBBBBBBBBBBBBBBBBB...........',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '............BBBBBBBBBBBBBBBBBBBBBBBB............',
  '.....................BBBBBB.....................',
  '.....................BBBBBB.....................',
  '.....................BBBBBB.....................',
  '....................BBBBBBBB....................',
  '..................BBBBBBBBBBBB..................',
  '.................BCBBBBBBBBBBCB.................',
  '.................BCBBBBBBBBBBCB.................',
  '.................BC.BBBBBBBB.CB.................',
  '.................BC.BBBBBBBB.CB.................',
  '.................BC.BBBBBBBB.CB.................',
  '.................BC.BBBBBBBB.CB.................',
  '.................BCBBBBBBBBBBCB.................',
  '.................BCBBBBBBBBBBCB.................',
  '....................BBB..BBB....................',
  '....................BBB..BBB....................',
  '....................BBB..BBB....................',
  '....................BBB..BBB....................',
  '....................BBB..BBB....................',
  '.....................CC..CC.....................'];
const AV_JAW = y => { const t = (y - 31) / 12.6; return t <= 0 ? 12 : t >= 1 ? 0 : 12 * Math.pow(1 - Math.pow(t, 2.3), .46); };   // 턱 반너비 (줄 31~43, 아래로 갈수록 갸름하게)
const AV_HEADW = y => y > 42 ? 0 : AV_JAW(y);
const AV_BALLF = { 13: 4, 14: 7, 15: 9, 16: 10, 17: 11, 18: 12, 19: 12, 20: 13, 21: 13, 22: 13, 23: 13, 24: 14, 25: 14, 26: 14, 27: 14, 28: 14, 29: 14, 30: 14, 31: 14, 32: 14, 33: 14, 34: 14, 35: 14, 36: 14 };
const AV_TROW = { 46: [20, 27], 47: [19, 28], 48: [19, 28], 49: [19, 28], 50: [20, 27], 51: [20, 27], 52: [20, 27], 53: [20, 27], 54: [19, 28], 55: [19, 28] };   // 어깨 → 허리 → 엉덩이
const AV_TROWS = { 46: [22, 25], 47: [21, 26], 48: [21, 26], 49: [21, 26], 50: [21, 25], 51: [21, 25], 52: [21, 25], 53: [21, 26], 54: [21, 26], 55: [21, 26] };
/* 걷기 8장면 (0 = 서기 · 그림은 예전 그대로)
   옆: 발이 앞뒤로 벌어졌다 모임(sx) · 앞으로 나가는 발은 들림(sl) · 팔은 발과 반대로(ax)
   앞 · 뒤: 발(fl)과 팔(fa)이 번갈아 오르내림 · b = 몸 들썩임 */
const AV_WALK = [{ sx: [0, 0], sl: [0, 0], ax: 0, fl: [0, 0], fa: [0, 0], b: 0 }].concat(Array.from({ length: 8 }, (_, i) => {
  const t = i / 8 * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), r = v => Math.round(v) || 0;
  return { sx: [r(-3 * c), r(3 * c)], sl: [n > .3 ? r(-1.4 * n) : 0, n < -.3 ? r(1.4 * n) : 0], ax: r(2 * c), fl: [n > .3 ? r(-1.7 * n) : 0, n < -.3 ? r(1.7 * n) : 0], fa: [n > .5 ? 0 : n < -.5 ? -1 : 0, n > .5 ? -1 : 0], b: Math.abs(n) > .8 ? -1 : 0 }; }));
function avP2(g, cfg, dir, step) {
  const R = (x, y, w, h, col) => { if (w <= 0 || h <= 0 || !col) return; g.fillStyle = col; g.fillRect((Math.round(x) + AV_OX) * AVU, (Math.round(y) + AV_OY) * AVU, Math.round(w) * AVU, Math.round(h) * AVU); };
  const H = (y, half, col, off) => R(24 - half + (off || 0), y, half * 2, 1, col);
  const M = (x, y, w, h, col) => { R(x, y, w, h, col); R(48 - x - w, y, w, h, col); };
  const view = dir === 2 ? 'back' : dir % 2 ? 'side' : 'front', side = view === 'side', W = AV_WALK[step] || AV_WALK[0], lift = 0;
  const P = { dir, step, R, H, M, RH: R, HH: H, MH: M, g, cfg, view, side, back: view === 'back', lift, of: 0, sk: ramp(cfg.skin),
    walk: W, legs: side ? [[(step ? 22 : 21) + W.sx[0], 3, W.sl[0], W.sx[0]], [(step ? 22 : 23) + W.sx[1], 3, W.sl[1], W.sx[1]]] : [[20, 3, W.fl[0], 0], [25, 3, W.fl[1], 0]] };
  // 다리 한 짝: 엉덩이에서 발 쪽으로 갈수록 벌어지게 한 줄씩 (n줄 · sh = 오른쪽 그늘색)
  P.leg = (i, n, col, sh) => { const [x, w, l, dx] = P.legs[i]; for (let k = 0; k < n + (n > 3 ? l : 0); k++) { const X = x - dx + Math.round(dx * Math.min(1, (k + 1) / 4)); R(X, 56 + k, w, 1, col); R(X + w - 1, 56 + k, 1, 1, sh); } };
  // 몸통 한 줄 (ex = 양옆으로 더)
  P.trow = (y, col, ex) => { ex = ex || 0; const t = (side ? AV_TROWS : AV_TROW)[Math.min(55, Math.max(46, y))]; R(t[0] - ex, y, t[1] - t[0] + 1 + ex * 2, 1, col); };
  P.torso = (col, y0, y1, ex) => { for (let y = y0; y <= y1; y++) P.trow(y, col, ex); };
  P.tw = () => side ? 4 : 6;
  // 소매: 팔(줄 47~55) 중 위에서 (n 1 = 반소매 · 기본 = 손목 · 4 = 손등). 앞·뒤는 x 17~18 / 29~30, 옆은 x 22~24
  P.arm = (col, n, wide) => { if (P.noArms) return; const k = n === 1 ? 3 : n === 4 ? 8 : 7, w0 = wide || 0, sh = ramp(col).f;
    for (let i = 0; i < k; i++) { const y = 47 + i; if (side) { const o = Math.round(W.ax * (i + 1) / 9); R(22 - w0 + o, y, 3 + w0, 1, col); R(24 + o, y, 1, 1, sh); } else [0, 1].forEach(q => { if (i >= k + W.fa[q]) return; const w = i ? w0 : 0; if (!i) R(q ? 29 : 18, y, 1, 1, col); else R(q ? 29 : 17 - w, y, 2 + w, 1, col); if (i) R(q ? 29 : 18, y, 1, 1, sh); }); } };
  return P;
}
function AV_BODY(P2) {
  const { R, H, M, sk, side, back, legs, lift } = P2, line = avOutHex(sk.t);
  const col = ch => ch === 'B' ? sk.t : ch === 'C' ? sk.f : ch === 'A' ? line : null;
  for (let h = 62; h < 88; h++) { const U2 = AVU / 2, y = h / 2 + .25, w = Math.round(AV_JAW(y) * 2), n = Math.round(AV_JAW(y + 1) * 2);   // 얼굴 아래쪽: 반 칸씩 둥글게
    const px = (a, b, c) => { P2.g.fillStyle = c; P2.g.fillRect((a + 48 + AV_OX * 2) * U2, (h + AV_OY * 2) * U2, (b - a) * U2, U2); }; if (!w) continue; px(-w, w, sk.t); if (!back && y > 38) { px(-w, -n, sk.f); if (!side) px(n, w, sk.f); } }
  AV_BODY_MAP.forEach((row, i) => { const y = AV_TOP + i; if (y > 55 || (side && y > 42) || (y > 30 && y < 43)) return;
    for (let x = 0; x < 48; x++) { let ch = row[x]; if (ch === '.' || (P2.walk.b + P2.walk.fa[0] + P2.walk.fa[1] && y >= 47 && (x < 19 || x > 28))) continue;   // 걸을 때 팔은 아래에서
      if (y <= 42 && (back || (side && x >= 24))) ch = 'B';   // 뒷모습·옆모습 뒤쪽은 볼 그늘 없음
      R(x, y, 1, 1, col(ch)); } });
  if (side) { R(22, 43, 4, 3, sk.t); for (let y = 46; y <= 55; y++) P2.trow(y, sk.t); for (let i = 0; i < 9; i++) { const o = Math.round(P2.walk.ax * (i + 1) / 9); R(22 + o, 47 + i, 3, 1, sk.t); R(24 + o, 47 + i, 1, 1, sk.f); } }
  else if (P2.walk.b + P2.walk.fa[0] + P2.walk.fa[1]) P2.walk.fa.forEach((a, i) => { R(i ? 29 : 18, 47, 1, 1, sk.t); R(i ? 29 : 17, 48, 2, 8 + a, sk.t); R(i ? 29 : 18, 48, 1, 8 + a, sk.f); });
  legs.forEach(([x, w, l], i) => { P2.leg(i, 5, sk.t, sk.f); R(x + (i ? 0 : 1), 61 + l, 2, 1, sk.f); });
}
const avOutHex = hex => { const o = avOutCol(...deHex(hex)); return deToHex(o[0], o[1], o[2]); };
/* 눈: 2×5 (위 1줄 속눈썹 + 눈동자 4줄) · HB 표시 위치 x 17~18 / 29~30, 줄 33~37 */
const AV_LASH = '#3a3a44';
function AV_EYE1(P2, eye, C, x, flip) {
  const { R } = P2, y = 33;
  const out = flip ? x + 2 : x - 1, x3 = flip ? x : x - 1, bl = P2.cfg && P2.cfg.blink;   // out: 눈꼬리 쪽 칸 · x3: 3칸짜리 눈 시작 · 깜빡일 땐 눈꼬리 점 생략
  if (eye === 'big') { R(x3, y, 3, 1, AV_LASH); R(x3, y + 1, 3, 4, C.t); if (!bl) { R(x3, y + 4, 3, 1, C.l); R(flip ? x + 1 : x - 1, y + 1, 1, 1, '#fdfbf6'); } }   // 크고 동그란 눈 + 반짝
  else if (eye === 'smile') { R(x, y + 2, 2, 1, AV_LASH); R(x - 1, y + 3, 1, 1, AV_LASH); R(x + 2, y + 3, 1, 1, AV_LASH); }   // 반달 ∩
  else if (eye === 'sharp') { R(x, y + 1, 2, 1, AV_LASH); if (!bl) R(out, y, 1, 1, AV_LASH); R(x, y + 2, 2, 3, C.t); }   // 눈꼬리 올라감
  else if (eye === 'droop') { R(x, y, 2, 1, AV_LASH); if (!bl) R(out, y + 1, 1, 1, AV_LASH); R(x, y + 1, 2, 4, C.t); }   // 눈꼬리 내려감
  else { R(x, y, 2, 1, AV_LASH); R(x, y + 1, 2, 4, C.t); }
}
function AV_FACE(P2, eye, C) {
  const { R, side } = P2, mouth = '#5a4448';
  if (side) { AV_EYE1(P2, eye, C, 16); R(15, 40, 2, 1, mouth); return; }
  AV_EYE1(P2, eye, C, 18, false); AV_EYE1(P2, eye, C, 28, true);
  R(23, 40, 2, 1, mouth);
}
/* 머리카락 (단색) */
function avStrand(R, x, y0, y1, w, col) { R(x, y0, w, y1 - y0, col); }
const AV_BANGF = [36, 33, 32, 31, 32, 32, 31, 30, 29, 30, 31, 30, 31, 32, 31, 32, 33, 36];   // x 15~33 앞머리 끝(포함 안 함) — 옆은 길고 가운데는 짧게 갈라짐
const AV_BANGS = [31, 32, 32, 31, 32, 33, 33, 32, 33, 34, 35, 36, 38, 40];   // 옆모습 앞머리 끝 (x 10~23) — 귀 쪽으로 둥글게 내려옴
const AV_LOCK = { bob: 46, long: 50, wavy: 50, short: 39, braids: 41, pony: 41, bun: 41 };
function avLockRows(to) { const r = []; for (let y = 34; y <= to; y++) { const t = to - y; r.push([y, t < 1 ? 12 : t < 3 ? 11 : 10, t < 1 ? 13 : t < 3 ? 14 : 15]); } return r; }
const AVH_HAIR = {
  back(P2, h, C) { const { R, H, side, back } = P2;
    if (h === 'long' || h === 'wavy') { const x0 = side ? 22 : 9; R(x0, 30, 39 - x0, 22, C.t); for (let x = x0; x < 39; x++) R(x, 52, 1, [2, 3, 3, 1][(x - x0) % 4], C.t);
      if (h === 'wavy') for (let y = 34; y < 54; y += 5) { R(x0 - 1, y, 1, 3, C.t); R(39, y + 2, 1, 3, C.t); } }
    if (h === 'braids') (side ? [34] : [6, 36]).forEach(x => { for (let y = 37; y < 58; y += 3) { R(x + 1, y, 4, 3, C.t); R(x, y + 1, 6, 1, C.t); R(x + 1, y + 2, 4, 1, C.f); } R(x + 1, 58, 4, 2, '#c03050'); R(x + 2, 60, 2, 2, C.t); });
    if (h === 'pony' && (back || side)) { const x = side ? 36 : 20; R(x, 16, 8, 26, C.t); R(x + 1, 42, 6, 3, C.t); R(x + 2, 45, 4, 2, C.t); R(x, 16, 1, 26, C.f); }
  },
  front(P2, h, C) { const { R, H, M, side, back } = P2, to = AV_LOCK[h] || 46;
    for (let y = 13; y <= 36; y++) { const hw = AV_BALLF[y]; for (let x = 24 - hw; x < 24 + hw; x++) {
      let on = true;
      if (back) on = true;
      else if (side) on = !(x < 24 && y >= AV_BANGS[Math.max(0, x - 10)]);
      else { const inWin = x >= 15 && x < 33; on = !(inWin && y >= AV_BANGF[x - 15]); }
      if (on) R(x, y, 1, 1, C.t); } }
    if (back) { for (let y = 37; y <= Math.min(Math.max(to, 43), 47); y++) H(y, Math.round(Math.max(8, 14 - Math.max(0, y - 40) * 1.4)), C.t);
      if (h === 'pony') { R(20, 20, 8, 22, C.t); R(21, 42, 6, 3, C.t); R(22, 45, 4, 2, C.t); R(21, 20, 6, 2, '#c03050'); }
      if (h === 'bun') { for (let y = 6; y < 13; y++) H(y, [3, 5, 6, 6, 6, 6, 5][y - 6], C.t); }
      return; }
    if (side) { const end = Math.max(to, 43); for (let y = 37; y <= end; y++) { const hr = y <= 42 ? 24 + Math.ceil(AV_HEADW(y)) + 1 : 0, lr = y <= to ? 38 - Math.max(0, y - to + 3) * 2 : 0; R(23, y, Math.max(hr, lr) - 23, 1, C.t); } }
    else avLockRows(to).forEach(([y, a, b]) => M(a, y, b - a, 1, C.t));
    if (h === 'bun') { for (let y = 6; y < 13; y++) H(y, [3, 5, 6, 6, 6, 6, 5][y - 6], C.t); R(22, 8, 2, 1, C.l); }
    if (h === 'pony' && !side) { R(37, 16, 5, 13, C.t); R(38, 29, 3, 2, C.t); R(37, 17, 2, 3, '#c03050'); }
    if (h === 'pony' && side) R(36, 18, 3, 3, '#c03050');
  }
};
/* 옷 — 몸통 46~55 (허리 53) · 소매 P2.arm(줄 51~53) · 다리 P2.legs(56~60) */
const AV_DRAW = {
  shoes(P2, s, C) { const { R, legs } = P2; legs.forEach(([x, w, l], i) => { const o = i ? 0 : -1;
    if (s === 'boots') { R(x, 57 + l, w, 2, C.t); R(x + w - 1, 57 + l, 1, 2, C.f); R(x + o, 59 + l, w + 1, 3, C.d); R(x, 57 + l, 1, 1, C.l); }
    else if (s === 'geta') { R(x, 60 + l, w, 1, '#c03050'); R(x + o, 61 + l, w + 1, 1, C.t); R(x + o, 62 + l, 1, 1, C.d); R(x + o + w, 62 + l, 1, 1, C.d); }
    else if (s === 'mary') { R(x, 58 + l, w, 2, '#f8f4ea'); R(x + o, 60 + l, w + 1, 2, C.t); R(x + o, 60 + l, w + 1, 1, C.l); }
    else { R(x + o, 59 + l, w + 1, 3, C.t); R(x + o, 59 + l, w + 1, 1, C.l); } }); },
  bottom(P2, b, C) { const { R, H, legs, side } = P2, sk = r => side ? r - 2 : r;
    if (b === 'pants' || b === 'shorts') { P2.torso(C.t, 52, 55); P2.trow(52, C.d); const n = b === 'pants' ? 4 : 1; [0, 1].forEach(i => P2.leg(i, n, C.t, C.f)); }
    else if (b === 'skirt') { [7, 7, 7, 8, 8, 8, 9].forEach((h, i) => H(52 + i, sk(h), C.t)); H(58, sk(9), C.f); if (!side) for (let x = 17; x < 32; x += 3) R(x, 54, 1, 4, C.f); }
    else { [7, 7, 7, 8, 8, 8, 8, 9, 9].forEach((h, i) => H(52 + i, sk(h), C.t)); H(60, sk(9), C.f); if (!side) for (let x = 17; x < 32; x += 3) R(x, 54, 1, 6, C.f);
      if (b === 'hakama') { P2.trow(52, C.d); P2.trow(53, C.d); if (!side) H(51, 4, '#f4e6c8'); } } },
  top(P2, t, C) { const { R, H, M, side, back } = P2, front = !back && !side;
    const body = col => P2.torso(col, 46, 51);
    if (['shirt', 'blouse', 'knit', 'gakuran'].includes(t)) { body(C.t); P2.arm(C.t); }
    if (t === 'shirt' && front) { R(20, 46, 3, 1, C.L); R(25, 46, 3, 1, C.L); R(23, 47, 2, 5, C.l); R(24, 47, 1, 5, C.f); R(21, 47, 2, 1, C.f); R(25, 47, 2, 1, C.f); }
    if (t === 'blouse' && front) { R(21, 46, 6, 2, '#c03050'); R(22, 46, 4, 2, '#a02040'); R(21, 48, 2, 2, '#c03050'); R(25, 48, 2, 2, '#c03050'); }
    if (t === 'knit') { for (let y = 48; y < 53; y += 2) P2.trow(y, C.l); if (!back) H(46, 3, C.d); }
    if (t === 'gakuran') { H(46, 4, C.d); if (front) { R(23, 47, 2, 6, C.d); [48, 50, 52].forEach(y => R(23, y, 2, 1, '#e0b050')); } }
    if (t === 'vest') { body('#f4f0e6'); P2.arm('#f4f0e6'); P2.torso(C.t, 48, 51); if (front) { R(21, 46, 6, 4, '#f4f0e6'); R(23, 47, 2, 5, '#5a2a3a'); } }
    if (t === 'yagasuri') { body(C.t); P2.arm(C.t, 3, 1); for (let y = 47; y < 53; y += 3) for (let x = side ? 21 : 20 + (y % 2 ? 2 : 0); x < (side ? 27 : 28); x += 4) { R(x, y, 1, 2, C.L); R(x + 1, y + 1, 1, 1, C.L); } if (front) { R(21, 46, 1, 3, '#f4f0e6'); R(26, 46, 1, 3, '#f4f0e6'); } } },
  one(P2, o, C) { const { R, H, M, side, back, legs } = P2, front = !back && !side, na = P2.noArms;
    const body = col => P2.torso(col, 46, 52), sk = r => side ? r - 2 : r;
    const skirt = (col, rows) => rows.forEach((h, i) => H(52 + i, sk(h), col));
    if (o === 'maid') { skirt(C.t, [7, 7, 8, 8, 9, 9]); H(58, sk(9), C.f); body(C.t); P2.arm(C.t); if (!na) { if (side) R(21, 46, 6, 3, C.t); else M(16, 46, 4, 3, C.t); }
      if (!back) { for (let y = 48; y < 58; y++) H(y, side ? 2 : 3, '#f8f4ea', side ? -2 : 0); H(57, side ? 3 : 4, '#e8e0d0', side ? -2 : 0); if (front) { H(46, 3, '#f8f4ea'); R(22, 47, 4, 1, '#c03050'); } }
      else { R(20, 51, 8, 2, '#f8f4ea'); R(18, 49, 3, 3, '#f8f4ea'); R(27, 49, 3, 3, '#f8f4ea'); } }
    if (o === 'kimono') { skirt(C.t, [6, 6, 6, 6, 6, 7, 7, 7, 7]); body(C.t); P2.arm(C.t, 4, 1); if (!na) { if (side) R(20, 51, 5, 5, C.t); else M(14, 49, 4, 6, C.t); }
      P2.trow(49, '#e0b050'); P2.trow(50, '#c89030'); P2.trow(51, '#e0b050'); [[19, 55], [27, 57], [22, 59]].forEach(([x, y]) => (!side || (x > 20 && x < 27)) && R(x, y, 2, 2, C.L));
      if (front) { R(21, 46, 1, 3, '#f4f0e6'); R(26, 46, 1, 3, '#f4f0e6'); R(23, 52, 2, 9, C.f); } if (back) R(19, 48, 10, 5, '#e0b050'); }
    if (o === 'dress') { skirt(C.t, [7, 8, 9, 9, 10, 10]); H(58, sk(10), C.l); body(C.t); P2.arm(C.l, 1, 1); if (!side) for (let x = 16; x < 33; x += 4) R(x, 54, 1, 4, C.f); if (!back) H(46, 3, '#f8f4ea'); }
    if (o === 'coat') { body(C.t); P2.arm(C.t); skirt(C.t, [7, 7, 7, 8, 8, 8]); H(58, sk(8), C.f); for (let y = 46; y < 50; y++) H(y, side ? 6 : 8, C.l); H(49, side ? 6 : 8, C.f);
      if (front) { R(23, 50, 2, 8, C.d); R(26, 51, 2, 1, '#e0b050'); R(26, 54, 2, 1, '#e0b050'); } }
    if (o === 'butler') { [0, 1].forEach(i => P2.leg(i, 4, C.t, C.d)); body(C.t); P2.torso(C.t, 53, 55); P2.arm(C.t);
      if (!side) { R(19, 53, 2, 5, C.t); R(27, 53, 2, 5, C.t); } if (back) R(19, 53, 10, 5, C.t);
      if (front) { R(21, 46, 6, 5, '#f8f4ea'); R(21, 46, 6, 2, '#24242e'); R(23, 48, 2, 1, '#24242e'); R(20, 46, 1, 6, C.L); R(27, 46, 1, 6, C.L); R(23, 51, 2, 5, C.d); } } },
  face(P2, f, C) { const { R, side, back } = P2; if (back) return;
    if (f === 'blush') { if (side) { R(15, 38, 3, 1, C.t); R(16, 39, 1, 1, C.l); } else { R(16, 38, 3, 1, C.t); R(29, 38, 3, 1, C.t); R(17, 39, 1, 1, C.l); R(30, 39, 1, 1, C.l); } }
    if (f === 'scar') { const x = side ? 16 : 15; R(x, 36, 1, 1, C.d); R(x + 1, 37, 1, 1, C.d); R(x + 2, 38, 1, 1, C.d); R(x, 38, 1, 1, C.t); R(x + 2, 36, 1, 1, C.t); } },
  outer(P2, o, C, D) { const { R, H, M, side, back } = P2, front = !back && !side, sk = r => side ? r - 2 : r, T = side ? AV_TROWS : AV_TROW;
    const row = (y, col, gap) => { const t = T[Math.min(55, Math.max(46, y))]; if (!gap || !front) return R(t[0], y, t[1] - t[0] + 1, 1, col); R(t[0], y, gap[0] - t[0], 1, col); R(gap[1] + 1, y, t[1] - gap[1], 1, col); };
    const skirt = (y0, rows, col) => rows.forEach((h, i) => H(y0 + i, sk(h), col));
    if (o === 'cardigan') { for (let y = 46; y <= 55; y++) row(y, C.t, y === 46 ? [21, 26] : [22, 25]); P2.arm(C.t, 4);
      if (front) { R(21, 47, 1, 9, C.l); R(26, 47, 1, 9, C.l); } else if (side) R(20, 47, 1, 9, C.l);
      row(55, C.f, [22, 25]); if (!P2.noArms) { if (side) R(22, 54, 3, 1, C.f); else M(17, 54, 2, 1, C.f); } }
    if (o === 'blazer') { const V = { 46: [21, 26], 47: [22, 25], 48: [22, 25], 49: [23, 24] }; for (let y = 46; y <= 55; y++) row(y, C.t, V[y]); H(56, side ? 4 : 6, C.t); P2.arm(C.t, 4);
      if (front) { R(20, 46, 1, 3, C.d); R(27, 46, 1, 3, C.d); R(21, 49, 2, 1, C.d); R(25, 49, 2, 1, C.d); R(24, 50, 1, 7, C.f); R(23, 51, 1, 1, C.d); R(23, 53, 1, 1, C.d); R(18, 54, 3, 1, C.f); R(27, 54, 3, 1, C.f); }
      else if (side) { R(20, 46, 2, 3, C.d); R(21, 54, 3, 1, C.f); } else R(24, 53, 1, 4, C.f); H(56, side ? 4 : 6, C.f); }
    if (o === 'longcoat') { for (let y = 46; y <= 55; y++) row(y, C.t); P2.arm(C.t, 4); const sr = D ? [7, 8, 8, 9, 9, 10, 10, 10, 10] : [7, 7, 7, 8, 8, 8, 8], y0 = D ? 52 : 54; skirt(y0, sr, C.t); H(y0 + sr.length - 1, sk(sr[sr.length - 1]), C.f);
      for (let y = 46; y < 48; y++) H(y, side ? 6 : 8, C.l); H(48, side ? 5 : 7, C.f);
      if (front) { R(23, 50, 2, y0 + sr.length - 50, C.d); [50, 53].forEach(y => { R(21, y, 1, 1, C.d); R(26, y, 1, 1, C.d); }); } else if (back) R(24, 56, 1, y0 + sr.length - 56, C.f); else R(20, 50, 1, y0 + sr.length - 50, C.d); }
    if (o === 'cape') { const hw = [7, 8, 9, 9, 10, 10, 10, 10, 10]; hw.forEach((h, i) => H(46 + i, sk(h), C.t)); H(54, sk(10), C.f); H(46, sk(7), C.l);
      if (front) { R(24, 48, 1, 6, C.d); R(23, 46, 2, 2, '#e0b050'); } else for (let x = side ? 18 : 16; x < (side ? 30 : 33); x += 4) R(x, 49, 1, 5, C.f); }
    if (o === 'coat') { for (let y = 46; y <= 55; y++) row(y, C.t); P2.arm(C.t); const sr = D ? [8, 8, 9, 9, 10, 10, 10] : [7, 7, 7, 8, 8, 8]; skirt(52, sr, C.t); H(52 + sr.length, sk(sr[sr.length - 1]), C.f);
      for (let y = 46; y < 50; y++) H(y, side ? 6 : 8, C.l); H(49, side ? 6 : 8, C.f);
      if (front) { R(23, 50, 2, sr.length + 3, C.d); R(26, 51, 2, 1, '#e0b050'); R(26, 54, 2, 1, '#e0b050'); } } },
  hat(P2, h, C) { const { side, back } = P2, dn = h === 'fedora' || h === 'cap' ? 8 : 2, R = (x, y, w, hh, c) => P2.R(x, y + dn, w, hh, c), H = (y, hw, c, o) => P2.H(y + dn, hw, c, o);   // 모자는 머리에 눌러쓰게
    if (h === 'fedora') { H(11, 19, C.t); H(12, 17, C.d); for (let y = 2; y < 11; y++) H(y, y < 4 ? 9 : 11, C.t); H(8, 11, '#24161e'); H(9, 11, '#24161e'); R(16, 4, 5, 1, C.l); }
    if (h === 'cap') { for (let y = 3; y < 12; y++) H(y, y < 5 ? 13 : 16, C.t); H(3, 13, C.l); H(10, 16, C.d); if (!back) { if (side) R(4, 12, 11, 2, '#14141a'); else { H(12, 13, '#14141a'); H(13, 10, '#14141a'); } R(22, 5, 4, 4, '#e0b050'); } }
    if (h === 'ribbon') { const x = side ? 29 : 31; R(x - 6, 5, 6, 7, C.t); R(x + 1, 5, 6, 7, C.t); R(x - 1, 7, 3, 3, C.d); R(x - 6, 6, 2, 5, C.l); R(x - 3, 12, 2, 3, C.t); R(x + 2, 12, 2, 3, C.t); }
    if (h === 'bonnet') { const top = dx => { for (let y = 13; y < 26; y++) if ((AV_BALLF[y] || 0) > dx) return y; return 26; };   // 머리 윤곽을 따라 둥글게 두른 프릴 띠
      if (side) { for (let y = 13; y < 24; y++) { const w = y > 20 ? 3 : 4, x = 23 - (w >> 1); P2.R(x, y - 1, w, 1, C.t); if (y % 2) P2.R(x - 1, y - 1, 1, 1, C.t); } P2.R(21, 11, 5, 1, C.t); }
      else for (let x = 11; x < 37; x++) { const dx = x < 24 ? 23 - x : x - 24, y = top(dx); P2.R(x, y - 1, 1, back ? 2 : 3, C.t); if (x % 3) P2.R(x, y - 2, 1, 1, C.t); }
      if (!side && !back) { P2.R(20, 12, 3, 3, '#c03050'); P2.R(25, 12, 3, 3, '#c03050'); P2.R(23, 13, 2, 1, '#8a1c38'); } } },
  acc(P2, a, C) { const { R, H, M, side, back } = P2; if (back && a !== 'muffler') return;
    const ring = x => { R(x - 1, 32, 6, 1, C.t); R(x - 1, 39, 6, 1, C.t); R(x - 2, 33, 1, 6, C.t); R(x + 4, 33, 1, 6, C.t); R(x, 33, 2, 1, C.L); };
    if (a === 'glasses') { if (side) ring(15); else { ring(17); ring(27); R(22, 35, 4, 1, C.t); } }
    if (a === 'monocle') { const x = side ? 15 : 27; ring(x); R(x + 4, 39, 1, 8, C.d); }
    if (a === 'flower') { const x = side ? 32 : 12, y = 20; R(x - 1, y - 3, 3, 7, C.t); R(x - 3, y - 1, 7, 3, C.t); R(x, y, 1, 1, '#ffe27a'); R(x - 1, y - 2, 1, 1, C.L); }
    if (a === 'muffler') { const w = side ? 5 : 7; H(42, w, C.t); H(43, w, C.l); H(44, w, C.t); H(45, w, C.f); if (!back) { const x = side ? 17 : 26; R(x, 46, 3, 7, C.t); R(x, 52, 3, 1, C.f); } } }
};
/* 예전 크기 그림 → 몇 배로 늘려서 어디에: 64×72 계열(설계 1칸 = 1·2·4점)은 그대로 늘림, 48×68 계열은 가운데 아래(+8, +4) */
function avFit(fw, fh) { if (fw === AVW && fh === AVH) return { s: 1, ox: 0, oy: 0 };
  if (fw % 64 === 0 && AVW % fw === 0 && fh * (AVW / fw) === AVH) return { s: AVW / fw, ox: 0, oy: 0 };
  if (fw % 48 === 0 && (48 * AVU) % fw === 0) { const s = 48 * AVU / fw; if (fh * s === 68 * AVU) return { s, ox: AV_OX * AVU, oy: AV_OY * AVU }; }
  return null; }
/* 그림 붙이기: 예전 크기는 avFit대로 늘림. n장 세로 띠면 fi번째 장면만 */
function avPic(g, im, x, y, fi, n) {
  n = Math.max(1, n || 1); const fw = im.width, fh = Math.round(im.height / n), F = avFit(fw, fh), s = F ? F.s : 1;
  const ox = F ? F.ox : Math.round((AVW - fw) / 2), oy = F ? F.oy : AVH - fh, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  g.drawImage(im, 0, (fi || 0) * fh, fw, fh, (x || 0) + ox, (y || 0) + oy, fw * s, fh * s); g.imageSmoothingEnabled = sm;
}
/* 예전 크기(64×72 · 48×68) 그림을 지금 크기로 늘린 주소 (편집기·불러오기용) · n장 세로 띠도 장면마다 */
async function avToFull(url, n) { if (!url) return url; n = Math.max(1, n || 1); await avLoadUrls([url]); const im = cfImg(url); if (!im) return url; const fw = im.width, fh = Math.round(im.height / n);
  if (fw === AVW && fh === AVH) return url; if (!avFit(fw, fh)) return url;
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH * n; const g = c.getContext('2d'); for (let i = 0; i < n; i++) avPic(g, im, 0, i * AVH, i, n); return c.toDataURL('image/png'); }
/* 층 하나 그리기 (원래 그림 + 부드러운 명암). 명암은 ramp() 단계 색만 써서 색 바꾸기 · 편집기에서도 그대로 이어짐 */
function avDrawLayer(P2, key) {
  const k = key.split(':')[0]; if (k === 'eye' || k === 'face' || k === 'pose') return avDrawLayer0(P2, key);
  const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; const tg = t.getContext('2d', { willReadFrequently: true }), q = avP2(tg, P2.cfg, P2.dir, P2.step); q.noArms = P2.noArms; avDrawLayer0(q, key); avShade(tg, key, q); P2.g.drawImage(t, 0, 0);
}
function avShade(g, key, P2) {
  const W = 64, H = 72, d = g.getImageData(0, 0, AVW, AVH).data, N = new Array(W * H).fill(null), k = key.split(':')[0], hf = AVU >> 1, hairT = ramp(P2.cfg.hairCol || '#3a2418').t;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y * AVU + hf) * AVW + x * AVU + hf) * 4; if (d[i + 3] > 100) N[y * W + x] = deToHex(d[i], d[i + 1], d[i + 2]); }
  const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? null : N[y * W + x], long = P2.back && /^(long|wavy)$/.test(P2.cfg.hair);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const hex = N[y * W + x]; if (!hex) continue; const X = x - AV_OX, Y = y - AV_OY, C = ramp(hex); let col = hex;
    if (k === 'hairF' || k === 'hairB') { if (hex !== hairT) continue; const dk = hexHsl(hex)[2] < .19 ? C.o : C.f;   // 아주 어두운 머리는 그늘을 옅게 (새까맣게 뭉치지 않게)
      if (k === 'hairB' && !P2.back && P2.cfg.hair !== 'pony') col = dk;                                  // 몸 뒤로 늘어진 머리는 그늘
      else { const cx = P2.side ? 25 : 24, hw = AV_BALLF[Math.min(36, Math.max(13, Y))] || 16, u = (X + .5 - cx) / hw, v = u * 3.1 + .5;
        if (Y > 25 && Math.abs(v - Math.round(v)) * hw / 3.1 < .5 && Math.abs(u) < .9) col = dk;   // 결 (아래쪽만)
        const yb = 18 + Math.round(4 * u * u), j = [1, 1, 2, 2, 1, 1, 2][(X + 70) % 7]; if (k === 'hairF' && Math.abs(u) < .8 && Y >= yb && Y < yb + j) col = C.l;   // 윤기
        if (!(long && Y > 28) && (!at(x, y + 1) || (!at(x + 1, y) && Y > 20))) col = dk; } }
    else if (k === 'body') { if (Y >= 43 && Y <= 45) col = C.f; else if (!P2.back && Y === 38 && (P2.side ? X === 18 || X === 19 : X === 16 || X === 17 || X === 30 || X === 31)) col = avMix(hex, '#f07878', .3); }   // 목 그늘 · 옅은 볼
    else if (k !== 'hat' && k !== 'acc' && k !== 'shoes' && Y === 46) col = C.f;   // 턱 밑 그늘
    else if (!at(x + 1, y) && at(x - 1, y)) col = C.f;
    else if (k !== 'hat' && k !== 'acc' && k !== 'shoes' && !P2.side && X > 24 && X < 29 && Y > 48 && Y < 56 && !at(x + 2, y)) col = C.f;   // 몸통 오른쪽을 둥글게
    else if (!at(x - 1, y) && at(x + 2, y) && k !== 'acc') col = C.l;                            // 옷 · 소품: 오른쪽 가장자리만
    if (col !== hex) { g.fillStyle = col; g.fillRect(x * AVU, y * AVU, AVU, AVU); } }
}
function avDrawLayer0(P2, key) {
  const [k, id] = key.split(':'), c = P2.cfg;
  if (k === 'body') return AV_BODY(P2);
  if (k === 'pose') { const { R, sk, side } = P2; if (side) { R(13, 56, 11, 3, sk.t); R(13, 58, 11, 1, sk.f); R(12, 54, 2, 5, sk.t); } else { R(20, 56, 3, 3, sk.t); R(25, 56, 3, 3, sk.t); R(20, 59, 3, 1, sk.f); R(25, 59, 3, 1, sk.f); } return; }
  if (k === 'eye') return AV_FACE(P2, id, ramp(c.eyeCol || '#3a2a20'));
  if (k === 'hairB') return AVH_HAIR.back(P2, id, ramp(c.hairCol));
  if (k === 'hairF') return AVH_HAIR.front(P2, id, ramp(c.hairCol));
  if (k === 'outerD') return AV_DRAW.outer(P2, id, ramp(c.outerCol || (AV_ITEMS.outer[id] || [])[2] || '#888888'), 1);   // 원피스 위에 입은 겉옷
  if (k === 'face') return AV_DRAW.face(P2, id, ramp(avFaceCol(c, id)));
  const colKey = { top: 'topCol', bottom: 'botCol', one: 'oneCol', outer: 'outerCol', face: 'faceCol', shoes: 'shoeCol', hat: 'hatCol', acc: 'accCol' }[k];
  return AV_DRAW[k] && AV_DRAW[k](P2, id, ramp(c[colKey] || (AV_ITEMS[k][id] || [])[2] || '#888888'));
}
/* 층의 기본 색 (덮어쓴 그림의 색 바꾸기 기준) */
const avMix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
function avFaceCol(cfg, id) { if (cfg.faceCol) return cfg.faceCol; const base = (AV_ITEMS.face[id] || [])[2] || '#e08080';   // 자동: 피부색에 어울리게
  try { return avMix(cfg.skin || SKINS[0], base, .55); } catch (e) { return base; } }
function avLayerCol(key, cfg) {
  let [k, id] = key.split(':'); if (k === 'outerD') k = 'outer';
  if (k === 'body' || k === 'pose') return [SKINS[0], cfg.skin];
  if (k === 'eye') return [AV_ITEMS.eye[id] ? AV_ITEMS.eye[id][2] : '#3a2a20', cfg.eyeCol];
  if (k === 'face') return [(AV_ITEMS.face[id] || [])[2] || '#e08080', avFaceCol(cfg, id)];
  if (k === 'hairB' || k === 'hairF') return [AV_ITEMS.hair[id] ? AV_ITEMS.hair[id][2] : '#3a2418', cfg.hairCol];
  const colKey = { top: 'topCol', bottom: 'botCol', one: 'oneCol', outer: 'outerCol', face: 'faceCol', shoes: 'shoeCol', hat: 'hatCol', acc: 'accCol' }[k];
  return [(AV_ITEMS[k] && AV_ITEMS[k][id] || [])[2], cfg[colKey]];
}
const AVRC = {};
function avRecolor(url, from, to) {
  const im = cfImg(url); if (!im) return null; if (!from || !to || from.toLowerCase() === to.toLowerCase()) return im;
  const key = url.length + url.slice(-30) + from + to; if (AVRC[key]) return AVRC[key];
  const A = ramp(from), Bm = ramp(to), map = {}; ['L', 'l', 't', 'f', 'd', 'o'].forEach(q => { map[A[q].toLowerCase()] = deHex(Bm[q]); });
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const m = map[deToHex(p[i], p[i + 1], p[i + 2])]; if (m) { p[i] = m[0]; p[i + 1] = m[1]; p[i + 2] = m[2]; } }
  g.putImageData(d, 0, 0); return AVRC[key] = c;
}
/* 고친 몸에서 사라진 부분(원래 몸에는 있고 새 몸에는 없는 곳)과 그 둘레 3칸 → 옷도 지울 자리 */
const AVCUT = {};
function avBodyCut(vw, url) {
  const k = vw + '|' + url.length + url.slice(-40); if (AVCUT[k]) return AVCUT[k];
  const im = cfImg(url); if (!im) return null;
  const a = avLayerPng('body', vw, true).getContext('2d').getImageData(0, 0, AVW, AVH).data;
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const cg = c.getContext('2d'); avPic(cg, im, 0, 0, 0, ((AVOV.body || {}).n || {})[vw]); const b = cg.getImageData(0, 0, AVW, AVH).data;
  const N = AVW * AVH, gone = new Uint8Array(N), cut = new Uint8Array(N); let armAll = 0, armGone = 0;
  for (let i = 0; i < N; i++) { gone[i] = a[i * 4 + 3] > 0 && !b[i * 4 + 3] ? 1 : 0; const x = i % AVW, y = (i / AVW) | 0;
    if (vw !== 1 && y >= 55 * AVU && y < 59 * AVU && (x < 27 * AVU || x >= 37 * AVU) && a[i * 4 + 3]) { armAll++; armGone += gone[i]; } }
  const RR = 2 * AVU; for (let y = 0; y < 63 * AVU; y++) for (let x = 0; x < AVW; x++) { const i = y * AVW + x; if (b[i * 4 + 3]) continue;
    let hit = 0; for (let dy = -RR; dy <= RR && !hit; dy++) for (let dx = -RR; dx <= RR; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < AVW && Y < AVH && gone[Y * AVW + X]) { hit = 1; break; } }
    cut[i] = hit; }
  return AVCUT[k] = { cut, noArms: armAll > 0 && armGone / armAll > .6 };
}
/* 외곽선: 붙은 부분 색을 진하게 (피부 → 진한 적갈색, 머리 → 진한 머리색) */
/* 직접 고친 몸 · 신발 · 바지 그림: 한 장짜리라 다리 부분만 잘라 걸음에 맞춰 옮김 (앞 · 뒤 = 좌우 번갈아 들기, 옆 = 앞뒤로 벌리기) */
function avWarpLegs(draw, vw, step, half) {   // half = 몸 그림: 기본 다리와 같은 폭 · 자리로 반씩 나눠 옮김 (신발 · 바지 밖으로 맨발이 안 나오게)
  const W = AV_WALK[step], t = document.createElement('canvas'); t.width = AVW; t.height = AVH; draw(t.getContext('2d')); if (!W || !step) return t;
  const o = document.createElement('canvas'), g = o.getContext('2d'), U = AVU, Y0 = 60 * U; o.width = AVW; o.height = AVH; g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, AVW, Y0, 0, 0, AVW, Y0);
  if (vw === 1) [1, 0].forEach(i => { for (let y = Y0; y < AVH; y += U) if (half) { const a = i ? (23 + AV_OX) * U : 0, w = i ? AVW - a : (24 + AV_OX) * U; g.drawImage(t, a, y, w, U, a + Math.round((W.sx[i] + (i ? -1 : 1)) * Math.min(1, ((y - Y0) / U + 1) / 4)) * U, y + W.sl[i] * U, w, U); } else g.drawImage(t, 0, y, AVW, U, Math.round(W.sx[i] * 1.34 * Math.min(1, ((y - Y0) / U + 1) / 4)) * U, y + W.sl[i] * U, AVW, U);
    if (i) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,8,12,.2)'; g.fillRect(0, Y0 - 2 * U, AVW, AVH); g.restore(); g.drawImage(t, 0, 0, AVW, Y0, 0, 0, AVW, Y0); } });   // 먼 쪽 다리는 조금 어둡게
  else [0, 1].forEach(i => g.drawImage(t, i * AVW / 2, Y0, AVW / 2, AVH - Y0, i * AVW / 2, Y0 + W.fl[i] * U, AVW / 2, AVH - Y0));
  return o;
}
const AVOUT = {};
function avOutCol(r, g, b) { const k = (r << 16) | (g << 8) | b; if (AVOUT[k]) return AVOUT[k];
  const [h, s, l] = hexHsl(deToHex(r, g, b)), hx = hslHex(s < .25 ? h : (h + .95) % 1, Math.min(1, s < .25 ? s * .8 : Math.max(s, .45) + .1), Math.max(.07, Math.min(.16, l * .22)));
  return AVOUT[k] = deHex(hx); }
/* 고친 몸 그림: 다리 사이(2칸)에 남아 있는 예전 진한 선 지우기 */
function avLegGap(g) { const x = (23 + AV_OX) * AVU, y = (56 + AV_OY) * AVU, d = g.getImageData(x, y, 2 * AVU, 7 * AVU), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i] + p[i + 1] + p[i + 2] < 300) p[i + 3] = 0; g.putImageData(d, x, y); }
function avSprite(cfg, dir, step) {
  // 움직이는 고친 그림이 있으면 지금 장면 번호도 키에 넣음
  const vw0 = avView(dir); let sig = ''; for (const k in AVOV) { const o = AVOV[k], n = o.n && o.n[vw0]; if (n > 1) sig += k + animFrame(n, (o.ms || {})[vw0], (o.fms || {})[vw0]) + ','; }
  const key = JSON.stringify(cfg) + '|' + dir + '|' + step + '|' + sig; if (AVC[key]) return AVC[key];
  if (Object.keys(AVC).length > 700) avClr();
  const ps = step > 8 ? step : 0; if (ps) step = 0;   // 자세: 9 앉기 · 10 눕기(팔 벌림) · 11 눕기(이불 속 · 옆으로)
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'), P2 = avP2(g, cfg, dir, step), vw = avView(dir);
  let pending = false, G = g, PP = P2;
  // 몸을 고쳐서 팔 등이 없어진 자리에는 옷(상의·한 벌·하의)도 안 그림
  const bp = AVOV.body && AVOV.body.pics || {}, bsrc = bp[vw], bc = bsrc ? avBodyCut(vw, bsrc) : null; if (bsrc && !bc) pending = true;
  // 옆모습은 팔이 몸통 위에 겹쳐서 알 수 없음 → 앞모습 기준
  const fc = vw === 1 && bsrc && bp[0] ? avBodyCut(0, bp[0]) : null; if (vw === 1 && bsrc && bp[0] && !fc) pending = true;
  P2.noArms = !!(vw === 1 ? fc && fc.noArms : bc && bc.noArms);
  const cutAll = bc ? bc.cut : null;
  const masked = (lk, fn, img) => { const cut = img || !P2.noArms ? cutAll : null; if (!cut || !/^(top|one|outer)/.test(lk)) return fn();
    const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; const tg = t.getContext('2d'); G = tg; PP = avP2(tg, cfg, dir, step); PP.noArms = P2.noArms; fn(); G = g; PP = P2;
    const d = tg.getImageData(0, 0, AVW, AVH); for (let i = 0; i < cut.length; i++) if (cut[i]) d.data[i * 4 + 3] = 0; tg.putImageData(d, 0, 0); g.drawImage(t, 0, 0); };
  const layer = lk => { if (AV_SKIP && lk === AV_SKIP) return; masked(lk, () => { const ov = AVOV[lk], src = ov && ov.pics && ov.pics[vw];
    if (src) { const [f, t] = avLayerCol(lk, cfg), im = avRecolor(src, f, t); if (!im) { pending = true; return; } const n = (ov.n || {})[vw]; const fi = animFrame(n, (ov.ms || {})[vw], (ov.fms || {})[vw]); if (step && /^(body$|shoes:|bottom:(pants|shorts)$|one:butler$)/.test(lk)) G.drawImage(avWarpLegs(tg => avPic(tg, im, 0, 0, fi, n), vw, step, lk === 'body'), 0, 0); else avPic(G, im, 0, 0, fi, n); if (lk === 'body' && vw !== 1) avLegGap(G); return; }
    avDrawLayer(PP, lk); }, !!(AVOV[lk] && AVOV[lk].pics && AVOV[lk].pics[vw])); };
  const HD = 2 * AVU, NK = 47 * AVU, tmp = () => { const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; return t; };
  const drop = (body, fn) => { const t = tmp(), sg = G, sp = PP; G = t.getContext('2d'); PP = avP2(G, cfg, dir, step); PP.noArms = P2.noArms; fn(); G = sg; PP = sp;
    if (!body) return G.drawImage(t, 0, HD); G.drawImage(t, 0, NK, AVW, AVH - NK, 0, NK, AVW, AVH - NK); G.drawImage(t, 0, 0, AVW, NK, 0, HD, AVW, NK); };
  const custom = slot => { const id = cfg[slot]; if (!id || !id.startsWith('w:')) return false; const w = WEAR.find(x => 'w:' + x.id === id); if (!w) { pending = true; return true; } const p0 = w.pics || {}, dp = slot === 'outer' && cfg.one && p0[3] ? { 0: p0[3], 1: p0[4], 2: p0[5] } : null, pics = dp || p0, src = vw === 2 && pics[2] ? pics[2] : vw === 1 && pics[1] ? pics[1] : pics[0], im = cfImg(src);   // 겉옷: 원피스 위 그림(3~5)이 있으면 그걸로
    if (!im) pending = true; else masked(slot, () => step && slot === 'shoes' ? G.drawImage(avWarpLegs(tg => avPic(tg, im), vw, step), 0, 0) : avPic(G, im), true); return true; };
  const item = slot => { if (!cfg[slot]) return; if (!custom(slot)) layer(slot + ':' + cfg[slot]); };
  const backHair = () => { if (cfg.hair && vw !== 2) drop(0, () => layer('hairB:' + cfg.hair)); }; if (!ps) backHair();   // 늘어진 머리: 앞·옆은 몸 뒤, 뒷모습은 옷 위(아래에서)
  drop(1, () => layer('body'));
  item('shoes');
  if (cfg.one) item('one'); else { item('bottom'); item('top'); }
  if (cfg.outer && !custom('outer')) { const id = cfg.outer, dk = 'outerD:' + id, nk = 'outer:' + id, has = k => AVOV[k] && AVOV[k].pics && AVOV[k].pics[vw];   // 원피스 위면 드레스용 그림 (없으면 고친 보통 그림 → 원래 그림)
    layer(cfg.one && (has(dk) || !has(nk)) ? dk : nk); }
  if (ps) { const arms = !bsrc && !P2.noArms && cfg.outer !== 'cape'; if (ps === 9) avSitLegs(g, vw, cfg.skin, arms); else if (ps === 10 && vw === 0) avLieLimbs(g, cfg.skin, arms); g.globalCompositeOperation = 'destination-over'; backHair(); g.globalCompositeOperation = 'source-over'; }
  if (vw !== 2) drop(0, () => { const ek = 'eye:' + (AV_ITEMS.eye[cfg.eye] ? cfg.eye : 'round'), eo = AVOV[ek], anim = eo && eo.n && eo.n[vw] > 1;
    if (cfg.blink && !anim) {   // 깜빡임: 눈 그림을 세로 한 줄(아래에서 둘째 칸)로 눌러 감은 눈으로
      const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; const tg = t.getContext('2d'), sg = G; G = tg; PP = avP2(tg, cfg, dir, step); layer(ek); G = sg; PP = P2;
      const d = tg.getImageData(0, 0, AVW, AVH), q = d.data, o = new Uint8ClampedArray(q.length); avBlinkMark.fill(0);
      for (let x = 0; x < AVW; x++) { let a = -1, b = -1; for (let y = 0; y < AVH; y++) if (q[(y * AVW + x) * 4 + 3]) { if (a < 0) a = y; b = y; }
        if (a < 0) continue; if (b - a < AVU) { for (let yy = a; yy <= b; yy++) { const k = (yy * AVW + x) * 4; for (let i = 0; i < 4; i++) o[k + i] = q[k + i]; } continue; }   // 한 줄짜리(입)는 그대로
        // 세로로 이어진 덩어리(눈)마다: 맨 위 색으로 아래에서 둘째 줄에 한 칸
        let y = a; while (y <= b) { if (!q[(y * AVW + x) * 4 + 3]) { y++; continue; } let e = y; while (e + 1 <= b && q[((e + 1) * AVW + x) * 4 + 3]) e++;
          const src = (y * AVW + x) * 4; if (e - y >= AVU) { const r0 = Math.max(y, e - 2 * AVU + 1); for (let r = r0; r < r0 + AVU && r <= e; r++) { const dst = (r * AVW + x) * 4; for (let i = 0; i < 4; i++) o[dst + i] = q[src + i]; avBlinkMark[dst / 4] = 1; } }   // 눈 덩어리: 아래에서 둘째 칸(AVU줄)에 감은 선
          else for (let r = y; r <= e; r++) { const k = (r * AVW + x) * 4; for (let i = 0; i < 4; i++) o[k + i] = q[k + i]; } y = e + 1; } }
      // 감은 눈 선을 바깥쪽으로 1칸씩 (앞·뒤: 왼눈은 왼쪽, 오른눈은 오른쪽 · 옆: 귀 쪽)
      for (let y = 0; y < AVH; y++) { let x = 0; while (x < AVW) { const i = y * AVW + x; if (!o[i * 4 + 3] || !avBlinkMark[i]) { x++; continue; } let e = x; while (e + 1 < AVW && o[(y * AVW + e + 1) * 4 + 3] && avBlinkMark[y * AVW + e + 1]) e++;
        const out = vw === 1 || (x + e) / 2 >= AVW / 2 ? 1 : -1, src = (y * AVW + (out < 0 ? x : e)) * 4; for (let j = 1; j <= AVU; j++) { const nx = out < 0 ? x - j : e + j, dst = (y * AVW + nx) * 4; if (nx >= 0 && nx < AVW && !o[dst + 3]) for (let k = 0; k < 4; k++) o[dst + k] = o[src + k]; } x = e + 1; } }   // 바깥쪽으로 설계 1칸(AVU칸)
      tg.putImageData(new ImageData(o, AVW, AVH), 0, 0); G.drawImage(t, 0, 0);
    } else layer(ek); });
  if (cfg.face && vw !== 2) {   // 얼굴(홍조·흉터): 몸 층 모양으로 잘라서 피부 위에만
    const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; const tg = t.getContext('2d'), sg = G, sp = PP; G = tg; PP = avP2(tg, cfg, dir, step); PP.noArms = P2.noArms; item('face');
    const m = document.createElement('canvas'); m.width = AVW; m.height = AVH; const mg = m.getContext('2d'); G = mg; PP = avP2(mg, cfg, dir, step); const sk = AV_SKIP; AV_SKIP = null; layer('body'); AV_SKIP = sk; G = sg; PP = sp;
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(m, 0, 0); g.drawImage(t, 0, HD); }
  if (cfg.hair && vw === 2) drop(0, () => layer('hairB:' + cfg.hair));
  if (cfg.hair) drop(0, () => layer('hairF:' + cfg.hair));
  if (cfg.acc === 'muffler') item('acc'); else drop(0, () => item('acc')); drop(0, () => item('hat'));
  if (!ps) {   // 서기 · 걷기: 다리를 2칸 길게 (윗몸을 올리고 종아리 줄을 늘림 — 고친 그림 · 치마도 똑같이)
    const t = tmp(), U = AVU; t.getContext('2d').drawImage(c, 0, 0); g.clearRect(0, 0, AVW, 61 * U); g.drawImage(t, 0, 2 * U, AVW, 59 * U, 0, 0, AVW, 59 * U); [59, 60].forEach(y => g.drawImage(t, 0, 61 * U, AVW, U, 0, y * U, AVW, U)); }
  // 외곽선 자동
  const d = g.getImageData(0, 0, AVW, AVH), p = d.data, src = p.slice();
  for (let y = 0; y < AVH; y++) for (let x = 0; x < AVW; x++) { const k = (y * AVW + x) * 4; if (src[k + 3]) continue;
    let n = -1; for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1], [0, -2], [2, 0], [-2, 0], [0, 2]]) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < AVW && Y < AVH && src[(Y * AVW + X) * 4 + 3] > 100) { n = (Y * AVW + X) * 4; break; } }
    if (n >= 0) { const o = avOutCol(src[n], src[n + 1], src[n + 2]); p[k] = o[0]; p[k + 1] = o[1]; p[k + 2] = o[2]; p[k + 3] = 255; } }
  g.putImageData(d, 0, 0);
  let out = c; if (dir === 3) { const m = document.createElement('canvas'); m.width = AVW; m.height = AVH; const mg = m.getContext('2d'); mg.translate(AVW, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0); out = m; }
  if (!pending) AVC[key] = out; return out;
}
/* 앉은 다리: 서 있는 몸 · 옷 그림의 다리 부분을 다시 짜 맞춤 (바지 · 치마 · 고친 그림 모두) — 칸 단위, 캔버스 좌표
   앞: 허벅지가 앞으로 나와 무릎이 보이고 종아리는 자리 아래로 · 옆: 허벅지는 앞으로, 종아리는 아래로 꺾임 */
function avSitLegs(g, vw, skin, arms) {
  const U = AVU, t = document.createElement('canvas'); t.width = AVW; t.height = AVH; t.getContext('2d').drawImage(g.canvas, 0, 0);
  const D = t.getContext('2d').getImageData(0, 0, AVW, AVH).data, at = (x, y) => { const i = ((y * U + 1) * AVW + x * U + 1) * 4; return D[i + 3] > 100 ? deToHex(D[i], D[i + 1], D[i + 2]) : null; };
  const C = (x, y, w, h, c) => { if (c) { g.fillStyle = c; g.fillRect(x * U, y * U, w * U, h * U); } }, cp = (sx, sy, w, x, y) => g.drawImage(t, sx * U, sy * U, w * U, U, x * U, y * U, w * U, U);
  const tint = (x, y, w, h, c) => { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = c; g.fillRect(x * U, y * U, w * U, h * U); g.restore(); }, DK = 'rgba(20,10,24,.24)', LT = 'rgba(255,250,240,.13)';
  if (vw === 2) { g.clearRect(0, 61 * U, AVW, AVH); g.drawImage(t, 0, 65 * U, AVW, AVH - 65 * U, 0, 61 * U, AVW, AVH - 65 * U); return; }
  g.clearRect(0, 60 * U, AVW, AVH); const sk = ramp(skin);
  if (arms && vw === 0) { g.clearRect(25 * U, 58 * U, 2 * U, 2 * U); g.clearRect(37 * U, 58 * U, 2 * U, 2 * U); }
  if (vw === 1) {
    let hem = 59; while (hem < 64 && at(27, hem + 1)) hem++; const skirt = hem > 59;
    g.clearRect(0, 58 * U, 29 * U, AVH); g.clearRect(35 * U, 58 * U, AVW, AVH);
    for (let x = 22; x < 35; x++) { const c = at(skirt && x > 22 ? 33 : 30, skirt ? 60 : x > 27 ? 60 : x > 24 ? 61 : 62) || at(30, 60); C(x, x < 23 ? 59 : 58, 1, x > 33 ? 3 : x < 23 ? 3 : 4, c); }   // 허벅지
    if (skirt) C(23, 58, 9, 1, at(30, 60)); tint(22, 61, 13, 1, DK); tint(23, 58, 5, 1, LT);
    const n = skirt ? Math.max(2, hem - 59) : 0; for (let i = 0; i < n; i++) C(21, 60 + i, 5, 1, at(33, 60)); if (n) C(21, 60 + n, 5, 1, at(30, hem));
    for (let y = skirt ? 61 + n : 62; y < 67; y++) cp(29, Math.min(63, Math.max(62, hem + 1)), 3, 22, y); for (let i = 0; i < 3; i++) cp(28, 63 + i, 4, 21, 67 + i);
    tint(20, skirt ? 61 + n : 62, 7, 1, DK);
    if (arms) { const c = at(31, 56); C(27, 57, 4, 1, c); C(28, 56, 2, 1, c); C(25, 57, 2, 1, sk.t); C(30, 58, 3, 1, at(30, 60)); }
    return; }
  let hem = 59; while (hem < 64 && at(31, hem + 1) && at(32, hem + 1)) hem++;
  if (hem === 59) {   // 다리가 갈라진 옷
    [0, 1].forEach(i => { const src = i ? [33, 33, 34, 35, 35] : [28, 28, 29, 30, 30], x0 = i ? 33 : 26; for (let r = 0; r < 4; r++) src.forEach((sx, k) => (r < 3 || (k > 0 && k < 4)) && C(x0 + k, 60 + r, 1, 1, at(sx, r < 2 ? 60 : 61)));
      tint(x0 + 1, 61, 3, 1, LT); [61, 62, 62].forEach((r, k) => cp(i ? 33 : 28, r, 3, i ? 34 : 27, 64 + k)); for (let k = 0; k < 3; k++) cp(i ? 33 : 27, 63 + k, 4, i ? 34 : 26, 67 + k); });
    C(27, 59, 10, 1, at(29, 59)); tint(24, 64, 16, 1, DK);
  } else {   // 치마 · 긴 옷: 무릎 위로 펼쳐짐
    const rows = [60, 60, 60, 61, 61]; if (hem === 60) rows.splice(3); for (let r = 62; r <= hem; r++) rows.push(r); while (rows.length > 7) rows.splice(1, 1); let y = 60; rows.forEach(r => { g.drawImage(t, 0, r * U, AVW, U, 0, y * U, AVW, U); y++; });
    tint(27, 62, 4, 2, LT); tint(33, 62, 4, 2, LT); tint(31, 62, 2, y - 62, DK); const y1 = y;
    for (; y < 67; y++) { cp(28, Math.min(62, hem + 1), 3, 28, y); cp(33, Math.min(62, hem + 1), 3, 33, y); } for (let k = Math.max(0, y - 67); k < 3; k++) { cp(27, 63 + k, 4, 27, 67 + k); cp(33, 63 + k, 4, 33, 67 + k); }
    if (y1 < 67) tint(24, y1, 16, 1, DK); }
  if (arms) [0, 1].forEach(i => { const m = (x, w) => i ? 64 - x - w : x, c = at(m(25, 1), 56); C(m(25, 2), 58, 2, 1, c); C(m(26, 2), 59, 2, 1, c); C(m(27, 2), 60, 2, 2, sk.t); C(m(27, 2), 61, 2, 1, sk.f); });   // 무릎에 얹은 손
}
/* 누운 몸: 팔은 옆으로 벌리고 다리는 살짝 벌림 */
function avLieLimbs(g, skin, arms) {
  const U = AVU, D = g.getImageData(0, 0, AVW, AVH).data, at = (x, y) => { const i = ((y * U + 1) * AVW + x * U + 1) * 4; return D[i + 3] > 100 ? deToHex(D[i], D[i + 1], D[i + 2]) : null; }, C = (x, y, w, h, c) => { if (c) { g.fillStyle = c; g.fillRect(x * U, y * U, w * U, h * U); } };
  if (!at(31, 61)) { const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; t.getContext('2d').drawImage(g.canvas, 0, 0); for (let y = 61; y < 70; y++) { const o = 1; g.clearRect(0, y * U, AVW, U); g.drawImage(t, 0, y * U, AVW / 2, U, -o * U, y * U, AVW / 2, U); g.drawImage(t, AVW / 2, y * U, AVW / 2, U, AVW / 2 + o * U, y * U, AVW / 2, U); } }
  if (arms) [0, 1].forEach(i => { const m = (x, w) => i ? 64 - x - w : x, c = at(m(25, 1), 56); g.clearRect(m(25, 2) * U, 56 * U, 2 * U, 4 * U); C(m(25, 2), 54, 2, 1, c); C(m(24, 3), 54, 3, 1, c); C(m(23, 3), 55, 3, 1, c); C(m(22, 3), 56, 3, 1, c); C(m(21, 3), 57, 3, 1, c); C(m(20, 2), 57, 2, 2, ramp(skin).t); });
}
/* ---------- 방 안 걷기 ---------- */
const AVSPD = 46;   // 방 픽셀/초
const AVLOCAL = {};   // uid → { x, y, tx, ty, t0, dir }
const AVFAKE = [];    // KP 시험용 손님
function avPosNow(s) { if (!s) return null; const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy); if (d < .5) return { x: s.tx, y: s.ty, moving: false, dir: s.pose ? s.pose.dir : s.dir || 0, pose: s.pose || null }; const k = Math.min(1, (Date.now() - s.t0) / 1000 * AVSPD / d);
  return { x: s.x + dx * k, y: s.y + dy * k, moving: k < 1, dir: k >= 1 && s.pose ? s.pose.dir : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 3) : (dy < 0 ? 2 : 0), pose: k >= 1 ? s.pose || null : null }; }
const avHome = () => ({ x: OX + COLS * T / 2, y: FY + 6 * T * .62 });   // 가운데 (가장 작은 방 안)
/* 이 방에 그릴 토큰들 */
function avRoomList(room, owner) {
  if (!owner || (!avOn() && owner !== AVTEST_ROOM)) return []; const out = [], now = Date.now();
  const add = (uid, cfg, st, fake) => { if (!cfg) return; const p = avPosNow(st) || Object.assign({ moving: false, dir: 0 }, avHome()); out.push({ uid, cfg, x: p.x, y: p.y, dir: p.dir, step: p.moving ? 1 + Math.floor(now / 90) % 8 : 0, fake, pose: p.pose, room }); };
  const here = AVPOS.filter(a => a.room === owner && now - (a.seen || 0) < 70000);
  const ownerProg = owner === ME.uid ? P : PROGS.find(p => p.id === owner);
  const ownerSt = AVLOCAL[owner] && (owner === ME.uid) ? AVLOCAL[owner] : here.find(a => a.id === owner);
  add(owner, avCfgOf(ownerProg), ownerSt || (ownerProg && ownerProg.avatar && ownerProg.avatar.home ? Object.assign({ t0: 0, dir: 0 }, ownerProg.avatar.home, { tx: ownerProg.avatar.home.x, ty: ownerProg.avatar.home.y }) : null));
  here.filter(a => a.id !== owner).forEach(a => { const pr = a.id === ME.uid ? P : PROGS.find(p => p.id === a.id); add(a.id, avCfgOf(pr), a.id === ME.uid && AVLOCAL[ME.uid] ? AVLOCAL[ME.uid] : a); });
  if (owner === AVTEST_ROOM) { add(ME.uid, avCfgOf(P), AVLOCAL[ME.uid]); AVFAKE.forEach(f => add(f.id, f.cfg, f, true)); }
  return out;
}
const AV_RS = .75;
/* 방에서 토큰 도트 1칸 = 기기 픽셀 정수배 (.75배를 그대로 쓰면 줄마다 1칸씩 빠지거나 겹쳐서 눈 사이가 벌어져 보임) */
const avRS = S => { const k = S * AV_RS / AVU; return (k >= 1 ? Math.round(k) : k) / S; }, avSmooth = S => S * AV_RS / AVU < 1;
const avBlinkMark = new Uint8Array(AVW * AVH);   // 방에서 토큰 크기 (캔버스 1칸 = 방 0.75픽셀)
function avDrawList(g, list, maxDepth) {
  list.forEach(a => { if (a.done) return; const depth = ((a.pose ? a.pose.dy : a.y) - FY) / T; if (depth >= maxDepth) return; a.done = true;
    if (!a.cfg) return; if (a.pose) return avDrawPose(g, a);
    const sp = avSprite(avBlinkCfg(a.cfg, a.uid), a.dir, a.step), S = g._S || 1, R = avRS(S), w = AVW * R, h = AVH * R, x = Math.round((a.x - w / 2) * S) / S, y = Math.round((a.y - 66 * AVU * R + 1 + (AV_WALK[a.step] || AV_WALK[0]).b) * S) / S;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = avSmooth(S); g.fillStyle = 'rgba(20,10,5,.28)'; (g._fr || g.fillRect.bind(g))(Math.round((a.x - 6) * S), Math.round((a.y - 1) * S), Math.round(12 * S), Math.round(2 * S));
    g.drawImage(sp, Math.round(x * S), Math.round(y * S), Math.round(w * S), Math.round(h * S));
    g.restore(); });
}
function avWalkTo(owner, x, y) {
  const rb = typeof roomBounds === 'function' ? roomBounds(owner === AVTEST_ROOM ? (AVTEST_SRC && PROGS.some(p => p.id === AVTEST_SRC) ? hoRoom(AVTEST_SRC) : PROF.ho ? myRoom() : hoRoom('__avtest')) : hoRoom(owner)) : { c0: 0, cols: COLS, rows: ROWS }, X0 = OX + rb.c0 * T;
  x = Math.max(X0 + 8, Math.min(X0 + rb.cols * T - 8, x)); y = Math.max(FY + 6, Math.min(FY + rb.rows * T - 2, y));
  const cur = avPosNow(AVLOCAL[ME.uid]) || (AVLOCAL[ME.uid] = null, avStartPos(owner)); const dir = Math.abs(x - cur.x) > Math.abs(y - cur.y) ? (x < cur.x ? 1 : 3) : (y < cur.y ? 2 : 0);
  AVLOCAL[ME.uid] = { x: cur.x, y: cur.y, tx: x, ty: y, t0: Date.now(), dir, room: owner };
  if (owner === ME.uid && P.avatar) { P.avatar.home = { x: Math.round(x), y: Math.round(y) }; clearTimeout(avWalkTo.sv); avWalkTo.sv = setTimeout(saveP, 3000); }
  if (owner !== AVTEST_ROOM) avPush(owner);
}
function avStartPos(owner) { const a = AVPOS.find(p => p.id === ME.uid && p.room === owner); const st = a ? avPosNow(a) : null; if (st) return st; const h = owner === ME.uid && P.avatar && P.avatar.home; return Object.assign({ moving: false, dir: 0 }, h || avHome()); }
function avPush(owner) { const s = AVLOCAL[ME.uid]; if (!s || !avCfgOf(P)) return; B.set('avpos/' + ME.uid, { room: owner, x: Math.round(s.x), y: Math.round(s.y), tx: Math.round(s.tx), ty: Math.round(s.ty), t0: s.t0, dir: s.dir, pose: s.pose || null, seen: Date.now() }).catch(() => {}); }
let AV_HERE = null;
setInterval(() => {
  if (!ME || !avOn() || !P || !avCfgOf(P)) return; const where = tab === 'room' ? ME.uid : tab === 'visit' && RV ? RV : null;
  if (where && where !== AV_HERE) { AV_HERE = where; const st = avStartPos(where); AVLOCAL[ME.uid] = { x: st.x, y: st.y, tx: st.x, ty: st.y, t0: Date.now(), dir: 0, room: where }; avPush(where); }
  else if (!where && AV_HERE) { AV_HERE = null; B.set('avpos/' + ME.uid, { room: null, seen: Date.now() }).catch(() => {}); }
  else if (where && Date.now() - ((AVPOS.find(a => a.id === ME.uid) || {}).seen || 0) > 25000) avPush(where);
  AVFAKE.forEach(f => { const p = avPosNow(f); if (!p.moving && Math.random() < .25) { const cur = p; f.x = cur.x; f.y = cur.y; const rb = roomBounds(AVTEST_RC ? AVTEST_RC.room : PROF.ho ? myRoom() : hoRoom('__avtest')); f.tx = OX + rb.c0 * T + 20 + Math.random() * (rb.cols * T - 40); f.ty = FY + 10 + Math.random() * (rb.rows * T - 16); f.t0 = Date.now(); } });
}, 1000);
const avMoving = list => list.some(a => a.step);
/* 방 탭 → 빈 바닥이면 걸어가기 */
/* ---------- 가구에 앉기 · 눕기 ---------- */
/* 가구별 앉는 자리 (가구 그림을 재서 맞춤) · hip = 상자 바닥에서 엉덩이까지 높이 · fx = 상자 왼쪽에서 비율
   mode: sit 앉기 · sleep 이불 덮고 누움(머리·어깨) · rot 옆으로 누움(rl: 머리 방향 -1 왼쪽 / 1 오른쪽) · behind = 가구 뒤에 그림 */
const AV_SEAT = {
  sofa: d => [[.27, .5, .725].map(fx => ({ m: 'sit', fx, hip: 20 })), [61, 38].map(hip => ({ m: 'sit', fx: .44, hip, dir: 1 })), [.22, .5, .78].map(fx => ({ m: 'sit', fx, hip: 42, dir: 2, behind: 1 })), [61, 38].map(hip => ({ m: 'sit', fx: .56, hip, dir: 3 }))][d],
  loveseat: d => [[.325, .665].map(fx => ({ m: 'sit', fx, hip: 19 })), [54, 34].map(hip => ({ m: 'sit', fx: .4, hip, dir: 1 })), [.3, .7].map(fx => ({ m: 'sit', fx, hip: 40, dir: 2, behind: 1 })), [54, 34].map(hip => ({ m: 'sit', fx: .6, hip, dir: 3 }))][d],
  armchair: d => [{ m: 'sit', fx: .5, hip: 18 }, { m: 'sit', fx: .44, hip: 22, dir: 1, fold: 25 }, { m: 'sit', fx: .5, hip: 34, dir: 2, behind: 1 }, { m: 'sit', fx: .56, hip: 22, dir: 3, fold: 25 }][d],
  chair: d => [{ m: 'sit', fx: .5, hip: 18 }, { m: 'sit', fx: .45, hip: 23, dir: 1 }, { m: 'sit', fx: .5, hip: 24, dir: 2, behind: 1 }, { m: 'sit', fx: .55, hip: 23, dir: 3 }][d],
  stool: () => ({ m: 'sit', fx: .5, hip: 20 }), ottoman: () => ({ m: 'sit', fx: .5, hip: 10 }), cushion: () => ({ m: 'sit', fx: .5, hip: 12 }),
  sloth: () => ({ m: 'sit', fx: .33, hip: 15 }),
  bed: d => [[.27, .73].map(fx => ({ m: 'sleep', fx, chin: 76, fold: 75 })), [44, 26].map(cy => ({ m: 'rot', fx: .21, cy, rl: -1, foldX: 31 })), [.27, .5, .73].map(fx => ({ m: 'hide', fx, chin: 64 })), [44, 26].map(cy => ({ m: 'rot', fx: .81, cy, rl: 1, foldX: 67 }))][d],
  sbed: () => ({ m: 'sleep', fx: .5, chin: 85, fold: 84 }), canopy: () => [.3, .7].map(fx => ({ m: 'hide', fx, chin: 38 })),
  lust: () => [.27, .5].map(fx => ({ m: 'sit', fx, hip: 18 }))   // 앉기 (오른쪽은 토끼 인형 자리)
};
/* 자리 여러 개(큰 소파·침대): 다른 사람이 쓰는 자리는 비켜서, 누른 곳에서 가까운 빈자리 */
function avSeatTaken(owner, it) { const now = Date.now(), id = it.id || it.k, t = new Set();
  AVPOS.filter(a => a.room === owner && a.id !== ME.uid && now - (a.seen || 0) < 70000 && a.pose && a.pose.item === id).forEach(a => t.add(a.pose.slot || 0));
  AVFAKE.forEach(a => { if (owner === AVTEST_ROOM && a.pose && a.pose.item === id) t.add(a.pose.slot || 0); }); return t; }
function avSeatTap(owner, it, room, tap) {
  if ((!avOn() && owner !== AVTEST_ROOM) || !avCfgOf(P)) return false; const fn = AV_SEAT[it.k]; if (!fn) return false;
  const b = itemBox(it, room); if (!b || !b.foot) return false; const f = b.foot, slots = [].concat(fn(it.dir || 0) || []); if (!slots.length) return false;
  // 이미 이 가구에 있으면: 누움(이불 덮음) → 이불 걷기 → 일어나기 / 앉음 → 일어나기
  const me = AVLOCAL[ME.uid], cp = me && avPosNow(me); if (me && me.pose && me.pose.item === (it.id || it.k) && cp && cp.pose) {
    if (me.pose.k === 'lie' && me.pose.cov && me.pose.m !== 'hide') { me.pose.cov = 0; if (owner !== AVTEST_ROOM) avPush(owner); toast('이불 걷기'); return true; }
    const ox = me.pose.px; AVLOCAL[ME.uid] = { x: ox, y: f.y + f.h + 2, tx: ox, ty: f.y + f.h + 2, t0: 0, dir: 0, room: owner }; avWalkTo(owner, ox, f.y + f.h + 8); toast('일어나기'); return true; }
  const bot = b.y + b.h, taken = avSeatTaken(owner, it), mine = AVLOCAL[ME.uid] && AVLOCAL[ME.uid].pose && AVLOCAL[ME.uid].pose.item === (it.id || it.k) ? AVLOCAL[ME.uid].pose.slot : -1;
  const spot = q => ({ x: b.x + b.w * q.fx, y: q.m === 'sit' ? bot - q.hip : q.m === 'rot' ? bot - q.cy : bot - (q.chin || 0) });
  const free = slots.map((q, i) => i).filter(i => !taken.has(i)); if (!free.length) { toast('자리 없음'); return true; }
  const si = tap ? free.sort((a, c) => { const A = spot(slots[a]), C = spot(slots[c]); return Math.hypot(A.x - tap.x, A.y - tap.y) - Math.hypot(C.x - tap.x, C.y - tap.y); })[0] : free.includes(mine) ? mine : free[0], sp = slots[si];
  const px = b.x + b.w * sp.fx, k = sp.m === 'sit' ? 'sit' : 'lie';
  avWalkTo(owner, Math.max(f.x + 4, Math.min(f.x + f.w - 4, px)), Math.min(f.y + f.h - 2, bot)); const s = AVLOCAL[ME.uid]; if (!s) return true;
  s.pose = { k, m: sp.m, cov: k === 'lie' && !sp.nocov ? 1 : 0, dir: sp.dir || 0, px, py: sp.m === 'sit' ? bot - sp.hip : sp.m === 'sleep' || sp.m === 'hide' ? bot - sp.chin : bot - sp.cy, rl: sp.rl || -1,
    hug: sp.hug ? 1 : 0,
    fold: sp.fold != null ? bot - sp.fold : null, foldX: sp.foldX != null ? b.x + sp.foldX : null,
    dy: sp.behind ? f.y + .01 + si * .001 : f.y + f.h + .5 + (200 - (sp.hip || sp.cy || sp.chin || 0)) / 1000, item: it.id || it.k, slot: si };
  if (owner !== AVTEST_ROOM) avPush(owner);
  toast(k === 'lie' ? '눕기' : '앉기'); return true;
}
/* 자세 그림: 앉기 = 허벅지가 앞으로(앞·뒤는 다리를 짧게, 옆은 다리를 앞으로 꺾음) · 눕기 = 옆으로 돌림 */
const AVPOSEC = {};
function avPoseSprite(cfg, dir, k) {
  if (k === 'sit' && !(AVOV['pose:sit'] && AVOV['pose:sit'].pics && AVOV['pose:sit'].pics[avView(dir)])) return avSprite(cfg, dir, 9);   // 앉은 다리를 직접 고친 그림이 없으면 자동
  const vw = avView(dir), base = avSprite(cfg, vw === 1 ? 1 : dir, 0), key = base.__k || (base.__k = Math.random().toString(36).slice(2)), ck = key + k + dir; if (AVPOSEC[ck]) return AVPOSEC[ck];
  if (Object.keys(AVPOSEC).length > 200) Object.keys(AVPOSEC).forEach(x => delete AVPOSEC[x]);
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'), U = AVU, HIP = 61 * U, ov = AVOV['pose:sit'], src = ov && ov.pics && ov.pics[vw];
  if (k === 'lie') { const b = avSprite(cfg, 0, 0); c.width = AVH; c.height = AVW; const lg = c.getContext('2d'); lg.translate(AVH / 2, AVW / 2); lg.rotate(-Math.PI / 2); lg.drawImage(b, -AVW / 2, -AVH / 2); return AVPOSEC[ck] = c; }
  g.drawImage(base, 0, 0, AVW, HIP, 0, 0, AVW, HIP);   // 윗몸
  if (src) { const im = avRecolor(src, SKINS[0], cfg.skin); if (im) avPic(g, im, 0, 0, 0, (ov.n || {})[vw]); }
  else if (vw === 1) { g.save(); g.translate(30 * U, HIP); g.rotate(Math.PI / 2); g.drawImage(base, 24 * U, HIP, 16 * U, AVH - HIP, -1 * U, -14 * U, 16 * U, AVH - HIP); g.restore(); }   // 다리를 앞(왼쪽)으로
  else g.drawImage(base, 0, HIP + 4 * U, AVW, AVH - HIP - 4 * U, 0, HIP, AVW, AVH - HIP - 4 * U);   // 허벅지 줄이기
  if (dir === 3) { const m = document.createElement('canvas'); m.width = AVW; m.height = AVH; const mg = m.getContext('2d'); mg.translate(AVW, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0); return AVPOSEC[ck] = m; }
  return AVPOSEC[ck] = c;
}
/* 자동 깜빡임: 토큰마다 3~4.5초에 한 번, 0.15초 */
function avBlinkCfg(cfg, uid) { let h = 0; for (const ch of String(uid || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const per = 3000 + h % 1500; return (Date.now() + h) % per < 150 ? Object.assign({}, cfg, { blink: 1 }) : cfg; }
/* 이불 속 몸: 어깨 → 허리 → 발끝 모양의 부드러운 볼록함 (흰빛 · 그늘만 있는 반투명 그림, 이불 색과 상관없음) */
let AVMOUND = null;
function avMound() {
  if (AVMOUND) return AVMOUND; const c = AVMOUND = document.createElement('canvas'), K = 4; c.width = 40 * K; c.height = 44 * K; const g = c.getContext('2d'), d = g.createImageData(c.width, c.height), p = d.data, sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  for (let j = 0; j < c.height; j++) { const y = j / K, end = y > 34 ? Math.sqrt(Math.max(0, 1 - Math.pow((y - 34) / 6, 2))) : 1, hw = (12.5 - 3.5 * sm(4, 24, y) + 1.5 * sm(26, 33, y)) * end, f = sm(0, 12, y);
    for (let i = 0; i < c.width; i++) { const x = i / K - 20, q = hw > .3 ? x / hw : 9, k = (j * c.width + i) * 4; let w = 0, b = 0;
      if (Math.abs(q) < 1) { w = .3 * Math.exp(-Math.pow((q + .3) / .42, 2)); b = .13 * sm(.2, 1, q) * (1 - .3 * sm(.8, 1, q)); if (y > 33) b += .07 * sm(33, 40, y); }
      else { const e = hw > .3 ? Math.abs(x) - hw : 9; b = (x > 0 ? .1 : .04) * Math.exp(-e / 2.2) * (y < 40 ? 1 : 0); }
      const v = w > b; p[k] = v ? 255 : 92; p[k + 1] = v ? 254 : 78; p[k + 2] = v ? 250 : 84; p[k + 3] = Math.abs(w - b) * f * 255; } }
  g.putImageData(d, 0, 0); return c;
}
/* 이불 덮기: 이불 선(fold)부터 침대를 다시 그림 (세로로 누우면 그 사람 자리 폭만 — 옆 사람 이불은 그대로) — 토큰 몸이 이불 밑으로 */
function avTuck(g, a, p, ax) {
  const room = a.room, it = room && (room.items || []).find(x => (x.id || x.k) === p.item); if (!it || typeof drawSprite !== 'function') return;
  const b = itemBox(it, room); if (!b) return; const S = g._S || 1;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath();
  if (ax === 'y' && p.fold != null) g.rect(Math.round((p.px - 20) * S), Math.round(p.fold * S), Math.round(40 * S), Math.round((b.y + b.h + 4 - p.fold) * S));
  else if (ax === 'x' && p.foldX != null) { if (p.rl < 0) g.rect(Math.round(p.foldX * S), Math.round((b.y - 4) * S), Math.round((b.x + b.w + 4 - p.foldX) * S), Math.round((b.h + 8) * S)); else g.rect(Math.round((b.x - 4) * S), Math.round((b.y - 4) * S), Math.round((p.foldX - b.x + 4) * S), Math.round((b.h + 8) * S)); }
  else { g.restore(); return; }
  g.clip(); drawSprite(g, it.k, b.x, b.y, (typeof RM !== 'undefined' && RM.t) || 0, null, it.col, it.dir, it.img); g.restore();
}
const AV_ROTC = new WeakMap();
const AV_HUG = { x: 47, y: 4, x2: 46, y2: -9, k: .35, arm: [55, 59, 36, 41] };   // 안은 토끼 위치 (돌린 토큰 그림 왼쪽 기준, 방 좌표) · arm: 돌린 그림에서 앞팔 [x0,x1,y0,y1]
function avDrawPose(g, a) {
  const FR = (x, y, w, h) => (g._fr || g.fillRect.bind(g))(x, y, w, h);   // 기기 픽셀 그대로 (방 캔버스는 fillRect가 배율을 또 곱함)
  const S = g._S || 1, p = a.pose, put = (sp, sx, sy, sw, sh, x, y, w, h) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = avSmooth(S); g.drawImage(sp, sx, sy, sw, sh, Math.round(x * S), Math.round(y * S), Math.round(w * S), Math.round(h * S)); g.restore(); };
  if (p.px == null) return;   // 예전 형식
  if (p.m === 'hide') return;   // 얼굴이 안 보이는 침대: 안 그림
  const lc = Object.assign({}, a.cfg, { blink: 1 }); if (/^(fedora|cap)$/.test(lc.hat)) lc.hat = '';   // 누울 땐 모자를 벗음
  if (p.m === 'sleep') {   // 머리는 베개, 이불은 접힌 깃(흰 띠)부터 목까지 덮음
    const sp = avSprite(lc, 0, p.cov ? 11 : 10), R = avRS(S), u = AVU * R, X = v => p.px + v * u, Y = v => p.py + (v - 48) * u, B = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y), w * u, h * u); };
    g.fillStyle = 'rgba(70,56,60,.16)'; if (!p.cov) [[11, 50, 8], [9, 58, 9]].forEach(([w, y, h]) => g.fillRect(X(-w), Y(y), (w * 2 + 2) * u, h * u));
    put(sp, 0, 0, AVW, AVH, p.px - AVW * R / 2, p.py - 48 * AVU * R, AVW * R, AVH * R); if (!p.cov) return;
    avTuck(g, a, p, 'y'); const m = avMound(); put(m, 0, 0, m.width, m.height, X(-20), Y(48 + (p.fold - p.py) / u + 8), 40 * u, 44 * u); return; }
  if (p.m === 'rot') {   // 옆으로 누움: 머리 중심이 돌린 그림 왼쪽(또는 오른쪽)에서 14칸
    const b = avSprite(lc, 0, 11), rk = p.rl < 0 ? 'l' : 'r', rc = AV_ROTC.get(b) || {}; let c = rc[rk];   // 돌린 그림은 한 번만 만들어 둠
    if (!c) { c = rc[rk] = document.createElement('canvas'); c.width = AVH; c.height = AVW; const lg = c.getContext('2d');
      lg.translate(AVH / 2, AVW / 2); lg.rotate(p.rl < 0 ? -Math.PI / 2 : Math.PI / 2); lg.drawImage(b, -AVW / 2, -AVH / 2); AV_ROTC.set(b, rc); }
    const R = avRS(S), w = AVH * R, h = AVW * R, x = p.rl < 0 ? p.px - 32 * AVU * R : p.px + 32 * AVU * R - w, H = AV_HUG, hb = typeof drawLyingBunny === 'function' && p.hug, fx = v => x + (p.rl < 0 ? v : w - v);
    if (hb) drawLyingBunny(g, fx(H.x2), p.py + H.y2, 1, p.rl, H.k);   // 한 마리는 뒤(등받이 쪽)에 나란히
    put(c, 0, 0, c.width, c.height, x, p.py - h / 2, w, h);
    if (p.cov) avTuck(g, a, p, 'x');
    if (hb) { drawLyingBunny(g, fx(H.x), p.py + H.y, 0, p.rl, H.k);   // 한 마리는 품에 — 그 위로 팔을 다시 그려 안은 모양
      const [ax0, ax1, ay0, ay1] = H.arm.map(v => v * AVU), sx = p.rl < 0 ? ax0 : AVH - ax1; put(c, sx, ay0, ax1 - ax0, ay1 - ay0, x + sx * R, p.py - h / 2 + ay0 * R, (ax1 - ax0) * R, (ay1 - ay0) * R); }
    return; }
  const sp = avPoseSprite(avBlinkCfg(a.cfg, a.uid), p.dir, 'sit');   // 앉기: 엉덩이(캔버스 61줄)를 자리 높이에
  const R = avRS(S); put(sp, 0, 0, sp.width, sp.height, p.px - AVW * R / 2, p.py - 61 * AVU * R, AVW * R, AVH * R); if (p.fold != null) avTuck(g, a, p, 'y');   // 옆에서 본 안락의자: 팔걸이가 몸 앞을 가림
}
/* ---------- 옷 걸어 두기 (옷 걸이대 · 옷 마네킹) ---------- */
const AV_HANG_SLOTS = ['top', 'one', 'outer', 'bottom', 'hat', 'acc', 'shoes'];
function avHangTap(owner, it) {
  const f = FURN[it.k]; if (!f || !f.hang) return false; if (!avOn() && owner !== AVTEST_ROOM) return false; if (owner !== ME.uid && owner !== AVTEST_ROOM) return false;
  const room = myRoom(), real = room.items.find(x => x.id === it.id) || it; AV_HANG_IT = real;
  const opts = AV_HANG_SLOTS.flatMap(sl => avItemsOf(sl).filter(o => o.id && avOwns(P, sl, o.id)).map(o => [sl, o]));
  modal(`<h2 style="color:var(--gold2);margin-top:0">🧥 옷 걸기</h2><p class="muted" style="margin:0 0 6px;font-size:.82rem">갖고 있는 옷 · 색은 지금 내 토큰 색</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px;max-height:50vh;overflow:auto">${opts.map(([sl, o]) => `<button class="sm" style="display:flex;flex-direction:column;align-items:center;padding:4px" onclick="avHangSet('${sl}','${o.id}')"><img src="${avHangPng({ slot: sl, id: o.id, col: avHangCol(sl, o.id) }).toDataURL()}" style="width:56px;image-rendering:pixelated;background:#2a2420"><span style="font-size:.72rem">${esc(o.name)}</span></button>`).join('') || '<p class="muted">걸 옷 없음</p>'}</div>
    <div class="row" style="margin-top:8px">${real.wear ? '<button onclick="avHangSet(null)">비우기</button>' : ''}<button onclick="closeModal()">닫기</button></div>`);
  return true;
}
let AV_HANG_IT = null;
const avHangCol = (sl, id) => { const ck = { top: 'topCol', bottom: 'botCol', one: 'oneCol', outer: 'outerCol', face: 'faceCol', shoes: 'shoeCol', hat: 'hatCol', acc: 'accCol' }[sl], c = avCfgOf(P) || {}; return c[sl] === id && c[ck] ? c[ck] : ((AV_ITEMS[sl] || {})[id] || [])[2] || null; };
function avHangSet(sl, id) { const it = AV_HANG_IT; if (!it) return; if (sl) it.wear = { slot: sl, id, col: avHangCol(sl, id) }; else delete it.wear; saveP(); closeModal(); toast(sl ? '옷 걸기 완료' : '비우기 완료'); render(); }
const AVHANGC = {};
function avHangPng(w) {
  const k = JSON.stringify(w) + (AVOV[w.slot + ':' + w.id] ? 'o' : ''); if (AVHANGC[k]) return AVHANGC[k];
  const ck = { top: 'topCol', bottom: 'botCol', one: 'oneCol', outer: 'outerCol', face: 'faceCol', shoes: 'shoeCol', hat: 'hatCol', acc: 'accCol' }[w.slot], cfg = Object.assign({}, AV_DEF, { [w.slot]: w.id }); if (w.col) cfg[ck] = w.col;
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'), P2 = avP2(g, cfg, 0, 0); let ok = true;
  if (w.id.startsWith('w:')) { const cw = WEAR.find(x => 'w:' + x.id === w.id), im = cw && cfImg((cw.pics || {})[0]); if (im) avPic(g, im); else ok = false; }
  else { const lk = w.slot + ':' + w.id, ov = AVOV[lk], src = ov && ov.pics && ov.pics[0]; if (src) { const [f, t] = avLayerCol(lk, cfg), im = avRecolor(src, f, t); if (im) avPic(g, im, 0, 0, 0, (ov.n || {})[0]); else ok = false; } else avDrawLayer(P2, lk); }
  const d = g.getImageData(0, 0, AVW, AVH), p = d.data, src = p.slice();
  for (let y = 0; y < AVH; y++) for (let x = 0; x < AVW; x++) { const q = (y * AVW + x) * 4; if (src[q + 3]) continue;
    for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < AVW && Y < AVH && src[(Y * AVW + X) * 4 + 3] > 100) { const n = (Y * AVW + X) * 4, o = avOutCol(src[n], src[n + 1], src[n + 2]); p[q] = o[0]; p[q + 1] = o[1]; p[q + 2] = o[2]; p[q + 3] = 255; break; } } }
  g.putImageData(d, 0, 0); if (ok) AVHANGC[k] = c; return c;
}
/* 걸린 옷 그리기: 옷 부분(설계 줄 44~64)을 잘라 걸이 위치에 */
function avDrawHung(g, it, b, kind) {
  if (!avOn() && AV_PAINT_OWNER !== AVTEST_ROOM) return; const w = it.wear; if (!w || !w.id) return;
  const im = avHangPng(w), S = g._S || 1, [sy, sh] = w.slot === 'hat' ? [4, 22] : w.slot === 'shoes' ? [60, 8] : w.slot === 'one' || w.slot === 'outer' ? [48, 24] : w.slot === 'bottom' ? [55, 16] : [48, 18];   // 캔버스 줄
  const cx = b.x + b.w / 2, top = kind === 'form' ? b.y + 11 : b.y + 15, dw = AVW / AVU, dh = sh;   // 걸린 옷은 토큰보다 2배로 (가구 크기에 맞춤)
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = S < AVU;
  g.drawImage(im, 0, sy * AVU, AVW, sh * AVU, Math.round((cx - dw / 2) * S), Math.round(top * S), Math.round(dw * S), Math.round(dh * S)); g.restore();
}
function avTap(owner, p) { if (!avOn() || !avCfgOf(P)) return false; if (p.y < FY + 2) return false; avWalkTo(owner, p.x, p.y); return true; }

/* ---------- 저택 지도 말 ---------- */
(function () { if (typeof drawTok !== 'function') return; const _dt = drawTok; drawTok = function (ctx, u, cx, cy, sz) {
  const pr = u.id === ME.uid ? P : PROGS.find(p => p.id === u.id), cfg = avOn() && avCfgOf(pr); if (!cfg) return _dt(ctx, u, cx, cy, sz);
  const on = isOnline(u) || u.id === ME.uid, me = u.id === ME.uid, bob = me ? Math.round(Math.sin(Date.now() / 300)) : 0, h = sz * 1.9, w = h * AVW / AVH;
  ctx.save(); if (!on) ctx.globalAlpha = .55; ctx.imageSmoothingEnabled = false; ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(Math.round(cx - w * .3), Math.round(cy + sz / 2 + 1), Math.round(w * .6), 3);
  ctx.drawImage(avSprite(cfg, 0, 0), Math.round(cx - w / 2), Math.round(cy + sz / 2 - h + 3 + bob), Math.round(w), Math.round(h));
  const nm = (u.ho ? cname(u.ho) : uname(u)).slice(0, 6), nf = typeof TOK_NFS === 'number' ? TOK_NFS : 11; ctx.font = nf + "px 'Galmuri11',sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; const tw = ctx.measureText(nm).width, y = cy + sz / 2 + 4;
  const TC = typeof thCol === 'function' ? thCol() : { text: '#140c06', bg: '#fff', wine: '#8a2433' }; ctx.fillStyle = me ? TC.wine : TC.text; ctx.fillRect(Math.round(cx - tw / 2 - 3), y, Math.round(tw + 6), nf + 3); ctx.fillStyle = me ? '#ffffff' : TC.bg; ctx.fillText(nm, cx, y + nf); ctx.textAlign = 'left';
  if (on) { ctx.fillStyle = '#4cd964'; ctx.fillRect(Math.round(cx + w / 2 - 6), Math.round(cy + sz / 2 - h + 4 + bob), 5, 5); } ctx.restore(); }; })();

/* ---------- 토큰 만들기 · 옷장 ---------- */
let AVE = null;
function avEdit() { AVE = { cfg: Object.assign({}, avCfgOf(P) || AV_DEF), slot: 'hair', dir: 0 }; avEditDraw(); }
function avItemsOf(slot) {
  if (slot === 'eye') return Object.entries(AV_ITEMS.eye).map(([k, v]) => ({ id: k, name: v[0], cost: 0, col: v[2] }));
  const base = Object.entries(AV_ITEMS[slot] || {}).map(([k, v]) => ({ id: k, name: v[0], cost: v[1], col: v[2] }));
  const cw = WEAR.filter(w => w.slot === slot && (w.kind === 'kp' ? w.sell !== false || avOwns(P, slot, 'w:' + w.id) : (w.by === ME.uid || avOwns(P, slot, 'w:' + w.id))) && !w.del).map(w => ({ id: 'w:' + w.id, name: w.name, cost: w.kind === 'kp' ? w.cost || 0 : 0, custom: w }));
  const none = ['hat', 'acc', 'face', 'one', 'outer', 'top', 'bottom', 'shoes'].includes(slot) ? [{ id: '', name: '없음', cost: 0 }] : [];
  return [...none, ...base, ...cw];
}
const AVCOLKEY = { hair: 'hairCol', eye: 'eyeCol', face: 'faceCol', top: 'topCol', bottom: 'botCol', one: 'oneCol', outer: 'outerCol', face: 'faceCol', shoes: 'shoeCol', hat: 'hatCol', acc: 'accCol' };
function avEditDraw() {
  const c = AVE.cfg, slot = AVE.slot, list = avItemsOf(slot), colKey = AVCOLKEY[slot], room = typeof myRoom === 'function' && P.room ? myRoom() : { dye: 0 };
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎎 토큰 꾸미기</h2>
   <div style="display:flex;gap:10px;align-items:flex-end;justify-content:center;background:#2a2018;border-radius:8px;padding:10px 0">${[0, 1, 2, 3].map(d => `<canvas class="avprev" data-d="${d}" width="${AVW}" height="${AVH}" style="width:${d === AVE.dir ? 96 : 56}px;image-rendering:pixelated;cursor:pointer" onclick="AVE.dir=${d};avEditDraw()"></canvas>`).join('')}</div>
   <div class="toggles" style="margin-top:8px">${AV_SLOTS.map(([k, n]) => `<span class="chip ${slot === k ? 'on' : ''}" onclick="AVE.slot='${k}';avEditDraw()">${n}</span>`).join('')}<span class="chip ${slot === 'skin' ? 'on' : ''}" onclick="AVE.slot='skin';avEditDraw()">피부</span></div>
   ${slot === 'skin' ? `<div class="toggles">${SKINS.map(s => `<span class="chip ${c.skin === s ? 'on' : ''}" onclick="AVE.cfg.skin='${s}';avEditDraw()"><span style="display:inline-block;width:16px;height:16px;background:${s};border:1px solid #0006;vertical-align:middle"></span></span>`).join('')}</div>`
    : `<div class="grid g3" style="gap:6px;max-height:240px;overflow:auto">${list.map(it => { const own = avOwns(P, slot, it.id), on = (c[slot] || '') === it.id;
       return `<button class="${on ? 'primary' : ''}" style="padding:4px;text-align:center" onclick="avPick('${slot}','${it.id}')"><canvas class="avitem" data-s="${slot}" data-i="${it.id}" width="${AVW}" height="${AVH}" style="width:40px;image-rendering:pixelated"></canvas><div style="font-size:.78rem">${esc(it.name)}</div><div style="font-size:.72rem" class="muted">${own ? (it.custom ? '✏ 직접 만든 옷' : '가짐') : `🪙 ${it.cost}`}</div></button>`; }).join('')}</div>
     ${colKey && c[slot] !== '' && !(c[slot] || '').startsWith('w:') ? `<div class="row" style="gap:6px;align-items:center;margin-top:6px"><span>색</span><input type="color" value="${slot === 'face' ? avFaceCol(c, c.face) : c[colKey] || '#888888'}" style="width:60px" onchange="avColor('${slot}',this.value)">${slot === 'face' ? (c.faceCol ? `<button class="sm" onclick="AVE.cfg.faceCol='';avEditDraw()">피부색에 맞춤</button>` : '<span class="muted" style="font-size:.78rem">피부색에 맞춤 (자동)</span>') : ''}<span class="muted" style="font-size:.78rem">${slot === 'hair' || slot === 'eye' || slot === 'face' ? '무료' : `색 변경: 염료 1 (보유 ${room.dye || 0})`}</span></div>` : ''}`}
   <div class="row" style="margin-top:10px;gap:6px"><button onclick="closeModal()">닫기</button>${slot !== 'skin' && slot !== 'eye' && slot !== 'hair' ? `<button onclick="closeModal();wfNew('${slot}')">✏ 이 부위 옷 그리기</button>` : ''}<button class="primary" onclick="avSave()">저장</button></div>`);
  document.querySelectorAll('canvas.avprev').forEach(cv => { const g = cv.getContext('2d'); g.clearRect(0, 0, AVW, AVH); g.drawImage(avSprite(c, +cv.dataset.d, 0), 0, 0); });
  document.querySelectorAll('canvas.avitem').forEach(cv => { const s = cv.dataset.s, i = cv.dataset.i, tc = Object.assign({}, c, { [s]: i }); if (s === 'one' && i) Object.assign(tc, { oneCol: tc.oneCol || (AV_ITEMS.one[i] || [])[2] }); const g = cv.getContext('2d'); g.drawImage(avSprite(tc, 0, 0), 0, 0); });
}
function avPick(slot, id) {
  const it = avItemsOf(slot).find(x => x.id === id); if (!it) return;
  if (!avOwns(P, slot, id)) { if (!confirm(`${it.name}을(를) ${it.cost} 은화에 살까요?`)) return; if (!spend(it.cost)) return; P.wardrobe = [...new Set([...(P.wardrobe || []), id.startsWith('w:') ? id : slot + ':' + id])]; saveP(); sfx('ok'); }
  AVE.cfg[slot] = id; const ck = AVCOLKEY[slot]; if (ck && slot !== 'face' && id && !id.startsWith('w:') && (!AVE.cfg[ck] || slot !== 'hair' && slot !== 'eye')) AVE.cfg[ck] = (AV_ITEMS[slot][id] || [])[2] || AVE.cfg[ck];
  if (slot === 'one' && id) {} if ((slot === 'top' || slot === 'bottom') && id) AVE.cfg.one = '';
  avEditDraw();
}
function avColor(slot, v) {
  const ck = AVCOLKEY[slot]; if (slot !== 'hair' && slot !== 'eye' && slot !== 'face') { const room = myRoom(); if ((room.dye || 0) < 1) { toast('염료 부족'); avEditDraw(); return; } room.dye--; saveP(); }
  AVE.cfg[ck] = v; avEditDraw();
}
function avSave() { const home = P.avatar && P.avatar.home; P.avatar = Object.assign({}, AVE.cfg, home ? { home } : {}); saveP(); closeModal(); toast('토큰을 저장했어요'); render(); }

/* ---------- 직접 만든 옷 (도트 편집기) ---------- */
let WFD = null;
function wfNew(slot, kind) { kind = kind || (IS_ADMIN ? 'kp' : 'pl'); WFD = { slot, kind, name: '', cost: 50, sell: true, pics: {} }; wfForm(); }
function wfEdit(id) { const w = WEAR.find(x => x.id === id); if (!w) return; WFD = JSON.parse(JSON.stringify(w)); WFD.pics = WFD.pics || {}; wfForm(); }
function wfForm() {
  const d = WFD, kp = d.kind === 'kp';
  modal(`<h2 style="color:var(--gold2);margin-top:0">✏ 옷 ${d.id ? '고치기' : '만들기'}</h2>
   <label class="f">이름</label><input id="wfN" value="${esc(d.name)}" maxlength="20" placeholder="예: 별무늬 망토">
   <label class="f">부위</label><select id="wfS" onchange="wfRead();wfForm()">${AV_SLOTS.filter(([k]) => !['hair', 'eye'].includes(k)).map(([k, n]) => `<option value="${k}" ${d.slot === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
   ${kp ? `<div class="row" style="gap:6px"><div style="flex:1"><label class="f">가격</label><input id="wfC" type="number" min="0" value="${d.cost || 0}"></div><label style="flex:1;margin-top:22px"><input type="checkbox" id="wfSell" ${d.sell !== false ? 'checked' : ''} style="width:auto;margin-right:6px">옷가게에서 팔기</label></div>` : ''}
   <p class="muted" style="font-size:.8rem">옷 부분만 그리기 · 옆/뒤 생략 가능</p>
   ${[[0, '앞모습'], [1, '옆모습 (왼쪽 보기)'], [2, '뒷모습']].concat(d.slot === 'outer' ? [[3, '원피스 위 · 앞'], [4, '원피스 위 · 옆'], [5, '원피스 위 · 뒤']] : []).map(([k, n]) => `<div class="item" style="margin:4px 0"><div style="display:flex;align-items:center;gap:8px">${d.pics[k] ? `<img src="${d.pics[k]}" style="height:54px;image-rendering:pixelated;background:#2a2420">` : '<span class="muted" style="width:36px;text-align:center">없음</span>'}<b>${n}</b></div><button class="sm primary" onclick="wfDraw(${k})">🎨 그리기</button></div>`).join('')}
   <div class="row" style="margin-top:10px"><button onclick="WFD=null;closeModal()">취소</button><button class="primary" onclick="wfSave()">저장</button></div>`);
}
function wfRead() { const n = $('#wfN'); if (!n) return; WFD.name = n.value.trim(); WFD.slot = $('#wfS').value; if (WFD.kind === 'kp') { WFD.cost = Math.max(0, +$('#wfC').value || 0); WFD.sell = $('#wfSell').checked; } }
async function wfDraw(k) {
  wfRead(); const my = P && avCfgOf(P), sl = WFD.slot, base = my ? Object.assign({}, my) : Object.assign({}, AV_DEF, { hair: 'short', top: '', bottom: '', shoes: '', one: '', outer: '', hat: '', acc: '' });   // 밑그림: 지금 내 토큰 (그리는 부위는 벗김)
  if (my) { base[sl] = ''; if (sl === 'one') { base.top = ''; base.bottom = ''; } if (sl === 'top' || sl === 'bottom') base.one = ''; if (sl !== 'outer') base.outer = sl === 'one' ? '' : base.outer; }
  if (k >= 3) { base.one = base.one || 'dress'; base.outer = ''; } const dir = k % 3 === 1 ? 1 : k % 3 === 2 ? 2 : 0;   // 3~5: 원피스 위 겉옷 (드레스 밑그림)
  toast('밑그림 준비 중');
  const ref = await avRefUrl(base, dir), guide = k % 3 && WFD.pics[k - k % 3] ? await avRefUrl(base, 0, { extra: [WFD.pics[k - k % 3]] }) : null;
  const src0 = WFD.pics[k] ? await avToFull(WFD.pics[k]) : null;
  dotEdit({ W: AVW, H: AVH, layerSrc: AV_LSRC(), src: src0, key: 'wear_' + (WFD.id || 'new') + '_' + k, title: (WFD.name || '새 옷') + ' · ' + (k >= 3 ? '드레스 위 ' : '') + ['앞', '옆', '뒤'][k % 3], guide, guideName: '앞모습',
    onSave: url => { if (url) WFD.pics[k] = url; else delete WFD.pics[k]; wfForm(); }, onCancel: () => wfForm() });
  avSetRef(ref, .5);
}
async function wfSave() {
  wfRead(); const d = WFD; if (!d.name) return toast('이름 입력 필요'); if (!d.pics[0]) return toast('앞모습 필수');
  const doc = { name: d.name.slice(0, 20), slot: d.slot, kind: d.kind, by: d.by || ME.uid, byName: d.byName || PROF.name || '', pics: d.pics, at: d.at || Date.now() };
  if (d.kind === 'kp') Object.assign(doc, { cost: d.cost, sell: d.sell !== false });
  try { const id = d.id || ('w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)); await B.set('wear/' + id, clean(doc)); WFD = null; closeModal(); toast('옷을 저장했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
async function wfDel(id) { if (!confirm('이 옷을 삭제할까요? (착용자에게서도 삭제)')) return; try { await B.del('wear/' + id); } catch (e) { toast('실패: ' + (e.code || e.message)); } }

/* 선물로 보낼 수 있는 옷: 산 기본 옷 + 직접 만든 옷(복제) + 산 직접 만든 옷 */
function avGiftables() {
  const out = []; (P.wardrobe || []).forEach(k => { if (k.startsWith('w:')) { const w = WEAR.find(x => 'w:' + x.id === k); if (w) out.push({ id: k, key: k, name: w.name, bought: true }); return; } const [s, i] = k.split(':'); const it = (AV_ITEMS[s] || {})[i]; if (it) out.push({ id: k, key: k, name: it[0] }); });
  WEAR.filter(w => w.by === ME.uid && w.kind === 'pl').forEach(w => { if (!out.some(o => o.id === 'w:' + w.id)) out.push({ id: 'w:' + w.id, key: 'w:' + w.id, name: w.name + ' (복제)' }); });
  return out;
}
/* ---------- KP 시험실 ---------- */
const AVTEST_ROOM = '__avtest';
function avRandCfg() { const pick = o => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }, rc = () => '#' + [0, 0, 0].map(() => (60 + Math.floor(Math.random() * 160)).toString(16).padStart(2, '0')).join('');
  const one = Math.random() < .4 ? pick(AV_ITEMS.one) : ''; return Object.assign({}, AV_DEF, { skin: SKINS[Math.floor(Math.random() * 5)], eye: pick(AV_ITEMS.eye), hair: pick(AV_ITEMS.hair), hairCol: rc(), top: pick(AV_ITEMS.top), topCol: rc(), bottom: pick(AV_ITEMS.bottom), botCol: rc(), shoes: pick(AV_ITEMS.shoes), one, oneCol: one ? rc() : '', hat: Math.random() < .4 ? pick(AV_ITEMS.hat) : '', hatCol: rc(), acc: Math.random() < .4 ? pick(AV_ITEMS.acc) : '', accCol: '#c8a040' }); }
function avFake(n) { AVFAKE.length = 0; for (let i = 0; i < n; i++) { const x = OX + 60 + i * 120, y = FY + 120 + i * 40; AVFAKE.push({ id: 'fake' + i, cfg: avRandCfg(), x, y, tx: x, ty: y, t0: Date.now(), dir: 0 }); } render(); }
function avPwTry() { const v = ($('#avPw') || {}).value || ''; if (v.trim() === '1117') { try { sessionStorage.setItem('peccata_avpw', '1'); } catch (e) {} render(); } else { sfx('bad'); toast('비밀번호 오류'); } }
const AV_OV_GROUPS = () => [['몸', [['body', '기본 몸 · 얼굴형'], ['pose:sit', '앉은 다리 (안 고치면 자동)']]], ['눈', Object.entries(AV_ITEMS.eye).map(([k, v]) => ['eye:' + k, v[0]]), 'eye'],
  ['머리', Object.entries(AV_ITEMS.hair).map(([k, v]) => ['hairF:' + k, v[0]]), 'hair'], ['늘어진 머리 (앞·옆: 몸 뒤 / 뒤: 몸 위)', Object.entries(AV_ITEMS.hair).map(([k, v]) => ['hairB:' + k, v[0] + ' · 늘어진 머리']), 'hair'],
  ...['face', 'top', 'bottom', 'one', 'outer', 'shoes', 'hat', 'acc'].map(sl => [AV_SLOTS.find(x => x[0] === sl)[1], Object.entries(AV_ITEMS[sl]).map(([k, v]) => [sl + ':' + k, v[0]]), sl]),
  ['겉옷 (원피스 위)', Object.entries(AV_ITEMS.outer).map(([k, v]) => ['outerD:' + k, v[0] + ' · 드레스 위']), 'outer']];
let AVOV_OPEN = '';
function avOvSection() {
  return `<div class="panel"><h2>🎨 기본 그림 고치기</h2><p class="muted" style="margin:0 0 6px;font-size:.82rem">기본 그림 수정 · 전체 토큰 적용 · 원래 색 부분은 색 바꾸기 유지</p>
    ${AV_OV_GROUPS().map(([gn, list, gsl], gi) => `<details ${AVOV_OPEN === gn ? 'open' : ''} ontoggle="if(this.open)AVOV_OPEN='${gn}'"><summary><b>${gn}</b></summary>
      ${list.map(([k, n]) => `<div class="item" style="margin:3px 0"><div style="display:flex;align-items:center;gap:8px"><canvas class="avovp" data-k="${k}" width="${AVW}" height="${AVH}" style="width:32px;image-rendering:pixelated;background:#2a2420"></canvas><span>${esc(n)}</span></div>
        <div class="row" style="flex:0 0 auto;gap:4px">${gsl ? `<button class="sm" onclick="avItemInfo('${gsl}','${k.split(':')[1]}')">🏷</button>` : ''}<button class="sm" onclick="avOvEdit('${k}')">✏ 고치기</button>${AVOV[k] ? `<button class="sm" onclick="avOvExport(['${k}'])">📤</button>` : ''}</div></div>`).join('')}
      <div class="row" style="margin:4px 0 8px;gap:4px;flex-wrap:wrap">${gsl ? `<button class="sm" onclick="avItemInfo('${gsl}','')">＋ 새 ${esc(AV_SLOTS.find(x => x[0] === gsl)[1])} 추가</button>` : ''}<button class="sm" onclick="avSheetMenu(${gi})">📄 시트로 한꺼번에 그리기</button></div></details>`).join('')}
    ${Object.keys(AVOV).length ? `<div class="row" style="margin-top:6px"><button class="sm" onclick="avOvExport(Object.keys(AVOV))">📤 고친 그림 전체 내보내기</button></div>` : ''}</div>`;
}
/* ---------- 시트로 한꺼번에 그리기: 무리(머리 · 상의 …)의 템들을 한 장에 앞 · 옆 · 뒤로 늘어놓은 그림 → 다른 그림 앱에서 그리고 → 다시 가져오기 ----------
   칸 배치는 내보내기와 같음 (왼쪽 이름표 · 위 머리글 · 칸 사이 틈). 칸 안의 흐린 몸(불투명도 18%)은 가져올 때 빠짐. k = 크기 배율 (1 = 원래, ¼ = 설계 칸 64×72) */
const AVSH = { LW: 90 * AVU, G: 4 * AVU, TOP: 14 * AVU };
async function avSheetCanvas(gi, k) {
  const [gn, list] = AV_OV_GROUPS()[gi], keys = list.map(x => x[0]), { LW, G, TOP } = AVSH;
  await avLoadUrls(Object.values(AVOV).flatMap(v => Object.values(v.pics || {})));
  const c = document.createElement('canvas'); c.width = LW + (AVW + G) * 3; c.height = TOP + keys.length * (AVH + G); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const bodies = [await avBodyData(0), await avBodyData(1), await avBodyData(2)].map(d => { const t = document.createElement('canvas'); t.width = AVW; t.height = AVH; t.getContext('2d').putImageData(new ImageData(d, AVW, AVH), 0, 0); return t; });
  for (let r = 0; r < keys.length; r++) { const key = keys[r], ov = AVOV[key] || {}, y = TOP + r * (AVH + G);
    for (let v = 0; v < 3; v++) { const x = LW + v * (AVW + G);
      if (key !== 'body') { g.globalAlpha = .18; g.drawImage(bodies[v], x, y); g.globalAlpha = 1; }
      const src = ov.pics && ov.pics[v], d = src ? await avImgData(src, (ov.n || {})[v]) : await avImgData(avLayerPng(key, v, true)), t = document.createElement('canvas'); t.width = AVW; t.height = AVH; t.getContext('2d').putImageData(new ImageData(d, AVW, AVH), 0, 0); g.drawImage(t, x, y); } }
  if (k === 1) return { c, keys, gn };
  const o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); const og = o.getContext('2d'); og.imageSmoothingEnabled = false; og.drawImage(c, 0, 0, o.width, o.height); return { c: o, keys, gn };
}
function avSheetMenu(gi) { const [gn, list] = AV_OV_GROUPS()[gi];
  modal(`<h2 style="color:var(--gold2);margin-top:0">📄 ${esc(gn)} · 시트로 그리기</h2>
    <p class="muted" style="font-size:.85rem;margin:0 0 8px">${list.length}개 템을 한 장에 앞 · 옆 · 뒤로 늘어놓은 그림을 받아서, 쓰는 그림 앱(아이패드 · PC)에서 한꺼번에 그리고 다시 가져와요. 옆에 나란히 있어서 앞 · 옆 · 뒤 높이를 맞추기 쉬워요.</p>
    <ol class="muted" style="font-size:.82rem;margin:0 0 8px;padding-left:18px"><li>시트를 받아요. 칸 안의 흐린 몸은 위치 맞춤용이라 가져올 때 빠져요.</li><li>그림 앱에서 <b>크기를 바꾸지 말고</b> 칸 안에 그려요. 배경은 투명하게 두세요.</li><li>PNG로 저장해서 「가져오기」로 올려요. 바뀐 칸만 골라서 넣어요.</li></ol>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button onclick="avSheetDl(${gi},1)">📄 시트 받기 (원래 크기)</button><button onclick="avSheetDl(${gi},.25)">📄 작게 받기 (설계 칸 · ¼)</button></div>
    <p class="muted" style="font-size:.78rem;margin:4px 0 10px">작게 받으면 칸이 64×72라 굵은 도트로 빨리 그릴 수 있어요. 가져오면 4배로 키워서 넣어요.</p>
    <div class="row" style="gap:6px"><button onclick="closeModal()">닫기</button><button class="primary" onclick="avSheetPick(${gi})">📥 가져오기</button></div>`); }
async function avSheetDl(gi, k) { toast('시트 만드는 중'); const { c, keys, gn } = await avSheetCanvas(gi, k), { LW, G, TOP } = AVSH, g = c.getContext('2d'), names = AV_OV_GROUPS()[gi][1];
  g.fillStyle = '#7a6a74'; g.font = `${Math.max(10, Math.round(9 * AVU * k))}px sans-serif`; g.textBaseline = 'top';
  ['앞', '옆', '뒤 (오른쪽은 옆 반전)'].forEach((t, v) => g.fillText(t, (LW + v * (AVW + G) + 2) * k, 2 * k));
  keys.forEach((key, r) => { const y = (TOP + r * (AVH + G)) * k; g.fillText(names[r][1], 2 * k, y + 2 * k, (LW - 6) * k); g.fillText(key, 2 * k, y + 14 * AVU * k, (LW - 6) * k); });
  g.strokeStyle = 'rgba(122,106,116,.6)'; g.lineWidth = 1; keys.forEach((_, r) => [0, 1, 2].forEach(v => g.strokeRect((LW + v * (AVW + G)) * k - 1.5, (TOP + r * (AVH + G)) * k - 1.5, AVW * k + 3, AVH * k + 3)));   // 칸 테두리는 틈에만
  const name = `token_sheet_${gn.split(' ')[0]}${k < 1 ? '_small' : ''}.png`; c.toBlob(b => avDlBlob(b, name), 'image/png'); }
async function avDlBlob(blob, name) { const f = new File([blob], name, { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('받았어요'); }
function avSheetPick(gi) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/*';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => avSheetRead(gi, im); im.onerror = () => toast('그림을 못 읽었어요'); im.src = rd.result; }; rd.readAsDataURL(f); }; inp.click(); }
let AVSHIN = null;
async function avSheetRead(gi, im) {
  const { LW, G, TOP } = AVSH, Wn = LW + (AVW + G) * 3, k = im.width / Wn, kq = Math.round(k * 4) / 4;
  if (!kq || Math.abs(k - kq) > .01) return toast('시트 크기가 달라요 · 받은 시트의 크기를 바꾸지 말고 그려 주세요');
  toast('시트 읽는 중'); const tp = await avSheetCanvas(gi, kq), keys = tp.keys, rowsN = Math.min(keys.length, Math.floor((im.height / kq - TOP + G) / (AVH + G)));
  const fc = document.createElement('canvas'); fc.width = tp.c.width; fc.height = tp.c.height; const fg = fc.getContext('2d'); fg.imageSmoothingEnabled = false; fg.drawImage(im, 0, 0);
  const F = fg.getImageData(0, 0, fc.width, fc.height).data, T = tp.c.getContext('2d').getImageData(0, 0, fc.width, fc.height).data, out = [];
  for (let r = 0; r < rowsN; r++) { const row = { key: keys[r], name: AV_OV_GROUPS()[gi][1][r][1], v: {} };
    for (let v = 0; v < 3; v++) { const x0 = Math.round((LW + v * (AVW + G)) * kq), y0 = Math.round((TOP + r * (AVH + G)) * kq), w = Math.round(AVW * kq), h = Math.round(AVH * kq);
      const cell = new ImageData(w, h), q = cell.data; let diff = 0, any = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y0 + y) * fc.width + x0 + x) * 4, t = (y * w + x) * 4, on = F[s + 3] > 100, ton = T[s + 3] > 100;
        if (on) { q[t] = F[s]; q[t + 1] = F[s + 1]; q[t + 2] = F[s + 2]; q[t + 3] = 255; any++; }
        if (on !== ton || (on && (Math.abs(F[s] - T[s]) + Math.abs(F[s + 1] - T[s + 1]) + Math.abs(F[s + 2] - T[s + 2]) > 12))) diff++; }
      if (!diff) continue;   // 그대로인 칸은 건너뜀
      const sc = document.createElement('canvas'); sc.width = w; sc.height = h; sc.getContext('2d').putImageData(cell, 0, 0);
      const full = document.createElement('canvas'); full.width = AVW; full.height = AVH; const gg = full.getContext('2d'); gg.imageSmoothingEnabled = false; gg.drawImage(sc, 0, 0, AVW, AVH);
      row.v[v] = { url: full.toDataURL('image/png'), empty: !any }; }
    if (Object.keys(row.v).length) out.push(row); }
  if (!out.length) return toast('바뀐 칸이 없어요');
  AVSHIN = { gi, rows: out };
  modal(`<h2 style="color:var(--gold2);margin-top:0">📥 가져올 그림</h2><p class="muted" style="font-size:.82rem;margin:0 0 6px">바뀐 칸만 골랐어요. 빈 칸으로 지운 방향은 「안 그림」이 돼요.</p>
    ${out.map((row, i) => `<label class="item" style="margin:4px 0;align-items:center"><div style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="avshc" data-i="${i}" checked><b style="min-width:5em">${esc(row.name)}</b>
      ${[0, 1, 2].map(v => row.v[v] ? (row.v[v].empty ? '<span class="badge">안 그림</span>' : `<img src="${row.v[v].url}" style="height:54px;image-rendering:pixelated;background:#2a2420;outline:2px solid var(--gold2)">`) : `<span class="muted" style="font-size:.75rem;width:48px;text-align:center">그대로</span>`).join('')}</div></label>`).join('')}
    <div class="row" style="margin-top:10px"><button onclick="closeModal()">취소</button><button class="primary" onclick="avSheetApply()">가져오기</button></div>`);
}
async function avSheetApply() { if (!AVSHIN) return; const pick = [...document.querySelectorAll('.avshc')].filter(c => c.checked).map(c => AVSHIN.rows[+c.dataset.i]); if (!pick.length) return toast('고른 템이 없어요');
  try { for (const row of pick) { const o = AVOV[row.key] || {}, pics = Object.assign({}, o.pics || {}), n = Object.assign({}, o.n || {}), ms = Object.assign({}, o.ms || {}), fms = Object.assign({}, o.fms || {});
      Object.entries(row.v).forEach(([v, c]) => { if (c.empty) { pics[v] = avBlankPng(); } else pics[v] = c.url; n[v] = 1; ms[v] = 220; delete fms[v]; });
      await B.set('avOv/' + avOvId(row.key), { key: row.key, pics, n, ms, fms, at: Date.now() }); }
    AVSHIN = null; closeModal(); toast(`${pick.length}개 템을 넣었어요 · 모든 토큰에 적용돼요`); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
const avBlankPng = () => { const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; return c.toDataURL('image/png'); };   // 빈 그림 = 그 방향은 안 그림
/* 내보내기: 층별 앞·옆·뒤 원본(48×68) + 맨 아래 줄에 지금 토큰 전체 모습. 왼쪽에 이름표 */
async function avOvExport(keys) {
  toast('그림 준비 중');
  await avLoadUrls(Object.values(AVOV).flatMap(v => Object.values(v.pics || {})));
  // 4배로 크게 · 층마다 몸을 흐리게 깔아서 위치·크기를 몸과 비교 (몸 층 자체는 그대로)
  const Z = Math.max(1, 4 / AVU), LW = 90 * AVU, G = 4 * AVU, rows = keys.length + 1, c = document.createElement('canvas'), TX = [];
  c.width = LW + (AVW + G) * 3; c.height = rows * (AVH + G) + 14 * AVU; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  ['앞', '옆', '뒤'].forEach((t, i) => TX.push([t, LW + i * (AVW + G) + 2, 1]));
  const bodyPic = v => { const bp = AVOV.body && AVOV.body.pics && AVOV.body.pics[v], im = bp && cfImg(bp); return im ? { im, n: (AVOV.body.n || {})[v] } : { im: avLayerPng('body', v, true), n: 1 }; };
  keys.forEach((k, r) => { const y = 14 * AVU + r * (AVH + G), ov = AVOV[k] || {}, pics = ov.pics || {};
    TX.push([k, 2, y + 2]); TX.push([pics[0] || pics[1] || pics[2] ? '(고침)' : '(원래)', 2, y + 14 * AVU]);
    [0, 1, 2].forEach(v => { const x = LW + v * (AVW + G), im = pics[v] && cfImg(pics[v]);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x, y, AVW, AVH);
      if (k !== 'body') { const b = bodyPic(v); g.globalAlpha = .22; avPic(g, b.im, x, y, 0, b.n); g.globalAlpha = 1; }
      if (im) avPic(g, im, x, y, 0, (ov.n || {})[v]); else { g.globalAlpha = .35; g.drawImage(avLayerPng(k, v, true), x, y); g.globalAlpha = 1; } }); });
  const y = 14 * AVU + keys.length * (AVH + G), cfg = keys.length === 1 ? avOvCfg(keys[0]) : Object.assign({}, AV_DEF, (P && P.avatar) || {}); TX.push(['전체 모습', 2, y + 2]); avClr();
  [0, 1, 2].forEach(v => g.drawImage(avSprite(cfg, v, 0), LW + v * (AVW + G), y));
  // 어두운 바탕 + 4배 확대(도트 그대로) + 글자는 확대한 뒤에 또렷하게
  const out = document.createElement('canvas'); out.width = c.width * Z; out.height = c.height * Z; const og = out.getContext('2d'); og.fillStyle = '#3a3036'; og.fillRect(0, 0, out.width, out.height);
  og.imageSmoothingEnabled = false; og.drawImage(c, 0, 0, out.width, out.height);
  og.fillStyle = '#ffffff'; og.font = (9 * AVU * Z) + 'px sans-serif'; og.textBaseline = 'top'; TX.forEach(([t, x, yy]) => og.fillText(t, x * Z, yy * Z, (LW - 4) * Z));
  const name = 'token_' + (keys.length === 1 ? keys[0].replace(/[:]/g, '_') : 'all') + '.png';
  out.toBlob(async blob => { const f = new File([blob], name, { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('내보냈어요'); }, 'image/png');
}
function avMyRefCfg(key) { const my = typeof P !== 'undefined' && P ? avCfgOf(P) : null, o = avOvCfg(key); if (!my) return o;
  const [k, id] = key.split(':'), c = Object.assign({}, my), keepCol = (sl, ck) => { if (c[sl] !== id) c[ck] = o[ck]; c[sl] = id; };
  if (k === 'hairF' || k === 'hairB') keepCol('hair', 'hairCol'); else if (k === 'eye') keepCol('eye', 'eyeCol'); else if (k === 'face') keepCol('face', 'faceCol');
  else if (k === 'outerD') { keepCol('outer', 'outerCol'); if (!c.one) { c.one = o.one; c.oneCol = o.oneCol; } }
  else if (k === 'one') keepCol('one', 'oneCol'); else if (k === 'top' || k === 'bottom') { keepCol(k, k === 'top' ? 'topCol' : 'botCol'); c.one = ''; }
  else if (AVCOLKEY[k]) keepCol(k, AVCOLKEY[k]); return c; }
function avOvCfg(key) { const [k, id] = key.split(':'), c = Object.assign({}, AV_DEF); if (k === 'outerD') { Object.assign(c, { one: 'dress', oneCol: AV_ITEMS.one.dress[2], outer: id, outerCol: AV_ITEMS.outer[id][2] }); return c; } if (k === 'eye') c.eye = id; if (k === 'hairB' || k === 'hairF') { c.hair = id; c.hairCol = AV_ITEMS.hair[id][2]; }
  if (AV_ITEMS[k] && k !== 'eye' && k !== 'hair') { if (k === 'one') { c.one = id; } else c[k] = id; const ck = { top: 'topCol', bottom: 'botCol', one: 'oneCol', outer: 'outerCol', face: 'faceCol', shoes: 'shoeCol', hat: 'hatCol', acc: 'accCol' }[k]; c[ck] = AV_ITEMS[k][id][2]; } return c; }
function avNoArms(vw) { const bp = AVOV.body && AVOV.body.pics || {}; if (!bp[vw]) return false; const r = avBodyCut(vw === 1 ? 0 : vw, vw === 1 ? bp[0] || '' : bp[vw]); return !!(r && r.noArms); }
function avLayerPng(key, view, raw) { const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'), P2 = avP2(g, avOvCfg(key), view, 0); if (key !== 'body') P2.noArms = avNoArms(view); avDrawLayer(P2, key); return raw ? c : c.toDataURL('image/png'); }
let AVOD = null;
function avOvEdit(key) {
  if (!AVOD || AVOD.key !== key) { const o = AVOV[key] || {}; AVOD = { key, pics: Object.assign({}, o.pics || {}), n: Object.assign({}, o.n || {}), ms: Object.assign({}, o.ms || {}), fms: Object.assign({}, o.fms || {}) }; }
  const nm = (AV_OV_GROUPS().flatMap(g => g[1]).find(x => x[0] === key) || [, key])[1];
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎨 ${esc(nm)} 고치기</h2><p class="muted" style="font-size:.82rem;margin:0 0 6px">오른쪽 = 옆모습 반전</p>
    ${[[0, '앞모습'], [1, '옆모습 (왼쪽 보기)'], [2, '뒷모습']].map(([d, n]) => `<div class="item" style="margin:4px 0"><div style="display:flex;align-items:center;gap:8px"><img src="${AVOD.pics[d] || avLayerPng(key, d === 1 ? 1 : d)}" style="height:60px;image-rendering:pixelated;background:#2a2420"><div><b>${n}</b> ${(AVOD.n[d] || 1) > 1 ? `<span class="badge">🎞 ${AVOD.n[d]}장</span> ` : ''}</div></div>
      <div class="row" style="flex:0 0 auto;gap:4px"><button class="sm primary" onclick="avOvDraw('${key}',${d})">🎨 그리기</button></div></div>`).join('')}
    <div class="row" style="margin-top:10px"><button onclick="AVOD=null;closeModal()">취소</button><button onclick="avPresetPick('${key}')">📂 프리셋</button>${key !== 'body' ? `<button onclick="avDraftFill('${key}')">📐 앞모습으로 옆 · 뒤 초안</button>` : ''}<button class="primary" onclick="avOvSave('${key}')">저장</button></div>`);
}
/* 밑그림: 고친 그림(저장 전 포함)을 다 불러온 뒤 그림. skip = 지금 그리는 층은 빼기 */
const avClr = () => Object.keys(AVC).forEach(k => delete AVC[k]);
async function avLoadUrls(urls) { const t0 = Date.now(); urls = urls.filter(Boolean); urls.forEach(u => cfImg(u)); while (urls.some(u => !cfImg(u)) && Date.now() - t0 < 4000) await new Promise(r => setTimeout(r, 40)); }
async function avRefUrl(cfg, d, o) {
  o = o || {}; const pend = o.pend ? Object.values(o.pend) : [];
  await avLoadUrls(Object.values(AVOV).flatMap(v => Object.values(v.pics || {})).concat(pend, o.extra || []));
  const had = o.key && Object.prototype.hasOwnProperty.call(AVOV, o.key), keep = had ? AVOV[o.key] : null;
  if (o.key && o.pend) { if (pend.length) AVOV[o.key] = Object.assign({ key: o.key, pics: o.pend }, AVOD && AVOD.key === o.key ? { n: AVOD.n, ms: AVOD.ms, fms: AVOD.fms } : {}); else delete AVOV[o.key]; }
  AV_SKIP = o.skip || null; avClr();
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'); g.drawImage(avSprite(cfg, d, 0), 0, 0);
  (o.extra || []).forEach(u => { const im = cfImg(u); if (im) avPic(g, im); });
  if (o.key && o.pend) { if (had) AVOV[o.key] = keep; else delete AVOV[o.key]; }
  AV_SKIP = null; avClr(); return c.toDataURL();
}
function avSetRef(url, a) { const im = new Image(), o = DE && DE.o; im.onload = () => { if (DE && DE.o === o) { DE.base = { img: im, a, on: true, name: '토큰' }; deUI(); deDraw(); } }; im.src = url; }   // 기본 몸 밑그림은 따로 (올린 밑그림과 같이 보임)
/* ---------- 토큰 도우미: 앞모습 → 옆 · 뒤 초안, 높이 맞춤선 ---------- */
async function avImgData(url, n) {   // 그림(여러 장면이면 첫 장면) → AVW×AVH 픽셀
  const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (url && url.getContext) g.drawImage(url, 0, 0); else if (url) { const full = await avToFull(url, n || 1); await avLoadUrls([full]); const im = cfImg(full); if (im) g.drawImage(im, 0, 0, AVW, AVH, 0, 0, AVW, AVH); }
  return g.getImageData(0, 0, AVW, AVH).data;
}
async function avFrontData(key) { const pend = AVOD && AVOD.key === key ? AVOD : null, o = pend || AVOV[key] || {}, src = o.pics && o.pics[0]; return src ? avImgData(src, (o.n || {})[0]) : avImgData(avLayerPng(key, 0, true)); }
async function avBodyData(v) { const b = AVOV.body && AVOV.body.pics && AVOV.body.pics[v]; return b ? avImgData(b, (AVOV.body.n || {})[v]) : avImgData(avLayerPng('body', v, true)); }
function avRows(px) {   // 줄마다 그림이 있는 가로 범위 [왼, 오른] (없으면 null)
  const R = []; for (let y = 0; y < AVH; y++) { let l = -1, r = -1; for (let x = 0; x < AVW; x++) if (px[(y * AVW + x) * 4 + 3] > 100) { if (l < 0) l = x; r = x; } R.push(l < 0 ? null : [l, r]); }
  for (let y = 0; y < AVH; y++) if (!R[y]) { let a = y, b = y; while (a >= 0 && !R[a]) a--; while (b < AVH && !R[b]) b++; R[y] = (a >= 0 ? R[a] : null) || (b < AVH ? R[b] : null) || [0, AVW - 1]; }   // 몸이 없는 줄은 가까운 줄로
  const S = R.map((_, y) => { let l = 1e9, r = -1e9; for (let k = -6 * AVU; k <= 6 * AVU; k++) { const q = R[Math.max(0, Math.min(AVH - 1, y + k))]; l = Math.min(l, q[0]); r = Math.max(r, q[1]); } return [l, r]; });   // 위아래로 넓게 봐서 목처럼 잘록한 곳에 끌려가지 않게
  return S;
}
async function avDraftView(key, d) {   // 앞모습 층을 옆(1) · 뒤(2) 몸 폭에 맞춰 줄마다 늘이고 줄임
  const F = await avFrontData(key); let any = false; for (let i = 3; i < F.length; i += 4) if (F[i] > 100) { any = true; break; } if (!any) return null;
  const b0 = avRows(await avBodyData(0)), bd = avRows(await avBodyData(d)), c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const g = c.getContext('2d'), out = g.createImageData(AVW, AVH), o = out.data;
  for (let y = 0; y < AVH; y++) { let [l0, r0] = b0[y]; const [l1, r1] = bd[y], w0 = Math.max(1, r0 - l0), w1 = Math.max(1, r1 - l1);
    for (let x = 0; x < AVW; x++) { let sx = l0 + (x - l1) * w0 / w1; if (d === 2) sx = l0 + r0 - sx;   // 뒤: 좌우를 뒤집어서
      sx = Math.round(sx); if (sx < 0 || sx >= AVW) continue; const s = (y * AVW + sx) * 4, t = (y * AVW + x) * 4; if (F[s + 3] <= 100) continue; o[t] = F[s]; o[t + 1] = F[s + 1]; o[t + 2] = F[s + 2]; o[t + 3] = 255; } }
  g.putImageData(out, 0, 0); return c.toDataURL('image/png');
}
async function avHLines(key) { const F = await avFrontData(key); let t = -1, b = -1; for (let y = 0; y < AVH; y++) for (let x = 0; x < AVW; x++) if (F[(y * AVW + x) * 4 + 3] > 100) { if (t < 0) t = y; b = y; break; }
  return t < 0 ? [] : [[t, '앞모습 위끝'], [b + 1, '앞모습 아래끝']]; }
async function avDraftFill(key) {   // 고치기 창: 옆 · 뒤를 앞모습 초안으로 한 번에 채우기
  const has = [1, 2].filter(d => AVOD.pics[d]); if (has.length && !confirm('이미 그린 옆 · 뒷모습이 있어요. 초안으로 덮어쓸까요?')) return;
  toast('초안 만드는 중'); let n = 0; for (const d of [1, 2]) { const u = await avDraftView(key, d); if (u) { AVOD.pics[d] = u; AVOD.n[d] = 1; delete AVOD.fms[d]; n++; } }
  if (!n) return toast('앞모습 그림이 없어요'); avOvEdit(key); toast('옆 · 뒤 초안을 채웠어요 · 🎨 그리기로 다듬고 저장하세요');
}
async function avOvDraw(key, d) {
  toast('밑그림 준비 중');
  const orig = avLayerPng(key, d), cfg = avOvCfg(key), rc = avMyRefCfg(key);   // 밑그림·앞모습은 지금 내 토큰에 이 템을 입힌 모습
  const base = await avRefUrl(rc, d, { key, pend: AVOD.pics, skip: key });
  const guide = d ? await avRefUrl(rc, 0, { key, pend: AVOD.pics }) : null;
  const src0 = AVOD.pics[d] ? await avToFull(AVOD.pics[d], AVOD.n[d] || 1) : orig;
  const hlines = d ? await avHLines(key) : null;
  dotEdit({ W: AVW, H: AVH, src: src0, orig, key: 'avov_' + key + '_' + d, title: key + ' · ' + ['앞', '옆', '뒤'][d], guide, guideName: '앞모습', token: { hlines, draft: d ? () => avDraftView(key, d) : null, viewName: ['앞모습', '옆모습', '뒷모습'][d] }, allowEmpty: key !== 'body', layerSrc: AV_LSRC(), presets: { list: avPresetList(key), get: pk => pk === 'o|' + key ? Promise.resolve({ url: orig, n: 1 }) : avPresetPic(pk, key, d) },
    cols: (() => { const b = avLayerCol(key, cfg)[0]; if (!b || key === 'body') return null; const r = ramp(b); return { name: '색 바꾸기 색', cols: [r.L, r.l, r.t, r.f, r.d, r.o] }; })(),   // 다 지우고 저장하면 그 층을 안 그림 (원래대로는 ↺)
    n: AVOD.pics[d] ? AVOD.n[d] || 1 : 1, ms: AVOD.ms[d], fms: AVOD.fms[d],
    onSave: (url, m) => { if (url) { AVOD.pics[d] = url; AVOD.n[d] = m.n; AVOD.ms[d] = m.ms; if (m.fms) AVOD.fms[d] = m.fms; else delete AVOD.fms[d]; } else { delete AVOD.pics[d]; delete AVOD.n[d]; delete AVOD.ms[d]; delete AVOD.fms[d]; } avOvEdit(key); }, onCancel: () => avOvEdit(key) });
  avSetRef(base, .45);
}
/* 도트 편집기 '새 레이어로 불러오기'용 토큰 층 목록 (고친 그림이 있으면 그것, 없으면 원래 그림) */
const AV_LSRC = () => ({ views: ['앞', '옆', '뒤'], list: AV_OV_GROUPS().map(([g, items]) => [g, items.map(([k, n]) => [k, n + (AVOV[k] && AVOV[k].pics ? ' (고침)' : '')])]),
  get: async (key, v) => { const pend = AVOD && AVOD.key === key ? AVOD : null, o = pend || AVOV[key], src = o && o.pics && o.pics[v];
    if (src) { const n = (o.n || {})[v] || 1; return { url: await avToFull(src, n), n }; } return { url: avLayerPng(key, v), n: 1 }; } });
const avOvId = key => key.replace(':', '__');
async function avOvSave(key) {
  const pics = AVOD.pics; try { if (!Object.keys(pics).length) await B.del('avOv/' + avOvId(key)); else { const n = {}, ms = {}, fms = {}; Object.keys(pics).forEach(d => { n[d] = AVOD.n[d] || 1; ms[d] = AVOD.ms[d] || 220; if (AVOD.fms[d]) fms[d] = AVOD.fms[d]; }); await B.set('avOv/' + avOvId(key), { key, pics, n, ms, fms, at: Date.now() }); } AVOD = null; closeModal(); toast(Object.keys(pics).length ? '저장 완료! 모든 토큰에 적용돼요' : '원래 그림으로 돌려요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
function avItemInfo(sl, id) { const it = id ? AV_ITEMS[sl][id] : null, added = !id || (it && it[3]), sn = AV_SLOTS.find(x => x[0] === sl)[1];
  modal(`<h2 style="color:var(--gold2);margin-top:0">🏷 ${id ? esc(it[0]) : '새 ' + sn}</h2>
    <label class="f">이름</label><input id="aiN" maxlength="20" value="${esc(it ? it[0] : '')}" placeholder="예: 땋은 머리">
    <label class="f">가격 (은화 · 0이면 공짜)</label><input id="aiC" type="number" min="0" value="${it ? it[1] : 0}">
    ${added ? `<label class="f">색 바꾸기 기준색</label><div class="row" style="gap:8px;align-items:center"><input id="aiK" type="color" value="${it ? it[2] : '#888888'}" style="width:60px"><span class="muted" style="font-size:.78rem">이 색과 그 밝기 단계로 그린 부분이 토큰 색에 따라 바뀌어요 · 도트 편집기 색 줄 맨 앞에 나와요</span></div>`
      : `<p class="muted" style="font-size:.78rem">원래 이름: ${esc(AV_ITEMS_BASE[sl][id][0])}</p>`}
    <div class="row" style="margin-top:10px"><button onclick="closeModal()">취소</button>${id && added ? `<button class="danger" onclick="avItemDel('${sl}','${id}')">🗑 지우기</button>` : ''}<button class="primary" onclick="avItemSave('${sl}','${id}')">저장</button></div>`);
}
async function avItemSave(sl, id) { const nm = $('#aiN').value.trim().slice(0, 20), cost = Math.max(0, +$('#aiC').value || 0), k = $('#aiK'); if (!nm) return toast('이름 입력 필요');
  const X = { add: JSON.parse(JSON.stringify(AVX.add || {})), names: JSON.parse(JSON.stringify(AVX.names || {})), cost: JSON.parse(JSON.stringify(AVX.cost || {})) };
  if (!id || (AV_ITEMS[sl][id] || [])[3]) { id = id || ('x' + Date.now().toString(36)); X.add[sl] = X.add[sl] || {}; X.add[sl][id] = { name: nm, cost, col: k ? k.value : '#888888' }; }
  else { const b = AV_ITEMS_BASE[sl][id]; X.names[sl] = X.names[sl] || {}; X.cost[sl] = X.cost[sl] || {}; if (nm === b[0]) delete X.names[sl][id]; else X.names[sl][id] = nm; if (cost === b[1]) delete X.cost[sl][id]; else X.cost[sl][id] = cost; }
  try { await B.set('avOv/_items', Object.assign(X, { at: Date.now() })); closeModal(); toast('저장했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function avItemDel(sl, id) { if (!confirm('이 템을 지울까요? 입고 있던 토큰에서는 사라져요.')) return;
  const X = { add: JSON.parse(JSON.stringify(AVX.add || {})), names: AVX.names || {}, cost: AVX.cost || {} }; if (X.add[sl]) delete X.add[sl][id];
  const keys = sl === 'hair' ? ['hairF:' + id, 'hairB:' + id] : sl === 'outer' ? ['outer:' + id, 'outerD:' + id] : [sl + ':' + id];
  try { await B.set('avOv/_items', Object.assign(X, { at: Date.now() })); for (const k of keys) if (AVOV[k]) await B.del('avOv/' + avOvId(k)); closeModal(); toast('지웠어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
/* 프리셋: 같은 종류 층의 원래 그림(원본 데이터) + 고친 그림. 이 층 기준색으로 맞춰서 */
const avKind = k => k === 'outerD' ? 'outer' : k;
function avPresetList(key) { const [k] = key.split(':'), groups = AV_OV_GROUPS().filter(([, l]) => l.some(([kk]) => avKind(kk.split(':')[0]) === avKind(k)));
  const items = groups.flatMap(([g, l]) => l.filter(([kk]) => avKind(kk.split(':')[0]) === avKind(k)).map(([kk, n]) => [kk, n]));
  return [['원본 데이터', items.map(([kk, n]) => ['o|' + kk, n + (kk === key ? ' (이 템 원본)' : '')])], ['고친 그림', items.filter(([kk]) => AVOV[kk] && AVOV[kk].pics).map(([kk, n]) => ['e|' + kk, n])]].filter(g => g[1].length); }
async function avPresetPic(pk, key, d) { const [src, kk] = pk.split('|'), to = avLayerCol(key, avOvCfg(key))[0] || '#888888';
  if (src === 'o') { const cfg = avOvCfg(kk), [k] = kk.split(':'), ck = AVCOLKEY[avKind(k) === 'outer' ? 'outer' : k] || (k === 'hairF' || k === 'hairB' ? 'hairCol' : null); if (ck) cfg[ck] = to;
    const c = document.createElement('canvas'); c.width = AVW; c.height = AVH; const P2 = avP2(c.getContext('2d'), cfg, d, 0); if (kk !== 'body') P2.noArms = avNoArms(d); avDrawLayer(P2, kk); return { url: c.toDataURL('image/png'), n: 1 }; }
  const o = AVOV[kk], u = o && o.pics && o.pics[d]; if (!u) return null; await avLoadUrls([u]); const from = avLayerCol(kk, avOvCfg(kk))[0], im = avRecolor(u, from, to); if (!im) return null;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); const n = (o.n || {})[d] || 1; return { url: await avToFull(c.toDataURL('image/png'), n), n, ms: (o.ms || {})[d] }; }
function avPresetPick(key) { const L = avPresetList(key);
  modal(`<h2 style="color:var(--gold2);margin-top:0">📂 프리셋 불러오기</h2><p class="muted" style="font-size:.82rem;margin:0 0 6px">고른 그림으로 이 층을 바꿔요 · 저장해야 적용</p>
    <select id="apK" style="width:100%">${L.map(([g, it]) => `<optgroup label="${g}">${it.map(([v, n]) => `<option value="${v}" ${v === 'o|' + key ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>
    <label class="f">방향</label><select id="apD"><option value="a">앞·옆·뒤 전부</option><option value="0">앞모습만</option><option value="1">옆모습만</option><option value="2">뒷모습만</option></select>
    <div class="row" style="margin-top:10px"><button onclick="avOvEdit('${key}')">취소</button><button class="primary" onclick="avPresetGo('${key}')">불러오기</button></div>`); }
async function avPresetGo(key) { const pk = $('#apK').value, dv = $('#apD').value, ds = dv === 'a' ? [0, 1, 2] : [+dv];
  for (const d of ds) { if (pk === 'o|' + key) { delete AVOD.pics[d]; delete AVOD.n[d]; delete AVOD.ms[d]; delete AVOD.fms[d]; continue; }   // 이 템 원본 = 원래대로
    const r = await avPresetPic(pk, key, d); if (!r) continue; AVOD.pics[d] = r.url; AVOD.n[d] = r.n || 1; if (r.ms) AVOD.ms[d] = r.ms; delete AVOD.fms[d]; }
  toast('프리셋 불러옴 · 저장해야 적용'); avOvEdit(key); }
async function avOvReset(key) { if (!confirm('원래 그림으로 되돌릴까요?')) return; try { await B.del('avOv/' + avOvId(key)); toast('복구했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
VIEWS.kavatar = () => {
  if (!IS_ADMIN) return '<div class="panel">KP만 볼 수 있어요.</div>';
  let ok = false; try { ok = sessionStorage.getItem('peccata_avpw') === '1'; } catch (e) {}
  if (!ok) return `<div class="panel" style="max-width:360px;margin:30px auto;text-align:center"><h2>🔒 토큰 시험실</h2><p class="muted">비밀번호 입력</p><input id="avPw" type="password" inputmode="numeric" maxlength="12" style="text-align:center;font-size:1.2rem" onkeydown="if(event.key==='Enter')avPwTry()"><button class="primary" style="width:100%;margin-top:8px" onclick="avPwTry()">들어가기</button></div>`;
  const mine = avCfgOf(P), kpW = WEAR.filter(w => w.kind === 'kp'), plW = WEAR.filter(w => w.kind === 'pl');
  return `<div class="panel"><h2>🎎 토큰 시험실</h2><p class="muted" style="margin:0 0 6px">상태: <b>${AVCFG.open ? '전체 공개' : 'KP 전용'}</b></p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="primary" onclick="avEdit()">${mine ? '✏ 내 토큰 꾸미기' : '＋ 내 토큰 만들기'}</button><button onclick="avFake(${AVFAKE.length ? 0 : 2})">${AVFAKE.length ? '손님 없애기' : '👥 시험용 손님 2명'}</button><button onclick="avFake(2)">🎲 손님 다시 뽑기</button>
    <button class="${AVCFG.open ? 'danger' : ''}" onclick="avOpenToggle()">${AVCFG.open ? '🔒 다시 KP만 보기' : '🌐 모두에게 공개'}</button></div>
    <div class="row" style="gap:6px;align-items:center;margin:8px 0 4px"><span class="muted" style="font-size:.8rem;flex:0 0 auto">시험할 방</span><select onchange="AVTEST_SRC=this.value;AVLOCAL[ME.uid]&&(AVLOCAL[ME.uid].pose=null);AVFAKE.forEach(f=>f.pose=null)">${avTestRooms().map(([v, n]) => `<option value="${v}" ${AVTEST_SRC === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    <p class="muted" style="font-size:.8rem;margin:0 0 4px">바닥 터치 → 이동 · PL 방은 가구 배치만 빌려와서 보기만 해요 (그 방엔 아무것도 안 남아요)</p>
    ${roomCvHtml(AVTEST_SRC && PROGS.some(p => p.id === AVTEST_SRC) ? hoRoom(AVTEST_SRC) : PROF.ho ? myRoom() : hoRoom('__avtest'), 'roomcv', 'avTestCv')}</div>
   <div class="panel"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🧥 KP가 만든 옷</h2><button class="primary" style="flex:0 0 auto" onclick="wfNew('one','kp')">＋ 새 옷</button></div>
    ${kpW.map(w => `<div class="item" style="margin:4px 0"><div style="display:flex;align-items:center;gap:8px"><img src="${(w.pics || {})[0] || ''}" style="height:48px;image-rendering:pixelated;background:#2a2420"><div><b>${esc(w.name)}</b><div class="muted" style="font-size:.78rem">${esc((AV_SLOTS.find(s => s[0] === w.slot) || [, ''])[1])} · ${w.cost || 0} 은화${w.sell === false ? ' · 판매 안 함' : ''}</div></div></div><div class="row" style="flex:0 0 auto;gap:4px"><button class="sm" onclick="wfEdit('${w.id}')">고치기</button><button class="sm danger" onclick="wfDel('${w.id}')">지우기</button></div></div>`).join('') || '<p class="muted">없음</p>'}</div>
   ${avOvSection()}
   ${plW.length ? `<div class="panel"><h2>🎨 PL이 만든 옷 (${plW.length})</h2>${plW.map(w => `<div class="item" style="margin:4px 0"><div style="display:flex;align-items:center;gap:8px"><img src="${(w.pics || {})[0] || ''}" style="height:40px;image-rendering:pixelated;background:#2a2420"><b>${esc(w.name)}</b> <span class="muted">${esc(w.byName || '')}</span></div><button class="sm danger" onclick="wfDel('${w.id}')">지우기</button></div>`).join('')}</div>` : ''}`;
};
async function avOpenToggle() { const v = !AVCFG.open; if (v && !confirm('전체 PL에게 공개할까요?')) return; try { await B.set('settings/avatar', { open: v }, true); toast(v ? '모두에게 공개 완료' : 'KP만 보이게 해요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
const AVTEST = { items: [], invc: [], wall: 'plain', floor: 'plank', cols: { frame: null }, arc: {}, ow: [], dye: 0 };
let AVTEST_SRC = '';   // 시험실 방: '' = 내 방(없으면 빈 방) · uid = 그 PL 방 가구 배치
function avTestRooms() { const nm = id => { const u = (typeof USERS !== 'undefined' ? USERS : []).find(x => x.id === id); return u ? (u.name || u.email || id) : id; };
  return [['', PROF.ho ? '내 방' : '빈 방'], ...PROGS.filter(p => p.room && p.id !== ME.uid && (p.room.items || []).length).map(p => [p.id, nm(p.id) + '의 방'])]; }
let AVTEST_RC = null;
function avTestPaint() {
  const cv = document.getElementById('avTestCv'); if (!cv) return; let room;
  if (AVTEST_SRC && PROGS.some(p => p.id === AVTEST_SRC)) { const p = PROGS.find(x => x.id === AVTEST_SRC); if (!AVTEST_RC || AVTEST_RC.src !== AVTEST_SRC || AVTEST_RC.at !== p.room) AVTEST_RC = { src: AVTEST_SRC, at: p.room, room: hoRoom(AVTEST_SRC) }; room = AVTEST_RC.room; }
  else room = PROF.ho ? myRoom() : hoRoom('__avtest');
  AV_PAINT_OWNER = AVTEST_ROOM; paintRoomLazy(cv, room, {}); AV_PAINT_OWNER = null;
  cv.onclick = ev => { if (!avCfgOf(P)) return toast('토큰 먼저 만들어 주세요'); const p = cvPos(cv, ev), it = itemAt(room, p.x, p.y); if (it && avHangTap(AVTEST_ROOM, it)) return; if (it && avSeatTap(AVTEST_ROOM, it, room, p)) return; avWalkTo(AVTEST_ROOM, p.x, p.y); };
}
let AV_PAINT_OWNER = null;
/* 눈 깜빡임·움직이는 그림은 짧은 장면(예: 80ms)도 편집기와 같은 빠르기로 — 40ms마다 장면이 바뀌었는지만 보고 바뀌면 다시 그림 (방은 원래 140ms 간격) */
let AV_FSIG = '';
function avFrameSig(uids) { let s = ''; for (const k in AVOV) { const o = AVOV[k], n = o.n || {}; for (const v in n) if (n[v] > 1) s += k + v + ':' + animFrame(n[v], (o.ms || {})[v], (o.fms || {})[v]) + ','; }
  uids.forEach(u => { s += avBlinkCfg({}, u).blink ? '1' : '0'; }); return s; }
setInterval(() => { try { if (document.hidden || !ME || !P) return;
  if (tab === 'kavatar') { if (!document.getElementById('avTestCv')) return; avTestPaint(); return; }
  if ((tab !== 'room' && tab !== 'visit') || !avOn()) return; const cv = document.getElementById('roomCv'), owner = tab === 'room' ? ME.uid : RV; if (!cv || !owner) return;
  if (!(tab === 'room' && RM.edit)) paintRoomLazy(cv, hoRoom(owner), {}); } catch (e) {} }, 40);
setInterval(() => { if (tab === 'kavatar' && !document.hidden) { avTestPaint(); document.querySelectorAll('canvas.avovp:not([data-done])').forEach(c => { c.dataset.done = 1; const k = c.dataset.k, cfg = avOvCfg(k), g = c.getContext('2d'); g.clearRect(0, 0, AVW, AVH); g.drawImage(avSprite(cfg, 0, 0), 0, 0); }); } }, 140);
function avOnAuth(sub) {
  sub(B.onDoc('settings/avatar', d => { AVCFG = Object.assign({ open: false }, d || {}); if (!AVCFG.open && ME && !avOnAuth.clean) { avOnAuth.clean = 1; B.del('avpos/' + ME.uid).catch(() => {}); }   // 비공개: 남은 내 위치 기록 지움
    softRender(); }));
  sub(B.onCol('wear', l => { WEAR = l; Object.keys(AVC).forEach(k => delete AVC[k]); softRender(); }));
  sub(B.onCol('avpos', l => { AVPOS = l; }));
  sub(B.onCol('avOv', l => { AVOV = {}; AVX = {}; l.forEach(d => { if (d.id === '_items') AVX = d; else if (d.key) AVOV[d.key] = d; }); avApplyX(); Object.keys(AVC).forEach(k => delete AVC[k]); Object.keys(AVRC).forEach(k => delete AVRC[k]); softRender(); }));
}
/* 처음 공개됐을 때 PL에게 만들기 권하기 */
setInterval(() => { try { if (!ME || !AVCFG.open || IS_ADMIN || !PROF || !PROF.ho || !P || avCfgOf(P) || tab !== 'room' || document.querySelector('#modal[style*="flex"]')) return; if (sessionStorage.getItem('peccata_avask')) return; sessionStorage.setItem('peccata_avask', '1');
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎎 토큰이 생겨요!</h2><p>방 안을 걸어 다니고, 옷을 갈아입을 수 있어요.</p><div class="row"><button onclick="closeModal()">나중에</button><button class="primary" onclick="avEdit()">만들러 가기</button></div>`); } catch (e) {} }, 3000);
