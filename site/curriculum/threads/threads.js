/* Curriculum Explorer · Threads: themes that run through many subjects, in the draft and in today's curriculum.
   Data: /curriculum/data/threads.json from scripts/curriculum_threads.py. Address: ?t=<thread>.
   A statement belongs to a thread when it uses one of the thread's published words. */
(function () {
  'use strict';
  const {$, esc, n0, pct, words, cap, lc, el, svg, text, width, COL, mix, readable, tipped, drill, sectionsNav, tools, getJSON} = window.CC;
  const CLOSES = '7 February 2027', CONSULT = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/';
  const SECS = [['overview', 'All threads'], ['grid', 'Subject by subject'], ['words', 'How a statement joins'], ['method', 'Method']];
  const KS = ['KS1', 'KS2', 'KS3', 'KS4'];
  const P = new URLSearchParams(location.search);
  const st = {t: P.get('t') || 'oracy'};
  let T = null, fam = {}, jump = null, X = null;
  const {cnt} = window.CCbars;
  function bars() {
    X = window.CCbars.make({file: () => 'curriculum ' + st.t, title: () => 'Threads · ' + thread().name, redraw: draw, links: [{text: 'How this page works', href: '#method', go: (e) => { e.preventDefault(); jump('method'); }}],
      say: 'Contains public sector information licensed under the Open Government Licence v3.0. A statement joins a thread by using one of its words: a reading of the texts, not a judgement.',
      source: () => 'Draft national curriculum in England (2028), DfE, release 0.1.0 (30 November 2026); National curriculum in England: programmes of study (gov.uk, updated 2013 to 2021).'});
    X.add('cc-all', 'threads');
    X.list('cc-grid', 'by-subject', {data: () => { const th = thread(); return {cols: [{t: 'Subject'}].concat(KS.flatMap((k) => [cnt(k + ', today'), cnt(k + ', the draft')])), rows: T.families.filter((f) => KS.some((k) => th.grid[f.key + '|' + k])).map((f) => ({cells: [f.name].concat(KS.flatMap((k) => { const g = th.grid[f.key + '|' + k]; return g ? [g[3] ? g[2] : null, g[0]] : [null, null]; }))}))}; }});
    X.list('cc-wlist', 'words', {data: () => ({cols: [{t: 'Word or phrase'}, cnt('Statements today'), cnt('Statements in the draft')], rows: (st._words || []).map(([w, v]) => ({cells: [w, v.c, v.d]}))})});
  }

  const thread = () => T.threads.find((x) => x.key === st.t) || T.threads[0];
  const stage = (r) => r.y && r.y.length ? (r.y.length > 1 ? 'Years ' + (r.y.length > 2 ? r.y[0].slice(1) + ' to ' + r.y[r.y.length - 1].slice(1) : r.y.map((y) => y.slice(1)).join(' and ')) : 'Year ' + r.y[0].slice(1)) : (r.ks.includes('-') ? 'Key stages ' + r.ks.slice(2).replace('-', ' and ') : 'Key stage ' + r.ks.slice(2));
  const ksOf = (r) => { if (r.y && r.y.length) return [...new Set(r.y.map((y) => { const n = +y.slice(1); return n <= 2 ? 'KS1' : n <= 6 ? 'KS2' : n <= 9 ? 'KS3' : 'KS4'; }))]; const m = /^KS(\d)(?:-(\d))?$/.exec(r.ks); const o = []; if (m) for (let k = +m[1]; k <= +(m[2] || m[1]); k++) o.push('KS' + k); return o; };
  function mark(t, w) {
    if (!w) return esc(t);
    const i = t.toLowerCase().indexOf(w.toLowerCase());
    return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + w.length)) + '</mark>' + esc(t.slice(i + w.length));
  }
  const row = (r) => `<span class="cc-badge"><i class="cc-sw ${r.v === 'd' ? 'dr' : 'cur'}"></i>${r.v === 'd' ? 'The draft' : 'Today'} · ${esc(fam[r.f])}</span><span class="cc-dl-t">${mark(r.t, r.why[st.t])}</span><span class="cc-meta">${esc(stage(r))}${r.st && r.st !== '(general)' ? ' · ' + esc(r.st) : ''} · joins by “${esc(r.why[st.t])}”</span>`;
  const open = (h, title, rows) => drill(h, title, rows, row);
  const rowsOf = (pred) => T.rows.filter((r) => r.th.includes(st.t) && pred(r)).sort((a, b) => (a.v === b.v ? 0 : a.v === 'c' ? -1 : 1));

  function draw() {
    document.documentElement.classList.add('cc-ready');
    const th = thread();
    $('cc-h1').textContent = th.name; $('cc-sub').textContent = th.sd > th.sc ? `${th.name} appears in ${words(th.sd)} subjects in the draft, against ${words(th.sc)} today.` : `${th.name}: ${n0(th.td)} statements in the draft, ${n0(th.tc)} today.`;
    document.title = `${th.name} · Threads · Curriculum Explorer · mrkdltn.com`;
    document.querySelectorAll('#cc-threads button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === st.t));
    const ts = document.querySelector('.cc-tsel'); if (ts) ts.value = st.t;
    history.replaceState(null, '', location.pathname + '?t=' + st.t);
    overview(); grid(); wordsUsed(); method();
    tools(() => `Curriculum Explorer  ·  Threads  ·  ${th.name}`, ['Sources: Draft national curriculum in England (2028), DfE; National curriculum in England: programmes of study (gov.uk). OGL v3.0.', `The draft is out for consultation until ${CLOSES}. A statement joins a thread by using one of its words: a reading of the texts, not a judgement.`], (sec) => `curriculum-threads-${st.t}-${sec.dataset.tab}`);
  }

  function overview() {
    const host = $('cc-all'), W = width(host), list = T.threads.slice().sort((a, b) => b.td - a.td);
    const narrow = W < 560, L = narrow ? 8 : Math.min(260, W * 0.42), R = narrow ? 16 : 40, rh = narrow ? 52 : 34, H = rh * list.length + 30, max = Math.max(...list.map((t) => Math.max(t.td, t.tc)));
    const s = svg(host, W, H), x = (v) => L + (W - L - R) * v / max;
    [0, Math.round(max / 2), max].forEach((v) => { el('line', {x1: x(v), x2: x(v), y1: 0, y2: H - 22, stroke: '#EEF1F5'}, s); text(s, x(v), H - 6, n0(v), {'text-anchor': 'middle'}); });
    X.put('cc-all', () => ({cols: [{t: 'Thread'}, cnt('Statements today'), cnt('Statements in the draft'), cnt('Subjects today'), cnt('Subjects in the draft')], rows: list.map((t) => ({me: t.key === st.t, cells: [t.name, t.tc, t.td, t.sc, t.sd]})), note: 'A statement can belong to several threads.'}));
    list.forEach((t, i) => {
      const y = (narrow ? 34 : 16) + i * rh;
      const nm = narrow ? text(s, 0, y - 14, t.name, {class: 'ink', 'font-weight': t.key === st.t ? 700 : 400}) : text(s, L - 12, y + 4, t.name, {'text-anchor': 'end', class: 'ink', 'font-weight': t.key === st.t ? 700 : 400});
      tipped(nm, `<b>${esc(t.name)}</b><br>${esc(t.desc)}`, () => { st.t = t.key; drill(null); draw(); });
      el('line', {x1: x(t.tc), x2: x(t.td), y1: y, y2: y, stroke: '#B9C1CE', 'stroke-width': 2}, s);
      tipped(el('circle', {cx: x(t.tc), cy: y, r: 6, fill: COL.cur}, s), `<b>${esc(t.name)}, today</b><br>${n0(t.tc)} statements in ${words(t.sc)} subjects`, () => { st.t = t.key; draw(); open('cc-all', `${t.name}: today`, rowsOf((r) => r.v === 'c')); });
      tipped(el('rect', {x: x(t.td) - 6, y: y - 6, width: 12, height: 12, fill: COL.dr, transform: `rotate(45 ${x(t.td)} ${y})`}, s), `<b>${esc(t.name)}, the draft</b><br>${n0(t.td)} statements in ${words(t.sd)} subjects`, () => { st.t = t.key; draw(); open('cc-all', `${t.name}: the draft`, rowsOf((r) => r.v === 'd')); });
    });
    const grew = list.map((t) => [t, t.td / Math.max(1, t.tc)]).sort((a, b) => b[1] - a[1])[0][0];
    const all = list.every((t) => t.td > t.tc);
    $('cc-all-h').textContent = `${all ? 'Every thread is larger in the draft' : `${cap(words(list.filter((t) => t.td > t.tc).length))} of ${words(list.length)} threads are larger in the draft`}; ${lc(grew.name)} grows most, from ${n0(grew.tc)} statements to ${n0(grew.td)}`;
  }

  function grid() {
    const th = thread(), host = $('cc-grid'), rows = T.families.filter((f) => KS.some((k) => th.grid[f.key + '|' + k]));
    const share = (a, b) => b ? a / b : 0;
    const cell = (f, k) => {
      const g = th.grid[f.key + '|' + k]; if (!g) return '<td><span class="cell na">–</span></td>';
      const [nd, td, nc, tc] = g, sh = share(nd, td), col = readable(mix('#F6F3EC', '#0B1A2E', Math.min(1, sh * 2.2)));
      return `<td><button type="button" class="cc-tcell" data-f="${f.key}" data-k="${k}" style="background:${col.bg};color:${col.fg}" aria-label="${tc ? n0(nc) : '–'} → ${n0(nd)}: ${esc(f.name)}, ${k}, ${nc} statements today, ${nd} in the draft"><span class="a">${tc ? n0(nc) : '–'}</span><span class="ar" aria-hidden="true">→</span><span class="b">${n0(nd)}</span></button></td>`;
    };
    host.innerHTML = `<table class="cc-heat cc-tgrid"><thead><tr><th>Subject</th>${KS.map((k) => `<th>${k}</th>`).join('')}</tr></thead><tbody>${rows.map((f) => `<tr><td>${esc(f.name)}</td>${KS.map((k) => cell(f, k)).join('')}</tr>`).join('')}</tbody></table>`;
    X.put('cc-grid');
    host.querySelectorAll('.cc-tcell').forEach((b) => b.addEventListener('click', () => {
      const f = b.dataset.f, k = b.dataset.k;
      open('cc-grid', `${fam[f]}, ${k}`, rowsOf((r) => r.f === f && ksOf(r).includes(k)));
    }));
    const newSubj = T.families.filter((f) => KS.some((k) => (th.grid[f.key + '|' + k] || [0])[0]) && !KS.some((k) => (th.grid[f.key + '|' + k] || [0, 0, 0])[2])).map((f) => f.name);
    const nm = (n) => n === 'English' ? n : n.startsWith('Relationships') ? 'RSHE' : n.toLowerCase();
    const listed = (a) => a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
    $('cc-grid-h').textContent = !newSubj.length ? `${th.name} grows within the subjects that already had it`
      : newSubj.length === 1 ? `${cap(nm(newSubj[0]))} takes up ${lc(th.name)} for the first time in the draft`
      : `${cap(words(newSubj.length))} subjects take up ${lc(th.name)} for the first time in the draft: ${listed(newSubj.map(nm))}`;
    $('cc-grid-desc').textContent = th.desc;
  }

  function wordsUsed() {
    const th = thread(), c = new Map();
    T.rows.forEach((r) => { if (!r.th.includes(st.t)) return; const w = r.why[st.t]; if (!c.has(w)) c.set(w, {d: 0, c: 0}); c.get(w)[r.v]++; });
    const list = [...c.entries()].sort((a, b) => (b[1].d + b[1].c) - (a[1].d + a[1].c));
    st._words = list; X.put('cc-wlist');
    $('cc-words-h').textContent = list.length ? `“${list[0][0]}” brings in the most statements: ${n0(list[0][1].d)} in the draft, ${n0(list[0][1].c)} today` : 'No statements';
    $('cc-wlist').innerHTML = `<p class="ax-sub">The words that make a statement part of this thread (an asterisk takes any ending): <b>${th.words.map(esc).join(', ')}</b>. Each statement is counted once, under the first word found.</p><ul class="cc-wl">${list.map(([w, v]) => `<li><button type="button" class="w cc-wbtn" data-w="${esc(w)}">${esc(w)}</button><span>${n0(v.c)} today → ${n0(v.d)} in the draft</span><span class="c"></span></li>`).join('')}</ul>`;
    $('cc-wlist').querySelectorAll('.cc-wbtn').forEach((b) => b.addEventListener('click', () => open('cc-wlist', `Statements joined by “${b.dataset.w}”`, rowsOf((r) => r.why[st.t] === b.dataset.w))));
  }

  function method() {
    if ($('cc-method').dataset.done) return; $('cc-method').dataset.done = 1;
    $('cc-method').innerHTML = `<p>A thread is a theme that can run through many subjects. A statutory statement of either curriculum belongs to a thread when it uses one of the thread’s words or phrases (whole words; an asterisk takes any ending). The lists are published with each thread, so every membership can be checked, and the statement lists show the word that brought each statement in. A statement can belong to several threads.</p>
<h3>Choosing the words</h3><p>Each list was drawn up and then checked against samples of the statements it brings in, removing common false friends: “present” is not in oracy (present tense, present data), “work” is not in work and the economy (works of art), “mental” alone is not in health (mental arithmetic), “sources” alone is not in evidence (sources of light and sound), “law” alone is not in democracy (Hooke’s law, the distributive law), “carbon” and “environment” alone are not in sustainability (the reactivity series; genes and environment), reading and writing are not counted in mathematics, where pupils read and write numbers, and some phrases are set aside before the words are looked for: families of fractions and handwriting “families”, communities in science, the identities of nuclei, the laws of indices and of physics, the conservation of mass and energy, listening in music, and risk in mathematics and citizenship, where it is financial. Some false friends remain, and some statements on a theme use none of its words; read the counts as a guide to scale and the lists as the evidence.</p>
${T.check ? (() => { const c = T.check, r = c.revised; return `<h3>Checked by hand</h3><p>${esc(c.how)} With the first lists, ${c.first.yes + c.first.partly} of ${c.first.n} member statements (${Math.round(100 * (c.first.yes + c.first.partly) / c.first.n)}%) were judged about their theme, fully or in part, and ${c.first.no} were not; the lists found ${c.first.recall}% of the statements the reviewer placed in a theme. The false friends were then removed and missing words added. On the same checked statements the revised lists give ${r.precision.yes + r.precision.partly} of ${r.precision.n} (${Math.round(100 * (r.precision.yes + r.precision.partly) / r.precision.n)}%) about their theme and find ${Math.round(100 * r.recall.found / (r.recall.found + r.recall.missed))}% of the reviewer’s themes, leaving out data, whose definition was narrowed. Because the revisions were made on that sample, those figures flatter the lists. ${c.fresh ? (() => { const pc = (a, b) => Math.round(100 * a / b), f = c.fresh, p = f.precision, t = c.third; let out = `A second check on fresh statements gave ${pc(p.yes + p.partly, p.n)}% about their theme and ${pc(f.recall.found, f.recall.found + f.recall.missed)}% of the reviewer’s themes found. Its false friends (“families” of fractions and letters, biological communities, the identities of nuclei, laws of indices, conservation of energy, listening in music) were then set aside, and words for measurement and time, spelling and handwriting, evidence and help-seeking added. `; if (t) { const q = t.precision, idn = q.by.identity; out += `A third check followed: ${esc(t.how)} ${q.yes + q.partly} of ${q.n} member statements (${pc(q.yes + q.partly, q.n)}%) were about their theme, fully or in part, and the lists found ${t.recall.found} of the ${t.recall.found + t.recall.missed} themes the reviewer placed (${pc(t.recall.found, t.recall.found + t.recall.missed)}%). These are the figures to quote. The additions held precision but barely moved what is found: what the lists miss is varied (grammar and phonics as part of writing, recycling and waste, recommending books aloud, keeping devices safe), and a word list cannot reach most of it. Culture and identity is still the least precise thread (${idn.yes + idn.partly} of ${idn.n}), because its words also mean family relationships, map perspectives and personal safety. `; } return out; })() : 'A fresh check would be needed to quote them. '}Statements and judgements: <code>data/raw/curriculum/threads_check.json</code>.</p>`; })() : ''}
<h3>The measures</h3><ul><li>Counts are statements. In the grid a statement taught across two key stages counts in both; totals count it once.</li><li>The shading in the grid is the thread’s share of the draft’s statements in that subject and key stage.</li><li>Draft content marked non-statutory, and languages word lists and phonemes, are left out.</li><li>Relationships, sex and health education has no programme of study today, so it appears only in the draft.</li></ul>
<h3>Sources</h3><p>Draft national curriculum in England (2028), DfE, through the published dataset; National curriculum in England: programmes of study (gov.uk). Contains public sector information licensed under the Open Government Licence v3.0. The draft is out for consultation until ${CLOSES}. Script: <code>scripts/curriculum_threads.py</code>.</p>`;
  }

  async function start() {
    jump = sectionsNav(SECS, CONSULT, CLOSES);
    T = await getJSON('/curriculum/data/threads.json');
    T.families.forEach((f) => { fam[f.key] = f.name; });
    if (!T.threads.some((t) => t.key === st.t)) st.t = T.threads[0].key;
    const host = $('cc-threads');
    T.threads.forEach((t) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ax-chip cc-tchip'; b.dataset.t = t.key; b.textContent = t.name;
      b.addEventListener('click', () => { st.t = t.key; drill(null); draw(); const h = $('cc-h1'); h.classList.remove('cc-flash'); void h.offsetWidth; h.classList.add('cc-flash'); });
      host.appendChild(b);
    });
    // on phones a list in place of the eleven buttons
    const sel = document.createElement('select'); sel.className = 'ax-select cc-tsel'; sel.setAttribute('aria-label', 'Thread');
    T.threads.forEach((t) => { const o = document.createElement('option'); o.value = t.key; o.textContent = t.name; sel.appendChild(o); });
    sel.addEventListener('change', () => { st.t = sel.value; drill(null); draw(); });
    host.after(sel);
    let rt = null; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 150); });
    bars();
    draw();
  }
  start().finally(window.CC.ready).catch(() => { $('cc-loading').textContent = 'The threads could not be loaded. Please reload the page.'; });
})();
