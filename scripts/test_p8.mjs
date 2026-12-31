// node scripts/test_p8.mjs: the Progress 8 sums (site/assets/p8.js) against the DfE's two worked examples, hand-worked cases for the proposed rules, and a second, slower method
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../site/assets/p8.js'); let ok = 0, bad = 0;
const t = (a, b, w) => { if (Math.abs(a - b) < 1e-9) ok++; else { bad++; console.log('FAIL', w, a, 'not', b); } };
// DfE guidance, annex B: pupil A 66 (its AS French at C is worth 7), pupil B 40.5
t(P.today([['ma', 7], ['la', 8], ['li', 6], ['bi', 7], ['ar', 4], ['ph', 6], ['fr', 7], ['es', 6], ['rs', 3]]).t, 66, 'pupil A');
const B = [['ma', 3], ['la', 4], ['cs', 5], ['co', 4], ['aho', 7], ['asp', 5.5], ['aen', 4], ['ahs', 1.25]]; t(P.today(B).t, 40.5, 'pupil B');
// proposed, by hand
const C = [['ma', 5], ['la', 5], ['li', 5], ['cs', 5]];          // core: 10 + 10 + 10 = 30, literature 5 in a breadth slot
t(P.proposed(C, 2).t, 35, 'core only'); t(P.proposed(C, 2).empty, 3, 'core only, empty');
t(P.proposed([...C, ['ar', 6], ['dr', 6], ['mu', 6], ['po', 6]], 2).t, 48, 'one category fills three of four'); t(P.proposed([...C, ['ar', 6], ['dr', 6], ['mu', 6], ['po', 6]], 3).t, 42, 'and two of four under the alternative');
t(P.proposed([...C, ['ar', 6], ['dr', 6], ['mu', 6], ['hi', 1]], 2).t, 49, 'a second category opens the fourth'); t(P.proposed([...C, ['ahs', 7], ['asp', 7], ['aen', 7], ['ait', 7], ['hi', 2]], 2).t, 53, 'three awards at most');
t(P.proposed([['ma', 5], ['la', 5], ['li', 5], ['bi', 8], ['ch', 7], ['ph', 6], ['co', 5], ['hi', 4], ['fr', 4]], 2).t, 20 + 15 + 6 + 5 + 8, 'one spare science at most'); t(P.proposed([['ma', 5], ['la', 5], ['cs', 5], ['co', 9]], 2).t, 10 + 5 + 14 + 5, 'computer science above combined');
// a second method: every way of giving the four slots to subjects, slot by slot, against the search in p8.js
const R = (() => { let s = 7; return n => (s = (s * 48271) % 2147483647) % n; })();
for (let i = 0; i < 4000; i++) {
  const sci = R(2) ? ['cs'] : ['bi', 'ch', 'ph'], ids = P.S.filter(s => !'cs bi ch ph la li ma'.split(' ').includes(s.id)).map(s => s.id), p = [['ma', R(10)], ['la', R(10)]]; if (R(5)) p.push(['li', R(10)]);
  sci.forEach(q => p.push([q, R(10)])); const n = R(7); for (let j = 0; j < n; j++) { const q = ids[R(ids.length)]; if (!p.some(z => z[0] === q)) { const g = P.scale(P.BY[q]); p.push([q, g[R(g.length)][1]]); } }
  for (const need of [2, 3]) {
    const v = Object.fromEntries(p), sc = p.filter(q => P.BY[q[0]].s).flatMap(q => P.BY[q[0]].d ? [q, q] : [q]).map(q => q[1]).sort((a, b) => b - a), en = [v.la, v.li].filter(q => q != null).sort((a, b) => b - a);
    const base = v.ma * 2 + en[0] * (en.length > 1 ? 2 : 1) + (sc[0] || 0) + (sc[1] || 0), pool = p.filter(q => 'hclt'.includes(P.BY[q[0]].c || '-')).map(q => [q[1], P.BY[q[0]].c, P.BY[q[0]].a]); if (sc.length > 2) pool.push([sc[2], '', 0]); if (en.length > 1) pool.push([en[1], '', 0]);
    let best = 0; const go = (slot, left, sum, cats, aw) => { best = Math.max(best, sum); if (slot === 4) return; if (slot < need) go(slot + 1, left, sum, cats, aw); left.forEach((q, k) => { if (q[2] && aw === 3) return; if (slot < need && (!q[1] || cats.includes(q[1]))) return; go(slot + 1, left.filter((_, m) => m !== k), sum + q[0], slot < need ? cats + q[1] : cats, aw + (q[2] ? 1 : 0)); }); };
    go(0, pool, 0, '', 0); t(P.proposed(p, need).t, base + best, JSON.stringify([need, p]));
  }
}
console.log(`${ok} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
