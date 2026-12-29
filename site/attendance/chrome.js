/* Attendance Explorer: the section menu that travels down the page, as in the Ofsted Explorer (one frame, 29 December 2026).
   It lists the page's chapters (data-ch; a section without one stands for itself), each with a heading before its first
   section on screen, keeps the current one underlined, and rebuilds itself when a view shows or hides a section. */
(function () {
  const host = document.getElementById('ax-secnav'); if (!host || !document.querySelector('main.ax')) return;          /* inside /one/ the lenses are the menu */
  let sig = '', io = null, links = [];
  const secs = () => [...document.querySelectorAll('main.ax section[data-nav]')].filter((s) => !s.hidden && s.offsetParent !== null);
  const chOf = (s) => s.dataset.ch || s.dataset.label || s.dataset.nav, heads = {}, brief = document.documentElement.classList.contains('ax-brief');
  const head = (name, first) => { let h = heads[name]; if (!h) { h = heads[name] = document.createElement('h2'); h.className = 'lk-ch ax-ch'; h.textContent = name; h.id = 'ch-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
    if (h.nextElementSibling !== first) first.before(h); return h; };
  const build = () => {
    const all = secs(), list = [], group = new Map(); all.forEach((s) => { const c = chOf(s); if (!group.has(c)) { group.set(c, []); list.push(s); } group.get(c).push(s); }); all.forEach((s) => { if (!s.id) s.id = 'sec-' + s.dataset.nav.toLowerCase().replace(/[^a-z0-9]+/g, '-'); });
    const now = all.map((s) => s.id).join('|'); if (now === sig) return; sig = now;
    const at = new Map(list.map((s, i) => [s, i && !brief && s.dataset.ch ? head(chOf(s), s) : s])); Object.keys(heads).forEach((n) => { if (!group.has(n)) heads[n].remove(); });
    host.querySelectorAll(':scope > a').forEach((a) => a.remove()); links = list.map(          /* only the links: the travelling name (carry.js) lives in this bar too */(s) => { const a = document.createElement('a'); a.href = '#' + at.get(s).id; a.textContent = chOf(s);
      a.addEventListener('click', (e) => { e.preventDefault(); at.get(s).scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}); }); host.appendChild(a); return a; });
    if (links[0]) links[0].classList.add('on');
    if (io) io.disconnect();
    if ('IntersectionObserver' in window) { io = new IntersectionObserver((es) => { es.forEach((e) => { if (!e.isIntersecting) return;
      links.forEach((a) => { const on = a.textContent === chOf(e.target); a.classList.toggle('on', on); if (on && host.scrollWidth > host.clientWidth) { const c = host.parentNode.classList.contains('carrying') && host.querySelector('.carry'); host.scrollTo({left: a.offsetLeft - 24 - (c ? c.getBoundingClientRect().right - host.getBoundingClientRect().left : 16), behavior: 'auto'}); }          /* clear of the travelling name */ }); }); }, {rootMargin: '-20% 0px -70% 0px'});
      all.forEach((s) => io.observe(s)); }
  };
  let t = null; const later = () => { clearTimeout(t); t = setTimeout(build, 200); };
  new MutationObserver(later).observe(document.querySelector('main.ax'), {subtree: true, attributes: true, attributeFilter: ['hidden']});
  addEventListener('load', later); later();
})();

/* The method card as tabs, in the Ofsted Explorer's manner. Each paragraph of a plain method card starts with a
   bold title; paragraphs are gathered under a few tabs by that title. Every panel is shown when printed. */
(function () {
  const card = document.querySelector('.ax-method'); if (!card || card.querySelector('[role=tablist]')) return;
  const TABS = ['How it is counted', 'Comparisons', 'Places', 'Sources and dates', 'Small numbers', 'What is not here'];
  const WHERE = {'Source': 3, 'Map': 3, 'Maps': 3, 'Ofsted': 3,
    'Similar schools': 1, 'England and the local authority': 1, 'The funnel': 1, 'Change': 1, 'Last year': 1, 'Since 2018/19': 1, 'Colours': 1, 'Trusts over time': 1, 'Pupil groups': 1,
    'Areas': 2, 'Local authorities': 2, 'Wards': 2, 'Counties': 2, 'Constituencies': 2, 'Trusts': 2, 'Schools that changed': 2,
    'What is withheld': 4, 'What is not shown': 4, 'Small schools': 4, 'Small numbers': 4, 'Severe absence': 4,
    'Not the termly statistics': 5, 'No expected rate': 5, 'Special schools': 5, 'Not a judgement': 5};
  const groups = TABS.map(() => []);
  [...card.querySelectorAll(':scope > p')].forEach((p) => { const b = p.querySelector('b'), t = b ? b.textContent.replace(/\.$/, '').trim() : ''; groups[WHERE[t] == null ? 0 : WHERE[t]].push(p); });
  const used = TABS.map((t, i) => i).filter((i) => groups[i].length); if (used.length < 2) return;
  const list = document.createElement('div'); list.className = 'ax-tabs'; list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', 'Method');
  const h2 = card.querySelector('h2'); h2.after(list);
  const tabs = [], panels = [];
  used.forEach((i, k) => { const id = 'axm-' + i, b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = id + '-t'; b.setAttribute('aria-controls', id); b.textContent = TABS[i];
    const pn = document.createElement('div'); pn.className = 'ax-panel'; pn.id = id; pn.setAttribute('role', 'tabpanel'); pn.setAttribute('aria-labelledby', b.id); pn.dataset.title = TABS[i]; groups[i].forEach((p) => pn.appendChild(p));
    list.appendChild(b); card.appendChild(pn); tabs.push(b); panels.push(pn); });
  const show = (k, focus) => { tabs.forEach((b, j) => { b.setAttribute('aria-selected', String(j === k)); b.tabIndex = j === k ? 0 : -1; panels[j].hidden = j !== k; }); if (focus) tabs[k].focus(); };
  tabs.forEach((b, k) => { b.addEventListener('click', () => show(k));
    b.addEventListener('keydown', (e) => { const c = e.key; if (c === 'ArrowRight' || c === 'ArrowLeft' || c === 'Home' || c === 'End') { e.preventDefault(); show(c === 'Home' ? 0 : c === 'End' ? tabs.length - 1 : (k + (c === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length, true); } }); });
  show(0);
})();

/* Usability pass, 24 November 2026.
   On phones each row of choice buttons becomes one compact menu, so four rows of controls fit in two short lines.
   Once the controls scroll out of sight, a one-line "Showing" strip under the section menu says what is chosen and
   leads back to them. A skip link takes keyboard users past the navigation. */
(function () {
  // in a lens of the merged page (/one/) there is no main.ax and no skip link: only the controls need their phone form
  const main = document.querySelector('main.ax'); if (!main && !window.ONE_AT) return;
  if (main) {
    if (!main.id) main.id = 'ax-main';
    const skip = document.createElement('a'); skip.className = 'ax-skip'; skip.href = '#' + main.id; skip.textContent = 'Skip to the figures'; document.body.insertBefore(skip, document.body.firstChild);
  }
  const bar = document.querySelector('.ax-controls'); if (!bar) return;
  const segs = () => [...bar.querySelectorAll('.ax-seg')];
  const sync = () => { segs().forEach((seg) => { const btns = [...seg.querySelectorAll('button')]; let sel = seg.parentNode.querySelector('select.ax-msel');
      const sig = btns.map((b) => b.textContent).join('|');
      if (!sel) { sel = document.createElement('select'); sel.className = 'ax-msel'; const lab = seg.getAttribute('aria-labelledby'), l = lab && document.getElementById(lab); sel.setAttribute('aria-label', l ? l.textContent : 'Choose');
        sel.addEventListener('change', () => { const b = [...seg.querySelectorAll('button')][sel.selectedIndex]; if (b) b.click(); }); seg.after(sel); }
      if (sel.dataset.sig !== sig) { sel.innerHTML = ''; btns.forEach((b) => sel.appendChild(new Option(b.textContent))); sel.dataset.sig = sig; }
      const on = btns.findIndex((b) => b.getAttribute('aria-pressed') === 'true'); if (on >= 0) sel.selectedIndex = on; });
    strip(); };
  // the "Showing" strip
  const nav = document.querySelector('.ax-secnav'); let st = null, out = false;
  const strip = () => { if (!nav) return; if (!st) { st = document.createElement('div'); st.className = 'ax-showing'; st.hidden = true; st.innerHTML = '<span></span><button type="button">Change</button>'; nav.appendChild(st);
      st.querySelector('button').addEventListener('click', () => bar.scrollIntoView({block: 'center', behavior: 'auto'})); }
    const parts = segs().filter((s) => s.parentNode.offsetParent !== null || s.offsetParent !== null).map((s) => { const b = s.querySelector('button[aria-pressed=true]'); return b ? b.textContent : null; }).filter(Boolean);
    const pick = bar.querySelector('select.ax-select'); if (pick && pick.selectedOptions[0]) parts.unshift(pick.selectedOptions[0].textContent);
    st.querySelector('span').innerHTML = '<b>Showing</b> ' + parts.join(' · '); st.hidden = !(out && parts.length); };
  new MutationObserver(() => sync()).observe(bar, {subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'], childList: true});
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { out = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; strip(); }).observe(bar);
  bar.addEventListener('change', () => setTimeout(strip, 0));
  sync();
})();

/* The page actions shared by the three tools (/assets/pageact.js): Share and Print or PDF, then this tool's own
   (Save to your places, Show me another), in one row in the header. Printing shows every tab. */
(function () {
  const hero = document.querySelector('.ax-hero-in'); if (!hero || document.documentElement.classList.contains('ax-brief') || !window.MDactions) return;
  const top = hero.querySelector('.ax-top') || hero, row = top.querySelector('.ax-head-row');
  const own = row ? [row.querySelector('#ax-pin'), row.querySelector('[id$="-another"]')].filter(Boolean) : [];
  // a school: its meeting pack, and its whole page (report card, results and attendance together)
  if (document.getElementById('sx-cmp-c')) { const a = (id, text, title) => { const e = document.createElement('a'); e.className = 'ax-btn'; e.id = id; e.textContent = text; e.title = title; e.href = '/explorer/'; return e; };
    const w = a('sx-whole', 'Whole school page', 'This school’s report card, results and attendance on one page'); w.hidden = true; own.splice(1, 0, a('oe-pack', 'Meeting pack', 'Report card, results and attendance on A4 pages, ready to print'), w); }
  // a school page's Compare is eight screens down on a phone: a button here goes straight to it (docs/ux-tasks-2026-12.md, T6)
  const cmp = document.getElementById('sx-cmp-c');
  if (cmp) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ax-btn'; b.id = 'sx-cmp-go'; b.textContent = 'Compare';
    b.title = 'Set this school beside up to three others';
    // a jump, not a smooth scroll: sections passed on the way draw themselves as they come near and would push Compare away
    b.addEventListener('click', () => { const q = document.getElementById('sx-q2'), to = () => cmp.scrollIntoView({block: 'start'}); to(); if (q) q.focus({preventScroll: true}); setTimeout(to, 250); setTimeout(to, 800); });
    own.splice(own.length ? 1 : 0, 0, b); }
  const out = MDactions.row(top, {dark: true, own});
  if (row) { row.before(out.row); if (!row.children.length) row.remove(); }
})();

/* On phones the answer comes first: where a page opens with a Summary, the controls sit directly beneath it. */
(function () {
  const bar = document.querySelector('.ax-controls'), mq = matchMedia('(max-width: 480px)'); if (!bar) return;
  const home = bar.parentNode, next = bar.nextSibling;
  const place = () => { const sum = document.querySelector('main.ax section[data-nav="Summary"]');
    if (mq.matches && sum) { if (sum.nextSibling !== bar) sum.after(bar); bar.classList.add('ax-controls-below'); }
    else if (bar.parentNode !== home || bar.classList.contains('ax-controls-below')) { home.insertBefore(bar, next && next.parentNode === home ? next : home.firstChild); bar.classList.remove('ax-controls-below'); } };
  mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place); place();
})();

/* Saved places follow the reader: on every page except Areas (which shows them at the top), the list sits
   above the method section once something is saved. */
(function () {
  if (!window.AXtools || document.getElementById('ax-places') || document.documentElement.classList.contains('ax-brief')) return;
  const method = document.querySelector('main.ax .ax-method'); if (!method) return;
  const host = document.createElement('div'); host.id = 'ax-places-foot'; method.parentNode.insertBefore(host, method);
  try { AXtools.renderPins(host); } catch (e) { host.remove(); }
})();

/* Feedback: the form shared by the three tools (/assets/feedback.js), at the foot of every page after Method, posted to
   /api/feedback (one private store) with the page's address, so the place and the choices on screen come with the message. */
(function () {
  const method = document.querySelector('main.ax .ax-method'); if (!method || document.documentElement.classList.contains('ax-brief')) return;
  const s = document.createElement('section'); s.className = 'ax-card'; s.dataset.nav = 'Feedback'; s.id = 'feedback';
  s.dataset.tool = 'Attendance Explorer'; s.dataset.ask = 'which place, which chart, what you expected to see';
  method.after(s);
  if (window.MDfeedback) { MDfeedback.mount(s); return; }
  const js = document.createElement('script'); js.src = '/assets/feedback.js'; document.body.appendChild(js);
})();

/* How to read a chart, on request. The paragraph above each chart explains how it is drawn; now that each heading says what
   the chart shows, that paragraph is folded under "How to read this" and opens on a tap. Nothing is removed, the same element
   is kept (so pages go on writing to it), and it is opened for printing. Summary and Method keep their text in the open. */
(function () {
  const main = document.querySelector('main.ax, .att-in'); if (!main || document.documentElement.classList.contains('ax-brief')) return;
  const chartAfter = (p) => { let n = p.nextElementSibling, i = 0; while (n && i++ < 3) { if (n.matches('.ax-chart, .ax-multi, .ax-tablewrap, .en-pair') || n.querySelector('.ax-chart')) return true; if (!n.matches('.ax-seg, .ax-field, .ax-controls, .en-ctl')) return false; n = n.nextElementSibling; } return false; };
  const fold = () => { main.querySelectorAll('section[data-nav] p.ax-sub').forEach((p) => { const sec = p.closest('section[data-nav]'), nav = sec.dataset.nav;
      if (nav === 'Summary' || nav === 'Method' || p.classList.length > 1 || p.parentNode.classList.contains('ax-how')) return;
      if ((p.textContent || '').trim().length < 120 || !chartAfter(p)) return;
      const d = document.createElement('details'); d.className = 'ax-how'; const s = document.createElement('summary'); s.textContent = 'How to read this'; p.before(d); d.appendChild(s); d.appendChild(p); });
    main.querySelectorAll('details.ax-how').forEach((d) => { const p = d.querySelector('p'); d.hidden = !p || p.hidden || !(p.textContent || '').trim(); }); };
  let t = null; new MutationObserver(() => { clearTimeout(t); t = setTimeout(fold, 80); }).observe(main, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden']});
  fold();
  addEventListener('beforeprint', () => main.querySelectorAll('details.ax-how').forEach((d) => { d.dataset.was = d.open ? '1' : ''; d.open = true; }));
  addEventListener('afterprint', () => main.querySelectorAll('details.ax-how').forEach((d) => { d.open = d.dataset.was === '1'; }));
})();
