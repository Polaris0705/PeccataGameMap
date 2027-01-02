/* ============================================================
   Ⅶ・peccata — 🎨 도트 관리 (KP · 데이터 관리 안)
   가구 · 아이템 · PL 방 액자 · 운세 · 게임 그림을 한곳에서 보기 · 고치기 · 받기 · 올리기.
   운세 · 게임 그림(img/ 안의 고정 그림)은 artOv/{id} 에 바꾼 그림을 저장 → 모든 사람 화면에서 바뀜.
     id = 경로에서 img/ 와 .png 를 빼고 / → ~   (예: img/games/d0.png → games~d0)
   ============================================================ */
let ART_OV = {}; const ART_REG = [];
const ART_FRAMES = { 'img/fx/sparkle.png': 6 };   // 장면을 세로로 이은 그림: 장면 수
const artId = p => String(p).replace(/^img\//, '').replace(/\.png$/, '').replace(/\//g, '~');
function artUrl(p) { const o = ART_OV[artId(p)]; return (o && o.url) || p; }
/* 고정 그림 불러오기: 바꾼 그림이 생기거나 없어지면 같은 Image 에 다시 넣어서 onload 가 다시 돌게 */
function artLoad(p, im) { const u = artUrl(p); ART_REG.push([p, im]); im._art = u; im.src = u; return im; }
function artApply(list) {
  ART_OV = {}; (list || []).forEach(d => { if (d && d.url) ART_OV[d.id] = d; });
  ART_REG.forEach(([p, im]) => { const u = artUrl(p); if (im._art !== u) { im._art = u; im.src = u; } });
  let st = document.getElementById('artCss'); if (!st) { st = document.createElement('style'); st.id = 'artCss'; document.head.appendChild(st); }
  const b = ART_OV['games~m_back'], f = ART_OV['games~m_front'];   // 기억력 게임 카드 뒷면 · 앞면 (CSS 배경)
  st.textContent = (b ? `.mcell.mpic,html.px .mcell.mpic{background-image:url('${b.url}')!important}` : '') + (f ? `.mcell.mpic.up,html.px .mcell.mpic.up{background-image:url('${f.url}')!important}` : '');
  if (typeof softRender === 'function') softRender();
}
function artOnAuth(sub) { sub(B.onCol('artOv', artApply)); }

/* 고정 그림 목록 */
const ART_STATIC = {
  fortune: { n: '🔮 운세', files: ['back', 'pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'].map(n => 'img/fortune/' + n + '.png') },
  games: { n: '🎲 게임', files: ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd_bg', 'm_back', 'm_front', 'm_ball', 'm_candle', 'm_glass', 'm_key', 'm_owl', 'm_rose', 'm_scroll', 'm_wine', 's_0', 's_1', 's_2', 's_3', 's_4', 's_5', 's_6', 's_7', 's_8', 's_9', 's_10', 's_11', 's_box', 's_bg', 'safe_door'].map(n => 'img/games/' + n + '.png') },
  rhythm: { n: '🍽 설거지', files: ['dish0', 'dish1', 'dish2', 'dish3', 'dish4', 'dish5', 'dish6', 'dish7', 'teapot', 'sponge', 'bubble', 'arrow', 'rail', 'bg'].map(n => 'img/rhythm/' + n + '.png') },
  fx: { n: '✨ 효과', files: ['img/fx/sparkle.png'] },
  tycoon: { n: '☕ 찻집', files: ['bg', 'bg2', 'sky', 'kbg', 'cup', 'cupmask', 'black', 'green', 'herb', 'milk', 'honey', 'lemon', 'cream', 'trash', 'scone', 'scone_m', 'scone_s', 'macaron', 'macaron_m', 'macaron_s', 'cake', 'cake_m', 'cake_s', 'burnt', 'burnt_m', 'burnt_s', 'plant', 'chand', 'portrait', 'lamp', 'kettle', 'case', 'oven', ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => ['g' + i, 'g' + i + 'a'])].map(n => 'img/tycoon/' + n + '.png') },
};
/* 고정 그림의 한글 이름 (게임 이름은 바뀐 이름 그대로) */
function artLabel(g, n) {
  const fn = k => (typeof FEATS !== 'undefined' && FEATS[k] && FEATS[k].n) || k;
  if (g === 'games') {
    let x = n.match(/^d(\d)$/); if (x) return `${fn('sins')} · ${(typeof DROP_T !== 'undefined' && DROP_T[+x[1]] && DROP_T[+x[1]][2]) || '다과 ' + (+x[1] + 1)}`;
    if (n === 'd_bg') return `${fn('sins')} · 배경`;
    x = n.match(/^m_(\w+)$/); if (x) return `${fn('memory')} · ${({ back: '카드 뒷면', front: '카드 앞면', ball: '수정구', candle: '촛불', glass: '모래시계', key: '열쇠', owl: '부엉이', rose: '장미', scroll: '두루마리', wine: '와인' })[x[1]] || x[1]}`;
    x = n.match(/^s_(\d+)$/); if (x) return `${fn('books')} · 물건 ${+x[1] + 1}`;
    if (n === 's_box') return `${fn('books')} · 칸`; if (n === 's_bg') return `${fn('books')} · 벽`;
    if (n === 'safe_door') return '금고 문';
  }
  if (g === 'rhythm') { const x = n.match(/^dish(\d)$/); return `${fn('silver')} · ${x ? '접시 ' + (+x[1] + 1) : ({ teapot: '찻주전자', sponge: '수세미', bubble: '거품', arrow: '화살표', rail: '레일', bg: '배경' })[n] || n}`; }
  if (g === 'tycoon') {
    let x = n.match(/^g(\d)(a?)$/); if (x) return `손님 ${+x[1] + 1}${x[2] ? ' (화남)' : ''}`;
    const D = { scone: '스콘', macaron: '마카롱', cake: '케이크', burnt: '탄 과자' }; x = n.match(/^(scone|macaron|cake|burnt)(_m|_s)?$/); if (x) return D[x[1]] + (x[2] === '_m' ? ' (진열장)' : x[2] === '_s' ? ' (오븐 안)' : '');
    return ({ bg: '가게 배경', bg2: '가게 배경 2', sky: '창밖 하늘', kbg: '주방 배경', cup: '찻잔', cupmask: '찻잔 채우는 틀', black: '홍차', green: '녹차', herb: '허브차', milk: '우유', honey: '꿀', lemon: '레몬', cream: '크림', trash: '쓰레기통', plant: '화분', chand: '샹들리에', portrait: '초상화', lamp: '등', kettle: '주전자', case: '진열장', oven: '오븐' })[n] || n;
  }
  if (g === 'fortune') return n === 'back' ? '카드 뒷면' : (typeof sinName === 'function' ? sinName(n) : n);
  if (g === 'fx') return n === 'sparkle' ? '반짝임' : n;
  return n;
}
const ART_TABS = [['furn', '🪑 가구'], ['item', '📦 아이템'], ['pic', '🖼 방 액자'], ...Object.entries(ART_STATIC).map(([k, v]) => [k, v.n])];
let ART_TAB = 'furn', ART_Q = '';

/* ---------- 공통 ---------- */
const artName = p => p.split('/').pop().replace(/\.png$/, '');
function artThumb(url, n, box) { if (!url) return `<span class="artth" style="width:${box}px;height:${box}px">—</span>`; n = Math.max(1, n || 1);
  return `<span class="artth" style="width:${box}px;height:${box}px;background-image:url('${url}');${n > 1 ? `background-size:100% ${n * 100}%;background-position:0 0;` : ''}"></span>`; }
function artImg(url) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); }
async function artDown(url, name) { if (!url) return toast('그림이 없어요'); try { const b = await (await fetch(url)).blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name.replace(/[\\/:*?"<>|]/g, '_') + '.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); } catch (e) { toast('받지 못했어요'); } }
function artPick(cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => cb(r.result); r.readAsDataURL(f); }; i.click(); }
/* 올린 그림을 W×H 칸에 맞춤 (비율 유지 · 가운데 · 투명 바탕 · 도트는 또렷하게) */
async function artFit(url, W, H, smooth) { const im = await artImg(url); if (!im) return null; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const k = Math.min(W / im.width, H / im.height), w = Math.round(im.width * k), h = Math.round(im.height * k); g.imageSmoothingEnabled = !!smooth && k < 1; g.drawImage(im, Math.round((W - w) / 2), Math.round((H - h) / 2), w, h); return c.toDataURL('image/png'); }
const artCard = (thumb, name, sub, btns) => `<div class="artc">${thumb}<div class="artn" title="${esc(name)}">${esc(name)}</div>${sub ? `<div class="muted artsub">${sub}</div>` : ''}<div class="artb">${btns}</div></div>`;
const artBtn = (ic, nm, js) => `<button class="sm" title="${nm}" onclick="${js}">${ic}</button>`;
const AQ = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/* ---------- 화면 ---------- */
VIEWS.kart = () => {
  if (!IS_ADMIN) return '<div class="panel"><p class="muted">KP만 볼 수 있어요.</p></div>';
  const body = ART_TAB === 'furn' ? artFurnHtml() : ART_TAB === 'item' ? artItemHtml() : ART_TAB === 'pic' ? artPicHtml() : artStaticHtml(ART_TAB);
  return `<style>.artg{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}.artc{background:var(--inbg);border:1px solid var(--line);border-radius:8px;padding:6px;text-align:center;min-width:0}
   .artth{display:inline-block;background:#2a2420 no-repeat center/contain;image-rendering:pixelated;border-radius:4px;vertical-align:middle;color:#888;line-height:64px}
   .artn{font-size:.82rem;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px}.artsub{font-size:.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .artb{display:flex;gap:3px;justify-content:center;flex-wrap:wrap;margin-top:4px}.artb button{padding:2px 6px;min-width:0}</style>
  <div class="panel"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><h2 style="margin:0">🎨 도트 관리</h2><button class="sm" onclick="go('kdata')">← 데이터 관리</button></div>
   <p class="muted" style="margin:6px 0">🎨 고치기 · ⬇ 받기(PNG) · ⬆ 올리기 · ↺ 원래대로. 바꾼 그림은 모든 사람 화면에 바로 적용돼요.</p>
   <div class="toggles" style="flex-wrap:wrap">${ART_TABS.map(([k, n]) => `<button class="${ART_TAB === k ? 'on' : ''}" onclick="ART_TAB='${k}';render()">${n}</button>`).join('')}</div>
   <input placeholder="이름으로 찾기" value="${esc(ART_Q)}" oninput="ART_Q=this.value;clearTimeout(window._artQT);window._artQT=setTimeout(()=>{const p=document.activeElement&&document.activeElement.selectionStart;render();const i=document.querySelector('input[placeholder=\\'이름으로 찾기\\']');if(i){i.focus();try{i.setSelectionRange(p,p)}catch(e){}}},250)" style="margin:8px 0">
   ${body}</div>`;
};
const artMatch = s => !ART_Q.trim() || String(s).toLowerCase().includes(ART_Q.trim().toLowerCase());

/* ---------- 🪑 가구 ---------- */
function artFurnList() { return Object.entries(FURN).filter(([k, f]) => f && (f.custom ? true : FOV[k] && FOV[k].pics && Object.values(FOV[k].pics).some(Boolean))).filter(([k, f]) => artMatch(f.name || k)); }
function artFurnFront(k) { const f = FURN[k]; if (f.custom) { const d = CFURN.find(x => 'cf_' + x.id === k) || {}; const p = d.pics || {}, i = [0, 1, 2].find(j => p[j]); return i == null ? [null, 1] : [p[i], (d.picN || {})[i] || 1]; }
  const o = FOV[k] || {}, p = o.pics || {}, i = [0, 1, 2, 9, 8].find(j => p[j]); if (i == null) return [null, 1]; const u = ovSwap(k, i, p[i]) || p[i]; return [u, (u === p[i] ? (o.picN || {})[i] : picTime(k, o, i).n) || 1]; }
function artFurnHtml() {
  const L = artFurnList();
  return `<p class="muted" style="font-size:.85rem;margin:0 0 6px">고치기는 가구 그림 창(방향별)으로 열려요. 올리기는 앞모습을 바꿔서 그 창을 열어 줘요 (저장을 눌러야 적용). 여러 가구를 한 번에 받고 올리려면 <a href="javascript:void 0" onclick="dioOpen()" style="color:var(--gold2)">📦 한번에 내보내기 · 불러오기</a>.</p>
  <div class="artg">${L.map(([k, f]) => { const [u, n] = artFurnFront(k), cus = !!f.custom, changed = !cus && FOV[k] && Object.keys(FOV[k].pics || {}).some(d => typeof isBasePic === 'function' && !isBasePic(k, d, FOV[k].pics[d]));
    return artCard(artThumb(u, n, 64), f.name || k, cus ? '직접 만든 가구' : changed ? '바꾼 그림' : '기본 그림',
      artBtn('🎨', '고치기', cus ? `cfEdit('${k.slice(3)}')` : `OVD=null;ovEdit('${k}')`) + artBtn('⬇', '받기', `artFurnDown('${k}')`) + artBtn('⬆', '올리기', `artFurnUp('${k}')`)); }).join('') || '<p class="muted">찾는 가구가 없어요.</p>'}</div>`;
}
function artFurnDown(k) { const [u] = artFurnFront(k); artDown(u, (FURN[k].name || k) + '_앞'); }
function artFurnUp(k) { const f = FURN[k]; if (!f) return;
  artPick(async url => {
    if (f.custom) { const id = k.slice(3); cfEdit(id); if (!CFD) return; const s = cfSize(0), fit = await artFit(url, s.W, s.H); if (!fit) return toast('그림을 열 수 없어요'); CFD.pics[0] = fit; CFD.picN = CFD.picN || {}; CFD.picN[0] = 1; cfForm(); toast('앞모습을 바꿨어요. 「저장」을 눌러 주세요'); return; }
    const s = dimsOf(k, 0), W = s.w * 64 * FZ, H = Math.round(s.h * 2 * FZ), fit = await artFit(url, W, H); if (!fit) return toast('그림을 열 수 없어요');
    OVD = null; ovEdit(k); if (!OVD) return; OVD.pics[0] = fit; OVD.picN[0] = 1; delete OVD.picFms[0]; ovEdit(k); toast('앞모습을 바꿨어요. 「저장」을 눌러야 적용돼요'); });
}

/* ---------- 📦 아이템 ---------- */
function artItemRows() {
  const own = it => { const u = typeof userOf === 'function' ? userOf(it.owner) : null; return u ? uname(u) : '?'; };
  return [...(typeof DEFS !== 'undefined' ? DEFS : []).map(d => ({ col: 'itemDefs', d, sub: '아이템 양식' })),
    ...(typeof RECIPES !== 'undefined' ? RECIPES : []).filter(r => r.img).map(d => ({ col: 'recipes', d, sub: '조합 결과' })),
    ...(typeof ITEMS !== 'undefined' ? ITEMS : []).filter(i => i.img).map(d => ({ col: 'items', d, sub: own(d) + ' 소지품' }))].filter(r => artMatch(r.d.name || ''));
}
function artItemHtml() {
  const R = artItemRows();
  return `<p class="muted" style="font-size:.85rem;margin:0 0 6px">아이템 양식을 고쳐도 이미 나눠 준 물건 그림은 그대로예요. 나눠 준 물건은 따로 고쳐 주세요.</p>
  <div class="artg">${R.map(({ col, d, sub }) => artCard(typeof itemPic === 'function' && d.img ? `<span class="artth" style="width:64px;height:64px;display:inline-flex;align-items:center;justify-content:center;background:#2a2420">${itemPic(d, 60)}</span>` : artThumb(null, 1, 64), d.name || '(이름 없음)', esc(sub),
    artBtn('🎨', '고치기', `artItemEdit('${col}','${d.id}')`) + artBtn('⬇', '받기', `artItemDown('${col}','${d.id}')`) + artBtn('⬆', '올리기', `artItemUp('${col}','${d.id}')`))).join('') || '<p class="muted">그림이 있는 아이템이 없어요.</p>'}</div>`;
}
const artItemOf = (col, id) => (col === 'itemDefs' ? DEFS : col === 'recipes' ? RECIPES : ITEMS).find(x => x.id === id);
function artItemEdit(col, id) { const d = artItemOf(col, id); if (!d) return;
  itemDotEdit(d, (d.name || '아이템') + ' 그림', async f => { if (f.img.length > 600000) return toast('그림이 너무 커요. 크기나 장면 수를 줄여 주세요');
    try { await B.update(col + '/' + id, f); Object.assign(d, f); toast('그림을 바꿨어요'); render(); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); } }); }
function artItemDown(col, id) { const d = artItemOf(col, id); if (d) artDown(d.img, d.name || 'item'); }
function artItemUp(col, id) { const d = artItemOf(col, id); if (!d) return;
  artPick(async url => { const img = await compressImage(url, 480, .85); if (!img) return toast('그림을 열 수 없어요'); const f = itemPicClear({ img });
    try { await B.update(col + '/' + id, f); Object.assign(d, f); toast('그림을 바꿨어요'); render(); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); } }); }

/* ---------- 🖼 PL 방 액자 ---------- */
function artPicRows() { const out = []; (typeof dataPlayers === 'function' ? dataPlayers() : []).forEach(({ u, p }) => { const room = p && p.room; if (!room) return;
  (room.items || []).forEach(it => { const f = FURN[it.k]; if (it.img && f && f.pic) out.push({ u, it, f }); }); }); return out.filter(r => artMatch(uname(r.u) + ' ' + (r.f.name || ''))); }
function artPicHtml() {
  const R = artPicRows();
  return `<p class="muted" style="font-size:.85rem;margin:0 0 6px">PL이 방 액자에 넣은 그림이에요. 고치면 그 PL 방에 바로 적용돼요.</p>
  <div class="artg">${R.map(({ u, it, f }) => artCard(`<span class="artth" style="width:64px;height:64px;background-image:url('${it.img}');${it.imgMs ? 'background-size:100% auto;background-position:0 0;' : ''}"></span>`, uname(u), esc(f.name) + (it.imgMs ? ' · 움직임' : ''),
    artBtn('🎨', '고치기', `artPicEdit('${u.id}','${it.id}')`) + artBtn('⬇', '받기', `artPicDown('${u.id}','${it.id}')`) + artBtn('⬆', '올리기', `artPicUp('${u.id}','${it.id}')`) + artBtn('🗑', '그림 빼기', `artPicDel('${u.id}','${it.id}')`))).join('') || '<p class="muted">액자에 그림을 넣은 방이 없어요.</p>'}</div>`;
}
function artPicOf(uid, id) { const p = progOf(uid), it = p && p.room && (p.room.items || []).find(i => i.id === id); return it ? { p, it, f: FURN[it.k] } : null; }
async function artPicSave(uid, id, ch) {
  try { const cur = await B.get('progress/' + uid); const room = cur && cur.room, it = room && (room.items || []).find(i => i.id === id); if (!it) return toast('그 그림을 못 찾았어요 (방이 바뀌었을 수 있어요)');
    Object.keys(ch).forEach(k => { if (ch[k] == null) delete it[k]; else it[k] = ch[k]; }); await B.update('progress/' + uid, { room: clean(room) });
    const loc = artPicOf(uid, id); if (loc) Object.keys(ch).forEach(k => { if (ch[k] == null) delete loc.it[k]; else loc.it[k] = ch[k]; });
    if (typeof PIXC !== 'undefined' && ch.img) delete PIXC[ch.img]; toast('바꿨어요'); render(); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); } }
async function artPicEdit(uid, id) { const o = artPicOf(uid, id); if (!o) return; const { it, f } = o, W = f.pic.w, H = f.pic.h;
  const im = await artImg(it.img); const n = im ? Math.max(1, Math.round(im.height / H)) : 1;
  dotEdit({ W, H, src: it.img, n, ms: it.imgMs || 220, key: 'pic_' + uid + '_' + id, title: uname(userOf(uid)) + ' · ' + f.name, allowEmpty: false,
    onSave(url, m) { if (!url) return; artPicSave(uid, id, { img: url, imgMs: (m && m.n > 1) ? (m.ms || it.imgMs || 220) : null }); }, onCancel() {} }); }
function artPicDown(uid, id) { const o = artPicOf(uid, id); if (o) artDown(o.it.img, uname(userOf(uid)) + '_' + o.f.name); }
function artPicUp(uid, id) { const o = artPicOf(uid, id); if (!o) return;
  artPick(async url => { const im = await artImg(url); if (!im) return toast('그림을 열 수 없어요'); let px; try { px = pixelize(im, o.f.pic); } catch (e) { return toast('그림을 바꾸지 못했어요'); } artPicSave(uid, id, { img: px, imgMs: null }); }); }
function artPicDel(uid, id) { if (!confirm('이 액자에서 그림을 뺄까요? (액자는 그대로 남아요)')) return; artPicSave(uid, id, { img: null, imgMs: null }); }

/* ---------- 🔮 운세 · 🎲 게임 (고정 그림) ---------- */
function artStaticHtml(g) {
  const G = ART_STATIC[g]; if (!G) return '';
  const F = G.files.filter(p => artMatch(artName(p) + ' ' + artLabel(g, artName(p))));
  return `${g === 'fortune' ? '<p class="muted" style="font-size:.85rem;margin:0 0 6px">🔮 운세 카드는 올린 그림을 크게 그대로 써서 <b>카드 전체가 그 그림</b>이 돼요 (숫자 · 죄 이름은 아래에 작게). 원래대로를 누르면 도트 카드로 돌아가요.</p>' : ''}<p class="muted" style="font-size:.85rem;margin:0 0 6px">올린 그림은 원래 크기에 맞춰 줄이거나 가운데에 놓아요. 512칸보다 큰 그림은 도트 편집기로는 못 고치고 받기 · 올리기만 돼요.</p>
  <div class="artg">${F.map(p => { const id = artId(p), ov = ART_OV[id];
    return artCard(artThumb(artUrl(p), ART_FRAMES[p] || 1, 64), artLabel(g, artName(p)), `${artName(p)} · ${ov ? '바꾼 그림' : '기본'}`,
      artBtn('🎨', '고치기', `artStEdit('${AQ(p)}')`) + artBtn('⬇', '받기', `artDown(artUrl('${AQ(p)}'),'${AQ(g + '_' + artName(p))}')`) + artBtn('⬆', '올리기', `artStUp('${AQ(p)}')`) + (ov ? artBtn('↺', '원래대로', `artStReset('${AQ(p)}')`) : '')); }).join('')}</div>`;
}
async function artStSize(p) { const im = await artImg(p); return im ? { W: im.naturalWidth, H: im.naturalHeight } : null; }   // 원래 그림 크기 기준 (장면 여럿이면 전체 높이)   // 원래 그림 크기 기준
async function artStSave(p, url) { if (url.length > 900000) return toast('그림이 너무 커요');
  try { await B.set('artOv/' + artId(p), { url, path: p, at: Date.now() }); toast('바꿨어요! 모든 사람 화면에 적용돼요'); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message) + (/permission/i.test(e.code || e.message || '') ? ' — firestore.rules를 다시 게시해 주세요' : '')); } }
async function artStEdit(p) { const s = await artStSize(p); if (!s) return toast('그림을 불러오지 못했어요');
  if (s.W > 512 || s.H > 512) return toast('512칸보다 커서 도트 편집기로는 못 고쳐요. 받아서 고친 뒤 올려 주세요');
  const cur = artUrl(p), orig = cur !== p ? p : undefined, n = ART_FRAMES[p] || 1;
  dotEdit({ W: s.W, H: Math.round(s.H / n), n, ms: 280, src: cur, orig, key: 'art_' + artId(p), title: artName(p), allowEmpty: false,
    onSave(url) { if (url) artStSave(p, url); else if (ART_OV[artId(p)]) artStReset(p, true); }, onCancel() {} }); }
/* 운세 카드는 일러스트를 크게 그대로 (긴 쪽 480px, 부드럽게 줄임) → 카드 전체가 그림이 됨 */
async function artHiFit(url, max) { const im = await artImg(url); if (!im) return null; const k = Math.min(1, max / Math.max(im.width, im.height)); let w = Math.round(im.width * k), h = Math.round(im.height * k), src = im;
  while (src.width / 2 > w) { const c = document.createElement('canvas'); c.width = Math.round(src.width / 2); c.height = Math.round(src.height / 2); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); src = c; }   // 단계별로 줄여서 덜 뭉개지게
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); return c.toDataURL('image/png'); }
function artStUp(p) { if (/^img\/fortune\//.test(p)) return artPick(async url => { const fit = await artHiFit(url, 480); if (!fit) return toast('그림을 열 수 없어요'); artStSave(p, fit.length > 880000 ? await artHiFit(url, 360) : fit); });
  artPick(async url => { const s = await artStSize(p); if (!s) return toast('원래 그림을 불러오지 못했어요'); const fit = await artFit(url, s.W, s.H); if (!fit) return toast('그림을 열 수 없어요'); artStSave(p, fit); }); }
async function artStReset(p, quiet) { if (!quiet && !confirm('원래 그림으로 되돌릴까요?')) return; try { await B.del('artOv/' + artId(p)); toast('원래 그림으로 돌렸어요'); } catch (e) { toast('되돌리지 못했어요: ' + (e.code || e.message)); } }
