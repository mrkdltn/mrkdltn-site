/* One set of page actions for the three tools (Ofsted, Attendance and Curriculum Explorers), begun 22 December 2026.
   Every page that has them shows one row under its title, in the same order and the same words:
     Share          a link to the page as it is on screen (on a phone, the phone's own share menu; elsewhere copied)
     Print or PDF   the browser's print window, where Save as PDF is one of the choices
     Slide (PNG)    only where the page can be saved as a slide
   then the tool's own actions (Save to your places, Compare, Show me another ...), moved in as they are.
   Nothing is sent anywhere: a shared link is the page's own address.

   MDactions.row(host, {dark, share: {url, title}, print: {before} | false, slide: {run} | false, own: [nodes]})
     builds the row in host and returns {row, share, print, slide}.
   MDactions.share(button, {url, title}) and MDactions.print(button, {before}) wire a button that already exists.
   <div data-md-actions[="dark"]></div> in a page's HTML is replaced by a row with Share and Print or PDF.
   url() may return a promise (the Ofsted Explorer stamps its links with the data they were read from). */
(function () {
  'use strict';
  const LABEL = {share: 'Share', print: 'Print or PDF', slide: 'Slide (PNG)'};
  const TIP = {
    share: 'A link to this page as you see it; on a phone, opens the share menu',
    print: 'Print this page, or choose Save as PDF in the print window',
    slide: 'A 1920×1080 image (16:9) for PowerPoint, Keynote or Google Slides'};

  const btn = (k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'md-act md-act-' + k; b.textContent = LABEL[k]; b.title = TIP[k]; return b; };
  const flash = (b, text) => { const was = b.dataset.label || b.textContent; b.dataset.label = was; b.textContent = text; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = was; }, 1800); };

  function share(b, o) {
    if (!b || b.dataset.mdWired) return b; b.dataset.mdWired = '1'; o = o || {};
    b.addEventListener('click', async () => {
      let url = location.href; try { url = (await (o.url ? o.url() : location.href)) || location.href; } catch (e) { /* the page's own address */ }
      const title = (o.title && o.title()) || document.title;
      const phone = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      if (phone && navigator.share) { try { await navigator.share({title, url}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url); flash(b, 'Link copied'); } catch (e) { window.prompt('Copy this link', url); }
    });
    return b;
  }

  function print(b, o) {
    if (!b || b.dataset.mdWired) return b; b.dataset.mdWired = '1'; o = o || {};
    b.addEventListener('click', () => { try { if (o.before) o.before(); } catch (e) { /* print what is there */ } window.print(); });
    return b;
  }

  function row(host, o) {
    o = o || {}; if (!host) return null;
    const r = document.createElement('div'); r.className = 'md-acts noprint' + (o.dark ? ' dark' : '');
    const out = {row: r};
    if (o.share !== false) r.append(out.share = share(btn('share'), o.share || {}));
    if (o.print !== false) r.append(out.print = print(btn('print'), o.print || {}));
    if (o.slide) { out.slide = btn('slide'); out.slide.addEventListener('click', () => o.slide.run(out.slide)); r.append(out.slide); }
    const own = (o.own || []).filter(Boolean);
    if (own.length) { const s = document.createElement('span'); s.className = 'md-acts-own'; own.forEach((n) => { if (/^(A|BUTTON)$/.test(n.tagName)) n.classList.add('md-act'); s.append(n); }); r.append(s); }
    host.append(r);
    return out;
  }

  /* ---- Saved (29 December 2026): one list for all three tools, kept in this browser only and shown on /yours/ ----
     Schools and areas stay where the Attendance Explorer has always kept them (ax-pins, read by attendance/tools.js too), so
     places saved before are still there; anything else, such as a subject or a comparison, is a page (md-pages). */
  const PINS = 'ax-pins', PAGES = 'md-pages', subs = [];
  const read = (k) => { try { const a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a.filter((x) => x && x.id != null && x.name && /^\/[^/\\]/.test(x.href || '')) : []; } catch (e) { return []; } };
  const keep = (k, a) => { try { localStorage.setItem(k, JSON.stringify(a)); return true; } catch (e) { return false; } };
  const key = (it) => (it.kind === 'page' ? PAGES : PINS), same = (a, b) => a.kind === b.kind && String(a.id) === String(b.id);
  const saved = {places: () => read(PINS), pages: () => read(PAGES), has: (it) => read(key(it)).some((x) => same(x, it)),
    remove: (it) => { keep(key(it), read(key(it)).filter((x) => !same(x, it))); tell(); },
    add: (it) => { const k = key(it), a = read(k).filter((x) => !same(x, it)), max = k === PINS ? 12 : 24; if (a.length >= max) return 'full'; const ok = keep(k, [it].concat(a)); tell(); return ok ? 'ok' : 'no'; },
    onChange: (f) => { subs.push(f); }};
  const tell = () => subs.forEach((f) => { try { f(); } catch (e) { /* the next one */ } });
  addEventListener('storage', (e) => { if (e.key === PINS || e.key === PAGES || e.key === null) tell(); });
  /* the same button in every tool; item() is what is on screen now, or null while nothing is */
  function save(b, item) {
    if (!b || b.dataset.mdWired) return b; b.dataset.mdWired = '1'; b.type = 'button'; b.classList.add('ax-pinbtn');
    b.innerHTML = '<i class="ax-pinmark" aria-hidden="true"></i><span>Save</span>';
    const show = () => { const it = item(), on = !!it && saved.has(it); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.lastChild.textContent = on ? 'Saved' : 'Save'; b.title = !it ? '' : on ? 'Remove ' + it.name + ' from your saved list' : 'Keep ' + it.name + ' in your saved list, on this device only'; };
    b.addEventListener('click', () => { const it = item(); if (!it) return; if (saved.has(it)) { saved.remove(it); return; } const r = saved.add(it); if (r !== 'ok') { b.lastChild.textContent = r === 'full' ? 'Your list is full' : 'Not saved: storage is off'; setTimeout(show, 2600); } });
    saved.onChange(show); show(); b.mdShow = show; return b;
  }
  /* a page saved as it stands: its name, and the choices made on it */
  function pageItem(host) {
    const words = [...document.querySelectorAll('.cc-controls .ax-field')].filter((f) => f.offsetParent !== null).map((f) => { const s = f.querySelector('select'), p = f.querySelector('[aria-pressed=true]'); return s && s.selectedOptions[0] ? s.selectedOptions[0].text : p ? p.textContent.trim() : ''; }).filter((t) => t && t !== 'All');
    const own = window.MDsaveName && window.MDsaveName(), base = host.dataset.mdSave, name = own || (words.length ? words.join(', ').replace(/ \([^)]*only\)/, '') : base);
    return {kind: 'page', id: location.pathname + location.search + (own ? location.hash : ''), name: name.slice(0, 160), sub: base, href: location.pathname + location.search + (own ? location.hash : '')};
  }

  window.MDactions = {row, share, print, save, saved, LABEL, TIP};
  /* A page with nothing of its own to add marks the place: <div data-md-actions="dark"></div> gets Share and Print or PDF. */
  const auto = () => document.querySelectorAll('[data-md-actions]:not([data-md-done])').forEach((h) => { h.dataset.mdDone = '1';
    let b = null; if (h.dataset.mdSave) { b = document.createElement('button'); save(b, () => pageItem(h)); const later = () => setTimeout(b.mdShow, 250); addEventListener('change', later); addEventListener('click', later); addEventListener('popstate', later); }
    const out = row(h, {dark: h.dataset.mdActions === 'dark', own: b ? [b] : []}); h.replaceWith(out.row); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
/* pop-ups on every chart's marks (/assets/say.js) */
if (!window.MDsay) { const s = document.createElement('script'); s.src = '/assets/say.js'; document.head.append(s); }
