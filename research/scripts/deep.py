import urllib.request,urllib.parse,json,time,re
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=60).read()
E_='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
for q in ['drug shortage AND (imported OR importation) AND (safety OR error) AND ("United States" OR FDA)','"temporary importation" AND drug AND shortage','"imported drug" AND shortage AND labeling AND error','"Dear Health Care Provider" AND (letter OR letters) AND (shortage OR import)','drug shortage AND substitute AND label AND ("large language model" OR "natural language processing")']:
    r=json.loads(get(E_+'esearch.fcgi?db=pubmed&retmode=json&retmax=15&sort=date&term='+urllib.parse.quote(q)))['esearchresult']; time.sleep(0.6)
    print('\n## PubMed',q,r['count'])
    if r['idlist']:
        s=json.loads(get(E_+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist'])))['result']; time.sleep(0.6)
        for i in r['idlist']: print(i,s[i]['pubdate'][:4],s[i]['title'][:170])
for q in ['all:"drug shortage" AND all:"language model"','all:"drug shortage" AND all:label']:
    try:
        s=get('http://export.arxiv.org/api/query?max_results=10&search_query='+urllib.parse.quote(q)).decode()
        print('\n## arXiv',q,[re.sub(r'\s+',' ',t) for t in re.findall(r'<title>(.*?)</title>',s,re.S)[1:]])
    except Exception as e: print('arXiv',e)
    time.sleep(3)
for q in ['drug shortage import label differences','shortage imported drug pharmacist safety','Dear Healthcare Provider letter drug shortage parser']:
    try:
        r=json.loads(get('https://api.github.com/search/repositories?per_page=8&q='+urllib.parse.quote(q)))
        print('\n## GitHub',q,r['total_count'],[(i['full_name'],(i['description'] or '')[:90]) for i in r['items']])
    except Exception as e: print('GitHub',e)
    time.sleep(3)
