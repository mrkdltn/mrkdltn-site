"""The age range of every school with absence figures, from the DfE's public register (GIAS), for the parents' page:
which year groups a school teaches.

  python scripts/fetch_school_ages.py      writes data/raw/attendance/school_ages.csv (urn, low, high)

Run by hand with fetch_attendance_schools.py, each term.
"""
import csv
import io
import os

import fetch_gias

RAW = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'attendance'))


def main():
    raw = fetch_gias.download()
    raw = raw[0] if isinstance(raw, tuple) else raw
    text = raw.decode('cp1252') if isinstance(raw, bytes) else raw
    want = {r['urn'] for r in csv.DictReader(open(os.path.join(RAW, 'schools.csv'), encoding='utf-8-sig'))}
    rows = sorted((int(r['URN']), int(r['StatutoryLowAge']), int(r['StatutoryHighAge'])) for r in csv.DictReader(io.StringIO(text))
                  if r['URN'] in want and r['StatutoryLowAge'].isdigit() and r['StatutoryHighAge'].isdigit())
    with open(os.path.join(RAW, 'school_ages.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['urn', 'low', 'high'])
        w.writerows(rows)
    print(f'ages: {len(rows):,} of {len(want):,} schools')


if __name__ == '__main__':
    main()
