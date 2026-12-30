/* The unified view (/one/). A place (England, a region, a council, a school) seen through one lens; changing either keeps the other.
   Data: scripts/build_lens.py. Every measure is drawn the same way (rule()), with neutral marks: nothing here says good or bad. */
(() => {
  'use strict';
  const HOME = document.title;          /* the page's own title, for England's overview: what a search engine lists */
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
    { id: 'curriculum', g: 'ct', n: 'Curriculum and teaching', s: 'Curriculum', q: 'What pupils study', S: [], P: [], x: 'subj', none: { P: 'Nothing is published on what a primary school teaches. The national curriculum it works from is in the Curriculum Explorer.' } },
    { id: 'attendance', g: 'ab', n: 'Attendance and behaviour', s: 'Attendance', q: 'Who is in school, and who is sent home', S: ['abs2', 'pa2', 'susp', 'once', 'perm'], P: ['abs2', 'pa2', 'susp', 'once', 'perm'] },
    { id: 'inclusion', g: 'inc', n: 'Inclusion', q: 'Who comes here and what support they have', S: ['ppp', 'sup', 'ehc'], P: ['ppp', 'sup', 'ehc'], x: 'need' },
    { id: 'personal', g: 'pd', n: 'Personal development and well-being', s: 'Personal development', q: 'Clubs, character, careers and well-being', S: [], P: [], none: 'No figures are published for this at any school, so this lens holds the report card grade and nothing else.' },
    { id: 'leadership', g: 'lg', n: 'Leadership and governance', s: 'Leadership', q: 'How the school is led', S: [], P: [], none: 'No figures are published on the quality of leadership. Staffing, places and money are what leaders work with, and each has its own lens.', x: 'lead' },
    { id: 'early', g: 'ey', n: 'Early years', q: 'The first years of school', P: ['gld', 'ph', 'mtc'], S: null, up: 'The DfE does not publish these for a school. These are the figures for its local authority.' },
    { id: 'post16', g: 'p16', n: 'Post-16', q: 'Sixth form results and next steps', S: ['aps', 'ret', 'he', 'app', 'job'], P: null, x: 'va' },
    { id: 'staffing', h: 1, n: 'Staffing', q: 'Who teaches here and who stays', S: ['ptr', 'ta', 'stay', 'left', 'sick', 'pay', 'vac', 'qts'], P: ['ptr', 'ta', 'stay', 'left', 'sick', 'pay', 'vac', 'qts'] },
    { id: 'classes', h: 1, n: 'Class size', q: 'How many children share a teacher', S: ['csz', 'c30'], P: ['csz', 'c30'], up: 'The DfE does not publish these for a school. These are the figures for its local authority.' },
    { id: 'places', h: 1, n: 'Places and pupils', s: 'Places', q: 'Room, demand and what is coming', S: ['fill', 'first', 'met'], P: ['fill', 'first', 'met'], x: 'pl' },
    { id: 'money', h: 1, n: 'Money', q: 'What the school is funded for', S: ['nff', 'ppp'], P: ['nff', 'ppp'], x: 'cfr' },
    { id: 'neighbourhood', h: 2, n: 'Neighbourhood', q: 'What the area around is like', S: ['idaci'], P: ['idaci'], x: 'nb' },
    { id: 'outside', h: 2, n: 'Children not in school', s: 'Not in school', q: 'Who is educated at home, missing education or not in work or training', S: ['ehe', 'cme', 'nnk'], P: ['ehe', 'cme', 'nnk'], up: 'These are counted by local authorities, never by school. These are the figures for this one.' },
    { id: 'changes', more: 1, any: 1, n: 'What changed here', s: 'What changed', q: 'The newest figures, beside the ones before them', S: [], P: [], x: 'chg' },
    { id: 'similar', more: 1, n: 'Similar schools', q: 'The schools most like this one', S: [], P: [] },
    { id: 'about', more: 1, n: 'About these figures', s: 'Method', q: 'How the figures are worked out', S: [], P: [] }
  ];
  const NEED = { asd: 'Autism', hi: 'Hearing impairment', mld: 'Moderate learning difficulty', msi: 'Multi-sensory impairment', pd: 'Physical disability', pmld: 'Profound and multiple learning difficulty', sld: 'Severe learning difficulty', semh: 'Social, emotional and mental health', spld: 'Specific learning difficulty, such as dyslexia', slcn: 'Speech, language and communication', vi: 'Vision impairment', oth: 'Another difficulty or disability', nsa: 'No specialist assessment yet' };
  const UNIT = { spld: 'specific learning difficulties', mld: 'moderate learning difficulties', sld: 'severe learning difficulties', pmld: 'profound and multiple learning difficulties', semh: 'social, emotional and mental health needs', slcn: 'speech, language and communication needs', hi: 'hearing impairment', vi: 'vision impairment', msi: 'multi-sensory impairment', pd: 'physical disability', asd: 'autism', oth: 'other needs' };
  const num = (v, d) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
  const F = (k, v) => v == null ? '–' : (M[k].a || '') + num(v, M[k].w1 ? (Number.isInteger(v) ? 0 : 1) : M[k].d) + (M[k].z || '');          /* w1: a school's figure is published whole, an area's is worked out */
  const Y = (y, k) => M[k] && M[k].yr ? `${y}-${String(y + 1).slice(2)}` : `${y}/${String(y + 1).slice(2)}`;
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  let C, P, tok = 0;                         /* core figures; the place on screen */
  const st = () => { const q = new URLSearchParams(location.search); return { p: q.get('p') || EN, l: q.get('l') || 'all', ph: q.get('ph') === 'P' ? 'P' : 'S' }; };
  const url = (p, l, ph) => { const q = new URLSearchParams(); if (p !== EN) q.set('p', p); if (l && l !== 'all') q.set('l', l); if (ph === 'P' && !/^\d/.test(p)) q.set('ph', 'P'); const s = q.toString(); return '/one/' + (s ? '?' + s : ''); };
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

  /* one form of chart for every measure: where this place sits among schools (or councils, or regions) */
  function rule(k, small) {
    const v = own(k), ag = against(k), W = small ? 300 : narrow() ? 345 : 640, h = small ? 34 : 62, y = small ? 16 : 24, sc = P.lv === 'school';
    let q = sc ? (C.dist[P.ph] || {})[k] : null, ticks = null;
    if (!sc) { const lv = P.lv === 'region' ? 'region' : 'la'; ticks = Object.keys(C.names).filter(c => C.names[c][1] === lv).map(c => [c, hd(c, k)]).filter(t => t[1] != null); if (ticks.length < 4) return ''; }
    if (sc && !q) return '';
    const all = [v, ...ag.map(a => a[2]), ...(ticks ? ticks.map(t => t[1]) : [q[0], q[6]])].filter(z => z != null), lo = Math.min(...all), hi = Math.max(...all), sp = hi - lo || 1, X = z => +(12 + (z - lo) / sp * (W - 24)).toFixed(1);
    let s = `<path d="M6 ${y}H${W - 6}" stroke="#C4CBD6" stroke-width="1.5"/>`;
    if (sc) s += `<rect x="${X(q[1])}" y="${y - 7}" width="${X(q[5]) - X(q[1])}" height="14" fill="#E9EDF2"/><rect x="${X(q[2])}" y="${y - 7}" width="${Math.max(2, X(q[4]) - X(q[2]))}" height="14" fill="#C9D1DD"/>`;
    else s += ticks.map(t => `<path d="M${X(t[1])} ${y - 7}v14" stroke="#9AA6B8" stroke-width="${ticks.length < 12 ? 3 : 1.6}"${small ? '' : `><title>${esc(nm(t[0]))}: ${F(k, t[1])}</title></path`}${small ? '/>' : '>'}`).join('');
    for (const a of ag.slice().reverse()) if (!small || a[0] !== 'la') s += mark[a[0]](X(a[2]), y, small && a[0] === 'en' ? 9 : undefined);
    if (v != null) s += `<g class="slide" style="--from:${(W / 2 - X(v)).toFixed(0)}px">${mark.me(X(v), y, small ? 8 : 10)}</g>`;
    if (!small) s += `<text x="2" y="${h - 6}">${F(k, lo)}</text><text x="${W - 2}" y="${h - 6}" text-anchor="end">${F(k, hi)}</text>`;
    const who = sc ? `The middle half of England’s ${P.ph === 'P' ? 'primary' : 'secondary'} schools runs from ${F(k, q[2])} to ${F(k, q[4])}.` : `${ticks.length} ${P.lv === 'region' ? 'regions' : 'local authorities'} shown as lines.`;
    return `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(`${M[k].n}: ${v == null ? 'not shown' : F(k, v)}. ${ag.map(a => a[1] + ' ' + F(k, a[2])).join(', ')}. ${who}`)}">${s}</svg>`;
  }
  const comp = k => { const a = against(k); return a.length ? `<p class="on-c">${a.map(q => `<span>${icon(q[0])}${esc(q[1])} <b>${F(k, q[2])}</b></span>`).join('')}</p>` : ''; };
  function row(k, up) {
    const m = M[k], v = own(k), y = C.last[k], when = m.wh || (k === 'stay' || k === 'left' ? `${Y(y - 2)} to ${Y(y)}` : k === 'fill' ? 'May 2025' : k === 'first' || k === 'met' ? 'September 2026 entry' : k === 'abs2' || k === 'pa2' ? 'Autumn and spring, 2025/26' : Y(y, k));
    if (v == null && !held(k)) return '';
    return `<div class="on-m"><div><h4>${m.n}</h4>${v == null ? `<p class="v no">${m.s === 'exc' || k === 'app' || k === 'job' ? 'Fewer than 10, or none' : 'Not shown: too few people'}</p>` : `<p class="v">${F(k, v)}</p>`}<small>${when}${up ? ', ' + up : ''}</small></div><div class="rl">${rule(k)}${comp(k)}</div><details data-k="${k}"><summary>Over time, and what this counts</summary><div class="on-t"></div></details></div>`;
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
      for (const q of ln.slice().reverse()) { let p = '', pr = null; for (const [y, v] of q[1]) { p += (pr != null && y - pr === 1 ? 'L' : 'M') + X(y).toFixed(1) + ' ' + Q(v).toFixed(1); pr = y; } s += `<path d="${p}" fill="none" stroke="${q[2]}" stroke-width="${q[3]}"${q[4] ? ` stroke-dasharray="${q[4]}"` : ''} stroke-linejoin="round"/>` + (q[2] === '#0B1A2E' ? q[1].map(([y, v]) => `<circle cx="${X(y).toFixed(1)}" cy="${Q(v).toFixed(1)}" r="4.5" fill="#0B1A2E"><title>${Y(y, k)}: ${F(k, v)}</title></circle>`).join('') : ''); }
      s = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(m.n)} by year. ${esc(me.map(([y, v]) => Y(y, k) + ' ' + F(k, v)).join(', '))}">${s}</svg><p class="on-c">${ln.filter(q => q[1].length).map(q => `<span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M0 7h14" stroke="${q[2]}" stroke-width="${q[3]}"${q[4] ? ' stroke-dasharray="4 3"' : ''}/></svg>${esc(q[0])}</span>`).join('')}</p>`;
      if (P.lv === 'school' && !me.length) s += '<p style="margin-top:10px">Single years at one school rest on too few people to draw.</p>';
    } else s = '<p>One year has been published in this form, so there is no line to draw yet.</p>';
    const so = C.src[m.s]; box.innerHTML = `<div>${s}</div><div><p>${m.w}</p><p><a href="${so[2]}">${esc(so[0])}</a></p></div>`;
  }
  /* bars with a tick for the comparison */
  const bars = (r, tick, d, a = '', z = '%') => { const mx = Math.max(...r.flatMap(q => [q[1], q[2] || 0])) || 1; return `<div class="on-b${tick === 'England' ? ' en' : ''}">${r.map(q => `<span>${esc(q[0])}</span><b>${a}${num(q[1], d)}${z}</b><div><i style="width:${(q[1] / mx * 100).toFixed(1)}%"></i>${q[2] != null ? `<u style="left:${(q[2] / mx * 100).toFixed(1)}%" title="${esc(tick)} ${a}${num(q[2], d)}${z}"></u>` : ''}</div>`).join('').replace(/(<b>.*?<\/b>)(<div>.*?<\/div>)/g, '$2$1')}</div>`; };
  const key = t => `<p class="on-c" style="margin:0 0 12px"><span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M0 2h14v10H0z" fill="#0B1A2E"/></svg>${esc(P.n)}</span><span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 0v14" stroke="${t === 'England' ? '#7C8AA2' : '#2F6F66'}" stroke-width="3"/></svg>${esc(t)}</span></p>`;
  const sheet = (h, b) => `<section class="on-s"><h3>${h}</h3>${b}</section>`;

  const X = {
    async subj() {
      if (P.ph !== 'S') return '';
      const e = await get(`a/${EN}.json`), en = Object.fromEntries(e.S.subj || []), sc = P.lv === 'school'; let r = sc ? P.r.subj : (P.a.S || {}).subj; if (!r) return '';
      const sim = sc && r.some(q => q[2] != null), t = sim ? 'Similar schools' : 'England';
      r = r.filter(q => !['Mathematics', 'English Language', 'English Literature'].includes(q[0])).slice(0, 16).map(q => [q[0], q[1], P.lv === 'en' ? null : sim ? q[2] : en[q[0]] || 0]);
      return sheet('What pupils take at GCSE', `<p>Entries for every 100 pupils at the end of key stage 4 in 2025/26, leaving out English and maths, which almost everyone takes. ${sc ? 'A subject with fewer than 10 entries is not shown. ' : ''}Provisional.</p>${P.lv === 'en' ? '' : key(t)}${bars(r, t, 0, '', '')}`);
    },
    async need() {
      const e = await get(`a/${EN}.json`), en = Object.fromEntries((e[P.ph] || {}).need || []), r = P.lv === 'school' ? P.r.need : (P.a[P.ph] || {}).need; let o = '';
      if (r && r.length) o = sheet('The needs behind that support', `<p>Pupils with each main type of need, as a share of all pupils, SEN support and plans together. ${P.lv === 'school' && P.r.more ? 'Other needs are recorded here, each for fewer than 10 pupils, and are not named.' : ''}</p>${P.lv === 'en' ? '' : key('England')}${bars(r.map(q => [NEED[q[0]], q[1], P.lv === 'en' ? null : en[q[0]]]), 'England', 1)}`);
      if (P.r && P.r.unit) o += sheet('Specialist provision', `<p style="margin:6px 0 0">The school has a unit or resourced provision for ${and(P.r.unit.map(u => UNIT[u] || u))}.</p>`);
      return o;
    },
    lead: () => `<div class="on-tiles">${L.filter(l => l.h === 1).map(tile).join('')}</div>`,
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
        o += sheet(`${esc(nm(c))} expects ${Math.abs(ch) < .5 ? 'about the same number of' : num(Math.abs(ch), 0) + '% ' + (ch < 0 ? 'fewer' : 'more')} ${P.ph === 'P' ? 'primary' : 'secondary'} pupils by ${Y(z[0])}`, `<p>${P.lv === 'en' ? 'Local authorities’ own forecasts added together' : P.lv === 'school' ? 'The local authority’s own forecast for its whole area. There is no forecast for one school' : 'The local authority’s own forecast'}, made in 2025. ${num(a[1], 0)} pupils in ${Y(a[0])}; ${num(z[1], 0)} in ${Y(z[0])}.</p><svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Pupils forecast by year: ${f.map(q => Y(q[0]) + ' ' + num(q[1], 0)).join(', ')}">${[0, 1, 2].map(i => { const v = lo + (hi - lo) * i / 2; return `<path d="M70 ${y(v)}H${W - 20}" stroke="#E3E7ED"/><text x="62" y="${y(v) + 5}" text-anchor="end">${num(Math.round(v / 100) * 100, 0)}</text>`; }).join('')}<path d="${f.map((q, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q[1]).toFixed(1)).join('')}" fill="none" stroke="#0B1A2E" stroke-width="3.5" stroke-dasharray="8 5"/><circle cx="${x(0)}" cy="${y(a[1])}" r="6" fill="#0B1A2E"/>${f.map((q, i) => i % (narrow() ? 3 : f.length > 6 ? 2 : 1) ? '' : `<text x="${x(i)}" y="${h - 8}" text-anchor="middle">${Y(q[0])}</text>`).join('')}</svg>`);
      }
      return o;
    },
    /* the English Indices of Deprivation: ten steps from the most deprived tenth of England's small areas to the least */
    nb() {
      if (P.lv === 'en') return ''; const TN = ['most deprived tenth', '2nd tenth', '3rd tenth', '4th tenth', '5th tenth', '6th tenth', '7th tenth', '8th tenth', '9th tenth', 'least deprived tenth'];
      if (P.lv === 'school') {
        const d = P.r.nb; if (!d) return ''; const nn = ['All seven together', 'Income', 'Employment', 'Education, skills and training', 'Health and disability', 'Crime', 'Barriers to housing and services', 'Living environment'];
        return sheet('Seven ways of looking at the same streets', `<p>England’s 33,755 small areas are put in order on each measure and cut into tenths. The diamond marks where this one falls.</p><div class="on-ten"><p aria-hidden="true"><i>Most deprived</i><i>Least deprived</i></p>${nn.map((n, i) => `<span${i ? '' : ' class="all"'}>${n}</span><b>${TN[d[i] - 1]}</b><div aria-hidden="true">${TN.map((_, j) => `<i>${j === d[i] - 1 ? icon('me') : ''}</i>`).join('')}</div>`).join('')}</div><p style="margin:14px 0 0">Barriers means how hard housing and local services are to afford and to reach. Living environment means the quality of homes and of the streets outside, such as homes in poor condition and road accidents.</p>`);
      }
      const t = P.a.nb; if (!t) return ''; const all = t.reduce((a, b) => a + b, 0), top = t[0];
      return sheet(top ? `${num(top, 0)} of its ${num(all, 0)} neighbourhoods ${top === 1 ? 'is' : 'are'} among the most deprived tenth in England` : `None of its ${num(all, 0)} neighbourhoods is among the most deprived tenth in England`, `<p>Every small area in ${esc(P.n)}, by where it falls in England on all seven measures together. An area like the country as a whole would have a tenth of them in each row.</p>${key('England')}${bars(t.map((n, i) => [TN[i][0].toUpperCase() + TN[i].slice(1), n / all * 100, 10]), 'England', 0)}`);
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
      if (r.length) o += sheet(`What ${esc(nm(c))}’s maintained ${w} schools spend on each pupil`, `<p>Pounds for each pupil in 2024-25, across the ${num(f.n, 0)} ${w} schools ${c === EN ? 'that local authorities maintain' : 'that the local authority maintains'}. Academies report separately and are not included.</p>${c === EN ? '' : key('England')}${bars(r, 'England', 0, '£', '')}`);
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
    const o = (await released()).map(g => { const w = [...new Set(g.r.map(span))]; return { d: g.d, h: `<p class="on-day">${day(g.d)}</p><h3><a href="${C.src[g.s][2]}">${esc(C.src[g.s][0])}</a></h3>${w.length === 1 ? `<p>Comparing ${w[0]}.</p>` : ''}<ul class="on-chg">${g.r.map(q => `<li><span class="n">${M[q.k].n}${w.length > 1 ? `<small>${span(q)}</small>` : ''}</span>${spark(q.p, q.y)}<span class="f">${F(q.k, q.was)} <i aria-hidden="true">→</i><span class="on-vh"> then </span><b>${F(q.k, q.now)}</b></span><span class="c">${moved(q.k, q.now, q.was).replace(/^./, c => c.toUpperCase())}${q.en ? `<small>England ${q.en}</small>` : ''}</span></li>`).join('')}</ul>` }; });
    if (P.lv === 'school') {
      if (P.r.card) { const c = P.r.card, g = L.filter(l => l.g && c[1][l.g]); o.push({ d: c[0], h: `<p class="on-day">${day(c[0])}</p><h3>Inspected by Ofsted</h3><p>${c[1].sg ? `Safeguarding standards: ${c[1].sg.toLowerCase()}. ` : ''}The report card gave these grades.</p><ul class="on-gr">${g.map(l => `<li><i style="background:${GC[c[1][l.g]][0]}"></i><b>${c[1][l.g]}</b><span>${l.n}</span></li>`).join('')}</ul>` }); }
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
    if (P.lv === 'school') return `<section class="on-s"><div class="on-card">${g ? `<span class="g"><i style="background:${GC[g.g][0]}"></i>${g.g}</span><p>Ofsted’s grade for ${esc(l.n.toLowerCase().replace('post', 'post'))}, inspected ${g.d}. ${note}</p>` : `<p>Ofsted has not yet published a report card grade for ${esc(l.n.toLowerCase())} here.</p>`}</div></section>`;
    return g ? sheet(`Ofsted’s grades for ${esc(l.n.toLowerCase())}`, `<p>${num(g.n, 0)} ${P.ph === 'P' ? 'primary' : 'secondary'} schools with a report card. Schools inspected so far are not a fair sample of all schools.</p><div class="on-bar" role="img" aria-label="${g.c.map(q => `${q[0]} ${Math.round(q[2])}%`).join(', ')}">${g.c.map(q => seg(q, 1)).join('')}</div><div class="on-key">${g.c.map(q => `<span><i style="background:${GC[q[0]][0]}"></i>${q[0]} ${Math.round(q[2])}%</span>`).join('')}</div>`) : `<section class="on-s"><div class="on-card"><p>Fewer than 10 ${P.ph === 'P' ? 'primary' : 'secondary'} schools here have a report card grade for this so far, so no pattern is drawn.</p></div></section>`;
  }
  const fits = l => !(l.more && !l.any && !hasPage()) && l[P.ph] !== null && !(l.id === 'post16' && P.lv === 'school' && !P.r.v.aps && !(P.r.card && P.r.card[1].p16) && !P.r.v.he);
  const lk = l => url(P.id, l.id, P.ph);
  function lead(l) { const ks = l[P.ph] || []; return ks.find(k => own(k) != null) || (P.lv === 'school' && l.up && ks[0]) || null; }
  function tile(l) {
    let k = lead(l), at = ''; const g = l.g && grade(l), up = P.lv === 'school' && l.up && k; let v = k && own(k);
    if (up) { v = hd(P.la, k); at = ', ' + nm(P.la); }
    let gg = ''; if (l.g) gg = `<span class="gg">${P.lv === 'school' ? g ? `<i style="background:${GC[g.g][0]}"></i>${g.g}` : 'No report card grade yet' : g ? `<span class="mb" aria-hidden="true">${g.c.map(q => seg(q)).join('')}</span>${num(g.n, 0)} graded` : 'Too few report cards yet'}</span>`;
    let b = `<p style="margin-top:auto">${l.q}</p>`; if (k && v != null) b = `<span class="vv">${F(k, v)}</span><p>${M[k].n}${esc(at)}</p>${up ? '' : rule(k, 1)}`;
    else if (l.x === 'subj' && P.ph === 'S') { const r = P.lv === 'school' ? P.r.subj : (P.a.S || {}).subj; if (r) { const c = r.filter(q => !/^(Math|English|Combined)/.test(q[0])).slice(0, 3).map(q => q[0]); b = `<span class="vv" style="font-size:23px;line-height:1.2">${esc(and(c))}</span><p>Most often taken at GCSE, after English, maths and combined science</p>`; } }
    return `<a class="on-tile" href="${lk(l)}"><h3>${l.n}</h3>${gg}${b}</a>`;
  }
  function inside(l) {
    if (P.lv === 'school') return '';
    const ks = (l[P.ph] || []).filter(k => P.lv !== 'la' || !M[k].area); if (!ks.length) return '';
    const sc = P.lv === 'la', rows = sc ? P.a.in.filter(r => r[2] === P.ph).map(r => [r[0], r[1], r[3]]) : Object.keys(C.names).filter(c => P.lv === 'en' ? C.names[c][1] === 'region' : C.names[c][1] === 'la' && C.names[c][2] === P.id).map(c => [c, nm(c), (C.heads[c] || {})[P.ph] || {}]).sort((a, b) => a[1].localeCompare(b[1]));
    const use = ks.filter(k => rows.some(r => r[2][k] != null)).slice(0, 5); if (!use.length || !rows.length) return '';
    const tr = r => `<tr><td><a href="${url(r[0], l.id, P.ph)}">${esc(r[1])}</a></td>${use.map((k, i) => `<td${i > 1 ? ' class="on-hide"' : ''}>${F(k, r[2][k])}</td>`).join('')}</tr>`;
    return `<section class="on-s"><h3>${sc ? `${rows.length} ${P.ph === 'P' ? 'primary' : 'secondary'} schools in ${esc(P.n)}` : P.lv === 'en' ? 'The nine regions' : `Local authorities in ${esc(P.n)}`}</h3><p>In alphabetical order. Choose one to see it through this lens.${sc ? ' A dash means nothing was published or too few people to show.' : ''}${sc && l.id === 'neighbourhood' ? ' The figure is for the small area each school stands in, not for its pupils.' : ''}</p>${rows.length > 20 ? '<label><span class="on-hide" style="position:absolute;clip-path:inset(50%);height:1px;overflow:hidden">Filter this list</span><input class="on-fil" type="search" placeholder="Filter this list" aria-label="Filter this list"></label>' : ''}<div class="on-x"><table><thead><tr><th scope="col">${sc ? 'School' : 'Area'}</th>${use.map((k, i) => `<th scope="col"${i > 1 ? ' class="on-hide"' : ''}>${M[k].n}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => i < 15 ? tr(r) : tr(r).replace('<tr>', '<tr hidden>')).join('')}</tbody></table></div>${rows.length > 15 ? `<button class="on-btn" data-all>Show all ${rows.length}</button>` : ''}</section>`;
  }
  /* The Explorers' own sections, drawn in place by their own scripts (site/one/host.js). */
  const hasPage = () => P.lv === 'school' && (P.r.card || (P.r.v.a8 || [])[0] != null || (P.r.v.rwm || [])[0] != null);
  const SLUG = n => n.toLowerCase().replace(/[^a-z]+/g, '-');
  function full(id) {
    const o = [], ex = `/explorer/school/${P.id}/`, F1 = (n, src, keep, w) => o.push({ n, src, keep, w });
    if (P.lv === 'school') {
      const ar = P.r.card ? ['#f-areas'] : 0, part = { all: ['#ch-rc'], achievement: ['#ch-res'], curriculum: P.ph === 'S' ? ['#f-subjects'] : 0, inclusion: P.ph === 'S' ? ['#f-context'] : ['#ch-pup'], personal: ar, leadership: ar, early: ar, post16: ar, attendance: ['#ch-att'], similar: ['#ch-sim'], about: ['#ch-about'] }[id];
      const nm1 = { all: 'The report card in full', achievement: 'Results in full', curriculum: 'Every subject beside England, final figures for 2024/25', inclusion: 'The school’s intake, beside others', attendance: 'Attendance in full', similar: 'The 50 similar schools', about: 'How the figures are worked out' }[id] || 'This grade beside comparable schools';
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
    if (P.lv !== 'school' && (id === 'all' || id === 'leadership' || id === 'personal')) c.push(['/explorer/verbatim/', 'Verbatim', 'How inspectors describe each grade, in their own words']);
    return c.length ? `<div class="on-tiles on-doors">${c.map(q => `<a class="on-tile" href="${q[0]}"><h3>${q[1]}</h3><p>${q[2]}</p></a>`).join('')}</div>` : '';
  };
  const phase = () => P.lv === 'school' ? '' : `<div class="on-ph" role="group" aria-label="Phase">${[['S', 'Secondary schools'], ['P', 'Primary schools']].map(q => `<button type="button" data-ph="${q[0]}" aria-pressed="${P.ph === q[0]}">${q[1]}</button>`).join('')}</div>`;
  const few = () => `<section class="on-s"><p style="margin:0">No figures are given for an area with fewer than three ${P.ph === 'P' ? 'primary' : 'secondary'} schools.${P.lv === 'la' && P.a.in.length ? ` Its schools: ${P.a.in.map(r => `<a href="${url(r[0], 'all', r[2])}">${esc(r[1])}</a>`).join(', ')}.` : ''}</p></section>`;
  function overview() {
    const sg = P.lv === 'school' && P.r.card && P.r.card[1].sg, c = P.lv === 'school' && P.r.card;
    const t = P.lv === 'school' ? c ? 'The report card, and everything published around it' : 'No report card yet, but plenty is published' : `${P.lv === 'en' ? 'England’s' : esc(P.n) + '’s'} ${P.ph === 'P' ? 'primary' : 'secondary'} schools, lens by lens`;
    const kk = `<p class="on-c"><span>${icon('me')}${esc(P.n)}</span>${P.lv === 'school' ? `<span>${icon('sim')}Similar schools</span>` : ''}${P.lv === 'en' ? '' : `<span>${icon('en')}England</span>`}<span><svg viewBox="0 0 14 14" aria-hidden="true">${P.lv === 'school' ? '<path d="M0 3h14v8H0z" fill="#C9D1DD"/>' : '<path d="M2 2v10M7 2v10M12 2v10" stroke="#9AA6B8" stroke-width="1.8"/>'}</svg>${P.lv === 'school' ? `The middle half of ${P.ph === 'P' ? 'primary' : 'secondary'} schools` : P.lv === 'region' ? 'Each region' : 'Each local authority'}</span></p>`;
    return `${phase()}<div class="on-say"><h2 class="w">${t}</h2>${c ? `<p>Inspected ${grade({ g: Object.keys(c[1]).find(k => k !== 'sg') || 'ach' })?.d || ''}.${sg ? ` Safeguarding standards: ${sg.toLowerCase()}.` : ''}</p>` : ''}${kk}<p><a href="${url(P.id, 'changes', P.ph)}">What changed here in the newest figures</a></p></div>${P.lv === 'la' && !Object.keys(C.heads[P.id][P.ph] || {}).some(k => !WIDE.includes(k)) ? few() : ''}<h3 class="on-gh">${O}</h3><div class="on-tiles">${L.filter(l => !l.h && !l.more && fits(l)).map(tile).join('')}</div><h3 class="on-gh">${H}</h3><div class="on-tiles">${L.filter(l => l.h === 1).map(tile).join('')}</div><h3 class="on-gh">${N}</h3><div class="on-tiles">${L.filter(l => l.h === 2).map(tile).join('')}</div>${P.lv === 'en' ? `<h3 class="on-gh">Choose a region</h3><div class="on-tiles">${Object.keys(C.names).filter(c => C.names[c][1] === 'region').sort((a, b) => nm(a).localeCompare(nm(b))).map(c => `<a class="on-tile" style="min-height:0" href="${url(c, 'all', P.ph)}"><h3>${nm(c)}</h3></a>`).join('')}</div>` : P.lv === 'region' ? inside(L[0]) : P.lv === 'la' ? inside(L[0]) : ''}${frames('all')}${doors('all')}`;
  }
  /* measures the Explorer's own chart, opened below, already gives for a school: one figure for each measure on a page, never two */
  const DUP = ['a8', 'em5', 'rwm', 'read', 'writ', 'mat', 'abs2', 'pa2'];
  async function lens(l) {
    const k = lead(l), up = P.lv === 'school' && l.up, ks = (l[P.ph] || []).filter(z => !(hasPage() && DUP.includes(z))); let h = l.q;
    if (k && !up && M[k].say && own(k) != null) { const a = against(k)[0]; h = M[k].say(F(k, own(k))) + (a ? `, against ${F(k, a[2])} ${a[0] === 'sim' ? 'in similar schools' : 'in ' + a[1]}` : ''); }
    let rows;
    if (up) { const q = P; P = { id: P.la, lv: 'la', ph: P.ph, n: nm(P.la), rg: P.rg, a: await get(`a/${P.la}.json`) }; rows = ks.map(z => row(z, P.n)).join(''); P = q; } else rows = ks.map(z => row(z)).join('');
    if (l.id === 'changes') { const g = await released(); if (g.length) h = `The newest figures here came out ${g[0].d.length > 7 ? 'on' : 'in'} ${day(g[0].d)}`; }
    const none = l.none && (typeof l.none === 'string' ? l.none : l.none[P.ph]), ex = l.x ? await X[l.x]() : '', so = [...new Set([...(l.g ? ['card'] : []), ...ks.map(z => M[z].s), ...({ subj: P.ph === 'S' ? ['subj'] : [], need: ['sen'], cfr: ['cfr'], pl: ['cap'] }[l.x] || [])])];
    return `${phase()}<div class="on-say"><h2>${h}</h2><p>${h === l.q ? l.n + '.' : `${l.n}: ${l.q[0].toLowerCase() + l.q.slice(1)}.`}${up ? ' ' + l.up : ''}</p></div>${card(l)}${rows ? `<section class="on-s">${rows}</section>` : ''}${!rows && !none && !ex && P.lv !== 'school' ? few() : ''}${none ? `<section class="on-s"><p style="margin:0">${none}</p></section>` : ''}${ex}${inside(l)}${frames(l.id)}${doors(l.id)}${l.more ? '' : `<section class="on-s on-src"><details><summary>Sources and how figures are worked out</summary><p>Every figure for a group adds the counts for its schools and divides once, so a large school counts for more than a small one. Similar schools are up to 50 matched to this one on the Ofsted Explorer; any with no figure to compare are left out. Nothing is shown for a group of fewer than 10 pupils. Primary test results for an area are the DfE’s own counts of pupils in all state-funded schools. Attainment 8 and English and maths cover mainstream schools, which is what makes a fair comparison for a school: with special schools and other state-funded settings included, the DfE gives England as 46.2 and 46.3%.</p><ul>${so.filter(s => C.src[s]).map(s => C.src[s]).map(s => `<li><a href="${s[2]}">${esc(s[0])}</a>${s[1] ? `, published ${s[1].length > 7 ? new Date(s[1] + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : new Date(s[1] + '-15T12:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` : ''}</li>`).join('')}</ul></details></section>`}`;
  }
  /* Share, Print and Save, the same as on every tool; a school or a council is saved as a place, the rest as a page */
  let saveB = null;
  const item = () => { if (!P) return null; const s = st(); return P.lv === 'school' ? { kind: 'school', id: P.id, name: P.n, sub: nm(P.la), href: `/one/?p=${P.id}` } : P.lv === 'la' ? { kind: 'group', id: 'a:' + P.id, name: P.n, sub: 'Local authority', href: `/one/?p=${P.id}` } : { kind: 'page', id: url(P.id, s.l, P.ph), name: document.title.replace(/ · mrk.*/, ''), sub: 'Explore', href: url(P.id, s.l, P.ph) }; };
  const acts = () => { if (!window.MDactions) return; if (saveB) { setTimeout(saveB.mdShow, 0); return; } saveB = document.createElement('button'); MDactions.save(saveB, item); MDactions.row($('#on-pa'), { dark: true, own: [saveB] }); };
  window.MDfeedbackUrn = () => P && P.lv === 'school' ? P.id : '';
  async function draw(top) {
    const s = st(), t = ++tok, body = $('#on-body');
    try {
      C = C || await get('core.json'); if (s.p === 'random') { const d = await get('list.json'), r = d.s[Math.floor(Math.random() * d.s.length)]; s.p = String(r[0]); history.replaceState(null, '', url(s.p, s.l, r[3])); }
      const p = await place(s); if (t !== tok) return; P = p;
    } catch (e) { if (t !== tok) return; $('#on-name').textContent = 'That place is not here'; $('#on-sub').textContent = 'Search for a school, local authority or region.'; $('#on-crumb').innerHTML = '<a href="/one/">England</a>'; body.innerHTML = ''; $('#on-lens').innerHTML = ''; return; }
    let l = L.find(q => q.id === s.l); if (l && !fits(l)) l = null;
    const id = l ? l.id : 'all', cr = [[EN, 'England']]; if (P.rg && P.rg !== EN) cr.push([P.rg, nm(P.rg)]); if (P.lv === 'school') cr.push([P.la, nm(P.la)]);
    $('#on-crumb').innerHTML = (P.lv === 'en' ? '' : cr.map(c => `<a href="${url(c[0], id, P.ph)}">${esc(c[1])}</a><i aria-hidden="true">›</i>`).join('')) + `<span>${{ en: 'England', region: 'Region', la: 'Local authority', school: P.ph === 'P' ? 'Primary school' : 'Secondary school' }[P.lv]}</span>`;
    $('#on-name').textContent = P.n;
    $('#on-sub').textContent = P.lv === 'school' ? `${P.r.pl ? num(P.r.pl[2], 0) + ' pupils. ' : ''}${P.r.k ? `Read beside ${P.r.k} similar schools, ${nm(P.la)} and England.` : `Read beside ${nm(P.la)} and England.`}` : P.lv === 'la' ? `Every state primary and secondary school in the area, read beside ${nm(P.rg)} and England.` : P.lv === 'region' ? 'Its local authorities, read beside the other regions and England.' : 'Choose a level, then a lens. Change either and the other stays.';
    const th = `<a href="/class/${P.lv === 'en' ? P.ph === 'P' ? '?ph=P' : '' : `?p=${P.id}${P.ph === 'P' && P.lv !== 'school' ? '&amp;ph=P' : ''}`}">As a class of thirty</a>`;
    $('#on-act').innerHTML = th + (P.lv === 'school' && hasPage() ? `${P.ph === 'S' ? `<a href="/explorer/compare/#u=${P.id}">Compare</a>` : ''}<a href="/explorer/pack/?school=${P.id}">Meeting pack</a><a href="/working/${P.id}/">Show Your Working</a>` : P.lv === 'school' ? '' : '<a href="/explorer/updates/">What’s new</a><a href="/yours/">Your saved places</a>');
    acts(); document.title = P.lv === 'en' && (!l || l.id === 'all') ? HOME : `${P.n}${l ? ': ' + l.n : ''} · mrkdltn.com`;
    const a = q => `<a href="${url(P.id, q.id, P.ph)}"${q.id === id ? ' aria-current="page"' : ''}>${q.s || q.n}</a>`;
    $('#on-lens').innerHTML = `<div class="on-g"><b>&nbsp;</b><div>${a({ id: 'all', n: 'Overview' })}</div></div><div class="on-g"><b>${O}</b><div>${L.filter(q => !q.h && !q.more && fits(q)).map(a).join('')}</div></div><div class="on-g"><b>${H}</b><div>${L.filter(q => q.h === 1).map(a).join('')}</div></div><div class="on-g"><b>${N}</b><div>${L.filter(q => q.h === 2).map(a).join('')}</div></div>${L.some(q => q.more && fits(q)) ? `<div class="on-g"><b>Going further</b><div>${L.filter(q => q.more && fits(q)).map(a).join('')}</div></div>` : ''}`;
    const cur = $('#on-lens [aria-current]'), bx = $('#on-lens'); bx.scrollLeft = cur.offsetLeft - bx.offsetLeft - bx.clientWidth / 2 + cur.offsetWidth / 2;
    const html = l ? await lens(l) : overview(); if (t !== tok) return; $('#on-park').append(...body.querySelectorAll('.on-host'));          /* kept in the page, out of sight, so a tool can always find its own parts */ body.innerHTML = html; body.dataset.at = P.id + id + P.ph; body.querySelectorAll('.on-full:not(details) .on-fr').forEach(q => watch ? watch.observe(q) : open(q));
    if (top) { const y = $('.on-lens').offsetTop; if (top === 'place') scrollTo(0, 0); else if (scrollY > y) scrollTo(0, y); }
  }
  /* the sections of one place cannot be mixed with another's, so once any are loaded a new place is a new page */
  const pOf = u => new URLSearchParams(u.split('?')[1] || '').get('p') || EN;
  const go = (u, how) => { if (ONEhost.busy && P && pOf(u) !== P.id) { location.assign(u); return; } history.pushState(null, '', u); draw(how); };
  document.addEventListener('click', e => {
    const a = e.target.closest('.on a[href^="/one/"]'), b = e.target.closest('.on button');
    if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); shut(); $('#on-q').value = ''; const now = st().p, u = a.getAttribute('href'); go(u, pOf(u) === now ? 'lens' : 'place'); return; }
    if (b && b.dataset.ph) { const s = st(); go(url(s.p, s.l, b.dataset.ph)); }
    if (b && 'all' in b.dataset) { b.closest('.on-s').querySelectorAll('tr[hidden]').forEach(r => { r.hidden = false; }); b.remove(); }
    if (!e.target.closest('.on-find')) shut();
  });
  document.addEventListener('toggle', e => { if (e.target.open && e.target.dataset && e.target.dataset.k) trend(e.target); if (e.target.open && e.target.classList.contains('on-fold')) open(e.target.querySelector('.on-fr')); }, true);
  document.addEventListener('input', e => { if (!e.target.classList.contains('on-fil')) return; const q = e.target.value.toLowerCase(), s = e.target.closest('.on-s'), b = s.querySelector('[data-all]'); if (b) b.remove(); s.querySelectorAll('tbody tr').forEach(r => { r.hidden = !r.cells[0].textContent.toLowerCase().includes(q); }); });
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
