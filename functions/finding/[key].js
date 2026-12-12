// Pages Function: /finding/<key>/ is the home page opened at one finding, with that finding's own title, share card and
// text, so a link sent or posted shows what it is about. The findings and their cards are written at build
// (scripts/home/findings.py, cards.py). No bindings. A finding that has dropped out since it was shared goes to the home page.
async function get({env, request, params}) {
  const key = String(params.key || ''), home = new URL('/', request.url);
  let f = null, built = '';
  try {
    const r = await env.ASSETS.fetch(new URL('/assets/home/findings.json', request.url));
    if (r.ok) { const j = await r.json(); f = j.f.find((x) => x.k === key) || null; built = j.built; }
  } catch (e) { /* treated as not found */ }
  if (!f) return Response.redirect(home.toString(), 302);
  const page = await env.ASSETS.fetch(home);
  const url = `https://mrkdltn.com/finding/${key}/`;
  const image = new URL(`/assets/home/cards/${key}.png?v=${built}`, request.url).toString();
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  const text = (v) => ({element(e) { e.setInnerContent(v); }});
  const res = new HTMLRewriter()
    .on('title', text(`${f.t.replace(/\.$/, '')} · Mark Dalton`))
    .on('meta[name="description"]', set(f.d))
    .on('meta[property="og:title"]', set(f.t))
    .on('meta[property="og:description"]', set(`${f.d} Source: ${f.s}.`))
    .on('meta[property="og:url"]', set(url))
    .on('meta[property="og:image"]', set(image))
    .on('meta[property="og:image:type"]', set('image/png'))
    .on('meta[property="og:image:alt"]', set(`${f.b}. ${f.t} ${f.d}`))
    // one page among hundreds that differ by a paragraph: for sharing, not for search results
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', url); e.after('<meta name="robots" content="noindex">', {html: true}); }})
    .on('#fd .fd-b', text(f.b)).on('#fd .fd-t', text(f.t)).on('#fd .fd-d', text(f.d)).on('#fd .fd-s', text(`${f.n}. Source: ${f.s}.`))
    .on('#fd .fd-a a', {element(e) { e.setAttribute('href', f.u); e.setInnerContent(f.c); }})
    .transform(page);
  return res;
}

// HEAD is answered as GET is, without the body: link checkers and some crawlers ask with HEAD.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
