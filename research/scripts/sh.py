import urllib.request,urllib.parse,json,time,re,collections
def j(u): return json.loads(urllib.request.urlopen(u,timeout=60).read())
B='https://api.fda.gov/drug/'
r=j(B+'shortages.json?limit=1000'); print('shortage records',r['meta']['results']['total'],'updated',r['meta']['last_updated'])
res=r['results']
while len(res)<r['meta']['results']['total']:
    res+=j(B+f'shortages.json?limit=1000&skip={len(res)}')['results']
cur=[x for x in res if x.get('status')=='Current']
inj=[x for x in cur if re.search('inject',(x.get('dosage_form','')+x.get('presentation','')),re.I)]
names=sorted({x.get('generic_name','') for x in cur}); innames=sorted({x.get('generic_name','') for x in inj})
print('current records',len(cur),'unique names',len(names),'injectable records',len(inj),'unique injectable names',len(innames))
print(innames[:12])
# for a sample of injectable shortages: how many label versions exist, and do they differ on benzyl alcohol
n=multi=differ=0
for g in innames[:40]:
    base=g.replace(' Injection','').strip()
    q=urllib.parse.urlencode({'search':f'openfda.generic_name:"{base}" AND openfda.route:("INTRAVENOUS" "INTRAMUSCULAR" "SUBCUTANEOUS")','limit':50})
    try: d=j(B+'label.json?'+q)['results']
    except Exception: time.sleep(0.5); continue
    time.sleep(0.5); n+=1
    if len(d)>1:
        multi+=1
        flags={bool(re.search('benzyl alcohol',json.dumps([x.get('description'),x.get('inactive_ingredient'),x.get('spl_product_data_elements')]),re.I)) for x in d}
        if len(flags)>1: differ+=1; print('  differs on benzyl alcohol mention:',base,len(d))
print('names with labels found',n,'with 2+ labels',multi,'benzyl alcohol mention differs',differ)
