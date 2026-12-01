import urllib.request,urllib.parse,json,time,re
exec(open('abs.py').read().split('want=')[0])
Q={'LLM + drug-induced symptom':'("large language model*" OR chatbot* OR ChatGPT) AND ("drug-induced" OR "medication-induced") AND (symptom* OR "side effect*") AND (recogni* OR attribut* OR diagnos*)',
'LLM + adverse reaction vignettes':'("large language model*" OR ChatGPT) AND "adverse drug reaction*" AND (vignette* OR "case scenario*" OR "clinical cases")',
'LLM + deprescribing':'("large language model*" OR ChatGPT) AND (deprescribing OR polypharmacy)',
'LLM + iatrogenic':'("large language model*" OR ChatGPT) AND iatrogenic AND (symptom* OR medication)'}
for n,q in Q.items():
    r=json.loads(get(E_+'esearch.fcgi?db=pubmed&retmode=json&retmax=14&sort=date&term='+urllib.parse.quote(q)))['esearchresult']; time.sleep(0.6)
    print('\n## PubMed',n,r['count'])
    if r['idlist']:
        s=json.loads(get(E_+'esummary.fcgi?db=pubmed&retmode=json&id='+','.join(r['idlist'])))['result']; time.sleep(0.6)
        for i in r['idlist']: print(i,s[i]['pubdate'][:4],s[i]['title'][:165])
for q in ['("prescribing cascade" OR "prescribing cascades") AND ("language model" OR "language models" OR chatbot OR ChatGPT OR "generative AI")','TITLE_ABS:("side effect" AND "large language model" AND vignettes AND medication) AND SRC:PPR']:
    try:
        r=json.loads(get('https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=25&query='+urllib.parse.quote(q)))
        print('\n## EuropePMC',q[:80],r['hitCount'])
        for x in r['resultList']['result'][:12]: print('  ',x.get('source'),x.get('pubYear'),(x.get('title') or '')[:150])
    except Exception as e: print(e)
    time.sleep(1)
