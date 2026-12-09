/**
 * Sınıf Asistanı — Hibrit Z-Kitap Merkezi (zkitap.js)
 * Katman 1: Yerel/USB Z-Kitap Rafı (.exe, .AppImage, .fernus, .frns, .pdf) + Klasör Tarama
 * Katman 2: Web Z-Kitap Portalları (Kalıcı oturumlu Tauri WebviewWindow veya sistem tarayıcısı)
 * Katman 3: Yerel PDF Z-Kitapların doğrudan Sınıf Asistanı çizim/defter PDF motorunda açılması
 */
(function (window) {
  'use strict';

  const FALLBACK_STORAGE_KEY = 'sinif_zkitaps_v1';
  const AUTO_MINIBAR_STORAGE_KEY = 'sinif_zkitap_auto_minibar';

  const BUILTIN_PORTALS = [
    {
      id: 'portal_eba',
      title: 'EBA (MEB)',
      subtitle: 'Ders Kitapları & Etkileşimli İçerik',
      url: 'https://www.eba.gov.tr',
      color: '#e11d48',
      badge: 'MEB'
    },
    {
      id: 'portal_fernus',
      title: 'Fernus Z-Kitap',
      subtitle: 'Web Z-Kitap Oynatıcı (frns.in)',
      url: 'https://frns.in',
      color: '#4f46e5',
      badge: 'WEB'
    },
    {
      id: 'portal_dijitalim',
      title: 'İşler Dijitalim',
      subtitle: 'İşler Yayın Grubu Kütüphanesi',
      url: 'https://www.dijitalim.com.tr',
      color: '#0284c7',
      badge: 'WEB'
    },
    {
      id: 'portal_okulistik',
      title: 'Okulistik',
      subtitle: 'İlkokul & Ortaokul Z-Kitap / Etkinlik',
      url: 'https://www.okulistik.com',
      color: '#16a34a',
      badge: 'WEB'
    },
    {
      id: 'portal_morpa',
      title: 'Morpa Kampüs',
      subtitle: 'Etkileşimli Konu Anlatımı & Test',
      url: 'https://www.morpakampus.com',
      color: '#9333ea',
      badge: 'WEB'
    },
    {
      id: 'portal_vitamin',
      title: 'Vitamin Eğitim',
      subtitle: 'Dijital Ders İçerikleri & Kitaplar',
      url: 'https://www.vitaminegitim.com',
      color: '#ea580c',
      badge: 'WEB'
    },
    {
      id: 'portal_hiz',
      title: 'Hız Kütüphane',
      subtitle: 'Hız Yayınları Akıllı Tahta',
      url: 'https://www.hizliogretmen.com',
      color: '#dc2626',
      badge: 'WEB'
    },
    {
      id: 'portal_tonguc',
      title: 'Tonguç Dijital',
      subtitle: 'Tonguç Akıllı Tahta & Dijital Kitap',
      url: 'https://www.tongucakademi.com',
      color: '#0d9488',
      badge: 'WEB'
    }
  ];

  const COVER_COLORS = [
    '#4f46e5', '#0284c7', '#0d9488', '#16a34a',
    '#d97706', '#dc2626', '#9333ea', '#e11d48'
  ];

  let activeFilter = 'all';
  let searchQuery = '';
  let pathAvailabilityMap = new Map();
  let editingId = null;
  let scannedCandidates = [];
  let isBound = false;

  // Yüzer Mini Çubuk (Floating Mini Bar) Durumu
  let miniBarActive = false;
  let miniActiveDrawer = null; // 'student' | 'timer' | null
  let miniSelectedStudentId = null;
  let miniActiveZKitap = null;
  let miniTimerTotalSec = 120;
  let miniTimerRemainingSec = 120;
  let miniTimerInterval = null;
  let miniTimerRunning = false;
  let miniFeedbackTimer = null;

  function isAutoMiniBarEnabled() {
    const saved = localStorage.getItem(AUTO_MINIBAR_STORAGE_KEY);
    if (saved === null) return isTauriDesktop();
    return saved === 'true';
  }

  async function copyTextToClipboard(text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(clean);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch (e) {
      return false;
    }
  }

  function isTauriDesktop() {
    return Boolean(window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function');
  }

  function invokeTauri(cmd, args) {
    if (!isTauriDesktop()) {
      return Promise.reject(new Error('Bu özellik masaüstü (Windows / Pardus / macOS) uygulamasında kullanılabilir.'));
    }
    return window.__TAURI__.core.invoke(cmd, args || {});
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, type = 'info', duration = 3500) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type, duration);
    } else {
      console.log(`[ZKitap][${type}]`, msg);
    }
  }

  function getZKitaps() {
    if (window.stateManager && window.stateManager.state) {
      if (!Array.isArray(window.stateManager.state.zkitaps)) {
        // İlk geçişte localStorage yedeği varsa al
        let migrated = [];
        try {
          const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) migrated = parsed;
          }
        } catch (e) {}
        window.stateManager.state.zkitaps = migrated;
      }
      return window.stateManager.state.zkitaps;
    }
    try {
      const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function saveZKitaps(list, reason) {
    const cleanList = Array.isArray(list) ? list : [];
    if (window.stateManager && window.stateManager.state) {
      window.stateManager.state.zkitaps = cleanList;
      if (typeof window.stateManager.saveState === 'function') {
        window.stateManager.saveState(reason || 'Z-Kitap rafı güncellendi');
      }
    }
    try {
      localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(cleanList));
    } catch (e) {}
  }

  function detectExtFromPath(filePath) {
    const clean = String(filePath || '').trim();
    const lastDot = clean.lastIndexOf('.');
    if (lastDot < 0) return '';
    return clean.slice(lastDot + 1).toLowerCase();
  }

  function detectFileNameFromPath(filePath) {
    const clean = String(filePath || '').trim().replace(/\\/g, '/');
    const parts = clean.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || clean;
    const dot = last.lastIndexOf('.');
    return dot > 0 ? last.slice(0, dot) : last;
  }

  function formatBadgeForItem(item) {
    if (item.kind === 'web') return { text: 'WEB', cls: 'zk-badge-web' };
    const ext = String(item.ext || detectExtFromPath(item.path)).toLowerCase();
    if (ext === 'pdf') return { text: 'PDF', cls: 'zk-badge-pdf' };
    if (ext === 'fernus' || ext === 'frns') return { text: 'FERNUS', cls: 'zk-badge-fernus' };
    if (ext === 'appimage') return { text: 'PARDUS', cls: 'zk-badge-linux' };
    if (ext === 'exe' || ext === 'lnk') return { text: 'EXE', cls: 'zk-badge-exe' };
    if (ext === 'app') return { text: 'MAC', cls: 'zk-badge-exe' };
    return { text: (ext || 'DOSYA').toUpperCase(), cls: 'zk-badge-exe' };
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    const kb = bytes / 1024;
    return `${Math.round(kb)} KB`;
  }

  async function refreshPathAvailability() {
    if (!isTauriDesktop()) return;
    const items = getZKitaps().filter(it => it && it.kind === 'local' && it.path);
    if (items.length === 0) return;
    try {
      const paths = items.map(it => it.path);
      const results = await invokeTauri('check_zkitap_paths_exist', { paths });
      if (Array.isArray(results)) {
        items.forEach((it, idx) => {
          pathAvailabilityMap.set(it.path, Boolean(results[idx]));
        });
        updateAvailabilityDots();
      }
    } catch (e) {}
  }

  function updateAvailabilityDots() {
    const dots = document.querySelectorAll('[data-zk-path-status]');
    dots.forEach(el => {
      const p = el.getAttribute('data-zk-path-status');
      if (!p || !pathAvailabilityMap.has(p)) return;
      const ok = pathAvailabilityMap.get(p);
      el.classList.toggle('available', ok);
      el.classList.toggle('missing', !ok);
      el.title = ok ? 'Dosya erişilebilir' : 'Dosya bulunamadı (USB bellek takılı olmayabilir)';
      el.textContent = ok ? 'Hazır' : 'Erişilemiyor';
    });
  }

  async function openWebZKitap(url, title, preferBrowser = false, metaItem = null) {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl || (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://'))) {
      toast('Geçerli bir web adresi (https://...) tanımlı değil.', 'warning');
      return;
    }

    miniActiveZKitap = metaItem || { title: title || 'Web Z-Kitap', url: cleanUrl, kind: 'web', accessKey: '' };

    if (metaItem && metaItem.accessKey) {
      const copied = await copyTextToClipboard(metaItem.accessKey);
      if (copied) {
        toast(`🔑 Anahtar kodu panoya kopyalandı: ${metaItem.accessKey} (Ctrl+V ile yapıştırabilirsiniz)`, 'info', 4500);
      }
    }

    if (isTauriDesktop()) {
      try {
        if (preferBrowser) {
          await invokeTauri('open_external_url', { url: cleanUrl });
          toast(`🌐 "${title}" sistem tarayıcısında açıldı.`, 'success', 2500);
        } else {
          const explicitAutoBook = (metaItem && metaItem.autoOpenBook) ? String(metaItem.autoOpenBook).trim() : '';
          const fallbackBookTitle = (metaItem && metaItem.id && metaItem.title && !BUILTIN_PORTALS.some(p => p.title.toLocaleLowerCase('tr-TR') === String(metaItem.title).trim().toLocaleLowerCase('tr-TR')))
            ? String(metaItem.title).trim()
            : '';
          const targetAutoBook = explicitAutoBook || fallbackBookTitle;
          await invokeTauri('open_zkitap_webview', {
            url: cleanUrl,
            title: title || 'Z-Kitap',
            autoOpenBook: targetAutoBook
          });
          toast(
            targetAutoBook
              ? `📘 "${title}" açılıyor (kütüphaneden otomatik seçilecek)...`
              : `📘 "${title}" Z-Kitap penceresinde açıldı.`,
            'success',
            3000
          );
        }
        if (isAutoMiniBarEnabled()) {
          setTimeout(() => enterMiniBarMode(miniActiveZKitap), 350);
        }
        return;
      } catch (err) {
        console.warn('open_zkitap_webview hatası, tarayıcıya düşülüyor:', err);
        try {
          await invokeTauri('open_external_url', { url: cleanUrl });
          if (isAutoMiniBarEnabled()) {
            setTimeout(() => enterMiniBarMode(miniActiveZKitap), 350);
          }
          return;
        } catch (e2) {}
      }
    }

    window.open(cleanUrl, '_blank', 'noopener,noreferrer');
  }

  async function launchZKitapItem(item, forceExternal = false) {
    if (!item) return;

    miniActiveZKitap = item;

    // Son açılma zamanını kaydet
    const list = getZKitaps();
    const target = list.find(x => x.id === item.id);
    if (target) {
      target.lastOpenedAt = new Date().toISOString();
      saveZKitaps(list, 'Z-Kitap açıldı');
    }

    if (item.kind === 'web') {
      const useBrowser = forceExternal || item.openMode === 'browser';
      await openWebZKitap(item.url, item.title, useBrowser, item);
      return;
    }

    if (item.accessKey) {
      const copied = await copyTextToClipboard(item.accessKey);
      if (copied) {
        toast(`🔑 Anahtar kodu panoya kopyalandı: ${item.accessKey}`, 'info', 4000);
      }
    }

    // Yerel dosya (Tauri gerektirir)
    if (!isTauriDesktop()) {
      toast('Yerel Z-Kitap (.exe / .AppImage / USB) dosyaları yalnızca Sınıf Asistanı masaüstü uygulamasında başlatılabilir.', 'warning', 4500);
      return;
    }

    const ext = String(item.ext || detectExtFromPath(item.path)).toLowerCase();

    // PDF ise ve harici açma istenmediyse doğrudan Sınıf Asistanı çizim/defter PDF okuyucusunda aç
    if (ext === 'pdf' && !forceExternal && item.openMode !== 'external' && typeof window.openLocalPdfInTextbookViewer === 'function') {
      try {
        toast(`📖 "${item.title}" uygulama içi PDF okuyucuda açılıyor...`, 'info', 2000);
        const bytes = await invokeTauri('read_local_pdf_bytes', { filePath: item.path });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        await window.openLocalPdfInTextbookViewer(item.title, blob, `zkitap_${item.id}`);
        return;
      } catch (err) {
        const msg = typeof err === 'string' ? err : (err && err.message ? err.message : 'PDF okunamadı');
        toast(`⚠️ ${msg}`, 'warning', 4500);
        return;
      }
    }

    try {
      const msg = await invokeTauri('launch_zkitap_file', { filePath: item.path });
      toast(`🚀 "${item.title}" — ${msg || 'Başlatıldı'}`, 'success', 3000);
      if (isAutoMiniBarEnabled()) {
        setTimeout(() => enterMiniBarMode(item), 500);
      }
    } catch (err) {
      const errMsg = typeof err === 'string' ? err : (err && err.message ? err.message : 'Z-Kitap başlatılamadı.');
      toast(`⚠️ ${errMsg}`, 'error', 5500);
      refreshPathAvailability();
    }
  }

  function renderPortalsStrip() {
    const container = document.getElementById('zkitap-portals-grid');
    if (!container) return;

    container.innerHTML = BUILTIN_PORTALS.map(p => `
      <div class="zk-portal-card" data-portal-id="${escapeHtml(p.id)}" style="--zk-accent: ${p.color};">
        <div class="zk-portal-main" title="${escapeHtml(p.title)} platformunu kalıcı oturumlu Z-Kitap penceresinde aç">
          <div class="zk-portal-dot" style="background: ${p.color};">
            <i data-lucide="globe" style="width: 16px; height: 16px; color: #fff;"></i>
          </div>
          <div class="zk-portal-info">
            <div class="zk-portal-title">${escapeHtml(p.title)}</div>
            <div class="zk-portal-sub">${escapeHtml(p.subtitle)}</div>
          </div>
        </div>
        <button type="button" class="zk-portal-ext-btn" data-portal-ext="${escapeHtml(p.id)}" title="Sistem Tarayıcısında Aç">
          <i data-lucide="external-link" style="width: 14px; height: 14px;"></i>
        </button>
      </div>
    `).join('');

    container.querySelectorAll('.zk-portal-card').forEach(card => {
      const pid = card.getAttribute('data-portal-id');
      const portal = BUILTIN_PORTALS.find(x => x.id === pid);
      if (!portal) return;

      const mainArea = card.querySelector('.zk-portal-main');
      if (mainArea) {
        mainArea.addEventListener('click', () => openWebZKitap(portal.url, portal.title, false));
      }
      const extBtn = card.querySelector('.zk-portal-ext-btn');
      if (extBtn) {
        extBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openWebZKitap(portal.url, portal.title, true);
        });
      }
    });
  }

  function renderShelf() {
    const grid = document.getElementById('zkitap-shelf-grid');
    const countBadge = document.getElementById('zkitap-count-badge');
    if (!grid) return;

    const allItems = getZKitaps();
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');

    let filtered = allItems.filter(item => {
      if (!item) return false;
      if (activeFilter === 'favorite' && !item.favorite) return false;
      if (activeFilter === 'local' && item.kind !== 'local') return false;
      if (activeFilter === 'web' && item.kind !== 'web') return false;
      if (activeFilter === 'pdf') {
        const ext = String(item.ext || detectExtFromPath(item.path)).toLowerCase();
        if (item.kind !== 'local' || ext !== 'pdf') return false;
      }
      if (q) {
        const hay = `${item.title || ''} ${item.publisher || ''} ${item.subject || ''} ${item.grade || ''} ${item.path || ''} ${item.url || ''}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Favoriler önce, sonra son açılanlar
    filtered.sort((a, b) => {
      if (Boolean(b.favorite) !== Boolean(a.favorite)) return b.favorite ? 1 : -1;
      const ta = a.lastOpenedAt ? Date.parse(a.lastOpenedAt) : 0;
      const tb = b.lastOpenedAt ? Date.parse(b.lastOpenedAt) : 0;
      if (tb !== ta) return tb - ta;
      return String(a.title || '').localeCompare(String(b.title || ''), 'tr');
    });

    if (countBadge) {
      countBadge.textContent = `${allItems.length} Z-Kitap`;
    }

    if (filtered.length === 0) {
      const emptyMsg = allItems.length === 0
        ? 'Henüz rafınıza Z-Kitap eklemediniz. Yukarıdaki <strong>"Z-Kitap / PDF Ekle"</strong> veya <strong>"Klasör / USB Tara"</strong> butonlarıyla akıllı tahtadaki ya da USB bellekteki kitaplarınızı tek tıkla ekleyebilirsiniz.'
        : 'Arama veya filtre kriterine uyan Z-Kitap bulunamadı.';
      grid.innerHTML = `
        <div class="zk-empty-state">
          <i data-lucide="library" style="width: 40px; height: 40px; opacity: 0.45; margin-bottom: 0.6rem;"></i>
          <p>${emptyMsg}</p>
        </div>
      `;
      if (window.safeCreateIcons) window.safeCreateIcons();
      else if (window.lucide) window.lucide.createIcons();
      return;
    }

    grid.innerHTML = filtered.map(item => {
      const badge = formatBadgeForItem(item);
      const color = item.color || '#4f46e5';
      const metaParts = [item.publisher, item.subject, item.grade].filter(Boolean);
      const isLocal = item.kind === 'local';
      const ext = isLocal ? String(item.ext || detectExtFromPath(item.path)).toLowerCase() : '';
      const isPdf = isLocal && ext === 'pdf';
      const avail = isLocal && pathAvailabilityMap.has(item.path) ? pathAvailabilityMap.get(item.path) : null;
      const statusHtml = (isLocal && isTauriDesktop())
        ? `<span class="zk-status-pill ${avail === false ? 'missing' : (avail === true ? 'available' : '')}" data-zk-path-status="${escapeHtml(item.path)}">${avail === false ? 'Erişilemiyor' : 'Hazır'}</span>`
        : '';

      const launchLabel = isPdf
        ? 'Tahtada Aç (Çizimli)'
        : (item.kind === 'web' ? 'Z-Kitap Penceresinde Aç' : 'Z-Kitabı Başlat');

      return `
        <div class="zk-book-card" data-zk-id="${escapeHtml(item.id)}" style="--zk-accent: ${escapeHtml(color)};">
          <div class="zk-book-spine" style="background: ${escapeHtml(color)};"></div>
          <div class="zk-book-body">
            <div class="zk-book-top">
              <div class="zk-book-badges">
                <span class="zk-badge ${badge.cls}">${escapeHtml(badge.text)}</span>
                ${statusHtml}
              </div>
              <div class="zk-book-mini-actions">
                <button type="button" class="zk-icon-btn ${item.favorite ? 'is-fav' : ''}" data-zk-action="fav" title="${item.favorite ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}">
                  <i data-lucide="star" style="width: 15px; height: 15px;"></i>
                </button>
                <button type="button" class="zk-icon-btn" data-zk-action="edit" title="Düzenle">
                  <i data-lucide="pencil" style="width: 14px; height: 14px;"></i>
                </button>
                <button type="button" class="zk-icon-btn zk-danger" data-zk-action="delete" title="Raftan Kaldır">
                  <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                </button>
              </div>
            </div>

            <h4 class="zk-book-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h4>
            <div class="zk-book-meta">${metaParts.length > 0 ? escapeHtml(metaParts.join(' • ')) : (isLocal ? 'Yerel / USB Z-Kitap' : 'Web Z-Kitap')}</div>
            <div class="zk-book-source" title="${escapeHtml(isLocal ? item.path : item.url)}">
              <i data-lucide="${isLocal ? 'hard-drive' : 'link'}" style="width: 12px; height: 12px; flex-shrink: 0;"></i>
              <span>${escapeHtml(isLocal ? item.path : item.url)}</span>
            </div>

            ${item.accessKey ? `
              <button type="button" class="zk-key-pill" data-zk-action="copy-key" title="Anahtar kodunu kopyalamak için tıklayın">
                <i data-lucide="key-round" style="width: 12px; height: 12px;"></i>
                <span>Anahtar: <strong>${escapeHtml(item.accessKey)}</strong></span>
                <i data-lucide="copy" style="width: 12px; height: 12px; margin-left: auto; opacity: 0.8;"></i>
              </button>
            ` : ''}

            <div class="zk-book-footer">
              <button type="button" class="btn btn-primary btn-sm zk-launch-btn" data-zk-action="launch">
                <i data-lucide="play" style="width: 14px; height: 14px;"></i> ${launchLabel}
              </button>
              ${(isPdf || item.kind === 'web') ? `
                <button type="button" class="btn btn-outline-secondary btn-sm zk-alt-btn" data-zk-action="launch-ext" title="${isPdf ? 'Harici PDF Okuyucuda Aç' : 'Sistem Tarayıcısında Aç'}">
                  <i data-lucide="external-link" style="width: 14px; height: 14px;"></i>
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.zk-book-card').forEach(card => {
      const id = card.getAttribute('data-zk-id');
      const item = allItems.find(x => x.id === id);
      if (!item) return;

      card.querySelector('[data-zk-action="launch"]')?.addEventListener('click', () => launchZKitapItem(item, false));
      card.querySelector('[data-zk-action="launch-ext"]')?.addEventListener('click', () => launchZKitapItem(item, true));
      card.querySelector('[data-zk-action="copy-key"]')?.addEventListener('click', async () => {
        if (await copyTextToClipboard(item.accessKey)) {
          toast(`🔑 Anahtar kodu kopyalandı: ${item.accessKey}`, 'success', 2500);
        }
      });
      card.querySelector('[data-zk-action="fav"]')?.addEventListener('click', () => {
        const list = getZKitaps();
        const found = list.find(x => x.id === id);
        if (found) {
          found.favorite = !found.favorite;
          saveZKitaps(list, 'Z-Kitap favori güncellendi');
          renderShelf();
        }
      });
      card.querySelector('[data-zk-action="edit"]')?.addEventListener('click', () => openAddEditModal(item));
      card.querySelector('[data-zk-action="delete"]')?.addEventListener('click', async () => {
        const msg = `"${item.title}" kaydını Z-Kitap rafından kaldırmak istiyor musunuz?\n\n(Bilgisayarınızdaki veya USB bellekteki orijinal dosya silinmez.)`;
        const ok = typeof window.confirmAsync === 'function' ? await window.confirmAsync(msg) : window.confirm(msg);
        if (!ok) return;
        const next = getZKitaps().filter(x => x.id !== id);
        saveZKitaps(next, 'Z-Kitap raftan kaldırıldı');
        toast(`"${item.title}" raftan kaldırıldı.`, 'info', 2500);
        renderShelf();
      });
    });

    if (window.safeCreateIcons) window.safeCreateIcons();
    else if (window.lucide) window.lucide.createIcons();
    refreshPathAvailability();
  }

  function openAddEditModal(existingItem = null) {
    const modal = document.getElementById('zkitap-add-modal');
    if (!modal) return;
    editingId = existingItem ? existingItem.id : null;

    const modalTitle = document.getElementById('zkitap-modal-title');
    const kindLocalBtn = document.getElementById('zk-kind-btn-local');
    const kindWebBtn = document.getElementById('zk-kind-btn-web');
    const localFields = document.getElementById('zk-local-fields');
    const webFields = document.getElementById('zk-web-fields');
    const titleInput = document.getElementById('zk-input-title');
    const publisherInput = document.getElementById('zk-input-publisher');
    const subjectInput = document.getElementById('zk-input-subject');
    const gradeInput = document.getElementById('zk-input-grade');
    const pathInput = document.getElementById('zk-input-path');
    const urlInput = document.getElementById('zk-input-url');
    const autoBookInput = document.getElementById('zk-input-auto-book');
    const webModeSelect = document.getElementById('zk-select-web-mode');
    const accessKeyInput = document.getElementById('zk-input-access-key');
    const colorInput = document.getElementById('zk-input-color');

    const kind = existingItem ? existingItem.kind : (isTauriDesktop() ? 'local' : 'web');

    if (modalTitle) modalTitle.textContent = existingItem && existingItem.id ? 'Z-Kitap Düzenle' : 'Yeni Z-Kitap Ekle';
    if (titleInput) titleInput.value = existingItem ? (existingItem.title || '') : '';
    if (publisherInput) publisherInput.value = existingItem ? (existingItem.publisher || '') : '';
    if (subjectInput) subjectInput.value = existingItem ? (existingItem.subject || '') : '';
    if (gradeInput) gradeInput.value = existingItem ? (existingItem.grade || '') : '';
    if (pathInput) pathInput.value = existingItem ? (existingItem.path || '') : '';
    if (urlInput) urlInput.value = existingItem ? (existingItem.url || '') : '';
    if (autoBookInput) autoBookInput.value = existingItem ? (existingItem.autoOpenBook || '') : '';
    if (webModeSelect) webModeSelect.value = existingItem && existingItem.openMode === 'browser' ? 'browser' : 'webview';
    if (accessKeyInput) accessKeyInput.value = existingItem ? (existingItem.accessKey || '') : '';
    if (colorInput) colorInput.value = existingItem ? (existingItem.color || COVER_COLORS[0]) : COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)];

    const setKindUI = (k) => {
      modal.setAttribute('data-active-kind', k);
      if (kindLocalBtn) kindLocalBtn.classList.toggle('active', k === 'local');
      if (kindWebBtn) kindWebBtn.classList.toggle('active', k === 'web');
      if (localFields) localFields.style.display = k === 'local' ? 'block' : 'none';
      if (webFields) webFields.style.display = k === 'web' ? 'block' : 'none';
    };
    setKindUI(kind);

    // Renk paleti aktifliğini güncelle
    modal.querySelectorAll('.zk-color-dot').forEach(dot => {
      const c = dot.getAttribute('data-color');
      dot.classList.toggle('selected', colorInput && c === colorInput.value);
    });

    modal.classList.add('active');
    modal.style.display = 'flex';
    if (window.safeCreateIcons) window.safeCreateIcons();
    else if (window.lucide) window.lucide.createIcons();
  }

  function closeAddEditModal() {
    const modal = document.getElementById('zkitap-add-modal');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
    editingId = null;
  }

  function saveModalForm() {
    const modal = document.getElementById('zkitap-add-modal');
    if (!modal) return;
    const kind = modal.getAttribute('data-active-kind') || 'local';
    const title = (document.getElementById('zk-input-title')?.value || '').trim();
    const publisher = (document.getElementById('zk-input-publisher')?.value || '').trim();
    const subject = (document.getElementById('zk-input-subject')?.value || '').trim();
    const grade = (document.getElementById('zk-input-grade')?.value || '').trim();
    const path = (document.getElementById('zk-input-path')?.value || '').trim();
    const url = (document.getElementById('zk-input-url')?.value || '').trim();
    const autoOpenBook = (document.getElementById('zk-input-auto-book')?.value || '').trim();
    const openMode = document.getElementById('zk-select-web-mode')?.value || 'webview';
    const accessKey = (document.getElementById('zk-input-access-key')?.value || '').trim();
    const color = document.getElementById('zk-input-color')?.value || '#4f46e5';

    if (kind === 'local' && !path) {
      toast('Lütfen bir Z-Kitap veya PDF dosyası seçin ya da dosya yolunu girin.', 'warning');
      return;
    }
    if (kind === 'web' && (!url || (!url.startsWith('http://') && !url.startsWith('https://')))) {
      toast('Lütfen "https://" ile başlayan geçerli bir Web Z-Kitap adresi girin.', 'warning');
      return;
    }

    const finalTitle = title || (kind === 'local' ? detectFileNameFromPath(path) : url.replace(/^https?:\/\//i, '').split('/')[0]);
    const ext = kind === 'local' ? detectExtFromPath(path) : '';

    const list = getZKitaps();
    if (editingId) {
      const idx = list.findIndex(x => x.id === editingId);
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          title: finalTitle,
          publisher,
          subject,
          grade,
          kind,
          path: kind === 'local' ? path : '',
          ext,
          url: kind === 'web' ? url : '',
          autoOpenBook: kind === 'web' ? autoOpenBook : '',
          openMode: kind === 'web' ? openMode : (ext === 'pdf' ? 'inapp_pdf' : 'external'),
          accessKey,
          color
        };
      }
      toast(`✅ "${finalTitle}" güncellendi.`, 'success', 2500);
    } else {
      list.unshift({
        id: 'zk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        title: finalTitle,
        publisher,
        subject,
        grade,
        kind,
        path: kind === 'local' ? path : '',
        ext,
        url: kind === 'web' ? url : '',
        autoOpenBook: kind === 'web' ? autoOpenBook : '',
        openMode: kind === 'web' ? openMode : (ext === 'pdf' ? 'inapp_pdf' : 'external'),
        accessKey,
        color,
        favorite: false,
        lastOpenedAt: null,
        createdAt: new Date().toISOString()
      });
      toast(`✅ "${finalTitle}" Z-Kitap rafına eklendi.`, 'success', 2500);
    }

    saveZKitaps(list, 'Z-Kitap kaydedildi');
    closeAddEditModal();
    renderShelf();
  }

  async function handleBrowseLocalFile() {
    if (!isTauriDesktop()) {
      toast('Yerel dosya seçici yalnızca Sınıf Asistanı masaüstü (Windows / Pardus / macOS) uygulamasında çalışır.', 'warning', 4000);
      return;
    }
    try {
      const selected = await invokeTauri('pick_zkitap_file');
      if (!selected) return;
      const pathInput = document.getElementById('zk-input-path');
      const titleInput = document.getElementById('zk-input-title');
      if (pathInput) pathInput.value = selected;
      if (titleInput && !titleInput.value.trim()) {
        titleInput.value = detectFileNameFromPath(selected);
      }
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err && err.message ? err.message : 'Dosya seçilemedi');
      toast(`⚠️ ${msg}`, 'warning', 4000);
    }
  }

  async function handleScanFolderFlow() {
    if (!isTauriDesktop()) {
      toast('Klasör / USB bellek tarama özelliği yalnızca Sınıf Asistanı masaüstü (Windows / Pardus / macOS) uygulamasında çalışır.', 'warning', 4500);
      return;
    }
    try {
      const folderPath = await invokeTauri('pick_zkitap_folder');
      if (!folderPath) return;

      toast('🔍 Klasör taranıyor...', 'info', 2000);
      const found = await invokeTauri('scan_zkitap_folder', { folderPath });
      if (!Array.isArray(found) || found.length === 0) {
        toast('Seçilen klasörde uygun Z-Kitap (.exe, .AppImage, .fernus, .frns, .pdf) bulunamadı.', 'warning', 4500);
        return;
      }

      const existingPaths = new Set(getZKitaps().map(x => String(x.path || '').toLowerCase()));
      scannedCandidates = found.map((item, idx) => ({
        ...item,
        _idx: idx,
        _alreadyAdded: existingPaths.has(String(item.path || '').toLowerCase()),
        _selected: !existingPaths.has(String(item.path || '').toLowerCase())
      }));

      openScanResultsModal(folderPath);
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err && err.message ? err.message : 'Klasör taranamadı');
      toast(`⚠️ ${msg}`, 'error', 4500);
    }
  }

  function openScanResultsModal(folderPath) {
    const modal = document.getElementById('zkitap-scan-modal');
    const folderLabel = document.getElementById('zk-scan-folder-label');
    const listEl = document.getElementById('zk-scan-results-list');
    if (!modal || !listEl) return;

    if (folderLabel) folderLabel.textContent = folderPath;

    listEl.innerHTML = scannedCandidates.map(c => {
      const sizeStr = formatBytes(c.size_bytes);
      const badge = formatBadgeForItem({ kind: 'local', ext: c.ext, path: c.path });
      return `
        <label class="zk-scan-row ${c._alreadyAdded ? 'is-existing' : ''}">
          <input type="checkbox" class="zk-scan-checkbox" data-scan-idx="${c._idx}" ${c._selected ? 'checked' : ''} ${c._alreadyAdded ? 'disabled' : ''}>
          <div class="zk-scan-info">
            <div class="zk-scan-name">
              <span class="zk-badge ${badge.cls}">${escapeHtml(badge.text)}</span>
              <span>${escapeHtml(c.name)}</span>
              ${c._alreadyAdded ? '<span class="zk-existing-tag">Zaten Rafta</span>' : ''}
            </div>
            <div class="zk-scan-path">${escapeHtml(c.folder_name ? `${c.folder_name} • ` : '')}${escapeHtml(c.path)}${sizeStr ? ` (${sizeStr})` : ''}</div>
          </div>
        </label>
      `;
    }).join('');

    listEl.querySelectorAll('.zk-scan-checkbox').forEach(cb => {
      cb.addEventListener('change', () => {
        const idx = parseInt(cb.getAttribute('data-scan-idx'), 10);
        const target = scannedCandidates.find(x => x._idx === idx);
        if (target) target._selected = cb.checked;
      });
    });

    modal.classList.add('active');
    modal.style.display = 'flex';
  }

  function closeScanResultsModal() {
    const modal = document.getElementById('zkitap-scan-modal');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
    scannedCandidates = [];
  }

  function importSelectedScannedItems() {
    const selected = scannedCandidates.filter(c => c._selected && !c._alreadyAdded);
    if (selected.length === 0) {
      toast('Eklenecek yeni Z-Kitap seçilmedi.', 'warning', 2500);
      return;
    }

    const list = getZKitaps();
    const nowIso = new Date().toISOString();
    selected.forEach((c, i) => {
      const ext = String(c.ext || '').toLowerCase();
      list.unshift({
        id: `zk_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        title: c.name,
        publisher: c.folder_name || '',
        subject: '',
        grade: '',
        kind: 'local',
        path: c.path,
        ext,
        url: '',
        openMode: ext === 'pdf' ? 'inapp_pdf' : 'external',
        color: COVER_COLORS[i % COVER_COLORS.length],
        favorite: false,
        lastOpenedAt: null,
        createdAt: nowIso
      });
    });

    saveZKitaps(list, `${selected.length} Z-Kitap klasörden eklendi`);
    toast(`✅ ${selected.length} Z-Kitap rafınıza eklendi!`, 'success', 3500);
    closeScanResultsModal();
    renderShelf();
  }

  // ============================================================================
  // AÇIK Z-KİTAP SAYFASINI DOĞRUDAN RAFA KAYDETME
  // ============================================================================
  async function captureOpenWebviewPage(directSave = false) {
    if (!isTauriDesktop()) {
      toast('Açık Z-Kitap sayfasını yakalama özelliği masaüstü uygulamasında çalışır.', 'warning', 3500);
      return;
    }
    try {
      const info = await invokeTauri('get_zkitap_webview_info');
      if (!info || !info.open || !info.url) {
        if (directSave) {
          showMiniFeedback('Açık Web Z-Kitap penceresi bulunamadı', true);
        } else {
          toast('Şu anda açık bir Web Z-Kitap penceresi yok. Önce bir portaldan kitabınızı açın, ardından bu butona basın.', 'warning', 4500);
        }
        return;
      }

      const cleanTitle = String(info.title || '')
        .replace(/^Z-Kitap\s*[—-]\s*/i, '')
        .trim() || info.url.replace(/^https?:\/\//i, '').split('/')[0];

      const isGenericPortalTitle = BUILTIN_PORTALS.some(p => p.title.toLocaleLowerCase('tr-TR') === cleanTitle.toLocaleLowerCase('tr-TR'));
      const detectedAutoBook = isGenericPortalTitle ? '' : cleanTitle;
      const inheritedKey = (miniActiveZKitap && miniActiveZKitap.accessKey) ? miniActiveZKitap.accessKey : '';

      if (directSave) {
        const list = getZKitaps();
        const existing = list.find(x =>
          x.kind === 'web' &&
          x.url === info.url &&
          String(x.autoOpenBook || '').toLocaleLowerCase('tr-TR') === detectedAutoBook.toLocaleLowerCase('tr-TR')
        );
        if (existing) {
          showMiniFeedback(`"${existing.title}" zaten rafınızda kayıtlı ✓`);
          return;
        }
        list.unshift({
          id: 'zk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          title: cleanTitle,
          publisher: (miniActiveZKitap && miniActiveZKitap.publisher) || '',
          subject: (miniActiveZKitap && miniActiveZKitap.subject) || '',
          grade: (miniActiveZKitap && miniActiveZKitap.grade) || '',
          kind: 'web',
          path: '',
          ext: '',
          url: info.url,
          autoOpenBook: detectedAutoBook,
          openMode: 'webview',
          accessKey: inheritedKey,
          color: COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)],
          favorite: true,
          lastOpenedAt: new Date().toISOString(),
          createdAt: new Date().toISOString()
        });
        saveZKitaps(list, 'Açık Z-Kitap sayfası rafa kaydedildi');
        showMiniFeedback(`📌 "${cleanTitle}" rafa kaydedildi!`);
        renderShelf();
        return;
      }

      // Ana ekrandan çağrıldıysa ön-doldurulmuş ekleme modalını aç
      openAddEditModal({
        id: null,
        title: cleanTitle,
        publisher: (miniActiveZKitap && miniActiveZKitap.publisher) || '',
        subject: (miniActiveZKitap && miniActiveZKitap.subject) || '',
        grade: (miniActiveZKitap && miniActiveZKitap.grade) || '',
        kind: 'web',
        url: info.url,
        autoOpenBook: detectedAutoBook,
        openMode: 'webview',
        accessKey: inheritedKey,
        color: '#0284c7'
      });
      toast('📌 Açık Z-Kitap sayfası yakalandı! İsterseniz adını düzenleyip kaydedin.', 'success', 3500);
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err && err.message ? err.message : 'Sayfa bilgisi alınamadı.');
      if (directSave) showMiniFeedback(msg, true);
      else toast(`⚠️ ${msg}`, 'warning', 4000);
    }
  }

  // ============================================================================
  // YÜZER MİNİ DERS ÇUBUĞU (ALWAYS-ON-TOP FLOATING MINI BAR)
  // ============================================================================
  function showMiniFeedback(msg, isWarn = false) {
    const el = document.getElementById('zk-mini-feedback');
    if (el) {
      el.textContent = msg;
      el.style.color = isWarn ? '#fbbf24' : '#34d399';
      if (miniFeedbackTimer) clearTimeout(miniFeedbackTimer);
      miniFeedbackTimer = setTimeout(() => {
        if (el) el.textContent = '';
      }, 3200);
    } else {
      toast(msg, isWarn ? 'warning' : 'success', 2500);
    }
  }

  function getMiniStudents() {
    const state = window.stateManager && window.stateManager.state;
    const all = (state && Array.isArray(state.students)) ? state.students : [];
    const branchSel = document.getElementById('zk-mini-branch-select');
    const selectedBranch = branchSel ? branchSel.value : '';
    if (!selectedBranch || selectedBranch === '__ALL__') return all;
    return all.filter(s => String(s.branch || '').trim() === selectedBranch);
  }

  function populateMiniBranchesAndStudents() {
    const state = window.stateManager && window.stateManager.state;
    const allStudents = (state && Array.isArray(state.students)) ? state.students : [];
    const branchSel = document.getElementById('zk-mini-branch-select');
    if (branchSel) {
      const branches = [...new Set(allStudents.map(s => String(s.branch || '').trim()).filter(Boolean))].sort();
      const currentActiveBranch = (window.stateManager && typeof window.stateManager.getActiveBranch === 'function')
        ? window.stateManager.getActiveBranch()
        : (branchSel.value || '');

      if (branches.length <= 1) {
        branchSel.innerHTML = `<option value="__ALL__">${escapeHtml(branches[0] || 'Tüm Sınıf')}</option>`;
      } else {
        branchSel.innerHTML = `<option value="__ALL__">Tüm Şubeler</option>` +
          branches.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
        if (currentActiveBranch && branches.includes(currentActiveBranch)) {
          branchSel.value = currentActiveBranch;
        }
      }
    }
    populateMiniStudentDropdown();
  }

  function populateMiniStudentDropdown() {
    const stuSel = document.getElementById('zk-mini-student-select');
    if (!stuSel) return;
    const students = getMiniStudents();
    stuSel.innerHTML = `<option value="">Listeden seç...</option>` +
      students.map(s => {
        const label = `${s.number ? s.number + ' - ' : ''}${s.name || ''} ${s.surname || ''}`.trim();
        return `<option value="${escapeHtml(s.id)}">${escapeHtml(label)}</option>`;
      }).join('');
    if (miniSelectedStudentId && students.some(s => String(s.id) === String(miniSelectedStudentId))) {
      stuSel.value = String(miniSelectedStudentId);
    }
  }

  function renderMiniSelectedStudent(stu) {
    const avatarEl = document.getElementById('zk-mini-stu-avatar');
    const nameEl = document.getElementById('zk-mini-stu-name');
    const metaEl = document.getElementById('zk-mini-stu-meta');
    const stuSel = document.getElementById('zk-mini-student-select');

    if (!stu) {
      miniSelectedStudentId = null;
      if (avatarEl) avatarEl.innerHTML = '?';
      if (nameEl) nameEl.textContent = 'Öğrenci seçmek için "Rastgele Seç"e basın';
      if (metaEl) metaEl.textContent = 'Aktif sınıftan anında seçim ve puanlama';
      return;
    }

    miniSelectedStudentId = stu.id;
    const fullName = `${stu.name || ''} ${stu.surname || ''}`.trim();
    if (avatarEl) {
      if (stu.photo && typeof stu.photo === 'string' && stu.photo.length > 50) {
        avatarEl.innerHTML = `<img src="${stu.photo}" alt="${escapeHtml(fullName)}">`;
      } else {
        const initials = fullName.split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
        avatarEl.textContent = initials;
      }
    }
    if (nameEl) nameEl.textContent = fullName;
    if (metaEl) {
      const parts = [stu.number ? `No: ${stu.number}` : '', stu.branch || ''].filter(Boolean);
      metaEl.textContent = parts.join(' • ') || 'Aktif Öğrenci';
    }
    if (stuSel) stuSel.value = String(stu.id);
  }

  function pickRandomMiniStudent() {
    const students = getMiniStudents();
    if (students.length === 0) {
      showMiniFeedback('Bu sınıfta öğrenci bulunamadı', true);
      return;
    }
    const pool = students.length > 1
      ? students.filter(s => String(s.id) !== String(miniSelectedStudentId))
      : students;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    renderMiniSelectedStudent(chosen);
    showMiniFeedback(`🎯 ${chosen.name} ${chosen.surname || ''} seçildi!`);
  }

  function giveMiniQuickPoint(pts) {
    const students = getMiniStudents();
    const stu = students.find(s => String(s.id) === String(miniSelectedStudentId));
    if (!stu) {
      showMiniFeedback('Önce bir öğrenci seçin', true);
      return;
    }
    const numPts = parseInt(pts, 10) || 0;
    const reason = numPts >= 0 ? 'Z-Kitap Ders Katılımı' : 'Z-Kitap Ders Uyarısı';
    if (window.stateManager && typeof window.stateManager.addScore === 'function') {
      window.stateManager.addScore(stu.id, numPts, reason);
      if (typeof window.renderDashboard === 'function') {
        try { window.renderDashboard(); } catch (e) {}
      }
      const sign = numPts > 0 ? `+${numPts}` : `${numPts}`;
      showMiniFeedback(`${stu.name}: ${sign} puan kaydedildi ✓`, numPts < 0);
    } else {
      showMiniFeedback('Puan sistemi hazır değil', true);
    }
  }

  function formatMMSS(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updateMiniTimerUI() {
    const display = document.getElementById('zk-mini-timer-display');
    const badge = document.getElementById('zk-mini-timer-badge');
    const toggleBtn = document.getElementById('zk-mini-timer-toggle');
    const formatted = formatMMSS(miniTimerRemainingSec);
    if (display) display.textContent = formatted;
    if (badge) badge.textContent = (miniTimerRunning || miniTimerRemainingSec !== miniTimerTotalSec) ? formatted : 'Süre';
    if (toggleBtn) toggleBtn.textContent = miniTimerRunning ? 'Duraklat' : 'Başlat';
  }

  function playMiniTimerChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [660, 880, 1100].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.22, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.36);
      });
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, 1000);
    } catch (e) {}
  }

  function toggleMiniTimer() {
    if (miniTimerRunning) {
      miniTimerRunning = false;
      if (miniTimerInterval) clearInterval(miniTimerInterval);
      miniTimerInterval = null;
      updateMiniTimerUI();
      return;
    }
    if (miniTimerRemainingSec <= 0) {
      miniTimerRemainingSec = miniTimerTotalSec;
    }
    miniTimerRunning = true;
    updateMiniTimerUI();
    miniTimerInterval = setInterval(() => {
      miniTimerRemainingSec--;
      updateMiniTimerUI();
      if (miniTimerRemainingSec <= 0) {
        miniTimerRunning = false;
        clearInterval(miniTimerInterval);
        miniTimerInterval = null;
        playMiniTimerChime();
        showMiniFeedback('⏰ Süre doldu!', true);
        updateMiniTimerUI();
      }
    }, 1000);
  }

  function setMiniTimerSeconds(sec) {
    miniTimerTotalSec = sec;
    miniTimerRemainingSec = sec;
    if (miniTimerRunning) {
      miniTimerRunning = false;
      if (miniTimerInterval) clearInterval(miniTimerInterval);
      miniTimerInterval = null;
    }
    updateMiniTimerUI();
  }

  async function toggleMiniDrawer(panelName) {
    const drawer = document.getElementById('zk-mini-drawer');
    const studentPanel = document.getElementById('zk-mini-panel-student');
    const timerPanel = document.getElementById('zk-mini-panel-timer');
    const btnRandom = document.getElementById('zk-mini-random-btn');
    const btnTimer = document.getElementById('zk-mini-timer-btn');

    if (miniActiveDrawer === panelName) {
      miniActiveDrawer = null;
      if (drawer) drawer.style.display = 'none';
      if (btnRandom) btnRandom.classList.remove('active');
      if (btnTimer) btnTimer.classList.remove('active');
      if (isTauriDesktop() && miniBarActive) {
        await invokeTauri('resize_mini_bar', { width: 720, height: 66 }).catch(() => {});
      }
      return;
    }

    miniActiveDrawer = panelName;
    if (drawer) drawer.style.display = 'block';
    if (studentPanel) studentPanel.style.display = panelName === 'student' ? 'block' : 'none';
    if (timerPanel) timerPanel.style.display = panelName === 'timer' ? 'block' : 'none';
    if (btnRandom) btnRandom.classList.toggle('active', panelName === 'student');
    if (btnTimer) btnTimer.classList.toggle('active', panelName === 'timer');

    if (panelName === 'student') {
      populateMiniStudentDropdown();
    }

    if (isTauriDesktop() && miniBarActive) {
      const targetH = panelName === 'student' ? 215 : 148;
      await invokeTauri('resize_mini_bar', { width: 720, height: targetH }).catch(() => {});
    }
    if (window.safeCreateIcons) window.safeCreateIcons();
    else if (window.lucide) window.lucide.createIcons();
  }

  async function enterMiniBarMode(activeItem = null) {
    if (activeItem) miniActiveZKitap = activeItem;
    const bar = document.getElementById('zkitap-floating-minibar');
    if (!bar) return;

    miniBarActive = true;
    miniActiveDrawer = null;
    document.body.classList.add('zkitap-minibar-active');
    bar.style.display = 'flex';
    const drawer = document.getElementById('zk-mini-drawer');
    if (drawer) drawer.style.display = 'none';

    populateMiniBranchesAndStudents();
    updateMiniTimerUI();

    // Aktif Z-Kitap'ın anahtar kodu varsa mini çubukta göster
    const keyBtn = document.getElementById('zk-mini-copy-key-btn');
    const keyText = document.getElementById('zk-mini-key-text');
    if (keyBtn) {
      const hasKey = Boolean(miniActiveZKitap && miniActiveZKitap.accessKey);
      keyBtn.style.display = hasKey ? 'inline-flex' : 'none';
      if (hasKey && keyText) keyText.textContent = miniActiveZKitap.accessKey;
    }

    if (isTauriDesktop()) {
      await invokeTauri('set_mini_bar_mode', { enabled: true }).catch(() => {});
    }
    if (window.safeCreateIcons) window.safeCreateIcons();
    else if (window.lucide) window.lucide.createIcons();
  }

  async function exitMiniBarMode() {
    const bar = document.getElementById('zkitap-floating-minibar');
    miniBarActive = false;
    miniActiveDrawer = null;
    document.body.classList.remove('zkitap-minibar-active');
    if (bar) bar.style.display = 'none';
    const drawer = document.getElementById('zk-mini-drawer');
    if (drawer) drawer.style.display = 'none';

    if (isTauriDesktop()) {
      await invokeTauri('set_mini_bar_mode', { enabled: false }).catch(() => {});
    }
    renderShelf();
  }

  function bindEventsOnce() {
    if (isBound) return;
    isBound = true;

    document.getElementById('btn-zkitap-add')?.addEventListener('click', () => openAddEditModal(null));
    document.getElementById('btn-zkitap-scan-folder')?.addEventListener('click', handleScanFolderFlow);
    document.getElementById('btn-zkitap-capture-page')?.addEventListener('click', () => captureOpenWebviewPage(false));
    document.getElementById('btn-zkitap-enter-minibar')?.addEventListener('click', () => enterMiniBarMode(miniActiveZKitap));

    const autoMiniChk = document.getElementById('chk-zkitap-auto-minibar');
    if (autoMiniChk) {
      autoMiniChk.checked = isAutoMiniBarEnabled();
      autoMiniChk.addEventListener('change', () => {
        localStorage.setItem(AUTO_MINIBAR_STORAGE_KEY, autoMiniChk.checked ? 'true' : 'false');
      });
    }

    // Yüzer Mini Çubuk Olayları
    document.getElementById('zk-mini-drag-handle')?.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (isTauriDesktop()) {
        invokeTauri('start_window_drag').catch(() => {});
      }
    });
    document.getElementById('zk-mini-restore-btn')?.addEventListener('click', exitMiniBarMode);
    document.getElementById('zk-mini-random-btn')?.addEventListener('click', () => toggleMiniDrawer('student'));
    document.getElementById('zk-mini-timer-btn')?.addEventListener('click', () => toggleMiniDrawer('timer'));
    document.getElementById('zk-mini-capture-btn')?.addEventListener('click', () => captureOpenWebviewPage(true));
    document.getElementById('zk-mini-copy-key-btn')?.addEventListener('click', async () => {
      const k = miniActiveZKitap && miniActiveZKitap.accessKey;
      if (k && await copyTextToClipboard(k)) {
        showMiniFeedback(`🔑 ${k} panoya kopyalandı!`);
      }
    });
    document.getElementById('zk-mini-branch-select')?.addEventListener('change', () => {
      populateMiniStudentDropdown();
      renderMiniSelectedStudent(null);
    });
    document.getElementById('zk-mini-pick-random-now')?.addEventListener('click', pickRandomMiniStudent);
    document.getElementById('zk-mini-student-select')?.addEventListener('change', (e) => {
      const id = e.target.value;
      const stu = getMiniStudents().find(s => String(s.id) === String(id));
      renderMiniSelectedStudent(stu || null);
    });
    document.querySelectorAll('[data-mini-pt]').forEach(btn => {
      btn.addEventListener('click', () => giveMiniQuickPoint(btn.getAttribute('data-mini-pt')));
    });
    document.querySelectorAll('[data-mini-sec]').forEach(btn => {
      btn.addEventListener('click', () => setMiniTimerSeconds(parseInt(btn.getAttribute('data-mini-sec'), 10) || 120));
    });
    document.getElementById('zk-mini-timer-toggle')?.addEventListener('click', toggleMiniTimer);
    document.getElementById('zk-mini-timer-reset')?.addEventListener('click', () => setMiniTimerSeconds(miniTimerTotalSec));

    // Arama & Filtreler
    document.getElementById('zkitap-search-input')?.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderShelf();
    });

    document.querySelectorAll('[data-zk-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-zk-filter') || 'all';
        document.querySelectorAll('[data-zk-filter]').forEach(b => b.classList.toggle('active', b === btn));
        renderShelf();
      });
    });

    // Ekleme/Düzenleme Modalı
    document.getElementById('btn-zkitap-modal-close')?.addEventListener('click', closeAddEditModal);
    document.getElementById('btn-zkitap-modal-cancel')?.addEventListener('click', closeAddEditModal);
    document.getElementById('btn-zkitap-modal-save')?.addEventListener('click', saveModalForm);
    document.getElementById('btn-zk-browse-file')?.addEventListener('click', handleBrowseLocalFile);

    const modal = document.getElementById('zkitap-add-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeAddEditModal();
      });
      const setKind = (k) => {
        modal.setAttribute('data-active-kind', k);
        document.getElementById('zk-kind-btn-local')?.classList.toggle('active', k === 'local');
        document.getElementById('zk-kind-btn-web')?.classList.toggle('active', k === 'web');
        const lf = document.getElementById('zk-local-fields');
        const wf = document.getElementById('zk-web-fields');
        if (lf) lf.style.display = k === 'local' ? 'block' : 'none';
        if (wf) wf.style.display = k === 'web' ? 'block' : 'none';
      };
      document.getElementById('zk-kind-btn-local')?.addEventListener('click', () => setKind('local'));
      document.getElementById('zk-kind-btn-web')?.addEventListener('click', () => setKind('web'));

      modal.querySelectorAll('.zk-color-dot').forEach(dot => {
        dot.addEventListener('click', () => {
          const c = dot.getAttribute('data-color');
          const colorInput = document.getElementById('zk-input-color');
          if (colorInput && c) colorInput.value = c;
          modal.querySelectorAll('.zk-color-dot').forEach(d => d.classList.toggle('selected', d === dot));
        });
      });
    }

    // Klasör Tarama Modalı
    document.getElementById('btn-zkitap-scan-close')?.addEventListener('click', closeScanResultsModal);
    document.getElementById('btn-zkitap-scan-cancel')?.addEventListener('click', closeScanResultsModal);
    document.getElementById('btn-zkitap-scan-import')?.addEventListener('click', importSelectedScannedItems);
    const scanModal = document.getElementById('zkitap-scan-modal');
    if (scanModal) {
      scanModal.addEventListener('click', (e) => {
        if (e.target === scanModal) closeScanResultsModal();
      });
    }
  }

  function render() {
    bindEventsOnce();
    renderPortalsStrip();
    renderShelf();
    if (window.safeCreateIcons) window.safeCreateIcons();
    else if (window.lucide) window.lucide.createIcons();
  }

  window.ZKitapManager = {
    render,
    openAddEditModal,
    openWebZKitap,
    launchZKitapItem,
    captureOpenWebviewPage,
    enterMiniBarMode,
    exitMiniBarMode
  };
})(window);
