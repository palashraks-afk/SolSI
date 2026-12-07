import urllib.request,re,html,time,subprocess,collections
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
links={}
for u in ['https://www.fda.gov/drugs/drug-shortages/drug-shortages-additional-news-and-information','https://www.fda.gov/drugs/drug-safety-and-availability/drug-shortages']:
    try: s=get(u).decode('utf-8','ignore')
    except Exception as e: print(u,e); continue
    for href,txt in re.findall(r'<a[^>]+href="([^"]*/media/\d+/download[^"]*)"[^>]*>(.*?)</a>',s,re.S):
        t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',txt))).strip()
        links[href]=t
    print(u,'ok')
    time.sleep(1)
imp={h:t for h,t in links.items() if re.search('import',t,re.I)}
print('pdf links',len(links),'mention import',len(imp))
for t in list(imp.values())[:12]: print('  -',t[:150])
c=collections.Counter(); ok=0
for h,t in list(imp.items())[:60]:
    u=h if h.startswith('http') else 'https://www.fda.gov'+h
    try: b=get(u)
    except Exception as e: c['download_fail']+=1; time.sleep(1); continue
    if b[:4]!=b'%PDF': c['not_pdf']+=1; continue
    n=u.split('/media/')[1].split('/')[0]; open(f'dhcp/{n}.pdf','wb').write(b)
    x=subprocess.run(['pdftotext','-layout',f'dhcp/{n}.pdf','-'],capture_output=True).stdout.decode('utf-8','ignore')
    if len(x)<800: c['no_text']+=1; continue
    ok+=1
    for k,p in {'key_differences_section':r'(key )?differences? between','barcode':r'bar\s?code','scan_warning':r'(may not|will not|not) (be )?(scan|register|recogni)','foreign_language':r'(Chinese|Mandarin|German|French|Spanish|Italian|Norwegian|Japanese|Korean|Portuguese|Greek|Dutch|Swedish)','concentration':r'concentration','excipient':r'excipient|inactive ingredient','table_word':r'table'}.items():
        if re.search(p,x,re.I): c[k]+=1
    time.sleep(0.6)
print('readable letters',ok,dict(c))
