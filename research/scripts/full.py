import urllib.request,re,html,time
def get(i): return urllib.request.urlopen(urllib.request.Request(f'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id={i}&retmode=xml',headers={'User-Agent':'research-script/1.0'}),timeout=90).read().decode('utf-8','ignore')
for i,pats in [('13613209',[r'35\.7',r'31\.0|31%',r'polypharmacy[^.]{0,60}(increased|from)']),('13013898',[r'follow[- ]up question',r'history[- ]taking',r'ask(ed|ing|s)? (for )?(clarif|additional|more) ',r'medication(s)? (list|history)'])]:
    x=get(i); t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',x))); print('\n## PMC'+i,len(t))
    for p in pats:
        for m in list(re.finditer(p,t,re.I))[:2]: print('  [%s] %s'%(p,t[max(0,m.start()-330):m.end()+250]))
    time.sleep(1)
