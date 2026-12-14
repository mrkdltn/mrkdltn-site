/* How well do you know your school?, a round of Educated Guess about one school, on /guess/school/ only.
   The figures come from scripts/home/know.py: one small file that holds the school with about 160 others, and one for England. The
   questions are put together here and scored by the rule in scripts/home/draw.py; the charts are draw.js's own (EGplay).
   The school is named in the address after a #, which a browser never sends, so this site is not told which school was chosen.
   Scores, first goes and the school stay in this browser (home-know). Nothing is sent, the round does not touch the daily streak,
   and what is shared names no school unless the player ticks the box. Figures are stated and never judged. */
(function () {
  'use strict';
  var sec = document.getElementById('draw'), ask = document.getElementById('kn'), box = document.getElementById('kn-b'); if (!sec || !ask || !window.EGplay) return;
  var KEEP = 'home-know', SHARDS = 128, KIND = { P: 'primary', S: 'secondary', X: 'special' }, args = new URLSearchParams(location.search), beat = /^\d{1,3}$/.test(args.get('beat') || '') ? Math.min(100, +args.get('beat')) : null, M = null, U = '', named = false;
  var TOPS = [2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 60, 80, 100], HITS = [0.1, 0.2, 0.5, 1, 2, 3, 5];
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function button(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function link(c, x, u) { var a = el('a', c, x); a.href = u; return a; }
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function r1(v) { return (Math.round(v * 10 + 1e-9) / 10).toFixed(1); }
  function pc(v) { return r1(v) + '%'; }
  function listed(a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; }
  function mean(a) { return a.reduce(function (t, v) { return t + v; }, 0) / a.length; }
  function read() { try { var m = JSON.parse(localStorage.getItem(KEEP)); return m && M && m.v === M.v && m.s ? m : { v: M && M.v, s: {} }; } catch (e) { return { v: M && M.v, s: {} }; } }
  function keep(m) { try { var k = Object.keys(m.s).sort(function (a, b) { return m.s[b].t - m.s[a].t; }); k.slice(12).forEach(function (u) { delete m.s[u]; }); localStorage.setItem(KEEP, JSON.stringify(m)); } catch (e) { /* it still plays, without a memory */ } }

  // ---------- the questions ----------
  function mix(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  // the end of the scale: a round number above every figure, by a margin that differs, so that it gives nothing away
  function top(k, vals, most) { var n = Math.max.apply(null, vals.filter(function (v) { return v != null; })) * [1.35, 1.7, 2.1][mix(U + k) % 3]; return Math.min(most, TOPS.filter(function (t) { return t >= n; })[0] || most); }
  // how close earns what: guessing the plain thing (a flat line, England's figures, half) scores 50, or more where it is nearly right.
  // With bars, being 25 points out on average scores 0 (more where England is further off): at 15, a fair guess too often scored nothing
  function score(q, miss, least) { q.z = Math.max(2 * miss, least); q.fl = Math.round(100 * (1 - miss / q.z)); return q; }
  function near(q, h) { q.h = HITS.filter(function (x) { return x <= Math.max(0.1, h); }).pop(); q.hw = q.h === 0.5 && q.u === '%' ? 'half a percentage point' : q.h + ' ' + (q.h === 1 ? q.w.replace(/points$/, 'point') : q.w); return q; }
  function pupils(s) {
    var at = [0, 1, 2].filter(function (j) { return s.c[j] != null; }), v = at.map(function (j) { return s.c[j]; }), E = at.map(function (j) { return M.E[s.p].c[j]; });
    return near(score({ k: 'pupils', t: 'bars', g: 0, base: 50, top: 100, u: '%', w: 'percentage points', d: 1, e: '', q: 'Who are this school’s pupils?',
      how: 'Set the share of pupils ' + listed(at.map(function (j) { return ['eligible for free school meals', 'with a first language other than English (EAL)', 'receiving SEN support'][j]; })) + ', as counted in January 2026.',
      x: at.map(function (j) { return ['Free meals', 'EAL', 'SEN support'][j]; }), v: v, ref: ['England', E], fn: 'Giving England’s figures',
      a: listed(at.map(function (j, k) { return pc(s.c[j]) + (k ? '' : ' of pupils') + [' were eligible for free school meals', ' had a first language other than English', ' received SEN support'][j]; })) + '.',
      n: 'England here means all ' + KIND[s.p] + ' schools in the same census, taken together.' + (at.length < 3 ? ' A group is left out where it, or the rest of the school, is under ten pupils, or no figure was published.' : ''), s: M.s.c, l: '/attendance/school/' + U + '/', c: 'See its attendance page' },
      mean(v.map(function (x, j) { return Math.abs(x - E[j]); })), 25), 3);
  }
  function years(s) {
    var h = s.h, f = h.findIndex(function (v) { return v != null; }), l = h.length - 1; while (h[l] == null) l--;
    var after = function (j) { return h.slice(j + 1, l + 1).filter(function (v) { return v != null; }).length; }, g = M.fy.indexOf('2018/19');
    if (h[g] == null || after(g) < 3) { g = f; while (after(g) > 6) { do g++; while (h[g] == null); } }
    var x = M.fy.slice(f, l + 1), v = h.slice(f, l + 1), E = M.E[s.p].h.slice(f, l + 1); g -= f;
    var pts = x.map(function (n, j) { return [n, v[j]]; }).slice(g).filter(function (p) { return p[1] != null; }), a = pts[0], z = pts[pts.length - 1], hi = pts.reduce(function (m, p) { return p[1] > m[1] ? p : m; }), lo = pts.reduce(function (m, p) { return p[1] < m[1] ? p : m; });
    var when = function (p) { return listed(pts.filter(function (o) { return r1(o[1]) === r1(p[1]); }).map(function (o) { return o[0]; })); }, out = function (p) { return r1(p[1]) !== r1(a[1]) && r1(p[1]) !== r1(z[1]); };
    var via = function (p, w) { return 'It went from ' + pc(a[1]) + ' in ' + a[0] + ' to a ' + w + ' of ' + pc(p[1]) + ' in ' + when(p) + ', and was ' + pc(z[1]) + ' in ' + z[0] + '.'; };
    var q = { k: 'years', t: 'line', g: g + 1, x: x, v: v, ref: ['England', E], top: top('years', v.concat(E), 100), u: '%', w: 'percentage points', d: 1, e: '', q: 'What has happened to this school’s absence since ' + a[0] + '?',
      how: 'In ' + a[0] + ', ' + pc(a[1]) + ' of sessions (half-days) were missed. Draw the rest, to ' + z[0] + '.',
      a: out(hi) ? via(hi, 'high') : out(lo) ? via(lo, 'low') : r1(a[1]) === r1(z[1]) ? 'It was ' + pc(a[1]) + ' in both ' + a[0] + ' and ' + z[0] + '.' : 'It ' + (z[1] > a[1] ? 'rose' : 'fell') + ' from ' + pc(a[1]) + ' in ' + a[0] + ' to ' + pc(z[1]) + ' in ' + z[0] + '.',
      n: 'England here means every state-funded ' + KIND[s.p] + ' school.' + (x.indexOf('2019/20') >= 0 ? ' No figures were published for 2019/20, so your line is not measured there.' : '') + (x.indexOf('2020/21') >= 0 ? ' 2020/21 was a year of partial school closures.' : ''),
      s: M.s.h, l: '/attendance/school/' + U + '/?tab=time', c: 'See its absence over time' };
    return near(score(q, mean(pts.slice(1).map(function (p) { return Math.abs(p[1] - a[1]); })), 0.15 * q.top), 0.035 * q.top);
  }
  // how many similar schools were on one side of this one
  function place(k, b, words) {
    var n = b[2], v = b[0], same = n - v - b[1], q = Object.assign({ k: k, t: 'place', m: 0, g: 0, v: [v], x: ['Similar schools'], top: n, base: 0, u: '', w: 'schools', d: 0, e: '', fn: 'Guessing half of them' }, words);
    q.a = b[1] === n ? 'None of the ' + n + ' had ' + words.one + '. All of them had ' + words.two + '.' : (v === n ? 'All ' + n : v ? v + ' of the ' + n : 'None of the ' + n) + ' had ' + words.one + (v === n ? '.' : (same ? ', ' : ' and ') + (b[1] || 'none') + ' had ' + words.two + (same ? ' and ' + same + ' had the same.' : '.'));
    q.z = Math.max(2 * Math.abs(v - n / 2), n / 2); q.fl = Math.round(100 * (1 - Math.abs(v - n / 2) / q.z)); q.h = n >= 40 ? 2 : 1; q.hw = q.h === 2 ? '2 schools' : '1 school'; return q;
  }
  function row(k, rows, v, o) {          // this school's figure is the one missing
    rows = rows.filter(function (r) { return r[1] != null; });
    var rest = rows.map(function (r) { return r[1]; }), all = rest.concat(v), q = Object.assign({ k: k, t: 'gap', g: 1, m: rows.length, x: rows.map(function (r) { return r[0]; }).concat('This school'), v: all, base: mean(rest), d: 1, e: '', fn: 'Guessing the average of the others' }, o);
    q.top = top(k, all, o.most); score(q, Math.abs(v - q.base), Math.max(Math.max.apply(null, all) - Math.min.apply(null, all), 0.15 * q.top)); return near(q, 0.15 * q.z);
  }
  function questions(s) {
    var Q = [], la = M.la[s.l], two = M.two, kind = KIND[s.p];
    if (s.c) Q.push(pupils(s));
    if (s.h) Q.push(years(s));
    if (s.a) Q.push(place('near', s.a, { q: 'How many similar schools had higher absence than this one?', how: 'Here are the ' + s.a[2] + ' schools most like it. Light up as many as you think missed a larger share of sessions over the ' + two + '.', one: 'higher absence', two: 'lower',
      n: 'Similar schools are those whose pupils are most alike on paper, such as in free school meals, special educational needs and language.', s: M.s.a, l: '/attendance/school/' + U + '/?tab=similar', c: 'See who they are' }));
    if (s.r) Q.push(row('gcse', [['England', s.r[2]], ['Local authority', s.r[3]], ['Similar schools', s.r[1]]], s.r[0], { most: 90, u: '', w: 'points', q: 'What was this school’s Attainment 8 in 2025/26?', how: 'Attainment 8 adds up each pupil’s GCSE grades across eight subjects. Drag along the empty row.',
      a: 'It was ' + r1(s.r[0]) + '. Its similar schools averaged ' + r1(s.r[1]) + ', and England’s figure was ' + r1(s.r[2]) + '.', n: '2025/26 results are provisional.' + (s.r[3] != null && la ? ' The local authority is ' + la[0] + '.' : ''), s: M.s.r, l: '/explorer/school/' + U + '/', c: 'See its results' }));
    if (s.k) {
      var v = s.k, E = M.k;
      Q.push(near(score({ k: 'ks2', t: 'bars', g: 0, base: 50, top: 100, x: ['Reading', 'Writing', 'Maths'], v: v, ref: ['England', E], u: '%', w: 'percentage points', d: 0, e: '', fn: 'Giving England’s figures', q: 'How many pupils met the expected standard at the end of Year 6?',
        how: 'Set the share of pupils who met it in each subject in ' + M.ky + '.', a: v[0] + '% met the expected standard in reading, ' + v[1] + '% in writing and ' + v[2] + '% in maths.', n: 'One year group’s results, which can move a good deal from year to year in a small school.', s: M.s.k, l: '/explorer/school/' + U + '/', c: 'See its results' },
        mean(v.map(function (x, j) { return Math.abs(x - E[j]); })), 25), 3));
    }
    if (s.b) {
      var what = s.r ? 'a lower Attainment 8' : 'a lower share at the expected standard';
      Q.push(place('beside', s.b, { q: 'How many similar schools had lower results than this one?', how: 'Light up as many of these ' + s.b[2] + ' as you think had ' + what + (s.r ? '' : ' in reading, writing and maths together') + ' in 2025/26.', one: what, two: 'a higher one',
        n: 'These are its similar schools on the Ofsted Explorer' + (s.r ? ', where results for 2025/26 are provisional.' : ', matched on earlier results as well as on pupils, so they are not the same list as for absence.'), s: s.r ? M.s.r : M.s.k, l: '/explorer/school/' + U + '/', c: 'See who they are' }));
    }
    if (Q.length < 5 && s.q) Q.splice(Math.min(2, Q.length), 0, row('often', [['England', M.E[s.p].q], ['Local authority', la && la[1][s.p]], ['Similar schools', s.q[1]]], s.q[0], { most: 100, u: '%', w: 'percentage points', q: 'What share of this school’s pupils were persistently absent?', how: 'That means missing a tenth or more of their sessions over the ' + two + '. Drag along the empty row.',
      a: 'It was ' + pc(s.q[0]) + ', against ' + pc(M.E[s.p].q) + ' in England’s ' + kind + ' schools.', n: la && la[1][s.p] != null ? 'The local authority is ' + la[0] + ', and its figure is for ' + kind + ' schools.' : 'England here means every state-funded ' + kind + ' school.', s: M.s.a, l: '/attendance/school/' + U + '/', c: 'See its attendance page' }));
    return Q;
  }
  window.EGknow = function (m, u, s) { var a = M, b = U; M = m; U = String(u); try { return questions(s); } finally { M = a; U = b; } };          // for scripts/test_know.mjs, which reads every school's questions

  // ---------- one school ----------
  function word(s) { return s >= 90 ? 'Spot on.' : s >= 75 ? 'Very close.' : s >= 60 ? 'Good eye.' : s >= 40 ? 'Not far off.' : s >= 20 ? 'Further away.' : 'A surprise, that one.'; }
  function verdict(s) { return s >= 85 ? 'You know this school inside out.' : s >= 70 ? 'You know this school well.' : s >= 50 ? 'You know a fair bit about it.' : 'More surprises than you expected?'; }
  function play(u) {
    return Promise.all([M || get('/assets/home/know/m.json'), get('/assets/home/know/' + (+u % SHARDS) + '.json')]).then(function (r) {
      M = r[0]; var s = r[1][u]; if (!s) return choose('Too little has been published about that school for a round. Try another.');
      U = String(u); named = false; var Q = questions(s), mine = read(), got = mine.s[u] = mine.s[u] || { a: {} }, head = document.getElementById('dr-h'), k = sec.querySelector('.fd-k b'), sub = document.getElementById('kn-s');
      got.t = Date.now(); got.n = s.n; Object.keys(got.a).forEach(function (x) { if (!Q.some(function (q) { return q.k === x; })) delete got.a[x]; }); keep(mine);
      ask.hidden = true; sec.hidden = false; head.textContent = s.n; var t = town(s.t), l = M.la[s.l]; sub.textContent = [{ P: 'Primary', S: 'Secondary', X: 'Special' }[s.p], t, l && l[0] !== t ? l[0] : ''].filter(Boolean).join(' · ');
      var old = sec.querySelector('.dr-b'); if (old) old.remove();
      if (beat != null) { var d = el('p', 'dr-b'); d.append(el('b', '', 'Someone scored ' + beat + ' out of 100 on the school they know.'), ' Can you do better on yours?'); sub.parentNode.after(d); }
      window.EGplay(Q, { mine: got.a, word: word, head: function () { k.textContent = Q.length + ' questions'; },
        store: function (key, sc, p) { mine = read(); var m = mine.s[u] = mine.s[u] || { a: {}, n: s.n }; m.t = Date.now(); m.a[key] = { s: sc, p: p }; keep(mine); },
        result: function (res, x) { result(res, x, s, Q); } });
      head.focus({ preventScroll: true }); scrollTo(0, 0);
    }, function () { choose('That did not load. Check the connection and try again.'); });
  }
  function result(res, x, s, Q) {
    var sc = Math.round(mean(x.scores)), n = el('div'), hd = el('p', 'dr-v', sc + ' out of 100'), g = el('div', 'dr-sq'), a = el('p', 'dr-a'), more = el('div', 'kn-m'), c = el('label', 'kn-c'), tick = el('input');
    hd.tabIndex = -1; n.append(hd, el('p', 'dr-st', verdict(sc)));
    if (beat != null) n.append(el('p', 'dr-st', sc > beat ? 'You beat the ' + beat + ' you were sent.' : sc === beat ? 'Level with the ' + beat + ' you were sent.' : 'The ' + beat + ' you were sent still stands.'));
    var url = function () { return location.origin + '/guess/school/?beat=' + sc + (named ? '#' + U : ''); };
    var sh = button('btn', 'Share my score', function () { x.share(sh, { text: (named ? 'How well do I know ' + s.n + '? ' : 'How well do I know my school? ') + sc + ' out of 100.\n' + Q.map(function (q, j) { return x.squares[j] + ' ' + x.scores[j]; }).join('\n') + '\nHow well do you know yours?', url: url() }); });
    var li = link('btn quiet', 'Post on LinkedIn', '#'), aim = function () { li.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url()); }; aim(); li.target = '_blank'; li.rel = 'noopener';
    tick.type = 'checkbox'; tick.checked = named; tick.addEventListener('change', function () { named = tick.checked; aim(); }); c.append(tick, el('span', '', 'Name the school, so that people who follow the link play the same one')); a.append(sh, li); n.append(a, c);
    Q.forEach(function (q, j) { var l = el('p'); x.tones[j].forEach(function (y) { l.append(el('i', y)); }); l.append(el('span', 'vh', 'Question ' + (j + 1) + ': '), el('b', '', x.scores[j])); g.append(l); });
    more.append(link('', 'See this school’s 2026, with the working shown', '/working/' + U + '/'), link('', 'Play today’s three', '/guess/'), button('fd-l', 'Try another school', leave));
    res.replaceChildren(x.ring(sc), n, g, more); res.className = 'dr-e on kn-r';
  }

  // ---------- choosing a school ----------
  var list = null; function norm(s) { return ' ' + String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function town(t) { t = t || ''; return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[ -])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }) : t; }          // some are recorded in capitals
  function load() {
    return list || (list = Promise.all([get('/attendance/data/schools.json'), get('/assets/home/oe.json')]).then(function (r) {
      var d = r[0].data, P = { P: 'Primary', S: 'Secondary', X: 'Special' }, row = function (u, n, t, pc, sub) { return { u: u, n: n, s: sub.filter(Boolean).join(', '), nk: norm(n), key: norm(n + ' ' + t) + ' ' + ((pc || '') + ' ' + (pc || '').replace(' ', '')).toLowerCase() }; };
      return d.urn.map(function (u, i) { return row(u, d.name[i], d.town[i], d.pc[i], [P[d.ph[i]], town(d.town[i]), d.pc[i]]); }).concat(r[1].only.map(function (o) { return row(o[0], o[1], o[2], o[3], [o[2], o[3]]); }));
    }).catch(function (e) { list = null; throw e; }));
  }
  function find(L, q) {
    var t = norm(q).split(' ').filter(Boolean), p = ' ' + t.join(' '); if (!t.length) return [];
    return L.filter(function (r) { return t.every(function (w) { return r.key.indexOf(' ' + w) >= 0; }); }).map(function (r) { return [r.nk.indexOf(p) === 0 ? 2 : t.every(function (w) { return r.nk.indexOf(' ' + w) >= 0; }) ? 1 : 0, r]; }).sort(function (a, b) { return b[0] - a[0] || a[1].n.localeCompare(b[1].n) || a[1].s.localeCompare(b[1].s); }).map(function (x) { return x[1]; });
  }
  function pick(u) { history.pushState(null, '', '/guess/school/' + location.search + '#' + u); play(String(u)); }
  function leave() { history.pushState(null, '', '/guess/school/' + location.search); choose(); }
  var again = false;
  function choose(msg) {
    U = ''; sec.hidden = true; ask.hidden = false;
    var f = el('div', 'kn-f'), l = el('label', '', 'Your school'), n = el('input'), r = el('div', 'kn-l'), say = el('p', 'vh'); say.setAttribute('role', 'status'); n.type = 'search'; n.id = 'kn-q'; l.htmlFor = 'kn-q'; n.placeholder = 'School, town or postcode'; n.autocomplete = 'off'; n.setAttribute('enterkeyhint', 'search'); r.hidden = true; f.append(l, n, r, say);
    var fail = function () { r.replaceChildren(el('p', '', 'The list of schools did not load. Check the connection and try again.')); r.hidden = false; };
    n.addEventListener('focus', function () { load().catch(function () { /* tried again on typing */ }); });
    n.addEventListener('input', function () {
      var q = n.value; if (q.trim().length < 2) { r.hidden = true; return; }
      load().then(function (L) {
        if (n.value !== q) return; var F = find(L, q); r.replaceChildren.apply(r, F.slice(0, 8).map(function (s) { var b = button('', s.n, function () { pick(s.u); }); b.append(el('small', '', s.s)); return b; }));
        if (!F.length) r.append(el('p', '', 'Nothing matches. Try a town, a postcode or a shorter name.')); if (F.length > 8) r.append(el('p', '', 'First 8 of ' + F.length.toLocaleString('en-GB') + '. Add the town to narrow it.')); r.hidden = false; say.textContent = F.length + (F.length === 1 ? ' school found' : ' schools found');
      }, fail);
    });
    f.addEventListener('keydown', function (e) {
      var B = [].slice.call(r.querySelectorAll('button')), k = B.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && B.length) { e.preventDefault(); B[Math.min(B.length - 1, k + 1)].focus(); } if (e.key === 'ArrowUp' && k >= 0) { e.preventDefault(); (k ? B[k - 1] : n).focus(); } if (e.key === 'Escape') { r.hidden = true; n.focus(); } if (e.key === 'Enter' && e.target === n && B.length) { e.preventDefault(); B[0].click(); }
    });
    box.replaceChildren();
    if (beat != null) { var d = el('p', 'dr-b'); d.append(el('b', '', 'Someone scored ' + beat + ' out of 100 on the school they know.'), ' Pick yours and see if you can beat it.'); box.append(d); }
    if (msg) { var m = el('p', 'kn-w', msg); m.setAttribute('role', 'alert'); box.append(m); } box.append(f);
    // a school already played here, or chosen on the home page, is one tap away
    var had = [];
    try { var h = JSON.parse(localStorage.getItem('home-mine') || 'null'); if (h && h.k === 's' && /^\d+$/.test(h.id) && h.d && h.d.s) had.push([String(h.id), h.d.s.n]); } catch (e) { /* none kept */ }
    try { var o = JSON.parse(localStorage.getItem(KEEP)).s; Object.keys(o).sort(function (a, b) { return o[b].t - o[a].t; }).forEach(function (u) { if (/^\d+$/.test(u) && o[u].n && !had.some(function (x) { return x[0] === u; })) had.push([u, o[u].n]); }); } catch (e) { /* none kept */ }
    if (had.length) { var w = el('div', 'kn-h'); w.append(el('p', '', 'Or go straight to')); had.slice(0, 3).forEach(function (x) { w.append(button('btn quiet', x[1], function () { pick(x[0]); })); }); box.append(w); }
    if (again) { scrollTo(0, 0); n.focus({ preventScroll: true }); } again = true;
  }
  document.getElementById('kn-x').addEventListener('click', leave);
  function open() { var u = (location.hash.match(/^#(\d{5,7})$/) || [])[1]; return u ? play(u) : choose(); }
  addEventListener('popstate', open); var how = document.getElementById('kn-how'), show = function () { if (how) how.classList.remove('wait'); }; Promise.resolve(open()).then(show, show);          // the rest of the page waits, so that nothing jumps
})();
