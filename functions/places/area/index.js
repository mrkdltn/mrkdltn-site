// Pages Function: /places/area/?k=<kind>&id=<id> serves the one area page of the Places Explorer with that area's title
// and share tags, so a link sent to a colleague names the place. No bindings: it reads the site's own search index of
// areas (groups.json), and falls back to the plain page whenever the area cannot be found.
const KIND = {r: 'region', a: 'local authority', p: 'planning area', c: 'parliamentary constituency'};

async function get({env, request}) {
  const page = await env.ASSETS.fetch(new URL('/places/area/', request.url));
  const u = new URL(request.url), k = u.searchParams.get('k') || '', id = u.searchParams.get('id') || '';
  if (!Object.hasOwn(KIND, k) || !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return page;
  let name = null;
  try {
    const r = await env.ASSETS.fetch(new URL('/places/data/groups.json', request.url));
    if (r.ok) { const g = (await r.json()).data; for (let i = 0; i < g.id.length; i++) if (g.id[i] === id && g.k[i] === k) { name = g.name[i]; break; } }
  } catch (e) { /* fall through to the plain page */ }
  if (!name) return page;
  const title = `${name}: school places`;
  const desc = `School places, pupils and applications across the schools of ${name}, a ${KIND[k]} in England: unfilled places, first preferences offered and the local authority's forecast. From the DfE's published statistics.`;
  const url = `https://mrkdltn.com/places/area/?k=${k}&id=${encodeURIComponent(id)}`;
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('title', {element(e) { e.setInnerContent(title + ' · Places Explorer · mrkdltn.com'); }})
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(url))
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', url); }})
    .transform(page);
}

// HEAD is answered as GET is (same status and headers, no body); other methods go on to the static site.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
