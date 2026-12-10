/* =====================================================
   LCU FindMe — Shared 1.5s Official-Logo Transition Loader
   Reuses .login-logo-loader styles from style.css across
   Student, Staff, and Admin dashboards (directory & logout).
   ===================================================== */

(function (global) {
  'use strict';

  let active = false;

  function ensureLoader() {
    let loader = document.getElementById('lcu-shared-logo-loader');
    if (loader) return loader;
    loader = document.createElement('div');
    loader.id = 'lcu-shared-logo-loader';
    loader.className = 'login-logo-loader';
    loader.setAttribute('role', 'status');
    loader.setAttribute('aria-live', 'polite');
    loader.setAttribute('aria-label', 'Loading');
    loader.innerHTML = `
      <div class="login-loader-crest">
        <div class="login-loader-ring"></div>
        <div class="login-loader-logo-bg">
          <img src="logo.png?v=3" alt="LCU FindMe Official Logo">
        </div>
      </div>
      <div class="login-loader-title">LCU FindMe</div>
      <div class="login-loader-sub" id="lcu-shared-loader-sub">Loading</div>
      <div class="login-loader-track">
        <div class="login-loader-fill" id="lcu-shared-loader-fill"></div>
      </div>
    `;
    document.body.appendChild(loader);
    return loader;
  }

  function startLoaderUI(subtitle) {
    const loader = ensureLoader();
    const subEl = document.getElementById('lcu-shared-loader-sub');
    if (subEl) subEl.textContent = subtitle || 'Loading';

    const fillEl = document.getElementById('lcu-shared-loader-fill');
    if (fillEl) {
      fillEl.style.animation = 'none';
      void fillEl.offsetWidth;
      fillEl.style.animation = '';
    }

    loader.classList.add('active');
    return loader;
  }

  function show(subtitle, onComplete, durationMs = 1500) {
    if (active) return false;
    active = true;

    const loader = startLoaderUI(subtitle);

    setTimeout(() => {
      try {
        if (typeof onComplete === 'function') onComplete();
      } finally {
        loader.classList.remove('active');
        active = false;
      }
    }, durationMs);

    return true;
  }

  async function showWithTask(subtitle, asyncTask, minDurationMs = 1500) {
    if (active) return null;
    active = true;
    const loader = startLoaderUI(subtitle);
    const minWait = new Promise(resolve => setTimeout(resolve, minDurationMs));

    try {
      const taskPromise = typeof asyncTask === 'function' ? asyncTask() : Promise.resolve(asyncTask);
      const [result] = await Promise.all([taskPromise, minWait]);
      return { result, hide: () => { loader.classList.remove('active'); active = false; } };
    } catch (err) {
      await minWait;
      loader.classList.remove('active');
      active = false;
      throw err;
    }
  }

  global.LCULogoLoader = { show, showWithTask };
})(window);
