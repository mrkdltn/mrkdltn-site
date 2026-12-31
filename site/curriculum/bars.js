/* Curriculum Explorer: the bar under every chart (/assets/chartbar.js), as the four curriculum pages use it.
     const X = CCbars.make({file, title, source, links, redraw});
     X.add(id, name, {...}) puts a bar under the chart with that id and the key beside it; X.put(id, () => ({cols, rows, note}))
     hands it the figures the chart has just drawn, so table, CSV and chart share one source; X.put(id, null) takes the bar away.
     X.list(id, name, {data, after}) is for a table or a list of statements on the page: its bar has the CSV and the source only.
   Images are drawn by /attendance/tools.js, so a chart saved from any of the tools looks the same. */
(function () {
  'use strict';
  const $ = (x) => (typeof x === 'string' ? document.getElementById(x) : x);
  const SAY = 'Contains public sector information licensed under the Open Government Licence v3.0. Matching by Curriculum Explorer: a reading of the texts, not a judgement.';
  const day = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
  let redraw = null;

  // the image is the same from a phone or a wide screen: the chart is drawn 760 px wide, copied out of sight and put back, all before the next paint
  function copy(fig) {
    const pair = fig.querySelector('.cc-pair'), at = (w, cols) => { fig.style.width = w; if (pair) pair.style.gridTemplateColumns = cols; redraw(); };
    at('760px', 'minmax(0,1fr) minmax(0,1fr)'); const c = fig.cloneNode(true); at('', '');
    c.className = 'cc-fig cc-offstage'; c.removeAttribute('data-chartbar'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = ''; fig.after(c);
    return c;
  }

  // Embed (30 December 2026): the chart as a frame for another site, at /embed/ + this page's own address (scripts/build_embeds.py)
  const embedAt = (id) => (/^\/curriculum\/(gcse\/|threads\/)?$/.test(location.pathname) ? () => { const u = new URL(location.href); u.pathname = '/embed' + u.pathname; u.hash = ''; u.searchParams.set('card', id); return u.toString(); } : null);

  function make(page) {
    const all = {}; redraw = page.redraw;
    const h2 = (at) => () => at.closest('section').querySelector('h2').textContent;
    const own = document.documentElement.dataset.embed;
    return {
      add(id, name, o) {
        if (own === id) window.MDembedSay = page.title;
        o = o || {}; const at = $(o.host || id), fig = document.createElement('div'); fig.className = 'cc-fig'; at.before(fig);
        const key = at.nextElementSibling; fig.append(at); if (key && key.classList.contains('cc-key')) fig.append(key);
        const png = async () => {
          const extra = o.draw ? o.draw(fig) : copy(fig);          // a chart made of HTML is drawn again as an svg for its image
          try { return await window.AXtools.savePng(at.closest('section'), {title: page.title(), source: 'Source: ' + (o.source || page.source)() + ' ' + (page.say || SAY), brand: {label: 'CURRICULUM EXPLORER', site: 'mrkdltn.com/curriculum', file: 'curriculum'},
            nodes: o.draw ? [extra] : [...extra.querySelectorAll('.cc-pair, .cc-chart, .cc-key')].filter((n) => !n.parentNode.closest('.cc-pair'))}); } finally { extra.remove(); }
        };
        all[id] = window.MDchart.mount({host: fig, name, file: page.file, title: h2(at), source: o.source || page.source, about: page.links, hide: o.hide, redraw: page.redraw, images: {PNG: png}, embed: embedAt(id), print: () => window.CCprint && window.CCprint(at.closest('section'))});
      },
      list(id, name, o) { const at = $(id); all[id] = window.MDchart.mount({host: $(o.after) || at, from: at, data: o.data, name, file: page.file, source: o.source || page.source, about: o.links || page.links}); },
      csv(name, t) { window.MDchart.csv(name + ' ' + page.file(), t, page.source()); },
      // once the card has finished drawing, so that an open table is named by its new heading
      put(id, fn) { queueMicrotask(() => { if (!all[id]) return; if (fn === undefined) all[id].refresh(); else all[id].set(fn); }); },
    };
  }
  // a chart put away behind its table is drawn out of sight while a slide is made; returns what puts it back
  function stage(sec) {
    const off = [...sec.querySelectorAll('.cc-fig.md-off')]; if (!off.length) return () => {};
    off.forEach((f) => { f.style.setProperty('--md-w', f.nextElementSibling.clientWidth + 'px'); f.classList.add('md-stage'); }); if (redraw) redraw();
    return () => off.forEach((f) => { f.classList.remove('md-stage'); f.style.removeProperty('--md-w'); });
  }
  // the lines of a card that belong to its buttons, tables and source line, which a slide leaves out
  const chrome = (sec) => new Set([...sec.querySelectorAll('.cc-tools, .md-bar, .md-tab, .md-note, .md-src')].flatMap((e) => e.innerText.split('\n').map((t) => t.trim())));
  // where a list of statements opens: under the chart, its key and its bar
  function foot(host) {
    let n = host.closest('.cc-fig') || host;
    while (n.nextElementSibling && /(^| )(cc-key|md-(bar|tab|note|src))( |$)/.test(n.nextElementSibling.className)) n = n.nextElementSibling;
    return n;
  }
  const cnt = (t) => ({t, d: 0}), pct = (t) => ({t, u: '%', d: 0}), share = (a, b) => (b ? Math.round(100 * a / b) : null);
  window.CCbars = {make, stage, chrome, foot, day, cnt, pct, share};
})();
