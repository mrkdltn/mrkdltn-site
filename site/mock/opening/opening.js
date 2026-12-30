/* Three ideas for the home page's opening section, drawn from the live data. Mock-up only: see opening.css. */
(async () => {
  'use strict';
  const D = '/one/data/', J = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); }, EN = 'E92000001', esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const o = new URLSearchParams(location.search).get('o') || '1', box = document.getElementById('mk'), note = document.getElementById('mk-n'); document.querySelectorAll('.mk a').forEach(a => a.search === '?o=' + o && a.setAttribute('aria-current', 'page'));
  const L = [['a8', 'Results', 'Attainment 8', '', 'achievement', '2025/26 (provisional)'], ['abs2', 'Absence', 'of sessions missed', '%', 'attendance', 'autumn and spring terms, 2025/26'], ['susp', 'Suspensions', 'for every 100 pupils', '', 'attendance', '2024/25'], ['ppp', 'Disadvantage', 'eligible for the pupil premium', '%', 'inclusion', '2026-27'], ['sup', 'SEN support', 'on SEN support', '%', 'inclusion', 'January 2026'], ['ptr', 'Staffing', 'pupils for every teacher', '', 'staffing', 'November 2025']];
  const f = (l, v) => v == null ? 'Not published' : v.toFixed(1) + l[3], url = (p, l) => `/one/?p=${p}&l=${l[4]}&ph=S`, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [C, open, N] = await Promise.all([J(D + 'core.json'), J(D + 'open.json'), J(D + 'near/S.json')]), nm = c => (C.names[c] || [''])[0], hd = (c, k) => { const v = ((C.heads[c] || {}).S || {})[k]; return v == null ? null : v; };
  const at = new Map(N.u.map((u, i) => [u, i])), seg = (a, on, d) => `<div class="seg" role="group">${a.map((t, i) => `<button type="button" data-${d}="${i}" aria-pressed="${i === on}">${t}</button>`).join('')}</div>`;
  const pick = async () => { const u = open[Math.floor(Math.random() * open.length)], r = (await J(`${D}s/${u % (await sh())}.json`))[u]; return { u, ...r }; };
  let SH; const sh = async () => SH || (SH = +/SH = (\d+)/.exec(await (await fetch('/one/one.js')).text())[1]);
  let l = 0, S;
  if (o === '1') {
    note.innerHTML = '<p>The idea: the four levels are the picture. Each step is a level, each button a lens, and every step opens that place through that lens. A different school sits at the top each visit.</p>';
    const draw = () => {
      const W = 640, H = 430, cx = 210, q = L[l], P = [[EN, 'England'], [(C.names[S.la] || [])[2], nm((C.names[S.la] || [])[2])], [S.la, nm(S.la)], [S.u, S.n]], v = P.map((p, i) => i === 3 ? (S.v[q[0]] || [])[0] : hd(p[0], q[0])), F = ['#24375A', '#41587F', '#7288AD', '#F5F1E8'];
      let s = ''; P.forEach((p, i) => {
        const y = 356 - i * 84, w = [196, 146, 98, 0][i], h = 30, k = .46, short = p[1].length > 25 ? p[1].slice(0, 24) + '…' : p[1];
        const shape = i < 3 ? `<path d="M${cx - w} ${y}L${cx} ${y + w * k}V${y + w * k + h}L${cx - w} ${y + h}Z" fill="${F[i]}" opacity=".72"/><path d="M${cx + w} ${y}L${cx} ${y + w * k}V${y + w * k + h}L${cx + w} ${y + h}Z" fill="${F[i]}" opacity=".5"/><path class="top" d="M${cx} ${y - w * k}L${cx + w} ${y}L${cx} ${y + w * k}L${cx - w} ${y}Z" fill="${F[i]}"/>` : `<path class="top" d="M${cx} ${y - 24}l28 34l-28 34l-28 -34z" fill="#F5F1E8"/>`, ly = i === 3 ? y + 10 : y + 6, x0 = cx + (i === 3 ? 34 : w + 4);
        s += `<a href="${url(p[0], q)}"><title>${esc(p[1])}: ${f(q, v[i])} ${q[2]}</title>${shape}<path d="M${x0} ${ly}H410" stroke="#7C8AA2" stroke-dasharray="2 5"/><text x="418" y="${ly - 4}" font-size="${i === 3 ? 18 : 17}" font-weight="${i === 3 ? 650 : 500}">${esc(short)}</text><text x="418" y="${ly + 28}" font-size="30" font-weight="650">${f(q, v[i])}</text></a>`;
      });
      box.innerHTML = `${seg(L.map(z => z[1]), l, 'l')}<svg viewBox="0 0 ${W} ${H + 60}" role="group" aria-label="Four levels: England, a region, a local authority and a school">${s}</svg><div class="mk-row"><button type="button" class="mk-again">Another school</button><p>${L[l][2][0].toUpperCase() + L[l][2].slice(1)}, secondary schools, ${L[l][5]}.</p></div>`;
    };
    S = await pick(); draw(); box.onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) l = +b.dataset.l; else S = await pick(); draw(); };
  }
  if (o === '2') {
    note.innerHTML = '<p>The idea: keep the map, and let its buttons choose the lens and the level. The scale is one neutral ramp, pale slate to brass, because more or less of something here is not good or bad. Ofsted’s colours stay for the grades alone.</p>';
    const K = await J('/explorer/data/ks4.json'), pos = new Map(K.data.urn.map((u, i) => [+u, [K.data.lat[i], K.data.lng[i]]])), V = {}; let lv = 0, P = [], pr = [], g;
    box.innerHTML = `${seg(L.map(z => z[1]), 0, 'l')}<div class="mk-row" style="margin:8px 0">${seg(['Schools', 'Local authorities', 'Regions'], 0, 'v')}</div><div class="mk-map"><canvas role="img" aria-label="Secondary schools in England on a map, shaded by the figure chosen"></canvas><div class="tip" hidden></div></div><div class="mk-row"><span class="mk-ramp"><span id="lo"></span><i></i><span id="hi"></span></span><p id="cap"></p></div>`;
    const c = box.querySelector('canvas'), tip = box.querySelector('.tip'), ST = [[51, 73, 111], [126, 147, 184], [240, 227, 190], [217, 169, 58]], ramp = t => { t = Math.max(0, Math.min(.9999, t)) * 3; const i = Math.floor(t), k = t - i; return `rgb(${ST[i].map((a, j) => Math.round(a + (ST[i + 1][j] - a) * k))})`; };
    const go = async () => {
      const q = L[l]; V[q[0]] = V[q[0]] || await J(`${D}near/S_${q[0]}.json`); const pts = N.u.map((u, i) => ({ u, i, p: pos.get(u), v: V[q[0]][i] })).filter(d => d.p && d.p[0]);
      if (!lv) P = pts.filter(d => d.v != null).map(d => ({ id: d.u, n: N.n[d.i], s: nm(N.las[N.la[d.i]]), p: d.p, v: d.v, r: 2.6 })); else { const G = {}; pts.forEach(d => { const la = N.las[N.la[d.i]], id = lv === 1 ? la : (C.names[la] || [])[2]; (G[id] = G[id] || []).push(d.p); }); P = Object.entries(G).filter(e => e[0] && hd(e[0], q[0]) != null).map(([id, a]) => ({ id, n: nm(id), s: `${a.length} secondary schools`, p: [a.reduce((x, y) => x + y[0], 0) / a.length, a.reduce((x, y) => x + y[1], 0) / a.length], v: hd(id, q[0]), r: lv === 1 ? 7.5 : 26 })); }
      const z = P.map(d => d.v).sort((a, b) => a - b), lo = z[Math.floor(z.length * (lv === 2 ? 0 : .05))], hi = z[Math.ceil(z.length * (lv === 2 ? 1 : .95)) - 1], W = c.clientWidth, H = c.clientHeight, dp = devicePixelRatio || 1; c.width = W * dp; c.height = H * dp; g = c.getContext('2d'); g.scale(dp, dp);
      const sc = Math.min(W / 5.05, H / 5.9); pr = P.map(d => [W / 2 + (d.p[1] + 1.75) * sc * .62 * 1.45, H / 2 - (d.p[0] - 52.75) * sc * 1.0, d]); g.clearRect(0, 0, W, H); pr.forEach(([x, y, d]) => { g.fillStyle = ramp((d.v - lo) / ((hi - lo) || 1)); g.beginPath(); g.arc(x, y, d.r, 0, 7); g.fill(); if (lv === 2) { g.fillStyle = (d.v - lo) / (hi - lo) > .4 ? '#0B1A2E' : '#fff'; g.font = '600 15px "Hanken Grotesk"'; g.textAlign = 'center'; g.fillText(f(q, d.v), x, y + 5); } });
      box.querySelector('#lo').textContent = f(q, lo); box.querySelector('#hi').textContent = f(q, hi); box.querySelector('#cap').textContent = `${q[2][0].toUpperCase() + q[2].slice(1)}, secondary, ${q[5]}.`;
    };
    const near = e => { const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let m = 700, k = null; for (const q of pr) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < m) { m = d; k = q; } } return k; };
    c.onpointermove = e => { const k = near(e); tip.hidden = !k; c.style.cursor = k ? 'pointer' : ''; if (!k) return; tip.innerHTML = `<b>${esc(k[2].n)}</b>${esc(k[2].s)}<br>${f(L[l], k[2].v)} ${L[l][2]}`; tip.style.left = Math.max(0, Math.min(c.clientWidth - tip.offsetWidth, k[0] - 60)) + 'px'; tip.style.top = (k[1] > 130 ? k[1] - tip.offsetHeight - 14 : k[1] + 18) + 'px'; }; c.onpointerleave = () => { tip.hidden = true; }; c.onclick = e => { const k = near(e); if (k) location.href = url(k[2].id, L[l]); };
    box.addEventListener('click', e => { const b = e.target.closest('.seg button'); if (!b) return; if (b.dataset.l) l = +b.dataset.l; else lv = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); tip.hidden = true; go(); }); await go();
  }
  if (o === '3') {
    note.innerHTML = '<p>The idea: start with one real school and the 50 most like it. Three figures, each with its 50 as dots, and one button for another school.</p>';
    const V = {}; const draw = async () => {
      const ks = [0, 1, 3].map(i => L[i]); await Promise.all(ks.map(async q => { V[q[0]] = V[q[0]] || await J(`${D}near/S_${q[0]}.json`); }));
      const strip = q => { const me = (S.v[q[0]] || [])[0], d = S.nn.map(u => V[q[0]][at.get(u)]).filter(v => v != null); if (me == null || !d.length) return ''; const lo = Math.min(me, ...d), hi = Math.max(me, ...d), X = v => 12 + (v - lo) / ((hi - lo) || 1) * 376, put = [], n = d.filter(v => v < me).length;
        d.sort((a, b) => a - b).forEach(v => { let y = 0; for (let i = 0; i < 40; i++) { y = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 6; if (put.every(p => (p[0] - X(v)) ** 2 + (p[1] - y) ** 2 >= 100)) break; } put.push([X(v), y]); });
        return `<a class="m" href="${url(S.u, q)}"><b>${f(q, me)}</b><div><span>${q[2][0].toUpperCase() + q[2].slice(1)}. ${n} of the ${d.length} similar schools with a figure ${n === 1 ? 'was' : 'were'} lower.</span><svg viewBox="0 0 400 74" aria-hidden="true">${put.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${37 + p[1]}" r="4.6" fill="#7FB3AA"/>`).join('')}<path d="M${X(me)} 25l12 12l-12 12l-12 -12z" fill="#fff" stroke="#0B1A2E" stroke-width="2"/></svg></div></a>`; };
      box.innerHTML = `<div class="mk-s"><h2><a href="/one/?p=${S.u}">${esc(S.n)}</a></h2><p>${esc(nm(S.la))}. Picked at random, beside the 50 schools most like it.</p>${ks.map(strip).join('')}<div class="mk-row"><button type="button" class="mk-again">Another school</button><p>Results 2025/26 (provisional); absence, autumn and spring terms 2025/26; pupil premium 2026-27. DfE.</p></div></div>`;
    };
    const next = async () => { do S = await pick(); while (!S.nn || !S.v.a8); await draw(); }; await next(); box.onclick = e => { if (e.target.closest('.mk-again')) next(); };
  }
})();
