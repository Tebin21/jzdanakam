export type Language = 'ku' | 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export type WalletId = 'fib' | 'fastpay' | 'qi' | 'asiapay' | 'cash';
export type Currency = 'IQD' | 'USD';

export type TransactionType =
  | 'expense'
  | 'income'
  | 'debt_given' // قەرزم داوە بە خەڵک (قەرزم لای خەڵکە)
  | 'debt_taken' // قەرزم وەرگرتووە (قەرزم لەسەرە)
  | 'transfer';

export interface User {
  id: string;
  shortId?: string;
  fullName: string;
  username: string;
  passwordHash: string;
  avatarColor: string;
  createdAt: string;
  isSuspended?: boolean;
  dailyLimit?: number; // -1 = unlimited, default 4 when enforced or -1
  totalLimit?: number; // -1 = unlimited
  planExpiresAt?: string | null; // ISO date for monthly upgrade
  lastLoginAt?: string | null;
  paidAmount?: number;
  adminNote?: string;
  isCustomOverride?: boolean;
}

export interface AdminUserRecord {
  id: string;
  shortId: string;
  fullName: string;
  username: string;
  createdAt: string;
  lastLoginAt: string | null;
  isSuspended: boolean;
  dailyLimit: number;
  totalLimit: number;
  planExpiresAt: string | null;
  paidAmount: number;
  adminNote: string;
  isCustomOverride: boolean;
  todayCount: number;
  totalCount: number;
  totalBalanceIQD: number;
  incomeIQD: number;
  expenseIQD: number;
  wallets: WalletBalance[];
}

export interface GlobalAdminPolicy {
  defaultDailyLimit: number; // e.g., 4 or -1
  defaultTotalLimit: number; // e.g., -1
}

export interface WalletBalance {
  walletId: WalletId;
  balanceIQD: number;
  balanceUSD: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  feeAmount?: number;
  currency: Currency;
  walletId: WalletId;
  toWalletId?: WalletId | null;
  category: string;
  title: string;
  note: string;
  personName: string;
  photoUri?: string | null;
  isSettled: boolean;
  settledAmount: number;
  dueDate?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CategoryItem {
  id: string;
  userId: string;
  name: string;
  usageCount: number;
  createdAt: string;
}

export type AlertStyle = 'notification' | 'alarm';

export interface ReminderItem {
  id: string;
  userId: string;
  title: string;
  note: string;
  amount: number;
  triggerAt: string; // ISO timestamp
  repeatCount: number; // how many times to notify/ring (1, 2, 3, 5, etc.)
  alertStyle: AlertStyle;
  isDone: boolean;
  createdAt: string;
}

export type PlanPeriod = 'monthly' | 'yearly';

export interface PlanItem {
  id: string;
  userId: string;
  title: string;
  description: string;
  targetAmount: number;
  period: PlanPeriod;
  periodLabel: string; // e.g. '2026-12' or '2026'
  isCompleted: boolean;
  createdAt: string;
}

export interface SavingsEntry {
  id: string;
  userId: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  currency: Currency;
  walletId: WalletId;
  note: string;
  createdAt: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  user: Omit<User, 'passwordHash'>;
  wallets: WalletBalance[];
  transactions: Transaction[];
  categories?: CategoryItem[];
  reminders?: ReminderItem[];
  plans?: PlanItem[];
}
