/* ================= 도트 편집기 =================
   dotEdit({ W, H, src, n, ms, orig, key, foot, title, guide, guideName, onSave(dataURL|null, {n, ms}), onCancel })
     W×H = 한 장면 도트 수 (가구 칸 하나 = 가로 64도트) · src = 장면 n장을 세로로 이어 붙인 그림
     orig = 원래 가구 그림 (있으면 「원래 도트로」 버튼, 원래와 똑같이 저장하면 null)
     key  = 임시저장 이름 · foot = 바닥에 닿는 부분 높이(안내선) · guide = 참고 그림(하늘색으로 비침)
   레이어(최대 8장, 장면끼리 공유) · 장면(최대 4장) · 밑그림 · 자동 임시저장
   도구: 펜 · 지우개 · 채우기 · 스포이드 · 선 · 사각형 · 원 · 디더 붓 · 그라데이션 · 색 바꾸기 · 선택 · 이동 · 밑그림 옮기기
================================================== */
let DE = null, DECLIP = null;
const DE_MAXF = 4, DE_MAXL = 8;
const DE_TOOLS = [['pen', '✏', '펜'], ['erase', '🧽', '지우개'], ['fill', '🪣', '채우기'], ['pick', '💧', '스포이드'], ['line', '╱', '선'], ['rect', '▭', '사각형'], ['oval', '◯', '원'],
  ['dith', '▦', '디더 붓'], ['grad', '🌈', '그라데이션'], ['swap', '🔄', '색 바꾸기'], ['liq', '🌀', '유동화'], ['sel', '⬚', '선택'], ['hand', '✋', '이동'], ['ref', '🖼', '밑그림 옮기기']];
const DE_PAL = ['#24160e', '#5a3a24', '#8a5530', '#c4864e', '#e8c8a0', '#f8f4ea', '#ffffff', '#7a7a84', '#3a3a44', '#a8344a', '#d8485a', '#f08ab0', '#e8a060', '#e0b050', '#ffe27a', '#79b26e', '#4f8a55', '#2e6a5a', '#9ad0e4', '#5a9ad8', '#3a5a8a', '#6a4a8a', '#c8a8e0', '#2a2a32'];
const DE_BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const deHex = h => { h = String(h || '#000000').replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; };
/* 장면 번호: 장면별 시간(fms)이 있으면 그 시간대로, 없으면 ms 간격 */
function animFrame(n, ms, fms, t) { n = Math.max(1, n || 1); if (n < 2) return 0; t = t == null ? Date.now() : t; ms = ms || 220;
  if (!fms || !fms.some(v => v)) return Math.floor(t / ms) % n; let tot = 0; for (let i = 0; i < n; i++) tot += fms[i] || ms; let r = t % tot; for (let i = 0; i < n; i++) { r -= fms[i] || ms; if (r < 0) return i; } return 0; }
const deToHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');

function dotEdit(o) {
  const W = Math.max(8, Math.min(512, o.W | 0)), H = Math.max(8, Math.min(512, o.H | 0));
  DE = { W, H, o, layers: [], li: 0, fi: 0, px: null, ms: o.ms || 220, fms: (o.fms || []).slice(), onion: true, play: null, showFi: -1,
    tool: 'pen', col: '#24160e', col2: null, size: 1, fillShape: false, mirror: false, grid: true, dith: 0, scopeF: false, scopeL: false,
    z: 4, ox: 0, oy: 0, undo: [], redo: [], ref: null, sel: null, float: null, drag: null, ptr: new Map(), recent: [], sheet: '', dirty: false, pal: -1, origPx: null };
  DE.layers = [deNewLayer('레이어 1', 1)]; DE.px = DE.layers[0].frames[0];
  try { DE.size = Math.max(1, Math.min(32, +localStorage.getItem('peccata_de_size') || 1)); DE.stab = Math.max(0, Math.min(10, +localStorage.getItem('peccata_de_stab') || 0)); } catch (e) {}
  deRefLoadSaved();   // 이 층·방향에 올려 둔 밑그림 다시 깔기
  if (o.guide) { const gi = new Image(); gi.onload = () => { if (!DE || DE.o !== o) return; const c = document.createElement('canvas'); c.width = gi.width; c.height = gi.height; const g = c.getContext('2d'); g.drawImage(gi, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), q = d.data, orig = new Uint8ClampedArray(q); for (let i = 0; i < q.length; i += 4) { if (!q[i + 3]) continue; const v = (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11) / 255; q[i] = 40 + v * 90; q[i + 1] = 150 + v * 90; q[i + 2] = 230; } g.putImageData(d, 0, 0);
    const cs = {}; for (let i = 0; i < orig.length; i += 4) if (orig[i + 3] > 100) { const h = deToHex(orig[i], orig[i + 1], orig[i + 2]); cs[h] = (cs[h] || 0) + 1; }
    DE.guide = { img: c, on: true, a: .25, name: o.guideName || '참고', orig, w: gi.width, h: gi.height, cols: Object.keys(cs).sort((a, b) => cs[b] - cs[a]).slice(0, 32) }; deUI(); deCols(); deDraw(); }; gi.src = o.guide; }
  const root = document.createElement('div'); root.id = 'dotEd';
  root.innerHTML = `<style>
    #dotEd{position:fixed;inset:0;z-index:38;background:#15100c;display:flex;flex-direction:column;color:var(--text);touch-action:none;user-select:none;-webkit-user-select:none}
    #dotEd .dtop,#dotEd .dbar,#dotEd #deOpts,#dotEd #deCols{flex-shrink:0}
    #dotEd input,#dotEd select{font-size:16px}
    #dotEd .dtop{display:flex;align-items:center;gap:6px;padding:calc(6px + env(safe-area-inset-top)) 8px 6px;border-bottom:1px solid var(--line)}
    #dotEd .dtop b{flex:1;font-size:.95rem;color:#f2ebe4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #dotEd .dwrap{flex:1;position:relative;min-height:0}
    #dotEd canvas#deCv{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;cursor:crosshair}
    #dotEd .dbar{display:flex;gap:4px;overflow-x:auto;padding:4px 6px;border-top:1px solid var(--line);align-items:center;-webkit-overflow-scrolling:touch}
    #dotEd .dbar::-webkit-scrollbar{height:4px}
    #dotEd .dbar span,#dotEd .dbar label{white-space:nowrap;flex:0 0 auto}
    #dotEd .dbar button,#dotEd .dsheet button{flex:0 0 auto;padding:6px 9px;font-size:.9rem;white-space:nowrap}
    #dotEd button.on{background:var(--gold);color:var(--ontext)}
    #dotEd .sw{flex:0 0 26px;width:26px;height:26px;border:2px solid #0008;border-radius:4px;cursor:pointer;display:inline-block}
    #dotEd .sw.on{outline:2px solid var(--gold2);outline-offset:1px}
    #dotEd .sw.none{background:repeating-conic-gradient(#888 0 25%,#ddd 0 50%) 0 0/10px 10px}
    #dotEd .dsheet{position:absolute;left:8px;right:8px;bottom:8px;background:var(--panel);border:1px solid var(--gold);border-radius:8px;padding:10px;max-height:72%;overflow:auto;z-index:2;box-shadow:0 6px 20px #000a}
    #dotEd .dinfo{position:absolute;left:8px;top:6px;font-size:.75rem;background:#000a;padding:2px 6px;border-radius:4px;pointer-events:none}
    #dotEd input[type=range]{flex:0 0 110px;width:110px}
    #dotEd input[type=checkbox]{width:auto;margin:0 4px 0 0;vertical-align:middle}
    #dotEd .lrow{display:flex;align-items:center;gap:4px;padding:4px;border:1px solid var(--line);border-radius:6px;margin:3px 0}
    #dotEd .lrow.on{border-color:var(--gold2);background:#ffffff0d}
    #dotEd .lrow canvas{width:40px;height:40px;background:#2a2420;image-rendering:pixelated;flex:0 0 40px;object-fit:contain}
    #dotEd #deTools{gap:2px;padding:3px 6px;border-top:0;border-bottom:1px solid var(--line)}
    #dotEd #deTools button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:46px;padding:4px 4px 3px;font-size:1.05rem;line-height:1.1;background:transparent;border:1px solid transparent;color:#f2ebe4}
    #dotEd #deTools button small{font-size:.58rem;opacity:.8;white-space:nowrap}
    #dotEd #deTools button.on{background:var(--gold);color:var(--ontext);border-color:var(--gold2)}
    #dotEd #deTools .dcol{width:30px;height:30px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000a;flex:0 0 30px;margin:0 2px 0 6px;cursor:pointer}
    #dotEd .drail{position:absolute;left:6px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;z-index:1;padding:8px 4px;background:#000a;border-radius:12px}
    #dotEd .drail .vs{position:relative;width:26px;height:120px;border-radius:13px;background:#ffffff1c;touch-action:none;cursor:ns-resize}
    #dotEd .drail .vs i{position:absolute;left:0;right:0;bottom:0;border-radius:13px;background:#ffffff40;pointer-events:none}
    #dotEd .drail .vs b{position:absolute;left:1px;width:24px;height:24px;margin-bottom:-12px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #000c;pointer-events:none}
    #dotEd .drail span{font-size:.62rem;color:#ddd;line-height:1.1;text-align:center}
    #dotEd .drail button{padding:4px 6px;font-size:.9rem;min-width:32px}
    #dotEd .drail .off{opacity:.35}
  </style>
  <div class="dtop"><button class="sm" onclick="deClose(false)">✕ 취소</button><b>🎨 ${esc(o.title || '도트 그리기')} <span class="muted" style="font-size:.8rem">${W}×${H}</span></b>
    <button class="sm" id="deActB" onclick="deSheet('act')" title="동작">🔧</button><button class="sm" id="deLayB" onclick="DE.frOpen=!deFrShown();deUI()" title="레이어 · 장면">🗂</button><button class="sm primary" onclick="deClose(true)">✔ 저장</button></div>
  <div class="dbar" id="deTools"></div>
  <div class="dwrap"><canvas id="deCv"></canvas><div class="dinfo" id="deInfo"></div><div class="drail" id="deRail"></div><div class="dsheet" id="deSheet" style="display:none"></div></div>
  <div class="dbar" id="deFrames"></div><div class="dbar" id="deOpts"></div><div class="dbar" id="deCols"></div>`;
  document.body.appendChild(root); document.body.style.overflow = 'hidden';
  if (o.orig) deDecode(o.orig, 1).then(fr => { if (DE && fr) { DE.origPx = fr[0]; deUI(); } });
  const dr = deDraftGet();
  if (dr && confirm(`그리다 만 그림이 임시저장돼 있음 (${new Date(dr.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}). 이어서 그릴까요?`)) deDraftLoad(dr);
  else { if (dr) deDraftDel(); if (o.src) deLoadSrc(o.src); }
  deUI(); deFit(); deBind(); deDraw();
  DE.saveT = setInterval(deDraftSave, 4000);
  deVV();
}
/* 키보드·확대·주소창 때문에 보이는 화면이 움직여도 편집기를 보이는 화면에 딱 맞춤 (위쪽 바가 화면 밖으로 밀리지 않게) */
function deVV() { const vv = window.visualViewport; if (!vv || !DE) return; const fit = () => { const r = document.getElementById('dotEd'); if (!r || !DE) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); return; }
    r.style.top = vv.offsetTop + 'px'; r.style.left = vv.offsetLeft + 'px'; r.style.width = vv.width + 'px'; r.style.height = vv.height + 'px'; r.style.right = 'auto'; r.style.bottom = 'auto'; };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); window.scrollTo(0, 0); }
function deClose(save) {
  if (!DE) return; const o = DE.o;
  if (!save && DE.dirty && !confirm('그린 것을 저장하지 않고 닫을까요?')) return;
  deRefSave();
  if (save && !DE.opWarned) { const lo = DE.layers.filter(L => L.vis !== false && (L.op == null ? 1 : L.op) < 1); DE.opWarned = 1;   // 투명도 100% 아닌 레이어: 저장 때 한 번만 확인
    if (lo.length && !confirm(`투명도가 100%가 아닌 레이어가 있습니다.\n${lo.map(L => `· ${L.name} (${Math.round(L.op * 100)}%)`).join('\n')}\n\n그대로 저장할까요?`)) return; }
  let url = null, meta = null;
  if (save) { if (DE.float) deCommitFloat(); deStop(); meta = { n: deN(), ms: DE.ms, fms: deFms() };
    if (deIsEmpty()) { url = o.allowEmpty ? dePng() : null; if (url) { meta.empty = 1; toast('빈 그림으로 저장 · 이 층은 안 보여요'); } } else if (DE.origPx && deN() === 1 && deSame(deComp(0), DE.origPx)) { url = null; toast('원래 그림과 같아서 원래대로 돌려 뒀어요'); } else url = dePng(); }
  if (save && url) deLayStore();
  clearInterval(DE.saveT); clearInterval(DE.roomT); deDraftDel(); deStop(); window.removeEventListener('keydown', deKey);
  const r = document.getElementById('dotEd'); if (r) r.remove(); document.body.style.overflow = ''; DE = null;
  if (save) o.onSave && o.onSave(url, meta); else o.onCancel && o.onCancel();
}

/* ---------- 레이어 · 장면 기본 ---------- */
const deNF = () => new Uint8ClampedArray(DE.W * DE.H * 4);
function deNewLayer(name, n) { const fr = []; for (let i = 0; i < (n || deN()); i++) fr.push(new Uint8ClampedArray(DE.W * DE.H * 4)); return { name, vis: true, lock: false, op: 1, frames: fr }; }
const deN = () => DE.layers[0].frames.length;
const deL = () => DE.layers[DE.li];
function deSetPx(a) { DE.px = a; deL().frames[DE.fi] = a; }
function deSync() { DE.px = deL().frames[DE.fi]; }
/* 레이어 합친 그림 (sub = 지금 레이어 대신 그릴 도트) */
const DE_BLENDS = [['', '보통'], ['mul', '곱하기'], ['ovl', '오버레이'], ['scr', '스크린'], ['add', '더하기']];
const deBl = (m, a, b) => m === 'mul' ? a * b / 255 : m === 'scr' ? 255 - (255 - a) * (255 - b) / 255 : m === 'ovl' ? (b < 128 ? 2 * a * b / 255 : 255 - 2 * (255 - a) * (255 - b) / 255) : m === 'add' ? Math.min(255, a + b) : a;
function deComp(fi, sub) {
  const out = deNF(); let base = null, baseOp = 1;   // base: 클리핑 레이어가 기대는 아래 레이어(의 도트)
  DE.layers.forEach((L, li) => {
    const s = sub && li === DE.li ? sub : L.frames[fi], op = L.op == null ? 1 : L.op;
    if (!L.clip) { base = L.vis && op > 0 ? s : null; baseOp = op; }
    if (!L.vis || !s || op <= 0) return; if (L.clip && !base) return; const bm = L.blend || '', cb = L.clip ? base : null;
    for (let i = 0; i < s.length; i += 4) { let a = s[i + 3]; if (!a) continue; if (cb) { a = a * cb[i + 3] / 255; if (!a) continue; }
      if (a === 255 && op >= 1 && !bm) { out[i] = s[i]; out[i + 1] = s[i + 1]; out[i + 2] = s[i + 2]; out[i + 3] = 255; continue; }
      const sa = a / 255 * op, da = out[i + 3] / 255, oa = sa + da * (1 - sa); if (oa <= 0) continue;
      for (let k = 0; k < 3; k++) { const sc = bm && da ? s[i + k] * (1 - da) + deBl(bm, s[i + k], out[i + k]) * da : s[i + k]; out[i + k] = Math.round((sc * sa + out[i + k] * da * (1 - sa)) / oa); } out[i + 3] = Math.round(oa * 255); }
  });
  return out;
}
const deSame = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i += 4) { if ((a[i + 3] > 127) !== (b[i + 3] > 127)) return false; if (a[i + 3] > 127 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])) return false; } return true; };
function deIsEmpty() { for (let f = 0; f < deN(); f++) { const c = deComp(f); for (let i = 3; i < c.length; i += 4) if (c[i]) return false; } return true; }
function dePng() { const n = deN(), c = document.createElement('canvas'); c.width = DE.W; c.height = DE.H * n; const g = c.getContext('2d'); for (let f = 0; f < n; f++) g.putImageData(new ImageData(deComp(f), DE.W, DE.H), 0, f * DE.H); return c.toDataURL('image/png'); }
function deLayerPng(L) { const n = L.frames.length, c = document.createElement('canvas'); c.width = DE.W; c.height = DE.H * n; const g = c.getContext('2d'); L.frames.forEach((f, i) => g.putImageData(new ImageData(f.slice(), DE.W, DE.H), 0, i * DE.H)); return c.toDataURL('image/png'); }
/* 그림(장면 n장 세로 이어 붙임) → 장면 배열. 크기가 다르면 아래·가운데 맞춤 */
function deDecode(src, n) { return new Promise(res => { const im = new Image(); im.onload = () => { if (!DE) return res(null); n = Math.max(1, Math.min(DE_MAXF, n | 0 || 1)); const fh = im.height % n === 0 ? im.height / n : im.height, cnt = fh === im.height ? 1 : n, fr = [];
  for (let i = 0; i < cnt; i++) { const c = document.createElement('canvas'); c.width = DE.W; c.height = DE.H; const g = c.getContext('2d'); g.drawImage(im, 0, i * fh, im.width, fh, Math.round((DE.W - im.width) / 2), DE.H - fh, im.width, fh); fr.push(new Uint8ClampedArray(g.getImageData(0, 0, DE.W, DE.H).data)); }
  res(fr); }; im.onerror = () => res(null); im.src = src; }); }
function deLoadSrc(src) { deDecode(src, DE.o.n).then(fr => { if (!DE || !fr) return; DE.layers = [{ name: '레이어 1', vis: true, lock: false, op: 1, frames: fr }]; DE.li = 0; DE.fi = 0; deSync(); deUI(); deDraw(); deLayRestore(fr); }); }
function deToOrig() {
  if (!DE.origPx) return toast('원래 그림을 불러오는 중'); if (!confirm('원래 가구 도트로 되돌릴까요? 레이어와 장면이 하나로 정리돼요.')) return;
  deStop(); DE.float = null; DE.sel = null; DE.layers = [{ name: '원래 그림', vis: true, lock: false, op: 1, frames: [DE.origPx.slice()] }]; DE.li = 0; DE.fi = 0; deSync(); deStruct(); deUI(); deDraw(); deCols();
  toast('원래 도트로 되돌렸어요. 이대로 저장하면 「바꿈」 표시가 사라졌어요');
}

/* ---------- 레이어째로 저장: 저장할 때 레이어 묶음도 deLayers/ 에 → 다시 열면 그림이 같을 때 레이어 그대로 ---------- */
const deLayId = () => { const k = deDraftKey(); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return 'L' + h.toString(36) + '_' + DE.W + 'x' + DE.H; };
function deLayStore() { try { if (typeof B === 'undefined' || !DE) return; const id = deLayId();
    if (DE.layers.length <= 1) { B.del('deLayers/' + id).catch(() => {}); return; }
    const doc = { key: deDraftKey(), W: DE.W, H: DE.H, n: deN(), li: DE.li, at: Date.now(), layers: DE.layers.map(L => ({ name: L.name, vis: L.vis !== false, lock: !!L.lock, op: L.op == null ? 1 : L.op, ref: !!L.ref, clip: !!L.clip, alock: !!L.alock, blend: L.blend || '', png: deLayerPng(L) })) };
    if (JSON.stringify(doc).length > 900000) return toast('레이어가 너무 커서 레이어 묶음은 저장 못 했어요 (그림은 저장됐어요)');
    B.set('deLayers/' + id, doc).catch(() => {}); } catch (e) {} }
async function deLayRestore(fr) { try { if (typeof B === 'undefined' || !DE) return; const de0 = DE, d = await B.get('deLayers/' + deLayId()); if (!d || DE !== de0 || DE.dirty || !d.layers || d.W !== DE.W || d.H !== DE.H) return;
    const ls = []; for (const L of d.layers) { const f = await deDecode(L.png, d.n); if (DE !== de0) return; ls.push({ name: L.name, vis: L.vis !== false, lock: !!L.lock, op: L.op == null ? 1 : L.op, ref: !!L.ref, clip: !!L.clip, alock: !!L.alock, blend: L.blend || '', frames: f || [deNF()] }); }
    const n = Math.max(1, ...ls.map(L => L.frames.length)); if (n !== fr.length) return; ls.forEach(L => { while (L.frames.length < n) L.frames.push(deNF()); });
    const keep = DE.layers; DE.layers = ls; let same = true; for (let i = 0; i < n && same; i++) { const a = deComp(i), b = fr[i]; for (let j = 0; j < a.length; j += 4) { if (Math.abs(a[j + 3] - b[j + 3]) > 8 || (b[j + 3] > 8 && (Math.abs(a[j] - b[j]) > 8 || Math.abs(a[j + 1] - b[j + 1]) > 8 || Math.abs(a[j + 2] - b[j + 2]) > 8))) { same = false; break; } } }
    if (!same) { DE.layers = keep; return; }   // 그 뒤에 그림이 바뀌었으면 레이어는 버림
    DE.li = Math.min(d.li || 0, ls.length - 1); DE.fi = 0; deSync(); deUI(); deDraw(); deCols(); toast(`레이어 ${ls.length}장 그대로 불러왔어요`); } catch (e) {} }

/* ---------- 자동 임시저장 ---------- */
const deDraftKey = () => 'peccata_dot_' + (DE.o.key || (DE.o.title || 'x')) + '_' + DE.W + 'x' + DE.H;
function deDraftGet() { try { const d = JSON.parse(localStorage.getItem(deDraftKey()) || 'null'); return d && d.W === DE.W && d.H === DE.H ? d : null; } catch (e) { return null; } }
function deDraftDel() { try { localStorage.removeItem(deDraftKey()); } catch (e) {} }
function deDraftSave() {
  if (!DE || !DE.dirty || DE.drag) return; if (DE.savedAt && DE.savedAt >= (DE.editAt || 0)) return;
  try { localStorage.setItem(deDraftKey(), JSON.stringify({ W: DE.W, H: DE.H, n: deN(), ms: DE.ms, li: DE.li, at: Date.now(), layers: DE.layers.map(L => ({ name: L.name, vis: L.vis, lock: L.lock, op: L.op, ref: !!L.ref, clip: !!L.clip, alock: !!L.alock, blend: L.blend || '', png: deLayerPng(L) })) })); DE.savedAt = Date.now(); } catch (e) {}
}
async function deDraftLoad(d) {
  const ls = []; for (const L of d.layers) { const fr = await deDecode(L.png, d.n); if (!DE) return; ls.push({ name: L.name, vis: L.vis !== false, lock: !!L.lock, op: L.op == null ? 1 : L.op, ref: !!L.ref, clip: !!L.clip, alock: !!L.alock, blend: L.blend || '', frames: fr || [deNF()] }); }
  const n = Math.max(1, ...ls.map(L => L.frames.length)); ls.forEach(L => { while (L.frames.length < n) L.frames.push(deNF()); });
  DE.layers = ls.length ? ls : [deNewLayer('레이어 1', 1)]; DE.li = Math.min(d.li || 0, DE.layers.length - 1); DE.fi = 0; DE.ms = d.ms || DE.ms; DE.dirty = true; deSync(); deUI(); deDraw(); deCols(); toast('임시저장한 그림을 불러왔어요');
}

/* ---------- 장면 (모든 레이어가 같이) ---------- */
function deStruct() { DE.undo = []; DE.redo = []; DE.dirty = true; DE.editAt = Date.now(); }
function deFrameGo(i) { if (DE.float) deCommitFloat(); deStop(); DE.fi = i; deSync(); deUI(); deDraw(); if (DE.sheet === 'lay') deSheetBody(); }
function deFrameAdd(copy) { if (deN() >= DE_MAXF) return toast(`장면은 ${DE_MAXF}장까지`); deStop(); DE.fms.splice(DE.fi + 1, 0, copy ? DE.fms[DE.fi] || 0 : 0); DE.layers.forEach(L => L.frames.splice(DE.fi + 1, 0, copy ? L.frames[DE.fi].slice() : deNF())); deStruct(); deFrameGo(DE.fi + 1); }
function deFrameDel() { if (deN() <= 1) return; if (!confirm(`${DE.fi + 1}번 장면을 지울까요?`)) return; deStop(); DE.fms.splice(DE.fi, 1); DE.layers.forEach(L => L.frames.splice(DE.fi, 1)); deStruct(); DE.fi = Math.min(DE.fi, deN() - 1); deSync(); deUI(); deDraw(); }
function deFrameMove(d) { const j = DE.fi + d; if (j < 0 || j >= deN()) return; deStop(); [DE.fms[DE.fi], DE.fms[j]] = [DE.fms[j] || 0, DE.fms[DE.fi] || 0]; DE.layers.forEach(L => { [L.frames[DE.fi], L.frames[j]] = [L.frames[j], L.frames[DE.fi]]; }); deStruct(); DE.fi = j; deSync(); deUI(); deDraw(); }
function dePlay() { if (DE.play) return deStop(); if (deN() < 2) return toast('장면이 2장 이상이어야 움직여요'); DE.showFi = DE.fi;
  const step = () => { if (!DE || !DE.play) return; DE.showFi = (DE.showFi + 1) % deN(); deDraw(); DE.play = setTimeout(step, DE.fms[DE.showFi] || DE.ms); };
  DE.play = setTimeout(step, DE.fms[DE.showFi] || DE.ms); deUI(); }
const deFms = () => { const n = deN(), a = []; for (let i = 0; i < n; i++) a.push(DE.fms[i] || 0); return a.some(v => v) ? a : null; };
function deStop() { if (DE && DE.play) { clearTimeout(DE.play); DE.play = null; DE.showFi = -1; deUI(); deDraw(); } }

/* ---------- 레이어 ---------- */
function deLayerGo(i) { if (DE.float) deCommitFloat(); DE.li = i; deSync(); deUI(); deDraw(); if (DE.sheet === 'lay') deSheetBody(); }
function deLayerAdd(copy) { if (DE.layers.length >= DE_MAXL) return toast(`레이어는 ${DE_MAXL}장까지`); const L = copy ? { name: deL().name + ' 복사', vis: true, lock: false, op: deL().op, clip: deL().clip, alock: deL().alock, blend: deL().blend, frames: deL().frames.map(f => f.slice()) } : deNewLayer('레이어 ' + (DE.layers.length + 1));
  DE.layers.splice(DE.li + 1, 0, L); deStruct(); deLayerGo(DE.li + 1); }
/* 다른 그림을 새 레이어로 (같은 자리 · 장면 수가 다르면 첫 장면을 모든 장면에) */
async function deLayerFromUrl(url, n, name) { if (!DE) return; if (DE.layers.length >= DE_MAXL) return toast(`레이어는 ${DE_MAXL}장까지`); if (DE.float) deCommitFloat();
  const fr = await deDecode(url, n || 1); if (!DE || !fr) return toast('불러오기 실패'); const N = deN(), frames = [];
  for (let i = 0; i < N; i++) frames.push((fr.length === N ? fr[i] : fr[0]).slice());
  DE.layers.splice(DE.li + 1, 0, { name: (name || '불러온 그림').slice(0, 20), vis: true, lock: false, op: 1, frames }); deStruct(); DE.sheet = ''; $('#deSheet').style.display = 'none'; deLayerGo(DE.li + 1); toast('새 레이어로 불러왔어요'); }
async function deLimpGo() { const S = DE.o.layerSrc; if (!S) return; const key = $('#deLiK').value, v = +$('#deLiV').value, nm = ($('#deLiK').selectedOptions[0] || {}).textContent || key;
  toast('불러오는 중'); try { const r = await S.get(key, v); if (!r || !r.url) return toast('그림 없음'); deLayerFromUrl(r.url, r.n, nm + ' · ' + S.views[v]); } catch (e) { toast('불러오기 실패'); } }
async function dePreGo() { const S = DE.o.presets, pk = $('#dePreK').value; if (!S || !confirm('지금 그림을 이 프리셋으로 바꿀까요? 레이어와 장면이 하나로 정리돼요.')) return;
  let r; try { r = await S.get(pk); } catch (e) {} if (!DE) return; if (!r || !r.url) return toast('그림 없음');
  const fr = await deDecode(r.url, r.n || 1); if (!DE || !fr) return toast('불러오기 실패');
  deStop(); DE.float = null; DE.sel = null; DE.layers = [{ name: '프리셋', vis: true, lock: false, op: 1, frames: fr }]; DE.li = 0; DE.fi = 0; if (r.n > 1 && r.ms) DE.ms = r.ms;
  deSync(); deStruct(); DE.sheet = ''; $('#deSheet').style.display = 'none'; deUI(); deDraw(); deCols(); toast('프리셋 불러옴'); }
function deLimpFile() { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const n = Math.max(1, +(($('#deLiN') || {}).value || 1)); deLayerFromUrl(rd.result, n, f.name.replace(/\.[^.]+$/, '')); }; rd.readAsDataURL(f); }; inp.click(); }
function deLayerDel() { if (DE.layers.length <= 1) return toast('레이어는 하나 이상 있어야 해요'); if (!confirm(`「${deL().name}」 레이어를 지울까요?`)) return; DE.layers.splice(DE.li, 1); deStruct(); deLayerGo(Math.max(0, DE.li - 1)); }
function deLayerMove(d) { const j = DE.li + d; if (j < 0 || j >= DE.layers.length) return; [DE.layers[DE.li], DE.layers[j]] = [DE.layers[j], DE.layers[DE.li]]; deStruct(); deLayerGo(j); }
function deLayerMerge() {
  if (DE.li === 0) return toast('맨 아래 레이어'); const up = deL(), dn = DE.layers[DE.li - 1]; if (!confirm(`「${up.name}」을(를) 「${dn.name}」에 합칠까요?`)) return;
  const keep = DE.layers, li0 = DE.li; DE.layers = [Object.assign({}, dn, { vis: true }), Object.assign({}, up, { vis: true })]; DE.li = 1;
  const merged = dn.frames.map((_, f) => deComp(f)); DE.layers = keep; DE.li = li0; dn.frames = merged; dn.op = 1; DE.layers.splice(li0, 1); deStruct(); deLayerGo(li0 - 1);
}
function deLayerRename() { const n = prompt('레이어 이름', deL().name); if (n) { deL().name = n.trim().slice(0, 16) || deL().name; deUI(); deSheetBody(); } }

/* ---------- 화면 ---------- */
function deUI() {
  if (!DE) return; const t = DE.tool, L = deL(), n = deN();
  $('#deFrames').innerHTML = `<button class="${DE.sheet === 'lay' ? 'on' : ''}" onclick="deSheet('lay')">🗂 ${esc(L.name)}${L.lock ? ' 🔒' : ''}${L.vis ? '' : ' 🙈'}${DE.layers.length > 1 ? ` (${DE.layers.length})` : ''}</button><span class="muted">장면</span>${DE.layers[0].frames.map((_, i) => `<button class="${i === DE.fi ? 'on' : ''}" onclick="deFrameGo(${i})">${i + 1}</button>`).join('')}
    <button onclick="deFrameAdd(true)" ${n >= DE_MAXF ? 'disabled' : ''}>⧉ 복제</button><button onclick="deFrameAdd(false)" ${n >= DE_MAXF ? 'disabled' : ''}>＋ 빈 장면</button>
    ${n > 1 ? `<button onclick="deFrameMove(-1)">◀</button><button onclick="deFrameMove(1)">▶</button><button onclick="deFrameDel()">🗑</button>
    <button class="${DE.onion ? 'on' : ''}" onclick="DE.onion=!DE.onion;deUI();deDraw()">🧅 앞 장면 비치기</button><button class="${DE.play ? 'on' : ''}" onclick="dePlay()">${DE.play ? '⏸ 멈춤' : '▶ 미리보기'}</button>
    <select onchange="DE.ms=+this.value;DE.editAt=Date.now();if(DE.play){deStop();dePlay()}">${[[120, '빠름'], [220, '보통'], [400, '느림'], [700, '아주 느림']].map(([v, tt]) => `<option value="${v}" ${DE.ms === v ? 'selected' : ''}>${tt}</option>`).join('')}</select>
    <span class="muted">${DE.fi + 1}번 시간</span><select onchange="DE.fms[DE.fi]=+this.value;DE.editAt=Date.now();if(DE.play){deStop();dePlay()}">${[[0, '기본'], [80, '0.08초'], [150, '0.15초'], [300, '0.3초'], [500, '0.5초'], [1000, '1초'], [2000, '2초'], [3000, '3초'], [5000, '5초']].map(([v, tt]) => `<option value="${v}" ${(DE.fms[DE.fi] || 0) === v ? 'selected' : ''}>${tt}</option>`).join('')}</select>` : '<span class="muted" style="font-size:.78rem">장면 추가 = 움직임</span>'}`;
  $('#deTools').innerHTML = DE_TOOLS.map(([k, ic, nm]) => `<button class="${t === k ? 'on' : ''}" onclick="deTool('${k}')" title="${nm}">${ic}<small>${nm}</small></button>`).join('') + `<span class="dcol" style="background:${DE.col}" onclick="deSheet('pal')" title="색"></span>`;
  const fr = $('#deFrames'); if (fr) fr.style.display = deFrShown() ? '' : 'none'; const lb = $('#deLayB'); if (lb) lb.className = 'sm' + (fr && fr.style.display !== 'none' ? ' on' : '');
  const ab = $('#deActB'); if (ab) ab.className = 'sm' + (DE.sheet === 'act' ? ' on' : ''); deRail();
  const sz = '';
  const dith = t === 'dith' ? `<span class="muted">무늬</span>${[['체크', 0], ['성글게', 1], ['가로줄', 2]].map(([nm, v]) => `<button class="${DE.dith === v ? 'on' : ''}" onclick="DE.dith=${v};deUI()">${nm}</button>`).join('')}<span class="muted" style="font-size:.78rem">주색+보조색 (보조색 없으면 주색만 띄엄띄엄)</span>` : '';
  const grad = t === 'grad' ? `<span class="muted" style="font-size:.78rem">끌어서 주색→보조색${DE.col2 ? '' : '(없으면 점점 투명)'}. 선택 영역이 있으면 그 안, 없으면 같은 색으로 이어진 곳</span>` : '';
  const pk = t === 'pick' ? `<span class="muted">색 뽑기</span>${[['그림 먼저', 0], ['밑그림 먼저', 1]].map(([nm, v]) => `<button class="${(DE.pickUnder ? 1 : 0) === v ? 'on' : ''}" onclick="DE.pickUnder=${v};deUI()">${nm}</button>`).join('')}` : '';
  const scope = t === 'swap' ? `<span class="muted" style="font-size:.78rem">누른 도트의 색 → 주색</span>${deScopeHtml()}` : '';
  const liq = t === 'liq' ? `<span class="muted">크기</span><input type="range" min="2" max="32" value="${DE.liqR || 6}" style="width:90px" oninput="DE.liqR=+this.value;this.nextElementSibling.textContent=this.value;deDraw()"><span class="muted" style="min-width:1.5em">${DE.liqR || 6}</span><span class="muted">세기</span>${[[.35, '약하게'], [.65, '보통'], [1, '세게']].map(([v, n]) => `<button class="${(DE.liqK || .65) === v ? 'on' : ''}" onclick="DE.liqK=${v};deUI()">${n}</button>`).join('')}<span class="muted" style="font-size:.78rem">끄는 방향으로 도트를 밀어냄${DE.sel ? ' · 선택 영역 안만' : ''}</span>` : '';
  const shp = ['rect', 'oval'].includes(t) ? `<button class="${DE.fillShape ? 'on' : ''}" onclick="DE.fillShape=!DE.fillShape;deUI()">${DE.fillShape ? '■ 채움' : '□ 테두리'}</button>` : '';
  const sel = t === 'sel' || DE.float ? (DE.float ? `<button class="on" onclick="deCommitFloat()">✔ 여기에 붙이기</button><button onclick="deFloatX('h')">⇋ 좌우</button><button onclick="deFloatX('v')">⇵ 상하</button><button onclick="deFloatX('r')">⟳ 90°</button><button onclick="deFloatX('2')">×2</button><button onclick="deFloatX('h2')">×½</button><button class="${DE.xf ? 'on' : ''}" onclick="DE.xf=!DE.xf;deUI();deDraw()">⤢ 크기 바꾸기</button>${DE.xf ? `<span class="muted">가로</span><input type="number" min="1" max="512" value="${DE.float.w}" style="width:52px" onchange="deXfSet(+this.value,null)"><span class="muted">세로</span><input type="number" min="1" max="512" value="${DE.float.h}" style="width:52px" onchange="deXfSet(null,+this.value)"><label><input type="checkbox" ${DE.xfLock ? 'checked' : ''} onchange="DE.xfLock=this.checked"> 비율 고정</label><button onclick="deXfReset()">원래 모양</button><span class="muted">회전</span><input type="range" min="-180" max="180" step="1" value="${Math.round(DE.float.rot || 0)}" style="width:110px" oninput="deXfRot(+this.value);this.nextElementSibling.value=this.value"><input type="number" min="-180" max="180" value="${Math.round(DE.float.rot || 0)}" style="width:52px" onchange="deXfRot(+this.value);deUI()"><button class="${DE.xfFree ? 'on' : ''}" onclick="deXfFreeTog()">◇ 꼭짓점 따로 (기울이기 · 찌그러뜨리기)</button>` : ''}<button onclick="DE.float=null;DE.xf=false;deUI();deDraw()">✕ 취소</button>`
    : `${[['rect', '▭ 사각형'], ['lasso', '〰 올가미'], ['wand', '🪄 같은 색']].map(([k, n]) => `<button class="${(DE.selMode || 'rect') === k ? 'on' : ''}" onclick="DE.selMode='${k}';deUI()">${n}</button>`).join('')}${DE.selMode === 'wand' ? `<span class="muted">허용</span><input type="range" min="0" max="100" value="${DE.wandTol || 0}" style="width:90px" oninput="DE.wandTol=+this.value;this.nextElementSibling.textContent=this.value"><span class="muted" style="min-width:1.6em">${DE.wandTol || 0}</span><label><input type="checkbox" ${DE.wandAll ? 'checked' : ''} onchange="DE.wandAll=this.checked"> 떨어진 곳도</label>` : ''}${DE.sel ? '<button onclick="deRecolorSel()">🎨 고른 곳 색 바꾸기</button>' : ''}<span style="width:8px;display:inline-block"></span><button onclick="deLift()" ${DE.sel ? '' : 'disabled'}>🖐 들어 옮기기</button><button onclick="deCopy(false)" ${DE.sel ? '' : 'disabled'}>📄 복사</button><button onclick="deCopy(true)" ${DE.sel ? '' : 'disabled'}>✂ 잘라내기</button><button onclick="deClearSel()" ${DE.sel ? '' : 'disabled'}>🧹 지우기</button><button onclick="dePaste()" ${DECLIP ? '' : 'disabled'}>📋 붙여넣기</button>${DE.sel ? '<button onclick="DE.sel=null;deUI();deDraw()">선택 풀기</button>' : ''}`) : '';
  const ref = DE.ref ? `<button class="${DE.ref.on ? 'on' : ''}" onclick="DE.ref.on=!DE.ref.on;deUI();deDraw()">👁 밑그림</button><span class="muted">투명</span><input type="range" min="5" max="100" value="${Math.round(DE.ref.a * 100)}" oninput="DE.ref.a=this.value/100;deDraw()" onchange="deRefSave()">
    <span class="muted">크기</span><input type="range" min="5" max="400" value="${Math.round(DE.ref.s * 100)}" oninput="deRefScale(this.value/100)" onchange="deRefSave()"><button onclick="deRefFit()">맞추기</button><button onclick="deSheet('conv')">🧩 도트로 바꾸기</button><button onclick="deRefForget()">🗑</button>` : '';
  const bs = DE.base ? `<button class="${DE.base.on ? 'on' : ''}" onclick="DE.base.on=!DE.base.on;deUI();deDraw()">👁 ${esc(DE.base.name || '몸')}</button><input type="range" min="5" max="100" value="${Math.round(DE.base.a * 100)}" oninput="DE.base.a=this.value/100;deDraw()">` : '';
  const gd = DE.guide ? `<button class="${DE.guide.on ? 'on' : ''}" onclick="DE.guide.on=!DE.guide.on;deUI();deDraw()">👁 ${DE.guide.name}</button><input type="range" min="5" max="100" value="${Math.round(DE.guide.a * 100)}" oninput="DE.guide.a=this.value/100;deDraw()">` : '';
  $('#deOpts').innerHTML = `${bs}${gd}${DE.o.presets ? `<button class="${DE.sheet === 'pre' ? 'on' : ''}" onclick="deSheet('pre')">📂 프리셋</button>` : DE.o.orig ? '<button onclick="deToOrig()">↺ 원래 도트로</button>' : ''}${sz}${pk}${dith}${grad}${scope}${liq}${shp}${sel}<button class="${DE.mirror ? 'on' : ''}" onclick="DE.mirror=!DE.mirror;deUI();deDraw()">⇿ 대칭</button><button class="${DE.grid ? 'on' : ''}" onclick="DE.grid=!DE.grid;deUI();deDraw()"># 격자</button><button onclick="deFit()">⤢ 맞춤</button>${ref}`;
  deCols();
}
const deFrShown = () => DE.frOpen != null ? DE.frOpen : deN() > 1;
/* 왼쪽 막대 (프로크리에이트처럼): 붓 크기 · 손떨림 보정 세로 막대 + 되돌리기 */
function deRail() { const r = $('#deRail'); if (!r) return; const brush = ['pen', 'erase', 'dith'].includes(DE.tool), sz = DE.size || 1, st = DE.stab || 0;
  r.innerHTML = `<span>크기<br><b>${sz}</b></span><div class="vs ${brush ? '' : 'off'}" data-k="size" data-min="1" data-max="32"><i style="height:${(sz - 1) / 31 * 100}%"></i><b style="bottom:${(sz - 1) / 31 * 100}%"></b></div>
    <span>보정<br><b>${st}</b></span><div class="vs ${brush ? '' : 'off'}" data-k="stab" data-min="0" data-max="10"><i style="height:${st * 10}%"></i><b style="bottom:${st * 10}%"></b></div>
    <button onclick="deUndo()" title="되돌리기">↶</button><button onclick="deRedo()" title="다시">↷</button>`;
  r.querySelectorAll('.vs').forEach(el => { const set = e => { const b = el.getBoundingClientRect(), v = Math.max(0, Math.min(1, (b.bottom - e.clientY) / b.height)), mn = +el.dataset.min, mx = +el.dataset.max, val = Math.round(mn + v * (mx - mn));
      if (el.dataset.k === 'size') DE.size = val; else DE.stab = val; try { localStorage.setItem('peccata_de_' + el.dataset.k, val); } catch (er) {}
      const f = (val - mn) / (mx - mn) * 100; el.querySelector('i').style.height = f + '%'; el.querySelector('b').style.bottom = f + '%'; el.previousElementSibling.querySelector('b').textContent = val; deDraw(); };
    el.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); set(e); el.onpointermove = set; };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; }; }); }
function deLayFlag(k) { const L = deL(); if (k === 'clip' && DE.li === 0) return; if (k === 'ref' && !L.ref) DE.layers.forEach(x => x.ref = false); L[k] = !L[k]; DE.dirty = true; DE.editAt = Date.now();
  toast({ ref: L.ref ? '📌 참조 레이어로 지정 · 다른 레이어에서 채우기' : '참조 해제', clip: L.clip ? '↳ 아래 레이어에 클리핑' : '클리핑 해제', alock: L.alock ? '🔲 알파 잠금 · 칠한 곳에만 덧칠' : '알파 잠금 해제' }[k]); deSheetBody(); deUI(); deDraw(); }
function deScopeHtml() { return `<label class="muted"><input type="checkbox" ${DE.scopeL ? 'checked' : ''} onchange="DE.scopeL=this.checked">모든 레이어</label>${deN() > 1 ? `<label class="muted"><input type="checkbox" ${DE.scopeF ? 'checked' : ''} onchange="DE.scopeF=this.checked">모든 장면</label>` : ''}`; }
function deCols() {
  if (!DE) return; const pals = dePals(), pal = pals[DE.pal];
  const all = pal ? pal.cols.slice() : [...new Set([...DE.recent, ...deUsed(), ...DE_PAL])].slice(0, 48);
  const CHK = 'background:repeating-conic-gradient(#bbb 0 25%,#fff 0 50%) 0 0/8px 8px';
  $('#deCols').innerHTML = `<label class="sw" style="${DE.clear ? CHK : 'background:' + DE.col};position:relative;flex-basis:34px;width:34px;height:30px" title="${DE.clear ? '주색: 투명 (칠하면 지워짐)' : '주색'}"><input type="color" value="${DE.col}" style="opacity:0;position:absolute;inset:0;width:100%;height:100%" oninput="DE.clear=false;DE.col=this.value.toLowerCase();this.parentNode.style.background=DE.col" onchange="deSetCol(this.value)"></label>
    <span class="sw ${DE.clear ? 'on' : ''}" style="${CHK};flex-basis:22px;width:22px;height:22px" title="투명색: 펜 · 채우기 · 도형 · 색 바꾸기에서 지우기로 씀" onclick="deClearCol()"></span>
    <label class="sw ${DE.col2 ? '' : 'none'}" style="${DE.col2 ? 'background:' + DE.col2 + ';' : ''}position:relative;flex-basis:22px;width:22px;height:22px" title="보조색"><input type="color" value="${DE.col2 || '#ffffff'}" style="opacity:0;position:absolute;inset:0;width:100%;height:100%" oninput="DE.col2=this.value.toLowerCase();this.parentNode.style.background=DE.col2" onchange="DE.col2=this.value.toLowerCase();deCols()"></label>
    <button class="${DE.sheet === 'hsl' ? 'on' : ''}" onclick="deSheet('hsl')" title="지금 색에서 세밀하게">🎚</button><button onclick="[DE.col,DE.col2]=[DE.col2||DE.col,DE.col];deCols()" title="주색↔보조색">⇄</button><button onclick="DE.col2=null;deCols()" title="보조색 없애기">⌀</button>
    <button class="${DE.sheet === 'pal' ? 'on' : ''}" onclick="deSheet('pal')">🎨 ${pal ? esc(pal.name) : '팔레트'}</button>
    ${DE.o.cols && DE.o.cols.cols.length ? `<span class="muted" style="font-size:.72rem;white-space:nowrap">${esc(DE.o.cols.name)}</span>${DE.o.cols.cols.map(c => `<span class="sw ${c === DE.col ? 'on' : ''}" style="background:${c}" onclick="deSetCol('${c}')" oncontextmenu="event.preventDefault();DE.col2='${c}';deCols()"></span>`).join('')}<span class="muted">|</span>` : ''}
    ${DE.guide && DE.guide.cols && DE.guide.cols.length ? `<span class="muted" style="font-size:.72rem;white-space:nowrap">${esc(DE.guide.name)} 색</span>${DE.guide.cols.map(c => `<span class="sw ${c === DE.col ? 'on' : ''}" style="background:${c}" onclick="deSetCol('${c}')" oncontextmenu="event.preventDefault();DE.col2='${c}';deCols()"></span>`).join('')}<span class="muted">|</span>` : ''}
    ${all.map(c => `<span class="sw ${c === DE.col ? 'on' : ''}" style="background:${c}" onclick="deSetCol('${c}')" oncontextmenu="event.preventDefault();DE.col2='${c}';deCols()"></span>`).join('')}`;
}
/* 색 ↔ 색조·채도·밝기 */
function deHsl(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [Math.round(h) % 360, Math.round(s * 100), Math.round(l * 100)]; }
function deHslHex(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return deToHex(Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)); }
function deHslSet(done) { const v = {}; document.querySelectorAll('#deSheet input[type=range][data-k]').forEach(i => { v[i.dataset.k] = +i.value; const o = document.getElementById('deHv_' + i.dataset.k); if (o) o.textContent = i.value; });
  const c = deHslHex(v.h, v.s, v.l); DE.clear = false; DE.col = c; const sw = document.getElementById('deHslSw'); if (sw) sw.style.background = c; const m = document.querySelector('#deCols label.sw'); if (m) m.style.background = c; if (done) { deSetCol(c); deCols(); } }
function deHslStep(k, d) { const i = document.querySelector(`#deSheet input[data-k="${k}"]`); if (!i) return; const max = +i.max; i.value = k === 'h' ? (+i.value + d + 360) % 360 : Math.max(0, Math.min(max, +i.value + d)); deHslSet(true); }
function deUsed() { const s = new Map(); DE.layers.forEach(L => L.frames.forEach(p => { for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const h = deToHex(p[i], p[i + 1], p[i + 2]); s.set(h, (s.get(h) || 0) + 1); } })); return [...s.entries()].sort((a, b) => b[1] - a[1]).slice(0, 32).map(x => x[0]); }
function deClearCol() { DE.clear = !DE.clear; if (DE.clear && (DE.tool === 'erase' || DE.tool === 'pick')) DE.tool = 'pen'; deUI(); toast(DE.clear ? '투명색: 칠하는 곳이 지워져요 (색 바꾸기는 누른 색을 모두 지워요)' : '투명색을 껐어요'); }
function deSetCol(c) { DE.clear = false; DE.col = c.toLowerCase(); DE.recent = [DE.col, ...DE.recent.filter(x => x !== DE.col)].slice(0, 8); if (DE.tool === 'erase' || DE.tool === 'pick') DE.tool = 'pen'; deUI(); }
function deTool(k) { if (DE.float && k !== 'sel' && k !== 'hand') deCommitFloat(); DE.tool = k; if (!['sel', 'grad', 'hand', 'liq'].includes(k)) DE.sel = null; deUI(); deDraw(); }
function deFit() { const cv = $('#deCv'); if (!cv) return; const r = cv.getBoundingClientRect(); DE.z = Math.max(1, Math.min(40, Math.floor(Math.min((r.width - 16) / DE.W, (r.height - 16) / DE.H) * 10) / 10)); DE.ox = (r.width - DE.W * DE.z) / 2; DE.oy = (r.height - DE.H * DE.z) / 2; deDraw(); }

/* ---------- 아래 시트 (레이어 · 팔레트 · 효과 · 방 미리보기 · 변환 · 불러오기) ---------- */
function deSheet(k) { const sh = $('#deSheet'); clearInterval(DE.roomT); if (k === 'hsl') DE.hslBase = DE.col; if (!k || DE.sheet === k) { DE.sheet = ''; sh.style.display = 'none'; deUI(); return; } DE.sheet = k; sh.style.display = 'block'; deSheetBody(); deUI(); }
function deSheetBody() {
  const sh = $('#deSheet'), k = DE.sheet; if (!sh || !k) return; clearInterval(DE.roomT);
  const close = `<button onclick="deSheet('')">닫기</button>`;
  if (k === 'act') { sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🔧 동작</b>${close}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      <button onclick="deSheet('bg')">🖼 배경</button><button onclick="deSheet('room')">🏠 방에서 보기</button><button onclick="deSheet('fx')">✨ 외곽선 · 그림자 · 명암</button>${DE.o.token ? `<button class="primary" onclick="deSheet('tok')">🎎 토큰 도우미</button>` : ''}
      <button onclick="deSheet('bgx')">🪄 배경 지우기</button><button onclick="deSheet('');deRefPick()">📷 밑그림 올리기</button><button onclick="deSheet('imp')">🪑 가구 불러오기</button>
      <button onclick="deSheet('');deFlipAll()">⇋ 전체 뒤집기</button><button onclick="deSheet('');deClearAll()">🗑 이 레이어 지우기</button><button onclick="deSheet('');deFit()">⤢ 화면 맞춤</button>
    </div>`; return; }
  if (k === 'bgx') { const tol = DE.bgTol == null ? 20 : DE.bgTol;
    sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🪄 배경 지우기</b>${close}</div>
    <p class="muted" style="margin:4px 0;font-size:.8rem">지금 레이어의 배경을 투명하게 해요.${deN() > 1 ? ' 모든 장면에 같이 적용돼요.' : ''}</p>
    <div class="row" style="gap:6px;align-items:center;margin:6px 0"><span style="flex:0 0 auto">비슷한 색</span><input type="range" min="0" max="60" value="${tol}" style="flex:1 1 auto;width:auto" oninput="DE.bgTol=+this.value;$('#deBgTv').textContent=this.value"><span id="deBgTv" style="flex:0 0 2em;text-align:right">${tol}</span></div>
    <p class="muted" style="margin:0 0 6px;font-size:.76rem">0이면 똑같은 색만, 높을수록 비슷한 색까지 지워요. 너무 많이 지워지면 ↶ 되돌리기 후 낮춰 보세요.</p>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="primary" onclick="deBgAuto()">가장자리 배경 자동으로</button><button onclick="deBgPickMode()">👆 누른 곳 기준으로</button></div>`; return; }
  if (k === 'hsl') { const [h, sa, l] = deHsl(DE.col);
    const row = (key, nm, v, max, st) => `<div class="row" style="gap:6px;align-items:center;margin:6px 0"><span style="flex:0 0 3em">${nm}</span><button onclick="deHslStep('${key}',-${st})">−</button><input type="range" min="0" max="${max}" value="${v}" style="flex:1 1 auto;width:auto" data-k="${key}" oninput="deHslSet()" onchange="deHslSet(true)"><button onclick="deHslStep('${key}',${st})">+</button><span id="deHv_${key}" style="flex:0 0 2.6em;text-align:right">${v}</span></div>`;
    sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🎚 지금 색에서 세밀하게</b><span id="deHslSw" class="sw" style="background:${DE.col};flex-basis:40px;width:40px"></span></div>
      ${row('h', '색조', h, 359, 1)}${row('s', '채도', sa, 100, 1)}${row('l', '밝기', l, 100, 1)}
      <div class="row" style="gap:6px;margin-top:4px"><span class="muted" style="font-size:.78rem;flex:1">처음 색 <span class="sw" style="background:${DE.hslBase || DE.col};width:16px;height:16px;vertical-align:middle;flex:0 0 16px"></span> <code>${DE.col}</code></span><button onclick="deSetCol(DE.hslBase||DE.col);deSheetBody();deCols()">처음 색으로</button>${close}</div>`;
    if (!DE.hslBase) DE.hslBase = DE.col; return; }
  if (k === 'lay') {
    sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🗂 레이어</b><span class="muted" style="font-size:.78rem">위가 앞쪽 · 모든 장면이 같이 써요</span></div>
      ${DE.layers.map((L, i) => ({ L, i })).reverse().map(({ L, i }) => `<div class="lrow ${i === DE.li ? 'on' : ''}" onclick="deLayerGo(${i})"><canvas width="${DE.W}" height="${DE.H}" data-li="${i}"></canvas>
        <div style="flex:1;min-width:0;${L.clip ? 'padding-left:14px;border-left:3px solid var(--gold2)' : ''}"><b style="font-size:.9rem">${L.clip ? '↳ ' : ''}${esc(L.name)}</b> <span style="font-size:.72rem">${L.ref ? '📌참조 ' : ''}${L.alock ? '🔲알파잠금 ' : ''}${L.blend ? '◐' + DE_BLENDS.find(b => b[0] === L.blend)[1] : ''}</span>${i === DE.li ? `<div class="row" style="gap:4px;align-items:center" onclick="event.stopPropagation()"><span class="muted" style="font-size:.75rem">투명도</span><input type="range" min="0" max="100" value="${Math.round((L.op == null ? 1 : L.op) * 100)}" oninput="deL().op=this.value/100;DE.dirty=true;DE.editAt=Date.now();deDraw()" style="flex:1;width:auto"></div>` : `<div class="muted" style="font-size:.72rem">${Math.round((L.op == null ? 1 : L.op) * 100)}%</div>`}</div>
        <button class="sm ${L.vis ? '' : 'on'}" onclick="event.stopPropagation();DE.layers[${i}].vis=!DE.layers[${i}].vis;DE.editAt=Date.now();deSheetBody();deUI();deDraw()">${L.vis ? '👁' : '🙈'}</button>
        <button class="sm ${L.lock ? 'on' : ''}" onclick="event.stopPropagation();DE.layers[${i}].lock=!DE.layers[${i}].lock;deSheetBody();deUI()">${L.lock ? '🔒' : '🔓'}</button></div>`).join('')}
      <div class="row" style="gap:4px;flex-wrap:wrap;margin-top:6px;align-items:center"><span class="muted" style="font-size:.78rem">지금 레이어</span>
        <button class="${deL().ref ? 'on' : ''}" onclick="deLayFlag('ref')" title="이 레이어 선을 경계로 다른 레이어에서 채우기">📌 참조</button>
        <button class="${deL().clip ? 'on' : ''}" onclick="deLayFlag('clip')" ${DE.li === 0 ? 'disabled' : ''} title="아래 레이어에 그림 있는 곳에만 보여요">↳ 클리핑</button>
        <button class="${deL().alock ? 'on' : ''}" onclick="deLayFlag('alock')" title="이미 칠한 곳에만 덧칠">🔲 알파 잠금</button>
        <span class="muted" style="font-size:.78rem">혼합</span><select style="width:auto" onchange="deL().blend=this.value;DE.dirty=true;DE.editAt=Date.now();deSheetBody();deDraw()">${DE_BLENDS.map(([v, n]) => `<option value="${v}" ${(deL().blend || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      ${deRefLi() >= 0 && deRefLi() !== DE.li ? `<p class="muted" style="font-size:.76rem;margin:4px 0">📌 '${esc(DE.layers[deRefLi()].name)}'이 참조 레이어 → 🪣 채우기 · 그라데이션은 그 선을 경계로 이 레이어에 칠해요 <label><input type="checkbox" ${DE.refGrow !== false ? 'checked' : ''} onchange="DE.refGrow=this.checked"> 선 아래로 1칸 더</label></p>` : ''}
      <div class="row" style="gap:4px;flex-wrap:wrap;margin-top:6px"><button onclick="deLayerAdd(false)">＋ 새 레이어</button><button onclick="deLayerAdd(true)">⧉ 복제</button><button onclick="deLayerMove(1)">▲ 위로</button><button onclick="deLayerMove(-1)">▼ 아래로</button>
        <button onclick="deLayerMerge()">⤓ 아래로 합치기</button><button onclick="deLayerRename()">✏ 이름</button><button onclick="deSheet('limp')">📥 불러오기</button><button class="danger" onclick="deLayerDel()">🗑</button>${close}</div>`;
    sh.querySelectorAll('canvas[data-li]').forEach(c => { const L = DE.layers[+c.dataset.li]; c.getContext('2d').putImageData(new ImageData(L.frames[DE.fi].slice(), DE.W, DE.H), 0, 0); });
  }
  if (k === 'pal') {
    const pals = dePals();
    sh.innerHTML = `<b>🎨 내 팔레트</b><p class="muted" style="margin:4px 0;font-size:.8rem">길게 누르기 → 보조색 · 다른 가구에서도 사용</p>
      <div class="lrow ${DE.pal < 0 ? 'on' : ''}" onclick="DE.pal=-1;deSheetBody();deCols()"><b style="flex:1">기본 (최근·그림에 쓴 색)</b></div>
      ${pals.map((p, i) => `<div class="lrow ${DE.pal === i ? 'on' : ''}" onclick="DE.pal=${i};deSheetBody();deCols()"><div style="flex:1;min-width:0"><b>${esc(p.name)}</b><div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:2px">${p.cols.slice(0, 32).map(c => `<span style="width:12px;height:12px;display:inline-block;background:${c};border:1px solid #0006"></span>`).join('')}</div></div>
        <button class="sm" onclick="event.stopPropagation();dePalAdd(${i})">＋ 주색</button><button class="sm danger" onclick="event.stopPropagation();dePalDel(${i})">🗑</button></div>`).join('')}
      <div class="row" style="gap:4px;margin-top:6px"><button class="primary" onclick="dePalNew()">＋ 지금 그림 색으로 새 팔레트</button>${close}</div>`;
  }
  if (k === 'tok') { const T = DE.o.token || {}, u = DE.tokU || 4, dir = DE.tokDir || 'tl', hl = T.hlines && T.hlines.length;
    sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🎎 토큰 도우미</b>${close}</div>
    <p class="muted" style="margin:6px 0 2px;font-size:.82rem"><b>✨ 자동 명암</b> — 한 가지 색으로 모양만 칠해 두고 누르면, 그 색의 밝은 · 어두운 단계로 빛 받는 쪽과 그늘을 넣어요. 외곽선은 토큰에서 자동으로 둘러져요.${DE.sel ? ' <b>선택 영역 안만</b>.' : ''}</p>
    <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center"><span class="muted">빛</span>${[['tl', '↖ 왼쪽 위'], ['t', '↑ 위'], ['tr', '↗ 오른쪽 위']].map(([k2, n]) => `<button class="sm ${dir === k2 ? 'on' : ''}" onclick="DE.tokDir='${k2}';deSheet('tok')">${n}</button>`).join('')}</div>
    <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center;margin-top:4px"><span class="muted">굵기</span>${[[4, '굵게 (설계 1칸)'], [2, '중간'], [1, '가늘게 (1도트)']].map(([v, n]) => `<button class="sm ${u === v ? 'on' : ''}" onclick="DE.tokU=${v};deSheet('tok')">${n}</button>`).join('')}</div>
    <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center;margin-top:6px"><button class="primary" onclick="deAutoShade()">✨ 명암 넣기</button><button onclick="deAutoShade(true)">✨ 그늘만</button>${deN() > 1 ? `<label class="muted"><input type="checkbox" ${DE.scopeF ? 'checked' : ''} onchange="DE.scopeF=this.checked">모든 장면</label>` : ''}</div>
    ${T.draft ? `<p class="muted" style="margin:12px 0 2px;font-size:.82rem"><b>📐 앞모습으로 초안</b> — 이 층의 앞모습을 ${T.viewName || '이 방향'} 몸 크기에 맞춰 늘이고 줄여서 <b>새 레이어</b>로 깔아 줘요. 위에 덧그리거나 고친 뒤 합치면 돼요.</p>
    <div class="row" style="gap:4px"><button onclick="deTokDraft()">📐 초안 레이어 만들기</button></div>` : ''}
    ${hl ? `<p class="muted" style="margin:12px 0 2px;font-size:.82rem"><b>📏 높이 맞춤선</b> — 앞모습에서 이 층이 시작하고 끝나는 높이를 하늘색 점선으로 보여 줘요.</p>
    <div class="row" style="gap:4px"><button class="sm ${DE.tokHl !== false ? 'on' : ''}" onclick="DE.tokHl=DE.tokHl===false;deSheet('tok');deDraw()">${DE.tokHl !== false ? '맞춤선 켜짐' : '맞춤선 꺼짐'}</button></div>` : ''}`; return; }
  if (k === 'fx') sh.innerHTML = `<b>✨ 외곽선 · 그림자</b>
    <p class="muted" style="margin:6px 0 2px;font-size:.82rem"><b>외곽선</b> — 지금 레이어 그림 바깥에 주색으로 1도트 테두리를 둘러요.</p>
    <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center"><button onclick="deOutline(false)">✒ 바깥 테두리</button><button onclick="deOutline(true)">✒ 대각선까지</button>${deN() > 1 ? `<label class="muted"><input type="checkbox" ${DE.scopeF ? 'checked' : ''} onchange="DE.scopeF=this.checked">모든 장면</label>` : ''}</div>
    <p class="muted" style="margin:10px 0 2px;font-size:.82rem"><b>그림자</b> — 맨 아래에 반투명 그림자 레이어를 새로 만듦 (투명도는 레이어에서 조절).</p>
    <div class="row" style="gap:4px;flex-wrap:wrap"><button onclick="deShadow('floor')">🌑 바닥 타원 그림자</button><button onclick="deShadow('drop')">🌘 오른쪽 아래 그림자</button></div>
    <p class="muted" style="margin:10px 0 2px;font-size:.82rem"><b>명암 다듬기</b> — 이불 · 커튼 주름처럼 면 안쪽에 그은 짧은 검은 선을 지우고 그 자리를 그늘색으로 채워요. 바깥 윤곽과 긴 선(베개 테두리 등)은 그대로. 명암 경계는 디더로 부드럽게.${DE.sel ? ' <b>선택 영역 안만</b>.' : ' 올가미 · 같은 색으로 이불만 골라 두면 그 안만.'}</p>
    <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center"><span class="muted">선 길이</span><select id="deInL"><option value="40">짧은 선만 (40점↓)</option><option value="90" selected>보통 (90점↓)</option><option value="200">긴 선도 (200점↓)</option><option value="99999">면 안 선 전부</option></select><button onclick="deInnerLines(+$('#deInL').value)">✂ 안쪽 선 지우기</button><button onclick="deShadeSoft()">▦ 명암 부드럽게</button>${deN() > 1 ? `<label class="muted"><input type="checkbox" ${DE.scopeF ? 'checked' : ''} onchange="DE.scopeF=this.checked">모든 장면</label>` : ''}</div>
    <p class="muted" style="margin:10px 0 2px;font-size:.82rem"><b>반투명 점 지우기</b> — 지금 레이어에서 덜 진한 점만 지워요 (흐리게 깔았다가 같이 저장된 밑그림 정리용).</p>
    <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center"><select id="deSemiT"><option value="255">100% 아닌 점 전부</option><option value="200">80% 미만</option><option value="128">50% 미만</option></select><button onclick="deClearSemi()">🧹 지우기</button>${close}</div>`;
  if (k === 'bg') { const cur = deBg(); sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🖼 배경색</b>${close}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${DE_BGS.map(([n, a, b]) => `<button class="${cur[0] === a && cur[1] === b ? 'on' : ''}" onclick="deBgSet('${a}','${b}')"><span class="sw" style="display:inline-block;width:16px;height:16px;vertical-align:-3px;margin-right:4px;background:repeating-conic-gradient(${a} 0 25%,${b} 0 50%) 0 0/8px 8px"></span>${n}</button>`).join('')}
        <label class="row" style="gap:4px;align-items:center;flex:0 0 auto"><span>직접</span><input type="color" value="${cur[0]}" style="width:50px" onchange="deBgSet(this.value,'')"></label></div>
      <p class="muted" style="font-size:.78rem;margin:6px 0 0">보기만 바뀌어요 · 그림에는 안 들어가요</p>`; return; }
  if (k === 'room') { sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>🏠 방에 놓인 모습</b>${close}</div><div style="display:flex;gap:10px;align-items:flex-end;overflow-x:auto;margin-top:6px"><div style="text-align:center"><canvas id="deRm1" style="image-rendering:pixelated"></canvas><div class="muted" style="font-size:.75rem">실제 크기</div></div><div style="text-align:center"><canvas id="deRm2" style="image-rendering:pixelated"></canvas><div class="muted" style="font-size:.75rem">2배</div></div></div>`;
    deRoomPrev(); DE.roomT = setInterval(deRoomPrev, Math.max(120, DE.ms)); }
  if (k === 'conv') sh.innerHTML = `<b>🧩 밑그림을 도트로 바꾸기</b><p class="muted" style="margin:4px 0">밑그림 → 도트 변환 · 현재 레이어 덮어써요</p>
    <div class="row" style="align-items:center;gap:6px;flex-wrap:wrap"><span>색 수</span><select id="deCn">${[4, 8, 12, 16, 24, 32].map(n => `<option ${n === 16 ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label><input type="checkbox" id="deBg" checked> 배경 지우기</label><label><input type="checkbox" id="deOl"> 테두리 진하게</label></div>
    <div class="row" style="margin-top:8px">${close}<button class="primary" onclick="deConvert()">바꾸기</button></div>`;
  if (k === 'pre') { const S = DE.o.presets;
    sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>📂 프리셋 불러오기</b>${close}</div><p class="muted" style="margin:4px 0;font-size:.8rem">지금 그림을 고른 그림으로 바꿔요 (레이어·장면은 하나로 정리)</p>
      <select id="dePreK" style="width:100%">${S.list.map(([g, items]) => `<optgroup label="${esc(g)}">${items.map(([kk, n]) => `<option value="${kk}">${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>
      <div class="row" style="margin-top:6px"><button class="primary" onclick="dePreGo()">불러오기</button></div>`; return; }
  if (k === 'limp') { const S = DE.o.layerSrc;
    sh.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><b>📥 새 레이어로 불러오기</b>${close}</div><p class="muted" style="margin:4px 0;font-size:.8rem">지금 레이어 위에 같은 자리로 · 위치는 이동 도구로</p>
      ${S ? `<select id="deLiK" style="width:100%">${S.list.map(([g, items]) => `<optgroup label="${esc(g)}">${items.map(([kk, n]) => `<option value="${kk}">${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>
      <div class="row" style="margin-top:6px;gap:6px"><select id="deLiV">${S.views.map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select><button class="primary" onclick="deLimpGo()">불러오기</button></div>` : ''}
      <div class="row" style="margin-top:10px;gap:6px;align-items:center"><button onclick="deLimpFile()">📱 그림 파일에서</button><span class="muted" style="font-size:.78rem">세로 장면</span><input id="deLiN" type="number" min="1" max="${DE_MAXF}" value="1" style="width:56px"></div>`; return; }
  if (k === 'imp') { const ks = Object.keys(FURN).filter(x => FURN[x].hi || FURN[x].custom);
    sh.innerHTML = `<b>🪑 가구 불러오기</b><p class="muted" style="margin:4px 0">위치를 맞춘 뒤 「여기에 붙이기」를 눌러 주세요</p>
      <select id="deImpK" style="width:100%">${ks.map(x => `<option value="${x}">${esc(FURN[x].name)}${FURN[x].custom ? ' ✏' : ''}</option>`).join('')}</select>
      <div class="row" style="margin-top:6px;gap:6px"><select id="deImpD"><option value="0">앞</option><option value="1">왼쪽</option><option value="2">뒤</option><option value="3">오른쪽</option></select>${close}<button class="primary" onclick="deImport()">불러오기</button></div>`; }
}

/* ---------- 그리기 ---------- */
/* 반투명 점 지우기: 지금 레이어(모든 장면 옵션 따름)에서 알파가 기준보다 낮은 점 */
function deClearSemi() { if (!deEditable()) return; const th = +(($('#deSemiT') || {}).value || 255), all = DE.scopeF && deN() > 1; dePush(all ? deL().frames.map((f, fi) => ({ li: DE.li, fi })) : undefined); let n = 0;
  const frs = all ? deL().frames : [DE.px];
  frs.forEach(px => { for (let i = 3; i < px.length; i += 4) if (px[i] && px[i] < th) { px[i - 3] = px[i - 2] = px[i - 1] = px[i] = 0; n++; } });
  DE.dirty = true; deSync(); deDraw(); toast(n ? `반투명 점 ${n}개 지움` : '반투명 점 없음'); }
/* 그림판 배경 (보기 전용 · 기억함) — [이름, 바탕, 체크 칸] */
const DE_BGS = [['어두움', '#2a2420', '#332c27'], ['회색', '#808080', '#8c8c8c'], ['밝은 회색', '#c8c8c8', '#d4d4d4'], ['흰색', '#ffffff', '#f0f0f0'], ['체크', '#9a9a9a', '#e0e0e0'], ['초록', '#4a8a5a', '#52946a']];
function deBg() { try { const v = JSON.parse(localStorage.getItem('peccata_debg') || 'null'); if (v && v[0]) return v; } catch (e) {} return [DE_BGS[0][1], DE_BGS[0][2]]; }
function deBgSet(a, b) { try { localStorage.setItem('peccata_debg', JSON.stringify([a, b || ''])); } catch (e) {} if (DE && DE.sheet === 'bg') deSheetBody(); deDraw(); }
function deDraw() {
  if (!DE) return; const cv = $('#deCv'); if (!cv) return; const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
  const { W, H, z, ox, oy } = DE;
  const [bg1, bg2] = deBg(); g.fillStyle = bg1; g.fillRect(ox, oy, W * z, H * z); g.fillStyle = bg2 || bg1; const ck = Math.max(z * 4, 8);
  if (bg2) for (let y = 0; y < H * z; y += ck) for (let x = (Math.floor(y / ck) % 2) * ck; x < W * z; x += ck * 2) g.fillRect(ox + x, oy + y, Math.min(ck, W * z - x), Math.min(ck, H * z - y));
  if (DE.base && DE.base.on && DE.base.img) { const B = DE.base; g.save(); g.globalAlpha = B.a; g.imageSmoothingEnabled = false; g.drawImage(B.img, ox, oy, B.img.width * z, B.img.height * z); g.restore(); }   // 기본 몸 밑그림 (올린 밑그림 아래)
  if (DE.ref && DE.ref.on && DE.ref.img) { g.save(); g.globalAlpha = DE.ref.a; g.imageSmoothingEnabled = !DE.ref.crisp; g.drawImage(DE.ref.img, ox + DE.ref.x * z, oy + DE.ref.y * z, DE.ref.img.width * DE.ref.s * z, DE.ref.img.height * DE.ref.s * z); g.restore(); }
  if (DE.guide && DE.guide.on) { g.save(); g.globalAlpha = DE.guide.a; g.imageSmoothingEnabled = false; g.drawImage(DE.guide.img, ox, oy, W * z, H * z); g.restore(); }
  const tmp = deTmp();
  if (DE.onion && !DE.play && deN() > 1) { tmp.getContext('2d').putImageData(new ImageData(deComp((DE.fi + deN() - 1) % deN()), W, H), 0, 0); g.save(); g.globalAlpha = .3; g.imageSmoothingEnabled = false; g.drawImage(tmp, ox, oy, W * z, H * z); g.restore(); }
  const px = DE.play ? deComp(DE.showFi) : deComp(DE.fi, DE.preview || DE.px);
  tmp.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0); g.imageSmoothingEnabled = false; g.drawImage(tmp, ox, oy, W * z, H * z);
  if (DE.float) { const f = DE.float, ft = document.createElement('canvas'); ft.width = f.w; ft.height = f.h; ft.getContext('2d').putImageData(new ImageData(f.d.slice(), f.w, f.h), 0, 0); g.drawImage(ft, ox + f.x * z, oy + f.y * z, f.w * z, f.h * z);
    g.strokeStyle = '#ffe08a'; g.setLineDash([4, 3]); g.strokeRect(ox + f.x * z + .5, oy + f.y * z + .5, f.w * z - 1, f.h * z - 1); g.setLineDash([]);
    if (DE.xf) { g.fillStyle = '#ffe08a'; g.strokeStyle = '#2a1e10'; deXfHandles(f).forEach(hd => { const hx = ox + hd.x * z, hy = oy + hd.y * z; g.fillRect(hx - 5, hy - 5, 10, 10); g.strokeRect(hx - 4.5, hy - 4.5, 9, 9); }); } }
  if (DE.grid && z >= 6) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x++) { g.moveTo(ox + x * z + .5, oy); g.lineTo(ox + x * z + .5, oy + H * z); } for (let y = 0; y <= H; y++) { g.moveTo(ox, oy + y * z + .5); g.lineTo(ox + W * z, oy + y * z + .5); } g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); for (let x = 0; x <= W; x += 32) { g.moveTo(ox + x * z + .5, oy); g.lineTo(ox + x * z + .5, oy + H * z); } g.stroke(); }
  if (DE.o.foot) { const fy = oy + (H - DE.o.foot) * z; g.strokeStyle = 'rgba(120,220,140,.55)'; g.setLineDash([6, 4]); g.strokeRect(ox + .5, fy + .5, W * z - 1, DE.o.foot * z - 1); g.setLineDash([]); }
  if (DE.mirror) { g.strokeStyle = 'rgba(255,120,160,.6)'; g.beginPath(); g.moveTo(ox + W * z / 2, oy - 6); g.lineTo(ox + W * z / 2, oy + H * z + 6); g.stroke(); }
  if (DE.drag && DE.drag.lasso) { const P = DE.drag.pts; g.strokeStyle = '#fff'; g.setLineDash([4, 3]); g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(ox + x * z, oy + y * z) : g.moveTo(ox + x * z, oy + y * z)); g.stroke(); g.setLineDash([]); }
  if (DE.float && DE.float.q) { const Q = DE.float.q; g.strokeStyle = '#ffe08a'; g.beginPath(); Q.forEach(([x, y], i) => i ? g.lineTo(ox + x * z, oy + y * z) : g.moveTo(ox + x * z, oy + y * z)); g.closePath(); g.stroke(); }
  if (DE.sel && DE.sel.m) { const s = DE.sel, m = s.m, at = (x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && m[y * s.w + x]; g.beginPath();
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { if (!m[y * s.w + x]) continue; const X = ox + (s.x + x) * z, Y = oy + (s.y + y) * z;
      if (!at(x, y - 1)) { g.moveTo(X, Y + .5); g.lineTo(X + z, Y + .5); } if (!at(x, y + 1)) { g.moveTo(X, Y + z - .5); g.lineTo(X + z, Y + z - .5); } if (!at(x - 1, y)) { g.moveTo(X + .5, Y); g.lineTo(X + .5, Y + z); } if (!at(x + 1, y)) { g.moveTo(X + z - .5, Y); g.lineTo(X + z - .5, Y + z); } }
    g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.setLineDash([3, 2]); g.stroke(); g.setLineDash([]); }
  else if (DE.sel) { const s = DE.sel; g.strokeStyle = '#fff'; g.setLineDash([4, 3]); g.strokeRect(ox + s.x * z + .5, oy + s.y * z + .5, s.w * z - 1, s.h * z - 1); g.strokeStyle = '#000'; g.lineDashOffset = 3; g.strokeRect(ox + s.x * z + .5, oy + s.y * z + .5, s.w * z - 1, s.h * z - 1); g.setLineDash([]); g.lineDashOffset = 0; }
  if (DE.drag && DE.drag.grad && DE.drag.b) { const a = DE.drag.a, b = DE.drag.b; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(ox + (a.x + .5) * z, oy + (a.y + .5) * z); g.lineTo(ox + (b.x + .5) * z, oy + (b.y + .5) * z); g.stroke(); g.lineWidth = 1; }
  if (['pen', 'erase', 'dith'].includes(DE.tool) && DE.hov && (DE.size || 1) > 1 && !DE.drag) { const sz = DE.size, o = Math.floor((sz - 1) / 2); g.strokeStyle = '#fff8'; g.lineWidth = 1; if (sz >= 4) { g.beginPath(); g.arc(ox + (DE.hov.x - o + sz / 2) * z, oy + (DE.hov.y - o + sz / 2) * z, sz / 2 * z, 0, Math.PI * 2); g.stroke(); } else g.strokeRect(ox + (DE.hov.x - o) * z + .5, oy + (DE.hov.y - o) * z + .5, sz * z - 1, sz * z - 1); }
  if (DE.tool === 'liq' && (DE.hov || (DE.drag && DE.drag.liq))) { const R = (DE.liqR || 6) * z, cx = DE.drag && DE.drag.liq ? DE.drag.lx : DE.hov.x + .5, cy = DE.drag && DE.drag.liq ? DE.drag.ly : DE.hov.y + .5;
    [[ox + cx * z, oy + cy * z]].concat(DE.mirror ? [[ox + (W - cx) * z, oy + cy * z]] : []).forEach(([X, Y]) => { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, R, 0, Math.PI * 2); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); }); }
  if (DE.o.token && DE.o.token.hlines && DE.tokHl !== false) { g.save(); g.setLineDash([6, 4]); g.font = '11px sans-serif'; g.textBaseline = 'bottom';
    DE.o.token.hlines.forEach(([y, nm]) => { const Y = oy + y * z + .5; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(ox - 8, Y); g.lineTo(ox + W * z + 8, Y); g.stroke(); g.strokeStyle = '#7fd8ff'; g.lineWidth = 1; g.stroke(); if (nm) { g.fillStyle = '#7fd8ff'; g.fillText(nm, ox + 3, Y - 2); } }); g.restore(); }   // 토큰: 앞모습 높이 맞춤선
  g.strokeStyle = '#8a7050'; g.strokeRect(ox - .5, oy - .5, W * z + 1, H * z + 1);
  const inf = $('#deInfo'); if (inf) inf.textContent = (DE.hov ? `${DE.hov.x},${DE.hov.y} · ` : '') + `${Math.round(z * 100) / 100}배` + (deN() > 1 ? ` · 장면 ${(DE.play ? DE.showFi : DE.fi) + 1}/${deN()}` : '') + (DE.layers.length > 1 ? ` · ${deL().name}` : '');
}
let DE_TMP = null; function deTmp() { if (!DE_TMP || DE_TMP.width !== DE.W || DE_TMP.height !== DE.H) { DE_TMP = document.createElement('canvas'); DE_TMP.width = DE.W; DE_TMP.height = DE.H; } return DE_TMP; }
function deRoomPrev() {
  const c1 = document.getElementById('deRm1'), c2 = document.getElementById('deRm2'); if (!c1 || !DE) { if (DE) clearInterval(DE.roomT); return; }
  const fi = deN() > 1 ? Math.floor(Date.now() / DE.ms) % deN() : DE.fi, im = document.createElement('canvas'); im.width = DE.W; im.height = DE.H; im.getContext('2d').putImageData(new ImageData(fi === DE.fi ? deComp(fi, DE.px) : deComp(fi), DE.W, DE.H), 0, 0);
  const rs = DE.o.rs || .5, w = DE.W * rs, h = DE.H * rs, foot = (DE.o.foot || 0) * rs, cw = Math.max(w + 64, 128), wallH = 64, floorH = Math.max(64, foot + 40), ch = Math.max(wallH + floorH, h + 40);
  [[c1, 1], [c2, 2]].forEach(([c, s]) => { c.width = cw * s; c.height = ch * s; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(s, 0, 0, s, 0, 0);
    const wy = ch - floorH; g.fillStyle = '#4a3a2e'; g.fillRect(0, 0, cw, wy); g.fillStyle = '#433428'; for (let x = 0; x < cw; x += 16) g.fillRect(x, 0, 1, wy);
    g.fillStyle = '#6a4a30'; g.fillRect(0, wy - 5, cw, 5); g.fillStyle = '#c48a55'; g.fillRect(0, wy, cw, floorH);
    g.fillStyle = '#b07a48'; for (let y = wy; y < ch; y += 16) { g.fillRect(0, y, cw, 1); for (let x = (((y - wy) / 16) % 2) * 24; x < cw; x += 48) g.fillRect(x, y, 1, 16); }
    const x = Math.round((cw - w) / 2), y = DE.o.foot ? Math.round(wy + 16 + foot - h) : Math.round(Math.max(2, wy - 12 - h));
    g.drawImage(im, x, y, w, h); });
}

/* ---------- 도트 쓰기 ---------- */
function deEditable() { const L = deL(); if (L.lock) { toast('🔒 잠긴 레이어'); return false; } if (!L.vis) { toast('🙈 숨긴 레이어에는 그릴 수 없어요'); return false; } return true; }
function dePatt(X, Y) { const d = DE.dith; return d === 1 ? (X % 2 === 0 && Y % 2 === 0) : d === 2 ? Y % 2 === 0 : (X + Y) % 2 === 0; }
function deSet(px, x, y, rgb, mir) {
  const { W, H } = DE, s = DE.size || 1, o = Math.floor((s - 1) / 2);
  const al = deL() && deL().alock && px === DE.px;
  const put = (X, Y, c) => { const k = (Y * W + X) * 4; if (al) { if (!px[k + 3] || !c) return; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; return; } if (c) { px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = 255; } else px[k + 3] = px[k] = px[k + 1] = px[k + 2] = 0; };
  const rr = (s / 2) * (s / 2) + .3, cc = (s - 1) / 2;
  const one = (x, y) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { if (s >= 4 && (i - cc) * (i - cc) + (j - cc) * (j - cc) > rr) continue; const X = x - o + i, Y = y - o + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    if (typeof rgb === 'function') { const c = rgb(X, Y); if (c !== undefined) put(X, Y, c); } else put(X, Y, rgb); } };
  one(x, y); if (mir !== false && DE.mirror) one(W - 1 - x, y);
}
const deCur = () => DE.clear ? null : deHex(DE.col);   // 투명색을 골랐으면 null (= 지우기)
const deDithFn = () => { const a = deCur(), b = DE.col2 ? deHex(DE.col2) : undefined; return (X, Y) => dePatt(X, Y) ? a : b; };
function deLine(px, x0, y0, x1, y1, rgb) { const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 2000; n++) { deSet(px, x0, y0, rgb); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
function deRect(px, a, b, rgb, fill) { const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (fill || y === y0 || y === y1 || x === x0 || x === x1) deSet(px, x, y, rgb); }
function deOval(px, a, b, rgb, fill) { const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + .5, ry = (y1 - y0) / 2 + .5;
  const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y) && (fill || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) deSet(px, x, y, rgb); }
/* 같은 색으로 이어진 곳 (지금 레이어) */
const deRefLi = () => DE.layers.findIndex(L => L.ref);
function deRegion(x, y) {
  const ri = deRefLi(); if (ri >= 0 && ri !== DE.li) {   // 참조 레이어: 그 레이어의 선을 경계로 영역을 잡고, 선 아래로 1칸 더
    const { W, H } = DE, px = DE.layers[ri].frames[DE.fi], k0 = (y * W + x) * 4, t = [px[k0], px[k0 + 1], px[k0 + 2], px[k0 + 3]], m = new Uint8Array(W * H);
    const same = k => t[3] === 0 ? px[k + 3] < 40 : px[k + 3] && px[k] === t[0] && px[k + 1] === t[1] && px[k + 2] === t[2];
    const st = [[x, y]]; while (st.length) { const [cx, cy] = st.pop(); if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue; const i = cy * W + cx; if (m[i] || !same(i * 4)) continue; m[i] = 1; st.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]); }
    if (t[3] === 0 && DE.refGrow !== false) { const g = m.slice(); for (let i = 0; i < W * H; i++) { if (m[i] || !px[i * 4 + 3]) continue; const cx = i % W, cy = (i / W) | 0; if ((cx > 0 && m[i - 1]) || (cx < W - 1 && m[i + 1]) || (cy > 0 && m[i - W]) || (cy < H - 1 && m[i + W])) g[i] = 1; } return g; }
    return m; }
  const { W, H, px } = DE, k0 = (y * W + x) * 4, t = [px[k0], px[k0 + 1], px[k0 + 2], px[k0 + 3]], m = new Uint8Array(W * H);
  const same = k => t[3] === 0 ? px[k + 3] === 0 : px[k + 3] && px[k] === t[0] && px[k + 1] === t[1] && px[k + 2] === t[2];
  const st = [[x, y]]; while (st.length) { const [cx, cy] = st.pop(); if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue; const i = cy * W + cx; if (m[i] || !same(i * 4)) continue; m[i] = 1; st.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]); }
  return m;
}
/* 픽셀 유동화: 붓 안의 도트를 끈 방향으로 밀기 (가운데일수록 많이). 좌우대칭이면 반대편도 거울로 */
function deLiquify(cx, cy, dx, dy) {
  const { W, H } = DE, R = DE.liqR || 6, K = DE.liqK || .65, src = DE.px.slice(), s = DE.sel, br = [[cx, cy, dx, dy]];
  if (DE.mirror) br.push([W - cx, cy, -dx, dy]);
  const inSel = (x, y) => !s || (x >= s.x && y >= s.y && x < s.x + s.w && y < s.y + s.h && (!s.m || s.m[(y - s.y) * s.w + x - s.x]));
  const x0 = Math.max(0, Math.floor(Math.min(...br.map(b => b[0])) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(...br.map(b => b[0])) + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!inSel(x, y)) continue; let best = 0, mx = 0, my = 0;
    for (const [bx, by, bdx, bdy] of br) { const d2 = ((x + .5 - bx) ** 2 + (y + .5 - by) ** 2) / (R * R); if (d2 >= 1) continue; const w = (1 - d2) * (1 - d2) * K; if (w > best) { best = w; mx = bdx; my = bdy; } }
    if (!best) continue; const sx = Math.floor(x + .5 - mx * best), sy = Math.floor(y + .5 - my * best); if (sx === x && sy === y) continue;
    const k = (y * W + x) * 4; if (sx < 0 || sy < 0 || sx >= W || sy >= H) { DE.px[k] = DE.px[k + 1] = DE.px[k + 2] = DE.px[k + 3] = 0; continue; }
    const a = (sy * W + sx) * 4; DE.px[k] = src[a]; DE.px[k + 1] = src[a + 1]; DE.px[k + 2] = src[a + 2]; DE.px[k + 3] = src[a + 3]; }
}
/* ---------- 명암 다듬기 ---------- */
const deLum = (p, k) => (p[k] * .3 + p[k + 1] * .59 + p[k + 2] * .11) / 255;
function deHS(p, k) { const r = p[k] / 255, g = p[k + 1] / 255, b = p[k + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s]; }
const deSelM = () => { const s = DE.sel; if (!s) return null; const m = new Uint8Array(DE.W * DE.H); for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (!s.m || s.m[(y - s.y) * s.w + x - s.x]) m[y * DE.W + x] = 1; return m; };
/* 면 안쪽의 짧은 어두운 선: 양옆이 비슷한 색의 면이고, 이어진 선 덩어리가 짧고, 바깥 윤곽(빈칸)에 닿지 않는 것 → 둘레 면 중 어두운 쪽 색으로 */
function deInnerLinesPx(px, maxN, sm) {
  const { W, H } = DE, N = W * H, L = new Float32Array(N), op = new Uint8Array(N); for (let i = 0; i < N; i++) { if (px[i * 4 + 3] > 100) { op[i] = 1; L[i] = deLum(px, i * 4); } }
  const nb = (i, dx, dy) => { const x = i % W + dx, y = ((i / W) | 0) + dy; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
  const dark = new Uint8Array(N);
  for (let i = 0; i < N; i++) { if (!op[i] || (sm && !sm[i])) continue; let best = 0;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (let r = 1; r <= 2; r++) { const a = nb(i, -dx * r, -dy * r), b = nb(i, dx * r, dy * r); if (a < 0 || b < 0 || !op[a] || !op[b]) continue;
      const la = L[a], lb = L[b]; if (Math.min(la, lb) - L[i] < .16) continue; if (Math.abs(la - lb) > .28) continue;
      const [ha, sa] = deHS(px, a * 4), [hb, sb] = deHS(px, b * 4); let dh = Math.abs(ha - hb); if (dh > .5) dh = 1 - dh; if (sa > .15 && sb > .15 && dh > .1) continue; best = 1; break; }
    if (best) dark[i] = 1; }
  // 덩어리: 짧고 빈칸에 닿지 않는 것만
  const seen = new Uint8Array(N), kill = []; for (let i = 0; i < N; i++) { if (!dark[i] || seen[i]) continue; const comp = [], st = [i]; seen[i] = 1; let edge = false;
    while (st.length) { const c = st.pop(); comp.push(c); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = nb(c, dx, dy); if (n < 0) { edge = true; continue; } if (!op[n]) edge = true; if (dark[n] && !seen[n]) { seen[n] = 1; st.push(n); } } }
    if (!edge && comp.length <= maxN) kill.push(...comp); }
  if (!kill.length) return 0; const K = new Uint8Array(N); kill.forEach(i => K[i] = 1); const src = px.slice();
  for (let pass = 0; pass < 4; pass++) { let left = 0; for (const i of kill) { if (!K[i]) continue; let bc = -1, bl = 9; for (let r = 1; r <= 3 && bc < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const n = nb(i, dx, dy); if (n < 0 || K[n] || !op[n]) continue; const l = deLum(src, n * 4); if (l < bl) { bl = l; bc = n; } }
      if (bc < 0) { left++; continue; } const k = i * 4, b = bc * 4; px[k] = src[b]; px[k + 1] = src[b + 1]; px[k + 2] = src[b + 2]; px[k + 3] = 255; src[k] = src[b]; src[k + 1] = src[b + 1]; src[k + 2] = src[b + 2]; K[i] = 0; } if (!left) break; }
  return kill.length;
}
function deInnerLines(maxN) { const tg = deTargets(false, DE.scopeF); if (!tg.length) return toast('🔒 잠긴 레이어'); dePush(tg); const sm = deSelM(); let n = 0;
  tg.forEach(({ li, fi }) => { n += deInnerLinesPx(DE.layers[li].frames[fi], maxN, sm); }); deDraw(); deCols(); toast(n ? `안쪽 선 ${n}점 지움` : '지울 안쪽 선 없음'); }
/* 명암 부드럽게: 비슷한 색끼리 맞닿은 경계를 2줄 디더로 섞음 (어두운 선 · 빈칸 · 다른 색 계열은 그대로) */
function deShadeSoftPx(px, sm) {
  const { W, H } = DE, N = W * H, src = px.slice(), col = new Int32Array(N).fill(-1), L = new Float32Array(N), Hh = new Float32Array(N), S = new Float32Array(N);
  for (let i = 0; i < N; i++) { const k = i * 4; if (src[k + 3] < 200) continue; col[i] = (src[k] << 16) | (src[k + 1] << 8) | src[k + 2]; L[i] = deLum(src, k); const [h, s] = deHS(src, k); Hh[i] = h; S[i] = s; }
  const ok = (i, j) => { if (col[j] < 0 || col[j] === col[i]) return false; const dl = Math.abs(L[i] - L[j]); if (dl < .015 || dl > .3 || L[i] < .22 || L[j] < .22) return false; if (S[i] > .12 && S[j] > .12) { let dh = Math.abs(Hh[i] - Hh[j]); if (dh > .5) dh = 1 - dh; if (dh > .08) return false; } return true; };
  const run = (i, st, n, c) => { for (let k = 1; k <= n; k++) { const j = i + st * k; if (j < 0 || j >= N || col[j] !== c) return false; } return true; };
  const set = (i, c) => { if (sm && !sm[i]) return; const k = i * 4; px[k] = c >> 16 & 255; px[k + 1] = c >> 8 & 255; px[k + 2] = c & 255; }; let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (col[i] < 0) continue;
    for (const [st, ox, oy] of [[-W, 0, -1], [W, 0, 1], [-1, -1, 0], [1, 1, 0]]) { const j = i + st; if ((ox && (x + ox < 0 || x + ox >= W)) || (oy && (y + oy < 0 || y + oy >= H))) continue;
      if (!ok(i, j) || L[j] < L[i] || !run(i, -st, 2, col[i]) || !run(j, st, 2, col[j])) continue;   // 어두운 쪽(i)에 밝은 쪽(j) 색을 성기게
      if (((x + y) & 1) === 0) { set(i, col[j]); n++; } const i2 = i - st; if (((x + 2 * y) & 3) === 0 && i2 >= 0 && i2 < N) set(i2, col[j]); } }
  return n;
}
function deShadeSoft() { const tg = deTargets(false, DE.scopeF); if (!tg.length) return toast('🔒 잠긴 레이어'); dePush(tg); const sm = deSelM(); let n = 0;
  tg.forEach(({ li, fi }) => { n += deShadeSoftPx(DE.layers[li].frames[fi], sm); }); deDraw(); deCols(); toast(n ? '명암 부드럽게 완료' : '섞을 경계 없음'); }
function deFlood(x, y, rgb) { const m = deRegion(x, y), ss = DE.size; DE.size = 1; for (let i = 0; i < m.length; i++) if (m[i]) deSet(DE.px, i % DE.W, Math.floor(i / DE.W), rgb, false); DE.size = ss; }
function deGradient(a, b) {
  const { W } = DE; let m;
  if (DE.sel) { m = new Uint8Array(DE.W * DE.H); const s = DE.sel; for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (!s.m || s.m[(y - s.y) * s.w + x - s.x]) m[y * W + x] = 1; } else m = deRegion(a.x, a.y);
  const c1 = deHex(DE.col), c2 = DE.col2 ? deHex(DE.col2) : null, dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
  dePush(); for (let i = 0; i < m.length; i++) { if (!m[i]) continue; const x = i % W, y = Math.floor(i / W), t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len)), th = (DE_BAYER[y % 4][x % 4] + .5) / 16, k = i * 4, c = t > th ? c2 : c1;
    if (deL().alock) { if (!DE.px[k + 3] || !c) continue; DE.px[k] = c[0]; DE.px[k + 1] = c[1]; DE.px[k + 2] = c[2]; continue; }
    if (c) { DE.px[k] = c[0]; DE.px[k + 1] = c[1]; DE.px[k + 2] = c[2]; DE.px[k + 3] = 255; } else DE.px[k] = DE.px[k + 1] = DE.px[k + 2] = DE.px[k + 3] = 0; }
  deDraw(); deCols();
}
/* 범위: 지금 레이어·장면, 또는 모든 레이어/장면 (잠긴 레이어 빼고) */
/* 배경 지우기: 지금 레이어 · 모든 장면. 시작점에서 비슷한 색으로 이어진 곳을 투명하게 (투명한 칸은 지나갈 수 있음) */
function deBgTolD() { const t = DE.bgTol == null ? 20 : DE.bgTol; return t * t * 3 * 2.2; }   // 채널 차이 제곱합 기준
function deBgFlood(px, seeds, ref) { const { W, H } = DE, D = deBgTolD(), seen = new Uint8Array(W * H), st = []; let n = 0;
  const ok = (i, r) => { const k = i * 4; if (!px[k + 3]) return true; const a = px[k] - r[0], b = px[k + 1] - r[1], c = px[k + 2] - r[2]; return a * a + b * b + c * c <= D; };
  seeds.forEach(i => { if (!seen[i] && ok(i, ref(i))) { seen[i] = 1; st.push([i, ref(i)]); } });
  while (st.length) { const [i, r] = st.pop(), k = i * 4; if (px[k + 3]) { px[k] = px[k + 1] = px[k + 2] = px[k + 3] = 0; n++; }
    const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!seen[j] && ok(j, r)) { seen[j] = 1; st.push([j, r]); } } }
  return n; }
function deBgRun(fn) { if (!deEditable()) return; const tg = deTargets(false, true); if (!tg.length) return toast('🔒 잠긴 레이어'); dePush(tg); let n = 0;
  deL().frames.forEach(px => { n += fn(px); }); DE.dirty = true; deSync(); deDraw(); toast(n ? `배경 ${n}칸을 투명하게 했어요` : '지울 배경을 못 찾았어요. 비슷한 색을 올려 보세요'); }
function deBgAuto() { const { W, H } = DE; deBgRun(px => {
  const border = []; for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x); for (let y = 1; y < H - 1; y++) border.push(y * W, y * W + W - 1);
  const op = border.filter(i => px[i * 4 + 3]); if (!op.length) return 0;
  // 가장자리에서 가장 많은 색을 배경색으로 보고, 그 색과 비슷한 가장자리 칸에서만 시작 (물건이 가장자리에 닿아 있어도 덜 지워지게)
  const cnt = new Map(); op.forEach(i => { const k = i * 4, q = (px[k] >> 4) << 8 | (px[k + 1] >> 4) << 4 | px[k + 2] >> 4; cnt.set(q, (cnt.get(q) || 0) + 1); });
  const top = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0], bg = [((top >> 8) & 15) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8], D = Math.max(deBgTolD(), 3 * 24 * 24);
  const seeds = op.filter(i => { const k = i * 4, a = px[k] - bg[0], b = px[k + 1] - bg[1], c = px[k + 2] - bg[2]; return a * a + b * b + c * c <= D; });
  return deBgFlood(px, seeds, () => bg); }); }
function deBgPickMode() { DE.bgPrev = DE.tool === 'bgx' ? DE.bgPrev : DE.tool; DE.tool = 'bgx'; deSheet(''); toast('지울 배경을 한 번 눌러 주세요'); }
function deBgAt(x, y) { const i = y * DE.W + x; deBgRun(px => { const k = i * 4; if (!px[k + 3]) return 0; const r = [px[k], px[k + 1], px[k + 2]]; return deBgFlood(px, [i], () => r); }); }
function deTargets(allL, allF) { const out = []; DE.layers.forEach((L, li) => { if (!allL && li !== DE.li) return; if (L.lock) return; L.frames.forEach((_, fi) => { if (!allF && fi !== DE.fi) return; out.push({ li, fi }); }); }); return out; }
function deSwap(x, y) {
  const k = (y * DE.W + x) * 4, p = DE.scopeL ? deComp(DE.fi) : DE.px; if (!p[k + 3]) return toast('빈 칸'); const from = [p[k], p[k + 1], p[k + 2]], to = deCur();
  const tg = deTargets(DE.scopeL, DE.scopeF); if (!tg.length) return toast('🔒 잠긴 레이어'); dePush(tg); let n = 0;
  tg.forEach(({ li, fi }) => { const a = DE.layers[li].frames[fi]; for (let i = 0; i < a.length; i += 4) if (a[i + 3] && a[i] === from[0] && a[i + 1] === from[1] && a[i + 2] === from[2]) { if (to) { a[i] = to[0]; a[i + 1] = to[1]; a[i + 2] = to[2]; } else a[i] = a[i + 1] = a[i + 2] = a[i + 3] = 0; n++; } });
  deDraw(); deCols(); toast(n ? (to ? `${n}도트를 바꿨어요` : `${n}도트를 지웠어요`) : '바꿀 도트가 없어요');
}
/* 토큰 자동 명암: 칠한 색마다 room.js ramp()의 단계로 빛 쪽은 밝게(l), 반대쪽 가장자리는 어둡게(d · f) — u = 띠 굵기 */
function deAutoShadePx(px, u, dir, onlyShade, sm) {
  const { W, H } = DE, src = px.slice(), op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] > 100;
  const L = dir === 't' ? [[0, -1]] : dir === 'tr' ? [[0, -1], [1, 0]] : [[0, -1], [-1, 0]], S = L.map(([a, b]) => [-a, -b]); let n = 0;
  const rp = typeof ramp === 'function' ? ramp : h => ({ l: h, d: h, f: h });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, k = i * 4; if (src[k + 3] <= 100 || (sm && !sm[i])) continue;
    const R = rp(deToHex(src[k], src[k + 1], src[k + 2]));
    const dark1 = S.some(([a, b]) => !op(x + a * u, y + b * u)), dark2 = !dark1 && S.some(([a, b]) => !op(x + a * u * 2, y + b * u * 2)), lit = !dark1 && !dark2 && L.some(([a, b]) => !op(x + a * u, y + b * u));
    const c = dark1 ? R.d : dark2 ? R.f : lit && !onlyShade ? R.l : null; if (!c) continue; const v = deHex(c); px[k] = v[0]; px[k + 1] = v[1]; px[k + 2] = v[2]; n++; }
  return n;
}
function deAutoShade(onlyShade) { const tg = deTargets(false, DE.scopeF); if (!tg.length) return toast('🔒 잠긴 레이어'); dePush(tg); const sm = deSelM(); let n = 0;
  tg.forEach(({ li, fi }) => { n += deAutoShadePx(DE.layers[li].frames[fi], DE.tokU || 4, DE.tokDir || 'tl', onlyShade, sm); }); deSync(); deDraw(); deCols(); toast(n ? '명암을 넣었어요 · 마음에 안 들면 ↶' : '칠한 그림이 없어요'); }
async function deTokDraft() { const T = DE.o.token; if (!T || !T.draft) return; if (DE.layers.length >= DE_MAXL) return toast(`레이어는 ${DE_MAXL}장까지`);
  toast('초안 만드는 중'); try { const url = await T.draft(); if (!url) return toast('앞모습 그림이 없어요'); deSheet(''); await deLayerFromUrl(url, 1, '📐 앞모습 초안'); } catch (e) { toast('실패: ' + e.message); } }
function deOutline(diag) {
  if (!deEditable()) return; const tg = deTargets(false, DE.scopeF), c = deHex(DE.col), { W, H } = DE; dePush(tg);
  const nb = diag ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  tg.forEach(({ li, fi }) => { const a = DE.layers[li].frames[fi], src = a.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (src[k + 3]) continue;
    if (nb.some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && src[(Y * W + X) * 4 + 3]; })) { a[k] = c[0]; a[k + 1] = c[1]; a[k + 2] = c[2]; a[k + 3] = 255; } } });
  deSync(); deSheet(''); deDraw(); deCols(); toast('외곽선을 그림');
}
function deShadow(kind) {
  if (DE.layers.length >= DE_MAXL) return toast(`레이어는 ${DE_MAXL}장까지`); const { W, H } = DE, n = deN(), L = deNewLayer(kind === 'floor' ? '바닥 그림자' : '그림자', n); L.op = kind === 'floor' ? .35 : .3;
  for (let f = 0; f < n; f++) { const comp = deComp(f), a = L.frames[f];
    if (kind === 'floor') { let x0 = W, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (comp[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } if (x1 < 0) continue;
      const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 3, ry = Math.max(3, Math.round((DE.o.foot || 24) / 5)), cy = Math.min(H - 1 - ry, y1 - Math.round(ry / 2));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) a[(y * W + x) * 4 + 3] = 255; }
    else { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x - 2, Y = y - 2; if (X >= 0 && Y >= 0 && comp[(Y * W + X) * 4 + 3]) a[(y * W + x) * 4 + 3] = 255; } }
    for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { a[i] = 20; a[i + 1] = 12; a[i + 2] = 8; } }
  DE.layers.unshift(L); DE.li++; deStruct(); deSync(); deSheet(''); deUI(); deDraw(); toast('맨 아래에 그림자 레이어를 만듦');
}

/* ---------- 되돌리기 (여러 레이어·장면 한꺼번에) ---------- */
function dePush(tg) { tg = tg || [{ li: DE.li, fi: DE.fi }]; DE.undo.push(tg.map(t => ({ li: t.li, fi: t.fi, px: DE.layers[t.li].frames[t.fi].slice() }))); if (DE.undo.length > 50) DE.undo.shift(); DE.redo = []; DE.dirty = true; DE.editAt = Date.now(); }
function deUndoStep(from, to) { if (!DE || !from.length) return; deStop(); const e = from.pop(); to.push(e.map(t => ({ li: t.li, fi: t.fi, px: DE.layers[t.li] ? DE.layers[t.li].frames[t.fi].slice() : null })));
  e.forEach(t => { if (DE.layers[t.li] && t.px) DE.layers[t.li].frames[t.fi] = t.px; }); const f = e[0]; if (DE.layers[f.li]) { DE.li = f.li; DE.fi = f.fi; } deSync(); DE.editAt = Date.now(); deUI(); deDraw(); if (DE.sheet === 'lay') deSheetBody(); }
function deUndo() { DE && deUndoStep(DE.undo, DE.redo); }
function deRedo() { DE && deUndoStep(DE.redo, DE.undo); }
function dePickAt(x, y) {
  const k = (y * DE.W + x) * 4, p = deComp(DE.fi);
  if (DE.pickUnder) { const u = dePickUnder(x, y); if (u) return u; }   // 밑그림 먼저: 그림이 덮고 있어도 밑그림 색
  if (p[k + 3]) return deToHex(p[k], p[k + 1], p[k + 2]);
  return dePickUnder(x, y);
}
function dePickUnder(x, y) {   // 밑그림 · 비친 모습 · 몸에서 색 뽑기 (보이게 켠 것만)
  const G = DE.guide; if (G && G.on && x < G.w && y < G.h) { const j = (y * G.w + x) * 4; if (G.orig[j + 3] > 100) return deToHex(G.orig[j], G.orig[j + 1], G.orig[j + 2]); }   // 비친 앞모습 색
  const R = DE.ref; if (R && R.on && !R.data && R.img) { try { const c = document.createElement('canvas'); c.width = R.img.width; c.height = R.img.height; const g = c.getContext('2d'); g.drawImage(R.img, 0, 0); R.data = g.getImageData(0, 0, c.width, c.height).data; } catch (e) {} }
  if (R && R.on && R.data) { const rx = Math.floor((x + .5 - R.x) / R.s), ry = Math.floor((y + .5 - R.y) / R.s); if (rx >= 0 && ry >= 0 && rx < R.img.width && ry < R.img.height) { const j = (ry * R.img.width + rx) * 4, d = R.data; if (d[j + 3] > 20) return deToHex(d[j], d[j + 1], d[j + 2]); } }
  const Bs = DE.base; if (Bs && Bs.on && Bs.img) { if (!Bs.data) try { const c = document.createElement('canvas'); c.width = Bs.img.width; c.height = Bs.img.height; const g = c.getContext('2d'); g.drawImage(Bs.img, 0, 0); Bs.data = g.getImageData(0, 0, c.width, c.height).data; } catch (e) {}
    if (Bs.data && x < Bs.img.width && y < Bs.img.height) { const j = (y * Bs.img.width + x) * 4; if (Bs.data[j + 3] > 20) return deToHex(Bs.data[j], Bs.data[j + 1], Bs.data[j + 2]); } }
  return null;
}

/* ---------- 선택 · 붙여넣기 · 변형 ---------- */
function deCut(s) { const { W, px } = DE, d = new Uint8ClampedArray(s.w * s.h * 4); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { if (s.m && !s.m[y * s.w + x]) continue; const a = ((s.y + y) * W + s.x + x) * 4, b = (y * s.w + x) * 4; for (let k = 0; k < 4; k++) d[b + k] = px[a + k]; } return { w: s.w, h: s.h, d }; }
function deCopy(cut) { if (!DE.sel) return; if (cut && !deEditable()) return; DECLIP = deCut(DE.sel); if (cut) { dePush(); deClearRect(DE.sel); } toast(cut ? '잘라냄' : '복사 완료'); deUI(); deDraw(); }
function deLift() { if (!DE.sel || !deEditable()) return; const c = deCut(DE.sel); dePush(); deClearRect(DE.sel); DE.float = { w: c.w, h: c.h, d: c.d, x: DE.sel.x, y: DE.sel.y }; DE.sel = null; deUI(); deDraw(); }
function deClearRect(s) { for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) { if (s.m && !s.m[(y - s.y) * s.w + x - s.x]) continue; const k = (y * DE.W + x) * 4; DE.px[k] = DE.px[k + 1] = DE.px[k + 2] = DE.px[k + 3] = 0; } }
function deClearSel() { if (!DE.sel || !deEditable()) return; dePush(); deClearRect(DE.sel); deDraw(); }
function dePaste() { if (!DECLIP) return; const s = DE.sel; DE.float = { w: DECLIP.w, h: DECLIP.h, d: DECLIP.d.slice(), x: s ? s.x : Math.max(0, Math.round((DE.W - DECLIP.w) / 2)), y: s ? s.y : Math.max(0, DE.H - DECLIP.h) }; DE.tool = 'sel'; DE.sel = null; deUI(); deDraw(); }
function deXfSrc(f) { if (!f.src) f.src = { w: f.w, h: f.h, d: f.d.slice() }; return f.src; }
function deXfApply(f, x, y, w, h) { const S = deXfSrc(f); w = Math.max(1, Math.min(512, Math.round(w))); h = Math.max(1, Math.min(512, Math.round(h))); const d = new Uint8ClampedArray(w * h * 4);
  for (let yy = 0; yy < h; yy++) { const sy = Math.min(S.h - 1, Math.floor((yy + .5) * S.h / h)); for (let xx = 0; xx < w; xx++) { const sx = Math.min(S.w - 1, Math.floor((xx + .5) * S.w / w)), a = (sy * S.w + sx) * 4, b = (yy * w + xx) * 4; for (let k = 0; k < 4; k++) d[b + k] = S.d[a + k]; } }
  Object.assign(f, { w, h, d, x: Math.round(x), y: Math.round(y) }); }
function deXfSet(w, h) { if (DE.float) { DE.float.q = null; DE.float.rq = null; DE.float.rot = 0; }  const f = DE.float; if (!f) return; const S = deXfSrc(f); if (DE.xfLock) { if (w) h = w * S.h / S.w; else if (h) w = h * S.w / S.h; } deXfApply(f, f.x, f.y, w || f.w, h || f.h); deUI(); deDraw(); }
function deXfReset() { const f = DE.float; if (!f || !f.src) return; const cx = f.x + f.w / 2, cy = f.y + f.h / 2; f.q = null; f.rq = null; f.rot = 0; DE.xfFree = false; deXfApply(f, cx - f.src.w / 2, cy - f.src.h / 2, f.src.w, f.src.h); deUI(); deDraw(); }
/* 자유 변형: 네 꼭짓점(왼위 · 오른위 · 오른아래 · 왼아래)으로 원근 변형 */
function deRectQ(f) { return [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h]]; }
function deHomog(q) { const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let a, b, c = x0, d, e, f = y0, g = 0, h = 0;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = x1 - x0; b = x3 - x0; d = y1 - y0; e = y3 - y0; }
  else { const den = dx1 * dy2 - dx2 * dy1 || 1e-9; g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; }
  // 역행렬
  const A = e - f * h, B = c * h - b, C = b * f - c * e, D = f * g - d, E = a - c * g, F = c * d - a * f, G = d * h - e * g, Hh = b * g - a * h, I = a * e - b * d;
  return (X, Y) => { const w = G * X + Hh * Y + I; return [(A * X + B * Y + C) / w, (D * X + E * Y + F) / w, w]; }; }
function deXfQuad(f) { const S = deXfSrc(f), q = f.q, inv = deHomog(q), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs)), y0 = Math.floor(Math.min(...ys)), w = Math.max(1, Math.min(1024, Math.ceil(Math.max(...xs)) - x0)), h = Math.max(1, Math.min(1024, Math.ceil(Math.max(...ys)) - y0)), d = new Uint8ClampedArray(w * h * 4);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const [u, v, ww] = inv(x0 + xx + .5, y0 + yy + .5); if (!(ww > 0 || ww < 0)) continue; const sx = Math.floor(u * S.w), sy = Math.floor(v * S.h); if (sx < 0 || sy < 0 || sx >= S.w || sy >= S.h || u < 0 || v < 0 || u >= 1 || v >= 1) continue;
    const a = (sy * S.w + sx) * 4, b = (yy * w + xx) * 4; d[b] = S.d[a]; d[b + 1] = S.d[a + 1]; d[b + 2] = S.d[a + 2]; d[b + 3] = S.d[a + 3]; }
  Object.assign(f, { x: x0, y: y0, w, h, d }); }
function deXfRot(deg) { const f = DE.float; if (!f) return; deXfSrc(f); if (!f.rq) f.rq = { q: (f.q || deRectQ(f)).map(p => p.slice()) };
  const q = f.rq.q, cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, r = deg * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
  f.rot = deg; f.q = q.map(([x, y]) => [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co]); deXfQuad(f); deDraw(); }
function deXfFreeTog() { const f = DE.float; if (!f) return; DE.xfFree = !DE.xfFree; if (DE.xfFree && !f.q) { deXfSrc(f); f.q = deRectQ(f); } deUI(); deDraw(); }
function deFltMove(dx, dy) { const f = DE.float; if (!f) return; f.x += dx; f.y += dy; if (f.q) f.q = f.q.map(([x, y]) => [x + dx, y + dy]); if (f.rq) f.rq.q = f.rq.q.map(([x, y]) => [x + dx, y + dy]); }
/* 올가미 · 같은 색 선택 → 선택 범위 + 모양(m) */
function deSelFromMask(M) { const { W, H } = DE; let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let i = 0; i < M.length; i++) if (M[i]) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1, m = new Uint8Array(w * h); let full = true; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = M[(y0 + y) * W + x0 + x]; m[y * w + x] = v; if (!v) full = false; }
  return full ? { x: x0, y: y0, w, h } : { x: x0, y: y0, w, h, m }; }
function deLassoMask(pts) { const { W, H } = DE, M = new Uint8Array(W * H); if (pts.length < 3) return M; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const X0 = Math.max(0, Math.floor(Math.min(...xs))), X1 = Math.min(W - 1, Math.ceil(Math.max(...xs))), Y0 = Math.max(0, Math.floor(Math.min(...ys))), Y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  for (let y = Y0; y <= Y1; y++) { const cy = y + .5, xsx = []; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > cy) !== (yj > cy)) xsx.push(xi + (cy - yi) * (xj - xi) / (yj - yi)); }
    xsx.sort((a, b) => a - b); for (let k = 0; k + 1 < xsx.length; k += 2) for (let x = Math.max(X0, Math.ceil(xsx[k] - .5)); x <= Math.min(X1, Math.floor(xsx[k + 1] - .5)); x++) M[y * W + x] = 1; }
  return M; }
function deWandMask(x, y) { const { W, H, px } = DE, k0 = (y * W + x) * 4, M = new Uint8Array(W * H), tol = (DE.wandTol || 0) * 4.42;
  const same = k => px[k0 + 3] === 0 ? px[k + 3] === 0 : px[k + 3] > 0 && (tol ? Math.hypot(px[k] - px[k0], px[k + 1] - px[k0 + 1], px[k + 2] - px[k0 + 2]) <= tol : px[k] === px[k0] && px[k + 1] === px[k0 + 1] && px[k + 2] === px[k0 + 2]);
  if (DE.wandAll) { for (let i = 0; i < W * H; i++) M[i] = same(i * 4) ? 1 : 0; return M; }
  const st = [y * W + x]; while (st.length) { const i = st.pop(); if (M[i] || !same(i * 4)) continue; M[i] = 1; const cx = i % W, cy = (i / W) | 0; if (cx > 0) st.push(i - 1); if (cx < W - 1) st.push(i + 1); if (cy > 0) st.push(i - W); if (cy < H - 1) st.push(i + W); } return M; }
/* 고른 곳 색 바꾸기: 밝고 어두운 차이는 그대로, 색조 · 채도는 주색으로 */
function deRecolorSel() { const s = DE.sel; if (!s || !deEditable()) return; const sm = deSelM(), px = DE.px, N = DE.W * DE.H; let sl = 0, ss = 0, n = 0;
  for (let i = 0; i < N; i++) { if (!sm[i] || !px[i * 4 + 3]) continue; const [, sa, l] = deHsl(deToHex(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])); sl += l; ss += sa; n++; } if (!n) return toast('고른 곳이 비어 있어요');
  const [ch, cs, cl] = deHsl(DE.col), al = sl / n, as = ss / n || 1; dePush();
  for (let i = 0; i < N; i++) { if (!sm[i] || !px[i * 4 + 3]) continue; const [, sa, l] = deHsl(deToHex(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])), nl = Math.max(0, Math.min(100, l + (cl - al))), ns = Math.max(0, Math.min(100, cs * (as > 3 ? sa / as : 1))), c = deHex(deHslHex(ch, ns, nl)); px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; }
  deDraw(); deCols(); toast('색을 바꿨어요'); }
const deXfHandles = f => f.q ? f.q.map(([x, y], qi) => ({ qi, x, y })) : [[0, 0], [.5, 0], [1, 0], [0, .5], [1, .5], [0, 1], [.5, 1], [1, 1]].map(([u, v]) => ({ u, v, x: f.x + f.w * u, y: f.y + f.h * v }));
function deFloatX(m) {
  const f = DE.float; if (!f) return; let w = f.w, h = f.h, d;
  const get = (x, y) => (y * f.w + x) * 4;
  if (m === 'h' || m === 'v') { d = new Uint8ClampedArray(f.d.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = get(x, y), b = m === 'h' ? get(w - 1 - x, y) : get(x, h - 1 - y); for (let k = 0; k < 4; k++) d[b + k] = f.d[a + k]; } }
  else if (m === 'r') { w = f.h; h = f.w; d = new Uint8ClampedArray(f.d.length); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const a = get(x, y), b = (x * w + (f.h - 1 - y)) * 4; for (let k = 0; k < 4; k++) d[b + k] = f.d[a + k]; } }
  else if (m === '2') { if (f.w * 2 > 512 || f.h * 2 > 512) return toast('너무 커요'); w = f.w * 2; h = f.h * 2; d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = get(x >> 1, y >> 1), b = (y * w + x) * 4; for (let k = 0; k < 4; k++) d[b + k] = f.d[a + k]; } }
  else if (m === 'h2') { if (f.w < 2 || f.h < 2) return; w = f.w >> 1; h = f.h >> 1; d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = get(x * 2, y * 2), b = (y * w + x) * 4; for (let k = 0; k < 4; k++) d[b + k] = f.d[a + k]; } }
  const cx = f.x + f.w / 2, cy = f.y + f.h / 2; Object.assign(f, { w, h, d, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2) }); f.src = null; f.q = null; f.rq = null; f.rot = 0; DE.xfFree = false; deUI(); deDraw();
}
function deCommitFloat() { const f = DE.float; if (!f) return; if (deL().lock) { toast('🔒 잠긴 레이어라 붙일 수 없어요'); return; } dePush(); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const X = f.x + x, Y = f.y + y; if (X < 0 || Y < 0 || X >= DE.W || Y >= DE.H) continue; const a = (y * f.w + x) * 4; if (!f.d[a + 3]) continue; const b = (Y * DE.W + X) * 4; for (let k = 0; k < 3; k++) DE.px[b + k] = f.d[a + k]; DE.px[b + 3] = 255; }
  DE.float = null; DE.xf = false; DE.xfFree = false; deUI(); deDraw(); deCols(); }
function deFlipAll() { const tg = deTargets(true, false); if (!tg.length) return; dePush(tg); const { W, H } = DE; tg.forEach(({ li, fi }) => { const a = DE.layers[li].frames[fi], d = a.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, t = (y * W + W - 1 - x) * 4; for (let k = 0; k < 4; k++) a[t + k] = d[s + k]; } }); deDraw(); }
function deClearAll() { if (!deEditable()) return; if (!confirm(`「${deL().name}」 레이어의 이 장면을 전부 지울까요? (되돌리기 가능)`)) return; dePush(); DE.px.fill(0); deDraw(); deCols(); }
function deImport() {
  const k = $('#deImpK').value, dir = +$('#deImpD').value, f = FURN[k]; if (!f) return; const dm = dimsOf(k, dir), w = dm.w * 64, h = Math.round(dm.h * 2);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; snapCtx(g, 2);
  const go = () => { g.clearRect(0, 0, w, h); drawSprite(g, k, 0, 0, 0, null, null, dir); const d = g.getImageData(0, 0, w, h).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 128) d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; else d[i + 3] = 255;
    DE.float = { w, h, d, x: Math.round((DE.W - w) / 2), y: DE.H - h }; DE.tool = 'sel'; deSheet(''); deUI(); deDraw(); };
  go(); if (f.custom) setTimeout(go, 400);
}

/* ---------- 내 팔레트 (내 기록에 저장 · 다른 기기·다른 가구에서도) ---------- */
function dePals() { try { if (typeof P !== 'undefined' && P && P.pals) return P.pals; return JSON.parse(localStorage.getItem('peccata_pals') || '[]'); } catch (e) { return []; } }
function dePalsSave(l) { l = l.slice(0, 12); if (typeof P !== 'undefined' && P && typeof saveP === 'function') { P.pals = l; saveP(); } else try { localStorage.setItem('peccata_pals', JSON.stringify(l)); } catch (e) {} }
function dePalNew() { const cols = deUsed().slice(0, 32); if (!cols.length) return toast('아직 쓴 색이 없어요'); const l = dePals().slice(); if (l.length >= 12) return toast('팔레트는 12개까지'); const nm = prompt('팔레트 이름', '팔레트 ' + (l.length + 1)); if (!nm) return; l.push({ name: nm.trim().slice(0, 16), cols }); dePalsSave(l); DE.pal = l.length - 1; deSheetBody(); deCols(); }
function dePalAdd(i) { const l = dePals().slice(), p = l[i]; if (!p) return; if (p.cols.includes(DE.col)) return toast('이미 있는 색'); if (p.cols.length >= 32) return toast('32색까지'); l[i] = { name: p.name, cols: [...p.cols, DE.col] }; dePalsSave(l); deSheetBody(); deCols(); }
function dePalDel(i) { const l = dePals().slice(); if (!confirm(`「${l[i].name}」 팔레트를 지울까요?`)) return; l.splice(i, 1); dePalsSave(l); DE.pal = -1; deSheetBody(); deCols(); }

/* ---------- 밑그림 ---------- */
/* 올린 밑그림은 이 기기에 층·방향(편집기 key)마다 기억: 그림 + 자리·크기·투명도 (최대 40개, 오래된 것부터 지움) */
const deRefKey = () => 'peccata_deref_' + (DE.o.key || (DE.o.title || 'x')) + '_' + DE.W + 'x' + DE.H;
function deRefShrink(im) { const M = 640, k = Math.min(1, M / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const g = c.getContext('2d'); g.imageSmoothingEnabled = k < 1; g.drawImage(im, 0, 0, c.width, c.height); let url = c.toDataURL('image/png'); if (url.length > 450000) url = c.toDataURL('image/jpeg', .85); return { img: c, url }; }
function deRefSave() { if (!DE || !DE.ref || !DE.ref.user || !DE.ref.url) return; const R = DE.ref, k = deRefKey();
  const put = () => localStorage.setItem(k, JSON.stringify({ url: R.url, a: R.a, x: R.x, y: R.y, s: R.s, on: R.on, crisp: !!R.crisp, at: Date.now() }));
  try { let ix = []; try { ix = JSON.parse(localStorage.getItem('peccata_deref_ix') || '[]'); } catch (e) {} ix = ix.filter(x => x !== k); ix.push(k);
    while (ix.length > 40) localStorage.removeItem(ix.shift());
    for (;;) { try { put(); break; } catch (e) { if (ix.length <= 1) throw e; localStorage.removeItem(ix.shift()); } }   // 공간이 모자라면 오래된 밑그림부터 지움
    localStorage.setItem('peccata_deref_ix', JSON.stringify(ix)); } catch (e) { toast('밑그림 기억 실패 (저장 공간 부족)'); } }
function deRefLoadSaved() { let v = null; try { v = JSON.parse(localStorage.getItem(deRefKey()) || 'null');
    if (!v && DE.W % 2 === 0 && DE.H % 2 === 0) { const ok = deRefKey().replace(new RegExp('_' + DE.W + 'x' + DE.H + '$'), '_' + DE.W / 2 + 'x' + DE.H / 2), o = JSON.parse(localStorage.getItem(ok) || 'null');   // 캔버스가 2배가 되기 전에 올린 밑그림
      if (o && o.url) v = Object.assign(o, { x: (o.x || 0) * 2, y: (o.y || 0) * 2, s: (o.s || 1) * 2 }); } } catch (e) {} if (!v || !v.url) return; DE.userRef = true; const o = DE.o, im = new Image();
  im.onload = () => { if (!DE || DE.o !== o) return; DE.ref = { img: im, url: v.url, user: true, data: null, a: v.a || .45, on: v.on !== false, x: v.x || 0, y: v.y || 0, s: v.s || 1, crisp: !!v.crisp }; deUI(); deDraw(); }; im.src = v.url; }
function deRefForget() { if (!DE) return; if (DE.ref && DE.ref.user) { try { localStorage.removeItem(deRefKey()); } catch (e) {} DE.userRef = false; toast('밑그림 지움 · 기억도 지웠어요'); } DE.ref = null; deUI(); deDraw(); }
function deRefPick() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); let data = null; try { data = g.getImageData(0, 0, im.width, im.height).data; } catch (e) {}
    const sm = deRefShrink(im); DE.userRef = true; DE.ref = { img: sm.img, url: sm.url, user: true, data: null, a: .45, on: true, x: 0, y: 0, s: 1 }; deRefFit(); deRefSave(); DE.tool = 'ref'; deUI(); toast('밑그림을 깖 · 이 층에 기억됐어요'); }; im.src = rd.result; }; rd.readAsDataURL(f); };
  inp.click();
}
function deRefFit() { const R = DE.ref; if (!R) return; R.s = Math.min(DE.W / R.img.width, DE.H / R.img.height); R.x = (DE.W - R.img.width * R.s) / 2; R.y = DE.H - R.img.height * R.s; deRefSave(); deUI(); deDraw(); }
function deRefScale(s) { const R = DE.ref; if (!R) return; const cx = R.x + R.img.width * R.s / 2, by = R.y + R.img.height * R.s; R.s = Math.max(.02, s); R.x = cx - R.img.width * R.s / 2; R.y = by - R.img.height * R.s; deDraw(); }
function deConvert() {
  const R = DE.ref; if (!R || !deEditable()) return; const n = +$('#deCn').value, bg = $('#deBg').checked, ol = $('#deOl').checked, { W, H } = DE;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(R.img, R.x, R.y, R.img.width * R.s, R.img.height * R.s); const d = g.getImageData(0, 0, W, H).data;
  if (bg) { const k0 = [d[0], d[1], d[2]], near = i => Math.abs(d[i] - k0[0]) + Math.abs(d[i + 1] - k0[1]) + Math.abs(d[i + 2] - k0[2]) < 60, seen = new Uint8Array(W * H), st = [];
    for (let x = 0; x < W; x++) st.push([x, 0], [x, H - 1]); for (let y = 0; y < H; y++) st.push([0, y], [W - 1, y]);
    while (st.length) { const [x, y] = st.pop(); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (seen[i]) continue; seen[i] = 1; const j = i * 4; if (d[j + 3] < 128 || near(j)) { d[j + 3] = 0; st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); } } }
  const pts = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128) pts.push(i);
  if (!pts.length) return toast('바꿀 그림이 없어요 (밑그림이 칸 밖에 있어요)');
  let cen = []; const step = Math.max(1, Math.floor(pts.length / n)); for (let k = 0; k < n; k++) { const i = pts[Math.min(pts.length - 1, k * step + (step >> 1))]; cen.push([d[i], d[i + 1], d[i + 2]]); }
  const lab = new Int16Array(pts.length);
  for (let it = 0; it < 8; it++) { const sum = cen.map(() => [0, 0, 0, 0]);
    pts.forEach((i, pi) => { let b = 0, bd = 1e9; for (let k = 0; k < cen.length; k++) { const e = (d[i] - cen[k][0]) ** 2 + (d[i + 1] - cen[k][1]) ** 2 + (d[i + 2] - cen[k][2]) ** 2; if (e < bd) { bd = e; b = k; } } lab[pi] = b; const s = sum[b]; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; s[3]++; });
    cen = cen.map((c, k) => sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : c); }
  dePush(); DE.px.fill(0); pts.forEach((i, pi) => { const c = cen[lab[pi]]; DE.px[i] = c[0]; DE.px[i + 1] = c[1]; DE.px[i + 2] = c[2]; DE.px[i + 3] = 255; });
  if (ol) { const src = DE.px.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (!src[k + 3]) continue; const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const X = x + a, Y = y + b; return X < 0 || Y < 0 || X >= W || Y >= H || !src[(Y * W + X) * 4 + 3]; });
    if (edge) { DE.px[k] = Math.round(src[k] * .35); DE.px[k + 1] = Math.round(src[k + 1] * .3); DE.px[k + 2] = Math.round(src[k + 2] * .3); } } }
  R.on = false; deSheet(''); deUI(); deDraw(); toast('도트로 바꿨어요! 마음에 안 들면 ↶');
}

/* ---------- 입력 ---------- */
function deAt(e) { const r = $('#deCv').getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top; return { sx, sy, x: Math.floor((sx - DE.ox) / DE.z), y: Math.floor((sy - DE.oy) / DE.z), fx: (sx - DE.ox) / DE.z, fy: (sy - DE.oy) / DE.z }; }
function deIn(p) { return p.x >= 0 && p.y >= 0 && p.x < DE.W && p.y < DE.H; }
const deClamp = p => ({ x: Math.max(0, Math.min(DE.W - 1, p.x)), y: Math.max(0, Math.min(DE.H - 1, p.y)) });
function deZoom(f, sx, sy) { const z = Math.max(.5, Math.min(48, DE.z * f)); DE.ox = sx - (sx - DE.ox) * z / DE.z; DE.oy = sy - (sy - DE.oy) * z / DE.z; DE.z = z; deDraw(); }
function deKey(e) {
  if (!DE || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? deRedo() : deUndo(); return; } if (c && k === 'y') { e.preventDefault(); deRedo(); return; }
  if (c && k === 'c') { deCopy(false); return; } if (c && k === 'x') { deCopy(true); return; } if (c && k === 'v') { dePaste(); return; }
  if (k === 'x' && !c) { [DE.col, DE.col2] = [DE.col2 || DE.col, DE.col]; deCols(); return; }
  const m = { b: 'pen', p: 'pen', e: 'erase', g: 'fill', i: 'pick', l: 'line', r: 'rect', o: 'oval', d: 'dith', m: 'sel', h: 'hand' }[k]; if (m && !c) deTool(m);
  if (e.key === 'Enter' && DE.float) deCommitFloat(); if (e.key === 'Escape') { DE.float = null; DE.sel = null; DE.xf = false; deUI(); deDraw(); }
  if (c && k === 's') { e.preventDefault(); deClose(true); return; }
  if (c && k === 'a') { e.preventDefault(); if (DE.float) deCommitFloat(); DE.tool = 'sel'; DE.sel = { x: 0, y: 0, w: DE.W, h: DE.H }; deUI(); deDraw(); return; }
  if (!c && k === 't') { if (!DE.float && DE.sel) { deLift(); DE.xf = true; } else if (DE.float) DE.xf = !DE.xf; deUI(); deDraw(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && (DE.sel || DE.float)) { e.preventDefault(); if (DE.float) { DE.float = null; DE.xf = false; deUI(); deDraw(); } else deClearSel(); return; }
  if (e.key === '[' || e.key === ']') { DE.size = Math.max(1, Math.min(9, (DE.size || 1) + (e.key === ']' ? 1 : -1))); deUI(); toast('굵기 ' + DE.size); return; }
  if (e.key === ' ' && !DE.spaceHand) { e.preventDefault(); DE.spaceHand = DE.tool; deTool('hand'); window.addEventListener('keyup', function up(ev) { if (ev.key !== ' ') return; window.removeEventListener('keyup', up); if (DE && DE.spaceHand) { const t = DE.spaceHand; DE.spaceHand = null; deTool(t); } }); return; }
  if (e.key.startsWith('Arrow')) { const n = e.shiftKey ? 4 : 1, dx = e.key === 'ArrowLeft' ? -n : e.key === 'ArrowRight' ? n : 0, dy = e.key === 'ArrowUp' ? -n : e.key === 'ArrowDown' ? n : 0; e.preventDefault();
    if (!DE.float && DE.sel) deLift(); if (DE.float) { deFltMove(dx, dy); deDraw(); } return; }   // 화살표: 선택한 그림 1칸씩 (Shift = 4칸)
  if (!c && /^[1-9]$/.test(e.key) && deN() >= +e.key) { deFrameGo(+e.key - 1); return; }
}
function deBind() {
  const cv = $('#deCv'); window.addEventListener('keydown', deKey);
  new ResizeObserver(() => DE && deDraw()).observe(cv);
  cv.addEventListener('wheel', e => { e.preventDefault(); const p = deAt(e); deZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.sx, p.sy); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (DE.play) deStop(); cv.setPointerCapture(e.pointerId); DE.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (DE.ptr.size === 2) { if (DE.drag && DE.drag.snap) { deSetPx(DE.drag.snap); DE.undo.pop(); } DE.preview = null; const [a, b] = [...DE.ptr.values()];
      DE.drag = { pinch: true, d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; deDraw(); return; }
    if (DE.ptr.size > 2) return;
    const p = deAt(e), t = (e.button === 1 || e.button === 2) ? 'hand' : DE.tool;
    if (t === 'hand') { DE.drag = { pan: true, sx: e.clientX, sy: e.clientY, ox: DE.ox, oy: DE.oy }; return; }
    if (t === 'ref') { if (!DE.ref) return toast('먼저 밑그림을 올려 주세요'); DE.drag = { ref: true, fx: p.fx, fy: p.fy, rx: DE.ref.x, ry: DE.ref.y }; return; }
    if (t === 'bgx') { if (!deIn(p)) return; DE.tool = DE.bgPrev || 'pen'; DE.bgPrev = null; deUI(); deBgAt(p.x, p.y); return; }
    if (t === 'pick') { if (!deIn(p)) return; const c = dePickAt(p.x, p.y); if (c) { DE.clear = false; DE.col = c; DE.recent = [c, ...DE.recent.filter(x => x !== c)].slice(0, 8); DE.tool = 'pen'; deUI(); toast('색을 선택했어요'); } return; }
    if (t === 'sel' && DE.float && DE.xf) { const f = DE.float, r = 12 / DE.z, hd = deXfHandles(f).find(h => Math.abs(p.fx - h.x) <= r && Math.abs(p.fy - h.y) <= r);
      if (hd) { deXfSrc(f); DE.drag = { xf: hd, r0: { x: f.x, y: f.y, w: f.w, h: f.h }, q0: f.q ? f.q.map(q => q.slice()) : null, fx: p.fx, fy: p.fy }; return; } }
    if (t === 'sel') { const f = DE.float; if (f && p.fx >= f.x && p.fy >= f.y && p.fx < f.x + f.w && p.fy < f.y + f.h) { DE.drag = { flt: true, fx: p.fx, fy: p.fy, x: f.x, y: f.y, mx: 0, my: 0 }; return; }
      if (f) deCommitFloat(); DE.sel = null;
      if (DE.selMode === 'wand') { if (deIn(p)) DE.sel = deSelFromMask(deWandMask(p.x, p.y)); deUI(); deDraw(); return; }
      if (DE.selMode === 'lasso') { DE.drag = { lasso: true, pts: [[p.fx, p.fy]] }; return; }
      DE.drag = { sel: true, a: deClamp(p) }; return; }
    if (!deIn(p) && ['fill', 'swap', 'grad'].includes(t)) return;
    if (t === 'swap') { deSwap(p.x, p.y); return; }
    if (!deEditable()) return;
    if (t === 'fill') { dePush(); deFlood(p.x, p.y, deCur()); if (DE.mirror) deFlood(DE.W - 1 - p.x, p.y, deCur()); deDraw(); deCols(); return; }
    if (t === 'grad') { DE.drag = { grad: true, a: p, b: null }; return; }
    if (t === 'liq') { dePush(); DE.drag = { liq: true, lx: p.fx, ly: p.fy }; return; }
    if (t === 'pen' || t === 'erase' || t === 'dith') { dePush(); const rgb = t === 'erase' ? null : t === 'dith' ? deDithFn() : deCur(); DE.drag = { snap: DE.undo[DE.undo.length - 1][0].px, last: p, rgb }; deSet(DE.px, p.x, p.y, rgb); deDraw(); return; }
    if (['line', 'rect', 'oval'].includes(t)) { DE.drag = { shape: t, a: p }; DE.preview = DE.px.slice(); deShape(p); }
  });
  cv.addEventListener('pointermove', e => {
    if (DE.ptr.has(e.pointerId)) DE.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); const p = deAt(e); DE.hov = deIn(p) ? p : null; const d = DE.drag;
    if (!d) { deDraw(); return; }
    if (d.pinch && DE.ptr.size >= 2) { const [a, b] = [...DE.ptr.values()], nd = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, r = $('#deCv').getBoundingClientRect();
      DE.ox += cx - d.cx; DE.oy += cy - d.cy; deZoom(nd / (d.d || nd), cx - r.left, cy - r.top); d.d = nd; d.cx = cx; d.cy = cy; return; }
    if (d.pan) { DE.ox = d.ox + e.clientX - d.sx; DE.oy = d.oy + e.clientY - d.sy; deDraw(); return; }
    if (d.ref) { DE.ref.x = d.rx + p.fx - d.fx; DE.ref.y = d.ry + p.fy - d.fy; deDraw(); return; }
    if (d.xf && d.xf.qi != null) { const f = DE.float, dx = p.fx - d.fx, dy = p.fy - d.fy; f.q = d.q0.map(q => q.slice()); f.q[d.xf.qi] = [d.q0[d.xf.qi][0] + dx, d.q0[d.xf.qi][1] + dy]; f.rq = null; f.rot = 0; deXfQuad(f); deDraw(); return; }
    if (d.lasso) { const l = d.pts[d.pts.length - 1]; if (Math.hypot(p.fx - l[0], p.fy - l[1]) >= .5) d.pts.push([p.fx, p.fy]); deDraw(); return; }
    if (d.xf) { const f = DE.float, { u, v } = d.xf, r0 = d.r0, dx = p.fx - d.fx, dy = p.fy - d.fy; let x0 = r0.x, y0 = r0.y, x1 = r0.x + r0.w, y1 = r0.y + r0.h;
      if (u === 0) x0 += dx; if (u === 1) x1 += dx; if (v === 0) y0 += dy; if (v === 1) y1 += dy;
      if (x1 - x0 < 1) { if (u === 0) x0 = x1 - 1; else x1 = x0 + 1; } if (y1 - y0 < 1) { if (v === 0) y0 = y1 - 1; else y1 = y0 + 1; }
      let w = x1 - x0, h = y1 - y0; if ((DE.xfLock || e.shiftKey) && u !== .5 && v !== .5) { const S = f.src, k = Math.max(w / S.w, h / S.h); w = S.w * k; h = S.h * k; if (u === 0) x0 = x1 - w; if (v === 0) y0 = y1 - h; }
      deXfApply(f, x0, y0, w, h); deDraw(); return; }
    if (d.flt) { const nx = Math.round(p.fx - d.fx), ny = Math.round(p.fy - d.fy); deFltMove(nx - d.mx, ny - d.my); d.mx = nx; d.my = ny; deDraw(); return; }
    if (d.sel) { const b = deClamp(p); DE.sel = { x: Math.min(d.a.x, b.x), y: Math.min(d.a.y, b.y), w: Math.abs(b.x - d.a.x) + 1, h: Math.abs(b.y - d.a.y) + 1 }; deDraw(); return; }
    if (d.grad) { d.b = p; deDraw(); return; }
    if (d.liq) { const dx = p.fx - d.lx, dy = p.fy - d.ly, L = Math.hypot(dx, dy); if (L < .4) return; const R = DE.liqR || 6, n = Math.max(1, Math.ceil(L / Math.max(1, R / 3)));
      for (let i = 0; i < n; i++) deLiquify(d.lx + dx * (i + .5) / n, d.ly + dy * (i + .5) / n, dx / n, dy / n); d.lx = p.fx; d.ly = p.fy; deDraw(); return; }
    if (d.last) { let q = p; if (DE.stab > 0) { if (d.sx == null) { d.sx = d.last.x + .5; d.sy = d.last.y + .5; } const R = DE.stab * 3 / DE.z, dx = p.fx - d.sx, dy = p.fy - d.sy, L = Math.hypot(dx, dy); if (L <= R) return; d.sx += dx * (L - R) / L; d.sy += dy * (L - R) / L; q = { x: Math.floor(d.sx), y: Math.floor(d.sy) }; if (q.x === d.last.x && q.y === d.last.y) return; }
      deLine(DE.px, d.last.x, d.last.y, q.x, q.y, d.rgb); d.last = q; deDraw(); return; }
    if (d.shape) deShape(p);
  });
  const up = e => {
    DE && DE.ptr.delete(e.pointerId); if (!DE) return; const d = DE.drag;
    if (d && d.pinch) { if (DE.ptr.size === 0) DE.drag = null; return; }
    if (d && d.shape && DE.preview) { dePush(); deSetPx(DE.preview); DE.preview = null; deCols(); }
    if (d && d.grad) { DE.drag = null; deGradient(d.a, d.b || d.a); return; }
    if (d && (d.last || d.liq)) deCols();
    if (d && d.sel) deUI();
    if (d && d.lasso) { DE.sel = deSelFromMask(deLassoMask(d.pts)); DE.drag = null; deUI(); deDraw(); return; }
    if (d && d.ref) deRefSave();
    DE.drag = null; deDraw();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function deShape(p) { const d = DE.drag, px = DE.px.slice(), rgb = deCur(), ss = DE.size;
  if (d.shape === 'line') deLine(px, d.a.x, d.a.y, p.x, p.y, rgb); else { DE.size = 1; (d.shape === 'rect' ? deRect : deOval)(px, d.a, p, rgb, DE.fillShape); DE.size = ss; }
  DE.preview = px; deDraw(); }
