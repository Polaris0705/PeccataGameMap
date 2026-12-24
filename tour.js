/* ============================================================
   Ⅶ・peccata — 첫 방문 안내 (PL · KP)
   처음 들어왔을 때(또는 KP가 진행을 초기화한 뒤) 한 번 자동으로 뜸 → progress.tourSeen 에 본 시각 기록.
   「내 정보 → 처음 안내 다시 보기」로 언제든 다시 볼 수 있음.
   ============================================================ */
const TOUR = [
  { sel: null, t: '어서 오세요', d: '처음이시니까 자주 쓰는 것만 짧게 보고 갈게요.' },
  { sel: '.pbtn', t: '프로필이랑 알림', d: '여기 이름을 누르면 메뉴가 나와요.<br>「프로필 편집」에서 캐릭터 그림을 넣을 수 있고,<br>「앱 · 알림」에서 알림을 켜 두면<br>차례가 왔을 때 폰으로 알려 줘요.', push: 1 },
  { sel: '#callBar', t: '차례가 오면', d: '위쪽에 이런 띠가 떠요.<br>갈 수 있으면 「지금 갈게」,<br>조금 늦으면 「5분만」을 눌러 주세요.<br>5분 뒤에 한 번 더 울려요.', demoCall: 1 },
  { sel: 'nav button[onclick*="\'book\'"]', t: '조사 예약', d: '조사하고 싶은 장소와 시간을 여기서 신청해요.<br>KP가 확인하기 전까지는 점선으로 보여요.' },
  { sel: 'nav button[onclick*="\'items\'"]', t: '소지품', d: '받은 물건이나 핸드아웃은 여기서 볼 수 있어요.' },
  { sel: 'nav', t: '그 밖에', d: '지도, 내 방, 메모, 추리 보드, 소식지는 시간 날 때 둘러보세요.<br>이 안내는 「내 정보」에서 다시 볼 수 있어요.' },
];
/* KP 안내 — KP 계정으로 처음 들어왔을 때 한 번 (users/{uid}.kpTourSeen) */
const TOUR_KP = [
  { sel: null, t: 'KP님, 어서 오세요', d: 'KP 화면에서 자주 쓰는 곳만 짧게 짚어 드릴게요.' },
  { sel: 'nav button[onclick*="\'kdash\'"]', t: '대시보드', d: '조사 신청 승인, 대기열, 소집, 개별 호출이<br>다 여기 있어요.<br>PL이 「5분만」이나 「지금 어려움」을 누르면<br>호출 칸에 남은 시간과 답이 보여요.', go: 'kdash' },
  { sel: 'nav button[onclick*="\'sched\'"]', t: '스케줄러', d: '하루 일정표를 짜고<br>조사 예약을 칸에 넣는 곳이에요.<br>NPC 이탈(✈)과 탈락 그림 공개도<br>여기서 해요.' },
  { sel: 'nav button[onclick*="\'kitems\'"]', t: '아이템', d: '아이템과 핸드아웃을 만들고<br>PL에게 나눠 줘요.<br>핸드아웃은 글자 서식과 CSS로 꾸밀 수 있어요.<br>그림은 도트 편집기로 직접 그릴 수 있어요.' },
  { sel: '.pbtn', t: '관리 메뉴', d: '여기 이름을 누르면 KP 메뉴가 나와요.<br>「저택 설정」은 게임 전체 설정,<br>「데이터 관리」는 PL 진행 초기화,<br>「가구 · 토큰」은 가구와 캐릭터 그림 관리예요.' },
  { sel: 'nav button[onclick*="\'map\'"]', t: 'PL 방 고치기', d: '지도에서 방을 눌러 구경하다가<br>「🛠 방 관리」를 누르면<br>그 PL 방을 고칠 수 있어요.<br>가구는 모두 무료예요.<br><br>이 안내는 「내 정보 → 안내」에서<br>다시 볼 수 있어요.' },
];
let TOUR_CUR = null, TOUR_KEY = null;   // 페이지 안내 (조사 예약 · 스케줄러) — 버튼마다 짚어 줌
const tourList = () => TOUR_CUR || (typeof IS_ADMIN !== 'undefined' && IS_ADMIN ? TOUR_KP : TOUR);
const tourFrame = () => { const f = document.querySelector('#schedWrap iframe'); try { return f && f.contentDocument ? f : null; } catch (e) { return null; } };
function tourFind(st) {   // sel: 문자열 또는 배열 (앞에서부터 보이는 것) · fr: 스케줄러 iframe 안 · union: 찾은 것 모두 감싸기
  if (!st.sel) return null; const f = st.fr ? tourFrame() : null; const doc = st.fr ? (f && f.contentDocument) : document; if (!doc) return null;
  const W = (doc.defaultView && doc.defaultView.innerWidth) || innerWidth;
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 2 && r.left < W - 2; };   // 화면 밖으로 밀려난 것(닫힌 사이드바 등)은 안 보이는 걸로
  const navAlt = q => /^nav\b/.test(q) ? [q.replace(/^nav\b/, '#botbar'), q.replace(/^nav\b/, '#sidenav .snav'), q, ...(q === 'nav' ? [] : ['#botbar button:last-child'])] : [q];   // 아래 탭(폰) · 옆 메뉴(PC)에서도 찾기 (layout.js)
  const els = []; for (const q of [].concat(st.sel).flatMap(navAlt)) { const e = doc.querySelector(q); if (e && vis(e)) { els.push(e); if (!st.union) break; } }
  return els.length ? { els, f } : null;
}
function tourRect(st) {
  const hit = tourFind(st); if (!hit) return null; const { els, f } = hit;
  const e0 = els[0]; if (f) { const fr = f.getBoundingClientRect(); if (fr.top < 0 || fr.bottom > innerHeight) f.scrollIntoView({ block: 'nearest' }); }
  const r1 = e0.getBoundingClientRect(), vh = f ? f.clientHeight : innerHeight; if (r1.top < 0 || r1.bottom > vh) e0.scrollIntoView({ block: 'center' });
  let L = 1e9, T = 1e9, R = -1e9, B_ = -1e9; els.forEach(e => { const r = e.getBoundingClientRect(); L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B_ = Math.max(B_, r.bottom); });
  if (f) { const fr = f.getBoundingClientRect(); L += fr.left; R += fr.left; T += fr.top; B_ += fr.top; }
  return { left: L, top: T, right: R, bottom: B_, width: R - L, height: B_ - T };
}
function pageTour(k) {
  const L = (typeof PAGE_TOURS !== 'undefined' && PAGE_TOURS[k]) || null; if (!L || TI >= 0) return false;
  if (!L.some(st => !st.opt && tourFind(st))) return false;   // 짚을 버튼이 하나도 안 보이면 (예: 일정이 아직 안 열림)
  TOUR_CUR = L.filter(st => (!st.opt || tourFind(st)) && !(st.unless && tourFind({ fr: st.fr, sel: st.unless })));   // unless: 그게 보이면 이 장은 건너뜀
  TOUR_KEY = k; tourStart(); return true;
}
let TI = -1;
function tourStart() { if (TI >= 0) return; try { closeModal(); } catch (e) {} if (typeof MENU !== 'undefined') MENU = false; if (!TOUR_CUR) window.scrollTo(0, 0); TI = 0; setTimeout(tourDraw, 50); }
function tourEnd() {
  TI = -1; const o = document.getElementById('tourOv'); if (o) o.remove(); tourCall(false);
  if (TOUR_CUR) { try { localStorage.setItem('peccata_help_' + TOUR_KEY + '_' + (ME && ME.uid || ''), '1'); } catch (e) {} TOUR_CUR = null; TOUR_KEY = null; return; }
  if (IS_ADMIN) { if (PROF && !PROF.kpTourSeen) { PROF.kpTourSeen = Date.now(); B.update('users/' + ME.uid, { kpTourSeen: PROF.kpTourSeen }).catch(() => {}); } }
  else if (typeof P !== 'undefined' && P && !P.tourSeen) { P.tourSeen = Date.now(); saveP(); }
}
function tourCall(on) {
  const b = document.getElementById('callBar'); if (!b) return;
  if (on && !(typeof CALL !== 'undefined' && CALL && !CALL.ack)) { b.dataset.tour = 1; document.getElementById('callMsg').textContent = '차례! Day 1 ① · 서재'; document.getElementById('callSub').textContent = 'KP · 방금 (예시)'; document.getElementById('callBtns').innerHTML = '<button class="primary">지금 갈게</button><button>5분만</button><button>지금 어려움</button>'; b.style.display = 'block'; }
  else if (!on && b.dataset.tour) { delete b.dataset.tour; b.style.display = 'none'; }
}
function tourDraw() {
  let o = document.getElementById('tourOv'); if (o) o.remove(); if (TI < 0) return;
  const L = tourList(), st = L[TI]; tourCall(!!st.demoCall);
  if (st.go && typeof tab !== 'undefined' && tab !== st.go) { go(st.go); return setTimeout(tourDraw, 80); }
  o = document.createElement('div'); o.id = 'tourOv'; o.style.cssText = 'position:fixed;inset:0;z-index:9500';
  const r = tourRect(st), P_ = 6;
  const hole = r ? `<div style="position:absolute;left:${r.left - P_}px;top:${r.top - P_}px;width:${r.width + P_ * 2}px;height:${r.height + P_ * 2}px;border-radius:10px;box-shadow:0 0 0 9999px rgba(10,6,8,.72);border:2px solid #e8c36a;pointer-events:none"></div>` : '<div style="position:absolute;inset:0;background:rgba(10,6,8,.72)"></div>';
  const below = !r || r.bottom < innerHeight * .55;
  /* 넓은 화면: 카드를 짚은 버튼 쪽으로 붙이고, 문장 중간 줄바꿈은 풀기 (문장 끝 · 문단 줄바꿈은 그대로) */
  const wide = innerWidth > 560, cw = Math.min(420, innerWidth - 24);
  const cx = r && wide ? Math.max(12, Math.min(innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)) : null;
  const hpos = cx != null ? `left:${cx}px;width:${cw}px;box-sizing:border-box` : 'left:12px;right:12px;max-width:420px;margin:auto';
  const txt = wide ? st.d.replace(/([^.>])<br>(?!<br>)/g, '$1 ') : st.d;
  const pushBtn = st.push && typeof PUSH_ON !== 'undefined' && !PUSH_ON && typeof enablePush === 'function' ? '<button class="sm" onclick="enablePush()">🔔 지금 알림 켜기</button>' : '';
  o.innerHTML = hole + `<div style="position:absolute;${hpos};${below ? `top:${r ? r.bottom + 14 : innerHeight * .3}px` : `bottom:${innerHeight - r.top + 14}px`};background:var(--panel,#f4efe6);color:var(--text,#222);border:1px solid #c9a35a;border-radius:12px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.45)">
    <div style="font-size:.78rem;color:#9a7a3a">${TI + 1} / ${L.length}</div>
    <div style="font-weight:bold;font-size:1.08rem;margin:2px 0 6px;color:var(--gold2,#7a1010)">${st.t}</div>
    <div style="font-size:.92rem;line-height:1.6;word-break:keep-all">${txt}</div>${pushBtn ? `<div style="margin-top:8px">${pushBtn}</div>` : ''}
    <div style="display:flex;gap:6px;margin-top:12px;justify-content:flex-end">
      <button class="sm" onclick="tourEnd()" style="margin-right:auto">건너뛰기</button>
      ${TI ? '<button class="sm" onclick="TI--;tourDraw()">이전</button>' : ''}
      <button class="sm primary" onclick="${TI < L.length - 1 ? 'TI++;tourDraw()' : 'tourEnd()'}">${TI < L.length - 1 ? '다음' : '시작하기'}</button></div></div>`;
  document.body.appendChild(o);
}
addEventListener('resize', () => { if (TI >= 0) tourDraw(); });
/* 처음 들어온 PL(HO를 고른 뒤) · 진행 초기화된 PL에게 한 번 자동으로 */
setInterval(() => {
  try {
    if (TI >= 0 || typeof ME === 'undefined' || !ME || modalOpen()) return;
    if (IS_ADMIN ? (!PROF || PROF.kpTourSeen) : (!P || P.tourSeen || !myHo() || window.ATT_DONE === false)) return;   // PL은 출석 창이 먼저
    if (document.getElementById('dotEd') || document.getElementById('tourOv')) return;
    tourStart();
  } catch (e) {}
}, 2000);
