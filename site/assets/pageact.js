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

  window.MDactions = {row, share, print, LABEL, TIP};
  /* A page with nothing of its own to add marks the place: <div data-md-actions="dark"></div> gets Share and Print or PDF. */
  const auto = () => document.querySelectorAll('[data-md-actions]:not([data-md-done])').forEach((h) => { h.dataset.mdDone = '1';
    const out = row(h, {dark: h.dataset.mdActions === 'dark'}); h.replaceWith(out.row); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
