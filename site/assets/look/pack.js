/* The meeting pack: a school's report card, results, attendance and pupils on A4 pages, with questions to ask.
   /explorer/pack/?school=<urn>&with=<sim|eng|la|last>&leave=<pages left out>. Figures, headings and charts are look.js's own (Look.kit),
   so a page here never says anything its card on the school page does not. The questions are written here and picked by simple rules
   (which way a gap runs, whether an area is graded Needs attention or lower); they state no cause and give no verdict.
   A question can be edited on the page; what is typed is not kept or sent. */
(() => {
'use strict';
const K = window.Look && Look.kit, box = document.getElementById('pk'), ctl = document.getElementById('pk-ctl'); if (!K || !box) return;
const { $, $$, esc, num, longDate, GN, GC, GT, AR } = K, Q = new URLSearchParams(location.search), u = +(Q.get('school') || 0), out = new Set((Q.get('leave') || '').split(',').filter(Boolean)), typed = new Map();
const PAGES = [['sum', 'Summary'], ['rc', 'Report card'], ['res', 'Results'], ['att', 'Attendance'], ['pup', 'Pupils and similar schools']];
const KIND = { S: 'Secondary', P: 'Primary', X: 'Special' };
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
let S;
const them = l => ({ sim: 'similar schools', eng: S.ph === 'X' ? 'special schools in England' : 'England', la: S.la, last: 'a year earlier' })[l];
/* Questions: open ones, for the meeting to answer */
function questions(p) {
  const l0 = K.lens(), M = S.ms, side = k => { const m = M[k], l = K.lensOf(m, l0), g = K.gap(m, l); return { m, l, g, by: `${g.a.toFixed(1)}\u00a0${g.a === 1 ? m.unit.replace(/s$/, '') : m.unit}` }; };
  if (p === 'rc') { const low = AR.filter(a => S.card.g[a[1]] >= 3).map(a => a[0]);
    return [low.length ? `What is the plan for ${list(low.map(a => a.toLowerCase()))}, and what should we see first if it is working?` : 'What does the report say should improve next, and who is leading that work?', `What has changed since the inspection in ${K.month(S.card.date)}, and how do we know?`, 'Would pupils, parents and staff describe the school in the same way as the report?']; }
  if (p === 'res') { const k = M.a8 ? 'a8' : 'rwm', { m, l, g, by } = side(k), name = k === 'a8' ? 'Attainment 8' : 'The share meeting the expected standard';
    return [g.near ? `${name} is close to ${l === 'last' ? 'the figure ' : ''}${them(l)}. Which subjects or groups of pupils sit well above or below that?` : `${name} is ${by} ${g.up ? 'above' : 'below'} ${l === 'last' ? 'the figure ' : ''}${them(l)}. What do we think lies behind the gap, and what is our evidence?`, 'How did disadvantaged pupils do, and how does that compare with disadvantaged pupils at similar schools?', m.c.last != null ? 'Each year’s figure is a different group of pupils. What do we expect from the next year group, and why?' : 'What do we expect from the next year group, and why?']; }
  if (p === 'att') { const { l, g, by } = side(M.abs ? 'abs' : 'pa');
    return [g.near ? `Absence is close to ${l === 'last' ? 'the figure ' : ''}${them(l)}. Which year groups or groups of pupils miss much more than that?` : g.up ? `Absence is ${by} above ${l === 'last' ? 'the figure ' : ''}${them(l)}. Which year groups and reasons account for most of it?` : `Absence is ${by} below ${l === 'last' ? 'the figure ' : ''}${them(l)}. What is working, and which pupils is it not yet reaching?`, 'How many pupils are a few days either side of missing 10% of sessions, and who is speaking to their families?', 'What do families tell us are the main reasons, and what have we changed as a result?']; }
  if (p === 'pup') return ['How has the mix of pupils changed over the last three years, and have staffing and support changed with it?', S.nn.size ? 'Which of these similar schools could we speak to or visit, and what would we want to learn?' : 'Which schools serving similar pupils could we speak to or visit?'];
  return [];
}
const qs = p => { const q = questions(p); return q.length ? `<div class="qs"><h3>Questions to ask</h3><ol>${q.map((t, i) => `<li><div contenteditable="true" role="textbox" aria-multiline="true" aria-label="Question ${i + 1}, ${esc(PAGES.find(x => x[0] === p)[1])}. You can edit it." spellcheck="true" data-q="${p}${i}">${esc(typed.has(p + i) ? typed.get(p + i) : t)}</div></li>`).join('')}</ol></div>` : ''; };
const card = k => `<section class="ex" data-ex="${k}"><p class="emb-h"></p><h3 class="tt"></h3><div class="body"></div><div class="bar" style="display:block;border:0;padding:0"><p class="src">${k === 'rc' ? `Ofsted, report cards to ${longDate(K.pub())}` : k === 'who' ? 'DfE, school census, January 2026' : S.ms[k].src}</p></div></section>`;
const line = k => { const m = S.ms[k]; return m.time.me.filter(v => v != null).length > 1 ? `<div class="ex" data-line="${k}"><h3 class="tt">${esc(K.timeT(m))}</h3><img class="ln" alt="${esc(m.m)} by year: ${esc(m.time.x.map((x, i) => m.time.me[i] == null ? '' : x + ' ' + m.f(m.time.me[i])).filter(Boolean).join(', '))}"><p class="src">${esc(m.time.src)}. ${esc(m.time.note)}</p></div>` : ''; };
const head = t => `<p class="who">${esc(S.n)}</p><h2>${t}</h2>`;
const inPage = {
  sum: () => { const C = Object.keys(S.lens), ms = Object.values(S.ms);
    return `<div class="cover"><p class="who">Meeting pack, ${longDate(new Date().toLocaleDateString('en-CA'))}</p><h2>${esc(S.n)}</h2><p>${KIND[S.ph] || ''} school, ${esc(S.la)}. URN ${S.u}.</p></div>`
      + (S.card ? `<h3>Report card, inspected ${longDate(S.card.date)}</h3><div class="gd">${AR.map(a => { const g = S.card.g[a[1]]; return g < 0 ? `<div style="background:#ECE9E1">${a[0]}<b>Not graded</b></div>` : `<div style="background:${GC[g]};color:${GT[g]}">${a[0]}<b>${GN[g]}</b></div>`; }).join('')}</div><p class="src">Ofsted. Report cards give a grade for each area and no overall grade.</p>` : '<h3>No report card yet</h3><p class="src">This school has not been inspected under the framework that began in November 2025, or its report is not published yet.</p>')
      + (ms.length ? `<h3>Results and attendance at a glance</h3><div class="scr" tabindex="0" role="group" aria-label="Table"><table><tr><th></th><th>This school</th>${C.map(c => `<th>${esc(S.lens[c][0])}</th>`).join('')}</tr>${ms.map(m => `<tr><td>${m.m}</td><td class="me">${m.f(m.me)}</td>${C.map(c => `<td>${m.c[c] == null ? 'Not available' : m.f(m.c[c])}</td>`).join('')}</tr>`).join('')}</table></div><p class="src">${[...new Set(ms.map(m => m.src))].map(esc).join('. ')}.${S.nn.size ? ` Similar schools are the ${S.nn.size} schools most like this one on intake.` : ''}</p>` : '')
      + `<div class="qs"><h3>What the figures can and cannot say</h3><p class="txtp" style="font-size:15px;margin-top:8px">These are published figures, set beside other schools. They show where a gap is and how large it is, never why it is there. Small differences can be chance, especially in a small school. The questions on the pages that follow are prompts for discussion and make no finding about the school.</p></div>`; },
  rc: () => { const G = K.grades(); return head('Report card') + card('rc') + `<h3>The figures behind the chart</h3><div class="scr" tabindex="0" role="group" aria-label="Table"><table><tr><th>Area</th>${GN.map(n => `<th>${n}</th>`).join('')}</tr>${AR.map(a => `<tr><td>${a[0]}</td>${G.c[a[1]].map((n, i) => `<td${S.card.g[a[1]] === i ? ' class="me"' : ''}>${n || 'None'}</td>`).join('')}</tr>`).join('')}</table></div><p class="src">Number of other schools with each grade: ${esc(S.lens[G.l][1])} that have a report card. This school’s own grade is in bold.</p>` + qs('rc'); },
  res: () => head('Results') + ['a8', 'rwm', 'em5'].filter(k => S.ms[k]).map(card).join('') + line(S.ms.a8 ? 'a8' : 'rwm') + qs('res'),
  att: () => head('Attendance') + ['abs', 'pa'].filter(k => S.ms[k]).map(card).join('') + line(S.ms.abs ? 'abs' : 'pa') + qs('att'),
  pup: () => { const n = S.D.filter(d => S.nn.has(d.u) && d.n).map(d => d.n).sort((a, b) => a < b ? -1 : 1); return head('Pupils and similar schools') + (S.me ? card('who') : '') + (n.length ? `<h3>The ${n.length} similar schools</h3><p class="src" style="margin-top:4px">In alphabetical order. Matched on intake; this year’s results play no part.</p><ul class="nm">${n.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '') + qs('pup'); }
};
const has = { sum: () => 1, rc: () => S.card, res: () => S.ms.a8 || S.ms.rwm, att: () => S.ms.abs || S.ms.pa, pup: () => S.me || S.nn.size };
const pages = () => PAGES.filter(p => has[p[0]]());
function address() { const q = new URLSearchParams({ school: u, with: K.lens() }); if (out.size) q.set('leave', [...out].join(',')); history.replaceState(null, '', location.pathname + '?' + q); }
function draw() {
  const on = pages().filter(p => !out.has(p[0])); $('#pk-n').textContent = on.length ? `${on.length} A4 page${on.length > 1 ? 's' : ''}` : 'Choose at least one page'; $('#pk-print').disabled = $('#pk-ppt').disabled = !on.length;
  box.innerHTML = on.map((p, i) => `<section class="pg" data-pg="${p[0]}" aria-label="${p[1]}">${inPage[p[0]]()}<p class="ft"><span>${esc(S.n)}</span><span>mrkdltn.com</span><span>Page ${i + 1} of ${on.length}</span></p></section>`).join('');
  $$('[data-ex]', box).forEach(e => { K.body(e.dataset.ex); $$('button.r', e).forEach(b => { const d = document.createElement('div'); d.className = 'r'; if (b.getAttribute('aria-pressed') === 'true') d.dataset.on = ''; d.innerHTML = b.innerHTML; b.replaceWith(d); }); $$('[data-on] .t>i', e).forEach(i => { i.style.background = '#2F6F66'; }); }); K.settle(box);
  $$('[data-line]', box).forEach(e => { const c = document.createElement('canvas'), W = Math.min(680, Math.max(300, e.clientWidth)), H = 136, m = S.ms[e.dataset.line], g = c.getContext('2d'); c.width = W * 3; c.height = H * 3; g.scale(3, 3); K.lineChart(g, W, H, { ...K.series(m), f: m.f, u: m.u }); const i = $('img', e); i.width = W; i.height = H; i.src = c.toDataURL('image/png'); });
  $$('[data-q]', box).forEach(e => e.oninput = () => typed.set(e.dataset.q, e.textContent)); $$('[data-q]', box).forEach(e => e.onpaste = v => { v.preventDefault(); document.execCommand('insertText', false, (v.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
}
async function start() {
  await document.fonts.load('600 20px "Hanken Grotesk"').catch(() => {});
  if (!u || !await K.ready(u, Q.get('with') || 'sim')) { ctl.hidden = true; box.innerHTML = `<p class="wrap">${u ? 'This school was not found. ' : ''}Open a school in the <a href="/explorer/">Ofsted Explorer</a>, then press Meeting pack.</p>`; return; }
  S = K.school(); document.title = `${S.n}: meeting pack`; const L = Object.keys(S.lens);
  ctl.innerHTML = `<p><b>${esc(S.n)}</b>, ${esc(S.la)}. <a href="${K.schoolAt(u, '?with=' + K.lens())}">Back to the school’s page</a></p><fieldset><legend>Compared with</legend><div class="seg">${L.map(l => `<button type="button" data-l="${l}">${esc(S.lens[l][0])}</button>`).join('')}</div></fieldset><fieldset><legend>Pages</legend><div class="pgs">${pages().map(p => `<label><input type="checkbox" value="${p[0]}" ${out.has(p[0]) ? '' : 'checked'}>${p[1]}</label>`).join('')}</div></fieldset><div class="st"><button type="button" class="btn p" id="pk-print">Print or save as PDF</button><button type="button" class="btn" id="pk-ppt">Charts as PowerPoint</button><span class="src" id="pk-n" aria-live="polite" style="align-self:center"></span></div>`;
  const B = $$('[data-l]', ctl), mark = () => B.forEach(b => b.setAttribute('aria-pressed', b.dataset.l === K.lens()));
  B.forEach(b => b.onclick = () => { K.lens(b.dataset.l); mark(); address(); draw(); }); $$('input', ctl).forEach(c => c.onchange = () => { c.checked ? out.delete(c.value) : out.add(c.value); address(); draw(); });
  $('#pk-print').onclick = () => print(); $('#pk-ppt').onclick = e => K.busy(e.target, 'Making the slides', () => K.deckFile($$('[data-ex]', box).map(q => K.spec(q.dataset.ex)), K.fileName(S.n + ' meeting pack'))); mark(); draw();
}
start().catch(e => { console.error(e); box.innerHTML = '<p class="wrap">Some of the figures did not load. Please reload the page.</p>'; });
})();
