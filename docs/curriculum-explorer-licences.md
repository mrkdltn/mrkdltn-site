# Curriculum Explorer: sources and licences

Every list or document the Curriculum Explorer reads, with its licence, recorded before it was ingested. Rule (Mark, 4 December 2026): link by default; ingest only where the licence clearly allows reuse and republication. All checked 4 December 2026.

## Ingested

| Source | URL | Format | Licence | Use |
| --- | --- | --- | --- | --- |
| Draft national curriculum in England (2028), machine-readable dataset, release 0.1.0 (DfE with Oak National Academy) | https://github.com/oaknational/national-curriculum-dataset | Turtle (RDF) | Crown copyright, Open Government Licence v3.0 (stated in the dataset and on nationalcurriculum.uk) | Every page; languages lists from `data/natcurric-2028/subjects/languages/languages-knowledge-taxonomy.ttl` at commit `bbeadfe` |
| National curriculum in England: programmes of study (gov.uk) | https://www.gov.uk/government/collections/national-curriculum | HTML | Open Government Licence v3.0 | Today's curriculum |
| Draft GCSE subject content, eight documents (DfE, November 2026) | https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/ | PDF | Open Government Licence v3.0 | GCSE page |
| GCSE French, German and Spanish subject content, Annex E: required and optional vocabulary which the grammar annexes require (DfE, September 2025) | Page: https://www.gov.uk/government/publications/gcse-french-german-and-spanish-subject-content · File: https://assets.publishing.service.gov.uk/media/68c2aa12eeb238b20672a9be/French__German_and_Spanish_GCSE_subject_content_annex_E_September_2025.xlsx | XLSX, 12 sheets | "This publication is licensed under the terms of the Open Government Licence v3.0, except where otherwise stated" (subject content PDF); the page states all content is available under OGL v3.0. Annex E is not marked as third-party content | Languages lists, Key stage 3 and GCSE. Copy in `data/raw/curriculum/ks4/annex_e.xlsx` |

Note: the gov.uk file labelled "Annex D" (ODS) holds the Annex E content under an "Annex D" title; the real Annex D (families of regular inflected words) is only in the full PDF. The XLSX above is the one used.

## Linked, not ingested

| Source | URL | Terms (quoted) | Terms URL | Why not ingested |
| --- | --- | --- | --- | --- |
| AQA GCSE French 8652, German 8662, Spanish 8692: vocabulary list in the specification (Appendix 2) | https://www.aqa.org.uk/subjects/french/gcse/french-8652 (and german-8662, spanish-8692) | "AQA materials must not be reproduced on third party websites – in any format." Specification: copying permitted for registered centres' "own internal use" | https://www.aqa.org.uk/about-us/who-we-are/our-standards/copyright-and-intellectual-property-policy | Republication not allowed |
| Pearson Edexcel GCSE French 1FR1, German 1GN1, Spanish 1SP1: vocabulary list in the specification (Appendix 1), and an interactive vocabulary tool | French: https://qualifications.pearson.com/content/dam/pdf/GCSE/French/2024/specification-and-sample-assessments/gq000023-gcse-french-specification-2024-issue-2.pdf (German gq000025, Spanish gq000027) | Materials "may not be copied or made available electronically in whole or in part without permission from Pearson", including specifications | https://qualifications.pearson.com/en/support/support-topics/exams/past-papers/pearson-copyright-policy.html | Republication not allowed |
| NCELP example GCSE word lists (French, German, Spanish) | https://resources.ncelp.org/concern/resources/sq87bw293?locale=en | Site-wide "All resources are licensed as CC BY-NC-SA 4.0" (now on the University of York successor site, https://ldpedagogy.york.ac.uk/); no licence inside the files | https://creativecommons.org/licenses/by-nc-sa/4.0/ | Not an exam board's or the DfE's list (its readme says board lists are likely to differ), and share-alike would bind the derived comparison. Not needed for the comparison asked for |
| Routledge frequency dictionaries named by the DfE (Lonsdale and Le Bras; Tschirner and Möhring; Davies and Davies) | Publisher | Commercial copyright | – | Not open; no frequency figures are shown |

Not applicable: Eduqas withdrew its GCSE French, German and Spanish (final assessment summer 2025; newsletter https://www.eduqas.co.uk/media/4rghzyfn/mfl-eduqas-newsletter-january-2025-1.pdf); OCR stopped redeveloping its GCSE languages in 2016 (withdrawal notice could not be loaded on 4 December 2026; reported in search results only).

Copies of board specifications downloaded while checking these terms were kept only in a temporary folder and are not in the repository.
