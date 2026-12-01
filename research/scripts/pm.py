import json,urllib.request,urllib.parse,time
B='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
def j(u): return json.loads(urllib.request.urlopen(u,timeout=40).read())
for q in ['"predicate creep"','510(k) AND "indications for use" AND (predicate)','510(k) predicate AND ("natural language processing" OR "large language model")','pulse oximeter AND 510(k) AND predicate','"indications for use" AND (expansion OR broadening) AND 510(k)']:
    r=j(B+'esearch.fcgi?db=pubmed&retmode=json&retmax=25&sort=date&term='+urllib.parse.quote(q))['esearchresult']; time.sleep(0.5)
    print('\n##',q,r['count'])
    if r['idlist']:
        s=j(B+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist']))['result']; time.sleep(0.5)
        for i in r['idlist']: print(i,s[i]['pubdate'][:4],s[i]['title'][:170])
