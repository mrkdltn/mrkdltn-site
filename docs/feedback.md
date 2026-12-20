# Feedback: one form, one store, one weekly read

Written 10 December 2026, when the three tools were brought onto one form. `CLAUDE.md` wins where the two differ.

## The form

Every page of the three tools ends with the same form, drawn by `site/assets/feedback.js` (styles in `site/assets/feedback.css`) into a `<section id="feedback" data-tool="...">`:

| Tool | Where the section comes from | What is attached |
| --- | --- | --- |
| Ofsted Explorer | `site/explorer/index.html` (and so every school page built from it) | The page's address and the school on screen (`urn`, from `site/explorer/feedback.js`) |
| Attendance Explorer | Added after the Method card by `site/attendance/chrome.js` on every page | The page's address with its choices (`k=`, `id=`, `tab=`), and the school's URN on a school page |
| Curriculum Explorer | Written into each of its four pages (`/curriculum/`, `languages/`, `gcse/`, `threads/`) | The page's address with its choices (`s=`, `ks=`, `lg=` and so on) |
| Places Explorer (preview) | Added by `site/attendance/chrome.js`, which names the tool from the address | The page's address (the school's URN is in it) |

Same heading, same four choices (A suggestion or feature, Something looks wrong, A question about the data, Something else), same privacy note naming the tool, same optional email kept only with consent. To change the wording, change `feedback.js` once. The contact page (`/contact/`) is separate: it posts to the same endpoint as kind `contact`.

## The store

`POST /api/feedback` (`functions/api/feedback.js`) writes to the Cloudflare D1 database `explorer-feedback`, bound as `FEEDBACK`, table `feedback`:

`id, created, kind ('feedback' or 'contact'), type, message, email, page, urn, status ('new' by default), note, name, organisation`

No IP addresses are stored.

**Which tool a message is about** is the start of `page`:

| `page` starts with | Tool |
| --- | --- |
| `/explorer/` | Ofsted Explorer |
| `/attendance/` | Attendance Explorer |
| `/curriculum/` | Curriculum Explorer |
| `/places/` | Places Explorer |
| kind `contact` | Contact form (not a tool) |

Messages sent before 10 December 2026 from the Curriculum Explorer came through the contact form, because the tool had only a link to it.

## The weekly read (Mondays)

1. List what is new, by tool:

   ```sql
   SELECT id, created, kind,
          CASE WHEN kind = 'contact' THEN 'Contact'
               WHEN page LIKE '/explorer/%' THEN 'Ofsted Explorer'
               WHEN page LIKE '/attendance/%' THEN 'Attendance Explorer'
               WHEN page LIKE '/curriculum/%' THEN 'Curriculum Explorer'
               WHEN page LIKE '/places/%' THEN 'Places Explorer'
               ELSE 'Other' END AS tool,
          type, page, urn, message, email IS NOT NULL AS wants_reply
   FROM feedback WHERE status = 'new' ORDER BY tool, created;
   ```

2. Give Mark one short list, grouped by tool, each item with its type, the page (as a link on mrkdltn.com), what it asks and a suggested action (fix, add to a list, answer, no action). Errors first.
3. Never reply to anyone without Mark. Never quote a message, or anything that identifies its sender, on the site.
4. When Mark has decided, record it: `UPDATE feedback SET status = 'done', note = '...' WHERE id = ...` (use `status = 'seen'` for read with nothing to do).
5. Clear email addresses older than 12 months, as the form promises:

   ```sql
   UPDATE feedback SET email = NULL WHERE email IS NOT NULL AND created < datetime('now', '-12 months');
   ```

A change made because of a message goes on What's new (`site/explorer/updates/`), which the form points to.

## Also in this database

`draw_scores` (live) and `draw_scores_preview` (previews) hold the tally for Educated Guess, written by `functions/api/draw.js`: day, score out of 100 and how many people got it. They are not feedback, hold nothing about anyone and need no triage.

`team_groups`, `team_players` and `team_scores` (with `_preview` for previews) hold the teams of Educated Guess, written by `functions/api/team.js`: team names, nicknames and daily scores. If someone writes to ask for a nickname or a team to be deleted, tell Mark; do not delete or reply without him.
