# Source for bank.json: irregular verbs, confusing words, common mistakes, prepositions, phrasal verbs (from vocab)
import json, os, re
ROOT = os.path.dirname(__file__)

IRR = """be was/were been يكون
become became become يصبح
begin began begun يبدأ
bend bent bent ينحني
bet bet bet يراهن
bite bit bitten يعض
bleed bled bled ينزف
blow blew blown ينفخ / تهب
break broke broken يكسر
bring brought brought يحضر
broadcast broadcast broadcast يبث
build built built يبني
burn burnt/burned burnt/burned يحرق
burst burst burst ينفجر
buy bought bought يشتري
catch caught caught يمسك
choose chose chosen يختار
come came come يأتي
cost cost cost يكلف
creep crept crept يزحف
cut cut cut يقطع
deal dealt dealt يتعامل
dig dug dug يحفر
do did done يفعل
draw drew drawn يرسم
dream dreamt/dreamed dreamt/dreamed يحلم
drink drank drunk يشرب
drive drove driven يقود
eat ate eaten يأكل
fall fell fallen يسقط
feed fed fed يطعم
feel felt felt يشعر
fight fought fought يقاتل
find found found يجد
flee fled fled يفر
fly flew flown يطير
forbid forbade forbidden يمنع
forget forgot forgotten ينسى
forgive forgave forgiven يسامح
freeze froze frozen يتجمد
get got got/gotten يحصل
give gave given يعطي
go went gone يذهب
grind ground ground يطحن
grow grew grown ينمو
hang hung hung يعلّق
have had had يملك
hear heard heard يسمع
hide hid hidden يختبئ
hit hit hit يضرب
hold held held يمسك
hurt hurt hurt يؤذي
keep kept kept يحتفظ
kneel knelt knelt يركع
know knew known يعرف
lay laid laid يضع / يبيض
lead led led يقود
lean leant/leaned leant/leaned يميل
learn learnt/learned learnt/learned يتعلم
leave left left يغادر
lend lent lent يُقرض
let let let يدع
lie lay lain يستلقي
light lit lit يشعل
lose lost lost يفقد
make made made يصنع
mean meant meant يعني
meet met met يقابل
mistake mistook mistaken يخطئ
overcome overcame overcome يتغلب
pay paid paid يدفع
prove proved proven/proved يثبت
put put put يضع
quit quit quit يترك
read read read يقرأ
ride rode ridden يركب
ring rang rung يرن
rise rose risen يرتفع
run ran run يجري
say said said يقول
see saw seen يرى
seek sought sought يسعى
sell sold sold يبيع
send sent sent يرسل
set set set يضبط
sew sewed sewn يخيط
shake shook shaken يهز
shine shone shone يلمع
shoot shot shot يطلق النار
show showed shown يعرض
shrink shrank shrunk ينكمش
shut shut shut يغلق
sing sang sung يغني
sink sank sunk يغرق
sit sat sat يجلس
sleep slept slept ينام
slide slid slid ينزلق
smell smelt/smelled smelt/smelled يشم
speak spoke spoken يتكلم
speed sped sped يسرع
spell spelt/spelled spelt/spelled يتهجى
spend spent spent ينفق
spill spilt/spilled spilt/spilled يسكب
spin spun spun يدور
spit spat spat يبصق
split split split يقسم
spoil spoilt/spoiled spoilt/spoiled يفسد
spread spread spread ينشر
spring sprang sprung يقفز
stand stood stood يقف
steal stole stolen يسرق
stick stuck stuck يلصق
sting stung stung يلدغ
stink stank stunk تفوح منه رائحة كريهة
strike struck struck يضرب
string strung strung يربط
strive strove striven يسعى جاهداً
swear swore sworn يقسم
sweep swept swept يكنس
swell swelled swollen ينتفخ
swim swam swum يسبح
swing swung swung يتأرجح
take took taken يأخذ
teach taught taught يعلّم
tear tore torn يمزق
tell told told يخبر
think thought thought يفكر
throw threw thrown يرمي
tread trod trodden يدوس
understand understood understood يفهم
undertake undertook undertaken يتعهد
upset upset upset يزعج
wake woke woken يستيقظ
wear wore worn يرتدي
weave wove woven ينسج
weep wept wept يبكي
win won won يفوز
wind wound wound يلف
withdraw withdrew withdrawn يسحب
write wrote written يكتب"""
irr = []
for line in IRR.strip().split('\n'):
    p = line.split(' ', 3); irr.append(p)
# patterns
for v in irr:
    b, pa, pp = v[0], v[1], v[2]
    v.append('AAA' if b == pa == pp else 'ABB' if pa == pp else 'ABA' if b == pp else 'ABC')

CONF = [
 ('lend / borrow', 'lend = تُعطي سلفة لغيرك. borrow = تأخذ سلفة من غيرك.', 'Can you lend me 10 pounds? / Can I borrow 10 pounds?', ('Can I ___ your pen?', ['lend', 'borrow'], 1)),
 ('say / tell', 'tell + شخص (tell me). say + كلام (say hello / say to me).', 'He told me a story. He said that he was tired.', ('She ___ me the truth.', ['said', 'told'], 1)),
 ('speak / talk', 'speak أكثر رسمية ومع اللغات. talk للحوار العادي.', 'She speaks three languages. We talked for hours.', ('Do you ___ English?', ['speak', 'talk'], 0)),
 ('look / see / watch', 'see = ترى تلقائياً. look at = توجه نظرك. watch = تتابع شيئاً يتحرك.', 'I saw a bird. Look at this! Watch the match.', ('We ___ a film last night.', ['saw at', 'watched'], 1)),
 ('hear / listen', 'hear = تسمع تلقائياً. listen to = تنصت بانتباه.', 'I heard a noise. Listen to me!', ('___ to the teacher carefully.', ['Hear', 'Listen'], 1)),
 ('make / do', 'make = تصنع/تُنتج شيئاً. do = تؤدي نشاطاً أو عملاً.', 'Make a cake. Do your homework.', ('I need to ___ a decision.', ['make', 'do'], 0)),
 ('bring / take', 'bring = تحضر هنا (نحو المتكلم). take = تأخذ هناك (بعيداً).', 'Bring me water. Take this to your mum.', ('Please ___ your book to class tomorrow.', ['bring', 'take'], 0)),
 ('remember / remind', 'remember = تتذكر. remind someone = تُذكّر شخصاً.', 'I remember her. Remind me to call.', ('Please ___ me to buy milk.', ['remember', 'remind'], 1)),
 ('lose / loose', 'lose (فعل) = يفقد. loose (صفة) = واسع/مرتخٍ.', "Don't lose your key. These trousers are loose.", ('I always ___ my glasses.', ['lose', 'loose'], 0)),
 ('rob / steal', 'steal + الشيء المسروق. rob + الشخص أو المكان.', 'They stole my bag. They robbed the bank.', ('Someone ___ my phone.', ['robbed', 'stole'], 1)),
 ('win / earn / gain', 'win = يفوز (بمباراة/جائزة). earn = يكسب مقابل عمل. gain = يكتسب (خبرة/وزن).', 'Win a match. Earn a salary. Gain weight.', ('She ___ 10,000 pounds a month.', ['wins', 'earns'], 1)),
 ('fun / funny', 'fun = ممتع. funny = مضحك.', 'The party was fun. The joke was funny.', ('The trip was really ___.', ['fun', 'funny'], 0)),
 ('bored / boring', '-ed = شعورك. -ing = صفة الشيء المسبب.', "I'm bored. The film is boring.", ('This lesson is ___.', ['bored', 'boring'], 1)),
 ('interested / interesting', 'نفس قاعدة -ed / -ing.', "I'm interested in art. Art is interesting.", ("I'm ___ in history.", ['interested', 'interesting'], 0)),
 ('affect / effect', 'affect (فعل) يؤثر. effect (اسم) أثر.', 'Smoking affects health. It has a bad effect.', ('Stress can ___ your sleep.', ['affect', 'effect'], 0)),
 ('advice / advise', 'advice (اسم غير معدود). advise (فعل).', 'Good advice. I advise you to rest.', ('Can you give me some ___?', ['advice', 'advise'], 0)),
 ('practice / practise', 'BrE: practice اسم، practise فعل.', 'I need practice. Practise every day.', ('You should ___ speaking.', ['practice', 'practise'], 1)),
 ('since / for', 'since + نقطة بداية. for + مدة.', 'Since 2010. For 10 years.', ("I've lived here ___ 5 years.", ['since', 'for'], 1)),
 ('ago / before', 'ago = قبل (من الآن). before = قبل (نقطة في الماضي أو قبل شيء).', 'Two days ago. I had met him before.', ('I saw him three days ___.', ['ago', 'before'], 0)),
 ('during / while', 'during + اسم. while + جملة.', 'During the film. While I was watching.', ('He called ___ dinner.', ['during', 'while'], 0)),
 ('already / yet / still', 'already إثبات (بالفعل). yet نفي/سؤال (بعد). still مستمر (لا يزال).', "I've already eaten. Not yet. He's still asleep.", ("Have you finished ___?", ['already', 'yet'], 1)),
 ('much / many', 'many + معدود جمع. much + غير معدود.', 'Many books. Much water.', ('How ___ money do you have?', ['much', 'many'], 0)),
 ('few / a few / little / a little', 'a few/a little = بعض (إيجابي). few/little = قليل جداً (سلبي). few للمعدود، little لغير المعدود.', 'I have a few friends. I have little time.', ('I have ___ money, so I can buy a coffee.', ['a little', 'a few'], 0)),
 ('fewer / less', 'fewer + معدود. less + غير معدود.', 'Fewer cars. Less traffic.', ('There are ___ students this year.', ['fewer', 'less'], 0)),
 ('between / among', 'between بين اثنين (أو عناصر محددة). among بين مجموعة.', 'Between you and me. Among the crowd.', ('She sat ___ her two sisters.', ['between', 'among'], 0)),
 ('beside / besides', 'beside = بجانب. besides = بالإضافة إلى.', 'Sit beside me. Besides English, I speak French.', ('Come and sit ___ me.', ['beside', 'besides'], 0)),
 ('hard / hardly', 'hard = بجد. hardly = بالكاد.', 'Work hard. I can hardly hear you.', ("I ___ know him; we met once.", ['hard', 'hardly'], 1)),
 ('late / lately', 'late = متأخراً. lately = مؤخراً.', 'He arrived late. Have you seen him lately?', ("I've been very busy ___.", ['late', 'lately'], 1)),
 ('alone / lonely', 'alone = بمفرده (حقيقة). lonely = يشعر بالوحدة.', 'I live alone, but I\'m not lonely.', ('She felt ___ in the new city.', ['alone', 'lonely'], 1)),
 ('job / work', 'job معدود (a job). work غير معدود.', 'I have a new job. I have a lot of work.', ('I am looking for a ___.', ['job', 'work'], 0)),
 ('travel / trip / journey', 'travel عام (غير معدود). trip رحلة ذهاب وعودة. journey المسافة من مكان لمكان.', 'I love travel. A business trip. The journey took 3 hours.', ('How was your ___ to Paris?', ['travel', 'trip'], 1)),
 ('raise / rise', 'raise (متعدٍ) يرفع شيئاً. rise (لازم) يرتفع وحده.', 'Raise your hand. The sun rises.', ('Prices ___ every year.', ['raise', 'rise'], 1)),
 ('lay / lie', 'lay (متعدٍ) يضع شيئاً. lie (لازم) يستلقي.', 'Lay the book on the table. Lie on the bed.', ("I'm going to ___ down for a while.", ['lay', 'lie'], 1)),
 ('economic / economical', 'economic اقتصادي (للاقتصاد). economical موفّر.', 'Economic growth. An economical car.', ('This car is very ___.', ['economic', 'economical'], 1)),
 ('sensible / sensitive', 'sensible عاقل. sensitive حساس.', 'A sensible decision. Sensitive skin.', ('That was a ___ choice.', ['sensible', 'sensitive'], 0)),
 ('actually / currently', 'actually في الواقع (ليست "حالياً"!). currently حالياً.', "Actually, I'm a doctor. He's currently in Dubai.", ('She is ___ working in London.', ['actually', 'currently'], 1)),
 ('expect / wait / hope', 'expect = يتوقع. wait for = ينتظر. hope = يأمل.', "I expect he'll come. I'm waiting for the bus. I hope you win.", ("I'm ___ for my friend.", ['expecting', 'waiting'], 1)),
 ('worth / worthy', 'worth + V-ing/اسم (يستحق). worthy of (جدير بـ).', "It's worth seeing. Worthy of respect.", ('The museum is ___ visiting.', ['worth', 'worthy'], 0)),
 ('assure / ensure / insure', 'assure يؤكد لشخص. ensure يضمن. insure يؤمّن (تأمين).', 'I assure you. Ensure safety. Insure your car.', ('Please ___ that the door is locked.', ['assure', 'ensure'], 1)),
 ('historic / historical', 'historic مهم تاريخياً. historical يخص التاريخ.', 'A historic victory. Historical documents.', ('It was a ___ moment for the country.', ['historic', 'historical'], 0)),
]

MIST = [
 ('I am agree with you.', 'I agree with you.', 'agree فعل — لا تضع am قبله.'),
 ('He go to school every day.', 'He goes to school every day.', 'مع he/she/it نضيف s في المضارع البسيط.'),
 ('I have 20 years.', 'I am 20 years old.', 'العمر مع be وليس have.'),
 ('She is married with a doctor.', 'She is married to a doctor.', 'married to.'),
 ('I am study English.', 'I study English. / I am studying English.', 'لا تجمع am مع المصدر.'),
 ('Can you explain me this?', 'Can you explain this to me?', 'explain something to someone.'),
 ('I went to home.', 'I went home.', 'home بدون to.'),
 ('I will call you when I will arrive.', "I'll call you when I arrive.", 'بعد when/as soon as مضارع بسيط للمستقبل.'),
 ('He said me that...', 'He told me that... / He said that...', 'say بدون مفعول شخص.'),
 ('I am living here since 2015.', "I have been living here since 2015.", 'since تحتاج المضارع التام.'),
 ('Informations / advices / furnitures', 'information / advice / furniture', 'أسماء غير معدودة — لا تجمع.'),
 ('The people is happy.', 'The people are happy.', 'people جمع.'),
 ('I didn\'t went.', "I didn't go.", 'بعد did/didn\'t الفعل في المصدر.'),
 ('Does she likes it?', 'Does she like it?', 'بعد does الفعل بدون s.'),
 ('I look forward to see you.', 'I look forward to seeing you.', 'to هنا حرف جر ← V-ing.'),
 ('It depends of the weather.', 'It depends on the weather.', 'depend on.'),
 ('I am interesting in music.', 'I am interested in music.', 'شعورك ← -ed.'),
 ('Despite of the rain...', 'Despite the rain... / In spite of the rain...', 'despite بدون of.'),
 ('I am good in English.', 'I am good at English.', 'good at.'),
 ('He is more taller than me.', 'He is taller than me.', 'لا تجمع more مع -er.'),
 ('Open the light.', 'Turn on the light.', 'الأجهزة: turn on / switch on.'),
 ('I make my homework.', 'I do my homework.', 'do homework.'),
 ('She has a long hair.', 'She has long hair.', 'hair غير معدود.'),
 ('I want that you come.', 'I want you to come.', 'want + someone + to + verb.'),
 ('Let\'s to go.', "Let's go.", 'let + مصدر بدون to.'),
 ('I must to study.', 'I must study.', 'بعد modal verbs مصدر بدون to.'),
 ('Where you live?', 'Where do you live?', 'السؤال يحتاج do/does.'),
 ('I have been to Paris last year.', 'I went to Paris last year.', 'زمن محدد في الماضي ← ماضي بسيط.'),
 ('Everybody are here.', 'Everybody is here.', 'everybody مفرد.'),
 ('Each students has a book.', 'Each student has a book.', 'each + مفرد.'),
 ('I enjoy to swim.', 'I enjoy swimming.', 'enjoy + V-ing.'),
 ('If I will have time, I will come.', 'If I have time, I will come.', 'لا will في جملة if.'),
 ('If I was you...', 'If I were you...', 'الأصح في النصيحة: were.'),
 ('She suggested me to go.', 'She suggested that I (should) go. / She suggested going.', 'suggest لا تأخذ مفعول + to.'),
 ('Since two years.', 'For two years. / Two years ago.', 'since + نقطة وليس مدة.'),
 ('I am boring.', "I'm bored.", 'I am boring = أنا شخص ممل!'),
 ('The news are good.', 'The news is good.', 'news مفرد.'),
 ('He is a honest man.', 'He is an honest man.', 'h صامتة ← an.'),
 ('She is an university student.', 'She is a university student.', 'u تُنطق /ju/ ← a.'),
 ('According to me...', 'In my opinion...', 'according to للمصادر وليس لنفسك.'),
]

PREP = [
 ('at', 'time', 'ساعة محددة / أوقات معينة', 'at 5 o\'clock, at night, at noon, at the weekend'),
 ('on', 'time', 'أيام وتواريخ', 'on Monday, on 5 May, on my birthday, on Friday morning'),
 ('in', 'time', 'شهور، سنين، فصول، قرون، أجزاء اليوم', 'in May, in 2020, in summer, in the morning'),
 ('at', 'place', 'نقطة / مكان محدد / عنوان برقم', 'at the door, at school, at 12 Nile Street, at the bus stop'),
 ('on', 'place', 'سطح / شارع / وسيلة نقل عامة', 'on the table, on Nile Street, on the bus, on the wall'),
 ('in', 'place', 'داخل / مدينة / بلد / سيارة', 'in the box, in Cairo, in Egypt, in a car'),
 ('by', 'transport', 'وسيلة المواصلات', 'by bus, by car, by plane (لكن on foot)'),
 ('for', 'time', 'مدة', 'for two hours, for ten years'),
 ('since', 'time', 'نقطة بداية', 'since Monday, since 2010'),
 ('during', 'time', 'خلال فترة', 'during the holiday'),
 ('by', 'time', 'في موعد أقصاه', 'Finish it by Friday.'),
 ('until', 'time', 'حتى (استمرار)', 'Wait until Friday.'),
 ('under / below', 'place', 'تحت (under مباشرة / below أقل مستوى)', 'under the bed / below sea level'),
 ('over / above', 'place', 'فوق (over مغطياً أو عابراً / above أعلى مستوى)', 'a bridge over the river / above the clouds'),
 ('in front of / behind', 'place', 'أمام / خلف', 'in front of the house / behind the door'),
 ('next to / beside', 'place', 'بجانب', 'next to the bank'),
 ('opposite', 'place', 'في المقابل', 'opposite the school'),
 ('across', 'movement', 'عبر (من جانب لآخر)', 'walk across the road'),
 ('through', 'movement', 'خلال (من داخل)', 'drive through the tunnel'),
 ('along', 'movement', 'على امتداد', 'walk along the river'),
 ('into / out of', 'movement', 'إلى داخل / إلى خارج', 'go into the room / get out of the car'),
 ('onto', 'movement', 'إلى أعلى سطح', 'jump onto the table'),
 ('towards', 'movement', 'نحو', 'walk towards the sea'),
 ('past', 'movement', 'مروراً بـ', 'walk past the bank'),
 ('with', 'other', 'مع / باستخدام', 'cut it with a knife'),
 ('without', 'other', 'بدون', 'tea without sugar'),
 ('about', 'other', 'عن / حوالي', 'a book about Egypt / about 50 people'),
 ('like', 'other', 'مثل', 'He looks like his father.'),
]

# phrasal verbs pulled from vocab topics
phr = []
for n in range(13):
    p = os.path.join(ROOT, 'vocab', f'L{n}.txt'); cur = None
    for line in open(p, encoding='utf8'):
        line = line.strip()
        if line.startswith('## '): cur = line[3:].split('|')[0].strip(); continue
        if cur and cur.startswith('phrasal') and '|' in line:
            w, a, e = [x.strip() for x in line.split('|')[:3]]
            phr.append({'w': w, 'ar': a, 'ex': e, 'lv': n})

data = {
 'irregular': [{'b': b, 'p': pa, 'pp': pp, 'ar': ar, 'pat': pat} for b, pa, pp, ar, pat in irr],
 'confusing': [{'t': t, 'rule': r, 'ex': e, 'q': {'q': q[0], 'o': q[1], 'a': q[2]}} for t, r, e, q in CONF],
 'mistakes': [{'wrong': w, 'right': r, 'why': y} for w, r, y in MIST],
 'prepositions': [{'p': p, 'type': t, 'ar': a, 'ex': e} for p, t, a, e in PREP],
 'phrasal': phr,
}
json.dump(data, open(os.path.join(ROOT, 'bank.json'), 'w', encoding='utf8'), ensure_ascii=False)
print({k: len(v) for k, v in data.items()})
