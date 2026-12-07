(() => {
  let selectedStudentIds = new Set();
  let currentBehaviorType = 'positive'; // positive veya development
  let studentSearchQuery = '';
  let toastCallback = null;
  let audioCtx = null;
  let listenersBound = false;

  // DOM Elements
  let modal, stepStudents, stepBehaviors, studentSearchInput;
  let btnSelectAll, selectAllLabel, btnClearSelection;
  let studentsGrid, btnBack, targetNameDisplay, selectedPreview;
  let tabPositive, tabDevelopment, behaviorGrid;
  let selectionInfo, btnProceed, proceedCountPill;
  let btnCloseHeader, btnCloseFooter;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initAudio() {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    } catch (e) {
      console.warn('Failed to initialize AudioContext for point chimes:', e);
    }
  }

  function playPointUpSound() {
    initAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      // High-pitched sweet double chime: E6 (1318.51Hz) and A6 (1760.00Hz)
      const notes = [1318.51, 1760.00];
      notes.forEach((freq, idx) => {
        const time = now + idx * 0.08;
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, time);
        gainNode.gain.setValueAtTime(0, time);
        gainNode.gain.linearRampToValueAtTime(0.15, time + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.4);
      });
    } catch (e) {
      console.warn('Point up sound failed:', e);
    }
  }

  function playPointDownSound() {
    initAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      // Warning double chime: C5 (523.25Hz) and G4 (392.00Hz)
      const notes = [523.25, 392.00];
      notes.forEach((freq, idx) => {
        const time = now + idx * 0.12;
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        gainNode.gain.setValueAtTime(0, time);
        gainNode.gain.linearRampToValueAtTime(0.08, time + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.45);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.5);
      });
    } catch (e) {
      console.warn('Point down sound failed:', e);
    }
  }

  function cacheDomElements() {
    modal = document.getElementById('modal-quick-give-point');
    if (!modal) return false;

    stepStudents = document.getElementById('quick-point-step-students');
    stepBehaviors = document.getElementById('quick-point-step-behaviors');
    studentSearchInput = document.getElementById('quick-point-student-search');
    btnSelectAll = document.getElementById('btn-quick-point-select-all');
    selectAllLabel = document.getElementById('quick-point-select-all-label');
    btnClearSelection = document.getElementById('btn-quick-point-clear-selection');
    studentsGrid = document.getElementById('quick-point-students-grid');
    btnBack = document.getElementById('btn-quick-point-back');
    targetNameDisplay = document.getElementById('quick-point-target-name');
    selectedPreview = document.getElementById('quick-point-selected-preview');
    tabPositive = document.getElementById('quick-point-tab-positive');
    tabDevelopment = document.getElementById('quick-point-tab-development');
    behaviorGrid = document.getElementById('quick-point-behavior-grid');
    selectionInfo = document.getElementById('quick-point-selection-info');
    btnProceed = document.getElementById('btn-quick-point-proceed');
    proceedCountPill = document.getElementById('quick-point-proceed-count');
    btnCloseHeader = document.getElementById('btn-close-quick-point-modal');
    btnCloseFooter = document.getElementById('btn-close-quick-point-modal-footer');
    return true;
  }

  function closeModal() {
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
    selectedStudentIds.clear();
  }

  function getFilteredStudents() {
    const state = stateManager.loadState();
    const allStudents = state.students || [];
    const selectBranch = document.getElementById('dash-select-branch');
    const branchFilter = selectBranch ? selectBranch.value : 'all';
    const query = studentSearchQuery.trim().toLowerCase('tr');

    const filtered = allStudents.filter(s => {
      const fullName = `${s.name || ''} ${s.surname || ''}`.toLowerCase('tr');
      const numberStr = String(s.number || '').toLowerCase('tr');
      const matchesQuery = !query || fullName.includes(query) || numberStr.includes(query);
      const matchesBranch = state.educationLevel === 'primary' || branchFilter === 'all' || s.branch === branchFilter;
      return matchesQuery && matchesBranch;
    });

    filtered.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));
    return { state, branchFilter, allStudents, filtered };
  }

  function updateSelectionUI() {
    const count = selectedStudentIds.size;
    const { filtered } = getFilteredStudents();
    const selectableVisible = filtered.filter(s => !stateManager.isStudentAbsent(s.id));
    const allVisibleSelected =
      selectableVisible.length > 0 &&
      selectableVisible.every(s => selectedStudentIds.has(String(s.id)));

    if (selectAllLabel) {
      selectAllLabel.textContent = allVisibleSelected ? 'Seçimi Kaldır' : 'Tümünü Seç';
    }
    if (btnClearSelection) {
      btnClearSelection.style.display = count > 0 ? 'flex' : 'none';
    }

    if (btnProceed) {
      btnProceed.disabled = count === 0;
    }
    if (proceedCountPill) {
      proceedCountPill.textContent = String(count);
      proceedCountPill.style.display = count > 0 ? 'inline-flex' : 'none';
    }

    const isStepBehaviorsVisible = stepBehaviors && stepBehaviors.style.display !== 'none';
    if (selectionInfo && !isStepBehaviorsVisible) {
      if (count === 0) {
        selectionInfo.textContent = 'Puan vermek istediğiniz öğrencileri işaretleyin.';
        selectionInfo.classList.remove('has-selection');
      } else {
        selectionInfo.textContent = `${count} öğrenci seçildi. Puan vermek için "Puan Ver" butonuna basın.`;
        selectionInfo.classList.add('has-selection');
      }
    }
  }

  function goToBehaviorStep() {
    if (selectedStudentIds.size === 0) {
      const notify = toastCallback || window.showToast;
      if (notify) notify('Lütfen en az bir öğrenci seçin.', 'warning');
      return;
    }

    const { allStudents, state, branchFilter } = getFilteredStudents();
    const presentInScope = allStudents.filter(s => {
      const matchesBranch = state.educationLevel === 'primary' || branchFilter === 'all' || s.branch === branchFilter;
      return matchesBranch && !stateManager.isStudentAbsent(s.id);
    });
    const selectedStudents = allStudents
      .filter(s => selectedStudentIds.has(String(s.id)) && !stateManager.isStudentAbsent(s.id))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));

    if (selectedStudents.length === 0) {
      const notify = toastCallback || window.showToast;
      if (notify) notify('Seçili aktif öğrenci bulunamadı.', 'warning');
      return;
    }

    if (targetNameDisplay) {
      if (selectedStudents.length === 1) {
        targetNameDisplay.textContent = `${selectedStudents[0].name} ${selectedStudents[0].surname}`;
      } else if (presentInScope.length > 0 && selectedStudents.length === presentInScope.length) {
        targetNameDisplay.textContent = `Tüm Sınıf (${selectedStudents.length} öğrenci)`;
      } else {
        targetNameDisplay.textContent = `${selectedStudents.length} Seçili Öğrenci`;
      }
    }

    if (selectedPreview) {
      selectedPreview.innerHTML = selectedStudents.map(student => {
        const initials = `${(student.name || '')[0] || ''}${(student.surname || '')[0] || ''}`;
        const avatar = student.photo
          ? `<img src="${student.photo}" alt="${escapeHtml(student.name)}">`
          : `<span class="qp-chip-initials" style="${
              student.gender === 'female'
                ? 'background: rgba(236, 72, 153, 0.16); color: #db2777;'
                : 'background: var(--primary-light); color: var(--primary);'
            }">${escapeHtml(initials)}</span>`;
        return `<span class="quick-point-selected-chip">${avatar}<span>${escapeHtml(student.name)} ${escapeHtml(student.surname)}</span></span>`;
      }).join('');
    }

    if (stepStudents) stepStudents.style.display = 'none';
    if (stepBehaviors) stepBehaviors.style.display = 'block';
    if (btnProceed) btnProceed.style.display = 'none';
    if (selectionInfo) {
      selectionInfo.textContent = 'Davranış biçimini seçerek puanı uygulayın.';
      selectionInfo.classList.add('has-selection');
    }

    // Varsayılan olarak Olumlu (+) sekmesini aç
    currentBehaviorType = 'positive';
    if (tabPositive) tabPositive.classList.add('active');
    if (tabDevelopment) tabDevelopment.classList.remove('active');

    renderQuickPointBehaviors();
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function backToStudentStep() {
    if (stepBehaviors) stepBehaviors.style.display = 'none';
    if (stepStudents) stepStudents.style.display = 'block';
    if (btnProceed) btnProceed.style.display = 'inline-flex';
    updateSelectionUI();
  }

  function bindEvents() {
    if (listenersBound || !modal) return;
    listenersBound = true;

    if (btnCloseHeader) btnCloseHeader.addEventListener('click', closeModal);
    if (btnCloseFooter) btnCloseFooter.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
        closeModal();
      }
    });

    if (studentSearchInput) {
      studentSearchInput.addEventListener('input', (e) => {
        studentSearchQuery = e.target.value || '';
        renderQuickPointStudents();
      });
    }

    if (btnSelectAll) {
      btnSelectAll.addEventListener('click', () => {
        const { filtered } = getFilteredStudents();
        const selectableVisible = filtered.filter(s => !stateManager.isStudentAbsent(s.id));
        if (selectableVisible.length === 0) return;

        const allVisibleSelected = selectableVisible.every(s => selectedStudentIds.has(String(s.id)));
        if (allVisibleSelected) {
          selectableVisible.forEach(s => selectedStudentIds.delete(String(s.id)));
        } else {
          selectableVisible.forEach(s => selectedStudentIds.add(String(s.id)));
        }
        renderQuickPointStudents();
      });
    }

    if (btnClearSelection) {
      btnClearSelection.addEventListener('click', () => {
        selectedStudentIds.clear();
        renderQuickPointStudents();
      });
    }

    if (btnProceed) {
      btnProceed.addEventListener('click', goToBehaviorStep);
    }

    if (btnBack) {
      btnBack.addEventListener('click', backToStudentStep);
    }

    if (tabPositive && tabDevelopment) {
      tabPositive.addEventListener('click', () => {
        tabPositive.classList.add('active');
        tabDevelopment.classList.remove('active');
        currentBehaviorType = 'positive';
        renderQuickPointBehaviors();
      });

      tabDevelopment.addEventListener('click', () => {
        tabDevelopment.classList.add('active');
        tabPositive.classList.remove('active');
        currentBehaviorType = 'development';
        renderQuickPointBehaviors();
      });
    }
  }

  function setupPerformanceTab(showToast) {
    toastCallback = showToast;
    if (!cacheDomElements()) return;
    bindEvents();
  }

  // Globally exposed trigger
  window.openQuickGivePointModal = function() {
    initAudio();
    if (!cacheDomElements()) return;
    bindEvents();

    modal.style.display = 'flex';
    modal.classList.add('active');

    // Reset state & views
    selectedStudentIds.clear();
    studentSearchQuery = '';
    if (studentSearchInput) studentSearchInput.value = '';
    if (stepStudents) stepStudents.style.display = 'block';
    if (stepBehaviors) stepBehaviors.style.display = 'none';
    if (btnProceed) btnProceed.style.display = 'inline-flex';

    renderQuickPointStudents();
    if (window.safeCreateIcons) window.safeCreateIcons();
  };

  function renderQuickPointStudents() {
    if (!studentsGrid) return;
    studentsGrid.innerHTML = '';

    const { allStudents, filtered } = getFilteredStudents();

    if (allStudents.length === 0) {
      studentsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted); font-weight: 500;">
          Sınıfta öğrenci bulunamadı. Lütfen önce öğrenci ekleyin.
        </div>
      `;
      updateSelectionUI();
      return;
    }

    if (filtered.length === 0) {
      studentsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted); font-weight: 500;">
          Arama sonucuyla eşleşen öğrenci bulunamadı.
        </div>
      `;
      updateSelectionUI();
      return;
    }

    const activeWeekId = stateManager.getSelectedWeek();
    const checkSvg = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

    filtered.forEach(student => {
      const studentIdStr = String(student.id);
      const weeklyScore = stateManager.getStudentWeeklyScore(student.id, activeWeekId);
      const initials = `${(student.name || '')[0] || ''}${(student.surname || '')[0] || ''}`;
      const isAbsentToday = stateManager.isStudentAbsent(student.id);
      const isSelected = !isAbsentToday && selectedStudentIds.has(studentIdStr);

      const avatarHtml = student.photo
        ? `<img src="${student.photo}" class="quick-point-avatar" alt="${escapeHtml(student.name)} ${escapeHtml(student.surname)}">`
        : `<div class="quick-point-avatar-fallback" style="${
            student.gender === 'female'
              ? 'background-color: rgba(236, 72, 153, 0.12); color: rgb(236, 72, 153);'
              : 'background-color: var(--primary-light); color: var(--primary);'
          }">${escapeHtml(initials)}</div>`;

      let weeklyScoreClass = '';
      if (weeklyScore > 0) weeklyScoreClass = 'completed';
      else if (weeklyScore < 0) weeklyScoreClass = 'missing';

      const card = document.createElement('div');
      card.className = 'quick-point-student-card';
      if (isSelected) card.classList.add('is-selected');
      if (isAbsentToday) card.classList.add('is-absent');
      card.setAttribute('role', 'checkbox');
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      if (!isAbsentToday) card.setAttribute('tabindex', '0');

      card.innerHTML = `
        ${isAbsentToday
          ? `<span style="position: absolute; top: 7px; left: 7px; font-size: 0.62rem; padding: 0.12rem 0.38rem; background: var(--danger); color: white; border-radius: 5px; font-weight: 700;">YOK</span>`
          : `<span class="quick-point-check-badge" aria-hidden="true">${checkSvg}</span>`
        }
        ${avatarHtml}
        <div class="quick-point-student-name" title="${escapeHtml(student.name)} ${escapeHtml(student.surname)}">${escapeHtml(student.name)} ${escapeHtml(student.surname)}</div>
        <div class="quick-point-student-no">No: ${escapeHtml(student.number || '-')}</div>
        <span class="status-badge ${weeklyScoreClass}" style="position: absolute; top: 7px; right: 7px; font-size: 0.7rem; padding: 0.1rem 0.35rem; min-width: 24px; text-align: center;">${weeklyScore >= 0 ? '+' : ''}${weeklyScore}</span>
      `;

      if (!isAbsentToday) {
        const toggleSelection = () => {
          if (selectedStudentIds.has(studentIdStr)) {
            selectedStudentIds.delete(studentIdStr);
            card.classList.remove('is-selected');
            card.setAttribute('aria-checked', 'false');
          } else {
            selectedStudentIds.add(studentIdStr);
            card.classList.add('is-selected');
            card.setAttribute('aria-checked', 'true');
          }
          updateSelectionUI();
        };

        card.addEventListener('click', toggleSelection);
        card.addEventListener('keydown', (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            toggleSelection();
          }
        });
      }

      studentsGrid.appendChild(card);
    });

    updateSelectionUI();
  }

  function renderQuickPointBehaviors() {
    if (!behaviorGrid) return;
    behaviorGrid.innerHTML = '';

    const behaviorsList = (stateManager.getPerformanceBehaviors()[currentBehaviorType]) || [];

    if (behaviorsList.length === 0) {
      behaviorGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 1.5rem; color: var(--text-muted); font-weight: 500;">
          Bu kategoride tanımlı davranış bulunamadı.
        </div>
      `;
      return;
    }

    behaviorsList.forEach(bh => {
      const card = document.createElement('div');
      card.className = `behavior-card ${currentBehaviorType}`;

      const pointSign = bh.point >= 0 ? '+' : '';
      const pointsText = `${pointSign}${bh.point} Puan`;

      card.innerHTML = `
        <div class="behavior-icon" style="font-size: 1.5rem;">${escapeHtml(bh.icon)}</div>
        <div class="behavior-name" style="font-weight: 600; font-size: 0.85rem;">${escapeHtml(bh.name)}</div>
        <div class="behavior-points" style="font-weight: 700; font-size: 0.75rem;">${pointsText}</div>
      `;

      card.addEventListener('click', () => {
        applyQuickPointBehavior(bh);
      });

      behaviorGrid.appendChild(card);
    });
  }

  function applyQuickPointBehavior(behavior) {
    const activeWeekId = stateManager.getSelectedWeek();
    const state = stateManager.loadState();
    const allStudents = state.students || [];

    const selectedStudents = allStudents.filter(
      s => selectedStudentIds.has(String(s.id)) && !stateManager.isStudentAbsent(s.id)
    );

    if (selectedStudents.length === 0) {
      const notify = toastCallback || window.showToast;
      if (notify) notify('Puan verilecek seçili öğrenci bulunamadı.', 'warning');
      return;
    }

    if (selectedStudents.length === 1) {
      const student = selectedStudents[0];
      stateManager.addPerformance(student.id, currentBehaviorType, behavior.point, behavior.name, activeWeekId);
    } else {
      const batchList = selectedStudents.map(student => ({
        studentId: student.id,
        type: currentBehaviorType,
        point: behavior.point,
        reason: behavior.name,
        weekId: activeWeekId
      }));

      if (typeof stateManager.addBatchPerformance === 'function') {
        stateManager.addBatchPerformance(batchList);
      } else {
        batchList.forEach(item => {
          stateManager.addPerformance(item.studentId, item.type, item.point, item.reason, item.weekId);
        });
      }
    }

    if (behavior.point >= 0) playPointUpSound();
    else playPointDownSound();

    const notify = toastCallback || window.showToast;
    if (notify) {
      const ptsLabel = `${behavior.point >= 0 ? '+' : ''}${behavior.point} Puan`;
      if (selectedStudents.length === 1) {
        const s = selectedStudents[0];
        notify(`"${s.name} ${s.surname}" adlı öğrenciye "${behavior.name}" (${ptsLabel}) başarıyla verildi.`, 'success');
      } else {
        notify(`${selectedStudents.length} öğrenciye "${behavior.name}" (${ptsLabel}) başarıyla verildi.`, 'success');
      }
    }

    closeModal();

    // Trigger state change event
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
  }

  // Exports
  window.setupPerformanceTab = setupPerformanceTab;
  window.renderDojoStudents = () => {}; // Stub for backward compatibility
  window.playPointUpSound = playPointUpSound;
  window.playPointDownSound = playPointDownSound;
})();
