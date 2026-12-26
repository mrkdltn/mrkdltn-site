// Leaves no trace on the live site: in every browser page a review opens, the Cloudflare beacon and anything that is not a read (GET or HEAD) never leaves
// the browser. So a review adds no visit, no feedback and no score. Loaded first by the other scripts, and with `node --require` in front of the site's
// own checks, whose pages it covers without changing them (REVIEW_BASE points checks written for http://localhost:8765 at another address).
const { chromium } = require('playwright');
const BEACON = /cloudflareinsights\.com|\/cdn-cgi\/(rum|beacon)/, SITE = /^(mrkdltn\.com|www\.mrkdltn\.com|([a-z0-9-]+\.)?mrkdltn-site\.pages\.dev|localhost|127\.0\.0\.1)$/;
const blocked = [];
function verdict(url, method) { return BEACON.test(url) ? 'beacon' : !/^(GET|HEAD)$/.test(method) ? 'write' : null; }
async function hush(ctx) {
  // the routes below miss a request sent as a page closes, so the page itself is stopped from making one
  await ctx.addInitScript(() => { const fix = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: false, writable: false }); } catch (e) { /* already set */ } };
    fix(Navigator.prototype, 'sendBeacon', () => true); const f = window.fetch; fix(window, 'fetch', function (u, o) { const m = String((o && o.method) || (u && u.method) || 'GET').toUpperCase(); return m === 'GET' || m === 'HEAD' ? f.apply(window, arguments) : Promise.reject(new TypeError('stopped by the review browser: ' + m)); }); });
  await ctx.route('**/*', (r) => { const q = r.request(), why = verdict(q.url(), q.method());
    if (why) { blocked.push({ why, method: q.method(), url: q.url() }); return r.abort('blockedbyclient').catch(() => {}); } return r.fallback().catch(() => {}); });
  return ctx;
}
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const b = await launch(...a), nc = b.newContext.bind(b);
  b.newContext = async (o = {}) => { const c = await hush(await nc({ ...o, serviceWorkers: 'block' })), np = c.newPage.bind(c);
    if (process.env.REVIEW_BASE) c.newPage = async () => { const p = await np(), go = p.goto.bind(p); p.goto = (u, x) => go(u.replace('http://localhost:8765', process.env.REVIEW_BASE), x); return p; };
    return c; };
  b.newPage = async (o) => { const c = await b.newContext(o), p = await c.newPage(); p.once('close', () => c.close().catch(() => {})); return p; };
  return b;
};
module.exports = { chromium, blocked, verdict, SITE };
