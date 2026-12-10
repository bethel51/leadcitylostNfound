/* =====================================================
   LCU FindMe — Standalone Report Page (report.js)
   Serves both Student Dashboard and Staff Workspace cleanly
   ===================================================== */

const API_URL = window.location.hostname === '127.0.0.1' ||
  window.location.hostname === 'localhost' ||
  window.location.protocol === 'file:'
  ? 'http://127.0.0.1:5000/api'
  : 'https://leadcitylostnfound.onrender.com/api';

const CAT_EMOJI = {
  electronics: '📱',
  documents: '📄',
  accessories: '🔑',
  books: '📚',
  clothing: '👕',
  other: '🎒'
};

let reportPageState = {
  user: null,
  portal: 'student',
  fromView: 'home',
  reportType: 'found',
  uploadedImage: null,
  matchItem: null
};

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast-notification');
  const msgEl = document.getElementById('toast-message');
  if (!toast || !msgEl) return;
  msgEl.textContent = message;
  toast.className = `toast toast-${type} active`;
  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => toast.classList.remove('active'), 4000);
}

function initTheme() {
  if (localStorage.getItem('lcu_findme_theme') === 'dark') {
    document.body.classList.add('dark-theme');
  }
  document.getElementById('report-theme-toggle')?.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-theme');
    localStorage.setItem('lcu_findme_theme', isDark ? 'dark' : 'light');
  });
}

function getReturnDestination(targetView = null) {
  const dest = reportPageState.portal === 'staff' ? 'staff.html' : 'dashboard.html';
  const view = targetView || reportPageState.fromView || 'home';
  return `${dest}?view=${encodeURIComponent(view)}`;
}

function isStudentActivated(u) {
  if (!u) return false;
  if (u.role === 'admin' || u.role === 'staff') return true;
  return u.isActivated === true;
}

function applyPortalBranding() {
  const isStaff = reportPageState.portal === 'staff';
  const badge = document.getElementById('report-portal-badge');
  const sub = document.getElementById('report-portal-subtitle');
  const backLabel = document.getElementById('report-back-label');
  const heading = document.getElementById('report-hero-heading');
  const desc = document.getElementById('report-hero-desc');
  const contactLabel = document.getElementById('srp-contact-label');
  const guideTitle = document.getElementById('guide-section-title');
  const guideList = document.getElementById('guide-list');
  const submitBtn = document.getElementById('btn-srp-submit');

  if (isStaff) {
    document.title = 'Log Staff Report | LCU FindMe';
    if (badge) {
      badge.textContent = '🏛️ Staff & Faculty Portal • Fee-Exempt';
      badge.classList.add('staff');
    }
    if (sub) sub.textContent = 'Staff & Faculty Custody Reporting Workspace';
    if (backLabel) backLabel.textContent = 'Back to Staff Workspace';
    if (heading) heading.textContent = 'Log Found or Lost Item (Staff)';
    if (desc) desc.textContent = 'Record items discovered in lecture halls, offices, or campus grounds under your faculty/department custody.';
    if (contactLabel) contactLabel.textContent = 'Office / Staff Contact Phone *';
    if (submitBtn) submitBtn.textContent = 'Submit Staff Report';
    if (guideTitle) guideTitle.textContent = 'Staff Custody Protocol';
    if (guideList) {
      guideList.innerHTML = `
        <li><span>🏛️</span><span><strong>Department Custody:</strong> Indicate if the item is held at your Staff/Faculty office or deposited at the <strong>SAT Office (Sports Complex, close to Senate Building)</strong>.</span></li>
        <li><span>✅</span><span><strong>Fee-Exempt Staff Access:</strong> Your staff report publishes immediately across Campus Directory with zero fees.</span></li>
        <li><span>💬</span><span><strong>Direct Student Chat:</strong> Verified students can message you directly from this listing once posted.</span></li>
      `;
    }
  } else {
    document.title = 'Report Item | LCU FindMe';
    if (badge) {
      badge.textContent = '🎓 Student Portal';
      badge.classList.remove('staff');
    }
    if (sub) sub.textContent = 'Student Lost & Found Reporting Workspace';
    if (backLabel) backLabel.textContent = 'Back to Dashboard';
    if (heading) heading.textContent = 'Report a Lost or Found Item';
    if (desc) desc.textContent = 'Fill out accurate item and location details so owners or SAT officers can quickly verify and reunite it.';
    if (contactLabel) contactLabel.textContent = 'Contact Email / Phone *';
    if (submitBtn) submitBtn.textContent = 'Submit Item Report';
  }
}

function setReportType(type) {
  reportPageState.reportType = type === 'lost' ? 'lost' : 'found';
  const btnFound = document.getElementById('st-type-found');
  const btnLost = document.getElementById('st-type-lost');
  const topTitle = document.getElementById('report-topbar-title');

  btnFound?.classList.toggle('active', reportPageState.reportType === 'found');
  btnLost?.classList.toggle('active', reportPageState.reportType === 'lost');

  if (topTitle) {
    topTitle.textContent = reportPageState.reportType === 'found' ? 'Report Found Item' : 'Report Lost Item';
  }
  updateLivePreview();
}

function updateLivePreview() {
  const titleVal = document.getElementById('srp-title')?.value.trim();
  const catVal = document.getElementById('srp-category')?.value || 'electronics';
  const locVal = document.getElementById('srp-location')?.value.trim();
  const dateVal = document.getElementById('srp-date')?.value;
  const descVal = document.getElementById('srp-description')?.value.trim();

  const badge = document.getElementById('prev-badge');
  if (badge) {
    const isFound = reportPageState.reportType === 'found';
    badge.textContent = isFound ? 'Found' : 'Lost';
    badge.className = `card-badge ${isFound ? 'badge-found' : 'badge-lost'}`;
  }

  const emojiEl = document.getElementById('prev-cat-emoji');
  const catLblEl = document.getElementById('prev-cat-label');
  const catMetaEl = document.getElementById('prev-cat-meta');
  if (emojiEl) emojiEl.textContent = CAT_EMOJI[catVal] || '📦';
  if (catLblEl) catLblEl.textContent = catVal;
  if (catMetaEl) catMetaEl.textContent = catVal;

  const dateEl = document.getElementById('prev-date');
  if (dateEl) {
    if (dateVal) {
      const d = new Date(dateVal + 'T12:00:00');
      dateEl.textContent = isNaN(d.getTime()) ? dateVal : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } else {
      dateEl.textContent = 'Today';
    }
  }

  const titleEl = document.getElementById('prev-title');
  const descEl = document.getElementById('prev-desc');
  const locEl = document.getElementById('prev-location');
  if (titleEl) titleEl.textContent = titleVal || 'Item Title Preview';
  if (descEl) descEl.textContent = descVal || 'Your item description will appear here as you type.';
  if (locEl) locEl.textContent = locVal || 'Campus Location';

  const mediaBox = document.getElementById('prev-media-box');
  if (mediaBox) {
    const existingImg = mediaBox.querySelector('img.prev-uploaded-img');
    if (reportPageState.uploadedImage) {
      if (existingImg) {
        existingImg.src = reportPageState.uploadedImage;
      } else {
        const img = document.createElement('img');
        img.src = reportPageState.uploadedImage;
        img.className = 'prev-uploaded-img';
        img.alt = 'Preview';
        mediaBox.appendChild(img);
      }
      if (emojiEl) emojiEl.style.display = 'none';
      if (catLblEl) catLblEl.style.display = 'none';
    } else {
      if (existingImg) existingImg.remove();
      if (emojiEl) emojiEl.style.display = 'block';
      if (catLblEl) catLblEl.style.display = 'block';
    }
  }
}

function handlePhotoFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please select a valid image file.', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_W = 540;
      const scale = Math.min(1, MAX_W / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

      const b64 = canvas.toDataURL('image/jpeg', 0.78);
      reportPageState.uploadedImage = b64;

      const prevWrap = document.getElementById('srp-preview-wrap');
      const prevImg = document.getElementById('srp-preview-img');
      const uploadZone = document.getElementById('srp-upload-zone');
      if (prevImg) prevImg.src = b64;
      if (prevWrap) prevWrap.style.display = 'block';
      if (uploadZone) uploadZone.style.display = 'none';

      updateLivePreview();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function clearDashboardSnapshots() {
  try {
    Object.keys(sessionStorage).forEach(k => {
      if (k.startsWith('lcu_findme_staff_snap_')) sessionStorage.removeItem(k);
    });
  } catch {}
}

function dismissPageLoaderAfterSplash(startTimestamp) {
  const loader = document.getElementById('report-page-loader');
  if (!loader) return Promise.resolve();
  const elapsed = Date.now() - startTimestamp;
  // Smooth sharp 1.5s total showcase (1260ms hold + 240ms fade-out), capped cleanly so it never hangs
  const waitMs = Math.max(0, 1260 - elapsed);
  return new Promise((resolve) => {
    setTimeout(() => {
      loader.classList.add('fade-out');
      setTimeout(() => {
        loader.style.display = 'none';
        resolve();
      }, 240);
    }, waitMs);
  });
}

function showReportSubmitLoader(subtitle) {
  const loader = document.getElementById('report-page-loader');
  if (!loader) return Promise.resolve();
  const subEl = document.getElementById('report-loader-sub');
  if (subEl) subEl.textContent = subtitle || 'Submitting Official Report';
  const fillEl = loader.querySelector('.report-loader-fill');
  if (fillEl) {
    fillEl.style.animation = 'none';
    void fillEl.offsetWidth;
    fillEl.style.animation = '';
  }
  loader.classList.remove('fade-out');
  loader.style.display = 'flex';
  return dismissPageLoaderAfterSplash(Date.now());
}

document.addEventListener('DOMContentLoaded', () => {
  const pageStartMs = Date.now();
  initTheme();

  const token = localStorage.getItem('lcu_findme_token');
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem('lcu_findme_user') || 'null');
  } catch { user = null; }

  if (!token || !user) {
    window.location.href = 'index.html?login=required';
    return;
  }

  if (user.role === 'admin') {
    window.location.href = 'admin.html';
    return;
  }

  reportPageState.user = user;

  const params = new URLSearchParams(window.location.search);
  const reqPortal = params.get('portal');
  reportPageState.portal = user.role === 'staff' ? 'staff' : (reqPortal === 'staff' ? 'staff' : 'student');
  reportPageState.fromView = params.get('from') || 'home';
  const reqType = params.get('type');
  const defaultType = (reqType === 'found' || reqType === 'lost')
    ? reqType
    : (reportPageState.portal === 'staff' ? 'found' : 'lost');

  const loaderSub = document.getElementById('report-loader-sub');
  if (loaderSub) {
    loaderSub.textContent = reportPageState.portal === 'staff'
      ? 'Staff & Faculty Reporting Desk'
      : 'Student Reporting Desk';
  }

  applyPortalBranding();

  // Back & cancel buttons
  const goBack = () => { window.location.href = getReturnDestination(); };
  document.getElementById('btn-report-back')?.addEventListener('click', goBack);
  document.getElementById('btn-srp-cancel')?.addEventListener('click', goBack);

  // Enforce student activation rule immediately
  if (reportPageState.portal === 'student' && !isStudentActivated(user)) {
    document.getElementById('report-activation-gate').style.display = 'block';
    dismissPageLoaderAfterSplash(pageStartMs);
    return;
  }

  document.getElementById('report-workspace').style.display = 'block';

  // Refresh user profile silently in background (never blocks the 1.5s splash or form render)
  fetch(`${API_URL}/auth/me`, {
    headers: { 'Authorization': `Bearer ${token}` }
  }).then(res => (res.ok ? res.json() : null)).then(fresh => {
    if (!fresh) return;
    user = fresh;
    reportPageState.user = fresh;
    localStorage.setItem('lcu_findme_user', JSON.stringify(fresh));
    if (reportPageState.portal === 'student' && !isStudentActivated(fresh)) {
      document.getElementById('report-workspace').style.display = 'none';
      document.getElementById('report-activation-gate').style.display = 'block';
    }
  }).catch(() => {});

  dismissPageLoaderAfterSplash(pageStartMs);

  // Prefill defaults
  const now = new Date();
  const dateInput = document.getElementById('srp-date');
  const timeInput = document.getElementById('srp-time');
  const reporterInput = document.getElementById('srp-reporter');
  const contactInput = document.getElementById('srp-contact');

  if (dateInput) dateInput.value = now.toISOString().split('T')[0];
  if (timeInput) {
    timeInput.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  if (reporterInput) reporterInput.value = user.name || '';
  if (contactInput) contactInput.value = user.phoneNumber || user.email || '';

  setReportType(defaultType);

  // Report Type buttons
  document.getElementById('st-type-found')?.addEventListener('click', () => setReportType('found'));
  document.getElementById('st-type-lost')?.addEventListener('click', () => setReportType('lost'));

  // Quick landmark pills
  document.querySelectorAll('#srp-landmark-pills .landmark-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('#srp-landmark-pills .landmark-pill').forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      const locInput = document.getElementById('srp-location');
      if (locInput) locInput.value = pill.dataset.loc;
      updateLivePreview();
    });
  });

  // Interactive Map toggle & building click
  const mapBtn = document.getElementById('btn-srp-toggle-map');
  const mapBox = document.getElementById('srp-map-container');
  mapBtn?.addEventListener('click', () => {
    const isHidden = mapBox.style.display === 'none';
    mapBox.style.display = isHidden ? 'block' : 'none';
    mapBtn.textContent = isHidden ? '✕ Hide Interactive Map' : '🗺️ Open Interactive Map';
  });

  document.querySelectorAll('#srp-campus-map .map-building').forEach(b => {
    b.addEventListener('click', () => {
      const locName = b.dataset.name;
      const locInput = document.getElementById('srp-location');
      if (locInput) locInput.value = locName;
      showToast(`Selected "${locName}"`);
      updateLivePreview();
    });
  });

  // Live preview inputs
  ['srp-title', 'srp-category', 'srp-location', 'srp-date', 'srp-description'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', updateLivePreview);
      el.addEventListener('change', updateLivePreview);
    }
  });

  const descTA = document.getElementById('srp-description');
  const descCnt = document.getElementById('srp-desc-count');
  descTA?.addEventListener('input', () => {
    if (descCnt) descCnt.textContent = `${descTA.value.length} chars`;
  });

  // Photo upload events
  const uploadZone = document.getElementById('srp-upload-zone');
  const fileInput = document.getElementById('srp-file-input');
  const removeBtn = document.getElementById('btn-srp-remove-photo');

  if (uploadZone && fileInput) {
    uploadZone.addEventListener('click', () => fileInput.click());
    uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
    uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
    uploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadZone.classList.remove('dragover');
      if (e.dataTransfer.files.length > 0) handlePhotoFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) handlePhotoFile(e.target.files[0]);
    });
  }

  removeBtn?.addEventListener('click', () => {
    reportPageState.uploadedImage = null;
    if (fileInput) fileInput.value = '';
    document.getElementById('srp-preview-wrap').style.display = 'none';
    if (uploadZone) uploadZone.style.display = 'block';
    updateLivePreview();
  });

  // Match modal buttons
  document.getElementById('btn-close-srp-match')?.addEventListener('click', () => {
    window.location.href = getReturnDestination('my-reports');
  });
  document.getElementById('btn-srp-match-done')?.addEventListener('click', () => {
    window.location.href = getReturnDestination('my-reports');
  });
  document.getElementById('btn-srp-match-view')?.addEventListener('click', () => {
    const m = reportPageState.matchItem;
    if (m && (m._id || m.id)) {
      window.location.href = `item.html?id=${encodeURIComponent(m._id || m.id)}&from=my-reports`;
    } else {
      window.location.href = getReturnDestination('my-reports');
    }
  });

function showReportSuccessSimulation(savedItem, payload, matchItem) {
  const workspace = document.getElementById('report-workspace');
  const screen = document.getElementById('srp-success-screen');
  if (!screen) {
    window.location.href = getReturnDestination('my-reports');
    return;
  }

  if (workspace) workspace.style.display = 'none';
  screen.style.display = 'block';

  // Replay SVG stroke simulation cleanly on every submission
  const checkSim = screen.querySelector('.srp-check-sim');
  if (checkSim) {
    const clone = checkSim.cloneNode(true);
    checkSim.parentNode.replaceChild(clone, checkSim);
  }

  const savedId = String((savedItem && (savedItem._id || savedItem.id)) || '');
  const refCode = savedId ? `#LCU-${savedId.slice(-6).toUpperCase()}` : `#LCU-${Date.now().toString().slice(-6)}`;
  const isFound = (savedItem?.type || payload.type) === 'found';

  document.getElementById('srp-success-title').textContent = isFound
    ? 'Found Item Report Successfully Logged!'
    : 'Lost Item Report Successfully Logged!';
  document.getElementById('srp-success-sub').textContent = isFound
    ? 'Thank you for logging this found item. It is now searchable across Campus Directory for owner verification.'
    : 'Your lost item alert is now live across Student & Staff portals and actively matching incoming found reports.';
  document.getElementById('srp-success-ref').textContent = refCode;

  const badge = document.getElementById('srp-logged-type-badge');
  if (badge) {
    badge.className = `card-badge ${isFound ? 'badge-found' : 'badge-lost'}`;
    badge.style.position = 'static';
    badge.textContent = isFound ? 'Found Item' : 'Lost Item';
  }

  document.getElementById('srp-logged-title').textContent = savedItem?.title || payload.title;
  document.getElementById('srp-logged-category').textContent = savedItem?.category || payload.category;
  document.getElementById('srp-logged-location').textContent = `📍 ${savedItem?.location || payload.location}`;
  const dtStr = [savedItem?.date || payload.date, payload.time].filter(Boolean).join(' • ');
  document.getElementById('srp-logged-datetime').textContent = dtStr || 'Just now';
  document.getElementById('srp-logged-reporter').textContent = [payload.reporterName, payload.reporterContact].filter(Boolean).join(' • ');
  document.getElementById('srp-logged-desc').textContent = savedItem?.description || payload.description;

  const thumb = document.getElementById('srp-logged-thumb');
  const imgData = savedItem?.image || payload.image;
  if (thumb) {
    if (imgData && imgData.startsWith('data:image')) {
      const img = document.createElement('img');
      img.src = imgData;
      img.alt = payload.title || 'Logged Item';
      thumb.innerHTML = '';
      thumb.appendChild(img);
    } else {
      thumb.textContent = CAT_EMOJI[payload.category] || '🎒';
    }
  }

  const inlineMatchBox = document.getElementById('srp-inline-match-box');
  if (matchItem && inlineMatchBox) {
    inlineMatchBox.style.display = 'block';
    document.getElementById('srp-inline-match-text').textContent =
      `${matchItem.title} (${(matchItem.type || 'item').toUpperCase()}) at ${matchItem.location || 'Campus'}`;
    const matchBtn = document.getElementById('btn-srp-inline-match-view');
    if (matchBtn && (matchItem._id || matchItem.id)) {
      matchBtn.href = `item.html?id=${encodeURIComponent(matchItem._id || matchItem.id)}&from=my-reports`;
    }
  } else if (inlineMatchBox) {
    inlineMatchBox.style.display = 'none';
  }

  const viewRecordBtn = document.getElementById('btn-srp-view-record');
  if (viewRecordBtn) {
    if (savedId) {
      viewRecordBtn.href = `item.html?id=${encodeURIComponent(savedId)}&from=my-reports`;
      viewRecordBtn.style.display = 'inline-flex';
    } else {
      viewRecordBtn.style.display = 'none';
    }
  }

  const viewSlipBtn = document.getElementById('btn-srp-view-slip');
  if (viewSlipBtn) {
    if (isFound && savedId) {
      viewSlipBtn.href = `slip.html?item=${encodeURIComponent(savedId)}`;
      viewSlipBtn.style.display = 'inline-flex';
    } else {
      viewSlipBtn.style.display = 'none';
    }
  }

  const goMyBtn = document.getElementById('btn-srp-go-my-reports');
  if (goMyBtn) goMyBtn.href = getReturnDestination('my-reports');

  document.getElementById('btn-srp-copy-ref')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(refCode);
      showToast(`Copied report reference ${refCode}!`);
    } catch {
      showToast(`Report Reference: ${refCode}`, 'info');
    }
  });

  document.getElementById('btn-srp-log-another')?.addEventListener('click', () => {
    window.location.reload();
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

  // Submit Handler (with strict double-submit guard)
  let isSubmittingReport = false;
  document.getElementById('standalone-report-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmittingReport) return;
    isSubmittingReport = true;
    const submitBtn = document.getElementById('btn-srp-submit');
    const origText = submitBtn ? submitBtn.textContent : 'Submit Report';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Report...';
    }

    const payload = {
      title: document.getElementById('srp-title').value.trim(),
      category: document.getElementById('srp-category').value,
      location: document.getElementById('srp-location').value.trim(),
      date: document.getElementById('srp-date').value,
      time: document.getElementById('srp-time').value,
      reporterName: document.getElementById('srp-reporter').value.trim() || user.name || 'LCU Member',
      reporterContact: document.getElementById('srp-contact').value.trim(),
      description: document.getElementById('srp-description').value.trim(),
      type: reportPageState.reportType,
      image: reportPageState.uploadedImage,
      reporterEmail: user.email || '',
      reporterMatric: user.matricNumber || user.matric || ''
    };

    const submitLoaderDone = showReportSubmitLoader('Posting Official Report');
    try {
      const [res] = await Promise.all([
        fetch(`${API_URL}/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload)
        }),
        submitLoaderDone
      ]);
      const data = await res.json().catch(() => ({}));

      if (res.ok || (res.status === 409 && data.duplicate && data.item)) {
        clearDashboardSnapshots();
        showToast(
          data.duplicate
            ? 'Report was already logged moments ago.'
            : `Report logged successfully (${reportPageState.reportType.toUpperCase()})!`
        );
        const savedItem = data.item || data;
        showReportSuccessSimulation(savedItem, payload, data.match || null);
      } else {
        showToast(data.message || 'Failed to submit report.', 'error');
      }
    } catch (err) {
      await submitLoaderDone;
      console.error('Report submit error:', err);
      showToast('Connection error. Please check your network and try again.', 'error');
    } finally {
      isSubmittingReport = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    }
  });
});
