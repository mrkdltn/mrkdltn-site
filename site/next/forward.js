/* /next/ was the working preview of the new look (29 December 2026). Its addresses go to the same view on the real pages. */
(function () {
  'use strict';
  var h = location.hash.slice(1).split('/').map(decodeURIComponent), p = h[0], to = '/';
  if (p === 'school') { var u = /^\d{5,6}$/.test(h[1] || '') ? h[1] : ''; to = u ? '/explorer/school/' + u + '/' + (/^(sim|eng|la|last)$/.test(h[2] || '') ? '?with=' + h[2] : '') + (/^[a-z0-9]+$/.test(h[3] || '') ? '#c-' + h[3] : '') : '/explorer/'; }
  else if (p === 'attendance' || p === 'areas') to = '/attendance/areas/' + (/^E\d{8}$/.test(h[1] || '') ? '#area=' + h[1] + '&phase=' + (/^[TPSX]$/.test(h[2] || '') ? h[2] : 'S') : '');
  else if (p === 'patterns') to = '/attendance/patterns/';
  else if (p === 'curriculum') to = '/curriculum/' + (/^[a-z-]+$/.test(h[1] || '') ? '?s=' + h[1] + (/^KS\d$/.test(h[2] || '') ? '&ks=' + h[2] : '') : '');
  else if (p === 'slides') to = '/slides/';
  location.replace(to);
})();
