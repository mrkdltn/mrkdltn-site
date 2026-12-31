// 2026 in twelve charts: each chart builds once when it comes into view, then stays still. Copy a link to one chart, or the code to embed it.
// Also loaded by each chart's embed page (/embed/year/2026/<slug>/), which has no buttons.
(function () {
  var figs = document.querySelectorAll('.yr-fig');
  if ('IntersectionObserver' in window && figs.length) {
    document.documentElement.classList.add('yr-js');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) {
        if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); }
      });
    }, { threshold: 0.35 });
    figs.forEach(function (f) { io.observe(f); });
    window.addEventListener('beforeprint', function () { figs.forEach(function (f) { f.classList.add('in'); }); });
  }
  document.querySelectorAll('.yr-copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var u = b.getAttribute('data-url'), say = function () { b.textContent = 'Link copied'; b.classList.add('done'); };
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(say, function () { window.prompt('Copy this link', u); });
      else window.prompt('Copy this link', u);
    });
  });
  // Embed: the code for another site (chartbar.js draws the box); on this site's own address, so a preview gives preview code
  document.querySelectorAll('.yr-emb').forEach(function (b) {
    if (!window.MDchart || !window.MDchart.embed) { b.hidden = true; return; }
    window.MDchart.embed(b, { url: function () { return location.origin + b.getAttribute('data-path'); }, title: function () { return b.getAttribute('data-title'); }, after: b.parentNode });
  });
})();
/* pop-ups on every chart's marks (/assets/say.js) */
if (!window.MDsay) { const s = document.createElement('script'); s.src = '/assets/say.js'; document.head.append(s); }
