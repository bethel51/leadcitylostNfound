/* =====================================================
   LCU FindMe — Dedicated Staff Portal JS (staff.js)
   ===================================================== */

const API_URL = window.location.hostname === '127.0.0.1' ||
  window.location.hostname === 'localhost' ||
  window.location.protocol === 'file:'
  ? 'http://127.0.0.1:5000/api'
  : 'https://leadcitylostnfound.onrender.com/api';

let staffState = {
  user: null,
  items: [],
  myItems: [],
  myClaims: [],
  alerts: [],
  notifications: [],
  currentView: 'home',
  myFilter: 'all',
  reportType: 'found',
  uploadedImage: null
};

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(dateStr) {
  if (!dateStr) return 'Unknown Date';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

function timeAgo(isoStr) {
  const diff = Math.floor((Date.now() - new Date(isoStr)) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const categoryIcons = {
  electronics: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>`,
  documents: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`,
  accessories: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="18" r="4"></circle><path d="M12 18V9.24a6 6 0 1 1 8 0V18"></path><line x1="12" y1="14" x2="20" y2="14"></line></svg>`,
  books: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5v-15z"></path></svg>`,
  clothing: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20.38 3.46L16 6.14V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2.14L3.62 3.46a2 2 0 0 0-2.41.44l-1 1a2 2 0 0 0-.14 2.5L4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7l3.93-4.6a2 2 0 0 0-.14-2.5l-1-1a2 2 0 0 0-2.41-.44z"></path></svg>`,
  other: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>`
};

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast-notification');
  const msgEl = document.getElementById('toast-message');
  if (!toast || !msgEl) return;
  msgEl.textContent = message;
  toast.className = `toast toast-${type} active`;
  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => toast.classList.remove('active'), 4000);
}

function toggleModal(id, show = true) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (show) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  } else {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function checkStaffAuth() {
  const token = localStorage.getItem('lcu_findme_token');
  const saved = localStorage.getItem('lcu_findme_user');
  if (!token || !saved) {
    window.location.href = 'index.html?login=required';
    return false;
  }
  try {
    staffState.user = JSON.parse(saved);
    if (staffState.user.role === 'admin') {
      window.location.href = 'admin.html';
      return false;
    }
    if (staffState.user.role !== 'staff') {
      window.location.href = 'dashboard.html';
      return false;
    }
    return true;
  } catch {
    localStorage.removeItem('lcu_findme_token');
    localStorage.removeItem('lcu_findme_user');
    window.location.href = 'index.html?login=required';
    return false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!checkStaffAuth()) return;

  initTheme();
  populateStaffUI();
  setupTabs();
  setupReportModal();
  setupProfileEditor();
  setupSupport();
  setupNotifications();
  setupStaffChat();
  handleInitialUrlView();

  setInterval(() => {
    const gEl = document.getElementById('staff-greeting');
    if (gEl) gEl.textContent = getGreeting();
  }, 60000);

  // Instant paint via snapshot or crisp GPU shimmer skeletons, then fetch profile & live data in parallel
  if (!hydrateStaffSnapshot()) {
    showStaffSkeletons();
  }
  await Promise.all([refreshStaffProfile(), loadStaffData()]);
});

function initTheme() {
  if (localStorage.getItem('lcu_findme_theme') === 'dark') {
    document.body.classList.add('dark-theme');
  }
  const btn = document.getElementById('staff-theme-toggle');
  if (btn) {
    btn.addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark-theme');
      localStorage.setItem('lcu_findme_theme', isDark ? 'dark' : 'light');
    });
  }
}

function logoutStaff() {
  try { sessionStorage.removeItem(getStaffSnapshotKey()); } catch {}
  localStorage.removeItem('lcu_findme_token');
  localStorage.removeItem('lcu_findme_user');
  showToast('Signed out cleanly.');
  setTimeout(() => { window.location.href = 'index.html'; }, 350);
}

function populateStaffUI() {
  const u = staffState.user;
  if (!u) return;
  const name = u.name || 'LCU Staff';
  const initial = name.charAt(0).toUpperCase();

  document.getElementById('staff-topbar-avatar').textContent = initial;
  document.getElementById('staff-topbar-name').textContent = name;
  document.getElementById('staff-greeting').textContent = getGreeting();
  document.getElementById('staff-hero-name').textContent = name.split(' ')[0];
  document.getElementById('staff-hero-dept').textContent =
    `${[u.department, u.faculty].filter(v => v && v !== 'N/A' && v !== 'Staff').join(' • ') || 'Lead City University Staff'} • Direct custody & reporting workspace`;

  document.getElementById('staff-profile-avatar').textContent = initial;
  document.getElementById('staff-profile-name').textContent = name;
  document.getElementById('staff-profile-id').textContent = u.matricNumber || u.email || 'LCU-STAFF';

  document.getElementById('sp-name').textContent = name;
  document.getElementById('sp-email').textContent = u.email || '—';
  document.getElementById('sp-id').textContent = u.matricNumber || '—';
  document.getElementById('sp-phone').textContent = u.phoneNumber || '—';
  document.getElementById('sp-faculty').textContent = u.faculty || 'Staff';
  document.getElementById('sp-dept').textContent = u.department || 'Staff';

  const supName = document.getElementById('staff-sup-name');
  const supEmail = document.getElementById('staff-sup-email');
  if (supName && !supName.value) supName.value = name;
  if (supEmail && !supEmail.value) supEmail.value = u.email || '';
}

async function refreshStaffProfile() {
  const token = localStorage.getItem('lcu_findme_token');
  if (!token) return;
  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      staffState.user = await res.json();
      localStorage.setItem('lcu_findme_user', JSON.stringify(staffState.user));
      populateStaffUI();
    } else if (res.status === 401 || res.status === 403) {
      logoutStaff();
    }
  } catch {}
}

function setupTabs() {
  document.querySelectorAll('.staff-tab-btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.getElementById('btn-staff-logout')?.addEventListener('click', logoutStaff);
  document.getElementById('btn-staff-profile-logout')?.addEventListener('click', logoutStaff);
  document.getElementById('staff-header-chat-btn')?.addEventListener('click', () => switchView('chat'));
  document.getElementById('btn-open-activated-students')?.addEventListener('click', () => {
    window.staffChatController?.openDirectoryTab();
  });
  document.getElementById('staff-topbar-avatar')?.addEventListener('click', () => switchView('profile'));
  document.getElementById('btn-goto-my-reports')?.addEventListener('click', () => switchView('my-reports'));

  document.getElementById('kpi-my-reports')?.addEventListener('click', () => switchView('my-reports'));
  document.getElementById('kpi-campus-active')?.addEventListener('click', () => switchView('browse'));
  document.getElementById('kpi-my-claims')?.addEventListener('click', () => {
    document.getElementById('staff-my-claims-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  document.getElementById('kpi-returned')?.addEventListener('click', () => switchView('browse'));

  ['staff-search-input', 'staff-filter-type', 'staff-filter-category'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', renderBrowseGrid);
      el.addEventListener('change', renderBrowseGrid);
    }
  });

  document.querySelectorAll('[data-staff-my]').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('[data-staff-my]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      staffState.myFilter = chip.dataset.staffMy;
      renderMyReportsGrid();
    });
  });

  document.getElementById('btn-staff-export-csv')?.addEventListener('click', exportStaffCSV);
}

function switchView(viewName) {
  staffState.currentView = viewName;
  document.querySelectorAll('.staff-view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.staff-tab-btn[data-view]').forEach(b => {
    b.classList.toggle('active', b.dataset.view === viewName);
  });
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');
  if (viewName === 'support') loadStaffInquiries();
  if (viewName === 'chat') window.staffChatController?.refresh(true);
}

function setupStaffChat() {
  if (!window.LCUChat) return;
  window.staffChatController = window.LCUChat.init({
    rootId: 'staff-chat-shell',
    mode: 'staff',
    apiUrl: API_URL,
    getUser: () => staffState.user,
    getToken: () => localStorage.getItem('lcu_findme_token'),
    badgeSelectors: ['#staff-chat-badge', '#staff-header-chat-dot'],
    onToast: showToast,
    onOpenView: () => switchView('chat')
  });
}

async function handleInitialUrlView() {
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view');
  if (v && ['home', 'browse', 'my-reports', 'chat', 'profile', 'support'].includes(v)) {
    switchView(v);
  }
  const chatItem = params.get('chatItem');
  if (chatItem && window.staffChatController) {
    await window.staffChatController.openChatForItem(chatItem);
  }
}

function setStaffTopLoader(percent) {
  const loader = document.getElementById('staff-top-loader');
  if (!loader) return;
  loader.classList.add('active');
  loader.style.width = `${percent}%`;
  if (percent >= 100) {
    setTimeout(() => {
      loader.classList.remove('active');
      setTimeout(() => { loader.style.width = '0%'; }, 260);
    }, 200);
  }
}

function getStaffSnapshotKey() {
  const u = staffState.user;
  const uid = u ? (u.id || u._id || 'anon') : 'anon';
  return `lcu_findme_staff_snap_v1_${uid}`;
}

function hydrateStaffSnapshot() {
  try {
    const raw = sessionStorage.getItem(getStaffSnapshotKey());
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || !Array.isArray(snap.items)) return false;
    staffState.items = snap.items || [];
    staffState.myItems = snap.myItems || [];
    staffState.myClaims = snap.myClaims || [];
    staffState.alerts = snap.alerts || [];
    renderWorkspace();
    renderBrowseGrid();
    renderMyReportsGrid();
    return true;
  } catch {
    return false;
  }
}

function saveStaffSnapshot() {
  try {
    const slim = (arr) => (arr || []).slice(0, 40).map(it => ({
      ...it,
      image: it.image && it.image.length < 40000 ? it.image : null
    }));
    sessionStorage.setItem(getStaffSnapshotKey(), JSON.stringify({
      items: slim(staffState.items),
      myItems: slim(staffState.myItems),
      myClaims: staffState.myClaims.slice(0, 20),
      alerts: staffState.alerts.slice(0, 10)
    }));
  } catch {}
}

function showStaffSkeletons() {
  const rowSkel = `
    <div class="db-report-row" style="pointer-events:none;display:flex;align-items:center;gap:0.85rem;padding:0.75rem;">
      <div class="skeleton" style="width:36px;height:36px;border-radius:10px;flex-shrink:0;"></div>
      <div style="flex:1;min-width:0;">
        <div class="skeleton" style="height:14px;width:62%;margin-bottom:0.4rem;"></div>
        <div class="skeleton" style="height:11px;width:40%;"></div>
      </div>
      <div class="skeleton" style="height:20px;width:54px;border-radius:999px;"></div>
    </div>`;
  const cardSkel = `
    <div class="item-card" style="pointer-events:none;">
      <div class="card-image-area skeleton" style="height:155px;border-radius:var(--radius-lg) var(--radius-lg) 0 0;"></div>
      <div class="card-content">
        <div class="skeleton" style="height:12px;width:48%;margin-bottom:0.65rem;"></div>
        <div class="skeleton" style="height:18px;width:78%;margin-bottom:0.6rem;"></div>
        <div class="skeleton" style="height:13px;width:92%;margin-bottom:0.45rem;"></div>
        <div class="skeleton" style="height:13px;width:58%;margin-bottom:1rem;"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div class="skeleton" style="height:14px;width:42%;"></div>
          <div class="skeleton" style="height:28px;width:82px;border-radius:10px;"></div>
        </div>
      </div>
    </div>`;

  const recentEl = document.getElementById('staff-recent-list');
  const alertsEl = document.getElementById('staff-alerts-feed');
  const claimsEl = document.getElementById('staff-my-claims-list');
  const browseGrid = document.getElementById('staff-browse-grid');
  const myGrid = document.getElementById('staff-my-grid');

  if (recentEl) recentEl.innerHTML = rowSkel.repeat(3);
  if (alertsEl) alertsEl.innerHTML = rowSkel.repeat(2);
  if (claimsEl) claimsEl.innerHTML = rowSkel.repeat(2);
  if (browseGrid) browseGrid.innerHTML = cardSkel.repeat(3);
  if (myGrid) myGrid.innerHTML = cardSkel.repeat(2);
}

async function loadStaffData() {
  const token = localStorage.getItem('lcu_findme_token');
  setStaffTopLoader(35);
  try {
    const [itemsRes, myRes, claimsRes, alertsRes] = await Promise.all([
      fetch(`${API_URL}/items`),
      fetch(`${API_URL}/items/my`, { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch(`${API_URL}/items/my-claims`, { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch(`${API_URL}/admin/alerts`)
    ]);
    setStaffTopLoader(80);

    if (itemsRes.ok) staffState.items = await itemsRes.json();
    if (myRes.ok) staffState.myItems = await myRes.json();
    if (claimsRes.ok) {
      const cd = await claimsRes.json();
      staffState.myClaims = cd.claims || [];
    }
    if (alertsRes.ok) {
      const ad = await alertsRes.json();
      staffState.alerts = ad.alerts || [];
    }

    renderWorkspace();
    renderBrowseGrid();
    renderMyReportsGrid();
    saveStaffSnapshot();
    setStaffTopLoader(100);
  } catch (err) {
    console.error('Staff data load error:', err);
    setStaffTopLoader(100);
  }
}

function renderWorkspace() {
  document.getElementById('stat-staff-total').textContent = staffState.myItems.length;
  document.getElementById('stat-staff-campus').textContent = staffState.items.filter(i => i.status !== 'returned').length;
  document.getElementById('stat-staff-claims').textContent = staffState.myClaims.length;
  document.getElementById('stat-staff-returned').textContent = staffState.items.filter(i => i.status === 'returned').length;

  const badge = document.getElementById('staff-reports-count');
  if (badge) {
    const active = staffState.myItems.filter(i => i.status !== 'returned').length;
    badge.textContent = active;
    badge.style.display = active > 0 ? 'inline-block' : 'none';
  }

  // Recent reports
  const recentEl = document.getElementById('staff-recent-list');
  const recent = [...staffState.myItems].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  if (!recent.length) {
    recentEl.innerHTML = `<div class="db-empty-mini"><span>📋</span><p>You have not logged any reports yet.</p></div>`;
  } else {
    recentEl.innerHTML = recent.map(item => `
      <div class="db-report-row" data-id="${escapeHtml(item._id)}" style="cursor:pointer;">
        <div class="db-report-icon ${item.type === 'found' ? 'type-found' : 'type-lost'}">${item.type === 'found' ? '📦' : '🔍'}</div>
        <div class="db-report-info">
          <div class="db-report-name">${escapeHtml(item.title)}</div>
          <div class="db-report-meta">${formatDate(item.date)} · ${escapeHtml(item.location)}</div>
        </div>
        <span class="db-report-status ${item.status === 'returned' ? 'db-status-returned' : (item.type === 'found' ? 'db-status-active' : 'db-status-lost')}">${item.status === 'returned' ? 'Returned' : escapeHtml(item.type)}</span>
      </div>
    `).join('');
    recentEl.querySelectorAll('.db-report-row').forEach(row => {
      row.addEventListener('click', () => openItemPage(row.dataset.id));
    });
  }

  // My verification claims
  const claimsEl = document.getElementById('staff-my-claims-list');
  if (!staffState.myClaims.length) {
    claimsEl.innerHTML = `<div style="font-size:0.86rem;color:var(--text-muted);text-align:center;padding:1rem;">No claim verification requests submitted yet.</div>`;
  } else {
    claimsEl.innerHTML = staffState.myClaims.slice(0, 5).map(c => {
      const badgeColor = c.status === 'accepted' ? '#059669' : c.status === 'declined' ? '#dc2626' : '#d97706';
      const label = c.status === 'accepted' ? '✅ Verified' : c.status === 'declined' ? '❌ Declined' : '⏳ Pending';
      return `
        <div class="staff-claim-row" data-item-id="${escapeHtml(c.itemId)}">
          <div style="min-width:0;">
            <strong style="display:block;font-size:0.9rem;color:var(--secondary);">${escapeHtml(c.itemTitle)}</strong>
            <span style="font-size:0.76rem;color:var(--text-muted);">${formatDate(c.claimDate)} &bull; ${escapeHtml(c.itemLocation)}</span>
          </div>
          <span style="font-size:0.75rem;font-weight:800;color:${badgeColor};white-space:nowrap;">${label}</span>
        </div>`;
    }).join('');
    claimsEl.querySelectorAll('.staff-claim-row').forEach(r => {
      r.addEventListener('click', () => openItemPage(r.dataset.itemId));
    });
  }

  // SAT Alerts feed
  const alertsEl = document.getElementById('staff-alerts-feed');
  if (!staffState.alerts.length) {
    alertsEl.innerHTML = `<div style="font-size:0.86rem;color:var(--text-muted);text-align:center;padding:1rem;">No active campus notices from SAT Leadership.</div>`;
  } else {
    alertsEl.innerHTML = staffState.alerts.slice(0, 4).map(a => `
      <div class="staff-alert-item ${escapeHtml(a.priority || 'info')}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25rem;">
          <strong style="font-size:0.88rem;color:var(--secondary);">${escapeHtml(a.title)}</strong>
          <span style="font-size:0.72rem;color:var(--text-muted);">${formatDate(a.createdAt)}</span>
        </div>
        <p style="margin:0;font-size:0.82rem;color:var(--text-dark);line-height:1.45;">${escapeHtml(a.message)}</p>
      </div>
    `).join('');
  }

  // Activity bars
  const found = staffState.items.filter(i => i.type === 'found').length;
  const lost = staffState.items.filter(i => i.type === 'lost').length;
  const returned = staffState.items.filter(i => i.status === 'returned').length;
  const max = Math.max(found, lost, returned, 1);
  document.getElementById('staff-bar-found').style.width = `${Math.round((found / max) * 100)}%`;
  document.getElementById('staff-count-found').textContent = found;
  document.getElementById('staff-bar-lost').style.width = `${Math.round((lost / max) * 100)}%`;
  document.getElementById('staff-count-lost').textContent = lost;
  document.getElementById('staff-bar-returned').style.width = `${Math.round((returned / max) * 100)}%`;
  document.getElementById('staff-count-returned').textContent = returned;
}

function openItemPage(itemId) {
  if (!itemId) return;
  window.location.href = `item.html?id=${encodeURIComponent(itemId)}&from=${encodeURIComponent(staffState.currentView || 'home')}`;
}

function buildStaffItemCard(item) {
  const card = document.createElement('div');
  const itemId = item._id || item.id;
  card.className = `item-card ${item.status === 'returned' ? 'item-returned' : ''}`;
  card.style.cursor = 'pointer';

  let imageHTML = '';
  if (item.image && item.image.startsWith('data:image')) {
    imageHTML = `<img src="${item.image}" alt="${escapeHtml(item.title)}">`;
  } else {
    imageHTML = `<div class="placeholder-illustration">${categoryIcons[item.category] || categoryIcons.other}<div class="placeholder-text">${escapeHtml(item.category)}</div></div>`;
  }

  const badgeText = item.status === 'returned' ? 'Returned' : (item.type === 'found' ? 'Found' : 'Lost');
  const badgeClass = item.status === 'returned' ? 'badge-returned' : (item.type === 'found' ? 'badge-found' : 'badge-lost');

  const su = staffState.user;
  const isMyPost = (() => {
    if (!su) return false;
    const uId = String(su.id || su._id || '').trim();
    const rId = String(item.reporterUserId || '').trim();
    if (uId && rId && uId === rId) return true;
    const uEm = (su.email || '').trim().toLowerCase();
    const rEm = (item.reporterEmail || '').trim().toLowerCase();
    if (uEm && rEm && uEm === rEm) return true;
    const uMat = (su.matricNumber || '').trim().toLowerCase();
    const rMat = (item.reporterMatric || '').trim().toLowerCase();
    if (uMat && rMat && rMat !== 'n/a' && uMat === rMat) return true;
    return false;
  })();

  card.innerHTML = `
    <div class="card-image-area" style="${item.status === 'returned' ? 'opacity:0.65' : ''}">
      <span class="card-badge ${badgeClass}">${badgeText}</span>
      ${imageHTML}
    </div>
    <div class="card-content">
      <div class="card-meta">
        <span>${formatDate(item.date)}</span>
        <span class="meta-dot"></span>
        <span style="text-transform:capitalize">${escapeHtml(item.category)}</span>
      </div>
      <h3 class="card-title">${escapeHtml(item.title)}</h3>
      <p class="card-description">${escapeHtml(item.description)}</p>
      <div class="card-footer" style="flex-wrap:wrap;gap:0.45rem;">
        <div class="card-location">
          <span class="card-location-icon">📍</span>
          <span>${escapeHtml(item.location)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:0.4rem;flex-shrink:0;">
          ${!isMyPost ? `<button type="button" class="card-chat-btn" data-chat-item="${escapeHtml(itemId)}" title="Chat with poster">💬 Chat</button>` : ''}
          <button class="btn btn-secondary btn-detail-trigger" style="padding:0.4rem 0.9rem;font-size:0.8rem;">
            ${item.type === 'found' && item.status !== 'returned' ? 'Verify & Claim' : 'View Details'}
          </button>
        </div>
      </div>
    </div>`;

  const chatBtn = card.querySelector('.card-chat-btn');
  if (chatBtn) {
    chatBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.staffChatController?.openChatForItem(itemId);
    });
  }
  card.addEventListener('click', () => openItemPage(itemId));
  return card;
}

function renderBrowseGrid() {
  const grid = document.getElementById('staff-browse-grid');
  if (!grid) return;
  const q = (document.getElementById('staff-search-input')?.value || '').trim().toLowerCase();
  const typeVal = document.getElementById('staff-filter-type')?.value || 'all';
  const catVal = document.getElementById('staff-filter-category')?.value || 'all';

  let filtered = staffState.items.filter(i => {
    if (typeVal !== 'all' && i.type !== typeVal) return false;
    if (catVal !== 'all' && i.category !== catVal) return false;
    if (q) {
      const hay = `${i.title} ${i.description} ${i.location} ${i.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  grid.innerHTML = '';
  if (!filtered.length) {
    grid.innerHTML = `<div class="db-full-empty"><div class="db-full-empty-icon">🔍</div><h3>No Matching Items</h3><p>Try clearing your search or category filters.</p></div>`;
    return;
  }
  filtered.forEach(item => grid.appendChild(buildStaffItemCard(item)));
}

function renderMyReportsGrid() {
  const grid = document.getElementById('staff-my-grid');
  if (!grid) return;
  let filtered = [...staffState.myItems];
  if (staffState.myFilter === 'returned') {
    filtered = filtered.filter(i => i.status === 'returned');
  } else if (staffState.myFilter !== 'all') {
    filtered = filtered.filter(i => i.type === staffState.myFilter && i.status !== 'returned');
  }

  grid.innerHTML = '';
  if (!filtered.length) {
    grid.innerHTML = `<div class="db-full-empty"><div class="db-full-empty-icon">📋</div><h3>No Reports Here</h3><p>Log a found or misplaced item using the Report button above.</p></div>`;
    return;
  }
  filtered.forEach(item => grid.appendChild(buildStaffItemCard(item)));
}

function setupReportModal() {
  const typeFound = document.getElementById('staff-type-found');
  const typeLost = document.getElementById('staff-type-lost');

  function setType(t) {
    staffState.reportType = t;
    typeFound.classList.toggle('active', t === 'found');
    typeLost.classList.toggle('active', t === 'lost');
    document.getElementById('staff-report-modal-title').textContent = t === 'found' ? 'Log Found Item (Staff)' : 'Report Lost Item (Staff)';
  }

  typeFound?.addEventListener('click', () => setType('found'));
  typeLost?.addEventListener('click', () => setType('lost'));

  function openModal(type) {
    document.getElementById('form-staff-report').reset();
    staffState.uploadedImage = null;
    setType(type);
    document.getElementById('sr-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('sr-contact').value = staffState.user?.phoneNumber || staffState.user?.email || '';
    toggleModal('modal-staff-report', true);
  }

  document.getElementById('btn-staff-report-found')?.addEventListener('click', () => openModal('found'));
  document.getElementById('btn-staff-report-lost')?.addEventListener('click', () => openModal('lost'));
  document.getElementById('btn-staff-new-report')?.addEventListener('click', () => openModal('found'));
  document.getElementById('btn-close-staff-report')?.addEventListener('click', () => toggleModal('modal-staff-report', false));

  const modalBackdrop = document.getElementById('modal-staff-report');
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) toggleModal('modal-staff-report', false);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggleModal('modal-staff-report', false);
  });

  document.getElementById('sr-file-input')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_W = 480;
        const scale = Math.min(1, MAX_W / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        staffState.uploadedImage = canvas.toDataURL('image/jpeg', 0.75);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('form-staff-report')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-submit-staff-report');
    btn.disabled = true;
    btn.textContent = 'Submitting...';

    const payload = {
      title: document.getElementById('sr-title').value.trim(),
      category: document.getElementById('sr-category').value,
      location: document.getElementById('sr-location').value.trim(),
      date: document.getElementById('sr-date').value,
      reporterName: staffState.user?.name || 'LCU Staff',
      reporterContact: document.getElementById('sr-contact').value.trim(),
      description: document.getElementById('sr-description').value.trim(),
      type: staffState.reportType,
      image: staffState.uploadedImage,
      reporterEmail: staffState.user?.email || '',
      reporterMatric: staffState.user?.matricNumber || ''
    };

    try {
      const token = localStorage.getItem('lcu_findme_token');
      const res = await fetch(`${API_URL}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        toggleModal('modal-staff-report', false);
        showToast('Staff report logged successfully!');
        await loadStaffData();
        switchView('my-reports');
      } else {
        showToast(data.message || 'Failed to log report.', 'error');
      }
    } catch {
      showToast('Network error submitting report.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Staff Report';
    }
  });
}

function setupProfileEditor() {
  const displayEl = document.getElementById('staff-profile-display');
  const editEl = document.getElementById('staff-profile-edit');

  function toggleEdit(show) {
    if (show && staffState.user) {
      document.getElementById('se-name').value = staffState.user.name || '';
      document.getElementById('se-email').value = staffState.user.email || '';
      document.getElementById('se-phone').value = staffState.user.phoneNumber || '';
      document.getElementById('se-id').value = staffState.user.matricNumber || '';
      document.getElementById('se-faculty').value = staffState.user.faculty || '';
      document.getElementById('se-dept').value = staffState.user.department || '';
    }
    displayEl.style.display = show ? 'none' : 'block';
    editEl.style.display = show ? 'block' : 'none';
  }

  document.getElementById('btn-staff-edit-profile')?.addEventListener('click', () => {
    const isHidden = editEl.style.display === 'none';
    toggleEdit(isHidden);
  });
  document.getElementById('btn-staff-cancel-edit')?.addEventListener('click', () => toggleEdit(false));

  document.getElementById('form-staff-profile-edit')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-staff-save-profile');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    const token = localStorage.getItem('lcu_findme_token');
    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: document.getElementById('se-name').value.trim(),
          email: document.getElementById('se-email').value.trim(),
          phoneNumber: document.getElementById('se-phone').value.trim(),
          matricNumber: document.getElementById('se-id').value.trim(),
          faculty: document.getElementById('se-faculty').value.trim(),
          department: document.getElementById('se-dept').value.trim()
        })
      });
      const data = await res.json();
      if (res.ok) {
        staffState.user = { ...staffState.user, ...data };
        localStorage.setItem('lcu_findme_user', JSON.stringify(staffState.user));
        populateStaffUI();
        toggleEdit(false);
        showToast('Staff profile updated!');
      } else {
        showToast(data.message || 'Failed to update profile.', 'error');
      }
    } catch {
      showToast('Network error updating profile.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  });
}

function setupSupport() {
  document.getElementById('btn-staff-refresh-inq')?.addEventListener('click', loadStaffInquiries);
  document.getElementById('staff-support-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-staff-sup-submit');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    const token = localStorage.getItem('lcu_findme_token');
    try {
      const res = await fetch(`${API_URL}/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: document.getElementById('staff-sup-name').value.trim(),
          email: document.getElementById('staff-sup-email').value.trim(),
          category: document.getElementById('staff-sup-category').value,
          message: document.getElementById('staff-sup-message').value.trim(),
          matricNumber: staffState.user?.matricNumber || ''
        })
      });
      const data = await res.json();
      if (res.ok) {
        document.getElementById('staff-sup-message').value = '';
        showToast('Message dispatched to President Uthman (SAT) Desk!');
        await loadStaffInquiries();
      } else {
        showToast(data.message || 'Failed to send inquiry.', 'error');
      }
    } catch {
      showToast('Network error sending message.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send Message to SAT Desk';
    }
  });
}

async function loadStaffInquiries() {
  const listEl = document.getElementById('staff-inquiries-list');
  if (!listEl) return;
  try {
    const token = localStorage.getItem('lcu_findme_token');
    const res = await fetch(`${API_URL}/support/my`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    const inqs = data.data || [];
    if (!inqs.length) {
      listEl.innerHTML = `<div style="font-size:0.86rem;color:var(--text-muted);text-align:center;padding:1rem;">No support messages sent yet.</div>`;
      return;
    }
    listEl.innerHTML = inqs.map(inq => `
      <div style="background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:10px;padding:0.9rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
          <span style="font-size:0.75rem;font-weight:700;color:var(--primary);text-transform:uppercase;">${escapeHtml(inq.category)}</span>
          <span style="font-size:0.72rem;font-weight:700;color:${inq.status === 'pending' ? '#d97706' : '#059669'};">${inq.status === 'pending' ? '⏳ Pending' : '✅ Replied'}</span>
        </div>
        <p style="margin:0;font-size:0.86rem;color:var(--text-dark);line-height:1.45;">${escapeHtml(inq.message)}</p>
        ${inq.adminReply ? `
          <div style="margin-top:0.6rem;padding:0.65rem;background:rgba(16,185,129,0.08);border-left:3px solid #10b981;border-radius:6px;font-size:0.83rem;">
            <strong style="color:#065f46;display:block;margin-bottom:2px;">🛡️ ${escapeHtml(inq.repliedBy || 'President Uthman (SAT)')}:</strong>
            <span style="color:#064e3b;">${escapeHtml(inq.adminReply)}</span>
          </div>` : ''}
      </div>
    `).join('');
  } catch {}
}

function setupNotifications() {
  const btn = document.getElementById('staff-notif-btn');
  const panel = document.getElementById('staff-notif-panel');
  const backdrop = document.getElementById('staff-notif-backdrop');
  const closeBtn = document.getElementById('staff-close-notif');
  const clearBtn = document.getElementById('staff-clear-notifs');

  const close = () => { panel?.classList.remove('open'); backdrop?.classList.remove('open'); };
  btn?.addEventListener('click', () => {
    panel?.classList.add('open');
    backdrop?.classList.add('open');
    staffState.notifications.forEach(n => n.read = true);
    renderStaffNotifications();
  });
  closeBtn?.addEventListener('click', close);
  backdrop?.addEventListener('click', close);
  clearBtn?.addEventListener('click', () => { staffState.notifications = []; renderStaffNotifications(); close(); });

  fetchStaffNotifications();
  setInterval(fetchStaffNotifications, 20000);
}

async function fetchStaffNotifications() {
  try {
    const token = localStorage.getItem('lcu_findme_token');
    const res = await fetch(`${API_URL}/items/notifications`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) return;
    const dbNotifs = await res.json();
    dbNotifs.forEach(n => {
      if (!staffState.notifications.some(e => (n.id && e.id === n.id) || e.message === n.message)) {
        staffState.notifications.unshift({ ...n, read: false });
      }
    });
    renderStaffNotifications();
  } catch {}
}

function renderStaffNotifications() {
  const list = document.getElementById('staff-notif-list');
  const dot = document.getElementById('staff-notif-dot');
  if (!list) return;
  const unread = staffState.notifications.filter(n => !n.read).length;
  if (dot) dot.style.display = unread > 0 ? 'block' : 'none';
  if (!staffState.notifications.length) {
    list.innerHTML = '<div class="db-notif-empty">No notifications yet.</div>';
    return;
  }
  list.innerHTML = staffState.notifications.map(n => `
    <div style="padding:0.75rem 1rem;border-bottom:1px solid var(--border-color);font-size:0.82rem;">
      <div style="font-weight:${n.read ? '400' : '600'};color:var(--text-dark);">${escapeHtml(n.message)}</div>
      <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">${timeAgo(n.time)}</div>
    </div>
  `).join('');
}

function exportStaffCSV() {
  if (!staffState.myItems.length) {
    showToast('No staff reports to export yet.', 'warning');
    return;
  }
  const headers = ['#', 'ID', 'Title', 'Type', 'Category', 'Location', 'Date', 'Status'];
  const rows = staffState.myItems.map((i, idx) => [
    idx + 1, i._id, i.title, i.type, i.category, i.location, formatDate(i.date), i.status
  ].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(','));
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `LCU_Staff_Reports_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Staff reports CSV downloaded!');
}
