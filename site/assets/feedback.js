/* One feedback form for the three tools (Ofsted Explorer, Attendance Explorer, Curriculum Explorer).
   A page holds <section id="feedback" data-tool="..."> (the tool's own card class on it); this fills it with the same
   form, the same wording and the same choices everywhere, and posts to /api/feedback (one private store, read weekly).
   data-tool names the tool in the privacy note; data-ask sets the placeholder ("which school, which chart ...").
   A page that knows the school on screen sets window.MDfeedbackUrn = () => '<urn>'; otherwise the address is read.
   Styles are in /assets/feedback.css, which this adds once. */
(function () {
  const TYPES = [['suggestion', 'A suggestion or feature'], ['error', 'Something looks wrong'], ['data', 'A question about the data'], ['other', 'Something else']];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  let n = 0;

  function css() {
    if (document.querySelector('link[data-fb-css]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/feedback.css'; l.dataset.fbCss = '1';
    document.head.appendChild(l);
  }

  function urnNow() {
    try { if (typeof window.MDfeedbackUrn === 'function') { const u = String(window.MDfeedbackUrn() || ''); if (u) return u; } } catch (e) {}
    return (/[?&#]urn=(\d+)/.exec(location.search + location.hash) || /\/school\/(\d+)/.exec(location.pathname) || [])[1] || '';
  }

  function mount(sec) {
    if (!sec || sec.dataset.fbReady) return; sec.dataset.fbReady = '1'; css();
    const tool = sec.dataset.tool || 'this tool', ask = sec.dataset.ask || 'which page, which chart, what you expected to see', id = 'fb' + (n++ || '');
    sec.classList.add('fb', 'noprint'); sec.setAttribute('aria-labelledby', id + '-h');
    sec.innerHTML = `<h2 id="${id}-h">Tell me what to improve</h2>`
      + `<p class="fb-sub">Spotted something that looks wrong, want something added, or have a question about the data? Every message is read, and changes are listed on <a href="/explorer/updates/">What&rsquo;s new</a>.</p>`
      + `<form novalidate>`
      + `<div class="fb-row"><label for="${id}-type">What is it about?</label><select id="${id}-type" name="type">${TYPES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`
      + `<div class="fb-row"><label for="${id}-msg">Your message</label><textarea id="${id}-msg" name="message" rows="5" maxlength="4000" required placeholder="The more specific the better: ${esc(ask)}."></textarea></div>`
      + `<div class="fb-row fb-hp" aria-hidden="true"><label for="${id}-web">Leave this empty</label><input id="${id}-web" name="website" tabindex="-1" autocomplete="off"></div>`
      + `<div class="fb-row"><label class="fb-chk"><input type="checkbox" id="${id}-consent"> I&rsquo;d like a reply. Keep my email address for that.</label>`
      + `<input type="email" id="${id}-email" name="email" placeholder="Email address (optional)" aria-label="Email address, optional, only if you would like a reply" autocomplete="email" disabled></div>`
      + `<p class="fb-note">Messages are stored privately on this site&rsquo;s hosting and read only by the person who runs this site, to improve the ${esc(tool)}. The address of the page you were viewing, with the choices on screen, is attached. Your email, if you give it, is used only to reply and is deleted within 12 months. Please do not include details about individual pupils or staff.</p>`
      + `<p class="fb-act"><button type="submit" class="fb-send">Send</button> <span class="fb-status" role="status" aria-live="polite"></span></p>`
      + `</form>`;
    const f = sec.querySelector('form'), consent = f.querySelector(`#${id}-consent`), email = f.querySelector(`#${id}-email`), status = f.querySelector('.fb-status'), btn = f.querySelector('.fb-send');
    consent.addEventListener('change', () => { email.disabled = !consent.checked; if (consent.checked) email.focus(); else email.value = ''; });
    const say = (t, bad) => { status.textContent = t; status.classList.toggle('bad', !!bad); };
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = f.message.value.trim(); if (msg.length < 5) { say('Please write a little more.', true); f.message.focus(); return; }
      const body = {type: f.type.value, message: msg, consent: consent.checked, email: consent.checked ? email.value.trim() : '',
        page: location.pathname + location.search + location.hash, urn: urnNow(), website: f.website.value};
      btn.disabled = true; say('Sending…');
      try {
        const r = await fetch('/api/feedback', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) { f.reset(); email.disabled = true; say('Thank you. Your message has been received.'); }
        else say(j.error || 'Sorry, that did not send. Please try again later.', true);
      } catch (err) { say('Sorry, that did not send. Please check your connection and try again.', true); }
      btn.disabled = false;
    });
  }

  window.MDfeedback = {mount};
  const all = () => document.querySelectorAll('section#feedback[data-tool]').forEach(mount);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();
