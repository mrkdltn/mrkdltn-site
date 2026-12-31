/* A different finding on the home page each visit. The findings are written at build by scripts/home/findings.py.
   This browser remembers which ones it has shown (nothing is sent anywhere), so none comes round again until all have
   been seen. Going back to the page shows the same one. /finding/<key>/ (functions/finding/[key].js) is this page opened at
   a particular finding, with that finding's own share card; the older /?f=<key> still opens one too. */
(function () {
  'use strict';
  var box = document.getElementById('fd'), count = document.getElementById('fd-n'); if (!box || !window.fetch) return;
  var SEEN = 'hm-seen', NOW = 'hm-now';
  var read = function (s, k, or) { try { return JSON.parse(s.getItem(k)) || or; } catch (e) { return or; } };
  var save = function (s, k, v) { try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* private browsing: each visit is the first */ } };
  var store = function (n) { try { return window[n]; } catch (e) { return {getItem: function () { return null; }, setItem: function () {}}; } };
  var ls = store('localStorage'), ss = store('sessionStorage');
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  var any = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  /* The picture beside each finding (Mark, 30 December 2026), drawn from the finding's own figures and nothing else: a column for
     each figure, from zero, or, for a share with nothing to set beside it, 100 blocks with that many raised. It turns when
     dragged or with the arrow keys, builds once and stops. Everything in it is also in the words or the table beside it. */
  var NS = 'http://www.w3.org/2000/svg', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function solid(f) {
    var pc = /^\d+(\.\d+)?%$/.test(f.b) ? parseFloat(f.b) : null, V = f.v, W = 560, H = V.length > 1 ? 345 : 380, yaw = V.length > 1 ? -0.5 : -0.62, grow = still ? 1 : 0, B = [];
    if (V.length < 2 && pc === null) return null;
    if (V.length > 1) {
      var top = Math.max.apply(null, V.map(function (r) { return r[1]; })); if (!(top > 0) || V.some(function (r) { return r[1] < 0; })) return null;
      var n = V.length, st = Math.min(1.25, 5.4 / n), w = st * (n < 4 ? 0.62 : 0.74), none = !V.some(function (r) { return r[3]; });
      V.forEach(function (r, i) { B.push({x: (i - (n - 1) / 2) * st, z: 0, w: w, d: Math.max(0.5, Math.min(w, 0.9)), h: 3.1 * r[1] / top, on: r[3] || none && i === n - 1, t: r[2], l: r[0]}); });
    } else {
      for (var i = 0; i < 100; i++) { var p = Math.max(0, Math.min(1, pc - i)); B.push({x: (i % 10 - 4.5) * 0.46, z: (Math.floor(i / 10) - 4.5) * 0.46, w: 0.4, d: 0.4, h: 0.07 + 0.62 * p, on: p > 0}); }
    }
    var fig = el('div', 'fd-3'), s = document.createElementNS(NS, 'svg'), lab = V.length > 1 ? V.map(function (r) { return r[0] + ' ' + r[2]; }).join(', ') : f.b + ' as blocks raised out of 100';
    s.setAttribute('viewBox', '0 0 ' + W + ' ' + H); s.setAttribute('role', 'img'); s.setAttribute('aria-label', lab + '. Turns with the arrow keys.'); s.setAttribute('tabindex', '0'); fig.append(s);
    var tip = el('p', 'fd-tip', V.length > 1 ? 'Point at a column to read it. Drag to turn.' : 'Each block is one in every hundred. Drag to turn.'), rest = tip.textContent; fig.append(tip);
    var ON = ['#2C4A78', '#0B1A2E', '#16294A'], OFF = ['#DDE2EA', '#AAB4C3', '#C2C9D5'];
    function draw() {
      var pit = V.length > 1 ? 0.3 : 0.62, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), k = V.length > 1 ? 76 : 78, oy = V.length > 1 ? 296 : 206, out = '', words = '';
      var P = function (x, y, z) { return [W / 2 + (x * cy + z * sy) * k, oy - (y * cp - (-x * sy + z * cy) * sp) * k]; };
      var poly = function (a, c, i) { return '<path d="M' + a.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z" fill="' + c + '" stroke="' + c + '" stroke-width=".6" data-i="' + i + '"/>'; };
      B.map(function (b, i) { return [b, i, -b.x * sy + b.z * cy]; }).sort(function (a, b) { return a[2] - b[2]; }).forEach(function (q) {
        var b = q[0], i = q[1], g = Math.max(0, Math.min(1, grow * 1.6 - (B.length > 1 ? i / (B.length - 1) : 0) * 0.6)), h = V.length > 1 ? Math.max(0.02, b.h * g) : b.on ? 0.07 + (b.h - 0.07) * g : b.h, a = b.w / 2, d = b.d / 2, x = b.x, z = b.z, C = b.on ? ON : OFF;
        var side = function (nx, nz) { return -nx * sy + nz * cy > 0; };
        [[1, 0, [[x + a, z - d], [x + a, z + d]], 1], [-1, 0, [[x - a, z - d], [x - a, z + d]], 1], [0, 1, [[x - a, z + d], [x + a, z + d]], 2], [0, -1, [[x - a, z - d], [x + a, z - d]], 2]].forEach(function (m) {
          if (!side(m[0], m[1])) return; var e = m[2]; out += poly([P(e[0][0], 0, e[0][1]), P(e[1][0], 0, e[1][1]), P(e[1][0], h, e[1][1]), P(e[0][0], h, e[0][1])], C[m[3]], i);
        });
        out += poly([P(x - a, h, z - d), P(x + a, h, z - d), P(x + a, h, z + d), P(x - a, h, z + d)], C[0], i);
        if (V.length > 1 && grow > 0.95) { var t = P(x, h, 0); words += '<text x="' + t[0].toFixed(1) + '" y="' + (t[1] - 17).toFixed(1) + '" text-anchor="middle"' + (b.on ? ' class="on"' : '') + (B.length > 6 ? ' style="font-size:17px"' : '') + '>' + b.t.replace(/[<&]/g, '') + '</text>'; }
      });
      s.innerHTML = out + words;
    }
    draw();
    if (!still) { var t0 = 0, step = function (t) { t0 = t0 || t; var u = Math.min(1, (t - t0) / 900); grow = 1 - Math.pow(1 - u, 3); draw(); if (u < 1 && s.isConnected) requestAnimationFrame(step); else { grow = 1; draw(); } }; requestAnimationFrame(step); }
    var turn = function (v) { yaw = Math.max(-1.15, Math.min(1.15, v)); grow = 1; draw(); }, dn = null;
    s.addEventListener('pointerdown', function (e) { dn = [e.clientX, yaw]; });
    s.addEventListener('pointermove', function (e) {
      if (dn) { if (Math.abs(e.clientX - dn[0]) > 4) { try { s.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } turn(dn[1] + (e.clientX - dn[0]) * 0.008); } return; }
      var i = e.target.getAttribute('data-i'); tip.textContent = i !== null && V.length > 1 ? V[i][0] + ': ' + V[i][2] : rest;
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { s.addEventListener(n, function (e) { var i = e.target.getAttribute('data-i'); if (dn && Math.abs(e.clientX - dn[0]) < 5 && i !== null && V.length > 1) tip.textContent = V[i][0] + ': ' + V[i][2]; dn = null; }); });
    s.addEventListener('pointerleave', function () { if (!dn) tip.textContent = rest; });
    s.addEventListener('keydown', function (e) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); turn(yaw + (e.key === 'ArrowLeft' ? -0.15 : 0.15)); });
    return fig;
  }

  fetch('/assets/home/findings.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
    var all = j.f, by = {}; all.forEach(function (f) { by[f.k] = f; });
    var seen = read(ls, SEEN, []).filter(function (k) { return by[k]; });

    // a family is drawn first and then a finding within it, so that a large family does not crowd out the rest;
    // not a family from the last four, nor the tool just shown, while there is a choice
    function next() {
      var done = {}; seen.forEach(function (k) { done[k] = 1; });
      var left = all.filter(function (f) { return !done[f.k]; });
      if (!left.length) { seen = seen.slice(-1); left = all.filter(function (f) { return f.k !== seen[0]; }); }
      var late = seen.slice(-4).map(function (k) { return by[k].g; }), last = seen.length ? by[seen[seen.length - 1]].n : '';
      var fresh = left.filter(function (f) { return late.indexOf(f.g) < 0; }), other = fresh.filter(function (f) { return f.n !== last; });
      var pool = other.length ? other : fresh.length ? fresh : left, fam = {};
      pool.forEach(function (f) { fam[f.g] = 1; });
      var g = any(Object.keys(fam)); return any(pool.filter(function (f) { return f.g === g; }));
    }

    function show(f, byUser) {
      seen = seen.filter(function (k) { return k !== f.k; }); seen.push(f.k); save(ls, SEEN, seen); save(ss, NOW, f.k);
      var w = el('div', 'fd-w'), b = el('p', 'fd-b', f.b), acts = el('p', 'fd-a'), go = el('a', 'btn', f.c), more = el('button', 'btn quiet', 'Show me another'), link = el('button', 'fd-l', 'Copy link'), li = el('a', 'fd-l', 'Share on LinkedIn');
      var here = location.origin + '/finding/' + f.k + '/';
      b.classList.toggle('long', f.b.length > 6 || /→/.test(f.b));
      go.href = f.u; more.type = link.type = 'button'; li.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(here); li.target = '_blank'; li.rel = 'noopener'; li.append(el('span', 'vh', ' (opens in a new tab)')); acts.append(go, more, link, li);
      w.append(el('h2', 'fd-t', f.t), el('p', 'fd-d', f.d));
      if (f.v.length) {
        var top = Math.max.apply(null, f.v.map(function (r) { return r[1]; })) || 1, t = el('table', 'fd-v'), body = el('tbody');
        t.append(el('caption', 'vh', 'The figures behind this finding'), body);
        f.v.forEach(function (r) {
          var tr = el('tr', r[3] ? 'on' : ''), th = el('th', '', r[0]), bar = el('td', 'fd-x'), i = el('i'); th.scope = 'row';
          i.style.width = Math.max(0.6, 100 * Math.max(0, r[1]) / top) + '%'; bar.append(i); bar.setAttribute('aria-hidden', 'true'); tr.append(th, bar, el('td', 'num', r[2])); body.append(tr);
        });
        w.append(t);
      }
      w.append(el('p', 'fd-s', f.n + '. Source: ' + f.s + '.'), acts);
      var pic = solid(f), left = el('div', 'fd-l1'); left.append(b); if (pic) left.append(pic); left.classList.toggle('alone', !pic); box.replaceChildren(left, w);
      count.textContent = seen.length < 2 ? 'One of ' + all.length + ', worked out from the Explorers’ data' : 'You have seen ' + seen.length + ' of ' + all.length;
      more.addEventListener('click', function () { if (asked) history.replaceState(null, '', '/'); show(next(), true); });
      link.addEventListener('click', function () {
        var u = here, ok = function () { link.textContent = 'Link copied'; };
        if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function () { prompt('Copy this link', u); }); else prompt('Copy this link', u);
      });
      if (byUser) { more.focus({preventScroll: true}); var y = box.parentNode.getBoundingClientRect().top; if (y < 0) scrollTo(0, scrollY + y - 12); }
    }

    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var asked = new URLSearchParams(location.search).get('f'), back = nav && nav.type === 'back_forward' ? read(ss, NOW, '') : '';
    asked = (location.pathname.match(/^\/finding\/([\w-]+)\/?$/) || [])[1] || asked;
    show(by[asked] || by[back] || next());
    if (by[asked]) box.closest('section').scrollIntoView();
  }).catch(function () { /* the finding written into the page stays */ });
})();
