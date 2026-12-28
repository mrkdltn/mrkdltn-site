/* Curriculum Explorer: plan a response to the DfE's consultation (/curriculum/respond/, December 2026).
   The questions are the DfE's own (data/consult.json, from scripts/fetch_curriculum_consultation.py); the statements are the Explorer's.
   Everything a visitor chooses or writes stays in this browser under "cc-respond": nothing is sent, and the page never suggests an answer. */
(function () {
  'use strict';
  const {$, esc, n0, getJSON, sectionsNav} = window.CC;
  const KEY = 'cc-respond', FORM = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/';
  const KSN = {KS1: 'Key stage 1', KS2: 'Key stage 2', KS3: 'Key stage 3', KS4: 'Key stage 4'};
  const BL = {kept: 'Carried over', reworked: 'Reworked', related: 'Related only', new: 'New in the draft', gone: 'No close match found'};
  const GCSE = {'art-and-design-gcse': ['art-and-design'], 'computing-gcse': ['computing'], 'english-language-gcse': ['english-language'], 'english-literature-gcse': ['english-literature'],
    'geography-gcse': ['geography'], 'mathematics-gcse': ['mathematics'], 'science-gcse': ['science-combined-sciences', 'science-single-sciences']};
  const PARTS = {'design-and-technology': 'design-and-technology', 'food-and-nutrition': 'food-and-nutrition'};     // the form asks about these two apart; the draft keeps them in one file
  const LIM = 10;
  const st = {p: 'curriculum-wide-questions', ks: 'all', b: 'new', q: '', lim: LIM};
  let C = null, IDX = null, rows = [], byId = {}, seq = 0, kept = true;
  const cache = {};

  /* ---------- what is kept in the browser ---------- */
  let mem = {};                                                          // used only when the browser will not store anything
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return mem; } }
  // each change is made to a fresh copy, so two tabs open on different subjects do not wipe out each other's notes
  function edit(fn) {
    const s = load(), p = s[st.p] || (s[st.p] = {a: {}, r: {}, t: {}, s: []}); fn(p);
    if (!Object.keys(p.a).length && !Object.keys(p.r).length && !Object.keys(p.t).length && !p.s.length) delete s[st.p];
    mem = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); kept = true; } catch (e) { kept = false; }
    saved(); progress();
  }
  const mine = () => load()[st.p] || {a: {}, r: {}, t: {}, s: []};
  const setOr = (o, k, v) => { if (v) o[k] = v; else delete o[k]; };
  const part = () => C.parts.find((p) => p.id === st.p);
  const done = (p, m) => p.q.filter((q) => m && ((q.o && m.a[q.n]) || (q.t && m.t[q.n]))).length;
  const short = (p) => p.name.replace(' programme of study', '');
  function saved() { $('rp-saved').textContent = kept ? 'Saved in this browser only.' : 'This browser is not keeping your notes. Copy them before you leave the page.'; $('rp-saved').classList.toggle('bad', !kept); }

  /* ---------- what changes ---------- */
  function stages(r) {
    if (r.y && r.y.length) return [...new Set(r.y.map((y) => { const n = +y.slice(1); return n <= 2 ? 'KS1' : n <= 6 ? 'KS2' : n <= 9 ? 'KS3' : 'KS4'; }))];
    const m = /^KS(\d)(?:-(\d))?$/.exec(r.ks || ''); if (!m) return [];
    const out = []; for (let k = +m[1]; k <= +(m[2] || m[1]); k++) out.push('KS' + k); return out;
  }
  const stageText = (r) => r.v === 'g' ? 'GCSE' : r.y && r.y.length ? (r.y.length > 1 ? `Years ${r.y[0].slice(1)} to ${r.y[r.y.length - 1].slice(1)}` : 'Year ' + r.y[0].slice(1)) : stages(r).length > 1 ? 'Key stages ' + r.ks.slice(2).replace('-', ' to ') : KSN[r.ks] || '';
  async function statements() {
    const p = part(); rows = []; byId = {};
    if (p.kind === 'pos') {
      const D = cache[p.s] || (cache[p.s] = await getJSON(`/curriculum/data/${p.s}.json`)), pt = PARTS[p.id];
      if (p !== part()) return;
      D.d.forEach((r) => { byId[r.id] = r; }); D.c.forEach((r) => { byId[r.id] = r; });
      const inD = (r) => !pt || (r.sj || [D.draft_subjects[0]]).includes(pt);
      // as the Subjects page does: today's cooking and nutrition strand goes with food and nutrition, the rest with the part its counterpart is in
      const inC = (r) => { if (!pt) return true; const food = /nutrition/i.test(r.st || ''); if (food) return pt === 'food-and-nutrition'; return (r.set || [r.m]).map((i) => byId[i]).filter(Boolean).some(inD); };
      const ok = (r) => !r.k && !r.ns;
      rows = D.d.filter((r) => ok(r) && inD(r)).map((r) => Object.assign({v: 'd'}, r)).concat(D.c.filter((r) => ok(r) && inC(r)).map((r) => Object.assign({v: 'c'}, r)));
    } else if (p.kind === 'gcse') {
      const list = await Promise.all(GCSE[p.id].map(async (k) => [k, cache['g-' + k] || (cache['g-' + k] = await getJSON(`/curriculum/data/gcse/${k}.json`))]));
      if (p !== part()) return;
      list.forEach(([k, G]) => G.g.filter((r) => !r.aim).forEach((r) => rows.push({v: 'g', id: k + ':' + r.id, t: r.t, st: (list.length > 1 ? G.name + ' · ' : '') + r.sec + (r.top ? ' · ' + r.top : ''), in: r.in, b: r.b, ks: 'KS4'})));
    }
  }
  const scope = () => rows.filter((r) => r.v === 'g' || st.ks === 'all' || stages(r).includes(st.ks));

  function changes() {
    const p = part(), sec = $('rp-changes'), pos = p.kind === 'pos', host = $('rp-facts');
    const doc = `<a href="${esc(C.doc)}#page=${p.page}" target="_blank" rel="noopener">Read the DfE’s ${p.kind === 'whole' ? 'account of this part' : 'summary of this part'}, from page ${p.page} of the consultation document (PDF) ↗</a>`;
    $('rp-list-wrap').hidden = !rows.length;
    if (!rows.length) {
      $('rp-changes-h').textContent = 'What the DfE proposes';
      host.innerHTML = `<p class="ax-sub">${p.id === 'religious-education' ? 'Religious education is not part of the national curriculum, so the Curriculum Explorer has no comparison for it.' : 'These questions are about the curriculum as a whole. For figures subject by subject, see <a href="/curriculum/?tab=all">all subjects</a> in the Curriculum Explorer.'} ${doc}</p>`;
      return;
    }
    const kss = pos ? Object.keys(KSN).filter((k) => rows.some((r) => stages(r).includes(k))) : [];
    if (st.ks !== 'all' && !kss.includes(st.ks)) st.ks = 'all';
    $('rp-ks-f').hidden = !pos;
    $('rp-ks').innerHTML = pos ? ['all'].concat(kss).map((k) => `<button type="button" data-k="${k}" aria-pressed="${k === st.ks}">${k === 'all' ? 'All' : k}</button>`).join('') : '';
    const F = scope(), d = F.filter((r) => r.v === 'd'), c = F.filter((r) => r.v === 'c'), n = (l, b) => l.filter((r) => r.b === b).length;
    if (pos) {
      const h = IDX.check && IDX.check.bands['gone/c'], tile = (k, v, t) => `<div class="ax-kpi"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${t}</div></div>`;
      $('rp-changes-h').textContent = d.length ? `${n0(n(d, 'new'))} of the draft’s ${n0(d.length)} statements are new${st.ks === 'all' ? '' : ' at ' + KSN[st.ks].toLowerCase()}` : 'The draft has nothing at this stage';
      host.innerHTML = `<div class="ax-kpis">${tile('In the draft', n0(d.length), c.length ? `statements, ${n0(c.length)} today` : 'statements, none today')}${tile('New', n0(n(d, 'new')), 'nothing close today')}${tile('Carried over or reworked', n0(n(d, 'kept') + n(d, 'reworked')), 'have a counterpart today')}${c.length ? tile('No close match found', n0(n(c, 'gone')), `of today’s statements${h ? `. In a hand check across subjects, ${h.counterpart} of ${h.n} had a counterpart after all` : ''}`) : ''}</div>
<p class="ax-sub">Statutory statements, matched by the Curriculum Explorer: a reading of the texts, not a judgement of them. ${doc}<br><a href="/curriculum/?s=${p.s}${PARTS[p.id] ? '&p=' + PARTS[p.id] : ''}&ks=${st.ks}">See the full comparison for ${esc(short(p).toLowerCase().replace('english', 'English'))}</a></p>`;
    } else {
      $('rp-changes-h').textContent = GCSE[p.id].length > 1 ? 'What the draft combined and single science content says' : `The draft content has ${n0(rows.length)} statements`;
      host.innerHTML = `<p class="ax-sub">Statements of the draft GCSE subject content${GCSE[p.id].length > 1 ? ', from two documents, combined sciences and single sciences, which share much of their content' : ''}. The Curriculum Explorer does not hold today’s GCSE content, so it cannot say what is new. ${doc}<br><a href="/curriculum/gcse/?g=${GCSE[p.id][0]}">See how it sits beside the draft national curriculum</a></p>`;
    }
    $('rp-bands').hidden = !pos;
    const bands = [['new', n(d, 'new')], ['reworked', n(d, 'reworked')], ['related', n(d, 'related')], ['kept', n(d, 'kept')], ['gone', n(c, 'gone')]].filter((b) => b[1]);
    if (pos && !bands.some((b) => b[0] === st.b) && bands.length) st.b = bands[0][0];
    $('rp-bands').innerHTML = pos ? bands.map(([b, k]) => `<button type="button" class="ax-chip" data-b="${b}" aria-pressed="${b === st.b}"><i class="cc-sw ${b}"></i> ${BL[b]} ${n0(k)}</button>`).join('') : '';
    list();
    sec.dataset.for = p.id;
  }
  function list() {
    const pos = part().kind === 'pos', q = st.q.trim().toLowerCase();
    // a search looks through every statement at the stage chosen; without one, the kind of match chosen is listed
    const F = scope().filter((r) => q ? (r.t + ' ' + (r.st || '')).toLowerCase().includes(q) : !pos || (r.b === st.b && (r.v === 'd') === (st.b !== 'gone')));
    const got = new Set(mine().s.map((x) => x.id));
    $('rp-count').textContent = q ? `${n0(F.length)} statement${F.length === 1 ? '' : 's'} containing “${st.q.trim()}”${pos ? ', in the draft or today’s curriculum' : ''}` : `${n0(F.length)} statement${F.length === 1 ? '' : 's'}`;
    $('rp-list').innerHTML = F.slice(0, st.lim).map((r) => {
      const o = r.v !== 'g' && r.m ? byId[r.m] : null, on = got.has(r.id), near = o && r.b !== 'new';
      return `<li><div><span class="cc-meta">${r.v === 'c' ? 'Today’s curriculum' : r.v === 'd' ? 'The draft' : 'Draft GCSE'}${r.v === 'g' ? '' : ' · ' + esc(stageText(r))}${r.st && r.st !== '(general)' ? ' · ' + esc(r.st) : ''}</span><span class="cc-dl-t">${r.in ? `<span class="rp-in">${esc(r.in)}: </span>` : ''}${esc(r.t)}</span>${near ? `<span class="cc-dl-o"><b>${r.v === 'c' ? 'Closest in the draft' : r.b === 'related' ? 'Related today' : 'Today'}:</b> ${esc(o.t)}</span>` : ''}</div><button type="button" class="cc-btn rp-pick" data-id="${esc(r.id)}" aria-pressed="${on}">${on ? 'Chosen' : 'Choose'}<span class="cc-vh"> this statement</span></button></li>`;
    }).join('') || '<li class="cc-empty">No statements.</li>';
    $('rp-more').hidden = F.length <= st.lim; $('rp-more').textContent = `Show ${n0(Math.min(20, F.length - st.lim))} more`;
  }
  function chosen() {
    const s = mine().s;
    $('rp-chosen').innerHTML = s.length ? `<h3 class="cc-h3">Statements you have chosen</h3><ul class="rp-ch">${s.map((x) => `<li><span>${esc(x.t)} <small>${esc(x.w)}</small></span><button type="button" class="cc-btn" data-rm="${esc(x.id)}">Remove<span class="cc-vh"> this statement</span></button></li>`).join('')}</ul>` : '';
    document.querySelectorAll('.rp-addst').forEach((b) => { b.hidden = !s.length; b.textContent = s.length === 1 ? 'Add the statement I chose' : `Add the ${s.length} statements I chose`; });
  }

  /* ---------- the DfE's questions ---------- */
  function questions() {
    const p = part(), m = mine(), lastT = p.q.filter((q) => q.t).pop(), rated = p.q.some((q) => q.o);
    const on = {'curriculum-wide-questions': 'the curriculum as a whole', 'digital-national-curriculum': 'the digital national curriculum', 'statutory-implementation-of-the-new-national-curriculum': 'bringing the curriculum into law'}[p.id];
    $('rp-q-h').textContent = `The DfE’s ${p.q.length} questions on ${on || (p.kind === 'gcse' ? 'GCSE ' : '') + short(p).replace(/ GCSE$/, '').replace(/^(?!English)./, (x) => x.toLowerCase())}`;
    $('rp-form').innerHTML = p.q.map((q) => `<fieldset class="rp-q" data-n="${q.n}"><legend><b>${q.n}</b> ${esc(q.q)}</legend>`
      + (q.o ? `<div class="rp-o">${q.o.map((o, i) => `<label><input type="radio" name="q${q.n}" value="${esc(o)}"${m.a[q.n] === o ? ' checked' : ''}> <span>${esc(o)}</span></label>`).join('')}<button type="button" class="rp-clr" data-clr="${q.n}"${m.a[q.n] ? '' : ' hidden'}>Clear</button></div>
<div class="rp-why" data-why="${q.n}"${m.a[q.n] || m.r[q.n] ? '' : ' hidden'}><label class="rp-l" for="r${q.n}">Your reason, for you to use below</label><textarea id="r${q.n}" data-r="${q.n}" rows="2">${esc(m.r[q.n] || '')}</textarea></div>` : '')
      + (q.t ? `<label class="rp-l" for="t${q.n}">Your answer</label><textarea id="t${q.n}" data-t="${q.n}" rows="${q === lastT ? 8 : 5}">${esc(m.t[q.n] || '')}</textarea>
<div class="rp-b">${q === lastT && rated ? `<button type="button" class="cc-btn" data-addr="${q.n}">Add my reasons from above</button>` : ''}${rows.length ? `<button type="button" class="cc-btn rp-addst" data-adds="${q.n}" hidden></button>` : ''}<button type="button" class="cc-btn" data-copy="${q.n}">Copy this answer</button><span class="rp-w" data-w="${q.n}"></span></div>` : '') + '</fieldset>').join('');
    document.querySelectorAll('#rp-form textarea').forEach(grow); p.q.filter((q) => q.t).forEach((q) => count(q.n));
    chosen();
  }
  const grow = (t) => { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight + 2, 0) + 'px'; };
  const count = (n) => { const v = ($('t' + n) || {}).value || '', k = (v.trim().match(/\S+/g) || []).length, w = document.querySelector(`[data-w="${n}"]`); if (w) w.textContent = k ? `${n0(k)} word${k === 1 ? '' : 's'}` : ''; };
  function append(n, text) {
    const t = $('t' + n), v = t.value.replace(/\s+$/, ''); t.value = v ? v + '\n\n' + text : text;
    edit((m) => setOr(m.t, n, t.value)); grow(t); count(n); t.focus();
  }

  /* ---------- taking it to the form ---------- */
  function asText(ids) {
    const s = load(), out = [C.title, 'Notes for a response to the Department for Education’s consultation, which closes at 11:59pm on 7 February 2027.', 'These notes have not been sent to the DfE. Respond at ' + FORM];
    C.parts.filter((p) => ids.includes(p.id) && s[p.id]).forEach((p) => {
      const m = s[p.id]; out.push('', '', p.name.toUpperCase());
      p.q.forEach((q) => { if (!m.a[q.n] && !m.r[q.n] && !m.t[q.n]) return; out.push('', `${q.n}. ${q.q}`); if (m.a[q.n]) out.push('Answer: ' + m.a[q.n]); if (m.r[q.n]) out.push('My reason (the form has no box for this): ' + m.r[q.n]); if (m.t[q.n]) out.push(m.t[q.n]); });
      if (m.s.length) { out.push('', 'Statements chosen'); m.s.forEach((x) => out.push(`- “${x.t}” (${x.w})`)); }
    });
    out.push('', '', 'Questions: Department for Education, Open Government Licence v3.0. Prepared at mrkdltn.com/curriculum/respond');
    return out.join('\n');
  }
  async function copy(text, b) {
    const old = b.dataset.old || (b.dataset.old = b.textContent); let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove(); b.focus();
    }
    b.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { b.textContent = old; }, 1800);
  }
  function progress() {
    const s = load(), begun = C.parts.filter((p) => s[p.id]), here = part();
    const li = (p) => `<li><button type="button" class="cc-linkbtn" data-go="${p.id}"${p.id === st.p ? ' aria-current="true"' : ''}>${esc(p.name)}</button><span>${done(p, s[p.id])} of ${p.q.length} answered</span></li>`;
    $('rp-begun').innerHTML = begun.length ? `<h3 class="cc-h3">Parts you have begun</h3><ul class="rp-begun">${begun.map(li).join('')}</ul>` : '<p class="ax-sub">Nothing written yet.</p>';
    $('rp-open').href = here.url; $('rp-open').textContent = `Open “${here.name}” on the DfE’s form ↗`;
    ['rp-copy', 'rp-txt', 'rp-clear'].forEach((i) => { $(i).disabled = !begun.length; });
  }

  /* ---------- choosing a part ---------- */
  async function show(scroll) {
    const me = ++seq, p = part(); st.q = ''; $('rp-search').value = ''; st.lim = LIM; st.b = 'new';
    $('rp-part').value = st.p; rows = []; byId = {};
    document.title = `${p.name} · Plan your response · Curriculum Explorer · mrkdltn.com`;
    const u = new URLSearchParams(); u.set('p', st.p); if (st.ks !== 'all') u.set('ks', st.ks); history.replaceState(null, '', location.pathname + '?' + u);
    try { await statements(); } catch (e) { rows = []; }
    if (me !== seq) return;
    changes(); questions(); progress(); saved();
    if (scroll) jump('changes');
  }
  let jump = () => {};
  function clock() {
    const end = new Date(C.closes), left = Math.floor((end - Date.now()) / 864e5), over = Date.now() > end;
    $('rp-clock').textContent = over ? 'The consultation has closed. Your notes are still here to copy.' : left < 1 ? 'The consultation closes today, at 11:59pm.' : `${left} day${left === 1 ? '' : 's'} left. The consultation closes at 11:59pm on 7 February 2027.`;
  }

  async function start() {
    jump = sectionsNav([['how', 'How it works'], ['changes', 'What changes'], ['questions', 'The questions'], ['take', 'Take it to the form'], ['method', 'Sources']], FORM, '7 February 2027');
    [C, IDX] = await Promise.all([getJSON('/curriculum/data/consult.json'), getJSON('/curriculum/data/index.json')]);
    clock();
    const u = new URLSearchParams(location.search), want = u.get('p');
    if (C.parts.some((p) => p.id === want)) st.p = want;
    if (KSN[u.get('ks')]) st.ks = u.get('ks');
    $('rp-part').innerHTML = [['whole', 'The whole curriculum'], ['pos', 'Subjects'], ['gcse', 'GCSEs']].map(([k, l]) => `<optgroup label="${l}">${C.parts.filter((p) => p.kind === k).map((p) => `<option value="${p.id}">${esc(short(p))}</option>`).join('')}</optgroup>`).join('');
    $('rp-n').textContent = n0(C.parts.reduce((a, p) => a + p.q.length, 0));
    $('rp-read').textContent = new Date(C.read + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});

    $('rp-part').addEventListener('change', (e) => { st.p = e.target.value; st.ks = 'all'; show(); });
    $('rp-ks').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.ks = b.dataset.k; st.lim = LIM; changes(); const n = document.querySelector(`#rp-ks [data-k="${st.ks}"]`); if (n) n.focus(); });
    $('rp-bands').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.b = b.dataset.b; st.q = ''; $('rp-search').value = ''; st.lim = LIM; changes(); const n = document.querySelector(`#rp-bands [data-b="${st.b}"]`); if (n) n.focus(); });
    $('rp-search').addEventListener('input', (e) => { st.q = e.target.value; st.lim = LIM; list(); });
    $('rp-more').addEventListener('click', () => { const from = st.lim; st.lim += 20; list(); const n = document.querySelectorAll('.rp-pick')[from]; if (n) n.focus(); });
    $('rp-list').addEventListener('click', (e) => {
      const b = e.target.closest('.rp-pick'); if (!b) return; const r = rows.find((x) => x.id === b.dataset.id); if (!r) return;
      edit((m) => { const i = m.s.findIndex((x) => x.id === r.id); if (i >= 0) m.s.splice(i, 1); else m.s.push({id: r.id, t: (r.in ? r.in + ': ' : '') + r.t, w: r.v === 'c' ? `today’s curriculum, ${stageText(r).toLowerCase()}` : r.v === 'g' ? 'draft GCSE content' : `draft, ${stageText(r).toLowerCase()}`}); });
      const on = mine().s.some((x) => x.id === r.id); b.setAttribute('aria-pressed', on); b.firstChild.textContent = on ? 'Chosen' : 'Choose'; chosen();
    });
    $('rp-chosen').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; edit((m) => { m.s = m.s.filter((x) => x.id !== b.dataset.rm); }); chosen(); if (rows.length) list(); });
    const form = $('rp-form');
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('change', (e) => { if (e.target.type !== 'radio') return; const n = e.target.name.slice(1); edit((m) => { m.a[n] = e.target.value; }); form.querySelector(`[data-clr="${n}"]`).hidden = false; form.querySelector(`[data-why="${n}"]`).hidden = false; });
    form.addEventListener('input', (e) => { const t = e.target, d = t.dataset; if (d.r) edit((m) => setOr(m.r, d.r, t.value.trim() ? t.value : '')); else if (d.t) { edit((m) => setOr(m.t, d.t, t.value.trim() ? t.value : '')); count(d.t); } else return; grow(t); });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, m = mine();
      if (d.clr) { edit((x) => { delete x.a[d.clr]; }); form.querySelectorAll(`[name="q${d.clr}"]`).forEach((i) => { i.checked = false; }); b.hidden = true; form.querySelector(`[data-why="${d.clr}"]`).hidden = !m.r[d.clr]; form.querySelector(`[name="q${d.clr}"]`).focus(); }
      if (d.addr) { const t = part().q.filter((q) => m.r[q.n]).map((q) => `Question ${q.n}${m.a[q.n] ? ` (${m.a[q.n]})` : ''}: ${m.r[q.n].trim()}`).join('\n\n'); if (t) append(d.addr, t); else { b.textContent = 'No reasons written yet'; setTimeout(() => { b.textContent = 'Add my reasons from above'; }, 1800); } }
      if (d.adds) append(d.adds, m.s.map((x) => `“${x.t}” (${x.w})`).join('\n'));
      if (d.copy) copy($('t' + d.copy).value, b);
    });
    $('rp-begun').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b) return; st.p = b.dataset.go; st.ks = 'all'; show(true); });
    const all = () => C.parts.map((p) => p.id);
    $('rp-copy').addEventListener('click', (e) => copy(asText(all()), e.target));
    $('rp-txt').addEventListener('click', () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + asText(all()).replace(/\n/g, '\r\n')], {type: 'text/plain;charset=utf-8'})); a.href = url; a.download = 'curriculum-consultation-notes.txt'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); });
    $('rp-clear').addEventListener('click', () => { if (!confirm('Clear everything you have written here, in every part? This cannot be undone.')) return; mem = {}; try { localStorage.removeItem(KEY); } catch (e) { /* nothing was kept */ } show(); });
    addEventListener('storage', (e) => { if (e.key === KEY && !document.hasFocus()) { questions(); progress(); if (rows.length) list(); } });
    // printed, the page is the visitor's notes and nothing else
    addEventListener('beforeprint', () => { $('rp-print').textContent = asText(all()); });
    await show();
  }
  start().finally(window.CC.ready).catch(() => { $('cc-loading').textContent = 'The questions could not be loaded. Please reload the page.'; $('cc-loading').style.display = 'block'; });
})();
