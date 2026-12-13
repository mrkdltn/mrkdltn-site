/* Draw it yourself: a visitor draws what they think happened, then the real line draws itself beside theirs. The questions and
   figures are written at build by scripts/home/draw.py. Nothing drawn is sent anywhere or kept after the page closes.
   Drawing works with a finger or a mouse; a tap sets one point; and each point is also a slider, for a keyboard or a screen
   reader. /?draw=<key> opens a particular question. */
(function () {
  'use strict';
  var sec = document.getElementById('draw'), box = document.getElementById('dr'), num = document.getElementById('dr-n'); if (!box || !window.fetch) return;
  var NS = 'http://www.w3.org/2000/svg', INK = '#0B1A2E', YOU = '#7A5C14', N = 240, calm = matchMedia('(prefers-reduced-motion: reduce)'), asked = new URLSearchParams(location.search).get('draw');
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function sv(t, a, p, x) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; if (p) p.append(e); return e; }
  function button(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function one(v) { return (Math.round(v * 10 + 1e-9) / 10).toFixed(1); }

  function start(Q) {
    var at = Math.max(0, Q.findIndex(function (q) { return q.k === asked; }));
    ask(at, false);
    if (asked && Q[at].k === asked) requestAnimationFrame(function () { sec.scrollIntoView({ block: 'start' }); });

    function ask(i, focus) {
      at = i; var q = Q[i], last = q.v.length - 1, from = q.g - 1, want = [], raw = new Array(N + 1), end = 0, shown = false, slide = {}, G = {};
      for (var j = q.g; j <= last; j++) if (q.v[j] != null) want.push(j);
      raw[0] = q.v[from];
      var say = function (v) { return one(v) + q.u; }, si = function (j) { return Math.round(N * (j - from) / (last - from)); }, got = function (j) { return raw[si(j)]; };
      num.textContent = 'Question ' + (i + 1) + ' of ' + Q.length;
      var L = el('div', 'dr-l'), R = el('div', 'dr-r'), h = el('h3', 'dr-q', q.q), out = el('div', 'dr-o'), acts = el('p', 'dr-a'), hold = el('div', 'dr-c'); h.tabIndex = -1; out.setAttribute('aria-live', 'polite');
      var how = el('p', 'dr-h', q.how);
      var go = button('btn', 'Show me the real line', reveal), clr = button('fd-l', 'Start again', function () { ask(at, true); }); go.disabled = true; clr.hidden = true;
      var skip = button('fd-l', 'Another question', function () { ask((at + 1) % Q.length, true); });
      acts.append(go, clr, skip); L.append(h, how); R.append(hold); box.replaceChildren(L, R, out, acts);          // the result and the buttons follow the chart, for the keyboard and on a phone

      // the sliders sit behind the chart: they are what a keyboard or a screen reader uses, and focus shows as a ring on the point
      var keys = el('div', 'dr-k'); keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', 'Your line, point by point. Use the arrow keys to set each one.');
      want.forEach(function (j) {
        var r = el('input'); r.type = 'range'; r.min = 0; r.max = q.top; r.step = q.top > 50 ? 1 : 0.5; r.value = q.v[from]; r.setAttribute('aria-label', q.x[j] + (q.e ? ' (' + q.e.toLowerCase() + ')' : '')); r.setAttribute('aria-valuetext', 'not drawn yet');
        r.addEventListener('input', function () { point(j, +r.value); paint(); });
        r.addEventListener('focus', function () { if (got(j) == null) { r.value = raw[end]; } hold.dataset.f = j; paint(); }); r.addEventListener('blur', function () { delete hold.dataset.f; paint(); });
        slide[j] = r; keys.append(r);
      });
      hold.append(keys);

      function size() {
        var w = hold.clientWidth, small = w < 520; G = { w: w, h: small ? 320 : 400, l: 44, r: w - (small ? 30 : 34), t: 14, b: (small ? 320 : 400) - (q.e ? 58 : 36), small: small };
        G.x = function (j) { return G.l + (G.r - G.l) * j / last; }; G.y = function (v) { return G.b - (G.b - G.t) * v / q.top; }; G.sx = function (s) { return G.x(from + (last - from) * s / N); };
      }
      // a point set alone joins straight to its neighbours, or to the end of the line if it lies beyond it
      function join(a, b) { for (var k = a + 1; k < b; k++) raw[k] = raw[a] + (raw[b] - raw[a]) * (k - a) / (b - a); }
      function point(j, v) {
        var s = si(j), a, b; if (s > end) { raw[s] = v; join(end, s); end = s; return; }
        a = si(j - 1); b = Math.min(end, j < last ? si(j + 1) : s); if (want.indexOf(j - 1) < 0 && j - 1 > from) a = si(j - 2); raw[s] = v; join(a, s); if (b > s) join(s, b);
      }
      function path(f, a, b) { for (var p = '', k = a; k <= b; k++) p += (k === a ? 'M' : 'L') + f(k); return p; }
      function runs(a, b) {          // the real line, broken where no figure was published
        var p = '', pen = false; for (var k = a; k <= b; k++) { if (q.v[k] == null) { pen = false; continue; } p += (pen ? 'L' : 'M') + G.x(k).toFixed(1) + ' ' + G.y(q.v[k]).toFixed(1); pen = true; } return p;
      }
      function paint(anim) {
        var s = sv('svg', { width: G.w, height: G.h, 'aria-hidden': 'true', focusable: 'false' }), t;
        for (t = 0; t <= 4; t++) { var v = q.top * t / 4; if (q.top === 90) { v = [0, 20, 40, 60, 80][t]; } sv('line', { x1: G.l, x2: G.r, y1: G.y(v), y2: G.y(v), stroke: t ? '#D8DDE5' : '#55627A' }, s); sv('text', { x: G.l - 8, y: G.y(v) + 5, 'text-anchor': 'end', class: 'ax' }, s, v + q.u); }
        q.x.forEach(function (n, j) { if (!q.e && !(j === 0 || j === from || j === last) && (G.w < 860 || G.x(1) - G.x(0) < 54)) return; sv('text', { x: G.x(j), y: G.b + 22, 'text-anchor': j === last && !q.e ? 'end' : j ? 'middle' : 'start', dx: j === last && !q.e ? 24 : j ? 0 : q.e ? -10 : -14, class: 'ax' }, s, n); });
        if (q.e) sv('text', { x: (G.l + G.r) / 2, y: G.b + 46, 'text-anchor': 'middle', class: 'ax' }, s, q.e);
        if (!shown) { sv('rect', { x: G.x(from), y: G.t, width: G.r - G.x(from), height: G.b - G.t, fill: '#F6F3EC' }, s); want.forEach(function (j) { sv('line', { x1: G.x(j), x2: G.x(j), y1: G.t, y2: G.b, stroke: '#C2C8D2', 'stroke-dasharray': '2 5' }, s); }); }
        if (!end && !shown) { var mx = (G.x(from) + G.r) / 2; sv('text', { x: mx, y: G.t + 30, 'text-anchor': 'middle', class: 'hint' }, s, 'Draw your line here'); }
        if (from) sv('path', { d: runs(0, from), fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, s);
        if (end) sv('path', { d: path(function (k) { return G.sx(k).toFixed(1) + ' ' + G.y(raw[k]).toFixed(1); }, 0, end), fill: 'none', stroke: YOU, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': shown ? '1 8' : 'none' }, s);
        if (end && !shown) want.forEach(function (j) { if (got(j) != null) sv('circle', { cx: G.x(j), cy: G.y(got(j)), r: 5, fill: YOU }, s); });
        sv('circle', { cx: G.x(from), cy: G.y(q.v[from]), r: 6, fill: INK }, s); if (!shown) sv('text', { x: G.x(from) + (from ? -8 : 10), y: G.y(q.v[from]) - 14, 'text-anchor': from ? 'end' : 'start', class: 'lab' }, s, say(q.v[from]));
        if (hold.dataset.f && !shown) { var f = +hold.dataset.f, fy = got(f) == null ? raw[end] : got(f); sv('circle', { cx: G.x(f), cy: G.y(fy), r: 12, fill: 'none', stroke: INK, 'stroke-width': 2.5 }, s); sv('text', { x: G.x(f), y: G.y(fy) - 20, 'text-anchor': 'middle', class: 'lab' }, s, say(fy)); }
        if (shown) {
          var ln = sv('path', { d: runs(from, last), fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, s), g = sv('g', {}, s), top = want.reduce(function (m, j) { return +one(q.v[j]) > +one(q.v[m]) ? j : m; }, want[0]);
          want.forEach(function (j) { sv('circle', { cx: G.x(j), cy: G.y(q.v[j]), r: 5, fill: INK }, g); });
          (q.e ? [from].concat(want) : [from, top, last]).filter(function (j, k, a) { return a.indexOf(j) === k; }).forEach(function (j) { var under = got(j) != null && got(j) > q.v[j]; sv('text', { x: G.x(j), dx: j === last ? 22 : j === from && from === 0 ? 12 : 0, y: G.y(q.v[j]) + (j !== from && under ? 24 : -14), 'text-anchor': j === last ? 'end' : j === from && from === 0 ? 'start' : 'middle', class: 'lab' }, g, say(q.v[j])); });
          if (anim && !calm.matches && ln.getTotalLength) {
            var len = ln.getTotalLength(); ln.style.strokeDasharray = len; ln.style.strokeDashoffset = len; g.style.opacity = 0;
            requestAnimationFrame(function () { requestAnimationFrame(function () { ln.style.transition = 'stroke-dashoffset 1.4s ease-in-out'; ln.style.strokeDashoffset = 0; g.style.transition = 'opacity .3s 1.3s'; g.style.opacity = 1; }); });
          }
        }
        var old = hold.querySelector('svg'); if (old) old.replaceWith(s); else hold.append(s);
        want.forEach(function (j) { if (got(j) != null) { slide[j].value = got(j); slide[j].setAttribute('aria-valuetext', say(got(j))); } });
        if (!shown) { go.disabled = end < N; clr.hidden = !end; }
      }

      // drawing
      var down = null;
      hold.addEventListener('pointerdown', function (e) {
        if (shown || e.button > 0) return; var p = where(e); if (p.x < G.x(from) + 4) return; e.preventDefault(); hold.setPointerCapture(e.pointerId); down = { x: p.x, y: p.y, s: null, moved: false };
      });
      hold.addEventListener('pointermove', function (e) {
        if (!down) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(function (c) {
          var p = where(c); if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) < 6) return;
          if (!down.moved) { down.moved = true; put(sample(down.x), val(down.y)); }
          put(sample(p.x), val(p.y));
        }); if (down.moved) paint();
      });
      hold.addEventListener('pointerup', function (e) { if (!down) return; if (!down.moved) { var p = where(e), n = want.reduce(function (a, b) { return Math.abs(G.x(b) - p.x) < Math.abs(G.x(a) - p.x) ? b : a; }); point(n, val(p.y)); } else if (N - end <= N * 0.04) { var z = raw[end]; for (var k = end + 1; k <= N; k++) raw[k] = z; end = N; } down = null; paint(); });
      hold.addEventListener('pointercancel', function () { down = null; });
      function where(e) { var b = hold.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
      function sample(x) { return Math.max(1, Math.min(N, Math.round(N * (x - G.x(from)) / (G.r - G.x(from))))); }
      function val(y) { return Math.max(0, Math.min(q.top, q.top * (G.b - y) / (G.b - G.t))); }
      function put(s, v) {
        var a = down.s; raw[s] = v; if (a == null) { if (s > end) { join(end, s); end = s; } } else { if (s > a) join(a, s); else if (s < a) join(s, a); if (s > end) end = s; } down.s = s;
      }

      function reveal() {
        if (end < N) return; shown = true; how.remove(); delete hold.dataset.f; paint(true);
        var off = want.map(function (j) { return got(j) - q.v[j]; }), mean = off.reduce(function (a, b) { return a + Math.abs(b); }, 0) / off.length, lean = off.reduce(function (a, b) { return a + b; }, 0) / off.length;
        var m = one(mean), p = el('p', 'dr-s'); p.append(el('b', '', m), el('span', '', (m === '1.0' ? q.w.replace(/s$/, '') : q.w) + ' from the real line, on average.' + (mean / q.top < 0.03 ? ' Very close.' : Math.abs(lean) > 0.7 * mean ? ' You drew it ' + (lean > 0 ? 'higher' : 'lower') + ' than it is.' : '')));
        var t = el('table', 'vh'), c = el('caption', '', 'Your line beside the real one'), b = el('tbody'), hd = el('tr'); ['', 'Yours', 'Real'].forEach(function (x) { var d = el(x ? 'th' : 'td', '', x); if (x) d.scope = 'col'; hd.append(d); }); b.append(hd);
        want.forEach(function (j) { var r = el('tr'), d = el('th', '', q.x[j]); d.scope = 'row'; r.append(d, el('td', '', say(got(j))), el('td', '', say(q.v[j]))); b.append(r); }); t.append(c, b);
        out.replaceChildren(p, el('p', 'dr-w', q.a), el('p', 'fd-s', q.n + ' Source: ' + q.s + '.')); R.append(key(), t);
        var a = el('a', 'btn', q.c); a.href = q.l; var nx = button('btn quiet', at + 1 < Q.length ? 'Next question' : 'Back to the first', function () { ask((at + 1) % Q.length, true); }), re = button('fd-l', 'Try again', function () { ask(at, true); }), cp = button('fd-l', 'Copy link', function () {
          var u = location.origin + '/?draw=' + q.k, ok = function () { cp.textContent = 'Link copied'; }; if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function () { prompt('Copy this link', u); }); else prompt('Copy this link', u); });
        acts.replaceChildren(nx, a, re, cp); h.focus({ preventScroll: true }); keys.remove();
        if (!G.small) return; var y = hold.getBoundingClientRect(); if (y.top < 0 || y.bottom > innerHeight) hold.scrollIntoView({ block: 'start' });
      }
      function key() { var k = el('p', 'dr-y'); [[YOU, 'Your line', 'dot'], [INK, 'The real line', '']].forEach(function (x) { var s = el('span'), n = el('i', x[2]); s.append(n, x[1]); k.append(s); }); return k; }

      size(); paint();
      if (ask.ro) ask.ro.disconnect(); ask.ro = window.ResizeObserver && new ResizeObserver(function () { if (hold.clientWidth && hold.clientWidth !== G.w) { size(); paint(); } }); if (ask.ro) ask.ro.observe(hold);
      if (focus) { h.focus({ preventScroll: true }); var y = sec.getBoundingClientRect().top; if (y < 0) scrollTo(0, scrollY + y - 12); }
    }
  }
  function load() { fetch('/assets/home/draw.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(start).catch(function () { sec.hidden = true; }); }
  if (asked || !window.IntersectionObserver) load();
  else { var io = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '900px' }); io.observe(sec); }
})();
