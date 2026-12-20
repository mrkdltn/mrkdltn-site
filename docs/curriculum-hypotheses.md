# Curriculum Explorer round 2: the four hypotheses, tested

Internal, not published. Written 4 December 2026 on branch `curriculum-explorer-2`. These came from one languages teacher's reading of the preview (3 December 2026). Each is treated as a hypothesis and tested against the published documents only. None is quoted or attributed on the site, and the site states none of them as fact.

Sources used: the draft dataset, release 0.1.0 (commit `bbeadfe`, 30 November 2026); today's programmes of study (gov.uk); DfE GCSE French, German and Spanish subject content, Annex E (September 2025). Licences: `docs/curriculum-explorer-licences.md`.

## 1. KS2 and KS3 languages have grown from about two pages into far longer content, with defined vocabulary and grammar lists, modelled on the KS4 changes

**Partly reproduced.**

The growth reproduces (`site/curriculum/data/change.json`, from `scripts/curriculum_change.py`).

| | Today | The draft |
| --- | --- | --- |
| Statutory statements | 24 (KS2 12, KS3 12) | 120 (KS2 47, KS3 73) |
| Words in those statements | 449 | 1,867, which is 4.2 times as many |
| Vocabulary list items | none | 799 (KS2 298, KS3 501), each given in French, German and Spanish |
| Sounds (phonemes, with graphemes per language) | none | 77, listed at both KS2 and KS3 |
| Grammar statements | none listed separately | 78 (KS2 28, KS3 50), each with an example per language |

Today's programme of study has no lists at all, so "defined vocabulary and grammar lists" is new content.

"Modelled on the KS4 changes" is a claim about intent, which the documents cannot show. What they do show is a shared shape. The DfE's 2022 GCSE subject content sets out vocabulary, grammar annexes by language, and sound-symbol correspondences. The draft has the same three strands: vocabulary, grammar, and phonology and phonics. That is a similarity of structure, not evidence of where it came from.

## 2. Some listed words seem unlikely to be used, and some sit on one exam board's GCSE list but not the other's, so why does a KS3 list include words that do not carry through to both KS4 routes?

**Not supported by data that can be used openly.** One related measure is shown on the page.

- **"Unlikely to be used in practice":** this needs frequency data. The DfE's own frequency sources (the Routledge frequency dictionaries) are not open, so nothing on the site rates how common a word is.
- **"On one board's list but not the other's":** this needs the AQA and Pearson Edexcel lists. Both boards' terms forbid republishing them on another website, so they were not ingested. The test was not run privately either, because their terms allow copying only for centres' internal use.
- **What can be shown:** the share of the draft's KS3 items that appear in the DfE's Annex E. Annex E lists the words the grammar annexes require. Words it tags "required" must be on every board's list. Matching rule and hand check are on the page's Method tab: 60 items checked, 59 agreed.

  | KS3, 501 items per language | Required at GCSE (on every board's list) | In Annex E, not required | Not in Annex E | Found |
  | --- | --- | --- | --- | --- |
  | French | 59 (11.8%) | 46 | 396 | 21.0% |
  | German | 56 (11.2%) | 62 | 383 | 23.6% |
  | Spanish | 68 (13.6%) | 37 | 396 | 21.0% |

  Annex E is a partial list, so "not in Annex E" does not mean "on neither board's list". The page says this plainly.

- **Other points from the data:**
  - The draft gives one list of 799 meanings for all three languages, each with a French, a German and a Spanish form. So the KS3 list cannot differ by language in what it covers, only in the forms it gives.
  - While matching, the hand check found two spellings in the Spanish column that look like slips: "opportunidad" (for oportunidad) and "en algún logar" (for lugar). They are shown as published. They may be worth a consultation response, and that is Mark's call.

## 3. Some grammar points applied across French, Spanish and German are much harder in one language than another (the negative imperative needs the subjunctive in Spanish and is simpler in French)

**Partly reproduced:** the shared label reproduces; the difficulty claim cannot be tested from the documents.

- Every one of the draft's 78 grammar statements is written once for all three languages. None is specific to one language, and each has one example in each language. The page shows this in the Grammar section, with the draft's examples side by side and a link to the source line.
- The KS3 statement is "give positive and negative commands by extending the use of the imperative (CONNECT)". The draft's examples are "Ne cours pas !", "Lauf nicht!" and "¡No corras!". A languages specialist would read the Spanish form as the present subjunctive. That reading is not on the site: under the brief, any note on difficulty needs a named human reviewer and Mark's sign-off.
- Whether a point is harder in one language than another is a judgement, not something the documents state. The page rates nothing.

## 4. English colleagues might see similar patterns in the rewritten English content

**Partly reproduced for size; patterns not tested in this round.**

| English, statutory statements and words | Today | The draft |
| --- | --- | --- |
| All key stages | 325 statements, 4,604 words | 606 statements, 8,548 words (1.9 times the words) |
| KS3 | 37 statements, 635 words | 94 statements, 1,588 words (2.5 times) |

Of the draft's 606 English statements, 203 are carried over, 284 reworked, 86 related only and 33 new. Only 7 of today's 325 have nothing close in the draft. So English has grown mostly by rewording and splitting, not by adding new content. The statement-level view of English (Side by side, with CSV) shows every match.

Lists: the draft's English has a glossary file (`english-glossary.ttl`), which the tool does not read yet. Today's English appendices (spelling, vocabulary, grammar and punctuation) are not compared either (approved by Mark on 1 December as a later step). Whether English shows "similar patterns", in the sense of defined lists tied to KS4, is untested until those are read.

## Also found while testing

- `data/raw/curriculum/2028/draft.json` stores each languages word list item under whichever language label the RDF library returned first, not always the English one. Nothing is matched on these items, so no figure changes. The Languages lists page reads all four labels directly from the dataset. Worth fixing in `fetch_curriculum.py` at the next rebuild.
