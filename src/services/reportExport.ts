import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Transaction } from '../types';

function csvCell(val: unknown): string {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function writeAndShare(filename: string, content: string, mimeType: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  file.write(content);
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
  }
}

export async function exportTransactionsExcelCsv(
  transactions: Transaction[],
  filename = `jzdanakam_report_${new Date().toISOString().slice(0, 10)}.csv`
): Promise<void> {
  const headers = ['Date', 'Type', 'Title', 'Category', 'Wallet', 'Amount', 'Currency', 'Person', 'Note'];
  const rows = transactions.map((tx) =>
    [
      tx.createdAt.slice(0, 16).replace('T', ' '),
      tx.type,
      tx.title,
      tx.category,
      tx.walletId.toUpperCase(),
      tx.amount,
      tx.currency,
      tx.personName || '',
      tx.note || '',
    ]
      .map(csvCell)
      .join(',')
  );
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  await writeAndShare(filename, csv, 'text/csv');
}

export async function exportTransactionsPrintableHtml(
  transactions: Transaction[],
  reportTitle: string
): Promise<void> {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of transactions) {
    if (tx.currency !== 'IQD') continue;
    if (tx.type === 'income') totalIncome += tx.amount;
    if (tx.type === 'expense') totalExpense += tx.amount;
  }

  const rowsHtml = transactions
    .map(
      (tx) => `
      <tr>
        <td>${escHtml(tx.createdAt.slice(0, 10))}</td>
        <td>${escHtml(tx.type)}</td>
        <td>${escHtml(tx.title)}</td>
        <td>${escHtml(tx.walletId.toUpperCase())}</td>
        <td>${tx.amount.toLocaleString('en-US')} ${escHtml(tx.currency)}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="ku" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>${escHtml(reportTitle)}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; padding: 24px; color: #0f172a; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  .summary { display: flex; gap: 16px; margin: 14px 0 20px; }
  .box { padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
  th { background: #f1f5f9; }
</style>
</head>
<body>
  <h1>${escHtml(reportTitle)}</h1>
  <div>${new Date().toISOString().slice(0, 10)} • Jzdanakam</div>
  <div class="summary">
    <div class="box">کۆی داهات: <b>${totalIncome.toLocaleString('en-US')} IQD</b></div>
    <div class="box">کۆی خەرجی: <b>${totalExpense.toLocaleString('en-US')} IQD</b></div>
  </div>
  <table>
    <thead><tr><th>بەروار</th><th>جۆر</th><th>ناونیشان</th><th>جزدان</th><th>بڕ</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  await writeAndShare(`jzdanakam_report_${new Date().toISOString().slice(0, 10)}.html`, html, 'text/html');
}

export async function exportDebtsExcelCsv(
  debts: Transaction[],
  filename = `jzdanakam_debts_${new Date().toISOString().slice(0, 10)}.csv`
): Promise<void> {
  const headers = ['Date', 'Type', 'Person', 'Title', 'TotalAmount', 'SettledAmount', 'Remaining', 'Currency', 'Status', 'Note'];
  const rows = debts.map((d) => {
    const rem = Math.max(0, d.amount - d.settledAmount);
    return [
      d.createdAt.slice(0, 10),
      d.type === 'debt_given' ? 'OwedToMe' : 'IOwe',
      d.personName || d.title,
      d.title,
      d.amount,
      d.settledAmount,
      rem,
      d.currency,
      d.isSettled ? 'Settled' : 'Open',
      d.note || '',
    ]
      .map(csvCell)
      .join(',');
  });
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  await writeAndShare(filename, csv, 'text/csv');
}

export async function exportDebtsPrintableHtml(debts: Transaction[], title: string): Promise<void> {
  const rowsHtml = debts
    .map((d) => {
      const rem = Math.max(0, d.amount - d.settledAmount);
      return `
      <tr>
        <td>${escHtml(d.createdAt.slice(0, 10))}</td>
        <td>${escHtml(d.personName || d.title)}</td>
        <td>${d.amount.toLocaleString('en-US')} ${escHtml(d.currency)}</td>
        <td>${rem.toLocaleString('en-US')} ${escHtml(d.currency)}</td>
        <td>${d.isSettled ? 'پاکتاوکراو' : 'ماوە'}</td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="ku" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>${escHtml(title)}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; padding: 24px; color: #0f172a; }
  h1 { margin: 0 0 12px; font-size: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
  th { background: #f1f5f9; }
</style>
</head>
<body>
  <h1>${escHtml(title)}</h1>
  <table>
    <thead><tr><th>بەروار</th><th>کەس</th><th>کۆی گشتی</th><th>ماوە</th><th>دۆخ</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  await writeAndShare(`jzdanakam_debts_${new Date().toISOString().slice(0, 10)}.html`, html, 'text/html');
}
