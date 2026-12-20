import { ThemeMode, WalletId } from '../types';

export const FONTS = {
  regular: 'Bahij-Regular',
  bold: 'Bahij-Bold',
};

export interface AppTheme {
  mode: ThemeMode;
  bg: string;
  bgSecondary: string;
  bgGradient: [string, string, string];
  glassBg: string;
  glassBgStrong: string;
  glassBorder: string;
  glassHighlight: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  inputBg: string;
  shadowColor: string;
}

export const LIGHT_THEME: AppTheme = {
  mode: 'light',
  bg: '#EEF3FA',
  bgSecondary: '#E3ECF8',
  bgGradient: ['#F4F8FF', '#E6EFFC', '#DCE8F8'],
  glassBg: 'rgba(255, 255, 255, 0.68)',
  glassBgStrong: 'rgba(255, 255, 255, 0.86)',
  glassBorder: 'rgba(255, 255, 255, 0.88)',
  glassHighlight: 'rgba(255, 255, 255, 0.95)',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#007AFF',
  primarySoft: 'rgba(0, 122, 255, 0.14)',
  success: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.15)',
  danger: '#EF4444',
  dangerSoft: 'rgba(239, 68, 68, 0.14)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.16)',
  info: '#6366F1',
  infoSoft: 'rgba(99, 102, 241, 0.14)',
  inputBg: 'rgba(255, 255, 255, 0.72)',
  shadowColor: 'rgba(15, 23, 42, 0.12)',
};

export const DARK_THEME: AppTheme = {
  mode: 'dark',
  bg: '#070B14',
  bgSecondary: '#0E1526',
  bgGradient: ['#060A12', '#0B1324', '#101B33'],
  glassBg: 'rgba(22, 32, 54, 0.64)',
  glassBgStrong: 'rgba(28, 40, 68, 0.84)',
  glassBorder: 'rgba(255, 255, 255, 0.16)',
  glassHighlight: 'rgba(255, 255, 255, 0.24)',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  primary: '#38BDF8',
  primarySoft: 'rgba(56, 189, 248, 0.18)',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.16)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.16)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.18)',
  info: '#818CF8',
  infoSoft: 'rgba(129, 140, 248, 0.18)',
  inputBg: 'rgba(15, 23, 42, 0.65)',
  shadowColor: 'rgba(0, 0, 0, 0.45)',
};

export interface WalletMeta {
  id: WalletId;
  gradient: [string, string];
  accent: string;
  badgeText: string;
}

export const WALLET_META: Record<WalletId, WalletMeta> = {
  fib: {
    id: 'fib',
    gradient: ['#059669', '#0D9488'],
    accent: '#10B981',
    badgeText: 'FIB',
  },
  fastpay: {
    id: 'fastpay',
    gradient: ['#E11D48', '#F97316'],
    accent: '#F43F5E',
    badgeText: 'FastPay',
  },
  qi: {
    id: 'qi',
    gradient: ['#D97706', '#EAB308'],
    accent: '#F59E0B',
    badgeText: 'Qi',
  },
  asiapay: {
    id: 'asiapay',
    gradient: ['#DC2626', '#B91C1C'],
    accent: '#EF4444',
    badgeText: 'AsiaPay',
  },
  cash: {
    id: 'cash',
    gradient: ['#2563EB', '#4F46E5'],
    accent: '#3B82F6',
    badgeText: 'Cash',
  },
};

export const WALLET_LOGOS: Partial<Record<WalletId, number>> = {
  fib: require('../../assets/payments/fib.jpg'),
  fastpay: require('../../assets/payments/fastpay.png'),
  qi: require('../../assets/payments/qi.png'),
  asiapay: require('../../assets/payments/asiapay.png'),
};
