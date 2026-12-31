/* One school, one page (29 December 2026): everything the Attendance Explorer shows for a school, in the Attendance chapter
   of that school's page. The sections are the Attendance Explorer's own: its page (/attendance/school/) is read when a fold
   is first opened, each section goes into its fold, and its own script (/attendance/school.js) draws them, so a figure or a
   sentence can never differ between the two. Nothing is fetched until a reader asks for a fold.
   A new section on the attendance page needs a line in FOLDS (scripts/test_frame.cjs fails without one). */
(() => {
'use strict';
const location = (window.ONE_AT || window).location, history = (window.ONE_AT || window).history;   // inside /one/ a tool has an address of its own (site/one/host.js)
const chap = document.getElementById('ch-att'); if (!chap) return;
const FOLDS = [
  ['Summary', 'The summary', 'Its figures this year and last, beside England, its local authority and similar schools'],
  ['Three ways', 'Three comparisons', 'England, its local authority and its similar schools, and what chance alone could give'],
  ['Kinds of absence', 'Kinds of absence', 'Illness, other authorised absence, holidays and other unauthorised absence'],
  ['Among similar', 'Its similar schools, by absence', 'A dot for each, with the middle half and the middle school'],
  ['What if', 'What would it take?', 'Move a slider to see what a lower rate would mean in sessions'],
  ['Similar table', 'The similar schools, one by one', 'A table you can sort'],
  ['Similar map', 'Where its similar schools are', 'On a map of Great Britain'],
  ['Results', 'Attendance beside results', 'The school and its similar schools, placed by absence and by results'],
  ['Moved', 'Similar schools that moved', 'The five whose absence changed most since 2018/19'],
  ['Rank', 'Its place over time', 'Where it stood among its similar schools in each full year'],
  ['Year by year', 'Year by year', 'Full school years from 2013/14'],
  ['Since 2018/19', 'Since before the pandemic', 'Its change beside every other school of its phase'],
  ['Position', 'Among all schools', 'Its place among every school of its phase in England'],
  ['Nearby', 'Schools near here', 'The nearest schools of the same phase'],
  ['Side by side', 'Compare its attendance', 'Set it beside up to four other schools'],
  ['Method', 'How attendance is counted', 'Sources, dates, small numbers and what is not shown']];
const slug = n => 'sec-' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), LAST = {};
const box = document.createElement('div'); box.id = 'sx-body'; box.className = 'ax att-in';
box.innerHTML = '<p class="att-h">More on this school’s attendance</p>' + FOLDS.map(f => `<details class="lk-fold" data-att="${f[0]}"><summary><b>${f[1]}</b><small>${f[2]}</small></summary><p class="att-wait" role="status">Loading.</p></details>`).join('');
chap.append(box); const folds = [...box.querySelectorAll('details')], foldOf = n => folds.find(d => d.dataset.att === n);
const now = () => { const m = location.pathname.match(/school\/(\d+)/); return m ? +m[1] : window.dash && +dash.params().urn; };
const css = h => new Promise(y => { if (document.querySelector(`link[href^="${h}"]`)) return y(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.onload = l.onerror = () => y(); const at = document.querySelector('link[href*="look/look"]'); at.before(l); });
const js = s => new Promise((y, n) => { const e = document.createElement('script'); e.src = s; e.onload = y; e.onerror = () => n(new Error(s)); document.body.append(e); });
let boot = null, shown = 0;
const start = () => boot || (boot = (async () => {
  const [html] = await Promise.all([fetch('/attendance/school/').then(r => { if (!r.ok) throw new Error('attendance'); return r.text(); }), css('/attendance/attendance.css'), css('/attendance/tools.css')]);
  const doc = new DOMParser().parseFromString(html, 'text/html'), secs = [...doc.querySelectorAll('main.ax section[data-nav]')];
  secs.forEach(s => { const d = foldOf(s.dataset.nav); if (!d) { console.error('No fold for ' + s.dataset.nav); return; } if (!s.id) s.id = slug(s.dataset.nav); LAST[s.id] = d; d.querySelector('.att-wait').replaceWith(document.importNode(s, true)); });
  const stub = document.createElement('div'); stub.hidden = true;          // the parts of the attendance page's own head its script writes to
  stub.innerHTML = '<p id="sx-name"></p><p id="sx-meta"></p><p id="sx-hint"></p><button id="sx-another" type="button"></button><input id="sx-q"><ul id="sx-list"></ul>'; const tip = document.createElement('div'); tip.className = 'ax-tip'; tip.id = 'ax-tip'; tip.setAttribute('role', 'status'); tip.hidden = true; document.body.append(stub, tip);
  shown = now(); window.AXembed = () => String(shown);
  for (const s of ['colour.js', 'tools.js', 'search.js', 'school.js', 'chrome.js']) await js('/attendance/' + s);
  await window.AXcore;
})().catch(e => { boot = null; console.error(e); folds.forEach(d => { const w = d.querySelector('.att-wait'); if (w) w.textContent = 'The attendance figures did not load. Close this and open it again to retry.'; }); throw e; }));
const draw = () => { dispatchEvent(new Event('ax-redraw')); dispatchEvent(new Event('scroll')); };
const open = async d => { try { await start(); } catch { return; } const u = now(); if (u !== shown && window.AXschool) { shown = u; AXschool.open(u); } setTimeout(draw, 30); setTimeout(draw, 700); };
folds.forEach(d => d.addEventListener('toggle', () => { if (d.open) open(d); }));
/* the page moved to another school: the open folds follow, and a school with no absence figures shows none of them */
window.AttFolds = { set(u, has) { box.classList.toggle('lk-none', !has); if (has && boot && +u !== shown) { shown = +u; boot.then(() => { AXschool.open(+u); setTimeout(draw, 500); }).catch(() => {}); } }, go };
/* old links: /attendance/school/<urn>/#sx-what-c or #sec-year-by-year now arrive here (functions/attendance/school/[urn].js) */
const OLD = { 'sx-read-c': 'Three ways', 'sx-kind-c': 'Kinds of absence', 'sx-among-c': 'Among similar', 'sx-what-c': 'What if', 'sx-simt-c': 'Similar table', 'sx-map-c': 'Similar map', 'sx-res-c': 'Results', 'sx-moved-c': 'Moved', 'sx-rank-c': 'Rank', 'sx-near-c': 'Nearby', 'sx-cmp-c': 'Side by side' };
FOLDS.forEach(f => { OLD[slug(f[0])] = f[0]; });
function go(id) { const d = foldOf(OLD[id] || id); if (!d) return false; d.open = true; const to = () => d.scrollIntoView({ block: 'start' }); to(); start().then(() => { to(); setTimeout(to, 900); }).catch(() => {}); return true; }
const q = new URLSearchParams(location.search), h = location.hash.slice(1), want = q.get('view') === 'attendance' || q.has('vs') || /^vs=/.test(h) || OLD[h];
if (want) { const vs = (h.match(/^vs=([\d,]+)/) || [])[1]; if (q.get('view')) q.delete('view'); if (vs) q.set('vs', vs); const s = String(q).replace(/%2C/g, ','); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + (vs || OLD[h] ? '' : location.hash));
  let n = 0; const t = setInterval(() => { if (!document.documentElement.classList.contains('lk-in') && ++n < 60) return; clearInterval(t); if (OLD[h]) go(h); else if (q.has('vs')) go('sx-cmp-c'); else chap.scrollIntoView({ block: 'start' }); }, 150); }
})();
