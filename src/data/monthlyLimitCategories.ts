import { Language } from '../types';

export interface MonthlyLimitCategory {
  id: string;
  color: string;
  icon:
    | 'utensils'
    | 'bus'
    | 'fuel'
    | 'grid'
    | 'heart'
    | 'sparkles'
    | 'bag'
    | 'flame'
    | 'wifi'
    | 'book'
    | 'zap'
    | 'monitor'
    | 'gift'
    | 'receipt'
    | 'baby'
    | 'film'
    | 'briefcase'
    | 'paw'
    | 'key'
    | 'megaphone'
    | 'phone'
    | 'plane';
  label: Record<Language, string>;
}

export const MONTHLY_LIMIT_CATEGORIES: MonthlyLimitCategory[] = [
  { id: 'food', color: '#F59E0B', icon: 'utensils', label: { ku: 'خواردن و خواردنەوە', ar: 'الطعام والشراب', en: 'Food & Drinks' } },
  { id: 'transport', color: '#14B8A6', icon: 'bus', label: { ku: 'گواستنەوە', ar: 'المواصلات', en: 'Transport' } },
  { id: 'fuel', color: '#3730A3', icon: 'fuel', label: { ku: 'بەنزین', ar: 'الوقود', en: 'Fuel' } },
  { id: 'other', color: '#EF4444', icon: 'grid', label: { ku: 'خەرجی تر', ar: 'مصاريف أخرى', en: 'Other Expenses' } },
  { id: 'health', color: '#10B981', icon: 'heart', label: { ku: 'تەندروستی', ar: 'الصحة', en: 'Health' } },
  { id: 'beauty', color: '#EC4899', icon: 'sparkles', label: { ku: 'ماکیاژ', ar: 'التجميل', en: 'Beauty' } },
  { id: 'shopping', color: '#06B6D4', icon: 'bag', label: { ku: 'بازارکردن', ar: 'التسوق', en: 'Shopping' } },
  { id: 'cigarettes', color: '#64748B', icon: 'flame', label: { ku: 'جگەرە', ar: 'السجائر', en: 'Cigarettes' } },
  { id: 'internet', color: '#78350F', icon: 'wifi', label: { ku: 'ئینتەرنێت', ar: 'الإنترنت', en: 'Internet' } },
  { id: 'books', color: '#6366F1', icon: 'book', label: { ku: 'کتێب', ar: 'الكتب', en: 'Books' } },
  { id: 'electricity', color: '#EAB308', icon: 'zap', label: { ku: 'کارەبا', ar: 'الكهرباء', en: 'Electricity' } },
  { id: 'electronics', color: '#F97316', icon: 'monitor', label: { ku: 'ئەلیکترۆنیات', ar: 'الإلكترونيات', en: 'Electronics' } },
  { id: 'gifts', color: '#F43F5E', icon: 'gift', label: { ku: 'دیاری', ar: 'الهدايا', en: 'Gifts' } },
  { id: 'bills', color: '#38BDF8', icon: 'receipt', label: { ku: 'پسوولە', ar: 'الفواتير', en: 'Bills' } },
  { id: 'kids', color: '#84CC16', icon: 'baby', label: { ku: 'منداڵ', ar: 'الأطفال', en: 'Kids' } },
  { id: 'cinema', color: '#EA580C', icon: 'film', label: { ku: 'سینەما', ar: 'السينما', en: 'Cinema' } },
  { id: 'office', color: '#A855F7', icon: 'briefcase', label: { ku: 'نووسینگە', ar: 'المكتب', en: 'Office' } },
  { id: 'pets', color: '#9333EA', icon: 'paw', label: { ku: 'ئاژەڵی ماڵی', ar: 'الحيوانات الأليفة', en: 'Pets' } },
  { id: 'rent', color: '#6D28D9', icon: 'key', label: { ku: 'کرێ', ar: 'الإيجار', en: 'Rent' } },
  { id: 'sponsor', color: '#0284C7', icon: 'megaphone', label: { ku: 'سپۆنسەر', ar: 'إعلانات وسبونسر', en: 'Sponsor' } },
  { id: 'phone', color: '#FBBF24', icon: 'phone', label: { ku: 'تەلەفۆن', ar: 'الهاتف', en: 'Phone' } },
  { id: 'travel', color: '#2DD4BF', icon: 'plane', label: { ku: 'گەشت', ar: 'السفر', en: 'Travel' } },
];
