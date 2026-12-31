/* A class of thirty (/class/): answers on screen against the unified view's data, worked out again here. node scripts/test_class.cjs [address]. Needs playwright; site served on port 8767 after a build. */
const req = m => { try { return require(m); } catch { return require(require('path').join(process.env.LENS_MODULES || '', m)); } };
const { chromium } = req('playwright'), fs = require('fs'), B = process.argv[2] || 'http://127.0.0.1:8767', J = f => JSON.parse(fs.readFileSync('site/one/data/' + f, 'utf8'));
const core = J('core.json'), list = J('list.json'), P = [];
for (const [c, n] of Object.entries(core.names)) if (n[1] !== 'la' || +c.slice(-2) % 6 === 0 || c === 'E09000001' || c === 'E06000053') for (const ph of 'SP') P.push([c, ph]);
for (let i = 97; i < list.s.length; i += 260) P.push([String(list.s[i][0]), list.s[i][3]]);
const KEY = { S: ['ppp', 'sup', 'ehc', 'pa2', 'once', 'em5', 'idaci'], P: ['ppp', 'sup', 'ehc', 'pa2', 'gld', 'ph', 'rwm', 'idaci'] };
(async () => {
  const b = await chromium.launch(); let ok = 0; const bad = [], N = P.length;
  await Promise.all([...Array(6)].map(async () => {
    const p = await b.newPage(); p.on('pageerror', e => bad.push('error ' + e.message));
    while (P.length) {
      const [c, ph] = P.shift(), sc = /^\d/.test(c), r = sc && J(`s/${c % 256}.json`)[c], v = k => sc ? k === 'idaci' ? null : (r.v[k] || [])[0] : ((core.heads[c] || {})[ph] || {})[k], want = KEY[ph].filter(k => v(k) != null);
      await p.goto(`${B}/class/?p=${c}&ph=${ph}`); await p.waitForFunction(() => document.title.includes('class of thirty ·') && (document.querySelector('#th-body').hidden || document.querySelector('#th-p i')) && !/^If England’s secondary/.test(document.querySelector('#th-name').textContent) || location.search.includes('E92000001') && document.querySelector('#th-p i'), null, { timeout: 8000 }).catch(() => bad.push(c + ' not drawn'));
      if (!want.length) { (await p.$eval('#th-body', e => e.hidden)) ? ok++ : bad.push(`${c} ${ph} should be empty`); continue; }
      await p.click('#th-every'); const got = await p.$$eval('#th-all li', l => l.map(e => [e.querySelectorAll('.f').length, parseFloat(e.querySelector('small').textContent), e.querySelector('span').textContent]));
      if (got.length !== want.length) { bad.push(`${c} ${ph} ${got.length} rows, not ${want.length}`); continue; }
      want.forEach((k, i) => { const x = v(k), n = Math.floor(x * 30 / 100 + .5), g = got[i]; g[0] === n && Math.abs(g[1] - x) < .0501 && !/undefined|NaN/.test(g[2]) ? ok++ : bad.push(`${c} ${ph} ${k}: ${g} for ${x}`); });
    }
  })); await b.close(); console.log(`${N} places, ${ok} answers agree, ${bad.length} do not`); console.log(bad.slice(0, 15).join('\n')); process.exit(bad.length ? 1 : 0);
})();
