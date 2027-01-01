/* ================= 수수께끼 관리 (KP · 데이터 관리 안) =================
   settings/riddles : { list:[{id,room,type,q,ans,choices?,unit?,hints[],reward,off?}], secret:{title,text,reward} }
     list 없음 = index.html의 기본 수수께끼 그대로 · type: num | choice | time | text
     ans: num 숫자 · choice 보기 번호(0부터) · time '930'(9:30) · text 인정할 답 배열
   RIDDLES     = 지금 켜진 문제만 (게임에서 씀, 제자리에서 바꿈)
   RIDDLE_ALL  = 꺼 둔 문제까지 (KP 화면)
   불러오기 · 채점 · '전부 해결' 판단(ridApply 등)은 index.html에 있음 (이 파일보다 먼저 필요해서). 여기는 KP 화면만
   진행(progress.riddles[id])은 문제를 끄거나 지워도 남겨 둠 → 다시 켜거나 되돌리면 기록이 이어짐
================================================================ */
const RID_TYPES = { choice: '객관식', text: '주관식', num: '숫자', time: '시각' };
let RID_TAB = 'list';

/* ---------- KP 화면 ---------- */
const ridAnsTxt = r => r.type === 'choice' ? `${r.ans + 1}번 · ${(r.choices || [])[r.ans] || ''}` : r.type === 'time' ? ridTimeTxt(r.ans) : r.type === 'text' ? [].concat(r.ans || []).join(' / ') : r.ans + (r.unit || '');
function ridItemHtml(r, i) {
  const k = 'rid_' + r.id, done = dataPlayers().filter(({ p }) => ((p.riddles || {})[r.id] || {}).solved).length, isBase = RIDDLE_BASE.some(b => b.id === r.id);
  return `<details class="card" style="margin:6px 0${r.off ? ';opacity:.6' : ''}" ${KD_OPEN.has(k) ? 'open' : ''} ontoggle="KD_OPEN[this.open ? 'add' : 'delete']('${k}')"><summary style="cursor:pointer"><b>${i + 1}. ${esc(r.room)}</b> <span class="muted" style="font-size:.85rem">${[r.off ? '꺼짐' : '', RID_TYPES[r.type] || '', r.reward + ' 은화', done + '명 해결', isBase ? '' : '새로 만든 것'].filter(Boolean).join(' · ')}</span></summary>
    <p style="white-space:pre-wrap;margin:8px 0;font-size:.9rem">${esc(r.q)}</p>
    ${r.type === 'choice' ? `<p class="muted" style="margin:4px 0;font-size:.85rem">${(r.choices || []).map((c, j) => `${j + 1}. ${esc(c)}`).join('<br>')}</p>` : ''}
    <p style="margin:4px 0;font-size:.88rem">정답: <b>${esc(ridAnsTxt(r))}</b></p>
    ${r.hints.length ? `<p class="muted" style="margin:4px 0;font-size:.85rem">${r.hints.map((h, j) => `힌트 ${j + 1}. ${esc(h)}`).join('<br>')}</p>` : '<p class="muted" style="margin:4px 0;font-size:.85rem">힌트 없음</p>'}
    <div class="row" style="gap:4px;margin:6px 0;flex-wrap:wrap"><button class="sm" onclick="ridEdit('${r.id}')">편집</button><button class="sm" onclick="ridToggle('${r.id}')">${r.off ? '켜기' : '끄기'}</button><button class="sm danger" onclick="ridDel('${r.id}')">삭제</button></div></details>`;
}
function ridStatHtml() {
  const ps = dataPlayers().filter(x => x.u.ho); if (!ps.length) return '<p class="muted">HO를 맡은 사람이 없어요.</p>';
  if (!RIDDLE_ALL.length) return '<p class="muted">수수께끼가 없어요.</p>';
  const cell = (r, p) => { const s = (p.riddles || {})[r.id] || {}, held = (p.notes || []).some(n => n.id === r.id), sub = [s.wrong ? `오답 ${s.wrong}` : '', s.hints ? `힌트 ${s.hints}` : ''].filter(Boolean).join('<br>');
    return `<td style="text-align:center;white-space:nowrap">${s.solved ? '<b style="color:var(--gold2)">✦</b>' : held ? '📜' : '<span class="muted">-</span>'}${sub ? `<div class="muted" style="font-size:.8rem">${sub}</div>` : ''}</td>`; };
  return `<p class="muted" style="margin:0 0 6px">✦ 해결 · 📜 쪽지를 가지고 있어요 · - 아직 못 받았어요</p>
   <div style="overflow-x:auto"><table><tr><th>수수께끼</th>${ps.map(({ u }) => `<th style="text-align:center;white-space:nowrap">${esc(uname(u))}<div class="muted" style="font-size:.8rem;font-weight:400">${esc(u.ho)}</div></th>`).join('')}</tr>
   ${RIDDLE_ALL.map((r, i) => `<tr${r.off ? ' style="opacity:.55"' : ''}><td style="white-space:nowrap">${i + 1}. ${esc(r.room)}${r.off ? ' (꺼짐)' : ''}</td>${ps.map(({ p }) => cell(r, p)).join('')}</tr>`).join('')}
   <tr><td><b>해결</b></td>${ps.map(({ p }) => `<td style="text-align:center;white-space:nowrap"><b>${ridSolved(p)}/${RIDDLES.length}</b></td>`).join('')}</tr>
   <tr><td>숨겨진 방</td>${ps.map(({ p }) => `<td style="text-align:center">${p.secret ? '🗝' : '<span class="muted">-</span>'}</td>`).join('')}</tr></table></div>`;
}
function ridSecretHtml() {
  return `<p class="muted" style="margin:0 0 6px">켜진 수수께끼를 전부 푼 PL에게 열려요. 보상은 처음 열 때 한 번만 받아요.</p>
   <p style="margin:4px 0"><b>${esc(RID_SECRET.title)}</b> <span class="muted">· ${RID_SECRET.reward} 은화 · 칭호 「저택의 비밀을 푼 자」</span></p><p class="story" style="white-space:pre-wrap">${esc(RID_SECRET.text)}</p>
   <button class="primary" onclick="ridSecretEdit()">글 · 보상 편집</button>`;
}
function kdRiddlesHtml() {
  const tabs = [['list', '목록'], ['stat', '풀이 현황'], ['secret', '숨겨진 방']], on = RIDDLES.length;
  return `<div class="panel" id="kdRid"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🧩 수수께끼</h2>${RID_TAB === 'list' ? '<button class="primary" style="flex:0 0 auto" onclick="ridEdit(\'\')">+ 새 수수께끼</button>' : ''}</div>
    <div class="toggles" style="margin:8px 0">${tabs.map(([k, l]) => `<button class="${RID_TAB === k ? 'on' : ''}" onclick="RID_TAB='${k}';render()">${l}</button>`).join('')}</div>
    ${RID_TAB === 'stat' ? ridStatHtml() : RID_TAB === 'secret' ? ridSecretHtml() : `<p class="muted" style="margin:0 0 6px">전체 ${RIDDLE_ALL.length}개 · 켜짐 ${on}개. 끄면 쪽지로 나오지 않고, PL이 가진 그 쪽지도 안 보여요.</p>${RIDDLE_ALL.map(ridItemHtml).join('') || '<p class="muted">수수께끼가 없어요.</p>'}<button class="sm" style="margin-top:8px" onclick="ridRestore()">↺ 기본 수수께끼 되돌리기</button>`}</div>`;
}
{
  const _kd = VIEWS.kdata, mark = '<div class="panel"><h2>👥 플레이어 데이터';
  VIEWS.kdata = () => { const h = _kd(), s = kdRiddlesHtml(); return h.includes(mark) ? h.replace(mark, () => s + mark) : h + s; };
}

/* ---------- 저장 (그 순간의 최신 목록에 고침) ---------- */
async function ridSave(fn, msg) {
  try {
    const ok = await B.tx('settings/riddles', d => { const o = Object.assign({}, d || {}); o.list = Array.isArray(o.list) ? o.list : clean(RIDDLE_BASE); return fn(o) === false ? undefined : o; });
    if (!ok) { toast('그 수수께끼를 찾지 못했어요'); return false; }
    toast(msg); return true;
  } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); return false; }
}
const ridToggle = id => { const off = !(RIDDLE_ALL.find(r => r.id === id) || {}).off; return ridSave(o => { const r = o.list.find(x => x.id === id); if (!r) return false; if (off) r.off = true; else delete r.off; }, off ? '수수께끼를 껐어요' : '수수께끼를 켰어요'); };
function ridDel(id) {
  const r = RIDDLE_ALL.find(x => x.id === id); if (!r || !confirm(`「${r.room}」 수수께끼를 지울까요?\nPL이 가진 이 쪽지도 사라져요.${RIDDLE_BASE.some(b => b.id === id) ? '\n기본 수수께끼라서 나중에 되돌릴 수 있어요.' : '\n직접 만든 수수께끼는 되돌릴 수 없어요.'}`)) return;
  return ridSave(o => { o.list = o.list.filter(x => x.id !== id); }, '수수께끼를 지웠어요');
}
function ridRestore() {
  if (!confirm('기본 수수께끼 10개를 처음 내용으로 되돌릴까요?\n고치거나 끄거나 지운 것이 모두 원래대로 돌아와요. 직접 만든 수수께끼와 PL의 풀이 기록은 그대로 있어요.')) return;
  return ridSave(o => { o.list = clean(RIDDLE_BASE).concat(o.list.filter(r => !RIDDLE_BASE.some(b => b.id === r.id))); }, '기본 수수께끼를 되돌렸어요');
}

/* ---------- 편집 창 ---------- */
const ridChoiceRow = (c, on) => `<div class="row rdC" style="margin:4px 0;align-items:center"><input type="radio" name="rdOk" ${on ? 'checked' : ''} style="width:auto;flex:0 0 auto" title="정답"><input class="rdCt" value="${esc(c)}" placeholder="보기"></div>`;
function ridChoiceAdd() { const b = $('#rdCs'); if (b.children.length >= 8) return toast('보기는 8개까지 넣을 수 있어요'); b.insertAdjacentHTML('beforeend', ridChoiceRow('', false)); }
function ridTypeShow() { const t = $('#rdT').value; document.querySelectorAll('#mbox [data-rt]').forEach(e => { e.style.display = e.dataset.rt === t ? '' : 'none'; }); }
function ridEdit(id) {
  const r = RIDDLE_ALL.find(x => x.id === id) || { room: '', type: 'choice', q: '', ans: null, choices: [], hints: [], reward: 30 }, is = t => r.type === t;
  const cs = is('choice') ? (r.choices || []).slice() : []; while (cs.length < 4 && (!id || !is('choice'))) cs.push('');
  modal(`<h2 style="color:var(--gold2);margin-top:0">${id ? '수수께끼 편집' : '새 수수께끼'}</h2>
    ${id ? '<p class="muted" style="font-size:.85rem;margin:0">이미 푼 PL의 해결 기록은 그대로 있어요.</p>' : ''}
    <label class="f">장소 (쪽지 이름에 나와요)</label><input id="rdR" maxlength="30" value="${esc(r.room)}" placeholder="예: 서재">
    <label class="f">문제</label><textarea id="rdQ" rows="6" maxlength="2000">${esc(r.q)}</textarea>
    <label class="f">유형</label><select id="rdT" onchange="ridTypeShow()">${Object.entries(RID_TYPES).map(([k, l]) => `<option value="${k}" ${is(k) ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div data-rt="choice"><label class="f">보기 (정답에 동그라미 · 빈칸은 빠져요)</label><div id="rdCs">${cs.map((c, i) => ridChoiceRow(c, is('choice') && i === r.ans)).join('')}</div><button class="sm" onclick="ridChoiceAdd()">+ 보기</button></div>
    <div data-rt="text"><label class="f">인정할 답 (한 줄에 하나 · 띄어쓰기와 영어 대소문자는 안 따져요)</label><textarea id="rdA" rows="3" placeholder="괘종시계&#10;시계">${is('text') ? esc([].concat(r.ans || []).join('\n')) : ''}</textarea></div>
    <div data-rt="num"><div class="row"><div style="flex:1"><label class="f">정답 (숫자)</label><input id="rdN" type="number" step="any" value="${is('num') ? r.ans : ''}"></div><div style="flex:1"><label class="f">단위 (없어도 돼요)</label><input id="rdU" maxlength="10" value="${is('num') ? esc(r.unit || '') : ''}" placeholder="예: 초"></div></div></div>
    <div data-rt="time"><label class="f">정답 (시각)</label><input id="rdH" value="${is('time') ? ridTimeTxt(r.ans) : ''}" placeholder="예: 4:15"></div>
    <label class="f">힌트 (3개까지 · 빈칸은 빠져요)</label>${[0, 1, 2].map(i => `<input class="rdHi" style="margin:3px 0" maxlength="300" value="${esc(r.hints[i] || '')}" placeholder="힌트 ${i + 1}">`).join('')}
    <label class="f">보상 (은화 · 틀릴 때마다 5씩 줄고 최소 10)</label><input id="rdW" type="number" min="0" max="500" value="${r.reward}">
    <div class="row" style="margin-top:12px"><button onclick="closeModal()">취소</button><button class="primary" onclick="ridEditSave('${id}')">저장</button></div>`);
  ridTypeShow();
}
async function ridEditSave(id) {
  const t = $('#rdT').value, room = $('#rdR').value.trim(), q = $('#rdQ').value.trim();
  if (!room) return toast('장소를 적어 주세요'); if (!q) return toast('문제를 적어 주세요');
  const d = { id: id || 'c' + rid(), room, q, type: t, hints: [...document.querySelectorAll('#mbox .rdHi')].map(e => e.value.trim()).filter(Boolean), reward: Math.max(0, Math.min(500, Math.round(+$('#rdW').value || 0))) };
  if (t === 'choice') {
    const rows = [...document.querySelectorAll('#rdCs .rdC')].map(e => ({ c: e.querySelector('.rdCt').value.trim(), ok: e.querySelector('[type=radio]').checked })).filter(x => x.c);
    if (rows.length < 2) return toast('보기를 2개 이상 적어 주세요'); d.ans = rows.findIndex(x => x.ok); if (d.ans < 0) return toast('정답 보기를 골라 주세요'); d.choices = rows.map(x => x.c);
  } else if (t === 'num') { const v = $('#rdN').value.trim(); if (v === '' || !isFinite(+v)) return toast('정답을 숫자로 적어 주세요'); d.ans = +v; const u = $('#rdU').value.trim(); if (u) d.unit = u; }
  else if (t === 'time') { const v = ridTime($('#rdH').value); if (v == null) return toast('정답을 4:15처럼 적어 주세요'); d.ans = String(v); }
  else { d.ans = $('#rdA').value.split('\n').map(s => s.trim()).filter(Boolean); if (!d.ans.length) return toast('인정할 답을 하나 이상 적어 주세요'); }
  const ok = await ridSave(o => { const i = o.list.findIndex(x => x.id === d.id); if (i < 0) { if (id) return false; o.list.push(d); } else { if (o.list[i].off) d.off = true; o.list[i] = d; } }, '수수께끼를 저장했어요');
  if (ok) closeModal();
}
function ridSecretEdit() {
  modal(`<h2 style="color:var(--gold2);margin-top:0">숨겨진 방 편집</h2>
    <label class="f">제목</label><input id="rsT" maxlength="40" value="${esc(RID_SECRET.title)}">
    <label class="f">글</label><textarea id="rsX" rows="8" maxlength="3000">${esc(RID_SECRET.text)}</textarea>
    <label class="f">보상 (은화)</label><input id="rsW" type="number" min="0" max="5000" value="${RID_SECRET.reward}">
    <p class="muted" style="font-size:.85rem">이미 연 PL은 바뀐 글을 볼 수 있지만 보상을 다시 받지는 않아요.</p>
    <div class="row" style="margin-top:12px"><button onclick="ridSecretReset()">기본값 넣기</button><button onclick="closeModal()">취소</button><button class="primary" onclick="ridSecretSave()">저장</button></div>`);
}
function ridSecretReset() { $('#rsT').value = RID_SECRET_BASE.title; $('#rsX').value = RID_SECRET_BASE.text; $('#rsW').value = RID_SECRET_BASE.reward; }
async function ridSecretSave() {
  const title = $('#rsT').value.trim(), text = $('#rsX').value.trim(); if (!title || !text) return toast('제목과 글을 적어 주세요');
  const secret = { title, text, reward: Math.max(0, Math.min(5000, Math.round(+$('#rsW').value || 0))) };
  if (await ridSave(o => { o.secret = secret; }, '숨겨진 방을 저장했어요')) closeModal();
}

/* ---------- 쪽지 골라 주기 ---------- */
function kdGiveNote(uid) {
  const u = userOf(uid), pool = notePool(progOf(uid)); if (!pool.length) return toast('줄 수 있는 쪽지가 없어요 (모두 풀었거나 이미 가지고 있어요)');
  modal(`<h2 style="color:var(--gold2);margin-top:0">📜 ${esc(uname(u))}에게 쪽지 주기</h2><p class="muted" style="margin:0 0 6px">아직 안 풀었고 가지고 있지 않은 것만 나와요.</p>
    <button class="primary" onclick="ridGive('${uid}','')">🎲 아무거나 주기</button>
    <div style="max-height:50vh;overflow:auto;margin-top:8px">${pool.map(r => `<div class="item" style="margin:4px 0"><div style="min-width:0"><b>${esc(r.room)}</b> <span class="muted" style="font-size:.84rem">${RID_TYPES[r.type]} · ${r.reward} 은화</span><div class="muted" style="font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.q)}</div></div><button class="sm" style="flex:0 0 auto" onclick="ridGive('${uid}','${r.id}')">주기</button></div>`).join('')}</div>
    <button style="margin-top:8px" onclick="closeModal()">닫기</button>`);
}
async function ridGive(uid, id) {
  try {
    const p = (await B.get('progress/' + uid)) || {}, pool = notePool(p), r = id ? pool.find(x => x.id === id) : pool[Math.floor(Math.random() * pool.length)];
    if (!r) { closeModal(); return toast('이미 풀었거나 가지고 있는 쪽지예요'); }
    await B.set('progress/' + uid, { notes: (p.notes || []).concat({ id: r.id, at: Date.now() }) }, true); closeModal(); toast(`「${r.room}」 쪽지를 줬어요`);
  } catch (e) { toast('주지 못했어요: ' + (e.code || e.message)); }
}
