/* Educated Guess on a phone's home screen. Runs before draw.js and teams.js, on /guess/ only.
   Android and desktop Chrome read the manifest and share the browser's storage, so the streak is simply there. On an iPhone or iPad
   a home-screen app has storage of its own, apart from Safari's, and would open with no streak and no teams. So there the page has no
   manifest (the icon then opens the address it was added from), and while the instructions are open that address ends
   #keep=<days, scores and teams>. The app reads it once, on its first opening. The part after a # is never sent to a server.
   If that fails, or a team's link has to be opened in the app, the app has a box to paste into. A browser tab ignores #keep.
   Nothing here nags: one line after a finished day, which "Not now" ends for good, and a section lower down the page. */
(function () {
  'use strict';
  var DAYS = 'home-draw', TEAMS = 'home-teams', DONE = 'home-keep', NO = 'home-keep-no', ua = navigator.userAgent, root = document.documentElement;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua), phone = ios || android;
  var inside = /LinkedInApp|FBAN|FBAV|Instagram|; wv\)/.test(ua), app = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, offer = null;
  var sec = document.getElementById('ph'), body = document.getElementById('ph-b'), home = location.pathname + location.search + location.hash;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function button(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function json(k) { try { return JSON.parse(get(k)); } catch (e) { return null; } }
  function days() { var m = json(DAYS); return m && m.d && typeof m.d === 'object' ? m : { d: {} }; }
  function teams() { var m = json(TEAMS); return Array.isArray(m) ? m : []; }

  // what is carried: eleven characters for each day (its number, three scores and whether it was finished on the day and counted), the
  // latest day in full, and the teams. A year of days is about 4,000 characters.
  function pack() {
    var m = days().d, ds = Object.keys(m).filter(function (d) { return /^\d{4}-\d\d-\d\d$/.test(d) && m[d] && Array.isArray(m[d].a); }).sort(), last = ds[ds.length - 1];
    return ds.slice(-400).map(function (d) {
      var x = m[d]; return Math.round(Date.parse(d + 'T00:00:00Z') / 864e5).toString(36).padStart(4, '0') + [0, 1, 2].map(function (j) { var y = x.a[j]; return y && y.s >= 0 && y.s <= 100 ? Math.round(y.s).toString(16).padStart(2, '0') : 'ff'; }).join('') + ((x.on ? 1 : 0) + (x.c ? 2 : 0));
    }).join('') + '.' + encodeURIComponent(JSON.stringify({ l: last ? [last, m[last]] : null, g: teams().map(function (t) { return { c: t.c, t: t.t, n: t.n, i: t.i, k: t.k }; }) }));
  }
  function unpack(s) {
    var at = s.indexOf('.'), p = s.slice(0, at), m = {}, x, k, o; if (at < 0 || p.length % 11 || !/^[0-9a-z]*$/.test(p)) return null;
    for (k = 0; k < p.length; k += 11) {
      var d = new Date(parseInt(p.substr(k, 4), 36) * 864e5), f = +p[k + 10]; if (isNaN(d) || !(f >= 0 && f < 4)) return null;
      x = { a: [0, 1, 2].map(function (j) { var v = parseInt(p.substr(k + 4 + 2 * j, 2), 16); return v <= 100 ? { s: v } : null; }) }; if (f & 1) x.on = 1; if (f & 2) x.c = 1; m[d.toISOString().slice(0, 10)] = x;
    }
    try { o = JSON.parse(decodeURIComponent(s.slice(at + 1))); } catch (e) { return null; }
    if (o && o.l && m[o.l[0]] && o.l[1] && Array.isArray(o.l[1].a) && o.l[1].a.every(function (y) { return !y || (y.s >= 0 && y.s <= 100); })) m[o.l[0]] = o.l[1];
    return { d: m, g: (o && Array.isArray(o.g) ? o.g : []).filter(function (t) { return t && [t.c, t.t, t.n, t.i, t.k].every(function (v) { return typeof v === 'string' && v && v.length < 80; }); }).slice(0, 5) };
  }
  function take(s) {          // what is already here is kept; only what is missing is added
    var o = unpack(s), m = days(), g = teams(), n = 0; if (!o) return false;
    Object.keys(o.d).forEach(function (d) { var y = m.d[d]; if (!y || !Array.isArray(y.a) || !y.a.some(Boolean)) { m.d[d] = o.d[d]; n++; } });
    o.g.forEach(function (t) { if (g.length < 5 && !g.some(function (x) { return x.c === t.c; })) { g.push(t); n++; } });
    return set(DAYS, JSON.stringify(m)) && set(TEAMS, JSON.stringify(g)) && n >= 0;
  }

  // the address, first: before the other scripts read it
  var sent = (location.hash.match(/^#keep=(.+)$/) || [])[1];
  if (sent) { if (app && !get(DONE) && take(sent)) set(DONE, '1'); history.replaceState(null, '', location.pathname + location.search); home = location.pathname + location.search; }
  if (app) {
    root.classList.add('app');
    var v = document.querySelector('meta[name="viewport"]'); if (ios && v) v.content += ',viewport-fit=cover';
    // an icon added from one day's page, or from someone's result, opens today's three all the same
    var began; try { began = sessionStorage.getItem('app'); sessionStorage.setItem('app', '1'); } catch (e) { began = '1'; }
    if (!began && !document.referrer && /^\/guess\/\d{4}-/.test(location.pathname)) { location.replace('/guess/'); return; }
  } else if (!ios) { var l = el('link'); l.rel = 'manifest'; l.href = /^\/guess\/school\//.test(location.pathname) ? '/assets/app/school.webmanifest' : '/assets/app/guess.webmanifest'; document.head.append(l); }
  if (!sec) return;

  function copy(b, text, said) { var was = b.textContent, no = function () { prompt('Copy this', text); }; if (!navigator.clipboard) return no(); navigator.clipboard.writeText(text).then(function () { b.textContent = said || 'Copied'; setTimeout(function () { b.textContent = was; }, 3000); }, no); }
  function steps(a) { var o = el('ol', 'ph-o'); a.forEach(function (x) { var i = el('li'); x.forEach(function (y, k) { i.append(k % 2 ? el('b', '', y) : y); }); o.append(i); }); return o; }
  function played() { var m = days().d; return Object.keys(m).length > 0 || teams().length > 0; }
  function p(x) { return el('p', 'dp-p', x); }

  var SAFARI = [['Tap ', 'Share', ', the square with an arrow. On newer iPhones it is behind the three dots.'], ['Choose ', 'Add to Home Screen', '. You may need to scroll down or tap View More.'], ['Leave ', 'Open as Web App', ' switched on, if you see it, and tap ', 'Add', '.']];
  function draw() {
    var out = [], b;
    if (app) {          // in the app itself: only an iPhone needs anything, and only until the streak is there
      if (!ios) { sec.hidden = true; return; }
      sec.querySelector('h2').textContent = 'Bring something in';
      var f = el('form', 'ph-f'), lab = el('label', 'tm-f', 'Paste it here'), i = el('input'), m = el('p', 'tm-m'); i.type = 'text'; i.autocomplete = 'off'; i.required = true; lab.append(i); m.setAttribute('role', 'status'); b = el('button', 'btn', 'Bring it in'); b.type = 'submit'; f.append(lab, b, m);
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var t = i.value.trim(), k = (t.match(/#keep=(\S+)/) || [])[1], c = (t.match(/\/guess\/team\/#([\w-]+)/) || [])[1];
        if (k && take(k)) { set(DONE, '1'); location.reload(); return; }
        if (c) { history.replaceState(null, '', '/guess/team/#' + c); location.reload(); return; }
        m.textContent = 'That is not a team’s link or a streak copied from this page.';
      });
      var dt = el('details', 'tm-s'); dt.append(el('summary', '', 'Paste a team’s link or your streak'), f); if (!played()) dt.open = true;
      body.replaceChildren(p('This app keeps its own scores, apart from Safari’s. If someone sends you a team’s link, copy it and paste it here. If your streak did not come with you, open this page in Safari, tap “Copy my streak” under “Keep it on your phone”, and paste that.'), dt); return;
    }
    if (inside && phone) {
      b = button('btn', 'Copy the address', function () { copy(b, location.origin + '/guess/'); });
      out = [p('You are reading this inside another app, which cannot add it to your home screen. Open the page in ' + (ios ? 'Safari' : 'Chrome') + ' first, from the app’s own menu or by copying the address.'), b];
    } else if (ios) {
      b = button('btn', 'Show me how', function () { open(true); }); b.id = 'ph-go'; b.setAttribute('aria-expanded', 'false');
      out = [p('Put Educated Guess on your home screen and it opens like an app, straight at today’s three. There is nothing to download.' + (played() ? ' Your streak and any teams go with it.' : '')), b];
    } else if (offer) {
      b = button('btn', phone ? 'Add to home screen' : 'Add to this computer', function () { var o = offer; offer = null; o.prompt(); o.userChoice.then(function (r) { if (r.outcome !== 'accepted') draw(); }); });
      out = [p('Add Educated Guess ' + (phone ? 'to your home screen' : 'to this computer') + ' and it opens like an app, straight at today’s three. There is nothing to download from a store, and your streak stays with you.'), b];
    } else if (android) out = [p('Put Educated Guess on your home screen and it opens straight at today’s three. Your streak stays with you.'), steps([['Open your browser’s ', 'menu', ', usually three dots or three lines.'], ['Choose ', 'Add to Home screen', ' or ', 'Install', '.']])];
    else out = [p('On your phone, go to mrkdltn.com/guess and look for this section: it shows you how to put the game on your home screen. On this computer, a bookmark brings you straight back (' + (/Mac/.test(navigator.platform) ? 'Command' : 'Ctrl') + ' and D).')];
    body.replaceChildren.apply(body, out);
  }
  // iPhone: the address carries the streak only while these steps are on the page
  // (and so does the page's canonical link, in case Safari prefers that to the address)
  var canon = document.querySelector('link[rel="canonical"]'), plain = canon && canon.href;
  function carry() { history.replaceState(null, '', '/guess/#keep=' + pack()); if (canon) canon.href = location.href; }
  function open(on) {
    var b = document.getElementById('ph-go'), w = document.getElementById('ph-w'); if (!b) return;
    if (!on || w) { if (w) w.remove(); history.replaceState(null, '', home); if (canon) canon.href = plain; b.textContent = 'Show me how'; b.setAttribute('aria-expanded', 'false'); return; }
    w = el('div'); w.id = 'ph-w'; w.tabIndex = -1; w.append(steps(SAFARI));
    if (played()) { var c = button('fd-l', 'Copy my streak', function () { copy(c, location.origin + '/guess/#keep=' + pack(), 'Copied'); }), n = p('Your streak should be there when you open it. If it is not, copy it here and paste it in at the foot of the app. Keep the copy to yourself: it stands for you in your teams. '); n.append(c); w.append(n); }
    b.after(w); b.textContent = 'Close'; b.setAttribute('aria-expanded', 'true'); carry(); w.focus({ preventScroll: true });
  }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); offer = e; draw(); strip(); });
  addEventListener('appinstalled', function () { offer = null; set(NO, '1'); var s = document.getElementById('ph-s'); if (s) s.remove(); body.replaceChildren(p('Done. Educated Guess is ' + (phone ? 'on your home screen' : 'on this computer') + '.')); });

  // one line under the day's result, for a phone
  var ready = false;
  function strip() {
    var res = document.querySelector('.dr-e.on'); if (!ready || !res || app || !phone || get(NO) || document.getElementById('ph-s')) return;
    var s = el('div', 'ph-s'), a = el('p'); s.id = 'ph-s'; s.append(el('p', '', 'Three more tomorrow. Put the game on your home screen and they are one tap away.')); var img = el('img'); img.src = '/assets/app/icon-180.png'; img.alt = ''; img.width = img.height = 52; s.prepend(img);
    a.append(button('btn', 'Add it', function () { if (offer) { body.querySelector('.btn').click(); return; } sec.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (ios && !inside && !document.getElementById('ph-w')) open(true); }), button('fd-l', 'Not now', function () { set(NO, '1'); s.remove(); }));
    s.append(a); res.after(s);
  }
  document.addEventListener('eg', function () {
    if (document.getElementById('ph-w')) carry();
    var g = window.EGday, x = g && g.live && days().d[g.d]; ready = !!(x && Array.isArray(x.a) && x.a.length === 3 && x.a.every(Boolean)); strip();
  });
  draw();
})();
