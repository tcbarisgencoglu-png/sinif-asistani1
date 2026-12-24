/**
 * Sınıf Asistanı — İnteraktif Kesirler Atölyesi
 * İlkokul (3-4. Sınıf) ve Ortaokul (5-8. Sınıf) kademelerine duyarlı,
 * Pizza, Çikolata, Geometrik Daire, Şerit ve Sayı Doğrusu temalı tam etkileşimli kesir aracı.
 */
(function () {
  'use strict';

  const MODEL_OPTIONS = [
    { id: 'pizza', label: 'Pizza', emoji: '🍕' },
    { id: 'chocolate', label: 'Çikolata', emoji: '🍫' },
    { id: 'circle', label: 'Daire', emoji: '🟣' },
    { id: 'bar', label: 'Şerit', emoji: '▬' },
    { id: 'numberline', label: 'Sayı Doğrusu', emoji: '📏' }
  ];

  const LEVEL_CFG = {
    primary: {
      label: 'İlkokul 3-4. Sınıf',
      maxDen: 12,
      maxEqDen: 24,
      maxNum: 36,
      showDecimalDefault: false,
      allowUnlikeOps: false,
      quizDens: [2, 3, 4, 5, 6, 8, 10]
    },
    middle: {
      label: 'Ortaokul 5-8. Sınıf',
      maxDen: 24,
      maxEqDen: 36,
      maxNum: 48,
      showDecimalDefault: true,
      allowUnlikeOps: true,
      quizDens: [2, 3, 4, 5, 6, 8, 9, 10, 12, 16]
    }
  };

  /* ---------------- Matematik Yardımcıları ---------------- */

  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  function lcm(a, b) {
    if (!a || !b) return 1;
    return Math.abs(a * b) / gcd(a, b);
  }

  function simplify(n, d) {
    const g = gcd(n, d);
    return { n: n / g, d: d / g, g };
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function fmtDecimalTR(n, d) {
    if (!d) return '0';
    const val = n / d;
    if (Number.isInteger(val)) return String(val);
    return val.toFixed(3).replace(/\.?0+$/, '').replace('.', ',');
  }

  function fmtPercentTR(n, d) {
    if (!d) return '%0';
    const val = (n / d) * 100;
    const rounded = Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `%${rounded}`;
  }

  function getFractionType(n, d) {
    if (n === 0) return { key: 'zero', label: 'Sıfır Kesri' };
    if (n < d) return { key: 'proper', label: 'Basit Kesir' };
    if (n % d === 0) return { key: 'whole', label: 'Bileşik (Tam Sayı)' };
    return { key: 'improper', label: 'Bileşik Kesir' };
  }

  function turkishDenSuffix(d) {
    // Basit ve doğal Türkçe "-de/-da/-te/-ta" eki
    const map = {
      1: "birde", 2: "ikide", 3: "üçte", 4: "dörtte", 5: "beşte",
      6: "altıda", 7: "yedide", 8: "sekizde", 9: "dokuzda", 10: "onda",
      11: "on birde", 12: "on ikide", 13: "on üçte", 14: "on dörtte",
      15: "on beşte", 16: "on altıda", 18: "on sekizde", 20: "yirmide",
      24: "yirmi dörtte", 25: "yirmi beşte", 30: "otuzda", 36: "otuz altıda"
    };
    return map[d] || `${d}'de`;
  }

  function getTurkishReading(n, d, preferMixed) {
    const whole = Math.floor(n / d);
    const rem = n % d;
    if (preferMixed && whole > 0 && rem > 0) {
      return `${whole} tam ${turkishDenSuffix(d)} ${rem}`;
    }
    if (preferMixed && whole > 0 && rem === 0) {
      return `${whole} tam`;
    }
    return `${turkishDenSuffix(d)} ${n}`;
  }

  function renderFractionHTML(n, d, opts = {}) {
    const { colorClass = '', size = '', mixed = false, hide = false } = opts;
    if (hide) {
      return `<span class="fr-frac ${size} ${colorClass}"><span class="fr-frac-stack"><span class="fr-frac-num">?</span><span class="fr-frac-den">?</span></span></span>`;
    }
    const whole = mixed ? Math.floor(n / d) : 0;
    const rem = mixed ? n % d : n;
    if (mixed && whole > 0 && rem === 0) {
      return `<span class="fr-frac ${size} ${colorClass}"><span class="fr-frac-whole">${whole}</span></span>`;
    }
    return `
      <span class="fr-frac ${size} ${colorClass}">
        ${mixed && whole > 0 ? `<span class="fr-frac-whole">${whole}</span>` : ''}
        <span class="fr-frac-stack">
          <span class="fr-frac-num">${rem}</span>
          <span class="fr-frac-den">${d}</span>
        </span>
      </span>
    `;
  }

  /* ---------------- SVG Görsel Oluşturucular ---------------- */

  function polar(cx, cy, r, angleDeg) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function wedgePath(cx, cy, r, startDeg, endDeg) {
    if (endDeg - startDeg >= 359.99) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
    }
    const start = polar(cx, cy, r, endDeg);
    const end = polar(cx, cy, r, startDeg);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
  }

  let svgUid = 0;

  function renderCircleSVG({ den, filledSet, size = 210, fill = '#6366f1', emptyFill = '#eef2ff', stroke = '#334155', subdivFactor = 1, interactive = false, wholeIdx = 0, theme = 'circle' }) {
    const id = `fr-svg-${++svgUid}`;
    const cx = 100;
    const cy = 100;
    const outerR = theme === 'pizza' ? 88 : 86;
    const innerR = theme === 'pizza' ? 76 : 86;
    const step = 360 / den;

    let defs = '';
    if (theme === 'pizza') {
      defs = `
        <defs>
          <radialGradient id="${id}-cheese" cx="45%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="70%" stop-color="#fbbf24"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </radialGradient>
          <radialGradient id="${id}-crust" cx="50%" cy="50%" r="55%">
            <stop offset="82%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#b45309"/>
          </radialGradient>
          <filter id="${id}-shadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(120,53,15,0.28)"/>
          </filter>
        </defs>
      `;
    } else {
      defs = `
        <defs>
          <filter id="${id}-shadow" x="-12%" y="-12%" width="124%" height="124%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="rgba(15,23,42,0.12)"/>
          </filter>
        </defs>
      `;
    }

    let slicesHTML = '';
    for (let i = 0; i < den; i++) {
      const a0 = i * step;
      const a1 = (i + 1) * step;
      const isFilled = filledSet.has(i);
      const attrs = interactive ? `data-slice-idx="${wholeIdx * den + i}" role="button"` : '';

      if (theme === 'pizza') {
        if (isFilled) {
          const midA = (a0 + a1) / 2;
          const pPep1 = polar(cx, cy, innerR * 0.56, midA);
          const pPep2 = polar(cx, cy, innerR * 0.32, midA - step * 0.14);
          const pOlive = polar(cx, cy, innerR * 0.72, midA + step * 0.16);
          const pepR = clamp(72 / Math.max(den, 4), 4.5, 9.5);
          const oliveR = clamp(pepR * 0.55, 2.5, 4.5);
          slicesHTML += `
            <g class="fr-slice" ${attrs}>
              <path d="${wedgePath(cx, cy, outerR, a0, a1)}" fill="url(#${id}-crust)" stroke="#7c2d12" stroke-width="1.8"/>
              <path d="${wedgePath(cx, cy, innerR, a0, a1)}" fill="#dc2626" opacity="0.9"/>
              <path d="${wedgePath(cx, cy, innerR - 3, a0, a1)}" fill="url(#${id}-cheese)" stroke="#b45309" stroke-width="1.2"/>
              <circle cx="${pPep1.x.toFixed(1)}" cy="${pPep1.y.toFixed(1)}" r="${pepR.toFixed(1)}" fill="#b91c1c" stroke="#7f1d1d" stroke-width="0.9"/>
              ${den <= 10 ? `<circle cx="${pPep2.x.toFixed(1)}" cy="${pPep2.y.toFixed(1)}" r="${(pepR * 0.72).toFixed(1)}" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.7"/>` : ''}
              ${den <= 12 ? `<circle cx="${pOlive.x.toFixed(1)}" cy="${pOlive.y.toFixed(1)}" r="${oliveR.toFixed(1)}" fill="#1f2937" stroke="#111827" stroke-width="0.7"/><circle cx="${pOlive.x.toFixed(1)}" cy="${pOlive.y.toFixed(1)}" r="${(oliveR * 0.42).toFixed(1)}" fill="#fbbf24"/>` : ''}
            </g>
          `;
        } else {
          slicesHTML += `
            <path class="fr-slice" ${attrs} d="${wedgePath(cx, cy, outerR, a0, a1)}"
              fill="#fef3c7" fill-opacity="0.35" stroke="#d97706" stroke-width="1.4" stroke-dasharray="4 3"/>
          `;
        }
      } else {
        slicesHTML += `
          <path class="fr-slice" ${attrs} d="${wedgePath(cx, cy, outerR, a0, a1)}"
            fill="${isFilled ? fill : emptyFill}" stroke="${stroke}" stroke-width="${den > 16 ? 1.1 : 1.8}"/>
        `;
      }
    }

    // Optional animated subdivision lines (for Equivalent / Common Denominator)
    let subdivHTML = '';
    if (subdivFactor > 1) {
      const total = den * subdivFactor;
      const sStep = 360 / total;
      for (let i = 0; i < total; i++) {
        if (i % subdivFactor === 0) continue;
        const p = polar(cx, cy, outerR, i * sStep);
        subdivHTML += `
          <line class="fr-subdiv-line" x1="${cx}" y1="${cy}" x2="${p.x.toFixed(2)}" y2="${p.y.toFixed(2)}"
            stroke="#f59e0b" stroke-width="2.2" stroke-dasharray="5 3" stroke-linecap="round"/>
        `;
      }
    }

    const outerRing = theme === 'pizza'
      ? `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="#9a3412" stroke-width="2"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="${stroke}" stroke-width="2.2"/>`;

    return `
      <svg viewBox="0 0 200 200" width="${size}" height="${size}" style="max-width:100%;height:auto;overflow:visible;">
        ${defs}
        <g filter="url(#${id}-shadow)">
          ${slicesHTML}
          ${subdivHTML}
          ${outerRing}
        </g>
      </svg>
    `;
  }

  function renderBarSVG({ den, filledSet, width = 460, height = 74, fill = '#6366f1', emptyFill = '#eef2ff', stroke = '#334155', subdivFactor = 1, interactive = false, wholeIdx = 0, theme = 'bar', crossOutIndices = null, mergeStartIdx = null }) {
    const id = `fr-bar-${++svgUid}`;
    const padX = 8;
    const padY = 8;
    const w = width - padX * 2;
    const h = height - padY * 2;
    const segW = w / den;

    let defs = '';
    if (theme === 'chocolate') {
      defs = `
        <defs>
          <linearGradient id="${id}-choc" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#8b4513"/>
            <stop offset="45%" stop-color="#6b3410"/>
            <stop offset="100%" stop-color="#4a2208"/>
          </linearGradient>
          <linearGradient id="${id}-foil" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f1f5f9"/>
            <stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
        </defs>
      `;
    }

    let cells = '';
    for (let i = 0; i < den; i++) {
      const x = padX + i * segW;
      const isFilled = filledSet.has(i);
      const isCrossed = crossOutIndices && crossOutIndices.has(i);
      const isMerged = mergeStartIdx !== null && i >= mergeStartIdx && isFilled;
      const attrs = interactive ? `data-slice-idx="${wholeIdx * den + i}" role="button"` : '';
      const cls = `fr-slice-bar ${isMerged ? 'fr-slide-merge' : ''}`;

      if (theme === 'chocolate') {
        if (isFilled) {
          cells += `
            <g class="${cls}" ${attrs}>
              <rect x="${x.toFixed(2)}" y="${padY}" width="${segW.toFixed(2)}" height="${h}" rx="5"
                fill="url(#${id}-choc)" stroke="#3b1905" stroke-width="1.8"/>
              <rect x="${(x + 4).toFixed(2)}" y="${padY + 5}" width="${Math.max(segW - 8, 2).toFixed(2)}" height="${Math.max(h - 10, 4)}" rx="3"
                fill="none" stroke="#a0522d" stroke-width="1.5" opacity="0.75"/>
              <line x1="${(x + 6).toFixed(2)}" y1="${padY + 8}" x2="${(x + segW - 6).toFixed(2)}" y2="${padY + 8}"
                stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-linecap="round"/>
            </g>
          `;
        } else {
          cells += `
            <rect class="${cls}" ${attrs} x="${x.toFixed(2)}" y="${padY}" width="${segW.toFixed(2)}" height="${h}" rx="4"
              fill="url(#${id}-foil)" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>
          `;
        }
      } else {
        const segFill = isCrossed ? '#fee2e2' : (isFilled ? (isMerged ? '#f59e0b' : fill) : emptyFill);
        cells += `
          <rect class="${cls}" ${attrs} x="${x.toFixed(2)}" y="${padY}" width="${segW.toFixed(2)}" height="${h}"
            fill="${segFill}" stroke="${stroke}" stroke-width="${den > 18 ? 1.1 : 1.7}"/>
        `;
      }

      if (isCrossed) {
        cells += `
          <line x1="${(x + 4).toFixed(2)}" y1="${padY + 5}" x2="${(x + segW - 4).toFixed(2)}" y2="${padY + h - 5}"
            stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
          <line x1="${(x + segW - 4).toFixed(2)}" y1="${padY + 5}" x2="${(x + 4).toFixed(2)}" y2="${padY + h - 5}"
            stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
        `;
      }
    }

    let subdivHTML = '';
    if (subdivFactor > 1) {
      const total = den * subdivFactor;
      const subW = w / total;
      for (let i = 1; i < total; i++) {
        if (i % subdivFactor === 0) continue;
        const sx = padX + i * subW;
        subdivHTML += `
          <line class="fr-subdiv-line" x1="${sx.toFixed(2)}" y1="${padY}" x2="${sx.toFixed(2)}" y2="${padY + h}"
            stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 3"/>
        `;
      }
    }

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;max-width:${width}px;height:auto;">
        ${defs}
        ${cells}
        ${subdivHTML}
        <rect x="${padX}" y="${padY}" width="${w}" height="${h}" rx="${theme === 'chocolate' ? 5 : 4}" fill="none" stroke="${theme === 'chocolate' ? '#3b1905' : stroke}" stroke-width="2.2"/>
      </svg>
    `;
  }

  function renderNumberLineSVG({ maxWhole = 1, den = 4, markers = [], interactive = false, width = 620, height = 108 }) {
    const padL = 34;
    const padR = 34;
    const lineY = 58;
    const span = width - padL - padR;
    const totalTicks = maxWhole * den;
    const tickStep = span / totalTicks;

    let ticks = '';
    for (let i = 0; i <= totalTicks; i++) {
      const x = padL + i * tickStep;
      const isWhole = i % den === 0;
      const tH = isWhole ? 18 : 10;
      ticks += `
        <line x1="${x.toFixed(2)}" y1="${lineY - tH}" x2="${x.toFixed(2)}" y2="${lineY + tH}"
          stroke="${isWhole ? 'var(--text-primary, #0f172a)' : 'var(--text-muted, #94a3b8)'}"
          stroke-width="${isWhole ? 3 : 1.7}" stroke-linecap="round"/>
      `;
      if (isWhole) {
        ticks += `
          <text x="${x.toFixed(2)}" y="${lineY + 38}" text-anchor="middle" font-size="16" font-weight="800"
            fill="var(--text-primary, #0f172a)">${i / den}</text>
        `;
      }
      if (interactive) {
        ticks += `
          <rect class="fr-slice-bar" data-nl-tick="${i}" x="${(x - tickStep / 2).toFixed(2)}" y="${lineY - 28}"
            width="${Math.max(tickStep, 12).toFixed(2)}" height="54" fill="transparent"/>
        `;
      }
    }

    let markersHTML = '';
    markers.forEach((m, idx) => {
      const val = clamp(m.n / m.d, 0, maxWhole);
      const mx = padL + val * (span / maxWhole);
      const offsetY = idx % 2 === 0 ? -30 : -30;
      markersHTML += `
        <g>
          <circle cx="${mx.toFixed(2)}" cy="${lineY}" r="9" fill="${m.color || '#6366f1'}" stroke="#fff" stroke-width="2.5"/>
          <rect x="${(mx - 24).toFixed(2)}" y="${lineY + offsetY - 20}" width="48" height="24" rx="7" fill="${m.color || '#6366f1'}"/>
          <text x="${mx.toFixed(2)}" y="${lineY + offsetY - 3}" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">${m.label || `${m.n}/${m.d}`}</text>
        </g>
      `;
    });

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;max-width:${width}px;height:auto;">
        <line x1="${padL - 12}" y1="${lineY}" x2="${width - padR + 12}" y2="${lineY}"
          stroke="var(--text-primary, #0f172a)" stroke-width="3.2" stroke-linecap="round"/>
        <polygon points="${width - padR + 18},${lineY} ${width - padR + 8},${lineY - 6} ${width - padR + 8},${lineY + 6}"
          fill="var(--text-primary, #0f172a)"/>
        ${ticks}
        ${markersHTML}
      </svg>
    `;
  }

  function renderWholeModels({ num, den, model, fill = '#6366f1', interactive = false, size = 190, subdivFactor = 1, showWholeBadges = false, barWidth = 440 }) {
    const wholes = Math.max(1, Math.ceil(num / den));
    if (model === 'numberline') {
      return renderNumberLineSVG({
        maxWhole: wholes,
        den,
        interactive,
        markers: [{ n: num, d: den, color: fill, label: `${num}/${den}` }]
      });
    }

    let html = '';
    for (let w = 0; w < wholes; w++) {
      const filledSet = new Set();
      for (let i = 0; i < den; i++) {
        if (w * den + i < num) filledSet.add(i);
      }
      const isFull = filledSet.size === den;
      const svg = (model === 'bar' || model === 'chocolate')
        ? renderBarSVG({ den, filledSet, width: wholes > 1 ? 260 : barWidth, height: 74, fill, subdivFactor, interactive, wholeIdx: w, theme: model })
        : renderCircleSVG({ den, filledSet, size: wholes > 2 ? 148 : (wholes > 1 ? 168 : size), fill, subdivFactor, interactive, wholeIdx: w, theme: model });

      if (showWholeBadges) {
        html += `
          <div class="fr-whole-group ${isFull ? 'is-full-whole fr-pop-in' : ''}">
            ${svg}
            ${isFull ? `<span class="fr-whole-tag">1 Tam</span>` : `<span style="font-size:0.74rem;font-weight:800;color:var(--text-muted);">${filledSet.size}/${den}</span>`}
          </div>
        `;
      } else {
        html += svg;
      }
    }
    return html;
  }

  function burstConfetti() {
    const wrap = document.createElement('div');
    wrap.className = 'fr-confetti-burst';
    const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9'];
    for (let i = 0; i < 26; i++) {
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

  /* ---------------- Araç Mount / Durum Yönetimi ---------------- */

  function mountFractions(container, ctx) {
    let level = ctx.level || 'primary';
    const getCfg = () => LEVEL_CFG[level] || LEVEL_CFG.primary;

    const state = {
      mode: 'explore', // explore | equivalent | types | compare | ops | quiz
      model: 'pizza',  // pizza | chocolate | circle | bar | numberline
      showDecimal: getCfg().showDecimalDefault,

      // Explore
      expNum: 3,
      expDen: level === 'middle' ? 8 : 4,
      expHideFraction: false,
      expHideVisual: false,

      // Equivalent
      eqBaseNum: 1,
      eqBaseDen: 2,
      eqFactor: 2,
      eqOverlay: false,
      eqSubdivAnim: true,

      // Types
      typeNum: 7,
      typeDen: 4,
      typeShowMixed: false,

      // Compare
      cmpANum: 2,
      cmpADen: level === 'middle' ? 5 : 4,
      cmpBNum: 3,
      cmpBDen: level === 'middle' ? 8 : 4,
      cmpHideSign: true,
      cmpCommonDen: false,

      // Ops (+ / -)
      opSign: '+',
      opANum: 1,
      opADen: level === 'middle' ? 3 : 4,
      opBNum: 1,
      opBDen: level === 'middle' ? 4 : 4,
      opStep: 0, // 0: start, 1: common den, 2: merged result

      // Quiz
      quizTask: null,
      quizSelectedSet: new Set(),
      quizFeedback: null,
      quizScore: 0,
      quizStreak: 0
    };

    function createQuizTask() {
      const cfg = getCfg();
      const dens = cfg.quizDens;
      const den = dens[Math.floor(Math.random() * dens.length)];
      const kindRoll = Math.random();

      state.quizSelectedSet = new Set();
      state.quizFeedback = null;

      if (kindRoll < 0.38) {
        // Paint task
        const target = Math.max(1, Math.floor(Math.random() * (den - 1)) + 1);
        state.quizTask = {
          kind: 'paint',
          n: target,
          d: den,
          model: Math.random() < 0.5 ? 'pizza' : (Math.random() < 0.5 ? 'chocolate' : 'bar')
        };
      } else if (kindRoll < 0.72) {
        // Identify fraction
        const target = Math.max(1, Math.floor(Math.random() * den));
        const options = [{ n: target, d: den }];
        while (options.length < 4) {
          const candD = Math.random() < 0.6 ? den : dens[Math.floor(Math.random() * dens.length)];
          const candN = Math.max(1, Math.floor(Math.random() * candD));
          if (!options.some(o => o.n / o.d === candN / candD)) {
            options.push({ n: candN, d: candD });
          }
        }
        options.sort(() => Math.random() - 0.5);
        state.quizTask = {
          kind: 'identify',
          n: target,
          d: den,
          options,
          pickedIdx: null,
          model: Math.random() < 0.5 ? 'pizza' : 'circle'
        };
      } else {
        // Compare task
        const dA = dens[Math.floor(Math.random() * Math.min(dens.length, level === 'primary' ? 5 : dens.length))];
        const dB = level === 'primary' ? dA : dens[Math.floor(Math.random() * dens.length)];
        const nA = Math.max(1, Math.floor(Math.random() * (dA - 1)) + 1);
        const nB = Math.max(1, Math.floor(Math.random() * (dB - 1)) + 1);
        state.quizTask = {
          kind: 'compare',
          a: { n: nA, d: dA },
          b: { n: nB, d: dB },
          picked: null
        };
      }
    }

    function renderModeBar() {
      const modes = [
        { id: 'explore', label: 'Keşfet & Modelle', icon: 'shapes' },
        { id: 'equivalent', label: 'Denk Kesirler', icon: 'equal' },
        { id: 'types', label: 'Kesir Türleri', icon: 'layers' },
        { id: 'compare', label: 'Karşılaştırma', icon: 'scale' },
        { id: 'ops', label: 'Toplama / Çıkarma', icon: 'plus-circle' },
        { id: 'quiz', label: 'Hızlı Etkinlik', icon: 'trophy' }
      ];
      return `
        <div class="fr-mode-bar">
          ${modes.map(m => `
            <button type="button" class="fr-mode-btn ${state.mode === m.id ? 'active' : ''}" data-fr-mode="${m.id}">
              <i data-lucide="${m.icon}" style="width:16px;height:16px;"></i>
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    function renderModelToolbar(allowed = ['pizza', 'chocolate', 'circle', 'bar', 'numberline']) {
      const cfg = getCfg();
      return `
        <div class="fr-toolbar-row">
          <div class="fr-model-pills">
            ${MODEL_OPTIONS.filter(o => allowed.includes(o.id)).map(o => `
              <button type="button" class="fr-model-btn ${state.model === o.id ? 'active' : ''}" data-fr-model="${o.id}">
                <span>${o.emoji}</span>
                <span>${o.label}</span>
              </button>
            `).join('')}
          </div>
          <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" class="tt-tool-btn ${state.showDecimal ? 'active' : ''}" data-fr-toggle-dec="1" style="padding:0.32rem 0.72rem;font-size:0.78rem;">
              0,5 / %50
            </button>
            <span class="fr-level-hint">
              <i data-lucide="graduation-cap" style="width:14px;height:14px;"></i>
              ${cfg.label}
            </span>
          </div>
        </div>
      `;
    }

    /* ---- 1. Keşfet & Modelle ---- */
    function renderExplore() {
      const cfg = getCfg();
      const maxD = cfg.maxDen;
      state.expDen = clamp(state.expDen, 2, maxD);
      state.expNum = clamp(state.expNum, 0, state.expDen * 2);
      const fracType = getFractionType(state.expNum, state.expDen);
      const simp = simplify(state.expNum, state.expDen);

      return `
        ${renderModelToolbar()}
        <div class="fr-stage">
          <div class="fr-explore-grid">
            <div class="fr-visual-area">
              ${state.expHideVisual ? `
                <div class="fr-hidden-curtain">
                  <i data-lucide="eye-off" style="width:36px;height:36px;"></i>
                  <span>Görsel gizli — Öğrenciler deftere veya tahtaya çizsin!</span>
                  <button type="button" class="tt-tool-btn tt-btn-primary" data-fr-action="exp-toggle-vis">Görseli Göster</button>
                </div>
              ` : renderWholeModels({
                num: state.expNum,
                den: state.expDen,
                model: state.model,
                interactive: true,
                size: 220,
                barWidth: 500
              })}
            </div>

            <div class="fr-control-card">
              <div style="display:flex;align-items:center;justify-content:center;gap:0.75rem;min-height:92px;">
                ${renderFractionHTML(state.expNum, state.expDen, {
                  size: 'fr-frac-lg',
                  colorClass: 'fr-frac-color-a',
                  hide: state.expHideFraction
                })}
              </div>

              <div class="fr-stepper">
                <span class="fr-stepper-label">Pay</span>
                <div class="fr-stepper-btns">
                  <button type="button" class="fr-step-btn" data-fr-step="expNum:-1">−</button>
                  <span class="fr-step-val">${state.expHideFraction ? '?' : state.expNum}</span>
                  <button type="button" class="fr-step-btn" data-fr-step="expNum:1">+</button>
                </div>
              </div>
              <input type="range" class="fr-range" min="0" max="${state.expDen * 2}" value="${state.expNum}" data-fr-range="expNum"/>

              <div class="fr-stepper">
                <span class="fr-stepper-label">Payda</span>
                <div class="fr-stepper-btns">
                  <button type="button" class="fr-step-btn" data-fr-step="expDen:-1">−</button>
                  <span class="fr-step-val">${state.expHideFraction ? '?' : state.expDen}</span>
                  <button type="button" class="fr-step-btn" data-fr-step="expDen:1">+</button>
                </div>
              </div>
              <input type="range" class="fr-range" min="2" max="${maxD}" value="${state.expDen}" data-fr-range="expDen"/>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.45rem;padding-top:0.35rem;">
                <button type="button" class="tt-tool-btn ${state.expHideFraction ? 'active' : ''}" data-fr-action="exp-toggle-frac" style="justify-content:center;">
                  <i data-lucide="${state.expHideFraction ? 'eye' : 'eye-off'}" style="width:14px;height:14px;"></i> Kesri ${state.expHideFraction ? 'Göster' : 'Gizle'}
                </button>
                <button type="button" class="tt-tool-btn ${state.expHideVisual ? 'active' : ''}" data-fr-action="exp-toggle-vis" style="justify-content:center;">
                  <i data-lucide="${state.expHideVisual ? 'eye' : 'eye-off'}" style="width:14px;height:14px;"></i> Şekli ${state.expHideVisual ? 'Göster' : 'Gizle'}
                </button>
              </div>
            </div>
          </div>

          <div class="fr-info-strip">
            <div class="fr-info-box">
              <span class="fr-info-box-label">Okunuşu</span>
              <span class="fr-info-box-value">${state.expHideFraction ? '—' : getTurkishReading(state.expNum, state.expDen)}</span>
            </div>
            <div class="fr-info-box">
              <span class="fr-info-box-label">Birim Kesir</span>
              <span class="fr-info-box-value">${state.expHideFraction ? '—' : `1/${state.expDen}`}</span>
            </div>
            <div class="fr-info-box">
              <span class="fr-info-box-label">Kesir Türü</span>
              <span class="fr-info-box-value">${state.expHideFraction ? '—' : fracType.label}</span>
            </div>
            ${level === 'middle' && !state.expHideFraction ? `
              <div class="fr-info-box">
                <span class="fr-info-box-label">En Sade Hali</span>
                <span class="fr-info-box-value">${simp.n}/${simp.d} ${simp.g > 1 ? `(÷${simp.g})` : ''}</span>
              </div>
            ` : ''}
            ${state.showDecimal && !state.expHideFraction ? `
              <div class="fr-info-box">
                <span class="fr-info-box-label">Ondalık / Yüzde</span>
                <span class="fr-info-box-value">${fmtDecimalTR(state.expNum, state.expDen)} &nbsp;·&nbsp; ${fmtPercentTR(state.expNum, state.expDen)}</span>
              </div>
            ` : ''}
          </div>
          <div class="fr-tip">İpucu: Şekildeki dilimlere veya parçalara doğrudan dokunarak boyayabilir / silebilirsiniz.</div>
        </div>
      `;
    }

    /* ---- 2. Denk Kesirler (Animasyonlu) ---- */
    function renderEquivalent() {
      const cfg = getCfg();
      const baseMaxD = level === 'middle' ? 12 : 8;
      state.eqBaseDen = clamp(state.eqBaseDen, 2, baseMaxD);
      state.eqBaseNum = clamp(state.eqBaseNum, 1, state.eqBaseDen - 1);
      const maxFactor = Math.max(1, Math.floor(cfg.maxEqDen / state.eqBaseDen));
      state.eqFactor = clamp(state.eqFactor, 1, Math.min(maxFactor, 6));

      const eqNum = state.eqBaseNum * state.eqFactor;
      const eqDen = state.eqBaseDen * state.eqFactor;
      const visualMode = (state.model === 'bar' || state.model === 'chocolate') ? state.model : (state.model === 'pizza' ? 'pizza' : 'circle');
      const filledA = new Set(Array.from({ length: state.eqBaseNum }, (_, i) => i));
      const filledB = new Set(Array.from({ length: eqNum }, (_, i) => i));

      return `
        ${renderModelToolbar(['pizza', 'chocolate', 'circle', 'bar'])}
        <div class="fr-stage">
          <div class="fr-eq-equation">
            ${renderFractionHTML(state.eqBaseNum, state.eqBaseDen, { colorClass: 'fr-frac-color-a' })}
            <span class="fr-factor-pill">× ${state.eqFactor}</span>
            <span class="fr-op-badge is-equal" style="width:46px;height:46px;font-size:1.6rem;">=</span>
            ${renderFractionHTML(eqNum, eqDen, { colorClass: 'fr-frac-color-b' })}
            ${state.showDecimal ? `<span style="font-size:0.95rem;font-weight:800;color:var(--text-muted);">(${fmtDecimalTR(eqNum, eqDen)} · ${fmtPercentTR(eqNum, eqDen)})</span>` : ''}
          </div>

          <div class="fr-action-bar">
            <span style="font-size:0.84rem;font-weight:800;color:var(--text-secondary);">Genişlet:</span>
            ${[1, 2, 3, 4].filter(f => f <= maxFactor).map(f => `
              <button type="button" class="tt-tool-btn ${state.eqFactor === f ? 'tt-btn-primary' : ''}" data-fr-eq-factor="${f}">×${f}</button>
            `).join('')}
            <button type="button" class="tt-tool-btn" data-fr-action="eq-simplify">
              <i data-lucide="minimize" style="width:14px;height:14px;"></i> En Sade Haline Dön
            </button>
            <button type="button" class="tt-tool-btn ${state.eqOverlay ? 'active' : ''}" data-fr-action="eq-overlay">
              <i data-lucide="layers" style="width:14px;height:14px;"></i> Üst Üste Çakıştır
            </button>
          </div>

          ${state.eqOverlay ? `
            <div class="fr-overlay-stage fr-pop-in">
              <div style="width:100%;max-width:560px;display:flex;flex-direction:column;gap:0.65rem;align-items:center;">
                <div class="fr-overlay-stack">
                  ${renderBarSVG({ den: state.eqBaseDen, filledSet: filledA, width: 560, height: 100, fill: '#6366f1', emptyFill: '#eef2ff' })}
                  <div style="position:absolute;inset:0;opacity:0.62;pointer-events:none;">
                    ${renderBarSVG({ den: state.eqBaseDen, filledSet: filledA, width: 560, height: 100, fill: '#f59e0b', emptyFill: 'transparent', subdivFactor: state.eqFactor })}
                  </div>
                </div>
                <span class="fr-tip">Mor ve turuncu bölme çizgileri aynı alanı kaplar: <strong>${state.eqBaseNum}/${state.eqBaseDen} = ${eqNum}/${eqDen}</strong></span>
              </div>
            </div>
          ` : `
            <div class="fr-row-card">
              <div class="fr-row-label">
                ${renderFractionHTML(state.eqBaseNum, state.eqBaseDen, { colorClass: 'fr-frac-color-a' })}
                <span style="font-size:0.76rem;color:var(--text-muted);font-weight:700;">Başlangıç</span>
              </div>
              <div class="fr-row-visual">
                ${(visualMode === 'bar' || visualMode === 'chocolate')
                  ? renderBarSVG({ den: state.eqBaseDen, filledSet: filledA, width: 500, height: 80, fill: '#6366f1', theme: visualMode })
                  : renderCircleSVG({ den: state.eqBaseDen, filledSet: filledA, size: 170, fill: '#6366f1', theme: visualMode })}
              </div>
              <div class="fr-row-controls">
                <div class="fr-stepper">
                  <span class="fr-stepper-label">Pay</span>
                  <div class="fr-stepper-btns">
                    <button type="button" class="fr-step-btn" data-fr-step="eqBaseNum:-1">−</button>
                    <span class="fr-step-val">${state.eqBaseNum}</span>
                    <button type="button" class="fr-step-btn" data-fr-step="eqBaseNum:1">+</button>
                  </div>
                </div>
                <div class="fr-stepper">
                  <span class="fr-stepper-label">Payda</span>
                  <div class="fr-stepper-btns">
                    <button type="button" class="fr-step-btn" data-fr-step="eqBaseDen:-1">−</button>
                    <span class="fr-step-val">${state.eqBaseDen}</span>
                    <button type="button" class="fr-step-btn" data-fr-step="eqBaseDen:1">+</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="fr-row-card">
              <div class="fr-row-label">
                ${renderFractionHTML(eqNum, eqDen, { colorClass: 'fr-frac-color-b' })}
                <span style="font-size:0.76rem;color:#d97706;font-weight:700;">Denk (${state.eqFactor}× bölündü)</span>
              </div>
              <div class="fr-row-visual">
                ${(visualMode === 'bar' || visualMode === 'chocolate')
                  ? renderBarSVG({ den: state.eqBaseDen, filledSet: filledA, width: 500, height: 80, fill: '#f59e0b', subdivFactor: state.eqFactor, theme: visualMode })
                  : renderCircleSVG({ den: state.eqBaseDen, filledSet: filledA, size: 170, fill: '#f59e0b', subdivFactor: state.eqFactor, theme: visualMode })}
              </div>
              <div class="fr-row-controls" style="align-items:center;">
                <span style="font-size:0.8rem;color:var(--text-muted);text-align:center;font-weight:700;">
                  Turuncu kesik çizgiler her parçanın ${state.eqFactor} eşit parçaya bölündüğünü gösterir.
                </span>
              </div>
            </div>
          `}
        </div>
      `;
    }

    /* ---- 3. Kesir Türleri (Basit / Bileşik / Tam Sayılı) ---- */
    function renderTypes() {
      const maxD = level === 'middle' ? 12 : 8;
      state.typeDen = clamp(state.typeDen, 2, maxD);
      state.typeNum = clamp(state.typeNum, 1, state.typeDen * 4);
      const whole = Math.floor(state.typeNum / state.typeDen);
      const rem = state.typeNum % state.typeDen;
      const fType = getFractionType(state.typeNum, state.typeDen);

      return `
        ${renderModelToolbar()}
        <div class="fr-stage">
          <div class="fr-eq-equation">
            <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;justify-content:center;">
              <div style="text-align:center;">
                <div style="font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">${state.typeShowMixed ? 'Tam Sayılı Gösterim' : 'Bileşik / Normal'}</div>
                ${renderFractionHTML(state.typeNum, state.typeDen, { size: 'fr-frac-lg', colorClass: state.typeShowMixed ? 'fr-frac-color-c' : 'fr-frac-color-a', mixed: state.typeShowMixed })}
              </div>
              ${whole > 0 && rem > 0 ? `
                <button type="button" class="tt-tool-btn tt-btn-primary" data-fr-action="type-toggle-mixed" style="margin:0 0.5rem;">
                  <i data-lucide="arrow-left-right" style="width:16px;height:16px;"></i>
                  ${state.typeShowMixed ? 'Bileşik Kesre Dönüştür' : 'Tam Sayılı Kesre Dönüştür'}
                </button>
                <div style="opacity:0.65;">
                  ${renderFractionHTML(state.typeNum, state.typeDen, { colorClass: !state.typeShowMixed ? 'fr-frac-color-c' : 'fr-frac-color-a', mixed: !state.typeShowMixed })}
                </div>
              ` : ''}
            </div>
          </div>

          <div class="fr-visual-area">
            ${renderWholeModels({
              num: state.typeNum,
              den: state.typeDen,
              model: state.model,
              interactive: true,
              size: 165,
              barWidth: 260,
              showWholeBadges: state.typeShowMixed || whole > 0,
              fill: state.typeShowMixed ? '#10b981' : '#6366f1'
            })}
          </div>

          <div class="fr-action-bar">
            <div class="fr-stepper" style="background:var(--bg-secondary);padding:0.45rem 0.85rem;border-radius:12px;border:1px solid var(--border-color);">
              <span class="fr-stepper-label">Pay</span>
              <div class="fr-stepper-btns">
                <button type="button" class="fr-step-btn" data-fr-step="typeNum:-1">−</button>
                <span class="fr-step-val">${state.typeNum}</span>
                <button type="button" class="fr-step-btn" data-fr-step="typeNum:1">+</button>
              </div>
            </div>
            <div class="fr-stepper" style="background:var(--bg-secondary);padding:0.45rem 0.85rem;border-radius:12px;border:1px solid var(--border-color);">
              <span class="fr-stepper-label">Payda</span>
              <div class="fr-stepper-btns">
                <button type="button" class="fr-step-btn" data-fr-step="typeDen:-1">−</button>
                <span class="fr-step-val">${state.typeDen}</span>
                <button type="button" class="fr-step-btn" data-fr-step="typeDen:1">+</button>
              </div>
            </div>
            <span class="tt-badge" style="padding:0.45rem 0.9rem;font-size:0.86rem;">
              ${fType.label}
            </span>
          </div>

          <div class="fr-tip">
            ${whole > 0 && rem > 0
              ? `Hesaplama: <strong>${state.typeNum} ÷ ${state.typeDen} = ${whole}</strong> (Tam) ve kalan <strong>${rem}</strong> → <strong>${whole} ${rem}/${state.typeDen}</strong>`
              : 'Pay değerini paydadan büyük yaparak yeni bütünlerin otomatik açılışını gözlemleyin.'}
          </div>
        </div>
      `;
    }

    /* ---- 4. Karşılaştırma & Sıralama ---- */
    function renderCompare() {
      const cfg = getCfg();
      const maxD = cfg.maxDen;
      state.cmpADen = clamp(state.cmpADen, 2, maxD);
      state.cmpBDen = clamp(state.cmpBDen, 2, maxD);
      state.cmpANum = clamp(state.cmpANum, 1, state.cmpADen);
      state.cmpBNum = clamp(state.cmpBNum, 1, state.cmpBDen);

      const vA = state.cmpANum / state.cmpADen;
      const vB = state.cmpBNum / state.cmpBDen;
      const realSign = Math.abs(vA - vB) < 1e-9 ? '=' : (vA > vB ? '>' : '<');
      const common = lcm(state.cmpADen, state.cmpBDen);
      const facA = common / state.cmpADen;
      const facB = common / state.cmpBDen;
      const showSubdiv = state.cmpCommonDen && state.cmpADen !== state.cmpBDen && common <= 36;

      const filledA = new Set(Array.from({ length: state.cmpANum }, (_, i) => i));
      const filledB = new Set(Array.from({ length: state.cmpBNum }, (_, i) => i));
      const visMode = (state.model === 'numberline') ? 'bar' : state.model;

      return `
        ${renderModelToolbar(['bar', 'chocolate', 'pizza', 'circle'])}
        <div class="fr-stage">
          <div class="fr-compare-grid">
            <div class="fr-compare-card">
              ${renderFractionHTML(state.cmpANum, state.cmpADen, { colorClass: 'fr-frac-color-a' })}
              ${showSubdiv ? `<span class="fr-factor-pill">×${facA} → ${state.cmpANum * facA}/${common}</span>` : ''}
              ${(visMode === 'bar' || visMode === 'chocolate')
                ? renderBarSVG({ den: state.cmpADen, filledSet: filledA, width: 320, height: 68, fill: '#6366f1', subdivFactor: showSubdiv ? facA : 1, theme: visMode })
                : renderCircleSVG({ den: state.cmpADen, filledSet: filledA, size: 155, fill: '#6366f1', subdivFactor: showSubdiv ? facA : 1, theme: visMode })}
              <div style="display:flex;gap:0.65rem;flex-wrap:wrap;justify-content:center;">
                <div class="fr-stepper-btns">
                  <span style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">Pay</span>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpANum:-1">−</button>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpANum:1">+</button>
                </div>
                <div class="fr-stepper-btns">
                  <span style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">Payda</span>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpADen:-1">−</button>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpADen:1">+</button>
                </div>
              </div>
              ${state.showDecimal ? `<span style="font-size:0.82rem;font-weight:800;color:var(--text-muted);">${fmtDecimalTR(state.cmpANum, state.cmpADen)} · ${fmtPercentTR(state.cmpANum, state.cmpADen)}</span>` : ''}
            </div>

            <div style="display:flex;flex-direction:column;align-items:center;gap:0.55rem;">
              <button type="button" class="fr-op-badge ${state.cmpHideSign ? 'is-question' : (realSign === '=' ? 'is-equal' : '')}" data-fr-action="cmp-toggle-sign" title="İşareti göster/gizle">
                ${state.cmpHideSign ? '?' : realSign}
              </button>
              <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);text-align:center;">${state.cmpHideSign ? 'Görmek için<br>tıkla' : 'Cevap açık'}</span>
            </div>

            <div class="fr-compare-card">
              ${renderFractionHTML(state.cmpBNum, state.cmpBDen, { colorClass: 'fr-frac-color-b' })}
              ${showSubdiv ? `<span class="fr-factor-pill">×${facB} → ${state.cmpBNum * facB}/${common}</span>` : ''}
              ${(visMode === 'bar' || visMode === 'chocolate')
                ? renderBarSVG({ den: state.cmpBDen, filledSet: filledB, width: 320, height: 68, fill: '#f59e0b', subdivFactor: showSubdiv ? facB : 1, theme: visMode })
                : renderCircleSVG({ den: state.cmpBDen, filledSet: filledB, size: 155, fill: '#f59e0b', subdivFactor: showSubdiv ? facB : 1, theme: visMode })}
              <div style="display:flex;gap:0.65rem;flex-wrap:wrap;justify-content:center;">
                <div class="fr-stepper-btns">
                  <span style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">Pay</span>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpBNum:-1">−</button>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpBNum:1">+</button>
                </div>
                <div class="fr-stepper-btns">
                  <span style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">Payda</span>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpBDen:-1">−</button>
                  <button type="button" class="fr-step-btn" data-fr-step="cmpBDen:1">+</button>
                </div>
              </div>
              ${state.showDecimal ? `<span style="font-size:0.82rem;font-weight:800;color:var(--text-muted);">${fmtDecimalTR(state.cmpBNum, state.cmpBDen)} · ${fmtPercentTR(state.cmpBNum, state.cmpBDen)}</span>` : ''}
            </div>
          </div>

          <div class="fr-action-bar">
            ${state.cmpADen !== state.cmpBDen && common <= 36 ? `
              <button type="button" class="tt-tool-btn ${state.cmpCommonDen ? 'tt-btn-primary' : ''}" data-fr-action="cmp-common-den">
                <i data-lucide="split" style="width:15px;height:15px;"></i>
                ${state.cmpCommonDen ? 'Eşitlemeyi Kapat' : `Paydaları Eşitle (Ortak: ${common})`}
              </button>
            ` : ''}
            <button type="button" class="tt-tool-btn" data-fr-action="cmp-random">
              <i data-lucide="shuffle" style="width:15px;height:15px;"></i> Rastgele İkili
            </button>
          </div>

          <div class="fr-nl-wrap">
            <div class="fr-nl-title">Sayı Doğrusu Üzerinde Karşılaştırma</div>
            ${renderNumberLineSVG({
              maxWhole: 1,
              den: Math.min(common, 24),
              markers: [
                { n: state.cmpANum, d: state.cmpADen, color: '#6366f1', label: `${state.cmpANum}/${state.cmpADen}` },
                { n: state.cmpBNum, d: state.cmpBDen, color: '#f59e0b', label: `${state.cmpBNum}/${state.cmpBDen}` }
              ]
            })}
          </div>
        </div>
      `;
    }

    /* ---- 5. Toplama & Çıkarma (Animasyonlu) ---- */
    function renderOps() {
      const maxD = level === 'middle' ? 12 : 10;
      state.opADen = clamp(state.opADen, 2, maxD);
      state.opBDen = clamp(state.opBDen, 2, maxD);
      state.opANum = clamp(state.opANum, 1, state.opADen);
      state.opBNum = clamp(state.opBNum, 1, state.opBDen);

      const common = lcm(state.opADen, state.opBDen);
      const facA = common / state.opADen;
      const facB = common / state.opBDen;
      const numAEq = state.opANum * facA;
      const numBEq = state.opBNum * facB;
      const isUnlike = state.opADen !== state.opBDen;

      let resNum = state.opSign === '+' ? (numAEq + numBEq) : (numAEq - numBEq);
      if (state.opSign === '-' && resNum < 0) {
        // Auto ensure non-negative for clean visual
        resNum = numBEq - numAEq;
      }
      const swappedForSub = state.opSign === '-' && (numAEq < numBEq);
      const bigN = swappedForSub ? numBEq : numAEq;
      const smallN = swappedForSub ? numAEq : numBEq;

      const simpRes = simplify(resNum, common);
      const filledA = new Set(Array.from({ length: state.opANum }, (_, i) => i));
      const filledB = new Set(Array.from({ length: state.opBNum }, (_, i) => i));
      const barTheme = state.model === 'chocolate' ? 'chocolate' : 'bar';

      return `
        ${renderModelToolbar(['bar', 'chocolate'])}
        <div class="fr-stage">
          <div class="fr-eq-equation">
            ${renderFractionHTML(state.opANum, state.opADen, { colorClass: 'fr-frac-color-a' })}
            <button type="button" class="fr-op-badge" style="width:48px;height:48px;font-size:1.7rem;cursor:pointer;" data-fr-action="op-toggle-sign" title="Toplama/Çıkarma değiştir">
              ${state.opSign}
            </button>
            ${renderFractionHTML(state.opBNum, state.opBDen, { colorClass: 'fr-frac-color-b' })}
            <span class="fr-op-badge is-equal" style="width:44px;height:44px;font-size:1.5rem;">=</span>
            ${state.opStep >= 2
              ? renderFractionHTML(resNum, common, { colorClass: 'fr-frac-color-res' })
              : `<span class="fr-op-badge is-question" style="width:48px;height:48px;font-size:1.7rem;" data-fr-action="op-step-2">?</span>`}
          </div>

          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn ${state.opSign === '+' ? 'active' : ''}" data-fr-op-sign="+">+ Toplama</button>
            <button type="button" class="tt-tool-btn ${state.opSign === '-' ? 'active' : ''}" data-fr-op-sign="-">− Çıkarma</button>
            ${isUnlike ? `
              <button type="button" class="tt-tool-btn ${state.opStep >= 1 ? 'tt-btn-success' : 'tt-btn-primary'}" data-fr-action="op-step-1">
                1. Paydaları Eşitle (Ortak: ${common})
              </button>
            ` : ''}
            <button type="button" class="tt-tool-btn tt-btn-primary" data-fr-action="op-step-2">
              <i data-lucide="play" style="width:14px;height:14px;"></i> ${isUnlike ? '2. İşlemi Göster' : 'İşlemi Göster'}
            </button>
            <button type="button" class="tt-tool-btn" data-fr-action="op-reset">
              <i data-lucide="rotate-ccw" style="width:14px;height:14px;"></i> Sıfırla
            </button>
          </div>

          <div class="fr-row-card">
            <div class="fr-row-label">
              ${renderFractionHTML(state.opANum, state.opADen, { size: 'fr-frac-sm', colorClass: 'fr-frac-color-a' })}
              ${state.opStep >= 1 && isUnlike ? `<span class="fr-factor-pill">×${facA} = ${numAEq}/${common}</span>` : ''}
            </div>
            <div class="fr-row-visual">
              ${renderBarSVG({ den: state.opADen, filledSet: filledA, width: 460, height: 64, fill: '#6366f1', subdivFactor: state.opStep >= 1 && isUnlike ? facA : 1, theme: barTheme })}
            </div>
            <div class="fr-row-controls" style="flex-direction:row;flex-wrap:wrap;justify-content:center;">
              <div class="fr-stepper-btns">
                <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">Pay</span>
                <button type="button" class="fr-step-btn" data-fr-step="opANum:-1">−</button>
                <button type="button" class="fr-step-btn" data-fr-step="opANum:1">+</button>
              </div>
              <div class="fr-stepper-btns">
                <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">Payda</span>
                <button type="button" class="fr-step-btn" data-fr-step="opADen:-1">−</button>
                <button type="button" class="fr-step-btn" data-fr-step="opADen:1">+</button>
              </div>
            </div>
          </div>

          <div class="fr-row-card">
            <div class="fr-row-label">
              ${renderFractionHTML(state.opBNum, state.opBDen, { size: 'fr-frac-sm', colorClass: 'fr-frac-color-b' })}
              ${state.opStep >= 1 && isUnlike ? `<span class="fr-factor-pill">×${facB} = ${numBEq}/${common}</span>` : ''}
            </div>
            <div class="fr-row-visual">
              ${renderBarSVG({ den: state.opBDen, filledSet: filledB, width: 460, height: 64, fill: '#f59e0b', subdivFactor: state.opStep >= 1 && isUnlike ? facB : 1, theme: barTheme })}
            </div>
            <div class="fr-row-controls" style="flex-direction:row;flex-wrap:wrap;justify-content:center;">
              <div class="fr-stepper-btns">
                <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">Pay</span>
                <button type="button" class="fr-step-btn" data-fr-step="opBNum:-1">−</button>
                <button type="button" class="fr-step-btn" data-fr-step="opBNum:1">+</button>
              </div>
              <div class="fr-stepper-btns">
                <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">Payda</span>
                <button type="button" class="fr-step-btn" data-fr-step="opBDen:-1">−</button>
                <button type="button" class="fr-step-btn" data-fr-step="opBDen:1">+</button>
              </div>
            </div>
          </div>

          ${state.opStep >= 2 ? `
            <div class="fr-row-card fr-pop-in" style="border-color:rgba(236,72,153,0.45);background:rgba(236,72,153,0.04);">
              <div class="fr-row-label">
                <span style="font-size:0.74rem;font-weight:800;color:#be185d;">SONUÇ</span>
                ${renderFractionHTML(resNum, common, { colorClass: 'fr-frac-color-res' })}
                ${simpRes.g > 1 ? `<span class="fr-factor-pill">En sade: ${simpRes.n}/${simpRes.d}</span>` : ''}
                ${resNum > common ? `<span style="font-size:0.78rem;font-weight:800;color:#059669;">= ${Math.floor(resNum / common)} tam ${resNum % common ? `${resNum % common}/${common}` : ''}</span>` : ''}
              </div>
              <div class="fr-row-visual" style="flex-wrap:wrap;gap:0.75rem;">
                ${state.opSign === '+'
                  ? (() => {
                    const totalWholes = Math.max(1, Math.ceil((numAEq + numBEq) / common));
                    let bars = '';
                    for (let w = 0; w < totalWholes; w++) {
                      const fSet = new Set();
                      for (let i = 0; i < common; i++) {
                        if (w * common + i < numAEq + numBEq) fSet.add(i);
                      }
                      const mergeStart = w * common >= numAEq ? 0 : (numAEq - w * common);
                      bars += renderBarSVG({
                        den: common,
                        filledSet: fSet,
                        width: totalWholes > 1 ? 300 : 460,
                        height: 68,
                        fill: '#6366f1',
                        mergeStartIdx: mergeStart < common ? mergeStart : null
                      });
                    }
                    return bars;
                  })()
                  : (() => {
                    const fSet = new Set(Array.from({ length: bigN }, (_, i) => i));
                    const crossSet = new Set(Array.from({ length: smallN }, (_, i) => bigN - 1 - i));
                    return renderBarSVG({ den: common, filledSet: fSet, crossOutIndices: crossSet, width: 460, height: 68, fill: '#10b981' });
                  })()}
              </div>
            </div>
          ` : ''}

          ${swappedForSub ? `<div class="fr-tip" style="color:#d97706;">Not: Negatif sonuç oluşmaması için büyük kesirden küçük kesir çıkarıldı (${bigN}/${common} − ${smallN}/${common}).</div>` : ''}
        </div>
      `;
    }

    /* ---- 6. Hızlı Etkinlik / Tahta Yarışması ---- */
    function renderQuiz() {
      if (!state.quizTask) createQuizTask();
      const t = state.quizTask;

      let bodyHTML = '';
      if (t.kind === 'paint') {
        const svg = (t.model === 'bar' || t.model === 'chocolate')
          ? renderBarSVG({ den: t.d, filledSet: state.quizSelectedSet, width: 520, height: 84, fill: '#6366f1', interactive: true, theme: t.model })
          : renderCircleSVG({ den: t.d, filledSet: state.quizSelectedSet, size: 225, fill: '#6366f1', interactive: true, theme: t.model });

        bodyHTML = `
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">
              <span>Tahta Görevi:</span>
              ${renderFractionHTML(t.n, t.d, { size: 'fr-frac-sm', colorClass: 'fr-frac-color-a' })}
              <span>kesrini oluşturacak kadar dilim boya!</span>
            </div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area">${svg}</div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn tt-btn-primary" data-fr-action="quiz-check">
              <i data-lucide="check-circle" style="width:16px;height:16px;"></i> Kontrol Et (${state.quizSelectedSet.size}/${t.d})
            </button>
            <button type="button" class="tt-tool-btn" data-fr-action="quiz-next">
              <i data-lucide="skip-forward" style="width:16px;height:16px;"></i> Yeni Soru
            </button>
          </div>
        `;
      } else if (t.kind === 'identify') {
        const filled = new Set(Array.from({ length: t.n }, (_, i) => i));
        const svg = renderCircleSVG({ den: t.d, filledSet: filled, size: 220, fill: '#6366f1', theme: t.model });
        bodyHTML = `
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">Bu şekil hangi kesri gösteriyor?</div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area">${svg}</div>
          <div class="fr-quiz-options">
            ${t.options.map((opt, idx) => {
              let cls = '';
              if (t.pickedIdx !== null) {
                if (opt.n / opt.d === t.n / t.d) cls = 'is-correct';
                else if (idx === t.pickedIdx) cls = 'is-wrong';
              }
              return `
                <button type="button" class="fr-quiz-opt-btn ${cls}" data-fr-quiz-opt="${idx}">
                  ${renderFractionHTML(opt.n, opt.d, { size: 'fr-frac-sm', colorClass: 'fr-frac-color-a' })}
                </button>
              `;
            }).join('')}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-fr-action="quiz-next">
              <i data-lucide="skip-forward" style="width:16px;height:16px;"></i> Yeni Soru
            </button>
          </div>
        `;
      } else {
        const vA = t.a.n / t.a.d;
        const vB = t.b.n / t.b.d;
        const correctSign = Math.abs(vA - vB) < 1e-9 ? '=' : (vA > vB ? '>' : '<');
        bodyHTML = `
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">Doğru karşılaştırma işaretini seç:</div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area" style="gap:2rem;">
            <div style="text-align:center;">
              ${renderFractionHTML(t.a.n, t.a.d, { size: 'fr-frac-lg', colorClass: 'fr-frac-color-a' })}
            </div>
            <span class="fr-op-badge is-question">${t.picked || '?'}</span>
            <div style="text-align:center;">
              ${renderFractionHTML(t.b.n, t.b.d, { size: 'fr-frac-lg', colorClass: 'fr-frac-color-b' })}
            </div>
          </div>
          <div class="fr-quiz-options">
            ${['<', '=', '>'].map(sign => {
              let cls = '';
              if (t.picked !== null) {
                if (sign === correctSign) cls = 'is-correct';
                else if (sign === t.picked) cls = 'is-wrong';
              }
              return `
                <button type="button" class="fr-quiz-opt-btn ${cls}" style="font-size:2.2rem;font-weight:900;" data-fr-quiz-cmp="${sign}">
                  ${sign}
                </button>
              `;
            }).join('')}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-fr-action="quiz-next">
              <i data-lucide="skip-forward" style="width:16px;height:16px;"></i> Yeni Soru
            </button>
          </div>
        `;
      }

      return `
        <div class="fr-stage">
          ${bodyHTML}
          ${state.quizFeedback ? `
            <div class="fr-feedback-banner ${state.quizFeedback.ok ? 'ok' : 'err'}">
              ${state.quizFeedback.text}
            </div>
          ` : ''}
        </div>
      `;
    }

    /* ---- Ana Render & Olay Bağlama ---- */
    function render() {
      let body = '';
      if (state.mode === 'explore') body = renderExplore();
      else if (state.mode === 'equivalent') body = renderEquivalent();
      else if (state.mode === 'types') body = renderTypes();
      else if (state.mode === 'compare') body = renderCompare();
      else if (state.mode === 'ops') body = renderOps();
      else if (state.mode === 'quiz') body = renderQuiz();

      container.innerHTML = `
        <div class="fr-root">
          ${renderModeBar()}
          ${body}
        </div>
      `;

      bindEvents();
      if (typeof ctx.refreshIcons === 'function') ctx.refreshIcons();
    }

    function bindEvents() {
      container.querySelectorAll('[data-fr-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.mode = btn.getAttribute('data-fr-mode');
          if (state.mode === 'quiz' && !state.quizTask) createQuizTask();
          render();
        });
      });

      container.querySelectorAll('[data-fr-model]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.model = btn.getAttribute('data-fr-model');
          render();
        });
      });

      container.querySelectorAll('[data-fr-toggle-dec]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.showDecimal = !state.showDecimal;
          render();
        });
      });

      container.querySelectorAll('[data-fr-step]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [key, deltaStr] = btn.getAttribute('data-fr-step').split(':');
          const delta = parseInt(deltaStr, 10) || 0;
          state[key] = (state[key] || 0) + delta;
          if (key.startsWith('op')) state.opStep = 0;
          if (key.startsWith('cmp')) state.cmpHideSign = true;
          render();
        });
      });

      container.querySelectorAll('[data-fr-range]').forEach(inp => {
        inp.addEventListener('input', () => {
          const key = inp.getAttribute('data-fr-range');
          state[key] = parseInt(inp.value, 10) || 0;
          render();
        });
      });

      container.querySelectorAll('[data-fr-eq-factor]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.eqFactor = parseInt(btn.getAttribute('data-fr-eq-factor'), 10) || 1;
          render();
        });
      });

      container.querySelectorAll('[data-fr-op-sign]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.opSign = btn.getAttribute('data-fr-op-sign');
          state.opStep = 0;
          render();
        });
      });

      // Interactive SVG slices (Explore, Types, Quiz Paint)
      container.querySelectorAll('[data-slice-idx]').forEach(el => {
        el.addEventListener('click', () => {
          const idx = parseInt(el.getAttribute('data-slice-idx'), 10);
          if (state.mode === 'explore') {
            state.expNum = (idx + 1 === state.expNum) ? idx : idx + 1;
            render();
          } else if (state.mode === 'types') {
            state.typeNum = (idx + 1 === state.typeNum) ? idx : idx + 1;
            render();
          } else if (state.mode === 'quiz' && state.quizTask && state.quizTask.kind === 'paint') {
            if (state.quizSelectedSet.has(idx)) state.quizSelectedSet.delete(idx);
            else state.quizSelectedSet.add(idx);
            render();
          }
        });
      });

      // Interactive Number Line tick
      container.querySelectorAll('[data-nl-tick]').forEach(el => {
        el.addEventListener('click', () => {
          const tick = parseInt(el.getAttribute('data-nl-tick'), 10);
          if (state.mode === 'explore') {
            state.expNum = tick;
            render();
          } else if (state.mode === 'types') {
            state.typeNum = Math.max(1, tick);
            render();
          }
        });
      });

      // Actions
      container.querySelectorAll('[data-fr-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-fr-action');
          if (act === 'exp-toggle-frac') state.expHideFraction = !state.expHideFraction;
          else if (act === 'exp-toggle-vis') state.expHideVisual = !state.expHideVisual;
          else if (act === 'eq-simplify') {
            const s = simplify(state.eqBaseNum, state.eqBaseDen);
            state.eqBaseNum = s.n;
            state.eqBaseDen = s.d;
            state.eqFactor = 1;
          } else if (act === 'eq-overlay') state.eqOverlay = !state.eqOverlay;
          else if (act === 'type-toggle-mixed') state.typeShowMixed = !state.typeShowMixed;
          else if (act === 'cmp-toggle-sign') state.cmpHideSign = !state.cmpHideSign;
          else if (act === 'cmp-common-den') state.cmpCommonDen = !state.cmpCommonDen;
          else if (act === 'cmp-random') {
            const dens = getCfg().quizDens;
            state.cmpADen = dens[Math.floor(Math.random() * dens.length)];
            state.cmpBDen = level === 'primary' ? state.cmpADen : dens[Math.floor(Math.random() * dens.length)];
            state.cmpANum = Math.max(1, Math.floor(Math.random() * (state.cmpADen - 1)) + 1);
            state.cmpBNum = Math.max(1, Math.floor(Math.random() * (state.cmpBDen - 1)) + 1);
            state.cmpHideSign = true;
            state.cmpCommonDen = false;
          } else if (act === 'op-toggle-sign') {
            state.opSign = state.opSign === '+' ? '-' : '+';
            state.opStep = 0;
          } else if (act === 'op-step-1') state.opStep = 1;
          else if (act === 'op-step-2') state.opStep = 2;
          else if (act === 'op-reset') state.opStep = 0;
          else if (act === 'quiz-next') createQuizTask();
          else if (act === 'quiz-check' && state.quizTask && state.quizTask.kind === 'paint') {
            const ok = state.quizSelectedSet.size === state.quizTask.n;
            if (ok) {
              state.quizScore += 10;
              state.quizStreak += 1;
              state.quizFeedback = { ok: true, text: `Harika! ${state.quizTask.n}/${state.quizTask.d} kesrini tam doğru boyadın! 🎉` };
              burstConfetti();
            } else {
              state.quizStreak = 0;
              state.quizFeedback = { ok: false, text: `Şu an ${state.quizSelectedSet.size}/${state.quizTask.d} boyalı. Hedef ${state.quizTask.n}/${state.quizTask.d} — tekrar dene!` };
            }
          }
          render();
        });
      });

      // Quiz multiple choice
      container.querySelectorAll('[data-fr-quiz-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.quizTask;
          if (!t || t.kind !== 'identify' || t.pickedIdx !== null) return;
          const idx = parseInt(btn.getAttribute('data-fr-quiz-opt'), 10);
          t.pickedIdx = idx;
          const opt = t.options[idx];
          const ok = Math.abs(opt.n / opt.d - t.n / t.d) < 1e-9;
          if (ok) {
            state.quizScore += 10;
            state.quizStreak += 1;
            state.quizFeedback = { ok: true, text: `Doğru cevap! Şekil ${t.n}/${t.d} kesrini gösteriyor. 🎉` };
            burstConfetti();
          } else {
            state.quizStreak = 0;
            state.quizFeedback = { ok: false, text: `Doğru cevap ${t.n}/${t.d} olmalıydı. Sonraki soruda tekrar deneyelim!` };
          }
          render();
        });
      });

      container.querySelectorAll('[data-fr-quiz-cmp]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.quizTask;
          if (!t || t.kind !== 'compare' || t.picked !== null) return;
          const sign = btn.getAttribute('data-fr-quiz-cmp');
          t.picked = sign;
          const vA = t.a.n / t.a.d;
          const vB = t.b.n / t.b.d;
          const correct = Math.abs(vA - vB) < 1e-9 ? '=' : (vA > vB ? '>' : '<');
          if (sign === correct) {
            state.quizScore += 10;
            state.quizStreak += 1;
            state.quizFeedback = { ok: true, text: `Tebrikler! ${t.a.n}/${t.a.d} ${correct} ${t.b.n}/${t.b.d} 🎉` };
            burstConfetti();
          } else {
            state.quizStreak = 0;
            state.quizFeedback = { ok: false, text: `Doğrusu: ${t.a.n}/${t.a.d} ${correct} ${t.b.n}/${t.b.d}` };
          }
          render();
        });
      });
    }

    render();

    return {
      onLevelChange(nextLevel) {
        level = nextLevel;
        state.showDecimal = getCfg().showDecimalDefault;
        state.expDen = clamp(state.expDen, 2, getCfg().maxDen);
        if (state.mode === 'quiz') createQuizTask();
        render();
      },
      unmount() {
        container.innerHTML = '';
      }
    };
  }

  if (window.TeachingTools && typeof window.TeachingTools.register === 'function') {
    window.TeachingTools.register({
      id: 'fractions-workshop',
      title: 'Kesirler Atölyesi',
      subject: 'Matematik',
      emoji: '🍕',
      icon: 'pie-chart',
      gradient: 'linear-gradient(135deg, #f59e0b, #ea580c)',
      levels: {
        primary: '3-4. Sınıf',
        middle: '5-8. Sınıf'
      },
      descriptions: {
        primary: 'Pizza, çikolata ve geometrik modellerle birim kesir, denk kesir, kesir türleri, karşılaştırma, işlem ve tahta etkinlikleri.',
        middle: 'Ondalık/yüzde karşılıkları, genişletme-sadeleştirme, ortak payda animasyonları, sayı doğrusu ve etkileşimli etkinlikler.'
      },
      mount: mountFractions
    });
  }
})();
