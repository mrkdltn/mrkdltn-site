/* Attendance Explorer: one scrolling page, as the Ofsted Explorer is (Mark, 26 December 2026: "stop using tabs, work like
   other explorers do"). The tabs of 25 November are gone; every section is on the page in reading order and the section
   menu (chrome.js) travels with the reader. This file keeps AXready and sends old links on: an address with tab=<part>
   or #tab-<part>, made while the tabs existed, scrolls to the first section of that part. */
/* A page shows its moving parts once its first figures are drawn (attendance.css, 11 December 2026): each page calls AXready(). */
window.AXready = () => { if (window.AXready.done) return; window.AXready.done = true; setTimeout(() => dispatchEvent(new Event('ax-drawn')), 0); setTimeout(() => document.documentElement.classList.add('ax-ready'), 120); };
(function () {
  const location = (window.ONE_AT || window).location, history = (window.ONE_AT || window).history;   // inside /one/ a tool has an address of its own (site/one/host.js)
  const q = new URLSearchParams(location.search), h = location.hash.replace(/^#tab-/, ''), part = q.get('tab') || (location.hash.startsWith('#tab-') ? h : '');
  if (!part) return;
  const FIRST = {overview: 'Summary', similar: 'Among similar', compare: 'Position', time: 'Year by year', method: 'Method', pupils: 'Pupil groups', schools: 'School by school',
    enforcement: 'Enforcement', regions: 'Regions', weeks: 'Week by week', reasons: 'Reasons', areas: 'Map'};
  const u = new URL(location.href); u.searchParams.delete('tab'); history.replaceState(history.state, '', u.pathname + u.search + (location.hash.startsWith('#tab-') ? '' : u.hash));
  const name = FIRST[part]; if (!name || part === 'overview') return;
  const go = () => { const s = document.querySelector(`main.ax section[data-nav="${name}"]`); if (s && !s.closest('[hidden]')) s.scrollIntoView({block: 'start'}); };
  addEventListener('ax-drawn', () => setTimeout(go, 900), {once: true});
})();
