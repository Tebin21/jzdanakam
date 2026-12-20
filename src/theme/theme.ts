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
  bg: '#0C0C0F',
  bgSecondary: '#141418',
  bgGradient: ['#0B0B0E', '#101014', '#15151A'],
  glassBg: 'rgba(30, 30, 36, 0.68)',
  glassBgStrong: 'rgba(36, 36, 44, 0.84)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
  glassHighlight: 'rgba(255, 255, 255, 0.13)',
  text: '#EAEAF0',
  textSecondary: '#C4C4CE',
  textMuted: '#8E8E9A',
  primary: '#5AC8FA',
  primarySoft: 'rgba(90, 200, 250, 0.14)',
  success: '#4ADE80',
  successSoft: 'rgba(74, 222, 128, 0.12)',
  danger: '#FB7185',
  dangerSoft: 'rgba(251, 113, 133, 0.12)',
  warning: '#FCD34D',
  warningSoft: 'rgba(252, 211, 77, 0.13)',
  info: '#A5B4FC',
  infoSoft: 'rgba(165, 180, 252, 0.13)',
  inputBg: 'rgba(22, 22, 27, 0.78)',
  shadowColor: 'rgba(0, 0, 0, 0.4)',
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
