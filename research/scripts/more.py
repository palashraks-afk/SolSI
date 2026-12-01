import urllib.request,urllib.parse,json,time,re,html
exec(open('abs.py').read().split('want=')[0])
l=['41688533','42727946']
l+=ids('"polypharmacy" AND "2021-2023" AND "United States" AND ("62" OR "older adults") AND JAMA[journal] AND 2026[dp]',3)
l+=ids('Contribution of obesity to polypharmacy in US older adults[ti]',1)
t=get(E_+'efetch.fcgi?db=pubmed&rettype=abstract&retmode=text&id='+','.join(dict.fromkeys(l)))
for b in re.split(r'\n\n\n(?=\d+\. )',t):
    b=re.sub(r'Author information:.*?\n\n','',b,flags=re.S)
    if 'Exploring high priority' in b: print('---- BMJ rest\n',b[b.find('Temporal association, reported'):][:1400])
    else: print('----\n',b[:2400])
s=get('https://www.kff.org/public-opinion/kff-tracking-poll-on-health-information-and-trust-use-of-social-media-and-ai-for-health-information-and-advice/')
s=re.sub(r'(?s)<(script|style|nav|header|footer).*?</\1>',' ',s); s=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s)))
m=re.findall(r'[^.]{0,250}(?:followed up|follow up|follow-up)[^.]{0,250}\.',s)
print('\n== KFF follow-up sentences'); [print(' -',x.strip()) for x in m[:8]]
