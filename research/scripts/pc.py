import urllib.request,urllib.parse,json,time,re
E_='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
def j(u): return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=90).read())
for q in ['"prescribing cascade*"[tiab]','"prescribing cascade*"[tiab] AND ("large language model*" OR chatgpt OR "machine learning" OR "artificial intelligence" OR "natural language processing" OR "knowledge graph")','"prescribing cascade*"[tiab] AND (app OR software OR "decision support" OR tool) AND 2023:2026[dp]','"prescribing cascade*"[tiab] AND (patient OR caregiver) AND (awareness OR self-check OR education) AND 2024:2026[dp]']:
    r=j(E_+'esearch.fcgi?db=pubmed&retmode=json&retmax=30&sort=date&term='+urllib.parse.quote(q))['esearchresult']; time.sleep(0.6)
    print('\n##',q,r['count'])
    if r['idlist'] and int(r['count'])<400:
        s=j(E_+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist']))['result']; time.sleep(0.6)
        for i in r['idlist']: print(i,s[i]['pubdate'][:8],s[i]['title'][:175])
for q in ['prescribing cascade','prescribing cascade detection']:
    r=j('https://api.github.com/search/repositories?per_page=15&q='+urllib.parse.quote(q)); print('\n## GitHub',q,r['total_count'],[(i['full_name'],(i['description'] or '')[:90]) for i in r['items']]); time.sleep(3)
