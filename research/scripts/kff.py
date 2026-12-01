import urllib.request,re,html
for u in ['https://www.kff.org/health-information-trust/new-kff-tracking-poll-on-health-information-and-trust-finds-one-in-three-adults-have-used-ai-chatbots-for-health-advice/','https://www.kff.org/public-opinion/kff-tracking-poll-on-health-information-and-trust-use-of-social-media-and-ai-for-health-information-and-advice/','https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2854062','https://www.cdc.gov/medication-safety/data-research/facts-stats/index.html']:
    try: s=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=60).read().decode('utf-8','ignore')
    except Exception as e: print('\n##',u,e); continue
    s=re.sub(r'(?s)<(script|style|nav|header|footer).*?</\1>',' ',s); s=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s)))
    print('\n##',u,len(s))
    seen=0
    for m in re.finditer(r'(\d{1,3}%|one in three|a third)[^.]{0,200}(AI|chatbot|follow|doctor|65|older)[^.]{0,160}\.',s):
        print('  -',s[max(0,m.start()-120):m.end()][:420]); seen+=1
        if seen>=9: break
