/* One bar under every chart, for all three tools (12 December 2026; on every page of the Attendance and Curriculum Explorers;
   the Ofsted Explorer's exhibit.js is a thin layer over it since 20 December).

   MDchart.mount({host, name, ...}) adds, under a figure:
     - a Chart / Table switch: the table is built from the same figures the chart draws;
     - Download: PNG, SVG and CSV, whichever the tool offers;
     - a source line, with a link to the method where there is one.
   Styles: /assets/chartbar.css.

   Options
     host     the element that holds the chart (or, with from, the element the bar is placed after)
     name     a short slug, unique on the page; used in file names
     file     () => the rest of the file name, such as the place
     title    () => what the table shows, read out as its caption
     source   () => the source, without the word Source; written into every CSV row
     about    {text, href, go}, or a list of them: the links after the source. go(event) is optional
     images   {PNG: async () => true or false, SVG: ...}: each saves its own file
     redraw   () => draw the chart again, called when it comes back into view
     from     a <table> already on the page: the bar then has no switch, and the CSV is that table
     before   () => called just before a CSV is made from that table, to unfold it
     data     () => {cols, rows}, with from: the CSV is made from these figures and not read off the table
     hide     elements that only change the chart (a choice of map, say), put away while the table is open
     keep     an object of the page's own, for a chart the page builds again from nothing: it remembers whether the table was open
     rows     () => the CSV as a list of rows, headings first, in place of the table's own figures
     stem     () => the whole CSV file name without .csv, in place of name and file
     switch   false: no Chart / Table switch (the figure already is a table)
     embed    () => the address of this chart as a frame for another site (/embed/...), or null: adds Embed to the bar (26 December 2026)

   mount() returns {set, refresh}. set(fn) is called each time the chart is drawn; fn() gives the table:
     {cols: [{t, u, s, d}], rows: [{me, cells: []}], note}
     t is the heading; u the unit ('%', 'points', 'km' or none); s shows a plus sign; d is the number of decimals.
     A cell in a column with d is a number, shown with its unit and written to the CSV without it. n: a column of text
     already set out as figures, aligned as numbers and shown as it is.
   set(null) means there is nothing to show, and the bar goes. A table with only: true has figures to download but none
   to show on the page: the bar keeps Download and loses its switch. */
(function () {
  'use strict';
  const location = (window.ONE_AT || window).location, history = (window.ONE_AT || window).history;   // inside /one/ a tool has an address of its own (site/one/host.js)
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const slug = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  const save = (blob, name) => { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const num = (c) => c.d != null, rt = (c) => num(c) || !!c.n;
  const shown = (v, c) => { if (v == null || v === '') return '–'; if (!num(c)) return String(v);
    const t = Math.abs(v).toLocaleString('en-GB', {minimumFractionDigits: c.d, maximumFractionDigits: c.d}), zero = !/[1-9]/.test(t);
    return (zero ? '' : v < 0 ? '−' : c.s ? '+' : '') + t + (c.u === '%' ? '%' : c.u === 'km' ? ' km' : ''); };
  const head = (c) => c.t + (c.u === 'points' ? ' (points)' : '');
  const csvHead = (c) => c.t + (c.u ? ' (' + c.u + ')' : '');
  // nothing a spreadsheet would run as a formula; a true minus sign becomes a hyphen so the figure is read as a number
  const q = (v) => { let s = v == null ? '' : String(v).replace(/\s+/g, ' ').trim().replace(/−/g, '-'); if (/^[=@]/.test(s) || (/^[+-]/.test(s) && !/^[+-][\d.]+%?$/.test(s))) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

  // a cell of a table on the page as text: small print after the name goes in brackets, and a number that only keys a chart is dropped
  const cellText = (c) => { const k = c.cloneNode(true); k.querySelectorAll('.ax-num').forEach((n) => n.remove()); k.querySelectorAll('small').forEach((n) => { n.textContent = n.textContent.trim() ? ' (' + n.textContent.trim() + ')' : ''; }); return k.textContent; };
  const lines = (t) => [t.cols.map(csvHead)].concat(t.rows.map((r) => t.cols.map((c, i) => (r.cells[i] == null ? '' : num(c) ? r.cells[i].toFixed(c.d) : r.cells[i]))));

  // every CSV the tools make ends each row with its source and the page it came from
  function csv(name, rows, source) {
    const out = rows.map((r, i) => r.concat(i ? [source, location.href] : ['Source', 'Page']).map(q).join(','));
    save(new Blob(['\ufeff' + out.join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'}), (/^[a-z0-9.-]+$/.test(name) ? name : slug(name)) + '.csv');          // a name already fit for a file is kept whole
  }


  /* Embed: the code another site pastes to show this chart, always current, with its source and mrkdltn.com at the foot.
     The line of script only lets the frame grow to fit the chart (embed.js tells it the height); nothing is sent anywhere. */
  function code(url, title, h) {
    const o = new URL(url).origin;
    return '<iframe data-mrkdltn src="' + url.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '" title="' + String(title || 'Chart').replace(/&/g, '&amp;').replace(/"/g, '&quot;') + ' (mrkdltn.com)" width="100%" height="' + (h || 620) + '" style="border:0;max-width:860px;display:block" loading="lazy"></iframe>\n' +
      '<script>addEventListener("message",function(e){if(e.origin!=="' + o + '"||!e.data||!e.data.mdEmbed)return;document.querySelectorAll("iframe[data-mrkdltn]").forEach(function(f){if(f.contentWindow===e.source)f.style.height=e.data.h+"px"})})<\/script>';
  }
  function embed(btn, o) {
    let box = null, fresh = () => {};
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      if (box) { const open = box.hidden; box.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) fresh(); return; }          // the place or measure may have changed since
      const url = o.url(); if (!url) return;
      box = el('div', 'md-emb noprint'); box.id = 'md-emb-' + Math.random().toString(36).slice(2, 8); btn.setAttribute('aria-controls', box.id);
      const p = el('p', '', 'Paste this into a web page to show the chart there. It redraws from the latest figures and keeps its source, and nothing about your readers is recorded.');
      const ta = el('textarea'); ta.readOnly = true; ta.rows = 4; ta.spellcheck = false; ta.value = code(url, o.title && o.title()); ta.setAttribute('aria-label', 'Code to embed this chart');
      ta.addEventListener('focus', () => ta.select());
      const row = el('p', 'md-emb-row'), cp = el('button', 'btn', 'Copy the code'), pv = el('a', '', 'See it as others will'); cp.type = 'button'; pv.href = url; pv.target = '_blank'; pv.rel = 'noopener';
      const st = el('span', 'md-emb-st'); st.setAttribute('role', 'status');
      cp.addEventListener('click', () => { const ok = () => { st.textContent = 'Copied'; setTimeout(() => { st.textContent = ''; }, 3000); };
        if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(ok, () => { ta.focus(); ta.select(); }); else { ta.focus(); ta.select(); } });
      row.append(cp, pv, st);
      fresh = () => { const v = o.url(); if (v) { ta.value = code(v, o.title && o.title()); pv.href = v; } };
      const small = el('p', 'md-emb-small', 'The line of script lets the frame fit the chart; leave it out if your site does not allow scripts.');
      box.append(p, ta, row, small); (o.after || btn).after(box); btn.setAttribute('aria-expanded', 'true');
    });
  }

  function mount(cfg) {
    const host = cfg.host; if (!host || host.dataset.chartbar) return null; host.dataset.chartbar = cfg.name;
    const root = el('div', 'md-bar noprint'), st = el('span', 'md-status', 'Download'), note = el('p', 'md-note'); st.setAttribute('role', 'status');          // the word Download gives way to what happened, then comes back
    let get = null, given = false, table = !!(cfg.keep && cfg.keep[cfg.name]);
    const seg = el('div', 'md-seg'), bC = el('button', '', 'Chart'), bT = el('button', '', 'Table'), tw = el('div', 'md-tab'); tw.hidden = true; tw.id = 'md-t-' + cfg.name; for (let i = 2; document.getElementById(tw.id); i++) tw.id = 'md-t-' + cfg.name + '-' + i;
    seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Show as'); [bC, bT].forEach((b) => { b.type = 'button'; seg.append(b); }); bT.setAttribute('aria-controls', tw.id);
    tw.tabIndex = 0; tw.setAttribute('role', 'region');          // a wide table scrolls sideways inside itself, from the keyboard too
    const src = el('p', 'md-src'), dl = el('div', 'md-dl'); dl.append(st);

    const read = () => { try { const t = get && get(); return t && t.rows && t.rows.length ? t : null; } catch (e) { console.error(e); return null; } };
    const fill = () => { const t = read(); tw.textContent = ''; note.textContent = (t && t.note) || ''; if (!t) return;
      const cap = cfg.title ? cfg.title() : cfg.name, tb = el('table'); tw.setAttribute('aria-label', 'Table: ' + cap); tb.append(el('caption', 'md-sr', cap));
      const hr = el('tr'); t.cols.forEach((c) => { const h = el('th', rt(c) ? 'n' : '', head(c)); h.scope = 'col'; hr.append(h); }); const th = el('thead'); th.append(hr); tb.append(th);
      const body = el('tbody'); t.rows.forEach((r) => { const tr = el('tr', r.me ? 'me' : ''); t.cols.forEach((c, i) => { const d = el(i ? 'td' : 'th', rt(c) ? 'n' : '', shown(r.cells[i], c)); if (!i) d.scope = 'row'; tr.append(d); }); body.append(tr); }); tb.append(body); tw.append(tb); };
    const setSrc = () => { const s = cfg.source ? cfg.source() : ''; src.textContent = s ? 'Source: ' + s + ' ' : ''; [].concat(cfg.about || []).forEach((l, i) => { const a = el('a', '', l.text); a.href = l.href || '#'; if (l.go) a.addEventListener('click', l.go); if (/^https?:/.test(l.href || '')) { a.target = '_blank'; a.rel = 'noopener'; } if (i) src.append(' · '); src.append(a); }); };
    const press = () => { bC.setAttribute('aria-pressed', String(!table)); bT.setAttribute('aria-pressed', String(table)); host.classList.toggle('md-off', table); tw.hidden = note.hidden = !table; (cfg.hide || []).forEach((e) => e && e.classList.toggle('md-hid', table)); if (cfg.keep) cfg.keep[cfg.name] = table; };
    const show = (on) => { if (on === table) return; table = on; press(); if (table) fill(); else if (cfg.redraw) cfg.redraw(); };
    bC.addEventListener('click', () => show(false)); bT.addEventListener('click', () => show(true));

    const button = (label, aria, run) => { const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-label', aria); dl.append(b);
      b.addEventListener('click', async () => { if (b.getAttribute('aria-disabled') === 'true') return; b.setAttribute('aria-disabled', 'true'); let ok = false; try { ok = await run(); } catch (e) { console.error(e); }
        b.removeAttribute('aria-disabled'); st.textContent = ok ? label + ' saved' : 'Could not save the ' + label; clearTimeout(st._t); st._t = setTimeout(() => { st.textContent = 'Download'; }, 3000); }); };
    // an image is always of the chart: while the table is open the chart is drawn out of sight at the same width
    const staged = (f) => async () => { if (!table) return f(); host.style.setProperty('--md-w', root.clientWidth + 'px'); host.classList.add('md-stage'); try { if (cfg.redraw) cfg.redraw(); return await f(); } finally { host.classList.remove('md-stage'); host.style.removeProperty('--md-w'); } };
    // one way to take a chart away: where Use this is offered it holds the picture, the SVG, the figures and the embed (29 December 2026)
    const use = (cfg.images || {}).PNG && !document.documentElement.hasAttribute('data-embed') && document.querySelector('link[href*="look/look"]');
    if (!use) Object.keys(cfg.images || {}).forEach((k) => button(k, 'Download this chart as ' + (k === 'SVG' ? 'an SVG' : 'a ' + k) + ' image', staged(cfg.images[k])));
    const saveCsv = () => { let rows;
      if (cfg.rows) { rows = cfg.rows(); if (!rows) return false; }
      else if (cfg.data) { const t = cfg.data(); if (!t) return false; rows = lines(t); }
      else if (cfg.from) { if (cfg.before) cfg.before(); rows = [...cfg.from.querySelectorAll('tr')].filter((r) => !r.hidden).map((r) => [...r.children].map(cellText)); }
      else { const t = read(); if (!t) return false; rows = lines(t); }
      if (rows.length < 2) return false;
      csv(cfg.stem ? cfg.stem() : cfg.name + ' ' + (cfg.file ? cfg.file() : ''), rows, cfg.source ? cfg.source() : ''); return true; };
    if (use) st.remove(); else button('CSV', cfg.from ? 'Download this table as CSV' : 'Download this chart’s figures as CSV', saveCsv);

    if (!cfg.from && cfg.switch !== false) root.append(seg);
    /* Use this (29 December 2026): the look's one dialog for taking a chart away (/assets/look/look.js): a PowerPoint slide, a picture,
       the figures, an embed where there is one, or a place in the reader's own slides */
    if (use) { const u = el('button', 'md-use', 'Use this'); u.type = 'button'; u.setAttribute('aria-label', 'Use this chart: PowerPoint, picture, data, link or embed'); dl.append(u);
      u.addEventListener('click', async () => { if (!window.Look) { saveCsv(); return; } if (u.getAttribute('aria-disabled') === 'true') return; u.setAttribute('aria-disabled', 'true'); try { const t = cfg.from ? (cfg.data ? cfg.data() : null) : read();
        await window.Look.use({title: String((cfg.title && cfg.title()) || cfg.name).replace(/\s+/g, ' ').trim(), source: cfg.source ? cfg.source() : '', name: cfg.name + ' ' + (cfg.file ? cfg.file() : ''), table: t, png: staged(cfg.images.PNG), svg: cfg.images.SVG && staged(cfg.images.SVG), csv: saveCsv, print: cfg.print, embed: cfg.embed ? cfg.embed() : ''}); } catch (e) { console.error(e); } u.removeAttribute('aria-disabled'); }); }
    if (cfg.embed && !use && !document.documentElement.hasAttribute('data-embed')) { const rt = el('div', 'md-right'), eb = el('button', 'md-emb-b', 'Embed'); eb.type = 'button'; eb.setAttribute('aria-label', 'Embed this chart on another website'); rt.append(dl, eb); root.append(rt); embed(eb, {url: cfg.embed, title: cfg.title, after: root}); }
    else root.append(dl);
    host.after(root, tw, note, src); press();
    const refresh = () => { const t = cfg.from ? null : read(), only = !!(t && t.only), has = cfg.from ? !cfg.data || !!(cfg.data() || {rows: []}).rows.length : !!t;
      root.hidden = src.hidden = !has; seg.hidden = only; if ((!has || only) && table && given) { table = false; press(); } if (table) fill(); setSrc(); };
    refresh();
    return {set: (fn) => { get = fn; given = true; refresh(); }, refresh, bar: root, src};
  }
  window.MDchart = {mount, embed, code, csv: (name, t, source) => csv(name, lines(t), source)};
})();
