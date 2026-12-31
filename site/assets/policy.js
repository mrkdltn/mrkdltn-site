/* What changes when (/policy/): what is next and what has passed, from the reader's own clock (UK date), the year-group
   picker and the three filters. The choices go in the address so a view can be shared; nothing is sent or kept.
   On a preview, ?today=2027-09-02 shows the page as it will be on another day. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const q = new URLSearchParams(location.search);
  const uk = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const asked = q.get('today');
  const today = location.hostname !== 'mrkdltn.com' && /^\d{4}-\d\d-\d\d$/.test(asked || '') ? asked : uk;
  const days = (d) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  const es = $$('.pe');

  es.forEach((p) => {
    const gone = p.dataset.last < today, w = $('.pe-w', p); let t = '';
    if (gone) { t = 'Date passed'; const a = $('.pg-c a[data-id="' + p.id + '"]'); if (a) a.classList.add('gone'); }
    else if (p.hasAttribute('data-day')) { const n = days(p.dataset.at); t = n > 1 && n <= 100 ? 'In ' + n + ' days' : n === 1 ? 'Tomorrow' : n === 0 ? 'Today' : n < 0 ? 'Now' : ''; }
    if (t) { const m = document.createElement('em'); m.textContent = t; w.appendChild(m); }
  });

  /* the next three; one that has started but not ended still counts */
  const next = es.filter((p) => p.dataset.last >= today).slice(0, 3), box = $('#p-next');
  box.textContent = '';
  next.forEach((p) => {
    const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('span');
    a.href = '#' + p.id; b.textContent = $('time', p).textContent; s.textContent = $('h3', p).textContent; a.append(b, s);
    const m = $('.pe-w em', p); if (m) { const c = document.createElement('em'); c.textContent = m.textContent; a.append(c); }
    li.append(a); box.append(li);
  });
  if (!next.length) { box.hidden = true; $('#p-nx').hidden = true; }

  const g = $('#p-group'), F = {phase: $('#f-ph'), topic: $('#f-th'), firm: $('#f-st')};
  const has = (s, v) => v != null && Array.from(s.options).some((o) => o.value === v);
  const group = () => $$('.pl').forEach((l) => { l.hidden = l.dataset.g !== g.value; });
  function filter() {
    let n = 0;
    es.forEach((p) => {
      const ok = (!F.phase.value || p.dataset.ph.includes(F.phase.value)) && (!F.topic.value || p.dataset.th === F.topic.value) && (!F.firm.value || p.dataset.st === F.firm.value);
      p.hidden = !ok; if (ok) n++;
    });
    $$('.py').forEach((y) => { y.hidden = !$('.pe:not([hidden])', y); });
    const any = F.phase.value || F.topic.value || F.firm.value;
    $('#p-count').textContent = !any ? '' : n ? 'Showing ' + n + ' of ' + es.length + '.' : 'No dated change matches these three choices.';
  }
  function stamp() {
    const u = new URL(location.href);
    Object.keys(F).forEach((k) => { if (F[k].value) u.searchParams.set(k, F[k].value); else u.searchParams.delete(k); });
    if (g.value !== '7') u.searchParams.set('year', g.value); else u.searchParams.delete('year');
    u.hash = '';     // an old #entry would clear the filters again when the address is opened
    history.replaceState(null, '', u);
  }
  if (has(g, q.get('year'))) g.value = q.get('year');
  Object.keys(F).forEach((k) => { if (has(F[k], q.get(k))) F[k].value = q.get(k); F[k].addEventListener('change', () => { filter(); stamp(); }); });
  g.addEventListener('change', () => { group(); stamp(); });
  $('.p-fil').hidden = false; group(); filter();

  /* phones: each entry folds to its date and title; the title opens it */
  const fold = matchMedia('(max-width:700px)');
  const show = (p, on) => { p.classList.toggle('shut', !on); const b = $('h3 button', p); if (b) b.setAttribute('aria-expanded', on); };
  function folds() {
    es.forEach((p) => {
      const h = $('h3', p); let b = $('button', h);
      if (fold.matches && !b) { b = document.createElement('button'); b.type = 'button'; b.textContent = h.textContent; b.setAttribute('aria-controls', p.id + '-d'); h.textContent = ''; h.append(b); b.addEventListener('click', () => show(p, p.classList.contains('shut'))); show(p, false); }
      else if (!fold.matches && b) { h.textContent = b.textContent; p.classList.remove('shut'); }
    });
  }
  folds(); fold.addEventListener('change', folds);

  /* a link to an entry the filters have hidden clears them first */
  function open(id) {
    const p = id && document.getElementById(id);
    if (!p) return;
    if ($('h3 button', p)) show(p, true);
    if (p.hidden) { Object.values(F).forEach((s) => { s.value = ''; }); filter(); stamp(); }
  }
  document.addEventListener('click', (ev) => { const a = ev.target.closest('a[href^="#"]'); if (a) open(a.getAttribute('href').slice(1)); });
  if (location.hash) { open(location.hash.slice(1)); const p = document.getElementById(location.hash.slice(1)); if (p) p.scrollIntoView(); }
})();
