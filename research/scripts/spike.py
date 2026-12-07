import json,urllib.request,subprocess,re,os,time,collections
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=40).read()
# families: pulse oximeter product code DQA
d=json.loads(get('https://api.fda.gov/device/510k.json?search=product_code:DQA&sort=decision_date:desc&limit=40'))
print('DQA total',d['meta']['results']['total'])
n=pdf=ifu=pred=text=0; edges=collections.Counter()
for r in d['results']:
    k=r['k_number']; n+=1
    try: b=get(f'https://www.accessdata.fda.gov/cdrh_docs/pdf{int(k[1:3])}/{k}.pdf')
    except Exception as e: continue
    if b[:4]!=b'%PDF': continue
    pdf+=1; open(k+'.pdf','wb').write(b)
    t=subprocess.run(['pdftotext','-layout',k+'.pdf','-'],capture_output=True).stdout.decode('utf-8','ignore')
    if len(t)>1500: text+=1
    if re.search(r'indications? for use',t,re.I): ifu+=1
    p={x for x in re.findall(r'\bK\d{6}\b',t) if x!=k}
    if p: pred+=1; edges[k]=len(p)
    time.sleep(0.3)
print(f'checked {n} pdf {pdf} with_text {text} ifu {ifu} cites_other_K {pred}')
print(dict(edges))
