"""Raw data for some of the pages that are listed nowhere (site/assets/trail.js), written to data/raw/trail/. By hand, each June.

python scripts/fetch_trail.py [years|shapes|stations|spelling]      (all four with no argument; spelling needs pypdf)

years      DfE, Schools, pupils and their characteristics: pupils in state-funded schools in England by year group, each January.
shapes     ONS, Counties and Unitary Authorities (December 2025) Boundaries UK BUC: the 153 authorities, on the National Grid in units of 200 m.
stations   DfT, National Public Transport Access Nodes (NaPTAN): the stations on the eight lines of LINES, in order.
spelling   DfE, National curriculum in England, English Appendix 1 (Spelling): the statutory word lists for years 3 and 4, and 5 and 6.
first_day.json is not fetched: it is what the site itself said on 16 November 2026, copied from its first commit (2aad231).
"""
import collections, csv, gzip, io, json, os, re, sys, urllib.request

OUT = os.path.join('data', 'raw', 'trail')
API = 'https://api.education.gov.uk/statistics/v1/data-sets/019e7403-0e46-7122-9bc2-3252d775517c'
ONS = 'https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/Counties_and_Unitary_Authorities_December_2025_Boundaries_UK_BUC/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=27700&geometryPrecision=0&f=geojson'
NAPTAN = 'https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=csv&atcoAreaCodes=910'
SPELL = 'https://assets.publishing.service.gov.uk/media/5a7ccc06ed915d63cc65ce61/English_Appendix_1_-_Spelling.pdf'
CODES = {'E08000038': 'E08000016', 'E08000039': 'E08000019'}          # Barnsley and Sheffield: ONS's new codes, and the ones the DfE still uses
GROUPS = ['reception'] + [str(i) for i in range(1, 12)]
LINES = [
    ['London to Brighton', 'London Victoria, Clapham Junction, East Croydon, Purley, Merstham, Redhill, Salfords (Surrey), Horley, Gatwick Airport, Three Bridges, Balcombe, Haywards Heath, Wivelsfield, Burgess Hill, Hassocks, Preston Park, Brighton'],
    ['Liverpool to Manchester', 'Liverpool Lime Street, Edge Hill, Wavertree Technology Park, Broad Green, Roby, Huyton, Whiston, Rainhill, Lea Green, St Helens Junction, Earlestown, Newton-le-Willows, Patricroft, Eccles, Manchester Victoria'],
    ['Leeds to Newcastle', 'Leeds, Cross Gates, Garforth, East Garforth, Micklefield, Church Fenton, Ulleskelf, York, Thirsk, Northallerton, Darlington, Durham, Chester-le-Street, Newcastle'],
    ['Exeter to Penzance', 'Exeter St Davids, Exeter St Thomas, Starcross, Dawlish Warren, Dawlish, Teignmouth, Newton Abbot, Totnes, Ivybridge, Plymouth, Saltash, St Germans, Menheniot, Liskeard, Bodmin Parkway, Lostwithiel, Par, St Austell, Truro, Redruth, Camborne, Hayle, St Erth, Penzance'],
    ['London to Norwich', 'London Liverpool Street, Stratford (London), Ilford, Romford, Harold Wood, Brentwood, Shenfield, Ingatestone, Chelmsford, Hatfield Peverel, Witham (Essex), Kelvedon, Marks Tey, Colchester, Manningtree, Ipswich, Needham Market, Stowmarket, Diss, Norwich'],
    ['Settle to Carlisle', 'Settle, Horton-in-Ribblesdale, Ribblehead, Dent, Garsdale, Kirkby Stephen, Appleby, Langwathby, Lazonby & Kirkoswald, Armathwaite, Carlisle'],
    ['Sheffield to Manchester', 'Sheffield, Dore & Totley, Grindleford, Hathersage, Bamford, Hope (Derbyshire), Edale, Chinley, New Mills Central, Marple, Romiley, Brinnington, Reddish North, Manchester Piccadilly'],
    ['Bristol to London', 'Bristol Temple Meads, Keynsham, Bath Spa, Chippenham, Swindon, Didcot Parkway, Reading, Twyford, Maidenhead, Taplow, Burnham (Berks), Slough, Langley (Berks), Iver, West Drayton, Hayes & Harlington, Southall, Ealing Broadway, London Paddington']]


def get(url):
    r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'open-data-reader/1.0', 'Accept-Encoding': 'gzip'}), timeout=600)
    return gzip.GzipFile(fileobj=r) if r.headers.get('Content-Encoding') == 'gzip' else r


def dump(f, o):
    with open(os.path.join(OUT, f), 'w', encoding='utf-8', newline='\n') as h:
        json.dump(o, h, ensure_ascii=False, separators=(',', ':'))
        h.write('\n')


def years():
    T = collections.defaultdict(lambda: collections.Counter())
    with io.TextIOWrapper(get(API + '/csv'), encoding='utf-8-sig', newline='') as f:          # about 900 MB unpacked, so read a line at a time
        rows = csv.reader(f)
        at = {k: i for i, k in enumerate(next(rows))}
        same = [at[k] for k in ('sex_of_school_description', 'type_of_establishment', 'denomination', 'admissions_policy', 'urban_rural', 'academy_flag', 'attendance_pattern', 'sex')]
        for r in rows:
            if r[at['geographic_level']] == 'National' and all(r[i] == 'Total' for i in same) and r[at['phase_type_grouping']].startswith('State-funded'):
                for g in GROUPS:
                    k = 'year_group_%s_pupil_count' % g
                    T[r[at['time_period']]][g] += int(r[at[k]])
                T[r[at['time_period']]]['phases'] += 1
    assert len({t['phases'] for t in T.values()}) == 1, 'a kind of school is missing in some years'
    with open(os.path.join(OUT, 'year_groups.csv'), 'w', encoding='utf-8', newline='\n') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['year'] + GROUPS)
        for y in sorted(T):
            w.writerow([y] + [T[y][g] for g in GROUPS])
    print('years', len(T))


def shapes():
    out = {}
    for f in json.load(get(ONS))['features']:
        c = f['properties']['CTYUA25CD']
        if c[0] != 'E':
            continue
        g = f['geometry']
        rings = []
        for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
            p = [poly[0][0]]
            for q in poly[0][1:]:
                p.append(q)
            r = []
            for x, y in p:
                v = [round(x / 200), round(y / 200)]
                if not r or r[-1] != v:
                    r.append(v)
            a = abs(sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))) / 2 * .04
            rings.append((a, r))
        rings.sort(key=lambda z: -z[0])
        keep = [r for i, (a, r) in enumerate(rings) if i == 0 or a > 4]
        out[CODES.get(c, c)] = [[k for q in r for k in q] for r in keep]
    assert len(out) == 153
    dump('la_shapes.json', {'source': 'ONS Counties and Unitary Authorities (December 2025) Boundaries UK BUC', 'unit': 200, 'la': out})
    print('shapes', len(out))


def stations():
    at = {}
    for r in csv.DictReader(io.TextIOWrapper(get(NAPTAN), encoding='utf-8-sig', newline='')):
        if r['StopType'] == 'RLY' and r['Status'] == 'active':
            at.setdefault(re.sub(r' Rail(way)? Station$', '', r['CommonName']), [int(r['Easting']) // 100, int(r['Northing']) // 100])
    out, lost = [], []
    for n, l in LINES:
        s = l.split(', ')
        lost += [x for x in s if x not in at]
        out.append({'n': n, 's': [[re.sub(r' \(.*', '', x)] + at[x] for x in s if x in at]})
    if lost:
        print('not found:', lost, [k for k in at if any(x.split()[0] == k.split()[0] for x in lost)][:40])
    dump('stations.json', {'source': 'DfT, National Public Transport Access Nodes (NaPTAN)', 'lines': out})
    print('stations', [len(x['s']) for x in out])


def spelling():
    import pypdf
    t = '\n'.join(p.extract_text() for p in pypdf.PdfReader(io.BytesIO(get(SPELL).read())).pages)
    out = {}
    for k, a in (('34', 'years 3 and 4'), ('56', 'years 5 and 6')):
        i = t.rindex('Word list – ' + a)
        block = re.split(r'\n\s*\n\s*\n', t[i:].split('\n', 1)[1].strip())[0].replace('yac\nht', 'yacht')
        words = []
        for l in block.split('\n'):
            l = re.sub(r'\(.*?\)|\*', '', l).strip()
            words += [w.strip() for w in l.split('/') if w.strip()]
        out[k] = words
    print('spelling', {k: len(v) for k, v in out.items()})
    dump('spelling.json', {'source': SPELL, 'words': out})


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in sys.argv[1:] or ['years', 'shapes', 'stations', 'spelling']:
        {'years': years, 'shapes': shapes, 'stations': stations, 'spelling': spelling}[f]()
