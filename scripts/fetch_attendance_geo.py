#!/usr/bin/env python3
"""Fetch each school's location for the Attendance Explorer's maps.

Source: Department for Education, Get Information about Schools (GIAS), the public "all establishment data" extract:
the Easting and Northing of each establishment (British National Grid). Open Government Licence v3.0.

  python3 scripts/fetch_attendance_geo.py

Writes data/raw/attendance/school_geo.csv: urn, e, n in whole units of 100 m, for the schools in schools.csv.
A school's location is a published fact about the school; nothing here is about pupils. Run again after
fetch_attendance_schools.py, so new schools have a location.
"""
import csv, os
from fetch_attendance_schools import gias

RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'attendance')


def main():
    want = {r['urn'] for r in csv.DictReader(open(os.path.join(RAW, 'schools.csv'), encoding='utf-8'))}
    d, rows = gias('edubasealldata')
    out = []
    for r in rows:
        u, e, n = r.get('URN'), r.get('Easting'), r.get('Northing')
        if u in want and e and n and int(e) > 0 and int(n) > 0:
            out.append([int(u), round(int(e) / 100), round(int(n) / 100)])
    out.sort()
    with open(os.path.join(RAW, 'school_geo.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['urn', 'e', 'n'])
        w.writerows(out)
    print(f'school locations: {len(out)} of {len(want)} schools, from the GIAS extract of {d}')


if __name__ == '__main__':
    main()
