# Source for connectors.json — linking & transition words
# item: (word, arabic, pattern/usage in Arabic, example, register)  register: n=neutral f=formal i=informal
import json, os

G = []
def group(id, name, ar, icon, desc, items):
    G.append({'id': id, 'name': name, 'ar': ar, 'icon': icon, 'desc': desc,
              'items': [{'w': a, 'ar': b, 'use': c, 'ex': d, 'reg': e} for a, b, c, d, e in items]})

group('add', 'Addition', 'الإضافة', '➕', 'تُستخدم لإضافة فكرة أو معلومة جديدة لنفس الاتجاه.', [
 ('and', 'و', 'تربط كلمتين أو جملتين داخل نفس الجملة', 'I like tea and coffee.', 'n'),
 ('also', 'أيضاً', 'تأتي قبل الفعل الأساسي أو بعد verb to be', 'She also speaks French.', 'n'),
 ('too', 'أيضاً', 'تأتي في آخر الجملة (في الإثبات)', 'I like football too.', 'i'),
 ('as well', 'كذلك', 'آخر الجملة — أقل رسمية', 'He plays the piano as well.', 'i'),
 ('either', 'أيضاً (نفي)', 'آخر جملة منفية', "I don't like it either.", 'n'),
 ('as well as', 'بالإضافة إلى', 'يتبعها اسم أو فعل + ing', 'She speaks Arabic as well as English.', 'n'),
 ('in addition', 'بالإضافة إلى ذلك', 'أول الجملة + فاصلة', 'In addition, the hotel has a pool.', 'f'),
 ('in addition to', 'بالإضافة إلى', 'يتبعها اسم أو V-ing', 'In addition to studying, he works.', 'f'),
 ('furthermore', 'علاوة على ذلك', 'أول الجملة + فاصلة — رسمية', 'Furthermore, the plan is cheap.', 'f'),
 ('moreover', 'فضلاً عن ذلك', 'أول الجملة + فاصلة — لإضافة حجة أقوى', 'Moreover, it saves time.', 'f'),
 ('besides', 'إلى جانب ذلك', 'أول الجملة (حجة إضافية) أو + اسم', "Besides, it's too late now.", 'i'),
 ('what is more', 'والأهم من ذلك', 'لإضافة نقطة أقوى', "What is more, it's free.", 'n'),
 ('not only ... but also', 'ليس فقط ... بل أيضاً', 'لو بدأت بها الجملة: قلب (Not only did he...)', 'She is not only clever but also kind.', 'n'),
 ('both ... and', 'كلٌ من ... و', 'لربط شيئين', 'Both Ali and Omar passed.', 'n'),
 ('additionally', 'بالإضافة', 'أول الجملة — رسمية', 'Additionally, we offer free delivery.', 'f'),
 ('likewise', 'وبالمثل', 'لإضافة فكرة مشابهة', 'Likewise, the second test was easy.', 'f'),
])

group('contrast', 'Contrast', 'التضاد والمقارنة', '↔️', 'تُستخدم لعرض فكرة عكس الفكرة السابقة.', [
 ('but', 'لكن', 'وسط الجملة تربط جملتين', "It's cheap but good.", 'n'),
 ('however', 'ومع ذلك / لكن', 'أول جملة جديدة + فاصلة، أو بين فاصلتين', "It's cheap. However, it's slow.", 'n'),
 ('although', 'على الرغم من أن', 'يتبعها جملة كاملة (فاعل + فعل)', 'Although it rained, we went out.', 'n'),
 ('even though', 'حتى ولو / رغم أن', 'أقوى من although + جملة كاملة', 'Even though he was ill, he came.', 'n'),
 ('though', 'رغم أن / مع ذلك', 'مثل although، أو آخر الجملة في الكلام', "It was hard. I enjoyed it, though.", 'i'),
 ('despite', 'بالرغم من', 'يتبعها اسم أو V-ing (بدون of!)', 'Despite the rain, we went out.', 'n'),
 ('in spite of', 'على الرغم من', 'نفس despite لكن معها of', 'In spite of being tired, she worked.', 'n'),
 ('whereas', 'في حين أن', 'لمقارنة حقيقتين متعاكستين', 'I like tea, whereas my sister likes coffee.', 'f'),
 ('while', 'بينما', 'لمقارنة شيئين (أو زمن متزامن)', 'While Ali is tall, his brother is short.', 'n'),
 ('on the other hand', 'من ناحية أخرى', 'لعرض الجانب الآخر — غالباً بعد on the one hand', 'On the other hand, it is expensive.', 'n'),
 ('on the contrary', 'على العكس تماماً', 'لنفي ما قبلها وقول العكس', "It isn't boring. On the contrary, it's exciting.", 'n'),
 ('nevertheless', 'ومع ذلك', 'أول الجملة — رسمية', 'Nevertheless, we continued.', 'f'),
 ('nonetheless', 'رغم ذلك', 'مثل nevertheless', 'The task was hard; nonetheless, we finished.', 'f'),
 ('yet', 'ومع ذلك / لكن', 'مثل but لكن فيها مفاجأة', "He's rich, yet he's unhappy.", 'n'),
 ('still', 'رغم ذلك', 'أول الجملة في الكلام', 'Still, I think you should try.', 'i'),
 ('in contrast', 'على النقيض', 'لمقارنة واضحة بين شيئين', 'In contrast, sales in the south fell.', 'f'),
 ('conversely', 'بالعكس', 'رسمية جداً', 'Conversely, prices fell.', 'f'),
 ('unlike', 'على عكس', 'يتبعها اسم', 'Unlike his brother, Omar is quiet.', 'n'),
 ('instead', 'بدلاً من ذلك', 'آخر الجملة أو أولها', "We didn't go out. We stayed home instead.", 'n'),
 ('instead of', 'بدلاً من', 'يتبعها اسم أو V-ing', 'Instead of driving, walk.', 'n'),
 ('rather than', 'بدلاً من', 'لتفضيل شيء على شيء', 'I prefer to walk rather than drive.', 'n'),
])

group('concession', 'Concession', 'الاعتراف / التنازل', '🤝', 'للاعتراف بنقطة صحيحة قبل عرض رأيك.', [
 ('admittedly', 'لا ننكر أن', 'أول الجملة', "Admittedly, it's expensive, but it's worth it.", 'f'),
 ('granted', 'مسلّم بأن', 'أول الجملة', "Granted, he made a mistake, but he apologised.", 'n'),
 ('even so', 'ومع ذلك', 'بعد الاعتراف بالنقطة', "It's risky. Even so, we should try.", 'n'),
 ('all the same', 'رغم كل شيء', 'آخر الجملة أو أولها', 'Thanks all the same.', 'i'),
 ('that said', 'ومع ذلك', 'بعد قول نقطة', 'That said, I enjoyed it.', 'n'),
 ('having said that', 'بعد ما قلت ذلك / ومع ذلك', 'بعد قول نقطة', "Having said that, it isn't perfect.", 'n'),
 ('it is true that ... but', 'صحيح أن ... لكن', 'تركيب للجدال في المقالات', 'It is true that cars are useful, but they pollute.', 'f'),
 ('while it is true that', 'في حين أنه صحيح أن', 'أول الجملة في المقال', 'While it is true that exams are stressful, they are necessary.', 'f'),
 ('regardless of', 'بغض النظر عن', 'يتبعها اسم', 'Regardless of the cost, we will do it.', 'n'),
 ('no matter how/what', 'مهما', 'يتبعها جملة', 'No matter how hard it is, keep going.', 'n'),
])

group('cause', 'Cause / Reason', 'السبب', '❓', 'لتوضيح سبب حدوث الشيء.', [
 ('because', 'لأن', 'يتبعها جملة كاملة', 'I stayed home because I was ill.', 'n'),
 ('because of', 'بسبب', 'يتبعها اسم', 'I stayed home because of the rain.', 'n'),
 ('as', 'بما أن / لأن', 'غالباً أول الجملة — السبب معروف', 'As it was late, we took a taxi.', 'n'),
 ('since', 'بما أن', 'مثل as', 'Since you are here, help me.', 'n'),
 ('due to', 'بسبب / نتيجة لـ', 'يتبعها اسم — أرسمية، وتأتي بعد be', 'The delay was due to fog.', 'f'),
 ('owing to', 'بسبب', 'يتبعها اسم — رسمية', 'Owing to bad weather, the match was cancelled.', 'f'),
 ('on account of', 'بسبب', 'يتبعها اسم — رسمية', 'He retired on account of ill health.', 'f'),
 ('thanks to', 'بفضل', 'سبب إيجابي غالباً + اسم', 'Thanks to your help, we finished.', 'n'),
 ('for', 'لأن (أدبية)', 'وسط الجملة بعد فاصلة — قديمة/أدبية', 'He was tired, for he had worked all night.', 'f'),
 ('in view of', 'في ضوء / نظراً لـ', 'يتبعها اسم', 'In view of the facts, we agree.', 'f'),
 ('seeing that', 'بما أن', 'كلامية', "Seeing that you're busy, I'll go.", 'i'),
 ('the reason why', 'السبب في', 'The reason why ... is that', 'The reason why I left is that I was bored.', 'n'),
])

group('result', 'Result / Consequence', 'النتيجة', '➡️', 'لتوضيح النتيجة التي حدثت بسبب ما قبلها.', [
 ('so', 'لذلك / فـ', 'وسط الجملة بعد فاصلة', 'It was raining, so we stayed in.', 'n'),
 ('therefore', 'لذلك / وبالتالي', 'أول الجملة + فاصلة أو وسطها — رسمية', 'He was ill. Therefore, he missed the exam.', 'f'),
 ('consequently', 'ونتيجة لذلك', 'أول الجملة — رسمية', 'Consequently, prices rose.', 'f'),
 ('as a result', 'كنتيجة', 'أول الجملة + فاصلة', 'As a result, many people lost their jobs.', 'n'),
 ('as a result of', 'نتيجة لـ', 'يتبعها اسم', 'As a result of the storm, trees fell.', 'n'),
 ('thus', 'وهكذا / بالتالي', 'رسمية جداً', 'Thus, we conclude that...', 'f'),
 ('hence', 'ومن هنا', 'رسمية جداً، أحياناً بدون فعل', 'He is from Paris, hence his accent.', 'f'),
 ('accordingly', 'وفقاً لذلك', 'رسمية', 'The rules changed; accordingly, we adapted.', 'f'),
 ('so ... that', 'جداً لدرجة أن', 'so + صفة/ظرف + that', 'It was so hot that we swam.', 'n'),
 ('such ... that', 'لدرجة أن', 'such + (a) + صفة + اسم + that', 'It was such a hot day that we swam.', 'n'),
 ('that is why', 'لهذا السبب', 'أول الجملة', "That is why I'm late.", 'n'),
 ('for this reason', 'لهذا السبب', 'أول الجملة', 'For this reason, we must act now.', 'f'),
])

group('purpose', 'Purpose', 'الغرض / الهدف', '🎯', 'لتوضيح الهدف من الفعل.', [
 ('to', 'لكي', 'to + فعل مصدر', 'I went to the shop to buy bread.', 'n'),
 ('in order to', 'من أجل أن', 'in order to + مصدر — أرسمية', 'He studies hard in order to pass.', 'f'),
 ('so as to', 'لكي', 'so as to + مصدر', 'Leave early so as to avoid traffic.', 'f'),
 ('in order not to / so as not to', 'لكي لا', 'نفي الغرض', 'Speak quietly so as not to wake her.', 'f'),
 ('so that', 'لكي / حتى', 'يتبعها جملة غالباً بها can/could/will/would', 'I saved money so that I could travel.', 'n'),
 ('in order that', 'لكي', 'مثل so that — رسمية', 'We left early in order that we might arrive on time.', 'f'),
 ('for', 'لـ / من أجل', 'for + اسم (وليس فعل!)', 'I went to the shop for some bread.', 'n'),
 ('in case', 'تحسباً لـ / احتياطاً', 'يتبعها جملة مضارع — احتياط وليس شرط', 'Take an umbrella in case it rains.', 'n'),
 ('for fear that / lest', 'خشية أن', 'رسمية/أدبية', 'He whispered lest she hear him.', 'f'),
 ('with a view to', 'بهدف', 'يتبعها V-ing — رسمية', 'He bought land with a view to building a house.', 'f'),
])

group('example', 'Giving Examples', 'إعطاء أمثلة', '💡', 'لتقديم مثال يوضح الفكرة.', [
 ('for example', 'على سبيل المثال', 'أول أو وسط الجملة بين فواصل', 'Some fruits, for example oranges, are rich in vitamin C.', 'n'),
 ('for instance', 'على سبيل المثال', 'مثل for example', 'For instance, Japan has an ageing population.', 'n'),
 ('such as', 'مثل', 'يتبعها اسم (أمثلة داخل الجملة)', 'Sports such as tennis are popular.', 'n'),
 ('like', 'مثل', 'كلامية — مثل such as', 'I love fruits like mango.', 'i'),
 ('e.g.', 'مثلاً', 'اختصار مكتوب', 'Citrus fruits (e.g. lemons).', 'f'),
 ('namely', 'وهي / أي', 'لتحديد الأشياء بالضبط', 'Two students, namely Ali and Sara, won.', 'f'),
 ('to illustrate', 'للتوضيح', 'أول الجملة', 'To illustrate, consider this case.', 'f'),
 ('a case in point', 'خير مثال', 'Japan is a case in point.', 'Japan is a case in point.', 'f'),
 ('particularly / in particular', 'خصوصاً / بالأخص', 'للتركيز على مثال', 'I love sport, in particular football.', 'n'),
 ('especially', 'خاصةً', 'قبل الكلمة المقصودة', 'I like fruit, especially mango.', 'n'),
 ('including', 'بما في ذلك', 'يتبعها اسم', 'Ten people, including two children, were hurt.', 'n'),
])

group('sequence', 'Sequence / Order', 'الترتيب والتسلسل', '🔢', 'لترتيب الأفكار أو الخطوات.', [
 ('first / firstly', 'أولاً', 'أول الجملة', 'First, wash your hands.', 'n'),
 ('first of all', 'أولاً وقبل كل شيء', 'أول نقطة', 'First of all, thank you for coming.', 'n'),
 ('to begin with', 'في البداية / بادئ ذي بدء', 'أول نقطة', 'To begin with, it is too expensive.', 'n'),
 ('second / secondly', 'ثانياً', 'النقطة الثانية', 'Secondly, it is too far.', 'n'),
 ('third / thirdly', 'ثالثاً', 'النقطة الثالثة', 'Thirdly, it is dangerous.', 'n'),
 ('next', 'بعد ذلك / التالي', 'في الخطوات', 'Next, add the eggs.', 'n'),
 ('then', 'ثم', 'في الخطوات والقصص', 'Then, mix well.', 'n'),
 ('after that', 'بعد ذلك', 'أول الجملة', 'After that, we went home.', 'n'),
 ('finally', 'أخيراً', 'آخر خطوة أو آخر نقطة', 'Finally, serve hot.', 'n'),
 ('lastly', 'أخيراً', 'آخر نقطة في قائمة', 'Lastly, I would like to thank my parents.', 'n'),
 ('last but not least', 'وأخيراً وليس آخراً', 'آخر نقطة مهمة', 'Last but not least, thanks to my team.', 'n'),
 ('in the first place', 'في المقام الأول', 'أول حجة', "In the first place, we can't afford it.", 'n'),
 ('subsequently', 'لاحقاً / فيما بعد', 'رسمية', 'He was subsequently promoted.', 'f'),
 ('previously', 'سابقاً', 'للإشارة لما قبل', 'Previously, he worked in a bank.', 'n'),
])

group('time', 'Time', 'الزمن', '⏱️', 'لربط الأحداث زمنياً.', [
 ('when', 'عندما', 'يتبعها جملة', 'When I arrived, he left.', 'n'),
 ('while', 'بينما / أثناء ما', 'غالباً مع المستمر', 'While I was cooking, the phone rang.', 'n'),
 ('as', 'بينما / في أثناء', 'حدثان في نفس الوقت', 'As I was leaving, it started to rain.', 'n'),
 ('during', 'أثناء / خلال', 'يتبعها اسم (وليس جملة)', 'I slept during the film.', 'n'),
 ('meanwhile', 'في هذه الأثناء', 'أول الجملة', 'Meanwhile, Sara was cooking.', 'n'),
 ('before', 'قبل', 'اسم أو جملة أو V-ing', 'Before leaving, lock the door.', 'n'),
 ('after', 'بعد', 'اسم أو جملة أو V-ing', 'After eating, we walked.', 'n'),
 ('afterwards', 'بعدها', 'ظرف — آخر أو أول الجملة (بدون مفعول)', 'We ate and walked afterwards.', 'n'),
 ('as soon as', 'بمجرد أن', 'مضارع بسيط للمستقبل', "Call me as soon as you arrive.", 'n'),
 ('until / till', 'حتى', 'حتى نقطة زمنية', 'Wait until I come.', 'n'),
 ('by the time', 'بحلول الوقت الذي', 'غالباً مع التام', 'By the time we arrived, the film had started.', 'n'),
 ('once', 'بمجرد أن', 'مثل as soon as', 'Once you finish, you can go.', 'n'),
 ('since', 'منذ', 'نقطة بداية + المضارع التام', "I've lived here since 2010.", 'n'),
 ('whenever', 'كلما / في أي وقت', 'يتبعها جملة', 'Call me whenever you need help.', 'n'),
 ('eventually', 'في النهاية (بعد وقت/صعوبة)', 'ظرف', 'He eventually agreed.', 'n'),
 ('at last', 'أخيراً (بعد طول انتظار)', 'تعبير عن الارتياح', 'At last, the bus came!', 'n'),
 ('in the meantime', 'في غضون ذلك', 'بين حدثين', "In the meantime, wait here.", 'n'),
 ('simultaneously', 'في الوقت نفسه', 'رسمية', 'Both events happened simultaneously.', 'f'),
])

group('condition', 'Condition', 'الشرط', '🔀', 'لربط شرط بنتيجته.', [
 ('if', 'إذا / لو', 'جملة الشرط', 'If it rains, we will stay home.', 'n'),
 ('unless', 'إلا إذا / ما لم', '= if not (لا تستخدم not معها)', "You won't pass unless you study.", 'n'),
 ('provided (that) / providing', 'بشرط أن', 'شرط قوي', 'You can go provided that you finish first.', 'n'),
 ('as long as', 'طالما / بشرط', 'شرط', "You can stay as long as you're quiet.", 'n'),
 ('on condition that', 'على شرط أن', 'رسمية', 'He agreed on condition that he was paid.', 'f'),
 ('in case of', 'في حالة', 'يتبعها اسم', 'In case of fire, use the stairs.', 'f'),
 ('otherwise', 'وإلا', 'نتيجة عدم تنفيذ الشرط', 'Hurry, otherwise we will be late.', 'n'),
 ('or else', 'وإلا', 'كلامية', 'Be quiet, or else!', 'i'),
 ('even if', 'حتى لو', 'الشرط لن يغير النتيجة', "I'll go even if it rains.", 'n'),
 ('whether ... or not', 'سواء ... أم لا', 'الاحتمالين', "I'll go whether it rains or not.", 'n'),
 ('suppose / supposing', 'افترض أن', 'افتراض', 'Suppose you won the lottery, what would you do?', 'n'),
 ('assuming that', 'بافتراض أن', 'افتراض منطقي', 'Assuming that he agrees, we start Monday.', 'f'),
])

group('compare', 'Similarity', 'التشابه', '🟰', 'لتوضيح أن شيئين متشابهين.', [
 ('similarly', 'بالمثل', 'أول الجملة', 'Similarly, prices in Alex rose.', 'f'),
 ('likewise', 'وكذلك', 'أول الجملة', 'Likewise, the students agreed.', 'f'),
 ('in the same way', 'بنفس الطريقة', 'أول الجملة', 'In the same way, plants need light.', 'n'),
 ('equally', 'بالمثل / بالقدر نفسه', 'أول الجملة', 'Equally, we must consider the costs.', 'f'),
 ('just as', 'تماماً كما', 'يتبعها جملة', 'Just as plants need water, children need love.', 'n'),
 ('as ... as', 'بنفس درجة', 'as + صفة + as', 'He is as tall as his father.', 'n'),
 ('like', 'مثل', 'يتبعها اسم', 'She sings like a bird.', 'n'),
 ('as', 'كـ / بصفته / كما', 'as + وظيفة، أو as + جملة', 'Do as I say. He works as a doctor.', 'n'),
 ('correspondingly', 'وبالتوافق', 'رسمية جداً', 'Costs rose and prices rose correspondingly.', 'f'),
])

group('emphasis', 'Emphasis', 'التأكيد', '❗', 'للتأكيد على فكرة.', [
 ('indeed', 'في الواقع / حقاً', 'للتأكيد وتقوية ما سبق', 'It was, indeed, a great success.', 'f'),
 ('in fact', 'في الحقيقة', 'لتقديم معلومة أقوى أو مفاجئة', "In fact, he's the best player.", 'n'),
 ('actually', 'في الواقع', 'لتصحيح أو لمعلومة مفاجئة', "Actually, I'm not a teacher.", 'i'),
 ('above all', 'وفوق كل شيء', 'لأهم نقطة', 'Above all, be honest.', 'n'),
 ('especially', 'خاصةً', 'تأكيد على عنصر', 'Especially in summer.', 'n'),
 ('clearly / obviously', 'من الواضح', 'تأكيد', 'Clearly, we need more time.', 'n'),
 ('undoubtedly', 'بلا شك', 'تأكيد قوي', 'This is undoubtedly the best way.', 'f'),
 ('certainly', 'بالتأكيد', 'تأكيد', 'She certainly knows a lot.', 'n'),
 ('it should be noted that', 'تجدر الإشارة إلى أن', 'كتابة أكاديمية', 'It should be noted that the data is old.', 'f'),
 ('notably', 'ولا سيما', 'لإبراز مثال', 'Many countries, notably Japan, agreed.', 'f'),
 ('significantly', 'والأهم', 'لتأكيد أهمية نقطة', 'Significantly, nobody objected.', 'f'),
])

group('clarify', 'Clarifying / Rephrasing', 'التوضيح وإعادة الصياغة', '🔍', 'لشرح الفكرة بطريقة أخرى.', [
 ('in other words', 'بعبارة أخرى', 'إعادة صياغة', 'In other words, we failed.', 'n'),
 ('that is (i.e.)', 'أي / يعني', 'توضيح دقيق', 'Children, that is people under 18, pay less.', 'f'),
 ('to put it another way', 'بطريقة أخرى', 'إعادة صياغة', 'To put it another way, it is too risky.', 'n'),
 ('to put it simply', 'ببساطة', 'تبسيط', 'To put it simply, we have no money.', 'n'),
 ('namely', 'أي / وهو', 'تحديد', 'One problem, namely cost, remains.', 'f'),
 ('this means that', 'هذا يعني أن', 'شرح النتيجة', 'This means that prices will rise.', 'n'),
 ('or rather', 'أو بالأحرى', 'تصحيح ذاتي', "He's French, or rather Belgian.", 'n'),
])

group('summary', 'Summary / Conclusion', 'التلخيص والختام', '🏁', 'لتلخيص الأفكار أو إنهاء الكلام/المقال.', [
 ('in conclusion', 'في الختام', 'أول فقرة الخاتمة', 'In conclusion, both views have merit.', 'f'),
 ('to conclude', 'ختاماً', 'أول الخاتمة', 'To conclude, I believe it is beneficial.', 'f'),
 ('to sum up', 'باختصار / للتلخيص', 'تلخيص', 'To sum up, there are three main causes.', 'n'),
 ('in summary', 'باختصار', 'تلخيص رسمي', 'In summary, the results were positive.', 'f'),
 ('in short', 'باختصار', 'جملة قصيرة تلخص', "In short, it's a disaster.", 'n'),
 ('in brief', 'باختصار', 'تلخيص', 'In brief, we need more staff.', 'n'),
 ('all in all', 'إجمالاً', 'تقييم عام', 'All in all, it was a good day.', 'n'),
 ('overall', 'بشكل عام', 'تقييم عام', 'Overall, the trend is upward.', 'n'),
 ('on the whole', 'إجمالاً', 'تقييم عام', 'On the whole, I agree.', 'n'),
 ('to summarise', 'للتلخيص', 'تلخيص', 'To summarise, ...', 'f'),
 ('in a nutshell', 'باختصار شديد', 'كلامية', "In a nutshell, it's too expensive.", 'i'),
 ('all things considered', 'مع أخذ كل شيء في الاعتبار', 'حكم نهائي', 'All things considered, it was worth it.', 'n'),
])

group('opinion', 'Giving Opinions', 'التعبير عن الرأي', '🗨️', 'لتقديم رأيك في الكلام أو المقال.', [
 ('in my opinion', 'في رأيي', 'أول الجملة', 'In my opinion, school uniforms are useful.', 'n'),
 ('in my view', 'من وجهة نظري', 'أول الجملة', 'In my view, it is unfair.', 'f'),
 ('personally', 'شخصياً', 'أول الجملة', 'Personally, I prefer tea.', 'n'),
 ('I believe / I think', 'أعتقد', 'أول الجملة', 'I believe that education is key.', 'n'),
 ('from my point of view', 'من وجهة نظري', 'أول الجملة', 'From my point of view, it is a mistake.', 'n'),
 ('as far as I am concerned', 'فيما يخصني', 'أول الجملة', 'As far as I am concerned, it is fine.', 'n'),
 ('it seems to me that', 'يبدو لي أن', 'رأي مهذب', 'It seems to me that he is right.', 'n'),
 ('I am convinced that', 'أنا مقتنع بأن', 'رأي قوي', 'I am convinced that we can win.', 'n'),
 ('it is my belief that', 'أعتقد بأن', 'رسمية', 'It is my belief that change is needed.', 'f'),
 ('to my mind', 'في رأيي', 'أول الجملة', 'To my mind, it is the best option.', 'n'),
])

group('place', 'Place / Reference', 'المكان والإشارة', '📍', 'لربط الأفكار بمكان أو موضوع.', [
 ('where', 'حيث', 'مكان', 'This is the house where I was born.', 'n'),
 ('wherever', 'أينما', 'أي مكان', 'Sit wherever you like.', 'n'),
 ('regarding', 'بخصوص', 'يتبعها اسم', 'Regarding your question, ...', 'f'),
 ('with regard to', 'فيما يتعلق بـ', 'يتبعها اسم', 'With regard to cost, it is cheap.', 'f'),
 ('as for', 'أما بالنسبة لـ', 'تحويل الموضوع', "As for me, I'm staying.", 'n'),
 ('concerning', 'بشأن', 'يتبعها اسم', 'I have a question concerning the exam.', 'f'),
 ('in terms of', 'من حيث', 'يتبعها اسم', 'In terms of price, it is the best.', 'n'),
 ('in relation to', 'فيما يتعلق بـ', 'رسمية', 'In relation to health, ...', 'f'),
])

# ---------------- comparisons -------------
C = []
def cmp(id, title, items, tip, quiz):
    C.append({'id': id, 'title': title, 'items': [{'w': a, 'rule': b, 'ex': c} for a, b, c in items], 'tip': tip,
              'quiz': [{'q': q, 'o': o, 'a': a, 'why': w} for q, o, a, w in quiz]})

cmp('although-despite', 'although / even though vs despite / in spite of vs however', [
 ('although / even though', 'يتبعها جملة كاملة (فاعل + فعل). even though أقوى.', 'Although it was cold, we swam.'),
 ('despite / in spite of', 'يتبعها اسم أو V-ing أو the fact that + جملة. لا تقل despite of ❌', 'Despite the cold, we swam. / Despite being cold, ...'),
 ('however', 'ظرف ربط: في أول جملة جديدة بعده فاصلة، ويربط جملتين منفصلتين.', 'It was cold. However, we swam.'),
 ('but', 'أداة ربط وسط جملة واحدة.', 'It was cold, but we swam.'),
], 'السر: بعدها جملة؟ although. بعدها اسم؟ despite. بداية جملة جديدة؟ however.', [
 ('___ the rain, the match continued.', ['Although', 'Despite', 'However'], 1, 'the rain اسم ← despite'),
 ('___ it was raining, the match continued.', ['Although', 'Despite', 'In spite of'], 0, 'بعدها جملة كاملة ← although'),
 ('The car is old. ___, it runs well.', ['Although', 'Despite', 'However'], 2, 'بداية جملة جديدة + فاصلة ← however'),
 ('In spite ___ being tired, he worked.', ['of', 'that', 'to'], 0, 'in spite of + V-ing'),
 ('Despite ___ he was ill, he came.', ['of', 'the fact that', 'that'], 1, 'despite the fact that + جملة'),
 ('He failed, ___ he studied hard.', ['despite', 'even though', 'however'], 1, 'جملة كاملة + معنى قوي ← even though'),
])

cmp('because-due', 'because vs because of vs due to vs owing to vs as/since', [
 ('because', '+ جملة كاملة', 'I was late because the bus broke down.'),
 ('because of', '+ اسم', 'I was late because of the traffic.'),
 ('due to', '+ اسم. تأتي غالباً بعد be: The delay was due to... (أرسمية)', 'The delay was due to bad weather.'),
 ('owing to', '+ اسم — رسمية، غالباً أول الجملة', 'Owing to the strike, flights were cancelled.'),
 ('as / since', '+ جملة، غالباً في أول الجملة، والسبب معروف للمستمع', 'As it was late, we went home.'),
], 'لو بعدها فعل وفاعل ← because / as / since. لو بعدها اسم ← because of / due to / owing to.', [
 ('We stayed in ___ the storm.', ['because', 'because of', 'since'], 1, 'the storm اسم'),
 ('We stayed in ___ it was stormy.', ['because', 'because of', 'due to'], 0, 'جملة كاملة'),
 ('The cancellation was ___ a technical fault.', ['because', 'due to', 'as'], 1, 'be + due to + اسم'),
 ('___ you are here, can you help me?', ['Because of', 'Since', 'Due to'], 1, 'أول الجملة + جملة + سبب معروف'),
 ('___ heavy snow, the school was closed.', ['Owing to', 'Because', 'As'], 0, 'اسم + رسمية'),
])

cmp('so-therefore', 'so vs therefore vs so that vs such ... that', [
 ('so (نتيجة)', 'وسط الجملة تربط سبب بنتيجة', 'I was hungry, so I ate.'),
 ('therefore / consequently', 'نتيجة — أرسمية، بداية جملة أو بعد فاصلة منقوطة', 'He was ill; therefore, he stayed home.'),
 ('so that (غرض)', 'هدف وليس نتيجة! غالباً + can/could/will', 'I left early so that I could catch the bus.'),
 ('so + adj + that', 'درجة: جداً لدرجة', 'It was so hot that I couldn\'t sleep.'),
 ('such (a) + adj + noun + that', 'درجة مع اسم', 'It was such a hot night that I couldn\'t sleep.'),
], 'so = النتيجة | so that = الهدف | so + صفة | such + اسم.', [
 ('I was tired, ___ I went to bed.', ['so', 'so that', 'such'], 0, 'نتيجة ← so'),
 ('I went to bed early ___ I could wake up early.', ['so', 'so that', 'therefore'], 1, 'هدف ← so that'),
 ('It was ___ a good film that I watched it twice.', ['so', 'such', 'very'], 1, 'a good film اسم ← such'),
 ('The film was ___ good that I watched it twice.', ['so', 'such', 'such a'], 0, 'صفة فقط ← so'),
 ('Prices rose. ___, sales fell.', ['So that', 'Consequently', 'Such'], 1, 'نتيجة رسمية بداية جملة'),
])

cmp('while-whereas', 'while vs whereas vs during vs meanwhile', [
 ('while (زمن)', 'أثناء ما — يتبعها جملة غالباً بالمستمر', 'While I was reading, she called.'),
 ('while (تضاد)', 'بينما — مقارنة', 'While I like tea, she likes coffee.'),
 ('whereas', 'تضاد فقط (مش زمن) — أرسمية', 'Ali is tall, whereas Omar is short.'),
 ('during', 'أثناء + اسم (مش جملة)', 'I slept during the lesson.'),
 ('meanwhile', 'في نفس الوقت — ظرف أول الجملة', 'I cooked. Meanwhile, she cleaned.'),
], 'during + اسم ، while + جملة ، whereas للمقارنة فقط.', [
 ('I fell asleep ___ the film.', ['while', 'during', 'whereas'], 1, 'the film اسم'),
 ('I fell asleep ___ I was watching the film.', ['during', 'while', 'meanwhile'], 1, 'جملة + زمن'),
 ('Egypt is hot, ___ Norway is cold.', ['during', 'whereas', 'meanwhile'], 1, 'مقارنة'),
 ('Mum was cooking. ___, Dad was cleaning.', ['During', 'Whereas', 'Meanwhile'], 2, 'نفس الوقت + بداية جملة'),
])

cmp('then-after', 'then vs after vs afterwards vs after that', [
 ('then', 'ثم — للخطوات المتتالية', 'I ate, then I slept.'),
 ('after', 'حرف جر/أداة: بعدها اسم أو جملة أو V-ing', 'After lunch, I slept. / After I ate, I slept.'),
 ('afterwards', 'ظرف (بعدها) — مفيش بعده حاجة', 'We ate and went for a walk afterwards.'),
 ('after that', 'بعد ذلك — بداية جملة', 'We ate. After that, we walked.'),
], 'لا تقل: After, we walked ❌ — قل: Afterwards / After that, we walked ✅', [
 ('We had dinner. ___, we watched TV.', ['After', 'Afterwards', 'During'], 1, 'after وحدها لا تأتي ظرفاً في بداية الجملة'),
 ('___ finishing work, he went home.', ['After', 'Afterwards', 'Then'], 0, 'after + V-ing'),
 ('Mix the flour, ___ add the eggs.', ['after', 'then', 'afterwards that'], 1, 'خطوات متتالية'),
])

cmp('also-too', 'also vs too vs as well vs either', [
 ('also', 'قبل الفعل الأساسي / بعد be — أكثر رسمية', 'She also plays the piano.'),
 ('too / as well', 'آخر الجملة — كلامية', 'She plays the piano too.'),
 ('either', 'أيضاً في النفي — آخر الجملة', "I don't like it either."),
 ('neither / nor', 'ولا أنا — للرد على نفي: Neither do I / Nor can I', '"I can\'t swim." "Neither can I."'),
], 'في النفي لا تستخدم too — استخدم either.', [
 ("I don't eat meat ___.", ['too', 'also', 'either'], 2, 'نفي ← either'),
 ('She ___ speaks German.', ['also', 'too', 'either'], 0, 'قبل الفعل ← also'),
 ('"I love pizza." "Me ___!"', ['too', 'either', 'neither'], 0, 'إثبات كلامي'),
 ('"I don\'t like exams." "___ do I."', ['So', 'Neither', 'Too'], 1, 'رد على نفي'),
])

cmp('if-unless', 'if vs unless vs in case vs as long as', [
 ('if', 'شرط', 'If you study, you will pass.'),
 ('unless', '= if ... not — لا تضع not بعدها', 'You will fail unless you study.'),
 ('in case', 'احتياطاً — نفعل الشيء الآن قبل أن يحدث', 'Take a coat in case it gets cold.'),
 ('as long as / provided that', 'بشرط أن', 'You can borrow it as long as you return it.'),
], 'if it rains, take an umbrella = خده لما تمطر. in case it rains = خده دلوقتي احتياطي.', [
 ("We'll go to the beach ___ it rains.", ['if', 'unless', 'in case'], 1, '= if it doesn\'t rain'),
 ('Take some money ___ you need a taxi.', ['unless', 'in case', 'as long as'], 1, 'احتياط'),
 ("You can go out ___ you're home by 10.", ['unless', 'in case', 'as long as'], 2, 'شرط'),
 ("___ you don't hurry, you'll miss the bus.", ['If', 'Unless', 'In case'], 0, 'فيها not بالفعل ← if'),
])

cmp('for-since-ago', 'for vs since vs ago vs during', [
 ('for', 'مدة زمنية', "I've lived here for ten years."),
 ('since', 'نقطة البداية', "I've lived here since 2015."),
 ('ago', 'منذ (من الآن للخلف) مع الماضي البسيط', 'I moved here ten years ago.'),
 ('during', 'خلال فترة (متى؟)', 'I visited Rome during the summer.'),
], 'for + مدة | since + بداية | ago + ماضي بسيط.', [
 ("I've known her ___ 2019.", ['for', 'since', 'ago'], 1, 'نقطة بداية'),
 ("I've known her ___ five years.", ['for', 'since', 'ago'], 0, 'مدة'),
 ('I met her five years ___.', ['for', 'since', 'ago'], 2, 'ماضي بسيط'),
])

cmp('example', 'for example vs such as vs like vs e.g. vs namely', [
 ('for example / for instance', 'جملة كاملة بعدها غالباً — أول الجملة أو بين فاصلتين', 'Many sports are popular. For example, football is loved worldwide.'),
 ('such as', 'قائمة أسماء داخل الجملة', 'I like sports such as football and tennis.'),
 ('like', 'زي such as — كلامية', 'Sports like football are fun.'),
 ('namely', 'تحديد كل العناصر بالضبط (مش أمثلة)', 'Two countries, namely Egypt and Jordan, signed.'),
], 'such as أمثلة (القائمة ناقصة) — namely تحديد (القائمة كاملة).', [
 ('I enjoy water sports, ___ swimming and diving.', ['for example', 'such as', 'namely'], 1, 'قائمة أسماء داخل الجملة'),
 ('There are three primary colours, ___ red, blue and yellow.', ['such as', 'namely', 'like'], 1, 'كل العناصر بالضبط'),
 ('Some animals are endangered. ___, the panda is at risk.', ['Such as', 'For example', 'Namely'], 1, 'جملة جديدة'),
])

cmp('purpose', 'to vs in order to vs so that vs for', [
 ('to / in order to / so as to', '+ مصدر (فعل)', 'I went to Cairo to see my friend.'),
 ('so that', '+ جملة (غالباً مع can/could)', 'I went early so that I could get a seat.'),
 ('for', '+ اسم فقط — لا تقل for to ❌ أو for + فعل ❌', 'I went to the shop for milk.'),
], 'خطأ شائع: I came here for study ❌ → I came here to study ✅', [
 ('I came to Egypt ___ study Arabic.', ['for', 'to', 'so that'], 1, 'فعل ← to'),
 ('I went to the bakery ___ some bread.', ['for', 'to', 'so that'], 0, 'اسم ← for'),
 ('Speak slowly ___ everyone can understand.', ['to', 'for', 'so that'], 2, 'جملة ← so that'),
])

cmp('besides-except', 'besides vs except vs apart from', [
 ('besides', 'بالإضافة إلى (يضيف)', 'Besides English, he speaks French. (يتكلم الاثنين)'),
 ('except (for)', 'ما عدا (يستثني)', 'Everyone came except Ali. (علي لم يأتِ)'),
 ('apart from', 'تحمل المعنيين حسب السياق', 'Apart from Ali, everyone came. / Apart from English, he speaks French.'),
], 'besides = + ، except = − .', [
 ('___ maths, I also study physics.', ['Besides', 'Except', 'Instead'], 0, 'إضافة'),
 ('I like all vegetables ___ onions.', ['besides', 'except', 'as well as'], 1, 'استثناء'),
])

cmp('in-the-end', 'in the end vs at the end vs finally vs at last', [
 ('in the end', 'في النهاية = بعد كل الأحداث/التردد', 'In the end, we decided to stay.'),
 ('at the end (of)', 'عند نهاية شيء محدد (مكان/زمان)', 'At the end of the film, she cries.'),
 ('finally', 'أخيراً — آخر خطوة أو بعد انتظار', 'Finally, add salt.'),
 ('at last', 'أخيراً! (ارتياح بعد انتظار طويل)', 'At last, you\'re here!'),
], 'at the end + of + شيء — in the end وحدها.', [
 ('Turn left ___ the street.', ['in the end of', 'at the end of', 'at last'], 1, 'نهاية شيء محدد'),
 ('We argued for hours, but ___ we agreed.', ['at the end', 'in the end', 'at last of'], 1, 'بعد كل الأحداث'),
 ('___! The exams are over!', ['At last', 'In the end', 'At the end'], 0, 'ارتياح'),
])

# ---------------- mixed quiz -------------
Q = [
 ('She is rich. ___, she is not happy.', ['However', 'Although', 'Despite'], 0),
 ('___ his age, he runs every day.', ['Although', 'Despite', 'However'], 1),
 ('I studied hard; ___, I passed easily.', ['however', 'therefore', 'although'], 1),
 ('The flight was cancelled ___ fog.', ['because', 'due to', 'so'], 1),
 ('I will help you ___ you help me.', ['provided that', 'in case', 'unless'], 0),
 ('___, I would like to thank my parents.', ['In addition to', 'Last but not least', 'Despite'], 1),
 ('Some countries, ___ Japan, have an ageing population.', ['such as', 'namely of', 'for'], 0),
 ('He saved money ___ he could buy a car.', ['so that', 'so', 'such'], 0),
 ('I like tea, ___ my sister prefers coffee.', ['whereas', 'during', 'because'], 0),
 ('___ I was walking home, I saw an accident.', ['During', 'While', 'Meanwhile'], 1),
 ('___ conclusion, technology has more benefits than drawbacks.', ['At', 'In', 'On'], 1),
 ('The film was boring. ___, the acting was excellent.', ['Moreover', 'On the other hand', 'Therefore'], 1),
 ('He is not only clever ___ hard-working.', ['and also', 'but also', 'as well'], 1),
 ("Take your phone ___ you get lost.", ['if', 'in case', 'unless'], 1),
 ('The company lost money. ___, many workers were fired.', ['As a result', 'Despite', 'Whereas'], 0),
 ('Exercise is good for your body. ___, it improves your mood.', ['However', 'Furthermore', 'Instead'], 1),
 ("You can't enter ___ you have a ticket.", ['if', 'unless', 'as long as'], 1),
 ('___ being late, he was not punished.', ['Although', 'In spite of', 'Because'], 1),
 ('It was ___ an interesting book that I read it in one day.', ['so', 'such', 'too'], 1),
 ('She did not call. ___, she sent a message.', ['Instead', 'Instead of', 'Rather'], 0),
 ('___ it is true that cars are convenient, they cause pollution.', ['While', 'During', 'Despite'], 0),
 ('First, boil the water. ___, add the pasta.', ['After', 'Next', 'Afterwards that'], 1),
 ('He was born in Paris, ___ his excellent French.', ['hence', 'despite', 'whereas'], 0),
 ('I agree with you to some extent. ___, I think there are other factors.', ['That said', 'In addition', 'Hence'], 0),
 ('___ my opinion, homework should be limited.', ['On', 'In', 'At'], 1),
]

data = {'groups': G, 'compare': C, 'quiz': [{'q': q, 'o': o, 'a': a} for q, o, a in Q]}
out = os.path.join(os.path.dirname(__file__), 'connectors.json')
json.dump(data, open(out, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print('groups', len(G), 'items', sum(len(g['items']) for g in G), 'compare', len(C), 'cmp-quiz', sum(len(c['quiz']) for c in C), 'quiz', len(Q))
