(() => {
// DOM Elemanları
const homeworkWeeklyTable = document.getElementById('homework-weekly-table');
const homeworkWeeklyTableBody = document.getElementById('homework-weekly-table-body');
const homeworkWeeklyEmptyState = document.getElementById('homework-weekly-empty-state');
const homeworkSelectWeek = document.getElementById('homework-select-week');
const btnHwPrevWeek = document.getElementById('btn-hw-prev-week');
const btnHwNextWeek = document.getElementById('btn-hw-next-week');
const homeworkActiveWeekDisplay = document.getElementById('homework-active-week-display');

// Modallar ve Formlar (eski modal - sadece düzenleme için korundu)
const modalHomework = document.getElementById('modal-homework');
const formHomework = document.getElementById('form-homework');
const homeworkIdInput = document.getElementById('homework-id');
const homeworkTitleInput = document.getElementById('homework-title-input');
const homeworkDescInput = document.getElementById('homework-desc-input');
const homeworkDueInput = document.getElementById('homework-due-input');
const modalHomeworkTitle = document.getElementById('modal-homework-title');

// Yeni: Ödev Ver Modalı
const modalHwSend = document.getElementById('modal-hw-send');
const formHwSend = document.getElementById('form-hw-send');
const hwSendDateInput = document.getElementById('hw-send-date');
const hwSendDaynameInput = document.getElementById('hw-send-dayname');
const hwSendDefinitionInput = document.getElementById('hw-send-definition-input');
const hwSendSubjectChips = document.getElementById('hw-send-subject-chips');
const hwSendSelectedSubjectsList = document.getElementById('hw-send-selected-subjects-list');
const hwSendTitleInput = document.getElementById('hw-send-title-input');
const hwSendDescInput = document.getElementById('hw-send-desc-input');
const hwSendDueInput = document.getElementById('hw-send-due-input');

let selectedHwSubjectTasks = {}; // { "Türkçe": "Sayfa 42", ... }
const modalHwSendTitle = document.getElementById('modal-hw-send-title');
const hwSendPreview = document.getElementById('hw-send-preview');
const hwSendPreviewText = document.getElementById('hw-send-preview-text');
const btnHwSendSaveOnly = document.getElementById('btn-hw-send-save-only');

// Yeni: Ödev Görüntüle Modalı
const modalHwView = document.getElementById('modal-hw-view');
const modalHwViewTitle = document.getElementById('modal-hw-view-title');
const hwViewTitle = document.getElementById('hw-view-title');
const hwViewDesc = document.getElementById('hw-view-desc');
const hwViewDescWrapper = document.getElementById('hw-view-desc-wrapper');
const hwViewDate = document.getElementById('hw-view-date');
const hwViewPreviewText = document.getElementById('hw-view-preview-text');
const btnHwViewResend = document.getElementById('btn-hw-view-resend');

// Rapor Elemanları
const hwReportStart = document.getElementById('hw-report-start');
const hwReportEnd = document.getElementById('hw-report-end');
const btnGenerateHwReport = document.getElementById('btn-generate-hw-report');
const modalHwReport = document.getElementById('modal-homework-report');
const hwReportPreviewBody = document.getElementById('homework-report-preview-body');
const btnPrintHwReport = document.getElementById('btn-print-homework-report');
const homeworkPrintArea = document.querySelector('.homework-report-print');

let toastCallback = null;
// Görüntüleme modalında tekrar gönder için hafızada tutulan ödev
let _viewingHw = null;
let _viewingDayName = null;

const STATUS_CYCLE = ['none', 'completed', 'incomplete', 'missing', 'excused'];
const WEEKDAYS_TR = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

// Şube ve Eğitim Kademesine Göre Ödev Eşleşme Kontrolü
function isHomeworkMatchingBranch(hw, branchFilter, educationLevel, studentBranch = null) {
  if (!hw) return false;
  if (educationLevel === 'primary') return true;
  const hwBr = String(hw.branch || '').trim();
  if (studentBranch) {
    const stuBr = String(studentBranch).trim();
    if (!hwBr || hwBr === 'all') return true;
    return hwBr === stuBr;
  }
  if (!branchFilter || branchFilter === 'all') return true;
  if (!hwBr || hwBr === 'all') return true;
  return hwBr === String(branchFilter).trim();
}

// -------------------------------------------------------
// Yardımcı: Tarih formatlama
// -------------------------------------------------------
function formatDateStr(dateStr) {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const months = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
    const day = parseInt(parts[2]);
    const month = months[parseInt(parts[1]) - 1];
    const year = parts[0];
    return `${day} ${month} ${year}`;
  }
  return dateStr;
}

// -------------------------------------------------------
// WhatsApp mesajı oluştur
// -------------------------------------------------------
function buildWhatsAppMessage(hw, dayName) {
  const dueFormatted = formatDateStr(hw.dueDate);
  let msg = `*📚 ÖDEV BİLDİRİMİ*\n\n`;
  msg += `*Gün:* ${dayName}\n`;
  if (hw.definition && hw.definition.trim()) {
    msg += `*Tanım:* ${hw.definition.trim()}\n`;
  }
  if (Array.isArray(hw.tasks) && hw.tasks.length > 0) {
    msg += `*Görevler:*\n`;
    hw.tasks.forEach(entry => {
      msg += `▫️ *${entry.subject}:* ${entry.task}\n`;
    });
    if (hw.generalTask && hw.generalTask.trim()) {
      msg += `▫️ *Diğer:* ${hw.generalTask.trim()}\n`;
    }
  } else {
    msg += `*Konu:* ${hw.title}\n`;
  }
  if (hw.description && hw.description.trim()) {
    msg += `*Detay:* ${hw.description.trim()}\n`;
  }
  msg += `*Son Teslim:* ${dueFormatted}\n\n`;
  msg += `_Sınıf Asistanı tarafından oluşturuldu_`;
  return msg;
}

// -------------------------------------------------------
// WhatsApp ile Paylaşım Modalı Aç (Akıllı Tahta / Pardus & Karekod)
// -------------------------------------------------------
function openWhatsAppShareModal(message) {
  const modal = document.getElementById('modal-whatsapp-share');
  if (!modal) return;

  const encoded = encodeURIComponent(message);
  const webUrl = `https://web.whatsapp.com/send?text=${encoded}`;
  const mobileWaUrl = `https://api.whatsapp.com/send?text=${encoded}`;
  const groupLink = stateManager.getWhatsappGroupLink ? stateManager.getWhatsappGroupLink() : '';

  const qrContainer = document.getElementById('wa-share-qrcode');
  if (qrContainer && typeof window.qrcode === 'function') {
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(mobileWaUrl);
      qr.make();
      qrContainer.innerHTML = qr.createSvgTag({ cellSize: 3.8, margin: 2 });
      const svg = qrContainer.querySelector('svg');
      if (svg) {
        svg.style.width = '100%';
        svg.style.height = '100%';
        svg.style.display = 'block';
      }
    } catch (e) {
      console.warn('QR kod oluşturulamadı:', e);
      qrContainer.innerHTML = '<span style="font-size:0.75rem;color:var(--text-secondary);">Karekod oluşturulamadı</span>';
    }
  }

  const btnWeb = document.getElementById('btn-wa-open-web');
  if (btnWeb) {
    btnWeb.onclick = () => {
      window.safeOpenURL(webUrl);
      if (groupLink && groupLink.trim().startsWith('https://chat.whatsapp.com/')) {
        setTimeout(() => window.safeOpenURL(groupLink), 500);
      }
    };
  }

  const btnCopy = document.getElementById('btn-wa-copy-text');
  if (btnCopy) {
    btnCopy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(message);
        if (toastCallback) toastCallback('Ödev mesajı panoya kopyalandı!', 'success');
        else if (window.showToast) window.showToast('Ödev mesajı panoya kopyalandı!', 'success');
      } catch (err) {
        console.error('Kopyalama hatası:', err);
      }
    };
  }

  const btnGroup = document.getElementById('btn-wa-open-group');
  if (btnGroup) {
    btnGroup.onclick = () => {
      if (groupLink && groupLink.trim().startsWith('https://chat.whatsapp.com/')) {
        window.safeOpenURL(groupLink);
      } else {
        const msg = 'Ayarlar > Puan Ayarları bölümünden Sınıf WhatsApp Grup Davet Linkinizi kaydedebilirsiniz.';
        if (toastCallback) toastCallback(msg, 'info');
        else if (window.showToast) window.showToast(msg, 'info');
      }
    };
  }

  const chkAlwaysWeb = document.getElementById('chk-wa-always-web');
  if (chkAlwaysWeb) {
    chkAlwaysWeb.checked = localStorage.getItem('sinif_asistani_wa_always_web') === 'true';
    chkAlwaysWeb.onchange = () => {
      localStorage.setItem('sinif_asistani_wa_always_web', chkAlwaysWeb.checked ? 'true' : 'false');
    };
  }

  modal.classList.add('active');
  if (window.safeCreateIcons) window.safeCreateIcons();
}
window.openWhatsAppShareModal = openWhatsAppShareModal;

// -------------------------------------------------------
// WhatsApp'ta gönder
// -------------------------------------------------------
function sendToWhatsApp(hw, dayName, forceShareModal = false) {
  const message = buildWhatsAppMessage(hw, dayName);
  const encoded = encodeURIComponent(message);

  const groupLink = stateManager.getWhatsappGroupLink ? stateManager.getWhatsappGroupLink() : '';
  const desktopUrl = `whatsapp://send?text=${encoded}`;
  const webUrl = `https://web.whatsapp.com/send?text=${encoded}`;

  // Eğer kullanıcı doğrudan karekod / paylaşım penceresini istediyse
  if (forceShareModal) {
    openWhatsAppShareModal(message);
    return;
  }

  // 1. Linux / Pardus Akıllı Tahta Ortamı (WhatsApp masaüstü uygulaması bulunmadığından)
  if (typeof window.isLinuxPlatform === 'function' && window.isLinuxPlatform()) {
    const alwaysWeb = localStorage.getItem('sinif_asistani_wa_always_web') === 'true';
    if (alwaysWeb) {
      if (toastCallback) toastCallback('Pardus: WhatsApp Web açılıyor...', 'info');
      window.safeOpenURL(webUrl);
      if (groupLink && groupLink.trim().startsWith('https://chat.whatsapp.com/')) {
        setTimeout(() => window.safeOpenURL(groupLink), 500);
      }
    } else {
      // Akıllı tahta için karekod + WhatsApp Web seçim penceresini aç
      openWhatsAppShareModal(message);
    }
    return;
  }

  // 2. macOS / Windows Masaüstü (Tauri) Ortamı
  if (window.__TAURI__) {
    // Grup linki varsa önce onu aç
    if (groupLink && groupLink.trim().startsWith('https://chat.whatsapp.com/')) {
      window.safeOpenURL(groupLink);
    }
    // Masaüstü uygulamasını tetikle, uygulama yoksa webUrl'e yönlendir
    window.safeOpenURL(desktopUrl, webUrl);
    return;
  }

  // 3. Web Tarayıcı Ortamı (macOS / Windows)
  if (groupLink && groupLink.trim().startsWith('https://chat.whatsapp.com/')) {
    window.safeOpenURL(groupLink);
  }

  let didOpenApp = false;
  const onBlur = () => {
    didOpenApp = true;
  };
  window.addEventListener('blur', onBlur);

  // Bilgisayarda yüklü WhatsApp uygulamasını tetiklemeyi dene
  window.location.href = desktopUrl;

  // 1.5 saniye bekleyin, eğer uygulama açılmadıysa (tarayıcı odağı kaybetmediyse) WhatsApp Web'e yönlendir
  setTimeout(() => {
    window.removeEventListener('blur', onBlur);
    if (!didOpenApp) {
      window.safeOpenURL(webUrl);
    }
  }, 1500);
}

// -------------------------------------------------------
// Ders Cepleri (Subject Pockets) Yardımcıları (Ödev Ver Modalı)
// -------------------------------------------------------
function escapeHwHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateHwSendSubjectChipsState() {
  if (!hwSendSubjectChips) return;
  const chips = hwSendSubjectChips.querySelectorAll('.hw-send-sub-chip');
  chips.forEach(chip => {
    const subj = chip.getAttribute('data-subject') || chip.textContent.trim();
    if (selectedHwSubjectTasks[subj] !== undefined) {
      chip.classList.add('active');
    } else {
      chip.classList.remove('active');
    }
  });
}

function renderHwSendSubjectCards(focusSubject = null) {
  if (!hwSendSelectedSubjectsList) return;
  const keys = Object.keys(selectedHwSubjectTasks);

  if (keys.length === 0) {
    hwSendSelectedSubjectsList.innerHTML = '';
    hwSendSelectedSubjectsList.style.display = 'none';
    if (hwSendTitleInput) {
      hwSendTitleInput.placeholder = 'Ders kartlarına tıklayarak görev ekleyin veya doğrudan buraya ödev konusunu yazın...';
    }
    return;
  }

  hwSendSelectedSubjectsList.style.display = 'flex';
  if (hwSendTitleInput) {
    hwSendTitleInput.placeholder = 'Ek açıklama / diğer genel ödev görevi (Opsiyonel)...';
  }

  const TAG_CLASSES = {
    'Türkçe': 'tag-turkce',
    'Matematik': 'tag-matematik',
    'Fen Bilimleri': 'tag-fen',
    'Sosyal Bilgiler': 'tag-sosyal',
    'Hayat Bilgisi': 'tag-hayat',
    'İngilizce': 'tag-ingilizce',
    'Din Kültürü': 'tag-din'
  };

  hwSendSelectedSubjectsList.innerHTML = keys.map(subj => {
    const val = escapeHwHtml(selectedHwSubjectTasks[subj] || '');
    const tagClass = TAG_CLASSES[subj] || '';
    const safeSubj = escapeHwHtml(subj);
    return `
      <div class="hw-send-subject-card" data-subject="${safeSubj}">
        <div class="hw-send-sub-card-header">
          <span class="hw-send-sub-tag ${tagClass}">${safeSubj}</span>
          <button type="button" class="hw-send-sub-del-btn" data-remove-subject="${safeSubj}" title="Dersi kaldır">✕</button>
        </div>
        <input type="text"
               class="hw-send-sub-task-input"
               data-subject-input="${safeSubj}"
               placeholder="${safeSubj} ödev konusu / sayfalar (Örn: Sayfa 42-43)..."
               value="${val}" />
      </div>
    `;
  }).join('');

  hwSendSelectedSubjectsList.querySelectorAll('.hw-send-sub-del-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const subj = btn.getAttribute('data-remove-subject');
      if (subj && selectedHwSubjectTasks[subj] !== undefined) {
        delete selectedHwSubjectTasks[subj];
        updateHwSendSubjectChipsState();
        renderHwSendSubjectCards();
        updateSendPreview();
      }
    });
  });

  hwSendSelectedSubjectsList.querySelectorAll('.hw-send-sub-task-input').forEach(inp => {
    inp.addEventListener('input', () => {
      const subj = inp.getAttribute('data-subject-input');
      if (subj) {
        selectedHwSubjectTasks[subj] = inp.value;
        updateSendPreview();
      }
    });
  });

  if (focusSubject) {
    setTimeout(() => {
      const targetInp = hwSendSelectedSubjectsList.querySelector(`[data-subject-input="${CSS.escape(focusSubject)}"]`);
      if (targetInp) targetInp.focus();
    }, 30);
  }
}

function toggleHwSendSubject(subjName) {
  const isAlreadySelected = selectedHwSubjectTasks[subjName] !== undefined;
  if (isAlreadySelected) {
    delete selectedHwSubjectTasks[subjName];
  } else {
    selectedHwSubjectTasks[subjName] = '';
  }
  updateHwSendSubjectChipsState();
  renderHwSendSubjectCards(isAlreadySelected ? null : subjName);
  updateSendPreview();
}

function collectHwSendData() {
  const definition = hwSendDefinitionInput ? hwSendDefinitionInput.value.trim() : '';
  const generalTask = hwSendTitleInput ? hwSendTitleInput.value.trim() : '';
  const desc = hwSendDescInput ? hwSendDescInput.value.trim() : '';
  const dueRaw = hwSendDueInput ? hwSendDueInput.value : '';
  const due = window.toISODate ? window.toISODate(dueRaw) : dueRaw;

  const subjectEntries = [];
  for (const [subj, taskText] of Object.entries(selectedHwSubjectTasks)) {
    const cleanTask = String(taskText || '').trim();
    subjectEntries.push({
      subject: subj,
      task: cleanTask || 'Ödev verildi'
    });
  }

  const taskSummaryParts = subjectEntries.map(e => `${e.subject}: ${e.task}`);
  if (generalTask) taskSummaryParts.push(generalTask);
  const tasksSummary = taskSummaryParts.join(' • ');

  let fullTitle = '';
  if (definition && tasksSummary) fullTitle = `${definition}: ${tasksSummary}`;
  else if (definition) fullTitle = definition;
  else fullTitle = tasksSummary;

  return { definition, generalTask, subjectEntries, fullTitle, desc, due };
}

// -------------------------------------------------------
// Önizleme güncelle (Ödev Ver Modalı)
// -------------------------------------------------------
function updateSendPreview() {
  const { definition, generalTask, subjectEntries, fullTitle, desc, due } = collectHwSendData();
  const dayName = hwSendDaynameInput ? hwSendDaynameInput.value : '';

  if ((subjectEntries.length === 0 && !generalTask && !definition) || !due) {
    if (hwSendPreview) hwSendPreview.style.display = 'none';
    return;
  }

  const fakeHw = {
    title: fullTitle,
    definition,
    tasks: subjectEntries,
    generalTask,
    description: desc,
    dueDate: due
  };
  const msg = buildWhatsAppMessage(fakeHw, dayName);
  if (hwSendPreviewText) hwSendPreviewText.textContent = msg;
  if (hwSendPreview) hwSendPreview.style.display = 'block';
}

// -------------------------------------------------------
// Ödev Ver Modalı Aç
// -------------------------------------------------------
function openSendHomeworkModal(dateStr, dayName) {
  if (!modalHwSend) return;

  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';
  const existingHw = (state.homeworks || []).find(h =>
    h && h.dueDate === dateStr &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  selectedHwSubjectTasks = {};
  if (existingHw && Array.isArray(existingHw.tasks) && existingHw.tasks.length > 0) {
    existingHw.tasks.forEach(entry => {
      if (entry && entry.subject) {
        selectedHwSubjectTasks[entry.subject] = entry.task === 'Ödev verildi' ? '' : (entry.task || '');
      }
    });
  }

  if (modalHwSendTitle) modalHwSendTitle.textContent = `${dayName} — Ödev Ver`;
  if (hwSendDateInput) hwSendDateInput.value = dateStr;
  if (hwSendDaynameInput) hwSendDaynameInput.value = dayName;
  if (hwSendDefinitionInput) hwSendDefinitionInput.value = (existingHw && existingHw.definition) ? existingHw.definition : '';
  if (hwSendTitleInput) {
    hwSendTitleInput.value = (existingHw && (!Array.isArray(existingHw.tasks) || existingHw.tasks.length === 0))
      ? (existingHw.title || '')
      : '';
  }
  if (hwSendDescInput) hwSendDescInput.value = (existingHw && existingHw.description) ? existingHw.description : '';
  if (hwSendDueInput) hwSendDueInput.value = dateStr;

  updateHwSendSubjectChipsState();
  renderHwSendSubjectCards();
  updateSendPreview();

  modalHwSend.classList.add('active');

  if (hwSendSubjectChips && !hwSendSubjectChips.dataset.bound) {
    hwSendSubjectChips.dataset.bound = '1';
    hwSendSubjectChips.querySelectorAll('.hw-send-sub-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const subj = chip.getAttribute('data-subject') || chip.textContent.trim();
        toggleHwSendSubject(subj);
      });
    });
  }

  if (hwSendDefinitionInput) hwSendDefinitionInput.oninput = updateSendPreview;
  if (hwSendTitleInput) hwSendTitleInput.oninput = updateSendPreview;
  if (hwSendDescInput) hwSendDescInput.oninput = updateSendPreview;
  if (hwSendDueInput) hwSendDueInput.onchange = updateSendPreview;
}

// -------------------------------------------------------
// Ödev kaydet (WhatsApp olmadan ya da WhatsApp ile)
// -------------------------------------------------------
function saveHomeworkFromSendModal(sendToWA) {
  const dateStr = hwSendDateInput ? hwSendDateInput.value : '';
  const dayName = hwSendDaynameInput ? hwSendDaynameInput.value : '';
  const { definition, generalTask, subjectEntries, fullTitle, desc, due } = collectHwSendData();

  if ((subjectEntries.length === 0 && !generalTask && !definition) || !due) {
    if (toastCallback) toastCallback('Lütfen en az bir ders seçin veya ödev konusunu ve teslim tarihini girin.', 'warning');
    return;
  }

  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  // Aynı tarihe ait ödev zaten var mı kontrol et
  let hw = state.homeworks.find(h =>
    h.dueDate === dateStr &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  if (hw) {
    // Güncelle
    stateManager.updateHomework(hw.id, {
      title: fullTitle,
      definition,
      tasks: subjectEntries,
      description: desc,
      dueDate: due
    });
    hw = { ...hw, title: fullTitle, definition, tasks: subjectEntries, description: desc, dueDate: due };
  } else {
    // Yeni oluştur
    hw = stateManager.addHomework({
      title: fullTitle,
      definition,
      tasks: subjectEntries,
      description: desc,
      dueDate: due,
      branch: (state.educationLevel === 'middle' && branchFilter !== 'all') ? branchFilter : ''
    });
  }

  if (modalHwSend) modalHwSend.classList.remove('active');
  renderHomeworkMatrix();
  const event = new CustomEvent('stateChanged');
  document.dispatchEvent(event);

  // Masaüstünden verilen ödevi el terminaline canlı olarak ilet
  if (window.CloudSync && typeof window.CloudSync.pushLiveHomework === 'function') {
    window.CloudSync.pushLiveHomework(due, hw.branch || '', hw.title, hw.status || {}, {
      description: hw.description || '',
      definition: hw.definition || '',
      tasks: Array.isArray(hw.tasks) ? hw.tasks : []
    });
  }

  if (sendToWA) {
    sendToWhatsApp(hw, dayName);
    if (toastCallback) toastCallback('Ödev kaydedildi! WhatsApp açılıyor...', 'success');
  } else {
    if (toastCallback) toastCallback('Ödev başarıyla kaydedildi ve terminale iletildi.', 'success');
  }
}

// -------------------------------------------------------
// Ödev Görüntüle Modalı Aç
// -------------------------------------------------------
function openViewHomeworkModal(hw, dayName) {
  if (!modalHwView) return;
  _viewingHw = hw;
  _viewingDayName = dayName;

  if (modalHwViewTitle) modalHwViewTitle.textContent = `${dayName} — Ödev Detayı`;
  if (hwViewTitle) hwViewTitle.textContent = hw.title;

  if (hwViewDescWrapper && hwViewDesc) {
    if (hw.description && hw.description.trim()) {
      hwViewDesc.textContent = hw.description;
      hwViewDescWrapper.style.display = 'block';
    } else {
      hwViewDescWrapper.style.display = 'none';
    }
  }

  if (hwViewDate) hwViewDate.textContent = formatDateStr(hw.dueDate);

  const msg = buildWhatsAppMessage(hw, dayName);
  if (hwViewPreviewText) hwViewPreviewText.textContent = msg;

  modalHwView.classList.add('active');
}

// -------------------------------------------------------
// ISO Hafta Kodunu Alma
// -------------------------------------------------------
function getISOWeekString(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  const weekStr = weekNo < 10 ? '0' + weekNo : weekNo;
  return `${d.getUTCFullYear()}-W${weekStr}`;
}

function getCurrentISOWeekString() {
  const today = new Date();
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  const weekStr = weekNo < 10 ? '0' + weekNo : weekNo;
  return `${d.getUTCFullYear()}-W${weekStr}`;
}

function getDayInWeek(year, week, dayIndex) {
  const jan4 = new Date(year, 0, 4);
  const dayOfJan4 = jan4.getDay() || 7;
  const week1Start = new Date(jan4.getTime());
  week1Start.setDate(jan4.getDate() - dayOfJan4 + 1);

  const targetDay = new Date(week1Start.getTime());
  targetDay.setDate(week1Start.getDate() + (week - 1) * 7 + (dayIndex - 1));
  return targetDay;
}

function getWeekDates(weekStr) {
  const parts = weekStr.split('-W');
  if (parts.length !== 2) return [];
  const year = parseInt(parts[0]);
  const week = parseInt(parts[1]);

  const dates = [];
  for (let i = 1; i <= 5; i++) {
    const date = getDayInWeek(year, week, i);
    const dateStr = window.formatLocalDate(date);
    dates.push({
      dayName: WEEKDAYS_TR[i - 1],
      dateStr: dateStr,
      dayIndex: i
    });
  }
  return dates;
}

// -------------------------------------------------------
// Setup
// -------------------------------------------------------
function setupHomeworkTab(showToast) {
  toastCallback = showToast;

  // Eski Modal Kapatma
  document.querySelectorAll('#modal-homework .close-btn, #modal-homework .close-btn-action').forEach(btn => {
    btn.addEventListener('click', () => {
      modalHomework.classList.remove('active');
      homeworkDueInput.removeAttribute('readonly');
    });
  });

  // Rapor Modalı Kapatma
  document.querySelectorAll('#modal-homework-report .close-btn, #modal-homework-report .close-btn-action').forEach(btn => {
    btn.addEventListener('click', () => {
      modalHwReport.classList.remove('active');
    });
  });

  // Ödev Ver Modalı Kapatma
  if (modalHwSend) {
    document.querySelectorAll('#modal-hw-send .close-btn, #modal-hw-send .close-btn-action').forEach(btn => {
      btn.addEventListener('click', () => {
        modalHwSend.classList.remove('active');
      });
    });
  }

  // Ödev Görüntüle Modalı Kapatma
  if (modalHwView) {
    document.querySelectorAll('#modal-hw-view .close-btn, #modal-hw-view .close-btn-action').forEach(btn => {
      btn.addEventListener('click', () => {
        modalHwView.classList.remove('active');
      });
    });
  }

  // Akıllı Tahta / WhatsApp Paylaşım Modalı Kapatma
  const modalWaShare = document.getElementById('modal-whatsapp-share');
  if (modalWaShare) {
    document.querySelectorAll('#modal-whatsapp-share .close-btn, #modal-whatsapp-share .close-btn-action').forEach(btn => {
      btn.addEventListener('click', () => {
        modalWaShare.classList.remove('active');
      });
    });
  }

  // Sadece Kaydet butonu
  if (btnHwSendSaveOnly) {
    btnHwSendSaveOnly.addEventListener('click', () => {
      saveHomeworkFromSendModal(false);
    });
  }

  // Karekod ile Paylaş butonu (Ödev Ver modalından)
  const btnHwSendQr = document.getElementById('btn-hw-send-qr');
  if (btnHwSendQr) {
    btnHwSendQr.addEventListener('click', () => {
      const title = hwSendTitleInput ? hwSendTitleInput.value.trim() : '';
      const desc = hwSendDescInput ? hwSendDescInput.value.trim() : '';
      const dueRaw = hwSendDueInput ? hwSendDueInput.value : '';
      const due = window.toISODate ? window.toISODate(dueRaw) : dueRaw;
      const dayName = hwSendDaynameInput ? hwSendDaynameInput.value : '';

      if (!title || !due) {
        if (toastCallback) toastCallback('Lütfen önce ödev konusu ve son teslim tarihini girin.', 'warning');
        return;
      }
      saveHomeworkFromSendModal(false);
      const fakeHw = { title, description: desc, dueDate: due };
      const msg = buildWhatsAppMessage(fakeHw, dayName);
      openWhatsAppShareModal(msg);
    });
  }

  // WhatsApp'ta Gönder (form submit)
  if (formHwSend) {
    formHwSend.addEventListener('submit', (e) => {
      e.preventDefault();
      saveHomeworkFromSendModal(true);
    });
  }

  // Görüntüle modalından tekrar gönder
  if (btnHwViewResend) {
    btnHwViewResend.addEventListener('click', () => {
      if (_viewingHw && _viewingDayName) {
        sendToWhatsApp(_viewingHw, _viewingDayName);
      }
    });
  }

  // Görüntüle modalından Karekod ile paylaş
  const btnHwViewQr = document.getElementById('btn-hw-view-qr');
  if (btnHwViewQr) {
    btnHwViewQr.addEventListener('click', () => {
      if (_viewingHw && _viewingDayName) {
        const msg = buildWhatsAppMessage(_viewingHw, _viewingDayName);
        openWhatsAppShareModal(msg);
      }
    });
  }

  // WhatsApp Ayarları — link kaydet (Puan Ayarları form submit ile birlikte çalışır)
  const whatsappInput = document.getElementById('config-whatsapp-group-link');
  const testBtn = document.getElementById('btn-test-whatsapp-link');

  if (whatsappInput && stateManager.getWhatsappGroupLink) {
    // Mevcut değeri yükle
    whatsappInput.value = stateManager.getWhatsappGroupLink();

    // Değişince kaydet
    whatsappInput.addEventListener('change', () => {
      if (stateManager.setWhatsappGroupLink) {
        stateManager.setWhatsappGroupLink(whatsappInput.value.trim());
      }
    });
    whatsappInput.addEventListener('blur', () => {
      if (stateManager.setWhatsappGroupLink) {
        stateManager.setWhatsappGroupLink(whatsappInput.value.trim());
      }
    });
  }

  if (testBtn && whatsappInput) {
    testBtn.addEventListener('click', () => {
      const link = whatsappInput.value.trim();
      if (!link) {
        if (toastCallback) toastCallback('Lütfen önce bir grup linki girin.', 'warning');
        return;
      }
      window.safeOpenURL(link);
    });
  }

  // Hafta seçici başlangıç değeri
  if (homeworkSelectWeek) {
    homeworkSelectWeek.value = stateManager.getSelectedWeek();
  }

  // Rapor Oluştur
  btnGenerateHwReport.addEventListener('click', () => {
    const startVal = hwReportStart.value;
    const endVal = hwReportEnd.value;

    if (!startVal || !endVal) {
      if (toastCallback) toastCallback('Lütfen başlangıç ve bitiş tarihlerini seçin!', 'warning');
      return;
    }

    const startIso = window.toISODate ? window.toISODate(startVal) : startVal;
    const endIso = window.toISODate ? window.toISODate(endVal) : endVal;

    if (startIso > endIso) {
      if (toastCallback) toastCallback('Başlangıç tarihi bitiş tarihinden sonra olamaz!', 'warning');
      return;
    }

    const state = stateManager.loadState();
    const selectBranch = document.getElementById('homework-select-branch');
    const branchFilter = selectBranch ? selectBranch.value : 'all';

    const filteredHws = state.homeworks.filter(hw => {
      const matchDate = hw.dueDate >= startIso && hw.dueDate <= endIso;
      const matchBranch = isHomeworkMatchingBranch(hw, branchFilter, state.educationLevel);
      return matchDate && matchBranch;
    });

    if (filteredHws.length === 0) {
      if (toastCallback) toastCallback('Seçilen tarih aralığında tanımlı ödev bulunamadı.', 'warning');
      return;
    }

    const activeStudents = state.students.filter(student => {
      return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
    });

    const studentsStats = activeStudents.map(std => {
      let completed = 0;
      let incomplete = 0;
      let missing = 0;
      let excused = 0;

      filteredHws.forEach(hw => {
        const status = hw.status ? hw.status[std.id] : undefined;
        if (status === 'completed') completed++;
        else if (status === 'incomplete') incomplete++;
        else if (status === 'excused') excused++;
        else missing++;
      });

      const expected = filteredHws.length - excused;
      const successRate = expected > 0 ? Math.round((completed / expected) * 100) : 0;

      return { ...std, completed, incomplete, missing, excused, expected, successRate };
    });

    studentsStats.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

    const formatDate = (dateStr) => {
      const parts = dateStr.split('-');
      if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
      return dateStr;
    };

    const formattedStart = formatDate(startVal);
    const formattedEnd = formatDate(endVal);
    const todayStr = new Date().toLocaleDateString('tr-TR');

    const reportHTML = studentsStats.map((std, index) => {
      const initials = `${std.name ? std.name[0] : ''}${std.surname ? std.surname[0] : ''}`.toUpperCase();
      const avatarHtml = std.photo
        ? `<img src="${std.photo}" style="width: 70px; height: 70px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary); box-shadow: var(--shadow-sm);">`
        : `<div class="student-avatar" style="width: 70px; height: 70px; border-radius: 50%; font-size: 1.6rem; display: flex; align-items: center; justify-content: center; background: var(--primary-light); color: var(--primary); font-weight: 700; border: 2px solid var(--primary);">${initials}</div>`;

      return `
        <div class="student-hw-report-card" style="page-break-after: ${index === studentsStats.length - 1 ? 'avoid' : 'always'}; border: 1px solid var(--border-color); border-radius: var(--radius-lg); padding: 1.75rem; margin-bottom: 2rem; background: var(--bg-secondary); box-shadow: var(--shadow-md); position: relative;">
          <!-- Header with Student Info and Photo -->
          <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid var(--primary); padding-bottom: 1.25rem; margin-bottom: 1.25rem; flex-wrap: wrap; gap: 1rem;">
            <div style="display: flex; align-items: center; gap: 1.25rem;">
              ${avatarHtml}
              <div>
                <h2 style="color: var(--text-primary); font-size: 1.4rem; font-weight: 700; margin: 0;">${std.name} ${std.surname}</h2>
                <p style="color: var(--text-muted); font-size: 0.9rem; margin: 2px 0 0 0;">
                  Okul No: <strong>${std.number}</strong> | Şube: <strong>${std.branch || '-'}</strong>
                </p>
              </div>
            </div>
            <div style="text-align: right; min-width: 200px;">
              <h3 style="color: var(--primary); font-size: 1.15rem; font-weight: 700; margin: 0; display: flex; align-items: center; justify-content: flex-end; gap: 0.25rem;">
                <i data-lucide="clipboard-check" style="width: 18px; height: 18px;"></i>
                Ödev Takip Raporu
              </h3>
              <p style="color: var(--text-muted); font-size: 0.8rem; margin: 4px 0 0 0;">
                Dönem: <strong>${formattedStart}</strong> - <strong>${formattedEnd}</strong>
              </p>
            </div>
          </div>

          <!-- Stats Grid -->
          <div style="display: grid; grid-template-columns: repeat(6, 1fr); gap: 0.75rem; margin-bottom: 1.25rem;">
            <div class="glass-card" style="padding: 0.5rem; border-radius: 8px; text-align: center; background: rgba(0,0,0,0.02); border: 1px solid var(--border-color); transform: none !important; box-shadow: none !important;">
              <span style="font-size: 0.7rem; color: var(--text-secondary); display: block; margin-bottom: 0.25rem;">Toplam Ödev</span>
              <strong style="font-size: 1.15rem; color: var(--text-primary);">${filteredHws.length}</strong>
            </div>
            <div class="glass-card" style="padding: 0.5rem; border-radius: 8px; text-align: center; background: rgba(16, 185, 129, 0.05); border: 1px solid var(--border-color); transform: none !important; box-shadow: none !important;">
              <span style="font-size: 0.7rem; color: var(--success); display: block; margin-bottom: 0.25rem;">Yapıldı</span>
              <strong style="font-size: 1.15rem; color: var(--success);">${std.completed}</strong>
            </div>
            <div class="glass-card" style="padding: 0.5rem; border-radius: 8px; text-align: center; background: rgba(245, 158, 11, 0.05); border: 1px solid var(--border-color); transform: none !important; box-shadow: none !important;">
              <span style="font-size: 0.7rem; color: var(--warning); display: block; margin-bottom: 0.25rem;">Eksik</span>
              <strong style="font-size: 1.15rem; color: var(--warning);">${std.incomplete}</strong>
            </div>
            <div class="glass-card" style="padding: 0.5rem; border-radius: 8px; text-align: center; background: rgba(244, 63, 94, 0.05); border: 1px solid var(--border-color); transform: none !important; box-shadow: none !important;">
              <span style="font-size: 0.7rem; color: var(--danger); display: block; margin-bottom: 0.25rem;">Yapılmadı</span>
              <strong style="font-size: 1.15rem; color: var(--danger);">${std.missing}</strong>
            </div>
            <div class="glass-card" style="padding: 0.5rem; border-radius: 8px; text-align: center; background: rgba(6, 182, 212, 0.05); border: 1px solid var(--border-color); transform: none !important; box-shadow: none !important;">
              <span style="font-size: 0.7rem; color: var(--info); display: block; margin-bottom: 0.25rem;">Muaf</span>
              <strong style="font-size: 1.15rem; color: var(--info);">${std.excused}</strong>
            </div>
            <div class="glass-card" style="padding: 0.5rem; border-radius: 8px; text-align: center; background: var(--primary-light); border: 1px solid var(--border-color); transform: none !important; box-shadow: none !important;">
              <span style="font-size: 0.7rem; color: var(--primary); display: block; margin-bottom: 0.25rem; font-weight: 600;">Başarı</span>
              <strong style="font-size: 1.15rem; color: var(--primary);">%${std.successRate}</strong>
            </div>
          </div>

          <!-- Detailed Homework List -->
          <div class="hw-list-section">
            <h4 style="font-size: 0.95rem; font-weight: 700; color: var(--text-primary); margin-bottom: 0.5rem; border-left: 3px solid var(--primary); padding-left: 0.5rem; display: flex; align-items: center; gap: 0.25rem;">
              <i data-lucide="list-todo" style="width: 14px; height: 14px;"></i>
              Ödev Başarı Detayları
            </h4>
            <div class="table-wrapper">
              <table class="table" style="font-size: 0.8rem; width: 100%;">
                <thead>
                  <tr>
                    <th>Ödev Başlığı</th>
                    <th>Açıklama</th>
                    <th style="width: 20%; text-align: center;">Teslim Tarihi</th>
                    <th style="width: 20%; text-align: center;">Durum</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredHws.map(hw => {
                    const status = hw.status ? hw.status[std.id] : undefined;
                    let statusText = 'Yapılmadı';
                    let badgeClass = 'missing';
                    if (status === 'completed') {
                      statusText = 'Yapıldı';
                      badgeClass = 'completed';
                    } else if (status === 'incomplete') {
                      statusText = 'Eksik';
                      badgeClass = 'incomplete';
                    } else if (status === 'excused') {
                      statusText = 'Muaf';
                      badgeClass = 'info';
                    }
                    return `
                      <tr>
                        <td><strong>${hw.title}</strong></td>
                        <td style="color: var(--text-secondary); font-style: italic;">${hw.description || '-'}</td>
                        <td style="text-align: center;">${formatDate(hw.dueDate)}</td>
                        <td style="text-align: center;">
                          <span class="status-badge ${badgeClass}" style="font-weight: 700; padding: 0.15rem 0.4rem; border-radius: 4px; font-size: 0.7rem;">
                            ${statusText}
                          </span>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }).join('');

    hwReportPreviewBody.innerHTML = reportHTML;
    if (homeworkPrintArea) homeworkPrintArea.innerHTML = reportHTML;
    window.safeCreateIcons();
    modalHwReport.classList.add('active');
  });

  // Yazdır Butonu
  btnPrintHwReport.addEventListener('click', () => {
    document.body.classList.add('print-homework');
    window.print();
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('print-homework');
    }, { once: true });
    setTimeout(() => {
      document.body.classList.remove('print-homework');
    }, 500);
  });

  // Eski Form: Düzenleme submit (sadece geriye dönük uyumluluk için)
  formHomework.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = homeworkIdInput.value;
    const hwData = {
      title: homeworkTitleInput.value.trim(),
      description: homeworkDescInput.value.trim(),
      dueDate: window.toISODate ? window.toISODate(homeworkDueInput.value) : homeworkDueInput.value
    };

    if (id) {
      stateManager.updateHomework(id, hwData);
      if (toastCallback) toastCallback('Ödev ayrıntıları güncellendi.', 'success');
    }

    modalHomework.classList.remove('active');
    homeworkDueInput.removeAttribute('readonly');
    renderHomeworkMatrix();

    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
  });

  // Kayıtlı görünüm modunu (Haftalık / Günlük) başlat
  if (typeof setHomeworkViewMode === 'function') {
    setHomeworkViewMode(currentHomeworkViewMode);
  }
}

// -------------------------------------------------------
// Ana Çizelge Render
// -------------------------------------------------------
function renderHomeworkMatrix() {
  const state = stateManager.loadState();

  homeworkWeeklyTableBody.innerHTML = '';
  const thead = homeworkWeeklyTable.querySelector('thead');
  if (thead) thead.innerHTML = '';

  const selectedWeek = stateManager.getSelectedWeek();
  if (homeworkActiveWeekDisplay) {
    homeworkActiveWeekDisplay.textContent = window.formatWeekTR(selectedWeek);
  }
  if (homeworkSelectWeek) {
    homeworkSelectWeek.value = selectedWeek;
  }
  if (!selectedWeek) {
    homeworkWeeklyEmptyState.style.display = 'block';
    homeworkWeeklyTable.style.display = 'none';
    return;
  }

  const holidayInfo = typeof window.getHolidayInfo === 'function' ? window.getHolidayInfo(selectedWeek) : null;
  if (holidayInfo) {
    homeworkWeeklyTable.style.display = 'none';
    homeworkWeeklyEmptyState.style.display = 'block';
    homeworkWeeklyEmptyState.innerHTML = `
      <div style="padding: 2.5rem 1.5rem; text-align: center;">
        <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">🏖️</div>
        <h3 style="color: #f59e0b; font-size: 1.2rem; font-weight: 800; margin-bottom: 0.5rem;">${holidayInfo.label} (${holidayInfo.dateRange})</h3>
        <p style="color: var(--text-secondary); font-size: 0.9rem; max-width: 480px; margin: 0 auto;">
          Seçili hafta resmi ara tatil haftası olduğu için ödev veri girişine kapalıdır.
        </p>
      </div>
    `;
    return;
  }

  const weekDates = getWeekDates(selectedWeek);
  if (weekDates.length === 0) {
    homeworkWeeklyEmptyState.style.display = 'block';
    homeworkWeeklyTable.style.display = 'none';
    return;
  }

  homeworkWeeklyEmptyState.style.display = 'none';
  homeworkWeeklyTable.style.display = 'table';

  // 1. Tablo Başlığı
  const headerRow = document.createElement('tr');

  const thNo = document.createElement('th');
  thNo.className = 'th-no';
  thNo.textContent = 'No';
  thNo.style.width = '50px';
  thNo.style.textAlign = 'center';
  headerRow.appendChild(thNo);

  const thName = document.createElement('th');
  thName.className = 'th-name';
  thName.textContent = 'Öğrenci Adı Soyadı';
  thName.style.minWidth = '180px';
  headerRow.appendChild(thName);

  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  weekDates.forEach(day => {
    const hw = state.homeworks.find(h =>
      h.dueDate === day.dateStr &&
      isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
    );

    const parts = day.dateStr.split('-');
    const formattedDate = parts.length === 3 ? `${parts[2]}.${parts[1]}` : day.dateStr;

    const defaultTitles = ['Pazartesi Ödevi', 'Salı Ödevi', 'Çarşamba Ödevi', 'Perşembe Ödevi', 'Cuma Ödevi'];
    let subTitle = '';
    if (hw && hw.title && !defaultTitles.includes(hw.title)) {
      subTitle = hw.title;
    }

    const thDay = document.createElement('th');
    thDay.className = 'th-day';
    thDay.style.padding = '0.5rem 0.25rem';
    thDay.style.width = '13%';
    thDay.style.maxWidth = '160px';
    thDay.style.overflow = 'hidden';
    thDay.style.verticalAlign = 'top';

    const dayCard = document.createElement('div');
    dayCard.className = 'hw-day-card';

    if (hw) {
      // Ödev VAR → Görüntüle + Sil butonları
      const fullTooltip = `${hw.title || ''}${hw.description ? ' • ' + hw.description : ''}`;
      dayCard.innerHTML = `
        <div class="hw-day-name">${day.dayName}</div>
        <div class="hw-day-date">${formattedDate}</div>
        ${subTitle ? `<div class="hw-day-subtitle" title="${fullTooltip}">${subTitle}</div>` : ''}
        <div class="hw-col-actions" style="margin-top: 0.4rem; display: flex; justify-content: center; gap: 0.25rem;">
          <button class="action-btn-sm hw-view-btn" title="Verilen Ödevi Görüntüle / WhatsApp'ta Paylaş" style="background: rgba(99,102,241,0.15); color: var(--primary); border: 1px solid rgba(99,102,241,0.3);">
            <i data-lucide="eye" style="width: 12px; height: 12px;"></i>
          </button>
          <button class="action-btn-sm delete-hw-btn delete" title="Ödevi Sil / Sıfırla">
            <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i>
          </button>
        </div>
      `;

      dayCard.querySelector('.hw-view-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        openViewHomeworkModal(hw, day.dayName);
      });

      dayCard.querySelector('.delete-hw-btn').addEventListener('click', async (e) => {
        e.stopPropagation();
        const msg = `"${day.dayName} (${formattedDate})" gününe ait ödev başlığını ve bu güne girilmiş tüm öğrenci puanlarını sıfırlamak istediğinize emin misiniz?`;
        const ok = typeof window.confirmAsync === 'function' ? await window.confirmAsync(msg) : confirm(msg);
        if (ok) {
          stateManager.deleteHomework(hw.id);
          const event = new CustomEvent('stateChanged');
          document.dispatchEvent(event);
        }
      });

    } else {
      // Ödev YOK → Ödev Ver butonu
      dayCard.innerHTML = `
        <div class="hw-day-name">${day.dayName}</div>
        <div class="hw-day-date">${formattedDate}</div>
        <div class="hw-col-actions" style="margin-top: 0.5rem; display: flex; justify-content: center;">
          <button class="action-btn-sm hw-send-btn" title="Bu güne ödev ver ve WhatsApp'a gönder" style="background: rgba(37,211,102,0.15); color: #1a9e4f; border: 1px solid rgba(37,211,102,0.35); display: flex; align-items: center; gap: 0.25rem; padding: 0.25rem 0.5rem; font-size: 0.7rem; font-weight: 600; white-space: nowrap;">
            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="#1a9e4f"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
            Ödev Ver
          </button>
        </div>
      `;

      dayCard.querySelector('.hw-send-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        openSendHomeworkModal(day.dateStr, day.dayName);
      });
    }

    thDay.appendChild(dayCard);
    headerRow.appendChild(thDay);
  });

  const thTotal = document.createElement('th');
  thTotal.className = 'th-total';
  thTotal.textContent = 'Puan';
  thTotal.style.width = '70px';
  thTotal.style.textAlign = 'center';
  headerRow.appendChild(thTotal);

  if (thead) thead.appendChild(headerRow);

  const activeStudents = state.students.filter(student => {
    return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
  });

  // 2. Öğrenci Satırları
  if (activeStudents.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td colspan="${3 + weekDates.length}" style="text-align: center; color: var(--text-muted); padding: 2rem;">
        Sınıfta kayıtlı öğrenci yok.
      </td>
    `;
    homeworkWeeklyTableBody.appendChild(row);
  } else {
    const sortedStudents = [...activeStudents].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    const settings = stateManager.getHomeworkSettings();

    sortedStudents.forEach(std => {
      const row = document.createElement('tr');
      const isAbsentToday = stateManager.isStudentAbsent(std.id);
      if (isAbsentToday) {
        row.classList.add('absent-row');
      }

      const tdNo = document.createElement('td');
      tdNo.className = 'td-no';
      tdNo.style.fontWeight = '600';
      tdNo.style.textAlign = 'center';
      tdNo.textContent = std.number;
      row.appendChild(tdNo);

      const tdName = document.createElement('td');
      tdName.className = 'td-name';
      tdName.innerHTML = `<span class="homework-weekly-student-name">${std.name} ${std.surname}</span>`;
      tdName.querySelector('.homework-weekly-student-name').addEventListener('click', () => {
        if (window.openStudentDetailModal) window.openStudentDetailModal(std.id);
      });
      row.appendChild(tdName);

      let weeklyScoreSum = 0;

      const dayData = weekDates.map(day => {
        const matchingHws = state.homeworks.filter(h =>
          h.dueDate === day.dateStr &&
          isHomeworkMatchingBranch(h, branchFilter, state.educationLevel, std.branch)
        );
        const hw = matchingHws.find(h => h.status && (h.status[std.id] || h.status[String(std.id)])) ||
                   matchingHws.find(h => std.branch && String(h.branch || '').trim() === String(std.branch).trim()) ||
                   matchingHws[0] ||
                   null;
        const currentStatus = (hw && hw.status && (hw.status[std.id] || hw.status[String(std.id)])) || 'none';

        let badgeText = '-';
        let pointText = '';

        if (currentStatus === 'completed') {
          badgeText = 'Tam';
          pointText = settings.completed >= 0 ? `+${settings.completed}` : settings.completed;
          weeklyScoreSum += settings.completed;
        } else if (currentStatus === 'incomplete') {
          badgeText = 'Yarım';
          pointText = settings.incomplete >= 0 ? `+${settings.incomplete}` : settings.incomplete;
          weeklyScoreSum += settings.incomplete;
        } else if (currentStatus === 'missing') {
          badgeText = 'Yapmadı';
          pointText = settings.missing >= 0 ? `+${settings.missing}` : settings.missing;
          weeklyScoreSum += settings.missing;
        } else if (currentStatus === 'excused') {
          badgeText = 'Muaf';
          const excusedPoints = settings.excused !== undefined ? settings.excused : 0;
          pointText = excusedPoints >= 0 ? `+${excusedPoints}` : excusedPoints;
          weeklyScoreSum += excusedPoints;
        }

        const labelToShow = pointText !== '' ? `${badgeText} (${pointText})` : badgeText;
        const parts = day.dateStr.split('-');
        const formattedDate = parts.length === 3 ? `${parts[2]}.${parts[1]}` : day.dateStr;
        const shortDayNames = { 'Pazartesi': 'Pzt', 'Salı': 'Sal', 'Çarşamba': 'Çar', 'Perşembe': 'Per', 'Cuma': 'Cum' };
        const shortName = shortDayNames[day.dayName] || day.dayName;
        const cellId = `cell-${day.dateStr.replace(/-/g, '_')}-${std.id}`;
        return { day, hw, currentStatus, labelToShow, shortName, formattedDate, cellId };
      });

      dayData.forEach(({ day, hw, currentStatus, labelToShow, shortName, formattedDate, cellId }) => {
        const tdDay = document.createElement('td');
        tdDay.className = 'td-day';
        tdDay.style.cursor = 'pointer';
        tdDay.innerHTML = `
          <div class="hw-mobile-header" style="display: none;">${shortName}<span class="hw-mobile-date"> ${formattedDate}</span></div>
          <span class="status-badge status-interactive ${currentStatus}" id="${cellId}">${labelToShow}</span>
        `;
        const handleHomeworkCellClick = (e) => {
          e.stopPropagation();
          let targetHwId = hw ? hw.id : null;
          if (!targetHwId) {
            const newHw = stateManager.addHomework({
              title: `${day.dayName} Ödevi`,
              description: '',
              dueDate: day.dateStr,
              branch: (state.educationLevel === 'middle') ? (branchFilter === 'all' ? (std.branch || '') : branchFilter) : ''
            });
            targetHwId = newHw.id;
          }
          const currentIndex = STATUS_CYCLE.indexOf(currentStatus);
          const nextIndex = (currentIndex + 1) % STATUS_CYCLE.length;
          const nextStatus = STATUS_CYCLE[nextIndex];
          stateManager.updateHomeworkStatus(targetHwId, std.id, nextStatus);
          const event = new CustomEvent('stateChanged');
          document.dispatchEvent(event);
        };
        tdDay.addEventListener('click', handleHomeworkCellClick);
        row.appendChild(tdDay);
      });

      const tdTotal = document.createElement('td');
      tdTotal.className = 'hw-total-cell td-total';
      let totalBadgeClass = 'zero';
      if (weeklyScoreSum > 0) totalBadgeClass = 'positive';
      else if (weeklyScoreSum < 0) totalBadgeClass = 'negative';
      const showSign = weeklyScoreSum >= 0 ? '+' : '';
      tdTotal.innerHTML = `
        <span class="weekly-total-badge ${totalBadgeClass}">
          ${showSign}${weeklyScoreSum}
        </span>
      `;
      row.appendChild(tdTotal);

      homeworkWeeklyTableBody.appendChild(row);
    });
  }

  window.safeCreateIcons();
}

// -------------------------------------------------------
// Eski fonksiyon (geriye dönük uyumluluk için korunuyor)
// -------------------------------------------------------
function openEditOrCreateHomework(dateStr, dayName) {
  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  let hw = state.homeworks.find(h =>
    h.dueDate === dateStr &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  if (!hw) {
    hw = stateManager.addHomework({
      title: `${dayName} Ödevi`,
      description: '',
      dueDate: dateStr,
      branch: (state.educationLevel === 'middle') ? (branchFilter === 'all' ? '' : branchFilter) : ''
    });
  }

  homeworkIdInput.value = hw.id;
  homeworkTitleInput.value = hw.title;
  homeworkDescInput.value = hw.description || '';
  homeworkDueInput.value = hw.dueDate;
  homeworkDueInput.setAttribute('readonly', 'true');
  modalHomeworkTitle.textContent = `${dayName} Günü Ödev Detayları`;
  modalHomework.classList.add('active');
}

// =========================================================================
// MASAÜSTÜ: GÜNLÜK ÖDEV KONTROL GÖRÜNÜMÜ & MOD YÖNETİMİ
// =========================================================================

function escapeHTML(str) {
  if (str == null) return '';
  return String(str).replace(/[&<>'"]/g, tag => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[tag] || tag));
}

let currentHomeworkViewMode = localStorage.getItem('sinif_hw_view_mode') || 'weekly';
let currentDailyDate = null;
let dailyStudentSearchQuery = '';

function setHomeworkViewMode(mode) {
  currentHomeworkViewMode = mode === 'daily' ? 'daily' : 'weekly';
  localStorage.setItem('sinif_hw_view_mode', currentHomeworkViewMode);

  const btnWeekly = document.getElementById('btn-hw-mode-weekly');
  const btnDaily = document.getElementById('btn-hw-mode-daily');
  const weeklyContainer = document.getElementById('homework-weekly-container');
  const dailyContainer = document.getElementById('homework-daily-container');

  if (btnWeekly) btnWeekly.classList.toggle('active', currentHomeworkViewMode === 'weekly');
  if (btnDaily) btnDaily.classList.toggle('active', currentHomeworkViewMode === 'daily');

  if (weeklyContainer) weeklyContainer.style.display = currentHomeworkViewMode === 'weekly' ? 'block' : 'none';
  if (dailyContainer) dailyContainer.style.display = currentHomeworkViewMode === 'daily' ? 'block' : 'none';

  if (currentHomeworkViewMode === 'weekly') {
    renderHomeworkMatrix();
  } else {
    renderHomeworkDailyView();
  }
}
window.setHomeworkViewMode = setHomeworkViewMode;

function getDailyDayName(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T12:00:00');
  const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  return days[d.getDay()] || '';
}

function setHomeworkDailyDate(dateStr) {
  currentDailyDate = dateStr;
  renderHomeworkDailyView();
}
window.setHomeworkDailyDate = setHomeworkDailyDate;

function changeHomeworkDailyDay(delta) {
  const selectedWeek = stateManager.getSelectedWeek();
  const weekDates = getWeekDates(selectedWeek);
  if (weekDates.length === 0) return;

  let currentIndex = weekDates.findIndex(w => w.dateStr === currentDailyDate);
  if (currentIndex === -1) currentIndex = 0;

  let newIndex = currentIndex + delta;
  if (newIndex < 0) newIndex = 0;
  if (newIndex >= weekDates.length) newIndex = weekDates.length - 1;

  currentDailyDate = weekDates[newIndex].dateStr;
  renderHomeworkDailyView();
}
window.changeHomeworkDailyDay = changeHomeworkDailyDay;

function onHomeworkDailyDatePicked(val) {
  if (val) {
    currentDailyDate = val;
    renderHomeworkDailyView();
  }
}
window.onHomeworkDailyDatePicked = onHomeworkDailyDatePicked;

function filterDailyHomeworkStudents(query) {
  dailyStudentSearchQuery = query || '';
  renderHomeworkDailyTableOnly();
}
window.filterDailyHomeworkStudents = filterDailyHomeworkStudents;

// Günlük Görünüm: Tüm sınıfı belirli bir duruma getir (Tam veya Sıfırla)
function markAllDailyHomework(targetStatus) {
  if (!currentDailyDate) return;
  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  const activeStudents = state.students.filter(student => {
    return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
  });

  if (activeStudents.length === 0) return;

  const dayName = getDailyDayName(currentDailyDate);
  let hw = state.homeworks.find(h =>
    h.dueDate === currentDailyDate &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  if (!hw) {
    hw = stateManager.addHomework({
      title: `${dayName} Ödevi`,
      description: '',
      dueDate: currentDailyDate,
      branch: (state.educationLevel === 'middle') ? (branchFilter === 'all' ? '' : branchFilter) : ''
    });
  }

  activeStudents.forEach(std => {
    stateManager.updateHomeworkStatus(hw.id, std.id, targetStatus);
  });

  const event = new CustomEvent('stateChanged');
  document.dispatchEvent(event);

  if (toastCallback) {
    toastCallback(targetStatus === 'completed' ? 'Tüm sınıf için ödev Tam yapıldı.' : 'Ödev durumları sıfırlandı.', 'success');
  } else if (window.showToast) {
    window.showToast(targetStatus === 'completed' ? 'Tüm sınıf için ödev Tam yapıldı.' : 'Ödev durumları sıfırlandı.', 'success');
  }
}
window.markAllDailyHomework = markAllDailyHomework;

// Günlük Görünüm: Öğrenci Durumunu Doğrudan Değiştir (Tam, Yarım, Yapmadı, Muaf)
function setDailyStudentStatus(studentId, nextStatus) {
  if (!currentDailyDate || !studentId) return;
  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  const std = state.students.find(s => String(s.id) === String(studentId));
  const dayName = getDailyDayName(currentDailyDate);

  let hw = state.homeworks.find(h =>
    h.dueDate === currentDailyDate &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel, std ? std.branch : null)
  );

  if (!hw) {
    hw = stateManager.addHomework({
      title: `${dayName} Ödevi`,
      description: '',
      dueDate: currentDailyDate,
      branch: (state.educationLevel === 'middle') ? (branchFilter === 'all' ? (std ? std.branch : '') : branchFilter) : ''
    });
  }

  // Tıklanan buton zaten aktifse sıfırla ('none')
  const currentVal = (hw && hw.status && (hw.status[studentId] || hw.status[String(studentId)])) || 'none';
  const finalStatus = currentVal === nextStatus ? 'none' : nextStatus;

  stateManager.updateHomeworkStatus(hw.id, studentId, finalStatus);
  const event = new CustomEvent('stateChanged');
  document.dispatchEvent(event);
}
window.setDailyStudentStatus = setDailyStudentStatus;

// Günlük Görünüm Ana Render Fonksiyonu
function renderHomeworkDailyView() {
  const state = stateManager.loadState();
  const selectedWeek = stateManager.getSelectedWeek();
  const weekDates = getWeekDates(selectedWeek);

  if (weekDates.length === 0) return;

  const holidayInfo = typeof window.getHolidayInfo === 'function' ? window.getHolidayInfo(selectedWeek) : null;
  if (holidayInfo) {
    const daysStrip = document.getElementById('hw-daily-days-strip');
    if (daysStrip) daysStrip.innerHTML = '';
    const dateLabel = document.getElementById('hw-daily-selected-date-label');
    if (dateLabel) dateLabel.textContent = `${holidayInfo.label} (${holidayInfo.dateRange})`;
    const infoBox = document.getElementById('hw-daily-info-box');
    if (infoBox) {
      infoBox.innerHTML = `
        <div style="min-width: 0; flex: 1;">
          <div class="hw-daily-info-title" style="color: #f59e0b;">
            <span>🏖️</span>
            <span>${holidayInfo.label} (${holidayInfo.dateRange})</span>
          </div>
          <div class="hw-daily-info-desc">
            Seçili hafta resmi ara tatil haftası olduğu için ödev veri girişine kapalıdır.
          </div>
        </div>
      `;
    }
    const tbody = document.getElementById('homework-daily-table-body');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; color: #f59e0b; font-weight: 700; padding: 2.5rem;">
            🏖️ ${holidayInfo.label} (${holidayInfo.dateRange}) — Ara tatil haftasında ödev kontrolü kapalıdır.
          </td>
        </tr>
      `;
    }
    return;
  }

  // Seçili gün yoksa veya haftanın dışındaysa bugünü veya haftanın ilk gününü seç
  const todayStr = new Date().toISOString().split('T')[0];
  if (!currentDailyDate || !weekDates.some(w => w.dateStr === currentDailyDate)) {
    const todayMatch = weekDates.find(w => w.dateStr === todayStr);
    currentDailyDate = todayMatch ? todayMatch.dateStr : weekDates[0].dateStr;
  }

  const currentDayObj = weekDates.find(w => w.dateStr === currentDailyDate) || weekDates[0];
  const currentDayName = currentDayObj ? currentDayObj.dayName : getDailyDayName(currentDailyDate);

  // 1. Gün Gezinme Butonları (Pazartesi ... Cuma)
  const daysStrip = document.getElementById('hw-daily-days-strip');
  if (daysStrip) {
    daysStrip.innerHTML = weekDates.map(w => {
      const parts = w.dateStr.split('-');
      const shortDate = parts.length === 3 ? `${parts[2]}.${parts[1]}` : '';
      const isActive = w.dateStr === currentDailyDate;
      return `
        <button type="button" class="hw-daily-day-chip ${isActive ? 'active' : ''}" onclick="window.setHomeworkDailyDate('${w.dateStr}')">
          <span>${w.dayName}</span>
          <span style="opacity: 0.75; font-size: 0.72rem;">${shortDate}</span>
        </button>
      `;
    }).join('');
  }

  // Tarih Etiketi
  const dateLabel = document.getElementById('hw-daily-selected-date-label');
  if (dateLabel) {
    dateLabel.textContent = `${formatDateStr(currentDailyDate)}, ${currentDayName}`;
  }

  // 2. Günün Ödev Kartı
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  const hw = state.homeworks.find(h =>
    h.dueDate === currentDailyDate &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  const infoBox = document.getElementById('hw-daily-info-box');
  if (infoBox) {
    if (hw) {
      infoBox.innerHTML = `
        <div style="min-width: 0; flex: 1;">
          <div class="hw-daily-info-title">
            <span>📖</span>
            <span style="word-break: break-word;">${escapeHTML(hw.title)}</span>
            ${hw.branch ? `<span style="font-size: 0.75rem; font-weight: 700; color: #818cf8; background: rgba(99,102,241,0.15); padding: 2px 8px; border-radius: 6px;">${escapeHTML(hw.branch)}</span>` : ''}
          </div>
          <div class="hw-daily-info-desc">
            ${hw.description ? escapeHTML(hw.description) : '<span style="color: var(--text-muted); font-style: italic;">Ek açıklama girilmemiş.</span>'}
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
          <button type="button" class="btn btn-secondary action-btn-sm" title="WhatsApp ile Paylaş" style="background: rgba(37,211,102,0.15); color: #1a9e4f; border-color: rgba(37,211,102,0.35);" onclick="window.sendToWhatsAppFromDaily()">
            <i data-lucide="share-2" style="width: 14px; height: 14px;"></i>
            <span>WhatsApp</span>
          </button>
          <button type="button" class="btn btn-secondary action-btn-sm" title="Ödevi Düzenle" onclick="window.editHomeworkFromDaily()">
            <i data-lucide="edit-3" style="width: 14px; height: 14px;"></i>
            <span>Düzenle</span>
          </button>
          <button type="button" class="btn btn-secondary action-btn-sm delete" title="Ödevi Sil" onclick="window.deleteHomeworkFromDaily()">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
          </button>
        </div>
      `;
    } else {
      infoBox.innerHTML = `
        <div style="min-width: 0; flex: 1;">
          <div class="hw-daily-info-title" style="color: var(--text-muted);">
            <span>📝</span>
            <span>Bu Güne Tanımlı Ödev Yok</span>
          </div>
          <div class="hw-daily-info-desc">
            ${currentDayName} günü için henüz bir ödev konusu girilmemiş. Aşağıdan öğrencileri doğrudan kontrol edebilir veya ödev ekleyebilirsiniz.
          </div>
        </div>
        <div>
          <button type="button" class="btn btn-primary action-btn-sm" style="padding: 0.45rem 0.9rem; font-size: 0.8rem; font-weight: 700; background: linear-gradient(135deg, #10b981, #059669); border: none;" onclick="window.createHomeworkFromDaily()">
            <i data-lucide="plus" style="width: 15px; height: 15px;"></i>
            <span>Bu Güne Ödev Ver</span>
          </button>
        </div>
      `;
    }
  }

  // 3. İstatistikler & Öğrenci Tablosu
  renderHomeworkDailyTableOnly();
  window.safeCreateIcons();
}
window.renderHomeworkDailyView = renderHomeworkDailyView;

function renderHomeworkDailyTableOnly() {
  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';
  const tbody = document.getElementById('homework-daily-table-body');
  if (!tbody || !currentDailyDate) return;

  const selectedWeek = stateManager.getSelectedWeek();
  const weekDates = getWeekDates(selectedWeek);
  const settings = stateManager.getHomeworkSettings();

  const activeStudents = state.students.filter(student => {
    return state.educationLevel === 'primary' || branchFilter === 'all' || student.branch === branchFilter;
  });

  // Filtreleme (arama sorgusu)
  let displayStudents = [...activeStudents].sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));
  if (dailyStudentSearchQuery && dailyStudentSearchQuery.trim()) {
    const q = dailyStudentSearchQuery.trim().toLowerCase();
    displayStudents = displayStudents.filter(s => {
      const name = `${s.name || ''} ${s.surname || ''}`.toLowerCase();
      const num = String(s.number || '');
      return name.includes(q) || num.includes(q);
    });
  }

  // İstatistik Sayaçları
  let countCompleted = 0;
  let countIncomplete = 0;
  let countMissing = 0;
  let countExcused = 0;

  tbody.innerHTML = '';

  if (displayStudents.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2.5rem;">
          Öğrenci bulunamadı.
        </td>
      </tr>
    `;
  } else {
    displayStudents.forEach(std => {
      // Öğrencinin seçili gündeki ödev durumu
      const matchingHws = state.homeworks.filter(h =>
        h.dueDate === currentDailyDate &&
        isHomeworkMatchingBranch(h, branchFilter, state.educationLevel, std.branch)
      );
      const hw = matchingHws.find(h => h.status && (h.status[std.id] || h.status[String(std.id)])) ||
                 matchingHws.find(h => std.branch && String(h.branch || '').trim() === String(std.branch).trim()) ||
                 matchingHws[0] ||
                 null;
      const currentStatus = (hw && hw.status && (hw.status[std.id] || hw.status[String(std.id)])) || 'none';

      if (currentStatus === 'completed') countCompleted++;
      else if (currentStatus === 'incomplete') countIncomplete++;
      else if (currentStatus === 'missing') countMissing++;
      else if (currentStatus === 'excused') countExcused++;

      // Öğrencinin haftalık toplam puanı
      let weeklyScoreSum = 0;
      weekDates.forEach(day => {
        const mHws = state.homeworks.filter(h =>
          h.dueDate === day.dateStr &&
          isHomeworkMatchingBranch(h, branchFilter, state.educationLevel, std.branch)
        );
        const mHw = mHws.find(h => h.status && (h.status[std.id] || h.status[String(std.id)])) || mHws[0] || null;
        const st = (mHw && mHw.status && (mHw.status[std.id] || mHw.status[String(std.id)])) || 'none';
        if (st === 'completed') weeklyScoreSum += settings.completed;
        else if (st === 'incomplete') weeklyScoreSum += settings.incomplete;
        else if (st === 'missing') weeklyScoreSum += settings.missing;
        else if (st === 'excused') weeklyScoreSum += (settings.excused !== undefined ? settings.excused : 0);
      });

      const isAbsentToday = stateManager.isStudentAbsent(std.id);
      const tr = document.createElement('tr');
      if (isAbsentToday) tr.classList.add('absent-row');

      let totalBadgeClass = 'zero';
      if (weeklyScoreSum > 0) totalBadgeClass = 'positive';
      else if (weeklyScoreSum < 0) totalBadgeClass = 'negative';
      const showSign = weeklyScoreSum >= 0 ? '+' : '';

      tr.innerHTML = `
        <td style="text-align: center; font-weight: 700; color: var(--text-muted);">${std.number || '-'}</td>
        <td style="text-align: left;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="homework-weekly-student-name" onclick="window.openStudentDetailModal && window.openStudentDetailModal('${std.id}')" style="font-weight: 700; font-size: 0.9rem;">${escapeHTML(std.name)} ${escapeHTML(std.surname || '')}</span>
            ${std.branch ? `<span style="font-size: 0.7rem; color: var(--text-muted); background: var(--bg-secondary); padding: 1px 6px; border-radius: 4px;">${escapeHTML(std.branch)}</span>` : ''}
          </div>
        </td>
        <td style="text-align: center;">
          <div class="hw-btn-group-status">
            <button type="button" class="hw-btn-status completed ${currentStatus === 'completed' ? 'active' : ''}" onclick="window.setDailyStudentStatus('${std.id}', 'completed')" title="Tam (+Puan)">
              <i data-lucide="check" style="width: 13px; height: 13px;"></i>
              <span>Tam</span>
            </button>
            <button type="button" class="hw-btn-status incomplete ${currentStatus === 'incomplete' ? 'active' : ''}" onclick="window.setDailyStudentStatus('${std.id}', 'incomplete')" title="Yarım">
              <i data-lucide="minus" style="width: 13px; height: 13px;"></i>
              <span>Yarım</span>
            </button>
            <button type="button" class="hw-btn-status missing ${currentStatus === 'missing' ? 'active' : ''}" onclick="window.setDailyStudentStatus('${std.id}', 'missing')" title="Yapmadı (-Puan)">
              <i data-lucide="x" style="width: 13px; height: 13px;"></i>
              <span>Yapmadı</span>
            </button>
            <button type="button" class="hw-btn-status excused ${currentStatus === 'excused' ? 'active' : ''}" onclick="window.setDailyStudentStatus('${std.id}', 'excused')" title="Muaf (Puan Etkisi Yok)">
              <i data-lucide="slash" style="width: 13px; height: 13px;"></i>
              <span>Muaf</span>
            </button>
          </div>
        </td>
        <td style="text-align: center;">
          <span class="weekly-total-badge ${totalBadgeClass}">${showSign}${weeklyScoreSum}</span>
        </td>
      `;

      tbody.appendChild(tr);
    });
  }

  // Sayaçları güncelle
  const pillComp = document.getElementById('hw-daily-stat-completed');
  const pillInc = document.getElementById('hw-daily-stat-incomplete');
  const pillMiss = document.getElementById('hw-daily-stat-missing');
  const pillExc = document.getElementById('hw-daily-stat-excused');
  if (pillComp) pillComp.textContent = `Tam: ${countCompleted}`;
  if (pillInc) pillInc.textContent = `Yarım: ${countIncomplete}`;
  if (pillMiss) pillMiss.textContent = `Yapmadı: ${countMissing}`;
  if (pillExc) pillExc.textContent = `Muaf: ${countExcused}`;

  window.safeCreateIcons();
}

// Günlük Görünümden Eylemler
window.createHomeworkFromDaily = function() {
  if (!currentDailyDate) return;
  const dayName = getDailyDayName(currentDailyDate);
  openSendHomeworkModal(currentDailyDate, dayName);
};

window.editHomeworkFromDaily = function() {
  if (!currentDailyDate) return;
  const dayName = getDailyDayName(currentDailyDate);
  openSendHomeworkModal(currentDailyDate, dayName);
};

window.deleteHomeworkFromDaily = async function() {
  if (!currentDailyDate) return;
  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  const hw = state.homeworks.find(h =>
    h.dueDate === currentDailyDate &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  if (!hw) return;
  const dayName = getDailyDayName(currentDailyDate);
  const msg = `"${dayName} (${formatDateStr(currentDailyDate)})" gününe ait ödev kaydını silmek istediğinize emin misiniz?`;
  const ok = typeof window.confirmAsync === 'function' ? await window.confirmAsync(msg) : confirm(msg);
  if (ok) {
    stateManager.deleteHomework(hw.id);
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
  }
};

window.sendToWhatsAppFromDaily = function() {
  if (!currentDailyDate) return;
  const state = stateManager.loadState();
  const selectBranch = document.getElementById('homework-select-branch');
  const branchFilter = selectBranch ? selectBranch.value : 'all';

  const hw = state.homeworks.find(h =>
    h.dueDate === currentDailyDate &&
    isHomeworkMatchingBranch(h, branchFilter, state.educationLevel)
  );

  if (hw) {
    const dayName = getDailyDayName(currentDailyDate);
    sendToWhatsApp(hw, dayName);
  }
};

// Buluttan / El Terminalinden canlı ödev veya veri değişikliği geldiğinde tabloyu anında güncelle (sadece Ödev sekmesi aktifken)
document.addEventListener('stateChanged', () => {
  const hwSec = document.getElementById('homework');
  if (hwSec && hwSec.classList.contains('active')) {
    if (currentHomeworkViewMode === 'daily') {
      if (typeof renderHomeworkDailyView === 'function') {
        renderHomeworkDailyView();
      }
    } else {
      if (typeof renderHomeworkMatrix === 'function') {
        renderHomeworkMatrix();
      }
    }
  }
});

window.setupHomeworkTab = setupHomeworkTab;
window.renderHomeworkMatrix = renderHomeworkMatrix;
})();
