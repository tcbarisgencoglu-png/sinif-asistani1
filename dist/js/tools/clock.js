/**
 * Sınıf Asistanı — İnteraktif Saat & Zaman Atölyesi
 * İlkokul (1-4. Sınıf) ve Ortaokul (5-8. Sınıf) kademelerine uyumlu,
 * sürüklenebilir analog saat, dijital dönüşüm, geçen zaman, birim dönüşümü ve tahta etkinlikleri.
 */
(function () {
  'use strict';

  const pad2 = (n) => String(Math.floor(Math.abs(n)) % 100).padStart(2, '0');
  const mod = (n, m) => ((n % m) + m) % m;

  function formatDigital(totalMin, use24h, showSec, sec) {
    const mins = mod(totalMin, 1440);
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const hDisp = use24h ? h24 : ((h24 % 12) || 12);
    const secStr = showSec ? `:${pad2(sec || 0)}` : '';
    const ampm = use24h ? '' : (h24 < 12 ? 'ÖÖ' : 'ÖS');
    return {
      text: `${pad2(hDisp)}:${pad2(m)}${secStr}`,
      ampm,
      h24,
      h12: (h24 % 12) || 12,
      m,
      isNight: h24 < 6 || h24 >= 20
    };
  }

  function getHandAngleDeg(h24, m) {
    const hourAngle = ((h24 % 12) + m / 60) * 30;
    const minAngle = m * 6;
    let diff = Math.abs(hourAngle - minAngle) % 360;
    if (diff > 180) diff = 360 - diff;
    return Math.round(diff * 10) / 10;
  }

  function turkishHourName(h) {
    const names = {
      1: 'bir', 2: 'iki', 3: 'üç', 4: 'dört', 5: 'beş', 6: 'altı',
      7: 'yedi', 8: 'sekiz', 9: 'dokuz', 10: 'on', 11: 'on bir', 12: 'on iki'
    };
    return names[(h % 12) || 12] || String(h);
  }

  function turkishHourAccusative(h) {
    const map = {
      1: 'biri', 2: 'ikiyi', 3: 'üçü', 4: 'dördü', 5: 'beşi', 6: 'altıyı',
      7: 'yediyi', 8: 'sekizi', 9: 'dokuzu', 10: 'onu', 11: 'on biri', 12: 'on ikiyi'
    };
    return map[(h % 12) || 12];
  }

  function turkishHourDative(h) {
    const map = {
      1: 'bire', 2: 'ikiye', 3: 'üçe', 4: 'dörde', 5: 'beşe', 6: 'altıya',
      7: 'yediye', 8: 'sekize', 9: 'dokuza', 10: 'ona', 11: 'on bire', 12: 'on ikiye'
    };
    return map[(h % 12) || 12];
  }

  function getTurkishTimeReading(totalMin) {
    const mins = mod(totalMin, 1440);
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const h12 = (h24 % 12) || 12;
    const nextH12 = (h12 % 12) + 1;

    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const period = h24 < 6 ? 'Gece' : (h24 < 12 ? 'Sabah' : (h24 < 18 ? 'Öğleden sonra' : (h24 < 21 ? 'Akşam' : 'Gece')));

    let phrase = '';
    if (m === 0) phrase = `Saat tam ${turkishHourName(h12)}`;
    else if (m === 15) phrase = `${cap(turkishHourAccusative(h12))} çeyrek geçiyor`;
    else if (m === 30) phrase = `Saat ${turkishHourName(h12)} buçuk`;
    else if (m === 45) phrase = `${cap(turkishHourDative(nextH12))} çeyrek var`;
    else if (m < 30) phrase = `${cap(turkishHourAccusative(h12))} ${m} geçiyor`;
    else phrase = `${cap(turkishHourDative(nextH12))} ${60 - m} var`;

    return { phrase, period };
  }

  function formatDuration(mins) {
    const total = Math.max(0, Math.round(mins));
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h === 0) return `${m} dakika`;
    if (m === 0) return `${h} saat`;
    return `${h} saat ${m} dakika`;
  }

  function polar(cx, cy, r, deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function angleArcPath(cx, cy, r, startDeg, endDeg) {
    let diff = mod(endDeg - startDeg, 360);
    let a0 = startDeg;
    let a1 = endDeg;
    if (diff > 180) {
      a0 = endDeg;
      a1 = startDeg;
      diff = 360 - diff;
    }
    const p0 = polar(cx, cy, r, a0);
    const p1 = polar(cx, cy, r, a1);
    const largeArc = diff > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} Z`;
  }

  function renderClockSVG({ totalMin, sec = 0, size = 270, showMinLabels = true, showSecHand = false, showAngle = false, showHandLabels = false, isNight = false, idAttr = 'clk-main-svg', arcMinutes = null }) {
    const cx = 120;
    const cy = 120;
    const r = 104;

    const mins = mod(totalMin, 1440);
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const hourDeg = ((h24 % 12) + m / 60) * 30;
    const minDeg = m * 6;
    const secDeg = sec * 6;
    const angleDeg = getHandAngleDeg(h24, m);

    const faceFill = isNight ? '#0f172a' : '#ffffff';
    const rimStroke = isNight ? '#475569' : '#1e293b';
    const textColor = isNight ? '#f1f5f9' : '#0f172a';
    const tickColor = isNight ? '#64748b' : '#94a3b8';

    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const isHour = i % 5 === 0;
      const p1 = polar(cx, cy, r - (isHour ? 11 : 6), i * 6);
      const p2 = polar(cx, cy, r - 1, i * 6);
      ticks += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${isHour ? textColor : tickColor}" stroke-width="${isHour ? 3 : 1.4}" stroke-linecap="round"/>`;
    }

    let numbers = '';
    for (let h = 1; h <= 12; h++) {
      const p = polar(cx, cy, r - 25, h * 30);
      numbers += `<text x="${p.x.toFixed(1)}" y="${(p.y + 6).toFixed(1)}" text-anchor="middle" font-size="18" font-weight="900" fill="${textColor}">${h}</text>`;
      if (showMinLabels) {
        const pm = polar(cx, cy, r + 10, h * 30);
        const mv = (h * 5) % 60;
        numbers += `<text x="${pm.x.toFixed(1)}" y="${(pm.y + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0ea5e9">${mv === 0 ? '60' : mv}</text>`;
      }
    }

    // Optional angle wedge between hour and minute hand
    let angleOverlay = '';
    if (showAngle && angleDeg > 0) {
      angleOverlay = `
        <path d="${angleArcPath(cx, cy, 38, hourDeg, minDeg)}" fill="rgba(245, 158, 11, 0.25)" stroke="#f59e0b" stroke-width="1.5"/>
        <text x="${cx}" y="${cy + 58}" text-anchor="middle" font-size="12" font-weight="900" fill="#d97706">${angleDeg}°</text>
      `;
    }

    // Optional elapsed arc wedge (used in Elapsed mode)
    let elapsedArc = '';
    if (arcMinutes !== null && arcMinutes > 0 && arcMinutes < 60) {
      const startDeg = mod(minDeg - arcMinutes * 6, 360);
      const p0 = polar(cx, cy, r - 12, startDeg);
      const p1 = polar(cx, cy, r - 12, minDeg);
      const largeArc = arcMinutes > 30 ? 1 : 0;
      elapsedArc = `<path d="M ${cx} ${cy} L ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${r - 12} ${r - 12} 0 ${largeArc} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Z" fill="rgba(16,185,129,0.2)"/>`;
    }

    const pHour = polar(cx, cy, 56, hourDeg);
    const pMin = polar(cx, cy, 80, minDeg);
    const pSec = polar(cx, cy, 86, secDeg);

    return `
      <svg id="${idAttr}" viewBox="0 0 240 240" width="${size}" height="${size}" style="max-width:100%;height:auto;overflow:visible;">
        <circle cx="${cx}" cy="${cy}" r="${r + 2}" fill="${faceFill}" stroke="${rimStroke}" stroke-width="5"/>
        ${elapsedArc}
        ${angleOverlay}
        ${ticks}
        ${numbers}

        <!-- Akrep (Saat) -->
        <g class="clk-hand-drag" data-clk-hand="hour">
          <line x1="${cx}" y1="${cy}" x2="${pHour.x.toFixed(1)}" y2="${pHour.y.toFixed(1)}" stroke="transparent" stroke-width="18" stroke-linecap="round"/>
          <line x1="${cx}" y1="${cy}" x2="${pHour.x.toFixed(1)}" y2="${pHour.y.toFixed(1)}" stroke="#6366f1" stroke-width="7" stroke-linecap="round"/>
          <circle cx="${pHour.x.toFixed(1)}" cy="${pHour.y.toFixed(1)}" r="4.5" fill="#6366f1"/>
        </g>

        <!-- Yelkovan (Dakika) -->
        <g class="clk-hand-drag" data-clk-hand="minute">
          <line x1="${cx}" y1="${cy}" x2="${pMin.x.toFixed(1)}" y2="${pMin.y.toFixed(1)}" stroke="transparent" stroke-width="16" stroke-linecap="round"/>
          <line x1="${cx}" y1="${cy}" x2="${pMin.x.toFixed(1)}" y2="${pMin.y.toFixed(1)}" stroke="#0ea5e9" stroke-width="5" stroke-linecap="round"/>
          <circle cx="${pMin.x.toFixed(1)}" cy="${pMin.y.toFixed(1)}" r="4" fill="#0ea5e9"/>
        </g>

        ${showSecHand ? `
          <line x1="${cx}" y1="${cy}" x2="${pSec.x.toFixed(1)}" y2="${pSec.y.toFixed(1)}" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>
        ` : ''}

        <circle cx="${cx}" cy="${cy}" r="6.5" fill="#1e293b" stroke="#fff" stroke-width="2"/>

        ${showHandLabels ? `
          <text x="${cx}" y="${238}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#6366f1">● Akrep (Saat) &nbsp;&nbsp; <tspan fill="#0ea5e9">● Yelkovan (Dakika)</tspan></text>
        ` : ''}
      </svg>
    `;
  }

  function burstConfetti() {
    const wrap = document.createElement('div');
    wrap.className = 'fr-confetti-burst';
    const colors = ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#ec4899'];
    for (let i = 0; i < 24; i++) {
      const dot = document.createElement('span');
      dot.className = 'fr-confetti-piece';
      dot.style.left = `${15 + Math.random() * 70}%`;
      dot.style.top = `${12 + Math.random() * 20}%`;
      dot.style.background = colors[i % colors.length];
      dot.style.animationDelay = `${Math.random() * 0.2}s`;
      wrap.appendChild(dot);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 1450);
  }

  function mountClock(container, ctx) {
    let level = ctx.level || 'primary';
    let tickTimer = null;

    const now = new Date();
    const state = {
      mode: 'explore', // explore | elapsed | convert | quiz
      totalMin: 9 * 60 + 15, // 09:15
      sec: now.getSeconds(),
      use24h: level === 'middle',
      showMinLabels: true,
      showSecHand: level === 'middle',
      showAngle: level === 'middle',
      showHandLabels: true,
      hideDigital: false,
      hideAnalog: false,
      isPlaying: false,

      // Elapsed time mode
      startMin: 8 * 60 + 40, // 08:40
      endMin: 11 * 60 + 15,  // 11:15
      hideElapsed: true,

      // Converter
      convHours: 2,
      convMins: 150,
      convDays: 3,

      // Quiz
      quizTask: null,
      quizMinutes: 12 * 60,
      quizFeedback: null,
      quizScore: 0,
      quizStreak: 0
    };

    function stopTimer() {
      if (tickTimer) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      state.isPlaying = false;
    }

    function startLiveTimer() {
      stopTimer();
      state.isPlaying = true;
      tickTimer = setInterval(() => {
        if (state.showSecHand) {
          state.sec = (state.sec + 1) % 60;
          if (state.sec === 0) state.totalMin = mod(state.totalMin + 1, 1440);
        } else {
          state.totalMin = mod(state.totalMin + 1, 1440);
        }
        render();
      }, state.showSecHand ? 1000 : 650);
    }

    function createQuizTask() {
      state.quizFeedback = null;
      const roll = Math.random();
      const stepPool = level === 'primary' ? [0, 15, 30, 45, 5, 10, 20, 25, 35, 40, 50, 55] : null;
      const randMin = () => stepPool
        ? stepPool[Math.floor(Math.random() * stepPool.length)]
        : Math.floor(Math.random() * 60);
      const randHour = () => Math.floor(Math.random() * 12) + (level === 'middle' && Math.random() < 0.5 ? 12 : 0);

      if (roll < 0.36) {
        const targetH = randHour();
        const targetM = level === 'primary' ? ([0, 15, 30, 45][Math.floor(Math.random() * 4)]) : randMin();
        const targetTotal = targetH * 60 + targetM;
        state.quizMinutes = 12 * 60;
        state.quizTask = { kind: 'set', target: targetTotal };
      } else if (roll < 0.7) {
        const targetTotal = randHour() * 60 + randMin();
        const options = [targetTotal];
        while (options.length < 4) {
          const cand = mod(targetTotal + (Math.floor(Math.random() * 7) - 3) * 15 + (Math.floor(Math.random() * 3) - 1) * (level === 'middle' ? 5 : 60), 1440);
          if (cand !== targetTotal && !options.includes(cand)) options.push(cand);
        }
        options.sort(() => Math.random() - 0.5);
        state.quizTask = { kind: 'read', target: targetTotal, options, picked: null };
      } else {
        const sH = 8 + Math.floor(Math.random() * 6);
        const sM = [0, 15, 30, 45][Math.floor(Math.random() * 4)];
        const dur = level === 'primary'
          ? [30, 45, 60, 90, 120, 150][Math.floor(Math.random() * 6)]
          : (Math.floor(Math.random() * 5) * 30 + [10, 15, 20, 25, 35, 40][Math.floor(Math.random() * 6)]);
        const start = sH * 60 + sM;
        const end = mod(start + dur, 1440);
        const options = [dur];
        while (options.length < 4) {
          const cand = Math.max(15, dur + (Math.floor(Math.random() * 5) - 2) * (level === 'primary' ? 30 : 20));
          if (cand !== dur && !options.includes(cand)) options.push(cand);
        }
        options.sort(() => Math.random() - 0.5);
        state.quizTask = { kind: 'elapsed', start, end, answer: dur, options, picked: null };
      }
    }

    function renderModeBar() {
      const modes = [
        { id: 'explore', label: 'Keşfet & Çevir', icon: 'clock' },
        { id: 'elapsed', label: 'Geçen Zaman', icon: 'timer' },
        { id: 'convert', label: 'Birim Dönüşümü', icon: 'arrow-left-right' },
        { id: 'quiz', label: 'Hızlı Etkinlik', icon: 'trophy' }
      ];
      return `
        <div class="fr-mode-bar">
          ${modes.map(m => `
            <button type="button" class="fr-mode-btn ${state.mode === m.id ? 'active' : ''}" data-clk-mode="${m.id}">
              <i data-lucide="${m.icon}" style="width:16px;height:16px;"></i>
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    /* ---- 1. Keşfet & Çevir ---- */
    function renderExplore() {
      const d = formatDigital(state.totalMin, state.use24h, state.showSecHand, state.sec);
      const reading = getTurkishTimeReading(state.totalMin);
      const angle = getHandAngleDeg(d.h24, d.m);

      return `
        <div class="fr-toolbar-row">
          <div class="fr-model-pills">
            <button type="button" class="fr-model-btn ${state.use24h ? 'active' : ''}" data-clk-toggle="use24h">24 Saat</button>
            <button type="button" class="fr-model-btn ${state.showMinLabels ? 'active' : ''}" data-clk-toggle="showMinLabels">Dakika Çemberi</button>
            <button type="button" class="fr-model-btn ${state.showSecHand ? 'active' : ''}" data-clk-toggle="showSecHand">Saniye İbresi</button>
            <button type="button" class="fr-model-btn ${state.showAngle ? 'active' : ''}" data-clk-toggle="showAngle">Açı (°)</button>
            <button type="button" class="fr-model-btn ${state.showHandLabels ? 'active' : ''}" data-clk-toggle="showHandLabels">İbre Adları</button>
          </div>
          <span class="fr-level-hint">
            <i data-lucide="graduation-cap" style="width:14px;height:14px;"></i>
            ${level === 'middle' ? 'Ortaokul 5-8. Sınıf' : 'İlkokul 1-4. Sınıf'}
          </span>
        </div>

        <div class="clk-stage">
          <div class="clk-main-grid">
            <div class="clk-face-card ${d.isNight ? 'is-night' : 'is-day'}">
              <div class="clk-sky-badge">
                <span>${d.isNight ? '🌙' : '☀️'}</span>
                <span>${reading.period}</span>
                ${state.showAngle ? `<span>· Açı: ${angle}°</span>` : ''}
              </div>
              <div class="clk-svg-wrap">
                ${state.hideAnalog ? `
                  <div class="fr-hidden-curtain" style="min-height:255px;">
                    <i data-lucide="eye-off" style="width:36px;height:36px;"></i>
                    <span>Analog saat gizli — Öğrenciler tahtada çizsin!</span>
                    <button type="button" class="tt-tool-btn tt-btn-primary" data-clk-toggle="hideAnalog">Saati Göster</button>
                  </div>
                ` : renderClockSVG({
                  totalMin: state.totalMin,
                  sec: state.sec,
                  size: 290,
                  showMinLabels: state.showMinLabels,
                  showSecHand: state.showSecHand,
                  showAngle: state.showAngle,
                  showHandLabels: state.showHandLabels,
                  isNight: d.isNight,
                  idAttr: 'clk-explore-svg'
                })}
              </div>
              <div class="fr-tip" style="color:${d.isNight ? '#94a3b8' : 'var(--text-muted)'};">
                Akrep veya yelkovanı doğrudan sürükleyerek saati çevirebilirsiniz.
              </div>
            </div>

            <div class="fr-control-card">
              <div class="clk-digital-box">
                <div class="clk-digital-time">${state.hideDigital ? '??:??' : d.text}</div>
                <div class="clk-digital-sub">${state.hideDigital ? 'GİZLİ' : (state.use24h ? '24 SAATLİK SİSTEM' : `${d.ampm} · 12 SAATLİK SİSTEM`)}</div>
              </div>

              <div class="clk-reading-box">
                ${state.hideDigital ? 'Okunuşu görmek için dijitali açın' : reading.phrase}
              </div>

              <div class="clk-preset-grid">
                <button type="button" class="clk-mini-btn" data-clk-add="-60">−1 sa</button>
                <button type="button" class="clk-mini-btn" data-clk-add="60">+1 sa</button>
                <button type="button" class="clk-mini-btn" data-clk-add="-15">−15 dk</button>
                <button type="button" class="clk-mini-btn" data-clk-add="15">+15 dk</button>
                <button type="button" class="clk-mini-btn" data-clk-add="-5">−5 dk</button>
                <button type="button" class="clk-mini-btn" data-clk-add="5">+5 dk</button>
                <button type="button" class="clk-mini-btn" data-clk-add="-1">−1 dk</button>
                <button type="button" class="clk-mini-btn" data-clk-add="1">+1 dk</button>
              </div>

              <div class="clk-preset-grid">
                <button type="button" class="clk-mini-btn" data-clk-set-min="0">Tam</button>
                <button type="button" class="clk-mini-btn" data-clk-set-min="15">Çeyrek Geçe</button>
                <button type="button" class="clk-mini-btn" data-clk-set-min="30">Buçuk</button>
                <button type="button" class="clk-mini-btn" data-clk-set-min="45">Çeyrek Kala</button>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.45rem;">
                <button type="button" class="tt-tool-btn ${state.hideDigital ? 'active' : ''}" data-clk-toggle="hideDigital" style="justify-content:center;">
                  <i data-lucide="${state.hideDigital ? 'eye' : 'eye-off'}" style="width:14px;height:14px;"></i> Dijital ${state.hideDigital ? 'Göster' : 'Gizle'}
                </button>
                <button type="button" class="tt-tool-btn ${state.hideAnalog ? 'active' : ''}" data-clk-toggle="hideAnalog" style="justify-content:center;">
                  <i data-lucide="${state.hideAnalog ? 'eye' : 'eye-off'}" style="width:14px;height:14px;"></i> Analog ${state.hideAnalog ? 'Göster' : 'Gizle'}
                </button>
                <button type="button" class="tt-tool-btn" data-clk-action="set-now" style="justify-content:center;">
                  <i data-lucide="locate-fixed" style="width:14px;height:14px;"></i> Şu Anki Saat
                </button>
                <button type="button" class="tt-tool-btn ${state.isPlaying ? 'tt-btn-success' : 'tt-btn-primary'}" data-clk-action="toggle-play" style="justify-content:center;">
                  <i data-lucide="${state.isPlaying ? 'pause' : 'play'}" style="width:14px;height:14px;"></i> ${state.isPlaying ? 'Durdur' : 'İlerlet'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    /* ---- 2. Geçen Zaman (Süre Hesabı) ---- */
    function renderElapsed() {
      const startD = formatDigital(state.startMin, true, false, 0);
      const endD = formatDigital(state.endMin, true, false, 0);
      const diff = mod(state.endMin - state.startMin, 1440);
      const arcMin = diff < 60 ? diff : null;

      return `
        <div class="clk-stage">
          <div class="clk-elapsed-grid">
            <div class="clk-elapsed-card">
              <span class="tt-badge">Başlangıç Saati</span>
              ${renderClockSVG({ totalMin: state.startMin, size: 190, showMinLabels: state.showMinLabels, isNight: startD.isNight, idAttr: 'clk-start-svg' })}
              <div style="font-family:monospace;font-size:1.75rem;font-weight:900;color:var(--primary);">${startD.text}</div>
              <div class="clk-preset-grid" style="width:100%;">
                <button type="button" class="clk-mini-btn" data-clk-el="start:-60">−1s</button>
                <button type="button" class="clk-mini-btn" data-clk-el="start:60">+1s</button>
                <button type="button" class="clk-mini-btn" data-clk-el="start:-15">−15d</button>
                <button type="button" class="clk-mini-btn" data-clk-el="start:15">+15d</button>
              </div>
            </div>

            <div class="clk-elapsed-result ${state.hideElapsed ? 'is-hidden' : ''}" data-clk-toggle="hideElapsed">
              <span style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.05em;">Geçen Süre</span>
              <span style="font-size:1.45rem;">${state.hideElapsed ? '?' : formatDuration(diff)}</span>
              <span style="font-size:0.74rem;opacity:0.8;">${state.hideElapsed ? 'Görmek için tıkla' : `Toplam ${diff} dk`}</span>
            </div>

            <div class="clk-elapsed-card">
              <span class="tt-badge tt-badge-level">Bitiş Saati</span>
              ${renderClockSVG({ totalMin: state.endMin, size: 190, showMinLabels: state.showMinLabels, isNight: endD.isNight, idAttr: 'clk-end-svg', arcMinutes: arcMin })}
              <div style="font-family:monospace;font-size:1.75rem;font-weight:900;color:#059669;">${endD.text}</div>
              <div class="clk-preset-grid" style="width:100%;">
                <button type="button" class="clk-mini-btn" data-clk-el="end:-60">−1s</button>
                <button type="button" class="clk-mini-btn" data-clk-el="end:60">+1s</button>
                <button type="button" class="clk-mini-btn" data-clk-el="end:-15">−15d</button>
                <button type="button" class="clk-mini-btn" data-clk-el="end:15">+15d</button>
              </div>
            </div>
          </div>

          <div class="clk-timeline-wrap">
            <div class="fr-nl-title">Günlük Zaman Çizelgesi (${startD.text} → ${endD.text})</div>
            <svg viewBox="0 0 600 66" style="width:100%;height:auto;">
              <line x1="20" y1="34" x2="580" y2="34" stroke="var(--border-color, #cbd5e1)" stroke-width="8" stroke-linecap="round"/>
              ${(() => {
                const x1 = 20 + (mod(state.startMin, 1440) / 1440) * 560;
                const x2 = 20 + (mod(state.endMin, 1440) / 1440) * 560;
                if (x2 >= x1) {
                  return `<line x1="${x1.toFixed(1)}" y1="34" x2="${x2.toFixed(1)}" y2="34" stroke="#10b981" stroke-width="8" stroke-linecap="round"/>`;
                }
                return `<line x1="${x1.toFixed(1)}" y1="34" x2="580" y2="34" stroke="#10b981" stroke-width="8" stroke-linecap="round"/><line x1="20" y1="34" x2="${x2.toFixed(1)}" y2="34" stroke="#10b981" stroke-width="8" stroke-linecap="round"/>`;
              })()}
              ${[0, 6, 12, 18, 24].map(h => {
                const x = 20 + (h / 24) * 560;
                return `<text x="${x.toFixed(1)}" y="58" text-anchor="middle" font-size="11" font-weight="800" fill="var(--text-muted, #64748b)">${pad2(h === 24 ? 0 : h)}:00</text>`;
              }).join('')}
              <circle cx="${(20 + (mod(state.startMin, 1440) / 1440) * 560).toFixed(1)}" cy="34" r="8" fill="#6366f1" stroke="#fff" stroke-width="2"/>
              <circle cx="${(20 + (mod(state.endMin, 1440) / 1440) * 560).toFixed(1)}" cy="34" r="8" fill="#059669" stroke="#fff" stroke-width="2"/>
            </svg>
          </div>

          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-clk-action="el-random">
              <i data-lucide="shuffle" style="width:15px;height:15px;"></i> Rastgele Problem
            </button>
            <button type="button" class="tt-tool-btn tt-btn-primary" data-clk-toggle="hideElapsed">
              <i data-lucide="${state.hideElapsed ? 'eye' : 'eye-off'}" style="width:15px;height:15px;"></i> ${state.hideElapsed ? 'Süreyi Göster' : 'Süreyi Gizle'}
            </button>
          </div>
        </div>
      `;
    }

    /* ---- 3. Birim Dönüşümü ---- */
    function renderConvert() {
      const hToMin = state.convHours * 60;
      const mToH = Math.floor(state.convMins / 60);
      const mRem = state.convMins % 60;
      const dToH = state.convDays * 24;

      return `
        <div class="clk-stage">
          <div class="clk-conv-grid">
            <div class="clk-conv-card">
              <h4 style="margin:0;font-weight:800;color:var(--text-primary);">Saat → Dakika</h4>
              <div class="fr-stepper">
                <span class="fr-stepper-label">Saat</span>
                <div class="fr-stepper-btns">
                  <button type="button" class="fr-step-btn" data-clk-conv="convHours:-1">−</button>
                  <span class="fr-step-val">${state.convHours}</span>
                  <button type="button" class="fr-step-btn" data-clk-conv="convHours:1">+</button>
                </div>
              </div>
              <input type="range" class="fr-range" min="1" max="12" value="${state.convHours}" data-clk-range="convHours"/>
              <div class="clk-conv-big">
                <span>${state.convHours} saat</span>
                <span>= ${hToMin} dk</span>
              </div>
              <div class="fr-tip">1 saat = 60 dakika (${state.convHours} × 60 = ${hToMin})</div>
            </div>

            <div class="clk-conv-card">
              <h4 style="margin:0;font-weight:800;color:var(--text-primary);">Dakika → Saat &amp; Dakika</h4>
              <div class="fr-stepper">
                <span class="fr-stepper-label">Dakika</span>
                <div class="fr-stepper-btns">
                  <button type="button" class="fr-step-btn" data-clk-conv="convMins:-15">−</button>
                  <span class="fr-step-val">${state.convMins}</span>
                  <button type="button" class="fr-step-btn" data-clk-conv="convMins:15">+</button>
                </div>
              </div>
              <input type="range" class="fr-range" min="15" max="360" step="5" value="${state.convMins}" data-clk-range="convMins"/>
              <div class="clk-conv-big">
                <span>${state.convMins} dk</span>
                <span>= ${mToH} sa ${mRem} dk</span>
              </div>
              <div class="fr-tip">${state.convMins} dk = ${state.convMins * 60} saniye</div>
            </div>

            <div class="clk-conv-card">
              <h4 style="margin:0;font-weight:800;color:var(--text-primary);">Gün → Saat</h4>
              <div class="fr-stepper">
                <span class="fr-stepper-label">Gün</span>
                <div class="fr-stepper-btns">
                  <button type="button" class="fr-step-btn" data-clk-conv="convDays:-1">−</button>
                  <span class="fr-step-val">${state.convDays}</span>
                  <button type="button" class="fr-step-btn" data-clk-conv="convDays:1">+</button>
                </div>
              </div>
              <input type="range" class="fr-range" min="1" max="7" value="${state.convDays}" data-clk-range="convDays"/>
              <div class="clk-conv-big">
                <span>${state.convDays} gün</span>
                <span>= ${dToH} saat</span>
              </div>
              <div class="fr-tip">1 gün = 24 saat · 1 hafta = 7 gün (168 saat)</div>
            </div>
          </div>

          <div class="fr-info-strip">
            <div class="fr-info-box"><span class="fr-info-box-label">1 Ders + Teneffüs</span><span class="fr-info-box-value">40 + 10 = 50 dk</span></div>
            <div class="fr-info-box"><span class="fr-info-box-label">1 Dakika</span><span class="fr-info-box-value">60 saniye</span></div>
            <div class="fr-info-box"><span class="fr-info-box-label">1 Saat</span><span class="fr-info-box-value">60 dakika (3600 sn)</span></div>
            <div class="fr-info-box"><span class="fr-info-box-label">1 Yıl</span><span class="fr-info-box-value">12 ay · 52 hafta · 365 gün</span></div>
          </div>
        </div>
      `;
    }

    /* ---- 4. Hızlı Etkinlik ---- */
    function renderQuiz() {
      if (!state.quizTask) createQuizTask();
      const t = state.quizTask;
      let bodyHTML = '';

      if (t.kind === 'set') {
        const targetD = formatDigital(t.target, level === 'middle', false, 0);
        bodyHTML = `
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">
              <span>Tahta Görevi: Saati</span>
              <span class="tt-badge" style="font-size:1.25rem;padding:0.28rem 0.75rem;">${targetD.text}</span>
              <span>olarak ayarla!</span>
            </div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area">
            ${renderClockSVG({ totalMin: state.quizMinutes, size: 255, showMinLabels: true, idAttr: 'clk-quiz-svg' })}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="clk-mini-btn" data-clk-qz-add="-60">−1 sa</button>
            <button type="button" class="clk-mini-btn" data-clk-qz-add="60">+1 sa</button>
            <button type="button" class="clk-mini-btn" data-clk-qz-add="-5">−5 dk</button>
            <button type="button" class="clk-mini-btn" data-clk-qz-add="5">+5 dk</button>
            <button type="button" class="tt-tool-btn tt-btn-primary" data-clk-action="quiz-check">
              <i data-lucide="check-circle" style="width:15px;height:15px;"></i> Kontrol Et
            </button>
            <button type="button" class="tt-tool-btn" data-clk-action="quiz-next">Yeni Soru</button>
          </div>
        `;
      } else if (t.kind === 'read') {
        const td = formatDigital(t.target, level === 'middle', false, 0);
        bodyHTML = `
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">Bu saat kaçı gösteriyor?</div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area">
            ${renderClockSVG({ totalMin: t.target, size: 240, showMinLabels: level === 'primary', isNight: level === 'middle' && td.isNight, idAttr: 'clk-quiz-read-svg' })}
          </div>
          <div class="fr-quiz-options">
            ${t.options.map(opt => {
              const od = formatDigital(opt, level === 'middle', false, 0);
              let cls = '';
              if (t.picked !== null) {
                if (mod(opt, 720) === mod(t.target, 720) && (level === 'primary' || opt === t.target)) cls = 'is-correct';
                else if (opt === t.picked) cls = 'is-wrong';
              }
              return `<button type="button" class="fr-quiz-opt-btn ${cls}" style="font-family:monospace;font-size:1.5rem;font-weight:900;" data-clk-qz-opt="${opt}">${od.text}</button>`;
            }).join('')}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-clk-action="quiz-next">Yeni Soru</button>
          </div>
        `;
      } else {
        const sD = formatDigital(t.start, true, false, 0);
        const eD = formatDigital(t.end, true, false, 0);
        bodyHTML = `
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">
              <span>${sD.text} ile ${eD.text} arasında ne kadar zaman geçer?</span>
            </div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area" style="gap:2rem;">
            <div style="text-align:center;">
              ${renderClockSVG({ totalMin: t.start, size: 170, showMinLabels: false, idAttr: 'clk-qz-s' })}
              <div style="font-family:monospace;font-size:1.35rem;font-weight:900;color:var(--primary);">${sD.text}</div>
            </div>
            <span style="font-size:2rem;font-weight:900;color:var(--text-muted);">→</span>
            <div style="text-align:center;">
              ${renderClockSVG({ totalMin: t.end, size: 170, showMinLabels: false, idAttr: 'clk-qz-e' })}
              <div style="font-family:monospace;font-size:1.35rem;font-weight:900;color:#059669;">${eD.text}</div>
            </div>
          </div>
          <div class="fr-quiz-options">
            ${t.options.map(opt => {
              let cls = '';
              if (t.picked !== null) {
                if (opt === t.answer) cls = 'is-correct';
                else if (opt === t.picked) cls = 'is-wrong';
              }
              return `<button type="button" class="fr-quiz-opt-btn ${cls}" style="font-size:1rem;font-weight:800;padding:0.7rem 1.2rem;" data-clk-qz-el-opt="${opt}">${formatDuration(opt)}</button>`;
            }).join('')}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-clk-action="quiz-next">Yeni Soru</button>
          </div>
        `;
      }

      return `
        <div class="clk-stage">
          ${bodyHTML}
          ${state.quizFeedback ? `
            <div class="fr-feedback-banner ${state.quizFeedback.ok ? 'ok' : 'err'}">
              ${state.quizFeedback.text}
            </div>
          ` : ''}
        </div>
      `;
    }

    /* ---- Sürükle-Bırak (Pointer Drag) ---- */
    function bindClockDrag(svgId, getMin, setMin) {
      const svg = container.querySelector(`#${svgId}`);
      if (!svg) return;
      let activeHand = null;
      let lastAngle = null;

      const getAngleFromEvent = (e) => {
        const rect = svg.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        if (deg < 0) deg += 360;
        return deg;
      };

      svg.querySelectorAll('[data-clk-hand]').forEach(hand => {
        hand.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          stopTimer();
          activeHand = hand.getAttribute('data-clk-hand');
          lastAngle = getAngleFromEvent(e);
          try { svg.setPointerCapture(e.pointerId); } catch (err) {}
        });
      });

      svg.addEventListener('pointermove', (e) => {
        if (!activeHand) return;
        const ang = getAngleFromEvent(e);
        if (activeHand === 'minute') {
          let delta = ang - lastAngle;
          if (delta > 180) delta -= 360;
          if (delta < -180) delta += 360;
          const stepMin = Math.round(delta / 6);
          if (stepMin !== 0) {
            lastAngle = ang;
            setMin(mod(getMin() + stepMin, 1440));
            render();
          }
        } else {
          const newH = Math.floor(((ang + 15) % 360) / 30);
          const cur = mod(getMin(), 1440);
          const curM = cur % 60;
          const isPM = cur >= 720;
          setMin(mod((isPM ? newH + 12 : newH) * 60 + curM, 1440));
          render();
        }
      });

      const endDrag = () => {
        activeHand = null;
        lastAngle = null;
      };
      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);
    }

    function render() {
      let body = '';
      if (state.mode === 'explore') body = renderExplore();
      else if (state.mode === 'elapsed') body = renderElapsed();
      else if (state.mode === 'convert') body = renderConvert();
      else if (state.mode === 'quiz') body = renderQuiz();

      container.innerHTML = `
        <div class="clk-root">
          ${renderModeBar()}
          ${body}
        </div>
      `;

      bindEvents();
      if (typeof ctx.refreshIcons === 'function') ctx.refreshIcons();
    }

    function bindEvents() {
      container.querySelectorAll('[data-clk-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopTimer();
          state.mode = btn.getAttribute('data-clk-mode');
          if (state.mode === 'quiz' && !state.quizTask) createQuizTask();
          render();
        });
      });

      container.querySelectorAll('[data-clk-toggle]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-clk-toggle');
          state[key] = !state[key];
          render();
        });
      });

      container.querySelectorAll('[data-clk-add]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopTimer();
          const delta = parseInt(btn.getAttribute('data-clk-add'), 10) || 0;
          state.totalMin = mod(state.totalMin + delta, 1440);
          render();
        });
      });

      container.querySelectorAll('[data-clk-set-min]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopTimer();
          const m = parseInt(btn.getAttribute('data-clk-set-min'), 10) || 0;
          const h = Math.floor(mod(state.totalMin, 1440) / 60);
          state.totalMin = h * 60 + m;
          render();
        });
      });

      container.querySelectorAll('[data-clk-el]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [which, deltaStr] = btn.getAttribute('data-clk-el').split(':');
          const delta = parseInt(deltaStr, 10) || 0;
          if (which === 'start') state.startMin = mod(state.startMin + delta, 1440);
          else state.endMin = mod(state.endMin + delta, 1440);
          render();
        });
      });

      container.querySelectorAll('[data-clk-conv]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [key, deltaStr] = btn.getAttribute('data-clk-conv').split(':');
          const delta = parseInt(deltaStr, 10) || 0;
          state[key] = Math.max(1, (state[key] || 0) + delta);
          render();
        });
      });

      container.querySelectorAll('[data-clk-range]').forEach(inp => {
        inp.addEventListener('input', () => {
          const key = inp.getAttribute('data-clk-range');
          state[key] = parseInt(inp.value, 10) || 1;
          render();
        });
      });

      container.querySelectorAll('[data-clk-qz-add]').forEach(btn => {
        btn.addEventListener('click', () => {
          const delta = parseInt(btn.getAttribute('data-clk-qz-add'), 10) || 0;
          state.quizMinutes = mod(state.quizMinutes + delta, 1440);
          render();
        });
      });

      container.querySelectorAll('[data-clk-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-clk-action');
          if (act === 'set-now') {
            stopTimer();
            const d = new Date();
            state.totalMin = d.getHours() * 60 + d.getMinutes();
            state.sec = d.getSeconds();
          } else if (act === 'toggle-play') {
            if (state.isPlaying) stopTimer();
            else startLiveTimer();
          } else if (act === 'el-random') {
            const sH = 7 + Math.floor(Math.random() * 10);
            const sM = [0, 15, 30, 45][Math.floor(Math.random() * 4)];
            const dur = 30 + Math.floor(Math.random() * 8) * (level === 'primary' ? 30 : 20);
            state.startMin = sH * 60 + sM;
            state.endMin = mod(state.startMin + dur, 1440);
            state.hideElapsed = true;
          } else if (act === 'quiz-next') {
            createQuizTask();
          } else if (act === 'quiz-check' && state.quizTask && state.quizTask.kind === 'set') {
            const ok = mod(state.quizMinutes, 720) === mod(state.quizTask.target, 720);
            if (ok) {
              state.quizScore += 10;
              state.quizStreak += 1;
              state.quizFeedback = { ok: true, text: 'Harika! Saati tam doğru ayarladın! 🎉' };
              burstConfetti();
            } else {
              state.quizStreak = 0;
              const curD = formatDigital(state.quizMinutes, level === 'middle', false, 0);
              state.quizFeedback = { ok: false, text: `Şu an saat ${curD.text} görünüyor — biraz daha ayarlayalım!` };
            }
          }
          render();
        });
      });

      container.querySelectorAll('[data-clk-qz-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.quizTask;
          if (!t || t.kind !== 'read' || t.picked !== null) return;
          const val = parseInt(btn.getAttribute('data-clk-qz-opt'), 10);
          t.picked = val;
          const ok = (level === 'primary' ? mod(val, 720) === mod(t.target, 720) : val === t.target);
          if (ok) {
            state.quizScore += 10;
            state.quizStreak += 1;
            state.quizFeedback = { ok: true, text: 'Doğru okudun! Tebrikler! 🎉' };
            burstConfetti();
          } else {
            state.quizStreak = 0;
            const td = formatDigital(t.target, level === 'middle', false, 0);
            state.quizFeedback = { ok: false, text: `Doğru cevap ${td.text} olmalıydı.` };
          }
          render();
        });
      });

      container.querySelectorAll('[data-clk-qz-el-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.quizTask;
          if (!t || t.kind !== 'elapsed' || t.picked !== null) return;
          const val = parseInt(btn.getAttribute('data-clk-qz-el-opt'), 10);
          t.picked = val;
          if (val === t.answer) {
            state.quizScore += 10;
            state.quizStreak += 1;
            state.quizFeedback = { ok: true, text: `Harika! Geçen süre ${formatDuration(t.answer)}. 🎉` };
            burstConfetti();
          } else {
            state.quizStreak = 0;
            state.quizFeedback = { ok: false, text: `Doğru cevap: ${formatDuration(t.answer)}.` };
          }
          render();
        });
      });

      // Attach pointer drag handlers
      if (state.mode === 'explore' && !state.hideAnalog) {
        bindClockDrag('clk-explore-svg', () => state.totalMin, (v) => { state.totalMin = v; });
      } else if (state.mode === 'elapsed') {
        bindClockDrag('clk-start-svg', () => state.startMin, (v) => { state.startMin = v; });
        bindClockDrag('clk-end-svg', () => state.endMin, (v) => { state.endMin = v; });
      } else if (state.mode === 'quiz' && state.quizTask && state.quizTask.kind === 'set') {
        bindClockDrag('clk-quiz-svg', () => state.quizMinutes, (v) => { state.quizMinutes = v; });
      }
    }

    render();

    return {
      onLevelChange(nextLevel) {
        level = nextLevel;
        state.use24h = level === 'middle';
        state.showSecHand = level === 'middle';
        state.showAngle = level === 'middle';
        if (state.mode === 'quiz') createQuizTask();
        render();
      },
      unmount() {
        stopTimer();
        container.innerHTML = '';
      }
    };
  }

  if (window.TeachingTools && typeof window.TeachingTools.register === 'function') {
    window.TeachingTools.register({
      id: 'clock-workshop',
      title: 'Saat & Zaman Atölyesi',
      subject: 'Matematik',
      emoji: '⏰',
      icon: 'clock',
      gradient: 'linear-gradient(135deg, #0ea5e9, #0284c7)',
      levels: {
        primary: '1-4. Sınıf',
        middle: '5-8. Sınıf'
      },
      descriptions: {
        primary: 'Sürüklenebilir analog saat, dijital dönüşüm, Türkçe okuma (buçuk, çeyrek geçe/kala), geçen zaman ve tahta etkinlikleri.',
        middle: '24 saatlik sistem, canlı akrep-yelkovan açısı (°), saniye ibresi, hassas süre hesaplama ve birim dönüşümleri.'
      },
      mount: mountClock
    });
  }
})();
