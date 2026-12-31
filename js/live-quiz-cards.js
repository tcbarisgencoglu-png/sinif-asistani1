/**
 * Sınıf Asistanı — Kartlı Canlı Quiz (Wayground Modu) İşaretçi & Çoklu Kamera Tarayıcı
 * Mevcut kilitli OMR/ArUco motorundan tamamen bağımsızdır.
 *
 * 6x6 Siyah Çerçeveli Yönelimli Matris:
 * - Dış halka: Tamamen siyah (20 hücre) + beyaz sessiz bölge
 * - İç 4x4 (16 hücre):
 *   - 4 köşe hücresi yönelim belirtecidir (0° A üstte iken yalnızca Sol-Üst = 1, diğer 3 köşe = 0).
 *   - Kalan 12 hücre: 8-bit Kart ID (1..255) + 4-bit doğrulama (checksum).
 * - Tek kamera karesinde birden fazla öğrenci kartını ve A/B/C/D yönelimini aynı anda okur.
 */
(function (window) {
  'use strict';

  // İç 4x4 koordinatları (köşeler hariç 12 veri hücresi: 8 bit ID + 4 bit checksum)
  const DATA_CELLS = [
    [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2], [1, 3],
    [2, 0], [2, 1], [2, 2], [2, 3],
    [3, 1], [3, 2]
  ];

  function computeChecksum(cardId) {
    const id = cardId & 0xFF;
    return ((id ^ (id >> 4)) * 11 + 3) & 0x0F;
  }

  /**
   * 1..255 arası kart ID'si için 6x6 matris üretir (1 = siyah, 0 = beyaz).
   */
  function buildCardMatrix(cardId) {
    const id = Math.max(1, Math.min(255, parseInt(cardId, 10) || 1));
    const chk = computeChecksum(id);
    const payload12 = (id << 4) | chk; // 12 bit

    const inner = [
      [1, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ];

    for (let i = 0; i < 12; i++) {
      const bit = (payload12 >> (11 - i)) & 1;
      const [r, c] = DATA_CELLS[i];
      inner[r][c] = bit;
    }

    const grid = [];
    for (let r = 0; r < 6; r++) {
      const row = [];
      for (let c = 0; c < 6; c++) {
        if (r === 0 || r === 5 || c === 0 || c === 5) {
          row.push(1);
        } else {
          row.push(inner[r - 1][c - 1]);
        }
      }
      grid.push(row);
    }
    return grid;
  }

  /**
   * Kart ortası için net SVG işaretçi üretir.
   */
  function generateQuizMarkerSVG(cardId, size = 140) {
    const grid = buildCardMatrix(cardId);
    const cell = 10;
    const pad = 3;
    const total = 6 * cell + pad * 2;
    let rects = `<rect x="0" y="0" width="${total}" height="${total}" fill="#ffffff"/>`;

    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        if (grid[r][c] === 1) {
          rects += `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="#000000"/>`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges" style="display:block;">${rects}</svg>`;
  }

  /**
   * Yazdırılabilir tam kart HTML'i (4 kenarda A, B, C, D harfleri + ortada matris + kart numarası/adı).
   * Öğrenci hangi harfi seçtiyse o harf EN ÜSTTE olacak şekilde kartı döndürür.
   */
  function generatePrintableQuizCardHTML(cardId, labelText = '') {
    const svg = generateQuizMarkerSVG(cardId, 420);
    const safeLabel = String(labelText || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `
      <div class="lq-print-card">
        <div class="lq-edge lq-edge-top">A</div>
        <div class="lq-edge lq-edge-right">B</div>
        <div class="lq-edge lq-edge-bottom">C</div>
        <div class="lq-edge lq-edge-left">D</div>
        <div class="lq-card-id-vertical">#${cardId}${safeLabel ? ' • ' + safeLabel : ''}</div>
        <div class="lq-card-center">
          <div class="lq-card-svg-wrap">${svg}</div>
        </div>
      </div>
    `;
  }

  /**
   * 4x4 iç matrisi saat yönünde 90 derece `times` kez döndürür.
   */
  function rotateInner4x4CW(inner, times) {
    let cur = inner.map(row => row.slice());
    const t = ((times % 4) + 4) % 4;
    for (let k = 0; k < t; k++) {
      const next = [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          next[c][3 - r] = cur[r][c];
        }
      }
      cur = next;
    }
    return cur;
  }

  /**
   * Kamera karesindeki (RGBA ImageData) tüm geçerli Quiz kartlarını ve A/B/C/D yönelimlerini okur.
   * @param {ImageData} imageData
   * @param {Set<number>|null} validCardIds
   * @returns {Array<{cardId:number, answer:'A'|'B'|'C'|'D', centerX:number, centerY:number, box:object}>}
   */
  function scanCardsInImageData(imageData, validCardIds = null) {
    if (!imageData || !imageData.data) return [];
    const w = imageData.width;
    const h = imageData.height;
    const data = imageData.data;
    const total = w * h;
    if (w < 60 || h < 60) return [];

    // 1. Gri tonlama
    const gray = new Uint8Array(total);
    for (let i = 0, p = 0; i < total; i++, p += 4) {
      gray[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
    }

    // 2. İntegral görüntü ile hızlı adaptif eşikleme (pencere yarıçapı = ~14px)
    const integral = new Int32Array(total);
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        rowSum += gray[rowOff + x];
        integral[rowOff + x] = (y > 0 ? integral[rowOff - w + x] : 0) + rowSum;
      }
    }

    const bin = new Uint8Array(total);
    const rad = Math.max(10, Math.min(22, Math.round(Math.min(w, h) * 0.032)));
    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - rad);
      const y2 = Math.min(h - 1, y + rad);
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - rad);
        const x2 = Math.min(w - 1, x + rad);
        const area = (x2 - x1 + 1) * (y2 - y1 + 1);
        const sum = integral[y2 * w + x2]
          - (y1 > 0 ? integral[(y1 - 1) * w + x2] : 0)
          - (x1 > 0 ? integral[y2 * w + (x1 - 1)] : 0)
          + (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * w + (x1 - 1)] : 0);
        // Piksel yerel ortalamanın %88'inden koyu ise siyah (1)
        bin[rowOff + x] = (gray[rowOff + x] * area < sum * 0.88) ? 1 : 0;
      }
    }

    // 3. Bağlı bileşenler (Connected Components) ile aday koyu çerçeveleri bul
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    const results = [];
    const seenIds = new Set();

    const minBox = 18;
    const maxBoxW = Math.round(w * 0.85);
    const maxBoxH = Math.round(h * 0.85);

    for (let startIdx = 0; startIdx < total; startIdx++) {
      if (bin[startIdx] !== 1 || visited[startIdx]) continue;

      let qHead = 0;
      let qTail = 0;
      queue[qTail++] = startIdx;
      visited[startIdx] = 1;

      let minX = w, minY = h, maxX = 0, maxY = 0;
      let tlVal = 1e9, trVal = -1e9, brVal = -1e9, blVal = 1e9;
      let tlX = 0, tlY = 0, trX = 0, trY = 0, brX = 0, brY = 0, blX = 0, blY = 0;
      let pixCount = 0;

      while (qHead < qTail) {
        const idx = queue[qHead++];
        const y = (idx / w) | 0;
        const x = idx - y * w;
        pixCount++;

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        const sumXY = x + y;
        const diffXY = x - y;
        if (sumXY < tlVal) { tlVal = sumXY; tlX = x; tlY = y; }
        if (diffXY > trVal) { trVal = diffXY; trX = x; trY = y; }
        if (sumXY > brVal) { brVal = sumXY; brX = x; brY = y; }
        if (diffXY < blVal) { blVal = diffXY; blX = x; blY = y; }

        // 4-komşuluk
        if (x > 0) {
          const n = idx - 1;
          if (bin[n] === 1 && !visited[n]) { visited[n] = 1; queue[qTail++] = n; }
        }
        if (x + 1 < w) {
          const n = idx + 1;
          if (bin[n] === 1 && !visited[n]) { visited[n] = 1; queue[qTail++] = n; }
        }
        if (y > 0) {
          const n = idx - w;
          if (bin[n] === 1 && !visited[n]) { visited[n] = 1; queue[qTail++] = n; }
        }
        if (y + 1 < h) {
          const n = idx + w;
          if (bin[n] === 1 && !visited[n]) { visited[n] = 1; queue[qTail++] = n; }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (bw < minBox || bh < minBox || bw > maxBoxW || bh > maxBoxH) continue;
      const aspect = bw / bh;
      if (aspect < 0.55 || aspect > 1.8) continue;
      const area = bw * bh;
      // Dolu kare değil, ortasında beyazlık olan çerçeve olmalı
      if (pixCount < area * 0.25 || pixCount > area * 0.92) continue;

      // 4 köşe kullanarak 6x6 ızgarayı bilineer örnekle
      const sampled = sampleGrid6x6(gray, w, h, tlX, tlY, trX, trY, brX, brY, blX, blY);
      if (!sampled) continue;

      if (validCardIds && !validCardIds.has(sampled.cardId)) continue;
      if (seenIds.has(sampled.cardId)) continue;
      seenIds.add(sampled.cardId);

      results.push({
        cardId: sampled.cardId,
        answer: sampled.answer,
        centerX: (minX + maxX) / 2,
        centerY: (minY + maxY) / 2,
        box: { minX, minY, maxX, maxY }
      });
    }

    return results;
  }

  function sampleCellMean(gray, w, h, tlX, tlY, trX, trY, brX, brY, blX, blY, r, c) {
    // Hücrenin orta %40'lık bölgesinden 3x3 örnek al
    let sum = 0;
    let cnt = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const v = (r + 0.5 + dy * 0.16) / 6;
      for (let dx = -1; dx <= 1; dx++) {
        const u = (c + 0.5 + dx * 0.16) / 6;
        const topX = tlX + (trX - tlX) * u;
        const topY = tlY + (trY - tlY) * u;
        const botX = blX + (brX - blX) * u;
        const botY = blY + (brY - blY) * u;
        const px = Math.round(topX + (botX - topX) * v);
        const py = Math.round(topY + (botY - topY) * v);
        if (px >= 0 && px < w && py >= 0 && py < h) {
          sum += gray[py * w + px];
          cnt++;
        }
      }
    }
    return cnt > 0 ? (sum / cnt) : 255;
  }

  function sampleGrid6x6(gray, w, h, tlX, tlY, trX, trY, brX, brY, blX, blY) {
    const means = [];
    let borderSum = 0;
    let borderCount = 0;
    let innerMin = 255;
    let innerMax = 0;

    for (let r = 0; r < 6; r++) {
      const row = [];
      for (let c = 0; c < 6; c++) {
        const m = sampleCellMean(gray, w, h, tlX, tlY, trX, trY, brX, brY, blX, blY, r, c);
        row.push(m);
        if (r === 0 || r === 5 || c === 0 || c === 5) {
          borderSum += m;
          borderCount++;
        } else {
          if (m < innerMin) innerMin = m;
          if (m > innerMax) innerMax = m;
        }
      }
      means.push(row);
    }

    const borderAvg = borderSum / borderCount;
    // İçeride hem beyaz hem siyah kontrast olmalı
    if (innerMax - borderAvg < 28) return null;
    const threshold = (borderAvg + innerMax) * 0.5;

    // Dış halka kontrolü (en az 17/20 hücre koyu olmalı)
    let darkBorder = 0;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        if (r === 0 || r === 5 || c === 0 || c === 5) {
          if (means[r][c] < threshold) darkBorder++;
        }
      }
    }
    if (darkBorder < 17) return null;

    // İç 4x4 bitlerini çıkar
    const inner = [];
    for (let r = 0; r < 4; r++) {
      const row = [];
      for (let c = 0; c < 4; c++) {
        row.push(means[r + 1][c + 1] < threshold ? 1 : 0);
      }
      inner.push(row);
    }

    // 4 iç köşeden yönelim tespiti:
    // (0,0)=A, (3,0)=B, (3,3)=C, (0,3)=D
    const cTL = inner[0][0];
    const cBL = inner[3][0];
    const cBR = inner[3][3];
    const cTR = inner[0][3];
    const cornerSum = cTL + cBL + cBR + cTR;
    if (cornerSum !== 1) return null;

    let answer = 'A';
    let rotateCW = 0;
    if (cTL === 1) { answer = 'A'; rotateCW = 0; }
    else if (cBL === 1) { answer = 'B'; rotateCW = 1; }
    else if (cBR === 1) { answer = 'C'; rotateCW = 2; }
    else if (cTR === 1) { answer = 'D'; rotateCW = 3; }

    const canonical = rotateInner4x4CW(inner, rotateCW);
    let payload12 = 0;
    for (let i = 0; i < 12; i++) {
      const [r, c] = DATA_CELLS[i];
      payload12 = (payload12 << 1) | (canonical[r][c] & 1);
    }

    const cardId = (payload12 >> 4) & 0xFF;
    const chk = payload12 & 0x0F;
    if (cardId < 1 || computeChecksum(cardId) !== chk) return null;

    return { cardId, answer };
  }

  window.LiveQuizCards = {
    buildCardMatrix,
    generateQuizMarkerSVG,
    generatePrintableQuizCardHTML,
    scanCardsInImageData
  };
})(window);
