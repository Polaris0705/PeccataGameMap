/* =========================================================
   스탠딩 · 표정 + 회의실
   stand/{code}          { exprs:[{id,name,v,face?}], def, face:{x,y,s} }   (표정의 face가 있으면 그 표정만 따로)   (face: 얼굴 가운데 x·y = 그림 폭·높이 비율, s = 한 변 / 그림 폭)
   standimg/{code}_{id}  { d }  표정 그림
   meet/bg { d } 회의실 배경 · meet/state { npcs:[] } 무대에 세운 NPC (KP)
   meetp/{uid} { code, at }  지금 회의실에 들어와 있는 사람
   ========================================================= */
let STAND = {}, STIMG = {}, STFACE = {};
const ST_LOAD = {}, ST_FP = {};
const MEET = { bg: '', npcs: [], ps: [], show: null, joined: false, timer: null, draft: '' };
const FACE_DEF = { x: .5, y: .22, s: .38 };

FEATS.meet = { n: '회의실', ic: '🕯', d: '스탠딩으로 모여 이야기하기' };
if (typeof FEAT_KEYS !== 'undefined' && !FEAT_KEYS.includes('meet')) FEAT_KEYS.push('meet');

function standOnAuth(sub) {
  sub(B.onCol('stand', l => { const o = {}; l.forEach(d => o[d.id] = d); STAND = o; STFACE = {}; Object.keys(ST_FP).forEach(k => delete ST_FP[k]); standRefresh(); }));
  sub(B.onDoc('meet/bg', d => { MEET.bg = (d && d.d) || ''; meetPaint(); }));
  sub(B.onDoc('meet/state', d => { MEET.npcs = (d && d.npcs) || []; meetPaint(); }));
  sub(B.onCol('meetp', l => { MEET.ps = l; meetPaint(); }));
  sub(B.onDoc('meet/show', d => { MEET.show = d && d.name ? d : null; meetPaint(); }));
  sub(B.onCol('sheet', l => { const o = {}; l.forEach(d => o[d.id] = d); SHEETS = o; if (typeof chatInputSoft === 'function') chatInputSoft(); if (SHEET.open) sheetPaint(); else if (['lobby', 'room', 'book'].includes(tab)) softRender(); }));
}

/* ---------- 그림 · 얼굴 ---------- */
const stHas = code => !!(code && STAND[code] && (STAND[code].exprs || []).length);
window.stHas = stHas;   // 스케줄러(iframe)에서도 씀
function stExpr(code, id) { const s = STAND[code]; if (!s) return null; const l = s.exprs || []; return l.find(x => x.id === id) || l.find(x => x.id === s.def) || l[0] || null; }
function stImg(code, id) {
  const e = stExpr(code, id); if (!e) return '';
  const k = code + '_' + e.id, c = STIMG[k], v = e.v || 0;
  if (c && c.v === v) return c.d;
  const lk = k + ':' + v;
  if (!ST_LOAD[lk]) { ST_LOAD[lk] = 1; picGet('st_' + lk, () => B.get('standimg/' + k).then(x => x && x.d)).then(d => { if (d) { STIMG[k] = { d, v }; delete STFACE[k]; delete ST_FP[k]; standRefresh(); } }).catch(() => {}); }
  return c ? c.d : '';
}
function cropFace(im, f) {
  f = Object.assign({}, FACE_DEF, f || {}); const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, side = f.s * W, c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(im, f.x * W - side / 2, f.y * H - side / 2, side, side, 0, 0, 128, 128);
  return c.toDataURL('image/png');
}
/* 표정의 얼굴 (채팅 인장 · 스케줄러 초상화 · 토큰) */
function standFace(code, id) {
  if (!stHas(code)) return ''; const e = stExpr(code, id); if (!e) return '';
  const k = code + '_' + e.id; if (STFACE[k]) return STFACE[k];
  const src = stImg(code, e.id); if (!src || ST_FP[k]) return ''; ST_FP[k] = 1;
  const im = new Image(); im.onload = () => { STFACE[k] = cropFace(im, e.face || (STAND[code] && STAND[code].face)); standRefresh(); }; im.src = src;
  return '';
}
/* 이탈(사망) 때 쓸 표정: 이름이 「사망」인 표정 */
function standDeadId(code) { const e = stHas(code) && (STAND[code].exprs || []).find(x => String(x.name || '').trim() === '사망'); return e ? e.id : ''; }
function standDeadFace(code) { const id = standDeadId(code); return id ? standFace(code, id) : ''; }
function standRefresh() {
  clearTimeout(standRefresh.t); standRefresh.t = setTimeout(() => {
    try { if (typeof renderChatLog === 'function') renderChatLog(); if (typeof chatInputSoft === 'function') chatInputSoft(); } catch (e) {}
    meetPaint(); if (tab !== 'meet') softRender();
    const a = document.activeElement; if (STE && document.querySelector('.stlist') && !(a && a.closest && a.closest('.stitem')) && !standRefresh.drag) standEditPaint();
    try { const f = document.querySelector('#schedWrap iframe'), w = f && f.contentWindow; if (w && w.renderSidebar) { w.renderSidebar(); w.renderSchedule(); } } catch (e) {}
  }, 80);
}

/* ---------- 채팅: 표정 고르기 ---------- */
const ST_EX = {};   // 말하는 캐릭터마다 고른 표정
function stSpeakCode() {
  if (IS_ADMIN) return CH.speaker && !['narr', 'ooc'].includes(CH.speaker) && !CH.speaker.startsWith('j:') ? CH.speaker : '';
  return CH.kind === 'ic' ? myHo() : '';
}
function stBtnHtml(where) {
  const code = stSpeakCode(); if (!stHas(code)) return '';
  const f = standFace(code, ST_EX[code]), e = stExpr(code, ST_EX[code]);
  return `<button class="iconbtn stbtn" title="표정: ${esc(e ? e.name : '')} (눌러서 바꾸기 · 글 앞에 @표정이름 으로도 돼요)" onclick="stPick('${where || ''}')">${f ? `<img src="${f}" alt="">` : '🙂'}</button>`;
}
function stPick(where) {
  const code = stSpeakCode(); if (!stHas(code)) return;
  modal(`<h2>🙂 표정 고르기 · ${esc(cname(code))}</h2><p class="muted" style="font-size:.82rem;margin:0 0 8px">고른 표정은 다음 말에도 이어져요. 글 앞에 <b>@표정이름</b>을 적어도 바뀌어요.</p>
   <div class="stpick">${(STAND[code].exprs || []).map(e => { const f = standFace(code, e.id), on = stExpr(code, ST_EX[code]).id === e.id;
     return `<button class="${on ? 'on' : ''}" onclick="ST_EX['${code}']='${e.id}';closeModal();stAfter('${where}')">${f ? `<img src="${f}" alt="">` : '<span style="font-size:1.6rem">🙂</span>'}<span>${esc(e.name)}</span></button>`; }).join('')}</div>
   <div style="text-align:right;margin-top:10px"><button onclick="closeModal()">닫기</button></div>`);
}
function stAfter(where) { if (where === 'meet') meetPaintIn(); else if (typeof refreshInput === 'function') refreshInput(); }
/* 글 앞의 「@표정이름」 */
function stPrefix(extra) {
  if (!extra || typeof extra.text !== 'string') return extra;
  const code = extra.kind === 'ooc' ? '' : stSpeakCode(); if (!stHas(code)) return extra;
  const m = extra.text.match(/^@(\S+)\s*([\s\S]*)$/); if (!m) return extra;
  const e = (STAND[code].exprs || []).find(x => x.name === m[1]); if (!e) return extra;
  ST_EX[code] = e.id; if (!m[2].trim()) toast('표정: ' + e.name);
  return Object.assign({}, extra, { text: m[2].trim(), ex: e.id });
}
function stMsgEx(code) { return stHas(code) ? (ST_EX[code] || '') : ''; }

/* ---------- 스탠딩 관리 (PL: 내 캐릭터 · KP: 아무나) ---------- */
let STE = null;   // { code, sel, face }
const stCanEdit = code => IS_ADMIN || (code && code === myHo());
function standEdit(code) {
  if (!stCanEdit(code)) return toast('내 캐릭터 것만 고칠 수 있어요');
  const s = STAND[code] || {}; STE = { code, sel: s.def || ((s.exprs || [])[0] || {}).id || '', face: Object.assign({}, FACE_DEF, s.face || {}) };
  standEditPaint();
}
function standEditPaint() {
  if (!STE) return; const code = STE.code, s = STAND[code] || {}, l = s.exprs || [];
  const cur = stExpr(code, STE.sel), src = cur ? stImg(code, cur.id) : '';
  if (cur && STE.faceFor !== cur.id) { STE.faceFor = cur.id; STE.own = !!cur.face; STE.face = Object.assign({}, FACE_DEF, s.face || {}, cur.face || {}); }   // 고른 표정의 얼굴 위치 (따로 정한 게 없으면 공통)
  modal(`<h2>🎭 스탠딩 · 표정 — ${esc(cname(code))}</h2>
   <p class="muted" style="font-size:.82rem;margin:0 0 8px">배경이 투명한 PNG를 추천해요. 여러 장을 한꺼번에 고르면 파일 이름이 표정 이름이 돼요.</p>
   <div class="stlist">${l.map(e => { const f = standFace(code, e.id);
     return `<div class="stitem ${cur && cur.id === e.id ? 'on' : ''}" onclick="STE.sel='${e.id}';standEditPaint()" style="position:relative">${e.face ? '<span title="얼굴 위치를 따로 정한 표정" style="position:absolute;top:3px;right:5px;font-size:.82rem">📍</span>' : ''}${f ? `<img src="${f}" alt="">` : '<span class="stph">…</span>'}
       <input value="${esc(e.name)}" maxlength="12" title="눌러서 이름 바꾸기" onclick="event.stopPropagation()" onkeydown="if(event.key==='Enter')this.blur()" onchange="stRename('${e.id}',this.value)">
       <div class="row" style="gap:3px;justify-content:center"><button class="sm" title="표정 이름 바꾸기" onclick="event.stopPropagation();stRenameAsk('${e.id}')">✏</button>${s.def === e.id || (!s.def && l[0] === e) ? '<span class="badge">기본</span>' : `<button class="sm" onclick="event.stopPropagation();stDef('${e.id}')">기본</button>`}<button class="sm danger" onclick="event.stopPropagation();stDel('${e.id}')">✕</button></div></div>`; }).join('')}
     <label class="stitem add">＋ 표정 추가<input type="file" accept="image/*" multiple style="display:none" onchange="stAdd(this)"></label></div>
   ${l.length ? `<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px">
     <label style="font-size:.85rem;display:flex;gap:6px;align-items:center;flex:1 1 220px">무대 크기 <input type="range" min="50" max="150" step="5" value="${Math.round((s.scale || 1) * 100)}" oninput="this.nextElementSibling.textContent=this.value+'%';const i=document.getElementById('stPvImg');if(i)i.style.height=Math.round(90*this.value/100)+'%'" onchange="stScale(this.value)" style="flex:1"><b style="min-width:44px">${Math.round((s.scale || 1) * 100)}%</b></label>
     <button class="sm" title="표정 그림을 WebP로 다시 줄여 저장 공간을 아껴요" onclick="stShrinkAll()">🗜 용량 줄이기${(() => { const t = l.reduce((a, e) => a + stKB((STIMG[code + '_' + e.id] || {}).d), 0); return t ? ` · 지금 ${t}KB` : ''; })()}</button></div>
     ${src ? `<div class="stpv" style="${MEET.bg ? `background-image:url('${MEET.bg}')` : ''}"><img id="stPvImg" src="${src}" alt="" style="height:${Math.round(90 * (s.scale || 1))}%"><div class="stpvvn"></div><span>회의실 무대 미리보기</span></div>` : ''}
     <p class="muted" style="font-size:.82rem;margin:2px 0 0">무대 크기는 회의실에서 이 캐릭터 스탠딩이 서는 크기예요 (캐릭터마다). 새로 올리는 그림은 자동으로 작게 바꿔 저장돼요.</p>` : ''}
   ${cur ? `<h3 style="margin:12px 0 4px">얼굴 위치 — ${esc(cur.name)}</h3>
     <p class="muted" style="font-size:.85rem;margin:0 0 6px">네모를 끌어서 얼굴에 맞추고, 아래 막대로 크기를 정해요. 채팅 인장 · 스케줄러 초상화에 쓰여요. 보통은 <b>모든 표정 공통</b>으로 한 번 정하고, 안 맞는 표정만 따로 맞춰요.</p>
     <label style="display:flex;gap:6px;align-items:center;margin:0 0 8px;font-size:.88rem;cursor:pointer"><input type="checkbox" style="width:auto" ${STE.own ? 'checked' : ''} onchange="STE.own=this.checked;if(!this.checked){STE.face=Object.assign({},FACE_DEF,(STAND[STE.code]||{}).face||{});}standEditPaint()"> 이 표정만 따로 맞추기 <span class="muted" style="font-size:.84rem">(끄고 저장하면 공통 위치로 돌아가요)</span></label>
     <div class="row" style="gap:12px;align-items:flex-start;flex-wrap:wrap">
      <div id="stFaceBox" class="stfacebox">${src ? `<img id="stFaceImg" src="${src}" alt="" draggable="false" onload="stFaceLay()"><div id="stFaceSq"></div>` : '<p class="muted">그림 불러오는 중…</p>'}</div>
      <div style="flex:1;min-width:140px"><div id="stFacePv" class="stfacepv"></div>
       <label class="muted" style="font-size:.85rem">크기</label><input type="range" min="8" max="100" value="${Math.round(STE.face.s * 100)}" oninput="STE.face.s=this.value/100;stFaceLay()" style="width:100%">
       <div class="row" style="gap:6px;margin-top:6px"><button class="primary" onclick="stFaceSave()">${STE.own ? '이 표정 얼굴 위치 저장' : '공통 얼굴 위치 저장'}</button>${cur ? `<label class="sm" style="cursor:pointer;display:inline-flex;align-items:center;padding:4px 8px;border:1px solid var(--line);border-radius:6px">🖼 이 표정 그림 바꾸기<input type="file" accept="image/*" style="display:none" onchange="stReplace(this,'${cur.id}')"></label>` : ''}</div></div>
     </div>` : ''}
   <div style="text-align:right;margin-top:12px"><button onclick="STE=null;closeModal()">닫기</button></div>`);
}
/* 스탠딩 그림 줄이기: 긴 변 800px · WebP(투명 유지) — 못 쓰는 브라우저(PNG)면 더 작게 */
async function stShrink(raw) {
  let d = await compressImage(raw, 800, .8);
  if (d.length > 420000) d = await compressImage(raw, 680, .74);
  if (d.length > 420000) d = await compressImage(raw, 560, .7);
  if (d.length > 900000) d = await compressImage(raw, 440, .66);
  return d.length > 950000 ? '' : d;
}
async function stImgData(file) { return stShrink(await readFile(file)); }
const stKB = d => Math.round((d || '').length * .75 / 1024);
/* 이미 올린 표정들 다시 줄이기 (비율은 그대로라 얼굴 위치는 안 바뀜) */
async function stShrinkAll() {
  const code = STE.code, l = (STAND[code].exprs || []).slice(); let before = 0, after = 0, n = 0; toast('줄이는 중…');
  for (let i = 0; i < l.length; i++) { const e = l[i], k = code + '_' + e.id; let d = (STIMG[k] || {}).d; if (!d) { try { const x = await B.get('standimg/' + k); d = x && x.d; } catch (er) {} } if (!d) continue;
    const nd = await stShrink(d); before += d.length; if (nd && nd.length < d.length * .92) { try { await B.set('standimg/' + k, { d: nd }); l[i] = Object.assign({}, e, { v: (e.v || 0) + 1 }); STIMG[k] = { d: nd, v: l[i].v }; after += nd.length; n++; } catch (er) { after += d.length; } } else after += d.length; }
  if (n) { try { await B.update('stand/' + code, { exprs: l }); STAND[code].exprs = l; } catch (er) {} }
  toast(n ? `${Math.round(before * .75 / 1024)}KB → ${Math.round(after * .75 / 1024)}KB 로 줄였어요` : '이미 충분히 작아요'); standEditPaint();
}
async function stScale(v) { const code = STE.code, sc = Math.round(v) / 100; try { await B.update('stand/' + code, { scale: sc }); STAND[code].scale = sc; } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function stAdd(inp) {
  const code = STE.code, files = [...inp.files]; if (!files.length) return;
  const s = Object.assign({ exprs: [] }, STAND[code] || {}), l = (s.exprs || []).slice();
  for (const f of files) {
    const d = await stImgData(f); if (!d) { toast(f.name + ': 그림이 너무 커요'); continue; }
    const id = Math.random().toString(36).slice(2, 8), name = (f.name || '표정').replace(/\.[^.]+$/, '').slice(0, 12) || '표정';
    try { await B.set('standimg/' + code + '_' + id, { d }); } catch (e) { toast('올리기 실패: ' + (e.code || e.message)); return; }
    STIMG[code + '_' + id] = { d, v: 0 }; l.push({ id, name, v: 0 });
  }
  try { await B.set('stand/' + code, { exprs: l, def: s.def || (l[0] && l[0].id) || '', face: s.face || FACE_DEF }, true); } catch (e) { return toast('저장 실패: ' + (e.code || e.message)); }
  STAND[code] = Object.assign({}, s, { exprs: l, def: s.def || l[0].id }); if (!STE.sel) STE.sel = l[0].id; toast('표정을 올렸어요'); standEditPaint();
}
async function stReplace(inp, id) {
  const code = STE.code, f = inp.files[0]; if (!f) return; const d = await stImgData(f); if (!d) return toast('그림이 너무 커요');
  const l = (STAND[code].exprs || []).map(e => e.id === id ? Object.assign({}, e, { v: (e.v || 0) + 1 }) : e), v = l.find(e => e.id === id).v;
  try { await B.set('standimg/' + code + '_' + id, { d }); await B.update('stand/' + code, { exprs: l }); } catch (e) { return toast('실패: ' + (e.code || e.message)); }
  STIMG[code + '_' + id] = { d, v }; STAND[code].exprs = l; delete STFACE[code + '_' + id]; delete ST_FP[code + '_' + id]; standEditPaint();
}
function stRenameAsk(id) { const e = (STAND[STE.code].exprs || []).find(x => x.id === id); if (!e) return; const v = prompt('표정 이름 (12자까지 · 띄어쓰기 없이)', e.name); if (v != null) stRename(id, v).then(() => standEditPaint()); }
async function stRename(id, v) { const code = STE.code, n = String(v || '').trim().replace(/\s+/g, '').slice(0, 12); if (!n) return standEditPaint();
  const l = (STAND[code].exprs || []).map(e => e.id === id ? Object.assign({}, e, { name: n }) : e); try { await B.update('stand/' + code, { exprs: l }); STAND[code].exprs = l; } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function stDef(id) { const code = STE.code; try { await B.update('stand/' + code, { def: id }); STAND[code].def = id; standEditPaint(); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function stDel(id) {
  const code = STE.code; if (!confirm('이 표정을 지울까요?')) return;
  const s = STAND[code], l = (s.exprs || []).filter(e => e.id !== id), def = s.def === id ? ((l[0] || {}).id || '') : s.def;
  try { await B.update('stand/' + code, { exprs: l, def }); await B.del('standimg/' + code + '_' + id); } catch (e) { return toast('실패: ' + (e.code || e.message)); }
  s.exprs = l; s.def = def; if (STE.sel === id) STE.sel = def; standEditPaint();
}
/* 얼굴 네모: 끌어서 옮기기 */
function stFaceLay() {
  const im = document.getElementById('stFaceImg'), sq = document.getElementById('stFaceSq'); if (!im || !sq || !im.naturalWidth) return;
  const f = STE.face, W = im.clientWidth, H = im.clientHeight, side = f.s * W;
  sq.style.cssText = `left:${f.x * W - side / 2}px;top:${f.y * H - side / 2}px;width:${side}px;height:${side}px`;
  const pv = document.getElementById('stFacePv'); if (pv) pv.innerHTML = `<img src="${cropFace(im, f)}" alt="">`;
  if (!sq.dataset.on) { sq.dataset.on = 1; sq.onpointerdown = e => { e.preventDefault(); standRefresh.drag = true; sq.setPointerCapture(e.pointerId); const r = im.getBoundingClientRect(), ox = e.clientX - (f.x * r.width + r.left), oy = e.clientY - (f.y * r.height + r.top);
    sq.onpointermove = m => { const R = im.getBoundingClientRect(); STE.face.x = Math.min(1, Math.max(0, (m.clientX - ox - R.left) / R.width)); STE.face.y = Math.min(1, Math.max(0, (m.clientY - oy - R.top) / R.height)); stFaceLay(); };
    sq.onpointerup = () => { sq.onpointermove = null; standRefresh.drag = false; }; }; }
}
async function stFaceSave() {
  const code = STE.code, face = { x: +STE.face.x.toFixed(4), y: +STE.face.y.toFixed(4), s: +STE.face.s.toFixed(4) };
  const cur = stExpr(code, STE.sel), l = (STAND[code].exprs || []).map(e => { if (!cur || e.id !== cur.id) return e; const o = Object.assign({}, e); if (STE.own) o.face = face; else delete o.face; return o; });
  const up = STE.own ? { exprs: l } : { face, exprs: l };   // 따로: 그 표정에만 · 공통: 캐릭터 위치 (그 표정의 따로 위치는 지움)
  try { await B.update('stand/' + code, up); STAND[code].exprs = l; if (!STE.own) STAND[code].face = face; STFACE = {}; Object.keys(ST_FP).forEach(k => delete ST_FP[k]); toast('얼굴 위치를 저장했어요'); standRefresh(); standEditPaint(); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
/* KP: 데이터 관리 칸 */
function standKpHtml() {
  const codes = Object.keys(CONFIG.hoSins || {}).concat(typeof NPC_CODES !== 'undefined' ? NPC_CODES : []);
  return `<div class="panel"><h2>🎭 스탠딩 · 표정</h2><p class="muted" style="font-size:.85rem">캐릭터마다 표정 그림을 올리고 얼굴 위치를 정해요. PL도 내 정보 → 프로필 편집에서 자기 캐릭터 것을 올릴 수 있어요.</p>
   <div class="stkp">${codes.map(c => { const f = standFace(c), n = stHas(c) ? STAND[c].exprs.length : 0;
     return `<button onclick="standEdit('${c}')">${f ? `<img src="${f}" alt="">` : '<span class="stph">🎭</span>'}<b>${esc(cname(c))}</b><small class="muted">${n ? '표정 ' + n : '없음'}</small></button>`; }).join('')}</div></div>`;
}

/* ---------- 회의실 ----------
   무대: 최근 말한 두 사람이 왼쪽 · 오른쪽에 번갈아 서고, 아래에 비주얼 노벨 풍 대사창.
   말은 채팅의 「# 회의실」 탭에서 · 판정은 캐릭터 시트의 채팅 팔레트로. */
function meetJoin() {
  if (MEET.joined) return; MEET.joined = true;
  if (typeof openChan === 'function' && CH.cur !== 'meet') setTimeout(() => openChan('meet'), 50);   // 채팅이 회의실 탭으로 (폰은 💬 버튼으로 열면 바로 회의실)
  const chk = setInterval(() => { if (tab !== 'meet') { MEET.joined = false; clearInterval(chk); } }, 3000);
}
function meetLeave() { MEET.joined = false; }
/* 말한 순서대로 왼쪽 · 오른쪽 자리 정하기: 새로 말하는 사람은 지금 말하던 사람의 반대쪽에 */
function meetSides(msgs) {
  let L = '', R = '', cur = ''; const ex = {};
  msgs.forEach(m => { if (m.kind !== 'ic' || !m.code) return; const c = m.code; if (m.ex) ex[c] = m.ex;
    if (c !== L && c !== R) { if (cur && cur === L) R = c; else L = c; } cur = c; });
  return { L, R, cur, ex };
}
function meetFig(c, side, on, ex) {
  if (!c) return '';
  const gone = typeof charGone === 'function' && charGone(c), src = stImg(c, gone ? (standDeadId(c) || ex[c]) : ex[c]), face = !src && (typeof charImgOf === 'function' ? charImgOf(c) : '');
  const sc = (STAND[c] && STAND[c].scale) || 1;
  return `<div class="mfig ${side}${on ? ' on' : ' dim'}" style="height:${Math.round(90 * sc)}%">${src ? `<img class="mst" src="${picUrl(src)}" alt=""${gone && !standDeadId(c) ? ' style="filter:grayscale(1) brightness(.7)"' : ''}>` : `<div class="mcard">${face ? `<img src="${picUrl(face)}" alt="">` : esc(cname(c).slice(0, 1))}</div>`}</div>`;
}
function meetStageHtml() {
  const msgs = (CH.msgs.meet || []).filter(m => !m.deleted), last = msgs[msgs.length - 1], S2 = meetSides(msgs);
  const spk = last && last.kind === 'ic' ? last.code : '';
  const figs = meetFig(S2.L, 'l', S2.L === spk, S2.ex) + meetFig(S2.R, 'r', S2.R === spk, S2.ex);
  const say = last ? String(last.text || '') + (last.dice ? `${last.text ? '\n' : ''}🎲 ${last.dice.expr} → ${last.dice.total}${last.dice.res ? ' ' + last.dice.res : ''}` : '') + (!last.text && !last.dice && last.img ? '🖼 그림' : '') : '';
  const who = last ? (last.jn ? last.jn : last.kind === 'narr' ? '' : last.kind === 'ic' ? cname(last.code) : (last.pname || '')) : '';
  const side = spk && spk === S2.R ? ' r' : '';
  const vn = last && say ? `<div class="mvn${last.kind === 'narr' ? ' narr' : ''}${side}">${who ? `<div class="mvnname">${esc(who)}</div>` : ''}<div class="mvntxt">${esc(say).replace(/\n/g, '<br>')}</div></div>` : '';
  const sh = MEET.show, show = sh ? `<div class="mshow"><div class="mshowh"><b>📦 ${esc(sh.name)}</b><span class="muted" style="font-size:.82rem">${esc(sh.byName || '')}</span>${IS_ADMIN || sh.by === (ME && ME.uid) ? `<button class="sm" onclick="meetShowClear()">내리기</button>` : ''}</div>${sh.img && typeof itemPic === 'function' ? `<div style="text-align:center">${itemPic(sh, { w: 240, h: 170 })}</div>` : ''}<div class="mshowb">${typeof hoBody === 'function' ? hoBody(sh) : esc(sh.desc || '')}</div></div>` : '';
  return `<div class="mstage big" style="${MEET.bg ? `background-image:url('${picUrl(MEET.bg)}')` : ''}">${figs || '<p class="mempty">채팅의 「# 회의실」에서 말하면 여기에 나와요</p>'}${show}${vn}</div>`;
}
function meetPaint() {
  if (typeof tab === 'undefined' || tab !== 'meet') return;
  const s = document.getElementById('meetStage'); if (s) setHtml(s, meetStageHtml());
  if (SHEET.open) sheetPaint();
}
VIEWS.meet = () => {
  const off = CH.meta && CH.meta.meet && CH.meta.meet.off;
  if (off && !IS_ADMIN) return '<div class="panel"><h2>🕯 회의실</h2><p class="muted">KP가 회의실을 닫아 두었어요.</p></div>';
  meetJoin();
  return `<div class="panel meetp"><div class="row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:nowrap"><h2 style="margin:0">🕯 회의실</h2>
    <div class="row" style="gap:6px;flex-wrap:nowrap"><button class="sm primary" onclick="sheetOpen()">📜 시트</button><button class="sm" title="아이템 보여 주기" onclick="meetShowPick()">📦</button>${IS_ADMIN ? `<label class="sm" title="배경 바꾸기" style="cursor:pointer;display:inline-flex;align-items:center;padding:4px 8px;border:1px solid var(--line);border-radius:6px">🖼<input type="file" accept="image/*" style="display:none" onchange="meetBg(this)"></label>` : ''}</div></div>
   <div id="meetStage" style="margin-top:8px">${meetStageHtml()}</div></div>`;
};
async function meetBg(inp) {
  const f = inp.files[0]; if (!f) return; const raw = await readFile(f); let d = await compressImage(raw, 1600, .82); if (d.length > 900000) d = await compressImage(raw, 1200, .72);
  try { await B.set('meet/bg', { d }); toast('배경을 바꿨어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}

/* ---------- 캐릭터 시트 (sheet/{code}: status[{label,value,max}] · params[{label,value}] · palette) ---------- */
let SHEETS = {};
const SHEET = { open: false, code: '', edit: false };
function sheetCodes() { return Object.keys(CONFIG.hoSins || {}).concat(typeof NPC_CODES !== 'undefined' ? NPC_CODES : []); }
const shCanEdit = c => IS_ADMIN || (c && c === myHo());
function sheetOpen(code) {
  code = code || SHEET.code || myHo() || (IS_ADMIN ? sheetCodes()[0] : '');
  if (!code) return toast('HO를 고르면 내 시트를 쓸 수 있어요');
  if (!IS_ADMIN && code !== myHo()) code = myHo();
  Object.assign(SHEET, { open: true, code, edit: false }); sheetPaint(true);
}
function sheetClose() { SHEET.open = false; closeModal(); }
function sheetVars(sh) { const v = {}; (sh.status || []).forEach(x => { v[String(x.label).toUpperCase()] = x.value; v[String(x.label).toUpperCase() + 'MAX'] = x.max; }); (sh.params || []).forEach(x => v[String(x.label).toUpperCase()] = x.value); return v; }
function sheetPaint(force) {
  if (!SHEET.open) return; if (!force && !document.querySelector('#modal .sheetm')) { SHEET.open = false; return; }   // 시트 창을 닫았으면 다시 열지 않음
  const c = SHEET.code, sh = SHEETS[c] || {}, me = shCanEdit(c);
  const a = document.activeElement; if (a && a.closest && a.closest('#shEditBox,.shdrop textarea') && !force) return;   // 고치는 중엔 다시 그리지 않음
  const ex = ST_EX[c], src = stImg(c, ex), exprs = stHas(c) ? STAND[c].exprs : [];
  const pal = String(sh.palette || '').split('\n').map(l => l.trim()).filter(Boolean);
  const pick = IS_ADMIN ? `<select style="width:auto;flex:0 1 auto" onchange="SHEET.code=this.value;SHEET.edit=false;sheetPaint(true)">${sheetCodes().map(x => `<option value="${x}" ${x === c ? 'selected' : ''}>${esc(cname(x))}</option>`).join('')}</select>` : `<b>${esc(cname(c))}</b>`;
  const body = SHEET.edit ? `<div id="shEditBox">
     <label class="muted" style="font-size:.85rem">스테이터스 (한 줄에 하나 · 예: HP 10/12)</label><textarea id="shStatus" rows="3">${esc((sh.status || []).map(x => `${x.label} ${x.value}${x.max != null && x.max !== '' ? '/' + x.max : ''}`).join('\n'))}</textarea>
     <label class="muted" style="font-size:.85rem">능력치 (예: STR 60)</label><textarea id="shParams" rows="3">${esc((sh.params || []).map(x => `${x.label} ${x.value}`).join('\n'))}</textarea>
     <label class="muted" style="font-size:.85rem">채팅 팔레트 (한 줄 = 버튼 하나 · {SAN}처럼 쓰면 시트 값이 들어가요)</label><textarea id="shPal" rows="6">${esc(sh.palette || '')}</textarea>
     <div class="row" style="justify-content:flex-end;gap:6px;margin-top:8px"><button onclick="SHEET.edit=false;sheetPaint()">취소</button><button class="primary" onclick="sheetSave()">저장</button></div></div>`
   : `${me ? shDropHtml(c, !(pal.length || (sh.status || []).length)) : ''}${(sh.status || []).length ? `<div class="shstat">${sh.status.map((x, i) => `<div class="shs"><span>${esc(x.label)}</span><b>${esc(String(x.value))}${x.max != null && x.max !== '' ? `<small>/${esc(String(x.max))}</small>` : ''}</b>${me ? `<span class="row" style="gap:2px;flex-wrap:nowrap"><button class="sm" onclick="sheetStat(${i},-1)">−</button><button class="sm" onclick="sheetStat(${i},1)">＋</button></span>` : ''}</div>`).join('')}</div>` : ''}
     ${(sh.params || []).length ? `<div class="shpar">${sh.params.map(x => `<div><span>${esc(x.label)}</span><b>${esc(String(x.value))}</b></div>`).join('')}</div>` : ''}
     ${pal.length ? `<div class="shpal">${pal.map((l, i) => `<button ${me ? `onclick="sheetRoll(${i})"` : 'disabled'} title="${esc(l)}">${esc(l)}</button>`).join('')}</div>` : `<p class="muted" style="font-size:.85rem">${me ? '채팅 팔레트를 붙여 넣으면 판정 버튼이 생겨요.' : '아직 비어 있어요.'}</p>`}
     ${pal.length && me ? `<p class="muted" style="font-size:.82rem;margin:4px 0 0">버튼을 누르면 「${esc(chanTitle(shCh()))}」 채팅에 굴린 결과가 올라가요.</p>` : ''}`;
  modal(`<div class="sheetm"><div class="row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:nowrap"><h2 style="margin:0;display:flex;gap:6px;align-items:center">📜 ${pick}</h2>
     <div class="row" style="gap:6px;flex-wrap:nowrap">${me && !SHEET.edit ? '<button class="sm" onclick="SHEET.edit=true;sheetPaint()">✏ 고치기</button>' : ''}<button class="sm" onclick="sheetClose()">닫기</button></div></div>
   <div class="shwrap"><div class="shst">${src ? `<img src="${picUrl(src)}" alt="">` : `<div class="mcard">${typeof charImgOf === 'function' && charImgOf(c) ? `<img src="${charImgOf(c)}" alt="">` : '🎭'}</div>`}
     ${exprs.length > 1 && me ? `<div class="shex">${exprs.map(e => `<button class="sm ${stExpr(c, ex).id === e.id ? 'on' : ''}" onclick="ST_EX['${c}']='${e.id}';sheetPaint()">${esc(e.name)}</button>`).join('')}</div>` : ''}</div>
    <div class="shbody">${body}</div></div></div>`);
}
const shNum = v => { const n = Number(v); return isNaN(n) || v === '' ? v : n; };
function shLines(t, withMax) { return String(t || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(.+?)[\s:：=]+(-?[\d.]+)(?:\s*\/\s*(-?[\d.]+))?\s*$/); if (!m) return null; const o = { label: m[1].trim(), value: shNum(m[2]) }; if (withMax && m[3] != null) o.max = shNum(m[3]); return o; }).filter(Boolean); }
async function sheetSave() {
  const c = SHEET.code, d = { status: shLines($('#shStatus').value, true), params: shLines($('#shParams').value, false), palette: $('#shPal').value.replace(/\r/g, '') };
  try { await B.set('sheet/' + c, d); SHEETS[c] = d; SHEET.edit = false; document.activeElement && document.activeElement.blur(); sheetPaint(); toast('시트를 저장했어요'); } catch (e) { toast('저장 실패: ' + (e.code || e.message)); }
}
/* 붙여 넣으면 바로 저장: 코코포리아 「캐릭터 복사」 내용(JSON) 또는 채팅 팔레트 */
function shDropHtml(c, open) {
  return `<details class="shdrop" ${open ? 'open' : ''}><summary>코코포리아에서 시트 올리기</summary>
   <p class="muted" style="font-size:.82rem;margin:4px 0 6px">코코포리아에서 캐릭터를 복사한 뒤 아래에 붙여 넣으면 바로 저장돼요. 채팅 팔레트만 붙여 넣어도 돼요.</p>
   <textarea class="shpaste" rows="2" placeholder="여기에 붙여 넣기" oninput="shPasteIn(this,'${c}')"></textarea>
   <div class="row" style="gap:6px;margin-top:6px"><button class="sm primary" onclick="shClip(this,'${c}')">복사한 내용 붙여 넣기</button><button class="sm" onclick="sheetOpen('${c}');SHEET.edit=true;sheetPaint(true)">직접 적기</button>${SHPREV[c] ? `<button class="sm" onclick="sheetUndo('${c}')">올리기 전으로 되돌리기</button>` : ''}</div></details>`;
}
const SHPREV = {};
const shHas = c => { const s = SHEETS[c] || {}; return !!(String(s.palette || '').trim() || (s.status || []).length || (s.params || []).length); };
/* 채팅 입력칸 위의 시트 버튼: 시트가 없으면 올리기, 있으면 열어서 판정 */
function shChatBtn() { const c = IS_ADMIN ? stSpeakCode() : myHo(); if (!c && !IS_ADMIN) return ''; const has = !c || shHas(c); return `<button class="sm${has ? '' : ' primary'}" onclick="sheetOpen('${c || ''}')">📜 ${has ? '시트' : '시트 올리기'}</button>`; }
/* 시트가 아직 없을 때: 조사 예약 화면 위 안내 */
function shNeed() { const c = myHo(); return !c || shHas(c) ? '' : `<div class="panel shneed"><h2>조사 전에 시트를 올려 주세요</h2><p class="muted" style="margin:0 0 8px">조사하면서 판정을 굴릴 때 써요. 코코포리아에서 복사해 붙여 넣으면 끝나요.</p><button class="primary" onclick="sheetOpen('${c}')">시트 올리기</button></div>`; }
const shCh = () => tab === 'meet' ? 'meet' : CH.cur;   // 굴린 결과가 올라갈 탭: 보고 있던 채팅 탭
function shParse(t) {   // → {status?,params?,palette?,name?} 또는 null
  t = String(t || '').trim(); if (!t) return null; let j = null; try { j = JSON.parse(t); } catch (e) {}
  if (j && typeof j === 'object') {
    const d = j.data || j, o = {}, row = (x, mx) => { const r = { label: String(x.label || ''), value: shNum(x.value ?? '') }; if (mx && x.max != null && x.max !== '') r.max = shNum(x.max); return r; };
    if (Array.isArray(d.status)) o.status = d.status.filter(x => x && x.label).map(x => row(x, true)); if (Array.isArray(d.params)) o.params = d.params.filter(x => x && x.label).map(x => row(x)); if (d.commands) o.palette = String(d.commands).replace(/\r/g, '');
    return o.status || o.params || o.palette ? Object.assign(o, d.name ? { name: String(d.name) } : {}) : null;
  }
  if (/^\s*[{[]/.test(t)) return null;
  return t.split('\n').some(l => /(^|\s)S?(CCB?|RESB?|CBRB?)\b|\d*d\d+|<=|\{[^}]+\}/i.test(l)) ? { palette: t.replace(/\r/g, '') } : null;
}
async function shApply(t, c) {
  const o = shParse(t); if (!o) { toast('시트 내용이 아닌 것 같아요. 코코포리아에서 캐릭터를 다시 복사해 주세요'); return false; }
  if (!shCanEdit(c)) { toast('내 캐릭터 시트만 올릴 수 있어요'); return false; }
  const old = SHEETS[c] || {}, d = { status: o.status || old.status || [], params: o.params || old.params || [], palette: o.palette != null ? o.palette : old.palette || '' };
  try { await B.set('sheet/' + c, d); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); return false; }
  SHPREV[c] = JSON.parse(JSON.stringify({ status: old.status || [], params: old.params || [], palette: old.palette || '' })); SHEETS[c] = d;
  toast(`${cname(c)} 시트를 저장했어요 · 상태 ${d.status.length} · 능력치 ${d.params.length} · 판정 ${d.palette.split('\n').filter(x => x.trim()).length}`);
  if (document.activeElement) document.activeElement.blur(); if (SHEET.open) { SHEET.edit = false; sheetPaint(true); } else if (['lobby', 'room', 'book'].includes(tab)) render(); if (typeof refreshInput === 'function') refreshInput(); return true;
}
let shPT = null;
function shPasteIn(el, c) { clearTimeout(shPT); shPT = setTimeout(async () => { if (!el.value.trim()) return; if (shParse(el.value)) { const v = el.value; el.value = ''; if (!await shApply(v, c)) el.value = v; } else toast('시트 내용이 아닌 것 같아요. 코코포리아에서 캐릭터를 다시 복사해 주세요'); }, 250); }
async function shClip(b, c) {
  let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { const a = b.closest('.shdrop').querySelector('.shpaste'); a.focus(); return toast('브라우저가 막았어요. 위 칸을 길게 눌러 붙여 넣어 주세요'); }
  if (!t.trim()) return toast('복사한 내용이 없어요'); await shApply(t, c);
}
async function sheetUndo(c) { const d = SHPREV[c]; if (!d) return; try { await B.set('sheet/' + c, d); } catch (e) { return toast('실패: ' + (e.code || e.message)); } SHEETS[c] = d; delete SHPREV[c]; toast('올리기 전 시트로 되돌렸어요'); if (SHEET.open) sheetPaint(true); else if (tab === 'lobby') render(); }
/* 내 정보 화면의 시트 칸 */
function shLobby() {
  const c = myHo(); if (!c) return ''; const s = SHEETS[c] || {}, n = String(s.palette || '').split('\n').filter(x => x.trim()).length, has = n || (s.status || []).length || (s.params || []).length;
  return `<div class="panel"><h2>캐릭터 시트</h2><p class="muted">${has ? `상태 ${(s.status || []).length} · 능력치 ${(s.params || []).length} · 판정 ${n}개가 있어요.` : '아직 시트를 올리지 않았어요.'}</p>${has ? `<button style="margin-bottom:8px" onclick="sheetOpen('${c}')">시트 보기</button>` : ''}${shDropHtml(c, !has)}</div>`;
}
async function sheetStat(i, d) {
  const c = SHEET.code, sh = JSON.parse(JSON.stringify(SHEETS[c] || {})), x = (sh.status || [])[i]; if (!x) return;
  x.value = (Number(x.value) || 0) + d;
  try { await B.set('sheet/' + c, sh); SHEETS[c] = sh; sheetPaint(); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
/* 팔레트 한 줄 굴리기: CC(B)<=65 · 1d100<=65 · 2d6+1 · 그 밖의 글은 그대로 말하기 */
async function sheetRoll(i) {
  const c = SHEET.code, sh = SHEETS[c] || {}, V = sheetVars(sh);
  let line = String(sh.palette || '').split('\n').map(l => l.trim()).filter(Boolean)[i]; if (!line) return;
  line = line.replace(/\{([^}]+)\}/g, (m, k) => { const v = V[String(k).trim().toUpperCase()]; return v != null ? v : m; });
  let m, extra;
  if ((m = line.match(/^S?(?:CCB?|CC)\s*(?:\(\s*\d+\s*\))?\s*<=\s*(\d+)\s*([\s\S]*)$/i))) extra = { dice: rollDice('1d100<=' + m[1]), text: m[2].trim() };
  else if ((m = line.match(/^S?(\d*[dD]\d+(?:\s*[+\-]\s*\d*[dD]?\d+)*(?:\s*<=?\s*\d+)?)\s*([\s\S]*)$/))) extra = { dice: rollDice(m[1]), text: m[2].trim() };
  else extra = { text: line };
  if (extra.dice === null) return toast('굴릴 수 없는 식이에요: ' + line);
  const ex = stMsgEx(c), ch = shCh(); if (chanShut(ch)) return toast(`「${chanTitle(ch)}」에서는 말할 수 없어요. 채팅에서 다른 탭을 골라 주세요`);
  try { await sendMsg(Object.assign({ kind: 'ic', code: c }, ex ? { ex } : {}, extra), ch); toast(extra.dice ? `🎲 ${extra.text ? extra.text + ' ' : ''}${extra.dice.total}${extra.dice.res ? ' · ' + extra.dice.res : ''}` : '채팅에 올렸어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
/* 회의실: 아이템 보여 주기 (PL은 내 소지품 · KP는 아무거나) — 보여 줄 때의 내용을 meet/show 에 그대로 복사 */
function meetShowPick() {
  const mine = (typeof ITEMS !== 'undefined' ? ITEMS : []).filter(i => IS_ADMIN || i.owner === ME.uid);
  const defs = IS_ADMIN && typeof DEFS !== 'undefined' ? DEFS : [];
  const row = (it, src) => `<button class="mshowpick" onclick="meetShow('${src}','${it.id}')">${it.img && typeof itemPic === 'function' ? itemPic(it, 36) : '<span style="font-size:1.4rem">📦</span>'}<span><b>${esc(it.name || '')}</b>${src === 'i' && IS_ADMIN && it.owner ? `<small class="muted"> · ${esc(typeof uname === 'function' ? uname(userOf(it.owner)) : '')}</small>` : ''}</span></button>`;
  modal(`<h2>📦 회의실에 아이템 보여 주기</h2>${mine.length || defs.length ? '' : '<p class="muted">보여 줄 아이템이 없어요.</p>'}
   ${mine.length ? `<h3 style="margin:6px 0">${IS_ADMIN ? '지급된 아이템' : '내 소지품'}</h3><div class="mshowlist">${mine.map(it => row(it, 'i')).join('')}</div>` : ''}
   ${defs.length ? `<h3 style="margin:10px 0 6px">만든 아이템 (아직 지급 안 한 것 포함)</h3><div class="mshowlist">${defs.map(it => row(it, 'd')).join('')}</div>` : ''}
   <div style="text-align:right;margin-top:10px"><button onclick="closeModal()">닫기</button></div>`);
}
async function meetShow(src, id) {
  const it = (src === 'd' ? DEFS : ITEMS).find(x => x.id === id); if (!it) return;
  const o = { name: it.name || '', desc: it.desc || '', by: ME.uid, byName: myHo() ? cname(myHo()) : (IS_ADMIN ? 'KP' : PROF.name || ''), at: Date.now() };
  ['img', 'imgPx', 'imgW', 'imgH', 'imgN', 'imgMs', 'fmt', 'cat', 'paper', 'lh', 'css'].forEach(k => { if (it[k] != null && it[k] !== '') o[k] = it[k]; });
  try { await B.set('meet/show', o); closeModal(); } catch (e) { toast('실패: ' + (e.code || e.message)); }
}
async function meetShowClear() { try { await B.set('meet/show', { name: '' }); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
