// The weekly pulse: scripts only, no opinion. Says nothing unless something is worse than the last time it ran.
//   node scripts/review/pulse.cjs [address] --part pages|tasks|speed|every [--all]
// --all prints everything it found, worse or not. `every` runs the three parts one after another (two to three minutes); each remembers its own last run.
// Runs the site's own checks as they are (ux_tasks.cjs, check_attendance_ux.js, measure.mjs, the page rules in check_meta.py) with quiet.cjs in front of them,
// and adds what they do not cover: links, sideways scroll, the age of the data, deadlines that have passed, and the rules in CLAUDE.md a script can test.
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { ROOT, priv, terms, finder } = require('./paths.cjs'), { chromium, SITE } = require('./quiet.cjs');
const argv = process.argv.slice(2), at = argv.indexOf('--part'), part = at < 0 ? null : argv.splice(at, 2)[1], all = argv.includes('--all'), BASE = (argv.find((a) => !a.startsWith('--')) || 'https://mrkdltn.com').replace(/\/$/, ''), LIVE = 'https://mrkdltn.com';
if (!/^(pages|tasks|speed|every)$/.test(part || '')) { console.error('node scripts/review/pulse.cjs [address] --part pages|tasks|speed|every [--all]'); process.exit(1); }
if (!SITE.test(new URL(BASE).hostname)) { console.error('only the site, its previews and a local copy'); process.exit(1); }
// how old each kind of data may be before it is worth a look, in days: [name, file, where the date is, days]
const AGE = [['Ofsted report cards', '/explorer/data/build.json', (d) => d.latest_published, 14], ['Attendance, this year so far', '/attendance/data/core.json', (d) => d.release.in_year.published, 28],
  ['Attendance, two terms by school', '/attendance/data/core.json', (d) => d.release.autumn_spring.published, 380], ['Attendance, full year by school', '/attendance/data/core.json', (d) => d.release.full_year.published, 380]];
const LOOK = ['/', '/explorer/', '/explorer/school/141741/', '/attendance/', '/attendance/areas/', '/attendance/patterns/', '/curriculum/', '/guess/', '/working/', '/contact/'];
const SPEED = ['/', '/explorer/school/141741/', '/attendance/school/141741/', '/curriculum/'];
let found = {}, gaps = []; const add = (id, text) => { found[id] = text; };          // id stays the same from week to week, so that new faults can be told from old
const today = new Date(), run = (cmd, args, env = {}) => new Promise((ok) => { let stdout = '', stderr = ''; const c = spawn(cmd, args, { cwd: ROOT, timeout: 300000, env: { ...process.env, ...env } }); c.stdout.on('data', (d) => stdout += d); c.stderr.on('data', (d) => stderr += d); c.on('error', (e) => ok({ status: 1, stdout, stderr: String(e) })); c.on('close', (status) => ok({ status, stdout, stderr })); });
const get = async (u, o = {}) => { for (let i = 0; ; i++) try { return await fetch(u, { signal: AbortSignal.timeout(30000), ...o }); } catch (e) { if (i) return null; } };
const text = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|li|h\d|td|div)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/&amp;/g, '&');
const pool = async (list, n, f) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); };

const quiet = ['--require', path.join(__dirname, 'quiet.cjs')];
async function pagesPart() {
  // 1. every page that is not one of thousands alike, and the links on them
  const sm = await get(BASE + '/sitemap.xml').then((r) => r && r.ok ? r.text() : ''), locs = [...sm.matchAll(/<loc>([^<]+)/g)].map((m) => m[1].replace(LIVE, ''));
  if (!locs.length) add('sitemap', 'sitemap.xml could not be read');
  const pages = new Map(), links = new Map(); const want = [...new Set([...LOOK, ...locs.filter((l) => !/^\/explorer\/(school\/|week\/20)/.test(l))])];
  await pool(want, 6, async (p) => { const r = await get(BASE + p); if (!r || !r.ok) return add('page ' + p, `${p} answered ${r ? r.status : 'nothing'}`); pages.set(p, await r.text()); });
  for (const [p, h] of pages) for (const m of h.matchAll(/<a\b[^>]*\shref="([^"#]+)/g)) { let u; try { u = new URL(m[1].replace(/&amp;/g, '&'), LIVE + p); } catch (e) { add('link ' + m[1], `${p} has a link that is not an address: ${m[1]}`); continue; } if (!/^https?:/.test(u.protocol)) continue; const k = u.href.replace(LIVE, ''); if (!links.has(k)) links.set(k, p); }
  // the parts that wait on the network run together; the timed ones (4 and 5) run afterwards, on a quiet machine
  const linksJob = async () => { let away = 0; await pool(links, 16, async ([u, from]) => { if (pages.has(u)) return; const own = u.startsWith('/'), r = await get(own ? BASE + u : u, { headers: { 'user-agent': 'Mozilla/5.0 link check' } }); if (!own && (!r || ![200, 404, 410].includes(r.status))) { if (r) await r.body?.cancel(); return away++; }
    if (!r || !r.ok) add('link ' + u, `${from} links to ${u}, which answered ${r ? r.status : 'nothing'}`); if (r) await r.body?.cancel(); });
  if (away) gaps.push(`${away} links to other sites could not be checked from here`); };
  // 2. share tags and descriptions, by the build's own rules
  const tagsJob = async () => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-'));
  for (const [p, h] of pages) { const f = path.join(tmp, p.split(/[?#]/)[0], p.endsWith('/') ? 'index.html' : ''); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, h); }
  const py = await run(process.platform === 'win32' ? 'python' : 'python3', ['-c', 'import sys,os;sys.path.insert(0,"scripts");import check_meta as c;c.SITE=sys.argv[1];c.image_problems=lambda *a:[]\nfor r,_,fs in os.walk(c.SITE):\n for f in fs:\n  p=os.path.join(r,f)\n  for x in c.check(p,{}): print(os.path.relpath(p,c.SITE).replace(os.sep,"/")+": "+x)', tmp]);
  if (py.status) gaps.push('share tags were not checked: ' + (py.stderr || String(py.error)).trim().split('\n').pop()); else py.stdout.split('\n').filter(Boolean).forEach((l) => add('tags ' + l, l)); fs.rmSync(tmp, { recursive: true, force: true }); };
  // 3. pages in a browser: errors and sideways scroll
  const browserJob = async () => { const b = await chromium.launch(); await Promise.all([375, 1400].map(async (w) => { const c = await b.newContext({ viewport: { width: w, height: 850 } });
    for (const u of LOOK) { const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && !/cloudflareinsights|ERR_BLOCKED_BY_CLIENT/.test(m.text() + m.location().url) && errs.push(m.text()));
      try { await p.goto(BASE + u, { timeout: 60000 }); await p.waitForTimeout(2500); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) add(`sideways ${w} ${u}`, `${u} scrolls sideways at ${w} px`); } catch (e) { errs.push('did not load: ' + e.message.split('\n')[0]); }
      if (errs.length) add(`errors ${w} ${u}`, `${u} at ${w} px: ${errs[0].slice(0, 200)}`); await p.close(); } await c.close(); })); await b.close(); };
  const attendanceJob = async () => { const shots = priv('pulse', 'attendance', 'x'), at = await run(process.execPath, [...quiet, 'scripts/check_attendance_ux.js', path.dirname(shots)], { REVIEW_BASE: BASE });
  const ate = (at.stdout || '').match(/errors: (\[[\s\S]*\])/); if (at.status || !ate) add('attendance visitor', 'the Attendance visitor check failed: ' + (at.stderr || '').split('\n').find((l) => /Error/.test(l))); else if (ate[1] !== '[]') { const l = ate[1].split('\n').filter((x) => /\w/.test(x) && !/ERR_BLOCKED_BY_CLIENT/.test(x)); if (l.length) add('attendance visitor', 'Attendance visitor check: ' + l[0].trim()); } };
  await Promise.all([linksJob(), tagsJob(), browserJob(), attendanceJob()]);
  // 6. the age of the data, and dates that have passed
  for (const [name, f, when, days] of AGE) { try { const d = when(await (await get(BASE + f)).json()), n = Math.floor((today - new Date(d)) / 864e5); if (!(n >= 0)) throw 0; if (n > days) add('age ' + name, `${name}: the latest is ${d}, ${n} days ago (expected within ${days})`); } catch (e) { add('age ' + name, `${name}: no date could be read from ${f}`); } }
  const MON = 'January February March April May June July August September October November December'.split(' '), COMING = '\\b(closes?|closing|open until|deadline(?: is| of)?|respond by|reply by|apply by|will be published|is due|are due|due|expected|next release)\\b[^.;0-9]{0,30}(?:at [0-9:.apm]+ )?(?:on |in |by )?';
  for (const [p, h] of pages) if (!/\/updates\/|\/writing\/./.test(p)) for (const s of text(h).split(/(?<=[.?!])\s+|\n/)) for (const m of s.matchAll(new RegExp(COMING + '(?:(\\d{1,2}) )?(' + MON.join('|') + ') (20\\d\\d)', 'gi'))) { const mo = MON.findIndex((x) => x.toLowerCase() === m[3].toLowerCase()), d = m[2] ? Date.UTC(+m[4], mo, +m[2], 23, 59) : Date.UTC(+m[4], mo + 1, 0, 23, 59); if (d < today) add(`date ${p} ${m[0]}`, `${p} still reads as if this were to come: "${s.trim().slice(0, 160)}"`); }
  // 7. rules a script can test
  const list = terms(); if (!list || !list.length) gaps.push('private-terms.txt is empty, so the pages were not checked for private terms'); const find = finder(list || []);
  for (const [p, h] of pages) { if (find(text(h)) >= 0) add('private ' + p, `${p} holds a private term (line in private-terms.txt not shown here)`);
    if (/^\/(explorer|attendance|curriculum|guess|working)\//.test(p)) { const t = (h.match(/<title>([^<]*)/) || [])[1] || '', f = (h.match(/<footer[\s\S]*?<\/footer>/) || [''])[0]; if (/Mark Dalton/.test(t)) add('name title ' + p, `${p}: a tool's title carries the name (rule 11)`); if (/Mark Dalton/.test(text(f))) add('name footer ' + p, `${p}: a tool's footer carries the name (rule 11)`); } }
  const tr = await get(BASE + '/attendance/data/grp/t-1337.json'); if (tr && tr.ok && /json/.test(tr.headers.get('content-type') || '')) add('trusts', 'a trust data file is published');
  const css = await get(BASE + '/explorer/explorer.css').then((r) => r && r.ok ? r.text() : ''), js = await get(BASE + '/explorer/app.js').then((r) => r && r.ok ? r.text() : ''); for (const c of ['0176E0', '33903C', '5CD168', 'FF8341', 'CE1E02']) if (css && js && !(css + js).toUpperCase().includes(c)) add('grade ' + c, `the report-card colour #${c} is no longer in the Ofsted Explorer (rule 6)`);
}
async function tasksPart() {
  // 4. the site's own journeys
  const ids = [...fs.readFileSync(path.join(ROOT, 'scripts', 'ux_tasks.cjs'), 'utf8').matchAll(/^task\('(T\d+)'/gm)].map((m) => m[1]), lanes = Math.max(1, Math.min(3, os.cpus().length - 1)), ux = [];
  await Promise.all(Array.from({ length: lanes }, async (_, i) => { const mine = ids.filter((_, k) => k % lanes === i), out = priv('pulse', `ux-${i}.json`); await run(process.execPath, [...quiet, 'scripts/ux_tasks.cjs', BASE, out], { ONLY: mine.join(',') }); try { ux.push(...JSON.parse(fs.readFileSync(out, 'utf8'))); } catch (e) { gaps.push('some of the twelve tasks did not run: ' + mine.join(', ')); } fs.rmSync(out, { force: true }); }));
  for (const t of ux) { if (!t.ok) add('task ' + t.id, `${t.id} "${t.ask}" fails: ${t.fail}`); if (t.cls > 0.1) add('shift ' + t.id, `${t.id} layout shift ${t.cls} (over 0.1)`); const er = t.errors.filter((x) => !/ERR_BLOCKED_BY_CLIENT/.test(x)); if (er.length) add('task errors ' + t.id, `${t.id} error: ${er[0]}`); }
}
async function speedPart() {
  // 5. speed, by the site's own measure
  const px = process.env.HTTPS_PROXY && !/localhost|127\.0/.test(BASE) ? '|--proxy-server=' + process.env.HTTPS_PROXY : '', stop = px ? '|--proxy-bypass-list=*.cloudflareinsights.com' : '';
  const ms = await run(process.execPath, ['scripts/measure.mjs', ...SPEED.map((u) => BASE + u), '--runs', '3', '--chrome', require('playwright').chromium.executablePath()], { OE_NOSANDBOX: process.platform === 'linux' ? '1' : '', OE_CHROME_ARGS: '--host-resolver-rules=MAP *.cloudflareinsights.com 127.0.0.1:9, MAP cloudflareinsights.com 127.0.0.1:9' + px + stop });          // one page at a time: two at once slow each other
  const med = (ms.stdout || '').split('\n').filter((l) => /MEDIAN/.test(l)); if (med.length < SPEED.length || med.some((l) => /LCP 0\.00/.test(l))) gaps.push('speed was not measured on every page'); for (const l of med) if (/FAIL/.test(l)) add('speed ' + l.split(' ')[0].replace(BASE, ''), l.replace(BASE, ''));
}

(async () => {
  const jobs = { pages: pagesPart, tasks: tasksPart, speed: speedPart }; let bad = false;
  for (const name of part === 'every' ? Object.keys(jobs) : [part]) {
    found = {}; gaps = []; await jobs[name]();
    const last = priv('pulse', `last-${new URL(BASE).hostname}-${name}.json`), was = fs.existsSync(last) ? JSON.parse(fs.readFileSync(last, 'utf8')) : null, worse = Object.keys(found).filter((k) => !was || !(k in was.found));
    fs.writeFileSync(last, JSON.stringify({ at: today.toISOString(), base: BASE, found, gaps }, null, 1)); fs.appendFileSync(priv('pulse', 'log.jsonl'), JSON.stringify({ at: today.toISOString(), base: BASE, part: name, n: Object.keys(found).length, worse, gaps }) + '\n');
    const show = all ? Object.keys(found) : worse; if (show.length) console.log((was ? (all ? 'Found' : 'Worse than last time') : 'First run: everything found') + ` (${name}), ${show.length}:\n` + show.map((k) => '- ' + found[k]).join('\n'));
    const newGaps = gaps.filter((g) => all || !was || !was.gaps.some((x) => x.replace(/\d+/g, '') === g.replace(/\d+/g, ''))); if (newGaps.length) console.log(`Not checked (${name}):\n` + newGaps.map((g) => '- ' + g).join('\n'));
    if (worse.length && was) bad = true;
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('The pulse did not finish: ' + e.message); process.exit(2); });
