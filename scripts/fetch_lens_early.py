"""Early years, phonics and times tables for local authorities, regions and England (the DfE publishes none of them for a school).
Run by hand: python scripts/fetch_lens_early.py. Writes data/raw/lens/early.json."""
import json,urllib.request,csv,io,concurrent.futures as c
EES='https://content.explore-education-statistics.service.gov.uk/api/data-set-files?publicationId=%s&latestOnly=true&pageSize=40&page=%d';SET='https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/%s/csv'
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
J={'gld':('fcda2962-82a6-4052-afa2-ea398c53c85f','1 Headline measures by child characteristics',{'sex':'Total','breakdown_topic':'Total'},'gld_children_count','children_count'),
'ph':('5becb18e-852b-4cdf-e2e8-08dcc3489646','Phonics screening check attainment by region and local authority',{'year_group':'Year 1'},'expected_standard_pupil_count','eligible_pupil_count'),
'mtc':('13484f09-40e7-4b8b-7558-08da5f64dcf1','Regional and LA by pupil characteristics',{},'mtc_score_average',None)}
SP=('sex','fsm_status','disadvantage_status','ethnicity_major','ethnicity_minor','first_language','sen_provision')
def one(k):
    pub,t,w,a,b=J[k]
    d=[x for i in (1,2) for x in json.loads(g(EES%(pub,i)))['results'] if x['title'].strip()==t][0]
    R=list(csv.DictReader(io.StringIO(g(SET%d['id']).decode('utf-8-sig'))));o={}
    for r in R:
        if any(r.get(q)!=v for q,v in w.items()): continue
        if any(r.get(q) not in (None,'','Total','All pupils') for q in SP): continue
        c0=(r.get('new_la_code') or '') if r['geographic_level']=='Local authority' else r.get('region_code') if r['geographic_level']=='Regional' else 'E92000001' if r['geographic_level']=='National' else ''
        try:v=float(r[a])/float(r[b])*100 if b else float(r[a])
        except Exception:continue
        if c0: o.setdefault(c0,{}).setdefault(r['time_period'][:4],[]).append(round(v,5))
    return k,d.get('release',{}).get('title'),str(d.get('published'))[:10],o
with c.ThreadPoolExecutor(3) as x: R=list(x.map(one,J))
for k,a,b,o in R: print(k,a,b,len(o),{z:o.get(z) for z in ('E92000001','E12000005','E08000026')})
json.dump({k:{'rel':a,'pub':b,'v':{z:{y:v[0] for y,v in d.items()} for z,d in o.items()}} for k,a,b,o in R},open('data/raw/lens/early.json','w'),separators=(',',':'))
