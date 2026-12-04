/* =========================================================
   햄카타 — 은식기 닦기 (리듬)  ·  유튜브 노래 · 난이도 · 큰 버튼 · 판정 표시
   노래 목록은 누구나 고르는 화면의 🎵 노래 관리에서 만듦 (KP는 🗂 데이터 관리에도 있음, settings/game.songs)
   박자: BPM 자동 생성, 또는 KP가 들으면서 두드려 녹화한 채보
   채보 저장 형식: 숫자 배열 v = round(초×100)×4 + 줄(0~2)   (Firestore는 2중 배열을 못 담아서)
   ========================================================= */
let SONGS = [];
const RDIFF = {
  easy:   { n: '쉬움',   fall: 2.4,  per: .12, good: .21, step: 2 },
  normal: { n: '보통',   fall: 1.75, per: .09, good: .16, step: 1 },
  hard:   { n: '어려움', fall: 1.3,  per: .07, good: .12, step: 1, half: .3 }
};
let RSEL = { song: '', diff: 'easy' };
try { const o = JSON.parse(localStorage.getItem('peccata_rsel') || '{}'); Object.assign(RSEL, o); } catch (e) {}
const rSave = () => { try { localStorage.setItem('peccata_rsel', JSON.stringify(RSEL)); } catch (e) {} };
const rLat = () => (+RSEL.lat || 0) / 1000;
/* 키 설정 (기기마다 저장) */
/* 줄 수 (3·4·5) · 줄마다 키 */
const KEYDEF = { 3: ['a', 's', 'd'], 4: ['d', 'f', 'j', 'k'], 5: ['d', 'f', ' ', 'j', 'k'] }, LANE_IC = ['🍴', '🔪', '🥄', '🫖', '🍵'];
/* 도트 그림 (img/rhythm): 식기 8종 · 찻주전자 · 개수대 배경 · 판정 놋쇠 봉 · 수세미 · 화살표 · 거품. 못 불러오면 코드 그림 */
const RIMG = {}; ['dish0', 'dish1', 'dish2', 'dish3', 'dish4', 'dish5', 'dish6', 'dish7', 'teapot', 'bg', 'rail', 'sponge', 'arrow', 'bubble'].forEach(n => { const im = new Image(); im.onload = () => RIMG[n] = im; im.src = `img/rhythm/${n}.png`; });
const LANE_PIC = ['dish3', 'dish5', 'dish4', 'teapot', 'dish2'], lanePic = (i, h) => `<img src="img/rhythm/${LANE_PIC[i]}.png" alt="${LANE_IC[i]}" style="height:${h}px;image-rendering:pixelated;pointer-events:none;display:block;margin:0 auto">`;
const RN = () => [3, 4, 5].includes(+RSEL.lanes) ? +RSEL.lanes : 3;
if (Array.isArray(RSEL.keys) && RSEL.keys.length === 3) { RSEL.keysN = Object.assign({}, RSEL.keysN, { 3: RSEL.keys }); delete RSEL.keys; }
const keysFor = n => { const k = (RSEL.keysN || {})[n]; return Array.isArray(k) && k.length === n ? k : KEYDEF[n]; };
const rKeys = () => keysFor(RN());
const keyName = k => ({ ' ': 'Space', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', enter: 'Enter', shift: 'Shift', control: 'Ctrl', alt: 'Alt', tab: 'Tab' }[k] || (k.length === 1 ? k.toUpperCase() : k));
const rLane = (k, n) => keysFor(n || RN()).indexOf((k || '').toLowerCase());
let RKEY_WAIT = -1;
function rLatAdd(d) { RSEL.lat = Math.max(-300, Math.min(300, (+RSEL.lat || 0) + d)); RSEL._latOpen = true; rSave(); render(); }
function rKeySet(i) {
  RKEY_WAIT = i; render();
  const h = e => { e.preventDefault(); e.stopPropagation(); document.removeEventListener('keydown', h, true); const k = (e.key || '').toLowerCase();
    if (k !== 'escape') { const n = RN(), ks = rKeys().slice(), j = ks.indexOf(k); if (j >= 0) ks[j] = ks[i]; ks[i] = k; RSEL.keysN = Object.assign({}, RSEL.keysN, { [n]: ks }); rSave(); }
    RKEY_WAIT = -1; render(); };
  document.addEventListener('keydown', h, true);
}
const ytId = u => { u = String(u || '').trim(); const m = u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(u) ? u : ''; };
const encNotes = a => a.map(n => Math.round(n.t * 100) * 4 + n.l), decNotes = a => (a || []).map(v => ({ t: Math.floor(v / 4) / 100, l: v % 4 }));

/* ---------- 유튜브 ---------- */
let YT_READY = null;
function ytLoad() {
  if (window.YT && YT.Player) return Promise.resolve(true);
  if (YT_READY) return YT_READY;
  YT_READY = new Promise(res => {
    const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { try { prev && prev(); } catch (e) {} res(true); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { YT_READY = null; res(false); }; document.head.appendChild(s);
    setTimeout(() => res(!!(window.YT && YT.Player)), 9000);
  });
  return YT_READY;
}
function ytMake(elId, id, start, ev) {
  return new YT.Player(elId, { videoId: id, width: '100%', height: '100%',
    playerVars: { start: Math.floor(start || 0), controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3 },
    events: { onReady: e => ev.ready && ev.ready(e.target), onStateChange: e => ev.state && ev.state(e.data), onError: e => ev.err && ev.err(e.data) } });
}
/* 영상 시각을 부드럽게: getCurrentTime은 듬성듬성 바뀌어서 사이를 시계로 채움 */
function ytClock(pl) {
  let base = 0, at = performance.now(), run = false;
  return {
    sync() { try { const st = pl.getPlayerState(), t = pl.getCurrentTime(), now = performance.now(); run = st === 1; const est = base + (run ? (now - at) / 1000 : 0); if (!run || Math.abs(est - t) > .07) { base = t; at = now; } } catch (e) {} },
    now() { return base + (run ? (performance.now() - at) / 1000 : 0); },
    playing: () => run
  };
}
const ytErrTxt = c => c === 101 || c === 150 ? '이 영상은 다른 사이트에서 재생할 수 없게 막혀 있음' : c === 100 ? '영상을 찾을 수 없음' : '영상을 재생하지 못함';

/* ---------- 박자 (채보) ---------- */
function rChart(song, diff, t0, t1, N) {
  N = N || 3; const D = RDIFF[diff], out = [];
  if (song && song.notes && song.notes.length) {
    const gap = diff === 'easy' ? .42 : diff === 'normal' ? .22 : 0; let last = -9;
    const HD = {}; (song.hd || []).forEach((v, i, a) => { if (i % 2 === 0) HD[v] = a[i + 1] / 100; });   // 녹화 때 꾹 누른 길이
    decNotes(song.notes).map((n, i) => Object.assign(n, HD[song.notes[i]] ? { d: HD[song.notes[i]] } : {})).filter(n => n.t >= t0 + .8 && n.t <= t1).sort((a, b) => a.t - b.t).forEach(n => { if (n.t - last >= gap) { out.push(n); last = n.t; } else if (n.t - last < .03 && diff !== 'easy') out.push(n); });
    if (N !== 3) { let pl = -1, pt = -9, sh = 0; out.forEach(n => { let l = Math.round(n.l * (N - 1) / 2); if (l === pl && n.t - pt < .6) { sh = (sh + 1) % 2; l = Math.max(0, Math.min(N - 1, l + (sh ? 1 : -1))); } pl = l; pt = n.t; n.l = l; }); }   // 3줄로 녹화한 박자를 4·5줄에 펼치기
    return rDecor(out, diff, N, (song.id || '') + diff, false);
  }
  const bpm = song ? +song.bpm || 110 : 104, beat = 60 / bpm, off = song ? +song.offset || 0 : 0, R = seedRand((song ? song.id : 'free') + diff);
  let k = Math.ceil((t0 + 1.6 - off) / beat), prev = -1, rep = 0;
  for (; off + k * beat <= t1 - .4; k += D.step) {
    const t = off + k * beat; let l = Math.floor(R() * N); if (l === prev && ++rep >= 2) { l = (l + 1 + Math.floor(R() * (N - 1))) % N; rep = 0; } else if (l !== prev) rep = 0; prev = l;
    out.push({ t, l });
    if (D.half && R() < D.half && t + beat / 2 <= t1 - .4) out.push({ t: t + beat / 2, l: (l + 1 + Math.floor(R() * (N - 1))) % N });
    if (diff === 'hard' && R() < .08) out.push({ t, l: (l + 1 + Math.floor(R() * (N - 1))) % N });
  }
  return rDecor(out.sort((a, b) => a.t - b.t), diff, N, (song ? song.id : 'free') + diff + 'x', true, beat);
}
/* 롱 노트(꾹 누르기: d초) · 밀기 노트(s = -1 왼쪽 / 1 오른쪽). 쉬움은 롱만, 보통부터 밀기도 */
function rDecor(out, diff, N, key, auto, beat) {
  const R = seedRand(key), res = [], useH = RSEL.hold !== false, useS = RSEL.slide !== false; let busy = -1;   // 고르는 화면에서 끈 특수 노트는 안 나옴
  out.forEach(n => {
    if (n.t < busy) { if (diff === 'hard' && !n.d) res.push(n); return; }   // 롱 노트 누르는 동안은 비움 (어려움은 다른 줄만)
    if (auto && !n.d && R() < (diff === 'easy' ? .14 : .11)) n.d = +(beat * (R() < .5 ? 1 : 2) * (diff === 'easy' ? 2 : 1)).toFixed(2);
    if (n.d && (n.d < .3 || !useH)) delete n.d;
    if (!n.d && useS && diff !== 'easy' && N > 1 && R() < (diff === 'hard' ? .2 : .13)) n.s = n.l === 0 ? 1 : n.l === N - 1 ? -1 : R() < .5 ? -1 : 1;
    if (n.d) busy = n.t + n.d + .15; res.push(n);
  });
  if (diff === 'hard') { const hl = {}; return res.filter(n => { const ok = !hl[n.l] || n.t >= hl[n.l]; if (ok && n.d) hl[n.l] = n.t + n.d + .15; return ok; }); }
  return res;
}

/* ---------- 고르는 화면 ---------- */
VIEWS.silver = () => {
  const songs = SONGS.filter(s => s.yt), cur = songs.find(s => s.id === RSEL.song);
  const sbtn = (id, ic, t, sub) => `<button class="item" style="width:100%;margin:4px 0;text-align:left;${RSEL.song === id ? 'border-color:var(--gold2);background:var(--panel2)' : ''}" onclick="RSEL.song='${id}';rSave();render()"><div><b>${ic} ${esc(t)}</b><div class="muted" style="font-size:.78rem">${sub}</div></div>${RSEL.song === id ? '<b style="color:var(--gold2)">✓</b>' : ''}</button>`;
  return `<div class="panel"><h2>🍴 은식기 닦기</h2><div id="rsel"><p class="muted">식기가 놋쇠 봉에 닿을 때 그 줄을 누름 (키보드도 됨) · ${capTxt('silver')}</p>
   <h3>🎵 노래</h3>${sbtn('', '🔔', '노래 없이', '기본 박자 · 40초')}
   ${songs.map(s => sbtn(s.id, s.notes && s.notes.length ? '🎙' : '🎵', s.title || '제목 없음', `${s.notes && s.notes.length ? '녹화한 박자' : 'BPM ' + s.bpm} · ${s.len || 60}초`)).join('')}
   ${!songs.length ? '<p class="muted" style="font-size:.8rem">아래 🎵 노래 관리에서 노래를 넣으면 여기에 나옴.</p>' : ''}
   <h3>난이도</h3><div class="toggles">${Object.entries(RDIFF).map(([k, d]) => `<button class="${RSEL.diff === k ? 'on' : ''}" onclick="RSEL.diff='${k}';rSave();render()">${d.n}</button>`).join('')}</div>
   <h3>특수 노트</h3><div class="toggles"><button class="${RSEL.hold !== false ? 'on' : ''}" onclick="RSEL.hold=RSEL.hold===false;rSave();render()">꾹 누르기</button><button class="${RSEL.slide !== false ? 'on' : ''}" onclick="RSEL.slide=RSEL.slide===false;rSave();render()">밀기</button></div>
   <p class="muted" style="font-size:.76rem;margin:2px 0">밀기는 보통·어려움에만 나옴 · 키보드로 할 땐 밀기를 끄는 걸 추천</p>
   <h3>줄 수</h3><div class="toggles">${[3, 4, 5].map(n => `<button class="${RN() === n ? 'on' : ''}" onclick="RSEL.lanes=${n};rSave();render()">${n}줄</button>`).join('')}</div>
   <details style="margin:8px 0" ${RKEY_WAIT >= 0 ? 'open' : ''}><summary class="muted">⌨ 키보드 키 바꾸기 (${rKeys().map(keyName).join(' ')})</summary><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${LANE_IC.slice(0, RN()).map((e, i) => `<button style="flex:1" class="${RKEY_WAIT === i ? 'on' : ''}" onclick="rKeySet(${i})">${e} ${RKEY_WAIT === i ? '키를 누름…' : `<b>${esc(keyName(rKeys()[i]))}</b>`}</button>`).join('')}</div><p class="muted" style="font-size:.78rem">버튼을 누른 뒤 쓰고 싶은 키를 누름 (Esc는 취소).</p></details>
   <details style="margin:8px 0" ${RSEL._latOpen ? 'open' : ''} ontoggle="RSEL._latOpen=this.open"><summary class="muted">🎚 박자 보정 (지금 <b id="latV">${(+RSEL.lat || 0) > 0 ? '+' : ''}${+RSEL.lat || 0}ms</b>)</summary>
     <input type="range" min="-300" max="300" step="1" value="${+RSEL.lat || 0}" style="width:100%;margin-top:6px" oninput="RSEL.lat=+this.value;rSave();document.getElementById('latV').textContent=(this.value>0?'+':'')+this.value+'ms'">
     <div class="row" style="gap:4px;flex-wrap:wrap">${[-10, -1, 1, 10].map(d => `<button class="sm" onclick="rLatAdd(${d})">${d > 0 ? '+' : ''}${d}</button>`).join('')}<button class="sm" onclick="RSEL.lat=0;rSave();render()">0으로</button><button class="sm primary" onclick="rCalib()">🎯 자동 보정</button></div>
     <p class="muted" style="font-size:.78rem">늦으면 −, 빠르면 + · 자동 보정: 똑딱에 맞춰 두드리기</p></details></div>
   <div id="gbox"><button class="primary" style="width:100%;padding:14px;font-size:1.1rem" onclick="silverStart()">▶ ${cur ? esc(cur.title) : '노래 없이'} · ${RDIFF[RSEL.diff].n}</button></div></div>
   ${`<details id="rsongs" style="margin-top:8px" ${RSEL._songsOpen ? 'open' : ''} ontoggle="RSEL._songsOpen=this.open"><summary class="muted">🎵 노래 관리 · 박자 맞추기 · 녹화</summary>${songsPanel()}</details>`}</div>`;
};

/* ---------- 게임 ---------- */
let RG = null;
async function silverStart() {
  const song = SONGS.find(s => s.id === RSEL.song && s.yt) || null, diff = RDIFF[RSEL.diff] ? RSEL.diff : 'easy', D = RDIFF[diff];
  const b = gbox(); if (!b) return; const sel = $('#rsel'); if (sel) sel.style.display = 'none';
  const N = RN(), W = 120, H = 170, LW = W / N, LX = Array.from({ length: N }, (_, i) => (i + .5) * LW), HIT = 140, TOP = -6, NW = Math.min(16, LW - 6);
  b.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b id="ghud">준비…</b><button class="sm" onclick="silverQuit()">그만두기</button></div>
   <div style="position:relative;max-width:360px;margin:auto;overflow:hidden;border-radius:6px 6px 0 0;background:#1a1010">
   ${song ? `<div class="rgvid"><div id="ytEl"></div></div>` : ''}
   <canvas id="gcv" style="position:relative;width:100%;aspect-ratio:${W}/${H};image-rendering:pixelated;touch-action:none;display:block;background:${song ? 'transparent' : '#1a1010'}"></canvas>
   <div id="rgOver" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);border-radius:6px 6px 0 0"><button class="primary" id="rgGo" style="padding:14px 22px;font-size:1.15rem" disabled>${song ? '영상 불러오는 중…' : '▶ 시작'}</button></div></div>
   <p class="muted" style="text-align:center;font-size:.75rem;margin:4px 0">화면의 줄을 톡 · PC: ${rKeys().map(keyName).join(' · ')} 키</p>`;
  const cv = $('#gcv'), cw = cv.clientWidth || 300, S = Math.max(4, 4 * Math.round(cw / W * (window.devicePixelRatio || 1) / 4));   // 4의 배수 → 반 칸 도트 · 접시는 반의 반 칸
  cv.width = W * S; cv.height = H * S; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const hs = S / 2, q = v => Math.round(v * 2) * hs;
  const px = (x, y, w, h, c) => { g.fillStyle = c; const X = q(x), Y = q(y); g.fillRect(X, Y, Math.max(hs, q(x + w) - X), Math.max(hs, q(y + h) - Y)); };
  const qs = S / 4, q4 = v => Math.round(v * 4) * qs, px4 = (x, y, w, h, c) => { g.fillStyle = c; const X = q4(x), Y = q4(y); g.fillRect(X, Y, Math.max(qs, q4(x + w) - X), Math.max(qs, q4(y + h) - Y)); };
  px4.img = (im, x, y, w, h, flip) => { g.imageSmoothingEnabled = false; const X = q4(x), Y = q4(y), Ww = q4(x + w) - X, Hh = q4(y + h) - Y; if (flip) { g.save(); g.translate(X + Ww, Y); g.scale(-1, 1); g.drawImage(im, 0, 0, Ww, Hh); g.restore(); } else g.drawImage(im, X, Y, Ww, Hh); };
  const txt = (s, x, y, c, sz) => { g.font = `700 ${Math.round(sz * S)}px Galmuri11, monospace`; g.textAlign = 'center'; g.fillStyle = '#140c06'; g.fillText(s, (x + .6) * S, (y + .6) * S); g.fillStyle = c; g.fillText(s, x * S, y * S); };
  const t0 = song ? +song.start || 0 : 0, t1 = song ? t0 + (+song.len || 60) : 40;
  const R = RG = { song, diff, notes: rChart(song, diff, t0, t1, N), score: 0, combo: 0, best: 0, per: 0, good: 0, miss: 0, fx: [], bub: [], flash: Array(N).fill(0), judge: null, over: false, started: false, pl: null, clk: null, tick: -1 };
  const total = R.notes.length;
  // 시계: 영상이 있으면 영상 시각, 없으면 내 시계 + 똑딱 소리
  let freeAt = 0; const T = () => (R.clk ? R.clk.now() : (performance.now() - freeAt) / 1000) + rLat();
  R.T = T;
  const go = $('#rgGo');
  const begin = () => { if (R.started) return; R.started = true; const o = $('#rgOver'); if (o) o.style.display = 'none'; if (!song) freeAt = performance.now(); sfx('tap'); };
  if (song) {
    const ok = await ytLoad();
    if (!ok || !window.YT) { toast('유튜브를 불러오지 못해서 노래 없이 함'); RSEL.song = ''; return silverStart(); }
    R.pl = ytMake('ytEl', song.yt, t0, {
      ready: p => { R.clk = ytClock(p); try { p.seekTo(t0, true); p.pauseVideo(); } catch (e) {} if (go && document.body.contains(go)) { go.disabled = false; go.textContent = '▶ 시작'; } },
      state: s => { if (s === 1 && !R.started) begin(); },
      err: c => { toast(ytErrTxt(c)); if (go) { go.disabled = false; go.textContent = '노래 없이 시작'; go.onclick = () => { try { R.pl.destroy(); } catch (e) {} R.pl = null; R.clk = null; begin(); }; } }
    });
    go.onclick = () => { if (!R.pl || !R.clk) return; go.disabled = true; go.textContent = '재생 중…'; try { R.pl.seekTo(t0, true); R.pl.playVideo(); } catch (e) {} };
  } else { go.disabled = false; go.onclick = begin; }
  // 누르기
  const burst = (l, pf) => { for (let k = 0; k < (pf ? 10 : 5); k++) { const a = Math.random() * 6.28, sp = 20 + Math.random() * 40; R.fx.push({ x: LX[l], y: HIT, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, t: .45 }); }
    for (let k = 0; k < (pf ? 7 : 4); k++) R.bub.push({ x: LX[l] + (Math.random() - .5) * LW * .6, y: HIT + 4 + Math.random() * 6, r: 1.2 + Math.random() * 2.6, vy: -(10 + Math.random() * 22), vx: (Math.random() - .5) * 10, t: .7 + Math.random() * .5 }); };
  const good = (n, pf, l, bonus) => { n.done = true; R.combo++; R.best = Math.max(R.best, R.combo); pf ? R.per++ : R.good++; R.score += (pf ? 3 : 1) * (1 + Math.min(R.combo, 30) / 10) + (bonus || 0);
    R.judge = { s: pf ? 'PERFECT' : 'GOOD', c: pf ? '#ffe08a' : '#e8ecf4', t: 0 }; burst(l, pf); sfx('tap'); if (typeof buzz === 'function') buzz(pf ? 14 : 8); };
  window.rMiss = (n, txt) => { n.done = true; n.miss = true; n.arm = null; if (R.hold) R.hold.forEach((h, i) => { if (h === n) R.hold[i] = null; }); R.miss++; R.combo = 0; R.judge = { s: txt || 'MISS', c: '#ff7a7a', t: 0 }; };
  window.rHoldEnd = (n, ok) => { if (n.done) return; R.hold[n.l] = null; if (ok) good(n, n.hit === 'p', n.l, 2 * (1 + Math.min(R.combo, 30) / 10)); else rMiss(n, '손을 뗌'); };
  R.hold = Array(N).fill(null);
  const slideTo = l => { const n = R.notes.find(x => x.arm && x.arm.to === l); if (!n) return false; const pf = n.arm.pf; n.arm = null; good(n, pf, l); return true; };
  const rel = l => { const n = R.hold[l]; if (!n || n.done) return; if (T() < n.t + n.d - .15) rHoldEnd(n, false); else rHoldEnd(n, true); };
  const splash = l => { for (let k = 0; k < 5; k++) R.bub.push({ x: LX[l] + (Math.random() - .5) * LW * .7, y: HIT + 6 + Math.random() * 8, r: 1 + Math.random() * 2.2, vy: -(14 + Math.random() * 26), vx: (Math.random() - .5) * 14, t: .45 + Math.random() * .4 }); R.ring.push({ x: LX[l], t: 0 }); };   // 누를 때마다 물결 + 거품
  R.ring = [];
  const tap = l => { if (!R.started || R.over) return; R.flash[l] = .14; splash(l); if (slideTo(l)) return; const now = T(); let bi = -1, bd = 9;
    R.notes.forEach((n, i) => { if (n.l === l && !n.done && !n.hit && !n.arm) { const d = Math.abs(n.t - now); if (d < bd) { bd = d; bi = i; } } });
    if (bi >= 0 && bd <= D.good) { const n = R.notes[bi], pf = bd <= D.per;
      if (n.d) { n.hit = pf ? 'p' : 'g'; R.hold[l] = n; R.combo++; R.best = Math.max(R.best, R.combo); R.score += (pf ? 3 : 1) * (1 + Math.min(R.combo, 30) / 10); R.judge = { s: '꾹!', c: '#bfe6ff', t: 0 }; burst(l, pf); sfx('tap'); }   // 롱: 끝까지 누르고 있기
      else if (n.s) { n.arm = { at: now, pf, to: l + n.s }; R.judge = { s: n.s < 0 ? '◀ 밀기' : '밀기 ▶', c: '#bfe6ff', t: 0 }; sfx('tap'); }   // 밀기: 누른 채 옆 줄로
      else good(n, pf, l); }
    else if (bi >= 0 && bd < D.good * 2.2) { R.combo = 0; R.judge = { s: '조금 빠름', c: '#e8a080', t: 0 }; }
  };
  const PL = {}, laneAt = cx => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor((cx - r.left) / r.width * N))); };   // 손가락마다 누른 줄
  b.querySelectorAll('.rgbtn').forEach(el => { el.onpointerdown = e => { e.preventDefault(); PL[e.pointerId] = +el.dataset.l; tap(+el.dataset.l); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 110); }; });
  cv.onpointerdown = e => { const l = laneAt(e.clientX); PL[e.pointerId] = l; tap(l); };
  const pu = e => { if (PL[e.pointerId] == null) return; const l = PL[e.pointerId]; delete PL[e.pointerId]; rel(l); };
  const pm = e => { if (PL[e.pointerId] == null || !R.notes.some(n => n.arm)) return; const l = laneAt(e.clientX); if (l !== PL[e.pointerId] && slideTo(l)) { R.flash[l] = .14; } };   // 밀기: 누른 채로 옆 줄로 움직임
  document.addEventListener('pointerup', pu); document.addEventListener('pointercancel', pu); document.addEventListener('pointermove', pm);
  const kd = e => { const l = rLane(e.key); if (l < 0 || e.repeat) return; e.preventDefault(); tap(l); const bt = b.querySelectorAll('.rgbtn')[l]; if (bt) { bt.classList.add('on'); setTimeout(() => bt.classList.remove('on'), 110); } };
  const ku = e => { const l = rLane(e.key); if (l >= 0) rel(l); };
  document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
  // 그리기
  const bpm = song && !(song.notes && song.notes.length) ? +song.bpm || 110 : song ? 0 : 104, beat = bpm ? 60 / bpm : 0, off = song ? +song.offset || 0 : 0;
  let raf = 0, last = performance.now(), syncT = 0;
  const loop = nowMs => { const dt = Math.min(.05, (nowMs - last) / 1000); last = nowMs;
    if (R.clk && (syncT -= dt) <= 0) { R.clk.sync(); syncT = .25; }
    const now = R.started ? T() : t0;
    if (R.started) R.notes.forEach(n => { if (!n.done && !n.hit && !n.arm && now - n.t > D.good) rMiss(n); });
    if (R.started) R.notes.forEach(n => { if (n.done) return;
      if (n.hit && n.d && now >= n.t + n.d) rHoldEnd(n, true);   // 끝까지 누름
      if (n.arm && now - n.arm.at > .38) rMiss(n, '밀기!'); });
    // 똑딱 (노래 없을 때)
    if (R.started && !song && beat) { const bi = Math.floor((now - off) / beat); if (bi !== R.tick && bi >= 0) { R.tick = bi; rTick(bi % 4 === 0); } }
    if (song) { g.clearRect(0, 0, cv.width, cv.height); px(0, 0, W, H, 'rgba(26,14,8,.5)'); } else if (RIMG.bg) { g.imageSmoothingEnabled = false; g.drawImage(RIMG.bg, 0, 0, W * S, Math.round(W * S * RIMG.bg.height / RIMG.bg.width)); px(0, 0, W, H, 'rgba(30,20,14,.18)'); } else { px(0, 0, W, H, '#eceef2'); for (let y = 0; y < H; y += 12) { px(0, y, W, .5, '#dcdfe6'); px(0, y + .5, W, .5, '#f7f8fa'); } for (let x = 7; x < W; x += 23) for (let y = 3; y < H; y += 12) px(x + (y % 24 ? 0 : 11), y, 3, .5, '#d2d5de'); }
    LX.forEach((x, i) => { px(x - LW / 2, 0, LW, H, i % 2 ? 'rgba(240,232,214,.07)' : 'rgba(240,232,214,.11)'); px(x - LW / 2, 0, .5, H, 'rgba(0,0,0,.32)'); px(x - LW / 2 + .5, 0, .5, H, 'rgba(255,240,210,.06)');
      if (R.flash[i] > 0) { px(x - LW / 2, 0, LW, H, `rgba(255,230,150,${R.flash[i] * 1.6})`); R.flash[i] -= dt; } });
    const pulse = beat && R.started ? Math.max(0, 1 - (((now - off) / beat) % 1) * 4) : 0;
    px(0, HIT - 7, W, 14, `rgba(201,160,54,${.12 + pulse * .18})`); if (RIMG.rail) px4.img(RIMG.rail, 1, HIT - 2.25, W - 2, 4.5); else { px(2, HIT - 1.5, W - 4, 3, '#c9a036'); px(2, HIT - 1.5, W - 4, .5, '#fff2c0'); px(2, HIT - 1, W - 4, .5, '#ffe08a'); px(2, HIT + 1, W - 4, .5, '#8a6a20'); }
    LX.forEach(x => { const hw = LW / 2 - 4; px(x - hw, HIT - 6, hw * 2, 12, 'rgba(255,224,138,.16)'); px(x - hw, HIT - 6, hw * 2, .5, '#ffe08a'); px(x - hw, HIT + 5.5, hw * 2, .5, '#ffe08a'); px(x - hw, HIT - 6, .5, 12, 'rgba(255,224,138,.5)'); px(x + hw - .5, HIT - 6, .5, 12, 'rgba(255,224,138,.5)'); });
    R.notes.forEach(n => { if (n.done) return; let y = HIT - (n.t - now) / D.fall * (HIT - TOP); const yT = n.d ? HIT - (n.t + n.d - now) / D.fall * (HIT - TOP) : y;
      if (n.hit) y = HIT; if (yT > H + 10 || y < TOP - 10) return; const x = LX[n.l], near = Math.abs(n.t - now) <= D.good || !!n.hit || !!n.arm;
      if (n.d) rSuds(px4, x, Math.max(TOP - 10, yT), y, NW, !!n.hit, n.t, now);   // 롱: 비누 거품 꼬리 + 수세미
      const h = NW / 2; if (near) px(x - h - 2, y - 8, NW + 4, 16, n.hit ? 'rgba(190,230,255,.45)' : 'rgba(255,240,180,.5)');
      rDish(px4, x, y, NW, near, n.t);
      if (n.s) rArrow(px4, x, y, NW, n.s, now, !!n.arm); });
    rFoam(g, S, W, H, HIT, now, dt, R, LX);
    R.ring.forEach(r => { r.t += dt; const k = r.t / .35, rx = 3 + k * (LW * .45), a = Math.max(0, .8 - k * .8); px4(r.x - rx, HIT + 6, rx * 2, .25, `rgba(255,255,255,${a})`); px4(r.x - rx * .7, HIT + 7.5, rx * 1.4, .25, `rgba(220,240,255,${a * .7})`); px4(r.x - rx - .5, HIT + 6.25, .5, .5, `rgba(255,255,255,${a})`); px4(r.x + rx, HIT + 6.25, .5, .5, `rgba(255,255,255,${a})`); }); R.ring = R.ring.filter(r => r.t < .35);
    R.fx.forEach(f => { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 80 * dt; f.t -= dt; px(f.x, f.y, 1, 1, '#fff6c0'); px(f.x + .25, f.y + .25, .5, .5, '#ffffff'); }); R.fx = R.fx.filter(f => f.t > 0);
    if (R.judge) { R.judge.t += dt; const a = R.judge.t; if (a < .55) txt(R.judge.s, 60, HIT - 22 - a * 14, R.judge.c, R.judge.s.length > 6 ? 9 : 10); else R.judge = null; }
    if (R.combo > 2) txt(`${R.combo} 콤보`, 60, 18, R.combo >= 20 ? '#ffe08a' : '#ffb070', 8);
    const prog = Math.max(0, Math.min(1, (now - t0) / (t1 - t0))); px(4, 4, 112, 3, '#1a1010'); px(4, 4, 112 * prog, 3, '#e8ecf4');
    const hud = $('#ghud'); if (hud) hud.textContent = `${R.started ? `⏱ ${Math.max(0, Math.ceil(t1 - now))}` : '준비'} · 점수 ${Math.round(R.score)} · ${RDIFF[diff].n}`;
    if (R.started && !R.over && now >= t1 + .3) return rEnd(total);
    raf = requestAnimationFrame(loop); };
  const G = lockGame(() => { cancelAnimationFrame(raf); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); document.removeEventListener('pointerup', pu); document.removeEventListener('pointercancel', pu); document.removeEventListener('pointermove', pm); if (R.pl) { try { R.pl.destroy(); } catch (e) {} } });
  raf = requestAnimationFrame(loop); setTimeout(() => { const p = b.closest('.panel'); if (p) p.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 50);
}
/* 롱 노트 꼬리: 비누 거품 띠 + 끝에 수세미 */
function rSuds(px, x, y0, y1, NW, on, seed, now) {
  const w = NW * .5, a = on ? .75 : .55; if (y1 - y0 > 1) { px(x - w / 2, y0, w, y1 - y0, `rgba(214,232,246,${a})`); px(x - w / 2, y0, .5, y1 - y0, 'rgba(255,255,255,.9)'); px(x + w / 2 - .5, y0, .5, y1 - y0, 'rgba(150,180,205,.8)');
    for (let yy = y1 - 3; yy > y0 + 2; yy -= 3.5) { const k = Math.floor(yy * 7 + seed * 100) % 5, bx = x + (k - 2) * w * .16, r = .75 + (k % 3) * .25; px(bx - r, yy - r, r * 2, r * 2, 'rgba(255,255,255,.75)'); px(bx - r * .4, yy - r * .6, .5, .5, '#ffffff'); } }
  if (px.img && RIMG.sponge) return px.img(RIMG.sponge, x - 3.5, y0 - 2.5, 7, 4.25);
  px(x - w / 2 - .5, y0 - 2.5, w + 1, 3, '#6a8a2a'); px(x - w / 2, y0 - 2.25, w, 1, '#9ac24a'); px(x - w / 2 - .5, y0 + .5, w + 1, 2.5, '#e8c24a'); px(x - w / 2, y0 + .75, w, .5, '#fff0a0'); px(x - w / 2 - .5, y0 + 2.75, w + 1, .25, '#a07a1a');
}
/* 밀기 노트: 가는 쪽 화살표 (깜빡임) */
function rArrow(px, x, y, NW, dir, now, armed) {
  const h = NW / 2, bx = x + dir * (h + 1.5), on = armed || Math.floor(now * 6) % 2 === 0, C = on ? '#ffe08a' : '#c9a036', O = '#5a3a10';
  if (px.img && RIMG.arrow) { const aw = 6.75, ah = 5.5, ax = dir > 0 ? x + h - 1 + (on ? .5 : 0) : x - h + 1 - aw - (on ? .5 : 0); px.img(RIMG.arrow, ax, y - ah / 2, aw, ah, dir < 0); if (armed) for (let i = 1; i < 4; i++) px(x + dir * (h + 6 + i * 2), y - .25, 1, .5, `rgba(255,224,138,${1 - i * .25})`); return; }
  for (let i = 0; i < 6; i++) { const xx = bx + dir * i * .75; px(xx - .5, y - 4.5 + i * .75, 1.25, 9 - i * 1.5, O); }
  for (let i = 0; i < 5; i++) { const xx = bx + dir * i * .75; px(xx - .25, y - 3.75 + i * .75, .75, 7.5 - i * 1.5, C); }
  if (armed) for (let i = 1; i < 4; i++) px(x + dir * (h + 3 + i * 2), y - .25, 1, .5, `rgba(255,224,138,${1 - i * .25})`);
}
/* 더러운 은식기 (반의 반 칸 도트): 접시·그릇·찻잔·포크·숟가락·나이프·타원 접시·잔 + 얼룩 2~4개 */
const R_DIRT = [['#7a2a1e', '#b8402c', '#e07a52'], ['#3e2414', '#6e4424', '#a07040'], ['#4a5a26', '#6e8638', '#a4b860'], ['#8a6a14', '#d0a030', '#f0d070'], ['#5a2440', '#8a3a5e', '#c06a8a'], ['#2e2a26', '#4e4842', '#7a726a']];
function rDish(px, x, y, NW, near, seed) {
  let st = (Math.floor(seed * 1000) * 2654435761) >>> 0; const rnd = () => { st = (st * 1664525 + 1013904223) >>> 0; return st / 4294967296; };
  const k = Math.floor(rnd() * 8), SP = px.img && RIMG['dish' + k], h = NW / 2, O = '#2c2e36', D = near ? '#8a909e' : '#6e7480', M = near ? '#d4d8e2' : '#b4b9c4', L = near ? '#f4f6fb' : '#dfe3ea', HL = '#ffffff';
  const P0 = px; if (SP) { P0.img(SP, x - NW / 2, y - NW / 2, NW, NW); px = () => {}; }   // 도트 그림이 있으면 모양은 그림으로, 얼룩 자리만 계산
  const ell = (cx, cy, rx, ry, c) => { for (let dy = -ry; dy < ry; dy += .25) { const t = (dy + .125) / ry, w = rx * Math.sqrt(Math.max(0, 1 - t * t)); if (w > .1) px(cx - w, cy + dy, w * 2, .25, c); } };
  const ring = (cx, cy, rx, ry, c, c2) => { ell(cx, cy, rx, ry, c); ell(cx, cy, rx - .5, ry - .5, c2); };
  const spots = [];   // 얼룩 자리 [x, y, 크기]
  if (k === 0) { ring(x, y, h, h * .82, O, D); ell(x, y - .25, h - .75, h * .82 - .75, M); ell(x, y, h * .6, h * .5, D); ell(x, y + .25, h * .6 - .5, h * .5 - .5, M); px(x - h * .6, y - h * .5, h * .5, .25, L); px(x - h * .7, y - h * .35, .5, 1, L); px(x + h * .45, y - h * .55, .25, .25, HL); for (let i = 0; i < 3; i++) spots.push([x + (rnd() - .5) * h * 1.1, y + (rnd() - .5) * h * .8, 1 + rnd() * 1.4]); }
  else if (k === 1) { ell(x, y + 1, h, 4.5, O); ell(x, y + 1, h - .5, 4, D); px(x - h + .5, y - 1, h * 2 - 1, 2, D); ell(x, y + .5, h - .75, 3.5, M); ell(x, y - 2, h, 2, O); ell(x, y - 2, h - .5, 1.5, L); ell(x, y - 1.75, h - 1.75, 1, '#5a4a3e'); px(x - 1.5, y + 5.5, 3, .75, O); px(x - h * .5, y, .5, 2.5, L); spots.push([x + (rnd() - .5) * h, y - 1.75, 1.2], [x + (rnd() - .5) * h * 1.2, y + 1.5, 1.2]); }
  else if (k === 2) { ell(x, y + 5, h, 1.75, O); ell(x, y + 5, h - .5, 1.25, M); ell(x - .5, y + .5, h * .62, 4.5, O); ell(x - .5, y + .5, h * .62 - .5, 4, M); px(x - .5 - h * .62 + .5, y - 3, h * 1.24 - 1, 1, L); ell(x - .5, y - 3.25, h * .62, 1, O); ell(x - .5, y - 3.25, h * .62 - .5, .5, '#4a2e1e'); ring(x + h * .62 + .25, y, 1.75, 2, O, M); ell(x + h * .62 + .25, y, .75, 1, '#1a1010'); px(x - h * .4, y - 1.5, .5, 3, L); spots.push([x - .5 + (rnd() - .5) * h * .8, y + 1 + rnd() * 2, 1.1], [x + (rnd() - .5) * h, y + 5, .9]); }
  else if (k === 3 || k === 4 || k === 5) { const ty = y - 6.5;
    if (k === 3) { for (let i = 0; i < 4; i++) px(x - 2 + i * 1.25, ty, .75, 4.5, O), px(x - 1.75 + i * 1.25, ty + .25, .25, 4, L); ell(x, ty + 5, 2.6, 1.25, O); ell(x, ty + 5, 2.1, .75, M); spots.push([x + (rnd() - .5) * 3, ty + 2 + rnd() * 2, .9]); }
    else if (k === 4) { ell(x, ty + 3, 2.75, 3.5, O); ell(x, ty + 3, 2.25, 3, M); ell(x - .5, ty + 2.5, 1, 1.5, L); px(x - .75, ty + 1.75, .25, .5, HL); spots.push([x + (rnd() - .5) * 2, ty + 3 + (rnd() - .5) * 2, 1.2]); }
    else { for (let dy = 0; dy < 7; dy += .25) { const w = dy < 1.5 ? 1 + dy : 2.5; px(x - 1.25, ty + dy, w + .5, .25, O); if (dy > .25) px(x - .75, ty + dy, w - .5, .25, M); } px(x - .75, ty + .75, .5, 6, L); px(x + .75, ty + 1.5, .25, 5.5, D); spots.push([x + .25, ty + 2.5 + rnd() * 3, .9]); }
    px(x - 1, ty + (k === 5 ? 7 : 6), 2, 7.5 - (k === 5 ? 1 : 0), O); px(x - .5, ty + (k === 5 ? 7.25 : 6.25), 1, 7 - (k === 5 ? 1 : 0), M); px(x - .5, ty + 7, .25, 5, L); ell(x, y + 6, 1.25, .75, O); ell(x, y + 6, .75, .25, D); }
  else if (k === 6) { ring(x, y, h + 1, h * .6, O, D); ell(x, y - .25, h + .25, h * .6 - .75, M); ell(x, y, h * .7, h * .35, D); ell(x, y + .25, h * .7 - .5, h * .35 - .5, M); px(x - h * .7, y - h * .4, h * .6, .25, L); for (let i = 0; i < 3; i++) spots.push([x + (rnd() - .5) * h * 1.4, y + (rnd() - .5) * h * .5, 1 + rnd()]); }
  else { ell(x, y - 2.5, h * .6, 3.5, O); ell(x, y - 2.5, h * .6 - .5, 3, M); ell(x, y - 5.25, h * .6, 1, O); ell(x, y - 5.25, h * .6 - .5, .5, '#5a1a2a'); px(x - .5, y + 1, 1, 4, O); px(x - .25, y + 1, .5, 4, M); ell(x, y + 5.5, h * .45, 1, O); ell(x, y + 5.5, h * .45 - .5, .5, M); px(x - h * .35, y - 4, .5, 2.5, L); spots.push([x + (rnd() - .5) * h * .6, y - 2 + rnd() * 2, 1.1]); }
  if (rnd() < .5) spots.push([x + (rnd() - .5) * h, y + (rnd() - .5) * 6, .6]);
  px = P0; const ell2 = (cx, cy, rx, ry, c) => { for (let dy = -ry; dy < ry; dy += .25) { const t = (dy + .125) / ry, w = rx * Math.sqrt(Math.max(0, 1 - t * t)); if (w > .1) px(cx - w, cy + dy, w * 2, .25, c); } };
  spots.forEach(([sx, sy, r]) => { const c = R_DIRT[Math.floor(rnd() * R_DIRT.length)], n = 2 + Math.floor(rnd() * 3), bl = [];   // 얼룩: 작은 덩어리 여러 개가 뭉친 번짐 + 튄 점 + 흘린 자국
    for (let i = 0; i < n; i++) bl.push([sx + (rnd() - .5) * r * 1.4, sy + (rnd() - .5) * r * .9, r * (.35 + rnd() * .35), r * (.25 + rnd() * .25)]);
    bl.forEach(([bx, by, rx, ry]) => ell(bx, by + .125, rx + .25, ry + .25, c[0])); bl.forEach(([bx, by, rx, ry]) => ell(bx, by, rx, ry, c[1]));
    bl.forEach(([bx, by, rx, ry]) => { if (rx > .5 && rnd() < .7) px(bx - rx * .4, by - ry * .4, Math.max(.25, rx * .5), .25, c[2]); });
    for (let i = 0, m = Math.floor(rnd() * 3); i < m; i++) px(sx + (rnd() - .5) * r * 2.6, sy + (rnd() - .5) * r * 1.8, .25 + (rnd() < .4 ? .25 : 0), .25, c[0]);
    if (rnd() < .35) { const dx = rnd() < .5 ? -1 : 1; for (let j = 0; j < 4; j++) px(sx + dx * (r * .6 + j * .5), sy + r * .2 + j * .25, .5, .25, j < 2 ? c[1] : c[0]); } });
}
function silverQuit() { stopGame(); RG = null; render(); }
function rEnd(total) {
  const R = RG; if (!R || R.over) return; R.over = true; if (R.pl) { try { R.pl.pauseVideo(); } catch (e) {} }
  stopGame(); RG = null;
  const acc = total ? Math.round((R.per + R.good * .6) / total * 100) : 0, coins = Math.round(R.score / 9);
  const r = reward('silver', Math.min(25, coins), Math.round(R.score));
  const rank = acc >= 95 ? 'S' : acc >= 85 ? 'A' : acc >= 70 ? 'B' : acc >= 50 ? 'C' : 'D';
  finishGame(`<h2 style="color:var(--gold2);margin-top:0">🍴 반짝반짝 닦음!</h2>
   <p style="font-size:2.2rem;margin:2px 0;color:var(--gold2)"><b>${rank}</b> <span style="font-size:1rem" class="muted">${acc}%</span></p><p class="muted">${r}</p>
   <p class="muted">${R.song ? esc(R.song.title) + ' · ' : ''}${RDIFF[R.diff].n} · PERFECT ${R.per} · GOOD ${R.good} · MISS ${R.miss} · 최고 콤보 ${R.best}</p>
   <div class="row"><button class="primary" style="flex:1" onclick="closeModal();silverStart()">▶ 다시</button><button onclick="closeModal()">닫기</button></div>`);
}
/* 판정선 밑 비누 거품: 늘 출렁이는 거품 더미 + 맞힐 때 떠오르는 방울 */
const FOAM = Array.from({ length: 90 }, (_, i) => ({ x: (i * 37) % 122 - 1 + (i % 3) * 1.3, y: 148 + (i * 53) % 22, r: 1.6 + (i * 29) % 5.2, p: i * 1.7 }));   // 아래 거품: 촘촘하게 · 크고 작게
function rFoam(g, S, W, H, HIT, now, dt, R, LX) {
  const B = RIMG.bubble, bimg = (x, y, r, a) => { g.globalAlpha = a; g.imageSmoothingEnabled = false; const d = Math.max(2, Math.round(r * 2 * S)); g.drawImage(B, Math.round((x - r) * S), Math.round((y - r) * S), d, d); g.globalAlpha = 1; };
  const circ = (x, y, r, fill, line) => { g.beginPath(); g.arc(x * S, y * S, r * S, 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = Math.max(1, S * .45); g.strokeStyle = line; g.stroke(); } };
  g.fillStyle = 'rgba(220,235,245,.16)'; g.fillRect(0, (HIT + 7) * S, W * S, (H - HIT - 7) * S);
  const t = performance.now() / 1000;
  FOAM.forEach(f => { const r = f.r * (1 + .08 * Math.sin(t * 2.2 + f.p)), y = f.y + Math.sin(t * 1.4 + f.p) * .8;
    if (B) bimg(f.x, y, r, .85); else { circ(f.x, y, r, 'rgba(236,244,252,.42)', 'rgba(255,255,255,.75)'); circ(f.x - r * .35, y - r * .35, r * .28, 'rgba(255,255,255,.9)'); } });
  if (R.started !== false && R.bub.length < 40 && Math.random() < dt * 9) R.bub.push({ x: Math.random() * W, y: H - 2 - Math.random() * 14, r: .8 + Math.random() * 2, vy: -(6 + Math.random() * 10), vx: (Math.random() - .5) * 4, t: .9 + Math.random() * .9 });   // 거품에서 방울이 계속 올라옴
  R.bub.forEach(b => { b.t -= dt; b.y += b.vy * dt; b.x += b.vx * dt + Math.sin(t * 6 + b.r) * .1; const a = Math.min(1, b.t * 2);
    if (B) bimg(b.x, b.y, b.r, a); else { circ(b.x, b.y, b.r, `rgba(220,240,255,${.25 * a})`, `rgba(255,255,255,${.85 * a})`); circ(b.x - b.r * .35, b.y - b.r * .35, b.r * .3, `rgba(255,255,255,${a})`); }
    if (b.t <= 0 && b.r > 1.5) for (let k = 0; k < 4; k++) R.fx.push({ x: b.x, y: b.y, vx: Math.cos(k * 1.57) * 16, vy: Math.sin(k * 1.57) * 16, t: .18 }); });
  R.bub = R.bub.filter(b => b.t > 0);
}
let R_AC = null;
/* 🎯 자동 보정: 똑딱 16번 (100BPM) 중 두드린 시각과 소리의 차이(중앙값)만큼 보정 */
let RCAL = null;
function rCalib() {
  try { R_AC = R_AC || new (window.AudioContext || window.webkitAudioContext)(); R_AC.resume(); } catch (e) { return toast('소리를 낼 수 없는 기기'); }
  RCAL = { taps: [], clicks: [], on: false };
  modal(`<div id="rcBox"><h2 style="color:var(--gold2);margin-top:0">🎯 자동 보정</h2><p class="muted">똑딱 16번 · 소리에 맞춰 두드리기</p>
   <div id="rcDot" style="width:60px;height:60px;border-radius:50%;margin:10px auto;background:#3a2a20;border:3px solid var(--gold)"></div>
   <button id="rcTap" class="primary" style="width:100%;height:96px;font-size:1.5rem;touch-action:none" onpointerdown="event.preventDefault();rcTap()">시작</button>
   <p id="rcRes" class="muted" style="text-align:center;margin:8px 0">지금 보정 ${+RSEL.lat || 0}ms</p><div class="row"><button onclick="rcClose()">닫기</button></div></div>`);
  RCAL.kd = e => { if (!document.getElementById('rcBox')) { document.removeEventListener('keydown', RCAL.kd); return; } if (e.repeat || !RCAL) return; if (['escape', 'tab'].includes((e.key || '').toLowerCase())) return; e.preventDefault(); rcTap(); };
  document.addEventListener('keydown', RCAL.kd);
}
function rcClose() { if (RCAL) { document.removeEventListener('keydown', RCAL.kd); clearInterval(RCAL.iv); RCAL = null; } closeModal(); render(); }
function rcTap() {
  if (!RCAL) return; const ac = R_AC;
  if (!RCAL.on) { RCAL.on = true; const beat = .6, t0 = ac.currentTime + 1, base = performance.now() - ac.currentTime * 1000, outL = (ac.outputLatency || ac.baseLatency || 0);
    for (let i = 0; i < 16; i++) { const t = t0 + i * beat, o = ac.createOscillator(), gn = ac.createGain(); o.frequency.value = i % 4 ? 880 : 1320; o.type = 'square'; gn.gain.setValueAtTime(.08, t); gn.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(gn); gn.connect(ac.destination); o.start(t); o.stop(t + .07); RCAL.clicks.push(base + (t + outL) * 1000); }
    const b = $('#rcTap'); if (b) b.textContent = 'TAP';
    RCAL.iv = setInterval(() => { if (!RCAL) return; const now = performance.now(), dot = $('#rcDot'); const near = RCAL.clicks.some(c => Math.abs(now - c) < 60); if (dot) dot.style.background = near ? 'var(--gold2)' : '#3a2a20';
      if (now > RCAL.clicks[RCAL.clicks.length - 1] + 700) { clearInterval(RCAL.iv); rcDone(); } }, 16);
    return; }
  const now = performance.now(), c = RCAL.clicks.reduce((a, b) => Math.abs(b - now) < Math.abs(a - now) ? b : a, RCAL.clicks[0]), d = now - c;
  if (Math.abs(d) < 280) RCAL.taps.push(d); sfx('tap'); const r = $('#rcRes'); if (r) r.textContent = `${RCAL.taps.length}번 두드림`;
}
function rcDone() {
  const r = $('#rcRes'), t = RCAL.taps.slice(2).sort((a, b) => a - b); if (t.length < 5) { if (r) r.textContent = '두드린 횟수가 너무 적음. 다시 해 볼까요?'; RCAL.on = false; RCAL.taps = []; RCAL.clicks = []; const b = $('#rcTap'); if (b) b.textContent = '다시 시작'; return; }
  const med = t[t.length >> 1], v = Math.max(-300, Math.min(300, -Math.round(med))); RSEL.lat = v; RSEL._latOpen = true; rSave();
  if (r) r.innerHTML = `내 손은 소리보다 평균 <b>${Math.abs(Math.round(med))}ms ${med > 0 ? '늦게' : '빨리'}</b> 두드림 → 보정 <b style="color:var(--gold2)">${v > 0 ? '+' : ''}${v}ms</b>로 맞춤`;
  const b = $('#rcTap'); if (b) { b.textContent = '다시 해 보기'; } RCAL.on = false; RCAL.taps = []; RCAL.clicks = [];
}
function rTick(strong) { try { R_AC = R_AC || new (window.AudioContext || window.webkitAudioContext)(); const t = R_AC.currentTime, o = R_AC.createOscillator(), gn = R_AC.createGain();
  o.frequency.value = strong ? 1320 : 880; o.type = 'square'; gn.gain.setValueAtTime(.05, t); gn.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(gn); gn.connect(R_AC.destination); o.start(t); o.stop(t + .07); } catch (e) {} }
(function () { const st = document.createElement('style'); st.textContent = '.rgbtn{background:linear-gradient(#5a4030,#3a2418);border:2px solid #7a5a38;color:#fff;user-select:none;-webkit-user-select:none}.rgbtn.on{background:linear-gradient(#ffe08a,#c9a036);border-color:#ffe08a}.rgvid{position:absolute;inset:0;pointer-events:none;overflow:hidden}.rgvid iframe,.rgvid>div{position:absolute;top:0;left:50%;height:100%;width:252%;transform:translateX(-50%);border:0}'; document.head.appendChild(st); })();

/* ================= 노래 목록 (KP·PL 모두) · 박자 맞추기 · 두드려 녹화 ================= */
async function songsSave() { try { await B.set('settings/game', { songs: SONGS }, true); toast('노래 목록 저장 완료'); } catch (e) { toast(e.code === 'permission-denied' ? '저장 권한 없음 · KP가 firestore.rules를 다시 게시해야 함' : '저장 실패: ' + (e.code || e.message)); } }
function songsPanel() {
  return `<div class="panel"><h2>🎵 은식기 닦기 노래</h2><p class="muted">유튜브 주소 + BPM → 박자 생성 · 🎧 BPM 탭 · 직접 녹화 가능</p>
   ${SONGS.length ? SONGS.map((s, i) => `<div class="item" style="margin:5px 0"><div style="min-width:0"><b>${esc(s.title || '제목 없음')}</b><div class="muted" style="font-size:.78rem">${s.notes && s.notes.length ? `🎙 녹화 ${s.notes.length}개` : `BPM ${s.bpm} · 첫 박 ${s.offset || 0}초`} · ${s.start || 0}초부터 ${s.len || 60}초</div></div>
     <div class="row" style="flex:0 0 auto;gap:4px"><button class="sm" onclick="songTool(${i})">🎧</button><button class="sm" onclick="songEdit(${i})">✏</button><button class="sm danger" onclick="if(confirm('지울까요?')){SONGS.splice(${i},1);songsSave()}">×</button></div></div>`).join('') : '<p class="muted">아직 노래가 없음.</p>'}
   <button onclick="songEdit(-1)">+ 노래 추가</button></div>`;
}
function songEdit(i) {
  const s = i >= 0 ? SONGS[i] : { title: '', yt: '', bpm: 120, offset: 0, start: 0, len: 60 };
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎵 ${i >= 0 ? '노래 고치기' : '노래 추가'}</h2>
   <label class="f">유튜브 주소</label><input id="sgYt" value="${esc(s.yt ? 'https://youtu.be/' + s.yt : '')}" placeholder="https://youtu.be/...">
   <label class="f">제목</label><input id="sgTi" maxlength="40" value="${esc(s.title)}">
   <div class="row" style="gap:6px"><div style="flex:1"><label class="f">BPM</label><input id="sgBpm" type="number" step="0.5" value="${s.bpm}"></div><div style="flex:1"><label class="f">첫 박 위치(초)</label><input id="sgOff" type="number" step="0.01" value="${s.offset || 0}"></div></div>
   <div class="row" style="gap:6px"><div style="flex:1"><label class="f">시작(초)</label><input id="sgSt" type="number" value="${s.start || 0}"></div><div style="flex:1"><label class="f">길이(초)</label><input id="sgLen" type="number" value="${s.len || 60}"></div></div>
   <p class="muted" style="font-size:.8rem">BPM·첫 박을 모르면 저장한 뒤 🎧에서 두드려 맞출 수 있음.</p>
   <div class="row"><button onclick="closeModal()">취소</button><button class="primary" onclick="songEditSave(${i})">저장</button></div>`);
}
function songEditSave(i) {
  const yt = ytId($('#sgYt').value); if (!yt) return toast('유튜브 주소를 확인하기');
  const s = i >= 0 ? SONGS[i] : { id: Math.random().toString(36).slice(2, 9) };
  Object.assign(s, { yt, title: $('#sgTi').value.trim() || '제목 없음', bpm: Math.max(40, Math.min(260, +$('#sgBpm').value || 120)), offset: +(+$('#sgOff').value || 0).toFixed(2), start: Math.max(0, +$('#sgSt').value || 0), len: Math.max(15, Math.min(240, +$('#sgLen').value || 60)) });
  if (i < 0) SONGS.push(s); closeModal(); songsSave();
}
/* 🎧: 영상을 틀어 놓고 ① 박자마다 TAP → BPM·첫 박 계산  ② 줄 버튼을 두드려 박자 녹화 */
let ST = null;
async function songTool(i) {
  const s = SONGS[i]; if (!s) return; if (!(await ytLoad()) || !window.YT) return toast('유튜브를 불러오지 못함');
  ST = { i, mode: 'bpm', taps: [], rec: [], recOn: false, pl: null, clk: null };
  modal(`<div id="stBox"><h2 style="color:var(--gold2);margin-top:0">🎧 ${esc(s.title)}</h2>
   <div style="aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#000"><div id="stYt"></div></div>
   <div class="toggles" style="margin:8px 0"><button id="stM1" class="on" onclick="stMode('bpm')">BPM 맞추기</button><button id="stM2" onclick="stMode('rec')">두드려 녹화</button></div>
   <div id="stBody"></div>
   <div class="row" style="margin-top:8px"><button onclick="stClose()">닫기</button></div></div>`);
  stMode('bpm');
  ST.pl = ytMake('stYt', s.yt, s.start || 0, { ready: p => { ST.clk = ytClock(p); stMode('bpm'); }, err: c => toast(ytErrTxt(c)) });
  ST.iv = setInterval(() => { if (!document.getElementById('stBox')) return stClose(true); if (ST.clk) ST.clk.sync(); const el = $('#stT'); if (el && ST.clk) el.textContent = ST.clk.now().toFixed(2) + '초';
    const s2 = SONGS[ST.i]; if (ST.recOn && ST.clk && ST.clk.now() >= (s2.start || 0) + (s2.len || 60)) stRecStop(); }, 120);
  ST.kd = e => { if (!ST) return; const k = (e.key || '').toLowerCase(); if (ST.mode === 'bpm' && (k === ' ' || k === 'enter')) { e.preventDefault(); stTap(); } else if (ST.mode === 'rec') { const l = rLane(k, 3); if (l >= 0 && !e.repeat) { e.preventDefault(); stRecTap(l); } } };
  document.addEventListener('keydown', ST.kd);
  ST.ku = e => { if (!ST || ST.mode !== 'rec') return; const l = rLane((e.key || '').toLowerCase(), 3); if (l >= 0) stRecUp(l); }; document.addEventListener('keyup', ST.ku);
}
function stClose(silent) { if (!ST) return; clearInterval(ST.iv); document.removeEventListener('keydown', ST.kd); document.removeEventListener('keyup', ST.ku); try { ST.pl && ST.pl.destroy(); } catch (e) {} ST = null; if (!silent) closeModal(); }
function stMode(m) {
  if (!ST) return; ST.mode = m; const s = SONGS[ST.i], b = $('#stBody'); if (!b) return;
  $('#stM1').classList.toggle('on', m === 'bpm'); $('#stM2').classList.toggle('on', m === 'rec');
  if (m === 'bpm') b.innerHTML = `<p class="muted">▶ 재생한 뒤 박자에 맞춰 TAP을 8번 이상 누름 (PC는 스페이스). <span id="stT"></span></p>
    <div class="row" style="gap:6px"><button onclick="stPlay()">▶ 재생</button><button onclick="try{ST.pl.pauseVideo()}catch(e){}">⏸</button><button onclick="ST.taps=[];stShow()">다시 세기</button></div>
    <button class="primary" style="width:100%;height:90px;font-size:1.5rem;margin-top:8px;touch-action:none" onpointerdown="event.preventDefault();stTap()">TAP</button><div id="stRes" class="muted" style="margin-top:6px">지금 BPM ${s.bpm} · 첫 박 ${s.offset || 0}초</div>`;
  else b.innerHTML = `<p class="muted">녹화를 누르면 ${s.start || 0}초부터 ${s.len || 60}초 동안 재생됨. 얼룩이 나올 자리마다 줄 버튼을 두드림 (PC는 ${keysFor(3).map(keyName).join(' ')}). <span id="stT"></span></p>
    <div class="row" style="gap:6px"><button class="primary" id="stRecB" onclick="stRecStart()">● 녹화</button><button onclick="stRecStop()">■ 멈춤</button><span class="muted" id="stRecN">${s.notes && s.notes.length ? `저장된 녹화 ${s.notes.length}개` : '녹화 없음 (BPM으로 자동)'}</span></div>
    <div class="row" style="gap:4px;margin-top:8px;flex-wrap:nowrap;touch-action:none">${[0, 1, 2].map(l => `<button class="rgbtn" style="flex:1;height:80px;font-size:1.7rem;touch-action:none" onpointerdown="event.preventDefault();stRecTap(${l});this.classList.add('on');setTimeout(()=>this.classList.remove('on'),110)" onpointerup="stRecUp(${l})" onpointercancel="stRecUp(${l})" onpointerleave="stRecUp(${l})">${lanePic(l, 48)}</button>`).join('')}</div>
    <p class="muted" style="font-size:.78rem;margin:4px 0 0">꾹 누르면 그 길이만큼 롱 노트 (0.3초 이상)</p>
    <div class="row" style="gap:6px;margin-top:8px"><button class="primary" onclick="stRecSave()">녹화 저장</button><button class="danger" onclick="stRecClear()">녹화 지우기 (BPM으로)</button></div>`;
}
function stPlay() { try { ST.pl.playVideo(); } catch (e) {} }
function stTap() { if (!ST || !ST.clk || !ST.clk.playing()) return toast('먼저 ▶ 재생을 누름'); ST.taps.push(ST.clk.now()); sfx('tap'); stShow(); }
function stCalc() {
  const t = ST.taps; if (t.length < 4) return null; const n = t.length, xs = t.map((_, i) => i), mx = (n - 1) / 2, my = t.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (t[i] - my); sxx += (x - mx) ** 2; }); const beat = sxy / sxx, b0 = my - beat * mx;
  if (!(beat > .2 && beat < 1.6)) return null; const bpm = Math.round(60 / beat * 2) / 2, bt = 60 / bpm, off = ((b0 % bt) + bt) % bt;
  return { bpm, off: +off.toFixed(2) };
}
function stShow() { const el = $('#stRes'); if (!el) return; const c = stCalc(); el.innerHTML = c ? `${ST.taps.length}번 · <b style="color:var(--gold2)">BPM ${c.bpm}</b> · 첫 박 ${c.off}초 <button class="sm primary" onclick="stApply()">적용</button>` : `${ST.taps.length}번 누름… (4번 이상)`; }
function stApply() { const c = stCalc(); if (!c) return; const s = SONGS[ST.i]; s.bpm = c.bpm; s.offset = c.off; songsSave(); stShow(); }
function stRecStart() { if (!ST || !ST.pl) return; const s = SONGS[ST.i]; ST.rec = []; try { ST.pl.seekTo(s.start || 0, true); ST.pl.playVideo(); } catch (e) {} ST.recOn = true; const b = $('#stRecB'); if (b) b.textContent = '● 녹화 중…'; const n = $('#stRecN'); if (n) n.textContent = '0개'; }
function stRecUp(l) { if (!ST || !ST.recOn || !ST.clk) return; const n = [...ST.rec].reverse().find(x => x.l === l && x.d == null); if (!n) return; const d = +(ST.clk.now() - n.t).toFixed(2); n.d = d >= .3 ? d : 0; }
function stRecTap(l) { if (!ST || !ST.recOn || !ST.clk || !ST.clk.playing()) return; ST.rec.push({ t: +ST.clk.now().toFixed(2), l }); sfx('tap'); const n = $('#stRecN'); if (n) n.textContent = ST.rec.length + '개'; }
function stRecStop() { if (!ST) return; ST.recOn = false; try { ST.pl.pauseVideo(); } catch (e) {} const b = $('#stRecB'); if (b) b.textContent = '● 녹화'; const n = $('#stRecN'); if (n) n.textContent = `녹화 ${ST.rec.length}개 (저장하려면 녹화 저장)`; }
function stRecSave() { if (!ST || !ST.rec.length) return toast('녹화한 박자가 없음'); const s = SONGS[ST.i]; const rs = ST.rec.sort((a, b) => a.t - b.t); s.notes = encNotes(rs); s.hd = []; rs.forEach((n, i) => { if (n.d >= .3) s.hd.push(s.notes[i], Math.round(n.d * 100)); }); if (!s.hd.length) delete s.hd; songsSave(); const n = $('#stRecN'); if (n) n.textContent = `저장된 녹화 ${s.notes.length}개`; }
function stRecClear() { const s = SONGS[ST.i]; delete s.notes; delete s.hd; songsSave(); const n = $('#stRecN'); if (n) n.textContent = '녹화 없음 (BPM으로 자동)'; }

/* 데이터 관리 화면에 노래 칸 붙이기 */
if (typeof VIEWS.kdata === 'function') { const _kd = VIEWS.kdata; VIEWS.kdata = () => _kd() + songsPanel(); }
