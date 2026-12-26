/* Two children, one birthday (/two/). Two places in England; one published average for each at every age (scripts/home/two.py).
   Every sentence is worked out from the two places' own figures: a figure is rounded once, and a gap is taken from the stored
   values and rounded once. No cause is claimed, no single school is named, and nothing is sent: the pair is in the address. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const rd = (x, d) => { const p = 10 ** (d || 0); return Math.sign(x) * Math.round(Math.abs(x) * p + 1e-9) / p; };
  const pc = (x) => rd(x, 1).toFixed(1) + '%', money = (x) => '£' + Math.round(x).toLocaleString('en-GB');
  const pts = (g) => g + (g === 1 ? ' point' : ' points');
  const has = (p, k) => p[k] !== undefined;
  let D, A, B;

  // ---------- each age: what is counted, how it is drawn, and the sentence for this pair ----------
  // hi and lo are the two places in order of the figure; g is the gap in whole points; under 1.5 points is called about the same
  const share = (k, level, ahead) => () => { const d = A[k] - B[k], g = Math.round(Math.abs(d)); return Math.abs(d) < 1.5 ? level(rd((A[k] + B[k]) / 2)) : ahead(d > 0 ? A.n : B.n, d > 0 ? B.n : A.n, g); };
  const AGES = [
    {age: 'Birth', w: 1, sub: 'and the years after', k: 'low', of: 'children in 100', head: share('low', () => 'About as many children grow up on a low income in both places', (h, l, g) => `More children grow up on a low income in ${h}, by ${pts(g)}`),
      m: 'Children under 16 in families with a low income for the year, before housing costs.', src: 'DWP, Children in low income families, 2024/25', row: 'Children in low-income families'},
    {age: '5', sub: 'the end of Reception', k: 'eyfs', of: 'children in 100', head: share('eyfs', () => 'At five, there is almost nothing between them', (h, l, g) => `At five, ${h} is ${pts(g)} ahead`),
      m: 'Children with a good level of development: talking, reading, writing, number, and getting on with others.', src: 'DfE, Early years foundation stage profile, 2025/26', row: 'Good level of development at 5'},
    {age: '6', sub: 'the end of Year 1', k: 'phonics', of: 'children in 100', head: share('phonics', () => 'As they learn to read, they are about level', (h, l, g) => `More children in ${h} can read the words in the phonics check, by ${pts(g)}`),
      m: 'Children who met the expected standard in the phonics screening check in Year 1.', src: 'DfE, Phonics screening check, 2025/26', row: 'Phonics standard at 6'},
    {age: '9', sub: 'the end of Year 4', k: 'tables', draw: 'q', of: 'right out of 25, on average', fmt: (x) => rd(x, 1).toFixed(1),
      head: () => { const d = rd(A.tables - B.tables, 1), g = Math.abs(d); return g < 0.3 ? 'Twenty-five times tables questions, and about the same score' : `Children in ${d > 0 ? A.n : B.n} get ${g.toFixed(1)} more times tables right, out of 25`; },
      m: 'The average score in the multiplication tables check.', src: 'DfE, Multiplication tables check, 2025/26', row: 'Times tables score at 9, out of 25'},
    {age: '11', sub: 'the end of primary school', k: 'ks2', of: 'children in 100', head: share('ks2', () => 'They leave primary school about level', (h, l, g) => `They leave primary school with ${h} ${pts(g)} ahead`),
      m: 'Children who met the expected standard in reading, writing and mathematics.', src: 'DfE, Key stage 2 attainment, 2025/26 revised', row: 'Reading, writing and maths at 11'},
    {age: '11–16', w: 1, sub: 'secondary school', k: 'pa', of: 'pupils in 100', head: share('pa', () => 'About as many pupils miss a tenth of school in both', (h, l, g) => `More pupils miss a tenth of school in ${h}, by ${pts(g)}`),
      m: 'Secondary pupils who missed 10% or more of their possible sessions.', src: 'DfE, Pupil absence in schools, autumn and spring 2025/26', row: 'Missed a tenth of secondary school'},
    {age: '16', sub: 'GCSEs', k: 'gcse', of: 'pupils in 100', head: share('gcse', () => 'At 16, there is little between them', (h, l, g) => `At 16, ${h} is ${pts(g)} ahead`),
      m: 'Pupils with a grade 5 or above in both English and mathematics.', src: 'DfE, Key stage 4 performance, 2025/26 provisional', row: 'Grade 5 in English and maths at 16'},
    {age: '21', sub: 'five years after Year 11', k: 'uni', of: 'in 100', head: share('uni', () => 'Five years on, as many are at university or college on a higher course', (h, l, g) => `Five years on, more from ${h} are in higher education, by ${pts(g)}`),
      m: 'Those who left Year 11 in a state-funded mainstream school there in 2018/19 and were in higher education in 2023/24. Wherever they now live, they are counted in the place they went to school.', src: 'DfE, Longer term destinations, 2023/24', row: 'In higher education five years after Year 11'},
    {age: 'Work', w: 1, sub: 'a year’s pay', k: 'pay', draw: 'pay', of: 'a year, full time. A dot is £1,000', fmt: money,
      head: () => { const d = A.pay - B.pay; return Math.abs(d) < 750 ? 'Full-time pay is about the same in both' : `Full-time pay is ${money(Math.round(Math.abs(d) / 100) * 100)} a year higher in ${d > 0 ? A.n : B.n}`; },
      m: 'The middle yearly pay of full-time employees who live there now, of any age, wherever they grew up.', src: 'ONS, Annual Survey of Hours and Earnings, 2026 provisional', row: 'Full-time pay a year'},
    {age: 'Home', w: 1, sub: 'a place to live', k: 'house', draw: 'house', of: 'years of full-time pay. A square is a year', fmt: (x) => rd(x, 1).toFixed(1),
      head: () => { const d = A.house - B.house, g = rd(Math.abs(d), 1); return g < 0.3 ? 'A home costs about as many years of pay in both' : `A home costs ${g.toFixed(1)} more years of pay in ${d > 0 ? A.n : B.n}`; },
      m: 'The middle price of a home sold there, in years of the middle full-time pay of the people who live there.', src: 'ONS, House price to residence-based earnings ratio, 2025', row: 'Price of a home in years of pay'},
    {age: 'A life', w: 1, sub: 'how long', k: 'lf', draw: 'life', of: '', head: () => { const f = A.lf - B.lf, m = A.lm - B.lm, y = (x) => { const t = rd(Math.abs(x), 1).toFixed(1); return t + (t === '1.0' ? ' year' : ' years'); };
        if (Math.abs(f) < 0.5 && Math.abs(m) < 0.5) return 'And life expectancy is about the same in both';
        return f * m > 0 ? `Life expectancy is longer in ${f > 0 ? A.n : B.n}: by ${y(f)} for a girl and ${y(m)} for a boy` : 'Life expectancy differs one way for girls and the other for boys'; },
      m: 'Life expectancy at birth, for girls and for boys. A dot is a year; the paler ones are the years between the two.', src: 'ONS life expectancy at birth, through DHSC Fingertips, 2025', row: 'Life expectancy, girls'}
  ];

  // ---------- units: everything is counted in marks you could count yourself ----------
  function units(a, p) {
    const v = p[a.k]; let cols = 10, n = 100, on, shape = 'c', half = 0;
    if (a.draw === 'q') { cols = 5; n = 25; on = Math.round(v); } else if (a.draw === 'pay') { on = Math.round(v / 1000); n = Math.max(60, Math.ceil(on / 10) * 10); }
    else if (a.draw === 'house') { cols = 5; n = Math.ceil(Math.max(A.house, B.house) / 5) * 5; shape = 'r'; on = v; }
    else if (a.draw === 'life') { on = Math.round(p.lm); half = Math.round(p.lf); } else on = Math.round(v);
    const s = 100 / cols * (cols === 5 ? .62 : 1), W = s * cols, H = s * Math.ceil(n / cols); let o = '';
    for (let i = 0; i < n; i++) { const x = (i % cols) * s, y = Math.floor(i / cols) * s, c = i + 1 <= on ? 'on' : half > i ? 'on hf' : '';
      if (shape === 'r') { o += `<rect x="${x + s * .07}" y="${y + s * .07}" width="${s * .86}" height="${s * .86}"/>`; const f = Math.min(1, Math.max(0, on - i)); if (f > .02) o += `<rect class="on" style="--i:${i * 5}" x="${x + s * .07}" y="${y + s * .07}" width="${(s * .86 * f).toFixed(2)}" height="${s * .86}"/>`; }
      else o += `<circle${c ? ` class="${c}" style="--i:${i}"` : ''} cx="${(x + s / 2).toFixed(2)}" cy="${(y + s / 2).toFixed(2)}" r="${(s * .39).toFixed(2)}"/>`; }
    return `<svg viewBox="0 0 100 ${H.toFixed(1)}" aria-hidden="true"${cols === 5 ? ' style="max-width:230px"' : ''}><g transform="translate(0 0)">${o}</g></svg>`;
  }
  const show = (a, p) => a.draw === 'life' ? `${rd(p.lf, 1).toFixed(1)} <span style="font-size:.6em">and</span> ${rd(p.lm, 1).toFixed(1)}` : a.fmt ? a.fmt(p[a.k]) : Math.round(p[a.k]);
  function side(a, p, c) {
    const h = `<div class="tw-p ${c}"><h3>${esc(p.n)}</h3>`;
    if (!has(p, a.k)) return h + `<p class="tw-none">No figure is published for ${esc(p.n)}. ${a.k === 'uni' ? 'Its council was formed after these pupils left school.' : ''}</p></div>`;
    return h + `<p class="tw-v${a.draw === 'life' ? ' l' : ''}">${show(a, p)}</p><p class="tw-u">${a.draw === 'life' ? 'years, a girl and a boy' : a.of + (a.fmt ? '' : `<br>${pc(p[a.k])}`)}</p>${units(a, p)}</div>`;
  }
  function life() {
    $('tw-life').innerHTML = AGES.map((a) => { const ok = has(A, a.k) && has(B, a.k), e = D.eng, en = a.draw === 'life' ? `${rd(e.lf, 1).toFixed(1)} and ${rd(e.lm, 1).toFixed(1)} years` : a.fmt ? a.fmt(e[a.k]) : pc(e[a.k]);
      return `<section class="tw-age"><div class="tw-n${a.w ? ' w' : ''}">${a.age}<small>${a.sub}</small></div><div class="tw-card tw-wait"><h2>${esc(ok ? a.head() : a.row)}</h2><p class="m">${a.m}</p><div class="tw-pair">${side(a, A, 'a')}${side(a, B, 'b')}</div><p class="tw-note">England: ${en}. ${a.src}.</p></div></section>`; }).join('');
    const cards = document.querySelectorAll('.tw-card'), on = (c) => c.classList.remove('tw-wait');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion:reduce)').matches) { cards.forEach(on); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { on(e.target); io.unobserve(e.target); } }), {threshold: .3}); cards.forEach((c) => io.observe(c));
  }

  // ---------- the two threads in the header: the five shares that count children reaching something ----------
  const MILE = [['eyfs', '5'], ['phonics', '6'], ['ks2', '11'], ['gcse', '16'], ['uni', '21']];
  function thread() {
    const el = $('tw-thread'), W = Math.max(320, el.clientWidth || 1000), sm = W < 640, H = sm ? 210 : 270, l = 8, r = sm ? 50 : 74, t = 24, b = 30;
    const x = (i) => l + (W - l - r) * i / MILE.length, ms = MILE.map((m, i) => ({k: m[0], age: m[1], x: x(i + 1)})), vs = ms.flatMap((m) => [A[m.k], B[m.k]]).filter((v) => v !== undefined);
    const lo = Math.max(0, Math.min(...vs) - 6), hi = Math.min(100, Math.max(...vs) + 6), y = (v) => t + (H - t - b) * (hi - v) / (hi - lo);
    const y0 = y((A.eyfs + B.eyfs) / 2), line = (p) => 'M' + l + ' ' + y0.toFixed(1) + ms.filter((m) => has(p, m.k)).map((m) => 'L' + m.x.toFixed(1) + ' ' + y(p[m.k]).toFixed(1)).join('');
    let o = `<path class="ln la" pathLength="1" stroke="#F5F1E8" d="${line(A)}"/><path class="ln" pathLength="1" stroke="#C9A24B" d="${line(B)}"/><circle cx="${l}" cy="${y0}" r="6" fill="#F5F1E8"/><text x="0" y="${H - 6}">Born</text>`;
    ms.forEach((m) => { o += `<text x="${m.x}" y="${H - 6}" text-anchor="middle">${m.age}</text>`; [[A, '#F5F1E8'], [B, '#C9A24B']].forEach(([p, c]) => { if (has(p, m.k)) o += `<circle cx="${m.x}" cy="${y(p[m.k])}" r="4.5" fill="${c}"/>`; }); });
    const e = ms.filter((m) => has(A, m.k) && has(B, m.k)).pop(); if (e) { let ya = y(A[e.k]), yb = y(B[e.k]); if (Math.abs(ya - yb) < 18) { const m = (ya + yb) / 2, up = ya <= yb ? -9 : 9; ya = m + up; yb = m - up; } o += `<text class="pa" x="${e.x + 12}" y="${ya + 5}">${Math.round(A[e.k])}%</text><text class="pb" x="${e.x + 12}" y="${yb + 5}">${Math.round(B[e.k])}%</text>`; }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(MILE.map((m) => `Age ${m[1]}: ${A.n} ${has(A, m[0]) ? pc(A[m[0]]) : 'not published'}, ${B.n} ${has(B, m[0]) ? pc(B[m[0]]) : 'not published'}`).join('. '))}">${o}</svg><figcaption>The share reaching each milestone: early development, phonics, primary school standard, grade 5s, higher education. Each is a different measure, so follow the space between the lines and not their slope.</figcaption>`;
  }
  function summary() {
    const w = (d, at) => Math.abs(d) < 1.5 ? `about level ${at}` : `${pts(Math.round(Math.abs(d)))} apart ${at}`, u = has(A, 'uni') && has(B, 'uni');
    const f = A.eyfs - B.eyfs, g = A.gcse - B.gcse, h = u ? A.uni - B.uni : null, e = (d) => d > 0 ? A.n : B.n;
    let s = `By the published averages, children in these places are ${w(f, 'at five')}, ${w(g, 'at 16')}${u ? ` and ${w(h, 'at 21')}` : ''}.`;
    const last = u ? h : g; if (Math.abs(f) >= 1.5 && Math.abs(last) >= 1.5 && f * last < 0) s += ` ${e(f)} starts ahead; ${e(last)} finishes ahead.`;
    else if (Math.abs(last) >= 1.5) s += ` ${e(last)} finishes ahead.`;
    $('tw-sum').textContent = s;
  }

  // ---------- the turn: the gap between the places beside the gap inside each ----------
  function turn() {
    const ks = [['eyfs', 'At 5', 'good development'], ['ks2', 'At 11', 'primary standard'], ['gcse', 'At 16', 'grade 5s'], ['uni', 'At 21', 'higher education']];
    const el = $('tw-turn'), ga = A.gcse - A.gcse_f, gb = B.gcse - B.gcse_f, bt = Math.abs(A.gcse - B.gcse), hiF = A.gcse_f > B.gcse_f ? A : B, loF = hiF === A ? B : A;
    let h, m;
    if (!has(A, 'gcse_f') || !has(B, 'gcse_f')) { h = 'The same birthday, on free school meals'; m = ''; }
    else {
      const wide = Math.max(ga, gb), W2 = ga >= gb ? A : B;
      h = hiF.gcse_f - loF.gcse >= 1.5 ? `On free school meals in ${hiF.n}, and ahead of the average in ${loF.n}` : wide - bt >= 1.5 ? `The wider gap is inside ${W2.n}, not between the two places` : bt - wide >= 1.5 ? 'The gap between the places is wider than the gap inside either' : 'The gap between the places is about as wide as the gap inside them';
      m = `Now suppose both children are on free school meals. At 16, ${Math.round(A.gcse_f)} in 100 of them get grade 5s in ${A.n} and ${Math.round(B.gcse_f)} in 100 in ${B.n}. Among all pupils it is ${Math.round(A.gcse)} and ${Math.round(B.gcse)}. So the places are ${pts(Math.round(bt))} apart; inside ${A.n} the distance from free school meals to the average is ${pts(Math.round(ga))}, and inside ${B.n} ${Math.round(gb)}.`;
    }
    el.innerHTML = `<div><h2>${esc(h)}</h2><p class="m">${esc(m)}</p><p class="tw-key"><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="#fff" stroke="#33405A" stroke-width="2.4"/></svg>Free school meals</span><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#33405A"/></svg>All children</span></p><div class="tw-gap" id="tw-gap"></div><p class="tw-note">Shares of children, from the same sources as above. At 21 the hollow mark is the DfE’s disadvantaged group, which includes children eligible for free school meals at any time in the six years before they left Year 11. All children includes those on free school meals.</p></div>`;
    const g = $('tw-gap'), W = Math.max(300, g.clientWidth), sm = W < 620, l = sm ? 0 : 290, r = 26, rh = sm ? 92 : 78, x = (v) => l + 10 + (W - l - r - 10) * v / 100; let o = '', y = 26;
    for (let v = 0; v <= 100; v += 25) o += `<line x1="${x(v)}" x2="${x(v)}" y1="22" y2="${26 + rh * ks.length}" stroke="#E3E6EB"/><text class="ax" x="${x(v)}" y="13" text-anchor="middle">${v}%</text>`;
    ks.forEach(([k, t, s]) => { o += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#D8DDE5"/>`; o += sm ? `<text class="h" x="0" y="${y + 20}">${t}, ${s}</text>` : `<text class="h" x="0" y="${y + 34}">${t}</text><text x="0" y="${y + 53}">${s}</text>`;
      [[A, '#0B1A2E'], [B, '#A67C1E']].forEach(([p, c], i) => { const yy = y + (sm ? 42 : 27) + i * 26; if (!sm) o += `<text x="${l - 8}" y="${yy + 5}" text-anchor="end">${esc(p.n.length > 22 ? p.n.slice(0, 21) + '…' : p.n)}</text>`;
        if (has(p, k) && has(p, k + '_f')) o += `<g><title>${esc(p.n)}: free school meals ${pc(p[k + '_f'])}, all ${pc(p[k])}</title><line x1="${x(p[k + '_f'])}" x2="${x(p[k])}" y1="${yy}" y2="${yy}" stroke="${c}" stroke-width="3"/><circle cx="${x(p[k + '_f'])}" cy="${yy}" r="6" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="${x(p[k])}" cy="${yy}" r="7" fill="${c}"/></g><text x="${x(Math.max(p[k], p[k + '_f'])) + 13}" y="${yy + 5}">${Math.round(p[k])}</text><text x="${x(Math.min(p[k], p[k + '_f'])) - 12}" y="${yy + 5}" text-anchor="end">${Math.round(p[k + '_f'])}</text>`;
        else o += `<text x="${x(2)}" y="${yy + 5}">not published</text>`; }); y += rh; });
    g.innerHTML = `<svg viewBox="0 0 ${W} ${y + 2}" role="img" aria-label="${esc(ks.map(([k, t, s]) => `${t}, ${s}: ` + [A, B].map((p) => has(p, k) && has(p, k + '_f') ? `${p.n} free school meals ${pc(p[k + '_f'])}, all ${pc(p[k])}` : `${p.n} not published`).join('; ')).join('. '))}">${o}</svg>` + (sm ? `<p class="tw-key" style="margin-top:8px"><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#0B1A2E"/></svg>${esc(A.n)}</span><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#A67C1E"/></svg>${esc(B.n)}</span></p>` : '');
  }
  function how() {
    const f = (a, p) => !has(p, a.k) ? 'not published' : a.fmt ? a.fmt(p[a.k]) : a.k === 'lf' ? rd(p.lf, 1).toFixed(1) : pc(p[a.k]);
    const fr = AGES.concat([{k: 'lm', row: 'Life expectancy, boys', fmt: (x) => rd(x, 1).toFixed(1)}]).concat(AGES.filter((a) => a.k + '_f' in D.eng).map((a) => ({k: a.k + '_f', fmt: a.fmt, row: a.row + (a.k === 'uni' ? ' (disadvantaged)' : ' (free school meals)')})));
    $('tw-how').innerHTML = `<div><h2>What this is, and isn’t</h2><p>These are averages for two places, taken at about the same time from different age groups: today’s five-year-olds, today’s 16-year-olds, today’s workers. They are placed in order to make one life. No one child has been followed, and none of this says what will happen to a child born now.</p><p>Families move, so the adults earning in a place are often not the children who grew up there. Places also differ in who lives in them, and these figures do not say why one is ahead of another.</p><h3>How the sentences are written</h3><p>A figure is rounded once, and a gap is worked out before rounding, so it can differ by one from the two figures shown. Two shares within 1.5 points of each other are called about the same. Any share resting on fewer than 10 children is left out. The Isles of Scilly and the City of London are too small to include.</p><details><summary>The same figures as a table</summary><div class="tw-tw"><table><thead><tr><th>Measure</th><th>${esc(A.n)}</th><th>${esc(B.n)}</th><th>England</th></tr></thead><tbody>${fr.map((a) => `<tr><td>${a.row}</td><td>${f(a, A)}</td><td>${f(a, B)}</td><td>${f(a, D.eng)}</td></tr>`).join('')}</tbody></table></div></details><p class="tw-note">All sources are published under the Open Government Licence v3.0. England’s figure at 21 is every local authority in the same file added together.</p></div>`;
  }

  function draw(first) {
    const u = new URL(location.href); u.searchParams.set('a', A.c); u.searchParams.set('b', B.c); if (!first) history.replaceState(null, '', u);
    $('tw-a').value = A.c; $('tw-b').value = B.c; summary(); thread(); life(); turn(); how();
    const h = $('tw-thread'); h.parentNode.classList.remove('tw-go'); void h.offsetWidth; h.parentNode.classList.add('tw-go');
  }
  fetch('/assets/home/two.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    D = d; const by = {}; D.la.forEach((p) => { by[p.c] = p; }); const q = new URLSearchParams(location.search);
    A = by[q.get('a')] || by.E06000052; B = by[q.get('b')] || by.E09000025; if (A === B) B = by[A.c === 'E09000025' ? 'E06000052' : 'E09000025'];
    const op = D.la.map((p) => `<option value="${p.c}">${esc(p.n)}</option>`).join(''); $('tw-a').innerHTML = op; $('tw-b').innerHTML = op;
    const pick = (w) => (e) => { const p = by[e.target.value]; if (w === 'a') { if (p === B) B = A; A = p; } else { if (p === A) A = B; B = p; } draw(); };
    $('tw-a').addEventListener('change', pick('a')); $('tw-b').addEventListener('change', pick('b'));
    $('tw-any').addEventListener('click', () => { const n = D.la.length, i = Math.floor(Math.random() * n); let j = Math.floor(Math.random() * (n - 1)); if (j >= i) j++; A = D.la[i]; B = D.la[j]; draw(); });
    document.querySelector('.tw').classList.add('tw-on'); draw(true); let w = innerWidth, t; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => { thread(); turn(); }, 150); });
  }).catch(() => { document.querySelector('.tw').classList.add('tw-on'); $('tw-sum').textContent = 'The figures did not load. Check the connection and try again.'; });
})();
