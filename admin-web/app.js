const SESSION_KEY = 'jz_admin_logged_in';
const fbCfg = {
  projectId: 'managerx-bac3a',
  apiKey: 'AIzaSyCkaZz2d2rmwJ7TB9J6bNrrAKMgLKZeps4',
};

let users = [];
let tutorials = [];
let editingTutId = null;
let currentFilter = 'all';
let editingUser = null;
let charts = {};
if (typeof Chart !== 'undefined') Chart.defaults.font.family = 'BahijJanna';

const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function showToast(msg, isError = false) {
  const t = el('toast');
  t.textContent = msg;
  t.style.background = isError ? 'var(--danger)' : 'var(--primary)';
  t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), 3000);
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) fields[k] = { nullValue: null };
    else if (typeof v === 'boolean') fields[k] = { booleanValue: v };
    else if (typeof v === 'number') fields[k] = Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    else fields[k] = { stringValue: String(v) };
  }
  return fields;
}

async function patchFirestore(docPath, data) {
  const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/${docPath}?key=${fbCfg.apiKey}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function deleteFirestore(docPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/${docPath}?key=${fbCfg.apiKey}`;
  const res = await fetch(url, { method: 'DELETE' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function fetchGlobalPolicy() {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/admin_config/global_policy?key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const doc = await res.json();
    const f = doc.fields || {};
    const num = (k, def) => (f[k] && (f[k].integerValue ?? f[k].doubleValue) !== undefined ? Number(f[k].integerValue ?? f[k].doubleValue) : def);
    const str = (k, def) => (f[k] && f[k].stringValue !== undefined ? f[k].stringValue : def);
    const bool = (k) => Boolean(f[k] && f[k].booleanValue);

    el('globalDaily').value = num('defaultDailyLimit', 4);
    el('globalTotal').value = num('defaultTotalLimit', -1);
    el('scheduleMode').value = str('scheduleMode', 'always');
    el('targetGroup').value = str('targetGroup', 'free');
    el('startHour').value = str('startHour', '08:00');
    el('endHour').value = str('endHour', '23:00');
    el('policyStartDate').value = str('policyStartDate', '');
    el('policyEndDate').value = str('policyEndDate', '');
    el('resetHour').value = str('resetHour', '00:00');
    el('limitMessage').value = str('limitMessage', '');
    syncScheduleVisibility();
    el('supportPhone').value = str('supportPhone', '07508229696');
    el('globalNotice').value = str('globalNotice', '');
    el('maintenanceMode').checked = bool('maintenanceMode');
  } catch {}
}

async function fetchUsers() {
  const statusEl = el('syncStatus');
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/users?pageSize=200&key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) {
      statusEl.innerHTML = `<span class="dot error"></span><span>Firestore Error (${res.status})</span>`;
      showToast(`هەڵەی پەیوەندی بە Firebase (${res.status})`, true);
      renderAll();
      return;
    }
    const json = await res.json();
    users = (json.documents || [])
      .filter((d) => {
        const f = d.fields || {};
        const hasApp = (f.appName && f.appName.stringValue) === 'jzdanakam';
        const hasPlatform = Boolean(f.platform && f.platform.stringValue);
        const hasIdentity = Boolean(f.fullName && f.fullName.stringValue) && Boolean(f.username && f.username.stringValue);
        return hasApp || hasPlatform || hasIdentity;
      })
      .map((d) => {
      const f = d.fields || {};
      const str = (k) => (f[k] && f[k].stringValue) || '';
      const num = (k) => Number((f[k] && (f[k].integerValue ?? f[k].doubleValue)) || 0);
      const bool = (k) => Boolean(f[k] && f[k].booleanValue);
      const docId = d.name ? d.name.split('/').pop() : '';
      let wallets = {};
      try {
        wallets = JSON.parse(str('walletsJson') || '{}');
      } catch {
        wallets = {};
      }
      return {
        id: str('id') || docId,
        fullName: str('fullName') || str('displayName') || str('name') || str('email') || 'بێ ناو',
        username: str('username') || str('email') || docId,
        appName: str('appName'),
        createdAt: str('createdAt'),
        lastLoginAt: str('lastLoginAt') || str('syncedAt') || '',
        isSuspended: bool('isSuspended'),
        dailyLimit: num('dailyLimit'),
        totalLimit: num('totalLimit'),
        planExpiresAt: str('planExpiresAt') || null,
        paidAmount: num('paidAmount'),
        adminNote: str('adminNote'),
        isCustomOverride: bool('isCustomOverride'),
        todayCount: num('todayCount'),
        totalCount: num('totalCount'),
        totalBalanceIQD: num('totalBalanceIQD'),
        incomeIQD: num('incomeIQD'),
        expenseIQD: num('expenseIQD'),
        platform: str('platform').toLowerCase(),
        osVersion: str('osVersion'),
        wallets,
      };
    });
    statusEl.innerHTML = `<span class="dot online"></span><span>Firebase Connected (${users.length})</span>`;
    el('lastSyncTime').textContent = `دواین نوێکردنەوە: ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    renderAll();
  } catch (err) {
    statusEl.innerHTML = `<span class="dot error"></span><span>Offline / Error</span>`;
    showToast('پەیوەندی بە Firebase نەکرا', true);
    renderAll();
  }
}

function getDaysLeft(iso) {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

function renderCharts(stats) {
  if (typeof Chart === 'undefined') return;
  const isLight = document.body.classList.contains('light');
  const txtColor = isLight ? '#334155' : '#cbd5e1';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';

  Object.values(charts).forEach((c) => c && c.destroy());
  charts = {};

  // 1. User Distribution Doughnut
  const ctx1 = el('userDistChart')?.getContext('2d');
  if (ctx1) {
    charts.userDist = new Chart(ctx1, {
      type: 'doughnut',
      data: {
        labels: ['چالاک (Free)', 'مانگانە (Pro)', 'بەسەرچوو', 'ڕاگیراو'],
        datasets: [{
          data: [stats.freeActive, stats.pro, stats.expired, stats.paused],
          backgroundColor: ['#38bdf8', '#fcd34d', '#94a3b8', '#fb7185'],
          borderWidth: 0,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: txtColor, font: { family: 'BahijJanna', weight: 'bold' } } } },
      },
    });
  }

  // 2. Top Active Users Bar Chart
  const ctx2 = el('activityChart')?.getContext('2d');
  if (ctx2) {
    const topUsers = [...users].sort((a, b) => b.totalCount - a.totalCount).slice(0, 8);
    charts.activity = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: topUsers.map((u) => u.fullName || u.username),
        datasets: [
          { label: 'کۆی مامەڵە', data: topUsers.map((u) => u.totalCount), backgroundColor: '#38bdf8', borderRadius: 8 },
          { label: 'ئەمڕۆ', data: topUsers.map((u) => u.todayCount), backgroundColor: '#4ade80', borderRadius: 8 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: txtColor }, grid: { display: false } },
          y: { ticks: { color: txtColor }, grid: { color: gridColor } },
        },
        plugins: { legend: { labels: { color: txtColor, font: { family: 'BahijJanna' } } } },
      },
    });
  }

  // 3. Wallet Distribution Bar Chart
  const ctx3 = el('walletChart')?.getContext('2d');
  if (ctx3) {
    const wTotals = { cash: 0, fib: 0, fastpay: 0, qi: 0, asiapay: 0 };
    for (const u of users) {
      for (const k of Object.keys(wTotals)) {
        wTotals[k] += Number(u.wallets?.[k]?.iqd || 0);
      }
    }
    charts.wallet = new Chart(ctx3, {
      type: 'bar',
      data: {
        labels: ['Cash (کاش)', 'FIB', 'FastPay', 'Qi Card', 'AsiaPay'],
        datasets: [{
          label: 'کۆی باڵانس (IQD)',
          data: [wTotals.cash, wTotals.fib, wTotals.fastpay, wTotals.qi, wTotals.asiapay],
          backgroundColor: ['#4ade80', '#38bdf8', '#fb7185', '#fcd34d', '#c084fc'],
          borderRadius: 10,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: txtColor }, grid: { display: false } },
          y: { ticks: { color: txtColor }, grid: { color: gridColor } },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  // 4. Revenue by User Bar Chart
  const ctx4 = el('revenueChart')?.getContext('2d');
  if (ctx4) {
    const topPaid = [...users].filter((u) => u.paidAmount > 0).sort((a, b) => b.paidAmount - a.paidAmount).slice(0, 8);
    charts.revenue = new Chart(ctx4, {
      type: 'bar',
      data: {
        labels: topPaid.length ? topPaid.map((u) => u.fullName) : ['بێ داهات'],
        datasets: [{
          label: 'بڕی پارەی دراو (IQD)',
          data: topPaid.length ? topPaid.map((u) => u.paidAmount) : [0],
          backgroundColor: '#10b981',
          borderRadius: 10,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: txtColor }, grid: { display: false } },
          y: { ticks: { color: txtColor }, grid: { color: gridColor } },
        },
        plugins: { legend: { display: false } },
      },
    });
  }
}

function renderAll() {
  const now = Date.now();
  let active = 0, pro = 0, paused = 0, expired = 0, freeActive = 0;
  let androidCount = 0, iosCount = 0;
  let revenue = 0, todayEntries = 0, totalEntries = 0;
  let totalBal = 0, totalInc = 0, totalExp = 0;

  for (const u of users) {
    if (u.platform === 'android') androidCount++;
    else if (u.platform === 'ios') iosCount++;
    const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
    const isExp = u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= now;
    if (u.isSuspended) paused++;
    else {
      active++;
      if (!isPro && !isExp) freeActive++;
    }
    if (isPro) pro++;
    if (isExp) expired++;
    revenue += u.paidAmount || 0;
    todayEntries += u.todayCount || 0;
    totalEntries += u.totalCount || 0;
    totalBal += u.totalBalanceIQD || 0;
    totalInc += u.incomeIQD || 0;
    totalExp += u.expenseIQD || 0;
  }

  el('statTotal').textContent = users.length;
  el('statTotalSub').textContent = `🤖 ${androidCount} Android • 🍎 ${iosCount} iOS`;
  el('statAndroid').textContent = androidCount;
  el('statAndroidPct').textContent = `${users.length ? Math.round((androidCount / users.length) * 100) : 0}% لە کۆی گشتی`;
  el('statIos').textContent = iosCount;
  el('statIosPct').textContent = `${users.length ? Math.round((iosCount / users.length) * 100) : 0}% لە کۆی گشتی`;
  el('statActive').textContent = active;
  el('statActivePct').textContent = `${users.length ? Math.round((active / users.length) * 100) : 0}% لە کۆی گشتی`;
  el('statPro').textContent = pro;
  el('statExpiredSub').textContent = `بەسەرچوو: ${expired}`;
  el('statPaused').textContent = paused;
  el('statRevenue').textContent = `${revenue.toLocaleString('en-US')} IQD`;
  el('statArpu').textContent = `تێکڕا: ${users.length ? Math.round(revenue / users.length).toLocaleString('en-US') : 0} IQD`;
  el('statEntries').textContent = todayEntries;
  el('statEntriesTotal').textContent = `گشتی: ${totalEntries.toLocaleString('en-US')} مامەڵە`;

  el('reportRevenue').textContent = `${revenue.toLocaleString('en-US')} IQD`;
  el('reportTotalBalances').textContent = `${totalBal.toLocaleString('en-US')} IQD`;
  el('reportTotalIncome').textContent = `${totalInc.toLocaleString('en-US')} IQD`;
  el('reportTotalExpense').textContent = `${totalExp.toLocaleString('en-US')} IQD`;

  // Expiring Soon & Recent
  const expiring = users.filter((u) => {
    const d = getDaysLeft(u.planExpiresAt);
    return d !== null && d >= 0 && d <= 7;
  });
  el('expiringCount').textContent = expiring.length;
  el('expiringList').innerHTML = expiring.length
    ? expiring.map((u) => `<div class="mini-item"><span><strong>${esc(u.fullName)}</strong> (@${esc(u.username)})</span><span class="badge pro">${getDaysLeft(u.planExpiresAt)} ڕۆژ ماوە</span></div>`).join('')
    : `<div class="muted">هیچ ئەکاونتێک لە ٧ ڕۆژی داهاتوودا بەسەرناچێت</div>`;

  const recent = [...users].sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || '')).slice(0, 8);
  el('recentCount').textContent = recent.length;
  el('recentList').innerHTML = recent.length
    ? recent.map((u) => {
        const pBadge = u.platform === 'android'
          ? `<span class="badge android">🤖 Android</span>`
          : u.platform === 'ios'
          ? `<span class="badge ios">🍎 iOS</span>`
          : `<span class="badge expired">📱 نادیار</span>`;
        return `<div class="mini-item"><span><strong>${esc(u.fullName)}</strong> <span class="muted small-txt">(@${esc(u.username)})</span></span><div style="display:flex;gap:6px;align-items:center;">${pBadge}<span class="muted small-txt">${u.lastLoginAt ? u.lastLoginAt.slice(0, 10) : '-'}</span></div></div>`;
      }).join('')
    : `<div class="muted">هیچ بەکارهێنەرێک نییە</div>`;

  // Filter & Sort Users
  const q = (el('userSearch').value || '').trim().toLowerCase();
  const sortMode = el('userSort').value;
  const filtered = users.filter((u) => {
    if (q && !u.fullName.toLowerCase().includes(q) && !u.username.toLowerCase().includes(q) && !u.adminNote.toLowerCase().includes(q)) return false;
    const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
    const isExp = u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= now;
    if (currentFilter === 'suspended') return u.isSuspended;
    if (currentFilter === 'pro') return isPro && !u.isSuspended;
    if (currentFilter === 'expired') return isExp;
    if (currentFilter === 'active') return !u.isSuspended;
    if (currentFilter === 'paid') return u.paidAmount > 0;
    if (currentFilter === 'android') return u.platform === 'android';
    if (currentFilter === 'ios') return u.platform === 'ios';
    if (currentFilter === 'jzdanakam') return u.appName === 'jzdanakam' || Boolean(u.platform);
    return true;
  });

  filtered.sort((a, b) => {
    if (sortMode === 'usage') return b.totalCount - a.totalCount;
    if (sortMode === 'paid') return b.paidAmount - a.paidAmount;
    if (sortMode === 'expiry') return (a.planExpiresAt || '9999').localeCompare(b.planExpiresAt || '9999');
    return (b.lastLoginAt || '').localeCompare(a.lastLoginAt || '');
  });

  el('usersList').innerHTML = filtered.length
    ? filtered.map((u) => {
        const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
        const isExp = u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= now;
        const daysLeft = getDaysLeft(u.planExpiresAt);
        const badgeCls = u.isSuspended ? 'suspended' : isPro ? 'pro' : isExp ? 'expired' : 'active';
        const badgeTxt = u.isSuspended ? 'ڕاگیراو' : isPro ? `Pro (${daysLeft}ڕ)` : isExp ? 'بەسەرچوو' : 'چالاک';
        const usagePct = u.dailyLimit > 0 ? Math.min(100, Math.round((u.todayCount / u.dailyLimit) * 100)) : 20;

        const wChips = Object.entries(u.wallets || {})
          .filter(([, val]) => (val?.iqd || 0) !== 0)
          .map(([k, val]) => `<span class="w-chip">${k.toUpperCase()}: ${Number(val.iqd).toLocaleString('en-US')}</span>`)
          .join('');

        const osBadge =
          u.platform === 'android'
            ? `<span class="badge android">🤖 Android${u.osVersion ? ' ' + esc(u.osVersion) : ''}</span>`
            : u.platform === 'ios'
            ? `<span class="badge ios">🍎 iOS${u.osVersion ? ' ' + esc(u.osVersion) : ''}</span>`
            : `<span class="badge expired">📱 نادیار</span>`;

        return `
          <div class="glass-card user-card">
            <div class="user-head">
              <div class="user-meta">
                <strong>${esc(u.fullName)} <span class="muted">@${esc(u.username)}</span></strong>
                <span class="muted small-txt">${u.planExpiresAt ? 'بەسەرچوون: ' + u.planExpiresAt.slice(0, 10) : 'پلان: خۆڕایی'} ${u.adminNote ? '• ' + esc(u.adminNote) : ''}</span>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${osBadge}
                <span class="badge ${badgeCls}">${badgeTxt}</span>
              </div>
            </div>

            <div class="user-stats-row">
              <div><div class="muted small-txt">ئەمڕۆ / سنوور</div><strong>${u.todayCount} / ${u.dailyLimit > 0 ? u.dailyLimit : '∞'}</strong></div>
              <div><div class="muted small-txt">گشتی</div><strong>${u.totalCount}</strong></div>
              <div><div class="muted small-txt">باڵانس</div><strong>${u.totalBalanceIQD.toLocaleString('en-US')}</strong></div>
            </div>

            <div class="progress-bar"><div class="progress-fill" style="width:${usagePct}%"></div></div>
            ${wChips ? `<div class="wallet-chips">${wChips}</div>` : ''}

            <div class="user-actions">
              <button class="btn-pill" onclick="openUserModal('${esc(u.id)}')">بەرزکردنەوە / دەستکاری</button>
              <button class="btn-ghost" onclick="quickRenew('${esc(u.id)}', 30)">+30 ڕۆژ</button>
              <button class="btn-danger" onclick="toggleSuspend('${esc(u.id)}')">${u.isSuspended ? 'چالاککردن' : 'ڕاگرتن'}</button>
              <button class="btn-ghost" onclick="removeUser('${esc(u.id)}')" title="سڕینەوە">🗑️</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="glass-card muted">هیچ بەکارهێنەرێک نەدۆزرایەوە</div>`;

  // Paid Users List
  const paid = users.filter((u) => u.paidAmount > 0 || u.planExpiresAt);
  el('paidUsersList').innerHTML = paid.length
    ? paid.map((u) => `
        <div class="glass-card user-card">
          <div class="user-head">
            <div class="user-meta">
              <strong>${esc(u.fullName)} (@${esc(u.username)})</strong>
              <span class="muted small-txt">${u.planExpiresAt ? 'تا: ' + u.planExpiresAt.slice(0, 10) : '-'} ${u.adminNote ? '• ' + esc(u.adminNote) : ''}</span>
            </div>
            <strong style="color:var(--success);font-size:16px;">${(u.paidAmount || 0).toLocaleString('en-US')} IQD</strong>
          </div>
        </div>
      `).join('')
    : `<div class="glass-card muted">هێشتا هیچ پارەدانێک تۆمار نەکراوە</div>`;

  renderCharts({ freeActive, pro, expired, paused });
  updateGlobalImpact();
}

window.openUserModal = (id) => {
  editingUser = users.find((u) => u.id === id);
  if (!editingUser) return;
  el('modalUserTitle').textContent = `${editingUser.fullName} (@${editingUser.username})`;
  el('uDays').value = '30';
  el('uPaid').value = editingUser.paidAmount || '';
  el('uNote').value = editingUser.adminNote || '';
  el('uDaily').value = editingUser.dailyLimit;
  el('uTotal').value = editingUser.totalLimit;
  el('userModal').classList.remove('hidden');
};

window.quickRenew = async (id, days) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  const base = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > Date.now() ? new Date(u.planExpiresAt) : new Date();
  base.setDate(base.getDate() + days);
  u.planExpiresAt = base.toISOString();
  u.isSuspended = false;
  u.isCustomOverride = true;
  await patchFirestore(`users/${u.id}`, { planExpiresAt: u.planExpiresAt, isSuspended: false, isCustomOverride: true });
  renderAll();
  showToast(`هەژماری ${u.fullName} بۆ ${days} ڕۆژ نوێ کرایەوە`);
};

window.toggleSuspend = async (id) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  u.isSuspended = !u.isSuspended;
  await patchFirestore(`users/${u.id}`, { isSuspended: u.isSuspended });
  renderAll();
  showToast(u.isSuspended ? 'هەژمار ڕاگیرا' : 'هەژمار چالاک کرا');
};

window.removeUser = async (id) => {
  const u = users.find((x) => x.id === id);
  if (!u || !confirm(`دڵنیایت لە سڕینەوەی ${u.fullName}؟`)) return;
  await deleteFirestore(`users/${u.id}`);
  users = users.filter((x) => x.id !== id);
  renderAll();
  showToast('بەکارهێنەر سڕایەوە');
};

function exportUsersCsv(list, filename) {
  const headers = ['ID', 'FullName', 'Username', 'Suspended', 'DailyLimit', 'TotalLimit', 'PlanExpiresAt', 'PaidIQD', 'TodayCount', 'TotalCount', 'BalanceIQD', 'AdminNote'];
  const rows = list.map((u) => [
    u.id, u.fullName, u.username, u.isSuspended, u.dailyLimit, u.totalLimit, u.planExpiresAt || '', u.paidAmount, u.todayCount, u.totalCount, u.totalBalanceIQD, u.adminNote,
  ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

async function handleLoginSubmit(e) {
  if (e) e.preventDefault();
  const email = el('adminEmail').value.trim().toLowerCase();
  const pass = el('adminPass').value.trim();

  let ok = false;
  if (email === 'bexdre@test.com' && pass === '1234bexdre') {
    ok = true;
  } else if (fbCfg.apiKey) {
    try {
      const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${fbCfg.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass, returnSecureToken: true }),
      });
      ok = res.ok;
    } catch {}
  }

  if (!ok) {
    el('loginError').textContent = 'ئیمەیڵ یان وشەی نهێنی هەڵەیە';
    el('loginError').classList.remove('hidden');
    return;
  }

  localStorage.setItem(SESSION_KEY, 'true');
  el('loginError').classList.add('hidden');
  el('loginView').classList.add('hidden');
  el('dashboardView').classList.remove('hidden');
  await Promise.allSettled([fetchGlobalPolicy(), fetchUsers(), fetchTutorials()]);
}

el('loginForm').onsubmit = handleLoginSubmit;

el('logoutBtn').onclick = () => {
  localStorage.removeItem(SESSION_KEY);
  el('dashboardView').classList.add('hidden');
  el('loginView').classList.remove('hidden');
};

el('themeBtn').onclick = () => {
  document.body.classList.toggle('light');
  renderAll();
};

el('langBtn').onclick = () => {
  const isRtl = document.documentElement.dir === 'rtl';
  document.documentElement.dir = isRtl ? 'ltr' : 'rtl';
};

el('refreshBtn').onclick = async () => {
  await Promise.allSettled([fetchGlobalPolicy(), fetchUsers(), fetchTutorials()]);
  showToast('داتاکان نوێ کرانەوە');
};

el('userSearch').oninput = renderAll;
el('userSort').onchange = renderAll;
el('exportCsvBtn').onclick = () => exportUsersCsv(users, 'jzdanakam-users.csv');
el('exportFinanceBtn').onclick = () => exportUsersCsv(users.filter((u) => u.paidAmount > 0 || u.planExpiresAt), 'jzdanakam-finance.csv');
el('printReportBtn').onclick = () => window.print();

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    el(`tab-${tab}`).classList.remove('hidden');
    el('pageTitle').textContent = btn.textContent.trim();
  };
});

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderAll();
  };
});

document.querySelectorAll('.btn-pill[data-d], .btn-danger[data-d]').forEach((btn) => {
  btn.onclick = () => {
    el('globalDaily').value = btn.dataset.d;
    el('globalTotal').value = btn.dataset.t;
    updateGlobalImpact();
  };
});

document.querySelectorAll('.day-preset').forEach((btn) => {
  btn.onclick = () => { el('uDays').value = btn.dataset.days; };
});

function syncScheduleVisibility() {
  const mode = el('scheduleMode').value;
  el('hoursFilterRow').classList.toggle('hidden', mode !== 'hours');
  el('datesFilterRow').classList.toggle('hidden', mode !== 'dates');
}

function getGlobalTargetUsers() {
  const target = el('targetGroup').value;
  const preserve = el('preserveCustom').checked;
  const now = Date.now();
  return users.filter((u) => {
    if (preserve && (u.isCustomOverride || (u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now))) return false;
    if (target === 'new7') return u.createdAt && (now - new Date(u.createdAt).getTime()) <= 7 * 86400000;
    if (target === 'new30') return u.createdAt && (now - new Date(u.createdAt).getTime()) <= 30 * 86400000;
    return true;
  });
}

function updateGlobalImpact() {
  const impacted = getGlobalTargetUsers().length;
  el('globalImpactBadge').textContent = `کاریگەری: ${impacted} بەکارهێنەر`;
}

el('scheduleMode').onchange = syncScheduleVisibility;
el('targetGroup').onchange = updateGlobalImpact;
el('preserveCustom').onchange = updateGlobalImpact;

el('applyGlobalBtn').onclick = async () => {
  const d = parseInt(el('globalDaily').value, 10);
  const t = parseInt(el('globalTotal').value, 10);
  const targets = getGlobalTargetUsers();
  await patchFirestore('admin_config/global_policy', {
    defaultDailyLimit: d,
    defaultTotalLimit: t,
    scheduleMode: el('scheduleMode').value,
    targetGroup: el('targetGroup').value,
    startHour: el('startHour').value,
    endHour: el('endHour').value,
    policyStartDate: el('policyStartDate').value,
    policyEndDate: el('policyEndDate').value,
    resetHour: el('resetHour').value,
    limitMessage: el('limitMessage').value.trim(),
    updatedAt: new Date().toISOString(),
  });
  for (const u of targets) {
    u.dailyLimit = d;
    u.totalLimit = t;
    await patchFirestore(`users/${u.id}`, { dailyLimit: d, totalLimit: t });
  }
  renderAll();
  updateGlobalImpact();
  showToast(`لیمیتی گشتی بۆ ${targets.length} بەکارهێنەر جێبەجێ کرا`);
};

el('saveSystemCfgBtn').onclick = async () => {
  await patchFirestore('admin_config/global_policy', {
    supportPhone: el('supportPhone').value.trim(),
    globalNotice: el('globalNotice').value.trim(),
    maintenanceMode: el('maintenanceMode').checked,
    updatedAt: new Date().toISOString(),
  });
  showToast('ڕێکخستنەکانی سیستەم پاشەکەوت کران');
};

el('bulkActivateAllBtn').onclick = async () => {
  for (const u of users.filter((x) => x.isSuspended)) {
    u.isSuspended = false;
    await patchFirestore(`users/${u.id}`, { isSuspended: false });
  }
  renderAll();
  showToast('هەموو ئەکاونتە ڕاگیراوەکان چالاک کرانەوە');
};

el('bulkSuspendExpiredBtn').onclick = async () => {
  const now = Date.now();
  for (const u of users.filter((x) => x.planExpiresAt && new Date(x.planExpiresAt).getTime() <= now && !x.isSuspended)) {
    u.isSuspended = true;
    await patchFirestore(`users/${u.id}`, { isSuspended: true });
  }
  renderAll();
  showToast('ئەکاونتە بەسەرچووەکان ڕاگیران');
};

el('bulkResetTodayBtn').onclick = async () => {
  for (const u of users.filter((x) => x.todayCount > 0)) {
    u.todayCount = 0;
    await patchFirestore(`users/${u.id}`, { todayCount: 0 });
  }
  renderAll();
  showToast('ژمێرەری ئەمڕۆ سفركرایەوە');
};

el('closeModalBtn').onclick = () => el('userModal').classList.add('hidden');
el('saveUpgradeBtn').onclick = async () => {
  if (!editingUser) return;
  const days = parseInt(el('uDays').value, 10) || 30;
  const exp = new Date();
  exp.setDate(exp.getDate() + days);
  editingUser.planExpiresAt = exp.toISOString();
  editingUser.paidAmount = parseFloat(el('uPaid').value) || 0;
  editingUser.adminNote = el('uNote').value.trim();
  editingUser.dailyLimit = parseInt(el('uDaily').value, 10);
  editingUser.totalLimit = parseInt(el('uTotal').value, 10);
  editingUser.isCustomOverride = true;
  editingUser.isSuspended = false;

  await patchFirestore(`users/${editingUser.id}`, {
    planExpiresAt: editingUser.planExpiresAt,
    paidAmount: editingUser.paidAmount,
    adminNote: editingUser.adminNote,
    dailyLimit: editingUser.dailyLimit,
    totalLimit: editingUser.totalLimit,
    isCustomOverride: true,
    isSuspended: false,
  });
  el('userModal').classList.add('hidden');
  renderAll();
  showToast('هەژمار بە سەرکەوتوویی بەرز کرایەوە');
};

el('removeProBtn').onclick = async () => {
  if (!editingUser) return;
  editingUser.planExpiresAt = null;
  editingUser.isCustomOverride = false;
  await patchFirestore(`users/${editingUser.id}`, { planExpiresAt: null, isCustomOverride: false });
  el('userModal').classList.add('hidden');
  renderAll();
  showToast('مانگانەی Pro لابرا');
};

// Add New User Modal
el('addUserBtn').onclick = () => el('addUserModal').classList.remove('hidden');
el('closeAddUserBtn').onclick = () => el('addUserModal').classList.add('hidden');
el('createUserBtn').onclick = async () => {
  const fullName = el('newFullName').value.trim();
  const username = el('newUsername').value.trim().toLowerCase();
  if (!fullName || !username) {
    showToast('تکایە ناو و ناوی بەکارهێنەر بنووسە', true);
    return;
  }
  const id = `user_${Date.now()}`;
  const days = parseInt(el('newDays').value, 10) || 0;
  const paidAmount = parseFloat(el('newPaid').value) || 0;
  const adminNote = el('newNote').value.trim();
  let planExpiresAt = null;
  if (days > 0) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    planExpiresAt = d.toISOString();
  }
  const newUser = {
    id,
    fullName,
    username,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    isSuspended: false,
    dailyLimit: -1,
    totalLimit: -1,
    planExpiresAt,
    paidAmount,
    adminNote,
    isCustomOverride: days > 0,
    todayCount: 0,
    totalCount: 0,
    totalBalanceIQD: 0,
    incomeIQD: 0,
    expenseIQD: 0,
  };
  await patchFirestore(`users/${id}`, newUser);
  users.unshift({ ...newUser, wallets: {} });
  el('addUserModal').classList.add('hidden');
  el('newFullName').value = '';
  el('newUsername').value = '';
  el('newNote').value = '';
  renderAll();
  showToast('بەکارهێنەر زیاد کرا');
};

if (localStorage.getItem(SESSION_KEY) === 'true') {
  el('loginView').classList.add('hidden');
  el('dashboardView').classList.remove('hidden');
  Promise.allSettled([fetchGlobalPolicy(), fetchUsers(), fetchTutorials()]);
}

setInterval(() => {
  if (localStorage.getItem(SESSION_KEY) === 'true' && !document.hidden) {
    fetchUsers();
  }
}, 15000);

// --- Tutorial Videos Management ---
function extractYoutubeId(url) {
  const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

async function fetchTutorials() {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/tutorials?pageSize=100&key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const json = await res.json();
    tutorials = (json.documents || []).map((d) => {
      const f = d.fields || {};
      const str = (k) => (f[k] && f[k].stringValue) || '';
      const num = (k) => Number((f[k] && (f[k].integerValue ?? f[k].doubleValue)) || 0);
      const bool = (k) => (f[k] && f[k].booleanValue !== undefined ? Boolean(f[k].booleanValue) : true);
      const docId = d.name ? d.name.split('/').pop() : '';
      return {
        id: str('id') || docId,
        title: str('title'),
        caption: str('caption'),
        youtubeUrl: str('youtubeUrl'),
        youtubeId: str('youtubeId') || extractYoutubeId(str('youtubeUrl')),
        order: num('order') || 1,
        isActive: bool('isActive'),
        createdAt: str('createdAt'),
      };
    }).sort((a, b) => a.order - b.order);
    renderTutorials();
  } catch {}
}

function renderTutPreview() {
  const title = el('tutTitle').value.trim();
  const url = el('tutUrl').value.trim();
  const caption = el('tutCaption').value.trim();
  const ytId = extractYoutubeId(url);
  if (!title && !ytId && !caption) {
    el('tutPreviewBox').innerHTML = `<div class="muted">لینکی یوتیوب و کاپشن بنووسە بۆ بینینی شێوازی دەرکەوتنی...</div>`;
    return;
  }
  el('tutPreviewBox').innerHTML = `
    ${title ? `<strong style="font-size:15px;">${esc(title)}</strong>` : ''}
    ${caption ? `<div class="tut-caption-box">${esc(caption)}</div>` : ''}
    ${ytId ? `
      <div class="tut-thumb-wrap">
        <img src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" alt="thumb" />
        <div class="tut-play-overlay"><div class="tut-play-btn">▶</div></div>
      </div>
    ` : `<div class="muted small-txt">لینکی یوتیوبی دروست دابنێ بۆ بینینی وێنەی ڤیدیۆکە</div>`}
  `;
}

function renderTutorials() {
  el('tutCount').textContent = tutorials.length;
  el('tutorialsList').innerHTML = tutorials.length
    ? tutorials.map((t) => `
        <div class="tut-frame">
          <div class="user-head">
            <strong>#${t.order} • ${esc(t.title)}</strong>
            <span class="badge ${t.isActive ? 'active' : 'suspended'}">${t.isActive ? 'چالاک' : 'شاراوە'}</span>
          </div>
          ${t.caption ? `<div class="tut-caption-box">${esc(t.caption)}</div>` : ''}
          ${t.youtubeId ? `
            <a href="${esc(t.youtubeUrl)}" target="_blank" class="tut-thumb-wrap">
              <img src="https://img.youtube.com/vi/${t.youtubeId}/hqdefault.jpg" alt="${esc(t.title)}" />
              <div class="tut-play-overlay"><div class="tut-play-btn">▶</div></div>
            </a>
          ` : ''}
          <div class="user-actions">
            <button class="btn-pill" onclick="editTutorial('${esc(t.id)}')">دەستکاری</button>
            <button class="btn-ghost" onclick="toggleTutorial('${esc(t.id)}')">${t.isActive ? 'شاردنەوە' : 'پیشاندان'}</button>
            <button class="btn-danger" onclick="deleteTutorial('${esc(t.id)}')">سڕینەوە</button>
          </div>
        </div>
      `).join('')
    : `<div class="muted">هێشتا هیچ ڤیدیۆیەکی فێرکاری دانەنراوە</div>`;
}

window.editTutorial = (id) => {
  const t = tutorials.find((x) => x.id === id);
  if (!t) return;
  editingTutId = id;
  el('tutFormTitle').textContent = 'دەستکاری ڤیدیۆی فێرکاری';
  el('tutClearBtn').classList.remove('hidden');
  el('tutTitle').value = t.title;
  el('tutUrl').value = t.youtubeUrl;
  el('tutCaption').value = t.caption;
  el('tutOrder').value = t.order;
  el('tutActive').checked = t.isActive;
  renderTutPreview();
};

window.toggleTutorial = async (id) => {
  const t = tutorials.find((x) => x.id === id);
  if (!t) return;
  t.isActive = !t.isActive;
  await patchFirestore(`tutorials/${t.id}`, { isActive: t.isActive });
  renderTutorials();
  showToast(t.isActive ? 'ڤیدیۆ چالاک کرا' : 'ڤیدیۆ شاردرایەوە');
};

window.deleteTutorial = async (id) => {
  if (!confirm('دڵنیایت لە سڕینەوەی ئەم ڤیدیۆیە؟')) return;
  await deleteFirestore(`tutorials/${id}`);
  tutorials = tutorials.filter((x) => x.id !== id);
  renderTutorials();
  showToast('ڤیدیۆ سڕایەوە');
};

function clearTutForm() {
  editingTutId = null;
  el('tutFormTitle').textContent = 'زیادکردنی ڤیدیۆی فێرکاری نوێ';
  el('tutClearBtn').classList.add('hidden');
  el('tutTitle').value = '';
  el('tutUrl').value = '';
  el('tutCaption').value = '';
  el('tutOrder').value = String(tutorials.length + 1);
  el('tutActive').checked = true;
  renderTutPreview();
}

el('tutClearBtn').onclick = clearTutForm;
['tutTitle', 'tutUrl', 'tutCaption'].forEach((id) => {
  el(id).oninput = renderTutPreview;
});

el('saveTutBtn').onclick = async () => {
  const title = el('tutTitle').value.trim();
  const youtubeUrl = el('tutUrl').value.trim();
  const caption = el('tutCaption').value.trim();
  const youtubeId = extractYoutubeId(youtubeUrl);
  const order = parseInt(el('tutOrder').value, 10) || 1;
  const isActive = el('tutActive').checked;

  if (!title || !youtubeUrl) {
    showToast('تکایە ناونیشان و لینکی یوتیوب بنووسە', true);
    return;
  }
  const id = editingTutId || `tut_${Date.now()}`;
  const item = {
    id,
    title,
    caption,
    youtubeUrl,
    youtubeId,
    order,
    isActive,
    createdAt: new Date().toISOString(),
  };
  await patchFirestore(`tutorials/${id}`, item);
  const idx = tutorials.findIndex((x) => x.id === id);
  if (idx >= 0) tutorials[idx] = item;
  else tutorials.push(item);
  tutorials.sort((a, b) => a.order - b.order);
  clearTutForm();
  renderTutorials();
  showToast('ڤیدیۆی فێرکاری پاشەکەوت کرا');
};
