# Curriculum Explorer: state at the start of round 2

Written 4 December 2026 on branch `curriculum-explorer-2`, cut from `main` at `89f167b`. The tool is live and unlisted at `/curriculum/` (`noindex`, out of the sitemap and the header). Plan, decisions and check history: `docs/curriculum-compare-plan.md`.

## Pages

| Address | What it shows | Script |
| --- | --- | --- |
| `/curriculum/` | One subject and key stage at a time: Overview, Side by side, Progression (with Year by year for primary English, mathematics and science), Strands, a "Draft or today?" game, All subjects (shared-content table and statement counts), Method | `curriculum.js` |
| `/curriculum/gcse/` | The eight draft GCSE content documents against the draft's key stages 3 and 4 | `gcse/gcse.js` |
| `/curriculum/threads/` | Eleven cross-subject themes found by published word lists | `threads/threads.js` |

Shared helpers are in `common.js`; styles in `curriculum.css` with `attendance.css`.

## Sources (all Crown copyright, Open Government Licence v3.0)

| Source | URL | Version and access date |
| --- | --- | --- |
| Draft national curriculum in England (2028), machine-readable dataset (DfE with Oak National Academy) | https://github.com/oaknational/national-curriculum-dataset (site: https://nationalcurriculum.uk/) | Release 0.1.0, commit `bbeadfe`, 30 November 2026; cloned 30 November 2026 and confirmed current on 3 December 2026 |
| National curriculum in England: programmes of study (gov.uk HTML, one page per subject) | https://www.gov.uk/government/collections/national-curriculum (each subject's URL in `data/raw/curriculum/2014/sources.json`) | Pages last updated 2013 to 2021; fetched 30 November 2026 |
| Draft GCSE subject content, eight documents | https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/ | November 2026; fetched 1 December 2026 |

Fetching is by hand: `scripts/fetch_curriculum.py` (draft and gov.uk), then `scripts/curriculum_parse.py` and `scripts/build_curriculum.py` (matching, needs `requirements-curriculum.txt`), `scripts/curriculum_gcse.py`, `scripts/curriculum_threads.py`. Outputs in `site/curriculum/data/` are committed; Cloudflare does not rebuild them.

## How statements are segmented

A statement is one statutory bullet. In the draft, a content descriptor or a sub-content descriptor under it (from the dataset's structure, not by machine segmentation). In today's curriculum, a bullet of the gov.uk HTML or a bullet nested under it (parsed from the HTML lists). Non-statutory notes, guidance, examples, purposes of study and attainment targets are left out of both. In languages, the draft's word list items (799) and phonemes (154) are counted but not matched, because today's curriculum has no lists.

## How "reworked" and "added" are detected now

Every statement is scored against every statement of the other curriculum in the same subject: meaning (cosine similarity, all-MiniLM-L6-v2 run locally) and wording (TF-IDF cosine on stems and stem pairs). The counterpart is the best of 0.7 × meaning + 0.3 × wording, preferring the same key stage within 0.03. The match is banded (thresholds in `index.json` `bands`, shown on the Method tab): carried over, reworked, related only, and below that new (draft side) or not in the draft (today's side). Statements with no single counterpart are also tried against sets of two or three statements read together ("(set)").

Hand check (30 November 2026, 230 pairs, blind, two reviewers): agreement 77%, precision 90.5%, recall 68.8%; by band, carried over 40 of 40 true counterparts, reworked 50 of 60, related 13 of 40, new 10 of 40 (so "new" is an upper bound). Sets: 63 of 80 judged to cover the statement.

So round 2's "added" is the draft's **new** band, "reworded" is **reworked** (with **carried over** shown beside it, since a near-identical statement is neither added nor reworded), and "removed" is today's **not in the draft** band. **Related only** is shown as its own column, not folded into either side.

## What languages data holds (found 4 December 2026)

- Vocabulary: 799 word list items in 105 lists (topics such as Age or Qualities), grouped by word class (nouns, verbs, adjectives, adverbs, pronouns, prepositions, multiword units and others). Each item is one concept with four labels, English, French, German and Spanish, all 799 having all four. KS2 298 items, KS3 501.
- Grammar: 78 statutory content descriptors (KS2 28, KS3 50) in seven groups. Every one is a single statement for all three languages, with one non-statutory example in each of French, German and Spanish.
- Phonology: 77 phonemes, each with graphemes given per language.
- Today's curriculum for languages has 24 statements (KS2 12, KS3 12) and no lists.
