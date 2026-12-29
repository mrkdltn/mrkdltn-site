/* /yours/: everything a reader has saved, in one place (29 December 2026). It reads what the tools already keep in this browser:
   schools and areas (ax-pins), other pages (md-pages), slides (next-deck), the school chosen for the home page (home-mine), notes
   for the consultation (cc-respond) and the last places opened from the search (md-recent). Nothing is sent. "Copy to another
   device" puts the saved places and pages in the part of a link after the #, which a browser never sends to a server; opening it
   asks before adding anything. Slides, notes and scores stay where they were made. */
(() => {
'use strict';
const box = document.getElementById('yr'), A = window.MDactions, M = A && A.saved; if (!box || !M) return;
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const link = (href, text, c) => { const a = el('a', c, text); a.href = href; return a; }, btn = (text, f, c) => { const b = el('button', c, text); b.type = 'button'; b.onclick = f; return b; };
const KIND = { a: 'Local authority', y: 'County', c: 'Constituency', w: 'Ward' };
const sheet = (h, p) => { const s = el('section'); s.append(el('h2', '', h)); if (p) s.append(el('p', '', p)); return s; };
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const gone = it => btn('Remove', () => { M.remove(it); const n = box.querySelector('h2'); if (n) { n.tabIndex = -1; n.focus({ preventScroll: true }); } });
function row(it, sub, acts) { const li = el('li'), f = el('span', 'f', sub); li.append(link(it.href, it.name, 'n'), f); const d = el('span', 'do'); d.append(...acts, gone(it)); d.lastChild.setAttribute('aria-label', 'Remove ' + it.name); li.append(d);
  if (it.kind !== 'page' && window.AXplaces) AXplaces.figure(it).then(r => { if (!r) return; f.textContent = sub + ' · ' + r.t; const was = AXplaces.moved(it.href, r); if (was && was !== r.v) f.append(' · ', el('span', 'new', 'New figures: it was ' + was)); }); return li; }
const pack = items => { const b = new TextEncoder().encode(JSON.stringify(items.map(i => [i.kind, String(i.id), i.name, i.href, i.sub || '']))); let s = ''; b.forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpack = t => { try { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), a = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)))); return a.slice(0, 40).map(([kind, id, name, href, sub]) => ({ kind, id: String(id).slice(0, 300), name: String(name).slice(0, 160), href: String(href), ...(sub ? { sub: String(sub).slice(0, 80) } : {}) })).filter(i => ['school', 'group', 'area', 'page'].includes(i.kind) && i.name && /^\/(explorer|attendance|curriculum)\//.test(i.href)); } catch { return []; } };
let offer = unpack((location.hash.match(/^#take=([\w-]+)$/) || [])[1] || ''); if (/^#take=/.test(location.hash)) history.replaceState(null, '', location.pathname);
let said = '';
function draw() {
  const places = M.places(), pages = M.pages(), deck = (get('next-deck') || []).length, home = get('home-mine'), notes = get('cc-respond'), recent = (get('md-recent') || []).filter(r => r && /^\//.test(r.href || '')); box.textContent = '';
  if (offer.length) { const s = sheet('Add ' + count(offer.length, 'saved item', 'saved items') + ' from your other device?', offer.map(i => i.name).join(', ') + '.'); s.classList.add('ask'); const r = el('p', 'row');
    r.append(btn('Add to this browser', () => { let n = 0; offer.slice().reverse().forEach(i => { if (M.add(i) === 'ok') n++; }); said = n === offer.length ? 'Added.' : count(n, 'item', 'items') + ' added. The rest did not fit in the list.'; offer = []; draw(); }, 'p'), btn('Leave them', () => { offer = []; draw(); })); s.append(r); box.append(s); }
  const sch = places.filter(p => p.kind === 'school'), ar = places.filter(p => p.kind !== 'school');
  if (!places.length && !pages.length) { const s = sheet('Nothing saved yet', 'Press Save on any school, area or subject and it is kept here with its latest figure, ready to open or compare each time you come back.'), r = el('p', 'row'); r.append(link('/explorer/', 'Find a school', 'p'), link('/attendance/areas/', 'Find an area'), link('/curriculum/', 'Choose a subject')); s.append(r); box.append(s); }
  const num = x => String(x.id).replace(/\D/g, '');
  if (sch.length) { const s = sheet(count(sch.length, 'school', 'schools')), u = el('ul'); sch.forEach(x => u.append(row(x, 'School', [link('/explorer/pack/?school=' + num(x), 'Meeting pack')]))); s.append(u);
    if (sch.length > 1) { const r = el('p', 'row'); r.append(link(sch[0].href.replace(/#.*/, '') + '#vs=' + sch.slice(1, 5).map(num).join(','), 'Compare their attendance'), link('/explorer/compare/#u=' + sch.slice(0, 3).map(num).join(','), 'Compare their results')); s.append(r); } box.append(s); }
  if (ar.length) { const s = sheet(count(ar.length, 'area', 'areas')), u = el('ul'); ar.forEach(x => u.append(row(x, x.kind === 'group' ? KIND[String(x.id)[0]] || 'Area' : 'Area, week by week', []))); s.append(u);
    const by = {}; ar.filter(x => x.kind === 'group').forEach(x => { const [k, id] = String(x.id).split(/:(.*)/); (by[k] = by[k] || []).push(id); }); const r = el('p', 'row'), N = { a: 'local authorities', y: 'counties', c: 'constituencies', w: 'wards' };
    Object.entries(by).forEach(([k, i]) => { if (i.length > 1 && N[k]) r.append(link('/attendance/group/?k=' + k + '&id=' + encodeURIComponent(i[0]) + '&vs=' + i.slice(1, 5).map(encodeURIComponent).join(','), 'Compare your ' + N[k])); }); if (r.childElementCount) s.append(r); box.append(s); }
  if (pages.length) { const s = sheet('Subjects and other pages'), u = el('ul'); pages.forEach(x => u.append(row(x, x.sub || 'Page', []))); s.append(u); box.append(s); }
  { const s = sheet(deck ? count(deck, 'slide', 'slides') : 'Your slides', deck ? 'Charts you have collected, ready to download as one PowerPoint file.' : 'Press Use this on any chart, then Add to my slides, and it waits here for you.'); if (deck) { const r = el('p', 'row'); r.append(link('/slides/', 'Open my slides', 'p')); s.append(r); } box.append(s); }
  const more = []; if (home && home.id) more.push(link('/', 'Your school or area on the home page')); if (notes && Object.keys(notes).length) more.push(link('/curriculum/respond/', 'Your notes for the consultation')); recent.slice(0, 5).forEach(r => more.push(link(r.href, r.name)));
  if (more.length) { const s = sheet('Where you have been', 'The last places you opened from the search, and anything you have started.'), r = el('p', 'row'); r.append(...more); s.append(r); box.append(s); }
  const all = places.concat(pages), st = el('p', 'st', said); st.setAttribute('role', 'status'); said = '';
  if (all.length) { const s = sheet('Use them on another device', 'This makes a link that holds your saved schools, areas and pages. Open it on your phone or another computer and choose whether to add them. Anyone with the link can see the list, and slides and notes are not in it.'), r = el('p', 'row');
    r.append(btn('Copy the link', async () => { const url = location.origin + '/yours/#take=' + pack(all); try { await navigator.clipboard.writeText(url); st.textContent = 'Copied. Send it to yourself, then open it on the other device.'; } catch { prompt('Copy this link', url); } }, 'p')); s.append(r, st); box.append(s); } else if (st.textContent) box.append(st);
}
M.onChange(draw); draw();
})();
