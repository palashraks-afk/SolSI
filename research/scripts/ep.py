import urllib.request,urllib.parse,json,re,html
q='("prescribing cascade" OR "prescribing cascades") AND ("language model" OR "language models" OR chatbot OR ChatGPT OR "generative AI")'
r=json.loads(urllib.request.urlopen('https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=50&query='+urllib.parse.quote(q),timeout=90).read())
print('hits',r['hitCount'])
both=[]
for i,x in enumerate(r['resultList']['result'],1):
    t=(x.get('title') or ''); a=re.sub(r'<[^>]+>','',x.get('abstractText') or '')
    pc=bool(re.search(r'prescri\w+ cascade',t+a,re.I)); ai=bool(re.search(r'language model|chatbot|ChatGPT|generative A',t+a,re.I))
    flag=('PC ' if pc else '-- ')+('AI' if ai else '--')
    print(i,flag,x.get('pubYear'),t[:120])
    if pc and ai: both.append((t,a,x.get('doi')))
print('\nBOTH IN TITLE/ABSTRACT:',len(both))
for t,a,d in both: print('\n*',t,d,'\n ',a[:1500])
