// /api/draw: how a day's score in "Draw it yourself" compares with everyone else's.
//   POST {d: "2026-12-13", s: 82} adds one to the count of people who scored 82 that day, and answers with the comparison.
//   GET ?d=2026-12-13&s=82 answers with the comparison and adds nothing.
// What is kept is a tally: the day, the score and how many people got it. There is no row for a person, no time, no address
// and no identifier, so nothing here can be traced to anyone. Below FEW players no figures are given at all.
// The tally lives in the D1 database bound as FEEDBACK, in a table of its own; previews count into a separate table.
// The same person can be counted twice (a second browser, or a deliberate repeat): the price of not knowing who anyone is.
const FEW = 20;
const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
const isLive = (request) => /^(www\.)?mrkdltn\.com$/.test(new URL(request.url).hostname);
const ukDay = (t) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'}).format(t);

function read(d, s) {
  const score = typeof s === 'string' && /^\d{1,3}$/.test(s) ? +s : s;
  if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))) return null;
  return Number.isInteger(score) && score >= 0 && score <= 100 ? {d, s: score} : null;
}

async function ready(env, request) {
  const table = isLive(request) ? 'draw_scores' : 'draw_scores_preview';
  await env.FEEDBACK.prepare(`CREATE TABLE IF NOT EXISTS ${table} (day TEXT NOT NULL, score INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, score))`).run();
  return table;
}

async function compare(env, table, {d, s}) {
  const {results} = await env.FEEDBACK.prepare(`SELECT score, n FROM ${table} WHERE day = ?`).bind(d).all();
  let n = 0, sum = 0, below = 0;
  const bands = Array(10).fill(0);          // 0 to 9, 10 to 19 and so on, the last being 90 to 100
  for (const r of results || []) {
    n += r.n; sum += r.n * r.score; bands[Math.min(9, Math.floor(r.score / 10))] += r.n;
    if (r.score < s) below += r.n;
  }
  return json(n < FEW ? {ok: true, few: FEW} : {ok: true, n, mean: Math.round(sum / n), below, bands});
}

export async function onRequestPost({request, env}) {
  if (!env.FEEDBACK) return json({ok: false}, 503);
  if (!/^https:\/\/([a-z0-9-]+\.)?(mrkdltn\.com|mrkdltn-site\.pages\.dev)$/.test(request.headers.get('origin') || '')) return json({ok: false}, 403);
  let x;
  try { const b = await request.json(); x = read(b.d, b.s); } catch (e) { x = null; }
  if (!x) return json({ok: false}, 400);
  // a day's scores are taken on that day, and on the next from anyone who began before midnight; a preview can try any day
  if (isLive(request) && x.d !== ukDay(Date.now()) && x.d !== ukDay(Date.now() - 864e5)) return json({ok: false}, 409);
  const table = await ready(env, request);
  await env.FEEDBACK.prepare(`INSERT INTO ${table} (day, score, n) VALUES (?, ?, 1) ON CONFLICT (day, score) DO UPDATE SET n = n + 1`).bind(x.d, x.s).run();
  return compare(env, table, x);
}

export async function onRequestGet({request, env}) {
  if (!env.FEEDBACK) return json({ok: false}, 503);
  const q = new URL(request.url).searchParams, x = read(q.get('d'), q.get('s'));
  if (!x) return json({ok: false}, 400);
  return compare(env, await ready(env, request), x);
}

export async function onRequest() { return json({ok: false}, 405); }
