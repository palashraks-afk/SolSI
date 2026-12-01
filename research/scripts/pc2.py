import urllib.request,urllib.parse,json,time,re
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=90).read().decode('utf-8','ignore')
for q in ['prescribing cascade','prescribing cascade LLM','prescribing cascade checker']:
    try:
        r=json.loads(get('https://api.github.com/search/repositories?per_page=15&q='+urllib.parse.quote(q))); print('\n## GitHub',q,r['total_count'])
        for i in r['items']: print('  ',i['full_name'],'|',(i['description'] or '')[:110],'| stars',i['stargazers_count'])
    except Exception as e: print(e)
    time.sleep(4)
for q in ['all:"prescribing cascade"','all:"prescribing cascades"']:
    try:
        s=get('http://export.arxiv.org/api/query?max_results=15&search_query='+urllib.parse.quote(q))
        print('\n## arXiv',q,[re.sub(r'\s+',' ',t) for t in re.findall(r'<title>(.*?)</title>',s,re.S)[1:]])
    except Exception as e: print('arXiv',e)
    time.sleep(4)
try:
    r=json.loads(get('https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=25&query='+urllib.parse.quote('"prescribing cascade" AND ("large language model" OR ChatGPT OR chatbot)')+'&sort=P_PDATE_D%20desc'))
    print('\n## Europe PMC full text + preprints, hits',r['hitCount'])
    for x in r['resultList']['result']: print('  ',x.get('source'),x.get('pubYear'),x.get('title','')[:150],x.get('doi',''))
except Exception as e: print(e)
