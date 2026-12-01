# الناشر الموحد لمنصة ALABQRI

هذه الأداة تدير إنشاء المقالات وتحديثها في دفعات موحدة، مع جرد كامل قبل التنفيذ، والتحقق بعده، وسجل يمنع إعادة تنفيذ الطلب نفسه. تعمل افتراضيًا على Preview وبوضع الفحص فقط.

## القنوات

- **CREATE:** المسار **/api/articles-create** ينشئ مقالات جديدة فقط. يُرفض أي ID أو عنوان موجود.
- **UPDATE:** المسار **/api/articles-update** يحدّث مقالًا موجودًا باستخدام **id** و**expectedTitle** و**expectedUpdatedAt**. لا يُقبل التحديث إذا تغيرت النسخة منذ إعداد الدفعة.
- **BULK:** المسار **/api/articles-bulk** يقبل دفعة واحدة تضم CREATE وUPDATE معًا، حتى 30 عملية، وتُنفذ داخل D1 batch واحدة.
- الناشر المحلي يختار قناة CREATE أو UPDATE للدفعات المتجانسة، ويستخدم BULK للدفعات المختلطة.
- **INVENTORY:** قراءة كاملة لسجلات D1 عبر **/api/articles-inventory** دون إخفاء السجلات المرجعية أو القديمة أو المجدولة.

## ضمانات السلامة

- لا يقرأ الناشر Cookie ولا يصدّره ولا يطبعه؛ متصفح المالك يرفق جلسة HttpOnly تلقائيًا مع طلب same-origin.
- جميع عمليات الكتابة تتطلب جلسة المالك وتطابق Origin وContent-Type.
- لا يوجد حذف للمقالات أو استبدال غير مقصود.
- حقول UPDATE التي لم تُرسل تبقى كما هي، بما فيها tags وSEO وCanonical وOG.
- يتطلب UPDATE عنوان المقال الحالي و**updated_at** الحاليين؛ هذا يمنع الكتابة فوق تعديل أحدث.
- سجل **article_publish_operations** يمنع تكرار العملية نفسها باستخدام **requestId** وSHA-256 لبصمة الدفعة.
- جدول **article_publish_update_targets** والمشغّل SQL يتحققان من نسخة المقال داخل معاملة D1 قبل السماح بالتحديث.
- تسجل كل عملية في **article_admin_audit**.
- تُقرأ جميع السجلات المستهدفة بعد الحفظ وتُطابق حقولها قبل إعلان النجاح.
- إذا كانت النتيجة غير محسومة، لا تعاود الأداة إرسال الكتابة؛ تستعلم عن **requestId** نفسه.
- لا تنفذ واجهات API أي DDL أو migration تلقائيًا.

## متطلبات التشغيل

- Node.js 22 أو أحدث.
- Edge أو Chrome في ملف تعريف مخصص للنشر.
- لا تحتاج إلى حزم npm إضافية.

## 1. تجهيز مخطط Preview فقط

قبل تطبيق migration، افحص مخطط جدول المقالات في قاعدة Preview قراءةً فقط:

~~~bash
npx wrangler d1 execute alabqri-db-preview-test --remote --command="PRAGMA table_info(articles);"
~~~

يجب أن تظهر الأعمدة: **scheduled_at, tags_json, seo_title, seo_description, seo_keywords, canonical_url, og_image**. إذا غاب أي عمود، توقف ولا تطبق migration 0006؛ نجهز ترقية مخصصة بعد مراجعة نتيجة PRAGMA حتى لا نصطدم بعمود موجود أو نكرر ALTER.

بعد التأكد من وجود الأعمدة، طبّق migration **0006_unified_article_publisher.sql** على قاعدة Preview فقط:

~~~bash
npx wrangler d1 execute alabqri-db-preview-test --remote --file=migrations/0006_unified_article_publisher.sql
~~~

ثم تحقق من وجود الجداول **article_admin_audit**, **article_publish_operations**, **article_publish_update_targets** والمشغّل **trg_article_publish_update_target_guard**. لا تستخدم اسم قاعدة الإنتاج في هذه الأوامر.

لا تستخدم اسم قاعدة الإنتاج في هذا الأمر. لا تُطبق migration على Production ضمن هذه الخطوة.

## 2. فتح متصفح المالك على Preview

افتح نافذة Edge مخصصة للتشغيل، ولا تستخدم ملف تعريفك اليومي. مثال PowerShell:

~~~powershell
$profile = "$env:LOCALAPPDATA\ALABQRI-Publisher-Preview"
$edge = "\${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
Start-Process $edge -ArgumentList @("--remote-debugging-port=9222", "--user-data-dir=$profile", "https://feat-alabqri-unified-publisher-20261201.alabqri.pages.dev/")
~~~

سجّل الدخول بحساب المالك **alabqry55** واترك تبويب Preview مفتوحًا. إذا كان منفذ CDP لديك 9223 بدلًا من 9222، مرر متغير البيئة **ALABQRI_CDP_ENDPOINT** كما هو موضح أدناه.

## 3. صيغة ملف JSON

يدعم الملف الواحد الإنشاء والتحديث. مثال توضيحي:

~~~json
{
  "action": "bulk",
  "articles": [
    {
      "operation": "create",
      "article": {
        "id": "alabqri-example-001",
        "title": "عنوان مقال جديد",
        "category": "التنمية البشرية",
        "date": "1 ديسمبر 2026",
        "excerpt": "ملخص المقال.",
        "content": "المحتوى الكامل للمقال.",
        "publishImmediately": true,
        "tags": ["التنمية البشرية"],
        "seoTitle": "عنوان SEO",
        "seoDescription": "وصف SEO",
        "seoKeywords": "كلمات مفتاحية",
        "canonicalUrl": "https://alabqri.pages.dev/library/example",
        "ogImage": "https://images.example/article.jpg"
      }
    },
    {
      "operation": "update",
      "id": "alabqri-existing-001",
      "expectedTitle": "العنوان الحالي حرفيًا",
      "expectedUpdatedAt": "القيمة الحالية لحقل updated_at من الجرد",
      "patch": {
        "content": "المحتوى الجديد فقط"
      }
    }
  ]
}
~~~

في UPDATE، أرسل داخل **patch** الحقول المطلوب تغييرها فقط. أي حقل غير مرسل يُحفظ كما هو. لإزالة Canonical أو OG عمدًا، أرسل الحقل صراحةً بقيمة نص فارغ. وللنشر الفوري بعد تحديث مقال مجدول، استخدم **publishImmediately: true**. ولجدولته استخدم **scheduledAt** بصيغة ISO مستقبلية تتضمن المنطقة الزمنية.

**expectedTitle** و**expectedUpdatedAt** يجب أخذهما من جرد D1 الحالي، لا من ملف قديم أو من واجهة قد تخفي بعض السجلات.

## 4. الفحص المسبق — لا كتابة

~~~bash
node tools/local-publisher/publish-articles.cjs ./bulk-articles.json
~~~

الوضع الافتراضي Dry Run. يقرأ الجرد الكامل ويتحقق من IDs والعناوين ونسخ المقالات، ولا ينفذ CREATE أو UPDATE.

## 5. تنفيذ دفعة Preview بعد المراجعة

~~~bash
ALABQRI_PUBLISH_ORIGIN="https://feat-alabqri-unified-publisher-20261201.alabqri.pages.dev" node tools/local-publisher/publish-articles.cjs ./bulk-articles.json --execute
~~~

إذا كان منفذ المتصفح 9223:

~~~bash
ALABQRI_CDP_ENDPOINT="http://127.0.0.1:9223/json/list" ALABQRI_PUBLISH_ORIGIN="https://feat-alabqri-unified-publisher-20261201.alabqri.pages.dev" node tools/local-publisher/publish-articles.cjs ./bulk-articles.json --execute
~~~

لن ترسل الأداة الكتابة إلا بعد كتابة **تنفيذ** حرفيًا. بعد ذلك تتحقق من استجابة API ثم تقرأ الجرد مرة أخرى.

## 6. Production

Production محظور افتراضيًا. لا يكفي تغيير عنوان الوجهة؛ يلزم **--execute** و**--allow-production** وتأكيد مستقل بعبارة **نشر على الموقع الحي**. لا تستخدم هذه الخيارات قبل مراجعة Preview والموافقة الصريحة على نقل النظام إلى Production.

## 7. التعامل مع نتيجة غير محسومة

لا تعاود تشغيل دفعة برقم عملية جديد إذا انقطع الاتصال بعد الإرسال. شغّل الملف نفسه وبنفس محتواه؛ يحسب الناشر **requestId** ثابتًا من بصمة الدفعة، ويستعلم أولًا عن سجل العملية. إذا عُدّل محتوى الملف فستتغير البصمة ويُعد ذلك طلبًا جديدًا.

## حدود مهمة

- إنشاء فرع GitHub أو نشر Preview لا يطبّق migration على قاعدة Preview تلقائيًا.
- هذه الأداة لا تنفذ Wrangler أو SQL أو Pages deploy.
- لا تدمج الفرع ولا تنشر Production تلقائيًا.
- لا تُعد المقالات منشورة لمجرد نجاح HTTP؛ النجاح يتطلب **ok: true** و**verified: true** ثم نجاح قراءة الجرد النهائي.
