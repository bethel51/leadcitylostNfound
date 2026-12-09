/* =====================================================
   LCU FindMe — Official LCU Faculties & Building Registry
   Single source of truth for Signup, Profile, and
   Student / Staff Dashboard Welcome Banner visuals.
   ===================================================== */

(function () {
  'use strict';

  const FACULTIES = [
    { name: 'Faculty of Engineering and Technology', image: null },
    { name: 'Faculty of Natural and Applied Sciences', image: 'assets/faculties/faculty-of-natural-applied-sciences.jpg' },
    { name: 'College of Medicine and Health Sciences', image: 'assets/faculties/college-of-medicine.jpg' },
    { name: 'Faculty of Nursing', image: 'assets/faculties/faculty-of-nursing.jpg' },
    { name: 'Faculty of Dentistry', image: 'assets/faculties/faculty-of-dentistry.jpg' },
    { name: 'Faculty of Pharmacy', image: null },
    { name: 'Faculty of Communication and Information Science', image: null },
    { name: 'Faculty of Social Management Sciences', image: 'assets/faculties/faculty-of-social-sciences.jpg' },
    { name: 'Faculty of Law', image: 'assets/faculties/faculty-of-law.jpg' },
    { name: 'Faculty of Arts and Education', image: 'assets/faculties/faculty-of-arts-education.jpg' },
    { name: 'Faculty of Environmental Design and Management', image: 'assets/faculties/faculty-of-environmental-design.jpg' }
  ];

  const STAFF_DIRECTORATES = [
    'Central Administration & Registry',
    'Campus Security & Directorate'
  ];

  const ALIAS_MAP = {
    'engineering': 'Faculty of Engineering and Technology',
    'faculty of engineering': 'Faculty of Engineering and Technology',
    'faculty of engineering and technology': 'Faculty of Engineering and Technology',
    'natural and applied sciences': 'Faculty of Natural and Applied Sciences',
    'faculty of natural and applied science': 'Faculty of Natural and Applied Sciences',
    'faculty of natural and applied sciences': 'Faculty of Natural and Applied Sciences',
    'fnas': 'Faculty of Natural and Applied Sciences',
    'college of medicine': 'College of Medicine and Health Sciences',
    'medical sciences': 'College of Medicine and Health Sciences',
    'faculty of medicine': 'College of Medicine and Health Sciences',
    'college of medicine and health sciences': 'College of Medicine and Health Sciences',
    'nursing': 'Faculty of Nursing',
    'faculty of nursing': 'Faculty of Nursing',
    'dentistry': 'Faculty of Dentistry',
    'faculty of dentistry': 'Faculty of Dentistry',
    'pharmacy': 'Faculty of Pharmacy',
    'faculty of pharmacy': 'Faculty of Pharmacy',
    'communication and information science': 'Faculty of Communication and Information Science',
    'faculty of communication and information science': 'Faculty of Communication and Information Science',
    'social sciences': 'Faculty of Social Management Sciences',
    'faculty of social sciences': 'Faculty of Social Management Sciences',
    'faculty of social science': 'Faculty of Social Management Sciences',
    'faculty of social management sciences': 'Faculty of Social Management Sciences',
    'law': 'Faculty of Law',
    'faculty of law': 'Faculty of Law',
    'arts and education': 'Faculty of Arts and Education',
    'arts & education': 'Faculty of Arts and Education',
    'faculty of arts and education': 'Faculty of Arts and Education',
    'environmental design': 'Faculty of Environmental Design and Management',
    'faculty of environmental and design': 'Faculty of Environmental Design and Management',
    'faculty of environmental design and management': 'Faculty of Environmental Design and Management'
  };

  /**
   * Resolve canonical faculty record (including building photo path or null if none yet).
   */
  function getFacultyInfo(rawName) {
    const raw = String(rawName || '').trim();
    if (!raw) return { name: '', image: null };
    const norm = raw.toLowerCase().replace(/\s+/g, ' ');
    const canonical = ALIAS_MAP[norm] || raw;
    const match = FACULTIES.find((f) => f.name.toLowerCase() === canonical.toLowerCase());
    if (match) return { name: match.name, image: match.image || null };
    return { name: raw, image: null };
  }

  /**
   * Populate a <select> dropdown with the official faculty list.
   */
  function populateSelect(selectEl, opts) {
    if (!selectEl) return;
    const {
      placeholder = 'Select Faculty',
      includeStaffUnits = false,
      currentValue = ''
    } = opts || {};

    const resolvedCurrent = currentValue ? getFacultyInfo(currentValue).name : '';
    const list = FACULTIES.map((f) => f.name);
    if (includeStaffUnits) {
      STAFF_DIRECTORATES.forEach((u) => { if (!list.includes(u)) list.push(u); });
    }
    if (resolvedCurrent && !list.includes(resolvedCurrent)) {
      list.push(resolvedCurrent);
    }

    selectEl.innerHTML = '';
    const defOpt = document.createElement('option');
    defOpt.value = '';
    defOpt.disabled = true;
    defOpt.selected = !resolvedCurrent;
    defOpt.textContent = placeholder;
    selectEl.appendChild(defOpt);

    list.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      if (resolvedCurrent === name) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  /**
   * Apply or clear the Faculty building backdrop inside a welcome banner card.
   * When the faculty has no building photo yet, hides the visual cleanly (blank).
   */
  function applyHeroBuilding(bannerEl, facultyName, visualSelector) {
    if (!bannerEl) return;
    const { name, image } = getFacultyInfo(facultyName);
    const visualEl = bannerEl.querySelector(visualSelector || '.hero-faculty-visual');
    const imgEl = visualEl ? visualEl.querySelector('img') : null;
    const tagEl = bannerEl.querySelector('.hero-faculty-chip');

    if (tagEl) {
      tagEl.textContent = name || 'Lead City University';
      tagEl.style.display = name ? 'inline-flex' : 'none';
    }

    if (image && visualEl && imgEl) {
      if (imgEl.getAttribute('src') !== image) {
        imgEl.setAttribute('src', image);
      }
      imgEl.alt = `${name} Building`;
      visualEl.style.display = 'block';
      bannerEl.classList.add('has-faculty-building');
    } else {
      if (imgEl) imgEl.removeAttribute('src');
      if (visualEl) visualEl.style.display = 'none';
      bannerEl.classList.remove('has-faculty-building');
    }
  }

  window.LCUFacultyCatalog = {
    FACULTIES,
    STAFF_DIRECTORATES,
    getFacultyInfo,
    populateSelect,
    applyHeroBuilding
  };
})();
