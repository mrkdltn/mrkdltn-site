// Pages Function: /embed/attendance/<page>?<the page's own state>&card=<chart id>#<the page's own state>
// serves an Attendance Explorer page so that another site may show one of its charts in a frame (Embed, 26 December 2026;
// preview until Mark's Go). The page is the tool's own file, read from the site, with /assets/embed.js added: it draws as
// it always does and then shows only the card that holds the chart (embed.js). The rest of the site still refuses to be
// framed (_headers); only these answers allow it. No bindings, nothing stored, nothing about the reader read.
// The pages' scripts find their kind of page by matching /attendance/<page>/ anywhere in the address, so the prefix is harmless.
const PAGES = /^(areas\/|group\/|patterns\/|school\/)$/;          // every page of the tool with charts (schools and Patterns since 29 December 2026)
const CARD = /^[A-Za-z][\w-]{0,60}$/;

async function get({env, request}) {
  const u = new URL(request.url);
  let rest = u.pathname.replace(/^\/embed\/attendance\/?/, '');
  if (rest && !rest.endsWith('/')) rest += '/';
  const card = u.searchParams.get('card') || '';
  const plain = new URL('/attendance/' + rest + u.search, u);
  plain.searchParams.delete('card');
  if (!PAGES.test(rest) || !CARD.test(card)) return Response.redirect(plain.toString(), 302);          // not something we embed: the page itself
  if (rest === 'group/' && u.searchParams.get('k') === 't') return Response.redirect(new URL('/attendance/', u).toString(), 302);          // trust pages are not published
  const page = await env.ASSETS.fetch(new URL('/attendance/' + rest, u));
  if (!page.ok) return page;
  const out = new HTMLRewriter()
    .on('html', {element(e) { e.setAttribute('data-embed', card); e.setAttribute('class', ((e.getAttribute('class') || '') + ' md-embed').trim()); }})
    .on('head', {element(e) { e.append('<meta name="robots" content="noindex"><link rel="stylesheet" href="/assets/embed.css"><script src="/assets/embed.js" defer></script>', {html: true}); }})
    .on('link[rel="canonical"]', {element(e) { e.setAttribute('href', 'https://mrkdltn.com' + plain.pathname + plain.search); }})
    .transform(page);
  const h = new Headers(out.headers);
  h.delete('X-Frame-Options'); h.delete('Content-Security-Policy'); h.delete('Content-Security-Policy-Report-Only');
  h.set('Content-Security-Policy', 'frame-ancestors *');
  h.set('X-Robots-Tag', 'noindex');
  return new Response(out.body, {status: out.status, headers: h});
}

// HEAD is answered as GET is, as the other page functions do; other methods go on to the static site.
export async function onRequest(ctx) {
  const m = ctx.request.method;
  if (m !== 'GET' && m !== 'HEAD') return ctx.next();
  const r = await get(ctx);
  return m === 'HEAD' ? new Response(null, {status: r.status, statusText: r.statusText, headers: r.headers}) : r;
}
