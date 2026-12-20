#!/usr/bin/env python3
"""Move the name-stripped Report Language corpus to and from the private R2 bucket.

Uploads ONLY what is safe to keep away from this repository's owner's machine (ALLOWED):
  parsed/<urn>.json      section text with every name removed (see docs/report-language/parse-audit.md)
  parsed/index.csv       the internal key (URN, dates, PDF address, checksums, parse warnings)
  manifest.jsonl         what was read and when
  meta.json              parser version, mode, counts and the name-check baseline (hashes only)
  state/context.json.gz  parse.py's corpus context: hashed line and word counts, hashed given names, no text
Never uploaded: raw extracted text (text/), anything in restricted/ or secrets/, or parsed/check.json (it quotes
residual name-check hits for reading by eye). Anything outside ALLOWED is refused.

Commands (docs/report-language/corpus-job.md):
  pull --data DIR       daily run, before reading: download manifest, index, meta and context; refuse (exit 1) when
                        the bucket has no meta.json or its parser version is not parse.py's
  push --data DIR --mode full --baseline FILE
                        upload every parsed report, delete parsed reports in the bucket that this run did not make,
                        write meta.json with the name-check baseline
  push --data DIR --mode incremental --urn-file FILE
                        upload only those reports (deleting the bucket's copy of any that is no longer a report
                        card), then index, manifest, context and meta
  pull-corpus --data DIR
                        the monthly Verbatim refresh (verbatim-refresh.yml): download, read only, the name-stripped
                        corpus: every parsed report, the index, the manifest and meta.json; nothing else
meta.json goes last, so a run that fails part-way leaves the previous meta in place.

Credentials come from the environment (GitHub Actions secrets): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
R2_SECRET_ACCESS_KEY. Bucket: mrkdltn-report-language (private; created 26 November 2026). For a dry run,
--local-bucket DIR uses a folder as the bucket, with no network and no credentials.
"""
import argparse, csv, datetime as dt, glob, json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
BUCKET = 'mrkdltn-report-language'
ALLOWED = re.compile(r'^(?:parsed/\d{6,7}\.json|parsed/index\.csv|manifest\.jsonl|meta\.json|state/context\.json\.gz)$')
FORBIDDEN = ('text/', 'restricted/', 'secrets/')
STATE = ['manifest.jsonl', 'parsed/index.csv', 'meta.json', 'state/context.json.gz']


def safe(rel):
    if rel.startswith(FORBIDDEN) or rel.endswith('check.json') or not ALLOWED.match(rel):
        sys.exit(f'refusing to upload {rel}')
    return rel


class S3Bucket:
    def __init__(self, prefix):
        import boto3
        acct = os.environ['R2_ACCOUNT_ID'].strip()
        self.s3 = boto3.client('s3', endpoint_url=f'https://{acct}.r2.cloudflarestorage.com',
                               aws_access_key_id=os.environ['R2_ACCESS_KEY_ID'].strip(),
                               aws_secret_access_key=os.environ['R2_SECRET_ACCESS_KEY'].strip(), region_name='auto')
        self.prefix = prefix

    def get(self, rel, path):
        from botocore.exceptions import ClientError
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        try:
            self.s3.download_file(BUCKET, self.prefix + rel, path)
            return True
        except ClientError as e:
            if e.response.get('Error', {}).get('Code') in ('404', 'NoSuchKey', 'NotFound'):
                return False
            raise

    def put(self, path, rel):
        ct = ('application/json' if rel.endswith('.json') else 'text/csv' if rel.endswith('.csv')
              else 'application/gzip' if rel.endswith('.gz') else 'application/x-ndjson')
        self.s3.upload_file(path, BUCKET, self.prefix + safe(rel), ExtraArgs={'ContentType': ct})

    def delete(self, rel):
        self.s3.delete_object(Bucket=BUCKET, Key=self.prefix + rel)

    def list(self, sub):
        out, tok = [], None
        while True:
            kw = {'Bucket': BUCKET, 'Prefix': self.prefix + sub}
            if tok:
                kw['ContinuationToken'] = tok
            r = self.s3.list_objects_v2(**kw)
            out += [o['Key'][len(self.prefix):] for o in r.get('Contents', [])]
            if not r.get('IsTruncated'):
                return out
            tok = r['NextContinuationToken']


class LocalBucket:
    """A folder standing in for the bucket, for dry runs and tests."""

    def __init__(self, root, prefix):
        self.root = os.path.join(root, prefix)

    def get(self, rel, path):
        src = os.path.join(self.root, rel)
        if not os.path.exists(src):
            return False
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        shutil.copyfile(src, path)
        return True

    def put(self, path, rel):
        dst = os.path.join(self.root, safe(rel))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(path, dst)

    def delete(self, rel):
        p = os.path.join(self.root, rel)
        if os.path.exists(p):
            os.remove(p)

    def list(self, sub):
        return sorted(os.path.relpath(p, self.root).replace(os.sep, '/')
                      for p in glob.glob(os.path.join(self.root, sub, '**', '*'), recursive=True) if os.path.isfile(p))


def current_version():
    import parse
    return parse.parser_version()


def pull(a, b):
    meta_path = os.path.join(a.data, 'meta.json')
    if not b.get('meta.json', meta_path):
        sys.exit('The bucket has no meta.json, so its corpus was not made by this job: run the workflow with mode "full".')
    meta = json.load(open(meta_path))
    want = current_version()
    if meta.get('parser_version') != want:
        sys.exit(f'parse.py has changed since the last full run (bucket {meta.get("parser_version")}, now {want}): '
                 'run the workflow with mode "full" to re-parse every report on the current parser.')
    for rel in STATE:
        if rel != 'meta.json' and not b.get(rel, os.path.join(a.data, rel)):
            sys.exit(f'the bucket has meta.json but no {rel}: run the workflow with mode "full".')
    n = sum(1 for l in open(os.path.join(a.data, 'manifest.jsonl')) if l.strip())
    print(f'parser {want} matches the bucket; {n} reports in its manifest (last full run {meta.get("full_run_at")})')


def pull_corpus(a, b):
    """Read only: the name-stripped corpus for the Verbatim refresh. Only objects ALLOWED names are fetched."""
    if not b.get('meta.json', os.path.join(a.data, 'meta.json')):
        sys.exit('The bucket has no meta.json: there is no corpus to refresh from.')
    for rel in ('parsed/index.csv', 'manifest.jsonl'):
        if not b.get(safe(rel), os.path.join(a.data, rel)):
            sys.exit(f'the bucket has no {rel}')
    want = {f"parsed/{r['urn']}.json" for r in csv.DictReader(open(os.path.join(a.data, 'parsed', 'index.csv'), newline=''))
            if r['status'] == 'parsed'}
    have = set(b.list('parsed/'))
    missing = sorted(want - have)
    if missing:
        sys.exit(f'{len(missing)} parsed reports in the index are not in the bucket: run the corpus workflow again')
    for rel in sorted(want):
        b.get(safe(rel), os.path.join(a.data, rel))
    meta = json.load(open(os.path.join(a.data, 'meta.json')))
    print(f'pulled {len(want)} parsed reports (last run {meta.get("last_run_at")}, {meta.get("last_mode")}; '
          f'last full run {meta.get("full_run_at")}; parser {meta.get("parser_version")})')


def push(a, b):
    idx = list(csv.DictReader(open(os.path.join(a.data, 'parsed', 'index.csv'), newline='')))
    status = {r['urn']: r['status'] for r in idx}
    old_meta = {}
    if a.mode == 'incremental':
        urns = [l.strip() for l in open(a.urn_file) if l.strip()]
        old_meta = json.load(open(os.path.join(a.data, 'meta.json')))
    else:
        urns = [r['urn'] for r in idx]
    up = dele = 0
    for u in urns:
        rel = f'parsed/{u}.json'
        p = os.path.join(a.data, rel)
        if status.get(u) == 'parsed' and os.path.exists(p):
            b.put(p, rel)
            up += 1
        elif a.mode == 'incremental':   # re-read and no longer a report card: the bucket's old parse goes
            b.delete(rel)
            dele += 1
    if a.mode == 'full':
        keep = {f'parsed/{u}.json' for u in urns if status.get(u) == 'parsed'}
        for rel in b.list('parsed/'):
            if re.match(r'^parsed/\d+\.json$', rel) and rel not in keep:
                b.delete(rel)
                dele += 1
    for rel in ['parsed/index.csv', 'manifest.jsonl', 'state/context.json.gz']:
        p = os.path.join(a.data, rel)
        if os.path.exists(p):
            b.put(p, rel)
            up += 1
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    meta = dict(old_meta)
    meta.update({'parser_version': current_version(), 'last_run_at': now, 'last_mode': a.mode,
                 'reports': sum(1 for r in idx if r['status'] == 'parsed'), 'documents': len(idx),
                 'last_run_reports': len(urns), 'commit': os.environ.get('GITHUB_SHA') or git_head()})
    if a.mode == 'full':
        meta['full_run_at'] = now
        meta['check_baseline'] = json.load(open(a.baseline))
    meta_path = os.path.join(a.data, 'meta.json')
    json.dump(meta, open(meta_path, 'w'), indent=1)
    b.put(meta_path, 'meta.json')
    print(f'{a.mode}: uploaded {up + 1} files, deleted {dele} stale parsed reports, to {a.prefix}')


def git_head():
    try:
        return subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=HERE, text=True).strip()
    except Exception:  # noqa: BLE001
        return ''


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] not in ('pull', 'push', 'pull-corpus'):   # the old form: upload_r2.py --data DIR
        argv = ['push'] + argv
    ap = argparse.ArgumentParser()
    ap.add_argument('command', choices=['pull', 'push', 'pull-corpus'])
    ap.add_argument('--data', required=True)
    ap.add_argument('--prefix', default='v1/')
    ap.add_argument('--local-bucket', help='use this folder as the bucket (dry run)')
    ap.add_argument('--mode', choices=['full', 'incremental'], default='full')
    ap.add_argument('--urn-file', help='incremental: the URNs read in this run')
    ap.add_argument('--baseline', help="full: check_new.py's baseline, stored in meta.json")
    a = ap.parse_args(argv)
    if a.command == 'push' and a.mode == 'full' and not a.baseline:
        sys.exit('a full push needs --baseline (check_new.py --all --write-baseline)')
    if a.command == 'push' and a.mode == 'incremental' and not a.urn_file:
        sys.exit('an incremental push needs --urn-file')
    b = LocalBucket(a.local_bucket, a.prefix) if a.local_bucket else S3Bucket(a.prefix)
    {'pull': pull, 'push': push, 'pull-corpus': pull_corpus}[a.command](a, b)


if __name__ == '__main__':
    main()
