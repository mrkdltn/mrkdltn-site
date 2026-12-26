// Recomputes a figure from the data behind it, so that a claim can be checked without running anything else. Reads a CSV or JSON file in the repository, in the
// local copy, or on the site.   node scripts/review/data.cjs <file or address> [options]
//   (nothing)               the columns, how many rows, and the first two            --where "col=value"   (also != > < >= <= ~ for "contains"; repeat to narrow)
//   --path a.b.0            step into a JSON file first                              --do count | sum:col | mean:col | median:col | min:col | max:col | ratio:col/col
//   --by col                the same for each value of a column                      --show col,col        list rows (--limit 20)
const fs = require('fs'), path = require('path'), { ROOT, PRIVATE, inside } = require('./paths.cjs'), { SITE } = require('./quiet.cjs');
const a = process.argv.slice(2), src = a.shift(), o = { where: [], do: [] }, die = (m) => { console.error(m); process.exit(1); };
while (a.length) { const k = a.shift().replace(/^--/, ''), v = a.shift(); if (!['where', 'path', 'do', 'by', 'show', 'limit'].includes(k) || v === undefined) die('not an option: ' + k); Array.isArray(o[k]) ? o[k].push(v) : (o[k] = v); }
if (!src) die(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 6).map((l) => l.slice(3)).join('\n'));
function csv(t) { const rows = []; let r = [], c = '', q = false; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += x; } if (c || r.length) { r.push(c); rows.push(r); } const h = rows.shift().map((x) => x.replace(/^\uFEFF/, '')); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); }
const num = (x) => (x === '' || x === null || x === undefined || typeof x === 'object' || typeof x === 'boolean') ? NaN : Number(x);
(async () => {
  let t; if (/^https?:/.test(src)) { if (!SITE.test(new URL(src).hostname)) die('only the site can be read here'); const r = await fetch(src); if (!r.ok) die(src + ' answered ' + r.status); t = await r.text(); }
  else { const f = path.resolve(ROOT, src); if (!inside(f, ROOT) && !inside(f, path.join(PRIVATE, 'local'))) die('only the repository, the local copy or the site'); t = fs.readFileSync(f, 'utf8'); }
  let d = /\.csv(\?|$)/i.test(src) ? csv(t) : JSON.parse(t); for (const k of o.path ? o.path.split('.') : []) d = d == null ? d : d[k];
  if (!Array.isArray(d)) { if (d && typeof d === 'object' && Object.values(d).length > 1 && Object.values(d).every((v) => v && typeof v === 'object') && (o.do.length || o.where.length || o.show)) d = Object.entries(d).map(([k, v]) => ({ _key: k, ...v })); else { const s = JSON.stringify(d, null, 1) || String(d); return console.log(s.length > 3000 ? 'keys: ' + Object.keys(d).slice(0, 80).join(', ') + '\n' + s.slice(0, 2000) : s); } }
  for (const w of o.where) { const m = w.match(/^(.+?)(!=|>=|<=|=|>|<|~)(.*)$/); if (!m) die('not a condition: ' + w); const [, k, op, v] = m; if (d.length && !d.some((r) => r && k in r)) die('no column ' + k);
    d = d.filter((r) => { const x = r[k], n = num(x), y = Number(v); return op === '=' ? String(x) === v : op === '!=' ? String(x) !== v : op === '~' ? String(x).toLowerCase().includes(v.toLowerCase()) : op === '>' ? n > y : op === '<' ? n < y : op === '>=' ? n >= y : n <= y; }); }
  if (o.show) return console.log(d.slice(0, +(o.limit || 20)).map((r) => o.show.split(',').map((k) => typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]).join(' | ')).join('\n') + `\n${d.length} rows`);
  if (!o.do.length) return console.log(`${d.length} rows\ncolumns: ${Object.keys(d[0] || {}).join(', ')}\n${d.slice(0, 2).map((r) => JSON.stringify(r).slice(0, 700)).join('\n')}`);
  const calc = (rows, w) => { const [f, k] = w.split(/:(.*)/s); if (f === 'count') return rows.length; if (f === 'ratio') { const [x, y] = k.split('/'), p = rows.filter((r) => !isNaN(num(r[x])) && !isNaN(num(r[y]))), s = (c) => p.reduce((n, r) => n + num(r[c]), 0); return `${s(x) / s(y)} (${s(x)} / ${s(y)}, ${p.length} rows)`; }
    const v = rows.map((r) => num(r[k])).filter((x) => !isNaN(x)).sort((x, y) => x - y), sum = v.reduce((x, y) => x + y, 0), mid = v.length >> 1, g = { sum, mean: sum / v.length, median: v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2, min: v[0], max: v[v.length - 1] }; if (!(f in g)) die('not a sum: ' + w); return `${g[f]} (${v.length} of ${rows.length} rows have a number)`; };
  const groups = o.by ? [...d.reduce((m, r) => m.set(String(r[o.by]), [...(m.get(String(r[o.by])) || []), r]), new Map())].sort((x, y) => x[0].localeCompare(y[0])) : [['all', d]];
  for (const [g, rows] of groups) console.log(g + ': ' + o.do.map((w) => w + ' = ' + calc(rows, w)).join('; '));
})().catch((e) => die(e.message));
