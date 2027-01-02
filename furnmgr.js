/* ================= 가구 관리 · 직접 만든 가구 · 경매 =================
   settings/furn : { cats:[[key,label]...], move:{가구:분류}, hidden:[가구], plMax:5, names, costs, talks:{가구:[말…]} }
   furn/{id}     : { name, kind:'kp'|'pl', by, byName, wall, w, d, H(도트 높이), wy, cost, cat, sell, pics:{0,1,2}, at, del }
                   → FURN['cf_'+id] 로 등록 (그림은 PNG, 칸 하나 = 가로 64도트)
   auctions/{id} : { fk, name, seller, sname, start, buy, endAt, at, bid:{uid,name,amt,at}|null, n, got, paid }
   progress.holds: { 경매id: 걸어 둔 은화 }  · progress.aucDone: [정산한 경매id]
=================================================================== */
const FCATS_BASE = FCATS.map(x => x.slice());
Object.entries(FURN).forEach(([k, f]) => { f._cat = f.cat; f._name = f.name; f._cost = f.cost; });
let FCFG = { cats: null, move: {}, hidden: [], plMax: 5 }, CFURN = [], AUCS = [], AUC_READY = false;

function furnCfgApply(d) {
  FCFG = Object.assign({ cats: null, move: {}, hidden: [], plMax: 5 }, d || {});
  const cats = (FCFG.cats && FCFG.cats.length ? FCFG.cats : FCATS_BASE).map(x => [x[0], x[1]]);
  FCATS.length = 0; cats.forEach(x => FCATS.push(x));
  Object.entries(FURN).forEach(([k, f]) => { if (f.custom && f.custom.kind === 'pl') return; const base = f.custom ? f.custom.cat : f._cat; f.cat = FCFG.move[k] || base; if (!f.custom) { const nm = (FCFG.names || {})[k], ct = (FCFG.costs || {})[k]; f.name = nm || f._name; f.cost = ct == null || ct === '' ? f._cost : +ct; } f.hidden = (FCFG.hidden || []).includes(k) || (f.custom && f.custom.sell === false); });
  if (typeof SHOPTAB !== 'undefined' && !FCATS.some(x => x[0] === SHOPTAB) && !['wp', 'fl', 'dye', 'mine', 'auc'].includes(SHOPTAB)) SHOPTAB = (FCATS[0] || ['bed'])[0];
}

/* ---------- 직접 만든 가구 등록 ---------- */
const CFIMG = {};
function cfImg(url) {
  if (!url) return null; const e = CFIMG[url]; if (e) return e.ok ? e.im : null;
  const im = new Image(); CFIMG[url] = { im }; im.onload = () => { CFIMG[url].ok = true; if (typeof IMGV !== 'undefined') IMGV++; cfRepaint(); }; im.onerror = () => { CFIMG[url].bad = true; cfRepaint(); }; im.src = url; return null;
}
let CF_RP = 0; function cfRepaint() { clearTimeout(CF_RP); CF_RP = setTimeout(() => { try { document.querySelectorAll('canvas.fprev').forEach(paintPreview); if (typeof roomAfter === 'function') roomAfter(); } catch (e) {} }, 60); }
function cfRegister(list) {
  Object.keys(FURN).forEach(k => { if (k.startsWith('cf_') && !list.some(d => 'cf_' + d.id === k)) delete FURN[k]; });
  list.forEach(d => {
    const H = Math.max(8, d.H || 96), pics = d.pics || {}, k = 'cf_' + d.id, side = !!pics[1], back = !!pics[2];
    const f = { name: d.name || '이름 없는 가구', cat: d.kind === 'pl' ? '_pl' : (d.cat || (FCATS[0] || ['bed'])[0]), cost: d.cost || 0, hi: true, custom: d, parts: {}, drawHi() {} };
    if (d.wall) Object.assign(f, { wall: true, w: d.w || 1, h: Math.round(H / 2), wy: d.wy != null ? d.wy : Math.max(0, Math.round((WALL_H - 12 - H / 2) / 2)) });
    else { const w = d.w || 1, dd = d.d || 1; f.dims = dir => dir % 2 && side ? { w: dd, d: w, h: Math.round(H / 2) } : { w, d: dd, h: Math.round(H / 2) };
      const dirs = [0]; if (side) dirs.push(1); if (back) dirs.push(2); if (side) dirs.push(3); if (dirs.length > 1) f.dirs = dirs; }
    f._cat = f.cat; FURN[k] = f;
  });
  furnCfgApply(FCFG);
}
/* 놓은 가구마다 고른 움직임 빠르기: item.sp (0 멈춤 · .5 느리게 · 없음 = 보통 · 2 빠르게). 그리는 동안만 FSP 에 담음 */
let FSP = 1;
const spOf = i => i && i.sp != null ? +i.sp : 1, spT = (i, t) => Math.floor((t || 0) * spOf(i));
function withSp(i, fn) { FSP = spOf(i); try { fn(); } finally { FSP = 1; } }
/* 장면 그림(세로로 이어 붙인 PNG)에서 지금 장면 하나를 칸 크기에 맞춰 그림 */
const picKey = (pics, dir) => { dir = dir || 0; return dir === 2 && pics[2] ? 2 : dir % 2 && pics[1] ? 1 : 0; };
function stripDraw(g, im, n, ms, x, y, w, h, mirror, fms) {
  n = Math.max(1, n || 1); const fh = im.height / n, fi = FSP ? animFrame(n, ms, fms, Date.now() * FSP) : 0, S = g._S || 1;
  const X = Math.round(x * S), Y = Math.round(y * S), Wd = Math.round(w * S), Hd = Math.round(h * S);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  if (mirror) { g.translate(X + Wd, Y); g.scale(-1, 1); g.drawImage(im, 0, fi * fh, im.width, fh, 0, 0, Wd, Hd); } else g.drawImage(im, 0, fi * fh, im.width, fh, X, Y, Wd, Hd);
  g.restore();
}
/* drawSprite가 직접 만든 가구를 만나면 여기서 그림 */
function cfDraw(g, f, x, y, dir) {
  const d = f.custom, pics = d.pics || {}; dir = dir || 0; const pk = picKey(pics, dir), im = cfImg(pics[pk]); if (!im) return;
  const dm = dimsOf('cf_' + d.id, dir); stripDraw(g, im, (d.picN || {})[pk], (d.picMs || {})[pk], x, y, dm.w * T, dm.h, dir === 3, (d.picFms || {})[pk]);
}
/* 방에 움직이는 장면 그림이 있으면 매번 다시 그림 */
function itemFrames(i) { const f = FURN[i.k]; if (!f) return null; const o = f.custom || FOV[i.k]; if (!o || !o.pics) return null; const pk = picKey(o.pics, i.dir), T0 = f.custom ? null : picTime(i.k, o, pk); const n = T0 ? T0.n : (o.picN || {})[pk] || 1; return n > 1 ? { n, ms: T0 ? T0.ms : (o.picMs || {})[pk], fms: T0 ? T0.fms : (o.picFms || {})[pk] } : null; }
/* 지금 보이는 장면 번호들 (바뀔 때만 방을 다시 그림) */
function roomFrameSig(room) { let s = ''; for (const i of room.items || []) { const sp = spOf(i); if (!sp) continue; const q = itemFrames(i); if (q) s += animFrame(q.n, q.ms, q.fms, Date.now() * sp); } return s; }
const itemMoves = i => !!(itemFrames(i) || (!FURN[i.k].custom && furnAnimates(i.k, i.dir)));
function roomHasFrames(room) { return (room.items || []).some(i => { const f = FURN[i.k]; if (!f) return false; const o = f.custom || FOV[i.k]; return o && Object.values(o.picN || {}).some(n => n > 1); }); }
let ORIG_DS = null;
(function () { const _ds = drawSprite; ORIG_DS = _ds; drawSprite = function (g, k, x, y, t, alpha, col, dir, img) {
  const f = FURN[k]; if (!f) return; const ov = !f.custom && ovPic(k, dir);
  if (!f.custom && !ov) return _ds(g, k, x, y, t, alpha, col, dir, img);
  g.save(); if (alpha != null) g.globalAlpha = alpha; if (!g._fr || g._S == null) snapCtx(g, g.getTransform().a || 1);
  if (f.custom) cfDraw(g, f, x, y, dir); else {
    const shutK = window.HI_CLOSED && typeof CURT_SHUT !== 'undefined' && CURT_SHUT[k], shutPic = shutK && ((FOV[k] || {}).pics || {})[OV_SHUT];
    const nbPic = window.HI_NOBUNNY && ((FOV[k] || {}).pics || {})[OV_NOBUNNY];
    if (shutPic) ovDraw(g, k, OV_SHUT + 1, x, y, col, dir, t, true);   // 커튼 친 모습을 따로 그린 그림
    else if (nbPic) ovDraw(g, k, OV_NOBUNNY + 1, x, y, col, dir, t, true);   // 토큰이 토끼 인형을 안고 있을 때
    else { ovDraw(g, k, ov, x, y, col, dir, t); if (shutK) CURT_SHUT[k](pen(g, x, y, 0, .5), colsOf({ k, col })); }   // 친 커튼 그림이 없으면 원래 커튼을 위에 덮어 그림
    if (f.pic && img && PIC_RECT[k]) { HI_IMG = img; HI_PH = f.pic.h; hpic(pen(g, x, y, 0, .5), ...PIC_RECT[k]); HI_IMG = null; }   // 바꾼 그림이어도 PL이 넣은 그림은 액자 안에
  }
  g.restore(); }; })();

/* ================= 기본 가구 그림 덮어쓰기 (KP) =================
   furnOv/{가구} : { pics:{0:앞,1:옆(왼쪽),2:뒤}, at }   안 그린 방향은 원래 그림
   PL이 바꾼 색은 유지: 원래 기본색의 명암 6단계와 똑같은 도트를 고른 색의 명암으로 바꿈 */
let FOV = {};
/* 기본 그림: img/furn/{가구}_{방향}.png (방향마다 장면 수). 바꾼 그림(furnOv)이 없는 방향은 이 그림, 이 그림도 없으면 예전 코드 그림 */
const BASE_ART = { antlers: { 0: 1 }, apron: { 0: 1 }, archwin: { 0: 4, 9: 1 }, armchair: { 0: 1, 1: 1, 2: 1 }, bed: { 0: 1, 1: 1, 2: 1 }, bigplant: { 0: 4 }, birdcage: { 0: 4 }, books: { 0: 4 }, bunny: { 0: 4 }, byobu: { 0: 1 }, cabinet: { 0: 1 }, cactus: { 0: 1 }, candle: { 0: 4 }, canopy: { 0: 1, 9: 1 }, cat: { 0: 4 }, chair: { 0: 1, 1: 1, 2: 1 }, chandefloor: { 0: 4 }, chandelier: { 0: 4 }, chest: { 0: 1, 1: 1, 2: 1 }, clawtub: { 0: 4 }, cork: { 0: 1 }, ctable: { 0: 4 }, cushion: { 0: 1 }, desk: { 0: 1, 1: 1, 2: 1 }, dollhouse: { 0: 4 }, dresser: { 0: 1, 1: 1, 2: 1 }, dtable: { 0: 4 }, easel: { 0: 1 }, envy: { 0: 4 }, fern: { 0: 1 }, fireplace: { 0: 4 }, flowers: { 0: 1 }, gallery: { 0: 1 }, garland: { 0: 4 }, gclock: { 0: 4 }, globe: { 0: 4 }, gluttony: { 0: 4 }, gramophone: { 0: 4 }, greed: { 0: 4 }, hangplant: { 0: 4 }, harp: { 0: 1 }, hatstand: { 0: 1 }, hibachi: { 0: 4 }, lamp: { 0: 1 }, lectern: { 0: 1 }, loveseat: { 0: 1, 1: 1, 2: 1 }, lust: { 0: 1, 8: 1 }, mannequin: { 0: 1 }, mirror: { 0: 1 }, monstera: { 0: 1 }, nstand: { 0: 1 }, ottoman: { 0: 1 }, owl: { 0: 4 }, padlock: { 0: 4 }, painting: { 0: 4 }, pdoll: { 0: 4 }, persian: { 0: 1, 1: 1, 2: 1 }, piano: { 0: 1, 1: 1, 2: 1 }, plant: { 0: 4 }, portrait: { 0: 1 }, pride: { 0: 4 }, raven: { 0: 4 }, rockhorse: { 0: 1 }, rosebush: { 0: 1 }, rosedome: { 0: 4 }, roundrug: { 0: 1 }, roundwin: { 0: 4 }, rtable: { 0: 4 }, rug: { 0: 1, 1: 1, 2: 1 }, runner: { 0: 1, 1: 1, 2: 1 }, safe: { 0: 1 }, sbed: { 0: 1 }, sconce: { 0: 4 }, sewing: { 0: 4 }, sheep: { 0: 4 }, shelf: { 0: 1, 1: 1, 2: 1 }, sloth: { 0: 4 }, sofa: { 0: 1, 1: 1, 2: 1 }, stained: { 0: 1 }, stool: { 0: 1 }, tallshelf: { 0: 4 }, tallwin: { 0: 4, 9: 1 }, teacart: { 0: 4 }, teaset: { 0: 4 }, teddy: { 0: 4 }, telescope: { 0: 1 }, trunk: { 0: 1 }, typewriter: { 0: 1 }, wallshelf: { 0: 4 }, wardrobe: { 0: 1, 1: 1, 2: 1 }, wclock: { 0: 1 }, wform: { 0: 1 }, window: { 0: 4, 9: 1 }, wrack: { 0: 1 }, wrath: { 0: 4 } };
/* 눈을 감았다 뜨는 인형: 장면마다 보이는 시간(ms) — 셋째 = 감은 눈, 넷째 = 반쯤 뜬 눈이라 짧게 */
const BASE_FMS = { owl: [1700, 1100, 170, 90], teddy: [1900, 1200, 150, 80], pdoll: [2100, 1300, 160, 90] };
/* 장면이 넘어가는 빠르기(ms): 별 · 김 · 흔들림은 느리게, 불꽃은 조금 빠르게. 반짝임은 가끔 한 번만 */
const BASE_MS = { archwin: 700, window: 700, roundwin: 700, tallwin: 700, bigplant: 620, plant: 620, hangplant: 620, garland: 480, birdcage: 620, sloth: 420, candle: 260, books: 260, chandefloor: 260, chandelier: 260, dtable: 260, tallshelf: 260, wallshelf: 260, sconce: 260, fireplace: 220, wrath: 240, ctable: 340, hibachi: 340, clawtub: 640, dollhouse: 700, envy: 600, gclock: 480, globe: 560, gramophone: 200, painting: 700 };
['gluttony', 'padlock', 'greed', 'pride', 'rosedome'].forEach(k => BASE_FMS[k] = [2600, 130, 200, 130]); BASE_FMS.birdcage = [1500, 500, 200, 900];
const baseUrl = (k, d) => BASE_ART[k] && BASE_ART[k][d] ? `img/furn/${k}_${d}.png` : null;
function baseOv(k, doc) { const b = BASE_ART[k]; if (!b) return doc;
  const o = { pics: {}, picN: {}, picMs: {}, picFms: {} }; Object.keys(b).forEach(d => { o.pics[d] = baseUrl(k, d); o.picN[d] = b[d]; o.picMs[d] = BASE_MS[k] || 260; if (BASE_FMS[k]) o.picFms[d] = BASE_FMS[k]; });
  if (!doc) return o; const m = Object.assign({}, doc); ['pics', 'picN', 'picMs', 'picFms'].forEach(f => m[f] = Object.assign({}, o[f], doc[f] || {}));
  Object.keys(doc.pics || {}).forEach(d => { if (!(doc.picN || {})[d]) m.picN[d] = 1; if (!(doc.picMs || {})[d]) delete m.picMs[d]; if (!(doc.picFms || {})[d]) delete m.picFms[d]; }); return m; }
async function baseFrame0(k, d, W, H) {   // 기본 그림 첫 장면 (도트 편집기 밑그림 · 원래대로)
  const u = baseUrl(k, d), im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; }); if (!im) return ovOrigPng(k, d);
  const n = BASE_ART[k][d] || 1, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, im.width, im.height / n, 0, 0, W, H); return c.toDataURL('image/png'); }
const isBasePic = (k, d, url) => !!url && url === baseUrl(k, d);
function fovReset(docs) { FOV = {}; Object.keys(BASE_ART).forEach(k => FOV[k] = baseOv(k, null)); (docs || []).forEach(d => FOV[d.id] = baseOv(d.id, d)); if (docs) setTimeout(() => docs.forEach(d => Object.entries(d.pics || {}).forEach(([p, u]) => { if (u) ovSwap(d.id, p, u); })), 0); }   // 저장된 그림을 미리 견줘 둠
fovReset();
/* 기본색을 바꾼 가구의 예전 기본색: KP가 덮어 그린 그림은 예전 색으로 그려졌으니, PL이 고른 색으로 바꿀 때 이 색을 기준으로 찾음 */
const FURN_DEF0 = { hatstand: { b: '#43403f' }, bed: { a: '#a8344a', b: '#8a5530', c: '#f1e6cc' }, canopy: { a: '#6a2a5a', b: '#5a3a24', c: '#f1e6cc' }, sbed: { a: '#3a5a8a', b: '#c4864e', c: '#f1e6cc' },
  desk: { b: '#93592f', c: '#e0b050', a: '#3a5a8a' }, chair: { b: '#8a5530', a: '#a8344a' }, shelf: { b: '#93592f' }, lamp: { a: '#f1e6cc', c: '#4a4a54' }, nstand: { b: '#8a5530', a: '#f1e6cc' } };
const FZ = 2;   // 가구 도트 2배로 쪼갬 (방 1 = 그림 4점). 방에 그릴 때는 그림 크기와 상관없이 가구 칸에 맞춰 그림
/* 예전 크기(가로 W/2) 그림을 2배로 늘린 주소 · n장 세로 띠도 */
async function fToFull(url, n, W) { if (!url) return url; n = Math.max(1, n || 1); const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); if (!im) return url;
  if (im.width * FZ !== W) return url; const c = document.createElement('canvas'); c.width = im.width * FZ; c.height = im.height * FZ; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
function ovPic(k, dir) { const o = FOV[k]; if (!o || !o.pics) return null; dir = dir || 0; const pk = dir === 2 ? 2 : dir % 2 ? 1 : 0; return o.pics[pk] ? pk + 1 : null; }   // 1~3 (0이면 없음)
const OVC = {};
const OV_SHUT = 9, OV_NOBUNNY = 8;   // furnOv pics[9] = 커튼 친 모습 (창문 · 천개 침대), pics[8] = 토끼 인형을 안고 간 모습 (색욕 데이베드)
const ovDimDir = d => d >= 8 ? 0 : d;   // 따로 그린 모습은 앞모습 크기
/* 액자 가구: PL 그림이 들어가는 자리 (drawHi 좌표) */
const PIC_RECT = { painting: [20, 21, 88, 52], gallery: [73, 62, 35, 36], portrait: [9, 14, 47, 82], easel: [12, 23, 40, 44] };
/* 새로 그린 그림의 부위별 기준색 — 기본색 명암 6단계가 없는 그림은 이 색과 비슷한 곳을 찾아 명암은 두고 색만 바꿈 */
/* 같은 색인데 자리로 나뉘는 부위 (방향별 [x0,y0,x1,y1] 비율) */
/* 비슷한 색이 섞이는 부위는 허용 범위를 좁힘 [색 차이, 밝기 차이] */
const ART_TOL = { sloth: { a: [9, 40] }, pdoll: { b: [10, 30] }, bed: { a: [24, 30], c: [24, 28] } };
/* 색을 바꿔도 그대로 두는 자리 (방향별 비율) — 초상화 안 사진 */
const ART_KEEP = { portrait: { 0: [.14, .125, .875, .857] } };
const ART_BOX = { sloth: { a: { 0: [.13, 0, .47, .75] }, c: { 0: [.28, .38, .62, .68] } }, armchair: { b: { 0: [0, .81, 1, 1], 1: [0, .81, 1, 1], 2: [0, .81, 1, 1] } }, bed: { a: { 0: [.018, 0, .982, 1], 1: [.085, 0, .925, 1], 2: [.018, 0, .982, 1] } } };
/* 가구 위 · 안의 물건 자리 (방향별 [{ r: [x0,y0,x1,y1] 비율, p: 이 물건을 지킬 부위들 }]) — 바뀐 점 덩어리가 이 칸 안에 다 들어가면 원래 색으로 되돌림
   (식탁보처럼 칸 밖까지 이어진 큰 덩어리는 그대로 바뀌고, 그 위 접시 · 찻잔처럼 따로 떨어진 덩어리만 지킴) */
const ART_ITEMS = {
  ctable: { 0: [{ r: [.2, .28, .43, .6], p: 'ab' }, { r: [.39, .3, .63, .62], p: 'ab' }, { r: [.42, .37, .61, .56], p: 'b', px: 1 }, { r: [.6, .18, .74, .6], p: 'a' }, { r: [.645, .38, .705, .58], p: 'b', px: 1 }, { r: [.655, .16, .695, .31], p: 'b', px: 1 }, { r: [.15, .08, .25, .34], p: 'ab' }] },
  desk: { 0: [{ r: [.13, .1, .45, .42], p: 'bc' }, { r: [.42, .15, .62, .42], p: 'bc' }, { r: [.56, .02, .77, .42], p: 'bc' }, { r: [.72, .02, .9, .44], p: 'b' }] },
  rtable: { 0: [{ r: [.17, .2, .37, .42], p: 'abc' }, { r: [.55, .2, .75, .42], p: 'abc' }, { r: [.35, .31, .6, .47], p: 'abc' }, { r: [.35, 0, .6, .4], p: 'ab' }] },
  teaset: { 0: [{ r: [.23, 0, .46, .42], p: 'ab' }, { r: [.41, .08, .66, .4], p: 'ab' }, { r: [.48, .12, .63, .31], p: 'a', px: 1 }, { r: [.59, .26, .74, .42], p: 'ab' }, { r: [.29, .36, .51, .55], p: 'ab' }, { r: [.47, .36, .69, .55], p: 'ab' }] },
  teacart: { 0: [{ r: [.14, .08, .44, .38], p: 'ac' }, { r: [.21, .3, .51, .49], p: 'ac' }, { r: [.46, .1, .69, .44], p: 'ac' }, { r: [.17, .56, .49, .82], p: 'ac' }, { r: [.47, .56, .73, .82], p: 'ac' }] },
  wallshelf: { 0: [{ r: [0, 0, .98, .71], p: 'b' }] },
  cabinet: { 0: [{ r: [.24, .25, .76, .73], p: 'b' }] },
  shelf: { 0: [{ r: [.19, .22, .81, .34], p: 'b', px: 1, allow: [[.585, .2, .625, .38], [.725, .2, .8, .38]] }, { r: [.19, .36, .81, .48], p: 'b', px: 1, allow: [[.585, .37, .635, .5], [.725, .37, .8, .5]] }, { r: [.19, .5, .81, .655], p: 'b', px: 1, allow: [[.42, .5, .66, .595], [.625, .595, .665, .67]] }] },
  tallshelf: { 0: [[.205, .305], [.315, .418], [.425, .535], [.58, .675], [.69, .785], [.8, .93]].map(([y0, y1]) => ({ r: [.14, y0, .76, y1], p: 'bc', px: 1, allow: [[.185, .56, .215, .98], [.315, .56, .345, .98]] })) },
  fireplace: { 0: [{ r: [.2, .1, .75, .345], p: 'ab', px: 1 }, { r: [.3, .52, .7, .9], p: 'ab', px: 1 }] },
  sofa: { 0: [{ r: [.13, .4, .34, .68], p: 'b' }, { r: [.63, .4, .85, .68], p: 'b' }] },
  loveseat: { 0: [{ r: [.55, .41, .81, .72], p: 'b' }] },
  lust: { 0: [{ r: [.51, .34, .81, .68], p: 'abc' }, { r: [.17, .51, .49, .72], p: 'abc' }] },
  lectern: { 0: [{ r: [.12, .17, .9, .4], p: 'bc', px: 1 }] },
  piano: { 0: [{ r: [.37, .35, .63, .52], p: 'c', px: 1 }, { r: [.18, .57, .82, .66], p: 'c', px: 1 }] },
  typewriter: { 0: [{ r: [.33, .07, .67, .22], p: 'b', px: 1 }, { r: [0, .47, 1, 1], p: 'a', px: 1 }] },
  tallwin: { 0: [{ r: [.24, .18, .76, .86], p: 'b', px: 1, allow: [[.335, .16, .38, .8], [.595, .16, .635, .8], [.32, .32, .74, .345], [.26, .505, .76, .53], [.27, .795, .76, .835]] }, { r: [.1, .085, .9, .22], p: 'b', px: 1 }, { r: [.1, .085, .32, .885], p: 'b', px: 1 }, { r: [.68, .085, .9, .885], p: 'b', px: 1 }] },
  stained: { 0: [{ r: [.24, .3, .76, .86], p: 'b', px: 1 }, { r: [.45, .1, .55, .13], p: 'b', px: 1 }, { r: [.36, .13, .64, .2], p: 'b', px: 1 }, { r: [.3, .2, .7, .3], p: 'b', px: 1 }] },
  painting: { 0: [{ r: [.17, .22, .84, .83], p: 'c', px: 1 }] },
  cork: { 0: [{ r: [.06, .05, .94, .95], p: 'c', px: 1 }] },
  gluttony: { 0: [{ r: [.27, .22, .73, .8], p: 'a', px: 1 }] },
  flowers: { 0: [{ r: [0, 0, 1, .68], p: 'b', px: 1 }] },
  rockhorse: { 0: [{ r: [0, 0, 1, .78], p: 'c', px: 1 }] },
  wrack: { 0: [{ r: [.15, .23, .86, .82], p: 'b', px: 1 }, { r: [.4, .8, .86, .955], p: 'b', px: 1 }] },
  dtable: { 0: [{ r: [.2, .24, .44, .57], p: 'ab' }, { r: [.53, .24, .8, .57], p: 'ab' }, { r: [.37, .03, .62, .62], p: 'ab' }, { r: [.4, .03, .6, .43], p: 'b', px: 1 }] },
};
function artItemsKeep(q, p0, W, H, fh, rs, ref) {
  // 원래 그림을 비슷한 색끼리 이어진 덩어리로 나눔 (외곽선 · 색 경계에서 끊김) → 덩어리가 물건 칸 안에 다 들어가면 그 덩어리는 원래 색
  const N = W * H, lab = new Int32Array(N).fill(-1), box = [], st = [];
  const near = (a, b) => Math.abs(p0[a] - p0[b]) + Math.abs(p0[a + 1] - p0[b + 1]) + Math.abs(p0[a + 2] - p0[b + 2]) < 96;
  for (let s0 = 0; s0 < N; s0++) { if (lab[s0] >= 0 || !p0[s0 * 4 + 3]) continue; const id = box.length; let x0 = W, y0 = 1e9, x1 = -1, y1 = -1; lab[s0] = id; st.push(s0);
    while (st.length) { const v = st.pop(), x = v % W, y = (v / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const n of [x > 0 ? v - 1 : -1, x < W - 1 ? v + 1 : -1, y > 0 ? v - W : -1, y < H - 1 ? v + W : -1]) if (n >= 0 && lab[n] < 0 && p0[n * 4 + 3] && near(v * 4, n * 4)) { lab[n] = id; st.push(n); } }
    const f0 = Math.floor(y0 / fh) * fh; box.push(rs.some(o => x0 / W >= o.r[0] && (x1 + 1) / W <= o.r[2] && (y0 - f0) / fh >= o.r[1] && (y1 + 1 - f0) / fh <= o.r[3])); }
  rs.filter(o => o.px).forEach(o => {   // px: 칸 안의 점은 원래 색 (lines: 칸을 길게 가로지르는 곧은 줄 — 창살 · 선반 뒤판 — 은 바뀐 색 그대로)
    const X0 = Math.floor(o.r[0] * W), X1 = Math.ceil(o.r[2] * W);
    for (let f0 = 0; f0 < H; f0 += fh) { const Y0 = Math.floor(f0 + o.r[1] * fh), Y1 = Math.min(H, Math.ceil(f0 + o.r[3] * fh)), w = X1 - X0, h = Y1 - Y0; if (w <= 0 || h <= 0) continue;
      const RL = ref ? hexLab(ref) : null, chg = (x, y) => { const i = (y * W + x) * 4; if (!(q[i] !== p0[i] || q[i + 1] !== p0[i + 1] || q[i + 2] !== p0[i + 2])) return false; if (!RL) return true; const l = hexLab('#' + [p0[i], p0[i + 1], p0[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')); return Math.hypot(l[0] - RL[0], l[1] - RL[1], l[2] - RL[2]) < 30; }, ok = new Uint8Array(w * h);
      if (o.allow) o.allow.forEach(a => { for (let y = Math.max(Y0, Math.floor(f0 + a[1] * fh)); y < Math.min(Y1, Math.ceil(f0 + a[3] * fh)); y++) for (let x = Math.max(X0, Math.floor(a[0] * W)); x < Math.min(X1, Math.ceil(a[2] * W)); x++) ok[(y - Y0) * w + x - X0] = 1; });   // 창살처럼 칸 안이어도 바뀌어야 하는 자리
      if (o.bg) {   // 칸 가장자리에 닿는 비슷한 색 덩어리(선반 뒤판)는 바뀐 색 그대로 · 안쪽에 떠 있는 덩어리(책)는 원래 색
        const lab = new Int32Array(w * h).fill(-1), edge = [], st = [], T = o.bg === true || o.bg === 1 ? 36 : o.bg;
        const nb = (a, b) => { const i = a * 4, j = b * 4; return Math.abs(p0[i] - p0[j]) + Math.abs(p0[i + 1] - p0[j + 1]) + Math.abs(p0[i + 2] - p0[j + 2]) < T; };
        for (let s0 = 0; s0 < w * h; s0++) { if (lab[s0] >= 0) continue; const id = edge.length; let touch = false; lab[s0] = id; st.push(s0);
          while (st.length) { const v = st.pop(), lx = v % w, ly = (v / w) | 0; if (ly === 0) touch = true; const gv = (Y0 + ly) * W + X0 + lx;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = lx + dx, ny = ly + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (lab[n] < 0 && nb(gv, (Y0 + ny) * W + X0 + nx)) { lab[n] = id; st.push(n); } } }
          edge.push(touch); }
        for (let v = 0; v < w * h; v++) if (edge[lab[v]]) ok[v] = 1; }
      if (o.lines) { const L = o.lines === true ? .4 : o.lines, onlyH = o.lh;
        for (let y = Y0; y < Y1; y++) { let r0 = -1; for (let x = X0; x <= X1; x++) { const c = x < X1 && chg(x, y); if (c && r0 < 0) r0 = x; if (!c && r0 >= 0) { if (x - r0 >= w * L) for (let k = r0; k < x; k++) ok[(y - Y0) * w + k - X0] = 1; r0 = -1; } } }
        if (!onlyH) for (let x = X0; x < X1; x++) { let r0 = -1; for (let y = Y0; y <= Y1; y++) { const c = y < Y1 && chg(x, y); if (c && r0 < 0) r0 = y; if (!c && r0 >= 0) { if (y - r0 >= h * L) for (let k = r0; k < y; k++) ok[(k - Y0) * w + x - X0] = 1; r0 = -1; } } } }
      for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { if (ok[(y - Y0) * w + x - X0]) continue; const i = (y * W + x) * 4; q[i] = p0[i]; q[i + 1] = p0[i + 1]; q[i + 2] = p0[i + 2]; } } });
  for (let v = 0; v < N; v++) { const i = v * 4; if (lab[v] >= 0 && box[lab[v]] && (q[i] !== p0[i] || q[i + 1] !== p0[i + 1] || q[i + 2] !== p0[i + 2])) { q[i] = p0[i]; q[i + 1] = p0[i + 1]; q[i + 2] = p0[i + 2]; } }
}
/* 같은 색인데 그림 속 선을 경계로 나뉘는 부위: 방향별 { ax: 'y'(가로 경계선) | 'x'(세로), lt: 경계보다 작은 쪽이면 true, pts: [[가로 비율, 세로 비율] …] (ax 'x'면 [세로, 가로]) } */
const ART_SPLIT = { bed: { c: {
  0: { ax: 'y', lt: true, x0: .018, x1: .982, pts: [[0.0521, 0.4636], [0.0729, 0.4455], [0.0938, 0.4364], [0.1146, 0.4318], [0.1354, 0.4273], [0.1562, 0.4227], [0.1771, 0.4136], [0.1979, 0.4136], [0.2188, 0.4091], [0.2396, 0.4045], [0.2604, 0.4045], [0.2812, 0.4000], [0.3021, 0.4000], [0.3229, 0.4000], [0.3438, 0.4000], [0.3646, 0.3955], [0.3854, 0.3955], [0.4062, 0.3955], [0.4271, 0.3955], [0.4479, 0.3955], [0.4688, 0.3955], [0.4896, 0.3955], [0.5104, 0.3955], [0.5312, 0.3955], [0.5521, 0.3955], [0.5729, 0.3955], [0.5938, 0.4000], [0.6146, 0.3955], [0.6354, 0.3955], [0.6562, 0.3955], [0.6771, 0.3955], [0.6979, 0.4000], [0.7188, 0.4000], [0.7396, 0.4000], [0.7604, 0.4000], [0.7812, 0.4045], [0.8021, 0.4091], [0.8229, 0.4091], [0.8438, 0.4136], [0.8646, 0.4182], [0.8854, 0.4227], [0.9062, 0.4318], [0.9271, 0.4364], [0.9479, 0.4545], [0.9479, 0.4545]] },
  1: { ax: 'x', lt: true, x0: .085, pts: [[0, .3795], [1, .3795]] },
  2: { ax: 'y', lt: false, x0: .04, x1: .96, pts: [[0.0417, 0.5886], [0.0625, 0.5886], [0.0833, 0.5841], [0.1042, 0.575], [0.125, 0.5704], [0.1458, 0.5659], [0.1667, 0.5659], [0.1875, 0.5613], [0.2083, 0.5568], [0.2292, 0.5522], [0.25, 0.5522], [0.2708, 0.5522], [0.2917, 0.5522], [0.3125, 0.5522], [0.3333, 0.5568], [0.3542, 0.5613], [0.375, 0.5659], [0.3958, 0.5704], [0.4167, 0.575], [0.4375, 0.5795], [0.4583, 0.5614], [0.4792, 0.5614], [0.5, 0.5614], [0.5208, 0.5614], [0.5417, 0.5614], [0.5625, 0.575], [0.5833, 0.5704], [0.6042, 0.5659], [0.625, 0.5613], [0.6458, 0.5568], [0.6667, 0.5522], [0.6875, 0.5522], [0.7083, 0.5522], [0.7292, 0.5522], [0.75, 0.5522], [0.7708, 0.5522], [0.7917, 0.5568], [0.8125, 0.5613], [0.8333, 0.5659], [0.8542, 0.5659], [0.875, 0.5704], [0.8958, 0.5795], [0.9167, 0.5886], [0.9375, 0.5886], [0.9583, 0.5886]] } } } };
function artSplitFn(sp, dd, W, H) { const o = sp && sp[dd]; if (!o) return null; const P = o.pts;
  const at = t => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const [a0, b0] = P[i - 1], [a1, b1] = P[i]; return b0 + (b1 - b0) * (t - a0) / (a1 - a0 || 1); } return P[P.length - 1][1]; };
  const X0 = (o.x0 || 0) * W, X1 = (o.x1 == null ? 1 : o.x1) * W;   // 기둥 등은 빼고 (x0~x1 사이만)
  return o.ax === 'y' ? (x, y) => { if (x < X0 || x >= X1) return false; const v = at(x / W) * H; return o.lt ? y < v : y > v; } : (x, y) => { if (x < X0 || x >= X1) return false; const v = at(y / H) * W; return o.lt ? x < v : x > v; }; }
const ART_REF = {
  archwin: { a: "#5b6981", b: "#644243" },
  bed: { a: "#ede5db", b: "#6e5a5a", c: "#ede5db" },
  canopy: { a: "#e4b7b6", b: "#745b5a", c: "#ede4dd" },
  chest: { b: "#5d4039", c: "#c39470" },
  cork: { c: "#674e4b", a: "#9e1426" },
  dresser: { b: "#745654", a: "#b3b7b3", c: "#e2b582" },
  envy: { c: "#3f5e4a", a: "#b7bbab" },
  gallery: { a: "#f0dfc6", c: "#dead70" },
  garland: { c: "#fbd676" },
  gluttony: { a: "#e7a4ae", c: "#f7efe6" },
  greed: { c: "#ddaa59" },
  lust: { a: "#d28d87", b: "#563b3b", c: "#bd7a77" },
  mirror: { c: "#d2a86a", a: "#b7c0c8" },
  nstand: { b: "#725b5b", a: "#fde5c1" },
  painting: { c: "#bb905e", a: "#a28fa4" },
  portrait: { c: "#dfac63" },
  pride: { c: "#d9a654", a: "#f8ebd7" },
  roundwin: { b: "#d6a965" },
  sbed: { a: "#375076", b: "#6b5656", c: "#ebe3d8" },
  sconce: { c: "#c29346" },
  sloth: { a: "#7c556d", c: "#f1ddc7" },
  stained: { b: "#402e2c", a: "#8b2a35", c: "#3a486c" },
  tallwin: { a: "#f0e2ce", b: "#765b59" },
  wallshelf: { b: "#57363b" },
  wardrobe: { b: "#79483d", c: "#d6a670" },
  wclock: { b: "#492d27" },
  window: { a: "#77282e", b: "#eedcbb" },
  wrath: { c: "#4b4146", a: "#f0904a" },
  armchair: { a: "#6c755b", b: "#4a3430" },
  cabinet: { b: "#68514e", c: "#ba8c59" },
  chair: { b: "#6d514d", a: "#b16c6b" },
  ctable: { b: "#6c5452", a: "#4a483c" },
  desk: { b: "#5c4043", c: "#e1b389", a: "#f5dbb6" },
  dtable: { a: "#f6e5ce", b: "#62524d", c: "#8c3b3e" },
  easel: { b: "#6b4b4b", a: "#667545" },
  fireplace: { a: "#cab098", b: "#78665f" },
  gclock: { b: "#4f413c", c: "#c5854f" },
  globe: { a: "#617a76", c: "#c69868" },
  gramophone: { c: "#dbaa6d", b: "#995952" },
  harp: { c: "#ddae78", b: "#a8764c" },
  lamp: { a: "#d28e81", c: "#cea06d" },
  loveseat: { a: "#667f80", b: "#5d3d36" },
  ottoman: { a: "#dda399" },
  persian: { a: "#242633", c: "#852628" },
  piano: { b: "#5a3735", c: "#c5a78d" },
  roundrug: { a: "#7e7e60", c: "#e7d6b8" },
  rtable: { a: "#f6edda", b: "#523e37", c: "#cd9955" },
  rug: { a: "#e8d3b4", c: "#985355" },
  runner: { a: "#2a3b3a", c: "#be9861" },
  shelf: { b: "#654c4c" },
  sofa: { a: "#88313e", b: "#775451" },
  stool: { a: "#dba84e", b: "#644d4d" },
  tallshelf: { b: "#6a4b49", c: "#aa7143" },
  teacart: { c: "#ce9a61", a: "#98abb0" },
  teaset: { a: "#f6f0e5", b: "#614749", c: "#53718b" },
  telescope: { c: "#cda66d", b: "#5c4342" },
  antlers: { b: "#70514f", a: "#dbc5aa" },
  apron: { a: "#7a949e", b: "#675c58", c: "#fbf3e5" },
  bigplant: { a: "#6e7b4e", b: "#a85d52" },
  birdcage: { c: "#b68d5b", a: "#d5ac66" },
  books: { a: "#954b50", c: "#3e4c65" },
  bunny: { a: "#f8ecdd", c: "#c47d7a" },
  byobu: { a: "#e5b468", b: "#3e2a2a" },
  cactus: { a: "#93956f", b: "#bd775e" },
  candle: { c: "#b87630" },
  cat: { a: "#2c272e", c: "#e3a629" },
  chandefloor: { c: "#e0a55e" },
  chandelier: { c: "#e3b174" },
  clawtub: { a: "#d39990", c: "#a77854" },
  cushion: { a: "#6b6f55" },
  dollhouse: { a: "#d8a296", b: "#617a89" },
  fern: { a: "#757b40", b: "#be8554" },
  flowers: { a: "#d69798", b: "#6b767d", c: "#817953" },
  hangplant: { a: "#72724f", b: "#e6d4b8" },
  hatstand: { a: "#393c58", b: "#8a5248" },
  hibachi: { a: "#1f3964", c: "#353642" },
  lectern: { a: "#842f3d", b: "#6d4f49", c: "#b37e4f" },
  mannequin: { a: "#2c3254", b: "#5d4443", c: "#d9c4af" },
  monstera: { a: "#45523b", b: "#565356" },
  owl: { a: "#9c6658", c: "#5f5a6e" },
  padlock: { a: "#d0a06c", c: "#bdb5ae" },
  pdoll: { a: "#557083", b: "#cd9569" },
  plant: { a: "#575f2f", b: "#f3dcc3" },
  raven: { b: "#594345", a: "#2d2e3c" },
  rockhorse: { a: "#f0e1cf", b: "#844549", c: "#6d504c" },
  rosebush: { a: "#ab594e", c: "#5e6143", b: "#b26f59" },
  rosedome: { a: "#943439", b: "#6f524e" },
  safe: { a: "#4d5747", c: "#a97d44" },
  sewing: { b: "#665156", a: "#d43a4b" },
  sheep: { a: "#fceedf", b: "#604441", c: "#bf885c" },
  teddy: { a: "#c88465", c: "#8f4247" },
  trunk: { a: "#8f4d33", c: "#cf9b4f" },
  typewriter: { a: "#262124", b: "#665355", c: "#deb176" },
  wform: { a: "#f2e1c7", b: "#674542" },
  wrack: { b: "#453232", a: "#bf827c" },
};
/* ---------- 부위 지도로 색 바꾸기 (기본 그림) ----------
   FURN_MASK['가구_방향'] = [절반 크기 가로 칸 수, 이어 적은 부위] — . 그대로 두는 물건 · , a · : b · ; c · ! 앞 장면과 같음, 뒤 글자는 칸 수(64진법)
   부위가 정확히 나뉘어 있어 옆 부위로 색이 번지지 않음. 명암은 그 부위의 가운데 밝기에서 얼마나 밝고 어두운지로 다시 만듦 */
const FMC = {}, FM64 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
function furnMask(key) { if (FMC[key]) return FMC[key]; const m = typeof FURN_MASK !== 'undefined' && FURN_MASK[key]; if (!m) return null;
  const s = m[1], out = []; for (let i = 0; i < s.length;) { const v = '.,:;!'.indexOf(s[i++]); let n = 0; while (i < s.length && '.,:;!'.indexOf(s[i]) < 0) n = n * 64 + FM64.indexOf(s[i++]); for (; n > 0; n--) out.push(v); }
  if (m[2]) { const F = out.length / m[2]; for (let i = F; i < out.length; i++) if (out[i] === 4) out[i] = out[i - F]; }   // 움직이는 그림: ! = 바로 앞 장면과 같은 부위
  return FMC[key] = { w: m[0], d: Uint8Array.from(out) }; }
/* 한 부위의 색 변환표: r = 원래 부위 [가운데 L,a,b], lo = 원래 부위에서 가장 어두운 쪽 L, hi = 가장 밝은 쪽 L */
function shadeMap(r, lo, hi, to) { const t = hexLab(to);
  let base = t[0]; if (base < 30) base += (30 - base) * .3; if (base > 90) base -= (base - 90) * .45;   // 아주 어두운 색·아주 밝은 색도 주름과 결이 보일 자리를 남김
  const up0 = Math.max(4, hi - r[0]), dn0 = Math.max(6, r[0] - lo), kd = Math.min(Math.max(.45, Math.min(1.65, base / Math.max(20, r[0]))), Math.max(.3, (base - 3) / dn0)), ku = Math.min(base < 30 ? .8 : 1, (99 - base) / up0);
  const rk = .3 * Math.min(1, base / Math.max(1, r[0]));
  return c => { const d = c[0] - r[0], L = d < 0 ? Math.max(3, base + d * kd - (r[0] < 62 && base > 55 ? Math.min(1, Math.pow(Math.max(0, -d / dn0 - .25) / .85, 1.6)) * (base - 50) * .5 : 0)) : Math.min(99.5, base + d * ku), q = Math.max(0, Math.min(1.1, L / base));
    const cf = (d < 0 ? .45 + .55 * q : 1 - .35 * (L - base) / Math.max(8, 100 - base)) * .96, e = c[0] / Math.max(12, r[0]), w = d < 0 ? Math.min(.5, Math.max(0, (.86 - q) * 1.15)) : 0;   // 밝은 색으로 바꾼 나무도 외곽선은 또렷하게 · 진한 선은 저택 가구의 갈색 외곽선 쪽으로 조금
    const ra = (c[1] - r[1] * e) * rk, rb = (c[2] - r[2] * e) * rk;
    return labRgb(L, (t[1] * cf + ra) * (1 - w) + 9 * w, (t[2] * cf + rb) * (1 - w) + 4 * w); }; }
/* KP가 저장한 그림이라도 기본 그림과 거의 같으면(도트 열 중 아홉 이상) 같은 부위 지도를 씀. 돌려주는 값: 지도 | null(다른 그림) | undefined(기본 그림을 아직 불러오는 중) */
const FMM = {};
function maskFor(k, d, url) { const m = furnMask(k + '_' + d), bu = baseUrl(k, d); if (!m || !bu || !url) return null; if (url === bu) return m;
  const id = k + d + ':' + url.length + ':' + url.slice(-60); if (id in FMM) return FMM[id];
  const a = cfImg(url), b = cfImg(bu); if (!a || !b) return (CFIMG[bu] || {}).bad || (CFIMG[url] || {}).bad ? null : undefined;
  const W = m.w, H = m.d.length / W, sm = im => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
  if (a.width % W || a.width * H !== a.height * W) return FMM[id] = null;
  const p = sm(a), q = sm(b); let n = 0, ok = 0; for (let i = 0; i < p.length; i += 4) { const x = p[i + 3] > 0, y = q[i + 3] > 0; if (!x && !y) continue; n++; if (x && y && Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) < 60) ok++; }
  return FMM[id] = n && ok / n >= .9 ? m : null; }
/* 벽지 · 바닥 무늬: 한 재료로 된 무늬는 통째로, 금색 별 · 꽃 · 흰 칸처럼 다른 재료는 원래 색 그대로 */
const TILE_KEEP = { stripe: c => c[2] > 20, night: c => c[2] > 5, floral: c => c[0] < 84 || Math.hypot(c[1], c[2]) > 22, plaid: c => c[2] > -3, argyle: c => c[2] > 14, gothic: c => c[2] > 8, checker: c => c[0] > 45, hex: c => c[2] > 6 || c[0] > 82, rosevine: c => c[0] < 89, encaustic: c => c[1] < 22, cobble: c => c[1] < -4, fleur: c => c[0] > 24, bell: c => c[0] < 84, tatami: c => c[0] < 40, starwood: c => c[0] > 44.5 };
function tileRecolor(p, k, to) { const keep = TILE_KEEP[k], memo = new Map(), L = []; for (let i = 0; i < p.length; i += 4) { const id = p[i] << 16 | p[i + 1] << 8 | p[i + 2]; let c = memo.get(id); if (!c) memo.set(id, c = { c: rgbLab(p[i], p[i + 1], p[i + 2]) }); if (c.k === undefined) c.k = !!(keep && keep(c.c)); if (!c.k) L.push(c.c); }
  if (!L.length) return; L.sort((a, b) => a[0] - b[0]); const at = f => L[Math.min(L.length - 1, Math.floor(L.length * f))], mid = L.slice(Math.floor(L.length * .4), Math.ceil(L.length * .6)), av = j => mid.reduce((x, y) => x + y[j], 0) / mid.length;
  const A = av(1), B = av(2), f = shadeMap([at(.5)[0], A, B], at(.02)[0], at(.98)[0], to); memo.forEach(c => { if (!c.k) c.o = f([c.c[0], A + (c.c[1] - A) * .15, B + (c.c[2] - B) * .15]); });
  for (let i = 0; i < p.length; i += 4) { const o = memo.get(p[i] << 16 | p[i + 1] << 8 | p[i + 2]).o; if (o) { p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; } } }
/* 이 가구에서 실제로 색이 바뀌는 부위만 (기본 그림일 때) */
/* 새로 손본 기본 그림: 저장해 둔 그림이 손보기 전 그림과 모양이 같으면 새 그림으로 보여 줌 (undefined = 아직 불러오는 중) */
const PIC_NEW = new Set(['chair_2']), PSW = {};
/* 예전에 배포한 기본 그림의 지문: 저장해 둔 그림이 이것과 점 하나까지 같으면(직접 고친 적 없음) 정리된 지금 그림으로 보여 줌 */
const PIC_OLD = {cactus_0:[730777070],apron_0:[937972935],archwin_0:[563654596],bigplant_0:[594533968,1060096288,3422771465],birdcage_0:[710212780,1755002322,3691876430,3920927959],books_0:[755539123,2785439699],bunny_0:[644560990,966552510,3056188430],cabinet_0:[1489257441],candle_0:[3035955688],canopy_9:[624015512],cat_0:[3843458476],chair_2:[1153912260],chandefloor_0:[1057266437,3716264693],chandelier_0:[1527964101,3363556677],chest_0:[3386319688],chest_1:[339318040,2067665446],clawtub_0:[76544015,205773967,2992339796],ctable_0:[1940402004,3172711792],desk_0:[2798309246],desk_2:[299054989,771775889],dollhouse_0:[3119177748],dresser_1:[3576714520],dtable_0:[1085620758,1651130878],envy_0:[3846190581],fern_0:[4031965096],fireplace_0:[3620636504,3882520133],gallery_0:[54735893,782903681],garland_0:[1522747203],gclock_0:[18510051],globe_0:[2603220159],gluttony_0:[1521589574,1720375713,2006549974,3995121079],gramophone_0:[3561396524],greed_0:[4091056278],hangplant_0:[1512179681,2707474341],harp_0:[2820053923],hatstand_0:[568726981,1280504357],hibachi_0:[1527999315,1628926951],lamp_0:[1813930098,2330064404,2960648123],monstera_0:[209979754,3744937407],owl_0:[3750550916,3932077682],padlock_0:[644771278,892867596],painting_0:[178344389],pdoll_0:[4152631123,223871780,1403652870,2243624406,4147757424],piano_1:[765285248,3353039472,3990877896],plant_0:[1242429794],pride_0:[2200028546,2315328050],raven_0:[3870302406],rockhorse_0:[4283646180],rosebush_0:[2345921470,3841730412],rosedome_0:[2140050136],roundwin_0:[1080751323],rtable_0:[3548041831,3586660799,3949888227],sconce_0:[2738778019],sewing_0:[903044764,1541428272],sheep_0:[835709949,878557125],sloth_0:[140428527,688818569,2383871997],tallshelf_0:[1795007507,3004753249],tallwin_0:[461547107],teacart_0:[1192243300,3832006024],teaset_0:[1793757122,3276129826],teddy_0:[1899145887,2543512432,3128934204],wallshelf_0:[745701282,1218984392,1866734823,3209320041],window_0:[3569920476],wrack_0:[1265644185,1790984449],wrath_0:[4001830149]};
const picHash = p => { let h = 0x811c9dc5; for (let i = 0; i < p.length; i += 4) h = Math.imul(h ^ (p[i + 3] ? (p[i] << 16 | p[i + 1] << 8 | p[i + 2] | 0x1000000) : 0), 0x01000193) >>> 0; return h; };
/* 흰 배경이 덜 지워진 채 저장된 옛 그림: 희끗한 점 · 뚫린 구멍을 뺀 나머지가 기본 그림과 거의 같으면 정리된 기본 그림으로 보여 줌 */
const WHITE_OLD = new Set(['plant_0', 'cactus_0', 'flowers_0']), WOLD = {};
function whiteOld(k, pk, url, bu) { const id = k + pk + url.length + url.slice(-60); if (id in WOLD) return WOLD[id];
  const a = cfImg(url), b = cfImg(bu); if (!a || !b) return (CFIMG[bu] || {}).bad || (CFIMG[url] || {}).bad ? false : undefined;
  const nb = (BASE_ART[k] || {})[pk] || 1, W = b.width / 2, H = b.height / nb / 2, na = a.height / a.width * W / H; if (!na || na % 1) return WOLD[id] = false;
  const px = (im, n) => { const c = document.createElement('canvas'); c.width = W; c.height = H * n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, W, H * n); return g.getImageData(0, 0, W, H * n).data; }, p = px(a, na), q = px(b, nb), N = W * H * 4;
  const wh = (d, i) => { const lo = Math.min(d[i], d[i + 1], d[i + 2]); return d[i + 3] > 0 && lo >= 140 && Math.max(d[i], d[i + 1], d[i + 2]) - lo <= 60; };
  let bad = 0, n = 0, ok = 0, base = 0; for (let f = 0; f < na; f++) for (let j = 0; j < N; j += 4) { const i = f * N + j, e = (f % nb) * N + j; if (q[e + 3]) base++; if (wh(p, i) && !wh(q, e)) bad++; else if (p[i + 3] && q[e + 3]) { n++; if (Math.abs(p[i] - q[e]) + Math.abs(p[i + 1] - q[e + 1]) + Math.abs(p[i + 2] - q[e + 2]) < 90) ok++; } }
  return WOLD[id] = base > 0 && bad / base >= .006 && n / base >= .75 && ok / n >= .9; }
function ovSwap(k, pk, url) { const bu = baseUrl(k, pk); if (bu && url && url !== bu && (WHITE_OLD.has(k + '_' + pk) || HOLE_FIX.has(k + '_' + pk))) { const w = whiteOld(k, pk, url, bu); if (w === undefined) return undefined; if (w) return bu; } const old = PIC_OLD[k + '_' + pk]; if ((!old && !PIC_NEW.has(k + '_' + pk)) || !bu || !url || url === bu) return url; const id = k + pk + url.length + url.slice(-60); if (id in PSW) return PSW[id];
  const a = cfImg(url), b = cfImg(bu); if (!a || !b) return (CFIMG[bu] || {}).bad || (CFIMG[url] || {}).bad ? url : undefined; const al = (im, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }, p = al(a, a.width / 2, a.height / 2); let n = 0, ok = 0; if (old && old.includes(picHash(p))) return PSW[id] = bu; if (a.width * b.height !== b.width * a.height) return PSW[id] = url; const q = al(b, b.width / 2, b.height / 2); if (!PIC_NEW.has(k + '_' + pk)) return PSW[id] = url;
  for (let i = 3; i < p.length; i += 4) { if (!p[i] && !q[i]) continue; n++; if (p[i] && q[i]) ok++; } return PSW[id] = n && ok / n >= .96 ? bu : url; }
function maskParts(k) { const o = FOV[k]; if (!o || !o.pics) return null; const has = {}; for (const d in o.pics) { const m = maskFor(k, d, ovSwap(k, d, o.pics[d])); if (!m) return null; ['a', 'b', 'c'].forEach((s, i) => { if (!has[s] && m.d.includes(i + 1)) has[s] = true; }); } return has; }
function maskRecolor(p, w, m, tos) {   // p: 픽셀, tos: [_, a색, b색, c색] (없으면 그대로)
  const S = Math.round(w / m.w), n = p.length >> 2, at = i => m.d[(((i / w) | 0) / S | 0) * m.w + ((i % w) / S | 0)], lab = new Map();
  const LB = i => { const k = p[i * 4] << 16 | p[i * 4 + 1] << 8 | p[i * 4 + 2]; let v = lab.get(k); if (!v) lab.set(k, v = rgbLab(p[i * 4], p[i * 4 + 1], p[i * 4 + 2])); return v; };
  const edge = (i, s) => { const x = i % w, y = (i / w) | 0; return [[S, 0], [-S, 0], [0, S], [0, -S]].some(([a, b]) => { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y * w + X >= n) return false; const j = Y * w + X; return p[j * 4 + 3] && at(j) !== s; }); };   // 옆 부위와 맞닿은 밝은 점은 밝히지 않음 (흰 점이 튀지 않게)
  for (let s = 1; s < 4; s++) { if (!tos[s]) continue; const list = []; for (let i = 0; i < n; i++) if (p[i * 4 + 3] && at(i) === s) list.push(i); if (!list.length) continue;
    const ls = list.map(LB).sort((x, y) => x[0] - y[0]), md = f => ls[Math.min(ls.length - 1, Math.floor(ls.length * f))], mid = ls.slice(Math.floor(ls.length * .4), Math.ceil(ls.length * .6)), av = j => mid.reduce((x, y) => x + y[j], 0) / mid.length;
    const r0 = [md(.5)[0], av(1), av(2)], f = shadeMap(r0, md(.03)[0], md(.98)[0], tos[s]), memo = new Map();
    for (const i of list) { let c = LB(i); if (c[0] > r0[0] && edge(i, s)) c = r0; let o = memo.get(c); if (!o) memo.set(c, o = f(c)); p[i * 4] = o[0]; p[i * 4 + 1] = o[1]; p[i * 4 + 2] = o[2]; } } }
/* KP가 저장한 그림에도 남아 있는 흰 여백 점 지우기: 기본 그림과 같은 그림인데, 기본 그림에서는 비어 있는 칸의 밝은 회백색 점만 */
const HOLE_FIX = new Set(['hatstand_0', 'chandefloor_0', 'clawtub_0', 'ctable_0', 'desk_2', 'piano_1', 'chandelier_0', 'rtable_0', 'rosebush_0', 'gallery_0', 'bigplant_0', 'birdcage_0', 'monstera_0', 'fern_0', 'hangplant_0', 'chest_1']), HOLED = {};
/* 반대로 그림 안쪽에 구멍이 뚫려 있던 것: 저장해 둔 그림의 빈 칸만 기본 그림으로 메움 */
const GAP_FIX = new Set(['sloth_0', 'fireplace_0', 'tallshelf_0', 'wallshelf_0', 'books_0', 'dtable_0', 'wrack_0', 'teaset_0', 'hibachi_0', 'pride_0', 'gluttony_0', 'padlock_0', 'teacart_0']);
function ovHoles(k, url, pk, im) { const kd = k + '_' + pk; const gap = GAP_FIX.has(kd); if ((!gap && !HOLE_FIX.has(kd)) || url === baseUrl(k, pk) || !maskFor(k, pk, url)) return im; const id = kd + url.length + url.slice(-60); if (HOLED[id]) return HOLED[id];
  const b = cfImg(baseUrl(k, pk)); if (!b) return im; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(b, 0, 0, c.width, c.height); const q = g.getImageData(0, 0, c.width, c.height).data;
  g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) if (gap) { if (!p[i + 3] && q[i + 3]) for (let j = 0; j < 4; j++) p[i + j] = q[i + j]; } else if (p[i + 3] && !q[i + 3]) { const lo = Math.min(p[i], p[i + 1], p[i + 2]), hi = Math.max(p[i], p[i + 1], p[i + 2]); if (lo >= 140 && hi - lo <= 48) p[i + 3] = 0; }
    else if (p[i + 3] && q[i + 3]) { const lo = Math.min(p[i], p[i + 1], p[i + 2]), hi = Math.max(p[i], p[i + 1], p[i + 2]); if (lo >= 200 && hi - lo <= 14 && Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 150) { if (k === 'gallery') p[i + 3] = 0; else for (let j = 0; j < 3; j++) p[i + j] = q[i + j]; } }   // 안쪽에 남은 흰 배경
  const fb = { piano_1: [18, 0, 25, 17] }[kd]; if (fb) { const S = c.width / 64; for (let y = fb[1] * S; y < fb[3] * S; y++) for (let x = fb[0] * S; x < fb[2] * S; x++) { const i = (y * c.width + x) * 4; for (let j = 0; j < 4; j++) p[i + j] = q[i + j]; } }   // 반쯤 깨져 있던 초를 온전한 초로
  g.putImageData(d, 0, 0); return HOLED[id] = c; }
function ovRecolored(k, url, col, pk) {
  url = ovSwap(k, pk || 0, url); if (!url) return null;
  const im = cfImg(url); if (!im) return null; const defNow = defCol(k), defs = Object.assign({}, defNow, FURN_DEF0[k] || {}), cur = Object.assign({}, defNow, col || {}), map = {};
  Object.keys(defs).forEach(s => { if (!cur[s] || cur[s].toLowerCase() === defs[s].toLowerCase() || cur[s].toLowerCase() === (defNow[s] || '').toLowerCase()) return; const Bm = ramp(cur[s]); [defs[s], defNow[s]].filter(Boolean).forEach(dh => { const A = ramp(dh); ['L', 'l', 't', 'f', 'd', 'o'].forEach(q => { const a = A[q].toLowerCase(); if (!(a in map)) map[a] = Bm[q]; }); }); });
  if (!Object.keys(map).length) return ovHoles(k, url, pk || 0, im);
  const key = url.length + ':' + url.slice(-40) + JSON.stringify(map) + JSON.stringify(col || {}) + (pk || 0); if (OVC[key]) return OVC[key];
  const mk = maskFor(k, pk || 0, url); if (mk === undefined) return null;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(ovHoles(k, url, pk || 0, im), 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  if (mk) { const same = (s, h) => (h || '').toLowerCase() === cur[s].toLowerCase(); maskRecolor(p, c.width, mk, [null].concat(['a', 'b', 'c'].map(s => !cur[s] || same(s, defNow[s]) || same(s, defs[s]) ? null : cur[s]))); g.putImageData(d, 0, 0); return OVC[key] = c; }
  const hx = (r, gg, b) => '#' + [r, gg, b].map(v => v.toString(16).padStart(2, '0')).join('');
  const p0 = ART_REF[k] ? p.slice() : null; let hit = 0, op = 0; for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; op++; const m = map[hx(p[i], p[i + 1], p[i + 2])]; if (m) { const v = deHex(m); p[i] = v[0]; p[i + 1] = v[1]; p[i + 2] = v[2]; hit++; } }
  if (p0 && hit < op * .15) {   // 기본색 명암이 (거의) 없음 → 우연히 같은 색 몇 점은 되돌리고 기준색으로 찾아서 바꿈
    p.set(p0);   // 기본색 명암이 하나도 없음 → 기준색으로 찾아서 바꿈
    const R = ART_REF[k], B = (ART_BOX[k] || {}), dd = ovDimDir(pk || 0), nf = Math.max(1, ((FOV[k] || {}).picN || {})[pk || 0] || 1), fh = c.height / nf, parts = Object.keys(R).map(s => { const bx = (B[s] || {})[dd], box = bx && bx.map((v, j) => Math.round(v * (j % 2 ? fh : c.width))), ins = artSplitFn((ART_SPLIT[k] || {})[s], dd, c.width, fh);   // 움직이는 그림은 장면마다 같은 자리
      return { tol: (ART_TOL[k] || {})[s], ref: R[s], to: cur[s] && cur[s].toLowerCase() !== (defNow[s] || '').toLowerCase() && cur[s].toLowerCase() !== (defs[s] || '').toLowerCase() ? cur[s] : null, box: nf > 1 ? null : box, inside: nf > 1 ? (ins ? (x, y) => ins(x, y % fh) : box ? (x, y) => { y %= fh; return x >= box[0] && x < box[2] && y >= box[1] && y < box[3]; } : null) : ins }; });
    if (parts.some(q => q.to)) {
      const IT = (ART_ITEMS[k] || {})[dd];
      if (IT) { const keys = Object.keys(R); parts.forEach((q, j) => { if (!q.to) return; const s = keys[j], rs = IT.filter(o => o.p.includes(s)); const solo = parts.map((x, n) => n === j ? x : Object.assign({}, x, { to: null }));
          const qd = p0.slice(); hueRecolorData(qd, solo, c.width); if (rs.length) artItemsKeep(qd, p0, c.width, c.height, fh, rs, R[s]);
          for (let i = 0; i < p.length; i += 4) if (qd[i] !== p0[i] || qd[i + 1] !== p0[i + 1] || qd[i + 2] !== p0[i + 2]) { p[i] = qd[i]; p[i + 1] = qd[i + 1]; p[i + 2] = qd[i + 2]; } }); }
      else hueRecolorData(p, parts, c.width);
      const kp = (ART_KEEP[k] || {})[dd]; if (kp) { const X0 = Math.round(kp[0] * c.width), Y0 = Math.round(kp[1] * c.height), X1 = Math.round(kp[2] * c.width), Y1 = Math.round(kp[3] * c.height);   // 사진 같은 안쪽 그림은 그대로
        for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = (y * c.width + x) * 4; p[i] = p0[i]; p[i + 1] = p0[i + 1]; p[i + 2] = p0[i + 2]; } } }
  }
  g.putImageData(d, 0, 0); return OVC[key] = c;
}
/* 저장해 둔 그림이 예전 기본 그림 그대로라 새 그림으로 바꿔 보여 줄 때는 빠르기도 새 그림 것으로 */
function picTime(k, o, pk) { const u = (o.pics || {})[pk], bu = baseUrl(k, pk); return bu && u !== bu && ovSwap(k, pk, u) === bu ? { n: BASE_ART[k][pk], ms: BASE_MS[k] || 260, fms: BASE_FMS[k] } : { n: (o.picN || {})[pk], ms: (o.picMs || {})[pk], fms: (o.picFms || {})[pk] }; }
function ovDraw(g, k, pk1, x, y, col, dir, t, noAnim) {
  const o = FOV[k], pk = pk1 - 1, im = ovRecolored(k, o.pics[pk], col, pk); if (!im) return; const dm = dimsOf(k, dir);
  const q = picTime(k, o, pk); stripDraw(g, im, q.n, q.ms, x, y, dm.w * T, dm.h, dir === 3, q.fms);
  if (FSP && ovAnimOn(k, o) && !noAnim && !((q.n || 1) > 1)) ovMotion(g, k, x, y, col, dir, t);   // 새 그림에 움직임이 있으면 옛 움직임은 안 겹침
}
/* 원래 움직임 겹치기: 직접 켠 것 · 자동 다듬기 그림 · 새 그림과 잘 맞는 가구(촛대·김)만 */
const OV_ANIM_OK = new Set(['candle', 'teaset', 'teacart']);
const ovAnimOn = (k, o) => !!o && o.anim !== false && !!(o.animSet || o.auto || OV_ANIM_OK.has(k));
/* 원래 가구에서 움직이는 부분(불꽃·김 등)만 찾아서 겹쳐 그림 */
const OVMASK = {};
function ovMaskOf(k, dir) {
  const key = k + '|' + (dir || 0); if (key in OVMASK) return OVMASK[key];
  const dm = dimsOf(k, dir), w = dm.w * 64, h = Math.max(2, Math.round(dm.h * 2)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; snapCtx(g, 2); let base = null; const diff = new Uint8Array(w * h); let any = false;
  for (let t = 0; t < 48; t++) { g.clearRect(0, 0, w, h); try { ORIG_DS(g, k, 0, 0, t, null, null, dir); } catch (e) { break; } const d = g.getImageData(0, 0, w, h).data;
    if (!base) { base = d; continue; } for (let i = 0, j = 0; i < d.length; i += 4, j++) if (!diff[j] && (d[i] !== base[i] || d[i + 1] !== base[i + 1] || d[i + 2] !== base[i + 2] || d[i + 3] !== base[i + 3])) { diff[j] = 1; any = true; } }
  if (!any) return OVMASK[key] = null;
  const m = document.createElement('canvas'); m.width = w; m.height = h; const mg = m.getContext('2d'), md = mg.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let on = false; for (let dy = -1; dy <= 1 && !on; dy++) for (let dx = -1; dx <= 1 && !on; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && diff[Y * w + X]) on = true; } if (on) md.data[(y * w + x) * 4 + 3] = 255; }
  mg.putImageData(md, 0, 0); return OVMASK[key] = m;
}
const ovHasAnim = k => ovDirs(k).some(([d]) => !!ovMaskOf(k, d)) || (FURN[k] && FURN[k].dirs && !!ovMaskOf(k, 3));
let OVOFF = null;
function ovMotion(g, k, x, y, col, dir, t) {
  const m = ovMaskOf(k, dir); if (!m) return; if (!OVOFF) OVOFF = document.createElement('canvas'); const c = OVOFF; if (c.width !== m.width || c.height !== m.height) { c.width = m.width; c.height = m.height; }
  const og = c.getContext('2d'); og.setTransform(1, 0, 0, 1, 0, 0); og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, c.width, c.height); og.imageSmoothingEnabled = false;
  snapCtx(og, 2); ORIG_DS(og, k, 0, 0, t || 0, null, col, dir); og.setTransform(1, 0, 0, 1, 0, 0); og.globalCompositeOperation = 'destination-in'; og.drawImage(m, 0, 0); og.globalCompositeOperation = 'source-over';
  const dm = dimsOf(k, dir), S = g._S || 1; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(c, Math.round(x * S), Math.round(y * S), Math.round(dm.w * T * S), Math.round(dm.h * S)); g.restore();
}
/* 장면 그림 미리보기 (첫 장면만) */
function stripThumb(url, n, hgt) { n = Math.max(1, n || 1); return `<span style="display:inline-block;height:${hgt}px;width:${hgt}px;background:#2a2420 url('${url}') no-repeat center top/contain;image-rendering:pixelated;${n > 1 ? `background-size:auto ${hgt * n}px;` : ''}"></span>${n > 1 ? `<span class="badge" style="margin-left:-14px">${n}</span>` : ''}`; }
/* 원래 그림을 도트 그림(PNG)으로 */
function ovOrigPng(k, dir) {
  if (dir === OV_SHUT) { const was = window.HI_CLOSED; window.HI_CLOSED = true; try { return ovOrigPng(k, 0); } finally { window.HI_CLOSED = was; } }   // 커튼 친 원래 모습
  if (dir === OV_NOBUNNY) { const was = window.HI_NOBUNNY; window.HI_NOBUNNY = true; try { return ovOrigPng(k, 0); } finally { window.HI_NOBUNNY = was; } }   // 토끼 인형 없는 원래 모습
  const dm = dimsOf(k, dir), w = dm.w * 64 * FZ, h = Math.max(2, Math.round(dm.h * 2 * FZ)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; snapCtx(g, 2 * FZ); ORIG_DS(g, k, 0, 0, 0, null, null, dir);
  const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 128) d.data[i + 3] = 0; else d.data[i + 3] = 255;
  g.putImageData(d, 0, 0); return c.toDataURL('image/png');
}
let OVD = null;
/* ✨ 자동 다듬기 (1차): 원래 그림 → 2배 도트로 늘릴 때 계단을 부드럽게(Scale2x) + 코지 게임풍 명암
   - 바깥 테두리: 같은 색의 2단계 진한 색 (검정 아님)   - 윗면: 1단계 밝게   - 아랫면: 1단계 어둡게
   - 색 바꾸기 되는 부분은 그 색의 명암 6단계 안에서만 바꿔서 PL이 바꾼 색도 그대로 먹음 */
const FR_STEPS = ['L', 'l', 't', 'f', 'd', 'o'];
function fRefinePng(k, dir) {
  const dm = dimsOf(k, dir), w = dm.w * 64, h = Math.max(2, Math.round(dm.h * 2)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; snapCtx(g, 2); ORIG_DS(g, k, 0, 0, 0, null, null, dir);
  const src = g.getImageData(0, 0, w, h).data, P = new Uint32Array(w * h);
  for (let i = 0; i < w * h; i++) P[i] = src[i * 4 + 3] < 128 ? 0 : ((src[i * 4] << 16) | (src[i * 4 + 1] << 8) | src[i * 4 + 2]) + 0x1000000;   // 0 = 빈칸
  // Scale2x
  const W = w * 2, H = h * 2, Q = new Uint32Array(W * H), at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : P[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const E = P[y * w + x], A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    let e0 = E, e1 = E, e2 = E, e3 = E; if (C === A && C !== D && A !== B) e0 = A; if (A === B && A !== C && B !== D) e1 = B; if (D === C && D !== B && C !== A) e2 = C; if (B === D && B !== A && D !== C) e3 = D;
    if (!E) { e0 = e1 = e2 = e3 = 0; }   // 빈칸은 늘리지 않음 (테두리가 밖으로 번지지 않게)
    Q[(2 * y) * W + 2 * x] = e0; Q[(2 * y) * W + 2 * x + 1] = e1; Q[(2 * y + 1) * W + 2 * x] = e2; Q[(2 * y + 1) * W + 2 * x + 1] = e3; }
  // 색 → (명암 단계표, 몇 번째)
  const R = {}; Object.values(defCol(k)).forEach(hex => { const rp = ramp(hex); FR_STEPS.forEach((q, i) => { const v = parseInt(rp[q].slice(1), 16) + 0x1000000; if (!(v in R)) R[v] = { rp, i }; }); });
  const mix = (v, to, t) => { const a = [(v >> 16) & 255, (v >> 8) & 255, v & 255], b = [(to >> 16) & 255, (to >> 8) & 255, to & 255], o = a.map((x, i) => Math.round(x + (b[i] - x) * t)); return ((o[0] << 16) | (o[1] << 8) | o[2]) + 0x1000000; };
  const step = (v, d) => { const r = R[v]; if (r) { const j = Math.max(0, Math.min(5, r.i + d)); return parseInt(r.rp[FR_STEPS[j]].slice(1), 16) + 0x1000000; } return d < 0 ? mix(v - 0x1000000, 0xfff0d0, .2 * -d) : mix(v - 0x1000000, 0x3a1e2a, .2 * d); };   // 색 바꾸기 안 되는 색: 따뜻하게 밝게 / 보랏빛 그늘
  const O = Q.slice(), q = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : Q[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Q[y * W + x]; if (!v) continue;
    if (!q(x - 1, y) || !q(x + 1, y) || !q(x, y - 1) || !q(x, y + 1)) { O[y * W + x] = step(v, 2); continue; }   // 바깥 테두리
    const up = q(x, y - 1), dn = q(x, y + 1); if (up !== v && dn === v) O[y * W + x] = step(v, -1); else if (dn !== v && up === v) O[y * W + x] = step(v, 1); }
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H; const og = oc.getContext('2d'), id = og.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const v = O[i]; if (!v) continue; const n = v - 0x1000000; id.data[i * 4] = (n >> 16) & 255; id.data[i * 4 + 1] = (n >> 8) & 255; id.data[i * 4 + 2] = n & 255; id.data[i * 4 + 3] = 255; }
  og.putImageData(id, 0, 0); return oc.toDataURL('image/png'); }
/* 시간대(낮·밤)에 따라 그림이 바뀌는 가구(창문 등)는 그림으로 굳히면 안 됨 */
function fTodDep(k) { if (typeof PUB === 'undefined') return false; const P0 = PUB, oc = P0 && P0.clock;
  const png = t => { if (!PUB) PUB = {}; PUB.clock = Object.assign({}, oc || {}, { tod: t }); try { return ovOrigPng(k, 0); } finally { if (P0) P0.clock = oc; else PUB = P0; } };
  try { return png('day') !== png('night'); } catch (e) { return false; } }
function ovAutoOne(k) { if (fTodDep(k)) return toast('시간대에 따라 바뀌는 가구라 자동 다듬기 안 돼요'); ovDirs(k).forEach(([d]) => { OVD.pics[d] = fRefinePng(k, d); OVD.picN[d] = 1; delete OVD.picMs[d]; delete OVD.picFms[d]; }); toast('자동 다듬기 · 저장해야 적용'); ovEdit(k); }
async function ovAutoAll(force) { const list = Object.entries(FURN).filter(([k, f]) => !f.custom && (force || !FOV[k]) && !fTodDep(k));
  if (!list.length) return toast('다듬을 가구 없음'); if (!confirm(`가구 ${list.length}개를 자동으로 다듬어서 '바꾼 그림'으로 저장할까요?${force ? '\n이미 바꾼 그림도 덮어써요.' : '\n이미 바꾼 가구는 건너뛰어요.'}\n(프리셋 '이 가구 원본'으로 하나씩 되돌릴 수 있어요)`)) return;
  let ok = 0, bad = 0; for (const [k] of list) { try { const pics = {}, picN = {}, picMs = {}; ovDirs(k).forEach(([d]) => { pics[d] = fRefinePng(k, d); picN[d] = 1; picMs[d] = 220; });
      if (JSON.stringify(pics).length > 900000) { bad++; continue; } await B.set('furnOv/' + k, { pics, picN, picMs, picFms: {}, anim: true, auto: 1, at: Date.now() }); ok++; if (ok % 10 === 0) toast(`다듬는 중 ${ok}/${list.length}`); } catch (e) { bad++; } }
  toast(`자동으로 다듬었어요 ${ok}개${bad ? ' · 실패 ' + bad : ''}`); render(); }
const fBuiltins = () => Object.entries(FURN).filter(([k, f]) => !f.custom);
const fDirOf = (k, d) => { const f = FURN[k]; return f && !f.wall && f.dirs ? d : 0; };
function fPresetList(self) { return [['원본 데이터', fBuiltins().map(([k, f]) => ['o|' + k, f.name + (k === self ? ' (이 가구 원본)' : '')])],
  ['바꾼 그림', fBuiltins().filter(([k]) => FOV[k] && FOV[k].pics).map(([k, f]) => ['e|' + k, f.name])], ['만든 가구', CFURN.filter(x => !x.del).map(x => ['c|' + x.id, x.name])]].filter(g => g[1].length); }
async function fPresetPic(pk, d, W) { const [src, id] = pk.split('|');
  if (src === 'o') { const dd = fDirOf(id, d), bu = baseUrl(id, dd); return bu ? { url: bu, n: BASE_ART[id][dd], ms: 260 } : { url: ovOrigPng(id, dd), n: 1 }; }
  const o = src === 'e' ? FOV[id] : CFURN.find(x => x.id === id), dd = src === 'e' ? fDirOf(id, d) : d, pics = (o && o.pics) || {}, pk2 = pics[dd] ? dd : 0, u = pics[pk2]; if (!u) return null;
  const dm = src === 'e' ? dimsOf(id, dd) : null, w = dm ? dm.w * 64 * FZ : ((dd === 1 ? o.d : o.w) || 1) * 64 * FZ, n = (o.picN || {})[pk2] || 1; return { url: await fToFull(u, n, w), n, ms: (o.picMs || {})[pk2] }; }
const fLayerSrc = W => ({ views: ['앞모습', '옆모습', '뒷모습'], list: fPresetList(null), get: (key, v) => fPresetPic(key, v, W) });
function ovPresetPick(k) { const L = fPresetList(k);
  modal(`<h2 style="color:var(--gold2);margin-top:0">📂 프리셋 불러오기</h2><p class="muted" style="font-size:.82rem;margin:0 0 6px">고른 그림으로 이 가구 그림을 바꿔요 · 저장해야 적용 · 크기가 다른 가구는 아래 가운데에 맞춰요</p>
    <select id="fpK" style="width:100%">${L.map(([g, it]) => `<optgroup label="${g}">${it.map(([v, n]) => `<option value="${v}" ${v === 'o|' + k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>
    ${ovDirs(k).length > 1 ? `<label class="f">방향</label><select id="fpD"><option value="a">전부</option>${ovDirs(k).map(([d, n]) => `<option value="${d}">${n}만</option>`).join('')}</select>` : ''}
    <div class="row" style="margin-top:10px"><button onclick="ovEdit('${k}')">취소</button><button class="primary" onclick="ovPresetGo('${k}')">불러오기</button></div>`); }
async function ovPresetGo(k) { const pk = $('#fpK').value, dv = ($('#fpD') || {}).value || 'a', ds = dv === 'a' ? ovDirs(k).map(x => x[0]) : [+dv];
  for (const d of ds) { if (pk === 'o|' + k) { delete OVD.pics[d]; delete OVD.picN[d]; delete OVD.picMs[d]; delete OVD.picFms[d]; continue; }   // 이 가구 원본 = 원래대로
    const s = dimsOf(k, d), W = s.w * 64 * FZ, H = Math.round(s.h * 2 * FZ), r = await fPresetPic(pk, d, W); if (!r || !r.url) continue;
    OVD.pics[d] = await fFit(r.url, r.n || 1, W, H); OVD.picN[d] = r.n || 1; if (r.ms) OVD.picMs[d] = r.ms; delete OVD.picFms[d]; }
  toast('프리셋 불러옴 · 저장해야 적용'); ovEdit(k); }
/* 다른 크기 그림을 이 칸(W×H) 아래 가운데에 맞춤 */
async function fFit(url, n, W, H) { const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); if (!im) return url; const fh = im.height / n; if (im.width === W && fh === H) return url;
  const c = document.createElement('canvas'); c.width = W; c.height = H * n; const g = c.getContext('2d'); for (let i = 0; i < n; i++) g.drawImage(im, 0, i * fh, im.width, fh, Math.round((W - im.width) / 2), i * H + H - fh, im.width, fh); return c.toDataURL('image/png'); }
/* 이름 · 가격 (기본 가구) */
const furnTalk = k => { const t = (FCFG.talks || {})[k]; return Array.isArray(t) && t.length ? t : (typeof ROOM_TALK !== 'undefined' && ROOM_TALK[k]) || []; };
function fItemInfo(k) { const f = FURN[k]; if (!f) return; const cur = furnTalk(k).join('\n'), def = ((typeof ROOM_TALK !== 'undefined' && ROOM_TALK[k]) || []).join(' / ');
  modal(`<h2 style="color:var(--gold2);margin-top:0">${f.custom ? '💬' : '🏷'} ${esc(f.name)}</h2>${f.custom ? '' : `<label class="f">이름</label><input id="fiN" maxlength="20" value="${esc(f.name)}">
    <label class="f">가격 (은화)</label><input id="fiC" type="number" min="0" value="${f.cost}"><p class="muted" style="font-size:.84rem">원래: ${esc(f._name)} · ${f._cost} 은화</p>`}
    <label class="f">방에서 누르면 뜨는 말 <span class="muted" style="font-size:.84rem">(한 줄에 하나 · 여러 줄이면 무작위)</span></label><textarea id="fiT" rows="3" maxlength="400" style="width:100%;resize:vertical" placeholder="비우면 원래 말">${esc(cur)}</textarea>${def ? `<p class="muted" style="font-size:.84rem;margin:2px 0 0">원래: ${esc(def)}</p>` : ''}
    <div class="row" style="margin-top:10px"><button onclick="closeModal()">취소</button><button class="primary" onclick="fItemSave('${k}')">저장</button></div>`); }
async function fItemSave(k) { const f = FURN[k], tl = $('#fiT').value.split('\n').map(x => x.trim().slice(0, 60)).filter(Boolean).slice(0, 10), def = (typeof ROOM_TALK !== 'undefined' && ROOM_TALK[k]) || [];
  const doc = { talks: { [k]: tl.length && tl.join('\n') !== def.join('\n') ? tl : null } };
  if (!f.custom) { const nm = $('#fiN').value.trim().slice(0, 20), c = Math.max(0, +$('#fiC').value || 0); doc.names = { [k]: nm && nm !== f._name ? nm : '' }; doc.costs = { [k]: c === f._cost ? null : c }; }
  try { await B.set('settings/furn', doc, true); closeModal(); toast('저장했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
const ovDirsAll = k => ovDirs(k).concat(typeof CURT_SHUT !== 'undefined' && CURT_SHUT[k] ? [[OV_SHUT, '커튼 친 모습']] : [], k === 'lust' ? [[OV_NOBUNNY, '토끼 인형 없는 모습 (토큰이 안고 있을 때)']] : []);   // 편집 · 내보내기용 (커튼 친 모습 포함)
const ovDirs = k => { const f = FURN[k]; return f.wall || !f.dirs ? [[0, '그림']] : [[0, '앞모습'], [1, '옆모습 (왼쪽 보기)'], [2, '뒷모습']]; };
function ovEdit(k) {
  const f = FURN[k]; if (!f || f.custom) return; if (!OVD || OVD.k !== k) { const o = FOV[k] || {}; OVD = { k, pics: Object.assign({}, o.pics || {}), picN: Object.assign({}, o.picN || {}), picMs: Object.assign({}, o.picMs || {}), picFms: Object.assign({}, o.picFms || {}), anim: !FOV[k] || ovAnimOn(k, o) }; Object.keys(OVD.pics).forEach(d => { const bu = baseUrl(k, d); if (bu && OVD.pics[d] !== bu && ovSwap(k, d, OVD.pics[d]) === bu) { const t = picTime(k, o, d); OVD.pics[d] = bu; OVD.picN[d] = t.n; OVD.picMs[d] = t.ms; if (t.fms) OVD.picFms[d] = t.fms; else delete OVD.picFms[d]; } }); }
  const hasAnim = ovHasAnim(k);
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎨 ${esc(f.name)} 그림 바꾸기</h2>
   <p class="muted" style="font-size:.85rem;margin:0 0 6px">원래 그림을 불러와서 고쳐요. 저장하면 이미 놓인 것까지 모든 방에서 바뀌어요. 안 그린 방향은 원래 그림.${Object.keys(f.parts || {}).length ? '<br>PL이 바꾼 색도 유지돼요. 원래 색(명암 그대로)으로 칠한 부분이 바뀌어요.' : ''}${f.pic ? '<br>PL이 그림을 넣으면 액자 안은 그 그림으로 보여요.' : ''}</p>
   ${ovDirsAll(k).map(([d, n]) => { const s = dimsOf(k, ovDimDir(d)); return `<div class="item" style="margin:4px 0"><div style="display:flex;align-items:center;gap:8px">${OVD.pics[d] ? stripThumb(OVD.pics[d], OVD.picN[d], 56) : `<span style="width:56px;text-align:center">${fprev(k, null, 56, d === 1 ? 1 : ovDimDir(d))}</span>`}<div><b>${n}</b> ${OVD.pics[d] ? '<span class="badge live">바꿈</span>' : '<span class="muted">원래 그림</span>'}<div class="muted" style="font-size:.82rem">${s.w * 64}×${Math.round(s.h * 2)}${(OVD.picN[d] || 1) > 1 ? ` · 장면 ${OVD.picN[d]}장` : ''}</div></div></div>
     <div class="row" style="flex:0 0 auto;gap:4px"><button class="sm primary" onclick="ovDraw1('${k}',${d})">🎨 그리기</button></div></div>`; }).join('')}
   ${hasAnim ? `<label style="display:block;margin-top:8px"><input type="checkbox" style="width:auto;margin:0 6px 0 0;vertical-align:middle" ${OVD.anim ? 'checked' : ''} onchange="OVD.anim=this.checked"> ✨ 원래 움직임(불꽃·김 등) 겹치기</label><p class="muted" style="font-size:.82rem;margin:2px 0 0">원래 움직임 겹치기 · 모양이 많이 다르면 끄기</p>` : ''}
   <div class="row" style="margin-top:10px"><button onclick="OVD=null;closeModal()">취소</button><button onclick="ovPresetPick('${k}')">📂 프리셋</button><button onclick="ovAutoOne('${k}')">✨ 자동 다듬기</button><button class="primary" onclick="ovSave('${k}')">저장</button></div>`);
  document.querySelectorAll('#mbox canvas.fprev').forEach(c => { c.style.imageRendering = 'pixelated'; paintPreview(c); });
}
async function ovDraw1(k, d) {
  const s = dimsOf(k, ovDimDir(d)), f = FURN[k], W = s.w * 64 * FZ, H = Math.round(s.h * 2 * FZ);
  const bu = baseUrl(k, d), orig = bu ? await baseFrame0(k, d, W, H) : ovOrigPng(k, d), src = OVD.pics[d] ? await fToFull(OVD.pics[d], OVD.picN[d], W) : orig;
  dotEdit({ W, H, src, orig, key: 'ov_' + k + '_' + d, n: OVD.pics[d] ? OVD.picN[d] || 1 : 1, ms: OVD.picMs[d], fms: OVD.picFms[d], foot: f.wall ? 0 : (s.d * 32 + 8) * FZ, rs: .5 / FZ,
    presets: { list: fPresetList(k), get: pk => fPresetPic(pk, d, W) }, layerSrc: fLayerSrc(W), title: f.name + ' · ' + ovDirsAll(k).find(x => x[0] === d)[1],
    onSave: (url, m) => { if (url) { OVD.pics[d] = url; OVD.picN[d] = m.n; OVD.picMs[d] = m.ms; if (m.fms) OVD.picFms[d] = m.fms; else delete OVD.picFms[d]; } else { delete OVD.pics[d]; delete OVD.picN[d]; delete OVD.picMs[d]; delete OVD.picFms[d]; } ovEdit(k); }, onCancel: () => ovEdit(k) });
  fSetBase(orig, '원래');
}
function fSetBase(url, name) { const im = new Image(), o = DE && DE.o; im.onload = () => { if (DE && DE.o === o) { DE.base = { img: im, a: .3, on: true, name }; deUI(); deDraw(); } }; im.src = url; }   // 도트 편집기 밑그림 (켜기·투명도 따로)
async function ovSave(k) {
  const pics = {}; Object.keys(OVD.pics).forEach(d => { if (!isBasePic(k, d, OVD.pics[d])) pics[d] = OVD.pics[d]; }); if (!Object.keys(pics).length) return ovReset(k, true);   // 기본 그림 그대로인 방향은 저장 안 함
  if (JSON.stringify(pics).length > 900000) return toast('그림이 너무 커요');
  const picN = {}, picMs = {}, picFms = {}; Object.keys(pics).forEach(d => { picN[d] = OVD.picN[d] || 1; picMs[d] = OVD.picMs[d] || 220; if (OVD.picFms && OVD.picFms[d]) picFms[d] = OVD.picFms[d]; });
  try { await B.set('furnOv/' + k, { pics, picN, picMs, picFms, anim: OVD.anim !== false, animSet: 1, at: Date.now() }); OVD = null; closeModal(); toast('그림을 변경했어요! 모든 방에 적용됐어요'); } catch (e) { toast('저장 실패: ' + (e.code || e.message)); }
}
async function ovReset(k, quiet) {
  if (!quiet && !confirm('이 가구를 원래 그림으로 되돌릴까요?')) return;
  try { await B.del('furnOv/' + k); OVD = null; closeModal(); toast('원래 그림으로 되돌렸어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}

/* ---------- 구독 ---------- */
function furnOnAuth(sub) {
  AUC_READY = false; AUCS = [];
  sub(B.onDoc('settings/furn', d => { furnCfgApply(d); softRender(); }));
  sub(B.onCol('furn', l => { CFURN = l; cfRegister(l); softRender(); }));
  sub(B.onCol('furnOv', l => { fovReset(l); cfRepaint(); softRender(); }));
  sub(B.onCol('auctions', l => { AUCS = l.sort((a, b) => (a.endAt || 0) - (b.endAt || 0)); AUC_READY = true; aucSync(); aucRefresh(); }));
}
setInterval(() => { if (AUC_READY) { aucSync(); if (document.getElementById('aucList')) aucRefresh(); } }, 10000);

/* ================= 가구 만들기 (KP · PL 공통) ================= */
let CFD = null;   // 만들고 있는 가구
const myCf = () => CFURN.filter(d => d.by === ME.uid && d.kind === 'pl' && !d.del);
function cfNew(kind) {
  if (kind === 'pl' && myCf().length >= (FCFG.plMax || 5)) return toast(`가구는 ${FCFG.plMax || 5}개까지 만들 수 있어요`);
  CFD = { kind, name: '', wall: false, w: 1, d: 1, H: 96, wy: null, cost: 50, cat: (FCATS[0] || ['bed'])[0], sell: true, pics: {} }; cfForm();
}
function cfEdit(id) { const d = CFURN.find(x => x.id === id); if (!d) return; CFD = JSON.parse(JSON.stringify(d)); CFD.pics = CFD.pics || {}; cfForm(); }
function cfFormRead() {
  const v = id => { const e = document.getElementById(id); return e ? e.value : null; };
  if (!document.getElementById('cfName')) return; CFD.name = v('cfName').trim(); CFD.wall = v('cfWall') === '1'; CFD.w = +v('cfW') || 1; CFD.d = +(v('cfD') || 1) || 1; CFD.H = +v('cfH') || 96;
  if (CFD.kind === 'kp') { CFD.cost = Math.max(0, +v('cfCost') || 0); CFD.cat = v('cfCat'); CFD.sell = document.getElementById('cfSell').checked; }
}
function cfDirs() { return CFD.wall ? [[0, '그림']] : [[0, '앞모습'], [1, '옆모습 (왼쪽 보기)'], [2, '뒷모습']]; }
function cfSize(dir) { return { W: (dir === 1 ? CFD.d : CFD.w) * 64 * FZ, H: CFD.H * FZ }; }
function cfForm() {
  const d = CFD, maxH = d.wall ? (WALL_H - 12) * 2 : 300, kp = d.kind === 'kp';
  modal(`<h2 style="color:var(--gold2);margin-top:0">✏ ${d.id ? '가구 고치기' : '가구 만들기'}</h2>
   <label class="f">이름</label><input id="cfName" value="${esc(d.name)}" maxlength="24" placeholder="예: 할머니의 재봉 상자">
   <div class="row" style="gap:6px;margin-top:6px"><div style="flex:1"><label class="f">놓일 자리</label><select id="cfWall" onchange="cfFormRead();cfForm()"><option value="0" ${d.wall ? '' : 'selected'}>바닥</option><option value="1" ${d.wall ? 'selected' : ''}>벽</option></select></div>
    <div style="flex:1"><label class="f">가로 칸</label><select id="cfW" onchange="cfFormRead();cfForm()">${[1, 2, 3, 4].map(n => `<option ${d.w === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    ${d.wall ? '' : `<div style="flex:1"><label class="f">깊이 칸</label><select id="cfD" onchange="cfFormRead();cfForm()">${[1, 2, 3].map(n => `<option ${d.d === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`}</div>
   <label class="f">높이 (도트) <span class="muted" id="cfHv">${d.H}</span></label><input id="cfH" type="range" min="16" max="${maxH}" step="2" value="${Math.min(maxH, d.H)}" oninput="$('#cfHv').textContent=this.value" onchange="cfFormRead();cfForm()">
   <p class="muted" style="font-size:.84rem;margin:2px 0 6px">칸 하나는 가로 64도트. ${d.wall ? '벽 높이는 최대 ' + maxH + '도트.' : '초록 점선 안이 바닥에 닿는 부분.'}</p>
   ${kp ? `<div class="row" style="gap:6px"><div style="flex:1"><label class="f">가격</label><input id="cfCost" type="number" min="0" value="${d.cost || 0}"></div><div style="flex:1"><label class="f">분류</label><select id="cfCat">${FCATS.map(([k, v]) => `<option value="${k}" ${d.cat === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div></div>
    <label style="display:block;margin-top:6px"><input type="checkbox" style="width:auto;margin:0 6px 0 0;vertical-align:middle" id="cfSell" ${d.sell !== false ? 'checked' : ''}> 가구점에서 팔기</label>` : ''}
   <div style="margin-top:8px">${cfDirs().map(([k, n]) => { const s = cfSize(k); return `<div class="item" style="margin:4px 0"><div style="display:flex;align-items:center;gap:8px">${d.pics[k] ? stripThumb(d.pics[k], (d.picN || {})[k], 48) : '<span class="muted" style="width:48px;text-align:center">없음</span>'}<div><b>${n}</b>${k === 0 ? '' : ' <span class="muted">(없어도 돼요)</span>'}<div class="muted" style="font-size:.82rem">${s.W}×${s.H}${((d.picN || {})[k] || 1) > 1 ? ` · 장면 ${d.picN[k]}장` : ''}</div></div></div>
     <div class="row" style="flex:0 0 auto;gap:4px"><button class="sm primary" onclick="cfDraw1(${k})">🎨 그리기</button>${d.pics[k] && k ? `<button class="sm" onclick="delete CFD.pics[${k}];cfForm()">✕</button>` : ''}</div></div>`; }).join('')}</div>
   <p class="muted" style="font-size:.84rem">옆모습 = 4방향 회전 · 장면 추가 = 움직이는 가구 (최대 4장)</p>
   <div class="row" style="margin-top:10px"><button onclick="CFD=null;closeModal();${kp ? "go('kfurn')" : 'openFurnShop()'}">취소</button><button class="primary" onclick="cfSave()">저장</button></div>`);
}
async function cfDraw1(k) {
  cfFormRead(); const s = cfSize(k);
  CFD.picN = CFD.picN || {}; CFD.picMs = CFD.picMs || {}; CFD.picFms = CFD.picFms || {};
  const src = CFD.pics[k] ? await fToFull(CFD.pics[k], CFD.picN[k], s.W) : null;
  dotEdit({ W: s.W, H: s.H, src, key: 'cf_' + (CFD.id || 'new') + '_' + k, n: CFD.picN[k] || 1, ms: CFD.picMs[k], fms: CFD.picFms[k], foot: CFD.wall ? 0 : ((k === 1 ? CFD.w : CFD.d) * 64 / 2 + 8) * FZ, rs: .5 / FZ,
    presets: { list: fPresetList(null), get: pk => fPresetPic(pk, k, s.W) }, layerSrc: fLayerSrc(s.W), title: (CFD.name || '새 가구') + ' · ' + cfDirs().find(x => x[0] === k)[1],
    onSave: (url, m) => { if (url) { CFD.pics[k] = url; CFD.picN[k] = m.n; CFD.picMs[k] = m.ms; if (m.fms) CFD.picFms[k] = m.fms; else delete CFD.picFms[k]; } else { delete CFD.pics[k]; delete CFD.picN[k]; delete CFD.picMs[k]; delete CFD.picFms[k]; } cfForm(); }, onCancel: () => cfForm() });
}
async function cfSave() {
  cfFormRead(); const d = CFD; if (!d.name) return toast('이름을 넣어 주세요'); if (!d.pics[0]) return toast(d.wall ? '그림을 그리기' : '앞모습은 꼭 그려 주세요');
  // 크기가 바뀌었으면 맞지 않는 그림은 다시 그려야 함
  const bad = []; await Promise.all(Object.keys(d.pics).map(k => new Promise(r => { const im = new Image(); im.onload = () => { const s = cfSize(+k), n = ((d.picN || {})[k] || 1); if (im.width * FZ === s.W && im.height * FZ === s.H * n) bad.push(-1 - k); else if (im.width !== s.W || im.height !== s.H * n) bad.push(+k); r(); }; im.onerror = r; im.src = d.pics[k]; })));
  for (const b of bad.filter(x => x < 0)) { const k = -1 - b; d.pics[k] = await fToFull(d.pics[k], (d.picN || {})[k] || 1, cfSize(k).W); }   // 예전 크기 → 2배
  bad.splice(0, bad.length, ...bad.filter(x => x >= 0));
  if (bad.length) { if (!confirm('크기를 바꿔서 그림 크기가 맞지 않아요. 그림을 새 크기에 맞춰 늘리지 않고 아래에 맞춰 둘까요?')) return; for (const k of bad) d.pics[k] = await cfRefit(d.pics[k], cfSize(k), (d.picN || {})[k] || 1); }
  const doc = { name: d.name.slice(0, 24), kind: d.kind, by: d.by || ME.uid, byName: d.byName || PROF.name || '', wall: !!d.wall, w: d.w, d: d.wall ? 0 : d.d, H: d.H, wy: d.wy == null ? null : d.wy, pics: d.pics, picN: d.picN || {}, picMs: d.picMs || {}, picFms: d.picFms || {}, at: d.at || Date.now(), upd: Date.now() };
  if (d.kind === 'kp') Object.assign(doc, { cost: d.cost, cat: d.cat, sell: d.sell !== false });
  const size = JSON.stringify(doc).length; if (size > 900000) return toast('그림이 너무 커요. 크기를 줄여 주세요');
  try { const id = d.id || ('f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)); await B.set('furn/' + id, clean(doc));
    if (!d.id && d.kind === 'pl') { const room = myRoom(); room.invc.push({ id: rmId(), k: 'cf_' + id, col: null, rc: 0 }); saveP(); }
    CFD = null; closeModal(); toast(d.id ? '수정 완료' : (d.kind === 'pl' ? '가구를 만듦! 보관함에 넣어 둠' : '가구를 만듦')); if (d.kind === 'kp') go('kfurn'); else openFurnShop();
  } catch (e) { toast('저장 실패: ' + (e.code || e.message)); }
}
function cfRefit(url, s, n) { n = n || 1; return new Promise(r => { const im = new Image(); im.onload = () => { const fh = im.height / n, c = document.createElement('canvas'); c.width = s.W; c.height = s.H * n; const g = c.getContext('2d');
  for (let i = 0; i < n; i++) g.drawImage(im, 0, i * fh, im.width, fh, Math.round((s.W - im.width) / 2), i * s.H + s.H - fh, im.width, fh); r(c.toDataURL('image/png')); }; im.src = url; }); }
async function cfDelete(id) {
  const d = CFURN.find(x => x.id === id); if (!d) return;
  if (IS_ADMIN && d.kind === 'kp') { if (!confirm('이 가구를 지울까요? 이미 가진 사람의 방에서도 사라져요.')) return; try { await B.del('furn/' + id); toast('삭제했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } return; }
  if (!confirm('목록에서 지울까요? (선물받거나 경매로 산 사람의 가구는 그대로 남아요)')) return;
  try { await B.set('furn/' + id, { del: true }, true); toast('삭제했어요'); openFurnShop(); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
function cfTake(id) { const room = myRoom(); room.invc.push({ id: rmId(), k: 'cf_' + id, col: null, rc: 0 }); saveP(); sfx('ok'); toast('보관함에 하나 더 넣었어요'); openFurnShop(); }

/* ---------- 가구점 안 「내가 만든 가구」 · 「경매장」 ---------- */
function mineHtml() {
  const l = myCf(), max = FCFG.plMax || 5;
  return `<p class="muted" style="margin:4px 0 8px">직접 그린 가구는 무료로 내 방에 놓을 수 있어요. 복제품을 선물하거나 경매에 올릴 수도 있어요. (${l.length}/${max})</p>
   <button class="primary" style="width:100%" onclick="cfNew('pl')" ${l.length >= max ? 'disabled' : ''}>✏ 새 가구 그리기</button>
   ${l.map(d => `<div class="item" style="margin:6px 0"><div style="width:84px;text-align:center;flex:0 0 84px">${fprev('cf_' + d.id, null, 84)}</div>
     <div style="flex:1;margin-left:8px"><b>${esc(d.name)}</b><span class="muted"> (${d.wall ? d.w + '칸 벽' : d.w + '×' + d.d + '칸'})</span></div>
     <div style="display:flex;flex-direction:column;gap:4px"><button class="sm" onclick="cfTake('${d.id}')">📦 꺼내기</button><button class="sm" onclick="closeModal();cfEdit('${d.id}')">✏ 고치기</button><button class="sm" onclick="giftPick('${d.id}')">🎁 선물</button><button class="sm" onclick="aucNew('${d.id}')">🔨 경매</button><button class="sm danger" onclick="cfDelete('${d.id}')">지우기</button></div></div>`).join('')}`;
}
(function () { const _open = openFurnShop; openFurnShop = function () {
  _open(); const tg = document.querySelector('#mbox .toggles'); if (!tg) return;
  tg.insertAdjacentHTML('beforeend', `<span class="chip ${SHOPTAB === 'mine' ? 'on' : ''}" onclick="SHOPTAB='mine';openFurnShop()">✏ 내가 만든 가구</span><span class="chip ${SHOPTAB === 'auc' ? 'on' : ''}" onclick="SHOPTAB='auc';openFurnShop()">🔨 경매장${aucLiveN() ? ' ' + aucLiveN() : ''}</span>`);
  if (SHOPTAB === 'mine' || SHOPTAB === 'auc') { const box = tg.nextElementSibling; if (box) box.innerHTML = SHOPTAB === 'mine' ? mineHtml() : `<div id="aucList">${aucHtml()}</div>`; document.querySelectorAll('#mbox canvas.fprev').forEach(c => { c.style.imageRendering = 'pixelated'; paintPreview(c); }); }
}; })();

/* ================= 경매 ================= */
const aucEnded = a => Date.now() >= (a.endAt || 0);
const aucLiveN = () => AUCS.filter(a => !aucEnded(a)).length;
const aucLeft = a => { const s = Math.max(0, Math.round(((a.endAt || 0) - Date.now()) / 1000)); return s >= 86400 ? `${Math.floor(s / 86400)}일 ${Math.floor(s % 86400 / 3600)}시간` : s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor(s % 3600 / 60)}분` : s >= 60 ? `${Math.floor(s / 60)}분` : `${s}초`; };
function aucNew(fid) {
  const d = CFURN.find(x => x.id === fid); if (!d) return;
  modal(`<h2 style="color:var(--gold2);margin-top:0">🔨 경매에 올리기</h2><div style="text-align:center">${fprev('cf_' + fid, null, 120)}</div><p style="text-align:center;margin:4px 0"><b>${esc(d.name)}</b></p>
   <p class="muted" style="font-size:.85rem">복제품 판매 · 원본 유지 · 최고가 낙찰</p>
   <label class="f">시작가</label><input id="auS" type="number" min="1" value="20">
   <label class="f">즉시 구매가 (0 = 없음)</label><input id="auB" type="number" min="0" value="0">
   <label class="f">기간</label><select id="auT"><option value="3600000">1시간</option><option value="21600000">6시간</option><option value="86400000" selected>1일</option><option value="259200000">3일</option></select>
   <div class="row" style="margin-top:12px"><button onclick="openFurnShop()">취소</button><button class="primary" onclick="aucCreate('${fid}')">올리기</button></div>`);
  document.querySelectorAll('#mbox canvas.fprev').forEach(c => { c.style.imageRendering = 'pixelated'; paintPreview(c); });
}
async function aucCreate(fid) {
  const d = CFURN.find(x => x.id === fid), start = Math.max(1, parseInt($('#auS').value) || 1), buy = Math.max(0, parseInt($('#auB').value) || 0), dur = +$('#auT').value;
  if (buy && buy <= start) return toast('즉시 구매가는 시작가보다 높아야 해요');
  try { await B.add('auctions', { fk: fid, name: d.name, seller: ME.uid, sname: PROF.name || '', start, buy, endAt: Date.now() + dur, at: Date.now(), bid: null, n: 0, got: false, paid: false });
    sfx('ok'); toast('경매에 올렸어요!'); SHOPTAB = 'auc'; openFurnShop(); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
function aucHtml() {
  const now = Date.now(), live = AUCS.filter(a => !aucEnded(a)), done = AUCS.filter(a => aucEnded(a) && now - a.endAt < 3 * 864e5).reverse();
  const row = a => { const mine = a.seller === ME.uid, top = a.bid && a.bid.uid === ME.uid, ended = aucEnded(a), cur = a.bid ? a.bid.amt : 0, min = a.bid ? cur + 1 : a.start;
    return `<div class="item" style="margin:6px 0;align-items:flex-start"><div style="width:76px;text-align:center;flex:0 0 76px">${FURN['cf_' + a.fk] ? fprev('cf_' + a.fk, null, 76) : '❔'}</div>
     <div style="flex:1;margin-left:8px"><b>${esc(a.name)}</b> <span class="muted" style="font-size:.84rem">by ${esc(a.sname || '?')}</span>
      <div style="font-size:.85rem">${a.bid ? `현재 <b style="color:var(--gold2)">${cur}</b> 은화 · ${esc(a.bid.name || '')}${top ? ' (나)' : ''}` : `시작가 <b>${a.start}</b> 은화`}${a.buy ? ` · 즉시 ${a.buy}` : ''}</div>
      <div class="muted" style="font-size:.84rem">${ended ? (a.bid ? `낙찰 · ${esc(a.bid.name || '')} ${cur}은화` : '유찰') : `⏳ ${aucLeft(a)} 남음 · 입찰 ${a.n || 0}번`}</div>
      ${!ended && !mine ? `<div class="row" style="gap:4px;margin-top:4px"><input id="ab_${a.id}" type="number" min="${min}" value="${min}" style="width:80px"><button class="sm primary" onclick="aucBid('${a.id}')">입찰</button>${a.buy && cur < a.buy ? `<button class="sm" onclick="aucBid('${a.id}',true)">즉시 ${a.buy}</button>` : ''}</div>` : ''}
      ${mine && !a.bid ? `<button class="sm" style="margin-top:4px" onclick="aucCancel('${a.id}')">${ended ? '목록에서 치우기' : '경매 취소'}</button>` : ''}</div></div>`; };
  const held = Object.values(P.holds || {}).reduce((s, v) => s + v, 0);
  return `<p class="muted" style="margin:4px 0">입찰하면 그 은화가 묶여요. 더 높은 입찰이 나오면 바로 돌려받아요.${held ? ` <b>묶인 은화 ${held}</b>` : ''}</p>
   ${live.length ? live.map(row).join('') : '<p class="muted">지금 열린 경매가 없어요.</p>'}${done.length ? `<details style="margin-top:8px"><summary class="muted">끝난 경매 (${done.length})</summary>${done.map(row).join('')}</details>` : ''}`;
}
function aucRefresh() {
  const el = document.getElementById('aucList'); if (el) { const y = el.parentElement ? el.parentElement.scrollTop : 0; const foc = document.activeElement && document.activeElement.id && document.activeElement.id.startsWith('ab_'); if (foc) return; el.innerHTML = aucHtml(); if (el.parentElement) el.parentElement.scrollTop = y; document.querySelectorAll('#aucList canvas.fprev').forEach(c => { c.style.imageRendering = 'pixelated'; paintPreview(c); }); }
  if (tab === 'kfurn') softRender();
}
async function aucBid(id, now) {
  const a = AUCS.find(x => x.id === id); if (!a) return; if (aucEnded(a)) return toast('이미 끝난 경매');
  let amt = now ? a.buy : parseInt(($('#ab_' + id) || {}).value) || 0; const cur = a.bid ? a.bid.amt : 0, min = a.bid ? cur + 1 : a.start;
  if (amt < min) return toast(`${min} 은화 이상 불러야 해요`); if (a.buy && amt > a.buy) amt = a.buy;
  const hold = (P.holds || {})[id] || 0, need = amt - hold;
  if (P.coins < need) return toast('은화가 부족');
  const ok = await B.tx('auctions/' + id, x => { if (!x || Date.now() >= x.endAt) return undefined; const c = x.bid ? x.bid.amt : 0; if (x.bid ? amt <= c : amt < x.start) return undefined;
    x.bid = { uid: ME.uid, name: PROF.name || '', amt, at: Date.now() }; x.n = (x.n || 0) + 1; if (x.buy && amt >= x.buy) x.endAt = Date.now(); return x; }).catch(e => { toast('실패: ' + (e.code || e.message)); return null; });
  if (ok === null) return; if (!ok) return toast('그 사이에 더 높은 입찰이 있었어요');
  P.holds = P.holds || {}; LOG_W = 'auction'; P.coins -= need; logAct(-need); LOG_W = null; P.holds[id] = amt; P.holdT = P.holdT || {}; P.holdT[id] = Date.now(); saveP(); sfx('coin');
  toast(now || (a.buy && amt >= a.buy) ? '즉시 구매! 곧 보관함에 들어와요' : `${amt} 은화로 입찰 완료`); if (SHOPTAB === 'auc') openFurnShop();
}
async function aucCancel(id) { if (!confirm('이 경매를 치울까요?')) return; try { await B.del('auctions/' + id); toast('치움'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
/* 내 몫 정산: 밀린 입찰 환불 · 낙찰품 받기 · 판매 대금 받기 */
let AUC_BUSY = false;
async function aucSync() {
  if (!P || !ME || !AUC_READY || AUC_BUSY) return; AUC_BUSY = true;
  try {
    let ch = false; P.holds = P.holds || {}; P.aucDone = P.aucDone || [];
    for (const [id, amt] of Object.entries(P.holds)) {
      const a = AUCS.find(x => x.id === id);
      if (!a || !a.bid || a.bid.uid !== ME.uid) { if (Date.now() - ((P.holdT || {})[id] || 0) < 20000) continue; delete P.holds[id]; if (P.holdT) delete P.holdT[id]; LOG_W = 'auction'; P.coins += amt; logAct(amt); LOG_W = null; ch = true; toast(`🔨 「${a ? a.name : '경매'}」에서 더 높은 입찰이 나와 ${amt} 은화를 돌려받았어요`); continue; }
      if (aucEnded(a) && !P.aucDone.includes(id)) { const room = myRoom(); room.invc.push({ id: rmId(), k: 'cf_' + a.fk, col: null, rc: 0 }); delete P.holds[id]; P.aucDone.push(id); ch = true; sfx('ok');
        modal(`<h2 style="color:var(--gold2);margin-top:0">🔨 낙찰!</h2><div style="text-align:center">${fprev('cf_' + a.fk, null, 120)}</div><p style="text-align:center"><b>${esc(a.name)}</b>을(를) ${a.bid.amt} 은화에 구입 완료.<br>보관함에 넣어 둬요.</p><button class="primary" style="width:100%" onclick="closeModal();render()">확인</button>`);
        document.querySelectorAll('#mbox canvas.fprev').forEach(c => { c.style.imageRendering = 'pixelated'; paintPreview(c); });
        B.update('auctions/' + id, { got: true }).catch(() => {}); }
    }
    for (const a of AUCS) if (a.seller === ME.uid && aucEnded(a) && a.bid && !P.aucDone.includes('s_' + a.id)) {
      P.aucDone.push('s_' + a.id); LOG_W = 'auction'; P.coins += a.bid.amt; P.earned = (P.earned || 0) + a.bid.amt; logAct(a.bid.amt); LOG_W = null; ch = true; sfx('coin');
      toast(`🔨 「${a.name}」이(가) ${a.bid.amt} 은화에 판매했어요!`); B.update('auctions/' + a.id, { paid: true }).catch(() => {}); }
    if (P.aucDone.length > 200) P.aucDone = P.aucDone.slice(-200);
    if (ch) saveP();
  } finally { AUC_BUSY = false; }
}

/* ================= KP: 가구 관리 ================= */
let KF_OPEN = '';
VIEWS.kfurn = () => {
  if (!IS_ADMIN) return '<div class="panel">KP만 볼 수 있어요.</div>';
  const kp = CFURN.filter(d => d.kind === 'kp'), pl = CFURN.filter(d => d.kind === 'pl' && !d.del), all = Object.entries(FURN).filter(([k, f]) => !(f.custom && f.custom.kind === 'pl'));
  const live = AUCS.filter(a => !aucEnded(a)), old = AUCS.filter(a => aucEnded(a) && (!a.bid || (a.got && a.paid)));
  return `<div class="panel"><h2>🗂 가구점 분류</h2><p class="muted" style="margin:0 0 6px">▲▼ 순서 변경 · 삭제 분류 가구 → 첫 분류</p>
    <div id="kfCats">${FCATS.map(([k, v], i) => `<div class="row" style="gap:4px;margin:3px 0"><input data-k="${k}" value="${esc(v)}" style="flex:1"><button class="sm" onclick="kfCatMove(${i},-1)">▲</button><button class="sm" onclick="kfCatMove(${i},1)">▼</button><button class="sm danger" onclick="kfCatDel(${i})">🗑</button></div>`).join('')}</div>
    <div class="row" style="gap:6px;margin-top:6px"><button onclick="kfCatAdd()">+ 분류 추가</button><button class="primary" onclick="kfCatSave()">분류 저장</button><button onclick="if(confirm('처음 분류로 되돌릴까요?'))B.set('settings/furn',{cats:null},true)">기본으로</button></div></div>
   <div class="panel"><h2>🪑 가구 옮기기 · 숨기기</h2><p class="muted" style="margin:0 0 6px">숨김 = 가구점 미표시 (보유분 유지) · 🎨 기본 그림 수정</p>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 8px"><button onclick="ovAutoAll(false)">✨ 전부 자동 다듬기 (안 바꾼 것만)</button><button class="sm" onclick="ovAutoAll(true)">바꾼 것까지 다시</button></div>
    ${FCATS.map(([ck, cv]) => { const items = all.filter(([k, f]) => f.cat === ck); return `<details ${KF_OPEN === ck ? 'open' : ''} ontoggle="if(this.open)KF_OPEN='${ck}'"><summary><b>${esc(cv)}</b> <span class="muted">${items.length}</span></summary>
      ${items.map(([k, f]) => `<div class="item" style="margin:3px 0;flex-wrap:wrap;gap:6px"><div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1 1 140px"><span style="width:44px;flex:0 0 44px;text-align:center">${fprev(k, null, 40)}</span><span style="min-width:0;overflow-wrap:anywhere">${esc(f.name)}${f.custom ? ' ✏' : ''}</span></div>
        <div class="row" style="flex:1 1 220px;gap:4px;flex-wrap:wrap;justify-content:flex-end;min-width:0"><select style="flex:1 1 90px;min-width:0;width:auto" onchange="kfMove('${k}',this.value)">${FCATS.map(([a, b]) => `<option value="${a}" ${a === ck ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>${f.custom ? `<button class="sm" onclick="fItemInfo('${k}')" title="누르면 뜨는 말">💬</button>` : `<button class="sm" onclick="fItemInfo('${k}')">🏷</button><button class="sm" onclick="ovEdit('${k}')">🎨 그림</button>`}<button class="sm ${f.hidden ? 'danger' : ''}" onclick="kfHide('${k}')">${f.hidden ? '🙈 숨김' : '👁 보임'}</button></div></div>`).join('') || '<p class="muted">비어 있어요.</p>'}</details>`; }).join('')}</div>
   <div class="panel"><div class="row" style="justify-content:space-between"><h2 style="margin:0">✏ KP가 만든 가구</h2><button class="primary" style="flex:0 0 auto" onclick="cfNew('kp')">+ 새 가구</button></div>
    ${kp.map(d => `<div class="item" style="margin:6px 0"><div style="display:flex;align-items:center;gap:6px"><span style="width:64px;text-align:center">${fprev('cf_' + d.id, null, 60)}</span><div><b>${esc(d.name)}</b><div class="muted" style="font-size:.84rem">${d.cost} 은화 · ${esc((FCATS.find(x => x[0] === d.cat) || [, '?'])[1])}${d.sell === false ? ' · 판매 안 함' : ''}</div></div></div>
      <div class="row" style="flex:0 0 auto;gap:4px"><button class="sm" onclick="kfGiveAsk('${d.id}')">🎁 주기</button><button class="sm" onclick="cfEdit('${d.id}')">고치기</button><button class="sm danger" onclick="cfDelete('${d.id}')">지우기</button></div></div>`).join('') || '<p class="muted">아직 없어요.</p>'}</div>
   <div class="panel"><h2>🎨 PL이 만든 가구</h2>
    <div class="row" style="align-items:center;gap:6px"><span>한 사람당 최대</span><input id="kfMax" type="number" min="0" value="${FCFG.plMax || 5}" style="width:70px"><button class="sm primary" onclick="B.set('settings/furn',{plMax:Math.max(0,+$('#kfMax').value||0)},true).then(()=>toast('저장했어요'))">저장</button></div>
    ${pl.map(d => `<div class="item" style="margin:6px 0"><div style="display:flex;align-items:center;gap:6px"><span style="width:64px;text-align:center">${fprev('cf_' + d.id, null, 60)}</span><div><b>${esc(d.name)}</b><div class="muted" style="font-size:.84rem">${esc(d.byName || '')}</div></div></div><button class="sm danger" onclick="kfPlDel('${d.id}')">지우기</button></div>`).join('') || '<p class="muted" style="margin-top:6px">아직 없어요.</p>'}</div>
   <div class="panel"><h2>🔨 경매</h2>${live.map(a => `<div class="item" style="margin:4px 0"><div><b>${esc(a.name)}</b> <span class="muted">${esc(a.sname || '')} · ${a.bid ? a.bid.amt + '은화 ' + esc(a.bid.name || '') : '입찰 없음'} · ${aucLeft(a)}</span></div><button class="sm danger" onclick="kfAucDel('${a.id}')">취소</button></div>`).join('') || '<p class="muted">열린 경매가 없어요.</p>'}
    ${old.length ? `<button class="sm" style="margin-top:6px" onclick="kfAucClean()">끝난 경매 ${old.length}개 정리</button>` : ''}</div>`;
};
function kfCatRead() { return [...document.querySelectorAll('#kfCats input')].map(i => [i.dataset.k, i.value.trim() || i.dataset.k]); }
function kfCatMove(i, d) { const l = kfCatRead(), j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; FCATS.length = 0; l.forEach(x => FCATS.push(x)); render(); }
function kfCatDel(i) { const l = kfCatRead(); if (l.length <= 1) return toast('분류는 하나 이상 있어야 해요'); if (!confirm(`「${l[i][1]}」 분류를 지울까요? (저장해야 반영돼요)`)) return; l.splice(i, 1); FCATS.length = 0; l.forEach(x => FCATS.push(x)); render(); }
function kfCatAdd() { const n = prompt('새 분류 이름'); if (!n) return; const l = kfCatRead(); l.push(['c' + Date.now().toString(36), n.trim()]); FCATS.length = 0; l.forEach(x => FCATS.push(x)); render(); }
async function kfCatSave() {
  const cats = kfCatRead(), keys = cats.map(x => x[0]), move = Object.assign({}, FCFG.move || {});
  Object.entries(FURN).forEach(([k, f]) => { if (f.custom && f.custom.kind === 'pl') return; if (!keys.includes(f.cat)) move[k] = keys[0]; });
  try { await B.set('settings/furn', { cats, move }, true); toast('분류를 저장했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
async function kfMove(k, cat) { const move = Object.assign({}, FCFG.move || {}); const base = FURN[k].custom ? FURN[k].custom.cat : FURN[k]._cat; if (cat === base) delete move[k]; else move[k] = cat; KF_OPEN = cat;
  try { await B.set('settings/furn', { move }, true); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function kfHide(k) { const h = new Set(FCFG.hidden || []); h.has(k) ? h.delete(k) : h.add(k); try { await B.set('settings/furn', { hidden: [...h] }, true); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function kfPlDel(id) { if (!confirm('이 가구를 지울까요? 만든 사람·산 사람 방에서도 사라져요.')) return; try { await B.del('furn/' + id); toast('삭제했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function kfAucDel(id) { if (!confirm('이 경매를 취소할까요? 입찰한 사람은 은화를 돌려받아요.')) return; try { await B.del('auctions/' + id); toast('취소했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function kfAucClean() { const old = AUCS.filter(a => aucEnded(a) && (!a.bid || (a.got && a.paid))); try { await Promise.all(old.map(a => B.del('auctions/' + a.id))); toast('정리했어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
function kfGiveAsk(id) {
  const d = CFURN.find(x => x.id === id); if (!d) return;
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎁 ${esc(d.name)} 주기</h2><select id="kfTo" style="width:100%">${players().map(u => `<option value="${u.id}">${esc(u.ho ? cname(u.ho) + ' · ' : '')}${esc(uname(u))}</option>`).join('')}</select>
   <div class="row" style="margin-top:10px"><button onclick="closeModal()">취소</button><button class="primary" onclick="kfGive('${id}')">주기</button></div>`);
}
async function kfGive(id) {
  const uid = $('#kfTo').value; if (!uid) return;
  try { const cur = (await B.get('progress/' + uid)) || {}; const room = cur.room || (uid === ME.uid ? myRoom() : null); if (!room) return toast('그 사람이 아직 방을 열지 않아요');
    room.invc = room.invc || []; room.invc.push({ id: rmId(), k: 'cf_' + id, col: null, rc: 0 }); await B.set('progress/' + uid, { room }, true); closeModal(); toast('보관함에 넣어 줬어요'); }
  catch (e) { toast('실패: ' + (e.code || e.message)); }
}
