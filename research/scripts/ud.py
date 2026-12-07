import urllib.request,urllib.parse,json,time,re
def get(u): return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=90).read())
B='https://api.fda.gov/device/event.json?'
base='device.device_report_product_code:("QBJ" "QLG" "QFG" "OZP")'
qs={'all CGM / automated insulin reports':base,
'since 2025':base+' AND date_received:[20250101 TO 20261201]',
'mention "software update" or "operating system"':base+' AND date_received:[20250101 TO 20261201] AND mdr_text.text:("software update" "operating system" "ios update" "android update" "phone update")'}
for n,s in qs.items():
    try: print(n, get(B+urllib.parse.urlencode({'search':s,'limit':1}))['meta']['results']['total'])
    except Exception as e: print(n,e)
    time.sleep(1)
try:
    r=get(B+urllib.parse.urlencode({'search':qs['mention "software update" or "operating system"']+' AND mdr_text.text:(alert alarm)','limit':40}))
    print('with alert/alarm too',r['meta']['results']['total'])
    k=0
    for x in r['results']:
        t=' '.join(m.get('text','') for m in x.get('mdr_text',[]))
        m=re.search(r'.{0,200}(software update|operating system|phone update|ios update|android update).{0,200}',t,re.I)
        if m and k<5: print('  -',x.get('date_received'),x.get('event_type'),'|',m.group(0)); k+=1
except Exception as e: print(e)
try:
    r=get('https://api.fda.gov/device/recall.json?'+urllib.parse.urlencode({'search':'reason_for_recall:(app AND (alert alarm) AND (phone iOS Android))','limit':1})); print('recalls mentioning app+alert+phone',r['meta']['results']['total'])
except Exception as e: print(e)
