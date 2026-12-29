// Ask the evidence: real questions, each with the answers that would be right. Run after a build: node scripts/test_ask.mjs [-v]
import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { make, guard } = createRequire(import.meta.url)('../site/assets/look/ask-match.js');
const A = JSON.parse(readFileSync('site/assets/home/ask.json', 'utf8')).a, M = make(A), V = process.argv.includes('-v');
// [question, kind, pattern the first answer's key must match, pattern for what is said to be missing]
const T = [
  ['Is absence falling?', 'full', /^ytd-[PSA]-abs$/], ['Is attendance getting better in secondary schools?', 'full', /^(ytd-S-abs|q-time-S-abs|long-S-abs|recover-S-abs)$/],
  ['What is persistent absence in primary schools?', 'full', /^(q-time-P-pa|long-P-pa|spread-P)$/], ['persistent absence since covid', 'full', /^(q-time-.-pa|long-.-pa|recover-.-pa)$/],
  ['How has severe absence changed since the pandemic?', 'full', /^(q-time-.-sev|long-.-sev|recover-.-sev)$/], ['Which day of the week is absence highest?', 'full', /weekday/],
  ['Are more pupils off on Fridays?', 'full', /weekday|friday/], ['Do poorer pupils miss more school?', 'full', /^(q-)?group.*fsm/], ['free school meals and persistent absence in secondary', 'full', /(fsm.*S|S.*fsm).*pa|fsm-S-pa/],
  ['absence for pupils with EHC plans', 'full', /group.*ehc/], ['SEN support persistent absence primary', 'full', /P.*sen.*pa|sen.*P.*pa/], ['Do small schools have better attendance?', 'full', /pupils/], ['rural schools attendance', 'full', /rural/],
  ['How many parents are fined for holidays?', 'full', /^prm-hol/], ['term time holidays fines', 'full', /prm-hol|hol/], ['Are fines paid?', 'full', /prm-paid/], ['illness absence', 'full', /ill/],
  ['How much absence is unauthorised?', 'full', /unauth/], ['Which region has the highest absence?', 'full', /^(region-low|q-gap1)-.-abs/], ['absence in London', 'full', /london|region-low-S-abs/i], ['persistent absence in the North East', 'full', /north-east|gap1|region/],
  ['GCSE results in London', 'full', /ks4.*(london|region)|gap1-ks4/], ['Attainment 8 and disadvantage', 'full', /dis/], ['Do larger schools get better GCSE results?', 'full', /nor/], ['grade 5 english and maths by region', 'full', /em5/],
  ['SATs results reading', 'full', /ks2/], ['How many pupils meet the expected standard in year 6?', 'full', /ks2-spread|spread-rwm/], ['reading or maths at primary, which is stronger?', 'full', /ks2-(read|mat)/],
  ['What do Ofsted ask schools to improve?', 'full', /next-top/], ['next steps on SEND', 'full', /next.*send/], ['How often are schools asked to work on attendance?', 'full', /next.*attend/], ['What share of schools are graded strong standard for inclusion?', 'full', /inc/],
  ['Which area do schools do worst in on report cards?', 'full', /low-most/], ['inclusion grades and deprivation', 'full', /inc/], ['What words do inspectors use?', 'full', /word/], ['How many report cards have been published?', 'full', /word|card/],
  ['Do Ofsted grades match results?', 'full', /bygrade|ks4-grade|grade/], ['leadership and governance grades secondary', 'full', /lg/], ['draft curriculum English', 'full', /english/], ['Is the new curriculum longer?', 'full', /cur|words/],
  ['How much of the draft maths curriculum is new?', 'full', /cur-(new|kept)-math/], ['history curriculum key stage 3', 'full', /history/], ['climate in the new curriculum', 'full', /climate/], ['Is AI in the curriculum?', 'full', /ai/i],
  ['Is poetry in the draft curriculum?', 'full', /poetry/], ['oracy', 'full', /oracy/], ['absence in Trafford', 'full', /E08000009|la-/], ['Which local authority has the lowest absence?', 'full', /^(la-low|ytd-la)/], ['special schools absence', 'full', /-X-/],
  ['similar schools results', 'full', /ks4-(similar|hidden|grade)/], ['EAL and GCSE results', 'full', /eal/], ['the gap in absence for disadvantaged pupils', 'full', /gap/], ['which month has the most absence', 'full', /month/],
  ['persistant abscence in primary', 'full', /pa|spread|below|half/], ['Is attendence improving?', 'full', /ytd|time|long|recover/], ['How far has absence recovered since the pandemic?', 'full', /recover/],
  ['absence in Kent', 'part', /./, /kent/i], ['absence in Birmingham', 'full', /E08000025/], ['absence in Sunderland', 'part|full', /./], ['exclusions and suspensions', 'none|part', null, /exclu|suspen/i], ['teacher pay', 'none|part', null, /pay/i], ['school funding per pupil', 'none', null, /funding/i],
  ['Progress 8 by region', 'none|part', null, /progress/i], ['mobile phones ban', 'none', null, /phone/i], ['A level results', 'part|none', null, /./], ['girls and boys attendance', 'part', null, /girl|boy/i], ['ethnicity and absence', 'part', null, /ethnic/i],
  ['what is the weather', 'none', null, /weather/i], ['class sizes', 'none|part', null, /class/i], ['asdf qwerty', 'none', null], ['How many schools are there in France?', 'none|part', null, /france/i], ['private schools results', 'part|none', null, /private/i], ['nursery attendance', 'part|none', null, /nursery/i], ['homework', 'none', null, /homework/i],
  ['white working class boys', 'none', null, /boys/i], ['behaviour', 'full', /next-behaviour/], ['staff training', 'full', /next-staff|staff/], ['schools that improved two years running', 'full', /two-rises/], ['do disadvantaged pupils do as well as others anywhere', 'full', /beats|inside|over/], ['SEND', 'full', /sen/i],
  ['How many kids miss half of school?', 'full', /sev/], ['are deprived schools graded lower', 'full', /dep-|q-cards/], ['phonics', 'none', null, /phonics/i], ['primary attendance this year', 'full', /^ytd-P-abs$/], ['flu absence december', 'full', /month-.-ill/],
];
let bad = 0;
for (const [q, kind, key, miss] of T) { const r = M.ask(q), k = r.list[0] ? r.list[0].k : '', ok = new RegExp(`^(${kind})$`).test(r.kind) && (!key || key.test(k)) && (!miss || r.kind === 'full' || miss.test(r.missing.join(' '))); if (!ok) bad++; if (!ok || V) console.log(ok ? 'ok  ' : 'FAIL', q, '→', r.kind, k, '|', r.list[0] ? (r.list[0].q || r.list[0].t).slice(0, 90) : '', r.missing.length ? '| missing: ' + r.missing.join(', ') : '', r.fixed ? '| read as: ' + r.fixed : ''); }
// every answer must be found by its own words
let lost = []; for (const a of A) { const r = M.ask(a.q || a.t); if (!r.list.some(x => x.k === a.k)) lost.push(a.k); }
const G = [['Why is absence so high?', 'why'], ['What is the best school in Leeds?', 'rank'], ['Which council has the worst attendance?', 'area'], ['Is absence falling?', ''], ['Will absence fall next year?', 'future'], ['Which local authority has the lowest absence?', '']].filter(([q, g]) => guard(q) !== g);
console.log(`${T.length - bad} of ${T.length} questions right; ${A.length - lost.length} of ${A.length} answers found by their own words${lost.length ? ': not ' + lost.slice(0, 12).join(', ') : ''}; guards ${G.length ? 'FAIL ' + G : 'ok'}`);
process.exit(bad || G.length || lost.length > A.length * .02 ? 1 : 0);
