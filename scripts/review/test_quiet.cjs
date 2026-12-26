// Tries every way a page can send something, against a local server that counts what arrives.  node scripts/review/test_quiet.cjs
const http = require('http'), { chromium, blocked } = require('./quiet.cjs'); const got = [];
const PAGE = `<form id=f method=post action=/api/form><input name=a value=1></form><img src="/ok.png"><script>
fetch('/api/fetch',{method:'POST',body:'x'}).catch(()=>{}); fetch('/api/keep',{method:'POST',body:'x',keepalive:true}).catch(()=>{}); const x=new XMLHttpRequest(); x.open('PUT','/api/xhr'); x.send('x');
navigator.sendBeacon('/api/beacon','x'); fetch('/cdn-cgi/rum?x').catch(()=>{}); const w=new Worker(URL.createObjectURL(new Blob(["fetch('"+location.origin+"/api/worker',{method:'POST',body:'x'}).catch(()=>{})"])));
const i=document.createElement('iframe'); i.srcdoc="<script>parent.fetch('/api/frame',{method:'POST',body:'x'});navigator.sendBeacon('"+location.origin+"/api/framebeacon','x')<\\/script>"; document.body.append(i);
addEventListener('pagehide',()=>{navigator.sendBeacon('/api/leave','x');fetch('/api/leave2',{method:'POST',body:'x',keepalive:true})}); setTimeout(()=>f.submit(),800);</script>`;
const s = http.createServer((q, r) => { got.push(q.method + ' ' + q.url); r.setHeader('content-type', 'text/html'); r.end(q.url === '/' ? '<body>' + PAGE : 'ok'); }).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(), at = `http://127.0.0.1:${s.address().port}/`;
  for (const p of [await (await b.newContext()).newPage(), await b.newPage()]) { await p.goto(at); await p.waitForTimeout(2000); await p.goto(at + 'next').catch(() => {}); await p.waitForTimeout(500); }
  await b.close(); s.close(); const out = got.filter((g) => !/^GET \/(ok\.png|next|favicon\.ico)?$/.test(g));
  console.log(`${blocked.length} stopped in the browser; ${out.length} got out${out.length ? ': ' + out.join(', ') : ''}`); process.exit(out.length || !blocked.length ? 1 : 0); });
