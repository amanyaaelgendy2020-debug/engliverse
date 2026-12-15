# EngliVerse — منصة تعلم الإنجليزية (GitHub Pages + Supabase)

منصة كاملة لتعلم الإنجليزية من المستوى 0 لحد 12 + أكاديمية IELTS + مدرّس ذكاء اصطناعي + لوحة تحكم بتحليلات كاملة.

## البنية
```
docs/                      ← الواجهة (بتتنشر على GitHub Pages)
  index.html               ← منصة الطالب
  admin.html               ← لوحة التحكم
  config.js                ← رابط Supabase والمفتاح العام
supabase/
  migrations/…_init.sql    ← الجداول + الحماية (RLS) + الإعدادات
  functions/api/           ← الخادم (Edge Function)
    index.ts · core.js · content.js (المنهج)
```
- **الأمان:** كل الجداول مقفولة (RLS)، والمتصفح ما بيلمسهاش. كل حاجة بتعدّي على الـ Edge Function. مفتاح الذكاء الاصطناعي متخزّن في جدول `secrets` المقفول.
- **تسجيل الدخول:** بـ Supabase Auth، وفيه تأكيد البريد واستعادة كلمة المرور.

## خطوات النشر
### 1) Supabase
1. اعمل مشروع جديد على https://supabase.com
2. افتح **SQL Editor** والصق محتوى `supabase/migrations/20261215000000_init.sql`. قبل ما تشغّله، **غيّر `admin@engliverse.com` لإيميلك** (ده إيميل المالك). وبعدين Run.
3. افتح **Edge Functions** ← Deploy a new function ← سمّها `api`، وارفع الملفات `index.ts` و `core.js` و `content.js`.
   - **مهم:** اقفل خيار **Verify JWT**.
   - أو بالـ CLI: `supabase functions deploy api --no-verify-jwt`
4. افتح **Authentication ← URL Configuration**، وحط رابط GitHub Pages في **Site URL** وفي **Redirect URLs**.
5. (اختياري) لو عايز الطالب يدخل على طول من غير ما يأكد بريده: Authentication ← Sign In / Providers ← Email ← اقفل **Confirm email**.

### 2) الواجهة
1. في `docs/config.js` حط `SUPABASE_URL` و `SUPABASE_ANON_KEY`. هتلاقيهم في Project Settings ← API، والمفتاح العام آمن إنه يبقى في المتصفح.
2. ارفع المشروع على GitHub ← Settings ← Pages ← Source: `main` / `docs`.
3. رابط المنصة: `https://USER.github.io/REPO/`، ولوحة التحكم: `…/admin.html`، أو من زرار "لوحة التحكم" جوه المنصة.

### 3) أول دخول
سجّل حساب جديد من المنصة بإيميل المالك، وهيبقى أدمن تلقائياً. من **فريق العمل والصلاحيات** تقدر تدّي أي إيميل صلاحية مساعد أو أدمن.

### 4) الذكاء الاصطناعي
لوحة التحكم ← الإعدادات ← الصق مفتاح Gemini (مجاني من https://aistudio.google.com/apikey) ← حفظ ← اختبار الاتصال.

## الصلاحيات
| | 🛡️ مساعد | 👑 أدمن |
|---|---|---|
| زرار لوحة التحكم، وكل المستويات مفتوحة | ✅ | ✅ |
| الإحصائيات والجلسات والنشاط وتصحيح المقالات والأنشطة والتصدير | ✅ | ✅ |
| إدارة المستخدمين والصلاحيات والإعدادات | — | ✅ |

## القفل
المستوى بيتفتح لما الطالب يخلّص دروس المستوى اللي قبله، أو يجيب 80٪ في اختبار التخطي، أو عن طريق اختبار تحديد المستوى. وتقدر تقفل القفل خالص من الإعدادات.

## الدخول بحساب Google
1. افتح Google Cloud Console على https://console.cloud.google.com/apis/credentials ← **Create credentials** ← **OAuth client ID** ← النوع **Web application**.
   - لو طلب منك **OAuth consent screen**: اختار External، واكتب اسم المنصة وإيميلك، وبعدين اعمل له **Publish**.
   - **Authorized JavaScript origins:** `https://amanyaaelgendy2020-debug.github.io`
   - **Authorized redirect URIs:** `https://qnbqolipiygjhtuswmze.supabase.co/auth/v1/callback`
2. انسخ **Client ID** و **Client Secret**.
3. افتح Supabase ← Authentication ← Sign In / Providers ← **Google** ← فعّله ← الصق الاتنين ← Save.
4. افتح لوحة التحكم في المنصة ← الإعدادات ← شغّل **زر الدخول بحساب Google** ← حفظ.
