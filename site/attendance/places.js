/* Attendance Explorer: what saved places are for. Each saved place is shown with its latest figure, and saved
   places of one kind can be opened side by side. Everything stays in this browser. */
(function () {
  const host = document.getElementById('ax-places');
  const pc = (v) => (v == null ? '' : (Math.round(v / 10) / 10).toFixed(1) + '%');
  let bench = null; const get = (u) => fetch(u).then((r) => r.json()), cache = new Map(window.AXcore ? [['/attendance/data/core.json', window.AXcore]] : []), once = (u) => { if (!cache.has(u)) cache.set(u, get(u)); return cache.get(u); };
  const SH = {t: 16, c: 0, w: 64, y: 0, a: 0}, PH = {P: 'primary', S: 'secondary', X: 'special'};
  const figure = (p) => once('/attendance/data/core.json').then((B) => { bench = B;
    if (p.kind === 'school') return once(`/attendance/data/sch/${(+p.id) % B.shards}.json`).then((j) => { const s = j[p.id], v = s && s.h[B.latest]; return v ? {t: `${pc(v[1])} overall absence`, per: B.latest, v: pc(v[1])} : null; });
    if (p.kind === 'group') { const [k, id] = String(p.id).split(/:(.*)/); const sh = SH[k] ? [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % SH[k] : '-' + encodeURIComponent(id);          /* the same rule is in group.js */
      return once(`/attendance/data/grp/${k}${sh}.json`).then((j) => { const g = j[id]; if (!g) return ''; const ph = ['S', 'P', 'X'].find((x) => g.bench[x] && g.bench[x][B.latest]); return ph ? {t: `${pc(g.bench[ph][B.latest][0])} in its ${PH[ph]} schools`, per: B.latest + ph, v: pc(g.bench[ph][B.latest][0])} : null; }); }
    return once('/attendance/data/pulse.json').then((P) => { const y = String(P.years[P.years.length - 1]), v = P.ytd[p.id] && P.ytd[p.id][y] && P.ytd[p.id][y].A; return v ? {t: `${pc(v.abs)} so far this year`, per: P.release.published, v: pc(v.abs)} : null; });
  }).catch(() => null);
  /* What moved: the figure each place had when it was last looked at is kept in this browser. When a newer release changes
     it, the entry says what it was, for a fortnight. */
  const MOVED = 'ax-place-fig', FORTNIGHT = 14 * 864e5;
  const moved = (href, f) => { try { const all = JSON.parse(localStorage.getItem(MOVED) || '{}'), r = all[href], now = Date.now();
      if (!r) { all[href] = {p: f.per, v: f.v}; localStorage.setItem(MOVED, JSON.stringify(all)); return null; }
      if (r.p !== f.per) { all[href] = {p: f.per, v: f.v, pv: r.v, t: now}; localStorage.setItem(MOVED, JSON.stringify(all)); return r.v; }
      return r.pv && r.t && now - r.t < FORTNIGHT ? r.pv : null; } catch (e) { return null; } };
  window.AXplaces = {figure, moved};          // /yours/ shows the same figures for the same places
  if (!host || !window.AXtools) return;
  const fmt = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
  const when = () => once('/attendance/data/core.json').then((B) => { if (host.querySelector('.ax-places-when')) return; const r = B.release || {}, a = r.autumn_spring, y = r.in_year; if (!a) return;
    const p = document.createElement('p'); p.className = 'ax-places-when';
    p.innerHTML = `<b>How fresh the figures are.</b> Schools and areas: ${a.release.replace(/^Autumn and spring term /, 'autumn and spring terms ')}, published ${fmt(a.published)}, updated each term.` + (y ? ` <a href="/attendance/areas/">This school year so far</a>: to ${fmt(y.to)}, updated about every two weeks in term time.` : '');
    host.appendChild(p); }).catch(() => {});
  const decorate = () => { when(); const pins = AXtools.pins(); if (!pins.length) return;
    host.querySelectorAll('a[href]').forEach((a) => { if (a.dataset.fig) return; const p = pins.find((x) => a.getAttribute('href') === x.href); if (!p) return; a.dataset.fig = '1';
      figure(p).then((f) => { if (!f || a.querySelector('.ax-places-v')) return; const s = document.createElement('span'); s.className = 'ax-places-v'; s.textContent = ' ' + f.t; a.appendChild(s);
        const was = moved(p.href, f); if (was && was !== f.v) { const n = document.createElement('span'); n.className = 'ax-places-new'; n.textContent = 'New figures: it was ' + was; a.appendChild(n); } }); });
    // side by side: schools together, or areas and trusts of one kind together
    const sch = pins.filter((p) => p.kind === 'school'), byKind = {}; pins.filter((p) => p.kind === 'group').forEach((p) => { const k = String(p.id).split(':')[0]; (byKind[k] = byKind[k] || []).push(String(p.id).slice(k.length + 1)); });
    const links = []; if (sch.length > 1) links.push([`Compare your ${sch.length} schools`, sch[0].href + '#vs=' + sch.slice(1, 5).map((p) => p.id).join(',')]);
    const KN = {t: 'trusts', c: 'constituencies', w: 'wards', y: 'counties', a: 'local authorities'};
    Object.entries(byKind).forEach(([k, ids]) => { if (ids.length > 1) links.push([`Compare your ${ids.length} ${KN[k]}`, `/attendance/group/?k=${k}&id=${encodeURIComponent(ids[0])}&vs=${ids.slice(1, 5).map(encodeURIComponent).join(',')}`]); });
    /* rebuilt only when it changes: this runs on every change to the list, and writing here is itself a change */
    const old = host.querySelector('.ax-places-cmp'), html = links.map((l) => `<a href="${l[1]}">${l[0]}</a>`).join(' · ');
    if (old && (!html || old.dataset.k !== html)) old.remove();
    if (html && !(old && old.dataset.k === html)) { const d = document.createElement('p'); d.className = 'ax-places-cmp'; d.dataset.k = html; d.innerHTML = html; host.insertBefore(d, host.querySelector('.ax-places-when')); }
  };
  new MutationObserver(() => setTimeout(decorate, 50)).observe(host, {childList: true, subtree: false});
  if (window.AXcore) decorate(); else setTimeout(decorate, 400);
})();
