/* One search on every page (26 December 2026; preview until Mark's Go). The magnifier in the site header is a link to /find/,
   so it works without scripts; with this file it opens the search where the reader is. Press / anywhere to open it.
   Schools, areas, draft curriculum subjects and writing, as the home page's search; a postcode also finds the areas around it
   (/attendance/data/pcsec.json, built from schools' own postcodes, so it names the areas the schools near it are in).
   The last places opened from here are kept in this browser only (md-recent) and shown before anything is typed; nothing is sent. */
(function () {
  'use strict';
  var tr = document.createElement('script'); tr.src = '/assets/trail.js'; tr.async = true; document.head.append(tr);          // things to find, listed nowhere
  var local = /^(localhost|127\.)/.test(location.hostname);          // school pages are served by Cloudflare functions
  var oePage = function (u) { return local ? '/explorer/#urn=' + u : '/explorer/school/' + u + '/'; };
  var axPage = function (u) { return local ? '/attendance/school/?urn=' + u : '/attendance/school/' + u + '/'; };
  var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); };
  var norm = function (s) { return ' ' + String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' '); };
  var el = function (t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  var PH = { P: 'Primary', S: 'Secondary', X: 'Special' }, KIND = { a: 'Local authority', y: 'County', c: 'Constituency', w: 'Ward' }, RANK = { a: 3, y: 2, c: 1, w: 0 };
  var SUBJ = [['english', 'English', 'reading writing oracy drama'], ['mathematics', 'Mathematics', 'maths'], ['science', 'Science', 'biology chemistry physics'], ['art-and-design', 'Art and design', ''], ['citizenship', 'Citizenship', ''], ['computing', 'Computing', 'computer science'], ['design-and-technology', 'Design and technology', 'dt cooking'], ['geography', 'Geography', ''], ['history', 'History', ''], ['languages', 'Languages', 'french german spanish mfl'], ['music', 'Music', ''], ['physical-education', 'Physical education', 'pe sport']]
    .map(function (s) { return { href: '/curriculum/?s=' + s[0], name: s[1], key: norm(s[1] + ' ' + s[2]) }; });
  var PAGES = [['/parents/', 'My child’s school, for parents', 'parent child year group reception questions parents evening learn'], ['/progress-8/', 'Progress 8 slots, today and proposed', 'attainment 8 gcse options subjects breadth buckets model'], ['/class/', 'A class of thirty', 'one class pupils out of thirty school guess people'], ['/imagine/', 'Imagine a school', 'what if intake similar schools pupils sliders model'], ['/plot/', 'Plot anything', 'scatter chart graph compare two measures correlation data analysis'], ['/behaviour/', 'Suspensions and exclusions', 'behaviour suspended excluded permanent reasons term pupil groups'], ['/table/', 'Make your own table', 'school table compare list schools spreadsheet csv measures benchmark'], ['/likeness/', 'England by likeness', 'map similar schools twin alike closest match'], ['/ask/', 'Ask the evidence', 'question answer findings evidence charts'], ['/yours/', 'Saved', 'my saved places schools slides list'], ['/guess/', 'Educated Guess', 'game quiz daily three questions streak'], ['/working/', 'Show Your Working', 'my school story poster'], ['/explorer/week/', 'This week’s report cards', 'week report cards published ofsted'],
    ['/explorer/', 'Ofsted Explorer', 'ofsted report card results'], ['/attendance/', 'Attendance Explorer', 'attendance absence'], ['/attendance/areas/', 'Attendance by area, week by week', 'areas week in year'], ['/attendance/patterns/', 'Attendance patterns', 'disadvantage regions'],
    ['/curriculum/', 'Curriculum Explorer', 'draft national curriculum review'], ['/curriculum/respond/', 'Plan your consultation response', 'draft national curriculum respond dfe questions'], ['/year/2026/', '2026 in twelve charts', 'year in review charts data'], ['/policy/', 'What changes when', 'policy timeline dates calendar reform gcse curriculum ofsted send'], ['/guess/school/', 'How well do you know your school?', 'quiz school'], ['/writing/', 'Writing', 'articles analysis'], ['/about/', 'About', 'mark dalton who biography'], ['/about/#contact', 'Contact', 'email get in touch speaking press']]
    .map(function (p) { return { href: p[0], name: p[1], key: norm(p[1] + ' ' + p[2]) }; });

  // ---------- the data, fetched once, when the search is first opened ----------
  var schools = null, areas = [], byArea = {}, oe = new Set(), writing = [], pcsec = null, loading = null;
  function load() {
    if (loading) return loading;
    loading = Promise.all([get('/attendance/data/schools.json'), get('/attendance/data/groups.json'), get('/assets/home/oe.json').catch(function () { return { urn: [], only: [] }; }),
      fetch('/feed.xml').then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; })]).then(function (r) {
      var d = r[0].data, g = r[1].data; oe = new Set(r[2].urn);
      schools = d.urn.map(function (u, i) { return { u: +u, name: d.name[i], sub: [PH[d.ph[i]], d.town[i], d.pc[i]].filter(Boolean).join(' · '), pc: d.pc[i], ax: 1, nk: norm(d.name[i]), key: norm(d.name[i] + ' ' + d.town[i]) + ' ' + (d.pc[i] + ' ' + d.pc[i].replace(' ', '')).toLowerCase() }; })
        .concat((r[2].only || []).map(function (o) { return { u: o[0], name: o[1], sub: [o[2], o[3]].filter(Boolean).join(' · '), pc: o[3] || '', ax: 0, nk: norm(o[1]), key: norm(o[1] + ' ' + o[2]) + ' ' + ((o[3] || '') + ' ' + (o[3] || '').replace(' ', '')).toLowerCase() }; }));
      areas = g.id.map(function (id, i) { var a = { k: g.k[i], id: id, name: g.name[i], n: g.n[i], href: '/attendance/group/?k=' + g.k[i] + '&id=' + encodeURIComponent(id), key: norm(g.name[i]) }; byArea[a.k + ':' + id] = a; return a; });
      if (r[3]) { var x = new DOMParser().parseFromString(r[3], 'application/xml'); writing = [].map.call(x.querySelectorAll('entry'), function (e) { var t = (e.querySelector('title') || {}).textContent || '', l = e.querySelector('link'); return { href: l ? new URL(l.getAttribute('href'), location.href).pathname : '/writing/', name: t, key: norm(t) }; }); }
    });
    loading.catch(function () { loading = null; });
    return loading;
  }
  var all = function (t) { return function (r) { return t.every(function (w) { return r.key.indexOf(' ' + w) >= 0; }); }; };
  var POST = /^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d)([A-Z]{2})?$/;
  function find(q) {
    var t = norm(q).split(/\s+/).filter(Boolean), ph = ' ' + t.join(' ');
    if (!t.length) return null;
    var sc = schools.filter(all(t)).map(function (r) { return [r.nk.indexOf(ph) === 0 ? 2 : t.every(function (w) { return r.nk.indexOf(' ' + w) >= 0; }) ? 1 : 0, r]; })
      .sort(function (a, b) { return b[0] - a[0] || a[1].name.localeCompare(b[1].name) || a[1].sub.localeCompare(b[1].sub); }).map(function (x) { return x[1]; });
    var ar = areas.filter(all(t)).sort(function (a, b) { return (b.key.indexOf(ph) === 0) - (a.key.indexOf(ph) === 0) || RANK[b.k] - RANK[a.k] || b.n - a.n; }), near = null;
    var m = q.toUpperCase().trim().match(POST);
    if (m && !sc.length) {          // a postcode: schools in the same sector, then district, and the areas those schools are in
      var sec = m[1] + ' ' + m[2], pre = function (p) { return schools.filter(function (r) { return r.pc.indexOf(p) === 0; }); };
      sc = pre(sec); if (!sc.length) sc = pre(m[1] + ' ');
      if (pcsec) { var z = pcsec[sec]; if (!z) { var ks = Object.keys(pcsec).filter(function (k) { return k.indexOf(m[1] + ' ') === 0; }); z = ks.length ? pcsec[ks[0]] : null; }
        if (z) near = [].concat(z[1].map(function (id) { return byArea['c:' + id]; }), z[0].map(function (id) { return byArea['a:' + id]; }), z[2].map(function (id) { return byArea['w:' + id]; })).filter(Boolean); }
    }
    return { sc: sc, ar: near || ar, near: !!near, su: SUBJ.filter(all(t)), pg: PAGES.filter(all(t)), wr: writing.filter(all(t)), lead: !near && ar.length && (ar[0].k === 'a' || ar[0].k === 'y') && ar[0].key.indexOf(ph) === 0 };
  }

  // ---------- the last places opened, kept in this browser only ----------
  var KEEP = 'md-recent';
  var recent = function () { try { return JSON.parse(localStorage.getItem(KEEP)) || []; } catch (e) { return []; } };
  function remember(href, name, sub) { try { var r = recent().filter(function (x) { return x.href !== href; }); r.unshift({ href: href, name: name, sub: sub || '' }); localStorage.setItem(KEEP, JSON.stringify(r.slice(0, 6))); } catch (e) { /* storage off: nothing kept */ } }

  // ---------- the panel: the same on the /find/ page and over any page ----------
  function panel(host, opts) {
    var box = el('div', 'sf-box'), lab = el('label', 'sf-lab', 'Search the site'), row = el('div', 'sf-row'), input = el('input', 'sf-in'), list = el('div', 'sf-list'), status = el('p', 'sf-sr');
    var id = 'sf-' + Math.random().toString(36).slice(2, 7); input.id = id; lab.htmlFor = id; input.type = 'search'; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = 'School, town, postcode, area or subject'; input.setAttribute('aria-controls', id + '-l'); list.id = id + '-l'; status.setAttribute('role', 'status');
    row.append(input); if (opts.close) { var x = el('button', 'sf-x', 'Close'); x.type = 'button'; x.addEventListener('click', opts.close); row.append(x); }
    box.append(lab, row, status, list); host.append(box);
    function link(href, text, sub, cls) { var a = el('a', cls || 'sf-r', text); a.href = href; if (sub) a.append(el('small', '', sub)); a.addEventListener('click', function () { remember(href, text, sub); }); return a; }
    function group(title, rows) { if (!rows.length) return null; var g = el('div', 'sf-g'); g.append(el('p', 'sf-h', title)); rows.forEach(function (r) { g.append(r); }); return g; }
    function start() {          // before anything is typed: the places opened last, then where most people go
      list.textContent = ''; var r = recent();
      var a = group('Opened recently', r.map(function (x) { return link(x.href, x.name, x.sub); }));
      var b = group('Popular', PAGES.slice(0, 4).map(function (x) { return link(x.href, x.name); }));
      [a, b].forEach(function (g) { if (g) list.append(g); });
      if (r.length) { var c = el('button', 'sf-clear', 'Forget these'); c.type = 'button'; c.addEventListener('click', function () { try { localStorage.removeItem(KEEP); } catch (e) {} start(); input.focus(); }); list.append(c); }
    }
    function render(r) {
      list.textContent = '';
      var S = group(r.sc.length > 6 ? 'Schools, first 6 of ' + r.sc.length.toLocaleString('en-GB') : 'Schools', r.sc.slice(0, 6).map(function (x) {
        var d = el('div', 'sf-s'), n = el('div', 'sf-n', x.name), l = el('div', 'sf-l'); n.append(el('small', '', x.sub));
        if (oe.has(x.u)) { var a = link(oePage(x.u), 'Report card', '', 'sf-b'); a.setAttribute('aria-label', 'Report card: ' + x.name); a.addEventListener('click', function () { remember(oePage(x.u), x.name, 'Report card · ' + x.sub); }); l.append(a); }
        if (x.ax) { var b = link(axPage(x.u), 'Attendance', '', 'sf-b'); b.setAttribute('aria-label', 'Attendance: ' + x.name); b.addEventListener('click', function () { remember(axPage(x.u), x.name, 'Attendance · ' + x.sub); }); l.append(b); }
        d.append(n, l); return d; }));
      var A = group(r.near ? 'The areas these schools are in' : 'Areas', r.ar.slice(0, r.near ? 6 : 4).map(function (x) { return link(x.href, x.name, KIND[x.k] + ' · ' + x.n + (x.n === 1 ? ' school' : ' schools')); }));
      var parts = [group('Pages', r.pg.map(function (x) { return link(x.href, x.name); })), group('Draft curriculum', r.su.map(function (x) { return link(x.href, x.name, 'Beside today’s'); }))]
        .concat(r.lead || r.near ? [A, S] : [S, A], [group('Writing', r.wr.slice(0, 4).map(function (x) { return link(x.href, x.name); }))]).filter(Boolean);
      var hid = window.MDtrail && window.MDtrail.search(input.value, schools);
      if (hid) { var ha = el('a', 'sf-r', hid.text); ha.href = hid.href; parts.unshift(group('Not on any list', [ha])); }
      if (!parts.length) { var no = el('p', 'sf-none', 'Nothing matches “' + input.value.trim() + '”. Try a town, a full postcode or a shorter name. '), qa = el('a', '', 'Ask it as a question'); qa.href = '/ask/#q=' + encodeURIComponent(input.value.trim()); no.append(qa); list.append(no); }
      parts.forEach(function (p) { list.append(p); });
      status.textContent = r.sc.length + ' schools, ' + r.ar.length + ' areas and ' + (r.su.length + r.pg.length + r.wr.length) + ' pages found.';
    }
    function run() {
      var q = input.value.trim(); if (q.length < 2) { start(); status.textContent = ''; return; }
      if (!schools) { list.textContent = ''; list.append(el('p', 'sf-none', 'Loading the list of schools…')); }
      var need = POST.test(q.toUpperCase()) && !pcsec ? get('/attendance/data/pcsec.json').then(function (j) { pcsec = j; }).catch(function () { pcsec = {}; }) : null;
      Promise.all([load(), need]).then(function () { if (input.value.trim() === q) render(find(q)); })
        .catch(function () { list.textContent = ''; list.append(el('p', 'sf-none', 'The list of schools did not load. Check the connection and type again.')); });
    }
    input.addEventListener('input', run);
    box.addEventListener('keydown', function (e) {
      var ls = [].slice.call(list.querySelectorAll('a,button')), i = ls.indexOf(document.activeElement);
      if (e.key === 'Escape' && opts.close) { e.preventDefault(); opts.close(); }
      else if (e.key === 'Enter' && document.activeElement === input && ls[0] && input.value.trim().length > 1) { e.preventDefault(); ls[0].click(); }
      else if (e.key === 'ArrowDown' && ls.length) { e.preventDefault(); ls[Math.min(ls.length - 1, i + 1)].focus(); }
      else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i ? ls[i - 1] : input).focus(); }
    });
    start(); load().catch(function () {});
    return { input: input, run: run };
  }

  // ---------- /find/: the panel on its own page; ?q= fills it ----------
  var page = document.getElementById('sf-page');
  if (page) { var P = panel(page, {}), q0 = new URLSearchParams(location.search).get('q');
    if (!q0 && page.hasAttribute('data-from-path')) {          // the 404 page: the words of a mistyped address, as a first search
      var last = decodeURIComponent(location.pathname).split('/').filter(Boolean).pop() || ''; last = last.replace(/[-_+]+/g, ' ').trim();
      if (/^[a-z][a-z ']{2,40}$/i.test(last) || /^\d{6}$/.test(last) === false && /^[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}$/i.test(last)) q0 = last; }
    if (q0) { P.input.value = q0; P.run(); } if (!page.hasAttribute('data-from-path')) P.input.focus(); return; }

  // ---------- anywhere else: the header's magnifier and / open it over the page ----------
  var dlg = null, back = null;
  function open() {
    if (!dlg) { dlg = el('div', 'sf-dlg'); dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', 'Search the site'); dlg.hidden = true;
      var inner = el('div', 'sf-inner'); dlg.append(inner); document.body.append(dlg);
      dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
      dlg._p = panel(inner, { close: close }); }
    back = document.activeElement; dlg.hidden = false; document.documentElement.classList.add('sf-open'); dlg._p.input.focus(); dlg._p.input.select();
  }
  function close() { if (!dlg || dlg.hidden) return; dlg._p.input.blur(); dlg.hidden = true; document.documentElement.classList.remove('sf-open'); if (back && back.focus) back.focus(); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.site-find'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); open();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault(); open();
  });
  // focus stays in the dialog while it is open
  document.addEventListener('focusin', function (e) { if (dlg && !dlg.hidden && !dlg.contains(e.target)) dlg._p.input.focus(); });
})();
