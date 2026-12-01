import urllib.request,urllib.parse,json,time
E_='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
def j(u): return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=60).read())
for q in ['nursing home AND (inspection OR deficiency OR "2567") AND ("natural language processing" OR "large language model" OR "text mining")','"immediate jeopardy" AND (nursing home OR hospital)','"prevention of future deaths" AND ("large language model" OR "natural language processing")']:
    r=j(E_+'esearch.fcgi?db=pubmed&retmode=json&retmax=15&sort=date&term='+urllib.parse.quote(q))['esearchresult']; time.sleep(0.6)
    print('\n##',q,r['count'])
    if r['idlist']:
        s=j(E_+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist']))['result']; time.sleep(0.6)
        for i in r['idlist']: print(i,s[i]['pubdate'][:4],s[i]['title'][:170])
try:
    c=j('https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/r5ix-sfxw')
    print('\nCMS dataset:',c.get('title'),c.get('modified'))
    q=j('https://data.cms.gov/provider-data/api/1/datastore/query/r5ix-sfxw/0?limit=3')
    print('rows',q['count'],'columns',list(q['results'][0].keys()))
    for code in ['J','K','L']:
        u='https://data.cms.gov/provider-data/api/1/datastore/query/r5ix-sfxw/0?limit=1&conditions[0][property]=scope_severity_code&conditions[0][value]='+code
        print('immediate-jeopardy level',code,j(u)['count']); time.sleep(0.6)
except Exception as e: print('CMS',e)
