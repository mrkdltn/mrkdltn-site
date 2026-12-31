/* Things to find. Loaded on every page by sitefind.js. A few pages of this site are listed nowhere (not in the menu, the search's pages,
   the sitemap or What's new): a reader comes across them. This file keeps what has been found (localStorage md-found: nothing is sent),
   shows a small brass glint now and then, and listens for the ways in. Rules: never more than one glint a visit; nothing moves the reader
   to another page without a press; every way in by touch also has a word that can be typed in the search; no fact a reader needs is
   only on one of these pages. Each page works by its own address, and calls nothing here: it is marked as found when it opens. */
(function () {
  'use strict';
  if (window.top !== window || window.MDtrail) return;
  // id: address, name, the clue given in the pocket, the words that open it from the search, the parts of the site its glint suits
  var ALL = [
    ['hear', '/hear/', 'Hear the school year', 'Some calendars hum when you press them.', ['listen', 'sing', 'song', 'hum', 'hear the school year'], /attendance/],
    ['replay', '/replay/', 'Replay England', 'Type a year you remember into the search.', ['rewind', 'replay', 'replay england', '2013', '2014', '2015', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024'], /attendance|one/],
    ['night', '/night/', 'The night sky', 'Come back after midnight.', ['stars', 'midnight', 'goodnight', 'night sky', 'the night sky'], /./],
    ['opposite', '/opposite/', 'Its opposite', 'Search for a school, but spell it backwards.', ['opposite', 'mirror', 'backwards', 'its opposite'], /explorer|one|imagine|likeness/],
    ['assembly', '/assembly/', 'Assembly', 'At the foot of a page, keep going.', ['assembly', 'hall', 'chairs'], /attendance|writing|about/],
    ['heatwave', '/heatwave/', 'The heatwave', 'Three squares in June are darker than the rest. Press one.', ['heatwave', 'the heatwave', 'hot', 'too hot'], /attendance/],
    ['scarf', '/scarf/', 'The scarf', 'Listen to a whole year, right to the end.', ['knit', 'knitting', 'scarf', 'the scarf', 'wool'], /attendance|hear/]
  ].map(function (a) { return { id: a[0], href: a[1], name: a[2], clue: a[3], words: a[4], suits: a[5] }; });
  var KEY = 'md-found', path = location.pathname, live = /(^|\.)mrkdltn\.com$/.test(location.hostname), qs = new URLSearchParams(location.search);
  var read = function () { try { var o = JSON.parse(localStorage.getItem(KEY)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  var write = function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* storage off: nothing is kept */ } };
  var ses = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var found = function () { var o = read(); return ALL.filter(function (a) { return Object.prototype.hasOwnProperty.call(o, a.id); }).map(function (a) { return { id: a.id, href: a.href, name: a.name, on: String(o[a.id]) }; }); };
  var left = function () { var o = read(); return ALL.filter(function (a) { return !Object.prototype.hasOwnProperty.call(o, a.id); }); };
  var el = function (t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  var by = function (id) { return ALL.filter(function (a) { return a.id === id; })[0]; };

  var css = el('style'); css.textContent = '.md-chip{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom));z-index:60;display:flex;align-items:center;gap:4px;max-width:calc(100vw - 24px);box-sizing:border-box;background:#0B1A2E;color:#F5F1E8;border:1px solid #C9A24B;border-radius:2px;font:500 16px/1.35 "Hanken Grotesk",Arial,sans-serif;padding:4px 4px 4px 16px;width:max-content}' +
    '.md-chip a{color:#F0D48A;padding:12px 8px;text-underline-offset:3px}.md-chip button{all:unset;box-sizing:border-box;cursor:pointer;min-width:44px;min-height:44px;text-align:center;font-size:20px;line-height:44px}.md-chip button:focus-visible,.md-chip a:focus-visible,.md-glint:focus-visible{outline:3px solid #F0D48A;outline-offset:-3px}' +
    '.md-glint{position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:55;width:48px;height:48px;display:grid;place-items:center;border-radius:50%;background:#0B1A2E;border:1px solid #C9A24B;box-shadow:0 4px 18px rgba(11,26,46,.35)}.md-glint svg{width:20px;height:20px;overflow:visible}.md-glint path{fill:#E9C873}' +
    '@media(prefers-reduced-motion:no-preference){.md-glint{animation:md-in .6s both}.md-glint path{transform-origin:12px 12px;animation:md-turn 1.4s .5s both}@keyframes md-in{from{opacity:0;transform:scale(.4)}}@keyframes md-turn{from{transform:rotate(-180deg) scale(.3)}60%{transform:rotate(12deg) scale(1.35)}}}' +
    '.md-pocket{white-space:nowrap}@media print{.md-chip,.md-glint,.md-pocket{display:none!important}}';
  document.head.append(css);

  var chipEl = null;
  function chip(text, href, label) {          // one line at the foot of the screen, with a link; it stays until it is closed
    if (chipEl) chipEl.remove(); var c = chipEl = el('div', 'md-chip'), s = el('span', '', text), x = el('button', '', '×'); c.setAttribute('role', 'status'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', function () { c.remove(); chipEl = null; }); c.append(s); if (href) { var a = el('a', '', label); a.href = href; c.append(a); } c.append(x); document.body.append(c);
    var g = document.querySelector('.md-glint'); if (g) g.remove();
  }

  // ---- marked as found when its page opens
  var here = ALL.filter(function (a) { return path === a.href; })[0];
  if (here) { var o = read(); if (!Object.prototype.hasOwnProperty.call(o, here.id)) { o[here.id] = new Date().toISOString().slice(0, 10); write(o); if (read()[here.id]) setTimeout(function () { chip('Found: ' + here.name + '.', '/pocket/', found().length === 1 ? 'Kept in your pocket' : found().length + ' in your pocket'); }, 1200); } }

  // ---- the pocket: a link in the footer, once there is something in it
  function pocket() {
    var f = document.querySelector('.site-foot .wrap > span:last-child, .site-foot span:last-child'), n = found().length; if (!f || !n || path === '/pocket/' || f.querySelector('.md-pocket')) return;
    var w = el('span', 'md-pocket', ' · '), a = el('a', '', 'Your pocket: ' + n + ' found'); a.href = '/pocket/'; w.append(a); f.append(w);
  }
  pocket();

  // ---- the glint: at most one a visit, never on the first two pages, and not where someone is playing or has just found something
  var ukHour = function () { if (!live && qs.has('hour')) return +qs.get('hour'); try { return +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/London' }).format(new Date()); } catch (e) { return 12; } };
  var night = ukHour() < 5, seen = (+ses('md-pages') || 0) + 1; ses('md-pages', String(seen));
  var STAR = 'M12 0L14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z', GEM = 'M12 1L22 12 12 23 2 12Z';
  function glint() {
    if (here || path === '/pocket/' || /^\/(guess|working|find)\//.test(path) || ses('md-glint')) return; var un = left(), sky = by('night'), dark = night && un.indexOf(sky) >= 0, test = !live && qs.has('glint'); if (!un.length) return;
    if (!test && !dark && (seen < 3 || Math.random() > .35)) return;
    var fit = un.filter(function (a) { return a.id !== 'night' && a.suits.test(path); }), pick = dark ? sky : (fit.length ? fit : un)[Math.floor(Math.random() * (fit.length || un.length))];
    setTimeout(function () { if (document.hidden || chipEl || document.querySelector('.tray:not([hidden])') || document.documentElement.classList.contains('sf-open')) return; ses('md-glint', '1');
      var a = el('a', 'md-glint'); a.href = pick.href; a.title = 'Something to find'; a.setAttribute('aria-label', 'Something to find'); a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (dark ? STAR : GEM) + '"/></svg>'; document.body.append(a); }, test ? 200 : dark ? 4000 : 9000 + Math.random() * 12000);
  }
  glint();

  // ---- the ways in by touch
  document.addEventListener('click', function (e) {          // a square of the day-by-day calendars
    var r = e.target.closest && e.target.closest('#ax-ribbon rect.c, #px-cal rect.c'), d = r && r.__data__; if (!d || !d.iso) return;
    if (/^2026-06-2[456]$/.test(d.iso)) chip('That was the heatwave.', '/heatwave/', 'Watch it cross England'); else if (!ses('md-hum')) { ses('md-hum', '1'); chip('This square has a sound.', '/hear/', 'Hear the year'); }
  }, true);          // on the way down, because the charts keep the press to themselves
  var push = 0, last = 0, ty = null, told = false;          // at the foot of a page, keep going
  var foot = function () { return innerHeight + scrollY >= document.documentElement.scrollHeight - 3 && scrollY > 200; };
  function more(dy) { var t = Date.now(); if (told || here || path === '/pocket/' || !foot() || dy <= 0) { push = 0; return; } if (t - last > 1500) push = 0; last = t; push += Math.min(dy, 120); if (push > 1100) { told = true; chip('There is a hall down here.', '/assembly/', 'Go in'); } }
  addEventListener('wheel', function (e) { more(e.deltaY * (e.deltaMode ? 30 : 1)); }, { passive: true });
  addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', function (e) { var y = e.touches[0].clientY; if (ty != null) more((ty - y) * 2.5); ty = y; }, { passive: true });

  // ---- the ways in by the search: a word, a year, or a school's name backwards
  var flat = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  function search(q, schools) {
    var w = flat(q), a = ALL.filter(function (x) { return x.words.indexOf(w) >= 0; })[0]; if (a) return { href: a.href, text: 'You found something' };
    if (w.length < 8 || !schools) return null; var b = flat(q.split('').reverse().join('')), s = schools.filter(function (x) { return flat(x.name).indexOf(b) === 0; });
    s.sort(function (x, y) { return flat(x.name).length - flat(y.name).length; }); return s.length ? { href: '/opposite/#u=' + s[0].u, text: s[0].name + ', the other way round' } : null;
  }
  window.MDtrail = { found: found, left: left, search: search, chip: chip, empty: function () { try { localStorage.removeItem(KEY); } catch (e) { /* nothing kept */ } } };
  document.dispatchEvent(new Event('md-trail'));
})();
