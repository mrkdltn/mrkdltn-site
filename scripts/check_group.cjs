// Your own group on /one/, used as a visitor would, with its figures recounted here from the files.
// node scripts/check_group.cjs http://127.0.0.1:8767 <folder for pictures>; needs playwright (NODE_PATH)
const { chromium } = require('playwright'), O = process.argv[2], out = process.argv[3];
let ok = 0, bad = 0; const T = (c, m) => { c ? ok++ : (bad++, console.log('FAIL', m)); };
(async () => {
  const b = await chromium.launch();
  await Promise.all([1300, 375].map(async W => {
    const cx = await b.newContext({ viewport: { width: W, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await cx.newPage(), er = [];
    p.on('pageerror', e => er.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/cloudflareinsights|ERR_|status of 404/.test(m.text())) er.push(m.text()); });
    const J = f => p.request.get(O + '/one/data/' + f).then(r => r.json()), h = () => p.textContent('#on-nd h3'), rd = () => p.waitForTimeout(500);
    const N = await J('near/S.json'), A = await J('near/S_at.json'), V = await J('near/S_a8.json'), PP = await J('near/S_ppp.json'), U = 137181, me = N.u.indexOf(U);
    await p.goto(O + '/one/?p=' + U); await p.waitForSelector('#on-nd svg'); const first = await h();
    T(/similar schools/.test(first), W + ' opens on the 50');
    await p.click('[data-gs="1"]'); await rd(); T(/Choose the schools/.test(await h()), W + ' empty state');
    await p.screenshot({ path: `${out}/own_${W}_a.png` });
    await p.selectOption('[data-gr=w]', 'mi5'); await rd();
    const near5 = N.u.map((u, i) => i).filter(i => i !== me && A.e[i] != null && Math.hypot(A.e[i] - A.e[me], A.n[i] - A.n[me]) <= 80.4672);
    await p.selectOption('[data-gr=pp]', 'pp10'); await rd();
    const g = near5.filter(i => PP[i] != null && Math.abs(PP[i] - PP[me]) <= 10 + 1e-9), d = g.filter(i => V[i] != null), lo = d.filter(i => V[i] < V[me]).length, hi = d.filter(i => V[i] > V[me]).length;
    const t = await h(); T(t.includes(`the ${d.length}`) || t.includes(`${g.length} schools`), W + ' count: ' + t + ' / ' + g.length); T(new RegExp(`\\b${lo}\\b.* lower`).test(t) && t.includes(`${hi} higher`), W + ` lower ${lo} higher ${hi}: ` + t);
    const s = d.map(i => V[i]).sort((a, b) => a - b), n = s.length, m = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; T((await p.textContent('#on-nd svg')).includes('Middle of the group ' + m.toFixed(1)) || Math.abs(m * 10 % 1 - .5) < .01, W + ' middle ' + m);
    T(await p.locator('#on-nd svg circle.dot').count() === d.length, W + ' a dot for each');
    T(!g.some(i => i === me), W + ' never itself'); console.log(W, t, '|', await p.textContent('.on-how'));
    await p.click('.on-ev summary'); await p.waitForSelector('.on-et table'); T(await p.locator('.on-et tbody tr').count() >= 9, W + ' every measure');
    try { const src = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); await p.addScriptTag({ content: src }); const v = await p.evaluate(() => axe.run('#on-near').then(r => r.violations.map(q => q.id + ': ' + q.nodes.map(n => n.target).slice(0, 2)))); T(!v.length, W + ' axe ' + v.join(' | ')); } catch (e) { console.log('axe not run: ' + e.message.split('\n')[0]); }
    await p.locator('#on-near').screenshot({ path: `${out}/own_${W}_b.png` });
    await p.click('.on-who summary'); await p.locator('.on-out').first().click(); await rd(); T((await p.textContent('.on-how')).includes('1 taken out by name'), W + ' take out');
    await p.fill('#on-gq', 'bristol'); await p.waitForTimeout(900); const add = await p.locator('[data-ga]').count(); if (add) { await p.locator('[data-ga]').first().click(); await rd(); T((await p.textContent('.on-how')).includes('1 added'), W + ' add'); } else T(0, W + ' search finds none');
    await p.click('[data-g=link]'); const link = await p.evaluate(() => navigator.clipboard.readText()); T(/#g=mi5\.pp10\+\d{6}-\d{6}$/.test(link), W + ' link ' + link); const said = await h();
    const c2 = await b.newContext({ viewport: { width: W, height: 900 } }), q = await c2.newPage(); q.on('pageerror', e => er.push(e.message)); await q.goto(link); await q.waitForSelector('#on-nd svg'); T(await q.textContent('#on-nd h3') === said, W + ' link opens the same');
    await q.goto(O + '/one/?p=137181'); await q.waitForSelector('#on-nd svg'); T(/its 50 similar/.test(await q.textContent('#on-nd h3')), W + ' a link does not replace the reader’s own'); 
    await q.goto(O + '/one/?p=137181#g=%3Cimg%20src=x%20onerror=alert(1)%3E'); await rd(); T(await q.locator('#on-near img').count() === 0, W + ' nothing from a link is put on the page'); await c2.close();
    await p.reload(); await p.waitForSelector('#on-nd svg'); T(await h() === said, W + ' kept after reload');
    await p.goto(O + '/one/?p=136203&l=inclusion'); await p.waitForSelector('#on-nd svg'); T(/your group/.test(await h()), W + ' rules follow to another school and lens');
    T(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), W + ' sideways');
    await p.click('[data-gs="0"]'); await rd(); T(/similar schools/.test(await h()), W + ' back to the 50');
    await p.click('[data-gs="1"]'); await p.evaluate(() => { document.querySelector('.on-gp').open = true; }); await p.click('[data-g=clear]'); await p.selectOption('[data-gr=w]', 'mi40'); await rd(); T(/too many/.test(await h()), W + ' too many: ' + await h());
    /* a pasted list: this school's own 50 as URNs, then as names, then with things that are not schools */
    const some = N.u.map((u, i) => i).filter(i => i !== me && i % 60 === 7).slice(0, 50), put = async t => { await p.evaluate(() => { document.querySelector('.on-gp').open = true; document.querySelector('.on-gt').open = true; }); await p.fill('#on-gx', t); await p.click('[data-g=paste]'); await rd(); return p.textContent('#on-gm'); };
    await p.goto(O + '/one/?p=' + U); await p.waitForSelector('#on-near');
    await p.click('[data-gs="0"]'); await rd(); await p.click('[data-g=mine50]'); T(await p.evaluate(() => document.activeElement.id) === 'on-gx' && await p.isVisible('#on-gx'), W + ' the official 50 is one press away');
    let m2 = await put('URN\tSchool\n' + some.map(i => N.u[i] + '\t' + N.n[i]).join('\n') + '\n' + U); T(/^50 schools found/.test(m2) && /50 schools chosen by name/.test(await p.textContent('.on-how')), W + ' 50 pasted: ' + m2);
    T(await p.locator('#on-nd svg circle.dot').count() === some.filter(i => V[i] != null).length, W + ' a dot for each pasted'); T(await p.inputValue('[data-gr=w]') === '', W + ' rules put away');
    { const k = await p.$eval('[data-g=paste]', q => { const z = getComputedStyle(q); return [z.color, z.backgroundColor]; }); T(k[0] !== k[1] && k[0] === 'rgb(255, 255, 255)', W + ' button can be read ' + k); }
    await p.locator('.on-gp').screenshot({ path: `${out}/own_${W}_c.png` });
    try { const v = await p.evaluate(async s => { if (!window.axe) (0, eval)(s); return (await axe.run('#on-near')).violations.map(q => q.id); }, require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')); T(!v.length, W + ' axe, list ' + v); } catch (e) { console.log('axe not run'); }
    const one = some.filter(i => N.n.filter(n => n.toLowerCase() === N.n[i].toLowerCase()).length === 1).slice(0, 20); m2 = await put(one.map(i => N.n[i]).join('\r\n') + '\nNot a school at all'); T(m2.startsWith(one.length + ' schools found') && /One line matched no school/.test(m2), W + ' names: ' + m2);
    const c = {}; N.n.forEach((n, i) => (c[n] = c[n] || []).push(i)); const tw = Object.keys(c).find(n => c[n].length > 1); m2 = await put(tw); T(/More than one school is called/.test(m2), W + ' same name: ' + m2);
    m2 = await put('999999 <img src=x>'); T(/No secondary school was found/.test(m2) && /999999/.test(m2), W + ' nothing found: ' + m2); T((await p.textContent('.on-how')).startsWith(one.length + ' schools'), W + ' a bad list leaves the group alone');
    T(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), W + ' sideways, list');
    T(!er.length, W + ' errors ' + er.join(' | '));
  }));
  await b.close(); console.log(ok + ' ok, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
