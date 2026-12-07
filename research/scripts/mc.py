import urllib.request,urllib.parse,json,time,re
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=60).read().decode('utf-8','ignore')
E_='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
for q in ['"medically frail" AND Medicaid','Medicaid AND "work requirements" AND (exemption OR frail) AND (state OR states) AND (variation OR diagnosis OR algorithm)']:
    r=json.loads(get(E_+'esearch.fcgi?db=pubmed&retmode=json&retmax=20&sort=date&term='+urllib.parse.quote(q)))['esearchresult']; time.sleep(0.6)
    print('\n## PubMed',q,r['count'])
    if r['idlist']:
        s=json.loads(get(E_+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist'])))['result']; time.sleep(0.6)
        for i in r['idlist']: print(i,s[i]['pubdate'],s[i]['title'][:170])
for q in ['medically frail medicaid','medicaid work requirement exemption codes','medicaid frailty ICD']:
    try:
        r=json.loads(get('https://api.github.com/search/repositories?per_page=10&q='+urllib.parse.quote(q)))
        print('\n## GitHub',q,r['total_count'],[(i['full_name'],(i['description'] or '')[:110]) for i in r['items']])
    except Exception as e: print(e)
    time.sleep(3)
print('\n## Waymark toolkit README')
try: print(get('https://raw.githubusercontent.com/sanjaybasu/medicaid-frailty-toolkit/HEAD/README.md')[:3500])
except Exception as e: print(e)
for u in ['https://www.in.gov/fssa/hip/hip-work-requirements/medical-frailty']:
    try:
        s=get(u); print('\nIndiana page ok',len(s), [l for l in re.findall(r'href="([^"]+\.(?:pdf|xlsx|csv))"',s,re.I)][:8])
    except Exception as e: print('Indiana',e)
