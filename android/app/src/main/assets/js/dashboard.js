(() => {
// DOM Elemanları
let dashStudentsContainer;
let searchDashStudent;
let filterDashGender;
let dashSelectWeek;
let btnDashPrevWeek;
let btnDashNextWeek;
let btnDashCurrentWeek;
let dashWeeklyTbody;
let dashboardHeaderActions;
let dashSelectMonth;
let btnDashPrevMonth;
let btnDashNextMonth;
let dashMonthlyTbody;

const modalStudent = document.getElementById('modal-student');
const formStudent = document.getElementById('form-student');
const studentIdInput = document.getElementById('student-id');
const studentNameInput = document.getElementById('student-name');
const studentSurnameInput = document.getElementById('student-surname');
const studentNumberInput = document.getElementById('student-number');
const studentGenderSelect = document.getElementById('student-gender');
const studentPhoneInput = document.getElementById('student-phone');
const studentNotesInput = document.getElementById('student-notes');
const modalStudentTitle = document.getElementById('modal-student-title');
const studentPhotoInput = document.getElementById('student-photo-input');
const studentPhotoPreview = document.getElementById('student-photo-preview');

// Detay Modalı Elemanları
const modalStudentDetail = document.getElementById('modal-student-detail');
const detailAvatar = document.getElementById('detail-avatar');
const detailNameTitle = document.getElementById('detail-name-title');
const detailNumberSubtitle = document.getElementById('detail-number-subtitle');
const detailTotalScore = document.getElementById('detail-total-score');
const detailPhoneSpan = document.getElementById('detail-phone-span');
const detailDateSpan = document.getElementById('detail-date-span');
const detailNotesP = document.getElementById('detail-notes-p');
const detailPerfTbody = document.getElementById('detail-perf-tbody');
const detailBooksTbody = document.getElementById('detail-books-tbody');
const detailUnreadBooksTbody = document.getElementById('detail-unread-books-tbody');
const detailHwTbody = document.getElementById('detail-hw-tbody');
const detailEvalTbody = document.getElementById('detail-eval-tbody');

window.currentPhotoBase64 = '';
let activeSubTab = 'general'; // 'general' veya 'weekly'
let toastCallback = null;

// Haftanın belirli bir gününü alma yardımcısı (Pazartesi = 1, Pazar = 7)
function getDayInWeek(year, week, dayIndex) {
  const jan4 = new Date(year, 0, 4);
  const dayOfJan4 = jan4.getDay() || 7;
  const week1Start = new Date(jan4.getTime());
  week1Start.setDate(jan4.getDate() - dayOfJan4 + 1);

  const targetDay = new Date(week1Start.getTime());
  targetDay.setDate(week1Start.getDate() + (week - 1) * 7 + (dayIndex - 1));
  return targetDay;
}

function setupDashboardTab(showToast) {
  toastCallback = showToast;
  if (typeof window.setupTeacherAgenda === 'function') {
    window.setupTeacherAgenda(showToast);
  }

  // DOM Elemanları Seçimi
  dashStudentsContainer = document.getElementById('dash-students-container');
  searchDashStudent = document.getElementById('search-dash-student');
  filterDashGender = document.getElementById('filter-dash-gender');
  dashSelectWeek = document.getElementById('dash-select-week');
  btnDashPrevWeek = document.getElementById('btn-dash-prev-week');
  btnDashNextWeek = document.getElementById('btn-dash-next-week');
  btnDashCurrentWeek = document.getElementById('btn-dash-current-week');
  dashWeeklyTbody = document.getElementById('dash-weekly-tbody');
  dashboardHeaderActions = document.getElementById('dashboard-header-actions');
  dashSelectMonth = document.getElementById('dash-select-month');
  btnDashPrevMonth = document.getElementById('btn-dash-prev-month');
  btnDashNextMonth = document.getElementById('btn-dash-next-month');
  dashMonthlyTbody = document.getElementById('dash-monthly-tbody');

  // Alt Sekme Düğmeleri
  const dashTabButtons = document.querySelectorAll('[data-dash-tab]');
  const dashTabContents = document.querySelectorAll('.dash-tab-content');

  // Masaüstü İndir Butonu (Alt sekme satırı sağ tarafı)
  const dashDownloadAppContainer = document.getElementById('dash-download-app-tab-container');
  const btnDashDownloadAppTab = document.getElementById('btn-dash-download-app-tab');
  if (dashDownloadAppContainer && window.__TAURI__) {
    dashDownloadAppContainer.style.display = 'none';
  }
  if (btnDashDownloadAppTab) {
    btnDashDownloadAppTab.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.openDownloadDesktopAppModal) {
        window.openDownloadDesktopAppModal();
      }
    });
  }

  // Performans Sekmesi Açılır Hızlı Menü Paleti
  const quickMenuWrap = document.getElementById('dash-quick-menu-wrap');
  const quickMenuToggle = document.getElementById('btn-dash-quick-menu-toggle');
  const quickMenuPalette = document.getElementById('dash-quick-menu-palette');

  const closeQuickMenuPalette = () => {
    if (quickMenuWrap) quickMenuWrap.classList.remove('open');
    if (quickMenuToggle) quickMenuToggle.setAttribute('aria-expanded', 'false');
  };

  const syncQuickMenuFullscreenLabel = () => {
    const lbl = document.getElementById('dash-qm-fullscreen-label');
    if (lbl) lbl.textContent = document.fullscreenElement ? 'Tam Ekrandan Çık' : 'Tam Ekran';
  };

  if (quickMenuToggle && quickMenuWrap) {
    quickMenuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !quickMenuWrap.classList.contains('open');
      quickMenuWrap.classList.toggle('open', willOpen);
      quickMenuToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) {
        syncQuickMenuFullscreenLabel();
        if (window.safeCreateIcons) window.safeCreateIcons();
      }
    });

    document.addEventListener('click', (e) => {
      if (quickMenuWrap.classList.contains('open') && !e.target.closest('#dash-quick-menu-wrap')) {
        closeQuickMenuPalette();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && quickMenuWrap.classList.contains('open')) {
        closeQuickMenuPalette();
      }
    });
  }

  if (quickMenuPalette) {
    quickMenuPalette.querySelectorAll('[data-qm-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const action = btn.getAttribute('data-qm-action');
        closeQuickMenuPalette();

        if (action === 'give-point') {
          if (typeof window.openQuickGivePointModal === 'function') {
            window.openQuickGivePointModal();
          }
          return;
        }

        // Önce mevcut header butonlarının oluştuğundan emin ol
        renderDashboardHeaderActions();

        const targetMap = {
          'timer': 'btn-dash-timer',
          'quick-puan': 'btn-dash-quick-puan',
          'caller': 'btn-dash-caller',
          'flow': 'btn-dash-flow',
          'attendance': 'btn-dash-attendance',
          'reminder': 'btn-dash-reminder',
          'no-minus-dojo': 'btn-dash-no-minus-dojo',
          'fullscreen': 'btn-dash-fullscreen-toggle'
        };
        const targetId = targetMap[action];
        const targetEl = targetId ? document.getElementById(targetId) : null;
        if (targetEl) {
          targetEl.click();
        }
      });
    });
  }

  dashTabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      activeSubTab = btn.getAttribute('data-dash-tab');
      
      dashTabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      dashTabContents.forEach(c => {
        if (c.id === `dash-${activeSubTab}-section`) {
          c.classList.add('active');
          c.style.display = 'block';
        } else {
          c.classList.remove('active');
          c.style.display = 'none';
        }
      });

      renderDashboard();
    });
  });

  // Arama ve Filtre Dinleyicileri (Genel Tab)
  if (searchDashStudent) {
    searchDashStudent.addEventListener('input', () => renderDashboardGeneral());
  }
  if (filterDashGender) {
    filterDashGender.addEventListener('change', () => renderDashboardGeneral());
  }

  // Hafta seçici başlangıç değeri ve dinleyicileri (Haftalık Tab)
  if (dashSelectWeek) {
    populateDashboardWeekSelect(stateManager.getSelectedWeek());
    dashSelectWeek.addEventListener('change', () => {
      if (!dashSelectWeek.value) return;
      stateManager.setSelectedWeek(dashSelectWeek.value);
      renderDashboardWeekly();
    });
  }

  if (btnDashPrevWeek) {
    btnDashPrevWeek.addEventListener('click', () => adjustWeek(-1));
  }
  if (btnDashNextWeek) {
    btnDashNextWeek.addEventListener('click', () => adjustWeek(1));
  }
  if (btnDashCurrentWeek) {
    btnDashCurrentWeek.addEventListener('click', () => {
      const currentReal = window.getISOWeek ? window.getISOWeek() : '';
      if (currentReal) {
        populateDashboardWeekSelect(currentReal);
        stateManager.setSelectedWeek(currentReal);
        renderDashboardWeekly();
        if (toastCallback) toastCallback('Güncel haftaya geçiş yapıldı.', 'info');
      }
    });
  }

  function adjustWeek(offset) {
    let val = dashSelectWeek ? dashSelectWeek.value : null;
    if (!val) val = stateManager.getSelectedWeek();
    if (!val) return;
    
    let newWeek;
    if (typeof window.stepEducationWeek === 'function') {
      newWeek = window.stepEducationWeek(val, offset);
    } else {
      const parts = val.split('-W');
      if (parts.length !== 2) return;
      const year = parseInt(parts[0]);
      const week = parseInt(parts[1]);
      const simpleDate = getDayInWeek(year, week, 4); // Perşembe günü
      simpleDate.setDate(simpleDate.getDate() + (offset * 7));
      newWeek = window.getISOWeek(simpleDate);
    }
    populateDashboardWeekSelect(newWeek);
    stateManager.setSelectedWeek(newWeek);
    renderDashboardWeekly();
  }

  function getMonthOfSelectedWeek() {
    const selectedWeek = stateManager.getSelectedWeek();
    if (!selectedWeek) return '';
    const parts = selectedWeek.split('-W');
    if (parts.length !== 2) return '';
    const year = parseInt(parts[0]);
    const week = parseInt(parts[1]);
    const Thursday = getDayInWeek(year, week, 4);
    const yyyy = Thursday.getFullYear();
    const mm = String(Thursday.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  }

  if (dashSelectMonth) {
    if (!dashSelectMonth.value) {
      dashSelectMonth.value = getMonthOfSelectedWeek();
    }
    dashSelectMonth.addEventListener('change', () => {
      renderDashboard();
    });
  }

  if (btnDashPrevMonth) {
    btnDashPrevMonth.addEventListener('click', () => adjustMonth(-1));
  }
  if (btnDashNextMonth) {
    btnDashNextMonth.addEventListener('click', () => adjustMonth(1));
  }

  function adjustMonth(offset) {
    const val = dashSelectMonth.value;
    if (!val) return;
    const parts = val.split('-');
    if (parts.length !== 2) return;
    const year = parseInt(parts[0]);
    const month = parseInt(parts[1]) - 1;
    const d = new Date(year, month, 1);
    d.setMonth(d.getMonth() + offset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    dashSelectMonth.value = `${yyyy}-${mm}`;
    renderDashboard();
  }

  // Mevcut yüksek boyutlu fotoğrafları arkaplanda küçültüp depolamayı temizle
  setTimeout(() => {
    optimizeExistingStudentPhotos();
  }, 1200);

  // Yardımcı Fotoğraf Sıkıştırma Fonksiyonu (HTML5 Canvas ile ~15-25KB avatar boyutuna indirir)
  function compressStudentPhoto(source, maxWidth = 256, maxHeight = 256, quality = 0.82) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.onerror = () => {
        resolve(typeof source === 'string' ? source : null);
      };
      if (typeof source === 'string') {
        img.src = source;
      } else {
        const reader = new FileReader();
        reader.onload = (e) => { img.src = e.target.result; };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(source);
      }
    });
  }

  // Mevcut büyük boyutlu fotoğrafları arkaplanda optimize edip hafızayı rahatlatma
  async function optimizeExistingStudentPhotos() {
    try {
      const state = stateManager.loadState();
      if (!state.students || !state.students.length) return;
      let modified = false;
      for (const student of state.students) {
        if (student.photo && typeof student.photo === 'string' && student.photo.length > 35000) {
          try {
            const opt = await compressStudentPhoto(student.photo, 256, 256, 0.82);
            if (opt && opt.length < student.photo.length) {
              student.photo = opt;
              modified = true;
            }
          } catch (e) {
            console.warn("Öğrenci fotoğrafı optimize edilemedi:", student.id, e);
          }
        }
      }
      if (modified) {
        stateManager.saveState();
        console.log("Mevcut öğrenci fotoğrafları optimize edilerek depolama alanı boşaltıldı.");
      }
    } catch (err) {
      console.warn("Fotoğraf optimizasyon döngüsü hatası:", err);
    }
  }

  // Fotoğraf Yükleme Dinleyicisi
  if (studentPhotoInput) {
    // Android WebView için özel köprü
    studentPhotoInput.addEventListener('click', (e) => {
      if (window.AndroidInterface && typeof window.AndroidInterface.selectStudentPhoto === 'function') {
        e.preventDefault();
        window.AndroidInterface.selectStudentPhoto();
      }
    });

    studentPhotoInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      if (file.size > 15 * 1024 * 1024) {
        if (toastCallback) {
          toastCallback('Fotoğraf boyutu 15MB\'tan küçük olmalıdır!', 'warning');
        }
        studentPhotoInput.value = '';
        return;
      }

      try {
        const compressed = await compressStudentPhoto(file, 256, 256, 0.82);
        window.currentPhotoBase64 = compressed;
        if (studentPhotoPreview) {
          studentPhotoPreview.src = window.currentPhotoBase64;
          studentPhotoPreview.style.display = 'block';
        }
      } catch (err) {
        console.error("Fotoğraf işlenirken hata:", err);
      }
    });
  }

  // Android tarafı için küresel geri çağırma (callback) fonksiyonu
  window.onStudentPhotoSelected = async function(base64Data) {
    if (!base64Data) return;
    try {
      const compressed = await compressStudentPhoto(base64Data, 256, 256, 0.82);
      window.currentPhotoBase64 = compressed;
    } catch (e) {
      window.currentPhotoBase64 = base64Data;
    }
    if (studentPhotoPreview) {
      studentPhotoPreview.src = window.currentPhotoBase64;
      studentPhotoPreview.style.display = 'block';
    }
  };

  // Öğrenci Form Gönderimi (Ekleme / Güncelleme)
  if (formStudent) {
    formStudent.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = studentIdInput.value;
      const studentBranchInput = document.getElementById('student-branch');
      const studentData = {
        name: studentNameInput.value.trim(),
        surname: studentSurnameInput.value.trim(),
        number: studentNumberInput.value.trim(),
        gender: studentGenderSelect.value,
        parentPhone: studentPhoneInput.value.trim(),
        notes: studentNotesInput.value.trim(),
        branch: studentBranchInput ? studentBranchInput.value.trim() : '',
        photo: window.currentPhotoBase64 || null
      };

      const state = stateManager.loadState();
      const numberConflict = state.students.some(s => s.number === studentData.number && s.id !== id);
      if (numberConflict) {
        if (toastCallback) {
          toastCallback('Bu okul numarasına sahip başka bir öğrenci zaten kayıtlı!', 'danger');
        }
        return;
      }

      if (id) {
        stateManager.updateStudent(id, studentData);
        if (toastCallback) {
          toastCallback('Öğrenci başarıyla güncellendi.', 'success');
        }
      } else {
        const addedStudent = stateManager.addStudent(studentData);
        if (!addedStudent) return; // Limit aşıldıysa ekleme yapma ve çık
        if (toastCallback) {
          toastCallback('Yeni öğrenci eklendi.', 'success');
        }
      }

      if (modalStudent) modalStudent.classList.remove('active');
      
      const event = new CustomEvent('stateChanged');
      document.dispatchEvent(event);
    });
  }

  // Öğrenci Ekleme Modal Kapatma
  document.querySelectorAll('#modal-student .close-btn, #modal-student .close-btn-action').forEach(btn => {
    btn.addEventListener('click', () => {
      if (modalStudent) modalStudent.classList.remove('active');
    });
  });

  // Detay Modalı Kapatma
  document.querySelectorAll('#modal-student-detail .close-btn, #modal-student-detail .close-btn-action').forEach(btn => {
    btn.addEventListener('click', () => {
      if (modalStudentDetail) modalStudentDetail.classList.remove('active');
    });
  });

  // Sınıf Başkanlığı Modalı Kapatma & Kaydetme
  const modalClassLeaders = document.getElementById('modal-class-leaders');
  document.querySelectorAll('#btn-close-class-leaders-modal, #btn-cancel-class-leaders').forEach(btn => {
    btn.addEventListener('click', () => {
      if (modalClassLeaders) modalClassLeaders.classList.remove('active');
    });
  });

  if (modalClassLeaders) {
    modalClassLeaders.addEventListener('click', (e) => {
      if (e.target === modalClassLeaders) {
        modalClassLeaders.classList.remove('active');
      }
    });
  }

  const btnSaveClassLeaders = document.getElementById('btn-save-class-leaders');
  if (btnSaveClassLeaders) {
    btnSaveClassLeaders.addEventListener('click', (e) => {
      e.preventDefault();
      saveClassLeaders();
    });
  }

  // Detay Modalı Sekme Geçişleri
  const detailTabButtons = document.querySelectorAll('.detail-tab-btn');
  const detailTabContents = document.querySelectorAll('.detail-tab-content');

  detailTabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      detailTabButtons.forEach(b => b.classList.remove('active'));
      detailTabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const tabId = btn.getAttribute('data-detail-tab');
      const targetContent = document.getElementById(tabId);
      if (targetContent) targetContent.classList.add('active');
    });
  });

  // --- Genel Puan Ayarları Modalı Mantığı ---
  const settingsTabButtons = document.querySelectorAll('[data-settings-tab]');
  const settingsTabContents = document.querySelectorAll('.settings-tab-content');
  
  settingsTabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-settings-tab');
      settingsTabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      settingsTabContents.forEach(c => {
        if (c.id === targetTab) {
          c.classList.add('active');
          c.style.display = 'block';
        } else {
          c.classList.remove('active');
          c.style.display = 'none';
        }
      });
    });
  });

  function openGlobalSettingsModal(settingsTabId = 'settings-behaviors') {
    if (window.switchTab) {
      window.switchTab('assistant-config');
    }
    
    const pointsBtn = document.getElementById('tab-btn-config-points');
    if (pointsBtn) {
      pointsBtn.click();
    }
    
    let ptTabId = 'pt-behaviors';
    if (settingsTabId === 'settings-exams') ptTabId = 'pt-exams';
    else if (settingsTabId === 'settings-behaviors') ptTabId = 'pt-behaviors';
    else if (settingsTabId === 'settings-homeworks') ptTabId = 'pt-homeworks';
    else if (settingsTabId === 'settings-books') ptTabId = 'pt-books';
    
    const ptBtn = document.querySelector(`[data-pt-tab="${ptTabId}"]`);
    if (ptBtn) {
      ptBtn.click();
    }
  }
  window.openGlobalSettingsModal = openGlobalSettingsModal;

  // Fullscreen change listener to update icon dynamically
  document.addEventListener('fullscreenchange', () => {
    const icon = document.getElementById('dash-fullscreen-icon');
    const btn = document.getElementById('btn-dash-fullscreen-toggle');
    if (icon && btn) {
      if (document.fullscreenElement) {
        icon.setAttribute('data-lucide', 'minimize');
        btn.setAttribute('title', 'Tam Ekrandan Çık');
      } else {
        icon.setAttribute('data-lucide', 'maximize');
        btn.setAttribute('title', 'Tam Ekran Yap');
      }
      if (window.safeCreateIcons) {
        window.safeCreateIcons();
      }
    }
  });

  // --- Hızlı Akış Bilgisi Modalı Olay Dinleyicileri ---
  const modalFlowInfo = document.getElementById('modal-flow-info');
  const btnCloseFlowInfo = document.getElementById('btn-close-flow-info');
  const flowSelectDay = document.getElementById('flow-select-day');
  const flowSelectPeriod = document.getElementById('flow-select-period');
  const btnFlowSyncTime = document.getElementById('btn-flow-sync-time');

  if (btnCloseFlowInfo && modalFlowInfo) {
    btnCloseFlowInfo.addEventListener('click', () => {
      modalFlowInfo.classList.remove('active');
    });
  }

  // Modal dışına tıklandığında kapatma
  window.addEventListener('click', (e) => {
    if (e.target === modalFlowInfo) {
      modalFlowInfo.classList.remove('active');
    }
  });

  if (flowSelectDay) {
    flowSelectDay.addEventListener('change', () => {
      if (window.updateFlowContent) {
        window.updateFlowContent(false);
      }
    });
  }

  const flowSelectWeek = document.getElementById('flow-select-week');
  if (flowSelectWeek) {
    flowSelectWeek.addEventListener('change', () => {
      if (window.updateFlowContent) {
        window.updateFlowContent(false);
      }
    });
  }

  if (flowSelectPeriod) {
    flowSelectPeriod.addEventListener('change', () => {
      if (window.updateFlowContent) {
        window.updateFlowContent(false);
      }
    });
  }

  if (btnFlowSyncTime) {
    btnFlowSyncTime.addEventListener('click', () => {
      if (window.updateFlowContent) {
        window.updateFlowContent(true);
      }
    });
  }

  // İlk yüklemede başlık ders bilgisini çek ve periyodik güncelleyiciyi başlat (30 saniyede bir)
  if (typeof updateDashboardHeaderLessonInfo === 'function') {
    updateDashboardHeaderLessonInfo();
  }
  setInterval(() => {
    if (!document.hidden && typeof updateDashboardHeaderLessonInfo === 'function') {
      updateDashboardHeaderLessonInfo();
    }
    const flowModal = document.getElementById('modal-flow-info');
    if (flowModal && flowModal.classList.contains('active')) {
      const statusBadge = document.getElementById('flow-current-status');
      if (statusBadge && statusBadge.style.display !== 'none' && window.updateFlowContent) {
        window.updateFlowContent(true);
      }
    }
  }, 30000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && typeof updateDashboardHeaderLessonInfo === 'function') {
      updateDashboardHeaderLessonInfo();
    }
  });

  document.addEventListener('stateChanged', () => {
    if (typeof updateDashboardHeaderLessonInfo === 'function') {
      updateDashboardHeaderLessonInfo();
    }
    const flowModal = document.getElementById('modal-flow-info');
    if (flowModal && flowModal.classList.contains('active') && window.updateFlowContent) {
      window.updateFlowContent(false);
    }
    renderClassLeadersBadge();
    const dashSec = document.getElementById('dashboard');
    if (dashSec && dashSec.classList.contains('active')) {
      renderDashboard();
    }
  });
}

function renderClassLeadersBadge() {
  const container = document.getElementById('dash-class-leaders-container');
  if (!container) return;

  const state = stateManager.loadState();
  const selectBranch = document.getElementById('dash-select-branch');
  const isMiddle = state.educationLevel === 'middle';
  const branchVal = selectBranch ? selectBranch.value : 'all';
  const students = state.students || [];

  // Toplanacak lider kayıtları listesi: { branch, president, vicePresident }
  let leaderEntries = [];

  if (!isMiddle || branchVal !== 'all') {
    const key = isMiddle ? branchVal : 'all';
    const leaders = stateManager.getClassLeaders(key);
    const pres = leaders.presidentId ? students.find(s => s.id === leaders.presidentId) : null;
    const vp = leaders.vicePresidentId ? students.find(s => s.id === leaders.vicePresidentId) : null;
    if (pres || vp) {
      leaderEntries.push({ branch: isMiddle ? key : '', president: pres, vicePresident: vp });
    }
  } else {
    // Ortaokul ve 'Tüm Şubeler' seçiliyken:
    // Önce doğrudan 'all' anahtarını kontrol et
    const defL = stateManager.getClassLeaders('all');
    const defPres = defL.presidentId ? students.find(s => s.id === defL.presidentId) : null;
    const defVp = defL.vicePresidentId ? students.find(s => s.id === defL.vicePresidentId) : null;
    if (defPres || defVp) {
      leaderEntries.push({ branch: '', president: defPres, vicePresident: defVp });
    }

    // Ardından tüm şubeleri tara
    const branches = [...new Set(students.map(s => s.branch).filter(Boolean))].sort();
    branches.forEach(b => {
      const l = stateManager.getClassLeaders(b);
      const pres = l.presidentId ? students.find(s => s.id === l.presidentId) : null;
      const vp = l.vicePresidentId ? students.find(s => s.id === l.vicePresidentId) : null;
      if (pres || vp) {
        leaderEntries.push({ branch: b, president: pres, vicePresident: vp });
      }
    });

    // state.classLeaders içindeki diğer anahtarları da tara
    if (leaderEntries.length === 0 && state.classLeaders) {
      Object.keys(state.classLeaders).forEach(k => {
        const l = stateManager.getClassLeaders(k);
        const pres = l.presidentId ? students.find(s => s.id === l.presidentId) : null;
        const vp = l.vicePresidentId ? students.find(s => s.id === l.vicePresidentId) : null;
        if (pres || vp) {
          leaderEntries.push({ branch: k === 'all' ? '' : k, president: pres, vicePresident: vp });
        }
      });
    }
  }

  if (leaderEntries.length === 0) {
    const branchLabel = (isMiddle && branchVal !== 'all') ? `${branchVal} ` : '';
    container.innerHTML = `
      <div class="class-leaders-widget empty" id="btn-open-class-leaders-modal" title="${branchLabel}Sınıf Başkanı ve Yardımcısını Belirle">
        <span class="leader-icon">👑</span>
        <span class="leader-name">${branchLabel}Başkan Belirle</span>
        <span class="leader-edit-icon"><i data-lucide="plus" style="width: 14px; height: 14px;"></i></span>
      </div>
    `;
  } else {
    let cardsHtml = '<div class="dash-leaders-cards-wrapper">';

    leaderEntries.forEach(entry => {
      const bTag = entry.branch ? ` (${entry.branch})` : '';

      // Başkan Kartı
      if (entry.president) {
        const initials = `${entry.president.name[0] || ''}${entry.president.surname[0] || ''}`.toUpperCase();
        const avatarHtml = entry.president.photo
          ? `<img src="${entry.president.photo}" class="leader-mini-avatar" alt="${entry.president.name}">`
          : `<div class="leader-mini-avatar-placeholder">${initials}</div>`;

        cardsHtml += `
          <div class="leader-mini-card president" data-student-id="${entry.president.id}" title="👑 Sınıf Başkanı: ${entry.president.name} ${entry.president.surname}${bTag}">
            <span class="leader-badge-icon" style="font-size: 1.05rem;">👑</span>
            ${avatarHtml}
            <div class="leader-mini-info">
              <span class="leader-mini-role">Başkan${bTag}</span>
              <span class="leader-mini-name">${entry.president.name} ${entry.president.surname}</span>
            </div>
          </div>
        `;
      }

      // Başkan Yardımcısı Kartı
      if (entry.vicePresident) {
        const initials = `${entry.vicePresident.name[0] || ''}${entry.vicePresident.surname[0] || ''}`.toUpperCase();
        const avatarHtml = entry.vicePresident.photo
          ? `<img src="${entry.vicePresident.photo}" class="leader-mini-avatar" alt="${entry.vicePresident.name}">`
          : `<div class="leader-mini-avatar-placeholder">${initials}</div>`;

        cardsHtml += `
          <div class="leader-mini-card vice" data-student-id="${entry.vicePresident.id}" title="🎖️ Başkan Yardımcısı: ${entry.vicePresident.name} ${entry.vicePresident.surname}${bTag}">
            <span class="leader-badge-icon" style="font-size: 1.05rem;">🎖️</span>
            ${avatarHtml}
            <div class="leader-mini-info">
              <span class="leader-mini-role">Bşk. Yrd.${bTag}</span>
              <span class="leader-mini-name">${entry.vicePresident.name} ${entry.vicePresident.surname}</span>
            </div>
          </div>
        `;
      }
    });

    cardsHtml += `
      <button type="button" class="btn-edit-leaders" id="btn-open-class-leaders-modal" title="Başkan ve Yardımcısını Düzenle / Değiştir">
        <i data-lucide="edit-3" style="width: 14px; height: 14px;"></i>
      </button>
    </div>`;

    container.innerHTML = cardsHtml;
  }

  // Tıklama olayları
  const btnOpenModal = document.getElementById('btn-open-class-leaders-modal');
  if (btnOpenModal) {
    btnOpenModal.addEventListener('click', (e) => {
      e.preventDefault();
      openClassLeadersModal();
    });
  }

  container.querySelectorAll('.leader-mini-card').forEach(card => {
    card.addEventListener('click', (e) => {
      e.preventDefault();
      openClassLeadersModal();
    });
  });

  if (window.safeCreateIcons) {
    window.safeCreateIcons();
  }
}

function populateLeaderStudentOptions(branchKey) {
  const state = stateManager.loadState();
  const selectPresident = document.getElementById('select-class-president');
  const selectVicePresident = document.getElementById('select-class-vice-president');
  if (!selectPresident || !selectVicePresident) return;

  const isMiddle = state.educationLevel === 'middle';
  const branchStudents = (state.students || []).filter(s => {
    if (!isMiddle || branchKey === 'all') return true;
    return s.branch === branchKey;
  });

  branchStudents.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  selectPresident.innerHTML = '<option value="">-- Seçilmedi (Boş) --</option>';
  selectVicePresident.innerHTML = '<option value="">-- Seçilmedi (Boş) --</option>';

  branchStudents.forEach(s => {
    const optP = document.createElement('option');
    optP.value = s.id;
    optP.textContent = `${s.number ? s.number + ' - ' : ''}${s.name} ${s.surname}`;
    selectPresident.appendChild(optP);

    const optVP = document.createElement('option');
    optVP.value = s.id;
    optVP.textContent = `${s.number ? s.number + ' - ' : ''}${s.name} ${s.surname}`;
    selectVicePresident.appendChild(optVP);
  });

  const leaders = stateManager.getClassLeaders(branchKey);
  selectPresident.value = leaders.presidentId || '';
  selectVicePresident.value = leaders.vicePresidentId || '';
}

function openClassLeadersModal() {
  const modal = document.getElementById('modal-class-leaders');
  if (!modal) return;

  const state = stateManager.loadState();
  const selectBranch = document.getElementById('dash-select-branch');
  const isMiddle = state.educationLevel === 'middle';
  const groupBranch = document.getElementById('group-leader-branch');
  const selectModalBranch = document.getElementById('select-leader-branch');

  const branches = [...new Set((state.students || []).map(s => s.branch).filter(Boolean))].sort();

  if (isMiddle && branches.length > 0) {
    if (groupBranch) groupBranch.style.display = 'block';
    if (selectModalBranch) {
      selectModalBranch.innerHTML = '';
      branches.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = `${b} Şubesi`;
        selectModalBranch.appendChild(opt);
      });

      const currentDashVal = selectBranch ? selectBranch.value : 'all';
      if (currentDashVal !== 'all' && branches.includes(currentDashVal)) {
        selectModalBranch.value = currentDashVal;
      } else {
        const branchWithLeaders = branches.find(b => {
          const l = stateManager.getClassLeaders(b);
          return l.presidentId || l.vicePresidentId;
        });
        selectModalBranch.value = branchWithLeaders || branches[0];
      }

      selectModalBranch.onchange = () => {
        populateLeaderStudentOptions(selectModalBranch.value);
      };
      populateLeaderStudentOptions(selectModalBranch.value);
    } else {
      populateLeaderStudentOptions(branches[0]);
    }
  } else {
    if (groupBranch) groupBranch.style.display = 'none';
    populateLeaderStudentOptions('all');
  }

  modal.classList.add('active');
  if (window.safeCreateIcons) {
    window.safeCreateIcons();
  }
}

function saveClassLeaders() {
  const modal = document.getElementById('modal-class-leaders');
  const state = stateManager.loadState();
  const isMiddle = state.educationLevel === 'middle';
  const selectModalBranch = document.getElementById('select-leader-branch');
  const selectPresident = document.getElementById('select-class-president');
  const selectVicePresident = document.getElementById('select-class-vice-president');

  const branchKey = isMiddle && selectModalBranch ? selectModalBranch.value : 'all';
  const presidentId = selectPresident ? selectPresident.value : null;
  const vicePresidentId = selectVicePresident ? selectVicePresident.value : null;

  if (presidentId && vicePresidentId && presidentId === vicePresidentId) {
    const msg = 'Sınıf başkanı ile başkan yardımcısı aynı öğrenci olamaz!';
    if (typeof toastCallback === 'function') {
      toastCallback(msg, 'warning');
    } else if (window.showToast) {
      window.showToast(msg, 'warning');
    }
    return;
  }

  stateManager.setClassLeaders(branchKey, presidentId, vicePresidentId);

  const succMsg = 'Sınıf başkanlığı başarıyla kaydedildi.';
  if (typeof toastCallback === 'function') {
    toastCallback(succMsg, 'success');
  } else if (window.showToast) {
    window.showToast(succMsg, 'success');
  }

  if (modal) modal.classList.remove('active');
  renderDashboard();
}

window.renderClassLeadersBadge = renderClassLeadersBadge;
window.openClassLeadersModal = openClassLeadersModal;

function renderDashboard() {
  // Sayfa başlığındaki canlı ders bilgisini güncelle
  if (typeof updateDashboardHeaderLessonInfo === 'function') {
    updateDashboardHeaderLessonInfo();
  }

  // Sınıf Başkanlığı rozetini güncelle
  renderClassLeadersBadge();

  // Sekme butonlarını ve içerik alanlarının görünürlüğünü aktif alt sekmeye göre senkronize et
  const dashTabButtons = document.querySelectorAll('[data-dash-tab]');
  const dashTabContents = document.querySelectorAll('.dash-tab-content');

  dashTabButtons.forEach(btn => {
    if (btn.getAttribute('data-dash-tab') === activeSubTab) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  dashTabContents.forEach(c => {
    if (c.id === `dash-${activeSubTab}-section`) {
      c.classList.add('active');
      c.style.display = 'block';
    } else {
      c.classList.remove('active');
      c.style.display = 'none';
    }
  });

  if (activeSubTab === 'general') {
    renderDashboardGeneral();
  } else if (activeSubTab === 'weekly') {
    renderDashboardWeekly();
  } else if (activeSubTab === 'monthly') {
    renderDashboardMonthly();
  }
}
function renderDashboardHeaderActions() {
  if (!dashboardHeaderActions) return;
  if (!document.getElementById('btn-dash-fullscreen-toggle')) {
    dashboardHeaderActions.innerHTML = `
      <div class="quick-menu-box" style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.3rem; background: rgba(255, 255, 255, 0.05); padding: 0.4rem 0.6rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); box-shadow: var(--shadow-sm); flex-shrink: 0;">
        <span style="font-size: 0.7rem; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em; margin-right: 0.2rem;">Hızlı Menü</span>
        <div style="display: flex; gap: 0.35rem; flex-wrap: nowrap;">
          <div class="flip-card" id="btn-dash-timer" tabindex="0" role="button" title="Süre Tut">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-timer-icon" data-lucide="clock"></i>
              </div>
              <div class="flip-card-back">
                <span>Süre Tut</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-quick-puan" tabindex="0" role="button" title="Tüm Sınıfa Kitap Yıldızı Ver (Ders Kitabı Kontrolü)">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-quick-puan-icon" data-lucide="star" style="color: #f59e0b;"></i>
              </div>
              <div class="flip-card-back">
                <span>Kitap Yıldızı</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-caller" tabindex="0" role="button" title="Hızlı Öğrenci Çağır">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-caller-icon" data-lucide="user-check"></i>
              </div>
              <div class="flip-card-back">
                <span>Öğrenci Seç</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-flow" tabindex="0" role="button" title="Ders ve Konu Akışı">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-flow-icon" data-lucide="activity"></i>
              </div>
              <div class="flip-card-back">
                <span>Ders Akışı</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-attendance" tabindex="0" role="button" title="Yoklama Al">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-attendance-icon" data-lucide="clipboard-list"></i>
              </div>
              <div class="flip-card-back">
                <span>Yoklama</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-reminder" tabindex="0" role="button" title="Hatırlatıcı Ekle">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-reminder-icon" data-lucide="bell"></i>
              </div>
              <div class="flip-card-back">
                <span>Hatırlatıcı</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-no-minus-dojo" tabindex="0" role="button" title="Bu Hafta Eksi Dojo Puanı Almayan Öğrenciler">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-no-minus-dojo-icon" data-lucide="shield-check" style="color: #10b981;"></i>
              </div>
              <div class="flip-card-back">
                <span>Eksisiz Dojo</span>
              </div>
            </div>
          </div>
          <div class="flip-card" id="btn-dash-fullscreen-toggle" tabindex="0" role="button" title="${document.fullscreenElement ? 'Tam Ekrandan Çık' : 'Tam Ekran Yap'}">
            <div class="flip-card-inner">
              <div class="flip-card-front">
                <i id="dash-fullscreen-icon" data-lucide="${document.fullscreenElement ? 'minimize' : 'maximize'}"></i>
              </div>
              <div class="flip-card-back">
                <span>Tam Ekran</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const btnFullscreenToggle = document.getElementById('btn-dash-fullscreen-toggle');
    if (btnFullscreenToggle) {
      btnFullscreenToggle.addEventListener('click', (e) => {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(err => {
            console.warn(`Fullscreen error: ${err.message}`);
          });
        } else {
          if (document.exitFullscreen) {
            document.exitFullscreen();
          }
        }
      });
    }

    const btnDashTimer = document.getElementById('btn-dash-timer');
    if (btnDashTimer) {
      btnDashTimer.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof window.openTimerModal === 'function') {
          window.openTimerModal();
        } else {
          const timerModal = document.getElementById('modal-timer');
          if (timerModal) {
            timerModal.style.display = '';
            timerModal.classList.add('active');
            if (window.initTimerModal) {
              window.initTimerModal();
            }
          }
        }
      });
    }

    const btnDashQuickPuan = document.getElementById('btn-dash-quick-puan');
    if (btnDashQuickPuan) {
      btnDashQuickPuan.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.openBulkBookPointModal) {
          window.openBulkBookPointModal();
        } else if (window.openQuickGivePointModal) {
          window.openQuickGivePointModal();
        }
      });
    }

    const btnDashCaller = document.getElementById('btn-dash-caller');
    if (btnDashCaller) {
      btnDashCaller.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof window.openQuickCallerModal === 'function') {
          window.openQuickCallerModal();
        } else {
          const callerModal = document.getElementById('modal-quick-caller');
          if (callerModal) {
            callerModal.style.display = 'flex';
            callerModal.classList.add('active');
            if (window.initQuickCallerModal) {
              window.initQuickCallerModal();
            }
          }
        }
      });
    }

    const btnDashFlow = document.getElementById('btn-dash-flow');
    if (btnDashFlow) {
      btnDashFlow.addEventListener('click', (e) => {
        e.preventDefault();
        const flowModal = document.getElementById('modal-flow-info');
        if (flowModal) {
          flowModal.classList.add('active');
          if (window.updateFlowContent) {
            window.updateFlowContent(true);
          }
        }
      });
    }

    const btnDashAttendance = document.getElementById('btn-dash-attendance');
    if (btnDashAttendance) {
      btnDashAttendance.addEventListener('click', (e) => {
        e.preventDefault();
        openAttendanceModal();
      });
    }

    const btnDashNoMinusDojo = document.getElementById('btn-dash-no-minus-dojo');
    if (btnDashNoMinusDojo) {
      btnDashNoMinusDojo.addEventListener('click', (e) => {
        e.preventDefault();
        openWeeklyNoMinusDojoModal();
      });
      btnDashNoMinusDojo.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openWeeklyNoMinusDojoModal();
        }
      });
    }

    const btnDashReminder = document.getElementById('btn-dash-reminder');
    if (btnDashReminder) {
      btnDashReminder.addEventListener('click', (e) => {
        e.preventDefault();
        const reminderModal = document.getElementById('modal-reminder-add');
        if (reminderModal) {
          reminderModal.classList.add('active');
          // Reset fields and set default time to now + 5 minutes
          const noteInput = document.getElementById('reminder-note');
          const datetimeInput = document.getElementById('reminder-datetime');
          if (noteInput) noteInput.value = '';
          if (datetimeInput) {
            const now = new Date();
            now.setMinutes(now.getMinutes() + 5);
            const localISOTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
            datetimeInput.value = localISOTime;
          }
        }
      });
    }
    
    if (window.safeCreateIcons) {
      window.safeCreateIcons();
    }
  }

  // Yoklama Modalı Dinleyicileri
  const modalAttendance = document.getElementById('modal-attendance');
  if (modalAttendance) {
    modalAttendance.querySelectorAll('.close-btn, .close-btn-action').forEach(btn => {
      btn.addEventListener('click', () => {
        modalAttendance.classList.remove('active');
      });
    });
    
    modalAttendance.addEventListener('click', (e) => {
      if (e.target === modalAttendance) {
        modalAttendance.classList.remove('active');
      }
    });
    
    const dateInput = document.getElementById('attendance-date');
    if (dateInput) {
      dateInput.addEventListener('change', () => {
        renderAttendanceStudentsList();
      });
    }
  }
}

function renderDashboardGeneral() {
  // Header butonlarını ayarla
  renderDashboardHeaderActions();

  // Öğretmen Ajandası aktifse yeni ajanda arayüzünü çiz
  if (typeof window.renderTeacherAgenda === 'function' && document.getElementById('teacher-agenda-root')) {
    window.renderTeacherAgenda();
    return;
  }

  const state = stateManager.loadState();
  const query = searchDashStudent ? searchDashStudent.value.toLowerCase().trim() : '';
  const genderFilter = filterDashGender ? filterDashGender.value : 'all';
  const selectBranch = document.getElementById('dash-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  if (!dashStudentsContainer) return;
  dashStudentsContainer.innerHTML = '';

  const filteredStudents = state.students.filter(student => {
    const fullName = `${student.name} ${student.surname}`.toLowerCase();
    const matchQuery = fullName.includes(query) || student.number.includes(query);
    const matchGender = genderFilter === 'all' || student.gender === genderFilter;
    const matchBranch = state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
    return matchQuery && matchGender && matchBranch;
  });

  if (filteredStudents.length === 0) {
    dashStudentsContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: var(--text-muted);">
        <i data-lucide="users" style="width: 48px; height: 48px; margin-bottom: 1rem; opacity: 0.5;"></i>
        <p>Kriterlere uygun öğrenci bulunamadı.</p>
      </div>
    `;
    window.safeCreateIcons();
    return;
  }

  // İsme göre sırala
  filteredStudents.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  filteredStudents.forEach(student => {
    const initials = `${student.name[0] || ''}${student.surname[0] || ''}`;
    
    // 1. Kitap Okuma Oranı
    const readCount = state.books.transactions.filter(t => t.studentId === student.id && t.status === 'returned').length;
    const totalLibraryBooks = state.books.library.length;
    const bookRatio = totalLibraryBooks > 0 ? Math.round((readCount / totalLibraryBooks) * 100) : 0;

    // 2. Ödev Yapma Oranı
    let completedHw = 0;
    let expectedHw = 0;
    state.homeworks.forEach(hw => {
      const status = hw.status ? hw.status[student.id] : undefined;
      if (status !== 'excused') {
        expectedHw++;
        if (status === 'completed') {
          completedHw++;
        }
      }
    });
    const hwRatio = expectedHw > 0 ? Math.round((completedHw / expectedHw) * 100) : 0;

    // 3. Sınav Başarı Oranı (Ortalama)
    let totalExamScore = 0;
    let examCount = 0;
    state.weeklyEvaluations.forEach(exam => {
      if (exam.examScores && exam.examScores[student.id] !== undefined) {
        const score = parseFloat(exam.examScores[student.id]);
        if (!isNaN(score)) {
          totalExamScore += score;
          examCount++;
        }
      }
    });
    const examRatio = examCount > 0 ? Math.round(totalExamScore / examCount) : 0;

    const isAbsentToday = stateManager.isStudentAbsent(student.id);
    const studentBranch = (state.educationLevel === 'primary') ? 'all' : (student.branch || 'all');
    const branchLeaders = stateManager.getClassLeaders(studentBranch);
    let leaderBadgeHtml = '';
    if (branchLeaders.presidentId === student.id) {
      leaderBadgeHtml = '<div class="student-leader-tag president" title="Sınıf Başkanı">👑 Sınıf Başkanı</div>';
    } else if (branchLeaders.vicePresidentId === student.id) {
      leaderBadgeHtml = '<div class="student-leader-tag vice" title="Sınıf Başkan Yardımcısı">🎖️ Başkan Yardımcısı</div>';
    }

    const card = document.createElement('div');
    card.className = `glass-card student-card ${student.gender === 'female' ? 'female' : 'male'}${isAbsentToday ? ' absent' : ''}`;

    const avatarHtml = student.photo 
      ? `<img src="${student.photo}" class="student-avatar" style="object-fit: cover;">`
      : `<div class="student-avatar">${initials}</div>`;

    card.innerHTML = `
      <div class="student-quick-point-wrapper">
        <button class="action-btn-sm quick-point-btn" title="Hızlı Puan Ver" data-id="${student.id}">
          <i data-lucide="award"></i>
        </button>
      </div>
      <div class="student-actions">
        <button class="action-btn-sm edit" title="Düzenle" data-id="${student.id}">
          <i data-lucide="edit-3"></i>
        </button>
        <button class="action-btn-sm delete" title="Sil" data-id="${student.id}">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
      ${avatarHtml}
      ${isAbsentToday ? '<span class="absent-badge">GELMEDİ</span>' : ''}
      <div class="student-info">
        <h3>${student.name} ${student.surname}</h3>
        <div class="std-no">Okul No: ${student.number}</div>
        ${leaderBadgeHtml}
        
        <!-- Rasyolar/İstatistikler -->
        <div class="student-card-stats">
          <div class="stat-item" title="Okuduğu Kitap Oranı (Kitaplık Kitaplarına Göre)">
            <i data-lucide="book-open" style="color: var(--primary);"></i>
            <span>Kitap</span>
            <strong>%${bookRatio}</strong>
          </div>
          <div class="stat-item" title="Ödev Teslim Başarısı">
            <i data-lucide="clipboard-check" style="color: var(--success);"></i>
            <span>Ödev</span>
            <strong>%${hwRatio}</strong>
          </div>
          <div class="stat-item" title="Sınav Başarı Ortalaması">
            <i data-lucide="award" style="color: var(--warning);"></i>
            <span>Sınav</span>
            <strong>%${examRatio}</strong>
          </div>
        </div>
      </div>
    `;

    // Kartın kendisine tıklama
    card.addEventListener('click', (e) => {
      if (e.target.closest('.student-actions') || e.target.closest('.student-quick-point-wrapper') || e.target.closest('.student-quick-point-dropdown')) return;
      openStudentDetailModal(student.id);
    });

    // Hızlı Puan Ver butonu
    const btnQuickPoint = card.querySelector('.quick-point-btn');
    if (btnQuickPoint) {
      btnQuickPoint.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleStudentQuickPointDropdown(card, student);
      });
    }

    // Düzenle butonu
    card.querySelector('.edit').addEventListener('click', (e) => {
      e.stopPropagation();
      openEditStudentModal(student.id);
    });

    // Sil butonu
    card.querySelector('.delete').addEventListener('click', async (e) => {
      e.stopPropagation();
      const confirmed = await window.confirmAsync(`${student.name} ${student.surname} adlı öğrenciyi ve ona ait tüm verileri (puan, kitap, ödev) silmek istediğinize emin misiniz?`);
      if (confirmed) {
        stateManager.deleteStudent(student.id);
        const event = new CustomEvent('stateChanged');
        document.dispatchEvent(event);
      }
    });

    // Lisans kısıtlama kontrolü
    const originalIndex = state.students.findIndex(s => s.id === student.id);
    const isPassive = window.LicenseConfig && window.LicenseConfig.isDemo && originalIndex >= window.LicenseConfig.studentLimit;
    if (isPassive) {
      card.classList.add('passive-locked');
      const lockOverlay = document.createElement('div');
      lockOverlay.className = 'lock-overlay';
      lockOverlay.innerHTML = `<i data-lucide="lock"></i><span>Pasif (Lisans Gerekli)</span>`;
      lockOverlay.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (window.LicenseConfig && typeof window.LicenseConfig.showPrompt === 'function') {
          window.LicenseConfig.showPrompt('Öğrenci Yönetimi', window.LicenseConfig.studentLimit);
        } else if (window.openLicensePurchase) {
          window.openLicensePurchase('Öğrenci Limiti');
        }
      });
      card.appendChild(lockOverlay);
    }

    dashStudentsContainer.appendChild(card);
  });

  window.safeCreateIcons();
}

// Öğrenci Kartı Hızlı Puan Verme Dropdown Fonksiyonu
function closeAllQuickPointDropdowns() {
  document.querySelectorAll('.student-quick-point-dropdown').forEach(el => el.remove());
  document.querySelectorAll('.student-card.has-quick-point-open').forEach(c => c.classList.remove('has-quick-point-open'));
}

function toggleStudentQuickPointDropdown(card, student) {
  // Açık olan başka bir dropdown varsa kapat
  const existingDropdown = card.querySelector('.student-quick-point-dropdown');
  if (existingDropdown) {
    closeAllQuickPointDropdowns();
    return;
  }
  closeAllQuickPointDropdowns();

  const behaviors = stateManager.getPerformanceBehaviors();
  const positiveList = behaviors.positive || [];
  const developmentList = behaviors.development || [];

  const dropdown = document.createElement('div');
  dropdown.className = 'student-quick-point-dropdown';
  
  let html = `
    <div class="quick-point-dropdown-header">
      <span>${student.name} ${student.surname}</span>
      <span class="quick-point-dropdown-close">&times;</span>
    </div>
    <div class="quick-point-dropdown-section">
      <div class="quick-point-section-title positive">
        <i data-lucide="sparkles" style="width: 12px; height: 12px;"></i> Olumlu Davranışlar
      </div>
      <div class="quick-point-list">
  `;

  if (positiveList.length === 0) {
    html += `<div class="quick-point-empty">Tanımlı davranış bulunamadı.</div>`;
  } else {
    positiveList.forEach(b => {
      html += `
        <div class="quick-point-item positive" data-type="positive" data-point="${b.point}" data-name="${b.name}">
          <span class="quick-point-item-icon">${b.icon || '🌟'}</span>
          <span class="quick-point-item-name">${b.name}</span>
          <span class="quick-point-item-badge positive">+${b.point}</span>
        </div>
      `;
    });
  }

  html += `
      </div>
    </div>
    <div class="quick-point-dropdown-divider"></div>
    <div class="quick-point-dropdown-section">
      <div class="quick-point-section-title development">
        <i data-lucide="alert-circle" style="width: 12px; height: 12px;"></i> Geliştirilmesi Gerekenler
      </div>
      <div class="quick-point-list">
  `;

  if (developmentList.length === 0) {
    html += `<div class="quick-point-empty">Tanımlı davranış bulunamadı.</div>`;
  } else {
    developmentList.forEach(b => {
      html += `
        <div class="quick-point-item development" data-type="development" data-point="${b.point}" data-name="${b.name}">
          <span class="quick-point-item-icon">${b.icon || '⚠️'}</span>
          <span class="quick-point-item-name">${b.name}</span>
          <span class="quick-point-item-badge development">${b.point}</span>
        </div>
      `;
    });
  }

  html += `
      </div>
    </div>
  `;

  dropdown.innerHTML = html;

  // Tıklamaları dinle
  dropdown.querySelector('.quick-point-dropdown-close').addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllQuickPointDropdowns();
  });

  dropdown.querySelectorAll('.quick-point-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const type = item.getAttribute('data-type');
      const point = parseInt(item.getAttribute('data-point'), 10);
      const name = item.getAttribute('data-name');
      const activeWeekId = stateManager.getSelectedWeek();

      // Puanı ekle
      stateManager.addPerformance(student.id, type, point, name, activeWeekId);

      // Ses çal
      if (point >= 0 && window.playPointUpSound) {
        window.playPointUpSound();
      } else if (point < 0 && window.playPointDownSound) {
        window.playPointDownSound();
      }

      // Toast mesajı
      if (window.showToast) {
        window.showToast(`"${student.name} ${student.surname}" için "${name}" (${point >= 0 ? '+' : ''}${point} Puan) eklendi.`, point >= 0 ? 'success' : 'warning');
      }

      // Dropdown'u kapat
      closeAllQuickPointDropdowns();

      // State güncelle
      const stateEvt = new CustomEvent('stateChanged');
      document.dispatchEvent(stateEvt);
    });
  });

  // Kendi içine tıklanınca kart açılmasını önle
  dropdown.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  const wrapper = card.querySelector('.student-quick-point-wrapper') || card;
  wrapper.appendChild(dropdown);
  card.classList.add('has-quick-point-open');
  window.safeCreateIcons();
}

// Sayfada boş yere tıklandığında açık dropdownları kapat
document.addEventListener('click', (e) => {
  if (!e.target.closest('.student-quick-point-dropdown') && !e.target.closest('.quick-point-btn')) {
    closeAllQuickPointDropdowns();
  }
});

function populateDashboardWeekSelect(selectedWeek) {
  if (!dashSelectWeek) return;
  const targetWeek = selectedWeek || (stateManager && typeof stateManager.getSelectedWeek === 'function' ? stateManager.getSelectedWeek() : (window.getISOWeek ? window.getISOWeek() : ''));
  const currInfo = typeof window.getEducationWeekInfo === 'function' ? window.getEducationWeekInfo(targetWeek) : null;
  const startYear = currInfo
    ? parseInt(currInfo.academicYear.split('-')[0], 10)
    : (new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1);

  if (dashSelectWeek.dataset.academicYear !== String(startYear) || dashSelectWeek.options.length === 0) {
    dashSelectWeek.innerHTML = '';
    const opening = typeof window.getSchoolOpeningMonday === 'function'
      ? window.getSchoolOpeningMonday(startYear)
      : new Date(startYear, 8, 14);

    for (let k = 1; k <= 40; k++) {
      const d = new Date(opening.getTime() + (k - 1) * 7 * 86400000);
      const iso = typeof window.getISOWeek === 'function' ? window.getISOWeek(d) : `W${k}`;
      const inf = typeof window.getEducationWeekInfo === 'function' ? window.getEducationWeekInfo(iso) : null;
      if (inf && inf.isMergedContinuation) continue;

      const opt = document.createElement('option');
      opt.value = iso;
      opt.textContent = inf ? inf.label : `${k}. Hafta`;
      dashSelectWeek.appendChild(opt);
    }
    dashSelectWeek.dataset.academicYear = String(startYear);
  }

  if (targetWeek && !Array.from(dashSelectWeek.options).some(o => o.value === targetWeek)) {
    const opt = document.createElement('option');
    opt.value = targetWeek;
    opt.textContent = typeof window.formatWeekTR === 'function' ? window.formatWeekTR(targetWeek) : targetWeek;
    dashSelectWeek.insertBefore(opt, dashSelectWeek.firstChild);
  }

  if (targetWeek) {
    dashSelectWeek.value = targetWeek;
  }
}

function renderDashboardWeekly() {
  const state = stateManager.loadState();
  const selectedWeek = stateManager.getSelectedWeek();
  populateDashboardWeekSelect(selectedWeek);
  const activeWeekDisplay = document.getElementById('dash-active-week-display');
  if (activeWeekDisplay) {
    activeWeekDisplay.textContent = window.formatWeekTR ? window.formatWeekTR(selectedWeek) : selectedWeek;
  }
  if (typeof window.safeCreateIcons === 'function') {
    window.safeCreateIcons();
  }

  // Header butonlarını ayarla
  renderDashboardHeaderActions();

  if (!dashWeeklyTbody) return;
  dashWeeklyTbody.innerHTML = '';

  const eduInfo = typeof window.getEducationWeekInfo === 'function' ? window.getEducationWeekInfo(selectedWeek) : null;
  if (eduInfo && eduInfo.isHoliday) {
    dashWeeklyTbody.innerHTML = `
      <tr>
        <td colspan="11" style="padding: 3.5rem 1.5rem; text-align: center;">
          <div style="max-width: 540px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 0.85rem; background: rgba(99, 102, 241, 0.05); border: 1.5px dashed rgba(99, 102, 241, 0.35); border-radius: 14px; padding: 2rem;">
            <span style="font-size: 3rem; line-height: 1;">🌴</span>
            <h4 style="font-size: 1.3rem; font-weight: 800; color: var(--primary); margin: 0;">${eduInfo.holidayName || eduInfo.label}</h4>
            <p style="font-size: 0.9rem; color: var(--text-secondary); margin: 0; line-height: 1.6;">
              Bu hafta (<strong>${eduInfo.dateRange}</strong>) resmi tatil dönemidir. Eğitim-öğretime ara verilmiştir ve haftalık veri girişi kapalıdır.
            </p>
            <span class="badge" style="background: rgba(16, 185, 129, 0.15); color: var(--success); font-weight: 700; font-size: 0.85rem; padding: 0.4rem 1rem; border-radius: 6px;">
              İyi Tatiller! ✨
            </span>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  const selectBranch = document.getElementById('dash-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';
  const activeStudents = state.students.filter(student => {
    return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
  });

  if (activeStudents.length === 0) {
    dashWeeklyTbody.innerHTML = '<tr><td colspan="11" style="text-align: center; color: var(--text-muted); padding: 2rem;">Kriterlere uygun kayıtlı öğrenci bulunmuyor.</td></tr>';
    return;
  }

  // Her öğrenci için puanları topla
  const studentScores = activeStudents.map(student => {
    const sId = String(student.id);
    const sNum = String(student.number || '').trim();
    const sName = `${student.name || ''} ${student.surname || ''}`.trim().toLocaleLowerCase('tr-TR');

    const perfRecords = state.performance.filter(p => {
      // 1. Öğrenci ID eşleşmesi (veya numara / isim yedek eşleşmesi)
      const pId = String(p.studentId || '');
      const isMatch = (pId === sId) ||
        (sNum && p.studentNumber && String(p.studentNumber).trim() === sNum) ||
        (sName && p.studentName && p.studentName.trim().toLocaleLowerCase('tr-TR') === sName);

      if (!isMatch) return false;
      
      // Kaydın haftasını bul (Ödev ve Görev kayıtlarında kendi teslim tarihi önceliklidir)
      let recordWeek = '';
      if (p.homeworkId) {
        const hw = state.homeworks.find(h => h.id === p.homeworkId);
        if (!hw) return false;
        if (hw.dueDate) recordWeek = window.getISOWeek(hw.dueDate);
      } else if (p.taskId) {
        const task = (state.tasks || []).find(t => t.id === p.taskId || t.performanceId === p.id);
        if (task && task.completedDate) recordWeek = window.getISOWeek(task.completedDate);
        else if (task && task.dueDate) recordWeek = window.getISOWeek(task.dueDate);
        else if (p.weekId) recordWeek = p.weekId;
      } else if (p.weekId) {
        recordWeek = p.weekId;
      } else {
        const linkedTask = (state.tasks || []).find(t => t.performanceId === p.id);
        if (linkedTask && linkedTask.completedDate) {
          recordWeek = window.getISOWeek(linkedTask.completedDate);
        } else {
          recordWeek = window.getISOWeek(p.date);
        }
      }
      
      const normRecord = typeof normalizeWeekId === 'function' ? normalizeWeekId(recordWeek) : recordWeek;
      const normSelected = typeof normalizeWeekId === 'function' ? normalizeWeekId(selectedWeek) : selectedWeek;
      return selectedWeek ? (normRecord === normSelected || recordWeek === selectedWeek) : true;
    });

    let dojoPoints = 0;
    let bookPoints = 0;
    let starPoints = 0;
    let taskPoints = 0;
    let homeworkPoints = 0;
    let examPoints = 0;
    const seenHomeworkIds = new Set();

    perfRecords.forEach(p => {
      const reason = p.reason || '';
      const reasonLower = reason.toLowerCase();

      // Görev kaydı kontrolü: taskId, t.performanceId veya Görev metinleri
      const isTask = !!(
        p.taskId ||
        (state.tasks && state.tasks.some(t => t.performanceId === p.id || (t.id && t.id === p.taskId))) ||
        reason.includes('Görevi Teslim Edildi') ||
        reason.includes('Görevi Tamamlandı') ||
        (/görev/i.test(reason) && !reasonLower.includes('kitap okuma tamamlandı'))
      );

      // Kitap Yıldızı (Ders Kitabı Yıldızı) kontrolü:
      const isStar = !!(
        (p.extraData && p.extraData.isBookStar) ||
        reasonLower.includes('yıldız') ||
        reason === 'Kitap Okuma Puanı' ||
        reasonLower.includes('kitap yıldızı') ||
        reasonLower.includes('ders kitabı')
      );

      if (p.homeworkId) {
        if (seenHomeworkIds.has(String(p.homeworkId))) return;
        seenHomeworkIds.add(String(p.homeworkId));
        homeworkPoints += p.point;
      } else if (p.examId || reasonLower.includes('sınav') || reasonLower.includes('değerlendirme')) {
        examPoints += p.point;
      } else if (isTask) {
        taskPoints += p.point;
      } else if (isStar) {
        starPoints += p.point;
      } else if (reasonLower.includes('kitap')) {
        bookPoints += p.point;
      } else {
        dojoPoints += p.point;
      }
    });

    const totalPoints = dojoPoints + bookPoints + starPoints + taskPoints + homeworkPoints + examPoints;

    return {
      student,
      dojoPoints,
      bookPoints,
      starPoints,
      taskPoints,
      homeworkPoints,
      examPoints,
      totalPoints
    };
  });

  // Toplam puana göre sırala (azalan), eşitlikte alfabetik sırala
  studentScores.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    return a.student.name.localeCompare(b.student.name, 'tr');
  });

  studentScores.forEach((row, index) => {
    const student = row.student;
    const initials = `${student.name[0] || ''}${student.surname[0] || ''}`;
    
    let rankBadge = `${index + 1}`;
    if (index === 0) rankBadge = '🥇';
    else if (index === 1) rankBadge = '🥈';
    else if (index === 2) rankBadge = '🥉';

    const avatarHtml = student.photo 
      ? `<img src="${student.photo}" class="avatar-sm" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; margin: 0;">`
      : `<div class="avatar-sm" style="width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; background-color: var(--primary-light); color: var(--primary); text-transform: uppercase; margin: 0;">${initials}</div>`;

    const totalColor = row.totalPoints > 0 ? 'var(--success)' : (row.totalPoints < 0 ? 'var(--danger)' : 'var(--text-primary)');
    const totalSign = row.totalPoints > 0 ? '+' : '';

    const tr = document.createElement('tr');
    if (row.totalPoints < 0) {
      tr.classList.add('negative-score-row');
    }
    const isAbsentToday = stateManager.isStudentAbsent(student.id);
    if (isAbsentToday) {
      tr.classList.add('absent-row');
    }
    
    tr.innerHTML = `
      <td style="text-align: center; font-weight: 700; font-size: 1.1rem;">${rankBadge}</td>
      <td style="display: flex; justify-content: center; align-items: center; border-bottom: none; height: 48px;">${avatarHtml}</td>
      <td>
        <strong>${student.name} ${student.surname}</strong>
        ${row.totalPoints < 0 ? ' <span style="color: var(--danger); margin-left: 0.25rem;" title="Haftalık puanı sıfırın altında!">⚠️</span>' : ''}
      </td>
      <td style="text-align: center; color: var(--text-muted); font-size: 0.85rem;">${student.number}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.dojoPoints >= 0 ? 'var(--text-primary)' : 'var(--danger)'};">${row.dojoPoints >= 0 ? '+' : ''}${row.dojoPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.bookPoints >= 0 ? 'var(--primary)' : 'var(--danger)'};">${row.bookPoints >= 0 ? '+' : ''}${row.bookPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.starPoints >= 0 ? '#f59e0b' : 'var(--danger)'};">${row.starPoints >= 0 ? '+' : ''}${row.starPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.taskPoints >= 0 ? '#8b5cf6' : 'var(--danger)'};">${row.taskPoints >= 0 ? '+' : ''}${row.taskPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.homeworkPoints >= 0 ? 'var(--success)' : 'var(--danger)'};">${row.homeworkPoints >= 0 ? '+' : ''}${row.homeworkPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.examPoints >= 0 ? 'var(--warning-dark)' : 'var(--danger)'};">${row.examPoints >= 0 ? '+' : ''}${row.examPoints}</td>
      <td style="text-align: center; font-weight: 700; font-size: 0.95rem; color: ${totalColor};">${totalSign}${row.totalPoints}</td>
    `;

    tr.style.cursor = 'pointer';
    tr.addEventListener('click', () => {
      openStudentDetailModal(student.id);
    });

    dashWeeklyTbody.appendChild(tr);
  });
}

function renderDashboardMonthly() {
  const state = stateManager.loadState();
  
  // getMonthOfSelectedWeek is defined in setupDashboardTab, let's compute month of selected week
  const getMonthOfSelectedWeekStr = () => {
    const selectedWeek = stateManager.getSelectedWeek();
    if (!selectedWeek) return '';
    const parts = selectedWeek.split('-W');
    if (parts.length !== 2) return '';
    const year = parseInt(parts[0]);
    const week = parseInt(parts[1]);
    const Thursday = getDayInWeek(year, week, 4);
    const yyyy = Thursday.getFullYear();
    const mm = String(Thursday.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  };

  const selectedMonth = dashSelectMonth ? dashSelectMonth.value : getMonthOfSelectedWeekStr();
  const activeMonthDisplay = document.getElementById('dash-active-month-display');
  if (activeMonthDisplay && selectedMonth) {
    const parts = selectedMonth.split('-');
    if (parts.length === 2) {
      const year = parts[0];
      const monthIdx = parseInt(parts[1]) - 1;
      const monthNames = [
        'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
      ];
      activeMonthDisplay.textContent = `${monthNames[monthIdx]} ${year}`;
    }
  }

  // Header butonlarını ayarla
  renderDashboardHeaderActions();

  if (!dashMonthlyTbody) return;
  dashMonthlyTbody.innerHTML = '';

  const selectBranch = document.getElementById('dash-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';
  const activeStudents = state.students.filter(student => {
    return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
  });

  if (activeStudents.length === 0) {
    dashMonthlyTbody.innerHTML = '<tr><td colspan="11" style="text-align: center; color: var(--text-muted); padding: 2rem;">Kriterlere uygun kayıtlı öğrenci bulunmuyor.</td></tr>';
    return;
  }

  // Her öğrenci için puanları topla
  const studentScores = activeStudents.map(student => {
    const sId = String(student.id);
    const sNum = String(student.number || '').trim();
    const sName = `${student.name || ''} ${student.surname || ''}`.trim().toLocaleLowerCase('tr-TR');

    const perfRecords = state.performance.filter(p => {
      const pId = String(p.studentId || '');
      const isMatch = (pId === sId) ||
        (sNum && p.studentNumber && String(p.studentNumber).trim() === sNum) ||
        (sName && p.studentName && p.studentName.trim().toLocaleLowerCase('tr-TR') === sName);

      if (!isMatch) return false;
      
      // Kaydın ait olduğu ayı bul (Önce homeworkId/taskId, sonra weekId ve date kontrol edilir)
      let recordMonth = '';
      if (p.homeworkId) {
        const hw = state.homeworks.find(h => h.id === p.homeworkId);
        if (!hw) return false;
        if (hw.dueDate && hw.dueDate.length >= 7) {
          recordMonth = hw.dueDate.substring(0, 7);
        }
      } else if (p.taskId) {
        const task = (state.tasks || []).find(t => t.id === p.taskId || t.performanceId === p.id);
        if (task && task.completedDate) {
          recordMonth = task.completedDate.substring(0, 7);
        } else if (task && task.dueDate) {
          recordMonth = task.dueDate.substring(0, 7);
        }
      } else if (p.weekId) {
        const normWeek = typeof normalizeWeekId === 'function' ? normalizeWeekId(p.weekId) : p.weekId;
        const parts = normWeek.split('-W');
        if (parts.length === 2) {
          const year = parseInt(parts[0]);
          const week = parseInt(parts[1]);
          const d = getDayInWeek(year, week, 4);
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          recordMonth = `${yyyy}-${mm}`;
        }
      } else {
        const linkedTask = (state.tasks || []).find(t => t.performanceId === p.id);
        if (linkedTask && linkedTask.completedDate) {
          recordMonth = linkedTask.completedDate.substring(0, 7);
        }
      }

      if (!recordMonth && p.date) {
        const d = new Date(p.date);
        if (!isNaN(d.getTime())) {
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          recordMonth = `${yyyy}-${mm}`;
        }
      }
      
      return recordMonth === selectedMonth;
    });

    let dojoPoints = 0;
    let bookPoints = 0;
    let starPoints = 0;
    let taskPoints = 0;
    let homeworkPoints = 0;
    let examPoints = 0;
    const seenMonthlyHomeworkIds = new Set();

    perfRecords.forEach(p => {
      const reason = p.reason || '';
      const reasonLower = reason.toLowerCase();

      // Görev kaydı kontrolü: taskId, t.performanceId veya Görev metinleri
      const isTask = !!(
        p.taskId ||
        (state.tasks && state.tasks.some(t => t.performanceId === p.id || (t.id && t.id === p.taskId))) ||
        reason.includes('Görevi Teslim Edildi') ||
        reason.includes('Görevi Tamamlandı') ||
        (/görev/i.test(reason) && !reasonLower.includes('kitap okuma tamamlandı'))
      );

      // Kitap Yıldızı (Ders Kitabı Yıldızı) kontrolü:
      const isStar = !!(
        (p.extraData && p.extraData.isBookStar) ||
        reasonLower.includes('yıldız') ||
        reason === 'Kitap Okuma Puanı' ||
        reasonLower.includes('kitap yıldızı') ||
        reasonLower.includes('ders kitabı')
      );

      if (p.homeworkId) {
        if (seenMonthlyHomeworkIds.has(String(p.homeworkId))) return;
        seenMonthlyHomeworkIds.add(String(p.homeworkId));
        homeworkPoints += p.point;
      } else if (p.examId || reasonLower.includes('sınav') || reasonLower.includes('değerlendirme')) {
        examPoints += p.point;
      } else if (isTask) {
        taskPoints += p.point;
      } else if (isStar) {
        starPoints += p.point;
      } else if (reasonLower.includes('kitap')) {
        bookPoints += p.point;
      } else {
        dojoPoints += p.point;
      }
    });

    const totalPoints = dojoPoints + bookPoints + starPoints + taskPoints + homeworkPoints + examPoints;

    return {
      student,
      dojoPoints,
      bookPoints,
      starPoints,
      taskPoints,
      homeworkPoints,
      examPoints,
      totalPoints
    };
  });

  // Toplam puana göre sırala (azalan), eşitlikte alfabetik sırala
  studentScores.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    return a.student.name.localeCompare(b.student.name, 'tr');
  });

  studentScores.forEach((row, index) => {
    const student = row.student;
    const initials = `${student.name[0] || ''}${student.surname[0] || ''}`;
    
    let rankBadge = `${index + 1}`;
    if (index === 0) rankBadge = '🥇';
    else if (index === 1) rankBadge = '🥈';
    else if (index === 2) rankBadge = '🥉';

    const avatarHtml = student.photo 
      ? `<img src="${student.photo}" class="avatar-sm" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; margin: 0;">`
      : `<div class="avatar-sm" style="width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; background-color: var(--primary-light); color: var(--primary); text-transform: uppercase; margin: 0;">${initials}</div>`;

    const totalColor = row.totalPoints > 0 ? 'var(--success)' : (row.totalPoints < 0 ? 'var(--danger)' : 'var(--text-primary)');
    const totalSign = row.totalPoints > 0 ? '+' : '';

    const tr = document.createElement('tr');
    if (row.totalPoints < 0) {
      tr.classList.add('negative-score-row');
    }
    const isAbsentToday = stateManager.isStudentAbsent(student.id);
    if (isAbsentToday) {
      tr.classList.add('absent-row');
    }
    
    tr.innerHTML = `
      <td style="text-align: center; font-weight: 700; font-size: 1.1rem;">${rankBadge}</td>
      <td style="display: flex; justify-content: center; align-items: center; border-bottom: none; height: 48px;">${avatarHtml}</td>
      <td>
        <strong>${student.name} ${student.surname}</strong>
        ${row.totalPoints < 0 ? ' <span style="color: var(--danger); margin-left: 0.25rem;" title="Aylık puanı sıfırın altında!">⚠️</span>' : ''}
      </td>
      <td style="text-align: center; color: var(--text-muted); font-size: 0.85rem;">${student.number}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.dojoPoints >= 0 ? 'var(--text-primary)' : 'var(--danger)'};">${row.dojoPoints >= 0 ? '+' : ''}${row.dojoPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.bookPoints >= 0 ? 'var(--primary)' : 'var(--danger)'};">${row.bookPoints >= 0 ? '+' : ''}${row.bookPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.starPoints >= 0 ? '#f59e0b' : 'var(--danger)'};">${row.starPoints >= 0 ? '+' : ''}${row.starPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.taskPoints >= 0 ? '#8b5cf6' : 'var(--danger)'};">${row.taskPoints >= 0 ? '+' : ''}${row.taskPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.homeworkPoints >= 0 ? 'var(--success)' : 'var(--danger)'};">${row.homeworkPoints >= 0 ? '+' : ''}${row.homeworkPoints}</td>
      <td style="text-align: center; font-weight: 600; color: ${row.examPoints >= 0 ? 'var(--warning-dark)' : 'var(--danger)'};">${row.examPoints >= 0 ? '+' : ''}${row.examPoints}</td>
      <td style="text-align: center; font-weight: 700; font-size: 0.95rem; color: ${totalColor};">${totalSign}${row.totalPoints}</td>
    `;

    tr.style.cursor = 'pointer';
    tr.addEventListener('click', () => {
      openStudentDetailModal(student.id);
    });

    dashMonthlyTbody.appendChild(tr);
  });
}

function openEditStudentModal(id) {
  const state = stateManager.loadState();
  const student = state.students.find(s => s.id === id);
  if (!student) return;

  studentIdInput.value = student.id;
  studentNameInput.value = student.name;
  studentSurnameInput.value = student.surname;
  studentNumberInput.value = student.number;
  studentGenderSelect.value = student.gender;
  studentPhoneInput.value = student.parentPhone || '';
  studentNotesInput.value = student.notes || '';
  
  const studentBranchInput = document.getElementById('student-branch');
  if (studentBranchInput) {
    studentBranchInput.value = student.branch || '';
  }

  if (student.photo) {
    window.currentPhotoBase64 = student.photo;
    if (studentPhotoPreview) {
      studentPhotoPreview.src = student.photo;
      studentPhotoPreview.style.display = 'block';
    }
  } else {
    window.currentPhotoBase64 = '';
    if (studentPhotoPreview) studentPhotoPreview.style.display = 'none';
  }
  if (studentPhotoInput) studentPhotoInput.value = '';

  if (modalStudentTitle) modalStudentTitle.textContent = 'Öğrenci Bilgilerini Düzenle';
  if (modalStudent) modalStudent.classList.add('active');
}

function openStudentDetailModal(id) {
  const state = stateManager.loadState();
  const student = state.students.find(s => s.id === id);
  if (!student) return;

  const initials = `${student.name[0] || ''}${student.surname[0] || ''}`;
  const totalScore = stateManager.getStudentScore(id);

  // Sol panel doldurma
  detailAvatar.className = `student-avatar ${student.gender === 'female' ? 'female' : 'male'}`;
  if (student.photo) {
    detailAvatar.innerHTML = `<img src="${student.photo}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
  } else {
    detailAvatar.textContent = initials;
  }
  detailNameTitle.textContent = `${student.name} ${student.surname}`;
  detailNumberSubtitle.textContent = `Okul No: ${student.number}`;
  
  detailTotalScore.className = `student-score-badge ${totalScore >= 0 ? 'positive' : 'negative'}`;
  detailTotalScore.textContent = `Performans: ${totalScore >= 0 ? '+' : ''}${totalScore} Puan`;
  
  detailPhoneSpan.textContent = student.parentPhone || 'Girilmemiş';
  detailDateSpan.textContent = student.createdAt ? new Date(student.createdAt).toLocaleDateString('tr-TR') : '-';
  detailNotesP.textContent = student.notes || 'Herhangi bir not bulunmuyor.';

  // 1. Sekme: Performans Akışı Doldurma
  detailPerfTbody.innerHTML = '';
  const sNum = student ? String(student.number || '').trim() : '';
  const sName = student ? `${student.name || ''} ${student.surname || ''}`.trim().toLocaleLowerCase('tr-TR') : '';

  const studentPerf = state.performance
    .filter(p => {
      const pId = String(p.studentId || '');
      return (pId === String(id)) ||
        (sNum && p.studentNumber && String(p.studentNumber).trim() === sNum) ||
        (sName && p.studentName && p.studentName.trim().toLocaleLowerCase('tr-TR') === sName);
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  if (studentPerf.length === 0) {
    detailPerfTbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Davranış kaydı bulunamadı.</td></tr>';
  } else {
    studentPerf.forEach(p => {
      const row = document.createElement('tr');
      const pointSign = p.point >= 0 ? '+' : '';
      const pointColor = p.point >= 0 ? 'var(--success)' : 'var(--danger)';
      
      const formattedPerfDate = p.date
        ? new Date(p.date).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '-';

      row.innerHTML = `
        <td><strong>${p.reason}</strong></td>
        <td style="text-align: center; white-space: nowrap;"><span style="color: ${pointColor}; font-weight: 700;">${pointSign}${p.point}</span></td>
        <td style="white-space: nowrap; font-size: 0.82rem; color: var(--text-secondary);">${formattedPerfDate}</td>
        <td style="text-align: center; white-space: nowrap;">
          <button class="action-btn-sm delete-perf" data-perf-id="${p.id}" title="Puan Kaydını Sil">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
          </button>
        </td>
      `;

      row.querySelector('.delete-perf').addEventListener('click', async () => {
        const confirmed = await window.confirmAsync('Bu puan kaydını silmek istiyor musunuz?');
        if (confirmed) {
          stateManager.deletePerformance(p.id);
          openStudentDetailModal(id); // Yenile
          const event = new CustomEvent('stateChanged');
          document.dispatchEvent(event);
        }
      });

      detailPerfTbody.appendChild(row);
    });
  }

  // 2. Sekme: Kitap Geçmişi ve Sıralama
  const readerCounts = state.students.map(std => {
    const count = state.books.transactions.filter(t => t.studentId === std.id && t.status === 'returned').length;
    return { studentId: std.id, count };
  });
  readerCounts.sort((a, b) => b.count - a.count);
  
  let rank = 1;
  let lastCount = -1;
  const rankMap = {};
  readerCounts.forEach((rc, idx) => {
    if (rc.count !== lastCount) {
      rank = idx + 1;
      lastCount = rc.count;
    }
    rankMap[rc.studentId] = rank;
  });
  const readingRank = rankMap[id] || '-';

  detailBooksTbody.innerHTML = '';
  const studentTxs = state.books.transactions
    .filter(t => t.studentId === id)
    .sort((a, b) => new Date(b.borrowDate) - new Date(a.borrowDate));

  // Tab başlığına sıralamayı badge olarak ekleyelim
  const bookHeader = document.querySelector('#detail-books h4');
  if (bookHeader) {
    bookHeader.innerHTML = `
      <i data-lucide="book-open" style="width: 16px; height: 16px;"></i> Okuma Geçmişi 
      <span class="student-score-badge" style="background-color: var(--primary-light); color: var(--primary); font-size: 0.75rem; margin: 0 0 0 0.5rem; padding: 0.15rem 0.5rem;">Sınıf Okuma Sıralaması: ${readingRank}.</span>
    `;
  }

  if (studentTxs.length === 0) {
    detailBooksTbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">Kitap okuma kaydı bulunamadı.</td></tr>';
  } else {
    studentTxs.forEach(t => {
      const book = state.books.library.find(b => b.id === t.bookId) || { title: 'Silinmiş Kitap', author: '-' };
      const row = document.createElement('tr');
      
      let statusBadgeHtml = '';
      if (t.status === 'reading') {
        statusBadgeHtml = `<span class="status-badge incomplete">Okuyor</span>`;
      } else {
        statusBadgeHtml = `<span class="status-badge completed">Okundu</span>`;
      }

      row.innerHTML = `
        <td><strong>${book.title}</strong></td>
        <td>${book.author}</td>
        <td>${new Date(t.borrowDate).toLocaleDateString('tr-TR')}</td>
        <td>${t.returnDate ? new Date(t.returnDate).toLocaleDateString('tr-TR') : '-'}</td>
        <td>${statusBadgeHtml}</td>
      `;
      detailBooksTbody.appendChild(row);
    });
  }

  // Henüz okunmayan kitaplar listesi
  const readBookIds = studentTxs.map(t => t.bookId);
  const unreadBooks = state.books.library.filter(b => !readBookIds.includes(b.id));

  // Sayısal Kitap No sıralaması
  unreadBooks.sort((a, b) => {
    const noA = parseInt(a.bookNo, 10);
    const noB = parseInt(b.bookNo, 10);
    if (!isNaN(noA) && !isNaN(noB)) return noA - noB;
    if (!isNaN(noA)) return -1;
    if (!isNaN(noB)) return 1;
    if (a.bookNo && b.bookNo) return a.bookNo.localeCompare(b.bookNo, 'tr', { numeric: true });
    return a.title.localeCompare(b.title, 'tr');
  });

  const searchUnreadInput = document.getElementById('search-student-unread-books');
  if (searchUnreadInput) {
    searchUnreadInput.value = '';
    searchUnreadInput.oninput = () => {
      renderUnreadTable(searchUnreadInput.value.trim().toLowerCase());
    };
  }

  function renderUnreadTable(q = '') {
    detailUnreadBooksTbody.innerHTML = '';
    const filteredUnread = q
      ? unreadBooks.filter(b => (b.bookNo && b.bookNo.toLowerCase().includes(q)) || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q))
      : unreadBooks;

    if (filteredUnread.length === 0) {
      detailUnreadBooksTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); font-weight: 500;">${q ? 'Aramaya uygun kitap bulunamadı.' : 'Tebrikler! Kitaplıktaki tüm kitaplar okundu.'}</td></tr>`;
      return;
    }

    filteredUnread.forEach(book => {
      const isAlreadyBorrowed = state.books.transactions.some(
        t => t.bookId === book.id && t.status === 'reading'
      );
      
      const row = document.createElement('tr');
      row.innerHTML = `
        <td><code style="font-weight: 700; color: var(--primary);">${book.bookNo || '-'}</code></td>
        <td><strong>${book.title}</strong></td>
        <td>${book.author}</td>
        <td>${book.pages} s.</td>
        <td>
          <button class="btn btn-primary quick-borrow-btn" data-book-id="${book.id}" style="padding: 0.25rem 0.5rem; font-size: 0.75rem;" ${isAlreadyBorrowed ? 'disabled title="Bu kitap şu an başka bir öğrencide"' : 'title="Kitabı ödünç ver"'}>
            ${isAlreadyBorrowed ? 'Okunuyor' : 'Ödünç Ver'}
          </button>
        </td>
      `;
      
      if (!isAlreadyBorrowed) {
        row.querySelector('.quick-borrow-btn').addEventListener('click', () => {
          const todayStr = window.formatLocalDate();
          stateManager.borrowBook(student.id, book.id, todayStr);
          if (toastCallback) {
            toastCallback(`"${book.title}" kitabı ${student.name} öğrencisine ödünç verildi.`, 'success');
          }
          if (modalStudentDetail) modalStudentDetail.classList.remove('active');
          
          const event = new CustomEvent('stateChanged');
          document.dispatchEvent(event);
        });
      }
      
      detailUnreadBooksTbody.appendChild(row);
    });
  }

  renderUnreadTable('');

  // 3. Sekme: Ödev Geçmişi ve Başarı Oranı
  let completedHw = 0;
  let expectedHw = 0;
  state.homeworks.forEach(hw => {
    const status = hw.status ? hw.status[id] : undefined;
    if (status !== 'excused') {
      expectedHw++;
      if (status === 'completed') {
        completedHw++;
      }
    }
  });
  const hwPercent = expectedHw > 0 ? Math.round((completedHw / expectedHw) * 100) : 0;

  detailHwTbody.innerHTML = '';
  const hws = state.homeworks;

  const hwTabHeader = document.querySelector('#detail-hw');
  if (hwTabHeader) {
    // Başlığın üzerine bir özet ekleyelim
    const existingSummary = hwTabHeader.querySelector('.hw-summary-badge');
    if (existingSummary) existingSummary.remove();

    const titleEl = hwTabHeader.querySelector('h4') || document.createElement('h4');
    titleEl.className = 'hw-summary-badge';
    titleEl.style.fontSize = '0.95rem';
    titleEl.style.marginBottom = '0.75rem';
    titleEl.style.fontWeight = '700';
    titleEl.style.color = 'var(--success)';
    titleEl.innerHTML = `
      <i data-lucide="clipboard-check" style="width: 16px; height: 16px; margin-right: 0.25rem;"></i> Ödev Başarı Raporu
      <span class="student-score-badge" style="background-color: var(--success-light); color: var(--success); font-size: 0.75rem; margin: 0 0 0 0.5rem; padding: 0.15rem 0.5rem;">Genel Başarı: %${hwPercent}</span>
    `;
    if (!hwTabHeader.contains(titleEl)) {
      hwTabHeader.insertBefore(titleEl, hwTabHeader.firstChild);
    }
  }

  if (hws.length === 0) {
    detailHwTbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: var(--text-muted);">Tanımlanmış ödev bulunamadı.</td></tr>';
  } else {
    hws.forEach(hw => {
      const status = hw.status ? hw.status[id] : undefined;
      const row = document.createElement('tr');
      
      let badge = '';
      switch (status) {
        case 'completed': badge = '<span class="status-badge completed">Yapıldı</span>'; break;
        case 'incomplete': badge = '<span class="status-badge incomplete">Eksik</span>'; break;
        case 'missing': badge = '<span class="status-badge missing">Yapılmadı</span>'; break;
        case 'excused': badge = '<span class="status-badge excused">Muaf</span>'; break;
        default: badge = '<span class="status-badge none">İşaretlenmemiş</span>';
      }

      row.innerHTML = `
        <td><strong>${hw.title}</strong></td>
        <td>${new Date(hw.dueDate).toLocaleDateString('tr-TR')}</td>
        <td>${badge}</td>
      `;
      detailHwTbody.appendChild(row);
    });
  }

  // 4. Sekme: Haftalık Değerlendirme (Sınav) Detayları
  detailEvalTbody.innerHTML = '';
  const exams = state.weeklyEvaluations.filter(e => e.examScores); // Sınav puanları olan tüm kayıtlar

  if (exams.length === 0) {
    detailEvalTbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">Haftalık sınav kaydı bulunamadı.</td></tr>';
  } else {
    const sortedExams = [...exams].sort((a, b) => b.weekId.localeCompare(a.weekId));
    let hasResults = false;

    sortedExams.forEach(exam => {
      const score = exam.examScores ? exam.examScores[id] : undefined;
      if (score !== undefined) {
        hasResults = true;
        const result = exam.studentResults ? exam.studentResults[id] : null;
        const row = document.createElement('tr');
        
        const correctStr = result ? result.correct : '-';
        const wrongStr = result ? result.wrong : '-';
        const blankStr = result ? result.blank : '-';
        const netStr = result ? (typeof result.net === 'number' ? result.net.toFixed(2) : result.net) : '-';
        const statsStr = result ? `${correctStr} D / ${wrongStr} Y / ${blankStr} B` : 'Detay Yok';
        
        const eInfo = typeof window.getEducationWeekInfo === 'function' ? window.getEducationWeekInfo(exam.weekId) : null;
        const weekLabel = eInfo ? eInfo.shortLabel : ((exam.weekId || '').split('-W')[1] ? `${(exam.weekId || '').split('-W')[1]}. Hafta` : exam.weekId);
        
        row.innerHTML = `
          <td><strong>${exam.examName}</strong></td>
          <td style="color: var(--text-secondary); font-weight: 500;">${weekLabel}</td>
          <td style="text-align: center; font-size: 0.8rem; color: var(--text-secondary);">${statsStr}</td>
          <td style="text-align: center; font-weight: 600;">${netStr}</td>
          <td style="text-align: center; font-weight: 700; color: var(--primary);">${score}</td>
        `;
        detailEvalTbody.appendChild(row);
      }
    });

    if (!hasResults) {
      detailEvalTbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">Öğrenciye ait sınav sonucu bulunamadı.</td></tr>';
    }
  }

  // 5. Sekme: Görev ve Sorumluluk Geçmişi
  const detailTasksTbody = document.getElementById('detail-tasks-tbody');
  if (detailTasksTbody) {
    detailTasksTbody.innerHTML = '';
    const studentTasks = (state.tasks || [])
      .filter(t => t.studentId === id)
      .sort((a, b) => new Date(b.dueDate || 0) - new Date(a.dueDate || 0));

    if (studentTasks.length === 0) {
      detailTasksTbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Atanmış görev bulunamadı.</td></tr>';
    } else {
      studentTasks.forEach(task => {
        const isCompleted = task.status === 'completed';
        const isTestTask = task.taskType === 'test';
        const statusBadge = isCompleted
          ? '<span class="badge" style="background: rgba(16, 185, 129, 0.1); color: var(--success); font-weight: 600; padding: 0.25rem 0.6rem; border-radius: 4px;">Tamamlandı</span>'
          : '<span class="badge" style="background: rgba(245, 158, 11, 0.1); color: var(--warning-dark); font-weight: 600; padding: 0.25rem 0.6rem; border-radius: 4px;">Bekliyor</span>';
        const karneBtnHtml = (isTestTask && isCompleted && task.testResult)
          ? ` <button type="button" class="btn btn-secondary btn-sm detail-open-task-karne" style="padding: 2px 7px; font-size: 0.72rem; height: auto; margin-left: 4px;" title="Görev Testi Sınav Karnesini Aç">📊 Karne</button>`
          : '';
        const typeTagHtml = isTestTask
          ? '<span style="font-size: 0.7rem; font-weight: 800; color: #059669; background: rgba(16,185,129,0.12); padding: 1px 6px; border-radius: 4px; margin-right: 5px;">Test</span>'
          : '';
        const ptColor = task.points >= 0 ? '#8b5cf6' : 'var(--danger)';
        const ptSign = task.points >= 0 ? '+' : '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${typeTagHtml}<strong>${task.description}</strong></td>
          <td style="text-align: center; font-weight: 700; color: ${ptColor}; white-space: nowrap;">${ptSign}${task.points}</td>
          <td style="white-space: nowrap;">${task.dueDate ? new Date(task.dueDate).toLocaleDateString('tr-TR') : '-'}</td>
          <td style="white-space: nowrap;">${task.completedDate ? new Date(task.completedDate).toLocaleDateString('tr-TR') : '-'}</td>
          <td style="text-align: center; white-space: nowrap;">${statusBadge}${karneBtnHtml}</td>
        `;
        const karneBtn = tr.querySelector('.detail-open-task-karne');
        if (karneBtn && typeof window.openTaskTestReportModal === 'function') {
          karneBtn.addEventListener('click', () => window.openTaskTestReportModal(task.id));
        }
        detailTasksTbody.appendChild(tr);
      });
    }
  }

  // İlk sekmeyi aktif yap
  document.querySelectorAll('.detail-tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.detail-tab-content').forEach(c => c.classList.remove('active'));
  const initialTabBtn = document.querySelector('.detail-tab-btn[data-detail-tab="detail-perf"]');
  if (initialTabBtn) initialTabBtn.classList.add('active');
  const initialTabContent = document.getElementById('detail-perf');
  if (initialTabContent) initialTabContent.classList.add('active');

  if (modalStudentDetail) modalStudentDetail.classList.add('active');
  window.safeCreateIcons();
}

// --- Hızlı Akış Bilgisi Hesaplama ve Güncelleme Fonksiyonları ---
function isDateString(str) {
  if (!str) return false;
  const s = String(str).trim();
  if (!s) return false;

  // 1) dd.mm.yyyy, dd/mm/yyyy, dd-mm-yyyy or range "dd.mm.yyyy - dd.mm.yyyy", "dd.mm - dd.mm"
  if (/^\d{1,2}[\.\/\-]\d{1,2}(?:[\.\/\-]\d{2,4})?(?:\s*[-–—]\s*\d{1,2}[\.\/\-]\d{1,2}(?:[\.\/\-]\d{2,4})?)?$/.test(s)) {
    return true;
  }

  // 2) Turkish text date ranges e.g. "14 Eylül 2026", "15 EYLÜL – 19 EYLÜL", "15 EYLÜL - 19 EYLÜL 2025"
  const withoutDate = s.toLocaleLowerCase('tr')
    .replace(/\b(ocak|şubat|subat|mart|nisan|mayıs|mayis|haziran|temmuz|ağustos|agustos|eylül|eylul|ekim|kasım|kasim|aralık|aralik)\b/gi, '')
    .replace(/\b(pazartesi|salı|sali|çarşamba|carsamba|perşembe|persembe|cuma|cumartesi|pazar)\b/gi, '')
    .replace(/\b\d{1,4}\b/g, '')
    .replace(/[–—\-\.\/\,\:\s]/g, '').trim();

  return withoutDate.length === 0;
}
window.isDateString = isDateString;

function extractWeekTopicText(activeWeek) {
  if (!activeWeek) return '';

  // 1. topics alanı (Dizi veya Metin) - tarih dizgileri hariç tutulur
  if (activeWeek.topics) {
    if (Array.isArray(activeWeek.topics)) {
      const validTopics = activeWeek.topics
        .map(t => String(t || '').trim())
        .filter(t => t.length > 0 && !isDateString(t));
      if (validTopics.length > 0) {
        return validTopics.join(', ');
      }
    } else if (typeof activeWeek.topics === 'string' && activeWeek.topics.trim() && !isDateString(activeWeek.topics)) {
      return activeWeek.topics.trim();
    }
  }

  // 2. tekil topic alanı
  if (activeWeek.topic && typeof activeWeek.topic === 'string' && activeWeek.topic.trim() && !isDateString(activeWeek.topic)) {
    return activeWeek.topic.trim();
  }

  // 3. unitName (Ünite Adı / Konu)
  if (activeWeek.unitName && String(activeWeek.unitName).trim() && !isDateString(activeWeek.unitName)) {
    const unitNoStr = activeWeek.unitNo ? `${activeWeek.unitNo}. Ünite: ` : '';
    return `${unitNoStr}${String(activeWeek.unitName).trim()}`;
  }

  // 4. learningOutcomes (Kazanımlar - ilk kazanım veya özet konu)
  if (activeWeek.learningOutcomes) {
    if (Array.isArray(activeWeek.learningOutcomes)) {
      const validOutcomes = activeWeek.learningOutcomes
        .map(o => String(o || '').trim())
        .filter(o => o.length > 0 && !isDateString(o));
      if (validOutcomes.length > 0) {
        return validOutcomes[0];
      }
    } else if (typeof activeWeek.learningOutcomes === 'string' && activeWeek.learningOutcomes.trim() && !isDateString(activeWeek.learningOutcomes)) {
      return activeWeek.learningOutcomes.trim();
    }
  }

  // 5. descriptions (Açıklamalar)
  if (activeWeek.descriptions) {
    if (Array.isArray(activeWeek.descriptions)) {
      const validDesc = activeWeek.descriptions
        .map(d => String(d || '').trim())
        .filter(d => d.length > 0 && !isDateString(d));
      if (validDesc.length > 0) {
        return validDesc[0];
      }
    } else if (typeof activeWeek.descriptions === 'string' && activeWeek.descriptions.trim() && !isDateString(activeWeek.descriptions)) {
      return activeWeek.descriptions.trim();
    }
  }

  // 6. content alanı (tarih değilse)
  if (activeWeek.content && String(activeWeek.content).trim() && !isDateString(activeWeek.content)) {
    return String(activeWeek.content).trim();
  }

  return '';
}

function getActiveWeekIndexLocal(weeklySchedule) {
  if (!weeklySchedule || weeklySchedule.length === 0) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayM = today.getMonth(); // 0-11
  const todayD = today.getDate(); // 1-31

  const parseFlexibleDate = (dateVal) => {
    if (!dateVal) return null;
    if (dateVal instanceof Date && !isNaN(dateVal.getTime())) return dateVal;
    if (typeof dateVal === 'string') {
      const str = dateVal.trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        const parts = str.split('T')[0].split('-');
        return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      }
      if (/^\d{1,2}[\.\/\-]\d{1,2}[\.\/\-]\d{4}/.test(str)) {
        const parts = str.split(/[\.\/\-]/);
        return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
      if (/^\d{1,2}[\.\/\-]\d{1,2}$/.test(str)) {
        const parts = str.split(/[\.\/\-]/);
        return new Date(today.getFullYear(), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
      const parsed = new Date(str);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return null;
  };

  // 0. Seviye: stateManager'da seçili olan hafta varsa (Dashboard haftalık görünümü ile senkron)
  if (typeof stateManager !== 'undefined' && stateManager.getSelectedWeek) {
    const selectedIso = stateManager.getSelectedWeek();
    if (selectedIso) {
      for (let i = 0; i < weeklySchedule.length; i++) {
        if (weeklySchedule[i].isoWeek === selectedIso) {
          return i;
        }
      }
      if (typeof window.getEducationWeekInfo === 'function') {
        const eduInfo = window.getEducationWeekInfo(selectedIso);
        if (eduInfo && eduInfo.academicWeekNo) {
          const targetNo = eduInfo.academicWeekNo;
          for (let i = 0; i < weeklySchedule.length; i++) {
            const w = weeklySchedule[i];
            if (w.weekNumber === targetNo || w.week === targetNo || w.weekNo === targetNo || (i + 1) === targetNo) {
              return i;
            }
          }
        }
      }
      const selParts = selectedIso.split('-W');
      if (selParts.length === 2) {
        const selWeekNum = parseInt(selParts[1], 10);
        for (let i = 0; i < weeklySchedule.length; i++) {
          const wIso = weeklySchedule[i].isoWeek || '';
          if (wIso.endsWith(`-W${selParts[1]}`) || wIso.endsWith(`-W0${selWeekNum}`)) {
            return i;
          }
        }
      }
    }
  }

  // 1. Seviye: startDate - endDate aralık kontrolü
  for (let i = 0; i < weeklySchedule.length; i++) {
    const week = weeklySchedule[i];
    if (week.startDate && week.endDate) {
      const sDate = parseFlexibleDate(week.startDate);
      const eDate = parseFlexibleDate(week.endDate);
      if (sDate && eDate) {
        sDate.setHours(0, 0, 0, 0);
        eDate.setHours(23, 59, 59, 999);
        const eDateExtended = new Date(eDate.getTime());
        eDateExtended.setDate(eDateExtended.getDate() + 2); // Hafta sonu toleransı
        
        // a) Tam zaman karşılaştırması
        if (today >= sDate && today <= eDateExtended) {
          return i;
        }

        // b) Yıl farkı toleransı (Ay ve gün aralığı eşleştirmesi)
        const sM = sDate.getMonth();
        const eM = eDate.getMonth();
        const sD = sDate.getDate();
        const eD = eDate.getDate() + 2;
        if (sM === eM && todayM === sM) {
          if (todayD >= sD && todayD <= eD) {
            return i;
          }
        } else if (sM !== eM) {
          if ((todayM === sM && todayD >= sD) || (todayM === eM && todayD <= eD)) {
            return i;
          }
        }
      }
    }
  }

  // 2. Seviye: dateRange metninden Türkçe ay ve gün aralığı kontrolü
  const TURKISH_MONTH_MAP = {
    'ocak': 0, 'şubat': 1, 'subat': 1, 'mart': 2, 'nisan': 3,
    'mayıs': 4, 'mayis': 4, 'haziran': 5, 'temmuz': 6,
    'ağustos': 7, 'agustos': 7, 'eylül': 8, 'eylul': 8,
    'ekim': 9, 'kasım': 10, 'kasim': 10, 'aralık': 11, 'aralik': 11
  };

  for (let i = 0; i < weeklySchedule.length; i++) {
    const week = weeklySchedule[i];
    const rawText = `${week.dateRange || ''} ${week.month || ''}`.toLocaleLowerCase('tr');
    if (!rawText.trim()) continue;

    let matchedMonthIdx = -1;
    for (const [mName, mIdx] of Object.entries(TURKISH_MONTH_MAP)) {
      if (rawText.includes(mName)) {
        matchedMonthIdx = mIdx;
        break;
      }
    }

    if (matchedMonthIdx === todayM) {
      const numMatches = rawText.match(/\b\d{1,2}\b/g);
      if (numMatches && numMatches.length >= 1) {
        const startDay = parseInt(numMatches[0], 10);
        const endDay = numMatches.length >= 2 ? parseInt(numMatches[1], 10) + 2 : startDay + 4 + 2;
        if (todayD >= startDay && todayD <= endDay) {
          return i;
        }
      }
    }
  }

  // 3. Seviye: ISO Hafta kodu eşleşmesi
  const currentISOWeek = window.getISOWeek ? window.getISOWeek(today) : '';
  if (currentISOWeek) {
    for (let i = 0; i < weeklySchedule.length; i++) {
      if (weeklySchedule[i].isoWeek === currentISOWeek) {
        return i;
      }
    }
  }

  // 4. Seviye: Tamamlanmamış ilk normal haftayı seç
  for (let i = 0; i < weeklySchedule.length; i++) {
    if (!weeklySchedule[i].isHoliday && !weeklySchedule[i].isCompleted) {
      return i;
    }
  }

  return 0;
}

function normalizeLessonName(text) {
  if (!text) return '';
  try {
    let textStr = String(text);
    textStr = textStr
      .toLocaleLowerCase('tr')
      // Remove class levels like "5. Sınıf", "5-A", "3/A", "5 Sınıf"
      .replace(/\b\d+([.\-/]sınıf|\s+sınıf|[.\-/][a-z])?\b/gi, '')
      // Remove standalone numbers
      .replace(/\b\d+\b/g, '')
      // Remove all non-alphanumeric Turkish characters
      .replace(/[^a-z0-9ışğçöü]/gi, '')
      .trim();

    // Eşdeğer ders adlarını normalize et (Sinonim Eşleştirmesi)
    if (textStr.includes('fenbilimleri') || textStr.includes('fenbilgisi') || textStr.includes('fenbilgi') || textStr.includes('fenve') || textStr === 'fen') {
      return 'fenbilimleri';
    }
    if (textStr.includes('bedenegitimi') || textStr.includes('beden') || textStr.includes('sporegitimi')) {
      return 'bedenegitimi';
    }
    if (textStr.includes('gorselsanatlar') || textStr.includes('resim') || textStr.includes('gorsel')) {
      return 'gorselsanatlar';
    }
    if (textStr.includes('dinkulturu') || textStr.includes('dinkulturuveahlakbilgisi') || textStr === 'din') {
      return 'dinkulturu';
    }
    if (textStr.includes('turkce') || textStr.includes('turkdiliveedebiyati')) {
      return 'turkce';
    }
    if (textStr.includes('hayatbilgisi') || textStr.includes('hayat')) {
      return 'hayatbilgisi';
    }
    if (textStr.includes('sosyalbilgiler') || textStr.includes('sosyal')) {
      return 'sosyalbilgiler';
    }
    if (textStr.includes('ingilizce') || textStr === 'ing') {
      return 'ingilizce';
    }
    if (textStr.includes('matematik') || textStr === 'mat') {
      return 'matematik';
    }
    if (textStr.includes('muzik') || textStr === 'muz') {
      return 'muzik';
    }
    if (textStr.includes('bilisim') || textStr.includes('bilgisayar') || textStr.includes('yazilim')) {
      return 'bilisim';
    }

    return textStr;
  } catch (e) {
    console.error("normalizeLessonName error:", e);
    return '';
  }
}

function isLessonPlanMatch(planName, lessonName) {
  if (!planName || !lessonName) return false;
  const pStr = String(planName).toLocaleLowerCase('tr').trim();
  const lStr = String(lessonName).toLocaleLowerCase('tr').trim();

  // Doğrudan içerik kontrolü
  if (pStr.includes(lStr) || lStr.includes(pStr)) return true;

  const normPlan = normalizeLessonName(planName);
  const normLesson = normalizeLessonName(lessonName);
  if (normPlan && normLesson) {
    if (normPlan.includes(normLesson) || normLesson.includes(normPlan)) return true;
  }

  // Kelime bazlı kesişim kontrolü
  const pWords = pStr.split(/[\s\-_\/,\.]+/).filter(w => w.length >= 3);
  const lWords = lStr.split(/[\s\-_\/,\.]+/).filter(w => w.length >= 3);
  const commonWords = pWords.filter(w => lWords.includes(w));
  if (commonWords.length > 0) return true;

  return false;
}

function getTopicForLesson(lessonName, plans) {
  if (!plans || !plans.length) return 'Yıllık plan yüklenmemiş.';
  const matchedPlan = plans.find(p => {
    return p && isLessonPlanMatch(p.courseName || p.title, lessonName);
  });

  if (matchedPlan) {
    const schedule = matchedPlan.weeklySchedule || matchedPlan.weeks || [];
    const activeWeekIndex = getActiveWeekIndexLocal(schedule);
    const activeWeek = schedule[activeWeekIndex];
    if (activeWeek) {
      if (activeWeek.isHoliday) {
        return 'Resmi Tatil / Ara Tatil';
      }
      const topic = extractWeekTopicText(activeWeek);
      return topic || 'Bu hafta için ders konusu girilmemiş.';
    }
  }
  return 'Yıllık plan yüklenmemiş.';
}

function updateFlowContent(syncWithRealTime = true) {
  const modalFlowInfo = document.getElementById('modal-flow-info');
  if (!modalFlowInfo) return;

  const flowSelectWeek = document.getElementById('flow-select-week');
  const flowSelectDay = document.getElementById('flow-select-day');
  const flowSelectPeriod = document.getElementById('flow-select-period');
  const flowCurrentStatus = document.getElementById('flow-current-status');
  const flowLessonName = document.getElementById('flow-lesson-name');
  const flowLessonTimeSpan = document.getElementById('flow-lesson-time-span');
  const flowPlanWeekBadge = document.getElementById('flow-plan-week-badge');
  const flowPlanDateBadge = document.getElementById('flow-plan-date-badge');
  const flowPlanUnitContainer = document.getElementById('flow-plan-unit-container');
  const flowPlanUnit = document.getElementById('flow-plan-unit');
  const flowPlanTopic = document.getElementById('flow-plan-topic');
  const flowPlanOutcomesContainer = document.getElementById('flow-plan-outcomes-container');
  const flowPlanOutcomes = document.getElementById('flow-plan-outcomes');
  const flowLessonCard = document.getElementById('flow-lesson-card');
  const flowPlanStatusBadge = document.getElementById('flow-plan-status-badge');
  const flowPlanCompletionContainer = document.getElementById('flow-plan-completion-container');

  const state = stateManager.loadState();
  const times = state.scheduleTimes || {};
  const grid = state.scheduleGrid || {};
  const lessons = state.definedLessons || [];
  const plans = state.plans || [];

  // Mevcut planlardaki tarih dizgilerini topic alanından temizle (Otomatik sanitizasyon)
  let plansChanged = false;
  plans.forEach(plan => {
    const schedule = plan.weeklySchedule || plan.weeks || [];
    schedule.forEach(week => {
      if (week.topics && Array.isArray(week.topics)) {
        const filtered = week.topics.filter(t => !isDateString(t));
        if (filtered.length !== week.topics.length) {
          week.topics = filtered;
          plansChanged = true;
        }
      }
      if (week.topic && isDateString(week.topic)) {
        week.topic = '';
        plansChanged = true;
      }
    });
  });
  if (plansChanged && stateManager.saveState) {
    stateManager.saveState();
  }

  const isMiddle = state.educationLevel === 'middle';

  // Dropdown'ı dinamik olarak güncelle (7. Ders seçeneği)
  if (flowSelectPeriod) {
    const hasP7 = !!flowSelectPeriod.querySelector('option[value="p7"]');
    if (isMiddle && !hasP7) {
      const opt = document.createElement('option');
      opt.value = 'p7';
      opt.textContent = '7. Ders';
      flowSelectPeriod.appendChild(opt);
    } else if (!isMiddle && hasP7) {
      const opt = flowSelectPeriod.querySelector('option[value="p7"]');
      if (opt) opt.remove();
      if (flowSelectPeriod.value === 'p7') {
        flowSelectPeriod.value = 'p1';
      }
    }
  }

  const now = new Date();
  
  // 1. Eşleme için gün ve saat belirle
  let targetDay = 1;      // 1: Pazartesi, ..., 5: Cuma
  let targetPeriod = 'p1'; // p1, p2, p3, p4, p5, p6, p7
  let isLive = false;

  const dayOfWeek = now.getDay(); // 0: Pazar, 1: Pzt, ..., 6: Cmt

  if (syncWithRealTime) {
    // Gerçek zamana göre eşle
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      targetDay = dayOfWeek;
      isLive = true;
    } else {
      // Hafta sonu ise varsayılan olarak Pazartesi yap
      targetDay = 1;
      isLive = false;
    }

    // Saate göre periyodu bul
    const parseTimeToMinutes = (timeStr) => {
      if (!timeStr) return 0;
      const parts = timeStr.split(':');
      return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    };

    const curTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const curMin = parseTimeToMinutes(curTimeStr);

    let resolvedPeriod = null;
    let breakNextPeriod = null;
    let isLunch = false;

    // Ders saatlerini kontrol et
    const pKeys = isMiddle 
      ? ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']
      : ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
    
    for (let i = 0; i < pKeys.length; i++) {
      const pKey = pKeys[i];
      const pData = times[pKey];
      if (pData && pData.start && pData.end) {
        const pStart = parseTimeToMinutes(pData.start);
        const pEnd = parseTimeToMinutes(pData.end);
        
        if (curMin >= pStart && curMin <= pEnd) {
          resolvedPeriod = pKey;
          break;
        }
      }
    }

    // Ders saatinde değilse, teneffüs veya öğle arasında mıyız?
    if (!resolvedPeriod && dayOfWeek >= 1 && dayOfWeek <= 5) {
      const lunchData = times['lunch'];
      if (lunchData && lunchData.start && lunchData.end) {
        const lStart = parseTimeToMinutes(lunchData.start);
        const lEnd = parseTimeToMinutes(lunchData.end);
        if (curMin >= lStart && curMin <= lEnd) {
          isLunch = true;
        }
      }

      if (!isLunch) {
        // Teneffüsleri kontrol et
        for (let i = 0; i < pKeys.length - 1; i++) {
          const currentPKey = pKeys[i];
          const nextPKey = pKeys[i + 1];
          const currentEnd = times[currentPKey] ? parseTimeToMinutes(times[currentPKey].end) : 0;
          const nextStart = times[nextPKey] ? parseTimeToMinutes(times[nextPKey].start) : 0;
          
          if (currentEnd && nextStart && curMin > currentEnd && curMin < nextStart) {
            breakNextPeriod = nextPKey;
            break;
          }
        }
      }
    }

    if (resolvedPeriod) {
      targetPeriod = resolvedPeriod;
    } else if (isLunch) {
      targetPeriod = 'lunch';
    } else if (breakNextPeriod) {
      targetPeriod = 'break';
      window.nextPeriodKey = breakNextPeriod;
    } else {
      targetPeriod = 'outside';
      isLive = false;
    }

    // Dropdown'ları senkronize et
    if (flowSelectDay) flowSelectDay.value = targetDay;
    if (flowSelectPeriod) {
      if (targetPeriod === 'lunch' || targetPeriod === 'break' || targetPeriod === 'outside') {
        flowSelectPeriod.value = 'p1';
      } else {
        flowSelectPeriod.value = targetPeriod;
      }
    }
  } else {
    // Manuel seçimi oku
    targetDay = parseInt(flowSelectDay.value);
    targetPeriod = flowSelectPeriod.value;
    isLive = false;
  }

  // 2. CANLI Durumunu Güncelle
  if (flowCurrentStatus) {
    flowCurrentStatus.style.display = isLive ? 'inline-block' : 'none';
  }

  // 3. İçeriği doldur
  if (targetPeriod === 'lunch' && syncWithRealTime) {
    flowLessonName.textContent = 'ÖĞLE ARASI 🍽️';
    const lData = times['lunch'] || { start: '--:--', end: '--:--' };
    flowLessonTimeSpan.textContent = `${lData.start} - ${lData.end}`;
    if (flowLessonCard) {
      flowLessonCard.style.border = '1px solid var(--border-color)';
      flowLessonCard.style.backgroundColor = 'var(--bg-secondary)';
    }
    if (flowPlanWeekBadge) flowPlanWeekBadge.textContent = '-';
    if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
    if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
    if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
    flowPlanTopic.textContent = 'Şu an öğle arası dinlenme saatindesiniz.';
    if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
    if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
  } else if (targetPeriod === 'break' && syncWithRealTime) {
    const nextP = window.nextPeriodKey || 'p1';
    const nextPNum = nextP.replace('p', '');
    flowLessonName.textContent = 'TENEFFÜS 🔔';
    flowLessonTimeSpan.textContent = `Sonraki Ders: ${nextPNum}. Ders`;
    if (flowLessonCard) {
      flowLessonCard.style.border = '1px solid var(--border-color)';
      flowLessonCard.style.backgroundColor = 'var(--bg-secondary)';
    }

    const gridKey = `${targetDay}-${nextP}`;
    const nextLessonId = grid[gridKey] || '';
    const nextLesson = lessons.find(l => l.id === nextLessonId);

    if (nextLesson) {
      if (flowPlanWeekBadge) flowPlanWeekBadge.textContent = 'Sıradaki Ders';
      if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
      if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
      if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
      flowPlanTopic.textContent = `Teneffüsten sonra "${nextLesson.name.toUpperCase()}" dersi başlayacak.\nKonu: ${getTopicForLesson(nextLesson.name, plans)}`;
    } else {
      if (flowPlanWeekBadge) flowPlanWeekBadge.textContent = '-';
      if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
      if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
      if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
      flowPlanTopic.textContent = 'Teneffüs bittikten sonraki ders saati boş görünüyor.';
    }
    if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
    if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
  } else if (targetPeriod === 'outside' && syncWithRealTime) {
    flowLessonName.textContent = 'DERS SAATLERİ DIŞI 🌙';
    flowLessonTimeSpan.textContent = 'Okul saatleri dışındasınız.';
    if (flowLessonCard) {
      flowLessonCard.style.border = '1px solid var(--border-color)';
      flowLessonCard.style.backgroundColor = 'var(--bg-secondary)';
    }
    if (flowPlanWeekBadge) flowPlanWeekBadge.textContent = '-';
    if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
    if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
    if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
    flowPlanTopic.textContent = 'Şu an ders saatleri dışındasınız. Ders akışını test etmek ve önizlemek için yukarıdaki sorgulama panelinden hafta, gün ve ders saati seçebilirsiniz.';
    if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
    if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
  } else {
    // Normal Ders Saati (Canlı veya Manuel Seçilmiş)
    const gridKey = `${targetDay}-${targetPeriod}`;
    const lessonId = grid[gridKey] || '';
    const lesson = lessons.find(l => l.id === lessonId);

    const tData = times[targetPeriod] || { start: '--:--', end: '--:--' };
    flowLessonTimeSpan.textContent = `${tData.start} - ${tData.end}`;

    if (lesson) {
      flowLessonName.textContent = lesson.name.toUpperCase();
      if (flowLessonCard) {
        flowLessonCard.style.border = `1px solid ${lesson.color}`;
        flowLessonCard.style.backgroundColor = `${lesson.color}0d`; // Açık ton arka plan
      }

      // Yıllık plandaki dersi ve konuyu eşleştir
      const matchedPlan = plans.find(p => {
        return isLessonPlanMatch(p.courseName || p.title, lesson.name);
      });

      if (matchedPlan) {
        const schedule = matchedPlan.weeklySchedule || matchedPlan.weeks || [];
        
        // Hafta seçici dropdown seçeneklerini güncelle
        if (flowSelectWeek) {
          const planKey = matchedPlan.id || matchedPlan.title;
          if (flowSelectWeek.dataset.currentPlanKey !== planKey || flowSelectWeek.children.length !== schedule.length) {
            flowSelectWeek.dataset.currentPlanKey = planKey;
            flowSelectWeek.innerHTML = '';
            schedule.forEach((w, idx) => {
              const opt = document.createElement('option');
              opt.value = idx;
              const wLabel = w.weekLabel || `${idx + 1}. Hafta`;
              const wRange = w.dateRange ? ` (${w.dateRange})` : '';
              opt.textContent = `${wLabel}${wRange}`;
              flowSelectWeek.appendChild(opt);
            });
          }
        }

        let activeWeekIndex = 0;
        if (syncWithRealTime) {
          activeWeekIndex = getActiveWeekIndexLocal(schedule);
          if (flowSelectWeek) {
            flowSelectWeek.value = activeWeekIndex;
          }
        } else {
          if (flowSelectWeek && flowSelectWeek.value !== '' && !isNaN(parseInt(flowSelectWeek.value))) {
            activeWeekIndex = parseInt(flowSelectWeek.value);
            if (activeWeekIndex < 0 || activeWeekIndex >= schedule.length) {
              activeWeekIndex = getActiveWeekIndexLocal(schedule);
              flowSelectWeek.value = activeWeekIndex;
            }
          } else {
            activeWeekIndex = getActiveWeekIndexLocal(schedule);
            if (flowSelectWeek) flowSelectWeek.value = activeWeekIndex;
          }
        }

        const activeWeek = schedule[activeWeekIndex];

        if (activeWeek) {
          flowPlanWeekBadge.textContent = activeWeek.weekLabel || `${activeWeekIndex + 1}. Hafta`;
          
          if (flowPlanDateBadge) {
            if (activeWeek.dateRange) {
              flowPlanDateBadge.textContent = activeWeek.dateRange;
              flowPlanDateBadge.style.display = 'inline-block';
            } else {
              flowPlanDateBadge.style.display = 'none';
            }
          }

          if (flowPlanUnitContainer && flowPlanUnit) {
            if (activeWeek.unitName && String(activeWeek.unitName).trim()) {
              const uNo = activeWeek.unitNo ? `${activeWeek.unitNo}. Ünite: ` : '';
              flowPlanUnit.textContent = `${uNo}${String(activeWeek.unitName).trim()}`;
              flowPlanUnitContainer.style.display = 'block';
            } else {
              flowPlanUnitContainer.style.display = 'none';
            }
          }

          if (activeWeek.isHoliday) {
            flowPlanTopic.textContent = `🌴 Resmi Tatil / Ara Tatil${activeWeek.dateRange ? ': ' + activeWeek.dateRange : ''}`;
            if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
            if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
            if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
          } else {
            const topicText = extractWeekTopicText(activeWeek);
            flowPlanTopic.textContent = topicText || 'Bu hafta için ders konusu girilmemiş.';

            const isWeekDone = !!(activeWeek.isCompleted || activeWeek.completed);
            if (flowPlanStatusBadge) {
              flowPlanStatusBadge.style.display = isWeekDone ? 'inline-block' : 'none';
            }

            if (flowPlanCompletionContainer) {
              flowPlanCompletionContainer.style.display = 'block';
              flowPlanCompletionContainer.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: space-between; background: ${isWeekDone ? 'rgba(16, 185, 129, 0.08)' : 'rgba(99, 102, 241, 0.05)'}; border: 1px solid ${isWeekDone ? 'var(--success)' : 'var(--border-color)'}; border-radius: var(--radius-md); padding: 0.6rem 0.85rem; gap: 0.75rem; margin-top: 0.5rem; flex-wrap: wrap;">
                  <div style="display: flex; align-items: center; gap: 0.5rem; flex: 1; min-width: 200px;">
                    <i data-lucide="${isWeekDone ? 'check-circle-2' : 'circle'}" style="width: 20px; height: 20px; color: ${isWeekDone ? 'var(--success)' : 'var(--text-muted)'}; flex-shrink: 0;"></i>
                    <div style="display: flex; flex-direction: column;">
                      <span style="font-size: 0.88rem; font-weight: 700; color: ${isWeekDone ? 'var(--success)' : 'var(--text-primary)'};">
                        ${isWeekDone ? 'Bu Konu Yıllık Planda "İşlendi" Olarak Kayıtlı' : 'Bu Konu Henüz İşlenmedi'}
                      </span>
                      <span style="font-size: 0.75rem; color: var(--text-secondary);">
                        ${isWeekDone ? 'Konunun işlendiği planlar tablosuna da yansıtılmıştır.' : 'Tiki işaretleyerek yıllık planlar aracına otomatik olarak "İşlendi" durumunu kaydedebilirsiniz.'}
                      </span>
                    </div>
                  </div>
                  <button type="button" id="flow-btn-toggle-completed" class="btn" style="white-space: nowrap; display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.4rem 0.85rem; font-size: 0.82rem; font-weight: 700; border-radius: var(--radius-sm); border: 1px solid ${isWeekDone ? 'var(--success)' : 'var(--primary)'}; background: ${isWeekDone ? 'rgba(16, 185, 129, 0.15)' : 'var(--primary)'}; color: ${isWeekDone ? 'var(--success)' : '#ffffff'}; cursor: pointer; transition: all 0.2s ease;">
                    <i data-lucide="${isWeekDone ? 'check-square-2' : 'square'}"></i>
                    <span>${isWeekDone ? 'İşlendi ✓ (Geri Al)' : 'İşlendi Olarak İşaretle'}</span>
                  </button>
                </div>
              `;

              const toggleBtn = document.getElementById('flow-btn-toggle-completed');
              if (toggleBtn) {
                toggleBtn.addEventListener('click', (e) => {
                  e.preventDefault();
                  stateManager.toggleWeekCompleted(matchedPlan.id, activeWeekIndex);
                  const s = stateManager.loadState();
                  const pl = (s.plans || []).find(x => x.id === matchedPlan.id);
                  const sch = pl ? (pl.weeklySchedule || pl.weeks || []) : [];
                  const w = sch[activeWeekIndex];
                  const nowDone = w ? !!(w.isCompleted || w.completed) : false;
                  if (window.showToast) {
                    window.showToast(nowDone ? 'Ders konusu yıllık planda "İşlendi" olarak işaretlendi.' : 'Ders konusu planda "İşlenmedi" olarak güncellendi.', 'success');
                  }
                  document.dispatchEvent(new CustomEvent('stateChanged'));
                  updateDashboardHeaderLessonInfo();
                  updateFlowContent(false);
                });
              }
            }

            let outcomesList = [];
            if (activeWeek.learningOutcomes) {
              if (Array.isArray(activeWeek.learningOutcomes)) {
                outcomesList = activeWeek.learningOutcomes
                  .map(o => String(o || '').trim())
                  .filter(o => o.length > 0 && !isDateString(o));
              } else if (typeof activeWeek.learningOutcomes === 'string' && activeWeek.learningOutcomes.trim() && !isDateString(activeWeek.learningOutcomes)) {
                outcomesList = [activeWeek.learningOutcomes.trim()];
              }
            }
            if (outcomesList.length > 0) {
              const outcomesText = outcomesList.join('\n');
              if (flowPlanOutcomes) flowPlanOutcomes.textContent = outcomesText;
              if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'block';
            } else {
              if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
            }
          }
        } else {
          flowPlanWeekBadge.textContent = '-';
          if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
          if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
          if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
          flowPlanTopic.textContent = 'Bu hafta için plan konusu bulunamadı.';
          if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
          if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
        }
      } else {
        flowPlanWeekBadge.textContent = '-';
        if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
        if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
        if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
        flowPlanTopic.textContent = `"${lesson.name}" dersine ait yüklenmiş bir yıllık plan bulunamadı. Yıllık Planlar sekmesinden Excel/Word yüklemesi yapabilirsiniz.`;
        if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
        if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
      }
    } else {
      flowLessonName.textContent = 'DERS BOŞ ☕';
      if (flowLessonCard) {
        flowLessonCard.style.border = '1px solid var(--border-color)';
        flowLessonCard.style.backgroundColor = 'var(--bg-secondary)';
      }
      flowPlanWeekBadge.textContent = '-';
      if (flowPlanDateBadge) flowPlanDateBadge.style.display = 'none';
      if (flowPlanStatusBadge) flowPlanStatusBadge.style.display = 'none';
      if (flowPlanUnitContainer) flowPlanUnitContainer.style.display = 'none';
      flowPlanTopic.textContent = 'Bu ders saati haftalık programda boş ("BOŞ") olarak belirlenmiş.';
      if (flowPlanCompletionContainer) flowPlanCompletionContainer.style.display = 'none';
      if (flowPlanOutcomesContainer) flowPlanOutcomesContainer.style.display = 'none';
    }
  }

  if (window.safeCreateIcons) {
    window.safeCreateIcons();
  }
}

  function openAttendanceModal() {
    const modal = document.getElementById('modal-attendance');
    if (!modal) return;
    
    const dateInput = document.getElementById('attendance-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = window.formatLocalDate();
    }
    
    modal.classList.add('active');
    renderAttendanceStudentsList();
  }

  function renderAttendanceStudentsList() {
    const listContainer = document.getElementById('attendance-students-list');
    const dateInput = document.getElementById('attendance-date');
    if (!listContainer || !dateInput) return;
    
    const selectedDate = window.toISODate ? window.toISODate(dateInput.value) : dateInput.value;
    listContainer.innerHTML = '';
    
    const state = stateManager.loadState();
    const selectBranch = document.getElementById('dash-select-branch');
    const branchFilter = selectBranch ? selectBranch.value : 'all';
    
    const activeStudents = state.students.filter(student => {
      return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
    });

    const sortedStudents = [...activeStudents].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    
    if (sortedStudents.length === 0) {
      listContainer.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--text-muted); font-size: 0.9rem;">Sınıfta kayıtlı öğrenci yok.</div>';
      return;
    }
    
    sortedStudents.forEach(student => {
      const isAbsent = stateManager.isStudentAbsent(student.id, selectedDate);
      const initials = `${student.name[0] || ''}${student.surname[0] || ''}`.toUpperCase();
      
      const row = document.createElement('div');
      row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); background: var(--bg-primary); transition: all 0.2s ease;';
      
      const avatarStyle = student.gender === 'female' 
        ? 'background: rgba(236, 72, 153, 0.1); color: rgb(236, 72, 153);' 
        : 'background: rgba(99, 102, 241, 0.1); color: var(--primary);';
        
      const avatarHtml = student.photo
        ? `<img src="${student.photo}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;">`
        : `<div class="avatar-sm" style="width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.85rem; ${avatarStyle}">${initials}</div>`;
        
      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          ${avatarHtml}
          <div style="display: flex; flex-direction: column;">
            <span style="font-weight: 600; font-size: 0.9rem; color: var(--text-primary);">${student.name} ${student.surname}</span>
            <span style="font-size: 0.75rem; color: var(--text-muted);">No: ${student.number}</span>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span class="attendance-status-label" style="font-size: 0.8rem; font-weight: 600; color: ${isAbsent ? 'var(--danger)' : 'var(--success)'};">${isAbsent ? 'GELMEDİ' : 'SINIFTA'}</span>
          <label class="switch" style="position: relative; display: inline-block; width: 44px; height: 24px; margin: 0; cursor: pointer;">
            <input type="checkbox" class="attendance-toggle" data-id="${student.id}" ${isAbsent ? 'checked' : ''} style="opacity: 0; width: 0; height: 0;">
            <span class="slider" style="position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: ${isAbsent ? 'var(--danger)' : 'var(--success)'}; transition: .3s; border-radius: 24px;">
              <span class="slider-dot" style="position: absolute; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .3s; border-radius: 50%; transform: ${isAbsent ? 'translateX(20px)' : 'translateX(0)'};"></span>
            </span>
          </label>
        </div>
      `;
      
      const toggleInput = row.querySelector('.attendance-toggle');
      const slider = row.querySelector('.slider');
      const dot = row.querySelector('.slider-dot');
      
      toggleInput.addEventListener('change', () => {
        stateManager.toggleAttendance(student.id, selectedDate);
        const updatedIsAbsent = stateManager.isStudentAbsent(student.id, selectedDate);
        row.querySelector('.attendance-status-label').textContent = updatedIsAbsent ? 'GELMEDİ' : 'SINIFTA';
        row.querySelector('.attendance-status-label').style.color = updatedIsAbsent ? 'var(--danger)' : 'var(--success)';
        slider.style.backgroundColor = updatedIsAbsent ? 'var(--danger)' : 'var(--success)';
        dot.style.transform = updatedIsAbsent ? 'translateX(20px)' : 'translateX(0)';
        
        const event = new CustomEvent('stateChanged');
        document.dispatchEvent(event);
      });

      listContainer.appendChild(row);
    });
  }

  function getCurrentLessonInfo() {
    const state = stateManager.loadState();
    const times = state.scheduleTimes || {};
    const grid = state.scheduleGrid || {};
    const lessons = state.definedLessons || [];
    
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0: Pazar, 1: Pzt, ..., 6: Cmt
    const daysOfWeekEnums = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
    const dayName = daysOfWeekEnums[dayOfWeek];

    const parseTimeToMinutes = (timeStr) => {
      if (!timeStr) return 0;
      const parts = timeStr.split(':');
      return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    };

    const curTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const curMin = parseTimeToMinutes(curTimeStr);

    const isMiddle = state.educationLevel === 'middle';
    const pKeys = isMiddle 
      ? ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']
      : ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];

    let periodNum = '';
    let lessonName = '';
    let lessonColor = '';
    let statusType = 'outside'; // 'lesson', 'break', 'lunch', 'outside'
    let lessonTopic = 'Konu bilgisi bulunamadı veya ders boş.';
    let remainingMinutes = null;
    let remainingText = '';
    let planId = null;
    let weekIndex = null;
    let isCompleted = false;
    let canComplete = false;

    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      // 1. Check if inside a lesson period
      let resolvedPeriod = null;
      let resolvedEndMin = 0;
      for (let i = 0; i < pKeys.length; i++) {
        const pKey = pKeys[i];
        const pData = times[pKey];
        if (pData && pData.start && pData.end) {
          const pStart = parseTimeToMinutes(pData.start);
          const pEnd = parseTimeToMinutes(pData.end);
          if (curMin >= pStart && curMin <= pEnd) {
            resolvedPeriod = pKey;
            resolvedEndMin = pEnd;
            break;
          }
        }
      }

      lessonTopic = 'Konu bilgisi bulunamadı veya ders boş.';
      const plans = state.plans || [];

      if (resolvedPeriod) {
        statusType = 'lesson';
        periodNum = resolvedPeriod.replace('p', '') + '. Ders';
        const pData = times[resolvedPeriod];
        let totalDuration = 40;
        if (pData && pData.start && pData.end) {
          const pStart = parseTimeToMinutes(pData.start);
          const pEnd = parseTimeToMinutes(pData.end);
          totalDuration = Math.max(1, pEnd - pStart);
        }
        remainingMinutes = Math.max(0, resolvedEndMin - curMin);
        remainingPercent = Math.max(0, Math.min(100, Math.round((remainingMinutes / totalDuration) * 100)));
        remainingText = remainingMinutes === 0 ? '1 dakikadan az kaldı' : `${remainingMinutes} dakika kaldı`;

        const gridKey = `${dayOfWeek}-${resolvedPeriod}`;
        const lessonId = grid[gridKey] || '';
        const lesson = lessons.find(l => l.id === lessonId);
        if (lesson) {
          lessonName = lesson.name;
          lessonColor = lesson.color;

          // Yıllık plandaki dersi ve konuyu eşleştir
          const matchedPlan = plans.find(p => {
            return p && isLessonPlanMatch(p.courseName || p.title, lesson.name);
          });

          if (matchedPlan) {
            const schedule = matchedPlan.weeklySchedule || matchedPlan.weeks || [];
            const activeWeekIndex = getActiveWeekIndexLocal(schedule);
            const activeWeek = schedule[activeWeekIndex];

            if (activeWeek) {
              planId = matchedPlan.id;
              weekIndex = activeWeekIndex;
              canComplete = !activeWeek.isHoliday;
              isCompleted = !!(activeWeek.isCompleted || activeWeek.completed);
              if (activeWeek.isHoliday) {
                lessonTopic = `Tatil: ${activeWeek.dateRange || ''}`;
              } else {
                const topic = extractWeekTopicText(activeWeek);
                lessonTopic = topic || 'Bu hafta için ders konusu girilmemiş.';
              }
            } else {
              lessonTopic = 'Bu hafta için plan konusu bulunamadı.';
            }
          } else {
            lessonTopic = 'Yıllık plan bulunamadı.';
          }
        } else {
          lessonName = 'Boş Ders';
          lessonTopic = 'Boş ders saati.';
        }
      } else {
        // 2. Check if inside lunch break
        const lunchData = times['lunch'];
        let isLunch = false;
        let lunchEndMin = 0;
        let lunchStartMin = 0;
        if (lunchData && lunchData.start && lunchData.end) {
          const lStart = parseTimeToMinutes(lunchData.start);
          const lEnd = parseTimeToMinutes(lunchData.end);
          if (curMin >= lStart && curMin <= lEnd) {
            isLunch = true;
            lunchStartMin = lStart;
            lunchEndMin = lEnd;
          }
        }

        if (isLunch) {
          statusType = 'lunch';
          periodNum = 'Öğle Arası';
          lessonName = 'Öğle Yemeği / Dinlenme 🍽️';
          lessonTopic = 'Yemek ve dinlenme zamanı.';
          const totalDuration = Math.max(1, lunchEndMin - lunchStartMin);
          remainingMinutes = Math.max(0, lunchEndMin - curMin);
          remainingPercent = Math.max(0, Math.min(100, Math.round((remainingMinutes / totalDuration) * 100)));
          remainingText = remainingMinutes === 0 ? '1 dakikadan az kaldı' : `${remainingMinutes} dakika kaldı`;
        } else {
          // 3. Check if inside a regular break (teneffüs)
          let breakNextPeriod = null;
          let breakStartMin = 0;
          let breakEndMin = 0;
          for (let i = 0; i < pKeys.length - 1; i++) {
            const currentPKey = pKeys[i];
            const nextPKey = pKeys[i + 1];
            const currentEnd = times[currentPKey] ? parseTimeToMinutes(times[currentPKey].end) : 0;
            const nextStart = times[nextPKey] ? parseTimeToMinutes(times[nextPKey].start) : 0;
            
            if (currentEnd && nextStart && curMin > currentEnd && curMin < nextStart) {
              breakNextPeriod = nextPKey;
              breakStartMin = currentEnd;
              breakEndMin = nextStart;
              break;
            }
          }

          if (breakNextPeriod) {
            statusType = 'break';
            periodNum = 'Teneffüs';
            const totalDuration = Math.max(1, breakEndMin - breakStartMin);
            remainingMinutes = Math.max(0, breakEndMin - curMin);
            remainingPercent = Math.max(0, Math.min(100, Math.round((remainingMinutes / totalDuration) * 100)));
            remainingText = remainingMinutes === 0 ? '1 dakikadan az kaldı' : `${remainingMinutes} dakika kaldı`;

            const gridKey = `${dayOfWeek}-${breakNextPeriod}`;
            const nextLessonId = grid[gridKey] || '';
            const nextLesson = lessons.find(l => l.id === nextLessonId);
            if (nextLesson) {
              lessonName = `Sıradaki: ${nextLesson.name}`;
              lessonColor = nextLesson.color;

              // Sıradaki dersin konusunu çek
              const matchedPlan = plans.find(p => {
                return p && isLessonPlanMatch(p.courseName || p.title, nextLesson.name);
              });

              if (matchedPlan) {
                const schedule = matchedPlan.weeklySchedule || matchedPlan.weeks || [];
                const activeWeekIndex = getActiveWeekIndexLocal(schedule);
                const activeWeek = schedule[activeWeekIndex];

                if (activeWeek) {
                  if (activeWeek.isHoliday) {
                    lessonTopic = 'Sıradaki ders tatil.';
                  } else {
                    const topic = extractWeekTopicText(activeWeek);
                    lessonTopic = topic ? `Sıradaki Konu: ${topic}` : 'Sıradaki ders konusu girilmemiş.';
                  }
                } else {
                  lessonTopic = 'Sıradaki ders plan konusu bulunamadı.';
                }
              } else {
                lessonTopic = 'Sıradaki ders için plan bulunamadı.';
              }
            } else {
              lessonName = 'Sıradaki Ders Boş';
              lessonTopic = 'Teneffüsten sonra ders boş.';
            }
          } else {
            statusType = 'outside';
            periodNum = 'Ders Saati Dışı';
            lessonName = 'Serbest Zaman';
            lessonTopic = 'Ders saatleri dışındasınız.';
            remainingPercent = null;
          }
        }
      }
    } else {
      statusType = 'outside';
      periodNum = 'Hafta Sonu';
      lessonName = 'Dinlenme Günü';
      lessonTopic = 'Hafta sonu tatili.';
      remainingPercent = null;
    }

    const selectedWeek = stateManager.getSelectedWeek() || (window.getISOWeek ? window.getISOWeek(now) : '');
    let weekText = '';
    if (selectedWeek) {
      if (typeof window.getEducationWeekInfo === 'function') {
        const eduInfo = window.getEducationWeekInfo(selectedWeek);
        if (eduInfo && eduInfo.shortLabel) {
          weekText = eduInfo.shortLabel;
        }
      }
      if (!weekText && typeof window.formatWeekTR === 'function') {
        weekText = window.formatWeekTR(selectedWeek, 'short');
      }
      if (!weekText) {
        const parts = selectedWeek.split('-W');
        if (parts.length === 2) {
          weekText = `${parts[1]}. Hafta`;
        } else {
          weekText = selectedWeek;
        }
      }
    }

    return {
      dayName,
      periodNum,
      lessonName,
      lessonColor,
      statusType,
      weekText,
      lessonTopic,
      remainingMinutes,
      remainingPercent,
      remainingText,
      planId,
      weekIndex,
      isCompleted,
      canComplete
    };
  }

  function updateDashboardHeaderLessonInfo() {
    const headerTitle = document.getElementById('dashboard-header-title');
    if (!headerTitle) return;

    const info = getCurrentLessonInfo();
    
    // Style the progress container & bar based on lesson color or status
    let containerStyle = '';
    let progressBarStyle = '';
    let iconStyle = '';

    if (info.lessonColor) {
      containerStyle = `border-color: ${info.lessonColor}4d; background: ${info.lessonColor}0d;`;
      progressBarStyle = `background: linear-gradient(90deg, ${info.lessonColor}2e, ${info.lessonColor}66); border-right: 2.5px solid ${info.lessonColor};`;
      iconStyle = `color: ${info.lessonColor};`;
    } else if (info.statusType === 'break' || info.statusType === 'lunch') {
      containerStyle = `border-color: rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.08);`;
      progressBarStyle = `background: linear-gradient(90deg, rgba(245, 158, 11, 0.25), rgba(245, 158, 11, 0.5)); border-right: 2.5px solid #f59e0b;`;
      iconStyle = `color: #f59e0b;`;
    } else {
      containerStyle = `border-color: var(--border-color); background: rgba(0, 0, 0, 0.03);`;
      progressBarStyle = `background: linear-gradient(90deg, rgba(99, 102, 241, 0.18), rgba(99, 102, 241, 0.4)); border-right: 2.5px solid var(--primary);`;
      iconStyle = `color: var(--primary);`;
    }

    let statusIcon = 'book-open';
    if (info.statusType === 'lunch') statusIcon = 'utensils';
    else if (info.statusType === 'break') statusIcon = 'bell';
    else if (info.statusType === 'outside') statusIcon = 'moon';

    const safeTopic = (info.lessonTopic || '').replace(/"/g, '&quot;');

    headerTitle.innerHTML = `
      <div class="current-lesson-highlight-box">
        <!-- Üst Satır: Ders Saati ve Hafta Bilgisi -->
        <div class="highlight-row top-row">
          <div class="info-item period-item">
            <i data-lucide="clock"></i>
            <span>${info.periodNum}</span>
          </div>
          ${info.weekText ? `
            <div class="divider"></div>
            <div class="info-item week-item">
              <i data-lucide="calendar-days"></i>
              <span>${info.weekText}</span>
            </div>
          ` : ''}
        </div>
        
        <!-- Alt Kutu: Ders Adı ve Azalan Kalan Zaman Çubuğu (Aynı Kutu İçinde) -->
        <div class="lesson-progress-container" style="${containerStyle}" title="${info.remainingText ? 'Kalan Süre: ' + info.remainingText : info.lessonName}">
          ${info.remainingPercent !== null ? `
            <div class="lesson-progress-bar" style="width: ${info.remainingPercent}%; ${progressBarStyle}"></div>
          ` : ''}
          <div class="lesson-progress-content">
            <div class="lesson-progress-name">
              <i data-lucide="${statusIcon}" style="${iconStyle}"></i>
              <span class="lesson-name-text">${info.lessonName.toUpperCase()}</span>
            </div>
            ${info.remainingText ? `
              <div class="lesson-progress-time">
                <i data-lucide="hourglass" class="remaining-icon"></i>
                <span class="remaining-text">${info.remainingText}</span>
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- Sağdaki Kutu: Aktif Ders Konusu (Sabit Boyutlu, Göz İkonlu ve Tik Butonlu) -->
      <div class="lesson-topic-highlight-box" id="btn-open-topic-modal" style="cursor: pointer;" title="Tüm konuyu ve akış detayını görüntülemek için tıklayın">
        <div class="topic-header">
          <div class="topic-title-group">
            <i data-lucide="book-open"></i>
            <span>AKTİF DERS KONUSU</span>
          </div>
          <div class="topic-header-actions" style="display: flex; align-items: center; gap: 0.35rem;">
            ${info.canComplete ? `
              <button type="button" class="btn-topic-check ${info.isCompleted ? 'is-completed' : ''}" id="btn-topic-check" title="${info.isCompleted ? 'Bu konu planda İŞLENDİ olarak işaretlendi (Geri almak için tıklayın)' : 'Bu konuyu planda İŞLENDİ olarak işaretle'}">
                <i data-lucide="${info.isCompleted ? 'check-square-2' : 'square'}"></i>
                <span class="btn-topic-check-text">${info.isCompleted ? 'İşlendi' : 'İşlendi Yap'}</span>
              </button>
            ` : ''}
            <button type="button" class="btn-topic-eye" id="btn-topic-eye" title="Tüm konuyu ve kazanımları görüntüle">
              <i data-lucide="eye"></i>
            </button>
          </div>
        </div>
        <div class="topic-content" title="${safeTopic}">
          ${info.isCompleted ? '<i data-lucide="check" style="width: 14px; height: 14px; color: var(--success); vertical-align: -2px; margin-right: 4px; display: inline-block;"></i>' : ''}${info.lessonTopic}
        </div>
      </div>
    `;

    const openTopicBtn = document.getElementById('btn-open-topic-modal');
    if (openTopicBtn) {
      openTopicBtn.addEventListener('click', (e) => {
        if (e.target.closest('#btn-topic-check')) return;
        e.preventDefault();
        const flowModal = document.getElementById('modal-flow-info');
        if (flowModal) {
          flowModal.classList.add('active');
          if (window.updateFlowContent) {
            window.updateFlowContent(true);
          }
        }
      });
    }

    const topicCheckBtn = document.getElementById('btn-topic-check');
    if (topicCheckBtn) {
      topicCheckBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (info.planId && info.weekIndex !== null) {
          stateManager.toggleWeekCompleted(info.planId, info.weekIndex);
          const st = stateManager.loadState();
          const pl = (st.plans || []).find(x => x.id === info.planId);
          const sch = pl ? (pl.weeklySchedule || pl.weeks || []) : [];
          const wk = sch[info.weekIndex];
          const isDone = wk ? !!(wk.isCompleted || wk.completed) : false;
          if (window.showToast) {
            window.showToast(isDone ? 'Ders konusu yıllık planda "İşlendi" olarak işaretlendi.' : 'Ders konusu planda "İşlenmedi" olarak güncellendi.', 'success');
          }
          document.dispatchEvent(new CustomEvent('stateChanged'));
          updateDashboardHeaderLessonInfo();
        }
      });
    }

    if (window.safeCreateIcons) {
      window.safeCreateIcons();
    }
  }

  async function openDownloadDesktopAppModal() {
    const modal = document.getElementById('modal-download-desktop-app');
    if (!modal) return;
    modal.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();

    // 1. Önce hızlı ve rate-limit'siz yerel version.json'dan en güncel sürümü dene
    try {
      const vRes = await fetch('version.json?t=' + Date.now()).catch(() => null);
      if (vRes && vRes.ok) {
        const vData = await vRes.json();
        if (vData && vData.version) {
          const badge = document.getElementById('download-app-version-badge');
          if (badge) badge.textContent = `v${vData.version} (En Son)`;
        }
      }
    } catch (_) {}

    // 2. Dinamik olarak GitHub API'den en son sürüm bilgilerini al (çoklu release desteği)
    try {
      const response = await fetch('https://api.github.com/repos/tcbarisgencoglu-png/sinif-asistani1/releases?per_page=10');
      if (response.ok) {
        const releases = await response.json();
        if (Array.isArray(releases) && releases.length > 0) {
          const latestRelease = releases[0];
          const tagName = latestRelease.tag_name || 'v1.0.153';
          
          const badge = document.getElementById('download-app-version-badge');
          if (badge) badge.textContent = `${tagName} (En Son)`;

          let foundDeb = false;
          let foundExe = false;
          let foundArmDmg = false;
          let foundIntelDmg = false;
          let foundAppImage = false;
          let foundApk = false;

          for (const rel of releases) {
            if (!Array.isArray(rel.assets)) continue;
            for (const asset of rel.assets) {
              const name = (asset.name || '').toLowerCase();
              const url = asset.browser_download_url;
              if (!url) continue;

              if (!foundDeb && name.endsWith('.deb')) {
                const btn = document.getElementById('btn-download-deb');
                if (btn) btn.href = url;
                foundDeb = true;
              }
              if (!foundExe && name.endsWith('.exe')) {
                const btn = document.getElementById('btn-download-exe');
                if (btn) btn.href = url;
                foundExe = true;
              }
              if (!foundArmDmg && name.endsWith('.dmg') && (name.includes('aarch64') || name.includes('arm64') || name.includes('apple-silicon'))) {
                const btnArm = document.getElementById('btn-download-dmg');
                if (btnArm) btnArm.href = url;
                foundArmDmg = true;
              }
              if (!foundIntelDmg && name.endsWith('.dmg') && (name.includes('x64') || name.includes('x86_64') || name.includes('intel'))) {
                const btnIntel = document.getElementById('btn-download-dmg-intel');
                if (btnIntel) btnIntel.href = url;
                foundIntelDmg = true;
              }
              if (!foundAppImage && name.endsWith('.appimage')) {
                const btn = document.getElementById('btn-download-appimage');
                if (btn) btn.href = url;
                foundAppImage = true;
              }
              if (!foundApk && name.endsWith('.apk')) {
                const btnApk = document.getElementById('btn-download-apk');
                if (btnApk) btnApk.href = url;
                foundApk = true;
              }
            }
            if (foundDeb && foundExe && foundArmDmg && foundIntelDmg && foundAppImage && foundApk) break;
          }
        }
      }
    } catch (err) {
      console.warn('GitHub son sürüm bilgisi alınırken hata oluştu:', err);
    }
  }

  // Windows SmartScreen Kurulum Yardım Modalı Fonksiyonları
  function openWinInstallHelpModal() {
    const modal = document.getElementById('modal-win-install-help');
    if (!modal) return;
    modal.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function closeWinInstallHelpModal() {
    const modal = document.getElementById('modal-win-install-help');
    if (modal) modal.classList.remove('active');
  }

  // macOS Kurulum Yardım Modalı Fonksiyonları
  function openMacInstallHelpModal() {
    const modal = document.getElementById('modal-mac-install-help');
    if (!modal) return;
    modal.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function closeMacInstallHelpModal() {
    const modal = document.getElementById('modal-mac-install-help');
    if (modal) modal.classList.remove('active');
  }

  async function copyMacQuarantineCommand(btn) {
    const commandText = 'sudo xattr -rd com.apple.quarantine /Applications/sinif-asistani.app';
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(commandText);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = commandText;
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      if (btn) {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i data-lucide="check" style="width: 14px; height: 14px;"></i> <span>Kopyalandı!</span>';
        btn.style.background = '#10b981';
        if (window.safeCreateIcons) window.safeCreateIcons();
        setTimeout(() => {
          btn.innerHTML = originalHtml;
          btn.style.background = '#8b5cf6';
          if (window.safeCreateIcons) window.safeCreateIcons();
        }, 2500);
      }
    } catch (err) {
      console.error('Kopyalama hatası:', err);
      alert('Komut panoya kopyalanamadı. Lütfen komutu el ile seçip kopyalayın:\n' + commandText);
    }
  }

  // Modal Kapatma Dinleyicisi
  const modalDownloadApp = document.getElementById('modal-download-desktop-app');
  if (modalDownloadApp) {
    modalDownloadApp.querySelectorAll('.close-btn, #btn-close-download-app-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        modalDownloadApp.classList.remove('active');
      });
    });
    modalDownloadApp.addEventListener('click', (e) => {
      if (e.target === modalDownloadApp) {
        modalDownloadApp.classList.remove('active');
      }
    });
  }

  // Pardus / Linux Kurulum Yardım Modalı Fonksiyonları
  function openPardusInstallHelpModal() {
    const modal = document.getElementById('modal-pardus-install-help');
    if (!modal) return;
    modal.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function closePardusInstallHelpModal() {
    const modal = document.getElementById('modal-pardus-install-help');
    if (modal) modal.classList.remove('active');
  }

  const modalPardusHelp = document.getElementById('modal-pardus-install-help');
  if (modalPardusHelp) {
    modalPardusHelp.querySelectorAll('.close-btn, #btn-close-pardus-install-help').forEach(btn => {
      btn.addEventListener('click', closePardusInstallHelpModal);
    });
    modalPardusHelp.addEventListener('click', (e) => {
      if (e.target === modalPardusHelp) {
        closePardusInstallHelpModal();
      }
    });
  }

  const modalWinHelp = document.getElementById('modal-win-install-help');
  if (modalWinHelp) {
    modalWinHelp.querySelectorAll('.close-btn, #btn-close-win-install-help').forEach(btn => {
      btn.addEventListener('click', closeWinInstallHelpModal);
    });
    modalWinHelp.addEventListener('click', (e) => {
      if (e.target === modalWinHelp) {
        closeWinInstallHelpModal();
      }
    });
  }

  const modalMacHelp = document.getElementById('modal-mac-install-help');
  if (modalMacHelp) {
    modalMacHelp.querySelectorAll('.close-btn, #btn-close-mac-install-help').forEach(btn => {
      btn.addEventListener('click', closeMacInstallHelpModal);
    });
    modalMacHelp.addEventListener('click', (e) => {
      if (e.target === modalMacHelp) {
        closeMacInstallHelpModal();
      }
    });
  }

  // =========================================================================
  // BU HAFTA EKSİ DOJO PUANI ALMAYAN ÖĞRENCİLER MODALI
  // =========================================================================
  let _noMinusDojoModalInitialized = false;
  let _lastNoMinusDojoRows = [];
  let _lastNoMinusDojoWeekLabel = '';

  function getCurrentWeekDateRangeText(now = new Date()) {
    const day = now.getDay(); // 0=Paz, 1=Pzt..6=Cmt
    const diffToMon = (day === 0 ? -6 : 1 - day);
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    const fmt = (d) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
    return `${fmt(mon)} – ${fmt(sun)} ${sun.getFullYear()}`;
  }

  function isPerformanceRecordDojo(p, state) {
    if (!p) return false;
    const reason = p.reason || '';
    const reasonLower = reason.toLowerCase();

    if (p.homeworkId) return false;
    if (p.examId || reasonLower.includes('sınav') || reasonLower.includes('değerlendirme')) return false;

    const isTask = !!(
      p.taskId ||
      (state.tasks && state.tasks.some(t => t.performanceId === p.id || (t.id && t.id === p.taskId))) ||
      reason.includes('Görevi Teslim Edildi') ||
      reason.includes('Görevi Tamamlandı') ||
      (/görev/i.test(reason) && !reasonLower.includes('kitap okuma tamamlandı'))
    );
    if (isTask) return false;

    const isStar = !!(
      (p.extraData && p.extraData.isBookStar) ||
      reasonLower.includes('yıldız') ||
      reason === 'Kitap Okuma Puanı' ||
      reasonLower.includes('kitap yıldızı') ||
      reasonLower.includes('ders kitabı')
    );
    if (isStar) return false;

    if (reasonLower.includes('kitap')) return false;

    return true;
  }

  function computeWeeklyNoMinusDojoStudents(branchFilter = 'all') {
    const state = window.stateManager ? window.stateManager.loadState() : null;
    if (!state) return { rows: [], totalStudents: 0, currentWeek: '', weekLabel: '' };

    const now = new Date();
    const currentWeek = typeof window.getISOWeek === 'function' ? window.getISOWeek(now) : '';
    const normCurrentWeek = typeof normalizeWeekId === 'function' ? normalizeWeekId(currentWeek) : currentWeek;
    const eduInfo = typeof window.getEducationWeekInfo === 'function' ? window.getEducationWeekInfo(currentWeek) : null;
    const weekLabel = (eduInfo && eduInfo.dateRange)
      ? `${eduInfo.label ? eduInfo.label + ' • ' : ''}${eduInfo.dateRange}`
      : getCurrentWeekDateRangeText(now);

    const allStudents = Array.isArray(state.students) ? state.students : [];
    const activeStudents = allStudents.filter(student => {
      return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
    });

    const perfList = Array.isArray(state.performance) ? state.performance : [];
    const qualified = [];

    activeStudents.forEach(student => {
      const sId = String(student.id);
      const sNum = String(student.number || '').trim();
      const sName = `${student.name || ''} ${student.surname || ''}`.trim().toLocaleLowerCase('tr-TR');

      let hasNegativeDojo = false;
      let weeklyDojoPositiveTotal = 0;
      let weeklyDojoRecordCount = 0;

      for (let i = 0; i < perfList.length; i++) {
        const p = perfList[i];
        const pId = String(p.studentId || '');
        const isMatch = (pId === sId) ||
          (sNum && p.studentNumber && String(p.studentNumber).trim() === sNum) ||
          (sName && p.studentName && p.studentName.trim().toLocaleLowerCase('tr-TR') === sName);
        if (!isMatch) continue;

        // Sadece Dojo (Davranış/Performans) kayıtlarını değerlendir
        if (!isPerformanceRecordDojo(p, state)) continue;

        // Kaydın haftasını belirle (geçerli hafta kontrolü)
        const recordWeek = p.weekId ? p.weekId : (typeof window.getISOWeek === 'function' ? window.getISOWeek(p.date) : '');
        const normRecord = typeof normalizeWeekId === 'function' ? normalizeWeekId(recordWeek) : recordWeek;
        if (normCurrentWeek && normRecord !== normCurrentWeek && recordWeek !== currentWeek) continue;

        const pt = Number(p.point) || 0;
        weeklyDojoRecordCount++;
        if (pt < 0) {
          hasNegativeDojo = true;
          break;
        }
        weeklyDojoPositiveTotal += pt;
      }

      if (!hasNegativeDojo) {
        qualified.push({
          student,
          weeklyDojoPositiveTotal,
          weeklyDojoRecordCount
        });
      }
    });

    // Bu haftaki Dojo artı puanına göre azalan, eşitlikte okul no / alfabetik sırala
    qualified.sort((a, b) => {
      if (b.weeklyDojoPositiveTotal !== a.weeklyDojoPositiveTotal) {
        return b.weeklyDojoPositiveTotal - a.weeklyDojoPositiveTotal;
      }
      const nA = parseInt(a.student.number, 10);
      const nB = parseInt(b.student.number, 10);
      if (!Number.isNaN(nA) && !Number.isNaN(nB) && nA !== nB) {
        return nA - nB;
      }
      return `${a.student.name || ''} ${a.student.surname || ''}`.localeCompare(
        `${b.student.name || ''} ${b.student.surname || ''}`,
        'tr'
      );
    });

    return {
      rows: qualified,
      totalStudents: activeStudents.length,
      currentWeek,
      weekLabel
    };
  }

  function renderWeeklyNoMinusDojoModalList() {
    const listContainer = document.getElementById('no-minus-dojo-list-container');
    const countBadge = document.getElementById('no-minus-dojo-count-badge');
    const subtitleEl = document.getElementById('no-minus-dojo-week-subtitle');
    const searchInput = document.getElementById('no-minus-dojo-search');
    const branchSelect = document.getElementById('no-minus-dojo-branch-select');
    if (!listContainer) return;

    const branchFilter = (branchSelect && branchSelect.style.display !== 'none') ? branchSelect.value : 'all';
    const { rows, totalStudents, weekLabel } = computeWeeklyNoMinusDojoStudents(branchFilter);
    _lastNoMinusDojoRows = rows;
    _lastNoMinusDojoWeekLabel = weekLabel;

    if (subtitleEl) {
      subtitleEl.textContent = `Geçerli Hafta: ${weekLabel}`;
    }
    if (countBadge) {
      countBadge.textContent = `${rows.length} / ${totalStudents} Öğrenci`;
    }

    const q = searchInput ? searchInput.value.trim().toLocaleLowerCase('tr-TR') : '';
    const filtered = q
      ? rows.filter(r => {
          const full = `${r.student.name || ''} ${r.student.surname || ''} ${r.student.number || ''}`.toLocaleLowerCase('tr-TR');
          return full.includes(q);
        })
      : rows;

    if (filtered.length === 0) {
      listContainer.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted); border: 1px dashed var(--border-color); border-radius: 10px;">
          ${rows.length === 0
            ? 'Bu hafta hiç eksi dojo puanı almamış öğrenci bulunmuyor.'
            : 'Arama kriterine uyan öğrenci bulunamadı.'}
        </div>
      `;
      return;
    }

    listContainer.innerHTML = filtered.map((row, idx) => {
      const s = row.student;
      const fullName = `${s.name || ''} ${s.surname || ''}`.trim();
      const initials = `${(s.name || '')[0] || ''}${(s.surname || '')[0] || ''}`.toUpperCase();
      const avatarHtml = s.photo
        ? `<img src="${s.photo}" alt="" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 2px solid rgba(16, 185, 129, 0.35); flex-shrink: 0;">`
        : `<div style="width: 36px; height: 36px; border-radius: 50%; background: rgba(16, 185, 129, 0.16); color: #059669; font-weight: 800; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">${initials || '?'}</div>`;
      const branchTag = s.branch ? `<span style="font-size: 0.72rem; color: var(--text-muted); margin-left: 0.35rem;">(${s.branch})</span>` : '';
      const dojoScoreText = row.weeklyDojoPositiveTotal > 0 ? `+${row.weeklyDojoPositiveTotal} Dojo` : '0 Dojo';

      return `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.55rem 0.85rem; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 10px;">
          <div style="display: flex; align-items: center; gap: 0.7rem; min-width: 0;">
            <span style="width: 26px; text-align: center; font-weight: 800; font-size: 0.82rem; color: var(--text-muted); flex-shrink: 0;">${idx + 1}.</span>
            ${avatarHtml}
            <div style="min-width: 0;">
              <div style="font-weight: 700; font-size: 0.92rem; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${fullName}${branchTag}</div>
              <div style="font-size: 0.76rem; color: var(--text-muted);">Okul No: ${s.number || '-'}</div>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 0.45rem; flex-shrink: 0;">
            <span style="font-size: 0.78rem; font-weight: 700; color: var(--primary); background: rgba(99, 102, 241, 0.1); padding: 0.25rem 0.6rem; border-radius: 999px;">${dojoScoreText}</span>
            <span style="font-size: 0.76rem; font-weight: 700; color: #059669; background: rgba(16, 185, 129, 0.14); padding: 0.25rem 0.6rem; border-radius: 999px;">0 Eksi</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function openWeeklyNoMinusDojoModal() {
    const modal = document.getElementById('modal-weekly-no-minus-dojo');
    if (!modal) return;

    const searchInput = document.getElementById('no-minus-dojo-search');
    const branchSelect = document.getElementById('no-minus-dojo-branch-select');
    const state = window.stateManager ? window.stateManager.loadState() : null;

    if (searchInput) searchInput.value = '';

    // Ortaokul kademesinde şube seçiciyi doldur
    if (branchSelect && state) {
      if (state.educationLevel !== 'primary') {
        const dashBranch = document.getElementById('dash-select-branch');
        const branches = Array.from(new Set((state.students || []).map(s => s.branch).filter(Boolean))).sort();
        branchSelect.innerHTML = `<option value="all">Tüm Şubeler</option>` + branches.map(b => `<option value="${b}">${b}</option>`).join('');
        branchSelect.value = (dashBranch && dashBranch.value) ? dashBranch.value : 'all';
        branchSelect.style.display = branches.length > 0 ? 'inline-block' : 'none';
      } else {
        branchSelect.style.display = 'none';
      }
    }

    if (!_noMinusDojoModalInitialized) {
      _noMinusDojoModalInitialized = true;
      const closeModal = () => modal.classList.remove('active');
      const btnCloseTop = document.getElementById('btn-close-no-minus-dojo-modal');
      const btnCloseBottom = document.getElementById('btn-footer-close-no-minus-dojo');
      if (btnCloseTop) btnCloseTop.addEventListener('click', closeModal);
      if (btnCloseBottom) btnCloseBottom.addEventListener('click', closeModal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });

      if (searchInput) {
        searchInput.addEventListener('input', renderWeeklyNoMinusDojoModalList);
      }
      if (branchSelect) {
        branchSelect.addEventListener('change', renderWeeklyNoMinusDojoModalList);
      }

      const btnCopy = document.getElementById('btn-copy-no-minus-dojo');
      if (btnCopy) {
        btnCopy.addEventListener('click', async () => {
          const lines = [
            `Haftanın Eksi Dojo Puanı Almayan Öğrencileri (${_lastNoMinusDojoWeekLabel})`,
            `Toplam: ${_lastNoMinusDojoRows.length} Öğrenci`,
            '----------------------------------------',
            ..._lastNoMinusDojoRows.map((r, i) => `${i + 1}. ${r.student.name || ''} ${r.student.surname || ''} (No: ${r.student.number || '-'}) • ${r.weeklyDojoPositiveTotal > 0 ? '+' + r.weeklyDojoPositiveTotal : '0'} Dojo`)
          ];
          const text = lines.join('\n');
          try {
            await navigator.clipboard.writeText(text);
            if (window.showToast) window.showToast('Öğrenci listesi panoya kopyalandı.', 'success');
          } catch (err) {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            if (window.showToast) window.showToast('Öğrenci listesi panoya kopyalandı.', 'success');
          }
        });
      }

      const btnPrint = document.getElementById('btn-print-no-minus-dojo');
      if (btnPrint) {
        btnPrint.addEventListener('click', () => {
          const w = window.open('', '_blank', 'width=820,height=700');
          if (!w) return;
          const rowsHtml = _lastNoMinusDojoRows.map((r, i) => `
            <tr>
              <td style="text-align:center;">${i + 1}</td>
              <td style="text-align:center;">${r.student.number || '-'}</td>
              <td>${(r.student.name || '')} ${(r.student.surname || '')}</td>
              <td style="text-align:center;font-weight:700;color:#059669;">${r.weeklyDojoPositiveTotal > 0 ? '+' + r.weeklyDojoPositiveTotal : '0'}</td>
            </tr>
          `).join('');
          w.document.write(`
            <!DOCTYPE html>
            <html lang="tr"><head><meta charset="utf-8"><title>Haftanın Eksi Dojo Almayan Öğrencileri</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #111827; }
              h2 { margin: 0 0 6px 0; color: #059669; }
              p { margin: 0 0 16px 0; color: #4b5563; font-size: 14px; }
              table { width: 100%; border-collapse: collapse; font-size: 14px; }
              th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
              th { background: #ecfdf5; color: #065f46; }
            </style></head><body>
              <h2>Haftanın Eksi Dojo Puanı Almayan Öğrencileri</h2>
              <p>Geçerli Hafta: ${_lastNoMinusDojoWeekLabel} • Toplam ${_lastNoMinusDojoRows.length} Öğrenci</p>
              <table>
                <thead><tr><th style="width:55px;text-align:center;">Sıra</th><th style="width:90px;text-align:center;">Okul No</th><th>Ad Soyad</th><th style="width:120px;text-align:center;">Haftalık Dojo</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </body></html>
          `);
          w.document.close();
          w.focus();
          setTimeout(() => w.print(), 250);
        });
      }
    }

    renderWeeklyNoMinusDojoModalList();
    modal.classList.add('active');
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  window.openWeeklyNoMinusDojoModal = openWeeklyNoMinusDojoModal;
  window.openDownloadDesktopAppModal = openDownloadDesktopAppModal;
  window.openPardusInstallHelpModal = openPardusInstallHelpModal;
  window.closePardusInstallHelpModal = closePardusInstallHelpModal;
  window.openWinInstallHelpModal = openWinInstallHelpModal;
  window.closeWinInstallHelpModal = closeWinInstallHelpModal;
  window.openMacInstallHelpModal = openMacInstallHelpModal;
  window.closeMacInstallHelpModal = closeMacInstallHelpModal;
  window.copyMacQuarantineCommand = copyMacQuarantineCommand;
  window.openAttendanceModal = openAttendanceModal;
  window.renderAttendanceStudentsList = renderAttendanceStudentsList;
  window.updateFlowContent = updateFlowContent;
  window.setupDashboardTab = setupDashboardTab;
  window.renderDashboard = renderDashboard;
  window.openStudentDetailModal = openStudentDetailModal;
  window.openEditStudentModal = openEditStudentModal;
  window.updateDashboardHeaderLessonInfo = updateDashboardHeaderLessonInfo;
  window.getCurrentLessonInfo = getCurrentLessonInfo;
  window.normalizeLessonName = normalizeLessonName;
  window.isLessonPlanMatch = isLessonPlanMatch;
})();
