/* =====================================================
   LCU FindMe — Full Item Details Page (item.js)
   ===================================================== */

const API_URL = window.location.hostname === '127.0.0.1' ||
  window.location.hostname === 'localhost' ||
  window.location.protocol === 'file:'
  ? 'http://127.0.0.1:5000/api'
  : 'https://leadcitylostnfound.onrender.com/api';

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

function formatDateTime(dateStr) {
  if (!dateStr) return 'Unknown';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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

function toggleModal(modalId, show = true) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  if (show) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  } else {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  // Sync theme
  if (localStorage.getItem('lcu_findme_theme') === 'dark') {
    document.body.classList.add('dark-theme');
  }
  const themeBtn = document.getElementById('item-theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark-theme');
      localStorage.setItem('lcu_findme_theme', isDark ? 'dark' : 'light');
    });
  }

  const params = new URLSearchParams(window.location.search);
  const itemId = params.get('id');
  const fromView = params.get('from') || 'home';

  // Back button (routes cleanly to staff.html or dashboard.html)
  const backBtn = document.getElementById('btn-back-dashboard');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      const u = (() => { try { return JSON.parse(localStorage.getItem('lcu_findme_user') || 'null'); } catch { return null; } })();
      const dest = u && u.role === 'staff' ? 'staff.html' : 'dashboard.html';
      window.location.href = `${dest}?view=${encodeURIComponent(fromView)}`;
    });
  }

  // Copy direct link button
  const copyBtn = document.getElementById('btn-copy-link');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast('Direct item link copied to clipboard!');
      } catch {
        showToast('Copy this URL from your address bar to share.', 'info');
      }
    });
  }

  // Lightbox close
  const lightbox = document.getElementById('image-lightbox');
  if (lightbox) {
    lightbox.addEventListener('click', () => lightbox.classList.remove('active'));
  }

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem('lcu_findme_user') || 'null');
  } catch { currentUser = null; }
  const token = localStorage.getItem('lcu_findme_token');

  if (!token || !currentUser) {
    window.location.href = 'index.html?login=required';
    return;
  }

  if (currentUser.role === 'admin') {
    window.location.href = 'admin.html';
    return;
  }

  if (!itemId) {
    showError('No item ID provided in the URL.');
    return;
  }

  await loadItemPage(itemId, fromView, token, currentUser);
});

function showError(msg) {
  const loadEl = document.getElementById('item-loading-state');
  const errEl = document.getElementById('item-error-state');
  const errMsg = document.getElementById('item-error-message');
  if (loadEl) loadEl.style.display = 'none';
  if (errMsg) errMsg.textContent = msg;
  if (errEl) errEl.style.display = 'block';
}

function isUserActivated(user) {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'staff') return true;
  return user.isActivated === true;
}

async function loadItemPage(itemId, fromView, token, currentUser) {
  try {
    const [itemRes, allItemsRes, myClaimsRes, meRes] = await Promise.all([
      fetch(`${API_URL}/items/${encodeURIComponent(itemId)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }),
      fetch(`${API_URL}/items`),
      fetch(`${API_URL}/items/my-claims`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }),
      fetch(`${API_URL}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
    ]);

    if (meRes.ok) {
      currentUser = await meRes.json();
      localStorage.setItem('lcu_findme_user', JSON.stringify(currentUser));
    }

    if (!itemRes.ok) {
      showError('This item record could not be found or was deleted.');
      return;
    }

    const item = await itemRes.json();
    const allItems = allItemsRes.ok ? await allItemsRes.json() : [];
    const myClaimsData = myClaimsRes.ok ? await myClaimsRes.json() : { claims: [] };
    const myClaims = myClaimsData.claims || [];
    const myClaim = myClaims.find(c => String(c.itemId) === String(item._id || itemId))
      || (item.verificationClaims || []).find(c => c.claimDetails !== undefined)
      || null;

    renderFullItemPage(item, allItems, myClaim, currentUser, token, fromView);
  } catch (err) {
    console.error('Error loading full item page:', err);
    showError('Unable to connect to the server. Please check your connection and try again.');
  }
}

function findPotentialMatches(targetItem, allItems) {
  if (!targetItem || !targetItem.title || targetItem.status === 'returned') return [];
  const tokens = targetItem.title.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(t => t.length >= 3);
  if (!tokens.length) return [];
  const targetType = targetItem.type === 'lost' ? 'found' : 'lost';
  return allItems.filter(candidate => {
    if (String(candidate._id) === String(targetItem._id)) return false;
    if (candidate.status !== 'active' || candidate.type !== targetType || candidate.category !== targetItem.category) return false;
    const candTokens = (candidate.title || '').toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/);
    return tokens.some(t => candTokens.includes(t));
  }).slice(0, 3);
}

function renderFullItemPage(item, allItems, myClaim, currentUser, token, fromView) {
  const itemId = item._id || item.id;
  const refCode = `#${String(itemId).slice(-6).toUpperCase()}`;

  document.title = `${item.title} | LCU FindMe`;
  const topTitle = document.getElementById('topbar-item-title');
  const topRef = document.getElementById('topbar-item-ref');
  if (topTitle) topTitle.textContent = item.title;
  if (topRef) topRef.textContent = `REF ${refCode}`;

  const isOwner = (() => {
    if (!currentUser) return false;
    const uId = currentUser.id || currentUser._id ? String(currentUser.id || currentUser._id).trim() : '';
    const rId = item.reporterUserId ? String(item.reporterUserId).trim() : '';
    if (uId && rId && uId === rId) return true;
    const uEmail = (currentUser.email || '').trim().toLowerCase();
    const uMatric = (currentUser.matricNumber || currentUser.matric || '').trim().toLowerCase();
    const rEmail = (item.reporterEmail || '').trim().toLowerCase();
    const rMatric = (item.reporterMatric || '').trim().toLowerCase();
    if (uEmail && rEmail && uEmail === rEmail) return true;
    if (uMatric && rMatric && uMatric === rMatric) return true;
    if (!rEmail && !rMatric && (currentUser.name || '').trim().toLowerCase() === (item.reporterName || '').trim().toLowerCase()) return true;
    return false;
  })();

  const isReturned = item.status === 'returned';
  const isFound = item.type === 'found';
  const badgeText = isReturned ? 'Returned' : (isFound ? 'Found' : 'Lost');
  const badgeClass = isReturned ? 'badge-returned' : (isFound ? 'badge-found' : 'badge-lost');

  const potentialMatches = findPotentialMatches(item, allItems);
  const hasPhoto = item.image && item.image.startsWith('data:image');
  const mediaHtml = hasPhoto
    ? `<img src="${item.image}" alt="${escapeHtml(item.title)}" id="full-item-photo" title="Tap to zoom image">`
    : `<div class="placeholder-illustration" style="padding:3rem;">${categoryIcons[item.category] || categoryIcons.other}<div class="placeholder-text" style="font-size:1.05rem;margin-top:0.65rem;">${escapeHtml(item.category)}</div></div>`;

  // Timeline
  let timelineHTML = '';
  if (isFound) {
    const hasClaims = Boolean(myClaim) || (item.claimsCount && item.claimsCount > 0) || (item.verificationClaims && item.verificationClaims.length > 0);
    let step2 = isReturned ? 'completed' : (hasClaims ? 'completed' : 'active');
    let step3 = isReturned ? 'completed' : (hasClaims ? 'active' : '');
    let step4 = isReturned ? 'completed' : '';
    let pct = isReturned ? '100%' : (hasClaims ? '66%' : '33%');
    timelineHTML = `
      <div class="status-timeline" style="margin-bottom: 1.25rem;">
        <div class="timeline-progress-bar" style="width: ${pct}"></div>
        <div class="timeline-step completed"><div class="timeline-node">1</div><div class="timeline-label">Reported</div></div>
        <div class="timeline-step ${step2}"><div class="timeline-node">2</div><div class="timeline-label">In Custody</div></div>
        <div class="timeline-step ${step3}"><div class="timeline-node">3</div><div class="timeline-label">Verification</div></div>
        <div class="timeline-step ${step4}"><div class="timeline-node">4</div><div class="timeline-label">Returned</div></div>
      </div>`;
  } else {
    let step2 = isReturned ? 'completed' : 'active';
    let step3 = isReturned ? 'completed' : '';
    let pct = isReturned ? '100%' : '50%';
    timelineHTML = `
      <div class="status-timeline" style="margin-bottom: 1.25rem;">
        <div class="timeline-progress-bar" style="width: ${pct}"></div>
        <div class="timeline-step completed"><div class="timeline-node">1</div><div class="timeline-label">Reported</div></div>
        <div class="timeline-step ${step2}"><div class="timeline-node">2</div><div class="timeline-label">Matching</div></div>
        <div class="timeline-step ${step3}"><div class="timeline-node">3</div><div class="timeline-label">Returned</div></div>
      </div>`;
  }

  // Action / Verification Box
  let actionSection = '';
  if (isReturned) {
    actionSection = `<div class="verification-box claimed">
      <div class="verification-title">🎉 Item Successfully Returned</div>
      <p style="margin-bottom:${myClaim && myClaim.status === 'accepted' ? '0.85rem' : '0'};">This item has been verified by SAT Leadership and returned to its rightful owner.</p>
      ${myClaim && myClaim.status === 'accepted' ? `
        <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);padding:0.75rem;border-radius:var(--radius-sm);font-size:0.84rem;margin-bottom:0.85rem;">
          <div><strong>Claim Ref:</strong> <span style="font-family:monospace;">${refCode}</span></div>
          ${myClaim.adminNotes ? `<div style="margin-top:4px;"><strong>Officer Note:</strong> ${escapeHtml(myClaim.adminNotes)}</div>` : ''}
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-download-my-pass" style="flex:1;justify-content:center;font-size:0.84rem;">📥 Download Pass</button>
          <a href="slip.html?item=${encodeURIComponent(itemId)}" class="btn btn-primary" style="flex:1;justify-content:center;font-size:0.84rem;text-decoration:none;">📄 View Security Slip</a>
        </div>
      ` : ''}
    </div>`;
  } else if (isFound) {
    if (isOwner) {
      const pendingCnt = (item.verificationClaims || []).filter(c => c.status === 'pending' || !c.status).length;
      actionSection = `<div class="verification-box" style="border-color: rgba(37,99,235,0.25); background: var(--primary-light);">
        <div class="verification-title">🛡️ Your Found Item Report</div>
        <p style="font-size:0.88rem;margin-bottom:0.75rem;">You logged this found item. Please ensure it is deposited at the <strong>SAT Secretariat Desk / Student Ambassador Unit</strong> (President Uthman &amp; General Secretary &bull; 09037273454) for safekeeping and verification.</p>
        <div style="background:var(--bg-primary);padding:0.75rem;border-radius:var(--radius-sm);border:1px solid var(--border-color);font-size:0.84rem;">
          <strong>Active Ownership Claims:</strong> ${pendingCnt > 0 ? `<span style="color:#d97706;font-weight:700;">${pendingCnt} awaiting SAT review</span>` : 'No claims submitted yet'}
        </div>
      </div>`;
    } else if (myClaim && myClaim.status === 'pending') {
      actionSection = `<div class="verification-box" id="claim-verification-section" style="border-left:4px solid #f59e0b;">
        <div class="verification-title" style="color:#d97706;">⏳ Verification Claim Pending Review</div>
        <p style="font-size:0.88rem;margin-bottom:0.75rem;">Your ownership claim is currently being reviewed by <strong>President Uthman (SAT) &amp; General Secretary</strong>. Please bring your Student ID to the Student Ambassador Unit for physical confirmation.</p>
        <div style="background:var(--bg-tertiary);padding:0.85rem;border-radius:var(--radius-sm);font-size:0.84rem;margin-bottom:0.9rem;display:flex;flex-direction:column;gap:0.35rem;">
          <div><strong>Reference Pass Code:</strong> <span style="font-family:monospace;color:var(--primary);font-weight:800;">${refCode}</span></div>
          <div><strong>Submitted:</strong> ${formatDateTime(myClaim.claimDate)}</div>
          <div><strong>Your Proof:</strong> ${escapeHtml(myClaim.claimDetails)}</div>
        </div>
        <button type="button" class="btn btn-primary" id="btn-download-my-pass" style="width:100%;justify-content:center;">📥 Download Verification Pass</button>
      </div>`;
    } else if (myClaim && myClaim.status === 'accepted') {
      actionSection = `<div class="verification-box claimed" id="claim-verification-section">
        <div class="verification-title">✅ Ownership Verified by SAT Leadership</div>
        <p style="font-size:0.88rem;margin-bottom:0.75rem;">Your claim was approved! Present your LCU Student ID and Reference Code <strong>${refCode}</strong> at the SAT Secretariat / Student Ambassador Unit (<strong>09037273454</strong>).</p>
        ${myClaim.adminNotes ? `<div style="background:var(--bg-tertiary);padding:0.75rem;border-radius:var(--radius-sm);font-size:0.84rem;margin-bottom:0.9rem;"><strong>SAT Note:</strong> ${escapeHtml(myClaim.adminNotes)}</div>` : ''}
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-download-my-pass" style="flex:1;justify-content:center;font-size:0.84rem;">📥 Download Pass</button>
          <a href="slip.html?item=${encodeURIComponent(itemId)}" class="btn btn-primary" style="flex:1;justify-content:center;font-size:0.84rem;text-decoration:none;">📄 View Security Slip</a>
        </div>
      </div>`;
    } else if (myClaim && myClaim.status === 'declined') {
      actionSection = `<div class="verification-box" id="claim-verification-section" style="border-left:4px solid #ef4444;">
        <div class="verification-title" style="color:#dc2626;">❌ Previous Verification Claim Declined</div>
        <p style="font-size:0.86rem;margin-bottom:0.6rem;">Ownership could not be confirmed from your previous submission.${myClaim.adminNotes ? ` <strong>Reason:</strong> ${escapeHtml(myClaim.adminNotes)}` : ''}</p>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:0.9rem;">Provide stronger proof below (passcode, IMEI/serial, purchase receipt, or hidden features) to submit an updated request.</p>
        <button class="btn btn-primary" id="btn-start-claim" style="width:100%;justify-content:center;">Submit Updated Verification Proof</button>
      </div>`;
    } else {
      actionSection = `<div class="verification-box" id="claim-verification-section">
        <div class="verification-title">📍 Ownership Verification &amp; Claim</div>
        <p style="font-size:0.88rem;margin-bottom:0.75rem;">Submit proof of ownership below, then report to the <strong>Student Ambassador Unit / SAT Secretariat Desk</strong> (President Uthman &amp; General Secretary &bull; <strong>09037273454</strong>) with your Student ID.</p>
        <div style="background-color:var(--bg-tertiary);padding:0.75rem;border-radius:var(--radius-sm);border-left:3px solid var(--primary);margin-bottom:1rem;font-size:0.8rem;">
          <strong>Verification Desk Hours:</strong> 8:00 AM - 5:00 PM (Mon - Fri) &bull; SAT Line: 09037273454
        </div>
        <button class="btn btn-primary" id="btn-start-claim" style="width:100%;justify-content:center;">Verify &amp; Claim This Item</button>
      </div>`;
    }
  } else {
    actionSection = `<div class="verification-box" style="background-color:var(--primary-light);border-color:rgba(37,99,235,.2)">
      <div class="verification-title">🙋 Did you find this misplaced item?</div>
      <p style="font-size:0.88rem;margin-bottom:0.85rem;">If you found this item or have information about its whereabouts, please contact the owner below or drop it off at the <strong>SAT Secretariat Desk</strong> (09037273454).</p>
      <div style="background:var(--bg-primary);padding:1rem;border-radius:var(--radius-md);border:1px solid var(--border-color);display:flex;flex-direction:column;gap:0.45rem;">
        <div><span style="font-size:0.78rem;color:var(--text-muted);display:block;">Reporter</span><strong style="color:var(--secondary);font-size:0.95rem;">${escapeHtml(item.reporterName)}</strong></div>
        <div><span style="font-size:0.78rem;color:var(--text-muted);display:block;">Contact Phone / Details</span><strong style="font-family:monospace;color:var(--primary);font-size:0.95rem;">${escapeHtml(item.reporterContact)}</strong></div>
        ${item.reporterEmail ? `<div><span style="font-size:0.78rem;color:var(--text-muted);display:block;">Email</span><a href="mailto:${escapeHtml(item.reporterEmail)}" style="color:var(--primary);font-weight:600;font-size:0.86rem;">${escapeHtml(item.reporterEmail)}</a></div>` : ''}
      </div>
    </div>`;
  }

  const matchesSection = potentialMatches.length > 0 ? `
    <div class="item-panel-card" style="margin-top: 1.5rem; padding: 1.35rem;">
      <h3 style="margin: 0 0 0.35rem 0; font-size: 1.05rem; color: var(--secondary); display: flex; align-items: center; gap: 0.45rem;">
        ✨ Potential Campus Matches (${potentialMatches.length})
      </h3>
      <p style="margin: 0; font-size: 0.84rem; color: var(--text-muted);">Opposite-type listings in the same category matching keywords from this item.</p>
      <div class="item-matches-grid">
        ${potentialMatches.map(m => `
          <a href="item.html?id=${encodeURIComponent(m._id)}&from=${encodeURIComponent(fromView)}" style="text-decoration:none;color:inherit;background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:var(--radius-md);padding:1rem;display:flex;flex-direction:column;gap:0.35rem;transition:transform 0.2s ease;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:${m.type === 'found' ? '#10b981' : '#ef4444'};">${escapeHtml(m.type)}</span>
              <span style="font-size:0.74rem;color:var(--text-muted);">${formatDate(m.date)}</span>
            </div>
            <strong style="font-size:0.95rem;color:var(--secondary);">${escapeHtml(m.title)}</strong>
            <span style="font-size:0.8rem;color:var(--text-muted);">📍 ${escapeHtml(m.location)}</span>
          </a>
        `).join('')}
      </div>
    </div>
  ` : '';

  const container = document.getElementById('item-content-container');
  container.innerHTML = `
    <div class="item-detail-grid">
      <!-- Left Column: Full Visual + Description + Metadata -->
      <div class="item-panel-card">
        <div class="item-media-frame">
          <div class="item-badges-overlay">
            <span class="card-badge ${badgeClass}">${badgeText}</span>
            ${potentialMatches.length > 0 ? `<span class="card-badge badge-matched">✨ ${potentialMatches.length} Potential Match${potentialMatches.length > 1 ? 'es' : ''}</span>` : ''}
          </div>
          ${mediaHtml}
        </div>

        <div class="item-content-pad">
          <h2 class="item-hero-title">${escapeHtml(item.title)}</h2>
          <div class="item-chip-row">
            <span class="item-meta-pill">📦 ${escapeHtml(item.category || 'Other')}</span>
            <span class="item-meta-pill">🆔 Ref ${refCode}</span>
            <span class="item-meta-pill">📅 ${formatDate(item.date)}${item.time ? ` &bull; ${escapeHtml(item.time)}` : ''}</span>
          </div>

          <div class="item-desc-box">
            <div class="item-desc-label">Full Description &amp; Identifying Details</div>
            <p class="item-desc-text">${escapeHtml(item.description)}</p>
          </div>

          <div class="item-facts-grid">
            <div class="item-fact-tile">
              <div class="item-fact-label">Campus Location</div>
              <div class="item-fact-value">📍 ${escapeHtml(item.location)}</div>
            </div>
            <div class="item-fact-tile">
              <div class="item-fact-label">Date Logged</div>
              <div class="item-fact-value">🗓️ ${formatDateTime(item.createdAt || item.date)}</div>
            </div>
            <div class="item-fact-tile">
              <div class="item-fact-label">Reported By</div>
              <div class="item-fact-value">👤 ${escapeHtml(item.reporterName || 'Student')}</div>
            </div>
            <div class="item-fact-tile">
              <div class="item-fact-label">Faculty / Dept</div>
              <div class="item-fact-value">${escapeHtml([item.reporterFaculty, item.reporterDept, item.reporterLevel ? `${item.reporterLevel} Level` : ''].filter(Boolean).join(' • ') || 'Lead City University')}</div>
            </div>
          </div>

          ${isOwner ? `
            <div style="padding-top: 1rem; border-top: 1px solid var(--border-color); display: flex; gap: 0.75rem; flex-wrap: wrap;">
              <button type="button" class="btn" id="btn-delete-report" style="flex:1;justify-content:center;gap:0.5rem;background:var(--danger-bg,#fef2f2);color:var(--danger,#dc2626);border:1px solid rgba(220,38,38,0.25);font-weight:700;padding:0.75rem 1rem;border-radius:var(--radius-md);">
                🗑️ Delete This Report
              </button>
            </div>
          ` : `
            <div style="padding-top: 1rem; border-top: 1px solid var(--border-color); display: flex; gap: 0.75rem; flex-wrap: wrap;">
              <button type="button" class="btn btn-primary" id="btn-chat-with-poster" style="flex:1;justify-content:center;gap:0.5rem;padding:0.8rem 1rem;border-radius:var(--radius-md);font-weight:700;">
                💬 Chat with Poster (${escapeHtml(item.reporterName || 'User')})
              </button>
            </div>
          `}
        </div>
      </div>

      <!-- Right Column: Timeline, Verification & Claim, QR Tag -->
      <div class="item-side-stack">
        <div class="item-panel-card" style="padding: 1.35rem;">
          <h3 style="margin: 0 0 0.85rem 0; font-size: 1rem; color: var(--secondary);">Custody &amp; Recovery Progress</h3>
          ${timelineHTML}
          ${actionSection}
        </div>

        ${isFound ? `
          <div class="item-panel-card item-qr-card">
            <h3 style="margin: 0 0 0.25rem 0; font-size: 1rem; color: var(--secondary);">🔐 Security Verification QR Tag</h3>
            <p style="margin: 0; font-size: 0.82rem; color: var(--text-muted);">Scan or print this tag to verify custody records with SAT Leadership.</p>
            <div class="item-qr-preview">
              <canvas id="item-qr-canvas" style="width:110px;height:110px;border:1px solid #e2e8f0;border-radius:6px;flex-shrink:0;"></canvas>
              <div style="font-size:0.8rem;line-height:1.55;min-width:0;word-break:break-word;">
                <strong style="display:block;font-size:0.9rem;color:#0f172a;">${escapeHtml(item.title)}</strong>
                <div style="font-family:monospace;color:#475569;">ID: ${escapeHtml(itemId)}</div>
                <div style="color:#475569;">Loc: ${escapeHtml(item.location)}</div>
              </div>
            </div>
            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary" id="btn-print-qr-tag" style="flex:1;justify-content:center;font-size:0.84rem;">🖨️ Print QR Label</button>
              <a href="slip.html?item=${encodeURIComponent(itemId)}" class="btn btn-primary" style="flex:1;justify-content:center;font-size:0.84rem;text-decoration:none;">📄 Open Slip</a>
            </div>
          </div>
        ` : ''}
      </div>
    </div>
    ${matchesSection}
  `;

  document.getElementById('item-loading-state').style.display = 'none';
  container.style.display = 'block';

  // Lightbox click
  const photoEl = document.getElementById('full-item-photo');
  if (photoEl) {
    photoEl.addEventListener('click', () => {
      const lb = document.getElementById('image-lightbox');
      const lbImg = document.getElementById('lightbox-img');
      if (lb && lbImg) {
        lbImg.src = photoEl.src;
        lb.classList.add('active');
      }
    });
  }

  // Draw QR code if Found item
  const qrCanvas = document.getElementById('item-qr-canvas');
  if (qrCanvas && window.QRCode) {
    const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : 'https://lcufindme.space';
    const baseDir = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
    const slipUrl = `${origin}${baseDir}slip.html?item=${encodeURIComponent(itemId)}`;
    window.QRCode.draw(slipUrl, qrCanvas, { size: 110, margin: 4, color: '#0f172a' });
  }

  const btnPrintQR = document.getElementById('btn-print-qr-tag');
  if (btnPrintQR && qrCanvas) {
    btnPrintQR.addEventListener('click', () => {
      const qrImg = qrCanvas.toDataURL('image/png');
      const pw = window.open('', '_blank');
      if (!pw) { showToast('Please allow popups to print.', 'warning'); return; }
      pw.document.write(`<html><head><title>Print Security Bin Tag</title>
        <style>@page{size:A4 portrait;margin:15mm;}body{font-family:'Plus Jakarta Sans',sans-serif;display:flex;justify-content:center;align-items:center;min-height:90vh;margin:0;background:#fff;}
        #lbl{border:2px solid #0f172a;padding:1.5rem;border-radius:8px;color:#0f172a;width:380px;max-width:100%;}
        h2{font-size:1.25rem;border-bottom:2px solid #0f172a;padding-bottom:.5rem;margin:0 0 .75rem;display:flex;justify-content:space-between;}</style></head>
        <body><div id="lbl"><h2><span>LCU FindMe</span><span style="font-size:.85rem;font-weight:normal;align-self:center">SECURE LABEL</span></h2>
        <div style="display:flex;gap:1.5rem;align-items:center;">
        <img src="${qrImg}" style="width:120px;height:120px;border:1px solid #e2e8f0;border-radius:4px;flex-shrink:0;">
        <div style="font-size:.82rem;line-height:1.6;flex:1;min-width:0;word-break:break-word;">
        <div style="font-weight:bold;">${escapeHtml(item.title)}</div>
        <div style="word-break:break-all;">ID: <span style="font-family:monospace;font-weight:700">${escapeHtml(itemId)}</span></div>
        <div>Category: ${escapeHtml(item.category)}</div>
        <div>Location: ${escapeHtml(item.location)}</div>
        </div></div></div>
        <script>window.onafterprint=function(){window.close()};window.onload=function(){window.print();}<\/script></body></html>`);
      pw.document.close();
    });
  }

  // Download Pass for existing claim
  const btnPass = document.getElementById('btn-download-my-pass');
  if (btnPass && myClaim) {
    btnPass.addEventListener('click', () => {
      downloadAmbassadorSlip(item, myClaim.claimantName, myClaim.claimantMatric);
    });
  }

  // Chat with Poster button
  const btnChatPoster = document.getElementById('btn-chat-with-poster');
  if (btnChatPoster) {
    btnChatPoster.addEventListener('click', () => {
      const dest = currentUser && currentUser.role === 'staff' ? 'staff.html' : 'dashboard.html';
      window.location.href = `${dest}?view=chat&chatItem=${encodeURIComponent(itemId)}`;
    });
  }

  // Delete button
  const btnDelete = document.getElementById('btn-delete-report');
  if (btnDelete) {
    btnDelete.addEventListener('click', async () => {
      if (!confirm(`Are you sure you want to delete "${item.title}"?\n\nThis action cannot be undone.`)) return;
      btnDelete.disabled = true;
      btnDelete.textContent = '⏳ Deleting...';
      try {
        const res = await fetch(`${API_URL}/items/${encodeURIComponent(itemId)}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          showToast('Report deleted successfully.');
          const dest = currentUser && currentUser.role === 'staff' ? 'staff.html' : 'dashboard.html';
          setTimeout(() => { window.location.href = `${dest}?view=${encodeURIComponent(fromView)}`; }, 600);
        } else {
          showToast(data.message || 'Failed to delete report.', 'error');
          btnDelete.disabled = false;
          btnDelete.textContent = '🗑️ Delete This Report';
        }
      } catch {
        showToast('Connection error. Please try again.', 'error');
        btnDelete.disabled = false;
        btnDelete.textContent = '🗑️ Delete This Report';
      }
    });
  }

  // Start / Submit Claim
  const btnClaim = document.getElementById('btn-start-claim');
  if (btnClaim) {
    btnClaim.addEventListener('click', () => {
      if (!isUserActivated(currentUser)) {
        showToast('Account activation required before submitting claims.', 'warning');
        window.location.href = 'dashboard.html';
        return;
      }
      const section = document.getElementById('claim-verification-section');
      if (!section) return;
      const defName = currentUser.name || '';
      const defMatric = currentUser.matricNumber || currentUser.email || '';
      section.innerHTML = `
        <div class="verification-title" style="margin-bottom:0.45rem;">📍 Ownership Verification Form</div>
        <p style="font-size:0.82rem;margin-bottom:0.75rem;color:var(--text-muted);">Your verified identity is attached automatically. Provide confidential proof only the true owner would know.</p>
        <form id="claim-details-form" style="display:flex;flex-direction:column;gap:0.75rem;text-align:left;">
          <div class="form-group" style="margin:0;">
            <label class="form-label" style="font-size:0.8rem;font-weight:600;">Claimant Name (Verified)</label>
            <input type="text" class="form-control" id="claim-claimant-name" value="${escapeHtml(defName)}" readonly style="background:var(--bg-secondary);cursor:not-allowed;" required>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label" style="font-size:0.8rem;font-weight:600;">Matric Number / ID (Verified)</label>
            <input type="text" class="form-control" id="claim-claimant-matric" value="${escapeHtml(defMatric)}" readonly style="background:var(--bg-secondary);cursor:not-allowed;" required>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label" style="font-size:0.8rem;font-weight:600;">Proof of Ownership *</label>
            <textarea class="form-control" id="claim-claimant-details" placeholder="Describe unique marks, unlock passcode, serial/IMEI, contents, or receipt details..." style="min-height:92px;resize:vertical;" required></textarea>
          </div>
          <div style="display:flex;gap:0.5rem;margin-top:0.25rem;">
            <button type="button" class="btn btn-secondary" id="btn-cancel-claim" style="flex:1;justify-content:center;">Cancel</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-claim-form" style="flex:2;justify-content:center;">Submit Claim Request</button>
          </div>
        </form>`;

      document.getElementById('btn-cancel-claim').addEventListener('click', () => {
        loadItemPage(itemId, fromView, token, currentUser);
      });

      document.getElementById('claim-details-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-submit-claim-form');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';
        const claimantName = document.getElementById('claim-claimant-name').value.trim();
        const claimantMatric = document.getElementById('claim-claimant-matric').value.trim();
        const claimDetails = document.getElementById('claim-claimant-details').value.trim();

        try {
          const res = await fetch(`${API_URL}/items/${encodeURIComponent(itemId)}/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ claimantName, claimantMatric, claimDetails })
          });
          if (res.ok) {
            showToast('Verification request submitted to SAT Leadership!', 'success');
            await loadItemPage(itemId, fromView, token, currentUser);
            openAmbassadorInstructionModal(item, claimantName, claimantMatric);
          } else {
            const d = await res.json().catch(() => ({}));
            showToast(d.message || 'Failed to submit claim.', 'error');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Claim Request';
          }
        } catch {
          showToast('Connection error. Please try again.', 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Claim Request';
        }
      });
    });
  }
}

function openAmbassadorInstructionModal(item, claimantName, claimantMatric) {
  const modalName = document.getElementById('ambassador-item-name');
  const modalRef = document.getElementById('ambassador-ref-code');
  const refCode = `#${String(item._id || item.id || 'LCU-VERIF').slice(-6).toUpperCase()}`;

  if (modalName) {
    modalName.innerHTML = `Your verification request for <strong>"${escapeHtml(item.title || 'Item')}"</strong> has been logged &amp; forwarded to <strong>President Uthman (SAT) &amp; General Secretary</strong>.`;
  }
  if (modalRef) modalRef.textContent = refCode;

  const btnPrint = document.getElementById('btn-ambassador-print');
  if (btnPrint) btnPrint.onclick = () => downloadAmbassadorSlip(item, claimantName, claimantMatric);

  const btnDone = document.getElementById('btn-ambassador-done');
  if (btnDone) btnDone.onclick = () => toggleModal('modal-ambassador-instructions', false);

  const btnClose = document.getElementById('btn-close-ambassador');
  if (btnClose) btnClose.onclick = () => toggleModal('modal-ambassador-instructions', false);

  toggleModal('modal-ambassador-instructions', true);
}

function downloadAmbassadorSlip(item, claimantName, claimantMatric) {
  const refCode = `#${String(item._id || item.id || 'LCU-VERIF').slice(-6).toUpperCase()}`;
  const now = new Date();
  const issueDate = `${now.toLocaleDateString()} at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  const canvas = document.createElement('canvas');
  const W = 750, H = 920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1a56db';
  ctx.lineWidth = 4;
  roundRect(ctx, 20, 20, W - 40, H - 40, 20);
  ctx.stroke();

  ctx.fillStyle = '#1a56db';
  ctx.font = 'bold 26px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEAD CITY UNIVERSITY', W / 2, 75);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 13px Plus Jakarta Sans, sans-serif';
  ctx.fillText('Student Ambassador Unit & SAT Secretariat • Verification Pass', W / 2, 100);

  ctx.fillStyle = '#eff6ff';
  roundRect(ctx, 60, 145, W - 120, 75, 12);
  ctx.fill();
  ctx.strokeStyle = '#1a56db';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 60, 145, W - 120, 75, 12);
  ctx.stroke();

  ctx.fillStyle = '#1a56db';
  ctx.font = 'bold 11px Plus Jakarta Sans, sans-serif';
  ctx.fillText('VERIFICATION REFERENCE PASS CODE', W / 2, 175);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(refCode, W / 2, 207);

  const infoItems = [
    { label: 'CLAIMANT STUDENT', value: claimantName || 'Student', x: 80 },
    { label: 'MATRIC / STAFF ID', value: claimantMatric || 'N/A', x: W / 2 + 20 },
    { label: 'ITEM TITLE', value: item.title || 'Item', x: 80 },
    { label: 'ITEM CATEGORY', value: (item.category || 'General').toUpperCase(), x: W / 2 + 20 },
    { label: 'LOGGED LOCATION', value: item.location || 'Campus', x: 80 },
    { label: 'PASS ISSUED DATE', value: issueDate, x: W / 2 + 20 }
  ];

  infoItems.forEach((info, i) => {
    const y = 255 + Math.floor(i / 2) * 65;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 11px Plus Jakarta Sans, sans-serif';
    ctx.fillText(info.label, info.x, y);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px Plus Jakarta Sans, sans-serif';
    let val = String(info.value);
    if (ctx.measureText(val).width > 280) {
      while (ctx.measureText(val + '…').width > 280 && val.length > 0) val = val.slice(0, -1);
      val += '…';
    }
    ctx.fillText(val, info.x, y + 20);
  });

  const bannerY = 255 + 3 * 65 + 15;
  ctx.fillStyle = '#fffbeb';
  roundRect(ctx, 50, bannerY, W - 100, 95, 12);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 50, bannerY, W - 100, 95, 12);
  ctx.stroke();

  ctx.fillStyle = '#92400e';
  ctx.font = 'bold 13px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏛️ Action Required (SAT Office: 09037273454):', 75, bannerY + 28);
  ctx.font = '13px Plus Jakarta Sans, sans-serif';
  wrapText(ctx, 'Present this pass with your physical LCU Student ID at the Student Ambassador Unit / SAT Secretariat Desk (President Uthman & General Secretary) to collect your item.', 75, bannerY + 50, W - 150, 18);

  const link = document.createElement('a');
  link.download = `LCU_Verification_Pass_${refCode.replace('#', '')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Verification pass downloaded!', 'success');
}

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
