/* Two children, one birthday (/two/). Two neighbourhoods in England and the schools near each (scripts/home/two.py). Every sentence is
   worked out from the pair's own figures: a figure is rounded once, and a gap is taken from the stored values and rounded once. No
   cause is claimed. A postcode typed here is looked up in a file fetched by its first half only; the address keeps the
   neighbourhoods and never the postcode. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const rd = (x, d) => { const p = 10 ** (d || 0); return Math.sign(x) * Math.round(Math.abs(x) * p + 1e-9) / p; };
  const pc = (x) => rd(x, 1).toFixed(1) + '%', money = (x) => '£' + Math.round(x).toLocaleString('en-GB');
  const pts = (g) => g + (g === 1 ? ' point' : ' points');
  const has = (p, k) => p[k] !== undefined;
  let E, A, B, list = null;

  // ---------- each age: what is counted, how it is drawn, and the sentence for this pair ----------
  // t is how close two shares must be to be called about the same: wider where few pupils stand behind them
  const share = (k, t, level, ahead) => () => { const d = A[k] - B[k], g = Math.round(Math.abs(d)); return Math.abs(d) < t ? level : ahead(d > 0 ? A.t : B.t, d > 0 ? B.t : A.t, g); };
  const area = (k, t, level, ahead) => () => { const d = A[k] - B[k]; return Math.abs(d) < t ? level : ahead((d > 0 ? A : B)[k === 'gld' ? 'dn' : 'ln'], k === 'mtc' ? rd(Math.abs(d), 1).toFixed(1) : Math.round(Math.abs(d))); };
  const wide = (k) => Math.hypot(A[k + '_ci'] || 0, B[k + '_ci'] || 0);
  const same = (k) => A[k].sch.map((x) => x[0]).sort().join() === B[k].sch.map((x) => x[0]).sort().join();
  const NEAR = {p: 'the five primary schools nearest', s: 'the three secondary schools nearest'};
  const near = (k, f) => () => same(k) ? (k === 'p' ? 'The same five primary schools are nearest to both' : 'The same three secondary schools are nearest to both') : f();
  const AGES = [
    {age: 'Birth', w: 1, sub: 'and the years after', k: 'low', of: 'children in 100', head: share('low', 1.5, 'About as many children are in low-income families in both', (h, l, g) => `More children around ${h} are in low-income families, by ${pts(g)}`),
      m: 'Children under 16 who live there in families on a low income, counted after housing costs.', src: 'MHCLG, English Indices of Deprivation 2025 (income deprivation affecting children)', row: 'Children in low-income families'},
    {age: '4', sub: 'starting school', k: 'pf', at: 'p', of: 'pupils in 100', head: near('p', share('pf', 3, 'They start school among much the same mix of children', (h, l, g) => `More classmates near ${h} are on free school meals, by ${pts(g)}`)),
      m: 'Pupils on free school meals in the five primary schools nearest, taken together.', src: 'DfE, school performance tables, 2025/26', row: 'Free school meals, nearest primaries'},
    {age: '5', sub: 'the end of reception', k: 'gld', area: 'ld', an: 'dn', tag: 'Whole council district, not the neighbourhood', of: 'children in 100', head: area('gld', 3, 'At 5, the two districts are about level', (h, g) => `At 5, more children across ${h} are at a good level of development, by ${pts(g)}`),
      m: 'Children at a good level of development at the end of reception, judged by their teachers.', src: 'DfE, Early years foundation stage profile, 2025/26', row: 'Good level of development at 5'},
    {age: '6', sub: 'the phonics check', k: 'ph', area: 'la', an: 'ln', tag: 'Whole council area, not the neighbourhood', of: 'children in 100', head: area('ph', 3, 'In the phonics check, the two council areas are about level', (h, g) => `More children across ${h} meet the phonics standard, by ${pts(g)}`),
      m: 'Children who met the expected standard in the phonics screening check in year 1.', src: 'DfE, Phonics screening check attainment, 2025/26', row: 'Phonics standard in year 1'},
    {age: '9', sub: 'times tables', k: 'mtc', area: 'la', an: 'ln', tag: 'Whole council area, not the neighbourhood', draw: 'q', of: 'marks out of 25', fmt: (x) => rd(x, 1).toFixed(1), head: area('mtc', .5, 'In the times tables check, the two council areas are about level', (h, g) => `Children across ${h} average ${g} ${g === '1.0' ? 'mark' : 'marks'} more in the times tables check`),
      m: 'The average mark in the multiplication tables check, taken in year 4.', src: 'DfE, Multiplication tables check attainment, 2025/26', row: 'Times tables check, average mark out of 25'},
    {age: '11', sub: 'the end of primary school', k: 'pr', at: 'p', of: 'pupils in 100', head: near('p', share('pr', 5, 'At 11, the schools near them are about level', (h, l, g) => `At 11, the schools near ${h} are ${pts(g)} ahead`)),
      m: 'Pupils who met the expected standard in reading, writing and mathematics in the five primary schools nearest.', src: 'DfE, Key stage 2 attainment, 2025/26 revised', row: 'Reading, writing and maths at 11, nearest primaries'},
    {age: '11–16', w: 1, sub: 'secondary school', k: 'spa', at: 's', of: 'pupils in 100', head: near('s', share('spa', 2, 'About as many pupils miss a tenth of school near both', (h, l, g) => `More pupils miss a tenth of school near ${h}, by ${pts(g)}`)),
      m: 'Pupils who missed 10% or more of their possible sessions in the three secondary schools nearest.', src: 'DfE, Pupil absence in schools, autumn and spring 2025/26', row: 'Missed a tenth of school, nearest secondaries'},
    {age: '11–16', w: 1, sub: 'teacher turnover', k: 'sto', at: 's', of: 'teachers in 100', head: near('s', share('sto', 3, 'Teacher turnover is about the same in the schools near both', (h, l, g) => `Teacher turnover is higher in the schools near ${h}, by ${pts(g)}`)),
      m: 'Teachers in the three secondary schools nearest who had left their school a year later, whatever the reason. Three years are taken together, the latest from November 2024 to November 2025.', src: 'DfE, School workforce in England, June 2026',
      more: () => { const w = (p) => `${pc(p.sto - p.slv)} moved to another state school and ${pc(p.slv)} left state schools, which includes retiring`; return `${same('s') ? `Near both, ${w(A)}` : `Near ${esc(A.t)}, ${w(A)}. Near ${esc(B.t)}, it was ${pc(B.sto - B.slv)} and ${pc(B.slv)}`}.</p><p class="tw-note">Whether they are teaching their own subject is published for England only: teachers with a relevant qualification beyond A level taught ${Math.round(E.hours.English)}% of English hours, ${Math.round(E.hours.Mathematics)}% of mathematics and ${Math.round(E.hours.Physics)}% of physics in 2025/26, counting qualified teachers.`; }, row: 'Teachers who left within a year, nearest secondaries'},
    {age: '16', sub: 'GCSEs', k: 'sr', at: 's', of: 'pupils in 100', head: near('s', share('sr', 3, 'At 16, the schools near them are about level', (h, l, g) => `At 16, the schools near ${h} are ${pts(g)} ahead`)),
      m: 'Pupils with a grade 5 or above in both English and mathematics in the three secondary schools nearest.', src: 'DfE, Key stage 4 performance, 2025/26 provisional', row: 'Grade 5 in English and maths, nearest secondaries'},
    {age: '18', sub: 'or 19', k: 'he', of: 'young people in 100', head: share('he', 4, 'About as many go on to university or other higher education', (h, l, g) => `More from ${h} go on to higher education, by ${pts(g)}`),
      m: 'State school pupils living there who went into higher education at 18 or 19. This is the oldest figure here: they sat their GCSEs between 2010 and 2014.', src: 'Office for Students, TUNDRA, 2019', noeng: 1, row: 'In higher education at 18 or 19'},
    {age: 'Income', w: 1, sub: 'a year', k: 'inc', draw: 'pay', of: 'a year. A dot is £1,000', fmt: (x) => money(Math.round(x / 100) * 100),
      head: () => { const d = A.inc - B.inc; return Math.abs(d) < wide('inc') ? 'Household incomes are too close to tell apart' : `Households around ${d > 0 ? A.t : B.t} have about ${money(Math.round(Math.abs(d) / 1000) * 1000)} a year more`; },
      m: 'The average income of households there after tax, adjusted for how many people share it and before housing costs. It is an ONS estimate, give or take about a tenth.', src: 'ONS, Income estimates for small areas, 2022/23', eng: () => `The middle neighbourhood in England: ${money(Math.round(E.inc_mid / 100) * 100)}`, row: 'Household income a year, after tax'},
    {age: 'Home', w: 1, sub: 'a place to live', k: 'price', draw: 'house', of: 'A square is £25,000', fmt: (x) => money(Math.round(x / 500) * 500),
      head: () => { const d = A.price - B.price; return Math.abs(d) < 0.05 * Math.min(A.price, B.price) ? 'A home costs about the same in both' : `A home around ${d > 0 ? A.t : B.t} costs ${money(Math.round(Math.abs(d) / 1000) * 1000)} more`; },
      m: 'The middle price of homes sold there in the year to March 2026.', src: 'ONS, Median house prices by middle layer super output area, September 2026', eng: () => `The middle neighbourhood in England: ${money(Math.round(E.price_mid / 500) * 500)}`, row: 'Price of a home'},
    {age: 'A life', w: 1, sub: 'how long', k: 'lf', draw: 'life', of: '', head: () => { const f = A.lf - B.lf, m = A.lm - B.lm, y = (x) => { const t = rd(Math.abs(x), 1).toFixed(1); return t + (t === '1.0' ? ' year' : ' years'); }, cf = Math.abs(f) >= wide('lf'), cm = Math.abs(m) >= wide('lm'), w = (x) => x > 0 ? A.t : B.t;
        if (!cf && !cm) return 'Life expectancy is too close to tell apart';
        if (cf && cm) return f * m > 0 ? `Life expectancy is longer around ${w(f)}: by ${y(f)} for a girl and ${y(m)} for a boy` : 'Life expectancy differs one way for girls and the other for boys';
        return cf ? `A girl’s life expectancy is ${y(f)} longer around ${w(f)}` : `A boy’s life expectancy is ${y(m)} longer around ${w(m)}`; },
      m: 'Life expectancy at birth, for girls and for boys. A dot is a year; the paler ones are the years between the two.', src: 'DHSC Fingertips, from ONS and NHS data, 2019 to 2023', row: 'Life expectancy, girls'}
  ];

  const ages = () => AGES.filter((a) => !a.area || A[a.area] !== B[a.area]);

  // ---------- units: everything is counted in marks you could count yourself ----------
  const KID = 'M5 .7a1.75 1.75 0 1 1 0 3.5a1.75 1.75 0 1 1 0-3.5zM2.1 9.3V7.1a2.9 2.4 0 0 1 5.8 0v2.2z';
  function units(a, p) {
    const v = p[a.k]; let cols = 10, n = 100, on, shape = 'c', half = 0;
    if (a.draw === 'q') { cols = 5; n = 25; on = Math.round(v); } else if (a.draw === 'pay') { on = Math.round(v / 1000); n = Math.ceil(Math.max(A.inc, B.inc) / 1e4) * 10; }
    else if (a.draw === 'house') { cols = 5; const U = Math.max(A.price, B.price) > 1.5e6 ? 1e5 : 25000; cols = 10; n = Math.ceil(Math.max(A.price, B.price) / U / 10) * 10; shape = 'r'; on = v / U; }
    else if (a.draw === 'life') { on = Math.round(p.lm); half = Math.round(p.lf); } else on = Math.round(v);
    const s = 100 / cols * (cols === 5 ? .62 : 1), W = s * cols, H = s * Math.ceil(n / cols); let o = '';
    for (let i = 0; i < n; i++) { const x = (i % cols) * s, y = Math.floor(i / cols) * s, c = i + 1 <= on ? 'on' : half > i ? 'on hf' : '';
      if (shape === 'r') { o += `<rect x="${x + s * .07}" y="${y + s * .07}" width="${s * .86}" height="${s * .86}"/>`; const f = Math.min(1, Math.max(0, on - i)); if (f > .02) o += `<rect class="on" style="--i:${i * 5}" x="${x + s * .07}" y="${y + s * .07}" width="${(s * .86 * f).toFixed(2)}" height="${s * .86}"/>`; }
      else if (!a.draw) o += `<path${c ? ` class="${c}" style="--i:${i}"` : ''} transform="translate(${x} ${y})" d="${KID}"/>`;
      else o += `<circle${c ? ` class="${c}" style="--i:${i}"` : ''} cx="${(x + s / 2).toFixed(2)}" cy="${(y + s / 2).toFixed(2)}" r="${(s * .39).toFixed(2)}"/>`; }
    return `<svg viewBox="0 0 100 ${H.toFixed(1)}" aria-hidden="true"${cols === 5 ? ' style="max-width:230px"' : ''}><g transform="translate(0 0)">${o}</g></svg>`;
  }
  const show = (a, p) => a.draw === 'life' ? `${rd(p.lf, 1).toFixed(1)} <span style="font-size:.6em">and</span> ${rd(p.lm, 1).toFixed(1)}` : a.fmt ? a.fmt(p[a.k]) : Math.round(p[a.k]);
  const unit = (a) => a.draw === 'house' && Math.max(A.price, B.price) > 1.5e6 ? 'A square is £100,000' : a.of;
  function side(a, p, c) {
    const nm = a.area ? 'Across ' + p[a.an] : p.t, h = `<div class="tw-p ${c}"><h3>${esc(nm)}</h3>`;
    if (!has(p, a.k)) return h + `<p class="tw-none">No figure is published for ${esc(a.area ? p[a.an] : p.t)}.${a.k === 'he' ? ' Its boundary has changed since, or too few pupils lived there.' : ''}</p></div>`;
    return h + `<p class="tw-v${a.draw === 'life' ? ' l' : ''}">${show(a, p)}</p><p class="tw-u">${a.draw === 'life' ? 'years, a girl and a boy' : unit(a) + (a.fmt ? '' : `<br>${pc(p[a.k])}`)}</p>${units(a, p)}</div>`;
  }
  const schools = (k) => `<details class="tw-sch"><summary>Which schools</summary><div class="tw-pair">${[[A, 'a'], [B, 'b']].map(([p, c]) => `<div class="tw-p ${c}"><h3>${esc(p.t)}</h3><ul>${p[k].sch.map((x) => `<li><a href="/explorer/school/${x[0]}/">${esc(x[1])}</a></li>`).join('')}</ul><p class="tw-u">All within ${p[k].km} km of the middle of the neighbourhood.${p[k].sel ? ' At least one chooses its pupils by ability.' : ''}</p></div>`).join('')}</div></details>`;
  function life() {
    $('tw-life').innerHTML = ages().map((a) => { const ok = has(A, a.k) && has(B, a.k), en = a.noeng ? '' : a.eng ? a.eng() + '. ' : 'England: ' + (a.draw === 'life' ? `${rd(E.lf, 1).toFixed(1)} and ${rd(E.lm, 1).toFixed(1)} years` : a.fmt ? a.fmt(E[a.k]) : pc(E[a.k])) + '. ';
      return `<section class="tw-age"><div class="tw-n${a.w ? ' w' : ''}">${a.age}<small>${a.sub}</small></div><div class="tw-card tw-wait${a.area ? ' tw-la' : ''}">${a.area ? `<p class="tw-tag">${a.tag}</p>` : ''}<h2>${esc(ok ? a.head() : a.row)}</h2><p class="m">${a.m}</p><div class="tw-pair">${side(a, A, 'a')}${side(a, B, 'b')}</div>${a.at && a.k.slice(-1) === 'r' ? schools(a.at) : ''}<p class="tw-note">${a.more ? a.more() + '</p><p class="tw-note">' : ''}${en}${a.src}.</p></div></section>`; }).join('');
    const cards = document.querySelectorAll('.tw-card'), on = (c) => c.classList.remove('tw-wait');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion:reduce)').matches) { cards.forEach(on); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { on(e.target); io.unobserve(e.target); } }), {threshold: .3}); cards.forEach((c) => io.observe(c));
  }

  // ---------- the two threads in the header: four shares, all counted so that higher is further up ----------
  const MILE = [['home', 'Home'], ['pr', '11'], ['sr', '16'], ['he', '18']];
  function thread() {
    const el = $('tw-thread'), W = Math.max(320, el.clientWidth || 1000), sm = W < 640, H = sm ? 210 : 270, l = 8, r = sm ? 50 : 74, t = 24, b = 30;
    const x = (i) => l + (W - l - r) * i / MILE.length, ms = MILE.map((m, i) => ({k: m[0], age: m[1], x: x(i + 1)})), vs = ms.flatMap((m) => [A[m.k], B[m.k]]).filter((v) => v !== undefined);
    const lo = Math.max(0, Math.min(...vs) - 6), hi = Math.min(100, Math.max(...vs) + 6), y = (v) => t + (H - t - b) * (hi - v) / (hi - lo);
    const y0 = y((A.home + B.home) / 2), line = (p) => 'M' + l + ' ' + y0.toFixed(1) + ms.filter((m) => has(p, m.k)).map((m) => 'L' + m.x.toFixed(1) + ' ' + y(p[m.k]).toFixed(1)).join('');
    let o = `<path class="ln la" pathLength="1" stroke="#F5F1E8" d="${line(A)}"/><path class="ln" pathLength="1" stroke="#C9A24B" d="${line(B)}"/><circle cx="${l}" cy="${y0}" r="6" fill="#F5F1E8"/><text x="0" y="${H - 6}">Born</text>`;
    ms.forEach((m) => { o += `<text x="${m.x}" y="${H - 6}" text-anchor="middle">${m.age}</text>`; [[A, '#F5F1E8'], [B, '#C9A24B']].forEach(([p, c]) => { if (has(p, m.k)) o += `<circle cx="${m.x}" cy="${y(p[m.k])}" r="4.5" fill="${c}"/>`; }); });
    const e = ms.filter((m) => has(A, m.k) && has(B, m.k)).pop(); if (e) { let ya = y(A[e.k]), yb = y(B[e.k]); if (Math.abs(ya - yb) < 18) { const m = (ya + yb) / 2, up = ya <= yb ? -9 : 9; ya = m + up; yb = m - up; } o += `<text class="pa" x="${e.x + 12}" y="${ya + 5}">${Math.round(A[e.k])}%</text><text class="pb" x="${e.x + 12}" y="${yb + 5}">${Math.round(B[e.k])}%</text>`; }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(MILE.map((m) => `${m[1]}: ${A.t} ${has(A, m[0]) ? pc(A[m[0]]) : 'not published'}, ${B.t} ${has(B, m[0]) ? pc(B[m[0]]) : 'not published'}`).join('. '))}">${o}</svg><figcaption>Children not in low-income families; then the share reaching the standard at 11, grade 5s at 16 and higher education at 18 or 19. Each is a different measure, so follow the space between the lines and not their slope.</figcaption>`;
  }
  function summary() {
    const km = Math.hypot(A.x - B.x, A.y - B.y) / 1000, mi = km / 1.609, far = mi < 1 ? 'less than a mile' : mi < 1.5 ? 'about a mile' : `about ${Math.round(mi)} miles`;
    const w = (d, t) => Math.abs(d) < t ? 'about level' : `${pts(Math.round(Math.abs(d)))} apart`, same2 = same('p') && same('s'), g = A.sr - B.sr, h = has(A, 'he') && has(B, 'he') ? A.he - B.he : null;
    let s = `Same birthday, ${far} apart${A.d === B.d ? ` in ${A.d}` : ''}. `;
    s += same2 ? 'The same schools are nearest to both.' : `The schools near them are ${w(A.pr - B.pr, 5)} at 11 and ${w(g, 3)} at 16.`;
    if (h !== null && Math.abs(h) >= 4) s += ` ${Math.round(Math.max(A.he, B.he))} in 100 young people from ${h > 0 ? A.t : B.t} went on to higher education, and ${Math.round(Math.min(A.he, B.he))} in 100 from ${h > 0 ? B.t : A.t}.`;
    $('tw-sum').textContent = s;
  }

  // ---------- the turn: the schools near each, beside the schools elsewhere with intakes like theirs ----------
  function turn() {
    const el = $('tw-turn'), g = A.sr - B.sr, k = A.ssim - B.ssim, q = k / g; let h, m;
    const t = `The schools nearest ${A.t} and ${B.t} are ${pts(Math.round(Math.abs(g)))} apart in grade 5s at 16. Each of them has 50 schools elsewhere in England with the most similar pupils: prior attainment, disadvantage, special educational needs and more. Those two groups are ${Math.abs(k) < 1.5 ? 'about level' : pts(Math.round(Math.abs(k))) + ' apart' + (q < 0 ? ', the other way round' : '')}.`;
    if (same('s')) { h = 'The same three secondary schools, whichever door they leave by'; m = `Nothing separates these two children in their nearest secondary schools, because they are the same schools. What differs is at home.`; }
    else if (Math.abs(g) < 3) { h = 'At 16, the schools near them are about level'; m = t; }
    else { h = q >= 0.8 ? 'Schools with pupils like these are almost as far apart elsewhere' : q >= 0.5 ? 'More than half of the gap is there between similar schools elsewhere' : q >= 0.2 ? 'Part of the gap is there between similar schools elsewhere, but less than half' : 'Little of this gap is there between similar schools elsewhere'; if (q > 1.05) h = 'Schools with pupils like these are even further apart elsewhere'; m = t; }
    const R = [['At 11', 'reading, writing and maths', 'pr', 'psim'], ['At 16', 'grade 5s', 'sr', 'ssim']];
    el.innerHTML = `<div><h2>${esc(h)}</h2><p class="m">${esc(m)}</p><p class="tw-key"><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#0B1A2E"/></svg>${esc(A.t)}</span><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#A67C1E"/></svg>${esc(B.t)}</span></p><div class="tw-gap" id="tw-gap"></div><p class="tw-note">Share of pupils. Similar schools are the lists the Ofsted Explorer uses, a replica of the DfE and Ofsted model, 50 for each school, pooled. This shows what usually goes with an intake like theirs, not what a school caused.</p></div>`;
    const c = $('tw-gap'), W = Math.max(300, c.clientWidth), sm = W < 620, l = sm ? 0 : 330, r = 26, rh = sm ? 124 : 96, x = (v) => l + 10 + (W - l - r - 10) * v / 100; let o = '', y = 26;
    for (let v = 0; v <= 100; v += 25) o += `<line x1="${x(v)}" x2="${x(v)}" y1="22" y2="${26 + rh * 2}" stroke="#E3E6EB"/><text class="ax" x="${x(v)}" y="13" text-anchor="middle">${v}%</text>`;
    R.forEach(([t1, t2, a, b]) => { o += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#D8DDE5"/>` + (sm ? `<rect x="0" y="${y + 3}" width="${W}" height="20" fill="#fff"/><text class="h" x="0" y="${y + 19}">${t1}, ${t2}</text>` : `<text class="h" x="0" y="${y + 34}">${t1}</text><text x="0" y="${y + 53}">${t2}</text>`);
      [[a, 'Schools near them'], [b, 'Similar schools elsewhere']].forEach(([f, n], i) => { const yy = y + (sm ? 54 + i * 46 : 34 + i * 34), p = Math.min(A[f], B[f]), z = Math.max(A[f], B[f]), low = A[f] <= B[f];
        o += sm ? `<rect x="0" y="${yy - 26}" width="180" height="16" fill="#fff"/><text x="0" y="${yy - 13}">${n}</text>` : `<text x="${l - 8}" y="${yy + 5}" text-anchor="end">${n}</text>`;
        o += `<line x1="${x(p)}" x2="${x(z)}" y1="${yy}" y2="${yy}" stroke="#A8B5C8" stroke-width="3"/><circle cx="${x(B[f])}" cy="${yy}" r="7" fill="#A67C1E"/><circle cx="${x(A[f])}" cy="${yy}" r="7" fill="#0B1A2E"/><text x="${x(z) + 13}" y="${yy + 5}">${Math.round(z)}</text><text x="${x(p) - 12}" y="${yy + 5}" text-anchor="end">${Math.round(p)}</text>`; }); y += rh; });
    c.innerHTML = `<svg viewBox="0 0 ${W} ${y + 2}" role="img" aria-label="${esc(R.map(([t1, t2, a, b]) => `${t1}, ${t2}: schools near ${A.t} ${pc(A[a])}, near ${B.t} ${pc(B[a])}; similar schools elsewhere ${pc(A[b])} and ${pc(B[b])}`).join('. '))}">${o}</svg>`;
  }
  function how() {
    const f = (a, p) => !has(p, a.k) ? 'not published' : a.fmt ? a.fmt(p[a.k]) : a.k === 'lf' ? rd(p.lf, 1).toFixed(1) : pc(p[a.k]), en = (a) => a.noeng || a.nx ? '' : a.k === 'inc' ? a.fmt(E.inc_mid) + ' (middle)' : a.k === 'price' ? a.fmt(E.price_mid) + ' (middle)' : f(a, E);
    const fr = ages().concat([{k: 'lm', row: 'Life expectancy, boys', fmt: (x) => rd(x, 1).toFixed(1)}, {k: 'psim', nx: 1, row: 'At 11, similar primaries elsewhere'}, {k: 'ssim', nx: 1, row: 'At 16, similar secondaries elsewhere'}]);
    $('tw-how').innerHTML = `<div><h2>What this is, and isn’t</h2><p>These are averages for two neighbourhoods and the schools near them, taken from different age groups and placed in order to make one life. No child has been followed, and none of this says what will happen to a child born now.</p><p>Results are not published by where pupils live. The school years here describe the schools nearest to each neighbourhood, whoever goes to them, and many children go somewhere else. Families move too, so the adults in a place are often not the children who grew up there. Nothing here says why one place is ahead of another.</p><h3>How it is worked out</h3><p>A neighbourhood is a middle layer super output area, about 8,000 people, with the name the House of Commons Library gives it. The nearest schools are measured in a straight line from its middle: the five nearest mainstream primaries and the three nearest mainstream secondaries with results, pooled by their pupils. Selective schools are included and marked.</p><p>Results at 5 are published for council districts and no smaller, by where the school is; phonics and times tables results are published for the council areas that run education, which in some places are whole counties. ${A.ld === B.ld ? 'These two children are in the same district, so those figures would be the same for each and are left out.' : A.la === B.la ? `Both children are in ${esc(A.ln)}, so phonics and times tables would be the same for each and are left out.` : 'They describe a much wider place than the pin, so they are left out of the summary at the top.'}</p><p>Teacher turnover is the share of teachers no longer at the same school a year later. Moving to another school in the same trust counts, so a school that shares staff with a partner can look high. Teachers are counted as full-time equivalents. A year in which more than half of a school’s teachers are recorded as leaving state schools altogether is left out, because it looks like a missing return.</p><p>Two figures are called about the same when they are within 1.5 points for low income, 2 for absence, 3 for free school meals, GCSEs, teacher turnover and the shares for districts and council areas, half a mark for times tables, 4 for higher education and 5 for results at 11, because fewer pupils stand behind some than others. Income and life expectancy are compared only when the gap is larger than the margin the publisher gives. A gap is worked out before rounding, so it can differ by one from the two figures shown.</p><h3>Your postcode and your pins</h3><p>A postcode is looked up on your own device: the page asks this site for a file by the first half only, such as NR2. The map is drawn here too, with no outside map service. The link you share names the two neighbourhoods, not the postcode or the spot you tapped. The outlines are the ONS’s simplified ones, so a pin close to an edge can fall next door; a postcode is exact.</p><details><summary>The same figures as a table</summary><div class="tw-tw"><table><thead><tr><th>Measure</th><th>${esc(A.t)}</th><th>${esc(B.t)}</th><th>England</th></tr></thead><tbody>${fr.map((a) => `<tr><td>${a.row}${a.area ? ', ' + a.tag.split(',')[0].toLowerCase() : ''}</td><td>${f(a, A)}</td><td>${f(a, B)}</td><td>${en(a)}</td></tr>`).join('')}</tbody></table></div></details><p class="tw-note">Postcodes: ONS, November 2026. Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026, and Parliamentary information licensed under the Open Parliament Licence v3.0. Other sources are published under the Open Government Licence v3.0.</p></div>`;
  }

  function draw(first) {
    const u = new URL(location.href); u.searchParams.set('a', A.c); u.searchParams.set('b', B.c); if (!first) history.replaceState(null, '', u);
    [['a', A], ['b', B]].forEach(([k, p]) => { $('tw-at-' + k).textContent = p.t + ', ' + p.d; $('tw-n' + k).textContent = p.t; }); if (map) map.set(A, B); summary(); thread(); life(); turn(); how();
    const h = $('tw-thread'); h.parentNode.classList.remove('tw-go'); void h.offsetWidth; h.parentNode.classList.add('tw-go');
  }
  // ---------- finding a neighbourhood ----------
  let map = null, turnOf = 'a';
  const place = (k) => { turnOf = k; ['a', 'b'].forEach((x) => $('tw-k' + x).setAttribute('aria-pressed', x === k)); if (map) map.next(k); };
  const mode = (m) => { $('tw-m1').setAttribute('aria-pressed', m); $('tw-m2').setAttribute('aria-pressed', !m); $('tw-pick').hidden = m; $('tw-kids').hidden = !m; err(''); if (!m) $('tw-a').focus(); };
  const SHARDS = 128, got = {}, get = (u) => got[u] || (got[u] = fetch('/assets/home/two/' + u).then((r) => { if (!r.ok) { delete got[u]; const e = new Error(r.status); e.code = r.status; throw e; } return r.json(); }, (e) => { delete got[u]; throw e; }));
  const flat = (c, d) => { const p = Object.assign({c: c, home: 100 - d.low}, d); ['p', 's'].forEach((k) => ['f', 'pa', 'r', 'sim', 'to', 'lv'].forEach((j) => { if (d[k][j] != null) p[k + j] = d[k][j]; })); return p; };
  const hood = (c) => get('m/' + (+c.slice(3) % SHARDS) + '.json').then((d) => { if (!d[c]) throw new Error('none'); return flat(c, d[c]); });
  const POST = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/;
  function code(v) {
    const m = POST.exec(v.toUpperCase().replace(/[^A-Z0-9]/g, '')); if (!m) return Promise.reject(new Error('Type a full postcode, such as NR2 3TU.'));
    const no = new Error(`${m[1]} ${m[2]} is not a live postcode in England.`);
    return get('pc/' + m[1] + '.json').catch((e) => { throw e.code === 404 ? no : new Error('The lookup did not load. Check the connection and try again.'); }).then((d) => { for (const c in d) for (let i = 0; i < d[c].length; i += 3) if (d[c].substr(i, 3) === m[2]) return c; throw no; });
  }
  let run = 0;
  const pair = (a, b, first) => { const n = ++run; return Promise.all([hood(a), hood(b)]).then(([x, y]) => { if (n !== run) return; A = x; B = y; document.querySelector('.tw').classList.add('tw-on'); draw(first); }); };
  const err = (t, el) => { $('tw-err').textContent = t; ['a', 'b'].forEach((k) => $('tw-' + k).removeAttribute('aria-invalid')); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } };
  $('tw-pick').addEventListener('submit', (e) => { e.preventDefault(); const ia = $('tw-a'), ib = $('tw-b'); err('');
    if (!ia.value.trim() && !ib.value.trim()) { err('Type one postcode or two.', ia); return; }
    const one = (i, now) => i.value.trim() ? code(i.value).catch((x) => { x.el = i; throw x; }) : Promise.resolve(now.c);
    Promise.all([one(ia, A), one(ib, B)]).then(([a, b]) => { if (a === b) { err('Those two are in the same neighbourhood. Try a postcode a little further away.', ib); return; } return pair(a, b); }).then(() => { if (document.activeElement && document.activeElement.blur && !$('tw-err').textContent) document.activeElement.blur(); }).catch((x) => err(x.el ? x.message : 'The figures did not load. Check the connection and try again.', x.el)); });
  $('tw-any').addEventListener('click', () => { err(''); get('list.json').then((L) => { let a, near; do { a = L.m[Math.floor(Math.random() * L.m.length)]; near = L.m.filter((m) => m[2] === a[2] && m[0] !== a[0]); } while (!near.length); $('tw-a').value = ''; $('tw-b').value = ''; return pair(a[0], near[Math.floor(Math.random() * near.length)][0]); }).catch(() => err('The figures did not load. Check the connection and try again.')); });
  $('tw-m1').addEventListener('click', () => mode(true)); $('tw-m2').addEventListener('click', () => mode(false)); $('tw-ka').addEventListener('click', () => place('a')); $('tw-kb').addEventListener('click', () => place('b'));
  const q = new URLSearchParams(location.search), ok = (c, d) => /^E02\d{6}$/.test(c || '') ? c : d, DA = 'E02005592', DB = 'E02005588'; let a0 = ok(q.get('a'), DA), b0 = ok(q.get('b'), DB); if (a0 === b0) { a0 = DA; b0 = DB; }
  get('core.json').then((d) => { E = flat('E', d); return pair(a0, b0, true).catch(() => pair(DA, DB, true)); }).then(() => {
    if (window.TWmap) get('map.json').then((d) => { map = window.TWmap($('tw-map'), d, (c) => { err('');
      const o = turnOf === 'a' ? B : A; if (c === o.c) { err('The other child is already in that neighbourhood. Pick another.'); return; }
      const k = turnOf; $('tw-a').value = ''; $('tw-b').value = ''; pair(k === 'a' ? c : A.c, k === 'a' ? B.c : c).then(() => place(k === 'a' ? 'b' : 'a')).catch(() => err('The figures did not load. Check the connection and try again.')); });
      map.set(A, B); map.next(turnOf); }).catch(() => { $('tw-map').textContent = 'The map did not load. Postcodes still work.'; });
    let w = innerWidth, t; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => { thread(); turn(); }, 150); }); })
    .catch(() => { document.querySelector('.tw').classList.add('tw-on'); $('tw-sum').textContent = 'The figures did not load. Check the connection and try again.'; });
})();
