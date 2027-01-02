import json, os
R = os.path.dirname(os.path.abspath(__file__)); cats = []; cur = None
for i, line in enumerate(open(os.path.join(R, 'slang.txt'), encoding='utf8'), 1):
    line = line.strip()
    if not line or line.startswith('#') and not line.startswith('## '): continue
    if line.startswith('## '):
        p = [x.strip() for x in line[3:].split('|')]; cur = {'id': p[0], 'name': p[1], 'ar': p[2], 'icon': p[3], 'note': p[4], 'items': []}; cats.append(cur); continue
    p = [x.strip() for x in line.split('|')]
    assert len(p) == 4 and p[3] in ('i', 's', 'net', 'uk', 'us'), (i, line)
    cur['items'].append(p)
json.dump({'cats': cats}, open(os.path.join(R, '..', 'app', 'shared', 'data', 'slang.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(cats), 'cats', sum(len(c['items']) for c in cats), 'items')
