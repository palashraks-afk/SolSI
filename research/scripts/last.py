import urllib.request,urllib.parse,json,time,re,html
exec(open('abs.py').read().split('want=')[0])
l=[]
for q in ['(polypharmacy[ti] OR "prescription medication"[ti] OR "medication use"[ti]) AND "2021-2023" AND (US OR "United States") AND older AND 2025:2026[dp]','"polypharmacy" AND "2015-2016" AND "2021-2023"','NHANES AND "2021-2023" AND polypharmacy AND "65 years"']:
    x=ids(q,5); print(q[:60],x); l+=x
t=get(E_+'efetch.fcgi?db=pubmed&rettype=abstract&retmode=text&id='+','.join(list(dict.fromkeys(l))[:10]))
for b in re.split(r'\n\n\n(?=\d+\. )',t):
    b=re.sub(r'Author information:.*?\n\n','',b,flags=re.S)
    if re.search(r'2021.{0,3}2023',b): print('----\n',b[:2100])
s=get('https://www.kff.org/health-information-trust/new-kff-tracking-poll-on-health-information-and-trust-finds-one-in-three-adults-have-used-ai-chatbots-for-health-advice/')
s=re.sub(r'(?s)<(script|style).*?</\1>',' ',s); s=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s)))
print('\n== KFF March: follow-up / age')
for m in list(re.finditer(r'follow(ed|ing)?[ -]up|65 and older|ages 65',s,re.I))[:6]: print(' -',s[max(0,m.start()-300):m.end()+300])
