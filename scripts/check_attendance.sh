#!/bin/sh
# Attendance Explorer: the gate to pass before any commit that touches site/attendance, or the chart bar the Curriculum Explorer shares with it. Stops at the first failure.
#   sh scripts/check_attendance.sh        (serve the site first: python3 -m http.server 8765 -d site)
set -e
cd "$(dirname "$0")/.."
for f in site/attendance/*.js; do node -e "new Function(require('fs').readFileSync('$f','utf8'))" || { echo "SYNTAX ERROR in $f"; exit 1; }; done
echo "scripts parse"
out=$(mktemp -d)
node scripts/check_attendance_ux.js "$out" > "$out/ux.txt" 2>&1 || { cat "$out/ux.txt"; echo "VISITOR CHECK FAILED"; exit 1; }
grep -q 'errors: \[\]' "$out/ux.txt" || { cat "$out/ux.txt"; echo "CONSOLE ERRORS ON A PAGE"; exit 1; }
node - <<'JS' || { echo "A PAGE FAILED TO LOAD CLEANLY"; exit 1; }
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let bad = 0;
  const pages = ['/attendance/', '/attendance/areas/', '/attendance/areas/#area=E08000025&phase=S', '/attendance/school/?urn=141741', '/attendance/school/?urn=107702', '/attendance/group/?k=a&id=E08000025&phase=S', '/attendance/group/?k=y&id=kent',
    '/attendance/group/?k=c&id=E14001063', '/attendance/group/?k=w&id=E05000954', '/attendance/patterns/', '/explorer/', '/curriculum/', '/curriculum/gcse/', '/curriculum/threads/', '/curriculum/languages/', '/curriculum/respond/', '/curriculum/respond/?p=history&ks=KS3', '/curriculum/respond/?p=science-gcse'];
  await Promise.all([[375, 0], [375, 1], [1300, 0], [1300, 1]].map(async ([w, half]) => { const p = await b.newPage({ viewport: { width: w, height: 850 } }); const errs = [];
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e)));
    for (const u of pages.filter((x, i) => i % 2 === half)) { errs.length = 0; await p.goto('http://localhost:8765' + u); await p.waitForTimeout(2000);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth), svgs = await p.locator('svg').count(),
        bare = /attendance|curriculum/.test(u) ? await p.evaluate(() => [...document.querySelectorAll('.ax-chart svg, .cc-chart svg')].filter((s) => s.getClientRects().length && !s.closest('[data-chartbar]')).length) : 0;          // every chart has the shared bar
     
      if (errs.length || sw > w || (svgs < 2 && !u.includes('languages')) || bare) { bad++; console.log('FAIL', w, u, 'scrollWidth', sw, 'charts', svgs, 'without a bar', bare, errs.slice(0, 2)); } }
    await p.close(); }));
  await b.close(); console.log(bad ? bad + ' page loads failed' : 'pages load cleanly at 375 and 1300'); process.exit(bad ? 1 : 0); })();
JS
# similar schools: nearly every primary and secondary school must have a group (a build slip on 28 Nov dropped all but the linked secondaries, and the pages still loaded)
python3 - <<'PY' || { echo "SIMILAR SCHOOLS ARE MISSING"; exit 1; }
import glob, json, sys
n = {'P': [0, 0], 'S': [0, 0]}
for f in glob.glob('site/attendance/data/sch/*.json'):
    for r in json.load(open(f)).values():
        if r['ph'] in n:
            n[r['ph']][0] += 1; n[r['ph']][1] += bool(r.get('sim') and r.get('nn'))
import re
a, b = re.search(r'const SHARDS = (\d+)', open('functions/attendance/school/[urn].js', encoding='utf-8').read()).group(1), str(json.load(open('site/attendance/data/core.json'))['shards'])
if a != b:
    print('the school page function looks in', a, 'files and the build writes', b); sys.exit(1)
bad = [ph for ph, (a, b) in n.items() if b < 0.95 * a]
print('similar schools:', {ph: f'{b} of {a}' for ph, (a, b) in n.items()})
sys.exit(1 if bad else 0)
PY
echo "ALL CHECKS PASSED"
