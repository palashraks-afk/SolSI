import json,urllib.request,urllib.parse,re,time
B='https://api.fda.gov/drug/label.json?'
def j(**p): return json.loads(urllib.request.urlopen(B+urllib.parse.urlencode(p),timeout=60).read())
for q in []:
    try:
        r=j(search=q.replace('+AND+',' AND '),limit=1); print(q,r['meta']['results']['total'])
    except Exception as e: print(q,e)
    time.sleep(0.5)
# sample: do refrigerated prescription labels say how long they can stay out?
seen={}; 
for skip in range(0,1000,100):
    r=j(search='how_supplied:refrigerate',limit=100,skip=skip)
    for x in r['results']:
        name=(x.get('openfda',{}).get('generic_name') or ['?'])[0].lower()
        if name!='?': seen.setdefault(name,' '.join(x.get('how_supplied',[])+x.get('storage_and_handling',[])))
    time.sleep(0.4)
pat=re.compile(r'(room temperature|unrefrigerated|up to \d+\s*(°|º|degrees)|excursion)[^.]{0,160}?\b\d+\s*(hours?|days?|weeks?|months?)|\b\d+\s*(hours?|days?|weeks?|months?)[^.]{0,120}?(room temperature|unrefrigerated|excursion)',re.I)
hit=sum(1 for t in seen.values() if pat.search(t))
print('unique generic names sampled',len(seen),'with a time limit near room-temp wording',hit)
