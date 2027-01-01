/* =========================================================
   햄카타 — 화면 배치 (v322)
   · 폰(560px 이하): 메뉴를 화면 아래 탭으로 (앞 4개 + ☰ 더보기), 머리글 한 줄
   · PC(1000px 이상): 메뉴를 왼쪽 옆 메뉴로 (묶음별), 머리글도 옆 메뉴 맨 위로
   · 그 사이(태블릿): 예전처럼 위쪽 탭
   render() 뒤에 한 번씩 화면을 다시 배치해요. index.html의 메뉴 목록(PL_TABS · kpTabs)을 그대로 읽어서 써요.
   ========================================================= */
(function () {
  const css = `
/* ---------- 공통: 읽기 쉬운 글자 · 빈 화면 안내 ---------- */
body.lay-m .muted,body.lay-d .muted{color:color-mix(in srgb,var(--muted) 45%,var(--text))}
p.muted.empty2{text-align:center;padding:22px 12px;margin:10px 0;border-radius:8px;background:color-mix(in srgb,var(--text) 4%,transparent)}
p.muted.empty2 .lni{display:block;width:1.7rem;height:1.7rem;margin:0 auto 6px;opacity:.6}
html:not(.px) p.muted.empty2::before{display:none}
p.muted.empty2::before{content:attr(data-ic);display:block;font-size:1.8rem;margin-bottom:6px;opacity:.75}
html.px p.muted.empty2{border-radius:0;border:2px dotted var(--line)}

/* ---------- 폰: 아래 탭 ---------- */
body.lay-m{padding-bottom:calc(76px + env(safe-area-inset-bottom))}
body.lay-m #app>nav,body.lay-m #app>.navlabel{display:none!important}
body.lay-m header.top{flex-wrap:nowrap;padding:4px 0 8px;margin-bottom:10px;gap:8px}
body.lay-m header.top h1{font-size:1.05rem;letter-spacing:.06em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
body.lay-m .who{flex-wrap:nowrap;gap:6px;font-size:.82rem;margin-left:auto}
body.lay-m .who>*{white-space:nowrap;flex-shrink:0}
body.lay-m .who .demo{font-size:.78rem;padding:2px 6px}
body.lay-m header.top h1{flex:1 1 auto}
body.lay-m .pbtn{padding:2px;border-radius:50%;font-size:0;gap:0}
body.lay-m .pbtn>span:not(.pav){display:none}
body.lay-m .pbtn .pav{font-size:.9rem}
body.lay-m .coin{background:var(--panel2);border:1px solid var(--line);border-radius:6px;padding:3px 10px;white-space:nowrap}
body.lay-m .panel h2{font-size:1.08rem}
body.lay-m #view button{min-height:38px}
body.lay-m #view button.sm{min-height:32px}
#botbar{position:fixed;left:0;right:0;bottom:0;z-index:25;display:grid;grid-template-columns:repeat(5,1fr);background:var(--panel);border-top:1px solid var(--line);padding:4px 4px calc(4px + env(safe-area-inset-bottom))}
#botbar button{border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0 4px;border-radius:10px;color:var(--muted);font-size:.78rem;min-height:52px;position:relative;box-shadow:none}
#botbar button .bi{font-size:1.3rem;line-height:1;filter:grayscale(.6);opacity:.8}
#botbar button.on{color:var(--wine2);font-weight:700}
#botbar button.on .bi{filter:none;opacity:1}
#botbar button.on::after{content:"";position:absolute;top:0;left:30%;right:30%;height:3px;border-radius:0 0 3px 3px;background:var(--wine)}
.lay-bd{position:absolute;top:5px;left:calc(50% + 8px);min-width:8px;height:8px;border-radius:5px;background:var(--wine2)}
body.lay-m.chat-on.dock-mob:not(.sheet-open) #chatFab,body.lay-m #chatFab{display:none!important}   /* 폰: 채팅은 아래 탭으로 (내용을 안 가림) */
body.lay-m.chat-on.dock-mob:not(.sheet-open) .wrap{padding-bottom:16px}
body.lay-m.sheet-open #botbar{display:none}   /* 채팅을 열면 아래 탭이 입력칸을 가리지 않게 */
#moresheet{position:fixed;inset:0;z-index:24;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;animation:mfade .15s}
#moresheet .sh{width:100%;background:var(--panel);border-radius:16px 16px 0 0;padding:14px 14px calc(88px + env(safe-area-inset-bottom));animation:shup .28s var(--ease-out,ease-out)}
#moresheet .grab{width:40px;height:4px;border-radius:2px;background:var(--line);margin:0 auto 12px}
#moresheet .g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#moresheet .g button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 4px;border-radius:12px;font-size:.85rem;position:relative}
#moresheet .g button .bi{font-size:1.5rem}
#moresheet .g button.on{background:var(--wine);color:#fff;border-color:var(--wine2)}
#moresheet .g .lay-bd{top:8px;left:calc(50% + 12px)}
@keyframes shup{from{transform:translateY(100%)}to{transform:none}}
/* 도트 스타일 */
html.px #botbar{border-top:2px solid var(--frame);box-shadow:0 -3px 0 0 rgba(0,0,0,.25)}
html.px #botbar button{border-radius:0}
html.px #botbar button.on::after{border-radius:0;left:25%;right:25%}
html.px #botbar button.on::before{display:none}
html.px .lay-bd{border-radius:0}
html.px #moresheet .sh{border-radius:0;border-top:2px solid var(--frame)}
html.px #moresheet .grab{border-radius:0}
html.px #moresheet .g button{border-radius:0}

/* ---------- PC: 왼쪽 옆 메뉴 ---------- */
body.lay-d{padding-left:224px}
body.lay-d #app>nav,body.lay-d #app>.navlabel{display:none!important}
#sidenav{position:fixed;left:0;top:0;bottom:0;width:224px;z-index:23;background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column;padding:calc(16px + env(safe-area-inset-top)) 12px 12px;overflow-y:auto;overflow-x:visible}
#sidenav header.top{display:block;border:none;padding:0 4px 12px;margin:0 0 6px;border-bottom:1px solid var(--line)}
#sidenav header.top h1{font-size:1.2rem;margin-bottom:10px}
#sidenav .who{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
#sidenav .pmenu{flex:1 1 100%}
#sidenav .pbtn{width:100%;border-radius:12px;padding:6px 10px 6px 6px}
#sidenav .pbtn>span:nth-child(2){flex:1;min-width:0;text-align:left;line-height:1.25;overflow:hidden;text-overflow:ellipsis}
#sidenav .pbtn small{display:block}
#sidenav .pdrop{left:0!important;right:auto!important;min-width:100%}
#sidenav .coin{font-size:1rem}
#sidenav .sgrp{font-size:.84rem;color:var(--muted);margin:14px 8px 4px}
#sidenav .sbtn{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:none;background:none;box-shadow:none;padding:9px 10px;border-radius:9px;font-size:.92rem;position:relative;margin:1px 0}
#sidenav .sbtn .bi{width:1.4em;text-align:center;font-size:1.05rem}
#sidenav .sbtn:hover:not(.on){background:var(--panel2)}
#sidenav .sbtn.on{background:var(--wine);color:#fff;font-weight:700}
#sidenav .sbtn.add{color:var(--muted);font-size:.86rem}
#sidenav .sbtn .cnt{margin-left:auto;font-size:.82rem;background:var(--wine2);color:#fff;border-radius:9px;padding:0 7px;line-height:1.5}
#sidenav .sbtn.on .cnt{background:#fff;color:var(--wine)}
#sidenav .sbtn .lay-bd{position:static;margin-left:auto}
#sidenav .sbtn.on .lay-bd,#moresheet .g button.on .lay-bd{background:#fff}
/* 노트북처럼 낮은 화면: 메뉴가 스크롤 없이 다 보이게 */
@media (max-height:800px){#sidenav{padding-top:12px}#sidenav header.top{padding-bottom:8px}#sidenav header.top h1{margin-bottom:6px}#sidenav .sgrp{margin:8px 8px 2px}#sidenav .sbtn{padding:6px 10px;margin:0}}
@media (max-height:660px){#sidenav .sgrp{margin:5px 8px 0;font-size:.8rem}#sidenav .sbtn{padding:4px 10px}#sidenav header.top h1{font-size:1.08rem}}
body.lay-d .wrap{padding-top:calc(20px + env(safe-area-inset-top))}
body.lay-d #view>.panel:first-child{margin-top:0}
html.px #sidenav{border-right:2px solid var(--frame)}
html.px #sidenav .sbtn,html.px #sidenav .pbtn{border-radius:0}
html.px #sidenav .sbtn.on::before{content:"▶";font-size:.65em;position:absolute;left:-2px;color:var(--gold2)}
html.px #sidenav .sbtn .cnt{border-radius:0}
`;
  const st = document.createElement('style'); st.id = 'layoutCss'; st.textContent = css; document.head.appendChild(st);

  /* PL 메뉴를 PC 옆 메뉴에서 묶는 이름 */
  const PL_GROUP = { room: '저택', map: '저택', book: '저택', items: '저택', memo: '기록', board: '기록', cal: '소식', news: '소식', lobby: '나' };
  const EMPTY_IC = [['물건', '🎒'], ['쪽지', '📜'], ['글', '📰'], ['세션', '📅'], ['장소', '🗺'], ['일정', '🔎'], ['달', '🗓'], ['대화', '💬'], ['예약', '🔎']];
  let MORE = false;

  function readNav() {   // render()가 그린 위쪽 탭을 읽어서 [{key, ic, lb, on, badge}]
    const out = [];
    document.querySelectorAll('#app>nav').forEach((nav, gi) => {
      const lab = nav.previousElementSibling && nav.previousElementSibling.classList.contains('navlabel') ? nav.previousElementSibling.textContent.trim() : '';
      nav.querySelectorAll('button').forEach(b => {
        const click = b.getAttribute('onclick') || '', key = (click.match(/go\('([^']+)'\)/) || [])[1] || (click === 'navEdit()' ? '+nav' : '');
        const ni = b.querySelector('.ni'), nl = b.querySelector('.nl'); let ic, lb;
        if (ni) { ic = icText(ni).trim(); lb = nl ? nl.childNodes[0].textContent : ''; }
        else { const t = icText(b).replace(/\s*\d+\s*$/, '').trim(), m = t.match(/^(\S+)\s+(.*)$/); ic = m ? m[1] : '•'; lb = m ? m[2] : t; }
        const d = b.querySelector('.dot'), num = d ? (b.textContent.match(/(\d+)\s*$/) || [])[1] : null;
        out.push({ key, click, ic, lb: lb.trim(), on: b.classList.contains('on'), dot: !!d, num, grp: lab });
      });
    });
    return out;
  }
  const bd = x => x.num ? `<span class="cnt">${x.num}</span>` : x.dot ? '<span class="lay-bd"></span>' : '';

  function mobile(items) {
    document.body.classList.add('lay-m');
    const main = items.slice(0, 4), rest = items.slice(4), restOn = rest.find(x => x.on);
    const btn = (x, inSheet) => `<button class="${x.on && (inSheet || !MORE) ? 'on' : ''}" onclick="layMore(false);${x.click}"><span class="bi">${x.ic}</span><span>${x.lb}</span>${x.dot ? '<span class="lay-bd"></span>' : ''}</button>`;
    let bar = document.getElementById('botbar'); if (!bar) { bar = document.createElement('div'); bar.id = 'botbar'; document.body.appendChild(bar); }
    if (!rest.length) { bar.style.gridTemplateColumns = `repeat(${main.length},1fr)`; bar.innerHTML = main.map(x => btn(x)).join(''); }
    else {
      bar.style.gridTemplateColumns = '';
      bar.innerHTML = main.map(x => btn(x)).join('') + `<button class="${restOn || MORE ? 'on' : ''}" onclick="layMore(${!MORE})"><span class="bi">${restOn && !MORE ? restOn.ic : '☰'}</span><span>${restOn && !MORE ? restOn.lb : '더보기'}</span>${rest.some(x => x.dot) ? '<span class="lay-bd"></span>' : ''}</button>`;
    }
    if (document.body.classList.contains('chat-on') && typeof openDock === 'function') {   // 맨 끝에 채팅
      bar.insertAdjacentHTML('beforeend', '<button id="botchat" onclick="layMore(false);openDock()"><span class="bi">💬</span><span>채팅</span></button>');
      bar.style.gridTemplateColumns = `repeat(${bar.children.length},1fr)`; chatDot();
    }
    let sh = document.getElementById('moresheet'); if (sh) sh.remove();
    if (MORE && rest.length) {
      sh = document.createElement('div'); sh.id = 'moresheet'; sh.onclick = e => { if (e.target === sh) layMore(false); };
      sh.innerHTML = `<div class="sh"><div class="grab"></div><div class="g">${rest.map(x => btn(x, true)).join('')}</div></div>`; document.body.appendChild(sh);
    }
  }

  function chatDot() {   // 안 읽은 채팅 표시를 아래 탭에도
    const b = document.getElementById('botchat'), f = document.getElementById('chatFab'); if (!b) return;
    const on = !!(f && f.querySelector('.dot')), d = b.querySelector('.lay-bd'); if (on && !d) b.insertAdjacentHTML('beforeend', '<span class="lay-bd"></span>'); else if (!on && d) d.remove();
  }
  let chatOn = null;
  setInterval(() => { const c = document.body.classList.contains('chat-on'); if (c !== chatOn) { chatOn = c; try { layout(); } catch (e) {} } else chatDot(); }, 700);

  function desktop(items) {
    document.body.classList.add('lay-d');
    let side = document.getElementById('sidenav'); if (!side) { side = document.createElement('aside'); side.id = 'sidenav'; document.body.appendChild(side); }
    const hdr = document.querySelector('#app>header.top');
    const groups = []; items.forEach(x => { const g = x.grp || PL_GROUP[x.key] || '저택';   // 내가 넣은 메뉴도 저택 묶음으로
      let G = groups.find(y => y.n === g); if (!G) groups.push(G = { n: g, xs: [] }); G.xs.push(x); });
    side.innerHTML = '';
    if (hdr) side.appendChild(hdr);
    const navHtml = groups.map(G => `${G.n ? `<div class="sgrp">${G.n}</div>` : ''}${G.xs.map(x => `<button class="sbtn ${x.on ? 'on' : ''}${x.key === '+nav' ? ' add' : ''}" onclick="${x.click}"><span class="bi">${x.ic}</span><span>${x.lb}</span>${bd(x)}</button>`).join('')}`).join('');
    side.insertAdjacentHTML('beforeend', `<div class="snav">${navHtml}</div>`);
  }

  function clear() {
    document.body.classList.remove('lay-m', 'lay-d');
    ['botbar', 'moresheet', 'sidenav'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); });
  }

  /* 머리글(제목 · 은화 · 프로필)은 PC에서 옆 메뉴로 옮겨 둠. 옆 메뉴를 다시 만들거나 없애기 전에 제자리로 돌려놓기 (안 그러면 창 크기만 바꿔도 사라짐) */
  function hdBack() { const h = document.querySelector('#sidenav>header.top'), a = document.getElementById('app'); if (!h || !a) return; if (a.querySelector(':scope>header.top')) h.remove(); else a.prepend(h); }
  function layout() {
    const sn = document.getElementById('sidenav'), sy = sn ? sn.scrollTop : 0;
    layoutIn(); const s2 = document.getElementById('sidenav'); if (s2 && sy) s2.scrollTop = sy;
  }
  function layoutIn() {
    hdBack();
    const items = document.querySelector('#app>nav') ? readNav() : [];
    const w = window.innerWidth;
    if (!items.length) { clear(); return; }
    if (w <= 560) { ['sidenav'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); document.body.classList.remove('lay-d'); mobile(items); }
    else if (w >= 1000) { ['botbar', 'moresheet'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); document.body.classList.remove('lay-m'); desktop(items); }
    else clear();
    emptyBox();
  }
  function emptyBox() {
    // 빈 화면 안내: "…없어요." 같은 짧은 문장에 아이콘 · 점선 상자
    document.querySelectorAll('#view p.muted').forEach(p => {
      const t = p.textContent.trim();
      if (!p.querySelector(':not(.lni,.lni *)') && /(없어요|없음|않았어요)[.)]?$/.test(t) && t.length < 40) { p.classList.add('empty2'); p.classList.remove('empty'); const k = EMPTY_IC.find(([w]) => t.includes(w)); p.dataset.ic = k ? k[1] : '🕯'; if (k && lnOn() && !p.querySelector('.lni')) p.prepend(lnIcon(p.dataset.ic)); }
    });
  }
  window.layMore = v => { MORE = !!v; layout(); };
  window.layout = layout;
  const _render = render;
  render = function () { const r = _render.apply(this, arguments); try { if (typeof NAV_KEEP !== 'undefined' && NAV_KEEP) emptyBox(); else layout(); } catch (e) { console.error('layout', e); } return r; };
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { try { layout(); } catch (e) {} }, 120); });
})();
