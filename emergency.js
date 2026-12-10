/* =====================================================
   LCU FindMe — Campus Emergency Module (emergency.js)
   - Provides compact pill button styling & navigation from
     Student (dashboard.html) and Staff (staff.html) portals.
   - Powers the standalone Emergency Dispatch page (emergency.html)
     with sharp 1.5s official logo loading states.
   ===================================================== */

(function () {
  'use strict';

  const EMERGENCY_API_BASE = (
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === 'localhost' ||
    window.location.protocol === 'file:'
  )
    ? 'http://127.0.0.1:5000/api'
    : 'https://leadcitylostnfound.onrender.com/api';

  const INCIDENT_LABELS = {
    fight: '👊 Fight / Altercation',
    car_accident: '🚗 Car / Vehicle Accident',
    robbery: '🚨 Robbery / Theft',
    harassment: '⚠️ Harassment / Assault',
    medical: '🏥 Medical / Fire / Other'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showEmergToast(msg, type) {
    const toast = document.getElementById('toast-notification');
    const content = document.getElementById('toast-message');
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type || 'info');
      return;
    }
    if (toast && content) {
      content.textContent = msg;
      toast.className = `toast show ${type === 'error' ? 'toast-error' : type === 'warning' ? 'toast-warning' : 'toast-success'}`;
      setTimeout(() => { toast.className = 'toast'; }, 3600);
    } else {
      alert(msg);
    }
  }

  /**
   * Inject compact smooth bottom pill styles into Student & Staff dashboards.
   */
  function injectPillStyles() {
    if (document.getElementById('lcu-emergency-pill-styles')) return;
    const style = document.createElement('style');
    style.id = 'lcu-emergency-pill-styles';
    style.textContent = `
      .emerg-footer-bar {
        margin: 1.5rem 0 0.75rem;
        padding-top: 1rem;
        border-top: 1px dashed var(--border-color, #e2e8f0);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .btn-emergency-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        padding: 0.46rem 1.05rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
        color: #ffffff !important;
        font-family: inherit;
        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(220, 38, 38, 0.2);
        transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, filter 0.2s ease;
        white-space: nowrap;
      }
      .btn-emergency-pill:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 16px rgba(220, 38, 38, 0.28);
        filter: brightness(1.05);
      }
      .btn-emergency-pill:active { transform: scale(0.97); }
      .emerg-dash-panel {
        margin-top: 2rem;
        padding: 1.2rem 1.25rem;
        border-radius: 18px;
        border: 1px solid rgba(220, 38, 38, 0.22);
        background: var(--card-bg, #ffffff);
      }
      .emerg-dash-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
        margin-bottom: 0.85rem;
      }
      .emerg-dash-card {
        border: 1px solid var(--border-color, #e2e8f0);
        border-left: 4px solid #dc2626;
        border-radius: 12px;
        padding: 0.82rem 0.9rem;
        background: var(--bg-secondary, #f8fafc);
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .btn-del-emerg-alert {
        padding: 0.28rem 0.65rem;
        border-radius: 8px;
        border: 1px solid rgba(220, 38, 38, 0.3);
        background: rgba(254, 242, 242, 0.9);
        color: #dc2626;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;
      }
      body.dark-theme .btn-del-emerg-alert {
        background: rgba(220, 38, 38, 0.16);
        color: #fca5a5;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Fetch and render logged-in user's emergency reports with Delete buttons into any target container.
   */
  async function loadAndRenderUserAlerts(listEl, countEl) {
    const token = localStorage.getItem('lcu_findme_token');
    if (!token || !listEl) return;

    try {
      const res = await fetch(`${EMERGENCY_API_BASE}/emergencies/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('Failed');

      const list = data.reports || [];
      if (countEl) countEl.textContent = String(list.length);

      if (list.length === 0) {
        listEl.innerHTML = '<div style="text-align:center;padding:1rem;color:var(--text-muted);font-size:0.84rem;">No emergency alerts submitted yet.</div>';
        return;
      }

      listEl.innerHTML = list.map((r) => {
        const msgs = Array.isArray(r.messages) ? r.messages : [];
        const latestAdminMsg = [...msgs].reverse().find(m => m.senderRole === 'admin');
        const responsePreview = latestAdminMsg
          ? latestAdminMsg.text
          : (r.securityNotes || '');
        const fromPortal = resolvePortalOrigin();
        const caseUrl = `emergency-case.html?id=${encodeURIComponent(r._id)}&from=${encodeURIComponent(fromPortal)}`;
        return `
        <div class="emerg-dash-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.45rem;flex-wrap:wrap;">
            <strong style="font-size:0.88rem;">${esc(INCIDENT_LABELS[r.incidentType] || r.incidentType)}</strong>
            <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">
              <span style="padding:2px 8px;border-radius:999px;font-size:0.68rem;font-weight:800;text-transform:uppercase;background:${r.status === 'resolved' ? '#dcfce7;color:#15803d' : r.status === 'dispatched' ? '#fef3c7;color:#b45309' : '#fee2e2;color:#b91c1c'};">${esc(r.status)}</span>
              <a href="${caseUrl}" class="btn-view-emerg-case" style="padding:0.28rem 0.65rem;border-radius:8px;border:1px solid rgba(26,86,219,0.28);background:rgba(26,86,219,0.09);color:#1d4ed8;font-size:0.74rem;font-weight:700;text-decoration:none;white-space:nowrap;">💬 View &amp; Replies (${msgs.length})</a>
              <button type="button" class="btn-del-emerg-alert" data-id="${esc(r._id)}" data-code="${esc(r.dispatchCode)}">🗑️ Delete</button>
            </div>
          </div>
          <div style="font-size:0.76rem;color:var(--text-muted);display:flex;gap:0.55rem;flex-wrap:wrap;">
            <strong style="font-family:monospace;color:#dc2626;">${esc(r.dispatchCode)}</strong>
            <span>📍 ${esc(r.location)}</span>
            ${r.incidentType === 'car_accident' ? `<span>🚘 ${esc(r.vehiclePlateNumber || 'No plate')}</span>` : ''}
            ${(r.attachment && r.attachment.fileName) ? `<span>📎 ${esc(r.attachment.fileName)}</span>` : (r.image ? '<span>📷 Photo</span>' : '')}
          </div>
          ${r.description ? `<p style="margin:2px 0 0;font-size:0.8rem;line-height:1.45;">${esc(r.description)}</p>` : ''}
          ${responsePreview ? `<div style="font-size:0.76rem;background:rgba(16,185,129,0.12);padding:0.42rem 0.6rem;border-radius:8px;border-left:3px solid #16a34a;"><strong>🛡️ Admin Response (${esc(r.respondedBy || 'Security')}):</strong> ${esc(responsePreview)}</div>` : `<div style="font-size:0.73rem;color:var(--text-muted);font-style:italic;">Awaiting Admin / Security reply — tap "View & Replies" to open message thread.</div>`}
          <div style="font-size:0.7rem;color:var(--text-muted);">${new Date(r.createdAt).toLocaleString()}</div>
        </div>
      `;
      }).join('');

      listEl.querySelectorAll('.btn-del-emerg-alert').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const code = btn.dataset.code || '';
          if (!confirm(`Delete emergency alert ${code}? This action cannot be undone.`)) return;
          btn.disabled = true;
          btn.textContent = 'Deleting...';
          try {
            const delRes = await fetch(`${EMERGENCY_API_BASE}/emergencies/${encodeURIComponent(btn.dataset.id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` }
            });
            const delData = await delRes.json().catch(() => ({}));
            if (!delRes.ok) throw new Error(delData.message || 'Failed to delete alert.');
            showEmergToast('Emergency report deleted.', 'success');
            await loadAndRenderUserAlerts(listEl, countEl);
          } catch (err) {
            showEmergToast(err.message || 'Could not delete emergency report.', 'error');
            btn.disabled = false;
            btn.textContent = '🗑️ Delete';
          }
        });
      });
    } catch {
      listEl.innerHTML = '<div style="text-align:center;padding:1rem;color:#dc2626;font-size:0.82rem;">Unable to load alert history.</div>';
    }
  }

  function resolvePortalOrigin() {
    const path = (window.location.pathname || '').toLowerCase();
    return path.includes('staff') ? 'staff' : 'student';
  }

  window.openEmergencyModal = function openEmergencyPageRedirect() {
    window.location.href = `emergency.html?from=${resolvePortalOrigin()}`;
  };

  window.LCUEmergency = {
    open: () => window.openEmergencyModal(),
    bindButtons: (ids) => {
      injectPillStyles();
      (ids || []).forEach((id) => {
        const el = document.getElementById(id);
        if (el && !el.dataset.emergBound) {
          el.dataset.emergBound = '1';
          el.addEventListener('click', (e) => {
            e.preventDefault();
            window.openEmergencyModal();
          });
        }
      });
    },
    mountMyAlerts: (mountId) => {
      const host = document.getElementById(mountId);
      if (!host) return;
      injectPillStyles();
      host.innerHTML = `
        <div class="emerg-dash-panel">
          <div class="emerg-dash-header">
            <div>
              <h3 style="margin:0;font-size:1rem;font-weight:800;color:#b91c1c;">🚨 My Campus Emergency Alerts (<span id="${esc(mountId)}-count">0</span>)</h3>
              <p style="margin:2px 0 0;font-size:0.78rem;color:var(--text-muted);">Track Security dispatch updates or remove resolved/test alerts you submitted.</p>
            </div>
            <button type="button" class="btn-emergency-pill" id="${esc(mountId)}-new-btn">🚨 Report Emergency</button>
          </div>
          <div id="${esc(mountId)}-list" style="display:flex;flex-direction:column;gap:0.65rem;">
            <div style="text-align:center;padding:0.9rem;color:var(--text-muted);font-size:0.84rem;">Loading your alerts...</div>
          </div>
        </div>
      `;
      document.getElementById(`${mountId}-new-btn`)?.addEventListener('click', () => window.openEmergencyModal());
      loadAndRenderUserAlerts(
        document.getElementById(`${mountId}-list`),
        document.getElementById(`${mountId}-count`)
      );
    }
  };

  // =====================================================
  // STANDALONE EMERGENCY PAGE CONTROLLER (emergency.html)
  // =====================================================
  function dismissEmergencyLoader(startTimestamp) {
    const loader = document.getElementById('emerg-page-loader');
    if (!loader) return Promise.resolve();
    const elapsed = Date.now() - startTimestamp;
    const waitMs = Math.max(0, 1260 - elapsed); // 1260ms hold + 240ms fade = 1.5s crisp max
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

  function showEmergencySubmitLoader(subtitle) {
    const loader = document.getElementById('emerg-page-loader');
    if (!loader) return Promise.resolve();
    const subEl = document.getElementById('emerg-loader-sub');
    if (subEl) subEl.textContent = subtitle || 'Transmitting Emergency Alert';
    const fillEl = document.getElementById('emerg-loader-fill');
    if (fillEl) {
      fillEl.style.animation = 'none';
      void fillEl.offsetWidth;
      fillEl.style.animation = '';
    }
    loader.classList.remove('fade-out');
    loader.style.display = 'flex';
    return dismissEmergencyLoader(Date.now());
  }

  function compressEmergencyPhoto(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 960;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => resolve('');
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  function initStandaloneEmergencyPage() {
    const form = document.getElementById('standalone-emergency-form');
    if (!form) return;

    const pageStartMs = Date.now();
    const token = localStorage.getItem('lcu_findme_token');
    let user = null;
    try { user = JSON.parse(localStorage.getItem('lcu_findme_user') || 'null'); } catch { user = null; }
    if (!token || !user) {
      window.location.href = 'index.html?login=required';
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const fromPortal = params.get('from') === 'staff' || user.role === 'staff' ? 'staff' : 'student';
    const returnUrl = fromPortal === 'staff' ? 'staff.html' : 'dashboard.html';

    // Theme & portal badge setup
    const themeBtn = document.getElementById('emerg-theme-toggle');
    themeBtn?.addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark-theme');
      localStorage.setItem('lcu_findme_theme', isDark ? 'dark' : 'light');
    });

    const portalBadge = document.getElementById('emerg-portal-badge');
    if (portalBadge) {
      portalBadge.textContent = fromPortal === 'staff' ? '👔 Staff & Faculty Safety Dispatch' : '🎓 Student Safety Dispatch';
    }
    const prevReporter = document.getElementById('prev-emerg-reporter');
    if (prevReporter) prevReporter.textContent = user.name || 'LCU Member';

    [document.getElementById('btn-emerg-back'), document.getElementById('btn-emerg-cancel')].forEach((b) => {
      b?.addEventListener('click', () => { window.location.href = returnUrl; });
    });

    let selectedType = 'fight';
    let selectedLevel = 'high';
    let medicalNeeded = false;
    let capturedCoords = null;
    let capturedImage = '';
    let capturedAttachment = null;

    function updatePreviewAndVisibility() {
      const isCar = selectedType === 'car_accident';
      const carSec = document.getElementById('emerg-car-section');
      const levelSec = document.getElementById('emerg-alert-level-section');
      if (carSec) carSec.style.display = isCar ? 'block' : 'none';
      if (levelSec) levelSec.style.display = isCar ? 'none' : 'block';

      document.querySelectorAll('#emerg-type-cards .emerg-type-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.type === selectedType);
      });
      document.querySelectorAll('#emerg-level-grid .emerg-level-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.level === selectedLevel);
      });

      const prevType = document.getElementById('prev-emerg-type');
      const prevBadge = document.getElementById('prev-emerg-badge');
      const prevLoc = document.getElementById('prev-emerg-location');
      const prevPlate = document.getElementById('prev-emerg-plate-row');
      const prevDesc = document.getElementById('prev-emerg-desc');
      const prevMed = document.getElementById('prev-emerg-medical');

      if (prevType) prevType.textContent = INCIDENT_LABELS[selectedType] || '🚨 Campus Incident';
      if (prevBadge) {
        prevBadge.textContent = isCar
          ? (medicalNeeded ? 'CRITICAL ACCIDENT' : 'VEHICLE ACCIDENT')
          : `${selectedLevel.toUpperCase()} ALERT`;
      }
      const locVal = document.getElementById('emerg-location')?.value.trim();
      if (prevLoc) prevLoc.textContent = locVal ? `📍 ${locVal}` : '📍 Campus location pending';

      const plateVal = document.getElementById('emerg-plate-number')?.value.trim().toUpperCase();
      const vehVal = document.getElementById('emerg-vehicle-desc')?.value.trim();
      if (prevPlate) {
        if (isCar) {
          prevPlate.style.display = 'block';
          prevPlate.textContent = `🚘 Plate: ${plateVal || 'Not yet captured'}${vehVal ? ` • ${vehVal}` : ''}`;
        } else {
          prevPlate.style.display = 'none';
        }
      }

      const descVal = document.getElementById('emerg-description')?.value.trim();
      if (prevDesc) prevDesc.textContent = descVal || 'Your alert details will appear here before transmission.';
      if (prevMed) prevMed.style.display = medicalNeeded ? 'inline' : 'none';
    }

    async function loadMyAlerts() {
      await loadAndRenderUserAlerts(
        document.getElementById('emerg-history-list'),
        document.getElementById('emerg-history-count')
      );
    }

    document.querySelectorAll('#emerg-type-cards .emerg-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedType = btn.dataset.type;
        updatePreviewAndVisibility();
      });
    });

    document.querySelectorAll('#emerg-level-grid .emerg-level-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedLevel = btn.dataset.level;
        updatePreviewAndVisibility();
      });
    });

    document.querySelectorAll('#emerg-location-chips .emerg-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#emerg-location-chips .emerg-chip').forEach((c) => c.classList.remove('selected'));
        chip.classList.add('selected');
        const locEl = document.getElementById('emerg-location');
        if (locEl) locEl.value = chip.dataset.spot;
        updatePreviewAndVisibility();
      });
    });

    ['emerg-location', 'emerg-plate-number', 'emerg-vehicle-desc', 'emerg-description'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updatePreviewAndVisibility);
    });

    const feedbackEl = document.getElementById('emerg-capture-feedback');
    const refreshToolsFeedback = () => {
      const parts = [];
      if (capturedCoords) parts.push(`📍 GPS pinned (${capturedCoords.lat.toFixed(4)}, ${capturedCoords.lng.toFixed(4)})`);
      if (medicalNeeded) parts.push('🚑 Medical aid flagged');
      if (capturedAttachment) {
        parts.push(capturedImage ? `📷 Photo: ${capturedAttachment.fileName}` : `📄 File: ${capturedAttachment.fileName}`);
      } else if (capturedImage) {
        parts.push('📷 Photo ready');
      }
      if (feedbackEl) {
        feedbackEl.textContent = parts.join('  •  ');
        feedbackEl.style.display = parts.length ? 'block' : 'none';
      }
      updatePreviewAndVisibility();
    };

    const gpsBtn = document.getElementById('emerg-btn-gps');
    gpsBtn?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        showEmergToast('GPS location is not supported on this browser.', 'warning');
        return;
      }
      gpsBtn.textContent = '📍 Locating...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          capturedCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          gpsBtn.textContent = '📍 GPS Pinned';
          gpsBtn.classList.add('active');
          refreshToolsFeedback();
        },
        () => {
          gpsBtn.textContent = '📍 Pin Live GPS';
          showEmergToast('Could not read GPS location. Enter your campus location above.', 'warning');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    const medBtn = document.getElementById('emerg-btn-medical');
    medBtn?.addEventListener('click', () => {
      medicalNeeded = !medicalNeeded;
      medBtn.classList.toggle('active', medicalNeeded);
      refreshToolsFeedback();
    });

    const uploadZone = document.getElementById('emerg-upload-zone');
    const cameraInput = document.getElementById('emerg-camera-input');
    const fileInput = document.getElementById('emerg-file-input');
    const takePhotoBtn = document.getElementById('btn-emerg-take-photo');
    const uploadFileBtn = document.getElementById('btn-emerg-upload-file');
    const previewWrap = document.getElementById('emerg-preview-wrap');
    const previewImg = document.getElementById('emerg-preview-img');
    const previewFile = document.getElementById('emerg-preview-file');

    function readRawDataUrl(file) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(typeof ev.target?.result === 'string' ? ev.target.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
    }

    async function handleSelectedEvidenceFile(file) {
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showEmergToast('File is too large. Maximum allowed size is 5 MB.', 'warning');
        return;
      }

      const isImage = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|heic)$/i.test(file.name || '');
      if (isImage) {
        const compressed = await compressEmergencyPhoto(file);
        if (!compressed) {
          showEmergToast('Could not read selected image.', 'error');
          return;
        }
        capturedImage = compressed;
        capturedAttachment = { dataUrl: compressed, fileName: file.name || 'photo.jpg', mimeType: 'image/jpeg' };
        if (previewImg) { previewImg.src = compressed; previewImg.style.display = 'block'; }
        if (previewFile) { previewFile.style.display = 'none'; }
      } else {
        const rawUrl = await readRawDataUrl(file);
        if (!rawUrl) {
          showEmergToast('Could not read selected file.', 'error');
          return;
        }
        capturedImage = '';
        capturedAttachment = { dataUrl: rawUrl, fileName: file.name || 'document', mimeType: file.type || 'application/octet-stream' };
        if (previewImg) { previewImg.src = ''; previewImg.style.display = 'none'; }
        if (previewFile) {
          const kb = Math.max(1, Math.round(file.size / 1024));
          previewFile.textContent = `📄 ${file.name} (${kb} KB)`;
          previewFile.style.display = 'block';
        }
      }

      if (previewWrap) previewWrap.style.display = 'block';
      if (uploadZone) uploadZone.style.display = 'none';
      refreshToolsFeedback();
    }

    takePhotoBtn?.addEventListener('click', () => cameraInput?.click());
    uploadFileBtn?.addEventListener('click', () => fileInput?.click());
    uploadZone?.addEventListener('click', () => fileInput?.click());
    uploadZone?.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.style.borderColor = '#dc2626'; });
    uploadZone?.addEventListener('dragleave', () => { uploadZone.style.borderColor = ''; });
    uploadZone?.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = '';
      if (e.dataTransfer?.files?.length) handleSelectedEvidenceFile(e.dataTransfer.files[0]);
    });

    cameraInput?.addEventListener('change', (e) => handleSelectedEvidenceFile(e.target.files?.[0]));
    fileInput?.addEventListener('change', (e) => handleSelectedEvidenceFile(e.target.files?.[0]));

    document.getElementById('btn-emerg-remove-photo')?.addEventListener('click', () => {
      capturedImage = '';
      capturedAttachment = null;
      if (cameraInput) cameraInput.value = '';
      if (fileInput) fileInput.value = '';
      if (previewImg) { previewImg.src = ''; previewImg.style.display = 'none'; }
      if (previewFile) { previewFile.textContent = ''; previewFile.style.display = 'none'; }
      if (previewWrap) previewWrap.style.display = 'none';
      if (uploadZone) uploadZone.style.display = 'block';
      refreshToolsFeedback();
    });

    document.getElementById('btn-emerg-refresh')?.addEventListener('click', loadMyAlerts);

    const confirmModal = document.getElementById('modal-emerg-confirm');
    const closeConfirm = () => confirmModal?.classList.remove('active');
    document.getElementById('btn-close-emerg-confirm')?.addEventListener('click', closeConfirm);
    document.getElementById('btn-emerg-confirm-done')?.addEventListener('click', () => {
      window.location.href = returnUrl;
    });

    let isSubmittingEmergency = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmittingEmergency) return;
      const location = document.getElementById('emerg-location')?.value.trim();
      if (!location) {
        showEmergToast('Please enter the campus location of the incident.', 'warning');
        return;
      }

      const isCar = selectedType === 'car_accident';
      const plateVal = isCar ? (document.getElementById('emerg-plate-number')?.value.trim().toUpperCase() || '') : '';
      const vehicleDescVal = isCar ? (document.getElementById('emerg-vehicle-desc')?.value.trim() || '') : '';

      if (isCar && !plateVal && !capturedImage && !capturedAttachment) {
        const proceed = confirm(
          'Vehicle Plate Number Tip:\n\nYou have not entered a vehicle plate number or photo yet. If safe to observe the plate number, tap Cancel to add it — or tap OK to send the alert immediately.'
        );
        if (!proceed) {
          document.getElementById('emerg-plate-number')?.focus();
          return;
        }
      }

      isSubmittingEmergency = true;
      const submitBtn = document.getElementById('emerg-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = '🚨 Transmitting Alert...';
      const loaderDone = showEmergencySubmitLoader('Transmitting Emergency Alert');

      try {
        const [res] = await Promise.all([
          fetch(`${EMERGENCY_API_BASE}/emergencies`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              incidentType: selectedType,
              alertLevel: isCar ? (medicalNeeded ? 'critical' : 'high') : selectedLevel,
              vehiclePlateNumber: plateVal,
              vehicleDescription: vehicleDescVal,
              location,
              coordinates: capturedCoords,
              medicalNeeded,
              description: document.getElementById('emerg-description')?.value.trim() || '',
              image: capturedImage,
              attachment: capturedAttachment
            })
          }),
          loaderDone
        ]);

        const data = await res.json().catch(() => ({}));
        if (!res.ok && !(res.status === 409 && data.report)) {
          throw new Error(data.message || 'Failed to submit emergency alert.');
        }

        const reportObj = data.report || {};
        const codeEl = document.getElementById('emerg-confirm-code');
        if (codeEl) codeEl.textContent = reportObj.dispatchCode || '#EMG-SENT';
        const viewCaseBtn = document.getElementById('btn-emerg-view-case');
        if (viewCaseBtn && reportObj._id) {
          viewCaseBtn.href = `emergency-case.html?id=${encodeURIComponent(reportObj._id)}&from=${encodeURIComponent(fromPortal)}`;
          viewCaseBtn.style.display = 'inline-flex';
        }
        confirmModal?.classList.add('active');

        form.reset();
        capturedCoords = null;
        capturedImage = '';
        capturedAttachment = null;
        medicalNeeded = false;
        if (gpsBtn) { gpsBtn.classList.remove('active'); gpsBtn.textContent = '📍 Pin Live GPS'; }
        if (medBtn) medBtn.classList.remove('active');
        if (previewImg) { previewImg.src = ''; previewImg.style.display = 'none'; }
        if (previewFile) { previewFile.textContent = ''; previewFile.style.display = 'none'; }
        if (previewWrap) previewWrap.style.display = 'none';
        if (uploadZone) uploadZone.style.display = 'block';
        refreshToolsFeedback();
        loadMyAlerts();
        showEmergToast(data.duplicate ? 'Alert already logged cleanly.' : 'Emergency alert transmitted to Campus Security!', 'success');
      } catch (err) {
        await loaderDone;
        showEmergToast(err.message || 'Connection error. Call 09037273454 if urgent.', 'error');
      } finally {
        isSubmittingEmergency = false;
        submitBtn.disabled = false;
        submitBtn.textContent = '🚨 Send Emergency Alert Now';
      }
    });

    updatePreviewAndVisibility();
    loadMyAlerts();
    dismissEmergencyLoader(pageStartMs);
  }

  document.addEventListener('DOMContentLoaded', initStandaloneEmergencyPage);
})();
