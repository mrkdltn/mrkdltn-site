/* Curriculum Explorer · Languages lists: the draft's vocabulary and grammar for French, German and Spanish, as published.
   Data: /curriculum/data/languages_lists.json from scripts/curriculum_languages.py, and /curriculum/data/ks4_vocab.json
   (Key stage 3 against GCSE) from scripts/curriculum_ks4.py when an openly licensed GCSE list exists.
   Address: ?lg=fr|de|es&ks=KS2|KS3&q=&cls=&list=&gq=&grp=. Nothing on this page is translated, judged or rated. */
(function () {
  'use strict';
  const {$, esc, n0, words, cap, sectionsNav, tools, getJSON} = window.CC;
  const CLOSES = '7 February 2027', CONSULT = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/';
  const SECS = [['vocab', 'Vocabulary'], ['classes', 'By word class'], ['grammar', 'Grammar'], ['ks4', 'Key stage 3 and GCSE'], ['method', 'Method']];
  const LG = [['all', 'All three'], ['fr', 'French'], ['de', 'German'], ['es', 'Spanish']];
  const LN = {fr: 'French', de: 'German', es: 'Spanish', en: 'English'};
  const P = new URLSearchParams(location.search);
  const st = {lg: P.get('lg') || 'all', ks: P.get('ks') || 'all', q: P.get('q') || '', cls: P.get('cls') || '', list: P.get('list') || '', gq: P.get('gq') || '', grp: P.get('grp') || '', vlim: 60};
  if (!LN[st.lg]) st.lg = 'all';
  if (!['KS2', 'KS3'].includes(st.ks)) st.ks = 'all';
  let L = null, K = null;
  const langs = () => st.lg === 'all' ? ['fr', 'de', 'es'] : [st.lg];
  const ksName = (k) => k === 'all' ? 'key stages 2 and 3' : 'key stage ' + k.slice(2);
  /* accent- and case-blind search: "ecole" finds "école" */
  const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const srcLink = (r) => r.line ? `<a class="cc-srcl" href="${esc(L.file)}#L${r.line}" target="_blank" rel="noopener" aria-label="Source: line ${r.line} of the published dataset">line ${r.line}</a>` : '';

  /* each cell carries its column's name, so phones can show a table as stacked rows (curriculum.css) */
  function labelCells(host) {
    host.querySelectorAll('table.cc-stack').forEach((t) => { const h = [...t.querySelectorAll('thead th')].map((x) => x.textContent); t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((c, i) => c.setAttribute('data-l', h[i] || ''))); });
  }
  function stamp() {
    const q = new URLSearchParams();
    if (st.lg !== 'all') q.set('lg', st.lg); if (st.ks !== 'all') q.set('ks', st.ks);
    if (st.q) q.set('q', st.q); if (st.cls) q.set('cls', st.cls); if (st.list) q.set('list', st.list);
    if (st.gq) q.set('gq', st.gq); if (st.grp) q.set('grp', st.grp);
    const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }
  function seg(host, opts, cur, set) {
    host.innerHTML = '';
    opts.forEach(([k, l]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.setAttribute('aria-pressed', k === cur); b.addEventListener('click', () => { set(k); }); host.appendChild(b); });
  }
  function controls() {
    seg($('cc-lg'), LG, st.lg, (k) => { st.lg = k; draw(); });
    seg($('cc-lks'), [['all', 'Both'], ['KS2', 'KS2'], ['KS3', 'KS3']], st.ks, (k) => { st.ks = k; st.vlim = 60; draw(); });
  }

  /* ---------- vocabulary ---------- */
  function vocabRows() {
    const q = fold(st.q.trim());
    return L.items.filter((r) => (st.ks === 'all' || r.ks === st.ks) && (!st.cls || r.cls === st.cls) && (!st.list || r.list === st.list)
      && (!q || ['en'].concat(langs()).some((k) => fold(r[k]).includes(q))));
  }
  function vocab() {
    const rows = vocabRows(), lg = langs(), all = L.items.filter((r) => st.ks === 'all' || r.ks === st.ks);
    const k2 = L.items.filter((r) => r.ks === 'KS2').length, k3 = L.items.filter((r) => r.ks === 'KS3').length;
    $('cc-v-h').textContent = st.q || st.cls || st.list
      ? `${n0(rows.length)} of the ${n0(all.length)} items at ${ksName(st.ks)} match`
      : st.ks === 'all' ? `The draft lists ${n0(L.items.length)} items, each in French, German and Spanish: ${n0(k2)} at key stage 2 and ${n0(k3)} at key stage 3`
        : `The draft lists ${n0(all.length)} items at ${ksName(st.ks)}, each in French, German and Spanish`;
    $('cc-v-n').textContent = `Showing ${n0(Math.min(rows.length, st.vlim))} of ${n0(rows.length)}`;
    const head = `<tr><th scope="col">English</th>${lg.map((k) => `<th scope="col">${LN[k]}</th>`).join('')}<th scope="col">Word class</th><th scope="col">List</th><th scope="col">Key stage</th><th scope="col">Source</th></tr>`;
    $('cc-vtab').innerHTML = rows.length ? `<table class="cc-ctab cc-ltab cc-stack"><caption class="cc-vh">Vocabulary items in the draft</caption><thead>${head}</thead><tbody>${rows.slice(0, st.vlim).map((r) => `<tr><th scope="row" lang="en">${esc(r.en)}</th>${lg.map((k) => `<td lang="${k}">${esc(r[k])}</td>`).join('')}<td>${esc(r.cls)}</td><td>${esc(r.list)}</td><td>${r.ks.slice(2)}</td><td>${srcLink(r)}</td></tr>`).join('')}</tbody></table>`
      + (rows.length > st.vlim ? `<p><button type="button" class="cc-btn" id="cc-vmore">Show all ${n0(rows.length)}</button></p>` : '')
      : '<p class="cc-empty">No items match. Try fewer filters, or search in another language.</p>';
    labelCells($('cc-vtab'));
    const m = $('cc-vmore'); if (m) m.addEventListener('click', () => { st.vlim = rows.length; vocab(); });
    $('cc-v-src').innerHTML = source('Word list items');
  }
  function fillSelects() {
    const cls = [...new Set(L.items.map((r) => r.cls))].sort(), lists = [...new Set(L.items.map((r) => r.list))].sort((a, b) => a.localeCompare(b));
    $('cc-vcls').innerHTML = '<option value="">All word classes</option>' + cls.map((c) => `<option>${esc(c)}</option>`).join('');
    $('cc-vlist').innerHTML = '<option value="">All lists</option>' + lists.map((c) => `<option>${esc(c)}</option>`).join('');
    $('cc-ggrp').innerHTML = '<option value="">All groups</option>' + [...new Set(L.grammar.map((r) => r.group))].map((c) => `<option>${esc(c)}</option>`).join('');
    $('cc-vcls').value = st.cls; $('cc-vlist').value = st.list; $('cc-ggrp').value = st.grp; $('cc-vq').value = st.q; $('cc-gq').value = st.gq;
    let t = null;
    $('cc-vq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.vlim = 60; vocab(); stamp(); }, 120); });
    $('cc-vcls').addEventListener('change', (e) => { st.cls = e.target.value; st.vlim = 60; vocab(); stamp(); });
    $('cc-vlist').addEventListener('change', (e) => { st.list = e.target.value; st.vlim = 60; vocab(); stamp(); });
    let u = null;
    $('cc-gq').addEventListener('input', (e) => { clearTimeout(u); u = setTimeout(() => { st.gq = e.target.value; grammar(); stamp(); }, 120); });
    $('cc-ggrp').addEventListener('change', (e) => { st.grp = e.target.value; grammar(); stamp(); });
  }

  /* ---------- by word class ---------- */
  function classes() {
    const cls = [...new Set(L.items.map((r) => r.cls))];
    const n = (c, k) => L.items.filter((r) => r.cls === c && (k === 'all' || r.ks === k)).length;
    cls.sort((a, b) => n(b, 'all') - n(a, 'all'));
    const top = cls[0], tot = L.items.length;
    $('cc-c-h').textContent = `${top} make up ${Math.round(100 * n(top, 'all') / tot)}% of the list, ${n0(n(top, 'all'))} of ${n0(tot)} items`;
    const btn = (c, k) => { const v = n(c, k); return v ? `<button type="button" class="cc-linkbtn" data-c="${esc(c)}" data-k="${k}" aria-label="List the ${v} ${esc(c.toLowerCase())} at ${ksName(k)}">${n0(v)}</button>` : '0'; };
    $('cc-ctab').innerHTML = `<table class="cc-ctab"><caption class="cc-vh">Vocabulary items by word class and key stage</caption><thead><tr><th scope="col">Word class</th><th scope="col">Key stage 2</th><th scope="col">Key stage 3</th><th scope="col">Both</th><th scope="col">Share</th></tr></thead><tbody>`
      + cls.map((c) => `<tr><th scope="row">${esc(c)}</th><td>${btn(c, 'KS2')}</td><td>${btn(c, 'KS3')}</td><td>${btn(c, 'all')}</td><td>${Math.round(100 * n(c, 'all') / tot)}%</td></tr>`).join('')
      + `</tbody><tfoot><tr><th scope="row">All</th><td>${n0(L.items.filter((r) => r.ks === 'KS2').length)}</td><td>${n0(L.items.filter((r) => r.ks === 'KS3').length)}</td><td>${n0(tot)}</td><td>100%</td></tr></tfoot></table>`;
    $('cc-ctab').querySelectorAll('.cc-linkbtn').forEach((b) => b.addEventListener('click', () => {
      st.cls = b.dataset.c; st.list = ''; st.q = ''; st.ks = b.dataset.k; st.vlim = 60; $('cc-vq').value = ''; $('cc-vlist').value = ''; $('cc-vcls').value = st.cls;
      draw(); const s = document.querySelector('section[data-tab="vocab"]'); scrollTo({top: s.getBoundingClientRect().top + scrollY - 60, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    }));
    $('cc-c-src').innerHTML = source('Word list items, by the word class the draft gives each');
  }

  /* ---------- grammar ---------- */
  function grammarRows() {
    const q = fold(st.gq.trim());
    return L.grammar.filter((r) => (st.ks === 'all' || r.ks === st.ks) && (!st.grp || r.group === st.grp)
      && (!q || fold(r.text).includes(q) || langs().some((k) => fold(r.ex[k]).includes(q))));
  }
  function grammar() {
    const rows = grammarRows(), lg = langs(), all = L.grammar.filter((r) => st.ks === 'all' || r.ks === st.ks);
    const shared = all.filter((r) => ['fr', 'de', 'es'].every((k) => r.ex[k])).length;
    $('cc-g-h').textContent = shared === all.length
      ? `Each of the draft’s ${n0(all.length)} grammar statements at ${ksName(st.ks)} is written once for French, German and Spanish together, with an example in each`
      : `${n0(shared)} of the draft’s ${n0(all.length)} grammar statements at ${ksName(st.ks)} give an example in all three languages`;
    $('cc-g-n').textContent = `Showing ${n0(rows.length)} of ${n0(all.length)}`;
    $('cc-gtab').innerHTML = rows.length ? `<table class="cc-ctab cc-gtab cc-stack"><caption class="cc-vh">Grammar statements and the draft’s example in each language</caption><thead><tr><th scope="col">Statement</th><th scope="col">Key stage</th><th scope="col">Languages</th>${lg.map((k) => `<th scope="col">${LN[k]} example</th>`).join('')}<th scope="col">Source</th></tr></thead><tbody>`
      + rows.map((r) => { const have = ['fr', 'de', 'es'].filter((k) => r.ex[k]); return `<tr><th scope="row" lang="en"><span class="cc-grp">${esc(r.group)}</span>${esc(cap(r.text))}</th><td>${r.ks.slice(2)}</td><td>${have.length === 3 ? 'Shared by all three' : have.map((k) => LN[k]).join(', ')}</td>${lg.map((k) => `<td lang="${k}">${r.ex[k] ? esc(r.ex[k]) : '<span class="cc-na">No example</span>'}</td>`).join('')}<td>${srcLink(r)}<br><a class="cc-srcl" href="${esc(L.site)}grammar" target="_blank" rel="noopener">strand page</a></td></tr>`; }).join('')
      + '</tbody></table>' : '<p class="cc-empty">No statements match.</p>';
    labelCells($('cc-gtab'));
    $('cc-g-src').innerHTML = source('Grammar content descriptors (statutory) and their examples (non-statutory)');
  }

  /* ---------- key stage 3 and GCSE: the draft's items against the DfE's GCSE vocabulary annex (scripts/curriculum_ks4.py) ---------- */
  const CAT = {req: 'Required at GCSE', other: 'In the annex, not required', none: 'Not in the annex'};
  const BOARDS = [['AQA', 'French', 'https://www.aqa.org.uk/subjects/french/gcse/french-8652'], ['AQA', 'German', 'https://www.aqa.org.uk/subjects/german/gcse/german-8662'], ['AQA', 'Spanish', 'https://www.aqa.org.uk/subjects/spanish/gcse/spanish-8692'],
    ['Pearson Edexcel', 'French', 'https://qualifications.pearson.com/content/dam/pdf/GCSE/French/2024/specification-and-sample-assessments/gq000023-gcse-french-specification-2024-issue-2.pdf'], ['Pearson Edexcel', 'German', 'https://qualifications.pearson.com/content/dam/pdf/GCSE/German/2024/specification-and-sample-assessments/gq000025-gcse-german-specification-2024-issue-2.pdf'], ['Pearson Edexcel', 'Spanish', 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf']];
  let kcat = 'none', klim = 50;
  const kStage = () => st.ks === 'KS2' ? 'KS2' : 'KS3';
  function ks4() {
    if (!K) { $('cc-k-h').textContent = 'The comparison could not be loaded'; $('cc-k').innerHTML = ''; return; }
    const lg = langs(), ks = kStage(), c = (k) => K.counts[k + '|' + ks], pc = (a, b) => Math.round(100 * a / b);
    const f = lg.map((k) => pc(c(k).req + c(k).other, c(k).n)), lo = Math.min(...f), hi = Math.max(...f);
    $('cc-k-h').textContent = `${lo === hi ? lo + '%' : 'Between ' + lo + '% and ' + hi + '%'} of the draft’s ${ksName(ks)} items${lg.length === 1 ? ' in ' + LN[lg[0]] : ''} appear in the DfE’s GCSE vocabulary annex, a partial list`;
    const items = L.items.filter((r) => r.ks === ks), kRows = items.filter((r) => lg.some((k) => K.items[r.id][k][0] === kcat));
    const list = (k) => items.filter((r) => K.items[r.id][k][0] === kcat);
    const A = K.annex, C = K.check;
    $('cc-k').innerHTML = `<p class="ax-sub">The DfE does not publish a full GCSE vocabulary list: each exam board writes its own. What it does publish is Annex E of the GCSE subject content, the words its grammar annexes require. A <b>required</b> word must be on every board’s list. The annex also names words a board may choose to list, or slots a board fills with a word of its choice, so a word there may or may not be on a given board’s list. A word <b>not in the annex</b> may still be on a board’s list; this page cannot tell, because the boards’ lists may not be republished (see below).</p>
<div class="cc-tablewrap" tabindex="0" role="region" aria-label="Draft items found in the GCSE annex"><table class="cc-ctab"><caption class="cc-vh">The draft’s ${ksName(ks)} vocabulary items against the DfE’s GCSE vocabulary annex</caption><thead><tr><th scope="col">Language</th><th scope="col">Items</th><th scope="col">${CAT.req}</th><th scope="col">${CAT.other}</th><th scope="col">${CAT.none}</th><th scope="col">Found in the annex</th></tr></thead><tbody>${lg.map((k) => `<tr><th scope="row">${LN[k]}</th><td>${n0(c(k).n)}</td><td>${n0(c(k).req)}</td><td>${n0(c(k).other)}</td><td>${n0(c(k).none)}</td><td>${pc(c(k).req + c(k).other, c(k).n)}%</td></tr>`).join('')}</tbody></table></div>
<p class="cc-src">Matched ${esc(A.accessed)} on the word, not its meaning, by the rule on the Method tab. In a hand check of ${C.n} items, the rule agreed with a careful reading for ${C.agree}: all ${C.found_n} it found, and ${C.none_agree} of ${C.none_n} it did not (the miss was a phrase, ${esc(C.misses.join(', '))}, whose words are in the annex). So read “not in the annex” as slightly too high.</p>
<div class="cc-filter"><div class="ax-field"><span id="cc-kc-l">List the items</span><div class="ax-seg cc-seg cc-seg-light" id="cc-kc" role="group" aria-labelledby="cc-kc-l"></div></div></div>
<p class="cc-count">${n0(kRows.length)} items in this group in at least one language shown. A form in grey is in another group in that language; where the annex has the word, its entry is given beneath.</p>
<div class="cc-tablewrap" tabindex="0" role="region" aria-label="Items in the chosen group"><table class="cc-ctab cc-ltab cc-stack"><caption class="cc-vh">${esc(CAT[kcat])}</caption><thead><tr><th scope="col">English</th>${lg.map((k) => `<th scope="col">${LN[k]}</th>`).join('')}<th scope="col">Word class</th></tr></thead><tbody>${kRows.slice(0, klim).map((r) => `<tr><th scope="row" lang="en">${esc(r.en)}</th>${lg.map((k) => { const v = K.items[r.id][k]; return `<td lang="${k}"${v[0] === kcat ? '' : ' class="cc-dim"'}>${esc(r[k])}${v[1] ? `<small> annex: ${esc(v[1])}</small>` : ''}</td>`; }).join('')}<td>${esc(r.cls)}</td></tr>`).join('')}</tbody></table></div>${kRows.length > klim ? `<p><button type="button" class="cc-btn" id="cc-kmore">Show all ${n0(kRows.length)}</button></p>` : ''}
<h3 class="cc-h3">Exam board lists, linked and not compared</h3>
<p class="ax-sub">AQA and Pearson Edexcel are the boards offering GCSE French, German and Spanish for first teaching from 2024. Their vocabulary lists are in their specifications, whose terms allow copying for use in schools but not republishing on another website, so they are not compared here.</p>
<ul class="cc-links">${BOARDS.map(([b, l, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${b}, GCSE ${l} ↗</a></li>`).join('')}</ul>`;
    labelCells($('cc-k'));
    seg($('cc-kc'), Object.entries(CAT).map(([k, l]) => [k, l]), kcat, (k) => { kcat = k; klim = 50; ks4(); });
    const km = $('cc-kmore'); if (km) km.addEventListener('click', () => { klim = 1e4; ks4(); });
    $('cc-k-src').innerHTML = `Sources: the draft (above) and ${esc(A.title)}, DfE, ${esc(A.date)}, <a href="${esc(A.page)}" target="_blank" rel="noopener">gov.uk</a> (<a href="${esc(A.url)}">spreadsheet</a>), ${esc(A.licence)}, accessed ${esc(A.accessed)}. Key stage ${ks.slice(2)} shown${st.ks === 'all' ? '; choose key stage 2 above for its items' : ''}.`;
  }
  const ks4Csv = () => { const ks = kStage(); return [['Identifier', 'Key stage', 'Word class', 'English', 'French', 'French in the GCSE annex', 'German', 'German in the GCSE annex', 'Spanish', 'Spanish in the GCSE annex']].concat(L.items.filter((r) => r.ks === ks).map((r) => [r.id, r.ks, r.cls, r.en].concat(...['fr', 'de', 'es'].map((k) => { const v = K.items[r.id][k]; return [r[k], CAT[v[0]] + (v[1] ? ' (' + v[1] + ')' : '')]; })))); };

  function source(what) {
    return `Source: ${esc(what)}, ${esc(L.source)}, release ${esc(L.release)} (${esc(L.commit_date)}), <a href="${esc(L.file)}" target="_blank" rel="noopener">published file</a>. ${esc(L.licence)}. Draft for consultation, not in force.`;
  }

  /* ---------- CSV ---------- */
  function saveCsv(name, rows) {
    const q = (v) => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    rows = rows.concat([[], [`Source: ${L.source}, release ${L.release}, ${L.commit_date}. ${L.file}. ${L.licence}. Draft for consultation, not in force.`], [location.href]]);
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'}));
    a.href = url; a.download = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const CSV = {
    vocab: () => saveCsv('draft languages vocabulary ' + (st.ks === 'all' ? 'ks2 ks3' : st.ks), [['Identifier', 'Key stage', 'Word class', 'List', 'English', 'French', 'German', 'Spanish', 'Source line']].concat(vocabRows().map((r) => [r.id, r.ks, r.cls, r.list, r.en, r.fr, r.de, r.es, r.line]))),
    classes: () => { const cls = [...new Set(L.items.map((r) => r.cls))]; saveCsv('draft languages vocabulary by word class', [['Word class', 'KS2', 'KS3', 'Both']].concat(cls.map((c) => [c, ...['KS2', 'KS3'].map((k) => L.items.filter((r) => r.cls === c && r.ks === k).length), L.items.filter((r) => r.cls === c).length]))); },
    grammar: () => saveCsv('draft languages grammar ' + (st.ks === 'all' ? 'ks2 ks3' : st.ks), [['Identifier', 'Key stage', 'Group', 'Statement', 'French example', 'German example', 'Spanish example', 'Source line']].concat(grammarRows().map((r) => [r.id, r.ks, r.group, r.stem + ' ' + r.text, r.ex.fr || '', r.ex.de || '', r.ex.es || '', r.line]))),
    ks4: () => K && saveCsv('draft ' + kStage().toLowerCase() + ' languages vocabulary against gcse annex e', ks4Csv()),
  };
  function csvButtons() {
    document.querySelectorAll('main section.ax-card[data-tab]').forEach((sec) => {
      const t = sec.querySelector(':scope > .cc-tools'), k = sec.dataset.tab; if (!t || !CSV[k] || t.querySelector('[data-a=csv]') || (k === 'ks4' && !K)) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cc-tbtn'; b.dataset.a = 'csv'; b.textContent = 'Download CSV';
      b.addEventListener('click', (e) => { e.stopPropagation(); CSV[k](); }); t.appendChild(b);
    });
  }

  function method() {
    if ($('cc-method').dataset.done) return; $('cc-method').dataset.done = 1;
    $('cc-method').innerHTML = `
<p>This page shows the draft national curriculum’s languages lists as the Department for Education published them. It does not translate, judge or rate anything: every word, statement and example is quoted from the published dataset, and nothing on the page was written by a language model.</p>
<h3>Source</h3>
<ul><li>${esc(L.source)}, release ${esc(L.release)}, commit ${esc(L.commit.slice(0, 7))} of ${esc(L.commit_date)}: <a href="${esc(L.file)}">the languages file</a> of the <a href="https://github.com/oaknational/national-curriculum-dataset">published dataset</a>; the same content is on <a href="https://nationalcurriculum.uk/subjects/languages/by-strand/overview">nationalcurriculum.uk</a>. ${esc(L.licence)}.</li>
<li>Status: a draft for consultation, not in force. The consultation, Education for all: a national curriculum with ambition for every child, closes on ${CLOSES}. Schools follow the current curriculum until the Department says otherwise.</li></ul>
<h3>What is shown</h3>
<ul><li><b>Vocabulary</b>: every item the draft marks as a word list item (${n0(L.items.length)}), with its four labels (English, French, German, Spanish), the list it sits in, the word class the draft gives it and its key stage. The draft gives one list of meanings for all three languages, so the counts are the same in each.</li>
<li><b>Grammar</b>: every statutory grammar statement (${n0(L.grammar.length)}), its group and key stage, and the draft’s example for each language. The examples are non-statutory. The draft writes each grammar statement once for all three languages; the page shows that as “Shared by all three” and links each statement to the line of the published file it comes from. The draft’s own website has no anchor for a single statement, so the strand page is linked as well.</li>
<li>Search ignores accents and capitals, so “ecole” finds “école”.</li></ul>
<h3>What to bear in mind</h3>
<ul><li>The draft may change after consultation; this page will be rebuilt when it does.</li>
<li>Identifiers and lines refer to release ${esc(L.release)}; a later release may number them differently.</li>
<li>The page says nothing about the quality of the lists, how often a word is used, or how hard a grammar point is in any language.</li></ul>
${K ? `<h3>Key stage 3 and GCSE</h3>
<ul><li><b>Compared with</b>: ${esc(K.annex.title)} (DfE, ${esc(K.annex.date)}; <a href="${esc(K.annex.page)}">gov.uk</a>), ${esc(K.annex.licence)}, accessed ${esc(K.annex.accessed)}. Tags as the DfE gives them: Y, required on every board’s list; Y†, a slot the board fills with a word of its choice; N, optional. Required here means Y; “in the annex, not required” means Y† or N. Foundation and higher tiers are taken together.</li>
<li><b>Not compared</b>: the exam boards’ own lists (AQA, Pearson Edexcel), whose terms do not allow republishing, and other published example lists not set by the DfE or a board. Each source and its licence is recorded in <code>docs/curriculum-explorer-licences.md</code>.</li>
<li><b>Matching rule</b>: both sides are reduced to word forms, then compared exactly. Text after “e.g.” and labels such as (m), (f), (m/f), (pl) are dropped; variants split on “/”, “;”, “,” and on gender labels; bracketed endings give both forms (différent(e) gives différent and différente); a short ending after “/” is applied to the word (nuevo/a gives nueva); German “sich” and French “se” are also tried without; case is ignored and accents are kept. A phrase is matched only as a whole phrase, and an item given as an infinitive is not matched to an inflected form alone. Matching is on the word, not its meaning.</li>
<li><b>Checked by hand</b>: ${esc(K.check.how)} Agreement ${K.check.agree} of ${K.check.n} (${K.check.error_rate}% disagreed): ${K.check.found_agree} of ${K.check.found_n} found items and ${K.check.none_agree} of ${K.check.none_n} not found. Pairs and judgements: <code>data/raw/curriculum/ks4/match_check.json</code>.</li></ul>` : ''}
<h3>Change log</h3>
<ul><li>4 December 2026: page added (vocabulary, word classes, grammar across languages, key stage 3 against the DfE’s GCSE vocabulary annex).</li></ul>
<h3>Reproduce it</h3>
<p><code>scripts/curriculum_languages.py</code> and <code>scripts/curriculum_ks4.py</code> in the site’s repository; tests in <code>scripts/test_curriculum.py</code>.</p>
<p class="cc-fb"><a href="#feedback">Tell me what you see</a> in the form below: an error, a gap, or something that would help.</p>`;
  }

  function draw() {
    document.documentElement.classList.add('cc-ready');
    document.querySelectorAll('#cc-lg button').forEach((b, i) => b.setAttribute('aria-pressed', LG[i][0] === st.lg));
    document.querySelectorAll('#cc-lks button').forEach((b, i) => b.setAttribute('aria-pressed', ['all', 'KS2', 'KS3'][i] === st.ks));
    vocab(); classes(); grammar(); ks4(); method(); stamp();
    tools(() => `Curriculum Explorer  ·  Languages lists${st.lg === 'all' ? '' : '  ·  ' + LN[st.lg]}`, [`Source: ${L.source}, release ${L.release} (${L.commit_date}). OGL v3.0.`, `Draft for consultation until ${CLOSES}, not in force. Quoted as published; nothing translated or rated.`], (sec) => `curriculum-languages-${sec.dataset.tab}`);
    csvButtons();
  }

  async function start() {
    sectionsNav(SECS, CONSULT, CLOSES);
    L = await getJSON('/curriculum/data/languages_lists.json');
    K = await getJSON('/curriculum/data/ks4_vocab.json').catch(() => null);
    $('cc-loading').remove();
    controls(); fillSelects(); draw();
  }
  start().finally(window.CC.ready);
})();
