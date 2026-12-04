/* =====================================================
   LCU FindMe — Dashboard JavaScript (Unique Layout)
   Sidebar-based personalized user portal.
   ===================================================== */

const API_URL = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost' || window.location.protocol === 'file:'
  ? 'http://127.0.0.1:5000/api'
  : 'https://leadcitylostnfound.onrender.com/api';

// ---- Escape HTML ----
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---- State ----
let state = {
  items: [],
  myItems: [],
  myClaims: [],
  filters: {
    type: 'all',
    category: 'all',
    search: ''
  },
  myFilter: 'all',       // for My Reports tab
  currentView: 'home',   // 'home', 'my-reports', 'browse', 'profile'
  currentUser: null,
  tempUploadedImage: null,
  pendingMatchItem: null,
  pendingVerifEmail: null
};

// SVG Fallback Icons for categories
const categoryIcons = {
  electronics: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>`,
  documents: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`,
  accessories: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="18" r="4"></circle><path d="M12 18V9.24a6 6 0 1 1 8 0V18"></path><line x1="12" y1="14" x2="20" y2="14"></line></svg>`,
  books: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5v-15z"></path></svg>`,
  clothing: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20.38 3.46L16 6.14V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2.14L3.62 3.46a2 2 0 0 0-2.41.44l-1 1a2 2 0 0 0-.14 2.5L4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7l3.93-4.6a2 2 0 0 0-.14-2.5l-1-1a2 2 0 0 0-2.41-.44z"></path></svg>`,
  other: `<svg class="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>`
};

// =====================================================
// AUTH CHECK
// =====================================================
function checkAuth() {
  const token = localStorage.getItem('lcu_findme_token');
  const savedUser = localStorage.getItem('lcu_findme_user');
  if (!token || !savedUser) {
    window.location.href = 'index.html?login=required';
    return false;
  }
  try {
    state.currentUser = JSON.parse(savedUser);
    // Role protection: route admin & staff accounts to their dedicated portals
    if (state.currentUser.role === 'admin') {
      window.location.href = 'admin.html';
      return false;
    }
    if (state.currentUser.role === 'staff') {
      window.location.href = 'staff.html';
      return false;
    }
  } catch (e) {
    localStorage.removeItem('lcu_findme_token');
    localStorage.removeItem('lcu_findme_user');
    window.location.href = 'index.html?login=required';
    return false;
  }
  return true;
}

// =====================================================
// INIT
// =====================================================
document.addEventListener('DOMContentLoaded', async () => {
  if (!checkAuth()) return;

  initTheme();
  populateUserUI();
  setupNavigation();
  setupSidebar();
  setupMobileBottomNav();
  setupPWAInstallBanner();
  setupReportModal();
  setupDetailModal();
  setupEditProfile();
  setupNotifications();
  setupOtpModal();
  setupActivationPaymentModal();
  setupActivationOtpCard();
  setupActivationWelcomeModal();
  setupInfoAndHelpModals();
  setupStudentChat();

  // Launch profile verification & campus dataset in parallel (no sequential waterfall)
  await Promise.all([refreshUserProfile(), loadData()]);
  checkUrlParams();
});

function setupStudentChat() {
  if (!window.LCUChat) return;
  window.studentChatController = window.LCUChat.init({
    rootId: 'student-chat-shell',
    mode: 'student',
    apiUrl: API_URL,
    getUser: () => state.currentUser,
    getToken: () => localStorage.getItem('lcu_findme_token'),
    badgeSelectors: ['#chat-nav-badge', '#db-header-chat-dot'],
    onToast: showToast,
    onOpenView: () => switchView('chat')
  });

  document.getElementById('db-header-chat-btn')?.addEventListener('click', () => {
    switchView('chat');
  });
  document.getElementById('btn-open-staff-directory')?.addEventListener('click', () => {
    window.studentChatController?.openDirectoryTab();
  });
  document.getElementById('btn-card-chat-staff')?.addEventListener('click', () => {
    window.studentChatController?.openDirectoryTab();
  });
}

// =====================================================
// THEME
// =====================================================
function initTheme() {
  const savedTheme = localStorage.getItem('lcu_findme_theme') || 'light';
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-theme');
    updateThemeLabel(true);
  }

  const themeBtn = document.getElementById('db-theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark-theme');
      localStorage.setItem('lcu_findme_theme', isDark ? 'dark' : 'light');
      updateThemeLabel(isDark);
    });
  }
}

function updateThemeLabel(isDark) {
  const label = document.getElementById('db-theme-label');
  if (label) label.textContent = isDark ? 'Light Mode' : 'Dark Mode';
}

// =====================================================
// POPULATE USER INFO IN UI
// =====================================================
function populateUserUI() {
  if (!state.currentUser) return;
  const u = state.currentUser;
  const name = u.name || 'Student';
  const initial = name.charAt(0).toUpperCase();
  const role = u.role ? (u.role.charAt(0).toUpperCase() + u.role.slice(1)) : 'Student';

  // Sidebar
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const sidebarUsername = document.getElementById('sidebar-username');
  const sidebarRole = document.getElementById('sidebar-role');
  if (sidebarAvatar) sidebarAvatar.textContent = initial;
  if (sidebarUsername) sidebarUsername.textContent = name;
  if (sidebarRole) sidebarRole.textContent = role;

  // Dropdown / Topbar
  const dropdownAvatar = document.getElementById('dropdown-avatar');
  const dropdownUsername = document.getElementById('dropdown-username');
  const dropdownRole = document.getElementById('dropdown-role');
  if (dropdownAvatar) dropdownAvatar.textContent = initial;
  if (dropdownUsername) dropdownUsername.textContent = name;
  if (dropdownRole) dropdownRole.textContent = role;

  // Topbar Avatar
  const topbarAvatar = document.getElementById('topbar-avatar');
  if (topbarAvatar) topbarAvatar.textContent = initial;

  // Welcome section
  const greetingEl = document.getElementById('welcome-greeting');
  const nameEl = document.getElementById('welcome-name');
  if (greetingEl) greetingEl.textContent = getGreeting() + ',';
  if (nameEl) nameEl.textContent = name.split(' ')[0];

  // Checkout modal student details
  const matricVal = u.matricNumber || u.matric || '—';
  const checkoutName = document.getElementById('checkout-student-name');
  const checkoutMatric = document.getElementById('checkout-student-matric');
  const checkoutEmail = document.getElementById('checkout-student-email');
  const actOtpEmail = document.getElementById('act-otp-email-display');
  if (checkoutName) checkoutName.textContent = name;
  if (checkoutMatric) checkoutMatric.textContent = matricVal;
  if (checkoutEmail) checkoutEmail.textContent = u.email || u.contact || '—';
  if (actOtpEmail) actOtpEmail.textContent = u.email || u.contact || '—';

  // Profile view
  populateProfileView();

  // Activation Status UI
  updateActivationUI();
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

// Keep dashboard time greeting synced across the 24hr cycle
setInterval(() => {
  const greetingEl = document.getElementById('welcome-greeting');
  if (greetingEl) greetingEl.textContent = getGreeting() + ',';
}, 60000);

function populateProfileView() {
  if (!state.currentUser) return;
  const u = state.currentUser;
  const name = u.name || 'Student';
  const initial = name.charAt(0).toUpperCase();
  const role = u.role ? (u.role.charAt(0).toUpperCase() + u.role.slice(1)) : 'Student';
  const matric = u.matricNumber || u.matric || '—';

  // Profile card
  const bigAvatar = document.getElementById('profile-big-avatar');
  const nameBig = document.getElementById('profile-name-big');
  const roleBadge = document.getElementById('profile-role-badge');
  const matricDisplay = document.getElementById('profile-matric-display');
  if (bigAvatar) bigAvatar.textContent = initial;
  if (nameBig) nameBig.textContent = name;
  if (roleBadge) roleBadge.textContent = role;
  if (matricDisplay) matricDisplay.textContent = matric;

  // Profile info grid
  const fields = {
    'pinfo-name': name,
    'pinfo-email': u.email || u.contact || '—',
    'pinfo-matric': matric,
    'pinfo-phone': u.phoneNumber || u.phone || '—',
    'pinfo-faculty': u.faculty || '—',
    'pinfo-dept': u.department || u.dept || '—',
    'pinfo-level': u.level ? `${u.level} Level` : '—',
    'pinfo-role': role
  };
  for (const [id, val] of Object.entries(fields)) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }
}

// =====================================================
// FAST SMOOTH LOADING & ANIMATION HELPERS
// =====================================================
function setTopLoader(percent) {
  let loader = document.getElementById('db-top-loader');
  if (!loader) {
    loader = document.createElement('div');
    loader.id = 'db-top-loader';
    loader.className = 'db-top-loader';
    document.body.appendChild(loader);
  }
  loader.classList.add('active');
  loader.style.width = `${percent}%`;
  if (percent >= 100) {
    setTimeout(() => {
      loader.classList.remove('active');
      setTimeout(() => { loader.style.width = '0%'; }, 300);
    }, 250);
  }
}

let counterTimers = {};
function animateCounter(id, targetValue) {
  const el = document.getElementById(id);
  if (!el) return;

  if (counterTimers[id]) {
    clearInterval(counterTimers[id]);
  }

  const target = parseInt(targetValue, 10) || 0;
  let current = parseInt(el.textContent, 10);
  if (isNaN(current)) current = 0;

  if (current === target) {
    el.textContent = target;
    return;
  }

  const diff = target - current;
  const step = diff > 0 ? 1 : -1;
  const duration = 400; // ms
  const intervalTime = Math.max(16, Math.abs(Math.floor(duration / Math.abs(diff))));

  counterTimers[id] = setInterval(() => {
    current += step;
    el.textContent = current;
    if (current === target) {
      clearInterval(counterTimers[id]);
      delete counterTimers[id];
    }
  }, intervalTime);
}

// =====================================================
// LOAD DATA
// =====================================================
function showSkeletons() {
  const browseGrid = document.getElementById('db-browse-grid');
  const myReportsGrid = document.getElementById('db-my-reports-grid');
  const recentList = document.getElementById('db-recent-reports-list');

  // Stat skeleton cards
  ['my-stat-total', 'my-stat-lost', 'my-stat-returned', 'my-stat-campus'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.dataset.loaded) {
      el.innerHTML = '<span class="db-skeleton-pill"></span>';
    }
  });

  // Activity counts
  ['count-found', 'count-lost', 'count-returned'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.dataset.loaded) {
      el.innerHTML = '<span class="db-skeleton-pill mini"></span>';
    }
  });

  const skeletonCardHTML = `
    <div class="item-card skeleton-card" style="pointer-events: none;">
      <div class="card-image-area skeleton" style="height: 160px; border-radius: var(--radius-lg) var(--radius-lg) 0 0;"></div>
      <div class="card-content">
        <div class="card-meta" style="display: flex; gap: 0.5rem; margin-bottom: 0.75rem;">
          <div class="skeleton" style="height: 12px; width: 60px;"></div>
          <div class="skeleton" style="height: 12px; width: 80px;"></div>
        </div>
        <div class="skeleton" style="height: 20px; width: 80%; margin-bottom: 0.75rem;"></div>
        <div class="skeleton" style="height: 14px; width: 95%; margin-bottom: 0.5rem;"></div>
        <div class="skeleton" style="height: 14px; width: 60%; margin-bottom: 1.25rem;"></div>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div class="skeleton" style="height: 14px; width: 40%;"></div>
          <div class="skeleton" style="height: 28px; width: 80px; border-radius: var(--radius-md);"></div>
        </div>
      </div>
    </div>
  `;

  const skeletonRowHTML = `
    <div class="db-report-row skeleton-row" style="pointer-events: none; display: flex; align-items: center; gap: 1rem; padding: 0.75rem;">
      <div class="db-report-icon skeleton" style="width: 36px; height: 36px; border-radius: var(--radius-md); flex-shrink: 0; background: none;"></div>
      <div class="db-report-info" style="flex: 1;">
        <div class="skeleton" style="height: 14px; width: 60%; margin-bottom: 0.4rem;"></div>
        <div class="skeleton" style="height: 10px; width: 40%;"></div>
      </div>
      <div class="skeleton" style="height: 20px; width: 60px; border-radius: 20px;"></div>
    </div>
  `;

  if (browseGrid) {
    browseGrid.innerHTML = skeletonCardHTML.repeat(3);
  }
  if (myReportsGrid) {
    myReportsGrid.innerHTML = skeletonCardHTML.repeat(3);
  }
  if (recentList) {
    recentList.innerHTML = skeletonRowHTML.repeat(3);
  }
}

async function loadData(showLoader = true) {
  try {
    if (showLoader) setTopLoader(25);
    showSkeletons();
    if (showLoader) setTopLoader(50);
    await fetchItems();
    if (showLoader) setTopLoader(80);
    computeMyItems();
    renderOverview();
    renderMyReportsGrid();
    renderBrowseGrid();
    updateActivityBars();
    renderNotifications();
    if (showLoader) setTopLoader(100);
  } catch (err) {
    console.error('loadData error:', err);
    if (showLoader) setTopLoader(100);
  }
}

async function fetchItems() {
  try {
    const token = localStorage.getItem('lcu_findme_token');

    // 1. Fetch public campus listings
    const reqs = [fetch(`${API_URL}/items`)];
    if (token) {
      reqs.push(fetch(`${API_URL}/items/my`, { headers: { 'Authorization': `Bearer ${token}` } }));
      reqs.push(fetch(`${API_URL}/items/my-claims`, { headers: { 'Authorization': `Bearer ${token}` } }));
    }

    const [resItems, resMy, resClaims] = await Promise.all(reqs);

    if (resItems && resItems.ok) {
      state.items = await resItems.json();
    }

    if (resMy && resMy.ok) {
      state.myItems = await resMy.json();
    } else {
      computeMyItems();
    }

    if (resClaims && resClaims.ok) {
      const claimsData = await resClaims.json();
      state.myClaims = claimsData.claims || [];
    } else {
      state.myClaims = [];
    }
  } catch (err) {
    console.error('fetchItems error:', err);
    computeMyItems();
  }
}

function computeMyItems() {
  if (!state.currentUser) { state.myItems = []; return; }
  const uId = state.currentUser.id || state.currentUser._id ? String(state.currentUser.id || state.currentUser._id).trim() : '';
  const uName = (state.currentUser.name || '').trim().toLowerCase();
  const uEmail = (state.currentUser.email || '').trim().toLowerCase();
  const uMatric = (state.currentUser.matricNumber || state.currentUser.matric || '').trim().toLowerCase();

  state.myItems = state.items.filter(i => {
    // 1. Strict primary check by unique Database User ID
    const rUserId = i.reporterUserId ? String(i.reporterUserId).trim() : '';
    if (uId && rUserId && uId === rUserId) return true;

    // 2. Strict unique account identifiers (Email & Matric)
    const rEmail = (i.reporterEmail || '').trim().toLowerCase();
    const rMatric = (i.reporterMatric || '').trim().toLowerCase();

    if (uEmail && rEmail && uEmail === rEmail) return true;
    if (uMatric && rMatric && uMatric === rMatric) return true;

    // Only fallback to name if matric or email also matches or item has no specific email/matric
    // and the item explicitly lacks a different user's email/matric
    if (uName && (i.reporterName || '').trim().toLowerCase() === uName) {
      if (!rEmail && !rMatric) return true;
    }
    return false;
  });
}

// =====================================================
// RENDER OVERVIEW (HOME)
// =====================================================
function renderOverview() {
  computeMyItems();
  const myTotal = state.myItems.length;
  const myLost = state.myItems.filter(i => i.type === 'lost' && i.status !== 'returned').length;
  const myReturned = state.myItems.filter(i => i.status === 'returned').length;
  const campusAll = state.items.length;

  ['my-stat-total', 'my-stat-lost', 'my-stat-returned', 'my-stat-campus', 'profile-mini-reports', 'profile-mini-returned', 'profile-mini-active'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.dataset.loaded = 'true';
  });

  animateCounter('my-stat-total', myTotal);
  animateCounter('my-stat-lost', myLost);
  animateCounter('my-stat-returned', myReturned);
  animateCounter('my-stat-campus', campusAll);

  // Mini stats in profile card
  animateCounter('profile-mini-reports', myTotal);
  animateCounter('profile-mini-returned', myReturned);
  animateCounter('profile-mini-active', state.myItems.filter(i => i.status !== 'returned').length);

  // My Reports badge in sidebar
  const badge = document.getElementById('my-reports-badge');
  if (badge) {
    const activeCount = state.myItems.filter(i => i.status !== 'returned').length;
    if (activeCount > 0) {
      badge.textContent = activeCount;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  renderRecentReportsList();
  updateActivityBars();
}

function renderRecentReportsList() {
  const listEl = document.getElementById('db-recent-reports-list');
  if (!listEl) return;

  const recent = [...state.myItems]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  if (recent.length === 0) {
    listEl.innerHTML = `
      <div class="db-empty-mini">
        <span>📋</span>
        <p>You haven't submitted any reports yet.</p>
        <button class="db-btn-sm" id="btn-report-empty">Report Your First Item</button>
      </div>`;
    const btnEmpty = document.getElementById('btn-report-empty');
    if (btnEmpty) btnEmpty.addEventListener('click', openReportModal);
    return;
  }

  listEl.innerHTML = recent.map(item => {
    const isFound = item.type === 'found';
    const icon = isFound ? '📦' : '🔍';
    const iconClass = isFound ? 'type-found' : 'type-lost';
    const statusText = item.status === 'returned' ? 'Returned' : (isFound ? 'Found' : 'Lost');
    const statusClass = item.status === 'returned' ? 'db-status-returned' : (isFound ? 'db-status-active' : 'db-status-lost');
    return `
      <div class="db-report-row" data-item-id="${escapeHtml(item._id || item.id)}" style="cursor:pointer;">
        <div class="db-report-icon ${iconClass}">${icon}</div>
        <div class="db-report-info">
          <div class="db-report-name">${escapeHtml(item.title)}</div>
          <div class="db-report-meta">${formatDate(item.date)} · ${escapeHtml(item.location)}</div>
        </div>
        <span class="db-report-status ${statusClass}">${statusText}</span>
      </div>`;
  }).join('');

  listEl.querySelectorAll('.db-report-row').forEach(row => {
    row.addEventListener('click', () => openItemDetailsPage(row.dataset.itemId));
  });
}

function updateActivityBars() {
  const total = state.items.length || 1; // avoid division by zero
  const found = state.items.filter(i => i.type === 'found').length;
  const lost = state.items.filter(i => i.type === 'lost').length;
  const returned = state.items.filter(i => i.status === 'returned').length;

  const max = Math.max(found, lost, returned, 1);

  setBar('bar-found', (found / max) * 100, 'count-found', found);
  setBar('bar-lost', (lost / max) * 100, 'count-lost', lost);
  setBar('bar-returned', (returned / max) * 100, 'count-returned', returned);
}

function setBar(barId, pct, countId, count) {
  const bar = document.getElementById(barId);
  const cnt = document.getElementById(countId);
  if (bar) setTimeout(() => { bar.style.width = `${Math.round(pct)}%`; }, 100);
  if (cnt) {
    cnt.dataset.loaded = 'true';
    cnt.textContent = count;
  }
}

// =====================================================
// RENDER MY REPORTS GRID
// =====================================================
function renderMyReportsGrid() {
  const grid = document.getElementById('db-my-reports-grid');
  if (!grid) return;

  let filtered = [...state.myItems];
  if (state.myFilter !== 'all') {
    if (state.myFilter === 'returned') {
      filtered = filtered.filter(i => i.status === 'returned');
    } else {
      filtered = filtered.filter(i => i.type === state.myFilter && i.status !== 'returned');
    }
  }

  grid.innerHTML = '';

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="db-full-empty">
        <div class="db-full-empty-icon">📋</div>
        <h3>No reports found</h3>
        <p>You haven't submitted any ${state.myFilter !== 'all' ? state.myFilter : ''} reports yet.</p>
        <button class="db-btn-sm" id="btn-empty-report-2">Report an Item</button>
      </div>`;
    const btn = document.getElementById('btn-empty-report-2');
    if (btn) btn.addEventListener('click', openReportModal);
    return;
  }

  filtered.sort((a, b) => new Date(b.date) - new Date(a.date))
    .forEach(item => grid.appendChild(buildItemCard(item)));
}

// =====================================================
// RENDER BROWSE GRID
// =====================================================
function renderBrowseGrid() {
  const grid = document.getElementById('db-browse-grid');
  if (!grid) return;

  grid.innerHTML = '';

  let filtered = [...state.items];

  if (state.filters.type !== 'all') {
    filtered = filtered.filter(i => i.type === state.filters.type);
  }
  if (state.filters.category !== 'all') {
    filtered = filtered.filter(i => i.category === state.filters.category);
  }
  if (state.filters.search && state.filters.search.trim()) {
    const q = state.filters.search.trim().toLowerCase();
    filtered = filtered.filter(i =>
      (i.title && i.title.toLowerCase().includes(q)) ||
      (i.description && i.description.toLowerCase().includes(q)) ||
      (i.location && i.location.toLowerCase().includes(q)) ||
      (i.category && i.category.toLowerCase().includes(q))
    );
  }

  filtered.sort((a, b) => {
    if (a.status === 'returned' && b.status !== 'returned') return 1;
    if (a.status !== 'returned' && b.status === 'returned') return -1;
    return new Date(b.date) - new Date(a.date);
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="db-full-empty">
        <div class="db-full-empty-icon">🔍</div>
        <h3>No Items Found</h3>
        <p>No listings match your current search/filters. Try adjusting your search.</p>
      </div>`;
    return;
  }

  filtered.forEach(item => grid.appendChild(buildItemCard(item)));
}

// =====================================================
// BUILD ITEM CARD (shared between My Reports + Browse)
// =====================================================
function getMyClaimForItem(itemId) {
  if (!state.myClaims || !state.myClaims.length) return null;
  const targetId = String(itemId);
  return state.myClaims.find(c => String(c.itemId) === targetId) || null;
}

function openItemDetailsPage(itemId) {
  if (!itemId) return;
  const fromView = state.currentView || 'home';
  window.location.href = `item.html?id=${encodeURIComponent(itemId)}&from=${encodeURIComponent(fromView)}`;
}

function buildItemCard(item) {
  const card = document.createElement('div');
  const itemId = item._id || item.id;
  card.className = `item-card ${item.status === 'returned' ? 'item-returned' : ''}`;
  card.setAttribute('data-id', itemId);

  let imageHTML = '';
  if (item.image && item.image.startsWith('data:image')) {
    imageHTML = `<img src="${item.image}" alt="${escapeHtml(item.title)}">`;
  } else {
    const icon = categoryIcons[item.category] || categoryIcons['other'];
    imageHTML = `<div class="placeholder-illustration">${icon}<div class="placeholder-text">${escapeHtml(item.category)}</div></div>`;
  }

  const badgeText = item.status === 'returned' ? 'Returned' : (item.type === 'found' ? 'Found' : 'Lost');
  const badgeClass = item.status === 'returned' ? 'badge-returned' : (item.type === 'found' ? 'badge-found' : 'badge-lost');

  let matchBadge = '';
  if (item.status === 'active') {
    const match = findPotentialMatches(item);
    if (match) matchBadge = `<span class="card-badge badge-matched">✨ Matched</span>`;
  }

  const myClaim = getMyClaimForItem(itemId);
  let claimStatusPill = '';
  if (myClaim) {
    if (myClaim.status === 'accepted') {
      claimStatusPill = `<span style="display:inline-flex;align-items:center;gap:4px;font-size:0.72rem;font-weight:700;color:#059669;background:rgba(16,185,129,0.12);padding:2px 8px;border-radius:999px;margin-bottom:0.45rem;">✅ Claim Verified</span>`;
    } else if (myClaim.status === 'declined') {
      claimStatusPill = `<span style="display:inline-flex;align-items:center;gap:4px;font-size:0.72rem;font-weight:700;color:#dc2626;background:rgba(239,68,68,0.1);padding:2px 8px;border-radius:999px;margin-bottom:0.45rem;">❌ Claim Declined</span>`;
    } else {
      claimStatusPill = `<span style="display:inline-flex;align-items:center;gap:4px;font-size:0.72rem;font-weight:700;color:#d97706;background:rgba(245,158,11,0.12);padding:2px 8px;border-radius:999px;margin-bottom:0.45rem;">⏳ Verification Pending</span>`;
    }
  }

  const myUser = state.currentUser;
  const isMyPost = (() => {
    if (!myUser) return false;
    const uId = String(myUser.id || myUser._id || '').trim();
    const rId = String(item.reporterUserId || '').trim();
    if (uId && rId && uId === rId) return true;
    const uEm = (myUser.email || '').trim().toLowerCase();
    const rEm = (item.reporterEmail || '').trim().toLowerCase();
    if (uEm && rEm && uEm === rEm) return true;
    const uMat = (myUser.matricNumber || '').trim().toLowerCase();
    const rMat = (item.reporterMatric || '').trim().toLowerCase();
    if (uMat && rMat && rMat !== 'n/a' && uMat === rMat) return true;
    return false;
  })();

  const btnText = item.status === 'returned'
    ? 'View Details'
    : myClaim
    ? 'Claim Status'
    : item.type === 'lost'
    ? 'View Details'
    : 'Verify & Claim';

  card.innerHTML = `
    <div class="card-image-area" style="${item.status === 'returned' ? 'opacity:0.65' : ''}">
      <span class="card-badge ${badgeClass}">${badgeText}</span>
      ${matchBadge}
      ${imageHTML}
    </div>
    <div class="card-content" style="${item.status === 'returned' ? 'opacity:0.75' : ''}">
      <div class="card-meta">
        <span>${formatDate(item.date)}</span>
        <span class="meta-dot"></span>
        <span style="text-transform:capitalize">${escapeHtml(item.category)}</span>
      </div>
      ${claimStatusPill}
      <h3 class="card-title">${escapeHtml(item.title)}</h3>
      <p class="card-description">${escapeHtml(item.description)}</p>
      <div class="card-footer" style="flex-wrap:wrap;gap:0.45rem;">
        <div class="card-location">
          <span class="card-location-icon" style="flex-shrink: 0;">📍</span>
          <span style="flex: 1; min-width: 0; word-break: break-word; overflow-wrap: break-word;">${escapeHtml(item.location)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:0.4rem;flex-shrink:0;">
          ${!isMyPost ? `<button type="button" class="card-chat-btn" data-chat-item="${escapeHtml(itemId)}" title="Chat with poster">💬 Chat</button>` : ''}
          <button class="btn btn-secondary btn-detail-trigger" style="padding:0.4rem 0.9rem;font-size:0.8rem;">
            ${btnText}
          </button>
        </div>
      </div>
    </div>`;

  card.style.cursor = 'pointer';
  const chatBtn = card.querySelector('.card-chat-btn');
  if (chatBtn) {
    chatBtn.addEventListener('click', e => {
      e.stopPropagation();
      window.studentChatController?.openChatForItem(itemId);
    });
  }
  card.querySelector('.btn-detail-trigger').addEventListener('click', e => {
    e.stopPropagation();
    openItemDetailsPage(itemId);
  });
  card.addEventListener('click', () => openItemDetailsPage(itemId));
  return card;
}

// =====================================================
// NAVIGATION
// =====================================================
function setupNavigation() {
  // Navigation items
  const navItems = document.querySelectorAll('.db-nav-item[data-view]');
  navItems.forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const view = item.dataset.view;
      switchView(view);
      closeSidebar();
    });
  });

  // Report button in header
  const navReportBtn = document.getElementById('db-nav-report-btn');
  if (navReportBtn) {
    navReportBtn.addEventListener('click', e => {
      e.preventDefault();
      openReportModal();
      closeSidebar();
    });
  }

  // Logout buttons
  const logoutBtns = document.querySelectorAll('.db-logout-btn');
  logoutBtns.forEach(btn => {
    btn.addEventListener('click', logoutUser);
  });

  // Welcome page CTA
  const ctaBtn = document.getElementById('btn-report-cta');
  if (ctaBtn) ctaBtn.addEventListener('click', openReportModal);

  // My Reports — report button
  const myReportsReportBtn = document.getElementById('btn-report-my-reports');
  if (myReportsReportBtn) myReportsReportBtn.addEventListener('click', openReportModal);

  // ── Stat card navigation ────────────────────────────────────────────────
  // Each clickable stat card carries data-stat-nav (the target view) and
  // an optional data-stat-filter to pre-select a tab/filter on arrival.
  document.querySelectorAll('.db-stat-clickable[data-stat-nav]').forEach(card => {
    card.addEventListener('click', () => {
      const targetView = card.dataset.statNav;
      const filter = card.dataset.statFilter || null;
      switchView(targetView);
      // If a filter was specified, apply it after the view renders
      if (filter && targetView === 'my-reports') {
        setTimeout(() => {
          // Try to click the matching filter pill/tab if it exists
          const filterBtn = document.querySelector(
            `[data-reports-filter="${filter}"], [data-filter="${filter}"], #filter-${filter}`
          );
          if (filterBtn) filterBtn.click();
        }, 120);
      }
    });
    // Keyboard accessibility: Enter / Space also triggers navigation
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });
  });
  // ────────────────────────────────────────────────────────────────────────

  // Overview: "View All" my reports link
  const linkViewAll = document.getElementById('link-view-all-reports');
  if (linkViewAll) {
    linkViewAll.addEventListener('click', e => {
      e.preventDefault();
      switchView('my-reports');
    });
  }

  // Edit Profile button in profile view
  const btnEditProfileView = document.getElementById('btn-edit-profile-view');
  if (btnEditProfileView && !btnEditProfileView.dataset.hasListener) {
    btnEditProfileView.dataset.hasListener = 'true';
    btnEditProfileView.addEventListener('click', () => toggleProfileEditMode());
  }

  // User Dropdown toggle
  const avatarBtn = document.getElementById('db-avatar-btn');
  const dropdownMenu = document.getElementById('db-user-dropdown-menu');
  if (avatarBtn && dropdownMenu) {
    avatarBtn.addEventListener('click', e => {
      e.stopPropagation();
      dropdownMenu.classList.toggle('open');
    });

    document.addEventListener('click', () => {
      dropdownMenu.classList.remove('open');
    });
  }

  // Dropdown profile button
  const dropdownProfileBtn = document.getElementById('db-dropdown-profile-btn');
  if (dropdownProfileBtn) {
    dropdownProfileBtn.addEventListener('click', e => {
      e.preventDefault();
      switchView('profile');
      if (dropdownMenu) dropdownMenu.classList.remove('open');
    });
  }


  // Sidebar user card click -> navigate to profile
  const sidebarUserCard = document.getElementById('sidebar-user-card');
  if (sidebarUserCard) {
    sidebarUserCard.style.cursor = 'pointer';
    sidebarUserCard.addEventListener('click', () => {
      switchView('profile');
      closeSidebar();
    });
  }

  // Profile avatar click -> open edit profile modal
  const bigAvatar = document.getElementById('profile-big-avatar');
  if (bigAvatar) {
    bigAvatar.style.cursor = 'pointer';
    bigAvatar.addEventListener('click', openEditProfile);
  }

  // Browse: Search
  const searchInput = document.getElementById('db-search-input');
  const searchBtn = document.getElementById('db-search-btn');
  if (searchBtn) {
    searchBtn.addEventListener('click', () => {
      state.filters.search = searchInput ? searchInput.value : '';
      renderBrowseGrid();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') searchBtn.click();
    });
  }

  // Browse: Type filter chips
  document.querySelectorAll('[data-type]').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('[data-type]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.filters.type = chip.dataset.type;
      renderBrowseGrid();
    });
  });

  // Browse: Category chips
  document.querySelectorAll('.db-cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.db-cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.filters.category = chip.dataset.category;
      renderBrowseGrid();
    });
  });

  // My Reports: Filter chips
  document.querySelectorAll('[data-my-filter]').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('[data-my-filter]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.myFilter = chip.dataset.myFilter;
      renderMyReportsGrid();
    });
  });
}

// ---- Switch view ----
const viewTitles = {
  home: 'Overview',
  'my-reports': 'My Reports',
  browse: 'Browse Listings',
  profile: 'My Profile'
};

function switchView(viewName) {
  // Automatically close mobile sidebar if open
  closeSidebar();

  // Deactivate all views
  document.querySelectorAll('.db-view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.db-nav-item[data-view]').forEach(n => n.classList.remove('active'));

  // Activate target view
  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) targetView.classList.add('active');

  const targetNavs = document.querySelectorAll(`.db-nav-item[data-view="${viewName}"]`);
  targetNavs.forEach(n => n.classList.add('active'));

  // Update dropdown active link if any
  const dropdownProfileBtn = document.getElementById('db-dropdown-profile-btn');
  if (dropdownProfileBtn) {
    if (viewName === 'profile') {
      dropdownProfileBtn.classList.add('active');
    } else {
      dropdownProfileBtn.classList.remove('active');
    }
  }

  state.currentView = viewName;

  // Sync mobile bottom nav active state
  syncMobileNavActive(viewName);

  // Re-render on switch to ensure fresh data
  if (viewName === 'home') renderOverview();
  if (viewName === 'my-reports') renderMyReportsGrid();
  if (viewName === 'browse') renderBrowseGrid();
  if (viewName === 'chat') window.studentChatController?.refresh(true);
  if (viewName === 'profile') populateProfileView();
}

// =====================================================
// SIDEBAR TOGGLE (Mobile)
// =====================================================
function setupSidebar() {
  const hamburger = document.getElementById('db-hamburger');
  const sidebar = document.getElementById('db-sidebar');
  const overlay = document.getElementById('db-overlay');
  const closeBtn = document.getElementById('btn-close-sidebar');

  if (hamburger && sidebar) {
    hamburger.addEventListener('click', () => {
      const isOpen = sidebar.classList.toggle('open');
      hamburger.classList.toggle('open', isOpen);
      if (overlay) overlay.classList.toggle('visible', isOpen);
      document.body.classList.toggle('sidebar-open', isOpen);
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', closeSidebar);
  }

  if (overlay) {
    overlay.addEventListener('click', closeSidebar);
  }
}

function closeSidebar() {
  const hamburger = document.getElementById('db-hamburger');
  const sidebar = document.getElementById('db-sidebar');
  const overlay = document.getElementById('db-overlay');
  if (hamburger) hamburger.classList.remove('open');
  if (sidebar) sidebar.classList.remove('open');
  if (overlay) overlay.classList.remove('visible');
  document.body.classList.remove('sidebar-open');
}

// =====================================================
// AUTO MATCH ENGINE
// =====================================================
function findPotentialMatches(newReport) {
  if (!newReport || !newReport.title) return null;
  const tokens = newReport.title.toLowerCase()
    .replace(/[^\w\s]/g, '').split(/\s+/).filter(t => t.length >= 3);
  if (!tokens.length) return null;
  const targetType = newReport.type === 'lost' ? 'found' : 'lost';
  for (const item of state.items) {
    if (item.status === 'active' && item.type === targetType && item.category === newReport.category) {
      const itemTokens = item.title.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/);
      if (tokens.some(t => itemTokens.includes(t))) return item;
    }
  }
  return null;
}

// =====================================================
// ITEM DETAIL MODAL
// =====================================================
function setupDetailModal() {
  const btnClose = document.getElementById('btn-close-detail');
  if (btnClose) btnClose.addEventListener('click', () => toggleModal('modal-detail', false));

  const qrClose = document.getElementById('btn-close-qr');
  if (qrClose) qrClose.addEventListener('click', () => toggleModal('modal-qr', false));

  const matchClose = document.getElementById('btn-close-match');
  if (matchClose) matchClose.addEventListener('click', () => toggleModal('modal-match', false));

  const matchIgnore = document.getElementById('btn-match-ignore');
  if (matchIgnore) {
    matchIgnore.addEventListener('click', () => {
      toggleModal('modal-match', false);
      state.pendingMatchItem = null;
      loadData();
    });
  }

  const matchView = document.getElementById('btn-match-view');
  if (matchView) {
    matchView.addEventListener('click', () => {
      const m = state.pendingMatchItem;
      toggleModal('modal-match', false);
      state.pendingMatchItem = null;
      if (m) openItemDetailsPage(m._id || m.id);
    });
  }

  // Close modals on backdrop click
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) toggleModal(backdrop.id, false);
    });
  });

  // Print QR
  const btnPrintQR = document.getElementById('btn-print-qr');
  if (btnPrintQR) {
    btnPrintQR.addEventListener('click', () => {
      if (!isUserActivated()) {
        showToast('Account activation required to print security bin labels.', 'warning');
        openActivationPaymentModal();
        return;
      }
      const qrCanvas = document.getElementById('qr-canvas');
      const qrImg = qrCanvas.toDataURL('image/png');
      const pw = window.open('', '_blank');
      pw.document.write(`<html><head><title>Print Secure Bin Tag</title>
        <style>body{font-family:Inter,sans-serif;display:flex;justify-content:center;align-items:center;min-height:90vh;margin:0;}
        #lbl{border:2px solid #0f172a;padding:1.5rem;border-radius:8px;color:#0f172a;width:380px;}
        h2{font-size:1.25rem;border-bottom:2px solid #0f172a;padding-bottom:.5rem;margin:0 0 .75rem;display:flex;justify-content:space-between;}</style></head>
        <body><div id="lbl"><h2><span>LCU FindMe</span><span style="font-size:.85rem;font-weight:normal;align-self:center">SECURE LABEL</span></h2>
        <div style="display:flex;gap:1.5rem;align-items:center;">
        <img src="${qrImg}" style="width:120px;height:120px;border:1px solid #e2e8f0;border-radius:4px;flex-shrink:0;">
        <div style="font-size:.82rem;line-height:1.6;display:flex;flex-direction:column;gap:.4rem;padding-left:.5rem;flex:1;min-width:0;word-break:break-word;">
        <div style="font-weight:bold;word-break:break-word;">${document.getElementById('qr-label-title').textContent}</div>
        <div style="word-break:break-all;">ID: <span style="font-family:monospace;font-weight:700">${document.getElementById('qr-label-id').textContent}</span></div>
        <div style="word-break:break-word;">Category: ${document.getElementById('qr-label-category').textContent}</div>
        <div style="word-break:break-word;">Location: ${document.getElementById('qr-label-location').textContent}</div>
        <div style="margin-top:.5rem;font-weight:bold;border:1px dashed #0f172a;padding:.3rem .5rem;text-align:center;border-radius:4px">Bin Tag Required</div>
        </div></div></div>
        <script>window.onload=function(){window.print();setTimeout(()=>window.close(),500)}<\/script>
        </body></html>`);
      pw.document.close();
    });
  }
}

function openDetailModal(itemId) {
  const publicItem = state.items.find(i => String(i._id || i.id) === String(itemId));
  const myItem = state.myItems.find(i => String(i._id || i.id) === String(itemId));
  const item = myItem ? { ...publicItem, ...myItem } : publicItem;
  if (!item) return;

  const detailBody = document.getElementById('detail-body');
  const titleEl = document.getElementById('detail-title');
  if (titleEl) titleEl.textContent = item.title;
  if (!detailBody) return;

  const myClaim = getMyClaimForItem(itemId);
  const refCode = `#${String(item._id || item.id || 'LCU').slice(-6).toUpperCase()}`;

  // Check if the logged-in user is the original reporter of this item
  const isOwner = (() => {
    if (!state.currentUser) return false;
    const uId = state.currentUser.id || state.currentUser._id ? String(state.currentUser.id || state.currentUser._id).trim() : '';
    const rId = item.reporterUserId ? String(item.reporterUserId).trim() : '';
    if (uId && rId && uId === rId) return true;
    const uEmail = (state.currentUser.email || '').trim().toLowerCase();
    const uMatric = (state.currentUser.matricNumber || state.currentUser.matric || '').trim().toLowerCase();
    const rEmail = (item.reporterEmail || '').trim().toLowerCase();
    const rMatric = (item.reporterMatric || '').trim().toLowerCase();
    if (uEmail && rEmail && uEmail === rEmail) return true;
    if (uMatric && rMatric && uMatric === rMatric) return true;
    if (!rEmail && !rMatric && (state.currentUser.name || '').trim().toLowerCase() === (item.reporterName || '').trim().toLowerCase()) return true;
    return false;
  })();

  let imageHTML = '';
  if (item.image && item.image.startsWith('data:image')) {
    imageHTML = `<img src="${item.image}" alt="${escapeHtml(item.title)}">`;
  } else {
    const icon = categoryIcons[item.category] || categoryIcons['other'];
    imageHTML = `<div class="placeholder-illustration">${icon}<div class="placeholder-text" style="font-size:1rem;margin-top:.5rem">${escapeHtml(item.category)}</div></div>`;
  }

  let actionSection = '';
  if (item.status === 'returned') {
    actionSection = `<div class="verification-box claimed">
      <div class="verification-title">🎉 Item Successfully Returned</div>
      <p style="margin-bottom:${myClaim && myClaim.status === 'accepted' ? '0.85rem' : '0'};">This item has been verified by Campus Security and returned to its rightful owner.</p>
      ${myClaim && myClaim.status === 'accepted' ? `
        <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);padding:0.75rem;border-radius:var(--radius-sm);font-size:0.82rem;margin-bottom:0.75rem;">
          <div><strong>Your Claim Ref:</strong> <span style="font-family:monospace;">${refCode}</span></div>
          ${myClaim.adminNotes ? `<div style="margin-top:4px;"><strong>Officer Note:</strong> ${escapeHtml(myClaim.adminNotes)}</div>` : ''}
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-download-my-pass" style="flex:1;justify-content:center;font-size:0.82rem;">📥 Download Verification Pass</button>
          <a href="slip.html?item=${encodeURIComponent(item._id || item.id)}" class="btn btn-primary" style="flex:1;justify-content:center;font-size:0.82rem;text-decoration:none;">📄 View Security Slip</a>
        </div>
      ` : ''}
    </div>`;
  } else if (item.type === 'found') {
    if (isOwner) {
      const pendingCnt = item.pendingClaimsCount ?? (item.verificationClaims || []).filter(c => c.status === 'pending' || !c.status).length;
      actionSection = `<div class="verification-box" style="border-color: rgba(37,99,235,0.25); background: var(--primary-light);">
        <div class="verification-title">🛡️ Your Found Item Report</div>
        <p style="font-size:.86rem;margin-bottom:.75rem;">You logged this found item. Please ensure the physical item is handed in at <strong>Senate Security Post A</strong> or the <strong>Student Affairs Hub</strong> so Campus Security can verify and release it to the rightful owner.</p>
        <div style="background:var(--bg-primary);padding:.75rem;border-radius:var(--radius-sm);border:1px solid var(--border-color);font-size:.82rem;">
          <strong>Active Ownership Claims:</strong> ${pendingCnt > 0 ? `<span style="color:#d97706;font-weight:700;">${pendingCnt} pending security review</span>` : 'No claims submitted yet'}
        </div>
      </div>`;
    } else if (myClaim && myClaim.status === 'pending') {
      actionSection = `<div class="verification-box" id="claim-verification-section" style="border-left:4px solid #f59e0b;">
        <div class="verification-title" style="color:#d97706;">⏳ Verification Claim Pending Review</div>
        <p style="font-size:.86rem;margin-bottom:.75rem;">Your ownership claim is currently in the Campus Security queue. Report to the <strong>Student Ambassador Unit / Senate Security Post A</strong> with your Student ID for physical verification.</p>
        <div style="background:var(--bg-tertiary);padding:.75rem;border-radius:var(--radius-sm);font-size:.82rem;margin-bottom:.9rem;display:flex;flex-direction:column;gap:0.35rem;">
          <div><strong>Reference Pass Code:</strong> <span style="font-family:monospace;color:var(--primary);font-weight:700;">${refCode}</span></div>
          <div><strong>Submitted:</strong> ${formatDate(myClaim.claimDate)}</div>
          <div><strong>Your Proof:</strong> ${escapeHtml(myClaim.claimDetails)}</div>
        </div>
        <button type="button" class="btn btn-primary" id="btn-download-my-pass" style="width:100%;justify-content:center;">📥 Download Verification Pass</button>
      </div>`;
    } else if (myClaim && myClaim.status === 'accepted') {
      actionSection = `<div class="verification-box claimed" id="claim-verification-section">
        <div class="verification-title">✅ Ownership Verified by Security</div>
        <p style="font-size:.86rem;margin-bottom:.75rem;">Your claim has been approved! Present your Student ID and Reference Code <strong>${refCode}</strong> at <strong>Senate Security Post A / Student Ambassador Unit</strong>.</p>
        ${myClaim.adminNotes ? `<div style="background:var(--bg-tertiary);padding:.7rem;border-radius:var(--radius-sm);font-size:.82rem;margin-bottom:.9rem;"><strong>Officer Note:</strong> ${escapeHtml(myClaim.adminNotes)}</div>` : ''}
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-download-my-pass" style="flex:1;justify-content:center;font-size:0.82rem;">📥 Download Pass</button>
          <a href="slip.html?item=${encodeURIComponent(item._id || item.id)}" class="btn btn-primary" style="flex:1;justify-content:center;font-size:0.82rem;text-decoration:none;">📄 View Security Slip</a>
        </div>
      </div>`;
    } else if (myClaim && myClaim.status === 'declined') {
      actionSection = `<div class="verification-box" id="claim-verification-section" style="border-left:4px solid #ef4444;">
        <div class="verification-title" style="color:#dc2626;">❌ Previous Verification Claim Declined</div>
        <p style="font-size:.85rem;margin-bottom:.65rem;">Security could not confirm ownership from your earlier submission.${myClaim.adminNotes ? ` <strong>Reason:</strong> ${escapeHtml(myClaim.adminNotes)}` : ''}</p>
        <p style="font-size:.82rem;color:var(--text-muted);margin-bottom:.85rem;">If this item belongs to you, submit stronger identifying details (serial number, passcode, receipt, or unique marks) below.</p>
        <button class="btn btn-primary" id="btn-start-claim" style="width:100%;justify-content:center;">Submit Updated Verification Proof</button>
      </div>`;
    } else {
      actionSection = `<div class="verification-box" id="claim-verification-section">
        <div class="verification-title">📍 LCU Ownership Verification &amp; Claim</div>
        <p style="font-size:.88rem;margin-bottom:.75rem">Submit your proof of ownership below, then visit the <strong>Student Ambassador Unit / Senate Security Post A</strong> with your Student ID for physical inspection.</p>
        <div style="background-color:var(--bg-tertiary);padding:.75rem;border-radius:var(--radius-sm);border-left:3px solid var(--primary);margin-bottom:1rem;font-size:.8rem">
          <strong>Verification Desk Hours:</strong> 8:00 AM - 5:00 PM (Monday - Friday) &bull; Emergency Desk 24/7
        </div>
        <button class="btn btn-primary" id="btn-start-claim" style="width:100%;justify-content:center">Notify Security &amp; Submit Ownership Proof</button>
      </div>`;
    }
  } else {
    actionSection = `<div class="verification-box" style="background-color:var(--primary-light);border-color:rgba(37,99,235,.2)">
      <div class="verification-title">🙋 Did you find this item?</div>
      <p>If you found this item or have information, please reach out to the reporter or turn it in at <strong>Senate Security Post A</strong>.</p>
      <div style="background:var(--bg-primary);padding:1rem;border-radius:var(--radius-md);border:1px solid var(--border-color)">
        <div style="font-size:.85rem;color:var(--text-muted)">Reporter</div>
        <div style="font-weight:700;color:var(--secondary);margin-bottom:.5rem">${escapeHtml(item.reporterName)}</div>
        <div style="font-size:.85rem;color:var(--text-muted)">Contact Details</div>
        <div style="font-family:monospace;font-weight:600;color:var(--primary)">${escapeHtml(item.reporterContact)}</div>
      </div>
    </div>`;
  }

  let timelineHTML = '';
  if (item.type === 'found') {
    const isReturned = item.status === 'returned';
    const hasClaims = Boolean(myClaim) || (item.claimsCount && item.claimsCount > 0) || (item.verificationClaims && item.verificationClaims.length > 0);

    let step1Class = 'completed';
    let step2Class = isReturned ? 'completed' : 'active';
    let step3Class = isReturned ? 'completed' : (hasClaims ? 'active' : '');
    let step4Class = isReturned ? 'completed' : '';

    let progressWidth = '33%';
    if (isReturned) {
      step2Class = 'completed';
      step3Class = 'completed';
      step4Class = 'completed';
      progressWidth = '100%';
    } else if (hasClaims) {
      step2Class = 'completed';
      step3Class = 'active';
      progressWidth = '66%';
    }

    timelineHTML = `
      <div class="status-timeline" style="grid-column: 1 / -1;">
        <div class="timeline-progress-bar" style="width: ${progressWidth}"></div>
        <div class="timeline-step ${step1Class}">
          <div class="timeline-node">1</div>
          <div class="timeline-label">Reported</div>
        </div>
        <div class="timeline-step ${step2Class}">
          <div class="timeline-node">2</div>
          <div class="timeline-label">In Custody</div>
        </div>
        <div class="timeline-step ${step3Class}">
          <div class="timeline-node">3</div>
          <div class="timeline-label">Verification</div>
        </div>
        <div class="timeline-step ${step4Class}">
          <div class="timeline-node">4</div>
          <div class="timeline-label">Returned</div>
        </div>
      </div>
    `;
  } else {
    const isReturned = item.status === 'returned';

    let step1Class = 'completed';
    let step2Class = isReturned ? 'completed' : 'active';
    let step3Class = isReturned ? 'completed' : '';

    let progressWidth = '50%';
    if (isReturned) {
      step2Class = 'completed';
      step3Class = 'completed';
      progressWidth = '100%';
    }

    timelineHTML = `
      <div class="status-timeline" style="grid-column: 1 / -1;">
        <div class="timeline-progress-bar" style="width: ${progressWidth}"></div>
        <div class="timeline-step ${step1Class}">
          <div class="timeline-node">1</div>
          <div class="timeline-label">Reported</div>
        </div>
        <div class="timeline-step ${step2Class}">
          <div class="timeline-node">2</div>
          <div class="timeline-label">Matching</div>
        </div>
        <div class="timeline-step ${step3Class}">
          <div class="timeline-node">3</div>
          <div class="timeline-label">Returned</div>
        </div>
      </div>
    `;
  }

  detailBody.innerHTML = `
    <div class="detail-layout">
      ${timelineHTML}
      <div class="detail-image">${imageHTML}</div>
      <div>
        <h2 style="font-size:1.5rem;margin-bottom:.5rem">${escapeHtml(item.title)}</h2>
        <div class="detail-info-row">
          <div class="info-item"><h4>Encountered Location</h4><p>📍 ${escapeHtml(item.location)}</p></div>
          <div class="info-item"><h4>Date Logged</h4><p>📅 ${formatDate(item.date)}</p></div>
          <div class="info-item"><h4>Reported By</h4><p>👤 ${escapeHtml(item.reporterName)}</p></div>
          <div class="info-item"><h4>Item Category</h4><p style="text-transform:capitalize">📦 ${escapeHtml(item.category)}</p></div>
        </div>
      </div>
      <div>
        <h3 style="font-size:1.1rem;margin-bottom:.5rem;border-bottom:1px solid var(--border-color);padding-bottom:.25rem">Description</h3>
        <p class="detail-description">${escapeHtml(item.description)}</p>
      </div>
      ${actionSection}
      ${item.type === 'found' && item.status !== 'returned' ? `
        <button class="btn btn-secondary" id="btn-generate-tag-qr" style="width:100%;justify-content:center;gap:.5rem;margin-top:1rem">
          🖨️ Create Security Tag QR Label
        </button>` : ''}
      ${isOwner ? `
        <div style="margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--border-color);">
          <button class="btn" id="btn-delete-report" style="width:100%;justify-content:center;gap:.5rem;background:var(--danger-bg,#fef2f2);color:var(--danger,#dc2626);border:1px solid rgba(220,38,38,.25);font-weight:600;padding:.6rem 1rem;border-radius:var(--radius-md);">
            🗑️ Delete This Report
          </button>
        </div>` : ''}
    </div>`;

  toggleModal('modal-detail', true);

  // Download Verification Pass for existing claim
  const btnDownloadPass = document.getElementById('btn-download-my-pass');
  if (btnDownloadPass && myClaim) {
    btnDownloadPass.addEventListener('click', () => {
      downloadAmbassadorSlip(item, myClaim.claimantName, myClaim.claimantMatric);
    });
  }

  // Delete Report (owner only)
  const btnDeleteReport = document.getElementById('btn-delete-report');
  if (btnDeleteReport) {
    btnDeleteReport.addEventListener('click', async () => {
      const confirmed = confirm(`Are you sure you want to delete the report for "${item.title}"?\n\nThis action cannot be undone.`);
      if (!confirmed) return;

      btnDeleteReport.disabled = true;
      btnDeleteReport.textContent = '⏳ Deleting...';

      try {
        const token = localStorage.getItem('lcu_findme_token');
        const res = await fetch(`${API_URL}/items/${item._id || item.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          toggleModal('modal-detail', false);
          await loadData();
          showToast('Report deleted successfully.', 'success');
        } else {
          showToast(data.message || 'Failed to delete report.', 'error');
          btnDeleteReport.disabled = false;
          btnDeleteReport.textContent = '🗑️ Delete This Report';
        }
      } catch (err) {
        showToast('Connection error. Please try again.', 'error');
        btnDeleteReport.disabled = false;
        btnDeleteReport.textContent = '🗑️ Delete This Report';
      }
    });
  }

  // QR Generation
  const btnQR = document.getElementById('btn-generate-tag-qr');
  if (btnQR) {
    btnQR.addEventListener('click', () => {
      document.getElementById('qr-label-title').textContent = item.title;
      document.getElementById('qr-label-id').textContent = item._id || item.id;
      document.getElementById('qr-label-category').textContent = item.category;
      document.getElementById('qr-label-location').textContent = item.location;
      const canvas = document.getElementById('qr-canvas');
      const idVal = item._id || item.id;
      let itemUrl = '';
      if (window.location.protocol === 'file:') {
        itemUrl = window.location.href.replace(/dashboard\.html.*$/, `slip.html?item=${idVal}`);
      } else {
        const origin = window.location.origin !== 'null' ? window.location.origin : 'https://lcufindme.space';
        let path = window.location.pathname;
        if (path.endsWith('dashboard.html') || path.endsWith('index.html')) {
          path = path.substring(0, path.lastIndexOf('/')) + '/slip.html';
        } else if (path.endsWith('/')) {
          path += 'slip.html';
        } else {
          path = path.substring(0, path.lastIndexOf('/') + 1) + 'slip.html';
        }
        itemUrl = `${origin}${path}?item=${idVal}`;
      }
      if (window.QRCode) window.QRCode.draw(itemUrl, canvas, { size: 120, margin: 5, color: '#0f172a' });
      toggleModal('modal-qr', true);
    });
  }

  // Start Claim
  const btnClaim = document.getElementById('btn-start-claim');
  if (btnClaim) {
    btnClaim.addEventListener('click', () => {
      if (!isUserActivated()) {
        showToast('Account activation required. Please pay the one-time activation fee to submit claim verifications.', 'warning');
        openActivationPaymentModal();
        return;
      }
      const section = document.getElementById('claim-verification-section');
      if (!section) return;
      const defName = state.currentUser ? (state.currentUser.name || '') : '';
      const defMatric = state.currentUser ? (state.currentUser.matricNumber || state.currentUser.email || '') : '';
      section.innerHTML = `
        <div class="verification-title" style="margin-bottom:.5rem">📍 LCU Ownership Verification Form</div>
        <p style="font-size:.82rem;margin-bottom:.75rem;color:var(--text-muted)">Your verified student credentials will be attached automatically. Provide confidential identifiers only the true owner would know.</p>
        <form id="claim-details-form" style="display:flex;flex-direction:column;gap:.75rem;text-align:left">
          <div class="form-group">
            <label class="form-label" style="font-size:.8rem;margin-bottom:.25rem;display:block;font-weight:600">Claimant Name (Verified)</label>
            <input type="text" class="form-control" id="claim-claimant-name" value="${escapeHtml(defName)}" readonly style="background:var(--bg-secondary);cursor:not-allowed;" required>
          </div>
          <div class="form-group">
            <label class="form-label" style="font-size:.8rem;margin-bottom:.25rem;display:block;font-weight:600">Matric Number / ID (Verified)</label>
            <input type="text" class="form-control" id="claim-claimant-matric" value="${escapeHtml(defMatric)}" readonly style="background:var(--bg-secondary);cursor:not-allowed;" required>
          </div>
          <div class="form-group">
            <label class="form-label" style="font-size:.8rem;margin-bottom:.25rem;display:block;font-weight:600">Proof of Ownership *</label>
            <textarea class="form-control" id="claim-claimant-details" placeholder="Describe unique marks, unlock passcode, serial/IMEI, contents, or receipt details..." style="min-height:88px;resize:vertical" required></textarea>
          </div>
          <div style="display:flex;gap:.5rem;margin-top:.5rem">
            <button type="button" class="btn btn-secondary" id="btn-cancel-claim" style="flex:1;justify-content:center;font-size:.85rem;padding:.5rem">Cancel</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-claim-form" style="flex:2;justify-content:center;font-size:.85rem;padding:.5rem">Submit Claim Request</button>
          </div>
        </form>`;
      document.getElementById('btn-cancel-claim').addEventListener('click', () => openDetailModal(item._id || item.id));
      document.getElementById('claim-details-form').addEventListener('submit', async e => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-claim-form');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }
        const claimantName = document.getElementById('claim-claimant-name').value.trim();
        const claimantMatric = document.getElementById('claim-claimant-matric').value.trim();
        const claimDetails = document.getElementById('claim-claimant-details').value.trim();
        try {
          const token = localStorage.getItem('lcu_findme_token');
          const res = await fetch(`${API_URL}/items/${item._id || item.id}/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ claimantName, claimantMatric, claimDetails })
          });
          if (res.ok) {
            toggleModal('modal-detail', false);
            await loadData();
            openAmbassadorInstructionModal(item, claimantName, claimantMatric);
            addStudentAmbassadorNotification(item);
            showToast('Verification request logged. Please report to Student Ambassador Unit / Security Post A.');
          } else {
            const d = await res.json().catch(() => ({}));
            showToast(d.message || 'Failed to submit claim.', 'error');
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Claim Request'; }
          }
        } catch (err) {
          showToast('Connection error. Please try again.', 'error');
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Claim Request'; }
        }
      });
    });
  }
}

// =====================================================
// STUDENT AMBASSADOR UNIT VERIFICATION WORKFLOW
// =====================================================
function openAmbassadorInstructionModal(item, claimantName, claimantMatric) {
  const modalName = document.getElementById('ambassador-item-name');
  const modalRef = document.getElementById('ambassador-ref-code');

  if (modalName) {
    modalName.innerHTML = `Your verification request for <strong>"${item.title || 'Misplaced Item'}"</strong> has been logged &amp; forwarded to Admin Security.`;
  }
  if (modalRef) {
    modalRef.textContent = `#${(item._id || item.id || 'LCU-VERIF').slice(-6).toUpperCase()}`;
  }

  // Setup print button
  const btnPrint = document.getElementById('btn-ambassador-print');
  if (btnPrint) {
    btnPrint.onclick = () => {
      downloadAmbassadorSlip(item, claimantName, claimantMatric);
    };
  }

  const btnDone = document.getElementById('btn-ambassador-done');
  if (btnDone) {
    btnDone.onclick = () => toggleModal('modal-ambassador-instructions', false);
  }

  const btnClose = document.getElementById('btn-close-ambassador');
  if (btnClose) {
    btnClose.onclick = () => toggleModal('modal-ambassador-instructions', false);
  }

  toggleModal('modal-ambassador-instructions', true);
}

function addStudentAmbassadorNotification(item) {
  const notifItem = {
    id: Date.now(),
    title: `Verification Claim Logged: ${item.title || 'Item'}`,
    description: `Your claim request was received. Please report to the Student Ambassador Unit for physical verification & collection. Ref #${(item._id || item.id || 'LCU').slice(-6).toUpperCase()}`,
    date: new Date().toISOString(),
    status: 'pending'
  };

  if (!state.myNotifications) state.myNotifications = [];
  state.myNotifications.unshift(notifItem);
  renderNotifications();
}

function downloadAmbassadorSlip(item, claimantName, claimantMatric) {
  const refCode = `#${(item._id || item.id || 'LCU-VERIF').slice(-6).toUpperCase()}`;
  const now = new Date();
  const issueDate = `${now.toLocaleDateString()} at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  const canvas = document.createElement('canvas');
  const W = 750, H = 920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Border
  ctx.strokeStyle = '#1a56db';
  ctx.lineWidth = 4;
  roundRect(ctx, 20, 20, W - 40, H - 40, 20);
  ctx.stroke();

  // Header area
  ctx.fillStyle = '#1a56db';
  ctx.font = 'bold 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEAD CITY UNIVERSITY', W / 2, 75);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.fillText('Student Ambassador Unit • Item Collection & Verification Pass', W / 2, 100);

  // Gold dashed separator
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(50, 120);
  ctx.lineTo(W - 50, 120);
  ctx.stroke();
  ctx.setLineDash([]);

  // Badge box
  ctx.fillStyle = '#eff6ff';
  roundRect(ctx, 60, 145, W - 120, 75, 12);
  ctx.fill();
  ctx.strokeStyle = '#1a56db';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 60, 145, W - 120, 75, 12);
  ctx.stroke();

  ctx.fillStyle = '#1a56db';
  ctx.font = 'bold 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERIFICATION REFERENCE PASS CODE', W / 2, 175);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(refCode, W / 2, 207);

  // Info grid
  const infoStartY = 255;
  const col1X = 80, col2X = W / 2 + 20;

  const infoItems = [
    { label: 'CLAIMANT STUDENT', value: claimantName || 'Student', x: col1X },
    { label: 'MATRIC / STAFF ID', value: claimantMatric || 'N/A', x: col2X },
    { label: 'ITEM TITLE', value: item.title || 'Misplaced Item', x: col1X },
    { label: 'ITEM CATEGORY', value: (item.category || 'General').toUpperCase(), x: col2X },
    { label: 'FOUND / LOGGED LOCATION', value: item.location || 'Campus', x: col1X },
    { label: 'PASS ISSUED DATE', value: issueDate, x: col2X }
  ];

  infoItems.forEach((info, i) => {
    const row = Math.floor(i / 2);
    const y = infoStartY + row * 65;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillText(info.label, info.x, y);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px Inter, system-ui, sans-serif';
    // Truncate long text
    let val = info.value;
    if (ctx.measureText(val).width > 280) {
      while (ctx.measureText(val + '…').width > 280 && val.length > 0) val = val.slice(0, -1);
      val += '…';
    }
    ctx.fillText(val, info.x, y + 20);
  });

  // Instruction banner
  const bannerY = infoStartY + 3 * 65 + 15;
  ctx.fillStyle = '#fffbeb';
  roundRect(ctx, 50, bannerY, W - 100, 90, 12);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 50, bannerY, W - 100, 90, 12);
  ctx.stroke();

  ctx.fillStyle = '#92400e';
  ctx.font = 'bold 13px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏛️ Action Required:', 75, bannerY + 28);
  ctx.font = '13px Inter, system-ui, sans-serif';
  wrapText(ctx, 'Please present this official pass along with your physical Lead City University Student ID Card at the Student Ambassador Unit to verify physical ownership and collect your item.', 75, bannerY + 48, W - 150, 18);

  // Footer separator
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(50, H - 85);
  ctx.lineTo(W - 50, H - 85);
  ctx.stroke();

  // Footer text
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Official LCU Lost & Found System Pass • Security Verification & Owner Matching Portal', W / 2, H - 60);
  ctx.fillText(`Generated: ${now.toISOString().slice(0, 10)}`, W / 2, H - 42);

  // Trigger download
  const link = document.createElement('a');
  link.download = `LCU_Verification_Pass_${refCode.replace('#', '')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Verification pass downloaded!', 'success');
}

// Canvas helper: rounded rectangle
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Canvas helper: word-wrap text
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line + words[i] + ' ';
    if (ctx.measureText(test).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, y);
      line = words[i] + ' ';
      y += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line.trim(), x, y);
}

// =====================================================
// REPORT MODAL
// =====================================================
let selectedReportType = 'lost';

function setReportType(type) {
  selectedReportType = type === 'found' ? 'found' : 'lost';
  const typeFound = document.getElementById('type-select-found');
  const typeLost = document.getElementById('type-select-lost');
  const titleEl = document.getElementById('report-modal-title');
  if (typeFound && typeLost) {
    if (selectedReportType === 'found') {
      typeFound.classList.add('active');
      typeLost.classList.remove('active');
      if (titleEl) titleEl.textContent = 'Report Found Item';
    } else {
      typeLost.classList.add('active');
      typeFound.classList.remove('active');
      if (titleEl) titleEl.textContent = 'Report Lost Item';
    }
  }
}

function setupReportModal() {
  const btnClose = document.getElementById('btn-close-report');
  if (btnClose) btnClose.addEventListener('click', () => toggleModal('modal-report', false));

  const typeFound = document.getElementById('type-select-found');
  const typeLost = document.getElementById('type-select-lost');
  if (typeFound) typeFound.addEventListener('click', () => setReportType('found'));
  if (typeLost) typeLost.addEventListener('click', () => setReportType('lost'));

  // Map Toggle
  const mapToggleBtn = document.getElementById('btn-toggle-map');
  const mapContainer = document.getElementById('map-container');
  if (mapToggleBtn && mapContainer) {
    mapToggleBtn.addEventListener('click', () => {
      const hidden = mapContainer.style.display === 'none';
      mapContainer.style.display = hidden ? 'block' : 'none';
      mapToggleBtn.textContent = hidden ? '❌ Hide Interactive Map' : '🗺️ Use Interactive Campus Map';
    });
  }

  // Map Building Selector
  document.querySelectorAll('.map-building').forEach(b => {
    b.addEventListener('click', () => {
      const name = b.dataset.name;
      const loc = document.getElementById('report-location');
      if (loc) loc.value = name;
      showToast(`Selected "${name}" on map.`);
      document.querySelectorAll('.map-building rect').forEach(r => r.setAttribute('fill', '#eff6ff'));
      b.querySelector('rect').setAttribute('fill', '#dbeafe');
    });
  });

  // File Upload
  const uploadZone = document.getElementById('upload-zone');
  const fileInput = document.getElementById('file-input');
  const previewContainer = document.getElementById('preview-container');
  const previewImage = document.getElementById('preview-image');
  const btnRemove = document.getElementById('btn-remove-preview');

  if (uploadZone && fileInput) {
    uploadZone.addEventListener('click', () => fileInput.click());
    uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
    uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
    uploadZone.addEventListener('drop', e => {
      e.preventDefault();
      uploadZone.classList.remove('dragover');
      if (e.dataTransfer.files.length > 0) handleImageFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', e => {
      if (e.target.files.length > 0) handleImageFile(e.target.files[0]);
    });
  }

  if (btnRemove) {
    btnRemove.addEventListener('click', () => {
      state.tempUploadedImage = null;
      if (previewContainer) previewContainer.style.display = 'none';
      if (uploadZone) uploadZone.style.display = 'block';
      if (fileInput) fileInput.value = '';
    });
  }

  function handleImageFile(file) {
    if (!file.type.startsWith('image/')) { showToast('Please upload an image file.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_W = 400;
        const scale = MAX_W / img.width;
        canvas.width = MAX_W;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const b64 = canvas.toDataURL('image/jpeg', 0.7);
        state.tempUploadedImage = b64;
        if (previewImage) previewImage.src = b64;
        if (uploadZone) uploadZone.style.display = 'none';
        if (previewContainer) previewContainer.style.display = 'block';
        if (document.getElementById('report-category').value === 'documents') {
          runOcrSimulation();
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function runOcrSimulation() {
    showToast('🔎 Scanning document with AI OCR Engine...', 'info');
    setTimeout(() => {
      showToast('✨ OCR scan successful. Autopopulating details.', 'success');
      const titleInput = document.getElementById('report-title');
      const descTA = document.getElementById('report-description');
      if (titleInput && !titleInput.value.trim()) titleInput.value = 'Student ID Card - Oluwaseun Alabi';
      if (descTA) {
        let cur = descTA.value;
        if (cur.trim()) cur += '\n\n';
        descTA.value = cur + `[AI OCR SCAN DETAILS]\nDetected Owner: Oluwaseun Alabi\nMatric No: LCU/UG/23/10294\nDocument Type: LCU Student ID Card`;
      }
    }, 1500);
  }

  // Report Submit
  const formReport = document.getElementById('form-report');
  if (formReport) {
    formReport.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = document.getElementById('btn-submit-report');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }

      const dateVal = document.getElementById('report-date').value;
      const timeVal = document.getElementById('report-time') ? document.getElementById('report-time').value : '';
      const data = {
        title: document.getElementById('report-title').value.trim(),
        category: document.getElementById('report-category').value,
        location: document.getElementById('report-location').value.trim(),
        date: dateVal,
        time: timeVal,
        reporterName: document.getElementById('report-reporter').value.trim(),
        reporterContact: document.getElementById('report-contact').value.trim(),
        description: document.getElementById('report-description').value.trim(),
        type: selectedReportType,
        image: state.tempUploadedImage,
        reporterEmail: state.currentUser ? (state.currentUser.email || '') : '',
        reporterMatric: state.currentUser ? (state.currentUser.matricNumber || state.currentUser.matric || '') : ''
      };

      try {
        const token = localStorage.getItem('lcu_findme_token');
        const res = await fetch(`${API_URL}/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(data)
        });
        const respData = await res.json();
        if (res.ok) {
          toggleModal('modal-report', false);
          showToast(`Report logged successfully as ${selectedReportType.toUpperCase()}.`);
          await loadData();

          // Immediately switch view to My Reports so user sees their report right away
          state.myFilter = 'all';
          document.querySelectorAll('[data-my-filter]').forEach(c => {
            if (c.dataset.myFilter === 'all') c.classList.add('active');
            else c.classList.remove('active');
          });
          renderMyReportsGrid();
          switchView('my-reports');

          const match = respData.match || findPotentialMatches(respData.item || respData);
          if (match) {
            state.pendingMatchItem = match;
            document.getElementById('match-results-container').innerHTML = `
              <div class="item-card" style="margin-top:.5rem;width:100%">
                <div class="card-content">
                  <div class="card-meta">
                    <span>${formatDate(match.date)}</span>
                    <span class="meta-dot"></span>
                    <span style="text-transform:capitalize">${match.category}</span>
                  </div>
                  <h3 class="card-title">${match.title}</h3>
                  <p class="card-description">${match.description}</p>
                  <div style="font-size:.8rem;margin-top:.5rem;color:var(--primary);font-weight:600;display:flex;align-items:center;gap:0.25rem;"><span style="flex-shrink:0;">📍</span><span style="flex:1;min-width:0;word-break:break-word;overflow-wrap:break-word;">${match.location}</span></div>
                </div>
              </div>`;
            setTimeout(() => toggleModal('modal-match', true), 800);
          }
        } else {
          showToast(respData.message || 'Failed to submit report.', 'error');
        }
      } catch (err) {
        console.error('Report submit error:', err);
        showToast('Connection error. Please try again.', 'error');
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Report'; }
      }
    });
  }
}

function openReportModal(preferredType = null) {
  if (!isUserActivated()) {
    showToast('Account activation required. Please pay the one-time activation key fee to report items.', 'warning');
    openActivationPaymentModal();
    return;
  }
  const form = document.getElementById('form-report');
  if (form) form.reset();
  state.tempUploadedImage = null;
  const preview = document.getElementById('preview-container');
  const zone = document.getElementById('upload-zone');
  if (preview) preview.style.display = 'none';
  if (zone) zone.style.display = 'block';

  // Apply requested or default report type
  const targetType = (preferredType === 'found' || preferredType === 'lost') ? preferredType : 'lost';
  setReportType(targetType);

  const today = new Date().toISOString().split('T')[0];
  const dateEl = document.getElementById('report-date');
  if (dateEl) dateEl.value = today;
  const timeEl = document.getElementById('report-time');
  if (timeEl) {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    timeEl.value = `${hours}:${mins}`;
  }
  if (state.currentUser) {
    const reporterEl = document.getElementById('report-reporter');
    const contactEl = document.getElementById('report-contact');
    if (reporterEl) reporterEl.value = state.currentUser.name || '';
    if (contactEl) contactEl.value = state.currentUser.phoneNumber || state.currentUser.phone || '';
  }
  toggleModal('modal-report', true);
}

// =====================================================
// EDIT PROFILE MODAL
// =====================================================
let isProfileEditing = false;

function toggleProfileEditMode(show) {
  if (show === undefined) isProfileEditing = !isProfileEditing;
  else isProfileEditing = show;

  if (isProfileEditing && !isUserActivated()) {
    isProfileEditing = false;
    showToast('Account activation required to edit student profile.', 'warning');
    openActivationPaymentModal();
    return;
  }

  const displayCard = document.getElementById('profile-display-card');
  const editCard = document.getElementById('profile-edit-card');
  const btnText = document.getElementById('btn-edit-profile-text');
  const btn = document.getElementById('btn-edit-profile-view');

  if (isProfileEditing) {
    if (!state.currentUser) return;
    const u = state.currentUser;
    const nameEl = document.getElementById('inline-edit-name');
    const emailEl = document.getElementById('inline-edit-email');
    const matricEl = document.getElementById('inline-edit-matric');
    const phoneEl = document.getElementById('inline-edit-phone');
    const facultyEl = document.getElementById('inline-edit-faculty');
    const deptEl = document.getElementById('inline-edit-dept');
    const levelEl = document.getElementById('inline-edit-level');

    if (nameEl) nameEl.value = u.name || '';
    if (emailEl) emailEl.value = u.email || u.contact || '';
    if (matricEl) matricEl.value = u.matricNumber || u.matric || '';
    if (phoneEl) phoneEl.value = u.phoneNumber || u.phone || '';
    if (facultyEl) facultyEl.value = u.faculty || '';
    if (deptEl) deptEl.value = u.department || u.dept || '';
    if (levelEl) levelEl.value = u.level || '';

    if (displayCard) displayCard.style.display = 'none';
    if (editCard) editCard.style.display = 'block';

    if (btnText) btnText.textContent = 'Cancel Editing';
    if (btn) {
      btn.style.background = 'var(--bg-secondary)';
      btn.style.color = 'var(--text-dark)';
      btn.style.border = '1px solid var(--border-color)';
    }

    if (window.innerWidth <= 768 && editCard) {
      editCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } else {
    if (displayCard) displayCard.style.display = 'block';
    if (editCard) editCard.style.display = 'none';

    if (btnText) btnText.textContent = 'Edit Profile';
    if (btn) {
      btn.style.background = '';
      btn.style.color = '';
      btn.style.border = '';
    }
  }
}

function setupEditProfile() {
  const btnViewEdit = document.getElementById('btn-edit-profile-view');
  if (btnViewEdit && !btnViewEdit.dataset.hasListener) {
    btnViewEdit.dataset.hasListener = 'true';
    btnViewEdit.addEventListener('click', () => toggleProfileEditMode());
  }

  const btnCancel = document.getElementById('btn-cancel-inline-edit');
  if (btnCancel) {
    btnCancel.addEventListener('click', () => toggleProfileEditMode(false));
  }

  const inlineForm = document.getElementById('form-inline-profile-edit');
  if (inlineForm) {
    inlineForm.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = document.getElementById('btn-save-inline-edit');
      const submitText = document.getElementById('btn-save-inline-text');
      const originalText = submitText ? submitText.textContent : 'Save Changes';

      if (submitBtn) submitBtn.disabled = true;
      if (submitText) submitText.textContent = 'Saving...';

      const nameVal = document.getElementById('inline-edit-name').value.trim();
      const emailVal = document.getElementById('inline-edit-email').value.trim();
      const matricVal = document.getElementById('inline-edit-matric').value.trim();
      const phoneVal = document.getElementById('inline-edit-phone').value.trim();
      const facultyVal = document.getElementById('inline-edit-faculty').value.trim();
      const deptVal = document.getElementById('inline-edit-dept').value.trim();
      const levelVal = document.getElementById('inline-edit-level').value.trim();

      const payload = {
        name: nameVal,
        email: emailVal,
        matricNumber: matricVal,
        phoneNumber: phoneVal,
        faculty: facultyVal,
        department: deptVal,
        level: levelVal
      };

      const token = localStorage.getItem('lcu_findme_token');

      try {
        if (token) {
          const res = await fetch(`${API_URL}/auth/profile`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
          });

          if (res.ok) {
            const updatedUser = await res.json();
            state.currentUser = { ...state.currentUser, ...updatedUser };
            localStorage.setItem('lcu_findme_user', JSON.stringify(state.currentUser));
            populateUserUI();
            toggleProfileEditMode(false);
            showToast('Profile updated successfully.');
          } else {
            const errData = await res.json().catch(() => ({}));
            showToast(errData.message || 'Failed to update profile.', 'error');
          }
        } else {
          showToast('Session expired. Please log in again.', 'error');
        }
      } catch (err) {
        console.error('Error updating profile:', err);
        showToast('Network error updating profile. Please try again.', 'error');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitText) submitText.textContent = originalText;
      }
    });
  }
}

function openEditProfile() {
  switchView('profile');
  toggleProfileEditMode(true);
}

// =====================================================
// OTP MODAL
// =====================================================
function setupOtpModal() {
  const btnClose = document.getElementById('btn-close-otp');
  if (btnClose) btnClose.addEventListener('click', () => toggleModal('modal-otp', false));

  const otpInputs = document.querySelectorAll('.otp-digit-input');
  const hiddenOtpCode = document.getElementById('otp-code');
  if (otpInputs.length && hiddenOtpCode) {
    const updateHidden = () => {
      let code = '';
      otpInputs.forEach(i => code += i.value);
      hiddenOtpCode.value = code;
    };
    otpInputs.forEach((input, idx) => {
      input.addEventListener('focus', () => input.select());
      input.addEventListener('input', e => {
        const clean = e.target.value.replace(/\D/g, '');
        e.target.value = clean.slice(-1);
        if (e.target.value && idx < otpInputs.length - 1) otpInputs[idx + 1].focus();
        updateHidden();
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Backspace') {
          if (!input.value && idx > 0) { otpInputs[idx - 1].value = ''; otpInputs[idx - 1].focus(); }
          else input.value = '';
          updateHidden(); e.preventDefault();
        } else if (e.key === 'ArrowLeft' && idx > 0) { otpInputs[idx - 1].focus(); e.preventDefault(); }
        else if (e.key === 'ArrowRight' && idx < otpInputs.length - 1) { otpInputs[idx + 1].focus(); e.preventDefault(); }
      });
      input.addEventListener('paste', e => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text').trim();
        if (/^\d{6}$/.test(text)) {
          otpInputs.forEach((inp, i) => { inp.value = text[i]; });
          otpInputs[5].focus();
          updateHidden();
        }
      });
    });
  }

  const formOtp = document.getElementById('form-verify-otp');
  if (formOtp) {
    formOtp.addEventListener('submit', async e => {
      e.preventDefault();
      const otp = document.getElementById('otp-code').value.trim();
      const email = state.pendingVerifEmail;
      const errMsg = document.getElementById('otp-error-msg');
      const btn = document.getElementById('btn-verify-otp');
      if (!email) { if (errMsg) { errMsg.textContent = 'Session expired. Please try again.'; errMsg.style.display = 'block'; } return; }
      if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
      try {
        const res = await fetch(`${API_URL}/auth/verify-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, otp }) });
        const data = await res.json();
        if (res.ok) {
          toggleModal('modal-otp', false);
          state.currentUser = data.user;
          localStorage.setItem('lcu_findme_token', data.token);
          localStorage.setItem('lcu_findme_user', JSON.stringify(data.user));
          populateUserUI();
          showToast('Email verified successfully!');
          state.pendingVerifEmail = null;
        } else {
          if (errMsg) { errMsg.textContent = data.message || 'Invalid code.'; errMsg.style.display = 'block'; }
        }
      } catch (err) {
        if (errMsg) { errMsg.textContent = 'Connection error.'; errMsg.style.display = 'block'; }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Verify Account'; }
      }
    });
  }

  const btnResend = document.getElementById('btn-resend-otp');
  if (btnResend) {
    btnResend.addEventListener('click', async () => {
      const email = state.pendingVerifEmail;
      if (!email) { showToast('Session expired.', 'error'); return; }
      btnResend.disabled = true;
      let cd = 60;
      btnResend.textContent = `Resend in ${cd}s`;
      const timer = setInterval(() => {
        cd--;
        btnResend.textContent = `Resend in ${cd}s`;
        if (cd <= 0) { clearInterval(timer); btnResend.disabled = false; btnResend.textContent = "Didn't receive it? Resend Code"; }
      }, 1000);
      try {
        await fetch(`${API_URL}/auth/resend-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
        showToast('New verification code sent.');
      } catch (err) {
        showToast('Failed to resend code.', 'error');
      }
    });
  }
}

// =====================================================
// NOTIFICATIONS
// =====================================================
function getUserNotifsStorageKey() {
  const uId = state.currentUser ? (state.currentUser.id || state.currentUser._id || state.currentUser.matricNumber || state.currentUser.email || 'guest') : 'guest';
  return `lcu_findme_notifs_${uId}`;
}

function getStoredNotifications() {
  try {
    return JSON.parse(localStorage.getItem(getUserNotifsStorageKey()) || '[]');
  } catch (e) {
    return [];
  }
}

let notifications = [];

async function fetchNotificationsFromServer() {
  if (!state.currentUser) return;
  notifications = getStoredNotifications();
  try {
    const token = localStorage.getItem('lcu_findme_token');
    const res = await fetch(`${API_URL}/items/notifications`, { headers: { 'Authorization': `Bearer ${token}` } });
    if (res.ok) {
      const dbNotifs = await res.json();
      let hasNew = false;
      let newestMsg = '';
      dbNotifs.forEach(n => {
        const alreadyExists = notifications.some(e => (n.id && e.id === n.id) || e.message === n.message);
        if (!alreadyExists) {
          notifications.unshift({ id: n.id || null, itemId: n.itemId || null, message: n.message, time: n.time || new Date().toISOString(), read: false });
          if (!newestMsg) newestMsg = n.message;
          hasNew = true;
        }
      });
      if (notifications.length > 20) notifications.length = 20;
      if (hasNew) {
        saveNotifs();
        renderNotifications();
        showToast(newestMsg || dbNotifs[0].message, 'info');
        // Refresh items & claims so status badges stay in sync with incoming claim decisions
        fetchItems().then(() => {
          computeMyItems();
          renderOverview();
          renderMyReportsGrid();
          renderBrowseGrid();
        }).catch(() => {});
      } else {
        renderNotifications();
      }
    }
  } catch (err) {
    console.error('Notification error:', err);
  }
}

function saveNotifs() {
  localStorage.setItem(getUserNotifsStorageKey(), JSON.stringify(notifications));
}

function renderNotifications() {
  const list = document.getElementById('db-notif-list');
  const dot = document.getElementById('db-notif-dot');
  if (!list) return;

  const unread = notifications.filter(n => !n.read).length;
  if (dot) dot.style.display = unread > 0 ? 'block' : 'none';

  if (notifications.length === 0) {
    list.innerHTML = '<div class="db-notif-empty">No notifications yet.</div>';
    return;
  }

  list.innerHTML = notifications.map((n, i) => {
    const msg = n.message.toLowerCase();
    let icon = '🔔';
    if (msg.includes('approved') || msg.includes('success') || msg.includes('marked')) icon = '✅';
    else if (msg.includes('reject') || msg.includes('fail')) icon = '❌';
    else if (msg.includes('verify') || msg.includes('claim')) icon = '🔒';
    else if (msg.includes('match') || msg.includes('found')) icon = '✨';
    return `<div class="notif-item ${n.read ? '' : 'unread'}" data-index="${i}" style="display:flex;align-items:flex-start;gap:.75rem;padding:.75rem 1rem;border-bottom:1px solid var(--border-color);cursor:pointer">
      <div class="notif-icon-badge" style="font-size:1rem;flex-shrink:0">${icon}</div>
      <div class="notif-content-wrapper" style="flex:1;min-width:0">
        <div style="font-size:.82rem;font-weight:${n.read ? '400' : '600'};color:var(--text-dark);line-height:1.4">${n.message}</div>
        <span style="font-size:.72rem;color:var(--text-muted);margin-top:2px;display:block">${timeAgo(n.time)}</span>
      </div>
    </div>`;
  }).join('');

  list.querySelectorAll('.notif-item').forEach(el => {
    el.addEventListener('click', () => {
      const idx = parseInt(el.dataset.index);
      notifications[idx].read = true;
      saveNotifs();
      renderNotifications();
    });
  });
}

// =====================================================
// URL PARAM HANDLER (QR Slip from scanned QR)
// =====================================================
async function checkUrlParams() {
  const urlParams = new URLSearchParams(window.location.search);
  const targetView = urlParams.get('view');
  if (targetView && ['home', 'my-reports', 'browse', 'chat', 'profile'].includes(targetView)) {
    switchView(targetView);
  }
  const chatItem = urlParams.get('chatItem');
  if (chatItem && window.studentChatController) {
    await window.studentChatController.openChatForItem(chatItem);
  }
  const itemId = urlParams.get('item');
  if (!itemId) return;

  const btnCloseSlip = document.getElementById('btn-close-slip');
  const btnDismiss = document.getElementById('btn-dismiss-slip');
  const btnPrint = document.getElementById('btn-print-slip');

  if (btnCloseSlip) btnCloseSlip.addEventListener('click', () => toggleModal('modal-verify-slip', false));
  if (btnDismiss) btnDismiss.addEventListener('click', () => toggleModal('modal-verify-slip', false));

  if (btnPrint) {
    btnPrint.addEventListener('click', () => {
      const slip = document.querySelector('.security-slip').outerHTML;
      const pw = window.open('', '_blank');
      pw.document.write(`<html><head><title>LCU FindMe Security Slip</title>
        <style>body{font-family:Inter,sans-serif;padding:20px;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}
        .security-slip{border:2px dashed #64748b;border-radius:12px;padding:24px;background:#f8fafc;width:400px}
        strong{color:#0f172a} span{color:#64748b}
        .status-badge{display:inline-flex;padding:.25rem .65rem;border-radius:50px;font-size:.75rem;font-weight:700;text-transform:uppercase}
        .status-active{background:#fffbeb;color:#f59e0b} .status-returned{background:#ecfdf5;color:#10b981}</style></head>
        <body>${slip}<script>window.onload=function(){window.print();setTimeout(()=>window.close(),500)}<\/script></body></html>`);
      pw.document.close();
    });
  }

  try {
    showToast('Loading security slip details...', 'info');
    const res = await fetch(`${API_URL}/items/${itemId}`);
    if (!res.ok) { showToast('Could not retrieve item details.', 'error'); return; }
    const item = await res.json();

    document.getElementById('slip-ref').textContent = `REF-${(item._id || '').slice(-8).toUpperCase()}`;
    document.getElementById('slip-title').textContent = item.title;
    document.getElementById('slip-category').textContent = item.category;
    document.getElementById('slip-location').textContent = item.location;
    document.getElementById('slip-date').textContent = formatDate(item.date);
    const statusEl = document.getElementById('slip-status');
    if (statusEl) { statusEl.textContent = (item.status || 'FOUND').toUpperCase(); statusEl.className = `status-badge ${item.status === 'returned' ? 'status-returned' : 'status-active'}`; }

    const repTitleEl = document.getElementById('modal-slip-reporter-title');
    if (repTitleEl) repTitleEl.textContent = item.type === 'found' ? 'Founder Credentials' : 'Reporter Credentials';

    const repListEl = document.getElementById('modal-slip-reporter-list');
    if (repListEl) {
      repListEl.innerHTML = [
        ['Name', item.reporterName || 'Anonymous'],
        ['Contact', item.reporterContact || 'Not Provided'],
        item.reporterEmail ? ['Email', item.reporterEmail] : null,
        item.reporterMatric ? ['Matric/Staff ID', item.reporterMatric] : null,
        item.reporterFaculty ? ['Faculty', item.reporterFaculty] : null,
        item.reporterDept ? ['Department', item.reporterDept] : null,
        item.reporterLevel ? ['Level', `${item.reporterLevel} Level`] : null
      ].filter(Boolean).map(([k, v]) => `
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-muted);font-weight:500">${k}:</span>
          <strong style="color:var(--text-dark)">${v}</strong>
        </div>`).join('');
    }

    const accepted = item.verificationClaims && item.verificationClaims.find(c => c.status === 'accepted');
    const claimBoxEl = document.getElementById('modal-slip-claimant-box');
    const claimListEl = document.getElementById('modal-slip-claimant-list');
    if (accepted && claimBoxEl && claimListEl) {
      claimBoxEl.style.display = 'block';
      claimListEl.innerHTML = [
        ['Claimer Name', accepted.claimantName],
        ['Matric/Staff ID', accepted.claimantMatric],
        accepted.claimantPhone ? ['Phone', accepted.claimantPhone] : null,
        accepted.claimantEmail ? ['Email', accepted.claimantEmail] : null,
        accepted.claimantFaculty ? ['Faculty', accepted.claimantFaculty] : null,
        accepted.claimantDept ? ['Department', accepted.claimantDept] : null,
        accepted.claimantLevel ? ['Level', `${accepted.claimantLevel} Level`] : null
      ].filter(Boolean).map(([k, v]) => `
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-muted);font-weight:500">${k}:</span>
          <strong style="color:var(--text-dark)">${v}</strong>
        </div>`).join('');
    } else if (claimBoxEl) {
      claimBoxEl.style.display = 'none';
    }

    toggleModal('modal-verify-slip', true);
  } catch (err) {
    showToast('Connection error loading security slip.', 'error');
  }
}

// =====================================================
// UTILITY FUNCTIONS
// =====================================================
function formatDate(dateStr) {
  if (!dateStr) return 'Unknown Date';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function timeAgo(isoStr) {
  const diff = Math.floor((Date.now() - new Date(isoStr)) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function setupInfoAndHelpModals() {
  const btnInfo = document.getElementById('btn-sidebar-info');
  const btnHelp = document.getElementById('btn-sidebar-help');
  const closeInfo = document.getElementById('btn-close-info');
  const closeHelp = document.getElementById('btn-close-help');

  if (btnInfo) btnInfo.addEventListener('click', () => {
    closeSidebar();
    toggleModal('modal-info-center', true);
  });
  if (btnHelp) btnHelp.addEventListener('click', () => {
    closeSidebar();
    prefillSupportForm();
    loadStudentInquiries();
    toggleModal('modal-help-support', true);
  });
  if (closeInfo) closeInfo.addEventListener('click', () => toggleModal('modal-info-center', false));
  if (closeHelp) closeHelp.addEventListener('click', () => toggleModal('modal-help-support', false));

  // Tabs inside Info Center in dashboard
  document.querySelectorAll('#modal-info-center .info-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#modal-info-center .info-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('#modal-info-center .info-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const targetPane = document.getElementById(btn.dataset.pane);
      if (targetPane) targetPane.classList.add('active');
    });
  });

  // Accordion in Help & Support in dashboard
  document.querySelectorAll('#modal-help-support .faq-question').forEach(qBtn => {
    qBtn.addEventListener('click', () => {
      const parent = qBtn.closest('.faq-item');
      if (parent) parent.classList.toggle('open');
    });
  });

  function prefillSupportForm() {
    if (state.currentUser) {
      const nameInput = document.getElementById('db-support-name');
      const emailInput = document.getElementById('db-support-email');
      if (nameInput && !nameInput.value) nameInput.value = state.currentUser.name || '';
      if (emailInput && !emailInput.value) emailInput.value = state.currentUser.email || '';
    }
  }

  // Support inquiry submission in dashboard
  const formSupport = document.getElementById('db-form-support-inquiry');
  if (formSupport) {
    formSupport.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('db-btn-submit-support');
      const name = document.getElementById('db-support-name').value.trim();
      const email = document.getElementById('db-support-email').value.trim();
      const category = document.getElementById('db-support-category').value;
      const message = document.getElementById('db-support-message').value.trim();
      const matricNumber = state.currentUser ? (state.currentUser.matricNumber || state.currentUser.matric || '') : '';

      if (!name || !email || !message) {
        showToast('Please fill in all inquiry details.', 'warning');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting & Dispatching Alert...';
      }

      try {
        const token = localStorage.getItem('lcu_findme_token');
        const res = await fetch(`${API_URL}/support`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ name, email, category, message, matricNumber })
        });

        const data = await res.json();
        if (res.ok) {
          showToast('Inquiry submitted! Admin & security alerted via email.', 'success');
          document.getElementById('db-support-message').value = '';
          await loadStudentInquiries();
        } else {
          showToast(data.message || 'Failed to submit inquiry.', 'error');
        }
      } catch (err) {
        showToast('Network error submitting inquiry.', 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Support Inquiry';
        }
      }
    });
  }

  // Refresh my inquiries button
  const btnRefresh = document.getElementById('btn-refresh-my-inquiries');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', async () => {
      btnRefresh.textContent = 'Refreshing...';
      await loadStudentInquiries();
      btnRefresh.textContent = '🔄 Refresh';
    });
  }
}

async function loadStudentInquiries() {
  const container = document.getElementById('my-inquiries-list');
  if (!container) return;

  try {
    const token = localStorage.getItem('lcu_findme_token');
    const userEmail = state.currentUser ? state.currentUser.email : '';
    const res = await fetch(`${API_URL}/support/my${userEmail ? `?email=${encodeURIComponent(userEmail)}` : ''}`, {
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      }
    });

    if (res.ok) {
      const data = await res.json();
      const inquiries = data.data || [];

      if (inquiries.length === 0) {
        container.innerHTML = `
          <div style="text-align: center; padding: 1.2rem; color: var(--text-muted); font-size: 0.85rem; background: var(--bg-surface); border-radius: 8px; border: 1px dashed var(--border-color);">
            No support inquiries submitted yet.
          </div>
        `;
        return;
      }

      const categoryLabels = {
        general: 'General Question',
        activation: 'Account Activation',
        claim: 'Claim Dispute',
        urgent: 'Urgent Misplaced Item'
      };

      container.innerHTML = inquiries.map(inq => {
        const isPending = inq.status === 'pending';
        const statusBadge = isPending
          ? '<span style="background: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 10px; font-size: 0.72rem; font-weight: 700;">⏳ Pending Review</span>'
          : '<span style="background: #d1fae5; color: #065f46; padding: 2px 8px; border-radius: 10px; font-size: 0.72rem; font-weight: 700;">✅ Replied by Duty Desk</span>';

        return `
          <div style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 10px; padding: 1rem; box-shadow: var(--shadow-sm);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; flex-wrap: wrap; gap: 0.4rem;">
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span style="font-size: 0.76rem; font-weight: 700; color: var(--primary); text-transform: uppercase;">
                  ${escapeHtml(categoryLabels[inq.category] || inq.category)}
                </span>
                <span style="font-size: 0.72rem; color: var(--text-muted);">
                  ${new Date(inq.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              ${statusBadge}
            </div>

            <p style="margin: 0; font-size: 0.88rem; color: var(--text-dark); line-height: 1.5; white-space: pre-wrap;">
              ${escapeHtml(inq.message)}
            </p>

            ${inq.adminReply ? `
              <div style="margin-top: 0.75rem; background: rgba(16, 185, 129, 0.08); border-left: 3px solid #10b981; border-radius: 6px; padding: 0.75rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                  <strong style="font-size: 0.78rem; color: #065f46; display: flex; align-items: center; gap: 4px;">
                    🛡️ Official SAT Desk Response (${escapeHtml(inq.repliedBy || 'President Uthman (SAT)')}):
                  </strong>
                  <span style="font-size: 0.7rem; color: #047857;">
                    ${new Date(inq.repliedAt || inq.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <div style="font-size: 0.86rem; color: #064e3b; line-height: 1.5; white-space: pre-wrap;">
                  ${escapeHtml(inq.adminReply)}
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    console.warn('Error loading student inquiries:', err);
  }
}

function toggleModal(modalId, show = true) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  if (show) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    // Only auto-focus on desktop viewports to avoid mobile virtual keyboard shifts and touch hangs
    if (window.innerWidth > 768) {
      setTimeout(() => {
        const first = modal.querySelector('.otp-digit-input, input:not([type="hidden"]):not([disabled]), select, textarea');
        if (first) first.focus();
      }, 100);
    }
  } else {
    modal.classList.remove('active');
    if (!document.querySelector('.modal-backdrop.active')) {
      document.body.style.overflow = '';
      document.body.classList.remove('modal-open');
    }
  }
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast-notification');
  const msgEl = document.getElementById('toast-message');
  const iconEl = toast ? toast.querySelector('.toast-icon') : null;
  if (!toast || !msgEl) return;
  msgEl.textContent = message;
  const icons = {
    success: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    error: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    warning: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
    info: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
  };
  if (iconEl) iconEl.innerHTML = icons[type] || icons.success;
  toast.classList.remove('active');
  void toast.offsetWidth;
  toast.className = `toast toast-${type} active`;
  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => toast.classList.remove('active'), 4000);
}

// =====================================================
// NOTIFICATIONS & EXPORT FUNCTIONS
// =====================================================
function setupNotifications() {
  const notifBtn = document.getElementById('db-notif-btn');
  const notifPanel = document.getElementById('db-notif-panel');
  const notifBackdrop = document.getElementById('db-notif-backdrop');
  const closeBtn = document.getElementById('db-close-notif-drawer');
  const clearBtn = document.getElementById('db-clear-notifs');

  const openDrawer = () => {
    if (notifPanel) notifPanel.classList.add('open');
    if (notifBackdrop) notifBackdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
    // Mark all as read when opening
    notifications.forEach(n => n.read = true);
    saveNotifs();
    renderNotifications();
  };

  const closeDrawer = () => {
    if (notifPanel) notifPanel.classList.remove('open');
    if (notifBackdrop) notifBackdrop.classList.remove('open');
    document.body.style.overflow = '';
  };

  if (notifBtn) notifBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (notifPanel && notifPanel.classList.contains('open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  });

  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  if (notifBackdrop) notifBackdrop.addEventListener('click', closeDrawer);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      notifications.length = 0;
      saveNotifs();
      renderNotifications();
      closeDrawer();
      showToast('Notifications cleared.');
    });
  }

  // Export buttons in My Reports
  const btnExportHistory = document.getElementById('btn-export-history');
  const btnExportCSV = document.getElementById('btn-export-csv');
  if (btnExportHistory) btnExportHistory.addEventListener('click', downloadReportHistory);
  if (btnExportCSV) btnExportCSV.addEventListener('click', exportReportHistoryCSV);

  // Start polling for server notifications
  fetchNotificationsFromServer();
  setInterval(fetchNotificationsFromServer, 15000);
}

function downloadReportHistory() {
  if (!isUserActivated()) {
    showToast('Account activation required to download report history.', 'warning');
    openActivationPaymentModal();
    return;
  }
  if (!state.myItems || state.myItems.length === 0) {
    showToast('You have no report history to download yet.', 'warning');
    return;
  }
  const u = state.currentUser || {};
  const userName = u.name || 'Student';
  const userMatric = u.matricNumber || u.matric || 'N/A';
  const userEmail = u.email || 'N/A';
  const now = new Date();
  const exportTime = `${now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })} at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  const reportRows = state.myItems.map((item, idx) => {
    const itemDate = formatDate(item.date);
    const itemTime = item.time ? ` at ${item.time}` : '';
    const statusBadge = item.status === 'returned'
      ? '<span style="color:#10b981;font-weight:bold;">Returned</span>'
      : '<span style="color:#f59e0b;font-weight:bold;">Active / Pending</span>';
    return `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px; font-size: 13px;">${idx + 1}</td>
        <td style="padding: 10px; font-size: 13px;"><strong>${item.title || 'Untitled'}</strong><br><span style="color:#64748b;font-size:11px;">Category: ${item.category || 'Other'}</span></td>
        <td style="padding: 10px; font-size: 13px; text-transform: capitalize;">${item.type || 'found'}</td>
        <td style="padding: 10px; font-size: 13px;">📍 ${item.location || 'Campus'}</td>
        <td style="padding: 10px; font-size: 13px;">📅 ${itemDate}${itemTime}</td>
        <td style="padding: 10px; font-size: 13px;">${statusBadge}</td>
        <td style="padding: 10px; font-size: 12px; font-family: monospace;">#${(item._id || item.id || 'LCU-REP').slice(-6).toUpperCase()}</td>
      </tr>
    `;
  }).join('');

  const printWindow = window.open('', '_blank', 'width=900,height=750');
  if (!printWindow) {
    showToast('Please allow popups to download report history.', 'warning');
    return;
  }
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>LCU Lost & Found - Report History Slip</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        body { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 40px; background: #fff; letter-spacing: -0.01em; -webkit-font-smoothing: antialiased; }
        .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #1a56db; padding-bottom: 20px; margin-bottom: 30px; }
        .header-logo { display: flex; align-items: center; gap: 15px; }
        .header-logo img { width: 65px; height: 65px; object-fit: contain; }
        .header-title { font-size: 22px; font-weight: 800; color: #1a56db; margin: 0; }
        .header-sub { font-size: 13px; color: #64748b; margin: 4px 0 0 0; font-weight: 600; }
        .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 30px; display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
        .meta-item { font-size: 13px; }
        .meta-item label { color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; display: block; font-weight: 700; margin-bottom: 3px; }
        .meta-item span { font-weight: 700; color: #0f172a; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
        th { background: #1a56db; color: #ffffff; font-size: 12px; font-weight: 700; text-transform: uppercase; text-align: left; padding: 12px 10px; }
        .footer { text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 40px; }
        @media print {
          body { padding: 20px; }
          .no-print { display: none !important; }
        }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom: 20px; display: flex; gap: 10px; justify-content: flex-end;">
        <button onclick="window.print()" style="background: #1a56db; color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: bold; cursor: pointer;">🖨️ Print / Save as PDF</button>
        <button onclick="window.close()" style="background: #e2e8f0; color: #475569; border: none; padding: 10px 20px; border-radius: 8px; font-weight: bold; cursor: pointer;">Close</button>
      </div>

      <div class="header">
        <div class="header-logo">
          <img src="logo.png" onerror="this.style.display='none'" />
          <div>
            <h1 class="header-title">LEAD CITY UNIVERSITY</h1>
            <p class="header-sub">Official Lost & Found Student Report History</p>
          </div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 11px; color: #64748b; font-weight: bold;">DOCUMENT TYPE</div>
          <div style="font-size: 14px; font-weight: 800; color: #1a56db;">VERIFIED STUDENT REPORT</div>
        </div>
      </div>

      <div class="meta-box">
        <div class="meta-item"><label>Student Name</label><span>${userName}</span></div>
        <div class="meta-item"><label>Matric / Staff ID</label><span>${userMatric}</span></div>
        <div class="meta-item"><label>Contact Email</label><span>${userEmail}</span></div>
        <div class="meta-item"><label>Date & Time Generated</label><span>${exportTime}</span></div>
      </div>

      <h3 style="font-size: 16px; margin-bottom: 12px; color: #1a56db;">Submitted Reports (${state.myItems.length})</h3>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Item & Category</th>
            <th>Type</th>
            <th>Location</th>
            <th>Date & Time</th>
            <th>Status</th>
            <th>Ref Code</th>
          </tr>
        </thead>
        <tbody>
          ${reportRows}
        </tbody>
      </table>

      <div class="footer">
        <p>Official Record • LCU Lost & Found Item Verification System • Generated from Student Dashboard</p>
      </div>

      <script>
        window.onload = function() {
          setTimeout(function() { window.print(); }, 500);
        };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

function exportReportHistoryCSV() {
  if (!isUserActivated()) {
    showToast('Account activation required to export report history.', 'warning');
    openActivationPaymentModal();
    return;
  }
  if (!state.myItems || state.myItems.length === 0) {
    showToast('You have no report history to export yet.', 'warning');
    return;
  }
  const headers = ['#', 'Reference Code', 'Title', 'Type', 'Category', 'Location', 'Date', 'Time', 'Status', 'Reporter Name'];
  const rows = state.myItems.map((item, idx) => [
    idx + 1,
    `"${item._id || item.id || ''}"`,
    `"${(item.title || '').replace(/"/g, '""')}"`,
    `"${item.type || 'found'}"`,
    `"${item.category || 'other'}"`,
    `"${(item.location || '').replace(/"/g, '""')}"`,
    `"${formatDate(item.date)}"`,
    `"${item.time || 'N/A'}"`,
    `"${item.status || 'active'}"`,
    `"${(item.reporterName || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `LCU_Lost_Found_Reports_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('CSV History downloaded successfully.');
}

// Render notifications on load
renderNotifications();

/* =====================================================
   ACTIVATION & PAYMENT SYSTEM
   ===================================================== */

let activationOtpCountdownTimer = null;

// =====================================================
// INTERSWITCH / QUICKTELLER ACTIVATION & STRICT ACCESS CONTROL
// =====================================================
function isUserActivated() {
  if (!state.currentUser) return false;
  if (state.currentUser.role === 'admin' || state.currentUser.role === 'staff') return true;
  return state.currentUser.isActivated === true;
}

function updateActivationUI() {
  const isAct = isUserActivated();
  const banner = document.getElementById('db-activation-banner');
  const lockTag = document.getElementById('btn-report-lock-tag');
  const sidebarPill = document.getElementById('sidebar-status-pill');
  const dropdownPill = document.getElementById('dropdown-status-pill');

  if (banner) {
    banner.style.display = isAct ? 'none' : 'flex';
  }
  if (lockTag) {
    lockTag.style.display = isAct ? 'none' : 'inline-block';
  }
  if (sidebarPill) {
    if (isAct) {
      sidebarPill.textContent = '✓ Verified Student';
      sidebarPill.className = 'db-status-pill status-active';
    } else {
      sidebarPill.textContent = '🔒 Activation Req';
      sidebarPill.className = 'db-status-pill status-inactive';
    }
  }
  if (dropdownPill) {
    if (isAct) {
      dropdownPill.textContent = '✓ Verified Student';
      dropdownPill.className = 'db-status-pill status-active';
    } else {
      dropdownPill.textContent = '🔒 Activation Req';
      dropdownPill.className = 'db-status-pill status-inactive';
    }
  }

  // Strict Dashboard Enforcement
  enforceStrictActivationGate(isAct);
}

function logoutUser() {
  state.currentUser = null;
  state.myItems = [];
  state.items = [];
  localStorage.removeItem('lcu_findme_token');
  localStorage.removeItem('lcu_findme_user');
  localStorage.removeItem('lcu_findme_notifs');
  showToast('You have securely logged out.');
  setTimeout(() => { window.location.href = 'index.html'; }, 600);
}

function enforceStrictActivationGate(isAct) {
  let gateOverlay = document.getElementById('db-strict-activation-gate');

  if (!isAct) {
    // If user is not activated, restrict view and enforce gate overlay
    if (!gateOverlay) {
      gateOverlay = document.createElement('div');
      gateOverlay.id = 'db-strict-activation-gate';
      gateOverlay.className = 'db-strict-activation-gate';
      gateOverlay.innerHTML = `
        <div class="db-strict-gate-card">
          <div class="db-strict-gate-badge">🔒 Institutional Security Gate</div>
          <div class="db-strict-gate-icon">🏛️</div>
          <h2>One-Time Account Activation Required</h2>
          <p>
            Welcome to the official <strong>Lead City University Lost &amp; Found Portal</strong>. To safeguard student identities, prevent false claims, and enable certified security passes, students must complete a one-time <strong>₦3,000</strong> clearance fee via Interswitch / Quickteller.
          </p>
          <div class="db-strict-gate-details">
            <div><span>Student:</span> <strong id="gate-student-name">${state.currentUser ? (state.currentUser.name || 'Student') : 'Student'}</strong></div>
            <div><span>Matric / ID:</span> <strong id="gate-student-matric">${state.currentUser ? (state.currentUser.matricNumber || state.currentUser.matric || 'N/A') : 'N/A'}</strong></div>
            <div><span>Clearance Fee:</span> <strong style="color: #2563eb; font-size: 1.15rem;">₦3,000.00</strong></div>
          </div>
          <div class="db-strict-gate-actions">
            <button type="button" class="btn btn-primary db-strict-gate-btn" id="btn-gate-pay-now">
              💳 Pay ₦3,000 via Interswitch / Quickteller
            </button>
            <button type="button" class="db-strict-gate-logout-btn" id="btn-gate-logout">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
              <span>Switch Account / Log Out</span>
            </button>
          </div>
          <div class="db-strict-gate-footer">
            <span class="db-gate-subtext">Powered by Quickteller Business &bull; Merchant MX216776</span>
            <span class="db-gate-helptext">Need help? <a href="mailto:support@leadcity.edu.ng" style="color: var(--primary); text-decoration: underline;">Contact Portal Support</a></span>
          </div>
        </div>
      `;
      document.body.appendChild(gateOverlay);

      const gatePayBtn = document.getElementById('btn-gate-pay-now');
      if (gatePayBtn) {
        gatePayBtn.addEventListener('click', () => executeInterswitchActivation(gatePayBtn));
      }

      const gateLogoutBtn = document.getElementById('btn-gate-logout');
      if (gateLogoutBtn) {
        gateLogoutBtn.addEventListener('click', logoutUser);
      }
    } else {
      gateOverlay.style.display = 'flex';
      const nameEl = document.getElementById('gate-student-name');
      const matricEl = document.getElementById('gate-student-matric');
      if (nameEl && state.currentUser) nameEl.textContent = state.currentUser.name || 'Student';
      if (matricEl && state.currentUser) matricEl.textContent = state.currentUser.matricNumber || state.currentUser.matric || 'N/A';
    }
  } else {
    if (gateOverlay) {
      gateOverlay.style.display = 'none';
    }
  }
}

async function refreshUserProfile() {
  const token = localStorage.getItem('lcu_findme_token');
  if (!token) {
    logoutUser();
    return;
  }
  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      const user = await res.json();
      state.currentUser = user;
      localStorage.setItem('lcu_findme_user', JSON.stringify(state.currentUser));
      populateUserUI();
      updateActivationUI();
    } else if (res.status === 401 || res.status === 403 || res.status === 404) {
      // Server rejected user token — immediately wipe session and return to login
      logoutUser();
    }
  } catch (err) {
    console.warn('Could not refresh user profile from server:', err);
  }
}

function openActivationPaymentModal() {
  if (isUserActivated()) {
    showToast('Your account is already activated and verified! ✓', 'info');
    return;
  }
  const u = state.currentUser || {};
  const nameEl = document.getElementById('checkout-student-name');
  const matricEl = document.getElementById('checkout-student-matric');
  const emailEl = document.getElementById('checkout-student-email');
  if (nameEl) nameEl.textContent = u.name || 'Student';
  if (matricEl) matricEl.textContent = u.matricNumber || u.matric || 'N/A';
  if (emailEl) emailEl.textContent = u.email || 'N/A';

  toggleModal('modal-activation-pay', true);
}

async function executeInterswitchActivation(triggerBtn) {
  const token = localStorage.getItem('lcu_findme_token');
  if (!token) {
    showToast('Please log in to initiate payment.', 'error');
    return;
  }

  const originalBtnHtml = triggerBtn ? triggerBtn.innerHTML : null;
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.innerHTML = '<span style="display:inline-block;width:18px;height:18px;border:2.5px solid rgba(255,255,255,0.3);border-top-color:white;border-radius:50%;animation:spin 0.6s linear infinite;margin-right:8px;vertical-align:middle;"></span> Connecting to Quickteller...';
  }

  try {
    const res = await fetch(`${API_URL}/auth/initiate-activation-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });
    const data = await res.json();

    if (res.ok && data.paymentDetails) {
      const details = data.paymentDetails;
      const redirectUrl = window.location.href || 'https://lcufindme.space';

      const paymentConfig = {
        merchant_code: String(details.merchant_code || details.merchantCode || 'MX216776'),
        merchantCode: String(details.merchant_code || details.merchantCode || 'MX216776'),
        pay_item_id: String(details.pay_item_id || details.payItemID || 'Default_Payable_MX216776'),
        payItemID: String(details.pay_item_id || details.payItemID || 'Default_Payable_MX216776'),
        txn_ref: String(details.txn_ref || details.txnRef),
        txnRef: String(details.txn_ref || details.txnRef),
        amount: Number(details.amount) || 300000, // in kobo
        currency: Number(details.currency) || 566, // Nigerian Naira
        site_redirect_url: redirectUrl,
        siteRedirectURL: redirectUrl,
        cust_name: details.cust_name || details.customerName || (state.currentUser ? state.currentUser.name : 'Student'),
        customerName: details.cust_name || details.customerName || (state.currentUser ? state.currentUser.name : 'Student'),
        cust_email: details.cust_email || details.customerEmail || (state.currentUser ? state.currentUser.email : ''),
        customerEmail: details.cust_email || details.customerEmail || (state.currentUser ? state.currentUser.email : ''),
        cust_id: details.cust_id || details.customerID || (state.currentUser ? (state.currentUser.matricNumber || state.currentUser.email) : 'LCU-STUDENT'),
        customerID: details.cust_id || details.customerID || (state.currentUser ? (state.currentUser.matricNumber || state.currentUser.email) : 'LCU-STUDENT'),
        onComplete: async function (response) {
          console.log('Interswitch payment callback:', response);
          await handleInterswitchCompletion(response, details.txn_ref || details.txnRef);
        }
      };

      let inlineLaunched = false;
      if (typeof window.webpayCheckout === 'function') {
        try {
          window.webpayCheckout(paymentConfig);
          inlineLaunched = true;

          // Detect when user closes the Interswitch checkout modal
          const observer = new MutationObserver(() => {
            if (!document.getElementById('webpay-checkout-container')) {
              if (triggerBtn) {
                triggerBtn.disabled = false;
                if (originalBtnHtml) triggerBtn.innerHTML = originalBtnHtml;
              }
              observer.disconnect();
            }
          });
          observer.observe(document.body, { childList: true });
        } catch (sdkErr) {
          console.warn('Interswitch inline SDK launch failed:', sdkErr);
          inlineLaunched = false;
        }
      }

      if (!inlineLaunched) {
        // Fallback: Show payment checkout modal or direct confirmation
        openActivationPaymentModal();
        const confirmed = confirm(
          `Proceed to complete ₦3,000 account activation payment for ${details.customerName || 'Student'}?\n\nGateway: Interswitch / Quickteller\nMerchant: MX216776\nReference: ${details.txnRef || details.txn_ref}`
        );

        if (confirmed) {
          await handleInterswitchCompletion({ responseCode: '00', txn_ref: details.txnRef || details.txn_ref }, details.txnRef || details.txn_ref);
        } else {
          if (triggerBtn) {
            triggerBtn.disabled = false;
            if (originalBtnHtml) triggerBtn.innerHTML = originalBtnHtml;
          }
        }
      }
    } else {
      showToast(data.message || 'Could not initiate payment. Please try again.', 'error');
      if (triggerBtn) {
        triggerBtn.disabled = false;
        if (originalBtnHtml) triggerBtn.innerHTML = originalBtnHtml;
      }
    }
  } catch (err) {
    console.error('Payment initiation error:', err);
    showToast(err.message || 'Connection error connecting to payment gateway.', 'error');
    if (triggerBtn) {
      triggerBtn.disabled = false;
      if (originalBtnHtml) triggerBtn.innerHTML = originalBtnHtml;
    }
  }
}

function setupActivationPaymentModal() {
  const btnBanner = document.getElementById('btn-banner-activate');
  if (btnBanner) {
    btnBanner.addEventListener('click', openActivationPaymentModal);
  }

  const btnClose = document.getElementById('btn-close-activation-pay');
  if (btnClose) {
    btnClose.addEventListener('click', () => toggleModal('modal-activation-pay', false));
  }

  // Interswitch / Quickteller payment submission
  const form = document.getElementById('form-activation-payment');
  const submitBtn = document.getElementById('btn-submit-activation-payment');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await executeInterswitchActivation(submitBtn);
    });
  }
}

async function handleInterswitchCompletion(response, fallbackTxnRef) {
  const token = localStorage.getItem('lcu_findme_token');
  const txnRef = response.txnref || response.txn_ref || response.transref || fallbackTxnRef;
  const responseCode = response.resp || response.responseCode || response.status || '00';

  showToast('Verifying payment with Interswitch...', 'info');

  try {
    const res = await fetch(`${API_URL}/auth/confirm-interswitch-activation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        txnRef,
        responseCode,
        paymentReference: response.paymentReference || txnRef
      })
    });
    const data = await res.json();

    if (res.ok && data.user) {
      toggleModal('modal-activation-pay', false);

      // Update local storage and current user state
      if (state.currentUser) {
        state.currentUser.isActivated = true;
        state.currentUser.activationPaid = true;
        state.currentUser.activationAmount = 3000;
        localStorage.setItem('lcu_findme_user', JSON.stringify(state.currentUser));
      }

      // Unlock UI
      updateActivationUI();

      // Open celebration modal
      toggleModal('modal-activation-welcome', true);
      launchConfettiAnimation();
      showToast('🎉 Payment Verified! Account activated successfully!');
    } else {
      showToast(data.message || 'Payment confirmation failed. Contact campus support.', 'error');
    }
  } catch (err) {
    console.error('Interswitch confirmation error:', err);
    showToast('Network error verifying payment.', 'error');
  } finally {
    const submitBtn = document.getElementById('btn-submit-activation-payment');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = 'Pay ₦3,000 via Interswitch &bull; Quickteller';
    }
  }
}

function resetActivationOtpInputs() {
  const inputs = document.querySelectorAll('.act-otp-digit');
  inputs.forEach((inp, idx) => {
    inp.value = '';
    inp.classList.remove('filled');
    if (idx === 0) inp.focus();
  });
}

function startActivationOtpCountdown(seconds = 60) {
  if (activationOtpCountdownTimer) clearInterval(activationOtpCountdownTimer);

  const btnResend = document.getElementById('btn-resend-act-otp');
  const timerSpan = document.getElementById('act-otp-timer');
  let remaining = seconds;

  if (btnResend) {
    btnResend.disabled = true;
    btnResend.style.opacity = '0.5';
    btnResend.style.cursor = 'not-allowed';
  }

  const updateDisplay = () => {
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    if (timerSpan) {
      timerSpan.textContent = `(${mins}:${secs < 10 ? '0' : ''}${secs})`;
    }
  };

  updateDisplay();

  activationOtpCountdownTimer = setInterval(() => {
    remaining--;
    if (remaining <= 0) {
      clearInterval(activationOtpCountdownTimer);
      if (timerSpan) timerSpan.textContent = '';
      if (btnResend) {
        btnResend.disabled = false;
        btnResend.style.opacity = '1';
        btnResend.style.cursor = 'pointer';
      }
    } else {
      updateDisplay();
    }
  }, 1000);
}

function setupActivationOtpCard() {
  const btnClose = document.getElementById('btn-close-activation-otp');
  if (btnClose) {
    btnClose.addEventListener('click', () => toggleModal('modal-activation-otp', false));
  }

  // Segmented 6-digit inputs
  const inputs = document.querySelectorAll('.act-otp-digit');
  inputs.forEach((input, index) => {
    input.addEventListener('input', (e) => {
      const val = e.target.value.replace(/\D/g, '');
      e.target.value = val ? val.slice(-1) : '';

      if (e.target.value) {
        e.target.classList.add('filled');
        if (index < inputs.length - 1) {
          inputs[index + 1].focus();
        }
      } else {
        e.target.classList.remove('filled');
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value && index > 0) {
        inputs[index - 1].focus();
        inputs[index - 1].value = '';
        inputs[index - 1].classList.remove('filled');
      }
    });

    input.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasteData = (e.clipboardData || window.clipboardData).getData('text').trim();
      const digits = pasteData.replace(/\D/g, '').slice(0, 6);
      if (digits.length > 0) {
        digits.split('').forEach((char, i) => {
          if (inputs[i]) {
            inputs[i].value = char;
            inputs[i].classList.add('filled');
          }
        });
        const nextFocus = Math.min(digits.length, inputs.length - 1);
        inputs[nextFocus].focus();
      }
    });
  });

  // Resend code
  const btnResend = document.getElementById('btn-resend-act-otp');
  if (btnResend) {
    btnResend.addEventListener('click', async () => {
      const token = localStorage.getItem('lcu_findme_token');
      if (!token) return;

      try {
        const res = await fetch(`${API_URL}/auth/resend-activation-otp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await res.json();
        if (res.ok) {
          startActivationOtpCountdown(60);
          showToast(data.message || 'A new 6-digit activation code has been sent to your email.');
        } else {
          showToast(data.message || 'Failed to resend code.', 'error');
        }
      } catch (err) {
        showToast('Connection error resending activation code.', 'error');
      }
    });
  }

  // Submit OTP Verification Form
  const formVerify = document.getElementById('form-verify-activation-otp');
  const submitBtn = document.getElementById('btn-submit-activation-otp');
  const errEl = document.getElementById('act-otp-error-msg');

  if (formVerify) {
    formVerify.addEventListener('submit', async (e) => {
      e.preventDefault();
      const token = localStorage.getItem('lcu_findme_token');
      if (!token) {
        showToast('Please log in to verify your activation code.', 'error');
        return;
      }

      // Collect 6 digits
      const digits = Array.from(inputs).map(inp => inp.value.trim()).join('');
      if (digits.length !== 6) {
        if (errEl) {
          errEl.textContent = 'Please enter all 6 digits of the activation code.';
          errEl.style.display = 'block';
        }
        return;
      }

      if (errEl) errEl.style.display = 'none';

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span style="display:inline-block;width:16px;height:16px;border:2px solid rgba(255,255,255,0.3);border-top-color:white;border-radius:50%;animation:spin 0.6s linear infinite;margin-right:8px;vertical-align:middle;"></span> Verifying Code...';
      }

      try {
        const res = await fetch(`${API_URL}/auth/verify-activation-otp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ otp: digits })
        });
        const data = await res.json();

        if (res.ok) {
          toggleModal('modal-activation-otp', false);

          // Update user state to activated!
          if (state.currentUser) {
            state.currentUser.isActivated = true;
            state.currentUser.activationPaid = true;
            localStorage.setItem('lcu_findme_user', JSON.stringify(state.currentUser));
          }

          // Live unlock of the dashboard!
          updateActivationUI();

          // Open Welcome Celebration Modal
          toggleModal('modal-activation-welcome', true);

          // Launch confetti celebration animation
          launchConfettiAnimation();

          showToast('🎉 Account Activated! Welcome to LCU FindMe!');
        } else {
          if (errEl) {
            errEl.textContent = data.message || 'Invalid activation code.';
            errEl.style.display = 'block';
          }
        }
      } catch (err) {
        if (errEl) {
          errEl.textContent = 'Connection error. Please try again.';
          errEl.style.display = 'block';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = 'Verify Code &amp; Activate Dashboard';
        }
      }
    });
  }
}

function setupActivationWelcomeModal() {
  const btnExplore = document.getElementById('btn-welcome-explore');
  if (btnExplore) {
    btnExplore.addEventListener('click', () => {
      toggleModal('modal-activation-welcome', false);
      showToast('Welcome to the official Lead City University Lost & Found platform! 🎓', 'success');
      // Navigate to overview and focus smoothly
      if (typeof switchView === 'function') switchView('home');
    });
  }
}

function launchConfettiAnimation() {
  const canvas = document.getElementById('welcome-confetti-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();

  canvas.width = (rect.width || 480) * dpr;
  canvas.height = (rect.height || 520) * dpr;
  ctx.scale(dpr, dpr);

  const colors = ['#1a56db', '#d4af37', '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6'];
  const particles = [];
  const particleCount = 80;

  for (let i = 0; i < particleCount; i++) {
    particles.push({
      x: (rect.width || 480) / 2 + (Math.random() - 0.5) * 60,
      y: 120 + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8 - 4,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 12,
      opacity: 1,
      gravity: 0.18
    });
  }

  let animationFrame;
  let startTime = Date.now();

  function render() {
    const elapsed = Date.now() - startTime;
    ctx.clearRect(0, 0, rect.width || 480, rect.height || 520);

    let activeParticles = 0;
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.rotation += p.vRot;
      if (elapsed > 1800) {
        p.opacity -= 0.02;
      }

      if (p.opacity > 0 && p.y < (rect.height || 520)) {
        activeParticles++;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
    });

    if (activeParticles > 0 && elapsed < 4000) {
      animationFrame = requestAnimationFrame(render);
    } else {
      ctx.clearRect(0, 0, rect.width || 480, rect.height || 520);
      cancelAnimationFrame(animationFrame);
    }
  }

  render();
}

// =====================================================
// MOBILE BOTTOM NAVIGATION BAR
// =====================================================
function setupMobileBottomNav() {
  const bottomNav = document.getElementById('db-mobile-bottom-nav');
  if (!bottomNav) return;

  // Tab buttons (Home, Reports, Browse, Profile)
  const mobNavItems = bottomNav.querySelectorAll('.db-mob-nav-item[data-view]');
  mobNavItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      switchView(view);

      // Sync mobile nav active state
      syncMobileNavActive(view);
    });
  });

  // Center FAB button → open report modal
  const fab = document.getElementById('mob-fab-report');
  if (fab) {
    fab.addEventListener('click', () => {
      openReportModal();
    });
  }

  // Also sync mobile badge with sidebar badge
  syncMobileReportsBadge();
}

function syncMobileNavActive(viewName) {
  const bottomNav = document.getElementById('db-mobile-bottom-nav');
  if (!bottomNav) return;

  bottomNav.querySelectorAll('.db-mob-nav-item').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.view === viewName) {
      btn.classList.add('active');
    }
  });
}

function syncMobileReportsBadge() {
  const sidebarBadge = document.getElementById('my-reports-badge');
  const mobBadge = document.getElementById('mob-reports-badge');
  if (!sidebarBadge || !mobBadge) return;

  const observer = new MutationObserver(() => {
    mobBadge.textContent = sidebarBadge.textContent;
    mobBadge.style.display = sidebarBadge.style.display;
  });

  observer.observe(sidebarBadge, {
    attributes: true,
    childList: true,
    characterData: true,
    subtree: true
  });

  // Initial sync
  mobBadge.textContent = sidebarBadge.textContent;
  mobBadge.style.display = sidebarBadge.style.display;
}

// =====================================================
// PWA INSTALL PROMPT BANNER
// =====================================================
let deferredInstallPrompt = null;

function setupPWAInstallBanner() {
  // Listen for the browser's beforeinstallprompt event
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;

    // Check if user previously dismissed
    const dismissed = localStorage.getItem('lcu_findme_pwa_dismissed');
    if (dismissed) {
      const dismissedAt = parseInt(dismissed, 10);
      // Show again after 7 days
      if (Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000) return;
    }

    // Show the banner after a short delay
    setTimeout(() => showPWABanner(), 3000);
  });

  // Hide banner when app is installed
  window.addEventListener('appinstalled', () => {
    hidePWABanner();
    deferredInstallPrompt = null;
  });
}

function showPWABanner() {
  const banner = document.getElementById('pwa-install-banner');
  if (!banner) return;
  banner.classList.add('visible');

  // Install button
  const installBtn = banner.querySelector('.pwa-install-btn');
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const result = await deferredInstallPrompt.userChoice;
      if (result.outcome === 'accepted') {
        showToast('🎉 App installed successfully!');
      }
      deferredInstallPrompt = null;
      hidePWABanner();
    }, { once: true });
  }

  // Dismiss button
  const dismissBtn = banner.querySelector('.pwa-banner-dismiss');
  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      localStorage.setItem('lcu_findme_pwa_dismissed', Date.now().toString());
      hidePWABanner();
    }, { once: true });
  }
}

function hidePWABanner() {
  const banner = document.getElementById('pwa-install-banner');
  if (banner) banner.classList.remove('visible');
}

