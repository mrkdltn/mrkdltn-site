// Pages Function: the Ofsted Explorer's school pages and their share images.
//
//   /explorer/school/<URN>/           the one template (site/explorer/school/index.html) with this school's title,
//                                     description, canonical, share tags, structured data and the name, details line
//                                     and first finding written in, so crawlers and readers see them without JavaScript
//   /explorer/school/<URN>/card.png   this school's 1200 x 630 share image, cut from its shard's image file
//
// A file per school would put the site over Cloudflare Pages' 20,000-file limit once primary schools are added.
// No bindings: it reads the site's own files, written by scripts/build_pages.py (docs/school-pages-function.md).
// An address for a school the Explorer does not hold gets the site's own 404 page, as it did before.
const SHARDS = 256; // must match SHARDS in scripts/build_pages.py
const ORIGIN = 'https://mrkdltn.com';
const FALLBACK_IMG = ['/writing/ofsted-report-cards/img/explorer-card.png', 1600, 900];
// one image shared by every primary school with no report card yet (scripts/build_pages.py, primary_card)
const SHARED_IMG = '/explorer/data/pages/primary.png';

async function record(env, url, urn) {
  try {
    const r = await env.ASSETS.fetch(new URL(`/explorer/data/pages/${Number(urn) % SHARDS}.json`, url));
    if (r.ok) return (await r.json())[urn] || null;
  } catch (e) { /* treated as unknown */ }
  return null;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function structured(s, urn, url) {
  const school = {'@type': 'School', name: s.n,
    identifier: {'@type': 'PropertyValue', propertyID: 'URN', value: urn},
    sameAs: 'https://get-information-schools.service.gov.uk/Establishments/Establishment/Details/' + urn};
  if (s.p || s.t) school.address = Object.assign({'@type': 'PostalAddress', addressCountry: 'GB'},
    s.t ? {addressLocality: s.t} : {}, s.p ? {postalCode: s.p} : {});
  const ld = {'@context': 'https://schema.org', '@type': 'WebPage', '@id': url, url, name: s.n + ' · Ofsted Explorer',
    description: s.d, inLanguage: 'en-GB', isAccessibleForFree: true,
    isPartOf: {'@type': 'WebSite', name: 'Ofsted Explorer', url: ORIGIN + '/explorer/'},
    author: {'@type': 'Person', '@id': ORIGIN + '/#person', name: 'Mark Dalton', url: ORIGIN + '/'},
    about: school};
  return '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n';
}

async function page(env, request, url, urn, s) {
  const tpl = await env.ASSETS.fetch(new URL('/explorer/school/', url));
  if (!tpl.ok) return tpl;
  const canonical = `${ORIGIN}/explorer/school/${urn}/`;
  // a preview names its own image, as site_meta.preview_images() does, so a share debugger can fetch it there
  const host = /\.mrkdltn-site\.pages\.dev$/.test(url.hostname) ? url.origin : ORIGIN;
  const img = s.i ? [`${host}/explorer/school/${urn}/card.png`, 1200, 630] : s.g ? [host + SHARED_IMG, 1200, 630] : [host + FALLBACK_IMG[0], FALLBACK_IMG[1], FALLBACK_IMG[2]];
  const set = (v) => ({element(e) { e.setAttribute('content', String(v)); }});
  let rw = new HTMLRewriter()
    .on('meta[name="robots"]', {element(e) { e.remove(); }})
    .on('title', {element(e) { e.setInnerContent(s.n + ' · Ofsted Explorer'); }})
    .on('meta[name="description"]', set(s.d))
    .on('link[rel="canonical"]', {element(e) {
      e.setAttribute('href', canonical);
      // dash.js reads the school from this tag (no inline script, for the CSP)
      e.before(`<meta name="oe-urn" content="${esc(urn)}">\n`, {html: true});
    }})
    .on('meta[property="og:title"]', set(s.n))
    .on('meta[property="og:description"]', set(s.d))
    .on('meta[property="og:url"]', set(canonical))
    .on('meta[property="og:image"]', set(img[0]))
    .on('meta[property="og:image:width"]', set(img[1]))
    .on('meta[property="og:image:height"]', set(img[2]))
    .on('head', {element(e) { e.append(structured(s, urn, canonical), {html: true}); }});
  if ((s.i || s.g) && s.a) rw = rw.on('meta[property="og:image:alt"]', set(s.a));
  if (s.m) {
    // the name, details line and first finding, as prerender.py writes them; the page's own script keeps them if they match
    rw = rw
      .on('html', {element(e) { if (s.c) e.setAttribute('class', s.c); }})
      .on('p.oe-school[data-draw="sname"]', {element(e) { e.setAttribute('data-pre', urn); e.setInnerContent(s.n); }})
      .on('p.oe-meta[data-draw="smeta"]', {element(e) { e.setAttribute('data-pre', urn); e.setInnerContent(s.m, {html: true}); }})
      .on('a#oe-att', {element(e) { e.setAttribute('href', '/attendance/school/' + urn + '/'); }})
      .on('a#oe-cmp', {element(e) { if (s.x) e.setAttribute('href', '/explorer/compare/#u=' + urn); else e.setAttribute('hidden', ''); }});
    if (s.v) rw = rw.on('div.oe-story[data-draw="story"]', {element(e) { e.setAttribute('data-pre', urn); e.setInnerContent(s.v, {html: true}); }});
  }
  const headers = new Headers(tpl.headers);
  headers.delete('etag'); headers.delete('content-length'); // the template's, not this page's
  const out = rw.transform(new Response(tpl.body, {status: 200, headers}));
  return request.method === 'HEAD' ? new Response(null, {status: 200, headers: out.headers}) : out;
}

async function image(env, request, url, urn, s) {
  if (!s.i) return env.ASSETS.fetch(request);
  const [off, len, hash] = s.i;
  const etag = `"${hash}"`;
  const headers = {'Content-Type': 'image/png', 'Content-Length': String(len), ETag: etag,
    'Cache-Control': 'public, max-age=0, must-revalidate'};
  if ((request.headers.get('If-None-Match') || '').includes(etag)) return new Response(null, {status: 304, headers});
  if (request.method === 'HEAD') return new Response(null, {status: 200, headers});
  const bin = new URL(`/explorer/data/pages/${Number(urn) % SHARDS}.png.bin`, url);
  const r = await env.ASSETS.fetch(new Request(bin, {headers: {Range: `bytes=${off}-${off + len - 1}`}}));
  let body;
  if (r.status === 206) body = r.body;
  else if (r.ok) body = (await r.arrayBuffer()).slice(off, off + len); // no range support: cut it out here
  else return env.ASSETS.fetch(request);
  return new Response(body, {status: 200, headers});
}

export async function onRequest({request, env, params}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
  const url = new URL(request.url);
  const urn = String(params.urn || '');
  const rest = [].concat(params.rest || []).join('/');
  if (!/^\d{5,7}$/.test(urn) || !(rest === '' || rest === 'card.png')) return env.ASSETS.fetch(request);
  if (rest === '' && !url.pathname.endsWith('/')) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 308);
  const s = await record(env, url, urn);
  if (!s) return env.ASSETS.fetch(request); // the site's 404 page, with a 404 status
  return rest === 'card.png' ? image(env, request, url, urn, s) : page(env, request, url, urn, s);
}
