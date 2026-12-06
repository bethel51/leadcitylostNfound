/* =====================================================
   LCU FindMe — Animated Custody & Recovery Progress UI
   Shared interactive SVG stepper & rAF animation engine
   used by item.html (item.js) and dashboard.html (dashboard.js).
   ===================================================== */

(function () {
  'use strict';

  const STAGE_ICONS = {
    reported: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>',
    custody: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    matching: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35"/></svg>',
    verification: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
    returned: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>',
    check: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Compute structured Custody & Recovery stages for either Found or Lost items.
   */
  function computeStages(item, myClaim) {
    const safeItem = item || {};
    const isReturned = safeItem.status === 'returned';
    const isFound = safeItem.type === 'found';
    const hasClaims = Boolean(myClaim) ||
      (safeItem.claimsCount && safeItem.claimsCount > 0) ||
      (Array.isArray(safeItem.verificationClaims) && safeItem.verificationClaims.length > 0);

    if (isFound) {
      const activeIdx = isReturned ? 3 : (hasClaims ? 2 : 1);
      const targetPct = isReturned ? 100 : (hasClaims ? 67 : 33);
      const stages = [
        {
          key: 'reported',
          label: 'Reported',
          note: 'Found item logged into the LCU FindMe campus recovery registry.',
          state: 'completed'
        },
        {
          key: 'custody',
          label: 'In Custody',
          note: 'Secured & indexed for campus directory search and SAT desk custody.',
          state: activeIdx >= 2 || isReturned ? 'completed' : 'active'
        },
        {
          key: 'verification',
          label: 'Verification',
          note: hasClaims
            ? 'Ownership claim submitted and under physical/code verification review at SAT.'
            : 'Ready for rightful owner to submit proof of ownership.',
          state: isReturned ? 'completed' : (hasClaims ? 'active' : 'upcoming')
        },
        {
          key: 'returned',
          label: 'Returned',
          note: 'Handover verified and item returned to rightful owner.',
          state: isReturned ? 'completed' : 'upcoming'
        }
      ];
      return { stages, activeIdx, targetPct, isReturned };
    }

    const activeIdx = isReturned ? 2 : 1;
    const targetPct = isReturned ? 100 : 50;
    const stages = [
      {
        key: 'reported',
        label: 'Reported',
        note: 'Missing item alert published across Student & Staff recovery portals.',
        state: 'completed'
      },
      {
        key: 'matching',
        label: 'Matching',
        note: 'Actively matching against campus found reports, alerts, and SAT desk intake.',
        state: isReturned ? 'completed' : 'active'
      },
      {
        key: 'returned',
        label: 'Returned',
        note: 'Owner reunited with item and recovery record closed.',
        state: isReturned ? 'completed' : 'upcoming'
      }
    ];
    return { stages, activeIdx, targetPct, isReturned };
  }

  /**
   * Render upgraded HTML markup for the Custody & Recovery Progress card.
   * Note: Track spans strictly between the center of the first and last node
   * and every circle uses a solid opaque background so lines never bleed through.
   */
  function buildHTML(item, myClaim, options) {
    const opts = options || {};
    const { stages, activeIdx, targetPct, isReturned } = computeStages(item, myClaim);
    const stepCount = stages.length;
    const edgeInsetPct = (50 / stepCount).toFixed(3); // Centers of 1st and Nth flex:1 steps
    // Fill ratio along the center-to-center track (0..1)
    const trackRatio = isReturned ? 1 : (activeIdx / (stepCount - 1));
    const currentStage = stages[activeIdx] || stages[0];
    const statusText = isReturned ? 'Completed' : currentStage.label;
    const badgeClass = isReturned ? 'is-complete' : 'is-active';

    const stepsHtml = stages.map((st, idx) => {
      const iconHtml = st.state === 'completed'
        ? STAGE_ICONS.check
        : (STAGE_ICONS[st.key] || STAGE_ICONS.reported);
      return `
        <button type="button"
          class="ct-step ${st.state}"
          data-ct-index="${idx}"
          data-ct-label="${esc(st.label)}"
          data-ct-note="${esc(st.note)}"
          aria-label="${esc(st.label)} stage">
          <div class="ct-node-wrap">
            ${st.state === 'active' ? '<span class="ct-beacon" aria-hidden="true"></span>' : ''}
            <span class="ct-node">${iconHtml}</span>
          </div>
          <span class="ct-label">${esc(st.label)}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="ct-card${opts.fullWidthGrid ? ' ct-grid-full' : ''}" data-ct-root data-ct-target-pct="${targetPct}" data-ct-track-ratio="${trackRatio}" data-ct-active="${activeIdx}">
        <div class="ct-top-row">
          <div class="ct-title-wrap">
            <span class="ct-title-dot ${badgeClass}" aria-hidden="true"></span>
            <h3 class="ct-title">${esc(opts.title || 'Custody & Recovery Progress')}</h3>
          </div>
          <div class="ct-meta-pill ${badgeClass}">
            <span class="ct-meta-stage">${esc(statusText)}</span>
            <span class="ct-meta-sep">&bull;</span>
            <span class="ct-meta-pct" data-ct-pct>0%</span>
          </div>
        </div>

        <div class="ct-stepper" style="--ct-edge-inset: ${edgeInsetPct}%;">
          <div class="ct-track-bg" aria-hidden="true">
            <div class="ct-track-fill${isReturned ? ' is-complete' : ''}" data-ct-fill style="transform: scaleX(0);"></div>
          </div>
          <div class="ct-steps-row">
            ${stepsHtml}
          </div>
        </div>

        <div class="ct-detail-banner" data-ct-banner>
          <span class="ct-detail-step-pill" data-ct-step-tag>Step ${activeIdx + 1} of ${stepCount}</span>
          <span class="ct-detail-text" data-ct-note-text>${esc(currentStage.note)}</span>
        </div>
      </div>
    `;
  }

  /**
   * Animate the progress fill, completion counter, staggered step nodes,
   * and bind interactive tap/click stage inspection.
   */
  function animate(scopeEl) {
    const container = scopeEl || document;
    const roots = container.matches && container.matches('[data-ct-root]')
      ? [container]
      : Array.from(container.querySelectorAll('[data-ct-root]'));

    const reduceMotion = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    roots.forEach((root) => {
      if (root.dataset.ctAnimated === '1') return;
      root.dataset.ctAnimated = '1';

      const targetPct = Math.max(0, Math.min(100, Number(root.dataset.ctTargetPct || 0)));
      const trackRatio = Math.max(0, Math.min(1, Number(root.dataset.ctTrackRatio || 0)));
      const fillEl = root.querySelector('[data-ct-fill]');
      const pctEl = root.querySelector('[data-ct-pct]');
      const stepEls = Array.from(root.querySelectorAll('.ct-step'));
      const noteEl = root.querySelector('[data-ct-note-text]');
      const tagEl = root.querySelector('[data-ct-step-tag]');
      const bannerEl = root.querySelector('[data-ct-banner]');

      // Bind interactive click/tap to preview each stage's meaning smoothly
      stepEls.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          stepEls.forEach((s) => s.classList.remove('is-selected'));
          btn.classList.add('is-selected');
          if (tagEl) tagEl.textContent = `Step ${idx + 1} of ${stepEls.length} • ${btn.dataset.ctLabel || ''}`;
          if (noteEl) noteEl.textContent = btn.dataset.ctNote || '';
          if (bannerEl) {
            bannerEl.classList.remove('ct-banner-pulse');
            void bannerEl.offsetWidth;
            bannerEl.classList.add('ct-banner-pulse');
          }
        });
      });

      if (reduceMotion) {
        if (fillEl) fillEl.style.transform = `scaleX(${trackRatio})`;
        if (pctEl) pctEl.textContent = `${targetPct}%`;
        stepEls.forEach((s) => s.classList.add('is-entered'));
        return;
      }

      // Stagger step entrance smoothly
      stepEls.forEach((step, idx) => {
        setTimeout(() => {
          step.classList.add('is-entered');
        }, 70 + idx * 120);
      });

      // Smooth rAF ease-out progress bar & counter
      const durationMs = 760;
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

      function tick(now) {
        const elapsed = (typeof performance !== 'undefined' ? now : Date.now()) - startTime;
        const rawT = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - rawT, 3); // cubic ease-out

        if (fillEl) fillEl.style.transform = `scaleX(${(trackRatio * eased).toFixed(4)})`;
        if (pctEl) pctEl.textContent = `${Math.round(targetPct * eased)}%`;

        if (rawT < 1) {
          requestAnimationFrame(tick);
        }
      }

      requestAnimationFrame(tick);
    });
  }

  window.LCUCustodyTimeline = { buildHTML, animate };
})();
