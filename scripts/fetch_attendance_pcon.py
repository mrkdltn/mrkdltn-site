#!/usr/bin/env python3
"""Fetch constituency boundaries for the Attendance Explorer's constituency map.

Source: Office for National Statistics, Open Geography Portal, "Westminster Parliamentary Constituencies (July 2024)
Boundaries UK BUC" (ultra generalised, 500 m), England only. Open Government Licence v3.0. Attribution on any map:
"Source: Office for National Statistics licensed under the Open Government Licence v.3.0. Contains OS data (c) Crown
copyright and database right 2024".

  python3 scripts/fetch_attendance_pcon.py

Writes data/raw/attendance/pcon_geo.json: each constituency's outline as rings of whole-number coordinates (British
National Grid, in units of 200 m from the south-west corner of England's constituencies). Run again when the
constituencies change.
"""
import json, os, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'raw', 'attendance', 'pcon_geo.json')
SVC = ('https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/'
       'Westminster_Parliamentary_Constituencies_July_2024_Boundaries_UK_BUC/FeatureServer/0/query')
UA = 'mrkdltn.com Attendance Explorer (open data; https://mrkdltn.com/)'
UNIT = 200


def page(offset):
    p = {'where': "PCON24CD LIKE 'E14%'", 'outFields': 'PCON24CD,PCON24NM', 'outSR': 27700, 'f': 'geojson',
         'resultOffset': offset, 'resultRecordCount': 200, 'orderByFields': 'PCON24CD'}
    req = urllib.request.Request(SVC + '?' + urllib.parse.urlencode(p), headers={'User-Agent': UA})
    return json.load(urllib.request.urlopen(req, timeout=180))


def main():
    feats, off = [], 0
    while True:
        fs = page(off).get('features', [])
        if not fs:
            break
        feats += fs; off += len(fs)
    rings = {}
    for f in feats:
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        rings[f['properties']['PCON24CD']] = (f['properties']['PCON24NM'], [r for p in polys for r in p])
    xs = [x for _, rr in rings.values() for r in rr for x, _ in r]
    ys = [y for _, rr in rings.values() for r in rr for _, y in r]
    x0, y0 = min(xs), min(ys)
    out = {'source': 'ONS Westminster Parliamentary Constituencies (July 2024) Boundaries UK BUC', 'unit': UNIT, 'x0': round(x0), 'y0': round(y0),
           'w': round((max(xs) - x0) / UNIT), 'h': round((max(ys) - y0) / UNIT), 'pcons': {}}
    for code, (name, rr) in sorted(rings.items()):
        keep = []
        for r in rr:
            q, last = [], None
            for x, y in r:
                pt = (round((x - x0) / UNIT), round((y - y0) / UNIT))
                if pt != last:
                    q += pt; last = pt
            if len(q) >= 8:
                keep.append(q)
        out['pcons'][code] = {'n': name, 'p': keep}
    json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f"{len(rings)} constituencies; {os.path.getsize(OUT) // 1024} KB")


if __name__ == '__main__':
    main()
