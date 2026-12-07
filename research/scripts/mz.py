import urllib.request,re,html
U=['https://hhs.iowa.gov/news-release/2026-11-11/iowa-public-health-officials-alert-residents-about-potential-exposure-measles-multiple-locations',
'https://www.polkcountyiowa.gov/health-department/news-and-press-releases/measles-case-confirmed-in-polk-county-nov-11-2026/',
'https://www.dhs.wisconsin.gov/outbreaks/measles.htm','https://www.marathoncounty.gov/Home/Components/News/News/506',
'https://cityofmentor.com/measles-exposure-reported-in-mentor/','https://dph.sc.gov/measlesexposures']
for u in U:
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=40); s=r.read().decode('utf-8','ignore')
    except Exception as e: print('\n##',u,e); continue
    s=re.sub(r'(?s)<(script|style|nav|header|footer).*?</\1>','',s); s=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s)))
    print('\n##',u,r.status,len(s),'tables/times:',len(re.findall(r'\d{1,2}(:\d\d)?\s*([ap]\.?m\.?)',s,re.I)))
    for m in list(re.finditer(r'72 hours|six days|6 days',s,re.I))[:2]: print('  ..',s[max(0,m.start()-160):m.end()+120])
