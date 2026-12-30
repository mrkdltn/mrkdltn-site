/* The Explorers' own sections, drawn inside /one/ (29 December 2026; frames before that). A tool's page is read once, its body is put in
   a box in the lens, and its own styles and scripts draw it, so a chart, a sentence or a control can never differ from the
   Explorer's. The box is kept when the reader changes lens; a lens shows only its sections of it (show()).
   Each tool believes it is at its own address: the scripts read ONE_AT (one line at the top of each) in place of the real one,
   so nothing they write there changes /one/'s address, and a school or an area they send the reader to opens here, in the same lens.
   A document holds one place only: once a tool is loaded, another place is a new page load (one.js, go()). */
window.ONEhost = (() => {
  'use strict';
  const real = window.location, HOSTS = new Map(), DONE = new Set(), SHARED = /\/(tools|search|tabs|colour|chrome|chartbar|look|exhibit)\.js/;
  const SKIP = /\/(sitefind|carry|brief|pageact|feedback|places)\.js/;      /* the page's own, or not wanted twice */
  let leave = u => { real.href = u.href; }, cur = null, line = Promise.resolve();
  /* an address of a tool's own; leaving it is the merged page's business */
  const address = path => {
    const me = { u: new URL(path, real.origin) }, out = h => { const u = new URL(h, me.u); if (u.origin === me.u.origin && u.pathname === me.u.pathname && u.search === me.u.search && u.hash) { me.u = u; return; } leave(u); };
    const put = (s, t, h) => { if (h == null) return; const u = new URL(h, me.u), a = (me.u.pathname.match(/\/school\/(\d+)/) || [])[1], b = (u.pathname.match(/\/school\/(\d+)/) || [])[1]; if (a && b && a !== b) { leave(u); return; } me.u = u; };
    me.location = { assign: out, replace: out, reload() {}, toString: () => me.u.href, get href() { return me.u.href; }, set href(h) { out(h); }, get hash() { return me.u.hash; }, set hash(h) { me.u.hash = h; } };
    for (const k of ['pathname', 'search', 'origin', 'host', 'hostname', 'protocol', 'port']) Object.defineProperty(me.location, k, { get: () => me.u[k] });
    me.history = { state: null, pushState: put, replaceState: put, back: () => history.back() }; return me;
  };
  const any = { location: new Proxy({}, { get: (_, k) => (cur ? cur.at.location : real)[k], set: (_, k, v) => { (cur ? cur.at.location : real)[k] = v; return true; } }), history: new Proxy({}, { get: (_, k) => cur ? cur.at.history[k] : typeof history[k] === 'function' ? history[k].bind(history) : history[k] }) };
  /* a script asks once, as it starts, and gets the address of the tool it was loaded for */
  Object.defineProperty(window, 'ONE_AT', { get: () => (document.currentScript && document.currentScript.at) || any });
  const css = h => new Promise(y => { if (document.querySelector(`link[href^="${h}"]`)) return y(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.onload = l.onerror = () => y(); document.querySelector('link[href*="look/pages.css"]').before(l); });
  const js = (s, at) => DONE.has(s) ? Promise.resolve() : new Promise((y, n) => { DONE.add(s); const e = document.createElement('script'); e.src = s; e.async = false; e.at = SHARED.test(s) ? any : at; e.onload = y; e.onerror = () => { DONE.delete(s); n(Error(s)); }; document.body.append(e); });
  async function build(H) {
    const r = await fetch(H.file); if (!r.ok) throw Error(H.file); const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const sheets = [...doc.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute('href')).filter(h => !/\/(site|brief)\.css/.test(h)); await Promise.all(sheets.map(css));
    for (const s of doc.querySelectorAll('style')) { if (DONE.has(s.textContent)) continue; DONE.add(s.textContent); const e = document.createElement('style'); e.textContent = s.textContent; document.querySelector('link[href*="look/pages.css"]').before(e); }
    const scripts = [...doc.querySelectorAll('script[src]')].map(s => s.getAttribute('src')).filter(s => !SKIP.test(s));
    for (const c of doc.body.classList) document.body.classList.add(c); for (const [k, v] of Object.entries(doc.body.dataset)) document.body.dataset[k] = v;
    doc.querySelectorAll('script,style,.site-head,.site-foot,.skip,noscript,#feedback,[data-tool],[data-md-actions]').forEach(e => e.remove());
    for (const m of doc.querySelectorAll('meta[name^="oe-"]:not([name=oe-pick])')) document.head.append(document.importNode(m));          /* the view a page opens on */
    const box = H.box; box.textContent = '';
    for (const n of [...doc.body.children]) {
      const main = n.tagName === 'MAIN'; let e = document.importNode(n, true);
      if (main) { const d = document.createElement('div'); d.className = (e.className + (e.classList.contains('ax') ? ' att-in' : '')).trim(); Object.assign(d.dataset, e.dataset); d.append(...e.childNodes); e = d; } else if (!/tip|toast|DIALOG/.test(e.id + e.className + e.tagName)) e.classList.add('on-away');
      for (const q of [e, ...e.querySelectorAll('[id]')]) if (q.id && document.getElementById(q.id)) { if (q === e) e = null; else q.remove(); if (!e) break; }
      if (e) box.append(e);
    }
    if (H.bare) { box.innerHTML = '<div class="oe-main" data-look="school"><div class="oe"><section class="lk-chap" id="ch-att"></section></div></div>'; }
    cur = H; box.classList.remove('on-off');
    const L = box.querySelector('[data-look]'), had = !!window.Look, list = H.bare ? ['/assets/d3.min.js', '/assets/chartbar.js', '/assets/look/att.js'] : scripts;
    await Promise.all(list.map(s => js(s, H.at)));
    if (L && had && window.Look) { cur = H; await Look.page(L.dataset.look); }
    if (H.bare) { window.AttFolds && box.querySelectorAll('.lk-fold').forEach((d, i) => { if (i < 3) d.open = true; }); }
  }
  /* put a tool in its place and show these sections of it (all of it where none are named) */
  function open(place, o) {
    let H = HOSTS.get(o.id);
    if (!H) {
      H = { id: o.id, file: o.file, bare: o.bare, at: address(o.at), box: document.createElement('div') }; H.box.className = 'on-host'; HOSTS.set(o.id, H);
      for (const t of ['pointerdown', 'focusin', 'keydown']) H.box.addEventListener(t, () => { cur = H; }, true);
      H.box.innerHTML = '<p class="on-wait" role="status">Opening…</p>'; place.append(H.box);
      H.ok = line = line.catch(() => {}).then(() => build(H)); H.ok.catch(e => { console.error(e); HOSTS.delete(o.id); H.box.innerHTML = `<p class="on-wait">This part did not load. <a href="${o.at}">Open it on its own page</a></p>`; });
    } else place.append(H.box);
    show(H, o.keep); H.ok.then(() => { if (!H.box.isConnected) return; show(H, H.keep); draw(H); setTimeout(() => draw(H), 700); place.classList.add('in'); }).catch(() => place.classList.add('in'));
    return H.ok;
  }
  function show(H, keep) {
    H.keep = keep; H.box.querySelectorAll('.on-keep,.on-path').forEach(e => e.classList.remove('on-keep', 'on-path')); H.box.classList.remove('on-path'); if (!keep) return;
    for (const e of H.box.querySelectorAll(keep)) { e.classList.add('on-keep'); if (e.tagName === 'DETAILS') e.open = true; for (let n = e.parentElement; n; n = n.parentElement) { n.classList.add('on-path'); if (n.tagName === 'DETAILS') n.open = true; if (n === H.box) break; } }
  }
  /* charts drawn while their section was away had no width */
  function draw(H) { if (window.dash && dash.refresh) dash.refresh(); if (window.Look) Look.settle(H.box); for (const t of ['ax-redraw', 'scroll', 'resize']) dispatchEvent(new Event(t)); }
  return { open, show, draw, get busy() { return HOSTS.size > 0; }, hosts: HOSTS, set leave(f) { leave = f; }, holds: id => { for (const H of HOSTS.values()) { const e = H.box.querySelector('#' + CSS.escape(id)); if (e) return [H, e]; } return null; } };
})();
