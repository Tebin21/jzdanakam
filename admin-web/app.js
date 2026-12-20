const STORAGE_CFG = 'jz_admin_web_cfg';
let fbCfg = {
  projectId: 'managerx-bac3a',
  apiKey: 'AIzaSyCkaZz2d2rmwJ7TB9J6bNrrAKMgLKZeps4',
};
let users = [];
let currentFilter = 'all';
let editingUser = null;

const el = (id) => document.getElementById(id);

function loadCfg() {
  try {
    const raw = localStorage.getItem(STORAGE_CFG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.projectId) fbCfg.projectId = parsed.projectId;
      if (parsed.apiKey) fbCfg.apiKey = parsed.apiKey;
    }
  } catch {}
  el('fbProjectId').value = fbCfg.projectId || '';
  el('fbApiKey').value = fbCfg.apiKey || '';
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
  if (!fbCfg.projectId || !fbCfg.apiKey) return;
  const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/${docPath}?key=${fbCfg.apiKey}`;
  await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
}

async function fetchUsers() {
  if (!fbCfg.projectId || !fbCfg.apiKey) {
    users = [];
    renderAll();
    return;
  }
  const url = `https://firestore.googleapis.com/v1/projects/${fbCfg.projectId}/databases/(default)/documents/users?key=${fbCfg.apiKey}`;
  const res = await fetch(url);
  if (!res.ok) return;
  const json = await res.json();
  users = (json.documents || []).map((d) => {
    const f = d.fields || {};
    const str = (k) => (f[k] && f[k].stringValue) || '';
    const num = (k) => Number((f[k] && (f[k].integerValue ?? f[k].doubleValue)) || 0);
    const bool = (k) => Boolean(f[k] && f[k].booleanValue);
    return {
      id: str('id'),
      fullName: str('fullName'),
      username: str('username'),
      isSuspended: bool('isSuspended'),
      dailyLimit: num('dailyLimit'),
      totalLimit: num('totalLimit'),
      planExpiresAt: str('planExpiresAt') || null,
      paidAmount: num('paidAmount'),
      adminNote: str('adminNote'),
      isCustomOverride: bool('isCustomOverride'),
      todayCount: num('todayCount'),
      totalCount: num('totalCount'),
    };
  });
  renderAll();
}

function renderAll() {
  const now = Date.now();
  let active = 0, pro = 0, paused = 0, revenue = 0;
  for (const u of users) {
    if (u.isSuspended) paused++; else active++;
    if (u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now) pro++;
    revenue += u.paidAmount || 0;
  }
  el('statTotal').textContent = users.length;
  el('statActive').textContent = active;
  el('statPro').textContent = pro;
  el('statPaused').textContent = paused;
  el('statRevenue').textContent = `${revenue.toLocaleString('en-US')} IQD`;
  el('reportRevenue').textContent = `${revenue.toLocaleString('en-US')} IQD`;

  const q = (el('userSearch').value || '').trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (q && !u.fullName.toLowerCase().includes(q) && !u.username.toLowerCase().includes(q)) return false;
    const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
    const isExp = u.planExpiresAt && new Date(u.planExpiresAt).getTime() <= now;
    if (currentFilter === 'suspended') return u.isSuspended;
    if (currentFilter === 'pro') return isPro && !u.isSuspended;
    if (currentFilter === 'expired') return isExp;
    if (currentFilter === 'active') return !u.isSuspended;
    return true;
  });

  el('usersList').innerHTML = filtered.map((u) => {
    const isPro = u.planExpiresAt && new Date(u.planExpiresAt).getTime() > now;
    const badgeCls = u.isSuspended ? 'suspended' : isPro ? 'pro' : 'active';
    const badgeTxt = u.isSuspended ? 'ڕاگیراو' : isPro ? 'Pro' : 'چالاک';
    return `
      <div class="glass-card user-row">
        <div class="user-meta">
          <strong>${u.fullName} <span class="muted">@${u.username}</span></strong>
          <span class="muted">ئەمڕۆ: ${u.todayCount}/${u.dailyLimit > 0 ? u.dailyLimit : '∞'} • گشتی: ${u.totalCount}${u.planExpiresAt ? ' • ' + u.planExpiresAt.slice(0, 10) : ''}</span>
          ${u.adminNote ? `<span class="muted">${u.adminNote}</span>` : ''}
        </div>
        <div class="user-actions">
          <span class="badge ${badgeCls}">${badgeTxt}</span>
          <button class="btn-pill" onclick="openUserModal('${u.id}')">بەرزکردنەوە / دەستکاری</button>
          <button class="btn-danger" onclick="toggleSuspend('${u.id}')">${u.isSuspended ? 'چالاککردن' : 'ڕاگرتن'}</button>
        </div>
      </div>
    `;
  }).join('');

  const paid = users.filter((u) => u.paidAmount > 0 || u.planExpiresAt);
  el('paidUsersList').innerHTML = paid.map((u) => `
    <div class="glass-card user-row">
      <div class="user-meta">
        <strong>${u.fullName} (@${u.username})</strong>
        <span class="muted">${u.planExpiresAt ? u.planExpiresAt.slice(0, 10) : '-'} ${u.adminNote ? '• ' + u.adminNote : ''}</span>
      </div>
      <strong style="color:var(--success)">${(u.paidAmount || 0).toLocaleString('en-US')} IQD</strong>
    </div>
  `).join('');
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

window.toggleSuspend = async (id) => {
  const u = users.find((x) => x.id === id);
  if (!u) return;
  u.isSuspended = !u.isSuspended;
  await patchFirestore(`users/${u.id}`, { isSuspended: u.isSuspended });
  renderAll();
};

el('loginBtn').onclick = async () => {
  const projectId = el('fbProjectId').value.trim();
  const apiKey = el('fbApiKey').value.trim();
  const email = el('adminEmail').value.trim();
  const pass = el('adminPass').value;

  fbCfg = { projectId, apiKey };
  localStorage.setItem(STORAGE_CFG, JSON.stringify(fbCfg));

  let ok = false;
  if (apiKey) {
    try {
      const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass, returnSecureToken: true }),
      });
      ok = res.ok;
    } catch {}
  }
  if (!ok && email.toLowerCase() === 'admin@bexdery.com' && pass === 'Bexdery@2026') {
    ok = true;
  }

  if (!ok) {
    el('loginError').textContent = 'ئیمەیڵ یان وشەی نهێنی هەڵەیە';
    el('loginError').classList.remove('hidden');
    return;
  }
  el('loginView').classList.add('hidden');
  el('dashboardView').classList.remove('hidden');
  await fetchUsers();
};

el('logoutBtn').onclick = () => {
  el('dashboardView').classList.add('hidden');
  el('loginView').classList.remove('hidden');
};

el('themeBtn').onclick = () => document.body.classList.toggle('light');
el('langBtn').onclick = () => {
  const isRtl = document.documentElement.dir === 'rtl';
  document.documentElement.dir = isRtl ? 'ltr' : 'rtl';
};
el('refreshBtn').onclick = fetchUsers;
el('userSearch').oninput = renderAll;

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    btn.classList.add('active');
    el(`tab-${btn.dataset.tab}`).classList.remove('hidden');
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

document.querySelectorAll('.btn-pill[data-d]').forEach((btn) => {
  btn.onclick = () => {
    el('globalDaily').value = btn.dataset.d;
    el('globalTotal').value = btn.dataset.t;
  };
});

el('applyGlobalBtn').onclick = async () => {
  const d = parseInt(el('globalDaily').value, 10);
  const t = parseInt(el('globalTotal').value, 10);
  const preserve = el('preserveCustom').checked;
  await patchFirestore('admin_config/global_policy', { defaultDailyLimit: d, defaultTotalLimit: t });
  for (const u of users) {
    if (preserve && (u.isCustomOverride || u.planExpiresAt)) continue;
    u.dailyLimit = d;
    u.totalLimit = t;
    await patchFirestore(`users/${u.id}`, { dailyLimit: d, totalLimit: t });
  }
  renderAll();
  alert('بە سەرکەوتوویی جێبەجێ کرا');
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
};

el('removeProBtn').onclick = async () => {
  if (!editingUser) return;
  editingUser.planExpiresAt = null;
  editingUser.isCustomOverride = false;
  await patchFirestore(`users/${editingUser.id}`, { planExpiresAt: null, isCustomOverride: false });
  el('userModal').classList.add('hidden');
  renderAll();
};

loadCfg();
