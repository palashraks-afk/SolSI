import urllib.request,re,json,time,subprocess,collections
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
res=[];
while True:
    r=json.loads(get(f'https://api.fda.gov/drug/shortages.json?limit=1000&skip={len(res)}')); res+=r['results']
    if len(res)>=r['meta']['results']['total']: break
blob=json.dumps(res)
keys=collections.Counter(k for x in res for k in x)
print('fields',sorted(keys))
ids=set(re.findall(r'fda\.gov/media/(\d+)',blob)); print('media links in shortage data',len(ids))
print('records mentioning import',sum(1 for x in res if re.search('import',json.dumps(x),re.I)))
ids|={'182883','183625','184127','185355','183532','184040','184041','169001','175156','194429','170232','175323','119423','108110','182882','184609'}
c=collections.Counter(); ok=0
for n in sorted(ids)[:150]:
    try: b=get(f'https://www.fda.gov/media/{n}/download')
    except Exception: c['download_fail']+=1; time.sleep(0.8); continue
    time.sleep(0.8)
    if b[:4]!=b'%PDF': c['not_pdf']+=1; continue
    open(f'dhcp/{n}.pdf','wb').write(b)
    x=subprocess.run(['pdftotext','-layout',f'dhcp/{n}.pdf','-'],capture_output=True).stdout.decode('utf-8','ignore')
    if len(x)<800: c['no_text']+=1; continue
    if not re.search(r'temporar\w+ import',re.sub(r'\s+',' ',x),re.I): c['other_doc']+=1; continue
    ok+=1
    for k,p in {'differences_section':r'differences?\s+between','barcode':r'bar\s?-?code','scan_problem':r'(may not|will not|not)\s+(be\s+)?(scan|register|recogni|read)','non_English_label':r'(Chinese|Mandarin|German|French|Spanish|Italian|Norwegian|Japanese|Korean|Portuguese|Greek|Dutch|Swedish)','concentration_or_strength':r'concentration|strength','excipient':r'excipient|inactive ingredient|preservative'}.items():
        if re.search(p,x,re.I): c[k]+=1
print('temporary-import letters readable',ok,dict(c))
