/* A short video of a chart, made in the browser: MDclip.make({ w, h, secs, draw(g, w, h, t), audio, name, say }). Nothing is sent. */
(() => {
  'use strict';
  const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const type = () => window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null;
  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
  async function make(o) {
    const mt = type(); if (!mt) throw Error('no video'); const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.w, o.h); o.draw(g, o.w, o.h, 0);
    const s = c.captureStream(30); if (o.audio) o.audio.getAudioTracks().forEach(t => s.addTrack(t)); const r = new MediaRecorder(s, { mimeType: mt, videoBitsPerSecond: 6e6 }), parts = []; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; const done = new Promise((f, x) => { r.onstop = f; r.onerror = () => x(Error('video')); }); r.start(500);
    const t0 = performance.now(); let gone = false; const hid = () => { if (document.hidden) gone = true; }; document.addEventListener('visibilitychange', hid);
    await new Promise(f => { const k = () => { const t = (performance.now() - t0) / 1000; if (gone || o.stop && o.stop()) { gone = true; f(); return; } o.draw(g, o.w, o.h, Math.min(t, o.secs)); if (o.say) o.say(Math.min(1, t / o.secs)); t >= o.secs + .4 ? f() : requestAnimationFrame(k); }; requestAnimationFrame(k); if (document.hidden) { gone = true; f(); } });
    document.removeEventListener('visibilitychange', hid); r.stop(); await done; if (gone) throw Error('left'); const b = new Blob(parts, { type: mt.split(';')[0] }); save(b, o.name + (mt.includes('mp4') ? '.mp4' : '.webm')); return b;
  }
  window.MDclip = { ok: () => !!type(), make, save };
})();
