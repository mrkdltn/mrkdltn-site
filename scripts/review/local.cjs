// A local copy of the site, for a review that cannot use the live one. The build rewrites tracked files, so it runs in a separate worktree in the private folder.
//   node scripts/review/local.cjs build [commit or branch]     node scripts/review/local.cjs serve     node scripts/review/local.cjs stop
// Plain files only: the Pages Functions (a school's own address, /finding/, /embed/attendance/) do not run here.
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync, spawn } = require('child_process'), { ROOT, priv } = require('./paths.cjs');
const [cmd, ref = 'origin/main'] = process.argv.slice(2), tree = priv('local'), pid = priv('local-server.json'), PORT = 8765;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', mp4: 'video/mp4', xml: 'application/xml', csv: 'text/csv', webmanifest: 'application/manifest+json' };
if (cmd === 'build') {
  if (!/^[A-Za-z0-9][A-Za-z0-9._\/-]*$/.test(ref)) throw new Error('not a commit or branch: ' + ref);
  if (fs.existsSync(tree)) execFileSync('git', ['worktree', 'remove', '--force', tree], { cwd: ROOT });
  execFileSync('git', ['worktree', 'add', '--detach', tree, ref], { cwd: ROOT, stdio: 'inherit' });
  execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['scripts/build_data.py'], { cwd: tree, stdio: 'inherit' });
} else if (cmd === 'serve') { const c = spawn(process.execPath, [__filename, '_serve'], { detached: true, stdio: 'ignore', windowsHide: true }); c.unref(); fs.writeFileSync(pid, JSON.stringify({ pid: c.pid })); console.log(`http://localhost:${PORT}/`);
} else if (cmd === 'stop') { try { process.kill(JSON.parse(fs.readFileSync(pid, 'utf8')).pid); } catch (e) { /* already gone */ } fs.rmSync(pid, { force: true }); console.log('stopped');
} else if (cmd === '_serve') { const site = path.join(tree, 'site');
  http.createServer((q, r) => { let f; try { f = path.join(site, path.normalize(decodeURIComponent(q.url.split('?')[0]))); } catch (e) { r.statusCode = 400; return r.end(); }
    if (f !== site && !f.startsWith(site + path.sep)) { r.statusCode = 404; return r.end(); } if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { r.statusCode = 404; f = path.join(site, '404.html'); } r.setHeader('content-type', TYPES[path.extname(f).slice(1)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(PORT, '127.0.0.1');
} else { console.error('build, serve or stop'); process.exit(1); }
