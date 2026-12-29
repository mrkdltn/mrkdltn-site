/* The subject pack: one subject at one key stage, on A4 pages, for a department or curriculum meeting (29 December 2026).
   /curriculum/pack/?s=<subject>&ks=<KS1..KS4>&leave=<pages left out>. Counts and matches are the Curriculum Explorer's own data
   (site/curriculum/data/<subject>.json, counted as curriculum.js counts them); the statements are the published words. It says what is
   in each document, never which is better. As many statements as fit the page are printed, in the order of the draft, and the page says
   how many more there are. A question can be edited on the page; what is typed is not kept or sent. */
(() => {
'use strict';
const box = document.getElementById('pk'), ctl = document.getElementById('pk-ctl'); if (!box) return;
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const Q = new URLSearchParams(location.search), out = new Set((Q.get('leave') || '').split(',').filter(Boolean)), typed = new Map();
const PAGES = [['sum', 'Summary'], ['new', 'New in the draft'], ['same', 'Carried over or reworked'], ['gone', 'Not matched in the draft']];
const B = [['kept', 'Carried over', '#0B1A2E'], ['reworked', 'Reworked', '#55627A'], ['related', 'Related only', '#B9C1CE'], ['new', 'New in the draft', '#C9A24B'], ['gone', 'No close match found', '#F1ECE0']];
let IDX, D, sj = Q.get('s') || 'english', ks = Q.get('ks') || 'KS3', d, c;
const kn = k => 'key stage ' + k[2], n0 = n => n.toLocaleString('en-GB'), st = n => n0(n) + ' statement' + (n === 1 ? '' : 's');
const isIn = r => !r.k && !r.ns && (r.ks === ks || (r.ks.includes('-') && +ks[2] >= +r.ks[2] && +ks[2] <= +r.ks[r.ks.length - 1]));
const low = n => (/^(English|French|RSHE|PE|Relationships)/.test(n) ? n : n[0].toLowerCase() + n.slice(1));
const num = (a, b) => a.filter(r => r.b === b).length;
const other = r => { const id = Array.isArray(r.m) ? r.m[0] : r.m; return id ? D._by.get(id) : null; };
const stage = r => (r.ks.includes('-') ? 'Key stages ' + r.ks.slice(2).replace('-', ' and ') : 'Key stage ' + r.ks[2]);
function questions(p) {
  const S = low(D.name);
  if (p === 'sum') return ['Which parts of this would change what we teach, and which would only change how we describe it?', 'What do we want to say in reply to the consultation, and who will write it?'];
  if (p === 'new') return ['Which of these do we already teach, even though today’s programme of study does not ask for it?', 'Where would new content go in the ' + S + ' curriculum, and what would make room for it?', 'What would teachers need, in subject knowledge or resources, before teaching it?'];
  if (p === 'same') return ['Where a statement is reworked, does the new wording ask for something different from pupils?', 'Which of our units already meet the draft as they stand?'];
  return ['Would we go on teaching any of this if it were no longer required, and why?', 'Does anything here matter for what pupils meet at the next stage?'];
}
const qs = p => `<div class="qs"><h3>Questions to ask</h3><ol>${questions(p).map((t, i) => `<li><div contenteditable="true" role="textbox" aria-multiline="true" aria-label="Question ${i + 1}, ${esc(PAGES.find(x => x[0] === p)[1])}. You can edit it." spellcheck="true" data-q="${p}${i}">${esc(typed.has(p + i) ? typed.get(p + i) : t)}</div></li>`).join('')}</ol></div>`;
const head = t => `<p class="who">${esc(D.name)}, ${kn(ks)}</p><h2>${t}</h2>`;
const SRC = () => `DfE draft national curriculum (2028), dataset of ${IDX._day}, and the current programmes of study on gov.uk. Open Government Licence v3.0. Matches by Curriculum Explorer, made by a language model and checked on samples: read each pair before relying on it.`;
const bar = (name, a, side) => { const parts = B.filter(b => num(a, b[0])); return `<div class="sp-r"><b>${name}</b><span>${st(a.length)}</span><div class="sp-t">${parts.map(b => `<i style="flex:${num(a, b[0])};background:${b[2]}"></i>`).join('')}</div></div>`; };
const inPage = {
  sum: () => { const nw = num(d, 'new'), kp = num(d, 'kept') + num(d, 'reworked'), pc = Math.round(100 * nw / d.length);
    return `<div class="cover"><p class="who">Subject pack, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p><h2>${esc(D.name)}, ${kn(ks)}</h2><p>The draft national curriculum beside the one taught today. The draft is out for consultation and may change.</p></div>`
      + (c.length ? `<h3>${pc}% of the draft’s statements have no close match in today’s curriculum</h3>${bar('The draft', d)}${bar('Today', c)}<div class="scr" tabindex="0" role="group" aria-label="Table"><table><tr><th></th><th>The draft</th><th>Today</th></tr>${B.map(b => `<tr><td><i class="sp-k" style="background:${b[2]}"></i>${b[1]}</td><td>${b[0] === 'gone' ? '' : n0(num(d, b[0]))}</td><td>${b[0] === 'new' ? '' : n0(num(c, b[0]))}</td></tr>`).join('')}<tr><td class="me">All statements</td><td class="me">${n0(d.length)}</td><td class="me">${n0(c.length)}</td></tr></table></div>`
        : `<h3>The draft has ${st(d.length)} for ${kn(ks)}</h3><p class="txtp">There is no programme of study on gov.uk for this subject at this key stage in the Explorer’s data, so nothing here is compared with today.</p>`)
      + `<p class="src">${SRC()}</p>` + (c.length ? `<div class="sp-note"><h3>How to read the words</h3><p>Carried over means nearly the same wording. Reworked means the same content in different words. Related only means the same topic but not the same content. A statement with no close match may still be covered in other words, so treat the lists as a place to start.</p><p>The two documents are written differently. The draft often gives several short statements where today’s has one long one, so counts show coverage and never workload.</p></div>` : '') + qs('sum'); },
  new: () => head(c.length ? `${st(num(d, 'new'))} in the draft with no close match today` : `What the draft asks for at ${kn(ks)}`) + plain(d.filter(r => !c.length || r.b === 'new')) + qs('new'),
  same: () => head(`${st(num(d, 'kept') + num(d, 'reworked'))} in the draft carried over or reworked`) + '<div class="sp-h"><b>The draft</b><b>Its closest match today</b></div>' + list(d.filter(r => (r.b === 'kept' || r.b === 'reworked') && other(r)).sort((a, b) => (a.b === b.b ? 0 : a.b === 'reworked' ? -1 : 1)), r => { const o = other(r); return `<div class="sp-p"><p>${words(r, [])}</p><p>${words(o, [])}${o.ks === r.ks ? '' : ` <em>${stage(o)}</em>`}</p></div>`; }, r => (r.b === 'kept' ? 'Carried over' : 'Reworked')) + qs('same'),
  gone: () => head(`${st(num(c, 'gone'))} in today’s curriculum with no close match in the draft`) + plain(c.filter(r => r.b === 'gone')) + qs('gone')
};
/* a point under a longer statement follows it, indented; where that statement is not in the list, its words lead in */
const kin = a => { const ids = new Set(a.map(r => r.id)), kids = {}; a.forEach(r => { if (r.p && ids.has(r.p)) (kids[r.p] = kids[r.p] || []).push(r); }); const o = [], put = r => { o.push(r); (kids[r.id] || []).forEach(put); }; a.forEach(r => { if (!(r.p && ids.has(r.p))) put(r); }); return o; };
const words = (r, a) => { const p = r.p && D._by.get(r.p); return p && !a.some(q => q.id === r.p) ? `<span class="sp-c">${esc(p.t.replace(/[:;,.]$/, ''))}:</span> ${esc(r.t)}` : esc(r.t); };
const plain = a => { const k = kin(a); return list(k, r => (r.p && k.some(q => q.id === r.p) ? `<span class="sp-s">${esc(r.t)}</span>` : words(r, k)), r => (/^\(/.test(r.st || '') ? '' : r.st)); };
const list = (a, f, g) => { let was = null; return `<div class="sp-l" data-n="${a.length}">${a.map(r => { const h = g(r) || ''; const s = h && h !== was ? `<h3 class="sp-g">${esc(h)}</h3>` : ''; was = h; return s + `<div class="sp-i">${f(r)}</div>`; }).join('')}</div><p class="src sp-more"></p>`; };
const has = { sum: () => 1, new: () => num(d, 'new') || !c.length, same: () => c.length && num(d, 'kept') + num(d, 'reworked'), gone: () => num(c, 'gone') };
const pages = () => PAGES.filter(p => has[p[0]]());
const page = () => '/curriculum/?s=' + sj + '&ks=' + ks;
/* each page is cut to one side of A4: it is measured at the size of the paper, whatever the size of the screen */
function fit(sec) {
  const L = $('.sp-l', sec); if (!L) return; const more = $('.sp-more', sec), n = +L.dataset.n, say = k => { more.innerHTML = (k < n ? `The first ${n0(k)} of ${n0(n)}. Every one is on the Curriculum Explorer: mrkdltn.com${esc(page())}` : (n === 1 ? '' : `All ${n0(n)} are shown.`)); };
  const old = sec.getAttribute('style') || ''; sec.style.cssText = 'position:absolute;left:-9999px;width:210mm;max-width:none;min-height:0;height:auto;padding:12mm 16mm 10mm;box-sizing:border-box'; sec.classList.add('sp-paper');
  const H = 296 * 96 / 25.4, items = $$('.sp-i', L); let k = items.length; say(k); const all = [...L.children];
  while (k > 1 && sec.offsetHeight > H) { say(--k); items[k].remove(); }
  while (L.lastElementChild && L.lastElementChild.matches('.sp-g')) L.lastElementChild.remove(); say(k);
  sec.classList.remove('sp-paper'); if (old) sec.setAttribute('style', old); else sec.removeAttribute('style');
}
function address() { const q = new URLSearchParams({ s: sj, ks }); if (out.size) q.set('leave', [...out].join(',')); history.replaceState(null, '', location.pathname + '?' + q); }
function draw() {
  const on = pages().filter(p => !out.has(p[0])); $('#pk-n').textContent = on.length ? `${on.length} A4 page${on.length > 1 ? 's' : ''}` : 'Choose at least one page'; $('#pk-print').disabled = !on.length;
  box.innerHTML = on.map((p, i) => `<section class="pg" data-pg="s-${p[0]}" aria-label="${p[1]}">${inPage[p[0]]()}<p class="ft"><span>${esc(D.name)}, ${kn(ks)}</span><span>mrkdltn.com</span><span>Page ${i + 1} of ${on.length}</span></p></section>`).join('');
  $$('.pg', box).forEach(fit);
  $$('[data-q]', box).forEach(e => { e.oninput = () => typed.set(e.dataset.q, e.textContent); e.onpaste = v => { v.preventDefault(); document.execCommand('insertText', false, (v.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); }; });
}
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
async function load() { D = await get('/curriculum/data/' + sj + '.json'); D._by = new Map(D.d.concat(D.c).map(r => [r.id, r])); if (!D.present.includes(ks)) ks = D.present.includes('KS3') ? 'KS3' : D.present[0]; d = D.d.filter(isIn); c = D.c.filter(isIn); }
function controls() {
  document.title = `${D.name}, ${kn(ks)}: subject pack`;
  ctl.innerHTML = `<p><a href="${page()}">Back to ${esc(D.name)} in the Curriculum Explorer</a></p><fieldset><legend><label for="pk-s">Subject</label></legend><select class="sel" id="pk-s">${IDX.families.map(f => `<option value="${f.key}"${f.key === sj ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></fieldset><fieldset><legend>Key stage</legend><div class="seg">${D.present.map(k => `<button type="button" data-k="${k}" aria-pressed="${k === ks}" aria-label="Key stage ${k[2]}">${k}</button>`).join('')}</div></fieldset><fieldset><legend>Pages</legend><div class="pgs">${pages().map(p => `<label><input type="checkbox" value="${p[0]}" ${out.has(p[0]) ? '' : 'checked'}>${p[1]}</label>`).join('')}</div></fieldset><div class="st"><button type="button" class="btn p" id="pk-print">Print or save as PDF</button><span class="src" id="pk-n" aria-live="polite" style="align-self:center"></span></div>`;
  const again = async f => { typed.clear(); await load(); controls(); address(); draw(); const e = $(f); if (e) e.focus(); };
  $('#pk-s').onchange = e => { sj = e.target.value; again('#pk-s'); }; $$('[data-k]', ctl).forEach(b => b.onclick = () => { ks = b.dataset.k; again(`[data-k=${ks}]`); });
  $$('input', ctl).forEach(i => i.onchange = () => { i.checked ? out.delete(i.value) : out.add(i.value); address(); draw(); }); $('#pk-print').onclick = () => print();
}
async function start() {
  IDX = await get('/curriculum/data/index.json'); IDX._day = new Date(IDX.draft.commit_date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  if (!IDX.families.some(f => f.key === sj)) sj = 'english'; if (!/^KS[1-4]$/.test(ks)) ks = 'KS3';
  await Promise.all([load(), document.fonts.load('600 20px "Hanken Grotesk"').catch(() => {}), document.fonts.load('400 16px "Hanken Grotesk"').catch(() => {})]); controls(); draw();
}
start().catch(e => { console.error(e); box.innerHTML = '<p class="wrap">The curriculum data did not load. Please reload the page.</p>'; });
})();
