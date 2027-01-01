/* =========================================================
   조사 화면: 내 조사 차례면 채팅 맨 위에 장소 · 함께 간 사람 · 적어 둔 행동 · 판정 버튼을 모아 보여 줌
   (채팅은 원래 채팅 그대로. 펼치면 CH.inv = true, 접으면 한 줄)
   ========================================================= */
function invCur() {   // 지금 칸에 잡힌 내 조사
  const me = typeof myHo === 'function' && ME && PROF ? myHo() : '', ck = PUB && PUB.clock; if (!me || !ck) return null;
  const r = ((PUB.sch || {})[me] || {})['d' + ck.day + 's' + ck.slot]; if (!r) return null;
  const acts = BOOKINGS.filter(b => b.status === 'approved' && b.day === ck.day && (b.slots || []).includes(ck.slot) && (b.parts || []).includes(me) && String(b.note || '').trim()).map(b => ({ mine: b.uid === ME.uid, who: b.ho ? cname(b.ho) : b.name || '', t: String(b.note).trim() }));
  return { me, key: 'd' + ck.day + 's' + ck.slot, place: r.p, w: r.w || [], when: `${ck.dayName || dayName(ck.day)} ${slotNm(ck.day, ck.slot)}`, acts };
}
/* 판정 버튼: 시트의 채팅 팔레트에서 주사위 줄만. 조사에 자주 쓰는 것을 앞으로 */
const INV_TOP = ['관찰', '듣기', '청각', '자료', '도서', '심리', '행운', 'SAN', '이성', '아이디어', '지능', '지식', '은밀', '숨기', '열쇠', '자물쇠', '말재주', '설득', '위협', '매혹', '응급', '의료', '오컬트'];
function invRolls(c) {
  const sh = SHEETS[c] || {}, V = sheetVars(sh);
  return String(sh.palette || '').split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => {
    const m = l.match(/^S?(?:CCB?|\d*[dD]\d+\S*?)\s*(?:\(\s*\d+\s*\))?\s*(?:<=\s*(\{[^}]+\}|\d+))?\s*([\s\S]*)$/i); if (!m) return null;
    const v = m[1] ? m[1].replace(/\{([^}]+)\}/, (x, k) => { const y = V[k.trim().toUpperCase()]; return y != null ? y : x; }) : '', n = m[2].replace(/[【】\[\]]/g, '').trim(), k = INV_TOP.findIndex(t => n.toUpperCase().includes(t));
    return n ? { i, n, v, o: k < 0 ? 999 : k } : null;
  }).filter(Boolean).sort((a, b) => a.o - b.o || a.i - b.i);
}
function invRoll(i) { if (!invCur()) return; SHEET.code = myHo(); sheetRoll(i); }
function invAct() { const r = invCur(), a = r && r.acts.find(x => x.mine), t = $('#chatText'); if (!a || !t) return; t.value = a.t; CH.draft[CH.cur] = a.t; autoGrow(t); t.focus(); }
function invHtml() {
  const r = invCur(); if (!r) return '';
  if (!CH.inv) return `<button class="invmini" onclick="invOpen(true)"><span>지금 조사: <b>${esc(r.place)}</b></span><i>펼치기</i></button>`;
  const L = invRolls(r.me);
  return `<div class="invh"><div><span>${esc(r.when)} 조사</span><b>${esc(r.place)}</b></div><button class="sm" onclick="invOpen(false)">접기</button></div>
   <p class="invt"><em>함께</em>${r.w.length ? r.w.map(c => esc(cname(c))).join(', ') : '혼자'}</p>
   ${r.acts.map(a => `<p class="invt"><em>${a.mine ? '할 일' : esc(a.who)}</em>${esc(a.t)}${a.mine ? '<button class="sm" onclick="invAct()">채팅에 적기</button>' : ''}</p>`).join('')}
   <div class="invr">${L.length ? L.map(x => `<button onclick="invRoll(${x.i})">${esc(x.n)}${x.v ? `<small>${esc(x.v)}</small>` : ''}</button>`).join('') : `<button class="primary" onclick="sheetOpen('${r.me}')">시트를 올리면 판정 버튼이 생겨요</button>`}</div>`;
}
function invPaint() {
  const e = $('#invBar'); if (!e) return; const h = invHtml(), x = (e.querySelector('.invr') || {}).scrollLeft || 0, on = !!(h && CH.inv);
  if (e._h !== h) { e._h = h; e.innerHTML = h; const r = e.querySelector('.invr'); if (r) r.scrollLeft = x; }
  const was = document.body.classList.contains('inv-on'); document.body.classList.toggle('inv-on', on);
  if (was !== on && isDesk()) setTimeout(() => { if (tab === 'map') drawPlMap(); }, 60);   // 채팅 폭이 바뀌면 지도도 다시 맞춤
}
function invOpen(v) { CH.inv = v; invPaint(); if (v && CH.atBottom) { const l = $('#chatLog'); if (l) l.scrollTop = l.scrollHeight; } }
/* 지금 조사의 탭: 자동으로 만든 것 → 장소 이름이 든 탭 */
const invTab = r => { const L = madeChans().filter(id => !chanArch(id)); return L.find(id => CH.meta[id].live && CH.meta[id].inv === r.key && CH.meta[id].place === r.place) || L.find(id => chanTitle(id).includes(r.place)); };
/* 「조사 시작」: 조사 탭이 있으면 그 탭, 없으면 메인에서 */
function invStart() {
  const r = invCur(); if (!r) return toast('지금은 내 조사 시간이 아니에요');
  CH.inv = true; const t = invTab(r);
  if (isDesk() && !window.GAME_LOCK) { const i = (PUB.places || []).findIndex(p => p.name === r.place); if (i >= 0) { tab = 'map'; selectPlace(i); setTimeout(() => { const m = $('#plMap'); if (m) m.scrollIntoView({ block: 'center' }); }, 120); } }
  openDock(); const to = t || (['ooc', 'meet'].includes(CH.cur) || chanArch(CH.cur) ? 'rp' : CH.cur); if (to !== CH.cur) openChan(to); invPaint();
}

/* ---------- 조사 탭 자동 만들기 · 보관 (KP 화면이 지금 칸을 보고 맞춤) ----------
   channels/inv_{칸}_{장소}  { inv: 'd2s1', place, live: 진행 중, members, arch }
   지금 칸에 같은 장소로 잡힌 HO끼리 한 탭. 칸이 넘어가면 「Day n 조사」 폴더로. 말이 하나도 없던 탭은 지움 */
let INV_TABS = true, INV_BUSY = false;
const invHash = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
const invSkips = () => { try { return JSON.parse(localStorage.getItem('peccata_invskip') || '[]'); } catch (e) { return []; } };
function invSkip(id) { if (!(CH.meta[id] || {}).live) return; try { localStorage.setItem('peccata_invskip', JSON.stringify(invSkips().concat(id).slice(-60))); } catch (e) {} }   // KP가 지운 조사 탭은 같은 칸에서 다시 안 만듦
function invSyncSoon() { if (!ME || !IS_ADMIN) return; clearTimeout(invSyncSoon.t); invSyncSoon.t = setTimeout(invSync, 900); }
async function invSync() {
  if (!ME || !IS_ADMIN || !PUB || !CH.metaOk || !BK_AT_OK) return; if (INV_BUSY) return invSyncSoon();
  const ck = PUB.clock, want = {}, skip = invSkips();
  if (INV_TABS && ck) { const key = 'd' + ck.day + 's' + ck.slot;
    Object.entries(PUB.sch || {}).forEach(([c, m]) => { const r = m[key]; if (!r || !r.p) return; const id = 'inv_' + key + '_' + invHash(r.p); if (skip.includes(id)) return; (want[id] = want[id] || { key, place: r.p, day: ck.day, slot: ck.slot, members: [] }).members.push(c); }); }
  const live = Object.values(CH.meta).filter(c => c.live), end = live.filter(c => !want[c.id]), add = [], jobs = [];
  Object.entries(want).forEach(([id, w]) => { const c = CH.meta[id], mem = w.members.sort();
    if (!c) { add.push(w.place); jobs.push(() => B.set('channels/' + id, { name: `${w.place} · ${dayName(w.day)} ${slotNm(w.day, w.slot)}`, type: 'secret', members: mem, locked: false, at: Date.now(), inv: w.key, place: w.place, live: true })); }
    else if (!c.live) jobs.push(() => B.set('channels/' + id, { live: true, arch: '', members: mem }, true));   // 칸을 되돌렸을 때
    else if ((c.members || []).slice().sort().join() !== mem.join()) jobs.push(() => B.set('channels/' + id, { members: mem }, true)); });
  end.forEach(c => jobs.push(async () => {
    const l = await B.getCol('channels/' + c.id + '/msgs'); if (!l.length) return B.del('channels/' + c.id);
    const d = +(String(c.inv).match(/^d(\d+)/) || [])[1]; return B.set('channels/' + c.id, { live: false, arch: c.arch || (d ? dayName(d) + ' 조사' : '지난 조사') }, true); }));
  if (!jobs.length) return; INV_BUSY = true;
  try { for (const j of jobs) await j(); await syncChatIndex(); if (add.length) toast(`조사 탭을 만들었어요: ${add.join(', ')}`); else if (end.length) toast('끝난 조사 탭을 보관함에 넣었어요'); }
  catch (e) { console.warn('조사 탭', e); toast('조사 탭을 맞추지 못했어요: ' + (e.code || e.message)); }
  INV_BUSY = false;
}
async function invTabsSet(on) { try { await B.set('settings/game', { invTabs: !!on }, true); INV_TABS = !!on; invSyncSoon(); toast(on ? '조사 시간마다 탭을 만들어요' : '이제 탭을 자동으로 만들지 않아요'); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); } }
/* 탭이 새로 생기거나 끝났을 때 보는 쪽 화면 */
function invMoved(id, was, d) {
  if (!d.inv) return;
  if (d.live && !d.arch && (!was || was.arch)) { const r = invCur(), t = $('#chatText');
    if (r && r.key === d.inv && r.place === d.place) setTimeout(() => { if (CH.inv && chatVisible() && CH.cur !== id && !(t && t.value.trim())) openChan(id); else if (!IS_ADMIN && Date.now() - (d.at || 0) < 120000) toast(`「${d.place}」 조사 탭이 생겼어요`); }, 60); }
  else if (was && !was.arch && d.arch && CH.cur === id) setTimeout(() => { if (CH.cur !== id) return; openChan('rp'); if (!IS_ADMIN) toast('조사가 끝나서 탭을 보관함에 넣었어요'); }, 60);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) invSyncSoon(); });
