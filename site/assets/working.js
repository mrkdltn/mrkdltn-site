/* Show Your Working: any school's figures beside the country's, as a story to tap through (site/working/, /working/<urn>/).
   One set of 420 dots runs through all of it and regroups for every card: the year, the sessions of a school year, the similar
   schools, a line through the years, a headline figure, a score. Each regrouping plays once and then stops; nothing loops,
   nothing moves on by itself, and with reduced motion the dots are simply there.
   Records: scripts/home/working.py. Which school is chosen, what is guessed and what is typed stay in this page; nothing is sent. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, main = $('#main'), nav = $('.y-n'), back = $('#y-back'), next = $('#y-next'), anew = $('#y-new'), bar = $('.y-bar'), say = $('.y-say[role]'), wipe = $('.y-wipe'), cv = $('.y-dots');
  var calm = matchMedia('(prefers-reduced-motion: reduce)'), INK = '#0B1A2E', WHITE = '#FFFFFF', GOLD = '#EDBB3C', PINK = '#9CCBEA', VIOLET = '#1C4587', MINT = '#CFE4E0', PAPER = '#F8F3E8', LILAC = '#C9D6EC';
  var GN = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement'], GC = ['#0176E0', '#33903C', '#5CD168', '#FF8341', '#CE1E02'], GT = [WHITE, WHITE, INK, INK, WHITE];
  var AREA = ['Achievement', 'Curriculum and teaching', 'Inclusion', 'Attendance and behaviour', 'Personal development and wellbeing', 'Leadership and governance'];
  var local = /^(localhost|127\.)/.test(location.hostname), M = null, S = null, ID = '', cards = [], at = 0, scores = [], moment = { tag: '', own: '' }, tap = null;
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function btn(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function one(v) { return (Math.round(Math.abs(v) * 10 + 1e-9) / 10).toFixed(1); }
  function pc(v) { return one(v / 100) + '%'; }          // stored in hundredths of a point, rounded once
  function num(v) { return v.toLocaleString('en-GB'); }
  function day(iso, y) { return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', y ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' }); }
  function today() { return new Date().toISOString().slice(0, 10); }

  // ---------- the dots ----------
  var N = 420, dots = [], order = [], seed = 7, i, j, o;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (i = 0; i < N; i++) { order.push(i); dots.push({ x: 0, y: 0, r: 0, c: [255, 197, 49], a: 0, vx: 0, vy: 0, w: 0, t: null }); }
  for (i = N - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); o = order[i]; order[i] = order[j]; order[j] = o; }
  var rgb = {}; function hex(h) { return rgb[h] || (rgb[h] = [1, 3, 5].map(function (k) { return parseInt(h.substr(k, 2), 16); })); }
  var ctx = cv.getContext('2d'), W = 0, H = 0, running = 0, born = 0, labels = [], labelInk = WHITE, finger = null, lift = 0, idle = 0;
  function fit() { var d = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function wake() { idle = 0; if (!running) { running = 1; requestAnimationFrame(step); } }
  function form(L, ox, oy, o) {          // L: {d: [[x, y, r, colour, alpha]], l: [[x, y, text, align]]} in the box that starts at ox, oy
    var cx = tap ? tap.x : W / 2, cy = tap ? tap.y : H / 2; labels = (L.l || []).map(function (l) { return [l[0] + ox, l[1] + oy, l[2], l[3]]; }); labelInk = o.ink || WHITE; if (!o.quick) born = performance.now();
    dots.forEach(function (p, k) {
      var t = L.d[order[k]]; p.t = t ? [t[0] + ox, t[1] + oy, t[2], hex(t[3]), t[4] == null ? 1 : t[4]] : [p.x, p.y, 0, p.c, 0];
      if (calm.matches || o.still) { p.x = p.t[0]; p.y = p.t[1]; p.r = p.t[2]; p.c = p.t[3].slice(); p.a = p.t[4]; p.vx = p.vy = p.w = 0; return; }
      if (p.a < .02 && t) { p.x = p.t[0] + (rnd() - .5) * 60; p.y = p.t[1] + (rnd() - .5) * 60; }
      p.w = o.quick ? 0 : Math.round(rnd() * 16);
      if (o.burst) { var dx = p.x - cx || 1, dy = p.y - cy || 1, m = Math.sqrt(dx * dx + dy * dy), f = 14 + rnd() * 22; p.vx += dx / m * f; p.vy += dy / m * f; }
    });
    wake();
  }
  var last = 0, owed = 0, clip = null;          // clip: a card longer than the screen keeps its dots inside the part that scrolls
  function step(now) {          // the same pace on a 60 and a 120 Hz screen
    owed = Math.min(3, owed + (last && now - last < 200 ? (now - last) / 16.7 : 1)); last = now; var move = 1; while (owed >= 1) { move = push(); owed--; }
    ctx.clearRect(0, 0, W, H); ctx.save(); if (clip) { ctx.beginPath(); ctx.rect(0, clip[0], W, clip[1] - clip[0]); ctx.clip(); }
    dots.forEach(function (p) { if (p.a > .01 && p.r > .1) { ctx.globalAlpha = Math.min(1, p.a); ctx.fillStyle = 'rgb(' + p.c.map(Math.round) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); } });
    if (labels.length) { var f = calm.matches ? 1 : Math.max(0, Math.min(1, (performance.now() - born - 450) / 350)); ctx.globalAlpha = f; writeLabels(ctx, labels, labelInk, 14); if (f < 1) move = 1; }
    ctx.restore(); ctx.globalAlpha = 1; idle = move || finger ? 0 : idle + 1;
    if (idle < 3) requestAnimationFrame(step); else { running = 0; last = owed = 0; }
  }
  function push() {
    var move = 0;
    dots.forEach(function (p) {
      var t = p.t, h; if (!t) return;
      if (p.w > 0) { p.w--; p.x += p.vx; p.y += p.vy; p.vx *= .9; p.vy *= .9; move = 1; return; }
      p.vx = (p.vx + (t[0] - p.x) * .055) * .79; p.vy = (p.vy + (t[1] - p.y) * .055) * .79;
      if (finger) { var dx = p.x - finger.x, dy = p.y - finger.y, q = dx * dx + dy * dy; if (q < 4900) { var m = Math.sqrt(q) || 1; p.vx += dx / m * (70 - m) * .09; p.vy += dy / m * (70 - m) * .09; } }
      p.x += p.vx; p.y += p.vy; p.r += (t[2] - p.r) * .16; p.a += (t[4] - p.a) * .16; for (h = 0, p.c = p.c.slice(); h < 3; h++) p.c[h] += (t[3][h] - p.c[h]) * .16;
      if (Math.abs(p.vx) + Math.abs(p.vy) > .04 || Math.abs(t[0] - p.x) + Math.abs(t[1] - p.y) > .3 || Math.abs(t[4] - p.a) > .02) move = 1;
    });
    return move;
  }
  function writeLabels(c, L, ink, size) { c.fillStyle = ink; c.font = '700 ' + size + 'px "Hanken Grotesk",sans-serif'; c.textBaseline = 'middle'; L.forEach(function (l) { c.textAlign = l[3] || 'center'; c.fillText(l[2], l[0], l[1]); }); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; }
  addEventListener('pointermove', function (e) { if (calm.matches || !dots[0].t || e.target.closest && e.target.closest('.y-draw')) return; finger = { x: e.clientX, y: e.clientY }; wake(); clearTimeout(lift); lift = setTimeout(function () { finger = null; }, 120); }, { passive: true });

  // ---------- what the dots can be ----------
  var pad = document.createElement('canvas');
  function filled(draw, cols) {          // the finest grid of dots that fills a shape and uses no more than all of them
    return function (w, h) {
      var k = Math.min(1, 700 / Math.max(w, h)), pw = pad.width = Math.max(1, Math.round(w * k)), ph = pad.height = Math.max(1, Math.round(h * k)), c = pad.getContext('2d', { willReadFrequently: true }); draw(c, pw, ph);
      var px = c.getImageData(0, 0, pw, ph).data, lo = 1.5, hi = 60, best = [], n, s, x, y, row, pt;
      for (n = 0; n < 14; n++) {
        s = (lo + hi) / 2; pt = []; for (y = s / 2, row = 0; y < ph; y += s * .87, row++) for (x = row % 2 ? s : s / 2; x < pw; x += s) if (px[(Math.floor(y) * pw + Math.floor(x)) * 4 + 3] > 120) pt.push([x, y]);
        if (pt.length > N) lo = s; else { hi = s; best = pt; best.s = s; }
      }
      return { d: best.map(function (p, i) { return [p[0] / k, p[1] / k, best.s * .47 / k, cols[(i * 7 + Math.floor(i / 9)) % cols.length]]; }) };
    };
  }
  function text(str, cols) {          // as wide as the space, and up to twice its natural height; a year goes on two lines where the space is tall
    return filled(function (c, w, h) {
      var L = /^20\d\d$/.test(str) && h > w * .85 ? [str.slice(0, 2), str.slice(2)] : [str], each = h / L.length, size = 200, set = function () { c.font = '900 ' + size + 'px "Hanken Grotesk",sans-serif'; }; set();
      size *= w * .97 / Math.max.apply(null, L.map(function (l) { return c.measureText(l).width; })); set(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      var m = c.measureText(L[0]), tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, sy = Math.min(L.length > 1 ? 1.3 : 2, each * .95 / tall), sx = Math.min(1, sy * 1.25), step = Math.min(each, tall * sy + w * .05);
      L.forEach(function (l, i) { c.setTransform(sx, 0, 0, sy, w / 2, h / 2 + (i - (L.length - 1) / 2) * step + sy * (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); c.fillText(l, 0, 0); }); c.setTransform(1, 0, 0, 1, 0, 0);
    }, cols);
  }
  function sessions(v, ink, gone) {          // 400 sessions, with v% of them missed
    return function (w, h) {
      var off = function (c) { return Math.abs(Math.log(c * c / 400 / (w / h))); }, c = [10, 16, 20, 25, 40].reduce(function (a, b) { return off(b) < off(a) ? b : a; }), rows = 400 / c, s = Math.min(w / c, h / rows), x0 = (w - s * c) / 2, y0 = (h - s * rows) / 2, miss = Math.round(v * 4), d = [];
      for (var i = 0; i < 400; i++) { var m = i >= 400 - miss; d.push([x0 + s * (i % c + .5), y0 + s * (Math.floor(i / c) + .5), s * .39, m ? gone : ink]); } return { d: d };
    };
  }
  function parts(P) {          // 400 dots shared out between destinations, in order
    return function (w, h) {
      var L = sessions(0, INK, INK)(w, h), tot = P.reduce(function (a, q) { return a + q[0]; }, 0), k = 0, upto = 0; L.d.forEach(function (d, i) { while (k < P.length - 1 && i >= Math.round(400 * (upto + P[k][0]) / tot)) { upto += P[k][0]; k++; } d[3] = P[k][1]; }); return L;
    };
  }
  function swarm(vals, own, fmt, col, hot, name) {          // each similar school at its own figure, and this one among them
    return function (w, h) {
      var all = own == null ? vals : vals.concat(own), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), r = Math.min(13, Math.max(6, Math.min(w / 36, h / 16))), L = r * 2.6, X = function (v) { return L + (w - 2 * L) * (v - lo) / ((hi - lo) || 1); }, mid = h * .5, d = [], put = [], me = null;
      var place = function (v, r) { var x = X(v), y = mid; for (var k = 0; k < 80; k++) { y = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * r * .5; if (put.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) >= p[2] + r + 1; })) break; } put.push([x, y, r]); return [x, y]; };
      if (own != null) me = place(own, r * 2.1);
      vals.slice().sort(function (a, b) { return a - b; }).forEach(function (v) { var p = place(v, r); d.push([p[0], p[1], r, col, .9]); });
      var foot = Math.min(h - 10, Math.max.apply(null, put.map(function (p) { return p[1] + p[2]; })) + 20), l = [[L - r, foot, fmt(lo), 'left'], [w - L + r, foot, fmt(hi), 'right']];
      if (me) { d.push([me[0], me[1], r * 2.1, hot]); var top = Math.max(10, Math.min.apply(null, put.map(function (p) { return Math.abs(p[0] - me[0]) < 64 ? p[1] - p[2] : h; })) - 16); l.push([Math.max(52, Math.min(w - 52, me[0])), top, name]); }
      return { d: d, l: l };
    };
  }
  function lines(o) {          // absence by year: {y: [years], top, L: [[values, dots, size, colour, alpha, name]]}; a value not there yet is left out
    return function (w, h) {
      var q = room(w), n = o.y.length, foot = q.big ? 46 : 26, head = q.big ? 20 : 12, X = function (i) { return q.l + (w - q.l - q.r) * (o.y[i] - o.y[0]) / (o.y[n - 1] - o.y[0]); }, Y = function (v) { return head + (h - foot - head) * (1 - v / o.top); }, d = [], l = [], k, ends = [];
      for (k = 0; k < 40; k++) d.push([q.l + (w - q.l - q.r) * k / 39, Y(0), q.big ? 2.4 : 1.3, o.ink, .4]);
      o.L.forEach(function (s) {
        var P = []; s[0].forEach(function (v, i) { if (v != null) P.push([X(i), Y(v)]); }); if (!P.length) return; var len = [0]; for (k = 1; k < P.length; k++) len.push(len[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
        var all = len[len.length - 1], m = all ? Math.min(s[1], Math.ceil(all / (s[2] * (q.big ? 2 : 1) * 1.7))) : 1, j = 0; for (k = 0; k < m; k++) { var t = m > 1 ? all * k / (m - 1) : 0; while (j < P.length - 2 && len[j + 1] < t) j++; var f = P.length > 1 && len[j + 1] > len[j] ? (t - len[j]) / (len[j + 1] - len[j]) : 0, z = P[Math.min(j + 1, P.length - 1)]; d.push([P[j][0] + (z[0] - P[j][0]) * f, P[j][1] + (z[1] - P[j][1]) * f, s[2] * (q.big ? 2 : 1), s[3], s[4]]); }
        if (s[5]) ends.push([P[P.length - 1][1], s[5]]);
      });
      var gap = q.big ? 34 : 18; ends.sort(function (a, b) { return a[0] - b[0]; }); ends.forEach(function (e, i) { if (i) e[0] = Math.max(e[0], ends[i - 1][0] + gap); }); for (k = ends.length - 1; k >= 0; k--) ends[k][0] = Math.min(ends[k][0], (k === ends.length - 1 ? Y(0) : ends[k + 1][0] - gap)); ends.forEach(function (e) { l.push([w - q.r + 10, e[0], e[1], 'left']); });
      l.push([0, Y(o.top), o.top + '%', 'left'], [0, Y(0), '0', 'left'], [X(0), h - foot / 2 + 4, year(o.y[0]), 'left'], [X(n - 1), h - foot / 2 + 4, year(o.y[n - 1]), 'right']); return { d: d, l: l };
    };
  }
  function room(w) { return w === 920 ? { big: 1, l: 84, r: 130 } : { l: 38, r: 66 }; }          // 920: the width inside a saved slide
  function year(y) { return y + '/' + String(+y + 1).slice(2); }
  function ring(v, on, off) {
    return function (w, h) {
      var R = Math.min(w, h) / 2 - 6, d = [], k, i; for (k = 0; k < 4; k++) for (i = 0; i < 100; i++) { var a = -Math.PI / 2 + 2 * Math.PI * (i + .5) / 100, q = R * (1 - k * .075); d.push([w / 2 + q * Math.cos(a), h / 2 + q * Math.sin(a), R * .027, i < v ? on : off, i < v ? 1 : .3]); } return { d: d, mid: String(v) };
    };
  }
  function heart(cols) {
    return filled(function (c, w, h) {
      var s = Math.min(w / 34, h / 31); c.beginPath(); for (var i = 0; i <= 120; i++) { var t = 2 * Math.PI * i / 120; c.lineTo(w / 2 + s * 16 * Math.pow(Math.sin(t), 3), h / 2 - s * 2.5 - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))); } c.fill();
    }, cols);
  }
  function field(col) { return function (w, h) { var d = []; for (var i = 0; i < N; i++) { var q = Math.sqrt(i / N); d.push([w / 2 + q * w * .5 * Math.cos(i * 2.399963), h / 2 + q * h * .5 * Math.sin(i * 2.399963), 2.6, col, .7]); } return { d: d }; }; }

  // ---------- a card on the page ----------
  function title(t, cls) { var h = el('h1', 'y-t' + (cls ? ' ' + cls : '')); h.append(el('span', 'y-say', t)); t.split(' ').forEach(function (w, i) { var o = el('span', 'w'); o.style.setProperty('--i', i); o.setAttribute('aria-hidden', 'true'); o.append(el('span', '', w)); h.append(i ? ' ' : '', o); }); return h; }
  function table(rows) {
    var top = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1, t = el('table', 'y-r y-in'), b = el('tbody');
    rows.forEach(function (r) { var tr = el('tr', r[3] ? 'on' : ''), th = el('th', '', r[0]), x = el('td'), i = el('i'); th.scope = 'row'; x.setAttribute('aria-hidden', 'true'); i.style.width = Math.max(1, 100 * r[1] / top) + '%'; x.append(i); tr.append(th, x, el('td', 'f', r[2])); b.append(tr); }); t.append(b); return t;
  }
  function show(o) {          // draw card `at`; o.same: the same card after a guess
    o = o || {}; var c = cards[at], x = el('div', 'y-x'), d = el('div', 'y-d'); main.className = 'y-c' + (c.over ? ' over' : '');
    if (c.k) x.append(el('p', 'y-k y-in', c.k)); x.append(title(c.t, c.cls)); if (c.p) x.append(el('p', 'y-p y-in', c.p));
    if (c.rows) x.append(table(c.rows)); if (c.extra) c.extra(x); if (c.s) x.append(el('p', 'y-s y-in', c.s));
    nav.hidden = !S; anew.hidden = !S; back.style.visibility = at ? '' : 'hidden'; next.hidden = at === cards.length - 1;  next.textContent = at ? c.ask ? 'Skip' : 'Next' : 'Start'; next.className = 'y-b' + (c.ask ? '' : ' go');
    if (c.stage && c.ask) c.stage(d); how.hidden = !S || !c.w; main.replaceChildren(x, d); if (main.scrollHeight > main.clientHeight + 1) main.classList.add('over'); main.scrollTop = 0; paint(c, o.same);
    bar.replaceChildren.apply(bar, S ? cards.map(function (q, i) { return el('i', i <= at ? i === at ? 'on now' : 'on' : ''); }) : []);
    say.textContent = (S ? 'Card ' + (at + 1) + ' of ' + cards.length + '. ' : '') + c.t; if (o.focus !== false) main.focus({ preventScroll: true });
    requestAnimationFrame(function () { dotsTo({ burst: c.burst }); });
  }
  function dotsTo(o) {
    var c = cards[at], d = main.querySelector('.y-d'), q = main.getBoundingClientRect(); if (!d || !c.dots) return; clip = main.scrollHeight > main.clientHeight + 1 ? [q.top, q.bottom] : null; var b = d.getBoundingClientRect(), L = b.width < 20 || b.height < 20 ? { d: [] } : c.dots(b.width, b.height); o.ink = c.ink; form(L, b.left, b.top, o);
    main.querySelectorAll('.y-mid').forEach(function (n) { n.remove(); }); if (L.mid) { var m = el('b', 'y-mid', L.mid); m.style.fontSize = Math.min(b.width, b.height) * .32 + 'px'; d.append(m); }
  }
  function paint(c, same) {
    var r = document.body.style; r.setProperty('--bg', c.bg); r.setProperty('--ink', c.ink); r.setProperty('--hot', c.hot || GOLD); document.querySelector('meta[name=theme-color]').content = c.bg;
    if (same) return; var n = el('div'), keep = function () { while (wipe.firstChild && wipe.firstChild !== n) wipe.firstChild.remove(); }; n.style.cssText = 'position:absolute;inset:0;background:' + c.bg; wipe.append(n);
    if (calm.matches || !n.animate) return keep();
    var x = tap ? tap.x : innerWidth / 2, y = tap ? tap.y : innerHeight, q = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    n.animate([{ clipPath: 'circle(0 at ' + x + 'px ' + y + 'px)' }, { clipPath: 'circle(' + q + 'px at ' + x + 'px ' + y + 'px)' }], { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)' }).onfinish = keep;
  }
  function go(n) { if (!S || n < 0 || n >= cards.length || n === at) return; at = n; show(); }
  next.addEventListener('click', function () { go(at + 1); }); back.addEventListener('click', function () { go(at - 1); });
  addEventListener('pointerdown', function (e) { tap = { x: e.clientX, y: e.clientY }; }, { capture: true, passive: true });
  var sx = null, swiped = 0;
  main.addEventListener('click', function (e) {          // anywhere that is not a control: the left third goes back, the rest goes on
    if (!S || Date.now() - swiped < 500 || e.target.closest('button,a,input,label,li') || cards[at].ask || String(getSelection())) return; var b = e.clientX < innerWidth * .3; go(at + (b ? -1 : 1));
  });
  addEventListener('keydown', function (e) { if (!S || sheet.open || e.target.closest('input') || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowRight') { tap = null; go(at + 1); } if (e.key === 'ArrowLeft') { tap = null; go(at - 1); } });
  main.addEventListener('touchstart', function (e) { sx = e.target.closest('input,.y-draw') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  main.addEventListener('touchend', function (e) { if (!sx) return; var t = e.changedTouches[0], dx = t.clientX - sx[0]; if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(t.clientY - sx[1])) { swiped = Date.now(); go(at + (dx < 0 ? 1 : -1)); } sx = null; }, { passive: true });
  var rs = 0; addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(function () { fit(); dotsTo({ still: true }); }, 120); });
  main.addEventListener('scroll', function () { dotsTo({ still: true }); }, { passive: true });

  // ---------- guesses ----------
  function mark(v, i) { scores[i] = Math.max(0, Math.min(100, Math.round(v))); if (navigator.vibrate) try { navigator.vibrate(v >= 75 ? [30, 40, 30] : 25); } catch (e) { /* no matter */ } return scores[i]; }
  function verdict(v) { return (v >= 90 ? 'Superb' : v >= 75 ? 'Very close' : v >= 50 ? 'Not far off' : 'A surprise') + ': ' + v + ' out of 100'; }
  function pill(t) { return function (x) { x.append(el('p', 'y-v y-in', t)); }; }
  function slider(o) {          // {min, max, step, start, fmt, unit, label, move(v), lock(v)}
    return function (x) {
      var g = el('div', 'y-g y-in'), out = el('output'), r = el('input'), v0 = el('span', '', o.fmt(o.start)), b = btn('y-b go', 'That’s my guess', function () { o.lock(+r.value); }); out.append(v0, el('small', '', o.unit));
      r.type = 'range'; r.min = o.min; r.max = o.max; r.step = o.step; r.value = o.start; r.setAttribute('aria-label', o.label); r.setAttribute('aria-valuetext', o.fmt(o.start) + ' ' + o.unit);
      r.addEventListener('input', function () { v0.textContent = o.fmt(+r.value); r.setAttribute('aria-valuetext', o.fmt(+r.value) + ' ' + o.unit); cards[at].dots = o.move(+r.value); dotsTo({ quick: true }); }); g.append(out, r, b); x.append(g);
    };
  }

  function two(v) { return (Math.round(v) / 100).toFixed(2) + '%'; }
  function ends(v, p) { return v < 0 ? ' → below 0, so 0' : ' → ' + p; }
  function moved(v) { var q = Math.round(Math.abs(v) * 10 + 1e-9) / 10; return q ? (v > 0 ? 'up ' : 'down ') + q.toFixed(1) + (q === 1 ? ' point' : ' points') : 'no change'; }

  // ---------- the working: a page of squared paper behind every figure ----------
  var sheet = el('dialog', 'y-sh'), how = btn('y-b sm', 'Show the working', function () { working(); }); how.id = 'y-how'; how.hidden = true; nav.insertBefore(how, next); document.body.append(sheet);
  function working() {
    var c = cards[at], l = el('ol'), h = el('h2', '', 'The working'); h.id = 'y-sh-h'; sheet.setAttribute('aria-labelledby', 'y-sh-h'); if (!c.w) return;
    c.w.forEach(function (r, i) { var li = el('li'); li.style.setProperty('--i', i); li.append(el('span', '', r[0])); if (r[1]) li.append(el('b', '', r[1])); l.append(li); });
    sheet.replaceChildren(h, l, el('p', '', 'Source: ' + c.s), btn('y-b go sm', 'Close', function () { sheet.close(); })); if (!c.s) sheet.querySelector('p').remove(); sheet.showModal(); sheet.scrollTop = 0;
  }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });

  // ---------- the story ----------
  function story() {
    var s = S, m = M, eng = ID === 'E', K = [], g = 0, ph = { Primary: 'primary', Secondary: 'secondary', Special: 'special' }[s.p], most = Math.max.apply(null, s.n.split(' ').map(function (w) { return w.length; }));
    var here = eng ? 'England' : 'This school', size = s.n.length > 34 || most > 14 ? 'long' : '', place = [s.p ? s.p + ' school' : '', town(s.t)].filter(Boolean).join(', ');
    K.push({ bg: VIOLET, ink: WHITE, hot: GOLD, k: [place, M.ed].filter(Boolean).join(' · '), t: 'Show your working, ' + s.n + '.', cls: size, p: 'Guess first, then see the real figures and how each one was worked out. It takes about three minutes.', dots: text(yr(), [GOLD, GOLD, GOLD, PINK, WHITE]), cover: 1 });

    if (s.w) (function () {
      var E = m.who[s.p], say = function (v) { return v < 0 ? 'under 10 pupils' : Math.round(v) + '%'; }, R = [], f = s.w[0];
      [['Free school meals', 0], ['English not first language', 1], ['Special needs (SEND)', 2]].forEach(function (q) { if (q[1] === 2 && s.p === 'Special') return; R.push([q[0], Math.max(0, s.w[q[1]]), say(s.w[q[1]]) + ' (' + Math.round(E[q[1]]) + '%)', 1]); });
      K.push({ bg: MINT, ink: INK, hot: VIOLET, k: 'Who comes here', cls: 'long', t: f < 0 ? 'Fewer than 10 pupils here are eligible for free school meals.' : Math.round(f) + '% of pupils here are eligible for free school meals.', p: (s.p === 'Special' ? '' : '“Similar schools”, from here on, have the most similar pupils. ') + 'England’s ' + ph + ' schools are in brackets.', rows: R, dots: sessions(Math.max(0, f), WHITE, VIOLET), img: 1,
        w: [['Divide the pupils in each group by all the pupils on roll. A pupil can be in more than one group.', 'group ÷ all pupils'], ['England: the same sum, with every state-funded ' + ph + ' school in the file added together. SEND means SEN support or an education, health and care plan.', E.slice(0, s.p === 'Special' ? 2 : 3).map(function (v) { return one(v) + '%'; }).join(', ')], ['A group of fewer than 10 pupils is not given a figure.', '']], s: 'DfE, school census, January 2026, published 4 and 11 June 2026. Each dot: one in 400 pupils; violet, free school meals.' });
    })();

    if (s.a) (function (i) {
      var v = s.a[0] / 100, top = v > 15 || s.p === 'Special' ? 40 : 20, z = top * .3, near = s.a[2] != null && s.a[3] >= 10;
      var c = { bg: GOLD, ink: INK, hot: VIOLET, k: 'Your first guess', t: eng ? 'How much school did England miss?' : 'How much school was missed here?', p: 'Out of every 100 sessions, over the autumn and spring terms of 2025/26. A session is half a day. Each dot is one in every 400.', ask: 1, dots: sessions(top / 4, INK, WHITE) };
      c.extra = slider({ min: 0, max: top, step: .5, start: top / 4, unit: 'in every 100 missed', label: 'Sessions missed in every 100', fmt: String, move: function (q) { return sessions(q, INK, WHITE); }, lock: function (q) {
        var p = mark(100 - 100 * Math.abs(q - v) / z, i), miss = one(v); c.ask = 0; c.k = 'You said ' + q + ' in every 100'; c.t = miss + '% of school was missed. ' + (100 - miss).toFixed(1) + '% was not.'; c.p = ''; c.w = [['Add up every session missed and divide by every session there could have been.', 'missed ÷ possible = ' + pc(s.a[0])], near && ['Similar schools: the same sum, with all ' + s.a[3] + ' schools’ sessions added together.', 'missed ÷ possible = ' + pc(s.a[2])], s.a[1] != null && ['The change on a year earlier, taken before rounding.', two(s.a[0]) + ' − ' + two(s.a[1]) + ' → ' + moved((s.a[0] - s.a[1]) / 100)], ['Your score: 100, less your distance from the answer. ' + z + ' or more away scores nothing.', '100 − 100 × ' + Math.abs(q - v).toFixed(2) + ' ÷ ' + z + ends(100 - 100 * Math.abs(q - v) / z, p)]].filter(Boolean); c.s = 'DfE, Absence by school, autumn and spring terms of 2025/26, published 15 October 2026.' + (near ? ' Similar schools: the ' + s.a[3] + ' most like this one, from the Attendance Explorer.' : ''); c.dots = sessions(v, INK, WHITE); c.extra = pill(verdict(p)); c.img = 1;
        c.rows = [[here, s.a[0], pc(s.a[0]), 1], s.a[1] != null && ['A year earlier', s.a[1], pc(s.a[1])], near && ['Similar schools', s.a[2], pc(s.a[2])], !eng && ['England, ' + ph, s.a[4], pc(s.a[4])]].filter(Boolean); show({ same: 1 });
      } }); K.push(c);
    })(g++);

    if (s.i && !eng) (function (i) {
      var v = Math.min(100, 100 * s.i[0] / s.a[0]), near = s.i[1] != null && s.a[2] && s.a[3] >= 10, pct = function (q) { return Math.round(q) + '%'; }, ev = 100 * s.i[2] / s.a[4], sv = near ? 100 * s.i[1] / s.a[2] : 0;
      var c = { bg: MINT, ink: INK, hot: VIOLET, k: 'Behind the figure', t: 'How much of that absence was illness?', p: 'Out of every 100 sessions missed here, how many were put down to illness?', ask: 1, dots: sessions(50, WHITE, VIOLET) };
      c.extra = slider({ min: 0, max: 100, step: 1, start: 50, unit: 'in every 100 missed', label: 'Missed sessions put down to illness, in every 100', fmt: String, move: function (q) { return sessions(q, WHITE, VIOLET); }, lock: function (q) {
        var p = mark(100 - 100 * Math.abs(q - v) / 50, i); c.ask = 0; c.k = 'You said ' + q + ' in every 100'; c.t = pct(v) + ' of the absence here was illness.'; c.p = 'The rest is everything else: appointments, holidays, exclusions and absence without permission.'; c.dots = sessions(v, WHITE, VIOLET); c.extra = pill(verdict(p)); c.img = 1;
        c.rows = [[here, v, pct(v), 1], near && ['Similar schools', sv, pct(sv)], ['England, ' + ph, ev, pct(ev)]].filter(Boolean);
        c.w = [['Divide the sessions missed through illness by all the sessions missed.', pc(s.i[0]) + ' ÷ ' + pc(s.a[0]) + ' = ' + pct(v)], near && ['Similar schools: the same sum, with all ' + s.a[3] + ' schools’ sessions added together.', pc(s.i[1]) + ' ÷ ' + pc(s.a[2]) + ' = ' + pct(sv)], ['Schools choose the code, so part of any difference can be in how absence is recorded.', ''], ['Your score: 100, less two for every one you were out by.', '→ ' + p]].filter(Boolean); c.s = 'DfE, Absence by school, autumn and spring terms of 2025/26, published 15 October 2026. Each dot is one in 400 of the sessions missed.'; show({ same: 1 });
      } }); K.push(c);
    })(g++);

    if (s.h) (function (i) {
      var from = 0; while (s.h[from] == null) from++; var keep = []; s.h.forEach(function (v, q) { if (q >= from && v != null) keep.push(q); });
      var Y = keep.map(function (q) { return +m.fy[q]; }), V = keep.map(function (q) { return s.h[q] / 100; }), Eng = eng ? null : keep.map(function (q) { return m.fe[s.p][q] / 100; }), n = Y.length, base = { Primary: 10, Special: 30 }[s.p] || 20, hi = Math.max.apply(null, V.concat(Eng || [])), top = hi > base ? Math.ceil(hi / 10 + .05) * 10 : base, z = base * .3, G = [V[0]], at0 = null;
      var draft = function () { return lines({ y: Y, top: top, ink: INK, L: [[G.slice(), 240, 3.2, INK, 1, '']] }); }, peak = V.indexOf(Math.max.apply(null, V));
      var c = { bg: LILAC, ink: INK, hot: VIOLET, k: 'Draw it', t: eng ? 'How did England’s absence get here?' : 'How did absence here get to this?', p: 'It was ' + one(V[0]) + '% in ' + year(Y[0]) + '. Draw the line from there to ' + year(Y[n - 1]) + '.', ask: 1, dots: draft() }, done;
      var full = function () { for (var k = 0; k < n; k++) if (G[k] == null) return false; return true; }, drawn = function () { c.dots = draft(); dotsTo({ quick: true }); if (done) done.disabled = !full(); };
      c.extra = function (x) { done = btn('y-b go', 'That’s my line', lock); done.disabled = !full(); var a = el('div', 'y-a y-in'); a.append(done, btn('y-b', 'Start again', function () { G = [V[0]]; H.forEach(tell); drawn(); })); x.append(a); };
      var H = [], tell = function (t) { var v = G[t.n]; t.setAttribute('aria-valuenow', v == null ? V[0].toFixed(1) : v.toFixed(1)); t.setAttribute('aria-valuetext', v == null ? 'not drawn yet' : v.toFixed(1) + '%'); };
      c.stage = function (d) {
        d.classList.add('y-draw'); H = [];
        for (var k = 1; k < n; k++) { var t = el('div', 'y-h'), q = (Y[k] - Y[0]) / (Y[n - 1] - Y[0]), m0 = room(0); t.n = k; t.tabIndex = 0; t.setAttribute('role', 'slider'); t.setAttribute('aria-orientation', 'vertical'); t.setAttribute('aria-label', 'Absence in ' + year(Y[k])); t.setAttribute('aria-valuemin', 0); t.setAttribute('aria-valuemax', top); t.style.left = 'calc(' + m0.l + 'px + (100% - ' + (m0.l + m0.r) + 'px) * ' + q + ')'; tell(t); H.push(t); d.append(t); }
        d.addEventListener('keydown', function (e) { var t = e.target, up = { ArrowUp: .5, ArrowRight: .5, ArrowDown: -.5, ArrowLeft: -.5 }[e.key]; if (!up || !t.n) return; e.preventDefault(); e.stopPropagation(); for (var k = 1; k <= t.n; k++) if (G[k] == null) { G[k] = G[k - 1]; } G[t.n] = Math.max(0, Math.min(top, G[t.n] + up)); H.forEach(tell); drawn(); });
        var put = function (e) {
          var b = d.getBoundingClientRect(), r = room(b.width), px = (e.clientX - b.left - r.l) / (b.width - r.l - r.r) * (Y[n - 1] - Y[0]) + Y[0], v = Math.max(0, Math.min(top, top * (1 - (e.clientY - b.top - 12) / (b.height - 38)))), k = 1;
          for (var j = 2; j < n; j++) if (Math.abs(Y[j] - px) < Math.abs(Y[k] - px)) k = j;
          var f = at0; if (f == null) { f = k; while (f > 0 && G[f - 1] == null) f--; f = Math.max(0, f - 1); }          // a line begun part of the way along is joined to what is there
          var g = G[f] == null ? v : G[f], lo = Math.min(f, k), up = Math.max(f, k); for (j = lo; j <= up; j++) if (j && j !== f) G[j] = g + (v - g) * (Y[j] - Y[f]) / ((Y[k] - Y[f]) || 1); G[k] = v; at0 = k; H.forEach(tell); drawn();
        };
        d.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); at0 = null; try { d.setPointerCapture(e.pointerId); } catch (x) { /* drawing still works */ } put(e); }); d.addEventListener('pointermove', function (e) { if (at0 != null) put(e); });
        ['pointerup', 'pointercancel'].forEach(function (q) { d.addEventListener(q, function () { at0 = null; }); });
      };
      function lock() {
        var off = 0, k; for (k = 1; k < n; k++) off += Math.abs(G[k] - V[k]); off /= n - 1; var raw = 100 - 100 * off / z, p = mark(raw, i), E0 = eng ? '' : ' England’s ' + ph + ' schools went from ' + one(Eng[0]) + '% to ' + one(Eng[n - 1]) + '%.', set = function (mine) { return lines({ y: Y, top: top, ink: INK, L: [Eng && [Eng, 100, 2.6, WHITE, 1, 'England'], mine && [G, 110, 2.2, INK, .5, 'You'], [V, 160, 4, VIOLET, 1, eng ? 'England' : 'Here']].filter(Boolean) }); };
        c.ask = 0; c.k = 'Absence since ' + year(Y[0]); c.t = 'From ' + one(V[0]) + '% to ' + one(V[n - 1]) + '%, by way of ' + one(V[peak]) + '%.'; if (peak === 0 || peak === n - 1) c.t = 'From ' + one(V[0]) + '% to ' + one(V[n - 1]) + '%.'; c.p = (peak === 0 || peak === n - 1 ? '' : 'It was highest in ' + year(Y[peak]) + '.') + E0; c.p = c.p.trim(); c.dots = set(1); c.still = set(0); c.extra = pill(verdict(p)); c.img = 1; c.cls = 'long';
        c.w = [['For every full school year, add up the sessions missed and divide by every session possible.', 'missed ÷ possible = ' + pc(V[n - 1] * 100) + ' in ' + year(Y[n - 1])], ['Your line: the average distance from the real figure over ' + (n - 1) + ' years. The first year was given.', off.toFixed(2) + ' points'], ['Your score: 100, less that distance. An average of ' + z + ' or more away scores nothing.', '100 − 100 × ' + off.toFixed(2) + ' ÷ ' + z + ends(raw, p)]];
        c.s = 'DfE, Pupil absence in schools, full years to ' + year(Y[n - 1]) + ', published 26 March 2026. None was published for 2019/20.' + (eng ? '' : ' Earlier years can be those of the school this one replaced.'); show({ same: 1 });
      }
      K.push(c);
    })(g++);

    var y = m.y[s.p] || m.y.All, dn = y[1] - y[0];
    if (eng) K.push({ bg: INK, ink: WHITE, hot: PINK, k: 'Meanwhile, across England', t: Math.abs(dn) < 5 ? 'Absence so far this school year is much as it was a year ago.' : 'Absence so far this school year is ' + (dn > 0 ? 'lower' : 'higher') + ' than a year ago.', p: pc(y[0]) + ' of sessions missed in England’s ' + (ph ? ph + ' ' : '') + 'schools up to ' + day(m.to) + ', against ' + pc(y[1]) + ' at the same point last year.', w: [['The DfE adds up every session missed since the start of term and divides by every session possible.', 'missed ÷ possible = ' + pc(y[0])], ['The same sum a year ago, to the same point in the school year.', 'missed ÷ possible = ' + pc(y[1])], ['The difference, taken before rounding.', two(y[0]) + ' − ' + two(y[1]) + ' → ' + moved(-dn / 100)]], s: 'DfE, Pupil attendance in schools, published ' + day(m.ypub, 1) + '.', dots: text(pc(y[0]), [PINK, PINK, WHITE]), img: 1 });

    if (s.r) (function () {
      var r = s.r, a8 = r.k === 'a8', f = a8 ? one : function (v) { return Math.round(v) + '%'; }, near = r.d.length >= 30 && r.s != null, src = (a8 ? 'DfE, Key stage 4 performance, 2025/26 (provisional).' : 'DfE, Key stage 2 attainment, ' + r.y[0] + ' (revised), the latest the Ofsted Explorer holds.') + (near ? ' Each dot is one of the ' + r.d.length + ' most similar schools, from the Ofsted Explorer.' : '');
      var d = r.w == null ? 0 : a8 ? Math.round((r.v - r.w) * 10) / 10 : Math.round(r.v) - Math.round(r.w), what = a8 ? 'Attainment 8 adds up each pupil’s grades across eight subjects.' : 'The share of pupils who met the expected standard in reading, writing and maths.';
      var c = { bg: PAPER, ink: INK, hot: VIOLET, k: (a8 ? 'GCSE results, ' : 'Key stage 2 results, ') + r.y[0] };
      var end = function () {
        c.img = 1; c.t = r.w == null ? f(r.v) + (a8 ? ' on Attainment 8.' : ' met the standard.') : d ? (d > 0 ? 'Up ' : 'Down ') + (a8 ? one(d) : Math.abs(d) + (Math.abs(d) === 1 ? ' point' : ' points')) + ', to ' + f(r.v) + '.' : 'Level, at ' + f(r.v) + '.'; c.p = what; c.s = src; var under = r.d.filter(function (q) { return q < r.v; }).length; c.w = [[a8 ? 'Attainment 8 is the DfE’s own figure: each pupil’s points across eight subjects, with maths and usually English counting twice, averaged over the year group.' : 'The DfE’s own figure: pupils who met the standard in all three subjects, divided by all pupils in the year group.', f(r.v)], r.w != null && ['The change on ' + r.y[1] + '.', f(r.v) + ' − ' + f(r.w) + ' = ' + (d < 0 ? '−' : '') + (a8 ? one(Math.abs(d)) : Math.abs(d))], near && ['Similar schools: their ' + r.d.length + ' figures added up and divided by ' + r.d.length + '. Each school counts once.', f(r.s)], near && under >= .4 * r.d.length && ['Schools with a lower figure than this one.', under + ' of ' + r.d.length]].filter(Boolean);
        c.rows = [[r.y[0], r.v, f(r.v), 1], r.w != null && [r.y[1], r.w, f(r.w)], near && ['Similar schools', r.s, f(r.s)], ['England', r.e, f(r.e)]].filter(Boolean); c.dots = near ? swarm(r.d, r.v, f, VIOLET, PINK, 'This school') : text(f(r.v), [VIOLET, PINK]);
      };
      if (r.w == null || r.b) end(); else (function (i) {
        c.ask = 1; c.t = 'Did results go up or down?'; c.p = what + ' This is ' + r.y[0] + ' against ' + r.y[1] + '.'; c.dots = near ? swarm(r.d, null, f, VIOLET, PINK, '') : text('?', [VIOLET, PINK]); if (near) c.s = 'Each dot is one of the ' + r.d.length + ' most similar schools. This school is missing, for now.';
        var pick = function (q) { var ok = q === Math.sign(d); mark(ok ? 100 : 0, i); c.ask = 0; end(); c.burst = ok; c.extra = pill(ok ? 'You called it: 100 out of 100' : 'Not this time: you said ' + (q ? q > 0 ? 'up' : 'down' : 'the same')); show({ same: 1 }); };
        c.extra = function (x) { var a = el('div', 'y-a y-in'); a.append(btn('y-b go', 'Up', function () { pick(1); }), btn('y-b go', 'Down', function () { pick(-1); }), btn('y-b', 'The same', function () { pick(0); })); x.append(a); };
      })(g++);
      K.push(c);
      if (r.b) (function (i) {
        var N = ['Reading', 'Writing', 'Maths'], v = r.b.map(function (q) { return Math.round(q[0]); }), best = Math.max.apply(null, v), top = N.filter(function (_, k) { return v[k] === best; }), b = { bg: GOLD, ink: INK, hot: VIOLET, k: 'One more guess', t: 'Which was strongest here: reading, writing or maths?', p: 'By the share of pupils who met the expected standard in ' + r.y[0] + '.', ask: 1, dots: text('?', [VIOLET, INK]) };
        b.extra = function (x) { var a = el('div', 'y-a y-in'); N.forEach(function (q, k) { a.append(btn('y-b go', q, function () {
          var ok = v[k] === best, low = function (t, j) { return j ? t.toLowerCase() : t; }; mark(ok ? 100 : 0, i); b.ask = 0; b.k = 'Key stage 2, ' + r.y[0]; b.t = top.length === 3 ? 'All three were level, at ' + best + '%.' : top.map(low).join(' and ') + (top.length > 1 ? ' were level at the top, at ' : ', at ') + best + '%.'; b.p = 'Reading and maths are tests. Writing is judged by teachers, so it is a different yardstick.'; b.burst = ok; b.img = 1;
          b.rows = []; N.forEach(function (t, j) { b.rows.push([t, r.b[j][0], v[j] + '%', 1], ['Similar schools', r.b[j][1], Math.round(r.b[j][1]) + '%']); }); b.extra = pill((ok ? 'You called it: 100 out of 100' : 'Not this time: you said ' + q.toLowerCase())); b.dots = text(best + '%', [VIOLET, INK]);
          b.w = [['The DfE’s own figures: pupils who met the standard in a subject, divided by all pupils in the year group.', N.map(function (t, j) { return low(t, j) + ' ' + v[j] + '%'; }).join(', ')], ['Across England.', N.map(function (t, j) { return low(t, j) + ' ' + Math.round(r.b[j][2]) + '%'; }).join(', ')], ['Similar schools: their ' + r.d.length + ' figures added up and divided by ' + r.d.length + '.', '']]; b.s = 'DfE, Key stage 2 attainment, ' + r.y[0] + ' (revised). Similar schools from the Ofsted Explorer.'; show({ same: 1 });
        })); }); x.append(a); }; K.push(b);
      })(g++);
    })();

    if (s.r && s.r.h) (function (i) {
      var r = s.r, v = Math.round(r.h[0]), z = 30, c = { bg: LILAC, ink: INK, hot: VIOLET, k: 'Aiming higher', t: 'How many reached the higher standard?', p: 'In reading, writing and maths together, out of every 100 pupils, in ' + r.y[0] + '.', ask: 1, dots: sessions(20, WHITE, VIOLET) };
      c.extra = slider({ min: 0, max: 60, step: 1, start: 20, unit: 'in every 100 pupils', label: 'Pupils reaching the higher standard, in every 100', fmt: String, move: function (q) { return sessions(q, WHITE, VIOLET); }, lock: function (q) {
        var p = mark(100 - 100 * Math.abs(q - v) / z, i); c.ask = 0; c.k = 'You said ' + q + ' in every 100'; c.t = v + '% reached the higher standard.'; c.p = 'A high score in both tests, and greater depth in writing. It is a hard thing to do in all three.'; c.dots = sessions(v, WHITE, VIOLET); c.extra = pill(verdict(p)); c.img = 1;
        c.rows = [[here, v, v + '%', 1], r.h[1] != null && ['Similar schools', r.h[1], Math.round(r.h[1]) + '%'], ['England', r.h[2], Math.round(r.h[2]) + '%']].filter(Boolean);
        c.w = [['The DfE’s own figure: pupils who reached the higher standard in all three, divided by all pupils in the year group.', v + '%'], ['A small year group moves this a long way: in a class of 30, one pupil is worth more than 3 points.', ''], ['Your score: 100, less your distance from the answer. ' + z + ' or more away scores nothing.', '→ ' + p]]; c.s = 'DfE, Key stage 2 attainment, ' + r.y[0] + ' (revised). Similar schools from the Ofsted Explorer. Each dot is one in 400.'; show({ same: 1 });
      } }); K.push(c);
    })(g++);

    if (s.k) (function (i) {
      var D = s.k, best = D[0][1], opts = D.slice().sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }), c = { bg: GOLD, ink: INK, hot: VIOLET, k: 'What they choose', cls: 'long', t: 'Which of these had the most GCSE entries here?', p: 'English, maths and science are left out.', ask: 1, dots: text('?', [VIOLET, INK]) };
      c.extra = function (x) { var a = el('div', 'y-a y-in'); opts.forEach(function (o) { a.append(btn('y-b go', o[0], function () {
        var ok = o[1] === best, near = D[0][2] != null, lev = D.filter(function (q) { return q[1] === best; }); mark(ok ? 100 : 0, i); c.ask = 0; c.img = 1; c.burst = ok; c.k = 'GCSE entries, 2024/25'; c.t = lev.length > 1 ? 'Level at the top, with ' + best + ' entries for every 100 pupils.' : D[0][0] + ', with ' + best + ' entries for every 100 pupils.';
        c.p = s.u ? 'The unusual one is ' + (s.u[0] === 'PE' || /^(French|German|Spanish|Latin|Classical G)/.test(s.u[0]) ? s.u[0] : s.u[0].toLowerCase()) + ', with ' + s.u[1] + ' for every 100. ' + (s.u[2] ? 'Only ' + s.u[2] + ' of its ' + s.u[3] + ' similar schools entered anyone.' : 'None of its ' + s.u[3] + ' similar schools entered anyone.') : near ? 'Similar schools are in brackets.' : '';
        if (s.u && near) c.p += ' Similar schools’ entries are in brackets.'; c.rows = D.map(function (q) { return [q[0], q[1], q[1] + (q[2] == null ? '' : ' (' + q[2] + ')'), 1]; }); c.extra = pill(ok ? 'You called it: 100 out of 100' : 'Not this time: you said ' + o[0]); c.dots = text(String(best), [VIOLET, INK]);
        c.w = [['Divide the GCSE entries in a subject by the pupils at the end of Year 11, then multiply by 100.', 'entries ÷ pupils × 100'], ['Entries, not pupils: someone entered twice in one subject counts twice. A subject with fewer than 10 entries is left out.', ''], near && ['Similar schools: the same sum, with all their entries and pupils added together.', '']].filter(Boolean); c.s = 'DfE, Key stage 4 performance, 2024/25 (final), subject entries by school, published 23 April 2026. Similar schools from the Ofsted Explorer.'; show({ same: 1 });
      })); }); x.append(a); }; K.push(c);
    })(g++);

    if (s.d) (function (i) {
      var N = ['Further education college', 'School sixth form', 'Sixth-form college', 'Apprenticeship', 'Work', 'Other education'], D = s.d, say = function (q) { return q[0].length === 1 && q[0][0] < 6 ? N[q[0][0]] : 'All other outcomes'; }, pct = function (v) { return Math.round(v) + '%'; }, one3 = D.filter(function (q) { return say(q) !== 'All other outcomes'; }), top = one3[0], level = one3.filter(function (q) { return Math.round(q[1]) === Math.round(top[1]); });
      var ART = ['a further education college', 'a school sixth form', 'a sixth-form college'], opts = [0, 1, 2], C = [VIOLET, PINK, WHITE, GOLD, '#5B7196', INK], c = { bg: MINT, ink: INK, hot: VIOLET, k: 'After Year 11', cls: 'long', t: 'Where did most go next?', p: 'These pupils finished Year 11 here in summer 2024. Which was the most common next step?', ask: 1, dots: text('?', [VIOLET, INK]) };
      c.extra = function (x) { var a = el('div', 'y-a y-in'); opts.forEach(function (o) { a.append(btn('y-b go', N[o], function () {
        var ok = level.some(function (q) { return q[0][0] === o; }); mark(ok ? 100 : 0, i); c.ask = 0; c.img = 1; c.burst = ok; c.k = 'After Year 11, summer 2024';
        c.t = level.length > 1 ? 'Level at the top, at ' + pct(top[1]) + ' each.' : pct(top[1]) + ' went to ' + (ART[top[0][0]] || N[top[0][0]].toLowerCase()) + '.'; c.p = 'What pupils did for at least six months in 2024/25. England’s mainstream schools are in brackets.';
        c.rows = D.map(function (q) { return [say(q), q[1], pct(q[1]) + ' (' + pct(q[2]) + ')', say(q) !== 'All other outcomes']; }); c.extra = pill(ok ? 'You called it: 100 out of 100' : 'Not this time: you said ' + N[o].toLowerCase()); c.dots = parts(D.map(function (q, k) { return [q[1], C[k % C.length]]; }));
        c.w = [['The DfE’s own figures: pupils in each destination for six months or more, divided by all who finished Year 11.', pct(top[1]) + ' for the largest'], ['Any group of fewer than 10 pupils is put into “all other outcomes”, which also holds pupils with no lasting destination on record. It is joined by another group where it would still be too small.', ''], ['England: the same sum across every state-funded mainstream school in the file, added together.', pct(top[2])]]; c.s = 'DfE, Key stage 4 destination measures, 2024/25 (provisional), published 15 October 2026. Each dot is one in 400. Figures can be those of the school this one replaced.'; show({ same: 1 });
      })); }); x.append(a); }; K.push(c);
    })(g++);

    var cc = m.cc[s.p], got = s.c;
    if (!got && eng) K.push({ bg: VIOLET, ink: WHITE, hot: GOLD, k: 'A new kind of inspection', t: num(m.cn) + ' report cards, and counting.', p: (cc ? 'Of the ' + num(cc[1]) + ' ' + ph + ' schools graded in all six areas, ' + Math.round(100 * cc[0] / cc[1]) + '% were at Expected standard or above in every one.' : 'Ofsted began using its new report cards in November 2025.') + (got || eng ? '' : ' None is listed for this school yet.'), w: [['Count every school with at least one grade on a new report card.', num(m.cn)], cc && ['Take the ' + ph + ' schools graded in all six areas, and count those at Expected standard or above in every one.', num(cc[0]) + ' ÷ ' + num(cc[1]) + ' = ' + Math.round(100 * cc[0] / cc[1]) + '%']].filter(Boolean), s: 'Ofsted report cards published to ' + day(m.ct, 1) + ', counted by the Ofsted Explorer.', dots: text(num(m.cn), [WHITE, WHITE, GOLD]), img: 1 });
    if (got) K.push({ bg: INK, ink: WHITE, hot: GOLD, over: 1, k: 'Inspected ' + day(got[0], 1), t: 'This school’s report card.', p: 'One of ' + num(m.cn) + ' published to ' + day(m.ct) + '.', tiles: got[2], dots: field('#5B7196'), img: 1, w: [['No sum here. These are Ofsted’s grades, copied exactly as published, in Ofsted’s own colours.', '']], s: 'Ofsted report card' + (got[1] ? ', published ' + day(got[1], 1) : '') + '. Grades as published.', extra: function (x) {
      var u = el('ul', 'y-o y-in'), turn = function (li) { var i = li.n, q = got[2][i], n = el('div'); n.append(el('span', '', AREA[i]), el('b', '', GN[q])); n.style.background = GC[q]; n.style.color = GT[q]; li.replaceChildren(n); };
      AREA.forEach(function (a, i) { if (got[2][i] < 0) return; var li = el('li'); li.n = i; li.append(btn('', a, function () { turn(li); say.textContent = a + ': ' + GN[got[2][i]]; var b = u.querySelector('button'); (b || main).focus({ preventScroll: true }); if (!b) p.remove(); })); u.append(li); });
      var p = el('p', 'y-a y-in'); p.append(btn('y-b sm', 'Turn them all', function () { [].forEach.call(u.children, function (li, k) { setTimeout(function () { if (li.querySelector('button')) turn(li); }, calm.matches ? 0 : k * 90); }); p.remove(); main.focus({ preventScroll: true }); })); x.append(u, p);
    } });

    var pal = [[GOLD, INK, [INK, INK, INK, VIOLET]], [MINT, INK, [VIOLET]], [VIOLET, WHITE, [GOLD, GOLD, WHITE]]];
    s.g.forEach(function (q, i) { var c = pal[i]; K.push({ bg: c[0], ink: c[1], hot: PINK, k: eng ? 'Something to build on' : i ? 'And there is more' : 'Something to celebrate', t: q[1], p: q[2], s: q[3] + '.', w: [[q[2], q[0]], ['Why it is here. ' + m.why[q[4]], '']], dots: text(q[0], c[2]), burst: 1, img: 1 }); });
    if (!eng && !s.g.length) K.push({ bg: GOLD, ink: INK, hot: VIOLET, k: 'Something to celebrate?', t: 'No single figure leaps out this time.', p: 'That tells you about the figures, not the school. No spreadsheet has ever been to a school play.', w: [['We tested absence, persistent absence and results, against similar schools and against the year before.', ''], ['A figure had to clear a bar set to allow for small numbers. ' + m.why.none, '']], dots: heart([INK, VIOLET]), burst: 1 });

    if (!eng) K.push({ bg: PAPER, ink: INK, hot: PINK, over: 1, k: 'Your turn', t: 'What did the figures miss?', p: 'Choose one, or write your own. It goes on your poster.', s: 'What you write stays on this page and is not sent or saved. Please leave out pupils’ names.', dots: heart([PINK, PINK, VIOLET]), extra: function (x) {
      var w = el('div', 'y-m y-in'), f = el('div', 'y-w y-in'), l = el('label', '', 'Or in your own words'), n = el('input'), lit = function () { [].forEach.call(w.children, function (z) { z.setAttribute('aria-pressed', String(z.textContent === moment.tag)); }); }; n.type = 'text'; n.maxLength = 60; n.id = 'y-own'; l.htmlFor = 'y-own'; n.value = moment.own; n.autocomplete = 'off';
      ['Our pupils', 'Our staff', 'Our families', 'A show to remember', 'A trip to remember', 'A team that never gave up'].forEach(function (b) { w.append(btn('', b, function () { moment.tag = moment.tag === b ? '' : b; moment.own = n.value = ''; lit(); dotsTo({ burst: 1 }); })); }); lit();
      n.addEventListener('input', function () { moment.own = n.value.trim(); moment.tag = ''; lit(); }); f.append(l, n); x.append(w, f);
    } });

    var ax = local ? '/attendance/school/?urn=' + ID + '&' : '/attendance/school/' + ID + '/?', Q = s.q.map(function (q) { return [q[0], q[1], q[2] === 'ax' ? ax + 'tab=similar' : local ? '/explorer/#urn=' + ID : '/explorer/school/' + ID + '/', q[3]]; });
    if (today() <= m.close) Q.push(['The draft curriculum is open for comment until ' + day(m.close) + '.', 'Read a subject you know beside today’s, then tell the DfE what you think.', '/curriculum/', 'Read the draft']);
    if (!eng && s.a && Q.length < 3) Q.push(['See the longer story.', 'Absence here in every year the DfE has published.', ax + 'tab=time', 'Open its attendance page']);
    if (eng) Q.push(['Find your own school.', 'Every school with published figures has its own page.', '/explorer/', 'Open the Ofsted Explorer']);
    if (Q.length) K.push({ bg: LILAC, ink: INK, hot: VIOLET, over: 1, k: 'And next term', t: ['', 'A good place to start.', 'Two good places to start.', 'Three good places to start.'][Q.length], dots: text('NEXT', [VIOLET, VIOLET, WHITE]), extra: function (x) { var u = el('ul', 'y-q y-in'); Q.forEach(function (q) { var li = el('li'), a = el('a', '', q[3]); a.href = q[2]; a.target = '_blank'; a.rel = 'noopener'; a.append(el('span', 'y-say', ' (opens in a new tab)')); li.append(el('b', '', q[0]), el('span', '', q[1]), a); u.append(li); }); x.append(u); } });

    K.push({ bg: VIOLET, ink: WHITE, hot: GOLD, over: 1, burst: 1, k: s.n, t: 'And that’s the working.', dots: text(yr(), [GOLD, GOLD, PINK, WHITE]), extra: end });
    cards = K;
  }
  function yr() { return M ? M.ed.slice(-4) : '2026'; }
  function score() { var v = scores.filter(function (x) { return x != null; }); return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null; }
  function link() { return location.origin + '/working/' + (ID === 'E' ? '' : ID + '/'); }
  function end(x) {
    var v = score(), got = scores.filter(function (q) { return q != null; }), n = got.length; cards[at].w = v == null ? null : [['Add up your scores and divide by how many guesses you made.', (n > 1 ? '(' + got.join(' + ') + ') ÷ ' + n : got[0]) + ' → ' + v]]; cards[at].dots = v == null ? text(yr(), [GOLD, GOLD, PINK, WHITE]) : ring(v, GOLD, WHITE);
    x.append(el('p', 'y-p y-in', v == null ? 'Share it, or try another school.' : 'You scored ' + v + ' out of 100 across ' + ['', 'one guess', 'two guesses', 'three guesses', 'four guesses', 'five guesses', 'six guesses'][n] + '. Can a colleague beat that?'));
    var a = el('div', 'y-a y-in'), li = el('a', 'y-b go', 'Share on LinkedIn'); li.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link()); li.target = '_blank'; li.rel = 'noopener';
    var busy = function (t, f) { var b = btn('y-b sm', t, function () { b.disabled = true; b.textContent = 'Making it…'; setTimeout(function () { Promise.resolve().then(f).then(function (w) { b.textContent = w || t; }, function () { b.textContent = 'That did not work'; }).then(function () { b.disabled = false; }); }, 30); }); return b; };
    a.append(li, busy('Make the poster', function () { var v = poster(); return blob(v, 'image/png').then(function (b) { keep(b, slug() + '-poster.png', v); }); }), busy('Make slides (PDF)', slides), btn('y-b sm', 'Copy the link', function (e) { var b = e.currentTarget; navigator.clipboard.writeText(link()).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = link(); }); })); x.append(a);
    x.append(el('p', 'y-s y-in', 'On LinkedIn, post the PDF as a document and it becomes a carousel to swipe through.'));
    var p = el('p', 'y-p y-in'), e = el('a', '', 'Three new questions every day in Educated Guess'); e.href = '/guess/'; e.style.cssText = 'color:inherit;font-weight:800'; p.append('Enjoyed guessing? ', e, '.'); x.append(p);
  }

  // ---------- pictures to keep: 1080 x 1350, the shape LinkedIn shows largest ----------
  function slug() { return 'show-your-working-' + S.n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50); }
  function wrap(c, t, w) { var L = [], l = ''; String(t).split(' ').forEach(function (q) { var n = l ? l + ' ' + q : q; if (l && c.measureText(n).width > w) { L.push(l); l = q; } else l = n; }); if (l) L.push(l); return L; }
  function even(c, t, w) { var L = wrap(c, t, w), n = L.length, k = w; while (k > w * .5) { k -= 20; var M = wrap(c, t, k); if (M.length > n || M.some(function (l) { return c.measureText(l).width > w; })) break; L = M; } return L; }          // no last word left on a line of its own
  function picture(c) {
    var w = 1080, h = 1350, P = 80, v = document.createElement('canvas'), x = v.getContext('2d'), y = 100, F = function (k, s) { x.font = k + ' ' + s + 'px "Hanken Grotesk",sans-serif'; }, tight = function (n) { if ('letterSpacing' in x) x.letterSpacing = n + 'px'; }; v.width = w; v.height = h; x.fillStyle = c.bg; x.fillRect(0, 0, w, h); x.fillStyle = c.ink;
    var lines = function (t, k, s, lh) { if (!t) return; F(k, s); (s < 34 ? wrap : even)(x, t, w - 2 * P).forEach(function (l) { y += s * lh; x.fillText(l, P, y); }); };
    if (!c.cover) { F(700, 32); wrap(x, S.n, w - 2 * P).slice(0, 2).forEach(function (l) { x.fillText(l, P, y); y += 40; }); y -= 28; }
    if (c.k && !/^You/.test(c.k)) lines(c.k, 600, 30, 1.25); y += 12;
    var size = c.cover ? 128 : 96, T; for (;; size -= 4) { F(800, size); tight(-.028 * size); T = wrap(x, c.t, w - 2 * P); if (size <= 44 || T.length <= (c.cover ? 5 : 4) && T.every(function (l) { return x.measureText(l).width <= w - 2 * P; })) break; }
    T = even(x, c.t, w - 2 * P); T.forEach(function (l) { y += size * 1.03; x.fillText(l, P, y); }); tight(0); y += 16; if (!c.cover) lines(c.p, 500, 35, 1.36);
    (c.list || []).forEach(function (q) { y += 20; lines(q, 700, 40, 1.2); });
    if (c.rows) { y += 30; var top = Math.max.apply(null, c.rows.map(function (r) { return r[1]; })) || 1, lab = 0, val = 0; c.rows.forEach(function (r) { F(r[3] ? 800 : 600, 32); lab = Math.max(lab, x.measureText(r[0]).width); val = Math.max(val, x.measureText(r[2]).width); }); var bx = Math.max(320, lab + 24), bw = Math.min(460, w - 2 * P - bx - val - 24); c.rows.forEach(function (r) { F(r[3] ? 800 : 600, 32); x.fillText(r[0], P, y + 30); x.textAlign = 'right'; x.fillText(r[2], w - P, y + 30); x.textAlign = 'left'; x.globalAlpha = r[3] ? 1 : .42; x.beginPath(); x.roundRect(P + bx, y + 5, Math.max(8, bw * r[1] / top), 28, 14); x.fill(); x.globalAlpha = 1; y += 54; }); }
    if (c.tiles) { y += 40; c.tiles.filter(function (g) { return g >= 0; }).length; var k = 0; c.tiles.forEach(function (g, i) { if (g < 0) return; var tx = P + (k % 2) * 466, ty = y + Math.floor(k / 2) * 216; k++; x.fillStyle = GC[g]; x.beginPath(); x.roundRect(tx, ty, 454, 202, 26); x.fill(); x.fillStyle = GT[g]; F(600, 30); wrap(x, AREA[i], 400).forEach(function (l, q) { x.fillText(l, tx + 28, ty + 52 + q * 37); }); F(800, 38); x.fillText(GN[g], tx + 28, ty + 170); }); x.fillStyle = c.ink; }
    F(500, 23); var foot = c.s ? wrap(x, c.s, w - 2 * P) : [], fy = h - 108 - foot.length * 31; foot.forEach(function (l, i) { x.fillText(l, P, fy + 31 * (i + .7)); }); F(750, 31); x.fillText('mrkdltn.com/working', P, h - 56); x.textAlign = 'right'; F(600, 28); x.fillText(c.t === 'Show your working.' || c.cover ? M.ed : 'Show Your Working · ' + M.ed, w - P, h - 56); x.textAlign = 'left';
    var bh = fy - y - 80; if (c.dots && !c.tiles && bh > 130) { var L = (c.still || c.dots)(w - 2 * P, bh); L.d.forEach(function (d) { x.globalAlpha = d[4] == null ? 1 : d[4]; x.fillStyle = d[3]; x.beginPath(); x.arc(P + d[0], y + 46 + d[1], d[2], 0, 6.2832); x.fill(); }); x.globalAlpha = 1; if (L.l) writeLabels(x, L.l.map(function (l) { return [l[0] + P, l[1] + y + 46, l[2], l[3]]; }), c.ink, 26); }
    return v;
  }
  function facts() {          // up to three figures with their comparison: strengths first, then plain facts that praise and blame nobody
    var s = S, F = s.g.map(function (q) { return [q[0], q[1], q[2], q[3]]; }), P = function (v) { return Math.round(v) + '%'; }, D = s.d && s.d.filter(function (q) { return q[0].length === 1 && q[0][0] < 6; })[0];
    var N = ['a further education college', 'a school sixth form', 'a sixth-form college', 'an apprenticeship', 'work', 'other education'];
    if (F.length < 3 && s.k) F.push([String(s.k[0][1]), 'GCSE entries in ' + (/^(PE|French|German|Spanish)$/.test(s.k[0][0]) ? s.k[0][0] : s.k[0][0].toLowerCase()) + ' for every 100 pupils.', 'The most of any subject here in 2024/25, outside English, maths and science.', 'DfE, Key stage 4 performance, 2024/25']);
    if (F.length < 3 && D) F.push([P(D[1]), 'went on to ' + N[D[0][0]] + '.', 'The most common next step for pupils who finished Year 11 in 2024. Across England it was ' + P(D[2]) + '.', 'DfE, Key stage 4 destination measures, 2024/25 (provisional)']);
    if (F.length < 3 && s.w && s.w[1] >= 0 && s.p !== 'Special') F.push([P(s.w[1]), 'of pupils have a first language other than English.', 'Across England’s ' + s.p.toLowerCase() + ' schools it is ' + P(M.who[s.p][1]) + '.', 'DfE, school census, January 2026']);
    if (F.length < 3 && s.a && s.a[0] <= s.a[4]) F.push([(100 - s.a[0] / 100).toFixed(1) + '%', 'of school was attended.', 'Autumn and spring terms of 2025/26, counted in half-day sessions.', 'DfE, Absence by school, 2025/26']);
    return F.slice(0, 3);
  }
  function poster() {
    var w = 1080, h = 1350, P = 72, v = document.createElement('canvas'), x = v.getContext('2d'), y = 92, m = moment.own || moment.tag, sc = score(), Q = S.id === 'E' || ID === 'E' ? S.g.map(function (q) { return q.slice(0, 4); }) : facts(), F = function (k, s) { x.font = k + ' ' + s + 'px "Hanken Grotesk",sans-serif'; }, tight = function (n) { if ('letterSpacing' in x) x.letterSpacing = n + 'px'; }, said = [];
    var put = function (t, k, s, lh, X, W, col) { F(k, s); x.fillStyle = col || WHITE; even(x, t, W).forEach(function (l) { y += s * lh; x.fillText(l, X, y); }); };
    v.width = w; v.height = h; x.fillStyle = VIOLET; x.fillRect(0, 0, w, h); x.fillStyle = WHITE; F(750, 32); x.fillText('Show your working.', P, y); x.textAlign = 'right'; F(600, 28); x.fillText(M.ed, w - P, y); x.textAlign = 'left'; y += 12;
    var size = 84, T; for (;; size -= 4) { F(800, size); tight(-.03 * size); T = wrap(x, S.n, w - 2 * P); if (size <= 44 || T.length <= 2 && T.every(function (l) { return x.measureText(l).width <= w - 2 * P; })) break; } put(S.n, 800, size, 1.04, P, w - 2 * P); tight(0); y += 34;
    if (!S.g.length && ID !== 'E') { put('No single figure leaps out this time. That tells you about the figures, not the school.', 600, 32, 1.3, P, w - 2 * P); y += 30; }
    var fs = 104, col = 0; for (;; fs -= 4) { F(800, fs); tight(-.045 * fs); col = Math.max.apply(null, Q.map(function (q) { return x.measureText(q[0]).width; })); if (col <= 300 || fs <= 56) break; } tight(0); var X = P + Math.max(col, 200) + 36, R = w - P - X;
    Q.forEach(function (q) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(P, y, w - 2 * P, 2); y += 16; var top = y; F(800, fs); tight(-.045 * fs); x.fillStyle = GOLD; x.fillText(q[0], P, top + fs * .84); tight(0); put(q[1], 750, 33, 1.2, X, R); y += 5; put(q[2], 500, 25, 1.34, X, R); y = Math.max(y, top + fs * .9) + 26; said.push(q[1] + ' ' + q[2]); });
    if (m) { var t = 'What the figures miss: ' + (moment.own || m.charAt(0).toLowerCase() + m.slice(1)) + (/[.!?]$/.test(m) ? '' : '.'); F(750, 36); var L = even(x, t, w - 2 * P - 64), bh = L.length * 45 + 40; x.fillStyle = PINK; x.beginPath(); x.roundRect(P, y, w - 2 * P, bh, 24); x.fill(); x.fillStyle = INK; L.forEach(function (l, i) { x.fillText(l, P + 32, y + 56 + i * 45); }); y += bh + 24; said.push(t); }
    F(500, 21); var src = Q.map(function (q) { return q[3]; }).filter(function (q, i, a) { return a.indexOf(q) === i; }).join('. ') + '.', foot = wrap(x, src, w - 2 * P), fy = h - 106 - foot.length * 28; x.fillStyle = WHITE; foot.forEach(function (l, i) { x.fillText(l, P, fy + 28 * (i + .7)); });
    F(750, 31); x.fillText('mrkdltn.com/working', P, h - 52); if (sc != null) { x.textAlign = 'right'; F(700, 28); x.fillText('I guessed ' + sc + ' out of 100. Your turn.', w - P, h - 52); x.textAlign = 'left'; }
    var room = fy - y - 40; if (room > 90) text(yr(), [GOLD, GOLD, PINK, WHITE])(w - 2 * P, room).d.forEach(function (d) { x.fillStyle = d[3]; x.beginPath(); x.arc(P + d[0], y + 12 + d[1], d[2], 0, 6.2832); x.fill(); });
    v.words = 'Poster for ' + S.n + '. ' + said.join(' '); return v;
  }
  function blob(c, type, q) { return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('picture')); }, type, q); }); }
  // The picture is made first and shown; saving or sharing is a second tap. A phone allows its share sheet only straight after a tap, and
  // the browser inside the LinkedIn app may ignore a download, but a picture on the page can always be pressed and held.
  function keep(b, name, v, n) {
    var f = null, pic = el('img', 'y-pic'), a = el('div', 'y-a'), h = el('h2', '', n ? 'Your slides are ready.' : 'Your poster is ready.'), note = el('p', '', n ? n + ' pages. On LinkedIn, post the PDF as a document and it becomes a carousel to swipe through.' : 'On a phone you can also press and hold the picture to save it.');
    try { f = new File([b], name, { type: b.type }); } catch (e) { f = null; }
    h.id = 'y-sh-h'; sheet.setAttribute('aria-labelledby', 'y-sh-h'); pic.src = v.toDataURL('image/jpeg', .92); pic.alt = n ? 'The last of the slides' : v.words;
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia('(pointer: coarse)').matches) a.append(btn('y-b go sm', 'Share or save', function () { navigator.share({ files: [f] }).catch(function (e) { if (e.name !== 'AbortError') down(b, name); }); }));
    a.append(btn('y-b sm' + (a.children.length ? '' : ' go'), 'Download', function () { down(b, name); }), btn('y-b sm', 'Close', function () { sheet.close(); }));
    sheet.replaceChildren(h, pic, note, a); sheet.showModal(); sheet.scrollTop = 0;
  }
  function down(b, name) { var a = el('a'); a.href = URL.createObjectURL(b); a.download = name; a.hidden = true; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  function slides() {          // a small PDF, one picture to a page; guesses not yet made and the list of next steps are left out
    var pages = [cards[0]].concat(cards.filter(function (c) { return c.img && !c.ask; })).map(picture).concat(poster());
    return Promise.all(pages.map(function (p) { return blob(p, 'image/jpeg', .9).then(function (b) { return b.arrayBuffer(); }); })).then(function (J) {
      var enc = new TextEncoder(), out = [], size = 0, at = [], add = function (b) { if (typeof b === 'string') b = enc.encode(b); out.push(b); size += b.byteLength; }, obj = function (n, f) { at[n] = size; add(n + ' 0 obj\n'); f(); add('\nendobj\n'); };
      add('%PDF-1.4\n'); obj(1, function () { add('<</Type/Catalog/Pages 2 0 R>>'); }); obj(2, function () { add('<</Type/Pages/Count ' + J.length + '/Kids[' + J.map(function (_, i) { return 3 + i * 3 + ' 0 R'; }).join(' ') + ']>>'); });
      J.forEach(function (b, i) { var n = 3 + i * 3, draw = 'q 810 0 0 1012.5 0 0 cm /I Do Q'; b = new Uint8Array(b);
        obj(n, function () { add('<</Type/Page/Parent 2 0 R/MediaBox[0 0 810 1012.5]/Resources<</XObject<</I ' + (n + 1) + ' 0 R>>>>/Contents ' + (n + 2) + ' 0 R>>'); });
        obj(n + 1, function () { add('<</Type/XObject/Subtype/Image/Width 1080/Height 1350/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + b.length + '>>stream\n'); add(b); add('\nendstream'); });
        obj(n + 2, function () { add('<</Length ' + draw.length + '>>stream\n' + draw + '\nendstream'); }); });
      var x = size; add('xref\n0 ' + at.length + '\n0000000000 65535 f \n' + at.slice(1).map(function (o) { return String(o).padStart(10, '0') + ' 00000 n \n'; }).join('') + 'trailer<</Size ' + at.length + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF'); keep(new Blob(out, { type: 'application/pdf' }), slug() + '.pdf', pages[pages.length - 1], pages.length);
    });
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
  function chooser(x) {
    var f = el('div', 'y-f y-in'), l = el('label', '', 'Pick any school in England'), n = el('input'), r = el('div', 'y-l'); n.type = 'search'; n.id = 'y-find'; l.htmlFor = 'y-find'; n.placeholder = 'School, town or postcode'; n.autocomplete = 'off'; n.setAttribute('enterkeyhint', 'search'); r.hidden = true; f.append(l, n, r); x.append(f);
    var room = function () {          // inside what can be seen, with a phone's keyboard up: below the box, or above it where there is more room
      if (r.hidden || !r.isConnected) return; var v = window.visualViewport, top = v ? v.offsetTop : 0, h = v ? v.height : innerHeight, b = n.getBoundingClientRect(), under = top + h - b.bottom - 18, over = b.top - Math.max(top, main.getBoundingClientRect().top) - 12, up = under < 240 && over > under;
      r.classList.toggle('up', up); r.style.maxHeight = Math.max(120, Math.min(420, up ? over : under)) + 'px';
    };
    if (window.visualViewport) visualViewport.onresize = visualViewport.onscroll = room;
    var fail = function () { r.replaceChildren(el('p', '', 'The list of schools did not load. Check the connection and try again.')); r.hidden = false; };
    n.addEventListener('focus', function () { load().catch(function () { /* tried again on typing */ }); });
    n.addEventListener('input', function () {
      var q = n.value; if (q.trim().length < 2) { r.hidden = true; return; }
      load().then(function (L) {
        if (n.value !== q) return; var F = find(L, q); r.replaceChildren.apply(r, F.slice(0, 8).map(function (s) { var b = btn('', s.n, function () { open(String(s.u), 1); }); b.append(el('small', '', s.s)); return b; }));
        if (!F.length) r.append(el('p', '', 'Nothing matches. Try a town, a postcode or a shorter name.')); if (F.length > 8) r.append(el('p', '', 'First 8 of ' + num(F.length) + '. Add the town to narrow it.')); r.hidden = false; room(); r.scrollTop = 0; say.textContent = F.length + ' schools found';
      }, fail);
    });
    f.addEventListener('keydown', function (e) { var B = [].slice.call(r.querySelectorAll('button')), k = B.indexOf(document.activeElement); if (e.key === 'ArrowDown' && B.length) { e.preventDefault(); B[Math.min(B.length - 1, k + 1)].focus(); } if (e.key === 'ArrowUp' && k >= 0) { e.preventDefault(); (k ? B[k - 1] : n).focus(); } if (e.key === 'Escape') { r.hidden = true; n.focus(); } if (e.key === 'Enter' && e.target === n && B.length) { e.preventDefault(); B[0].click(); } });
    var a = el('div', 'y-a y-in'); a.append(btn('y-b sm', 'Just show me England', function () { open('E', 1); })); x.append(a);
    try { var h = JSON.parse(localStorage.getItem('home-mine') || 'null'); if (h && h.k === 's' && /^\d+$/.test(h.id)) record(String(h.id)).then(function (s) { if (s && a.isConnected) a.prepend(btn('y-b go sm', s.n, function () { open(String(h.id), 1); })); }, function () { /* the search is there */ }); } catch (e) { /* no choice kept */ }
  }
  function cover(msg) { S = null; ID = ''; cards = [{ bg: VIOLET, ink: WHITE, hot: GOLD, k: M ? M.ed : '', t: 'Show your working.', cls: 'huge', p: msg || 'Pick a school. Guess its figures. Then see the real ones, and how each was worked out.', dots: text(yr(), [GOLD, GOLD, GOLD, PINK, WHITE]), extra: chooser }]; at = 0; document.title = 'Show Your Working: any school in England · mrkdltn.com'; show({ focus: false }); }
  function record(id) { return get('/assets/home/working/' + (+id % 128) + '.json').then(function (d) { return d[id] || null; }); }
  function open(id, add) {
    return (id === 'E' ? Promise.resolve(M.E) : record(id)).then(function (s) { if (!s) return cover('That school is not in the figures. Try another.'); S = s; ID = id; at = 0; scores = []; moment = { tag: '', own: '' }; story(); if (add) history.pushState({ id: id }, '', id === 'E' ? '/working/' : '/working/' + id + '/'); document.title = 'Show Your Working: ' + s.n + ' · mrkdltn.com'; show(); }, function () { cover('That did not load. Check the connection and try again.'); });
  }
  function route(st) { var u = (location.pathname.match(/^\/working\/(\d+)\/?$/) || [])[1] || (st && st.id); return u ? open(u) : cover(); }
  anew.addEventListener('click', function () { history.pushState({}, '', '/working/'); cover(); });
  addEventListener('popstate', function (e) { route(e.state); });
  fit(); var fonts = document.fonts && document.fonts.load ? Promise.all(['900 20px "Hanken Grotesk"', '700 14px "Hanken Grotesk"'].map(function (f) { return document.fonts.load(f); })).catch(function () { /* the fallback will do */ }) : Promise.resolve();
  Promise.all([get('/assets/home/working/m.json'), fonts]).then(function (r) { M = r[0]; route(null); }, function () { main.append(el('p', 'y-p', 'This did not load. Check the connection and open the page again.')); });
})();
