/* ============================================================
   Ⅶ・peccata — 아이템 그림을 도트 편집기로 그리기 · 고치기
   아이템(itemDefs · items · drops · recipes)의 그림 필드:
     img   : 그림 (도트면 장면들을 세로로 이어 붙인 PNG)
     imgPx : 도트 그림이면 1 (크게 보여 줄 때 픽셀을 또렷하게)
     imgW, imgH : 한 장면의 도트 크기 · imgN : 장면 수 (2장 이상이면 움직임) · imgMs : 장면 하나 시간(ms)
   ============================================================ */
const ITEM_DOT_SIZES = [32, 48, 64, 96];
const ITEM_PIC_KEYS = ['imgPx', 'imgW', 'imgH', 'imgN', 'imgMs'];
function itemPicFields(d) { const o = {}; ITEM_PIC_KEYS.forEach(k => { if (d && d[k]) o[k] = d[k]; }); return o; }
function itemPicClear(o) { ITEM_PIC_KEYS.forEach(k => { o[k] = 0; }); return o; }

/* 아이템 그림 HTML — box: 가장 긴 변(px) 또는 { w, h } 최대 크기. 움직이는 그림은 장면을 넘기며 보여 줌 */
function itemPic(it, box, extra) {
  if (!it || !it.img) return '';
  const N = Math.max(1, it.imgN || 1), W = it.imgW || 0, H = it.imgH || 0, px = it.imgPx ? 'image-rendering:pixelated;' : '';
  const mw = typeof box === 'object' ? box.w : box, mh = typeof box === 'object' ? box.h : box;
  if (N <= 1 && !(it.imgPx && W && H)) return `<img src="${it.img}" alt="" style="${typeof box === 'object' ? `max-width:min(100%,${mw}px);max-height:${mh}px;` : `width:${mw}px;height:${mh}px;object-fit:cover;`}vertical-align:middle;${px}${extra || ''}">`;
  // 도트 그림: 상자 안에 비율대로, 장면이 여럿이면 세로로 이은 그림을 한 칸씩 넘김
  const k = Math.min(mw / W, mh / H), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  const anim = N > 1 ? `animation:ipicY ${N * (it.imgMs || 220)}ms steps(${N - 1},jump-none) infinite;` : '';
  return `<span role="img" style="${(extra || '').replace(/background(-color)?\s*:/g, 'background-color:')};display:inline-block;vertical-align:middle;width:${w}px;height:${h}px;max-width:100%;aspect-ratio:${W}/${H};background-image:url('${it.img}');background-position:0 0;background-size:100% ${N * 100}%;background-repeat:no-repeat;${px}${anim}"></span>`;
}
(function () { const st = document.createElement('style'); st.textContent = '@keyframes ipicY{from{background-position:0 0}to{background-position:0 100%}}'; document.head.appendChild(st); })();

/* 그림의 첫 장면만 (방에 놓은 아이템 · 작은 표시용) */
function itemPicFirst(it, cb) {
  const im = new Image(); im.onload = () => { const N = Math.max(1, it.imgN || 1); if (N <= 1) return cb(im); const c = document.createElement('canvas'); c.width = im.width; c.height = Math.round(im.height / N); c.getContext('2d').drawImage(im, 0, 0); const o = new Image(); o.onload = () => cb(o); o.src = c.toDataURL(); };
  im.onerror = () => cb(null); im.src = it.img;
}

/* 도트 편집기 열기 — cur: 지금 그림 필드를 가진 물건 · title · done(fields) */
function itemDotEdit(cur, title, done) {
  if (typeof dotEdit !== 'function') return toast('도트 편집기를 불러오지 못했어요');
  if (cur.img && cur.imgPx && cur.imgW && cur.imgH) return itemDotOpen(cur.imgW, cur.imgH, cur.img, cur.imgN || 1, cur.imgMs, title, done, cur);
  const has = !!cur.img;
  modal(`<h2 style="color:var(--gold2);margin-top:0">🎨 도트로 ${has ? '고치기' : '그리기'}</h2>
   <p class="muted" style="font-size:.88rem">${has ? '지금 그림을 고른 크기의 도트로 줄여서 편집해요. 가로세로 중 긴 쪽이 이 크기가 돼요.' : '그릴 크기를 골라 주세요.'}</p>
   <div class="row" style="gap:6px;flex-wrap:wrap">${ITEM_DOT_SIZES.map(s => `<button onclick="itemDotSize(${s})">${s} × ${s}</button>`).join('')}</div>
   <button style="margin-top:12px;width:100%" onclick="closeModal()">취소</button>`);
  ITEM_DOT_PEND = { cur, title, done };
}
let ITEM_DOT_PEND = null;
function itemDotSize(S) {
  const p = ITEM_DOT_PEND; ITEM_DOT_PEND = null; closeModal(); if (!p) return;
  if (!p.cur.img) return itemDotOpen(S, S, null, 1, 220, p.title, p.done, p.cur);
  const im = new Image(); im.onload = () => {
    const iw = im.naturalWidth, ih = im.naturalHeight, W = iw >= ih ? S : Math.max(8, Math.round(S * iw / ih)), H = ih >= iw ? S : Math.max(8, Math.round(S * ih / iw));
    let url; try { url = typeof pixelize === 'function' ? pixelize(im, { w: W, h: H, alpha: 1 }) : null; } catch (e) { url = null; }
    if (!url) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, H); url = c.toDataURL('image/png'); }
    itemDotOpen(W, H, url, 1, 220, p.title, p.done, p.cur);
  };
  im.onerror = () => toast('그림을 불러오지 못했어요'); im.src = p.cur.img;
}
function itemDotOpen(W, H, src, n, ms, title, done, cur) {
  dotEdit({ W, H, src, n: n || 1, ms: ms || 220, key: 'item_' + (cur.id || 'new') + '_' + W + 'x' + H, title: title || '아이템 그림', allowEmpty: false,
    onSave(url, meta) { if (!url) return; done({ img: url, imgPx: 1, imgW: W, imgH: H, imgN: (meta && meta.n) || 1, imgMs: (meta && meta.ms) || ms || 220 }); },
    onCancel() {} });
}

/* KP 아이템 만들기 · PL 내 물건 그림 고치기 */
function itfDot() { itemDotEdit(ITF, (ITF.name || '새 아이템') + ' 그림', f => { Object.assign(ITF, f); render(); toast('그림을 넣었어요. 「만들기/저장」을 눌러야 저장돼요'); }); }
function myItemDot(id) {
  const it = ITEMS.find(i => i.id === id); if (!it || it.owner !== ME.uid) return;
  itemDotEdit(it, (it.name || '물건') + ' 그림', async f => {
    if (f.img.length > 380000) return toast('그림이 너무 커요. 크기나 장면 수를 줄여 주세요');
    try { await B.update('items/' + id, f); Object.assign(it, f); toast('그림을 바꿨어요'); if (typeof refreshItemModal === 'function') refreshItemModal(id); else render(); }
    catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); }
  });
}
