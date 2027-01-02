#!/usr/bin/env python3
"""Builds app/shared/data/*.json from the plain-text sources in content-src/."""
import json, os, re, sys, glob
ROOT = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(ROOT, '..', 'app', 'shared', 'data')
os.makedirs(OUT, exist_ok=True)
report = []; seen = {}

def vocab(n):
    p = os.path.join(ROOT, 'vocab', f'L{n}.txt')
    if not os.path.exists(p): return None
    topics = []; cur = None; dups = 0
    for i, line in enumerate(open(p, encoding='utf8'), 1):
        line = line.strip()
        if not line or line.startswith('#!'): continue
        if line.startswith('## '):
            parts = [x.strip() for x in line[3:].split('|')]
            cur = {'id': parts[0], 'name': parts[1], 'ar': parts[2], 'icon': parts[3] if len(parts) > 3 else '📘', 'words': []}
            topics.append(cur); continue
        parts = [x.strip() for x in line.split('|')]
        if len(parts) < 2 or cur is None: print(f'L{n}:{i} bad line: {line}'); continue
        w = parts[0]; key = w.lower()
        if key in seen and seen[key] != n: dups += 1
        elif key in seen and seen[key] == n and any(x[0].lower() == key for t in topics for x in t['words']): dups += 1; continue
        seen.setdefault(key, n)
        cur['words'].append([w, parts[1], parts[2] if len(parts) > 2 else ''])
    total = sum(len(t['words']) for t in topics)
    json.dump({'level': n, 'topics': topics}, open(os.path.join(OUT, f'vocab-L{n}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    report.append(f'vocab L{n}: {len(topics)} topics, {total} words (cross-level repeats {dups})')
    return total

def stories(n):
    p = os.path.join(ROOT, 'stories', f'L{n}.txt')
    if not os.path.exists(p): return None
    out = []; cur = None
    for i, raw in enumerate(open(p, encoding='utf8'), 1):
        line = raw.strip()
        if not line: continue
        if line.startswith('### '):
            parts = [x.strip() for x in line[4:].split('|')]
            cur = {'id': f'S{n}-{len(out)+1}', 'title': parts[0], 'ar': parts[1] if len(parts) > 1 else '', 'icon': parts[2] if len(parts) > 2 else '📖', 'text': [], 'questions': []}
            out.append(cur); continue
        if line.startswith('Q:'):
            parts = [x.strip() for x in line[2:].split('|')]; q = parts.pop(0); a = 0; o = []
            for j, x in enumerate(parts):
                if x.startswith('*'): a = j; x = x[1:].strip()
                o.append(x)
            if len(o) < 2: print(f'S{n}:{i} bad Q'); continue
            cur['questions'].append([q, o, a]); continue
        cur['text'].append(line)
    for s in out:
        s['words'] = sum(len(t.split()) for t in s['text'])
        if len(s['questions']) < 3: print('few questions', s['id'])
    json.dump(out, open(os.path.join(OUT, f'stories-L{n}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    report.append(f'stories L{n}: {len(out)} stories, {sum(s["words"] for s in out)} words, {sum(len(s["questions"]) for s in out)} questions')
    return len(out)

for n in range(13): vocab(n); stories(n)
for f in ['connectors', 'bank']:
    p = os.path.join(ROOT, f + '.json')
    if os.path.exists(p):
        d = json.load(open(p, encoding='utf8')); json.dump(d, open(os.path.join(OUT, f + '.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); report.append(f'{f}: ok')
print('\n'.join(report))
