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
  // a page copied at build (scripts/build_embeds.py) takes the chart's name from the address, before its own scripts rewrite it
  if (!id && root.hasAttribute('data-embed-name')) { id = (/[?&]card=([A-Za-z][\w-]{0,60})(?:&|$)/.exec(location.search) || [])[1]; if (id) root.setAttribute('data-embed', id); else { location.replace(location.pathname.replace(/^\/embed/, '') + location.search + location.hash); return; } }
  var AT = location.href;

  // the height, for the snippet's listener; sent only to the page that holds the frame
  var last = 0;
  function tell() { var h = Math.ceil(document.body ? document.body.scrollHeight : root.scrollHeight); if (Math.abs(h - last) < 2 || window.parent === window) return; last = h; window.parent.postMessage({mdEmbed: 1, h: h}, '*'); }
  if ('ResizeObserver' in window) new ResizeObserver(tell).observe(root); else setInterval(tell, 1000);
  addEventListener('load', tell);

  if (!id) return;
  // the page as the reader would open it on mrkdltn.com, without the frame's own marks
  // a page may say for itself what the chart is of (MDembedSay); the address on mrkdltn.com is the frame's own, without /embed
  function full() { var u = new URL(root.hasAttribute('data-embed-name') ? AT : location.href); u.pathname = u.pathname.replace(/^\/embed/, ''); u.searchParams.delete('card'); var s = /^\/explorer\/school\/$/.test(u.pathname) && /(?:^#|&)urn=(\d{6})/.exec(HASH); if (s) { u.pathname += s[1] + '/'; u.hash = HASH.replace(/^#/, '').split('&').filter(function (x) { return !/^urn=/.test(x); }).join('&'); } return u.toString(); }
  var done = false, HASH = location.hash;
  function isolate() {
    if (done) return; var at = document.getElementById(id) || document.querySelector('[data-exhibit="' + id + '"]'); if (!at) return; done = true;
    // a chart of the Ofsted Explorer is a figure with its key, bar and source beside it: put them in one box
    if (at.dataset.exhibit) { var bx = document.createElement('div'); at.before(bx); document.querySelectorAll('[data-exhibit-key="' + id + '"]').forEach(function (k) { bx.append(k); }); bx.append(at); while (bx.nextElementSibling && /(^| )md-/.test(bx.nextElementSibling.className)) bx.append(bx.nextElementSibling); at = bx; }
    var card = at.closest('.ax-card') || at, n = card;
    // controls a chart does not follow are left out of its line: the schools and their map take no pupil group and no change view,
    // and penalty notices follow none of the controls (the same rules the tabs of 25 November applied)
    var SKIP = {'gx-strip': ['gx-pg-f', 'gx-view-f'], 'gx-lamap': ['gx-pg-f', 'gx-view-f'], 'gx-table': ['gx-pg-f', 'gx-view-f']}, none = !!card.closest('[data-nav="Enforcement"], [data-nav="Method"]');
    // say what the chart is of: the place, and every choice made above it on the page (a chart without them could be misread)
    var said = [], name = document.getElementById('gx-name') || document.getElementById('sx-name'), ctl = document.querySelector('.ax-controls');
    if (name && name.textContent.trim()) said.push(name.textContent.trim() + (name.getAttribute('data-carry-place') ? ', ' + (name.id === 'sx-name' ? name.getAttribute('data-carry-place') : name.getAttribute('data-carry-place').toLowerCase()) : ''));
    if (ctl && !none) [].forEach.call(ctl.querySelectorAll('.ax-field'), function (f) {
      if (f.hidden || (SKIP[id] || []).indexOf(f.id) > -1) return;
      var l = f.querySelector('label, .ax-lab, span'), b = f.querySelector('[aria-pressed=true]'), s = f.querySelector('select');
      var v = b ? b.textContent : s && s.selectedOptions[0] ? s.selectedOptions[0].text : '';
      if (v.trim()) said.push((l && l.textContent.trim() && l.textContent.trim() !== v.trim() ? l.textContent.trim() + ': ' : '') + v.trim());
    });
    for (var d = card; d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true;          // a chart inside a fold
    while (n && n !== document.body) {          // keep the card and the line of boxes it sits in; put every neighbour away
      n.classList.add('md-keep');
      [].forEach.call(n.parentNode.children, function (s) { if (s !== n && !/^(SCRIPT|STYLE|LINK)$/.test(s.tagName)) s.classList.add('md-gone'); });
      n = n.parentNode;
    }
    card.classList.add('md-card');
    if (window.MDembedSay) said = [window.MDembedSay()];
    if (said.length) { var k = document.createElement('p'); k.className = 'md-emb-k'; k.textContent = said.join(' · '); card.prepend(k); }
    // links leave the frame; a link within the page (a fold) stays
    card.querySelectorAll('a[href]').forEach(function (a) { var h = a.getAttribute('href'); if (h && h.charAt(0) !== '#') { a.target = '_blank'; a.rel = 'noopener'; } });
    // "How this page works" opens the method on mrkdltn.com; the bar writes that link afresh, so it is caught on the way down
    document.addEventListener('click', function (ev) { var a = ev.target.closest && ev.target.closest('.md-src a[href^="#"]'); if (!a) return; ev.preventDefault(); ev.stopPropagation();
      var u = new URL(full()); u.hash = 'sec-method'; window.open(u.toString(), '_blank', 'noopener'); }, true);
    var f = document.createElement('p'); f.className = 'md-emb-foot';
    var a = document.createElement('a'); a.href = full(); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'mrkdltn.com';
    var b = document.createElement('a'); b.href = full(); b.target = '_blank'; b.rel = 'noopener'; b.textContent = 'Open the full page';
    f.append(a, ' · ' + (root.getAttribute('data-embed-name') || 'Attendance Explorer') + ' · ', b); card.append(f);
    root.classList.add('md-isolated');
    dispatchEvent(new Event('scroll'));          // a school's lower charts wait until they are near
    if (root.hasAttribute('data-embed-name')) dispatchEvent(new Event('resize'));
    dispatchEvent(new Event('ax-redraw'));          // charts that measured the full page draw again at the frame's width
    setTimeout(tell, 200);
  }
  addEventListener('ax-drawn', function () { setTimeout(isolate, 300); });          // once the first figures are drawn and the controls are set
  // the Ofsted and Curriculum Explorers say they are ready in their own ways: a bar under the figure, and a class on the page
  var own = /^(Ofsted|Curriculum) /.test(root.getAttribute('data-embed-name') || ''), poll = own && setInterval(function () { var x = document.querySelector('[data-exhibit="' + id + '"]'), b = x && x.parentNode.querySelector(':scope > .md-bar');
    if (root.classList.contains('cc-ready') || (b && !b.hidden && x.childElementCount)) { clearInterval(poll); setTimeout(isolate, x ? 1200 : 150); } }, 100);
  setTimeout(function () { if (poll) clearInterval(poll); isolate(); if (!done) root.classList.add('md-isolated'); }, own ? 15000 : root.hasAttribute('data-embed-name') ? 12000 : 3500);          // the pages show themselves after 3 s at most; a chart that never came shows the page as it is
})();
