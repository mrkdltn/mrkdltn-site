/* Educated Guess, played as a team: a link, a nickname and the day's table (functions/api/team.js keeps it). No accounts.
   draw.js says which day is being played (the event "eg") and keeps the day's scores in home-draw; this file sends them to the teams
   this browser has joined, kept in home-teams as [{ c: code, t: team, n: nickname, i: id, k: key, v: the last table seen }].
   On /guess/ it draws the teams and the form to start one, and a joining panel when the address ends #<code> (invitations go to
   /guess/team/, which has its own share card; the first links, /draw/#team=<code>, still work). The code stays
   after the # so that it is never part of an address sent to a server. On the home page it adds one line to the day's result.
   Every name is put on the page as text. */
(function () {
  'use strict';
  var KEEP = 'home-teams', box = document.getElementById('tm'), day = null, live = false, views = {}, MOST = 5, note = '';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function button(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function read() { try { var m = JSON.parse(localStorage.getItem(KEEP)); return Array.isArray(m) ? m.filter(function (t) { return t && t.c && t.i && t.k; }) : []; } catch (e) { return []; } }
  function keep(m) { try { localStorage.setItem(KEEP, JSON.stringify(m)); return true; } catch (e) { return false; } }
  function ask(o) { return fetch('/api/team', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; }); }, function () { return { status: 0 }; }); }
  function before(d) { return new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10); }
  function scores() {          // the player's own, for the day being played and the one before: only days finished on the day
    var m; try { m = JSON.parse(localStorage.getItem('home-draw')).d || {}; } catch (e) { m = {}; }
    return [day, before(day)].map(function (d) { var x = m[d]; return x && x.on && Array.isArray(x.a) && x.a.length === 3 && x.a.every(Boolean) ? { d: d, s: Math.round(x.a.reduce(function (t, y) { return t + y.s; }, 0) / 3) } : null; }).filter(Boolean);
  }
  function nth(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function place(ps, p) { return 1 + ps.filter(function (q) { return q.s != null && q.s > p.s; }).length; }
  var WHY = { team: 'Please use 1 to 30 letters and figures for the team’s name.', nick: 'Please use 1 to 20 letters and figures for the nickname.', taken: 'Someone in the team already has that nickname.', full: 'This team is full: 50 people is the most.', busy: 'A lot of teams have been started today. Please try again tomorrow.', gone: 'This team no longer exists.' };
  function why(j) { return WHY[j.why] || 'That did not work just now. Please try again.'; }

  function refresh(t) {          // send what is new, and bring back the table
    return ask({ do: 'view', code: t.c, id: t.i, key: t.k, d: day, scores: scores() }).then(function (j) {
      var m = read();
      if (j.status === 410 || j.status === 404) { keep(m.filter(function (x) { return x.i !== t.i; })); note = 'You are no longer in ' + t.t + '.'; return draw(); }
      if (!j.ok) { views[t.i] = { bad: true, d: day }; return draw(); }
      views[t.i] = { d: day, first: j.first, players: j.players };
      m.forEach(function (x) { if (x.i === t.i) { x.t = j.team; x.v = { d: day, first: j.first, players: j.players }; } }); keep(m); draw();
    });
  }
  function all() { if (day) read().forEach(refresh); }

  function invite(b, t) {
    var url = location.origin + '/guess/team/#' + t.c, text = 'Join my team, ' + t.t + ', on Educated Guess: three patterns in England’s schools, every day.', was = b.textContent;
    var copy = function () { var ok = function () { b.textContent = 'Link copied'; setTimeout(function () { b.textContent = was; }, 2500); }, no = function () { prompt('Copy this link', url); }; if (navigator.clipboard) navigator.clipboard.writeText(text + '\n' + url).then(ok, no); else no(); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: text, url: url }).catch(function (e) { if (e.name !== 'AbortError') copy(); }); else copy();
  }
  function twice(label, sure, f) { var b = button('tm-x', label, function () { if (b.dataset.sure) { b.disabled = true; f(); } else { b.dataset.sure = 1; b.textContent = sure; setTimeout(function () { if (!b.disabled) { delete b.dataset.sure; b.textContent = label; } }, 5000); } }); return b; }
  function field(label, max, hint) { var l = el('label', 'tm-f', label), i = el('input'); i.type = 'text'; i.maxLength = max; i.required = true; i.autocomplete = 'off'; if (hint) { var h = el('span', '', hint); l.append(h); } l.append(i); l.input = i; return l; }
  function form(fields, go, send) {
    var f = el('form', 'tm-n'), m = el('p', 'tm-m'), b = el('button', 'btn', go); b.type = 'submit'; m.setAttribute('role', 'status'); f.append.apply(f, fields); f.append(b, m);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); b.disabled = true; m.textContent = '';
      send(fields.map(function (x) { return x.input.value; })).then(function (j) { b.disabled = false; if (!j.ok) { m.textContent = why(j); return; }
        if (!j.id || !keep(read().concat({ c: j.code, t: j.team, n: j.nick, i: j.id, k: j.key }))) { m.textContent = 'This browser is not keeping anything, so it cannot remember the team. A private window does this.'; return; }
        if (f.done) f.done(); note = ''; draw(); all(); });
    });
    return f;
  }
  var NICK = 'Everyone in the team sees it, with your scores. It need not be your name.';

  // the teams on /guess/
  function table(t, v) {
    var w = el('table', 'tm-t'), c = el('caption', 'vh', t.t + ', ' + (live ? 'today' : 'this day')), h = el('tr'), th = el('thead'), tb = el('tbody');
    ['Place', 'Player', live ? 'Today' : 'This day', 'This week'].forEach(function (x, i) { var e = el('th', i > 1 ? 'r' : '', x); e.scope = 'col'; h.append(e); }); th.append(h);
    v.players.forEach(function (p) {
      var r = el('tr', p.me ? 'me' : ''), n = el('th', '', p.nick); n.scope = 'row'; if (p.me) n.append(el('span', '', ' (you)'));
      if (p.id) n.append(twice('Remove', 'Remove ' + p.nick + '?', function () { ask({ do: 'leave', code: t.c, id: t.i, key: t.k, who: p.id }).then(function () { refresh(t); }); }));
      r.append(el('td', '', p.s == null ? '–' : place(v.players, p)), n, el('td', 'r' + (p.s == null ? ' no' : ''), p.s == null ? 'Not yet' : p.s), el('td', 'r', p.w)); tb.append(r);
    });
    w.append(c, th, tb); return w;
  }
  function draw() {
    line(); if (!box) return;
    var ts = read(), list = box.querySelector('.tm-l'), open = list.contains(document.activeElement) && document.activeElement.dataset.sure; if (open) return;
    list.replaceChildren(); if (note) { var n = el('p', 'tm-m', note); n.setAttribute('role', 'status'); list.append(n); }
    ts.forEach(function (t) {
      var v = views[t.i] && !views[t.i].bad ? views[t.i] : t.v && t.v.d === day ? t.v : null, s = el('section', 'tm-c'), a = el('p', 'tm-a'), inv = button('btn', 'Invite people', function () { invite(inv, t); });
      s.append(el('h3', '', t.t)); if (v) { s.append(table(t, v)); if (v.players.length === 1) s.append(el('p', 'tm-h', 'It is just you so far. Send the link to the people you want to play against.')); }
      else s.append(el('p', 'tm-h', views[t.i] ? 'The table is not available just now.' : 'Getting the table.'));
      a.append(inv, twice('Leave this team', 'Leave, and delete your scores?', function () { ask({ do: 'leave', code: t.c, id: t.i, key: t.k }).then(function (j) { if (j.ok || j.status === 410 || j.status === 404) { keep(read().filter(function (x) { return x.i !== t.i; })); note = 'You have left ' + t.t + ', and your nickname and scores there have been deleted.'; } draw(); }); }));
      s.append(a); list.append(s);
    });
    box.querySelector('.tm-s summary').textContent = ts.length ? 'Start another team' : 'Start a team'; box.querySelector('.tm-s').hidden = ts.length >= MOST;
  }
  function begin() {
    var d = box.querySelector('.tm-s'), t = field('Team name', 30, 'Such as a department, a year team or a group of friends.'), n = field('Your nickname', 20, NICK);
    var f = form([t, n], 'Start the team', function (v) { return ask({ do: 'make', team: v[0], nick: v[1] }); }); f.done = function () { d.open = false; t.input.value = n.input.value = ''; }; d.append(f);
  }
  function joining() {          // the address ends with a team's code: someone has been asked to play
    var c = (location.hash.match(/^#(?:team=)?([a-z2-9]{12})$/) || [])[1], old = document.querySelector('.tm-j'); if (old) old.remove(); if (!c || !box) return;
    if (read().some(function (t) { return t.c === c; })) { clear(); box.scrollIntoView(); return; }
    var p = el('section', 'tm-j'), h = el('h2', 'tm-jh', 'You have been asked to join a team'), w = el('p', 'tm-h', 'Play the same three questions each day and see who comes closest. There is nothing to sign up for.'); p.append(h, w);
    document.querySelector('#draw .wrap').prepend(p);
    if (read().length >= MOST) { w.textContent = 'You are in five teams, which is the most. Leave one to join another.'; return; }
    var f = form([field('Your nickname', 20, NICK)], 'Join the team', function (v) { return ask({ do: 'join', code: c, nick: v[0] }); }); f.done = function () { p.replaceChildren(el('p', 'tm-h', 'You are in. Finish today’s three and your score goes into the table below.')); clear(); }; p.append(f);
    ask({ do: 'look', code: c }).then(function (j) { if (j.ok) h.textContent = 'You have been asked to join ' + j.team; else if (j.status === 404) { h.textContent = 'This team no longer exists'; w.textContent = 'You can still play today’s three, or start a team of your own below.'; f.remove(); } });
  }
  function clear() { history.replaceState(null, '', (box ? '/guess/' : location.pathname) + location.search); }

  // one line in the day's result, on both pages
  function line() {
    var r = document.querySelector('.dr-e.on > div:not([class])'); if (!r || !day) return; var p = r.querySelector('.dr-tm') || el('p', 'dr-st dr-tm'), ts = read(); p.replaceChildren();
    ts.forEach(function (t, i) {
      var v = views[t.i] || t.v, me = v && v.d === day && v.players && v.players.find(function (x) { return x.me; }), n = me && v.players.filter(function (x) { return x.s != null; }).length; if (i) p.append(el('br')); var a = el('a', '', t.t); a.href = '/guess/#teams'; p.append(a, me && me.s != null ? (n > 1 ? ': ' + nth(place(v.players, me)) + ' of ' + n + (live ? ' so far.' : '.') : ': you are the first to finish.') : '');
    });
    if (!ts.length) { var b = el('a', '', 'Play against your colleagues'); b.href = '/guess/#teams'; p.append(b); }
    if (!p.isConnected) r.querySelector('.dr-a').before(p);
  }
  var asked = '';
  function hear() {          // the day is known, or has just been finished
    var e = window.EGday; if (!e || !e.d) return; day = e.d; live = e.live; draw(); var k = day + JSON.stringify(scores()); if (k !== asked) { asked = k; all(); }
    if (box && location.hash === '#teams') { box.scrollIntoView(); clear(); }
  }
  if (box) { begin(); draw(); joining(); window.addEventListener('hashchange', function () { if (location.hash === '#teams') { box.scrollIntoView(); clear(); } else joining(); }); }
  document.addEventListener('eg', hear); hear();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) all(); });          // the others' scores, when the page is looked at again
})();
