/* Progress 8 slots (/progress-8/): fills the eight slots of Attainment 8 for a made-up pupil, today's way and the way the DfE proposes for pupils who
   start key stage 4 from September 2028. Rules: DfE, Secondary accountability measures 2025 guidance, annexes A, B and F; DfE, Key stage 4 performance
   measures and targeted RISE extension: government consultation response, November 2026, chapter 1 and annex A. The top half is sums only and is tested
   by scripts/test_p8.mjs on the DfE's own two worked examples. Nothing chosen is sent: it stays in the page and after the # in its address. */
(function (root) {
  'use strict';
  /* id, name, category in the proposed model (h humanities and social sciences, c creative, l languages, t technical and vocational), flags: e counts in today's
     sciences, history or geography, or languages slots; s a science; a a technical award; d a double award */
  var S = [
    ['la', 'English language', 'E'], ['li', 'English literature', 'E'], ['ma', 'Maths', 'M'],
    ['cs', 'Combined science (two GCSEs)', '', 'esd'], ['bi', 'Biology', '', 'es'], ['ch', 'Chemistry', '', 'es'], ['ph', 'Physics', '', 'es'], ['co', 'Computer science', '', 'es'],
    ['hi', 'History', 'h', 'e'], ['ge', 'Geography', 'h', 'e'], ['rs', 'Religious studies', 'h'], ['so', 'Sociology', 'h'], ['py', 'Psychology', 'h'], ['ec', 'Economics', 'h'], ['ci', 'Citizenship studies', 'h'], ['cc', 'Classical civilisation', 'h'],
    ['ar', 'Art and design', 'c'], ['po', 'Photography', 'c'], ['dt', 'Design and technology', 'c'], ['dr', 'Drama', 'c'], ['da', 'Dance', 'c'], ['mu', 'Music', 'c'], ['fo', 'Food preparation and nutrition', 'c'], ['me', 'Media studies', 'c'], ['fi', 'Film studies', 'c'],
    ['fr', 'French', 'l', 'e'], ['de', 'German', 'l', 'e'], ['es', 'Spanish', 'l', 'e'], ['lt', 'Latin', 'l', 'e'], ['ur', 'Urdu', 'l', 'e'], ['po2', 'Polish', 'l', 'e'], ['ol', 'Another language', 'l', 'e'],
    ['bu', 'Business', 't'], ['pe', 'Physical education', 't'], ['st', 'Statistics', 't'], ['en', 'Engineering', 't'], ['as', 'Astronomy', 't'],
    ['ahs', 'Health and social care award', 't', 'a'], ['asp', 'Sport award', 't', 'a'], ['aen', 'Enterprise award', 't', 'a'], ['ait', 'Digital information technology award', 't', 'a'], ['aho', 'Hospitality and catering award', 't', 'a'], ['aco', 'Construction award', 't', 'a'], ['acd', 'Child development award', 't', 'a'],
    ['aim', 'Creative iMedia award', 'c', 'a'], ['apa', 'Performing arts award', 'c', 'a'], ['amu', 'Music practice award', 'c', 'a']
  ].map(function (q) { var f = q[3] || ''; return { id: q[0], n: q[1], c: q[2], e: f.indexOf('e') > -1, s: f.indexOf('s') > -1, a: f.indexOf('a') > -1, d: f.indexOf('d') > -1 }; });
  var BY = {}; S.forEach(function (s, i) { s.i = i; BY[s.id] = s; });
  /* technical awards: the four-grade level 2 scale and the three-grade level 1 scale, annex F tables 15 and 16 */
  var AW = [['L2 Distinction*', 8.5], ['L2 Distinction', 7], ['L2 Merit', 5.5], ['L2 Pass', 4], ['L1 Distinction', 3], ['L1 Merit', 2], ['L1 Pass', 1.25], ['No grade', 0]];
  var GR = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(function (g) { return [g ? String(g) : 'U', g]; }), DB = [];
  for (var g = 9; g > 0; g--) { DB.push([g + '-' + g, g]); if (g > 1) DB.push([g + '-' + (g - 1), g - .5]); } DB.push(['U', 0]);
  var scale = function (s) { return s.a ? AW : s.d ? DB : GR; };

  var byPts = function (a, b) { return b.p - a.p || a.s.i - b.s.i; };
  /* pupil: [[id, points], ...]. A unit is one slot's worth, so combined science is two. */
  function units(pupil) {
    var u = []; pupil.forEach(function (q) { var s = BY[q[0]]; u.push({ s: s, p: q[1], k: s.id }); if (s.d) u.push({ s: s, p: q[1], k: s.id + '2', half: 1 }); }); return u;
  }
  function core(u) {
    var en = u.filter(function (x) { return x.s.c === 'E'; }).sort(byPts), ma = u.filter(function (x) { return x.s.c === 'M'; });
    return { en: en[0] || null, enW: en.length > 1 ? 2 : 1, spare: en[1] || null, ma: ma[0] || null, rest: u.filter(function (x) { return x.s.c !== 'E' && x.s.c !== 'M'; }) };
  }
  function total(o) { o.used = [o.en, o.ma].concat(o.mid, o.open).filter(Boolean); o.t = (o.en ? o.en.p * o.enW : 0) + (o.ma ? o.ma.p * 2 : 0) + o.mid.concat(o.open).reduce(function (t, x) { return t + (x ? x.p : 0); }, 0); var k = {}; o.used.forEach(function (x) { k[x.k] = 1; }); o.has = k; o.empty = 8 - o.used.length; return o; }
  function today(pupil) {
    var u = units(pupil), o = core(u), b = o.rest.filter(function (x) { return x.s.e; }).sort(byPts); o.mid = b.slice(0, 3);
    o.open = o.rest.concat(o.spare || []).filter(function (x) { return o.mid.indexOf(x) < 0; }).sort(byPts).slice(0, 3); return total(o);          /* three slots, so never more than three awards */
  }
  /* need: categories that must be present among the four breadth slots, two in the DfE's preferred rule and three in its alternative. Where fewer are taken, the slots
     kept for the missing categories stay empty: 4 - need may hold any subject, and each category present opens one more, up to need. */
  function proposed(pupil, need) {
    var u = units(pupil), o = core(u), sc = o.rest.filter(function (x) { return x.s.s; }).sort(byPts), was = today(pupil).has;
    o.mid = sc.slice(0, 2); var pool = o.rest.filter(function (x) { return !x.s.s; }).concat(sc.slice(2, 3), o.spare || []).sort(byPts), best = [-1], pick = [];
    (function go(i, set, p, aw, cats) {
      var nc = Object.keys(cats).length; if (set.length <= 4 - need + Math.min(need, nc)) { var same = set.filter(function (x) { return was[x.k]; }).length, v = [p, set.length, same]; if (v[0] > best[0] || (v[0] === best[0] && (v[1] > best[1] || (v[1] === best[1] && v[2] > best[2])))) { best = v; pick = set; } }
      if (set.length === 4) return;
      for (var j = i; j < pool.length; j++) { var x = pool[j]; if (x.s.a && aw === 3) continue; var c = cats; if (x.s.c && x.s.c !== 'E') { c = Object.assign({}, cats); c[x.s.c] = 1; } go(j + 1, set.concat(x), p + x.p, aw + (x.s.a ? 1 : 0), c); }
    })(0, [], 0, 0, {});
    o.open = pick; o.need = need; return total(o);
  }
  var P8 = { S: S, BY: BY, scale: scale, today: today, proposed: proposed };
  if (typeof module !== 'undefined' && module.exports) { module.exports = P8; return; }

  // ---------- the page ----------
  var $ = function (s) { return document.querySelector(s); }, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var CAT = { h: 'Humanities and social sciences', c: 'Creative', l: 'Languages', t: 'Technical and vocational' };
  var EX = [['Creative', 'la-3,li-3,ma-4,cs-8,hi-4,ar-2,dr-2,mu-2,pe-3'], ['Sciences and a language', 'la-2,li-2,ma-2,bi-2,ch-2,ph-2,hi-2,fr-2,rs-3'], ['Technical', 'la-5,li-5,ma-5,cs-10,ge-5,bu-4,asp-2,ahs-1'], ['All from one category', 'la-4,li-4,ma-4,cs-8,ar-2,po-2,dr-2,me-3']];
  var pupil = [], need = 2;          /* pupil: [[id, place in its scale], ...] */
  var read = function (s) { var seen = {}; return s.split(',').map(function (q) { q = q.split('-'); return [q[0], +q[1]]; }).filter(function (q) { var s = BY[q[0]]; if (!s || seen[q[0]] || !scale(s)[q[1]]) return false; seen[q[0]] = 1; return true; }).slice(0, 14); };
  var write = function () { return pupil.map(function (q) { return q.join('-'); }).join(','); };
  var fmt = function (v) { return v.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 2 }); }, pts = function (v) { return v.toLocaleString('en-GB', { maximumFractionDigits: 2 }); };
  var and = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }, NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
  var low = function (n) { return /^(English|French|German|Spanish|Latin|Urdu|Polish)/.test(n) ? n : n[0].toLowerCase() + n.slice(1); };
  var name = function (x) { return x.s.d ? (x.half ? 'the second combined science grade' : 'combined science') : low(x.s.n); };
  function load() { var h = new URLSearchParams(location.hash.slice(1)); pupil = read(h.get('p') || ''); if (!pupil.length) pupil = read(EX[0][1]); need = h.get('n') === '3' ? 3 : 2; }
  function save() { history.replaceState(null, '', '#p=' + write() + (need === 3 ? '&n=3' : '')); }
  /* combined science and the separate sciences are two routes to the same content, so choosing one takes the other away */
  function add(id) { var tri = ['bi', 'ch', 'ph']; if (id === 'cs') pupil = pupil.filter(function (q) { return tri.indexOf(q[0]) < 0; }); if (tri.indexOf(id) > -1) pupil = pupil.filter(function (q) { return q[0] !== 'cs'; }); var s = BY[id]; pupil.push([id, s.a ? 2 : s.d ? 8 : 4]); pupil.sort(function (a, b) { return BY[a[0]].i - BY[b[0]].i; }); }
  function controls() {
    $('#p8-ex').innerHTML = EX.map(function (e, i) { return '<button type="button" data-ex="' + i + '" aria-pressed="' + (write() === e[1]) + '">' + e[0] + '</button>'; }).join('');
    $('#p8-list').innerHTML = pupil.map(function (q) { var s = BY[q[0]]; return '<li><label for="g-' + s.id + '">' + esc(s.n) + '</label><select id="g-' + s.id + '" data-g="' + s.id + '" aria-label="Grade in ' + esc(s.n) + '">' + scale(s).map(function (g, i) { return '<option value="' + i + '"' + (i === q[1] ? ' selected' : '') + '>' + g[0] + '</option>'; }).join('') + '</select><button type="button" data-rm="' + s.id + '" aria-label="Take out ' + esc(s.n) + '">×</button></li>'; }).join('');
    var on = {}; pupil.forEach(function (q) { on[q[0]] = 1; }); var full = pupil.length >= 14;
    var G = [['English, maths and science', function (s) { return s.c === 'E' || s.c === 'M' || s.s; }], [CAT.h, 'h'], [CAT.c, 'c'], [CAT.l, 'l'], [CAT.t, 't']];
    $('#p8-add').innerHTML = '<option value="">' + (full ? 'Fourteen is the most here' : 'Choose a subject') + '</option>' + (full ? '' : G.map(function (g) { return '<optgroup label="' + g[0] + '">' + S.filter(function (s) { return !on[s.id] && (typeof g[1] === 'string' ? s.c === g[1] : g[1](s)); }).map(function (s) { return '<option value="' + s.id + '">' + esc(s.n) + '</option>'; }).join('') + '</optgroup>'; }).join(''));
    document.querySelectorAll('[data-need]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.need === need)); });
  }
  function board(o, u, side, other) {
    var mk = function (x, w, cat) { if (!x) return '<li class="no">Empty</li>'; var sc = scale(x.s).filter(function (g) { return g[1] === x.p; })[0][0]; return '<li data-k="' + x.k + '"' + (other.has[x.k] ? '' : ' class="only"') + '><b>' + esc(x.s.d ? 'Combined science' : x.s.n) + '</b><span>' + sc + (w > 1 ? ', counts twice' : '') + '<i>' + pts(x.p * w) + '</i></span>' + (cat && x.s.c && CAT[x.s.c] ? '<small>' + CAT[x.s.c] + '</small>' : '') + '</li>'; };
    var fill = function (a, n) { a = a.slice(); while (a.length < n) a.push(null); return a; }, pr = side === 'pr';
    var out = u.filter(function (x) { return !o.has[x.k]; }), g = [['English', [mk(o.en, o.enW)]], ['Maths', [mk(o.ma, 2)]], [pr ? 'Science' : 'Sciences, history, geography, languages', fill(o.mid, pr ? 2 : 3).map(function (x) { return mk(x, 1); })], [pr ? 'Breadth' : 'Open', fill(o.open, pr ? 4 : 3).map(function (x) { return mk(x, 1, pr); })]];
    return '<div class="p8-b" data-side="' + side + '"><h3>' + (pr ? 'Proposed' : 'Today') + '</h3>' + g.map(function (q) { return '<h4>' + q[0] + '</h4><ul>' + q[1].join('') + '</ul>'; }).join('') + '<h4>Not counted</h4><ul class="out">' + (out.length ? out.map(function (x) { return '<li data-k="' + x.k + '">' + esc(x.s.d ? 'Combined science' + (x.half ? ', second grade' : '') : x.s.n) + '</li>'; }).join('') : '<li>Nothing left out</li>') + '</ul></div>';
  }
  function lines() {
    var m = $('#p8-map'), old = m.querySelector('svg'); if (old) old.remove(); var r = m.getBoundingClientRect(), s = '';
    m.querySelectorAll('[data-side="now"] li[data-k]').forEach(function (a) { var b = m.querySelector('[data-side="pr"] li[data-k="' + a.dataset.k + '"]'); if (!b) return; var p = a.getBoundingClientRect(), q = b.getBoundingClientRect(), x0 = p.right - r.left, x1 = q.left - r.left, y0 = p.top + p.height / 2 - r.top, y1 = q.top + q.height / 2 - r.top, c = (x1 - x0) / 2, oa = !!a.closest('.out'), ob = !!b.closest('.out'); if (oa && ob) return; s += '<path d="M' + x0 + ' ' + y0 + 'C' + (x0 + c) + ' ' + y0 + ' ' + (x1 - c) + ' ' + y1 + ' ' + x1 + ' ' + y1 + '"' + (oa !== ob ? ' class="turn"' : '') + '/>'; });
    m.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" width="' + r.width + '" height="' + r.height + '">' + s + '</svg>');
  }
  function draw(full) {
    if (full !== false) controls(); var p = pupil.map(function (q) { return [q[0], scale(BY[q[0]])[q[1]][1]]; }), u = units(p), a = today(p), two = proposed(p, 2), three = proposed(p, 3), b = need === 3 ? three : two, d = b.t - a.t;
    var add = b.used.filter(function (x) { return !a.has[x.k]; }).map(name), drop = a.used.filter(function (x) { return !b.has[x.k]; }).map(name), w = [], up = function (t) { return t[0].toUpperCase() + t.slice(1); };
    $('#p8-say').textContent = d ? 'This pupil’s Attainment 8 would be ' + pts(Math.abs(d)) + (d > 0 ? ' higher' : ' lower') : 'This pupil’s Attainment 8 would be the same';
    if (add.length) w.push(up(and(add)) + ' would count, and ' + (add.length > 1 ? 'do' : 'does') + ' not today.'); if (drop.length) w.push(up(and(drop)) + (add.length || drop.length ? ' would no longer count.' : ''));
    if (!add.length && !drop.length) w.push('The same subjects count both ways.');
    var gap = 4 - b.open.length, cats = {}; u.forEach(function (x) { if (CAT[x.s.c]) cats[x.s.c] = 1; }); var nc = Object.keys(cats).length;
    if (gap) w.push((gap > 1 ? up(NUM[gap]) + ' breadth slots stay' : 'One breadth slot stays') + ' empty: ' + (nc < need && 4 - need + nc < 4 && b.open.length >= 4 - need + nc ? 'this pupil’s subjects come from ' + (nc ? 'only ' + NUM[nc] : 'none') + ' of the four categories, and the rule asks for ' + NUM[need] + '.' : 'there are not enough subjects that can fill ' + (gap > 1 ? 'them.' : 'it.')));
    if (b.mid.length < 2) w.push((b.mid.length ? 'One science slot stays' : 'Both science slots stay') + ' empty.');
    $('#p8-why').textContent = w.join(' ');
    $('#p8-nums').innerHTML = [['Today', a.t, ''], ['Proposed, two categories', two.t, need === 2], ['Alternative, three categories', three.t, need === 3]].map(function (q) { return '<div' + (q[2] ? ' class="on"' : '') + '><b>' + fmt(q[1]) + '</b><span>' + q[0] + '</span></div>'; }).join('');
    $('#p8-map').innerHTML = board(a, u, 'now', b) + board(b, u, 'pr', a); lines();
  }
  document.addEventListener('DOMContentLoaded', function () {
    load(); draw(); var c = $('#p8-con'); if (new Date().toISOString().slice(0, 10) >= c.dataset.shut) c.innerHTML = 'The national curriculum consultation asked about the breadth rule in questions 19 and 20, and closed on 7 February 2027. <a href="/writing/progress-8/">Read the article on Progress 8 and context</a>.';
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.p8 button'); if (!b) return; var v = b.dataset;
      if (v.ex) pupil = read(EX[+v.ex][1]); else if (v.rm) pupil = pupil.filter(function (q) { return q[0] !== v.rm; }); else if (v.need) need = +v.need; else return;
      save(); draw(); var f = v.ex ? '[data-ex="' + v.ex + '"]' : v.rm ? '#p8-add' : '[data-need="' + v.need + '"]'; $(f).focus({ preventScroll: true });
    });
    document.addEventListener('change', function (e) { var t = e.target; if (t.id === 'p8-add' && t.value) { var id = t.value; add(id); save(); draw(); $('#g-' + id).focus({ preventScroll: true }); } else if (t.dataset.g) { pupil.forEach(function (q) { if (q[0] === t.dataset.g) q[1] = +t.value; }); save(); draw(false); document.querySelectorAll('[data-ex]').forEach(function (b) { b.setAttribute('aria-pressed', String(write() === EX[+b.dataset.ex][1])); }); } });
    addEventListener('hashchange', function () { load(); draw(); }); addEventListener('resize', lines); if (document.fonts) document.fonts.ready.then(lines);
  });
})(typeof window === 'undefined' ? this : window);
