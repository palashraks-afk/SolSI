import urllib.request,re,html,subprocess
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=90).read()
CODE=re.compile(r'\b[A-TV-Z]\d{2}(?:\.[0-9A-Z]{1,4})?\b')
lists={}
src={'Indiana':'https://www.in.gov/fssa/hip/hip-work-requirements/medical-frailty',
'Nebraska':'https://dhhs.ne.gov/Documents/Nebraska%20Medicaid%20Work%20Requirements%20-%20Medically%20Frail%20and%20SUD%20Conditions.pdf',
'Montana':'https://prod-dphhs.mt.gov/medicaidchanges/MedicallyFrail'}
for n,u in src.items():
    try: b=get(u)
    except Exception as e: print(n,e); continue
    if b[:4]==b'%PDF':
        open(f'mcd/{n}.pdf','wb').write(b); t=subprocess.run(['pdftotext','-layout',f'mcd/{n}.pdf','-'],capture_output=True).stdout.decode('utf-8','ignore')
    else:
        s=b.decode('utf-8','ignore'); open(f'mcd/{n}.html','w',encoding='utf-8').write(s)
        t=html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'(?s)<(script|style).*?</\1>','',s)))
        links=[l for l in re.findall(r'href="([^"]+)"',s) if re.search(r'frail|condition',l,re.I) and re.search(r'pdf|xls|csv|download|media',l,re.I)]
        if links: print(n,'file links',links[:5])
    codes={c.replace('.','') for c in CODE.findall(t)}
    lists[n]=codes; print(n,'bytes',len(b),'unique code-like strings',len(codes))
big={k:v for k,v in lists.items() if len(v)>200}
def covered(code,s): return any(code.startswith(x) or x.startswith(code) for x in s)
groups={'HIV':['B20','Z21','B97 35'.replace(' ','')],'Cancer (C00-C96)':None,'Heart failure':['I50'],'Sickle cell':['D57'],'ESRD / dialysis':['N186','Z992'],'Epilepsy':['G40'],'Multiple sclerosis':['G35'],'Lupus':['M32'],'Type 1 diabetes':['E10'],'COPD':['J44'],'Schizophrenia':['F20'],'Opioid use disorder':['F11'],'Long COVID':['U099'],'Rheumatoid arthritis':['M05','M06'],'Crohn disease':['K50'],'Parkinson':['G20']}
print('\ncodes listed per condition (exact string matches, by state)')
print('condition'.ljust(24),*[k.ljust(10) for k in big])
for g,p in groups.items():
    row=[]
    for k,v in big.items():
        m=[c for c in v if (re.match(r'C([0-8]\d|9[0-6])',c) if p is None else any(c.startswith(x) for x in p))]
        row.append(str(len(m)).ljust(10))
    print(g.ljust(24),*row)
