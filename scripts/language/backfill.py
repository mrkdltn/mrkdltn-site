#!/usr/bin/env python3
"""Backfill the Report Language corpus: the text of every renewed-framework report card for a state-funded school.

Which reports: every school whose latest full inspection in Ofsted's MI (data/raw/ofsted_mi_latest.csv) began on or
after 10 November 2025, plus every report card read daily since the last MI (data/raw/reports_daily.csv, which already
holds each PDF's address). For MI schools the reader opens the school's page on reports.ofsted.gov.uk and takes the
newest document titled "School inspection", exactly as scripts/fetch_reports.py does.

Where it writes: OUT (default ../mrkdltn-data/report-language, outside the repository and its history):
  text/<urn>.txt.gz   the PDF's extracted text, unparsed (the parser removes names and the inspection team section)
  manifest.jsonl      one line per school read: urn, pdf address, document date, pages, characters, sha256, fetched
  errors.jsonl        failures, retried on the next run
Resumable and incremental: a URN already in the manifest is skipped unless its report has changed (needs_fetch: a
later inspection, a new PDF address from the daily reader, or a new publication date from the same source), so
stopping and starting again loses nothing, and a daily run reads only new and changed report cards. A re-read report
replaces its manifest line in place.

Every download is verified before it is kept (verify): files.ofsted.gov.uk sometimes serves the wrong document on a
first request. The PDF must carry the school's URN; its inspection date must not be earlier than the one expected;
and its grades must agree with Ofsted's MI where the MI holds the same inspection. A failed check is re-downloaded
(three attempts). Only grade differences on a document that downloads identically every time are kept, with a note
in the manifest (verify_note), as these are differences between Ofsted's two publications, not a wrong document.

Polite by design: the same user agent and pause as fetch_reports.py, one request at a time.

  python3 scripts/language/backfill.py [--out DIR] [--limit N] [--new-list FILE]
"""
import argparse, collections, csv, datetime as dt, gzip, hashlib, io, json, os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
import fetch_reports as fr  # noqa: E402  (get(), latest_inspection_pdf(), BASE, UA, PAUSE)

RAW = os.path.join(HERE, '..', '..', 'data', 'raw')
RENEWED = '2025-11-10'
TYPE = {'Nursery': 20, 'Primary': 21, 'Alternative provision': 22, 'Secondary': 23, 'Special': 25}


# Ofsted files some schools under a category other than their phase's (all-through schools under 28, for example);
# when the expected page is missing, try the others in turn
OTHER_TYPES = [28, 21, 23, 25, 22, 20, 24, 26, 27, 29, 30, 31, 32]


def provider_page(t):
    first = TYPE.get(t['phase'], 21)
    for ty in [first] + [x for x in OTHER_TYPES if x != first]:
        try:
            return fr.get(f"{fr.BASE}/provider/{ty}/{t['urn']}")
        except Exception as e:  # noqa: BLE001
            if '404' not in str(e):
                raise
    raise RuntimeError('no provider page under any category')


def targets():
    out = {}
    for r in csv.DictReader(open(os.path.join(RAW, 'ofsted_mi_latest.csv'), encoding='utf-8')):
        if r['f_start'] >= RENEWED and r['f_rel'] != 'No':
            out[r['urn']] = {'urn': r['urn'], 'phase': r['phase'], 'insp_date': r['f_start'], 'pub': r['f_pub'], 'from': 'MI', 'pdf': ''}
    for r in csv.DictReader(open(os.path.join(RAW, 'reports_daily.csv'), encoding='utf-8')):
        if r.get('insp_date', '') >= RENEWED and r['insp_date'] >= out.get(r['urn'], {}).get('insp_date', ''):
            out[r['urn']] = {'urn': r['urn'], 'phase': r['phase'], 'insp_date': r['insp_date'], 'pub': r.get('published', ''),
                             'from': 'daily', 'pdf': r.get('source', '')}
    return sorted(out.values(), key=lambda t: int(t['urn']))


def needs_fetch(t, rec):
    """Is target t new, or changed since the manifest record rec was read? None when unchanged, else the reason."""
    if rec is None:
        return 'new'
    if t['insp_date'] > rec.get('insp_date', ''):
        return 'later inspection'
    if t['from'] == 'daily' and t['pdf'] and t['pdf'] != rec.get('pdf'):
        return 'new PDF address'
    if t.get('pub') and t['from'] == rec.get('from') and t['pub'] != rec.get('pub', ''):
        return 'new publication date'
    return None


MI_AREAS = ['g_inc', 'g_ct', 'g_ach', 'g_ab', 'g_pd', 'g_ey', 'g_p16', 'g_lg', 'g_sg']


def verify(t, text, mi_row=None):
    """Problems with a downloaded document for target t, as (kind, detail); empty when it is the right one.
    kind 'urn' and 'date' mean a wrong document; 'grades' a disagreement with the MI on the same inspection."""
    got = fr.parse_pdf_text(text)
    joined = re.sub(r'\s+', ' ', text)
    m = re.search(r'(?:Unique reference number(?: \(URN\))?|\bURN)\s*:?\s*(\d{6,7})\b', joined)
    urn = m.group(1) if m else ''
    if urn != t['urn']:
        return [('urn', f'URN in the PDF is {urn or "missing"}')]
    out = []
    pdf_date = got.get('insp_date', '')
    if got and pdf_date and t.get('insp_date') and pdf_date < t['insp_date']:
        out.append(('date', f'PDF inspection {pdf_date} is earlier than expected {t["insp_date"]}'))
    if got and mi_row and mi_row.get('f_start') == pdf_date:
        for col in MI_AREAS:
            want = (mi_row.get(col) or '').strip()
            if want in ('', 'Not applicable'):
                continue
            if got.get(col) and got[col] != want:
                out.append(('grades', f'{col} differs from the MI'))
    return out


def latest_report_pdf(provider_html):
    """URL and date of the newest report card on a provider page. Ofsted files most under "School inspection" but
    some under "Full inspection" (seen 29 November 2026); monitoring letters and other documents are never taken.
    verify() then checks the URN, the inspection date and the grades, so an older full inspection is refused."""
    for m in re.finditer(r'href="(https://files\.ofsted\.gov\.uk/v1/file/\d+)"[^>]*>(.*?)</a>', provider_html, re.S):
        txt = re.sub(r'<[^>]+>|\s+', ' ', m.group(2))
        if 'School inspection' in txt or 'Full inspection' in txt:
            return m.group(1), fr.long_date(txt)
    return None, ''


def read_pdf(b):
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(b))
    return '\n'.join((p.extract_text() or '') for p in reader.pages), len(reader.pages)


def fetch_verified(t, mi_row, attempts=3, pause=10, get=None, extract=read_pdf, sleep=time.sleep):
    """Download and verify t's report; returns (pdf, link_date, bytes, text, pages, note). Raises on a wrong
    document. The provider page is read again on each attempt, as the wrong document can come from either request."""
    get = get or fr.get
    shas, last = set(), []
    for i in range(attempts):
        pdf, link_date = t['pdf'], ''
        if not pdf:
            pdf, link_date = latest_report_pdf(provider_page(t))
        if not pdf:
            raise RuntimeError('no School inspection document on the provider page')
        b = get(pdf, binary=True)
        text, pages = extract(b)
        problems = verify(t, text, mi_row)
        if not problems:
            return pdf, link_date, b, text, pages, ''
        shas.add(hashlib.sha256(b).hexdigest())
        last = problems
        if i + 1 < attempts:
            sleep(pause * (i + 1))
    if all(k == 'grades' for k, _ in last) and len(shas) == 1:
        return pdf, link_date, b, text, pages, '; '.join(d for _, d in last)
    raise RuntimeError('verification failed after %d downloads: %s' % (attempts, '; '.join(d for _, d in last)))


def read_manifest(path):
    recs = []
    if os.path.exists(path):
        recs = [json.loads(l) for l in open(path) if l.strip()]
    return recs


def write_manifest(path, recs):
    tmp = path + '.tmp'
    with open(tmp, 'w') as f:
        for r in recs:
            f.write(json.dumps(r) + '\n')
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.normpath(os.path.join(HERE, '..', '..', '..', 'mrkdltn-data', 'report-language')))
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--new-list', help='write the URNs read in this run here, one per line (for parse.py --urn-file)')
    a = ap.parse_args()
    os.makedirs(os.path.join(a.out, 'text'), exist_ok=True)
    man = os.path.join(a.out, 'manifest.jsonl')
    recs = read_manifest(man)
    pos = {r['urn']: i for i, r in enumerate(recs)}
    mi = {r['urn']: r for r in csv.DictReader(open(os.path.join(RAW, 'ofsted_mi_latest.csv'), encoding='utf-8'))}
    todo = []
    for t in targets():
        why = needs_fetch(t, recs[pos[t['urn']]] if t['urn'] in pos else None)
        if why:
            todo.append((t, why))
    print(f'{len(recs)} already read, {len(todo)} to read ('
          f'{", ".join(f"{k} {v}" for k, v in sorted(collections.Counter(w for _, w in todo).items()))})', flush=True)
    n, read = 0, []
    for t, why in todo:
        if a.limit and n >= a.limit:
            break
        try:
            pdf, link_date, b, text, pages, note = fetch_verified(t, mi.get(t['urn']))
            with gzip.open(os.path.join(a.out, 'text', t['urn'] + '.txt.gz'), 'wt', encoding='utf-8') as f:
                f.write(text)
            rec = dict(t, pdf=pdf, link_date=link_date, pages=pages, chars=len(text),
                       sha256=hashlib.sha256(b).hexdigest(), fetched=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'))
            if note:
                rec['verify_note'] = note
            if why != 'new':
                rec['refetched'] = why
            if t['urn'] in pos:
                recs[pos[t['urn']]] = rec
                write_manifest(man, recs)
            else:
                pos[t['urn']] = len(recs)
                recs.append(rec)
                with open(man, 'a') as f:
                    f.write(json.dumps(rec) + '\n')
            read.append(t['urn'])
            n += 1
            if n % 50 == 0:
                print(f'{dt.datetime.now():%H:%M} {n} of {len(todo)} read', flush=True)
        except Exception as e:  # noqa: BLE001  keep going; failures are retried on the next run
            with open(os.path.join(a.out, 'errors.jsonl'), 'a') as f:
                f.write(json.dumps({'urn': t['urn'], 'error': str(e)[:300], 'at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')}) + '\n')
    if a.new_list:
        with open(a.new_list, 'w') as f:
            f.write(''.join(u + '\n' for u in read))
    print(f'finished: {n} read in this run, {len(recs)} in the manifest', flush=True)


if __name__ == '__main__':
    main()
