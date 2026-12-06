/* =====================================================
   LCU FindMe — Official Verification Pass Generator
   Shared high-DPI PNG pass renderer & cross-device
   downloader (Desktop, Android, iOS Safari & PWA).
   ===================================================== */

(function () {
  'use strict';

  /**
   * Draw a rounded rectangle path on a 2D canvas context.
   */
  function drawPassRoundedRect(ctx, x, y, w, h, r) {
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

  /**
   * Render word-wrapped text onto a 2D canvas context and return final Y offset.
   */
  function drawPassWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || '').split(/\s+/);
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
    if (line.trim()) {
      ctx.fillText(line.trim(), x, y);
    }
    return y;
  }

  /**
   * Truncate single-line text to fit within maxWidth pixels.
   */
  function fitPassText(ctx, value, maxWidth) {
    let str = String(value || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (str.length > 0 && ctx.measureText(str + '...').width > maxWidth) {
      str = str.slice(0, -1);
    }
    return str ? str + '...' : '';
  }

  /**
   * Trigger a reliable browser file download from a Blob or data URL.
   */
  function triggerBrowserDownload(href, fileName, shouldRevoke) {
    const link = document.createElement('a');
    link.href = href;
    link.download = fileName;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      if (shouldRevoke) {
        try { URL.revokeObjectURL(href); } catch (_) { /* ignore */ }
      }
    }, 15000);
  }

  /**
   * Open an inline save/share preview sheet for iOS Home-Screen PWAs where
   * WebKit standalone mode suppresses <a download> prompts.
   */
  function openStandalonePassSheet(blob, dataUrl, fileName, refCode) {
    const existing = document.getElementById('lcu-pass-preview-overlay');
    if (existing) existing.remove();

    const previewUrl = blob ? URL.createObjectURL(blob) : dataUrl;
    const overlay = document.createElement('div');
    overlay.id = 'lcu-pass-preview-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:99999',
      'background:rgba(15,23,42,0.82)', 'backdrop-filter:blur(6px)',
      'display:flex', 'align-items:center', 'justify-content:center',
      'padding:16px', 'overflow-y:auto'
    ].join(';');

    const card = document.createElement('div');
    card.style.cssText = [
      'width:100%', 'max-width:440px', 'background:#ffffff', 'color:#0f172a',
      'border-radius:18px', 'padding:16px', 'box-shadow:0 24px 48px rgba(0,0,0,0.35)',
      'text-align:center', 'font-family:Inter,system-ui,-apple-system,sans-serif'
    ].join(';');

    const title = document.createElement('div');
    title.textContent = `Verification Pass ${refCode}`;
    title.style.cssText = 'font-weight:800;font-size:1rem;color:#1e3a8a;margin-bottom:4px;';

    const hint = document.createElement('p');
    hint.textContent = 'Tap Save / Share Pass below, or press & hold the pass image to save to Photos.';
    hint.style.cssText = 'font-size:0.8rem;color:#475569;margin:0 0 12px 0;line-height:1.4;';

    const img = document.createElement('img');
    img.src = previewUrl;
    img.alt = `LCU Verification Pass ${refCode}`;
    img.style.cssText = 'width:100%;height:auto;border-radius:12px;border:1px solid #cbd5e1;display:block;margin-bottom:12px;';

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';

    if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.textContent = 'Save / Share Pass';
      shareBtn.style.cssText = 'flex:1.3;min-height:44px;border:none;border-radius:10px;background:#1a56db;color:#fff;font-weight:700;font-size:0.88rem;cursor:pointer;padding:0 12px;';
      shareBtn.addEventListener('click', async () => {
        try {
          const file = new File([blob], fileName, { type: 'image/png' });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: `LCU Verification Pass ${refCode}` });
            return;
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
        triggerBrowserDownload(previewUrl, fileName, false);
      });
      actions.appendChild(shareBtn);
    } else {
      const dlLink = document.createElement('a');
      dlLink.href = previewUrl;
      dlLink.download = fileName;
      dlLink.textContent = 'Download PNG';
      dlLink.style.cssText = 'flex:1.3;min-height:44px;border-radius:10px;background:#1a56db;color:#fff;font-weight:700;font-size:0.88rem;text-decoration:none;display:flex;align-items:center;justify-content:center;padding:0 12px;';
      actions.appendChild(dlLink);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Done';
    closeBtn.style.cssText = 'flex:1;min-height:44px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;color:#0f172a;font-weight:700;font-size:0.88rem;cursor:pointer;padding:0 12px;';
    const cleanup = () => {
      overlay.remove();
      if (blob && previewUrl.startsWith('blob:')) {
        setTimeout(() => { try { URL.revokeObjectURL(previewUrl); } catch (_) {} }, 1000);
      }
    };
    closeBtn.addEventListener('click', cleanup);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cleanup(); });

    actions.appendChild(closeBtn);
    card.append(title, hint, img, actions);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  /**
   * Generate and download an official high-resolution PNG Verification Pass
   * for presenting at the LCU Student Ambassador Unit / SAT Secretariat Office.
   *
   * @param {Object} item - Found/claimed item document
   * @param {string} claimantName - Verified claimant name
   * @param {string} claimantMatric - Verified matric or staff ID
   */
  window.downloadAmbassadorSlip = function downloadAmbassadorSlip(item, claimantName, claimantMatric) {
    const safeItem = item || {};
    const refCode = `#${String(safeItem._id || safeItem.id || 'LCU-VERIF').slice(-6).toUpperCase()}`;
    const now = new Date();
    const issueDate = `${now.toLocaleDateString()} at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const W = 750;
    const H = 790;
    const scale = 2; // 2x Retina export (1500x1580) for sharp mobile display & print
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (typeof window.showToast === 'function') {
        window.showToast('Unable to generate verification pass on this browser.', 'error');
      }
      return;
    }
    ctx.scale(scale, scale);

    const fontSans = 'Plus Jakarta Sans, Inter, system-ui, -apple-system, sans-serif';

    // Background & outer institutional border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1a56db';
    ctx.lineWidth = 4;
    drawPassRoundedRect(ctx, 20, 20, W - 40, H - 40, 20);
    ctx.stroke();

    // Header
    ctx.fillStyle = '#1a56db';
    ctx.font = `bold 26px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText('LEAD CITY UNIVERSITY', W / 2, 74);

    ctx.fillStyle = '#475569';
    ctx.font = `600 13px ${fontSans}`;
    ctx.fillText('Student Ambassador Unit & SAT Secretariat • Official Verification Pass', W / 2, 99);

    // Gold dashed divider
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, 120);
    ctx.lineTo(W - 50, 120);
    ctx.stroke();
    ctx.restore();

    // Reference Pass Code badge
    ctx.fillStyle = '#eff6ff';
    drawPassRoundedRect(ctx, 60, 144, W - 120, 78, 12);
    ctx.fill();
    ctx.strokeStyle = '#1a56db';
    ctx.lineWidth = 1.5;
    drawPassRoundedRect(ctx, 60, 144, W - 120, 78, 12);
    ctx.stroke();

    ctx.fillStyle = '#1a56db';
    ctx.font = `bold 11px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText('VERIFICATION REFERENCE PASS CODE', W / 2, 171);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(refCode, W / 2, 206);

    // Claimant & Item Metadata Grid
    const infoStartY = 256;
    const col1X = 72;
    const col2X = W / 2 + 16;
    const infoItems = [
      { label: 'CLAIMANT NAME', value: claimantName || 'LCU Member', x: col1X },
      { label: 'MATRIC / STAFF ID', value: claimantMatric || 'N/A', x: col2X },
      { label: 'ITEM TITLE', value: safeItem.title || 'Misplaced Item', x: col1X },
      { label: 'ITEM CATEGORY', value: String(safeItem.category || 'General').toUpperCase(), x: col2X },
      { label: 'LOGGED LOCATION', value: safeItem.location || 'Campus', x: col1X },
      { label: 'PASS ISSUED DATE', value: issueDate, x: col2X }
    ];

    infoItems.forEach((info, i) => {
      const y = infoStartY + Math.floor(i / 2) * 64;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748b';
      ctx.font = `bold 11px ${fontSans}`;
      ctx.fillText(info.label, info.x, y);

      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 15px ${fontSans}`;
      ctx.fillText(fitPassText(ctx, info.value, 285), info.x, y + 21);
    });

    // Action Required Banner
    const bannerY = infoStartY + 3 * 64 + 14;
    ctx.fillStyle = '#fffbeb';
    drawPassRoundedRect(ctx, 50, bannerY, W - 100, 102, 12);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    drawPassRoundedRect(ctx, 50, bannerY, W - 100, 102, 12);
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = `bold 13px ${fontSans}`;
    ctx.textAlign = 'left';
    ctx.fillText('ACTION REQUIRED — SAT OFFICE / STUDENT AMBASSADOR UNIT (09037273454)', 72, bannerY + 28);

    ctx.font = `13px ${fontSans}`;
    drawPassWrappedText(
      ctx,
      'Present this pass with your physical LCU Student/Staff ID at the SAT Office (Sports Complex, close to the Senate Building • President Uthman & General Secretary) to verify ownership and collect your item.',
      72,
      bannerY + 50,
      W - 144,
      19
    );

    // Verification Steps Strip
    const stepsY = bannerY + 118;
    ctx.fillStyle = '#f8fafc';
    drawPassRoundedRect(ctx, 50, stepsY, W - 100, 74, 10);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    drawPassRoundedRect(ctx, 50, stepsY, W - 100, 74, 10);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = `bold 11px ${fontSans}`;
    ctx.fillText('HOW TO USE THIS PASS AT PICKUP', 72, stepsY + 25);
    ctx.fillStyle = '#475569';
    ctx.font = `600 12.5px ${fontSans}`;
    ctx.fillText(`1. Save/open this PNG on your phone   •   2. Bring physical LCU ID   •   3. Match Ref ${refCode} at SAT Desk`, 72, stepsY + 49);

    // Footer separator & caption
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(50, H - 78);
    ctx.lineTo(W - 50, H - 78);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `11px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText('Official LCU FindMe Verification Pass • Lead City University Campus Recovery Portal', W / 2, H - 54);
    ctx.fillText(`Generated: ${now.toISOString().slice(0, 10)} • Ref ${refCode}`, W / 2, H - 36);

    const fileName = `LCU_Verification_Pass_${refCode.replace('#', '')}.png`;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.navigator.standalone === true ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);

    const notifySuccess = () => {
      if (typeof window.showToast === 'function') {
        window.showToast('Verification pass downloaded! Check your device Downloads folder.', 'success');
      }
    };

    const fallbackToDataUrl = () => {
      try {
        const dataUrl = canvas.toDataURL('image/png');
        if (isIOS && isStandalone) {
          openStandalonePassSheet(null, dataUrl, fileName, refCode);
          return;
        }
        triggerBrowserDownload(dataUrl, fileName, false);
        notifySuccess();
      } catch (err) {
        if (typeof window.showToast === 'function') {
          window.showToast('Could not export pass image. Please screenshot your reference code.', 'error');
        }
      }
    };

    if (typeof canvas.toBlob === 'function') {
      try {
        canvas.toBlob((blob) => {
          if (!blob) {
            fallbackToDataUrl();
            return;
          }
          if (isIOS && isStandalone) {
            openStandalonePassSheet(blob, null, fileName, refCode);
            return;
          }
          const blobUrl = URL.createObjectURL(blob);
          triggerBrowserDownload(blobUrl, fileName, true);
          notifySuccess();
        }, 'image/png');
      } catch (_) {
        fallbackToDataUrl();
      }
    } else {
      fallbackToDataUrl();
    }
  };
})();
