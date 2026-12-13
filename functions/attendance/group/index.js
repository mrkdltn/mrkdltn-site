// Pages Function: /attendance/group/?k=<kind>&id=<id> serves the one areas-and-trusts page with that place's title and
// share tags, so a link sent to a colleague names the place. No bindings: it reads the site's own files, and falls
// back to the plain page whenever the place cannot be found.
const SH = {c: 0, w: 64, y: 0, a: 0};          // how many files a kind's places share; 0: each has its own (as in group.js)
const KIND = {t: 'the schools of this trust', c: 'schools in this parliamentary constituency', w: 'primary schools in this ward', y: 'schools in this ceremonial county', a: 'schools in this local authority'};

async function get({env, request}) {
  const page = await env.ASSETS.fetch(new URL('/attendance/group/', request.url));
  const u = new URL(request.url), k = u.searchParams.get('k') || '', id = u.searchParams.get('id') || '';
  if (k === 't') return Response.redirect(new URL('/attendance/', request.url).toString(), 302);          // trust pages are not published
  if (!Object.hasOwn(SH, k) || !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return page;
  const file = `/attendance/data/grp/${k}${SH[k] ? [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % SH[k] : '-' + id}.json`;
  let g = null;
  try {
    const r = await env.ASSETS.fetch(new URL(file, request.url));
    if (r.ok) g = (await r.json())[id] || null;
  } catch (e) { /* fall through to the plain page */ }
  if (!g || !g.name) return page;
  const title = `${g.name}: attendance`;
  const desc = `Overall, persistent and severe absence across ${KIND[k]}, ${g.name}, against England and year by year. From the DfE's published statistics.`;
  const url = `https://mrkdltn.com/attendance/group/?k=${k}&id=${encodeURIComponent(id)}`;
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('head', {element(e) { e.append(`<link rel="preload" href="${file}" as="fetch" crossorigin>`, {html: true}); }})          // the browser asks for the place's figures before any script has run
    .on('title', {element(e) { e.setInnerContent(title + ' · Attendance Explorer · mrkdltn.com'); }})
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(url))
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', url); }})
    .transform(page);
}

// HEAD is answered as GET is (same status and headers, no body): link checkers and some crawlers ask with HEAD,
// which used to fall through to the static 404. Other methods go on to the static site as before.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
