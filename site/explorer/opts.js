// The Explorer's options row. While Verbatim is new it sits second in the static HTML with a "New" tag.
// The tag retires after 31 January 2027, or once this viewer has opened Verbatim. The order changes only on the
// date, so the row stays the same for each viewer until then: from 1 February 2027 Verbatim moves back before
// What's new. Loaded in the head so the tag never flashes; the page reads the same without it.
(function () {
  var retired = Date.now() >= Date.UTC(2027, 1, 1);   // from 1 February 2027
  var off = retired;
  try {
    if (location.pathname.indexOf('/explorer/verbatim/') === 0) localStorage.setItem('oe-verbatim-seen', '1');
    if (localStorage.getItem('oe-verbatim-seen')) off = true;
  } catch (e) { /* storage blocked: the tag simply stays until the date */ }
  if (off) document.documentElement.classList.add('oe-new-off');

  document.addEventListener('DOMContentLoaded', function () {
    var row = document.querySelector('.oe-opts-in');
    if (!row) return;
    if (retired) {
      var v = row.querySelector('a[href="/explorer/verbatim/"]'), u = row.querySelector('a[href="/explorer/updates/"]');
      if (v && u) row.insertBefore(v, u);
    }
    // on a phone the row scrolls sideways: bring the current page's item into view, moving the row only, but
    // while Verbatim is second never so far that it leaves the screen (Mark, 29 November 2026)
    var c = row.querySelector('a[aria-current=page]');
    if (!c || row.scrollWidth <= row.clientWidth) return;
    var end = c.offsetLeft + c.offsetWidth + 16, x = end - row.clientWidth;
    var vb = !retired && row.querySelector('a[href="/explorer/verbatim/"]');
    if (vb && vb !== c) x = Math.min(x, vb.offsetLeft - 16);
    if (x > 0) row.scrollLeft = x;
  });
})();
