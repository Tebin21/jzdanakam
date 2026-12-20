import { Language } from '../types';

export interface SurveyQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
}

export const ONBOARDING_SURVEY: Record<Language, SurveyQuestion[]> = {
  ku: [
    {
      id: 'q1',
      question: '1. ئامانجی سەرەکیت لە بەکارهێنانی جزدانەکەم چییە؟',
      options: ['ڕێکخستنی خەرجی ڕۆژانە', 'بەدواداچوونی قەرزەکان', 'پاشەکەوتکردنی پارە', 'هەموویان بەیەکەوە'],
    },
    {
      id: 'q2',
      question: '2. زیاتر پارەکانت لە کام جزدانە هەڵدەگریت؟',
      options: ['کاش (نەقد)', 'بانکی FIB', 'FastPay / Qi / AsiaPay', 'تێکەڵەی کاش و کارت'],
    },
    {
      id: 'q3',
      question: '3. چەند جار حیساباتی خۆت تۆمار دەکەیت؟',
      options: ['هەموو ڕۆژێک', 'هەفتەی چەند جارێک', 'مانگی جارێک', 'تازە دەست پێدەکەم'],
    },
    {
      id: 'q4',
      question: '4. زۆرترین خەرجی مانگانەت بۆ چییە؟',
      options: ['خواردن و بازاڕکردن', 'کرێ و فاتوورەکان', 'هاتوچۆ و سوتەمەنی', 'پێداویستی تایبەت'],
    },
    {
      id: 'q5',
      question: '5. ئایا مامەڵەی قەرزت لەگەڵ خەڵکدا هەیە؟',
      options: ['بەڵێ، بەردەوام', 'بەڵێ، جاروبار', 'تەنها قەرز دەدەم', 'نەخێر، زۆر بە دەگمەن'],
    },
    {
      id: 'q6',
      question: '6. کام کاتەت پێ باشترە بۆ بیرخەرەوە و تۆمارکردن؟',
      options: ['بەیانیان', 'دوانیوەڕوان', 'شەوان پێش خەوتن', 'تەنها کاتی پێویست'],
    },
    {
      id: 'q7',
      question: '7. شێوازی پاشەکەوتکردنت چۆنە؟',
      options: ['بڕێکی جێگیری مانگانە', 'ئەوەی لە خەرجی دەمێنێتەوە', 'بۆ ئامانجێکی دیاریکراو', 'دەمەوێت لێرەوە فێربم'],
    },
    {
      id: 'q8',
      question: '8. کام جۆرە ڕاپۆرتەت زۆرترین سوودی بۆت هەیە؟',
      options: ['ڕاپۆرتی ئەمڕۆ و ڕۆژانە', 'ڕاپۆرتی هەفتانە', 'ڕاپۆرتی مانگانە', 'ڕاپۆرت بەپێی پۆلێنەکان'],
    },
    {
      id: 'q9',
      question: '9. چۆن دەتەوێت داتاکانت پاشەکەوت بکرێن؟',
      options: ['تەنها لەسەر مۆبایلەکەم', 'گووگڵ درایڤ (Google Drive)', 'فایلی لۆکاڵی JSON', 'هەردووکیان بەیەکەوە'],
    },
    {
      id: 'q10',
      question: '10. چ شێوازێکی ڕووکار زیاتر دەگونجێت لەگەڵت؟',
      options: ['دۆخی تاریک (Dark)', 'دۆخی ڕووناک (Light)', 'هەردووکیان بەپێی کات', 'ڕەنگی تایبەت و کەستەم'],
    },
  ],
  ar: [
    {
      id: 'q1',
      question: '1. ما هو هدفك الرئيسي من استخدام جزدانكم؟',
      options: ['تنظيم المصاريف اليومية', 'متابعة الديون', 'الادخار المالي', 'جميعها معاً'],
    },
    {
      id: 'q2',
      question: '2. أين تحتفظ بأموالك غالباً؟',
      options: ['نقداً (كاش)', 'مصرف FIB', 'FastPay / Qi / AsiaPay', 'مزيج بين الكاش والبطاقات'],
    },
    {
      id: 'q3',
      question: '3. كم مرة تسجل حساباتك؟',
      options: ['يومياً', 'عدة مرات في الأسبوع', 'مرة في الشهر', 'أبدأ الآن'],
    },
    {
      id: 'q4',
      question: '4. ما هو أكبر بند إنفاق لديك شهرياً؟',
      options: ['الطعام والتسوق', 'الإيجار والفواتير', 'المواصلات والوقود', 'المشتريات الشخصية'],
    },
    {
      id: 'q5',
      question: '5. هل لديك تعاملات ديون مع الآخرين؟',
      options: ['نعم، باستمرار', 'أحياناً', 'أُقرض فقط', 'نادراً جداً'],
    },
    {
      id: 'q6',
      question: '6. ما الوقت المفضل للتذكيرات؟',
      options: ['صباحاً', 'عصراً', 'مساءً قبل النوم', 'حسب الحاجة فقط'],
    },
    {
      id: 'q7',
      question: '7. كيف تدّخر أموالك عادةً؟',
      options: ['مبلغ ثابت شهرياً', 'المتبقي بعد المصاريف', 'لهدف محدد', 'أريد البدء الآن'],
    },
    {
      id: 'q8',
      question: '8. أي نوع من التقارير تفضل؟',
      options: ['تقرير اليوم', 'التقرير الأسبوعي', 'التقرير الشهري', 'حسب التصنيفات'],
    },
    {
      id: 'q9',
      question: '9. كيف تفضل حفظ نسخة احتياطية؟',
      options: ['على الهاتف فقط', 'Google Drive', 'ملف JSON محلي', 'كلاهما معاً'],
    },
    {
      id: 'q10',
      question: '10. ما مظهر التطبيق المفضل لديك؟',
      options: ['الوضع الداكن', 'الوضع الفاتح', 'تلقائي حسب الوقت', 'ألوان مخصصة'],
    },
  ],
  en: [
    {
      id: 'q1',
      question: '1. What is your main goal with Jzdanakam?',
      options: ['Track daily expenses', 'Manage debts', 'Save more money', 'All of the above'],
    },
    {
      id: 'q2',
      question: '2. Where do you keep most of your money?',
      options: ['Cash', 'FIB Bank', 'FastPay / Qi / AsiaPay', 'Mix of Cash & Cards'],
    },
    {
      id: 'q3',
      question: '3. How often do you record your finances?',
      options: ['Every day', 'A few times a week', 'Once a month', 'Just getting started'],
    },
    {
      id: 'q4',
      question: '4. What is your biggest monthly expense?',
      options: ['Food & groceries', 'Rent & bills', 'Transport & fuel', 'Personal shopping'],
    },
    {
      id: 'q5',
      question: '5. Do you track debts with people?',
      options: ['Yes, frequently', 'Occasionally', 'Only lending', 'Rarely'],
    },
    {
      id: 'q6',
      question: '6. When do you prefer reminders?',
      options: ['Morning', 'Afternoon', 'Evening before sleep', 'Only when needed'],
    },
    {
      id: 'q7',
      question: '7. How do you usually save money?',
      options: ['Fixed monthly amount', 'Whatever is left over', 'For a specific goal', 'Want to start now'],
    },
    {
      id: 'q8',
      question: '8. Which report view helps you most?',
      options: ['Today / Daily report', 'Weekly report', 'Monthly report', 'By category'],
    },
    {
      id: 'q9',
      question: '9. How do you prefer to back up data?',
      options: ['On device only', 'Google Drive', 'Local JSON file', 'Both cloud & local'],
    },
    {
      id: 'q10',
      question: '10. Which app appearance do you prefer?',
      options: ['Dark mode', 'Light mode', 'Switch by time', 'Custom accent colors'],
    },
  ],
};
