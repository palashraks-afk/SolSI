import urllib.request,json,re
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=60).read().decode('utf-8','ignore')
for kind in ['drug','food','device']:
    try:
        r=json.loads(get(f'https://api.fda.gov/{kind}/enforcement.json?search=report_date:[20260101+TO+20261201]+AND+classification:"Class+I"&limit=1'))
        print(kind,'Class I recall records since 2026-01-01:',r['meta']['results']['total'],'updated',r['meta']['last_updated'])
    except Exception as e: print(kind,e)
for u in ['https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/medwatch/rss.xml','https://tools.cdc.gov/api/v2/resources/media/132608.rss','https://www.cdc.gov/han/index.html','https://www.fda.gov/food/outbreaks-foodborne-illness/investigations-foodborne-illness-outbreaks']:
    try:
        s=get(u); print(u,'OK',len(s),'items',len(re.findall('<item>',s)))
    except Exception as e: print(u,e)
