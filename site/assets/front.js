/* The home page's first screen: the field of secondary schools, one search across the tools, and the days left
   in the curriculum consultation. The field draws itself once and then stays still. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var mq = function (q) { return window.matchMedia && matchMedia(q).matches; };
  var local = /^(localhost|127\.)/.test(location.hostname);   // the school pages are served by Cloudflare functions
  var oePage = function (u) { return local ? '/explorer/#urn=' + u : '/explorer/school/' + u + '/'; };
  var axPage = function (u) { return local ? '/attendance/school/?urn=' + u : '/attendance/school/' + u + '/'; };
  var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); };

  // ---------- days left in the consultation (it closes at 11:59pm on the date) ----------
  (function () {
    var b = $('cur-days'), t = $('cur-text'); if (!b) return;
    var p = b.dataset.closes.split('-'), now = new Date();
    var left = Math.round((Date.UTC(+p[0], p[1] - 1, +p[2]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (left > 0) { b.textContent = left; t.innerHTML = t.innerHTML.replace('is the last day to respond.', (left === 1 ? 'day' : 'days') + ' left to respond, to 7 February 2027.'); }
    else if (left < 0) { b.textContent = 'Closed'; t.innerHTML = t.innerHTML.replace('is the last day to respond.', 'The consultation ended on 7 February 2027.'); }
  })();

  // ---------- the field: each dot a secondary school ----------
  (function () {
    var box = $('field'), cv = box && box.querySelector('canvas'), tag = $('field-name'); if (!cv || !cv.getContext) return;
    var COL = ['#0176E0', '#33903C', '#5CD168', '#FF8341', '#CE1E02'], NONE = '#5E78A8';   // Ofsted's colours, unaltered
    var dots = [], pos = [], names = null, asked = false, W = 0, H = 0, hot = -1, t0 = 0, done = false;
    var still = mq('(prefers-reduced-motion: reduce)'), ctx = cv.getContext('2d');
    function size() {
      var k = Math.min(2, window.devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight;
      cv.width = W * k; cv.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0);
      // across: the 50 similar schools' average, 27 to 78; up: the school's own score, 18 to 88
      pos = dots.map(function (d) { return [(d[1] / 10 - 27) / 51 * W, H - (d[2] / 10 - 18) / 70 * H]; });
    }
    function draw(p) {
      ctx.clearRect(0, 0, W, H);
      var r = W < 600 ? 1.7 : 2.5;
      for (var pass = 0; pass < 2; pass++) for (var i = 0; i < dots.length; i++) {   // graded schools on top
        var g = dots[i][3]; if ((g >= 0) !== (pass === 1)) continue;
        var a = p >= 1 ? 1 : Math.max(0, Math.min(1, (p * 1.5 - pos[i][0] / W) * 2)); if (!a) continue;
        ctx.globalAlpha = a * (g < 0 ? 0.55 : 1); ctx.fillStyle = g < 0 ? NONE : COL[g];
        ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (hot >= 0) { ctx.strokeStyle = '#F5F1E8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pos[hot][0], pos[hot][1], 7, 0, 6.2832); ctx.stroke(); }
    }
    function step(t) { if (!t0) t0 = t; var p = (t - t0) / 1400; draw(p); if (p < 1) requestAnimationFrame(step); else done = true; }
    get('/assets/home/dots.json').then(function (j) {
      dots = j; size(); if (still) { draw(1); done = true; } else requestAnimationFrame(step);
      var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (box.clientWidth !== W || box.clientHeight !== H) { size(); if (done) draw(1); } }, 120); });
      if (!mq('(hover: hover)')) return;
      // point at a dot for the school's name; click to open it. The search does the same job without a mouse.
      var front = $('front');
      front.addEventListener('pointermove', function (e) {
        if (!done) return;
        if (!asked) { asked = true; get('/assets/home/names.json').then(function (n) { names = n; }).catch(function () {}); }
        var over = e.target.closest && e.target.closest('a,button,input,label,.find-list,h1 span,.field-note');
        var b = box.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = 144, k = -1;
        if (!over) for (var i = 0; i < pos.length; i++) { var dx = pos[i][0] - x, dy = pos[i][1] - y, q = dx * dx + dy * dy; if (q < best) { best = q; k = i; } }
        if (k === hot) return; hot = k; draw(1); front.style.cursor = k >= 0 && names ? 'pointer' : '';
        tag.hidden = k < 0 || !names; if (tag.hidden) return;
        tag.textContent = names[k]; var w = tag.offsetWidth, px = pos[k][0] + 14; if (px + w > W - 8) px = pos[k][0] - 14 - w;
        tag.style.left = px + 'px'; tag.style.top = Math.max(4, pos[k][1] - 16) + 'px';
      });
      front.addEventListener('pointerleave', function () { hot = -1; tag.hidden = true; draw(1); });
      front.addEventListener('click', function (e) { if (hot >= 0 && names && !e.target.closest('a,button,input,label,.find-list')) location.href = oePage(dots[hot][0]); });
    }).catch(function () { /* the page reads without its picture */ });
  })();

  // ---------- one search: schools, areas, subjects and writing ----------
  (function () {
    var input = $('find'), list = $('find-list'), status = $('find-status'); if (!input) return;
    var norm = function (s) { return ' ' + String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' '); };
    var PH = { P: 'Primary', S: 'Secondary', X: 'Special' }, KIND = { a: 'Local authority', y: 'County', c: 'Constituency', w: 'Ward' }, RANK = { a: 3, y: 2, c: 1, w: 0 };
    var SUBJ = [['english', 'English', 'reading writing oracy drama'], ['mathematics', 'Mathematics', 'maths'], ['science', 'Science', 'biology chemistry physics'], ['art-and-design', 'Art and design', ''], ['citizenship', 'Citizenship', ''], ['computing', 'Computing', 'computer science'], ['design-and-technology', 'Design and technology', 'dt cooking'], ['geography', 'Geography', ''], ['history', 'History', ''], ['languages', 'Languages', 'french german spanish mfl'], ['music', 'Music', ''], ['physical-education', 'Physical education', 'pe sport']]
      .map(function (s) { return { href: '/curriculum/?s=' + s[0], name: s[1], key: norm(s[1] + ' ' + s[2]) }; });
    var WRITE = [].map.call(document.querySelectorAll('#writing .wcard'), function (a) { var t = a.querySelector('.t').textContent; return { href: a.getAttribute('href'), name: t, key: norm(t) }; });
    var schools = null, areas = [], oe = new Set(), loading = null, pcsec = null;
    function load() {
      if (loading) return loading;
      loading = Promise.all([get('/attendance/data/schools.json'), get('/attendance/data/groups.json'), get('/assets/home/oe.json')]).then(function (r) {
        var d = r[0].data, g = r[1].data; oe = new Set(r[2].urn);
        schools = d.urn.map(function (u, i) { return { u: +u, name: d.name[i], sub: [PH[d.ph[i]], d.town[i], d.pc[i]].filter(Boolean).join(' · '), pc: d.pc[i], ax: 1, nk: norm(d.name[i]), key: norm(d.name[i] + ' ' + d.town[i]) + ' ' + (d.pc[i] + ' ' + d.pc[i].replace(' ', '')).toLowerCase() }; })
          .concat(r[2].only.map(function (o) { return { u: o[0], name: o[1], sub: [o[2], o[3]].filter(Boolean).join(' · '), pc: o[3], ax: 0, nk: norm(o[1]), key: norm(o[1] + ' ' + o[2]) + ' ' + (o[3] + ' ' + o[3].replace(' ', '')).toLowerCase() }; }));
        areas = g.id.map(function (id, i) { return { k: g.k[i], id: id, name: g.name[i], n: g.n[i], href: '/attendance/group/?k=' + g.k[i] + '&id=' + encodeURIComponent(id), key: norm(g.name[i]) }; });
      });
      loading.catch(function () { loading = null; });
      return loading;
    }
    var all = function (t) { return function (r) { return t.every(function (w) { return r.key.indexOf(' ' + w) >= 0; }); }; };
    function find(q) {
      var t = norm(q).split(/\s+/).filter(Boolean), ph = ' ' + t.join(' ');
      if (!t.length) return null;
      var sc = schools.filter(all(t)).map(function (r) { return [r.nk.indexOf(ph) === 0 ? 2 : t.every(function (w) { return r.nk.indexOf(' ' + w) >= 0; }) ? 1 : 0, r]; })
        .sort(function (a, b) { return b[0] - a[0] || a[1].name.localeCompare(b[1].name) || a[1].sub.localeCompare(b[1].sub); }).map(function (x) { return x[1]; });
      var m = q.toUpperCase().replace(/\s+/g, '').match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d)[A-Z]{2}$/);   // a home postcode: schools in the same sector, then district
      var ar = areas.filter(all(t)).sort(function (a, b) { return (b.key.indexOf(ph) === 0) - (a.key.indexOf(ph) === 0) || RANK[b.k] - RANK[a.k] || b.n - a.n; }), around = null;
      if (m && !sc.length) { var near = function (pre) { return schools.filter(function (r) { return r.pc.indexOf(pre) === 0; }); }; sc = near(m[1] + ' ' + m[2]); if (!sc.length) sc = near(m[1] + ' ');
        // and the areas those schools are in (pcsec.json, as the header's search does: sitefind.js)
        var z = pcsec && (pcsec[m[1] + ' ' + m[2]] || pcsec[Object.keys(pcsec).filter(function (k) { return k.indexOf(m[1] + ' ') === 0; })[0]]);
        if (z) { var by = function (k, id) { return areas.filter(function (a) { return a.k === k && a.id === id; })[0]; }; around = [].concat(z[1].map(function (id) { return by('c', id); }), z[0].map(function (id) { return by('a', id); }), z[2].map(function (id) { return by('w', id); })).filter(Boolean); } }
      if (around && around.length) ar = around;
      return { sc: sc, ar: ar, near: !!(around && around.length), su: SUBJ.filter(all(t)), wr: WRITE.filter(all(t)), lead: !!(around && around.length) || (ar.length && (ar[0].k === 'a' || ar[0].k === 'y') && ar[0].key.indexOf(ph) === 0) };
    }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
    // choosing "your school" (mine.js) uses this same search: each result is then a single button
    var M = window.MINE, label = document.querySelector('label[for=find]'), words = [label.textContent, input.placeholder], askB = $('mine-ask-b'), stopB = $('mine-stop-b');
    if (M && askB) {
      M.onpick = function (on) { label.textContent = on ? 'Choose your school or local authority' : words[0]; input.placeholder = on ? 'School, town, postcode or area' : words[1]; input.value = ''; close(); if (on) { input.focus(); input.closest('.find').scrollIntoView({ block: 'center' }); } };
      askB.addEventListener('click', M.start); stopB.addEventListener('click', function () { M.stop(); input.focus(); });
    }
    function choice(k, id, name, sub) {
      var b = el('button', 'fr', name); b.type = 'button'; b.append(el('small', '', sub));
      b.addEventListener('click', function () { b.disabled = true; M.choose(k, id).catch(function () { b.disabled = false; status.textContent = 'That did not load. Check the connection and try again.'; list.prepend(el('p', 'fnone', status.textContent)); }); }); return b;
    }
    function pickList(r) {
      list.textContent = ''; var las = r.ar.filter(function (x) { return x.k === 'a'; }).slice(0, 4), S = el('div', 'fg'), A = el('div', 'fg');
      if (las.length) { A.append(el('p', 'fh', 'Local authorities')); las.forEach(function (x) { A.append(choice('a', x.id, x.name, x.n + ' schools')); }); }
      if (r.sc.length) { S.append(el('p', 'fh', r.sc.length > 8 ? 'Schools, first 8 of ' + r.sc.length.toLocaleString('en-GB') : 'Schools')); r.sc.slice(0, 8).forEach(function (x) { S.append(choice('s', x.u, x.name, x.sub)); }); }
      (r.lead ? [A, S] : [S, A]).forEach(function (p) { if (p.children.length) list.append(p); });
      if (!list.children.length) list.append(el('p', 'fnone', 'Nothing matches. Try a town, a postcode or a shorter name.'));
      list.hidden = false; status.textContent = r.sc.length + ' schools and ' + las.length + ' local authorities found. Press the down arrow to move to the results.';
    }
    function link(href, text, cls) { var a = el('a', cls || '', text); a.href = href; return a; }
    function simple(title, rows, sub) {
      if (!rows.length) return null;
      var s = el('div', 'fg'); s.append(el('p', 'fh', title));
      rows.forEach(function (r) { var a = link(r.href, r.name, 'fr'); if (sub) a.append(el('small', '', sub(r))); s.append(a); }); return s;
    }
    function render(r) {
      if (M && M.picking) return pickList(r);
      list.textContent = '';
      var parts = [], sc = r.sc.slice(0, 6);
      var S = null; if (sc.length) {
        S = el('div', 'fg'); S.append(el('p', 'fh', r.sc.length > 6 ? 'Schools, first 6 of ' + r.sc.length.toLocaleString('en-GB') : 'Schools'));
        sc.forEach(function (x) { var d = el('div', 'fs'), n = el('div', 'fn', x.name); n.append(el('small', '', x.sub)); var l = el('div', 'fl');
          if (oe.has(x.u)) { var a = link(oePage(x.u), 'Report card'); a.setAttribute('aria-label', 'Report card: ' + x.name); l.append(a); }
          if (x.ax) { var b = link(axPage(x.u), 'Attendance'); b.setAttribute('aria-label', 'Attendance: ' + x.name); l.append(b); }
          d.append(n, l); S.append(d); });
      }
      var A = simple(r.near ? 'The areas these schools are in' : 'Areas', r.ar.slice(0, r.near ? 6 : 4), function (x) { return KIND[x.k] + ' · ' + x.n + (x.n === 1 ? ' school' : ' schools'); });
      parts = [simple('Draft curriculum', r.su, function () { return 'Beside today’s'; })].concat(r.lead ? [A, S] : [S, A], [simple('Writing', r.wr)]).filter(Boolean);
      if (!parts.length) parts = [el('p', 'fnone', 'Nothing matches. Try a town, a postcode or a shorter name.')];
      parts.forEach(function (p) { list.append(p); }); list.hidden = false;
      status.textContent = r.sc.length + ' schools, ' + r.ar.length + ' areas, ' + r.su.length + ' subjects found. Press the down arrow to move to the results.';
    }
    var close = function () { list.hidden = true; };
    function run() {
      var q = input.value.trim(); if (q.length < 2) { close(); status.textContent = ''; return; }
      if (!schools) { list.textContent = ''; list.append(el('p', 'fnone', 'Loading the list of schools…')); list.hidden = false; }
      var pc = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/.test(q.toUpperCase()) && !pcsec ? get('/attendance/data/pcsec.json').then(function (j) { pcsec = j; }).catch(function () { pcsec = {}; }) : null;
      Promise.all([load(), pc]).then(function () { if (input.value.trim() !== q) return; var r = find(q); if (r) render(r); else close(); })
        .catch(function () { list.textContent = ''; list.append(el('p', 'fnone', 'The list did not load. Check the connection and type again.')); list.hidden = false; });
    }
    input.addEventListener('focus', function () { load().catch(function () {}); if (input.value.trim().length > 1) run(); });
    input.addEventListener('input', run);
    var box = input.closest('.find');
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); input.focus(); return; }
      if (list.hidden) return;
      var ls = [].slice.call(list.querySelectorAll('a,button')), i = ls.indexOf(document.activeElement);
      if (e.key === 'Enter' && document.activeElement === input && ls[0]) { e.preventDefault(); ls[0].click(); }
      else if (e.key === 'ArrowDown' && ls.length) { e.preventDefault(); ls[Math.min(ls.length - 1, i + 1)].focus(); }
      else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i ? ls[i - 1] : input).focus(); }
    });
    document.addEventListener('pointerdown', function (e) { if (!box.contains(e.target)) close(); });
    box.addEventListener('focusout', function (e) { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(); });
  })();
})();
