// Reads every school's questions in "How well do you know your school?" as the page would put them together, and checks the words and the
// scoring: no gaps in a sentence, three to five questions each, every answer on its scale, and the plain guess scoring 50 or more.
//   node scripts/test_know.mjs        (after a build)
import fs from 'node:fs';
import vm from 'node:vm';
const dir = 'site/assets/home/know/', node = () => ({addEventListener() {}, append() {}, replaceChildren() {}, setAttribute() {}, style: {}, dataset: {}, classList: {remove() {}}, focus() {}});
const win = {EGplay() {}}, ctx = vm.createContext({window: win, document: {getElementById: node, createElement: node}, location: {search: '', hash: '', origin: ''}, history: {}, localStorage: {getItem: () => null, setItem() {}}, addEventListener() {}, scrollTo() {}, URLSearchParams, fetch: () => new Promise(() => {}), console});
vm.runInContext(fs.readFileSync('site/assets/know.js', 'utf8'), ctx);
const m = JSON.parse(fs.readFileSync(dir + 'm.json', 'utf8')), n = {}, fl = {}, bad = [], long = {};
let total = 0;
for (let i = 0; i < 128; i++) for (const [u, s] of Object.entries(JSON.parse(fs.readFileSync(`${dir}${i}.json`, 'utf8')))) {
  let Q; try { Q = win.EGknow(m, u, s); } catch (e) { bad.push([u, e.message]); continue; }
  total++; n[Q.length] = (n[Q.length] || 0) + 1;
  if (Q.length < 3 || Q.length > 5 || new Set(Q.map((q) => q.k)).size !== Q.length) bad.push([u, 'questions', Q.length]);
  for (const q of Q) {
    const asked = q.t === 'gap' || q.t === 'place' ? [q.v[q.m]] : q.v.slice(q.g).filter((v) => v != null), all = q.v.concat(q.ref ? q.ref[1] : []).filter((v) => v != null);
    for (const k of ['q', 'how', 'a', 'n', 's', 'l', 'c', 'hw', 'fn']) if (k !== 'fn' || q.t !== 'line') if (typeof q[k] !== 'string' || /undefined|NaN|null|  |\.\.|, ,/.test(q[k])) bad.push([u, q.k, k, q[k]]);
    if (!asked.length || !asked.every(Number.isFinite) || Math.max(...all) > q.top || Math.min(...all) < 0) bad.push([u, q.k, 'off the scale', q.v, q.top]);
    if (!(q.z > 0) || !(q.fl >= 50 && q.fl <= 100) || !(q.h > 0) || q.x.length !== q.v.length) bad.push([u, q.k, 'scoring', q.z, q.fl, q.h]);
    if (q.t === 'line' && (q.v[q.g - 1] == null || q.v[q.v.length - 1] == null || q.ref[1].length !== q.v.length)) bad.push([u, q.k, 'line', q.v, q.g]);
    if (q.t === 'place' && s[q.k === 'near' ? 'a' : 'b'].slice(0, 2).reduce((a, b) => a + b) > q.top) bad.push([u, 'place']);
    (fl[q.k] ||= []).push(q.fl); if (q.a.length > (long[q.k] || '').length) long[q.k] = q.a;
  }
}
console.log(`${total.toLocaleString('en-GB')} schools; questions each:`, n, '\nplain guess scores on average:', Object.fromEntries(Object.entries(fl).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b) / v.length)])));
if (process.argv.includes('-v')) console.log(long);
if (bad.length) { console.log(bad.length, 'problems', bad.slice(0, 12)); process.exit(1); }
console.log('all questions read cleanly');
