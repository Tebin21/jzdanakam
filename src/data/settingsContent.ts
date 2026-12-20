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
  ku: `یاسا و مەرجەکانی بەکارهێنان — جزدانەکەم (Jzdanakam)

1. پاراستنی نهێنی و داتا:
هەموو زانیارییە داراییەکان، وێنەی پسوولەکان، قەرزەکان و تێبینییەکانت بە شێوەی سەرەکی لەسەر ئامێرەکەی خۆت (لۆکاڵی) هەڵدەگیرێن. ئێمە هیچ داتایەک بۆ سێرڤەری دەرەکی نانێرین.

2. پاشەکەوتی گووگڵ درایڤ:
ئەگەر خۆت بڕیار بدەیت هەژماری گووگڵ درایڤ ببەستیتەوە، داتاکان تەنها لە فۆڵدەری تایبەتی ئەپەکە (appDataFolder) لە ناو گووگڵ درایڤی خۆتدا پاشەکەوت دەکرێن.

3. بەرپرسیارێتی بەکارهێنەر:
تکایە ناوبەناو پاشەکەوتی لۆکاڵی (JSON) یان گووگڵ درایڤ بەکاربهێنە پێش سڕینەوەی ئەپەکە یان گۆڕینی مۆبایل.

4. بەکارهێنانی دروست:
ئەم ئەپلیکەیشنە بۆ ڕێکخستنی حیساباتی کەسی، پلان دانان و بیرخەرەوە دروستکراوە و لەسەر بنەمای ئاسانکاری بۆ بەکارهێنەر کار دەکات.`,
  ar: `شروط الاستخدام والخصوصية — جزدانكم (Jzdanakam)

1. الخصوصية والبيانات:
تُحفظ جميع بياناتك المالية وصور الفواتير محلياً على جهازك فقط. لا نقوم بجمع أو إرسال بياناتك إلى أي خوادم خارجية.

2. النسخ الاحتياطي عبر جوجل درايف:
عند ربط حسابك بجوجل درايف، يتم حفظ النسخة الاحتياطية في مجلد التطبيق الخاص داخل حسابك فقط.

3. مسؤولية المستخدم:
يُنصح بأخذ نسخة احتياطية دورياً عبر جوجل درايف أو تصدير JSON قبل حذف التطبيق أو تغيير الهاتف.`,
  en: `Terms of Use & Privacy Policy — Jzdanakam

1. Privacy & Local-First Data:
All your financial records, receipt photos, debts, and notes are stored locally on your device. We never collect or transmit your personal data to external servers.

2. Google Drive Backup:
If you choose to connect Google Drive, backups are stored exclusively in your personal Google Drive appDataFolder.

3. User Responsibility:
Please export a JSON backup or sync with Google Drive before uninstalling the app or switching devices.`,
};

export const ABOUT_BEXDERY: Record<Language, { title: string; subtitle: string; body: string }> = {
  ku: {
    title: 'دەربارەی Bexdery',
    subtitle: 'پەرەپێدانی ئەپلیکەیشن و چارەسەری دیجیتاڵی مۆدێرن',
    body: 'ئەپلیکەیشنی جزدانەکەم (Jzdanakam) بە ستانداردێکی بەرز و دیزاینی مۆدێرنی Liquid Glass لەلایەن Bexdery پەرەی پێدراوە بۆ ڕێکخستنی حیساباتی کەسی، جزدانە ئەلیکترۆنییەکان (FIB, FastPay, Qi, AsiaPay)، قەرز، بیرخەرەوە، ڕاپۆرت و پلان دانان.\n\nوەشان: 1.0.0\nئامانجمان سادەیی، خێرایی و پاراستنی تەواوی نهێنی بەکارهێنەرانە.',
  },
  ar: {
    title: 'حول Bexdery',
    subtitle: 'تطوير التطبيقات والحلول الرقمية الحديثة',
    body: 'تم تطوير تطبيق جزدانكم (Jzdanakam) بواسطة Bexdery بتصميم Liquid Glass العصري لإدارة الحسابات الشخصية والمحافظ الإلكترونية والديون والتقارير والتخطيط.\n\nالإصدار: 1.0.0',
  },
  en: {
    title: 'About Bexdery',
    subtitle: 'Modern Mobile Apps & Digital Solutions',
    body: 'Jzdanakam is crafted by Bexdery with a modern Apple Liquid Glass architecture for managing personal finances, digital wallets (FIB, FastPay, Qi, AsiaPay), debts, reminders, charts, and planning.\n\nVersion: 1.0.0\nBuilt for speed, clarity, and privacy.',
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
