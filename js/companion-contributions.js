/**
 * Sınıf Asistanı — El Terminali: Sınıf Katkı & Tedarik Takip Modülü
 * Akıllı tahtadaki takip kartlarını (state.contributions) listeler,
 * öğrenci bazlı ödeme/teslimat/not günceller ve yeni takip kartı oluşturur.
 */
(function(window) {
  'use strict';

  const STORAGE_KEY = 'sinif_asistani_data';

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normBranch(val) {
    return String(val || '').replace(/[\/\-\s]/g, '').trim().toUpperCase();
  }

  function formatDateTR(dateStr) {
    if (!dateStr) return 'Belirtilmedi';
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length === 3) {
      return `${parts[2]}.${parts[1]}.${parts[0]}`;
    }
    return String(dateStr);
  }

  const CompanionContributions = {
    activeCampaignId: null,
    currentFilter: 'all', // 'all' | 'completed' | 'pending'
    searchQuery: '',
    editingCampaignId: null,
    modalType: 'material',

    getData() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            if (!Array.isArray(parsed.contributions)) parsed.contributions = [];
            return parsed;
          }
        }
      } catch (e) {}
      return { students: [], contributions: [] };
    },

    saveData(data) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {
        console.error('Katkı/Tedarik verisi kaydetme hatası:', e);
      }
    },

    getActiveStudents(dataObj = null) {
      const data = dataObj || this.getData();
      const allStudents = Array.isArray(data.students) ? data.students : [];
      const isClassTeacher = window.Companion && typeof window.Companion.isClassTeacher === 'function'
        ? window.Companion.isClassTeacher()
        : true;
      const activeSec = (window.Companion && window.Companion.activeSection) || '';

      let list = allStudents;
      if (!isClassTeacher && activeSec) {
        const normTarget = normBranch(activeSec);
        const filtered = allStudents.filter(s => {
          const b = normBranch(s && (s.branch || s.section || s.className));
          return !b || b === normTarget;
        });
        if (filtered.length > 0) list = filtered;
      }

      return [...list].sort((a, b) => {
        const na = parseInt(a && a.number, 10) || 0;
        const nb = parseInt(b && b.number, 10) || 0;
        if (na !== nb) return na - nb;
        return String((a && a.name) || '').localeCompare(String((b && b.name) || ''), 'tr');
      });
    },

    init() {
      const data = this.getData();
      if (this.activeCampaignId) {
        const exists = (data.contributions || []).some(c => c && String(c.id) === String(this.activeCampaignId));
        if (exists) {
          this.renderDetail();
          return;
        }
        this.activeCampaignId = null;
      }
      this.renderList();
    },

    handleBackButton() {
      if (this.activeCampaignId) {
        this.backToList();
      } else if (window.Companion && typeof window.Companion.showView === 'function') {
        window.Companion.showView('dashboard');
      }
    },

    backToList() {
      this.activeCampaignId = null;
      this.currentFilter = 'all';
      this.searchQuery = '';
      this.renderList();
    },

    openDetail(contribId) {
      this.activeCampaignId = String(contribId);
      this.currentFilter = 'all';
      this.searchQuery = '';
      this.renderDetail();
    },

    setFilter(filterVal) {
      this.currentFilter = ['completed', 'pending'].includes(filterVal) ? filterVal : 'all';
      this.renderDetail();
    },

    onSearchInput(val) {
      this.searchQuery = String(val || '').toLocaleLowerCase('tr-TR').trim();
      this.renderStudentRows();
    },

    renderIconsSafe() {
      if (window.Companion && typeof window.Companion.renderIcons === 'function') {
        window.Companion.renderIcons();
      } else if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    },

    vibrateSafe(pattern = 18) {
      if (window.Companion && typeof window.Companion.vibrate === 'function') {
        window.Companion.vibrate(pattern);
      }
    },

    showToastSafe(msg, type = 'info') {
      if (window.Companion && typeof window.Companion.showToast === 'function') {
        window.Companion.showToast(msg, type);
      }
    },

    pushSync(action, extra = {}) {
      if (window.CloudSync && typeof window.CloudSync.pushLiveContributionSync === 'function') {
        window.CloudSync.pushLiveContributionSync(action, extra);
      }
    },

    computeCampaignStats(item, students) {
      const records = (item && item.records && typeof item.records === 'object') ? item.records : {};
      let completedCount = 0;
      let pendingCount = 0;
      let totalCollectedMoney = 0;

      students.forEach(std => {
        const rec = records[std.id] || records[String(std.id)];
        if (rec && rec.status === 'completed') {
          completedCount++;
          if (item.type === 'money') {
            totalCollectedMoney += Number(rec.paidAmount) || Number(item.targetAmount) || 0;
          }
        } else if (rec && rec.status === 'partial') {
          pendingCount++;
          totalCollectedMoney += Number(rec.paidAmount) || 0;
        } else {
          pendingCount++;
        }
      });

      const totalStudents = students.length;
      const percent = totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0;
      const targetTotalMoney = item.type === 'money' ? ((Number(item.targetAmount) || 0) * totalStudents) : 0;

      return { totalStudents, completedCount, pendingCount, totalCollectedMoney, targetTotalMoney, percent };
    },

    renderList() {
      const listEl = document.getElementById('contrib-mobile-list-view');
      const detailEl = document.getElementById('contrib-mobile-detail-view');
      const titleEl = document.getElementById('contrib-view-title');
      const subEl = document.getElementById('contrib-view-subtitle');
      const newBtn = document.getElementById('btn-c-new-contrib');

      if (titleEl) titleEl.textContent = 'Katkı & Tedarik';
      if (subEl) subEl.textContent = 'Sınıf Takip Kartları';
      if (newBtn) newBtn.style.display = 'inline-flex';
      if (detailEl) detailEl.style.display = 'none';
      if (!listEl) return;
      listEl.style.display = 'block';

      const data = this.getData();
      const contributions = Array.isArray(data.contributions) ? data.contributions : [];
      const students = this.getActiveStudents(data);

      if (contributions.length === 0) {
        listEl.innerHTML = `
          <div class="c-setup-card" style="text-align: center; padding: 28px 16px;">
            <div class="c-card-icon-wrap primary" style="width: 54px; height: 54px; margin: 0 auto 12px; background: rgba(16, 185, 129, 0.16); color: #10b981;">
              <i data-lucide="package-check" style="width: 28px; height: 28px;"></i>
            </div>
            <h3 style="font-size: 15.5px; font-weight: 800; margin-bottom: 6px;">Henüz Takip Kartı Yok</h3>
            <p style="font-size: 12.5px; color: var(--c-text-muted); margin-bottom: 16px; line-height: 1.45;">
              Akıllı tahtada oluşturulan katkı/tedarik takip kartlarını çekebilir veya buradan yeni takip kartı oluşturabilirsiniz.
            </p>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <button type="button" class="c-btn c-btn-primary" style="width: 100%; justify-content: center; gap: 6px; padding: 11px; background: linear-gradient(135deg, #059669, #10b981);" onclick="window.CompanionContributions.openModal()">
                <i data-lucide="plus-circle" style="width: 16px; height: 16px;"></i>
                <span>Yeni Takip Kartı Oluştur</span>
              </button>
              <button type="button" class="c-btn c-btn-secondary" style="width: 100%; justify-content: center; gap: 6px; padding: 10px;" onclick="window.Companion.handleRefreshButton()">
                <i data-lucide="rotate-cw" style="width: 15px; height: 15px;"></i>
                <span>Masaüstünden Eşitle</span>
              </button>
            </div>
          </div>
        `;
        this.renderIconsSafe();
        return;
      }

      const cardsHtml = contributions.map(item => {
        const stats = this.computeCampaignStats(item, students);
        const isMoney = item.type === 'money';
        const badgeHtml = isMoney
          ? '<span class="c-contrib-badge is-money">💵 Ücret / Para</span>'
          : '<span class="c-contrib-badge is-material">📦 Malzeme / Tedarik</span>';
        const targetText = isMoney
          ? `Kişi Başı: ${Number(item.targetAmount) || 0} ₺`
          : esc(item.materialUnit || '1 Adet');

        return `
          <div class="c-contrib-card" onclick="window.CompanionContributions.openDetail('${esc(item.id)}')">
            <div class="c-contrib-card-top">
              <div style="min-width: 0; flex: 1;">
                <h3 class="c-contrib-card-title">${isMoney ? '💵' : '📦'} ${esc(item.title)}</h3>
                <div class="c-contrib-card-meta">
                  <span>${targetText}</span>
                  <span>•</span>
                  <span>Son: ${esc(formatDateTR(item.dueDate))}</span>
                </div>
              </div>
              ${badgeHtml}
            </div>

            <div class="c-contrib-progress-meta">
              <span>Teslim Eden: ${stats.completedCount} / ${stats.totalStudents}</span>
              <span>%${stats.percent}</span>
            </div>
            <div class="c-contrib-progress-wrap">
              <div class="c-contrib-progress-bar" style="width: ${stats.percent}%; background: ${isMoney ? '#10b981' : '#3b82f6'};"></div>
            </div>

            ${isMoney ? `
              <div style="font-size: 11.5px; color: #059669; font-weight: 800; margin-top: 6px;">
                Toplanan: ${stats.totalCollectedMoney} ₺ / Hedef: ${stats.targetTotalMoney} ₺
              </div>
            ` : ''}

            <div class="c-contrib-card-actions">
              <span style="font-size: 11.5px; font-weight: 800; color: #4f46e5; display: inline-flex; align-items: center; gap: 4px;">
                <i data-lucide="list-checks" style="width: 14px; height: 14px;"></i>
                <span>Öğrenci Listesini Aç</span>
              </span>
              <div style="display: flex; gap: 6px;">
                <button type="button" class="c-btn c-btn-secondary" style="padding: 5px 8px; font-size: 11px;" title="Düzenle" onclick="event.stopPropagation(); window.CompanionContributions.openModal('${esc(item.id)}')">
                  <i data-lucide="edit-3" style="width: 13px; height: 13px;"></i>
                </button>
                <button type="button" class="c-btn c-btn-secondary" style="padding: 5px 8px; font-size: 11px; color: #ef4444;" title="Sil" onclick="event.stopPropagation(); window.CompanionContributions.deleteCampaign('${esc(item.id)}')">
                  <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      listEl.innerHTML = `<div class="c-contrib-list">${cardsHtml}</div>`;
      this.renderIconsSafe();
    },

    renderDetail() {
      const listEl = document.getElementById('contrib-mobile-list-view');
      const detailEl = document.getElementById('contrib-mobile-detail-view');
      const titleEl = document.getElementById('contrib-view-title');
      const subEl = document.getElementById('contrib-view-subtitle');
      const newBtn = document.getElementById('btn-c-new-contrib');

      if (!detailEl) return;
      if (listEl) listEl.style.display = 'none';
      detailEl.style.display = 'block';
      if (newBtn) newBtn.style.display = 'none';

      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) {
        this.backToList();
        return;
      }

      const students = this.getActiveStudents(data);
      const stats = this.computeCampaignStats(item, students);
      const isMoney = item.type === 'money';

      if (titleEl) titleEl.textContent = item.title || 'Takip Detayı';
      if (subEl) {
        subEl.textContent = `${isMoney ? `Kişi Başı: ${Number(item.targetAmount) || 0} ₺` : (item.materialUnit || '1 Adet')} • Son: ${formatDateTR(item.dueDate)}`;
      }

      detailEl.innerHTML = `
        <div id="c-contrib-stats-holder">
          ${this.buildStatsAndControlsHTML(item, stats)}
        </div>
        <div style="display: flex; gap: 6px; margin-bottom: 10px; align-items: center;">
          <input type="text" id="c-contrib-search-input" class="c-input" placeholder="🔍 Öğrenci adı veya numarası ara..." value="${esc(this.searchQuery)}" oninput="window.CompanionContributions.onSearchInput(this.value)" style="flex: 1; height: 38px; font-size: 13px;" />
          <button type="button" class="c-btn c-btn-primary" style="height: 38px; padding: 0 11px; font-size: 11.5px; font-weight: 800; white-space: nowrap; background: linear-gradient(135deg, #059669, #10b981); display: inline-flex; align-items: center; gap: 4px;" onclick="window.CompanionContributions.markAllCompleted()">
            <i data-lucide="check-check" style="width: 14px; height: 14px;"></i>
            <span>Hepsi Tamam</span>
          </button>
        </div>
        <div id="c-contrib-students-holder" class="c-contrib-list"></div>
      `;

      this.renderStudentRows();
      this.renderIconsSafe();
    },

    buildStatsAndControlsHTML(item, stats) {
      const isMoney = item.type === 'money';
      return `
        ${item.description ? `
          <div style="background: rgba(59, 130, 246, 0.12); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 10px; padding: 8px 10px; font-size: 12px; color: #dbeafe; margin-bottom: 10px;">
            ${esc(item.description)}
          </div>
        ` : ''}
        <div class="c-contrib-stats-grid">
          <div class="c-contrib-stat-chip">
            <div class="c-contrib-stat-val">${stats.totalStudents}</div>
            <div class="c-contrib-stat-lbl">Toplam</div>
          </div>
          <div class="c-contrib-stat-chip">
            <div class="c-contrib-stat-val" style="color: #34d399;">${stats.completedCount}</div>
            <div class="c-contrib-stat-lbl">${isMoney ? 'Ödedi' : 'Getirdi'}</div>
          </div>
          <div class="c-contrib-stat-chip">
            <div class="c-contrib-stat-val" style="color: #fbbf24;">${stats.pendingCount}</div>
            <div class="c-contrib-stat-lbl">Bekliyor</div>
          </div>
          <div class="c-contrib-stat-chip">
            <div class="c-contrib-stat-val" style="color: #60a5fa;">${isMoney ? `${stats.totalCollectedMoney} ₺` : `%${stats.percent}`}</div>
            <div class="c-contrib-stat-lbl">${isMoney ? 'Toplanan' : 'Oran'}</div>
          </div>
        </div>

        <div class="c-contrib-filter-row">
          <button type="button" class="c-contrib-filter-btn ${this.currentFilter === 'all' ? 'active' : ''}" onclick="window.CompanionContributions.setFilter('all')">
            Tümü (${stats.totalStudents})
          </button>
          <button type="button" class="c-contrib-filter-btn ${this.currentFilter === 'completed' ? 'active' : ''}" onclick="window.CompanionContributions.setFilter('completed')">
            ${isMoney ? 'Ödedi' : 'Getirdi'} (${stats.completedCount})
          </button>
          <button type="button" class="c-contrib-filter-btn ${this.currentFilter === 'pending' ? 'active' : ''}" onclick="window.CompanionContributions.setFilter('pending')">
            Bekliyor (${stats.pendingCount})
          </button>
        </div>
      `;
    },

    refreshDetailStatsHeader() {
      const holder = document.getElementById('c-contrib-stats-holder');
      if (!holder || !this.activeCampaignId) return;
      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) return;
      const students = this.getActiveStudents(data);
      const stats = this.computeCampaignStats(item, students);
      holder.innerHTML = this.buildStatsAndControlsHTML(item, stats);
    },

    renderStudentRows() {
      const holder = document.getElementById('c-contrib-students-holder');
      if (!holder) return;

      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) return;

      const students = this.getActiveStudents(data);
      const records = (item.records && typeof item.records === 'object') ? item.records : {};
      const isMoney = item.type === 'money';

      const filtered = students.filter(std => {
        const rec = records[std.id] || records[String(std.id)] || { status: 'pending' };
        if (this.currentFilter === 'completed' && rec.status !== 'completed') return false;
        if (this.currentFilter === 'pending' && rec.status === 'completed') return false;
        if (this.searchQuery) {
          const fullName = `${std.name || ''} ${std.surname || ''}`.toLocaleLowerCase('tr-TR');
          const num = String(std.number || '').toLowerCase();
          if (!fullName.includes(this.searchQuery) && !num.includes(this.searchQuery)) return false;
        }
        return true;
      });

      if (filtered.length === 0) {
        holder.innerHTML = `
          <div class="c-setup-card" style="text-align: center; padding: 24px 14px;">
            <p style="font-size: 13px; color: var(--c-text-muted); margin: 0;">Kriterlere uygun öğrenci bulunamadı.</p>
          </div>
        `;
        return;
      }

      holder.innerHTML = filtered.map(std => {
        const rec = records[std.id] || records[String(std.id)] || { status: 'pending', paidAmount: 0, note: '' };
        const stuIdEsc = esc(std.id);
        const amountVal = (rec.status === 'completed' && !rec.paidAmount) ? (Number(item.targetAmount) || 0) : (Number(rec.paidAmount) || 0);

        const statusButtonsHtml = isMoney ? `
          <div class="c-contrib-status-group">
            <button type="button" class="c-contrib-status-btn ${rec.status === 'completed' ? 'active is-completed' : ''}" onclick="window.CompanionContributions.setStudentStatus('${stuIdEsc}', 'completed')">
              ✓ Ödedi
            </button>
            <button type="button" class="c-contrib-status-btn ${rec.status === 'partial' ? 'active is-partial' : ''}" onclick="window.CompanionContributions.setStudentStatus('${stuIdEsc}', 'partial')">
              ⏳ Kısmi
            </button>
            <button type="button" class="c-contrib-status-btn ${rec.status === 'pending' ? 'active is-pending' : ''}" onclick="window.CompanionContributions.setStudentStatus('${stuIdEsc}', 'pending')">
              ✕ Bekliyor
            </button>
          </div>
        ` : `
          <div class="c-contrib-status-group">
            <button type="button" class="c-contrib-status-btn ${rec.status === 'completed' ? 'active is-completed' : ''}" onclick="window.CompanionContributions.setStudentStatus('${stuIdEsc}', 'completed')">
              ✓ Getirdi
            </button>
            <button type="button" class="c-contrib-status-btn ${rec.status === 'pending' ? 'active is-pending' : ''}" onclick="window.CompanionContributions.setStudentStatus('${stuIdEsc}', 'pending')">
              ✕ Bekliyor
            </button>
          </div>
        `;

        return `
          <div class="c-contrib-stu-card">
            <div class="c-contrib-stu-head">
              <div class="c-contrib-stu-name">${esc(std.name)} ${esc(std.surname || '')}</div>
              <div class="c-contrib-stu-sub">No: ${esc(std.number || '-')}${std.branch ? ` • ${esc(std.branch)}` : ''}</div>
            </div>
            ${statusButtonsHtml}
            <div class="c-contrib-inline-inputs">
              ${isMoney ? `
                <div class="c-contrib-amount-wrap">
                  <input type="number" class="c-contrib-amount-input" min="0" value="${amountVal}" inputmode="numeric" onchange="window.CompanionContributions.onPaidAmountChanged('${stuIdEsc}', this.value)" />
                  <span style="font-size: 12px; font-weight: 800; color: #64748b;">₺</span>
                </div>
              ` : ''}
              <input type="text" class="c-contrib-note-input" placeholder="Not ekleyin..." value="${esc(rec.note || '')}" onchange="window.CompanionContributions.onNoteChanged('${stuIdEsc}', this.value)" />
            </div>
          </div>
        `;
      }).join('');
    },

    buildCampaignMeta(item) {
      return {
        id: item.id,
        title: item.title,
        type: item.type || 'material',
        targetAmount: Number(item.targetAmount) || 0,
        materialUnit: item.materialUnit || '1 Adet',
        dueDate: item.dueDate || '',
        description: item.description || '',
        createdAt: item.createdAt || new Date().toISOString()
      };
    },

    setStudentStatus(studentId, newStatus) {
      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) return;

      const students = this.getActiveStudents(data);
      const stu = students.find(s => String(s.id) === String(studentId));
      if (!item.records || typeof item.records !== 'object') item.records = {};

      const curRec = item.records[studentId] || {};
      let paid = Number(curRec.paidAmount) || 0;
      if (newStatus === 'completed') {
        paid = item.type === 'money' ? (Number(item.targetAmount) || 0) : 0;
      } else if (newStatus === 'pending') {
        paid = 0;
      }

      const nextRec = {
        status: newStatus,
        paidAmount: paid,
        note: curRec.note || '',
        date: new Date().toISOString().slice(0, 10)
      };
      item.records[studentId] = nextRec;
      this.saveData(data);
      this.vibrateSafe(15);

      this.refreshDetailStatsHeader();
      this.renderStudentRows();

      this.pushSync('update_student', {
        contribId: item.id,
        campaignMeta: this.buildCampaignMeta(item),
        studentId,
        studentName: stu ? `${stu.name || ''} ${stu.surname || ''}`.trim() : '',
        studentNo: stu ? (stu.number || '') : '',
        record: nextRec
      });
    },

    onPaidAmountChanged(studentId, rawVal) {
      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) return;

      const students = this.getActiveStudents(data);
      const stu = students.find(s => String(s.id) === String(studentId));
      if (!item.records || typeof item.records !== 'object') item.records = {};

      const curRec = item.records[studentId] || {};
      const newPaid = Math.max(0, Number(rawVal) || 0);
      const targetAmt = Number(item.targetAmount) || 0;
      let newStatus = curRec.status || 'pending';
      if (newPaid >= targetAmt && targetAmt > 0) {
        newStatus = 'completed';
      } else if (newPaid > 0 && newPaid < targetAmt) {
        newStatus = 'partial';
      } else if (newPaid === 0) {
        newStatus = 'pending';
      }

      const nextRec = {
        status: newStatus,
        paidAmount: newPaid,
        note: curRec.note || '',
        date: new Date().toISOString().slice(0, 10)
      };
      item.records[studentId] = nextRec;
      this.saveData(data);
      this.refreshDetailStatsHeader();
      this.renderStudentRows();

      this.pushSync('update_student', {
        contribId: item.id,
        campaignMeta: this.buildCampaignMeta(item),
        studentId,
        studentName: stu ? `${stu.name || ''} ${stu.surname || ''}`.trim() : '',
        studentNo: stu ? (stu.number || '') : '',
        record: nextRec
      });
    },

    onNoteChanged(studentId, rawNote) {
      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) return;

      const students = this.getActiveStudents(data);
      const stu = students.find(s => String(s.id) === String(studentId));
      if (!item.records || typeof item.records !== 'object') item.records = {};

      const curRec = item.records[studentId] || {};
      const nextRec = {
        status: curRec.status || 'pending',
        paidAmount: Number(curRec.paidAmount) || 0,
        note: String(rawNote || '').trim(),
        date: curRec.date || new Date().toISOString().slice(0, 10)
      };
      item.records[studentId] = nextRec;
      this.saveData(data);

      this.pushSync('update_student', {
        contribId: item.id,
        campaignMeta: this.buildCampaignMeta(item),
        studentId,
        studentName: stu ? `${stu.name || ''} ${stu.surname || ''}`.trim() : '',
        studentNo: stu ? (stu.number || '') : '',
        record: nextRec
      });
    },

    markAllCompleted() {
      const data = this.getData();
      const item = (data.contributions || []).find(c => c && String(c.id) === String(this.activeCampaignId));
      if (!item) return;

      const students = this.getActiveStudents(data);
      if (students.length === 0) return;
      if (!confirm(`Tüm öğrencileri (${students.length} öğrenci) "${item.type === 'money' ? 'Ödedi' : 'Getirdi'}" olarak işaretlemek istiyor musunuz?`)) {
        return;
      }

      if (!item.records || typeof item.records !== 'object') item.records = {};
      const today = new Date().toISOString().slice(0, 10);
      const paidAmt = item.type === 'money' ? (Number(item.targetAmount) || 0) : 0;
      const stuEntries = [];

      students.forEach(std => {
        const prev = item.records[std.id] || {};
        item.records[std.id] = {
          status: 'completed',
          paidAmount: paidAmt,
          note: prev.note || '',
          date: today
        };
        stuEntries.push({
          studentId: std.id,
          studentName: `${std.name || ''} ${std.surname || ''}`.trim(),
          studentNo: std.number || ''
        });
      });

      this.saveData(data);
      this.vibrateSafe([25, 20, 25]);
      this.showToastSafe('Tüm öğrenciler tamamlandı olarak işaretlendi.', 'success');
      this.renderDetail();

      this.pushSync('batch_status', {
        contribId: item.id,
        campaignMeta: this.buildCampaignMeta(item),
        studentIds: stuEntries.map(s => s.studentId),
        students: stuEntries,
        status: 'completed',
        paidAmount: paidAmt
      });
    },

    openModal(contribId = null) {
      const modal = document.getElementById('companion-contrib-modal');
      if (!modal) return;

      const titleHeader = document.getElementById('c-contrib-modal-title');
      const titleInput = document.getElementById('c-contrib-title');
      const matInput = document.getElementById('c-contrib-material-unit');
      const amtInput = document.getElementById('c-contrib-target-amount');
      const dueInput = document.getElementById('c-contrib-due-date');
      const descInput = document.getElementById('c-contrib-description');

      this.editingCampaignId = contribId ? String(contribId) : null;

      if (this.editingCampaignId) {
        const data = this.getData();
        const existing = (data.contributions || []).find(c => c && String(c.id) === this.editingCampaignId);
        if (existing) {
          if (titleHeader) titleHeader.textContent = 'Takip Kartını Düzenle';
          if (titleInput) titleInput.value = existing.title || '';
          if (matInput) matInput.value = existing.materialUnit || '1 Adet';
          if (amtInput) amtInput.value = existing.targetAmount || '';
          if (dueInput) dueInput.value = existing.dueDate || '';
          if (descInput) descInput.value = existing.description || '';
          this.selectModalType(existing.type || 'material');
        }
      } else {
        if (titleHeader) titleHeader.textContent = 'Yeni Takip Kartı';
        if (titleInput) titleInput.value = '';
        if (matInput) matInput.value = '1 Top A4 Kağıdı';
        if (amtInput) amtInput.value = '';
        if (dueInput) dueInput.value = '';
        if (descInput) descInput.value = '';
        this.selectModalType('material');
      }

      modal.style.display = 'flex';
      this.renderIconsSafe();
    },

    closeModal() {
      const modal = document.getElementById('companion-contrib-modal');
      if (modal) modal.style.display = 'none';
      this.editingCampaignId = null;
    },

    selectModalType(type) {
      this.modalType = type === 'money' ? 'money' : 'material';
      const btnMat = document.getElementById('c-contrib-type-btn-material');
      const btnMon = document.getElementById('c-contrib-type-btn-money');
      const grpMat = document.getElementById('c-contrib-material-group');
      const grpMon = document.getElementById('c-contrib-money-group');

      if (btnMat) btnMat.classList.toggle('active', this.modalType === 'material');
      if (btnMon) btnMon.classList.toggle('active', this.modalType === 'money');
      if (grpMat) grpMat.style.display = this.modalType === 'material' ? 'block' : 'none';
      if (grpMon) grpMon.style.display = this.modalType === 'money' ? 'block' : 'none';
    },

    saveCampaign() {
      const titleInput = document.getElementById('c-contrib-title');
      const matInput = document.getElementById('c-contrib-material-unit');
      const amtInput = document.getElementById('c-contrib-target-amount');
      const dueInput = document.getElementById('c-contrib-due-date');
      const descInput = document.getElementById('c-contrib-description');

      const title = (titleInput ? titleInput.value : '').trim();
      if (!title) {
        this.showToastSafe('⚠️ Lütfen bir takip başlığı girin.', 'warning');
        return;
      }

      const type = this.modalType === 'money' ? 'money' : 'material';
      const targetAmount = Number(amtInput ? amtInput.value : 0) || 0;
      const materialUnit = ((matInput ? matInput.value : '').trim()) || '1 Adet';
      const dueDate = (dueInput ? dueInput.value : '').trim();
      const description = (descInput ? descInput.value : '').trim();

      const data = this.getData();
      if (!Array.isArray(data.contributions)) data.contributions = [];

      let savedItem = null;
      if (this.editingCampaignId) {
        const idx = data.contributions.findIndex(c => c && String(c.id) === this.editingCampaignId);
        if (idx !== -1) {
          savedItem = {
            ...data.contributions[idx],
            title,
            type,
            targetAmount,
            materialUnit,
            dueDate,
            description
          };
          data.contributions[idx] = savedItem;
        }
      }

      if (!savedItem) {
        savedItem = {
          id: 'contrib_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
          title,
          type,
          targetAmount,
          materialUnit,
          dueDate,
          description,
          createdAt: new Date().toISOString(),
          records: {}
        };
        data.contributions.push(savedItem);
      }

      this.saveData(data);
      this.closeModal();
      this.vibrateSafe(25);
      this.showToastSafe('✅ Takip kartı kaydedildi ve tahtaya iletildi.', 'success');
      this.init();

      this.pushSync('upsert_campaign', { campaign: savedItem });
    },

    deleteCampaign(contribId) {
      const data = this.getData();
      const target = (data.contributions || []).find(c => c && String(c.id) === String(contribId));
      if (!target) return;

      if (!confirm(`"${target.title}" takip kartını silmek istediğinize emin misiniz?`)) {
        return;
      }

      data.contributions = (data.contributions || []).filter(c => c && String(c.id) !== String(contribId));
      if (String(this.activeCampaignId) === String(contribId)) {
        this.activeCampaignId = null;
      }
      this.saveData(data);
      this.showToastSafe('Takip kartı silindi.', 'info');
      this.renderList();

      this.pushSync('delete_campaign', { contribId: target.id });
    },

    handleRemoteContributionSync(payload) {
      if (!payload || !payload.action) return;
      const data = this.getData();
      if (!Array.isArray(data.contributions)) data.contributions = [];

      if (payload.action === 'upsert_campaign' && payload.campaign && payload.campaign.id) {
        const inc = payload.campaign;
        const idx = data.contributions.findIndex(c => c && String(c.id) === String(inc.id));
        if (idx >= 0) {
          data.contributions[idx] = {
            ...data.contributions[idx],
            ...inc,
            records: { ...(data.contributions[idx].records || {}), ...(inc.records || {}) }
          };
        } else {
          data.contributions.push(inc);
        }
      } else if (payload.action === 'update_student' && payload.contribId && payload.studentId && payload.record) {
        let target = data.contributions.find(c => c && String(c.id) === String(payload.contribId));
        if (!target && payload.campaignMeta) {
          target = { ...payload.campaignMeta, records: {} };
          data.contributions.push(target);
        }
        if (target) {
          if (!target.records) target.records = {};
          target.records[payload.studentId] = payload.record;
        }
      } else if (payload.action === 'batch_status' && payload.contribId && Array.isArray(payload.studentIds)) {
        const target = data.contributions.find(c => c && String(c.id) === String(payload.contribId));
        if (target) {
          if (!target.records) target.records = {};
          const today = new Date().toISOString().slice(0, 10);
          payload.studentIds.forEach(sid => {
            const prev = target.records[sid] || {};
            target.records[sid] = {
              status: payload.status || 'completed',
              paidAmount: Number(payload.paidAmount) || 0,
              note: prev.note || '',
              date: today
            };
          });
        }
      } else if (payload.action === 'delete_campaign' && payload.contribId) {
        data.contributions = data.contributions.filter(c => c && String(c.id) !== String(payload.contribId));
        if (String(this.activeCampaignId) === String(payload.contribId)) {
          this.activeCampaignId = null;
        }
      }

      this.saveData(data);
      if (window.Companion && window.Companion.currentView === 'contributions') {
        this.init();
      }
    }
  };

  window.CompanionContributions = CompanionContributions;
})(window);
