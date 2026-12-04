# خط الأساس التقني لمنصة ALABQRI

- **تاريخ الفحص:** 5 ديسمبر 2026
- **المصدر الأساسي:** GitHub `alabqry55/alabqri`
- **الفرع المرجعي:** `main`
- **Commit المرجعي كما ظهر في الفحص السابق:** `cc85cef29ef0d7e6f6c7e55b05d1c6736bf275e2`
- **حدود الفحص:** قراءة ملفات GitHub وبيانات Pull Requests ونتائج GitHub Actions. لم يتم الاتصال بحساب Cloudflare أو قواعد D1 الحية.

## 1. مؤشرات المصدر

| العنصر | النتيجة | الدليل |
|---|---|---|
| `index.html` | موجود | GitHub main |
| GA4 | كود gtag موجود بالمعرّف `G-TFXGG1WMZN` | أسطر 25–30 من index.html |
| Google Tag Manager | لم يظهر GTM container في الفحص | بحث داخل index.html |
| Bing verification meta | موجود | `msvalidate.01` |
| Canonical | يشير إلى الصفحة الرئيسية | `https://alabqri.pages.dev/` |
| Organization JSON-LD | موجود | `application/ld+json` |
| robots.txt | موجود ويشير إلى sitemap | GitHub main |
| sitemap.xml | موجود ويحتوي 9 روابط | GitHub main |
| إعداد Wrangler في الجذر | لم يُعثر على `wrangler.toml` أو `wrangler.json[c]` بالمسارات المفحوصة | GitHub main |

وجود كود GA4 لا يثبت وصول البيانات إلى الخاصية أو اكتمال قياس الأحداث. يلزم تحقق Realtime وتقارير الأحداث من حساب GA4 أو تصدير بياناته.

## 2. sitemap

يحتوي sitemap الحالي على تسعة مسارات:
- الصفحة الرئيسية.
- verification.html وverify-certificate.html.
- official-accounts.html.
- privacy-policy.html.
- terms-of-use.html.
- certificate-policy.html.
- disclaimer.html.
- documentation.html.

لا تظهر فيه روابط مقالات منشورة أو صفحات محتوى مستقلة. يلزم التحقق مما إذا كانت المقالات تُعرض داخل الصفحة الرئيسية فقط أو لها صفحات عامة مستقلة، ثم توليد sitemap يناسب بنية الروابط الفعلية.

## 3. تصنيفات المكتبة

وجدت في `functions/api/articles.js` على main مجموعة من سبع قيم قديمة:
- القرآن الكريم وعلومه
- الحديث الشريف وعلومه
- التنمية البشرية
- الطب التكميلي
- الأذكار والاتزان
- البحث العلمي
- موضوعات معرفية

وتعرض `assets/articles-library.js` تسميات مرئية مختلفة جزئياً، منها الذكر والاتزان الإيماني، لكنها لا تثبت تطبيق القائمة النهائية ذات الأقسام الثمانية.

في فرع `fix/alabqri-unified-article-writes-20261202` الذي فُحص:
- `functions/api/articles.js` ما زال يستخدم مجموعة القيم القديمة ذات السبعة عناصر.
- `functions/api/articles-bulk.js` لا يتضمن أسماء الأقسام الثمانية المعتمدة.
- الواجهة تعرض سبعة أقسام فعلية في القائمة التي فُحصت، مع اختلاف في التسميات.

**الحكم:** فجوة تصنيف مؤكدة في المصدر البرمجي؛ لا تُدمج تغييرات النشر قبل توحيد العقد التصنيفي.

## 4. النشر الموحد للمقالات

PR #150:
- العنوان: منظومة النشر الموحدة ALABQRI — CREATE / UPDATE / BULK.
- الفرع: `feat/alabqri-unified-publisher-20261201`.
- الالتزام: `46d819f031a0ccd7d074aeff9fd3fface4f6a380`.
- الحالة: مفتوح، Draft، غير مدمج.
- الملفات: 11 ملفاً، منها APIs للإنشاء والتحديث والدفعات والجرد، وMigration `0006_unified_article_publisher.sql`، واختبارات وأداة نشر محلية.
- نتائج GitHub Actions المسجلة على الالتزام: نجاح فحوص الأمان والانحدار.
- وصف PR يذكر عدم تطبيق أي migration وعدم كتابة مقالات على Preview أو Production.

فرع الإصلاح `fix/alabqri-unified-article-writes-20261202` يتقدم على رأس PR #150 بالتزام واحد، مع تعديلات على:
- `assets/articles-library.js`
- `functions/api/admin/article-drafts.js`
- `functions/api/articles-bulk.js`
- اختبارات أمنية وعقد واجهة.

يجب مراجعة هذا الفرع بوصفه أحدث من رأس PR #150 قبل إعداد أي دمج. لم يُدمج أي منهما في هذا التدقيق.

## 5. migrations وقاعدة البيانات

- لم يُعثر على `migrations/0007_library_eight_canonical_sections.sql` في main.
- لم يُعثر على `migrations/0006_unified_article_publisher.sql` في main؛ الملف موجود ضمن PR #150.
- لم يُعثر على ملفات migrations بالمسارات المفحوصة في main.
- `schema.sql` يتضمن قيم seed تاريخية: 2481 زائراً و370 إعجاباً، كما يحتوي تعريفات جداول visitors وfeedback وarticles وغيرها.
- `functions/api/visitors.js` ينشئ بعض الجداول عند الطلب.
- `functions/api/feedback.js` ينشئ بعض الجداول/البيانات الوصفية عند الطلب، ويقرأ سر الإدارة من `FEEDBACK_ADMIN_KEY`.

هذه النتائج لا تثبت حالة D1 الفعلية. لا تشغّل schema.sql أو migrations على أي قاعدة قبل مطابقة سجل `d1_migrations` مع الجداول والأعمدة الفعلية في كل بيئة.

## 6. التحقق من الشهادات

الملف `functions/api/verify-certificate.js` يحتوي سجلين تجريبيين ثابتين داخل الكود، ولا يستخدم `env.DB` أو استعلام D1. لذلك لا يصح وصفه كسجل شهادات فعلي أو كمنظومة تحقق مكتملة.

## 7. Pull Requests المفتوحة التي فُحصت

| PR | الحالة | النتيجة |
|---|---|---|
| #150 | Draft / Open | منظومة نشر موحدة؛ لا دمج |
| #149 | Open / Not mergeable في لحظة الفحص | شعار الهيرو؛ يحتاج فحص سبب عدم قابلية الدمج |
| #140 | Open / Mergeable | السياسة التحريرية وقالب المقال؛ لم يُدمج |

نجاح Cloudflare Preview في تعليقات PR لا يعني نشر Production.

## 8. حدود التحقق

لم يتم في هذا الفحص:
- الدخول إلى Cloudflare Dashboard.
- قراءة D1 Preview أو Production.
- تشغيل Wrangler أو SQL.
- فحص GA4 Realtime أو Search Console الحي.
- تأكيد حالة الموقع المنشور؛ تعذر فتح الموقع وملف sitemap وrobots عبر أداة التصفح المستخدمة.
- تنفيذ أي دمج أو نشر أو تعديل بيانات.

## 9. ترتيب المعالجة المقترح

1. تثبيت SHA وملفات المصدر التي تمثل خط الأساس الحالي.
2. مطابقة فرع الإصلاح مع PR #150 ومراجعة الفروقات.
3. توحيد الأقسام الثمانية في واجهة المكتبة وواجهات API والاختبارات، مع توافق القيم القديمة.
4. فحص مخطط D1 Preview قراءةً فقط ومطابقته مع ملفات الترحيل الفعلية.
5. مراجعة أمان وموثوقية سجل الشهادات.
6. مراجعة sitemap وبنية صفحات المقالات.
7. التحقق من GA4 وSearch Console عبر الحساب أو ملفات CSV.

---
**تنبيه:** هذا التقرير خط أساس من فحص GitHub وليس شهادة تدقيق كاملة للموقع الحي أو قواعد البيانات.
