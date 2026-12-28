/* Prints the wall chart: node scripts/policy_wall.cjs sheet.html out.pdf [picture.png]. Needs playwright. Run by build_policy.py.
   Stops, and writes nothing, if anything on the sheet is cut off or runs past its edge. */
const path = require('path'), {pathToFileURL} = require('url'), {chromium} = require('playwright');
(async () => {
  const [html, pdf, png] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({viewport: {width: 1587, height: 1123}});
  await p.goto(pathToFileURL(path.resolve(html)).href); await p.emulateMedia({media: 'print'}); await p.evaluate(() => document.fonts.ready);
  const bad = await p.evaluate(() => {
    const B = document.body.getBoundingClientRect(), pad = 30, out = [];
    for (const e of document.querySelectorAll('h1,h2,p,li,th,td,svg,.now')) {
      const r = e.getBoundingClientRect();
      if (r.right > B.right - pad || r.bottom > B.bottom - pad || r.left < B.left + pad || e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(e.textContent.slice(0, 50));
    }
    const main = document.querySelector('main').getBoundingClientRect();
    for (const e of document.querySelectorAll('.b')) { const l = e.lastElementChild.getBoundingClientRect(); if (l.bottom > main.bottom + 1) out.push('a column runs ' + Math.round(l.bottom - main.bottom) + ' px past its space'); }
    for (const y of document.querySelectorAll('.y')) {      // nothing in a year may run into the next year, its own box or the footer
      const n = y.nextElementSibling, box = y.querySelector('.ours'), end = Math.min(main.bottom, n ? n.getBoundingClientRect().top : 1e9, box ? box.getBoundingClientRect().top : 1e9);
      for (const i of y.querySelectorAll('.i')) if (i.getBoundingClientRect().bottom > end + 1) out.push('runs into what follows: ' + i.textContent.slice(0, 60));
    }
    if ([...document.fonts].some((f) => f.status !== 'loaded')) out.push('a typeface did not load');
    return out;
  });
  if (png) await p.screenshot({path: png});
  if (bad.length) { console.error('wall chart does not fit:\n  ' + bad.join('\n  ')); await b.close(); process.exit(1); }
  await p.pdf({path: pdf, preferCSSPageSize: true, printBackground: true, tagged: true});
  await b.close(); console.log('wall chart: one A3 sheet');
})();
