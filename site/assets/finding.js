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
      box.replaceChildren(b, w);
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
