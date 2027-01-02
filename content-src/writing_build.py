# Builds app/shared/data/writing.json from content-src/writing.txt and checks every model answer
import json, os, re, subprocess
R = os.path.dirname(os.path.abspath(__file__))
out, cur, task = {}, None, None
for line in open(os.path.join(R, 'writing.txt'), encoding='utf8'):
    line = line.rstrip('\n')
    if not line.strip() or (line.startswith('#') and not re.match(r'# L\d+-\d+$', line)): continue
    m = re.match(r'# (L\d+-\d+)$', line)
    if m: cur = m.group(1); out[cur] = []; continue
    k, v = line[0], line[2:].strip()
    if k == '?': task = {'q': v, 'need': [], 'avoid': [], 'models': []}; out[cur].append(task)
    elif k in '+-':
        rx, msg = v.rsplit(' | ', 1); (task['need'] if k == '+' else task['avoid']).append([rx.strip(), msg.strip()])
    elif k == '=': task['models'].append(v)
dst = os.path.join(R, '..', 'app', 'shared', 'data', 'writing.json')
json.dump(out, open(dst, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
js = r"""
const W=require(process.argv[1]); let bad=0, n=0;
for (const [id,ts] of Object.entries(W)) ts.forEach((t,i)=>{ n++; t.models.forEach(m=>{
  t.need.forEach(([r,msg])=>{ let ok; try{ok=(r.startsWith('(?-i)')?new RegExp(r.slice(5),'u'):new RegExp(r,'iu')).test(m)}catch(e){console.log('BADRX',id,i,r,e.message);bad++;return} if(!ok){console.log('NEED FAIL',id,i,JSON.stringify(m),'|',msg);bad++} });
  t.avoid.forEach(([r,msg])=>{ let hit; try{hit=(r.startsWith('(?-i)')?new RegExp(r.slice(5),'u'):new RegExp(r,'iu')).test(m)}catch(e){console.log('BADRX',id,i,r,e.message);bad++;return} if(hit){console.log('AVOID HIT',id,i,JSON.stringify(m),'|',msg);bad++} });
})}); console.log(Object.keys(W).length+' lessons, '+n+' tasks, problems: '+bad);
"""
subprocess.run(['node', '-e', js, os.path.abspath(dst)])
