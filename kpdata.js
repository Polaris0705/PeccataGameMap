/* =========================================================
   수수께끼 쪽지 · KP 데이터 관리 (index.html 전역 사용)
   - 쪽지: 활동(은화를 버는 일)을 끝낼 때 KP가 정한 확률로 팝업 → 소지품의 '쪽지'에 들어감, 풀면 사라짐
   - KP '데이터' 탭: 쪽지 설정 · 플레이어 은화/진행 수정 · 기록 · 백업/복원 · 초기화
   ========================================================= */
let NOTECFG = { on: true, pct: 10, perDay: 3, hold: 3 };
let NOTE_SKIP = false, NOTE_PENDING = null, NOTE_SEEN = null;

/* ---------- 쪽지 ---------- */
function noteDay() { const d = kstDate(); if (!P.nday || P.nday.d !== d) P.nday = { d, n: 0 }; return P.nday; }
function notePool(p) { p = p || P; const held = (p.notes || []).map(n => n.id); return RIDDLES.filter(r => !((p.riddles || {})[r.id] || {}).solved && !held.includes(r.id)); }
// earn()에서 부름: 저장은 earn이 함
function noteTry() {
  if (NOTE_SKIP || !P || !ME || !PROF || !PROF.ho) return;
  if (Date.now() - (window.LOGIN_AT || 0) < 120000) return;   // 접속 직후 2분은 쪽지 없음 (출석·예약 방해 안 하게)
  const cf = NOTECFG; if (!cf.on) return; P.notes = P.notes || [];
  const d = noteDay(); if (d.n >= cf.perDay || ridNotes(P).length >= cf.hold || NOTE_PENDING) return;
  if (Math.random() * 100 >= cf.pct) return;
  const pool = notePool(); if (!pool.length) return;
  const r = pool[Math.floor(Math.random() * pool.length)];
  P.notes.push({ id: r.id, at: Date.now() }); d.n++; NOTE_PENDING = r.id; if (NOTE_SEEN) NOTE_SEEN.add(r.id);
}
function noteRemove(id) { if (P && P.notes) P.notes = P.notes.filter(n => n.id !== id); }
function showNotePop(id) {
  const r = RIDDLES.find(x => x.id === id); if (!r) return; sfx('ok');
  modal(`<div style="text-align:center;font-size:2.6rem">📜</div><h2 style="color:var(--gold2);margin:6px 0;text-align:center">접힌 쪽지를 주웠다</h2>
   <p class="story" style="text-align:center">어디선가 팔랑, 낡은 쪽지 한 장이 떨어졌다.<br><span class="muted">「${esc(r.room)}」에서 흘러온 것 같다.</span></p>
   <div class="row" style="justify-content:center;margin-top:10px"><button class="primary" onclick="openRiddle('${id}')">펼쳐 보기</button><button onclick="closeModal();toast('📜 소지품에 넣어 뒀어요')">소지품에 넣어 두기</button></div>`);
}
// 게임 중이거나 다른 창이 떠 있으면 기다렸다가 띄움. KP가 준 쪽지도 여기서 알림.
setInterval(() => {
  if (!P || !ME) return;
  const ids = (P.notes || []).map(n => n.id);
  if (!NOTE_SEEN) { NOTE_SEEN = new Set(ids); return; }
  ids.forEach(id => { if (!NOTE_SEEN.has(id)) { NOTE_SEEN.add(id); if (!NOTE_PENDING) NOTE_PENDING = id; } });
  if (!NOTE_PENDING || window.GAME_LOCK || modalOpen()) return;
  const id = NOTE_PENDING; NOTE_PENDING = null; if (ids.includes(id)) showNotePop(id);
}, 800);
function notesPanel() {
  const notes = ridNotes(P), all = P.secret || ridAll(P);   // 한 번 연 방은 계속 열어 둠
  const solved = ridSolved(P);
  return `<div class="panel"><h2>📜 쪽지</h2><p class="muted">활동 중에 가끔 줍는 수수께끼. 풀면 사라져요. (해결 ${solved} / ${RIDDLES.length})</p>
   ${notes.length ? `<div class="inv">${notes.map(n => { const r = RIDDLES.find(x => x.id === n.id); return `<div class="slotx" onclick="openRiddle('${n.id}')"><div class="noimg">📜</div><div style="font-size:.88rem">${esc(r.room)}의 쪽지</div></div>`; }).join('')}</div>` : '<p class="muted">지금 가진 쪽지가 없어요.</p>'}
   ${all ? `<button class="primary" style="margin-top:8px" onclick="openSecret()">🗝 ${P.secret ? esc(RID_SECRET.title) : '모든 쪽지를 풀자 어딘가의 문이 열렸다…'}</button>` : ''}</div>`;
}

/* ---------- 활동 기록 ---------- */
const LOG_NAME = k => (typeof FEATS !== 'undefined' && FEATS[k] && FEATS[k].n) || ({ room: '내 방', visit: '방 구경', items: '소지품', lobby: '내 정보', map: '저택 지도', book: '조사 예약', party: '파티 게임', draw: '그림 게임', kp: 'KP 지급', riddle: '수수께끼', theft: '금고가 털렸어요', mission: '오늘의 미션', kitchen: '부엌', auction: '경매', gift: '선물', tarot: '운세', att: '출석', sched: '출석', kdash: '출석', kqueue: '출석', kitems: '출석', kdata: '출석', players: '출석' })[k] || k || '기타';
let LOG_W = null;
function logAct(n) { if (!P || !n) return; P.log = P.log || []; P.log.push({ t: Date.now(), n, w: LOG_W || (NOTE_SKIP ? 'riddle' : tab) }); if (P.log.length > 80) P.log = P.log.slice(-80); }
const fmtT = t => { const d = new Date(t + 9 * 36e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const isToday = t => new Date(t + 9 * 36e5).toISOString().slice(0, 10) === kstDate();

/* ---------- KP: 데이터 관리 ---------- */
const progOf = uid => PROGS.find(p => p.id === uid) || {};
function dataPlayers() { return USERS.filter(u => u.ho || PROGS.some(p => p.id === u.id)).map(u => ({ u, p: progOf(u.id) })); }
VIEWS.kdata = () => {
  const cf = NOTECFG, rows = dataPlayers();
  const today = rows.map(({ u, p }) => ({ u, n: (p.log || []).filter(l => isToday(l.t) && l.n > 0).reduce((s, l) => s + l.n, 0), last: Math.max(0, ...(p.log || []).map(l => l.t)) }));
  const recent = rows.flatMap(({ u, p }) => (p.log || []).map(l => ({ ...l, u }))).sort((a, b) => b.t - a.t).slice(0, 30);
  return `<div class="panel"><h2>📜 쪽지 설정</h2><p class="muted">은화를 버는 활동 뒤에 확률로 쪽지가 떠요.</p>
   <div class="grid g2" style="gap:8px">
    <label class="row"><input type="checkbox" id="ncOn" ${cf.on ? 'checked' : ''} style="width:auto"> 쪽지 켜기</label>
    <label>나올 확률 (%) <input id="ncPct" type="number" min="0" max="100" value="${cf.pct}"></label>
    <label>한 사람 하루 최대 <input id="ncDay" type="number" min="0" max="20" value="${cf.perDay}"></label>
    <label>동시에 가질 수 있는 쪽지 <input id="ncHold" type="number" min="1" max="12" value="${cf.hold}"></label></div>
   <button class="primary" style="margin-top:8px" onclick="saveNoteCfg()">설정 저장</button></div>

  <div class="panel"><h2>👥 플레이어 데이터</h2><p class="muted">은화 조정 · 쪽지 주기/거두기 · 초기화</p>
   <div style="overflow-x:auto"><table><tr><th>이름</th><th>보유</th><th>누적</th><th>오늘</th><th>쪽지</th><th>해결</th><th>마지막 활동</th><th></th></tr>
   ${rows.map(({ u, p }, i) => { const td = today[i]; return `<tr><td>${esc(uname(u))}<div class="muted" style="font-size:.82rem">${esc(u.ho ? cname(u.ho) : 'HO 없음')}</div></td>
    <td>${p.coins || 0}</td><td>${p.earned || 0}</td><td>${td.n ? '+' + td.n : '-'}</td><td>${ridNotes(p).length}</td><td>${ridSolved(p)}/${RIDDLES.length}</td>
    <td class="muted" style="font-size:.85rem">${td.last ? fmtT(td.last) : '-'}</td>
    <td><div class="row" style="gap:4px;flex-wrap:wrap"><button class="sm" onclick="kdCoins('${u.id}')">± 은화</button><button class="sm" onclick="kdGiveNote('${u.id}')">📜 주기</button><button class="sm" onclick="kdTakeNotes('${u.id}')">거두기</button><button class="sm" onclick="kdLog('${u.id}')">기록</button><button class="sm" onclick="kdReset('${u.id}')">초기화</button>${u.id !== ME.uid ? `<button class="sm danger" onclick="kdDelUser('${u.id}')">🗑 삭제</button>` : ''}</div></td></tr>`; }).join('')}
   </table></div></div>

  <div class="panel"><h2>📈 사용량 · 기록</h2><p class="muted">오늘 번 은화 합계 <b>${today.reduce((s, x) => s + x.n, 0)}</b> · 오늘 가장 많이 번 사람 ${(() => { const b = today.slice().sort((a, b) => b.n - a.n)[0]; return b && b.n ? `<b>${esc(uname(b.u))}</b> (+${b.n})` : '-'; })()}</p>
   ${recent.length ? `<div style="max-height:260px;overflow:auto"><table>${recent.map(l => `<tr><td class="muted" style="font-size:.85rem">${fmtT(l.t)}</td><td>${esc(uname(l.u))}</td><td>${esc(LOG_NAME(l.w))}</td><td style="color:${l.n > 0 ? 'var(--gold2)' : '#e88'}">${l.n > 0 ? '+' : ''}${l.n}</td></tr>`).join('')}</table></div>` : '<p class="muted">아직 기록이 없어요. (이번 업데이트부터 쌓여요)</p>'}</div>

  <div class="panel" id="kdBk"><h2>💾 백업 · 복원</h2><p class="muted">모든 데이터를 JSON 하나로 받아요. 복원하면 덮어써요.<br>마지막 백업: <b>${BK_AT ? fmtT(BK_AT) : '아직 없음'}</b></p>
   <label class="row" style="margin:6px 0"><input type="checkbox" id="bkMap" style="width:auto"> 지도 · 스탠딩 그림도 포함 (파일이 커져요)</label>
   <p class="muted" style="font-size:.85rem;margin:0 0 6px">채팅 메시지(모든 탭 · 지난 1:1 대화)도 백업에 들어가요.</p>
   <div class="row"><button class="primary" onclick="kdBackup()">⬇ 백업 내려받기</button><button onclick="kdRestorePick()">⬆ 백업에서 복원</button></div></div>

  <div class="panel"><h2>⚠ 전체 초기화</h2><p class="muted">전체 PL 은화·방·쪽지·게임 기록 초기화 (계정·HO·아이템·스케줄 유지) · 백업 먼저</p>
   <button onclick="kdResetAll()" style="border-color:#a44;color:#f99">전체 진행 초기화</button></div>
  ${kdChatResetHtml()}`;
};
/* 🏗 방 크기(증축) 관리 — KP 자기 방 포함 모든 방. 은화 없이 바로 정함 */
function kdRoomExtHtml(rows) {
  const lvOpts = cur => ROOM_SIZES.map(([c, r], i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${c}×${r}칸</option>`).join('');
  return `<div class="panel"><h2>🏗 방 크기 (증축)</h2><p class="muted">방마다 크기를 바로 정해요. 은화는 들지 않고, KP 방도 여기서 정해요. 줄일 때는 바깥쪽 가구를 먼저 안쪽으로 옮겨야 해요.</p>
   <label class="row" style="gap:6px;align-items:center;margin:6px 0"><input type="checkbox" style="width:auto" ${ROOM_EXT_PL ? 'checked' : ''} onchange="kdRoomExtPl(this.checked)"> PL이 가구점에서 은화로 직접 증축할 수 있음</label>
   ${rows.filter(r => r.u.ho).map(({ u, p }) => { const room = p && p.room, cur = room ? (room.sz != null ? room.sz : room.ext | 0) : 0, ext = room ? room.ext | 0 : 0;
     return `<div class="item" style="margin:6px 0"><div style="flex:1;min-width:0"><b>${esc(uname(u))}</b> <span class="muted">${esc(typeof cname === 'function' ? cname(u.ho) : u.ho)}${u.id === ME.uid ? ' · 내 방' : ''}</span>${room ? `<div class="muted" style="font-size:.85rem">지금 ${ROOM_SIZES[cur].join('×')}칸 · 넓힌 단계 ${ROOM_SIZES[ext].join('×')}칸</div>` : '<div class="muted" style="font-size:.85rem">아직 꾸민 적 없는 기본 방 · 8×6칸</div>'}</div>
       <select style="width:auto;flex:0 0 auto" onchange="kdRoomExt('${u.id}',+this.value)">${lvOpts(cur)}</select></div>`; }).join('') || '<p class="muted">HO를 맡은 사람이 없어요.</p>'}</div>`;
}
async function kdRoomExtPl(on) { try { await B.set('settings/game', { roomExt: { pl: !!on } }, true); ROOM_EXT_PL = !!on; toast(on ? 'PL도 직접 증축할 수 있어요' : '이제 증축은 KP만 정해요'); render(); } catch (e) { toast('저장하지 못했어요'); render(); } }
async function kdRoomExt(uid, lv) {
  try { const cur = await B.get('progress/' + uid); let room = cur && cur.room, fresh = false;
    if (!room) { room = defaultRoom(); fresh = true; }   // 아직 방이 없으면(초기화 직후 등) 기본 방을 만들어 크기만 정해 둠
    room.items = room.items || []; if (typeof migrateRoom === 'function') migrateRoom(room);
    if (!roomFitsLv(room, lv)) { toast('바깥쪽 가구가 있어서 줄일 수 없어요. 방 관리에서 가구를 안쪽으로 옮겨 주세요'); return render(); }
    const ext = Math.max(lv, 0);
    if (fresh) { room.ext = ext; room.sz = lv; await B.set('progress/' + uid, { room: clean(room) }, true); } else await B.update('progress/' + uid, { 'room.ext': ext, 'room.sz': lv });
    toast(`${uname(userOf(uid))}님 방을 ${ROOM_SIZES[lv].join('×')}칸으로 정했어요`); } catch (e) { toast('바꾸지 못했어요: ' + (e.code || e.message)); render(); } }
async function saveNoteCfg() {
  const v = id => +($('#' + id).value || 0), n = { on: $('#ncOn').checked, pct: Math.max(0, Math.min(100, v('ncPct'))), perDay: Math.max(0, Math.min(20, Math.round(v('ncDay')))), hold: Math.max(1, Math.min(12, Math.round(v('ncHold')))) };
  try { await B.set('settings/game', { notes: n }, true); NOTECFG = n; toast('쪽지 설정을 저장했어요'); render(); } catch (e) { toast('저장하지 못했어요'); }
}
async function kdCoins(uid) {
  const p = progOf(uid), s = prompt(`더하거나 뺄 은화를 적기 (예: 50, -20)\n지금 ${p.coins || 0} 은화`, ''); if (s == null) return;
  const v = Math.round(+s); if (!v) return toast('숫자를 적어 주세요');
  const coins = Math.max(0, (p.coins || 0) + v), log = (p.log || []).concat({ t: Date.now(), n: v, w: 'kp' }).slice(-80);
  try { await B.update('progress/' + uid, v > 0 ? { coins, earned: (p.earned || 0) + v, log } : { coins, log }); toast(`${v > 0 ? '+' : ''}${v} 은화`); } catch (e) { toast('바꾸지 못했어요'); }
}
// kdGiveNote(쪽지 골라 주기)는 riddles.js
async function kdTakeNotes(uid) { const p = progOf(uid); if (!(p.notes || []).length) return toast('가진 쪽지가 없어요'); if (!confirm('이 플레이어의 쪽지를 모두 거둬들일까요?')) return;
  try { await B.update('progress/' + uid, { notes: [] }); toast('쪽지를 거둬들였어요'); } catch (e) { toast('실패'); } }
function kdLog(uid) {
  const u = USERS.find(x => x.id === uid), l = (progOf(uid).log || []).slice().reverse();
  modal(`<h2 style="color:var(--gold2);margin-top:0">${esc(uname(u))}의 기록</h2>${l.length ? `<div style="max-height:360px;overflow:auto"><table>${l.map(x => `<tr><td class="muted" style="font-size:.85rem">${fmtT(x.t)}</td><td>${esc(LOG_NAME(x.w))}</td><td style="color:${x.n > 0 ? 'var(--gold2)' : '#e88'}">${x.n > 0 ? '+' : ''}${x.n}</td></tr>`).join('')}</table></div>` : '<p class="muted">기록이 없어요.</p>'}<button style="margin-top:8px" onclick="closeModal()">닫기</button>`);
}
async function kdReset(uid) {
  const u = USERS.find(x => x.id === uid); if (!confirm(`${uname(u)}의 은화 · 방 · 쪽지 · 수수께끼 · 게임 기록을 처음으로 되돌릴까요?`)) return;
  try { await B.set('progress/' + uid, { reset: Date.now() }); toast('초기화했어요'); } catch (e) { toast('초기화하지 못했어요'); }
}
/* 사용자 삭제: 앱 데이터만 (로그인 계정은 남음 → 다시 로그인하면 처음부터). 남긴 글 · 채팅 · 일기 · 선물 등도 같이 지움 */
async function kdDelUser(uid) {
  const u = USERS.find(x => x.id === uid); if (!u || uid === ME.uid) return; const nm = uname(u);
  if (prompt(`${nm}의 앱 데이터를 모두 지움: 프로필 · 진행(은화 · 방 · 쪽지) · 채팅 · 일기 · 방명록 · 선물함 · 예약 · 만든 가구/옷 · 경매 · 추리 보드.\n소지품 아이템은 주인 없음으로 돌아가요.\n로그인 계정은 남아서 다시 로그인하면 처음부터 시작.\n\n계속하려면 "${nm}" 이라고 적어 주세요.`) !== nm) return toast('취소했어요');
  toast('지우는 중…'); let n = 0, fail = 0;
  const del = async p => { try { await B.del(p); n++; } catch (e) { fail++; } };
  const col = async c => { try { return await B.getCol(c); } catch (e) { return []; } };
  const delWhere = async (c, f) => { for (const d of await col(c)) if (f(d)) await del(c + '/' + d.id); };
  try {
    // 채팅: 공용 · 비밀 채널 · 그 사람의 귓속말 방
    const chans = new Set(['rp', 'ooc', ...(await col('channels')).map(c => c.id)]);
    for (const ch of chans) { const ms = await col('channels/' + ch + '/msgs'), dm = ch.startsWith('dm_') && ch.split('_').includes(uid); for (const m of ms) if (dm || m.uid === uid) await del(`channels/${ch}/msgs/${m.id}`); if (dm) await del('channels/' + ch); }
    await delWhere('diaries', d => d.uid === uid); await delWhere('diarySec', d => d.owner === uid);
    await delWhere('notes', d => d.uid === uid); await delWhere('newsReq', d => d.by === uid);
    await delWhere('guestbook', d => d.uid === uid || d.owner === uid); await delWhere('roomLikes', d => d.uid === uid || d.owner === uid);
    await delWhere('bookings', d => d.uid === uid); await delWhere('auctions', d => d.seller === uid);
    await delWhere('wear', d => d.by === uid && d.kind === 'pl'); await delWhere('furn', d => d.by === uid && d.kind === 'pl');
    for (const g of await col('giftbox/' + uid + '/in')) await del(`giftbox/${uid}/in/${g.id}`);
    for (const t of await col('thefts/' + uid + '/log')) await del(`thefts/${uid}/log/${t.id}`);
    for (const it of await col('items')) if (it.owner === uid) { try { await B.update('items/' + it.id, { owner: '', ownerName: '' }); } catch (e) { fail++; } }
    for (const s of (typeof SESS !== 'undefined' ? SESS : [])) if (s.rsvp && s.rsvp[uid]) { const r = Object.assign({}, s.rsvp); delete r[uid]; try { await B.update('sessions/' + s.id, { rsvp: r }); } catch (e) {} }
    for (const p of ['boards/', 'calls/', 'avpos/', 'curt/', 'pushSubs/', 'progress/', 'users/']) await del(p + uid);
  } catch (e) { fail++; }
  toast(fail ? `${nm} 삭제: ${fail}개 실패 (Firebase 규칙 확인)` : `${nm} 삭제 완료`); render();
}
async function kdResetAll() {
  if (prompt('모든 플레이어 진행을 초기화. 계속하려면 "초기화"라고 적어 주세요.') !== '초기화') return toast('취소했어요');
  let ok = 0; for (const { u } of dataPlayers()) { try { await B.set('progress/' + u.id, { reset: Date.now() }); ok++; } catch (e) {} }
  toast(`${ok}명의 진행을 초기화했어요`);
}
const BK_COLS = ['users', 'progress', 'items', 'itemDefs', 'recipes', 'bookings', 'queue', 'notes', 'sched', 'public', 'settings', 'channels', 'roomLikes', 'guestbook', 'stand', 'sheet', 'meet', 'msgTrash'];
/* 대시보드: 마지막 백업이 7일 넘었으면 알림 (「나중에」는 이 기기에서 하루 숨김) */
function kdBackupHint() {
  if (!IS_ADMIN || !BK_AT_OK || (BK_AT && Date.now() - BK_AT < 7 * 864e5)) return '';
  try { if (Date.now() - (+localStorage.getItem('peccata_bkhide') || 0) < 864e5) return ''; } catch (e) {}
  return `<div class="panel" style="border-color:var(--gold)"><b>💾 ${BK_AT ? `마지막 백업이 ${Math.floor((Date.now() - BK_AT) / 864e5)}일 전이에요` : '아직 백업한 기록이 없어요'}</b><div class="row" style="gap:6px;margin-top:8px"><button class="sm primary" onclick="kdBackup()">⬇ 지금 백업</button><button class="sm" onclick="try{localStorage.setItem('peccata_bkhide',Date.now())}catch(e){};render()">나중에</button></div></div>`;
}
async function kdBackup() {
  const cols = BK_COLS.concat($('#bkMap') && $('#bkMap').checked ? ['maps', 'mapchunks', 'assets', 'standimg'] : []), out = { app: 'peccata', ver: 1, at: Date.now(), cols: {} }, bad = [];
  toast('백업을 모으는 중…');
  for (const c of cols) { try { out.cols[c] = (await B.getCol(c)).map(d => { const { id, ...rest } = d; return { id, d: rest }; }); } catch (e) { out.cols[c] = []; bad.push(c); } }
  Object.assign(out.cols, await chatDumpCols(await kdAllChans()));   // 채팅 메시지 (채널마다)
  const blob = new Blob([JSON.stringify(out)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `peccata-backup-${kstDate()}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  if (bad.length) return toast(`⚠ 일부를 읽지 못한 백업이에요 (${bad.join(', ')}). 잠시 뒤 다시 받아 주세요`);
  toast(`백업을 내려받았어요 (${Object.values(out.cols).reduce((s, l) => s + l.length, 0)}개)`);
  BK_AT = Date.now(); try { await B.set('settings/game', { bkAt: BK_AT }, true); } catch (e) {} render();
}
function kdRestorePick() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; let data; try { data = JSON.parse(await f.text()); } catch (e) { return toast('백업 파일을 읽지 못했어요'); }
    if (!data || data.app !== 'peccata' || !data.cols) return toast('저택 백업 파일이 아님');
    const n = Object.values(data.cols).reduce((s, l) => s + l.length, 0);
    if (prompt(`${fmtT(data.at)}에 만든 백업(${n}개)으로 덮어써요. 계속하려면 "복원"이라고 적어 주세요.`) !== '복원') return toast('취소했어요');
    let ok = 0, bad = 0; toast('복원하는 중…');
    for (const [c, list] of Object.entries(data.cols)) for (const { id, d } of list) { try { await B.set(c + '/' + id, d); ok++; } catch (e) { bad++; } }
    toast(`복원했어요: ${ok}개${bad ? ` (${bad}개는 권한이 없어 건너뛰었어요)` : ''}`); };
  inp.click();
}

/* 채팅 초기화: 고른 채널의 메시지를 모두 지움 (채널 자체 · 설정은 그대로) */
function kdChatChans() {
  const L = [['rp', '# 메인'], ['ooc', '# 잡담'], ['meet', '# 회의실']];
  if (typeof CH !== 'undefined') Object.values(CH.meta || {}).filter(c => c.type === 'secret').forEach(c => L.push([c.id, '# ' + (c.name || c.id)]));
  L.push(['__dm', '✉ 지난 1:1 대화 전부']);
  return L;
}
function kdChatResetHtml() {
  return `<div class="panel"><h2>💬 채팅 초기화</h2><p class="muted">고른 채널의 메시지를 모두 지워요. 채널 · 비밀 채널 멤버 · 잠금 설정은 그대로예요. 남겨 둘 대화는 먼저 채팅 위 「로그」로 받아 두세요.</p>
   <div class="toggles" id="kdChatSel" style="margin:6px 0">${kdChatChans().map(([id, n]) => `<label class="sm" style="display:inline-flex;gap:4px;align-items:center;padding:4px 8px;border:1px solid var(--line);border-radius:6px;cursor:pointer"><input type="checkbox" value="${id}" style="width:auto"> ${esc(n)}</label>`).join('')}</div>
   <div class="row" style="gap:6px;flex-wrap:wrap"><button onclick="kdChatLogAll()">📄 모든 채팅 로그 내려받기 (.txt)</button><button onclick="kdChatReset()" style="border-color:#a44;color:#f99">고른 채팅 초기화</button></div></div>
  ${kdTrashHtml()}`;
}
async function kdChatReset() {
  const sel = [...document.querySelectorAll('#kdChatSel input:checked')].map(x => x.value); if (!sel.length) return toast('초기화할 채널을 골라 주세요');
  let chans = sel.filter(x => x !== '__dm');
  if (sel.includes('__dm')) { const ids = new Set(); (USERS || []).forEach(a => (USERS || []).forEach(b => { if (a.id < b.id) ids.add('dm_' + a.id + '_' + b.id); })); if (typeof CH !== 'undefined') Object.keys(CH.msgs || {}).filter(k => k.startsWith('dm_')).forEach(k => ids.add(k)); chans = chans.concat([...ids]); }
  if (prompt(`고른 채팅의 메시지를 모두 지워요. 지우기 전에 그 채팅의 백업 파일(복원용 .json)과 읽기용 로그(.txt)를 자동으로 내려받아요.\n계속하려면 "초기화"라고 적어 주세요.`) !== '초기화') return toast('취소했어요');
  try { const cols = await chatDumpCols(chans), n0 = Object.values(cols).reduce((a, l) => a + l.length, 0); if (n0) { kdDownload(`peccata-chat-backup-${kstDate()}.json`, JSON.stringify({ app: 'peccata', ver: 1, at: Date.now(), cols }), 'application/json'); setTimeout(() => kdDownload(`peccata-chat-log-${kstDate()}.txt`, chatDumpText(cols), 'text/plain'), 600); } }
  catch (e) { if (!confirm('백업 파일을 만들지 못했어요. 그래도 지울까요?')) return; }
  let n = 0;
  for (const ch of chans) {
    let l = []; try { l = await B.getCol('channels/' + ch + '/msgs'); } catch (e) { continue; }
    for (let i = 0; i < l.length; i += 400) { const ops = l.slice(i, i + 400).map(m => ({ op: 'del', path: 'channels/' + ch + '/msgs/' + m.id })); try { await B.batch(ops); n += ops.length; } catch (e) { toast('일부를 지우지 못했어요: ' + (e.code || e.message)); } }
  }
  toast(`메시지 ${n}개를 지웠어요`); render();
}

/* ---------- 채팅 로그 지키기 ---------- */
function kdDownload(name, text, type) { const blob = new Blob([text], { type: (type || 'text/plain') + ';charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
/* 모든 채널 id (공개 · 비밀 · 회의실 · 귓속말) */
async function kdAllChans() {
  const ids = new Set(['rp', 'ooc', 'meet']); try { (await B.getCol('channels')).forEach(c => ids.add(c.id)); } catch (e) {}
  (USERS || []).forEach(a => (USERS || []).forEach(b => { if (a.id < b.id) ids.add('dm_' + a.id + '_' + b.id); }));
  if (typeof CH !== 'undefined') Object.keys(CH.msgs || {}).forEach(k => ids.add(k));
  return [...ids];
}
async function chatDumpCols(chans) { const cols = {}; for (const ch of chans) { try { const l = await B.getCol('channels/' + ch + '/msgs'); if (l && l.length) cols['channels/' + ch + '/msgs'] = l.sort((a, b) => (a.at || 0) - (b.at || 0)).map(d => { const { id, ...rest } = d; return { id, d: rest }; }); } catch (e) {} } return cols; }
function chatDumpText(cols) {
  const nm = ch => ch.startsWith('dm_') ? '✉ ' + ch.slice(3).split('_').map(u => { const x = (USERS || []).find(y => y.id === u); return x ? (x.name || u) : u; }).join(' · ') : '# ' + (typeof chanTitle === 'function' ? chanTitle(ch) : ch);
  return Object.entries(cols).map(([path, l]) => { const ch = path.split('/')[1]; return `===== ${nm(ch)} (${l.length}) =====\n` + l.map(({ d: m }) => { const sp = typeof speakerOf === 'function' ? speakerOf(m) : { name: m.pname || '' }, dc = m.dice ? ` 🎲 ${m.dice.expr} → ${m.dice.total}${m.dice.res ? ' (' + m.dice.res + ')' : ''}` : '';
    return `[${new Date(m.at || 0).toLocaleString('ko-KR')}] ${m.kind === 'narr' ? '[KP] ' : m.kind === 'ooc' ? '[잡담] ' + sp.name + ': ' : sp.name + ': '}${m.text || ''}${m.img ? ' [이미지]' : ''}${dc}`; }).join('\n'); }).join('\n\n');
}
async function kdChatLogAll() { toast('로그를 모으는 중…'); const cols = await chatDumpCols(await kdAllChans()); if (!Object.keys(cols).length) return toast('채팅이 없어요'); kdDownload(`peccata-chat-log-${kstDate()}.txt`, chatDumpText(cols), 'text/plain'); toast('채팅 로그를 내려받았어요'); }
/* 지운 메시지 (휴지통): KP만 보고 되살리기 · 완전히 지우기 */
let KD_TRASH = null;
async function kdTrashLoad() { try { KD_TRASH = (await B.getCol('msgTrash')).sort((a, b) => (b.delAt || 0) - (a.delAt || 0)); } catch (e) { KD_TRASH = []; toast('휴지통을 읽지 못했어요 (규칙을 게시했는지 확인)'); } render(); }
function kdTrashHtml() {
  const l = KD_TRASH;
  return `<div class="panel"><h2>🗑 지운 메시지</h2><p class="muted">채팅에서 지운 메시지는 화면에선 사라지지만 여기 남아서 되살릴 수 있어요. (KP만 보여요)</p>
   ${l === null ? '<button onclick="kdTrashLoad()">휴지통 열기</button>' : !l.length ? '<p class="muted">비어 있어요.</p>' : `<div style="max-height:260px;overflow:auto;display:flex;flex-direction:column;gap:4px">${l.slice(0, 80).map(m => { const sp = typeof speakerOf === 'function' ? speakerOf(m) : { name: '' };
     return `<div class="row" style="gap:6px;align-items:center;background:var(--inbg);border-radius:6px;padding:4px 8px;font-size:.85rem"><span style="flex:1;min-width:0"><b>${esc(sp.name)}</b> <span class="muted">${esc(typeof chanTitle === 'function' && !String(m.ch).startsWith('dm_') ? '# ' + chanTitle(m.ch) : '✉ 귓속말')} · ${new Date(m.at || 0).toLocaleString('ko-KR')}</span><br>${esc(String(m.text || (m.img ? '[이미지]' : m.dice ? '🎲 ' + m.dice.expr : '')).slice(0, 120))}</span><button class="sm" onclick="kdTrashRestore('${m.id}')">되살리기</button><button class="sm danger" onclick="kdTrashDel('${m.id}')">✕</button></div>`; }).join('')}</div>
     <div class="row" style="gap:6px;margin-top:6px"><button class="sm" onclick="kdTrashLoad()">새로고침</button><button class="sm danger" onclick="kdTrashEmpty()">휴지통 비우기</button></div>`}</div>`;
}
async function kdTrashRestore(id) { const m = (KD_TRASH || []).find(x => x.id === id); if (!m) return; const { id: _i, ch, mid, delAt, delBy, ...d } = m;
  try { await B.set('channels/' + ch + '/msgs/' + (mid || id), d); await B.del('msgTrash/' + id); KD_TRASH = KD_TRASH.filter(x => x.id !== id); toast('되살렸어요'); render(); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function kdTrashDel(id) { try { await B.del('msgTrash/' + id); KD_TRASH = KD_TRASH.filter(x => x.id !== id); render(); } catch (e) { toast('실패: ' + (e.code || e.message)); } }
async function kdTrashEmpty() { if (!confirm('휴지통의 메시지를 모두 완전히 지울까요?')) return; const l = KD_TRASH || []; for (let i = 0; i < l.length; i += 400) { try { await B.batch(l.slice(i, i + 400).map(m => ({ op: 'del', path: 'msgTrash/' + m.id }))); } catch (e) {} } KD_TRASH = []; render(); }
