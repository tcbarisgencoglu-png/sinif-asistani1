/**
 * Sınıf Asistanı — Kuvvet & Hareket Laboratuvarı
 * TYMM 6. Sınıf Fen Bilimleri — 2. Ünite: Kuvvetin Etkisinde Hareket
 * Öğrenme Çıktıları: FB.6.2.1, FB.6.2.2, FB.6.2.3
 */
(function () {
  'use strict';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function burstConfetti() {
    const wrap = document.createElement('div');
    wrap.className = 'fr-confetti-burst';
    const colors = ['#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#6366f1'];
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

  function calcNet(forces) {
    let west = 0;
    let east = 0;
    forces.forEach(f => {
      if (!f.active || f.mag <= 0) return;
      if (f.dir === 'west') west += f.mag;
      else east += f.mag;
    });
    const signed = east - west; // + East, - West
    return {
      west,
      east,
      signed,
      mag: Math.abs(signed),
      dir: signed === 0 ? 'none' : (signed > 0 ? 'east' : 'west'),
      dirLabel: signed === 0 ? 'Yönsüz (0)' : (signed > 0 ? 'Doğu (Sağ)' : 'Batı (Sol)'),
      balanced: signed === 0
    };
  }

  function renderArrowSVG(x1, y, x2, color, label, dashed = false) {
    const dir = x2 >= x1 ? 1 : -1;
    const headLen = 11;
    const bx = x2 - dir * headLen;
    const dashAttr = dashed ? 'stroke-dasharray="7 5"' : '';
    const midX = (x1 + x2) / 2;
    const badgeW = label ? Math.max(66, Math.round(label.length * 7.2 + 18)) : 0;
    return `
      <g>
        <line x1="${x1.toFixed(1)}" y1="${y}" x2="${bx.toFixed(1)}" y2="${y}"
          stroke="${color}" stroke-width="5.5" stroke-linecap="round" ${dashAttr}/>
        <polygon points="${x2.toFixed(1)},${y} ${bx.toFixed(1)},${y - 8} ${bx.toFixed(1)},${y + 8}" fill="${color}"/>
        ${label ? `
          <rect x="${(midX - badgeW / 2).toFixed(1)}" y="${y - 29}" width="${badgeW}" height="22" rx="7" fill="${color}"/>
          <text x="${midX.toFixed(1)}" y="${y - 14}" text-anchor="middle" font-size="11.5" font-weight="900" fill="#fff">${label}</text>
        ` : ''}
      </g>
    `;
  }

  function mountForceMotion(container, ctx) {
    let rafId = null;
    let lastTs = 0;
    let svRafId = null;
    let svLastTs = 0;

    const state = {
      mode: 'resultant', // resultant | experiment | speed | quiz

      // Mode 1: Bileşke Kuvvet (FB.6.2.1)
      forces: [
        { id: 'F1', name: 'F₁', dir: 'east', mag: 30, active: true },
        { id: 'F2', name: 'F₂', dir: 'east', mag: 20, active: true },
        { id: 'F3', name: 'F₃', dir: 'west', mag: 25, active: true },
        { id: 'F4', name: 'F₄', dir: 'west', mag: 10, active: false }
      ],
      showResultant: true,
      showEquilibrant: false,
      hideAnswer: false,

      // Mode 2: Dengelenmiş / Dengelenmemiş Deney (FB.6.2.2)
      expForces: [
        { id: 'E1', name: 'F₁', dir: 'east', mag: 30, active: true },
        { id: 'E2', name: 'F₂', dir: 'east', mag: 15, active: true },
        { id: 'E3', name: 'F₃', dir: 'west', mag: 25, active: true },
        { id: 'E4', name: 'F₄', dir: 'west', mag: 20, active: false }
      ],
      expMass: 5, // kg
      expInitMoving: false,
      expRunning: false,
      expTime: 0,
      expPos: 0,   // meters (0..100)
      expVel: 0,   // m/s
      expLogs: [],

      // Mode 3: Sürat vs Hız (FB.6.2.3)
      svTrack: 'u-turn', // straight | u-turn | rect
      svDuration: 10,    // seconds
      svProgress: 1,     // 0..1
      svRunning: false,

      // Mode 4: Quiz
      quizTask: null,
      quizFeedback: null,
      quizScore: 0,
      quizStreak: 0
    };

    const TRACK_DATA = {
      straight: {
        name: 'Düz Pist (Doğuya)',
        totalDist: 100,
        disp: 100,
        dispDir: 'Doğu',
        desc: 'Cisim düz bir yolda hep aynı yönde gittiği için Alınan Yol = Yer Değiştirme.'
      },
      'u-turn': {
        name: 'Gidiş-Dönüş (Doğrusal)',
        totalDist: 120,
        disp: 40,
        dispDir: 'Doğu',
        desc: 'Aynı doğrultuda 80 m doğuya gidip 40 m batıya geri dönünce (güney/kuzey sapma olmadan) alınan yol 120 m, yer değiştirme tam 40 m (Doğu) olur.'
      },
      rect: {
        name: 'Kapalı Dikdörtgen Parkur',
        totalDist: 160,
        disp: 0,
        dispDir: 'Yönsüz (0)',
        desc: 'Başladığı noktaya geri döndüğü için yer değiştirme 0 m ve ortalama hız 0 m/s olur!'
      }
    };

    function stopExpAnim() {
      state.expRunning = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function stopSvAnim() {
      state.svRunning = false;
      if (svRafId) {
        cancelAnimationFrame(svRafId);
        svRafId = null;
      }
    }

    function resetExp() {
      stopExpAnim();
      state.expTime = 0;
      state.expPos = state.expInitMoving ? 10 : 50;
      state.expVel = state.expInitMoving ? 6 : 0;
    }

    function startExpAnim() {
      if (state.expRunning) return;
      if (state.expPos >= 98 || state.expPos <= 2) resetExp();
      state.expRunning = true;
      lastTs = performance.now();

      const step = (ts) => {
        if (!state.expRunning) return;
        const dt = Math.min((ts - lastTs) / 1000, 0.05);
        lastTs = ts;

        const netExp = calcNet(state.expForces);
        const acc = netExp.signed / Math.max(state.expMass, 1); // m/s²
        state.expTime += dt;
        state.expVel = clamp(state.expVel + acc * dt * 0.5, -24, 24);
        state.expPos = clamp(state.expPos + state.expVel * dt * 2.2, 2, 98);

        updateExpDOM();

        if (state.expPos <= 2 || state.expPos >= 98 || state.expTime >= 15) {
          stopExpAnim();
          render();
          return;
        }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    }

    function updateExpDOM() {
      const cart = container.querySelector('#fm-exp-cart');
      const timeEl = container.querySelector('#fm-exp-time');
      const posEl = container.querySelector('#fm-exp-pos');
      const velEl = container.querySelector('#fm-exp-vel');
      if (cart) {
        const px = 46 + (state.expPos / 100) * 560;
        cart.setAttribute('transform', `translate(${px.toFixed(1)}, 120)`);
      }
      if (timeEl) timeEl.textContent = `${state.expTime.toFixed(1)} s`;
      if (posEl) posEl.textContent = `${Math.abs(state.expPos - (state.expInitMoving ? 10 : 50)).toFixed(1)} m`;
      if (velEl) velEl.textContent = `${Math.abs(state.expVel).toFixed(1)} m/s`;
    }

    function startSvAnim() {
      if (state.svRunning) {
        stopSvAnim();
        return;
      }
      if (state.svProgress >= 0.999) {
        state.svProgress = 0;
      }
      state.svRunning = true;
      svLastTs = performance.now();

      const animSec = 3.2; // crisp visual animation duration
      const step = (ts) => {
        if (!state.svRunning) return;
        const dt = Math.min((ts - svLastTs) / 1000, 0.05);
        svLastTs = ts;
        state.svProgress = clamp(state.svProgress + dt / animSec, 0, 1);
        updateSvDOM();
        if (state.svProgress >= 1) {
          stopSvAnim();
          render();
          return;
        }
        svRafId = requestAnimationFrame(step);
      };
      svRafId = requestAnimationFrame(step);
    }

    function getSvPoint(track, p) {
      if (track === 'straight') {
        return { x: 80 + p * 480, y: 115 };
      }
      if (track === 'u-turn') {
        if (p <= 0.667) {
          const t = p / 0.667;
          return { x: 100 + t * 440, y: 100 };
        }
        const t = (p - 0.667) / 0.333;
        return { x: 540 - t * 220, y: 100 };
      }
      // Closed rectangle
      if (p < 0.3125) return { x: 170 + (p / 0.3125) * 300, y: 55 };
      if (p < 0.5) return { x: 470, y: 55 + ((p - 0.3125) / 0.1875) * 115 };
      if (p < 0.8125) return { x: 470 - ((p - 0.5) / 0.3125) * 300, y: 170 };
      return { x: 170, y: 170 - ((p - 0.8125) / 0.1875) * 115 };
    }

    function getSvMetricsAt(track, p) {
      if (track === 'straight') {
        return { dist: 100 * p, disp: 100 * p };
      }
      if (track === 'u-turn') {
        // 80 m East, then 40 m West (total 120 m)
        const dist = 120 * p;
        const disp = dist <= 80 ? dist : (80 - (dist - 80));
        return { dist, disp };
      }
      // Closed rectangle: 50 m East, 30 m South, 50 m West, 30 m North (total 160 m)
      const dist = 160 * p;
      let rx = 0, ry = 0;
      if (dist <= 50) { rx = dist; ry = 0; }
      else if (dist <= 80) { rx = 50; ry = dist - 50; }
      else if (dist <= 130) { rx = 50 - (dist - 80); ry = 30; }
      else { rx = 0; ry = 30 - (dist - 130); }
      return { dist, disp: Math.hypot(rx, ry) };
    }

    function updateSvDOM() {
      const runner = container.querySelector('#fm-sv-runner');
      const dispEl = container.querySelector('#fm-sv-disp-val');
      const distEl = container.querySelector('#fm-sv-dist-val');
      const timeEl = container.querySelector('#fm-sv-time-val');
      const pt = getSvPoint(state.svTrack, state.svProgress);
      const cur = getSvMetricsAt(state.svTrack, state.svProgress);
      if (runner) runner.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
      if (distEl) distEl.textContent = `${Math.round(cur.dist)} m`;
      if (dispEl) dispEl.textContent = `${Math.round(cur.disp)} m`;
      if (timeEl) timeEl.textContent = `${(state.svDuration * state.svProgress).toFixed(1)} s`;
    }

    function createQuizTask() {
      state.quizFeedback = null;
      const roll = Math.random();
      if (roll < 0.38) {
        // Resultant force magnitude + direction
        const east = (Math.floor(Math.random() * 5) + 2) * 5;
        const west = (Math.floor(Math.random() * 5) + 1) * 5;
        const diff = east - west;
        const ans = diff === 0 ? '0 N (Dengelenmiş)' : `${Math.abs(diff)} N ${diff > 0 ? 'Doğu' : 'Batı'}`;
        const opts = [ans];
        const pool = [
          `${east + west} N Doğu`,
          `${east + west} N Batı`,
          `${Math.abs(diff)} N ${diff > 0 ? 'Batı' : 'Doğu'}`,
          `${Math.abs(diff) + 10} N ${diff >= 0 ? 'Doğu' : 'Batı'}`,
          '0 N (Dengelenmiş)'
        ];
        pool.forEach(p => { if (opts.length < 4 && !opts.includes(p)) opts.push(p); });
        opts.sort(() => Math.random() - 0.5);
        state.quizTask = {
          kind: 'net',
          east, west,
          question: `Bir cisme Doğu yönünde ${east} N ve Batı yönünde ${west} N kuvvet etki ediyor. Bileşke kuvvet (R) nedir?`,
          answer: ans,
          options: opts,
          picked: null
        };
      } else if (roll < 0.68) {
        const balanced = Math.random() < 0.5;
        const a = (Math.floor(Math.random() * 5) + 2) * 5;
        const b = balanced ? a : a + (Math.floor(Math.random() * 3) + 1) * 5;
        state.quizTask = {
          kind: 'balance',
          east: a, west: b,
          question: `Doğu: ${a} N ve Batı: ${b} N kuvvetleri altındaki bu cisim hangi kuvvet etkisindedir?`,
          answer: balanced ? 'Dengelenmiş Kuvvet' : 'Dengelenmemiş Kuvvet',
          options: ['Dengelenmiş Kuvvet', 'Dengelenmemiş Kuvvet'],
          picked: null
        };
      } else {
        // Speed vs Velocity
        const isVel = Math.random() < 0.5;
        const dist = [60, 80, 100, 120, 150][Math.floor(Math.random() * 5)];
        const time = [5, 10, 20][Math.floor(Math.random() * 3)];
        const val = dist / time;
        const ans = isVel ? `${val} m/s` : `${val} m/s`;
        const opts = [`${val} m/s`, `${val * 2} m/s`, `${Math.max(1, val - 2)} m/s`, `${val + 5} m/s`].filter((v, i, arr) => arr.indexOf(v) === i);
        while (opts.length < 4) opts.push(`${val + opts.length * 3} m/s`);
        opts.sort(() => Math.random() - 0.5);
        state.quizTask = {
          kind: 'speed',
          question: isVel
            ? `Bir öğrenci Doğu yönünde ${dist} m yer değiştirmeyi ${time} saniyede yapmıştır. Ortalama hızının büyüklüğü kaç m/s'dir?`
            : `Bir bisikletli toplam ${dist} m yolu ${time} saniyede almıştır. Sürati kaç m/s'dir?`,
          answer: ans,
          options: opts,
          picked: null
        };
      }
    }

    function renderModeBar() {
      const modes = [
        { id: 'resultant', label: 'Bileşke Kuvvet', icon: 'move-horizontal' },
        { id: 'experiment', label: 'Denge Deneyi', icon: 'flask-conical' },
        { id: 'speed', label: 'Sürat & Hız', icon: 'gauge' },
        { id: 'quiz', label: 'Hızlı Etkinlik', icon: 'trophy' }
      ];
      return `
        <div class="fr-mode-bar">
          ${modes.map(m => `
            <button type="button" class="fr-mode-btn ${state.mode === m.id ? 'active' : ''}" data-fm-mode="${m.id}">
              <i data-lucide="${m.icon}" style="width:16px;height:16px;"></i>
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    /* ---- Mod 1: Bileşke Kuvvet (FB.6.2.1) ---- */
    function renderResultant() {
      const net = calcNet(state.forces);
      const scale = 2.4; // px per Newton
      const cx = 330;
      const cy = 118;

      let westOffset = 0;
      let eastOffset = 0;
      const arrowsSVG = state.forces.filter(f => f.active && f.mag > 0).map((f, idx) => {
        const len = Math.min(f.mag * scale, 180);
        const y = cy + (idx % 2 === 0 ? -18 : 18);
        if (f.dir === 'west') {
          const x1 = cx - 44;
          const x2 = x1 - len;
          westOffset += f.mag;
          return renderArrowSVG(x1, y, x2, '#ef4444', `${f.name} = ${f.mag} N`);
        }
        const x1 = cx + 44;
        const x2 = x1 + len;
        eastOffset += f.mag;
        return renderArrowSVG(x1, y, x2, '#3b82f6', `${f.name} = ${f.mag} N`);
      }).join('');

      const resLen = Math.min(net.mag * scale, 210);
      const resultantSVG = (!state.hideAnswer && state.showResultant && net.mag > 0)
        ? renderArrowSVG(cx, 198, net.dir === 'east' ? cx + resLen : cx - resLen, '#8b5cf6', `R = ${net.mag} N (${net.dir === 'east' ? 'Doğu' : 'Batı'})`)
        : '';

      const eqSVG = (!state.hideAnswer && state.showEquilibrant && net.mag > 0)
        ? renderArrowSVG(cx, 232, net.dir === 'east' ? cx - resLen : cx + resLen, '#10b981', `Dengeleyici: ${net.mag} N (${net.dir === 'east' ? 'Batı' : 'Doğu'})`, true)
        : '';

      return `
        <div class="fr-toolbar-row">
          <span class="fm-outcome-chip"><i data-lucide="target" style="width:13px;height:13px;"></i> FB.6.2.1 · Bileşke Kuvvet &amp; Kuvvetin Özellikleri</span>
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <button type="button" class="tt-tool-btn ${state.showEquilibrant ? 'tt-btn-success' : ''}" data-fm-toggle="showEquilibrant">
              <i data-lucide="scale" style="width:14px;height:14px;"></i> Dengeleyici Kuvvet
            </button>
            <button type="button" class="tt-tool-btn ${state.hideAnswer ? 'active' : ''}" data-fm-toggle="hideAnswer">
              <i data-lucide="${state.hideAnswer ? 'eye' : 'eye-off'}" style="width:14px;height:14px;"></i> Sonucu ${state.hideAnswer ? 'Göster' : 'Gizle'}
            </button>
          </div>
        </div>

        <div class="fm-stage">
          <div class="fm-scene-card">
            <svg viewBox="0 0 660 258" style="width:100%;max-width:760px;height:auto;">
              <!-- Yön göstergeleri -->
              <text x="26" y="26" font-size="13" font-weight="900" fill="#ef4444">← BATI (Sol)</text>
              <text x="634" y="26" text-anchor="end" font-size="13" font-weight="900" fill="#3b82f6">DOĞU (Sağ) →</text>
              <!-- Doğrultu çizgisi -->
              <line x1="20" y1="${cy}" x2="640" y2="${cy}" stroke="var(--border-color, #cbd5e1)" stroke-width="2" stroke-dasharray="6 5"/>
              <!-- Zemin -->
              <line x1="20" y1="158" x2="640" y2="158" stroke="#64748b" stroke-width="4" stroke-linecap="round"/>
              <!-- Kutu / Cisim -->
              <rect x="${cx - 44}" y="${cy - 38}" width="88" height="76" rx="10" fill="#f59e0b" stroke="#92400e" stroke-width="3"/>
              <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">CİSİM</text>
              <!-- Başlangıç noktası işareti -->
              <circle cx="${cx}" cy="${cy - 38}" r="4" fill="#1e293b"/>
              ${arrowsSVG}
              ${resultantSVG}
              ${eqSVG}
            </svg>
          </div>

          <div class="fm-result-banner ${state.hideAnswer ? '' : (net.balanced ? 'is-balanced' : 'is-unbalanced')}">
            <div>
              <div style="font-size:0.75rem;font-weight:800;text-transform:uppercase;color:var(--text-muted);">Bileşke Kuvvet (R)</div>
              <div class="fm-result-big">
                ${state.hideAnswer ? '??? N — Tahmin Et!' : `${net.mag} N · ${net.dirLabel}`}
              </div>
            </div>
            <div style="font-size:0.86rem;font-weight:700;color:var(--text-secondary);">
              ${state.hideAnswer
                ? 'Aynı yönlüleri topla, zıt yönlüleri çıkar!'
                : `Doğu: <strong>${net.east} N</strong> &nbsp;|&nbsp; Batı: <strong>${net.west} N</strong> → |${net.east} − ${net.west}| = <strong>${net.mag} N</strong>`}
            </div>
            <span class="tt-badge ${net.balanced ? 'tt-badge-level' : ''}" style="font-size:0.84rem;padding:0.35rem 0.85rem;">
              ${state.hideAnswer ? 'Gizli' : (net.balanced ? '✅ Dengelenmiş' : '⚡ Dengelenmemiş')}
            </span>
          </div>

          <div class="fm-forces-grid">
            ${state.forces.map((f, i) => `
              <div class="fm-force-item ${f.dir === 'west' ? 'is-west' : 'is-east'}" style="${f.active ? '' : 'opacity:0.55;'}">
                <div class="fm-force-item-head">
                  <label style="display:inline-flex;align-items:center;gap:0.4rem;cursor:pointer;">
                    <input type="checkbox" data-fm-factive="${i}" ${f.active ? 'checked' : ''}/>
                    <span>${f.name} Kuvveti</span>
                  </label>
                  <button type="button" class="clk-mini-btn" data-fm-fdir="${i}" style="font-size:0.74rem;padding:0.2rem 0.55rem;">
                    ${f.dir === 'west' ? '← Batı' : 'Doğu →'}
                  </button>
                </div>
                <div class="fr-stepper">
                  <input type="range" class="fr-range" min="0" max="60" step="5" value="${f.mag}" data-fm-fmag="${i}"/>
                  <span style="min-width:46px;text-align:right;font-weight:900;font-size:0.9rem;">${f.mag} N</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    /* ---- Mod 2: Dengelenmiş & Dengelenmemiş Deney (FB.6.2.2) ---- */
    function renderExperiment() {
      const net = calcNet(state.expForces);
      const netN = net.signed;
      const balanced = net.balanced;
      const px = 46 + (state.expPos / 100) * 560;
      const statusText = balanced
        ? (state.expInitMoving ? 'Sabit Süratle Hareket' : 'Durmaya Devam Eder')
        : (netN > 0 ? 'Doğuya Hızlanır' : 'Batıya Hızlanır');

      const activeExpForces = state.expForces.filter(f => f.active && f.mag > 0);
      let westIdx = 0;
      let eastIdx = 0;
      const expArrowsSVG = activeExpForces.map(f => {
        const len = Math.min(f.mag * 1.4, 86);
        if (f.dir === 'west') {
          const yOff = 12 - westIdx * 34;
          westIdx += 1;
          return renderArrowSVG(-34, yOff, -34 - len, '#ef4444', `${f.name}: ${f.mag} N`);
        }
        const yOff = 12 - eastIdx * 34;
        eastIdx += 1;
        return renderArrowSVG(34, yOff, 34 + len, '#3b82f6', `${f.name}: ${f.mag} N`);
      }).join('');

      return `
        <div class="fr-toolbar-row">
          <span class="fm-outcome-chip"><i data-lucide="flask-conical" style="width:13px;height:13px;"></i> FB.6.2.2 · Dengelenmiş / Dengelenmemiş Kuvvet Deneyi</span>
          <span class="tt-badge ${balanced ? 'tt-badge-level' : ''}">${balanced ? 'R = 0 (Dengelenmiş)' : `R = ${net.mag} N ${netN > 0 ? 'Doğu' : 'Batı'} (Dengelenmemiş)`}</span>
        </div>

        <div class="fm-stage">
          <div class="fm-scene-card">
            <svg viewBox="0 0 660 190" style="width:100%;max-width:760px;height:auto;">
              <line x1="20" y1="156" x2="640" y2="156" stroke="#475569" stroke-width="5" stroke-linecap="round"/>
              ${[0, 25, 50, 75, 100].map(m => {
                const tx = 46 + (m / 100) * 560;
                return `<line x1="${tx}" y1="152" x2="${tx}" y2="164" stroke="#64748b" stroke-width="2"/><text x="${tx}" y="180" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-muted,#64748b)">${m} m</text>`;
              }).join('')}

              <g id="fm-exp-cart" transform="translate(${px.toFixed(1)}, 120)">
                <rect x="-34" y="-26" width="68" height="44" rx="8" fill="#6366f1" stroke="#312e81" stroke-width="2.5"/>
                <text x="0" y="0" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">${state.expMass} kg</text>
                <circle cx="-18" cy="24" r="9" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
                <circle cx="18" cy="24" r="9" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
                ${expArrowsSVG}
              </g>
            </svg>

            <div class="fr-action-bar">
              <button type="button" class="tt-tool-btn ${state.expRunning ? 'tt-btn-success' : 'tt-btn-primary'}" data-fm-action="exp-toggle">
                <i data-lucide="${state.expRunning ? 'pause' : 'play'}" style="width:15px;height:15px;"></i>
                ${state.expRunning ? 'Duraklat' : 'Deneyi Başlat'}
              </button>
              <button type="button" class="tt-tool-btn" data-fm-action="exp-reset">
                <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i> Sıfırla
              </button>
              <button type="button" class="tt-tool-btn" data-fm-action="exp-log">
                <i data-lucide="plus-square" style="width:15px;height:15px;"></i> Tabloya Kaydet
              </button>
              <button type="button" class="tt-tool-btn ${state.expInitMoving ? 'active' : ''}" data-fm-action="exp-init-mode">
                Başlangıç: ${state.expInitMoving ? 'Hareketli' : 'Durgun'}
              </button>
              ${state.expForces.length < 6 ? `
                <button type="button" class="tt-tool-btn" data-fm-action="exp-add-force">
                  <i data-lucide="plus" style="width:15px;height:15px;"></i> Kuvvet Ekle
                </button>
              ` : ''}
            </div>
          </div>

          <div class="fm-forces-grid">
            ${state.expForces.map((f, i) => `
              <div class="fm-force-item ${f.dir === 'west' ? 'is-west' : 'is-east'}" style="${f.active ? '' : 'opacity:0.55;'}">
                <div class="fm-force-item-head">
                  <label style="display:inline-flex;align-items:center;gap:0.4rem;cursor:pointer;">
                    <input type="checkbox" data-fm-exp-active="${i}" ${f.active ? 'checked' : ''}/>
                    <span>${f.name} Kuvveti</span>
                  </label>
                  <div style="display:inline-flex;align-items:center;gap:0.3rem;">
                    <button type="button" class="clk-mini-btn" data-fm-exp-dir="${i}" style="font-size:0.74rem;padding:0.2rem 0.55rem;">
                      ${f.dir === 'west' ? '← Batı' : 'Doğu →'}
                    </button>
                    ${i >= 4 ? `<button type="button" class="clk-mini-btn" data-fm-exp-del="${i}" title="Kuvveti kaldır" style="font-size:0.72rem;padding:0.2rem 0.45rem;color:#ef4444;">✕</button>` : ''}
                  </div>
                </div>
                <div class="fr-stepper">
                  <input type="range" class="fr-range" min="0" max="60" step="5" value="${f.mag}" data-fm-exp-mag="${i}"/>
                  <span style="min-width:46px;text-align:right;font-weight:900;font-size:0.9rem;">${f.mag} N</span>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="fr-info-strip">
            <div class="fr-info-box"><span class="fr-info-box-label">Süre (t)</span><span class="fr-info-box-value" id="fm-exp-time">${state.expTime.toFixed(1)} s</span></div>
            <div class="fr-info-box"><span class="fr-info-box-label">Alınan Yol</span><span class="fr-info-box-value" id="fm-exp-pos">${Math.abs(state.expPos - (state.expInitMoving ? 10 : 50)).toFixed(1)} m</span></div>
            <div class="fr-info-box"><span class="fr-info-box-label">Anlık Sürat</span><span class="fr-info-box-value" id="fm-exp-vel">${Math.abs(state.expVel).toFixed(1)} m/s</span></div>
            <div class="fr-info-box"><span class="fr-info-box-label">Hareket Durumu</span><span class="fr-info-box-value">${statusText}</span></div>
          </div>

          ${state.expLogs.length ? `
            <table class="fm-log-table">
              <thead>
                <tr><th>Deneme</th><th>Kuvvet Sayısı</th><th>Batı (N)</th><th>Doğu (N)</th><th>Bileşke (R)</th><th>Durum</th></tr>
              </thead>
              <tbody>
                ${state.expLogs.map((l, i) => `
                  <tr>
                    <td>#${i + 1}</td>
                    <td>${l.count}</td>
                    <td>${l.west} N</td>
                    <td>${l.east} N</td>
                    <td><strong>${l.net}</strong></td>
                    <td>${l.status}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : ''}
        </div>
      `;
    }

    /* ---- Mod 3: Sürat & Hız Karşılaştırma (FB.6.2.3) ---- */
    function renderSpeed() {
      const td = TRACK_DATA[state.svTrack];
      const pt = getSvPoint(state.svTrack, state.svProgress);
      const speedVal = (td.totalDist / state.svDuration).toFixed(1).replace('.', ',');
      const velVal = (td.disp / state.svDuration).toFixed(1).replace('.', ',');

      let pathSVG = '';
      if (state.svTrack === 'straight') {
        pathSVG = `
          <line x1="80" y1="115" x2="560" y2="115" stroke="#ef4444" stroke-width="5" stroke-dasharray="8 5"/>
          ${renderArrowSVG(80, 148, 560, '#10b981', 'Yer Değiştirme: 100 m (Doğu)')}
          <circle cx="80" cy="115" r="8" fill="#1e293b"/><text x="80" y="96" text-anchor="middle" font-size="11" font-weight="800">Başlangıç</text>
          <circle cx="560" cy="115" r="8" fill="#10b981"/><text x="560" y="96" text-anchor="middle" font-size="11" font-weight="800">Bitiş</text>
        `;
      } else if (state.svTrack === 'u-turn') {
        pathSVG = `
          <!-- Aynı doğrusal Doğu-Batı yolu (sayı ekseni) -->
          <line x1="80" y1="100" x2="565" y2="100" stroke="var(--border-color,#cbd5e1)" stroke-width="3"/>
          <text x="100" y="54" text-anchor="middle" font-size="11" font-weight="800">Başlangıç (0 m)</text>
          <text x="320" y="54" text-anchor="middle" font-size="11" font-weight="800" fill="#059669">Bitiş (40 m)</text>
          <text x="540" y="54" text-anchor="middle" font-size="11" font-weight="800" fill="#dc2626">Dönüş (80 m)</text>
          <!-- Gidiş izi: 80 m Doğu -->
          <line x1="100" y1="84" x2="534" y2="84" stroke="#ef4444" stroke-width="4" stroke-dasharray="8 4"/>
          <polygon points="540,84 530,78 530,90" fill="#ef4444"/>
          <text x="320" y="75" text-anchor="middle" font-size="10.5" font-weight="800" fill="#dc2626">Gidiş: 80 m Doğu →</text>
          <!-- Dönüş izi: 40 m Batı (aynı doğru üzerinde geri) -->
          <line x1="540" y1="116" x2="326" y2="116" stroke="#f97316" stroke-width="4" stroke-dasharray="8 4"/>
          <polygon points="320,116 330,110 330,122" fill="#f97316"/>
          <text x="430" y="132" text-anchor="middle" font-size="10.5" font-weight="800" fill="#ea580c">← Geri Dönüş: 40 m Batı</text>
          <!-- Hizalamayı gösteren dikey kılavuz çizgileri -->
          <line x1="100" y1="100" x2="100" y2="168" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.5"/>
          <line x1="320" y1="100" x2="320" y2="168" stroke="#10b981" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.7"/>
          <line x1="540" y1="84" x2="540" y2="116" stroke="#dc2626" stroke-width="2" stroke-dasharray="3 3" opacity="0.6"/>
          <!-- Yer değiştirme oku -->
          ${renderArrowSVG(100, 168, 320, '#10b981', 'Yer Değiştirme: 40 m (Doğu)')}
          <circle cx="100" cy="100" r="7" fill="#1e293b"/>
          <circle cx="320" cy="100" r="7" fill="#10b981"/>
        `;
      } else {
        pathSVG = `
          <rect x="170" y="55" width="300" height="115" fill="none" stroke="#ef4444" stroke-width="5" stroke-dasharray="8 5"/>
          <circle cx="170" cy="55" r="9" fill="#10b981" stroke="#1e293b" stroke-width="2.5"/>
          <text x="170" y="38" text-anchor="middle" font-size="11.5" font-weight="900">Başlangıç = Bitiş (Δx = 0)</text>
        `;
      }

      return `
        <div class="fr-toolbar-row">
          <span class="fm-outcome-chip"><i data-lucide="gauge" style="width:13px;height:13px;"></i> FB.6.2.3 · Sürat ve Hız Karşılaştırması</span>
          <div class="fr-model-pills">
            ${Object.entries(TRACK_DATA).map(([k, v]) => `
              <button type="button" class="fr-model-btn ${state.svTrack === k ? 'active' : ''}" data-fm-track="${k}">${v.name}</button>
            `).join('')}
          </div>
        </div>

        <div class="fm-stage">
          <div class="fm-scene-card">
            <svg viewBox="0 0 640 205" style="width:100%;max-width:740px;height:auto;">
              ${pathSVG}
              <g id="fm-sv-runner" transform="translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})">
                <circle cx="0" cy="0" r="14" fill="#6366f1" stroke="#fff" stroke-width="3"/>
                <text x="0" y="4" text-anchor="middle" font-size="13">🚗</text>
              </g>
            </svg>
            <div class="fr-action-bar">
              <button type="button" class="tt-tool-btn ${state.svRunning ? 'tt-btn-success' : 'tt-btn-primary'}" data-fm-action="sv-play">
                <i data-lucide="${state.svRunning ? 'pause' : 'play'}" style="width:15px;height:15px;"></i>
                ${state.svRunning ? 'Durdur' : (state.svProgress > 0 && state.svProgress < 0.999 ? 'Devam Et' : 'Hareketi Oynat')}
              </button>
              ${state.svProgress > 0 && state.svProgress < 0.999 ? `
                <button type="button" class="tt-tool-btn" data-fm-action="sv-reset">
                  <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i> Başa Al
                </button>
              ` : ''}
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <span style="font-size:0.82rem;font-weight:800;">Süre (t):</span>
                <input type="range" class="fr-range" style="width:120px;" min="4" max="20" step="2" value="${state.svDuration}" data-fm-svdur="1"/>
                <span style="font-weight:900;font-size:0.9rem;">${state.svDuration} s</span>
              </div>
            </div>
            <div class="fr-tip">${td.desc}</div>
          </div>

          <div class="fm-compare-cards">
            <div class="fm-formula-card is-speed">
              <span class="fr-info-box-label" style="color:#ef4444;">SÜRAT (Yönsüz / Skaler)</span>
              <div style="font-size:0.85rem;font-weight:700;">Sürat = Alınan Yol / Zaman</div>
              <div class="fm-formula-val" style="color:#ef4444;">${td.totalDist} m / ${state.svDuration} s = ${speedVal} m/s</div>
              <div style="font-size:0.8rem;color:var(--text-muted);">İzlenen yol: <strong id="fm-sv-dist-val">${Math.round(td.totalDist * state.svProgress)} m</strong> · Süre: <strong id="fm-sv-time-val">${(state.svDuration * state.svProgress).toFixed(1)} s</strong></div>
            </div>

            <div class="fm-formula-card is-velocity">
              <span class="fr-info-box-label" style="color:#059669;">HIZ (Yönlü / Vektörel)</span>
              <div style="font-size:0.85rem;font-weight:700;">Hız = Yer Değiştirme / Zaman</div>
              <div class="fm-formula-val" style="color:#059669;">${td.disp} m / ${state.svDuration} s = ${velVal} m/s (${td.dispDir})</div>
              <div style="font-size:0.8rem;color:var(--text-muted);">Yer değiştirme: <strong id="fm-sv-disp-val">${Math.round(td.disp * state.svProgress)} m</strong> · Her ikisinin birimi: <strong>m/s</strong></div>
            </div>
          </div>
        </div>
      `;
    }

    /* ---- Mod 4: Hızlı Etkinlik ---- */
    function renderQuiz() {
      if (!state.quizTask) createQuizTask();
      const t = state.quizTask;
      return `
        <div class="fm-stage">
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">${t.question}</div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-quiz-options">
            ${t.options.map((opt, idx) => {
              let cls = '';
              if (t.picked !== null) {
                if (opt === t.answer) cls = 'is-correct';
                else if (idx === t.picked) cls = 'is-wrong';
              }
              return `
                <button type="button" class="fr-quiz-opt-btn ${cls}" style="font-size:1.08rem;font-weight:900;padding:0.8rem 1.25rem;" data-fm-qz-opt="${idx}">
                  ${opt}
                </button>
              `;
            }).join('')}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-fm-action="quiz-next">Yeni Soru</button>
          </div>
          ${state.quizFeedback ? `<div class="fr-feedback-banner ${state.quizFeedback.ok ? 'ok' : 'err'}">${state.quizFeedback.text}</div>` : ''}
        </div>
      `;
    }

    function render() {
      let body = '';
      if (state.mode === 'resultant') body = renderResultant();
      else if (state.mode === 'experiment') body = renderExperiment();
      else if (state.mode === 'speed') body = renderSpeed();
      else if (state.mode === 'quiz') body = renderQuiz();

      container.innerHTML = `<div class="fm-root">${renderModeBar()}${body}</div>`;
      bindEvents();
      if (typeof ctx.refreshIcons === 'function') ctx.refreshIcons();
    }

    function bindEvents() {
      container.querySelectorAll('[data-fm-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopExpAnim();
          stopSvAnim();
          state.mode = btn.getAttribute('data-fm-mode');
          if (state.mode === 'experiment') resetExp();
          if (state.mode === 'quiz' && !state.quizTask) createQuizTask();
          render();
        });
      });

      container.querySelectorAll('[data-fm-toggle]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-fm-toggle');
          state[k] = !state[k];
          render();
        });
      });

      container.querySelectorAll('[data-fm-factive]').forEach(chk => {
        chk.addEventListener('change', () => {
          const idx = parseInt(chk.getAttribute('data-fm-factive'), 10);
          state.forces[idx].active = chk.checked;
          render();
        });
      });

      container.querySelectorAll('[data-fm-fdir]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-fm-fdir'), 10);
          state.forces[idx].dir = state.forces[idx].dir === 'west' ? 'east' : 'west';
          render();
        });
      });

      container.querySelectorAll('[data-fm-fmag]').forEach(inp => {
        inp.addEventListener('input', () => {
          const idx = parseInt(inp.getAttribute('data-fm-fmag'), 10);
          state.forces[idx].mag = parseInt(inp.value, 10) || 0;
          render();
        });
      });

      container.querySelectorAll('[data-fm-exp-active]').forEach(chk => {
        chk.addEventListener('change', () => {
          const idx = parseInt(chk.getAttribute('data-fm-exp-active'), 10);
          if (state.expForces[idx]) state.expForces[idx].active = chk.checked;
          render();
        });
      });

      container.querySelectorAll('[data-fm-exp-dir]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-fm-exp-dir'), 10);
          if (state.expForces[idx]) {
            state.expForces[idx].dir = state.expForces[idx].dir === 'west' ? 'east' : 'west';
          }
          render();
        });
      });

      container.querySelectorAll('[data-fm-exp-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-fm-exp-del'), 10);
          state.expForces.splice(idx, 1);
          render();
        });
      });

      container.querySelectorAll('[data-fm-exp-mag]').forEach(inp => {
        inp.addEventListener('input', () => {
          const idx = parseInt(inp.getAttribute('data-fm-exp-mag'), 10);
          if (state.expForces[idx]) state.expForces[idx].mag = parseInt(inp.value, 10) || 0;
          render();
        });
      });

      container.querySelectorAll('[data-fm-track]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopSvAnim();
          state.svTrack = btn.getAttribute('data-fm-track');
          state.svProgress = 1;
          render();
        });
      });

      container.querySelectorAll('[data-fm-svdur]').forEach(inp => {
        inp.addEventListener('input', () => {
          state.svDuration = parseInt(inp.value, 10) || 10;
          render();
        });
      });

      container.querySelectorAll('[data-fm-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-fm-action');
          if (act === 'exp-toggle') {
            if (state.expRunning) stopExpAnim();
            else startExpAnim();
            render();
          } else if (act === 'exp-reset') {
            resetExp();
            render();
          } else if (act === 'exp-init-mode') {
            state.expInitMoving = !state.expInitMoving;
            resetExp();
            render();
          } else if (act === 'exp-add-force') {
            if (state.expForces.length < 6) {
              const num = state.expForces.length + 1;
              const subMap = { 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆' };
              state.expForces.push({
                id: `E${Date.now()}`,
                name: `F${subMap[num] || num}`,
                dir: num % 2 === 0 ? 'west' : 'east',
                mag: 10,
                active: true
              });
              render();
            }
          } else if (act === 'exp-log') {
            const net = calcNet(state.expForces);
            const activeCount = state.expForces.filter(f => f.active && f.mag > 0).length;
            state.expLogs.unshift({
              count: activeCount,
              west: net.west,
              east: net.east,
              net: net.balanced ? '0 N' : `${net.mag} N ${net.signed > 0 ? 'Doğu' : 'Batı'}`,
              status: net.balanced ? 'Dengelenmiş' : 'Dengelenmemiş'
            });
            state.expLogs = state.expLogs.slice(0, 6);
            render();
          } else if (act === 'sv-play') {
            startSvAnim();
            render();
          } else if (act === 'sv-reset') {
            stopSvAnim();
            state.svProgress = 0;
            render();
          } else if (act === 'quiz-next') {
            createQuizTask();
            render();
          }
        });
      });

      container.querySelectorAll('[data-fm-qz-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.quizTask;
          if (!t || t.picked !== null) return;
          const idx = parseInt(btn.getAttribute('data-fm-qz-opt'), 10);
          t.picked = idx;
          const ok = t.options[idx] === t.answer;
          if (ok) {
            state.quizScore += 10;
            state.quizStreak += 1;
            state.quizFeedback = { ok: true, text: `Harika! Doğru cevap: ${t.answer} 🎉` };
            burstConfetti();
          } else {
            state.quizStreak = 0;
            state.quizFeedback = { ok: false, text: `Doğru cevap: ${t.answer}` };
          }
          render();
        });
      });
    }

    resetExp();
    render();

    return {
      onLevelChange() {
        render();
      },
      unmount() {
        stopExpAnim();
        stopSvAnim();
        container.innerHTML = '';
      }
    };
  }

  if (window.TeachingTools && typeof window.TeachingTools.register === 'function') {
    window.TeachingTools.register({
      id: 'force-motion-lab',
      title: 'Kuvvet & Hareket Laboratuvarı',
      subject: 'Fen Bilimleri',
      emoji: '🧲',
      icon: 'move-horizontal',
      gradient: 'linear-gradient(135deg, #06b6d4, #2563eb)',
      supportedLevels: ['middle'],
      levels: {
        middle: '6. Sınıf · TYMM'
      },
      descriptions: {
        primary: 'Bileşke kuvvet, dengeleyici kuvvet, dengelenmiş/dengelenmemiş kuvvet deneyi, sürat-hız karşılaştırması ve etkinlikler.',
        middle: 'TYMM FB.6.2.1–6.2.3: Bileşke kuvvet, dengelenmiş/dengelenmemiş kuvvet deneyi, alınan yol–yer değiştirme, sürat ve hız.'
      },
      mount: mountForceMotion
    });
  }
})();
