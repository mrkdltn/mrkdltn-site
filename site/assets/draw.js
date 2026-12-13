/* Draw it yourself: a visitor draws what they think happened, then the real line draws itself beside theirs. The questions and
   figures are written at build by scripts/home/draw.py. Nothing drawn is sent anywhere or kept after the page closes.
   Drawing works with a finger or a mouse; a tap sets one point; and each point is also a slider, for a keyboard or a screen
   reader. /draw/<key>/ (functions/draw/[key].js) or /?draw=<key> opens a particular question.
   The score is out of 100 and a flat line scores 50 on every question (z in draw.py). The first go at each question is the one
   that counts. The colours are the score's own: brass, verdigris and slate, never a grade colour and never red. The ring, the
   gold marks and the burst play once; with reduced motion they are simply there. */
(function () {
  'use strict';
  var sec = document.getElementById('draw'), box = document.getElementById('dr'), num = document.getElementById('dr-n'); if (!box || !window.fetch) return;
  var NS = 'http://www.w3.org/2000/svg', INK = '#0B1A2E', YOU = '#7A5C14', N = 240, calm = matchMedia('(prefers-reduced-motion: reduce)'), asked = new URLSearchParams(location.search).get('draw') || (location.pathname.match(/^\/draw\/(\w+)/) || [])[1], first = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function sv(t, a, p, x) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; if (p) p.append(e); return e; }
  function button(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function one(v) { return (Math.round(v * 10 + 1e-9) / 10).toFixed(1); }

  function tone(s) { return s >= 75 ? 'gold' : s >= 50 ? 'verd' : 'slate'; }
  function word(s) { return s >= 90 ? 'Spot on.' : s >= 75 ? 'Very close.' : s >= 60 ? 'Good eye.' : s > 50 ? 'Better than a flat line.' : s === 50 ? 'Level with a flat line.' : s >= 25 ? 'Not this time.' : 'This one caught you out.'; }
  function ring(s, wait) {          // the number counts up as the ring fills
    var w = el('div', 'dr-g ' + tone(s)), g = sv('svg', { viewBox: '0 0 132 132', width: 132, height: 132, 'aria-hidden': 'true' }), c = 2 * Math.PI * 56, n = el('b', '', s), v = el('span', 'vh', 'Your score: ' + s + ' out of 100.'); n.setAttribute('aria-hidden', 'true');
    sv('circle', { cx: 66, cy: 66, r: 56, fill: 'none', stroke: '#E4E7EC', 'stroke-width': 13 }, g); var a = sv('circle', { cx: 66, cy: 66, r: 56, fill: 'none', stroke: 'currentColor', 'stroke-width': 13, 'stroke-dasharray': c, 'stroke-dashoffset': c * (1 - s / 100), transform: 'rotate(-90 66 66)' }, g);
    w.append(g, n, v); if (wait == null) return w;
    var t0 = performance.now() + wait; n.textContent = 0; a.setAttribute('stroke-dashoffset', c);
    (function step(t) { var k = Math.max(0, Math.min(1, (t - t0) / 900)); k = 1 - Math.pow(1 - k, 3); n.textContent = Math.round(s * k); a.setAttribute('stroke-dashoffset', c * (1 - s * k / 100)); if (k < 1) requestAnimationFrame(step); else { n.textContent = s; w.classList.add('done'); } })(performance.now());
    return w;
  }
  function burst(hold, pts, many, wait) {          // a handful of small pieces from the points that were hit, once
    if (!hold.animate) return; var lay = el('div', 'dr-z'), left = 0; lay.setAttribute('aria-hidden', 'true'); hold.append(lay);
    for (var i = 0; i < many; i++) {
      var p = pts[i % pts.length], b = el('i'), an = Math.PI * (1.1 + 0.8 * Math.random()), d = 50 + 110 * Math.random(), dx = Math.cos(an) * d, dy = Math.sin(an) * d; b.style.left = p[0] + 20 + 'px'; b.style.top = p[1] + 40 + 'px'; b.style.background = ['#C9A24B', '#E3C987', '#2F6F66', '#0B1A2E'][i % 4]; lay.append(b); left++;
      b.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + 200 * Math.random() + 'deg)', opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: 'translate(' + dx * 1.25 + 'px,' + (dy + 150) + 'px) rotate(' + 420 * Math.random() + 'deg)', opacity: 0 }], { duration: 1300 + 500 * Math.random(), delay: wait, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }).onfinish = function () { if (!--left) lay.remove(); };
    }
  }

  function start(Q) {
    var at = Math.max(0, Q.findIndex(function (q) { return q.k === asked; }));
    ask(at, false);
    if (asked && Q[at].k === asked) {          // go to the question once the finding above it has taken its height (finding.js, the same file from the cache)
      var there = function () { requestAnimationFrame(function () { requestAnimationFrame(function () { if (scrollY < 40) sec.scrollIntoView({ block: 'start' }); }); }); }; fetch('/assets/home/findings.json').then(there, there);
    }

    function chips() {          // the three questions, each with the score of its first go
      var nav = el('span', 'dr-n'); Q.forEach(function (q, j) { var s = first[q.k], b = button('dr-i' + (s == null ? '' : ' ' + tone(s)), s == null ? String(j + 1) : s, function () { ask(j, true); }); b.setAttribute('aria-label', 'Question ' + (j + 1) + (s == null ? ', not answered yet' : ', you scored ' + s)); if (j === at) b.setAttribute('aria-current', 'true'); nav.append(b); });
      num.replaceChildren(nav);
    }
    function ask(i, focus) {
      at = i; var q = Q[i], last = q.v.length - 1, from = q.g - 1, want = [], raw = new Array(N + 1), end = 0, shown = false, slide = {}, G = {};
      for (var j = q.g; j <= last; j++) if (q.v[j] != null) want.push(j);
      raw[0] = q.v[from];
      var say = function (v) { return one(v) + q.u; }, si = function (j) { return Math.round(N * (j - from) / (last - from)); }, got = function (j) { return raw[si(j)]; }, hit = function (j) { return got(j) != null && Math.abs(got(j) - q.v[j]) <= q.h; };
      chips();
      var L = el('div', 'dr-l'), R = el('div', 'dr-r'), h = el('h3', 'dr-q', q.q), out = el('div', 'dr-o'), acts = el('p', 'dr-a'), hold = el('div', 'dr-c'); h.tabIndex = -1; out.setAttribute('aria-live', 'polite');
      var how = el('p', 'dr-h', q.how);
      var go = button('btn', 'Show me the real line', reveal), clr = button('fd-l', 'Start again', function () { ask(at, true); }); go.disabled = true; clr.hidden = true;
      acts.append(go, clr); L.append(h, how); R.append(hold); box.replaceChildren(L, R, out, acts);          // the result and the buttons follow the chart, for the keyboard and on a phone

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
          want.forEach(function (j) { if (hit(j)) sv('circle', { cx: G.x(j), cy: G.y(q.v[j]), r: 11, fill: '#C9A24B' }, g); sv('circle', { cx: G.x(j), cy: G.y(q.v[j]), r: 5, fill: INK }, g); });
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
        var score = Math.max(0, Math.round(100 * (1 - mean / q.z))), again = first[q.k] != null, best = !again && Object.keys(first).length && Object.keys(first).every(function (k) { return first[k] < score; }), hits = want.filter(hit), move = !calm.matches, m = one(mean);
        if (!again) first[q.k] = score; chips(); var all = Q.every(function (x) { return first[x.k] != null; });
        var p = el('div', 'dr-s'), say2 = el('div');
        say2.append(el('p', 'dr-v', word(score) + (best && score >= 50 ? ' Your best so far.' : '')),
          el('p', 'dr-m', (hits.length ? (hits.length === want.length ? 'Every point' : hits.length + ' of ' + want.length + ' points') + ' within ' + q.hw + ' of the real line, marked in gold. ' : '') + 'On average you were ' + m + ' ' + (m === '1.0' ? q.w.replace(/s$/, '') : q.w) + ' out' + (mean > q.h && Math.abs(lean) > 0.7 * mean ? ', and drew it ' + (lean > 0 ? 'higher' : 'lower') + ' than it is.' : '.') + (again ? ' Your first go, ' + first[q.k] + ', is the one that counts.' : '')));
        p.append(ring(score, move ? 1300 : null), say2);
        if (move && score >= 75) burst(hold, (hits.length ? hits : want).map(function (j) { return [G.x(j), G.y(q.v[j])]; }), score >= 90 ? 64 : 36, 1350);
        var t = el('table', 'vh'), c = el('caption', '', 'Your line beside the real one'), b = el('tbody'), hd = el('tr'); ['', 'Yours', 'Real'].forEach(function (x) { var d = el(x ? 'th' : 'td', '', x); if (x) d.scope = 'col'; hd.append(d); }); b.append(hd);
        want.forEach(function (j) { var r = el('tr'), d = el('th', '', q.x[j]); d.scope = 'row'; r.append(d, el('td', '', say(got(j))), el('td', '', say(q.v[j]))); b.append(r); }); t.append(c, b);
        out.replaceChildren(p, el('p', 'dr-w', q.a));
        if (all) { var sc = Q.map(function (x) { return first[x.k]; }), avg = Math.round(sc.reduce(function (a, b) { return a + b; }, 0) / sc.length), fin = el('p', 'dr-f ' + tone(avg)); fin.append(el('b', '', 'All three: ' + avg + ' out of 100'), ' You scored ' + sc.slice(0, -1).join(', ') + ' and ' + sc[sc.length - 1] + '.'); out.append(fin); }
        out.append(el('p', 'fd-s', q.n + ' A flat line would score 50. Source: ' + q.s + '.')); R.append(key(), t);
        var a = el('a', 'btn' + (all ? '' : ' quiet'), q.c); a.href = q.l; var left = Q.map(function (x, k) { return k; }).filter(function (k) { return first[Q[k].k] == null; }), to = left.filter(function (k) { return k > at; })[0]; if (to == null) to = left[0];
        var copy = function (b, text) { var ok = function () { b.textContent = 'Copied'; }; if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () { prompt('Copy this', text); }); else prompt('Copy this', text); }, link = location.origin + '/draw/' + q.k + '/';
        var nx = all ? button('btn quiet', 'Copy my result', function () { copy(nx, 'I scored ' + avg + ' out of 100 drawing three patterns in England’s schools (' + sc.join(', ') + '). Draw yours: ' + location.origin + '/draw/' + Q[0].k + '/'); }) : button('btn', 'Next question', function () { ask(to, true); });
        var re = button('fd-l', 'Try again', function () { ask(at, true); }), cp = button('fd-l', 'Copy link', function () { copy(cp, link); });
        acts.replaceChildren.apply(acts, all ? [a, nx, re, cp] : [nx, a, re, cp]); h.focus({ preventScroll: true }); keys.remove();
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
