import urllib.request,json,time
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=60).read()
tests={'DailyMed SPL list':'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json?drug_name=ibuprofen&pagesize=5',
'OpenFoodFacts candies':'https://world.openfoodfacts.org/api/v2/search?categories_tags_en=candies&fields=product_name,image_front_url&page_size=5'}
for n,u in tests.items():
    try:
        d=json.loads(get(u))
        if 'data' in d:
            print(n,'total',d['metadata']['total_elements'])
            got=0
            for x in d['data']:
                m=json.loads(get(f"https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/{x['setid']}/media.json"))['data']['media']
                print('  media files',len(m),[i['name'] for i in m][:3]); time.sleep(0.5)
        else:
            print(n,'total',d.get('count'),'with image in sample',sum(1 for p in d['products'] if p.get('image_front_url')),'/',len(d['products']))
    except Exception as e: print(n,e)
