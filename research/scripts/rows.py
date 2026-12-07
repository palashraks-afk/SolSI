import re, html, collections
x = open('pipc.xml', encoding='utf-8').read()
table = re.findall(r'<table-wrap\b.*?</table-wrap>', x, re.S)[0]
rows = []
for tr in re.findall(r'<tr\b.*?</tr>', table, re.S):
    cells = re.findall(r'<t[hd]\b[^>]*?(?:/>|>(.*?)</t[hd]>)', tr, re.S)
    rows.append([re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', c or ''))).strip() for c in cells])
print('row sizes', collections.Counter(len(r) for r in rows))
data = [r for r in rows if len(r) >= 3 and r[0] and r[1] and r[0] != 'Drug A']
print('data rows with drug A and a second field', len(data))
for r in data[:8] + data[-4:]:
    print('  ', ' | '.join(r))
