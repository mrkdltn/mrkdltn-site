---
name: site-review
description: Reviews mrkdltn.com and recommends the one or two changes that would most improve it. Run by hand.
argument-hint: "[pulse | monthly | quarterly | launch <path>]"
disable-model-invocation: true
context: fork
agent: site-reviewer
---

Carry out a review of mrkdltn.com. What was asked for: **$ARGUMENTS** (if that is blank, monthly).

Test the guard first, as your instructions say, in every mode.

**pulse**: scripts only, with no opinion. Run `node scripts/review/pulse.cjs --part pages`, then `--part tasks`, then `--part speed`, then `node scripts/review/leak.cjs`. Report only what has got worse, a line each, and anything that could not be checked. If nothing has, reply "Nothing has got worse." and stop. Do no other work and write no report.

**monthly**: the whole review in your instructions, the three sweeps included. Mark your earlier predictions first, once the first look is done. Re-score the sixteen standards in `docs/site-standards.md` by running each one's own test, and put the proposed scorecard in the review's folder as `scorecard.md`, ready for Mark to approve: the report says only that it is there and what moved.

**quarterly**: brand direction and the feature set as a whole: what the site is becoming, whether that is what it should be, and what to stop. Read three months of `git log`, reports, predictions and responses. Judge every tool by the questions under Features. Add `conversations.md` to the review's folder: a script for five short conversations with real people, of 15 minutes each, with the kinds of people to ask and why each. Mark does the asking; name no one.

**launch <path>**: only the page or tool at that path, before it goes live, on its preview or a local build. Follow three people through it, test it against the rules and the standards, recompute its figures, and say whether it is ready, what must change first and what it should achieve. Put a prediction with a date 30 days on in `predictions.md`. If one is already there for this path and its date has come, this is the second look: mark it.

If the request narrows the scope, keep to it and say so in the report.
