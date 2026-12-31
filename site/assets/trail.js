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
    ['scarf', '/scarf/', 'The scarf', 'Listen to a whole year, right to the end.', ['knit', 'knitting', 'scarf', 'the scarf', 'wool'], /attendance|hear/],
    ['namesakes', '/namesakes/', 'Namesakes', 'Search for a saint, or a tree.', ['namesakes', 'namesake', 'oak', 'elm', 'ash', 'saint', 'st mary', 'st marys', 'st john', 'st johns', 'st joseph', 'st josephs', 'st peter', 'st peters', 'st james', 'st michael', 'st pauls', 'holy trinity', 'all saints', 'sacred heart'], /explorer|one/],
    ['bonjour', '/bonjour/', 'Bonjour', 'Say hello to the search, but not in English.', ['bonjour', 'salut', 'hola', 'hallo', 'guten tag', 'buenos dias'], /curriculum/],
    ['edge', '/edge/', 'The edge of the map', 'Zoom into England by likeness, then drag until there is nothing left.', ['edge', 'the edge of the map', 'edge of the map', 'the sea', 'lighthouse', 'remote', 'island'], /likeness|explorer/],
    ['twin', '/twin/', 'Meet its twin', 'Press a school’s name at the top of its page, and hold.', ['twin', 'twins', 'double', 'doppelganger', 'meet its twin'], /explorer|attendance|one/],
    ['road', '/road-trip/', 'The road trip', 'Draw circles on a chart, round and round.', ['road trip', 'roadtrip', 'the road trip', 'are we nearly there yet', 'petrol'], /explorer|one|likeness|plot/],
    ['light', '/first-light/', 'First light', 'Come early on a winter morning.', ['sunrise', 'dawn', 'first light', 'dark', 'good morning'], /attendance/],
    ['friday', '/friday/', 'Friday afternoon', 'Come back on a Friday, after the bell.', ['friday', 'fridays', 'friday afternoon', 'thank goodness its friday', 'tgif'], /attendance/],
    ['last', '/last-day/', 'The last day of term', 'At the end of term, wait a moment on the front page.', ['home time', 'hometime', 'last day of term', 'the last day of term', 'end of term', 'school bell'], /attendance/],
    ['coin', '/coin/', 'Toss a coin', 'Tap any figure four times, quickly.', ['coin', 'toss a coin', 'toss', 'heads', 'tails', 'luck', 'regression to the mean'], /explorer|plot/],
    ['two', '/two/', 'Two children, one birthday', 'Give the search two postcodes at once.', ['two children', 'birthday', 'happy birthday', 'two children one birthday'], /one|places|explorer/],
    ['since', '/since/', 'Your school days', 'Type the year you started school into the search.', ['your school days', 'school days', 'when i was at school', 'when i were a lad'], /writing|about|timeline/],
    ['ride', '/ride/', 'The ride', 'Up, up, down, down. You may know the rest.', ['ride', 'the ride', 'sledge', 'toboggan', 'whee', 'wheee'], /attendance/],
    ['draw', '/draw-england/', 'Draw England', 'Ask the search for a pencil.', ['pencil', 'crayon', 'draw england', 'draw a map', 'map of england'], /likeness|places|attendance/],
    ['word', '/word/', 'The inspector’s word', 'On the page about inspectors’ language, press a word twice.', ['inspector', 'the inspectors word', 'typically', 'consistently', 'missing word'], /verbatim|explorer/],
    ['postcard', '/postcard/', 'A postcard', 'Print any page, then look back at the screen.', ['postcard', 'a postcard', 'wish you were here', 'greetings', 'greetings from'], /attendance|places/],
    ['snap', '/snap/', 'Snap', 'See the same school twice in a row.', ['snap', 'cards', 'a game of snap'], /explorer|attendance/],
    ['higher', '/higher-or-lower/', 'Higher or lower', 'Ask the search which way the next one goes.', ['higher', 'lower', 'higher or lower', 'play your cards right'], /attendance|one|places/],
    ['bingo', '/bingo/', 'Bingo', 'Two fat ladies. The search will know.', ['bingo', 'house', 'legs eleven', 'two fat ladies', 'eyes down', 'full house'], /about|writing|explorer/],
    ['jigsaw', '/jigsaw/', 'The jigsaw', 'Tell the search you are in pieces.', ['jigsaw', 'puzzle', 'jigsaw puzzle', 'in pieces', 'pieces'], /places|attendance|likeness/],
    ['fake', '/find-the-fake/', 'Find the fake', 'On the front page, keep asking for another finding.', ['fake', 'find the fake', 'fake news', 'fib', 'true or false'], /writing|plot|ask/],
    ['dots', '/dot-to-dot/', 'Dot to dot', 'Something for a rainy day: join them up.', ['dot to dot', 'join the dots', 'dots', 'connect the dots', 'rainy day'], /attendance|timeline|plot/],
    ['spelling', '/spelling-test/', 'The spelling test', 'Spell a word wrong in the search. You know the ones.', ['spelling test', 'spell', 'spelling bee'], /curriculum/],
    ['tide', '/tide/', 'The tide', 'Tell the search you do like to be beside it.', ['tide', 'the tide', 'beach', 'seaside', 'the seaside', 'beside the seaside', 'high tide', 'low tide', 'sandcastle'], /attendance/],
    ['globe', '/snow-globe/', 'The snow globe', 'Shake the pointer, hard. Or ask for snow.', ['snow', 'snow globe', 'snowglobe', 'shake', 'snowman', 'let it snow'], /places|likeness|one/],
    ['register', '/the-register/', 'The register', 'Answer your name.', ['register', 'the register', 'present', 'here miss', 'yes miss', 'yes sir', 'here sir'], /attendance/],
    ['orchestra', '/orchestra/', 'The orchestra', 'Nine players are waiting for a conductor.', ['orchestra', 'the orchestra', 'encore', 'conductor', 'symphony'], /attendance|hear/],
    ['lava', '/lava-lamp/', 'The lava lamp', 'The search remembers the seventies.', ['lava lamp', 'lava', 'groovy', 'far out', 'the seventies', 'disco'], /places|curriculum/],
    ['middle', '/middle/', 'The middle of England', 'Look for the centre of things.', ['middle', 'the middle', 'centre', 'the centre', 'middle of england', 'centre of england', 'middle of nowhere'], /places|likeness/],
    ['train', '/train-window/', 'The train window', 'Mind the gap.', ['train', 'the train', 'all aboard', 'choo choo', 'mind the gap', 'tickets please', 'railway'], /places|likeness/],
    ['birthdays', '/school-birthdays/', 'School birthdays', 'Tell the search a date that matters to you.', ['birthdays', 'school birthdays', 'many happy returns', 'born on this day'], /explorer|one/],
    ['letter', '/letter/', 'A letter to July', 'Write to a month.', ['dear july', 'letter', 'a letter', 'a letter to july', 'prediction', 'crystal ball', 'time capsule'], /attendance|about/],
    ['first', '/first-day/', 'The first day', 'Every site had one. Try the year this one opened.', ['the first day', 'first day', 'launch', 'beginning', 'in the beginning', 'once upon a time', '2026'], /about|writing|updates/],
    ['fridge', '/fridge/', 'Fridge poetry', 'Copy a line of what inspectors wrote.', ['poem', 'fridge', 'fridge poetry', 'magnets', 'roses are red'], /verbatim|writing/],
    ['crest', '/crest/', 'The school crest', 'Every school needs a shield.', ['crest', 'the school crest', 'shield', 'coat of arms', 'motto', 'badge', 'heraldry'], /explorer|one|imagine/],
    ['plane', '/paper-plane/', 'The paper aeroplane', 'Print something, and then print something else.', ['paper aeroplane', 'paper plane', 'paper airplane', 'aeroplane', 'origami'], /attendance/]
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
  if (here) { var o = read(); if (!Object.prototype.hasOwnProperty.call(o, here.id)) { o[here.id] = new Date().toISOString().slice(0, 10); write(o); if (read()[here.id]) setTimeout(function () { chip('Found: ' + here.name + '.', '/pocket/', found().length === 1 ? 'Kept in your pocket' : found().length + ' in your pocket'); var c = chipEl; setTimeout(function () { if (chipEl === c && c && !c.contains(document.activeElement)) { c.remove(); chipEl = null; } }, 8000); }, 1200); } }

  // ---- the pocket: a link in the footer, once there is something in it
  function pocket() {
    var f = document.querySelector('.site-foot .wrap > span:last-child, .site-foot span:last-child'), n = found().length; if (!f || !n || path === '/pocket/' || f.querySelector('.md-pocket')) return;
    var w = el('span', 'md-pocket', ' · '), a = el('a', '', 'Your pocket: ' + n + ' found'); a.href = '/pocket/'; w.append(a); f.append(w);
  }
  pocket();

  // ---- the glint: at most one a visit, never on the first two pages, and not where someone is playing or has just found something
  var uk = function () {          // the date, weekday and hour in the UK; off the live site ?at=2026-12-18T16 tries another
    var a = !live && /^(\d{4})-(\d\d)-(\d\d)T(\d\d)$/.exec(qs.get('at') || ''), p = {}; if (a) return { m: +a[2], d: +a[3], h: +a[4], fri: new Date(a[1] + '-' + a[2] + '-' + a[3] + 'T12:00Z').getUTCDay() === 5 };
    try { new Intl.DateTimeFormat('en-GB', { hour: 'numeric', day: 'numeric', month: 'numeric', weekday: 'short', hourCycle: 'h23', timeZone: 'Europe/London' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; }); } catch (e) { return { m: 6, d: 1, h: 12, fri: false }; }
    return { m: +p.month, d: +p.day, h: !live && qs.has('hour') ? +qs.get('hour') : +p.hour, fri: p.weekday === 'Fri' };
  }, T = uk();
  // what the clock or the calendar brings: after midnight, a winter dawn, a Friday after three, and the front page at the end of a term
  var hour = T.h < 5 ? 'night' : T.h < 9 && (T.m > 10 || T.m < 3) ? 'light' : path === '/' && (T.m === 12 && T.d > 14 && T.d < 24 || T.m === 7 && T.d > 14 && T.d < 25) ? 'last' : T.fri && T.h > 14 ? 'friday' : '';
  var seen = (+ses('md-pages') || 0) + 1; ses('md-pages', String(seen));
  var STAR = 'M12 0L14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z', GEM = 'M12 1L22 12 12 23 2 12Z', SUN = 'M1 19a11 11 0 0 1 22 0Z';
  function glint() {
    if (here || path === '/pocket/' || /^\/(guess|working|find)\//.test(path) || ses('md-glint')) return; var un = left(), sky = hour && by(hour), dark = !!sky && un.indexOf(sky) >= 0, test = !live && qs.has('glint'); if (!un.length) return;
    if (!test && !dark && (seen < 3 || Math.random() > .35)) return;
    var any = un.filter(function (a) { return !/^(night|light|friday|last)$/.test(a.id); }), fit = any.filter(function (a) { return a.suits.test(path); }); if (fit.length) any = fit; var pick = dark ? sky : any[Math.floor(Math.random() * any.length)]; if (!pick) return;
    setTimeout(function () { if (document.hidden || chipEl || document.querySelector('.tray:not([hidden])') || document.documentElement.classList.contains('sf-open')) return; ses('md-glint', '1');
      var a = el('a', 'md-glint'); a.href = pick.href; a.title = 'Something to find'; a.setAttribute('aria-label', 'Something to find'); a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (dark && hour === 'night' ? STAR : dark && hour === 'light' ? SUN : GEM) + '"/></svg>'; document.body.append(a); }, test ? 200 : dark ? 4000 : 9000 + Math.random() * 12000);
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

  var once = {}, offer = function (id, text, label, add) { if (once[id] || here || path === '/pocket/') return; once[id] = 1; chip(text, by(id).href + (add || ''), label); };
  document.addEventListener('md-way', function (e) { if (e.detail === 'edge') offer('edge', 'You have reached the sea.', 'Look over the edge'); });          // likeness: dragged off the map
  var school = function () { var m = /\/school\/(\d{6})\//.exec(path) || /[?&#](?:u|p)=(\d{6})\b/.exec(location.search + location.hash); return m && m[1]; }, held = null;          // a school's name, held down
  var drop = function () { clearTimeout(held); held = null; };
  document.addEventListener('pointerdown', function (e) { var h = e.target.closest && e.target.closest('h1, .oe-school'); if (!h || !school()) return; var x = e.clientX, y = e.clientY, off = function (q) { if (Math.hypot(q.clientX - x, q.clientY - y) > 12) drop(); }; drop(); document.addEventListener('pointermove', off, { passive: true }); held = setTimeout(function () { document.removeEventListener('pointermove', off); offer('twin', 'It may have a twin.', 'Go and see', '#u=' + school()); }, 900); }, { passive: true });
  ['pointerup', 'pointercancel', 'scroll'].forEach(function (k) { addEventListener(k, drop, { passive: true }); });
  var px = null, py, pa = null, turn = 0, t0 = 0;          // round and round on a chart or a map: two full turns one way
  document.addEventListener('pointermove', function (e) {
    if (once.road || !e.target.closest || !e.target.closest('main svg, main canvas')) { px = pa = null; turn = 0; return; } if (px === null) { px = e.clientX; py = e.clientY; return; } var dx = e.clientX - px, dy = e.clientY - py; if (Math.hypot(dx, dy) < 9) return; var a = Math.atan2(dy, dx), t = Date.now(); px = e.clientX; py = e.clientY;
    if (pa !== null) { var d = a - pa; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (t - t0 > 500 || d * turn < 0 && Math.abs(d) > .6) turn = 0; turn += d; if (Math.abs(turn) > 4 * Math.PI) offer('road', 'Going round in circles?', 'Take the road trip', school() ? '#u=' + school() : ''); } pa = a; t0 = t;
  }, { passive: true });
  var taps = [];          // four quick taps in one place, on something that is not a control
  document.addEventListener('click', function (e) { if (!e.isTrusted || e.target.closest('a,button,input,select,textarea,summary,label,canvas,[role=button],[role=slider]')) { taps = []; return; } var t = Date.now(); taps = taps.filter(function (q) { return t - q[0] < 1400 && Math.hypot(q[1] - e.clientX, q[2] - e.clientY) < 24; }); taps.push([t, e.clientX, e.clientY]); if (taps.length > 3) { taps = []; offer('coin', 'Is that figure luck?', 'Toss a coin'); } }, true);
  document.addEventListener('dblclick', function (e) { if (/^\/explorer\/verbatim\//.test(path) && !e.target.closest('a,button,input,select')) offer('word', 'One word can matter.', 'Guess the inspector’s'); });
  (function () { var u = school(), was = ses('md-last'), nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; ses('md-last', u || ''); if (u && u === was && (!nav || nav.type === 'navigate') && !ses('md-snap') && !read().snap) { ses('md-snap', '1'); setTimeout(function () { if (!chipEl) offer('snap', 'Snap! The same school twice.', 'Play a hand'); }, 1500); } })();
  var asked = 0; document.addEventListener('click', function (e) { var b = path === '/' && e.target.closest && e.target.closest('.fd button.btn'); if (b && ++asked === 5) offer('fake', 'Would you know a false one?', 'Find the fake'); }, true);
  var sx = null, sd = 0, sn = 0, st = 0;          // the pointer shaken from side to side, away from any control
  document.addEventListener('pointermove', function (e) { if (once.globe || e.pointerType !== 'mouse' || e.buttons) return; var t = Date.now(); if (sx === null || t - st > 160) { sx = e.clientX; sn = sd = 0; } st = t; if (Math.abs(e.clientX - sx) < 110) return; var d = e.clientX > sx ? 1 : -1; if (d !== sd) { sn++; sd = d; } sx = e.clientX; if (sn > 7) { sn = 0; offer('globe', 'Careful, it might snow.', 'Shake it properly'); } }, { passive: true });
  document.addEventListener('copy', function () { if (/^\/explorer\/verbatim\//.test(path) && String(getSelection()).length > 12) offer('fridge', 'Those words would look good on a fridge.', 'Rearrange them'); });
  var CODE = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a', keys = [];
  document.addEventListener('keydown', function (e) { keys.push(e.key.length === 1 ? e.key.toLowerCase() : e.key); keys = keys.slice(-10); if (keys.join(' ') === CODE) offer('ride', 'Hold tight.', 'Take the ride'); });
  addEventListener('afterprint', function () { if (read().postcard && !read().plane) offer('plane', 'That sheet would fly.', 'Fold it into an aeroplane'); else offer('postcard', 'You could send a card instead.', 'Write a postcard'); });

  // ---- the ways in by the search: a word, a year, or a school's name backwards
  var flat = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var PC = '[a-z]{1,2}\\d[a-z\\d]?\\s*\\d[a-z]{2}', PAIR = new RegExp('^\\s*' + PC + '\\s*(?:,|and|&|\\s)\\s*' + PC + '\\s*$', 'i');
  var MTH = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], two = function (n) { return (n < 10 ? '0' : '') + n; };
  var day = function (w) { var m = /^(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]{3,9})(?: \d{4})?$/.exec(w) || (m = /^([a-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)?$/.exec(w)) && [0, m[2], m[1]]; if (!m) return null; var k = -1; MTH.forEach(function (x, i) { if (x === m[2] || x.slice(0, 3) === m[2] || m[2] === 'sept' && i === 8) k = i; }); return k >= 0 && +m[1] > 0 && +m[1] <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][k] ? two(k + 1) + '-' + two(+m[1]) : null; };
  var WRONG = ' accomodate acommodate definately definatly definitly seperate seperately neccessary necesary neccesary recieve beleive goverment enviroment embarass embarras harrass occured occurence begining tommorow tommorrow wierd freind buisness calender cemetary concious existance foriegn gaurd grammer independant knowlege libary lisence maintainance marvelous mispell mischievious noticable ocasion parliment particuler persue posession privelege priviledge pronounciation reccommend recomend relevent restaurent rythm rythym secratary sieze succesful suprise temperture thier truely twelth untill vegtable wensday yatch ';
  function search(q, schools) {
    var w = flat(q), y = /^\d{4}$/.test(w) ? +w : 0; if (y >= 1960 && y <= 2012) return { href: '/since/#y=' + y, text: 'You found something' }; if (PAIR.test(q)) return { href: '/two/', text: 'You found something' };
    var b_ = day(w); if (b_) return { href: '/school-birthdays/#d=' + b_, text: 'You found something' }; if (w && WRONG.indexOf(' ' + w + ' ') >= 0) return { href: '/spelling-test/', text: 'You found something' };
    var a = ALL.filter(function (x) { return x.words.indexOf(w) >= 0; })[0]; if (a) return { href: a.href + (a.id === 'namesakes' && !/^(namesakes?|saint)$/.test(w) ? '#q=' + encodeURIComponent(w) : ''), text: 'You found something' };
    if (w.length < 8 || !schools) return null; var b = flat(q.split('').reverse().join('')), s = schools.filter(function (x) { return flat(x.name).indexOf(b) === 0; });
    s.sort(function (x, y) { return flat(x.name).length - flat(y.name).length; }); return s.length ? { href: '/opposite/#u=' + s[0].u, text: s[0].name + ', the other way round' } : null;
  }
  // ---- the bingo card: kept only once one has been taken; a square is stamped when its page is opened
  var BINGO = [['ofsted', 'A school’s report card', '/explorer/', function () { return /^\/explorer\/(school\/|$)/.test(path); }], ['area', 'Attendance, week by week', '/attendance/areas/', /^\/attendance\/areas\//], ['school', 'A school’s attendance', '/attendance/', /^\/attendance\/(school\/.*)?$/], ['patterns', 'Patterns in absence', '/attendance/patterns/', /^\/attendance\/patterns\//], ['curriculum', 'The draft curriculum', '/curriculum/', /^\/curriculum\/$/], ['threads', 'A thread through the subjects', '/curriculum/threads/', /^\/curriculum\/threads\//],
    ['languages', 'French, German and Spanish words', '/curriculum/languages/', /^\/curriculum\/languages\//], ['words', 'How inspectors write', '/explorer/verbatim/', /^\/explorer\/verbatim\//], ['week', 'A week of report cards', '/explorer/week/', /^\/explorer\/week\//], ['guess', 'Educated Guess', '/guess/', /^\/guess\//], ['working', 'Show Your Working', '/working/', /^\/working\//], ['article', 'An article, to the end', '/writing/', /^\/writing\/./], ['one', 'A place, all in one', '/one/', /^\/one\//], ['plot', 'Plot anything', '/plot/', /^\/plot\//], ['likeness', 'England by likeness', '/likeness/', /^\/likeness\//], ['imagine', 'An imagined school', '/imagine/', /^\/imagine\//]];
  var bread = function () { try { var o = JSON.parse(localStorage.getItem('md-bingo')); return o && Array.isArray(o.c) && Array.isArray(o.d) ? o : null; } catch (e) { return null; } }, bsave = function (o) { try { localStorage.setItem('md-bingo', JSON.stringify(o)); } catch (e) { /* storage off */ } };
  var bdeal = function () { var l = BINGO.map(function (x) { return x[0]; }); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } bsave({ c: l.slice(0, 9), d: [], s: Math.floor(Math.random() * 1000) }); return bread(); };
  (function () { var o = bread(); if (!o) return; BINGO.forEach(function (x) { if (o.c.indexOf(x[0]) < 0 || o.d.indexOf(x[0]) >= 0 || !(typeof x[3] === 'function' ? x[3]() : x[3].test(path))) return; var stamp = function () { var n = bread(); if (!n || n.c.indexOf(x[0]) < 0 || n.d.indexOf(x[0]) >= 0) return; n.d.push(x[0]); bsave(n); if (!chipEl) chip(n.d.length === 9 ? 'House!' : 'Bingo: that is number ' + (n.c.indexOf(x[0]) + 1) + '.', '/bingo/', 'See your card'); };
    if (x[0] !== 'article') { setTimeout(stamp, 1500); return; } var end = function () { if (innerHeight + scrollY > document.documentElement.scrollHeight * .72) { removeEventListener('scroll', end); stamp(); } }; addEventListener('scroll', end, { passive: true }); }); })();
  window.MDtrail = { bingo: { all: BINGO, read: bread, deal: bdeal }, found: found, left: left, search: search, chip: chip, empty: function () { try { localStorage.removeItem(KEY); } catch (e) { /* nothing kept */ } } };
  document.dispatchEvent(new Event('md-trail'));
})();
