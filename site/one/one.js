/* The unified view (/one/). A place (England, a region, a council, a school) seen through one lens; changing either keeps the other.
   Data: scripts/build_lens.py. Every measure is drawn the same way (rule()), with neutral marks: nothing here says good or bad. */
(() => {
  'use strict';
  const HOME = document.title;          /* the page's own title, for England's overview: what a search engine lists */
  const EMB = /^\/embed\/one\//.test(location.pathname);          /* one chart of this page, shown on another site (scripts/build_embeds.py) */
  const EN = 'E92000001', SH = 256, $ = s => document.querySelector(s), D = '/one/data/';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const memo = {}, get = f => memo[f] || (memo[f] = fetch(D + f).then(r => { if (!r.ok) throw Error(f); return r.json(); }).catch(e => { delete memo[f]; throw e; }));
  const GC = { 'Exceptional': ['#0176E0', '#fff'], 'Strong standard': ['#33903C', '#fff'], 'Expected standard': ['#5CD168', '#0B1A2E'], 'Needs attention': ['#FF8341', '#0B1A2E'], 'Urgent improvement': ['#CE1E02', '#fff'] };
  /* n name, say the finding's opening, d decimals, a before, z after, s source, w what it is, t the measure whose years are drawn, y how a year is written */
  const M = {
    a8: { n: 'Attainment 8', say: v => `An average Attainment 8 score of ${v}`, d: 1, s: 'ks4', w: 'The average score across eight GCSE-level subjects. 2025/26 figures are provisional.' },
    em5: { n: 'Grade 5 or above in English and maths', say: v => `${v} reached grade 5 in English and maths`, d: 1, z: '%', s: 'ks4', w: 'Pupils at the end of key stage 4. 2025/26 figures are provisional.' },
    rwm: { n: 'Expected standard in reading, writing and maths', say: v => `${v} met the expected standard in reading, writing and maths`, d: 0, w1: 1, z: '%', s: 'ks2', w: 'Pupils at the end of key stage 2, all three subjects.' },
    read: { n: 'Reading, expected standard', d: 0, w1: 1, z: '%', s: 'ks2', w: 'Pupils at the end of key stage 2.' }, writ: { n: 'Writing, expected standard', d: 0, w1: 1, z: '%', s: 'ks2', w: 'Teacher assessment at the end of key stage 2.' }, mat: { n: 'Maths, expected standard', d: 0, w1: 1, z: '%', s: 'ks2', w: 'Pupils at the end of key stage 2.' },
    abs2: { n: 'Absence, all reasons', say: v => `${v} of sessions were missed`, d: 1, z: '%', s: 'abs', t: 'abs', w: 'Share of half-day sessions missed in the autumn and spring terms of 2025/26. The line shows full school years, to 2024/25.' },
    pa2: { n: 'Persistent absence', d: 1, z: '%', s: 'abs', t: 'pa', w: 'Pupils missing a tenth or more of their sessions, autumn and spring terms of 2025/26. The line shows full school years, to 2024/25.' },
    susp: { n: 'Suspensions for every 100 pupils', d: 1, s: 'exc', w: 'One pupil can be suspended more than once, so this can pass 100. A school’s figure is shown only where at least 10 pupils were suspended.' },
    once: { n: 'Pupils suspended at least once', d: 1, z: '%', s: 'exc', w: 'Shown for a school only where at least 10 pupils were suspended.' },
    perm: { n: 'Permanent exclusions for every 10,000 pupils', d: 1, s: 'exc', area: 1, w: 'Shown for areas only. At one school the number is almost always too small to publish safely.' },
    ppp: { n: 'Eligible for the pupil premium', say: v => `${v} of pupils are eligible for the pupil premium`, d: 1, z: '%', s: 'pp', yr: 1, w: 'Pupils eligible for free school meals at any time in the past six years.' },
    sup: { n: 'SEN support', d: 1, z: '%', s: 'sen', w: 'Pupils receiving special educational needs support without a plan, January 2026.' },
    ehc: { n: 'Education, health and care plan', d: 1, z: '%', s: 'sen', w: 'Pupils with a plan, January 2026.' },
    both: { n: 'SEN and eligible for free school meals', d: 1, z: '%', s: 'dd', area: 1, wh: 'January 2026', w: 'Pupils on SEN support or with a plan who are also eligible for free school meals now, as a share of all pupils. The DfE publishes the overlap for local authorities, regions and England, not for a school.' },
    gld: { n: 'Good level of development at 5', say: v => `${v} of children reached a good level of development`, d: 1, z: '%', s: 'early', area: 1, w: 'End of the reception year.' },
    ph: { n: 'Phonics check, year 1', d: 1, z: '%', s: 'early', area: 1, w: 'Pupils who met the expected standard.' }, mtc: { n: 'Times tables check, average mark', d: 1, s: 'early', area: 1, w: 'Year 4 pupils, out of 25.' },
    aps: { n: 'Average points for each A level entry', say: v => `${v} points for each A level entry`, d: 1, s: 'p16', w: 'An A* is 60 points, a C is 30. The latest school-level figures are for 2024/25. Schools with a sixth form only, not colleges.' },
    ret: { n: 'Stayed to the end of their course', d: 1, z: '%', s: 'p16', w: 'A level students, 2024/25.' },
    he: { n: 'Went on to higher education', d: 1, z: '%', s: 'dest', w: 'Students who finished 16 to 19 study at the school and stayed in higher education for at least two terms.' },
    app: { n: 'Went on to an apprenticeship', d: 1, z: '%', s: 'dest', w: 'Shown where at least 10 students did.' }, job: { n: 'Went into work', d: 1, z: '%', s: 'dest', w: 'Shown where at least 10 students did.' },
    ptr: { n: 'Pupils for every teacher', say: v => `${v} pupils for every teacher`, d: 1, s: 'work', w: 'Full-time equivalent pupils and teachers, November 2025. It is not the size of a class.' },
    ta: { n: 'Teaching assistants for every 100 teachers', d: 0, s: 'work', w: 'Full-time equivalent, November 2025.' },
    stay: { n: 'Teachers still at the school a year later', d: 1, z: '%', s: 'work', w: 'The latest three years added together, because one or two teachers move a single year a long way. Shown where that makes 30 or more teacher-years.' },
    left: { n: 'Teachers who left state schools in the year', d: 1, z: '%', s: 'work', w: 'The latest three years added together. Includes retirement.' },
    vac: { n: 'Unfilled or temporarily filled posts for every 100 teachers', d: 2, s: 'work', area: 1, w: 'On the day of the census in November 2025, which is the quietest time of year for vacancies. Areas only.' },
    sick: { n: 'Days of sickness for each teacher', d: 1, s: 'work', w: 'Working days lost for each teacher in 2024/25, counting those with none. Shown where there are at least 10 teachers.' },
    pay: { n: 'Average teacher pay', d: 0, a: '£', s: 'work', w: 'Mean pay, leaders included, November 2025. Shown where there are at least 10 teachers. Pay is higher in and around London.' },
    qts: { n: 'Teachers without qualified teacher status', d: 1, z: '%', s: 'work', area: 1, w: 'Full-time equivalent, November 2025. Areas only.' },
    fill: { n: 'Places not filled', say: v => `${v} of places are not filled`, d: 1, z: '%', s: 'cap', w: 'The difference between a building’s capacity and its pupils in May 2025.' },
    first: { n: 'First choices for each place offered', d: 2, s: 'off', w: 'Families naming the school first for September 2026, for each place offered on national offer day. Shown where at least 10 places were offered.' },
    met: { n: 'First choices met', d: 1, z: '%', s: 'off', w: 'Of the families who named a school first for September 2026, the share offered it on national offer day.' },
    nff: { n: 'Core funding for each pupil', say: v => `${v} of core funding for each pupil`, d: 0, a: '£', s: 'nff', yr: 1, w: 'The national funding formula’s notional amount for 2026-27. The local authority sets the real budget with its own formula, so this is not what the school receives. Pupil premium, high needs and sixth form funding are separate.' },
    csz: { n: 'Average class', say: v => `${v} pupils in the average class`, d: 1, s: 'cls', area: 1, wh: 'January 2026', w: 'Classes taught by one teacher in state schools, counted on one day in January. Sixth form classes are included in secondary schools.' },
    c30: { n: 'Pupils in a class of more than 30', d: 1, z: '%', s: 'cls', area: 1, wh: 'January 2026', w: 'Pupils in classes of 31 or more, as a share of all pupils in classes taught by one teacher. The law limits infant classes to 30, with some exceptions; there is no limit for older pupils.' },
    idaci: { n: 'Children in income-deprived families', say: v => P.lv === 'school' ? `${v} of children in the streets around the school live in income-deprived families` : `${v} of children live in income-deprived families`, d: 0, z: '%', s: 'imd', wh: '2025 index', w: 'Children aged 0 to 15 in families on a low income, in work or out of it. For a school, this is the small area it stands in, about 1,500 people. Its pupils may live elsewhere.' },
    ehe: { n: 'Children educated at home', say: v => `${v} of children are educated at home`, d: 1, z: '%', s: 'ehe', area: 1, wh: 'Autumn census day, 2025', w: 'Children of compulsory school age whose parents have chosen home education and whom the council knows about, for every 100 children aged 5 to 16. Records have been getting better, which accounts for some of the rise.' },
    cme: { n: 'Children missing education', d: 1, z: '%', s: 'cme', area: 1, wh: 'Autumn census day, 2025', w: 'Children not registered at a school and not receiving a suitable education elsewhere, for every 100 children aged 5 to 16. Some are waiting for a school place. Councils differ in how they record this.' },
    nnk: { n: 'Aged 16 and 17, not in education, work or training, or not known', d: 1, z: '%', s: 'nnk', area: 1, wh: 'Winter 2025/26', w: 'The average of December, January and February. It includes young people whose activity the council does not know, and councils differ in how well they keep track. An area is left out where more than one in ten were not known.' }
  };
  const O = 'Ofsted’s areas', H = 'School leadership', N = 'Beyond the gates', WIDE = ['csz', 'c30', 'idaci', 'ehe', 'cme', 'nnk'];          /* WIDE: figures for a whole area, so held even where it has too few schools for the rest */
  const L = [
    { id: 'achievement', g: 'ach', n: 'Achievement', q: 'What pupils achieve', S: ['a8', 'em5'], P: ['rwm', 'read', 'writ', 'mat'] },
    { id: 'curriculum', g: 'ct', n: 'Curriculum and teaching', q: 'What pupils study', S: [], P: [], x: 'subj', none: { P: 'Nothing is published on what a primary school teaches. The national curriculum it works from is in the Curriculum Explorer.' } },
    { id: 'attendance', g: 'ab', n: 'Attendance and behaviour', q: 'Who is in school, and who is sent home', S: ['abs2', 'pa2', 'susp', 'once', 'perm'], P: ['abs2', 'pa2', 'susp', 'once', 'perm'] },
    { id: 'inclusion', g: 'inc', n: 'Inclusion', q: 'Who comes here and what support they have', S: ['ppp', 'sup', 'ehc', 'both'], P: ['ppp', 'sup', 'ehc', 'both'], x: 'need' },
    { id: 'early', g: 'ey', n: 'Early years', q: 'The first years of school', P: ['gld', 'ph', 'mtc'], S: null, up: 'The DfE does not publish these for a school. These are the figures for its local authority.' },
    { id: 'post16', g: 'p16', n: 'Post-16', q: 'Sixth form results and next steps', S: ['aps', 'ret', 'he', 'app', 'job'], P: null, x: 'va' },
    { id: 'staffing', h: 1, n: 'Staffing', q: 'Who teaches here and who stays', S: ['ptr', 'ta', 'stay', 'left', 'sick', 'pay', 'vac', 'qts'], P: ['ptr', 'ta', 'stay', 'left', 'sick', 'pay', 'vac', 'qts'] },
    { id: 'classes', h: 1, n: 'Class size', q: 'How many children share a teacher', S: ['csz', 'c30'], P: ['csz', 'c30'], up: 'The DfE does not publish these for a school. These are the figures for its local authority.' },
    { id: 'places', h: 1, n: 'Places and pupils', s: 'Places', q: 'Room, demand and what is coming', S: ['fill', 'first', 'met'], P: ['fill', 'first', 'met'], x: 'pl' },
    { id: 'money', h: 1, n: 'Money', q: 'What the school is funded for', S: ['nff', 'ppp'], P: ['nff', 'ppp'], x: 'cfr' },
    { id: 'neighbourhood', h: 2, n: 'Neighbourhood', q: 'What the area around is like', S: ['idaci'], P: ['idaci'], x: 'nb' },
    { id: 'outside', h: 2, n: 'Children not in school', s: 'Not in school', q: 'Who is educated at home, missing education or not in work or training', S: ['ehe', 'cme', 'nnk'], P: ['ehe', 'cme', 'nnk'], up: 'These are counted by local authorities, never by school. These are the figures for this one.' },
    { id: 'similar', top: 1, n: 'Similar schools', q: 'The schools most like this one', S: [], P: [] },
    { id: 'changes', more: 1, n: 'What changed here', s: 'What changed', q: 'The newest figures, beside the ones before them', S: [], P: [], x: 'chg' },
    { id: 'about', more: 1, n: 'About these figures', s: 'Method', q: 'How the figures are worked out', S: [], P: [] }
  ];
  /* two areas of the report card have a grade and no figures, so they have no lens (Mark, 30 December 2026): one is shown under School leadership, one on the overview */
  const PD = { g: 'pd', n: 'Personal development and well-being' }, LG = { g: 'lg', n: 'Leadership and governance' }, WAS = { personal: 'all', leadership: 'staffing' };
  const TRIO = ['achievement', 'curriculum', 'attendance'];
  const NEED = { asd: 'Autism', hi: 'Hearing impairment', mld: 'Moderate learning difficulty', msi: 'Multi-sensory impairment', pd: 'Physical disability', pmld: 'Profound and multiple learning difficulty', sld: 'Severe learning difficulty', semh: 'Social, emotional and mental health', spld: 'Specific learning difficulty, such as dyslexia', slcn: 'Speech, language and communication', vi: 'Vision impairment', oth: 'Another difficulty or disability', nsa: 'No specialist assessment yet' };
  const UNIT = { spld: 'specific learning difficulties', mld: 'moderate learning difficulties', sld: 'severe learning difficulties', pmld: 'profound and multiple learning difficulties', semh: 'social, emotional and mental health needs', slcn: 'speech, language and communication needs', hi: 'hearing impairment', vi: 'vision impairment', msi: 'multi-sensory impairment', pd: 'physical disability', asd: 'autism', oth: 'other needs' };
  const num = (v, d) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
  const F = (k, v) => v == null ? '–' : (M[k].a || '') + num(v, M[k].w1 ? (Number.isInteger(v) ? 0 : 1) : M[k].d) + (M[k].z || '');          /* w1: a school's figure is published whole, an area's is worked out */
  const Y = (y, k) => M[k] && M[k].yr ? `${y}-${String(y + 1).slice(2)}` : `${y}/${String(y + 1).slice(2)}`;
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  let C, P, tok = 0, picked = '', bare = !location.search;                         /* core figures; the place on screen */
  const st = () => { const q = new URLSearchParams(location.search); const l = q.get('l') || 'all'; return { p: q.get('p') || (q.get('l') || q.get('ph') ? EN : 'open'), l: WAS[l] || l, ph: q.get('ph') === 'P' ? 'P' : 'S' }; };
  const url = (p, l, ph) => { const q = new URLSearchParams(); q.set('p', p); if (l && l !== 'all') q.set('l', l); if (ph === 'P' && !/^\d/.test(p)) q.set('ph', 'P'); const s = q.toString(); return '/one/' + (s ? '?' + s : ''); };
  const narrow = () => innerWidth < 640;
  const nm = c => (C.names[c] || [c])[0], hd = (c, k) => ((C.heads[c] || {})[P.ph] || {})[k];

  async function place(s) {
    if (/^\d+$/.test(s.p)) {
      const r = (await get(`s/${s.p % SH}.json`))[s.p]; if (!r) throw Error('none');
      return { id: s.p, lv: 'school', ph: r.p, r, n: r.n, la: r.la, rg: (C.names[r.la] || [])[2] };
    }
    if (!C.names[s.p]) throw Error('none');
    const a = await get(`a/${s.p}.json`), [n, l, rg] = C.names[s.p];
    return { id: s.p, lv: { la: 'la', region: 'region', national: 'en' }[l], ph: s.ph, a, n, rg };
  }
  const own = k => P.lv === 'school' ? (P.r.v[k] || [])[0] : hd(P.id, k);
  const held = k => P.lv === 'school' && P.r.v[k] && P.r.v[k][0] == null;
  /* what a figure is read against, nearest first */
  function against(k) {
    const o = [];
    if (P.lv === 'school') { const s = (P.r.v[k] || [])[1]; if (s != null) o.push(['sim', 'Similar schools', s]); if (hd(P.la, k) != null) o.push(['la', nm(P.la), hd(P.la, k)]); }
    if (P.lv === 'la' && hd(P.rg, k) != null) o.push(['la', nm(P.rg), hd(P.rg, k)]);
    if (P.lv !== 'en' && hd(EN, k) != null) o.push(['en', 'England', hd(EN, k)]);
    return o;
  }
  const mark = { me: (x, y, r = 9) => `<path d="M${x} ${y - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z" fill="#0B1A2E"/>`, sim: (x, y, r = 6.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#2F6F66"/>`, la: (x, y, r = 5.5) => `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="#55627A" stroke-width="2.4"/>`, en: (x, y, r = 13) => `<path d="M${x} ${y - r}v${2 * r}" stroke="#55627A" stroke-width="3"/>` };
  const icon = k => `<svg viewBox="0 0 14 14" aria-hidden="true">${mark[k](7, 7, k === 'me' ? 6.5 : k === 'en' ? 7 : 5)}</svg>`;

  /* a mark that can be pointed at: the nearest one to the pointer is named (tips, at the foot) */
  const pt = (x, y, h, u) => ` data-x="${x}" data-y="${y}" data-say="${esc(h)}"${u ? ` data-go="${u}"` : ''}`;
  /* one form of chart for every measure: where this place sits among schools (or councils, or regions) */
  function rule(k, small) {
    const v = own(k), ag = against(k), W = small ? 300 : narrow() ? 345 : 640, h = small ? 34 : 62, y = small ? 16 : 24, sc = P.lv === 'school';
    let q = sc ? (C.dist[P.ph] || {})[k] : null, ticks = null;
    if (!sc) { const lv = P.lv === 'region' ? 'region' : 'la'; ticks = Object.keys(C.names).filter(c => C.names[c][1] === lv).map(c => [c, hd(c, k)]).filter(t => t[1] != null); if (ticks.length < 4) return ''; }
    if (sc && !q) return '';
    const all = [v, ...ag.map(a => a[2]), ...(ticks ? ticks.map(t => t[1]) : [q[0], q[6]])].filter(z => z != null), lo = Math.min(...all), hi = Math.max(...all), sp = hi - lo || 1, X = z => +(12 + (z - lo) / sp * (W - 24)).toFixed(1);
    const m0 = M[k]; let s = `<path d="M6 ${y}H${W - 6}" stroke="#C4CBD6" stroke-width="1.5"/>`;
    if (sc) s += `<rect x="${X(q[1])}" y="${y - 7}" width="${X(q[5]) - X(q[1])}" height="14" fill="#E9EDF2"/><rect x="${X(q[2])}" y="${y - 7}" width="${Math.max(2, X(q[4]) - X(q[2]))}" height="14" fill="#C9D1DD"/>`;
    else s += ticks.map(t => `<path d="M${X(t[1])} ${y - 7}v14" stroke="#9AA6B8" stroke-width="${ticks.length < 12 ? 3 : 1.6}"${small ? '' : pt(X(t[1]), y, `<b>${esc(nm(t[0]))}</b>${m0.n} ${F(k, t[1])}`)}/>`).join('');
    for (const a of ag.slice().reverse()) if (!small || a[0] !== 'la') s += mark[a[0]](X(a[2]), y, small && a[0] === 'en' ? 9 : undefined).replace('/>', (small ? '' : pt(X(a[2]), y, `<b>${esc(a[1])}</b>${m0.n} ${F(k, a[2])}`)) + '/>');
    if (v != null) s += `<g class="slide" style="--from:${(W / 2 - X(v)).toFixed(0)}px">${mark.me(X(v), y, small ? 8 : 10).replace('/>', (small ? '' : pt(X(v), y, `<b>${esc(P.n)}</b>${m0.n} ${F(k, v)}`)) + '/>')}</g>`;
    if (!small) s += `<text x="2" y="${h - 6}">${F(k, lo)}</text><text x="${W - 2}" y="${h - 6}" text-anchor="end">${F(k, hi)}</text>`;
    const who = sc ? `The middle half of England’s ${P.ph === 'P' ? 'primary' : 'secondary'} schools runs from ${F(k, q[2])} to ${F(k, q[4])}.` : `${ticks.length} ${P.lv === 'region' ? 'regions' : 'local authorities'} shown as lines.`;
    return `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(`${M[k].n}: ${v == null ? 'not shown' : F(k, v)}. ${ag.map(a => a[1] + ' ' + F(k, a[2])).join(', ')}. ${who}`)}">${s}</svg>`;
  }
  const comp = k => { const a = against(k); return a.length ? `<p class="on-c">${a.map(q => `<span>${icon(q[0])}${esc(q[1])} <b>${F(k, q[2])}</b></span>`).join('')}</p>` : ''; };
  function row(k, up) {
    const m = M[k], v = own(k), y = C.last[k], when = m.wh || (k === 'stay' || k === 'left' ? `${Y(y - 2)} to ${Y(y)}` : k === 'fill' ? 'May 2025' : k === 'first' || k === 'met' ? 'September 2026 entry' : k === 'abs2' || k === 'pa2' ? 'Autumn and spring, 2025/26' : Y(y, k));
    if (v == null && !held(k)) return '';
    return `<div class="on-m"><div><h4>${m.n}</h4>${v == null ? `<p class="v no">${m.s === 'exc' || k === 'app' || k === 'job' ? 'Fewer than 10, or none' : 'Not shown: too few people'}</p>` : `<p class="v">${F(k, v)}</p>`}<small>${when}${up ? ', ' + up : ''}</small></div><div class="rl">${rule(k)}<div class="on-cu">${comp(k)}${useB(rowUse(k, v), m.n)}</div></div><details data-k="${k}"><summary>Over time, and what this counts</summary><div class="on-t"></div></details></div>`;
  }
  async function trend(d) {
    const k = d.dataset.k, m = M[k], t = m.t || k, box = d.querySelector('.on-t'); if (box.firstChild) return;
    const [e, l] = await Promise.all([get(`a/${EN}.json`), P.lv === 'school' ? get(`a/${P.la}.json`) : null]), A = o => o && o[P.ph] && o[P.ph][t] ? Object.entries(o[P.ph][t]).filter(q => q[0] !== 'h' && q[0] >= 2014 && q[1] != null).map(q => [+q[0], q[1]]) : [];
    let me = P.lv === 'school' ? ((P.r.t[t] || [0, []])[1].map((v, i) => [P.r.t[t][0] + i, v]).filter(q => q[1] != null)) : A(P.a);
    const ln = [[P.n, me, '#0B1A2E', 4, '']]; if (l) ln.push([nm(P.la), A(l), '#7C8AA2', 2.4, '7 5']); if (P.lv !== 'en') ln.push(['England', A(e), '#7C8AA2', 2.6, '']);
    const pts = ln.flatMap(q => q[1]), W = narrow() ? 350 : 700, h = 250; let s = '';
    if (new Set(pts.map(q => q[0])).size > 1) {
      const y0 = Math.min(...pts.map(q => q[0])), y1 = Math.max(...pts.map(q => q[0])); let lo = Math.min(...pts.map(q => q[1])), hi = Math.max(...pts.map(q => q[1])); const pad = (hi - lo || 1) * .12; lo = Math.max(0, lo - pad); hi += pad;
      const X = y => 64 + (y - y0) / (y1 - y0) * (W - 84), Q = v => 14 + (hi - v) / (hi - lo) * (h - 50);
      for (let i = 0; i < 4; i++) { const v = lo + (hi - lo) * i / 3; s += `<path d="M64 ${Q(v)}H${W - 10}" stroke="#E3E7ED"/><text x="54" y="${Q(v) + 5}" text-anchor="end">${F(k, v)}</text>`; }
      const step = Math.ceil((y1 - y0 + 1) / (narrow() ? 4 : 7)); for (let y = y1; y >= y0; y -= step) s += `<text x="${X(y)}" y="${h - 8}" text-anchor="middle">${Y(y, k)}</text>`;
      for (const q of ln.slice().reverse()) { let p = '', pr = null; for (const [y, v] of q[1]) { p += (pr != null && y - pr === 1 ? 'L' : 'M') + X(y).toFixed(1) + ' ' + Q(v).toFixed(1); pr = y; } s += `<path d="${p}" fill="none" stroke="${q[2]}" stroke-width="${q[3]}"${q[4] ? ` stroke-dasharray="${q[4]}"` : ''} stroke-linejoin="round"/>` + (q[2] === '#0B1A2E' ? q[1].map(([y, v]) => `<circle cx="${X(y).toFixed(1)}" cy="${Q(v).toFixed(1)}" r="4.5" fill="#0B1A2E"${pt(X(y).toFixed(1), Q(v).toFixed(1), `<b>${Y(y, k)}</b>${esc(q[0])} ${F(k, v)}`)}/>`).join('') : q[1].map(([y, v]) => `<circle cx="${X(y).toFixed(1)}" cy="${Q(v).toFixed(1)}" r="6" fill="transparent"${pt(X(y).toFixed(1), Q(v).toFixed(1), `<b>${Y(y, k)}</b>${esc(q[0])} ${F(k, v)}`)}/>`).join('')); }
      s = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(m.n)} by year. ${esc(me.map(([y, v]) => Y(y, k) + ' ' + F(k, v)).join(', '))}">${s}</svg><p class="on-c">${ln.filter(q => q[1].length).map(q => `<span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M0 7h14" stroke="${q[2]}" stroke-width="${q[3]}"${q[4] ? ' stroke-dasharray="4 3"' : ''}/></svg>${esc(q[0])}</span>`).join('')}</p>`;
      if (P.lv === 'school' && !me.length) s += '<p style="margin-top:10px">Single years at one school rest on too few people to draw.</p>';
    } else s = '<p>One year has been published in this form, so there is no line to draw yet.</p>';
    const so = C.src[m.s], ys = [...new Set(pts.map(q => q[0]))].sort((a, b) => a - b); const u = ys.length > 1 ? { e: 't-' + k, t: `${P.n}: ${m.n} over time`, kind: 'lines', m: m.n, pct: m.z ? 1 : 0, dp: m.d, x: ys.map(y => Y(y, k)), series: ln.filter(q => q[1].length).map((q, i) => ({ n: q[0], c: ['#0B1A2E', '#2F6F66', '#7C8AA2'][q[2] === '#0B1A2E' ? 0 : i === ln.length - 1 && P.lv !== 'en' ? 2 : 1], v: ys.map(y => (q[1].find(z => z[0] === y) || [])[1] ?? null) })), src: src(m.s) } : null; box.innerHTML = `<div>${s}</div><div>${useB(u, m.n + ' over time')}<p>${m.w}</p><p><a href="${so[2]}">${esc(so[0])}</a></p></div>`;
  }
  /* bars with a tick for the comparison */
  const bars = (r, tick, d, a = '', z = '%') => { const mx = Math.max(...r.flatMap(q => [q[1], q[2] || 0, q[3] || 0])) || 1; return `<div class="on-b${tick === 'England' ? ' en' : ''}">${r.map(q => `<span>${esc(q[0])}</span><b>${a}${num(q[1], d)}${z}</b><div data-say="${esc(`<b>${esc(q[0])}</b>${esc(P.n)} ${a}${num(q[1], d)}${z}${q[2] != null ? `<br>${esc(tick)} ${a}${num(q[2], d)}${z}` : ''}${q[3] != null ? `<br>${esc(q[4])} ${a}${num(q[3], d)}${z}` : ''}`)}"><i style="width:${(q[1] / mx * 100).toFixed(1)}%"></i>${q[2] != null ? `<u style="left:${(q[2] / mx * 100).toFixed(1)}%"></u>` : ''}${q[3] != null ? `<s style="left:${(q[3] / mx * 100).toFixed(1)}%"></s>` : ''}</div>`).join('').replace(/(<b>.*?<\/b>)(<div data-say=.*?<\/div>)/g, '$2$1')}</div>`; };
  const key = (t, u) => `<p class="on-c" style="margin:0 0 12px"><span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M0 2h14v10H0z" fill="#0B1A2E"/></svg>${esc(P.n)}</span><span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 0v14" stroke="${t === 'England' ? '#7C8AA2' : '#2F6F66'}" stroke-width="3"/></svg>${esc(t)}</span>${u ? `<span>${icon('la')}${esc(u)}</span>` : ''}</p>`;
  /* Use this, on every chart and table here: u is what the slide, picture and data file are made from (Look.spec in /assets/look/look.js) */
  const USE = [], keyOf = u => u.e || SLUG(u.t.replace(/^[^:]*: /, '')); const useB = (u, w = '') => u ? `<button type="button" class="btn use" data-e="${esc(keyOf(u))}" data-u="${USE.push(u) - 1}"${w ? ` aria-label="Use this: ${esc(w)}"` : ''}>Use this</button>` : '';
  const sheet = (h, b, u) => `<section class="on-s">${u ? `<div class="on-hd"><h3>${h}</h3>${useB(u, plain(h))}</div>` : `<h3>${h}</h3>`}${b}</section>`;
  const plain = t => { const d = document.createElement('div'); d.innerHTML = t; return d.textContent; };
  const src = (...k) => 'DfE, ' + k.map(q => C.src[q] && C.src[q][0]).filter(Boolean).join('; '), pairs = (rows, vs, o = {}) => ({ kind: 'pairs', m: o.m || P.n, vs, dp: o.d || 0, pct: o.z == null, a: o.a, rows: rows.map(q => [q[0], q[1], vs ? q[2] ?? null : null, (o.a || '') + num(q[1], o.d || 0) + (o.z == null ? '%' : o.z)]) });
  const rowUse = (k, v) => { const m = M[k], a = against(k); return v == null ? null : { e: 'r-' + k, t: `${P.n}: ${m.n.replace(/^SEN|^./, c => c)} ${F(k, v)}${a.length ? `, against ${F(k, a[0][2])} ${a[0][0] === 'sim' ? 'in similar schools' : 'in ' + a[0][1]}` : ''}`, kind: 'bars', m: m.n, dp: m.w1 ? (Number.isInteger(v) && a.every(q => Number.isInteger(q[2])) ? 0 : 1) : m.d, pct: m.z ? 1 : 0, rows: [[P.n, v, 'me', F(k, v)], ...a.map((q, i) => [q[1], q[2], i ? '' : 'on', F(k, q[2])])], src: src(m.s) }; };

  /* Double disadvantage: pupils with special educational needs who are also eligible for free school meals. Published for areas only, so a school's page gives its council's. */
  function double(a, e, c) {
    const d = (a.dd || {})[P.ph], g = e.dd[P.ph], w = P.ph === 'P' ? 'primary' : 'secondary', n = nm(c), sc = P.lv === 'school', en = c === EN, on = P.n; if (!d || !d.who) return ''; P.n = n;
    const W = ['SEN and free school meals', 'SEN only', 'Free school meals only', 'Neither'], q = W.map((t, i) => [t, d.who[i], en ? null : g.who[i]]), note = sc ? ` The DfE publishes this for a local authority, not for a school, so these are ${esc(n)}’s figures.` : '';
    let o = `<div class="on-dd" id="on-dd"><h3 class="on-gh">Double disadvantage</h3>${sheet(`${num(d.who[0], 1)}% of ${w} pupils in ${esc(n)} have special educational needs and are eligible for free school meals`, `<p>${num(d.fsm[0], 1)}% of pupils with SEN are eligible, against ${num(d.fsm[1], 1)}% of pupils without.${en ? '' : ` In England it is ${num(g.fsm[0], 1)}% and ${num(g.fsm[1], 1)}%.`} SEN means SEN support or a plan, January 2026.${note}</p>${en ? '' : key('England')}${bars(q, 'England', 1)}`, { e: 'both', t: `${n}: ${num(d.who[0], 1)}% of ${w} pupils have both SEN and free school meals`, ...pairs(q, en ? '' : 'England', { d: 1, m: `${n}, share of all ${w} pupils` }), src: src('dd') })}`;
    const z = d.res || g.res, zn = d.res ? n : 'England', R = ['Disadvantaged, with SEN', 'With SEN only', 'Disadvantaged only', 'Neither']; P.n = zn;
    if (z) {
      const p = P.ph === 'P', f = R.map((t, i) => [t, z[i][0], zn === 'England' ? null : g.res[i][0]]), dp = p ? 0 : 1, u = p ? '%' : '';
      o += sheet(p ? `${num(z[0][0], 0)}% of ${zn === 'England' ? 'England’s ' : ''}disadvantaged pupils with SEN ${zn === 'England' ? '' : `in ${esc(zn)} `}met the expected standard, against ${num(z[3][0], 0)}% with neither` : `England’s disadvantaged pupils with SEN averaged ${num(z[0][0], 1)} in Attainment 8, against ${num(z[3][0], 1)} with neither`, `<p>${p ? 'Expected standard in reading, writing and maths, 2025/26 (revised).' : 'Attainment 8, 2025/26 (provisional). The DfE publishes GCSE results for this overlap for England only.'} Here “disadvantaged” means eligible for free school meals at any time in the past six years, or in care, which is wider than the chart above.</p>${zn === 'England' ? '' : key('England')}${bars(f, 'England', dp, '', u)}`, { t: p ? `${zn}: expected standard in reading, writing and maths, by disadvantage and SEN` : 'England: Attainment 8 by disadvantage and SEN', ...pairs(f, zn === 'England' ? '' : 'England', { d: dp, z: p ? undefined : '', m: `${zn}, ${p ? 'met the expected standard' : 'average Attainment 8'}` }), src: src('dd' + P.ph) });
    }
    P.n = on; return o + '</div>';
  }

  /* The similar schools: a dot for each on one measure, then which they are. Files: near/<phase>.json (names) and near/<phase>_<measure>.json. */
  const NK = { S: ['a8', 'em5', 'pa2', 'abs2', 'susp', 'ppp', 'sup', 'ehc', 'ptr', 'stay', 'nff'], P: ['rwm', 'read', 'writ', 'mat', 'pa2', 'abs2', 'ppp', 'sup', 'ehc', 'ptr', 'stay', 'nff'] };
  const SHORT = { a8: 'Attainment 8', em5: 'English and maths', rwm: 'Reading, writing and maths', read: 'Reading', writ: 'Writing', mat: 'Maths', pa2: 'Persistent absence', abs2: 'Absence', susp: 'Suspensions', ppp: 'Pupil premium', sup: 'SEN support', ehc: 'Plans', ptr: 'Pupils for every teacher', stay: 'Teachers who stay', nff: 'Funding' };
  let nk = '';
  const nearKeys = l => { if (P.lv !== 'school') return []; const all = NK[P.ph].filter(k => own(k) != null); return !l || l.id === 'similar' ? all : all.filter(k => (l[P.ph] || []).includes(k)); };
  /* Your own group (30 December 2026): the reader's comparison in place of the 50. Rules set against the school on screen, then schools added
     or taken out by name, so the same rules follow to another school. No rule rests on results, so a group cannot be drawn up to flatter.
     Kept in this browser; a link carries it after the #, which no server is sent: #g=mi10.pp5+136203-131752 */
  const RULE = {
    w: ['Where', { la: ['The same local authority'], rg: ['The same region'], mi5: ['Within 5 miles'], mi10: ['Within 10 miles'], mi20: ['Within 20 miles'], mi40: ['Within 40 miles'] }],
    pp: ['Pupil premium', { pp5: ['Within 5 points'], pp10: ['Within 10 points'] }],
    se: ['SEN support and plans', { se3: ['Within 3 points'], se6: ['Within 6 points'] }],
    sz: ['Size', { sz20: ['Within 20%'], sz50: ['Within 50%'] }],
    ad: ['Admissions', { ad: ['The same: selective or not'] }]
  }, MOST = 200;
  const blank = () => ({ c: {}, add: [], del: [] }), code = g => Object.keys(RULE).map(k => g.c[k]).filter(Boolean).join('.') + g.add.map(u => '+' + u).join('') + g.del.map(u => '-' + u).join('');
  const parse = s => { const g = blank(); (s.match(/^[a-z0-9.]+/) || [''])[0].split('.').forEach(v => { for (const k in RULE) if (Object.hasOwn(RULE[k][1], v)) g.c[k] = v; }); for (const m of s.matchAll(/([+-])(\d{6})(?!\d)/g)) { const l = m[1] === '+' ? g.add : g.del; if (l.length < MOST && !l.includes(+m[2])) l.push(+m[2]); } return g; };
  let G = blank(), gOn = false;
  { let s = ''; try { s = localStorage.getItem('one-group') || ''; } catch (e) { /* private window */ } const h = /^#g=([\w.+-]*)$/.exec(decodeURIComponent(location.hash)); G = parse(h ? h[1] : s.replace(/^!/, '')); gOn = h ? true : s[0] === '!'; }
  const keepG = () => { try { localStorage.setItem('one-group', (gOn ? '!' : '') + code(G)); } catch (e) { /* private window */ } if (/^#g=/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search); };
  const names = async () => { const N = await get(`near/${P.ph}.json`); if (!N.at) N.at = new Map(N.u.map((u, i) => [u, i])); return N; };
  const has = (g = G) => Object.keys(g.c).length > 0 || g.add.length > 0;
  /* the schools of the group: positions in the phase's list */
  async function members() {
    const N = await names(), ph = P.ph, me = N.at.get(+P.id), c = G.c, ok = new Set(); if (me == null) return { N, ix: [] };
    if (Object.keys(c).length) {
      const need = { w: ['at'], sz: ['at'], ad: ['at'], pp: ['ppp'], se: ['sup', 'ehc'] }, f = {}; await Promise.all([...new Set(Object.keys(c).flatMap(k => need[k]))].map(async k => { f[k] = await get(`near/${ph}_${k}.json`); }));
      const n = v => +v.replace(/\D/g, ''), T = [], reg = i => N.la[i] < 0 ? '' : (C.names[N.las[N.la[i]]] || [])[2], A = f.at;
      if (c.w === 'la') T.push(i => N.la[i] === N.la[me]); else if (c.w === 'rg') { const r = reg(me); T.push(i => reg(i) === r); }
      else if (c.w) { const d = n(c.w) * 16.09344; T.push(i => A.e[i] != null && A.e[me] != null && Math.hypot(A.e[i] - A.e[me], A.n[i] - A.n[me]) <= d); }          /* the grid is in units of 100 metres */
      const by = (l, d) => T.push(i => l(i) != null && l(me) != null && Math.abs(l(i) - l(me)) <= d + 1e-9);
      if (c.pp) by(i => f.ppp[i], n(c.pp)); if (c.se) by(i => f.sup[i] == null || f.ehc[i] == null ? null : f.sup[i] + f.ehc[i], n(c.se));
      if (c.sz) by(i => A.sz[i], A.sz[me] * n(c.sz) / 100); if (c.ad && A.sel) T.push(i => A.sel[i] === A.sel[me]);
      N.u.forEach((u, i) => { if (T.every(t => t(i))) ok.add(i); });
    }
    const rule = ok.size; let ad = 0, de = 0; for (const u of G.add) { const i = N.at.get(u); if (i != null && !ok.has(i) && i !== me) { ok.add(i); ad++; } } for (const u of G.del) if (ok.delete(N.at.get(u))) de++; ok.delete(me);
    return { N, ix: [...ok], ad, de };
  }
  const lcf = s => s[0].toLowerCase() + s.slice(1);
  /* the group in words, which go wherever a chart of it goes */
  function told(m) {
    const c = G.c, w = `${P.ph === 'P' ? 'primary' : 'secondary'} schools`, z = [], by = {}, t = v => lcf(Object.values(RULE).map(r => r[1][v]).find(Boolean)[0]);
    if (c.pp) z.push(`pupil premium ${t(c.pp)}`); if (c.se) z.push(`SEN ${t(c.se)}`); if (c.sz) z.push(`size ${t(c.sz)}`); if (c.ad && P.ph === 'S') z.push('the same kind of admissions');
    if (!Object.keys(c).length) return m.ix.length === 1 ? 'One school chosen by name' : `${m.ix.length} schools chosen by name`;
    const hand = [m.ad ? `${m.ad} added` : '', m.de ? `${m.de} taken out` : ''].filter(Boolean);
    return `${w[0].toUpperCase() + w.slice(1)}${c.w ? { la: ` in ${nm(P.la)}`, rg: ` in ${nm(P.rg)}` }[c.w] || ' ' + t(c.w) : ''}${z.length ? `${c.w ? ',' : ''} with ${and(z)}` : ''}${hand.length ? `; ${hand.join(' and ')} by name` : ''}`;
  }
  const mid = l => { const s = l.slice().sort((a, b) => a - b), n = s.length; return n < 3 ? null : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const groupLink = () => location.origin + '/one/' + url(P.id, st().l, P.ph).slice(5) + '#g=' + code(G);
  const panel = () => `<details class="on-gp"${has() ? '' : ' open'}><summary>${has() ? 'Change your group' : 'Choose your group'}</summary><div class="on-gr">${Object.keys(RULE).filter(k => k !== 'ad' || P.ph === 'S').map(k => `<label><span>${RULE[k][0]}</span><select data-gr="${k}"><option value="">Any</option>${Object.entries(RULE[k][1]).map(([v, t]) => `<option value="${v}"${G.c[k] === v ? ' selected' : ''}>${t[0]}</option>`).join('')}</select></label>`).join('')}</div><div class="on-ga"><label for="on-gq">Add a school by name</label><input id="on-gq" type="search" autocomplete="off" placeholder="${P.ph === 'P' ? 'Primary' : 'Secondary'} school or town"><div id="on-gl"></div></div><details class="on-gt"><summary>Paste a list, such as your official 50</summary><p>Schools can see their official 50 similar schools in Ofsted’s IDSR and on the DfE’s schools platform. Copy that list, URNs or names, and paste it here. It takes the place of any group you have set.</p><textarea id="on-gx" rows="4" spellcheck="false" aria-label="The schools on your list, by URN or name"></textarea><button type="button" class="btn" data-g="paste">Compare with this list</button><div id="on-gm" role="status"></div></details><p class="on-gn">Each choice is set against ${esc(P.n)}. Results are not among them, so a group cannot be picked for its results. It is kept in this browser only, and so is a list you paste.</p><p class="on-gb"><button type="button" class="btn" data-g="link">Copy a link to this group</button><button type="button" class="btn" data-g="clear">Start again</button></p></details>`;
  async function addList() {
    const q = $('#on-gq'), out = $('#on-gl'), w = words(q.value).split(' ').filter(Boolean); if (!w.length) { out.innerHTML = ''; return; } const v = q.value, N = await names(), m = await members(); if (!q.isConnected || q.value !== v) return;
    if (!N.w) N.w = N.n.map((n, i) => ' ' + words(n + ' ' + (N.la[i] < 0 ? '' : nm(N.las[N.la[i]])))); const inn = new Set(m.ix), hit = [];
    N.w.forEach((t, i) => { if (N.u[i] !== +P.id && !inn.has(i) && w.every(x => t.includes(' ' + x))) hit.push(i); }); hit.sort((a, b) => N.w[b].startsWith(' ' + words(v)) - N.w[a].startsWith(' ' + words(v)) || N.n[a].localeCompare(N.n[b]));
    out.innerHTML = hit.slice(0, 8).map(i => `<button type="button" data-ga="${N.u[i]}"><b>Add</b> ${esc(N.n[i])}<small>${N.la[i] < 0 ? '' : esc(nm(N.las[N.la[i]]))}</small></button>`).join('') || '<p>No other school by that name in this phase.</p>';
  }
  /* a pasted list: URNs anywhere in it, or names one to a line (with the local authority to tell two of a name apart). Only what matches a school here is kept. */
  async function pasteList() {
    const x = $('#on-gx'), raw = x.value, N = await names(), got = new Set(), lost = new Set(), twice = []; if (!x.isConnected) return;
    if (!N.by) { N.by = new Map(); N.n.forEach((n, i) => { const w = words(n); N.by.set(w, (N.by.get(w) || []).concat(i)); }); }
    let miss = 0; const all = raw.match(/(?<!\d)\d{6}(?!\d)/g) || [];
    all.forEach(u => { if (+u === +P.id) return; N.at.has(+u) ? got.add(+u) : lost.add(u); });
    if (!all.length) raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
      const cell = [l, ...l.split('\t'), ...l.split(/[;,]/)].find(c => N.by.has(words(c))); if (!cell) { miss++; return; }
      let f = N.by.get(words(cell)); if (f.length > 1) f = f.filter(i => N.la[i] >= 0 && (' ' + words(l) + ' ').includes(' ' + words(nm(N.las[N.la[i]])) + ' ')); if (f.length !== 1) twice.push(cell.trim()); else if (N.u[f[0]] !== +P.id) got.add(N.u[f[0]]);
    });
    const kind = P.ph === 'P' ? 'primary' : 'secondary', say = [];
    if (!got.size) say.push(raw.trim() ? `No ${kind} school was found in that. Paste each school’s URN, the six-digit number, or its full name on a line of its own.` : 'Paste a list first.');
    else say.push(`${got.size === 1 ? 'One school' : got.size + ' schools'} found and used.${got.size > MOST ? ` Only the first ${MOST} are compared.` : ''}`);
    if (lost.size) say.push(`${lost.size === 1 ? 'One number is' : lost.size + ' numbers are'} not a ${kind} school listed here: ${[...lost].slice(0, 12).join(', ')}${lost.size > 12 ? ' and others' : ''}. A school that has closed or become an academy has a new number.`);
    if (twice.length) say.push(`More than one school is called ${and([...new Set(twice)].slice(0, 6).map(esc))}. Use the URN, or put the local authority on the same line.`);
    if (miss && got.size) say.push(`${miss === 1 ? 'One line' : miss + ' lines'} matched no school.`);
    if (got.size) { G = blank(); G.add = [...got].slice(0, MOST); $('#on-gw').innerHTML = panel(); const d = $('.on-gp'); d.open = true; d.querySelector('.on-gt').open = true; $('#on-gx').value = raw; await changeG(); }
    const m = $('#on-gm'); if (m) m.innerHTML = say.map(t => `<p>${t}</p>`).join(''); const b = $('[data-g="paste"]'); if (b) b.focus();
  }
  const changeG = () => { gOn = true; keepG(); const s = $('#on-near .on-gp summary'); if (s) s.textContent = has() ? 'Change your group' : 'Choose your group'; return near(); };

  const keysB = (ks, k) => ks.length > 1 && !EMB ? `<div class="on-ks" role="group" aria-label="Measure">${ks.map(q => `<button type="button" data-nk="${q}" aria-pressed="${q === k}">${SHORT[q]}</button>`).join('')}</div>` : '';
  /* the whole group on every measure at once: this school, the middle school, how many were lower and higher */
  async function every(box) {
    const me = P, g = await members(), ks = nearKeys(), V = await Promise.all(ks.map(k => get(`near/${P.ph}_${k}.json`))); if (P !== me || !box.isConnected) return;
    const rows = ks.map((k, i) => { const v = own(k), d = g.ix.map(j => V[i][j]).filter(z => z != null), a = mid(d); return [M[k].n, F(k, v), a == null ? '–' : F(k, a), String(d.filter(z => z < v).length), String(d.filter(z => z > v).length), String(d.length)]; }), h = ['Measure', P.n, 'Middle of the group', 'Lower', 'Higher', 'With a figure'];
    box.innerHTML = `<div class="on-hd"><p>Lower and higher count the schools in the group. Neither is better or worse in itself.</p>${useB({ e: '', t: `${P.n} beside ${g.ix.length} ${g.ix.length === 1 ? 'school' : 'schools'} chosen by the reader`, kind: 'table', table: [h, ...rows], src: src(...new Set(ks.map(k => M[k].s))) + `. The group: ${lcf(told(g))}` }, 'every measure beside your group')}</div><div class="on-x"><table><thead><tr>${h.map(t => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((t, i) => i ? `<td>${t}</td>` : `<th scope="row">${esc(t)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  const nearBox = l => { const ks = nearKeys(l); if (!ks.length) return ''; const T = P.r.nn && P.r.nn.length, mine = gOn || !T; return `<section class="on-s on-near" id="on-near" data-ks="${ks}">${EMB ? '' : `<div class="on-seg" role="group" aria-label="Compare with">${T ? `<button type="button" data-gs="0" aria-pressed="${!mine}">Its ${T} similar schools</button>` : ''}<button type="button" data-gs="1" aria-pressed="${mine}">Your own group</button></div>${T ? '<p class="on-50"><button type="button" data-g="mine50">Have your official 50 from Ofsted? Paste it here</button></p>' : ''}<div id="on-gw"${mine ? '' : ' hidden'}>${mine ? panel() : ''}</div>`}<div id="on-nd"><p class="on-wait" role="status">Finding the schools…</p></div></section>`; };
  async function near() {
    const box = $('#on-nd'); if (!box) return; const ks = $('#on-near').dataset.ks.split(','), k = ks.includes(nk) ? nk : ks[0], me = P, mine = gOn || !P.r.nn, now = near.n = (near.n || 0) + 1;
    if (mine && !has()) { box.innerHTML = `<h3>Choose the schools to set ${esc(P.n)} beside</h3><p>Pick at least one rule, or add schools by name.${P.r.nn ? '' : ' There is no list of similar schools for this one, so a group of your own is the way to compare it.'}</p>`; return; }
    let N, V, mb; try { mb = mine ? await members() : { N: await names() }; N = mb.N; V = await get(`near/${P.ph}_${k}.json`); } catch (e) { box.innerHTML = '<p style="margin:0">The schools did not load. Please reload the page.</p>'; return; }
    if (P !== me || !box.isConnected || now !== near.n) return; const ix = mine ? mb.ix : P.r.nn.map(u => N.at.get(u)).filter(i => i != null), T = mine ? ix.length : P.r.nn.length, how = mine ? told(mb) : '';
    if (mine && (!T || T > MOST)) { box.innerHTML = `<h3>${T ? `${num(T, 0)} schools fit, which is too many to compare` : 'No school fits all of that'}</h3><p>${esc(how)}. ${T ? `Add a rule or tighten one, to bring it to ${MOST} or fewer.` : 'Loosen a rule, or add schools by name.'}</p>`; return; }
    const v = own(k), all = ix.map(i => ({ u: N.u[i], n: N.n[i], c: N.la[i] < 0 ? '' : N.las[N.la[i]], v: V[i] })), d = all.filter(q => q.v != null).sort((a, b) => a.v - b.v), avg = mine ? mid(d.map(q => q.v)) : (P.r.v[k] || [])[1], en = hd(EN, k), m = M[k], AV = mine ? 'Middle of the group' : 'Similar schools', AVL = mine ? 'The middle school of the group' : 'Similar schools together';
    if (!d.length) { box.innerHTML = `<h3>No school in this group has a figure for ${esc(SHORT[k])}</h3>${keysB(ks, k)}<p>${esc(how)}.</p>`; return; }
    const lo = d.filter(q => q.v < v).length, hi = d.filter(q => q.v > v).length, eq = d.length - lo - hi, W = EMB ? Math.max(345, Math.min(1080, innerWidth - 44)) : narrow() ? 345 : 1080, R = W < 640 ? 5.2 : W < 1000 ? 7 : 8.5, z = [v, ...d.map(q => q.v), ...(avg == null ? [] : [avg]), ...(en == null ? [] : [en])], a = Math.min(...z), b = Math.max(...z), X = q => +(R + 8 + (q - a) / ((b - a) || 1) * (W - 2 * R - 16)).toFixed(1);
    /* each dot sits as near the line as the ones already placed allow */
    const put = []; for (const q of d) { const x = X(q.v); let y = 0; for (let n = 0; n < 60; n++) { y = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * (R * .9); if (put.every(o => (o.x - x) ** 2 + (o.y - y) ** 2 >= (2 * R + 1) ** 2)) break; } put.push({ ...q, x, y }); }
    const up = Math.max(R * 3.4, ...put.map(q => Math.abs(q.y) + R)) + 8, H0 = up * 2 + 58, c = up + 26, last = m.wh || (k === 'pa2' || k === 'abs2' ? 'autumn and spring terms, 2025/26' : k === 'stay' ? 'the latest three years' : Y(C.last[k], k));
    let s = `<path d="M4 ${c}H${W - 4}" stroke="#C4CBD6" stroke-width="1.5"/>`; const lab = [];
    if (en != null) { s += `<path d="M${X(en)} ${c - up}V${c + up}" stroke="#7C8AA2" stroke-width="2.5"${pt(X(en), c - up, `<b>England</b>${m.n} ${F(k, en)}`)}/>`; lab.push([X(en), 'England ' + F(k, en)]); }
    if (avg != null) { s += `<path d="M${X(avg)} ${c - up}V${c + up}" stroke="#2F6F66" stroke-width="2.5" stroke-dasharray="5 4"${pt(X(avg), c + up, `<b>${AVL}</b>${m.n} ${F(k, avg)}`)}/>`; lab.push([X(avg), AV + ' ' + F(k, avg)]); }
    s += put.map(q => `<circle class="dot" cx="${q.x}" cy="${(c + q.y).toFixed(1)}" r="${R}" fill="#2F6F66" stroke="#fff"${pt(q.x, (c + q.y).toFixed(1), `<b>${esc(q.n)}</b>${esc(nm(q.c))}<br>${m.n} ${F(k, q.v)}<br><i>Open this school</i>`, q.u)}/>`).join('');
    s += `<g class="slide" style="--from:${(W / 2 - X(v)).toFixed(0)}px"><path d="M${X(v)} ${c - R * 1.75}l${R * 1.75} ${R * 1.75}l${-R * 1.75} ${R * 1.75}l${-R * 1.75} ${-R * 1.75}z" fill="#0B1A2E" stroke="#fff" stroke-width="2"${pt(X(v), c, `<b>${esc(P.n)}</b>${m.n} ${F(k, v)}`)}/></g>`;
    const an = x => x < W * .28 ? 'start' : x > W * .72 ? 'end' : 'middle'; lab.forEach((q, i) => { s += `<text x="${q[0]}" y="${i || lab.length < 2 ? c + up + 20 : 14}" text-anchor="${an(q[0])}">${esc(q[1])}</text>`; });
    const said = `${lo ? `${lo} of the ${d.length} ${lo === 1 ? 'was' : 'were'} lower` : `None of the ${d.length} was lower`}${eq ? ', ' : ' and '}${hi || 'none'} higher${eq ? ` and ${eq} the same` : ''}`, cs = {}, g = all.filter(q => q.c === P.la).length; all.forEach(q => { const w = nm((C.names[q.c] || [])[2] || ''); if (w) cs[w] = (cs[w] || 0) + 1; });
    const rs = Object.entries(cs).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])), t = `${m.n} here is ${F(k, v)}. Among ${mine ? d.length === T ? `the ${T} schools in ${EMB ? 'the chosen' : 'your'} group` : `the ${d.length} of the ${T} schools in ${EMB ? 'the chosen' : 'your'} group with a figure` : d.length === T ? `its ${T} similar schools` : `the ${d.length} of its ${T} similar schools with a figure`}, ${said.replace(/^(\d+|None) of the \d+/, (_, n) => n === 'None' ? 'none' : n)}`;
    const tab = [['School', 'Local authority', m.n], [P.n, nm(P.la), F(k, v)], ...(mine && avg != null ? [['The middle school of the group', '', F(k, avg)]] : []), ...all.slice().sort((x, y) => x.n.localeCompare(y.n)).map(q => [q.n, nm(q.c), F(k, q.v)])], open = box.querySelector('.on-who') && box.querySelector('.on-who').open, ev = box.querySelector('.on-ev') && box.querySelector('.on-ev').open;
    box.innerHTML = `<div class="on-hd"><h3>${esc(t)}</h3>${useB({ svg: 1, el: '#on-near svg.on-dots', e: 'near-' + k, t: `${P.n}: ${m.n} beside ${mine ? `${T} ${T === 1 ? 'school' : 'schools'} chosen by the reader` : `${T} similar schools`}`, table: tab, src: src(m.s) + (mine ? `. The group: ${lcf(how)}` : '') }, mine ? 'your group' : 'the similar schools')}</div>${mine ? `<p class="on-how">${esc(how)}.${avg == null ? ' With fewer than three schools no middle is given.' : ''}</p>` : ''}${keysB(ks, k)}<svg class="on-dots" viewBox="0 0 ${W} ${H0.toFixed(0)}" role="img" aria-label="${esc(t)}. The table below names each one.">${s}</svg><p class="on-c"><span>${icon('me')}${esc(P.n)}</span><span>${icon('sim')}${mine ? 'A school in the group' : 'A similar school'}</span><span>${last[0].toUpperCase() + last.slice(1)}</span></p><details class="on-who"><summary>${mine ? `The ${T === 1 ? 'school' : T + ' schools'}, and where ${T === 1 ? 'it is' : 'they are'}` : `Which ${T} schools, and where they are`}</summary><p>${g ? `${g} ${g === 1 ? 'is' : 'are'} in ${esc(nm(P.la))}. ` : `None is in ${esc(nm(P.la))}. `}By region: ${and(rs.map(q => `${esc(q[0])} ${q[1]}`))}.${T > all.length ? ` ${T - all.length} ${T - all.length === 1 ? 'has' : 'have'} no page here.` : ''}${mine ? '' : ` They were matched on intake, never on this year’s results. <a href="${url(P.id, 'similar', P.ph)}">How they were chosen</a>`}</p><div class="on-x"><table><thead><tr><th scope="col">School</th><th scope="col">Local authority</th><th scope="col">${m.n}</th>${mine && !EMB ? '<td></td>' : ''}</tr></thead><tbody>${all.slice().sort((x, y) => x.n.localeCompare(y.n)).map(q => `<tr><td><a href="${url(q.u, st().l, P.ph)}">${esc(q.n)}</a></td><td>${esc(nm(q.c))}</td><td>${F(k, q.v)}</td>${mine && !EMB ? `<td><button type="button" class="on-out" data-gd="${q.u}" aria-label="Take out ${esc(q.n)}">Take out</button></td>` : ''}</tr>`).join('')}</tbody></table></div></details>${mine && !EMB ? '<details class="on-ev"><summary>Every measure beside your group</summary><div class="on-et"></div></details>' : ''}`;
    if (open) box.querySelector('.on-who').open = true; if (ev && mine) box.querySelector('.on-ev').open = true;
  }

  const X = {
    async subj() {
      if (P.ph !== 'S') return '';
      const e = await get(`a/${EN}.json`), en = Object.fromEntries(e.S.subj || []), sc = P.lv === 'school'; let r = sc ? P.r.subj : (P.a.S || {}).subj; if (!r) return '';
      const sim = sc && r.some(q => q[2] != null), t = sim ? 'Similar schools' : 'England';
      r = r.filter(q => !['Mathematics', 'English Language', 'English Literature'].includes(q[0])).slice(0, 16).map(q => [q[0], q[1], P.lv === 'en' ? null : sim ? q[2] : en[q[0]] || 0]);
      return sheet('What pupils take at GCSE', `<p>Entries for every 100 pupils at the end of key stage 4 in 2025/26, leaving out English and maths, which almost everyone takes. ${sc ? 'A subject with fewer than 10 entries is not shown. ' : ''}Provisional.</p>${P.lv === 'en' ? '' : key(t)}${bars(r, t, 0, '', '')}`, { t: `${P.n}: what pupils take at GCSE`, ...pairs(r, P.lv === 'en' ? '' : t, { z: '', m: `${P.n}, entries for every 100 pupils` }), src: src('subj') });
    },
    async need() {
      const e = await get(`a/${EN}.json`), en = Object.fromEntries((e[P.ph] || {}).need || []), sc = P.lv === 'school', c = sc ? await get(`a/${P.la}.json`) : P.a, by = sc ? Object.fromEntries((c[P.ph] || {}).need || []) : {}, r = sc ? P.r.need : (P.a[P.ph] || {}).need; let o = '';
      if (r && r.length) {
        const q = r.map(q => [NEED[q[0]], q[1], P.lv === 'en' ? null : en[q[0]] ?? null, sc ? by[q[0]] ?? null : null, sc ? nm(P.la) : '']), d = q.filter(z => z[2] != null).sort((a, b) => Math.abs(b[1] - b[2]) - Math.abs(a[1] - a[2]))[0];
        const h = d && Math.abs(d[1] - d[2]) >= .5 ? `${d[0]} is where this ${sc ? 'school' : 'area'} differs most from England: ${num(d[1], 1)}% of pupils, against ${num(d[2], 1)}%` : 'The needs behind that support';
        o = sheet(h, `<p>The main type of need of every pupil on SEN support or with a plan, as a share of all pupils. ${sc && P.r.more ? 'Other needs are recorded here, each for fewer than 10 pupils, and are not named.' : ''}</p>${P.lv === 'en' ? '' : key('England', sc ? nm(P.la) : '')}${bars(q, 'England', 1)}`, { t: `${P.n}: the needs behind SEN support and plans`, ...pairs(q, P.lv === 'en' ? '' : 'England', { d: 1, m: `${P.n}, share of all pupils` }), src: src('sen') });
      }
      if (P.r && P.r.unit) o += sheet('Specialist provision', `<p style="margin:6px 0 0">The school has a unit or resourced provision for ${and(P.r.unit.map(u => UNIT[u] || u))}.</p>`);
      return o + double(c, e, sc ? P.la : P.id);
    },
    va() {
      const v = P.lv === 'school' && P.r.p16; if (!v) return '';
      const [a, lo, hi] = v.va || [], p = v.va && (lo > 0 ? 'Students did better here than others in England who started with the same GCSE results: the whole range is above zero.' : hi < 0 ? 'Students did less well here than others in England who started with the same GCSE results: the whole range is below zero.' : 'The range includes zero, so the figure cannot be told apart from the England average.');
      const sg = z => (z > 0 ? '+' : z < 0 ? '−' : '') + num(Math.abs(z), 2);
      return sheet('A levels, allowing for where students started', `${v.g ? `<p>The average A level grade was ${esc(v.g)}.</p>` : ''}${p ? `<p style="margin:0">Value added is ${sg(a)} of a grade for each entry, with a likely range from ${sg(lo)} to ${sg(hi)}. ${p}</p>` : ''}`);
    },
    async pl() {
      let o = '';
      if (P.r && P.r.pl) { const [, a, b] = P.r.pl; o += sheet('The building and the entry year', `<p style="margin:6px 0 0">${num(b, 0)} pupils in a school built for ${num(a, 0)}, counted in May 2025.${P.r.of ? P.r.of[1] == null ? ` It offered ${P.r.of[0]} places for September 2026, too few to show how many families named it first.` : ` ${num(P.r.of[1], 0)} families named it first for September 2026, and it offered ${num(P.r.of[0], 0)} places.` : ''}</p>`); }
      const c = P.lv === 'school' ? P.la : P.id, f = ((await get(`a/${c}.json`))[P.ph] || {}).fore;
      if (f && f.length > 3) {
        const W = narrow() ? 350 : 700, h = 230, lo = Math.min(...f.map(q => q[1])) * .96, hi = Math.max(...f.map(q => q[1])) * 1.02, x = i => 74 + i / (f.length - 1) * (W - 114), y = v => 16 + (hi - v) / (hi - lo) * (h - 52), a = f[0], z = f[f.length - 1], ch = (z[1] / a[1] - 1) * 100;
        o += sheet(`${esc(nm(c))} expects ${Math.abs(ch) < .5 ? 'about the same number of' : num(Math.abs(ch), 0) + '% ' + (ch < 0 ? 'fewer' : 'more')} ${P.ph === 'P' ? 'primary' : 'secondary'} pupils by ${Y(z[0])}`, `<p>${P.lv === 'en' ? 'Local authorities’ own forecasts added together' : P.lv === 'school' ? 'The local authority’s own forecast for its whole area. There is no forecast for one school' : 'The local authority’s own forecast'}, made in 2025. ${num(a[1], 0)} pupils in ${Y(a[0])}; ${num(z[1], 0)} in ${Y(z[0])}.</p><svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Pupils forecast by year: ${f.map(q => Y(q[0]) + ' ' + num(q[1], 0)).join(', ')}">${[0, 1, 2].map(i => { const v = lo + (hi - lo) * i / 2; return `<path d="M70 ${y(v)}H${W - 20}" stroke="#E3E7ED"/><text x="62" y="${y(v) + 5}" text-anchor="end">${num(Math.round(v / 100) * 100, 0)}</text>`; }).join('')}<path d="${f.map((q, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q[1]).toFixed(1)).join('')}" fill="none" stroke="#0B1A2E" stroke-width="3.5" stroke-dasharray="8 5"/><circle cx="${x(0)}" cy="${y(a[1])}" r="6" fill="#0B1A2E"/>${f.map((q, i) => i % (narrow() ? 3 : f.length > 6 ? 2 : 1) ? '' : `<text x="${x(i)}" y="${h - 8}" text-anchor="middle">${Y(q[0])}</text>`).join('')}${f.map((q, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(q[1]).toFixed(1)}" r="9" fill="transparent"${pt(x(i).toFixed(1), y(q[1]).toFixed(1), `<b>${Y(q[0])}</b>${num(q[1], 0)} pupils`)}/>`).join('')}</svg>`, { t: `${nm(c)}: ${P.ph === 'P' ? 'primary' : 'secondary'} pupils forecast`, kind: 'lines', m: 'Pupils', dp: 0, pct: 0, x: f.map(q => Y(q[0])), series: [{ n: nm(c), c: '#0B1A2E', v: f.map(q => q[1]) }], src: src('cap') });
      }
      return o;
    },
    /* the English Indices of Deprivation: ten steps from the most deprived tenth of England's small areas to the least */
    nb() {
      if (P.lv === 'en') return ''; const TN = ['most deprived tenth', '2nd tenth', '3rd tenth', '4th tenth', '5th tenth', '6th tenth', '7th tenth', '8th tenth', '9th tenth', 'least deprived tenth'];
      if (P.lv === 'school') {
        const d = P.r.nb; if (!d) return ''; const nn = ['All seven together', 'Income', 'Employment', 'Education, skills and training', 'Health and disability', 'Crime', 'Barriers to housing and services', 'Living environment'];
        return sheet('Seven ways of looking at the same streets', `<p>England’s 33,755 small areas are put in order on each measure and cut into tenths. The diamond marks where this one falls.</p><div class="on-ten"><p aria-hidden="true"><i>Most deprived</i><i>Least deprived</i></p>${nn.map((n, i) => `<span${i ? '' : ' class="all"'}>${n}</span><b>${TN[d[i] - 1]}</b><div aria-hidden="true">${TN.map((_, j) => `<i>${j === d[i] - 1 ? icon('me') : ''}</i>`).join('')}</div>`).join('')}</div><p style="margin:14px 0 0">Barriers means how hard housing and local services are to afford and to reach. Living environment means the quality of homes and of the streets outside, such as homes in poor condition and road accidents.</p>`, { t: `${P.n}: deprivation of the streets around it`, kind: 'table', table: [['Measure', 'Where it falls in England'], ...nn.map((n, i) => [n, TN[d[i] - 1]])], src: C.src.imd[0] });
      }
      const t = P.a.nb; if (!t) return ''; const all = t.reduce((a, b) => a + b, 0), top = t[0];
      return sheet(top ? `${num(top, 0)} of its ${num(all, 0)} neighbourhoods ${top === 1 ? 'is' : 'are'} among the most deprived tenth in England` : `None of its ${num(all, 0)} neighbourhoods is among the most deprived tenth in England`, `<p>Every small area in ${esc(P.n)}, by where it falls in England on all seven measures together. An area like the country as a whole would have a tenth of them in each row.</p>${key('England')}${bars(t.map((n, i) => [TN[i][0].toUpperCase() + TN[i].slice(1), n / all * 100, 10]), 'England', 0)}`, { t: `${P.n}: neighbourhoods by deprivation`, ...pairs(t.map((n, i) => [TN[i][0].toUpperCase() + TN[i].slice(1), n / all * 100, 10]), 'England', { m: `${P.n}, share of neighbourhoods` }), src: C.src.imd[0] });
    },
    async cfr() {
      let o = '';
      if (P.lv === 'school') {
        const n = P.r.nff, p = P.r.pp;
        if (n) o += sheet('In pounds', `<p style="margin:6px 0 0">The formula gives a notional £${num(n[0], 0)} for 2026-27${n[1] != null ? `, ${Math.abs(n[1]) < .05 ? 'the same for each pupil as' : num(Math.abs(n[1]), 1) + '% ' + (n[1] > 0 ? 'more' : 'less') + ' for each pupil than'} the year before` : ''}.${p ? ` The pupil premium for disadvantaged pupils adds £${num(p, 0)}.` : ''} Neither figure allows for rising costs.</p>`);
        o += sheet('What the school spends', '<p style="margin:6px 0 0">Still to come. The DfE publishes income, spending and reserves for each school on its financial benchmarking site, which is closed until 5 January 2027.</p>');
      }
      const c = P.lv === 'school' ? P.la : P.id, z = await get(`a/${c}.json`), e = await get(`a/${EN}.json`), f = (z[P.ph] || {}).cfr, g = (e[P.ph] || {}).cfr; if (!f || !f.n) return o;
      const G = { 'Teaching staff': ['E01'], 'Education support staff': ['E03'], 'Supply teaching': ['E02', 'E10', 'E26'], 'Office, premises, catering and other staff': ['E04', 'E05', 'E06', 'E07', 'E08', 'E09', 'E11'], 'Learning resources and ICT': ['E19', 'E20'], 'Energy': ['E16'], 'Other running of the building': ['E12', 'E13', 'E14', 'E15', 'E17', 'E18'], 'Bought-in services': ['E27', 'E28a/b'] };
      const code = q => (q[1].match(/\((E[0-9]+[A-Za-z/]*)\)/) || [])[1], sum = (s, cs) => (s || []).filter(q => cs.includes(code(q))).reduce((t, q) => t + q[2], 0);
      const r = Object.entries(G).map(([n, cs]) => [n, sum(f.sp, cs), c === EN ? null : sum(g && g.sp, cs)]).filter(q => q[1]);
      const y = Object.keys(f.def || {}).pop(), w = P.ph === 'P' ? 'primary' : 'secondary';
      const o2 = P.n; if (P.lv === 'school') P.n = nm(c);
      if (r.length) o += sheet(`What ${esc(nm(c))}’s maintained ${w} schools spend on each pupil`, `<p>Pounds for each pupil in 2024-25, across the ${num(f.n, 0)} ${w} schools ${c === EN ? 'that local authorities maintain' : 'that the local authority maintains'}. Academies report separately and are not included.</p>${c === EN ? '' : key('England')}${bars(r, 'England', 0, '£', '')}`, { t: `${nm(c)}: what maintained ${w} schools spend on each pupil`, ...pairs(r, c === EN ? '' : 'England', { a: '£', z: '', m: `${nm(c)}, pounds for each pupil, 2024-25` }), src: src('cfr') });
      P.n = o2;
      if (y && f.def[y] != null) o += sheet('Reserves', `<p style="margin:6px 0 0">${num(f.def[y], 1)}% of those schools ended 2024-25 in deficit${c === EN ? '' : `, against ${num(g.def[y], 1)}% in England`}. Together their reserves were worth ${num(f.res[y], 1)}% of a year’s income${c === EN ? '' : ` (${num(g.res[y], 1)}% in England)`}.</p>`);
      return o;
    }
  };
  /* What changed here: each release that moved a figure, newest first. A change is taken from the stored figures and rounded once, never from the two on screen. */
  const day = s => new Date(s + (s.length > 7 ? '' : '-15') + 'T12:00').toLocaleDateString('en-GB', s.length > 7 ? { day: 'numeric', month: 'long', year: 'numeric' } : { month: 'long', year: 'numeric' });
  function moved(k, now, was) {
    const m = M[k], v = Math.abs(now - was), d = m.w1 && Number.isInteger(now) && Number.isInteger(was) ? 0 : m.w1 ? 1 : m.d, r = +v.toFixed(d); if (!r) return v ? 'little change' : 'no change';
    return (now > was ? 'up ' : 'down ') + (m.a || '') + num(r, d) + (m.z ? r === 1 ? ' point' : ' points' : '');
  }
  const runs = (o, k) => { const y = C.last[k], a = o && o[k]; if (!a) return []; return (Array.isArray(a) ? a[1].map((v, i) => [a[0] + i, v]) : Object.entries(a).filter(q => q[0] !== 'h').map(q => [+q[0], q[1]])).filter(q => q[1] != null && q[0] >= y - 9 && q[0] <= y).sort((a, b) => a[0] - b[0]); };
  function spark(p, y) {
    if (p.length < 3) return ''; const lo = Math.min(...p.map(q => q[1])), hi = Math.max(...p.map(q => q[1])), y0 = p[0][0], X = q => (6 + (q[0] - y0) / (y - y0) * 108).toFixed(1), Q = q => (28 - (q[1] - lo) / (hi - lo || 1) * 22).toFixed(1); let d = '';
    p.forEach((q, i) => { d += (i && q[0] - p[i - 1][0] === 1 ? 'L' : 'M') + X(q) + ' ' + Q(q); }); const z = p[p.length - 1];
    return `<svg viewBox="0 0 120 34" aria-hidden="true"><path d="${d}" fill="none" stroke="#7C8AA2" stroke-width="2.2" stroke-linejoin="round"/>${mark.me(+X(z), +Q(z), 5)}</svg>`;
  }
  async function released() {
    const e = P.lv === 'en' ? null : (await get(`a/${EN}.json`))[P.ph], o = P.lv === 'school' ? P.r.t : P.a[P.ph], by = {};
    for (const k of new Set(L.flatMap(l => l[P.ph] || []))) {
      if (k === 'stay' || k === 'left' || (M[k].area && P.lv === 'school')) continue;          /* given for three years together, so no single year is set beside another */
      const p = runs(o, k), y = C.last[k], z = p[p.length - 1], b = p[p.length - 2]; if (!z || !b || z[0] !== y || b[0] !== y - 1) continue;
      const q = runs(e, k), f = q[q.length - 1], g = q[q.length - 2];
      const s = C.src[k] ? k : M[k].s; (by[s] = by[s] || []).push({ k, now: z[1], was: b[1], y, p, en: f && g && f[0] === y && g[0] === y - 1 ? moved(k, f[1], g[1]) : '' });
    }
    return Object.keys(by).filter(s => C.src[s][1]).map(s => ({ s, d: C.src[s][1], r: by[s] })).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
  }
  const span = q => q.k === 'abs2' || q.k === 'pa2' ? 'autumn and spring terms, 2024/25 and 2025/26' : q.k === 'first' || q.k === 'met' ? 'September 2025 and September 2026 entry' : q.k === 'fill' ? 'May 2024 and May 2025' : M[q.k].s === 'work' && q.k !== 'sick' ? 'November 2024 and November 2025' : `${Y(q.y - 1, q.k)} and ${Y(q.y, q.k)}`;
  X.chg = async () => {
    const o = (await released()).map(g => { const w = [...new Set(g.r.map(span))]; const u = { t: `${P.n}: ${C.src[g.s][0]}`, kind: 'table', table: [['', 'Before', 'Now', 'Change'], ...g.r.map(q => [M[q.k].n, F(q.k, q.was), F(q.k, q.now), moved(q.k, q.now, q.was)])], src: src(g.s) }; return { d: g.d, h: `<p class="on-day">${day(g.d)}</p><div class="on-hd"><h3><a href="${C.src[g.s][2]}">${esc(C.src[g.s][0])}</a></h3>${useB(u, C.src[g.s][0])}</div>${w.length === 1 ? `<p>Comparing ${w[0]}.</p>` : ''}<ul class="on-chg">${g.r.map(q => `<li><span class="n">${M[q.k].n}${w.length > 1 ? `<small>${span(q)}</small>` : ''}</span>${spark(q.p, q.y)}<span class="f">${F(q.k, q.was)} <i aria-hidden="true">→</i><span class="on-vh"> then </span><b>${F(q.k, q.now)}</b></span><span class="c">${moved(q.k, q.now, q.was).replace(/^./, c => c.toUpperCase())}${q.en ? `<small>England ${q.en}</small>` : ''}</span></li>`).join('')}</ul>` }; });
    if (P.lv === 'school') {
      if (P.r.card) { const c = P.r.card, g = [...L, PD, LG].filter(l => l.g && c[1][l.g]); o.push({ d: c[0], h: `<p class="on-day">${day(c[0])}</p><h3>Inspected by Ofsted</h3><p>${c[1].sg ? `Safeguarding standards: ${c[1].sg.toLowerCase()}. ` : ''}The report card gave these grades.</p><ul class="on-gr">${g.map(l => `<li><i style="background:${GC[c[1][l.g]][0]}"></i><b>${c[1][l.g]}</b><span>${l.n}</span></li>`).join('')}</ul>` }); }
      if (P.r.tr) o.push({ d: P.r.tr[1], h: `<p class="on-day">${day(P.r.tr[1])}</p><h3>Joined ${esc(P.r.tr[0])}</h3><p>The date the DfE’s register gives for joining this trust.</p>` });
    }
    o.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
    return (o.length ? o.map(q => `<section class="on-s">${q.h}</section>`).join('') : few()) + `<section class="on-s on-src"><details><summary>How to read these changes</summary><p>Each line sets the newest figure beside the one a year before it. The small line shows up to ten years, on its own scale, with the diamond at the latest. ${P.lv === 'school' ? 'A single year group at one school is small, so a figure can move several points by chance, and one year’s change is not a trend. ' : ''}A change says nothing about its cause.</p><p>Changes are worked out before rounding, so they can differ by one in the last digit from the two figures shown. Measures with only one published year, or with a year missing or withheld, are left out. So are teachers staying and leaving, which are given for three years together. ${P.lv === 'school' ? 'Joining a trust is listed where the DfE holds a date for it.' : ''}</p></details></section>`;
  };
  function grade(l) {
    if (P.lv === 'school') { const c = P.r.card, g = c && c[1][l.g]; return g ? { g, d: new Date(c[0] + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) } : null; }
    const c = ((P.a.cards || {})[P.ph] || {})[l.g]; return c ? { n: c[0], c: Object.keys(GC).filter(g => c[1][g]).map(g => [g, c[1][g], c[1][g] / c[0] * 100]) } : null;
  }
  const seg = (q, t) => `<i style="flex:${q[1]} 0 0;background:${GC[q[0]][0]};color:${GC[q[0]][1]}">${t && q[2] >= 7 ? Math.round(q[2]) + '%' : ''}</i>`;
  function card(l) {
    if (!l.g) return ''; const g = grade(l), note = 'Inspectors weigh far more than the figures below, which neither explain the grade nor test it.';
    if (P.lv === 'school') return `<div class="on-gl">${g ? `<span class="g"><i style="background:${GC[g.g][0]}"></i>${g.g}</span><p>Ofsted’s grade for ${esc(l.n.toLowerCase().replace('post', 'post'))}, inspected ${g.d}. ${note}</p>` : `<p>Ofsted has not yet published a report card grade for ${esc(l.n.toLowerCase())} here.</p>`}</div>`;
    return g ? sheet(`Ofsted’s grades for ${esc(l.n.toLowerCase())}`, `<p>${num(g.n, 0)} ${P.ph === 'P' ? 'primary' : 'secondary'} schools with a report card. Schools inspected so far are not a fair sample of all schools.</p><div class="on-bar" role="img" aria-label="${g.c.map(q => `${q[0]} ${Math.round(q[2])}%`).join(', ')}">${g.c.map(q => seg(q, 1)).join('')}</div><div class="on-key">${g.c.map(q => `<span><i style="background:${GC[q[0]][0]}"></i>${q[0]} ${Math.round(q[2])}%</span>`).join('')}</div>`, { t: `${P.n}: Ofsted’s grades for ${l.n.toLowerCase()}`, kind: 'stack', rows: [[P.n, Object.keys(GC).map(z => (g.c.find(q => q[0] === z) || [0, 0])[1]), null]], src: `Ofsted, ${num(g.n, 0)} ${P.ph === 'P' ? 'primary' : 'secondary'} report cards since November 2025` }) : `<section class="on-s"><div class="on-card"><p>Fewer than 10 ${P.ph === 'P' ? 'primary' : 'secondary'} schools here have a report card grade for this so far, so no pattern is drawn.</p></div></section>`;
  }
  /* a grade with no lens of its own */
  function gline(l, w) {
    const g = grade(l); if (!g) return ''; const n = l.n.toLowerCase();
    return P.lv === 'school' ? `<div class="on-gl"><span class="g"><i style="background:${GC[g.g][0]}"></i>${g.g}</span><p>Ofsted’s grade for ${n}. ${w}</p></div>` : `<div class="on-gl"><span class="mb" role="img" aria-label="${g.c.map(q => `${q[0]} ${Math.round(q[2])}%`).join(', ')}">${g.c.map(q => seg(q)).join('')}</span><p>Ofsted’s grades for ${n}: ${and(g.c.map(q => `${q[0]} ${Math.round(q[2])}%`))}. ${num(g.n, 0)} schools so far. ${w}</p></div>`;
  }
  /* achievement, curriculum and attendance read together: the grade and the first figures of each, on all three */
  function trio(id) {
    const c = TRIO.map(i => L.find(l => l.id === i)).filter(fits); if (c.length < 2) return '';
    const f = { achievement: P.ph === 'P' ? ['rwm'] : ['a8', 'em5'], attendance: ['pa2', 'susp', 'perm'], curriculum: [] };
    return `<nav class="on-trio" aria-label="Achievement, curriculum and attendance together">${c.map(l => { const g = grade(l), r = f[l.id].filter(k => own(k) != null).slice(0, 2); let b = r.map(k => `<span><b>${F(k, own(k))}</b> ${({ a8: 'Attainment 8', em5: 'grade 5+ in English and maths', rwm: 'reading, writing and maths', pa2: 'persistently absent', susp: 'suspensions for every 100 pupils', perm: 'permanent exclusions for every 10,000' })[k]}</span>`).join('');
      if (l.id === 'curriculum') { const q = P.ph === 'S' && (P.lv === 'school' ? P.r.subj : (P.a.S || {}).subj); b = q ? `<span><b>${q.length}${q.length === 16 && P.lv !== 'school' ? '+' : ''}</b> ${P.lv === 'school' ? 'GCSE subjects with 10 or more entries' : 'GCSE subjects listed'}</span>` : '<span>No figures for primary schools</span>'; }
      return `<a href="${lk(l)}"${l.id === id ? ' aria-current="true"' : ''}><strong>${l.n}</strong>${P.lv === 'school' ? g ? `<span class="gg"><i style="background:${GC[g.g][0]}"></i>${g.g}</span>` : '' : g ? `<span class="gg"><span class="mb" aria-hidden="true">${g.c.map(q => seg(q)).join('')}</span></span>` : ''}${b}</a>`; }).join('')}</nav>`;
  }
  const fits = l => !((l.top || l.id === 'about') && !hasPage()) && l[P.ph] !== null && !(l.id === 'post16' && P.lv === 'school' && !P.r.v.aps && !(P.r.card && P.r.card[1].p16) && !P.r.v.he);
  const lk = l => url(P.id, l.id, P.ph);
  function lead(l) { const ks = l[P.ph] || []; return ks.find(k => own(k) != null) || (P.lv === 'school' && l.up && ks[0]) || null; }
  const also = l => {          /* what a tile would otherwise hide */
    if (l.id === 'attendance') { const a = own('susp'), b = own('perm'); return a == null ? '' : `<p class="al"><b>${F('susp', a)}</b> suspensions for every 100 pupils${b == null ? '' : `<br><b>${F('perm', b)}</b> permanent exclusions for every 10,000`}</p>`; }
    if (l.id === 'inclusion') { const c = P.lv === 'school' ? P.la : P.id, v = hd(c, 'both'); return v == null ? '' : `<p class="al"><b>${F('both', v)}</b> have SEN and free school meals${P.lv === 'school' ? ', across ' + esc(nm(c)) : ''}</p>`; }
    return '';
  };
  function tile(l) {
    let k = lead(l), at = ''; const g = l.g && grade(l), up = P.lv === 'school' && l.up && k; let v = k && own(k);
    if (up) { v = hd(P.la, k); at = ', ' + nm(P.la); }
    let gg = ''; if (l.g) gg = `<span class="gg">${P.lv === 'school' ? g ? `<i style="background:${GC[g.g][0]}"></i>${g.g}` : 'No report card grade yet' : g ? `<span class="mb" aria-hidden="true">${g.c.map(q => seg(q)).join('')}</span>${num(g.n, 0)} graded` : 'Too few report cards yet'}</span>`;
    let b = `<p style="margin-top:auto">${l.q}</p>`; if (k && v != null) b = `<span class="vv">${F(k, v)}</span><p>${M[k].n}${esc(at)}</p>${up ? '' : rule(k, 1)}${also(l)}`;
    else if (l.x === 'subj' && P.ph === 'S') { const r = P.lv === 'school' ? P.r.subj : (P.a.S || {}).subj; if (r) { const c = r.filter(q => !/^(Math|English|Combined)/.test(q[0])).slice(0, 3).map(q => q[0]); b = `<span class="vv" style="font-size:23px;line-height:1.2">${esc(and(c))}</span><p>Most often taken at GCSE, after English, maths and combined science</p>`; } }
    return `<a class="on-tile" href="${lk(l)}"><h3>${l.n}</h3>${gg}${b}</a>`;
  }
  function inside(l, only) {
    if (P.lv === 'school') return '';
    const ks = (only || l[P.ph] || []).filter(k => P.lv !== 'la' || !M[k].area); if (!ks.length) return '';
    const sc = P.lv === 'la', rows = sc ? P.a.in.filter(r => r[2] === P.ph).map(r => [r[0], r[1], r[3]]) : Object.keys(C.names).filter(c => P.lv === 'en' ? C.names[c][1] === 'region' : C.names[c][1] === 'la' && C.names[c][2] === P.id).map(c => [c, nm(c), (C.heads[c] || {})[P.ph] || {}]).sort((a, b) => a[1].localeCompare(b[1]));
    const use = ks.filter(k => rows.some(r => r[2][k] != null)).slice(0, 5); if (!use.length || !rows.length) return '';
    const tr = r => `<tr><td><a href="${url(r[0], l.id, P.ph)}">${esc(r[1])}</a></td>${use.map((k, i) => `<td${i > 1 ? ' class="on-hide"' : ''}>${F(k, r[2][k])}</td>`).join('')}</tr>`;
    const hh = `${only && only.includes('susp') ? 'Suspensions and exclusions: ' : ''}${sc ? `${rows.length} ${P.ph === 'P' ? 'primary' : 'secondary'} schools in ${esc(P.n)}` : P.lv === 'en' ? 'the nine regions' : `local authorities in ${esc(P.n)}`}`.replace(/^./, c => c.toUpperCase());
    return `<section class="on-s"><div class="on-hd"><h3>${hh}</h3>${useB({ e: 'inside-' + l.id + (use.includes('susp') || use.includes('perm') ? '-x' : ''), t: `${l.n}: ${plain(hh).replace(/^Suspensions and exclusions: /, '')}`, kind: 'table', table: [[sc ? 'School' : 'Area', ...use.map(k => M[k].n)], ...rows.map(r => [r[1], ...use.map(k => F(k, r[2][k]))])], src: src(...new Set(use.map(k => M[k].s))) }, plain(hh))}</div><p>In alphabetical order. Choose one to see it through this lens.${sc ? ' A dash means nothing was published or too few people to show.' : ''}${sc && l.id === 'neighbourhood' ? ' The figure is for the small area each school stands in, not for its pupils.' : ''}</p>${rows.length > 20 ? '<label><span class="on-hide" style="position:absolute;clip-path:inset(50%);height:1px;overflow:hidden">Filter this list</span><input class="on-fil" type="search" placeholder="Filter this list" aria-label="Filter this list"></label>' : ''}<div class="on-x"><table><thead><tr><th scope="col">${sc ? 'School' : 'Area'}</th>${use.map((k, i) => `<th scope="col"${i > 1 ? ' class="on-hide"' : ''}>${M[k].n}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => i < 15 ? tr(r) : tr(r).replace('<tr>', '<tr hidden>')).join('')}</tbody></table></div>${rows.length > 15 ? `<button class="on-btn" data-all>Show all ${rows.length}</button>` : ''}</section>`;
  }
  /* The Explorers' own sections, drawn in place by their own scripts (site/one/host.js). */
  const hasPage = () => P.lv === 'school' && (P.r.card || (P.r.v.a8 || [])[0] != null || (P.r.v.rwm || [])[0] != null);
  const SLUG = n => n.toLowerCase().replace(/[^a-z]+/g, '-');
  function full(id) {
    const o = [], ex = `/explorer/school/${P.id}/`, F1 = (n, src, keep, w) => o.push({ n, src, keep, w });
    if (P.lv === 'school') {
      const ar = P.r.card ? ['#f-areas'] : 0, part = { all: ['#ch-rc'], achievement: ['#ch-res'], curriculum: P.ph === 'S' ? ['#f-subjects'] : 0, inclusion: P.ph === 'S' ? ['#f-context'] : ['#ch-pup'], early: ar, post16: ar, attendance: ['#ch-att'], similar: ['#ch-sim'], about: ['#ch-about'] }[id];
      const nm1 = { all: 'The report card in full', achievement: 'Results in full', curriculum: 'Every subject beside England, final figures for 2024/25', inclusion: 'The school’s intake, beside others', attendance: 'Attendance in full', similar: 'How they were matched', about: 'How the figures are worked out' }[id] || 'This grade beside comparable schools';
      if (part && hasPage()) F1(nm1, ex, part, ['similar', 'attendance', 'about', 'achievement'].includes(id));
      else if (id === 'attendance') F1('Attendance in full', ex, ['#ch-att'], 1);
      return o;
    }
    const ph = P.ph;
    if (id === 'attendance') {
      if (P.lv === 'la') F1('Attendance in full', `/attendance/group/?k=a&id=${P.id}&phase=${ph}`, 0);
      F1('This school year, week by week', `/attendance/areas/#area=${P.id}&phase=${ph}`, 0, P.lv !== 'la');
      if (P.lv === 'en') F1('Patterns in absence', '/attendance/patterns/', 0);
    }
    if (id === 'achievement' && P.ph === 'S' && P.lv !== 'la') F1(P.lv === 'en' ? 'Results, region by region' : `Every secondary school in ${P.n}`, P.lv === 'en' ? '/explorer/explore/' : `/explorer/explore/a8/${SLUG(P.n)}/`, 0, 1);
    if (id === 'all' && P.lv === 'en') { F1('Report cards this week', '/explorer/week/', 0); F1('Report cards, results and deprivation', '/explorer/areas/', 0); }
    return o;
  }
  const frames = id => { const f = full(id); return f.map((q, i) => q.w ? `<section class="on-full">${id === 'similar' || id === 'about' ? '' : `<h3 class="on-gh">${esc(q.n)}</h3>`}<div class="on-fr" data-src="${esc(q.src)}" data-keep="${(q.keep || []).join(',')}"></div></section>` : `<details class="on-full on-fold"><summary>${esc(q.n)}</summary><div class="on-fr" data-src="${esc(q.src)}" data-keep="${(q.keep || []).join(',')}"></div></details>`).join(''); };
  /* which page holds a section, and the address the tool should think it is at */
  const FILE = [[/^\/explorer\/school\//, '/explorer/school/'], [/^\/attendance\/group\//, '/attendance/group/'], [/^\/attendance\/areas\//, '/attendance/areas/']];
  function open(box) {
    if (box.firstChild) return; const src = box.dataset.src, f = FILE.find(q => q[0].test(src)), sch = /^\/explorer\/school\//.test(src);
    ONEhost.open(box, { id: src.replace(/[?#].*/, ''), file: f ? f[1] : src, at: src + (sch ? '#urn=' + P.id : ''), keep: box.dataset.keep || '', bare: sch && !hasPage() }).then(() => same(P.ph)).catch(() => {});
  }
  /* the lens bar's choice of phase, passed to a tool's own */
  const same = ph => { for (const s of ['#gx-phase', '#ax-phase']) { const b = document.querySelector(`.on-host ${s} [data-p="${ph}"]`); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); } };
  /* where an address of the Explorers lives here: a school, a council, a region or England */
  const here = u => {
    const s = u.pathname.match(/^\/(?:explorer|attendance)\/school\/(\d+)\//) || (/^\/(explorer|attendance\/school|attendance)\/$/.test(u.pathname) && (u.search + u.hash).match(/[?#](?:urn=|u=)(\d{6})\b/)); if (s) return s[1];
    const g = u.pathname === '/attendance/group/' && u.searchParams.get('k') === 'a' && u.searchParams.get('id'); return g && C.names[g] ? g : null;
  };
  const visit = u => { const to = here(u); if (to && to !== P.id) go(url(to, st().l, P.ph), 'place'); else if (!to) location.href = u.href; };
  ONEhost.leave = visit;
  /* a link inside a section: a place opens here in the same lens, a section of another lens opens that lens, the rest leaves */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('.on-host a[href]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.hasAttribute('download')) return; const h = a.getAttribute('href');
    if (h[0] === '#' || a.protocol === 'javascript:') { e.preventDefault(); if (h.length > 1) reveal(h.slice(1), e); return; }
    if (a.origin !== location.origin) { a.target = '_blank'; a.rel = 'noopener'; return; }
    if (e.defaultPrevented || a.target === '_blank') return; e.preventDefault(); visit(new URL(a.href));
  }, true);
  const reveal = (id, e) => {
    const f = ONEhost.holds(id); if (!f) return; const [H, el] = f, on = !H.keep || el.closest('.on-keep') || el.querySelector('.on-keep');
    const to = () => { for (let d = el; d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; if (window.Look) Look.reveal(id); else el.scrollIntoView(); };
    if (on) { to(); if (e) e.stopImmediatePropagation(); return; } if (e) e.stopImmediatePropagation();
    const l = L.find(q => fits(q) && full(q.id).some(z => z.keep && el.closest(z.keep.join(',')))) || (el.closest('#ch-rc') ? { id: 'all' } : null); if (l) { go(url(P.id, l.id, P.ph), 'lens'); setTimeout(to, 700); }
  };
  const watch = 'IntersectionObserver' in window ? new IntersectionObserver(l => l.forEach(q => { if (q.isIntersecting) { watch.unobserve(q.target); open(q.target); } }), { rootMargin: '500px 0px' }) : null;
  const doors = id => {
    const c = [];
    if (id === 'curriculum') c.push(['/curriculum/', 'Every subject, draft beside today', 'What the draft national curriculum adds, keeps and leaves out'], ['/curriculum/gcse/', 'GCSE', 'The draft content for eight subjects'], ['/curriculum/threads/', 'Threads', 'Eleven themes across subjects'], ['/curriculum/languages/', 'Languages', 'Vocabulary and grammar lists'], ['/curriculum/pack/', 'Subject pack', 'Four pages for a department meeting'], ['/curriculum/respond/', 'Plan your response', 'The consultation closes on 7 February 2027']);
    if (P.lv === 'en' && id === 'attendance') c.push(['/attendance/group/?k=y', 'Counties', 'The 48 ceremonial counties'], ['/attendance/group/?k=c', 'Constituencies', 'All of England’s, on a map'], ['/attendance/group/?k=w', 'Wards', 'Primary schools, ward by ward']);
    if (P.lv !== 'school' && id === 'all') c.push(['/explorer/verbatim/', 'Verbatim', 'How inspectors describe each grade, in their own words']);
    return c.length ? `<div class="on-tiles on-doors">${c.map(q => `<a class="on-tile" href="${q[0]}"><h3>${q[1]}</h3><p>${q[2]}</p></a>`).join('')}</div>` : '';
  };
  const phase = () => P.lv === 'school' ? '' : `<div class="on-ph" role="group" aria-label="Phase">${[['S', 'Secondary schools'], ['P', 'Primary schools']].map(q => `<button type="button" data-ph="${q[0]}" aria-pressed="${P.ph === q[0]}">${q[1]}</button>`).join('')}</div>`;
  const few = () => `<section class="on-s"><p style="margin:0">No figures are given for an area with fewer than three ${P.ph === 'P' ? 'primary' : 'secondary'} schools.${P.lv === 'la' && P.a.in.length ? ` Its schools: ${P.a.in.map(r => `<a href="${url(r[0], 'all', r[2])}">${esc(r[1])}</a>`).join(', ')}.` : ''}</p></section>`;
  function overview() {
    const sg = P.lv === 'school' && P.r.card && P.r.card[1].sg, c = P.lv === 'school' && P.r.card;
    const t = P.lv === 'school' ? c ? 'The report card, and everything published around it' : 'No report card yet, but plenty is published' : `${P.lv === 'en' ? 'England’s' : esc(P.n) + '’s'} ${P.ph === 'P' ? 'primary' : 'secondary'} schools, lens by lens`;
    const kk = `<p class="on-c on-kk"><span>${icon('me')}${esc(P.n)}</span>${P.lv === 'school' ? `<span>${icon('sim')}Similar schools</span>` : ''}${P.lv === 'en' ? '' : `<span>${icon('en')}England</span>`}<span><svg viewBox="0 0 14 14" aria-hidden="true">${P.lv === 'school' ? '<path d="M0 3h14v8H0z" fill="#C9D1DD"/>' : '<path d="M2 2v10M7 2v10M12 2v10" stroke="#9AA6B8" stroke-width="1.8"/>'}</svg>${P.lv === 'school' ? `The middle half of ${P.ph === 'P' ? 'primary' : 'secondary'} schools` : P.lv === 'region' ? 'Each region' : 'Each local authority'}</span></p>`;
    return `${phase()}<div class="on-say"><h2 class="w">${t}</h2>${c ? `<p>Inspected ${grade({ g: Object.keys(c[1]).find(k => k !== 'sg') || 'ach' })?.d || ''}.${sg ? ` Safeguarding standards: ${sg.toLowerCase()}.` : ''} <a href="${url(P.id, 'changes', P.ph)}">What changed in the newest figures</a></p>` : `<p><a href="${url(P.id, 'changes', P.ph)}">What changed in the newest figures</a></p>`}</div>${nearBox()}${P.lv === 'la' && !Object.keys(C.heads[P.id][P.ph] || {}).some(k => !WIDE.includes(k)) ? few() : ''}<h3 class="on-gh">${O}</h3>${kk}<div class="on-tiles">${L.filter(l => l.g && fits(l)).map(tile).join('')}</div>${gline(PD, 'No figures are published for this area.')}<h3 class="on-gh">${H}</h3>${gline(LG, 'Staffing, places and money are what leaders work with.')}<div class="on-tiles">${L.filter(l => l.h === 1).map(tile).join('')}</div><h3 class="on-gh">${N}</h3><div class="on-tiles">${L.filter(l => l.h === 2).map(tile).join('')}</div>${P.lv === 'en' ? `<h3 class="on-gh">Choose a region</h3><div class="on-tiles">${Object.keys(C.names).filter(c => C.names[c][1] === 'region').sort((a, b) => nm(a).localeCompare(nm(b))).map(c => `<a class="on-tile" style="min-height:0" href="${url(c, 'all', P.ph)}"><h3>${nm(c)}</h3></a>`).join('')}</div>` : P.lv === 'region' ? inside(L[0]) : P.lv === 'la' ? inside(L[0]) : ''}${frames('all')}${doors('all')}`;
  }
  /* measures the Explorer's own chart, opened below, already gives for a school: one figure for each measure on a page, never two */
  const DUP = ['a8', 'em5', 'rwm', 'read', 'writ', 'mat', 'abs2', 'pa2'];
  async function lens(l) {
    const k = lead(l), up = P.lv === 'school' && l.up, ks = (l[P.ph] || []).filter(z => !(hasPage() && DUP.includes(z))); let h = l.q;
    if (k && !up && M[k].say && own(k) != null) { const a = against(k)[0]; h = M[k].say(F(k, own(k))) + (a ? `, against ${F(k, a[2])} ${a[0] === 'sim' ? 'in similar schools' : 'in ' + a[1]}` : ''); }
    let rows;
    if (up) { const q = P; P = { id: P.la, lv: 'la', ph: P.ph, n: nm(P.la), rg: P.rg, a: await get(`a/${P.la}.json`) }; rows = ks.map(z => row(z, P.n)).join(''); P = q; } else rows = ks.map(z => row(z)).join('');
    if (l.id === 'changes') { const g = await released(); if (g.length) h = `The newest figures here came out ${g[0].d.length > 7 ? 'on' : 'in'} ${day(g[0].d)}`; }
    const none = l.none && (typeof l.none === 'string' ? l.none : l.none[P.ph]), ex = l.x ? await X[l.x]() : '', so = [...new Set([...(l.g ? ['card'] : []), ...ks.map(z => M[z].s), ...({ subj: P.ph === 'S' ? ['subj'] : [], need: ['sen', 'dd', 'dd' + P.ph], cfr: ['cfr'], pl: ['cap'] }[l.x] || [])])];
    const EX = ['susp', 'once', 'perm'], att = l.id === 'attendance'; let sus = '';
    if (att) {
      const z = EX.map(k => row(k)).join(''); let c = '';
      if (P.lv === 'school') { const q = P; P = { id: P.la, lv: 'la', ph: P.ph, n: nm(P.la), rg: P.rg, a: await get(`a/${P.la}.json`) }; c = row('perm', P.n); P = q; }
      sus = `<h3 class="on-gh">Suspensions and permanent exclusions</h3>${z || c ? `<section class="on-s">${z}${c}</section>` : ''}${inside(l, EX)}`; rows = ks.filter(k => !EX.includes(k)).map(z => row(z)).join('');
    }
    return `${phase()}<div class="on-say"><h2>${h}</h2><p>${h === l.q ? l.n + '.' : `${l.n}: ${l.q[0].toLowerCase() + l.q.slice(1)}.`}${up ? ' ' + l.up : ''}</p></div>${TRIO.includes(l.id) ? trio(l.id) : ''}${P.lv === 'school' || !l.g ? card(l) : ''}${l.h === 1 ? gline(LG, '') : ''}${nearBox(l)}${rows ? `<section class="on-s">${rows}</section>` : ''}${!rows && !none && !ex && !sus && P.lv !== 'school' ? few() : ''}${none ? `<section class="on-s"><p style="margin:0">${none}</p></section>` : ''}${att ? sus + inside(l, ['abs2', 'pa2']) : ex + inside(l)}${P.lv !== 'school' ? card(l) : ''}${frames(l.id)}${doors(l.id)}${l.more || l.top ? '' : `<section class="on-s on-src"><details><summary>Sources and how figures are worked out</summary><p>Every figure for a group adds the counts for its schools and divides once, so a large school counts for more than a small one. Similar schools are up to 50 matched to this one on the Ofsted Explorer; any with no figure to compare are left out. Nothing is shown for a group of fewer than 10 pupils. Primary test results for an area are the DfE’s own counts of pupils in all state-funded schools. Attainment 8 and English and maths cover mainstream schools, which is what makes a fair comparison for a school: with special schools and other state-funded settings included, the DfE gives England as 46.2 and 46.3%.</p><ul>${so.filter(s => C.src[s]).map(s => C.src[s]).map(s => `<li><a href="${s[2]}">${esc(s[0])}</a>${s[1] ? `, published ${s[1].length > 7 ? new Date(s[1] + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : new Date(s[1] + '-15T12:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` : ''}</li>`).join('')}</ul></details></section>`}`;
  }
  /* Share, Print and Save, the same as on every tool; a school or a council is saved as a place, the rest as a page */
  let saveB = null;
  const item = () => { if (!P) return null; const s = st(); return P.lv === 'school' ? { kind: 'school', id: P.id, name: P.n, sub: nm(P.la), href: `/one/?p=${P.id}` } : P.lv === 'la' ? { kind: 'group', id: 'a:' + P.id, name: P.n, sub: 'Local authority', href: `/one/?p=${P.id}` } : { kind: 'page', id: url(P.id, s.l, P.ph), name: document.title.replace(/ · mrk.*/, ''), sub: 'Explore', href: url(P.id, s.l, P.ph) }; };
  const acts = () => { if (!window.MDactions) return; if (saveB) { setTimeout(saveB.mdShow, 0); return; } saveB = document.createElement('button'); MDactions.save(saveB, item); MDactions.row($('#on-pa'), { dark: true, own: [saveB] }); };
  window.MDfeedbackUrn = () => P && P.lv === 'school' ? P.id : '';
  async function draw(top) {
    const s = st(), t = ++tok, body = $('#on-body');
    try {
      C = C || await get('core.json'); if (s.p === 'open') { const o = await get('open.json'); s.p = picked = String(o[Math.floor(Math.random() * o.length)]); history.replaceState(null, '', url(s.p, 'all', 'S')); }
      if (s.p === 'random') { const d = await get('list.json'), r = d.s[Math.floor(Math.random() * d.s.length)]; s.p = String(r[0]); history.replaceState(null, '', url(s.p, s.l, r[3])); }
      const p = await place(s); if (t !== tok) return; P = p;
    } catch (e) { if (t !== tok) return; $('#on-name').textContent = 'That place is not here'; $('#on-sub').textContent = 'Search for a school, local authority or region.'; $('#on-crumb').innerHTML = `<a href="${url(EN)}">England</a>`; body.innerHTML = ''; $('#on-lens').innerHTML = ''; return; }
    USE.length = 0; if (tipE) tipE.hidden = true; let l = L.find(q => q.id === s.l); if (l && !fits(l)) l = null;
    const id = l ? l.id : 'all', cr = [[EN, 'England']]; if (P.rg && P.rg !== EN) cr.push([P.rg, nm(P.rg)]); if (P.lv === 'school') cr.push([P.la, nm(P.la)]);
    $('#on-crumb').innerHTML = (P.lv === 'en' ? '' : cr.map(c => `<a href="${url(c[0], id, P.ph)}">${esc(c[1])}</a><i aria-hidden="true">›</i>`).join('')) + `<span>${{ en: 'England', region: 'Region', la: 'Local authority', school: P.ph === 'P' ? 'Primary school' : 'Secondary school' }[P.lv]}</span>`;
    $('#on-name').textContent = P.n;
    $('#on-sub').textContent = P.lv === 'school' ? `${P.r.pl ? num(P.r.pl[2], 0) + ' pupils. ' : ''}${P.r.k ? `Read beside ${P.r.k} similar schools, ${nm(P.la)} and England.` : `Read beside ${nm(P.la)} and England.`}` : P.lv === 'la' ? `Every state primary and secondary school in the area, read beside ${nm(P.rg)} and England.` : P.lv === 'region' ? 'Its local authorities, read beside the other regions and England.' : 'Choose a level, then a lens. Change either and the other stays.';
    if (P.id === picked) $('#on-sub').insertAdjacentHTML('beforeend', `<span class="on-pick">Picked at random from the secondary schools with a report card. <a href="/one/">Pick another</a> <a href="${url(EN)}">Start with England</a></span>`);
    const th = `${id === 'attendance' ? `<a href="/behaviour/#${P.lv === 'school' ? P.la : P.id}&amp;ph=${P.ph === 'P' ? 'P' : 'S'}">Why pupils are suspended${P.lv === 'school' ? ` in ${esc(nm(P.la))}` : ''}</a>` : ''}<a href="/class/${P.lv === 'en' ? P.ph === 'P' ? '?ph=P' : '' : `?p=${P.id}${P.ph === 'P' && P.lv !== 'school' ? '&amp;ph=P' : ''}`}">As a class of thirty</a>${P.lv === 'school' || P.lv === 'la' ? `<a href="/plot/#${P.lv === 'la' ? 'A&amp;y=' + (P.ph === 'P' ? 'rwm' : 'a8') + '&amp;x=ppp' + P.ph : P.ph === 'P' ? 'P&amp;y=rwm&amp;x=ppp' : 'S&amp;y=a8&amp;x=ppp'}&amp;p=${P.id}">Plot it on any two measures</a><a href="/table/#${P.ph === 'P' ? 'P' : 'S'}&amp;${P.lv === 'la' ? 'la' : 'nn'}=${P.id}">Make a table</a>` : ''}${P.lv === 'school' && P.r.nn ? `<a href="/likeness/#p=${P.id}">On the map of likeness</a><a href="/imagine/#p=${P.id}">Change its pupils</a>` : ''}`;
    $('#on-act').innerHTML = th + (P.lv === 'school' && hasPage() ? `${P.ph === 'S' ? `<a href="/explorer/compare/#u=${P.id}">Compare</a>` : ''}<a href="/explorer/pack/?school=${P.id}">Meeting pack</a><a href="/working/${P.id}/">Show Your Working</a>` : P.lv === 'school' ? '' : '<a href="/explorer/updates/">What’s new</a><a href="/yours/">Your saved places</a>');
    acts(); document.title = (bare && P.id === picked || P.lv === 'en') && (!l || l.id === 'all') ? HOME : `${P.n}${l ? ': ' + l.n : ''} · mrkdltn.com`;
    const a = q => `<a href="${url(P.id, q.id, P.ph)}"${q.id === id ? ' aria-current="page"' : ''}>${q.s || q.n}</a>`;
    const gp = (n, f) => { const q = L.filter(l => fits(l) && f(l)); return q.length ? `<div class="on-g"><b>${n}</b><div>${q.map(a).join('')}</div></div>` : ''; };
    $('#on-lens').innerHTML = `<div class="on-g"><b>&nbsp;</b><div>${a({ id: 'all', n: 'Overview' })}${L.filter(q => q.top && fits(q)).map(a).join('')}</div></div>${gp(O, q => q.g)}${gp(H, q => q.h === 1)}${gp(N, q => q.h === 2)}${gp('Going further', q => q.more)}`;
    const cur = $('#on-lens [aria-current]'), bx = $('#on-lens'); bx.scrollLeft = cur.offsetLeft - bx.offsetLeft - bx.clientWidth / 2 + cur.offsetWidth / 2;
    const html = l ? await lens(l) : overview(); if (t !== tok) return; $('#on-park').append(...body.querySelectorAll('.on-host'));          /* kept in the page, out of sight, so a tool can always find its own parts */ body.innerHTML = html; body.dataset.at = P.id + id + P.ph; if (EMB) { only(); return; } near(); body.querySelectorAll('.on-full:not(details) .on-fr').forEach(q => watch ? watch.observe(q) : open(q));
    if (top) { const y = $('.on-lens').offsetTop; if (top === 'place') scrollTo(0, 0); else if (scrollY > y) scrollTo(0, y); }
  }
  /* the sections of one place cannot be mixed with another's, so once any are loaded a new place is a new page */
  const pOf = u => new URLSearchParams(u.split('?')[1] || '').get('p') || (/[?&](l|ph)=/.test(u) ? EN : 'open');
  const go = (u, how) => { if (ONEhost.busy && P && pOf(u) !== P.id) { location.assign(u); return; } history.pushState(null, '', u); draw(how); };
  document.addEventListener('click', e => {
    const a = e.target.closest('.on a[href^="/one/"]'), b = e.target.closest('.on button');
    if (a && !EMB && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); shut(); $('#on-q').value = ''; const now = st().p, u = a.getAttribute('href'); go(u, pOf(u) === now ? 'lens' : 'place'); return; }
    if (b && b.dataset.u) useIt(b);
    if (b && b.dataset.nk) { nk = b.dataset.nk; near().then(() => { const q = $(`[data-nk="${nk}"]`); if (q) q.focus(); }); }
    if (b && b.dataset.gs) { gOn = b.dataset.gs === '1'; keepG(); document.querySelectorAll('[data-gs]').forEach(q => q.setAttribute('aria-pressed', q === b)); const w = $('#on-gw'); w.hidden = !gOn; if (gOn && !w.firstChild) w.innerHTML = panel(); near(); }
    if (b && b.dataset.ga) { const u = +b.dataset.ga; G.del = G.del.filter(q => q !== u); if (!G.add.includes(u)) G.add.push(u); $('#on-gq').value = ''; $('#on-gl').innerHTML = `<p role="status">Added ${esc(b.childNodes[1].textContent.trim())}.</p>`; $('#on-gq').focus(); changeG(); }
    if (b && b.dataset.gd) { const u = +b.dataset.gd; G.add = G.add.filter(q => q !== u); if (!G.del.includes(u)) G.del.push(u); changeG().then(() => { const q = $('#on-near .on-who summary'); if (q) q.focus(); }); }
    if (b && b.dataset.g === 'mine50') { const w = $('#on-gw'); if (!gOn) $('[data-gs="1"]').click(); if (!w.firstChild) w.innerHTML = panel(); w.querySelector('.on-gp').open = true; w.querySelector('.on-gt').open = true; $('#on-gx').focus(); }
    if (b && b.dataset.g === 'paste') pasteList().catch(() => { $('#on-gm').innerHTML = '<p>The schools did not load. Please try again.</p>'; });
    if (b && b.dataset.g === 'clear') { G = blank(); keepG(); $('#on-gw').innerHTML = panel(); near(); $('#on-gw select').focus(); }
    if (b && b.dataset.g === 'link') { if (!has()) { b.textContent = 'Choose a group first'; } else navigator.clipboard.writeText(groupLink()).then(() => { b.textContent = 'Link copied'; }, () => { b.textContent = 'Could not copy'; }); setTimeout(() => { b.textContent = 'Copy a link to this group'; }, 2500); }
    if (b && b.dataset.ph) { const s = st(); go(url(s.p, s.l, b.dataset.ph)); }
    if (b && 'all' in b.dataset) { b.closest('.on-s').querySelectorAll('tr[hidden]').forEach(r => { r.hidden = false; }); b.remove(); }
    if (!e.target.closest('.on-find')) shut();
  });
  /* Use this: the dialog comes with the look's scripts, fetched the first time it is wanted */
  const look = () => window.Look ? Promise.resolve() : Promise.all([['link', 'href', '/assets/look/look.css'], ['script', 'src', '/assets/look/look.js']].map(([t, k, u]) => document.querySelector(`${t}[${k}^="${u}"]`) ? 0 : new Promise((y, n) => { const x = document.createElement(t); if (t === 'link') x.rel = 'stylesheet'; x[k] = u; x.onload = y; x.onerror = n; t === 'link' ? document.querySelector('link[href*="look/pages.css"]').before(x) : document.head.append(x); })));
  /* the same chart as a frame for another site: this place, this lens, this chart, and the reader's own group where it is of one */
  const embedLink = u => { const k = u.e === '' ? '' : keyOf(u), s = st(); if (!k) return ''; const q = new URLSearchParams({ p: P.id, l: s.l }); if (P.lv !== 'school') q.set('ph', P.ph); q.set('card', k); return `${location.origin}/embed/one/?${q}${/^near-/.test(k) && (gOn || !P.r.nn) ? '#g=' + code(G) : ''}`; };
  /* in a frame: find the chart by its key, open what holds it, and hand its card to embed.js */
  async function only() {
    const k = new URLSearchParams(location.search).get('card') || '', find = () => [...document.querySelectorAll('#on-body [data-e]')].find(b => b.dataset.e === k); let b = null;
    if (/^near-/.test(k)) { nk = k.slice(5); await near(); } if (/^t-/.test(k)) { const d = document.querySelector(`#on-body details[data-k="${CSS.escape(k.slice(2))}"]`); if (d) { d.open = true; await trend(d); } }
    b = find(); const c = b && (/^t-/.test(k) ? b.closest('.on-t') : b.closest('.on-m, .on-s, .on-day + .on-hd, section')); if (!c) { $('#on-body').innerHTML = `<section class="on-s" id="${esc(k)}"><p style="margin:0">There is no figure to show here now. <a href="/one/">See the latest on mrkdltn.com</a></p></section>`; dispatchEvent(new Event('ax-drawn')); return; }
    const so = (USE[+b.dataset.u] || {}).src; c.id = k; c.querySelectorAll('.btn.use').forEach(q => q.remove()); if (so) c.insertAdjacentHTML('beforeend', `<p class="on-so">Source: ${esc(so)}.</p>`); const m = M[k.replace(/^t-/, '')]; window.MDembedSay = () => `${P.n}${/^t-/.test(k) && m ? ' · ' + m.n + ' over time' : ''}`; dispatchEvent(new Event('ax-drawn'));
  }
  async function useIt(b) {
    if (b.getAttribute('aria-disabled')) return; b.setAttribute('aria-disabled', 'true'); const u = USE[+b.dataset.u];
    try { await look(); await Look.spec(u.svg ? { ...u, svg: $(u.el) } : u, { embed: embedLink(u) }); } catch (e) { console.error(e); b.textContent = 'Did not open. Try again'; } b.removeAttribute('aria-disabled');
  }
  const open_ = u => window.open(u, '_blank', 'noopener');
  /* pop-ups: on a bar, its own; in a chart, the mark nearest the pointer. A school's dot opens that school; on a touch screen the first tap names it and the second opens it. */
  let tipE = null, hot = null;
  function tipAt(t, x, y) {
    if (!tipE) { tipE = document.createElement('div'); tipE.className = 'on-tip'; tipE.setAttribute('role', 'status'); document.body.append(tipE); }
    if (hot && hot !== t) hot.classList.remove('hot'); hot = t; if (!t) { tipE.hidden = true; return; } t.classList.add('hot'); if (tipE.dataset.h !== t.dataset.say) { tipE.innerHTML = t.dataset.say; tipE.dataset.h = t.dataset.say; } tipE.hidden = false;
    const w = tipE.offsetWidth, h = tipE.offsetHeight; tipE.style.left = Math.max(8, Math.min(document.documentElement.clientWidth - w - 8, x + 14)) + 'px'; tipE.style.top = (y + h + 22 > innerHeight ? y - h - 14 : y + 16) + 'px';
  }
  const nearest = e => {
    const t = e.target.closest && e.target.closest('#on-body :is(svg,[data-say])'); if (!t || t.closest('.on-host')) return null; const g = t.closest('svg'); if (!g) return t;
    const b = g.getBoundingClientRect(), v = g.viewBox.baseVal, k = b.width / v.width, x = (e.clientX - b.left) / k, y = (e.clientY - b.top) / k; let o = null, d0 = 30 / k;
    g.querySelectorAll('[data-x]').forEach(q => { const d = Math.hypot(q.dataset.x - x, (q.dataset.y - y) * (q.classList.contains('dot') || q.tagName === 'circle' ? 1 : .35)); if (d < d0) { d0 = d; o = q; } }); return o;
  };
  document.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const t = nearest(e); if (t || hot) tipAt(t, e.clientX, e.clientY); });
  document.addEventListener('click', e => { const was = hot, t = nearest(e), touch = e.pointerType === 'touch'; if (t && t.dataset.go && (!touch || was === t)) { tipAt(null); if (EMB) { open_(url(t.dataset.go, st().l, P.ph)); return; } go(url(t.dataset.go, st().l, P.ph), 'place'); return; } if (touch) tipAt(t, e.clientX, e.clientY); });
  addEventListener('scroll', () => { if (hot) tipAt(null); }, { passive: true });
  document.addEventListener('toggle', e => { if (e.target.open && e.target.dataset && e.target.dataset.k) trend(e.target); if (e.target.open && e.target.classList.contains('on-ev')) every(e.target.querySelector('.on-et')); if (e.target.open && e.target.classList.contains('on-fold')) open(e.target.querySelector('.on-fr')); }, true);
  document.addEventListener('input', e => { if (!e.target.classList.contains('on-fil')) return; const q = e.target.value.toLowerCase(), s = e.target.closest('.on-s'), b = s.querySelector('[data-all]'); if (b) b.remove(); s.querySelectorAll('tbody tr').forEach(r => { r.hidden = !r.cells[0].textContent.toLowerCase().includes(q); }); });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.gr; if (!k) return; if (e.target.value) G.c[k] = e.target.value; else delete G.c[k]; changeG(); });
  document.addEventListener('input', e => { if (e.target.id === 'on-gq') addList(); });
  addEventListener('popstate', () => { if (ONEhost.busy && P && st().p !== P.id) location.reload(); else draw(); });
  /* search: every word must begin a word of the name or its council */
  const q = $('#on-q'), box = $('#on-r'); let at = -1;
  const shut = () => { box.hidden = true; at = -1; q.setAttribute('aria-expanded', 'false'); };
  const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  q.addEventListener('focus', () => { get('list.json').catch(() => {}); });
  q.addEventListener('input', async () => {
    const w = words(q.value).split(' ').filter(Boolean); if (!w.length) return shut();
    const d = await get('list.json'), v = q.value; if (!d.w) d.w = d.s.map(r => ' ' + words(r[1] + ' ' + (r[2] < 0 ? '' : nm(d.la[r[2]]))));
    if (v !== q.value) return; const hit = t => w.every(x => t.includes(' ' + x)), s = st(), ph = P ? P.ph : 'S';
    const ar = Object.keys(C.names).filter(c => hit(' ' + words(nm(c)))).slice(0, 5).map(c => `<a role="option" href="${url(c, s.l, ph)}">${esc(nm(c))}<small>${{ la: 'Local authority', region: 'Region', national: 'Country' }[C.names[c][1]]}</small></a>`), f = words(q.value), sc = [];
    d.w.forEach((t, i) => { if (hit(t) || String(d.s[i][0]) === f) sc.push(i); });
    sc.sort((a, b) => (d.w[b].startsWith(' ' + f) - d.w[a].startsWith(' ' + f)) || d.s[a][1].localeCompare(d.s[b][1]));
    box.innerHTML = ar.concat(sc.slice(0, 12).map(i => { const r = d.s[i]; return `<a role="option" href="${url(String(r[0]), s.l, r[3])}">${esc(r[1])}<small>${r[3] === 'P' ? 'Primary' : 'Secondary'}${r[2] < 0 ? '' : ', ' + esc(nm(d.la[r[2]]))}</small></a>`; })).join('') || '<p>Nothing by that name. Special schools and colleges are not included yet.</p>';
    box.hidden = false; at = -1; q.setAttribute('aria-expanded', 'true');
  });
  q.addEventListener('keydown', e => {
    const o = [...box.querySelectorAll('a')]; if (e.key === 'Escape') return shut(); if (box.hidden || !o.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; o.forEach((x, i) => x.classList.toggle('at', i === at)); o[at].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); (o[at] || o[0]).click(); q.blur(); }
  });
  draw();
})();
