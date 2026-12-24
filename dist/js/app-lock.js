(() => {
  // =============================================
  // UYGULAMA KİLİT SİSTEMİ (app-lock.js)
  // Şifre koruma + Teneffüs modunda otomatik kilit
  // =============================================

  let isLocked = false;
  let breakCheckInterval = null;
  let manuallyUnlockedBreakId = null;

  function timeToMinutes(t) {
    if (!t) return -1;
    const parts = t.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  async function sha256(str) {
    const enc = new TextEncoder().encode(str);
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function getState() {
    return (window.AppState && window.AppState.state) || 
           (window.stateManager && window.stateManager.state) || 
           (window.stateManager && typeof window.stateManager.loadState === 'function' ? window.stateManager.loadState() : null);
  }

  function saveCurrentState() {
    if (window.AppState && typeof window.AppState.saveState === 'function') {
      window.AppState.saveState();
    } else if (window.stateManager && typeof window.stateManager.saveState === 'function') {
      window.stateManager.saveState();
    }
  }

  function getCurrentBreakId() {
    const state = getState();
    if (!state || !state.scheduleTimes) return null;
    const times = state.scheduleTimes;
    const periodKeys = Object.keys(times)
      .filter(k => /^p\d+$/.test(k) && times[k] && times[k].start && times[k].end)
      .sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const dayOfWeek = now.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) return null;
    for (let i = 0; i < periodKeys.length - 1; i++) {
      const curEnd = timeToMinutes(times[periodKeys[i]].end);
      const nxtStart = timeToMinutes(times[periodKeys[i + 1]].start);
      if (curEnd < 0 || nxtStart < 0) continue;
      if (curMin >= curEnd && curMin < nxtStart) return 'break-' + i;
    }
    if (times.lunch && times.lunch.start && times.lunch.end) {
      const lunchStart = timeToMinutes(times.lunch.start);
      const lunchEnd = timeToMinutes(times.lunch.end);
      if (curMin >= lunchStart && curMin < lunchEnd) return 'break-lunch';
    }
    return null;
  }

  function isScheduleConfigured() {
    const state = getState();
    if (!state || !state.scheduleTimes) return false;
    const times = state.scheduleTimes;
    const p1 = times['p1'];
    const p2 = times['p2'];
    return !!(p1 && p2 && p1.start && p1.end && p2.start && p2.end);
  }

  function lockApp(isBreakLock, isRemoteLock) {
    if (isLocked) return;
    const overlay = document.getElementById('app-lock-overlay');
    if (!overlay) return;
    isLocked = true;
    const msg = document.getElementById('lock-break-message');
    const remoteMsg = document.getElementById('lock-remote-message');
    const title = document.getElementById('lock-title');
    const subtitle = document.querySelector('.lock-subtitle');

    if (isBreakLock) {
      if (msg) msg.style.display = 'flex';
      if (remoteMsg) remoteMsg.style.display = 'none';
      if (title) title.textContent = 'Teneffüs — Uygulama Kilitli';
      if (subtitle) subtitle.textContent = 'Devam etmek için öğretmen şifresini girin.';
    } else if (isRemoteLock) {
      if (msg) msg.style.display = 'none';
      if (remoteMsg) remoteMsg.style.display = 'flex';
      if (title) title.textContent = 'Akıllı Tahta Kilitli';
      if (subtitle) subtitle.textContent = 'Devam etmek için şifrenizi girin veya el terminalinizden açın.';
    } else {
      if (msg) msg.style.display = 'none';
      if (remoteMsg) remoteMsg.style.display = 'none';
      if (title) title.textContent = 'Uygulama Kilitli';
      if (subtitle) subtitle.textContent = 'Devam etmek için öğretmen şifresini girin.';
    }
    const errEl = document.getElementById('lock-error-msg');
    if (errEl) errEl.style.display = 'none';
    const input = document.getElementById('lock-password-input');
    if (input) { input.value = ''; }
    overlay.style.display = 'flex';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => overlay.classList.add('visible'));
    });

    // Ekran koruyucu (Ders Afişleri & Bilgi Kartları) aktifse başlat
    if (window.LockScreensaver) {
      if (typeof window.LockScreensaver.closeDesktopMessagePopup === 'function') {
        window.LockScreensaver.closeDesktopMessagePopup();
      }
      if (typeof window.LockScreensaver.start === 'function') {
        window.LockScreensaver.start({
          isBreakLock: !!isBreakLock,
          isRemoteLock: !!isRemoteLock,
          previewMode: false
        }).then((started) => {
          if (!started && isLocked) {
            setTimeout(() => { if (input) input.focus(); }, 250);
          }
        }).catch(() => {
          if (isLocked) setTimeout(() => { if (input) input.focus(); }, 250);
        });
      }
    } else {
      setTimeout(() => { if (input) input.focus(); }, 400);
    }

    if (window.safeCreateIcons) window.safeCreateIcons();
    else if (window.lucide) window.lucide.createIcons();

    // Akıllı tahtanın güncel kilit durumunu buluta bildir (terminal ikonu her zaman gerçek durumu yansıtsın)
    if (window.CloudSync && typeof window.CloudSync.pushLiveDesktopLockStatus === 'function') {
      window.CloudSync.pushLiveDesktopLockStatus(true, { unlockedBy: isRemoteLock ? 'terminal' : 'board' });
    }
  }

  function unlockApp(fromRemote = false) {
    isLocked = false;
    if (window.LockScreensaver && typeof window.LockScreensaver.stop === 'function') {
      window.LockScreensaver.stop();
    }
    const overlay = document.getElementById('app-lock-overlay');
    if (!overlay) return;
    overlay.classList.remove('visible');
    setTimeout(() => { overlay.style.display = 'none'; }, 350);

    // Kilit açıldığında buluttaki kilit durumunu güncelle (tahtadan şifreyle açıldıysa terminale anında bildir)
    if (window.CloudSync && typeof window.CloudSync.pushLiveDesktopLockStatus === 'function') {
      window.CloudSync.pushLiveDesktopLockStatus(false, { unlockedBy: fromRemote ? 'terminal' : 'board' });
    }
  }

  async function attemptUnlock() {
    const input = document.getElementById('lock-password-input');
    const errEl = document.getElementById('lock-error-msg');
    if (!input) return;
    const password = input.value.trim();
    if (!password) {
      if (errEl) { errEl.textContent = 'Lütfen şifrenizi girin.'; errEl.style.display = 'block'; }
      return;
    }
    const state = getState();
    if (!state || !state.appLock) return;
    const enteredHash = await sha256(password);
    const hashMatch = (enteredHash === state.appLock.passwordHash);
    const plainMatch = (state.appLock.plainPassword && password === String(state.appLock.plainPassword).trim());

    if (hashMatch || plainMatch) {
      try {
        const currentBreak = getCurrentBreakId();
        if (currentBreak) manuallyUnlockedBreakId = currentBreak;
      } catch (err) {
        console.warn('getCurrentBreakId error:', err);
      }
      unlockApp(false);
    } else {
      if (errEl) {
        errEl.textContent = 'Yanlış şifre. Lütfen tekrar deneyin.';
        errEl.style.display = 'block';
        const lockBox = document.getElementById('lock-box');
        if (lockBox) {
          lockBox.classList.add('shake');
          setTimeout(() => lockBox.classList.remove('shake'), 600);
        }
      }
      input.value = '';
      input.focus();
    }
  }

  function hasLockPassword(appLock) {
    return !!(appLock && (appLock.passwordHash || (appLock.plainPassword && String(appLock.plainPassword).trim())));
  }

  function isBreakModeActive(appLock) {
    return !!(appLock && appLock.breakModeEnabled && (appLock.enabled || hasLockPassword(appLock)));
  }

  function checkBreakNow() {
    try {
      if (document.hidden) return;
      const state = getState();
      if (!state || !state.appLock) return;
      if (!isBreakModeActive(state.appLock)) return;
      if (isLocked) return;
      const currentBreak = getCurrentBreakId();
      if (!currentBreak) {
        manuallyUnlockedBreakId = null;
        return;
      }
      if (manuallyUnlockedBreakId === currentBreak) return;
      lockApp(true);
    } catch (err) {
      console.warn('checkBreakNow error:', err);
    }
  }

  function startBreakCheck() {
    if (breakCheckInterval) clearInterval(breakCheckInterval);
    breakCheckInterval = setInterval(checkBreakNow, 15000);
    setTimeout(checkBreakNow, 800);
  }

  function syncBreakCheckState() {
    const state = getState();
    if (!state || !state.appLock) return;
    if (isBreakModeActive(state.appLock)) {
      if (!breakCheckInterval) startBreakCheck();
    } else if (breakCheckInterval) {
      clearInterval(breakCheckInterval);
      breakCheckInterval = null;
    }
  }

  function initLock() {
    const state = getState();
    if (!state || !state.appLock) return;
    if (state.appLock.enabled && state.appLock.passwordHash) lockApp(false);
    syncBreakCheckState();
  }

  async function savePassword(newPassword) {
    const hash = await sha256(newPassword);
    const state = getState();
    if (!state) return false;
    if (!state.appLock) state.appLock = {};
    state.appLock.enabled = true;
    state.appLock.passwordHash = hash;
    state.appLock.plainPassword = newPassword;
    saveCurrentState();
    if (state.appLock.breakModeEnabled) startBreakCheck();
    return true;
  }

  function removePassword() {
    const state = getState();
    if (!state) return;
    const prevScreensaver = state.appLock && state.appLock.screensaver ? state.appLock.screensaver : null;
    state.appLock = {
      enabled: false,
      passwordHash: null,
      plainPassword: null,
      breakModeEnabled: false,
      ...(prevScreensaver ? { screensaver: prevScreensaver } : {})
    };
    saveCurrentState();
    if (breakCheckInterval) { clearInterval(breakCheckInterval); breakCheckInterval = null; }
  }

  function setBreakMode(enabled) {
    const state = getState();
    if (!state || !state.appLock) return;
    state.appLock.breakModeEnabled = enabled;
    if (enabled) manuallyUnlockedBreakId = null;
    saveCurrentState();
    syncBreakCheckState();
    if (enabled && isBreakModeActive(state.appLock)) {
      checkBreakNow();
    }
  }

  document.addEventListener('stateChanged', () => {
    syncBreakCheckState();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      syncBreakCheckState();
      checkBreakNow();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    const unlockBtn = document.getElementById('lock-unlock-btn');
    if (unlockBtn) unlockBtn.addEventListener('click', attemptUnlock);

    const input = document.getElementById('lock-password-input');
    if (input) {
      input.addEventListener('keypress', (e) => { if (e.key === 'Enter') attemptUnlock(); });
    }

    const forgotBtn = document.getElementById('lock-forgot-btn');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', async () => {
        const confirmed = await window.confirmAsync(
          'UYARI: Şifrenizi sıfırlamak için TÜM VERİLERİNİZ SİLİNECEK.\n\n' +
          'Öğrenci bilgileri, notlar, ödevler dahil her şey kalıcı olarak silinir.\n\n' +
          'Devam etmek istiyor musunuz?'
        );
        if (confirmed) { localStorage.clear(); location.reload(); }
      });
    }

    setTimeout(initLock, 150);
  });

  window.AppLock = {
    savePassword,
    removePassword,
    setBreakMode,
    lockApp,
    unlockApp,
    isScheduleConfigured,
    getCurrentBreakId,
    hashPassword: sha256,
    get isLocked() { return isLocked; }
  };
})();
