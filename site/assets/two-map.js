/* The map on /two/: tap a neighbourhood to put a child there. Drawn on a canvas from ONS outlines (assets/home/two/map.json, units of
   50 m on the National Grid); nothing is asked of any map service and the spot tapped never leaves the page.
   TWmap(host, data, pick) returns {set(A, B), next('a'|'b')}; pick(code) is called with the neighbourhood tapped. */
window.TWmap = function (host, D, pick) {
  'use strict';
  const INK = {a: '#F5F1E8', b: '#C9A24B'}, U = 50, X = 13300, G = [], land = new Path2D(), at = {};      // y runs down: X - northing
  D.g.forEach((rs, i) => { const p = new Path2D(), pts = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    rs.forEach((r) => { let x = r[0], y = r[1]; const q = [[x, X - y]]; for (let j = 2; j < r.length; j += 2) { x += r[j]; y += r[j + 1]; q.push([x, X - y]); }
      q.forEach((c, j) => { p[j ? 'lineTo' : 'moveTo'](c[0], c[1]); x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); }); p.closePath(); pts.push(q); });
    land.addPath(p); const g = {c: 'E02' + String(D.c[i]).padStart(6, '0'), p: p, r: pts, x0: x0, y0: y0, x1: x1, y1: y1, t: D.n[i], mx: (x0 + x1) / 2, my: (y0 + y1) / 2}; at[g.c] = g; G.push(g); });
  host.textContent = ''; const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), tip = document.createElement('p'), zs = document.createElement('div'), fs = document.createElement('div');
  cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Map of England. Arrow keys move, plus and minus zoom, Enter puts the child at the cross in the middle.'); tip.setAttribute('aria-live', 'polite'); fs.className = 'z';
  const btn = (box, t, l, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (l) b.setAttribute('aria-label', l); b.addEventListener('click', f); box.appendChild(b); };
  btn(zs, '+', 'Zoom in', () => zoom(2)); btn(zs, '−', 'Zoom out', () => zoom(.5)); btn(fs, 'Both children', '', () => { fit(); draw(); }); btn(fs, 'All England', '', () => { all(); draw(); });
  host.append(cv, tip, zs, fs);
  let W = 0, H = 0, k = .1, cx = 0, cy = 0, P = null, cur = 'a', pin = {}, asked = 0, keys = false;
  const sx = (x) => (x - cx) * k + W / 2, sy = (y) => (y - cy) * k + H / 2, wx = (p) => (p - W / 2) / k + cx, wy = (p) => (p - H / 2) / k + cy;
  const ext = G.reduce((e, g) => [Math.min(e[0], g.x0), Math.min(e[1], g.y0), Math.max(e[2], g.x1), Math.max(e[3], g.y1)], [1e9, 1e9, -1e9, -1e9]);
  const kAll = () => Math.min(W / (ext[2] - ext[0]), H / (ext[3] - ext[1])) * .94, clamp = () => { k = Math.max(kAll(), Math.min(k, 1.6)); cx = Math.max(ext[0], Math.min(ext[2], cx)); cy = Math.max(ext[1], Math.min(ext[3], cy)); };
  function all() { k = kAll(); cx = (ext[0] + ext[2]) / 2; cy = (ext[1] + ext[3]) / 2; }
  function fit() { const a = pin.a, b = pin.b; if (!a || !b) { all(); return; } cx = (a[0] + b[0]) / 2; cy = (a[1] + b[1]) / 2 - 6; k = Math.min((W - 120) / (Math.abs(a[0] - b[0]) + 70), (H - 190) / (Math.abs(a[1] - b[1]) + 50)); clamp(); }
  function zoom(f, px, py) { px = px === undefined ? W / 2 : px; py = py === undefined ? H / 2 : py; const x = wx(px), y = wy(py); k *= f; clamp(); cx = x - (px - W / 2) / k; cy = y - (py - H / 2) / k; clamp(); draw(); }
  function kid(p, c) { const x = sx(p[0]), y = sy(p[1]), r = 17; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y - 17); ctx.arc(x, y - 30, r, 2.3, .84); ctx.closePath(); ctx.fillStyle = INK[c]; ctx.strokeStyle = '#0B1A2E'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0B1A2E'; ctx.beginPath(); ctx.arc(x, y - 36, 4.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 7, y - 20); ctx.lineTo(x - 7, y - 24); ctx.ellipse(x, y - 24, 7, 6.2, 0, Math.PI, 0); ctx.lineTo(x + 7, y - 20); ctx.closePath(); ctx.fill(); }
  function paint() { asked = 0; const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H); const a = wx(0), b = wy(0), c = wx(W), e = wy(H), near = k > .09;
    ctx.save(); ctx.translate(W / 2 - cx * k, H / 2 - cy * k); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.fillStyle = ctx.strokeStyle = '#2A4162'; ctx.lineWidth = .8 / k;
    if (!near) { ctx.fill(land); ctx.stroke(land); } else { const V = G.filter((g) => g.x1 > a && g.x0 < c && g.y1 > b && g.y0 < e); V.forEach((g) => { ctx.fill(g.p); }); ctx.strokeStyle = '#0F2340'; ctx.lineWidth = (k > .3 ? 1.3 : .6) / k; V.forEach((g) => ctx.stroke(g.p)); }
    if (P) ['a', 'b'].forEach((x) => { const g = at[P[x].c]; ctx.globalAlpha = .34; ctx.fillStyle = INK[x]; ctx.fill(g.p); ctx.globalAlpha = 1; ctx.strokeStyle = INK[x]; ctx.lineWidth = 1.6 / k; ctx.stroke(g.p); }); ctx.restore();
    if (P && k > .16) ['a', 'b'].forEach((x) => { ctx.fillStyle = INK[x]; ctx.strokeStyle = '#0B1A2E'; ctx.lineWidth = 1; P[x].s.sch.concat(P[x].p.sch).forEach((s) => { const u = sx(s[2] / U), v = sy(X - s[3] / U); ctx.fillRect(u - 3.5, v - 3.5, 7, 7); ctx.strokeRect(u - 3.5, v - 3.5, 7, 7); }); });
    // names: the largest places first, as many as fit without touching
    const box = [], hit = (q) => box.some((o) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1]); box.push([W - 60, 0, W, 112], [0, H - 62, 250, H], [0, 0, tip.offsetWidth + 14, tip.offsetHeight + 14]);
    ['a', 'b'].forEach((x) => { if (pin[x]) { const u = sx(pin[x][0]), v = sy(pin[x][1]); box.push([u - 20, v - 50, u + 20, v + 4]); } });
    let n = 0; const max = Math.round(W * H / 11000); ctx.textAlign = 'center'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#1B2F4D';
    for (const t of D.t) { if (n >= max) break; const y = X - t[2]; if (t[1] < a || t[1] > c || y < b || y > e) continue; const big = t[3] > 4000; ctx.font = (big ? '600 15px ' : '500 13px ') + '"Hanken Grotesk",system-ui,sans-serif'; const u = sx(t[1]), v = sy(y), w = ctx.measureText(t[0]).width / 2 + 4, q = [u - w, v - 10, u + w, v + 8]; if (q[0] < 0 || q[2] > W || hit(q)) continue; box.push(q); n++; ctx.strokeText(t[0], u, v + 4); ctx.fillStyle = big ? '#F5F1E8' : '#CBD5E3'; ctx.fillText(t[0], u, v + 4); }
    if (k > .42) { ctx.font = '400 12.5px "Hanken Grotesk",system-ui,sans-serif'; G.forEach((g) => { if (g.mx < a || g.mx > c || g.my < b || g.my > e) return; const u = sx(g.mx), v = sy(g.my), w = ctx.measureText(g.t).width / 2 + 3, q = [u - w, v - 9, u + w, v + 7]; if (q[0] < 0 || q[2] > W || hit(q)) return; box.push(q); ctx.strokeText(g.t, u, v + 4); ctx.fillStyle = '#A8B5C8'; ctx.fillText(g.t, u, v + 4); }); }
    ['a', 'b'].filter((x) => pin[x]).sort((x, y) => pin[x][1] - pin[y][1]).forEach((x) => kid(pin[x], x));
    if (keys) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 10, H / 2); ctx.lineTo(W / 2 + 10, H / 2); ctx.moveTo(W / 2, H / 2 - 10); ctx.lineTo(W / 2, H / 2 + 10); ctx.stroke(); } }
  function draw() { if (!asked) asked = requestAnimationFrame(paint); }
  const inside = (g, x, y) => { let q = false; g.r.forEach((r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; }); return q; };
  const say = () => { tip.textContent = cur === 'a' ? 'Tap to place the first child' : 'Tap to place the second child'; };
  function tap(px, py) { if (k < .055) { zoom(5, px, py); tip.textContent = 'Closer now: tap where the child is born'; return; }
    const x = wx(px), y = wy(py), g = G.find((g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1 && inside(g, x, y)); if (!g) { tip.textContent = 'That is outside England. Tap on the land.'; return; }
    want = {c: g.c, k: cur, xy: [x, y]}; pick(g.c); }
  let want = null; const ps = new Map(); let moved = 0, gap = 0; const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, span = () => { const v = [...ps.values()]; return Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ps.set(e.pointerId, xy(e)); keys = false; if (ps.size === 1) moved = 0; else { moved = 99; gap = span(); } });
  cv.addEventListener('pointermove', (e) => { const o = ps.get(e.pointerId); if (!o) return; const p = xy(e); if (ps.size === 1) { moved += Math.hypot(p[0] - o[0], p[1] - o[1]); if (moved > 6) { cx -= (p[0] - o[0]) / k; cy -= (p[1] - o[1]) / k; clamp(); draw(); } ps.set(e.pointerId, p); } else if (ps.size === 2) { ps.set(e.pointerId, p); const g = span(), v = [...ps.values()]; if (gap > 0) zoom(g / gap, (v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2); gap = g; } });
  const up = (e) => { if (!ps.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved <= 6 && !ps.size) tap(...xy(e)); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { if (!e.ctrlKey && document.activeElement !== cv) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), ...xy(e)); }, {passive: false});
  cv.addEventListener('keydown', (e) => { const s = 60 / k, m = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s]}[e.key]; if (m) { cx += m[0]; cy += m[1]; clamp(); } else if (e.key === '+' || e.key === '=') zoom(1.6); else if (e.key === '-') zoom(.625); else if (e.key === 'Enter' || e.key === ' ') tap(W / 2, H / 2); else return; keys = true; e.preventDefault(); draw(); });
  cv.addEventListener('blur', () => { keys = false; draw(); });
  let first = true; const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; if (first && P) { fit(); first = false; } clamp(); draw(); }; new ResizeObserver(size).observe(host);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return {
    set: (A, B) => { const old = P; P = {a: A, b: B}; ['a', 'b'].forEach((x) => { const p = P[x]; if (want && want.c === p.c && want.k === x) pin[x] = want.xy; else if (!old || old[x].c !== p.c) pin[x] = [p.x / U, X - p.y / U]; });
      const tapped = !!want; want = null; size(); if (!tapped && W) { const out = ['a', 'b'].some((x) => { const u = sx(pin[x][0]), v = sy(pin[x][1]); return u < 25 || u > W - 25 || v < 60 || v > H - 10; }); if (first || out || k < .1) { fit(); first = false; } } draw(); },
    next: (x) => { cur = x; say(); draw(); }
  };
};
