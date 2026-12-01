import re,html
C=r'[A-TV-Z]\d[0-9A-Z](?:\.?[0-9A-Z]{1,4})?'
ne={m.group(1).replace('.','') for line in open('Nebraska.txt',encoding='utf-8',errors='ignore') if (m:=re.match(r'\s*('+C+r')\s{1,}\S',line))}
mt={m.group(1).replace('.','') for line in open('Montana.txt',encoding='utf-8',errors='ignore') if (m:=re.search(r'\s{2,}('+C+r')\s{2,}\S',line))}
s=open('Indiana.html',encoding='utf-8',errors='ignore').read()
cells=[html.unescape(re.sub(r'<[^>]+>','',c)).strip() for c in re.findall(r'(?s)<t[dh][^>]*>(.*?)</t[dh]>',s)]
ind={c.replace('.','') for c in cells if re.fullmatch(C,c)}
S={'Indiana':ind,'Montana':mt,'Nebraska':ne}
for k,v in S.items(): print(k,'codes parsed',len(v))
print('indiana sample cells',cells[:12])
G={'HIV':r'B20|Z21','Cancer (C00-C96)':r'C([0-8]\d|9[0-6])','Heart failure':'I50','Sickle cell':'D57','Kidney failure/dialysis':'N186|Z992','Epilepsy':'G40','Multiple sclerosis':'G35','Parkinson':'G20','Lupus':'M32','Rheumatoid arthritis':'M0[56]','Crohn disease':'K50','Type 1 diabetes':'E10','COPD':'J44','Asthma':'J45','Schizophrenia':'F20','Major depression':'F33','Opioid use disorder':'F11','Long COVID':'U099','Cystic fibrosis':'E84'}
print('\n'+'condition'.ljust(26)+''.join(k.ljust(11) for k in S))
for g,p in G.items(): print(g.ljust(26)+''.join(str(sum(1 for c in v if re.match('(?:'+p+')',c))).ljust(11) for v in S.values()))
