import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import {
  AdminUserRecord,
  AlertStyle,
  BackupPayload,
  CategoryItem,
  Currency,
  PlanItem,
  PlanPeriod,
  ReminderItem,
  Transaction,
  TransactionType,
  User,
  WalletBalance,
  WalletId,
  SavingsEntry,
} from '../types';

const DB_NAME = 'jzdanakam_v1.db';
let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  dbInstance = await SQLite.openDatabaseAsync(DB_NAME);
  await dbInstance.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      fullName TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      avatarColor TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wallets (
      userId TEXT NOT NULL,
      walletId TEXT NOT NULL,
      balanceIQD REAL NOT NULL DEFAULT 0,
      balanceUSD REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (userId, walletId)
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      walletId TEXT NOT NULL,
      toWalletId TEXT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      personName TEXT NOT NULL DEFAULT '',
      photoUri TEXT,
      isSettled INTEGER NOT NULL DEFAULT 0,
      settledAmount REAL NOT NULL DEFAULT 0,
      feeAmount REAL NOT NULL DEFAULT 0,
      dueDate TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT
    );
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      name TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      title TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      triggerAt TEXT NOT NULL,
      repeatCount INTEGER NOT NULL DEFAULT 1,
      alertStyle TEXT NOT NULL DEFAULT 'notification',
      isDone INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      targetAmount REAL NOT NULL DEFAULT 0,
      period TEXT NOT NULL DEFAULT 'monthly',
      periodLabel TEXT NOT NULL DEFAULT '',
      isCompleted INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS savings_logs (
      id TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL,
      walletId TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL
    );
  `);

  // Safe migrations for existing users table
  const alterCols = [
    'ALTER TABLE users ADD COLUMN isSuspended INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE users ADD COLUMN dailyLimit INTEGER NOT NULL DEFAULT -1',
    'ALTER TABLE users ADD COLUMN totalLimit INTEGER NOT NULL DEFAULT -1',
    'ALTER TABLE users ADD COLUMN planExpiresAt TEXT',
    'ALTER TABLE users ADD COLUMN lastLoginAt TEXT',
    'ALTER TABLE users ADD COLUMN paidAmount REAL NOT NULL DEFAULT 0',
    'ALTER TABLE users ADD COLUMN adminNote TEXT NOT NULL DEFAULT ""',
    'ALTER TABLE users ADD COLUMN isCustomOverride INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE users ADD COLUMN recoveryEmail TEXT',
    'ALTER TABLE users ADD COLUMN shortId TEXT',
    'ALTER TABLE transactions ADD COLUMN updatedAt TEXT',
    'ALTER TABLE transactions ADD COLUMN feeAmount REAL NOT NULL DEFAULT 0',
  ];
  for (const sql of alterCols) {
    try {
      await dbInstance.execAsync(sql);
    } catch {
      // Column already exists
    }
  }

  return dbInstance;
}

const AVATAR_COLORS = ['#007AFF', '#10B981', '#F43F5E', '#F59E0B', '#6366F1', '#8B5CF6'];

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function deriveShortId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) % 90000;
  }
  return String(10000 + Math.abs(h));
}

export async function hashPassword(password: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, password);
}

export async function listUsers(): Promise<User[]> {
  const db = await getDb();
  return db.getAllAsync<User>('SELECT * FROM users ORDER BY createdAt DESC');
}

export async function createUserAccount(
  fullName: string,
  username: string,
  password: string
): Promise<User> {
  const db = await getDb();
  const cleanUsername = username.trim().toLowerCase();
  const existing = await db.getFirstAsync<User>(
    'SELECT * FROM users WHERE username = ?',
    [cleanUsername]
  );
  if (existing) {
    throw new Error('USER_EXISTS');
  }

  const id = generateId('usr');
  const shortId = deriveShortId(id);
  const passwordHash = await hashPassword(password);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const createdAt = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO users (id, shortId, fullName, username, passwordHash, avatarColor, createdAt, isSuspended, dailyLimit, totalLimit, lastLoginAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, -1, -1, ?)`,
    [id, shortId, fullName.trim(), cleanUsername, passwordHash, avatarColor, createdAt, createdAt]
  );

  const defaultWallets: WalletId[] = ['cash', 'fastpay', 'qi', 'asiapay', 'fib'];
  for (const w of defaultWallets) {
    await db.runAsync(
      'INSERT INTO wallets (userId, walletId, balanceIQD, balanceUSD) VALUES (?, ?, 0, 0)',
      [id, w]
    );
  }

  return { id, shortId, fullName: fullName.trim(), username: cleanUsername, passwordHash, avatarColor, createdAt };
}

export async function authenticateUser(identifier: string, password: string): Promise<User> {
  const db = await getDb();
  const cleanIdentifier = identifier.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const user = await db.getFirstAsync<User>(
    'SELECT * FROM users WHERE (LOWER(username) = ? OR LOWER(recoveryEmail) = ?) AND passwordHash = ? LIMIT 1',
    [cleanIdentifier, cleanIdentifier, passwordHash]
  );
  if (!user) {
    throw new Error('INVALID_CREDS');
  }
  const now = new Date().toISOString();
  await db.runAsync('UPDATE users SET lastLoginAt = ? WHERE id = ?', [now, user.id]);
  return { ...user, lastLoginAt: now };
}

export async function getUserById(userId: string): Promise<User | null> {
  const db = await getDb();
  return db.getFirstAsync<User>('SELECT * FROM users WHERE id = ?', [userId]);
}

export async function getUserByUsername(identifier: string): Promise<User | null> {
  const db = await getDb();
  const clean = identifier.trim().toLowerCase();
  return db.getFirstAsync<User>(
    'SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(recoveryEmail) = ? LIMIT 1',
    [clean, clean]
  );
}

export async function upsertRemoteUserIntoLocal(input: {
  id: string;
  fullName: string;
  username: string;
  passwordHash: string;
  recoveryEmail?: string;
}): Promise<User> {
  const db = await getDb();
  const cleanUsername = input.username.trim().toLowerCase();
  const existing = await db.getFirstAsync<User>(
    'SELECT * FROM users WHERE id = ? OR LOWER(username) = ? LIMIT 1',
    [input.id, cleanUsername]
  );
  if (existing) {
    if (input.recoveryEmail) {
      await db.runAsync('UPDATE users SET recoveryEmail = ? WHERE id = ?', [
        input.recoveryEmail.trim().toLowerCase(),
        existing.id,
      ]);
    }
    return existing;
  }

  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const createdAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO users (id, fullName, username, passwordHash, avatarColor, createdAt, isSuspended, dailyLimit, totalLimit, lastLoginAt, recoveryEmail)
     VALUES (?, ?, ?, ?, ?, ?, 0, -1, -1, ?, ?)`,
    [
      input.id,
      input.fullName.trim() || cleanUsername,
      cleanUsername,
      input.passwordHash,
      avatarColor,
      createdAt,
      createdAt,
      input.recoveryEmail ? input.recoveryEmail.trim().toLowerCase() : null,
    ]
  );
  const defaultWallets: WalletId[] = ['cash', 'fastpay', 'qi', 'asiapay', 'fib'];
  for (const w of defaultWallets) {
    await db.runAsync(
      'INSERT OR IGNORE INTO wallets (userId, walletId, balanceIQD, balanceUSD) VALUES (?, ?, 0, 0)',
      [input.id, w]
    );
  }
  return {
    id: input.id,
    fullName: input.fullName.trim() || cleanUsername,
    username: cleanUsername,
    passwordHash: input.passwordHash,
    avatarColor,
    createdAt,
  };
}

export async function deleteUserAccount(userId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM transactions WHERE userId = ?', [userId]);
  await db.runAsync('DELETE FROM wallets WHERE userId = ?', [userId]);
  await db.runAsync('DELETE FROM categories WHERE userId = ?', [userId]);
  await db.runAsync('DELETE FROM reminders WHERE userId = ?', [userId]);
  await db.runAsync('DELETE FROM plans WHERE userId = ?', [userId]);
  await db.runAsync('DELETE FROM savings_logs WHERE userId = ?', [userId]);
  await db.runAsync('DELETE FROM users WHERE id = ?', [userId]);
}

export async function setUserRecoveryEmail(userId: string, email: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE users SET recoveryEmail = ? WHERE id = ?', [
    email.trim().toLowerCase(),
    userId,
  ]);
}

export async function findUserByRecoveryEmail(email: string): Promise<User | null> {
  const db = await getDb();
  const clean = email.trim().toLowerCase();
  const row = await db.getFirstAsync<User>(
    'SELECT * FROM users WHERE LOWER(recoveryEmail) = ? LIMIT 1',
    [clean]
  );
  return row ?? null;
}

export async function resetUserPasswordById(userId: string, newPassword: string): Promise<void> {
  const db = await getDb();
  const newHash = await hashPassword(newPassword);
  await db.runAsync('UPDATE users SET passwordHash = ? WHERE id = ?', [newHash, userId]);
}

export async function updateUserProfile(
  userId: string,
  fullName: string,
  newPassword?: string
): Promise<User | null> {
  const db = await getDb();
  const cleanName = fullName.trim();
  if (cleanName) {
    await db.runAsync('UPDATE users SET fullName = ? WHERE id = ?', [cleanName, userId]);
  }
  if (newPassword && newPassword.trim().length > 0) {
    const newHash = await hashPassword(newPassword.trim());
    await db.runAsync('UPDATE users SET passwordHash = ? WHERE id = ?', [newHash, userId]);
  }
  return getUserById(userId);
}

export async function getUserWallets(userId: string): Promise<WalletBalance[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<WalletBalance>(
    'SELECT walletId, balanceIQD, balanceUSD FROM wallets WHERE userId = ?',
    [userId]
  );
  const order: WalletId[] = ['cash', 'fastpay', 'qi', 'asiapay', 'fib'];
  return order.map((wid) => {
    const found = rows.find((r) => r.walletId === wid);
    return found ?? { walletId: wid, balanceIQD: 0, balanceUSD: 0 };
  });
}

async function adjustWalletBalance(
  userId: string,
  walletId: WalletId,
  currency: Currency,
  delta: number
): Promise<void> {
  const db = await getDb();
  const col = currency === 'IQD' ? 'balanceIQD' : 'balanceUSD';
  await db.runAsync(
    `INSERT INTO wallets (userId, walletId, balanceIQD, balanceUSD) VALUES (?, ?, 0, 0)
     ON CONFLICT(userId, walletId) DO NOTHING`,
    [userId, walletId]
  );
  await db.runAsync(
    `UPDATE wallets SET ${col} = ${col} + ? WHERE userId = ? AND walletId = ?`,
    [delta, userId, walletId]
  );
}

export async function setWalletBalance(
  userId: string,
  walletId: WalletId,
  balanceIQD: number,
  balanceUSD: number
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO wallets (userId, walletId, balanceIQD, balanceUSD) VALUES (?, ?, ?, ?)
     ON CONFLICT(userId, walletId) DO UPDATE SET balanceIQD = excluded.balanceIQD, balanceUSD = excluded.balanceUSD`,
    [userId, walletId, balanceIQD, balanceUSD]
  );
}

export async function getUserTransactions(userId: string): Promise<Transaction[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Omit<Transaction, 'isSettled'> & { isSettled: number }>(
    'SELECT * FROM transactions WHERE userId = ? ORDER BY createdAt DESC',
    [userId]
  );
  return rows.map((r) => ({ ...r, isSettled: r.isSettled === 1, feeAmount: Number(r.feeAmount ?? 0) }));
}

export interface CreateTransactionInput {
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
  dueDate?: string | null;
}

export async function addTransaction(input: CreateTransactionInput): Promise<Transaction> {
  const db = await getDb();
  const id = generateId('tx');
  const createdAt = new Date().toISOString();
  const feeAmount = Math.max(0, Number(input.feeAmount ?? 0) || 0);

  await db.runAsync(
    `INSERT INTO transactions (
      id, userId, type, amount, feeAmount, currency, walletId, toWalletId,
      category, title, note, personName, photoUri, isSettled, settledAmount, dueDate, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [
      id,
      input.userId,
      input.type,
      input.amount,
      feeAmount,
      input.currency,
      input.walletId,
      input.toWalletId ?? null,
      input.category,
      input.title,
      input.note,
      input.personName,
      input.photoUri ?? null,
      input.dueDate ?? null,
      createdAt,
    ]
  );

  // Update wallet balances based on transaction type (debts are kept separate from Cash until settled/paid)
  if (input.type === 'income') {
    await adjustWalletBalance(input.userId, input.walletId, input.currency, input.amount - feeAmount);
  } else if (input.type === 'expense') {
    await adjustWalletBalance(input.userId, input.walletId, input.currency, -input.amount);
  } else if (input.type === 'transfer' && input.toWalletId) {
    await adjustWalletBalance(input.userId, input.walletId, input.currency, -(input.amount + feeAmount));
    await adjustWalletBalance(input.userId, input.toWalletId, input.currency, input.amount);
  }

  return {
    id,
    userId: input.userId,
    type: input.type,
    amount: input.amount,
    feeAmount,
    currency: input.currency,
    walletId: input.walletId,
    toWalletId: input.toWalletId ?? null,
    category: input.category,
    title: input.title,
    note: input.note,
    personName: input.personName,
    photoUri: input.photoUri ?? null,
    isSettled: false,
    settledAmount: 0,
    dueDate: input.dueDate ?? null,
    createdAt,
  };
}

export async function recordDebtPayment(
  userId: string,
  transactionId: string,
  payAmount: number,
  walletId?: WalletId
): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<Omit<Transaction, 'isSettled'> & { isSettled: number }>(
    'SELECT * FROM transactions WHERE id = ? AND userId = ?',
    [transactionId, userId]
  );
  if (!row) return;

  const remaining = Math.max(0, row.amount - row.settledAmount);
  const applied = Math.min(remaining, Math.max(0, payAmount));
  if (applied <= 0) return;

  const targetWalletId: WalletId = walletId ?? row.walletId;
  const newSettledAmount = row.settledAmount + applied;
  const isSettled = newSettledAmount >= row.amount ? 1 : 0;

  await db.runAsync(
    'UPDATE transactions SET settledAmount = ?, isSettled = ?, walletId = ? WHERE id = ? AND userId = ?',
    [newSettledAmount, isSettled, targetWalletId, transactionId, userId]
  );

  // If someone paid back debt_given -> wallet increases; if I paid back debt_taken -> wallet decreases
  if (row.type === 'debt_given') {
    await adjustWalletBalance(userId, targetWalletId, row.currency, applied);
  } else if (row.type === 'debt_taken') {
    await adjustWalletBalance(userId, targetWalletId, row.currency, -applied);
  }
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<Omit<Transaction, 'isSettled'> & { isSettled: number }>(
    'SELECT * FROM transactions WHERE id = ? AND userId = ?',
    [transactionId, userId]
  );
  if (!row) return;

  const oldFee = Math.max(0, Number(row.feeAmount ?? 0) || 0);

  // Reverse wallet impact (for debts, only settled payments affected the wallet)
  if (row.type === 'income') {
    await adjustWalletBalance(userId, row.walletId, row.currency, -(row.amount - oldFee));
  } else if (row.type === 'expense') {
    await adjustWalletBalance(userId, row.walletId, row.currency, row.amount);
  } else if (row.type === 'debt_given') {
    if (row.settledAmount > 0) {
      await adjustWalletBalance(userId, row.walletId, row.currency, -row.settledAmount);
    }
  } else if (row.type === 'debt_taken') {
    if (row.settledAmount > 0) {
      await adjustWalletBalance(userId, row.walletId, row.currency, row.settledAmount);
    }
  } else if (row.type === 'transfer' && row.toWalletId) {
    await adjustWalletBalance(userId, row.walletId, row.currency, row.amount + oldFee);
    await adjustWalletBalance(userId, row.toWalletId, row.currency, -row.amount);
  }

  await db.runAsync('DELETE FROM transactions WHERE id = ? AND userId = ?', [transactionId, userId]);
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  updates: Omit<CreateTransactionInput, 'userId'>
): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<Omit<Transaction, 'isSettled'> & { isSettled: number }>(
    'SELECT * FROM transactions WHERE id = ? AND userId = ?',
    [transactionId, userId]
  );
  if (!row) return;

  const oldFee = Math.max(0, Number(row.feeAmount ?? 0) || 0);
  const newFee = Math.max(0, Number(updates.feeAmount ?? 0) || 0);

  // 1. Reverse previous wallet impact (for debts, only settled payments affected the wallet)
  if (row.type === 'income') {
    await adjustWalletBalance(userId, row.walletId, row.currency, -(row.amount - oldFee));
  } else if (row.type === 'expense') {
    await adjustWalletBalance(userId, row.walletId, row.currency, row.amount);
  } else if (row.type === 'debt_given') {
    if (row.settledAmount > 0) {
      await adjustWalletBalance(userId, row.walletId, row.currency, -row.settledAmount);
    }
  } else if (row.type === 'debt_taken') {
    if (row.settledAmount > 0) {
      await adjustWalletBalance(userId, row.walletId, row.currency, row.settledAmount);
    }
  } else if (row.type === 'transfer' && row.toWalletId) {
    await adjustWalletBalance(userId, row.walletId, row.currency, row.amount + oldFee);
    await adjustWalletBalance(userId, row.toWalletId, row.currency, -row.amount);
  }

  // 2. Apply updated wallet impact
  const nextSettled = Math.min(row.settledAmount, updates.amount);
  const nextIsSettled =
    (updates.type === 'debt_given' || updates.type === 'debt_taken') && nextSettled >= updates.amount
      ? 1
      : 0;

  if (updates.type === 'income') {
    await adjustWalletBalance(userId, updates.walletId, updates.currency, updates.amount - newFee);
  } else if (updates.type === 'expense') {
    await adjustWalletBalance(userId, updates.walletId, updates.currency, -updates.amount);
  } else if (updates.type === 'debt_given') {
    if (nextSettled > 0) {
      await adjustWalletBalance(userId, updates.walletId, updates.currency, nextSettled);
    }
  } else if (updates.type === 'debt_taken') {
    if (nextSettled > 0) {
      await adjustWalletBalance(userId, updates.walletId, updates.currency, -nextSettled);
    }
  } else if (updates.type === 'transfer' && updates.toWalletId) {
    await adjustWalletBalance(userId, updates.walletId, updates.currency, -(updates.amount + newFee));
    await adjustWalletBalance(userId, updates.toWalletId, updates.currency, updates.amount);
  }

  const updatedAt = new Date().toISOString();
  await db.runAsync(
    `UPDATE transactions SET
      type = ?, amount = ?, feeAmount = ?, currency = ?, walletId = ?, toWalletId = ?,
      category = ?, title = ?, note = ?, personName = ?, photoUri = ?,
      settledAmount = ?, isSettled = ?, dueDate = ?, updatedAt = ?
     WHERE id = ? AND userId = ?`,
    [
      updates.type,
      updates.amount,
      newFee,
      updates.currency,
      updates.walletId,
      updates.toWalletId ?? null,
      updates.category,
      updates.title,
      updates.note,
      updates.personName,
      updates.photoUri ?? null,
      nextSettled,
      nextIsSettled,
      updates.dueDate ?? null,
      updatedAt,
      transactionId,
      userId,
    ]
  );
}

const DEFAULT_CATEGORY_KEYS = [
  'catShopping',
  'catFood',
  'catBills',
  'catTransport',
  'catHealth',
  'catSalary',
  'catBusiness',
  'catGift',
  'catOther',
];

export async function getUserCategories(userId: string): Promise<CategoryItem[]> {
  const db = await getDb();
  const existing = await db.getAllAsync<{ id: string; userId: string; name: string; createdAt: string }>(
    'SELECT * FROM categories WHERE userId = ? ORDER BY createdAt ASC',
    [userId]
  );

  if (existing.length === 0) {
    const now = new Date().toISOString();
    for (const key of DEFAULT_CATEGORY_KEYS) {
      await db.runAsync(
        'INSERT INTO categories (id, userId, name, createdAt) VALUES (?, ?, ?, ?)',
        [generateId('cat'), userId, key, now]
      );
    }
  }

  return db.getAllAsync<CategoryItem>(
    `SELECT c.id, c.userId, c.name, c.createdAt,
            (SELECT COUNT(*) FROM transactions t WHERE t.userId = c.userId AND t.category = c.name) AS usageCount
     FROM categories c
     WHERE c.userId = ?
     ORDER BY c.createdAt ASC`,
    [userId]
  );
}

export async function addUserCategory(userId: string, name: string): Promise<CategoryItem> {
  const db = await getDb();
  const clean = name.trim();
  const existing = await db.getFirstAsync<CategoryItem>(
    `SELECT c.id, c.userId, c.name, c.createdAt, 0 AS usageCount
     FROM categories c WHERE c.userId = ? AND LOWER(c.name) = LOWER(?)`,
    [userId, clean]
  );
  if (existing) return existing;

  const id = generateId('cat');
  const createdAt = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO categories (id, userId, name, createdAt) VALUES (?, ?, ?, ?)',
    [id, userId, clean, createdAt]
  );
  return { id, userId, name: clean, usageCount: 0, createdAt };
}

export async function deleteUserCategory(userId: string, categoryId: string): Promise<void> {
  const db = await getDb();
  const cat = await db.getFirstAsync<{ id: string; name: string }>(
    'SELECT id, name FROM categories WHERE id = ? AND userId = ?',
    [categoryId, userId]
  );
  if (!cat) return;

  const countRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM transactions WHERE userId = ? AND category = ?',
    [userId, cat.name]
  );
  if (countRow && countRow.cnt > 0) {
    throw new Error('CATEGORY_IN_USE');
  }

  await db.runAsync('DELETE FROM categories WHERE id = ? AND userId = ?', [categoryId, userId]);
}

export async function getUserReminders(userId: string): Promise<ReminderItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Omit<ReminderItem, 'isDone'> & { isDone: number }>(
    'SELECT * FROM reminders WHERE userId = ? ORDER BY triggerAt ASC',
    [userId]
  );
  return rows.map((r) => ({ ...r, isDone: r.isDone === 1 }));
}

export async function addUserReminder(input: {
  userId: string;
  title: string;
  note: string;
  amount: number;
  triggerAt: string;
  repeatCount: number;
  alertStyle: AlertStyle;
}): Promise<ReminderItem> {
  const db = await getDb();
  const id = generateId('rem');
  const createdAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO reminders (id, userId, title, note, amount, triggerAt, repeatCount, alertStyle, isDone, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      id,
      input.userId,
      input.title.trim(),
      input.note.trim(),
      input.amount,
      input.triggerAt,
      input.repeatCount,
      input.alertStyle,
      createdAt,
    ]
  );
  return { ...input, id, isDone: false, createdAt };
}

export async function toggleUserReminderDone(userId: string, reminderId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE reminders SET isDone = CASE WHEN isDone = 1 THEN 0 ELSE 1 END WHERE id = ? AND userId = ?',
    [reminderId, userId]
  );
}

export async function deleteUserReminder(userId: string, reminderId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM reminders WHERE id = ? AND userId = ?', [reminderId, userId]);
}

export async function getUserPlans(userId: string): Promise<PlanItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Omit<PlanItem, 'isCompleted'> & { isCompleted: number }>(
    'SELECT * FROM plans WHERE userId = ? ORDER BY createdAt DESC',
    [userId]
  );
  return rows.map((r) => ({ ...r, isCompleted: r.isCompleted === 1 }));
}

export async function addUserPlan(input: {
  userId: string;
  title: string;
  description: string;
  targetAmount: number;
  period: PlanPeriod;
  periodLabel: string;
}): Promise<PlanItem> {
  const db = await getDb();
  const id = generateId('pln');
  const createdAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO plans (id, userId, title, description, targetAmount, period, periodLabel, isCompleted, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      id,
      input.userId,
      input.title.trim(),
      input.description.trim(),
      input.targetAmount,
      input.period,
      input.periodLabel.trim(),
      createdAt,
    ]
  );
  return { ...input, id, isCompleted: false, createdAt };
}

export async function toggleUserPlanCompleted(userId: string, planId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE plans SET isCompleted = CASE WHEN isCompleted = 1 THEN 0 ELSE 1 END WHERE id = ? AND userId = ?',
    [planId, userId]
  );
}

export async function deleteUserPlan(userId: string, planId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM plans WHERE id = ? AND userId = ?', [planId, userId]);
}

export async function getUserSavingsLogs(userId: string): Promise<SavingsEntry[]> {
  const db = await getDb();
  return db.getAllAsync<SavingsEntry>(
    'SELECT * FROM savings_logs WHERE userId = ? ORDER BY createdAt DESC',
    [userId]
  );
}

export async function addSavingsEntry(input: {
  userId: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  currency: Currency;
  walletId: WalletId;
  note: string;
}): Promise<SavingsEntry> {
  const db = await getDb();
  const id = generateId('sav');
  const createdAt = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO savings_logs (id, userId, type, amount, currency, walletId, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.userId, input.type, input.amount, input.currency, input.walletId, input.note, createdAt]
  );

  // Deposit moves money from wallet -> Safe; Withdraw moves money from Safe -> wallet
  const delta = input.type === 'deposit' ? -input.amount : input.amount;
  await adjustWalletBalance(input.userId, input.walletId, input.currency, delta);

  return {
    id,
    userId: input.userId,
    type: input.type,
    amount: input.amount,
    currency: input.currency,
    walletId: input.walletId,
    note: input.note,
    createdAt,
  };
}

export async function deleteSavingsEntry(userId: string, entryId: string): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<SavingsEntry>(
    'SELECT * FROM savings_logs WHERE id = ? AND userId = ?',
    [entryId, userId]
  );
  if (!row) return;

  const reverseDelta = row.type === 'deposit' ? row.amount : -row.amount;
  await adjustWalletBalance(userId, row.walletId, row.currency, reverseDelta);
  await db.runAsync('DELETE FROM savings_logs WHERE id = ? AND userId = ?', [entryId, userId]);
}

export type LimitCheckResult =
  | { allowed: true }
  | {
      allowed: false;
      reason: 'ACCOUNT_SUSPENDED' | 'PLAN_EXPIRED' | 'DAILY_LIMIT_REACHED' | 'TOTAL_LIMIT_REACHED';
      todayCount: number;
      totalCount: number;
      dailyLimit: number;
      totalLimit: number;
    };

export async function checkUserCanAddTransaction(userId: string): Promise<LimitCheckResult> {
  const db = await getDb();
  const u = await db.getFirstAsync<{
    isSuspended: number;
    dailyLimit: number;
    totalLimit: number;
    planExpiresAt: string | null;
  }>('SELECT isSuspended, dailyLimit, totalLimit, planExpiresAt FROM users WHERE id = ?', [userId]);

  if (!u) return { allowed: true };

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM transactions WHERE userId = ? AND substr(createdAt, 1, 10) = ?`,
    [userId, todayKey]
  );
  const totalRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM transactions WHERE userId = ?`,
    [userId]
  );
  const todayCount = todayRow?.cnt ?? 0;
  const totalCount = totalRow?.cnt ?? 0;

  if (u.isSuspended === 1) {
    return {
      allowed: false,
      reason: 'ACCOUNT_SUSPENDED',
      todayCount,
      totalCount,
      dailyLimit: u.dailyLimit,
      totalLimit: u.totalLimit,
    };
  }

  const hasActivePro = u.planExpiresAt ? new Date(u.planExpiresAt).getTime() > Date.now() : false;
  if (u.planExpiresAt && !hasActivePro) {
    return {
      allowed: false,
      reason: 'PLAN_EXPIRED',
      todayCount,
      totalCount,
      dailyLimit: u.dailyLimit,
      totalLimit: u.totalLimit,
    };
  }

  if (!hasActivePro && u.dailyLimit > 0 && todayCount >= u.dailyLimit) {
    return {
      allowed: false,
      reason: 'DAILY_LIMIT_REACHED',
      todayCount,
      totalCount,
      dailyLimit: u.dailyLimit,
      totalLimit: u.totalLimit,
    };
  }

  if (!hasActivePro && u.totalLimit > 0 && totalCount >= u.totalLimit) {
    return {
      allowed: false,
      reason: 'TOTAL_LIMIT_REACHED',
      todayCount,
      totalCount,
      dailyLimit: u.dailyLimit,
      totalLimit: u.totalLimit,
    };
  }

  return { allowed: true };
}

export async function getAdminUserRecord(userId: string): Promise<AdminUserRecord | null> {
  const db = await getDb();
  const u = await db.getFirstAsync<{
    id: string;
    shortId: string | null;
    fullName: string;
    username: string;
    createdAt: string;
    lastLoginAt: string | null;
    isSuspended: number;
    dailyLimit: number;
    totalLimit: number;
    planExpiresAt: string | null;
    paidAmount: number;
    adminNote: string;
    isCustomOverride: number;
  }>(
    'SELECT id, shortId, fullName, username, createdAt, lastLoginAt, isSuspended, dailyLimit, totalLimit, planExpiresAt, paidAmount, adminNote, isCustomOverride FROM users WHERE id = ?',
    [userId]
  );
  if (!u) return null;

  const shortId = u.shortId || deriveShortId(u.id);
  if (!u.shortId) {
    await db.runAsync('UPDATE users SET shortId = ? WHERE id = ?', [shortId, u.id]).catch(() => {});
  }

  const wallets = await getUserWallets(userId);
  const txs = await getUserTransactions(userId);
  const todayKey = new Date().toISOString().slice(0, 10);

  let todayCount = 0;
  let incomeIQD = 0;
  let expenseIQD = 0;
  for (const tx of txs) {
    if (tx.createdAt.slice(0, 10) === todayKey) todayCount++;
    if (tx.currency === 'IQD') {
      if (tx.type === 'income') incomeIQD += tx.amount;
      else if (tx.type === 'expense') expenseIQD += tx.amount;
    }
  }
  const totalBalanceIQD = wallets.reduce((acc, w) => acc + w.balanceIQD, 0);

  return {
    id: u.id,
    shortId,
    fullName: u.fullName,
    username: u.username,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    isSuspended: u.isSuspended === 1,
    dailyLimit: u.dailyLimit ?? -1,
    totalLimit: u.totalLimit ?? -1,
    planExpiresAt: u.planExpiresAt ?? null,
    paidAmount: u.paidAmount ?? 0,
    adminNote: u.adminNote ?? '',
    isCustomOverride: u.isCustomOverride === 1,
    todayCount,
    totalCount: txs.length,
    totalBalanceIQD,
    incomeIQD,
    expenseIQD,
    wallets,
  };
}

export async function getAllAdminUserRecords(): Promise<AdminUserRecord[]> {
  const users = await listUsers();
  const records: AdminUserRecord[] = [];
  for (const u of users) {
    const rec = await getAdminUserRecord(u.id);
    if (rec) records.push(rec);
  }
  return records;
}

export async function updateUserAdminSettings(
  userId: string,
  patch: {
    isSuspended?: boolean;
    dailyLimit?: number;
    totalLimit?: number;
    planExpiresAt?: string | null;
    paidAmount?: number;
    adminNote?: string;
    isCustomOverride?: boolean;
  }
): Promise<void> {
  const db = await getDb();
  if (patch.isSuspended !== undefined) {
    await db.runAsync('UPDATE users SET isSuspended = ? WHERE id = ?', [
      patch.isSuspended ? 1 : 0,
      userId,
    ]);
  }
  if (patch.dailyLimit !== undefined) {
    await db.runAsync('UPDATE users SET dailyLimit = ? WHERE id = ?', [patch.dailyLimit, userId]);
  }
  if (patch.totalLimit !== undefined) {
    await db.runAsync('UPDATE users SET totalLimit = ? WHERE id = ?', [patch.totalLimit, userId]);
  }
  if (patch.planExpiresAt !== undefined) {
    await db.runAsync('UPDATE users SET planExpiresAt = ? WHERE id = ?', [
      patch.planExpiresAt,
      userId,
    ]);
  }
  if (patch.paidAmount !== undefined) {
    await db.runAsync('UPDATE users SET paidAmount = ? WHERE id = ?', [patch.paidAmount, userId]);
  }
  if (patch.adminNote !== undefined) {
    await db.runAsync('UPDATE users SET adminNote = ? WHERE id = ?', [patch.adminNote, userId]);
  }
  if (patch.isCustomOverride !== undefined) {
    await db.runAsync('UPDATE users SET isCustomOverride = ? WHERE id = ?', [
      patch.isCustomOverride ? 1 : 0,
      userId,
    ]);
  }
}

export async function applyLimitsToAllUsers(
  dailyLimit: number,
  totalLimit: number,
  preserveCustom = true
): Promise<void> {
  const db = await getDb();
  if (preserveCustom) {
    await db.runAsync(
      'UPDATE users SET dailyLimit = ?, totalLimit = ? WHERE isCustomOverride = 0 AND (planExpiresAt IS NULL OR planExpiresAt = "")',
      [dailyLimit, totalLimit]
    );
  } else {
    await db.runAsync('UPDATE users SET dailyLimit = ?, totalLimit = ?', [dailyLimit, totalLimit]);
  }
}

export async function exportUserBackup(userId: string): Promise<BackupPayload> {
  const user = await getUserById(userId);
  if (!user) throw new Error('USER_NOT_FOUND');
  const [wallets, transactions, categories, reminders, plans] = await Promise.all([
    getUserWallets(userId),
    getUserTransactions(userId),
    getUserCategories(userId),
    getUserReminders(userId),
    getUserPlans(userId),
  ]);
  const { passwordHash: _ignored, ...safeUser } = user;
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    user: safeUser,
    wallets,
    transactions,
    categories,
    reminders,
    plans,
  };
}

export async function importUserBackup(userId: string, payload: BackupPayload): Promise<void> {
  const db = await getDb();
  for (const w of payload.wallets ?? []) {
    await setWalletBalance(userId, w.walletId, w.balanceIQD, w.balanceUSD);
  }
  await db.runAsync('DELETE FROM transactions WHERE userId = ?', [userId]);
  for (const tx of payload.transactions ?? []) {
    await db.runAsync(
      `INSERT OR REPLACE INTO transactions (
        id, userId, type, amount, feeAmount, currency, walletId, toWalletId,
        category, title, note, personName, photoUri, isSettled, settledAmount, dueDate, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.id,
        userId,
        tx.type,
        tx.amount,
        tx.feeAmount ?? 0,
        tx.currency,
        tx.walletId,
        tx.toWalletId ?? null,
        tx.category,
        tx.title,
        tx.note ?? '',
        tx.personName ?? '',
        tx.photoUri ?? null,
        tx.isSettled ? 1 : 0,
        tx.settledAmount ?? 0,
        tx.dueDate ?? null,
        tx.createdAt,
      ]
    );
  }

  if (Array.isArray(payload.categories) && payload.categories.length > 0) {
    await db.runAsync('DELETE FROM categories WHERE userId = ?', [userId]);
    for (const c of payload.categories) {
      await db.runAsync(
        'INSERT OR REPLACE INTO categories (id, userId, name, createdAt) VALUES (?, ?, ?, ?)',
        [c.id, userId, c.name, c.createdAt ?? new Date().toISOString()]
      );
    }
  }

  if (Array.isArray(payload.reminders) && payload.reminders.length > 0) {
    await db.runAsync('DELETE FROM reminders WHERE userId = ?', [userId]);
    for (const r of payload.reminders) {
      await db.runAsync(
        'INSERT OR REPLACE INTO reminders (id, userId, title, note, amount, triggerAt, repeatCount, alertStyle, isDone, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          r.id,
          userId,
          r.title,
          r.note ?? '',
          r.amount ?? 0,
          r.triggerAt,
          r.repeatCount ?? 1,
          r.alertStyle ?? 'notification',
          r.isDone ? 1 : 0,
          r.createdAt,
        ]
      );
    }
  }

  if (Array.isArray(payload.plans) && payload.plans.length > 0) {
    await db.runAsync('DELETE FROM plans WHERE userId = ?', [userId]);
    for (const p of payload.plans) {
      await db.runAsync(
        'INSERT OR REPLACE INTO plans (id, userId, title, description, targetAmount, period, periodLabel, isCompleted, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          p.id,
          userId,
          p.title,
          p.description ?? '',
          p.targetAmount ?? 0,
          p.period,
          p.periodLabel,
          p.isCompleted ? 1 : 0,
          p.createdAt,
        ]
      );
    }
  }
}
