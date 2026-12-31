/* One frame across the three Explorers (29 December 2026): static checks, no server needed. node scripts/test_frame.cjs
   1. every section of the attendance school page has its fold on a school's one page (FOLDS in site/assets/look/att.js), and no fold is empty;
   2. every section of an attendance page belongs to a chapter;
   3. every tool page carries the Saved link, the tool's name in the head and the same actions. */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0; const is = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x ? ' | ' + x : '')); };
const navs = f => [...rd(f).matchAll(/<section[^>]*data-nav="([^"]+)"[^>]*>/g)].map(m => [m[1], (m[0].match(/data-ch="([^"]+)"/) || [])[1]]);
const school = navs('site/attendance/school/index.html').map(x => x[0]), folds = [...rd('site/assets/look/att.js').match(/FOLDS\s*=\s*\[([\s\S]*?)\]\];/)[0].matchAll(/\[\s*'([^']+)'/g)].map(m => m[1]);
is('every attendance section has a fold', school.every(s => folds.includes(s)), school.filter(s => !folds.includes(s)).join(', ')); is('every fold has a section', folds.every(s => school.includes(s)), folds.filter(s => !school.includes(s)).join(', '));
for (const p of ['school', 'areas', 'group', 'patterns']) { const n = navs(`site/attendance/${p}/index.html`); is(`attendance/${p}: every section has a chapter`, n.length > 3 && n.every(x => x[1]), n.filter(x => !x[1]).map(x => x[0]).join(', ')); }
const TOOLS = ['explorer', 'explorer/compare', 'explorer/explore', 'explorer/areas', 'explorer/verbatim', 'attendance/school', 'attendance/areas', 'attendance/group', 'attendance/patterns', 'curriculum', 'curriculum/gcse', 'curriculum/threads', 'curriculum/languages'];
for (const t of TOOLS) { const h = rd(`site/${t}/index.html`); is(`/${t}/`, /class="fr-saved" href="\/yours\/"/.test(h) && /class="(fr-tool|ax-label)[" ]/.test(h) && /\/assets\/pageact\.js/.test(h) && /data-md-save|id="oe-save"|attendance\/chrome\.js/.test(h), [[/fr-saved/, 'Saved link'], [/class="(fr-tool|ax-label)[" ]/, 'name'], [/pageact\.js/, 'actions'], [/data-md-save|id="oe-save"|attendance\/chrome\.js/, 'Save']].filter(x => !x[0].test(h)).map(x => x[1]).join(', ')); }
console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
