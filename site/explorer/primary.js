/* Primary schools' key stage 2 results (3 December 2026; method: docs/analysis-plans/primary-results-plan.md).
   Draws the #ks2 section for any school with a record in data/ks2/<urn % 128>.json. The readings are decided at build
   (scripts/build_ks2.py), so the page only shows them. The section stays hidden for schools without KS2 results.
   Readings keep the Explorer's own scale; Ofsted's grade colours appear only on the similar schools' dots. */
(function () {
  const OE = window.OE; if (!OE || !window.dash) return;
  const f1 = OE.f1, fs = OE.fs, BANDC = OE.BANDC, GC = OE.GC;
  const BASE = '/explorer/data/ks2/', SH = 128;
  const recs = new Map(), shards = new Map();
  let meta = null, metaP = null, names = null, namesP = null, shown = null;
  const S = () => { const s = dash.data('school'); return s.status === 'ok' && s.data && s.data[0] ? s.data[0] : null; };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const tipI = (t) => { const i = el('span', 'i', 'i'); i.tabIndex = 0; i.setAttribute('data-tip', t); return i; };
  const pct = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '—' : (Number.isInteger(+v) ? String(+v) : f1(+v)) + '%');
  const pts = (v) => (v === null || v === undefined || isNaN(v) ? '—' : (Math.abs(v) < 0.05 ? '0.0' : fs(+v)) + ' pts');
  const longDate = (iso) => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00Z'); return d.getUTCDate() + ' ' + d.toLocaleString('en-GB', {month: 'long', timeZone: 'UTC'}) + ' ' + d.getUTCFullYear(); };
  const bandColour = (r) => BANDC[r] || BANDC[String(r).replace(/ (national|expectation)$/, '').replace(/^In line with$/, 'Close to').replace(/^Above$/, 'Above')] ||
    (/well above/i.test(r) ? '#1E544D' : /above/i.test(r) ? '#2F6F66' : /well below/i.test(r) ? '#7A2617' : /below/i.test(r) ? '#A3402B' : '#55627A');

  const getMeta = () => metaP || (metaP = d3.json(BASE + 'meta.json').then((m) => { meta = m; }).catch((e) => { metaP = null; console.error('ks2 meta', e); }));
  const getShard = (u) => { const k = (+u) % SH; if (!shards.has(k)) shards.set(k, d3.json(BASE + k + '.json').catch((e) => { shards.delete(k); console.error('ks2 shard', e); return null; })); return shards.get(k); };
  const getNames = () => namesP || (namesP = d3.json(BASE + 'names.json').then((n) => { names = n; }).catch((e) => { namesP = null; console.error('ks2 names', e); }));
  // schools that have a page in the Explorer (and so can be opened from a dot or a row)
  const poolBy = () => { const p = OE.pool && OE.pool(); if (!p) return new Map(); if (OE._ks2pool && OE._ks2pool.p === p) return OE._ks2pool.m; const m = new Map(p.map((r) => [String(r.urn), r])); OE._ks2pool = {p, m}; return m; };

  const LENS = {
    'National average': ['Published attainment', 'England, all state-funded schools', 'Compares the school with England. It makes no allowance for intake, so it mainly reflects who the school serves. Close to national means the gap is within 1.96 standard errors for a year group of this size.'],
    '50 similar schools': ['Similar schools (open replica)', 'Average of its 50 similar schools', 'Compares the school with the 50 schools most like it on a stand-in for prior attainment, free school meals, SEN support, EHC plans, pupil stability, English as an additional language and size, using the published weights of the DfE and Ofsted KS2 model. Not the official list: the IDSR has that.'],
    'Contextual model': ['Contextual model', 'Expected for this intake', 'What schools with this intake achieve on average across England, from one national model on the same factors. It is fitted to the share of pupils, so expected values always stay between 0% and 100%. Its prior attainment is a stand-in from an older year group (see the note below the table), so read it with care.'],
    'Last year, 2023/24': ['Last year', 'Its 50 similar schools in 2023/24', 'The school\'s 2023/24 result against the same 50 schools\' 2023/24 results, with the same rule. The margin uses this year\'s year group size, because the 2023/24 size is not in the data.']
  };

  const hide = () => { const sec = document.getElementById('ks2'); if (sec) sec.hidden = true; document.documentElement.classList.remove('oe-ks2'); };

  dash.draw('ks2', (box) => {
    const r = S(); if (!r) { hide(); return; }
    const u = String(r.urn);
    if (!recs.has(u)) { hide(); Promise.all([getMeta(), getShard(u)]).then(([, sh]) => { if (!sh) return; recs.set(u, sh[u] || null); const now = S(); if (now && String(now.urn) === u) dash.draw('ks2'); }); return; }
    const rec = recs.get(u); if (!rec || !meta) { hide(); return; }
    const sec = document.getElementById('ks2'); if (!sec) return;
    sec.hidden = false; document.documentElement.classList.add('oe-ks2');
    const fresh = shown !== u; shown = u;
    box.replaceChildren();
    if (rec.c) { box.append(el('p', 'ks2-lead', 'The DfE does not publish key stage 2 results for this school\'s Year 6 for ' + meta.year.replace(' revised', '') + ', or the year group has fewer than 10 pupils, so no figures are shown.')); return; }
    draw(box, r, rec, fresh);
  });

  function lead(rec) {
    const R = (k) => (rec.R || []).find((x) => x[0] === k);
    const n = rec.R && R('National average'), s = R('50 similar schools');
    const w = (row, who) => { const t = row[5].replace(/ national$/, '').replace(/^Close to$/, 'close to').toLowerCase(); return t + ' ' + who; };
    let t = pct(rec.r) + ' of the ' + rec.n + ' pupils in Year 6 met the expected standard in reading, writing and maths in ' + meta.year.replace(' revised', '');
    const parts = [];
    if (n) parts.push(w(n, 'England (' + pct(meta.national.r) + ')'));
    if (s) parts.push(w(s, 'the average of its 50 similar schools (' + pct(s[1]) + ')'));
    return t + (parts.length ? ': ' + parts.join(', and ') + '.' : '.');
  }

  function draw(box, r, rec, fresh) {
    const M = meta, mod = M.model, band = M.band;
    const thr = band.base * Math.sqrt(band.median_cohort / rec.n);
    const rel = M.release.performance;
    box.append(el('p', 'ks2-lead', lead(rec)));
    { const p = el('p', 'sub');
      p.textContent = 'Reading, writing and maths combined, the share of pupils meeting the expected standard, ' + M.year + ' (DfE, first published ' + longDate(rel.first_published) + ', updated ' + longDate(rel.published) + '). A positive gap means the school\'s figure is higher than the comparator; the bar shows it on a scale of ±30 points, and the thin line across it is the likely range of the gap (95%).';
      if (rec.n < 20) p.textContent += ' This year group is ' + rec.n + ' pupils, so each pupil is worth ' + f1(100 / rec.n) + ' percentage points and the figures can move a long way from one year to the next.';
      if (meta.ctx_on) p.textContent += ' Its contextual reading counts as in line within ±' + f1(thr) + ' points (±' + f1(band.base) + ' for a median-sized primary year group of ' + band.median_cohort + ').';
      box.append(p); }

    // headline tiles
    const R = (k) => (rec.R || []).find((x) => x[0] === k);
    const kp = el('div', 'ks2-kpis');
    const tile = (lab, val, small, tip, colour, rng) => { const d = el('div', 'oe-kpi'); d.tabIndex = 0; d.setAttribute('data-tip', tip); d.append(el('span', '', lab)); const b = el('b', '', val); if (colour) b.style.color = colour; d.append(b, el('small', '', small)); if (rng) { const s = el('small', 'oe-krng', rng); d.append(s); } kp.append(d); };
    const rg = (x) => (x && x[3] !== null ? 'likely ' + pts(x[3]).replace(' pts', '') + ' to ' + pts(x[4]) : '');
    const col = (g) => (g === null || isNaN(g) ? '' : (g >= 0 ? '#2F6F66' : '#A3402B'));
    tile('Expected standard, ' + M.year.replace(' revised', ''), pct(rec.r), rec.n + ' pupils' + (rec.r24 !== undefined ? ' · 2023/24: ' + pct(rec.r24) : ''), 'Share of the Year 6 year group meeting the expected standard in reading, writing and maths combined, ' + M.year + '. Small year groups move more from year to year.');
    { const x = R('National average'); if (x) tile('Gap to England', pts(x[2]), 'England ' + pct(x[1]), 'School minus England (all state-funded schools). Mostly reflects intake. The likely range allows for chance variation in one year\'s pupils (95%).', col(x[2]), rg(x)); }
    { const x = R('50 similar schools'); if (x) tile('Gap to similar schools', pts(x[2]), x[5] + ' the group (open replica)', 'School minus the average of its 50 similar schools in the open replica. The likely range is the margin the reading uses (95%).', col(x[2]), rg(x)); }
    { const x = R('Contextual model'); if (x) tile('Gap to contextual model', pts(x[2]), 'Expected ' + pct(x[1]), 'School minus what schools with this intake typically achieve, from one national model. The likely range is the in-line band for a year group of this size. Its prior attainment is a stand-in from an older year group.', col(x[2]), rg(x)); }
    box.append(kp);

    // the four readings
    box.append(el('h3', 'ks2-h', 'One set of results, read ' + (['', 'one way', 'two ways', 'three ways', 'four ways'][(rec.R || []).length] || 'several ways')));
    const tw = el('div', 'oe-tw ks2-ltw'), tb = el('table', 'ks2-lenses'), th = el('thead'), body = el('tbody');
    const htr = el('tr'); ['Lens', 'Compared with', 'School', 'Comparator', 'Gap', '', 'Reading'].forEach((h, i) => { const t = el('th', i >= 2 && i <= 4 ? 'n' : '', h); if (i === 5) { t.append(el('span', 'sr-only', 'Gap on a scale of plus or minus 30 points')); } htr.append(t); });
    th.append(htr); tb.append(th, body); tw.append(tb); box.append(tw);
    const animate = fresh && OE.motion();
    (rec.R || []).forEach((x) => {
      const [lab, comp, gap, lo, hi, reading] = x; const L = LENS[lab] || [lab, '', ''];
      const school = lab === 'Last year, 2023/24' ? rec.r24 : rec.r;
      const tr = el('tr'); const td0 = el('td', 'tip-cell'); td0.append(el('span', '', L[0] + ' '), tipI(L[2])); tr.append(td0);
      [L[1], pct(school), pct(comp), pts(gap)].forEach((t, i) => { const td = el('td', i >= 1 ? 'n' : '', t); td.setAttribute('data-label', ['Compared with', 'School', 'Comparator', 'Gap'][i]); tr.append(td); });
      if (lo !== null && hi !== null) tr.lastChild.append(el('small', 'oe-rng', 'likely ' + pts(lo).replace(' pts', '') + ' to ' + pts(hi)));
      const tdb = el('td'), bar = el('div', 'oe-gapbar'), fill = el('i'), mid = el('u'); bar.append(fill, mid); tdb.append(bar); tr.append(tdb);
      const sc = (v) => Math.max(0, Math.min(100, 50 + v / 30 * 50));
      if (lo !== null && hi !== null) { const rl = el('b', 'oe-rngbar'); rl.setAttribute('aria-hidden', 'true'); rl.style.left = sc(lo) + '%'; rl.style.width = (sc(hi) - sc(lo)) + '%'; bar.append(rl); }
      const g = gap || 0, w = Math.min(50, Math.abs(g) / 30 * 50); fill.style.background = g >= 0 ? '#2F6F66' : '#A3402B';
      const fin = () => { fill.style.left = (g >= 0 ? 50 : 50 - w) + '%'; fill.style.width = w + '%'; };
      if (animate) { fill.style.left = '50%'; fill.style.width = '0%'; requestAnimationFrame(() => requestAnimationFrame(fin)); } else fin();
      const td = el('td'), sp = el('span', 'oe-band', reading); sp.style.background = bandColour(reading); td.append(sp); tr.append(td);
      body.append(tr); });

    // the prior-attainment caveat, next to the contextual reading
    { const p = el('p', 'ks2-caveat');
      if (!meta.ctx_on) {
        // the contextual reading is held back until the DfE's 2025/26 revised school-level data (Mark, 3 December 2026)
        p.append(el('b', '', 'No contextual reading yet. '));
        p.append(document.createTextNode('This Year 6 had no key stage 1 assessment: it was cancelled in 2020/21, when they were in Year 2. So there is no prior attainment for these pupils, and the DfE published no KS2 progress measures for 2023/24 or 2024/25. A reading against what schools with a similar intake achieve needs that prior attainment, so it will follow the DfE\'s 2025/26 revised school-level data, due in December 2026, which brings KS1 results for the year group itself and progress measures.' +
          (rec.pu ? ' The DfE published these results under the school\'s previous URN, ' + rec.pu + '.' : '')));
        box.append(p);
      } else {
      p.append(el('b', '', 'Prior attainment is a stand-in. '));
      p.append(document.createTextNode('This Year 6 had no key stage 1 assessment: it was cancelled in 2020/21, when they were in Year 2. So there is no prior attainment for these pupils, and the DfE published no KS2 progress measures for 2023/24 or 2024/25. The similar schools and the contextual model use instead the school\'s KS1-based starting point for its 2022/23 Year 6 (the DfE\'s estimate from their KS1 results in 2018/19): a different, older year group. It describes the school\'s typical intake, not this year\'s pupils.' +
        (rec.ki ? ' For this school it is estimated from the other factors, because its 2022/23 figures are not published.' : '') +
        (rec.pu ? ' The DfE published these results under the school\'s previous URN, ' + rec.pu + '.' : '')));
      box.append(p); } }

    // where it sits among the 50
    if (rec.nn && rec.nn.length && rec.ss) {
      box.append(el('h3', 'ks2-h', 'Where the school sits among its 50 similar schools'));
      box.append(el('p', 'sub', 'Reading, writing and maths, expected standard, ' + M.year + '. Each dot is one similar school, coloured by its Achievement grade where it has a report card. The shaded band is the middle half of the 50; the line is their average; the diamond is this school.'));
      const host = el('div', 'ks2-strip'); box.append(host); strip(host, rec, animate);
    }

    // other measures
    box.append(el('h3', 'ks2-h', 'Other measures, ' + M.year.replace(' revised', '')));
    { const tw2 = el('div', 'oe-tw'), t = el('table', 'ks2-other'), h = el('thead'), b = el('tbody'); const hr = el('tr');
      ['Measure', 'This school', '50 similar schools', 'England'].forEach((x, i) => hr.append(el('th', i ? 'n' : '', x))); h.append(hr);
      const ss = (v) => (v === null || v === undefined || isNaN(v) ? '—' : (Number.isInteger(+v) ? String(+v) : f1(v)));
      [['Higher standard, reading, writing and maths', rec.hi, rec.shi, M.national.hi, pct],
       ['Expected standard, reading', rec.rd, rec.srd, M.national.rd, pct],
       ['Expected standard, writing (teacher assessment)', rec.wr, rec.swr, M.national.wr, pct],
       ['Expected standard, maths', rec.ma, rec.sma, M.national.ma, pct],
       ['Average scaled score, reading', rec.rs, rec.srs, M.national.rs, ss],
       ['Average scaled score, maths', rec.ms, rec.sms, M.national.ms, ss]].forEach(([lab, a, s, n, fmt]) => {
        const tr = el('tr'); tr.append(el('td', '', lab)); [a, s, n].forEach((v, i) => { const td = el('td', 'n', fmt(v)); td.setAttribute('data-label', ['This school', '50 similar', 'England'][i]); tr.append(td); }); b.append(tr); });
      t.append(h, b); tw2.append(t); box.append(tw2);
      box.append(el('p', 'oe-note', 'Scaled scores run from 80 to 120; 100 is the expected standard. The similar schools\' figures are plain averages of the 50 schools. England is all state-funded schools. No figures for pupil groups are shown: in most primary schools they are groups of fewer than 10.')); }

    // intake and context: the factors and their weights
    if (rec.f) {
      box.append(el('h3', 'ks2-h', 'Intake and context'));
      const cx = el('div', 'ks2-ctx');
      const SRC = {ks1: 'Average scaled score minus progress score in reading and maths, 2022/23 Year 6 (KS1 in 2018/19). The DfE\'s official model uses KS1 for pupils now in Years 4 and 5, which is not public by school.',
        fsm: 'Pupils eligible for free school meals, whole school, January 2026 census: the public stand-in for FSM6.', sen: 'Whole school, January 2026.', stab: 'Share of the 2024/25 Year 6 who were not mobile: the public stand-in for pupil stability.',
        ehc: 'Whole school, January 2026.', eal: 'Pupils whose first language is not English, whole school, January 2026.', pupils: 'January 2026 census.'};
      (mod.shown_factors || mod.factors).forEach((k, i) => { const v = rec.f[i]; const d = el('div', 'oe-k'); d.tabIndex = 0;
        d.setAttribute('data-tip', 'Weight ' + (mod.weights[k]).toFixed(2) + ' (published ' + mod.official_weights[k].toFixed(2) + '). ' + SRC[k]);
        d.append(el('span', '', mod.labels[k] + (k === 'ks1' && rec.ki ? ' (estimated)' : '')), el('b', '', v === null ? '—' : (k === 'pupils' ? d3.format(',')(Math.round(v)) : f1(v))));
        cx.append(d); });
      box.append(cx);
      box.append(el('p', 'oe-note', 'Weights are the DfE and Ofsted KS2 model\'s, rescaled to add to 1 after leaving out POLAR4 (0.17) and pupil-based IDACI (0.07), which are not public by school.' + (meta.ctx_on ? '' : ' The match also uses a KS1-based starting point (weight ' + mod.weights.ks1.toFixed(2) + '; see How these readings are made).') + ' Ethnicity is never used.'));
    }

    // the 50 similar schools, one by one (names fetched when opened)
    if (rec.nn && rec.nn.length) {
      const det = el('details', 'ks2-nn'); const sm = el('summary', '', 'The 50 similar schools, one by one'); det.append(sm);
      const holder = el('div'); det.append(holder); box.append(det);
      const fill = () => { holder.replaceChildren(); const pb = poolBy();
        const rows = rec.nn.map(([nu, v, v24]) => { const nm = names && names[nu]; const pr = pb.get(String(nu)); return {urn: String(nu), name: (pr && pr.name) || (nm && nm[0]) || ('URN ' + nu), la: (pr && pr.la) || (nm && nm[1]) || '', v, v24, page: !!pr}; })
          .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
        const tw3 = el('div', 'oe-tw'), t = el('table', 'ks2-nntab'), h = el('thead'), b = el('tbody'), hr = el('tr');
        ['School', 'Local authority', 'RWM ' + M.year.replace(' revised', ''), 'RWM 2023/24'].forEach((x, i) => hr.append(el('th', i >= 2 ? 'n' : '', x))); h.append(hr);
        rows.forEach((x, i) => { const tr = el('tr', i >= 10 ? 'ks2-x10' : ''); const td = el('td');
          if (x.page) { const a = el('a', '', x.name); a.href = '/explorer/school/' + x.urn + '/'; a.addEventListener('click', (e) => { e.preventDefault(); OE.choose(x.urn); window.scrollTo(0, 0); }); td.append(a); } else td.textContent = x.name;
          tr.append(td, el('td', '', x.la), el('td', 'n', pct(x.v)), el('td', 'n', pct(x.v24))); b.append(tr); });
        t.append(h, b); tw3.append(t); holder.append(tw3);
        if (rows.length > 10) { const btn = el('button', 'oe-btn ks2-more', 'Show all ' + rows.length); btn.type = 'button'; btn.addEventListener('click', () => { det.classList.toggle('ks2-all'); btn.textContent = det.classList.contains('ks2-all') ? 'Show 10' : 'Show all ' + rows.length; }); holder.append(btn); }
        holder.append(el('p', 'oe-note', 'Names link where the school has a page in the Explorer so far (schools with a report card). The list is the open replica, not the official one in the IDSR.')); };
      det.addEventListener('toggle', () => { if (!det.open) return; if (names) fill(); else { holder.replaceChildren(el('p', 'oe-note', 'Loading names…')); getNames().then(fill); } });
    }

    // method, sources and dates
    { const det = el('details', 'ks2-method'); det.append(el('summary', '', 'How these readings are made'));
      const P = (t) => det.append(el('p', '', t));
      const c = M.counts || {}; const cnt = (k) => Object.entries(c[k] || {}).sort((a, b) => b[1] - a[1]).map(([b, n]) => b + ' ' + d3.format(',')(n)).join(', ');
      P('Results: DfE, Key stage 2 attainment, institution-level files for schools (performance and school information), ' + M.year + ' (first published ' + longDate(rel.first_published) + ', updated ' + longDate(rel.published) + '), with 2023/24 and 2022/23 from the same file. England: the same release, all state-funded schools. Context: January 2026 school census and SEN statistics (DfE, June 2026). The DfE\'s 2025/26 school-level results are due in its revised release in December 2026.');
      P('Similar schools: an open replica of the DfE and Ofsted similar-schools model for attainment (technical note, 16 July 2026, table 1: the KS2 model). Each factor is put on one scale (standard deviations across ' + d3.format(',')(mod.n) + ' state-funded mainstream schools with ' + M.year + ' results), weighted, and the 50 nearest schools form the group. POLAR4 and pupil-based IDACI are not public by school, so they are left out. The DfE says its own KS2 model explains about a third of the variation between primary schools; in the replica, the similar schools\' average explains about ' + Math.round(mod.ss_r2 * 100) + '% of the variation in RWM.');
      if (M.ctx_on) {
      P('Prior attainment: the KS1-based starting point of the school\'s 2022/23 Year 6, the average of reading and maths scaled scores minus the KS1-to-KS2 progress scores the DfE published for them. It is published for ' + d3.format(',')(mod.ks1.published) + ' schools and estimated from the other factors for ' + d3.format(',')(mod.ks1.estimated) + '.');
      P('Contextual model: one fractional logit across the same schools and factors, so every expected value is between 0% and 100% (here ' + f1(M.ctx.min) + '% to ' + f1(M.ctx.max) + '%). It explains about ' + Math.round(M.ctx.pseudo_r2 * 100) + '% of the variation between schools. In line means within ±' + f1(band.base) + ' points for a median-sized year group of ' + band.median_cohort + ' pupils, one binomial standard error at England\'s ' + pct(M.national.r) + ' (the same rule gives about ±4 for secondary schools\' English and maths), scaled with the square root of year group size. Results within schools moved by about ' + f1(band.year_to_year_sd) + ' points a year for year groups of that size.');
      } else {
        P('Prior attainment in the match: the official model uses KS1 results for pupils now in Years 4 and 5, which are not published by school. The replica uses instead the KS1-based starting point of the school\'s 2022/23 Year 6 (their KS1 results were in 2018/19): the average of reading and maths scaled scores minus the KS1-to-KS2 progress scores the DfE published for them. It describes the school\'s typical intake from an older year group, not this year\'s pupils. It is published for ' + d3.format(',')(mod.ks1.published) + ' schools and estimated from the other factors for ' + d3.format(',')(mod.ks1.estimated) + '.');
        P('Contextual model: not shown yet. This Year 6 had no KS1 assessment, so nothing published describes its own starting points, and a reading against an expected result would rest on an older year group\'s. The DfE\'s 2025/26 revised school-level data, due in December 2026, brings KS1 prior attainment for the year group itself and the return of KS1-to-KS2 progress measures. The contextual reading will follow that release, built on it.');
      }
      P('Readings: national, close to within 1.96 binomial standard errors at the school\'s own percentage; similar schools and last year, close to within 1.96 standard errors combining that with the spread within the group, and well above or below only where the gap is also larger than one standard deviation of the group. Across England, against the similar schools: ' + cnt('50 similar schools') + '.' + (M.ctx_on ? ' Against the contextual model: ' + cnt('Contextual model') + '.' : ''));
      P('Small numbers: the DfE\'s suppression is kept, no figure is shown for a year group under 10 pupils, and no pupil-group figure is shown. A gap is a reading of the data, not a judgement on the school, and none of this is a progress measure.');
      box.append(det); }
  }

  function strip(host, rec, animate) {
    const W = host.clientWidth || 600, H = 120, Mg = {l: 16, r: 16, b: 26};
    const pb = poolBy();
    const nn = rec.nn.filter((x) => x[1] !== null && x[1] !== undefined);
    const vals = nn.map((x) => x[1]).concat([rec.r]); const mean = rec.ss[0];
    const x = d3.scaleLinear().domain(d3.extent(vals)).nice().range([Mg.l, W - Mg.r]);
    const tip = el('div', 'oe-tip'); tip.hidden = true; host.append(tip);
    const svg = d3.select(host).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Reading, writing and maths of the 50 similar schools, with this school marked');
    svg.append('g').attr('class', 'ax').attr('transform', `translate(0,${H - Mg.b})`).call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(W / 90))).tickFormat((d) => d + '%'));
    const sv = nn.map((d) => d[1]).sort(d3.ascending), q1 = d3.quantileSorted(sv, 0.25), q3 = d3.quantileSorted(sv, 0.75);
    svg.append('rect').attr('x', x(q1)).attr('width', Math.max(1, x(q3) - x(q1))).attr('y', 34).attr('height', 48).style('fill', 'rgba(47,111,102,.12)');
    svg.append('line').attr('x1', x(mean)).attr('x2', x(mean)).attr('y1', 30).attr('y2', 86).style('stroke', '#2F6F66').style('stroke-width', 2.5);
    const mx = x(mean);
    svg.append('text').attr('x', mx).attr('y', 22).attr('text-anchor', mx > W - 90 ? 'end' : (mx < 90 ? 'start' : 'middle')).style('font-size', '12px').style('font-weight', 600).style('fill', '#2F6F66').text('Group average ' + f1(mean) + '%');
    const dots = svg.selectAll('circle.n').data(nn).join('circle').attr('class', 'n').attr('cy', (d, i) => 58 + ((i % 7) - 3) * 4).attr('r', 5.5)
      .style('fill', (d) => { const p = pb.get(String(d[0])); return (p && GC[p.g_ach]) || '#D6DCE6'; }).style('stroke', '#fff').style('cursor', (d) => (pb.get(String(d[0])) ? 'pointer' : 'default'))
      .on('pointerenter', (e, d) => { const p = pb.get(String(d[0])); const nm = (p && p.name) || (names && names[d[0]] && names[d[0]][0]) || 'A similar school';
        tip.hidden = false; tip.textContent = nm + ': ' + pct(d[1]) + (p ? (p.g_ach ? ' · Achievement ' + p.g_ach : ' · no Achievement grade yet') + '. Click to open.' : ''); tip.style.left = Math.max(0, Math.min(W - 260, x(d[1]) - 40)) + 'px'; tip.style.top = '-6px'; })
      .on('pointerleave', () => { tip.hidden = true; }).on('click', (e, d) => { if (pb.get(String(d[0]))) { OE.choose(String(d[0])); window.scrollTo(0, 0); } });
    if (animate) dots.attr('cx', mx).style('opacity', 0).transition().duration(650).delay((d, i) => i * 10).ease(d3.easeCubicOut).attr('cx', (d) => x(d[1])).style('opacity', 1);
    else dots.attr('cx', (d) => x(d[1]));
    const sx = x(rec.r);
    const dia = svg.append('path').attr('d', d3.symbol(d3.symbolDiamond, 170)()).style('fill', '#0B1A2E').style('stroke', '#fff').style('stroke-width', 2);
    if (animate) dia.attr('transform', `translate(${mx},58) scale(0.2)`).transition().delay(500).duration(600).ease(d3.easeBackOut).attr('transform', `translate(${sx},58) scale(1)`); else dia.attr('transform', `translate(${sx},58)`);
    svg.append('text').attr('x', sx).attr('y', 96).attr('text-anchor', sx > W - 80 ? 'end' : (sx < 80 ? 'start' : 'middle')).style('font-size', '12px').style('font-weight', 600).style('fill', '#0B1A2E').style('paint-order', 'stroke').style('stroke', '#fff').style('stroke-width', 4).text('This school ' + pct(rec.r));
  }
})();
