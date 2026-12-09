/* =====================================================
   LCU FindMe — Personal Report Ledger & Case Tracker
   Distinct owner-centric UI for Student & Staff "My Reports"
   (distinct from general Browse Listings gallery cards).
   ===================================================== */

(function () {
  'use strict';

  function esc(str) {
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

  function formatCaseRef(item) {
    const raw = String((item && (item._id || item.id)) || '').replace(/[^a-zA-Z0-9]/g, '');
    const tail = raw ? raw.slice(-6).toUpperCase() : '000000';
    return `LCU-${tail}`;
  }

  function computeProgress(item, claims) {
    const isReturned = item.status === 'returned';
    const isFound = item.type === 'found';
    const itemId = String(item._id || item.id || '');
    const myClaim = Array.isArray(claims)
      ? claims.find(c => String(c.itemId) === itemId)
      : null;
    const hasClaims = Boolean(myClaim) ||
      (item.claimsCount && item.claimsCount > 0) ||
      (Array.isArray(item.verificationClaims) && item.verificationClaims.length > 0);

    if (isFound) {
      if (isReturned) {
        return {
          percent: 100,
          tone: 'returned',
          stageLabel: 'Handover Completed & Returned',
          steps: ['Reported', 'In Custody', 'Verification', 'Returned'],
          activeIndex: 3
        };
      }
      if (hasClaims) {
        return {
          percent: 68,
          tone: 'found',
          stageLabel: 'Ownership Verification Under Review',
          steps: ['Reported', 'In Custody', 'Verification', 'Returned'],
          activeIndex: 2
        };
      }
      return {
        percent: 36,
        tone: 'found',
        stageLabel: 'Logged in Campus Recovery Custody',
        steps: ['Reported', 'In Custody', 'Verification', 'Returned'],
        activeIndex: 1
      };
    }

    if (isReturned) {
      return {
        percent: 100,
        tone: 'returned',
        stageLabel: 'Owner Reunited • Case Closed',
        steps: ['Reported', 'Matching', 'Returned'],
        activeIndex: 2
      };
    }
    return {
      percent: 50,
      tone: 'lost',
      stageLabel: 'Actively Matching Against Found Registry',
      steps: ['Reported', 'Matching', 'Returned'],
      activeIndex: 1
    };
  }

  function updateFilterCounts(selector, items) {
    if (!selector) return;
    const buttons = document.querySelectorAll(selector);
    if (!buttons.length) return;

    const allItems = Array.isArray(items) ? items : [];
    const counts = {
      all: allItems.length,
      found: allItems.filter(i => i.type === 'found' && i.status !== 'returned').length,
      lost: allItems.filter(i => i.type === 'lost' && i.status !== 'returned').length,
      returned: allItems.filter(i => i.status === 'returned').length
    };

    const labels = { all: 'All', found: 'Found', lost: 'Lost', returned: 'Returned' };
    buttons.forEach(btn => {
      const key = btn.dataset.myFilter || btn.dataset.staffMy;
      if (!key || !(key in counts)) return;
      btn.innerHTML = `${labels[key]} <span class="mr-chip-count">${counts[key]}</span>`;
    });
  }

  function renderSummaryStrip(containerId, items) {
    const el = containerId ? document.getElementById(containerId) : null;
    if (!el) return;
    const allItems = Array.isArray(items) ? items : [];
    const total = allItems.length;
    const foundActive = allItems.filter(i => i.type === 'found' && i.status !== 'returned').length;
    const lostActive = allItems.filter(i => i.type === 'lost' && i.status !== 'returned').length;
    const returned = allItems.filter(i => i.status === 'returned').length;

    el.innerHTML = `
      <div class="mr-summary-pill mr-tone-blue">
        <span class="mr-summary-bar" aria-hidden="true"></span>
        <div>
          <div class="mr-summary-num">${total}</div>
          <div class="mr-summary-lbl">Total Submissions</div>
        </div>
      </div>
      <div class="mr-summary-pill mr-tone-green">
        <span class="mr-summary-bar" aria-hidden="true"></span>
        <div>
          <div class="mr-summary-num">${foundActive}</div>
          <div class="mr-summary-lbl">Found Logged</div>
        </div>
      </div>
      <div class="mr-summary-pill mr-tone-amber">
        <span class="mr-summary-bar" aria-hidden="true"></span>
        <div>
          <div class="mr-summary-num">${lostActive}</div>
          <div class="mr-summary-lbl">Lost Searching</div>
        </div>
      </div>
      <div class="mr-summary-pill mr-tone-indigo">
        <span class="mr-summary-bar" aria-hidden="true"></span>
        <div>
          <div class="mr-summary-num">${returned}</div>
          <div class="mr-summary-lbl">Resolved / Returned</div>
        </div>
      </div>
    `;
  }

  function sortItems(items, sortMode) {
    const list = [...items];
    if (sortMode === 'oldest') {
      return list.sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt));
    }
    if (sortMode === 'active') {
      return list.sort((a, b) => {
        const aRet = a.status === 'returned' ? 1 : 0;
        const bRet = b.status === 'returned' ? 1 : 0;
        if (aRet !== bRet) return aRet - bRet;
        return new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt);
      });
    }
    return list.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  }

  function buildCaseCard(item, opts) {
    const itemId = item._id || item.id;
    const isReturned = item.status === 'returned';
    const isFound = item.type === 'found';
    const tone = isReturned ? 'returned' : (isFound ? 'found' : 'lost');
    const statusLabel = isReturned
      ? 'Returned'
      : (isFound ? 'Found Report' : 'Lost Report');

    const progress = computeProgress(item, opts.claims);
    const hasMatch = !isReturned && typeof opts.findMatch === 'function' && Boolean(opts.findMatch(item));
    const caseRef = formatCaseRef(item);
    const catIcon = (opts.categoryIcons && (opts.categoryIcons[item.category] || opts.categoryIcons.other)) || '';

    const thumbHtml = item.image && item.image.startsWith('data:image')
      ? `<img src="${item.image}" alt="${esc(item.title)}" loading="lazy">`
      : `<div class="mr-thumb-icon">${catIcon}</div>`;

    const card = document.createElement('article');
    card.className = `mr-case-card mr-case-${tone}`;
    card.setAttribute('data-id', itemId);

    const stepsHtml = progress.steps.map((step, idx) => {
      const stepCls = idx < progress.activeIndex || (isReturned && idx === progress.activeIndex)
        ? 'done'
        : (idx === progress.activeIndex ? 'current' : 'upcoming');
      return `<span class="mr-stage-dot ${stepCls}">${esc(step)}</span>`;
    }).join('');

    card.innerHTML = `
      <span class="mr-case-stripe" aria-hidden="true"></span>
      <div class="mr-case-thumb">${thumbHtml}</div>
      <div class="mr-case-body">
        <div class="mr-case-top">
          <span class="mr-case-ref">#${esc(caseRef)}</span>
          <span class="mr-status-pill mr-status-${tone}">${esc(statusLabel)}</span>
          ${hasMatch ? '<span class="mr-match-pill">✨ Match Found</span>' : ''}
          <span class="mr-case-meta">${esc(formatDate(item.date || item.createdAt))} · <span style="text-transform:capitalize;">${esc(item.category || 'other')}</span></span>
        </div>

        <h3 class="mr-case-title">${esc(item.title)}</h3>
        <p class="mr-case-desc">${esc(item.description || 'No additional description provided.')}</p>

        <div class="mr-case-details">
          <span class="mr-detail-tag">📍 ${esc(item.location || 'Lead City University Campus')}</span>
          ${item.time ? `<span class="mr-detail-tag">🕒 ${esc(item.time)}</span>` : ''}
        </div>

        <div class="mr-progress-wrap">
          <div class="mr-progress-head">
            <span class="mr-progress-stage">${esc(progress.stageLabel)}</span>
            <span class="mr-progress-pct">${progress.percent}%</span>
          </div>
          <div class="mr-progress-track">
            <div class="mr-progress-fill mr-fill-${tone}" style="width:${progress.percent}%"></div>
          </div>
          <div class="mr-stage-row">${stepsHtml}</div>
        </div>
      </div>

      <div class="mr-case-actions">
        <button type="button" class="btn btn-primary mr-btn-view">View Case</button>
        ${isFound ? `<a href="slip.html?item=${encodeURIComponent(itemId)}" class="btn btn-secondary mr-btn-slip">Security Slip</a>` : ''}
        <button type="button" class="btn mr-btn-delete" title="Delete this report">Delete</button>
      </div>
    `;

    const viewBtn = card.querySelector('.mr-btn-view');
    const slipBtn = card.querySelector('.mr-btn-slip');
    const delBtn = card.querySelector('.mr-btn-delete');

    if (viewBtn) {
      viewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        opts.onOpenItem?.(itemId);
      });
    }
    if (slipBtn) {
      slipBtn.addEventListener('click', (e) => e.stopPropagation());
    }
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        opts.onDeleteItem?.(item, delBtn);
      });
    }
    card.addEventListener('click', () => opts.onOpenItem?.(itemId));
    return card;
  }

  function render(opts) {
    const grid = opts && opts.grid;
    if (!grid) return;

    const allItems = Array.isArray(opts.items) ? opts.items : [];
    renderSummaryStrip(opts.summaryStripId, allItems);
    updateFilterCounts(opts.filterButtonsSelector, allItems);

    let filtered = [...allItems];
    const filter = opts.filter || 'all';
    if (filter === 'returned') {
      filtered = filtered.filter(i => i.status === 'returned');
    } else if (filter !== 'all') {
      filtered = filtered.filter(i => i.type === filter && i.status !== 'returned');
    }

    const q = String(opts.search || '').trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(i => {
        const ref = formatCaseRef(i).toLowerCase();
        return (
          ref.includes(q) ||
          (i.title && i.title.toLowerCase().includes(q)) ||
          (i.description && i.description.toLowerCase().includes(q)) ||
          (i.location && i.location.toLowerCase().includes(q)) ||
          (i.category && i.category.toLowerCase().includes(q))
        );
      });
    }

    filtered = sortItems(filtered, opts.sort || 'newest');

    grid.innerHTML = '';
    if (!filtered.length) {
      const emptyMsg = q
        ? `No personal submissions matched "${esc(opts.search)}".`
        : (filter !== 'all'
          ? `You don't have any ${esc(filter)} reports yet.`
          : `Reports you submit as a ${opts.portal === 'staff' ? 'staff member' : 'student'} appear here with live recovery tracking and reference numbers.`);

      grid.innerHTML = `
        <div class="mr-empty-state">
          <div class="mr-empty-icon">🗂️</div>
          <h3>${q ? 'No Matching Case Found' : 'Your Personal Report Ledger Is Empty'}</h3>
          <p>${emptyMsg}</p>
          ${!q ? '<button type="button" class="btn btn-primary mr-btn-create">➕ Log Your First Report</button>' : ''}
        </div>
      `;
      const createBtn = grid.querySelector('.mr-btn-create');
      if (createBtn && typeof opts.onCreateReport === 'function') {
        createBtn.addEventListener('click', opts.onCreateReport);
      }
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach(item => frag.appendChild(buildCaseCard(item, opts)));
    grid.appendChild(frag);
  }

  function getSkeletonMarkup(count = 2) {
    const row = `
      <div class="mr-case-card mr-skeleton-row" style="pointer-events:none;">
        <span class="mr-case-stripe" style="background:var(--border-color);" aria-hidden="true"></span>
        <div class="mr-case-thumb skeleton"></div>
        <div class="mr-case-body">
          <div class="skeleton" style="height:14px;width:45%;margin-bottom:0.5rem;"></div>
          <div class="skeleton" style="height:18px;width:72%;margin-bottom:0.45rem;"></div>
          <div class="skeleton" style="height:12px;width:88%;margin-bottom:0.7rem;"></div>
          <div class="skeleton" style="height:8px;width:100%;border-radius:999px;"></div>
        </div>
      </div>
    `;
    return row.repeat(count);
  }

  async function deleteReport({ apiUrl, item, button, onSuccess, onToast }) {
    if (!item) return;
    const itemId = item._id || item.id;
    const confirmed = window.confirm(
      `Are you sure you want to delete the report for "${item.title}"?\n\nThis action cannot be undone.`
    );
    if (!confirmed) return;

    const origText = button ? button.textContent : 'Delete';
    if (button) {
      button.disabled = true;
      button.textContent = '⏳ Deleting...';
    }

    try {
      const token = localStorage.getItem('lcu_findme_token');
      const res = await fetch(`${apiUrl}/items/${itemId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onToast?.('Report deleted successfully.', 'success');
        await onSuccess?.();
      } else {
        onToast?.(data.message || 'Failed to delete report.', 'error');
        if (button) {
          button.disabled = false;
          button.textContent = origText;
        }
      }
    } catch {
      onToast?.('Connection error. Please try again.', 'error');
      if (button) {
        button.disabled = false;
        button.textContent = origText;
      }
    }
  }

  window.LCUMyReports = {
    render,
    getSkeletonMarkup,
    deleteReport
  };
})();
