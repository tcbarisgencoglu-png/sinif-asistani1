/**
 * Sınıf Asistanı — Geometrik Cisimler & Şekiller Atölyesi
 * İlkokul (1-4. Sınıf) ve Ortaokul (5-8. Sınıf) kademelerine uyumlu:
 * 3B döndürülebilir cisimler, yüz/ayrıt/köşe vurgulama, 2B şekiller, açınımlar ve etkinlikler.
 */
(function () {
  'use strict';

  const SOLIDS = [
    {
      id: 'cube', name: 'Küp', emoji: '🎲', faces: 6, edges: 12, vertices: 8,
      baseInfo: '6 eş karesel yüz',
      euler: true,
      hasNet: true,
      dims: [{ key: 'a', label: 'Ayrıt (a)', min: 2, max: 10, val: 4 }],
      calc(d) { return { area: 6 * d.a * d.a, vol: d.a * d.a * d.a, areaFormula: '6·a²', volFormula: 'a³' }; }
    },
    {
      id: 'rectPrism', name: 'Dikdörtgenler Prizması', emoji: '📦', faces: 6, edges: 12, vertices: 8,
      baseInfo: '6 dikdörtgensel yüz',
      euler: true,
      hasNet: true,
      dims: [
        { key: 'a', label: 'En (a)', min: 2, max: 10, val: 5 },
        { key: 'b', label: 'Boy (b)', min: 2, max: 10, val: 3 },
        { key: 'h', label: 'Yükseklik (h)', min: 2, max: 10, val: 4 }
      ],
      calc(d) { return { area: 2 * (d.a * d.b + d.a * d.h + d.b * d.h), vol: d.a * d.b * d.h, areaFormula: '2·(ab + ah + bh)', volFormula: 'a·b·h' }; }
    },
    {
      id: 'triPrism', name: 'Üçgen Prizma', emoji: '⛺', faces: 5, edges: 9, vertices: 6,
      baseInfo: '2 üçgensel + 3 dikdörtgensel yüz',
      euler: true,
      hasNet: true,
      dims: [
        { key: 'a', label: 'Taban (a)', min: 2, max: 10, val: 4 },
        { key: 'h', label: 'Yükseklik (h)', min: 2, max: 10, val: 5 }
      ],
      calc(d) {
        const triArea = (Math.sqrt(3) / 4) * d.a * d.a;
        return {
          area: Math.round((2 * triArea + 3 * d.a * d.h) * 10) / 10,
          vol: Math.round((triArea * d.h) * 10) / 10,
          areaFormula: '2·Taban + 3·a·h',
          volFormula: 'Taban Alanı · h'
        };
      }
    },
    {
      id: 'sqPyramid', name: 'Kare Piramit', emoji: '🔺', faces: 5, edges: 8, vertices: 5,
      baseInfo: '1 karesel + 4 üçgensel yüz',
      euler: true,
      hasNet: true,
      dims: [
        { key: 'a', label: 'Taban (a)', min: 2, max: 10, val: 4 },
        { key: 'h', label: 'Yükseklik (h)', min: 2, max: 10, val: 5 }
      ],
      calc(d) {
        const slant = Math.sqrt((d.a / 2) ** 2 + d.h ** 2);
        return {
          area: Math.round((d.a * d.a + 2 * d.a * slant) * 10) / 10,
          vol: Math.round(((d.a * d.a * d.h) / 3) * 10) / 10,
          areaFormula: 'a² + 2·a·y',
          volFormula: '(a²·h) / 3'
        };
      }
    },
    {
      id: 'cylinder', name: 'Silindir', emoji: '🥫', faces: 3, edges: 2, vertices: 0,
      baseInfo: '2 dairesel taban + 1 eğri yan yüz',
      euler: false,
      hasNet: true,
      dims: [
        { key: 'r', label: 'Yarıçap (r)', min: 1, max: 8, val: 3 },
        { key: 'h', label: 'Yükseklik (h)', min: 2, max: 10, val: 5 }
      ],
      calc(d) {
        return {
          area: Math.round((2 * Math.PI * d.r * (d.r + d.h)) * 10) / 10,
          vol: Math.round((Math.PI * d.r * d.r * d.h) * 10) / 10,
          areaFormula: '2πr(r + h)',
          volFormula: 'πr²h'
        };
      }
    },
    {
      id: 'cone', name: 'Koni', emoji: '🍦', faces: 2, edges: 1, vertices: 1,
      baseInfo: '1 dairesel taban + 1 eğri yan yüz (tepe noktası)',
      euler: false,
      hasNet: true,
      dims: [
        { key: 'r', label: 'Yarıçap (r)', min: 1, max: 8, val: 3 },
        { key: 'h', label: 'Yükseklik (h)', min: 2, max: 10, val: 6 }
      ],
      calc(d) {
        const l = Math.sqrt(d.r * d.r + d.h * d.h);
        return {
          area: Math.round((Math.PI * d.r * (d.r + l)) * 10) / 10,
          vol: Math.round(((Math.PI * d.r * d.r * d.h) / 3) * 10) / 10,
          areaFormula: 'πr(r + l)',
          volFormula: '(πr²h) / 3'
        };
      }
    },
    {
      id: 'sphere', name: 'Küre', emoji: '⚽', faces: 1, edges: 0, vertices: 0,
      baseInfo: 'Tek bir eğri yüzey (köşe ve ayrıt yok)',
      euler: false,
      hasNet: false,
      dims: [{ key: 'r', label: 'Yarıçap (r)', min: 1, max: 8, val: 4 }],
      calc(d) {
        return {
          area: Math.round((4 * Math.PI * d.r * d.r) * 10) / 10,
          vol: Math.round(((4 / 3) * Math.PI * d.r * d.r * d.r) * 10) / 10,
          areaFormula: '4πr²',
          volFormula: '(4/3)πr³'
        };
      }
    }
  ];

  const SHAPES_2D = [
    {
      id: 'triangle', name: 'Eşkenar Üçgen', sides: 3, corners: 3, angleSum: 180, eachAngle: 60, diagonals: 0,
      dims: [{ key: 'a', label: 'Kenar (a)', min: 2, max: 12, val: 6 }],
      calc(d) {
        const h = (Math.sqrt(3) / 2) * d.a;
        return { perim: 3 * d.a, area: Math.round((0.5 * d.a * h) * 10) / 10, perimF: '3·a', areaF: '(a·h) / 2' };
      }
    },
    {
      id: 'square', name: 'Kare', sides: 4, corners: 4, angleSum: 360, eachAngle: 90, diagonals: 2,
      dims: [{ key: 'a', label: 'Kenar (a)', min: 2, max: 12, val: 6 }],
      calc(d) { return { perim: 4 * d.a, area: d.a * d.a, perimF: '4·a', areaF: 'a²' }; }
    },
    {
      id: 'rect', name: 'Dikdörtgen', sides: 4, corners: 4, angleSum: 360, eachAngle: 90, diagonals: 2,
      dims: [
        { key: 'a', label: 'Uzun Kenar (a)', min: 3, max: 12, val: 8 },
        { key: 'b', label: 'Kısa Kenar (b)', min: 2, max: 10, val: 5 }
      ],
      calc(d) { return { perim: 2 * (d.a + d.b), area: d.a * d.b, perimF: '2·(a + b)', areaF: 'a·b' }; }
    },
    {
      id: 'parallelogram', name: 'Paralelkenar', sides: 4, corners: 4, angleSum: 360, eachAngle: null, diagonals: 2,
      dims: [
        { key: 'a', label: 'Taban (a)', min: 3, max: 12, val: 8 },
        { key: 'b', label: 'Yan Kenar (b)', min: 2, max: 10, val: 5 },
        { key: 'h', label: 'Yükseklik (h)', min: 2, max: 9, val: 4 }
      ],
      calc(d) { return { perim: 2 * (d.a + d.b), area: d.a * d.h, perimF: '2·(a + b)', areaF: 'a·h' }; }
    },
    {
      id: 'pentagon', name: 'Düzgün Beşgen', sides: 5, corners: 5, angleSum: 540, eachAngle: 108, diagonals: 5,
      dims: [{ key: 'a', label: 'Kenar (a)', min: 2, max: 10, val: 5 }],
      calc(d) {
        const area = (5 * d.a * d.a) / (4 * Math.tan(Math.PI / 5));
        return { perim: 5 * d.a, area: Math.round(area * 10) / 10, perimF: '5·a', areaF: '5·a·r / 2' };
      }
    },
    {
      id: 'hexagon', name: 'Düzgün Altıgen', sides: 6, corners: 6, angleSum: 720, eachAngle: 120, diagonals: 9,
      dims: [{ key: 'a', label: 'Kenar (a)', min: 2, max: 10, val: 5 }],
      calc(d) {
        const area = ((3 * Math.sqrt(3)) / 2) * d.a * d.a;
        return { perim: 6 * d.a, area: Math.round(area * 10) / 10, perimF: '6·a', areaF: '6·(Eşkenar Üçgen)' };
      }
    },
    {
      id: 'circle', name: 'Daire', sides: 0, corners: 0, angleSum: 360, eachAngle: null, diagonals: 0,
      dims: [{ key: 'r', label: 'Yarıçap (r)', min: 1, max: 10, val: 4 }],
      calc(d) {
        return {
          perim: Math.round(2 * Math.PI * d.r * 10) / 10,
          area: Math.round(Math.PI * d.r * d.r * 10) / 10,
          perimF: '2·π·r',
          areaF: 'π·r²'
        };
      }
    }
  ];

  /* ---------------- 3B Projeksiyon Yardımcıları ---------------- */

  function rotPoint(p, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy - p[2] * sy;
    const z1 = p[0] * sy + p[2] * cy;
    const y2 = p[1] * cp - z1 * sp;
    const z2 = p[1] * sp + z1 * cp;
    return [x1, y2, z2];
  }

  function project(p, cx, cy, scale) {
    const dist = 5.2;
    const f = dist / (dist - p[2] * 0.48);
    return [cx + p[0] * scale * f, cy + p[1] * scale * f, p[2]];
  }

  function renderPoly3D({ verts, faces, edges, yaw, pitch, highlight = 'faces', size = 290, scale = 58 }) {
    const cx = 140, cy = 140;
    const rVerts = verts.map(v => rotPoint(v, yaw, pitch));
    const pVerts = rVerts.map(v => project(v, cx, cy, scale));

    const palette = ['#818cf8', '#6366f1', '#4f46e5', '#a5b4fc', '#38bdf8', '#0ea5e9'];
    const faceItems = faces.map((idxList, fi) => {
      const avgZ = idxList.reduce((s, idx) => s + rVerts[idx][2], 0) / idxList.length;
      const pts = idxList.map(i => `${pVerts[i][0].toFixed(1)},${pVerts[i][1].toFixed(1)}`).join(' ');
      return { fi, avgZ, pts };
    }).sort((a, b) => a.avgZ - b.avgZ);

    const faceOpacity = highlight === 'faces' ? 0.72 : 0.24;
    const faceStroke = highlight === 'edges' ? '#f59e0b' : '#1e293b';
    const edgeW = highlight === 'edges' ? 4 : 2.1;

    const facesSVG = faceItems.map(f => `
      <polygon points="${f.pts}" fill="${palette[f.fi % palette.length]}" fill-opacity="${faceOpacity}"
        stroke="${highlight === 'edges' ? 'none' : '#312e81'}" stroke-width="1.2" stroke-linejoin="round"/>
    `).join('');

    const edgesSVG = edges.map(([i, j]) => `
      <line x1="${pVerts[i][0].toFixed(1)}" y1="${pVerts[i][1].toFixed(1)}"
        x2="${pVerts[j][0].toFixed(1)}" y2="${pVerts[j][1].toFixed(1)}"
        stroke="${faceStroke}" stroke-width="${edgeW}" stroke-linecap="round"/>
    `).join('');

    const vertsSVG = highlight === 'vertices' ? pVerts.map(p => `
      <circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="7" fill="#ef4444" stroke="#fff" stroke-width="2.2"/>
    `).join('') : '';

    return `
      <svg class="geo-3d-svg" id="geo-3d-canvas" viewBox="0 0 280 280" width="${size}" height="${size}">
        ${facesSVG}
        ${edgesSVG}
        ${vertsSVG}
      </svg>
    `;
  }

  function renderSolid3D(solidId, yaw, pitch, highlight, dims, size = 290) {
    if (solidId === 'cube') {
      const s = 1;
      const verts = [[-s,-s,-s],[s,-s,-s],[s,s,-s],[-s,s,-s],[-s,-s,s],[s,-s,s],[s,s,s],[-s,s,s]];
      const faces = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[0,3,7,4],[1,2,6,5]];
      const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
      return renderPoly3D({ verts, faces, edges, yaw, pitch, highlight, size, scale: 56 });
    }
    if (solidId === 'rectPrism') {
      const sx = 1.25, sy = 0.85, sz = 0.72;
      const verts = [[-sx,-sy,-sz],[sx,-sy,-sz],[sx,sy,-sz],[-sx,sy,-sz],[-sx,-sy,sz],[sx,-sy,sz],[sx,sy,sz],[-sx,sy,sz]];
      const faces = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[0,3,7,4],[1,2,6,5]];
      const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
      return renderPoly3D({ verts, faces, edges, yaw, pitch, highlight, size, scale: 56 });
    }
    if (solidId === 'triPrism') {
      const verts = [[-1,0.85,-0.9],[1,0.85,-0.9],[0,-0.85,-0.9],[-1,0.85,0.9],[1,0.85,0.9],[0,-0.85,0.9]];
      const faces = [[0,1,2],[3,4,5],[0,1,4,3],[1,2,5,4],[2,0,3,5]];
      const edges = [[0,1],[1,2],[2,0],[3,4],[4,5],[5,3],[0,3],[1,4],[2,5]];
      return renderPoly3D({ verts, faces, edges, yaw, pitch, highlight, size, scale: 62 });
    }
    if (solidId === 'sqPyramid') {
      const verts = [[-1.05,0.9,-1.05],[1.05,0.9,-1.05],[1.05,0.9,1.05],[-1.05,0.9,1.05],[0,-1.15,0]];
      const faces = [[0,1,2,3],[0,1,4],[1,2,4],[2,3,4],[3,0,4]];
      const edges = [[0,1],[1,2],[2,3],[3,0],[0,4],[1,4],[2,4],[3,4]];
      return renderPoly3D({ verts, faces, edges, yaw, pitch, highlight, size, scale: 62 });
    }
    if (solidId === 'cylinder') {
      const edgeStroke = highlight === 'edges' ? '#f59e0b' : '#1e293b';
      const eW = highlight === 'edges' ? 4 : 2.2;
      return `
        <svg class="geo-3d-svg" id="geo-3d-canvas" viewBox="0 0 280 280" width="${size}" height="${size}">
          <defs>
            <linearGradient id="geo-cyl-g" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#4f46e5"/>
              <stop offset="42%" stop-color="#a5b4fc"/>
              <stop offset="100%" stop-color="#3730a3"/>
            </linearGradient>
          </defs>
          <path d="M 75 72 L 75 204 A 65 24 0 0 0 205 204 L 205 72 Z" fill="url(#geo-cyl-g)" fill-opacity="${highlight === 'faces' ? 0.9 : 0.42}" stroke="${edgeStroke}" stroke-width="${eW}"/>
          <ellipse cx="140" cy="72" rx="65" ry="24" fill="#818cf8" fill-opacity="${highlight === 'faces' ? 0.95 : 0.45}" stroke="${edgeStroke}" stroke-width="${eW}"/>
          <path d="M 75 204 A 65 24 0 0 1 205 204" fill="none" stroke="${edgeStroke}" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.6"/>
        </svg>
      `;
    }
    if (solidId === 'cone') {
      const edgeStroke = highlight === 'edges' ? '#f59e0b' : '#1e293b';
      const eW = highlight === 'edges' ? 4 : 2.2;
      return `
        <svg class="geo-3d-svg" id="geo-3d-canvas" viewBox="0 0 280 280" width="${size}" height="${size}">
          <defs>
            <linearGradient id="geo-cone-g" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#0284c7"/>
              <stop offset="45%" stop-color="#7dd3fc"/>
              <stop offset="100%" stop-color="#0369a1"/>
            </linearGradient>
          </defs>
          <path d="M 140 42 L 72 206 A 68 24 0 0 0 208 206 Z" fill="url(#geo-cone-g)" fill-opacity="${highlight === 'faces' ? 0.92 : 0.45}" stroke="${edgeStroke}" stroke-width="${eW}" stroke-linejoin="round"/>
          <path d="M 72 206 A 68 24 0 0 1 208 206" fill="none" stroke="${edgeStroke}" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.65"/>
          <ellipse cx="140" cy="206" rx="68" ry="24" fill="#38bdf8" fill-opacity="0.25" stroke="${edgeStroke}" stroke-width="${eW}"/>
          ${highlight === 'vertices' ? `<circle cx="140" cy="42" r="8" fill="#ef4444" stroke="#fff" stroke-width="2.5"/>` : ''}
        </svg>
      `;
    }
    // Sphere
    return `
      <svg class="geo-3d-svg" id="geo-3d-canvas" viewBox="0 0 280 280" width="${size}" height="${size}">
        <defs>
          <radialGradient id="geo-sph-g" cx="35%" cy="32%" r="65%">
            <stop offset="0%" stop-color="#bae6fd"/>
            <stop offset="45%" stop-color="#6366f1"/>
            <stop offset="100%" stop-color="#312e81"/>
          </radialGradient>
        </defs>
        <circle cx="140" cy="140" r="92" fill="url(#geo-sph-g)" fill-opacity="${highlight === 'faces' ? 0.95 : 0.45}" stroke="#1e293b" stroke-width="2"/>
        <ellipse cx="140" cy="140" rx="92" ry="28" fill="none" stroke="#fff" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.65"/>
        <ellipse cx="140" cy="140" rx="28" ry="92" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.45"/>
      </svg>
    `;
  }

  function renderNetSVG(solidId, size = 250) {
    const face = (x, y, w, h, c = '#a5b4fc') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#312e81" stroke-width="2" rx="2"/>`;
    if (solidId === 'cube') {
      return `
        <svg viewBox="0 0 220 260" width="${size}" height="${size}">
          ${face(80, 20, 56, 56, '#818cf8')}
          ${face(24, 76, 56, 56, '#a5b4fc')}
          ${face(80, 76, 56, 56, '#6366f1')}
          ${face(136, 76, 56, 56, '#a5b4fc')}
          ${face(80, 132, 56, 56, '#818cf8')}
          ${face(80, 188, 56, 56, '#c7d2fe')}
        </svg>
      `;
    }
    if (solidId === 'rectPrism') {
      return `
        <svg viewBox="0 0 260 220" width="${size}" height="${size}">
          ${face(86, 18, 80, 48, '#818cf8')}
          ${face(38, 66, 48, 88, '#a5b4fc')}
          ${face(86, 66, 80, 88, '#6366f1')}
          ${face(166, 66, 48, 88, '#a5b4fc')}
          ${face(86, 154, 80, 48, '#818cf8')}
          ${face(214, 66, 36, 88, '#c7d2fe')}
        </svg>
      `;
    }
    if (solidId === 'triPrism') {
      return `
        <svg viewBox="0 0 240 210" width="${size}" height="${size}">
          <polygon points="90,54 150,54 120,12" fill="#818cf8" stroke="#312e81" stroke-width="2"/>
          ${face(30, 54, 60, 96, '#a5b4fc')}
          ${face(90, 54, 60, 96, '#6366f1')}
          ${face(150, 54, 60, 96, '#a5b4fc')}
          <polygon points="90,150 150,150 120,192" fill="#818cf8" stroke="#312e81" stroke-width="2"/>
        </svg>
      `;
    }
    if (solidId === 'sqPyramid') {
      return `
        <svg viewBox="0 0 240 240" width="${size}" height="${size}">
          ${face(85, 85, 70, 70, '#6366f1')}
          <polygon points="85,85 155,85 120,18" fill="#a5b4fc" stroke="#312e81" stroke-width="2"/>
          <polygon points="85,155 155,155 120,222" fill="#a5b4fc" stroke="#312e81" stroke-width="2"/>
          <polygon points="85,85 85,155 18,120" fill="#818cf8" stroke="#312e81" stroke-width="2"/>
          <polygon points="155,85 155,155 222,120" fill="#818cf8" stroke="#312e81" stroke-width="2"/>
        </svg>
      `;
    }
    if (solidId === 'cylinder') {
      return `
        <svg viewBox="0 0 260 210" width="${size}" height="${size}">
          <circle cx="130" cy="40" r="28" fill="#818cf8" stroke="#312e81" stroke-width="2"/>
          ${face(30, 68, 200, 74, '#6366f1')}
          <circle cx="130" cy="170" r="28" fill="#818cf8" stroke="#312e81" stroke-width="2"/>
        </svg>
      `;
    }
    if (solidId === 'cone') {
      return `
        <svg viewBox="0 0 240 230" width="${size}" height="${size}">
          <path d="M 120 120 L 42 52 A 104 104 0 0 1 198 52 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2"/>
          <circle cx="120" cy="168" r="46" fill="#0ea5e9" stroke="#0c4a6e" stroke-width="2"/>
        </svg>
      `;
    }
    return `<div class="fr-tip" style="padding:2rem;">Küre tek bir eğri yüzeyden oluştuğu için düzlemsel açınımı yoktur.</div>`;
  }

  function render2DShapeSVG(shapeId, showCorners, showDiags, showAngles) {
    const cx = 140, cy = 120;
    const stroke = '#312e81';
    const fill = 'rgba(99, 102, 241, 0.22)';

    if (shapeId === 'circle') {
      return `
        <svg viewBox="0 0 280 240" width="270" height="230" style="max-width:100%;height:auto;">
          <circle cx="${cx}" cy="${cy}" r="82" fill="${fill}" stroke="${stroke}" stroke-width="3.5"/>
          <line x1="${cx}" y1="${cy}" x2="${cx + 82}" y2="${cy}" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="5 3"/>
          <circle cx="${cx}" cy="${cy}" r="5" fill="#ef4444"/>
          <text x="${cx + 40}" y="${cy - 8}" text-anchor="middle" font-size="14" font-weight="900" fill="#ef4444">r</text>
        </svg>
      `;
    }

    let pts = [];
    if (shapeId === 'triangle') pts = [[140, 34], [52, 192], [228, 192]];
    else if (shapeId === 'square') pts = [[68, 48], [212, 48], [212, 192], [68, 192]];
    else if (shapeId === 'rect') pts = [[40, 62], [240, 62], [240, 178], [40, 178]];
    else if (shapeId === 'parallelogram') pts = [[82, 62], [242, 62], [198, 178], [38, 178]];
    else {
      const sides = shapeId === 'pentagon' ? 5 : 6;
      const r = 84;
      for (let i = 0; i < sides; i++) {
        const ang = (i * 2 * Math.PI) / sides - Math.PI / 2;
        pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
      }
    }

    const ptStr = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    let diagsSVG = '';
    if (showDiags && pts.length >= 4) {
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 2; j < pts.length; j++) {
          if (i === 0 && j === pts.length - 1) continue;
          diagsSVG += `<line x1="${pts[i][0].toFixed(1)}" y1="${pts[i][1].toFixed(1)}" x2="${pts[j][0].toFixed(1)}" y2="${pts[j][1].toFixed(1)}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 4"/>`;
        }
      }
    }
    const cornersSVG = showCorners ? pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="#ef4444" stroke="#fff" stroke-width="2"/>`).join('') : '';
    const angleLabel = showAngles ? (() => {
      const shape = SHAPES_2D.find(s => s.id === shapeId);
      if (!shape || !shape.eachAngle) return '';
      return `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="14" font-weight="900" fill="#0f172a">İç açı: ${shape.eachAngle}°</text>`;
    })() : '';

    return `
      <svg viewBox="0 0 280 240" width="270" height="230" style="max-width:100%;height:auto;">
        <polygon points="${ptStr}" fill="${fill}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        ${diagsSVG}
        ${cornersSVG}
        ${angleLabel}
      </svg>
    `;
  }

  function burstConfetti() {
    const wrap = document.createElement('div');
    wrap.className = 'fr-confetti-burst';
    const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9'];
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

  function mountGeometry(container, ctx) {
    let level = ctx.level || 'primary';
    let rotTimer = null;

    const state = {
      mode: '3d', // 3d | 2d | net | quiz
      solidId: 'cube',
      highlight: 'faces', // faces | edges | vertices
      yaw: 0.65,
      pitch: 0.45,
      autoRotate: false,
      showNetOverlay: false,
      solidDims: { a: 4, b: 3, h: 5, r: 3 },

      // 2D
      shapeId: 'square',
      showCorners: true,
      showDiags: false,
      showAngles: level === 'middle',
      shapeDims: { a: 6, b: 5, h: 4, r: 4 },

      // Quiz
      quizTask: null,
      quizFeedback: null,
      quizScore: 0,
      quizStreak: 0
    };

    function stopAutoRot() {
      if (rotTimer) {
        clearInterval(rotTimer);
        rotTimer = null;
      }
      state.autoRotate = false;
    }

    function toggleAutoRot() {
      if (state.autoRotate) {
        stopAutoRot();
        render();
      } else {
        stopAutoRot();
        state.autoRotate = true;
        rotTimer = setInterval(() => {
          state.yaw += 0.045;
          const svgWrap = container.querySelector('#geo-3d-wrap');
          if (svgWrap) {
            svgWrap.innerHTML = renderSolid3D(state.solidId, state.yaw, state.pitch, state.highlight, state.solidDims, 290);
            bind3DDrag();
          }
        }, 45);
        render();
      }
    }

    function createQuizTask() {
      state.quizFeedback = null;
      const roll = Math.random();
      if (roll < 0.5) {
        const solid = SOLIDS[Math.floor(Math.random() * SOLIDS.length)];
        const props = [
          { key: 'faces', q: `${solid.name} cisminin kaç yüzü vardır?`, ans: solid.faces },
          { key: 'edges', q: `${solid.name} cisminin kaç ayrıtı vardır?`, ans: solid.edges },
          { key: 'vertices', q: `${solid.name} cisminin kaç köşesi vardır?`, ans: solid.vertices }
        ];
        const pick = props[Math.floor(Math.random() * props.length)];
        const opts = [pick.ans];
        while (opts.length < 4) {
          const cand = Math.max(0, pick.ans + (Math.floor(Math.random() * 9) - 4));
          if (!opts.includes(cand)) opts.push(cand);
        }
        opts.sort((a, b) => a - b);
        state.quizTask = { kind: 'prop', solid, question: pick.q, answer: pick.ans, options: opts, picked: null };
      } else {
        const solid = SOLIDS[Math.floor(Math.random() * SOLIDS.length)];
        const opts = [solid];
        while (opts.length < 4) {
          const cand = SOLIDS[Math.floor(Math.random() * SOLIDS.length)];
          if (!opts.some(o => o.id === cand.id)) opts.push(cand);
        }
        opts.sort(() => Math.random() - 0.5);
        state.quizTask = { kind: 'name', solid, options: opts, picked: null };
      }
    }

    function renderModeBar() {
      const modes = [
        { id: '3d', label: '3B Cisimler', icon: 'box' },
        { id: '2d', label: '2B Şekiller', icon: 'hexagon' },
        { id: 'net', label: 'Açınımlar (Net)', icon: 'layers' },
        { id: 'quiz', label: 'Hızlı Etkinlik', icon: 'trophy' }
      ];
      return `
        <div class="fr-mode-bar">
          ${modes.map(m => `
            <button type="button" class="fr-mode-btn ${state.mode === m.id ? 'active' : ''}" data-geo-mode="${m.id}">
              <i data-lucide="${m.icon}" style="width:16px;height:16px;"></i>
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    function render3D() {
      const solid = SOLIDS.find(s => s.id === state.solidId) || SOLIDS[0];
      const metrics = solid.calc(state.solidDims);

      return `
        <div class="geo-stage">
          <div class="geo-shape-strip">
            ${SOLIDS.map(s => `
              <button type="button" class="geo-chip ${state.solidId === s.id ? 'active' : ''}" data-geo-solid="${s.id}">
                <span>${s.emoji}</span> ${s.name}
              </button>
            `).join('')}
          </div>

          <div class="geo-main-grid">
            <div class="geo-canvas-card">
              <div id="geo-3d-wrap">
                ${renderSolid3D(solid.id, state.yaw, state.pitch, state.highlight, state.solidDims, 290)}
              </div>
              <div class="fr-action-bar">
                <button type="button" class="tt-tool-btn ${state.autoRotate ? 'tt-btn-success' : 'tt-btn-primary'}" data-geo-action="toggle-rot">
                  <i data-lucide="${state.autoRotate ? 'pause' : 'rotate-3d'}" style="width:15px;height:15px;"></i>
                  ${state.autoRotate ? 'Döndürmeyi Durdur' : 'Otomatik Döndür'}
                </button>
                <button type="button" class="tt-tool-btn" data-geo-action="go-net">
                  <i data-lucide="layers" style="width:15px;height:15px;"></i> Açınımını Gör
                </button>
              </div>
              <div class="fr-tip">Çok yüzlü cisimleri parmağınızla veya fareyle sürükleyerek her açıdan inceleyebilirsiniz.</div>
            </div>

            <div class="fr-control-card">
              <h4 style="margin:0;font-size:1.15rem;font-weight:900;color:var(--text-primary);">${solid.emoji} ${solid.name}</h4>
              <div style="font-size:0.83rem;color:var(--text-muted);font-weight:600;">${solid.baseInfo}</div>

              <div class="geo-stat-grid">
                <div class="geo-stat-box ${state.highlight === 'faces' ? 'active' : ''}" data-geo-hl="faces">
                  <div class="geo-stat-val">${solid.faces}</div>
                  <div class="geo-stat-lbl">Yüz (Y)</div>
                </div>
                <div class="geo-stat-box ${state.highlight === 'edges' ? 'active' : ''}" data-geo-hl="edges">
                  <div class="geo-stat-val">${solid.edges}</div>
                  <div class="geo-stat-lbl">Ayrıt (A)</div>
                </div>
                <div class="geo-stat-box ${state.highlight === 'vertices' ? 'active' : ''}" data-geo-hl="vertices">
                  <div class="geo-stat-val">${solid.vertices}</div>
                  <div class="geo-stat-lbl">Köşe (K)</div>
                </div>
              </div>

              ${level === 'middle' ? `
                ${solid.euler ? `
                  <div class="fr-info-box" style="flex-direction:row;justify-content:space-between;align-items:center;">
                    <span class="fr-info-box-label">Euler Formülü</span>
                    <span class="fr-info-box-value" style="color:var(--primary);">${solid.faces} + ${solid.vertices} − ${solid.edges} = 2</span>
                  </div>
                ` : ''}

                <div style="display:flex;flex-direction:column;gap:0.45rem;">
                  ${solid.dims.map(d => `
                    <div class="fr-stepper">
                      <span class="fr-stepper-label" style="min-width:110px;">${d.label}</span>
                      <input type="range" class="fr-range" min="${d.min}" max="${d.max}" value="${state.solidDims[d.key] || d.val}" data-geo-sdim="${d.key}"/>
                      <span class="fr-step-val" style="font-size:0.95rem;">${state.solidDims[d.key] || d.val}</span>
                    </div>
                  `).join('')}
                </div>

                <div class="geo-formula-card">
                  <div>Yüzey Alanı (${metrics.areaFormula}): <strong>${metrics.area} br²</strong></div>
                  <div>Hacim (${metrics.volFormula}): <strong>${metrics.vol} br³</strong></div>
                </div>
              ` : `
                <div class="fr-tip" style="text-align:left;background:rgba(99,102,241,0.08);padding:0.7rem;border-radius:11px;">
                  💡 <strong>Sınıf İpucu:</strong> Yukarıdaki <strong>Yüz</strong>, <strong>Ayrıt</strong> veya <strong>Köşe</strong> kutularına dokunarak cisim üzerinde o parçaları vurgulayabilirsiniz.
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    }

    function render2D() {
      const shape = SHAPES_2D.find(s => s.id === state.shapeId) || SHAPES_2D[1];
      const metrics = shape.calc(state.shapeDims);

      return `
        <div class="geo-stage">
          <div class="geo-shape-strip">
            ${SHAPES_2D.map(s => `
              <button type="button" class="geo-chip ${state.shapeId === s.id ? 'active' : ''}" data-geo-shape="${s.id}">
                ${s.name}
              </button>
            `).join('')}
          </div>

          <div class="geo-main-grid">
            <div class="geo-canvas-card">
              ${render2DShapeSVG(shape.id, state.showCorners, state.showDiags, state.showAngles)}
              <div class="fr-action-bar">
                <button type="button" class="fr-model-btn ${state.showCorners ? 'active' : ''}" data-geo-toggle="showCorners">Köşeler</button>
                <button type="button" class="fr-model-btn ${state.showDiags ? 'active' : ''}" data-geo-toggle="showDiags">Köşegenler</button>
                <button type="button" class="fr-model-btn ${state.showAngles ? 'active' : ''}" data-geo-toggle="showAngles">İç Açılar</button>
              </div>
            </div>

            <div class="fr-control-card">
              <h4 style="margin:0;font-size:1.15rem;font-weight:900;color:var(--text-primary);">${shape.name}</h4>
              <div class="geo-stat-grid">
                <div class="geo-stat-box"><div class="geo-stat-val">${shape.sides}</div><div class="geo-stat-lbl">Kenar</div></div>
                <div class="geo-stat-box"><div class="geo-stat-val">${shape.corners}</div><div class="geo-stat-lbl">Köşe</div></div>
                <div class="geo-stat-box"><div class="geo-stat-val">${shape.diagonals}</div><div class="geo-stat-lbl">Köşegen</div></div>
              </div>

              <div class="fr-info-box">
                <span class="fr-info-box-label">İç Açılar Toplamı</span>
                <span class="fr-info-box-value">${shape.angleSum}° ${shape.eachAngle ? `(Her biri ${shape.eachAngle}°)` : ''}</span>
              </div>

              <div style="display:flex;flex-direction:column;gap:0.45rem;">
                ${shape.dims.map(d => `
                  <div class="fr-stepper">
                    <span class="fr-stepper-label" style="min-width:110px;">${d.label}</span>
                    <input type="range" class="fr-range" min="${d.min}" max="${d.max}" value="${state.shapeDims[d.key] || d.val}" data-geo-2dim="${d.key}"/>
                    <span class="fr-step-val" style="font-size:0.95rem;">${state.shapeDims[d.key] || d.val}</span>
                  </div>
                `).join('')}
              </div>

              <div class="geo-formula-card">
                <div>Çevre (${metrics.perimF}): <strong>${metrics.perim} br</strong></div>
                <div>Alan (${metrics.areaF}): <strong>${metrics.area} br²</strong></div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderNet() {
      const solid = SOLIDS.find(s => s.id === state.solidId) || SOLIDS[0];
      return `
        <div class="geo-stage">
          <div class="geo-shape-strip">
            ${SOLIDS.map(s => `
              <button type="button" class="geo-chip ${state.solidId === s.id ? 'active' : ''}" data-geo-solid="${s.id}">
                <span>${s.emoji}</span> ${s.name}
              </button>
            `).join('')}
          </div>

          <div class="geo-net-compare">
            <div class="geo-canvas-card">
              <span class="tt-badge">2B Açınım (Düzlemde)</span>
              ${renderNetSVG(solid.id, 240)}
            </div>
            <div class="geo-canvas-card">
              <span class="tt-badge tt-badge-level">3B Kapalı Cisim</span>
              ${renderSolid3D(solid.id, state.yaw, state.pitch, 'faces', state.solidDims, 240)}
            </div>
          </div>

          <div class="fr-tip">
            <strong>${solid.name}:</strong> ${solid.baseInfo} · Yüz: <strong>${solid.faces}</strong>, Ayrıt: <strong>${solid.edges}</strong>, Köşe: <strong>${solid.vertices}</strong>
          </div>
        </div>
      `;
    }

    function renderQuiz() {
      if (!state.quizTask) createQuizTask();
      const t = state.quizTask;
      return `
        <div class="geo-stage">
          <div class="fr-quiz-header">
            <div class="fr-quiz-prompt">
              ${t.kind === 'prop' ? t.question : 'Gösterilen geometrik cismin adı nedir?'}
            </div>
            <div class="fr-quiz-score">
              <span class="fr-score-pill">⭐ Puan: ${state.quizScore}</span>
              <span class="fr-score-pill">🔥 Seri: ${state.quizStreak}</span>
            </div>
          </div>
          <div class="fr-visual-area">
            ${renderSolid3D(t.solid.id, 0.7, 0.42, 'faces', state.solidDims, 220)}
          </div>
          <div class="fr-quiz-options">
            ${t.options.map((opt, idx) => {
              let cls = '';
              const isRight = t.kind === 'prop' ? opt === t.answer : opt.id === t.solid.id;
              if (t.picked !== null) {
                if (isRight) cls = 'is-correct';
                else if (idx === t.picked) cls = 'is-wrong';
              }
              return `
                <button type="button" class="fr-quiz-opt-btn ${cls}" style="font-size:1.15rem;font-weight:900;padding:0.75rem 1.25rem;" data-geo-qz-opt="${idx}">
                  ${t.kind === 'prop' ? opt : `${opt.emoji} ${opt.name}`}
                </button>
              `;
            }).join('')}
          </div>
          <div class="fr-action-bar">
            <button type="button" class="tt-tool-btn" data-geo-action="quiz-next">Yeni Soru</button>
          </div>
          ${state.quizFeedback ? `
            <div class="fr-feedback-banner ${state.quizFeedback.ok ? 'ok' : 'err'}">${state.quizFeedback.text}</div>
          ` : ''}
        </div>
      `;
    }

    function bind3DDrag() {
      const svg = container.querySelector('#geo-3d-canvas');
      if (!svg) return;
      let dragging = false;
      let sx = 0, sy = 0;

      svg.addEventListener('pointerdown', (e) => {
        dragging = true;
        sx = e.clientX;
        sy = e.clientY;
        stopAutoRot();
        try { svg.setPointerCapture(e.pointerId); } catch (err) {}
      });

      svg.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - sx;
        const dy = e.clientY - sy;
        sx = e.clientX;
        sy = e.clientY;
        state.yaw += dx * 0.015;
        state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch + dy * 0.015));
        const wrap = container.querySelector('#geo-3d-wrap');
        if (wrap) {
          wrap.innerHTML = renderSolid3D(state.solidId, state.yaw, state.pitch, state.highlight, state.solidDims, 290);
          bind3DDrag();
        }
      });

      svg.addEventListener('pointerup', () => { dragging = false; });
      svg.addEventListener('pointercancel', () => { dragging = false; });
    }

    function render() {
      let body = '';
      if (state.mode === '3d') body = render3D();
      else if (state.mode === '2d') body = render2D();
      else if (state.mode === 'net') body = renderNet();
      else if (state.mode === 'quiz') body = renderQuiz();

      container.innerHTML = `<div class="geo-root">${renderModeBar()}${body}</div>`;
      bindEvents();
      if (typeof ctx.refreshIcons === 'function') ctx.refreshIcons();
    }

    function bindEvents() {
      container.querySelectorAll('[data-geo-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopAutoRot();
          state.mode = btn.getAttribute('data-geo-mode');
          if (state.mode === 'quiz' && !state.quizTask) createQuizTask();
          render();
        });
      });

      container.querySelectorAll('[data-geo-solid]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.solidId = btn.getAttribute('data-geo-solid');
          render();
        });
      });

      container.querySelectorAll('[data-geo-shape]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.shapeId = btn.getAttribute('data-geo-shape');
          render();
        });
      });

      container.querySelectorAll('[data-geo-hl]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.highlight = btn.getAttribute('data-geo-hl');
          render();
        });
      });

      container.querySelectorAll('[data-geo-toggle]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-geo-toggle');
          state[key] = !state[key];
          render();
        });
      });

      container.querySelectorAll('[data-geo-sdim]').forEach(inp => {
        inp.addEventListener('input', () => {
          state.solidDims[inp.getAttribute('data-geo-sdim')] = parseInt(inp.value, 10) || 1;
          render();
        });
      });

      container.querySelectorAll('[data-geo-2dim]').forEach(inp => {
        inp.addEventListener('input', () => {
          state.shapeDims[inp.getAttribute('data-geo-2dim')] = parseInt(inp.value, 10) || 1;
          render();
        });
      });

      container.querySelectorAll('[data-geo-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-geo-action');
          if (act === 'toggle-rot') toggleAutoRot();
          else if (act === 'go-net') {
            stopAutoRot();
            state.mode = 'net';
            render();
          } else if (act === 'quiz-next') {
            createQuizTask();
            render();
          }
        });
      });

      container.querySelectorAll('[data-geo-qz-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.quizTask;
          if (!t || t.picked !== null) return;
          const idx = parseInt(btn.getAttribute('data-geo-qz-opt'), 10);
          t.picked = idx;
          const opt = t.options[idx];
          const ok = t.kind === 'prop' ? opt === t.answer : opt.id === t.solid.id;
          if (ok) {
            state.quizScore += 10;
            state.quizStreak += 1;
            state.quizFeedback = { ok: true, text: 'Harika! Doğru cevap! 🎉' };
            burstConfetti();
          } else {
            state.quizStreak = 0;
            state.quizFeedback = { ok: false, text: `Doğru cevap: ${t.kind === 'prop' ? t.answer : t.solid.name}` };
          }
          render();
        });
      });

      if (state.mode === '3d') bind3DDrag();
    }

    render();

    return {
      onLevelChange(nextLevel) {
        level = nextLevel;
        state.showAngles = level === 'middle';
        render();
      },
      unmount() {
        stopAutoRot();
        container.innerHTML = '';
      }
    };
  }

  if (window.TeachingTools && typeof window.TeachingTools.register === 'function') {
    window.TeachingTools.register({
      id: 'geometry-workshop',
      title: 'Geometrik Cisimler & Şekiller',
      subject: 'Matematik',
      emoji: '🧊',
      icon: 'box',
      gradient: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
      levels: {
        primary: '1-4. Sınıf',
        middle: '5-8. Sınıf'
      },
      descriptions: {
        primary: 'Döndürülebilir 3B cisimler, yüz/ayrıt/köşe vurgulama, 2B şekiller, açınımlar ve eğlenceli etkinlikler.',
        middle: 'Euler formülü (Y+K−A=2), canlı yüzey alanı/hacim hesaplama, açınımlar, köşegen ve iç açı inceleme.'
      },
      mount: mountGeometry
    });
  }
})();
