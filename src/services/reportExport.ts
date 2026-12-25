import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Language, Transaction, TransactionType } from '../types';

function csvCell(val: unknown): string {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTypeLabel(type: TransactionType, lang: Language): string {
  if (lang === 'ar') {
    if (type === 'income') return 'دخل';
    if (type === 'expense') return 'مصروف';
    if (type === 'debt_given') return 'دين لي';
    if (type === 'debt_taken') return 'دين عليّ';
    return 'تحويل';
  }
  if (lang === 'en') {
    if (type === 'income') return 'Income';
    if (type === 'expense') return 'Expense';
    if (type === 'debt_given') return 'Owed To Me';
    if (type === 'debt_taken') return 'I Owe';
    return 'Transfer';
  }
  if (type === 'income') return 'داهات';
  if (type === 'expense') return 'خەرجی';
  if (type === 'debt_given') return 'قەرزم لای خەڵکە';
  if (type === 'debt_taken') return 'قەرزم لەسەرە';
  return 'گواستنەوە';
}

function getWalletLabel(walletId: string, lang: Language): string {
  if (walletId === 'cash') {
    return lang === 'ar' ? 'نقدي' : lang === 'en' ? 'Cash' : 'کاش';
  }
  if (walletId === 'qi') return 'Qi Card';
  if (walletId === 'fib') return 'FIB';
  if (walletId === 'fastpay') return 'FastPay';
  if (walletId === 'asiapay') return 'AsiaPay';
  return walletId.toUpperCase();
}

async function writeAndShare(filename: string, content: string, mimeType: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  file.write(content);
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
  }
}

async function generateAndSharePdf(html: string, pdfFilename: string): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Print = require('expo-print') as typeof import('expo-print');
    if (Print && typeof Print.printToFileAsync === 'function') {
      const { uri } = await Print.printToFileAsync({ html });
      if (uri && canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
          dialogTitle: pdfFilename,
        });
        return;
      }
    }
  } catch {
    // Fallback to HTML share if running in an older binary without expo-print
  }
  await writeAndShare(pdfFilename.replace(/\.pdf$/i, '.html'), html, 'text/html');
}

export async function exportTransactionsExcelCsv(
  transactions: Transaction[],
  filename = `jzdanakam_report_${new Date().toISOString().slice(0, 10)}.csv`,
  lang: Language = 'ku'
): Promise<void> {
  const headers =
    lang === 'ar'
      ? ['التاريخ', 'النوع', 'العنوان', 'الفئة', 'المحفظة', 'المبلغ', 'العملة', 'الشخص', 'ملاحظة']
      : lang === 'en'
      ? ['Date', 'Type', 'Title', 'Category', 'Wallet', 'Amount', 'Currency', 'Person', 'Note']
      : ['بەروار', 'جۆر', 'ناونیشان', 'پۆل', 'جزدان', 'بڕ', 'دراو', 'کەس', 'تێبینی'];

  const rows = transactions.map((tx) =>
    [
      tx.createdAt.slice(0, 16).replace('T', ' '),
      getTypeLabel(tx.type, lang),
      tx.title,
      tx.category,
      getWalletLabel(tx.walletId, lang),
      tx.amount,
      tx.currency,
      tx.personName || '',
      tx.note || '',
    ]
      .map(csvCell)
      .join(',')
  );

  // UTF-8 BOM ensures Excel, Apple Numbers, and Google Sheets render Kurdish/Arabic perfectly
  const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
  await writeAndShare(filename, csv, 'text/csv');
}

export async function exportTransactionsPrintableHtml(
  transactions: Transaction[],
  reportTitle: string,
  lang: Language = 'ku',
  periodLabel?: string
): Promise<void> {
  const rtl = lang !== 'en';
  let totalIncomeIQD = 0;
  let totalExpenseIQD = 0;
  let totalIncomeUSD = 0;
  let totalExpenseUSD = 0;
  for (const tx of transactions) {
    if (tx.currency === 'USD') {
      if (tx.type === 'income') totalIncomeUSD += tx.amount;
      if (tx.type === 'expense') totalExpenseUSD += tx.amount;
    } else {
      if (tx.type === 'income') totalIncomeIQD += tx.amount;
      if (tx.type === 'expense') totalExpenseIQD += tx.amount;
    }
  }
  const netIQD = totalIncomeIQD - totalExpenseIQD;
  const netUSD = totalIncomeUSD - totalExpenseUSD;
  const hasUsd = totalIncomeUSD > 0 || totalExpenseUSD > 0;

  const L =
    lang === 'ar'
      ? {
          income: 'إجمالي الدخل',
          expense: 'إجمالي المصاريف',
          net: 'الصافي',
          date: 'التاريخ',
          type: 'النوع',
          title: 'العنوان',
          wallet: 'المحفظة',
          amount: 'المبلغ',
          empty: 'لا توجد معاملات في هذه الفترة',
          brand: 'تطبيق جزداناكەم • التقرير المالي',
        }
      : lang === 'en'
      ? {
          income: 'Total Income',
          expense: 'Total Expense',
          net: 'Net Balance',
          date: 'Date',
          type: 'Type',
          title: 'Title',
          wallet: 'Wallet',
          amount: 'Amount',
          empty: 'No transactions found in this period',
          brand: 'Jzdanakam • Financial Report',
        }
      : {
          income: 'کۆی داهات',
          expense: 'کۆی خەرجی',
          net: 'پوختە (داهات - خەرجی)',
          date: 'بەروار',
          type: 'جۆر',
          title: 'ناونیشان',
          wallet: 'جزدان',
          amount: 'بڕ',
          empty: 'هیچ مامەڵەیەک لەم ماوەیەدا تۆمار نەکراوە',
          brand: 'ئەپی جزدانەکەم • ڕاپۆرتی دارایی',
        };

  const rowsHtml = transactions.length
    ? transactions
        .map((tx) => {
          const badgeCls =
            tx.type === 'income'
              ? 'badge-inc'
              : tx.type === 'expense'
              ? 'badge-exp'
              : 'badge-neu';
          const detailParts = [tx.personName, tx.note].filter(Boolean).join(' • ');
          return `
      <tr>
        <td class="nowrap">${escHtml(tx.createdAt.slice(0, 16).replace('T', ' '))}</td>
        <td><span class="badge ${badgeCls}">${escHtml(getTypeLabel(tx.type, lang))}</span></td>
        <td>
          <div><b>${escHtml(tx.title)}</b></div>
          ${detailParts ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${escHtml(detailParts)}</div>` : ''}
        </td>
        <td>${escHtml(getWalletLabel(tx.walletId, lang))}</td>
        <td class="nowrap num"><b>${tx.amount.toLocaleString('en-US')}</b> ${escHtml(tx.currency)}</td>
      </tr>`;
        })
        .join('')
    : `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:24px;">${escHtml(L.empty)}</td></tr>`;

  const html = buildStyledHtmlDocument({
    lang,
    rtl,
    title: reportTitle,
    subtitle: `${periodLabel ? `${periodLabel} • ` : ''}${L.brand}`,
    summaryHtml: `
      <div class="stat-card inc">
        <div class="stat-lbl">${escHtml(L.income)}</div>
        <div class="stat-val">${totalIncomeIQD.toLocaleString('en-US')} IQD</div>
        ${hasUsd ? `<div class="stat-sub">$${totalIncomeUSD.toLocaleString('en-US')} USD</div>` : ''}
      </div>
      <div class="stat-card exp">
        <div class="stat-lbl">${escHtml(L.expense)}</div>
        <div class="stat-val">${totalExpenseIQD.toLocaleString('en-US')} IQD</div>
        ${hasUsd ? `<div class="stat-sub">$${totalExpenseUSD.toLocaleString('en-US')} USD</div>` : ''}
      </div>
      <div class="stat-card net">
        <div class="stat-lbl">${escHtml(L.net)}</div>
        <div class="stat-val">${netIQD.toLocaleString('en-US')} IQD</div>
        ${hasUsd ? `<div class="stat-sub">$${netUSD.toLocaleString('en-US')} USD</div>` : ''}
      </div>
    `,
    tableHeadHtml: `<tr><th>${escHtml(L.date)}</th><th>${escHtml(L.type)}</th><th>${escHtml(L.title)}</th><th>${escHtml(L.wallet)}</th><th>${escHtml(L.amount)}</th></tr>`,
    tableBodyHtml: rowsHtml,
  });

  await generateAndSharePdf(html, `jzdanakam_report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function exportDebtsExcelCsv(
  debts: Transaction[],
  filename = `jzdanakam_debts_${new Date().toISOString().slice(0, 10)}.csv`,
  lang: Language = 'ku'
): Promise<void> {
  const headers =
    lang === 'ar'
      ? ['التاريخ', 'النوع', 'الشخص', 'العنوان', 'المبلغ الكلي', 'المدفوع', 'المتبقي', 'العملة', 'الحالة', 'ملاحظة']
      : lang === 'en'
      ? ['Date', 'Type', 'Person', 'Title', 'TotalAmount', 'SettledAmount', 'Remaining', 'Currency', 'Status', 'Note']
      : ['بەروار', 'جۆر', 'کەس', 'ناونیشان', 'کۆی گشتی', 'دراوەتەوە', 'ماوە', 'دراو', 'دۆخ', 'تێبینی'];

  const settledLbl = lang === 'ar' ? 'مسدد' : lang === 'en' ? 'Settled' : 'پاکتاوکراو';
  const openLbl = lang === 'ar' ? 'متبقي' : lang === 'en' ? 'Open' : 'ماوە';

  const rows = debts.map((d) => {
    const rem = Math.max(0, d.amount - d.settledAmount);
    return [
      d.createdAt.slice(0, 10),
      getTypeLabel(d.type, lang),
      d.personName || d.title,
      d.title,
      d.amount,
      d.settledAmount,
      rem,
      d.currency,
      d.isSettled ? settledLbl : openLbl,
      d.note || '',
    ]
      .map(csvCell)
      .join(',');
  });

  const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
  await writeAndShare(filename, csv, 'text/csv');
}

export async function exportDebtsPrintableHtml(
  debts: Transaction[],
  title: string,
  lang: Language = 'ku'
): Promise<void> {
  const rtl = lang !== 'en';
  let totalAll = 0;
  let totalRem = 0;
  for (const d of debts) {
    if (d.currency !== 'IQD') continue;
    totalAll += d.amount;
    if (!d.isSettled) totalRem += Math.max(0, d.amount - d.settledAmount);
  }

  const L =
    lang === 'ar'
      ? {
          total: 'إجمالي الديون',
          remaining: 'المتبقي',
          date: 'التاريخ',
          person: 'الشخص',
          all: 'المبلغ الكلي',
          rem: 'المتبقي',
          status: 'الحالة',
          settled: 'مسدد',
          open: 'متبقي',
          brand: 'تطبيق جزداناكەم • سجل الديون',
        }
      : lang === 'en'
      ? {
          total: 'Total Debts',
          remaining: 'Remaining',
          date: 'Date',
          person: 'Person',
          all: 'Total',
          rem: 'Remaining',
          status: 'Status',
          settled: 'Settled',
          open: 'Open',
          brand: 'Jzdanakam • Debts Report',
        }
      : {
          total: 'کۆی گشتی قەرزەکان',
          remaining: 'ماوەی نەدراوەتەوە',
          date: 'بەروار',
          person: 'کەس',
          all: 'کۆی گشتی',
          rem: 'ماوە',
          status: 'دۆخ',
          settled: 'پاکتاوکراو',
          open: 'ماوە',
          brand: 'ئەپی جزدانەکەم • ڕاپۆرتی قەرزەکان',
        };

  const rowsHtml = debts
    .map((d) => {
      const rem = Math.max(0, d.amount - d.settledAmount);
      return `
      <tr>
        <td class="nowrap">${escHtml(d.createdAt.slice(0, 10))}</td>
        <td><b>${escHtml(d.personName || d.title)}</b></td>
        <td class="nowrap num">${d.amount.toLocaleString('en-US')} ${escHtml(d.currency)}</td>
        <td class="nowrap num"><b>${rem.toLocaleString('en-US')}</b> ${escHtml(d.currency)}</td>
        <td><span class="badge ${d.isSettled ? 'badge-inc' : 'badge-warn'}">${escHtml(d.isSettled ? L.settled : L.open)}</span></td>
      </tr>`;
    })
    .join('');

  const html = buildStyledHtmlDocument({
    lang,
    rtl,
    title,
    subtitle: `${new Date().toISOString().slice(0, 10)} • ${L.brand}`,
    summaryHtml: `
      <div class="stat-card net"><div class="stat-lbl">${escHtml(L.total)}</div><div class="stat-val">${totalAll.toLocaleString('en-US')} IQD</div></div>
      <div class="stat-card exp"><div class="stat-lbl">${escHtml(L.remaining)}</div><div class="stat-val">${totalRem.toLocaleString('en-US')} IQD</div></div>
    `,
    tableHeadHtml: `<tr><th>${escHtml(L.date)}</th><th>${escHtml(L.person)}</th><th>${escHtml(L.all)}</th><th>${escHtml(L.rem)}</th><th>${escHtml(L.status)}</th></tr>`,
    tableBodyHtml: rowsHtml,
  });

  await generateAndSharePdf(html, `jzdanakam_debts_${new Date().toISOString().slice(0, 10)}.pdf`);
}

function buildStyledHtmlDocument(opts: {
  lang: Language;
  rtl: boolean;
  title: string;
  subtitle: string;
  summaryHtml: string;
  tableHeadHtml: string;
  tableBodyHtml: string;
}): string {
  const align = opts.rtl ? 'right' : 'left';
  return `<!DOCTYPE html>
<html lang="${opts.lang}" dir="${opts.rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escHtml(opts.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 18px;
    background: #f4f7fb;
    color: #0f172a;
    font-family: 'Noto Sans Arabic', 'SF Arabic', 'Geeza Pro', 'Tahoma', Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .sheet {
    max-width: 960px;
    margin: 0 auto;
    background: #ffffff;
    border-radius: 18px;
    padding: 22px;
    box-shadow: 0 8px 30px rgba(15, 23, 42, 0.06);
    border: 1px solid #e2e8f0;
  }
  .doc-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-bottom: 14px;
    border-bottom: 2px solid #e2e8f0;
  }
  h1 { margin: 0; font-size: 22px; font-weight: 700; color: #0f172a; }
  .sub { margin-top: 4px; font-size: 13px; color: #64748b; }
  .stats-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 18px 0;
  }
  .stat-card {
    flex: 1;
    min-width: 150px;
    padding: 14px 16px;
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
  }
  .stat-sub { font-size: 12px; font-weight: 600; color: #475569; margin-top: 3px; }
  .stat-card.inc { background: #ecfdf5; border-color: #a7f3d0; }
  .stat-card.exp { background: #fef2f2; border-color: #fecaca; }
  .stat-card.net { background: #eff6ff; border-color: #bfdbfe; }
  .stat-lbl { font-size: 12px; color: #475569; margin-bottom: 4px; }
  .stat-val { font-size: 17px; font-weight: 700; color: #0f172a; }
  .table-wrap { width: 100%; overflow-x: auto; border-radius: 12px; border: 1px solid #e2e8f0; }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; min-width: 520px; }
  th, td { padding: 11px 12px; text-align: ${align}; border-bottom: 1px solid #e2e8f0; }
  th { background: #0ea5e9; color: #ffffff; font-weight: 700; white-space: nowrap; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tbody tr:last-child td { border-bottom: none; }
  .nowrap { white-space: nowrap; }
  .num { font-variant-numeric: tabular-nums; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
  .badge-inc { background: #dcfce7; color: #15803d; }
  .badge-exp { background: #fee2e2; color: #b91c1c; }
  .badge-warn { background: #fef3c7; color: #b45309; }
  .badge-neu { background: #e0f2fe; color: #0369a1; }
  @media (max-width: 600px) {
    body { padding: 10px; }
    .sheet { padding: 14px; border-radius: 14px; }
    h1 { font-size: 18px; }
    th, td { padding: 9px 8px; font-size: 12.5px; }
  }
  @media print {
    body { background: #ffffff; padding: 0; }
    .sheet { box-shadow: none; border: none; padding: 0; }
    .table-wrap { overflow: visible; border: 1px solid #cbd5e1; }
    th { background: #0ea5e9 !important; color: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="doc-head">
      <div>
        <h1>${escHtml(opts.title)}</h1>
        <div class="sub">${escHtml(opts.subtitle)}</div>
      </div>
    </div>
    <div class="stats-grid">${opts.summaryHtml}</div>
    <div class="table-wrap">
      <table>
        <thead>${opts.tableHeadHtml}</thead>
        <tbody>${opts.tableBodyHtml}</tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
}
