/* ================= 📦 도트 한번에 내보내기 · 불러오기 (KP) =================
   지금 보이는 그림 기준 (안 고친 가구 · 토큰은 원래 그림).
   - PNG 묶음(zip): 가구 · 토큰마다 방향별 PNG + manifest.json. 다른 프로그램에서 고쳐서 다시 불러오기.
   - 백업(json): 같은 내용 + 움직임 설정까지 한 파일.
   불러오기: 지금과 같은 그림은 건너뜀 · 원래 그림과 같으면 '원래대로' · 나머지는 바꾼 그림으로 저장.
========================================================================== */
const DIO = { furn: true, tok: true, busy: false };
const dioLabOk = () => { try { return sessionStorage.getItem('peccata_avpw') === '1'; } catch (e) { return false; } };
const dioDirN = ['앞', '옆', '뒤']; dioDirN[9] = '닫힘'; dioDirN[8] = '토끼없음';   // 9 = 커튼 친 모습, 8 = 토끼 인형 없는 모습

/* ---------- zip (저장 방식 쓰기 · 저장/압축 읽기) ---------- */
const DIO_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const dioCrc = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = DIO_CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function dioZip(files) {   // files: [[이름, Uint8Array]]
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const [name, data] of files) { const nb = enc.encode(name), crc = dioCrc(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length; }
  const cs = cen.reduce((s, a) => s + a.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
async function dioUnzip(buf) {
  const u = new Uint8Array(buf), v = new DataView(buf), dec = new TextDecoder(), out = {}; let p = u.length - 22; while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw new Error('zip 아님');
  let c = v.getUint32(p + 16, true); const n = v.getUint16(p + 10, true);
  for (let i = 0; i < n; i++) { if (v.getUint32(c, true) !== 0x02014b50) break; const m = v.getUint16(c + 10, true), cl = v.getUint32(c + 20, true), nl = v.getUint16(c + 28, true), xl = v.getUint16(c + 30, true), kl = v.getUint16(c + 32, true), lo = v.getUint32(c + 42, true), name = dec.decode(u.subarray(c + 46, c + 46 + nl));
    c += 46 + nl + xl + kl; if (name.endsWith('/') || name.startsWith('__MACOSX')) continue;
    const ds = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = u.subarray(ds, ds + cl);
    if (m === 0) out[name] = raw.slice(); else if (m === 8 && typeof DecompressionStream !== 'undefined') out[name] = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
  return out;
}
const dioB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const dioUrlBytes = url => { const b = atob(url.split(',')[1] || ''), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function dioDown(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
async function dioDataUrl(url) { try { const b = await (await fetch(url)).blob(); return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(url); fr.readAsDataURL(b); }); } catch (e) { return url; } }
const dioImg = url => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; });
async function dioPx(url) { const im = await dioImg(url); if (!im) return null; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, d: d.data }; }
async function dioSame(a, b) { if (!a || !b) return false; if (a === b) return true; const [A, B2] = await Promise.all([dioPx(a), dioPx(b)]); if (!A || !B2 || A.w !== B2.w || A.h !== B2.h) return false;
  for (let i = 0; i < A.d.length; i += 4) { const x = A.d[i + 3] > 127, y = B2.d[i + 3] > 127; if (x !== y) return false; if (x && (A.d[i] !== B2.d[i] || A.d[i + 1] !== B2.d[i + 1] || A.d[i + 2] !== B2.d[i + 2])) return false; } return true; }
const dioSafe = s => String(s).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);

/* ---------- 지금 보이는 그림 모으기 ---------- */
function dioItems() {
  const L = [];
  if (DIO.furn) {
    fBuiltins().forEach(([k, f]) => ovDirsAll(k).forEach(([d]) => { const o = FOV[k] || {}, pic = (o.pics || {})[d];
      L.push({ kind: 'furn', key: k, dir: d, name: f.name, url: pic || ovOrigPng(k, d), changed: !!pic && !isBasePic(k, d, pic), n: pic ? (o.picN || {})[d] || 1 : 1, ms: (o.picMs || {})[d] || 220, fms: (o.picFms || {})[d] || null }); }));
    (CFURN || []).filter(c => !c.del && c.kind !== 'pl').forEach(c => Object.entries(c.pics || {}).forEach(([d, url]) => { if (url) L.push({ kind: 'cfurn', key: c.id, dir: +d, name: c.name || '직접 만든 가구', url, changed: true, n: (c.picN || {})[d] || 1, ms: (c.picMs || {})[d] || 220, fms: (c.picFms || {})[d] || null }); }));
  }
  if (DIO.tok && dioLabOk() && typeof AV_OV_GROUPS === 'function') {
    AV_OV_GROUPS().flatMap(g => g[1]).forEach(([key, nm]) => [0, 1, 2].forEach(d => { const o = AVOV[key] || {}, pic = (o.pics || {})[d];
      L.push({ kind: 'tok', key, dir: d, name: nm, url: pic || avLayerPng(key, d), changed: !!pic, n: pic ? (o.n || {})[d] || 1 : 1, ms: (o.ms || {})[d] || 220, fms: (o.fms || {})[d] || null }); }));
  }
  return L;
}
const dioPath = it => `${{ furn: '가구', cfurn: '직접만든가구', tok: '토큰' }[it.kind]}/${dioSafe(it.name)}__${dioSafe(it.kind === 'tok' ? avOvId(it.key) : it.key)}_${it.dir}${dioDirN[it.dir] || ''}.png`;
const dioStamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`; };

async function dioExport(kind) {
  if (DIO.busy) return; DIO.busy = true; toast('그림 모으는 중…');
  try { await new Promise(r => setTimeout(r, 30)); const items = dioItems(); if (!items.length) return toast('내보낼 그림 없음');
    for (const it of items) if (it.url && !/^data:/.test(it.url)) it.url = await dioDataUrl(it.url);   // 기본 그림(파일)도 묶음에 넣을 수 있게
    const man = { app: 'peccata-dots', v: 1, at: Date.now(), items: items.map(it => ({ path: dioPath(it), kind: it.kind, key: it.key, dir: it.dir, name: it.name, n: it.n, ms: it.ms, fms: it.fms, changed: it.changed })) };
    if (kind === 'json') { man.items.forEach((m, i) => m.png = items[i].url); dioDown(new Blob([JSON.stringify(man)], { type: 'application/json' }), `저택도트_백업_${dioStamp()}.json`); }
    else { const files = items.map((it, i) => [man.items[i].path, dioUrlBytes(it.url)]); files.unshift(['manifest.json', new TextEncoder().encode(JSON.stringify(man, null, 1))]);
      files.push(['읽어주세요.txt', new TextEncoder().encode('가구 · 토큰 그림 묶음.\n파일 이름 끝 _0앞 _1옆(왼쪽 보기) _2뒤 _9닫힘(커튼 친 모습) _8토끼없음(데이베드 토끼를 안고 간 모습).\n움직이는 그림은 세로로 장면이 이어져 있어요 (manifest.json의 n = 장수).\nPNG를 고친 뒤 같은 이름 그대로 zip으로 묶어 앱에서 불러오면 바뀐 그림만 적용돼요.\n파일 이름을 바꾸거나 지우면 그 그림은 건너뛰어요.\n')]);
      dioDown(dioZip(files), `저택도트_${dioStamp()}.zip`); }
    toast(`내보냈어요 · 그림 ${items.length}장`);
  } catch (e) { toast('실패: ' + e.message); } finally { DIO.busy = false; }
}

/* ---------- 불러오기 ---------- */
function dioPick() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.zip,.json,application/zip,application/json'; i.onchange = () => { const f = i.files[0]; if (f) dioImport(f); }; i.click(); }
function dioParsePath(p) { const m = p.match(/^(가구|직접만든가구|토큰)\/.*__(.+?)_(\d)[^_/]*\.png$/i); if (!m) return null; const kind = { 가구: 'furn', 직접만든가구: 'cfurn', 토큰: 'tok' }[m[1]]; return { kind, key: kind === 'tok' ? m[2].replace('__', ':') : m[2], dir: +m[3] }; }
async function dioImport(file) {
  if (DIO.busy) return; DIO.busy = true; toast('파일 읽는 중…');
  try {
    let items = [];
    if (/\.json$/i.test(file.name) || file.type === 'application/json') { const j = JSON.parse(await file.text()); if (j.app !== 'peccata-dots') throw new Error('저택 도트 백업 파일이 아님'); items = (j.items || []).filter(x => x.png).map(x => Object.assign({}, x, { url: x.png })); }
    else { const z = await dioUnzip(await file.arrayBuffer()); let man = null; try { man = z['manifest.json'] && JSON.parse(new TextDecoder().decode(z['manifest.json'])); } catch (e) {}
      const meta = {}; ((man && man.items) || []).forEach(m => meta[m.path] = m);
      for (const [p, data] of Object.entries(z)) { if (!/\.png$/i.test(p)) continue; const m = meta[p] || dioParsePath(p); if (!m) continue; items.push(Object.assign({}, m, { url: 'data:image/png;base64,' + dioB64(data) })); } }
    if (!items.length) throw new Error('불러올 그림 없음');
    if (!dioLabOk()) items = items.filter(x => x.kind !== 'tok');
    // 지금과 비교
    const plan = {}; let same = 0, back = 0, nw = 0, skip = 0;
    for (const it of items) {
      let cur, orig = null, W, H;
      if (it.kind === 'furn') { if (!FURN[it.key] || FURN[it.key].custom || !ovDirsAll(it.key).some(([d]) => d === it.dir)) { skip++; continue; } const o = FOV[it.key] || {}; orig = baseUrl(it.key, it.dir) || ovOrigPng(it.key, it.dir); cur = (o.pics || {})[it.dir] || orig; const dm = dimsOf(it.key, ovDimDir(it.dir)); W = dm.w * 64 * FZ; H = Math.max(2, Math.round(dm.h * 2 * FZ)); }
      else if (it.kind === 'cfurn') { const c = (CFURN || []).find(x => x.id === it.key && !x.del); if (!c) { skip++; continue; } cur = (c.pics || {})[it.dir]; W = (it.dir === 1 ? (c.d || c.w) : c.w) * 64 * FZ; H = Math.max(8, c.H || 96) * FZ; }
      else if (it.kind === 'tok') { if (typeof AVOV === 'undefined' || !AV_OV_GROUPS().flatMap(g => g[1]).some(x => x[0] === it.key) || it.dir > 2) { skip++; continue; } const o = AVOV[it.key] || {}; orig = avLayerPng(it.key, it.dir); cur = (o.pics || {})[it.dir] || orig; W = AVW; H = AVH; }
      else { skip++; continue; }
      const id = it.kind + '|' + it.key, toOrig = orig && cur !== orig && await dioSame(it.url, orig);   // 기본 그림과 같으면 바꾼 그림을 지워서 기본 그림으로
      if (!toOrig && await dioSame(it.url, cur)) { same++; continue; }
      plan[id] = plan[id] || { kind: it.kind, key: it.key, set: {}, del: [] };
      if (toOrig || (orig && await dioSame(it.url, orig))) { plan[id].del.push(it.dir); back++; continue; }
      const im = await dioImg(it.url); let n = Math.max(1, it.n || 1); if (im && !it.n && im.height % H === 0) n = im.height / H;
      let u2 = it.url; if (it.kind === 'tok' && im && (im.width !== W || im.height !== H * n)) u2 = await avToFull(u2, n);   // 예전 크기 토큰 그림은 정수배로
      plan[id].set[it.dir] = { url: im && (im.width !== W || im.height !== H * n) && u2 === it.url ? await fFit(it.url, n, W, H) : u2, n, ms: it.ms || 220, fms: it.fms || null }; nw++;
    }
    const P = Object.values(plan); if (!P.length) return toast(`바뀐 그림 없음 (같음 ${same}${skip ? ' · 건너뜀 ' + skip : ''})`);
    const cnt = k => P.filter(x => x.kind === k).length;
    if (!confirm(`불러온 그림 중 바뀐 것:\n· 가구 ${cnt('furn') + cnt('cfurn')}개${dioLabOk() ? `\n· 토큰 ${cnt('tok')}개` : ''}\n(바꾼 그림 ${nw}장 · 원래대로 ${back}장 · 그대로 ${same}장${skip ? ' · 모르는 파일 ' + skip : ''})\n\n모든 방 · 토큰에 적용할까요?`)) return;
    let ok = 0, bad = 0;
    for (const x of P) { try {
        if (x.kind === 'furn') { const o = FOV[x.key] || {}, pics = Object.assign({}, o.pics || {}), picN = Object.assign({}, o.picN || {}), picMs = Object.assign({}, o.picMs || {}), picFms = Object.assign({}, o.picFms || {});
          x.del.forEach(d => { delete pics[d]; delete picN[d]; delete picMs[d]; delete picFms[d]; }); Object.entries(x.set).forEach(([d, s]) => { pics[d] = s.url; picN[d] = s.n; picMs[d] = s.ms; if (s.fms) picFms[d] = s.fms; else delete picFms[d]; });
          Object.keys(pics).forEach(d => { if (isBasePic(x.key, d, pics[d])) { delete pics[d]; delete picN[d]; delete picMs[d]; delete picFms[d]; } });   // 기본 그림 그대로인 방향은 저장 안 함
          if (!Object.keys(pics).length) await B.del('furnOv/' + x.key); else { if (JSON.stringify(pics).length > 900000) throw new Error('큼'); await B.set('furnOv/' + x.key, { pics, picN, picMs, picFms, anim: o.anim !== false, at: Date.now() }); } }
        else if (x.kind === 'cfurn') { const c = CFURN.find(v => v.id === x.key), pics = Object.assign({}, c.pics || {}), picN = Object.assign({}, c.picN || {}), picMs = Object.assign({}, c.picMs || {}), picFms = Object.assign({}, c.picFms || {});
          Object.entries(x.set).forEach(([d, s]) => { pics[d] = s.url; picN[d] = s.n; picMs[d] = s.ms; if (s.fms) picFms[d] = s.fms; else delete picFms[d]; });
          if (JSON.stringify(pics).length > 900000) throw new Error('큼'); await B.set('furn/' + x.key, { pics, picN, picMs, picFms }, true); }
        else { const o = AVOV[x.key] || {}, pics = Object.assign({}, o.pics || {}), n = Object.assign({}, o.n || {}), ms = Object.assign({}, o.ms || {}), fms = Object.assign({}, o.fms || {});
          x.del.forEach(d => { delete pics[d]; delete n[d]; delete ms[d]; delete fms[d]; }); Object.entries(x.set).forEach(([d, s]) => { pics[d] = s.url; n[d] = s.n; ms[d] = s.ms; if (s.fms) fms[d] = s.fms; else delete fms[d]; });
          if (!Object.keys(pics).length) await B.del('avOv/' + avOvId(x.key)); else { if (JSON.stringify(pics).length > 900000) throw new Error('큼'); await B.set('avOv/' + avOvId(x.key), { key: x.key, pics, n, ms, fms, at: Date.now() }); } }
        ok++; } catch (e) { bad++; console.warn('dio', x.key, e); } }
    toast(`불러왔어요 ${ok}개${bad ? ' · 실패 ' + bad : ''}`); closeModal(); render();
  } catch (e) { toast('실패: ' + e.message); } finally { DIO.busy = false; }
}

/* ---------- 창 ---------- */
function dioOpen() {
  const lab = dioLabOk();
  modal(`<h2 style="color:var(--gold2);margin-top:0">📦 도트 한번에 내보내기 · 불러오기</h2>
    <p class="muted" style="font-size:.84rem;margin:0 0 8px">지금 보이는 그림 기준 (안 고친 것은 원래 그림).<br>불러오면 바뀐 그림만 적용, 같은 그림은 건너뛰어요.</p>
    <div class="toggles"><label class="chip ${DIO.furn ? 'on' : ''}"><input type="checkbox" ${DIO.furn ? 'checked' : ''} onchange="DIO.furn=this.checked;this.parentNode.classList.toggle('on',this.checked)" style="display:none">🪑 가구</label>
    ${lab ? `<label class="chip ${DIO.tok ? 'on' : ''}"><input type="checkbox" ${DIO.tok ? 'checked' : ''} onchange="DIO.tok=this.checked;this.parentNode.classList.toggle('on',this.checked)" style="display:none">🎎 토큰</label>` : ''}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:12px"><button class="primary" onclick="dioExport('zip')">🗜 PNG 묶음(zip)</button><button onclick="dioExport('json')">💾 백업(json)</button></div>
    <p class="muted" style="font-size:.78rem;margin:4px 0 0">zip = 다른 그림 프로그램에서 고치기 · json = 움직임 설정까지 통째로 백업</p>
    <div class="row" style="gap:6px;margin-top:12px"><button onclick="dioPick()">📥 불러오기 (zip · json)</button><span style="flex:1"></span><button onclick="closeModal()">닫기</button></div>`);
}
