/* A class of thirty (/class/): the figures of the unified view (/one/data/) for a school, council, region or England, put as thirty pupils.
   Each question asks for a guess first; then the pupils it is true of step forward. A share is rounded once to a whole pupil and the percentage is always given.
   Nothing says who is in two groups at once, because the data does not. Guesses stay on the page. Rules are in CLAUDE.md. */
(() => {
  'use strict';
  const EN = 'E92000001', $ = s => document.querySelector(s), D = '/one/data/', esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const memo = {}, get = f => memo[f] || (memo[f] = fetch(D + f).then(r => { if (!r.ok) throw Error(f); return r.json(); }).catch(e => { delete memo[f]; throw e; }));
  /* b the button, q the question, one and many the answer, s source, when, p phases, area: not held for one school */
  const y = k => `${C.last[k]}/${String(C.last[k] + 1).slice(2)}`;
  const Q = {
    ppp: { b: 'Free school meals', q: 'have been eligible for free school meals in the past six years?', one: 'has been eligible for free school meals in the past six years', many: 'have been eligible for free school meals in the past six years', s: 'pp', when: () => `${C.last.ppp}-${String(C.last.ppp + 1).slice(2)}`, p: 'PS' },
    sup: { b: 'SEN support', q: 'get support for special educational needs, without a plan?', one: 'gets SEN support', many: 'get SEN support', s: 'sen', when: () => 'January 2026', p: 'PS' },
    ehc: { b: 'A plan', q: 'have an education, health and care plan?', one: 'has an education, health and care plan', many: 'have an education, health and care plan', s: 'sen', when: () => 'January 2026', p: 'PS' },
    pa2: { b: 'Missing a tenth', q: 'miss a tenth or more of school?', one: 'misses a tenth or more of school', many: 'miss a tenth or more of school', s: 'abs', when: () => 'autumn and spring terms, 2025/26', p: 'PS' },
    once: { b: 'Suspended', q: 'are suspended at least once in a year?', one: 'is suspended at least once in a year', many: 'are suspended at least once in a year', s: 'exc', when: () => y('once'), p: 'S' },
    em5: { b: 'English and maths', q: 'reach grade 5 or above in both English and maths at 16?', one: 'reaches grade 5 in English and maths', many: 'reach grade 5 in English and maths', s: 'ks4', when: () => y('em5') + ', provisional', p: 'S' },
    gld: { b: 'Age 5', q: 'reach a good level of development by the end of reception?', one: 'reaches a good level of development at 5', many: 'reach a good level of development at 5', s: 'gld', when: () => y('gld'), p: 'P' },
    ph: { b: 'Phonics', q: 'meet the phonics standard in year 1?', one: 'meets the phonics standard in year 1', many: 'meet the phonics standard in year 1', s: 'ph', when: () => y('ph'), p: 'P' },
    rwm: { b: 'Age 11', q: 'meet the expected standard in reading, writing and maths at 11?', one: 'meets the expected standard at 11', many: 'meet the expected standard at 11', s: 'ks2', when: () => y('rwm'), p: 'P' },
    idaci: { b: 'Low income', q: 'live in an income-deprived family?', one: 'lives in an income-deprived family', many: 'live in income-deprived families', s: 'imd', when: () => 'children aged 0 to 15, 2025 index', p: 'PS', area: 1 }
  };
  let C, P, ks = [], cur = '', guess = null, seen = {}, tok = 0;
  const st = () => { const q = new URLSearchParams(location.search); return { p: q.get('p') || EN, ph: q.get('ph') === 'P' ? 'P' : 'S', q: q.get('q') || '' }; };
  const url = (p, ph, q) => { const u = new URLSearchParams(); if (p !== EN) u.set('p', p); if (ph === 'P' && !/^\d/.test(p)) u.set('ph', 'P'); if (q) u.set('q', q); const s = u.toString(); return '/class/' + (s ? '?' + s : ''); };
  const nm = c => (C.names[c] || [c])[0], hd = (c, k) => ((C.heads[c] || {})[P.ph] || {})[k], val = k => P.lv === 'school' ? (P.r.v[k] || [])[0] : hd(P.id, k);
  const dated = k => { const t = C.src[Q[k].s][0], w = Q[k].when(); return t + '.' + (t.includes(w.replace(', provisional', '')) ? w.includes('provisional') ? ' Provisional.' : '' : ' ' + w[0].toUpperCase() + w.slice(1) + '.'); };          /* the source, and the date unless its title gives it */
  const of30 = v => Math.round(v * 30 / 100), pct = v => (Number.isInteger(v) && v !== 0 && P.lv === 'school' ? v : v.toFixed(1)) + '%';
  const W = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty', 'Twenty-one', 'Twenty-two', 'Twenty-three', 'Twenty-four', 'Twenty-five', 'Twenty-six', 'Twenty-seven', 'Twenty-eight', 'Twenty-nine', 'All thirty'];
  const says = (k, v) => { const n = of30(v), q = Q[k]; if (n) return `${W[n]} ${n === 1 ? q.one : q.many}`; const c = v ? Math.round(100 / (v * 30)) : 0; return c ? `Fewer than one in the class: about one pupil in every ${c < 11 ? W[Math.max(2, c)].toLowerCase() : c} classes ${q.one}` : `None ${q.many}`; };
  const against = k => { const o = []; if (P.lv === 'school') { const s = (P.r.v[k] || [])[1]; if (s != null) o.push(['Similar schools', s]); if (hd(P.la, k) != null) o.push([nm(P.la), hd(P.la, k)]); } if (P.lv === 'la' && hd(P.rg, k) != null) o.push([nm(P.rg), hd(P.rg, k)]); if (P.lv !== 'en' && hd(EN, k) != null) o.push(['England', hd(EN, k)]); return o; };
  const who = () => P.lv === 'school' ? P.n : `${P.n}’s ${P.ph === 'P' ? 'primary' : 'secondary'} schools`;

  /* thirty pupils, always the same thirty; which of them steps forward for a question is picked by a fixed shuffle, and means nothing */
  const HT = [0, 3, -4, 5, -2, 1, 6, -5, 2, 0, -3, 4, 0, -6, 3, 5, -1, 2, -4, 6, 0, -2, 4, 1, -5, 3, -1, 5, 0, 2];
  const pupil = 'M12 2a6.2 6.2 0 1 1 0 12.4A6.2 6.2 0 0 1 12 2zM12 16.4c5.6 0 9.6 3.6 9.6 9.4V42c0 1.6-1 2.6-2.4 2.6h-.6V58c0 1.3-.9 2-2 2h-2.4c-1 0-1.7-.7-1.7-1.8V46h-1v12.200c0 1.100-.7 1.800-1.700 1.800H7.400c-1.100 0-2-.7-2-2V44.600h-.6c-1.400 0-2.400-1-2.400-2.600V25.800c0-5.800 4-9.400 9.600-9.400z';
  const order = k => { let s = 7; for (const c of k) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const a = [...Array(30).keys()]; for (let i = 29; i; i--) { s = s * 48271 % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* where each pupil stands: rows of ten (six on a phone), and once answered, the group in front of a gap */
  function spots(w, k, n, open, cap = 150) {
    const nar = w < 560, per = nar ? 6 : 3, a = open ? order(k) : [...Array(30).keys()], o = [], cut = open ? n : 0, gap = cut && cut < 30 ? .7 : 0, cell = nar ? w / 6 : w / 11.7, h = nar ? 74 : Math.min(cap, cell * 1.55), first = Math.ceil(cut / per), len = first + Math.ceil((30 - cut) / per) + gap;
    a.forEach((id, i) => { const f = i < cut, j = f ? i : i - cut, main = Math.floor(j / per) + (f ? 0 : first + gap), side = j % per; if (nar) o[id] = [side * cell + cell / 2, main * h]; else o[id] = [(11.7 - len) / 2 * cell * (open ? 0 : 1) + main * cell + cell / 2, side * h]; });
    if (!open) { const c = nar ? 6 : 10; a.forEach(i => { o[i] = [(i % c + .5) * (w / c), Math.floor(i / c) * h]; }); }
    return { o, h, H: (nar ? (open ? Math.ceil(cut / 6) + Math.ceil((30 - cut) / 6) + gap : 5) : 3) * h + 8, z: nar ? 62 : Math.min(cap * .86, h - 16) };
  }
  function stand() {
    const box = $('#th-p'), v = val(cur), n = of30(v), open = !!seen[cur], s = spots(box.clientWidth, cur, n, open), a = open ? order(cur).slice(0, n) : [];
    if (!box.children.length) box.innerHTML = [...Array(30)].map((_, i) => `<i data-i="${i}"><svg viewBox="0 0 24 60" aria-hidden="true"><path d="${pupil}"/></svg></i>`).join('');
    box.style.height = s.H + 'px';
    [...box.children].forEach((e, i) => { const z = s.z * (1 + HT[i] / 100); e.style.transform = `translate(${(s.o[i][0] - z * .2).toFixed(1)}px,${(s.o[i][1] + s.z * 1.06 - z).toFixed(1)}px)`; e.style.width = z * .4 + 'px'; e.style.height = z + 'px'; e.className = open ? a.includes(i) ? 'in' : 'out' : guess != null && i < guess ? 'g' : ''; });
    box.classList.toggle('open', open);
  }
  const pips = (v, me) => `<span class="th-pips${me ? ' me' : ''}" aria-hidden="true">${[...Array(30)].map((_, i) => `<i${i < of30(v) ? ' class="f"' : ''}></i>`).join('')}</span>`;
  const line = (n, v, me) => `<li${me ? ' class="me"' : ''}><span>${esc(n)}</span>${pips(v, me)}<b>${of30(v) || (v ? 'Under 1' : 0)}</b><small>${pct(v)}</small></li>`;
  function ask() {
    const q = Q[cur], v = val(cur), open = !!seen[cur], n = of30(v), last = ks.filter(k => !seen[k]);
    $('#th-q').innerHTML = ks.map(k => `<button type="button" data-k="${k}" aria-pressed="${k === cur}">${Q[k].b}${seen[k] ? ' <i aria-hidden="true">✓</i><span class="th-vh"> answered</span>' : ''}</button>`).join('');
    $('#th-say').textContent = open ? says(cur, v) + (n ? '.' : '') : `How many of the thirty ${q.q}`;
    $('#th-ctl').hidden = open; $('#th-ans').hidden = !open; const r = $('#th-r'); r.value = guess == null ? 0 : guess; r.setAttribute('aria-valuetext', guess == null ? 'No guess yet' : guess + ' of 30'); $('#th-n').textContent = guess == null ? 'Tap a pupil, or move the slider' : `Your guess: ${guess}`;
    $('#th-go').textContent = guess == null ? 'Just show me' : 'Show me';
    if (open) {
      const g = seen[cur], d = g === true ? null : g - n, so = C.src[q.s];
      $('#th-ans').innerHTML = `${d == null ? '' : `<p class="th-you">You said ${g}. ${d === 0 ? 'Exactly right.' : `That is ${Math.abs(d)} too ${d > 0 ? 'many' : 'few'}.`}</p>`}<ul class="th-l">${line(P.n, v, 1)}${against(cur).map(a => line(a[0], a[1])).join('')}</ul><p class="th-src"><a href="${so[2]}">${esc(so[0])}</a>${esc(dated(cur).slice(so[0].length))}</p>${last.length ? `<button type="button" class="th-b" data-k="${last[0]}">Next: ${Q[last[0]].b.toLowerCase().replace('sen ', 'SEN ').replace('english', 'English')}</button>` : ''}`;
    }
    stand(); all();
  }
  function all() {
    const done = ks.every(k => seen[k]), b = $('#th-all'); b.innerHTML = done ? `<h2>The whole class</h2><p>${esc(who())} as thirty pupils, one question at a time. The figures do not say which pupils are in more than one group.</p><ul class="th-l th-big">${ks.map(k => `<li><span>${says(k, val(k)).replace(/^Fewer than one in the class: about/, 'About')}</span>${pips(val(k), 1)}<small>${pct(val(k))}</small></li>`).join('')}</ul>` : `<h2>The whole class</h2><p>${ks.filter(k => seen[k]).length} of ${ks.length} answered. Every answer appears here together once you have seen them all.</p><button type="button" class="th-b" id="th-every">Show every answer now</button>`;
  }
  const pick = (k, push) => { cur = k; guess = null; if (push) history.replaceState(null, '', url(P.id, P.ph, k)); ask(); };
  async function draw() {
    const s = st(), t = ++tok;
    try {
      C = C || await get('core.json'); let p;
      if (/^\d+$/.test(s.p)) { const r = (await get(`s/${s.p % 256}.json`))[s.p]; if (!r) throw 0; p = { id: s.p, lv: 'school', ph: r.p, r, n: r.n, la: r.la }; } else { if (!C.names[s.p]) throw 0; const [n, l, rg] = C.names[s.p]; p = { id: s.p, lv: { la: 'la', region: 'region', national: 'en' }[l], ph: s.ph, n, rg }; }
      if (t !== tok) return; P = p;
    } catch (e) { if (t === tok) { $('#th-name').textContent = 'That place is not here'; $('#th-body').hidden = true; } return; }
    ks = Object.keys(Q).filter(k => Q[k].p.includes(P.ph) && !(Q[k].area && P.lv === 'school') && val(k) != null); seen = {}; $('#th-body').hidden = !ks.length;
    $('#th-name').textContent = `If ${who()} were one class`; document.title = `${P.lv === 'en' ? '' : P.n + ' as '}${P.lv === 'en' ? 'A' : 'a'} class of thirty · mrkdltn.com`;
    $('#th-sub').textContent = ks.length ? '' : `Too few ${P.ph === 'P' ? 'primary' : 'secondary'} schools, or too few pupils, to show figures here.`;
    $('#th-ph').hidden = P.lv === 'school'; document.querySelectorAll('#th-ph button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ph === P.ph));
    const c = P.lv === 'school' ? P.la : P.id, z = hd(c, 'csz'); $('#th-size').textContent = z == null ? '' : `The average ${P.ph === 'P' ? 'primary' : 'secondary'} class in ${nm(c)} has ${z.toFixed(1)} pupils. Thirty is used here because it is easy to count.`;
    $('#th-more').innerHTML = `<a href="/one/${P.lv === 'en' ? '' : '?p=' + P.id}${P.ph === 'P' && P.lv !== 'school' ? (P.lv === 'en' ? '?' : '&amp;') + 'ph=P' : ''}">Every figure for ${esc(P.n)}</a>`;
    if (ks.length) pick(ks.includes(s.q) ? s.q : ks[0]);
  }
  const reveal = () => { if (seen[cur]) return; seen[cur] = guess == null ? true : guess; if (guess === 0) seen[cur] = '0'; ask(); $('#th-say').focus({ preventScroll: true }); };
  const go = u => { history.pushState(null, '', u); draw(); };
  document.addEventListener('click', async e => {
    const f = e.target.closest('#th-p i'), b = e.target.closest('.th button'), a = e.target.closest('#th-find-r a');
    if (f && !seen[cur]) { const i = +f.dataset.i + 1; guess = guess === i ? i - 1 : i; ask(); return; }
    if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); shut(); I.value = ''; go(a.getAttribute('href')); return; }
    if (!e.target.closest('.th-find')) shut(); if (!b) return;
    if (b.dataset.k) { pick(b.dataset.k, 1); if (b.classList.contains('th-b')) { $('#th-say').focus({ preventScroll: true }); $('.th-stage').scrollIntoView({ block: 'nearest' }); } }
    else if (b.dataset.ph) go(url(P.id, b.dataset.ph)); else if (b.id === 'th-go') reveal(); else if (b.id === 'th-every') { ks.forEach(k => { seen[k] = seen[k] || true; }); ask(); }
    else if (b.id === 'th-rand') { const d = await get('list.json'), r = d.s[Math.floor(Math.random() * d.s.length)]; go(url(String(r[0]), r[3])); }
  });
  $('#th-r').addEventListener('input', e => { guess = +e.target.value; ask(); });
  addEventListener('popstate', draw); let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide && P && ks.length) { wide = innerWidth; stand(); } });

  /* search, as on /one/: every word must begin a word of the name or its council */
  const I = $('#th-i'), box = $('#th-find-r'); let at = -1; const shut = () => { box.hidden = true; at = -1; I.setAttribute('aria-expanded', 'false'); };
  const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  I.addEventListener('focus', () => { get('list.json').catch(() => {}); });
  I.addEventListener('input', async () => {
    const f = words(I.value), w = f.split(' ').filter(Boolean), v = I.value; if (!w.length) return shut(); const d = await get('list.json'); if (v !== I.value || !C) return;
    if (!d.w) d.w = d.s.map(r => ' ' + words(r[1] + ' ' + (r[2] < 0 ? '' : nm(d.la[r[2]])))); const hit = t => w.every(x => t.includes(' ' + x)), sc = [];
    d.w.forEach((t, i) => { if (hit(t) || String(d.s[i][0]) === f) sc.push(i); }); sc.sort((a, b) => (d.w[b].startsWith(' ' + f) - d.w[a].startsWith(' ' + f)) || d.s[a][1].localeCompare(d.s[b][1]));
    const ar = Object.keys(C.names).filter(c => hit(' ' + words(nm(c)))).slice(0, 4).map(c => [url(c, P ? P.ph : 'S'), nm(c), { la: 'Local authority', region: 'Region', national: 'Country' }[C.names[c][1]]]);
    const l = ar.concat(sc.slice(0, 10).map(i => { const r = d.s[i]; return [url(String(r[0]), r[3]), r[1], (r[3] === 'P' ? 'Primary' : 'Secondary') + (r[2] < 0 ? '' : ', ' + nm(d.la[r[2]]))]; }));
    box.innerHTML = l.map(q => `<a role="option" href="${q[0]}">${esc(q[1])}<small>${esc(q[2])}</small></a>`).join('') || '<p>Nothing by that name. Special schools and colleges are not included yet.</p>'; box.hidden = false; at = -1; I.setAttribute('aria-expanded', 'true');
  });
  I.addEventListener('keydown', e => { const o = [...box.querySelectorAll('a')]; if (e.key === 'Escape') return shut(); if (box.hidden || !o.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; o.forEach((x, i) => x.classList.toggle('at', i === at)); o[at].scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); (o[at] || o[0]).click(); } });

  /* the answer on screen as a 16:9 picture */
  async function slide() {
    if (!P || !ks.length) return; if (!seen[cur]) reveal(); await document.fonts.ready;
    const c = document.createElement('canvas'), x = c.getContext('2d'), v = val(cur), n = of30(v), F = (z, w, f) => { x.font = `${w} ${z}px "${f || 'Hanken Grotesk'}",Arial,sans-serif`; }; c.width = 1920; c.height = 1080; x.fillStyle = '#fff'; x.fillRect(0, 0, 1920, 1080);
    const wrap = (t, X, Y, w, h) => { let l = ''; for (const q of t.split(' ')) { if (l && x.measureText(l + ' ' + q).width > w) { x.fillText(l, X, Y); Y += h; l = q; } else l = l ? l + ' ' + q : q; } x.fillText(l, X, Y); return Y; };
    x.fillStyle = '#55627A'; F(30, 500); let Y = wrap(`If ${who()} were one class of thirty`, 90, 96, 1740, 38); x.fillStyle = '#0B1A2E'; F(68, 600, 'Hanken Display'); Y = wrap(says(cur, v) + (n ? '.' : ''), 90, Y + 82, 1740, 74);
    const top = Y + 46, s = spots(1740, cur, n, true, (812 - top) / 3), a = order(cur).slice(0, n), k = 1, pa = new Path2D(pupil);
    s.o.forEach((o, i) => { const z = s.z * k * (1 + HT[i] / 100); x.save(); x.translate(90 + o[0] - z * .2, top + o[1] * k + s.z * k * 1.06 - z); x.scale(z / 60, z / 60); x.fillStyle = a.includes(i) ? '#0B1A2E' : '#C9D1DD'; x.fill(pa); x.restore(); });
    let X = 90; for (const q of [[P.n, v], ...against(cur)]) { F(26, 500); const t = q[0].length > 34 ? q[0].slice(0, 33) + '…' : q[0], w = Math.max(230, x.measureText(t).width + 60); x.fillStyle = '#55627A'; x.fillText(t, X, 884); F(46, 600, 'Hanken Display'); x.fillStyle = '#0B1A2E'; x.fillText(pct(q[1]), X, 938); X += w; }
    x.fillStyle = '#55627A'; F(24, 500); wrap(`Source: ${dated(cur)} Rounded to a whole pupil.`, 90, 1004, 1480, 30); x.textAlign = 'right'; x.fillText('mrkdltn.com/class', 1830, 1004);
    const l = document.createElement('a'); l.download = `class-of-thirty-${P.n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${cur}.png`; l.href = c.toDataURL('image/png'); l.click();
  }
  if (window.MDactions) MDactions.row($('#th-act'), { dark: true, slide: { run: slide } });
  draw();
})();
