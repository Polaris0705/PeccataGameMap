/* ================= 📦 방에 아이템 놓기 (KP → PL 방) =================
   KP가 PL 방을 구경하다 '아이템 놓기'를 켜고 자리를 누르면, KP 아이템 탭에서 만든 아이템을 그 자리에 놓음.
   - 바닥·가구 위: 아이템 그림을 작게 또는 반짝이만 보임 → 볼 수 있는 PL이 누르면 소지품에 들어감
   - 옷장·금고 같은 가구 안: 표시 없음 → 그 가구를 누르면 바로 얻음
   - 공개 범위: KP가 고른 PL들만 보고 주울 수 있음 (나중에 바꿀 수 있음). 볼 수 있는 사람마다 하나씩
   drops/{id} = { owner(방 주인), x, y | fid(가구 id), dx, dy, fk, inside, defId, name, desc, img, mode('pic'|'spark'), vis:[uid], at }
   주운 아이템은 items/{dropId}_{uid} (같은 사람이 두 번 못 주움)
=================================================================== */
let DROPS = [], DROP_ON = false;
const DROP_SPK = new Image(); if (typeof artLoad === 'function') artLoad('img/fx/sparkle.png', DROP_SPK); else DROP_SPK.src = 'img/fx/sparkle.png';   // 가구 안 아이템 반짝이
const DROP_IN = { wardrobe: 1, chest: 1, trunk: 1, safe: 1, greed: 1 };                                   // 처음부터 '안에 넣기'
const DROP_CAN_IN = Object.assign({ nstand: 1, dresser: 1, desk: 1, cabinet: 1, dollhouse: 1, typewriter: 1 }, DROP_IN);   // 안에도 넣을 수 있는 가구
function dropOnAuth(sub) {
  DROPS = []; DROP_ON = false;
  const cb = l => { DROPS = l.sort((a, b) => (a.at || 0) - (b.at || 0)); dropSoft(); };
  if (IS_ADMIN) sub(B.onCol('drops', cb)); else sub(B.onHas('drops', 'vis', ME.uid, cb));
}
function dropSoft() { if (typeof tab !== 'undefined' && (tab === 'room' || tab === 'visit')) { try { softRender(); } catch (e) {} } }
const dropGot = (d, uid) => ITEMS.some(i => i.id === d.id + '_' + uid);
const dropCan = d => !!ME && (d.vis || []).includes(ME.uid) && !dropGot(d, ME.uid);
function dropFurn(d) { if (!d.fid) return null; const room = hoRoom(d.owner); return room && room.items ? room.items.find(i => i.id === d.fid) : null; }
function dropPos(d) {
  const it = dropFurn(d); if (it) { const b = itemBox(it, hoRoom(d.owner)); if (b) return { x: b.x + (d.dx || 0), y: b.y + (d.dy || 0), b }; }
  return { x: d.x || 0, y: d.y || 0 };
}
// 방에 그릴 것: 가구 안이 아닌 것 중 나에게 보이는 것 (KP는 전부, 안에 넣은 것은 작은 표시)
// 가구 안: 아직 안 가져간 동안만 은은한 반짝임 (PL은 자기가 가져가면, KP는 볼 수 있는 PL이 모두 가져가면 사라짐)
const dropAllGot = d => (d.vis || []).length > 0 && (d.vis || []).every(u => dropGot(d, u));
const dropShown = owner => DROPS.filter(d => d.owner === owner && (IS_ADMIN ? !(d.inside && dropAllGot(d)) : dropCan(d)));

/* ---------- 그리기 ---------- */
const DROP_PIX = {};
function dropPic(d) {
  if (!d.img) return null; const c = DROP_PIX[d.img]; if (c) return c.ok ? c.im : null;
  const e = DROP_PIX[d.img] = { ok: false }, src = new Image();
  if ((d.imgN || 1) > 1 && typeof itemPicFirst === 'function') { itemPicFirst(d, f => { if (!f) return; try { const url = typeof pixelize === 'function' ? pixelize(f, { w: 16, h: 16, alpha: 1 }) : f.src, im = new Image(); im.onload = () => { e.im = im; e.ok = true; if (typeof IMGV !== 'undefined') IMGV++; dropSoft(); }; im.src = url; } catch (x) {} }); return null; }   // 움직이는 그림은 첫 장면만
  src.onload = () => { try { const url = typeof pixelize === 'function' ? pixelize(src, { w: 16, h: 16, alpha: 1 }) : d.img, im = new Image(); im.onload = () => { e.im = im; e.ok = true; if (typeof IMGV !== 'undefined') IMGV++; dropSoft(); }; im.src = url; } catch (x) {} };
  src.src = d.img; return null;
}
function dropDraw(g, owner, t) {
  dropShown(owner).forEach(d => {
    const p = dropPos(d), x = Math.round(p.x), y = Math.round(p.y);
    if (d.inside) { if (!p.b) return;   // 가구 안: 가구 앞면에 작은 반짝임이 천천히 깜빡임 (여러 개면 자리를 조금씩 옮김)
      const i = DROPS.filter(o => o.inside && o.fid === d.fid).indexOf(d), sx = Math.round(p.b.x + p.b.w * (.68 - .18 * (i % 3))), sy = Math.round(p.b.y + p.b.h * (.3 + .12 * (i % 2)));
      const dimA = IS_ADMIN && !(d.vis || []).length ? .5 : 1;
      if (DROP_SPK.complete && DROP_SPK.naturalWidth) { const fh = DROP_SPK.naturalWidth, N = Math.max(1, Math.round(DROP_SPK.naturalHeight / fh)), ph = (t + i * 7) % (N + 10); if (ph >= N) return;   // 도트 반짝이 (img/fx/sparkle.png · 장면을 세로로 이음) → 한 번 반짝이고 쉼
        g.save(); g.globalAlpha = dimA; g.imageSmoothingEnabled = false; const S = g._S || 1; g.drawImage(DROP_SPK, 0, ph * fh, fh, fh, Math.round((sx - (fh >> 1)) * S), Math.round((sy - (fh >> 1)) * S), Math.round(fh * S), Math.round(fh * S)); g.restore(); return; }
      const ph = ((t >> 1) + i * 5) % 14; if (ph > 9) return; const k = ph < 5 ? ph : 9 - ph, a = dimA * (.5 + k * .125);
      g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(176,128,40,.55)'; g.fillRect(sx - 1, sy - 1, 3, 3); if (k >= 2) { g.fillRect(sx - 3, sy, 7, 1); g.fillRect(sx, sy - 3, 1, 7); } g.fillStyle = '#fff2b0'; if (k >= 2) { g.fillRect(sx - 2, sy, 5, 1); g.fillRect(sx, sy - 2, 1, 5); } g.fillStyle = '#ffffff'; g.fillRect(sx, sy, 1, 1); g.restore(); return; }
    const dim = IS_ADMIN && !(d.vis || []).length ? .45 : 1; g.save(); g.globalAlpha = dim;
    if (d.mode === 'pic') {
      const im = dropPic(d), bob = (t >> 2) % 4 === 0 ? -1 : 0;
      g.fillStyle = 'rgba(20,10,4,.35)'; g.fillRect(x - 6, y - 1, 12, 2);
      if (im) { g.fillStyle = '#1a1006'; g.fillRect(x - 9, y - 18 + bob, 18, 18); { const S = g._S || 1; g.imageSmoothingEnabled = false; g.drawImage(im, Math.round((x - 8) * S), Math.round((y - 17 + bob) * S), Math.round(16 * S), Math.round(16 * S)); } }
      else { g.fillStyle = '#1a1006'; g.fillRect(x - 7, y - 13 + bob, 14, 12); g.fillStyle = '#c99a5a'; g.fillRect(x - 6, y - 12 + bob, 12, 10); g.fillStyle = '#8a5a2a'; g.fillRect(x - 1, y - 12 + bob, 2, 10); g.fillStyle = '#e8c070'; g.fillRect(x - 6, y - 12 + bob, 12, 1); }
      const s = (t >> 1) % 6; if (s < 3) { g.fillStyle = '#fff8d0'; g.fillRect(x + 6, y - 19 + bob - s, 1, 3); g.fillRect(x + 5, y - 18 + bob - s, 3, 1); }
    } else {   // 반짝이만
      const k = (t >> 1) % 8, big = k < 4 ? k : 8 - k;
      g.fillStyle = 'rgba(255,240,180,.25)'; g.fillRect(x - 4, y - 8, 8, 8);
      g.fillStyle = '#fff6c8'; g.fillRect(x - big - 1, y - 5, big * 2 + 2, 1); g.fillRect(x, y - 6 - big, 1, big * 2 + 2);
      g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 6, 3, 3); g.fillStyle = '#ffe08a'; g.fillRect(x, y - 5, 1, 1);
      const k2 = ((t >> 1) + 3) % 8; if (k2 < 2) { g.fillStyle = '#fff6c8'; g.fillRect(x + 6, y - 12, 1, 1); g.fillRect(x - 7, y - 9, 1, 1); }
    }
    g.restore();
  });
}
function dropSig(owner) { const L = dropShown(owner); if (!L.length) return ''; return L.map(d => { const p = dropPos(d); return [d.id, d.mode, d.inside ? 1 : 0, Math.round(p.x), Math.round(p.y), (d.vis || []).length].join(':'); }).join(',') + '|d' + (typeof RM !== 'undefined' ? RM.t : 0); }

/* ---------- 누르기 ---------- */
// true를 돌려주면 방의 다른 동작(가구 말풍선·금고 털기 등)은 하지 않음
function dropTap(owner, p, furn) {
  if (IS_ADMIN && DROP_ON) { dropPlaceModal(owner, p, furn); return true; }
  const near = dropShown(owner).filter(d => !d.inside).map(d => { const q = dropPos(d); return { d, dist: Math.hypot(q.x - p.x, q.y - 8 - p.y) }; }).filter(o => o.dist < 14).sort((a, b) => a.dist - b.dist)[0];
  if (near) { if (IS_ADMIN) dropEditModal(near.d.id); else dropPick([near.d]); return true; }
  if (furn && !IS_ADMIN) { const L = DROPS.filter(d => d.owner === owner && d.inside && d.fid === furn.id && dropCan(d)); if (L.length) { dropPick(L, furn); return true; } }
  return false;
}
async function dropPick(L, furn) {
  const u = typeof userOf === 'function' ? userOf(ME.uid) : null, got = [];
  for (const d of L) {
    try { await B.set('items/' + d.id + '_' + ME.uid, clean({ defId: d.defId || '', owner: ME.uid, ownerName: typeof uname === 'function' ? uname(u) : '', name: d.name || '아이템', desc: d.desc || '', img: d.img || '', ...(typeof hoFields === 'function' ? hoFields(d) : {}), revealed: false, seen: false, at: Date.now(), dropId: d.id })); got.push(d); }
    catch (e) { toast('줍지 못했어요: ' + (e.code || e.message || '')); }
  }
  if (!got.length) return; sfx('ok'); if (typeof buzz === 'function') buzz(30);
  const where = furn && FURN[furn.k] ? `${FURN[furn.k].name} 안에서 ` : '';
  modal(`<div style="text-align:center;font-size:2.2rem">✨</div><h2 style="text-align:center;color:var(--gold2);margin:4px 0">${where}무언가를 찾았어요</h2>
    ${got.map(d => `<div class="card" style="display:flex;gap:10px;align-items:center">${d.img ? itemPic(d, 56, 'border-radius:6px;flex:0 0 auto') : '<div class="noimg" style="width:56px;height:56px">📦</div>'}<div><b>${esc(d.name || '아이템')}</b><div class="muted">${esc(d.desc || '')}</div></div></div>`).join('')}
    <p class="muted" style="text-align:center">🎒 소지품에 넣었어요.</p><div class="row" style="justify-content:center"><button class="primary" onclick="closeModal()">확인</button><button onclick="closeModal();go('items')">🎒 소지품 보기</button></div>`);
}

/* ---------- KP: 놓기 · 고치기 ---------- */
let DROPF = null;
function dropToggle() { DROP_ON = !DROP_ON; toast(DROP_ON ? '아이템을 놓을 자리를 방에서 눌러 주세요' : '아이템 놓기를 껐어요'); render(); }
function dropVisHtml(vis, owner) {
  const ps = players().filter(u => u.ho).sort((a, b) => String(a.ho).localeCompare(String(b.ho)));
  return `<label class="f">볼 수 있는 PL (볼 수 있는 사람마다 하나씩 주울 수 있어요)</label><div class="row" style="flex-wrap:wrap;gap:4px 12px">${ps.map(u => `<label class="row" style="gap:4px;flex:0 0 auto"><input type="checkbox" class="dropvis" value="${u.id}" ${vis.includes(u.id) ? 'checked' : ''} style="width:auto">${esc(u.ho ? u.ho + ' ' : '')}${esc(uname(u))}${u.id === owner ? ' (방 주인)' : ''}</label>`).join('') || '<span class="muted">HO를 고른 PL이 없어요</span>'}</div>`;
}
const dropVisVal = () => [...document.querySelectorAll('.dropvis')].filter(c => c.checked).map(c => c.value);
function dropModeHtml(mode, inside, canIn) {
  return `${canIn ? `<label class="f">놓는 곳</label><div class="row" style="gap:12px"><label class="row" style="gap:4px;flex:0 0 auto"><input type="radio" name="dropIn" value="1" ${inside ? 'checked' : ''} style="width:auto" onchange="document.getElementById('dropModeBox').style.display='none'">가구 안에 넣기 (표시 없음 · 가구를 누르면 얻음)</label><label class="row" style="gap:4px;flex:0 0 auto"><input type="radio" name="dropIn" value="0" ${inside ? '' : 'checked'} style="width:auto" onchange="document.getElementById('dropModeBox').style.display=''">위에 놓기</label></div>` : ''}
   <div id="dropModeBox" style="${inside ? 'display:none' : ''}"><label class="f">보이는 모양</label><div class="row" style="gap:12px"><label class="row" style="gap:4px;flex:0 0 auto"><input type="radio" name="dropMode" value="pic" ${mode !== 'spark' ? 'checked' : ''} style="width:auto">아이템 그림 작게</label><label class="row" style="gap:4px;flex:0 0 auto"><input type="radio" name="dropMode" value="spark" ${mode === 'spark' ? 'checked' : ''} style="width:auto">반짝이만 (주워야 무엇인지 알아요)</label></div></div>`;
}
function dropPlaceModal(owner, p, furn) {
  if (!DEFS.length) return toast('KP 아이템 탭에서 아이템을 먼저 만들어 주세요');
  const canIn = !!(furn && DROP_CAN_IN[furn.k]), inside = !!(furn && DROP_IN[furn.k]);
  DROPF = { owner, x: Math.round(p.x), y: Math.round(p.y), furn: furn ? { id: furn.id, k: furn.k } : null };
  modal(`<h2>📦 아이템 놓기</h2><p class="muted">「${esc(roomTitle(owner))}」${furn && FURN[furn.k] ? ' · ' + esc(FURN[furn.k].name) : ' · 바닥'}</p>
   <label class="f">아이템</label><select id="dropDef">${DEFS.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
   ${dropModeHtml('pic', inside, canIn)}${dropVisHtml([owner], owner)}
   <div class="row" style="margin-top:10px"><button class="primary" onclick="dropPlaceSave()">놓기</button><button onclick="closeModal()">취소</button></div>`);
}
async function dropPlaceSave() {
  const f = DROPF; if (!f) return; const def = DEFS.find(d => d.id === $('#dropDef').value); if (!def) return toast('아이템을 골라 주세요');
  const inR = document.querySelector('input[name=dropIn]:checked'), inside = !!(f.furn && inR && inR.value === '1'), mR = document.querySelector('input[name=dropMode]:checked');
  const doc = { owner: f.owner, x: f.x, y: f.y, inside, defId: def.id, name: def.name || '', desc: def.desc || '', img: def.img || '', ...(typeof hoFields === 'function' ? hoFields(def) : {}), mode: mR ? mR.value : 'pic', vis: dropVisVal(), at: Date.now() };
  if (f.furn) { const room = hoRoom(f.owner), it = room.items.find(i => i.id === f.furn.id), b = it && itemBox(it, room); doc.fid = f.furn.id; doc.fk = f.furn.k; if (b) { doc.dx = f.x - b.x; doc.dy = f.y - b.y; } }
  try { await B.add('drops', clean(doc)); closeModal(); sfx('pop'); toast(`「${def.name}」을(를) 놓았어요${doc.vis.length ? '' : ' (아직 아무도 못 봐요)'}`); } catch (e) { toast('놓지 못했어요: ' + (e.code || e.message || '')); }
}
function dropEditModal(id) {
  const d = DROPS.find(x => x.id === id); if (!d) return; const furn = dropFurn(d), canIn = !!(furn && DROP_CAN_IN[furn.k]);
  const who = USERS.filter(u => dropGot(d, u.id)).map(u => esc(uname(u)));
  modal(`<h2>📦 ${esc(d.name || '아이템')}</h2><p class="muted">「${esc(roomTitle(d.owner))}」 · ${furn && FURN[furn.k] ? esc(FURN[furn.k].name) + (d.inside ? ' 안' : ' 위') : d.fid ? '치운 가구 자리' : '바닥'}</p>
   ${dropModeHtml(d.mode, !!d.inside, canIn)}${dropVisHtml(d.vis || [], d.owner)}
   <p class="muted" style="margin:8px 0 0">주운 사람: ${who.length ? who.join(', ') : '아직 없어요'}</p>
   <div class="row" style="margin-top:10px"><button class="primary" onclick="dropEditSave('${d.id}')">저장</button><button onclick="dropDel('${d.id}')">🗑 치우기</button><button onclick="closeModal()">닫기</button></div>`);
}
async function dropEditSave(id) {
  const d = DROPS.find(x => x.id === id); if (!d) return; const inR = document.querySelector('input[name=dropIn]:checked'), mR = document.querySelector('input[name=dropMode]:checked');
  const up = { vis: dropVisVal() }; if (inR) up.inside = inR.value === '1'; if (mR) up.mode = mR.value;
  try { await B.update('drops/' + id, up); closeModal(); toast('바꿨어요'); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message || '')); }
}
async function dropDel(id) { if (!confirm('이 아이템을 방에서 치울까요? (이미 주운 아이템은 소지품에 그대로 남아요)')) return; try { await B.del('drops/' + id); closeModal(); toast('치웠어요'); } catch (e) { toast('치우지 못했어요'); } }
// 방 구경 화면 아래 KP 패널
function dropPanel(owner) {
  if (!IS_ADMIN) return ''; const L = DROPS.filter(d => d.owner === owner);
  return `<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap;align-items:center"><button class="${DROP_ON ? 'primary' : ''}" onclick="dropToggle()">📦 아이템 놓기${DROP_ON ? ' (켜짐)' : ''}</button><span class="muted" style="font-size:.8rem">${DROP_ON ? '방에서 놓을 자리를 눌러요. 옷장·금고 같은 가구를 누르면 안에 넣을 수 있어요' : '놓은 아이템은 방에서 눌러 고칠 수 있어요'}</span></div>
   ${L.length ? `<div class="row" style="margin-top:6px;gap:6px;flex-wrap:wrap">${L.map(d => { const f = dropFurn(d), n = USERS.filter(u => dropGot(d, u.id)).length;
     return `<button class="sm" onclick="dropEditModal('${d.id}')" style="display:flex;align-items:center;gap:6px;flex:0 0 auto">${d.img ? itemPic(d, 24, 'image-rendering:pixelated') : '📦'}<span>${esc(d.name || '아이템')}<br><small class="muted">${f && FURN[f.k] ? esc(FURN[f.k].name) + (d.inside ? ' 안' : ' 위') : '바닥'}${d.inside ? '' : d.mode === 'spark' ? ' · ✨' : ''} · 주움 ${n}/${(d.vis || []).length}</small></span></button>`; }).join('')}</div>` : ''}`;
}
