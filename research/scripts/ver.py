import re,html
s=open('Indiana.html',encoding='utf-8',errors='ignore').read()
t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'(?s)<(script|style).*?</\1>',' ',s))))
for term in ['B20','HIV','immunodeficiency virus','I50','Heart failure','G40','pilepsy','G35','ultiple sclerosis','K50','Crohn','E10']:
    n=len(re.findall(r'(?<![A-Za-z0-9])'+term,s)) ; m=re.search(r'.{0,110}(?<![A-Za-z0-9])'+term+r'.{0,110}',t)
    print(f'IN raw "{term}": {n}', ('| '+m.group(0)) if m else '')
i=t.find('Tier 1'); 
for k in ['claims','not an exhaustive','does not mean','Tier 2','self','4,288','4288']:
    m=re.search(r'.{0,220}'+k+r'.{0,220}',t)
    if m: print('\nIN note [',k,']',m.group(0))
mt=open('Montana.txt',encoding='utf-8',errors='ignore').read()
allc=set(c.replace('.','') for c in re.findall(r'\b[A-TV-Z]\d{2}\.[0-9A-Z]{1,4}\b|\bB20\b',mt))
print('\nMontana all dotted codes anywhere:',len(allc),'pages',mt.count('\f'),'lines',mt.count('\n'))
print([l.strip()[:170] for l in mt.splitlines() if re.search(r'Tier 2|Tier 3|individual review|not (an )?exhaustive',l)][:4])
for term in ['B20','I50','G40','G35','K50','E10']: print('MT',term,len(re.findall(r'\b'+term,mt)),end='; ')
ne=open('Nebraska.txt',encoding='utf-8',errors='ignore').read()
print('\nNE examples:',[l.strip()[:100] for l in ne.splitlines() if re.match(r'\s*(B20|I50|G35)',l)][:5])
