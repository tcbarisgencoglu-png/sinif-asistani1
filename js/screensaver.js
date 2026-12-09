(() => {
  // =========================================================================
  // KİLİT EKRANI KORUYUCU — DERS AFİŞLERİ & BİLGİ KARTLARI (screensaver.js)
  // IndexedDB yerel depolama (MASTER_STATE / bulut kotasına sıfır yük)
  // =========================================================================

  const DB_NAME = 'SinifAsistaniScreensaverDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'slides';

  const THEMES = {
    indigo: {
      label: 'Gece İndigo',
      bg: 'radial-gradient(circle at 20% 20%, #312e81 0%, #1e1b4b 48%, #0f172a 100%)',
      accent: '#818cf8',
      pillBg: 'rgba(129, 140, 248, 0.22)',
      pillBorder: 'rgba(165, 180, 252, 0.45)',
      pillText: '#e0e7ff'
    },
    emerald: {
      label: 'Zümrüt Doğa',
      bg: 'radial-gradient(circle at 80% 20%, #065f46 0%, #064e3b 48%, #022c22 100%)',
      accent: '#34d399',
      pillBg: 'rgba(52, 211, 153, 0.2)',
      pillBorder: 'rgba(110, 231, 183, 0.45)',
      pillText: '#d1fae5'
    },
    sky: {
      label: 'Okyanus Mavi',
      bg: 'radial-gradient(circle at 20% 80%, #0369a1 0%, #0c4a6e 50%, #082f49 100%)',
      accent: '#38bdf8',
      pillBg: 'rgba(56, 189, 248, 0.2)',
      pillBorder: 'rgba(125, 211, 252, 0.45)',
      pillText: '#e0f2fe'
    },
    amber: {
      label: 'Sıcak Güneş',
      bg: 'radial-gradient(circle at 75% 25%, #92400e 0%, #78350f 48%, #291408 100%)',
      accent: '#fbbf24',
      pillBg: 'rgba(251, 191, 36, 0.2)',
      pillBorder: 'rgba(252, 211, 77, 0.45)',
      pillText: '#fef3c7'
    },
    rose: {
      label: 'Mercan Gül',
      bg: 'radial-gradient(circle at 25% 25%, #9f1239 0%, #881337 48%, #2b0914 100%)',
      accent: '#fb7185',
      pillBg: 'rgba(251, 113, 133, 0.2)',
      pillBorder: 'rgba(253, 164, 175, 0.45)',
      pillText: '#ffe4e6'
    },
    slate: {
      label: 'Kara Tahta',
      bg: 'radial-gradient(circle at 50% 20%, #1e293b 0%, #0f172a 55%, #020617 100%)',
      accent: '#94a3b8',
      pillBg: 'rgba(148, 163, 184, 0.2)',
      pillBorder: 'rgba(203, 213, 225, 0.4)',
      pillText: '#f1f5f9'
    }
  };

  let dbPromise = null;
  let gridObjectUrls = [];
  let stageObjectUrls = [];
  let currentFilter = 'all';
  let currentSearch = '';
  let currentCategory = '';
  let editingSlideId = null;

  // Oynatıcı durumu
  let isRunning = false;
  let isPreviewMode = false;
  let activeSlides = [];
  let currentIndex = 0;
  let slideTimer = null;
  let clockTimer = null;
  let lockBoxHideTimer = null;
  let currentLockContext = { isBreakLock: false, isRemoteLock: false };
  let activeTeacherMessage = null;
  let uiInitialized = false;

  const MESSAGE_TONES = {
    info: {
      badge: '📢',
      label: 'ÖĞRETMENİNİZDEN MESAJ',
      bg: 'radial-gradient(circle at 20% 20%, #1d4ed8 0%, #1e1b4b 52%, #090d1f 100%)',
      accent: '#60a5fa',
      pillBg: 'rgba(96, 165, 250, 0.24)',
      pillBorder: 'rgba(147, 197, 253, 0.55)',
      pillText: '#dbeafe'
    },
    warning: {
      badge: '⚠️',
      label: 'ÖĞRETMEN UYARISI',
      bg: 'radial-gradient(circle at 80% 20%, #b45309 0%, #78350f 52%, #1f0f05 100%)',
      accent: '#fbbf24',
      pillBg: 'rgba(251, 191, 36, 0.24)',
      pillBorder: 'rgba(253, 224, 71, 0.55)',
      pillText: '#fef3c7'
    },
    urgent: {
      badge: '🚨',
      label: 'ACİL DUYURU',
      bg: 'radial-gradient(circle at 50% 20%, #be123c 0%, #7f1d1d 52%, #1f060b 100%)',
      accent: '#fb7185',
      pillBg: 'rgba(251, 113, 133, 0.26)',
      pillBorder: 'rgba(253, 164, 175, 0.6)',
      pillText: '#ffe4e6'
    }
  };

  // -------------------------------------------------------------------------
  // State & Ayar Yardımcıları
  // -------------------------------------------------------------------------
  function getAppState() {
    return (window.AppState && window.AppState.state) ||
           (window.stateManager && window.stateManager.state) ||
           null;
  }

  function saveAppState() {
    if (window.AppState && typeof window.AppState.saveState === 'function') {
      window.AppState.saveState();
    } else if (window.stateManager && typeof window.stateManager.saveState === 'function') {
      window.stateManager.saveState();
    }
  }

  function getSettings() {
    const state = getAppState();
    const raw = (state && state.appLock && state.appLock.screensaver) || {};
    return {
      enabled: raw.enabled !== false,
      intervalSec: Math.max(5, Math.min(300, parseInt(raw.intervalSec, 10) || 15)),
      triggerMode: raw.triggerMode || 'all', // 'all' | 'break_and_remote' | 'break_only'
      shuffle: !!raw.shuffle
    };
  }

  function updateSettings(patch) {
    const state = getAppState();
    if (!state) return getSettings();
    if (!state.appLock) state.appLock = {};
    const cur = getSettings();
    state.appLock.screensaver = { ...cur, ...patch };
    saveAppState();
    syncSettingsUI();
    return state.appLock.screensaver;
  }

  // -------------------------------------------------------------------------
  // IndexedDB Katmanı
  // -------------------------------------------------------------------------
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => {
          dbPromise = null;
          reject(e.target.error);
        };
      } catch (err) {
        dbPromise = null;
        reject(err);
      }
    });
    return dbPromise;
  }

  async function getAllSlides() {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = (e) => {
          const list = Array.isArray(e.target.result) ? e.target.result : [];
          list.sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0));
          resolve(list);
        };
        req.onerror = () => resolve([]);
      });
    } catch (e) {
      console.warn('LockScreensaver getAllSlides error:', e);
      return [];
    }
  }

  async function putSlide(slide) {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(slide);
      req.onsuccess = () => resolve(slide);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function putManySlides(slides) {
    if (!Array.isArray(slides) || !slides.length) return true;
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      slides.forEach((s) => store.put(s));
      tx.oncomplete = () => resolve(true);
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  async function deleteSlideById(id) {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  // Büyük görselleri akıllı tahta çözünürlüğüne (max 1920px) optimize et
  function optimizePosterFile(file) {
    return new Promise((resolve) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        resolve(file);
        return;
      }
      // 400 KB altı görselleri direkt koru
      if (file.size <= 400 * 1024) {
        resolve(file);
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxDim = 1920;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w <= maxDim && h <= maxDim && file.size <= 1.2 * 1024 * 1024) {
          resolve(file);
          return;
        }
        const ratio = Math.min(1, maxDim / Math.max(w, h));
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          canvas.toBlob((blob) => {
            resolve(blob && blob.size < file.size ? blob : file);
          }, outMime, 0.88);
        } catch (err) {
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function revokeUrls(arr) {
    while (arr.length) {
      try { URL.revokeObjectURL(arr.pop()); } catch (e) {}
    }
  }

  // -------------------------------------------------------------------------
  // Teneffüs Kalan Süre & Saat Bilgisi
  // -------------------------------------------------------------------------
  function timeToMin(t) {
    if (!t) return -1;
    const p = String(t).split(':');
    return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
  }

  function getBreakRemainingText() {
    const state = getAppState();
    if (!state || !state.scheduleTimes) return '';
    const times = state.scheduleTimes;
    const isMiddle = state.educationLevel === 'middle';
    const maxPeriods = isMiddle ? ['p1','p2','p3','p4','p5','p6','p7'] : ['p1','p2','p3','p4','p5','p6'];
    const periodKeys = maxPeriods.filter(k => times[k] && times[k].start && times[k].end);
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    if (now.getDay() === 0 || now.getDay() === 6) return '';

    for (let i = 0; i < periodKeys.length - 1; i++) {
      const curEnd = timeToMin(times[periodKeys[i]].end);
      const nxtStart = timeToMin(times[periodKeys[i + 1]].start);
      if (curMin > curEnd && curMin < nxtStart) {
        const rem = nxtStart - curMin;
        return `Teneffüs • ${rem} dk kaldı`;
      }
    }
    if (times.lunch && times.lunch.start && times.lunch.end) {
      const ls = timeToMin(times.lunch.start);
      const le = timeToMin(times.lunch.end);
      if (curMin >= ls && curMin < le) {
        const rem = le - curMin;
        return `Öğle Arası • ${rem} dk kaldı`;
      }
    }
    return '';
  }

  function updateHudClock() {
    const clockEl = document.getElementById('lock-ss-clock');
    const statusEl = document.getElementById('lock-ss-status');
    const now = new Date();
    if (clockEl) {
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      clockEl.textContent = `${hh}:${mm}`;
    }
    if (statusEl) {
      if (isPreviewMode) {
        statusEl.textContent = 'Önizleme Modu';
        statusEl.style.display = 'inline-flex';
      } else if (currentLockContext.isBreakLock) {
        statusEl.textContent = getBreakRemainingText() || 'Teneffüs Modu';
        statusEl.style.display = 'inline-flex';
      } else if (currentLockContext.isRemoteLock) {
        statusEl.textContent = 'El Terminali Kilidi';
        statusEl.style.display = 'inline-flex';
      } else {
        const brk = getBreakRemainingText();
        if (brk) {
          statusEl.textContent = brk;
          statusEl.style.display = 'inline-flex';
        } else {
          statusEl.style.display = 'none';
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Tam Ekran Oynatıcı (Kilit Ekranı + Önizleme)
  // -------------------------------------------------------------------------
  function renderCurrentSlide() {
    const viewport = document.getElementById('lock-ss-viewport');
    const counterEl = document.getElementById('lock-ss-counter');
    const progressEl = document.getElementById('lock-ss-progress-bar');
    if (!viewport || !activeSlides.length) return;

    revokeUrls(stageObjectUrls);
    const slide = activeSlides[currentIndex] || activeSlides[0];

    if (counterEl) {
      counterEl.textContent = `${currentIndex + 1} / ${activeSlides.length}`;
    }

    if (slide.type === 'poster' && slide.blob) {
      const url = URL.createObjectURL(slide.blob);
      stageObjectUrls.push(url);
      const captionHtml = (slide.title || slide.category)
        ? `<div class="lock-ss-poster-caption">
            ${slide.category ? `<span class="lock-ss-caption-cat">${escapeHtml(slide.category)}</span>` : ''}
            ${slide.title ? `<span class="lock-ss-caption-title">${escapeHtml(slide.title)}</span>` : ''}
          </div>`
        : '';

      viewport.innerHTML = `
        <div class="lock-ss-slide lock-ss-slide-poster">
          <div class="lock-ss-poster-blur" style="background-image: url('${url}');"></div>
          <img class="lock-ss-poster-img" src="${url}" alt="${escapeHtml(slide.title || 'Ders Afişi')}" />
          ${captionHtml}
        </div>
      `;
    } else {
      const theme = THEMES[slide.theme] || THEMES.indigo;
      const bodyLines = escapeHtml(slide.body || '').replace(/\n/g, '<br>');
      viewport.innerHTML = `
        <div class="lock-ss-slide lock-ss-slide-card" style="background: ${theme.bg};">
          <div class="lock-ss-card-glow" style="background: ${theme.accent};"></div>
          <div class="lock-ss-card-inner">
            ${slide.category ? `<div class="lock-ss-card-pill" style="background:${theme.pillBg};border-color:${theme.pillBorder};color:${theme.pillText};">${escapeHtml(slide.category)}</div>` : ''}
            ${slide.title ? `<h1 class="lock-ss-card-title">${escapeHtml(slide.title)}</h1>` : ''}
            ${slide.body ? `<div class="lock-ss-card-body">${bodyLines}</div>` : ''}
            ${slide.footer ? `<div class="lock-ss-card-footer" style="color:${theme.pillText};">${escapeHtml(slide.footer)}</div>` : ''}
          </div>
        </div>
      `;
    }

    // İlerleme çubuğu animasyonunu sıfırla
    if (progressEl) {
      const settings = getSettings();
      progressEl.style.transition = 'none';
      progressEl.style.width = '0%';
      if (activeSlides.length > 1) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            progressEl.style.transition = `width ${settings.intervalSec}s linear`;
            progressEl.style.width = '100%';
          });
        });
      }
    }
  }

  function scheduleNextSlide() {
    if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
    if (!isRunning || activeSlides.length <= 1) return;
    const settings = getSettings();
    slideTimer = setInterval(() => {
      if (!isRunning) return;
      currentIndex = (currentIndex + 1) % activeSlides.length;
      renderCurrentSlide();
    }, settings.intervalSec * 1000);
  }

  function stepSlide(delta) {
    if (!isRunning || activeSlides.length <= 1) return;
    currentIndex = (currentIndex + delta + activeSlides.length) % activeSlides.length;
    renderCurrentSlide();
    scheduleNextSlide();
  }

  function showLockPrompt() {
    if (isPreviewMode) return;
    const overlay = document.getElementById('app-lock-overlay');
    if (!overlay) return;
    overlay.classList.remove('lock-box-hidden');
    const input = document.getElementById('lock-password-input');
    setTimeout(() => { if (input) input.focus(); }, 120);
    resetLockPromptAutoHide();
  }

  function hideLockPrompt() {
    if (isPreviewMode || !isRunning) return;
    const overlay = document.getElementById('app-lock-overlay');
    if (!overlay) return;
    if (lockBoxHideTimer) { clearTimeout(lockBoxHideTimer); lockBoxHideTimer = null; }
    overlay.classList.add('lock-box-hidden');
  }

  function resetLockPromptAutoHide() {
    if (lockBoxHideTimer) { clearTimeout(lockBoxHideTimer); lockBoxHideTimer = null; }
    if (isPreviewMode || !isRunning) return;
    lockBoxHideTimer = setTimeout(() => {
      hideLockPrompt();
    }, 15000);
  }

  async function start(options = {}) {
    const {
      isBreakLock = false,
      isRemoteLock = false,
      previewMode = false,
      startSlideId = null
    } = options;

    const overlay = document.getElementById('app-lock-overlay');
    const stage = document.getElementById('lock-screensaver-stage');
    if (!overlay || !stage) return false;

    const settings = getSettings();
    if (!previewMode) {
      if (!settings.enabled) return false;
      if (settings.triggerMode === 'break_only' && !isBreakLock) return false;
      if (settings.triggerMode === 'break_and_remote' && !isBreakLock && !isRemoteLock) return false;
    }

    const allSlides = await getAllSlides();
    let list = previewMode && startSlideId
      ? allSlides
      : allSlides.filter(s => s.active !== false);

    if (!list.length) {
      if (previewMode && window.showToast) {
        window.showToast('Önizlenecek aktif afiş veya bilgi kartı bulunamadı.', 'warning');
      }
      return false;
    }

    if (settings.shuffle && !startSlideId && list.length > 1) {
      list = list.slice().sort(() => Math.random() - 0.5);
    }

    stop();

    isRunning = true;
    isPreviewMode = !!previewMode;
    currentLockContext = { isBreakLock: !!isBreakLock, isRemoteLock: !!isRemoteLock };
    activeSlides = list;
    currentIndex = 0;

    if (startSlideId) {
      const idx = activeSlides.findIndex(s => s.id === startSlideId);
      if (idx >= 0) currentIndex = idx;
    }

    stage.style.display = 'block';
    overlay.classList.add('screensaver-active');
    overlay.classList.toggle('screensaver-preview', isPreviewMode);
    overlay.classList.add('lock-box-hidden');

    const unlockPill = document.getElementById('btn-lock-ss-unlock');
    const closePreviewBtn = document.getElementById('btn-lock-ss-close-preview');
    const navWrap = document.getElementById('lock-ss-nav-wrap');
    if (unlockPill) unlockPill.style.display = isPreviewMode ? 'none' : 'inline-flex';
    if (closePreviewBtn) closePreviewBtn.style.display = isPreviewMode ? 'inline-flex' : 'none';
    if (navWrap) navWrap.style.display = activeSlides.length > 1 ? 'inline-flex' : 'none';

    if (isPreviewMode) {
      overlay.style.display = 'flex';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => overlay.classList.add('visible'));
      });
    }

    renderCurrentSlide();
    updateHudClock();
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = setInterval(updateHudClock, 15000);
    scheduleNextSlide();

    if (window.safeCreateIcons) window.safeCreateIcons();
    return true;
  }

  function stop() {
    const wasPreview = isPreviewMode;
    isRunning = false;
    isPreviewMode = false;
    activeTeacherMessage = null;
    activeSlides = [];
    currentIndex = 0;
    if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    if (lockBoxHideTimer) { clearTimeout(lockBoxHideTimer); lockBoxHideTimer = null; }
    revokeUrls(stageObjectUrls);

    const overlay = document.getElementById('app-lock-overlay');
    const stage = document.getElementById('lock-screensaver-stage');
    const viewport = document.getElementById('lock-ss-viewport');
    if (viewport) viewport.innerHTML = '';
    if (stage) stage.style.display = 'none';
    if (overlay) {
      overlay.classList.remove('screensaver-active', 'screensaver-preview', 'lock-box-hidden');
      if (wasPreview && !(window.AppLock && window.AppLock.isLocked)) {
        overlay.classList.remove('visible');
        setTimeout(() => {
          if (!(window.AppLock && window.AppLock.isLocked) && !isRunning) {
            overlay.style.display = 'none';
          }
        }, 280);
      }
    }
  }

  // -------------------------------------------------------------------------
  // El Terminalinden Gelen Uzaktan Öğretmen Mesajı (Kilitli / Açık Mod)
  // -------------------------------------------------------------------------
  function formatMessageTime(isoStr) {
    try {
      const d = isoStr ? new Date(isoStr) : new Date();
      if (isNaN(d.getTime())) return '';
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    } catch (e) {
      return '';
    }
  }

  function closeDesktopMessagePopup() {
    const modal = document.getElementById('desktop-teacher-msg-modal');
    if (modal) modal.style.display = 'none';
  }

  function renderTeacherMessageOnLockScreen(msgData) {
    const overlay = document.getElementById('app-lock-overlay');
    const stage = document.getElementById('lock-screensaver-stage');
    const viewport = document.getElementById('lock-ss-viewport');
    const progressEl = document.getElementById('lock-ss-progress-bar');
    const navWrap = document.getElementById('lock-ss-nav-wrap');
    const unlockPill = document.getElementById('btn-lock-ss-unlock');
    const closePreviewBtn = document.getElementById('btn-lock-ss-close-preview');
    if (!overlay || !stage || !viewport) return;

    // Afiş slayt döngüsünü durdur (müdahale edilene veya yeni mesaj gelene kadar sabit kalsın)
    if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
    revokeUrls(stageObjectUrls);

    isRunning = true;
    isPreviewMode = false;
    activeTeacherMessage = msgData;

    const tone = MESSAGE_TONES[msgData.tone] || MESSAGE_TONES.info;
    const senderText = msgData.sender && msgData.sender !== 'Öğretmeniniz'
      ? `${msgData.sender} • ${tone.label}`
      : tone.label;
    const timeStr = formatMessageTime(msgData.timestamp);
    const bodyHtml = escapeHtml(msgData.message || '').replace(/\n/g, '<br>');

    viewport.innerHTML = `
      <div class="lock-ss-slide lock-ss-slide-card lock-ss-slide-teacher-msg" style="background: ${tone.bg};">
        <div class="lock-ss-card-glow" style="background: ${tone.accent};"></div>
        <div class="lock-ss-card-inner lock-ss-teacher-msg-inner">
          <div class="lock-ss-card-pill" style="background:${tone.pillBg};border-color:${tone.pillBorder};color:${tone.pillText};">
            ${tone.badge} ${escapeHtml(senderText)}
          </div>
          <div class="lock-ss-teacher-msg-text">${bodyHtml}</div>
          <div class="lock-ss-card-footer" style="color:${tone.pillText};">
            Uzaktan gönderildi${timeStr ? ` • ${timeStr}` : ''}
          </div>
        </div>
      </div>
    `;

    stage.style.display = 'block';
    overlay.classList.add('screensaver-active', 'lock-box-hidden');
    overlay.classList.remove('screensaver-preview');

    if (navWrap) navWrap.style.display = 'none';
    if (unlockPill) unlockPill.style.display = 'inline-flex';
    if (closePreviewBtn) closePreviewBtn.style.display = 'none';
    if (progressEl) {
      progressEl.style.transition = 'none';
      progressEl.style.width = '0%';
    }

    updateHudClock();
    if (!clockTimer) {
      clockTimer = setInterval(updateHudClock, 15000);
    }
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function showTeacherMessage(payload) {
    if (!payload || !payload.message) return;
    const msgData = {
      message: String(payload.message).trim(),
      sender: (payload.sender && String(payload.sender).trim()) || 'Öğretmeniniz',
      tone: MESSAGE_TONES[payload.tone] ? payload.tone : 'info',
      timestamp: payload.timestamp || new Date().toISOString()
    };
    if (!msgData.message) return;

    const isLocked = !!(window.AppLock && window.AppLock.isLocked);

    if (isLocked) {
      // KİLİT MODU AKTİF: Görsel afişler yerine tam ekran büyük puntolarla sabit mesaj göster
      closeDesktopMessagePopup();
      renderTeacherMessageOnLockScreen(msgData);
    } else {
      // KİLİT MODU KAPALI: Yeni bir duyuru penceresi ile mesajı göster
      const modal = document.getElementById('desktop-teacher-msg-modal');
      const card = document.getElementById('desktop-teacher-msg-card');
      const iconEl = document.getElementById('desktop-teacher-msg-icon');
      const senderEl = document.getElementById('desktop-teacher-msg-sender');
      const timeEl = document.getElementById('desktop-teacher-msg-time');
      const bodyEl = document.getElementById('desktop-teacher-msg-body');
      if (!modal || !card || !bodyEl) return;

      const tone = MESSAGE_TONES[msgData.tone] || MESSAGE_TONES.info;
      card.className = `desktop-teacher-msg-card tone-${msgData.tone}`;
      if (iconEl) iconEl.textContent = tone.badge;
      if (senderEl) {
        senderEl.textContent = msgData.sender !== 'Öğretmeniniz'
          ? `${msgData.sender} — Öğretmen Mesajı`
          : 'Öğretmeninizden Mesaj';
      }
      if (timeEl) timeEl.textContent = formatMessageTime(msgData.timestamp) || '';
      bodyEl.innerHTML = escapeHtml(msgData.message).replace(/\n/g, '<br>');

      modal.style.display = 'flex';
      card.classList.remove('msg-pop-in');
      void card.offsetWidth;
      card.classList.add('msg-pop-in');
      if (window.safeCreateIcons) window.safeCreateIcons();
    }
  }

  async function clearTeacherMessage() {
    closeDesktopMessagePopup();
    if (!activeTeacherMessage) return;
    activeTeacherMessage = null;

    const isLocked = !!(window.AppLock && window.AppLock.isLocked);
    if (isLocked) {
      // Kilitli moddayken mesaj kaldırıldıysa varsa ekran koruyucu afişlere dön, yoksa kilit kutusunu göster
      const resumed = await start({
        isBreakLock: currentLockContext.isBreakLock,
        isRemoteLock: currentLockContext.isRemoteLock,
        previewMode: false
      });
      if (!resumed) {
        stop();
      }
    }
  }

  // -------------------------------------------------------------------------
  // Yönetim Arayüzü (Ders Materyalleri -> Afişler & Bilgi Kartları)
  // -------------------------------------------------------------------------
  function syncSettingsUI() {
    const s = getSettings();
    // Config -> Şifre Kontrolü altındaki ayarlar
    const cfgToggle = document.getElementById('config-screensaver-toggle');
    const cfgInterval = document.getElementById('config-screensaver-interval');
    const cfgTrigger = document.getElementById('config-screensaver-trigger');
    const cfgShuffle = document.getElementById('config-screensaver-shuffle');
    const cfgDetails = document.getElementById('config-screensaver-details');
    if (cfgToggle) cfgToggle.checked = s.enabled;
    if (cfgInterval) cfgInterval.value = String(s.intervalSec);
    if (cfgTrigger) cfgTrigger.value = s.triggerMode;
    if (cfgShuffle) cfgShuffle.checked = s.shuffle;
    if (cfgDetails) cfgDetails.style.opacity = s.enabled ? '1' : '0.5';

    // Ders Materyalleri -> Afişler üst hızlı anahtar
    const quickToggle = document.getElementById('posters-screensaver-quick-toggle');
    const quickInterval = document.getElementById('posters-screensaver-quick-interval');
    if (quickToggle) quickToggle.checked = s.enabled;
    if (quickInterval) quickInterval.value = String(s.intervalSec);
  }

  function getFilteredSlides(slides) {
    const q = (currentSearch || '').trim().toLocaleLowerCase('tr-TR');
    const cat = (currentCategory || '').trim().toLocaleLowerCase('tr-TR');
    return slides.filter((s) => {
      const isSelected = s.active !== false;
      if (currentFilter === 'active' && !isSelected) return false;
      if (currentFilter === 'inactive' && isSelected) return false;
      if (currentFilter === 'poster' && s.type !== 'poster') return false;
      if (currentFilter === 'card' && s.type !== 'card') return false;
      if (cat && String(s.category || '').trim().toLocaleLowerCase('tr-TR') !== cat) return false;
      if (q) {
        const hay = `${s.title || ''} ${s.category || ''} ${s.body || ''} ${s.footer || ''}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function syncCategoryFilterOptions(slides) {
    const catSelect = document.getElementById('posters-category-filter');
    if (!catSelect) return;
    const map = new Map();
    slides.forEach((s) => {
      const raw = String(s.category || '').trim();
      if (!raw) return;
      const key = raw.toLocaleLowerCase('tr-TR');
      if (!map.has(key)) map.set(key, raw);
    });
    const sorted = Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'tr'));
    const prevVal = currentCategory;
    catSelect.innerHTML = '<option value="">Tüm Dersler / Kategoriler</option>' +
      sorted.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (prevVal && sorted.some(c => c.toLocaleLowerCase('tr-TR') === prevVal.toLocaleLowerCase('tr-TR'))) {
      const matched = sorted.find(c => c.toLocaleLowerCase('tr-TR') === prevVal.toLocaleLowerCase('tr-TR'));
      catSelect.value = matched;
      currentCategory = matched;
    } else {
      catSelect.value = '';
      currentCategory = '';
    }
  }

  async function renderPostersGrid() {
    const grid = document.getElementById('screensaver-slides-grid');
    const badge = document.getElementById('posters-count-badge');
    const cfgCount = document.getElementById('config-screensaver-count-info');
    syncSettingsUI();

    const slides = await getAllSlides();
    syncCategoryFilterOptions(slides);
    const activeCount = slides.filter(s => s.active !== false).length;

    if (badge) {
      badge.textContent = `${activeCount} Seçili (Ekranda) / ${slides.length} Toplam`;
    }
    if (cfgCount) {
      cfgCount.textContent = slides.length > 0
        ? `${activeCount} seçili afiş/kart ekranda dönecek (toplam ${slides.length} kayıtlı).`
        : 'Henüz afiş veya bilgi kartı eklenmemiş.';
    }

    if (!grid) return;
    revokeUrls(gridObjectUrls);

    const filtered = getFilteredSlides(slides);

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="ss-empty-state">
          <div class="ss-empty-icon"><i data-lucide="presentation" style="width:36px;height:36px;"></i></div>
          <h4>${slides.length ? 'Bu filtrede içerik bulunamadı' : 'Henüz afiş veya bilgi kartı eklenmemiş'}</h4>
          <p>${slides.length ? 'Farklı bir filtre veya arama deneyin; eski kartları silmeden sadece ekranda göstermek istediklerinizi işaretleyebilirsiniz.' : 'Tahta kilitlendiğinde (teneffüs veya el terminali) ekranda dönmesini istediğiniz ders afişlerini yükleyin ya da hızlıca bilgi kartı oluşturun.'}</p>
        </div>
      `;
      if (window.safeCreateIcons) window.safeCreateIcons();
      return;
    }

    grid.innerHTML = '';
    const frag = document.createDocumentFragment();

    filtered.forEach((slide) => {
      const isSelected = slide.active !== false;
      const card = document.createElement('div');
      card.className = 'ss-slide-card ' + (isSelected ? 'is-selected' : 'is-inactive');
      card.dataset.slideId = slide.id;

      const selectOverlayBtn = `
        <button type="button" class="ss-select-pill ${isSelected ? 'selected' : ''}" data-action="toggle-select" title="${isSelected ? 'Ekrandan kaldır (silmeden arşive al)' : 'Kilit ekranında gösterilecekler listesine ekle'}">
          <span class="ss-select-check">${isSelected ? '✓' : ''}</span>
          <span>${isSelected ? 'Ekranda' : 'Seç'}</span>
        </button>
      `;

      let thumbHtml = '';
      if (slide.type === 'poster' && slide.blob) {
        const url = URL.createObjectURL(slide.blob);
        gridObjectUrls.push(url);
        thumbHtml = `
          <div class="ss-thumb ss-thumb-poster" data-action="preview" title="Tam ekran önizle">
            <img src="${url}" alt="${escapeHtml(slide.title || 'Afiş')}" loading="lazy" />
            <span class="ss-type-badge">🖼️ Afiş</span>
            ${selectOverlayBtn}
          </div>
        `;
      } else {
        const theme = THEMES[slide.theme] || THEMES.indigo;
        thumbHtml = `
          <div class="ss-thumb ss-thumb-card" data-action="preview" title="Tam ekran önizle" style="background: ${theme.bg};">
            ${slide.category ? `<span class="ss-mini-cat" style="background:${theme.pillBg};color:${theme.pillText};">${escapeHtml(slide.category)}</span>` : ''}
            <div class="ss-mini-title">${escapeHtml(slide.title || 'Bilgi Kartı')}</div>
            <div class="ss-mini-body">${escapeHtml((slide.body || '').slice(0, 95))}${(slide.body || '').length > 95 ? '…' : ''}</div>
            <span class="ss-type-badge">💡 Bilgi Kartı</span>
            ${selectOverlayBtn}
          </div>
        `;
      }

      card.innerHTML = `
        ${thumbHtml}
        <div class="ss-card-meta">
          <div class="ss-card-title-row">
            <strong class="ss-card-name" title="${escapeHtml(slide.title || '')}">${escapeHtml(slide.title || 'İsimsiz')}</strong>
            ${slide.category ? `<span class="ss-card-cat">${escapeHtml(slide.category)}</span>` : ''}
          </div>
          <div class="ss-card-actions">
            <label class="ss-active-switch" title="Kilit ekranında göster / silmeden arşive al">
              <input type="checkbox" class="ss-toggle-active" ${isSelected ? 'checked' : ''} />
              <span>${isSelected ? 'Ekranda Göster' : 'Arşivde'}</span>
            </label>
            <div class="ss-action-btns">
              <button type="button" class="ss-icon-btn" data-action="preview" title="Tam Ekran Göster">
                <i data-lucide="maximize-2" style="width:14px;height:14px;"></i>
              </button>
              <button type="button" class="ss-icon-btn" data-action="edit" title="Düzenle">
                <i data-lucide="pencil" style="width:14px;height:14px;"></i>
              </button>
              <button type="button" class="ss-icon-btn ss-icon-btn-danger" data-action="delete" title="Sil">
                <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
              </button>
            </div>
          </div>
        </div>
      `;

      const toggleSelection = async (nextVal) => {
        slide.active = nextVal;
        await putSlide(slide);
        renderPostersGrid();
      };

      const toggleEl = card.querySelector('.ss-toggle-active');
      if (toggleEl) {
        toggleEl.addEventListener('change', () => toggleSelection(toggleEl.checked));
      }

      const selectPillBtn = card.querySelector('[data-action="toggle-select"]');
      if (selectPillBtn) {
        selectPillBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          toggleSelection(!isSelected);
        });
      }

      card.querySelectorAll('[data-action="preview"]').forEach((el) => {
        el.addEventListener('click', () => start({ previewMode: true, startSlideId: slide.id }));
      });

      const editBtn = card.querySelector('[data-action="edit"]');
      if (editBtn) {
        editBtn.addEventListener('click', () => openSlideModal(slide));
      }

      const delBtn = card.querySelector('[data-action="delete"]');
      if (delBtn) {
        delBtn.addEventListener('click', async () => {
          const ok = window.confirmAsync
            ? await window.confirmAsync(`"${slide.title || 'Bu içerik'}" kalıcı olarak silinsin mi?`)
            : confirm(`"${slide.title || 'Bu içerik'}" kalıcı olarak silinsin mi?`);
          if (!ok) return;
          await deleteSlideById(slide.id);
          renderPostersGrid();
          if (window.showToast) window.showToast('İçerik silindi.', 'info');
        });
      }

      frag.appendChild(card);
    });

    grid.appendChild(frag);
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  // -------------------------------------------------------------------------
  // Bilgi Kartı / Afiş Düzenleme Modalı
  // -------------------------------------------------------------------------
  function updateCardModalPreview() {
    const preview = document.getElementById('ss-modal-live-preview');
    if (!preview) return;
    const title = (document.getElementById('ss-card-title')?.value || '').trim() || 'Başlık Önizlemesi';
    const category = (document.getElementById('ss-card-category')?.value || '').trim();
    const body = (document.getElementById('ss-card-body')?.value || '').trim() || 'Bilgi kartı metni burada büyük ve okunaklı biçimde görünür.';
    const footer = (document.getElementById('ss-card-footer')?.value || '').trim();
    const activeThemeBtn = document.querySelector('#ss-card-theme-picker .ss-theme-swatch.active');
    const themeKey = activeThemeBtn ? activeThemeBtn.dataset.theme : 'indigo';
    const theme = THEMES[themeKey] || THEMES.indigo;

    preview.style.background = theme.bg;
    preview.innerHTML = `
      ${category ? `<div style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:0.72rem;font-weight:700;background:${theme.pillBg};border:1px solid ${theme.pillBorder};color:${theme.pillText};margin-bottom:8px;">${escapeHtml(category)}</div>` : ''}
      <div style="font-size:1.1rem;font-weight:800;color:#fff;margin-bottom:6px;line-height:1.25;">${escapeHtml(title)}</div>
      <div style="font-size:0.86rem;color:rgba(248,250,252,0.92);line-height:1.45;white-space:pre-line;">${escapeHtml(body)}</div>
      ${footer ? `<div style="font-size:0.72rem;margin-top:8px;opacity:0.85;color:${theme.pillText};">${escapeHtml(footer)}</div>` : ''}
    `;
  }

  function openSlideModal(slide = null) {
    const modal = document.getElementById('modal-screensaver-card');
    if (!modal) return;
    editingSlideId = slide ? slide.id : null;
    const isPosterEdit = !!(slide && slide.type === 'poster');

    const modalTitle = document.getElementById('ss-modal-heading');
    const titleIn = document.getElementById('ss-card-title');
    const catIn = document.getElementById('ss-card-category');
    const bodyIn = document.getElementById('ss-card-body');
    const footerIn = document.getElementById('ss-card-footer');
    const cardOnlyFields = document.getElementById('ss-card-only-fields');

    if (modalTitle) {
      modalTitle.textContent = isPosterEdit
        ? 'Afiş Bilgilerini Düzenle'
        : (slide ? 'Bilgi Kartını Düzenle' : 'Yeni Bilgi Kartı Oluştur');
    }
    if (titleIn) titleIn.value = slide ? (slide.title || '') : '';
    if (catIn) catIn.value = slide ? (slide.category || '') : '';
    if (bodyIn) bodyIn.value = slide ? (slide.body || '') : '';
    if (footerIn) footerIn.value = slide ? (slide.footer || '') : '';
    if (cardOnlyFields) cardOnlyFields.style.display = isPosterEdit ? 'none' : 'block';

    const themeKey = (slide && slide.theme) || 'indigo';
    document.querySelectorAll('#ss-card-theme-picker .ss-theme-swatch').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === themeKey);
    });

    if (!isPosterEdit) updateCardModalPreview();
    modal.classList.add('active');
    setTimeout(() => { if (titleIn) titleIn.focus(); }, 60);
  }

  function closeSlideModal() {
    const modal = document.getElementById('modal-screensaver-card');
    if (modal) modal.classList.remove('active');
    editingSlideId = null;
  }

  async function saveSlideModal() {
    const title = (document.getElementById('ss-card-title')?.value || '').trim();
    const category = (document.getElementById('ss-card-category')?.value || '').trim();
    const body = (document.getElementById('ss-card-body')?.value || '').trim();
    const footer = (document.getElementById('ss-card-footer')?.value || '').trim();
    const activeThemeBtn = document.querySelector('#ss-card-theme-picker .ss-theme-swatch.active');
    const theme = activeThemeBtn ? activeThemeBtn.dataset.theme : 'indigo';

    const allSlides = await getAllSlides();
    const existing = editingSlideId ? allSlides.find(s => s.id === editingSlideId) : null;

    if (existing && existing.type === 'poster') {
      existing.title = title || existing.title || 'Ders Afişi';
      existing.category = category;
      await putSlide(existing);
      closeSlideModal();
      renderPostersGrid();
      if (window.showToast) window.showToast('Afiş bilgileri güncellendi.', 'success');
      return;
    }

    if (!title && !body) {
      if (window.showToast) window.showToast('Lütfen en azından başlık veya bilgi metni girin.', 'warning');
      return;
    }

    if (existing) {
      existing.title = title;
      existing.category = category;
      existing.body = body;
      existing.footer = footer;
      existing.theme = theme;
      await putSlide(existing);
      if (window.showToast) window.showToast('Bilgi kartı güncellendi.', 'success');
    } else {
      const maxOrder = allSlides.reduce((m, s) => Math.max(m, s.order || 0), 0);
      await putSlide({
        id: 'ss_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        type: 'card',
        title,
        category,
        body,
        footer,
        theme,
        active: true,
        order: maxOrder + 1,
        createdAt: Date.now()
      });
      if (window.showToast) window.showToast('Bilgi kartı eklendi.', 'success');
    }

    closeSlideModal();
    renderPostersGrid();
  }

  async function handlePosterUpload(files) {
    if (!files || !files.length) return;
    const allSlides = await getAllSlides();
    let maxOrder = allSlides.reduce((m, s) => Math.max(m, s.order || 0), 0);
    let added = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type || !file.type.startsWith('image/')) continue;
      const optimized = await optimizePosterFile(file);
      const cleanName = (file.name || 'Ders Afişi').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      maxOrder += 1;
      await putSlide({
        id: 'ss_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 6),
        type: 'poster',
        title: cleanName || 'Ders Afişi',
        category: '',
        blob: optimized,
        active: true,
        order: maxOrder,
        createdAt: Date.now()
      });
      added++;
    }

    if (added > 0) {
      renderPostersGrid();
      if (window.showToast) {
        window.showToast(`${added} ders afişi eklendi.`, 'success');
      }
    }
  }

  function navigateToPostersManager() {
    if (typeof window.switchTab === 'function') {
      window.switchTab('notebooks');
    }
    setTimeout(() => {
      const btn = document.getElementById('tab-btn-materials-posters');
      if (btn) btn.click();
    }, 60);
  }

  // -------------------------------------------------------------------------
  // Olay Bağlantıları
  // -------------------------------------------------------------------------
  function initUI() {
    if (uiInitialized) return;
    uiInitialized = true;

    // Afiş yükleme
    const uploadBtn = document.getElementById('btn-posters-upload');
    const fileInput = document.getElementById('posters-file-input');
    if (uploadBtn && fileInput) {
      uploadBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', async (e) => {
        const files = e.target.files;
        if (files && files.length) {
          await handlePosterUpload(files);
        }
        fileInput.value = '';
      });
    }

    // Bilgi kartı oluştur
    const addCardBtn = document.getElementById('btn-posters-add-card');
    if (addCardBtn) addCardBtn.addEventListener('click', () => openSlideModal(null));

    // Önizle
    const previewBtn = document.getElementById('btn-posters-preview-all');
    if (previewBtn) previewBtn.addEventListener('click', () => start({ previewMode: true }));

    // Filtreler
    document.querySelectorAll('#posters-filter-pills .zk-filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.ssFilter || 'all';
        document.querySelectorAll('#posters-filter-pills .zk-filter-pill').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderPostersGrid();
      });
    });

    // Arama & Kategori Filtresi
    const searchInput = document.getElementById('posters-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        currentSearch = searchInput.value || '';
        renderPostersGrid();
      });
    }

    const catSelect = document.getElementById('posters-category-filter');
    if (catSelect) {
      catSelect.addEventListener('change', () => {
        currentCategory = catSelect.value || '';
        renderPostersGrid();
      });
    }

    // Toplu İşlemler: Görünenleri İşaretle / Tüm İşaretleri Kaldır
    const btnSelectVisible = document.getElementById('btn-posters-select-visible');
    if (btnSelectVisible) {
      btnSelectVisible.addEventListener('click', async () => {
        const slides = await getAllSlides();
        const visible = getFilteredSlides(slides);
        if (!visible.length) return;
        const changed = visible.filter(s => s.active === false);
        if (!changed.length) {
          if (window.showToast) window.showToast('Listelenen tüm içerikler zaten işaretli.', 'info');
          return;
        }
        changed.forEach((s) => { s.active = true; });
        await putManySlides(changed);
        renderPostersGrid();
        if (window.showToast) window.showToast(`${changed.length} içerik ekranda gösterilecek şekilde işaretlendi.`, 'success');
      });
    }

    const btnClearSelection = document.getElementById('btn-posters-clear-selection');
    if (btnClearSelection) {
      btnClearSelection.addEventListener('click', async () => {
        const slides = await getAllSlides();
        const selected = slides.filter(s => s.active !== false);
        if (!selected.length) {
          if (window.showToast) window.showToast('Zaten işaretli içerik yok.', 'info');
          return;
        }
        selected.forEach((s) => { s.active = false; });
        await putManySlides(selected);
        renderPostersGrid();
        if (window.showToast) window.showToast(`${selected.length} içeriğin işareti kaldırıldı (arşive alındı).`, 'info');
      });
    }

    // Üst hızlı ayarlar (Ders Materyalleri sekmesi)
    const quickToggle = document.getElementById('posters-screensaver-quick-toggle');
    if (quickToggle) {
      quickToggle.addEventListener('change', () => {
        updateSettings({ enabled: quickToggle.checked });
        if (window.showToast) {
          window.showToast(
            quickToggle.checked ? 'Kilit ekranı koruyucusu aktif edildi.' : 'Kilit ekranı koruyucusu duraklatıldı.',
            'info'
          );
        }
      });
    }

    const quickInterval = document.getElementById('posters-screensaver-quick-interval');
    if (quickInterval) {
      quickInterval.addEventListener('change', () => {
        updateSettings({ intervalSec: parseInt(quickInterval.value, 10) || 15 });
      });
    }

    // Asistan Konfigürasyonu -> Şifre Kontrolü altındaki ayarlar
    const cfgToggle = document.getElementById('config-screensaver-toggle');
    const cfgInterval = document.getElementById('config-screensaver-interval');
    const cfgTrigger = document.getElementById('config-screensaver-trigger');
    const cfgShuffle = document.getElementById('config-screensaver-shuffle');
    const cfgManageBtn = document.getElementById('btn-config-manage-posters');

    if (cfgToggle) {
      cfgToggle.addEventListener('change', () => {
        updateSettings({ enabled: cfgToggle.checked });
      });
    }
    if (cfgInterval) {
      cfgInterval.addEventListener('change', () => {
        updateSettings({ intervalSec: parseInt(cfgInterval.value, 10) || 15 });
      });
    }
    if (cfgTrigger) {
      cfgTrigger.addEventListener('change', () => {
        updateSettings({ triggerMode: cfgTrigger.value || 'all' });
      });
    }
    if (cfgShuffle) {
      cfgShuffle.addEventListener('change', () => {
        updateSettings({ shuffle: cfgShuffle.checked });
      });
    }
    if (cfgManageBtn) {
      cfgManageBtn.addEventListener('click', navigateToPostersManager);
    }

    // Modal olayları
    const saveCardBtn = document.getElementById('btn-ss-card-save');
    if (saveCardBtn) saveCardBtn.addEventListener('click', saveSlideModal);
    document.querySelectorAll('#modal-screensaver-card .close-btn, #btn-ss-card-cancel').forEach((btn) => {
      btn.addEventListener('click', closeSlideModal);
    });
    ['ss-card-title', 'ss-card-category', 'ss-card-body', 'ss-card-footer'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', updateCardModalPreview);
    });
    document.querySelectorAll('#ss-card-theme-picker .ss-theme-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#ss-card-theme-picker .ss-theme-swatch').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateCardModalPreview();
      });
    });

    // Kilit ekranı oynatıcı kontrolleri
    const viewport = document.getElementById('lock-ss-viewport');
    if (viewport) {
      viewport.addEventListener('click', () => {
        if (!isRunning) return;
        if (isPreviewMode) {
          stepSlide(1);
        } else {
          showLockPrompt();
        }
      });
    }

    const prevBtn = document.getElementById('btn-lock-ss-prev');
    const nextBtn = document.getElementById('btn-lock-ss-next');
    const unlockPill = document.getElementById('btn-lock-ss-unlock');
    const closePreviewBtn = document.getElementById('btn-lock-ss-close-preview');
    const backToPosterBtn = document.getElementById('btn-lock-back-to-screensaver');

    if (prevBtn) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); stepSlide(-1); });
    if (nextBtn) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); stepSlide(1); });
    if (unlockPill) unlockPill.addEventListener('click', (e) => { e.stopPropagation(); showLockPrompt(); });
    if (closePreviewBtn) closePreviewBtn.addEventListener('click', (e) => { e.stopPropagation(); stop(); });
    if (backToPosterBtn) backToPosterBtn.addEventListener('click', (e) => { e.stopPropagation(); hideLockPrompt(); });

    // Kilit kapalıyken açılan öğretmen mesajı penceresini kapatma
    const closeMsgPopupBtn = document.getElementById('btn-desktop-teacher-msg-close');
    const msgPopupOverlay = document.getElementById('desktop-teacher-msg-modal');
    if (closeMsgPopupBtn) closeMsgPopupBtn.addEventListener('click', closeDesktopMessagePopup);
    if (msgPopupOverlay) {
      msgPopupOverlay.addEventListener('click', (e) => {
        if (e.target === msgPopupOverlay) closeDesktopMessagePopup();
      });
    }

    // Şifre kutusunda yazarken otomatik gizleme zamanlayıcısını sıfırla
    const passInput = document.getElementById('lock-password-input');
    if (passInput) {
      passInput.addEventListener('input', resetLockPromptAutoHide);
      passInput.addEventListener('keydown', resetLockPromptAutoHide);
    }

    // ESC ve yön tuşları
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && msgPopupOverlay && msgPopupOverlay.style.display === 'flex') {
        e.preventDefault();
        closeDesktopMessagePopup();
        return;
      }
      if (!isRunning) return;
      if (isPreviewMode) {
        if (e.key === 'Escape') { e.preventDefault(); stop(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepSlide(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepSlide(-1); }
      } else {
        const overlay = document.getElementById('app-lock-overlay');
        if (e.key === 'Escape' && overlay && !overlay.classList.contains('lock-box-hidden')) {
          e.preventDefault();
          hideLockPrompt();
        }
      }
    });

    // Şifre Kontrolü sekmesine tıklanınca ayar özetini güncelle
    const lockTabBtn = document.getElementById('tab-btn-config-lock');
    if (lockTabBtn) {
      lockTabBtn.addEventListener('click', () => {
        setTimeout(() => {
          syncSettingsUI();
          renderPostersGrid();
        }, 60);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', initUI);

  window.LockScreensaver = {
    start,
    stop,
    showTeacherMessage,
    clearTeacherMessage,
    closeDesktopMessagePopup,
    render: renderPostersGrid,
    syncSettingsUI,
    getSettings,
    updateSettings,
    navigateToPostersManager,
    get isRunning() { return isRunning; }
  };
})();
