/* One search box for a page's own list of places (the behaviour page and the school table). MDpick({input, list, items, pick, none})
   items() gives [{id, n: name, s: second line, k: other words to match}]; pick(id) is called with the one chosen. Nothing typed leaves the page. */
(() => {
  'use strict';
  const flat = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  window.MDpick = ({ input: F, list: B, items, pick, none = 'Nothing by that name here.' }) => {
    let at = -1, src = null, ix = [], ids = []; const shut = () => { B.hidden = true; at = -1; F.setAttribute('aria-expanded', 'false'); F.removeAttribute('aria-activedescendant'); };
    F.addEventListener('input', () => {
      const f = flat(F.value), w = f.split(' ').filter(Boolean), l = items(); if (!w.length) return shut(); if (l !== src) { src = l; ix = l.map(q => ' ' + flat(`${q.n} ${q.s || ''} ${q.k || ''}`)); }
      const hit = []; ix.forEach((t, i) => { if (String(l[i].id) === f) hit.unshift(i); else if (w.every(x => t.includes(' ' + x))) hit.push(i); }); hit.sort((a, b) => ix[b].startsWith(' ' + f) - ix[a].startsWith(' ' + f) || l[a].n.localeCompare(l[b].n)); ids = hit.slice(0, 12).map(i => l[i].id);
      B.replaceChildren(...hit.slice(0, 12).map((i, j) => { const a = document.createElement('a'); a.href = '#'; a.id = 'md-pk-' + j; a.tabIndex = -1; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false'); a.textContent = l[i].n; if (l[i].s) { const s = document.createElement('small'); s.textContent = l[i].s; a.append(s); } return a; }));
      if (!hit.length) { const p = document.createElement('p'); p.textContent = none; B.append(p); } B.hidden = false; at = -1; F.setAttribute('aria-expanded', 'true');
    });
    const go = j => { shut(); F.value = ''; pick(ids[j]); };
    B.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); go([...B.children].indexOf(a)); } });
    document.addEventListener('click', e => { if (!B.contains(e.target) && e.target !== F) shut(); });
    F.addEventListener('keydown', e => { const o = [...B.querySelectorAll('a')]; if (e.key === 'Escape') return shut(); if (B.hidden || !o.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + o.length) % o.length; o.forEach((x, i) => { x.classList.toggle('at', i === at); x.setAttribute('aria-selected', i === at); }); o[at].scrollIntoView({ block: 'nearest' }); F.setAttribute('aria-activedescendant', o[at].id); }
      if (e.key === 'Enter') { e.preventDefault(); go(Math.max(0, at)); } });
  };
  /* the shared dialog for taking a chart away (/assets/look/look.js), fetched when it is first asked for */
  let on = null; window.MDuse = (b, spec, x) => { b.setAttribute('aria-disabled', 'true'); on = on || Promise.all([['link', 'href', '/assets/look/look.css'], ['script', 'src', '/assets/look/look.js']].map(([t, k, u]) => document.querySelector(`${t}[${k}^="${u}"]`) ? 0 : new Promise((y, n) => { const x = document.createElement(t); if (t === 'link') x.rel = 'stylesheet'; x[k] = u; x.onload = y; x.onerror = n; document.head.append(x); }))).catch(e => { on = null; throw e; });
    return on.then(() => window.Look.spec(spec, x)).catch(e => { console.error(e); b.textContent = 'Did not open. Try again'; }).finally(() => b.removeAttribute('aria-disabled')); };
})();
