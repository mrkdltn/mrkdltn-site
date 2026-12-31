/* What pupils take at GCSE (#subjects): each GCSE subject with 10 or more entries at the school in 2024/25, as a share of
   its pupils at the end of key stage 4, beside its similar schools (pooled) and England's mainstream schools, grouped as the
   curriculum is, each linked to the draft national curriculum where the Curriculum Explorer has that subject.
   Data: /explorer/data/subj/<urn mod 32>.json and subj/meta.json, from scripts/fetch_ks4_subjects.py (rule of 10 applied there).
   Figures only: no reading words, no colour for higher or lower, since taking more or fewer of a subject is neither good nor bad. */
(() => {
  const OE = window.OE; if (!OE || !window.dash) return;
  const SHARDS = 32;                                   // also SUBJ_SHARDS in scripts/build_data.py
  const sec = document.getElementById('subjects'); if (!sec) return;
  const box = document.getElementById('oe-subj'), read = document.getElementById('oe-subj-read'), missEl = document.getElementById('oe-subj-miss');
  const nav = document.querySelector('.oe-nav a[href="#subjects"]');
  const S = () => { const s = dash.data('school'); return s.status === 'ok' && s.data && s.data[0] ? s.data[0] : null; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const f1 = (v) => (v < 0.05 ? '0' : v.toFixed(1)) + '%';
  const G = '/curriculum/gcse/?g=', K = '/curriculum/?s=';
  // the DfE's subject groups, named as a school would name them, in families, with the draft curriculum page for each
  const SUBJ = {
    'English Language': ['English language', 'Core', G + 'english-language', 'Draft GCSE content'],
    'English Literature': ['English literature', 'Core', G + 'english-literature', 'Draft GCSE content'],
    'Maths (General)': ['Mathematics', 'Core', G + 'mathematics', 'Draft GCSE content'],
    'Statistics': ['Statistics', 'Core'],
    'Science Double Award': ['Combined science (double award)', 'Sciences', G + 'science-combined-sciences', 'Draft GCSE content'],
    'Biology': ['Biology', 'Sciences', G + 'science-single-sciences', 'Draft GCSE content'],
    'Chemistry (General)': ['Chemistry', 'Sciences', G + 'science-single-sciences', 'Draft GCSE content'],
    'Physics (General)': ['Physics', 'Sciences', G + 'science-single-sciences', 'Draft GCSE content'],
    'Astronomy': ['Astronomy', 'Sciences'], 'Geology': ['Geology', 'Sciences'], 'Electronics (Physics)': ['Electronics', 'Sciences'],
    'Psychology (General)': ['Psychology', 'Sciences'],
    'History': ['History', 'Humanities', K + 'history&ks=KS3', 'Draft key stage 3'],
    'Geography': ['Geography', 'Humanities', G + 'geography', 'Draft GCSE content'],
    'Religious Studies': ['Religious studies', 'Humanities'],
    'Sociology': ['Sociology', 'Humanities'], 'Economics': ['Economics', 'Humanities'], 'Business Studies': ['Business', 'Humanities'],
    'Community Development': ['Social studies', 'Humanities'], 'Media Studies': ['Media studies', 'Humanities'],
    'Classical Civilisation': ['Classical civilisation', 'Humanities'], 'Ancient History': ['Ancient history', 'Humanities'],
    'Computer Science': ['Computer science', 'Technology', G + 'computing', 'Draft GCSE content'],
    'D & T': ['Design and technology', 'Technology', K + 'design-and-technology&ks=KS3', 'Draft key stage 3'],
    'Food Technology': ['Food preparation and nutrition', 'Technology'], 'Engineering Studies': ['Engineering', 'Technology'],
    'Art & Design': ['Art and design', 'Arts', G + 'art-and-design', 'Draft GCSE content'],
    'Photography': ['Photography (art and design)', 'Arts', G + 'art-and-design', 'Draft GCSE content'],
    'Music Studies (General)': ['Music', 'Arts', K + 'music&ks=KS3', 'Draft key stage 3'],
    'Speech & Drama': ['Drama', 'Arts'], 'Dance: General': ['Dance', 'Arts'],
    'Sports Studies': ['Physical education', 'Physical education', K + 'physical-education&ks=KS4', 'Draft key stage 4'],
    'French Language': ['French'], 'Spanish': ['Spanish'], 'German': ['German'], 'Italian': ['Italian'], 'Chinese': ['Chinese'],
    'Latin': ['Latin'], 'Greek (Classic)': ['Classical Greek'], 'Greek': ['Modern Greek'], 'Japanese Language': ['Japanese'],
    'Persian Language': ['Persian'], 'Hebrew Language': ['Modern Hebrew'], 'Other Classical Languages': ['Biblical Hebrew'],
  };
  const FAM = ['Core', 'Sciences', 'Humanities', 'Languages', 'Technology', 'Arts', 'Physical education'];
  const info = (s) => { const v = SUBJ[s]; if (!v) return {name: s, fam: 'Languages', url: '/curriculum/languages/', link: 'Draft languages lists'};   // every other group is a language
    return v.length === 1 ? {name: v[0], fam: 'Languages', url: '/curriculum/languages/', link: 'Draft languages lists'} : {name: v[0], fam: v[1], url: v[2], link: v[3]}; };

  let META = null; const shards = {};
  const meta = () => META || (META = fetch('/explorer/data/subj/meta.json').then((r) => r.json()));
  const shard = (urn) => { const k = urn % SHARDS; return shards[k] || (shards[k] = fetch('/explorer/data/subj/' + k + '.json').then((r) => r.json())); };
  const show = (on) => { sec.hidden = !on; if (nav) nav.hidden = !on; };
  OE.xd.subjects = null;

  const draw = async () => {
    const r = S(); if (!r || (r.phase || 'Secondary') !== 'Secondary') { show(false); return; }
    const urn = +r.urn; if (sec.dataset.urn === String(urn)) return; sec.dataset.urn = urn;
    let m, rec; try { [m, rec] = await Promise.all([meta(), shard(urn).then((d) => d[urn])]); } catch (e) { show(false); return; }
    if (+S().urn !== urn) return;
    if (!rec) { show(false); OE.xd.subjects = null; return; }
    const [pupils, small, rows, miss] = rec, grp = rows.length && rows[0].length > 2 ? rows[0][4] : 0;
    const items = rows.map((x) => ({...info(m.subj[x[0]]), dfe: m.subj[x[0]], n: x[1], me: Math.min(100, 100 * x[1] / pupils), g: x.length > 2 ? x[2] : null, gk: x[3], eng: m.eng[x[0]]}));
    OE.xd.subjects = {r, pupils, small, items, grp, meta: m};
    read.innerHTML = `In ${esc(m.meta.year)}, <b>${pupils.toLocaleString('en-GB')}</b> pupils finished key stage 4 here. They were entered for <b>${items.length}</b> GCSE subject${items.length === 1 ? '' : 's'} with 10 or more entries each` +
      (small ? `, and ${small} more with fewer than 10, which are not named.` : '.') + (grp ? ` The comparison is the ${grp} similar schools with GCSE figures, taken together.` : ' There are too few similar schools with GCSE figures for a comparison.');
    let h = '', shown = 0; const FOLD = 12;
    FAM.forEach((fam) => { const list = items.filter((x) => x.fam === fam).sort((a, b) => b.me - a.me); if (!list.length) return;
      h += `<h3 class="oe-subj-fam">${fam}</h3>`;
      list.forEach((x) => { const pos = (v) => Math.max(0, Math.min(100, v)) + '%';
        h += `<div class="oe-prow"${++shown > FOLD ? ' data-fold' : ''}><div class="lab"><b>${esc(x.name)}</b><small>${x.n.toLocaleString('en-GB')} entries` + (x.url ? ` · <a href="${x.url}">${x.link}</a>` : '') + `</small></div>` +
          `<div class="track" role="img" aria-label="${esc(x.name)}: ${f1(x.me)} of pupils here${x.g != null ? ', ' + f1(x.g) + ' at similar schools' : ''}, ${f1(x.eng)} in England">` +
          (x.g != null ? `<i class="gm" style="left:${pos(x.g)}"></i>` : '') + `<i class="nm" style="left:${pos(x.eng)}"></i><i class="me" style="left:${pos(x.me)}"></i></div>` +
          `<div class="vals"><span class="s">${f1(x.me)}</span><span class="g">${x.g != null ? f1(x.g) : '–'}</span><span class="e">${f1(x.eng)}</span></div></div>`; }); });
    box.innerHTML = h;
    // long lists fold to the first 12 rows, families kept whole where they start before the fold
    const more = document.getElementById('oe-subj-more'), extra = shown - FOLD;
    const fold = (on) => { box.querySelectorAll('[data-fold]').forEach((e) => { e.hidden = on; });
      box.querySelectorAll('h3.oe-subj-fam').forEach((h3) => { let n = h3.nextElementSibling, vis = false; while (n && n.tagName !== 'H3') { if (!n.hidden) vis = true; n = n.nextElementSibling; } h3.hidden = !vis; });
      more.textContent = on ? `Show all ${shown} subjects` : 'Show fewer'; more.setAttribute('aria-expanded', String(!on)); };
    more.hidden = extra <= 0; if (extra > 0) { fold(true); more.onclick = () => fold(more.getAttribute('aria-expanded') === 'true'); }
    if (miss && miss.length) { missEl.hidden = false;
      missEl.querySelector('ul').innerHTML = miss.map((x) => { const i = info(m.subj[x[0]]); return `<li><b>${esc(i.name)}</b>: entered at ${x[2]} of ${x[3]} similar schools, ${f1(x[1])} of their pupils taken together` + (i.url ? ` · <a href="${i.url}">${i.link}</a>` : '') + '</li>'; }).join(''); }
    else missEl.hidden = true;
    show(true);
  };
  dash.onData(() => { draw(); });
  draw();

  if (OE.exhibit) OE.exhibit({name: 'gcse-subjects', host: box, kinds: ['CSV'], hideAlso: [document.getElementById('oe-subj-leg')],
    title: () => 'What pupils take at GCSE, 2024/25',
    source: () => { const x = OE.xd.subjects; return (x ? x.meta.meta.source + ', published 23 April 2026' : 'DfE, Key stage 4 performance 2024/25 (final)') + '; similar schools from the open replica of the DfE and Ofsted similar-schools model (technical note, 16 July 2026). Subjects with fewer than 10 entries at the school are not named.'; },
    table: () => { const x = OE.xd.subjects; if (!x) return null;
      const list = FAM.flatMap((fam) => x.items.filter((i) => i.fam === fam).sort((a, b) => b.me - a.me));
      return {caption: 'GCSE entries as a share of pupils at the end of key stage 4, 2024/25', cols: ['Subject', 'Family', 'Entries', 'This school', 'Similar schools', 'England'], num: [0, 0, 1, 1, 1, 1],
        rows: list.map((i) => ({cells: [i.name, i.fam, i.n.toLocaleString('en-GB'), f1(i.me), i.g != null ? f1(i.g) : '–', f1(i.eng)]})),
        note: 'Entries, not pupils: a pupil entered twice in one subject counts twice. Similar schools are taken together (all their entries over all their pupils).',
        csvCols: ['urn', 'school', 'subject', 'dfe_subject_group', 'family', 'entries', 'pupils_end_ks4', 'pct_school', 'pct_similar_schools', 'similar_schools_entering', 'pct_england_mainstream'],
        csv: list.map((i) => [x.r.urn, x.r.name, i.name, i.dfe, i.fam, i.n, x.pupils, i.me.toFixed(1), i.g != null ? i.g : '', i.gk != null ? i.gk : '', i.eng])}; }});
})();
