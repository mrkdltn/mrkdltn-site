// Pages Function: /guess/<day>/ is the game (site/guess/index.html) opened at one day's three questions, and with ?beat=<score>,
// from a shared result, its title and card ask whether the reader can beat that score. /guess/<key>/ opens one of the three
// questions first asked. /guess/team/#<code> is an invitation to a team. /guess/school/ is a page of its own (site/guess/school/), opened
// with a score in its title and card when the link has ?beat=; which school was played is after the #, so it is not known here. No title or card shows an answer (scripts/home/draw.py). No bindings. Anything else goes to /guess/.
async function get({env, request, params}) {
  const key = String(params.key || ''), here = new URL(request.url), page = new URL(key === 'school' ? '/guess/school/' : '/guess/', here), raw = here.searchParams.get('beat') || '';
  const beat = /^\d{1,3}$/.test(raw) ? Math.min(100, Number(raw)) : null;
  let title, card, alt, url = `https://mrkdltn.com/guess/${key}/`;
  let text = 'Three patterns in England’s schools. Say what you think happened, then see the real figures and your score out of 100.';
  if (/^\d{4}-\d\d-\d\d$/.test(key) && !Number.isNaN(Date.parse(key))) {
    const when = new Date(key + 'T00:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', timeZone: 'UTC'});
    title = beat == null ? `Educated Guess, ${when}` : `Can you beat ${beat}?`;
    card = beat == null ? 'daily' : `beat/${beat}`;
    alt = beat == null ? 'Three patterns a day. An empty chart waits for a line to be drawn.' : `Educated Guess. Can you beat ${beat} out of 100?`;
    if (beat != null) { url += `?beat=${beat}`; text = `Someone scored ${beat} out of 100 on three patterns in England’s schools. Make your own guesses.`; }
  } else if (key === 'school') {
    if (beat == null) return env.ASSETS.fetch(page);
    title = `I scored ${beat} on the school I know. How well do you know yours?`; card = `own/${beat}`; url += `?beat=${beat}`;
    alt = `How well do I know my school? ${beat} out of 100.`; text = 'Pick any school in England and guess its figures: its pupils, its absence, its results. Then see the real ones beside yours.';
  } else if (key === 'team') {          // an invitation to a team: which one is after the #, so it is not known here and not named
    title = 'Join my team on Educated Guess'; card = 'team'; alt = 'Educated Guess. Join my team. Four bars, the longest first.';
    text = 'Three questions a day about England’s schools. Pick a nickname, make your guesses and see who comes closest.';
  } else {
    let q = null;
    try {
      const r = await env.ASSETS.fetch(new URL('/assets/home/draw.json', here));
      if (r.ok) q = (await r.json()).find((x) => x.k === key) || null;
    } catch (e) { /* treated as not found */ }
    if (!q) return Response.redirect(page.toString(), 302);
    title = `Educated Guess: ${q.q}`; card = key; alt = `${q.q} An empty chart waits for a line to be drawn.`;
  }
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('title', {element(e) { e.setInnerContent(`${title} · mrkdltn.com`); }})
    .on('meta[name="description"]', set(text))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(text))
    .on('meta[property="og:url"]', set(url))
    .on('meta[property="og:image"]', set(new URL(`/assets/home/draw/${card}.png`, here).toString()))
    .on('meta[property="og:image:alt"]', set(alt))
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', `https://mrkdltn.com${page.pathname}`); e.after('<meta name="robots" content="noindex">', {html: true}); }})
    .transform(await env.ASSETS.fetch(page));
}

// HEAD is answered as GET is, without the body: link checkers and some crawlers ask with HEAD.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
