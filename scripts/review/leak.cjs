// Fails if a tracked or staged file, or a commit message not yet on main, holds a term from private-terms.txt in the private folder. The term itself is
// never printed, only its line in that file.  node scripts/review/leak.cjs     0 clean, 1 found, 3 no terms, so nothing was checked
// The data that lists every school and area in England (data/raw, site/**/data) may name any of them (CLAUDE.md, rule 2) and is counted apart.
const { execFileSync } = require('child_process'), { ROOT, terms, finder } = require('./paths.cjs');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 2 ** 30 }), DATA = /^(data\/raw\/|site\/(.*\/)?data\/)/;
const list = terms(); if (!list || !list.length) { console.log('NOT CHECKED: private-terms.txt is ' + (list ? 'empty' : 'missing')); process.exit(3); }
const find = finder(list), hits = [], data = new Set(), fs = require('fs'), path = require('path');
const test = (where, buf) => { if (buf.includes(0)) return; buf.toString('utf8').split('\n').forEach((l, i) => { const k = find(l); if (k >= 0) DATA.test(where) ? data.add(where) : hits.push(`${where}:${i + 1}  term ${k + 1}`); }); };
const files = git('ls-files', '-z').toString().split('\0').filter(Boolean);
for (const f of files) { const k = find(f.replace(/[-_/.]/g, ' ')); if (k >= 0) hits.push(`${f}  (its name)  term ${k + 1}`); const p = path.join(ROOT, f); if (fs.existsSync(p) && fs.statSync(p).isFile()) test(f, fs.readFileSync(p)); }
for (const f of git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').toString().split('\0').filter(Boolean)) test(f, git('show', ':' + f));
let base = 'origin/main'; try { git('rev-parse', '--verify', '-q', base); } catch (e) { base = 'main'; }
test('commit messages', git('log', base + '..HEAD', '--format=%h %an %s%n%b'));
console.log([...new Set(hits)].slice(0, 100).join('\n') + (hits.length ? '\n' : '') + `${files.length} files, ${list.length} terms: ${hits.length ? hits.length + ' FOUND' : 'clean'}` + (data.size ? ` (${data.size} data files name one, as they name every school)` : ''));
process.exit(hits.length ? 1 : 0);
