// Pages Function: /working/<urn>/ is the story (site/working/index.html) opened at one school, with that school's name in its title and
// share text. The share card is the same for every school and no figure is given here. No bindings. Anything else goes to /working/.
async function get({env, request, params}) {
  const urn = String(params.urn || ''), here = new URL(request.url), page = new URL('/working/', here);
  let s = null;
  if (/^\d{5,7}$/.test(urn)) {
    try {
      const r = await env.ASSETS.fetch(new URL(`/assets/home/working/${Number(urn) % 128}.json`, here));
      if (r.ok) s = (await r.json())[urn] || null;
    } catch (e) { /* treated as not found */ }
  }
  if (!s) return Response.redirect(page.toString(), 302);
  const title = `Show Your Working: ${s.n}`, text = `Guess the figures for ${s.n}, then see the real ones and how each was worked out. Or pick any other school in England.`;
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('title', {element(e) { e.setInnerContent(`${title} · mrkdltn.com`); }})
    .on('meta[name="description"]', set(text))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(text))
    .on('meta[property="og:url"]', set(`https://mrkdltn.com/working/${urn}/`))
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', 'https://mrkdltn.com/working/'); e.after('<meta name="robots" content="noindex">', {html: true}); }})
    .transform(await env.ASSETS.fetch(page));
}

export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
