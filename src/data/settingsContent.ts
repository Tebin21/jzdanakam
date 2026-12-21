import { Language } from '../types';

export const PRESET_THEME_COLORS = [
  { id: 'blue', hex: '#007AFF' },
  { id: 'emerald', hex: '#10B981' },
  { id: 'purple', hex: '#8B5CF6' },
  { id: 'rose', hex: '#F43F5E' },
  { id: 'amber', hex: '#F59E0B' },
];

export const CUSTOM_SEVEN_COLORS = [
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
  '#EC4899', // Pink
  '#14B8A6', // Teal
  '#EF4444', // Red
  '#84CC16', // Lime
  '#EA580C', // Orange
];

export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ_LIST: Record<Language, FaqItem[]> = {
  ku: [
    {
      q: '1. ئایا داتاکانم لە کوێ پاشەکەوت دەبن؟',
      a: 'هەموو داتاکانت بە شێوەی لۆکاڵی و پارێزراو لە ناو داتابەیسی SQLiteی مۆبایلەکەتدا پاشەکەوت دەبن و هیچ کەسێکی تر دەستی پێی ناگات.',
    },
    {
      q: '2. چۆن هەژمارەکەم بە گووگڵ درایڤ ببەستمەوە؟',
      a: 'لە بەشی ڕێکخستن، دەتوانیت Google OAuth Client ID بنووسیت و پەیوەندی بە گووگڵ درایڤ بکەیت بۆ هەڵگرتن و گەڕاندنەوەی داتا، یان پاشەکەوتی JSON بەکاربهێنیت.',
    },
    {
      q: '3. چۆن باڵانسی FIB و FastPay و Qi و AsiaPay بەڕێوەببەم؟',
      a: 'لە کاتی تۆمارکردنی هەر خەرجی یان داهاتێک، لۆگۆی جزدانەکە هەڵبژێرە؛ باڵانسەکەی خۆکارانە کەم یان زیاد دەکات.',
    },
    {
      q: '4. چۆن قەرزی خەڵک و قەرزی سەر خۆم تۆمار بکەم؟',
      a: 'لە تۆماری نوێدا جۆری «قەرزدان بە خەڵک» یان «قەرزکردن لە خەڵک» هەڵبژێرە و ناوی کەسەکە بنووسە. لە بەشی قەرزەکانیش دەتوانیت بەشێک یان هەمووی پاکتاو بکەیت.',
    },
    {
      q: '5. ئایا دەتوانم وێنەی پسوولە دابنێم؟',
      a: 'بەڵێ، لە کاتی تۆمارکردندا دەتوانیت ڕاستەوخۆ بە کامێرا وێنە بگریت یان لە گەلەری مۆبایل وێنەی پسوولە هەڵبژێریت.',
    },
    {
      q: '6. چۆن پۆلێن یان هۆکاری نوێ زیاد بکەم؟',
      a: 'لە تۆماری نوێدا دەست بنێ بە سەهمی لای ناونیشان/پۆلێن، ناوی پۆلێنی نوێ بنووسە و زیادکردن دابگرە بۆ ئەوەی هەمیشە بمێنێتەوە.',
    },
    {
      q: '7. بۆچی ناتوانم هەندێک پۆلێن بسڕمەوە؟',
      a: 'بۆ پاراستنی مێژووی حیساباتەکانت، تەنها ئەو پۆلێنانە دەسڕدرێنەوە کە هیچ تۆمارێکیان لەسەر نییە.',
    },
    {
      q: '8. تایمەر و بیرخەرەوە چۆن کار دەکات؟',
      a: 'لە بەشی بیرخەرەوە و پلان دەتوانیت تایمەر یان کاتی دیاریکراو دابنێیت، ژمارەی نۆتیفیکەیشن دیاری بکەیت، و جەڕەس یان نۆتیفیکەیشن هەڵبژێریت.',
    },
    {
      q: '9. چۆن نرخەکان بشارمەوە کاتێک کەسێک لە تەنیشتمە؟',
      a: 'لە سەرەکی، دەست بنێ بە ئایکۆنی چاوەکە لە تەنیشت کۆی گشتی باڵانس؛ هەموو نرخەکان دەشاردرێنەوە.',
    },
    {
      q: '10. ئایا دەکرێت چەند کەسێک لەسەر یەک مۆبایل هەژماریان هەبێت؟',
      a: 'بەڵێ! هەر کەسێک دەتوانێت هەژماری تایبەت بە خۆی دروست بکات و داتاکانیان بە تەواوی لە یەکتر جیاوازن.',
    },
  ],
  ar: [
    {
      q: '1. أين يتم حفظ بياناتي؟',
      a: 'تحفظ جميع بياناتك محلياً بأمان في قاعدة بيانات SQLite على جهازك.',
    },
    {
      q: '2. كيف أربط حسابي بجوجل درايف؟',
      a: 'من الإعدادات يمكنك ربط جوجل درايف أو تصدير واستيراد نسخة احتياطية بصيغة JSON.',
    },
    {
      q: '3. كيف أدير أرصدة FIB و FastPay و Qi و AsiaPay؟',
      a: 'اختر شعار المحفظة عند إضافة أي عملية وسيتم تحديث الرصيد تلقائياً.',
    },
    {
      q: '4. كيف أسجل الديون؟',
      a: 'اختر نوع «إقراض شخص» أو «اقتراض من شخص» مع اسم الشخص ويمكنك تسديدها جزئياً أو كلياً.',
    },
    {
      q: '5. هل يمكن إرفاق صور الفواتير؟',
      a: 'نعم، يمكنك التقاط صورة بالكاميرا أو الاختيار من المعرض.',
    },
    {
      q: '6. كيف أضيف فئة جديدة؟',
      a: 'اضغط على السهم بجانب العنوان/الفئة واكتب الاسم الجديد ثم اضغط إضافة.',
    },
    {
      q: '7. لماذا لا تحذف بعض الفئات؟',
      a: 'لحماية سجلاتك، لا يمكن حذف الفئات المستخدمة في عمليات سابقة.',
    },
    {
      q: '8. كيف يعمل المؤقت والتذكير؟',
      a: 'من قسم التذكير والخطط حدد الوقت وعدد مرات التنبيه ونوع التنبيه (إشعار أو جرس).',
    },
    {
      q: '9. كيف أخفي المبالغ للخصوصية؟',
      a: 'اضغط على أيقونة العين بجانب إجمالي الرصيد في الرئيسية.',
    },
    {
      q: '10. هل يدعم التطبيق تعدد الحسابات؟',
      a: 'نعم، يمكن لكل مستخدم إنشاء حسابه الخاص ببيانات منفصلة تماماً.',
    },
  ],
  en: [
    {
      q: '1. Where is my data stored?',
      a: 'All your financial records are stored privately and locally on your device in an encrypted-ready SQLite database.',
    },
    {
      q: '2. How does Google Drive backup work?',
      a: 'In Settings, connect Google Drive to upload/restore backups, or use Local JSON Export/Import anytime.',
    },
    {
      q: '3. How do FIB, FastPay, Qi, and AsiaPay balances update?',
      a: 'Select the payment wallet logo when adding a transaction and its balance updates automatically.',
    },
    {
      q: '4. How do I track and settle debts?',
      a: 'Add a Lent or Borrowed record with the person name. Open it in Debts to record partial or full payments.',
    },
    {
      q: '5. Can I attach receipt photos?',
      a: 'Yes! Take a photo with the camera or pick one from your gallery in the New Record modal.',
    },
    {
      q: '6. How do I add custom categories?',
      a: 'Tap the dropdown arrow next to Title/Category, type your custom name, and tap Add.',
    },
    {
      q: '7. Why are some categories locked from deletion?',
      a: 'Categories that already have transactions attached cannot be deleted to keep your history intact.',
    },
    {
      q: '8. How do Reminders & Timers work?',
      a: 'In the Reminders tab, set a timer or exact time, choose repeat count, and pick Notification or Alarm.',
    },
    {
      q: '9. How do I hide all amounts?',
      a: 'Tap the small eye icon next to Total Balance on the Dashboard.',
    },
    {
      q: '10. Can multiple people have separate accounts on one device?',
      a: 'Yes, each user can sign up and switch profiles with completely isolated local data.',
    },
  ],
};

export const TERMS_TEXT: Record<Language, string> = {
  ku: `یاسا، مەرجەکانی بەکارهێنان و سیاسەتی نهێنی — جزدانەکەم (Jzdanakam)
دواین نوێکردنەوە: 2026

1. پێناسەی ئەپ و ئاگاداری دارایی (Disclaimer):
ئەپلیکەیشنی جزدانەکەم (Jzdanakam) کە لەلایەن Bexdery پەرەی پێدراوە، تەنها ئامرازێکی تۆمارکردن و ڕێکخستنی حیساباتی کەسی، قەرز، پلان و بیرخەرەوەیە. ئەم ئەپە بانک نییە، دامەزراوەی دارایی نییە، و هیچ گواستنەوەیەکی ڕاستەقینەی پارە ئەنجام نادات. ناوی جزدانەکان (FIB، FastPay، Qi Card، AsiaPay، کاش) تەنها وەک ناونیشان بۆ تۆمارکردنی حیساباتی کەسیی خۆت بەکاردێن.

2. کۆکردنەوە و هەڵگرتنی زانیاری (Privacy & Data):
• داتا سەرەکییەکانت (وردەکاریی مامەڵەکان، وێنەی پسوولەکان، تێبینی و پلانەکان) بە شێوەی لۆکاڵی لەسەر ئامێرەکەی خۆت (SQLite) هەڵدەگیرێن.
• بۆ بەڕێوەبردنی هەژمار، پلانەکان (Pro/Free)، سنووری بەکارهێنان و کۆی گشتی باڵانسەکان، زانیارییە پێویستەکانی هەژمار (وەک ناو، ناوی بەکارهێنەر، دۆخی بەشداربوون و کورتەی باڵانس) بە شێوەی پارێزراو لەسەر خزمەتگوزاری Firebase (Google Cloud) هەڵدەگیرێن.
• ئێمە بە هیچ شێوەیەک زانیارییەکانت نافرۆشین و هاوبەشی ناکەین لەگەڵ لایەنی سێیەم بۆ ڕیکلام.

3. مۆڵەتەکانی ئامێر (App Permissions):
• کامێرا و گەلەری: تەنها کاتێک بەکاردێت کە خۆت بتەوێت وێنەی پسوولە بخەیتە ناو تۆمارێک.
• نۆتیفیکەیشن: تەنها بۆ بیرخەرەوە و ئاگادارکردنەوەی ئەو کاتانەی خۆت دیاریان دەکەیت.
• گووگڵ درایڤ (ئارەزوومەندانە): ئەگەر خۆت هەژمارەکەت ببەستیتەوە، پاشەکەوتەکان تەنها لە فۆڵدەری تایبەتی ئەپەکە (appDataFolder) لە ناو درایڤی خۆتدا هەڵدەگیرێن.

4. سڕینەوەی هەژمار و مافی بەکارهێنەر (Account Deletion):
تۆ لە هەر کاتێکدا مافی تەواوت هەیە هەژمارەکەت و هەموو داتاکانت بسڕیتەوە لە ڕێگەی: ڕێکخستن ← سڕینەوەی هەژمار، یان پەیوەندیکردن بە تیمی پشتگیریمانەوە.

5. سنووری بەکارهێنان و پشتگیری:
ئەپەکە بە خۆڕایی بەردەستە بە سنووری دیاریکراو. کاتێک سنووری بەکارهێنان تەواو دەبێت، دەتوانیت پەیوەندی بەم ژمارەیەوە بکەیت بۆ هاوکاری و بەرزکردنەوەی سنوور: 07508229696.

6. پاراستنی منداڵان:
ئەم ئەپلیکەیشنە بۆ کەسانی خوار تەمەنی 13 ساڵ ئامادە نەکراوە و بە ئەنقەست هیچ زانیارییەک لە منداڵان کۆناکاتەوە.

7. بەرپرسیارێتی و پەیوەندی:
پێش سڕینەوەی ئەپ یان گۆڕینی مۆبایل، تکایە پاشەکەوتی JSON یان گووگڵ درایڤ بەکاربهێنە.
بۆ هەر پرسیارێک یان داواکارییەک: Bexdery — 07508229696`,
  ar: `شروط الاستخدام وسياسة الخصوصية — جزدانكم (Jzdanakam)
آخر تحديث: 2026

1. إخلاء المسؤولية المالية:
تطبيق جزدانكم (Jzdanakam) المطور من قبل Bexdery هو أداة لتتبع وتنظيم الحسابات الشخصية والديون والتذكيرات فقط. التطبيق ليس بنكاً ولا مؤسسة مالية ولا ينفذ أي تحويلات مالية حقيقية؛ أسماء المحافظ (FIB، FastPay، Qi Card، AsiaPay، نقداً) تُستخدم فقط كتصنيفات لتسجيل حساباتك الشخصية.

2. جمع البيانات والخصوصية:
• تُحفظ سجلاتك التفصيلية وصور الفواتير والملاحظات محلياً على جهازك (SQLite).
• لإدارة الحساب، الاشتراكات (Pro/Free)، حدود الاستخدام وملخص الأرصدة، تتم مزامنة بيانات الحساب الأساسية بأمان عبر Firebase (Google Cloud).
• نحن لا نبيع بياناتك ولا نشاركها مع أي أطراف ثالثة لأغراض إعلانية.

3. أذونات الجهاز:
• الكاميرا والمعرض: تُستخدم فقط عند اختيارك إرفاق صورة فاتورة.
• الإشعارات: تُستخدم فقط للتذكيرات التي تقوم بجدولتها بنفسك.
• جوجل درايف (اختياري): تُحفظ النسخ الاحتياطية حصراً في مجلد التطبيق الخاص (appDataFolder) داخل حسابك.

4. حذف الحساب والتحكم بالبيانات:
يحق لك حذف حسابك وجميع بياناتك في أي وقت من خلال: الإعدادات ← حذف الحساب، أو التواصل مع الدعم الفني.

5. خصوصية الأطفال والتواصل:
التطبيق غير موجه لمن هم دون 13 عاماً. يُنصح بعمل نسخة احتياطية قبل حذف التطبيق. للتواصل: Bexdery — 07508229696`,
  en: `Terms of Use & Privacy Policy — Jzdanakam
Last Updated: 2026

1. Financial Disclaimer:
Jzdanakam, developed by Bexdery, is a personal finance tracking, debt ledger, and reminder application. It is NOT a bank, payment processor, or licensed financial institution, and does not perform real monetary transactions. Wallet labels (FIB, FastPay, Qi Card, AsiaPay, Cash) are provided solely for personal record-keeping.

2. Data Collection & Storage:
• Detailed transactions, receipt photos, notes, and plans are stored locally on your device using SQLite.
• To manage account status, subscription plans (Pro/Free), usage limits, and balance summaries, essential account metadata (name, username, plan status, and summary totals) is securely synced via Firebase (Google Cloud).
• We never sell or share your personal data with third-party advertisers.

3. Device Permissions:
• Camera & Photos: Accessed only when you choose to attach a receipt image.
• Notifications: Used solely for reminders and timers you configure.
• Google Drive (Optional): When connected by you, backups are stored exclusively in your personal Google Drive appDataFolder.

4. Account & Data Deletion:
You can permanently delete your account and associated data at any time via Settings → Delete Account, or by contacting support.

5. Usage Limits & Support:
The app is free to use within standard limits. When your usage limit is reached, you may contact support at 07508229696 for assistance.

6. Children's Privacy & Contact:
This app is not intended for children under 13. Please create a JSON or Google Drive backup before uninstalling. Contact: Bexdery — 07508229696`,
};

export const ABOUT_BEXDERY: Record<Language, { title: string; subtitle: string; body: string }> = {
  ku: {
    title: 'دەربارەی BexDre',
    subtitle: 'ئەجێنسیی تەکنەلۆجیا، سیستەم و دیزاینی مۆدێرن',
    body: 'BexDre ئەجێنسی و کۆمپانیایەکی تەکنەلۆجیی پێشەنگە کە بە ستافێکی تەواو بەهێز و پرۆفیشناڵ لە بواری ئەندازیاریی نەرمەکاڵا و دیزایندا خزمەتگوزارییە دیجیتاڵییە پێشکەوتووەکان پێشکەش دەکات:\n\n• پەرەپێدانی ئەپلیکەیشنی مۆبایل (iOS و Android) بە دیزاینی مۆدێرن و خێرایی بەرز\n• دروستکردنی سیستەمە پێشکەوتووەکانی بەڕێوەبردن، حیسابات و خاڵی فرۆشتن (POS)\n• دیزاین و پەرەپێدانی فرۆشگای ئەلیکترۆنی (E-Commerce) و وێبسایتی پرۆفیشناڵ\n• چارەسەر و پەیوەندییە تەکنەلۆجییەکان و ڕاوێژکاریی دیجیتاڵی\n• ئەجێنسیی تایبەت بە گرافیک دیزاین، براندینگ و ناسنامەی بینراو\n\nئەپلیکەیشنی جزدانەکەم (Jzdanakam • وەشانی 1.0.0) یەکێکە لە بەرهەمە تایبەتەکانی BexDre بۆ ئاسانکاری و پاراستنی نهێنی دارایی بەکارهێنەران.',
  },
  ar: {
    title: 'حول BexDre',
    subtitle: 'وكالة تقنية متكاملة للتطبيقات والأنظمة والتصميم',
    body: 'BexDre وكالة تقنية متخصصة تضم فريقاً قوياً ومحترفاً في تطوير البرمجيات والتصميم الإبداعي لتقديم أحدث الحلول الرقمية:\n\n• تطوير تطبيقات الهواتف الذكية (iOS و Android) بأعلى معايير الأداء\n• أنظمة الإدارة والمحاسبة ونقاط البيع (POS)\n• منصات التجارة الإلكترونية (E-Commerce) والمواقع الاحترافية\n• الحلول التقنية والاستشارات التكنولوجية\n• وكالة متخصصة في التصميم الجرافيكي وبناء الهوية البصرية\n\nتطبيق جزداناكەم (Jzdanakam • الإصدار 1.0.0) هو أحد منتجات BexDre المصممة بعناية لخصوصية وسهولة إدارة أموالك.',
  },
  en: {
    title: 'About BexDre',
    subtitle: 'Full-Stack Tech Agency, Systems & Creative Design',
    body: 'BexDre is a modern technology and creative agency powered by a strong, dedicated team of engineers and designers delivering end-to-end digital solutions:\n\n• Mobile App Development (iOS & Android) with fluid, high-speed interfaces\n• Enterprise Management, Accounting & Point-of-Sale (POS) Systems\n• E-Commerce Platforms & Custom Modern Websites\n• Technology Consulting, Integrations & Digital Infrastructure\n• Specialized Graphic Design, Branding & Visual Identity Agency\n\nJzdanakam (v1.0.0) is crafted by BexDre for clarity, speed, and complete financial privacy.',
  },
};

export const ABOUT_APP: Record<
  Language,
  { version: string; features: string[] }
> = {
  ku: {
    version: '1.0.0',
    features: [
      'بەڕێوەبردنی تەواوی داهات، خەرجی، کڕین و قەرزەکان',
      'پشتگیری جزدانەکانی FIB و FastPay و Qi Card و AsiaPay و کاش لەگەڵ هەڵبژاردنی پەیمێنتەکان لە ڕێکخستن',
      'ڕاپۆرت و هێڵکاری بازنەیی و 7 ڕۆژی و پۆلێنەکان لەگەڵ فلتەری ئەمڕۆ و کەستەم',
      'مێژووی تەواو بە گەڕان، وێنەی پسوولە و تێبینی درێژ',
      'بیرخەرەوە بە تایمەر و کاتی دیاریکراو، جەڕەس و نۆتیفیکەیشن',
      'پلان دانانی مانگانە و ساڵانە لەگەڵ دیاریکردنی تەواوکردن',
      'پۆلێنی دەستکرد و کیپادی ژمارەی تایبەتی دینار',
      'شاردنەوەی نرخەکان بە یەک کلیک و فلتەری 5 ڕۆژە بە کاتژمێری Real-Time',
      'پشتگیری 3 زمان (کوردی، عربي، English) بە فۆنتی باهێج جەنە',
      'دۆخی تاریک و ڕووناک + هەڵبژاردنی ڕەنگی بەرنامە بە کەستەم',
      'داتابەیسی لۆکاڵی SQLite + پاشەکەوت و گەڕاندنەوەی گووگڵ درایڤ و JSON',
    ],
  },
  ar: {
    version: '1.0.0',
    features: [
      'إدارة كاملة للدخل والمصاريف والمشتريات والديون',
      'دعم محافظ FIB و FastPay و Qi Card و AsiaPay والنقدي مع تخصيص المحافظ',
      'تقارير ورسوم بيانية تفاعلية مع فلتر اليوم والمخصص',
      'سجل كامل مع البحث وإرفاق صور الفواتير والملاحظات',
      'تذكيرات ومؤقت مع تنبيهات وجرس وتخطيط شهري وسنوي',
      'إخفاء المبالغ بضغطة واحدة ولوحة أرقام مخصصة',
      'دعم 3 لغات (الكوردية، العربية، الإنجليزية) والوضع الداكن والفاتح وتخصيص الألوان',
      'قاعدة بيانات محلية SQLite مع نسخ احتياطي لجوجل درايف و JSON',
    ],
  },
  en: {
    version: '1.0.0',
    features: [
      'Complete personal income, expense, purchase & debt tracking',
      'FIB, FastPay, Qi Card, AsiaPay & Cash wallets with customizable visibility',
      'Interactive SVG Donut, 7-Day Trend, Category & Wallet charts with Today/Custom filters',
      'Full searchable history with receipt photos & detailed notes',
      'Reminders & Timers with repeat alerts plus Monthly/Yearly Planning',
      'Custom categories, touch IQD numpad, and 1-tap privacy masking',
      '3 Languages (Kurdish, Arabic, English), Dark/Light mode & custom accent colors',
      'Local-first SQLite storage with Google Drive & JSON backup/restore',
    ],
  },
};
