// The Explorer's options row: retires the "New" tag on Verbatim after 31 January 2027, or once this viewer has
// opened Verbatim. Loaded in the head so the tag never flashes; the page reads the same without it.
(function () {
  var off = Date.now() >= Date.UTC(2027, 1, 1);   // from 1 February 2027
  try {
    if (location.pathname.indexOf('/explorer/verbatim/') === 0) localStorage.setItem('oe-verbatim-seen', '1');
    if (localStorage.getItem('oe-verbatim-seen')) off = true;
  } catch (e) { /* storage blocked: the tag simply stays until the date */ }
  if (off) document.documentElement.classList.add('oe-new-off');
})();
// On a phone the row scrolls sideways: bring the current page's item into view, moving the row only.
document.addEventListener('DOMContentLoaded', function () {
  var c = document.querySelector('.oe-opts a[aria-current=page]'), r = c && c.parentNode;
  if (!r || r.scrollWidth <= r.clientWidth) return;
  var end = c.offsetLeft + c.offsetWidth + 20;
  // while Verbatim is new, show it too when it fits beside the current item
  var v = r.querySelector('a[href="/explorer/verbatim/"]');
  if (v && v !== c && !document.documentElement.classList.contains('oe-new-off')) {
    var e2 = Math.max(end, v.offsetLeft + v.offsetWidth + 20);
    if (e2 - Math.min(c.offsetLeft, v.offsetLeft) + 20 <= r.clientWidth) end = e2;
  }
  if (end > r.clientWidth) r.scrollLeft = end - r.clientWidth;
});
