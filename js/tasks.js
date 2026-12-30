(() => {
  // DOM Elements
  const tasksContainer = document.getElementById('tasks-container');
  const tasksEmptyState = document.getElementById('tasks-empty-state');
  const searchTask = document.getElementById('search-task');
  const filterTaskStudent = document.getElementById('filter-task-student');

  // Modals & Forms: Assign Task
  const modalAssignTask = document.getElementById('modal-assign-task');
  const modalAssignTaskTitle = document.getElementById('modal-assign-task-title');
  const formAssignTask = document.getElementById('form-assign-task');
  const assignTaskEditTemplateId = document.getElementById('assign-task-edit-template-id');
  const assignTaskTypeGroup = document.getElementById('assign-task-type-group');
  const assignTaskStudentsGroup = document.getElementById('assign-task-students-group');
  const btnTaskTypeProject = document.getElementById('btn-task-type-project');
  const btnTaskTypeTest = document.getElementById('btn-task-type-test');
  const assignTaskStudentsChecklist = document.getElementById('assign-task-students-checklist');
  const assignTaskSelectedCount = document.getElementById('assign-task-selected-count');
  const assignTaskBranchFilter = document.getElementById('assign-task-branch-filter');
  const assignTaskStudentSearch = document.getElementById('assign-task-student-search');
  const btnAssignSelectAll = document.getElementById('btn-assign-select-all');
  const btnAssignClearAll = document.getElementById('btn-assign-clear-all');
  const assignTaskDescription = document.getElementById('assign-task-description');
  const assignTaskPoints = document.getElementById('assign-task-points');
  const assignTaskPointsHint = document.getElementById('assign-task-points-hint');
  const lblAssignTaskPoints = document.getElementById('lbl-assign-task-points');
  const assignTaskDueDate = document.getElementById('assign-task-due-date');
  const assignTaskTestPanel = document.getElementById('assign-task-test-panel');
  const taskTestChoicesCount = document.getElementById('task-test-choices-count');
  const taskTestPocketsList = document.getElementById('task-test-pockets-list');
  const btnAddTaskTestPocket = document.getElementById('btn-add-task-test-pocket');
  const taskTestSummaryBadge = document.getElementById('task-test-summary-badge');
  const taskTestKeyProgress = document.getElementById('task-test-key-progress');
  const btnTaskKeyPasteToggle = document.getElementById('btn-task-key-paste-toggle');
  const btnTaskKeyClear = document.getElementById('btn-task-key-clear');
  const taskTestPasteBox = document.getElementById('task-test-paste-box');
  const taskTestPasteInput = document.getElementById('task-test-paste-input');
  const btnTaskKeyPasteApply = document.getElementById('btn-task-key-paste-apply');
  const taskTestKeyTabs = document.getElementById('task-test-key-tabs');
  const taskTestKeyGrid = document.getElementById('task-test-key-grid');
  const btnSubmitAssignTask = document.getElementById('btn-submit-assign-task');
  const btnAssignTask = document.getElementById('btn-assign-task');
  const btnScanTaskOpticalDesktop = document.getElementById('btn-scan-task-optical-desktop');
  const taskTestDesktopScanInput = document.getElementById('task-test-desktop-scan-input');

  // Complete Task Modal
  const modalCompleteTask = document.getElementById('modal-complete-task');
  const formCompleteTask = document.getElementById('form-complete-task');
  const completeTaskId = document.getElementById('complete-task-id');
  const completeTaskDate = document.getElementById('complete-task-date');
  const completeTaskStudentName = document.getElementById('complete-task-student-name');
  const completeTaskDescText = document.getElementById('complete-task-desc-text');
  const completeTaskPoints = document.getElementById('complete-task-points');
  const completeTaskPointsDiff = document.getElementById('complete-task-points-diff');
  const btnTaskPtsMinus5 = document.getElementById('btn-task-pts-minus-5');
  const btnTaskPtsMinus1 = document.getElementById('btn-task-pts-minus-1');
  const btnTaskPtsPlus1 = document.getElementById('btn-task-pts-plus-1');
  const btnTaskPtsPlus5 = document.getElementById('btn-task-pts-plus-5');

  // Task Test Report Card (Sınav Karnesi) Modal
  const modalTaskTestReport = document.getElementById('modal-task-test-report');
  const taskReportModalTitle = document.getElementById('task-report-modal-title');
  const taskReportModalBody = document.getElementById('task-report-modal-body');
  const btnCloseTaskReport = document.getElementById('btn-close-task-report');
  const btnCloseTaskReportX = document.getElementById('btn-close-task-report-x');
  const btnPrintSingleTaskReport = document.getElementById('btn-print-single-task-report');

  // Task Test Group Preview Modal
  const modalTaskGroupPreview = document.getElementById('modal-task-group-preview');
  const taskGroupPreviewTitle = document.getElementById('task-group-preview-title');
  const taskGroupPreviewBody = document.getElementById('task-group-preview-body');
  const taskGroupPreviewNote = document.getElementById('task-group-preview-note');
  const btnCloseTaskGroupPreview = document.getElementById('btn-close-task-group-preview');
  const btnCloseTaskGroupPreviewX = document.getElementById('btn-close-task-group-preview-x');
  const btnPrintTaskGroupPreview = document.getElementById('btn-print-task-group-preview');

  // Task Test Group Print Choice Modal
  const modalTaskGroupPrintChoice = document.getElementById('modal-task-group-print-choice');
  const taskGroupPrintChoiceSubtitle = document.getElementById('task-group-print-choice-subtitle');
  const btnCloseTaskGroupPrintChoice = document.getElementById('btn-close-task-group-print-choice');
  const btnCloseTaskGroupPrintChoiceX = document.getElementById('btn-close-task-group-print-choice-x');
  const btnGroupPrintOptical = document.getElementById('btn-group-print-optical');
  const btnGroupPrintReportCards = document.getElementById('btn-group-print-report-cards');

  let toastCallback = null;
  let activeTasksTab = 'active'; // 'active', 'completed', 'passive'
  const expandedTestGroupDates = new Set();
  let activePreviewGroupTasks = [];
  let activePrintChoiceGroupTasks = [];

  // Assign Modal Internal State
  let currentAssignTaskType = 'project'; // 'project' | 'test'
  const selectedAssignStudentIds = new Set();
  let draftTestChoicesCount = 4;
  let draftTestPockets = [{ id: 'sub_0', name: 'Ders 1', questionCount: 15 }];
  let draftTestAnswerKey = {}; // { "1": "A", ... }
  let activeKeyPocketIdx = 0;

  // Desktop Scan & Report Card Context
  let pendingScanTargetTaskId = null;
  let pendingDesktopPart1 = null; // 2×A5 görevlerinde 1. bölüm geçici hafızası
  let activeReportTaskId = null;

  function showToastMsg(msg, type = 'info') {
    if (toastCallback) toastCallback(msg, type);
    else if (window.showToast) window.showToast(msg, type);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateTR(dateStr) {
    if (!dateStr) return '';
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length === 3) {
      return `${parts[2]}.${parts[1]}.${parts[0]}`;
    }
    return dateStr;
  }

  function getTaskAssignedDate(task, tpl) {
    const raw = (task && (task.assignedDate || task.createdAt)) || (tpl && tpl.createdAt) || (task && task.dueDate) || '';
    if (!raw) return 'tarihsiz';
    const rawStr = String(raw);
    if (rawStr.includes('T')) {
      const d = new Date(rawStr);
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    }
    return rawStr.slice(0, 10);
  }

  function getDateBadgePartsTR(dateKey) {
    if (!dateKey || dateKey === 'tarihsiz') {
      return { day: '--', monthYear: 'TARİHSİZ', full: 'Tarih Belirtilmemiş' };
    }
    const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    const parts = String(dateKey).split('-');
    if (parts.length === 3) {
      const mIdx = parseInt(parts[1], 10) - 1;
      const monthName = months[mIdx] || parts[1];
      return {
        day: parts[2],
        monthYear: `${monthName} ${parts[0]}`,
        full: `${parts[2]}.${parts[1]}.${parts[0]}`
      };
    }
    return { day: dateKey, monthYear: '', full: dateKey };
  }

  function getTaskTestNetScore(task) {
    if (!task || !task.testResult) return null;
    const correct = parseFloat(task.testResult.correct) || 0;
    const wrong = parseFloat(task.testResult.wrong) || 0;
    const penaltyRate = parseFloat(task.testResult.penaltyRate) || 0;
    if (penaltyRate > 0) {
      return Math.max(0, parseFloat((correct - (wrong / penaltyRate)).toFixed(2)));
    }
    return correct;
  }

  function notifyCloudMasterSync() {
    if (window.CloudSync && typeof window.CloudSync.scheduleDebouncedMasterPush === 'function') {
      window.CloudSync.scheduleDebouncedMasterPush();
    }
  }

  // ==========================================================================
  // 1. PUAN ROZETİ YARDIMCILARI (TESLİM ALMA MODALI)
  // ==========================================================================
  function updateCompleteTaskPointsBadge() {
    if (!completeTaskPoints || !completeTaskPointsDiff) return;
    const orig = parseInt(completeTaskPoints.dataset.originalPoints, 10) || 0;
    const current = parseInt(completeTaskPoints.value, 10) || 0;
    const diff = current - orig;

    if (diff > 0) {
      completeTaskPointsDiff.textContent = `Varsayılan: ${orig} → ${current} Puan (+${diff} Ek Puan) 🌟`;
      completeTaskPointsDiff.style.background = '#dcfce7';
      completeTaskPointsDiff.style.color = '#15803d';
    } else if (diff < 0) {
      completeTaskPointsDiff.textContent = `Varsayılan: ${orig} → ${current} Puan (${diff} Puan)`;
      completeTaskPointsDiff.style.background = '#fee2e2';
      completeTaskPointsDiff.style.color = '#b91c1c';
    } else {
      completeTaskPointsDiff.textContent = `Varsayılan: ${orig} Puan`;
      completeTaskPointsDiff.style.background = '#eef2ff';
      completeTaskPointsDiff.style.color = '#4338ca';
    }
  }

  function adjustCompleteTaskPoints(delta) {
    if (!completeTaskPoints) return;
    let val = parseInt(completeTaskPoints.value, 10) || 0;
    val = Math.max(0, val + delta);
    completeTaskPoints.value = val;
    updateCompleteTaskPointsBadge();
  }

  // ==========================================================================
  // 2. GÖREV TÜRÜ, ÇOKLU ÖĞRENCİ SEÇİMİ & 8 CEPLİ TEST EDİTÖRÜ
  // ==========================================================================
  function setAssignTaskType(type) {
    currentAssignTaskType = type === 'test' ? 'test' : 'project';
    const isTest = currentAssignTaskType === 'test';

    if (btnTaskTypeProject) {
      btnTaskTypeProject.classList.toggle('active', !isTest);
      btnTaskTypeProject.style.borderColor = !isTest ? 'var(--primary)' : 'var(--border-color)';
      btnTaskTypeProject.style.background = !isTest ? 'rgba(79, 70, 229, 0.08)' : 'var(--bg-secondary)';
    }
    if (btnTaskTypeTest) {
      btnTaskTypeTest.classList.toggle('active', isTest);
      btnTaskTypeTest.style.borderColor = isTest ? '#059669' : 'var(--border-color)';
      btnTaskTypeTest.style.background = isTest ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-secondary)';
    }

    if (assignTaskTestPanel) {
      assignTaskTestPanel.style.display = isTest ? 'block' : 'none';
    }
    if (lblAssignTaskPoints) {
      lblAssignTaskPoints.textContent = isTest ? 'Maksimum Görev Puanı (%100 Doğruda)' : 'Performans Puanı';
    }
    if (assignTaskPointsHint) {
      assignTaskPointsHint.style.display = isTest ? 'block' : 'none';
    }
    if (assignTaskPoints && !assignTaskEditTemplateId?.value) {
      if (isTest && parseInt(assignTaskPoints.value, 10) === 5) assignTaskPoints.value = '10';
      if (!isTest && parseInt(assignTaskPoints.value, 10) === 10) assignTaskPoints.value = '5';
    }

    if (isTest) {
      renderDraftTestPocketsAndKey();
    }
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function populateAssignBranchFilter() {
    if (!assignTaskBranchFilter) return;
    const state = stateManager.loadState();
    if (state.educationLevel === 'primary') {
      assignTaskBranchFilter.style.display = 'none';
      return;
    }
    const branches = Array.from(new Set((state.students || []).map(s => (s.branch || '').trim()).filter(Boolean))).sort();
    if (branches.length <= 1) {
      assignTaskBranchFilter.style.display = 'none';
      assignTaskBranchFilter.innerHTML = '<option value="all">Tüm Şubeler</option>';
      return;
    }
    const mainBranch = document.getElementById('tasks-filter-branch')?.value || 'all';
    assignTaskBranchFilter.style.display = 'inline-block';
    assignTaskBranchFilter.innerHTML = `<option value="all">Tüm Şubeler</option>` +
      branches.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)} Şubesi</option>`).join('');
    if (branches.includes(mainBranch)) {
      assignTaskBranchFilter.value = mainBranch;
    }
  }

  function getFilteredAssignModalStudents() {
    const state = stateManager.loadState();
    const branchVal = (state.educationLevel === 'primary' || !assignTaskBranchFilter || assignTaskBranchFilter.style.display === 'none')
      ? 'all'
      : (assignTaskBranchFilter.value || 'all');
    const q = (assignTaskStudentSearch ? assignTaskStudentSearch.value : '').toLocaleLowerCase('tr-TR').trim();

    return (state.students || []).filter(s => {
      if (!s) return false;
      const matchesBranch = branchVal === 'all' || String(s.branch || '').trim() === branchVal;
      if (!matchesBranch) return false;
      if (!q) return true;
      const full = `${s.name || ''} ${s.surname || ''} ${s.number || ''}`.toLocaleLowerCase('tr-TR');
      return full.includes(q);
    }).sort((a, b) => `${a.name || ''} ${a.surname || ''}`.localeCompare(`${b.name || ''} ${b.surname || ''}`, 'tr'));
  }

  function updateSelectedStudentsBadge() {
    if (!assignTaskSelectedCount) return;
    const count = selectedAssignStudentIds.size;
    assignTaskSelectedCount.textContent = `${count} Öğrenci Seçildi`;
    assignTaskSelectedCount.style.background = count > 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(79, 70, 229, 0.12)';
    assignTaskSelectedCount.style.color = count > 0 ? '#059669' : 'var(--primary)';
  }

  function renderAssignStudentChecklist() {
    if (!assignTaskStudentsChecklist) return;
    const list = getFilteredAssignModalStudents();
    if (list.length === 0) {
      assignTaskStudentsChecklist.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 0.75rem; font-size: 0.8rem; color: var(--text-muted);">Filtreye uygun öğrenci bulunamadı.</div>`;
      updateSelectedStudentsBadge();
      return;
    }

    assignTaskStudentsChecklist.innerHTML = list.map(std => {
      const checked = selectedAssignStudentIds.has(String(std.id));
      const branchTag = std.branch ? ` <span style="color: var(--text-muted); font-weight: 600;">[${escapeHtml(std.branch)}]</span>` : '';
      return `
        <label style="display: flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 6px; border: 1px solid ${checked ? 'var(--primary)' : 'var(--border-color)'}; background: ${checked ? 'rgba(79, 70, 229, 0.08)' : 'var(--bg-primary)'}; cursor: pointer; font-size: 0.8rem; user-select: none;">
          <input type="checkbox" class="assign-stu-cb" value="${escapeHtml(std.id)}" ${checked ? 'checked' : ''} style="width: 15px; height: 15px; cursor: pointer; flex-shrink: 0;">
          <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; color: var(--text-primary);">
            ${escapeHtml(std.name)} ${escapeHtml(std.surname)} <small style="color: var(--text-muted);">(${escapeHtml(std.number || '-')})</small>${branchTag}
          </span>
        </label>
      `;
    }).join('');

    assignTaskStudentsChecklist.querySelectorAll('.assign-stu-cb').forEach(cb => {
      cb.addEventListener('change', () => {
        const id = String(cb.value);
        if (cb.checked) selectedAssignStudentIds.add(id);
        else selectedAssignStudentIds.delete(id);
        renderAssignStudentChecklist();
      });
    });

    updateSelectedStudentsBadge();
  }

  function getPocketGlobalRange(pocketIdx) {
    let start = 1;
    for (let i = 0; i < pocketIdx; i++) {
      start += (parseInt(draftTestPockets[i]?.questionCount, 10) || 10);
    }
    const count = parseInt(draftTestPockets[pocketIdx]?.questionCount, 10) || 10;
    return { start, end: start + count - 1, count };
  }

  function applyTestPreset(presetKey) {
    const defaultNames = ['Türkçe', 'Matematik', 'Fen Bilimleri', 'Sosyal Bilgiler', 'İngilizce', 'Din Kültürü', 'Bölüm 7', 'Bölüm 8', 'Bölüm 9', 'Bölüm 10'];
    let count = 1;
    let qPerPocket = 15;
    if (presetKey === '1x15') { count = 1; qPerPocket = 15; }
    else if (presetKey === '2x15') { count = 2; qPerPocket = 15; }
    else if (presetKey === '4x15') { count = 4; qPerPocket = 15; }
    else if (presetKey === '5x15') { count = 5; qPerPocket = 15; }
    else if (presetKey === '7x15') { count = 7; qPerPocket = 15; }
    else if (presetKey === '10x15') { count = 10; qPerPocket = 15; }

    draftTestPockets = [];
    for (let i = 0; i < count; i++) {
      draftTestPockets.push({
        id: `sub_${i}`,
        name: count === 1 ? 'Görev Testi' : defaultNames[i],
        questionCount: qPerPocket
      });
    }
    activeKeyPocketIdx = 0;
    renderDraftTestPocketsAndKey();
  }

  function renderDraftTestPocketsAndKey() {
    if (!taskTestPocketsList) return;
    if (!Array.isArray(draftTestPockets) || draftTestPockets.length === 0) {
      draftTestPockets = [{ id: 'sub_0', name: 'Ders 1', questionCount: 15 }];
    }
    draftTestPockets = draftTestPockets.slice(0, 10).map((p, idx) => ({
      id: `sub_${idx}`,
      name: p.name || `Ders ${idx + 1}`,
      questionCount: Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10))
    }));
    if (activeKeyPocketIdx >= draftTestPockets.length) {
      activeKeyPocketIdx = Math.max(0, draftTestPockets.length - 1);
    }

    const totalQ = draftTestPockets.reduce((sum, p) => sum + p.questionCount, 0);
    // Fazla anahtar girdilerini temizle
    Object.keys(draftTestAnswerKey).forEach(k => {
      const qn = parseInt(k, 10);
      if (!qn || qn > totalQ) delete draftTestAnswerKey[k];
    });

    taskTestPocketsList.innerHTML = draftTestPockets.map((pocket, idx) => {
      const halfBadge = idx < 5
        ? `<span style="font-size: 0.65rem; font-weight: 800; background: #dbeafe; color: #1d4ed8; padding: 1px 5px; border-radius: 4px;">1. A5 (Bölüm 1) • Cep ${idx + 1}</span>`
        : `<span style="font-size: 0.65rem; font-weight: 800; background: #fef3c7; color: #b45309; padding: 1px 5px; border-radius: 4px;">2. A5 (Bölüm 2) • Cep ${idx + 1}</span>`;
      return `
        <div style="background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.5rem 0.6rem; display: flex; flex-direction: column; gap: 5px;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            ${halfBadge}
            ${draftTestPockets.length > 1 ? `<button type="button" class="remove-pocket-btn" data-idx="${idx}" style="border: none; background: transparent; color: var(--danger); font-size: 0.78rem; font-weight: 800; cursor: pointer;" title="Cebi Kaldır">&times; Sil</button>` : ''}
          </div>
          <div style="display: flex; gap: 6px; align-items: center;">
            <input type="text" class="form-control pocket-name-input" data-idx="${idx}" value="${escapeHtml(pocket.name)}" placeholder="Ders / Bölüm Adı" style="flex: 1; height: 31px; font-size: 0.8rem; padding: 2px 8px;">
            <input type="number" class="form-control pocket-qcount-input" data-idx="${idx}" min="1" max="15" value="${pocket.questionCount}" title="Soru Sayısı (1-15)" style="width: 64px; height: 31px; font-size: 0.8rem; padding: 2px 6px; text-align: center; font-weight: 700;">
            <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 600;">Soru</span>
          </div>
        </div>
      `;
    }).join('');

    taskTestPocketsList.querySelectorAll('.pocket-name-input').forEach(inp => {
      inp.addEventListener('input', () => {
        const i = parseInt(inp.getAttribute('data-idx'), 10);
        if (draftTestPockets[i]) {
          draftTestPockets[i].name = inp.value;
          renderDraftKeyTabsAndGrid();
        }
      });
    });

    taskTestPocketsList.querySelectorAll('.pocket-qcount-input').forEach(inp => {
      inp.addEventListener('change', () => {
        const i = parseInt(inp.getAttribute('data-idx'), 10);
        if (draftTestPockets[i]) {
          let val = parseInt(inp.value, 10) || 10;
          val = Math.min(15, Math.max(1, val));
          inp.value = val;
          draftTestPockets[i].questionCount = val;
          renderDraftTestPocketsAndKey();
        }
      });
    });

    taskTestPocketsList.querySelectorAll('.remove-pocket-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.getAttribute('data-idx'), 10);
        if (draftTestPockets.length > 1) {
          draftTestPockets.splice(i, 1);
          renderDraftTestPocketsAndKey();
        }
      });
    });

    if (btnAddTaskTestPocket) {
      btnAddTaskTestPocket.disabled = draftTestPockets.length >= 10;
      btnAddTaskTestPocket.style.opacity = draftTestPockets.length >= 10 ? '0.5' : '1';
    }

    if (taskTestSummaryBadge) {
      const boxInfo = draftTestPockets.length > 5
        ? '2 A5 (Bölüm 1: 5 Cep + Bölüm 2: ' + (draftTestPockets.length - 5) + ' Cep)'
        : '1 A5 (' + draftTestPockets.length + ' Cep)';
      taskTestSummaryBadge.textContent = `Toplam: ${draftTestPockets.length} Cep • ${totalQ} Soru • ${boxInfo}`;
    }

    renderDraftKeyTabsAndGrid();
  }

  function renderDraftKeyTabsAndGrid() {
    if (!taskTestKeyTabs || !taskTestKeyGrid) return;
    const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, draftTestChoicesCount);
    const totalQ = draftTestPockets.reduce((sum, p) => sum + p.questionCount, 0);
    let filledTotal = 0;
    for (let q = 1; q <= totalQ; q++) {
      if (letters.includes(draftTestAnswerKey[q])) filledTotal++;
      else if (draftTestAnswerKey[q]) delete draftTestAnswerKey[q];
    }
    if (taskTestKeyProgress) {
      taskTestKeyProgress.textContent = `(${filledTotal} / ${totalQ} Girildi)`;
      taskTestKeyProgress.style.color = (filledTotal === totalQ && totalQ > 0) ? '#059669' : 'var(--text-muted)';
    }

    taskTestKeyTabs.innerHTML = draftTestPockets.map((p, idx) => {
      const range = getPocketGlobalRange(idx);
      let pocketFilled = 0;
      for (let gq = range.start; gq <= range.end; gq++) {
        if (draftTestAnswerKey[gq]) pocketFilled++;
      }
      const isActive = idx === activeKeyPocketIdx;
      const doneIcon = pocketFilled === range.count ? ' ✓' : ` (${pocketFilled}/${range.count})`;
      return `
        <button type="button" class="task-key-tab-btn" data-idx="${idx}" style="padding: 4px 10px; border-radius: 6px; font-size: 0.76rem; font-weight: 700; cursor: pointer; border: 1.5px solid ${isActive ? 'var(--primary)' : 'var(--border-color)'}; background: ${isActive ? 'var(--primary)' : 'var(--bg-primary)'}; color: ${isActive ? '#ffffff' : 'var(--text-primary)'};">
          ${idx + 1}. ${escapeHtml(p.name || 'Ders')}${doneIcon}
        </button>
      `;
    }).join('');

    taskTestKeyTabs.querySelectorAll('.task-key-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeKeyPocketIdx = parseInt(btn.getAttribute('data-idx'), 10) || 0;
        renderDraftKeyTabsAndGrid();
      });
    });

    const activeRange = getPocketGlobalRange(activeKeyPocketIdx);
    let gridHtml = '';
    for (let localQ = 1; localQ <= activeRange.count; localQ++) {
      const globalQ = activeRange.start + localQ - 1;
      const currentAns = draftTestAnswerKey[globalQ] || '';
      gridHtml += `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 3px 6px; border: 1px solid var(--border-color); border-radius: 6px; background: var(--bg-secondary);">
          <span style="font-size: 0.76rem; font-weight: 800; color: var(--text-primary); min-width: 24px;">${localQ}.</span>
          <div style="display: flex; gap: 3px;">
            ${letters.map(L => {
              const sel = currentAns === L;
              return `<button type="button" class="task-key-bubble-btn" data-gq="${globalQ}" data-letter="${L}" style="width: 24px; height: 24px; border-radius: 50%; border: 1.5px solid ${sel ? 'var(--primary)' : 'var(--border-color)'}; background: ${sel ? 'var(--primary)' : 'var(--bg-primary)'}; color: ${sel ? '#ffffff' : 'var(--text-primary)'}; font-size: 0.72rem; font-weight: 800; cursor: pointer; padding: 0;">${L}</button>`;
            }).join('')}
          </div>
        </div>
      `;
    }
    taskTestKeyGrid.innerHTML = gridHtml;

    taskTestKeyGrid.querySelectorAll('.task-key-bubble-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const gq = parseInt(btn.getAttribute('data-gq'), 10);
        const letter = btn.getAttribute('data-letter');
        if (draftTestAnswerKey[gq] === letter) {
          delete draftTestAnswerKey[gq];
        } else {
          draftTestAnswerKey[gq] = letter;
        }
        renderDraftKeyTabsAndGrid();
      });
    });
  }

  function openAssignNewTaskModal() {
    if (formAssignTask) formAssignTask.reset();
    if (assignTaskEditTemplateId) assignTaskEditTemplateId.value = '';
    if (modalAssignTaskTitle) {
      modalAssignTaskTitle.innerHTML = `<i data-lucide="plus-circle"></i> Öğrencilere Görev Tanımla`;
    }
    if (assignTaskTypeGroup) assignTaskTypeGroup.style.display = 'block';
    if (assignTaskStudentsGroup) assignTaskStudentsGroup.style.display = 'block';
    if (btnSubmitAssignTask) btnSubmitAssignTask.textContent = 'Görevi Tanımla';

    selectedAssignStudentIds.clear();
    if (assignTaskStudentSearch) assignTaskStudentSearch.value = '';
    populateAssignBranchFilter();
    renderAssignStudentChecklist();

    draftTestChoicesCount = 4;
    if (taskTestChoicesCount) taskTestChoicesCount.value = '4';
    draftTestPockets = [{ id: 'sub_0', name: 'Görev Testi', questionCount: 15 }];
    draftTestAnswerKey = {};
    activeKeyPocketIdx = 0;
    if (taskTestPasteBox) taskTestPasteBox.style.display = 'none';
    if (taskTestPasteInput) taskTestPasteInput.value = '';

    setAssignTaskType('project');
    if (assignTaskPoints) assignTaskPoints.value = '5';
    if (assignTaskDueDate) {
      const threeDaysLater = new Date();
      threeDaysLater.setDate(threeDaysLater.getDate() + 3);
      assignTaskDueDate.value = window.formatLocalDate ? window.formatLocalDate(threeDaysLater) : threeDaysLater.toISOString().slice(0, 10);
    }

    if (modalAssignTask) modalAssignTask.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function openEditTaskTemplateModal(templateId) {
    const tpl = stateManager.getTaskTestTemplate(templateId);
    if (!tpl) {
      showToastMsg('Test görevi şablonu bulunamadı.', 'warning');
      return;
    }
    if (formAssignTask) formAssignTask.reset();
    if (assignTaskEditTemplateId) assignTaskEditTemplateId.value = tpl.id;
    if (modalAssignTaskTitle) {
      modalAssignTaskTitle.innerHTML = `<i data-lucide="sliders-horizontal"></i> Test Görevi & Cevap Anahtarını Düzenle`;
    }
    if (assignTaskTypeGroup) assignTaskTypeGroup.style.display = 'none';
    if (assignTaskStudentsGroup) assignTaskStudentsGroup.style.display = 'none';
    if (btnSubmitAssignTask) btnSubmitAssignTask.textContent = 'Değişiklikleri Kaydet';

    if (assignTaskDescription) assignTaskDescription.value = tpl.title || '';
    if (assignTaskPoints) assignTaskPoints.value = tpl.maxPoints || 10;
    if (assignTaskDueDate) assignTaskDueDate.value = tpl.dueDate || (window.formatLocalDate ? window.formatLocalDate() : '');

    draftTestChoicesCount = tpl.choicesCount || 4;
    if (taskTestChoicesCount) taskTestChoicesCount.value = String(draftTestChoicesCount);
    draftTestPockets = (Array.isArray(tpl.subjects) && tpl.subjects.length > 0)
      ? tpl.subjects.map((s, i) => ({ id: `sub_${i}`, name: s.name, questionCount: s.questionCount }))
      : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 20 }];
    draftTestAnswerKey = { ...(tpl.answerKey || {}) };
    activeKeyPocketIdx = 0;

    setAssignTaskType('test');
    if (modalAssignTask) modalAssignTask.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  // ==========================================================================
  // 3. KİLİTLİ BALONCUK MERKEZLİ A5 GÖREV OPTİK FORMU YAZDIRMA (5 + 5 = 10 CEP)
  // ==========================================================================
  function renderTaskCornerAnchorSVG(posClass) {
    return `<svg class="omr-anchor ${posClass}" viewBox="0 0 24 24" width="22" height="22" shape-rendering="crispEdges" style="position: absolute; z-index: 10; display: block;">
      <rect x="0" y="0" width="24" height="24" fill="#000000" rx="3" />
      <rect x="3.5" y="3.5" width="17" height="17" fill="#ffffff" rx="2" />
      <rect x="7" y="7" width="10" height="10" fill="#000000" rx="1" />
    </svg>`;
  }

  function generateTaskArucoBadgeHTML(studentNo, studentIndex = 0) {
    const effectiveNo = (studentNo && studentNo !== '......' && studentNo !== '-') ? String(studentNo).trim() : (studentIndex > 0 ? String(studentIndex) : '0');
    const num = parseInt(effectiveNo, 10) || 0;
    let arucoSvg = '';
    if (window.OmrEngine && typeof window.OmrEngine.generateArucoSVG === 'function') {
      arucoSvg = window.OmrEngine.generateArucoSVG(num, 46);
    } else {
      arucoSvg = `<svg viewBox="0 0 56 56" width="46" height="46" shape-rendering="crispEdges" style="display: block;"><rect x="0" y="0" width="56" height="56" fill="#000000" /><rect x="8" y="8" width="40" height="40" fill="#ffffff" /></svg>`;
    }
    const caption = (studentNo && studentNo !== '......' && studentNo !== '-') ? `NO:${studentNo}` : `ID:#${studentIndex || '---'}`;
    return `
      <div class="omr-id-badge omr-aruco-badge" title="Öğrenci ArUco Kimlik Kodu: ${escapeHtml(caption)}">
        <div class="omr-binary-strip-wrap" style="background: #ffffff; padding: 2px 5px; display: flex; flex-direction: column; align-items: center; border: 2px solid #000000; border-radius: 6px; box-sizing: border-box;">
          <div style="font-size: 0.48rem; font-weight: 800; color: #000000; letter-spacing: 0.4px; margin-bottom: 1px; text-transform: uppercase;">KİMLİK KODU</div>
          <div style="width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; overflow: hidden;">
            ${arucoSvg}
          </div>
          <div class="omr-id-caption" style="font-size: 0.60rem; font-weight: 800; font-family: monospace; color: #000000; margin-top: 1px; line-height: 1;">
            ${escapeHtml(caption)}
          </div>
        </div>
      </div>
    `;
  }

  // Mevcut kilitli A5 (perPage=2, fixed-5-slots) baloncuk koordinatlarını milimetrik olarak %100 koruyan A5 kutu üretici
  function generateLockedHalfOpticalBoxHTML({ title, studentName, studentNo, studentIndex, pocketsSlice, letters, partLabel }) {
    const qrBadgeHtml = generateTaskArucoBadgeHTML(studentNo, studentIndex);
    const maxSlots = 5; // Slot 0..4'ün tamamı haftalık değerlendirme A5 kalıbıyla birebir aynı yatay koordinatlarda kullanılır!
    let subjectsHtml = '';

    for (let sIdx = 0; sIdx < maxSlots; sIdx++) {
      const subj = pocketsSlice[sIdx];
      if (subj) {
        let rowsHtml = '';
        const count = Math.min(15, Math.max(1, parseInt(subj.questionCount, 10) || 10));
        for (let q = 1; q <= count; q++) {
          rowsHtml += `
            <div class="omr-q-row" data-subj="${escapeHtml(subj.id)}" data-q="${q}">
              <span class="omr-q-num">${q}</span>
              <div class="omr-q-bubbles">
                ${letters.map(l => `<span class="omr-bubble" data-opt="${l}">${l}</span>`).join('')}
              </div>
            </div>
          `;
        }
        subjectsHtml += `
          <div class="omr-subject-block slot-${sIdx}">
            <div class="omr-subject-header">
              <span class="omr-subject-name" title="${escapeHtml(subj.name)}">${escapeHtml(subj.name)}</span>
            </div>
            <div class="omr-subject-rows">
              ${rowsHtml}
            </div>
          </div>
        `;
      } else {
        subjectsHtml += `<div class="omr-subject-block omr-slot-empty" style="visibility: hidden; border: none; background: transparent;"></div>`;
      }
    }

    const subjSubtitle = pocketsSlice.length > 0
      ? `<small style="font-size: 0.68rem; font-weight: 700; opacity: 0.85; margin-left: 6px;">(${pocketsSlice.map(s => escapeHtml(s.name)).join(' • ')})</small>`
      : '';

    return `
      <div class="omr-card omr-multi">
        ${renderTaskCornerAnchorSVG('omr-anchor-tl')}
        ${renderTaskCornerAnchorSVG('omr-anchor-tr')}
        ${renderTaskCornerAnchorSVG('omr-anchor-bl')}
        ${renderTaskCornerAnchorSVG('omr-anchor-br')}

        <div class="omr-card-header">
          <div class="omr-header-main">
            <div class="omr-header-title">
              [GÖREV TESTİ${partLabel ? ' • ' + partLabel : ''}] ${escapeHtml(title)}
              ${subjSubtitle}
            </div>
            <div class="omr-student-info">
              <div><strong>Öğrenci:</strong> ${escapeHtml(studentName)}</div>
              <div><strong>No:</strong> ${escapeHtml(studentNo || '-')}</div>
            </div>
          </div>
          ${qrBadgeHtml}
        </div>

        <div class="omr-card-body" style="padding: 2px 0;">
          <div class="omr-multi-subjects-grid cols-5 fixed-5-slots">
            ${subjectsHtml}
          </div>
        </div>

        <div class="omr-card-footer">
          <span>* Görev testi A5 optik formudur. 2 bölümlü formları ortadan keserek veya katlayarak önce Bölüm 1, sonra Bölüm 2 okutunuz.</span>
          <span>SINIF ASİSTANI • GÖREV OPTİK</span>
        </div>
      </div>
    `;
  }

  function printTaskOpticalForms(tasksToPrint) {
    const list = Array.isArray(tasksToPrint) ? tasksToPrint.filter(t => t && t.taskType === 'test') : [];
    if (list.length === 0) {
      showToastMsg('Yazdırılacak test görevi bulunamadı.', 'warning');
      return;
    }

    const printContainer = document.getElementById('optical-forms-print-container');
    if (!printContainer) {
      showToastMsg('Yazdırma konteyneri bulunamadı.', 'danger');
      return;
    }

    const state = stateManager.loadState();
    const sortedStudents = [...(state.students || [])].sort((a, b) =>
      `${a.name || ''} ${a.surname || ''}`.localeCompare(`${b.name || ''} ${b.surname || ''}`, 'tr')
    );

    let pagesHtml = '';
    list.forEach(task => {
      const student = (state.students || []).find(s => String(s.id) === String(task.studentId));
      if (!student) return;
      const tpl = stateManager.getTaskTestTemplate(task.templateId);
      if (!tpl) return;

      const canonicalIdx = sortedStudents.findIndex(s => String(s.id) === String(student.id)) + 1;
      const studentFullName = `${student.name || ''} ${student.surname || ''}`.trim();
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, tpl.choicesCount || 4);
      const allPockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
        ? tpl.subjects
        : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 15 }];

      const topPockets = allPockets.slice(0, 5);
      const bottomPockets = allPockets.slice(5, 10);
      const hasBottomBox = bottomPockets.length > 0;

      const topBoxHtml = generateLockedHalfOpticalBoxHTML({
        title: tpl.title || task.description,
        studentName: studentFullName,
        studentNo: student.number || '',
        studentIndex: canonicalIdx,
        pocketsSlice: topPockets,
        letters,
        partLabel: hasBottomBox ? 'BÖLÜM 1/2' : ''
      });

      let bottomBoxHtml = '';
      if (hasBottomBox) {
        bottomBoxHtml = generateLockedHalfOpticalBoxHTML({
          title: tpl.title || task.description,
          studentName: studentFullName,
          studentNo: student.number || '',
          studentIndex: canonicalIdx,
          pocketsSlice: bottomPockets,
          letters,
          partLabel: 'BÖLÜM 2/2'
        });
      } else {
        // 1..4 cep olduğunda üst kutunun milimetrik konumunu korumak için 128mm yüksekliğinde, köşe çapasız öğrenci not alanı
        bottomBoxHtml = `
          <div style="height: 128mm; max-height: 128mm; width: 100%; border: 1.2px dashed #94a3b8; border-radius: 6px; padding: 10px 16px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; color: #475569;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed #cbd5e1; padding-bottom: 6px; font-size: 0.78rem; font-weight: 700;">
              <span>📝 ÖĞRENCİ ÇÖZÜM &amp; GÖREV NOT ALANI (${escapeHtml(studentFullName)} - No: ${escapeHtml(student.number || '-')})</span>
              <span>Son Teslim: ${escapeHtml(formatDateTR(task.dueDate))} • Maks. Görev Puanı: +${task.initialPoints || task.points}</span>
            </div>
            <div style="font-size: 0.7rem; color: #94a3b8; text-align: right;">Sınıf Asistanı • Görev Testi A4 Formu</div>
          </div>
        `;
      }

      pagesHtml += `<div class="omr-print-page omr-per-page-2">${topBoxHtml}${bottomBoxHtml}</div>`;
    });

    if (!pagesHtml) {
      showToastMsg('Öğrenci veya şablon verisi eksik olduğu için form üretilemedi.', 'warning');
      return;
    }

    printContainer.innerHTML = pagesHtml;
    showToastMsg(`${list.length} öğrenci için A4 görev optik formu yazıcıya hazırlanıyor...`, 'info');

    const printStyleId = 'optical-print-page-style';
    let printStyle = document.getElementById(printStyleId);
    if (!printStyle) {
      printStyle = document.createElement('style');
      printStyle.id = printStyleId;
      document.head.appendChild(printStyle);
    }
    printStyle.textContent = `@page { size: A4 portrait; margin: 4mm; }`;
    document.body.classList.add('print-optical');

    setTimeout(() => {
      window.print();
      const cleanup = () => {
        document.body.classList.remove('print-optical');
        const s = document.getElementById(printStyleId);
        if (s) s.remove();
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      setTimeout(cleanup, 15000);
    }, 150);
  }

  // ==========================================================================
  // 4. MASAÜSTÜNDEN GÖREV TESTİ A5 (TEK / 2 BÖLÜMLÜ) OPTİK OKUMA (OMR ENGINE DEĞİŞTİRİLMEDEN!)
  // ==========================================================================
  function buildVirtualHalfExam(tpl, pocketsSlice, globalOffset) {
    const subKey = {};
    let localGlobalQ = 1;
    pocketsSlice.forEach((p, idx) => {
      const cnt = Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10));
      for (let q = 1; q <= cnt; q++) {
        const ans = (tpl.answerKey || {})[globalOffset + localGlobalQ];
        if (ans) {
          subKey[localGlobalQ] = ans;
          subKey[`sub_${idx}_${q}`] = ans;
        }
        localGlobalQ++;
      }
    });
    const sliceTotal = pocketsSlice.reduce((s, p) => s + Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)), 0);
    return {
      id: `${tpl.id}_part_${globalOffset}`,
      examName: tpl.title || 'Görev Testi',
      choicesCount: tpl.choicesCount || 4,
      perPage: 2,
      isMultiSubject: true,
      subjects: pocketsSlice.map((p, idx) => ({
        id: `sub_${idx}`,
        name: p.name,
        questionCount: Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10))
      })),
      totalQuestions: sliceTotal,
      answerKey: subKey,
      wrongAffects: false,
      penaltyRate: 0
    };
  }

  function extractHalfAnswersToGlobal(card, virtualExam, globalOffset, targetMap) {
    if (!card || !virtualExam || !Array.isArray(virtualExam.subjects)) return 0;
    const answersObj = card.answers && typeof card.answers === 'object' ? card.answers : {};
    const qDetails = Array.isArray(card.questionDetails) ? card.questionDetails : [];
    const subjCount = virtualExam.subjects.length;
    let localGlobalQ = 1;
    let markedCount = 0;

    virtualExam.subjects.forEach((subj, sIdx) => {
      const cnt = parseInt(subj.questionCount, 10) || 0;
      for (let localQ = 1; localQ <= cnt; localQ++) {
        let raw = answersObj[`${subj.id}_${localQ}`] || answersObj[`sub_${sIdx}_${localQ}`] || '';
        if (!raw && subjCount === 1) {
          raw = answersObj[localQ] || answersObj[String(localQ)] || '';
        }
        if (!raw && qDetails.length > 0) {
          const matchQd = qDetails.find(qd => qd && String(qd.subjId) === String(subj.id) && Number(qd.q) === localQ);
          if (matchQd && matchQd.marked) raw = matchQd.marked;
        }
        const clean = String(raw || '').trim().toUpperCase();
        if (clean) {
          targetMap[globalOffset + localGlobalQ] = clean;
          markedCount++;
        }
        localGlobalQ++;
      }
    });
    return markedCount;
  }

  async function scanSingleDesktopTaskPart(a5Canvas, tpl, matchedTask, students, partNum) {
    const allPockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
      ? tpl.subjects
      : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 15 }];
    const topPockets = allPockets.slice(0, 5);
    const bottomPockets = allPockets.slice(5, 10);
    const topTotalQ = topPockets.reduce((s, p) => s + Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)), 0);

    const isPart2 = partNum === 2;
    const pocketsSlice = isPart2 ? bottomPockets : topPockets;
    const globalOffset = isPart2 ? topTotalQ : 0;

    const virtualExam = buildVirtualHalfExam(tpl, pocketsSlice, globalOffset);
    const scanRes = await window.OmrEngine.scanDocumentPage(a5Canvas, virtualExam, students, {
      isDoubleForm: false,
      perPage: 2
    });
    const card = scanRes && scanRes.success && Array.isArray(scanRes.cards) ? scanRes.cards[0] : null;
    if (!card) {
      return { success: false, error: `${isPart2 ? '2.' : '1.'} bölüm A5 optik form köşe referansları algılanamadı.` };
    }

    if (matchedTask && card.matched && String(card.matched.id) !== String(matchedTask.studentId)) {
      const targetStu = students.find(s => String(s.id) === String(matchedTask.studentId));
      return {
        success: false,
        error: `Okutulan form ${card.matched.name} ${card.matched.surname} adına kayıtlı! Beklenen öğrenci: ${targetStu ? targetStu.name + ' ' + targetStu.surname : ''}.`
      };
    }

    const partAnswers = {};
    const markedCount = extractHalfAnswersToGlobal(card, virtualExam, globalOffset, partAnswers);
    return {
      success: true,
      card,
      partAnswers,
      markedCount,
      topTotalQ,
      hasPart2: bottomPockets.length > 0
    };
  }

  async function detectDesktopTaskByA5Canvas(a5Canvas, state) {
    const students = state.students || [];
    const probeExam = {
      id: 'probe_task',
      examName: 'Görev',
      choicesCount: 4,
      perPage: 2,
      isMultiSubject: true,
      subjects: [{ id: 'sub_0', name: 'Ders', questionCount: 5 }],
      totalQuestions: 5,
      answerKey: {}
    };
    const probeRes = await window.OmrEngine.scanDocumentPage(a5Canvas, probeExam, students, {
      isDoubleForm: false,
      perPage: 2
    });
    const probeCard = probeRes && probeRes.success && Array.isArray(probeRes.cards) ? probeRes.cards[0] : null;
    const stu = probeCard && (probeCard.matched || (probeCard.studentId && students.find(s => String(s.id) === String(probeCard.studentId))));
    if (!stu) {
      return { error: 'Form üzerindeki ArUco öğrenci kimlik kodu eşleştirilemedi. Görev kartındaki "Oku" butonunu kullanabilirsiniz.' };
    }
    const candidateTasks = (state.tasks || []).filter(t => t && t.taskType === 'test' && String(t.studentId) === String(stu.id));
    const activeCandidates = candidateTasks.filter(t => t.status !== 'completed');
    const matchedTask = activeCandidates[0] || candidateTasks[0] || null;
    if (!matchedTask) {
      return { error: `${stu.name} ${stu.surname} adına tanımlı bir test görevi bulunamadı.` };
    }
    return { task: matchedTask, student: stu };
  }

  async function fileToCanvas(file) {
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = e => resolve(e.target.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = dataUrl;
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c;
  }

  async function handleDesktopTaskOpticalFiles(files) {
    const fileArr = Array.from(files || []);
    if (fileArr.length === 0) {
      pendingDesktopPart1 = null;
      return;
    }

    const state = stateManager.loadState();
    const students = state.students || [];
    const targetId = pendingScanTargetTaskId;
    pendingScanTargetTaskId = null;

    const finalizeTaskEvaluation = (matchedTask, tpl, combinedAnswers) => {
      const maxPts = matchedTask.initialPoints !== undefined ? matchedTask.initialPoints : (tpl.maxPoints || matchedTask.points || 10);
      const evalRes = stateManager.evaluateTaskTestAnswers(tpl, combinedAnswers, maxPts);
      const todayIso = window.formatLocalDate ? window.formatLocalDate() : new Date().toISOString().slice(0, 10);
      stateManager.completeTaskAssignment(matchedTask.id, todayIso, evalRes.earnedPoints, evalRes);
      return evalRes;
    };

    try {
      // Durum A: Önceden 1. bölümü okunmuş 2-A5 görevin 2. bölüm görseli geliyorsa
      if (pendingDesktopPart1 && fileArr.length === 1) {
        const sess = pendingDesktopPart1;
        pendingDesktopPart1 = null;
        const matchedTask = (state.tasks || []).find(t => t && String(t.id) === String(sess.taskId) && t.taskType === 'test');
        const tpl = matchedTask ? stateManager.getTaskTestTemplate(matchedTask.templateId) : null;
        if (!matchedTask || !tpl) {
          showToastMsg('Görev şablonu bulunamadı.', 'danger');
          return;
        }
        showToastMsg('2. Bölüm A5 optik formu okunuyor...', 'info');
        const c2 = await fileToCanvas(fileArr[0]);
        const p2Res = await scanSingleDesktopTaskPart(c2, tpl, matchedTask, students, 2);
        c2.width = 0; c2.height = 0;
        if (!p2Res.success) {
          showToastMsg(`⚠️ ${p2Res.error}`, 'warning');
          return;
        }
        const combined = { ...sess.part1Answers, ...p2Res.partAnswers };
        finalizeTaskEvaluation(matchedTask, tpl, combined);
        renderTasksList();
        document.dispatchEvent(new CustomEvent('stateChanged'));
        notifyCloudMasterSync();
        showToastMsg('✅ 1. ve 2. Bölüm A5 formlar birleştirildi, görev puanı işlendi!', 'success');
        openTaskTestReportModal(matchedTask.id);
        return;
      }

      pendingDesktopPart1 = null;

      // Durum B: Belirli bir öğrenci kartından tıklandıysa ve görev 2×A5 ise 2 dosya birden veya ardışık 1+1 destekle
      if (targetId) {
        const matchedTask = (state.tasks || []).find(t => t && String(t.id) === String(targetId) && t.taskType === 'test');
        const tpl = matchedTask ? stateManager.getTaskTestTemplate(matchedTask.templateId) : null;
        if (!matchedTask || !tpl) {
          showToastMsg('Göreve ait cevap anahtarı şablonu bulunamadı.', 'warning');
          return;
        }
        const allPockets = Array.isArray(tpl.subjects) ? tpl.subjects : [];
        const hasPart2 = allPockets.length > 5;

        if (hasPart2 && fileArr.length === 2) {
          showToastMsg('1. ve 2. Bölüm A5 optik formlar okunuyor...', 'info');
          const c1 = await fileToCanvas(fileArr[0]);
          const p1Res = await scanSingleDesktopTaskPart(c1, tpl, matchedTask, students, 1);
          c1.width = 0; c1.height = 0;
          if (!p1Res.success) { showToastMsg(`⚠️ ${p1Res.error}`, 'warning'); return; }

          const c2 = await fileToCanvas(fileArr[1]);
          const p2Res = await scanSingleDesktopTaskPart(c2, tpl, matchedTask, students, 2);
          c2.width = 0; c2.height = 0;
          if (!p2Res.success) { showToastMsg(`⚠️ ${p2Res.error}`, 'warning'); return; }

          finalizeTaskEvaluation(matchedTask, tpl, { ...p1Res.partAnswers, ...p2Res.partAnswers });
          renderTasksList();
          document.dispatchEvent(new CustomEvent('stateChanged'));
          notifyCloudMasterSync();
          showToastMsg('✅ Her 2 A5 form okundu ve görev puanı işlendi!', 'success');
          openTaskTestReportModal(matchedTask.id);
          return;
        }

        // Tek dosya seçildiyse: 1. Bölümü (veya tek A5 ise tamamını) oku
        showToastMsg('A5 görev optik formu okunuyor...', 'info');
        const c1 = await fileToCanvas(fileArr[0]);
        const p1Res = await scanSingleDesktopTaskPart(c1, tpl, matchedTask, students, 1);
        c1.width = 0; c1.height = 0;
        if (!p1Res.success) { showToastMsg(`⚠️ ${p1Res.error}`, 'warning'); return; }

        if (hasPart2) {
          pendingDesktopPart1 = { taskId: matchedTask.id, part1Answers: p1Res.partAnswers };
          showToastMsg(`✅ 1. Bölüm okundu (${p1Res.markedCount}/${p1Res.topTotalQ} işaretli). Şimdi 2. Bölüm A5 görselini seçin...`, 'info');
          setTimeout(() => {
            if (taskTestDesktopScanInput) {
              taskTestDesktopScanInput.value = '';
              taskTestDesktopScanInput.click();
            }
          }, 900);
          return;
        }

        finalizeTaskEvaluation(matchedTask, tpl, p1Res.partAnswers);
        renderTasksList();
        document.dispatchEvent(new CustomEvent('stateChanged'));
        notifyCloudMasterSync();
        showToastMsg('✅ Görev testi okundu ve görev puanı işlendi!', 'success');
        openTaskTestReportModal(matchedTask.id);
        return;
      }

      // Durum C: Genel "Optik Oku" (ArUco ile otomatik öğrenci tanıma, tek A5 görevler veya 1 dosya için ardışık 2. adım)
      let okCount = 0;
      let lastCompletedTaskId = null;
      const errors = [];
      showToastMsg(`${fileArr.length} A5 görev optik formu okunuyor...`, 'info');

      for (const file of fileArr) {
        const c = await fileToCanvas(file);
        const detected = await detectDesktopTaskByA5Canvas(c, state);
        if (detected.error) {
          c.width = 0; c.height = 0;
          errors.push(detected.error);
          continue;
        }
        const matchedTask = detected.task;
        const tpl = stateManager.getTaskTestTemplate(matchedTask.templateId);
        if (!tpl) {
          c.width = 0; c.height = 0;
          errors.push('Görev şablonu bulunamadı.');
          continue;
        }
        const p1Res = await scanSingleDesktopTaskPart(c, tpl, matchedTask, students, 1);
        c.width = 0; c.height = 0;
        if (!p1Res.success) {
          errors.push(p1Res.error);
          continue;
        }
        if (p1Res.hasPart2 && fileArr.length === 1) {
          pendingDesktopPart1 = { taskId: matchedTask.id, part1Answers: p1Res.partAnswers };
          showToastMsg(`✅ 1. Bölüm okundu (${detected.student.name}). Şimdi 2. Bölüm A5 görselini seçin...`, 'info');
          setTimeout(() => {
            if (taskTestDesktopScanInput) {
              taskTestDesktopScanInput.value = '';
              taskTestDesktopScanInput.click();
            }
          }, 900);
          return;
        }
        if (p1Res.hasPart2) {
          errors.push(`${detected.student.name} görevi 2 A5 gerektiriyor; lütfen kartındaki "Oku" butonundan okutun.`);
          continue;
        }
        finalizeTaskEvaluation(matchedTask, tpl, p1Res.partAnswers);
        okCount++;
        lastCompletedTaskId = matchedTask.id;
      }

      renderTasksList();
      document.dispatchEvent(new CustomEvent('stateChanged'));
      notifyCloudMasterSync();

      if (okCount > 0) {
        showToastMsg(`✅ ${okCount} görev testi okundu ve görev puanları işlendi!${errors.length > 0 ? ' (' + errors.length + ' uyarı)' : ''}`, 'success');
        if (okCount === 1 && lastCompletedTaskId) {
          openTaskTestReportModal(lastCompletedTaskId);
        }
      } else if (errors.length > 0) {
        showToastMsg(`⚠️ ${errors[0]}`, 'warning');
      }
    } catch (err) {
      pendingDesktopPart1 = null;
      showToastMsg(`⚠️ ${err.message || 'Görsel işlenemedi.'}`, 'warning');
    }
  }

  // ==========================================================================
  // 5. ÖĞRENCİ GÖREV TESTİ SINAV KARNESİ (DOĞRU / YANLIŞ ANALİZİ & YAZDIRMA)
  // ==========================================================================
  function buildStudentTaskReportCardData(task, state) {
    if (!task || task.taskType !== 'test') return null;
    const student = (state.students || []).find(s => String(s.id) === String(task.studentId));
    const tpl = stateManager.getTaskTestTemplate(task.templateId);
    if (!student || !tpl) return null;

    const pockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
      ? tpl.subjects
      : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 20 }];
    const key = tpl.answerKey || {};
    const answers = (task.testResult && task.testResult.answers) ? task.testResult.answers : {};
    const maxPts = task.initialPoints !== undefined ? task.initialPoints : (tpl.maxPoints || task.points || 10);

    let globalQ = 1;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalBlank = 0;

    const pocketAnalyses = pockets.map((p, idx) => {
      const qCount = parseInt(p.questionCount, 10) || 10;
      let pCorrect = 0;
      let pWrong = 0;
      let pBlank = 0;
      const items = [];

      for (let localQ = 1; localQ <= qCount; localQ++) {
        const marked = String(answers[globalQ] || '').trim().toUpperCase();
        const expected = String(key[globalQ] || '').trim().toUpperCase();
        let status = 'blank';
        if (!marked) {
          pBlank++;
          totalBlank++;
          status = 'blank';
        } else if (expected && marked === expected) {
          pCorrect++;
          totalCorrect++;
          status = 'correct';
        } else {
          pWrong++;
          totalWrong++;
          status = 'wrong';
        }
        items.push({
          globalQ,
          localQ,
          marked,
          expected,
          status
        });
        globalQ++;
      }

      const pct = qCount > 0 ? Math.round((pCorrect / qCount) * 100) : 0;
      return {
        index: idx + 1,
        name: p.name || `Bölüm ${idx + 1}`,
        questionCount: qCount,
        correct: pCorrect,
        wrong: pWrong,
        blank: pBlank,
        percent: pct,
        items
      };
    });

    const totalQuestions = globalQ - 1;
    const successPercent = totalQuestions > 0 ? parseFloat(((totalCorrect / totalQuestions) * 100).toFixed(1)) : 0;
    const earnedPoints = task.status === 'completed' ? (task.points || 0) : Math.round(maxPts * (successPercent / 100));

    return {
      task,
      student,
      tpl,
      maxPts,
      earnedPoints,
      totalQuestions,
      totalCorrect,
      totalWrong,
      totalBlank,
      successPercent,
      pocketAnalyses
    };
  }

  function openTaskTestReportModal(taskId) {
    const state = stateManager.loadState();
    const task = (state.tasks || []).find(t => t && String(t.id) === String(taskId));
    const report = buildStudentTaskReportCardData(task, state);
    if (!report || !modalTaskTestReport || !taskReportModalBody) {
      showToastMsg('Bu göreve ait sınav karnesi verisi bulunamadı.', 'warning');
      return;
    }
    activeReportTaskId = task.id;

    const { student, tpl, maxPts, earnedPoints, totalQuestions, totalCorrect, totalWrong, totalBlank, successPercent, pocketAnalyses } = report;
    const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, tpl.choicesCount || 4);

    if (taskReportModalTitle) {
      taskReportModalTitle.textContent = `${student.name} ${student.surname} — Görev Testi Sınav Karnesi`;
    }

    taskReportModalBody.innerHTML = `
      <!-- Üst Öğrenci & Puan Özet Kartı -->
      <div style="background: linear-gradient(135deg, rgba(79, 70, 229, 0.08), rgba(16, 185, 129, 0.08)); border: 1px solid var(--border-color); border-radius: 12px; padding: 1rem 1.2rem; margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span style="font-size: 1.1rem; font-weight: 800; color: var(--text-primary);">${escapeHtml(student.name)} ${escapeHtml(student.surname)}</span>
            <span style="font-size: 0.78rem; font-weight: 700; background: var(--bg-primary); padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border-color);">Okul No: ${escapeHtml(student.number || '-')}</span>
            ${student.branch ? `<span style="font-size: 0.78rem; font-weight: 700; background: var(--bg-primary); padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border-color);">${escapeHtml(student.branch)}</span>` : ''}
          </div>
          <div style="font-size: 0.88rem; font-weight: 700; color: var(--primary); margin-top: 4px;">${escapeHtml(task.description)}</div>
          <div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px;">
            Teslim / Okuma Tarihi: ${escapeHtml(formatDateTR(task.completedDate || task.dueDate))} • <em>Haftalık sınav ortalamasına dahil edilmez, yalnızca görev puanı olarak işlenir.</em>
          </div>
        </div>
        <div style="display: flex; gap: 0.65rem; align-items: center; flex-wrap: wrap;">
          <div style="text-align: center; background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: 10px; padding: 0.5rem 0.85rem;">
            <div style="font-size: 0.7rem; color: var(--text-muted); font-weight: 700;">BAŞARI YÜZDESİ</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: var(--primary);">%${successPercent}</div>
          </div>
          <div style="text-align: center; background: #ecfdf5; border: 1.5px solid #10b981; border-radius: 10px; padding: 0.5rem 0.9rem;">
            <div style="font-size: 0.7rem; color: #047857; font-weight: 800;">GÖREV PUANI</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: #059669;">+${earnedPoints} <small style="font-size: 0.78rem; font-weight: 700;">/ ${maxPts}</small></div>
          </div>
        </div>
      </div>

      <!-- Doğru / Yanlış / Boş Sayısal Şerit -->
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.6rem; margin-bottom: 1.1rem;">
        <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.55rem; text-align: center;">
          <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">TOPLAM SORU</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-primary);">${totalQuestions}</div>
        </div>
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; padding: 0.55rem; text-align: center;">
          <div style="font-size: 0.72rem; color: #059669; font-weight: 700;">DOĞRU</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: #059669;">✓ ${totalCorrect}</div>
        </div>
        <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; padding: 0.55rem; text-align: center;">
          <div style="font-size: 0.72rem; color: #dc2626; font-weight: 700;">YANLIŞ</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: #dc2626;">✗ ${totalWrong}</div>
        </div>
        <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.55rem; text-align: center;">
          <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">BOŞ</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-secondary);">⚪ ${totalBlank}</div>
        </div>
      </div>

      <!-- Ders / Cep Bazlı Başarı Tablosu -->
      <div style="margin-bottom: 1.15rem;">
        <h4 style="font-size: 0.88rem; font-weight: 800; margin: 0 0 0.5rem 0; color: var(--text-primary);">📚 Ders / Bölüm Bazlı Başarı Özeti</h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.55rem;">
          ${pocketAnalyses.map(pa => `
            <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.6rem 0.75rem;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <span style="font-weight: 800; font-size: 0.82rem; color: var(--text-primary);">${pa.index}. ${escapeHtml(pa.name)}</span>
                <span style="font-weight: 800; font-size: 0.78rem; color: var(--primary);">%${pa.percent}</span>
              </div>
              <div style="height: 6px; background: var(--border-color); border-radius: 999px; overflow: hidden; margin-bottom: 5px;">
                <div style="height: 100%; width: ${pa.percent}%; background: ${pa.percent >= 75 ? '#10b981' : (pa.percent >= 50 ? '#f59e0b' : '#ef4444')};"></div>
              </div>
              <div style="font-size: 0.74rem; display: flex; justify-content: space-between; color: var(--text-secondary); font-weight: 600;">
                <span>${pa.questionCount} Soru</span>
                <span><strong style="color:#059669;">${pa.correct}D</strong> • <strong style="color:#dc2626;">${pa.wrong}Y</strong> • ${pa.blank}B</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Soru-Soru Doğru / Yanlış Cevap Anahtarı Analizi -->
      <div>
        <h4 style="font-size: 0.88rem; font-weight: 800; margin: 0 0 0.55rem 0; color: var(--text-primary);">🔍 Soru Bazlı Doğru &amp; Yanlış Analizi</h4>
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          ${pocketAnalyses.map(pa => `
            <div style="border: 1px solid var(--border-color); border-radius: 10px; padding: 0.7rem 0.85rem; background: var(--bg-primary);">
              <div style="font-weight: 800; font-size: 0.82rem; color: var(--text-primary); margin-bottom: 0.5rem; border-bottom: 1px solid var(--border-color); padding-bottom: 4px; display: flex; justify-content: space-between;">
                <span>${pa.index}. ${escapeHtml(pa.name)} (${pa.questionCount} Soru)</span>
                <span style="font-size: 0.75rem; color: var(--text-muted);">${pa.correct} Doğru • ${pa.wrong} Yanlış • ${pa.blank} Boş</span>
              </div>
              <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                ${pa.items.map(it => {
                  let bg = 'var(--bg-secondary)';
                  let border = 'var(--border-color)';
                  let color = 'var(--text-secondary)';
                  let label = `${it.localQ}. Boş (Doğru: ${it.expected || '?'})`;
                  if (it.status === 'correct') {
                    bg = '#dcfce7';
                    border = '#86efac';
                    color = '#166534';
                    label = `${it.localQ}. ${it.marked} ✓`;
                  } else if (it.status === 'wrong') {
                    bg = '#fee2e2';
                    border = '#fca5a5';
                    color = '#991b1b';
                    label = `${it.localQ}. ${it.marked} ✗ (D:${it.expected || '?'})`;
                  }
                  return `
                    <button type="button" class="task-report-q-chip" data-gq="${it.globalQ}" data-marked="${it.marked}" title="Tıklayarak işaretlenen şıkkı değiştirin (Soru ${it.localQ} | Öğrenci: ${it.marked || 'Boş'} | Anahtar: ${it.expected || '-'})" style="padding: 4px 8px; border-radius: 6px; border: 1px solid ${border}; background: ${bg}; color: ${color}; font-size: 0.75rem; font-weight: 800; cursor: pointer;">
                      ${escapeHtml(label)}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    // Şık tıklama ile anlık düzeltme
    taskReportModalBody.querySelectorAll('.task-report-q-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const gq = parseInt(chip.getAttribute('data-gq'), 10);
        const cur = chip.getAttribute('data-marked') || '';
        const cycle = ['', ...letters];
        const nextIdx = (cycle.indexOf(cur) + 1) % cycle.length;
        const nextLetter = cycle[nextIdx];
        stateManager.updateTaskTestAnswer(task.id, gq, nextLetter);
        openTaskTestReportModal(task.id);
        renderTasksList();
        document.dispatchEvent(new CustomEvent('stateChanged'));
        notifyCloudMasterSync();
      });
    });

    modalTaskTestReport.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function printTaskTestReportCards(tasksList) {
    const state = stateManager.loadState();
    const reports = (Array.isArray(tasksList) ? tasksList : [])
      .map(t => buildStudentTaskReportCardData(t, state))
      .filter(Boolean);

    if (reports.length === 0) {
      showToastMsg('Yazdırılacak karne bulunamadı.', 'warning');
      return;
    }

    const printArea = document.getElementById('student-exam-slips-print-area');
    if (!printArea) return;

    const pagesHtml = reports.map((rep, idx) => {
      const { student, task, maxPts, earnedPoints, totalQuestions, totalCorrect, totalWrong, totalBlank, successPercent, pocketAnalyses } = rep;
      return `
        <div class="student-slip-item" style="page-break-after: ${idx < reports.length - 1 ? 'always' : 'auto'}; break-after: ${idx < reports.length - 1 ? 'page' : 'auto'}; padding: 8mm 6mm; font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; box-sizing: border-box;">
          <div style="border: 2px solid #0f172a; border-radius: 8px; padding: 12px 16px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #475569;">SINIF ASİSTANI • GÖREV TESTİ SINAV KARNESİ</div>
              <div style="font-size: 18px; font-weight: 900; margin-top: 2px;">${escapeHtml(student.name)} ${escapeHtml(student.surname)} <span style="font-size: 13px; font-weight: 700;">(No: ${escapeHtml(student.number || '-')}${student.branch ? ' • ' + escapeHtml(student.branch) : ''})</span></div>
              <div style="font-size: 13px; font-weight: 700; color: #1e293b; margin-top: 3px;">Görev: ${escapeHtml(task.description)} • Tarih: ${escapeHtml(formatDateTR(task.completedDate || task.dueDate))}</div>
            </div>
            <div style="text-align: right; border-left: 2px solid #cbd5e1; padding-left: 16px;">
              <div style="font-size: 11px; font-weight: 800; color: #475569;">BAŞARI: %${successPercent}</div>
              <div style="font-size: 20px; font-weight: 900; color: #059669;">+${earnedPoints} / ${maxPts} Puan</div>
              <div style="font-size: 11px; font-weight: 700; margin-top: 2px;">${totalQuestions} Soru: ${totalCorrect}D • ${totalWrong}Y • ${totalBlank}B</div>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 12px;">
            <thead>
              <tr style="background: #f1f5f9; border: 1px solid #94a3b8;">
                <th style="padding: 6px 8px; text-align: left; border: 1px solid #94a3b8;">Ders / Bölüm</th>
                <th style="padding: 6px 8px; text-align: center; border: 1px solid #94a3b8;">Soru</th>
                <th style="padding: 6px 8px; text-align: center; border: 1px solid #94a3b8;">Doğru</th>
                <th style="padding: 6px 8px; text-align: center; border: 1px solid #94a3b8;">Yanlış</th>
                <th style="padding: 6px 8px; text-align: center; border: 1px solid #94a3b8;">Boş</th>
                <th style="padding: 6px 8px; text-align: center; border: 1px solid #94a3b8;">Başarı %</th>
              </tr>
            </thead>
            <tbody>
              ${pocketAnalyses.map(pa => `
                <tr>
                  <td style="padding: 5px 8px; font-weight: 700; border: 1px solid #cbd5e1;">${pa.index}. ${escapeHtml(pa.name)}</td>
                  <td style="padding: 5px 8px; text-align: center; border: 1px solid #cbd5e1;">${pa.questionCount}</td>
                  <td style="padding: 5px 8px; text-align: center; font-weight: 700; color: #166534; border: 1px solid #cbd5e1;">${pa.correct}</td>
                  <td style="padding: 5px 8px; text-align: center; font-weight: 700; color: #991b1b; border: 1px solid #cbd5e1;">${pa.wrong}</td>
                  <td style="padding: 5px 8px; text-align: center; border: 1px solid #cbd5e1;">${pa.blank}</td>
                  <td style="padding: 5px 8px; text-align: center; font-weight: 800; border: 1px solid #cbd5e1;">%${pa.percent}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          ${pocketAnalyses.map(pa => `
            <div style="border: 1px solid #94a3b8; border-radius: 6px; padding: 7px 10px; margin-bottom: 8px; page-break-inside: avoid;">
              <div style="font-size: 11.5px; font-weight: 800; margin-bottom: 5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px;">
                ${pa.index}. ${escapeHtml(pa.name)} — Soru Anahtarı Karşılaştırması
              </div>
              <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                ${pa.items.map(it => {
                  const bg = it.status === 'correct' ? '#dcfce7' : (it.status === 'wrong' ? '#fee2e2' : '#f8fafc');
                  const brd = it.status === 'correct' ? '#86efac' : (it.status === 'wrong' ? '#fca5a5' : '#cbd5e1');
                  const txt = it.status === 'correct'
                    ? `${it.localQ}:${it.marked}✓`
                    : (it.status === 'wrong' ? `${it.localQ}:${it.marked}✗(${it.expected})` : `${it.localQ}:-(${it.expected})`);
                  return `<span style="font-size: 10.5px; font-weight: 700; padding: 2px 5px; border-radius: 4px; border: 1px solid ${brd}; background: ${bg};">${escapeHtml(txt)}</span>`;
                }).join('')}
              </div>
            </div>
          `).join('')}
          <div style="font-size: 10px; color: #64748b; margin-top: 6px; text-align: right;">* Bu test haftalık değerlendirme sınav ortalamalarına dahil edilmez; öğrencinin görev puanı hanesine işlenmiştir.</div>
        </div>
      `;
    }).join('');

    printArea.innerHTML = pagesHtml;

    const styleId = 'task-report-print-style';
    let st = document.getElementById(styleId);
    if (!st) {
      st = document.createElement('style');
      st.id = styleId;
      document.head.appendChild(st);
    }
    st.textContent = `
      @media print {
        @page { size: A4 portrait; margin: 5mm; }
        body.print-student-slips > *:not(#student-exam-slips-print-area) { display: none !important; }
        body.print-student-slips #student-exam-slips-print-area { display: block !important; width: 100% !important; }
      }
    `;
    document.body.classList.add('print-student-slips');

    setTimeout(() => {
      window.print();
      const cleanup = () => {
        document.body.classList.remove('print-student-slips');
        const el = document.getElementById(styleId);
        if (el) el.remove();
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      setTimeout(cleanup, 15000);
    }, 150);
  }

  // ==========================================================================
  // 6. KURULUM & ETKİLEŞİM DİNLEYİCİLERİ
  // ==========================================================================
  function setupTasksTab(showToast) {
    toastCallback = showToast;

    const tasksTabButtons = document.querySelectorAll('[data-tasks-tab]');
    tasksTabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        activeTasksTab = btn.getAttribute('data-tasks-tab');
        tasksTabButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderTasksList();
      });
    });

    if (btnAssignTask) {
      btnAssignTask.addEventListener('click', openAssignNewTaskModal);
    }

    if (btnTaskTypeProject) {
      btnTaskTypeProject.addEventListener('click', () => setAssignTaskType('project'));
    }
    if (btnTaskTypeTest) {
      btnTaskTypeTest.addEventListener('click', () => setAssignTaskType('test'));
    }

    if (assignTaskBranchFilter) {
      assignTaskBranchFilter.addEventListener('change', renderAssignStudentChecklist);
    }
    if (assignTaskStudentSearch) {
      assignTaskStudentSearch.addEventListener('input', renderAssignStudentChecklist);
    }
    if (btnAssignSelectAll) {
      btnAssignSelectAll.addEventListener('click', () => {
        getFilteredAssignModalStudents().forEach(s => selectedAssignStudentIds.add(String(s.id)));
        renderAssignStudentChecklist();
      });
    }
    if (btnAssignClearAll) {
      btnAssignClearAll.addEventListener('click', () => {
        selectedAssignStudentIds.clear();
        renderAssignStudentChecklist();
      });
    }

    if (taskTestChoicesCount) {
      taskTestChoicesCount.addEventListener('change', () => {
        draftTestChoicesCount = parseInt(taskTestChoicesCount.value, 10) || 4;
        renderDraftKeyTabsAndGrid();
      });
    }

    document.querySelectorAll('.task-test-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => applyTestPreset(btn.getAttribute('data-preset')));
    });

    if (btnAddTaskTestPocket) {
      btnAddTaskTestPocket.addEventListener('click', () => {
        if (draftTestPockets.length >= 10) return;
        const idx = draftTestPockets.length;
        draftTestPockets.push({
          id: `sub_${idx}`,
          name: `Ders ${idx + 1}`,
          questionCount: 15
        });
        activeKeyPocketIdx = idx;
        renderDraftTestPocketsAndKey();
      });
    }

    if (btnTaskKeyPasteToggle) {
      btnTaskKeyPasteToggle.addEventListener('click', () => {
        if (!taskTestPasteBox) return;
        const open = taskTestPasteBox.style.display === 'none';
        taskTestPasteBox.style.display = open ? 'block' : 'none';
        if (open && taskTestPasteInput) taskTestPasteInput.focus();
      });
    }

    if (btnTaskKeyPasteApply) {
      btnTaskKeyPasteApply.addEventListener('click', () => {
        const raw = (taskTestPasteInput ? taskTestPasteInput.value : '').toUpperCase();
        const validLetters = ['A', 'B', 'C', 'D', 'E'].slice(0, draftTestChoicesCount);
        const extracted = [];
        for (let i = 0; i < raw.length; i++) {
          if (validLetters.includes(raw[i])) extracted.push(raw[i]);
        }
        if (extracted.length === 0) {
          showToastMsg('Geçerli şık harfi (A-' + validLetters[validLetters.length - 1] + ') bulunamadı.', 'warning');
          return;
        }
        const totalQ = draftTestPockets.reduce((s, p) => s + p.questionCount, 0);
        const limit = Math.min(totalQ, extracted.length);
        for (let q = 1; q <= limit; q++) {
          draftTestAnswerKey[q] = extracted[q - 1];
        }
        renderDraftKeyTabsAndGrid();
        showToastMsg(`${limit} sorunun cevap anahtarı otomatik dolduruldu.`, 'success');
      });
    }

    if (btnTaskKeyClear) {
      btnTaskKeyClear.addEventListener('click', () => {
        draftTestAnswerKey = {};
        renderDraftKeyTabsAndGrid();
      });
    }

    if (btnScanTaskOpticalDesktop && taskTestDesktopScanInput) {
      btnScanTaskOpticalDesktop.addEventListener('click', () => {
        pendingScanTargetTaskId = null;
        taskTestDesktopScanInput.value = '';
        taskTestDesktopScanInput.click();
      });
      taskTestDesktopScanInput.addEventListener('change', (e) => {
        handleDesktopTaskOpticalFiles(e.target.files);
        e.target.value = '';
      });
    }

    document.querySelectorAll('#modal-assign-task .close-btn, #modal-assign-task .close-btn-action').forEach(btn => {
      btn.addEventListener('click', () => {
        if (modalAssignTask) modalAssignTask.classList.remove('active');
      });
    });

    document.querySelectorAll('#modal-complete-task .close-btn, #modal-complete-task .close-btn-action').forEach(btn => {
      btn.addEventListener('click', () => {
        if (modalCompleteTask) modalCompleteTask.classList.remove('active');
      });
    });

    const closeReportModal = () => {
      if (modalTaskTestReport) modalTaskTestReport.classList.remove('active');
    };
    if (btnCloseTaskReport) btnCloseTaskReport.addEventListener('click', closeReportModal);
    if (btnCloseTaskReportX) btnCloseTaskReportX.addEventListener('click', closeReportModal);
    if (btnPrintSingleTaskReport) {
      btnPrintSingleTaskReport.addEventListener('click', () => {
        const state = stateManager.loadState();
        const t = (state.tasks || []).find(item => item && String(item.id) === String(activeReportTaskId));
        if (t) printTaskTestReportCards([t]);
      });
    }

    const closeGroupPreviewModal = () => {
      if (modalTaskGroupPreview) modalTaskGroupPreview.classList.remove('active');
    };
    if (btnCloseTaskGroupPreview) btnCloseTaskGroupPreview.addEventListener('click', closeGroupPreviewModal);
    if (btnCloseTaskGroupPreviewX) btnCloseTaskGroupPreviewX.addEventListener('click', closeGroupPreviewModal);
    if (modalTaskGroupPreview) {
      modalTaskGroupPreview.addEventListener('click', (e) => {
        if (e.target === modalTaskGroupPreview) closeGroupPreviewModal();
      });
    }
    if (btnPrintTaskGroupPreview) {
      btnPrintTaskGroupPreview.addEventListener('click', () => {
        const completed = activePreviewGroupTasks.filter(t => t && t.testResult);
        if (completed.length === 0) {
          showToastMsg('Bu grupta henüz okunmuş öğrenci karnesi bulunmuyor.', 'warning');
          return;
        }
        printTaskTestReportCards(completed);
      });
    }

    const closeGroupPrintChoiceModal = () => {
      if (modalTaskGroupPrintChoice) modalTaskGroupPrintChoice.classList.remove('active');
    };
    if (btnCloseTaskGroupPrintChoice) btnCloseTaskGroupPrintChoice.addEventListener('click', closeGroupPrintChoiceModal);
    if (btnCloseTaskGroupPrintChoiceX) btnCloseTaskGroupPrintChoiceX.addEventListener('click', closeGroupPrintChoiceModal);
    if (modalTaskGroupPrintChoice) {
      modalTaskGroupPrintChoice.addEventListener('click', (e) => {
        if (e.target === modalTaskGroupPrintChoice) closeGroupPrintChoiceModal();
      });
    }
    if (btnGroupPrintOptical) {
      btnGroupPrintOptical.addEventListener('click', () => {
        const list = activePrintChoiceGroupTasks.filter(t => t && t.taskType === 'test');
        closeGroupPrintChoiceModal();
        if (list.length === 0) {
          showToastMsg('Yazdırılacak test görevi bulunamadı.', 'warning');
          return;
        }
        printTaskOpticalForms(list);
      });
    }
    if (btnGroupPrintReportCards) {
      btnGroupPrintReportCards.addEventListener('click', () => {
        const printableTasks = activePrintChoiceGroupTasks.filter(t => t && t.testResult);
        if (printableTasks.length === 0) {
          showToastMsg('Bu grupta henüz okunmuş/tamamlanmış öğrenci karnesi bulunmuyor.', 'warning');
          return;
        }
        closeGroupPrintChoiceModal();
        printTaskTestReportCards(printableTasks);
      });
    }

    // Görev Teslim Tarihi Uyarısı Modal Dinleyicileri
    const modalTaskDueAlert = document.getElementById('modal-task-due-alert');
    const btnCloseTaskDueAlert = document.getElementById('btn-close-task-due-alert');
    const btnCloseTaskDueAlertX = document.getElementById('btn-close-task-due-alert-x');
    const btnGoToTasksFromAlert = document.getElementById('btn-go-to-tasks-from-alert');

    const dismissCurrentDueTasks = () => {
      if (modalTaskDueAlert) modalTaskDueAlert.classList.remove('active');
      const state = stateManager.loadState();
      const todayStr = window.formatLocalDate ? window.formatLocalDate() : new Date().toISOString().slice(0, 10);
      const validStudentIds = new Set((state.students || []).map(s => String(s.id)));
      const dueTaskIds = (state.tasks || [])
        .filter(t => t.status === 'active' && t.dueDate && t.dueDate <= todayStr && validStudentIds.has(String(t.studentId)))
        .map(t => t.id);
      sessionStorage.setItem('sinif_asistani_dismissed_due_task_ids', JSON.stringify(dueTaskIds));
    };

    if (btnCloseTaskDueAlert) btnCloseTaskDueAlert.addEventListener('click', dismissCurrentDueTasks);
    if (btnCloseTaskDueAlertX) btnCloseTaskDueAlertX.addEventListener('click', dismissCurrentDueTasks);
    if (modalTaskDueAlert) {
      modalTaskDueAlert.addEventListener('click', (e) => {
        if (e.target === modalTaskDueAlert) dismissCurrentDueTasks();
      });
    }
    if (btnGoToTasksFromAlert) {
      btnGoToTasksFromAlert.addEventListener('click', () => {
        dismissCurrentDueTasks();
        const tabBtn = document.querySelector('[data-tab="tasks"]');
        if (tabBtn) tabBtn.click();
      });
    }

    // Form Submission: Assign Task (veya Test Şablonu Güncelleme)
    if (formAssignTask) {
      formAssignTask.addEventListener('submit', (e) => {
        e.preventDefault();
        const editingTplId = assignTaskEditTemplateId ? assignTaskEditTemplateId.value.trim() : '';
        const description = assignTaskDescription.value.trim();
        const points = parseInt(assignTaskPoints.value, 10) || (currentAssignTaskType === 'test' ? 10 : 5);
        const dueDateRaw = assignTaskDueDate.value;
        const dueDate = window.toISODate ? window.toISODate(dueDateRaw) : dueDateRaw;

        if (!description || !dueDate) {
          showToastMsg('Lütfen görev açıklamasını ve son teslim tarihini girin!', 'warning');
          return;
        }

        if (currentAssignTaskType === 'test') {
          const totalQ = draftTestPockets.reduce((s, p) => s + (parseInt(p.questionCount, 10) || 10), 0);
          const filledCount = Object.keys(draftTestAnswerKey).filter(k => draftTestAnswerKey[k]).length;
          if (filledCount < totalQ) {
            showToastMsg(`Lütfen cevap anahtarındaki tüm soruları doldurun (${filledCount} / ${totalQ} girildi).`, 'warning');
            return;
          }
        }

        // Sadece mevcut test şablonunu düzenleme modu
        if (editingTplId) {
          const updatedTpl = stateManager.saveTaskTestTemplate({
            id: editingTplId,
            title: description,
            choicesCount: draftTestChoicesCount,
            subjects: draftTestPockets,
            answerKey: draftTestAnswerKey,
            maxPoints: points,
            dueDate
          }, true);

          // Bağlı görev kartlarının başlık/maks puan/son tarih bilgilerini senkronla
          const st = stateManager.state;
          if (updatedTpl && Array.isArray(st.tasks)) {
            st.tasks.forEach(t => {
              if (t && String(t.templateId) === String(editingTplId)) {
                t.description = description;
                t.dueDate = dueDate;
                t.initialPoints = points;
                if (t.status !== 'completed') {
                  t.points = points;
                } else {
                  stateManager.recalculateTaskTestEvaluation(t.id, true);
                }
              }
            });
          }
          stateManager.saveState('Test görevi şablonu güncellendi');
          if (modalAssignTask) modalAssignTask.classList.remove('active');
          renderTasksList();
          document.dispatchEvent(new CustomEvent('stateChanged'));
          notifyCloudMasterSync();
          showToastMsg('Test görevi ve cevap anahtarı güncellendi.', 'success');
          return;
        }

        const studentIds = Array.from(selectedAssignStudentIds);
        if (studentIds.length === 0) {
          showToastMsg('Lütfen en az bir öğrenci seçin!', 'warning');
          return;
        }

        const createdTasks = stateManager.addBulkTaskAssignments(studentIds, description, points, dueDate, {
          taskType: currentAssignTaskType,
          testConfig: currentAssignTaskType === 'test' ? {
            choicesCount: draftTestChoicesCount,
            subjects: draftTestPockets,
            answerKey: draftTestAnswerKey
          } : null
        });

        if (modalAssignTask) modalAssignTask.classList.remove('active');
        renderTasksList();
        document.dispatchEvent(new CustomEvent('stateChanged'));
        notifyCloudMasterSync();

        if (currentAssignTaskType === 'test') {
          showToastMsg(`🎯 ${createdTasks.length} öğrenciye optik formlu test görevi atandı! Kart üzerinden A4 optik formları yazdırabilirsiniz.`, 'success');
        } else {
          showToastMsg(`✅ ${createdTasks.length} öğrenciye proje görevi atandı.`, 'success');
        }
      });
    }

    // Puan Arttırma / Azaltma Butonları
    if (btnTaskPtsMinus5) btnTaskPtsMinus5.addEventListener('click', () => adjustCompleteTaskPoints(-5));
    if (btnTaskPtsMinus1) btnTaskPtsMinus1.addEventListener('click', () => adjustCompleteTaskPoints(-1));
    if (btnTaskPtsPlus1) btnTaskPtsPlus1.addEventListener('click', () => adjustCompleteTaskPoints(1));
    if (btnTaskPtsPlus5) btnTaskPtsPlus5.addEventListener('click', () => adjustCompleteTaskPoints(5));
    if (completeTaskPoints) {
      completeTaskPoints.addEventListener('input', updateCompleteTaskPointsBadge);
      completeTaskPoints.addEventListener('change', updateCompleteTaskPointsBadge);
    }

    // Form Submission: Complete Task
    if (formCompleteTask) {
      formCompleteTask.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = completeTaskId.value;
        const dateRaw = completeTaskDate.value;
        const date = window.toISODate ? window.toISODate(dateRaw) : dateRaw;

        if (!id || !date) {
          showToastMsg('Lütfen teslim tarihini belirtin!', 'warning');
          return;
        }

        const newPoints = parseInt(completeTaskPoints ? completeTaskPoints.value : 5, 10);
        const originalPoints = parseInt(completeTaskPoints && completeTaskPoints.dataset.originalPoints ? completeTaskPoints.dataset.originalPoints : newPoints, 10);

        const success = stateManager.completeTaskAssignment(id, date, newPoints);
        if (success) {
          const diff = newPoints - originalPoints;
          let msg = `Görev teslim alındı ve ${newPoints} performans puanı eklendi.`;
          if (diff > 0) {
            msg = `🌟 Harika! Görev teslim alındı, +${diff} ek puanla toplam ${newPoints} puan eklendi.`;
          } else if (diff < 0) {
            msg = `Görev teslim alındı, değerlendirmeye göre ${newPoints} puan eklendi (${diff} puan).`;
          }
          showToastMsg(msg, 'success');
        } else {
          showToastMsg('Bir hata oluştu. Görev bulunamadı.', 'danger');
        }

        if (modalCompleteTask) modalCompleteTask.classList.remove('active');
        renderTasksList();
        document.dispatchEvent(new CustomEvent('stateChanged'));
        notifyCloudMasterSync();
      });
    }

    // Filter listeners
    if (searchTask) searchTask.addEventListener('input', renderTasksList);
    if (filterTaskStudent) filterTaskStudent.addEventListener('change', renderTasksList);

    const tasksFilterBranch = document.getElementById('tasks-filter-branch');
    if (tasksFilterBranch) {
      tasksFilterBranch.addEventListener('change', () => {
        populateStudentFilter();
        renderTasksList();
      });
    }

    populateStudentFilter();

    document.addEventListener('stateChanged', () => {
      populateStudentFilter();
      checkDueTasksNotification();
    });
  }

  function populateStudentFilter() {
    if (!filterTaskStudent) return;
    const state = stateManager.loadState();
    const currentVal = filterTaskStudent.value || 'all';
    const selectBranch = document.getElementById('tasks-filter-branch');
    const branchFilter = selectBranch ? selectBranch.value : 'all';

    filterTaskStudent.innerHTML = '<option value="all">Tüm Öğrenciler</option>';

    const activeStudents = (state.students || []).filter(student => {
      return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
    });

    const sorted = [...activeStudents].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr'));
    sorted.forEach(std => {
      const opt = document.createElement('option');
      opt.value = std.id;
      opt.textContent = `${std.name} ${std.surname}`;
      filterTaskStudent.appendChild(opt);
    });

    const exists = activeStudents.some(s => String(s.id) === String(currentVal));
    filterTaskStudent.value = exists ? currentVal : 'all';
  }

  // ==========================================================================
  // 7. GÖREV KARTLARI LİSTESİ RENDER
  // ==========================================================================
  function openTaskGroupPrintChoiceModal(groupTasks, groupTitle) {
    const list = Array.isArray(groupTasks) ? groupTasks : [];
    activePrintChoiceGroupTasks = list;
    if (!modalTaskGroupPrintChoice) {
      const printableTasks = list.filter(t => t && t.testResult);
      if (printableTasks.length > 0) printTaskTestReportCards(printableTasks);
      else printTaskOpticalForms(list);
      return;
    }
    const scoredCount = list.filter(t => t && t.testResult).length;
    if (taskGroupPrintChoiceSubtitle) {
      taskGroupPrintChoiceSubtitle.textContent = `${groupTitle || 'Test Görevi'} • ${list.length} Öğrenci (${scoredCount} Okunmuş Karne). Ne yazdırmak istiyorsunuz?`;
    }
    modalTaskGroupPrintChoice.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function openTaskGroupPreviewModal(dateKey, groupTasks) {
    if (!modalTaskGroupPreview || !taskGroupPreviewBody) return;
    const state = stateManager.loadState();
    const list = Array.isArray(groupTasks) ? groupTasks : [];
    activePreviewGroupTasks = list;

    const dateParts = getDateBadgePartsTR(dateKey);
    const titleSet = new Set(list.map(t => (t && t.description) ? String(t.description).trim() : '').filter(Boolean));
    const groupTitleText = titleSet.size === 1
      ? Array.from(titleSet)[0]
      : (titleSet.size > 1 ? `${titleSet.size} Farklı Test Görevi` : 'Test Görevi');

    if (taskGroupPreviewTitle) {
      taskGroupPreviewTitle.textContent = `${dateParts.full} — ${groupTitleText}`;
    }

    const rows = list.map(task => {
      const student = (state.students || []).find(s => String(s.id) === String(task.studentId));
      const tr = task.testResult || null;
      const hasResult = Boolean(tr);
      const correct = hasResult ? (parseInt(tr.correct, 10) || 0) : null;
      const wrong = hasResult ? (parseInt(tr.wrong, 10) || 0) : null;
      const blank = hasResult ? (parseInt(tr.blank, 10) || 0) : null;
      const net = hasResult ? getTaskTestNetScore(task) : null;
      const maxPts = task.initialPoints !== undefined ? task.initialPoints : (task.points || 0);
      const points = hasResult || task.status === 'completed' ? (parseFloat(task.points) || 0) : null;

      return {
        task,
        student,
        studentName: student ? `${student.name || ''} ${student.surname || ''}`.trim() : 'Bilinmeyen Öğrenci',
        studentNo: student ? (student.number || '-') : '-',
        branch: student ? (student.branch || '') : '',
        photo: student ? student.photo : null,
        hasResult,
        correct,
        wrong,
        blank,
        net,
        points,
        maxPts
      };
    });

    rows.sort((a, b) => {
      const aDone = a.points !== null ? 1 : 0;
      const bDone = b.points !== null ? 1 : 0;
      if (aDone !== bDone) return bDone - aDone;
      if (aDone && bDone) {
        if (b.points !== a.points) return b.points - a.points;
        if ((b.net || 0) !== (a.net || 0)) return (b.net || 0) - (a.net || 0);
      }
      return a.studentName.localeCompare(b.studentName, 'tr');
    });

    const scoredRows = rows.filter(r => r.hasResult);
    const avgCorrect = scoredRows.length ? (scoredRows.reduce((s, r) => s + r.correct, 0) / scoredRows.length).toFixed(1) : '—';
    const avgWrong = scoredRows.length ? (scoredRows.reduce((s, r) => s + r.wrong, 0) / scoredRows.length).toFixed(1) : '—';
    const avgNet = scoredRows.length ? (scoredRows.reduce((s, r) => s + r.net, 0) / scoredRows.length).toFixed(1) : '—';
    const ptsRows = rows.filter(r => r.points !== null);
    const avgPoints = ptsRows.length ? (ptsRows.reduce((s, r) => s + r.points, 0) / ptsRows.length).toFixed(1) : '—';

    const hasPenalty = scoredRows.some(r => r.task.testResult && parseFloat(r.task.testResult.penaltyRate) > 0);
    if (taskGroupPreviewNote) {
      taskGroupPreviewNote.textContent = hasPenalty
        ? '💡 Net hesabı ilgili testin yanlış/doğru ceza oranına göre hesaplanmıştır.'
        : '💡 Net hesabı: Yanlış doğruyu götürmez (Net = Doğru).';
    }

    if (btnPrintTaskGroupPreview) {
      const printableCount = rows.filter(r => r.hasResult).length;
      btnPrintTaskGroupPreview.disabled = printableCount === 0;
      btnPrintTaskGroupPreview.style.opacity = printableCount === 0 ? '0.55' : '1';
      btnPrintTaskGroupPreview.innerHTML = `<i data-lucide="printer" style="width: 15px; height: 15px;"></i> Tüm Karneleri Yazdır${printableCount > 0 ? ' (' + printableCount + ')' : ''}`;
    }

    taskGroupPreviewBody.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 0.6rem; margin-bottom: 1rem;">
        <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.55rem 0.7rem; text-align: center;">
          <div style="font-size: 0.68rem; color: var(--text-muted); font-weight: 700;">ÖĞRENCİ</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-primary);">${rows.length}</div>
        </div>
        <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.55rem 0.7rem; text-align: center;">
          <div style="font-size: 0.68rem; color: var(--text-muted); font-weight: 700;">OKUNAN</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--primary);">${scoredRows.length} / ${rows.length}</div>
        </div>
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 8px; padding: 0.55rem 0.7rem; text-align: center;">
          <div style="font-size: 0.68rem; color: #059669; font-weight: 700;">ORT. DOĞRU</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: #059669;">${avgCorrect}</div>
        </div>
        <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.25); border-radius: 8px; padding: 0.55rem 0.7rem; text-align: center;">
          <div style="font-size: 0.68rem; color: #dc2626; font-weight: 700;">ORT. YANLIŞ</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: #dc2626;">${avgWrong}</div>
        </div>
        <div style="background: rgba(79, 70, 229, 0.08); border: 1px solid rgba(79, 70, 229, 0.25); border-radius: 8px; padding: 0.55rem 0.7rem; text-align: center;">
          <div style="font-size: 0.68rem; color: var(--primary); font-weight: 700;">ORT. NET</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--primary);">${avgNet}</div>
        </div>
        <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 8px; padding: 0.55rem 0.7rem; text-align: center;">
          <div style="font-size: 0.68rem; color: #047857; font-weight: 700;">ORT. PUAN</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: #059669;">${avgPoints}</div>
        </div>
      </div>

      <div style="overflow-x: auto; border: 1px solid var(--border-color); border-radius: 10px; background: var(--bg-primary);">
        <table class="task-group-preview-table">
          <thead>
            <tr>
              <th style="width: 42px;">#</th>
              <th class="col-left">Öğrenci</th>
              <th>Doğru</th>
              <th>Yanlış</th>
              <th>Boş</th>
              <th>Net</th>
              <th>Puan</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, idx) => {
              const initials = r.student
                ? `${(r.student.name || '')[0] || ''}${(r.student.surname || '')[0] || ''}`
                : '?';
              const miniAvatar = r.photo
                ? `<img src="${r.photo}" style="width: 30px; height: 30px; border-radius: 50%; object-fit: cover; border: 1px solid var(--border-color); flex-shrink: 0;">`
                : `<div style="width: 30px; height: 30px; border-radius: 50%; background: var(--primary-light); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.72rem; flex-shrink: 0;">${escapeHtml(initials)}</div>`;
              const netDisplay = r.net !== null ? (Number.isInteger(r.net) ? r.net : r.net.toFixed(2)) : '—';
              const ptsDisplay = r.points !== null
                ? `<strong style="color: #059669;">+${r.points}</strong> <small style="color: var(--text-muted);">/ ${r.maxPts}</small>`
                : `<span style="font-size: 0.74rem; color: var(--text-muted);">Bekliyor</span>`;
              const taskDescTag = titleSet.size > 1 && r.task.description
                ? `<div style="font-size: 0.7rem; color: var(--text-muted);">${escapeHtml(r.task.description)}</div>`
                : '';

              return `
                <tr class="${r.hasResult ? '' : 'pending-row'}">
                  <td style="font-weight: 700; color: var(--text-muted);">${idx + 1}</td>
                  <td class="col-left">
                    <div style="display: flex; align-items: center; gap: 0.55rem;">
                      ${miniAvatar}
                      <div style="min-width: 0;">
                        <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(r.studentName)}</div>
                        <div style="font-size: 0.72rem; color: var(--text-muted);">No: ${escapeHtml(r.studentNo)}${r.branch ? ' • ' + escapeHtml(r.branch) : ''}</div>
                        ${taskDescTag}
                      </div>
                    </div>
                  </td>
                  <td style="font-weight: 800; color: #059669;">${r.correct !== null ? r.correct : '—'}</td>
                  <td style="font-weight: 800; color: #dc2626;">${r.wrong !== null ? r.wrong : '—'}</td>
                  <td style="font-weight: 700; color: var(--text-muted);">${r.blank !== null ? r.blank : '—'}</td>
                  <td style="font-weight: 800; color: var(--primary);">${netDisplay}</td>
                  <td>${ptsDisplay}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    modalTaskGroupPreview.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function createStudentTaskCard(task, state, allTasks, todayStr) {
    const student = (state.students || []).find(s => String(s.id) === String(task.studentId));
    if (!student) return null;

    const isTestTask = task.taskType === 'test';
    const tpl = isTestTask ? stateManager.getTaskTestTemplate(task.templateId) : null;
    const siblingTestTasks = (isTestTask && task.templateId)
      ? allTasks.filter(item => item && item.taskType === 'test' && String(item.templateId) === String(task.templateId))
      : [];

    const initials = `${(student.name || '')[0] || ''}${(student.surname || '')[0] || ''}`;
    const avatarHtml = student.photo
      ? `<img src="${student.photo}" class="task-student-avatar" style="width: 45px; height: 45px; border-radius: 50%; object-fit: cover;">`
      : `<div class="task-student-avatar" style="width: 45px; height: 45px; border-radius: 50%; background: var(--primary-light); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.9rem;">${escapeHtml(initials)}</div>`;

    const pointsSign = task.points >= 0 ? '+' : '';
    const pointsColor = task.points >= 0 ? 'var(--success)' : 'var(--danger)';
    const maxPtsLabel = (isTestTask && task.status === 'completed' && task.initialPoints !== undefined)
      ? ` / ${task.initialPoints}`
      : '';

    const card = document.createElement('div');
    card.className = `glass-card task-card ${task.status === 'completed' ? 'completed' : (task.dueDate < todayStr ? 'overdue' : 'active')}`;

    let typeBadgeHtml = '';
    if (isTestTask) {
      const pocketCnt = tpl && Array.isArray(tpl.subjects) ? tpl.subjects.length : 1;
      const qCnt = tpl ? tpl.totalQuestions : (task.testResult?.totalQuestions || 15);
      const a5Badge = pocketCnt > 5 ? '2 A5 (Bölüm 1+2)' : '1 A5';
      typeBadgeHtml = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; margin-bottom: 0.55rem;">
          <span style="font-size: 0.7rem; font-weight: 800; background: rgba(16, 185, 129, 0.12); color: #059669; border: 1px solid rgba(16, 185, 129, 0.3); padding: 2px 8px; border-radius: 999px; display: inline-flex; align-items: center; gap: 4px;">
            <i data-lucide="scan-line" style="width: 12px; height: 12px;"></i> OPTİK TEST • ${pocketCnt} Cep / ${qCnt} Soru • ${a5Badge}
          </span>
          ${tpl ? `<button type="button" class="btn btn-secondary btn-sm edit-test-tpl-btn" style="padding: 2px 7px; font-size: 0.7rem; height: auto;" title="Cevap Anahtarını ve Cepleri Düzenle">🔑 Anahtar</button>` : ''}
        </div>
      `;
    } else {
      typeBadgeHtml = `
        <div style="margin-bottom: 0.5rem;">
          <span style="font-size: 0.68rem; font-weight: 700; background: rgba(79, 70, 229, 0.1); color: var(--primary); padding: 2px 8px; border-radius: 999px;">
            📋 PROJE GÖREVİ
          </span>
        </div>
      `;
    }

    let testSummaryHtml = '';
    if (isTestTask && task.status === 'completed' && task.testResult) {
      const tr = task.testResult;
      testSummaryHtml = `
        <div style="margin-top: 0.65rem; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.45rem 0.65rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; font-size: 0.76rem;">
          <span><strong style="color:#059669;">✓ ${tr.correct}D</strong> • <strong style="color:#dc2626;">✗ ${tr.wrong}Y</strong> • <span style="color:var(--text-muted);">${tr.blank}B</span></span>
          <span style="font-weight: 800; color: var(--primary);">%${tr.successPercent} Başarı</span>
        </div>
      `;
    }

    let footerHtml = '';
    if (task.status === 'completed') {
      footerHtml = `
        <div class="task-card-footer" style="margin-top: 1rem; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-color); padding-top: 0.75rem; flex-wrap: wrap; gap: 0.45rem;">
          <span style="font-size: 0.74rem; color: var(--success); font-weight: 700; display: flex; align-items: center; gap: 0.25rem;">
            <i data-lucide="check-circle-2" style="width: 14px; height: 14px;"></i> ${formatDateTR(task.completedDate)}
          </span>
          <div style="display: flex; gap: 0.35rem; flex-wrap: wrap;">
            ${isTestTask && task.testResult ? `
              <button class="btn btn-primary btn-sm view-task-report-btn" style="padding: 0.32rem 0.6rem; font-size: 0.74rem; font-weight: 700; display: flex; align-items: center; gap: 4px;" title="Doğru/Yanlış Sınav Karnesini Aç">
                <i data-lucide="file-check-2" style="width: 13px; height: 13px;"></i> Sınav Karnesi
              </button>
            ` : ''}
            <button class="btn btn-danger btn-sm delete-task-btn" style="padding: 0.35rem; display: flex; align-items: center; justify-content: center;" title="Görevi Sil">
              <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
            <button class="btn btn-secondary btn-sm undo-task-btn" style="padding: 0.35rem 0.55rem; font-size: 0.73rem; display: flex; align-items: center; gap: 0.2rem;">
              <i data-lucide="undo-2" style="width: 12px; height: 12px;"></i> Geri Al
            </button>
          </div>
        </div>
      `;
    } else {
      const isOverdue = task.dueDate < todayStr;
      const dateIcon = isOverdue ? 'alert-triangle' : 'calendar';
      const dateLabel = isOverdue ? `Süresi Geçti: ${formatDateTR(task.dueDate)}` : `Son: ${formatDateTR(task.dueDate)}`;

      footerHtml = `
        <div class="task-card-footer" style="margin-top: 1rem; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-color); padding-top: 0.75rem; flex-wrap: wrap; gap: 0.45rem;">
          <span style="font-size: 0.74rem; display: flex; align-items: center; gap: 0.25rem; font-weight: 600; color: ${isOverdue ? 'var(--danger)' : 'var(--text-secondary)'};">
            <i data-lucide="${dateIcon}" style="width: 14px; height: 14px;"></i> ${dateLabel}
          </span>
          <div style="display: flex; gap: 0.3rem; flex-wrap: wrap;">
            ${isTestTask ? `
              <button class="btn btn-secondary btn-sm print-task-optical-btn" style="padding: 0.32rem 0.5rem; font-size: 0.72rem; font-weight: 700; display: flex; align-items: center; gap: 3px;" title="Bu öğrenci için A4 görev optik formu yazdır">
                <i data-lucide="printer" style="width: 13px; height: 13px; color: #059669;"></i> Optik
              </button>
              ${siblingTestTasks.length > 1 ? `
                <button class="btn btn-secondary btn-sm print-group-optical-btn" style="padding: 0.32rem 0.5rem; font-size: 0.72rem; font-weight: 700;" title="Bu test görevinin atandığı tüm öğrenciler (${siblingTestTasks.length} kişi) için A4 optik formları toplu yazdır">
                  🖨️ Toplu (${siblingTestTasks.length})
                </button>
              ` : ''}
              <button class="btn btn-secondary btn-sm scan-single-task-btn" style="padding: 0.32rem 0.5rem; font-size: 0.72rem; font-weight: 700; display: flex; align-items: center; gap: 3px;" title="Optik form fotoğrafını yükleyerek oku">
                <i data-lucide="camera" style="width: 13px; height: 13px; color: var(--primary);"></i> Oku
              </button>
            ` : ''}
            <button class="btn btn-danger btn-sm delete-task-btn" style="padding: 0.35rem; display: flex; align-items: center; justify-content: center;" title="Görevi Sil">
              <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
            <button class="btn btn-success btn-sm complete-task-btn" style="padding: 0.32rem 0.55rem; font-size: 0.73rem; display: flex; align-items: center; gap: 0.2rem;">
              <i data-lucide="check" style="width: 13px; height: 13px;"></i> Teslim Al
            </button>
          </div>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="task-card-header" style="display: flex; gap: 0.75rem; align-items: center; margin-bottom: 0.6rem;">
        ${avatarHtml}
        <div style="flex: 1; min-width: 0;">
          <h4 style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(student.name)} ${escapeHtml(student.surname)}</h4>
          <span style="font-size: 0.75rem; color: var(--text-muted);">Okul No: ${escapeHtml(student.number || '-')}${student.branch ? ' • ' + escapeHtml(student.branch) : ''}</span>
        </div>
        <span class="task-badge-points" style="font-size: 0.8rem; font-weight: 800; background: ${task.points >= 0 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)'}; color: ${pointsColor}; padding: 0.2rem 0.55rem; border-radius: 6px; white-space: nowrap;">
          ${pointsSign}${task.points}${maxPtsLabel} Puan
        </span>
      </div>
      ${typeBadgeHtml}
      <div class="task-card-body" style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4; font-style: italic;">
        ${escapeHtml(task.description)}
      </div>
      ${testSummaryHtml}
      ${footerHtml}
    `;

    const btnEditTpl = card.querySelector('.edit-test-tpl-btn');
    if (btnEditTpl && task.templateId) {
      btnEditTpl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openEditTaskTemplateModal(task.templateId);
      });
    }

    const btnPrintSingleOpt = card.querySelector('.print-task-optical-btn');
    if (btnPrintSingleOpt) {
      btnPrintSingleOpt.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        printTaskOpticalForms([task]);
      });
    }

    const btnPrintGroupOpt = card.querySelector('.print-group-optical-btn');
    if (btnPrintGroupOpt) {
      btnPrintGroupOpt.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        printTaskOpticalForms(siblingTestTasks);
      });
    }

    const btnScanSingle = card.querySelector('.scan-single-task-btn');
    if (btnScanSingle && taskTestDesktopScanInput) {
      btnScanSingle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        pendingScanTargetTaskId = task.id;
        taskTestDesktopScanInput.value = '';
        taskTestDesktopScanInput.click();
      });
    }

    const btnViewReport = card.querySelector('.view-task-report-btn');
    if (btnViewReport) {
      btnViewReport.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openTaskTestReportModal(task.id);
      });
    }

    const btnDelete = card.querySelector('.delete-task-btn');
    if (btnDelete) {
      btnDelete.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isConfirmed = window.confirmAsync
          ? await window.confirmAsync('Bu görev kaydını silmek istediğinize emin misiniz?')
          : confirm('Bu görev kaydını silmek istediğinize emin misiniz?');
        if (isConfirmed) {
          stateManager.deleteTaskAssignment(task.id);
          showToastMsg('Görev silindi.', 'success');
          renderTasksList();
          document.dispatchEvent(new CustomEvent('stateChanged'));
          notifyCloudMasterSync();
        }
      });
    }

    const btnComplete = card.querySelector('.complete-task-btn');
    if (btnComplete) {
      btnComplete.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (completeTaskId) completeTaskId.value = task.id;
        if (completeTaskDate) completeTaskDate.value = window.formatLocalDate ? window.formatLocalDate() : new Date().toISOString().slice(0, 10);

        const defaultPts = task.points !== undefined ? task.points : 5;
        if (completeTaskPoints) {
          completeTaskPoints.dataset.originalPoints = defaultPts;
          completeTaskPoints.value = defaultPts;
        }
        if (completeTaskStudentName) {
          const branchText = student.branch ? ` [${student.branch}]` : '';
          completeTaskStudentName.textContent = `${student.name} ${student.surname} (No: ${student.number})${branchText}`;
        }
        if (completeTaskDescText) {
          completeTaskDescText.textContent = `"${task.description}"`;
        }
        updateCompleteTaskPointsBadge();

        if (modalCompleteTask) modalCompleteTask.classList.add('active');
        if (window.safeCreateIcons) window.safeCreateIcons();
      });
    }

    const btnUndo = card.querySelector('.undo-task-btn');
    if (btnUndo) {
      btnUndo.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isConfirmed = window.confirmAsync
          ? await window.confirmAsync('Bu görevin teslim edilme durumunu iptal etmek ve eklenen puanı silmek istediğinize emin misiniz?')
          : confirm('Bu görevin teslim edilme durumunu iptal etmek ve eklenen puanı silmek istediğinize emin misiniz?');
        if (isConfirmed) {
          const success = stateManager.undoTaskAssignmentCompletion(task.id);
          if (success) {
            showToastMsg('Görev teslim işlemi iptal edildi ve puanlar geri alındı.', 'success');
            renderTasksList();
            document.dispatchEvent(new CustomEvent('stateChanged'));
            if (task.taskType === 'test' && window.CloudSync && typeof window.CloudSync.pushLiveTaskTestReset === 'function') {
              window.CloudSync.pushLiveTaskTestReset([{
                taskId: task.id,
                templateId: task.templateId || null,
                studentId: task.studentId,
                studentNo: student.number || '',
                studentName: `${student.name || ''} ${student.surname || ''}`.trim()
              }], 'desktop').catch(() => {});
            }
            notifyCloudMasterSync();
          }
        }
      });
    }

    return card;
  }

  function renderTasksList() {
    const state = stateManager.loadState();
    const query = searchTask ? searchTask.value.toLocaleLowerCase('tr-TR').trim() : '';
    const studentFilter = filterTaskStudent ? filterTaskStudent.value : 'all';
    const todayStr = window.formatLocalDate ? window.formatLocalDate() : new Date().toISOString().slice(0, 10);
    const selectBranch = document.getElementById('tasks-filter-branch');
    const branchFilter = selectBranch ? selectBranch.value : 'all';

    if (!tasksContainer) return;
    tasksContainer.innerHTML = '';

    const allTasks = state.tasks || [];
    const activeTasks = [];
    const completedTasks = [];
    const passiveTasks = [];

    allTasks.forEach(t => {
      if (!t) return;
      if (t.status === 'completed') {
        completedTasks.push(t);
      } else if (t.dueDate < todayStr) {
        passiveTasks.push(t);
      } else {
        activeTasks.push(t);
      }
    });

    let listToRender = activeTasks;
    if (activeTasksTab === 'completed') listToRender = completedTasks;
    else if (activeTasksTab === 'passive') listToRender = passiveTasks;

    const filteredList = listToRender.filter(t => {
      const student = (state.students || []).find(s => String(s.id) === String(t.studentId));
      if (!student) return false;

      const matchesStudent = studentFilter === 'all' || String(t.studentId) === String(studentFilter);
      const matchesBranch = state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;

      const fullName = `${student.name || ''} ${student.surname || ''}`.toLocaleLowerCase('tr-TR');
      const matchesQuery = fullName.includes(query) ||
                           String(student.number || '').includes(query) ||
                           String(t.description || '').toLocaleLowerCase('tr-TR').includes(query);

      return matchesStudent && matchesQuery && matchesBranch;
    });

    if (activeTasksTab === 'completed') {
      filteredList.sort((a, b) => String(b.completedDate || '').localeCompare(String(a.completedDate || '')));
    } else {
      filteredList.sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
    }

    if (filteredList.length === 0) {
      if (tasksEmptyState) {
        tasksEmptyState.style.display = 'block';
        tasksEmptyState.innerHTML = `
          <i data-lucide="clipboard-list" style="width: 48px; height: 48px; margin-bottom: 1rem; opacity: 0.5;"></i>
          <p>Kriterlere uygun görev kaydı bulunmuyor.</p>
        `;
      }
      tasksContainer.style.display = 'none';
      if (window.safeCreateIcons) window.safeCreateIcons();
      return;
    }

    if (tasksEmptyState) tasksEmptyState.style.display = 'none';
    tasksContainer.style.display = 'grid';

    // Tüm görevleri (test ve proje/ödev) grup anahtarına göre grupla; kartlar yalnızca kendi grubu içinde listelenir
    const groupsMap = new Map();
    filteredList.forEach(task => {
      const isTest = task.taskType === 'test';
      const typeKey = isTest ? 'test' : 'project';
      const tpl = isTest ? stateManager.getTaskTestTemplate(task.templateId) : null;
      const assignedDate = getTaskAssignedDate(task, tpl);
      const normalizedDesc = String(task.description || '').trim().toLocaleLowerCase('tr-TR');
      const rawGroupKey = task.groupId
        ? `${typeKey}::gid::${task.groupId}`
        : `${typeKey}::${assignedDate}::${normalizedDesc}`;

      if (!groupsMap.has(rawGroupKey)) {
        groupsMap.set(rawGroupKey, {
          key: rawGroupKey,
          taskType: typeKey,
          dateKey: assignedDate,
          tasks: []
        });
      }
      groupsMap.get(rawGroupKey).tasks.push(task);
    });

    const sortedGroups = Array.from(groupsMap.values()).sort((a, b) => {
      if (a.dateKey === 'tarihsiz' && b.dateKey !== 'tarihsiz') return 1;
      if (b.dateKey === 'tarihsiz' && a.dateKey !== 'tarihsiz') return -1;
      if (a.dateKey !== b.dateKey) return String(b.dateKey).localeCompare(String(a.dateKey));
      return String(a.key).localeCompare(String(b.key));
    });

    sortedGroups.forEach(group => {
      const groupTasks = group.tasks;
      const isTestGroup = group.taskType === 'test';
      const dateKey = group.dateKey;
      const groupKey = `${activeTasksTab}_${group.key}`;
      const isExpanded = expandedTestGroupDates.has(groupKey);
      const dateParts = getDateBadgePartsTR(dateKey);

      const titleSet = new Set(groupTasks.map(t => String(t.description || '').trim()).filter(Boolean));
      const fallbackTitle = isTestGroup ? 'Test Görevi' : 'Proje / Ödev Görevi';
      const groupTitle = titleSet.size === 1
        ? Array.from(titleSet)[0]
        : (titleSet.size > 1 ? `${titleSet.size} Farklı ${fallbackTitle}` : fallbackTitle);

      const completedCount = groupTasks.filter(t => t.status === 'completed').length;
      const scoredTasks = isTestGroup ? groupTasks.filter(t => t.testResult) : [];
      const avgPct = scoredTasks.length > 0
        ? (scoredTasks.reduce((sum, t) => sum + (parseFloat(t.testResult.successPercent) || 0), 0) / scoredTasks.length).toFixed(1)
        : null;

      const uniqueDueDates = Array.from(new Set(groupTasks.map(t => t.dueDate).filter(Boolean)));
      const dueHint = uniqueDueDates.length === 1 ? `Son Teslim: ${formatDateTR(uniqueDueDates[0])}` : '';

      const stampHtml = isTestGroup
        ? `<span class="task-group-stamp stamp-test">TEST</span>`
        : `<span class="task-group-stamp stamp-project">PROJE / ÖDEV</span>`;

      const actionsHtml = isTestGroup
        ? `
          <button type="button" class="btn btn-secondary btn-sm group-preview-btn" style="display: inline-flex; align-items: center; gap: 4px; font-weight: 700;" title="Öğrencileri Doğru, Yanlış, Boş, Net ve Puan olarak önizle">
            <i data-lucide="eye" style="width: 14px; height: 14px; color: var(--primary);"></i> Önizleme
          </button>
          <button type="button" class="btn btn-primary btn-sm group-print-btn" style="display: inline-flex; align-items: center; gap: 4px; font-weight: 700;" title="Optik form veya sınav karnesi toplu yazdır">
            <i data-lucide="printer" style="width: 14px; height: 14px;"></i> Yazdır
          </button>
          <button type="button" class="btn btn-danger btn-sm group-delete-btn" style="display: inline-flex; align-items: center; gap: 4px; font-weight: 700;" title="Bu gruptaki tüm görevleri sil">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i> Sil
          </button>
          <span class="task-test-group-chevron" title="${isExpanded ? 'Öğrenci kartlarını gizle' : 'Öğrenci kartlarını göster'}">
            <i data-lucide="chevron-down" style="width: 16px; height: 16px;"></i>
          </span>
        `
        : `
          <button type="button" class="btn btn-danger btn-sm group-delete-btn" style="display: inline-flex; align-items: center; gap: 4px; font-weight: 700;" title="Bu gruptaki tüm görevleri sil">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i> Sil
          </button>
          <span class="task-test-group-chevron" title="${isExpanded ? 'Öğrenci kartlarını gizle' : 'Öğrenci kartlarını göster'}">
            <i data-lucide="chevron-down" style="width: 16px; height: 16px;"></i>
          </span>
        `;

      const wrapper = document.createElement('div');
      wrapper.className = 'task-test-group-wrapper';

      const groupCard = document.createElement('div');
      groupCard.className = `glass-card task-test-group-card ${isTestGroup ? 'is-test' : 'is-project'} ${isExpanded ? 'expanded' : ''}`;
      groupCard.innerHTML = `
        <div class="task-test-group-header">
          <div class="task-test-group-info">
            <div class="task-test-group-date-badge">
              <span class="group-day">${escapeHtml(dateParts.day)}</span>
              <span class="group-month">${escapeHtml(dateParts.monthYear)}</span>
            </div>
            <div class="task-test-group-meta">
              <h4 class="task-test-group-title">
                <span>${escapeHtml(groupTitle)}</span>
                ${stampHtml}
              </h4>
              <div class="task-test-group-subtitle">
                <span class="task-test-group-pill">
                  <i data-lucide="users" style="width: 12px; height: 12px;"></i> ${groupTasks.length} Öğrenci
                </span>
                ${completedCount > 0 ? `<span class="task-test-group-pill success">✓ ${completedCount} ${isTestGroup ? 'Okundu / Teslim' : 'Teslim Edildi'}</span>` : ''}
                ${isTestGroup && avgPct !== null ? `<span class="task-test-group-pill">Ort. Başarı: %${avgPct}</span>` : ''}
                <span>Verilme Tarihi: ${escapeHtml(dateParts.full)}${dueHint ? ' • ' + escapeHtml(dueHint) : ''}</span>
              </div>
            </div>
          </div>
          <div class="task-test-group-actions">
            ${actionsHtml}
          </div>
        </div>
      `;

      const membersGrid = document.createElement('div');
      membersGrid.className = 'task-test-group-members';
      membersGrid.style.display = isExpanded ? 'grid' : 'none';

      // Grup kartına tıklanınca resimli öğrenci kartlarını aç/kapat
      groupCard.addEventListener('click', (e) => {
        if (e.target.closest('.group-preview-btn, .group-print-btn, .group-delete-btn')) return;
        const willExpand = !expandedTestGroupDates.has(groupKey);
        if (willExpand) {
          expandedTestGroupDates.add(groupKey);
          if (membersGrid.children.length === 0) {
            groupTasks.forEach(t => {
              const cardEl = createStudentTaskCard(t, state, allTasks, todayStr);
              if (cardEl) membersGrid.appendChild(cardEl);
            });
            if (window.safeCreateIcons) window.safeCreateIcons();
          }
          membersGrid.style.display = 'grid';
          groupCard.classList.add('expanded');
        } else {
          expandedTestGroupDates.delete(groupKey);
          membersGrid.style.display = 'none';
          groupCard.classList.remove('expanded');
        }
      });

      if (isExpanded) {
        groupTasks.forEach(t => {
          const cardEl = createStudentTaskCard(t, state, allTasks, todayStr);
          if (cardEl) membersGrid.appendChild(cardEl);
        });
      }

      const btnPreview = groupCard.querySelector('.group-preview-btn');
      if (btnPreview) {
        btnPreview.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openTaskGroupPreviewModal(dateKey, groupTasks);
        });
      }

      const btnPrintGroup = groupCard.querySelector('.group-print-btn');
      if (btnPrintGroup) {
        btnPrintGroup.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openTaskGroupPrintChoiceModal(groupTasks, groupTitle);
        });
      }

      const btnDeleteGroup = groupCard.querySelector('.group-delete-btn');
      if (btnDeleteGroup) {
        btnDeleteGroup.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const typeLabel = isTestGroup ? 'test' : 'proje/ödev';
          const msg = `${dateParts.full} tarihli gruptaki ${groupTasks.length} öğrenciye ait tüm ${typeLabel} görevlerini silmek istediğinize emin misiniz?\n\nBu işlem geri alınamaz ve ilgili görev puanları da silinir.`;
          const isConfirmed = window.confirmAsync
            ? await window.confirmAsync(msg)
            : confirm(msg);
          if (isConfirmed) {
            groupTasks.forEach(t => stateManager.deleteTaskAssignment(t.id));
            expandedTestGroupDates.delete(groupKey);
            showToastMsg(`${dateParts.full} tarihli gruptaki ${groupTasks.length} ${typeLabel} görevi silindi.`, 'success');
            renderTasksList();
            document.dispatchEvent(new CustomEvent('stateChanged'));
            notifyCloudMasterSync();
          }
        });
      }

      wrapper.appendChild(groupCard);
      wrapper.appendChild(membersGrid);
      tasksContainer.appendChild(wrapper);
    });

    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  // ==========================================================================
  // 8. GÖREV SON TESLİM TARİHİ BİLDİRİM KONTROLÜ
  // ==========================================================================
  let lastAlertedDueTasksSignature = '';

  function checkDueTasksNotification() {
    const modalTaskDueAlert = document.getElementById('modal-task-due-alert');
    const listContainer = document.getElementById('task-due-alert-list');
    if (!modalTaskDueAlert || !listContainer) return;

    const state = stateManager.loadState();
    const allTasks = state.tasks || [];
    const todayStr = window.formatLocalDate ? window.formatLocalDate() : new Date().toISOString().slice(0, 10);
    const studentsMap = new Map((state.students || []).map(s => [String(s.id), s]));

    const dueTasks = allTasks.filter(t => t && t.status === 'active' && t.dueDate && t.dueDate <= todayStr && studentsMap.has(String(t.studentId)));
    if (dueTasks.length === 0) {
      modalTaskDueAlert.classList.remove('active');
      lastAlertedDueTasksSignature = '';
      return;
    }

    let dismissedIds = [];
    try {
      dismissedIds = JSON.parse(sessionStorage.getItem('sinif_asistani_dismissed_due_task_ids') || '[]');
    } catch (e) {
      dismissedIds = [];
    }

    const unhandledTasks = dueTasks.filter(t => !dismissedIds.includes(t.id));
    if (unhandledTasks.length === 0) return;

    const signature = unhandledTasks.map(t => String(t.id)).sort().join(',');
    if (signature === lastAlertedDueTasksSignature) return;
    lastAlertedDueTasksSignature = signature;

    listContainer.innerHTML = unhandledTasks.map(task => {
      const student = studentsMap.get(String(task.studentId));
      if (!student) return '';
      const studentName = `${student.name} ${student.surname}`;
      const studentNo = student.number ? `No: ${student.number}` : '';
      const branchText = student.branch ? ` [${student.branch}]` : '';
      const isToday = task.dueDate === todayStr;

      const badgeText = isToday ? 'Bugün Son Gün!' : `Süresi Geçti: ${formatDateTR(task.dueDate)}`;
      const badgeBg = isToday ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)';
      const badgeColor = isToday ? '#d97706' : '#ef4444';
      const typeTag = task.taskType === 'test' ? '🎯 [Test] ' : '';

      return `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.75rem 1rem;">
          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.25rem;">
              <span style="font-weight: 700; font-size: 0.95rem; color: var(--text-primary);">${escapeHtml(studentName)}</span>
              <span style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(studentNo)}${escapeHtml(branchText)}</span>
            </div>
            <div style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(task.description)}">
              ${typeTag}${escapeHtml(task.description)}
            </div>
          </div>
          <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.35rem; flex-shrink: 0;">
            <span style="font-size: 0.75rem; font-weight: 700; padding: 0.2rem 0.5rem; border-radius: 4px; background: ${badgeBg}; color: ${badgeColor}; white-space: nowrap;">
              ${badgeText}
            </span>
            <span style="font-size: 0.75rem; font-weight: 600; color: var(--success);">
              +${task.points} Puan
            </span>
          </div>
        </div>
      `;
    }).filter(Boolean).join('');

    modalTaskDueAlert.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();

    if (typeof window.playReminderAlertSound === 'function') {
      window.playReminderAlertSound();
    }
  }

  setTimeout(checkDueTasksNotification, 2000);
  setInterval(checkDueTasksNotification, 30000);

  window.setupTasksTab = setupTasksTab;
  window.renderTasksList = renderTasksList;
  window.checkDueTasksNotification = checkDueTasksNotification;
  window.openTaskTestReportModal = openTaskTestReportModal;
})();
