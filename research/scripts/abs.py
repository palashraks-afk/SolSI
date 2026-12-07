import urllib.request,urllib.parse,json,time,re,sys
E_='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-script/1.0'}),timeout=90).read().decode('utf-8','ignore')
def ids(q,n=6):
    r=json.loads(get(E_+f'esearch.fcgi?db=pubmed&retmode=json&retmax={n}&term='+urllib.parse.quote(q)))['esearchresult']; time.sleep(0.6); return r['idlist']
def show(l,cap=2600):
    t=get(E_+'efetch.fcgi?db=pubmed&rettype=abstract&retmode=text&id='+','.join(l)); time.sleep(0.6)
    for block in re.split(r'\n\n\n(?=\d+\. )',t):
        b=re.sub(r'Author information:.*?\n\n','',block,flags=re.S)
        print('-----'); print(b[:cap])
want=['42727946','42843856','38009803','42647768']
want+=ids('Budnitz[au] AND "medication harms" AND "emergency department visits" AND 2021[dp]',2)
if __name__=='__main__': show(sys.argv[1:] or want)
