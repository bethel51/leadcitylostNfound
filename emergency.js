/* =====================================================
   LCU FindMe — Campus Emergency Alert Module (emergency.js)
   Shared across Student Dashboard (dashboard.html) and
   Staff Dashboard (staff.html).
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

  const INCIDENT_TYPES = [
    { id: 'fight', icon: '👊', label: 'Fight / Altercation' },
    { id: 'car_accident', icon: '🚗', label: 'Car Accident' },
    { id: 'robbery', icon: '🚨', label: 'Robbery / Theft' },
    { id: 'harassment', icon: '⚠️', label: 'Harassment' },
    { id: 'medical', icon: '🏥', label: 'Medical / Other' }
  ];

  const ALERT_LEVELS = [
    { id: 'moderate', badge: '🟡', title: 'Moderate', desc: 'Needs patrol' },
    { id: 'high', badge: '🟠', title: 'High / Urgent', desc: 'Active threat' },
    { id: 'critical', badge: '🔴', title: 'Critical SOS', desc: 'Immediate danger' }
  ];

  const QUICK_HOTSPOTS = [
    'Main Gate',
    'Senate Car Park',
    'Sports Complex',
    'Hostel Road',
    'Faculty of Law',
    'Cafeteria'
  ];

  let modalReady = false;
  let selectedType = 'fight';
  let selectedLevel = 'high';
  let medicalNeeded = false;
  let capturedCoords = null;
  let capturedImage = '';
  let myReportsCache = [];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function notify(msg, type) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type || 'info');
    } else {
      alert(msg);
    }
  }

  function formatTypeLabel(type) {
    const found = INCIDENT_TYPES.find((t) => t.id === type);
    return found ? `${found.icon} ${found.label}` : '🚨 Campus Incident';
  }

  /**
   * Inject compact scoped styles once so both Student and Staff portals render cleanly.
   */
  function injectStyles() {
    if (document.getElementById('lcu-emergency-styles')) return;
    const style = document.createElement('style');
    style.id = 'lcu-emergency-styles';
    style.textContent = `
      .btn-emergency-red {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.48rem;
        background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%) !important;
        color: #ffffff !important;
        border: 1px solid rgba(255, 255, 255, 0.22) !important;
        font-weight: 700 !important;
        border-radius: 11px;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(220, 38, 38, 0.28);
        transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease;
        white-space: nowrap;
      }
      .btn-emergency-red:hover {
        transform: translateY(-1px);
        box-shadow: 0 10px 24px rgba(220, 38, 38, 0.36);
        filter: brightness(1.04);
      }
      .btn-emergency-red:active { transform: scale(0.98); }

      .emerg-footer-bar {
        margin: 1.5rem 0 0.5rem;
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

      /* Sharp 1.5s Official Logo Loader (Zero hang) */
      .lcu-emerg-loader {
        position: fixed;
        inset: 0;
        z-index: 10099;
        background: var(--bg-primary, #ffffff);
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1rem;
        padding: 1.5rem;
        transition: opacity 0.24s ease-out, transform 0.24s ease-out;
        will-change: opacity, transform;
      }
      body.dark-theme .lcu-emerg-loader,
      [data-theme="dark"] .lcu-emerg-loader {
        background: #030712;
      }
      .lcu-emerg-loader.active { display: flex; opacity: 1; transform: scale(1); }
      .lcu-emerg-loader.fade-out { opacity: 0; transform: scale(1.02); pointer-events: none; }
      .lcu-emerg-loader-crest {
        position: relative;
        width: 96px;
        height: 96px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .lcu-emerg-loader-ring {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        border: 3px solid rgba(220, 38, 38, 0.14);
        border-top-color: #dc2626;
        border-right-color: #d4af37;
        will-change: transform;
        animation: lcuEmergSpin 0.85s linear infinite;
      }
      .lcu-emerg-loader-logo {
        width: 74px;
        height: 74px;
        border-radius: 50%;
        background: #ffffff;
        border: 1.5px solid rgba(212, 175, 55, 0.58);
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px;
      }
      body.dark-theme .lcu-emerg-loader-logo,
      [data-theme="dark"] .lcu-emerg-loader-logo {
        background: #0f172a;
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
      }
      .lcu-emerg-loader-logo img { width: 52px; height: 52px; object-fit: contain; display: block; }
      .lcu-emerg-loader-title {
        font-size: 1.12rem;
        font-weight: 800;
        color: var(--secondary, #0f3490);
        letter-spacing: -0.02em;
      }
      .lcu-emerg-loader-sub {
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1.4px;
        color: var(--text-muted, #64748b);
        margin-top: -0.6rem;
      }
      .lcu-emerg-loader-track {
        width: 180px;
        height: 4px;
        border-radius: 999px;
        background: rgba(220, 38, 38, 0.12);
        overflow: hidden;
      }
      .lcu-emerg-loader-fill {
        width: 100%;
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #dc2626, #d4af37);
        transform-origin: left center;
        transform: scaleX(0);
        will-change: transform;
        animation: lcuEmergFill 1.25s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes lcuEmergSpin { to { transform: rotate(360deg); } }
      @keyframes lcuEmergFill { 0% { transform: scaleX(0.08); } 100% { transform: scaleX(1); } }
      @media (prefers-reduced-motion: reduce) {
        .lcu-emerg-loader-ring { animation: none; border-color: #dc2626; }
        .lcu-emerg-loader-fill { animation-duration: 0.01ms; transform: scaleX(1); }
      }

      .emerg-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10050;
        background: rgba(15, 23, 42, 0.72);
        backdrop-filter: blur(6px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        overflow-y: auto;
      }
      .emerg-backdrop.active { display: flex; }

      .emerg-modal {
        width: 100%;
        max-width: 560px;
        max-height: 92vh;
        display: flex;
        flex-direction: column;
        background: var(--bg-primary, #ffffff);
        color: var(--text-dark, #0f172a);
        border: 1.5px solid rgba(220, 38, 38, 0.35);
        border-radius: 20px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.32);
        overflow: hidden;
      }

      .emerg-header {
        background: linear-gradient(135deg, #b91c1c 0%, #dc2626 55%, #ef4444 100%);
        color: #ffffff;
        padding: 1rem 1.25rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-shrink: 0;
      }
      .emerg-header-title {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        font-size: 1.08rem;
        font-weight: 800;
        margin: 0;
      }
      .emerg-header-sub {
        font-size: 0.74rem;
        opacity: 0.92;
        margin-top: 2px;
        font-weight: 500;
      }
      .emerg-close-btn {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.3);
        background: rgba(255, 255, 255, 0.16);
        color: #ffffff;
        font-size: 1.25rem;
        line-height: 1;
        cursor: pointer;
        flex-shrink: 0;
      }

      .emerg-hotline-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.65rem 1.25rem;
        background: #fef2f2;
        border-bottom: 1px solid #fecaca;
        font-size: 0.8rem;
        color: #7f1d1d;
        flex-wrap: wrap;
        flex-shrink: 0;
      }
      [data-theme="dark"] .emerg-hotline-bar,
      body.dark-theme .emerg-hotline-bar {
        background: rgba(220, 38, 38, 0.14);
        border-bottom-color: rgba(248, 113, 113, 0.25);
        color: #fecaca;
      }
      .emerg-call-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.34rem 0.75rem;
        border-radius: 999px;
        background: #dc2626;
        color: #ffffff !important;
        font-weight: 700;
        font-size: 0.76rem;
        text-decoration: none;
      }

      .emerg-tabs {
        display: flex;
        gap: 0.5rem;
        padding: 0.65rem 1.25rem 0;
        border-bottom: 1px solid var(--border-color, #e2e8f0);
        flex-shrink: 0;
      }
      .emerg-tab-btn {
        background: none;
        border: none;
        border-bottom: 2.5px solid transparent;
        padding: 0.45rem 0.75rem 0.6rem;
        font-size: 0.84rem;
        font-weight: 700;
        color: var(--text-muted, #64748b);
        cursor: pointer;
      }
      .emerg-tab-btn.active {
        color: #dc2626;
        border-bottom-color: #dc2626;
      }

      .emerg-body {
        padding: 1.1rem 1.25rem 1.25rem;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        display: flex;
        flex-direction: column;
        gap: 0.95rem;
      }

      .emerg-label {
        display: block;
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--text-dark, #0f172a);
        margin-bottom: 0.42rem;
      }

      .emerg-type-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
        gap: 0.5rem;
      }
      .emerg-type-btn {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.62rem 0.7rem;
        border-radius: 12px;
        border: 1.5px solid var(--border-color, #cbd5e1);
        background: var(--bg-secondary, #f8fafc);
        color: var(--text-dark, #0f172a);
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        text-align: left;
        transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
      }
      .emerg-type-btn.active {
        border-color: #dc2626;
        background: rgba(220, 38, 38, 0.1);
        color: #b91c1c;
        box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.12);
      }
      [data-theme="dark"] .emerg-type-btn.active,
      body.dark-theme .emerg-type-btn.active {
        color: #fca5a5;
        background: rgba(220, 38, 38, 0.22);
      }

      .emerg-car-tip {
        background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
        border: 1.5px solid #f59e0b;
        border-left: 5px solid #d97706;
        border-radius: 12px;
        padding: 0.85rem 0.95rem;
        color: #78350f;
        font-size: 0.84rem;
        line-height: 1.5;
      }
      [data-theme="dark"] .emerg-car-tip,
      body.dark-theme .emerg-car-tip {
        background: rgba(245, 158, 11, 0.15);
        color: #fde68a;
      }
      .emerg-car-fields {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.6rem;
        margin-top: 0.75rem;
      }
      @media (max-width: 480px) {
        .emerg-car-fields { grid-template-columns: 1fr; }
      }

      .emerg-level-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.5rem;
      }
      @media (max-width: 460px) {
        .emerg-level-grid { grid-template-columns: 1fr; }
      }
      .emerg-level-btn {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        padding: 0.62rem 0.72rem;
        border-radius: 12px;
        border: 1.5px solid var(--border-color, #cbd5e1);
        background: var(--bg-secondary, #f8fafc);
        color: var(--text-dark, #0f172a);
        cursor: pointer;
        text-align: left;
      }
      .emerg-level-btn strong { font-size: 0.83rem; }
      .emerg-level-btn span { font-size: 0.72rem; color: var(--text-muted, #64748b); }
      .emerg-level-btn.active[data-level="moderate"] {
        border-color: #eab308;
        background: rgba(234, 179, 8, 0.14);
      }
      .emerg-level-btn.active[data-level="high"] {
        border-color: #ea580c;
        background: rgba(234, 88, 12, 0.14);
      }
      .emerg-level-btn.active[data-level="critical"] {
        border-color: #dc2626;
        background: rgba(220, 38, 38, 0.16);
      }

      .emerg-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.38rem;
        margin-top: 0.45rem;
      }
      .emerg-chip {
        padding: 0.25rem 0.62rem;
        border-radius: 999px;
        border: 1px solid var(--border-color, #cbd5e1);
        background: var(--bg-secondary, #f8fafc);
        color: var(--text-muted, #475569);
        font-size: 0.74rem;
        font-weight: 600;
        cursor: pointer;
      }
      .emerg-chip:hover {
        border-color: #dc2626;
        color: #dc2626;
      }

      .emerg-tools-row {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        align-items: center;
      }
      .emerg-mini-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.45rem 0.75rem;
        border-radius: 10px;
        border: 1px solid var(--border-color, #cbd5e1);
        background: var(--bg-secondary, #f8fafc);
        color: var(--text-dark, #0f172a);
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
      }
      .emerg-mini-btn.active {
        border-color: #dc2626;
        background: rgba(220, 38, 38, 0.12);
        color: #dc2626;
      }

      .emerg-history-card {
        border: 1px solid var(--border-color, #e2e8f0);
        border-left: 4px solid #dc2626;
        border-radius: 12px;
        padding: 0.85rem;
        background: var(--bg-secondary, #f8fafc);
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .emerg-status-pill {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 0.7rem;
        font-weight: 800;
        text-transform: uppercase;
      }
      .emerg-status-pill.reported { background: #fee2e2; color: #b91c1c; }
      .emerg-status-pill.dispatched { background: #fef3c7; color: #b45309; }
      .emerg-status-pill.resolved { background: #dcfce7; color: #15803d; }

      .emerg-confirm-box {
        text-align: center;
        padding: 0.75rem 0.25rem;
      }
      .emerg-confirm-code {
        display: inline-block;
        margin: 0.65rem 0;
        padding: 0.55rem 1.25rem;
        border-radius: 12px;
        background: #fef2f2;
        border: 1.5px dashed #dc2626;
        font-family: monospace;
        font-size: 1.35rem;
        font-weight: 900;
        color: #b91c1c;
        letter-spacing: 1px;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Compress an uploaded image file cleanly before JSON submission.
   */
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

  /**
   * Toggle between Car Accident Plate Tip vs Alert Level selector cleanly.
   */
  function syncConditionalSections() {
    const carSec = document.getElementById('emerg-car-section');
    const levelSec = document.getElementById('emerg-alert-level-section');
    const isCar = selectedType === 'car_accident';
    if (carSec) carSec.style.display = isCar ? 'block' : 'none';
    if (levelSec) levelSec.style.display = isCar ? 'none' : 'block';

    document.querySelectorAll('.emerg-type-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.type === selectedType);
    });
    document.querySelectorAll('.emerg-level-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.level === selectedLevel);
    });
  }

  /**
   * Fetch and render current user's submitted emergency alerts.
   */
  async function loadMyEmergencyReports() {
    const listEl = document.getElementById('emerg-history-list');
    const countEl = document.getElementById('emerg-history-count');
    const token = localStorage.getItem('lcu_findme_token');
    if (!token) return;

    try {
      const res = await fetch(`${EMERGENCY_API_BASE}/emergencies/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to load alerts');

      myReportsCache = data.reports || [];
      if (countEl) countEl.textContent = String(myReportsCache.length);
      if (!listEl) return;

      if (myReportsCache.length === 0) {
        listEl.innerHTML = `<div style="text-align:center;padding:1.75rem 0.5rem;color:var(--text-muted);font-size:0.86rem;">No campus emergency alerts submitted yet.</div>`;
        return;
      }

      listEl.innerHTML = myReportsCache.map((r) => `
        <div class="emerg-history-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <strong style="font-size:0.9rem;">${formatTypeLabel(r.incidentType)}</strong>
            <span class="emerg-status-pill ${esc(r.status)}">${esc(r.status)}</span>
          </div>
          <div style="font-size:0.78rem;color:var(--text-muted);display:flex;gap:0.65rem;flex-wrap:wrap;">
            <span>Ref: <strong style="font-family:monospace;color:#dc2626;">${esc(r.dispatchCode)}</strong></span>
            <span>📍 ${esc(r.location)}</span>
            ${r.incidentType === 'car_accident'
              ? `<span>🚘 Plate: <strong>${esc(r.vehiclePlateNumber || 'Not stated')}</strong></span>`
              : `<span>⚡ Level: <strong>${esc(String(r.alertLevel || 'high').toUpperCase())}</strong></span>`}
          </div>
          ${r.description ? `<p style="margin:2px 0 0;font-size:0.82rem;line-height:1.45;">${esc(r.description)}</p>` : ''}
          ${r.securityNotes ? `<div style="font-size:0.78rem;background:rgba(16,185,129,0.1);padding:0.4rem 0.55rem;border-radius:8px;margin-top:2px;"><strong>Security Update:</strong> ${esc(r.securityNotes)}</div>` : ''}
          <div style="font-size:0.72rem;color:var(--text-muted);">${new Date(r.createdAt).toLocaleString()}</div>
        </div>
      `).join('');
    } catch (err) {
      if (listEl) {
        listEl.innerHTML = `<div style="text-align:center;padding:1.2rem;color:#dc2626;font-size:0.84rem;">Unable to load your alerts right now.</div>`;
      }
    }
  }

  function switchEmergencyTab(tabName) {
    const formPane = document.getElementById('emerg-pane-form');
    const historyPane = document.getElementById('emerg-pane-history');
    const confirmPane = document.getElementById('emerg-pane-confirm');
    document.querySelectorAll('.emerg-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    if (confirmPane) confirmPane.style.display = 'none';
    if (formPane) formPane.style.display = tabName === 'form' ? 'flex' : 'none';
    if (historyPane) historyPane.style.display = tabName === 'history' ? 'flex' : 'none';
    if (tabName === 'history') loadMyEmergencyReports();
  }

  function buildModalDOM() {
    if (modalReady) return;
    injectStyles();

    const backdrop = document.createElement('div');
    backdrop.id = 'lcu-emergency-backdrop';
    backdrop.className = 'emerg-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `
      <div class="emerg-modal">
        <div class="emerg-header">
          <div>
            <h3 class="emerg-header-title">🚨 Report Campus Emergency</h3>
            <div class="emerg-header-sub">Direct alert to Lead City University Security &amp; SAT Command</div>
          </div>
          <button type="button" class="emerg-close-btn" id="emerg-close-btn" aria-label="Close Emergency Modal">&times;</button>
        </div>

        <div class="emerg-hotline-bar">
          <span>Immediate threat or injury? Call Campus SAT Desk directly:</span>
          <a href="tel:09037273454" class="emerg-call-pill">📞 Call 09037273454</a>
        </div>

        <div class="emerg-tabs">
          <button type="button" class="emerg-tab-btn active" data-tab="form">🚨 New Emergency Alert</button>
          <button type="button" class="emerg-tab-btn" data-tab="history">📋 My Alerts (<span id="emerg-history-count">0</span>)</button>
        </div>

        <div class="emerg-body">
          <form id="emerg-pane-form" style="display:flex;flex-direction:column;gap:0.9rem;">
            <div>
              <label class="emerg-label">1. Select Emergency Type *</label>
              <div class="emerg-type-grid">
                ${INCIDENT_TYPES.map((t) => `
                  <button type="button" class="emerg-type-btn" data-type="${t.id}">
                    <span>${t.icon}</span><span>${esc(t.label)}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- CAR ACCIDENT TIP + PLATE NUMBER -->
            <div id="emerg-car-section" style="display:none;">
              <div class="emerg-car-tip">
                <strong>📸 Important Vehicle Accident Tip:</strong> Make sure you <strong>capture or write down the vehicle plate number</strong> (and color/model if safe) before submitting any car-related accident report.
                <div class="emerg-car-fields">
                  <div>
                    <label class="emerg-label" for="emerg-plate-number" style="color:inherit;">Vehicle Plate Number</label>
                    <input type="text" class="form-control" id="emerg-plate-number" placeholder="e.g. KJA-452XY" style="text-transform:uppercase;">
                  </div>
                  <div>
                    <label class="emerg-label" for="emerg-vehicle-desc" style="color:inherit;">Vehicle Color / Model (Optional)</label>
                    <input type="text" class="form-control" id="emerg-vehicle-desc" placeholder="e.g. Black Toyota Corolla">
                  </div>
                </div>
              </div>
            </div>

            <!-- LEVEL OF ALERT (FOR FIGHT / ROBBERY / HARASSMENT / OTHER) -->
            <div id="emerg-alert-level-section">
              <label class="emerg-label">2. Level of Alert *</label>
              <div class="emerg-level-grid">
                ${ALERT_LEVELS.map((lv) => `
                  <button type="button" class="emerg-level-btn" data-level="${lv.id}">
                    <strong>${lv.badge} ${esc(lv.title)}</strong>
                    <span>${esc(lv.desc)}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <div>
              <label class="emerg-label" for="emerg-location">Campus Location *</label>
              <input type="text" class="form-control" id="emerg-location" placeholder="e.g. Senate Building Car Park, Main Gate, Hostel Road" required>
              <div class="emerg-chips">
                ${QUICK_HOTSPOTS.map((spot) => `<button type="button" class="emerg-chip" data-spot="${esc(spot)}">${esc(spot)}</button>`).join('')}
              </div>
            </div>

            <div class="emerg-tools-row">
              <button type="button" class="emerg-mini-btn" id="emerg-btn-gps">📍 Pin Live GPS</button>
              <button type="button" class="emerg-mini-btn" id="emerg-btn-medical">🚑 Medical Aid Needed</button>
              <label class="emerg-mini-btn" for="emerg-photo-input" style="margin:0;">📷 Snap / Photo</label>
              <input type="file" id="emerg-photo-input" accept="image/*" capture="environment" style="display:none;">
            </div>
            <div id="emerg-capture-feedback" style="font-size:0.76rem;color:var(--text-muted);display:none;"></div>

            <div>
              <label class="emerg-label" for="emerg-description">What is happening? (Details / Suspect / Number of People)</label>
              <textarea class="form-control" id="emerg-description" rows="3" placeholder="Give brief details so Campus Security knows what to expect..."></textarea>
            </div>

            <button type="submit" class="btn-emergency-red" id="emerg-submit-btn" style="width:100%;padding:0.85rem 1rem;font-size:0.94rem;">
              🚨 Send Emergency Alert Now
            </button>
          </form>

          <div id="emerg-pane-history" style="display:none;flex-direction:column;gap:0.7rem;">
            <div id="emerg-history-list"></div>
          </div>

          <div id="emerg-pane-confirm" class="emerg-confirm-box" style="display:none;">
            <div style="font-size:2.4rem;">🛡️</div>
            <h3 style="margin:0.35rem 0 0.25rem;color:#b91c1c;">Emergency Alert Transmitted!</h3>
            <p style="font-size:0.86rem;color:var(--text-muted);margin:0;">Campus Security &amp; SAT Command have received your report.</p>
            <div class="emerg-confirm-code" id="emerg-confirm-code">#EMG-000000</div>
            <div style="display:flex;gap:0.55rem;justify-content:center;flex-wrap:wrap;margin-top:0.5rem;">
              <a href="tel:09037273454" class="btn-emergency-red" style="padding:0.65rem 1.1rem;text-decoration:none;font-size:0.86rem;">📞 Call SAT Hotline</a>
              <button type="button" class="btn btn-secondary" id="emerg-view-history-btn">View My Alerts</button>
              <button type="button" class="btn btn-primary" id="emerg-confirm-done-btn">Done</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    modalReady = true;

    const closeModal = () => backdrop.classList.remove('active');
    document.getElementById('emerg-close-btn').addEventListener('click', closeModal);
    document.getElementById('emerg-confirm-done-btn').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });

    backdrop.querySelectorAll('.emerg-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchEmergencyTab(btn.dataset.tab));
    });

    backdrop.querySelectorAll('.emerg-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedType = btn.dataset.type;
        syncConditionalSections();
      });
    });

    backdrop.querySelectorAll('.emerg-level-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedLevel = btn.dataset.level;
        syncConditionalSections();
      });
    });

    backdrop.querySelectorAll('.emerg-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const loc = document.getElementById('emerg-location');
        if (loc) loc.value = chip.dataset.spot;
      });
    });

    const gpsBtn = document.getElementById('emerg-btn-gps');
    const feedbackEl = document.getElementById('emerg-capture-feedback');
    const refreshFeedback = () => {
      const parts = [];
      if (capturedCoords) parts.push(`📍 GPS pinned (${capturedCoords.lat.toFixed(4)}, ${capturedCoords.lng.toFixed(4)})`);
      if (medicalNeeded) parts.push('🚑 Medical aid flagged');
      if (capturedImage) parts.push('📷 Photo attached');
      if (feedbackEl) {
        feedbackEl.textContent = parts.join('  •  ');
        feedbackEl.style.display = parts.length ? 'block' : 'none';
      }
    };

    gpsBtn.addEventListener('click', () => {
      if (!navigator.geolocation) {
        notify('GPS location is not supported on this browser.', 'warning');
        return;
      }
      gpsBtn.textContent = '📍 Locating...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          capturedCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          gpsBtn.textContent = '📍 GPS Pinned';
          gpsBtn.classList.add('active');
          refreshFeedback();
        },
        () => {
          gpsBtn.textContent = '📍 Pin Live GPS';
          notify('Could not read GPS location. Please type your campus location.', 'warning');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    const medBtn = document.getElementById('emerg-btn-medical');
    medBtn.addEventListener('click', () => {
      medicalNeeded = !medicalNeeded;
      medBtn.classList.toggle('active', medicalNeeded);
      refreshFeedback();
    });

    const photoInput = document.getElementById('emerg-photo-input');
    photoInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      capturedImage = await compressEmergencyPhoto(file);
      refreshFeedback();
    });

    document.getElementById('emerg-view-history-btn').addEventListener('click', () => switchEmergencyTab('history'));

    document.getElementById('emerg-pane-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const token = localStorage.getItem('lcu_findme_token');
      if (!token) {
        notify('Please sign in first to submit a campus emergency alert.', 'error');
        return;
      }

      const location = document.getElementById('emerg-location').value.trim();
      if (!location) {
        notify('Please enter the campus location of the incident.', 'warning');
        return;
      }

      const isCar = selectedType === 'car_accident';
      const plateVal = isCar ? document.getElementById('emerg-plate-number').value.trim().toUpperCase() : '';
      const vehicleDescVal = isCar ? document.getElementById('emerg-vehicle-desc').value.trim() : '';

      if (isCar && !plateVal && !capturedImage) {
        const proceed = confirm(
          'Vehicle Plate Number Tip:\n\nYou have not entered a vehicle plate number or photo yet. If it is safe to check the plate number, tap Cancel to add it — or tap OK to send this emergency alert right now.'
        );
        if (!proceed) {
          document.getElementById('emerg-plate-number').focus();
          return;
        }
      }

      const submitBtn = document.getElementById('emerg-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = '🚨 Transmitting Alert...';

      const dispatchLoaderDone = showSharpEmergencyLoader('Transmitting Emergency Alert');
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
              description: document.getElementById('emerg-description').value.trim(),
              image: capturedImage
            })
          }),
          dispatchLoaderDone
        ]);

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Failed to submit emergency alert.');
        }

        document.getElementById('emerg-confirm-code').textContent = data.report?.dispatchCode || '#EMG-SENT';
        document.getElementById('emerg-pane-form').style.display = 'none';
        document.getElementById('emerg-pane-history').style.display = 'none';
        document.getElementById('emerg-pane-confirm').style.display = 'block';

        // Reset form fields cleanly for next alert
        document.getElementById('emerg-pane-form').reset();
        capturedCoords = null;
        capturedImage = '';
        medicalNeeded = false;
        gpsBtn.classList.remove('active');
        gpsBtn.textContent = '📍 Pin Live GPS';
        medBtn.classList.remove('active');
        refreshFeedback();
        loadMyEmergencyReports();
        notify('Emergency alert sent to Campus Security!', 'success');
      } catch (err) {
        await dispatchLoaderDone;
        notify(err.message || 'Connection error sending alert. Call 09037273454 if urgent.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚨 Send Emergency Alert Now';
      }
    });

    syncConditionalSections();
  }

  /**
   * Show the sharp official-logo loading state strictly for 1.5s (1260ms hold + 240ms fade, zero hang).
   */
  function showSharpEmergencyLoader(subtitle) {
    injectStyles();
    let loader = document.getElementById('lcu-emerg-loader');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'lcu-emerg-loader';
      loader.className = 'lcu-emerg-loader';
      loader.setAttribute('role', 'status');
      loader.setAttribute('aria-live', 'polite');
      loader.innerHTML = `
        <div class="lcu-emerg-loader-crest">
          <div class="lcu-emerg-loader-ring"></div>
          <div class="lcu-emerg-loader-logo">
            <img src="logo.png" alt="LCU FindMe Official Logo">
          </div>
        </div>
        <div class="lcu-emerg-loader-title">LCU FindMe</div>
        <div class="lcu-emerg-loader-sub" id="lcu-emerg-loader-sub">Preparing Emergency Desk</div>
        <div class="lcu-emerg-loader-track">
          <div class="lcu-emerg-loader-fill" id="lcu-emerg-loader-fill"></div>
        </div>
      `;
      document.body.appendChild(loader);
    }

    const subEl = document.getElementById('lcu-emerg-loader-sub');
    if (subEl) subEl.textContent = subtitle || 'Preparing Emergency Desk';
    const fillEl = document.getElementById('lcu-emerg-loader-fill');
    if (fillEl) {
      fillEl.style.animation = 'none';
      void fillEl.offsetWidth;
      fillEl.style.animation = '';
    }

    loader.classList.remove('fade-out');
    loader.classList.add('active');

    return new Promise((resolve) => {
      setTimeout(() => {
        loader.classList.add('fade-out');
        setTimeout(() => {
          loader.classList.remove('active', 'fade-out');
          resolve();
        }, 240);
      }, 1260);
    });
  }

  window.openEmergencyModal = function openEmergencyModal(initialTab) {
    buildModalDOM();
    switchEmergencyTab(initialTab === 'history' ? 'history' : 'form');
    syncConditionalSections();
    loadMyEmergencyReports();
    showSharpEmergencyLoader('Preparing Emergency Desk').then(() => {
      document.getElementById('lcu-emergency-backdrop')?.classList.add('active');
    });
  };

  window.LCUEmergency = {
    open: (tab) => window.openEmergencyModal(tab),
    openHistory: () => window.openEmergencyModal('history'),
    bindButtons: (ids) => {
      injectStyles();
      (ids || []).forEach((id) => {
        const el = document.getElementById(id);
        if (el && !el.dataset.emergBound) {
          el.dataset.emergBound = '1';
          el.addEventListener('click', (e) => {
            e.preventDefault();
            window.openEmergencyModal('form');
          });
        }
      });
    }
  };
})();
