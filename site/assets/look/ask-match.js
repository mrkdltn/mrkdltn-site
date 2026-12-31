/* Ask the evidence: how a typed question finds a published answer. Lists of words and a score, nothing else: no model, nothing
   sent. The page (ask.js) and the test (scripts/test_ask.mjs) both use it.
   A question and an answer are each read for the things they are about (C below: measures, pupils, phases, places, subjects).
   An answer must hold every one the question names to be called an answer; if none does, the page says what is not covered. */
(root => {
'use strict';
// [key, facet, weight, words, name]. Facets: m measure, p phase, g pupils, r region, s subject, k key stage, b what it is set beside, a area of a report card, q an Ofsted grade
const C = [
  ['pa', 'm', 5, /\bpersist\w*( absen\w*)?|\b(a tenth|10%|ten per ?cent) (or more )?of (sessions|school)|\bmiss\w* (a tenth|10%)/g, 'persistent absence'],
  ['sev', 'm', 5, /\bsevere\w*( absen\w*)?|\bmiss\w* half\b|\bhalf or more of (sessions|school)|\bghost (child\w*|pupils)/g, 'severe absence'],
  ['unauth', 'm', 5, /\bunauthori[sz]ed( absen\w*)?|\btruan\w*|\bbunk\w*|\bskip\w* school|\bwithout (leave|permission)/g, 'unauthorised absence'],
  ['ill', 'm', 5, /\b(ill|illness\w*|sick\w*|flu|colds)\b/g, 'absence for illness'],
  ['hol', 'm', 5, /\bholidays?( absen\w*)?|\bterm.time\b|\bvacations?/g, 'holidays in term time'],
  ['fine', 'm', 6, /\bpenalty notices?|\bfines?\b|\bfined\b|\bfining\b|\bprosecut\w*/g, 'penalty notices'],
  ['abs', 'm', 4, /\babs[ea]n[cst]\w*|\battend\w*|\bmissing (school|sessions|days)|\bmiss\w* ((more|less|a lot of|much|most|any|so much|too much) )?(school|lessons)\b|\bnot in school|\boff school|\bdays? off\b/g, 'absence'],
  ['em5', 'm', 5, /\bgrade (5|five)( or above)?( in english and maths)?|\bstrong pass\w*|\benglish and maths\b/g, 'grade 5 or above in English and maths'],
  ['ks4', 'm', 4, /\battainment 8|\ba8\b|\bgcses?\b|\bkey stage 4 results|\bks4 results|\byear 11( results)?|\bexams?( results)?\b/g, 'GCSE results'],
  ['ks2', 'm', 4, /\bsats?\b|\bkey stage 2 results|\bks2 results|\b(expected|higher) standard in (reading|writing|maths)[a-z, ]*|\bmeet\w* (the )?expected standard|\byear (6|six)\b|\brwm\b/g, 'key stage 2 results'],
  ['res', 'm', 3, /\bresults?\b|\battain\w*|\bscores?\b/g, 'results'],
  ['next', 'm', 6, /\bnext steps?|\bask\w* (schools )?to (work on|improve|do)|\bask\w* schools\b|\b(told|need\w*) to improve|\bwork on next|\bareas? for improvement|\brecommend\w*/g, 'what schools are asked to work on'],
  ['say', 'm', 5, /\binspectors? (words?|write|writes|written|language|say|says|use|uses)|\b(ofsted|report)\w* (words?|language|wording)|\bwords? (do|does|in|are)\b.*\b(ofsted|inspect\w*|report\w*)|\breport card sections?|\binspectors have written|\bsentences\b/g, 'the words in report cards'],
  ['sim', 'm', 5, /\bsimilar schools?|\bschools like them|\bschools? most like/g, 'similar schools'],
  ['g_ach', 'a', 4, /\b(graded? |grades? )?for achievement|\bachievement\b(?! highly)/g, 'achievement'],
  ['g_ct', 'a', 4, /\bcurriculum and teaching/g, 'curriculum and teaching'],
  ['g_ab', 'a', 5, /\battendance and behaviour/g, 'attendance and behaviour'],
  ['g_pd', 'a', 4, /\bpersonal development( and well.?being)?|\bwell.?being/g, 'personal development and wellbeing'],
  ['g_inc', 'a', 5, /\binclusi\w*/g, 'inclusion'],
  ['g_lg', 'a', 4, /\bleaders?(hip)?( oversight)?( and governance)?|\bgovern(ance|ors?)\b/g, 'leadership and governance'],
  ['G1', 'q', 3, /\bexceptional\b/g, 'the grade Exceptional'], ['G2', 'q', 3, /\bstrong standard\b/g, 'the grade Strong standard'], ['G4', 'q', 3, /\bneeds attention\b|\bbelow expected standard/g, 'grades below Expected standard'], ['G5', 'q', 3, /\burgent improvement\b/g, 'the grade Urgent improvement'],
  ['card', 'm', 4, /\bgrad(ed|es|ings?|e)\b(?! (5|five|7|4))|\breport cards?|\bofsted\b|\binspect\w*|\bstrong standard( or exceptional)?|\bexceptional\b|\bneeds attention|\burgent improvement|\b(below|at) expected standard/g, 'Ofsted grades'],
  ['cur', 'm', 5, /\bdraft\w*|\bnational curriculum|\bnew curriculum|\bcurriculum( review| change\w*)?\b|\bprogrammes? of study|\bstatutory statements?/g, 'the draft curriculum'],
  ['P', 'p', 3, /\bprimar(y|ies)\b|\binfants?\b|\bjunior schools?|\byear (1|2|3|4|5|6|six)\b(?! ?\d)/g, 'primary schools'],
  ['S', 'p', 3, /\bsecondar(y|ies)\b|\byear (7|8|9|10|11)\b|\bhigh schools?|\bteenage\w*/g, 'secondary schools'],
  ['X', 'p', 4, /\bspecial schools?/g, 'special schools'],
  ['nfsm', 'g', 4, /\bnot eligible for free school meals|\bnon.fsm/g, 'pupils not eligible for free school meals'],
  ['fsm', 'g', 4, /\b(eligible for |on )?free school meals?|\bfsm\b|\bdisadvantage\w*|\bpupil premium|\bpp (pupils|children)|\bpoor(er|est)?\b|\bpoverty\b|\bdepriv\w*|\blow.income/g, 'free school meals or disadvantage'],
  ['nosen', 'g', 4, /\bno (identified )?sen\b/g, 'pupils with no SEN'],
  ['ehc', 'g', 5, /\behcp?s?\b( plans?)?|\beducation,? health and care plans?/g, 'EHC plans'],
  ['sen', 'g', 4, /\bsen support|\bsend?\b|\bspecial (educational )?needs/g, 'SEN'],
  ['eal', 'g', 5, /\beal\b|\badditional language|\bfirst language( other than english)?/g, 'English as an additional language'],
  ['gap', 'b', 2, /\bgaps?\b|\bdifference between/g, 'the gap'],
  ['reg', 'b', 3, /\bregions?( of england)?\b|\bregional\w*|\bnorth.south\b/g, 'regions'],
  ['la', 'b', 4, /\blocal authorit(y|ies)|\bcouncils?\b|\bboroughs?\b|\bcount(y|ies)\b|\bareas? of (the country|england)\b/g, 'local authorities'],
  ['day', 'b', 5, /\bfridays?|\bmondays?|\btuesdays?|\bwednesdays?|\bthursdays?|\bday of the week|\bweekdays?|\b(through|in) the week\b|\bwhich day|\bmidweek/g, 'days of the week'],
  ['mon', 'b', 5, /\bmonths?\b|\bthrough the school year|\bdecember\b(?! 20)|\bjanuary\b|\bjuly\b|\bsummer term|\btime of (the )?year/g, 'months'],
  ['size', 'b', 5, /\b(school )?size\b|\b(small(er|est)?|larg(e|er|est)|big(ger|gest)?) (primary |secondary )?schools?|\bschools get larger|\bsmallest and largest/g, 'school size'],
  ['rur', 'b', 5, /\brural\b|\burban\b|\bcountryside|\bvillages?\b|\bcit(y|ies)\b/g, 'rural and urban schools'],
  ['rec', 'b', 3, /\brecover\w*|\bway back\b|\bback to (normal|its|pre)|\bpre.pandemic/g, 'the recovery'],
  ['trend', 'b', 2, /\bsince (20\d\d\S*|covid|the pandemic|lockdown)|\b(before|after) (the )?(pandemic|covid|lockdown)|\bover time|\btrends?\b|\b(is|are|has|have|did) .{0,60}\b(fall\w*|ris(e|en|ing)|rose|chang\w*|improv\w*|gett?ing|got|go(ne|ing)|grown|widen\w*|narrow\w*|shrunk|increas\w*|decreas\w*|worse\w*|better|up|down|recover\w*|happened)|\bpandemic|\bcovid\b|\bway back\b|\bearlier\b|\b(rose|fell|grown|shrunk|widened|narrowed)\b/g, 'change over time'],
  ['now', 'b', 1.5, /\bthis (school )?year\b|\bso far\b|\bup to \d+ \w+ 20\d\d|\b(right )?now\b|\bcurrently\b|\bat the moment|\blatest\b/g, 'this school year'],
  ['spr', 'b', 2, /\bspread\b|\btypical\b|\baverage\b|\bhalf of\b/g, 'the typical school'],
];
const REG = { london: 'London', 'south east': 'the South East', 'east of england': 'the East of England', 'south west': 'the South West', yorkshire: 'Yorkshire and The Humber', 'east midlands': 'the East Midlands', 'north east': 'the North East', 'north west': 'the North West', 'west midlands': 'the West Midlands' };
for (const [k, n] of Object.entries(REG)) C.push(['r:' + k, 'r', 5, new RegExp('\\b' + k.replace(' ', '[ -]') + '\\b' + (k === 'yorkshire' ? '( and the humber)?' : ''), 'g'), n]);
const SUB = { english: 'english|literacy', mathematics: 'maths|mathematics|numeracy', science: 'sciences?|biology|chemistry|physics', history: 'history', geography: 'geography', music: 'music', 'art-and-design': 'art and design|art', computing: 'computing|computer science', languages: 'languages|french|german|spanish|mfl', 'physical-education': 'physical education|pe|sport', citizenship: 'citizenship', 'design-and-technology': 'design and technology|dt|d&t', reading: 'reading', writing: 'writing' };
for (const [k, w] of Object.entries(SUB)) C.push(['s:' + k, 's', 3, new RegExp('\\b(' + w + ')\\b', 'g'), k.replace(/-/g, ' ').replace('english', 'English')]);
for (const n of [1, 2, 3, 4]) C.push(['ks' + n, 'k', 4, new RegExp('\\bkey stage ' + n + '\\b|\\bks' + n + '\\b', 'g'), 'key stage ' + n]);
const NAME = Object.fromEntries(C.map(c => [c[0], c[4]])), FAC = Object.fromEntries(C.map(c => [c[0], c[1]])), WT = Object.fromEntries(C.map(c => [c[0], c[2]]));
const STOP = new Set(('a an and the of in on at to for from by with without as is are was were be been being am do does did done has have had having it its this that these those there their they them we our us you your i me my he she who whom whose which what when where why how if or not no nor so than then too very can could will would should shall may might must about into over under between among against during while also any some all each every most more less least many much few fewer other others another same such only just even still ever never really actually please tell show give find explain know think ' +
  'school schools pupil pupils student students child children kid kids young people england english uk country nation national nationally british education number numbers figure figures data evidence rate rates share percentage percent proportion level levels amount statistics stats facts matter matters affect affects effect impact link linked relate related relationship depend depends make makes made difference different higher high highest lower low lowest better best worse worst good bad big bigger biggest small smaller smallest large larger largest top bottom fall falls falling fallen fell rise rises rising risen rose go goes going gone went get gets getting got change changes changed changing increase increased increasing decrease decreased decreasing improve improved improving happen happens happened happening common commonly often usually well perform performing performance compare compared comparison comparing vs versus become becoming year years day days time times now today currently recent recently last long new old since after before because cause causes caused reason reasons one two three like kind kinds type types doing say says said vary varies across per see look looks up down out off yet back enough need needs use used using dfe government gov').split(' '));
STOP.delete('english');
// words that help to choose an answer but are not something a figure must cover
const SOFT = new Set('parent family strong stronger publish match far long longer ask total overall main start term people anywhere judge judged tell divide mean report teach learn lesson'.split(' '));
const clean = s => ' ' + String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/'s\b/g, '').replace(/\b([at])[- ]levels?\b/g, '$1levels').replace(/[“”"]/g, ' ').replace(/[–—]/g, '-').replace(/[?!;:()…]/g, ' ').replace(/[.,](?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const stem = w => w.replace(/'/g, '').replace(/(ies)$/, 'y').replace(/([a-z]{4,}?)(ing|ed|es|s|ly)$/, '$1');
/* What a text is about, and the words left over */
function read(t, asked) {
  let s = clean(t), has = new Set(), left = s;
  for (const [k, , , re] of C) { re.lastIndex = 0; if (re.test(s)) { has.add(k); re.lastIndex = 0; left = left.replace(re, ' | '); } }
  if (has.has('nfsm') && !/(?<!not )eligible for free/.test(s)) has.delete('fsm');
  if (has.has('g_ab') && !/\babsen/.test(s) && !/\battendance (?!and behaviour)/.test(s)) has.delete('abs');
  if (has.has('fine') && !asked) has.delete('abs');
  if (has.has('X') && !/\b(send?|special needs)\b/.test(s)) has.delete('sen');
  if (has.has('ehc') && !/\bsen/.test(s)) has.delete('sen');
  if (has.has('em5') || has.has('eal') && !/\benglish (curriculum|results|lessons)/.test(s)) { has.delete('s:english'); if (has.has('em5')) has.delete('s:mathematics'); }
  if (has.has('g_ct') && !/\bdraft|national curriculum/.test(s)) has.delete('cur');
  if (/reading,? writing and maths/.test(s)) for (const k of ['reading', 'writing', 'mathematics']) has.delete('s:' + k);
  if (asked && has.has('next')) has.delete('card');
  for (const k of ['pa', 'sev', 'unauth', 'ill', 'hol']) if (has.has(k)) has.add('abs');
  if (has.has('em5') || has.has('ks4') || has.has('ks2')) has.add('res');
  for (const k of has) if (FAC[k] === 'a') has.add('card');
  const words = left.split(/[^a-z0-9&'-]+/).filter(w => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)).map(w => [stem(w), w]);
  return { has, words };
}
const near = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
const KNOWN = 'absence attendance persistent severe unauthorised illness holiday penalty attainment disadvantaged deprived inclusion inspectors curriculum primary secondary leadership governance achievement behaviour regions rural urban language results mathematics history geography computing citizenship science reading writing english yorkshire midlands london pandemic friday monday teaching assessment'.split(' ');

const NOW = /\b(is|are|isn't|aren't)\b.{0,60}\b(\w+ing|up|down|better|worse)\b|\bthis (school )?year\b|\bnow\b|\bcurrently\b|\bat the moment\b/i;
// the plain answers, the exceptions to them, and the turn of phrase that points to one kind of answer
const HEAD = /^(q-time-|long-|ks2-spread|ks4-region-a8|cur-grow-most|next-top|region-low)/, ODD = /^(fsm-beats|ks4-inside|ks4-over|ks2-swing|ks4-year)/;
const LEAN = [
  [/\b(poor(er|est)?|disadvantaged|deprived|eligible|sen|send|ehcp?|plans?)\b.{0,12}\b(pupils|children|students|kids)|\b(pupils|children|students|kids) (with|on|eligible|from)\b|pupil premium/i, /^(q-)?group(gap)?-|^q-gap1-group|dis_?a8/, 2],
  [/\b(worst|weakest|lowest|poorest)\b/i, /^card-\w+-low-most/, 3], [/\b(best|strongest|highest)\b/i, /^card-\w+-up-most/, 3],
  [/\banywhere\b/i, ODD, 9], [/\bhow many report cards|\bwords?\b.*\binspectors|\binspectors\b.*\bwords?/i, /^words-total/, 4],
  [/\bhow (many|much|common)\b|\bwhat (share|proportion|percentage)\b/i, /^(prm-hol$|cur-new|spread-)/, 1.2], [/\bnew\b(?! (national )?curriculum)/i, /^cur-(new|kept)/, 2],
  [/\b(long|longer|length|words|bigger)\b/i, /^cur-(grow|words)|^q-words/, 2],
];
// where a question names no phase, the same answer for the other phase comes next
const twin = k => /(^|-)P(-|$)/.test(k) ? k.replace(/(^|-)P(-|$)/, '$1S$2') : /(^|-)S(-|$)/.test(k) ? k.replace(/(^|-)S(-|$)/, '$1P$2') : /Primary/.test(k) ? k.replace('Primary', 'Secondary') : /Secondary/.test(k) ? k.replace('Secondary', 'Primary') : '';
const pair = (l, Q, A) => { if (!l.length || Q.has.has('P') || Q.has.has('S')) return l; const t = twin(l[0].k), b = t && A.find(a => a.k === t); return b ? [l[0], b, ...l.slice(1).filter(a => a !== b)].slice(0, 6) : l; };
function make(A) {
  const D = A.map(a => { const main = read((a.q ? a.q + ' ' : '') + a.t), lab = read((a.r || []).map(r => r[0]).join(' . ')), d = read(a.d), txt = new Set([...main.words, ...lab.words].map(w => w[0])); for (const w of clean(a.q + ' ' + a.t).split(/[^a-z0-9]+/)) if (w) txt.add(stem(w)); return { a, tt: new Set([...main.words.map(w => w[0]), ...clean(a.q + ' ' + a.t).split(/[^a-z0-9]+/).filter(Boolean).map(stem)]), main: main.has, lab: lab.has, d: d.has, txt, dt: new Set(clean(a.d).split(/[^a-z0-9]+/).filter(Boolean).map(stem)) }; });
  const df = {}, spell = new Map(); D.forEach(x => x.txt.forEach(w => df[w] = (df[w] || 0) + 1)); D.forEach(x => (x.a.q + ' ' + x.a.t).toLowerCase().split(/[^a-z]+/).forEach(w => { if (w.length > 4) spell.set(w, 1); })); KNOWN.forEach(w => spell.set(w, 1));
  const N = A.length, idf = w => Math.log(1 + N / (df[w] || 1));
  function ask(text, again) {
    const Q = read(text, 1), un = Q.words.filter((w, i, a) => a.findIndex(z => z[0] === w[0]) === i);
    if (!again) {          // a word nothing here uses, one letter away from one that is used
      let fixed = text; const say = []; for (const [st, w] of un) if (!df[st] && w.length > 4) { const hit = [...spell.keys()].filter(v => near(w, v)); if (hit.length) { const h = hit.find(v => KNOWN.includes(v)) || hit[0]; fixed = fixed.replace(new RegExp(w, 'i'), h); say.push(h); } }
      if (say.length) return { ...ask(fixed, 1), fixed };
    }
    const want = [...Q.has], hard = want.filter(k => !['trend', 'rec', 'now', 'spr', 'gap', 'res', 'card'].includes(k) || (k === 'card' && !want.some(q => FAC[q] === 'a' || q === 'next' || q === 'say')) || (k === 'res' && !want.some(q => ['em5', 'ks4', 'ks2'].includes(q)))).filter(k => !(k === 'abs' && want.some(q => ['pa', 'sev', 'unauth', 'ill', 'hol', 'fine'].includes(q)))).filter(k => !(k === 'cur' && want.includes('next')));
    if (!want.length && !un.length) return { kind: 'empty', list: [], missing: [], want, words: [] };
    const M = D.map(x => {
      let s = 0; const miss = []; for (const k of want) { const w = WT[k]; if (x.main.has(k)) s += w; else if (x.lab.has(k) && 'rgbkq'.includes(FAC[k])) s += w * .8; else { if (x.d.has(k) && FAC[k] !== 'p') s += w * .25; if (hard.includes(k)) { miss.push(k); s -= w * .5; } } }
      for (const [st, w] of un) { const v = Math.min(6, idf(st) * 1.3); if (x.txt.has(st)) s += x.tt.has(st) ? v : v * .6; else { if (x.dt.has(st)) s += v * .3; if (!SOFT.has(st)) { miss.push(w); s -= .5; } } }
      for (const k of x.main) if (!Q.has.has(k)) s -= ({ r: 2.5, g: 1.8, s: 1.8, k: 1, a: 1.2, p: .25, b: .7, m: 1.1, q: .3 })[FAC[k]] * (k === 'X' ? 6 : k === 'spr' ? 0 : FAC[k] === 'r' && Q.has.has('reg') ? 0 : k === 'trend' ? (Q.has.has('reg') ? 2 : .3) : k === 'abs' || k === 'res' || k === 'card' ? .4 : 1);
      if (Q.has.has('P') !== Q.has.has('S')) { const o = Q.has.has('P') ? 'S' : 'P', m = o === 'S' ? 'P' : 'S'; if (x.main.has(o) && !x.main.has(m)) s -= 4; }
      if (/^(thread|curword|word-)/.test(x.a.k) && !un.some(w => x.txt.has(w[0]))) s -= 3;
      const place = /^(la-|ytd-la|county-|fsm-beats)/.test(x.a.k); if (place && !Q.has.has('la') && !un.some(w => x.txt.has(w[0]))) s -= 3;
      if (HEAD.test(x.a.k) && want.every(k => x.main.has(k))) s += 1; if (ODD.test(x.a.k)) s -= 2.5; for (const [q, k, v] of LEAN) if (q.test(text) && k.test(x.a.k)) s += v;
      if (x.a.r) s += .5; if (x.a.y && Q.has.has('trend')) s += 1.4; if (/^ytd-[PS]-abs/.test(x.a.k) && (Q.has.has('trend') || Q.has.has('now'))) s += NOW.test(text) ? 4 : 1.2;
      return { a: x.a, s, miss };
    }).sort((p, q) => p.miss.length - q.miss.length || q.s - p.s);
    const full = M.filter(m => !m.miss.length && m.s > 0), known = want.some(k => 'maskgrq'.includes(FAC[k]) || k === 'day' || k === 'rur' || k === 'size') || un.some(w => df[w[0]]);
    const label = k => NAME[k] || ({ alevels: 'A levels', tlevels: 'T levels' })[k] || k, subj = want.some(k => 'masq'.includes(FAC[k]));
    if (full.length && known) return { kind: 'full', list: pair(full.slice(0, 6).map(m => m.a), Q, A), missing: [], want, words: un };
    const part = M.filter(m => m.s > 1.5).sort((p, q) => q.s - p.s); const missing = part.length ? part[0].miss.map(label) : un.map(w => w[1]);
    if (!part.length || !subj) return { kind: 'none', list: [], missing: un.map(w => label(w[1])), want, words: un };
    return { kind: 'part', list: pair(part.slice(0, 6).map(m => m.a), Q, A), missing, want, words: un };
  }
  return { ask, by: k => A.find(a => a.k === k) };
}
/* Questions the figures cannot answer, and what to say */
const GUARDS = [
  [/\bwhy\b|\bcaus(e|es|ed|ing)\b|\breasons?\b|\bbecause\b|\bimpact of\b|\beffects? of\b/i, 'why'],
  [/\b(best|worst|top|bottom|good|bad|failing)\b[a-z ]{0,20}\bschools?\b|\bschools?\b.{0,30}\b(best|worst)\b|\bleague tables?\b/i, 'rank'],
  [/(\b(worst|highest|most|poorest)\b.*\b(council|authorit|borough|count(y|ies)|area)|\b(council|authorit|borough|count(y|ies)|area)\w*\b.*\b(worst|highest|most|poorest)\b)/i, 'area'],
  [/\bwill\b|\bforecast|\bpredict|\bnext year\b|\bin 20(2[7-9]|3\d)\b/i, 'future'],
];
const guard = t => (GUARDS.find(g => g[0].test(t)) || [])[1] || '';
const api = { make, guard, read, clean };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AskMatch = api;
})(typeof window !== 'undefined' ? window : globalThis);
