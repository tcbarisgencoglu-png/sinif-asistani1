/**
 * Sınıf Asistanı — El Terminali: Kartlı Canlı Quiz Çoklu Tarayıcı (companion-live-quiz.js)
 * Akıllı tahtadan gelen aktif quiz oturumunu dinler, kamera ile tek karede
 * birden fazla öğrencinin yönelimli kartını (A/B/C/D) okuyup tahtaya iletir.
 */
(function (window) {
  'use strict';

  const SESSION_CACHE_KEY = 'sinif_companion_live_quiz_session';

  let remoteSession = null;
  let scannedAnswers = {}; // { cardId: 'A'|'B'|'C'|'D' }
  let cameraStream = null;
  let scanLoopTimer = null;
  let pushDebounceTimer = null;
  let isScanning = false;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadCachedSession() {
    if (remoteSession) {
      if (isSessionExpired(remoteSession)) {
        clearRemoteSession();
        return null;
      }
      return remoteSession;
    }
    try {
      const raw = localStorage.getItem(SESSION_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isSessionExpired(parsed)) {
          localStorage.removeItem(SESSION_CACHE_KEY);
          return null;
        }
        remoteSession = parsed;
      }
    } catch (e) { /* ignore */ }
    return remoteSession;
  }

  function isSessionExpired(sess) {
    if (!sess || !sess.active) return false;
    const ts = sess.receivedAt || (sess.timestamp ? new Date(sess.timestamp).getTime() : 0);
    if (!ts) return false;
    // 2 saatten eski veya önceki takvim gününden kalan unutulmuş önbelleği temizle
    if (Date.now() - ts > 2 * 60 * 60 * 1000) return true;
    const d1 = new Date(ts).toISOString().slice(0, 10);
    const d2 = new Date().toISOString().slice(0, 10);
    return d1 !== d2;
  }

  function clearRemoteSession() {
    remoteSession = null;
    scannedAnswers = {};
    try {
      localStorage.removeItem(SESSION_CACHE_KEY);
    } catch (e) { /* ignore */ }
    stopCamera();
    const view = document.getElementById('view-live-quiz');
    if (view && view.style.display !== 'none') {
      render();
    }
  }

  function handleRemoteSession(payload) {
    if (!payload) return;
    if (!payload.active) {
      clearRemoteSession();
      return;
    }

    const prevKey = remoteSession ? `${remoteSession.sessionId}_${remoteSession.questionIndex}` : '';
    const nextKey = `${payload.sessionId}_${payload.questionIndex}`;

    remoteSession = { ...payload, receivedAt: Date.now() };
    try {
      localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(remoteSession));
    } catch (e) { /* ignore */ }

    if (prevKey !== nextKey) {
      scannedAnswers = {};
    }

    const view = document.getElementById('view-live-quiz');
    if (view && view.style.display !== 'none') {
      render();
    }
  }

  function init() {
    loadCachedSession();
    render();
  }

  function exitView() {
    stopCamera();
    if (window.Companion && typeof window.Companion.showView === 'function') {
      window.Companion.showView('dashboard');
    }
  }

  function pushAnswersNow() {
    if (!remoteSession || !remoteSession.active) return;
    if (!window.CloudSync || typeof window.CloudSync.pushLiveQuizScan !== 'function') return;

    const answers = Object.entries(scannedAnswers).map(([cid, ans]) => ({
      cardId: parseInt(cid, 10),
      answer: ans
    }));
    if (answers.length === 0) return;

    window.CloudSync.pushLiveQuizScan(remoteSession.sessionId, remoteSession.questionIndex, answers);
  }

  function schedulePushAnswers() {
    if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
    pushDebounceTimer = setTimeout(() => {
      pushAnswersNow();
    }, 350);
  }

  async function startCamera() {
    if (isScanning) return;
    const video = document.getElementById('c-lq-video');
    if (!video || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (window.Companion) window.Companion.showToast('Kamera erişimi desteklenmiyor.');
      return;
    }

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });
      video.srcObject = cameraStream;
      await video.play();
      isScanning = true;
      updateScanButtonsUI();
      runScanLoop();
    } catch (err) {
      console.warn('Canlı Quiz kamera açılamadı:', err);
      if (window.Companion) window.Companion.showToast('Kamera açılamadı. İzinleri kontrol edin.');
    }
  }

  function stopCamera() {
    isScanning = false;
    if (scanLoopTimer) {
      clearTimeout(scanLoopTimer);
      scanLoopTimer = null;
    }
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      cameraStream = null;
    }
    const video = document.getElementById('c-lq-video');
    if (video) video.srcObject = null;
    updateScanButtonsUI();
  }

  function updateScanButtonsUI() {
    const startBtn = document.getElementById('c-lq-btn-start-cam');
    const stopBtn = document.getElementById('c-lq-btn-stop-cam');
    const camBox = document.getElementById('c-lq-cam-box');
    if (startBtn) startBtn.style.display = isScanning ? 'none' : 'inline-flex';
    if (stopBtn) stopBtn.style.display = isScanning ? 'inline-flex' : 'none';
    if (camBox) camBox.style.display = isScanning ? 'block' : 'none';
  }

  function runScanLoop() {
    if (!isScanning) return;
    const video = document.getElementById('c-lq-video');
    const overlay = document.getElementById('c-lq-overlay');

    if (video && video.readyState >= 2 && window.LiveQuizCards) {
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      const targetW = Math.min(1280, vw);
      const targetH = Math.round(targetW * (vh / vw));

      if (!runScanLoop._workCanvas) {
        runScanLoop._workCanvas = document.createElement('canvas');
      }
      const work = runScanLoop._workCanvas;
      work.width = targetW;
      work.height = targetH;
      const ctx = work.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, targetW, targetH);

      const imgData = ctx.getImageData(0, 0, targetW, targetH);
      const validIds = (remoteSession && Array.isArray(remoteSession.participants))
        ? new Set(remoteSession.participants.map(p => parseInt(p.cardId, 10)).filter(n => n > 0))
        : null;

      const found = window.LiveQuizCards.scanCardsInImageData(imgData, validIds);

      // Overlay kutularını çiz
      if (overlay) {
        overlay.width = targetW;
        overlay.height = targetH;
        const octx = overlay.getContext('2d');
        octx.clearRect(0, 0, targetW, targetH);
        found.forEach(item => {
          const b = item.box;
          octx.strokeStyle = '#22c55e';
          octx.lineWidth = 3;
          octx.strokeRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
          octx.fillStyle = 'rgba(22, 163, 74, 0.9)';
          octx.fillRect(b.minX, Math.max(0, b.minY - 22), 78, 20);
          octx.fillStyle = '#ffffff';
          octx.font = 'bold 13px sans-serif';
          octx.fillText(`#${item.cardId}: ${item.answer}`, b.minX + 5, Math.max(14, b.minY - 7));
        });
      }

      let changed = false;
      found.forEach(item => {
        if (scannedAnswers[item.cardId] !== item.answer) {
          scannedAnswers[item.cardId] = item.answer;
          changed = true;
        }
      });

      if (changed) {
        if (window.Companion) window.Companion.vibrate(15);
        updateRosterUI();
        schedulePushAnswers();
      }
    }

    scanLoopTimer = setTimeout(runScanLoop, 140);
  }

  function updateRosterUI() {
    const countEl = document.getElementById('c-lq-scanned-count');
    const rosterEl = document.getElementById('c-lq-roster');
    if (!remoteSession || !Array.isArray(remoteSession.participants)) return;

    const participants = remoteSession.participants;
    const scannedCnt = participants.filter(p => scannedAnswers[p.cardId]).length;
    if (countEl) countEl.textContent = `${scannedCnt} / ${participants.length} Okundu`;

    if (rosterEl) {
      rosterEl.innerHTML = participants.map(p => {
        const ans = scannedAnswers[p.cardId];
        return `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 7px 10px; border-radius: 10px; background: ${ans ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.06)'}; border: 1px solid ${ans ? 'rgba(16,185,129,0.45)' : 'rgba(255,255,255,0.12)'};">
            <span style="font-size: 12.5px; font-weight: 700; color: #ffffff;">#${p.cardId} ${esc(p.name)}</span>
            <span style="font-size: 12px; font-weight: 800; color: ${ans ? '#34d399' : '#94a3b8'};">${ans ? `✓ ${ans}` : 'Bekliyor'}</span>
          </div>
        `;
      }).join('');
    }
  }

  function render() {
    const container = document.getElementById('c-lq-container');
    if (!container) return;

    if (!remoteSession || !remoteSession.active) {
      stopCamera();
      container.innerHTML = `
        <div style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); border-radius: 16px; padding: 22px 16px; text-align: center; color: #e2e8f0;">
          <div style="font-size: 36px; margin-bottom: 8px;">🪪</div>
          <div style="font-size: 15px; font-weight: 800; color: #ffffff; margin-bottom: 6px;">Aktif Canlı Quiz Bekleniyor</div>
          <p style="font-size: 12.5px; color: #cbd5e1; margin: 0; line-height: 1.45;">
            Masaüstü / Akıllı Tahta uygulamasında <strong>Oyunlar → Kartlı Canlı Quiz</strong> ekranından bir quiz başlattığınızda soru ve tarayıcı burada otomatik açılır.
          </p>
        </div>
      `;
      return;
    }

    const modeLabel = remoteSession.mode === 'group' ? '👥 Grup Modu' : '👤 Bireysel Mod';
    container.innerHTML = `
      <div style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); border-radius: 14px; padding: 12px; margin-bottom: 10px;">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; flex-wrap: wrap;">
          <span style="font-size: 11px; font-weight: 800; background: #4f46e5; color: #fff; padding: 2px 8px; border-radius: 999px;">Soru ${remoteSession.questionIndex + 1} / ${remoteSession.totalQuestions}</span>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="font-size: 11px; font-weight: 700; color: #34d399;">${modeLabel}</span>
            <button type="button" id="c-lq-btn-clear-session" title="Oturumu kapat ve bekleme ekranına dön" style="font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(239,68,68,0.45); background: rgba(239,68,68,0.16); color: #fca5a5; cursor: pointer;">✕ Kapat</button>
          </div>
        </div>
        <div style="font-size: 13.5px; font-weight: 700; color: #ffffff; line-height: 1.35;">${esc(remoteSession.questionText || '')}</div>
      </div>

      <div style="display: flex; gap: 8px; margin-bottom: 10px;">
        <button type="button" id="c-lq-btn-start-cam" style="flex: 1; height: 44px; border-radius: 12px; border: none; background: linear-gradient(135deg, #10b981, #059669); color: #fff; font-weight: 800; font-size: 13.5px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer;">
          <i data-lucide="camera" style="width: 18px; height: 18px;"></i> Sınıfı Tara
        </button>
        <button type="button" id="c-lq-btn-stop-cam" style="flex: 1; height: 44px; border-radius: 12px; border: none; background: #ef4444; color: #fff; font-weight: 800; font-size: 13.5px; display: none; align-items: center; justify-content: center; gap: 6px; cursor: pointer;">
          <i data-lucide="square" style="width: 16px; height: 16px;"></i> Taramayı Durdur
        </button>
        <button type="button" id="c-lq-btn-send" style="height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.25); background: rgba(79,70,229,0.85); color: #fff; font-weight: 800; font-size: 13px; cursor: pointer;">
          📤 Gönder
        </button>
      </div>

      <div id="c-lq-cam-box" style="display: none; position: relative; border-radius: 14px; overflow: hidden; border: 2px solid #10b981; margin-bottom: 10px; background: #000;">
        <video id="c-lq-video" playsinline muted style="width: 100%; display: block;"></video>
        <canvas id="c-lq-overlay" style="position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;"></canvas>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
        <span style="font-size: 12px; font-weight: 700; color: #cbd5e1;">Katılımcı Durumu</span>
        <span id="c-lq-scanned-count" style="font-size: 12px; font-weight: 800; color: #34d399;">0 / ${(remoteSession.participants || []).length} Okundu</span>
      </div>
      <div id="c-lq-roster" style="display: flex; flex-direction: column; gap: 6px; max-height: 36vh; overflow-y: auto;"></div>
    `;

    container.querySelector('#c-lq-btn-start-cam')?.addEventListener('click', startCamera);
    container.querySelector('#c-lq-btn-stop-cam')?.addEventListener('click', stopCamera);
    container.querySelector('#c-lq-btn-clear-session')?.addEventListener('click', clearRemoteSession);
    container.querySelector('#c-lq-btn-send')?.addEventListener('click', () => {
      pushAnswersNow();
      if (window.Companion) window.Companion.showToast('Okunan cevaplar tahtaya iletildi.');
    });

    updateScanButtonsUI();
    updateRosterUI();
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  window.CompanionLiveQuiz = {
    init,
    exitView,
    handleRemoteSession,
    clearRemoteSession,
    stopCamera
  };
})(window);
