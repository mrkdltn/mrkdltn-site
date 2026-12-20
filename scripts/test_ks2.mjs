// Checks the built primary results (site/explorer/data/ks2/) reproduce the committed inputs (data/raw/ks2/).
// Run after python3 scripts/build_data.py (or scripts/build_ks2.py): node scripts/test_ks2.mjs   (needs d3-dsv)
// Independent of build_ks2.py: every published figure is compared with the DfE's values as written by fetch_ks2.py,
// every reading is decided again here from the rules in docs/analysis-plans/primary-results-plan.md, and the
// small-numbers rules and the 0-100% bound are checked on every record.
import fs from 'fs'; import {csvParse} from 'd3-dsv';
const D = 'site/explorer/data/ks2/', R = 'data/raw/ks2/';
const meta = JSON.parse(fs.readFileSync(D + 'meta.json', 'utf8'));
const recs = {}; for (let k = 0; k < meta.shards; k++) Object.assign(recs, JSON.parse(fs.readFileSync(D + k + '.json', 'utf8')));
const S = csvParse(fs.readFileSync(R + 'ks2_schools.csv', 'utf8')), M = csvParse(fs.readFileSync(R + 'ks2_model.csv', 'utf8'));
const nat = csvParse(fs.readFileSync(R + 'ks2_national.csv', 'utf8'));
const model = JSON.parse(fs.readFileSync(R + 'ks2_model.json', 'utf8'));
const byKs2 = new Map(M.map((m) => [m.ks2_urn || m.urn, m])); const byCur = new Map(M.map((m) => [m.urn, m]));
const resCur = new Map(); S.forEach((s) => { const m = byKs2.get(s.urn); if (m) resCur.set(m.urn, s); });
const MAIN = new Set(['CY', 'VA', 'VC', 'FD', 'AC', 'ACC', 'F']);
const num = (v) => (v === '' || v === undefined || v === null || isNaN(+v) ? null : +v);
const last = (s) => ((num((s || {}).telig_25) || 0) >= 10 ? num(s.rwm_25) : null);
const r1 = (x) => { if (x === null) return null; const a = +Math.abs(x).toFixed(6); return (Math.sign(x) || 1) * Math.round(a * 10) / 10 + 0; };
const fails = []; const fail = (u, m) => { if (fails.length < 20) fails.push(u + ': ' + m); fails.n = (fails.n || 0) + 1; };
const close = (a, b, t = 0.051) => (a === null && b === null) || (a !== null && b !== null && Math.abs(a - b) <= t);
if (!meta.ctx_on && (meta.ctx !== null || meta.counts['Contextual model'])) fail('meta', 'contextual model present while held back');
const NAT = num(nat.find((r) => r.time_period === '202526' && r.subject === 'Reading, writing and maths' && r.indicator === 'expected_standard_pupil_percent').value);
if (meta.national.r !== NAT) fail('England', 'RWM ' + meta.national.r + ' vs ' + NAT);
let progress = 0, checked = 0, supp = 0, readingsChecked = 0;
const band = model.band;
const se25 = (r) => { const p = Math.min(99, Math.max(1, r.r25)); return Math.sqrt(p * (100 - p) / r.n25); };
if (meta.ctx_on && Object.values(model.ctx.tests).includes(false)) fail('meta', 'contextual model shown though it fails its tests');
for (const s of S) {
  if (!MAIN.has(s.nftype)) { const m = byKs2.get(s.urn); if (recs[s.urn] && !m) fail(s.urn, 'special or non-mainstream school has a record'); continue; }
  const m = byKs2.get(s.urn), u = m ? m.urn : s.urn, rec = recs[u], n = num(s.telig);
  if (s.rwm === '' || s.rwm === 'z') { if (rec) fail(u, 'record without a KS2 year group'); continue; }
  if (num(s.rwm) === null || n === null || n < 10) { supp++; if (!rec || !rec.c || Object.keys(rec).length !== 1) fail(u, 'suppressed or under 10 but figures present'); continue; }
  if (!rec) { fail(u, 'missing record'); continue; }
  checked++;
  for (const [k, c] of [['r', 'rwm'], ['hi', 'rwm_hi'], ['rd', 'read'], ['wr', 'writ'], ['ma', 'mat'], ['rs', 'read_ss'], ['ms', 'mat_ss']])
    if ((rec[k] ?? null) !== num(s[c])) fail(u, k + ' ' + rec[k] + ' vs DfE ' + s[c]);
  if (rec.n !== n) fail(u, 'cohort');
  if ((rec.r25 ?? null) !== last(s) || (rec.r25 !== undefined && rec.n25 !== num(s.telig_25))) fail(u, 'last year ' + rec.r25 + ' vs DfE ' + s.rwm_25);
  // progress: as the DfE published it, and never for fewer than 10 pupils
  ['read', 'writ', 'mat'].forEach((c, i) => { const w = ['pr', 'lo', 'hi', 'cov'].map((k) => num(s[c + '_' + k])); const ok = !w.includes(null) && n * w[3] / 100 >= 10; const g = rec.p ? rec.p[i] : null;
    if (ok ? JSON.stringify(g) !== JSON.stringify(w) : g !== null) fail(u, 'progress ' + c + ' ' + JSON.stringify(g) + ' vs DfE ' + JSON.stringify(w)); if (ok) progress++; });
  if (m) {
    if (meta.ctx_on) { if (rec.ce < 0 || rec.ce > 100 || !close(rec.ce, num(m.ctx_exp), 0.006)) fail(u, 'contextual expectation ' + rec.ce); }
    else if ('ce' in rec) fail(u, 'contextual expectation present while the reading is off');
    if (rec.f[0] !== num(s.ks1_aps) && !rec.ki) fail(u, 'KS1 score ' + rec.f[0] + ' vs DfE ' + s.ks1_aps);
    const nn = m.nn.split(' '); if (rec.nn.length !== 50 || nn.length !== 50 || rec.nn.some((x, i) => String(x[0]) !== nn[i])) fail(u, 'similar schools list');
    if (nn.includes(u)) fail(u, 'its own neighbour');
    // the group's mean, recomputed from the DfE's figures for the 50
    const v = nn.map((x) => num((resCur.get(x) || {}).rwm)).filter((x) => x !== null);
    const mean = v.reduce((a, b) => a + b, 0) / v.length; if (!close(rec.ss[0], mean, 0.006)) fail(u, 'group mean ' + rec.ss[0] + ' vs ' + mean);
    const w = nn.map((x) => last(resCur.get(x))).filter((x) => x !== null); if (rec.s25 && (rec.s25[2] !== w.length || !close(rec.s25[0], w.reduce((a, b) => a + b, 0) / w.length, 0.006))) fail(u, 'last year group mean ' + rec.s25);
    rec.nn.forEach(([x, a, b]) => { if (a !== num((resCur.get(String(x)) || {}).rwm) || b !== last(resCur.get(String(x)))) fail(u, 'neighbour figure ' + x); });
  }
  // the readings, decided again
  const v = rec.r, pp = Math.min(99, Math.max(1, v)), seb = Math.sqrt(pp * (100 - pp) / n), want = [];
  { const g = v - NAT, h = 1.96 * seb; want.push(['National average', NAT, r1(g), Math.abs(g) <= h ? 'Close to national' : g > 0 ? 'Above national' : 'Below national']); }
  const ssr = (mean, sd, val, seb) => { const g = val - mean, h = 1.96 * Math.sqrt(seb * seb + sd * sd / 50); return [r1(g), Math.abs(g) < h ? 'Close to' : g > 0 ? (g > sd ? 'Well above' : 'Above') : (-g > sd ? 'Well below' : 'Below')]; };
  if (rec.ss) want.push(['50 similar schools', r1(rec.ss[0]), ...ssr(rec.ss[0], rec.ss[1], v, seb)]);
  if (meta.ctx_on && rec.ce !== undefined && rec.ce !== null) { const g = v - rec.ce, t = band.base * Math.sqrt(band.median_cohort / n); want.push(['Contextual model', r1(rec.ce), r1(g), Math.abs(g) < t ? 'In line with expectation' : g > 0 ? 'Above expectation' : 'Below expectation']); }
  if (rec.s25 && rec.r25 !== undefined && rec.s25[2] >= 10) want.push(['Last year, 2024/25', r1(rec.s25[0]), ...ssr(rec.s25[0], rec.s25[1], rec.r25, se25(rec))]);
  if (want.length !== rec.R.length) fail(u, 'number of readings');
  want.forEach((w, i) => { const g = rec.R[i] || []; readingsChecked++; if (g[0] !== w[0] || !close(g[1], w[1]) || !close(g[2], w[2]) || g[5] !== w[3]) fail(u, 'reading ' + w[0] + ': ' + JSON.stringify(g) + ' vs ' + JSON.stringify(w)); });
}
// no record holds a figure for a year group under 10, and every expected value is a percentage
for (const [u, r] of Object.entries(recs)) { if (r.n !== undefined && r.n < 10) fail(u, 'year group under 10 shown'); if (r.ce !== undefined && (r.ce < 0 || r.ce > 100)) fail(u, 'expected outside 0-100%'); }
const names = JSON.parse(fs.readFileSync(D + 'names.json', 'utf8'));
const missingNames = Object.entries(recs).filter(([u, r]) => r.r !== undefined && !names[u]).length; if (missingNames) fail('names', missingNames + ' schools without a name');
console.log(JSON.stringify({records: Object.keys(recs).length, checked, suppressed: supp, progress, readingsChecked, failures: fails.n || 0}));
if (fails.length) { console.error(fails.join('\n')); console.error('KS2 TEST FAILED'); process.exit(1); }
console.log('ks2 test passed');
