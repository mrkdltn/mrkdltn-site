// Pages Function: /places/school/<urn>/ serves the one Places Explorer school page with that school's title and share tags.
// A static page per school would put the site over Cloudflare's file limit. No bindings: it reads the site's own files.
const SHARDS = 256;          // must match SHARDS in scripts/build_places.py and site/places/places.js
const PHASE = {P: 'primary', S: 'secondary'};

async function get({params, env, request}) {
  const urn = String(params.urn || '');
  const page = await env.ASSETS.fetch(new URL('/places/school/', request.url));
  if (!/^\d{5,7}$/.test(urn)) return page;
  const file = `/places/data/sch/${Number(urn) % SHARDS}.json`;
  let s = null;
  try {
    const r = await env.ASSETS.fetch(new URL(file, request.url));
    if (r.ok) s = (await r.json())[urn] || null;
  } catch (e) { /* fall through to the plain page */ }
  if (!s) return new Response(page.body, {status: 404, headers: page.headers});
  const title = `${s.n}: places · Places Explorer`;
  const desc = `Places, pupils and applications at ${s.n}${s.town ? ', ' + s.town : ''}, a ${PHASE[s.ph] || ''} school, beside its local authority and England, with its area's forecast. From the DfE's published statistics.`;
  const url = `https://mrkdltn.com/places/school/${urn}/`;
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('head', {element(e) { e.append(`<link rel="preload" href="${file}" as="fetch" crossorigin>`, {html: true}); }})          // the browser asks for the school's figures before any script has run
    .on('title', {element(e) { e.setInnerContent(title + ' · mrkdltn.com'); }})
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(`${s.n}: places`))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(url))
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', url); }})
    .transform(page);
}

// HEAD is answered as GET is (same status and headers, no body). Other methods go on to the static site.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
