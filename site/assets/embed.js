/* A chart shown on someone else's page (Embed, 26 December 2026; preview until Mark's Go).
   Two kinds of page load this:
     - /embed/year/2026/<slug>/: a chart of 2026 in twelve charts, written whole at build by scripts/home/year.py;
     - /embed/attendance/...?card=<id>: an Attendance Explorer page served by functions/embed/attendance/[[path]].js,
       which marks <html data-embed="<id>">. Here the page draws as it always does, then everything but the card
       that holds that chart is put away, so the figures, the source and the rounding are the tool's own.
   Either way the frame tells the page around it how tall it is, so the snippet's line of script can fit it.
   Nothing about the visitor or the page around it is read, kept or sent. */
(function () {
  'use strict';
  var root = document.documentElement, id = root.getAttribute('data-embed');

  // the height, for the snippet's listener; sent only to the page that holds the frame
  var last = 0;
  function tell() { var h = Math.ceil(document.body ? document.body.scrollHeight : root.scrollHeight); if (Math.abs(h - last) < 2 || window.parent === window) return; last = h; window.parent.postMessage({mdEmbed: 1, h: h}, '*'); }
  if ('ResizeObserver' in window) new ResizeObserver(tell).observe(root); else setInterval(tell, 1000);
  addEventListener('load', tell);

  if (!id) return;
  // the page as the reader would open it on mrkdltn.com, without the frame's own marks
  function full() { var u = new URL(location.href); u.pathname = u.pathname.replace(/^\/embed/, ''); u.searchParams.delete('card'); return u.toString(); }
  var done = false;
  function isolate() {
    if (done) return; var at = document.getElementById(id); if (!at) return; done = true;
    var card = at.closest('.ax-card') || at, n = card;
    // open the tab that holds it, as a reader would, so the controls shown are the ones that apply to it
    var sec = card.closest('section[data-nav]') || card, tab = [].find.call(document.querySelectorAll('[role=tab]'), function (t) { return (t.getAttribute('aria-controls') || '').split(' ').indexOf(sec.id) > -1; });
    if (tab && window.AXtabs) window.AXtabs.show(tab.id.replace(/^axt-/, ''));          // Enforcement and Method have no controls (tabs.js)
    // say what the chart is of: the place, and every choice made above it on the page (a chart without them could be misread)
    var said = [], name = document.getElementById('gx-name'), ctl = document.querySelector('.ax-controls');
    if (name && name.textContent.trim()) said.push(name.textContent.trim() + (name.getAttribute('data-carry-place') ? ', ' + name.getAttribute('data-carry-place').toLowerCase() : ''));
    if (ctl && !(tab && /^axt-(method|enforcement)$/.test(tab.id))) [].forEach.call(ctl.querySelectorAll('.ax-field'), function (f) {
      if (f.classList.contains('ax-tab-off') || f.hidden) return;          // a control that does not apply to this tab (the bar itself may still be put away while the page starts)
      var l = f.querySelector('label, .ax-lab, span'), b = f.querySelector('[aria-pressed=true]'), s = f.querySelector('select');
      var v = b ? b.textContent : s && s.selectedOptions[0] ? s.selectedOptions[0].text : '';
      if (v.trim()) said.push((l && l.textContent.trim() && l.textContent.trim() !== v.trim() ? l.textContent.trim() + ': ' : '') + v.trim());
    });
    while (n && n !== document.body) {          // keep the card and the line of boxes it sits in; put every neighbour away
      n.classList.add('md-keep');
      [].forEach.call(n.parentNode.children, function (s) { if (s !== n && !/^(SCRIPT|STYLE|LINK)$/.test(s.tagName)) s.classList.add('md-gone'); });
      n = n.parentNode;
    }
    card.classList.add('md-card');
    if (said.length) { var k = document.createElement('p'); k.className = 'md-emb-k'; k.textContent = said.join(' · '); card.prepend(k); }
    // links leave the frame; a link within the page (a fold, a tab) stays
    card.querySelectorAll('a[href]').forEach(function (a) { var h = a.getAttribute('href'); if (h && h.charAt(0) !== '#') { a.target = '_blank'; a.rel = 'noopener'; } });
    // "How this page works" opens the method on mrkdltn.com; the bar writes that link afresh, so it is caught on the way down
    document.addEventListener('click', function (ev) { var a = ev.target.closest && ev.target.closest('.md-src a[href^="#"]'); if (!a) return; ev.preventDefault(); ev.stopPropagation();
      var u = new URL(full()); u.searchParams.set('tab', 'method'); u.hash = ''; window.open(u.toString(), '_blank', 'noopener'); }, true);
    var f = document.createElement('p'); f.className = 'md-emb-foot';
    var a = document.createElement('a'); a.href = full(); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'mrkdltn.com';
    var b = document.createElement('a'); b.href = full(); b.target = '_blank'; b.rel = 'noopener'; b.textContent = 'Open the full page';
    f.append(a, ' · Attendance Explorer · ', b); card.append(f);
    root.classList.add('md-isolated');
    dispatchEvent(new Event('ax-redraw'));          // a chart drawn while its tab was closed had no width
    setTimeout(tell, 200);
  }
  addEventListener('ax-drawn', function () { setTimeout(isolate, 300); });          // after tabs.js has caught up (it waits 60 ms after each change)
  setTimeout(function () { isolate(); if (!done) root.classList.add('md-isolated'); }, 3500);          // the pages show themselves after 3 s at most; a chart that never came shows the page as it is
})();
