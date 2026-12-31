/* Ask the evidence (/ask/). The answers are /assets/home/ask.json (scripts/home/ask.py), found by ask-match.js and drawn by look.js.
   The question and the answer on show are kept after the # in the address (#q=...&a=<key>), which is never sent to a server. */
(() => {
'use strict';
const { $, esc, J, answers, ansOf, ansOn, ansUse, ansLink, busy, copy } = Look.kit;
const input = $('#ask-q'), say = $('#ask-say'), note = $('#ask-note'), out = $('#ask-out'), more = $('#ask-more'), list = $('#ask-l');
const NOTE = {
  why: 'These figures show what is happening and to whom. They do not show why.',
  rank: 'This site does not rank schools. <a href="/find/">Open a school</a> to see it beside similar ones.',
  area: 'Findings name a local authority only for low absence, a fall or a narrow gap. <a href="/attendance/areas/">Every authority’s own figures</a> are in the Attendance Explorer.',
  future: 'Only published figures are here. Nothing is forecast.'
};
const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];
let M, turn = 0;
/* A local authority or county named in the question has a page of its own */
async function place(q) {
  try { const d = (await J('/attendance/data/groups.json')).data, t = AskMatch.clean(q); let best = -1; d.id.forEach((id, i) => { if ('ay'.includes(d.k[i]) && t.includes(AskMatch.clean(d.name[i])) && (best < 0 || d.name[i].length > d.name[best].length || d.name[i] === d.name[best] && d.k[i] === 'a')) best = i; }); return best < 0 ? null : { n: d.name[best], u: `/attendance/group/?k=${d.k[best]}&id=${encodeURIComponent(d.id[best])}` }; } catch { return null; }
}
const at = () => { const p = {}; location.hash.slice(1).split('&').forEach(s => { const i = s.indexOf('='); if (i > 0) { try { p[s.slice(0, i)] = decodeURIComponent(s.slice(i + 1).replace(/\+/g, ' ')); } catch { /* a cut link */ } } }); return p; };
const to = (q, a) => '#' + [q && 'q=' + encodeURIComponent(q), a && 'a=' + encodeURIComponent(a)].filter(Boolean).join('&');
function show(a) {
  out.innerHTML = ansOf(a) + `<div class="ask-a"><a class="btn" href="${esc(a.u)}">${esc(a.c)}</a><button type="button" class="btn" id="ask-c">Copy link</button></div>`;
  ansOn(a, out); $('[data-ans]').onclick = e => busy(e.target, 'Opening', () => ansUse(a)); $('#ask-c').onclick = () => copy(ansLink(a));
}
async function go(first) {
  const { q = '', a } = at(), me = ++turn; if (document.activeElement !== input || !first) input.value = q;
  M = M || AskMatch.make(await answers()); if (me !== turn) return;
  const r = q ? M.ask(q) : { kind: '', list: [], missing: [] }, pick = a && M.by(a), top = pick || r.list[0], g = q ? AskMatch.guard(q) : '';
  note.innerHTML = g ? `<p class="ask-n">${NOTE[g]}</p>` : ''; out.innerHTML = ''; list.innerHTML = '';
  const read = r.fixed ? `Read as “${r.fixed}”. ` : '', miss = and(r.missing.map(w => { const i = q.toLowerCase().indexOf(w.toLowerCase()); return i < 0 ? w : `“${q.slice(i, i + w.length)}”`; }));
  say.textContent = a && !pick ? 'That finding is no longer supported by the latest figures.' : !q ? '' : r.kind === 'full' ? read + (r.list.length > 1 ? 'Here is the closest published finding, with others below.' : 'Here is the published finding.') : r.kind === 'part' ? `${read}Nothing published here covers ${miss}. This is the closest finding.` : r.kind === 'empty' ? 'Try naming a measure, such as absence, GCSE results or Ofsted grades.' : `Nothing published here covers ${miss || 'that'}. The questions below show what it can answer.`;
  if (top) show(top);
  const rest = r.list.filter(x => x !== top); more.hidden = !rest.length; list.innerHTML = rest.map(x => `<li><a href="${esc(to(q, x.k))}">${esc(x.q || x.t)}<small>${esc(x.q ? x.t : x.n)}</small></a></li>`).join('');
  document.title = (q || (top ? top.q || top.t : 'Ask the evidence')) + ' · mrkdltn.com';
  if (!first && (top || q)) { const y = (note.firstChild ? note : say).getBoundingClientRect().top + scrollY - 16; if (innerWidth < 700 || scrollY > y) scrollTo({ top: y }); const h = $('.ans .tt'); if (h) h.focus({ preventScroll: true }); }
  if (q && (r.missing.length || g === 'area')) { const p = await place(q); if (p && me === turn) note.insertAdjacentHTML('beforeend', `<p class="ask-n"><a href="${esc(p.u)}">${esc(p.n)}: absence, beside England</a> is in the Attendance Explorer.</p>`); }
}
$('#ask-f').onsubmit = e => { e.preventDefault(); const q = input.value.trim(); if (!q) { input.focus(); return; } input.blur(); const h = to(q); if (location.hash === h) go(); else location.hash = h; };
addEventListener('hashchange', () => go());
go(true).catch(e => { console.error(e); say.textContent = 'The findings did not load. Please reload the page.'; });
})();
