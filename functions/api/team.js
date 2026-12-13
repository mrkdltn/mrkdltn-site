// /api/team: small groups who compare their daily scores in "Educated Guess". No accounts: a team is a secret link, and a player is
// a nickname and a key that only their own browser holds.
//   POST {do: "look", code}                          the team's name and size, for someone holding its link
//   POST {do: "make", team, nick}                    a new team and its first player, who can remove others
//   POST {do: "join", code, nick}                    a new player
//   POST {do: "view", code, id, key, d, scores}      the table for a day; scores: [{d, s}] are the player's own, the first for a day counts
//   POST {do: "leave", code, id, key, who}           the player's nickname and scores are deleted (or another's, by the first player)
// What is kept: the team's name and its code, each player's nickname, a hash of their key, and their score for each day. No email, no
// address, no time of day. Scores go after KEEP days, and a team nobody has opened for IDLE days goes altogether.
// The code never appears in an address the server sees: links carry it after a #. Names are only ever shown as text, to the team.
// Tables live in the D1 database bound as FEEDBACK; previews use their own.
const MOST = 50, NEW = 300, KEEP = 35, IDLE = 60;
const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
const isLive = (request) => /^(www\.)?mrkdltn\.com$/.test(new URL(request.url).hostname);
const ukDay = (t) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'}).format(t);
const shift = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));
const monday = (d) => shift(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';          // 31 letters and figures, none easily mistaken for another
const word = (n) => { const out = []; while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 248 && out.length < n) out.push(ABC[b % 31]); return out.join(''); };
const hash = async (k) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map((b) => b.toString(16).padStart(2, '0')).join('');
// letters of any alphabet, figures, spaces and a little punctuation: no links, no invisible characters, nothing that reverses text
const name = (v, max) => { const s = typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim() : ''; return s.length >= 1 && s.length <= max && /^[\p{L}\p{M}\p{N} '’&.,!?()-]+$/u.test(s) && /[\p{L}\p{N}]/u.test(s) && !/\w\.\w{2,}|www|http/i.test(s) ? s : null; };

async function open(env, live) {
  const x = live ? '' : '_preview', T = {g: `team_groups${x}`, p: `team_players${x}`, s: `team_scores${x}`}, db = env.FEEDBACK;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS ${T.g} (code TEXT PRIMARY KEY, name TEXT NOT NULL, made TEXT NOT NULL, seen TEXT NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS ${T.p} (id TEXT PRIMARY KEY, code TEXT NOT NULL, nick TEXT NOT NULL, low TEXT NOT NULL, key TEXT NOT NULL, first INTEGER NOT NULL DEFAULT 0, UNIQUE (code, low))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS ${T.s} (id TEXT NOT NULL, day TEXT NOT NULL, score INTEGER NOT NULL, PRIMARY KEY (id, day))`),
  ]);
  return T;
}

export async function onRequestPost({request, env}) {
  if (!env.FEEDBACK) return json({ok: false}, 503);
  if (!/^https:\/\/([a-z0-9-]+\.)?(mrkdltn\.com|mrkdltn-site\.pages\.dev)$/.test(request.headers.get('origin') || '')) return json({ok: false}, 403);
  let b;
  try { const t = await request.text(); b = t.length < 8000 ? JSON.parse(t) : null; } catch (e) { b = null; }
  if (!b || typeof b !== 'object') return json({ok: false}, 400);
  const db = env.FEEDBACK, live = isLive(request), T = await open(env, live), now = ukDay(Date.now());
  const one = (q, ...a) => db.prepare(q).bind(...a).first(), run = (q, ...a) => db.prepare(q).bind(...a).run();

  const add = async (code, nick, first) => {
    const id = word(12), key = word(26);
    // the limit and the nickname are settled by the database itself, so two people joining at once cannot both slip through
    const r = await run(`INSERT OR IGNORE INTO ${T.p} (id, code, nick, low, key, first) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM ${T.p} WHERE code = ?) < ${MOST}`, id, code, nick, nick.toLowerCase(), await hash(key), first, code);
    return r.meta.changes ? {id, key} : null;
  };

  if (b.do === 'make') {
    const team = name(b.team, 30), nick = name(b.nick, 20);
    if (!team || !nick) return json({ok: false, why: team ? 'nick' : 'team'}, 400);
    await tidy(db, T, now);
    if ((await one(`SELECT COUNT(*) AS n FROM ${T.g} WHERE made = ?`, now)).n >= NEW) return json({ok: false, why: 'busy'}, 429);
    const code = word(12);
    await run(`INSERT INTO ${T.g} (code, name, made, seen) VALUES (?, ?, ?, ?)`, code, team, now, now);
    return json({ok: true, code, team, nick, ...(await add(code, nick, 1))});
  }

  const code = typeof b.code === 'string' && /^[a-z2-9]{12}$/.test(b.code) ? b.code : '', g = code && await one(`SELECT name, seen FROM ${T.g} WHERE code = ?`, code);
  if (!g) return json({ok: false, why: 'gone'}, 404);
  if (b.do === 'look') return json({ok: true, team: g.name, n: (await one(`SELECT COUNT(*) AS n FROM ${T.p} WHERE code = ?`, code)).n});
  if (b.do === 'join') {
    const nick = name(b.nick, 20);
    if (!nick) return json({ok: false, why: 'nick'}, 400);
    const p = await add(code, nick, 0);
    if (p) return json({ok: true, code, team: g.name, nick, ...p});
    return json({ok: false, why: await one(`SELECT 1 AS y FROM ${T.p} WHERE code = ? AND low = ?`, code, nick.toLowerCase()) ? 'taken' : 'full'}, 409);
  }

  // everything from here on is for a player of the team, shown by their key
  const me = typeof b.id === 'string' && typeof b.key === 'string' && b.key.length < 100 ? await one(`SELECT id, first FROM ${T.p} WHERE id = ? AND code = ? AND key = ?`, b.id, code, await hash(b.key)) : null;
  if (!me) return json({ok: false, why: 'out'}, 410);
  if (b.do === 'leave') {
    const who = typeof b.who === 'string' && b.who !== me.id ? b.who : me.id;
    if (who !== me.id && (!me.first || !await one(`SELECT 1 AS y FROM ${T.p} WHERE id = ? AND code = ?`, who, code))) return json({ok: false}, 403);
    const q = [db.prepare(`DELETE FROM ${T.s} WHERE id = ?`).bind(who), db.prepare(`DELETE FROM ${T.p} WHERE id = ? AND code = ?`).bind(who, code), db.prepare(`DELETE FROM ${T.g} WHERE code = ? AND NOT EXISTS (SELECT 1 FROM ${T.p} WHERE code = ?)`).bind(code, code)];
    if (who === me.id && me.first) q.splice(2, 0, db.prepare(`UPDATE ${T.p} SET first = 1 WHERE id = (SELECT id FROM ${T.p} WHERE code = ? ORDER BY rowid LIMIT 1)`).bind(code));          // the next player takes over
    await db.batch(q);
    return json({ok: true});
  }
  if (b.do !== 'view') return json({ok: false}, 400);

  // a live day's score is taken on that day, and on the next from anyone who began before midnight; a preview can try any day
  const fine = (d) => isDay(d) && (!live || d === now || d === shift(now, -1));
  const put = (Array.isArray(b.scores) ? b.scores : []).slice(0, 2).filter((x) => x && fine(x.d) && Number.isInteger(x.s) && x.s >= 0 && x.s <= 100);
  if (put.length) await db.batch(put.map((x) => db.prepare(`INSERT OR IGNORE INTO ${T.s} (id, day, score) VALUES (?, ?, ?)`).bind(me.id, x.d, x.s)));
  if (g.seen !== now) { await run(`UPDATE ${T.g} SET seen = ? WHERE code = ?`, now, code); await tidy(db, T, now); }
  const d = isDay(b.d) ? b.d : now;
  const {results} = await db.prepare(`SELECT p.id, p.nick, p.first, MAX(CASE WHEN s.day = ? THEN s.score END) AS today, COALESCE(SUM(s.score), 0) AS week, COUNT(s.score) AS days FROM ${T.p} p LEFT JOIN ${T.s} s ON s.id = p.id AND s.day BETWEEN ? AND ? WHERE p.code = ? GROUP BY p.id ORDER BY today IS NULL, today DESC, p.low`).bind(d, monday(d), d, code).all();
  return json({ok: true, team: g.name, first: !!me.first, players: results.map((r) => ({nick: r.nick, s: r.today, w: r.week, n: r.days, ...(r.id === me.id ? {me: 1} : me.first ? {id: r.id} : {})}))});
}

async function tidy(db, T, now) {
  const old = shift(now, -IDLE);
  await db.batch([
    db.prepare(`DELETE FROM ${T.s} WHERE day < ? OR id IN (SELECT p.id FROM ${T.p} p JOIN ${T.g} g ON g.code = p.code WHERE g.seen < ?)`).bind(shift(now, -KEEP), old),
    db.prepare(`DELETE FROM ${T.p} WHERE code IN (SELECT code FROM ${T.g} WHERE seen < ?)`).bind(old),
    db.prepare(`DELETE FROM ${T.g} WHERE seen < ?`).bind(old),
  ]);
}

export async function onRequest() { return json({ok: false}, 405); }
