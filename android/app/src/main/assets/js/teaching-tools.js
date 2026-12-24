/**
 * Sınıf Asistanı — Ders Araçları (Teaching Tools) Modüler Çatısı
 * Yeni etkileşimli ders araçları window.TeachingTools.register({...}) ile eklenebilir.
 */
(function () {
  'use strict';

  const registry = new Map();
  let activeToolId = null;
  let activeFilter = 'all';
  let levelOverride = null; // null => app setting (stateManager.loadState().educationLevel)
  let isFullscreen = false;
  let mountedInstance = null;

  const COMING_SOON_TOOLS = [
    {
      id: 'upcoming-angles',
      title: 'Açıölçer & Açılar',
      subject: 'Matematik',
      icon: 'compass',
      gradient: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
      description: 'Dar, dik, geniş ve doğru açıları sürükleyerek ölçme, tümler/bütünler açı animasyonları.',
      levels: { primary: '4. Sınıf', middle: '5-7. Sınıf' }
    },
    {
      id: 'upcoming-area',
      title: 'Alan & Çevre Tahtası',
      subject: 'Matematik',
      icon: 'grid-3x3',
      gradient: 'linear-gradient(135deg, #10b981, #059669)',
      description: 'Birim kareli etkileşimli tahta üzerinde şekil çizme, alan ve çevre hesaplama.',
      levels: { primary: '3-4. Sınıf', middle: '5-8. Sınıf' }
    }
  ];

  function getAppEducationLevel() {
    try {
      if (typeof stateManager !== 'undefined' && stateManager && typeof stateManager.loadState === 'function') {
        const st = stateManager.loadState();
        if (st && (st.educationLevel === 'primary' || st.educationLevel === 'middle')) {
          return st.educationLevel;
        }
      }
      const raw = localStorage.getItem('sinif_asistani_state');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.educationLevel === 'primary' || parsed.educationLevel === 'middle')) {
          return parsed.educationLevel;
        }
      }
    } catch (e) {
      // ignore
    }
    return 'primary';
  }

  function getEffectiveLevel() {
    if (levelOverride === 'primary' || levelOverride === 'middle') {
      return levelOverride;
    }
    return getAppEducationLevel();
  }

  function getLevelLabel(level) {
    return level === 'middle' ? 'Ortaokul (5-8. Sınıf)' : 'İlkokul (3-4. Sınıf)';
  }

  function getLevelShortLabel(level) {
    return level === 'middle' ? 'Ortaokul · 5-8' : 'İlkokul · 3-4';
  }

  function refreshIcons() {
    try {
      if (typeof window.safeCreateIcons === 'function') {
        window.safeCreateIcons();
      } else if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    } catch (e) {
      // ignore
    }
  }

  function getRoot() {
    return document.getElementById('teaching-tools-root');
  }

  function unmountActive() {
    if (mountedInstance && typeof mountedInstance.unmount === 'function') {
      try {
        mountedInstance.unmount();
      } catch (e) {
        console.warn('[TeachingTools] unmount error:', e);
      }
    }
    mountedInstance = null;
  }

  function exitFullscreenIfActive() {
    if (!isFullscreen) return;
    isFullscreen = false;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (e) {
      // ignore
    }
  }

  function toggleFullscreen(workspaceEl, btnEl) {
    isFullscreen = !isFullscreen;
    if (workspaceEl) {
      workspaceEl.classList.toggle('tt-is-fullscreen', isFullscreen);
    }
    if (isFullscreen) {
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch (e) {
        // CSS fixed-overlay fallback stays active
      }
    } else {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch (e) {
        // ignore
      }
    }
    if (btnEl) {
      btnEl.innerHTML = isFullscreen
        ? '<i data-lucide="minimize-2" style="width:15px;height:15px;"></i> Çıkış'
        : '<i data-lucide="maximize-2" style="width:15px;height:15px;"></i> Tam Ekran';
      refreshIcons();
    }
  }

  document.addEventListener('fullscreenchange', () => {
    const workspace = document.querySelector('.tt-workspace');
    if (!document.fullscreenElement && isFullscreen) {
      isFullscreen = false;
      if (workspace) workspace.classList.remove('tt-is-fullscreen');
      const fsBtn = document.getElementById('tt-btn-fullscreen');
      if (fsBtn) {
        fsBtn.innerHTML = '<i data-lucide="maximize-2" style="width:15px;height:15px;"></i> Tam Ekran';
        refreshIcons();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isFullscreen) {
      const workspace = document.querySelector('.tt-workspace');
      const fsBtn = document.getElementById('tt-btn-fullscreen');
      if (workspace) {
        toggleFullscreen(workspace, fsBtn);
      }
    }
  });

  function renderGallery() {
    const root = getRoot();
    if (!root) return;

    unmountActive();
    exitFullscreenIfActive();

    const level = getEffectiveLevel();
    const appLevel = getAppEducationLevel();
    const tools = Array.from(registry.values());
    const subjects = ['all', ...new Set(tools.map(t => t.subject).concat(COMING_SOON_TOOLS.map(t => t.subject)))];

    const filteredTools = activeFilter === 'all' ? tools : tools.filter(t => t.subject === activeFilter);
    const filteredSoon = activeFilter === 'all' ? COMING_SOON_TOOLS : COMING_SOON_TOOLS.filter(t => t.subject === activeFilter);

    const isUsingAppDefault = levelOverride === null || levelOverride === appLevel;

    root.innerHTML = `
      <div class="glass-card tt-hub-header">
        <div class="tt-hub-title-wrap">
          <h3>
            <i data-lucide="flask-conical" style="width: 22px; height: 22px;"></i>
            Ders Araçları
            <span class="badge" style="background: rgba(99,102,241,0.14); color: var(--primary); font-size: 0.74rem; padding: 0.16rem 0.6rem; border-radius: 999px; font-weight: 700;">
              ${tools.length} Aktif Araç
            </span>
          </h3>
          <p>
            Derslerde ve akıllı tahtada kullanabileceğiniz çevrimdışı, etkileşimli eğitim simülasyonları ve animasyonlar.
            ${isUsingAppDefault ? `<strong style="color:var(--primary);">Ayarlarınızdan algılandı: ${getLevelLabel(level)}</strong>` : `<strong style="color:#d97706;">Geçici kademe seçili: ${getLevelLabel(level)}</strong>`}
          </p>
        </div>

        <div class="tt-level-switch" role="group" aria-label="Kademe seçimi">
          <button type="button" class="tt-level-btn ${level === 'primary' ? 'active' : ''}" data-tt-level="primary">
            İlkokul (3-4)
          </button>
          <button type="button" class="tt-level-btn ${level === 'middle' ? 'active' : ''}" data-tt-level="middle">
            Ortaokul (5-8)
          </button>
        </div>
      </div>

      <div class="tt-filter-row">
        <div class="tt-filter-pills">
          ${subjects.map(s => `
            <button type="button" class="tt-filter-pill ${activeFilter === s ? 'active' : ''}" data-tt-filter="${s}">
              ${s === 'all' ? 'Tümü' : s}
            </button>
          `).join('')}
        </div>
        <span style="font-size: 0.78rem; color: var(--text-muted); font-weight: 600;">
          <i data-lucide="wifi-off" style="width: 13px; height: 13px; vertical-align: -2px;"></i> İnternetsiz çalışır
        </span>
      </div>

      <div class="tt-gallery-grid">
        ${filteredTools.map(tool => `
          <button type="button" class="tt-tool-card" data-tt-open="${tool.id}">
            <div class="tt-card-top">
              <div class="tt-card-icon" style="background: ${tool.gradient || 'linear-gradient(135deg, #6366f1, #4f46e5)'};">
                ${tool.emoji ? tool.emoji : `<i data-lucide="${tool.icon || 'shapes'}" style="width:26px;height:26px;"></i>`}
              </div>
              <div class="tt-card-badges">
                <span class="tt-badge">${tool.subject || 'Genel'}</span>
                <span class="tt-badge tt-badge-level">${(tool.levels && tool.levels[(Array.isArray(tool.supportedLevels) && tool.supportedLevels.length && !tool.supportedLevels.includes(level)) ? tool.supportedLevels[0] : level]) || getLevelShortLabel(level)}</span>
              </div>
            </div>
            <h4 class="tt-card-title">${tool.title}</h4>
            <p class="tt-card-desc">${(tool.descriptions && tool.descriptions[level]) || tool.description || ''}</p>
            <div class="tt-card-footer">
              <span>Aracı Başlat</span>
              <i data-lucide="arrow-right" style="width: 16px; height: 16px;"></i>
            </div>
          </button>
        `).join('')}

        ${filteredSoon.map(item => `
          <div class="tt-tool-card tt-coming-soon">
            <div class="tt-card-top">
              <div class="tt-card-icon" style="background: ${item.gradient};">
                <i data-lucide="${item.icon}" style="width:26px;height:26px;"></i>
              </div>
              <div class="tt-card-badges">
                <span class="tt-badge">${item.subject}</span>
                <span class="tt-badge tt-badge-soon">Yakında</span>
              </div>
            </div>
            <h4 class="tt-card-title">${item.title}</h4>
            <p class="tt-card-desc">${item.description}</p>
            <div class="tt-card-footer" style="color: var(--text-muted);">
              <span>Planlanan Araç</span>
              <i data-lucide="sparkles" style="width: 15px; height: 15px;"></i>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    root.querySelectorAll('[data-tt-level]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-tt-level');
        levelOverride = nextLevel === getAppEducationLevel() ? null : nextLevel;
        renderGallery();
      });
    });

    root.querySelectorAll('[data-tt-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-tt-filter') || 'all';
        renderGallery();
      });
    });

    root.querySelectorAll('[data-tt-open]').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-tt-open');
        openTool(id);
      });
    });

    refreshIcons();
  }

  function openTool(toolId) {
    const tool = registry.get(toolId);
    const root = getRoot();
    if (!tool || !root) return;

    unmountActive();
    activeToolId = toolId;

    const level = getEffectiveLevel();
    const effectiveToolLevel = (Array.isArray(tool.supportedLevels) && tool.supportedLevels.length && !tool.supportedLevels.includes(level))
      ? tool.supportedLevels[0]
      : level;
    const showLevelSwitch = !Array.isArray(tool.supportedLevels) || tool.supportedLevels.length > 1;
    const canPickStudent = typeof window.openQuickCallerModal === 'function';

    root.innerHTML = `
      <div class="tt-workspace ${isFullscreen ? 'tt-is-fullscreen' : ''}" id="tt-active-workspace">
        <div class="tt-workspace-topbar">
          <div class="tt-workspace-left">
            <button type="button" class="tt-tool-btn" id="tt-btn-back">
              <i data-lucide="arrow-left" style="width: 15px; height: 15px;"></i> Araçlar
            </button>
            <h3 class="tt-workspace-title">
              ${tool.emoji ? `<span style="font-size:1.25rem;">${tool.emoji}</span>` : `<i data-lucide="${tool.icon || 'shapes'}" style="width:19px;height:19px;color:var(--primary);"></i>`}
              <span>${tool.title}</span>
            </h3>
          </div>

          <div class="tt-workspace-actions">
            ${showLevelSwitch ? `
              <div class="tt-level-switch" role="group" aria-label="Araç kademe seçimi">
                <button type="button" class="tt-level-btn ${effectiveToolLevel === 'primary' ? 'active' : ''}" data-tt-ws-level="primary">
                  İlkokul 3-4
                </button>
                <button type="button" class="tt-level-btn ${effectiveToolLevel === 'middle' ? 'active' : ''}" data-tt-ws-level="middle">
                  Ortaokul 5-8
                </button>
              </div>
            ` : `
              <span class="tt-badge tt-badge-level" style="padding: 0.36rem 0.85rem; font-size: 0.8rem;">
                ${(tool.levels && tool.levels[effectiveToolLevel]) || getLevelShortLabel(effectiveToolLevel)}
              </span>
            `}

            ${canPickStudent ? `
              <button type="button" class="tt-tool-btn" id="tt-btn-pick-student" title="Sınıftan rastgele öğrenci seç">
                <i data-lucide="users" style="width: 15px; height: 15px;"></i> Öğrenci Seç
              </button>
            ` : ''}

            <button type="button" class="tt-tool-btn tt-btn-primary" id="tt-btn-fullscreen" title="Akıllı tahta tam ekran modu">
              <i data-lucide="${isFullscreen ? 'minimize-2' : 'maximize-2'}" style="width: 15px; height: 15px;"></i>
              ${isFullscreen ? 'Çıkış' : 'Tam Ekran'}
            </button>
          </div>
        </div>

        <div id="tt-tool-mount"></div>
      </div>
    `;

    const workspaceEl = document.getElementById('tt-active-workspace');
    const mountEl = document.getElementById('tt-tool-mount');

    const backBtn = document.getElementById('tt-btn-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        activeToolId = null;
        renderGallery();
      });
    }

    const fsBtn = document.getElementById('tt-btn-fullscreen');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => toggleFullscreen(workspaceEl, fsBtn));
    }

    const pickBtn = document.getElementById('tt-btn-pick-student');
    if (pickBtn) {
      pickBtn.addEventListener('click', () => {
        if (typeof window.openQuickCallerModal === 'function') {
          window.openQuickCallerModal();
        }
      });
    }

    root.querySelectorAll('[data-tt-ws-level]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-tt-ws-level');
        levelOverride = nextLevel === getAppEducationLevel() ? null : nextLevel;
        root.querySelectorAll('[data-tt-ws-level]').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-tt-ws-level') === nextLevel);
        });
        if (mountedInstance && typeof mountedInstance.onLevelChange === 'function') {
          mountedInstance.onLevelChange(nextLevel);
        } else {
          openTool(toolId);
        }
      });
    });

    if (typeof tool.mount === 'function') {
      mountedInstance = tool.mount(mountEl, {
        level: effectiveToolLevel,
        getLevel: getEffectiveLevel,
        refreshIcons
      }) || null;
    }

    refreshIcons();
  }

  window.TeachingTools = {
    register(toolDef) {
      if (!toolDef || !toolDef.id) return;
      registry.set(toolDef.id, toolDef);
    },
    render() {
      if (activeToolId && registry.has(activeToolId)) {
        openTool(activeToolId);
      } else {
        renderGallery();
      }
    },
    openTool,
    closeTool() {
      activeToolId = null;
      renderGallery();
    },
    getEffectiveLevel,
    getAppEducationLevel,
    listTools() {
      return Array.from(registry.values());
    }
  };
})();
