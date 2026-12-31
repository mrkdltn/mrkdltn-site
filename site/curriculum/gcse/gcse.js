/* Curriculum Explorer · GCSE: the DfE's draft GCSE subject content (November 2026) set against the draft national
   curriculum at key stages 3 and 4. Data: /curriculum/data/gcse/<doc>.json from scripts/curriculum_gcse.py.
   Address: ?g=<document>. Headings state findings worked out from the figures; none is a judgement. */
(function () {
  'use strict';
  const {$, esc, n0, pct, words, cap, lc, el, svg, text, width, BL, COL, tipped, drill, sectionsNav, tools, getJSON} = window.CC;
  const CLOSES = '7 February 2027', CONSULT = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/';
  const SECS = [['overview', 'Overview'], ['sections', 'By section'], ['ks4', 'Key stage 4 not in GCSE'], ['side', 'Side by side'], ['method', 'Method']];
  const P = new URLSearchParams(location.search);
  const st = {g: P.get('g') || 'english-language', show: {kept: true, reworked: true, related: true, new: true}, sec: '', q: '', lim: 60};
  let IDX = null, G = null, byD = {}, jump = null;
  const cache = {};
  const {cnt, pct: pcol, share} = window.CCbars;
  let X = null;
  function bars() {
    X = window.CCbars.make({file: () => 'curriculum gcse ' + st.g, title: () => 'GCSE ' + G.name, redraw: draw, links: [{text: 'How this page works', href: '#method', go: (e) => { e.preventDefault(); jump('method'); }}],
      source: () => `GCSE ${G.name} subject content, DfE (draft for consultation, 30 November 2026); Draft national curriculum in England (2028), DfE, release 0.1.0 (30 November 2026).`});
    X.add('cc-mix', 'match'); X.add('cc-secs', 'sections');
    X.list('cc-ks4', 'ks4-not-in-gcse', {after: $('cc-ks4').previousElementSibling, data: () => ({cols: ['Draft statement, key stage 4', 'Strand', 'Match', 'Closest in the GCSE content'].map((t) => ({t})), rows: (st._ks4 || []).map((r) => ({cells: [r.t, r.st, r.b === 'gone' ? 'Not in the GCSE content' : 'Related only', (G.gById[r.m] || {}).t]}))})});
    X.list('cc-sbs', 'statements', {after: 'cc-count', data: () => ({cols: ['GCSE statement', 'Section', 'Tier', 'Match', 'Closest in the draft curriculum', 'Key stage', 'Strand'].map((t) => ({t})).concat({t: 'Meaning (0 to 1)', d: 2}, {t: 'Wording (0 to 1)', d: 2}),
      rows: (st._side || []).map((r) => { const o = byD[r.m] || {}; return {cells: [r.t, (r.top ? r.top + ': ' : '') + r.sec, r.tier, BLG[r.b], o.t, o.ks, o.st, r.s, r.x]}; })})});
  }
  const BLG = {kept: 'Carried over', reworked: 'Reworked', related: 'Related only', new: 'New at GCSE'};
  const KSN = {KS3: 'key stage 3', KS4: 'key stage 4'};

  const gm = () => G.g.filter((r) => r.b);
  function row(r) {
    // a GCSE statement with its closest draft curriculum statement, or a draft statement with its closest GCSE one
    const isG = 'sec' in r, o = isG ? byD[r.m] : G.gById[r.m];
    const close = r.b === 'kept' || r.b === 'reworked';
    const lab = isG ? (BLG[r.b] || '') : (r.b === 'gone' ? 'Not in the GCSE content' : r.b === 'related' ? 'Related only' : BLG[r.b]);
    return `<span class="cc-badge"><i class="cc-sw ${r.b === 'gone' ? 'gone' : r.b}"></i>${esc(lab)}${isG ? ' · GCSE' : ' · draft ' + r.ks}</span><span class="cc-dl-t">${esc(r.t)}</span><span class="cc-meta">${isG ? esc(r.sec) + (r.in ? ' · ' + esc(r.in) : '') + (r.tier ? ' · ' + esc(r.tier) : '') : esc(r.st)}</span>`
      + (o ? `<span class="cc-dl-o"><b>${close ? '' : 'Closest '}${isG ? 'in the draft curriculum, ' + KSN[o.ks] : 'in the GCSE content'}:</b> ${esc(o.t)}</span>` : '');
  }
  const open = (host, title, rows) => drill(host, title, rows, row);

  async function load() {
    $('cc-g').value = st.g;
    G = cache[st.g] || (cache[st.g] = await getJSON(`/curriculum/data/gcse/${st.g}.json`));
    byD = {}; G.d.forEach((r) => { byD[r.id] = r; });
    G.gById = {}; G.g.forEach((r) => { G.gById[r.id] = r; });
    history.replaceState(null, '', location.pathname + '?g=' + st.g);
    if (!X) bars();
    draw();
  }

  function figures() {
    const g = gm(), c = {kept: 0, reworked: 0, related: 0, new: 0}; g.forEach((r) => { c[r.b]++; });
    const cp = g.filter((r) => r.b === 'kept' || r.b === 'reworked');
    const k3 = cp.filter((r) => byD[r.m] && byD[r.m].ks === 'KS3').length;
    const inG = (r) => ['kept', 'reworked'].includes(r.bb || r.b);      // English: in either English GCSE
    const d4 = G.d.filter((r) => r.ks === 'KS4'), d4in = d4.filter(inG);
    return {g, c, cp, k3, k4: cp.length - k3, d4, d4in};
  }

  function draw() {
    document.documentElement.classList.add('cc-ready');
    const F = figures();
    $('cc-h1').textContent = `GCSE ${G.name}`; $('cc-sub').textContent = `${pct(F.cp.length, F.g.length)} of the draft GCSE content in ${G.name.toLowerCase().replace('english', 'English')} has a counterpart in the draft national curriculum.`;
    document.title = `GCSE ${G.name} · Curriculum Explorer · mrkdltn.com`;
    $('cc-doc-link').href = G.source; $('cc-doc-link').textContent = `Read the GCSE ${G.name.toLowerCase().replace('english', 'English')} content (PDF) ↗`;
    overview(F); sections(F); ks4(F); side(); method();
    tools(() => `Curriculum Explorer  ·  GCSE ${G.name}`, ['Sources: GCSE subject content, DfE, November 2026 (consultation); Draft national curriculum in England (2028). OGL v3.0.', `Both are drafts, out for consultation until ${CLOSES}. Matching by Curriculum Explorer: a reading of the texts, not a judgement.`], (sec) => `curriculum-gcse-${st.g}-${sec.dataset.tab}`);
  }

  function overview(F) {
    const k = (label, v, d, cls) => `<div class="ax-kpi ${cls || ''}"><div class="k">${label}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
    $('cc-ov-kick').textContent = `GCSE ${G.name}`;
    $('cc-ov-h').textContent = F.k3 > F.k4 ? `Most of its matched content is in the draft’s key stage 3, not key stage 4` : F.k4 ? `Most of its matched content is in the draft’s key stage 4` : 'Little of it is matched in the draft curriculum';
    $('cc-kpis').innerHTML = k('GCSE statements', n0(F.g.length), `${n0(G.sum.aims)} aims besides, not matched`)
      + k('With a counterpart in the curriculum', pct(F.cp.length, F.g.length), `${n0(F.cp.length)} statements`, 'me')
      + k('Of those, in key stage 3', pct(F.k3, F.cp.length), `${n0(F.k3)}; ${n0(F.k4)} in key stage 4`)
      + k('New at GCSE', pct(F.c.new, F.g.length), `${n0(F.c.new)} with nothing close in the curriculum`)
      + (F.d4.length ? k(G.pair ? 'Key stage 4 in neither English GCSE' : 'Key stage 4 not in the GCSE', pct(F.d4.length - F.d4in.length, F.d4.length), `${n0(F.d4.length - F.d4in.length)} of the draft’s ${n0(F.d4.length)}`) : '');
    $('cc-ov-read').innerHTML = `The draft GCSE ${esc(G.name.toLowerCase().replace('english', 'English'))} content sets out <b>${n0(F.g.length)}</b> statements. <b>${n0(F.c.kept)}</b> carry over a statement of the draft curriculum closely, <b>${n0(F.c.reworked)}</b> rework one, <b>${n0(F.c.related)}</b> share only a theme and <b>${n0(F.c.new)}</b> have nothing close. ${F.d4.length ? `Going the other way, <b>${n0(F.d4in.length)}</b> of the draft curriculum’s <b>${n0(F.d4.length)}</b> key stage 4 statements have a counterpart in ${G.pair ? 'this GCSE or ' + G.pair : 'the GCSE content'}.` : 'The draft curriculum has no key stage 4 in this subject, so the GCSE is set against key stage 3.'}`;
    // the mix bar
    const host = $('cc-mix'), W = width(host), s = svg(host, W, 60); let x = 0;
    ['kept', 'reworked', 'related', 'new'].forEach((b) => {
      const v = F.c[b]; if (!v) return; const w = W * v / F.g.length;
      const r = el('rect', {x, y: 8, width: Math.max(1, w - 1), height: 30, fill: COL[b]}, s);
      tipped(r, `<b>${BLG[b]}</b><br>${n0(v)} of ${n0(F.g.length)} (${pct(v, F.g.length)})`, () => open('cc-mix', `GCSE statements: ${lc(BLG[b])}`, F.g.filter((q) => q.b === b)));
      if (w > 36) text(s, x + 6, 28, pct(v, F.g.length), {'font-weight': 600, style: `fill:${b === 'kept' || b === 'reworked' ? '#fff' : '#0B1A2E'}`});
      x += w;
    });
    X.put('cc-mix', () => ({cols: [{t: 'Match'}, cnt('GCSE statements'), pcol('Share')], rows: ['kept', 'reworked', 'related', 'new'].map((b) => ({cells: [BLG[b], F.c[b], share(F.c[b], F.g.length)]})).concat({me: true, cells: ['All statements', F.g.length, null]})}));
    $('cc-key').innerHTML = ['kept', 'reworked', 'related', 'new'].map((b) => `<span><i class="cc-sw ${b}"></i>${BLG[b]}</span>`).join('');
  }

  function sections(F) {
    const host = $('cc-secs'), W = width(host), m = new Map();
    F.g.forEach((r) => { const k = r.top ? r.top + ': ' + r.sec : r.sec; if (!m.has(k)) m.set(k, {n: 0, rows: []}); const o = m.get(k); o.n++; o[r.b] = (o[r.b] || 0) + 1; o.rows.push(r); });
    const list = [...m.entries()], max = Math.max(1, ...list.map((x) => x[1].n)), rh = 46, s = svg(host, W, rh * list.length + 6);
    X.put('cc-secs', () => ({cols: [{t: 'Section'}, cnt('Statements')].concat(['kept', 'reworked', 'related', 'new'].map((b) => cnt(BLG[b]))), rows: list.map(([n, o]) => ({cells: [n, o.n].concat(['kept', 'reworked', 'related', 'new'].map((b) => o[b] || 0))})), note: 'In the order of the GCSE document.'}));
    list.forEach(([name, o], i) => {
      const y = i * rh;
      const nm = text(s, 0, y + 14, name.length > 80 ? name.slice(0, 78) + '…' : name, {class: 'ink', 'font-weight': 600});
      tipped(nm, `<b>${esc(name)}</b><br>${n0(o.n)} statements`, () => open('cc-secs', name, o.rows));
      text(s, W, y + 14, n0(o.n), {'text-anchor': 'end'});
      let x = 0; const bw = (W - 40) * o.n / max;
      ['kept', 'reworked', 'related', 'new'].forEach((b) => { const v = o[b] || 0; if (!v) return; const w = bw * v / o.n; const r = el('rect', {x, y: y + 20, width: Math.max(1, w - 1), height: 16, fill: COL[b]}, s); tipped(r, `<b>${esc(name)}</b><br>${BLG[b]}: ${n0(v)} of ${n0(o.n)}`, () => open('cc-secs', `${name}: ${lc(BLG[b])}`, o.rows.filter((q) => q.b === b))); x += w; });
    });
    const newest = list.filter((x) => x[1].n >= 4).map(([n, o]) => [n, (o.new || 0) / o.n]).sort((a, b) => b[1] - a[1])[0];
    $('cc-secs-h').textContent = newest && newest[1] >= 0.3 ? `${cap(newest[0])} has the most content new at GCSE: ${Math.round(newest[1] * 100)}% of its statements` : `${cap(words(list.length))} sections; most content in each has a counterpart in the curriculum`;
  }

  function ks4(F) {
    const host = $('cc-ks4'); st._ks4 = F.d4.filter((r) => !['kept', 'reworked'].includes(r.bb || r.b)); X.put('cc-ks4');
    if (!F.d4.length) { host.innerHTML = `<p class="cc-empty">The draft curriculum has no key stage 4 in ${esc(G.name.toLowerCase())}.</p>`; $('cc-ks4-h').textContent = 'No key stage 4 to compare'; return; }
    const out = st._ks4;
    const by = new Map(); out.forEach((r) => { if (!by.has(r.st)) by.set(r.st, []); by.get(r.st).push(r); });
    $('cc-ks4-h').textContent = out.length ? `${cap(words(out.length))} of the draft’s ${n0(F.d4.length)} key stage 4 statements have no counterpart in ${G.pair ? 'either English GCSE' : 'the GCSE content'}${by.size ? `, most in ${lc([...by.entries()].sort((a, b) => b[1].length - a[1].length)[0][0])}` : ''}` : 'Every key stage 4 statement has a counterpart in the GCSE content';
    host.innerHTML = [...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([s, rows]) => `<h3 class="cc-strand">${esc(s)}<small>${n0(rows.length)} statement${rows.length === 1 ? '' : 's'}</small></h3><ol class="cc-dl">${rows.map((r) => `<li>${row(r)}</li>`).join('')}</ol>`).join('');
  }

  function side() {
    const q = st.q.toLowerCase(), F = figures();
    const sel = $('cc-sec'), secs = [...new Set(F.g.map((r) => r.top ? r.top + ': ' + r.sec : r.sec))];
    if (sel.dataset.sig !== secs.join('|')) { sel.dataset.sig = secs.join('|'); sel.innerHTML = '<option value="">All sections</option>' + secs.map((x) => `<option>${esc(x)}</option>`).join(''); if (!secs.includes(st.sec)) st.sec = ''; sel.value = st.sec; }
    document.querySelectorAll('#cc-chips [data-n]').forEach((x) => { x.textContent = ' ' + n0(F.c[x.dataset.n]); });
    let rows = F.g.filter((r) => st.show[r.b] && (!st.sec || (r.top ? r.top + ': ' + r.sec : r.sec) === st.sec));
    if (q) rows = rows.filter((r) => r.t.toLowerCase().includes(q) || (byD[r.m] && byD[r.m].t.toLowerCase().includes(q)));
    st._side = rows; X.put('cc-sbs');
    const shown = rows.slice(0, st.lim);
    $('cc-count').textContent = rows.length ? `${n0(rows.length)} GCSE statement${rows.length === 1 ? '' : 's'}${rows.length > shown.length ? `; showing the first ${n0(shown.length)}` : ''}` : 'No statement matches these choices.';
    let html = '<div class="cc-head" aria-hidden="true"><span>The draft curriculum</span><span style="text-align:center">Match</span><span>The GCSE content</span></div>';
    shown.forEach((r) => {
      const o = byD[r.m], weak = r.b === 'related' || r.b === 'new';
      html += `<div class="cc-row"><div class="cc-cur${weak ? ' none' : ''}">${o ? (weak ? 'Closest: ' : '') + esc(o.t) + `<span class="cc-meta">${cap(KSN[o.ks])} · ${esc(o.st)}</span>` : 'No counterpart'}</div><div class="cc-mid"><span class="cc-badge"><i class="cc-sw ${r.b}"></i>${BLG[r.b]}</span><span class="cc-sc">meaning ${r.s.toFixed(2)} · words ${r.x.toFixed(2)}</span></div><div class="cc-dr">${esc(r.t)}${r.tier ? `<span class="cc-hi">${esc(r.tier)}</span>` : ''}<span class="cc-meta">${esc(r.sec)}${r.in ? ' · ' + esc(r.in) : ''}</span></div></div>`;
    });
    if (rows.length > shown.length) html += `<div class="cc-more"><button type="button" class="cc-btn" id="cc-more">Show ${n0(Math.min(120, rows.length - shown.length))} more</button></div>`;
    $('cc-sbs').innerHTML = html;
    const more = $('cc-more'); if (more) more.addEventListener('click', () => { st.lim += 120; side(); });
  }

  function method() {
    if ($('cc-method').dataset.done) return; $('cc-method').dataset.done = 1;
    $('cc-method').innerHTML = `<p>The DfE published draft GCSE subject content for eight subjects with the national curriculum consultation (November 2026). Each GCSE statement is set beside its closest statement in the draft national curriculum at key stage 3 or 4, and each draft key stage 4 statement beside its closest GCSE statement, using the same measures as the rest of Curriculum Explorer (meaning and wording; carried over, reworked, related only, new), with a stricter rule for “reworked” (meaning 0.80 or more, or meaning 0.62 or more with wording 0.20 or more, or wording 0.50 or more), because GCSE statements are often narrower than the curriculum statement they meet. Key stage 4 is preferred on a near tie.</p>
${IDX.check ? `<h3>Checked by hand</h3><p>${esc(IDX.check.how)} A reviewer’s “same” or “covers the core” counts as a true counterpart. With the first rule the tool and the reviewer agreed on ${IDX.check.first.agree}% of pairs and its counterparts were confirmed ${IDX.check.first.precision}% of the time; the stricter rule for “reworked” was chosen on half the pairs and tested on the other half. As published: agreement ${IDX.check.agree}%; when the tool says a GCSE statement has a counterpart in the curriculum, the reviewer agreed ${IDX.check.precision}% of the time; of the counterparts the reviewer saw, the tool finds ${IDX.check.recall}%.</p>
<table><tr><th>Band given by the tool</th><th>Pairs checked</th><th>Judged a true counterpart</th></tr>${['kept', 'reworked', 'related', 'new'].map((b) => { const c = IDX.check.bands[b]; return c ? `<tr><td>${BLG[b]}</td><td>${c.n}</td><td>${c.counterpart} (${Math.round(100 * c.counterpart / c.n)}%)</td></tr>` : ''; }).join('')}</table>
<p>So read “new at GCSE” as an upper bound: about a quarter of the statements it calls new have a counterpart a teacher would recognise. Pairs and judgements: <code>data/raw/curriculum/gcse_check_pairs.json</code>.</p>` : ''}
<h3>What counts as a statement</h3><p>One bullet or lettered item of the GCSE document, with the line that introduces its list kept as context, its section from the document’s own contents, and its tier where the document gives one ((all), (all+) or (higher) in mathematics and the sciences). The subject aims are kept but not matched. Very short list entries (such as areas of study in art and design) are matched with the line that introduces them. Footnotes, page numbers and the Yes/No columns of the science skills tables are left out. Text is read from the PDFs, so an occasional heading may run into a statement.</p>
<h3>What to bear in mind</h3><ul><li>The GCSE documents say that GCSE courses may build on content typically taught at key stage 3, and need not repeat it; a GCSE statement matched at key stage 3 reflects that.</li><li>English language and English literature are each set against the whole of the draft’s English; science documents against biology, chemistry and physics together.</li><li>The draft curriculum has no key stage 4 in geography or art and design, so those GCSEs are set against key stage 3.</li><li>Single matches can miss content split across several statements (see the main tool’s hand check); read “new at GCSE” as an upper bound.</li><li>The consultation publishes draft GCSE content for these eight only. Citizenship studies, design and technology, history, modern foreign languages, music and physical education have no draft GCSE content in it, so they are listed in the menu but cannot be chosen.</li><li>Both documents are drafts, out for consultation until ${CLOSES}.</li></ul>
<h3>Sources</h3><ul>${IDX.docs.map((d) => `<li>GCSE ${esc(d.name)} subject content (DfE, November 2026): <a href="https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/supporting_documents/gcse-${d.key}pdf">PDF</a></li>`).join('')}</ul>
<p>Contains public sector information licensed under the Open Government Licence v3.0. Script: <code>scripts/curriculum_gcse.py</code>.</p>`;
  }

  async function start() {
    jump = sectionsNav(SECS, CONSULT, CLOSES);
    IDX = await getJSON('/curriculum/data/gcse/index.json');
    const sel = $('cc-g');
    IDX.docs.forEach((d) => { const o = document.createElement('option'); o.value = d.key; o.textContent = 'GCSE ' + d.name; sel.appendChild(o); });
    /* national curriculum subjects with a GCSE but no draft content in this consultation: listed, not choosable */
    const og = document.createElement('optgroup'); og.label = 'No draft GCSE content in this consultation';
    ['Citizenship studies', 'Design and technology', 'History', 'Modern foreign languages', 'Music', 'Physical education'].forEach((n) => {
      const o = document.createElement('option'); o.disabled = true; o.textContent = 'GCSE ' + n + ' (not available)'; og.appendChild(o);
    });
    sel.appendChild(og);
    if (!IDX.docs.some((d) => d.key === st.g)) st.g = IDX.docs[0].key;
    sel.addEventListener('change', () => { st.g = sel.value; st.lim = 60; drill(null); load().then(() => { const t = $('cc-main').getBoundingClientRect().top + scrollY - 60; if (scrollY > t) scrollTo({top: t, behavior: 'smooth'}); const h = $('cc-h1'); h.classList.remove('cc-flash'); void h.offsetWidth; h.classList.add('cc-flash'); }); });
    ['kept', 'reworked', 'related', 'new'].forEach((b) => {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'ax-chip'; x.setAttribute('aria-pressed', 'true');
      x.innerHTML = `<span class="cc-sw ${b}"></span>${BLG[b]}<span data-n="${b}"></span>`;
      x.addEventListener('click', () => { st.show[b] = !st.show[b]; x.setAttribute('aria-pressed', st.show[b]); st.lim = 60; side(); });
      $('cc-chips').appendChild(x);
    });
    $('cc-sec').addEventListener('change', (e) => { st.sec = e.target.value; st.lim = 60; side(); });
    let t = null; $('cc-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value.trim(); st.lim = 60; side(); }, 160); });
    let rt = null; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 150); });
    await load();
  }
  start().finally(window.CC.ready).catch(() => { $('cc-loading').textContent = 'The comparison could not be loaded. Please reload the page.'; });
})();
