/* "Your school": a visitor chooses a school or local authority once and the home page then opens with its latest figures
   and what is new since they last came. The choice, the figures last shown and the time of the last visit stay in this
   browser (localStorage, home-mine); nothing is sent. Loaded straight after its section, before the page is painted, so a
   returning visitor's panel is drawn from what was kept and nothing moves when the fresh figures arrive.
   Records: scripts/home/mine.py. The choosing is done in the page's own search (front.js), through window.MINE. */
window.MINE = (function () {
  'use strict';
  var box = document.getElementById('mine'); if (!box) return null;
  var KEY = 'home-mine', SHAPE = 1, VISIT = 6 * 36e5, root = document.documentElement, q = new URLSearchParams(location.search);
  var demo = (q.get('show') || '').match(/^([sa]):(\w+)$/), sinceDemo = demo && /^\d{4}-\d\d-\d\d$/.test(q.get('since') || '') && q.get('since');   // an example, kept nowhere: /?show=s:<urn>&since=<date>
  var GN = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement'], GC = ['#0176E0', '#33903C', '#5CD168', '#FF8341', '#CE1E02'];
  var AREA = ['Achievement', 'Curriculum and teaching', 'Inclusion', 'Attendance and behaviour', 'Personal development and wellbeing', 'Leadership and governance'];
  var PH = { P: 'Primary', S: 'Secondary', X: 'Special' };
  var local = /^(localhost|127\.)/.test(location.hostname);
  function read() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && /^[sa]$/.test(o.k) && o.id ? o : null; } catch (e) { return null; } }
  function save(o) { try { if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (e) { /* kept for this page only */ } }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function day(iso, year) { return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', year === false ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }); }
  function dayOf(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var pc = function (v) { return (Math.round(v / 10 + 1e-9) / 10).toFixed(1) + '%'; };      // stored in hundredths of a point, rounded once
  var one = function (v) { return (Math.round(v * 10 + 1e-9) / 10).toFixed(1); }, whole = function (v) { return Math.round(v) + '%'; };
  var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); };

  // ---------- what has changed since the last visit ----------
  function snap(d) { var a = d.la; return { a: d.k === 's' ? (d.s.a ? d.m.a.k : '') : d.m.a.k, y: a && Object.keys(a.y).length ? d.m.y.to : '', c: d.s && d.s.c ? d.s.c[0] : '', r: d.s && d.s.r ? d.m.r[d.s.r[0]] : '', n: a ? a.c : 0 }; }
  function asAt(d, date) {          // what a visitor would have seen on an earlier date, for an example
    var s = snap(d), later = 0; if (d.la) Object.keys(d.la.w).forEach(function (k) { if (k > date) later += d.la.w[k]; });
    return { a: d.m.a.pub <= date ? s.a : '-', y: d.m.y.pub <= date ? s.y : '-', c: s.c && d.s.c[1] > date ? '' : s.c, r: s.r, n: s.n - later };
  }
  function news(d, was) {
    var s = snap(d), out = [], la = d.la ? d.la.n : '';
    if (s.c && s.c !== was.c) out.push(['Its report card', 'Ofsted has published a report card for this school, from the inspection of ' + day(s.c) + '.']);
    if (s.r && s.r !== was.r) out.push(['Results', 'New figures: ' + s.r + '.']);
    if (s.a && s.a !== was.a) out.push(['Absence', 'New figures, for the autumn and spring terms of ' + term(d.m) + '.']);
    if (s.y && s.y !== was.y) out.push(['This school year', 'Attendance across ' + la + ' now runs to ' + day(s.y, false) + '.']);
    var n = s.n - was.n; if (n > 0) out.push(['Report cards', n + (n === 1 ? ' more has' : ' more have') + ' been published for schools in ' + la + '.']);
    return out;
  }
  function term(m) { var y = +m.a.k.slice(0, 4); return y + '/' + String(y + 1).slice(2); }

  // ---------- drawing ----------
  function bars(rows, fmt) {          // [label, value, this one?]; a missing value is left out
    rows = rows.filter(function (r) { return r[1] != null; }); var top = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1, t = el('table', 'mn-v'), b = el('tbody');
    rows.forEach(function (r) { var tr = el('tr', r[2] ? 'on' : ''), th = el('th', '', r[0]), x = el('td', 'mn-x'), i = el('i'); th.scope = 'row'; i.style.width = Math.max(1, 100 * r[1] / top) + '%'; x.append(i); x.setAttribute('aria-hidden', 'true'); tr.append(th, x, el('td', 'num', fmt(r[1]))); b.append(tr); });
    t.append(b); return t;
  }
  function card(title, parts, src, href, cta) {
    var c = el('div', 'mn-c'); c.append(el('h3', '', title)); parts.forEach(function (p) { if (p) c.append(p); });
    if (src) c.append(el('p', 'mn-s', src)); if (href) { var p = el('p', 'mn-go'), a = el('a', '', cta); a.href = href; p.append(a); c.append(p); } return c;
  }
  function big(v, text) { var p = el('p', 'mn-b'); p.append(el('b', '', v), el('span', '', text)); return p; }
  function school(d) {
    var s = d.s, m = d.m, ph = s.p.charAt(0), E = m.a.e[ph === 'S' && s.p !== 'Secondary' ? 'X' : ph], out = [], oe = local ? '/explorer/#urn=' + d.id : '/explorer/school/' + d.id + '/', ax = local ? '/attendance/school/?urn=' + d.id : '/attendance/school/' + d.id + '/';
    if (s.a) out.push(card('Absence', [big(pc(s.a[0]), 'of sessions missed in the autumn and spring terms of ' + term(m) + (s.a[1] != null ? ', against ' + pc(s.a[1]) + ' a year earlier' : '') + '.'),
      bars([['This school', s.a[0], 1], [s.a[3] + ' similar schools', s.a[2]], ['England', E]], pc)], 'DfE, Absence by school, published ' + day(m.a.pub) + '.', ax, 'Open its attendance page'));
    if (s.r) { var a8 = s.r[0] === 'a8', f = a8 ? one : whole, y = m.ry[s.r[0]];
      out.push(card(a8 ? 'GCSE results' : 'Key stage 2 results', [big(f(s.r[1]), (a8 ? 'Attainment 8 in ' : 'of pupils met the expected standard in reading, writing and maths in ') + y[0] + (s.r[4] != null ? ', against ' + f(s.r[4]) + ' in ' + y[1] : '') + '.'),
        bars([['This school', s.r[1], 1], ['50 similar schools', s.r[2]], ['England', s.r[3]]], f)], 'DfE, ' + m.r[s.r[0]] + '. Similar schools worked out by the Ofsted Explorer.', s.o ? oe : '', 'Open its results')); }
    if (s.c) { var dl = el('dl', 'mn-g'); AREA.forEach(function (n, i) { var g = s.c[2][i]; if (g < 0) return; var dd = el('dd'), sw = el('i'); sw.style.background = GC[g]; dd.append(sw, GN[g]); dl.append(el('dt', '', n), dd); });
      out.push(card('Report card', [el('p', 'mn-d', 'Inspected ' + day(s.c[0]) + (s.c[1] ? ', published ' + day(s.c[1]) : '') + '.'), dl], 'Ofsted report card.', s.o ? oe : '', 'Read it beside its results')); }
    else out.push(card('Report card', [el('p', 'mn-d', 'None in the Ofsted Explorer yet, to ' + day(m.c) + '. Once one is published, it shows here.')], '', '/explorer/week/', 'See this week’s report cards'));
    return out;
  }
  function area(d) {
    var a = d.la, m = d.m, U = '/attendance/group/?k=a&id=' + d.id, out = [];
    var two = function (t, obj, en) { return Object.keys(PH).filter(function (p) { return obj[p]; }).map(function (p) { var h = el('div', 'mn-p'); h.append(el('p', 'mn-d', PH[p] + ' schools'), bars(en(p), pc)); return h; }); };
    if (Object.keys(a.y).length) out.push(card('This school year so far', two('y', a.y, function (p) { return [['This year', a.y[p][0], 1], ['Last year', a.y[p][1]]]; }), 'Sessions missed to ' + day(m.y.to) + ', and to the same point last year. DfE, Pupil attendance in schools, published ' + day(m.y.pub) + '.', '/attendance/areas/#area=' + d.id, 'Follow it week by week'));
    if (Object.keys(a.a).length) out.push(card('Beside England', two('a', a.a, function (p) { return [[a.n, a.a[p][0], 1], ['England', m.a.e[p]]]; }), 'Sessions missed, autumn and spring terms of ' + term(m) + '. DfE, Absence by school, published ' + day(m.a.pub) + '.', U, 'Open its attendance page'));
    var rec = 0, from = dayOf(Date.parse(m.c + 'T12:00:00') - 28 * 864e5); Object.keys(a.w).forEach(function (k) { if (k > from) rec += a.w[k]; });
    out.push(card('Report cards', [big(String(a.c), (a.c === 1 ? 'school has' : 'schools have') + ' a report card. ' + (rec ? rec + (rec === 1 ? ' was' : ' were') + ' published in the four weeks to ' + day(m.c, false) + '.' : 'None was published in the four weeks to ' + day(m.c, false) + '.'))], 'Ofsted, read each morning.', '/explorer/week/', 'See each week’s report cards'));
    return out;
  }
  function draw(d, prev) {
    var isS = d.k === 's', name = isS ? d.s.n : d.la.n, w = el('div', 'wrap'), top = el('div', 'mn-top'), acts = el('p', 'mn-a');
    var kick = el('p', 'mn-k'); kick.append(el('b', '', demo ? 'An example' : isS ? 'Your school' : 'Your area'), el('span', '', demo ? 'Nothing is kept from this link' : 'Kept in this browser only'));
    var ch = el('button', 'fd-l', demo ? 'Choose your own' : 'Change'); ch.type = 'button'; ch.addEventListener('click', function () { api.start(); }); acts.append(ch);
    if (!demo) { var rm = el('button', 'fd-l', 'Remove'); rm.type = 'button'; rm.addEventListener('click', function () { api.remove(); }); acts.append(rm); }
    top.append(kick, acts); var h = el('h2', '', name); h.id = 'mine-h'; h.tabIndex = -1;
    w.append(top, h, el('p', 'mn-sub', isS ? [d.s.p, d.s.t, d.la && d.la.n !== d.s.t ? d.la.n : ''].filter(Boolean).join(' · ') : 'Local authority'));
    var nw = el('div', 'mn-n'), list = prev ? news(d, prev.s) : null;
    if (!prev) nw.append(el('p', '', 'From your next visit, what is new since you last came shows here.'));
    else if (!list.length) nw.append(el('p', '', 'Nothing new here since your last visit, on ' + day(dayOf(prev.t), false) + '.'));
    else { nw.append(el('p', 'mn-nh', 'New since your last visit, on ' + day(dayOf(prev.t), false))); var ul = el('ul'); list.forEach(function (x) { var li = el('li'); li.append(el('b', '', x[0]), ' ' + x[1]); ul.append(li); }); nw.append(ul); }
    w.append(nw); var g = el('div', 'mn-cs'); (isS ? school(d) : area(d)).forEach(function (c) { g.append(c); }); g.dataset.n = g.children.length; w.append(g);
    if (isS && d.la) { var y = d.la.y[d.s.p === 'Primary' ? 'P' : d.s.p === 'Secondary' ? 'S' : d.s.p === 'Special' ? 'X' : '-'];
      if (y) { var p = el('p', 'mn-y'), a = el('a', '', 'Follow it week by week'); a.href = '/attendance/areas/#area=' + d.s.l + '&phase=' + d.s.p.charAt(0).replace('S', d.s.p === 'Special' ? 'X' : 'S');
        p.append(el('b', '', 'This school year so far'), ' ' + pc(y[0]) + ' of sessions missed in ' + d.la.n + '’s ' + d.s.p.toLowerCase() + ' schools to ' + day(d.m.y.to, false) + ', against ' + pc(y[1]) + ' at the same point last year. The DfE publishes nothing for a single school during the year. ', a); w.append(p); } }
    box.replaceChildren(w); box.hidden = false; root.classList.add('has-mine');
  }
  function fetchFor(k, id) {
    return Promise.all([get('/assets/home/mine/la.json'), k === 's' ? get('/assets/home/mine/' + (+id % 128) + '.json') : null]).then(function (r) {
      var s = k === 's' ? r[1][id] : null, la = r[0].la[k === 's' ? s && s.l : id] || null; if (k === 's' ? !s : !la) throw new Error('not found');
      return { k: k, id: id, s: s, la: la, m: r[0].m };
    });
  }
  function hide() { box.hidden = true; box.replaceChildren(); root.classList.remove('has-mine'); }
  var api = {
    picking: false, onpick: null,
    start: function () { api.picking = true; root.classList.add('is-picking'); if (api.onpick) api.onpick(true); },
    stop: function () { api.picking = false; root.classList.remove('is-picking'); if (api.onpick) api.onpick(false); },
    choose: function (k, id) {
      id = String(id);
      return fetchFor(k, id).then(function (d) {
        demo = null; sinceDemo = false; if (/[?&]show=/.test(location.search)) history.replaceState(null, '', '/');
        save({ v: SHAPE, k: k, id: id, d: d, last: Date.now(), cur: snap(d), prev: null }); api.stop(); draw(d, null);
        scrollTo(0, 0); document.getElementById('mine-h').focus({ preventScroll: true });
      });
    },
    remove: function () { save(null); hide(); scrollTo(0, 0); var b = document.getElementById('mine-ask-b'); if (b) b.focus({ preventScroll: true }); }
  };
  if (demo) { fetchFor(demo[1], demo[2]).then(function (d) { draw(d, sinceDemo ? { s: asAt(d, sinceDemo), t: Date.parse(sinceDemo + 'T12:00:00') } : null); }).catch(function () { demo = null; }); return api; }
  var o = read(); if (!o) return api;
  var now = Date.now(); if (now - (o.last || 0) > VISIT && o.cur) o.prev = { s: o.cur, t: o.last };          // a new visit: what was last shown becomes the mark to measure from
  if (o.v !== SHAPE) { o.v = SHAPE; delete o.d; }          // kept by an older version of this file: keep the choice, fetch the figures again (raise SHAPE when a record changes shape)
  o.last = now; save(o);
  try { if (o.d) draw(o.d, o.prev); } catch (e) { hide(); }
  fetchFor(o.k, o.id).then(function (d) { var same = JSON.stringify(d) === JSON.stringify(o.d); o.d = d; o.cur = snap(d); save(o); if (!same || box.hidden) draw(d, o.prev); })
    .catch(function (e) { if (/not found/.test(e.message)) { save(null); hide(); } });          // the school has closed or left the data; with no connection, what was kept stays
  return api;
})();
