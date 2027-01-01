/* =========================================================
   숲속 저택 — 채팅 (메인 · 잡담 · 회의실 · KP가 만든 탭 · 보관함)
   index.html의 전역(B, ME, PROF, USERS, IS_ADMIN ...)을 사용.
   ========================================================= */
const CHAT_LIMIT = 60;   // 처음 받는 말 수. 더 예전 말은 맨 위 「이전 대화 보기」로 (한 번에 CHAT_MORE개)
const CHAT_MORE = 150;
const CH = {};
let PORTRAITS = { portraits: {}, tokens: {} };
function chatReset() {
  Object.assign(CH, { metaOk: false, inv: false, cur: 'rp', msgs: {}, meta: {}, subs: {}, metaSubs: {}, draft: {}, kind: 'ic', speaker: 'narr',
    edit: null, sel: null, stick: true, atBottom: true, scroll: 0, idx: [], idxHo: null, idxUnsub: null,
    pendingImg: '', diceOpen: false, lastLock: null, defaultsDone: false, sheetOpen: false });
  try { CH.dockOpen = localStorage.getItem('peccata_dock') !== '0'; } catch (e) { CH.dockOpen = true; }
}
chatReset();

const dmId = (a, b) => 'dm_' + [a, b].sort().join('_');
const dmOther = id => id.split('_').slice(1).find(x => x !== ME.uid);
const isDm = id => String(id).startsWith('dm_');
const chanArch = id => isDm(id) ? '지난 1:1 대화' : (CH.meta[id] && CH.meta[id].arch) || '';   // 들어 있는 폴더 이름 (없으면 "")
const chanShut = (id = CH.cur) => !!chanArch(id) || (isLocked(id) && !IS_ADMIN);   // 말할 수 없는 탭
const rnd = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const ymdhm = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getFullYear() % 100)}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${hhmm(t)}`; };   // 채팅 시간: yy/mm/dd hh:mm
const dayLb = t => { const d = new Date(t); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
const fullTime = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${hhmm(t)}`; };
function readMap() { try { return JSON.parse(localStorage.getItem('peccata_read_' + (ME && ME.uid)) || '{}'); } catch (e) { return {}; } }
function setRead(ch, t) { const m = readMap(); if ((m[ch] || 0) >= t) return; m[ch] = t; try { localStorage.setItem('peccata_read_' + ME.uid, JSON.stringify(m)); } catch (e) {} }

/* ---------- 구독 ---------- */
function chatOnAuth(u) {
  chatReset();
  unmountChatDock();
  if (!u) return;
  mountChatDock();
  unsubs.push(B.onDoc('assets/portraits', d => { PORTRAITS = d || { portraits: {}, tokens: {} }; chatData(); }));
  ['rp', 'ooc', 'meet'].forEach(id => { metaSub(id); chanSub(id); });
  JNL = []; if (IS_ADMIN) jnSub();
  if (IS_ADMIN) {
    unsubs.push(B.onCol('channels', l => {
      Object.keys(CH.meta).forEach(k => { if (!l.find(c => c.id === k)) chanDrop(k); });
      l.forEach(c => { const was = CH.meta[c.id]; CH.meta[c.id] = c; invMoved(c.id, was, c); if (c.type === 'secret' && !c.arch) chanSub(c.id); });
      if (!CH.defaultsDone) {
        CH.defaultsDone = true;
        if (!l.find(c => c.id === 'rp')) B.set('channels/rp', { name: '메인', type: 'public', locked: false, at: Date.now() });
        if (!l.find(c => c.id === 'ooc')) B.set('channels/ooc', { name: '잡담', type: 'ooc', locked: false, at: Date.now() });
        if (!l.find(c => c.id === 'meet')) B.set('channels/meet', { name: '회의실', type: 'public', locked: false, at: Date.now() });
      }
      CH.metaOk = true; invSyncSoon(); chatData();
    }));
  }
  chatOnUsers(); chatOnProf();
}
function chatOnUsers() { if (!ME) return; renderChatParts(); }   // 1:1 대화는 보관함에서 열 때만 불러옴
function chatInputSoft() { if (typeof invPaint === 'function') invPaint(); const a = document.activeElement; if (a && a.closest && a.closest('#chatIn')) return; const el = $('#chatIn'); if (el && el._h === chatInputHtml()) return; refreshInput(); }
function chatOnProf() {
  if (ME && PROF) chatInputSoft();
  if (!ME || IS_ADMIN || !PROF) return;
  const ho = PROF.ho || '';
  if (ho === CH.idxHo) return;
  CH.idxHo = ho;
  if (CH.idxUnsub) { CH.idxUnsub(); CH.idxUnsub = null; }
  CH.idx = [];
  if (!ho) return;
  CH.idxUnsub = B.onDoc('chatIndex/' + ho, d => { const ids = (d && d.ids) || []; CH.idx.filter(id => !ids.includes(id)).forEach(id => { chanDrop(id); delete CH.metaSubs[id]; }); CH.idx = ids; CH.idx.forEach(metaSub); chatData(); });
  unsubs.push(() => { if (CH.idxUnsub) CH.idxUnsub(); });
}
/* 지워졌거나 더는 내가 없는 탭 */
function chanDrop(id) { if (!CH.meta[id]) return; delete CH.meta[id]; if (CH.off1 && CH.off1[id]) { CH.off1[id](); delete CH.off1[id]; } delete CH.subs[id]; delete CH.msgs[id]; if (CH.cur === id) setTimeout(() => { if (CH.cur === id) openChan('rp'); }, 60); }
function metaSub(id) {
  if (CH.metaSubs[id]) return; CH.metaSubs[id] = 1;
  unsubs.push(B.onDoc('channels/' + id, d => { if (d) { const was = CH.meta[id]; CH.meta[id] = { id, ...d }; if (!d.arch) chanSub(id); if (!IS_ADMIN) invMoved(id, was, d); } else if (!IS_ADMIN) chanDrop(id); chatData(); vaultSoft(); }));
}
function chanSub(id) {
  if (CH.subs[id]) return; CH.subs[id] = 1;
  const at = () => { let first = true; const old = (CH.off1 = CH.off1 || {})[id], un = B.onQuery('channels/' + id + '/msgs', { orderBy: 'at', limit: (CH.lim = CH.lim || {})[id] || CHAT_LIMIT }, l => {
    if (first) { first = false; if (old) old(); }
    const prev = CH.msgs[id]; CH.msgs[id] = l; newMsgCheck(id, prev, l); chatData(); if (isDm(id)) vaultSoft(); if (id === 'meet' && typeof meetPaint === 'function') meetPaint();
  }); CH.off1[id] = un; };
  (CH.resub = CH.resub || {})[id] = at; at();
  unsubs.push(() => { if (CH.off1[id]) { CH.off1[id](); delete CH.off1[id]; } CH.lim = {}; });
}
function chanMore() { const id = CH.cur, el = $('#chatLog'); if (!CH.resub || !CH.resub[id]) return; CH.lim[id] = (CH.lim[id] || CHAT_LIMIT) + CHAT_MORE; CH.keepY = el ? { id, n: (CH.msgs[id] || []).length, y: el.scrollHeight - el.scrollTop } : null; const b = $('#chatLog .chmore'); if (b) { b.disabled = true; b.textContent = '불러오는 중…'; } CH.resub[id](); }
function newMsgCheck(id, prev, l) {
  if (!prev) return; const since = prev.length ? prev[0].at || 0 : 0;   // 「이전 대화 보기」로 온 예전 말은 새 말이 아님
  const viewing = chatVisible() && CH.cur === id;
  const had = new Set(prev.map(p => p.id)); l.filter(m => m.uid !== ME.uid && !m.deleted && !had.has(m.id) && (m.at || 0) >= since).forEach(m => {
    if (typeof sfx === 'function') sfx('pop');
    if (viewing) return;
    const me = (m.mentions || []).includes(ME.uid), dm = id.startsWith('dm_');
    if (me || dm) toast(`💬 ${dm ? '귓속말' : chanTitle(id)} · ${speakerOf(m).name}: ${(m.text || (m.dice ? '🎲' : '🖼')).slice(0, 40)}`);
  });
}
function chatData() { if (!chatData.t) chatData.t = setTimeout(() => { chatData.t = 0; renderChatParts(); }, 16); }   // 한꺼번에 온 소식은 한 번에 그림
/* 접속 신호만 바뀌었을 때: 위 참여자 줄 · 초록 점만 */
function chatPresence() { const hd = $('#chatHead'); if (hd) setHtml(hd, chatHeadHtml()); chatDots(); }
function chatDots() { document.querySelectorAll('#chatLog [data-ou]').forEach(e => { const on = isOnline(USERS.find(u => u.id === e.dataset.ou)); if (e.hidden === on) e.hidden = !on; }); }
function setHtml(el, h) { if (el._h === h && el.firstChild) return; el._h = h; el.innerHTML = h; }
/* 서버 시각과의 차이: 기기 시계가 빠르면 내 말이 맨 아래에 붙어 있다가 나중에야 올라가고, 느리면 남의 말 위로 끼어들어서 맞춰 줌 */
let CLK = 0;
async function clkSync() {
  try { const a = Date.now(), r = await fetch('manifest.json?clk=' + a, { method: 'HEAD', cache: 'no-store' }), b = Date.now(), d = Date.parse(r.headers.get('date') || ''); if (!d || b - a > 4000) return; const off = d + 500 - (a + b) / 2; CLK = Math.abs(off) < 1500 ? 0 : Math.round(off); } catch (e) {}
}
clkSync(); setInterval(() => { if (!document.hidden) clkSync(); }, 600000);
const srvNow = () => Date.now() + CLK;
function msgAt(ch) { const l = CH.msgs[ch] || [], n = srvNow(), last = l.length ? l[l.length - 1].at || 0 : 0; return last >= n && last - n < 864e5 ? last + 1 : n; }   // 늘 지금 보이는 마지막 말 다음에

/* ---------- 채널 목록 ---------- */
const madeChans = () => IS_ADMIN ? Object.values(CH.meta).filter(c => c.type === 'secret').sort((a, b) => (a.at || 0) - (b.at || 0)).map(c => c.id) : CH.idx.filter(id => CH.meta[id]);
function chanList() {
  const L = ['rp', 'ooc', 'meet'].filter(id => (IS_ADMIN || !chanOff(id)) && !chanArch(id)).map(id => ({ id, sec: '채널' }));   // KP가 숨긴 탭은 PL에게 안 보임
  madeChans().filter(id => !chanArch(id)).forEach(id => L.push({ id, sec: '비밀' }));
  if (chanArch(CH.cur)) L.push({ id: CH.cur, sec: '보관' });   // 보관함에서 꺼내 보는 중
  return L;
}
function chanTitle(id) {
  if (id.startsWith('dm_')) { const u = userOf(dmOther(id)); return u ? (isAdminEmail(u.email) ? 'KP · ' : '') + uname(u) + (u.ho ? ` (${cname(u.ho)})` : '') : '귓속말'; }
  const m = CH.meta[id]; if (m && m.name) return ({ 'RP': '메인', '잡담 (OOC)': '잡담' })[m.name] || m.name;   // 예전 기본 이름은 새 이름으로
  return id === 'rp' ? '메인' : id === 'ooc' ? '잡담' : id === 'meet' ? '회의실' : '…';
}
const chanOff = id => !!(CH.meta[id] && CH.meta[id].off);
async function chanOffToggle(id) { try { await B.update('channels/' + id, { off: !chanOff(id) }); } catch (e) { try { await B.set('channels/' + id, { off: !chanOff(id) }, true); } catch (e2) { toast('실패: ' + (e2.code || e2.message)); } } }
const isLocked = (id = CH.cur) => !!(CH.meta[id] && CH.meta[id].locked);
function unread(id) {
  const l = CH.msgs[id] || []; let last = null;
  for (let i = l.length - 1; i >= 0; i--) if (l[i].uid !== ME.uid && !l[i].deleted) { last = l[i]; break; }
  return !!last && last.at > (readMap()[id] || 0);
}
function anyUnread() { return !!ME && chanList().some(c => (c.id !== CH.cur || !chatVisible()) && unread(c.id)); }
function chatBadge() { return anyUnread() ? ' <span class="dot"></span>' : ''; }
function chanListHtml(L) {
  if (!IS_ADMIN && chanOff(CH.cur) && !CH.cur.startsWith('dm_')) CH.cur = (L[0] || { id: 'rp' }).id;   // 숨겨진 채널을 보고 있었으면 옮김
  let h = '', sec = '';
  L.forEach(c => {
    if (c.sec !== sec) { sec = c.sec; }
    const icon = c.sec === '보관' ? '📁 ' : '# ';
    h += `<button class="chan ${c.id === CH.cur ? 'on' : ''}" onclick="openChan('${c.id}')">${icon}${esc(chanTitle(c.id))}${isLocked(c.id) ? ' 🔒' : ''}${IS_ADMIN && chanOff(c.id) ? ' 🙈' : ''}${c.id !== CH.cur && unread(c.id) ? '<span class="dot"></span>' : ''}</button>`;
  });
  if (IS_ADMIN) h += `<button class="chan add" onclick="chanEdit()">＋ 탭 만들기</button>`;
  h += `<button class="chan add" onclick="vaultOpen()">📁 보관함</button>`;
  return h;
}
function chatHeadHtml() {
  const id = CH.cur, m = CH.meta[id];
  let info = '';
  if (chanArch(id)) info = `보관함 · ${chanArch(id)} (읽기만 할 수 있어요)`;
  else if (m && m.type === 'secret') info = '참여: ' + (m.members || []).map(cname).join(', ') + ' · KP';
  else if (id === 'ooc') info = '캐릭터 밖 잡담 채널';
  else if (id === 'meet') info = '회의실 대화 · 저택의 회의실 화면에서 스탠딩과 함께 보여요';
  else info = '';
  const mem = typeof isOnline === 'function' ? chanMemberUids(id).map(u => USERS.find(x => x.id === u)).filter(u => u && (u.ho || isAdminEmail(u.email))).sort((a, b) => isOnline(b) - isOnline(a)) : [];
  const who = mem.length ? `<div style="font-size:.8rem;margin-top:2px">${mem.map(u => `<span style="display:inline-block;white-space:nowrap;margin-right:6px;${isOnline(u) ? '' : 'opacity:.5'}"><span class="odot${isOnline(u) ? '' : ' off'}"></span>${esc(u.ho ? cname(u.ho) : uname(u))}</span>`).join('')}</div>` : '';
  return `<div><b>${esc(chanTitle(id))}</b>${isLocked() ? ' <span class="badge rejected">🔒 잠김</span>' : ''}${info ? `<div class="muted" style="font-size:.84rem">${esc(info)}</div>` : ''}${who}</div>
   <div class="row" style="flex:0 0 auto;gap:5px">${IS_ADMIN && !isDm(id) && id !== 'meet' ? (chanArch(id) ? `<button class="sm primary" onclick="chanUnarch('${id}')">꺼내기</button>` : `<button class="sm" title="폴더에 넣어 보관하기" onclick="chanArchAsk('${id}')">📁 보관</button>`) : ''}${IS_ADMIN && !chanArch(id) ? `<button class="sm" onclick="toggleLock('${id}')">${isLocked() ? '🔓 잠금 해제' : '🔒 잠그기'}</button>` : ''}
   ${IS_ADMIN && m && m.type === 'secret' ? `<button class="sm" onclick="chanEdit('${id}')">⚙</button>` : ''}${IS_ADMIN && ['rp', 'ooc', 'meet'].includes(id) ? `<button class="sm" title="PL 채팅 탭에 보이기 · 숨기기" onclick="chanOffToggle('${id}')">${chanOff(id) ? '🙈 숨김' : '👁 보임'}</button>` : ''}${IS_ADMIN && (CH.msgs[id] || []).some(x => x.deleted) ? `<button class="sm" title="예전에 남은 '삭제된 메시지' 기록을 모두 지워요" onclick="purgeDeleted('${id}')">🧹 삭제 기록</button>` : ''}<button class="sm" onclick="exportLog()">로그</button></div>`;
}

/* ---------- 도킹 패널 (PC: 오른쪽 상시 / 폰: 💬 버튼) ---------- */
const DESK_MIN = 1000;
const isDesk = () => window.innerWidth >= DESK_MIN;
const chatReady = () => !!(ME && PROF && (IS_ADMIN || PROF.ho));
function chatVisible() {
  if (!chatReady() || document.hidden) return false;
  return isDesk() ? CH.dockOpen : CH.sheetOpen;
}
function layoutDock() {
  const b = document.body, ready = chatReady(), desk = isDesk();
  b.classList.toggle('chat-on', ready);
  b.classList.toggle('dock-desk', desk);
  b.classList.toggle('dock-mob', !desk);
  b.classList.toggle('dock-open', ready && desk && CH.dockOpen);
  b.classList.toggle('sheet-open', ready && !desk && CH.sheetOpen);
  const dot = ready && anyUnread() ? '<span class="dot"></span>' : '';
  const f = $('#chatFab'); if (f) setHtml(f, '💬' + dot);
  const t = $('#dockTab'); if (t) setHtml(t, '💬<br>채<br>팅' + dot);
}
window.addEventListener('resize', () => { if (ME) { layoutDock(); if (chatVisible()) renderChatLog(); } });
function mountChatDock() {
  if ($('#chatDock')) return;
  const d = document.createElement('div'); d.id = 'chatDock';
  d.innerHTML = `<div class="dockhead"><b>💬 채팅</b><button class="sm" onclick="closeDock()" title="접기">✕</button></div>
    <div id="invBar"></div><div class="chanrow" id="chanList"></div><div class="chathead" id="chatHead"></div><div id="chatLog"></div><div class="chatin" id="chatIn"></div>`;
  document.body.appendChild(d);
  const f = document.createElement('button'); f.id = 'chatFab'; f.onclick = openDock; document.body.appendChild(f);
  const t = document.createElement('button'); t.id = 'dockTab'; t.onclick = openDock; document.body.appendChild(t);
  renderChatParts(); refreshInput();
}
function unmountChatDock() {
  ['chatDock', 'chatFab', 'dockTab'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); });
  document.body.classList.remove('inv-on', 'chat-on', 'dock-open', 'sheet-open');
}
function openDock() {
  if (isDesk()) { CH.dockOpen = true; try { localStorage.setItem('peccata_dock', '1'); } catch (e) {} }
  else CH.sheetOpen = true;
  CH.stick = true; layoutDock(); renderChatParts();
}
function closeDock() {
  if (isDesk()) { CH.dockOpen = false; try { localStorage.setItem('peccata_dock', '0'); } catch (e) {} }
  else CH.sheetOpen = false;
  layoutDock();
}
function renderChatParts() {
  if (!$('#chatDock')) return; if (typeof invPaint === 'function') invPaint();
  const cl = $('#chanList'); if (cl) setHtml(cl, chanListHtml(chanList()));
  const hd = $('#chatHead'); if (hd) setHtml(hd, chatHeadHtml());
  renderChatLog();
  const lk = chanShut() + '|' + isLocked(); if (CH.lastLock !== lk) { CH.lastLock = lk; refreshInput(); }
  layoutDock();
}
function openChan(id) {
  const ta = $('#chatText'); if (ta) CH.draft[CH.cur] = ta.value;
  if (!CH.subs[id] && (isDm(id) || CH.meta[id])) chanSub(id);
  CH.cur = id; CH.sel = null; CH.edit = null; CH.stick = true; CH.atBottom = true; CH.diceOpen = false; CH.pendingImg = '';
  if (!IS_ADMIN) CH.kind = id === 'ooc' ? 'ooc' : 'ic';
  const el = $('#chatLog'); if (el) delete el.dataset.init;
  renderChatParts(); refreshInput();
}

/* ---------- 메시지 표시 ---------- */
let MNL = null;
function mentionNames() {
  if (MNL) return MNL;
  const s = new Set(['모두']);
  USERS.forEach(u => { if (u.name) s.add(u.name); if (u.ho) s.add(cname(u.ho)); });
  ALLC.forEach(c => s.add(cname(c)));
  setTimeout(() => { MNL = null; }, 0); return MNL = [...s].filter(Boolean).sort((a, b) => b.length - a.length);
}
function fmtText(t) {
  let h = esc(t);
  h = h.replace(/(\([^()\n]*\)|（[^（）\n]*）|\*[^*\n]+\*)/g, '<span class="paren">$1</span>');
  mentionNames().forEach(n => { const e = '@' + esc(n); if (h.includes(e)) h = h.split(e).join(`<span class="mention">${e}</span>`); });
  return h.replace(/\n/g, '<br>');
}
function speakerOf(m) {
  if (m.jn) return { name: m.jn, sub: '' };   // 저널 화자
  if (m.kind === 'narr') return { name: 'KP', sub: '나레이션' };
  if (m.kind === 'ooc') return { name: m.pname || '?', sub: '' };   // OOC 표기 없음 (인장으로 구분)
  return { name: cname(m.code), sub: m.pname || '' };
}
/* KP가 「이탈 공개」한 캐릭터: 탈락 그림(code~dep)이 있으면 그것, 없으면 원래 그림을 흑백으로 */
function charGone(code) { return !!(code && typeof PUB !== 'undefined' && PUB && PUB.dep && PUB.dep[code] && PUB.dep[code].shown); }
function charImgOf(code, ex) {
  if (!code) return '';
  if (typeof standFace === 'function' && !charGone(code)) { const f = standFace(code, ex); if (f) return f; }   // 스탠딩 얼굴이 있으면 그것
  if (charGone(code)) { const d = (typeof standDeadFace === 'function' && standDeadFace(code)) || (PORTRAITS.tokens || {})[code + '~dep'] || (PORTRAITS.portraits || {})[code + '~dep']; if (d) return d; }   // 이탈: 스탠딩 「사망」 표정 → 탈락 그림
  const u = USERS.find(x => x.ho === code && x.charImg);
  return (u && u.charImg) || (PORTRAITS.tokens || {})[code] || (PORTRAITS.portraits || {})[code] || '';
}
function avatarHtml(code, name, uid, ex, pic) {
  const src = pic || (code ? charImgOf(code, ex) : (uid && (userOf(uid) || {}).avatar) || '');
  const gray = code && charGone(code) && !((typeof standDeadId === 'function' && standDeadId(code)) || (PORTRAITS.tokens || {})[code + '~dep'] || (PORTRAITS.portraits || {})[code + '~dep']);
  return src ? `<img src="${picUrl(src)}" alt=""${gray ? ' style="filter:grayscale(1) brightness(.7)"' : ''}>` : esc((name || '?').slice(0, 1));
}
function diceHtml(d) {
  const det = (d.terms || []).map(x => x.rolls ? `${esc(x.t)}[${x.rolls.join(',')}]` : esc(x.t)).join(' ');
  return `<div class="dice ${d.cls || ''}"><div class="muted" style="font-size:.84rem">🎲 ${esc(d.expr)}${d.skill != null ? ` · 기능치 ${d.skill}` : ''}</div>
    <div><b class="dtot">${d.total}</b> <span class="muted" style="font-size:.85rem">${det}</span>${d.res ? ` <span class="dres">${esc(d.res)}</span>` : ''}</div></div>`;
}
function msgHtml(m, prev) {
  if (m.deleted) return `<div class="msg sys"><span class="muted" style="font-size:.85rem">삭제된 메시지 · ${hhmm(m.at)}</span></div>`;
  const sp = speakerOf(m), mine = m.uid === ME.uid, sel = CH.sel === m.id;
  const body = `${m.text ? `<div class="tx">${fmtText(m.text)}</div>` : ''}${m.img ? `<img class="mimg" src="${picUrl(m.img)}" alt="" onclick="event.stopPropagation();viewImg('${m.id}')">` : ''}${m.dice ? diceHtml(m.dice) : ''}`;
  const acts = sel && (mine || IS_ADMIN) ? `<div class="macts">${mine && m.text && !m.dice ? `<button class="sm" onclick="event.stopPropagation();editMsg('${m.id}')">수정</button>` : ''}<button class="sm danger" onclick="event.stopPropagation();delMsg('${m.id}')">삭제</button></div>` : '';
  const time = `<span class="mt" title="${ymdhm(m.at)}">${hhmm(m.at)}${m.edited ? ' · 수정됨' : ''}</span>`;
  const tome = (m.mentions || []).includes(ME.uid) ? ' tome' : '';
  if (m.kind === 'narr') return `<div class="msg narr${tome}" onclick="selMsg('${m.id}')"><div class="nb">${body}${sel ? `<div>${time}</div>` : ''}${acts}</div></div>`;
  const grouped = prev && !prev.deleted && prev.kind !== 'narr' && prev.uid === m.uid && prev.code === m.code && (prev.jn || '') === (m.jn || '') && prev.kind === m.kind && (prev.ex || '') === (m.ex || '') && m.at - prev.at < 180000;
  const mname = m.jn ? m.jn : m.kind === 'ic' ? cname(m.code) : (m.pname || '');
  return `<div class="msg ${m.kind}${mine ? ' mine' : ''}${grouped ? ' grp' : ''}${tome}" onclick="selMsg('${m.id}')">
    <div class="av">${grouped ? '' : avatarHtml(m.kind === 'ic' ? m.code : '', sp.name, m.kind === 'ooc' ? m.uid : '', m.ex, m.ja)}</div>
    <div class="mb">${grouped ? '' : `<div class="nm"><span onclick="event.stopPropagation();mentionInsert(${JSON.stringify(mname).replace(/"/g, '&quot;')})">${esc(sp.name)}</span>${m.jn ? '' : `<span class="odot" data-ou="${m.uid}" title="접속 중" hidden></span>`} <small>${esc(sp.sub)}</small> ${time}</div>`}${body}${grouped && (m.edited || sel) ? time : ''}${acts}</div></div>`;
}
function renderChatLog() {
  const el = $('#chatLog'); if (!el) return;
  if (el.dataset.init && !chatVisible()) return;   // 채팅을 안 보고 있으면 열 때 그림
  const l = (CH.msgs[CH.cur] || []).filter(m => !m.deleted);   // 삭제 표시는 안 보여 줌
  const fresh = !el.dataset.init; el.dataset.init = '1';
  const wasBottom = fresh ? CH.atBottom !== false : (el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  const H = l.map((m, i) => { const d = dayLb(m.at), p = l[i - 1], nd = !p || dayLb(p.at) !== d, h = msgHtml(m, nd ? null : p); return nd ? h.replace('<div class="msg', `<div data-day="${d}" class="msg`) : h; }) /* 날짜는 날이 바뀔 때 한 번만 */, old = el._n || new Map(), N = new Map(), add = [];
  if (fresh || !l.length || !old.size) {   // 처음 · 채널을 옮겼을 때만 통째로
    el.innerHTML = l.length ? H.join('') : '<p class="muted" style="text-align:center;margin-top:30px">아직 대화가 없어요.</p>';
    const k = el.children; l.forEach((m, i) => { N.set(m.id, { h: H[i], n: k[i] }); add.push(k[i]); });
  } else {   // 그 뒤로는 새 말 · 바뀐 말만 (그림이 다시 깜빡이지 않게)
    let cur = el.firstElementChild; if (cur && cur.classList.contains('chmore')) cur = cur.nextElementSibling;
    l.forEach((m, i) => { const o = old.get(m.id); let n; if (o && o.h === H[i] && o.n.parentElement === el) n = o.n; else { const t = document.createElement('template'); t.innerHTML = H[i]; n = t.content.firstElementChild; add.push(n); if (o && o.n.parentElement === el) { if (cur === o.n) cur = cur.nextElementSibling; o.n.remove(); } }
      if (n === cur) cur = cur.nextElementSibling; else el.insertBefore(n, cur); N.set(m.id, { h: H[i], n }); });
    while (cur) { const x = cur.nextElementSibling; cur.remove(); cur = x; }
  }
  el._n = N; chatDots();
  { const raw = (CH.msgs[CH.cur] || []).length, more = raw >= ((CH.lim || {})[CH.cur] || CHAT_LIMIT), b = el.querySelector('.chmore'); if (b && (!more || b.disabled)) b.remove(); if (more && (!b || b.disabled)) el.insertAdjacentHTML('afterbegin', '<button class="sm chmore" onclick="chanMore()">이전 대화 보기</button>'); }
  if (CH.keepY && CH.keepY.id === CH.cur && (CH.msgs[CH.cur] || []).length > CH.keepY.n) { el.scrollTop = el.scrollHeight - CH.keepY.y; CH.keepY = null; CH.atBottom = false; CH.scroll = el.scrollTop; return; }
  const toBottom = () => { el.scrollTop = el.scrollHeight; };
  if (wasBottom || CH.stick) { toBottom(); add.flatMap(x => [...x.querySelectorAll('img')]).forEach(i => i.addEventListener('load', () => { if (CH.atBottom) toBottom(); }, { once: true })); }
  else if (fresh) el.scrollTop = CH.scroll || 0;
  CH.atBottom = wasBottom || CH.stick || (fresh ? el.scrollHeight - el.scrollTop - el.clientHeight < 80 : false); CH.stick = false;
  el.onscroll = () => { CH.scroll = el.scrollTop; CH.atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };
  const last = l[l.length - 1]; if (last && chatVisible()) setRead(CH.cur, last.at);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && ME) renderChatParts(); });
function selMsg(id) { CH.sel = CH.sel === id ? null : id; renderChatLog(); }
function viewImg(id) { const m = (CH.msgs[CH.cur] || []).find(x => x.id === id); if (m && m.img) modal(`<img src="${m.img}" style="width:100%;border-radius:8px"><button style="margin-top:10px;width:100%" onclick="closeModal()">닫기</button>`); }

/* ---------- 입력 ---------- */
function chatInputHtml() {
  if (chanArch(CH.cur)) return `<p class="muted" style="text-align:center;margin:8px 0">보관한 탭이라 읽기만 할 수 있어요. <button class="sm" onclick="vaultOpen()">보관함</button></p>`;
  if (isLocked() && !IS_ADMIN) return `<p class="muted" style="text-align:center;margin:8px 0">🔒 KP가 이 채널을 잠금</p>`;
  const npcOpts = NPC_CODES.map(c => `<option value="${c}" ${CH.speaker === c ? 'selected' : ''}>${esc(cname(c))}</option>`).join('');
  const speaker = IS_ADMIN
    ? `<select class="spk" onchange="if(this.value==='jn+'){this.value=CH.speaker;jnOpen();return}CH.speaker=this.value;refreshInput()"><option value="narr" ${CH.speaker === 'narr' ? 'selected' : ''}>KP 나레이션</option><option value="ooc" ${CH.speaker === 'ooc' ? 'selected' : ''}>KP (잡담)</option>${myHo() ? `<option value="${myHo()}" ${CH.speaker === myHo() ? 'selected' : ''}>${esc(cname(myHo()))} (HO)</option>` : ''}${npcOpts}<optgroup label="저널">${JNL.map(j => `<option value="j:${j.id}" ${CH.speaker === 'j:' + j.id ? 'selected' : ''}>${esc(j.name)}</option>`).join('')}<option value="jn+">＋ 저널 만들기 · 고치기</option></optgroup></select>`
    : `<div class="toggles"><button class="sm ${CH.kind === 'ic' ? 'on' : ''}" onclick="setKind('ic')">${esc(cname(myHo()))}</button><button class="sm ${CH.kind === 'ooc' ? 'on' : ''}" onclick="setKind('ooc')">잡담</button></div>`;
  const dice = CH.diceOpen ? `<div class="dicebar">${['1d100', '1d6', '1d3', '1d4', '1d8', '1d10', '1d20', '2d6', '3d6'].map(e => `<button class="sm" onclick="quickRoll('${e}')">${e}</button>`).join('')}
     <span class="row" style="flex:1 1 180px;gap:4px;flex-wrap:nowrap"><input id="skillIn" inputmode="numeric" placeholder="기능치" style="width:80px;padding:5px 8px" onkeydown="if(event.key==='Enter'){event.preventDefault();skillRoll()}"><button class="sm primary" onclick="skillRoll()">판정</button></span></div>` : '';
  return `${CH.edit ? `<div class="editbar">✏ 메시지 수정 중 <button class="sm" onclick="cancelEdit()">취소</button></div>` : ''}
   ${CH.pendingImg ? `<div class="editbar"><img src="${CH.pendingImg}" style="height:46px;border-radius:4px"> 첨부할 이미지 <button class="sm" onclick="CH.pendingImg='';refreshInput()">✕</button></div>` : ''}
   ${dice}
   <div class="inrow">
    <div class="spkw">${speaker}${typeof shChatBtn === 'function' ? shChatBtn() : ''}</div>
    <textarea id="chatText" rows="1" placeholder="${IS_ADMIN && CH.speaker === 'narr' ? '묘사를 적기' : '메시지 · (괄호)·*별표*는 회색 · /r 2d6 · /cc 65'}" oninput="CH.draft[CH.cur]=this.value;autoGrow(this)" onkeydown="chatKey(event)">${esc(CH.draft[CH.cur] || '')}</textarea>
    ${typeof stBtnHtml === 'function' ? stBtnHtml() : ''}<label class="iconbtn" title="이미지">📷<input type="file" accept="image/*" style="display:none" onchange="chatImg(this)"></label>
    <button class="iconbtn" title="주사위" onclick="CH.diceOpen=!CH.diceOpen;refreshInput()">🎲</button>
    <button class="primary" style="flex:0 0 auto" onclick="chatSend()">${CH.edit ? '수정' : '전송'}</button>
   </div>`;
}
function refreshInput() { const ta = $('#chatText'); if (ta) CH.draft[CH.cur] = ta.value; const el = $('#chatIn'); if (el) { el._h = chatInputHtml(); el.innerHTML = el._h; } const t = $('#chatText'); if (t) autoGrow(t); }
function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }
function setKind(k) { CH.kind = k; refreshInput(); }
function chatKey(e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); chatSend(); } }
function mentionInsert(name) { const t = $('#chatText'); if (!t) return; t.value = (t.value ? t.value.replace(/\s*$/, ' ') : '') + '@' + name + ' '; CH.draft[CH.cur] = t.value; t.focus(); }
async function chatImg(inp) {
  const f = inp.files[0]; if (!f) return;
  const d = (typeof gifMaybe === 'function' && await gifMaybe(f, 480, 560000)) || await compressImage(await readFile(f), 1000, .72);
  if (!d) return toast('이미지를 읽지 못했어요');
  if (d.length > 900000) return toast('이미지가 너무 커요');
  CH.pendingImg = d; refreshInput();
}
function cancelEdit() { CH.edit = null; const ta = $('#chatText'); if (ta) ta.value = ''; CH.draft[CH.cur] = ''; refreshInput(); }
function editMsg(id) { const m = (CH.msgs[CH.cur] || []).find(x => x.id === id); if (!m) return; CH.edit = id; CH.sel = null; const ta = $('#chatText'); if (ta) ta.value = m.text || ''; CH.draft[CH.cur] = m.text || ''; refreshInput(); renderChatLog(); const t = $('#chatText'); if (t) t.focus(); }
async function delMsg(id) {
  const m = (CH.msgs[CH.cur] || []).find(x => x.id === id); if (!m) return;
  if (!confirm('이 메시지를 삭제할까요?')) return;
  const p = `channels/${CH.cur}/msgs/${id}`;
  try { const { id: _i, ...d } = m; await B.set('msgTrash/' + CH.cur + '__' + id, Object.assign(d, { ch: CH.cur, mid: id, delAt: Date.now(), delBy: ME.uid })); } catch (e) {}   // KP만 보는 휴지통에 남겨 두기 (되살리기용)
  try { await B.del(p); }   // 채팅에선 흔적 없이 지움
  catch (e) { try { if (m.uid === ME.uid) await B.update(p, { deleted: true, text: '', img: '' }); else throw e; } catch (e2) { toast('삭제 실패: ' + (e2.code || e2.message)); } }   // 규칙을 아직 안 바꿨으면 예전 방식
  CH.sel = null; renderChatLog();
}
/* KP: 예전에 남은 '삭제된 메시지' 기록 한꺼번에 지우기 */
async function purgeDeleted(ch) {
  const l = (CH.msgs[ch] || []).filter(m => m.deleted); if (!l.length) return toast('지울 기록이 없어요');
  if (!confirm(`이 채널에 남은 삭제 기록 ${l.length}개를 지울까요?`)) return;
  let n = 0; for (const m of l) { try { await B.del(`channels/${ch}/msgs/${m.id}`); n++; } catch (e) {} }
  toast(`삭제 기록 ${n}개를 지웠어요`);
}

/* ---------- 주사위 ---------- */
function judge(r, skill) {
  if (CONFIG.cocEdition === 7) {
    if (r === 1) return ['대성공', 'crit'];
    if (skill < 50 ? r >= 96 : r === 100) return ['대실패', 'fumble'];
    if (r <= Math.floor(skill / 5)) return ['극단적 성공', 'ext'];
    if (r <= Math.floor(skill / 2)) return ['어려운 성공', 'hard'];
    return r <= skill ? ['보통 성공', 'ok'] : ['실패', 'fail'];
  }
  if (r <= 5) return ['크리티컬', 'crit'];
  if (r >= 96) return ['펌블', 'fumble'];
  return r <= skill ? ['성공', 'ok'] : ['실패', 'fail'];
}
function rollDice(expr) {
  const e = String(expr).replace(/\s/g, '').toLowerCase().replace(/＜/g, '<').replace(/＝/g, '=').replace(/ｄ/g, 'd');
  const mm = e.match(/^([0-9d+\-]+?)(?:(<=|<)(\d+))?$/); if (!mm) return null;
  const body = mm[1], re = /([+-]?)(\d*d\d+|\d+)/g; let pos = 0, t, total = 0; const terms = [];
  while ((t = re.exec(body))) {
    if (t.index !== pos) return null; pos = re.lastIndex;
    const sign = t[1] === '-' ? -1 : 1, lbl = (t[1] || (terms.length ? '+' : '')) + t[2];
    if (t[2].includes('d')) {
      let [n, s] = t[2].split('d'); n = +(n || 1); s = +s;
      if (n < 1 || n > 100 || s < 1 || s > 1000) return null;
      const rolls = Array.from({ length: n }, () => 1 + Math.floor(rnd() * s));
      terms.push({ t: lbl, rolls }); total += sign * rolls.reduce((a, b) => a + b, 0);
    } else { terms.push({ t: lbl }); total += sign * +t[2]; }
  }
  if (pos !== body.length || !terms.length || !terms.some(x => x.rolls)) return null;
  const d = { expr: e, terms, total };
  if (mm[3]) { const sk = +mm[3]; d.skill = mm[2] === '<' ? sk - 1 : sk; const [res, cls] = judge(total, d.skill); d.res = res; d.cls = cls; }
  return d;
}
function quickRoll(expr) { sendMsg({ dice: rollDice(expr), text: '' }); }
function skillRoll() { const v = +(($('#skillIn') || {}).value || 0); if (!v || v < 1 || v > 200) return toast('기능치를 입력해 주세요'); const t = $('#chatText'); const note = t ? t.value.trim() : ''; if (t) t.value = ''; CH.draft[CH.cur] = ''; sendMsg({ dice: rollDice('1d100<=' + v), text: note }); }

/* ---------- 보내기 ---------- */
function baseMsg() {
  const kind = IS_ADMIN ? (CH.speaker === 'narr' ? 'narr' : CH.speaker === 'ooc' ? 'ooc' : 'ic') : (CH.kind === 'ooc' ? 'ooc' : 'ic');
  const jn = IS_ADMIN ? jnCur() : null; if (jn) return Object.assign({ uid: ME.uid, pname: PROF.name, code: '', kind: 'ic', text: '', at: Date.now(), jn: jn.name }, jn.img ? { ja: jn.img } : {});
  const code = IS_ADMIN ? (kind === 'ic' ? CH.speaker : '') : (kind === 'ic' ? myHo() : '');
  const ex = typeof stMsgEx === 'function' && kind === 'ic' ? stMsgEx(code) : '';
  return Object.assign({ uid: ME.uid, pname: PROF.name, code, kind, text: '', at: Date.now() }, ex ? { ex } : {});
}
function chanMemberUids(id) {
  if (id.startsWith('dm_')) return [dmOther(id)];
  const m = CH.meta[id];
  if (m && m.type === 'secret') return USERS.filter(u => isAdminEmail(u.email) || (m.members || []).includes(u.ho)).map(u => u.id);
  return USERS.map(u => u.id);
}
function computeMentions(text, id) {
  if (!text || !text.includes('@')) return [];
  const out = new Set(), members = chanMemberUids(id);
  if (text.includes('@모두')) members.forEach(u => out.add(u));
  USERS.forEach(u => { const ns = [u.name, u.ho && cname(u.ho)].filter(Boolean); if (ns.some(n => text.includes('@' + n)) && members.includes(u.id)) out.add(u.id); });
  out.delete(ME.uid);
  return [...out];
}
async function sendMsg(extra, chArg) {
  const ch = chArg || CH.cur;
  if (chanArch(ch)) return toast('보관한 탭에서는 말할 수 없어요');
  if (isLocked(ch) && !IS_ADMIN) return toast('잠긴 채널');
  const as = extra && extra._as; if (as) { extra = { text: extra.text }; }
  const msg = Object.assign(baseMsg(), extra, as ? { kind: 'ic', code: '', jn: as.name, ja: as.img || undefined } : {}); if (as) { delete msg.ex; if (!as.img) delete msg.ja; } msg.at = msgAt(ch); if (extra && (extra.code || extra.kind)) { delete msg.jn; delete msg.ja; }
  if (CH.pendingImg) { msg.img = CH.pendingImg; CH.pendingImg = ''; }
  if (!msg.text && !msg.img && !msg.dice) return;
  msg.mentions = computeMentions(msg.text, ch);
  CH.stick = true;
  const sent = B.add(`channels/${ch}/msgs`, clean(msg)); refreshInput(); { const el = $('#chatLog'); if (el && ch === CH.cur) el.scrollTop = el.scrollHeight; }   // 서버 답을 기다리지 않고 바로 입력칸을 비움
  try { await sent; }
  catch (e) { toast('전송 실패: ' + (e.code || e.message)); if (extra && extra.text && !CH.draft[ch]) { CH.draft[ch] = extra.text; const t = $('#chatText'); if (t && ch === CH.cur && !t.value) { t.value = extra.text; autoGrow(t); } } if (msg.img && !CH.pendingImg) { CH.pendingImg = msg.img; refreshInput(); } return; }
  if (CONFIG.vapidPublicKey) {
    const to = new Set(msg.mentions); if (ch.startsWith('dm_')) to.add(dmOther(ch)); to.delete(ME.uid);
    if (to.size) {
      const sp = speakerOf(msg).name;
      const body = (msg.text || (msg.dice ? `🎲 ${msg.dice.expr} → ${msg.dice.total}${msg.dice.res ? ' ' + msg.dice.res : ''}` : '🖼 이미지')).slice(0, 120);
      B.add('pings', { from: ME.uid, to: [...to], title: ch.startsWith('dm_') ? `✉ ${PROF.name}의 귓속말` : `💬 ${chanTitle(ch)} · ${sp}`, body, tag: 'chat-' + ch, at: Date.now() }).catch(() => {});
    }
  }
}
async function chatSend() {
  const ta = $('#chatText'); const t = ta ? ta.value.trim() : '';
  const ch = CH.cur;
  if (CH.edit) {
    if (!t) return toast('내용을 입력해 주세요');
    try { await B.update(`channels/${ch}/msgs/${CH.edit}`, { text: t, edited: true }); } catch (e) { return toast('수정 실패: ' + (e.code || e.message)); }
    CH.edit = null; CH.draft[ch] = ''; if (ta) ta.value = ''; refreshInput(); return;
  }
  if (!t && !CH.pendingImg) return;
  let m, extra = { text: t };
  if ((m = t.match(/^\/(?:r|roll|굴림)\s+(\S+)\s*([\s\S]*)$/i))) { const d = rollDice(m[1]); if (!d) return toast('주사위 식을 확인하기 (예: 2d6+1, 1d100<=65)'); extra = { dice: d, text: m[2].trim() }; }
  else if ((m = t.match(/^\/(?:cc|판정)\s+(\d+)\s*([\s\S]*)$/i))) extra = { dice: rollDice('1d100<=' + m[1]), text: m[2].trim() };
  else if (IS_ADMIN && /^\/as\s/i.test(t)) { const r = t.replace(/^\/as\s+/i, ''), q = r.match(/^["“「]([^"”」]+)["”」]\s*([\s\S]*)$/), j = q ? JNL.find(x => x.name === q[1].trim()) || { name: q[1].trim() } : JNL.slice().sort((a, b) => b.name.length - a.name.length).find(x => r.startsWith(x.name + ' ')), tx = q ? q[2].trim() : j ? r.slice(j.name.length).trim() : ''; if (!j) return toast('저널 이름을 확인해 주세요. 없는 이름은 /as "이름" 할 말 처럼 따옴표로 적어요'); if (!tx) return toast('할 말을 적어 주세요'); extra = { text: tx, _as: j }; }
  else if ((m = t.match(/^\/ooc\s+([\s\S]+)$/i))) extra = { text: m[1].trim(), kind: 'ooc', code: '' };
  if (typeof stPrefix === 'function') extra = stPrefix(extra);
  CH.draft[ch] = ''; if (ta) { ta.value = ''; autoGrow(ta); }
  const sending = sendMsg(extra); { const t2 = $('#chatText'); if (t2) t2.focus(); }
  await sending;
}

/* ---------- 저널: KP가 다른 이름으로 말하는 화자 (목록은 KP만 · sched/journals) ---------- */
let JNL = [], JNF = null;
const jnCur = () => (CH.speaker || '').startsWith('j:') ? JNL.find(j => 'j:' + j.id === CH.speaker) || null : null;
function jnSub() { unsubs.push(B.onDoc('sched/journals', d => { JNL = (d && d.list) || []; if ((CH.speaker || '').startsWith('j:') && !jnCur()) CH.speaker = 'narr'; chatInputSoft(); if (document.querySelector('.jnbox') && !JNF) jnOpen(); })); }
async function jnSaveAll(l) { try { await B.set('sched/journals', { list: clean(l) }); JNL = l; return true; } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); return false; } }
function jnOpen() {
  JNF = null;
  modal(`<div class="jnbox"><h2>저널</h2><p class="muted" style="margin:0 0 8px">다른 이름으로 말할 때 써요. 이 목록은 KP만 보고, PL에게는 말한 이름과 그림만 보여요.</p>
   ${JNL.map((j, i) => `<div class="item"><div class="row" style="gap:10px;flex-wrap:nowrap;align-items:center;min-width:0"><span class="jnav">${j.img ? `<img src="${j.img}" alt="">` : esc((j.name || '?').slice(0, 1))}</span><b style="overflow:hidden;text-overflow:ellipsis">${esc(j.name)}</b></div>
     <div class="row" style="gap:4px;flex-wrap:nowrap;flex:0 0 auto"><button class="sm primary" onclick="jnUse('${j.id}')">말하기</button><button class="sm" onclick="jnEdit('${j.id}')">수정</button>${i ? `<button class="sm" title="위로" onclick="jnUp(${i})">▲</button>` : ''}</div></div>`).join('') || '<p class="muted">아직 만든 저널이 없어요.</p>'}
   <p class="muted" style="font-size:.85rem;margin:10px 0 0">채팅에 <b>/as 이름 할 말</b>로도 바로 말할 수 있어요. 목록에 없는 이름은 <b>/as "이름" 할 말</b>처럼 따옴표로 적어요.</p>
   <div class="row" style="margin-top:10px;gap:6px"><button class="primary" onclick="jnEdit()">＋ 저널 만들기</button><button onclick="closeModal()">닫기</button></div></div>`);
}
function jnUse(id) { CH.speaker = 'j:' + id; closeModal(); refreshInput(); const t = $('#chatText'); if (t) t.focus(); }
async function jnUp(i) { const l = JNL.slice(); [l[i - 1], l[i]] = [l[i], l[i - 1]]; if (await jnSaveAll(l)) jnOpen(); }
function jnEdit(id) { const j = JNL.find(x => x.id === id); JNF = j ? Object.assign({}, j) : { id: '', name: '', img: '' }; jnForm(); }
function jnForm() {
  modal(`<div class="jnbox"><h2>${JNF.id ? '저널 수정' : '저널 만들기'}</h2><label class="f">이름</label><input id="jnName" maxlength="30" value="${esc(JNF.name)}" placeholder="예: 집사, ???, 안내 방송" oninput="JNF.name=this.value">
   <label class="f">그림 (선택)</label><div class="row" style="gap:10px;align-items:center"><span class="jnav big">${JNF.img ? `<img src="${JNF.img}" alt="">` : esc((JNF.name || '?').slice(0, 1))}</span><label class="btnlike">그림 고르기<input type="file" accept="image/*" style="display:none" onchange="jnPic(this)"></label>${JNF.img ? '<button class="sm" onclick="JNF.img=\'\';jnForm()">그림 빼기</button>' : ''}</div>
   <div class="row" style="margin-top:14px;gap:6px"><button class="primary" onclick="jnSave()">저장</button><button onclick="jnOpen()">취소</button>${JNF.id ? '<button class="danger" style="margin-left:auto" onclick="jnDel()">삭제</button>' : ''}</div></div>`);
}
async function jnPic(inp) {
  const f = inp.files[0]; if (!f) return; const im = new Image(); im.src = await readFile(f); try { await im.decode(); } catch (e) { return toast('그림을 읽지 못했어요'); }
  const c = document.createElement('canvas'), s = Math.min(im.width, im.height); c.width = c.height = 96; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, (im.width - s) / 2, Math.max(0, (im.height - s) * .15), s, s, 0, 0, 96, 96);   // 얼굴이 보통 위쪽에 있어서 조금 위를 자름
  let d = c.toDataURL('image/webp', .82); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', .82); JNF.img = d; jnForm();
}
async function jnSave() {
  const n = (JNF.name || '').trim(); if (!n) return toast('이름을 입력해 주세요'); if (JNL.some(x => x.id !== JNF.id && x.name === n)) return toast('같은 이름의 저널이 있어요');
  const isNew = !JNF.id, j = { id: JNF.id || Math.random().toString(36).slice(2, 10), name: n, img: JNF.img || '' }, l = isNew ? [...JNL, j] : JNL.map(x => x.id === j.id ? j : x);
  if (!await jnSaveAll(l)) return; if (isNew) { jnUse(j.id); toast(`이제 「${n}」로 말해요`); } else { refreshInput(); jnOpen(); }
}
async function jnDel() { if (!confirm(`「${JNF.name}」 저널을 지울까요? 이미 한 말은 그대로 남아요.`)) return; const id = JNF.id; if (await jnSaveAll(JNL.filter(x => x.id !== id))) { if (CH.speaker === 'j:' + id) CH.speaker = 'narr'; refreshInput(); jnOpen(); } }

/* ---------- 로그 ---------- */
async function exportLog() {
  const id = CH.cur;
  let l = CH.msgs[id] || [];
  try { const all = await B.getCol(`channels/${id}/msgs`); if (all && all.length) l = all.sort((a, b) => a.at - b.at); } catch (e) {}
  const lines = l.filter(m => !m.deleted).map(m => {
    const sp = speakerOf(m);
    const d = m.dice ? ` 🎲 ${m.dice.expr} → ${m.dice.total}${m.dice.res ? ' (' + m.dice.res + ')' : ''}` : '';
    const pre = m.kind === 'narr' ? '[KP] ' : m.kind === 'ooc' ? `[잡담] ${sp.name}: ` : `${sp.name}: `;
    return `[${fullTime(m.at)}] ${pre}${m.text || ''}${m.img ? ' [이미지]' : ''}${d}`;
  });
  window._logTxt = `# ${chanTitle(id)} 로그 (${new Date().toLocaleString()})\n\n` + lines.join('\n');
  window._logName = chanTitle(id).replace(/[\\/:*?"<>|\s]+/g, '_') + '_log.txt';
  modal(`<h2 style="color:var(--gold2);margin-top:0">로그 내보내기</h2><p class="muted">${lines.length}개 메시지</p>
   <textarea readonly style="min-height:260px;font-size:.85rem">${esc(window._logTxt)}</textarea>
   <div class="row" style="margin-top:8px"><button onclick="copyLog()">복사</button><button onclick="saveLog()">파일로 저장</button><button onclick="closeModal()">닫기</button></div>`);
}
function copyLog() { try { navigator.clipboard.writeText(window._logTxt).then(() => toast('복사했어요'), () => toast('복사가 막혀 있음. 위 글을 길게 눌러 복사해 주세요')); } catch (e) { toast('복사가 막혀 있음'); } }
function saveLog() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([window._logTxt], { type: 'text/plain;charset=utf-8' })); a.download = window._logName; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

/* ---------- 보관함: 지난 탭을 폴더별로 (channels/{id}.arch = 폴더 이름) ---------- */
const archFolders = () => [...new Set(['rp', 'ooc', ...madeChans()].filter(id => !isDm(id)).map(chanArch).filter(Boolean))].sort();
function vaultSoft() { if (document.getElementById('vaultBox')) vaultOpen(true); }
function vaultOpen(soft) {
  if (!soft) USERS.filter(u => u.id !== ME.uid).forEach(u => chanSub(dmId(ME.uid, u.id)));
  const G = {}; ['rp', 'ooc', ...madeChans()].forEach(id => { const f = chanArch(id); if (f) (G[f] = G[f] || []).push(id); });
  const dms = USERS.filter(u => u.id !== ME.uid).map(u => dmId(ME.uid, u.id)).filter(id => (CH.msgs[id] || []).some(m => !m.deleted));
  const open = new Set([...document.querySelectorAll('#vaultBox details[open]')].map(d => d.dataset.f)), first = !document.getElementById('vaultBox');
  const row = id => `<div class="vrow"><button class="gorow" onclick="closeModal();openChan('${id}');if(!chatVisible())openDock()"><span><b>${esc(chanTitle(id))}</b></span><i>›</i></button>${IS_ADMIN && !isDm(id) ? `<button class="sm" onclick="chanArchAsk('${id}')">폴더</button><button class="sm" onclick="chanUnarch('${id}')">꺼내기</button>` : ''}</div>`;
  const fold = (f, l) => `<details class="vfold" data-f="${esc(f)}" ${first || open.has(f) ? 'open' : ''}><summary>📁 ${esc(f)} <span class="muted">${l.length}</span></summary>${l.map(row).join('')}</details>`;
  const h = Object.keys(G).sort().map(f => fold(f, G[f])).join('') + (dms.length ? fold('지난 1:1 대화', dms) : '');
  modal(`<div id="vaultBox"><h2>보관함</h2><p class="muted" style="margin:0 0 8px">지난 탭을 폴더별로 모아 둔 곳이에요. 읽기만 할 수 있어요.${IS_ADMIN ? ' 탭을 연 뒤 위쪽 「보관」을 누르면 여기로 들어와요.' : ''}</p>${IS_ADMIN ? `<label class="invauto"><input type="checkbox" ${INV_TABS ? 'checked' : ''} onchange="invTabsSet(this.checked)"><span>조사 시간마다 탭 만들기<small>칸을 넘기면 함께 조사하는 사람끼리 탭이 생기고, 끝나면 보관함에 들어가요.</small></span></label>` : ''}${h || '<p class="muted">아직 보관한 탭이 없어요.</p>'}<button style="width:100%;margin-top:12px" onclick="closeModal()">닫기</button></div>`);
}
function chanArchAsk(id) {
  const F = archFolders(), cur = chanArch(id);
  modal(`<h2>「${esc(chanTitle(id))}」 보관하기</h2><p class="muted" style="margin:0 0 6px">탭 줄에서 빠지고 보관함으로 들어가요. 대화는 지워지지 않고, 언제든 꺼낼 수 있어요.</p>
   <label class="f">폴더 이름</label><input id="archF" maxlength="30" value="${esc(cur || F[0] || '지난 탭')}" placeholder="예: 1부, Day 0~2">
   ${F.length ? `<div class="toggles" style="margin-top:8px">${F.map(f => `<button class="sm" onclick="document.getElementById('archF').value=this.textContent.trim()">${esc(f)}</button>`).join('')}</div>` : ''}
   <div class="row" style="margin-top:14px;gap:6px"><button class="primary" onclick="chanArchDo('${id}')">${cur ? '폴더 바꾸기' : '보관하기'}</button><button onclick="closeModal()">취소</button></div>`);
}
async function chanArchDo(id) {
  const f = ($('#archF').value || '').trim(); if (!f) return toast('폴더 이름을 적어 주세요'); const was = chanArch(id);
  try { await B.set('channels/' + id, { arch: f }, true); } catch (e) { return toast('보관하지 못했어요: ' + (e.code || e.message)); }
  CH.meta[id] = Object.assign({}, CH.meta[id], { arch: f }); closeModal(); toast(`「${f}」 폴더에 넣었어요`);
  if (!was && CH.cur === id) openChan((chanList().find(c => c.id !== id) || { id }).id); else renderChatParts(); if (was) vaultOpen();
}
async function chanUnarch(id) {
  try { await B.set('channels/' + id, { arch: '' }, true); } catch (e) { return toast('꺼내지 못했어요: ' + (e.code || e.message)); }
  CH.meta[id] = Object.assign({}, CH.meta[id], { arch: '' }); chanSub(id); toast('탭 줄로 꺼냈어요'); renderChatParts(); refreshInput(); vaultSoft();
}

/* ---------- KP: 채널 관리 ---------- */
let CE = null;
function chanEdit(id) { const c = id ? CH.meta[id] : null; CE = { id: id || null, name: c ? c.name : '', members: c ? [...(c.members || [])] : [], locked: c ? !!c.locked : false }; chanEditRender(); }
function chanEditRender() {
  modal(`<h2 style="color:var(--gold2);margin-top:0">${CE.id ? '탭 설정' : '탭 만들기'}</h2>
   <label class="f">탭 이름</label><input id="ceName" value="${esc(CE.name)}" oninput="CE.name=this.value" placeholder="예: 지하실 밀담, 늑대의 밤">
   <label class="f">참여할 HO (KP는 항상 참여)</label><div class="toggles">${HO_CODES.map(c => `<button class="${CE.members.includes(c) ? 'on' : ''}" onclick="CE.members=CE.members.includes('${c}')?CE.members.filter(x=>x!=='${c}'):[...CE.members,'${c}'];chanEditRender()">${esc(cname(c))}</button>`).join('')}</div>
   <label class="muted" style="display:block;margin:10px 0"><input type="checkbox" style="width:auto" ${CE.locked ? 'checked' : ''} onchange="CE.locked=this.checked"> 잠금 (KP만 발언)</label>
   <div class="row" style="margin-top:12px">${CE.id ? `<button class="danger" onclick="chanDelete()">탭 삭제</button>` : ''}<button onclick="closeModal()">취소</button><button class="primary" onclick="chanSave()">저장</button></div>`);
}
async function syncChatIndex() {
  const l = (await B.getCol('channels')).filter(c => c.type === 'secret');
  await Promise.all(HO_CODES.map(ho => B.set('chatIndex/' + ho, { ids: l.filter(c => (c.members || []).includes(ho)).map(c => c.id) })));
}
async function chanSave() {
  const name = (CE.name || '').trim(); if (!name) return toast('탭 이름을 적어 주세요');
  if (!CE.members.length) return toast('참여할 HO를 골라 주세요');
  let id = CE.id;
  try {
    if (id) await B.set('channels/' + id, { name, members: CE.members, locked: CE.locked }, true);
    else id = await B.add('channels', { name, type: 'secret', members: CE.members, locked: CE.locked, at: Date.now() });
    await syncChatIndex();
  } catch (e) { return toast('저장 실패: ' + (e.code || e.message)); }
  closeModal(); toast('저장했어요');
  if (!CE.id) { CH.meta[id] = CH.meta[id] || { id, name, type: 'secret', members: CE.members, locked: CE.locked, at: Date.now() }; chanSub(id); openChan(id); }
}
async function chanDelete() {
  if (!confirm('이 탭을 삭제할까요? 참여자 목록에서 사라져요.')) return; invSkip(CE.id);
  await B.del('channels/' + CE.id); await syncChatIndex();
  closeModal(); if (CH.cur === CE.id) openChan('rp');
}
function toggleLock(id) { B.set('channels/' + id, { locked: !isLocked(id) }, true).catch(e => toast('실패: ' + (e.code || e.message))); }

if (typeof ME !== 'undefined' && ME) chatOnAuth(ME);
