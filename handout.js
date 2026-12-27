/* ============================================================
   Ⅶ・peccata — 아이템 분류 · 설명글 서식 (핸드아웃)
   itemDefs / items / drops / recipes 에 붙는 필드:
     cat   : 분류 ('gen' 일반 · 'handout' 핸드아웃 · 'photo' 사진 · 'video' 영상 · 'etc' 기타)
     fmt   : 서식 있는 설명글 (HTML · 보여 줄 때 hoSan 으로 걸러 냄). desc 는 같은 내용의 글자만.
     paper : 종이 배경 키 (HO_PAPERS)
     lh    : 줄간격 (1.2 ~ 2.2)
     css   : 이 아이템만의 CSS (보여 줄 때 그 종이 안으로만 범위를 좁혀 씀) · 템플릿은 settings/hostyles.list [{id,name,css}]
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
const HO_SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48].map(n => [n + 'pt', n + 'pt']);
const HO_TAGS = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, SPAN: 1, FONT: 1, DIV: 1, P: 1, BR: 1, H1: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, HR: 1, BLOCKQUOTE: 1, SMALL: 1, SUP: 1, SUB: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1, IMG: 1, CENTER: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, FOOTER: 1, FIGURE: 1, FIGCAPTION: 1, PRE: 1, CODE: 1, MARK: 1 };
const HO_DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, svg: 1, SVG: 1, MATH: 1, TEMPLATE: 1, NOSCRIPT: 1 };
const HO_PROPS = ['font-family', 'font-size', 'color', 'text-align', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'background', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-color', 'border-style', 'border-width', 'border-radius', 'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right', 'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'letter-spacing', 'line-height', 'text-shadow', 'text-transform', 'text-indent', 'width', 'max-width', 'height', 'max-height', 'display', 'opacity', 'transform', 'box-shadow', 'vertical-align', 'float', 'clear', 'white-space', 'font-variant', 'filter'];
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
      { const h = (n.style.getPropertyValue('--hl') || '').trim(); if (/^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\))$/i.test(h)) keep.push('--hl:' + h); }   // 형광펜 색
      const cls = (n.getAttribute('class') || '').replace(/[^\w\- ]/g, '').trim().slice(0, 120), src = n.tagName === 'IMG' ? (n.getAttribute('src') || '') : '', alt = n.getAttribute('alt') || '';
      [...n.attributes].forEach(a => n.removeAttribute(a.name));
      const st = keep.filter(x => hoCssOk(x)).join(';');
      if (st) n.setAttribute('style', st); if (cls) n.setAttribute('class', cls);
      if (n.tagName === 'IMG') { if (/^(https:\/\/|data:image\/(png|jpe?g|gif|webp);)/i.test(src)) { n.setAttribute('src', src); if (alt) n.setAttribute('alt', alt.slice(0, 80)); } else n.remove(); }
    });
  };
  walk(root); return root.innerHTML;
}
/* 스타일 값 검사: 바깥 주소는 https · data 이미지만, 스크립트 흔적은 막음 */
function hoCssOk(x) { if (/expression|javascript:|behavior|-moz-binding|[<>]|@import/i.test(x)) return false; const us = x.match(/url\(([^)]*)\)/gi) || []; return us.every(u => /^url\(\s*['"]?(https:\/\/|data:image\/)/i.test(u)); }
/* CSS 를 그 종이(.sc) 안으로만 좁힘 · fixed 는 absolute 로 */
function hoScopeCss(css, sc) {
  css = String(css || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/</g, '').slice(0, 20000);
  const decl = body => body.split(';').map(d => d.trim()).filter(d => d && hoCssOk(d)).map(d => d.replace(/position\s*:\s*fixed/i, 'position:absolute')).join(';');
  const sel = pre => pre.split(',').map(x => x.trim()).filter(Boolean).map(x => /^(html|body|:root|&)$/i.test(x) ? sc : x.startsWith('&') ? sc + x.slice(1) : x.replace(/^(html|body)\s+/i, '') && sc + ' ' + x.replace(/^(html|body)\s+/i, '')).join(',');
  let out = '', i = 0;
  const block = from => { let d = 0; for (let j = from; j < css.length; j++) { if (css[j] === '{') d++; else if (css[j] === '}') { d--; if (!d) return j; } } return css.length; };
  while (i < css.length) {
    const o = css.indexOf('{', i); if (o < 0) break; const pre = css.slice(i, o).trim(), e = block(o), body = css.slice(o + 1, e); i = e + 1;
    if (/^@(media|supports)/i.test(pre)) out += pre + '{' + hoScopeCss(body, sc) + '}';
    else if (/^@(-webkit-)?keyframes/i.test(pre)) out += pre + '{' + body.replace(/[^{}]+\{([^}]*)\}/g, (m, b) => m.replace(b, decl(b))) + '}';
    else if (/^@font-face/i.test(pre)) out += '@font-face{' + decl(body) + '}';
    else if (pre.startsWith('@') || !pre) continue;
    else { const sl = sel(pre), self = sl.split(',').some(x => x === sc); out += sl + '{' + (self ? decl(body).split(';').filter(Boolean).map(d => /!important/i.test(d) ? d : d + ' !important').join(';') : decl(body)) + '}'; }   // 종이 자체(&)는 종이 배경 기본값보다 앞서게
  }
  return out;
}
function hoText(html) { const d = document.createElement('div'); d.innerHTML = hoSan(html).replace(/<span class="hbk-(m|p)"[^>]*>[^<]*<\/span>/g, '\n').replace(/\u200b/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p)>\s*<(div|p)(\s[^>]*)?>/gi, '\n').replace(/<(div|p)(\s[^>]*)?>/gi, '\n').replace(/<\/(div|p)>/gi, ''); return (d.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); }
function hoFontLoad(html) {
  if (!html || typeof FONTS === 'undefined') return;
  Object.entries(FONTS).forEach(([k, F]) => {
    const fam = (F.f.match(/'([^']+)'/) || [])[1]; if (!fam || !F.g || !html.includes(fam) || loadedFonts.has(k)) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + F.g + '&display=swap'; document.head.appendChild(l); loadedFonts.add(k);
  });
}
function hoCatBadge(it) { const c = it && it.cat; return c && c !== 'gen' && HO_CATS[c] ? `<span class="badge" style="font-size:.72rem;margin-left:4px">${HO_CATS[c]}</span>` : ''; }
/* 아이템 설명글 (서식 · 종이) */
/* ---------- 접속 환경별 줄바꿈 (화면 폭 560px 기준) ----------
   · 편집기의 「↵폰」 · 「↵PC」 표시(span.hbk-m / hbk-p): 그 환경에서만 줄을 바꿈
   · 그냥 줄바꿈: 문장 끝(. ! ? 등)이 아닌 곳이면 넓은 화면(PC)에서는 풀고 한 칸 띄움. 문장 끝 · 빈 줄은 그대로 */
const HO_END = /[.!?。…~”"」』)\]:;♡♥★☆>]$/, HO_LIST = /^\s*([-•·*※▶▷◆◇○●■□]|\d+[.)])/;
(function () { const st = document.createElement('style'); st.textContent = '.hl{background:color-mix(in srgb,var(--hl,#ffe04a) 62%,transparent);box-shadow:0 0 5px 2px color-mix(in srgb,var(--hl,#ffe04a) 55%,transparent);border-radius:4px;padding:0 .12em;-webkit-box-decoration-break:clone;box-decoration-break:clone}.veil.vm,.smudge{filter:blur(4px);user-select:none;-webkit-user-select:none;pointer-events:none}#hoEd .smudge{filter:none;background:repeating-linear-gradient(45deg,rgba(120,120,120,.28) 0 4px,rgba(120,120,120,.1) 4px 8px);border-radius:3px}#hoEd .veil{background:repeating-linear-gradient(135deg,rgba(150,140,230,.22) 0 6px,rgba(150,140,230,.08) 6px 12px);border-radius:3px}.veil:not(.vm){animation:veilIn 1.2s ease}@keyframes veilIn{from{filter:blur(4px)}to{filter:none}}@media (min-width:561px){.hbS>br,.hbM>br{display:none}.hbS::after,.hbM::after{content:" "}}@media (max-width:560px){.hbP>br{display:none}.hbP::after{content:" "}}.hoFM .hbS>br,.hoFM .hbM>br,.hoFP .hbP>br{display:inline!important}.hoFM .hbS::after,.hoFM .hbM::after,.hoFP .hbP::after{content:none!important}.hoFM .hbP>br,.hoFP .hbS>br,.hoFP .hbM>br{display:none!important}.hoFM .hbP::after,.hoFP .hbS::after,.hoFP .hbM::after{content:" "!important}#hoEd[data-ph]:empty::before{content:attr(data-ph);color:var(--muted);pointer-events:none}#hoEd .hbk-m,#hoEd .hbk-p{display:inline-block;font-size:.68rem;line-height:1.3;color:#fff;background:#8a5a20;border-radius:3px;padding:0 4px;margin:0 2px;vertical-align:middle;user-select:all;font-family:sans-serif}'; document.head.appendChild(st); })();
function hoBreaks(html) {
  if (!html || !/<(br|div|span class="hbk)/i.test(html)) return html;
  const box = document.createElement('div'); box.innerHTML = html;
  // 편집기에서 Enter로 생긴 꾸밈 없는 줄(div)은 글 + 줄바꿈으로 펼침
  const flat = el => { [...el.children].forEach(flat); [...el.querySelectorAll(':scope > div')].forEach(d => { if (d.attributes.length) return; const last = !d.nextSibling, frag = document.createDocumentFragment(); if (d.previousSibling && !(d.previousSibling.nodeName === 'BR')) frag.appendChild(document.createElement('br')); [...d.childNodes].forEach(n => frag.appendChild(n)); if (!last && !(frag.lastChild && frag.lastChild.nodeName === 'BR')) frag.appendChild(document.createElement('br')); d.replaceWith(frag); }); };
  flat(box);
  box.querySelectorAll('span.hbk-m,span.hbk-p').forEach(s => { const w = document.createElement('span'); w.className = s.classList.contains('hbk-m') ? 'hbM' : 'hbP'; w.appendChild(document.createElement('br')); s.replaceWith(w); });
  const txtBefore = br => { let s = '', n = br.previousSibling; while (n && n.nodeName !== 'BR' && s.length < 40) { if (!(n.nodeType === 1 && /hb[MP]/.test(n.className))) s = (n.textContent || '') + s; n = n.previousSibling; } return n && n.nodeName === 'BR' && !s.trim() ? null : s; };
  const txtAfter = br => { let s = '', n = br.nextSibling; while (n && n.nodeName !== 'BR' && s.length < 40) { s += n.textContent || ''; n = n.nextSibling; } return s; };
  box.querySelectorAll('br').forEach(br => { if (br.parentNode.classList && /hb[MPS]/.test(br.parentNode.className)) return;
    const b = txtBefore(br), a = txtAfter(br), nx = br.nextSibling; if (b == null || !b.trim() || HO_END.test(b.trim()) || !a.trim() || HO_LIST.test(a) || (nx && nx.nodeName === 'BR')) return;
    const w = document.createElement('span'); w.className = 'hbS'; br.replaceWith(w); w.appendChild(br); });
  return box.innerHTML;
}
function hoBody(it) {
  const paper = HO_PAPERS[it.paper || (it.cat === 'handout' ? 'parch' : 'none')] || HO_PAPERS.none, lh = it.lh || '1.6';
  const inner = hoBreaks(it.fmt ? hoSan(it.fmt) : esc(it.desc || '').replace(/\n/g, '<br>'));
  if (it.fmt) hoFontLoad(it.fmt);
  if (!inner) return '';
  const sheet = it.cat === 'handout' || paper.css || it.css, sc = 'hs' + Math.random().toString(36).slice(2, 9), st = it.css ? `<style>${hoScopeCss(it.css, '.' + sc)}</style>` : '';
  return sheet ? `${st}<div class="hosheet ${sc}" style="position:relative;overflow:hidden;${paper.css};line-height:${lh};padding:${it.cat === 'handout' ? '22px 20px' : '12px 14px'};border-radius:3px;box-shadow:0 3px 10px rgba(0,0,0,.25);margin:10px 0;text-align:left;white-space:normal;${it.cat === 'handout' ? 'min-height:180px;' : ''}">${inner}</div>`
    : `<div class="story" style="line-height:${lh};white-space:normal">${inner}</div>`;
}
/* 지급 · 놓기 · 조합 때 옮겨 붙일 필드 */
function hoFields(d) { const o = {}; ['fmt', 'cat', 'paper', 'lh', 'css', 'imgPx', 'imgW', 'imgH', 'imgN', 'imgMs'].forEach(k => { if (d && d[k]) o[k] = d[k]; }); const m = hoVeilMask(o.fmt); if (m) { o.fmt = m; o.desc = hoText(m); o.veil = 1; } return o; }   // 가림 글은 가려서 보냄   // 그림 도트 정보도 같이

/* ---------- KP 편집기 (글자를 골라 서식) ---------- */
let HE_RANGE = null;
/* 폰에서는 글꼴 · 크기 고르기 창을 열면 편집칸 선택이 풀려 버려서, 마지막으로 고른 글자(HE_PICK)를 따로 기억 — 글을 고치면 잊음 */
let HE_PICK = null;
document.addEventListener('selectionchange', () => { const s = document.getSelection(), ed = document.getElementById('hoEd'); if (s && s.rangeCount && ed && (ed === s.anchorNode || ed.contains(s.anchorNode))) { HE_RANGE = s.getRangeAt(0).cloneRange(); if (!HE_RANGE.collapsed) HE_PICK = HE_RANGE.cloneRange(); } });
document.addEventListener('input', e => { if (e.target && e.target.id === 'hoEd') HE_PICK = null; }, true);
function heRange() { const ed = document.getElementById('hoEd'), ok = r => r && !r.collapsed && ed && ed.contains(r.commonAncestorContainer); return ok(HE_RANGE) ? HE_RANGE : ok(HE_PICK) ? HE_PICK : null; }
/* ins: 그림 · 줄바꿈 넣기는 지금 커서 자리에 (기억해 둔 선택 글자를 덮어쓰지 않게) */
function heRestore(ins) { const ed = document.getElementById('hoEd'); if (!ed) return null; const r = ins ? HE_RANGE : (heRange() || HE_RANGE); ed.focus(); if (r) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(r); HE_RANGE = r.cloneRange(); } return ed; }
function heCmd(cmd, val) {
  const ed = heRestore(); if (!ed) return;
  if (cmd === 'fontSize') return heWrap('font-size', /^\d+(\.\d+)?pt$/.test(val) ? val : HO_FSZ[val] || '1em');
  if (cmd === 'foreColor') return heWrap('color', val);
  if (cmd === 'fontName') return heWrap('font-family', val);
  try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
  document.execCommand(cmd, false, val == null ? null : val);
  heKeep(); heSync();
}
/* 고른 글자를 span 으로 감싸 스타일 하나를 입힘 (안쪽의 같은 스타일은 지움) */
function heWrap(prop, val) {
  const ed = document.getElementById('hoEd'), r = heRange(); if (!ed || !r) return toast('먼저 바꿀 글자를 골라 주세요');
  const frag = r.extractContents(); frag.querySelectorAll('[style]').forEach(el => { el.style.removeProperty(prop); if (!el.getAttribute('style')) el.removeAttribute('style'); });
  const sp = document.createElement('span'); sp.style.setProperty(prop, val); sp.appendChild(frag); r.insertNode(sp);
  ed.querySelectorAll('span:empty').forEach(x => x.remove());
  const nr = document.createRange(); nr.selectNodeContents(sp); const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(nr); HE_RANGE = nr.cloneRange(); HE_PICK = nr.cloneRange(); heSync();
}
function heKeep() { const s = document.getSelection(), ed = document.getElementById('hoEd'); if (s && s.rangeCount && ed && (ed === s.anchorNode || ed.contains(s.anchorNode))) { HE_RANGE = s.getRangeAt(0).cloneRange(); if (!HE_RANGE.collapsed) HE_PICK = HE_RANGE.cloneRange(); } }
/* 편집 대상: 설명(main) · 숨은 글(hid). 숨은 글은 hfmt · hidden · hpaper · hlh · hcss 칸에 따로 저장 (아이템 양식에만 있고, 공개될 때 물건에 복사) */
let HE_T = 'main';
const HE_HMAP = { fmt: 'hfmt', desc: 'hidden', paper: 'hpaper', lh: 'hlh', css: 'hcss' };
const HE_PX = new Proxy({}, { get: (o, k) => ITF[HE_HMAP[k] || k], set: (o, k, v) => { ITF[HE_HMAP[k] || k] = v; return true; } });
let NOTEF = { fmt: '', desc: '' };   // 공용 메모 쓰는 칸
const HF = () => HE_T === 'note' ? NOTEF : HE_T === 'hid' ? HE_PX : ITF;
function heTarget(t) { heSync(); if (HE_MODE === 'html') { const x = document.getElementById('hoHtml'); if (x) { HF().fmt = hoSan(x.value); HF().desc = hoText(HF().fmt); } } HE_T = t; HE_RANGE = null; HE_PICK = null; render(); }
/* 찾기 · 바꾸기: 글자만 바꾸고 서식(굵게 · 색 · class)은 그대로 */
let HO_PVREV = false;   // 미리보기: 공개 후로 보기
let HE_FR = false, HE_FIND = '', HE_REPL = '';
function heFmtNow() { return HF().fmt ? hoSan(HF().fmt) : esc(HF().desc || '').replace(/\n/g, '<br>'); }
function heFindN() { if (!HE_FIND) return ''; const t = hoText(heFmtNow()); return (t.split(HE_FIND).length - 1) + '곳'; }
function heFindCount() { const el = document.getElementById('heFindN'); if (el) el.textContent = heFindN(); }
function heReplaceAll() {
  heSync(); if (!HE_FIND) return toast('찾을 글을 적어 주세요');
  const box = document.createElement('div'); box.innerHTML = heFmtNow(); let n = 0;
  const tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  nodes.forEach(t => { const c = t.nodeValue.split(HE_FIND).length - 1; if (c) { n += c; t.nodeValue = t.nodeValue.split(HE_FIND).join(HE_REPL); } });
  if (!n) return toast('찾는 글이 없어요 (서식 때문에 글이 나뉘어 있으면 못 찾을 수 있어요)');
  HF().fmt = box.innerHTML; HF().desc = hoText(HF().fmt); render(); toast(`${n}곳을 바꿨어요`);
}
/* 추가 자료 넣기 체크 (내용이 있으면 켜진 채로 시작) */
function heXOn() { return ITF.xo != null ? ITF.xo : !!String(ITF.hfmt || ITF.hidden || '').trim(); }
function heXToggle(cb) {
  heSync();
  if (!cb.checked && String(ITF.hfmt || ITF.hidden || '').replace(/<[^>]*>/g, '').trim() && !confirm('적어 둔 추가 자료를 지울까요?')) { cb.checked = true; return; }
  ITF.xo = cb.checked; if (!cb.checked) { Object.assign(ITF, { hfmt: '', hidden: '', hpaper: '', hlh: '', hcss: '' }); if (HE_T === 'hid') HE_T = 'main'; }
  else HE_T = 'hid';
  render();
}
function heSync() { if (typeof HE_MODE !== 'undefined' && HE_MODE === 'html') return; const ed = document.getElementById('hoEd'); if (!ed) return; HF().fmt = ed.innerHTML; HF().desc = hoText(ed.innerHTML); heUndoMark(ed); }
/* 되돌리기 (Ctrl+Z / Ctrl+Y · Ctrl+Shift+Z): 형광펜 · 가림 · 바꾸기 같은 도구까지 모두 되돌려요 */
let HE_U = [], HE_R = [], HE_U_ED = null, HE_U_T = 0, HE_U_SKIP = false;
function heUndoInit(ed) { if (HE_U_ED !== ed) { HE_U_ED = ed; HE_U = [ed.innerHTML]; HE_R = []; clearTimeout(HE_U_T); } }
function heUndoPush(ed) { const h = ed.innerHTML; if (HE_U[HE_U.length - 1] !== h) { HE_U.push(h); if (HE_U.length > 150) HE_U.shift(); HE_R = []; } }
function heUndoMark(ed) { if (HE_U_SKIP) return; heUndoInit(ed); clearTimeout(HE_U_T); HE_U_T = setTimeout(() => heUndoPush(ed), 350); }
function heUndoGo(redo) {
  const ed = document.getElementById('hoEd'); if (!ed) return; heUndoInit(ed); clearTimeout(HE_U_T); heUndoPush(ed);
  if (redo) { if (!HE_R.length) return; HE_U.push(HE_R.pop()); } else { if (HE_U.length < 2) return; HE_R.push(HE_U.pop()); }
  HE_U_SKIP = true; ed.innerHTML = HE_U[HE_U.length - 1];
  try { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sl = document.getSelection(); sl.removeAllRanges(); sl.addRange(r); } catch (e) {}
  heSync(); HE_U_SKIP = false; if (typeof hoLive === 'function') hoLive();
}
document.addEventListener('focusin', e => { if (e.target && e.target.id === 'hoEd') heUndoInit(e.target); });
document.addEventListener('keydown', e => {
  const ed = document.getElementById('hoEd'); if (!ed || !(e.ctrlKey || e.metaKey) || e.altKey) return;
  const a = document.activeElement; if (a !== ed && !(a && ed.contains(a))) return;
  const k = (e.key || '').toLowerCase();
  if (k === 'z' || k === 'y') { e.preventDefault(); heUndoGo(k === 'y' || (k === 'z' && e.shiftKey)); }
}, true);
function heBreak(k) { const ed = heRestore(true); if (!ed) return; document.execCommand('insertHTML', false, `<span class="hbk-${k}" contenteditable="false">↵${k === 'm' ? '폰' : 'PC'}</span>\u200b`); heKeep(); heSync(); hoLive(); }
/* 편집기에도 아이템 CSS 꾸밈을 그대로 (스크롤 · 높이는 편집기 것 유지) */
function heEdCss() { const c = HF().css; if (!c) return ''; try { if (HF().fmt) hoFontLoad(HF().fmt); return hoScopeCss(c, '#hoEd') + '#hoEd{overflow:auto!important;max-height:60vh!important;min-height:120px!important;outline:none!important;white-space:normal!important}'; } catch (e) { return ''; } }
function heEdHtml(h) { return String(h).replace(/<span class="hbk-(m|p)">/g, '<span class="hbk-$1" contenteditable="false">'); }
function heFont(k) { if (!k) return; const F = FONTS[k]; if (!F) return; hoFontLoad(F.f); heCmd('fontName', F.f.replace(/"/g, "'")); }
/* 가림 글: 고른 글을 span.veil 로 감싸기 / 풀기 */
/* 형광펜: span.hl + --hl 색 (윤곽이 흐린 형광펜) */
const HL_DEF = '#ffe04a';
function heHlCol() { try { return localStorage.getItem('peccata_hl') || HL_DEF; } catch (e) { return HL_DEF; } }
function heHlPaint(sp, c) { if (c && c.toLowerCase() !== HL_DEF) sp.style.setProperty('--hl', c); else sp.style.removeProperty('--hl'); if (!sp.getAttribute('style')) sp.removeAttribute('style'); }
function heHlAt() { const ed = heRestore(); if (!ed) return {}; const sel = document.getSelection(); if (!sel.rangeCount) return { ed }; const r = sel.getRangeAt(0); let n = r.commonAncestorContainer; while (n && n !== ed) { if (n.nodeType === 1 && n.classList.contains('hl')) return { ed, r, sp: n }; n = n.parentNode; } return { ed, r }; }
function heHl() {
  const { ed, r, sp } = heHlAt(); if (!ed || !r) return;
  if (sp) { const f = document.createDocumentFragment(); while (sp.firstChild) f.appendChild(sp.firstChild); sp.replaceWith(f); }
  else { if (r.collapsed) return toast('칠할 글을 먼저 골라 주세요'); const n = document.createElement('span'); n.className = 'hl'; heHlPaint(n, heHlCol()); const fr = r.extractContents(); fr.querySelectorAll('.hl').forEach(x => { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.remove(); }); n.appendChild(fr); r.insertNode(n); }
  if (typeof heSync === 'function') heSync();
}
function heHlSet(c) { try { localStorage.setItem('peccata_hl', c); } catch (e) {} const { sp } = heHlAt(); if (sp) { heHlPaint(sp, c); if (typeof heSync === 'function') heSync(); toast('형광펜 색을 바꿨어요'); } }
function heVeil(cls) {
  cls = cls || 'veil';
  const ed = heRestore(); if (!ed) return; const sel = document.getSelection(); if (!sel.rangeCount) return; const r = sel.getRangeAt(0);
  const inV = n => { while (n && n !== ed) { if (n.nodeType === 1 && n.classList.contains(cls)) return n; n = n.parentNode; } return null; };
  const v = inV(r.commonAncestorContainer);
  if (v) { const f = document.createDocumentFragment(); while (v.firstChild) f.appendChild(v.firstChild); v.replaceWith(f); }
  else { if (r.collapsed) return toast('먼저 글을 골라 주세요'); const sp = document.createElement('span'); sp.className = cls; sp.appendChild(r.extractContents()); r.insertNode(sp); }
  heSync(); hoLive();
}
/* PL에게 줄 때: 가림 글은 같은 길이의 다른 글자로 바꿔 보냄 (진짜 글은 살펴보기 성공 때 KP가 공개) */
/* keepVeil: 살펴보기 공개 때 — 가림은 진짜 글로 두고, 흐림(smudge)만 계속 가림 */
function hoVeilMask(html, keepVeil) {
  if (!html || !/class="[^"]*\b(veil|smudge)\b/.test(html)) return null;
  const box = document.createElement('div'), G = '가나다라마바사아자차카타파하거너더러머버서어저처'; box.innerHTML = html;
  box.querySelectorAll(keepVeil ? '.smudge' : '.veil,.smudge').forEach(v => { v.textContent = [...(v.textContent || '')].map(ch => /\s/.test(ch) ? ch : G[Math.random() * G.length | 0]).join(''); v.classList.add('vm'); });
  return box.innerHTML;
}
function heClear() { const ed = heRestore(); if (!ed) return; document.execCommand('removeFormat'); heSync(); }
/* 공용 메모용 작은 편집기 (같은 #hoEd · 서식 도구를 씀) */
function noteEditorHtml() {
  HE_T = 'note'; if (HE_MODE === 'html') HE_MODE = 'rich';
  const B = (c, l, t) => `<button type="button" class="sm" title="${t}" style="min-width:30px" onmousedown="event.preventDefault()" onclick="heCmd('${c}')">${l}</button>`;
  return `<div class="noteTb"><div class="row" style="gap:4px;flex-wrap:nowrap;margin-bottom:4px">
    <select style="width:auto;flex:0 0 auto" onchange="heFont(this.value);this.value=''"><option value="">글꼴</option>${Object.entries(FONTS).map(([k, F]) => `<option value="${k}">${F.n}</option>`).join('')}</select>
    <select style="width:auto;flex:0 0 auto" onchange="if(this.value)heCmd('fontSize',this.value);this.value=''"><option value="">크기</option>${HO_SIZES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
    <label class="sm" title="글자 색" style="display:inline-flex;align-items:center;gap:3px;cursor:pointer">🎨<input type="color" value="#3b2a17" style="width:28px;height:24px;padding:0;border:0" onchange="heCmd('foreColor',this.value)"> 색</label></div>
    <div class="row" style="gap:4px;flex-wrap:nowrap;overflow-x:auto;margin-bottom:4px">    ${B('bold', '<b>B</b>', '굵게')}${B('italic', '<i>I</i>', '기울임')}${B('underline', '<u>U</u>', '밑줄')}${B('strikeThrough', '<s>S</s>', '취소선')}${B('justifyCenter', '↔', '가운데 정렬')}
    <button type="button" class="sm" title="서식 지우기" onmousedown="event.preventDefault()" onclick="heClear()">지우기</button>
    <label class="sm" title="이미지 넣기" style="cursor:pointer;display:inline-flex;align-items:center;white-space:nowrap">🖼 그림<input type="file" accept="image/*" style="display:none" onchange="heImg(this)"></label></div></div>
   <div id="hoEd" contenteditable="true" data-ph="알아낸 것, 추리, 전달할 말…" oninput="heSync()" style="min-height:90px;max-height:45vh;overflow:auto;padding:10px;outline:none;white-space:normal;line-height:1.6;background:var(--inbg);border:1px solid var(--line);border-radius:6px">${NOTEF.fmt ? heEdHtml(hoSan(NOTEF.fmt)) : ''}</div>`;
}
function hoEditorHtml() {
  if (HE_T === 'note') HE_T = 'main';
  const B = (c, l, t, st) => `<button type="button" class="sm" title="${t}" style="min-width:30px;${st || ''}" onmousedown="event.preventDefault()" onclick="heCmd('${c}')">${l}</button>`;
  const paperSel = HF().paper || (HF().cat === 'handout' ? 'parch' : 'none');
  return `<label class="f">분류</label><select onchange="HF().cat=this.value;render()">${Object.entries(HO_CATS).map(([k, n]) => `<option value="${k}" ${(HF().cat || 'gen') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
   <div class="row" style="margin:10px 0 4px;gap:10px;align-items:center;flex-wrap:wrap"><div class="toggles" style="margin:0"><button type="button" class="${HE_T === 'main' ? 'on' : ''}" onclick="heTarget('main')">📄 설명</button>${heXOn() ? `<button type="button" class="${HE_T === 'hid' ? 'on' : ''}" onclick="heTarget('hid')">📎 추가 자료${ITF.hfmt || ITF.hidden ? ' ✓' : ''}</button>` : ''}</div>
    <label class="muted" style="display:inline-flex;gap:5px;align-items:center;font-size:.85rem;cursor:pointer"><input type="checkbox" style="width:auto" ${heXOn() ? 'checked' : ''} onchange="heXToggle(this)"> 추가 자료 넣기</label></div>
   <label class="f" style="margin-top:2px">${HE_T === 'hid' ? '추가 자료 (살펴보기에 성공하면 본문 아래에 새 종이로 추가돼요) <span class="muted" style="font-weight:400">· 종이 · 줄간격 · CSS를 설명과 따로 정해요 · 본문 일부만 흐리려면 설명에서 🌫 가림</span>' : '설명 (PL에게 보여요) <span class="muted" style="font-weight:400">· 글자를 골라 서식을 바꿔요</span>'}</label>
   <div class="row" style="gap:4px;flex-wrap:wrap;margin-bottom:4px">
    <select style="width:auto;flex:0 0 auto" onchange="heFont(this.value);this.value=''"><option value="">글꼴</option>${Object.entries(FONTS).map(([k, F]) => `<option value="${k}">${F.n}</option>`).join('')}</select>
    <select style="width:auto;flex:0 0 auto" onchange="if(this.value)heCmd('fontSize',this.value);this.value=''"><option value="">크기</option>${HO_SIZES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
    <label class="sm" title="글자 색" style="display:inline-flex;align-items:center;gap:3px;cursor:pointer">🎨<input type="color" value="#3b2a17" style="width:28px;height:24px;padding:0;border:0" onchange="heCmd('foreColor',this.value)"></label>
    ${B('bold', '<b>B</b>', '굵게')}${B('italic', '<i>I</i>', '기울임')}${B('underline', '<u>U</u>', '밑줄')}${B('strikeThrough', '<s>S</s>', '취소선')}
    ${B('justifyLeft', '⇤', '왼쪽 정렬')}${B('justifyCenter', '↔', '가운데 정렬')}${B('justifyRight', '⇥', '오른쪽 정렬')}
    <button type="button" class="sm" title="서식 지우기" onmousedown="event.preventDefault()" onclick="heClear()">지우기</button>
    <button type="button" class="sm" title="가림: 살펴보기 전엔 흐려서 못 읽고, 살펴보기에 성공하면 보여요 (다시 누르면 풀기)" onmousedown="event.preventDefault()" onclick="heVeil()">🌫 가림</button>
    <button type="button" class="sm" title="흐림: 살펴보기에 성공해도 끝까지 흐려서 못 읽어요 (다시 누르면 풀기)" onmousedown="event.preventDefault()" onclick="heVeil('smudge')">▒ 흐림</button>
    <button type="button" class="sm" title="형광펜: 고른 글에 노란 형광펜을 칠해요 (다시 누르면 지우기)" onmousedown="event.preventDefault()" onclick="heHl()">🖍 형광펜</button><label class="sm" title="형광펜 색 (칠한 글을 고른 채 바꾸면 그 색으로 바뀌어요)" style="display:inline-flex;align-items:center;cursor:pointer;padding:0 2px"><input type="color" value="${heHlCol()}" style="width:26px;height:24px;padding:0;border:0" onchange="heHlSet(this.value)"></label>
    <button type="button" class="sm" title="폰(좁은 화면)에서만 줄바꿈" onmousedown="event.preventDefault()" onclick="heBreak('m')">↵폰</button><button type="button" class="sm" title="PC(넓은 화면)에서만 줄바꿈" onmousedown="event.preventDefault()" onclick="heBreak('p')">↵PC</button>
    <label class="sm" title="이미지 넣기" style="cursor:pointer;display:inline-flex;align-items:center">🖼<input type="file" accept="image/*" style="display:none" onchange="heImg(this)"></label>
    <button type="button" class="sm ${HE_MODE === 'html' ? 'primary' : ''}" title="HTML 직접 고치기" onclick="heMode()">&lt;/&gt; HTML</button><button type="button" class="sm ${HE_FR ? 'primary' : ''}" title="찾기 · 바꾸기" onclick="heSync();HE_FR=!HE_FR;render()">🔍</button></div>
   ${HE_FR ? `<div class="row" style="gap:4px;flex-wrap:wrap;align-items:center;margin:0 0 6px;padding:6px;border:1px dashed var(--line);border-radius:6px"><input id="heFind" placeholder="찾을 글" value="${esc(HE_FIND)}" oninput="HE_FIND=this.value;heFindCount()" style="flex:1 1 110px;min-width:0"><input id="heRepl" placeholder="바꿀 글 (비우면 지움)" value="${esc(HE_REPL)}" oninput="HE_REPL=this.value" style="flex:1 1 110px;min-width:0"><span id="heFindN" class="muted" style="font-size:.8rem;min-width:44px">${heFindN()}</span><button type="button" class="sm primary" onclick="heReplaceAll()">모두 바꾸기</button></div>` : ''}
   ${HE_MODE === 'html' ? `<textarea id="hoHtml" spellcheck="false" style="min-height:160px;font-family:monospace;font-size:.82rem" oninput="HF().fmt=this.value;HF().desc=hoText(this.value);hoLive()">${esc(HF().fmt ? hoSan(HF().fmt) : esc(HF().desc || '').replace(/\n/g, '<br>'))}</textarea>` : ''}
   <style id="hoEdCss">${heEdCss()}</style><div id="hoEd" contenteditable="true" oninput="heSync();hoLive()" ${HE_MODE === 'html' ? 'hidden' : ''} style="min-height:120px;max-height:50vh;overflow:auto;padding:12px;outline:none;white-space:normal;line-height:${HF().lh || '1.6'};${(HO_PAPERS[paperSel] || HO_PAPERS.none).css || 'background:var(--panel);border:1px solid var(--accent)'};border-radius:3px">${HF().fmt ? heEdHtml(hoSan(HF().fmt)) : esc(HF().desc || '').replace(/\n/g, '<br>')}</div>
   <div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap">
    <label class="muted" style="font-size:.85rem">종이 <select style="width:auto" onchange="heSync();HF().paper=this.value;render()">${Object.entries(HO_PAPERS).map(([k, p]) => `<option value="${k}" ${paperSel === k ? 'selected' : ''}>${p.n}</option>`).join('')}</select></label>
    <label class="muted" style="font-size:.85rem">줄간격 <select style="width:auto" onchange="heSync();HF().lh=this.value;render()">${HO_LH.map(([v, n]) => `<option value="${v}" ${(HF().lh || '1.6') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <button type="button" class="sm" onclick="heSync();hoPreview()">👁 PL 화면 미리보기</button></div>
   <details id="hoCssBox" ${HF().css || HE_CSS_OPEN ? 'open' : ''} ontoggle="HE_CSS_OPEN=this.open;if(this.open)hoStylesLoad()" style="margin-top:8px"><summary style="cursor:pointer;color:var(--gold2)">🎨 CSS 꾸미기${HF().css ? ' (사용 중)' : ''}</summary>
    <p class="muted" style="font-size:.82rem;margin:4px 0">이 아이템의 종이 안에만 적용돼요. <code>&amp;</code>는 종이 자체, 다른 선택자는 종이 안쪽을 가리켜요. HTML 보기에서 <code>class</code>를 붙이면 세밀하게 꾸밀 수 있어요.</p>
    <div class="row" style="gap:4px;flex-wrap:wrap;margin-bottom:4px"><select id="hoTpl" style="width:auto;flex:1 1 140px"><option value="">템플릿 고르기</option>${(HOSTY || []).map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>
     <button type="button" class="sm" onclick="hoTplLoad()">불러오기</button><button type="button" class="sm" onclick="hoTplSave()">템플릿으로 저장</button><button type="button" class="sm danger" onclick="hoTplDel()">삭제</button><button type="button" class="sm" onclick="hoCssSample()">예시 넣기</button></div>
    <textarea id="hoCss" spellcheck="false" placeholder="& { border: 3px double #6b4426; }\n.title { font-size: 1.4em; text-align: center; }" style="min-height:140px;font-family:monospace;font-size:.82rem" oninput="HF().css=this.value;hoLive()">${esc(HF().css || '')}</textarea>
    <div class="muted" style="font-size:.82rem;margin-top:6px">실시간 미리보기</div><div id="hoLive" style="background:#2a2228;padding:10px;border-radius:4px">${hoBody(hoLiveCur())}</div></details>`;
}
let HO_PV = '';   // 미리보기 환경: '' 지금 화면 · 'm' 폰 · 'p' PC
function hoPreview(pv) {
  if (pv !== undefined) HO_PV = pv;
  if (HE_MODE === 'html') { const t = document.getElementById('hoHtml'); if (t) { HF().fmt = t.value; HF().desc = hoText(t.value); } }
  const it = Object.assign(hoCur(), { name: ITF.name || '이름 없음', img: ITF.img }), W = HO_PV === 'm' ? 360 : HO_PV === 'p' ? 640 : 0;
  const tg = [['', '지금 화면'], ['m', '📱 폰'], ['p', '🖥 PC']].map(([k, n]) => `<button class="${HO_PV === k ? 'on' : ''}" onclick="hoPreview('${k}')">${n}</button>`).join('');
  // 가림 글 · 숨은 글이 있으면: PL이 살펴보기 전 / 공개 후 를 골라 보기
  const vm = hoVeilMask(it.fmt), hasHid = !!String(ITF.hidden || ITF.hfmt || '').replace(/<[^>]*>/g, '').trim();
  if (vm) { const m2 = HO_PVREV ? (hoVeilMask(it.fmt, true) || it.fmt) : vm; it.fmt = m2; it.desc = hoText(m2); }   // 공개 후에도 흐림(smudge)은 가림
  const rv = vm || hasHid ? `<div class="toggles" style="justify-content:center;margin-bottom:8px"><button class="${!HO_PVREV ? 'on' : ''}" onclick="HO_PVREV=false;hoPreview()">🔒 살펴보기 전</button><button class="${HO_PVREV ? 'on' : ''}" onclick="HO_PVREV=true;hoPreview()">🔓 공개 후</button></div>` : '';
  const hid = HO_PVREV && hasHid ? hoBody({ cat: ITF.cat, fmt: ITF.hfmt, desc: ITF.hidden, paper: ITF.hpaper || (ITF.cat === 'handout' ? '' : 'none'), lh: ITF.hlh, css: ITF.hcss }) : '';
  modal(`<div class="toggles" style="justify-content:center;margin-bottom:8px">${tg}</div>${rv}
   <div style="overflow-x:auto"><div class="${HO_PV === 'm' ? 'hoFM' : HO_PV === 'p' ? 'hoFP' : ''}" style="${W ? `width:${W}px;max-width:none;margin:0 auto;zoom:${Math.min(1, (Math.min(innerWidth - 32, 540) - 38) / W).toFixed(3)};` : ''}">
   <div style="text-align:center">${it.img ? itemPic(Object.assign({}, it, itemPicFields(ITF)), { w: 300, h: 260 }, 'max-width:100%;max-height:260px;border-radius:8px') : ''}</div>
   <h2 class="keepic" style="color:var(--gold2);margin:10px 0 4px">${esc(it.name)}${hoCatBadge(it)}</h2>${hoBody(it)}${hid}</div></div>
   ${W ? `<p class="muted" style="font-size:.78rem;text-align:center;margin:6px 0 0">${HO_PV === 'm' ? '폰 폭(360px)' : 'PC 폭(640px)'} 기준 모습이에요${W > Math.min(innerWidth - 32, 540) - 38 ? ' · 화면에 맞게 줄여서 보여 줘요' : ''}</p>` : ''}
   <button style="margin-top:12px;width:100%" onclick="closeModal()">닫기</button>`);
}

/* ---------- HTML 보기 · 이미지 · CSS 템플릿 · 실시간 미리보기 ---------- */
let HE_MODE = 'rich', HE_CSS_OPEN = false, HOSTY = null, HE_LIVE_T = 0;
function hoCur() { return { name: HF().name, desc: HF().desc, fmt: HF().fmt, cat: HF().cat, paper: HF().paper, lh: HF().lh, css: HF().css }; }
function hoLiveCur() { const c = hoCur(), m = hoVeilMask(c.fmt); if (m) { c.fmt = m; c.desc = hoText(m); } return c; }   // 실시간 미리보기는 PL이 살펴보기 전에 보는 모습
function hoLive() { clearTimeout(HE_LIVE_T); HE_LIVE_T = setTimeout(() => { const ec = document.getElementById('hoEdCss'); if (ec) ec.textContent = heEdCss(); const el = document.getElementById('hoLive'); if (el) el.innerHTML = hoBody(hoLiveCur()); }, 250); }
function heMode() { if (HE_MODE === 'rich') heSync(); else { const t = document.getElementById('hoHtml'); if (t) { HF().fmt = hoSan(t.value); HF().desc = hoText(HF().fmt); } } HE_MODE = HE_MODE === 'rich' ? 'html' : 'rich'; render(); }
async function heImg(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  const url = await compressImage(await readFile(f), 480, .82); if (!url) return; const tag = `<img src="${url}" alt="" style="max-width:100%">`;
  if (HE_MODE === 'html') { const t = document.getElementById('hoHtml'); if (!t) return; const p = t.selectionStart || t.value.length; t.value = t.value.slice(0, p) + tag + t.value.slice(p); HF().fmt = t.value; HF().desc = hoText(t.value); hoLive(); return; }
  const ed = heRestore(true); if (!ed) return; document.execCommand('insertHTML', false, tag); HE_PICK = null; heSync(); hoLive();
}
async function hoStylesLoad(force) { if (HOSTY && !force) return; try { const d = await B.get('settings/hostyles'); HOSTY = (d && d.list) || []; } catch (e) { HOSTY = HOSTY || []; } const sel = document.getElementById('hoTpl'); if (sel) sel.innerHTML = '<option value="">템플릿 고르기</option>' + HOSTY.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join(''); }
function hoTplLoad() { const id = ($('#hoTpl') || {}).value, t = (HOSTY || []).find(x => x.id === id); if (!t) return toast('템플릿을 골라 주세요'); if (HF().css && !confirm('지금 CSS를 템플릿으로 바꿀까요?')) return; HF().css = t.css; const ta = $('#hoCss'); if (ta) ta.value = t.css; hoLive(); toast(`「${t.name}」 불러왔어요`); }
async function hoTplSave() {
  const css = ($('#hoCss') || {}).value || ''; if (!css.trim()) return toast('저장할 CSS가 없어요'); const name = (prompt('템플릿 이름', '') || '').trim().slice(0, 30); if (!name) return;
  await hoStylesLoad(); const list = (HOSTY || []).slice(), old = list.find(x => x.name === name);
  if (old) { if (!confirm(`「${name}」 템플릿을 덮어쓸까요?`)) return; old.css = css; } else list.push({ id: Math.random().toString(36).slice(2, 10), name, css });
  try { await B.set('settings/hostyles', { list }); HOSTY = list; await hoStylesLoad(true); toast('템플릿으로 저장했어요'); } catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); }
}
async function hoTplDel() { const id = ($('#hoTpl') || {}).value, t = (HOSTY || []).find(x => x.id === id); if (!t) return toast('지울 템플릿을 골라 주세요'); if (!confirm(`「${t.name}」 템플릿을 지울까요? (이미 쓴 아이템은 그대로예요)`)) return; const list = HOSTY.filter(x => x.id !== id); try { await B.set('settings/hostyles', { list }); HOSTY = list; await hoStylesLoad(true); toast('지웠어요'); } catch (e) { toast('지우지 못했어요'); } }
function hoCssSample() {
  const ex = `/* 종이 자체 */
& {
  border: 6px double #6b4426;
  box-shadow: inset 0 0 30px rgba(90,60,20,.35);
  font-family: 'Nanum Myeongjo', serif;
}
/* HTML 보기에서 class="title" 을 붙인 줄 */
.title {
  font-size: 1.5em;
  text-align: center;
  letter-spacing: .15em;
  color: #6b1010;
  border-bottom: 1px solid #a08060;
  padding-bottom: 6px;
}
/* 첫 글자 크게 */
p:first-of-type::first-letter {
  font-size: 1.8em;
  font-weight: bold;
}`;
  const ta = $('#hoCss'); if (HF().css && !confirm('지금 CSS를 예시로 바꿀까요?')) return; HF().css = ex; if (ta) ta.value = ex; hoLive();
}
