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
  fullName: string;
  username: string;
  passwordHash: string;
  avatarColor: string;
  createdAt: string;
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

export interface BackupPayload {
  version: number;
  exportedAt: string;
  user: Omit<User, 'passwordHash'>;
  wallets: WalletBalance[];
  transactions: Transaction[];
}
