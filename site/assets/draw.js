/* Educated Guess: three national patterns a day. A visitor draws what they think happened, then the real line draws itself
   beside theirs. The questions and figures are written at build by scripts/home/draw.py, and everyone has the same three on the
   same day, which begins at midnight in the United Kingdom. Used on the home page and on /guess/.
   A question is a line to draw, bars to set one by one, or a chart with one value missing (t in the data: line, bars, gap).
   /guess/school/ uses the same charts for a round about one school (know.js, through EGplay below). It adds a fourth kind, a number of
   similar schools to light up (place), and figures for comparison that appear with the answer (ref: [name, values]).
   Drawing works with a finger or a mouse; a tap sets one point; and each point is also a slider, for a keyboard or a screen
   reader. /guess/<date>/ opens an earlier day, with ?beat=<score> from someone's shared result; /guess/<key>/ opens one of the three
   questions first asked, which count for nothing (functions/guess/[key].js serves both).
   The score is out of 100 and the first go at each question is the one that counts. A flat line scores 50 unless the pattern is
   itself nearly flat (z in draw.py). The streak is days in a row with all three finished on the day. Scores, lines and the streak
   are kept in this browser (home-draw). One thing is sent: the date and the day's score, once, when all three are finished on the
   day, so that a player can be told how they compare (functions/api/draw.js keeps a tally and nothing about anyone). A shared
   result never gives an answer away.
   The colours are the score's own: brass, verdigris and slate, never a grade colour and never red. The ring, the gold marks and
   the burst play once; with reduced motion they are simply there. */
(function () {
  'use strict';
  var sec = document.getElementById('draw'), box = document.getElementById('dr'), num = document.getElementById('dr-n'); if (!box || !window.fetch) return;
  var NS = 'http://www.w3.org/2000/svg', INK = '#0B1A2E', YOU = '#7A5C14', N = 240, calm = matchMedia('(prefers-reduced-motion: reduce)'), args = new URLSearchParams(location.search), PAGE = document.getElementById('dp'),
    part = (location.pathname.match(/^\/guess\/(?!team\/?$)([\w-]+)\/?$/) || [])[1] || '', beat = /^\d{1,3}$/.test(args.get('beat') || '') ? Math.min(100, +args.get('beat')) : null, KEEP = 'home-draw', MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], SQ = { gold: '\uD83D\uDFE8', verd: '\uD83D\uDFE9', slate: '\u2B1C' };
  if (!PAGE && args.get('draw')) { location.replace('/guess/' + encodeURIComponent(args.get('draw')) + '/'); return; }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function sv(t, a, p, x) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; if (p) p.append(e); return e; }
  function button(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function fix(v, d) { var p = Math.pow(10, d); return (Math.round(v * p + 1e-9) / p).toFixed(d); }

  // days: a day is written 2026-12-13 and counted from midnight in the United Kingdom, wherever the reader is
  function uk() { var o = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; }); return o; }
  function today() { var t = args.get('today'); if (/^\d{4}-\d\d-\d\d$/.test(t || '') && !/(^|\.)mrkdltn\.com$/.test(location.hostname)) return t; var o = uk(); return o.year + '-' + o.month + '-' + o.day; }          // ?today= tries another day, on a preview only
  function count(d) { return Math.round(Date.parse(d + 'T00:00:00Z') / 864e5); }
  function day(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function words(d) { var p = d.split('-'); return +p[2] + ' ' + MON[p[1] - 1]; }

  // what this browser remembers: { d: { '2026-12-13': { a: [{ k, s, p }, null, null], on: 1 } } }; on: all three were finished on the day itself
  function read() { try { var m = JSON.parse(localStorage.getItem(KEEP)); return m && m.d && typeof m.d === 'object' ? m : { d: {} }; } catch (e) { return { d: {} }; } }
  function keep(m) { try { localStorage.setItem(KEEP, JSON.stringify(m)); } catch (e) { /* the game still works, without a memory */ } }
  function full(x) { return !!x && Array.isArray(x.a) && x.a.length === 3 && x.a.every(function (y) { return y && y.s >= 0 && y.s <= 100; }); }
  function mean3(x) { return Math.round(x.a.reduce(function (t, y) { return t + y.s; }, 0) / 3); }
  function tally(m) {
    var ds = Object.keys(m.d).filter(function (d) { return full(m.d[d]); }).sort(), on = ds.filter(function (d) { return m.d[d].on; }).map(count), run = 0, best = 0, last = null, now = count(today());
    on.forEach(function (n) { run = n - 1 === last ? run + 1 : 1; best = Math.max(best, run); last = n; });
    return { streak: last != null && now - last <= 1 && now >= last ? run : 0, best: best, days: ds.length, mean: ds.length ? Math.round(ds.reduce(function (t, d) { return t + mean3(m.d[d]); }, 0) / ds.length) : null };
  }

  function asks(q) { var w = []; if (q.t === 'gap' || q.t === 'place') return [q.m]; for (var j = q.g; j < q.v.length; j++) if (q.v[j] != null) w.push(j); return w; }          // the points a visitor sets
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
  function copy(b, text) { var was = b.textContent, ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = was; }, 2500); }, no = function () { prompt('Copy this', text); }; if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, no); else no(); }
  function share(b, x) {          // a phone opens its own share sheet; anything else copies the text and the link
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: x.text, url: x.url }).catch(function (e) { if (e.name !== 'AbortError') copy(b, x.text + '\n' + x.url); }); else copy(b, x.text + '\n' + x.url);
  }
  function burst(hold, pts, many, wait) {          // a handful of small pieces from the points that were hit, once
    if (!hold.animate) return; var lay = el('div', 'dr-z'), left = 0; lay.setAttribute('aria-hidden', 'true'); hold.append(lay);
    for (var i = 0; i < many; i++) {
      var p = pts[i % pts.length], b = el('i'), an = Math.PI * (1.1 + 0.8 * Math.random()), d = 50 + 110 * Math.random(), dx = Math.cos(an) * d, dy = Math.sin(an) * d; b.style.left = p[0] + 20 + 'px'; b.style.top = p[1] + 40 + 'px'; b.style.background = ['#C9A24B', '#E3C987', '#2F6F66', '#0B1A2E'][i % 4]; lay.append(b); left++;
      b.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + 200 * Math.random() + 'deg)', opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: 'translate(' + dx * 1.25 + 'px,' + (dy + 150) + 'px) rotate(' + 420 * Math.random() + 'deg)', opacity: 0 }], { duration: 1300 + 500 * Math.random(), delay: wait, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }).onfinish = function () { if (!--left) lay.remove(); };
    }
  }

  // D: the day's date, or null for the three questions first asked, which are not part of a day
  function start(Q, D, I, K) {          // K: a round about one school, which keeps its own scores and shows its own result
    var mine = read(), rec = D && mine.d[D] || null, first = {}, lines = {}, live = D === today(), began = I ? count(I.start) : 0, res = el('div', 'dr-e');
    if (rec && Array.isArray(rec.a)) rec.a.forEach(function (y, j) { if (y && Q[j]) { first[Q[j].k] = y.s; if (y.k === Q[j].k && Array.isArray(y.p)) lines[y.k] = y.p; } });
    if (K) Object.keys(K.mine).forEach(function (k) { first[k] = K.mine[k].s; lines[k] = K.mine[k].p; });
    var sofar = function () { return Q.filter(function (q) { return first[q.k] != null; }).length; }, at = Math.max(0, Q.findIndex(function (q) { return D || K ? first[q.k] == null : q.k === part; }));
    if (sofar() === Q.length) box.before(res); else box.after(res);
    if (beat != null && D) { var dare = el('p', 'dr-b'); dare.append(el('b', '', 'Someone scored ' + beat + ' on these three.'), sofar() === Q.length ? ' You scored ' + mean3(rec) + '.' : ' Make your guesses and see if you can beat it.'); sec.querySelector('.dr-t').after(dare); }
    head(); ask(at, false); if (sofar() === Q.length) result(); else tell();
    function tell() { window.EGday = D ? { d: D, live: live } : null; document.dispatchEvent(new CustomEvent('eg')); }          // for teams.js

    function head() {
      if (K) return K.head();
      var t = tally(mine); sec.querySelector('.fd-k b').textContent = (!D ? 'Three to try' : live ? 'Today’s three, ' + words(D) : words(D) + ', an earlier day') + (D && t.streak > 1 ? ' · ' + t.streak + '-day streak' : '');
      if (PAGE) tables(t);
    }
    function store(j, s, p) {
      if (K) return K.store(Q[j].k, s, p.map(function (v) { return +v.toPrecision(4); })); if (!D) return; mine = read(); rec = mine.d[D] = mine.d[D] && Array.isArray(mine.d[D].a) ? mine.d[D] : { a: [null, null, null] };
      rec.a[j] = { k: Q[j].k, s: s, p: p.map(function (v) { return +v.toPrecision(4); }) };
      if (full(rec) && live && count(today()) - count(D) <= 1) rec.on = 1;          // a set begun before midnight may be finished after it
      Object.keys(mine.d).sort().slice(0, -60).forEach(function (d) { (mine.d[d].a || []).forEach(function (y) { if (y) delete y.p; }); });          // old lines go, scores stay
      keep(mine);
    }
    // a square for each point drawn: how near it was, and nothing of what the answer is
    function squares(j) {
      var q = Q[j], p = lines[q.k], w = asks(q).map(function (k) { return q.v[k]; }); if (!p || p.length !== w.length) return [tone(first[q.k])];
      return w.map(function (v, k) { return tone(100 * (1 - Math.abs(p[k] - v) / q.z)); });
    }
    function shared() {
      var sc = Math.round((first[Q[0].k] + first[Q[1].k] + first[Q[2].k]) / 3), t = tally(mine);
      return { score: sc, url: location.origin + (D ? '/guess/' + D + '/?beat=' + sc : '/guess/'), text: 'Educated Guess' + (D ? ', ' + words(D) : '') + '\n' + Q.map(function (q, j) { return squares(j).map(function (x) { return SQ[x]; }).join('') + ' ' + first[q.k]; }).join('\n') + '\n' + sc + ' out of 100' + (live && t.streak > 1 ? ' · ' + t.streak + '-day streak' : '') };
    }
    function result() {
      if (K) { K.result(res, { ring: ring, share: share, scores: Q.map(function (q) { return first[q.k]; }), squares: Q.map(function (q, j) { return squares(j).map(function (x) { return SQ[x]; }).join(''); }), tones: Q.map(function (q, j) { return squares(j); }) }); return; }
      // all three done: the score, the squares, the streak, a way to share it, and when the next three come
      var x = shared(), t = tally(mine), g = el('div', 'dr-sq'), n = el('div'), a = el('p', 'dr-a'), hd = el('p', 'dr-v', (D ? (live ? 'Today’s three: ' : words(D) + ': ') : 'All three: ') + x.score + ' out of 100'); hd.tabIndex = -1;
      Q.forEach(function (q, j) { var l = el('p'); squares(j).forEach(function (y) { l.append(el('i', y)); }); l.append(el('span', 'vh', 'Question ' + (j + 1) + ': '), el('b', '', first[q.k])); g.append(l); });
      n.append(hd);
      if (D) n.append(el('p', 'dr-st', rec && rec.on ? (live ? (t.streak > 1 ? 'A streak of ' + t.streak + ' days' + (t.streak === t.best ? ', your best so far.' : '. Your best is ' + t.best + '.') : 'Day one of a streak. Come back tomorrow to make it two.') : 'Finished on the day.') : 'An earlier day does not count towards your streak.'));
      if (beat != null && D) n.append(el('p', 'dr-st', x.score > beat ? 'You beat the ' + beat + ' you were sent.' : x.score === beat ? 'Level with the ' + beat + ' you were sent.' : 'The ' + beat + ' you were sent still stands.'));
      var sh = button('btn', 'Share my score', function () { share(sh, x); }); a.append(sh);
      if (!live) { var td = el('a', 'btn quiet', 'Play today’s three'); td.href = '/guess/'; a.append(td); } else if (!PAGE) { var al = el('a', 'fd-l', 'Your streak and earlier days'); al.href = '/guess/'; a.append(al); }
      var cm = el('div', 'dr-cm'); if (D) others(cm, x.score);
      n.append(a); if (live) { var w = el('p', 'dr-nx'); n.append(w); clock(w); }
      res.replaceChildren(ring(x.score), n, g); if (D) res.append(cm);
      if (live) { var own = el('p', 'dr-own'), ol = el('a', 'btn quiet', 'Try your own school'); ol.href = '/guess/school/'; own.append(el('span', '', 'You know the country. How well do you know your school?'), ol); res.append(own); } res.className = 'dr-e on'; tell();
    }
    // how the day's score compares: counted once, if finished on the day, and only looked up after that
    function others(cm, score) {
      var add = rec && rec.on && !rec.c, day = words(D), t = el('p', 'dr-st', 'Comparing your score with everyone else\u2019s.'); cm.append(t);
      if (add) { rec.c = 1; keep(mine); }
      var ask = function (post) { return fetch('/api/draw' + (post ? '' : '?d=' + D + '&s=' + score), post ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ d: D, s: score }) } : {}).then(function (a) { if (a.status === 409) return ask(false); if (!a.ok) throw 0; return a.json(); }); };
      ask(add).then(function (o) {
        if (!o.ok) throw 0;
        var rest = o.n - (rec && rec.c ? 1 : 0), pc = Math.floor(100 * o.below / rest), b = o.bands || [], mine = Math.min(9, Math.floor(score / 10)), top = Math.max.apply(null, b.concat(1)), bars = el('div', 'dr-cb');
        t.textContent = o.few ? (live ? 'You are one of the first to play today. ' : '') + 'A comparison with other players shows once ' + o.few + ' people have finished ' + (live ? 'today\u2019s three.' : 'the three for ' + day + ' on the day.')
          : (o.below === rest ? 'You scored higher than everyone else who has played. ' : pc >= 1 ? 'You scored higher than ' + pc + '% of the other ' + rest.toLocaleString('en-GB') + ' people who played' + (live ? ' today' : ' on the day') + '. ' : '') + 'The average ' + (live ? 'so far is ' : 'was ') + o.mean + (pc >= 1 ? '.' : ', from ' + o.n.toLocaleString('en-GB') + ' players.');
        for (var k = 0; k < 10; k++) { var c = el('i', k === mine ? 'me' : ''); c.style.height = Math.max(k === mine ? 6 : 2, 56 * (b[k] || 0) / top) + 'px'; bars.append(c); }
        bars.setAttribute('aria-hidden', 'true'); var ax = el('p', 'dr-cx'); ax.setAttribute('aria-hidden', 'true'); ax.append(el('span', '', '0'), el('span', '', o.few ? 'Your score is marked in gold' : 'Everyone\u2019s scores, yours in gold'), el('span', '', '100'));
        var fig = el('div'); fig.append(bars, ax); cm.append(fig);
      }).catch(function () { if (add) { delete rec.c; keep(mine); } t.textContent = 'The comparison with other players is not available just now.'; });
    }
    function clock(w) { var o = uk(), m = 1440 - (+o.hour * 60 + +o.minute), h = Math.floor(m / 60); m %= 60; w.textContent = 'The next three arrive at midnight, UK time, in ' + (h ? h + (h === 1 ? ' hour' : ' hours') : '') + (h && m ? ' ' : '') + (m ? m + (m === 1 ? ' minute' : ' minutes') : '') + '.'; setTimeout(function () { if (w.isConnected) clock(w); }, 30000); }
    function tables(t) {          // /guess/ only: the streak, the averages and the days before this one
      var e = document.getElementById('dp-e'), now = count(today()), list = el('p', 'dp-l'), n = 0;
      document.getElementById('dp-s').replaceChildren.apply(document.getElementById('dp-s'), [[t.streak, 'Streak, in days'], [t.best, 'Best streak'], [t.days, 'Days finished'], [t.mean == null ? '–' : t.mean, 'Average score']].map(function (x) { var d = el('div'); d.append(el('dt', '', x[1]), el('dd', '', x[0])); return d; }));
      for (var k = now; k >= began && n < 15; k--, n++) { var d = day(k), y = mine.d[d], a = el('a', full(y) ? tone(mean3(y)) : ''); a.href = k === now ? '/guess/' : '/guess/' + d + '/'; if (d === D) a.setAttribute('aria-current', 'true'); a.append(el('span', '', k === now ? 'Today' : words(d).replace(/(\d+ \w{3})\w*/, '$1')), el('b', '', full(y) ? mean3(y) : y ? 'Started' : 'Play')); list.append(a); }
      e.hidden = n < 2; e.querySelector('.dp-l').replaceWith(list);
    }

    function chips() {          // the three questions, each with the score of its first go
      var nav = el('span', 'dr-n'); Q.forEach(function (q, j) { var s = first[q.k], b = button('dr-i' + (s == null ? '' : ' ' + tone(s)), s == null ? String(j + 1) : s, function () { ask(j, true); }); b.setAttribute('aria-label', 'Question ' + (j + 1) + (s == null ? ', not answered yet' : ', you scored ' + s)); if (j === at) b.setAttribute('aria-current', 'true'); nav.append(b); });
      num.replaceChildren(nav);
    }
    function ask(i, focus, fresh) {          // fresh: draw it again, though it has been answered
      at = i; var q = Q[i], last = q.v.length - 1, from = Math.max(0, q.g - 1), gap = q.t === 'gap', dots = q.t === 'place', one = gap || dots, bars = one || q.t === 'bars', set = {}, want = asks(q), raw = new Array(N + 1), end = 0, shown = false, slide = {}, G = {};
      raw[0] = q.base != null ? q.base : q.v[from];
      var pw = Math.pow(10, Math.floor(Math.log10(q.top / 80))), step = +(pw * [5, 2, 1].filter(function (x) { return pw * x <= q.top / 80 + 1e-9; })[0]).toFixed(4); if (dots) step = 1;
      var say = function (v) { return (q.w === 'words' ? Math.round(v).toLocaleString('en-GB') : fix(v, q.d)) + q.u; }, si = function (j) { return Math.round(N * (j - from) / (last - from)); }, got = function (j) { return bars ? set[j] : raw[si(j)]; }, hit = function (j) { return got(j) != null && Math.abs(got(j) - q.v[j]) <= q.h; };
      chips();
      var L = el('div', 'dr-l'), R = el('div', 'dr-r'), h = el('h3', 'dr-q', q.q), out = el('div', 'dr-o'), acts = el('p', 'dr-a'), hold = el('div', 'dr-c'); h.tabIndex = -1; out.setAttribute('aria-live', 'polite');
      var how = el('p', 'dr-h', q.how), sum = el('p', 'dr-u'); sum.id = 'dr-u';
      // bars that make a whole: a running total, as a guide and not a rule
      function total() {
        var t = Math.round(q.v.reduce(function (a, v, j) { var u = want.indexOf(j) < 0 ? v : got(j); return a + (u || 0); }, 0)), all = want.every(function (j) { return got(j) != null; }), b = el('b', t === 100 && all ? 'ok' : '', t + '%');
        sum.replaceChildren(all ? 'Your bars add up to ' : 'The bars should add up to 100%. So far: ', b, t > 100 ? ', which is ' + (t - 100) + ' over.' : all && t < 100 ? ', which is ' + (100 - t) + ' short of 100.' : '.');
      }
      var go = button('btn', one ? 'Show me the answer' : bars ? 'Show me the real bars' : 'Show me the real line', reveal), clr = button('fd-l', 'Start again', function () { ask(at, true, true); }); go.disabled = true; clr.hidden = true;
      acts.append(go, clr); L.append(h, how); if (q.all) L.append(sum); R.append(hold); box.replaceChildren(L, R, out, acts);          // the result and the buttons follow the chart, for the keyboard and on a phone

      // the sliders sit behind the chart: they are what a keyboard or a screen reader uses, and focus shows as a ring on the point
      var keys = el('div', 'dr-k'); keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', bars ? 'Your bars, one by one. Use the arrow keys to set each one.' : 'Your line, point by point. Use the arrow keys to set each one.');
      want.forEach(function (j) {
        var r = el('input'); r.type = 'range'; r.min = 0; r.max = q.top; r.step = step; r.value = raw[0]; r.setAttribute('aria-label', q.x[j] + (q.e ? ' (' + q.e.toLowerCase() + ')' : '')); r.setAttribute('aria-valuetext', 'not drawn yet'); if (q.all) r.setAttribute('aria-describedby', 'dr-u');
        r.addEventListener('input', function () { point(j, +r.value); paint(); });
        r.addEventListener('focus', function () { if (got(j) == null) { r.value = bars ? raw[0] : raw[end]; } hold.dataset.f = j; paint(); }); r.addEventListener('blur', function () { delete hold.dataset.f; paint(); });
        slide[j] = r; keys.append(r);
      });
      hold.append(keys);

      function size() {
        var w = hold.clientWidth, small = w < 520; G = { w: w, h: small ? 320 : 400, l: 44, r: w - (small ? 30 : 34), t: 14, b: (small ? 320 : 400) - (q.e ? 58 : 36), small: small };
        if (gap) { G.l = small ? 128 : 230; G.r = w - 58; G.row = small ? 35 : 40; G.h = G.row * (last + 1) + 8; }
        if (dots) { G.cols = w < 520 ? 10 : 25; if (q.top <= 25) G.cols = w < 520 ? 10 : Math.ceil(q.top / 2); G.l = 0; G.r = w; G.row = Math.min(58, w / G.cols); G.h = Math.ceil(q.top / G.cols) * G.row + 46; }
        G.x = function (j) { return G.l + (G.r - G.l) * (bars ? (j + 0.5) / (last + 1) : j / last); }; G.y = function (v) { return G.b - (G.b - G.t) * v / q.top; }; G.sx = function (s) { return G.x(from + (last - from) * s / N); };
      }
      // a point set alone joins straight to its neighbours, or to the end of the line if it lies beyond it
      function join(a, b) { for (var k = a + 1; k < b; k++) raw[k] = raw[a] + (raw[b] - raw[a]) * (k - a) / (b - a); }
      function point(j, v) {
        if (bars) { set[j] = v; end = want.every(function (k) { return set[k] != null; }) ? N : 1; return; }
        var s = si(j), a, b; if (s > end) { raw[s] = v; join(end, s); end = s; return; }
        a = si(j - 1); b = Math.min(end, j < last ? si(j + 1) : s); if (want.indexOf(j - 1) < 0 && j - 1 > from) a = si(j - 2); raw[s] = v; join(a, s); if (b > s) join(s, b);
      }
      function path(f, a, b) { for (var p = '', k = a; k <= b; k++) p += (k === a ? 'M' : 'L') + f(k); return p; }
      function runs(a, b, o) {          // the real line, broken where no figure was published
        var p = '', pen = false, f = o || q.v; for (var k = a; k <= b; k++) { if (f[k] == null) { pen = false; continue; } p += (pen ? 'L' : 'M') + G.x(k).toFixed(1) + ' ' + G.y(f[k]).toFixed(1); pen = true; } return p;
      }
      // bars: the given ones in ink, a visitor's own in pale brass, and afterwards the real ones beside an outline of the guess, gold where it was near
      function grow(r, across, wait) { if (calm.matches || !r.animate) return; r.style.transformBox = 'fill-box'; r.style.transformOrigin = across ? '0 50%' : '50% 100%'; r.animate([{ transform: across ? 'scaleX(0)' : 'scaleY(0)' }, { transform: 'none' }], { duration: 900, delay: wait, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); }
      function drawBars(s, anim) {
        var bw = (G.r - G.l) / (last + 1), w = Math.min(bw * 0.72, 92), most = q.x.reduce(function (m, n) { return Math.max(m, n.length); }, 0), fits = bw >= 40;
        q.x.forEach(function (n, j) { if (last > 5 && bw < 36 && j % 2 !== last % 2) return; sv('text', { x: G.x(j), y: G.b + 22, 'text-anchor': 'middle', class: 'ax' + (bw < most * 7.2 + 4 ? ' sm' : '') }, s, n); });
        if (q.e) sv('text', { x: (G.l + G.r) / 2, y: G.b + 46, 'text-anchor': 'middle', class: 'ax' }, s, q.e);
        q.v.forEach(function (v, j) {
          var x = G.x(j) - w / 2, mine = want.indexOf(j) >= 0, u = got(j), bar = function (v, a) { a.x = x; a.width = w; a.y = G.y(v); a.height = Math.max(0, G.b - G.y(v)); return sv('rect', a, s); };
          if (!mine) { bar(v, { fill: INK }); lab(G.x(j), G.y(v) - 8, say(v)); return; }
          if (!shown) {
            sv('rect', { x: x, y: G.t, width: w, height: G.b - G.t, fill: '#F6F3EC' }, s);
            if (u == null) { sv('text', { x: G.x(j), y: G.b - 14, 'text-anchor': 'middle', class: 'hint' }, s, '?'); return; }
            bar(u, { fill: '#E3C987' }); sv('rect', { x: x, y: G.y(u) - 3, width: w, height: 6, fill: YOU }, s); lab(G.x(j), G.y(u) - 10, say(u)); return;
          }
          var b = bar(v, { fill: hit(j) ? '#C9A24B' : INK }); if (q.ref && q.ref[1][j] != null) sv('line', { x1: x - 8, x2: x + w + 8, y1: G.y(q.ref[1][j]), y2: G.y(q.ref[1][j]), stroke: '#fff', 'stroke-width': 8 }, s), sv('line', { x1: x - 8, x2: x + w + 8, y1: G.y(q.ref[1][j]), y2: G.y(q.ref[1][j]), stroke: '#6B7892', 'stroke-width': 4 }, s); if (anim) grow(b, false, 120 * (j - from));
          if (u != null) sv('rect', { x: x - 3, y: G.y(u), width: w + 6, height: Math.max(0, G.b - G.y(u)), fill: 'none', stroke: YOU, 'stroke-width': 2, 'stroke-dasharray': '4 4' }, s);
        });
        if (shown) want.forEach(function (j) { lab(G.x(j), G.y(Math.max(q.v[j], got(j) == null ? 0 : got(j), q.ref ? q.ref[1][j] : 0)) - 8, say(q.v[j])); });
        function lab(x, y, t) { if (fits || t.length <= 4) sv('text', { x: x, y: y, 'text-anchor': 'middle', class: 'lab' + (bw < 52 ? ' sm' : '') }, s, t.length * 8 > bw && q.u ? t.replace(q.u, '') : t); }
      }
      function drawRows(s, anim) {
        var X = function (v) { return G.l + (G.r - G.l) * v / q.top; };
        q.x.forEach(function (n, j) {
          var y = 4 + G.row * j, h = G.row - 10, mid = y + h / 2 + 5, mine = j === q.m, u = got(j), v = q.v[j]; sv('text', { x: G.l - 10, y: mid, 'text-anchor': 'end', class: mine ? 'lab' : 'ax', 'font-size': 14 }, s, G.small && n.length > 17 ? n.replace('Yorkshire and The Humber', 'Yorks & Humber').replace('No free school meals', 'No free meals').replace('Reading, writing, number', 'Basics').replace('Design and technology', 'Design & tech').replace('Physical education', 'PE').replace('No identified SEN', 'No SEN').replace('Disadvantaged pupils', 'Disadvantaged').replace('Parents and partners', 'Parents') : n);
          var row = function (v, f) { return sv('rect', { x: G.l, y: y, width: Math.max(0, X(v) - G.l), height: h, fill: f }, s); };
          if (!mine) { row(v, '#8A94A6'); sv('text', { x: X(v) + 8, y: mid, class: 'ax' }, s, say(v)); return; }
          if (!shown) {
            sv('rect', { x: G.l, y: y, width: G.r - G.l, height: h, fill: '#F6F3EC', stroke: '#C9A24B', 'stroke-dasharray': '4 4' }, s);
            if (u == null) { sv('text', { x: (G.l + G.r) / 2, y: mid, 'text-anchor': 'middle', class: 'hint' }, s, G.small ? 'Drag to guess' : 'Drag along here to guess'); return; }
            row(u, '#E3C987'); sv('rect', { x: X(u) - 3, y: y - 3, width: 6, height: h + 6, fill: YOU }, s); sv('text', { x: X(u) + 10, y: mid, class: 'lab' }, s, say(u)); return;
          }
          var b = row(v, hit(j) ? '#C9A24B' : INK); if (anim) grow(b, true, 200); if (u != null) sv('rect', { x: X(u) - 2, y: y - 4, width: 4, height: h + 8, fill: YOU }, s);
          sv('text', { x: Math.max(X(v), u == null ? 0 : X(u)) + 10, y: mid, class: 'lab' }, s, say(v));
        });
      }
      // similar schools as dots: as many are lit as the visitor says, and then as many as there are
      function spot(k) { return [G.row * ((k - 1) % G.cols + 0.5), 4 + G.row * (Math.floor((k - 1) / G.cols) + 0.5)]; }
      function drawDots(s, anim) {
        var u = got(0), v = q.v[0], lit = Math.round(shown ? v : u || 0), rad = G.row * 0.36, near = hit(0), k, c, p;
        for (k = 1; k <= q.top; k++) {
          p = spot(k); c = sv('circle', { cx: p[0], cy: p[1], r: rad, fill: k <= lit ? (shown ? (near ? '#C9A24B' : INK) : '#E3C987') : '#E4E7EC' }, s);
          if (!shown && k <= lit) { c.setAttribute('stroke', YOU); c.setAttribute('stroke-width', 2); }
          if (anim && !calm.matches && c.animate && k <= lit) c.animate([{ fill: '#E4E7EC', transform: 'scale(.6)' }, { fill: '#E3C987', transform: 'scale(1.15)', offset: 0.6 }, { transform: 'none' }], { duration: 320, delay: 1100 * k / lit, fill: 'backwards' }), c.style.transformBox = 'fill-box', c.style.transformOrigin = '50% 50%';
        }
        if (shown && u) { p = spot(Math.round(u)); sv('circle', { cx: p[0], cy: p[1], r: rad + 3.5, fill: 'none', stroke: '#fff', 'stroke-width': 7 }, s); sv('circle', { cx: p[0], cy: p[1], r: rad + 3, fill: 'none', stroke: YOU, 'stroke-width': 3.5 }, s); }
        if (hold.dataset.f && !shown) { p = spot(Math.max(1, lit)); sv('circle', { cx: p[0], cy: p[1], r: rad + 4, fill: 'none', stroke: INK, 'stroke-width': 2.5 }, s); }
        sv('text', { x: 2, y: G.h - 12, class: shown || u != null ? 'lab' : 'hint' }, s, shown ? v + ' of ' + q.top + (u == null ? '' : '. You said ' + Math.round(u) + '.') : u == null ? 'Tap or drag to light the dots' : Math.round(u) + ' of ' + q.top);
      }
      function paint(anim) {
        var s = sv('svg', { width: G.w, height: G.h, 'aria-hidden': 'true', focusable: 'false' }), t;
        if (gap) { drawRows(s, anim); return swap(s); } if (dots) { drawDots(s, anim); return swap(s); }
        for (t = 0; t <= 4; t++) { var v = q.top * t / 4; if (q.top === 90) { v = [0, 20, 40, 60, 80][t]; } sv('line', { x1: G.l, x2: G.r, y1: G.y(v), y2: G.y(v), stroke: t ? '#D8DDE5' : '#55627A' }, s); sv('text', { x: G.l - 8, y: G.y(v) + 5, 'text-anchor': 'end', class: 'ax' }, s, (+v.toFixed(3)).toLocaleString('en-GB') + q.u); }
        if (bars) { if (q.all && !shown) total(); drawBars(s, anim); return swap(s); }
        var wide = (G.r - G.l) / last, most = q.x.reduce(function (m, n) { return Math.max(m, n.length); }, 0), thin = q.e && wide < most * 7.2 + 4;
        q.x.forEach(function (n, j) { if (thin && j % 2 !== last % 2) return; if (!q.e && j === 0 && from && G.x(from) - G.x(0) < 84) return; if (!q.e && !(j === 0 || j === from || j === last) && (G.w < 860 || G.x(1) - G.x(0) < 54)) return; sv('text', { x: G.x(j), y: G.b + 22, 'text-anchor': j === last && !q.e ? 'end' : j ? 'middle' : 'start', dx: j === last && !q.e ? 24 : j ? 0 : q.e ? -10 : -14, class: 'ax' }, s, n); });
        if (q.e) sv('text', { x: (G.l + G.r) / 2, y: G.b + 46, 'text-anchor': 'middle', class: 'ax' }, s, q.e);
        if (!shown) { sv('rect', { x: G.x(from), y: G.t, width: G.r - G.x(from), height: G.b - G.t, fill: '#F6F3EC' }, s); want.forEach(function (j) { sv('line', { x1: G.x(j), x2: G.x(j), y1: G.t, y2: G.b, stroke: '#C2C8D2', 'stroke-dasharray': '2 5' }, s); }); }
        if (!end && !shown) { var mx = (G.x(from) + G.r) / 2; sv('text', { x: mx, y: G.t + 30, 'text-anchor': 'middle', class: 'hint' }, s, 'Draw your line here'); }
        if (shown && q.ref) sv('path', { d: runs(0, last, q.ref[1]), fill: 'none', stroke: '#6B7892', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, s);
        if (from) sv('path', { d: runs(0, from), fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, s);
        if (end) sv('path', { d: path(function (k) { return G.sx(k).toFixed(1) + ' ' + G.y(raw[k]).toFixed(1); }, 0, end), fill: 'none', stroke: YOU, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': shown ? '1 8' : 'none' }, s);
        if (end && !shown) want.forEach(function (j) { if (got(j) != null) sv('circle', { cx: G.x(j), cy: G.y(got(j)), r: 5, fill: YOU }, s); });
        sv('circle', { cx: G.x(from), cy: G.y(q.v[from]), r: 6, fill: INK }, s); if (!shown) sv('text', { x: G.x(from) + (from ? -8 : 10), y: G.y(q.v[from]) - 14, 'text-anchor': from ? 'end' : 'start', class: 'lab' }, s, say(q.v[from]));
        if (hold.dataset.f && !shown) { var f = +hold.dataset.f, fy = got(f) == null ? raw[end] : got(f); sv('circle', { cx: G.x(f), cy: G.y(fy), r: 12, fill: 'none', stroke: INK, 'stroke-width': 2.5 }, s); sv('text', { x: G.x(f), y: G.y(fy) - 20, 'text-anchor': 'middle', class: 'lab' }, s, say(fy)); }
        if (shown) {
          var ln = sv('path', { d: runs(from, last), fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, s), g = sv('g', {}, s), top = want.reduce(function (m, j) { return +fix(q.v[j], q.d) > +fix(q.v[m], q.d) ? j : m; }, want[0]);
          want.forEach(function (j) { if (hit(j)) sv('circle', { cx: G.x(j), cy: G.y(q.v[j]), r: 11, fill: '#C9A24B' }, g); sv('circle', { cx: G.x(j), cy: G.y(q.v[j]), r: 5, fill: INK }, g); });
          (q.e && wide >= 46 ? [from].concat(want) : G.x(last) - G.x(top) < 60 && top !== last ? [from, last] : [from, top, last]).filter(function (j, k, a) { return a.indexOf(j) === k; }).forEach(function (j) { var under = got(j) != null && got(j) > q.v[j]; sv('text', { x: G.x(j), dx: j === last ? 22 : j === from && from === 0 ? (wide < 90 ? -6 : 12) : 0, y: G.y(q.v[j]) + (j !== from && under ? 24 : -14), 'text-anchor': j === last ? 'end' : j === from && from === 0 ? 'start' : 'middle', class: 'lab' }, g, say(q.v[j])); });
          if (anim && !calm.matches && ln.getTotalLength) {
            var len = ln.getTotalLength(); ln.style.strokeDasharray = len; ln.style.strokeDashoffset = len; g.style.opacity = 0;
            requestAnimationFrame(function () { requestAnimationFrame(function () { ln.style.transition = 'stroke-dashoffset 1.4s ease-in-out'; ln.style.strokeDashoffset = 0; g.style.transition = 'opacity .3s 1.3s'; g.style.opacity = 1; }); });
          }
        }
        swap(s);
      }
      function swap(s) {
        var old = hold.querySelector('svg'); if (old) old.replaceWith(s); else hold.append(s);
        want.forEach(function (j) { if (got(j) != null) { slide[j].value = got(j); slide[j].setAttribute('aria-valuetext', say(got(j))); } });
        if (!shown) { go.disabled = end < N; clr.hidden = !end; }
      }

      // drawing
      var down = null;
      // a swipe here is never a flick of the page: otherwise the browser can swallow a tap that follows quickly
      if (!gap) hold.addEventListener('touchstart', function (e) { if (down && e.cancelable) e.preventDefault(); }, { passive: false });
      hold.addEventListener('touchmove', function (e) { if (down && down.moved && e.cancelable) e.preventDefault(); }, { passive: false });
      hold.addEventListener('pointerdown', function (e) {
        if (shown || e.button > 0) return; var p = where(e); if (bars ? !one && (p.x < G.l || p.x > G.r) : p.x < G.x(from) + 4) return; e.preventDefault(); hold.setPointerCapture(e.pointerId); down = { x: p.x, y: p.y, s: null, moved: false };
      });
      hold.addEventListener('pointermove', function (e) {
        if (!down) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(function (c) {
          var p = where(c); if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) < 6) return;
          if (gap && !down.moved && Math.abs(p.x - down.x) < 1.5 * Math.abs(p.y - down.y)) return;          // up and down is the page being scrolled
          if (bars) { var o = down.at || down, n = one ? 1 : Math.max(1, Math.ceil(Math.abs(p.x - o.x) / 8)); if (!down.moved) lift(down); for (var i = 1; i <= n; i++) lift({ x: o.x + (p.x - o.x) * i / n, y: o.y + (p.y - o.y) * i / n }); down.moved = true; down.at = p; return; }          // a quick sweep misses none
          if (!down.moved) { down.moved = true; put(sample(down.x), val(down.y)); }
          put(sample(p.x), val(p.y));
        }); if (down.moved) paint();
      });
      hold.addEventListener('pointerup', function (e) { if (!down) return; if (bars) { if (!down.moved) lift(where(e)); } else if (!down.moved) { var p = where(e), n = want.reduce(function (a, b) { return Math.abs(G.x(b) - p.x) < Math.abs(G.x(a) - p.x) ? b : a; }); point(n, val(p.y)); } else if (N - end <= N * 0.04) { var z = raw[end]; for (var k = end + 1; k <= N; k++) raw[k] = z; end = N; } down = null; paint(); });
      hold.addEventListener('pointercancel', function () { down = null; });
      function near(x) { var j = Math.floor((x - G.l) / (G.r - G.l) * (last + 1)); return want.indexOf(j) >= 0 ? j : null; }
      function lift(p) { if (gap) point(q.m, Math.max(0, Math.min(q.top, q.top * (p.x - G.l) / (G.r - G.l)))); else if (dots) point(0, Math.max(0, Math.min(q.top, G.cols * Math.max(0, Math.min(Math.ceil(q.top / G.cols) - 1, Math.floor((p.y - 4) / G.row))) + Math.max(0, Math.min(G.cols, Math.floor(p.x / G.row + 0.8)))))); else { var j = near(p.x); if (j != null) point(j, val(p.y)); } }          // one sweep across sets every bar it passes
      function where(e) { var b = hold.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
      function sample(x) { return Math.max(1, Math.min(N, Math.round(N * (x - G.x(from)) / (G.r - G.x(from))))); }
      function val(y) { return Math.max(0, Math.min(q.top, q.top * (G.b - y) / (G.b - G.t))); }
      function put(s, v) {
        var a = down.s; raw[s] = v; if (a == null) { if (s > end) { join(end, s); end = s; } } else { if (s > a) join(a, s); else if (s < a) join(s, a); if (s > end) end = s; } down.s = s;
      }

      function reveal(old) {          // old: a line this browser remembers, shown again without the show
        old = old === true; if (end < N) return; shown = true; how.remove(); sum.remove(); delete hold.dataset.f; paint(!old);
        var off = want.map(function (j) { return got(j) - q.v[j]; }), mean = off.reduce(function (a, b) { return a + Math.abs(b); }, 0) / off.length, lean = off.reduce(function (a, b) { return a + b; }, 0) / off.length;
        var score = Math.max(0, Math.round(100 * (1 - mean / q.z))), again = !old && first[q.k] != null, best = !again && !old && Object.keys(first).length && Object.keys(first).every(function (k) { return first[k] < score; }), hits = want.filter(hit), move = !calm.matches && !old, dp = q.w === 'words' || dots ? 0 : q.d === 2 ? 2 : 1, m = dp ? fix(mean, dp) : Math.round(mean).toLocaleString('en-GB');
        if (old) score = first[q.k]; if (!again && !old) { first[q.k] = score; lines[q.k] = want.map(got); store(at, score, lines[q.k]); head(); if (sofar() === Q.length) result(); } chips(); var all = sofar() === Q.length;
        var p = el('div', 'dr-s'), say2 = el('div');
        say2.append(el('p', 'dr-v', (K ? K.word(score) : word(score)) + (best && score >= 50 ? ' Your best so far.' : '')),
          el('p', 'dr-m', (hits.length ? (hits.length === want.length ? 'Every point' : hits.length + ' of ' + want.length + ' points').replace('points', bars ? 'bars' : 'points').replace('Every point', one ? 'Your guess is' : bars ? 'Every bar' : 'Every point') + ' within ' + q.hw + (one ? '. ' : bars ? ' of the real one, marked in gold. ' : ' of the real line, marked in gold. ') : '') + (one ? 'You were ' : 'On average you were ') + m + ' ' + (+m === 1 ? q.w.replace(/^(notice|word|point|school)s/, '$1').replace('percentage points', 'percentage point') : q.w) + ' out' + (mean > q.h && Math.abs(lean) > 0.7 * mean ? (bars ? ', and guessed ' : ', and drew it ') + (lean > 0 ? 'higher' : 'lower') + ' than it is.' : '.') + (again ? ' Your first go, ' + first[q.k] + ', is the one that counts.' : '')));
        p.append(ring(score, move ? 1300 : null), say2);
        if (move && score >= 75) burst(hold, (hits.length ? hits : want).map(function (j) { return dots ? spot(Math.max(1, q.v[0])) : gap ? [G.l + (G.r - G.l) * q.v[j] / q.top, G.row * j] : [G.x(j), G.y(q.v[j])]; }), score >= 90 ? 64 : 36, 1350);
        var t = el('table', 'vh'), c = el('caption', '', bars ? 'Your guess beside the real figure' : 'Your line beside the real one'), b = el('tbody'), hd = el('tr'); ['', 'Yours', 'Real'].forEach(function (x) { var d = el(x ? 'th' : 'td', '', x); if (x) d.scope = 'col'; hd.append(d); }); b.append(hd);
        want.forEach(function (j) { var r = el('tr'), d = el('th', '', q.x[j]); d.scope = 'row'; r.append(d, el('td', '', say(got(j))), el('td', '', say(q.v[j]))); b.append(r); }); t.append(c, b);
        out.replaceChildren(p, el('p', 'dr-w', q.a));
        out.append(el('p', 'fd-s', q.n + (q.fn ? ' ' + q.fn + ' would score ' : gap ? ' Guessing the average of the others would score ' : bars ? ' Setting every bar level with the first would score ' : ' A flat line would score ') + q.fl + '. Source: ' + q.s + '.')); R.append(key(), t);
        var a = el('a', 'btn quiet', q.c); a.href = q.l; var left = Q.map(function (x, k) { return k; }).filter(function (k) { return first[Q[k].k] == null; }), to = left.filter(function (k) { return k > at; })[0]; if (to == null) to = left[0];
        var nx = all ? button('btn', K ? 'See how well you know it' : 'See your result', function () { res.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); res.querySelector('.dr-v').focus({ preventScroll: true }); }) : button('btn', 'Next question', function () { ask(to, true); }), re = button('fd-l', 'Try it again', function () { ask(at, true, true); });
        if (all && old) acts.replaceChildren(a, re); else acts.replaceChildren(nx, a, re); keys.remove(); if (old) return; h.focus({ preventScroll: true });
        if (!G.small) return; var y = hold.getBoundingClientRect(); if (y.top < 0 || y.bottom > innerHeight) hold.scrollIntoView({ block: 'start' });
      }
      function key() { var k = el('p', 'dr-y'); (dots ? [] : gap ? [[YOU, 'Your guess', ''], [INK, 'The real figure', '']] : bars ? [[YOU, 'Your bars', 'dot'], [INK, 'The real bars', '']] : [[YOU, 'Your line', 'dot'], [INK, 'The real line', '']]).concat(q.ref ? [['#6B7892', q.ref[0], '']] : []).forEach(function (x) { var s = el('span'), n = el('i', x[2]); if (!x[2]) n.style.borderColor = x[0]; s.append(n, x[1]); k.append(s); }); return k; }

      hold.classList.toggle('rows', gap); hold.classList.toggle('dots', dots); size(); var back = !fresh && first[q.k] != null && lines[q.k];
      if (one) hold.style.minHeight = G.h + 'px';
      if (back && back.length === want.length) { want.forEach(function (j, k) { point(j, back[k]); }); reveal(true); } else paint();
      if (ask.ro) ask.ro.disconnect(); ask.ro = window.ResizeObserver && new ResizeObserver(function () { if (hold.clientWidth && hold.clientWidth !== G.w) { size(); paint(); } }); if (ask.ro) ask.ro.observe(hold);
      if (focus) { h.focus({ preventScroll: true }); var y = sec.getBoundingClientRect().top; if (y < 0) scrollTo(0, scrollY + y - 12); }
    }
  }
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var here = null;
  function load() {
    get('/assets/home/draw/index.json').then(function (I) {
      if (PAGE && /^[a-z]+$/.test(part)) return get('/assets/home/draw.json').then(function (Q) { start(Q, null, I); });
      var now = count(today()), n0 = count(I.start), p = PAGE && /^\d{4}-\d\d-\d\d$/.test(part) ? count(part) : NaN, n = p >= n0 && p <= now ? p : Math.max(now, n0); if (n !== p) beat = null;
      if (n === now) here = day(n); return get('/assets/home/draw/d/' + (n - n0) % I.days + '.json').then(function (Q) { start(Q, day(n), I); });
    }).catch(function () { sec.hidden = true; }).then(function () { if (PAGE) PAGE.classList.remove('wait'); });          // the rest of the page waits, so that nothing jumps
  }
  // a page left open past midnight takes the new day's three when it is looked at again, unless a set is half done
  document.addEventListener('visibilitychange', function () { if (document.hidden || !here || here === today()) return; var x = read().d[here]; if (!x || full(x)) location.reload(); });
  if (sec.dataset.own != null) window.EGplay = function (Q, K) { box.replaceChildren(); sec.querySelectorAll('.dr-e').forEach(function (e) { e.remove(); }); start(Q, null, null, K); };
  else if (PAGE || !window.IntersectionObserver) load();
  else { var io = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '900px' }); io.observe(sec); }
})();
