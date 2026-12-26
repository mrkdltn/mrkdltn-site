// Runs before every tool call a review agent makes. Attached twice: in each .claude/agents/site-*.md, and in .claude/settings.json, because Claude Code skips an
// agent file's own hooks, without saying so, in a folder nobody has trusted yet (found on 26 December 2026). Calls that are not a review agent's pass straight through.
// Anything not on the short lists below is refused:
// a review reads, looks and writes to its private folder, and does nothing else. If this file fails in any way the call is refused too.
// A filter on commands can be worked around, so it is a backstop to each agent's own short list of tools.  node guard.cjs <lead|newcomer|checker|session>
const fs = require('fs'), path = require('path');
const no = (why) => { process.stderr.write('Refused by the review guard: ' + why + '\n'); process.exit(2); };
process.on('uncaughtException', (e) => no('the guard failed (' + e.message + ')'));
let role = process.argv[2];          // 'session', from settings.json: known by the agent making the call
const ROLES = { 'site-reviewer': 'lead', 'site-first-look': 'newcomer', 'site-finding-checker': 'checker' };
const SCRIPTS = { lead: ['browse', 'capture', 'pulse', 'leak', 'local', 'data'], newcomer: ['browse'], checker: ['browse', 'capture', 'data'] };
const GIT = ['log', 'show', 'diff', 'status', 'blame', 'ls-files', 'rev-parse', 'shortlog', 'grep'];
const HELPERS = ['site-first-look', 'site-finding-checker'];

// one plain command, split into words; null if it holds anything a shell would act on
function words(cmd, shell) {
  if (/[$`\\\r\n\0]/.test(cmd) || (shell === 'PowerShell' && /[\u2018-\u201F]/.test(cmd))) return null;
  const out = []; let cur = null, q = null;
  for (const c of cmd.trim()) {
    if (q) { if (c === q) q = null; else cur += c; }
    else if (c === '"' || c === "'") { q = c; cur = cur || ''; }
    else if (c === ' ') { if (cur !== null) out.push(cur); cur = null; }
    else if (/[A-Za-z0-9_.\/:=+-]/.test(c) || (shell === 'Bash' && /[,%]/.test(c))) cur = (cur || '') + c;
    else return null; }
  if (q) return null; if (cur !== null) out.push(cur); return out;
}

function decide(d) {
  const P = require('./paths.cjs'), t = d.tool_name, i = d.tool_input || {};
  if (!Object.hasOwn(SCRIPTS, role || '')) return 'not one of the review agents';
  if (t === 'Bash' || t === 'PowerShell') {
    const w = words(String(i.command || ''), t);
    if (!w || !w.length) return 'only one plain command at a time: no pipes, redirects, variables, backslashes or joined commands. Put quotes round anything with ?, & or # in it';
    if (i.dangerouslyDisableSandbox) return 'the sandbox stays on';
    if (w[0] === 'node') {
      const f = path.resolve(d.cwd || process.cwd(), w[1] || ''), ok = SCRIPTS[role].map((s) => path.join(P.ROOT, 'scripts', 'review', s + '.cjs'));
      return ok.some((o) => P.real(o) === P.real(f)) ? null : 'this agent may run only these: ' + SCRIPTS[role].map((s) => 'node scripts/review/' + s + '.cjs').join(', '); }
    if (w[0] === 'git' && role !== 'newcomer') {
      if (!GIT.includes(w[1])) return 'git may only be read (' + GIT.join(', ') + ')';
      return w.slice(2).some((a) => /^(--(ou|op|ex|textc|no-in)|-O)/.test(a)) ? 'that git option can write a file, start a program or read outside the repository' : null; }
    if (w[0] === 'ls' && role === 'lead') return null;
    return 'not on the list. Read files with Read, Grep and Glob; use the site with node scripts/review/browse.cjs' + (role === 'lead' ? '. The private folder for this review is ' + P.PRIVATE : ''); }
  if (t === 'Write' || t === 'Edit') {
    if (role !== 'lead') return 'this agent writes nothing';
    const f = path.resolve(d.cwd || process.cwd(), i.file_path || '');
    if (!i.file_path || !P.inside(f, P.PRIVATE)) return 'a review writes only inside its private folder, ' + P.PRIVATE;
    if (fs.existsSync(f) && fs.statSync(f).nlink > 1) return 'that file is linked to another';
    return ['private-terms.txt', 'responses.md', 'brief.md'].includes(path.basename(P.real(f)).toLowerCase()) ? 'that file is Mark\'s to write' : null; }
  if (t === 'Read' || t === 'Grep' || t === 'Glob') {
    if (role === 'lead') return null;
    const f = path.resolve(d.cwd || process.cwd(), i.file_path || i.path || '.');
    const shot = t === 'Read' && /\.png$/i.test(f) && P.inside(f, P.PRIVATE);
    if (role === 'newcomer') return shot ? null : 'a newcomer sees only the screenshots of its own visit';
    if (shot) return null;
    return P.inside(P.PRIVATE, f) || P.inside(f, P.PRIVATE) || P.real(f) === P.real(P.PRIVATE) ? 'the checker does not see the review\'s own notes' : null; }
  if (t === 'WebFetch' || t === 'WebSearch') {
    if (role === 'newcomer') return 'a newcomer uses only the browser';
    const list = P.terms() || [], hit = P.finder(list); let s = JSON.stringify(i); try { s += ' ' + decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return 'an address that cannot be read'; }
    return hit(s) >= 0 || hit(s.replace(/[-_]/g, ' ')) >= 0 ? 'the request holds a private term' : null; }
  if (t === 'Agent' || t === 'Task') return role === 'lead' && HELPERS.includes(i.subagent_type) ? (i.isolation ? 'no separate copies' : null) : 'only the lead may start agents, and only ' + HELPERS.join(' and ');
  if (t === 'ToolSearch' || t === 'SubagentHandback') return null;          // the harness's own: loading a listed tool, and handing the report back
  return t + ' is not on the list';
}

if (require.main === module) { const d = JSON.parse(fs.readFileSync(0, 'utf8')); if (role === 'session') { if (!Object.hasOwn(ROLES, d.agent_type || '')) process.exit(0); role = ROLES[d.agent_type]; } const why = decide(d); if (why) no(why); process.exit(0); }
