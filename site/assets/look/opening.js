/* The home page's opening section (Mark, 30 December 2026: "can 2 be default and can it switch into 3"). The same dots twice: a hill, piled up by how far each
   inspected secondary school's Attainment 8 is from its 50 similar schools, and England with height, where a pin above the map is a school above its 50. Colour is
   always Ofsted's achievement grade at full strength. The data and the sentence above come from scripts/home/opening.py. The hill builds once, when it is first
   seen; after that nothing moves unless the visitor asks. A school's own figures are shown as published, with no comment. */
(async () => {
  'use strict';
  const box = document.getElementById('op'); if (!box) return;
  const c = box.querySelector('canvas'), tip = box.querySelector('.tip'), head = box.querySelector('.op-h'), bs = [...box.querySelectorAll('.st button')], says = [...box.querySelectorAll('.op-fd [data-v]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, FONT = '"Hanken Grotesk",Arial,sans-serif', GC = ['#0176E0', '#33903C', '#5CD168', '#FF8341', '#CE1E02'], GN = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement'];
  const LO = -16, HI = 17, cl = v => Math.max(0, Math.min(1, v)), out = t => 1 - (1 - t) ** 3, ez = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t;
  const esc = t => String(t).replace(/[&<>"]/g, q => '&#' + q.charCodeAt() + ';'), f1 = v => v.toFixed(1), km = (e, n) => [(e - 4000) / 1100, -(n - 3200) / 1100];
  let D; try { const r = await fetch('/assets/home/open.json'); if (!r.ok) throw Error(r.status); D = await r.json(); } catch (e) { console.error(e); box.classList.add('off'); return; }
  const S = D.s.map(([u, n, la, a8, ss, g, at, e, no], i) => ({ u, n, la: D.la[la], a8, ss, g, at, v: a8 - ss, p: km(e, no), r: ((i * 7919) % 997) / 997 })), rings = D.o.map(q => { const r = []; for (let i = 0; i < q.length; i += 2) r.push(km(q[i], q[i + 1])); return r; });
  const gap = v => { const t = f1(Math.abs(v)); return t === '0.0' ? 'the same as' : `${t} point${t === '1.0' ? '' : 's'} ${v > 0 ? 'above' : 'below'}`; }, when = t => new Date(t + '-15T12:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), at = s => `/one/?p=${s.u}&l=similar`;
  const words = (s, link) => `<b>${esc(s.n)}</b>${esc(s.la)}<br>Attainment 8 ${f1(s.a8)}, ${gap(s.v)} its 50 similar schools (${f1(s.ss)})<br><span class="g"><i style="background:${GC[s.g]}"></i>Ofsted achievement: ${GN[s.g]}, ${when(s.at)}</span>${link ? `<a href="${at(s)}">Open this school</a>` : ''}`;
  /* a: how much of the hill is built. m: 0 the hill, 1 the map. dy, dp: how far the visitor has turned the map */
  let g, W = 0, H = 0, top = 0, a = 0, m = 0, goal = 0, dy = 0, dp = 0, hot = null, L = null, going = 0;

  /* where each dot sits in the hill, worked out again only when the size changes */
  const pile = () => {
    const phone = W < 700, pad = Math.max(12, W / 2 - 760), wide = W - 2 * pad, base = H - 34, room = base - top - 32, st = Math.sqrt((room + 6) / (S.length * .095) * (HI - LO) / wide), B = new Map();
    for (const s of S) { const k = Math.floor(s.v / st); B.has(k) ? B.get(k).push(s) : B.set(k, [s]); }
    const tall = Math.max(...[...B.values()].map(q => q.length)), cw = wide / ((HI - LO) / st), dh = Math.min(cw, room / tall), r = Math.max(1.4, Math.min(cw, dh) / 2 * .92), X = v => pad + (v - LO) / st * cw;
    for (const [k, q] of B) q.sort((x, y) => y.g - x.g || x.v - y.v).forEach((s, i) => { s.hx = X(Math.max(LO, Math.min(HI - st, k * st))) + cw / 2; s.hy = base - (i + .5) * dh; s.w = Math.abs(k * st) / 40 + i / tall * .5; });
    L = { phone, base, r, X };
  };
  const frame = () => {
    if (!g || !L) return; g.clearRect(0, 0, W, H); const { phone, base, r, X } = L, hill = 1 - cl(m * 5), land = cl(m * 3 - .5), e = ez(cl(m * 1.45 - .16)), rise = out(cl(m * 5 - 4)), tilt = Math.max(.12, Math.min(1.35, .88 + dp)) * e, yaw = (dy - .3) * e;
    /* the map is scaled to fit whatever its tilt, and on a wide screen it uses the whole height, beside the sentence and not beneath it */
    const h0 = phone || !top ? top : 0, h = H - h0, k = Math.min(W / (phone ? 5.5 : 5.15), h / (5.9 - tilt * 1.8)), cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), stt = Math.sin(tilt), cx = W * (W > 1060 ? .54 : phone ? .48 : .5), my = h0 + h * (.52 - tilt * .1);
    const pr = (p, z) => { const x = p[0] * cy - p[1] * sy, y = p[0] * sy + p[1] * cy, f = 1 + y * stt * .07; return [cx + x * k * f, my + (y * ct - z * stt) * k * f, y]; };
    if (land) { g.globalAlpha = land; g.fillStyle = g.strokeStyle = '#1C304E'; g.lineWidth = 1.2; g.beginPath(); for (const q of rings) { q.forEach((p, j) => { const z = pr(p, 0); j ? g.lineTo(z[0], z[1]) : g.moveTo(z[0], z[1]); }); g.closePath(); } g.fill('nonzero'); g.stroke(); g.globalAlpha = 1; }
    if (hill) {
      const x0 = Math.round(X(0)) + .5; g.globalAlpha = hill; g.fillStyle = '#A8B5C8'; g.fillRect(0, base, W, 1); g.strokeStyle = '#F5F1E8'; g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(x0, top + 4); g.lineTo(x0, base); g.stroke(); g.setLineDash([]);
      g.font = `500 15px ${FONT}`; g.fillStyle = '#DCE2EB'; g.textAlign = 'center'; for (const v of phone ? [-10, 0, 10] : [-15, -10, -5, 0, 5, 10, 15]) g.fillText(v ? (v > 0 ? '+' : '−') + Math.abs(v) : phone ? 'Its 50' : 'Its 50 similar schools', X(v), H - 11);
      g.textAlign = 'right'; g.fillText(phone ? 'Lower results' : 'Lower results than its 50', x0 - 14, top + 18); g.textAlign = 'left'; g.fillText(phone ? 'Higher results' : 'Higher results than its 50', x0 + 14, top + 18); g.globalAlpha = 1;
    }
    const pin = s => { const on = s === hot; g.strokeStyle = g.fillStyle = on ? '#fff' : GC[s.g]; if (rise) { g.lineWidth = on ? 3 : 1.6; g.beginPath(); g.moveTo(s.fx, s.fy); g.lineTo(s.x, s.y); g.stroke(); } g.beginPath(); g.arc(s.x, s.y, on ? 6 : 3, 0, 7); g.fill(); };
    const list = m ? S.slice() : S; for (const s of S) {
      const b = out(cl(a * 1.9 - s.w)), hy = s.hy - (1 - b) * 60; s.on = b > 0; if (!m) { s.x = s.hx; s.y = hy; s.b = b; continue; }
      const f = pr(s.p, 0), q = pr(s.p, s.v * .05 * rise), t = ez(cl(m * 2 - .1 - s.r * .5)); s.fx = f[0]; s.fy = f[1]; s.d = f[2]; s.x = mix(s.hx, q[0], t); s.y = mix(hy, q[1], t) - Math.sin(Math.PI * t) * 26 * s.r; s.b = b;
    }
    if (m === 1 || rise) { list.sort((p, q) => p.d - q.d).forEach(s => s.on && pin(s)); if (hot) pin(hot); return; }
    const R = mix(r, 3, cl(m * 1.6)); for (const s of list) { if (!s.on) continue; g.globalAlpha = Math.min(1, s.b * 1.6); g.fillStyle = GC[s.g]; g.beginPath(); g.arc(s.x, s.y, R, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (hot) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(hot.x, hot.y, R + 2, 0, 7); g.stroke(); }
  };
  const play = () => { if (still) { a = 1; m = goal; frame(); return; } if (going) return; let t0 = 0; const step = t => { const d = Math.min(50, t0 ? t - t0 : 16); t0 = t; if (a < 1) a = Math.min(1, a + d / 1900); if (m !== goal) m = goal ? Math.min(1, m + d / 2900) : Math.max(0, m - d / 2100); if (!m) dy = dp = 0; frame(); going = a < 1 || m !== goal ? requestAnimationFrame(step) : 0; }; going = requestAnimationFrame(step); };
  const size = () => { const w = c.clientWidth, h = c.clientHeight, p = Math.min(3, devicePixelRatio || 1); if (!w || !h) return; W = w; H = h; c.width = Math.round(w * p); c.height = Math.round(h * p); g = c.getContext('2d'); g.setTransform(p, 0, 0, p, 0, 0); top = getComputedStyle(head).position === 'absolute' ? head.offsetHeight : 0; pile(); hide(); frame(); };
  const hide = () => { tip.hidden = true; if (hot) { hot = null; frame(); } };
  const label = () => { c.setAttribute('aria-label', goal ? `England as a tilted map: each of ${S.length} secondary schools with a report card is a pin, above the map if its Attainment 8 was above its 50 similar schools and below it if lower, coloured by Ofsted’s achievement grade` : `${S.length} secondary schools with a report card, each a dot, piled up by how far their Attainment 8 was from their 50 similar schools and coloured by Ofsted’s achievement grade`); c.classList.toggle('turns', !!goal); };
  bs.forEach(b => b.onclick = () => { const q = b.dataset.v === 'map' ? 1 : 0; if (q === goal) return; goal = q; hide(); bs.forEach(o => o.setAttribute('aria-pressed', o === b)); says.forEach(o => { o.hidden = o.dataset.v !== b.dataset.v; }); label(); play(); });

  const find = e => { if (a < 1 || m !== goal) return null; const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = e.pointerType === 'touch' ? 400 : 190, n = null; for (const s of S) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < best) { best = d; n = s; } } return n; };
  const show = (s, link) => { if (!s) { hide(); return; } if (s !== hot) { hot = s; frame(); } tip.innerHTML = words(s, link); tip.hidden = false; const o = c.offsetTop, th = tip.offsetHeight, y = s.y + o; tip.style.left = Math.max(4, Math.min(W - tip.offsetWidth - 4, s.x - 60)) + 'px'; tip.style.top = (y > th + 20 ? y - th - 16 : y + 20) + 'px'; };
  let dn = null; c.onpointerdown = e => { dn = { x: e.clientX, y: e.clientY, dy, dp, moved: 0 }; };
  c.onpointermove = e => {
    if (!dn) { if (e.pointerType !== 'touch') { const s = find(e); show(s); c.style.cursor = s ? 'pointer' : ''; } return; }
    const x = e.clientX - dn.x, y = e.clientY - dn.y; if (!dn.moved && Math.hypot(x, y) < 6) return; if (!dn.moved) { dn.moved = 1; hide(); if (goal) try { c.setPointerCapture(e.pointerId); } catch { /* the pointer has gone */ } }
    if (goal && m === 1) { dy = dn.dy + x * .006; if (e.pointerType === 'mouse') dp = Math.max(-.7, Math.min(.45, dn.dp + y * .004)); frame(); }
  };
  c.onpointerup = e => { const q = dn; dn = null; if (!q || q.moved) return; const s = find(e); if (e.pointerType === 'touch') { s && s === hot && !tip.hidden ? location.href = at(s) : show(s, 1); } else if (s && !e.button) location.href = at(s); };
  c.onpointercancel = () => { dn = null; }; c.onpointerleave = e => { if (!dn && e.pointerType !== 'touch') hide(); }; addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });

  label(); new ResizeObserver(size).observe(c); size(); if (document.fonts) document.fonts.ready.then(size);
  if (still) play(); else { let begun = 0; const start = () => { if (!begun++) play(); }; new IntersectionObserver((q, o) => { if (q.some(z => z.isIntersecting)) { o.disconnect(); start(); } }, { threshold: .35 }).observe(c); addEventListener('beforeprint', () => { a = 1; m = goal; frame(); }); }
})();
