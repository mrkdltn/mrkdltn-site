// Once on each computer: makes the private folder and gives the review access to it.  node scripts/review/setup.cjs
// Existing files and settings are kept. Another place for the folder: set MRKDLTN_REVIEW_DIR first.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { ROOT, PRIVATE, priv } = require('./paths.cjs');
const START = { 'private-terms.txt': '', 'brief.md': '# Why the site exists\n\nTo be written by Mark.\n', 'predictions.md': '# Predictions\n\n| Made | What should be different | By | How it will be checked | What would show it was wrong | Outcome |\n| --- | --- | --- | --- | --- | --- |\n', 'open-findings.md': '# Open findings\n\n| Page | What was found | First seen | Last checked, and what was seen | Status |\n| --- | --- | --- | --- | --- |\n', 'responses.md': '# What Mark accepted, rejected and why\n' };
fs.mkdirSync(priv('analytics', 'x').replace(/x$/, ''), { recursive: true }); fs.mkdirSync(priv('reviews', 'x').replace(/x$/, ''), { recursive: true });
for (const [f, t] of Object.entries(START)) if (!fs.existsSync(priv(f))) fs.writeFileSync(priv(f), t);
const file = path.join(ROOT, '.claude', 'settings.local.json'), s = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}, p = s.permissions = s.permissions || {}, add = (k, v) => { p[k] = [...new Set([...(p[k] || []), ...v])]; };
const abs = PRIVATE.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => '/' + d.toLowerCase());
add('additionalDirectories', [PRIVATE]); add('allow', [...['Bash', 'PowerShell'].map((t) => `${t}(node scripts/review/*)`), `Edit(/${abs}/**)`, 'WebSearch', ...['mrkdltn.com', 'www.gov.uk', 'consult.education.gov.uk', 'assets.publishing.service.gov.uk', 'ffteducationdatalab.org.uk', 'www.schooldash.com', 'explore-education-statistics.service.gov.uk'].map((d) => `WebFetch(domain:${d})`)]);
if (process.env.MRKDLTN_REVIEW_DIR) s.env = { ...s.env, MRKDLTN_REVIEW_DIR: PRIVATE };
fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n');
try { execFileSync('git', ['check-ignore', '-q', '.claude/settings.local.json'], { cwd: ROOT }); } catch (e) { console.error('STOP: git does not ignore .claude/settings.local.json'); process.exit(1); }
console.log(`Private folder: ${PRIVATE}\nAccess: .claude/settings.local.json (git ignores it)\nStill to add: private terms, one a line, in private-terms.txt; the Style and Design Guide as style-guide.md; visitor figures in analytics/`);
