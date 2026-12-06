/* ============================================================
   Ⅶ・peccata — 아이템 분류 · 설명글 서식 (핸드아웃)
   itemDefs / items / drops / recipes 에 붙는 필드:
     cat   : 분류 ('gen' 일반 · 'handout' 핸드아웃 · 'photo' 사진 · 'video' 영상 · 'etc' 기타)
     fmt   : 서식 있는 설명글 (HTML · 보여 줄 때 hoSan 으로 걸러 냄). desc 는 같은 내용의 글자만.
     paper : 종이 배경 키 (HO_PAPERS)
     lh    : 줄간격 (1.2 ~ 2.2)
   ============================================================ */
const HO_CATS = { gen: '일반', handout: '핸드아웃', photo: '사진', video: '영상', etc: '기타' };
const HO_PAPERS = {
  none: { n: '없음', css: '' },
  parch: { n: '양피지', css: 'background:#efe2c4 radial-gradient(ellipse at center,rgba(255,250,235,.55) 0%,rgba(160,120,60,.18) 100%);color:#3b2a17;border:1px solid #c9b48a' },
  white: { n: '흰 종이', css: 'background:#fbfaf6;color:#222;border:1px solid #d8d4c8' },
  lined: { n: '줄 노트', css: 'background:#fdfcf7 repeating-linear-gradient(to bottom,transparent 0,transparent calc(1.7em - 1px),#c9d6e8 calc(1.7em - 1px),#c9d6e8 1.7em);color:#1f2a3a;border:1px solid #cfd6df;border-left:3px double #e3a4a4' },
  old: { n: '낡은 종이', css: 'background:#d9d2c3 radial-gradient(circle at 20% 30%,rgba(120,100,70,.18) 0,transparent 40%),radial-gradient(circle at 80% 75%,rgba(110,90,60,.2) 0,transparent 35%);color:#2c2620;border:1px solid #a89f8c' },
  dark: { n: '검은 종이', css: 'background:#1d1b20;color:#ece6dc;border:1px solid #4a4550' }
};
const HO_LH = [['1.3', '좁게'], ['1.6', '보통'], ['1.9', '넓게'], ['2.2', '아주 넓게']];
const HO_SIZES = [['1', '아주 작게'], ['2', '작게'], ['3', '보통'], ['4', '조금 크게'], ['5', '크게'], ['6', '아주 크게']];
const HO_TAGS = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, SPAN: 1, FONT: 1, DIV: 1, P: 1, BR: 1 };
const HO_DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, svg: 1, SVG: 1, MATH: 1, TEMPLATE: 1, NOSCRIPT: 1 };
const HO_PROPS = ['font-family', 'font-size', 'color', 'text-align', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line'];
const HO_FSZ = { 1: '.7em', 2: '.85em', 3: '1em', 4: '1.2em', 5: '1.45em', 6: '1.8em', 7: '2.2em' };

/* 서식 HTML 거르기: 허락한 태그와 글자 서식 스타일만 남김 */
function hoSan(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html'), root = doc.body.firstChild;
  const walk = el => {
    [...el.childNodes].forEach(n => {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || HO_DROP[n.tagName]) { n.remove(); return; }
      walk(n);
      if (!HO_TAGS[n.tagName]) { n.replaceWith(...n.childNodes); return; }
      const keep = [];
      if (n.tagName === 'FONT') {
        const f = n.getAttribute('face'), c = n.getAttribute('color'), z = n.getAttribute('size');
        if (f) keep.push('font-family:' + f); if (c) keep.push('color:' + c); if (z && HO_FSZ[z]) keep.push('font-size:' + HO_FSZ[z]);
      }
      HO_PROPS.forEach(p => { const v = n.style.getPropertyValue(p); if (v) keep.push(p + ':' + v); });
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      const st = keep.filter(x => !/url\(|expression|javascript:|[<>]/i.test(x)).join(';');
      if (st) n.setAttribute('style', st);
    });
  };
  walk(root); return root.innerHTML;
}
function hoText(html) { const d = document.createElement('div'); d.innerHTML = hoSan(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p)>/gi, '\n'); return (d.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); }
function hoFontLoad(html) {
  if (!html || typeof FONTS === 'undefined') return;
  Object.entries(FONTS).forEach(([k, F]) => {
    const fam = (F.f.match(/'([^']+)'/) || [])[1]; if (!fam || !F.g || !html.includes(fam) || loadedFonts.has(k)) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + F.g + '&display=swap'; document.head.appendChild(l); loadedFonts.add(k);
  });
}
function hoCatBadge(it) { const c = it && it.cat; return c && c !== 'gen' && HO_CATS[c] ? `<span class="badge" style="font-size:.72rem;margin-left:4px">${HO_CATS[c]}</span>` : ''; }
/* 아이템 설명글 (서식 · 종이) */
function hoBody(it) {
  const paper = HO_PAPERS[it.paper || (it.cat === 'handout' ? 'parch' : 'none')] || HO_PAPERS.none, lh = it.lh || '1.6';
  const inner = it.fmt ? hoSan(it.fmt) : esc(it.desc || '').replace(/\n/g, '<br>');
  if (it.fmt) hoFontLoad(it.fmt);
  if (!inner) return '';
  const sheet = it.cat === 'handout' || paper.css;
  return sheet ? `<div class="hosheet" style="${paper.css};line-height:${lh};padding:${it.cat === 'handout' ? '22px 20px' : '12px 14px'};border-radius:3px;box-shadow:0 3px 10px rgba(0,0,0,.25);margin:10px 0;text-align:left;white-space:normal;${it.cat === 'handout' ? 'min-height:180px;' : ''}">${inner}</div>`
    : `<div class="story" style="line-height:${lh};white-space:normal">${inner}</div>`;
}
/* 지급 · 놓기 · 조합 때 옮겨 붙일 필드 */
function hoFields(d) { const o = {}; ['fmt', 'cat', 'paper', 'lh'].forEach(k => { if (d && d[k]) o[k] = d[k]; }); return o; }

/* ---------- KP 편집기 (글자를 골라 서식) ---------- */
let HE_RANGE = null;
document.addEventListener('selectionchange', () => { const s = document.getSelection(), ed = document.getElementById('hoEd'); if (s && s.rangeCount && ed && ed.contains(s.anchorNode)) HE_RANGE = s.getRangeAt(0).cloneRange(); });
function heRestore() { const ed = document.getElementById('hoEd'); if (!ed) return null; ed.focus(); if (HE_RANGE) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(HE_RANGE); } return ed; }
function heCmd(cmd, val) {
  const ed = heRestore(); if (!ed) return;
  if (cmd === 'fontSize') return heWrap('font-size', HO_FSZ[val] || '1em');
  if (cmd === 'foreColor') return heWrap('color', val);
  if (cmd === 'fontName') return heWrap('font-family', val);
  try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
  document.execCommand(cmd, false, val == null ? null : val);
  heKeep(); heSync();
}
/* 고른 글자를 span 으로 감싸 스타일 하나를 입힘 (안쪽의 같은 스타일은 지움) */
function heWrap(prop, val) {
  const ed = document.getElementById('hoEd'), r = HE_RANGE; if (!ed || !r || r.collapsed || !ed.contains(r.commonAncestorContainer)) return toast('먼저 바꿀 글자를 골라 주세요');
  const frag = r.extractContents(); frag.querySelectorAll('[style]').forEach(el => { el.style.removeProperty(prop); if (!el.getAttribute('style')) el.removeAttribute('style'); });
  const sp = document.createElement('span'); sp.style.setProperty(prop, val); sp.appendChild(frag); r.insertNode(sp);
  ed.querySelectorAll('span:empty').forEach(x => x.remove());
  const nr = document.createRange(); nr.selectNodeContents(sp); const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(nr); HE_RANGE = nr.cloneRange(); heSync();
}
function heKeep() { const s = document.getSelection(), ed = document.getElementById('hoEd'); if (s && s.rangeCount && ed && ed.contains(s.anchorNode)) HE_RANGE = s.getRangeAt(0).cloneRange(); }
function heSync() { const ed = document.getElementById('hoEd'); if (!ed) return; ITF.fmt = ed.innerHTML; ITF.desc = hoText(ed.innerHTML); }
function heFont(k) { if (!k) return; const F = FONTS[k]; if (!F) return; hoFontLoad(F.f); heCmd('fontName', F.f.replace(/"/g, "'")); }
function heClear() { const ed = heRestore(); if (!ed) return; document.execCommand('removeFormat'); heSync(); }
function hoEditorHtml() {
  const B = (c, l, t, st) => `<button type="button" class="sm" title="${t}" style="min-width:30px;${st || ''}" onmousedown="event.preventDefault()" onclick="heCmd('${c}')">${l}</button>`;
  const paperSel = ITF.paper || (ITF.cat === 'handout' ? 'parch' : 'none');
  return `<label class="f">분류</label><select onchange="ITF.cat=this.value;render()">${Object.entries(HO_CATS).map(([k, n]) => `<option value="${k}" ${(ITF.cat || 'gen') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
   <label class="f">설명 (PL에게 보여요) <span class="muted" style="font-weight:400">· 글자를 골라 서식을 바꿔요</span></label>
   <div class="row" style="gap:4px;flex-wrap:wrap;margin-bottom:4px">
    <select style="width:auto;flex:0 0 auto" onchange="heFont(this.value);this.value=''"><option value="">글꼴</option>${Object.entries(FONTS).map(([k, F]) => `<option value="${k}">${F.n}</option>`).join('')}</select>
    <select style="width:auto;flex:0 0 auto" onchange="if(this.value)heCmd('fontSize',this.value);this.value=''"><option value="">크기</option>${HO_SIZES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
    <label class="sm" title="글자 색" style="display:inline-flex;align-items:center;gap:3px;cursor:pointer">🎨<input type="color" value="#3b2a17" style="width:28px;height:24px;padding:0;border:0" onchange="heCmd('foreColor',this.value)"></label>
    ${B('bold', '<b>B</b>', '굵게')}${B('italic', '<i>I</i>', '기울임')}${B('underline', '<u>U</u>', '밑줄')}${B('strikeThrough', '<s>S</s>', '취소선')}
    ${B('justifyLeft', '⇤', '왼쪽 정렬')}${B('justifyCenter', '↔', '가운데 정렬')}${B('justifyRight', '⇥', '오른쪽 정렬')}
    <button type="button" class="sm" title="서식 지우기" onmousedown="event.preventDefault()" onclick="heClear()">지우기</button></div>
   <div id="hoEd" contenteditable="true" oninput="heSync()" style="min-height:120px;max-height:50vh;overflow:auto;padding:12px;outline:none;white-space:normal;line-height:${ITF.lh || '1.6'};${(HO_PAPERS[paperSel] || HO_PAPERS.none).css || 'background:var(--panel);border:1px solid var(--accent)'};border-radius:3px">${ITF.fmt ? hoSan(ITF.fmt) : esc(ITF.desc || '').replace(/\n/g, '<br>')}</div>
   <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap">
    <label class="muted" style="font-size:.85rem">종이 <select style="width:auto" onchange="heSync();ITF.paper=this.value;render()">${Object.entries(HO_PAPERS).map(([k, p]) => `<option value="${k}" ${paperSel === k ? 'selected' : ''}>${p.n}</option>`).join('')}</select></label>
    <label class="muted" style="font-size:.85rem">줄간격 <select style="width:auto" onchange="heSync();ITF.lh=this.value;render()">${HO_LH.map(([v, n]) => `<option value="${v}" ${(ITF.lh || '1.6') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <button type="button" class="sm" onclick="heSync();hoPreview()">👁 PL 화면 미리보기</button></div>`;
}
function hoPreview() {
  const it = { name: ITF.name || '이름 없음', img: ITF.img, desc: ITF.desc, fmt: ITF.fmt, cat: ITF.cat, paper: ITF.paper, lh: ITF.lh };
  modal(`<div style="text-align:center">${it.img ? `<img src="${it.img}" style="max-width:100%;max-height:260px;border-radius:8px">` : ''}</div>
   <h2 style="color:var(--gold2);margin:10px 0 4px">${esc(it.name)}${hoCatBadge(it)}</h2>${hoBody(it)}
   <button style="margin-top:12px;width:100%" onclick="closeModal()">닫기</button>`);
}
