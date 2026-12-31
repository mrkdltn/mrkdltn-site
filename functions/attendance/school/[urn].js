// Pages Function: /attendance/school/<urn>/ serves the one school page with that school's title and share tags.
// A static page per school would put the site over Cloudflare's file limit. No bindings: it reads the site's own files.
const SHARDS = 512;          // must match SHARDS in scripts/build_attendance.py (check_attendance.sh checks it)
const PHASE = {P: 'primary', S: 'secondary', X: 'special'};

async function get({params, env, request}) {
  const urn = String(params.urn || '');
  const page = await env.ASSETS.fetch(new URL('/attendance/school/', request.url));
  if (!/^\d{5,7}$/.test(urn)) return page;
  const file = `/attendance/data/sch/${Number(urn) % SHARDS}.json`;
  let s = null;
  try {
    const r = await env.ASSETS.fetch(new URL(file, request.url));
    if (r.ok) s = (await r.json())[urn] || null;
  } catch (e) { /* fall through to the plain page */ }
  if (!s) return new Response(page.body, {status: 404, headers: page.headers});
  // one page a school (29 December 2026): a school with a page in the Ofsted Explorer is read there, attendance included. A summary
  // for governors (brief=) stays here. The part of an old link after the # travels with the redirect and opens the right section.
  const q = new URL(request.url).searchParams;
  if (s.oe && !q.has('brief')) { const to = new URL(`/explorer/school/${urn}/`, request.url); q.forEach((v, k) => { if (k !== 'tab') to.searchParams.set(k, v); }); to.searchParams.set('view', 'attendance'); return Response.redirect(to.toString(), 302); }
  const title = `${s.n}: attendance · Attendance Explorer`;
  const desc = `Absence at ${s.n}${s.town ? ', ' + s.town : ''}, a ${PHASE[s.ph] || ''} school, read against England and its local authority. From the DfE's published statistics.`;
  const url = `https://mrkdltn.com/attendance/school/${urn}/`;
  const set = (v) => ({element(e) { e.setAttribute('content', v); }});
  return new HTMLRewriter()
    .on('head', {element(e) { e.append([file, /^E\d{8}$/.test(s.la) ? `/attendance/data/bench/${s.la}.json` : null].filter(Boolean).map((f) => `<link rel="preload" href="${f}" as="fetch" crossorigin>`).join(''), {html: true}); }})          // the browser asks for the school's figures before any script has run
    .on('title', {element(e) { e.setInnerContent(title + ' · mrkdltn.com'); }})
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(`${s.n}: attendance`))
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
