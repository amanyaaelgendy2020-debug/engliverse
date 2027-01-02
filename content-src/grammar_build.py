# Builds app/shared/data/grammar.json from content-src/grammar/*.txt
# Format:
#   # id | English title | عنوان | icon | CEFR | category
#   > one-line Arabic summary
#   ## section heading
#   plain line = Arabic explanation (paragraph)
#   - English example (optionally " = ترجمة")
#   | a | b | c      table row (first row of a table = header)
#   ! wrong => right :: why
#   ? question | opt | *correct | opt :: explanation
#   ?= question with ___ | ans1 / ans2 :: explanation
import json, os, glob, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', 'app', 'shared', 'data', 'grammar.json')
CATS = {
 'basics': ['🧱', 'الأساسيات وأجزاء الكلام'], 'tenses': ['⏳', 'الأزمنة'], 'modals': ['🔑', 'الأفعال الناقصة (Modals)'],
 'nouns': ['📦', 'الأسماء والمحددات'], 'adj': ['🎨', 'الصفات والظروف'], 'verbs': ['⚙️', 'أنماط الأفعال'],
 'clauses': ['🧩', 'الجمل والروابط'], 'cond': ['🔀', 'الشرط والتمني'], 'voice': ['🔄', 'المبني للمجهول والكلام المنقول'],
 'questions': ['❓', 'الأسئلة والنفي'], 'advanced': ['🚀', 'تراكيب متقدمة'], 'writing': ['✒️', 'الكتابة وعلامات الترقيم'],
}
topics, errs = [], []
for f in sorted(glob.glob(os.path.join(ROOT, 'grammar', '*.txt'))):
    cur = None; sec = None; tbl = None
    for i, raw in enumerate(open(f, encoding='utf8'), 1):
        line = raw.rstrip('\n').strip()
        if not line: tbl = None; continue
        loc = f'{os.path.basename(f)}:{i}'
        if line.startswith('# '):
            p = [x.strip() for x in line[2:].split('|')]
            if len(p) < 6 or p[5] not in CATS: errs.append(loc + ' bad header'); continue
            cur = {'id': p[0], 'title': p[1], 'ar': p[2], 'icon': p[3], 'cefr': p[4], 'cat': p[5], 'sum': '', 'sections': [], 'mistakes': [], 'quiz': []}
            topics.append(cur); sec = None; tbl = None; continue
        if cur is None: errs.append(loc + ' no topic'); continue
        if line.startswith('> '): cur['sum'] = line[2:]; continue
        if line.startswith('## '):
            sec = {'h': line[3:], 'b': []}; cur['sections'].append(sec); tbl = None; continue
        if line.startswith('?= '):
            body, _, why = line[3:].partition('::'); q, _, ans = body.partition('|')
            a = [x.strip() for x in ans.split('/') if x.strip()]
            if '___' not in q or not a: errs.append(loc + ' bad gap'); continue
            cur['quiz'].append({'t': 'gap', 'q': q.strip(), 'a': a, 'why': why.strip()}); continue
        if line.startswith('? '):
            body, _, why = line[2:].partition('::'); parts = [x.strip() for x in body.split('|')]
            q = parts.pop(0); o = []; a = -1
            for j, x in enumerate(parts):
                if x.startswith('*'): a = j; x = x[1:].strip()
                o.append(x)
            if a < 0 or len(o) < 2: errs.append(loc + ' bad mcq'); continue
            cur['quiz'].append({'t': 'mcq', 'q': q, 'o': o, 'a': a, 'why': why.strip()}); continue
        if line.startswith('! '):
            body, _, why = line[2:].partition('::'); w, _, r = body.partition('=>')
            if not r: errs.append(loc + ' bad mistake'); continue
            cur['mistakes'].append({'w': w.strip(), 'r': r.strip(), 'why': why.strip()}); continue
        if sec is None: sec = {'h': '', 'b': []}; cur['sections'].append(sec)
        if line.startswith('|'):
            cells = [c.strip() for c in line.strip('|').split('|')]
            if tbl is None: tbl = {'k': 'tbl', 'h': cells, 'r': []}; sec['b'].append(tbl)
            else: tbl['r'].append(cells)
            continue
        tbl = None
        if line.startswith('- '):
            ex, _, tr = line[2:].partition(' = '); sec['b'].append({'k': 'ex', 'en': ex.strip(), 'ar': tr.strip()}); continue
        if line.startswith('* '): sec['b'].append({'k': 'note', 't': line[2:]}); continue
        sec['b'].append({'k': 'p', 't': line})
ids = [t['id'] for t in topics]
for d in set(x for x in ids if ids.count(x) > 1): errs.append('dup id ' + d)
for t in topics:
    if len(t['quiz']) < 8: errs.append(f"{t['id']}: only {len(t['quiz'])} questions")
EN = {'basics': 'Basics & Parts of Speech', 'tenses': 'Tenses', 'modals': 'Modal Verbs', 'nouns': 'Nouns & Determiners', 'adj': 'Adjectives & Adverbs', 'verbs': 'Verb Patterns', 'clauses': 'Clauses & Linking', 'cond': 'Conditionals & Wishes', 'voice': 'Passive & Reported Speech', 'questions': 'Questions & Negatives', 'advanced': 'Advanced Structures', 'writing': 'Writing & Punctuation'}
data = {'cats': [{'id': k, 'icon': v[0], 'ar': v[1], 'en': EN[k]} for k, v in CATS.items()], 'topics': topics}
json.dump(data, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('topics', len(topics), 'questions', sum(len(t['quiz']) for t in topics), 'mistakes', sum(len(t['mistakes']) for t in topics), 'examples', sum(1 for t in topics for s in t['sections'] for b in s['b'] if b['k'] == 'ex'))
from collections import Counter; print(Counter(t['cat'] for t in topics))
if errs: print('ERRORS:', *errs, sep='\n  '); sys.exit(1)
