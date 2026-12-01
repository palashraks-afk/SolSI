import urllib.request,re,html
for u in ['https://www.polkcountyiowa.gov/health-department/news-and-press-releases/measles-case-confirmed-in-polk-county-nov-11-2026/','https://hhs.iowa.gov/news-release/2026-11-11/iowa-public-health-officials-alert-residents-about-potential-exposure-measles-multiple-locations']:
    s=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=40).read().decode('utf-8','ignore')
    s=re.sub(r'(?s)<(script|style|nav|header|footer).*?</\1>','',s); s=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s)))
    print('\n##',u); print(s[:3800])
