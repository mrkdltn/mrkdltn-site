// Where the review tools keep their files. Everything a review writes goes in a private folder beside the repository, never in it.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const PRIVATE = path.resolve(ROOT, process.env.MRKDLTN_REVIEW_DIR || path.join('..', 'mrkdltn-site-review'));
// the true path of a file that may not exist yet: links are followed in the part that does
function real(p) {
  let head = path.resolve(p); const tail = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), ...tail); } catch (e) {
      try { if (fs.lstatSync(head).isSymbolicLink()) throw new Error('a link that leads nowhere: ' + head); } catch (x) { if (x.code !== 'ENOENT') throw x; }
      const up = path.dirname(head); if (up === head) throw e; tail.unshift(path.basename(head)); head = up; } }
}
const fold = (p) => (process.platform === 'win32' || process.platform === 'darwin') ? p.toLowerCase() : p;
function inside(file, dir) { const r = path.relative(fold(real(dir)), fold(real(file))); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); }
function priv(...bits) { const p = path.join(PRIVATE, ...bits); if (inside(PRIVATE, ROOT) || fold(real(PRIVATE)) === fold(real(ROOT))) throw new Error('the private folder must be outside the repository'); fs.mkdirSync(path.dirname(p), { recursive: true }); return p; }
function terms() { const f = path.join(PRIVATE, 'private-terms.txt'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#')) : null; }
const norm = (s) => s.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').toLowerCase();
function finder(list) { const res = list.map((t) => new RegExp('(?<![\\p{L}\\p{N}])' + norm(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'u')); return (text) => { const n = norm(text); return res.findIndex((r) => r.test(n)); }; }
module.exports = { ROOT, PRIVATE, real, inside, priv, terms, finder };
