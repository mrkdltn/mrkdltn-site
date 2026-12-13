// Pages Function: /draw/<key>/ is the home page opened at one "Draw it yourself" question, with that question's title and
// share card, which show the question and never the answer (scripts/home/draw.py). No bindings. An unknown key goes home.
async function get({env, request, params}) {
  const key = String(params.key || ''), home = new URL('/', request.url);
  let q = null;
  try {
    const r = await env.ASSETS.fetch(new URL('/assets/home/draw.json', request.url));
    if (r.ok) q = (await r.json()).find((x) => x.k === key) || null;
  } catch (e) { /* treated as not found */ }
  if (!q) return Response.redirect(home.toString(), 302);
  const page = await env.ASSETS.fetch(home);
  const url = `https://mrkdltn.com/draw/${key}/`, text = 'Draw what you think happened, then see the real line and your score out of 100.';
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('title', {element(e) { e.setInnerContent(`${q.q} · Mark Dalton`); }})
    .on('meta[name="description"]', set(text))
    .on('meta[property="og:title"]', set(`Draw it yourself: ${q.q}`))
    .on('meta[property="og:description"]', set(text))
    .on('meta[property="og:url"]', set(url))
    .on('meta[property="og:image"]', set(new URL(`/assets/home/draw/${key}.png`, request.url).toString()))
    .on('meta[property="og:image:type"]', set('image/png'))
    .on('meta[property="og:image:alt"]', set(`${q.q} An empty chart waits for a line to be drawn.`))
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', url); e.after('<meta name="robots" content="noindex">', {html: true}); }})
    .transform(page);
}

// HEAD is answered as GET is, without the body: link checkers and some crawlers ask with HEAD.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
