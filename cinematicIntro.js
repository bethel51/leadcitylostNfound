/* =====================================================
   LCUFindme — 5.6s Cinematic Animated Loading Experience
   Independent presentation layer for initial homepage load.
   Does not alter layout, routing, auth, or API calls.
   ===================================================== */

(function (global) {
  'use strict';

  const SESSION_KEY = 'lcu_findme_intro_dismissed';
  const TOTAL_HOLD_MS = 5050;
  const FADE_OUT_MS = 600;
  const MAX_FAILSAFE_MS = 6000;

  // Individual letter vectors (scatter direction, subtle rotation, micro-scale depth, timing offset)
  const LETTER_CONFIG = [
    { ch: 'L', cls: '',          lx: '-84px',  ly: '-42px', rot: '-16deg', sc: '0.86', op: '0.78', blur: '1.1px', delay: '0.32s' },
    { ch: 'c', cls: '',          lx: '-46px',  ly: '38px',  rot: '11deg',  sc: '0.94', op: '0.86', blur: '0.5px', delay: '0.36s' },
    { ch: 'u', cls: '',          lx: '-18px',  ly: '-54px', rot: '-9deg',  sc: '0.88', op: '0.80', blur: '0.9px', delay: '0.40s' },
    { ch: 'F', cls: 'is-findme', lx: '12px',   ly: '44px',  rot: '13deg',  sc: '1.05', op: '0.90', blur: '0.2px', delay: '0.34s' },
    { ch: 'i', cls: 'is-findme', lx: '30px',   ly: '-48px', rot: '-12deg', sc: '0.84', op: '0.76', blur: '1.2px', delay: '0.42s' },
    { ch: 'n', cls: 'is-findme', lx: '48px',   ly: '34px',  rot: '8deg',   sc: '0.95', op: '0.86', blur: '0.4px', delay: '0.38s' },
    { ch: 'd', cls: 'is-findme', lx: '64px',   ly: '-36px', rot: '-11deg', sc: '0.90', op: '0.82', blur: '0.8px', delay: '0.44s' },
    { ch: 'm', cls: 'is-findme', lx: '82px',   ly: '40px',  rot: '10deg',  sc: '0.96', op: '0.88', blur: '0.3px', delay: '0.35s' },
    { ch: 'e', cls: 'is-findme', lx: '102px',  ly: '-28px', rot: '15deg',  sc: '0.87', op: '0.79', blur: '1.0px', delay: '0.41s' }
  ];

  // Lightweight particle trajectories moving around the letters & converging cleanly
  const PARTICLES = [
    { px: '-150px', py: '-65px', size: '2.5px', delay: '1.05s', color: 'rgba(147,197,253,0.85)' },
    { px: '148px',  py: '-58px', size: '3px',   delay: '1.12s', color: 'rgba(212,175,55,0.82)' },
    { px: '-122px', py: '72px',  size: '2.5px', delay: '1.18s', color: 'rgba(248,250,252,0.75)' },
    { px: '132px',  py: '70px',  size: '2px',   delay: '1.08s', color: 'rgba(96,165,250,0.9)' },
    { px: '-70px',  py: '-98px', size: '2px',   delay: '1.24s', color: 'rgba(212,175,55,0.75)' },
    { px: '68px',   py: '-92px', size: '2.5px', delay: '1.15s', color: 'rgba(147,197,253,0.85)' },
    { px: '-185px', py: '8px',   size: '3px',   delay: '1.22s', color: 'rgba(96,165,250,0.8)' },
    { px: '188px',  py: '-10px', size: '2.5px', delay: '1.10s', color: 'rgba(248,250,252,0.7)' },
    { px: '-42px',  py: '96px',  size: '2.5px', delay: '1.26s', color: 'rgba(147,197,253,0.82)' },
    { px: '52px',   py: '92px',  size: '2px',   delay: '1.19s', color: 'rgba(212,175,55,0.78)' },
    { px: '-105px', py: '-35px', size: '2px',   delay: '1.30s', color: 'rgba(248,250,252,0.68)' },
    { px: '108px',  py: '32px',  size: '2.5px', delay: '1.28s', color: 'rgba(96,165,250,0.82)' }
  ];

  let finished = false;
  let holdTimer = null;
  let fadeTimer = null;
  let failsafeTimer = null;

  function unlockBodyScroll() {
    document.documentElement.classList.remove('cinematic-intro-active', 'intro-locked');
    document.documentElement.classList.add('intro-already-dismissed');
    if (document.body) {
      document.body.classList.remove('intro-locked');
    }
    const legacyOverlay = document.getElementById('intro-split-overlay');
    if (legacyOverlay) {
      legacyOverlay.classList.add('split-open', 'hidden');
    }
  }

  function finishIntro(instant = false) {
    if (finished) return;
    finished = true;

    clearTimeout(holdTimer);
    clearTimeout(fadeTimer);
    clearTimeout(failsafeTimer);

    try {
      sessionStorage.setItem(SESSION_KEY, 'true');
    } catch {}

    const overlay = document.getElementById('lcu-cinematic-loader');
    if (!overlay || instant) {
      if (overlay) overlay.classList.add('is-done');
      unlockBodyScroll();
      return;
    }

    unlockBodyScroll();
    overlay.classList.add('is-exiting');
    fadeTimer = setTimeout(() => {
      overlay.classList.add('is-done');
    }, FADE_OUT_MS);
  }

  function mountIntroStage() {
    const overlay = document.getElementById('lcu-cinematic-loader');
    if (!overlay) {
      unlockBodyScroll();
      return;
    }

    const isMobile = window.innerWidth <= 640;
    const scaleFactor = isMobile ? 0.56 : 1;

    const scalePx = (val) => {
      const n = parseFloat(val);
      return `${Math.round(n * scaleFactor)}px`;
    };

    const lettersHtml = LETTER_CONFIG.map((l) => {
      const style = [
        `--lx:${scalePx(l.lx)}`,
        `--ly:${scalePx(l.ly)}`,
        `--lrot:${l.rot}`,
        `--lsc:${l.sc}`,
        `--lop:${l.op}`,
        `--lblur:${l.blur}`,
        `animation-delay:${l.delay}`
      ].join(';');
      return `<span class="lcu-letter ${l.cls}" style="${style}">${l.ch}</span>`;
    }).join('');

    const particlesHtml = PARTICLES.map((p) => {
      const style = [
        `--px:${scalePx(p.px)}`,
        `--py:${scalePx(p.py)}`,
        `--psz:${p.size}`,
        `--pdelay:${p.delay}`,
        `--pcol:${p.color}`
      ].join(';');
      return `<span class="lcu-particle" style="${style}" aria-hidden="true"></span>`;
    }).join('');

    overlay.innerHTML = `
      <div class="lcu-cinematic-ambient" aria-hidden="true"></div>

      <div class="lcu-discovery-layer" aria-hidden="true">
        <div class="lcu-horizon-beam"></div>
        <svg class="lcu-discovery-svg" viewBox="0 0 760 360" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="lcuDiscoveryGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.1"/>
              <stop offset="48%" stop-color="#93c5fd" stop-opacity="0.85"/>
              <stop offset="100%" stop-color="#d4af37" stop-opacity="0.7"/>
            </linearGradient>
          </defs>
          <path class="lcu-discovery-path" d="M 90 220 Q 250 110 380 180 T 670 140"/>
          <path class="lcu-discovery-path lcu-discovery-path-alt" d="M 135 125 Q 290 250 380 180 T 635 235"/>
          <g class="lcu-node-pin lcu-node-1">
            <circle cx="90" cy="220" r="3.5" fill="#93c5fd"/>
            <circle cx="90" cy="220" r="8" stroke="#60a5fa" stroke-opacity="0.35" stroke-width="1"/>
          </g>
          <g class="lcu-node-pin lcu-node-2">
            <circle cx="135" cy="125" r="3" fill="#d4af37"/>
            <circle cx="135" cy="125" r="7" stroke="#d4af37" stroke-opacity="0.32" stroke-width="1"/>
          </g>
          <g class="lcu-node-pin lcu-node-3">
            <circle cx="670" cy="140" r="3.5" fill="#93c5fd"/>
            <circle cx="670" cy="140" r="8" stroke="#60a5fa" stroke-opacity="0.35" stroke-width="1"/>
          </g>
          <g class="lcu-node-pin lcu-node-4">
            <circle cx="635" cy="235" r="3" fill="#d4af37"/>
            <circle cx="635" cy="235" r="7" stroke="#d4af37" stroke-opacity="0.32" stroke-width="1"/>
          </g>
        </svg>
      </div>

      <div class="lcu-particles-layer" aria-hidden="true">${particlesHtml}</div>

      <div class="lcu-cinematic-stage">
        <div class="lcu-emblem-stage">
          <div class="lcu-emblem-ring" aria-hidden="true"></div>
          <div class="lcu-emblem-shell">
            <img src="logo.png?v=3" alt="Lead City University Official Crest">
          </div>
        </div>
        <div class="lcu-wordmark-wrap">
          <div class="lcu-wordmark" aria-label="LcuFindme">${lettersHtml}</div>
          <div class="lcu-wordmark-sheen" aria-hidden="true"></div>
        </div>
        <div class="lcu-tagline-divider" aria-hidden="true"></div>
        <div class="lcu-cinematic-tagline">Lost Today, Found Together</div>
      </div>

      <div class="lcu-cinematic-foot">
        <div class="lcu-cinematic-bar-track" aria-hidden="true">
          <div class="lcu-cinematic-bar-fill"></div>
        </div>
        <button type="button" class="lcu-skip-btn" id="btn-skip-cinematic-intro" aria-label="Skip opening animation">Skip</button>
      </div>
    `;

    overlay.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.getElementById('btn-skip-cinematic-intro')?.addEventListener('click', () => finishIntro(false));

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targetDuration = reducedMotion ? 1350 : TOTAL_HOLD_MS;

    holdTimer = setTimeout(() => finishIntro(false), targetDuration);
    failsafeTimer = setTimeout(() => finishIntro(true), MAX_FAILSAFE_MS);
  }

  function init() {
    let alreadyDismissed = false;
    try {
      alreadyDismissed = sessionStorage.getItem(SESSION_KEY) === 'true';
    } catch {}

    const params = new URLSearchParams(window.location.search);
    if (alreadyDismissed || params.get('login') === 'required' || localStorage.getItem('lcu_findme_token')) {
      finishIntro(true);
      return;
    }

    document.documentElement.classList.add('cinematic-intro-active');
    if (document.getElementById('lcu-cinematic-loader')) {
      mountIntroStage();
    } else if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountIntroStage, { once: true });
    } else {
      mountIntroStage();
    }
  }

  global.LCUCinematicIntro = {
    dismiss: finishIntro
  };

  init();
})(window);
