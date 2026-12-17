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
}

/* ---------- 그림 · 얼굴 ---------- */
const stHas = code => !!(code && STAND[code] && (STAND[code].exprs || []).length);
function stExpr(code, id) { const s = STAND[code]; if (!s) return null; const l = s.exprs || []; return l.find(x => x.id === id) || l.find(x => x.id === s.def) || l[0] || null; }
function stImg(code, id) {
  const e = stExpr(code, id); if (!e) return '';
  const k = code + '_' + e.id, c = STIMG[k], v = e.v || 0;
  if (c && c.v === v) return c.d;
  const lk = k + ':' + v;
  if (!ST_LOAD[lk]) { ST_LOAD[lk] = 1; B.get('standimg/' + k).then(d => { if (d && d.d) { STIMG[k] = { d: d.d, v }; delete STFACE[k]; delete ST_FP[k]; standRefresh(); } }).catch(() => {}); }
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
  if (IS_ADMIN) return CH.speaker && !['narr', 'ooc'].includes(CH.speaker) ? CH.speaker : '';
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
     return `<div class="stitem ${cur && cur.id === e.id ? 'on' : ''}" onclick="STE.sel='${e.id}';standEditPaint()" style="position:relative">${e.face ? '<span title="얼굴 위치를 따로 정한 표정" style="position:absolute;top:3px;right:5px;font-size:.75rem">📍</span>' : ''}${f ? `<img src="${f}" alt="">` : '<span class="stph">…</span>'}
       <input value="${esc(e.name)}" maxlength="12" title="눌러서 이름 바꾸기" onclick="event.stopPropagation()" onkeydown="if(event.key==='Enter')this.blur()" onchange="stRename('${e.id}',this.value)">
       <div class="row" style="gap:3px;justify-content:center"><button class="sm" title="표정 이름 바꾸기" onclick="event.stopPropagation();stRenameAsk('${e.id}')">✏</button>${s.def === e.id || (!s.def && l[0] === e) ? '<span class="badge">기본</span>' : `<button class="sm" onclick="event.stopPropagation();stDef('${e.id}')">기본</button>`}<button class="sm danger" onclick="event.stopPropagation();stDel('${e.id}')">✕</button></div></div>`; }).join('')}
     <label class="stitem add">＋ 표정 추가<input type="file" accept="image/*" multiple style="display:none" onchange="stAdd(this)"></label></div>
   ${cur ? `<h3 style="margin:12px 0 4px">얼굴 위치 — ${esc(cur.name)}</h3>
     <p class="muted" style="font-size:.8rem;margin:0 0 6px">네모를 끌어서 얼굴에 맞추고, 아래 막대로 크기를 정해요. 채팅 인장 · 스케줄러 초상화에 쓰여요. 보통은 <b>모든 표정 공통</b>으로 한 번 정하고, 안 맞는 표정만 따로 맞춰요.</p>
     <label style="display:flex;gap:6px;align-items:center;margin:0 0 8px;font-size:.88rem;cursor:pointer"><input type="checkbox" style="width:auto" ${STE.own ? 'checked' : ''} onchange="STE.own=this.checked;if(!this.checked){STE.face=Object.assign({},FACE_DEF,(STAND[STE.code]||{}).face||{});}standEditPaint()"> 이 표정만 따로 맞추기 <span class="muted" style="font-size:.78rem">(끄고 저장하면 공통 위치로 돌아가요)</span></label>
     <div class="row" style="gap:12px;align-items:flex-start;flex-wrap:wrap">
      <div id="stFaceBox" class="stfacebox">${src ? `<img id="stFaceImg" src="${src}" alt="" draggable="false" onload="stFaceLay()"><div id="stFaceSq"></div>` : '<p class="muted">그림 불러오는 중…</p>'}</div>
      <div style="flex:1;min-width:140px"><div id="stFacePv" class="stfacepv"></div>
       <label class="muted" style="font-size:.8rem">크기</label><input type="range" min="8" max="100" value="${Math.round(STE.face.s * 100)}" oninput="STE.face.s=this.value/100;stFaceLay()" style="width:100%">
       <div class="row" style="gap:6px;margin-top:6px"><button class="primary" onclick="stFaceSave()">${STE.own ? '이 표정 얼굴 위치 저장' : '공통 얼굴 위치 저장'}</button>${cur ? `<label class="sm" style="cursor:pointer;display:inline-flex;align-items:center;padding:4px 8px;border:1px solid var(--line);border-radius:6px">🖼 이 표정 그림 바꾸기<input type="file" accept="image/*" style="display:none" onchange="stReplace(this,'${cur.id}')"></label>` : ''}</div></div>
     </div>` : ''}
   <div style="text-align:right;margin-top:12px"><button onclick="STE=null;closeModal()">닫기</button></div>`);
}
async function stImgData(file) {
  const raw = await readFile(file); let d = await compressImage(raw, 900, .86);
  if (d.length > 900000) d = await compressImage(raw, 700, .78);
  if (d.length > 900000) d = await compressImage(raw, 520, .7);
  return d.length > 950000 ? '' : d;
}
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

/* ---------- 회의실 ---------- */
function meetJoin() {
  if (!ME) return;
  const beat = () => { if (tab !== 'meet') { meetLeave(); return; } B.set('meetp/' + ME.uid, { code: myHo() || '', at: Date.now() }).catch(() => {}); };
  if (!MEET.joined) { MEET.joined = true; beat(); MEET.timer = setInterval(beat, 40000); if (window.innerWidth >= 900 && typeof openChan === 'function' && CH.cur !== 'meet') setTimeout(() => openChan('meet'), 50); }
}
function meetLeave() { if (!MEET.joined) return; MEET.joined = false; clearInterval(MEET.timer); if (ME) B.del('meetp/' + ME.uid).catch(() => {}); }
window.addEventListener('pagehide', meetLeave);
function meetCodes() {
  const now = Date.now(), live = MEET.ps.filter(p => p.code && now - (p.at || 0) < 95000).map(p => p.code);
  return [...new Set(live.concat(MEET.npcs || []))].sort((a, b) => { const o = c => /^HO/.test(c) ? +c.slice(2) : 100 + (+c.replace(/\D/g, '') || 0); return o(a) - o(b); });
}
function meetStageHtml() {
  const msgs = (CH.msgs.meet || []).filter(m => !m.deleted), last = msgs[msgs.length - 1];
  const lastEx = {}; msgs.forEach(m => { if (m.kind === 'ic' && m.code) lastEx[m.code] = m.ex || lastEx[m.code] || ''; });
  const codes = meetCodes(), spk = last && last.kind === 'ic' ? last.code : '';
  const figs = codes.map(c => { const gone = typeof charGone === 'function' && charGone(c), did = gone ? standDeadId(c) : '', on = c === spk, src = stImg(c, did || lastEx[c]), face = !src && (typeof charImgOf === 'function' ? charImgOf(c) : '');
    return `<div class="mfig${on ? ' on' : ''}${spk && !on ? ' dim' : ''}">${src ? `<img class="mst" src="${src}" alt="">` : `<div class="mcard">${face ? `<img src="${face}" alt="">` : esc(cname(c).slice(0, 1))}</div>`}<div class="mname">${esc(cname(c))}</div></div>`; }).join('');
  // 비주얼 노벨 풍 대사창 (아래)
  const say = last ? String(last.text || (last.dice ? '🎲 ' + last.dice.expr + ' → ' + last.dice.total + (last.dice.res ? ' ' + last.dice.res : '') : last.img ? '🖼 그림' : '')) : '';
  const who = last ? (last.kind === 'narr' ? '' : last.kind === 'ic' ? cname(last.code) : (last.pname || '')) : '';
  const narr = last && say ? `<div class="mvn${last.kind === 'narr' ? ' narr' : ''}">${who ? `<div class="mvnname">${esc(who)}</div>` : ''}<div class="mvntxt">${esc(say).replace(/\n/g, '<br>')}</div></div>` : '';
  const sh = MEET.show, show = sh ? `<div class="mshow"><div class="mshowh"><b>📦 ${esc(sh.name)}</b><span class="muted" style="font-size:.75rem">${esc(sh.byName || '')}</span>${IS_ADMIN || sh.by === (ME && ME.uid) ? `<button class="sm" onclick="meetShowClear()">내리기</button>` : ''}</div>${sh.img && typeof itemPic === 'function' ? `<div style="text-align:center">${itemPic(sh, { w: 240, h: 170 })}</div>` : ''}<div class="mshowb">${typeof hoBody === 'function' ? hoBody(sh) : esc(sh.desc || '')}</div></div>` : '';
  return `<div class="mstage" style="${MEET.bg ? `background-image:url('${MEET.bg}')` : ''}">${codes.length ? `<div class="mrow">${figs}</div>` : '<p class="mempty">아직 아무도 없어요</p>'}${show}${narr}</div>`;
}
function meetLogHtml() {
  const msgs = (CH.msgs.meet || []).filter(m => !m.deleted).slice(-5);
  return msgs.length ? msgs.map(m => { const sp = typeof speakerOf === 'function' ? speakerOf(m) : { name: '' }, f = m.kind === 'ic' ? (standFace(m.code, m.ex) || charImgOf(m.code)) : '';
    return `<div class="mlog">${f ? `<img src="${f}" alt="">` : '<span class="mlogph"></span>'}<b>${esc(sp.name)}</b> <span>${esc(String(m.text || (m.dice ? '🎲 ' + m.dice.expr + ' → ' + m.dice.total : m.img ? '🖼' : '')).slice(0, 200))}</span></div>`; }).join('') : '<p class="muted" style="margin:6px 0;font-size:.85rem">회의실 대화가 여기 보여요.</p>';
}
function meetInHtml() {
  if (typeof isLocked === 'function' && isLocked('meet') && !IS_ADMIN) return '<p class="muted" style="text-align:center">🔒 KP가 회의실 채팅을 잠갔어요</p>';
  const spk = IS_ADMIN ? `<select class="spk" style="flex:0 0 auto;width:auto" onchange="CH.speaker=this.value;meetPaintIn()"><option value="narr" ${CH.speaker === 'narr' ? 'selected' : ''}>KP 나레이션</option><option value="ooc" ${CH.speaker === 'ooc' ? 'selected' : ''}>KP (잡담)</option>${myHo() ? `<option value="${myHo()}" ${CH.speaker === myHo() ? 'selected' : ''}>${esc(cname(myHo()))}</option>` : ''}${(typeof NPC_CODES !== 'undefined' ? NPC_CODES : []).map(c => `<option value="${c}" ${CH.speaker === c ? 'selected' : ''}>${esc(cname(c))}</option>`).join('')}</select>`
    : `<div class="toggles" style="flex:0 0 auto"><button class="sm ${CH.kind === 'ic' ? 'on' : ''}" onclick="CH.kind='ic';meetPaintIn()">${esc(cname(myHo()))}</button><button class="sm ${CH.kind === 'ooc' ? 'on' : ''}" onclick="CH.kind='ooc';meetPaintIn()">잡담</button></div>`;
  return `<div class="row meetin" style="gap:6px;flex-wrap:nowrap;align-items:center">${spk}${stBtnHtml('meet')}<input id="meetText" placeholder="회의실에서 말하기 · @표정이름" value="${esc(MEET.draft)}" oninput="MEET.draft=this.value" onkeydown="if(event.key==='Enter'&&!event.isComposing&&event.keyCode!==229){event.preventDefault();meetSend()}" style="flex:1;min-width:0"><button class="primary" style="flex:0 0 auto" onclick="meetSend()">전송</button></div>`;
}
async function meetSend() {
  const t = (MEET.draft || '').trim(); if (!t) return; MEET.draft = ''; const i = document.getElementById('meetText'); if (i) i.value = '';
  let extra = { text: t }; const m = t.match(/^\/ooc\s+([\s\S]+)$/i); if (m) extra = { text: m[1].trim(), kind: 'ooc', code: '' };
  extra = stPrefix(extra); if (!extra.text) { meetPaintIn(); return; }
  if (typeof sendMsg === 'function') await sendMsg(extra, 'meet');
  meetPaintIn();
}
function meetPaint() {
  if (typeof tab === 'undefined' || tab !== 'meet') return;
  const s = document.getElementById('meetStage'), l = document.getElementById('meetLog');
  if (s) s.innerHTML = meetStageHtml(); if (l) l.innerHTML = meetLogHtml();
}
function meetPaintIn() { const el = document.getElementById('meetIn'); if (el) { el.innerHTML = meetInHtml(); const i = document.getElementById('meetText'); if (i) i.focus(); } }
VIEWS.meet = () => {
  const off = CH.meta && CH.meta.meet && CH.meta.meet.off;
  if (off && !IS_ADMIN) { meetLeave(); return '<div class="panel"><h2>🕯 회의실</h2><p class="muted">KP가 회의실을 닫아 두었어요.</p></div>'; }
  meetJoin();
  const npcSel = IS_ADMIN ? `<details style="margin-top:8px"><summary class="muted" style="cursor:pointer">🎭 무대에 NPC 세우기</summary><div class="toggles" style="margin-top:6px">${(typeof NPC_CODES !== 'undefined' ? NPC_CODES : []).map(c => `<button class="sm ${(MEET.npcs || []).includes(c) ? 'on' : ''}" onclick="meetNpc('${c}')">${esc(cname(c))}</button>`).join('')}</div></details>` : '';
  return `<div class="panel"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><h2 style="margin:0">🕯 회의실</h2>
    <div class="row" style="gap:6px">${typeof openChan === 'function' ? `<button class="sm" onclick="openChan('meet');if(typeof openDock==='function')openDock()">💬 회의실 채팅 전체</button>` : ''}<button class="sm" onclick="meetShowPick()">📦 아이템 보여 주기</button>${myHo() && stCanEdit(myHo()) ? `<button class="sm" onclick="standEdit('${myHo()}')">🎭 내 스탠딩</button>` : ''}${IS_ADMIN ? `<label class="sm" style="cursor:pointer;display:inline-flex;align-items:center;padding:4px 8px;border:1px solid var(--line);border-radius:6px">🖼 배경<input type="file" accept="image/*" style="display:none" onchange="meetBg(this)"></label>` : ''}</div></div>
   <div id="meetStage" style="margin-top:8px">${meetStageHtml()}</div>
   <div id="meetLog" class="mlogs">${meetLogHtml()}</div>
   <div id="meetIn">${meetInHtml()}</div>${npcSel}</div>`;
};
async function meetNpc(c) { const l = (MEET.npcs || []).slice(), i = l.indexOf(c); if (i >= 0) l.splice(i, 1); else l.push(c); try { await B.set('meet/state', { npcs: l }); MEET.npcs = l; render(); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function meetBg(inp) {
  const f = inp.files[0]; if (!f) return; const raw = await readFile(f); let d = await compressImage(raw, 1600, .82); if (d.length > 900000) d = await compressImage(raw, 1200, .72);
  try { await B.set('meet/bg', { d }); toast('배경을 바꿨어요'); } catch (e) { toast('실패: ' + (e.code || e.message)); }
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
