import urllib.request,re,json,time,html
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=90).read().decode('utf-8','ignore')
x=get('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=12712104&retmode=xml')
open('pipc.xml','w',encoding='utf-8').write(x)
lic=re.search(r'<license[^>]*>(.*?)</license>',x,re.S)
print('xml bytes',len(x),'\nlicense:',re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',lic.group(1)))[:400] if lic else None)
tabs=re.findall(r'<table-wrap\b.*?</table-wrap>',x,re.S); print('tables',len(tabs))
rows=[[re.sub(r"s+"," ",html.unescape(re.sub(r"<[^>]+>"," ",c))).strip() for c in re.findall(r"<t[hd]b[^>]*>(.*?)</t[hd]>",r,re.S)] for r in re.findall(r"<trb.*?</tr>",tabs[0],re.S)]
print("three-column data rows",sum(1 for r in rows if len(r)==3 and r[0]!="Drug A" and r[1]), "row sizes",{k:sum(1 for r in rows if len(r)==k) for k in (1,2,3,4)})
for t in []:
    cap=re.search(r'<caption>(.*?)</caption>',t,re.S); rows=re.findall(r'<tr\b.*?</tr>',t,re.S)
    print('\n--',re.sub(r'<[^>]+>','',cap.group(1))[:150] if cap else '', '| rows',len(rows))
    for r in rows[:6]: print('   ',' | '.join(re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',c))).strip() for c in re.findall(r'<t[hd]\b[^>]*>(.*?)</t[hd]>',r,re.S))[:220])
time.sleep(1)
for repo in ['JeffreySardella/CascadeGuard','GautamTalksDev/domino','mikailustuner/janus','AjaySingh-a/firstdomino','Nan0dev06/check-on','usv240/cascadebreaker','Arman-Chaudhury/cascadeguard','MGops/cascaid']:
    try: s=get(f'https://raw.githubusercontent.com/{repo}/HEAD/README.md')
    except Exception as e: print(repo,e); continue
    hits=[l.strip()[:200] for l in s.splitlines() if re.search(r'benchmark|evaluat|ChatGPT|baseline|vignette|accuracy|PIPC|65',l,re.I)]
    print('\n##',repo,len(s),hits[:5]); time.sleep(1)
