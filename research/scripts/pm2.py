import json,urllib.request,urllib.parse,time
B='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
def j(u): return json.loads(urllib.request.urlopen(u,timeout=40).read())
for q in ['510(k) AND predicate AND "clinical evidence"','510(k) AND predicate AND (ancestry OR lineage OR network)','510(k) AND "clinical testing" AND predicate','pulse oximeter AND 510(k) AND (pigmentation OR demographic OR children)']:
    r=j(B+'esearch.fcgi?db=pubmed&retmode=json&retmax=20&sort=date&term='+urllib.parse.quote(q))['esearchresult']; time.sleep(0.5)
    print('\n##',q,r['count'])
    if r['idlist']:
        s=j(B+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist']))['result']; time.sleep(0.5)
        for i in r['idlist']: print(i,s[i]['pubdate'][:4],s[i]['title'][:160])
