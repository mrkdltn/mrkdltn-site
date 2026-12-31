/* Imagine a school (/imagine/) and England by likeness (/likeness/). Data: /assets/alike/<phase>.json (scripts/build_alike.py).
   The 50 are found here, by the published similar-schools weights, so a real school's figures give its own 50. Results never choose a school.
   No expected result is given: the page shows how far apart the results of alike schools were, and claims no cause.
   Verdigris = the 50; the midnight diamond = the school on screen; shading is one slate scale, so more or less of something is not good or bad. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), M = $('main'), IM = M.dataset.page === 'imagine', esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const memo = {}, get = ph => memo[ph] || (memo[ph] = fetch(`/assets/alike/${ph}.json`).then(r => { if (!r.ok) throw Error(ph); return r.json(); }).then(prep).catch(e => { delete memo[ph]; throw e; }));
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, pc = v => v.toFixed(1) + '%', num = v => Math.round(v).toLocaleString('en-GB');
  const FAC = {
    pa_index: { n: 'Prior attainment', d: 'Key stage 2 results of the year group before they arrived', rank: 1 }, ks1: { n: 'Prior attainment', d: 'Key stage 1 points of the year group, at seven', rank: 1 },
    dis_pct: { n: 'Disadvantaged pupils', d: 'Share of the GCSE year group', f: pc }, fsm: { n: 'Free school meals', d: 'Share of pupils eligible', f: pc },
    sensup_pct: { n: 'SEN support', d: 'Share of pupils', f: pc }, sen: { n: 'SEN support', d: 'Share of pupils', f: pc },
    ehc_pct: { n: 'Education, health and care plans', d: 'Share of pupils', f: pc }, ehc: { n: 'Education, health and care plans', d: 'Share of pupils', f: pc },
    eal_school: { n: 'English as an additional language', d: 'Share of pupils', f: pc }, eal: { n: 'English as an additional language', d: 'Share of pupils', f: pc },
    nonmob_pct: { n: 'Pupil stability', d: 'Share of the GCSE year group who joined at the usual time', f: pc }, stab: { n: 'Pupil stability', d: 'Share of Year 6 who joined at the usual time', f: pc },
    idaci_q: { n: 'Area deprivation', d: 'Where pupils live: 1 least deprived, 5 most', f: v => `fifth ${Math.round(v)}`, st: 1 }, nor: { n: 'Pupils', d: 'On roll', f: num }, pupils: { n: 'Pupils', d: 'On roll', f: num }
  };
  const ORDER = ['dis_pct', 'fsm', 'pa_index', 'ks1', 'sensup_pct', 'sen', 'ehc_pct', 'ehc', 'eal_school', 'eal', 'nor', 'pupils', 'idaci_q', 'nonmob_pct', 'stab'];
  const RES = { a8: ['Attainment 8', v => v.toFixed(1), 'ks4'], em5: ['Grade 5 or above in English and maths', pc, 'ks4'], rwm: ['Expected standard in reading, writing and maths', v => Math.round(v) + '%', 'ks2'], pa2: ['Persistent absence', pc, 'abs'] };
  let D, ph = 'S', P = -1, V = null, own = true, mk = '', L = [], trail = [], T = 0, by = 0, view = { k: 1, x: .5, y: .5 };

  function prep(o) {
    const K = o.keys.length, n = o.u.length; o.s = o.keys.map((_, k) => Math.sqrt(o.w[k]) / o.sd[k]); o.z = new Float64Array(n * K); for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) o.z[i * K + k] = o.f[k][i] * o.s[k];
    o.sort = o.f.map(a => Float64Array.from(a).sort()); o.at = new Map(o.u.map((u, i) => [u, i])); o.ord = ORDER.map(k => o.keys.indexOf(k)).filter(k => k >= 0);
    const fit = (X, Y) => { const a = X.filter(v => v != null), b = Y.filter(v => v != null), mn = l => l.reduce((p, q) => Math.min(p, q)), mx = l => l.reduce((p, q) => Math.max(p, q)), x0 = mn(a), x1 = mx(a), y0 = mn(b), y1 = mx(b); return { X, Y, x0, y0, w: x1 - x0, h: y1 - y0 }; };
    o.like = fit(o.x, o.y); o.map = fit(o.e, o.N.map(v => v == null ? null : -v)); return o;
  }
  const rank = (k, v) => { const s = D.sort[k]; let a = 0, b = s.length; while (a < b) { const m = a + b >> 1; s[m] < v ? a = m + 1 : b = m; } return a / s.length * 100; };
  const show = (k, v) => { const f = FAC[D.keys[k]]; if (!f.rank) return f.f(v); const r = Math.round(rank(k, v)); return r < 1 ? 'lowest of all' : `above ${Math.min(r, 99)}% of schools`; };
  function nearest(vals, skip, n = 50) {
    const K = D.keys.length, q = D.s.map((s, k) => vals[k] * s), d = []; for (let i = 0; i < D.u.length; i++) { if (i === skip) continue; let t = 0; for (let k = 0; k < K; k++) { const e = D.z[i * K + k] - q[k]; t += e * e; } d.push([t, i]); }
    d.sort((a, b) => a[0] - b[0] || a[1] - b[1]); return d.slice(0, n).map(a => ({ i: a[1], d: Math.sqrt(a[0]) }));
  }
  const vals = i => D.f.map(a => a[i]), la = i => D.las[D.la[i]], miles = (a, b) => D.e[a] == null || D.e[b] == null ? null : Math.hypot(D.e[a] - D.e[b], D.N[a] - D.N[b]) / 16.09344;
  const quant = (s, p) => { const x = (s.length - 1) * p, i = Math.floor(x); return s[i] + ((s[i + 1] === undefined ? s[i] : s[i + 1]) - s[i]) * (x - i); };

  /* ---- the field of dots */
  const C = $('#al-c'), cx = C.getContext('2d'); let W = 0, H = 0, raf = 0, hot = null; const tip = document.createElement('div'); tip.className = 'al-tip'; tip.hidden = true; C.parentNode.append(tip);
  const place = (F, i, pad) => { if (F.X[i] == null || F.Y[i] == null) return null; const s = Math.min((W - 2 * pad) / F.w, (H - 2 * pad) / F.h); return [(W - F.w * s) / 2 + (F.X[i] - F.x0) * s, (H - F.h * s) / 2 + (F.Y[i] - F.y0) * s]; };
  let base = null; const lay = () => { const n = D.u.length, pad = W < 500 ? 14 : 26; base = { a: new Float32Array(n * 2), b: new Float32Array(n * 2) }; for (let i = 0; i < n; i++) { const a = IM ? [0, 0] : place(D.like, i, pad), b = place(D.map, i, pad) || [NaN, NaN]; base.a.set(a || [NaN, NaN], i * 2); base.b.set(b, i * 2); } };
  const at = i => { const a = base.a, b = base.b, t = T, x = t === 0 ? a[i * 2] : t === 1 ? b[i * 2] : a[i * 2] + (b[i * 2] - a[i * 2]) * t, y = t === 0 ? a[i * 2 + 1] : t === 1 ? b[i * 2 + 1] : a[i * 2 + 1] + (b[i * 2 + 1] - a[i * 2 + 1]) * t; return [(x - view.x * W) * view.k + W / 2, (y - view.y * H) * view.k + H / 2]; };
  const NB = 14, ramp = t => `rgb(${[[201, 11], [210, 26], [222, 46]].map(([a, b]) => Math.round(a + (b - a) * t)).join()})`; let shade = null;
  const byList = () => [...D.ord.map(k => ({ t: FAC[D.keys[k]].n, a: D.f[k], f: v => show(k, v), k })), ...Object.keys(D.v).map(k => ({ t: RES[k][0], a: D.v[k], f: RES[k][1], r: k }))];
  function shades() { const q = byList()[by], s = q.a.filter(v => v != null).sort((a, b) => a - b); shade = { ...q, lo: quant(s, .03), hi: quant(s, .97) }; const r = shade.hi - shade.lo || 1; shade.b = q.a.map(v => v == null ? -1 : Math.max(0, Math.min(NB - 1, Math.floor((v - shade.lo) / r * NB)))); }
  function paint(g = cx, big) {
    raf = 0; g.clearRect(0, 0, W, H); const n = D.u.length, r0 = (n > 6000 ? 1.35 : 2.1) * (W < 500 ? .8 : 1) * Math.pow(view.k, .55), sel = L.length > 0, in50 = new Set(L.map(q => q.i)), pts = []; const groups = Array.from({ length: NB + 1 }, () => new Path2D());
    for (let i = 0; i < n; i++) { const [x, y] = at(i); if (!(x > -9 && x < W + 9 && y > -9 && y < H + 9)) continue; pts.push([x, y, i]); if (in50.has(i) || i === P && own) continue; const b = IM ? 0 : shade.b[i] < 0 ? NB : shade.b[i], p = groups[b]; p.moveTo(x + r0, y); p.arc(x, y, r0, 0, 7); }
    g.globalAlpha = sel && !IM ? .42 : 1; groups.forEach((p, b) => { g.fillStyle = IM ? '#C3CCD9' : b === NB ? '#E6E9EE' : ramp(b / (NB - 1)); g.fill(p); }); g.globalAlpha = 1;
    if (!IM && trail.length > 1) { g.strokeStyle = '#C9A24B'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); trail.forEach((i, j) => { const [x, y] = at(i); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
    const R = Math.max(W < 500 ? 3.4 : 4.6, r0 * 1.5); for (const q of L) { const [x, y] = at(q.i); if (isNaN(x)) continue; g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#2F6F66'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke(); }
    if (P >= 0 && own) { const [x, y] = at(P), z = R * 2; if (!isNaN(x)) { g.beginPath(); g.moveTo(x, y - z); g.lineTo(x + z, y); g.lineTo(x, y + z); g.lineTo(x - z, y); g.closePath(); g.fillStyle = '#0B1A2E'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } }
    if (!IM && T === 0 && view.k < 1.6 && !(sel && W < 500)) { const put = []; g.font = `600 ${W < 500 ? 13 : 16}px "Hanken Grotesk",Arial,sans-serif`; g.textAlign = 'center'; for (const [i, t] of marks()) { let [x, y] = at(i); const w = g.measureText(t).width / 2 + 5; x = Math.max(w, Math.min(W - w, x)); if (!big && y < 56 && x + w > W - 210) y = 72; if (put.some(p => Math.abs(p[0] - x) < p[2] + w && Math.abs(p[1] - y) < 22)) continue; put.push([x, y, w]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.93)'; g.strokeText(t, x, y + 5); g.fillStyle = '#0B1A2E'; g.fillText(t, x, y + 5); } }
    if (g === cx) hot = pts;
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(() => paint()); };
  /* names for parts of the map: where the 3% of schools highest (or lowest) on a factor gather, put on the one nearest all the others */
  function marks() {
    if (D.marks) return D.marks; const o = [], mid = l => { const s = l.length > 150 ? l.filter((_, i) => i % Math.ceil(l.length / 150) === 0) : l; return s.map(i => [s.reduce((t, j) => t + Math.hypot(D.x[i] - D.x[j], D.y[i] - D.y[j]), 0), i]).sort((a, b) => a[0] - b[0])[0][1]; };
    const top = (k, up) => D.u.map((_, i) => i).sort((a, b) => (D.f[k][b] - D.f[k][a]) * (up ? 1 : -1)).slice(0, Math.round(D.u.length * .03)), key = (...n) => D.keys.findIndex(k => n.includes(k));
    const add = (l, t) => o.push([mid(l), t, l]), F = (up, t, ...n) => add(top(key(...n), up), t);
    if (D.sel.length) add(D.sel, 'Grammar schools'); F(1, ph === 'S' ? 'Most disadvantaged pupils' : 'Most free school meals', 'dis_pct', 'fsm'); F(1, 'Most EAL', 'eal_school', 'eal'); F(1, 'Most EHC plans', 'ehc_pct', 'ehc'); F(1, 'Most SEN support', 'sensup_pct', 'sen'); F(0, 'Most pupils joining late', 'nonmob_pct', 'stab'); F(0, 'Lowest prior attainment', 'pa_index', 'ks1'); F(1, 'Largest', 'nor', 'pupils'); F(0, 'Smallest', 'nor', 'pupils');
    if (!D.sel.length) F(1, 'Highest prior attainment', 'ks1'); const S = D.u.map((_, i) => i).filter(i => i % 9 === 0), from = (i, l) => l.reduce((t, j) => t + Math.hypot(D.x[i] - D.x[j], D.y[i] - D.y[j]), 0) / l.length, all = from(mid(S), S); return D.marks = o.filter(q => q[2].length && from(q[0], q[2]) < all * .62);          /* a label only where they do gather */
  }
  let anim = 0; function move(to, ms = 1300) {
    cancelAnimationFrame(anim); const v0 = { ...view }, t0 = T, v1 = to.v || v0, t1 = to.t == null ? T : to.t, set = e => { view = { k: v0.k + (v1.k - v0.k) * e, x: v0.x + (v1.x - v0.x) * e, y: v0.y + (v1.y - v0.y) * e }; T = e === 1 ? t1 : t0 + (t1 - t0) * e; C.classList.toggle('in', view.k > 1.05); paint(); };
    if (still || document.hidden) return set(1); const s = performance.now(), step = n => { const q = Math.min(1, Math.max(0, (n - s) / ms)); set(q === 1 ? 1 : q < .5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2); if (q < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step);
  }
  const clampV = v => ({ k: v.k, x: Math.max(0, Math.min(1, v.x)), y: Math.max(0, Math.min(1, v.y)) }), ALL = { k: 1, x: .5, y: .5 };
  /* where to look so that the school and most of its 50 are in sight */
  const look = t => { if (P < 0) return ALL; const B = t ? base.b : base.a, x = B[P * 2], y = B[P * 2 + 1]; return isNaN(x) ? ALL : clampV({ k: t ? 1 : W < 500 ? 2.2 : 2.6, x: t ? .5 : x / W, y: t ? .5 : y / H }); };
  const size = () => { const r = C.getBoundingClientRect(), z = Math.min(3, devicePixelRatio || 1); W = r.width; H = r.height; C.width = Math.round(W * z); C.height = Math.round(H * z); cx.setTransform(z, 0, 0, z, 0, 0); lay(); paint(); };
  const hit = (x, y, far) => { let b = null, m = far * far; for (const p of hot || []) { let d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (IM && !L.some(q => q.i === p[2])) continue; if (d < m) { m = d; b = p; } } return b; };
  const say = p => { if (!p) { tip.hidden = true; return; } const i = p[2]; tip.innerHTML = `${esc(D.n[i])}<small>${esc(la(i)[0])}${IM || !shade ? '' : `<br>${esc(shade.t)}: ${shade.a[i] == null ? 'no figure' : esc(shade.f(shade.a[i]))}`}</small>`; tip.hidden = false; const o = C.offsetLeft, w = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(o + W - w, o + p[0] - w / 2)) + 'px'; tip.style.top = C.offsetTop + (p[1] < 80 ? p[1] + 14 : p[1] - tip.offsetHeight - 12) + 'px'; };
  let drag = null; C.addEventListener('pointerdown', e => { drag = { x: e.offsetX, y: e.offsetY, v: { ...view }, far: 0, id: e.pointerId }; });
  C.addEventListener('pointermove', e => { if (drag) { const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (view.k > 1.05 && drag.far > 5) { try { C.setPointerCapture(e.pointerId); } catch (_) { /* already gone */ } cancelAnimationFrame(anim); const nx = drag.v.x - dx / W / view.k, ny = drag.v.y - dy / H / view.k; view = clampV({ k: view.k, x: nx, y: ny }); if (nx < 0 || nx > 1 || ny < 0 || ny > 1) document.dispatchEvent(new CustomEvent('md-way', { detail: 'edge' })); tip.hidden = true; ask(); } return; } if (e.pointerType === 'mouse') say(hit(e.offsetX, e.offsetY, 12)); });
  C.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.far > 6) return; const p = hit(e.offsetX, e.offsetY, e.pointerType === 'mouse' ? 12 : 22); if (!p) { tip.hidden = true; return; } if (IM) say(p); else { tip.hidden = true; choose(p[2]); } });
  C.addEventListener('pointercancel', () => { drag = null; }); C.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') tip.hidden = true; });
  C.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.offsetX, e.offsetY, 1); }, { passive: false });
  const zoom = (f, x = W / 2, y = H / 2, now) => { const k = Math.max(1, Math.min(14, view.k * f)), wx = view.x + (x - W / 2) / W / view.k, wy = view.y + (y - H / 2) / H / view.k, v = k === 1 ? ALL : clampV({ k, x: wx - (x - W / 2) / W / k, y: wy - (y - H / 2) / H / k }); tip.hidden = true; if (now) { view = v; C.classList.toggle('in', k > 1.05); ask(); } else move({ v }, 420); };

  /* ---- imagine a school */
  const range = k => { const s = D.sort[k], f = FAC[D.keys[k]]; if (f.st) return [1, 5, 1]; const a = quant(s, .005), b = quant(s, .995); return f.f === pc && a < 12 ? [0, Math.ceil(b), .1] : f.rank ? [Math.floor(a * 10) / 10, Math.ceil(b * 10) / 10, .1] : [Math.floor(a), Math.ceil(b), f.f === num ? 5 : .1]; };
  function sliders() {
    $('#al-sl').innerHTML = D.ord.map(k => { const f = FAC[D.keys[k]], [a, b, s] = range(k), m = D.mean[k]; return `<div class="al-sl"><label for="al-f${k}">${f.n}<output id="al-o${k}" for="al-f${k}"></output></label><div class="tr"><input type="range" id="al-f${k}" data-f="${k}" min="${a}" max="${b}" step="${s}" aria-describedby="al-d${k}"><i class="av" style="left:calc(8px + (100% - 16px) * ${((m - a) / (b - a)).toFixed(4)})"></i></div><small id="al-d${k}">${f.d}. Average school: ${f.rank ? show(k, m) : f.st ? 'fifth ' + m.toFixed(1) : f.f(m)}</small></div>`; }).join(''); put();
  }
  const put = () => D.keys.forEach((_, k) => { const r = $('#al-f' + k), o = $('#al-o' + k), t = show(k, V[k]); if (document.activeElement !== r || +r.value !== V[k]) r.value = V[k]; r.setAttribute('aria-valuetext', t); o.textContent = t; });
  const swarm = (d, w, all, en, md, F) => {
    const R = w < 500 ? 5 : 7.5, lo = Math.min(quant(all, .002), d[0].v), hi = Math.max(quant(all, .998), d[d.length - 1].v), X = v => R + 4 + (v - lo) / (hi - lo || 1) * (w - 2 * R - 8), done = [];
    for (const q of d) { const x = X(q.v); let y = 0; for (let n = 0; n < 60; n++) { y = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * R * .9; if (done.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 >= (2 * R + 1) ** 2)) break; } done.push({ x, y, q }); }
    const up = Math.max(R * 4, ...done.map(p => Math.abs(p.y) + R)) + 6, c = up + 24, nb = 44, h = new Array(nb).fill(0); all.forEach(v => { const b = Math.floor((v - lo) / (hi - lo) * nb); if (b >= 0 && b < nb) h[b]++; }); const mx = Math.max(...h), bh = 54, y0 = c + up + 24 + bh;
    const an = x => x < w * .2 ? 'start' : x > w * .8 ? 'end' : 'middle';
    return `<svg viewBox="0 0 ${w} ${(y0 + 26).toFixed(0)}" role="img" aria-label="The 50 as dots from ${F(d[0].v)} to ${F(d[d.length - 1].v)}, above the spread of every school">${h.map((v, i) => `<rect x="${(X(lo + (hi - lo) * i / nb) + .5).toFixed(1)}" y="${(y0 - v / mx * bh).toFixed(1)}" width="${((w - 2 * R - 8) / nb - 1).toFixed(1)}" height="${(v / mx * bh).toFixed(1)}" fill="#C3CCD9"/>`).join('')}<path d="M4 ${c}H${w - 4}" stroke="#C4CBD6"/>${en == null ? '' : `<path d="M${X(en)} ${c - up}V${y0}" stroke="#55627A" stroke-width="2"/><text x="${X(en)}" y="14" text-anchor="${an(X(en))}">England ${F(en)}</text>`}<path d="M${X(md)} ${c - up}V${c + up}" stroke="#2F6F66" stroke-width="2.5" stroke-dasharray="5 4"/><text x="${X(md)}" y="${c + up + 16}" text-anchor="${an(X(md))}" paint-order="stroke" stroke="#fff" stroke-width="8">Middle of the 50: ${F(md)}</text>${done.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${(c + p.y).toFixed(1)}" r="${R}" fill="#2F6F66" stroke="#fff"><title>${esc(D.n[p.q.i])}: ${F(p.q.v)}</title></circle>`).join('')}<text x="4" y="${y0 + 19}">Every ${ph === 'S' ? 'secondary' : 'primary'} school matched here</text></svg>`;
  };
  function results() {
    const [t, F] = RES[mk], d = L.map(q => ({ i: q.i, v: D.v[mk][q.i] })).filter(q => q.v != null).sort((a, b) => a.v - b.v), all = D.v[mk].filter(v => v != null).sort((a, b) => a - b), box = $('#al-strip');
    $('#al-ms').innerHTML = Object.keys(D.v).map(k => `<button type="button" data-m="${k}" aria-pressed="${k === mk}">${RES[k][0]}</button>`).join(''); if (d.length < 3) { $('#al-say').textContent = 'Too few of these schools have a figure'; box.innerHTML = ''; return; }
    const v = d.map(q => q.v), md = quant(v, .5); $('#al-say').textContent = `The ${d.length} schools most like it ran from ${F(v[0])} to ${F(v[v.length - 1])}`;
    $('#al-live').innerHTML = `<b>${F(v[0])} to ${F(v[v.length - 1])}</b> ${esc(t)}, lowest to highest of the ${d.length}. <a href="#al-res" data-res>See them all</a>`;
    box.innerHTML = swarm(d, Math.min(1080, Math.max(330, box.clientWidth)), all, D.en[mk], md, F);
    $('#al-txt').textContent = `${t}. The middle half of these ${d.length} schools were between ${F(quant(v, .25))} and ${F(quant(v, .75))}; across England’s ${ph === 'S' ? 'secondary' : 'primary'} schools the middle half were between ${F(quant(all, .25))} and ${F(quant(all, .75))}. This is what schools with pupils like these did, not a forecast or a target for any one school.`;
    $('#al-list').innerHTML = `<div class="al-x"><table><thead><tr><th scope="col">School, most alike first</th><th scope="col">Local authority</th><th scope="col" class="n">${t}</th></tr></thead><tbody>${L.map(q => `<tr><td>${link(q.i)}</td><td>${esc(la(q.i)[0])}</td><td class="n">${D.v[mk][q.i] == null ? '–' : F(D.v[mk][q.i])}</td></tr>`).join('')}</tbody></table></div>`;
  }
  const link = i => D.pg.includes(D.u[i]) ? esc(D.n[i]) : `<a href="/one/?p=${D.u[i]}">${esc(D.n[i])}</a>`;
  /* how close real schools' own 50 usually are, from 200 of them spread through the list */
  const usual = () => D.usual || (D.usual = Array.from({ length: 200 }, (_, j) => { const i = Math.floor((j + .5) * D.u.length / 200), l = nearest(vals(i), i); return l.reduce((a, q) => a + q.d, 0) / l.length; }).sort((a, b) => a - b));
  let slow = 0; function found() {
    own = P >= 0 && V.every((v, k) => v === D.f[k][P]); L = nearest(V, own ? P : -1); paint(); put(); $('#al-from').textContent = P < 0 ? 'Starting from the average school. Move anything.' : own ? `These are the pupils of ${D.n[P]}, ${la(P)[0]}. Move anything.` : `Started from ${D.n[P]}, and changed.`;
    const rg = new Set(L.map(q => la(q.i)[1])).size; $('#al-key').innerHTML = `<span><i style="background:#2F6F66"></i>The 50 most like it, in ${rg === 1 ? 'one region' : rg + ' regions'}</span>${own ? `<span><i class="me"></i>${esc(D.n[P])}</span>` : ''}`; C.setAttribute('aria-label', `Map of England with the 50 schools most like this one picked out, in ${rg} regions. They are listed under the chart below.`);
    clearTimeout(slow); slow = setTimeout(() => { results(); const m = L.reduce((a, q) => a + q.d, 0) / L.length, u = usual(); $('#al-odd').textContent = m > u[189] ? 'Few schools are like this one: even its closest 50 differ from it more than most schools’ closest 50 do.' : ''; keep(); }, 140);
  }

  /* ---- England by likeness */
  function legend() { const e = (t, c) => `<span><i ${c}></i>${t}</span>`; $('#al-key').innerHTML = `<span>${esc(shade.t)}: ${esc(shade.f(shade.lo))}<i class="r" style="background:linear-gradient(90deg,${ramp(0)},${ramp(1)})"></i>${esc(shade.f(shade.hi))}</span>${P < 0 ? '' : e(esc(D.n[P]), 'class="me"') + e('Its 50 most alike', 'style="background:#2F6F66"')}${trail.length > 1 ? e('Your journey', 'style="background:#C9A24B;height:3px;width:22px;border-radius:0"') : ''}`; }
  function card() {
    const b = $('#al-card'); if (P < 0) { b.innerHTML = `<h2>Find a school</h2><p>Each dot is a school. Search for one, tap a dot, or start anywhere.</p><button type="button" class="al-fly" data-rand>Start somewhere at random</button><p>Then switch to “On the map” and watch its likeness scatter across England.</p>`; return; }
    const far = L.map(q => [miles(P, q.i), q.i]).filter(q => q[0] != null).sort((a, z) => z[0] - a[0])[0], rg = new Set(L.map(q => la(q.i)[1])).size, same = L.filter(q => D.la[q.i] === D.la[P]).length, nx = L.find(q => !trail.includes(q.i)), dm = nx && miles(P, nx.i), dist = m => m == null ? '' : m < 1.5 ? 'about a mile away' : `${Math.round(m)} miles away`;
    b.innerHTML = `<h2>${esc(D.n[P])}</h2><p>${esc(la(P)[0])}. The 50 schools most like it are in ${rg === 1 ? 'one region' : rg + ' regions'}${same ? `, ${same} of them in ${esc(la(P)[0])}` : `, none of them in ${esc(la(P)[0])}`}.${far ? ` The furthest is ${esc(D.n[far[1]])}, ${esc(la(far[1])[0])}, ${dist(far[0])}.` : ''}</p>${nx ? `<button type="button" class="al-fly" data-go="${nx.i}">Fly to ${trail.length > 1 && L[0].i !== nx.i ? 'the most alike you have not seen' : 'the school most like it'}<small>${esc(D.n[nx.i])}, ${esc(la(nx.i)[0])}${dm == null ? '' : ', ' + dist(dm)}</small></button>` : ''}${trail.length > 1 ? `<ol class="al-trail" aria-label="Your journey">${trail.map((i, j) => j === trail.length - 1 ? `<li>${esc(D.n[i])}</li>` : `<li><button type="button" data-back="${j}">${esc(D.n[i])}</button></li>`).join('')}</ol>` : ''}<table><thead><tr><th scope="col">Its pupils</th><th scope="col" class="n">Here</th><th scope="col" class="n">Middle of its 50</th></tr></thead><tbody>${D.ord.map(k => { const m = quant(L.map(q => D.f[k][q.i]).sort((a, z) => a - z), .5), s = v => FAC[D.keys[k]].rank ? show(k, v).replace(' of schools', '') : show(k, v); return `<tr><th scope="row">${FAC[D.keys[k]].n}</th><td class="n">${s(D.f[k][P])}</td><td class="n">${s(m)}</td></tr>`; }).join('')}</tbody></table><p></p><p class="al-links">${D.pg.includes(D.u[P]) ? '' : `<a href="/one/?p=${D.u[P]}">Open this school</a>`}<a href="/imagine/#p=${D.u[P]}">Change its pupils</a></p><details class="al-fold"><summary>Its 50 most alike</summary><div class="al-x"><table><thead><tr><th scope="col">School, most alike first</th><th scope="col">Local authority</th></tr></thead><tbody>${L.map(q => `<tr><td><button type="button" class="al-s" data-go="${q.i}">${esc(D.n[q.i])}</button></td><td>${esc(la(q.i)[0])}</td></tr>`).join('')}</tbody></table></div></details>`;
  }
  function choose(i, way) {
    P = i; own = true; V = vals(i); if (IM) { found(); return; } L = nearest(V, i); if (way === 'back') trail = trail.slice(0, trail.indexOf(i) + 1); else if (way === 'go') { trail = trail.filter(q => q !== i); trail.push(i); trail = trail.slice(-12); } else trail = [i];
    card(); legend(); C.setAttribute('aria-label', `Every school as a dot, with ${D.n[i]} and its 50 most alike picked out.`); move({ v: look(T >= .5 ? 1 : 0) }); keep();
  }

  /* ---- both pages */
  function keep() { const h = P >= 0 && own ? `p=${D.u[P]}` : IM && V ? `${ph}=${V.map(v => +v.toFixed(2)).join('_')}` : ph === 'P' ? 'P' : ''; history.replaceState(null, '', location.pathname + (h ? '#' + h : '')); }
  const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function dress() {
    document.querySelectorAll('[data-ph]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ph === ph)); const F = D.ord.map(k => FAC[D.keys[k]].n.toLowerCase().replace('sen ', 'SEN ').replace('english', 'English').replace(/^pupils$/, 'number of pupils')), s = D.src;
    $('#al-how').textContent = `Each school is set against every other on ${F.length === 8 ? 'eight' : 'seven'} things about its pupils: ${F.slice(0, -1).join(', ')} and ${F[F.length - 1]}. Prior attainment counts for most, then ${ph === 'S' ? 'disadvantaged pupils' : 'free school meals'}. The 50 with the smallest weighted differences are the 50 most like it. ${num(D.u.length)} mainstream ${ph === 'S' ? 'secondary' : 'primary'} schools are included.`;
    $('#al-out').textContent = ph === 'S' ? 'One thing in the official model, how many young people in the area go on to university, has no public figure for each school' : 'Two things in the official model, area deprivation and how many young people in the area go on to university, have no public figure for each primary school';
    $('#al-src').textContent = `Sources: DfE, ${s.ks4 || s.ks2}; DfE, Schools, pupils and their characteristics, January 2026; DfE, ${s.sen}; DfE, ${s.abs}, autumn and spring terms, 2025/26. Weights: DfE and Ofsted, similar schools technical note.`;
    if (IM) { mk = D.v[mk] ? mk : Object.keys(D.v)[0]; sliders(); return; }
    by = Math.min(by, byList().length - 1); $('#al-by').innerHTML = byList().map((q, i) => `<option value="${i}"${i === by ? ' selected' : ''}>${esc(q.t)}</option>`).join(''); shades(); const a = D.about;
    $('#al-read').textContent = `Up and down, left and right have no fixed meaning: only nearness counts. The map is turned so that prior attainment is generally higher towards the top and ${ph === 'S' ? 'disadvantage' : 'eligibility for free school meals'} generally higher towards the right. A flat map cannot keep every likeness: on average ${Math.round(a.in50 * 50)} of a school’s 50 most alike are among its nearest 50 here, and ${Math.round(a.in3 * 50)} are among its nearest ${num(a.k3)}. The 50 picked out are always the true ones, wherever they fall. Labels mark where the schools highest or lowest on one thing gather. Darker means more, not better or worse.`;
  }
  async function start(p, i) { D = await get(p); if (p !== ph) by = 0; ph = p; P = -1; L = []; trail = []; view = { ...ALL }; T = IM ? 1 : T; V = D.mean.slice(); dress(); size(); if (i != null) choose(i); else if (IM) found(); else { card(); legend(); keep(); } }
  async function open() {
    const h = decodeURIComponent(location.hash.slice(1)); let m;
    if ((m = /^p=(\d{6})$/.exec(h))) for (const p of ['S', 'P']) { const d = await get(p); if (d.at.has(+m[1])) return start(p, d.at.get(+m[1])); }
    if (IM && (m = /^([SP])=([\d._-]+)$/.exec(h))) { const v = m[2].split('_').map(Number); await start(m[1]); if (v.length === V.length && v.every((x, k) => isFinite(x) && x >= D.sort[k][0] && x <= D.sort[k][D.u.length - 1])) { V = v; found(); } return; }
    return start(h === 'P' ? 'P' : 'S');
  }
  const rand = () => choose(Math.floor(Math.random() * D.u.length));
  document.addEventListener('click', e => {
    if (e.target.closest('[data-res]')) { e.preventDefault(); $('#al-res').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); $('#al-say').focus({ preventScroll: true }); return; }
    const b = e.target.closest('.th button'), a = e.target.closest('#th-find-r a'); if (a) { e.preventDefault(); shut(); I.value = ''; choose(+a.dataset.i); return; } if (!e.target.closest('.th-find')) shut(); if (!b || !D) return; const d = b.dataset;
    if (d.ph && d.ph !== ph) start(d.ph); else if (d.z) d.z === 'all' ? move({ v: ALL }, 500) : zoom(d.z === 'in' ? 1.7 : 1 / 1.7); else if (d.m) { mk = d.m; results(); $(`[data-m=${mk}]`).focus(); }
    else if (b.id === 'al-rand' || 'rand' in d) rand(); else if (b.id === 'al-avg') { P = -1; V = D.mean.slice(); found(); } else if (d.go) { choose(+d.go, 'go'); const n = $('.al-fly'); if (n) n.focus({ preventScroll: true }); } else if (d.back) choose(trail[+d.back], 'back');
    else if (d.t) { document.querySelectorAll('[data-t]').forEach(q => q.setAttribute('aria-pressed', q === b)); move({ t: +d.t, v: look(+d.t) }, 1700); }
  });
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.f; if (k == null || !D) return; V = V.map(v => +v.toFixed(2)); V[k] = +e.target.value; found(); });
  if (!IM) $('#al-by').addEventListener('change', e => { by = +e.target.value; shades(); legend(); paint(); });
  addEventListener('hashchange', () => open().catch(fail)); let wide = 0; new ResizeObserver(() => { const r = C.getBoundingClientRect(), z = r.width + 'x' + r.height; if (z !== wide && base) { wide = z; size(); if (IM && L.length) results(); } }).observe(C);
  const I = $('#al-i'), box = $('#th-find-r'); let sel = -1; const shut = () => { box.hidden = true; sel = -1; I.setAttribute('aria-expanded', 'false'); };
  I.addEventListener('input', () => {
    const f = words(I.value), w = f.split(' ').filter(Boolean); if (!w.length || !D) return shut(); if (!D.wd) D.wd = D.n.map((n, i) => ' ' + words(n + ' ' + la(i)[0])); const l = []; D.wd.forEach((t, i) => { if (w.every(x => t.includes(' ' + x)) || String(D.u[i]) === f) l.push(i); });
    l.sort((a, b) => D.wd[b].startsWith(' ' + f) - D.wd[a].startsWith(' ' + f) || D.n[a].localeCompare(D.n[b])); box.innerHTML = l.slice(0, 12).map(i => `<a role="option" href="#p=${D.u[i]}" data-i="${i}">${esc(D.n[i])}<small>${esc(la(i)[0])}</small></a>`).join('') || `<p>No ${ph === 'S' ? 'secondary' : 'primary'} school by that name here. Try the other phase.</p>`; box.hidden = false; sel = -1; I.setAttribute('aria-expanded', 'true');
  });
  I.addEventListener('keydown', e => { const o = [...box.querySelectorAll('a')]; if (e.key === 'Escape') return shut(); if (box.hidden || !o.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; o.forEach((x, i) => x.classList.toggle('at', i === sel)); o[sel].scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); (o[sel] || o[0]).click(); } });

  /* the view on screen as a 16:9 picture, with its source */
  async function slide() {
    if (!D) return; await document.fonts.ready; const c = document.createElement('canvas'), x = c.getContext('2d'), F = (z, w, f) => { x.font = `${w} ${z}px "${f || 'Hanken Grotesk'}",Arial,sans-serif`; }; c.width = 1920; c.height = 1080; x.fillStyle = '#fff'; x.fillRect(0, 0, 1920, 1080);
    const wrap = (t, X, Y, w, h) => { let l = ''; for (const q of t.split(' ')) { if (l && x.measureText(l + ' ' + q).width > w) { x.fillText(l, X, Y); Y += h; l = q; } else l = l ? l + ' ' + q : q; } x.fillText(l, X, Y); return Y; };
    const s = Math.min(1050 / W, 960 / H), z = document.createElement('canvas'); z.width = W * s * 2; z.height = H * s * 2; const g = z.getContext('2d'); g.scale(s * 2, s * 2); const v = view; if (!IM) { view = T >= .5 || P < 0 ? ALL : view; } paint(g, 1); view = v; x.drawImage(z, 1870 - W * s, (1000 - H * s) / 2 + 20, W * s, H * s);
    x.fillStyle = '#0B1A2E'; F(58, 600, 'Hanken Display'); let Y = wrap(IM ? $('#al-say').textContent : P < 0 ? 'Every school, placed by who its pupils are' : `${D.n[P]} and the 50 schools most like it`, 80, 130, 740, 64) + 60; x.fillStyle = '#33405A'; F(28, 500);
    if (IM) { Y = wrap($('#al-txt').textContent, 80, Y, 740, 38) + 60; F(24, 500); D.ord.forEach(k => { x.fillStyle = '#55627A'; x.fillText(FAC[D.keys[k]].n, 80, Y); x.fillStyle = '#0B1A2E'; x.textAlign = 'right'; x.fillText(show(k, V[k]), 820, Y); x.textAlign = 'left'; Y += 38; }); }
    else { const p = $('#al-card p'); Y = wrap(P < 0 ? $('#al-sub').textContent : p.textContent, 80, Y, 740, 38) + 60; F(24, 500); wrap(`Shaded by ${shade.t}: ${shade.f(shade.lo)} (pale) to ${shade.f(shade.hi)} (dark).`, 80, Y, 740, 34); }
    x.fillStyle = '#55627A'; F(20, 500); wrap($('#al-src').textContent.replace(/; DfE, [^;]*autumn and spring terms, 2025\/26/, m => IM && mk === 'pa2' || !IM && shade.r === 'pa2' ? m : ''), 80, 968, 880, 26); x.textAlign = 'right'; F(24, 500); x.fillText('mrkdltn.com' + location.pathname.replace(/\/$/, ''), 1840, 1030);
    const l = document.createElement('a'); l.download = `${IM ? 'imagine-a-school' : 'england-by-likeness'}${P >= 0 ? '-' + words(D.n[P]).replace(/ /g, '-') : ''}.png`; l.href = c.toDataURL('image/png'); l.click();
  }
  const fail = () => { $('#al-sub').textContent = 'The schools did not load. Please reload the page.'; };
  if (window.MDactions) MDactions.row($('#al-act'), { dark: true, slide: { run: slide } });
  document.fonts.ready.then(() => { if (D && base) paint(); });
  window.MDalike = { state: () => ({ ph, u: P < 0 ? null : D.u[P], own, V, L: L.map(q => D.u[q.i]), T, view }) }; open().catch(fail);
})();
