/* Hear the school year (/hear/): overall absence on every school day, played as notes. Data: /assets/hear/ (scripts/build_play.py).
   One note a day; higher means more absence, by the same number of points for every step, given under the chart. The same height is the same
   note for both lines, so two lines that sound alike are alike. Nothing plays until it is asked to and nothing repeats.
   The place chosen is midnight, whatever it is compared with is slate. No cause is given for any day. Choices sit after the # in the address. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), INK = '#0B1A2E', SLATE = '#7486A1', BRASS = '#C9A24B', FF = '"Hanken Grotesk",Arial,sans-serif', FD = '"Hanken Display","Hanken Grotesk",Arial,sans-serif';
  const memo = {}, get = f => memo[f] || (memo[f] = fetch(`/assets/hear/${f}.json`).then(r => { if (!r.ok) throw Error(f); return r.json(); }).catch(e => { delete memo[f]; throw e; }));
  const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], PH = { A: 'all schools', P: 'primary schools', S: 'secondary schools' }, ENG = 'E92000001';
  const MODES = { both: 'This year beside last', year: 'All of last year', xmas: 'The run-up to Christmas', summer: 'The last weeks of summer', week: 'An ordinary week' }, BEAT = { both: .2, year: .11, xmas: .3, summer: .3, week: .42 }, SPD = { slow: 1.6, mid: 1, fast: .6 };
  let IX, A = ENG, P = 'A', M = 'both', B = 'last', spd = 'mid', F = null, E = null, N = [], T = null, from = 0, play = null, busy = false, seq = 0;

  const pc = v => (v / 100).toFixed(1) + '%', name = c => (IX.areas.find(a => a[0] === c) || [])[1], yr = y => `${y}/${String(+y + 1).slice(2)}`, cap = s => s[0].toUpperCase() + s.slice(1), one = n => n === 1 ? 'day' : 'days';
  const date = (Y, i) => { const d = new Date(Y.m + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Math.floor(i / 5) * 7 + i % 5); return d; }, words = (Y, i, y) => { const d = date(Y, i); return `${DAY[i % 5]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}${y ? ' ' + d.getUTCFullYear() : ''}`; };
  const weekOf = (Y, m, d) => Math.floor((Date.UTC(+Y.y + (m < 8 ? 1 : 0), m, d) - Date.parse(Y.m + 'T00:00:00Z')) / 6048e5), quant = (l, p) => { const s = [...l].sort((a, b) => a - b), x = (s.length - 1) * p, i = Math.floor(x); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (x - i); };
  const who = () => `${A === ENG ? 'England' : name(A)}, ${PH[P]}`;

  const hot = (Y, i) => IX.closed.days.includes(date(Y, i).toISOString().slice(0, 10));

  /* ---- what is on the page: N is a list of beats { a, b, w (words), x (place along) }, T the scale */
  function work() {
    const [L, Y] = IX.years, a = F[P] || {}, e = E && E[P] || {}; N = []; const last = a[L.y] || [], now = a[Y.y] || []; T = { ya: M === 'both' ? Y : L };
    const main = M === 'both' ? now : last, side = B === 'last' && M === 'both' ? last : B === 'eng' && A !== ENG ? e[T.ya.y] || [] : null;
    if (M === 'week') {
      const mid = (l, d) => { const v = (l || []).filter((x, i) => i % 5 === d && x != null); return v.length ? quant(v, .5) : null; };
      for (let r = 0; r < 3; r++) for (let d = 0; d < 5; d++) N.push({ a: mid(last, d), b: side ? mid(side, d) : null, w: 'An ordinary ' + DAY[d], x: d, s: r * 6 + d, d });
      T.x0 = 0; T.x1 = 4; T.end = 18;
    } else {
      const [w0, w1] = M === 'xmas' ? [weekOf(L, 10, 10), weekOf(L, 0, 16)] : M === 'summer' ? [weekOf(L, 5, 1), L.w - 1] : [0, T.ya.w - 1];
      for (let i = w0 * 5; i < (w1 + 1) * 5; i++) N.push({ a: main[i] ?? null, b: side ? side[i] ?? null : null, i, w: words(T.ya, i, true) + (hot(T.ya, i) ? ', in the heatwave' : ''), hot: hot(T.ya, i), wb: side ? B === 'last' ? words(L, i, true) : '' : '', x: (Math.floor(i / 5) - w0) * 6 + i % 5, s: (Math.floor(i / 5) - w0) * 6 + i % 5, d: i % 5 });
      T.x0 = 0; T.x1 = (w1 - w0) * 6 + 4; T.end = T.x1 + 1; T.w0 = w0; T.w1 = w1;
    }
    T.side = side ? B === 'last' ? yr(L.y) : 'England' : ''; T.main = B === 'last' && M === 'both' ? yr(Y.y) : A === ENG ? 'England' : name(A);
    const all = N.flatMap(n => [n.a, n.b]).filter(v => v != null); if (!all.length) { T.none = true; return; }
    const lo = Math.min(...all), p90 = quant(all, .9); T.step = [10, 20, 25, 50, 100, 200].find(s => (p90 - lo) / s <= 11) || 200; T.base = Math.floor(lo / T.step) * T.step;
    const hi = Math.max(...all), st = [50, 100, 200, 500].find(s => (hi - lo) / s <= 6) || 500; T.y0 = Math.max(0, Math.floor((lo - st * .25) / st) * st); T.y1 = Math.max(T.y0 + st, Math.ceil(hi / st) * st); T.ty = []; for (let v = T.y0; v <= T.y1; v += st) T.ty.push(v);
  }
  /* five notes to the octave, from the A below middle C's octave upwards, so no two notes clash */
  const PENTA = [0, 3, 5, 7, 10], pitch = v => { const n = Math.max(0, Math.min(21, Math.round((v - T.base) / T.step))); return 146.83 * 2 ** ((Math.floor(n / 5) * 12 + PENTA[n % 5]) / 12); };

  function say() {
    const h = $('#hr-say'), t = $('#hr-txt'); if (T.none) { h.textContent = `No daily figures for ${who()}`; t.textContent = 'The Department for Education holds back days with too few returns. Try all schools, or a wider area.'; return; }
    const L = IX.years[0], v = N.filter(n => n.a != null), top = v.reduce((p, n) => n.a > p.a ? n : p, v[0]), where = A === ENG ? 'England' : name(A);
    if (M === 'both' && B === 'last') { const q = v.filter(n => n.b != null), lw = q.filter(n => n.a < n.b).length, hg = q.filter(n => n.a > n.b).length; h.textContent = !q.length ? `Absence in ${where}, day by day` : lw === hg ? `As many days with lower absence than last year as with higher` : `Absence was ${lw > hg ? 'lower' : 'higher'} than a year earlier on ${Math.max(lw, hg)} of ${q.length} school days`; t.textContent = `${cap(who())}, from ${words(T.ya, v[0].i)} to ${words(T.ya, v[v.length - 1].i, true)}. Each day is set beside the same weekday of the same week last year.`; }
    else if (M === 'week') { const s = N.slice(0, 5).filter(n => n.a != null).sort((a, b) => a.a - b.a), lo = s[0], hi = s[s.length - 1]; const tie = N.slice(0, 5).filter(n => n.a != null && pc(n.a) === pc(lo.a)).map(n => DAY[n.d]); h.textContent = `On an ordinary ${DAY[hi.d]} absence is ${pc(hi.a)}, against ${pc(lo.a)} on a ${tie.length > 1 ? tie.slice(0, -1).join(', ') + ' or ' + tie[tie.length - 1] : tie[0]}`; t.textContent = `${cap(who())}, ${yr(L.y)}. The middle Monday of the year, the middle Tuesday and so on, played three times over.`; }
    else { const wk = {}; v.forEach(n => (wk[Math.floor(n.i / 5)] = wk[Math.floor(n.i / 5)] || []).push(n)); const f = Object.values(wk).filter(w => w.length === 5), fr = f.filter(w => w[4].a > Math.max(...w.slice(0, 4).map(n => n.a))).length; h.textContent = M === 'xmas' || M === 'summer' ? `The highest day was ${words(T.ya, top.i)}, at ${pc(top.a)}` : f.length ? `Friday had the most absence in ${fr} of ${f.length} full weeks` : `The highest day was ${words(T.ya, top.i)}`;
      t.textContent = `${cap(who())}, ${M === 'year' || M === 'both' ? yr(T.ya.y) + (M === 'both' ? ' so far' : '') : words(T.ya, v[0].i) + ' to ' + words(T.ya, v[v.length - 1].i, true)}. ` + (M === 'xmas' || M === 'summer' ? `The lowest was ${(q => `${words(T.ya, q.i)}, at ${pc(q.a)}`)(v.reduce((p, n) => n.a < p.a ? n : p, v[0]))}.` : `The highest day was ${words(T.ya, top.i, true)}, at ${pc(top.a)}.`) + (v.some(n => n.hot) ? ` 24 to 26 June fell in the heatwave. Some schools closed, so those days cover fewer pupils than usual.` : ' The figures do not say why.') + ' Days with too few returns are left out.'; }
  }

  /* ---- the chart: a stave, one note a day */
  const C = $('#hr-c'), cx = C.getContext('2d'); let W = 0, H = 0, off = 0;
  const at = t => { const B0 = BEAT[M] * SPD[spd]; return t / B0; };          /* seconds to beats */
  function paint(g = cx, w = W, h = H, s = 1, now = play ? play.beat : null) {
    if (!T || !w) return; g.clearRect(0, 0, w, h); if (T.none) return; const F1 = (z, q = 500) => { g.font = `${q} ${z * s}px ${FF}`; }, l = 52 * s, r = w - 16 * s, t = 14 * s, b = h - 34 * s, n = T.x1 - T.x0, gap = Math.max((r - l) / (n + 1), g === cx ? 5.2 : 0), wide = gap * (n + 1) > r - l + 1;
    if (g === cx) { const f = now ?? from, mx = wide ? gap * (n + 1) - (r - l) : 0; off = wide ? Math.max(0, Math.min(mx, (f + .5) * gap - (r - l) * (now == null ? .12 : .5))) : 0; } const o = g === cx ? off : 0, X = x => l + (x + .5) * gap - o, Y = v => b - (v - T.y0) / (T.y1 - T.y0) * (b - t);
    g.textBaseline = 'middle'; F1(15); T.ty.forEach(v => { g.strokeStyle = '#D8DDE5'; g.lineWidth = s; g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(r, Y(v)); g.stroke(); g.fillStyle = '#55627A'; g.textAlign = 'right'; g.fillText(v / 100 + '%', l - 8 * s, Y(v)); });
    g.save(); g.beginPath(); g.rect(l - 2 * s, 0, r - l + 14 * s, h); g.clip(); g.textAlign = 'left'; g.fillStyle = '#55627A';
    if (M === 'week') N.slice(0, 5).forEach(n => { g.textAlign = 'center'; g.fillText(w < 520 * s ? DAY[n.d].slice(0, 3) : DAY[n.d], X(n.x), b + 20 * s); });
    else { let m = -1, end = -1e9; N.forEach(n => { const d = date(T.ya, n.i); if (d.getUTCMonth() !== m) { m = d.getUTCMonth(); const q = MON[m].slice(0, gap * 26 > 90 * s ? 9 : 3), x = X(n.x) - gap / 2; if (x > end + 6 * s && x + g.measureText(q).width < r + 14 * s) { g.fillText(q, x, b + 20 * s); end = x + g.measureText(q).width; } g.strokeStyle = '#C4CBD6'; g.beginPath(); g.moveTo(x, b); g.lineTo(x, b + 6 * s); g.stroke(); } }); }
    const cur = now == null ? null : N.reduce((p, q) => q.s <= now + 1e-6 ? q : p, null), rr = Math.max(2.4 * s, Math.min(7 * s, gap * .46)), pts = M === 'week' ? N.slice(0, 5) : N, line = k => { g.beginPath(); let up = false, lx = null; pts.forEach(q => { if (q[k] == null) return; if (up && q.x - lx <= 2) g.lineTo(X(q.x), Y(q[k])); else g.moveTo(X(q.x), Y(q[k])); up = true; lx = q.x; }); g.stroke(); };
    g.lineJoin = 'round'; if (T.side) { g.strokeStyle = '#B4BECD'; g.lineWidth = 1.5 * s; line('b'); } g.strokeStyle = '#9BA7B8'; g.lineWidth = 1 * s; line('a');
    if (now != null) { g.strokeStyle = BRASS; g.lineWidth = 2 * s; const x = X(M === 'week' ? Math.min(4.4, now % 6) : now); g.beginPath(); g.moveTo(x, t - 6 * s); g.lineTo(x, b); g.stroke(); }
    else if (from > 0) { g.strokeStyle = BRASS; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(X(from) - gap / 2, t - 6 * s); g.lineTo(X(from) - gap / 2, b); g.stroke(); }
    if (T.side) pts.forEach(q => { if (q.b == null) return; g.beginPath(); g.arc(X(q.x), Y(q.b), rr * .82, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = SLATE; g.lineWidth = Math.max(1.2, rr * .28); g.stroke(); });
    pts.forEach(q => { if (q.a == null) return; const on = cur && (M === 'week' ? cur.d === q.d : cur === q); if (on) { g.beginPath(); g.arc(X(q.x), Y(q.a), rr + 6 * s, 0, 7); g.fillStyle = BRASS; g.fill(); } g.beginPath(); g.arc(X(q.x), Y(q.a), on ? rr + 1.5 * s : rr, 0, 7); g.fillStyle = INK; g.fill(); }); g.restore();
    if (g === cx) C._x = { X: px => (px - l + o) / gap - .5, l };
    return cur;
  }
  const size = () => { const r = C.getBoundingClientRect(), z = Math.min(3, devicePixelRatio || 1); W = r.width; H = r.height; C.width = Math.round(W * z); C.height = Math.round(H * z); cx.setTransform(z, 0, 0, z, 0, 0); paint(); };
  const read = n => { $('#hr-now').innerHTML = !n ? `<span>${T && !T.none && M !== 'week' ? 'Or tap the chart to start from there' : ''}</span>` : n.a == null && n.b == null ? `<span>${esc(n.w)}</span><b>${n.i == null ? '' : 'No figure'}</b>` : `<span>${esc(n.w)}</span><b>${n.a == null ? 'No figure' : pc(n.a)}</b>${T.side ? `<small>${esc(T.side)}: ${n.b == null ? 'no figure' : pc(n.b)}</small>` : ''}`; };

  /* ---- the sound */
  let AC = null;
  function room(c) { const n = Math.round(c.sampleRate * 1.3), b = c.createBuffer(2, n, c.sampleRate); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 1073741823.5 - 1; for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = rnd() * (1 - i / n) ** 3; } const v = c.createConvolver(); v.buffer = b; return v; }
  function score(c, out, t0, start) {          /* every note from beat `start`, set down in time at once */
    const m = c.createGain(), k = c.createDynamicsCompressor(), wet = c.createGain(), v = room(c), beat = BEAT[M] * SPD[spd], ring = Math.max(.32, Math.min(1.1, beat * 3.2)); m.gain.value = .85; wet.gain.value = .22; m.connect(k); m.connect(v); v.connect(wet); wet.connect(k); k.connect(out);
    const side = [-.35, .35].map(p => { if (!c.createStereoPanner) return m; const q = c.createStereoPanner(); q.pan.value = p; q.connect(m); return q; });
    const tone = (f, t, vol, type, len, to, up = .004) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .02); return o; };
    N.forEach(n => { if (n.s < start) return; const t = t0 + (n.s - start) * beat; if (n.b != null) { const f = pitch(n.b); tone(f, t, .13, 'triangle', ring * 1.2, T.side ? side[0] : m, .03); }
      if (n.a != null) { const f = pitch(n.a), q = T.side ? side[1] : m; tone(f, t, .34, 'sine', ring, q); tone(f * 4, t, .07, 'sine', .09, q); tone(f * 2, t, .05, 'sine', ring * .5, q); }
      if (n.d === 0 && (n.a != null || n.b != null)) { const o = tone(120, t, .3, 'sine', .16, m); o.frequency.exponentialRampToValueAtTime(48, t + .1); } });
    return { m, secs: (T.end - start) * beat };
  }
  const label = () => { const b = $('#hr-play'); b.textContent = play ? 'Stop' : from > 0 && M !== 'week' ? 'Play from here' : 'Play'; b.setAttribute('aria-pressed', !!play); $('#hr-top').hidden = play || !from || M === 'week'; };
  function stop(done) { if (!play) return; const p = play; play = null; cancelAnimationFrame(p.raf); try { p.m.gain.cancelScheduledValues(0); p.m.gain.setTargetAtTime(0, AC.currentTime, .03); setTimeout(() => p.m.disconnect(), 400); } catch (e) { /* already gone */ } if (done) from = 0; label(); paint(); if (done) read(null); if (done && M === 'year' && !p.start && window.MDtrail && MDtrail.left().some(a => a.id === 'scarf')) MDtrail.chip('A whole year, start to finish.', '/scarf/', 'Take something warm'); }
  async function go(stream) {
    if (T.none) return; stop(); AC = AC || new (window.AudioContext || window.webkitAudioContext)(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ } if (AC.state !== 'running') await AC.resume();
    const start = stream || M === 'week' ? 0 : from, t0 = AC.currentTime + .12, out = AC.createGain(); out.connect(AC.destination); if (stream) out.connect(stream); const s = score(AC, out, t0, start); const me = play = { m: out, beat: start, t0, start, secs: s.secs, raf: 0 }; label();
    const f = () => { if (play !== me) return; const t = AC.currentTime - t0; me.beat = start + Math.max(0, at(t)); if (t >= s.secs + .5) { stop(true); return; } me.beat = Math.min(T.end - .4, me.beat); read(paint()); me.raf = requestAnimationFrame(f); }; me.raf = requestAnimationFrame(f); return me;
  }
  function wav(b) { const n = b.length, c = 2, d = new DataView(new ArrayBuffer(44 + n * c * 2)), s = (o, t) => [...t].forEach((q, i) => d.setUint8(o + i, q.charCodeAt(0))); s(0, 'RIFF'); d.setUint32(4, 36 + n * c * 2, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, c, true); d.setUint32(24, b.sampleRate, true); d.setUint32(28, b.sampleRate * c * 2, true); d.setUint16(32, c * 2, true); d.setUint16(34, 16, true); s(36, 'data'); d.setUint32(40, n * c * 2, true); const l = b.getChannelData(0), r = b.getChannelData(1); for (let i = 0, o = 44; i < n; i++) for (const q of [l[i], r[i]]) { d.setInt16(o, Math.max(-1, Math.min(1, q)) * 32767, true); o += 2; } return new Blob([d], { type: 'audio/wav' }); }
  const file = () => 'hear-' + `${name(A)} ${PH[P]} ${MODES[M]}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), source = () => `Source: Department for Education, Pupil attendance in schools, published ${new Date(IX.published + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  async function sound(b) { if (busy || T.none) return; busy = true; b.textContent = 'Making it…'; try { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new O(2, Math.ceil(44100 * (T.end * BEAT[M] * SPD[spd] + 1.6)), 44100); score(c, c.destination, .05, 0); MDclip.save(wav(await c.startRendering()), file() + '.wav'); note('Saved. The sound file is in your downloads.'); } catch (e) { note('This browser could not make the sound file.'); } b.textContent = 'Save the sound (WAV)'; busy = false; }
  function wrap(g, t, x, y, w, lh) { let l = '', n = 0; for (const q of t.split(' ')) { if (g.measureText(l + q).width > w && l) { g.fillText(l.trim(), x, y + n++ * lh); l = ''; } l += q + ' '; } g.fillText(l.trim(), x, y + n * lh); return y + (n + 1) * lh; }
  function frame(g, w, h) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.fillRect(0, 0, w, 14); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#55627A'; g.font = `500 28px ${FF}`; g.fillText(`${cap(who())} · ${MODES[M]}`.slice(0, 74), 56, 84); g.fillStyle = INK; g.font = `600 48px ${FD}`; const y = wrap(g, $('#hr-say').textContent, 56, 146, w - 112, 56), top = Math.max(y, 270), hh = h - top - 290;
    const t = document.createElement('canvas'); if (!frame.c || frame.c.width !== w - 60 || frame.c.height !== hh) { frame.c = t; t.width = w - 60; t.height = hh; } const n = paint(frame.c.getContext('2d'), w - 60, hh, 1.75, play ? play.beat : 0); g.drawImage(frame.c, 30, top);
    const b = h - 236; if (n) { g.fillStyle = '#33405A'; g.font = `500 32px ${FF}`; g.fillText(n.w, 56, b + 14); g.fillStyle = INK; g.font = `600 64px ${FD}`; g.fillText(n.a == null ? 'No figure' : pc(n.a), 56, b + 82); if (T.side) { g.fillStyle = '#55627A'; g.font = `500 32px ${FF}`; g.textAlign = 'right'; g.fillText(`${T.side}: ${n.b == null ? 'no figure' : pc(n.b)}`, w - 56, b + 82); } }
    g.textAlign = 'left'; g.fillStyle = '#55627A'; g.font = `400 24px ${FF}`; g.fillText(`One note a day. Each note up is ${T.step / 100} of a point more absence.`, 56, h - 92); g.font = `400 21px ${FF}`; g.fillText(source(), 56, h - 50); g.textAlign = 'right'; g.fillStyle = INK; g.font = `600 26px ${FF}`; g.fillText('mrkdltn.com', w - 56, h - 90);
  }
  async function video(b) {
    if (busy || T.none) return; if (!window.MDclip || !MDclip.ok()) { note('This browser cannot make a video. Chrome, Edge and Safari can.'); return; } busy = true; note('Keep this page open while it plays.');
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); await AC.resume(); const d = AC.createMediaStreamDestination(), p = await go(d); await MDclip.make({ w: 1080, h: 1080, secs: p.secs + .3, draw: frame, audio: d.stream, name: file(), stop: () => play !== p && AC.currentTime - p.t0 < p.secs, say: q => { b.textContent = `Recording, ${Math.round(q * 100)}%`; } }); note('Saved. The video is in your downloads.'); }
    catch (e) { note(e.message === 'left' ? 'Stopped, so no video was saved.' : 'This browser could not make the video.'); stop(); } b.textContent = 'Save a video clip'; busy = false;
  }
  const note = t => { $('#hr-hint').textContent = t; };
  function csv() { const q = v => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v, f = v => v == null ? '' : (v / 100).toFixed(2), l = (M === 'week' ? N.slice(0, 5) : N).filter(n => n.a != null || n.b != null); MDclip.save(new Blob(['\ufeff' + [['Day', `${T.main}, absence (%)`].concat(T.side ? [`${T.side}, absence (%)`] : []), ...l.map(n => [n.w, f(n.a)].concat(T.side ? [f(n.b)] : [])), [`${source()}. ${who()}. mrkdltn.com/hear/`]].map(r => r.map(q).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv' }), file() + '.csv'); }

  /* ---- the page */
  function table() {
    if (T.none) { $('#hr-tab').innerHTML = ''; return; } const c = n => n && n.a != null ? pc(n.a) : '<span aria-label="no figure">–</span>'; let h = '';
    if (M === 'week') h = `<tr><th scope="row">Middle day of the year</th>${N.slice(0, 5).map(n => `<td class="n">${c(n)}</td>`).join('')}</tr>`; else for (let i = 0; i < N.length; i += 5) { const d = date(T.ya, N[i].i); if (N.slice(i, i + 5).some(n => n.a != null)) h += `<tr><th scope="row">${d.getUTCDate()} ${MON[d.getUTCMonth()]}</th>${N.slice(i, i + 5).map(n => `<td class="n">${c(n)}</td>`).join('')}</tr>`; }
    $('#hr-tab').innerHTML = `<div class="al-x" tabindex="0" role="region" aria-label="Absence day by day"><table><caption class="th-vh">Absence each school day, ${esc(who())}, ${yr(T.ya.y)}</caption><thead><tr><th scope="col">${M === 'week' ? '' : 'Week of'}</th>${DAY.map(d => `<th scope="col" class="n">${d.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${h}</tbody></table></div>`;
  }
  function draw() {
    stop(); from = 0; work(); say(); table(); label(); read(null); note('');
    document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === M)); document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === P)); document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === spd));
    const o = [...(M === 'both' ? [['last', 'Last year']] : []), ...(A !== ENG ? [['eng', 'England']] : []), ['none', 'Nothing']]; $('#hr-b').innerHTML = o.map(([k, t]) => `<option value="${k}">${t}</option>`).join(''); $('#hr-b').value = B; $('#hr-bw').hidden = o.length < 2; $('#hr-a').value = A;
    const none = !!T.none; ['#hr-play', '#hr-r', '#hr-wav', '#hr-vid', '#hr-csv'].forEach(q => { $(q).disabled = none; }); const r = $('#hr-r'); $('#hr-rw').hidden = none || M === 'week'; r.max = none ? 0 : T.w1 - T.w0; r.value = 0; range();
    $('#hr-key').innerHTML = none ? '' : `<span><i class="a"></i>${esc(T.main)}${T.side ? ', on the right' : ''}</span>${T.side ? `<span><i class="b"></i>${esc(T.side)}, softer and on the left</span>` : ''}<span>One note up is ${T.step / 100} of a point more absence</span><span>The low beat is Monday</span>`;
    C.setAttribute('aria-label', none ? 'No figures' : `Absence each school day, ${who()}. ${$('#hr-say').textContent}`); $('#hr-src').innerHTML = `Source: Department for Education, <a href="https://explore-education-statistics.service.gov.uk/find-statistics/pupil-attendance-in-schools">Pupil attendance in schools</a>, published ${source().split('published ')[1]}, with days to ${words(IX.years[1], slot(IX.years[1], IX.to), true)}.`; $('#hr-more').innerHTML = `<a href="/attendance/areas/${A === ENG ? '' : '#area=' + A}">${A === ENG ? 'England' : esc(name(A))}, week by week</a>`;
    size(); const h = '#' + [`a=${A}`, `p=${P}`, `m=${M}`, `b=${B}`].join('&'); if (location.hash !== h) history.replaceState(null, '', h);
  }
  const slot = (Y, d) => { const n = Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(Y.m + 'T00:00:00Z')) / 864e5); return Math.floor(n / 7) * 5 + n % 7; }, range = () => { const r = $('#hr-r'); if (T.none || M === 'week') return; const d = date(T.ya, (T.w0 + +r.value) * 5), t = `week of ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; r.setAttribute('aria-valuetext', t); $('#hr-ro').textContent = t; };
  async function load() { const n = ++seq; try { const [f, e] = await Promise.all([get(A), get(ENG)]); if (n !== seq) return; F = f; E = e; draw(); } catch (e) { if (n === seq) { $('#hr-say').textContent = 'The figures did not load'; $('#hr-txt').textContent = 'Check your connection and reload the page.'; } } }
  const fit = () => { if (M !== 'both' && B === 'last') B = A === ENG ? 'none' : 'eng'; if (B === 'eng' && A === ENG) B = M === 'both' ? 'last' : 'none'; };
  function fromHash() { const q = new URLSearchParams(location.hash.slice(1)), a = q.get('a'), has = (o, k) => k != null && Object.prototype.hasOwnProperty.call(o, k); if (IX.areas.some(x => x[0] === a)) A = a; if (has(PH, q.get('p'))) P = q.get('p'); if (has(MODES, q.get('m'))) M = q.get('m'); if (['last', 'eng', 'none'].includes(q.get('b'))) B = q.get('b'); fit(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('main button'); if (!b || !T) return; const d = b.dataset; if (d.m) { M = d.m; if (M === 'both') B = 'last'; else if (A !== ENG && B === 'last') B = 'eng'; fit(); draw(); } else if (d.p) { P = d.p; draw(); } else if (d.s) { const p = play; spd = d.s; const at0 = p ? Math.floor(p.beat) : from; document.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === spd)); if (p) { stop(); from = M === 'week' ? 0 : at0; go(); } } else if (b.id === 'hr-play') play ? stop() : go(); else if (b.id === 'hr-top') { from = 0; $('#hr-r').value = 0; range(); label(); paint(); $('#hr-play').focus(); } else if (b.id === 'hr-wav') sound(b); else if (b.id === 'hr-vid') video(b); else if (b.id === 'hr-csv') csv();
  });
  $('#hr-a').onchange = e => { A = e.target.value; if (M !== 'both' && A !== ENG && B === 'none') B = 'eng'; fit(); load(); }; $('#hr-b').onchange = e => { B = e.target.value; draw(); };
  const move = () => { const p = !!play; stop(); from = +$('#hr-r').value * 6; range(); label(); paint(); read(null); if (p) go(); }; $('#hr-r').addEventListener('input', move);
  C.addEventListener('click', e => { if (!T || T.none || M === 'week' || busy) return; const x = C._x.X(e.clientX - C.getBoundingClientRect().left), n = N.reduce((p, q) => Math.abs(q.x - x) < Math.abs(p.x - x) ? q : p); const w = Math.floor(n.x / 6); stop(); from = w * 6; $('#hr-r').value = w; range(); go(); read(n); });
  C.addEventListener('mousemove', e => { if (play || !T || T.none) return; const x = C._x.X(e.clientX - C.getBoundingClientRect().left), l = M === 'week' ? N.slice(0, 5) : N; read(l.reduce((p, q) => Math.abs(q.x - x) < Math.abs(p.x - x) ? q : p)); }); C.addEventListener('mouseleave', () => { if (!play) read(null); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && play) stop(); }); addEventListener('hashchange', () => { if (IX) { fromHash(); load(); } }); let rz; new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(size); }).observe(C);
  get('index').then(j => { IX = j; const g = (l, t) => `<optgroup label="${t}">${j.areas.filter(a => a[2] === l).map(a => `<option value="${a[0]}">${esc(a[1])}</option>`).join('')}</optgroup>`; $('#hr-a').innerHTML = `<option value="${ENG}">England</option>${g('r', 'Regions')}${g('l', 'Local authorities')}`; fromHash(); return load(); }).catch(() => { $('#hr-say').textContent = 'The figures did not load'; });
  addEventListener('load', () => { if (window.MDactions) MDactions.row($('#al-act'), { dark: true }); }); document.fonts.ready.then(() => { if (T) paint(); });
  window.MDhear = { state: () => ({ A, P, M, B, spd, from, playing: !!play, beat: play && play.beat, busy, n: N, T, ctx: AC && AC.state }), pitch: v => pitch(v), render: async () => { const c = new OfflineAudioContext(2, Math.ceil(44100 * (T.end * BEAT[M] * SPD[spd] + .5)), 44100); score(c, c.destination, 0, 0); const b = await c.startRendering(); return { b, beat: BEAT[M] * SPD[spd] }; } };
})();
