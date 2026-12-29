/* My child's school (/parents/). Records and dates: scripts/home/parents.py. Every sentence about a school is written here.
   The school and the year group are in the address after the #, so they are never sent; nothing else is kept.
   Rules: no ranking, no verdict on a school, no cause; a gap that could be chance is called that. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], body = $('#pr-body'), inp = $('#pr-q'), list = $('#pr-r');
const esc = s => String(s == null ? '' : s).replace(/12 × 12/g, '12\u00a0×\u00a012').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cache = {}, get = u => cache[u] || (cache[u] = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }).catch(e => { delete cache[u]; throw e; }));
const GN = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement'], GC = ['#0176E0', '#33903C', '#5CD168', '#FF8341', '#CE1E02'];
const AREA = [['Achievement', 'What pupils learn and the results they reach'], ['Curriculum and teaching', 'What is taught, and how'], ['Inclusion', 'How the school meets the needs of all its children'], ['Attendance and behaviour', 'Coming to school, and conduct once there'], ['Personal development and wellbeing', 'Growing up, beyond lessons'], ['Leadership and governance', 'How the school is run'], ['Early years', 'Nursery and Reception'], ['Sixth form', 'Years 12 and 13']];
const yn = g => g === 0 ? 'Reception' : 'Year ' + g, day = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), month = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const n0 = v => Math.round(v), low = s => s.charAt(0).toLowerCase() + s.slice(1), and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
let u = '', g = null, S = null, Y = null, days = 5;

// ---------- pictures ----------
function hundred(v, col, label) {          // 100 small figures, v of them filled
  let s = ''; for (let i = 0; i < 100; i++) { const x = (i % 10) * 10 + 5, y = Math.floor(i / 10) * 10 + 5; s += `<circle cx="${x}" cy="${y}" r="${i < v ? 3.9 : 3.3}" ${i < v ? `fill="${col}"` : 'fill="none" stroke="#B9C1CE" stroke-width="1.1"'}/>`; }
  return `<div><svg viewBox="0 0 100 100" aria-hidden="true">${s}</svg><b>${v}</b><span>${label}</span></div>`;
}
const three = (me, sim, eng, nSim, engName) => `<div class="pr-hund">${hundred(n0(me), '#0B1A2E', 'in every 100 at this school')}${sim == null ? '' : hundred(n0(sim), '#2F6F66', `at the ${nSim} schools with the most similar pupils`)}${hundred(n0(eng), '#7C8AA2', engName)}</div>`;
function beside(me, rows, size) {          // rows: [figure, like, who]; whole numbers as shown, and one line on chance where any gap could be that
  const a = n0(me), way = v => Math.abs(a - n0(v)) <= 2 ? 0 : a > n0(v) ? 1 : -1, W = { 0: 'close to the figure', 1: 'more than', '-1': 'fewer than' }, X = rows.filter(x => x[0] != null), out = [];
  X.forEach(x => { const w = way(x[0]), l = out[out.length - 1], t = `${x[2]} (${n0(x[0])})`; if (l && l.w === w) l.t.push(t); else out.push({ w, t: [t] }); });
  const gaps = X.filter(x => way(x[0])), luck = gaps.filter(x => x[1] === 0);
  return `That is ${out.map(o => `${W[o.w]} ${o.t.join(' and ')}`).join(', and ')}.` + (luck.length ? ` In a ${size} this size, ${gaps.length === 1 ? 'a gap like that' : luck.length === gaps.length ? 'gaps like these' : `the gap from ${luck[0][3]}`} can be down to chance.` : '');
}

// ---------- the answers ----------
const sec = (id, h, inner) => `<section class="pr-q" id="q-${id}"><h2>${h}</h2>${inner}</section>`, sheet = (h, inner, cls) => `<div class="pr-s${cls ? ' ' + cls : ''}">${h ? `<h3>${h}</h3>` : ''}${inner}</div>`;
const src = t => `<p class="pr-src">${t}</p>`, go = (h, t) => `<p class="pr-go"><a href="${h}">${t}</a></p>`, ext = (h, t) => `<a href="${h}" target="_blank" rel="noopener">${esc(t)}</a>`;
const page = () => S.o ? `/explorer/school/${u}/` : `/attendance/school/${u}/`;
function card() {
  const c = S.c, find = ext('https://reports.ofsted.gov.uk/search?q=' + u, 'Read the reports on Ofsted’s website');
  if (!c) return sheet('Ofsted', `<p class="pr-say">${S.v ? `No report card yet. Ofsted last inspected in ${month(S.v)}.` : 'No report card yet.'}</p><p class="pr-more">Ofsted began giving report cards in November 2025 and reaches schools in turn, so having none says nothing about the school. Earlier inspections used a different scale that cannot be compared with the new one.</p><p class="pr-go">${find}</p>` + src(`Ofsted, report cards read daily; earlier inspections as at ${day(Y.m.mi)}.`));
  return sheet('Ofsted', `<p class="pr-say">Ofsted inspected in ${month(c.d)} and graded each area by itself. There is no overall grade.</p><ul class="pr-gr">${c.g.map(([a, v]) => `<li><div><b>${AREA[a][0]}</b><small>${AREA[a][1]}</small></div><div class="pr-5" aria-hidden="true">${[4, 3, 2, 1, 0].map(k => `<i${k === v ? ` class="on" style="background:${GC[k]}"` : ''}></i>`).join('')}</div><b>${GN[v]}</b></li>`).join('')}</ul>`
    + (c.s ? `<p class="pr-more">Safeguarding, which is keeping children safe: <b>${esc(c.s.toLowerCase())}</b>.</p>` : '')
    + `<details><summary>What the grades mean</summary><dl><dt>Expected standard</dt><dd>The school is doing everything it should be doing. Ofsted calls this a high standard.</dd><dt>Strong standard</dt><dd>Excellent, consistent work.</dd><dt>Exceptional</dt><dd>Among the very best nationally.</dd><dt>Needs attention</dt><dd>There is work to do to reach the expected standard. Ofsted says it is not a fail.</dd><dt>Urgent improvement</dt><dd>The lowest grade: problems that have to be put right quickly.</dd></dl><p>These grades cannot be compared with older ones such as Good or Outstanding. ${ext('https://www.gov.uk/guidance/understanding-ofsted-report-cards-and-grades', 'Ofsted’s guide for parents')}</p></details><p class="pr-go">${find}</p>` + src(`Ofsted report card, inspected ${day(c.d)}.`));
}
function results() {
  const r = S.r; if (!r) return sheet('Results', `<p class="pr-say">${S.p === 'Special' ? 'Special schools are not set beside others here.' : 'There are no published results to show for this school.'}</p><p class="pr-more">${S.p === 'Special' ? 'Their pupils follow very different courses, so one figure would mislead. Ask the school how it measures progress.' : S.y[1] < 6 ? 'National results are published for the end of Year 6 and Year 11, and this school’s pupils leave before then.' : 'That can be because the school is new or small, or because its figures were not published.'}</p>`);
  const ks2 = r[0] === 'rwm', say = ks2 ? `${n0(r[1])} in every 100 pupils reached the expected standard in reading, writing and maths at the end of Year 6.` : `${n0(r[1])} in every 100 pupils got a grade 5 or higher in both English and maths GCSE.`;
  const cmp = beside(r[1], [[r[2], r[5], 'at schools with similar pupils', 'similar schools'], [r[3], r[6], ks2 ? 'across England' : 'in England’s secondary schools together', 'England']], 'year group');
  return sheet('Results', `<p class="pr-say">${say}</p><p class="pr-more">${cmp}${r[4] != null ? ` A year earlier it was ${n0(r[4])}.` : ''}</p>${three(r[1], r[2], r[3], 50, ks2 ? 'across England' : 'in England’s secondary schools')}`
    + `<details><summary>What this can and cannot tell you</summary><p>${ks2 ? 'The expected standard is what the government thinks a pupil should know and be able to do by the end of primary school.' : 'GCSEs are graded 9 to 1. A grade 4 is a standard pass and a grade 5 a strong pass.'} Schools with similar pupils are a fairer comparison than England, because pupils start from different places.</p><p>Each year’s figure is a different group of children, and small year groups move up and down a lot. It cannot say how your child will do.</p></details>`
    + go(page(), 'See its full results') + src(ks2 ? 'DfE, Key stage 2 performance, 2025/26 (revised).' : 'DfE, Key stage 4 performance, 2025/26 (provisional).'));
}
function coming() {
  const a = S.a; if (!a) return '';
  const cmp = beside(a[0], [[S.p === 'Special' ? null : a[1], a[5] || 0, 'at schools with similar pupils', 'similar schools'], [a[2], a[6] || 0, `in England’s ${S.p.toLowerCase()} schools together`, 'England']], 'school');
  return sheet('Attendance', `<p class="pr-say">${n0(a[0])} in every 100 pupils missed a tenth or more of school.</p><p class="pr-more">${cmp}</p>${three(a[0], S.p === 'Special' ? null : a[1], a[2], a[4], `in England’s ${S.p.toLowerCase()} schools`)}` + go(S.o ? `/explorer/school/${u}/#ch-att` : page(), 'See its attendance over time') + src(`DfE, Pupil absence in schools, autumn and spring terms 2025/26, published ${day(Y.m.a.published)}.`));
}
function learn() {
  const y = Y.y[g];
  if (!g) return sheet('', `<p class="pr-say">In Reception your child will mostly be taught through games and play.</p><div class="pr-3"><div><h3>The three to begin with</h3><ul><li>Communication and language</li><li>Personal, social and emotional development</li><li>Physical development</li></ul></div><div><h3>And four more</h3><ul><li>Literacy</li><li>Mathematics</li><li>Understanding the world</li><li>Expressive arts and design</li></ul></div></div><p class="pr-more">These are the seven areas of learning in the early years foundation stage. The national curriculum starts in Year 1.</p>` + src(ext('https://www.gov.uk/early-years-foundation-stage', 'GOV.UK, Early years foundation stage') + '.'));
  const N = { english: 'English', mathematics: 'Maths', science: 'Science' }, ex = g < 7, rest = y.subj.filter(s => !N[s[0]]), q = k => `/curriculum/?s=${k}&ks=${y.ks}${ex && N[k] ? '&y=Y' + g : ''}`;
  return sheet('', `<p class="pr-say">${ex ? `Here is some of what a Year ${g} class is taught.` : g < 10 ? 'Here is some of what pupils are taught between Year 7 and Year 9.' : 'By now most lessons follow GCSE courses. These are some of the things every pupil is taught.'}</p><div class="pr-3">${Object.keys(N).map(k => `<div><h3>${N[k]}</h3><ul>${y.teach[k].map(t => `<li>${esc(t.charAt(0).toUpperCase() + t.slice(1))}</li>`).join('')}</ul><p class="pr-go"><a href="${q(k)}">All of ${k === 'english' ? 'English' : low(N[k])} for ${ex ? 'Year ' + g : y.span}</a></p></div>`).join('')}</div><p class="pr-more">The national curriculum for ${y.span} also covers ${and(rest.map(s => `<a href="${q(s[0])}">${esc(low(s[1]))}</a>`))}. Schools must also teach religious education, and relationships and health education.${g >= 10 ? ' The rest is the GCSE and other courses your child has chosen.' : ''}</p>`
    + `<details><summary>Does every school follow this?</summary><p>Schools maintained by the local council must. Academies do not have to yet, though they must teach a broad and balanced curriculum that includes English, maths and science. The government plans to bring them in when <a href="/policy/#new-curriculum">the new curriculum</a> starts. Schools also choose the order, so ask for the plan for the year.</p></details>`
    + src('In the national curriculum’s own words, three examples for each subject. ' + ext(Y.today, 'DfE, National curriculum in England') + '. Who must follow it, and what else is taught: ' + ext('https://www.gov.uk/national-curriculum', 'GOV.UK, The national curriculum') + '.'));
}
function change() {
  const y = Y.y[g], out = [], hi = S ? S.y[1] : null;
  if (y.now) out.push(sheet('This school year', `<p class="pr-say">${esc(y.now[1])}</p><p class="pr-more"><b>${esc(y.now[0])}.</b> ${esc(y.now[2])}</p>` + (y.now[3] ? src(ext(y.now[3], y.now[4]) + '.') : '')));
  else out.push(sheet('This school year', `<p class="pr-say">There are no national tests or exams in Year ${g}.</p><p class="pr-more">The school will have its own ways of checking how your child is getting on.</p>`));
  const by = []; y.next.forEach(n => { const l = by[by.length - 1]; if (l && l.k === n[1]) l.t.push(n); else by.push({ k: n[1], y: n[0], t: [n] }); });
  if (by.length) { const word = { settled: 'Settled', planned: 'Planned', proposed: 'Proposed' };
    out.push(sheet('In the years ahead', `<p class="pr-say">${by[0].t.some(t => t[4] === 'new-curriculum' && t[2] === 'proposed') ? 'The new curriculum begins after your child has started GCSE courses.' : by[0].k <= 11 ? `The first big change reaches your child in ${yn(by[0].k)}.` : 'The next big change comes after Year 11.'}</p><ol class="pr-tl">${by.map(b => `<li><div class="y"><b>${b.k > 11 ? 'After Year 11' : yn(b.k)}</b><span>${b.y}</span></div><i class="${b.t.some(t => t[2] === 'planned') ? 'planned' : b.t[0][2]}" aria-hidden="true"></i><div class="t">${b.t.map(t => `<p>${esc(t[3])} <small><a href="/policy/#${t[4]}">${word[t[2]]}</a></small></p>`).join('')}${hi != null && b.k > hi && b.k <= 11 ? '<p><small>By then your child will have moved on from this school.</small></p>' : ''}</div></li>`).join('')}</ol><p class="pr-key"><span><i class="planned"></i>Planned: the government says it will happen</span><span><i></i>Proposed: being consulted on</span></p>` + go('/policy/', 'See every change, with its source') + src(`Worked out for a child in ${yn(g)} in 2026/27 who moves up a year each September. Dates checked ${day(Y.checked)}.`))); }
  const notes = a => `<ul class="pr-nt">${a.map(x => `<li><span>${esc(x[0])}</span><div><b>${esc(x[1])}</b><p>${esc(x[2])}</p>${ext(x[3], 'Source')}</div></li>`).join('')}</ul>`;
  out.push(sheet('For every family', notes(Y.gen) + `<details><summary>If your child has special educational needs</summary>${notes(Y.send)}</details>`));
  return out.join('');
}
function daysPic(n) { const wide = matchMedia('(min-width:761px)').matches, per = wide ? 38 : 19, c = 10; let s = ''; for (let i = 0; i < 190; i++) { const w = Math.floor(i / 5), x = (w % per) * c, y = (i % 5) * c + Math.floor(w / per) * (5 * c + 8); s += `<rect x="${x + 1}" y="${y + 1}" width="8" height="8" ${i < n ? 'fill="#0B1A2E"' : 'fill="#E4E8EE"'}/>`; } return `<svg class="pr-days" viewBox="0 0 ${per * c} ${wide ? 50 : 108}" aria-hidden="true">${s}</svg>`; }
function daySay(n) { if (!n) return ['A full year is 190 days.', 'Each square is a day and each column a week.']; const p = (Math.round(n / 190 * 1000) / 10).toFixed(1), left = g == null ? 12 : 12 - g;
  return [`${n} day${n === 1 ? '' : 's'} off is ${p}% of the school year.`, (n >= 19 ? `At 19 days a child has missed a tenth of the year, which the DfE counts as persistent absence. ` : `Another ${19 - n} would make a tenth of the year, the point the DfE counts as persistent absence. `) + (left > 1 ? `The same every year ${g == null ? 'from Reception' : 'from now'} to the end of Year 11 adds up to ${n * left} days, or ${n * left % 5 ? 'about ' : ''}${Math.round(n * left / 5)} school week${Math.round(n * left / 5) === 1 ? '' : 's'}.` : '')]; }
function off() { const [a, b] = daySay(days); return sheet('', `<p class="pr-say" id="d-a" aria-live="polite">${a}</p><p class="pr-more" id="d-b" style="min-height:3.1em">${b}</p><div id="d-p">${daysPic(days)}</div><div class="pr-rng"><button type="button" data-d="-1" aria-label="One day fewer">−</button><input type="range" min="0" max="40" value="${days}" id="d-r" aria-label="Days off in a school year"><button type="button" data-d="1" aria-label="One day more">+</button></div><p class="pr-more">Children do get ill, and one who is too ill for school should stay at home. This is only the arithmetic. If coming in is hard for your child, tell the school early.</p>` + go('https://www.gov.uk/school-attendance-absence', 'The rules on time off, on GOV.UK') + src('A school year is 380 half-day sessions, or 190 days (' + ext('https://www.legislation.gov.uk/uksi/1999/3181/regulation/3/made', 'Education (School Day and School Year) (England) Regulations 1999') + '). Academies can set their own.'), 'pr-day'); }
function questions() {
  const q = [], y = g == null ? null : Y.y[g];
  if (y) q.push(...y.ask);
  if (S) {
    const lowG = S.c ? S.c.g.filter(x => x[1] >= 3).map(x => low(AREA[x[0]][0])) : [];
    q.push(lowG.length ? `Ofsted asked for improvement in ${and(lowG)}. What has changed since ${month(S.c.d)}?` : S.c ? 'What did Ofsted say the school should work on next, and how is it going?' : 'What is the school working hardest to improve this year?');
    if (S.a && S.a[5] === 1 && S.p !== 'Special' && n0(S.a[0]) - n0(S.a[1]) > 2) q.push('More pupils miss a lot of school here than at similar schools. What is the school doing, and how can families help?');
  }
  q.push('If my child finds it hard to come to school, who should I speak to first?');
  if (y && S) { const c = y.next.find(n => n[4] === 'new-curriculum'); if (c && c[1] <= S.y[1] && c[2] === 'planned') q.push('How is the school getting ready for the new curriculum, and what will be different for my child?'); }
  if (!y) q.push('How will I know early if my child is falling behind, and what happens then?');
  return q;
}
function ask() { return sheet('', `<ol class="pr-ask">${questions().map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="pr-go"><button type="button" class="pr-btn" id="pr-copy">Copy these questions</button></p><p class="pr-src">Suggestions only, for a parents’ evening or an open day. The class teacher or tutor is usually the best person to start with.</p>`); }

// ---------- the page ----------
const FIVE = [['How is the school doing?', 'Its Ofsted grades, results and attendance, beside schools with similar pupils'], ['What will my child learn this year?', 'Examples from the national curriculum for their year'], ['What is changing while they are at school?', 'Tests this year, and what is planned for the years ahead'], ['What does a day off add up to?', 'Days missed, as a share of the school year'], ['What could I ask the school?', 'A short list to take with you']];
function years() { const r = S ? S.y : [0, 11]; $('#pr-years').classList.toggle('seven', r[1] - r[0] === 6); $('#pr-years>div').innerHTML = Array.from({ length: r[1] - r[0] + 1 }, (_, i) => r[0] + i).map(k => `<button type="button" data-y="${k}" aria-pressed="${k === g}" aria-label="${yn(k)}">${k ? k : 'R'}</button>`).join(''); }
function draw() {
  years(); if (document.activeElement !== inp) inp.value = S ? S.n : ''; $('#pr-lede').hidden = !!S && g != null;
  document.title = (S ? S.n + ' · ' : '') + 'My child’s school · mrkdltn.com';
  if (!S && g == null) { body.innerHTML = `<section class="pr-q"><ol class="pr-five">${FIVE.map(f => `<li>${f[0]}<small>${f[1]}</small></li>`).join('')}</ol></section>`; return; }
  const kind = S && `${S.p === 'Primary' ? (S.y[1] === 2 ? 'Infant' : S.y[0] === 3 ? 'Junior' : 'Primary') : S.p} school`, where = S && [S.t, S.l].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  body.innerHTML = `<div class="pr-who"><div><h2>${S ? esc(S.n) : 'A child in ' + yn(g)}</h2><p>${S ? `${kind}, ${esc(where)}${g != null ? `. For a child in ${yn(g)}` : ''}.` : 'Choose a school as well to see how it is doing.'}</p></div><div id="pr-acts"></div></div><nav class="pr-jump" aria-label="On this page">${[S && ['school', 'How it is doing'], g != null && ['learn', 'Learning this year'], g != null && ['change', 'What is changing'], ['days', 'Days off'], ['ask', 'What to ask']].filter(Boolean).map(x => `<button type="button" data-to="${x[0]}">${x[1]}</button>`).join('')}</nav>`
    + (S ? sec('school', FIVE[0][0], card() + results() + coming()) : '')
    + (g != null ? sec('learn', g ? `What will my child learn in ${yn(g)}?` : FIVE[1][0], learn()) + sec('change', FIVE[2][0], change()) : `<p class="pr-wait">Choose a year group at the top to see what your child will learn and what is changing for them.</p>`)
    + sec('days', FIVE[3][0], off()) + sec('ask', FIVE[4][0], ask());
  if (window.MDactions) { const r = MDactions.row($('#pr-acts'), { share: { url: () => location.href, title: 'My child’s school' }, print: {}, slide: false, own: [] }); if (r && r.row && !r.row.parentNode) $('#pr-acts').append(r.row); }
  const set = n => { days = Math.max(0, Math.min(40, n)); const [a, b] = daySay(days); $('#d-a').textContent = a; $('#d-b').textContent = b; $('#d-p').innerHTML = daysPic(days); $('#d-r').value = days; };
  $$('[data-to]', body).forEach(b => b.onclick = () => { const t = $('#q-' + b.dataset.to), h = $('h2', t); h.tabIndex = -1; h.focus({ preventScroll: true }); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
  $('#d-r').oninput = e => set(+e.target.value); $$('[data-d]', body).forEach(b => b.onclick = () => set(days + +b.dataset.d));
  $('#pr-copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText((S ? S.n + '\n\n' : '') + questions().map((t, i) => `${i + 1}. ${t}`).join('\n')); b.textContent = 'Copied'; } catch { b.textContent = 'Select and copy them above'; } setTimeout(() => { b.textContent = 'Copy these questions'; }, 2500); };
}
const stamp = () => { const h = [u && 's=' + u, g != null && 'y=' + g].filter(Boolean).join('&'); history.pushState(null, '', location.pathname + location.search + (h ? '#' + h : '')); };
async function load() {
  const p = new URLSearchParams(location.hash.slice(1)), nu = /^\d{5,6}$/.test(p.get('s') || '') ? p.get('s') : '', ng = /^\d{1,2}$/.test(p.get('y') || '') && +p.get('y') <= 11 ? +p.get('y') : null;
  try { Y = await get('/assets/home/parents/years.json'); const s = nu ? (await get(`/assets/home/parents/${+nu % 128}.json`))[nu] : null; if (location.hash.slice(1) !== p.toString() && location.hash.length > 1 && new URLSearchParams(location.hash.slice(1)).get('s') !== p.get('s')) return;
    u = s ? nu : ''; S = s || null; g = ng != null && S && (ng < S.y[0] || ng > S.y[1]) ? null : ng; draw(); if (nu && !s) body.insertAdjacentHTML('afterbegin', '<p class="pr-wait">That school was not found. It may be new, closed or independent.</p>');
  } catch (e) { console.error(e); body.innerHTML = '<p class="pr-wait">The figures did not load. Please check your connection and reload the page.</p>'; }
}
$('#pr-years').addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; g = +b.dataset.y; stamp(); draw(); const n = $(`[data-y="${g}"]`); if (n) n.focus({ preventScroll: true }); });
addEventListener('popstate', load); addEventListener('hashchange', load);

// ---------- choosing a school ----------
let ix = null, sel = -1, res = [];
const plain = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const index = async () => ix || (ix = (d => d.urn.map((x, i) => ({ u: String(x), n: d.name[i], t: d.town[i], pc: d.pc[i] || '', k: ' ' + plain(d.name[i]), a: ' ' + plain(d.name[i] + ' ' + d.town[i] + ' ' + d.pc[i]) + ' ' + (d.pc[i] || '').replace(/ /g, '').toLowerCase() })))((await get('/attendance/data/schools.json')).data));
function find(q) {
  const w = plain(q).split(' ').filter(Boolean), pc = q.toUpperCase().replace(/\s+/g, '').match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d)[A-Z]{2}$/); if (!w.length) return [];
  const hit = ix.filter(r => w.every(x => r.a.includes(' ' + x))).map(r => [r.k.startsWith(' ' + w.join(' ')) ? 2 : w.every(x => r.k.includes(' ' + x)) ? 1 : 0, r]).sort((a, b) => b[0] - a[0] || (a[1].n < b[1].n ? -1 : 1)).map(x => x[1]);
  if (hit.length || !pc) return hit.slice(0, 8);
  const near = p => ix.filter(r => r.pc.startsWith(p)).sort((a, b) => a.n < b.n ? -1 : 1).slice(0, 12), s = near(pc[1] + ' ' + pc[2]); return s.length ? s : near(pc[1] + ' ');
}
const shut = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); sel = -1; };
async function look() {
  const q = inp.value; if (q.trim().length < 2) { shut(); return; }
  try { await index(); } catch { list.innerHTML = '<p>The list of schools did not load. Try again.</p>'; list.hidden = false; return; }
  if (q !== inp.value) return; res = find(q); sel = -1;
  list.innerHTML = res.length ? res.map((r, i) => `<button type="button" role="option" id="pr-o${i}" aria-selected="false" tabindex="-1" data-i="${i}">${esc(r.n)}<small>${esc([r.t, r.pc].filter(Boolean).join(', '))}</small></button>`).join('') : '<p>No state school found. Try part of the name, the town or a postcode.</p>'; list.hidden = false; inp.setAttribute('aria-expanded', 'true');
}
async function pick(id) { shut(); inp.blur(); let s = null; try { s = (await get(`/assets/home/parents/${+id % 128}.json`))[id]; } catch { /* load() says so */ } if (s && g != null && (g < s.y[0] || g > s.y[1])) g = null; u = id; stamp(); load(); }
inp.addEventListener('focus', () => { inp.select(); index().catch(() => {}); }); inp.addEventListener('input', look);
inp.addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); return; } if (list.hidden || !res.length) return; if (e.key === 'Enter') { e.preventDefault(); pick(res[Math.max(0, sel)].u); } else if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % res.length; $$('button', list).forEach((b, i) => { b.setAttribute('aria-selected', i === sel); if (i === sel) { b.scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', b.id); } }); } });
list.addEventListener('mousedown', e => e.preventDefault()); list.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pick(res[+b.dataset.i].u); });
inp.addEventListener('blur', () => setTimeout(() => { shut(); if (S) inp.value = S.n; }, 150));
$('#pr-eg').onclick = async () => { const k = Math.floor(Math.random() * 128), d = await get(`/assets/home/parents/${k}.json`), a = Object.keys(d).filter(x => d[x].c && d[x].r && d[x].a && d[x].o && d[x].p !== 'Special'); if (!a.length) return; const id = a[Math.floor(Math.random() * a.length)], y = d[id].y; u = id; g = y[0] + Math.floor(Math.random() * (y[1] - y[0] + 1)); stamp(); load(); };
load();
})();
