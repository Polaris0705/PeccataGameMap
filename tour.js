/* ============================================================
   Ⅶ・peccata — PL 첫 방문 안내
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
let TI = -1;
function tourStart() { if (TI >= 0) return; try { closeModal(); } catch (e) {} if (typeof MENU !== 'undefined') MENU = false; window.scrollTo(0, 0); TI = 0; setTimeout(tourDraw, 50); }
function tourEnd() {
  TI = -1; const o = document.getElementById('tourOv'); if (o) o.remove(); tourCall(false);
  if (typeof P !== 'undefined' && P && !P.tourSeen) { P.tourSeen = Date.now(); saveP(); }
}
function tourCall(on) {
  const b = document.getElementById('callBar'); if (!b) return;
  if (on && !(typeof CALL !== 'undefined' && CALL && !CALL.ack)) { b.dataset.tour = 1; document.getElementById('callMsg').textContent = '차례! Day 1 ① · 서재'; document.getElementById('callSub').textContent = 'KP · 방금 (예시)'; document.getElementById('callBtns').innerHTML = '<button class="primary">지금 갈게</button><button>5분만</button><button>지금 어려움</button>'; b.style.display = 'block'; }
  else if (!on && b.dataset.tour) { delete b.dataset.tour; b.style.display = 'none'; }
}
function tourDraw() {
  let o = document.getElementById('tourOv'); if (o) o.remove(); if (TI < 0) return;
  const st = TOUR[TI]; tourCall(!!st.demoCall);
  o = document.createElement('div'); o.id = 'tourOv'; o.style.cssText = 'position:fixed;inset:0;z-index:9500';
  const el = st.sel ? document.querySelector(st.sel) : null, r0 = el ? el.getBoundingClientRect() : null, r = r0 && r0.width > 0 && r0.height > 0 ? r0 : null, P_ = 6;
  const hole = r ? `<div style="position:absolute;left:${r.left - P_}px;top:${r.top - P_}px;width:${r.width + P_ * 2}px;height:${r.height + P_ * 2}px;border-radius:10px;box-shadow:0 0 0 9999px rgba(10,6,8,.72);border:2px solid #e8c36a;pointer-events:none"></div>` : '<div style="position:absolute;inset:0;background:rgba(10,6,8,.72)"></div>';
  const below = !r || r.bottom < innerHeight * .55;
  const pushBtn = st.push && typeof PUSH_ON !== 'undefined' && !PUSH_ON && typeof enablePush === 'function' ? '<button class="sm" onclick="enablePush()">🔔 지금 알림 켜기</button>' : '';
  o.innerHTML = hole + `<div style="position:absolute;left:12px;right:12px;${below ? `top:${r ? r.bottom + 14 : innerHeight * .3}px` : `bottom:${innerHeight - r.top + 14}px`};max-width:420px;margin:auto;background:var(--panel,#f4efe6);color:var(--text,#222);border:1px solid #c9a35a;border-radius:12px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.45)">
    <div style="font-size:.78rem;color:#9a7a3a">${TI + 1} / ${TOUR.length}</div>
    <div style="font-weight:bold;font-size:1.08rem;margin:2px 0 6px;color:var(--gold2,#7a1010)">${st.t}</div>
    <div style="font-size:.92rem;line-height:1.6;word-break:keep-all">${st.d}</div>${pushBtn ? `<div style="margin-top:8px">${pushBtn}</div>` : ''}
    <div style="display:flex;gap:6px;margin-top:12px;justify-content:flex-end">
      <button class="sm" onclick="tourEnd()" style="margin-right:auto">건너뛰기</button>
      ${TI ? '<button class="sm" onclick="TI--;tourDraw()">이전</button>' : ''}
      <button class="sm primary" onclick="${TI < TOUR.length - 1 ? 'TI++;tourDraw()' : 'tourEnd()'}">${TI < TOUR.length - 1 ? '다음' : '시작하기'}</button></div></div>`;
  document.body.appendChild(o);
}
addEventListener('resize', () => { if (TI >= 0) tourDraw(); });
/* 처음 들어온 PL(HO를 고른 뒤) · 진행 초기화된 PL에게 한 번 자동으로 */
setInterval(() => {
  try {
    if (TI >= 0 || typeof ME === 'undefined' || !ME || IS_ADMIN || !P || P.tourSeen || !myHo() || modalOpen()) return;
    if (document.getElementById('dotEd') || document.getElementById('tourOv')) return;
    tourStart();
  } catch (e) {}
}, 2000);
