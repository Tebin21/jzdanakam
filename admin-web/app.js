const SESSION_KEY = 'jz_admin_logged_in';
const fbCfg = {
  projectId: 'jzdanakam-app-2026',
  apiKey: 'AIzaSyDUvQ1pYeCXliRV0yDDciirN81TqDyypms',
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

function deriveShortId(id) {
  let h = 0;
  for (let i = 0; i < String(id || '').length; i++) {
    h = (h * 31 + String(id).charCodeAt(i)) % 90000;
  }
  return String(10000 + Math.abs(h));
}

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

async function parseFirebaseError(res) {
  try {
    const errJson = await res.json();
    return errJson?.error?.message || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

async function patchFirestore(docPath, data) {
  const keys = Object.keys(data);
  const mask = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const qs = mask ? `${mask}&key=${fbCfg.apiKey}` : `key=${fbCfg.apiKey}`;
  const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/${docPath}?${qs}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
  if (!res.ok) {
    const msg = await parseFirebaseError(res);
    showToast(`هەڵەی Firebase (${res.status}): ${msg}`, true);
    throw new Error(`${res.status}: ${msg}`);
  }
}

async function deleteFirestore(docPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/${docPath}?key=${fbCfg.apiKey}`;
  const res = await fetch(url, { method: 'DELETE' });
  if (!res.ok) {
    const msg = await parseFirebaseError(res);
    showToast(`هەڵەی Firebase (${res.status}): ${msg}`, true);
    throw new Error(`${res.status}: ${msg}`);
  }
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
    if (el('alarmSoundSelect')) el('alarmSoundSelect').value = str('alarmSound', 'alarm_ring.wav') || 'alarm_ring.wav';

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
    if (el('forceUpdateEnabled')) el('forceUpdateEnabled').checked = bool('forceUpdateEnabled');
    if (el('forceUpdateMandatory')) el('forceUpdateMandatory').checked = bool('forceUpdateMandatory');
    if (el('minRequiredVersion')) el('minRequiredVersion').value = str('minRequiredVersion', '');
    if (el('updateMessage')) el('updateMessage').value = str('updateMessage', '');
    if (el('iosStoreUrl')) el('iosStoreUrl').value = str('iosStoreUrl', 'https://apps.apple.com/app/id6849871828') || 'https://apps.apple.com/app/id6849871828';
    if (el('androidStoreUrl')) el('androidStoreUrl').value = str('androidStoreUrl', 'https://play.google.com/store/apps/details?id=com.jzdanakam.app') || 'https://play.google.com/store/apps/details?id=com.jzdanakam.app';
  } catch {}
}

async function fetchUsers() {
  const statusEl = el('syncStatus');
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/users?pageSize=200&key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) {
      const errMsg = await parseFirebaseError(res);
      statusEl.innerHTML = `<span class="dot error"></span><span>Firestore Error (${res.status})</span>`;
      showToast(`هەڵەی Firebase (${res.status}): ${errMsg}`, true);
      renderAll();
      return;
    }
    const json = await res.json();
    users = (json.documents || [])
      .map((d) => {
      const f = d.fields || {};
      const str = (k) => (f[k] && f[k].stringValue) || '';
      const num = (k) => Number((f[k] && (f[k].integerValue ?? f[k].doubleValue)) || 0);
      const bool = (k) => Boolean(f[k] && f[k].booleanValue);
      const docId = d.name ? d.name.split('/').pop() : '';
      const shortId = str('shortId') || deriveShortId(docId);
      let wallets = {};
      try {
        wallets = JSON.parse(str('walletsJson') || '{}');
      } catch {
        wallets = {};
      }
      let surveyAnswers = null;
      try {
        const rawSurvey = str('surveyAnswersJson');
        if (rawSurvey) surveyAnswers = JSON.parse(rawSurvey);
      } catch {
        surveyAnswers = null;
      }
      return {
        id: str('id') || docId,
        shortId,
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
        aiEnabled: f.aiEnabled?.booleanValue !== undefined ? Boolean(f.aiEnabled.booleanValue) : true,
        aiLimit: num('aiLimit'),
        aiUsedCount: num('aiUsedCount'),
        notifyBeforeDays: f.notifyBeforeDays?.integerValue !== undefined || f.notifyBeforeDays?.doubleValue !== undefined ? num('notifyBeforeDays', 3) : 3,
        expiryNotifyMessage: str('expiryNotifyMessage'),
        adminNotifAt: str('adminNotifAt'),
        expoPushToken: str('expoPushToken'),
        recoveryEmail: str('recoveryEmail'),
        phone: str('phone'),
        subscriptionHistory: (() => {
          try {
            const raw = str('subscriptionHistoryJson');
            return raw ? JSON.parse(raw) : [];
          } catch {
            return [];
          }
        })(),
        wallets,
        surveyAnswers,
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

  // 3. Subscription Status Chart
  const ctx3 = el('subStatusChart')?.getContext('2d');
  if (ctx3) {
    charts.subStatus = new Chart(ctx3, {
      type: 'bar',
      data: {
        labels: ['چالاک (Pro)', 'نزیک لە بەسەرچوون', 'بەسەرچوو', 'ڕاگیراو'],
        datasets: [{
          label: 'ژمارە',
          data: [stats.pro || 0, stats.expiringSoon || 0, stats.expired || 0, stats.paused || 0],
          backgroundColor: ['#38bdf8', '#f59e0b', '#fb7185', '#94a3b8'],
          borderRadius: 10,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: txtColor }, grid: { display: false } },
          y: { ticks: { color: txtColor, precision: 0 }, grid: { color: gridColor } },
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

  let expiringSoon = 0;
  for (const u of users) {
    const dLeft = getDaysLeft(u.planExpiresAt);
    if (dLeft !== null && dLeft >= 0 && dLeft <= 7 && !u.isSuspended) expiringSoon++;
  }
  el('reportRevenue').textContent = `${revenue.toLocaleString('en-US')} IQD`;
  if (el('reportActivePro')) el('reportActivePro').textContent = pro;
  if (el('reportExpiringSoon')) el('reportExpiringSoon').textContent = expiringSoon;
  if (el('reportExpiredOrPaused')) el('reportExpiredOrPaused').textContent = expired + paused;
  if (typeof updateBroadcastBadge === 'function') updateBroadcastBadge();

  // Expiring Soon & Recent
  const expiring = users.filter((u) => {
    const d = getDaysLeft(u.planExpiresAt);
    return d !== null && d >= 0 && d <= 7;
  });
  el('expiringCount').textContent = expiring.length;
  el('expiringList').innerHTML = expiring.length
    ? expiring.map((u) => `
        <div class="mini-item">
          <span><strong>${esc(u.fullName)}</strong> (@${esc(u.username)})</span>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="badge pro">${getDaysLeft(u.planExpiresAt)} ڕۆژ ماوە</span>
            <button type="button" class="btn-notify" onclick="sendUserExpiryNotification('${esc(u.id)}')">🔔 ناردن</button>
          </div>
        </div>
      `).join('')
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
    if (q && !u.fullName.toLowerCase().includes(q) && !u.username.toLowerCase().includes(q) && !String(u.shortId || '').includes(q) && !u.adminNote.toLowerCase().includes(q)) return false;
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
        const badgeTxt = u.isSuspended
          ? 'ڕاگیراو'
          : isPro
          ? `👑 بەرزکراوەتەوە (${daysLeft} ڕۆژ)`
          : isExp
          ? '⏰ بەسەرچوو'
          : 'خۆڕایی (چالاک)';
        const cardExtraCls = !u.isSuspended && isPro ? 'pro-card' : !u.isSuspended && isExp ? 'expired-card' : '';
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

        const aiUnlimBadge = u.aiLimit === -1 ? `<span class="badge ai-unlim">✨ AI بێسنوور</span>` : '';
        const driveBadge = u.recoveryEmail
          ? `<span class="badge active" title="${esc(u.recoveryEmail)}">☁️ Drive: ${esc(u.recoveryEmail)}</span>`
          : `<span class="badge expired">☁️ بێ درایڤ</span>`;

        return `
          <div class="glass-card user-card ${cardExtraCls}">
            <div class="user-head">
              <div class="user-meta">
                <strong>${esc(u.fullName)} <span class="muted">@${esc(u.username)}</span> <span class="badge ios" style="font-size:11px;">ID: #${esc(u.shortId)}</span></strong>
                <span class="muted small-txt">${
                  u.planExpiresAt
                    ? `بەسەرچوون: ${u.planExpiresAt.slice(0, 10)}${u.paidAmount ? ` • پارە: ${Number(u.paidAmount).toLocaleString('en-US')} IQD` : ''}${u.notifyBeforeDays > 0 ? ` • 🔔 ${u.notifyBeforeDays} ڕۆژ پێشتر` : ''}`
                    : 'پلان: خۆڕایی'
                } ${u.adminNote ? '• ' + esc(u.adminNote) : ''}</span>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${osBadge}
                ${driveBadge}
                ${aiUnlimBadge}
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
              <button class="btn-ghost" onclick="quickChangePassword('${esc(u.id)}')">🔑 پاسۆرد</button>
              <button class="btn-ghost" onclick="quickRenew('${esc(u.id)}', 30)">+30 ڕۆژ</button>
              <button class="btn-notify" onclick="promptSendNotification('${esc(u.id)}')">🔔 نۆتیفیکەیشن</button>
              <button class="btn-danger" onclick="toggleSuspend('${esc(u.id)}')">${u.isSuspended ? 'چالاککردن' : 'ڕاگرتن'}</button>
              <button class="btn-ghost" onclick="removeUser('${esc(u.id)}')" title="سڕینەوە">🗑️</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="glass-card muted">هیچ بەکارهێنەرێک نەدۆزرایەوە</div>`;

  // Paid / Subscription Accounting List
  renderSubscribersList();

  renderCharts({ freeActive, pro, expired, paused, expiringSoon });
  updateGlobalImpact();
  if (typeof renderSurveySection === 'function') renderSurveySection();
}

let subFilter = 'all';
let renewingUserId = null;

function formatUsageDuration(createdAt) {
  if (!createdAt) return 'نادیار';
  const diffDays = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000));
  const months = Math.floor(diffDays / 30);
  const days = diffDays % 30;
  if (months > 0 && days > 0) return `${months} مانگ و ${days} ڕۆژ`;
  if (months > 0) return `${months} مانگ`;
  return `${days} ڕۆژ`;
}

function renderSubscribersList() {
  const container = el('paidUsersList');
  if (!container) return;
  const now = Date.now();
  const q = (el('reportSubSearch')?.value || '').trim().toLowerCase();
  const subs = users
    .filter((u) => (u.paidAmount || 0) > 0 || Boolean(u.planExpiresAt) || Boolean(u.phone) || (u.subscriptionHistory && u.subscriptionHistory.length > 0))
    .filter((u) => {
      if (q) {
        const match =
          (u.fullName || '').toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          String(u.shortId || '').includes(q) ||
          (u.phone || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
      const dLeft = getDaysLeft(u.planExpiresAt);
      if (subFilter === 'active') return isPro && !u.isSuspended;
      if (subFilter === 'expiring') return isPro && !u.isSuspended && dLeft !== null && dLeft <= 7;
      if (subFilter === 'expired') return Boolean(u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= now);
      if (subFilter === 'suspended') return Boolean(u.isSuspended);
      return true;
    })
    .sort((a, b) => (b.paidAmount || 0) - (a.paidAmount || 0));

  container.innerHTML = subs.length
    ? subs
        .map((u) => {
          const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
          const dLeft = getDaysLeft(u.planExpiresAt);
          const statusBadge = u.isSuspended
            ? '<span class="badge suspended">⏸️ ڕاگیراو</span>'
            : isPro
            ? `<span class="badge pro">👑 چالاک (${dLeft} ڕۆژ ماوە)</span>`
            : u.planExpiresAt
            ? '<span class="badge expired">⏰ بەسەرچوو</span>'
            : '<span class="badge active">تۆمارکراو</span>';
          const hist = Array.isArray(u.subscriptionHistory) ? u.subscriptionHistory : [];
          const histHtml = hist.length
            ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid var(--border);display:flex;flex-direction:column;gap:4px;">
                 <strong class="small-txt">📜 مێژووی نوێکردنەوە و پارەدان (${hist.length}):</strong>
                 ${hist
                   .slice(0, 5)
                   .map(
                     (h) =>
                       `<div class="muted small-txt" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                         <span>• ${esc((h.at || '').slice(0, 10))} — ${esc(h.action || 'نوێکردنەوە')} (${h.days || 0} ڕۆژ)${h.note ? ' • ' + esc(h.note) : ''}</span>
                         <strong style="color:var(--success);">${Number(h.amount || 0).toLocaleString('en-US')} IQD</strong>
                       </div>`
                   )
                   .join('')}
               </div>`
            : '';

          return `
            <div class="glass-card user-card ${isPro && !u.isSuspended ? 'pro-card' : ''}">
              <div class="user-head">
                <div class="user-meta">
                  <strong>${esc(u.fullName)} <span class="muted">(@${esc(u.username)} • #${esc(u.shortId || '')})</span></strong>
                  <span class="muted small-txt">
                    📞 ${u.phone ? `<a href="tel:${esc(u.phone)}" style="color:var(--primary);text-decoration:none;">${esc(u.phone)}</a>` : 'ژمارەی مۆبایل نەنووسراوە'}
                    • ⏳ بەکارهێنانی ئەپ: <strong>${esc(formatUsageDuration(u.createdAt))}</strong>
                    • 📅 کۆتایی پلان: <strong>${u.planExpiresAt ? u.planExpiresAt.slice(0, 10) : '-'}</strong>
                  </span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  ${statusBadge}
                  <strong style="color:var(--success);font-size:16px;">${(u.paidAmount || 0).toLocaleString('en-US')} IQD</strong>
                </div>
              </div>
              ${histHtml}
              <div class="user-actions" style="margin-top:8px;">
                <button type="button" class="btn-pill" onclick="openRenewModal('${esc(u.id)}')">🔄 نوێکردنەوە</button>
                <button type="button" class="btn-ghost" onclick="editSubscriberPhone('${esc(u.id)}')">📞 ژمارەی مۆبایل</button>
                <button type="button" class="btn-danger" onclick="toggleSuspend('${esc(u.id)}')">${u.isSuspended ? '▶️ چالاککردنەوە' : '⏸️ ڕاگرتن'}</button>
                <button type="button" class="btn-notify" onclick="promptSendNotification('${esc(u.id)}')">🔔 نۆتیفیکەیشن</button>
                <button type="button" class="btn-ghost" onclick="openUserModal('${esc(u.id)}')">⚙️ دەستکاری</button>
              </div>
            </div>
          `;
        })
        .join('')
    : '<div class="glass-card muted">هیچ بەشداربوویەک لەم فلتەرەدا نەدۆزرایەوە</div>';
}

if (el('reportSubSearch')) {
  el('reportSubSearch').oninput = renderSubscribersList;
}
document.querySelectorAll('.sub-filter').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.sub-filter').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    subFilter = btn.dataset.sub;
    renderSubscribersList();
  };
});

window.editSubscriberPhone = async (id) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  const val = window.prompt(`ژمارەی مۆبایلی ${u.fullName} (@${u.username}) بنووسە:`, u.phone || '0750');
  if (val === null) return;
  u.phone = val.trim();
  await patchFirestore(`users/${u.id}`, { phone: u.phone });
  renderAll();
  showToast('📞 ژمارەی مۆبایل پاشەکەوت کرا');
};

window.openRenewModal = (id) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  renewingUserId = id;
  if (el('renewModalTitle')) el('renewModalTitle').textContent = `🔄 نوێکردنەوە: ${u.fullName} (@${u.username})`;
  if (el('renewDays')) el('renewDays').value = '30';
  if (el('renewAmount')) el('renewAmount').value = '';
  if (el('renewPhone')) el('renewPhone').value = u.phone || '';
  if (el('renewNote')) el('renewNote').value = '';
  if (el('renewSubModal')) el('renewSubModal').classList.remove('hidden');
};

if (el('closeRenewModalBtn')) {
  el('closeRenewModalBtn').onclick = () => {
    if (el('renewSubModal')) el('renewSubModal').classList.add('hidden');
  };
}
document.querySelectorAll('.renew-preset').forEach((b) => {
  b.onclick = () => {
    if (el('renewDays')) el('renewDays').value = b.dataset.days;
  };
});
if (el('confirmRenewBtn')) {
  el('confirmRenewBtn').onclick = async () => {
    const u = users.find((x) => x.id === renewingUserId);
    if (!u) return;
    const days = Math.max(1, parseInt(el('renewDays')?.value, 10) || 30);
    const amount = Math.max(0, parseFloat(el('renewAmount')?.value) || 0);
    const phone = (el('renewPhone')?.value || '').trim();
    const note = (el('renewNote')?.value || '').trim();

    const baseTime = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > Date.now() ? new Date(u.planExpiresAt).getTime() : Date.now();
    const newExp = new Date(baseTime + days * 86400000).toISOString();
    u.planExpiresAt = newExp;
    u.paidAmount = (u.paidAmount || 0) + amount;
    if (phone) u.phone = phone;
    if (note) u.adminNote = note;
    u.isSuspended = false;
    u.isCustomOverride = true;
    const hist = Array.isArray(u.subscriptionHistory) ? u.subscriptionHistory : [];
    hist.unshift({
      at: new Date().toISOString(),
      action: 'نوێکردنەوەی پلان',
      days,
      amount,
      phone: u.phone || '',
      note,
    });
    u.subscriptionHistory = hist.slice(0, 50);

    await patchFirestore(`users/${u.id}`, {
      planExpiresAt: u.planExpiresAt,
      paidAmount: u.paidAmount,
      phone: u.phone || '',
      adminNote: u.adminNote || '',
      isSuspended: false,
      isCustomOverride: true,
      subscriptionHistoryJson: JSON.stringify(u.subscriptionHistory),
    });
    if (el('renewSubModal')) el('renewSubModal').classList.add('hidden');
    renderAll();
    showToast(`✅ بەشداریکردن بۆ ${u.fullName} نوێکرایەوە (+${days} ڕۆژ)`);
  };
}

window.openUserModal = (id) => {
  editingUser = users.find((u) => u.id === id);
  if (!editingUser) return;
  el('modalUserTitle').textContent = `${editingUser.fullName} (@${editingUser.username}) • ID: #${editingUser.shortId}`;
  const now = Date.now();
  const isPro = editingUser.planExpiresAt && new Date(editingUser.planExpiresAt).getTime() > now;
  const isExp = editingUser.planExpiresAt && new Date(editingUser.planExpiresAt).getTime() <= now;
  const daysLeft = getDaysLeft(editingUser.planExpiresAt);
  const statusEl = el('modalUpgradeStatus');
  if (statusEl) {
    statusEl.className = `upgrade-status-banner ${isPro ? 'is-pro' : isExp ? 'is-exp' : 'is-free'}`;
    statusEl.innerHTML = isPro
      ? `<span>👑 ئەم ئەکاونتە بەرزکراوەتەوە (Pro)</span><span>تا: ${editingUser.planExpiresAt.slice(0, 10)} (${daysLeft} ڕۆژ ماوە)</span>`
      : isExp
      ? `<span>⏰ وادەی بەرزکردنەوە بەسەرچووە</span><span>بەروار: ${editingUser.planExpiresAt.slice(0, 10)}</span>`
      : `<span>پلانی ئێستا: خۆڕایی (Free)</span><span>بەرزنەکراوەتەوە</span>`;
  }
  el('uDays').value = '30';
  el('uPaid').value = editingUser.paidAmount || '';
  if (el('uPhone')) el('uPhone').value = editingUser.phone || '';
  el('uNote').value = editingUser.adminNote || '';
  el('uDaily').value = editingUser.dailyLimit;
  el('uTotal').value = editingUser.totalLimit;
  el('uAiEnabled').checked = editingUser.aiEnabled !== false;
  el('uAiLimit').value = editingUser.aiLimit ?? 0;
  el('uAiUsed').value = editingUser.aiUsedCount ?? 0;
  el('uNotifyBeforeDays').value = editingUser.notifyBeforeDays ?? 3;
  el('uExpiryNotifyMsg').value =
    editingUser.expiryNotifyMessage ||
    'ئاگاداری: وادەی بەشداریکردنەکەت نزیک بووەتەوە لە تەواوبوون، تکایە نوێی بکەرەوە.';
  el('uLastNotifAt').value = editingUser.adminNotifAt
    ? editingUser.adminNotifAt.slice(0, 16).replace('T', ' ')
    : 'هێشتا نەنێردراوە';
  if (el('uNewPassword')) el('uNewPassword').value = '';
  el('userModal').classList.remove('hidden');
};

window.promptSendNotification = async (id) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  const defMsg = u.expiryNotifyMessage || 'ئاگاداری لە ئەدمینەوە: تکایە سەردانی ئەپەکە بکە.';
  const msg = window.prompt(`پەیامی نۆتیفیکەیشن بۆ ${u.fullName} (@${u.username}):`, defMsg);
  if (msg === null || !msg.trim()) return;
  await window.sendUserExpiryNotification(u.id, msg.trim());
};

window.quickChangePassword = async (id) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  const newPass = window.prompt(`پاسۆردی نوێ بۆ ${u.fullName} (@${u.username}) بنووسە (لانیکەم ٤ پیت/ژمارە):`);
  if (newPass === null) return;
  const trimmed = newPass.trim();
  if (trimmed.length < 4) {
    showToast('پاسۆرد دەبێت لانیکەم ٤ پیت یان ژمارە بێت', true);
    return;
  }
  const adminPasswordHash = await sha256Hex(trimmed);
  const passwordResetAt = new Date().toISOString();
  await patchFirestore(`users/${u.id}`, {
    adminPasswordHash,
    passwordResetAt,
  });
  showToast(`🔑 پاسۆردی نوێ بۆ ${u.fullName} دانرا`);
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
  await Promise.allSettled([fetchGlobalPolicy(), fetchAiConfigAdmin(), fetchUsers(), fetchTutorials(), fetchSurveyConfig(), fetchFeedback(), fetchAdminNotifications()]);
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
  await Promise.allSettled([fetchGlobalPolicy(), fetchAiConfigAdmin(), fetchUsers(), fetchTutorials(), fetchSurveyConfig(), fetchFeedback(), fetchAdminNotifications()]);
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
    alarmSound: el('alarmSoundSelect')?.value || 'alarm_ring.wav',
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
    forceUpdateEnabled: Boolean(el('forceUpdateEnabled')?.checked),
    forceUpdateMandatory: Boolean(el('forceUpdateMandatory')?.checked),
    minRequiredVersion: (el('minRequiredVersion')?.value || '').trim(),
    updateMessage: (el('updateMessage')?.value || '').trim(),
    iosStoreUrl: (el('iosStoreUrl')?.value || '').trim() || 'https://apps.apple.com/app/id6849871828',
    androidStoreUrl: (el('androidStoreUrl')?.value || '').trim() || 'https://play.google.com/store/apps/details?id=com.jzdanakam.app',
    updatedAt: new Date().toISOString(),
  });
  showToast('ڕێکخستنەکانی سیستەم و ئەپدەیت پاشەکەوت کران');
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
  if (el('uPhone')) editingUser.phone = el('uPhone').value.trim();
  editingUser.adminNote = el('uNote').value.trim();
  editingUser.dailyLimit = parseInt(el('uDaily').value, 10);
  editingUser.totalLimit = parseInt(el('uTotal').value, 10);
  editingUser.aiEnabled = Boolean(el('uAiEnabled').checked);
  editingUser.aiLimit = parseInt(el('uAiLimit').value, 10) || 0;
  editingUser.aiUsedCount = Math.max(0, parseInt(el('uAiUsed').value, 10) || 0);
  editingUser.notifyBeforeDays = Math.max(0, parseInt(el('uNotifyBeforeDays').value, 10) || 0);
  editingUser.expiryNotifyMessage = el('uExpiryNotifyMsg').value.trim();
  editingUser.isCustomOverride = true;
  editingUser.isSuspended = false;

  const uHist = Array.isArray(editingUser.subscriptionHistory) ? editingUser.subscriptionHistory : [];
  uHist.unshift({
    at: new Date().toISOString(),
    action: 'بەرزکردنەوە / دەستکاری',
    days,
    amount: editingUser.paidAmount,
    phone: editingUser.phone || '',
    note: editingUser.adminNote || '',
  });
  editingUser.subscriptionHistory = uHist.slice(0, 50);

  await patchFirestore(`users/${editingUser.id}`, {
    planExpiresAt: editingUser.planExpiresAt,
    paidAmount: editingUser.paidAmount,
    phone: editingUser.phone || '',
    adminNote: editingUser.adminNote,
    subscriptionHistoryJson: JSON.stringify(editingUser.subscriptionHistory),
    dailyLimit: editingUser.dailyLimit,
    totalLimit: editingUser.totalLimit,
    aiEnabled: editingUser.aiEnabled,
    aiLimit: editingUser.aiLimit,
    aiUsedCount: editingUser.aiUsedCount,
    notifyBeforeDays: editingUser.notifyBeforeDays,
    expiryNotifyMessage: editingUser.expiryNotifyMessage,
    ...(editingUser.aiUsedCount === 0 ? { aiWindowStartAt: '' } : {}),
    isCustomOverride: true,
    isSuspended: false,
  });
  el('userModal').classList.add('hidden');
  renderAll();
  showToast('هەژمار بە سەرکەوتوویی بەرز کرایەوە');
};

const PUSH_API_URL = 'https://jzdanakam-bexdre.vercel.app/api/send-push';

function renderPushUserPickerList() {
  const listEl = el('pushPickerList');
  if (!listEl) return;
  const q = (el('pushPickerSearch')?.value || '').trim().toLowerCase();
  const selectedId = el('broadcastTargetUserId')?.value || '';
  const matched = users
    .filter((u) => {
      if (!q) return true;
      return (
        (u.fullName || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        String(u.shortId || '').includes(q) ||
        (u.recoveryEmail || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''));

  listEl.innerHTML = matched.length
    ? matched
        .map((u) => {
          const isSelected = u.id === selectedId;
          const pBadge =
            u.platform === 'ios'
              ? '<span class="badge ios">🍎 iOS</span>'
              : u.platform === 'android'
              ? '<span class="badge android">🤖 Android</span>'
              : '<span class="badge">📱</span>';
          const hasPush = u.expoPushToken && u.expoPushToken.startsWith('ExponentPushToken[');
          const pushBadge = hasPush
            ? '<span class="badge pro">Push ئامادەیە</span>'
            : '<span class="badge">ناو ئەپ</span>';
          return `
            <button type="button" onclick="selectPushTargetUser('${esc(u.id)}')" style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:right;padding:10px 12px;border-radius:12px;border:1px solid ${
              isSelected ? 'var(--primary)' : 'var(--border)'
            };background:${isSelected ? 'rgba(56,189,248,0.14)' : 'var(--card-bg)'};color:var(--text);cursor:pointer;">
              <div style="display:flex;flex-direction:column;gap:2px;">
                <strong>${isSelected ? '✅ ' : '⚪ '}${esc(u.fullName)}</strong>
                <span class="muted small-txt">@${esc(u.username)} • #${esc(u.shortId || '')}</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${pBadge}
                ${pushBadge}
              </div>
            </button>
          `;
        })
        .join('')
    : '<div class="muted" style="padding:14px;text-align:center;">هیچ بەکارهێنەرێک نەدۆزرایەوە</div>';
}

window.selectPushTargetUser = (uid) => {
  if (el('broadcastTargetUserId')) el('broadcastTargetUserId').value = uid;
  if (el('pushUserPickerModal')) el('pushUserPickerModal').classList.add('hidden');
  updateBroadcastBadge();
};

if (el('openUserPickerModalBtn')) {
  el('openUserPickerModalBtn').onclick = () => {
    if (el('pushPickerSearch')) el('pushPickerSearch').value = '';
    renderPushUserPickerList();
    if (el('pushUserPickerModal')) el('pushUserPickerModal').classList.remove('hidden');
  };
}
if (el('closePushUserPickerBtn')) {
  el('closePushUserPickerBtn').onclick = () => {
    if (el('pushUserPickerModal')) el('pushUserPickerModal').classList.add('hidden');
  };
}
if (el('pushPickerSearch')) {
  el('pushPickerSearch').oninput = renderPushUserPickerList;
}

function getBroadcastTargets() {
  const aud = el('broadcastAudience')?.value || 'all';
  if (aud === 'single') {
    const uid = el('broadcastTargetUserId')?.value || '';
    const u = users.find((x) => x.id === uid);
    return u ? [u] : [];
  }
  const now = Date.now();
  return users.filter((u) => {
    if (aud === 'ios') return u.platform === 'ios';
    if (aud === 'android') return u.platform === 'android';
    if (aud === 'pro') return Boolean(u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now);
    if (aud === 'free') return !(u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now);
    return true;
  });
}

function updateBroadcastBadge() {
  const badge = el('broadcastPushBadge');
  const aud = el('broadcastAudience')?.value || 'all';
  const wrap = el('singleUserPickerWrap');
  const lbl = el('selectedTargetUserLabel');
  const btn = el('sendBroadcastPushBtn');
  if (wrap) wrap.classList.toggle('hidden', aud !== 'single');
  if (btn && !btn.disabled) {
    btn.textContent =
      aud === 'single' ? '🎯 ناردنی نۆتیفیکەیشن بۆ ئەم کەسە' : '📣 ناردنی نۆتیفیکەیشن بۆ هەمووان';
  }
  const targets = getBroadcastTargets();
  const withToken = targets.filter((u) => u.expoPushToken && u.expoPushToken.startsWith('ExponentPushToken[')).length;
  if (aud === 'single') {
    const u = targets[0];
    if (lbl) {
      lbl.textContent = u
        ? `✅ ${u.fullName} (@${u.username} • #${u.shortId || ''})`
        : 'هیچ کەس هەڵنەبژێردراوە';
    }
    if (badge) {
      badge.textContent = u
        ? `🎯 تایبەت: ${u.fullName} • ${withToken ? 'ئامادەی Push' : 'بێ Push (ناو ئەپ)'}`
        : '🎯 کەس هەڵنەبژێردراوە';
    }
  } else if (badge) {
    badge.textContent = `ئامادەی ناردن: ${withToken} مۆبایل (کۆی ${targets.length})`;
  }
}

if (el('broadcastAudience')) {
  el('broadcastAudience').onchange = updateBroadcastBadge;
}

let adminNotifHistory = [];

async function fetchAdminNotifications() {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/admin_notifications?pageSize=100&key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const json = await res.json();
    adminNotifHistory = (json.documents || [])
      .map((d) => {
        const f = d.fields || {};
        const str = (k) => (f[k] && f[k].stringValue) || '';
        const num = (k) => Number(f[k]?.integerValue ?? f[k]?.doubleValue ?? 0) || 0;
        const docId = d.name ? d.name.split('/').pop() : '';
        return {
          id: str('id') || docId,
          title: str('title'),
          body: str('body'),
          audience: str('audience') || 'all',
          targetUserId: str('targetUserId'),
          targetUserName: str('targetUserName'),
          sentPushCount: num('sentPushCount'),
          targetCount: num('targetCount'),
          errors: num('errors'),
          errorDetail: str('errorDetail'),
          createdAt: str('createdAt'),
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    renderAdminNotifHistory();
  } catch {}
}

function getAudienceLabel(aud, targetName) {
  if (aud === 'single') return `🎯 تایبەت: ${targetName || 'بەکارهێنەر'}`;
  if (aud === 'ios') return '🍎 تەنها iOS';
  if (aud === 'android') return '🤖 تەنها Android';
  if (aud === 'pro') return '👑 تەنها Pro';
  if (aud === 'free') return '🆓 تەنها Free';
  return '📣 هەمووان';
}

function renderAdminNotifHistory() {
  const listEl = el('adminNotifHistoryList');
  const countEl = el('adminNotifHistoryCount');
  if (countEl) countEl.textContent = adminNotifHistory.length;
  if (!listEl) return;
  listEl.innerHTML = adminNotifHistory.length
    ? adminNotifHistory
        .map((n) => {
          const audBadge = `<span class="badge ${n.audience === 'single' ? 'pro' : ''}">${esc(
            getAudienceLabel(n.audience, n.targetUserName)
          )}</span>`;
          const statusBadge =
            n.errors > 0
              ? `<span class="badge suspended">Push: ${n.sentPushCount}/${n.targetCount} • هەڵە: ${n.errors}</span>`
              : `<span class="badge active">Push: ${n.sentPushCount}/${n.targetCount}</span>`;
          return `
            <div style="padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:rgba(255,255,255,0.03);display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div>
                  <strong>${esc(n.title)}</strong>
                  <span class="muted small-txt" style="margin-inline-start:8px;">${
                    n.createdAt ? n.createdAt.slice(0, 16).replace('T', ' ') : ''
                  }</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  ${audBadge}
                  ${statusBadge}
                </div>
              </div>
              <div class="muted small-txt">${esc(n.body)}</div>
              ${n.errorDetail ? `<div class="small-txt" style="color:var(--danger);">${esc(n.errorDetail)}</div>` : ''}
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px;">
                <button type="button" class="btn-pill" onclick="replayAdminNotification('${esc(n.id)}')">🔁 دووبارە ناردنەوە (Replay)</button>
                <button type="button" class="btn-danger" onclick="deleteAdminNotification('${esc(n.id)}')">🗑️ سڕینەوە</button>
              </div>
            </div>
          `;
        })
        .join('')
    : '<div class="muted small-txt">هێشتا هیچ نۆتیفیکەیشنێک نەنێردراوە</div>';
}

async function executeAdminNotificationSend({ aud, targetUserId, title, body }) {
  const isSingle = aud === 'single';
  let targets = [];
  if (isSingle) {
    const u = users.find((x) => x.id === targetUserId);
    targets = u ? [u] : [];
  } else {
    const now = Date.now();
    targets = users.filter((u) => {
      if (aud === 'ios') return u.platform === 'ios';
      if (aud === 'android') return u.platform === 'android';
      if (aud === 'pro') return Boolean(u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now);
      if (aud === 'free') return !(u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now);
      return true;
    });
  }
  if (!targets.length) {
    showToast(isSingle ? 'بەکارهێنەری دیاریکراو نەدۆزرایەوە' : 'هیچ بەکارهێنەرێک لەم گرووپەدا نییە', true);
    return null;
  }

  const nowIso = new Date().toISOString();
  const notifId = isSingle ? `private_${targets[0].id}_${Date.now()}` : `broadcast_${Date.now()}`;
  const seenTokens = new Set();
  const messages = [];
  for (const u of targets) {
    if (!u.expoPushToken || !u.expoPushToken.startsWith('ExponentPushToken[')) continue;
    if (seenTokens.has(u.expoPushToken)) continue;
    seenTokens.add(u.expoPushToken);
    messages.push({
      to: u.expoPushToken,
      sound: 'default',
      title,
      body,
      channelId: 'admin_alerts',
      priority: 'high',
      data: isSingle
        ? { notifId, isPrivate: true, targetUserId: u.id }
        : { notifId, isBroadcast: true },
    });
  }

  let pushRes = { ok: true, total: messages.length, sent: 0, errors: 0, details: [] };
  if (messages.length > 0) {
    const resp = await fetch(PUSH_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    });
    pushRes = await resp.json().catch(() => pushRes);
  }

  for (let i = 0; i < targets.length; i += 10) {
    await Promise.all(
      targets.slice(i, i + 10).map((u) =>
        patchFirestore(`users/${u.id}`, {
          adminNotifId: notifId,
          adminNotifTitle: title,
          adminNotifBody: body,
          adminNotifAt: nowIso,
        }).catch(() => {})
      )
    );
  }

  const histRecord = {
    id: notifId,
    title,
    body,
    audience: aud,
    targetUserId: isSingle ? targets[0].id : '',
    targetUserName: isSingle ? targets[0].fullName : '',
    sentPushCount: pushRes.sent || 0,
    targetCount: targets.length,
    errors: pushRes.errors || 0,
    errorDetail: pushRes.details?.[0] ? JSON.stringify(pushRes.details[0]).slice(0, 220) : '',
    createdAt: nowIso,
  };
  await patchFirestore(`admin_notifications/${notifId}`, histRecord).catch(() => {});
  adminNotifHistory.unshift(histRecord);
  renderAdminNotifHistory();

  return { isSingle, targets, pushRes, histRecord };
}

window.replayAdminNotification = async (id) => {
  const item = adminNotifHistory.find((x) => x.id === id);
  if (!item) return;
  try {
    const result = await executeAdminNotificationSend({
      aud: item.audience,
      targetUserId: item.targetUserId,
      title: item.title,
      body: item.body,
    });
    if (result) {
      showToast(`🔁 نۆتیفیکەیشن دووبارە نێردرایەوە (${result.pushRes.sent || 0} Push)`);
    }
  } catch {
    showToast('کێشە لە دووبارە ناردنەوەدا ڕوویدا', true);
  }
};

window.deleteAdminNotification = async (id) => {
  await deleteFirestore(`admin_notifications/${id}`).catch(() => {});
  adminNotifHistory = adminNotifHistory.filter((x) => x.id !== id);
  renderAdminNotifHistory();
  showToast('تۆماری نۆتیفیکەیشن سڕایەوە');
};

if (el('sendBroadcastPushBtn')) {
  el('sendBroadcastPushBtn').onclick = async () => {
    const aud = el('broadcastAudience')?.value || 'all';
    const isSingle = aud === 'single';
    const title = (el('broadcastPushTitle')?.value || '').trim() || 'جزدانەکەم';
    const body = (el('broadcastPushBody')?.value || '').trim();
    if (!body) {
      showToast('تکایە ناوەڕۆکی پەیامەکە بنووسە', true);
      return;
    }
    const targetUserId = el('broadcastTargetUserId')?.value || '';
    const btn = el('sendBroadcastPushBtn');
    const resEl = el('broadcastPushResult');
    btn.disabled = true;
    btn.textContent = 'خەریکی ناردنە...';
    if (resEl) resEl.textContent = '';

    try {
      const result = await executeAdminNotificationSend({ aud, targetUserId, title, body });
      if (result) {
        const { targets, pushRes } = result;
        const summary = isSingle
          ? `✅ نێردرا بە تایبەت بۆ ${targets[0].fullName} (${pushRes.sent ? 'Push + ناو ئەپ' : 'تەنها ناو ئەپ'})`
          : `✅ نێردرا بۆ ${pushRes.sent || 0} مۆبایل (Push) • کۆی گشتی: ${targets.length} هەژمار${
              pushRes.errors ? ` • هەڵە: ${pushRes.errors}` : ''
            }`;
        if (resEl) resEl.textContent = summary;
        showToast(isSingle ? `🎯 نێردرا بۆ ${targets[0].fullName}` : `📣 نۆتیفیکەیشن نێردرا (${pushRes.sent || 0} Push)`);
      }
    } catch (err) {
      if (resEl) resEl.textContent = '❌ کێشە لە ناردندا ڕوویدا';
      showToast('کێشە لە ناردنی نۆتیفیکەیشن ڕوویدا', true);
    } finally {
      btn.disabled = false;
      btn.textContent = isSingle ? '🎯 ناردنی نۆتیفیکەیشن بۆ ئەم کەسە' : '📣 ناردنی نۆتیفیکەیشن بۆ هەمووان';
    }
  };
}

window.sendUserExpiryNotification = async (id, customBody) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  const daysLeft = getDaysLeft(u.planExpiresAt);
  const defaultBody =
    daysLeft !== null && daysLeft >= 0
      ? `ئاگاداری: تەنها ${daysLeft} ڕۆژ ماوە بۆ تەواوبوونی وادەی بەشداریکردنەکەت، تکایە نوێی بکەرەوە.`
      : 'ئاگاداری: وادەی بەشداریکردنەکەت نزیک بووەتەوە لە تەواوبوون، تکایە نوێی بکەرەوە.';
  const body = (customBody || u.expiryNotifyMessage || '').trim() || defaultBody;
  const nowIso = new Date().toISOString();
  const notifId = `notif_${Date.now()}`;
  const title = 'ئاگاداری بەسەرچوونی بەشداریکردن';

  await patchFirestore(`users/${u.id}`, {
    adminNotifId: notifId,
    adminNotifTitle: title,
    adminNotifBody: body,
    adminNotifAt: nowIso,
  });
  if (u.expoPushToken) {
    try {
      await fetch(PUSH_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            {
              to: u.expoPushToken,
              sound: 'default',
              title: `🔔 ${title}`,
              body,
              channelId: 'admin_alerts',
              priority: 'high',
            },
          ],
        }),
      });
    } catch {}
  }
  u.adminNotifAt = nowIso;
  if (editingUser && editingUser.id === u.id && el('uLastNotifAt')) {
    el('uLastNotifAt').value = nowIso.slice(0, 16).replace('T', ' ');
  }
  showToast(`🔔 نۆتیفیکەیشن نێردرا بۆ ${u.fullName}`);
};

if (el('sendUserNotifyBtn')) {
  el('sendUserNotifyBtn').onclick = async () => {
    if (!editingUser) return;
    const msg = el('uExpiryNotifyMsg').value.trim();
    const notifyDays = Math.max(0, parseInt(el('uNotifyBeforeDays').value, 10) || 0);
    editingUser.notifyBeforeDays = notifyDays;
    editingUser.expiryNotifyMessage = msg;
    await patchFirestore(`users/${editingUser.id}`, {
      notifyBeforeDays: notifyDays,
      expiryNotifyMessage: msg,
    });
    await window.sendUserExpiryNotification(editingUser.id, msg);
  };
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

if (el('setUserPasswordBtn')) {
  el('setUserPasswordBtn').onclick = async () => {
    if (!editingUser) return;
    const newPass = (el('uNewPassword')?.value || '').trim();
    if (newPass.length < 4) {
      showToast('پاسۆرد دەبێت لانیکەم ٤ پیت یان ژمارە بێت', true);
      return;
    }
    const adminPasswordHash = await sha256Hex(newPass);
    const passwordResetAt = new Date().toISOString();
    await patchFirestore(`users/${editingUser.id}`, {
      adminPasswordHash,
      passwordResetAt,
    });
    el('uNewPassword').value = '';
    showToast(`🔑 پاسۆردی نوێ بۆ ${editingUser.fullName} دانرا`);
  };
}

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
  if (users.some((u) => u.username.toLowerCase() === username)) {
    showToast('ئەم ناوی بەکارهێنەرە پێشتر تۆمار کراوە!', true);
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
  Promise.allSettled([fetchGlobalPolicy(), fetchUsers(), fetchTutorials(), fetchSurveyConfig(), fetchFeedback(), fetchAdminNotifications()]);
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
      const shortId = str('shortId') || deriveShortId(docId);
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

// --- Onboarding Survey Management & Analytics ---
const DEFAULT_SURVEY_DATA = {
  ku: [
    { id: 'q1', question: '1. ئامانجی سەرەکیت لە بەکارهێنانی جزدانەکەم چییە؟', options: ['ڕێکخستنی خەرجی ڕۆژانە', 'بەدواداچوونی قەرزەکان', 'پاشەکەوتکردنی پارە', 'هەموویان بەیەکەوە'] },
    { id: 'q2', question: '2. زیاتر پارەکانت لە کام جزدانە هەڵدەگریت؟', options: ['کاش (نەقد)', 'بانکی FIB', 'FastPay / Qi / AsiaPay', 'تێکەڵەی کاش و کارت'] },
    { id: 'q3', question: '3. چەند جار حیساباتی خۆت تۆمار دەکەیت؟', options: ['هەموو ڕۆژێک', 'هەفتەی چەند جارێک', 'مانگی جارێک', 'تازە دەست پێدەکەم'] },
    { id: 'q4', question: '4. زۆرترین خەرجی مانگانەت بۆ چییە؟', options: ['خواردن و بازاڕکردن', 'کرێ و فاتوورەکان', 'هاتوچۆ و سوتەمەنی', 'پێداویستی تایبەت'] },
    { id: 'q5', question: '5. ئایا مامەڵەی قەرزت لەگەڵ خەڵکدا هەیە؟', options: ['بەڵێ، بەردەوام', 'بەڵێ، جاروبار', 'تەنها قەرز دەدەم', 'نەخێر، زۆر بە دەگمەن'] },
    { id: 'q6', question: '6. کام کاتەت پێ باشترە بۆ بیرخەرەوە و تۆمارکردن؟', options: ['بەیانیان', 'دوانیوەڕوان', 'شەوان پێش خەوتن', 'تەنها کاتی پێویست'] },
    { id: 'q7', question: '7. شێوازی پاشەکەوتکردنت چۆنە؟', options: ['بڕێکی جێگیری مانگانە', 'ئەوەی لە خەرجی دەمێنێتەوە', 'بۆ ئامانجێکی دیاریکراو', 'دەمەوێت لێرەوە فێربم'] },
    { id: 'q8', question: '8. کام جۆرە ڕاپۆرتەت زۆرترین سوودی بۆت هەیە؟', options: ['ڕاپۆرتی ئەمڕۆ و ڕۆژانە', 'ڕاپۆرتی هەفتانە', 'ڕاپۆرتی مانگانە', 'ڕاپۆرت بەپێی پۆلێنەکان'] },
    { id: 'q9', question: '9. چۆن دەتەوێت داتاکانت پاشەکەوت بکرێن؟', options: ['تەنها لەسەر مۆبایلەکەم', 'گووگڵ درایڤ (Google Drive)', 'فایلی لۆکاڵی JSON', 'هەردووکیان بەیەکەوە'] },
    { id: 'q10', question: '10. چ شێوازێکی ڕووکار زیاتر دەگونجێت لەگەڵت؟', options: ['دۆخی تاریک (Dark)', 'دۆخی ڕووناک (Light)', 'هەردووکیان بەپێی کات', 'ڕەنگی تایبەت و کەستەم'] },
  ],
  ar: [
    { id: 'q1', question: '1. ما هو هدفك الرئيسي من استخدام جزدانكم؟', options: ['تنظيم المصاريف اليومية', 'متابعة الديون', 'الادخار المالي', 'جميعها معاً'] },
    { id: 'q2', question: '2. أين تحتفظ بأموالك غالباً؟', options: ['نقداً (كاش)', 'مصرف FIB', 'FastPay / Qi / AsiaPay', 'مزيج بين الكاش والبطاقات'] },
    { id: 'q3', question: '3. كم مرة تسجل حساباتك؟', options: ['يومياً', 'عدة مرات في الأسبوع', 'مرة في الشهر', 'أبدأ الآن'] },
    { id: 'q4', question: '4. ما هو أكبر بند إنفاق لديك شهرياً؟', options: ['الطعام والتسوق', 'الإيجار والفواتير', 'المواصلات والوقود', 'المشتريات الشخصية'] },
    { id: 'q5', question: '5. هل لديك تعاملات ديون مع الآخرين؟', options: ['نعم، باستمرار', 'أحياناً', 'أُقرض فقط', 'نادراً جداً'] },
    { id: 'q6', question: '6. ما الوقت المفضل للتذكيرات؟', options: ['صباحاً', 'عصراً', 'مساءً قبل النوم', 'حسب الحاجة فقط'] },
    { id: 'q7', question: '7. كيف تدّخر أموالك عادةً؟', options: ['مبلغ ثابت شهرياً', 'المتبقي بعد المصاريف', 'لهدف محدد', 'أريد البدء الآن'] },
    { id: 'q8', question: '8. أي نوع من التقارير تفضل؟', options: ['تقرير اليوم', 'التقرير الأسبوعي', 'التقرير الشهري', 'حسب التصنيفات'] },
    { id: 'q9', question: '9. كيف تفضل حفظ نسخة احتياطية؟', options: ['على الهاتف فقط', 'Google Drive', 'ملف JSON محلي', 'كلاهما معاً'] },
    { id: 'q10', question: '10. ما مظهر التطبيق المفضل لديك؟', options: ['الوضع الداكن', 'الوضع الفاتح', 'تلقائي حسب الوقت', 'ألوان مخصصة'] },
  ],
  en: [
    { id: 'q1', question: '1. What is your main goal with Jzdanakam?', options: ['Track daily expenses', 'Manage debts', 'Save more money', 'All of the above'] },
    { id: 'q2', question: '2. Where do you keep most of your money?', options: ['Cash', 'FIB Bank', 'FastPay / Qi / AsiaPay', 'Mix of Cash & Cards'] },
    { id: 'q3', question: '3. How often do you record your finances?', options: ['Every day', 'A few times a week', 'Once a month', 'Just getting started'] },
    { id: 'q4', question: '4. What is your biggest monthly expense?', options: ['Food & groceries', 'Rent & bills', 'Transport & fuel', 'Personal shopping'] },
    { id: 'q5', question: '5. Do you track debts with people?', options: ['Yes, frequently', 'Occasionally', 'Only lending', 'Rarely'] },
    { id: 'q6', question: '6. When do you prefer reminders?', options: ['Morning', 'Afternoon', 'Evening before sleep', 'Only when needed'] },
    { id: 'q7', question: '7. How do you usually save money?', options: ['Fixed monthly amount', 'Whatever is left over', 'For a specific goal', 'Want to start now'] },
    { id: 'q8', question: '8. Which report view helps you most?', options: ['Today / Daily report', 'Weekly report', 'Monthly report', 'By category'] },
    { id: 'q9', question: '9. How do you prefer to back up data?', options: ['On device only', 'Google Drive', 'Local JSON file', 'Both cloud & local'] },
    { id: 'q10', question: '10. Which app appearance do you prefer?', options: ['Dark mode', 'Light mode', 'Switch by time', 'Custom accent colors'] },
  ],
};

let surveyData = JSON.parse(JSON.stringify(DEFAULT_SURVEY_DATA));

async function fetchSurveyConfig() {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/admin_config/onboarding_survey?key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (res.ok) {
      const doc = await res.json();
      const raw = doc.fields?.surveyJson?.stringValue;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.ku)) surveyData = parsed;
      }
    }
  } catch {}
  renderSurveySection();
}

function renderSurveyChart() {
  if (typeof Chart === 'undefined') return;
  const sel = el('surveyChartSelect');
  if (!sel || !surveyData.ku.length) return;
  const qIdx = Math.max(0, Math.min(surveyData.ku.length - 1, parseInt(sel.value || '0', 10) || 0));
  const q = surveyData.ku[qIdx];
  const counts = [0, 0, 0, 0];
  for (const u of users) {
    if (u.surveyAnswers && u.surveyAnswers[q.id] !== undefined) {
      const oi = Number(u.surveyAnswers[q.id]);
      if (oi >= 0 && oi < 4) counts[oi]++;
    }
  }
  const isLight = document.body.classList.contains('light');
  const txtColor = isLight ? '#334155' : '#cbd5e1';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
  if (charts.survey) charts.survey.destroy();
  const ctx = el('surveyChart')?.getContext('2d');
  if (!ctx) return;
  charts.survey = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: q.options,
      datasets: [{
        label: 'ژمارەی هەڵبژاردن',
        data: counts,
        backgroundColor: ['#38bdf8', '#4ade80', '#fcd34d', '#c084fc'],
        borderRadius: 10,
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { beginAtZero: true, ticks: { stepSize: 1, color: txtColor }, grid: { color: gridColor } },
        y: { ticks: { color: txtColor, font: { family: 'BahijJanna', weight: 'bold' } }, grid: { display: false } },
      },
      plugins: { legend: { display: false } },
    },
  });
}

function renderSurveySection() {
  const kuList = surveyData.ku || [];
  const sel = el('surveyChartSelect');
  if (sel) {
    const prev = sel.value || '0';
    sel.innerHTML = kuList.map((q, i) => `<option value="${i}">${esc(q.question.slice(0, 42))}</option>`).join('');
    sel.value = prev;
  }

  const respondents = users.filter((u) => u.surveyAnswers && Object.keys(u.surveyAnswers).length > 0);
  if (el('surveyRespondentsBadge')) el('surveyRespondentsBadge').textContent = `${respondents.length} وەڵامدەر`;
  if (el('surveyUserAnswersCount')) el('surveyUserAnswersCount').textContent = respondents.length;

  // Summary Table
  if (el('surveySummaryBody')) {
    el('surveySummaryBody').innerHTML = kuList.map((q, i) => {
      const counts = [0, 0, 0, 0];
      let total = 0;
      for (const u of respondents) {
        const oi = Number(u.surveyAnswers[q.id]);
        if (!Number.isNaN(oi) && oi >= 0 && oi < 4) {
          counts[oi]++;
          total++;
        }
      }
      let bestIdx = 0;
      for (let k = 1; k < 4; k++) if (counts[k] > counts[bestIdx]) bestIdx = k;
      const topTxt = total > 0 ? q.options[bestIdx] : 'هێشتا وەڵام نییە';
      const pct = total > 0 ? Math.round((counts[bestIdx] / total) * 100) : 0;
      return `
        <tr>
          <td><b>${i + 1}</b></td>
          <td>${esc(q.question)}</td>
          <td><span class="badge active">${esc(topTxt)}</span></td>
          <td><b>${counts[bestIdx]}</b> (${pct}%)</td>
        </tr>
      `;
    }).join('');
  }

  // Per-User Answers
  if (el('surveyUserAnswersList')) {
    el('surveyUserAnswersList').innerHTML = respondents.length
      ? respondents.map((u) => {
          const rows = kuList.map((q, i) => {
            const oi = Number(u.surveyAnswers[q.id]);
            const ansTxt = !Number.isNaN(oi) && q.options[oi] ? q.options[oi] : '-';
            return `<div class="survey-ans-row"><span><b>پ${i + 1}:</b></span><span>${esc(ansTxt)}</span></div>`;
          }).join('');
          return `
            <div class="glass-card user-card">
              <div class="user-head">
                <strong>${esc(u.fullName)} <span class="muted">@${esc(u.username)}</span></strong>
                <span class="badge ${u.platform === 'ios' ? 'ios' : 'android'}">${u.platform === 'ios' ? '🍎 iOS' : '🤖 Android'}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:5px;">${rows}</div>
            </div>
          `;
        }).join('')
      : `<div class="muted">هێشتا هیچ بەکارهێنەرێک وەڵامی ڕاپرسی نەناردووە</div>`;
  }

  renderSurveyEditor();
  renderSurveyChart();
}

function renderSurveyEditor() {
  const lang = el('surveyEditLang')?.value || 'ku';
  const list = surveyData[lang] || [];
  if (!el('surveyEditorList')) return;
  el('surveyEditorList').innerHTML = list.map((q, qi) => `
    <div class="glass-card user-card">
      <label>پرسیاری ${qi + 1}</label>
      <input type="text" data-sq="${qi}" value="${esc(q.question)}" />
      <div class="grid-2" style="margin:4px 0 0;">
        ${q.options.map((opt, oi) => `
          <div>
            <label>هەڵبژاردنی ${oi + 1}</label>
            <input type="text" data-sq="${qi}" data-so="${oi}" value="${esc(opt)}" />
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

if (el('surveyChartSelect')) el('surveyChartSelect').onchange = renderSurveyChart;
if (el('surveyEditLang')) el('surveyEditLang').onchange = renderSurveyEditor;
if (el('saveSurveyBtn')) {
  el('saveSurveyBtn').onclick = async () => {
    const lang = el('surveyEditLang').value;
    document.querySelectorAll('#surveyEditorList input[data-sq]').forEach((inp) => {
      const qi = Number(inp.dataset.sq);
      if (inp.dataset.so !== undefined) {
        const oi = Number(inp.dataset.so);
        surveyData[lang][qi].options[oi] = inp.value.trim();
      } else {
        surveyData[lang][qi].question = inp.value.trim();
      }
    });
    await patchFirestore('admin_config/onboarding_survey', {
      surveyJson: JSON.stringify(surveyData),
      updatedAt: new Date().toISOString(),
    });
    renderSurveySection();
    showToast('پرسیارەکانی ڕاپرسی پاشەکەوت کران و بۆ ئەپ نێردران');
  };
}

// --- Help & Feedback Inbox ---
let feedbacks = [];
let fbFilter = 'all';

async function fetchFeedback() {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/feedback?pageSize=200&key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const json = await res.json();
    feedbacks = (json.documents || []).map((d) => {
      const f = d.fields || {};
      const str = (k) => (f[k] && f[k].stringValue) || '';
      const docId = d.name ? d.name.split('/').pop() : '';
      const shortId = str('shortId') || deriveShortId(docId);
      return {
        id: str('id') || docId,
        type: str('type') || 'feedback',
        optionalName: str('optionalName'),
        message: str('message'),
        username: str('username'),
        imageDataUrl: str('imageDataUrl'),
        platform: str('platform').toLowerCase(),
        createdAt: str('createdAt'),
      };
    }).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    renderFeedbackList();
  } catch {}
}

function renderFeedbackList() {
  const container = el('feedbackList');
  if (!container) return;
  const list = feedbacks.filter((item) => fbFilter === 'all' || item.type === fbFilter);
  container.innerHTML = list.length
    ? list.map((item) => {
        const isHelp = item.type === 'help';
        const displayName = item.optionalName || (item.username ? `@${item.username}` : 'بەکارهێنەر');
        return `
          <div class="glass-card user-card">
            <div class="user-head">
              <div class="user-meta">
                <strong>${esc(displayName)} ${item.username ? `<span class="muted">@${esc(item.username)}</span>` : ''}</strong>
                <span class="muted small-txt">${item.createdAt ? item.createdAt.slice(0, 16).replace('T', ' ') : ''}</span>
              </div>
              <div style="display:flex;gap:6px;">
                ${item.platform ? `<span class="badge ${item.platform === 'ios' ? 'ios' : 'android'}">${item.platform === 'ios' ? '🍎 iOS' : '🤖 Android'}</span>` : ''}
                <span class="badge ${isHelp ? 'suspended' : 'pro'}">${isHelp ? '🆘 یارمەتی' : '💡 فیدباک'}</span>
              </div>
            </div>
            <div class="tut-caption-box">${esc(item.message)}</div>
            ${
              item.imageDataUrl && item.imageDataUrl.startsWith('data:image/')
                ? `<div style="margin-top:8px;">
                     <a href="${esc(item.imageDataUrl)}" target="_blank" rel="noopener noreferrer" title="کردنەوەی وێنە بە قەبارەی تەواو">
                       <img src="${esc(item.imageDataUrl)}" alt="وێنەی فیدباک" style="max-width:100%;max-height:220px;border-radius:10px;border:1px solid var(--border);object-fit:cover;cursor:pointer;" />
                     </a>
                   </div>`
                : ''
            }
            <div class="user-actions">
              <button class="btn-danger" onclick="deleteFeedback('${esc(item.id)}')">سڕینەوە</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="muted">هێشتا هیچ نامەیەکی یارمەتی یان فیدباک نەهاتووە</div>`;
}

window.deleteFeedback = async (id) => {
  if (!confirm('دڵنیایت لە سڕینەوەی ئەم نامەیە؟')) return;
  await deleteFirestore(`feedback/${id}`);
  feedbacks = feedbacks.filter((x) => x.id !== id);
  renderFeedbackList();
  showToast('نامەکە سڕایەوە');
};

document.querySelectorAll('.fb-filter').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.fb-filter').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    fbFilter = btn.dataset.fb;
    renderFeedbackList();
  };
});

const AI_MODEL_PRESETS = {
  gemini: [
    { value: 'auto', label: '✨ خۆکارانە (باشترین مۆدێلی کارا)' },
    { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (خێرا و کارا)' },
    { value: 'gemini-3.5-flash', label: 'gemini-3.5-flash (نوێترین و زیرەکتر)' },
    { value: 'gemini-flash-latest', label: 'gemini-flash-latest (دوایین فلاش)' },
    { value: 'gemini-pro-latest', label: 'gemini-pro-latest (پڕۆ)' },
  ],
  claude: [
    { value: 'auto', label: '✨ خۆکارانە (باشترین مۆدێلی کارا)' },
    { value: 'claude-sonnet-4-20250514', label: 'claude-sonnet-4 (نوێترین)' },
    { value: 'claude-3-5-sonnet-latest', label: 'claude-3.5-sonnet' },
    { value: 'claude-3-5-haiku-latest', label: 'claude-3.5-haiku (خێرا)' },
  ],
  openai: [
    { value: 'auto', label: '✨ خۆکارانە (باشترین مۆدێلی کارا)' },
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (خێرا و هەرزان)' },
    { value: 'gpt-4o', label: 'gpt-4o (بەهێزترین)' },
    { value: 'gpt-4.1-mini', label: 'gpt-4.1-mini' },
  ],
};

function renderAiModelOptions(provider, currentModel) {
  const list = AI_MODEL_PRESETS[provider] || AI_MODEL_PRESETS.gemini;
  const sel = el('aiModelSelect');
  sel.innerHTML =
    list.map((m) => `<option value="${esc(m.value)}">${esc(m.label)}</option>`).join('') +
    `<option value="__custom__">✏️ مۆدێلی تر (دەستکرد)...</option>`;

  const match = list.find((m) => m.value === currentModel);
  if (match) {
    sel.value = match.value;
    el('aiModelInput').value = match.value;
  } else {
    sel.value = '__custom__';
    el('aiModelInput').value = currentModel || 'auto';
  }
}

async function fetchAiConfigAdmin() {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/admin_config/ai_config?key=${fbCfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) {
      let previewAudio = null;
el('previewAlarmBtn').onclick = () => {
  const s = el('alarmSoundSelect').value || 'alarm_ring.wav';
  if (previewAudio) {
    previewAudio.pause();
    previewAudio = null;
  }
  previewAudio = new Audio(`./sounds/${s}`);
  previewAudio.play().catch(() => showToast('نەتوانرا دەنگەکە لێبدرێت', true));
};

el('saveAlarmSoundBtn').onclick = async () => {
  const alarmSound = el('alarmSoundSelect').value || 'alarm_ring.wav';
  await patchFirestore('admin_config/global_policy', { alarmSound });
  showToast('دەنگی زەنگی بیرخەرەوە پاشەکەوت کرا ✅');
};

renderAiModelOptions('gemini', 'auto');
      return;
    }
    const doc = await res.json();
    const f = doc.fields || {};
    const str = (k, d = '') => f[k]?.stringValue ?? d;
    const num = (k, d = 0) => Number(f[k]?.integerValue ?? f[k]?.doubleValue ?? d);
    const bool = (k, d = false) => (f[k]?.booleanValue !== undefined ? Boolean(f[k].booleanValue) : d);
    const provider = str('provider', 'gemini');
    const model = str('model', 'auto') || 'auto';
    el('aiEnabledToggle').checked = bool('aiEnabled', false);
    el('aiProviderSelect').value = provider;
    renderAiModelOptions(provider, model);
    el('aiApiKeyInput').value = str('apiKey', '');
    el('aiDefaultLimitInput').value = num('defaultAiLimit', 5) || 5;
    el('aiSupportPhoneInput').value = str('supportPhone', '0708229696') || '0708229696';
    if (el('aiApiKeyInput').value.trim()) runLiveAiCheck(false);
  } catch {
    let previewAudio = null;
el('previewAlarmBtn').onclick = () => {
  const s = el('alarmSoundSelect').value || 'alarm_ring.wav';
  if (previewAudio) {
    previewAudio.pause();
    previewAudio = null;
  }
  previewAudio = new Audio(`./sounds/${s}`);
  previewAudio.play().catch(() => showToast('نەتوانرا دەنگەکە لێبدرێت', true));
};

el('saveAlarmSoundBtn').onclick = async () => {
  const alarmSound = el('alarmSoundSelect').value || 'alarm_ring.wav';
  await patchFirestore('admin_config/global_policy', { alarmSound });
  showToast('دەنگی زەنگی بیرخەرەوە پاشەکەوت کرا ✅');
};

renderAiModelOptions('gemini', 'auto');
  }
}

el('aiProviderSelect').onchange = () => {
  const p = el('aiProviderSelect').value;
  renderAiModelOptions(p, 'auto');
};

el('aiModelSelect').onchange = () => {
  const val = el('aiModelSelect').value;
  if (val !== '__custom__') {
    el('aiModelInput').value = val;
  } else {
    el('aiModelInput').focus();
  }
};

el('aiAutoBtn').onclick = () => {
  el('aiModelSelect').value = 'auto';
  el('aiModelInput').value = 'auto';
  showToast('مۆدی خۆکارانە (Auto) دیاری کرا — خۆی باشترین مۆدێل هەڵدەبژێرێت');
};

function setAiStatusBox(kind, htmlText) {
  const box = el('aiStatusBox');
  if (!box) return;
  box.style.display = 'block';
  if (kind === 'ok') {
    box.style.background = 'rgba(34, 197, 94, 0.14)';
    box.style.borderColor = 'rgba(34, 197, 94, 0.45)';
    box.style.color = '#4ade80';
  } else if (kind === 'warn') {
    box.style.background = 'rgba(245, 158, 11, 0.14)';
    box.style.borderColor = 'rgba(245, 158, 11, 0.45)';
    box.style.color = '#fbbf24';
  } else if (kind === 'loading') {
    box.style.background = 'rgba(59, 130, 246, 0.12)';
    box.style.borderColor = 'rgba(59, 130, 246, 0.35)';
    box.style.color = 'var(--text)';
  } else {
    box.style.background = 'rgba(239, 68, 68, 0.14)';
    box.style.borderColor = 'rgba(239, 68, 68, 0.45)';
    box.style.color = '#f87171';
  }
  box.innerHTML = htmlText;
}

async function runLiveAiCheck(showToastResult = false) {
  const provider = el('aiProviderSelect').value || 'gemini';
  const apiKey = el('aiApiKeyInput').value.trim();
  const chosenModel = el('aiModelInput').value.trim() || 'auto';
  const isEnabled = Boolean(el('aiEnabledToggle').checked);

  if (!apiKey) {
    setAiStatusBox('warn', '⚠️ هێشتا هیچ API Keyـەک دانەنراوە.');
    return;
  }

  const candidates =
    chosenModel === 'auto'
      ? (AI_MODEL_PRESETS[provider] || []).filter((m) => m.value !== 'auto').map((m) => m.value)
      : [chosenModel];

  setAiStatusBox('loading', '⏳ خەریکی پشکنینی کلیل و مۆدێلە...');
  el('testAiBtn').textContent = '⏳ پشکنین...';

  try {
    let workingModel = '';
    let lastStatus = '';
    for (const model of candidates) {
      try {
        if (provider === 'gemini') {
          const r = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Say OK' }] }] }),
            }
          );
          if (r.ok) { workingModel = model; break; }
          lastStatus = `HTTP ${r.status}`;
        } else if (provider === 'claude') {
          const r = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': apiKey,
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true',
            },
            body: JSON.stringify({ model, max_tokens: 10, messages: [{ role: 'user', content: 'Say OK' }] }),
          });
          if (r.ok) { workingModel = model; break; }
          lastStatus = `HTTP ${r.status}`;
        } else if (provider === 'openai') {
          const r = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ model, max_tokens: 10, messages: [{ role: 'user', content: 'Say OK' }] }),
          });
          if (r.ok) { workingModel = model; break; }
          lastStatus = `HTTP ${r.status}`;
        }
      } catch {}
    }

    if (workingModel) {
      const appFlag = isEnabled
        ? '🟢 لە ناو ئەپەکەدا چالاکە (بەکارهێنەران دەتوانن بەکاری بهێنن)'
        : '🟡 کلیلەکە کار دەکات، بەڵام سەح لە <strong>«چالاککردنی زیرەکی دەستکرد لە ناو ئەپەکەدا»</strong> بدە تا لە ئەپەکەدا بکرێتەوە!';
      setAiStatusBox(isEnabled ? 'ok' : 'warn', `✅ <strong>ئەکتیڤە و کار دەکات!</strong> (مۆدێل: <code>${esc(workingModel)}</code>)<br/>${appFlag}`);
      if (showToastResult) showToast(`✅ کلیل و مۆدێلی ${workingModel} بە سەرکەوتوویی کار دەکات!`);
    } else {
      setAiStatusBox('err', `❌ <strong>کلیلەکە کار ناکات یان مۆدێلەکە بەردەست نییە</strong> (${esc(lastStatus || 'Error')}).`);
      if (showToastResult) showToast('❌ هیچ مۆدێلێک بەم کلیلە وەڵامی نەدایەوە، کلیلەکە بپشکنە', true);
    }
  } finally {
    el('testAiBtn').textContent = '🧪 تاقیکردنەوەی کلیل';
  }
}

let aiKeyDebounce = null;
el('aiApiKeyInput').oninput = () => {
  clearTimeout(aiKeyDebounce);
  aiKeyDebounce = setTimeout(() => runLiveAiCheck(false), 700);
};
el('aiEnabledToggle').onchange = () => {
  if (el('aiApiKeyInput').value.trim()) runLiveAiCheck(false);
};

el('testAiBtn').onclick = () => runLiveAiCheck(true);

el('saveAiConfigBtn').onclick = async () => {
  const aiEnabled = Boolean(el('aiEnabledToggle').checked);
  const provider = el('aiProviderSelect').value || 'gemini';
  const model = el('aiModelInput').value.trim() || 'auto';
  const apiKey = el('aiApiKeyInput').value.trim();
  const defaultAiLimit = Math.max(1, parseInt(el('aiDefaultLimitInput').value, 10) || 5);
  const supportPhone = el('aiSupportPhoneInput').value.trim() || '0708229696';

  await patchFirestore('admin_config/ai_config', {
    aiEnabled,
    provider,
    model,
    apiKey,
    defaultAiLimit,
    supportPhone,
    updatedAt: new Date().toISOString(),
  });
  await runLiveAiCheck(false);
  if (apiKey && !aiEnabled) {
    showToast('⚠️ پاشەکەوت کرا، بەڵام بیرت نەچێت سەح لە «چالاککردنی زیرەکی دەستکرد» بدەیت!', true);
  } else {
    showToast('ڕێکخستنی زیرەکی دەستکرد پاشەکەوت کرا ✅');
  }
};

let previewAudio = null;
el('previewAlarmBtn').onclick = () => {
  const s = el('alarmSoundSelect').value || 'alarm_ring.wav';
  if (previewAudio) {
    previewAudio.pause();
    previewAudio = null;
  }
  previewAudio = new Audio(`./sounds/${s}`);
  previewAudio.play().catch(() => showToast('نەتوانرا دەنگەکە لێبدرێت', true));
};

el('saveAlarmSoundBtn').onclick = async () => {
  const alarmSound = el('alarmSoundSelect').value || 'alarm_ring.wav';
  await patchFirestore('admin_config/global_policy', { alarmSound });
  showToast('دەنگی زەنگی بیرخەرەوە پاشەکەوت کرا ✅');
};

renderAiModelOptions('gemini', 'auto');
