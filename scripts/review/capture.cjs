// Pictures for a review.
//   node scripts/review/capture.cjs page <name> <address> [--wide]      the whole page, cut into screens, numbered from the top
//   node scripts/review/capture.cjs pair <name> <A> <B> [--wide]        two addresses (or two .png files) side by side, sides chosen by chance and not told;
//                                                                       then the same two with the sides swapped, to be judged again
//   node scripts/review/capture.cjs key  <name>                         which was which: only after both judgements are written down
const fs = require('fs'), path = require('path'), { priv, inside, PRIVATE } = require('./paths.cjs'), { chromium, SITE } = require('./quiet.cjs');
const wide = process.argv.includes('--wide'), [cmd, name, a, b] = process.argv.slice(2).filter((x) => x !== '--wide');
const die = (m) => { console.error(m); process.exit(1); };
if (!/^(page|pair|key)$/.test(cmd || '') || !/^[a-z0-9-]{1,60}$/i.test(name || '')) die(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 5).map((l) => l.slice(3)).join('\n'));
const W = wide ? 1400 : 390, H = wide ? 860 : 844, dir = (f) => priv('shots', name, f);
const ok = (u) => { let x; try { x = new URL(u); } catch (e) { die('not an address: ' + u); } if (!/^https?:$/.test(x.protocol) || !SITE.test(x.hostname)) die('only the site, its previews and a local copy can be pictured'); return u; };
(async () => {
  if (cmd === 'key') return console.log(fs.readFileSync(dir('key.txt'), 'utf8'));
  const br = await chromium.launch(), c = await br.newContext({ viewport: { width: W, height: H }, isMobile: !wide, hasTouch: !wide, reducedMotion: 'reduce' });
  const open = async (u) => { const p = await c.newPage(); await p.goto(ok(u), { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(3500); return p; };
  if (cmd === 'page') { const p = await open(a), h = await p.evaluate(() => document.documentElement.scrollHeight), n = Math.min(60, Math.ceil(h / H));
    for (let i = 0; i < n; i++) { await p.evaluate((y) => scrollTo(0, y), i * H); await p.waitForTimeout(350); await p.screenshot({ path: dir(String(i + 1).padStart(2, '0') + '.png') }); }
    const taps = await p.evaluate(() => [...document.querySelectorAll('a[href],button,select,input,textarea,summary')].filter((e) => e.getClientRects().length).length); console.log(`${(h / H).toFixed(1)} screens, ${taps} things to tap; pictures in ${path.dirname(dir('x'))}`); }
  else { const pic = async (u) => { if (/\.png$/i.test(u) && !/^https?:/.test(u)) { if (!inside(u, PRIVATE)) die('only pictures in the private folder'); return fs.readFileSync(u); } const p = await open(u); return p.screenshot(); };
    const s = [await pic(a), await pic(b)].map((x) => 'data:image/png;base64,' + x.toString('base64')), first = require('crypto').randomInt(2), p = await (await br.newContext({ viewport: { width: 1640, height: 1100 } })).newPage();
    for (const [i, k] of [[1, first], [2, 1 - first]]) { await p.setContent(`<body style="margin:0;background:#888;display:flex;gap:20px;padding:20px"><img style="width:790px;height:1060px;object-fit:contain;object-position:top" src="${s[k]}"><img style="width:790px;height:1060px;object-fit:contain;object-position:top" src="${s[1 - k]}">`); await p.waitForTimeout(300); await p.screenshot({ path: dir(`look-${i}.png`) }); }
    fs.writeFileSync(dir('key.txt'), `look-1: left is ${first ? b : a}\nlook-2: left is ${first ? a : b}\n`); console.log(`judge ${dir('look-1.png')} and write down a verdict; then ${dir('look-2.png')}; then ask for the key`); }
  await br.close();
})().catch((e) => die(e.message));
