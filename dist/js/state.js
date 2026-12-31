(() => {
// Merkezi veri yönetimi ve localStorage entegrasyonu

const STORAGE_KEY = 'sinif_asistani_data';

// Timezone-safe local date formatting function (YYYY-MM-DD)
function formatLocalDate(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
window.formatLocalDate = formatLocalDate;

function getISOWeek(dateInput) {
  let date;
  if (!dateInput) {
    date = new Date();
  } else if (dateInput instanceof Date) {
    date = dateInput;
  } else if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const parts = dateInput.trim().split('-').map(Number);
    date = new Date(parts[0], parts[1] - 1, parts[2]);
  } else {
    date = new Date(dateInput);
  }
  if (isNaN(date.getTime())) return '';
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  const weekStr = weekNo < 10 ? '0' + weekNo : weekNo;
  return `${d.getUTCFullYear()}-W${weekStr}`;
}
window.getISOWeek = getISOWeek;

function getDayInWeek(year, week, dayIndex) {
  const jan4 = new Date(year, 0, 4);
  const dayOfJan4 = jan4.getDay() || 7;
  const week1Start = new Date(jan4.getTime());
  week1Start.setDate(jan4.getDate() - dayOfJan4 + 1);

  const targetDay = new Date(week1Start.getTime());
  targetDay.setDate(week1Start.getDate() + (week - 1) * 7 + (dayIndex - 1));
  return targetDay;
}
window.getDayInWeek = getDayInWeek;

/**
 * Verilen yılın Eylül ayındaki okul açılış Pazartesi gününü hesaplar.
 * MEB kuralı: Eylül ayının 2. Pazartesi günü (veya ilk tam haftası, 8-14 Eylül aralığı).
 */
function getSchoolOpeningMonday(year) {
  const sept1 = new Date(year, 8, 1);
  const dayOfSept1 = sept1.getDay() || 7; // 1 = Pzt, 7 = Paz
  const firstMondayDate = 1 + ((8 - dayOfSept1) % 7);
  // Eğer ilk Pazartesi 8'den küçükse 2. Pazartesi (8-14 Eylül), değilse ilk Pazartesi
  const openingDate = firstMondayDate < 8 ? firstMondayDate + 7 : firstMondayDate;
  return new Date(year, 8, openingDate);
}
window.getSchoolOpeningMonday = getSchoolOpeningMonday;

/**
 * Hafta kodunu ('W6', '6', '2026-W43' vb.) standart ISO hafta koduna ('2026-W43') dönüştürür.
 */
function normalizeWeekId(weekId, defaultYear = null) {
  if (!weekId) return '';
  const str = String(weekId).trim();
  if (/^\d{4}-W\d{2}$/i.test(str)) {
    return str.toUpperCase();
  }
  const m = str.match(/^W?(\d{1,2})$/i);
  if (m) {
    const academicWeekNo = parseInt(m[1], 10);
    if (academicWeekNo >= 1 && academicWeekNo <= 52) {
      let startYear = defaultYear;
      if (!startYear) {
        const now = new Date();
        startYear = (now.getMonth() >= 8) ? now.getFullYear() : (now.getFullYear() - 1);
      }
      const opening = typeof getSchoolOpeningMonday === 'function' ? getSchoolOpeningMonday(startYear) : new Date(startYear, 8, 14);
      const targetMonday = new Date(opening.getTime() + (academicWeekNo - 1) * 7 * 86400000);
      return typeof getISOWeek === 'function' ? getISOWeek(targetMonday) : `${startYear}-W${String(academicWeekNo).padStart(2, '0')}`;
    }
  }
  return str;
}
window.normalizeWeekId = normalizeWeekId;

/**
 * MEB Resmi Tatil ve Ara Tatil Takvimi
 */
const MEB_HOLIDAY_SCHEDULE = {
  // 1. Dönem Ara Tatili: 16 - 20 Kasım 2026
  '2026-W47': {
    type: 'midterm_break',
    name: '1. Dönem Ara Tatili',
    shortLabel: '1. Ara Tatil',
    dateRange: '16 Kas - 20 Kas',
    isHoliday: true,
    isBreak: true
  },
  // Yarıyıl / Sömestr Tatili: 25 Ocak - 5 Şubat 2027 (2 Hafta - Tek Blok Gösterim)
  '2027-W04': {
    type: 'semester_break',
    name: 'Yarıyıl Tatili',
    shortLabel: 'Yarıyıl Tatili',
    dateRange: '25 Oca - 05 Şub',
    mergedWeeks: ['2027-W04', '2027-W05'],
    canonicalWeekId: '2027-W04',
    isHoliday: true,
    isBreak: true
  },
  '2027-W05': {
    type: 'semester_break',
    name: 'Yarıyıl Tatili',
    shortLabel: 'Yarıyıl Tatili',
    dateRange: '25 Oca - 05 Şub',
    mergedWeeks: ['2027-W04', '2027-W05'],
    canonicalWeekId: '2027-W04',
    isMergedContinuation: true,
    isHoliday: true,
    isBreak: true
  },
  // 2. Dönem Ara Tatili: 8 - 12 Mart 2027
  '2027-W10': {
    type: 'midterm_break',
    name: '2. Dönem Ara Tatili',
    shortLabel: '2. Ara Tatil',
    dateRange: '08 Mar - 12 Mar',
    isHoliday: true,
    isBreak: true
  }
};
window.MEB_HOLIDAY_SCHEDULE = MEB_HOLIDAY_SCHEDULE;

/**
 * ISO Hafta kodunu (örn: '2026-W38') MEB Eğitim-Öğretim Haftası bilgisine dönüştürür.
 */
function getEducationWeekInfo(weekId) {
  if (!weekId) return null;
  const normalized = normalizeWeekId(weekId);
  const parts = normalized.split('-W');
  if (parts.length !== 2) return null;

  const year = parseInt(parts[0], 10);
  const isoWeekNo = parseInt(parts[1], 10);

  const monday = getDayInWeek(year, isoWeekNo, 1);
  const friday = getDayInWeek(year, isoWeekNo, 5);
  const sunday = getDayInWeek(year, isoWeekNo, 7);

  if (isNaN(monday.getTime())) return null;

  const mMonth = monday.getMonth(); // 0 = Oca, 8 = Eyl

  // Eğitim-öğretim yılının başlangıç yılı (Eylül ve sonrası o yıl, öncesi bir önceki yıl)
  const startAcademicYear = mMonth >= 8 ? monday.getFullYear() : monday.getFullYear() - 1;
  const academicYearStr = `${startAcademicYear}-${startAcademicYear + 1}`;

  // O eğitim yılının açılış Pazartesi günü
  const openingMonday = getSchoolOpeningMonday(startAcademicYear);

  // Açılış gününe göre fark (hafta cinsinden)
  const diffTime = monday.getTime() - openingMonday.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  const diffWeeks = Math.floor(diffDays / 7);

  const monthsTR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const d1 = String(monday.getDate()).padStart(2, '0');
  const m1 = monthsTR[monday.getMonth()];
  const d2 = String(friday.getDate()).padStart(2, '0');
  const m2 = monthsTR[friday.getMonth()];

  const dateRange = `${d1} ${m1} - ${d2} ${m2}`;

  // 1. Resmi Ara Tatil veya Yarıyıl Tatili Kontrolü
  const holiday = MEB_HOLIDAY_SCHEDULE[normalized];
  if (holiday) {
    const displayRange = holiday.dateRange || dateRange;
    return {
      weekId: normalized,
      year,
      isoWeekNo,
      academicYear: academicYearStr,
      academicWeekNo: null,
      isAcademic: false,
      isHoliday: true,
      isBreak: true,
      isMergedContinuation: !!holiday.isMergedContinuation,
      canonicalWeekId: holiday.canonicalWeekId || normalized,
      holidayName: holiday.name,
      monday,
      friday,
      sunday,
      dateRange: displayRange,
      label: `🌴 ${holiday.name} (${displayRange})`,
      shortLabel: holiday.shortLabel,
      fullLabel: `${academicYearStr} • 🌴 ${holiday.name} (${displayRange})`
    };
  }

  // 2. Tatil haftalarını atlayarak net eğitim haftası numarasını hesapla
  let academicWeekNo = 0;
  if (monday.getTime() >= openingMonday.getTime()) {
    for (let d = new Date(openingMonday.getTime()); d.getTime() <= monday.getTime(); d.setDate(d.getDate() + 7)) {
      const dIso = typeof getISOWeek === 'function' ? getISOWeek(d) : '';
      if (!MEB_HOLIDAY_SCHEDULE[dIso]) {
        academicWeekNo++;
      }
    }
  } else {
    academicWeekNo = diffWeeks;
  }
  
  let label = '';
  let shortLabel = '';
  let fullLabel = '';
  let isAcademic = false;

  if (academicWeekNo >= 1 && academicWeekNo <= 40) {
    isAcademic = true;
    shortLabel = `${academicWeekNo}. Hafta`;
    label = `${academicWeekNo}. Hafta (${dateRange})`;
    fullLabel = `${academicYearStr} • ${academicWeekNo}. Hafta (${dateRange})`;
  } else if (academicWeekNo < 1) {
    shortLabel = 'Dönem Öncesi';
    label = `Dönem Öncesi (${dateRange})`;
    fullLabel = `${academicYearStr} • Dönem Öncesi (${dateRange})`;
  } else {
    shortLabel = 'Yaz Tatili';
    label = `Yaz Tatili (${dateRange})`;
    fullLabel = `${academicYearStr} • Yaz Tatili (${dateRange})`;
  }

  return {
    weekId: normalized,
    year,
    isoWeekNo,
    academicYear: academicYearStr,
    academicWeekNo: isAcademic ? academicWeekNo : null,
    isAcademic,
    isHoliday: false,
    isBreak: false,
    monday,
    friday,
    sunday,
    dateRange,
    label,
    shortLabel,
    fullLabel
  };
}
window.getEducationWeekInfo = getEducationWeekInfo;

/**
 * Birleşik tatil bloklarını (örn. 2 haftalık Yarıyıl Tatili) tek adımda geçerek
 * önceki/sonraki eğitim haftasına ilerler.
 */
function stepEducationWeek(weekId, offset) {
  if (!weekId || !offset) return weekId;
  const normalized = normalizeWeekId(weekId);
  const parts = normalized.split('-W');
  if (parts.length !== 2) return weekId;

  const dir = offset > 0 ? 1 : -1;
  const steps = Math.abs(offset);
  let curWeek = normalized;

  for (let i = 0; i < steps; i++) {
    const curHoliday = MEB_HOLIDAY_SCHEDULE[curWeek];
    if (curHoliday && Array.isArray(curHoliday.mergedWeeks) && curHoliday.mergedWeeks.length > 1) {
      const edgeWeek = dir > 0
        ? curHoliday.mergedWeeks[curHoliday.mergedWeeks.length - 1]
        : curHoliday.mergedWeeks[0];
      const ep = edgeWeek.split('-W');
      const d = getDayInWeek(parseInt(ep[0], 10), parseInt(ep[1], 10), 4);
      d.setDate(d.getDate() + (dir * 7));
      curWeek = getISOWeek(d);
    } else {
      const cp = curWeek.split('-W');
      const d = getDayInWeek(parseInt(cp[0], 10), parseInt(cp[1], 10), 4);
      d.setDate(d.getDate() + (dir * 7));
      curWeek = getISOWeek(d);
    }

    const targetHoliday = MEB_HOLIDAY_SCHEDULE[curWeek];
    if (targetHoliday && targetHoliday.isMergedContinuation && targetHoliday.canonicalWeekId) {
      curWeek = targetHoliday.canonicalWeekId;
    }
  }

  return curWeek;
}
window.stepEducationWeek = stepEducationWeek;

function formatWeekTR(weekId, formatType) {
  if (!weekId) return '';
  const info = getEducationWeekInfo(weekId);
  if (!info) {
    const parts = weekId.split('-W');
    return parts.length === 2 ? `${parts[0]} Yılı, ${parts[1]}. Hafta` : weekId;
  }
  if (formatType === 'short') return info.shortLabel;
  if (formatType === 'full') return info.fullLabel;
  if (formatType === 'dates') return info.dateRange;
  return info.label;
}
window.formatWeekTR = formatWeekTR;
// ============================================================================
// GÜVENLİ VE SINIRSIZ ÇİFT KATMANLI VERİTABANI MOTORU (INDEXEDDB & DESKTOP NATIVE)
// ============================================================================
const APP_STORAGE_DB_NAME = 'SinifAsistaniStorageDB';
const APP_STORAGE_DB_VERSION = 3;
const APP_STATE_STORE = 'app_state';
const APP_BACKUP_STORE = 'rolling_backups';
const DOCS_STORE_NAME = 'document_files';
const STUDENT_PHOTO_STORE = 'student_photos';

// Bellek içi kesintisiz öğrenci fotoğraf kasası (localStorage 5MB kotasından bağımsız)
const _studentPhotoMemoryCache = new Map();

function cacheStudentPhotosFromList(students, persistToIDB = false) {
  if (!Array.isArray(students) || students.length === 0) return;
  const toPersist = [];
  students.forEach(s => {
    if (s && s.photo && typeof s.photo === 'string' && s.photo.length > 50) {
      if (s.id) _studentPhotoMemoryCache.set(`id:${String(s.id)}`, s.photo);
      const num = String(s.number || '').trim();
      const br = String(s.branch || '').trim();
      if (num) {
        _studentPhotoMemoryCache.set(`num:${br}:${num}`, s.photo);
        _studentPhotoMemoryCache.set(`num::${num}`, s.photo);
      }
      if (persistToIDB && s.id) {
        toPersist.push({
          id: String(s.id),
          number: num,
          branch: br,
          photo: s.photo,
          updatedAt: Date.now()
        });
      }
    }
  });
  if (persistToIDB && toPersist.length > 0) {
    saveStudentPhotosToIndexedDB(toPersist).catch(() => {});
  }
}

function restoreStudentPhotosToList(students) {
  if (!Array.isArray(students) || students.length === 0 || _studentPhotoMemoryCache.size === 0) return 0;
  let restoredCount = 0;
  students.forEach(s => {
    if (!s || s._photoExplicitlyRemoved) return;
    if (!s.photo || typeof s.photo !== 'string' || s.photo.length <= 50) {
      const byId = s.id ? _studentPhotoMemoryCache.get(`id:${String(s.id)}`) : null;
      const num = String(s.number || '').trim();
      const br = String(s.branch || '').trim();
      const byBrNum = num ? _studentPhotoMemoryCache.get(`num:${br}:${num}`) : null;
      const byNum = num ? _studentPhotoMemoryCache.get(`num::${num}`) : null;
      const foundPhoto = byId || byBrNum || byNum;
      if (foundPhoto && foundPhoto.length > 50) {
        s.photo = foundPhoto;
        restoredCount++;
      }
    }
  });
  return restoredCount;
}

function openAppStorageDBHelper() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB desteklenmiyor.'));
    }
    const request = window.indexedDB.open(APP_STORAGE_DB_NAME, APP_STORAGE_DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(APP_STATE_STORE)) {
        db.createObjectStore(APP_STATE_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(APP_BACKUP_STORE)) {
        db.createObjectStore(APP_BACKUP_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(DOCS_STORE_NAME)) {
        db.createObjectStore(DOCS_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STUDENT_PHOTO_STORE)) {
        db.createObjectStore(STUDENT_PHOTO_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(request.error);
  });
}

async function saveStudentPhotosToIndexedDB(photoEntries) {
  if (!Array.isArray(photoEntries) || photoEntries.length === 0) return;
  try {
    const db = await openAppStorageDBHelper();
    if (!db.objectStoreNames.contains(STUDENT_PHOTO_STORE)) return;
    return new Promise((resolve) => {
      const tx = db.transaction(STUDENT_PHOTO_STORE, 'readwrite');
      const store = tx.objectStore(STUDENT_PHOTO_STORE);
      photoEntries.forEach(item => {
        if (item && item.id && item.photo) {
          store.put(item);
        }
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) {}
}

async function loadStudentPhotosFromIndexedDB() {
  try {
    const db = await openAppStorageDBHelper();
    if (!db.objectStoreNames.contains(STUDENT_PHOTO_STORE)) return [];
    return new Promise((resolve) => {
      const tx = db.transaction(STUDENT_PHOTO_STORE, 'readonly');
      const store = tx.objectStore(STUDENT_PHOTO_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        items.forEach(it => {
          if (it && it.photo && it.photo.length > 50) {
            if (it.id) _studentPhotoMemoryCache.set(`id:${String(it.id)}`, it.photo);
            const num = String(it.number || '').trim();
            const br = String(it.branch || '').trim();
            if (num) {
              _studentPhotoMemoryCache.set(`num:${br}:${num}`, it.photo);
              _studentPhotoMemoryCache.set(`num::${num}`, it.photo);
            }
          }
        });
        resolve(items);
      };
      req.onerror = () => resolve([]);
    });
  } catch (e) {
    return [];
  }
}

// Geriye dönük uyumluluk köprüsü
function openDocsDBHelper() {
  return openAppStorageDBHelper();
}

async function saveDocFileToIndexedDBHelper(id, content, htmlContent) {
  try {
    const db = await openAppStorageDBHelper();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(DOCS_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(DOCS_STORE_NAME);
      const request = store.put({ id, content: content || '', htmlContent: htmlContent || '' });
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("saveDocFileToIndexedDBHelper error:", err);
  }
}

// 1. IndexedDB Tam Durum ve Akıllı Günlük Paketleme (Son 10 Gün + Gün Başı + Saat Dilimi + Kapanış Koruması) Kaydı
async function saveStateToIndexedDB(stateObj, reason = 'Kayıt güncellendi', customSnapshotType = null) {
  try {
    if (stateObj && Array.isArray(stateObj.students)) {
      restoreStudentPhotosToList(stateObj.students);
      cacheStudentPhotosFromList(stateObj.students, true);
    }
    const db = await openAppStorageDBHelper();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([APP_STATE_STORE, APP_BACKUP_STORE], 'readwrite');
      const stateStore = tx.objectStore(APP_STATE_STORE);
      const backupStore = tx.objectStore(APP_BACKUP_STORE);

      const now = Date.now();
      const nowObj = new Date();
      const dateKey = formatLocalDate(nowObj); // "YYYY-MM-DD"
      const dateStr = nowObj.toLocaleString('tr-TR');
      const hourSlot = String(Math.floor(nowObj.getHours() / 2) * 2).padStart(2, '0'); // 00, 02, ..., 22

      // Ana durumu kaydet
      stateStore.put({ id: 'current_state', data: stateObj, updatedAt: now });

      const studentCount = Array.isArray(stateObj.students) ? stateObj.students.length : 0;
      const classCount = Array.isArray(stateObj.classes) ? stateObj.classes.length : 0;
      const hwCount = Array.isArray(stateObj.homeworks) ? stateObj.homeworks.length : 0;
      const perfCount = Array.isArray(stateObj.performance) ? stateObj.performance.length : 0;
      const examCount = Array.isArray(stateObj.weeklyEvaluations) ? stateObj.weeklyEvaluations.length : 0;
      const hasRealData = studentCount > 0 || (stateObj.books && stateObj.books.library && stateObj.books.library.length > 0);

      // Sadece gerçek veri olduğunda günlük paketleri güncelle (boş/demo durumunun üzerine yazılmasını engeller)
      if (hasRealData) {
        if (customSnapshotType === 'pre_restore') {
          const preKey = `daily_prerestore_${dateKey}_${now}`;
          backupStore.put({
            id: preKey,
            dateKey: dateKey,
            type: 'pre_restore',
            timestamp: now,
            dateStr: dateStr,
            reason: reason || 'Geri Yükleme Öncesi Otomatik Koruma',
            studentCount,
            classCount,
            hwCount,
            perfCount,
            examCount,
            data: stateObj
          });
        }

        // 1. Gün Başı Koruması (Base Snapshot) - O gün için henüz taban yedek yoksa oluştur ve dondur
        const baseKey = `daily_base_${dateKey}`;
        const baseReq = backupStore.get(baseKey);
        baseReq.onsuccess = () => {
          if (!baseReq.result) {
            backupStore.put({
              id: baseKey,
              dateKey: dateKey,
              type: 'base',
              timestamp: now,
              dateStr: dateStr,
              reason: 'Günün İlk Açılış Koruması (Gün Başı)',
              studentCount,
              classCount,
              hwCount,
              perfCount,
              examCount,
              data: stateObj
            });
          }
        };

        // 1b. Gün İçi Saat Dilimi Koruması (2 saatlik dilimler: ara zaman dilimi kayıplarını önler)
        const slotKey = `daily_slot_${dateKey}_${hourSlot}`;
        backupStore.put({
          id: slotKey,
          dateKey: dateKey,
          type: 'slot',
          slotHour: `${hourSlot}:00`,
          timestamp: now,
          dateStr: dateStr,
          reason: `${hourSlot}:00 - ${String(Number(hourSlot) + 2).padStart(2, '0')}:00 Zaman Dilimi Yedeği (${reason})`,
          studentCount,
          classCount,
          hwCount,
          perfCount,
          examCount,
          data: stateObj
        });

        // 2. Günün En Son Hali (Daily Latest Snapshot) - Gün boyunca her işlemde güncellenir
        const latestKey = `daily_latest_${dateKey}`;
        backupStore.put({
          id: latestKey,
          dateKey: dateKey,
          type: 'latest',
          timestamp: now,
          dateStr: dateStr,
          reason: reason,
          studentCount,
          classCount,
          hwCount,
          perfCount,
          examCount,
          data: stateObj
        });

        // 3. Son 10 Günlük Rotasyon (Günde sadece 1 kez çalışır)
        const lastRotation = (typeof localStorage !== 'undefined') ? localStorage.getItem('sinif_last_backup_rotation_date') : null;
        if (lastRotation !== dateKey) {
          try { localStorage.setItem('sinif_last_backup_rotation_date', dateKey); } catch (e) {}
          const allReq = backupStore.getAll();
          allReq.onsuccess = () => {
            const allItems = allReq.result || [];
            const uniqueDates = [...new Set(allItems.map(it => it.dateKey).filter(Boolean))].sort();
            if (uniqueDates.length > 10) {
              const datesToRemove = uniqueDates.slice(0, uniqueDates.length - 10);
              allItems.forEach(it => {
                if (it.dateKey && datesToRemove.includes(it.dateKey)) {
                  backupStore.delete(it.id);
                } else if (typeof it.id === 'number') {
                  backupStore.delete(it.id);
                }
              });
            }
          };
        }
      }

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[IndexedDB] saveStateToIndexedDB hatası:', err);
  }
}

// 2. IndexedDB'den Güncel Durumu Oku
async function loadStateFromIndexedDB() {
  try {
    const db = await openAppStorageDBHelper();
    return new Promise((resolve) => {
      const tx = db.transaction(APP_STATE_STORE, 'readonly');
      const store = tx.objectStore(APP_STATE_STORE);
      const req = store.get('current_state');
      req.onsuccess = () => {
        if (req.result && req.result.data) {
          if (Array.isArray(req.result.data.students)) {
            cacheStudentPhotosFromList(req.result.data.students, false);
          }
          resolve(req.result.data);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    return null;
  }
}

// 3. IndexedDB ve Masaüstü Sabit Diskteki Akıllı Günlük Yedek Paketlerini Listele
async function getDailyBackupsFromIndexedDB() {
  let idbItems = [];
  try {
    const db = await openAppStorageDBHelper();
    idbItems = await new Promise((resolve) => {
      const tx = db.transaction(APP_BACKUP_STORE, 'readonly');
      const store = tx.objectStore(APP_BACKUP_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch (err) {
    idbItems = [];
  }

  // Masaüstü Tauri disk yedeklerini (gunluk_yedekler) de listeye dahil et
  const invoke = (typeof window !== 'undefined') && ((window.__TAURI__?.core?.invoke) || window.__TAURI__?.invoke);
  if (invoke) {
    try {
      const diskFiles = await invoke('list_desktop_backups');
      if (Array.isArray(diskFiles)) {
        const existingIds = new Set(idbItems.map(it => it.id));
        for (const df of diskFiles) {
          if (!df || !df.file_name) continue;
          // Örn: yedek_2026-10-27_gun_basi.json, yedek_2026-10-27_kapanis.json, yedek_2026-10-27_saat_14.json
          const m = df.file_name.match(/^yedek_(\d{4}-\d{2}-\d{2})_(.+)\.json$/);
          if (!m) continue;
          const dateKey = m[1];
          const suffix = m[2];
          let mappedType = 'disk';
          let virtualId = `disk_${df.file_name}`;
          let slotHour = '';
          let reason = `Sabit Disk Yedeği (${df.file_name})`;
          if (suffix === 'gun_basi') {
            mappedType = 'base';
            if (idbItems.some(it => it.dateKey === dateKey && it.type === 'base')) continue;
            reason = 'Sabit Disk Gün Başı Koruması';
          } else if (suffix === 'kapanis') {
            mappedType = 'latest';
            if (idbItems.some(it => it.dateKey === dateKey && it.type === 'latest')) continue;
            reason = 'Sabit Disk Kapanış Yedeği';
          } else if (suffix.startsWith('saat_')) {
            mappedType = 'slot';
            const hr = suffix.replace('saat_', '');
            slotHour = `${hr}:00`;
            if (idbItems.some(it => it.dateKey === dateKey && it.type === 'slot' && it.slotHour === slotHour)) continue;
            reason = `Sabit Disk ${hr}:00 Zaman Dilimi Yedeği`;
          }
          if (!existingIds.has(virtualId)) {
            const ts = (df.updated_at || 0) * 1000;
            idbItems.push({
              id: virtualId,
              diskFileName: df.file_name,
              dateKey,
              type: mappedType,
              slotHour,
              timestamp: ts,
              dateStr: ts ? new Date(ts).toLocaleString('tr-TR') : dateKey,
              reason,
              data: null // Seçildiğinde load_desktop_backup_file ile tembel (lazy) yüklenir
            });
          }
        }
      }
    } catch (e) {}
  }

  const todayKey = formatLocalDate(new Date());
  const yesterdayObj = new Date();
  yesterdayObj.setDate(yesterdayObj.getDate() - 1);
  const yesterdayKey = formatLocalDate(yesterdayObj);

  const enriched = idbItems.map(it => {
    if (it && it.data && Array.isArray(it.data.students)) {
      cacheStudentPhotosFromList(it.data.students, false);
    }
    let dayLabel = '';
    if (it.dateKey === todayKey) {
      dayLabel = 'Bugün';
    } else if (it.dateKey === yesterdayKey) {
      dayLabel = 'Dün';
    } else if (it.dateKey) {
      const parts = it.dateKey.split('-');
      if (parts.length === 3) {
        dayLabel = `${parts[2]}.${parts[1]}.${parts[0]}`;
      } else {
        dayLabel = it.dateKey;
      }
    } else {
      dayLabel = 'Geçmiş Yedek';
    }

    let typeLabel = '';
    let badgeColor = '';
    if (it.type === 'base') {
      typeLabel = '🛡️ Gün Başı Koruması';
      badgeColor = '#3b82f6';
    } else if (it.type === 'latest') {
      typeLabel = '✅ Güncel / Kapanış';
      badgeColor = '#10b981';
    } else if (it.type === 'slot') {
      typeLabel = `🕒 Saat Dilimi (${it.slotHour || 'Gün İçi'})`;
      badgeColor = '#f59e0b';
    } else if (it.type === 'pre_restore') {
      typeLabel = '🔒 Geri Yükleme Öncesi';
      badgeColor = '#ec4899';
    } else {
      typeLabel = '💾 Sistem Yedeği';
      badgeColor = '#8b5cf6';
    }

    return {
      ...it,
      dayLabel,
      typeLabel,
      badgeColor
    };
  });

  const typeOrder = { latest: 1, pre_restore: 2, slot: 3, base: 4, disk: 5 };
  enriched.sort((a, b) => {
    if (a.dateKey && b.dateKey && a.dateKey !== b.dateKey) {
      return b.dateKey.localeCompare(a.dateKey);
    }
    const oa = typeOrder[a.type] || 9;
    const ob = typeOrder[b.type] || 9;
    if (oa !== ob) return oa - ob;
    return (b.timestamp || 0) - (a.timestamp || 0);
  });

  return enriched;
}
const getRollingBackupsFromIndexedDB = getDailyBackupsFromIndexedDB;

// 4. Masaüstü Tauri Yerel Dosya Senkronizasyonu (Kotası Yoktur)
let _desktopNativeSyncTimeout = null;
function syncDesktopNativeData(stateJson, immediate = false) {
  if (typeof window === 'undefined') return;
  const invoke = (window.__TAURI__?.core?.invoke) || window.__TAURI__?.invoke;
  if (!invoke) return;

  if (_desktopNativeSyncTimeout) {
    clearTimeout(_desktopNativeSyncTimeout);
    _desktopNativeSyncTimeout = null;
  }

  const doInvoke = () => {
    try {
      const apiKey = localStorage.getItem('sinif_asistani_gemini_api_key') || '';
      const nowObj = new Date();
      const dateKey = formatLocalDate(nowObj);
      const slotKey = String(Math.floor(nowObj.getHours() / 2) * 2).padStart(2, '0');
      invoke('save_desktop_data', { dataJson: stateJson, apiKey, dateKey, slotKey })
        .then(success => {
          if (success) {
            console.debug('[Masaüstü Yerel Depolama] Veriler yerel disk JSON dosyasına ve günlük pakete başarıyla yazıldı.');
          }
        })
        .catch(err => {
          console.debug('[Masaüstü Yerel Depolama] Kayıt bildirimi:', err);
        });
    } catch (e) {}
  };

  if (immediate) {
    doInvoke();
  } else {
    _desktopNativeSyncTimeout = setTimeout(doInvoke, 150);
  }
}

// 5. Masaüstü Tauri Yerel Dosyadan Veri Oku (Sınırsız Sabit Disk)
async function loadDesktopNativeData() {
  if (typeof window === 'undefined') return null;
  const invoke = (window.__TAURI__?.core?.invoke) || window.__TAURI__?.invoke;
  if (!invoke) return null;

  try {
    const rawContent = await invoke('load_desktop_data');
    if (rawContent && typeof rawContent === 'string') {
      const parsed = JSON.parse(rawContent);
      let dataObj = null;
      if (parsed && parsed.sinif_asistani_data) {
        dataObj = typeof parsed.sinif_asistani_data === 'string'
          ? JSON.parse(parsed.sinif_asistani_data)
          : parsed.sinif_asistani_data;
      } else if (parsed && typeof parsed === 'object') {
        dataObj = parsed;
      }

      if (dataObj && typeof dataObj === 'object') {
        if (!dataObj._updatedAt && parsed && parsed.updated_at) {
          dataObj._updatedAt = Number(parsed.updated_at) * 1000;
        }
        const stuList = Array.isArray(dataObj.rawStudents) && dataObj.rawStudents.length > 0
          ? dataObj.rawStudents
          : (Array.isArray(dataObj.students) ? dataObj.students : []);
        if (stuList.length > 0) {
          cacheStudentPhotosFromList(stuList, false);
          restoreStudentPhotosToList(stuList);
        }
        return dataObj;
      }
    }
  } catch (err) {
    console.debug('[Masaüstü Yerel Depolama] Okuma hatası:', err);
  }
  return null;
}

async function loadDesktopBackupDataByFileName(fileName) {
  if (typeof window === 'undefined' || !fileName) return null;
  const invoke = (window.__TAURI__?.core?.invoke) || window.__TAURI__?.invoke;
  if (!invoke) return null;
  try {
    const rawData = await invoke('load_desktop_backup_file', { fileName });
    if (rawData && typeof rawData === 'string') {
      const parsed = JSON.parse(rawData);
      if (parsed && Array.isArray(parsed.students)) {
        cacheStudentPhotosFromList(parsed.students, false);
      }
      return parsed;
    }
  } catch (e) {
    console.warn('[Masaüstü Yedek Okuma] Hata:', e);
  }
  return null;
}

// 6. Masaüstü Veri Klasörünü Aç (Windows Explorer / macOS Finder)
async function openDesktopDataDir() {
  if (typeof window === 'undefined') return;
  const invoke = (window.__TAURI__?.core?.invoke) || window.__TAURI__?.invoke;
  if (!invoke) return;
  try {
    return await invoke('open_app_data_dir');
  } catch (err) {
    console.debug('[Masaüstü Yerel Depolama] Klasör açma hatası:', err);
  }
}

if (typeof window !== 'undefined') {
  window.saveDocFileToIndexedDBHelper = saveDocFileToIndexedDBHelper;
  window.openDocsDBHelper = openDocsDBHelper;
  window.openAppStorageDBHelper = openAppStorageDBHelper;
  window.saveStateToIndexedDB = saveStateToIndexedDB;
  window.loadStateFromIndexedDB = loadStateFromIndexedDB;
  window.getDailyBackupsFromIndexedDB = getDailyBackupsFromIndexedDB;
  window.getRollingBackupsFromIndexedDB = getDailyBackupsFromIndexedDB;
  window.syncDesktopNativeData = syncDesktopNativeData;
  window.loadDesktopNativeData = loadDesktopNativeData;
  window.loadDesktopBackupDataByFileName = loadDesktopBackupDataByFileName;
  window.openDesktopDataDir = openDesktopDataDir;
  window.loadStudentPhotosFromIndexedDB = loadStudentPhotosFromIndexedDB;
  window.saveStudentPhotosToIndexedDB = saveStudentPhotosToIndexedDB;
  window.cacheStudentPhotosFromList = cacheStudentPhotosFromList;
  window.restoreStudentPhotosToList = restoreStudentPhotosToList;
}


const DEFAULT_STATE = {
  "educationLevel": "middle",
  "students": [
    {
      "id": "std_m2",
      "name": "Zeynep",
      "surname": "Demir",
      "number": "502",
      "gender": "female",
      "parentPhone": "05558887766",
      "notes": "Grup çalışmalarında liderlik yapıyor.",
      "branch": "5/A",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z"
    },
    {
      "id": "std_m3",
      "name": "Ömer",
      "surname": "Aslan",
      "number": "503",
      "gender": "male",
      "parentPhone": "05557776655",
      "notes": "Kitap okuma hızı çok yüksek.",
      "branch": "5/A",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAACcCAYAAADWMoFpAAAEDmlDQ1BrQ0dDb2xvclNwYWNlR2VuZXJpY1JHQgAAOI2NVV1oHFUUPpu5syskzoPUpqaSDv41lLRsUtGE2uj+ZbNt3CyTbLRBkMns3Z1pJjPj/KRpKT4UQRDBqOCT4P9bwSchaqvtiy2itFCiBIMo+ND6R6HSFwnruTOzu5O4a73L3PnmnO9+595z7t4LkLgsW5beJQIsGq4t5dPis8fmxMQ6dMF90A190C0rjpUqlSYBG+PCv9rt7yDG3tf2t/f/Z+uuUEcBiN2F2Kw4yiLiZQD+FcWyXYAEQfvICddi+AnEO2ycIOISw7UAVxieD/Cyz5mRMohfRSwoqoz+xNuIB+cj9loEB3Pw2448NaitKSLLRck2q5pOI9O9g/t/tkXda8Tbg0+PszB9FN8DuPaXKnKW4YcQn1Xk3HSIry5ps8UQ/2W5aQnxIwBdu7yFcgrxPsRjVXu8HOh0qao30cArp9SZZxDfg3h1wTzKxu5E/LUxX5wKdX5SnAzmDx4A4OIqLbB69yMesE1pKojLjVdoNsfyiPi45hZmAn3uLWdpOtfQOaVmikEs7ovj8hFWpz7EV6mel0L9Xy23FMYlPYZenAx0yDB1/PX6dledmQjikjkXCxqMJS9WtfFCyH9XtSekEF+2dH+P4tzITduTygGfv58a5VCTH5PtXD7EFZiNyUDBhHnsFTBgE0SQIA9pfFtgo6cKGuhooeilaKH41eDs38Ip+f4At1Rq/sjr6NEwQqb/I/DQqsLvaFUjvAx+eWirddAJZnAj1DFJL0mSg/gcIpPkMBkhoyCSJ8lTZIxk0TpKDjXHliJzZPO50dR5ASNSnzeLvIvod0HG/mdkmOC0z8VKnzcQ2M/Yz2vKldduXjp9bleLu0ZWn7vWc+l0JGcaai10yNrUnXLP/8Jf59ewX+c3Wgz+B34Df+vbVrc16zTMVgp9um9bxEfzPU5kPqUtVWxhs6OiWTVW+gIfywB9uXi7CGcGW/zk98k/kmvJ95IfJn/j3uQ+4c5zn3Kfcd+AyF3gLnJfcl9xH3OfR2rUee80a+6vo7EK5mmXUdyfQlrYLTwoZIU9wsPCZEtP6BWGhAlhL3p2N6sTjRdduwbHsG9kq32sgBepc+xurLPW4T9URpYGJ3ym4+8zA05u44QjST8ZIoVtu3qE7fWmdn5LPdqvgcZz8Ww8BWJ8X3w0PhQ/wnCDGd+LvlHs8dRy6bLLDuKMaZ20tZrqisPJ5ONiCq8yKhYM5cCgKOu66Lsc0aYOtZdo5QCwezI4wm9J/v0X23mlZXOfBjj8Jzv3WrY5D+CsA9D7aMs2gGfjve8ArD6mePZSeCfEYt8CONWDw8FXTxrPqx/r9Vt4biXeANh8vV7/+/16ffMD1N8AuKD/A/8leAvFY9bLAAAAimVYSWZNTQAqAAAACAAEARoABQAAAAEAAAA+ARsABQAAAAEAAABGASgAAwAAAAEAAgAAh2kABAAAAAEAAABOAAAAAAAAAJAAAAABAAAAkAAAAAEAA5KGAAcAAAASAAAAeKACAAQAAAABAAAAtKADAAQAAAABAAAAnAAAAABBU0NJSQAAAFNjcmVlbnNob3SduDnPAAAACXBIWXMAABYlAAAWJQFJUiTwAAAB1mlUWHRYTUw6Y29tLmFkb2JlLnhtcAAAAAAAPHg6eG1wbWV0YSB4bWxuczp4PSJhZG9iZTpuczptZXRhLyIgeDp4bXB0az0iWE1QIENvcmUgNi4wLjAiPgogICA8cmRmOlJERiB4bWxuczpyZGY9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkvMDIvMjItcmRmLXN5bnRheC1ucyMiPgogICAgICA8cmRmOkRlc2NyaXB0aW9uIHJkZjphYm91dD0iIgogICAgICAgICAgICB4bWxuczpleGlmPSJodHRwOi8vbnMuYWRvYmUuY29tL2V4aWYvMS4wLyI+CiAgICAgICAgIDxleGlmOlBpeGVsWURpbWVuc2lvbj4xNTY8L2V4aWY6UGl4ZWxZRGltZW5zaW9uPgogICAgICAgICA8ZXhpZjpQaXhlbFhEaW1lbnNpb24+MTgwPC9leGlmOlBpeGVsWERpbWVuc2lvbj4KICAgICAgICAgPGV4aWY6VXNlckNvbW1lbnQ+U2NyZWVuc2hvdDwvZXhpZjpVc2VyQ29tbWVudD4KICAgICAgPC9yZGY6RGVzY3JpcHRpb24+CiAgIDwvcmRmOlJERj4KPC94OnhtcG1ldGE+CmwiElIAAAAcaURPVAAAAAIAAAAAAAAATgAAACgAAABOAAAATgAARLyAPmFsAABAAElEQVR4Aey9B2CV5Rn2f52dvRNGkLCnyFIRUNw4qlarVm2to1bUqjhwT7R1VsFdt+KsE0UtDhy4RwVFRLZsCNnJydnj+91vOJYqtp//718xNi8k5+SMd17P/Vz3dY/XFQ6H0+pYOs7Az+QMuDoA/TO5kh2H4ZyBDkB3AOFndQY6AP2zupwdB9MB6A4M/KzOQAegf1aXs+NgOgDdgYGf1RnoAHQ7upzpdFoul6sd7fGPv6sdgP7xz/n3bjGVSsl+3G63A9zNwWtgtmXz1753Rf/Db3QA+id08TOg3XyXMq8ZyDuW/3wGOgD9n8/RVv1EBtCZx4yFzjxu1Z37CW68A9A/oYtidMMWA+u3AfttQNvntvSavf6/vHQA+id+9dOptOxfB+X4v7tQHYD+N+epzQJ+S1Xgz0w2l9uxqG1WVS447jcfdSnFH5k/M4/fbCph33Ep7eGdtv/OW42hkJqbm1VfV6f6mhq1NDcpFovhKCaVCsfk9ngUyMlWVla2CgoLlZuXr7y8PJWXd1JBQc43q3ee2EBwsw1nS5ld4y9zLtNs3+3918/z18/B4ncAerPLahfUpvrMhU0mk/JsuvAGjBQgSbqTSoIHj9cjfyzaBloDs8+/2Zq+52kqxkr4bIT1pN3y5Hu0amOdlnz1hebO+0Qfz12klStWa/WKZWpYv/ZfVmLwS2z2isufo6KifJWVd9bAPkPUp3cP9ajqqi5du6hXj56qququ3Pzstm84CklaCXbc7TxPgOcsUM7AY1BmKE4ikZCHQfNturPZZn/yTzsAzSUyABt4N5/WN38ugGw/acCc3mRu3S6fQnx39fpWfTXvcy1ZOE/LlyxU/cZqxaIR+YFfNB6X2xdQeUVn9Rs0SP179VOPbQeoe++e2lhdp9uvv1rz3n9PwQ3r1LSxRiV5Ur7PrYLcXOVmeZXjccvrYrtY1FasbZL9jMTTigPMSJz1J6MKx1OqiUiNLVKQ/cktylVZtyoV5ZVo+JABGj1yuMaOGafeffs41pqx5ByDQd0OxWYAO1avt81iZwY1b7XLpQPQmy5bxipnrmLGShmW7cJjzNQaCgP8lJYvW6rHHntUs9/7UE1NjUpEwvImImpprFMyipXn84FcwBJnHPDcxx85ufmKpVzy5mSpqldXtdY1qHHtanUOuDWwJFcFqYSKAyllA+iA1y2/zyMfYHZBN2wweeVxdi3B/sTZQBzakkgCbsAeBOQbw0ltZAKoZZsboSe1LSGFvWw3v1T5ebkauu1g/fY3R+gXB+xvKJYrCwvNsvlx2/N/GcjOJ9rXrw5Ab7pe32eZwIgD5FUr1+q5p57WjOlPav369QAtrgK1YkWlirxsVRZnqyI3SwVQEU8iLl8qBK12KwYAI6A6xJNgNK5GVtiY9KipOahcPjuydxnfs9HSKo/Px5TvldtGj9lTAGb7ZRbaBcBtqKT42xldDmd3y2BZknArnEgyY2DJAXpr0qx3Sp/WprS6Ja76Zgai28dgylVp52469tjjdcivDoCyFMG9CzZto/2D2S5lB6DtLGxaNueT9tLadWv11tsf6Nknn9D7772tdGuzinL8KgJ4PTrnaUhxGorggl7AqQGdOxlXGkCZK5aFpYUmM70bVXAJZqAEltbNiwFftlqhDCGAH8hyKZsVuF3wdccK8z3W5wDZaA7PDd7+OJSIdXkYJGnWx+bsU4ryWjMW3Qsl8bgSSgJsV9roE/Qj6VI05tay1pTmbohpSTClhqQXuuIWvqXOOutMHXDAARoEHfJxTD+HpQPQm13FtDlIIGEjPPj9Dz7UtIce0Rsz/648qEB5dq62KXBrGEDung/PFRYR8BolATuOr+dyt/1hr0VT/jZDaog0WAI4A6YHy55lwMcpMz4bZZs+tunH0pujKJcHO2tAblMo7Nv2dRffcfPP68GKsy4wy0+a7cLr/Th5fNecvgTWOcnrPqy/OxQF5Fh16EULzmhNLKWv60Ja29CiBaEchVqDKikt08knn6S999xTO40e7WyuPf/6nwK08U+voQpvPgMyR25LwwPcATWGo7rznml6afqzWvzZR8pyRbVTtyL1KvCoND9LuRixAHDzw3e9ADGa9mGFDYSslP9QZECJ6WQ7AV4wYDqLcVPeM7yn4cVgkb+9m6w3X930Mb+hlO+YmmLUwj7r5otu6EXY42d9cHX2NRsLi81WGBqSYKX+aArlhZXwOQ+OpBnvOFNCyoBv+wcPd/G+h8+aJU/z94LGqKrjHr2ztBGgS1U9+2jXPcbr4gsvVPfKMucYMrvPDnHibK22Xfv56S7/U4C2a+5cDqxYPBpF1/U5F9+Fh//VkkU6a9J5+mLuHMUb6zWoU54Gl/u1XalPhX4oAwBLmcQBeB2HkUcvlpBXHHpgl9i55JvA6bzxPdfdSInth33XFrPHGFd06TYw2kxhgDaK4cZy26zhTuUpqga5cD4D0IiAK1etzBxxH5+L2kBKKhDwKj8broxgEcbxS+As2vgy55HVtVEVtuoB+OlYkwrLilXjLtJT/1itRbVNSmcVq1u3npp82WT94hd7890EA4FhyTpcPlNB2o7f2emf6K//KUA7lsZBEdOzmR8AE2yN6Z577teU669SOtqsUn9MwzsXadtSv0q9SaZur+PYGbgyygdPubQAwy60AdLQwsKf/3FxgAygzJKbJW5z+tq+Bnlw9om3nW3ZNgzsBvmsNPvhBqT8lUp4lev2Y21D7FsC9SSHARBXXi4zSXEO/BhnNBFDzDBAw+HZThy6EUeajMUSAJyBnYOOneVW55Icxf1Zmt+U0l//vlh1SI15ud114knH6KijD1Vlly6swwewAbTtlx3AT3j53wI0TphZmwgWLwuOuWrNGl16yRV6AfUizxfR4Io8jeqWo+6oDn6CIDFAkPJyMbHkBioDdAbMjvU0k2//fyCgTRpLMO0njIPbOliMWiRd7JxDMdiOmWbec0DPY44HcAKmFoC9eH1IZQRNumXBx43L+woUjYaQB9MqK85SYRFgZ7QZ7YC1O+tP82XTxUMM4BgOphcd3cv2SgF0aXmhqqNJtfLai58s12tfRdXUENH4gw7V5Zf9WYMGVzFwIg5P9zKQfsrL/xagw4i0BCwSoPLVN2frsvPPU/XyxaqAUuzS1au+5TkqwSojFSiMZWtMmnrgUa7fzFIbmO1imuX8T4DOgPzbF9+cNMOqBUcSZipZjPf67EV4qkHQMG60ld1gsNgPA8yXlJ+Pt6b9enVRPfTDpe27Zql7nldZaNytkVasftSxziWFfhUUBRi8SWc7XgaQC2fTZVSD9Zrz6CUS02hRy3xC6KVF8ruQGkP1HHdcTyxz66PPg1pVl9CAwTtryh1XadSOXdkzBrfybZd/ssv/FqDBc11Lix598nH9+fJL5Qk3a4eKbI2qLFRVjoELdQC5Ic2Fb4omFOHy+QBgAMCZZbYlA2b72wU3/T4L/e8B3Rbtc0Lrlp8BP80K+MjTMKUiqWAISxo2Cc62CH9m+61QixKz6GjYi7G20+fVqjIvoBEVuepbCp9nv1N8JsEslJftVXlZPsEcIyy2EoDLrhqg7ceWPK9fQShJExo2o0UlAeTDZFixSEiJvCJ9sTGgB2ctRRWJq1PPrrrg8rN11KHH8s1NJ8JZy0/v1/8UoCMtaV1z4190111TkbyC2rVnsXYu8aowHpYrkIOUhvV2LjxsFktlqkYs4WK6BVQG4E0Xs41P/3tAZ1JBv33J3SQkeVEbzEIbnfAD6GyE6OxAQPlFPkVRYOobgoSy4cuoD14CLR4A14gBL29sxbym1VrZTdPmrFITQZN+2QFtXxJReWkeWrJHrSg1GGR1KStURSessofEJrbDOHE07LYQN/SmuEo5qYg80RYlkfdS0KqEPxeCgmPZ2Ki1AY8+Dyb08OzFWrEhqYEDd9C9996nbYf0/vYh/aT+/tkB2qZsm1fdJsXZFMuFTMP7knjsp11+tWbcf4fKU03au3uRBpRlKwekpvh8minfrC545pf9Rubib3uP+AQgbLPSBo4EfCAODzWtN7M4chhfs+07X2c6T8NR3Uhv9s+spDlothFmf+f1lAVT4LqlxbmEp/3K8mAhY15tqPOoIRjHWqMjsz2jI9FUVC3eYpUlWolCxvTChrTeWtmifDj+AMA3qhsWFgC7E351i2Qr7o0pr6tfhVCSJM4kUR/2AfoUKJDXlwMXX6eWls7qjK/nzQsqZkoIPLoJB9CHDBg1a86IWr2+QY9+0qwvW7M0fPTOuvWWG9S7f18hrnCwZLNwSDF3NsOgTbnh1a26/OwA7YSJAVIKACe5QN4sAgjhsC6+9ApNe/BedSIyt3tVgYYXYinjWDOjGFhmR2bdwqVoU43beK4B3gBtaoE5dGbtzFE0XmxL5n1LInKmeYM3oLWcZvubTzJwXI5D6PGmlQs1KCzAOmcTI0Qg96ZbscoBbdjoUk0jswaRP5+9zgiIJxDtfEUqTYSUFY/o41CWnlmE9FaUrVi4ScMYfbsNKDM53bHipmH7/Wl1Kc2ByjAoOG7bBz/5HX5frkJNawm9R/VhQ4XqNrZq9LbZWOm0KpgZgswgrTEbHDjRDNx5DW7d/kGtNgQjOvb43+v8S69SN2YAXxpAMyvEXAGHXbedBTazFZefHaAT0AcDRxKu6cF6BVtadcP11+uvd96pIizK2F5FWDOcoHAjUhTTMdqtm6CF17jGFpY2QFuAo4172kcyVtosrs8oAWBqc96wcjwxQMMk+OF70Ba70GwKdcG0bCy4BUMIjVeU5iobJ9VogcuJrsSVivlUV5OCcoQZNAw4ZgHgSPAlSsZdjrKjYSS8pFb7CvXInHr1HdJDi9euUqA+qN2LCtQH3625IKEAlraY7+Vk4wOQcFJcQqgHLu7HmvoD2fKtW6XVWPagK0tPf9isQpKmDh+SzcwRI1EqTAgnALuB03MsremAPlwT18MfrVRjKK1L/nStzjn7DPsEB4emD6DNQncAegsA+n9+KR4iQGGgyXEicq+9NFOnTDhRMTz4I3sXqhcgygIcWYDITQ5EDECmyXn2WRbRFhYgyKsm2bW9aRbZQGuPcQaBBT18AMUBObzYhQU2IuLJSsOLvSTgA0a+G40k1dwadcLS5gDmQjGyAZTRDxdW3Fk/AyDSQm5GTZzAT1xBKEfSH3DC6NlELVNwHw85IG5oUIs/T9Pm1mjk0MHqTZL/1Dc/Ul/UmN07SWVd3coHuG4cPg8W2366VQJvjtdnEUdmljTFA83o2aFko1Y2pvX3d0OqxEEePdKr3jZzZWfB3f1qQbeOMRhNZnxhYUhvLA0q7s7VzFlvadt+vaEvdoY4DmcG2sIJ/JFf+tlZaCXCiiAPJD15+vzzz/WbXx0sV1O1xpDVtmcF+RXwQggDVR+oAoAxgpU1x8vnKArfPfsZQGfC2I7sxvdManNBbZykef5OAeYoYDNwFxfmypcH+IyfQi3MfFuCUpTUUiZyxyrbIIlbCB7L7HUsPLycz8SaAWstVSpQmkS+Xwvr45q7Mqy9+5Fiyn67CJnHLOmI7z69pE7l+dvo4V8dqPEvPaevV63RMKjFDsiPfYvzGFQcF55tjKBLNvSmiP0qQBmJM02EA5XKCc5zMgnTjS4tqE3rMShMaV6WDh5SoBJPQgVY9nTAL+YN5bnjavLm6aH3N+iN+S0auMMozXrlNRQajo8DtfD8T2H5+QFaMSegsK6uWfvutRc5x0s0rlu+dutbrEKsTdK0WRwxD9YKekh4OIUsB4f+vgnTnDqm+DZezLXjwpma4IVT5CCzWUKS6cmt5CAbQAvziMAV5shteZ04YialGXid7CUHzkCaddpnkziXZuntb1sMqOFGhltTnOgfaaYoGE/PrddyUk0PH1Cq3jkMK/hvlOBKItSsV9dG1JTM1XNH76u3G5s0efpbCkWaNYASrZFlPg2uKoKnZ6sJHyIKfbF97VlVipyHlUa9CeI4FtduVF0sT2ugMtW1UT36UVDb9S3QQX3zlJcOygUV8eQGCOBEydOWFjb7dNsb67Uh6tPEiefooovPd5QhrzPFOIexVX+1W0Bnpv3M4z/PYkJ1zS264OIr9di9d2pQ51z9ejA5Cr4o4GWqBYguOLaFvpMg2g3eLIvNQGXgMlybY2lEw7E5RjX425QNe8/UjuwsHxwYeYvsO7OuUQZKY3Mr63CprCQf6w+7hFum+IGoO7tmDDNFoMZWbPts22BVDlUxYNsAicOx67DIiSZKoRhiCyMxPbUQ5YO/hpWktH+vAiiCRyEA7Y8F9faGhOZHPbrzuHEaGMnVM2trdOXMt3H23NrWH9HuPUrVjQqWSDRGth0aNdssLyQYU1XCuVivQLhQDS5C36l1goFoQ1OuFq+q13vsw1EDCgn/xxUx3k2YvLCQkjOczxBU7pmv4nr2ow2q7D9Ir8yapYqyIsccZFj0d6/JP6/Of/tZuwS0nbBMyZQ9ZtSGzMl68MFpmnTOOarwteq8PbdRr+yU1taFyVXOagMQ33eAxRfMSWuT7SxP2RxE057RgLGg9tyy4gzo5rQFiChmwXtLinLgwEzlcE0DcxyqYclEJuNlZ/kBO2FlvMHWcIT9NDWkzaJHKWExru1E7KABBnaz/MaN3UiLvvoWfYbClgx71Cse0OurqjXL00lH9cjWvXNW6oLhFQzARpxDigrIrXitOqE3KVO5dcKh2q9/D0VWbdCF77yvp+bNV5cQAaOKLG3fPUudcPQ2MmDCniKVwIuLCPN7siLMNIgU7BuHqiCac0swpmYkuwcXtpL7kaOjB5DvzaDtBB/3dQbQ0I9CCEhDk0sXvrBWXyWyde0tt2vi0btzoqgfs8IzVmbXx2oTN3ekM9fmv/3YLgG9+Un5dlL+qjVr9Yv99tOqpUt0xOgu+sOOFfKGW1QbdqmuNuJQDEvWsZ82g4zZ5X+K6disr0XlTGaz7DXnDZBv+ce5ZLHlw2n9yHxuUy8cqmF0gk/ZijY9mlNoltqcrxhAzwDaEvPtbxtL9vG45USzDbvoZrl5S421rYpECLsHCpXV2qLbP2/RsEEDtWvvEl360seatF0ZykIQK0mVCt95fSOAro7phuN+oQN2GqTG5evV0ODRJU88pw9WryM3pUD9Onk1oNSrfqgZNQzY1ly3SlFEvPlJZeUQnfQza+FHWCJTM4GaKLPE/LqUHl7apEN7lmmfTkmtJ4paxsAuIKReSOJTGNA/tzimu99fr/1/eZTunnKJSrr24Axw7jhAMzK2bI2C23YPaDtxdhJtSWIdfnP8BM2c8YxGdM3Wnw4doHIsWhg9en2riwLWVnywNmnNKIQB1VIuc+GqLnI4ovDpGD+mMactz4ELlJWVgnNieVEm/NT/WU6xZcWluWgpgGCAtMQiA6xRB9sXxwpDGey5w5F53xaz5OY8gQ0cxDbO7UdahMgAxIiayfhP12P1eX8JFvzxzxK668Ax2qZPJ/3y9uk6fSB+QCCmMLtWCAd+szqp19a1avJhe+mYQ3bRxrpqeVckVbMyqInvztL8NavVj/KwMZXZ6gGnLkIqTDJgmqhWh0ZTSBvAD/A5+2+DqhkrHSPs7sHPuHmDS7Ub4jqjJ2ehOwM6GhCSt5P4JII8i8J+3flOrap5nHbXI9rvkL2dY7RfGVBnjj9TgPvNB/6LT9o9oM1CZ6a2OXPm6JcHH6JgzUZdf8xwbZvdJDe5CYGCIq1v4UKvhShifY1KeOGZAS5wTg5BAeQuD7kMxmEtnbQ1xLyf8kAvAui38FX/Jh4MLi36Z+C17XpYkVk3Uzq+vUSQ6Ww6N7phi4HcCYezDhsAsThqC98zSmP5GRs2UoPIbFDfHFCumjStFs4bztdDR42XBw153DWPakLvAnUppj6RVRaQA/0GHHrW2qCuPHS8TjhwrFa7mviOXyXVLr2zZL4mPfsqud0tWOhcdSqVRnWCKkEr6kkbzWLbWQxQUz1yoElRBn0wZHniDDqkz08jZXpySaNGFQV1TL8KrWcQF3MefJScQcu1ks++/nVKM75o1FmnX6Errj6P4/3nWbBjdY6XlzoA/c/z8m+fmQXIWIEg5URXXvkn3X7rrTpkeFdN3K2z/K01qifDLiu/SI1NYTXVRxw5zAIvhQVZKsFBsrzkJDKfOYuszsmFaGmJOk5aSXE+chf82cqcDJC8n9mmPfrJseDr0AWUiU2gNmNsnwu1mlQWcKZ0OwhTQux1C8LwCT5vdMSmZyJtWOY6qmfjNJpp8hTCy6P665f1+vWg7pp81IGqY907T75bx1blqnengEM58pj2XwfQb2wI65rfHqTj9t1R9akGNVAIm1ofVsnqBj303mf664f/wCcIa3B2jvoUpcn58KkC3d0Gk2ngeTnMUFjpKGIz0jf7aQpMRHmuYl29oF5BIpPXDe2uOm+r8qBbHoDqIzMvATX7oj6lZxY0y182QNOff0L9+/R0rleGgmXOVcbgOG/+l3+1awttJ8xAYdb200//oWOOPU7x6nW64tDBGpRPBUYyoggBCNRhJZG1NiJLWcJ+NhfRkuDBMHYHS8J6EO8c62sXOgG/NScwCzriBE0AYpt1ZXtQEfu86dFGMYy2mCbNS44UZ7TCKEuEUu+C/BwAE3D4uvFnW/io6Su8Zo8WcCEq2BhXGI4fCpJ8xLT+4Fc4aa1e/eXgPtp7j5FaESvTHudcp99sk6NB3Qnls82c1qRehz+/tTGuy4//pY7dc4gCLUG10gekkY0EVtSotrpGf3r1I702d6kq2I9e5E8PLAuoDxbbzpv5AqaVO5aV40lxbHZ81m6hOCum11bH9PflEe3fN197QVnC5kVybgI4seaD1PLZRxY2aVF9TG/MfkPDtxvi8OatWXDbTgENFHCo0gmT4CJOs5UrL/uLbr75Oh23U2f9Zvty5SRbnYhhA9EwJxc41EKbrSReO70qmHItoJFiHQkUDUumBwKGN4DJepHbrNoqjWNnAIyT3JOk6NUXgaKQ6J4iByII8tKgkrehLvY546D05ghayDqJA5XFgCDRh1FjdMOseFv6JmCAH7stWYjwdLDZo5p6Kk9QTEjm0ArA8devXBrfpVy3HDZEOUN7qDbWRbucOVlHVALoSnRoeHR+0KOZq5N6jxD5NScdrF8BfO/aes5HFk4l2wy1qnbFCnJCpAueflX/QDHpT23kzigVnXoEUID8DqCNQtlwNm7vwWSn4dJRQq2JAG1rQj7d+Hkryk1Sl2xbTjicQclx4jkwEtHKsfRPfR3UR+uaNe3Rh3Xg/gc49CJDMczgZKy1c3J/hF/tFNDMjSZ7RennltWo+StWa5/RBys33aSL9y0ni85HtHDT2TPTySXj1JL4YxFC0iStfQB0AXNDYnwMQDKVEiZOAH6K9wAW67bLnIIsEoQxa+22bDRfmEuPJJfIIeOtSSkUAuIpSpLIk4JzNzSHCGzEGDDIbr3ykL6SaMBxrKEpG+ZQMiXwGCdbzsP+JyM+nEEcwpYIIGpWhP145IukWpI+XTt+kH45vLcSVQNUHYpo3KRrdWiXAg0k/zmSW6tiNOPHFrq0Ij+iaSf/SiOHD1OE0LqbQebHwhqQXPT6aKyp1gdr1uu6Fz7Wsg0NqmIwDytNaziZhgE7F46TyzGzj15yNwgJ0W0kJcaZyl1+TZlfrZqgX0f3hLLkM3PRtCZsWYLmWBJTf3l1VLNWNerYCafq2muugWPbeW1bOgCdORP/8XEToAFWY2uD7pv2sC654HyN7F6sy37ZRTk4XMDQWYudVFucR55mAULLS7CAiEUNTRs2WmsR6ii1eXaB3e6I0wnJG6NSJEkIGUDH0W4bcnO0OupHwnKrf7RJTYCjCcMahi+HGUERBkwuuc1llnSUDa1gEJh1NnphVs0A7WKaj/N6hNki2AyQ2deoOZZUYL+8vFWfBEPatfM26OfD1GloHxV4OuvrRK32PneqDu+Sr0FEPZvTtfIFczRtPjp3lyw9d+Fx6typC4lNFpBhTLJ+dplzkFRtUw00rFlfLarVBa/MJsLXpOGeHI0qIxOvPIv9NACassN+YoD9WOkUVttAW4iW/siqkJbSsGZsvktDS6ScAjgRIXEfgPbA/z8kbD5zZaPG7rG/pk2bhsFo68hk53xrLO3SQrdVYUAVAGALoeJddhur5uqvdMTYUu2JJQnA7dpgvAnInFkDtIWtvcYhuGCmBTuANinNuDCvxdwFVKnwnB5EOeRT5zBuwgC4nsaIr3yxUcvWpnX0qGJ1r6DLEeHlZi6mJR0FAbSFvpmNURNyVVFB2y+UAoOxgZnsJ+faGqDNOrfw+UgjFSPBFqw+2jjJ9TW1WXp0aSslUAnddugoDevZSYFBIwmkeLSucYX2Pf8OHVmZr15QjlC8GSpboDs+Wqtt+nbTmzeczsDg+Niek8pqx8rzKIMzGoMyVDcq2pjQtM8X6eqXZiubIM5YrO2wHgUUyhIwgf7YfsYZWLavfr5nOrklQb3T4tOsxY0aCqBHFZL0RJfTADWL2VA1ouFaECdbj1YIvQYP1Ssvv+wAemtYZucE2xlvj7dGdpLuyZHwwkE/eGeRfnX4nuqRH9W5B3ZSKVbJA/fdEqBNZjAgWx4HVw6Qt0lLTimUATxNYrzZdh/gxMQl0a7fJtn+2ffrVILFuujIrirCwomBtAErHq7hBEJVYlg3483ZOJolFKnm55JABK2xad/0bJskzFKbIhJCf25ohhqEAwQzIopnJYj8BTTzH0EtTgT0m0HddMSYLqqim5E3H/5MFXrDkqX65VUP6tgeuSovIXuPYtcNqWLd9/HX2m1Ybz193Vn02GtxHFg3gyZtfJ0jDHGO8pAFQ3R8qqmrUQGO5qVPztajC79SX5KKtt+mUL2pkikh89DPOcFEkApKSZidPfr1RQH6F8FsTV/QoL4lfo3ivARIXioszVIRVMyY2TxkwueXNWjAiFGa8eKLzIDkiWAgHMpjJ/tHXtopoAGIARpcTjjhXL38whMa3cul329HlhsXw0swIYPozSlHGCtqwDKZynixY7XhGxZMsY5EbqxcLIbrQ9ChmWl57oqYHn2vSV2KvDp1F4+2ycWy4kwF4b6q9amF3h5mfA2wJjeXFmO5SFhKYoUdRxSA2Hvgy+HT5hiGaaoYDhIhZEawrLdGeOoSQsmz4KqVXbvput23U69BJM/3Hi4fDWVqXbX64h/LNfHuF3VKP46LQE8+Vvt9arJeX9PAIB6nScccAGjDjC5LnDJJjlC8AYn9g0OphdcScP6cZWvJFXFrwstvaNHiVepRmK2x3cmhxlUwK51APYmwDje5IlkU3TbT8OOzjX7N+DqkzkQJdw1A1dDr84sDqkQpyuOcvbk+ollrGnXg4UfrDnLOLdraYaF/4Cg2kFhieSiyUjuMOFANG9brhD3LtAMRrDwCBb5yLvwmpzADaNtEA7V6TkYcGrRpo23SHA4kzpuHSo7cMMGNWEg1wOHdjSk9NjemAVzoX/clt7i4AGfPKltw5tCAae5JpQs7wsAwDTobPl0Jx/XRlquZQlyf03+Zz4CsBElQIQZTGI4bZzCkwswM3mZmbI+WNuRqBlN2sqBMV+05Uvv1w2J276/6skFkyK1SaahOU16bqztnfKpzBuaoCZAVx/x6aFGD1kOFXr5sonp3Q5qEN5vG7UaHi5vGzXYDhM+bA3nkcOSqM8UNodalhP9bFV0pHTzjIzWvW6GhVIfvU2VdoTgOBmWEkZlOY4GhKuHcpN5egHRXR9ib5K69ATEep7Ip6+pfTuPHrFxN/7IBPbxRl19xhU499VTl0go4A+jM4w+8vP9PH2+XFhozi4Vu1cyP5uvkI36nKu9GnTK2Sl7SLMu6kOrItOgkDGEBjdeata6pa1GIaoscnLbiIhwXgGqd8c2SgkonIclSPG26bSKsfMYrdSgfCZ03OEedsPgtJN5Y/oYFFjCugJFIIJJcDPCY1FdInkdFWa7zmTDRSS9qSRy9lsAjSgpOFhE4mAKOG4OHmcCcr2WoGy9UkzjFtH3+zsN0zM59lN21WN6CEpxQkxupHinsquMm36ZPv1ymw6p4jYqcZlSV6dU+ZRcWaN49p+BgbjpILKzJbxy2HRLoZAaBclhnqGxmtFCshX4bjQpEXXp3/pc65/G3SUbya5fe2dqtC+eDc9JKKD6fpo5uT7aWY/VnrmiSD8c4UFRGMe0GjUQyDKJu9KGHSZ9AVPd+7dKnG4J69dVXNHr0jj9qVJAj/M7SPgFtJpoLdt5VU/TwrbdobKcW/X77KjUB2opKywrDCmKxzDpa+64WgFNPemcSE1SCU1MEz4VctMlpqA/OfUyw+Dk0ZNyAA/XaklY9sySuXSnXOqIb4MWbd0YFv1nlN0sW0l8c58gAnc/MYAPFwtcm1VmjuzDgbTYH0Kph2A/LQU5b4SufX0fCxsvrEvqqpkU79qzU1P3HqFP3EhX06ul0FE1RoWIDN5HVRb86fTJgatRoFI3+JLW9uDalt9fFddHR++m08f2hSMS1GZzO4oxgxiv8Nckgsv32A2ibshLw91AwiKMIraqp1WOfrdRNr/yD9xLas3exRjGAuhNFXUKB5epIjubVRTWfCvBD+/dTv54DdfPM57UjhQv5KBmdC3zqlp3WfVj7jcmA3nrrDfXv39fZha35q50CmlMGoPc86GB9/NobOnaHXO3VrRjPn85BlVxMLGkaXdiH7GTtADbUBAGzWfWUupKBlsPUadG6th4VrAgsAGvVUhRQB7+9ZU5QzWDy5OGl6gkntopos4G2ZABt06mlmzohbABqcmCus14AbdSC1MoEwE6Zg4bJtCCMVaGkoCgbkepeJcL3WUO2+kF/pu7RV117dFWnfn1o+lJK2RPfo0zMllpSXg8+9WoNwentUwqdQn14akM2PD6ueXecrnR2MevfBGb7wuaAZj84LOiUiYZQCqS2CE3bYzyupaVDTvM6fTZ/tS54aQ70xqWdcToH+EJax+Bb0OTT1zWtKqigdvGU36qwpVpHPPgScmarRualSXRidiIqOX19Srvuva9u/+sdTr9p24WtubRPQIOqcDKk3Xcfr8WffqqTxhZpiKWPQRgqe5IVh0FKAmiEBpygCHkS5P/a1OuJqQtTZYBImqNsWBQPWhAlwyxizV0gxiEUkj99HFIR0+95OxQ5CoYfqS8DZLtYGV5unrxRGydBH9D4SdxxWhwYcMkhTgNcC0qao2qOpzEBS9B/YW2r5jTFVFXWSdeMG6kdixAKyWcu7dwZ8JFHjWriJmyPKddyIn1Hnnejxlck1IM40tu10kd10u/2HKFLjxxHg0WS67Hk3yybATrlpHHaYGTQcgQp9iduTRyhUvm+Ks378G29/uVi3f35CrLmGBSpIHcRoMCWp0FoTY/uNJj5zYEa25kQPgPh14+8pTlfLtJeFUmCKl6txDLPhm7ccctNOv7Ek77Zha35pF0C2qjEgmVL9OvDDlHj0mU6Y9ci9QHFTcgT5V2o6aPvW9Tye5HHWqy/BdbHWnp5uVil0A1znsxaG5itQ2cjqZvWx84sKgZdt84P0n0oW6fvVC4/3r7Zb1syQM48OrIcltqUE8cU8tskK0vaj0O0PTy6sZ4peG0EztzMtr5cH6UixOXkeVyzW08d0KlIzRX9le7fi0oTpD5SSa3amhHGxJHSB1SQnHrN/fpVT7L+2JeHV+N8Qptun3ioyrtVqdi0Mxzab+aOTYDmhbblG7CDUgCedPTltF78cKFuenaWviBcbouFV1jTN0sefPzi43+hU0b0UdxEI1+p7nl9kW59boYq1axsjmc+jdRH7TRGN983TdtUVrLvP36o+5sd3vSkXQLaTN1Hn3+io488UoGGek0cS3okoKpPUllBMnoxWW4WjQsDUAOq8VcDn5URWQ8Mu+bWWyMJeC0H2FQOF1JVmLB1HjV0z3/ViOWJqi/y3pE9slRahpPJ+mzJgHnT+XPWC26d17/BDjsYhitb7rXZziCzRQ2d8+eto18cuRde6gLP32+cDiGwYe37Pb0Hy0NWn0P6ccaS5FMwXdAghmrs+V/rwtue1D5Uci+oT2olDtuUPx6iA3fZTjAC5cL9fU5O9aY9ylho/sR95dABGXTHKBa8x7HmRslGnD2VpKio9hk5QkMoGavII4ejkCikL0t16zbqzc8/U6QponuP3ENV43rT3J1mON5C/eLSm7VixVruUADzzu2iR++6QcN/cQhzI0UNHK+d5625tE9Ac8Zee+d1/f7oY9QTB+YPwz0qBHDNBDzi3oTorwLHxgpzIZ1kfE60WfXOlCRZPwyEVqw29yIBzM2tAJpon1GULAZCfWNQH5NhNquF+5/0KNFJPYgC2l16Ni0ZQNsrlnJp07ldQ3vdobJYLvs7iYRoAA8xmDagJ39Cx9CvqQhJ0FPurP1HaEIlyT653eThZj6lhUQegzWKUqmecJKe4Lw4blaVPmPuYl18xxMa6I/qk9Y8/Xa3ISQjHcRW2QacqjGVTZDDnL9Ny+YWmh3hyL8BtN2qwr7IGdDSlQR1+H45WnQJfaYTtHnwcpKsLUOC8q61ZV30yntztFteoUpHlpB3ElEPUnGnLUswwB5n4OfqL7dP0wG79lNzfonyaf5u1KoD0JkL8QMfH5j2kM487XQKR7O1Tzfr4cyUjBhB2R9T/pZX1n0bpmbeM6etFSoSQk6zxHb+OxJdMcCYujqgBQ0uHVga1IFdSZkkjzhpFxkt2VImQa5z0bw4RZEIoWaGjNeSdaAYZlkTcGTbfjZ8NMZFntuU1ruY0jUhvg8Xr8wvgDujDUM/KopLNLhXNx2y40AqtEuw6AR3oByoh3yX3BCsazM0Y9Lk+6m4iWr/nQdrwkH7qjNqSgIJLmY9+Qj0pF1b7ghq8mJmANoZgWR9c2KSpiFyMhyKxMhzPsex2XH4yGBM0FzGG6AGk0QpO2dpeHcWylADkt0up/xF5VVV+vDDD1kpPUSYfbz4EDaQt/bSbi30XXfdozPPnKjDBhRpfCXhXVCQQ1AAONDfwjFE3zm3ZVAHWywLznpkmGV2wtb2eThjbWtE91MrZ5brrAFE/ZDlEn66eEIfLMpnzp+t2SQxA3QILTzJZ6I4gFF4rwurmksHzzycubpIsd7D2n9RG1JrM1ea74YMYTisXiw+FYXOvtivgV0768mpl6gT6raf7zK+SF1FdgPYcYBd19TEdnKhUlRfMyjwPVF0kN6ISDr5rQRCtrT8O0BbeNyBuM0sznGxTWewWm0l62Wm8dPA0mY5Dtw+SjQxRQFCrnb8w5+VU1ZG35O5nAv7nmnmrM5+tvLSbgF985SbaFVwoY7cloSkzqQ84uDloT+7Se4hkGes4juLtd2yk46xYbrmkQvpVI2gGVsOx4KGqF5aFVXX/IBO6GudPEnl9FKi5CFAYYk7/G+zeG1XLo6lz+HFPLbtMp2ZAMwaLN/ippDm0J+ujqhKSxgLZzSAfgm5VIIM7V6uwVR2lFV0UjbOnd0UozNNYcbvsq2y7B6H7De7D+rZJwBmg8eeJ/EHLPHInFuLctrhWUsxw6LT1vc7R8vrvPd9FrptDWyLbVh9pC3Oc75k5WHZDFgzEE7BK8dmYXViiIrklGjo7y5FLszWnDmfqIjbwiXQ9z1QOQfUW9iPH/OldgvoG669TpdeMVm/HVqu3SvobM8Mmk9tnAukQo+3vJh6wGJvG6d2QJEBPlPnQsqgpq8gSZ8p9IjtKtQn2cCFhG+TNOIEX/ieQdn5CiuI002mkMvciQsfYRR9TCDiA37WQU3q6KgP7cWacgs3igJ2HTVYJ48dqcGWDEREsZi7y7os5wS6Qt8CCDkV30TkrLrGEuSN+8Y26csBBqqLoIizcfInDDnm8ME3nP2C4G7aMx42W/4doA2ctthvAzK/AH8bKbH0AJLw2HfyZZgRkmwnhqbv4ZiUX65Rf7iMBjcevfvuW9qmS1ecaVJMaEZjtZJbe2m3gL5q8pX683XX6GgAvasBmuttVsXLFE3DrC2eV5PpNl/sOjoLF9ILzWhFW31icUif1yDv5ftQIYiIETK2C2oV5W0LlAM6YLdUay70alVzTKtIzYRZqBHHyYaLB/5pykMLvZf7dK/QhPG7a5/+VaRWkhxls4gn3wKJANekRP7G6hq0rEWvBV980BizzJaxZ1bZ+nxYSN5YArfQBMhmDY2/M0A5Buz0pn3714d/B+jNLfQ3YHZOCOs1idPaEXPsPmiOpQKsJtJUShPHzt26afeJ12pFXVAzZkzXiOHDScyjgA21hl3a6ku7BfTlF1+q66fcoN8NrdAu5YALC2md9i2X13TfLS6UFpnlMwiYNWqbjtusk/XeqsOC14GX2YtbtAankbCIuhQQ6sXTtB7N1t3Ivm0WLAa1WIHDlyClkpbO5HXQsJzMuTGdC7RDVTfd9tEiVXFPw4uP30/jKlEJqGZpBMDxnAL5sykaADwQFfaBfYWvekhmouMF07eVZwFitmf4MpA4edyoMFFmkZhZdN6zMJLlmthnkk5o+7tH/O8A7dAMzoGtwADs9OqzdUJvPLQgTuOMpmgfFmbGeHvBKj30+ieasMcI7bHXzvrFxOs1d9kaPXD/Pdp3vwPsdLKj393+1nilXQLazt8lF16kKTdN1fFDSzW6zM39rrFs1LhZGmQKgGxpMYnNFFn773RLMjQ4P9AHDHCjMVoiaXHA+sH6hJbT8y0Eu06QUB8iice0aE8AwHHxcrnw/lSBiik+rUROHlpZpL2G9Od+LQV6+YMvNG3lOt142rHaq185gZtV5D0HCNbQ+QjnNeEN4/zZ3bst1ZRBgRdrt5hLY5nN1loeikklMGcjIICMP5ldjFNbZ1XnLgAGRItS2ke/B9BWuWIkwvRss+hOJQvrdyrUGQw+ihRIE9QXC5dq+dpqNVuRAsagc2mhelR2Uu+q7mjdYZ125R167fPFuvGYfXTKuRN02ImT9f7CVbrplqk64vCjbFJip7Z0xn/819oloC3b96JzztWtt9+hM0aU0IONZHmShPxUnJBTBki//+xmnKTMo51yU+NCRFkM21EUiCDW3oItMX4aiDi2UGG9LFmgakAwvMqjwT17qoo+zr26cJMhSpgq4e5ZWO86EvXXUA0y+b5ndenJh2vcjsOhx3TcN1hhDYlomwl0FJW2dgbsKmCwQWZ7HDcqA4zNYlpeinmvAQaOzQ5GZn7okmXRT1JcQ9wdC9JElh3boNFMnJksz5enpTX1evDV2Xrt0wVaRbKSpVTbYrfiqOzWRQNISsoP0Azyee6mS9DlzklHa5+D99Sxp1+pV+Ys0/mTr9DZfzyVYyQ7jzxpU4q29tLuAT1xuAGaRimEdP3osXa31X9nLjJAzjzaBTCnKGxpoIDLFJJWfoX4sY5LVqaVxhIuiOSpBhL7+3GV2nm77VTaDOAIxLQg1dmsYL2m3bl0fkPWsqSePanCTuHoeZHWTB83oFrTRewq+2gM1kBuCDdK0UZl2Dqgt3pHhgBKhunR1urXrLDXMvZ+4JLFMSQBdJhgkxclg2ajrIsCBaz1l6tbNPm2u7Vw9UY8OqTDIUNVXtGN2YEMwPmfaeWaaofWWMuHMDcwGgi4773mXH0+5x+68YFntbquVWeefZ4uvuR8Br8VGpt012ZIMud2awRZfj6Ahnv63f/fAG24srxmxyiCnjCWzSiMRQJjhMOTyHNzaFfUjLM39bChKsJqlRIEicF707TPDVCp4iVkXlhExIy7sVoRU4o7UCVpTeBl5rBWCQZiF83LnfwRJDiLyJlzZ11MbdDYTecN6inLtTAN2mgGljntpyyMfaLf5A9e8EGZseiVZ0yYachLxDLizdfnG6p1+l+maWX1RvUbOFCTuL1dt226EaxBsosyF6BuLFuyXFNunKK169Y5s0dpSQk53znkldcrjin3ZeVr4mln6aIrL+C8xVAWUWL4Z2A2qc+kxR+zwUzm5LRbQF846Rzddsdfdfqw4k0W2gQvIoHU+mHzMsf3nceM9cg82gcM0MYrLanIbsEQAswhC76gOFgQJoguO9tyeADDSxMPotqZi4WiksutHQJF+UpTnpQwTo20ZbeCwH2k7NAuMDQG8IbpvUwkht3i5jpQEy/gra6tdayvhz4ZSWaApuZGdS3eRjkkWaXpdGTJ/RZ8SXmplqElWRx9/YcuPtPXGSBJzomfY3GTHRenYGD/My/Tp8s26MBDDtHvfn8cGjIVKVS05xJ1NDBmcV/zOK0TWijinfCHCeRurED/pukOM1Gncvrr5ZfSXH2dTjvpdF167eXMaiGOua3jaqae0Pa1w0L/X14x49DfATQW2mchYLdRjh8OaIuImRE0QEd53mqA5pHUZNVDPV7eGOam7n319oW/RXeFqZMnnQNl9AOCBBE0yxlxWsiaJcbyxklD9fC6Cx5sHN0sbYIU1hVrNurzxWv15aJFWrt+PdYbAAFYPz/9evbXtj230eAuherKILHKcRcDwe3jxkBbihT9p/PFAcWxttR80XbAKmyKNHXG27r5+dedQVtSVqrq9VSO9+qhvXbfQ7868CCNHDGSIBUzCoMsSCnZ18u/1oQTJ3CruXrtNayXzj7pt/r0qzW6/q7HNW63PXTyH09Svz5V2qZHX0Mwx0MrBQbt1rDOdjrap4WG7F4waRJJ5XdioUs0iH5tptn6lIcC9sMtNFhEosIaAhpz3GIA2Sx0hIuTRoOtISnn5foEqZK76PHj9iAPJKwGyvrNFltLAG7ySlTOQtUAm8woN9pyylVAcBDVwIg5TtiyNTV69e3PcKa+0nsLv3agaC6UdTW1iKMpGLZU0jx8j+H9deiYvhqzbR+4Of334B+Ou9VGUZ3P2dP/xEIsdyTpgcJYSwWaNGahshxy+Z2aTU6zLXlY5WAr721ahpIodetNUzRs1BgcYgoBmF2a6xt11dVX6eHHHtPVZN6dedoRuvqe6Zr62CskbdEujYG659hxOnHiKdp7/N7OmpzopumNW2Fpn4De3ELjFA4xpzDDoV1Y6O9ROTanGd8+1ykugNloy202+mF3dE3w3E8Z00e0EXqHxuIXH7efjtxjFJIIYh6OHAUbfB79GCvuTTTQvJGWXoES6vK4QU+oBoZRqLzKXnpw+mu678mXNGfxKhs7Gjl2hMbsMFalReUEUZjm2W6U3Iy1a9fqg/c/1KL5C1RKJcsph++rY/YdrXIcM2fOwTkzEEeR6eIwGBcDwQe/dkN1nGmA99rmmbaj81JdkKbUK0nI3Zsd0mJuRnTs5Ae1smG9LrroHI3afk/ddtu9evv9V9u0dZpGjqgaqAeef1S9qno4fNj67b39zjs6/oQTNKZPuW49+VB98tVyHXPzkxQAdNcZ+4zT1GnTFUKWPOHUk1jvZRwP58OcWFM9bMd/RGy3W0BnZLuJyHZDkO2im2Q76qt/OKA54ZYMZGC2H2vYaFzQ8iRy4KAv07LgvXUh3XPWL7XTqB2wds0ERrDP3KAnESM/DofIA9VJ0zvOjXQYpSo7QO24Ow8APPWa/jbzXRywBqSvEk2+arJG7jBEhVmFCnJnWIJxOItUzWBFW2i2GMIxe/XlWXr+2WfU2liv3+21g047am9V0ivPKm5TDNYwskmU7xgX91v+B1QmM1j/CWj07kQLwRdaO6DAeEvCev79pTrnphncoDNf75N+W5zfTTNff0OnnPc75fYr1Pp36S9Nhcxxp5yg66+/vm1U8Hv16tU67vjfq776a917ymGOX7DLRXdo5LYD9M7df9Lst2ZrwvUPoqYEdNu0e7TPHvuQl8IcYtMIY+3HXDoAbWd7M0AbMNoAbdFEODLqx/R10tyNET1x+XEaPKCvXEH6TgPiGPw2m2ianyjhuys26kIaf5989BE6ePtBKqIW741PvtRFU+6hXZhLA5DFdhg1WnM/navlS5c6ifcDBgzQuHHjNH6f8Q61icXomIqy0UTW39o163T7Dddo8YKvdOFJv9Fx4+kuSnag1SaGUUBS3NXKeth5ALQdwLcBjdsKT26gBx2AhtPmdZHuf/EzTbrpGXXt20uvPPecKrap0n0P360LJ5+pbgd3Z10eLZm2XGNGj9Gs12c5Tp2tt7q6WpdfPlnPP/Oonr70j2jTfu101g0a3Lu73rnqDGUV+3TrjI919YOPqueQYXr9768rB97vzBoMvB9z6QC0nW3OeYrp0S5e2w9/m3nmDTcW+tFlCS1uiOvNW86icxEV1mFiilR2hOCPpfSv8BaWaer093Txvc9QQ5jUlcccqIE7ba97H5+h2Z98oa7dq7DAKaSwhayRntGoIEk/Mh0XO0L3pP322l83Xn2TOlUWcv/uRq2vpXE58/aKJUt0+5S/aOWKZXr6+tPUj237cNgi5G0nUUO8qC2USRKr2bKF9tJLIxkhCwSFI497pNz74lxNnPoI/elKdPDofTV09Djd88gtWu9eot7H9eDm9QX66OpPNaT3EL340ou0NKtwzkeUhjVTpt6kq668QjNvPEfdCLIM/sPlZA1209uXTJCHSvBmX7l+fcGftZAaw0uvuFSnHHdK24Bg8P2YkO4ANLA1G2dBDFsyls6em+xkORsPfBkmtyOpOfdfTtdSiHOkAZrgp4tSLvc6Qf8uKdMT78zXGbc8gqqB80XyfX5pmepxHlNGB7CWrYBixxHDCVaQ9D/3M24L0dB2nx0bTCT17TJmnB574mHKxAoAdasaoCPZJAY9/bfHdd11V0M9ttVFxx6pPG44H6UiHKNPop5ZaYs8/nO/v6EcHJTXT9ielrjZKDGe4pimPv4ug24Gd7UiVo8sh8vKUUbUZ3wXFY8vpmaxQB9P+UjdCnro6Wee1iDakdn5sPMw1QA9+SLNmHIBdxYrV89jJmmb4grNvuIk+UnSikLq//7Fcp14DfkdB+yn6U8965xYa9eLWbDT+aMsHYDmNBugk1Z7t8kzzzyaT2N3Ur17Xovq6Q395YN/JppIzki6BVmORCNuAl8Ap3VBP1qRx0674W69/+U6eDD6L/Qh6sS6zT55dOHFF+jCc8/EkczVeZPO0xOvPqq4taflWsdquWssJVG/O+5Y3UQwI4fbqFnfu/qNaNXMBCdOOElLP3tfz065UL3oWpSiMDZiwQscUtPEk8wKjrfIljKAbqMcjThnFCjQuN1FmdfDr36hc2+arqTdUDPbopLcM6WsQIMPoHNpP/K+g2Waffmb6t99kP4+8+8qLy93zomB+k9XXa3pj96tv51/nHqQyz3yvOsVRzl57fJTlU2vu2Kc8hWklI4/+waVdKnSs09NV3eqxi1I82MS6Q5Ac7ozgDa5yZ4boA3bPqJd1bS3vQ8L3Zzw6csHrnSS4b2UV0UpG0lxZynupq0A4epsekdXExC56vFP9dz7y1S7fiFrAq0oEDnke8yfN5f2tdwgheyitRurtc+v91OdZ73yu9DAfAPBm2UtyBdZeu311zVi6BA+B1/mJ0X42iz6b484VJP/cLAOQtLzkpsRJrro5x6DHkqkElZhYgyJZXNAByONynHTiQk5MpnboDmrWnXilY+okdtMbHdifyXJQclDT0/l1HOTT6KVy/L02fWfadcxu2rmyzOdIItpyi3o0ZPOPU/1Kz7XAxN+SWFCgQ64/iEtmLdEz006Xn1H0vGpuV7rUDZOvetpLaV+8oH7HtXoMdujFFkXKfov/EhLuwS0nZvzzpukW2+9Q+fvWK7euZbQQwopnDZA10zz+re0WLMZNxE9yzG2hi/UQBMdJBmJv8MkyQ/jZkHrCe9mIaF5aBQTBIh14WY9uCDJ3VhTWvTY1YqHafRt9ygkEBJGviOtHd5MCzHLeENNiOHU3Td9pibdP4PaAGQzKtFdKCh/e/5ZHbTbLs5uvfTyizr9jIncOmKjcgfiPGHRo/Pol8ddui644ALu0DpRxcWA3xasnOe/4AAABHxJREFUYwvdjo467HDukSIy+I5QqLkB3R3ZkPVaOZYzEdhnOQ6zzM6AZCxZmVmKdgjW0hnkayOD8kjqE/+x5GvtcPYgFfYneIPUmKIHR36wQnOnrVTzonpdeskJOuOsqyy1xDaPhr5M+1DLeBKtvs6dMIpU2AZNeXyZJj/+lO6aeLB+s9+eSqz9mtth5OqCaTP1wieL9eRz06FRYwjQoINv1gTddvO/ubRLQFsu8zmTztYdf71LF4wqVy9Cdlbc2UTzwizCzN8LaEBpeb/8xwFHa0ais8U6bywHqP0JV+eQcGS0wvLTLJzdEArqgS9Cqg+ltPDhP0El4rT9svuNAAZ4cRYDIoAmbTcQsiaJPvTY25+YrkufeIcU0wAh7SAUwU8EboQu+ePZ3CIuW2dfdr4WfDVfBQNz5emLAkE3z+jnZqWj2mPXPfTQww/9S+NwS2e95so/68u3XtDfbqR17vpq+K9l+DGG2HfTfZ1lE6DtuYE6bNXqcHy78T0nSLG8Yl3/xCzd+8wrihUnNOKA7ZQqIoJI+VTNnHotemOFxo3YSS/OeFYuNPQ0fMhUt1um3Kgbb7xOj198toYNRJokV/rJ1+t00u336trj9tcf9h0jL63KapktrnrqTT373jw98LencHb3YEQwdRiv+pGWdgnoOLkVZ1Ege9/903ThqAraddnkTh85CkkN0JYwv6Ulysl1koIgx9Zy1sLOdsKtrvDDNVGVdSvRbkhQTSEsJk0J/VSQbGhJ6DF63dXR6HHetMu5wNTaIQlb4nscEdmPCbO2Cc7t2aAImE1NmfaUbnlloToV5Gnd+jV8lpdxIhNkpXGHF+7PQqADq543JKDtTu6jCElMdbNbtG5Wrfr1GKC33nrrm8bhdhwGzpeeflpTJ1+s1x6+TEFyl5NGd4yek+OxiW3YB+3jbWaVhwQ51AnOVQ6tHkynjyOlWU+9O554Qc/PnkNabEhubnSfhoKkcUxH7Lid7pp6swYP24mZxiFM+nDOx/rjUb/V6H7b6K5LzkaL/oxDjOiT+QkdPPlmbie3qybtv5OKyD2pZta49tnZmvnpIj2MU7jHLmPZCTi0zV4/0tIuAd1Km9jTTjtVf8MKXDy6k3rQNDANQJux0DmAoy27+Ltn0E3+pFWzRLGqEeiHSXM2EHJ47f0VaS0F3EdXYvlw9pKBFmXb7dao83t0BSoHwP7gjnMd5SFA5I2yE2oKuehsF7w4ixkj/CLd9vhzuvu9teqHU/TBxx8qtxMdFkFfkKbkzsLXC7hl3KAjesmzPVMy4G7+KKblj6/TsAHD9eqsV9s+t9nvL955U7eR2XbnlRMUoy1wjJC7pZlatxwrCLAbINn2bbG0VKMKKSRFPzNXmvu5tGX3UZlCUn+SRKN3a1yat3id1lEDub62QaN33pFOVIeqksR+VsmMxI2AHr5H991+u8b2q9Q1JxyuIuaDmCuoYLJJ9TSCP+yye1ROidnd3Mm2gnseruG2GmfRQ2QlitCMl1/WgD69LQGbY99yVXrb3v7/+/v/AAAA//8AokiZAABAAElEQVTsnQWUZOW1tt/yqq527+nucYFxQWdgCE7wQEjQDBogBAIhggRJAiGCRQhuwS1BgzO46/gwbu1e7v+zT09zCRnWuuuuuVyy1n+gpruqTx35vvfb8m45rkQiUdB/2NbX16vTT/u+Hn3sSV2yS4Oa/XllsmkN+ItUkkurUHBv8Y5q02nl3F5FXF71pPJKZ/Pyu/MK+r1akvTomRWd+uaock2ulAK5qJTzKV9co7vWZrSyK6JHf3OKGuvqlI/0y+MtkjvslyuXlSe3eQjzfMUjPfDi67ri8Y+13fRpenr+UyppLlPdjCbF4/3KpOIq8RSrefQwFZpTilUOqKKkXMtuaVHLq22ad+wJ+s0Vv1FJSYlzDy6XS/l8XiveeVkLnn9YB80aqXzBpbSrSB6PR17+li8UxL8qcB05e5/P8bMgrzfPOZOMh1RdVa5kPKoSv0sun0e9ZdWqqBmlZK5CCX+dqhsaJK49l07qvZee1W+v+p3aOjbowLk76KSDdlMFxyhEIgyMT92FqLwJt8674Vm9sG6tHjz9u5oxsk7vtfVq3mU3qm7stnrq+edUVVoq5TOS27fF+fjf+ND1nwjo7q4OnXrqKXrqn8/pkl2HAeicMhkA7QuphAHcEqBdjJ6v4FFnqqDWrF+rehLqjiWUZgL9Xq/cwYA29aZVXObXgY05jQMY/YFSFZUX65E1eX2wrk23/uwI7TRrpnK9XRwtIG9pSB72c+XyYGFwEWWV0/ur1unEKx/UN3ffR6+8+6bWRtZp0rFTVT7epUw+Jlfap2J3idxVBQ0U+hXoKdLS69arY2W37rrrLh184IHyBQLOfA8COque5R8psfp91Rb6VMi7lWRRuN1ueQ2tbLkCIGaBGpizuZx8XM66hEsvf7RUq9dtcq5u9rSJ2n3KSFUUeZQv5fgpvljwK5bxKlhRob8//5I+WriYO8to+tgR2nniWJUFvfK4WCxg0sPiSCY8ihQVVM5Cvu6RBfrV48/ozhMP0n47TNWDHy7VT258RN885GDdc/8DcolrywJor9+5xq/in/9IQLe2t+vkk0/W2y++qAt2GaY6X1ZpAB31BVXKhGYAmAuQCgC7kNg+JiPNxL0UQdK2RbV6Y1zMtWrqyuX2uhEiWQWTWXX3x4Vc1oHjfNq7plzZ8mEKAMDH1iT15tpOXXXKfjpsn7nMUVrK+OQJcfwCYEYyupk++z/vdWl9Z5/2P/dazZw6U6GKGj323MNq+uZwjTmsSn3qQWL5VZQOsTPLosinDU91atld6zR5GyTb0/9UdX29M/e2CO1VyGTUt/g1ubrWKJzqBVlepYFdPu+SG7C5APUQoHMcNJ2TOrr79HPA1drVr6DPKz8Ldn1Hl+ZMHKcLTzxKYyu9SHAgB+CS6QSLM6wkx8ny8qABAsm00j39ChUHWYRpxdwuhVwepfr4vAyJz+93PbNKZ979sH538Dd06C5TdO3Tr+r+t1fonAt+oZ+cew6ChWtLJeQKhZ37+Sr++Y8AdGGzFLIBMYm1dO0GHXv0iUoteV3f37FRJZgNyWwWoEhF8iqWT6hQjEmQLlEo1SF3ERK2q1S3L+5QNp3S1NEN2nH8CM2a0KRwMOxI2K6Obj27YpNeXbBCXldGB88cpV3rw/JsatXzMa+eXhfVebtvrzOPmq0NJUUqTYUVYrHk3YMScmiyuDxMAI+ufPBV3fnKW/rphRfrr1dcoZUb1mvkIaPlnR5QuMqvgMsnf9Sj7ve7tPzFVap01+rh++7UjrvMVdzlFpgCsgg3NIhphOzHjyOZ7dgA3BkPMzJscz5Aitr9Y4r4AlrRMaDLbnhIc6aM1ZHbbasmQBkL53Xji+/qyjvm68yDj9VPj5nBcTKDxzMTBSHgHDfLakimWCDOwfl73jFjTNpGC16VKs4f+lQcatCLH/Xo8Guu1wm7zNHpe2+ro39/u/zDJujuh5/VuFHV8mLCOCty8FBfyb9fa0DbABuAv7i98c5HOvbYY9ScatV3J1WpyIWaZV8EFjalG9s2rwgSJpDBJAgU9EbLgF5eE1cMd+Hkow/UUfvO1jbN1UoOxExXq7gkrEyil0nN6Zb5y/TLO5CSpUXaqyqiMQGX5qdKtaAzrXN3n6kT9p+hKLZhWcEkLID+4sXx3u/xq7UlocN/f42Gz9lRJ37nBF1y1k+0eM0K+ctZdLUVzn1l+rKKtg+otqxW1195k/Y6fA8phN3OMQwLvgzg6WlTsmOTCi2LDMkOqG1cHDjzk0tGIxUUDrAI+M8NitZ19Gjh6g3abdY0eTNJTK00ZhXSNVSieRder087+/XS1T9SZUkI82TQTMmzUpzjAmh3Cl+DYzvns3NgVtmWZICD6IaCJ4bZUqNPVid1xF9u0vTqBo1qrNJ9r3+kU04/Vxdc9DMFkP4uTCIMDn11FjTr5+tsQ5szZHbiF7fHn35Oxx11lObUeXXAyLDCSOi8x/2ZuiwA6AHAWpYLqNPj0x2LerSux6Ur5u2jw/bcXjXlJcom4o4zaOiJMXddgKEx1oK6Deu+j/v0s+vvUEUoq0l1YWxRr9Z2J/S3Hx+nnUdVKh0uUyUmTRbpjFL94uUh8XNMvE+Pr12t06+4TaecepaO2vMwPXjf/brn7/doEyA1iJRzHQcfuL9OP/77mj51e6XCPtS7LQheWcDc36Jc21okdLdysW7nPHnAOySbBwHuUjaPc8iiNomYSiYVCuGsYpbkYkllvWaCAeiBpIp8FTr3rkf18NKlevPqn6mutBizheNtltA23iaytwzoAmabW0WOFogpzDitxXQ78tb7WHAx/GdMvHCp3n7/PVWhEbzupGP65H3FjMW/j9G/DdpW+uA/AtBflNR343CccsLxOmBslfZuRn2bQ+T2KMe4hQBnrwsJg91ZAeXwVsStuxd2a/Kk6Xr0nINUzmDHMzlsyqCCwZBje9v3+lMxHJ2CfGY75r26+80F+s3DL6gkYA5nQVUV1Xr4ijNgUXCMsiGVB5DOfj8uoMnSf93cAMSTwy6trtdvbntUdz35ug494lideuF5AM8lH87o+o5W1TZh/9dVq9hXhCTD1szjaKJhlOlVHjDHN65UoaNNIez8tDlXbJ+XzmaCmE7PY2Z5zPTBUXPlYV0KuKYAO8OiTvB5vID315dScT6sk+54XK0QKE9fdJrKi0KOVspx32bvGqALvDypzBYltC0mPwIi6s+qGAsn0Z/VoTc/qOVL18nnD6qsvkGLli5UCAGjQkLJDAPr//+Atln6l80G2kwPeyWZqKuuuVaX/eqX+vbEGu1Wz2Ti1GWQ5HkmvoKJ2QiF50HllaZcerwlr2fX9OrX3z9W5+w3VWBTHYmMNvTEkTgcL5vSsKoSTSp2KRJo0EAqKz9OUtCX14cr1+r2x55WRXm9vrv3Xpo0ygWrgOTLlGF7RwGhC3X874DOAaze/nY1ldeyR0B3PP+6/vjYfMWLQzrr5xdq7oSZqsTxCxZXyw84bPFFB3oVGOiErsOBS/Qo0rZOhVg/FB8MjJkV3Ltt5vyZZLbNAI25zT9ch33Enzx86OH6+7o6lRvoZ7xSLDwPgCvSawtX66/PvK/zL/6R9p9YD0VnFCc2Ml+2a7bFYsf+MkALP8XrDqon5FIlpkko59a+f71f7360SqMrQtjYHp136eU65ZQTWbgp/AC0h6Or7Gq/mu1rLaG3NATxeFxnnHmWHrj3Hh0/s1EzysyTZvCgMnLo3FoYiFbMjxTvSyJZPbQ+hQ3dp6cumKcdZ0zU6u6I7nvxAz300pvaCANQC5hHNjfp2zvvrsN2qlNNtZ+J8QMEl4qTqNZhddiZFcp3tSoXaBGKW7lUlUKlEbmySEcjnr+4MZEumKp8T59cgLWoqV4frFivWx58QW8v3iBPaYka6hvV1DRW5WUBDauEgkPyjyn1atvhtaqtKILZiCvkDyB5A4r2J/EFvBhFHNOMFUBnYLYtj2Pn8WQBTgDTw4297JIf236gq13JlhYFEtjEaJIWfIFHFq7R6BHj9e3Zc9BQccfmNnPDzA7zHxxAm4ROs8g2g9s+MxvafoYArDdYonaOVcXYFHH+fa+7T2+8t0n7jPRBhfarcdJsPQqdGmIfZ4XB+ZsW+aq2rzWgGefBoUCCuEwyAdjVyz/V4UcepZ6WNTplcrFG+KDrkJpJbwhaCVXITA9gQ9iA9gzkdN/anFqZ1Cd/vJ+qRo3S/Y+/qBdfXaTZ48crgD2Y8rv11voWvbICswRH8bxDd9Rhe89SW4TJixSQotiO7IdvCWVrUifMZPsITqDazQt1gDUo2UC3IYzJJ9DDwnIbONghhRYIFsG4eELa2Nmp1X09amnrVn9/QlVVYTXX12rsyEaVh3BiAU6G/fMAzAt/6/GxMgBSwpy1z6ECws55h0GEm5YA0LyHSvMi0e2c+VxG7i6CKhGumQVeqCqWq7pMXlgQxXPY+UnnWjk4x3GxKJDyjHMBJzGXNiaDezNQ83czNeynx8ciB8a9MENuV1Jl8YQOuOpevfpxi86e5NayfrRaMqhzLrpcZ39/Ht+xRRPiSP8O6CzS3vyjLflIfBFnoIfrxiRkXs3hx/JzaEYb7s+Pg7Pv5/75egPaLt7G0hlQjDavT++//a723GdvjSgN6vSpflRfQl0uaClPkcrdKSYT6ioLc4Fnvx6y+b41BfVjfj581l6qqqnWP19+WzXYezvUGN3nUyLoJvJV0IPzl+u69z9UaXmpLjxyrk6du51S3hICCQPocaPEADGAcWFD2uQTh8NetYsblJjYDUhNA7S9x6bHDPovULC/I1ItKukH3DAkdjwA4syOzRLXEMXcMVDa90wimvT0AEYv942gd47tMl/BzrN5c7NfgK84kON6XCw+s07cRETTHNcObeZEHhs8iCPrgUWxRZdIJuTjuB4+c6g5O6QhxRZkluAP/1m00fh1i0TaVsDBLEoQiAkXK0dwpaw7poP+cJdeXbhRP5/kUZ83oAeW92v6N/bSo//4u/yc3YJAXwStI/VZsJ8H9JBZ6ZzINBx+BOqAJRFy5ESYObBRz9vCJt7wZdvXGtBYjly33YaNtFuJdEa33367fnr2j7RzU7mOn2o8c0QdaSgpghXFHlgRm1qkVD4eU3/WrftX57WBgMqNp+6liXjhq7o7VVZZpiIOXYxkTxtTgeT3YFw/v2il/vjGMqVwqh644BCNga/OFzgH0iQP0NyAy8V5mAl4X0ORg0R+cE6+44w8YHNoLgfQg8NuEzi0GVBMinIAbo0XxzTQGhAjOY5NOLso4OeYWcyeBFIeR9XvQ8obaO04fMfOx/72k2WlENSIi2PYn8zPcP7EpeWK2R38urk3MyPcCUBhURf+lqwwhxYbFwfZxTl9mDdmdmS5p0HikO/aeZzNtA7Hxi/xY4r1WaAGDejtS+qAK+/Qe4vW6syJJSot9etF+PpFfQX97va7dfzBByCQ0BIIHLv6IQp2aDzsfF5bUAgB+5tJbR+m4tCWMi0HX+/jvNhgXHSC8eHijfv8ku1rDmhTfXCZOF55bDGTJHvtuZfW40kfMDyoOc1F8sOzRpECSSglpmQwaoYUc2dSOIBuPbg6q3c39euyY/fRwVUVioKlfDlsAgBxxxkkZiqLA+j1FrRyfU43vrFKb69cofoav57865mqMDuZKKITeQTILq7DKDED96DmsHlnkDcD2lgCA3bhXwDNZ0ObAcMkvaGO4+FlgWkHiUjsoANu2zWHxDdAuTm2TbgXrcLSc4BlfzeTxBCMK6c0i8MHMLymwgGn/c3OmOwj54SfphVg9QiHA9wAli/7DwCeIAvHAiqcnWuCtUBg2KUYbfhfa9A0BTtwHp+ZQNxXD4KmGHOgp3VAh/zpVm1Y0a4Tp5ZrTIVbK3uSeuTTqMomz9FfbrheO4+r4b4G81LsKEPbEKg//95Aba9IZEAfLFqnBR+9o5qyEk2YOFGjJkxWGVrBTdCMQMPQ1/7t59cb0AWSYVw4O8iMFHkKa1Yv124776JaDNrvTy5XKcGEoGtQbpFrBGuFXctUxgF4GHVuIeEn1mX19OpeHbfXTqjF0coGMUnCMBXJjLwp6DsmlR31IVLmik9WqSc6oEISkMfzOvvAXfWTo3ZRLzkMbsDgSEFMDhfUgoHSzeybOi44zINJPnsZ6LgYJn7QzDBcDkk6G38QAy3otskDzCahXY60dkMR2k0gJflR4HxBS1AyaW7ft2PahvmVTFnCkalzDsVHJlW9ANntUB4Gez5jLLwpj8LF5SoE/drU3aWlm1q0bEO72noGUOk5NVRVa3htmXbdboqCgDhH4pRtjtTknAb0oXvgN8aWcDuc9oAFVvIlWry6T0dcf528XSkdN7FMNT6jNAt6v9+lp5b1ar/vHqkb//gHlZRWO8f94j9DoHaulQVpYE7DvNx22626+NIroAU7nXspL6/UxdfepkMO3kv1IcbMubIvHm3w/dcb0KzGjGW8MakeBvScH5yiRx5+QNNrijRvbEgRJLDZYY6thm2VZhJMokWgk0zKBHES3+h065GlPUSy6nXzEbupiAy5LGDL9EZZJkxZSVDLobl+fPcL+tbYMfrO+Ea1QFFc+eZCAhMJ/eOXJyjsASQGFpPQBmiTrM57k3+DgDYTwQE0Es+QZjarbUOT5pglvMf9AsNITBaDs0DsWADajonh5IApiSnUFc0Q7dukRavXKxJLAXZMC3jzyopShcNhePEyAjPlcL4ex+TwkUFnyyYSjUMZ9qsf6byCnJKP+f5GmJ2eWExdZAkGCQptO3WaPnjjbSVYvJUEc763/1yd9b1vqQRNFed78lsU1JbF4DYoMvgYh9Bc0Kh/QHWxUj3y2hKdeNdtmhYo0wlTwopyjpJifiJQnkeIvL0+qm8cepBuu/lWBTBp/GiKLW1DJocB+sknn4T2OwUzL6ZpFUE0QUGL4Lvb3OW67Oo/66Rv78U8/Kfa0NiGWFFIMiaqt1d7zt5J/V2EdEdX6dDavOMMmtUcwL7yIpHSTG4B1Z9g6FMJQODO6tNMke5bFkWqpXXv6QcRZibtMk5YvD+FUzdoS85v69FfnvpIz5y0EwEThrxhrJ56f5n+8MQb+vm8g/Wt6aMJxgBqgIfS5noA8mZAQ2oNSjGT0iahLZRsohNAfxHMNpluJLvXw0mYPJPO9jKTwwAdA0R+2JB2wHzHo8/pyVc/UJTzmrmTgyazCQ8hbW3N2P5mZpiWcPnMyzB5imJgsSbRPGZKxNIEi2qqNG3adho3doK2Jflp2tQpGtE8RnPm7Kauzo3ykZ1YxmVccfZR2meHbbCx00qiFYeu3Y5pt2ML10d0MOvl74F+1Q0U6+YnP9HZRD7nkKk3byyZhCRApWGATKduJNHrwZX9Wok9vc8+++jyyy/X5MmT7UCfbbYAB6968KP58+frpJNOUmtrqw4ZR9CswaNi8mre6nPrgVUJjRy/jZ66/0ZVNv/rcT47oB3v6xT6tpVqKsfyfH0WSs31DaYfBmp15vm/0j03/lkzSpL6zqQKomeEnrkBR5vzz9AEmBdsn2f5aSHoGNLwidUpLevJafdtSnThUQcrSFBFA9hiZm5UBvTKynW6+cVFuvaYvTUMVRyGgehhcdz+4SdwxCU6fq+dlWCBmC1a4LwpLk3FfvkAp8lo9AT/cblmLrCwLI3T/mYiE8PA+Tkk5dgNgczegNMAai9nc8wOzAk48IffXK5L73xQx//0XH3vu0eT+ZZSgjFJkqgU7YPu6+pRf0enIkhTC8okYTGymE3BIvLBi4uR3pWkfRaprKlWNbWNqsAOrQiXY2aQdUg4/LZbbtWl1/xSzX0JFlNBq1mIPz/kcP3gkOlKkaPt7cdMcZS9Xdl//ZZkcfmCJFVl7fz9Ovfe9/X8ux/rsFFe7dQYdtJw87awGXvzadYPZPTqyh4tiLg0aswknXneJTrgkN0JTrlVU+rDrOsngJlQPxHMO+68T7f84XLyEHq03fAyHVgHFw/rrzIikzG35i+K6sPemK66+3Ydfdh3B8dsC/9+JYA2sH02cVu4CAOygeHzHq7tVgDQLk9YnyzboMPJsY23rdK3J1Vqu1rcPzhgA4kB2o4/BGjjUQ0sGQY1h5ecA1gLYgG9toGU0WRO5xy4sw6ZUYu9iNOYLyabzaXO7l5d/+FCHTZ5G82sqURqkb2HtFkRi6u6jGR8UiuNDfAaG0IxQAbu2kNij59FZ/eFnHR+2j2YQ2YshwdHduia/tWGNin9X0B2xgUp67HjYPd3YS6dcvmten3Jam2//U664PzzNHX6ZNWXNGJDMSjgJQNPnMKJtVTVDOcLQNEh9gG1DZoVLeAgMgx+bHUuDoDl1U4O+dKVn+qy3/5GS5YskYvI5PgYphca4lNC1ecfdqRO++Z0xeoHFIhS4eAsRZOhg5sRHlwaqbZxlcI0vLmmT8dcdie/F3T4aI9GlmGmcG6v+TSc28adcJDWd0f1emtUfYTBezIeVQ5r1q577KUpU7ZVJhbVxg2b9ND9D7FQO1XFIWbUFGs2zn4dpt0AfHzB/IqsV299GtP8jpS+/aMf65pfXzp0Wf/2838F0J8H8NDvQ5O7JWAboIcoG/u7s68hNZciaOLTaedepCduuVa7NQW0z7bVqDQkBbeyRUAz8mabpnH63Kh9hkPt2H6vY8+91VEQGaG66ui5mlVvHDPOX8qIPq9abcd0RMPgtwOoc2NVEgRojFILo+Y9SBWLo5i9i66Xrwg+mYw80ybG5RpIbcsxm6buB3ceXGz2+dD92++22X0Ovey9fd8SjDahGXY+8iLYV6/zwljStjvO0K577aOGpmZtO3Eb7N4yNVTXqLIKBsEcy89tNo4pAh65aIrwfqcWLlmo9atWwN+/qXfeeg8JHcER9qqepP5KUgR6APMyLvdPZ/9Ax+w8RpFwv7xJKk0+B+gh9s4Sp8IUJOQIdpx+88v6x7Mvau8RYX1jeBgbH7MIIWKXY85phi/lWVgeKMeu/l5tiubIWMyqA3OoJ5Z2eHVocCfOUF0U1DDC6dPqQhpf5VMdjnsfhQRQGuTaxMCGSx+25fU6qeTTDz1Gd1939Wfj/blbd379Xwf00AmHJnQI0Ft6bxLOAGKbwaO9s1d/uOF23fSnP2haUVpHTyzGh3OTbAOgAI7Jjy9KaJteS6dMAyqj8XyowN6MW21pt57eNKDWSE414WG64qA52qUuq3byo/u8xSrn7wnyD0JhOz+gJLoIKQiD4KasCv/eHBqzd5kxo8YC8KUewO/hcz+TJpwyA78FI+w/M6dtG7rPoZ+Dn9q/g4A2yTxoSBKNZAL7Kkq0yzEXKt+ZVD13gCWu7mIS7AGEbaVokGBJqfMK44AFQ8FBqo6BMDCn0TzmPxBdUpSSqzWr17AwKGZA4lWwSIIIiRAaxe4S+YezlVdPsVc3/PxU7T9lLJ+lMPvsTIzCZgE95NB6rQwm1quPurL69iXkPqd7deq2RWootyD45vtB29j30lCANtchvPMcrIwL2nGAuADZCIpDqiex9Y05KsccMgewxm9ihXHnuykWRJ7x9UFd+pifbkyd+Zuyem1jTD/85TW69CenOde3pX+2KqCHJm0ItHbCIbvYqCAD69A+xk7Y3z6/r02I7WOf2eu3f7hGV1/1e+eGT5pZowlhHDBGixiXg+QtSWgDMJYFDqKPXGCr62DweB9hCvvbBvR0v1/LE0Ft01CsC/eZqEmUUaXSsA6wFAVUuBdzosAk5zExLGhbgPHIEHo2U8N5MQkWIfTbzzB8NpLJi3li9J8byZ1H5Rr0iO8xPYg0Jsiu0/4f2grsw/+D98592lg4VGA6Slg5oItueERvvPyRqtNkBHINMW9KpVkfDjLS195zMBI2ec/i3XxQEwC2mA2oAfYJ8B8xNq7CgIJkJUBh5VoE4nk3qOF6+MY6jjN79kRdevKhmlBZ6dCjxm1/Ecx8SUGypPKUuR1+8c16F5pzeq1b359Wov44Njyg81Ou5WaebY4tUuplLvxoNEtvtbpNQ2uA935uPmsZfZwHWcNsYqIx7jGOEUMzxhBYZsF4yXx0M/brUA1/h9te0hHXP558WfvtuaNdzha3rQroz5/BwJnBYVm7dq36+vo0atRIaKYKZ5cgqZu2OTeOVLaVat66bZZ8ZK+rrrpat956O2mKfdpjeLG+MZZiTvjgkElJAECypR3A/neOM7RQfPCkWRsUgFhASvixwyzRBvdHLmoGOwk7P9eW0DrUXpB9Tp07QwePb2LgSCIKWMI7ziSDnCJgkwFAIVI7TeUlkBY9ZPrVE5wpJh/CD9/KF5ykIT8miR9J6cVhynF9Jq0sXG3b0HXZ4h3a7DNbsAZk2wYXNfeT6lcv53rs/VX6zXX3qwo7tAbDlaMCPVsRhKPtvtEctmjM+TVQcBbnX9MsfuBLrQ4/WYTcAfIS4KPi+c32squwZKUMY9PBNaQpbvjdj4/TATuMUo6IaoZ6yxwZgLYNSWbnd/4J5+P62+urdOm9LymY6tQhI0LavqlEnZg3lmtjrIulJ5im8vDew1wEERJxCh7MtmYgAbndBcdm/AavBvBzn1kAb2NmDFEG9eYnBTiPT5gke+TtvoyeXUf24ojJeuKhJ1TfXGeXtMVt6wLa0MVm6uSFF17UlVf+Xgs/+dDSdFm9Ic2cOUvHHHOUtps1i0yzRsp4ADZetn0rg73aTbbWa6+9oquuvFIbNmzAYYtr3zFh7dkIODhmHAD6OQfWGr8P2q1DgLHzmlTxZklq51hR/m6D44Gus5wIC7l0u4tUgZ0cYwKeaM9TvIrJQCL6xOoinbb7LBL6YQaQkFaDFyV5J+Wmlq+fnBD43KWUYrW2J3TZifvgNHI/bkQI6tSy4AIsUF+YF4n1zKZjAngM0M54DALJrs+2IWB/EczOgk73szBKtRxG5szf3aC1ZOg1k83XwAj184rhgMU5RZr7ywL0OONA1N8Ry/bDxz0j+xxJHWAZ+MllKeEaKrDNPfwtxaIyEJnmWc9vHWiiGVOm6MafzVO5J4K5hMNL8lWeMKotGYt6AkEnOSgEMFvWr9MxVz6sFa0JTalM69DhzAf3n2dhBJG8RiUWeDnamO/7EGgBHMgoZmLBasqYA9MjROAJwFhxjg8enam1hW2OMQsgkCGP3BEmmB9c6cqBgF7AGVzem9KFl1ykHx59vILVX0Xo2ybPgglkh91+10M674Kfo1Yiag4jjfBwB3Du4th3fTAHtdV12mX2zpoyeRpUk02BS2tbevQWTsvSTxZCpkPQE/A4dXxAo2qpLkGamAozkJj5kDF1HyxVKSoOhDCQhH6xY9OotDjBEHOKkrwcqWHSwqYRh8UqU0xCWVSxA1t6cXscJ4VADIGATg5chU08jHL/MmoGcyyEeBQvvJsgBaqwQC7zjLoSXbHbDI1FH3bmkXIEboI4NF6yz4IshmARP7kOk1RJy6piom2i7MU7Z8Id+W2fO3KKP/HBoInFZGdoc8DVZn1leuqVJbrsr39TMdeHrtEGZt4y7MpYnI1EAJv5zFR1F/svRey1kf02wVOiOnIt2oOAiKDUBg9Fw9itEzC9yLMjwmf+R0JFHGMhAqa5vlK//8FR1FfWO4EgWwrGTPRnPRrmIjkISdSTR0PhBBZlIzrk4lsI1GzQSEzmWbXFOHJ5NVeGFCBiy/CyIUC4IdwJx2mzyK1FGg24ecbYTUAkjQlh2YtIBPkJEHmLYJoQQkE0pAuuPRmNKMUceliwa7nPf6wa0Foqhvb5znH63WUXqam6lOOwqr9k27oSmkHuJgDyzT330eqli7XdiDrtVBNSYxjlzYCv6UlrQUdOq1H3HXgHZs0NbTbRVcQbRpBCOaPOrSlQN+bcBXFEvGazMhkWVjX1VIZTNKg2MS8wEQwsAUDkBUwmCRLwtlEGJUc+B5QD84KNh5Pkwa62dZeExurCyepIMPEM3ACTvQbgZLCjLTAxGO61JB+icEirRrMDWaxrmbTG8jr9er99Na0+qYglz5B/YdfixlwJkefs4z1zx3skNMA1qWXMiHn+zucGZi5i0MywuzfTYxDUVj3ugRmwlNaWSEIX/eV+vfbRYoo/ctqrUKrZQHsnIF+O7DKjgDsGqD5t5N2deAmzFdYhGBwGrE+oX7+fEX6VcrS12NOl0O5jyJM2qb4KOdDUUKvzTj6aYMpkAk3dAM4SsHBCGR83EjJO9mIeoAUAso++IZfd94LufOwlHNecRlL1M5L0gxootfrKsFO5XjBTje+auWa+o5f5ctYypkcJXHMYRiiKxshgflTXVWEE0SZigHgAJlaWOfOaQCgu5U7c2ORpFs4afbyxT+uxzxvGTtFt99ynyeNGOxXqQYtkfsm21QBtoDK5c+c9D+gnPzxd08uo9xtdrtFekznYrqRzmtr3hIuoCpE2QOonbLXyxTwAs8qMKmzSJoj0KiSMqbwOAGyNUsy9KgoFSJ7B3KDyohomIENNYA+gzQJ2xyYFJMXYsKXE/SHsHAmdSFDXRoZWGoBncPKCDKYxapFEWn1RPkdrFIzDBWQB1LLli6QBv1Fv5qRhO0ABci2megHVcnJ9FzMBQa7lt3vvqrkjSrCZ2RcOuICpkcMxtIlxsbCKMF0cQDOx9nc3KtuOCZQdJsSxoW3AuFYnUYnfvfTqcCGpMvl+ueidsTKa1UV/fVDvf7JWV9E+YCfsyVr2p6bdcQzNE6G7h7OgqQ1nnDzq4GcvI13B52M411LG7jbG/1lGpZvmOAGiigFXXFeeNU977TzDue8sAZs4NGeedE0f81AEE9LrpY0DgC4P5nTVPY/p+hfo1wHQx6FRa9CMQX4PoYVMk4Z5FdPAxqhHA7Hl0Fh7BSvMNY39Tn+xNra2qaY4oGk0pKmEJM8l+6ldTGInk9GNT5JCC8TJyutEyKyn8OJ9+OsIq2vfb+6rX116mYaPGumwN2F8IGfYbOi2sG01QNuxk0jeSy+/Qjdf81sdNq1Sc7F9axn1jrg1VMFfR8rZIFi41So5zGEIkKNgUiEOyJMAPEdGlwu7zGzREPsZKF0mudBjbgY8WFRKQIPSKThWfBhQwL4MYBYTwaRHGeaMK0AgBO4pg2Qw0yOBM1dAJ5qtZrnSEUqwBgC0I05s8Hn5EC/Gs2b43cySgklzJjeA5EpzHQV4WxeqeBF23mISl0o8tbp072nabkytKmnakmLh5M20QJVbNLECs8XJ12BSLV3UhV1u6tjOORj7GQSAjZsjrZmlQhEsA35DgEgcShyns0pUj+nX192ljxdv0iwk188B7QRHjhWwg4Uc9gBeD1La9J0Hqs+H1OY+gLklahngF/D+EpbBq4BsXHON/nzIN7X9TiOc2/dBQw46mIgNgGXFCwVMjWIWgc3FTc+9qytu/7vj4G9TmtcEJK3x+x4Wvs80D+ZEEIndSM6AUXQmB4whsnwZS/s0SR0hzaAH+nNDPqgVvTlt4L3Z6y7SFHyeNPdPEIZBsRTdAJrOzXlZ1uqjhGzMmDG65KKLddABB7HAWLSMoxlfX7ZtVUB3rtuk08/9md595XEdM7NKk0uwmcm/dUP1BJGuRskZo2GBhyQXl4K68WMb2kAE+dx4gQyDmUQiWkgkgA1obEkByWk3Gy4pg38tw06GbO9tdygkxCU3iGUBoFwkGflKiPSRD2FJSlYBTWhfGf5mHnucY8fIeh/gmhKYGAZkG1SbUU+acA3jZMGTnJkKNmbMThRu2gvDEcyQpxDCdEK1boq69EECTYE6PXmfnXXobtOU7u3g4tk3gAnChPiQ1iaRvSxEr1F+Bmjunz+yWJh45xx2nsHJMemWsZIr3gaZZGgW6EH7bqk6KXA954nn9Mpbb1EWFtc3B1w6FsNjUFpn+S2PseG2FjZ20Y5tbfDu4vP3+Hm3J6FNmEWTKe+6/IzvUnK2jbzxdVT1UDiAsEgwvi7LLwF8GZxHS04qLsR1PUXCV/39FcYvpWYqdybBV5diT6R4b7DycrEZBIF1eWqg41Q5EjhoTiJzm7brt7/ZMfEAfVSYe8uriAlIazb1qKOjVy1JIpjMcYE5jqGJ7d6H1ZRodHOj6vFnPl3fqveXt6hp9Hg9/Og/HCLBa76JgxR+bGHbqoBet3alvnfCGepc+bGO37ZIk/1J9ZItl0ZihvJREnzwspnMPC+TwAEGgpF0KCQX6icAWPysasxaR1K6KMVIoAr9SDZLrA+VluNIlKi7u0dZaua8pWVOYxVDYhEOmuLU+RWVUWhcivou4Bxi50aItQFqp5qZhdTP4Pai5hI4qshEaCQmE0QnkMjMAOdhwJgIsM5fmRT4XwN8nsVg/HGoALBB/XLaDCyDcvByzcfuOlXf3XmiI9WMjnLBxuRYpG4ksw8gWSTRZ4wIk2tctRv7dDOO+cl1INktwGIC3PZL8z3rOGhSOoiED3IxHn9c819bod8+9bGWt/cqNjCgMdAFs7CPRyKLMVaIiCIIOJcJgTau/VmkcoCaydHkdpz0jR10JH1F3AiQFNrLqs/z7BvHt7DgkeXOmONt2s9L6fzlD72jmx9+ifB0TGMA64QQXLgjzRkj7t9etuBzaEVDYhjpX1Ue4kWrH+7DIrXsRUCKeUZApVnYFVS4m5TdtKldYQRcmFrKTFk5+1M1RP2lpQ1UlRQbNFTBuuqlDcXNb63Wqrhbf771Th2y/35MiqUU/3t+9RC2tyqgl69ZpjPPOl8r3nxRJ29bqhlFORojhug5h9TyoeKhmwLcrSNRGTxzlIyIzwJ0R0UBTIu8GdbSAC0AbWY5GV4WgBuGw0fijYfynxgpkjHagaUIFhT4PIztHQJsLuw6dwg3CTsWF8yRJNFoP2mSNPgyTo8D9xN67cU2tRo9s71NLfsMzEhVG2yrqjYHydm4jhIkSJJJi2HblpJTkKOqJEOBm9mZ70P7rSc060PS7Ti6SafP2U4NlCkFqNyOZqyZDPZ/EM/B1gp8tuWluLjeAPSeQ9MBKk7BtVq2HDQWPoAtpDj3mwbIPmzVPDnKTluALPYt7cfyqO03VqzSP956Q0vWt5Hcgy+BP1GKWZfgGtNcSxjTIYSvMqq4UvvMmKQjDthBpTjSvaTM+gnS+L39hJQ5HgyItRPLWdCDc3m4f1hkXfPU8/rTg68rS01mY1kBPyilRsLRKQMx12UzmEc42Pi5Tawy9jZ/JUVe1VXCPjEf5pAbFx1ggZh1z0pRcWWFc3+Rnl6qZ1ggMEclZRXME9VF0RjajKojmvhkEXJugkxr4J8fWdIN3RrWjXc/oj123R5TEhcerfVl21YFdCu9087/xcV66q7b9a1tSrUzjWCCqNF+W8SAwqbPVrZlm6F0HamECwakmFTzJtgcB8+kFoOVw1bzmYpm3zyr2APN48NeQ6ioo6VX/ZEYg+dTJeFTs+dspRuFZlyoJd1nAXgMGihp+QsM+qYBHCpMjiQRqKRVinNcq73zmMbgHTNjl/CvG98zsDnb0J/Z1eY2hOmyDmppIVK/E2lZiyQ8auZIgjUzMYnipJvCHwN8Szv14SRa7wqvmRXGWyO5THoX0Aimmo3Y81IFYjWDNhR2fPvU7HC7AkuLtc0kqWX9mSKJA+T+SJy8BxYojp2peT/SvYRkKus7MqLY52iJOILEFv9glQ3mDH5AIWemD5IaW9kNGBMEVD6lGc3v7nlCLy9cT1AnptHECUaFEUKMpQkE066Ds+VcCtdlY7Z54/pQrryCzsJsqAzCUZMvZ3F07GwPZow57H5MsiR+USrB4uJewlTQZCK9mItkM3LNGRzXFGzLKoTPW59u0pKNnZq79wG67Y47nXu3e7B5/rJtqwLawHjF76/VHy69QJMqPeRKBDWWNEEPk5cxcpJBMeiYZPYBWpO8DqBNLG3eDNxD4MphRji1e9iSHiRoAUCYOo4zSFHSPy3aVc4qD8MFW4jVh/QwrtoA6iZoYJK5n2R3y2+wMdjUB5gBoeUZWJaayUYf4tMWk7XE2tLmBmxb3Pg4AR1ZncQ8iPn1HibJApxQa6uyZ3OzTt+rQcOrm4xaRv1yLiS3u4RzMOnFAZpEWmQMkLuR1tb1iVQSBeG2zUEy84PoL/vy4eaFbpmIlutiILLiVgtesLMDbB+O3FDyiFGOnAI7FqlJqM0RFvgZNi55QJdGGuYsi81VDhsywD4DAL9OHy3q0Jk33a9FbV2qQpBMJHmr0fwbHGKrR7R5QKBjCtq4DW6fB7QfLtyq3MGwMaWKsUBKAPWwBnJPoAV9MEOlRIpDLJK0SSSuwcXCbMceN5OkjGvsgv4qLq3DLPTo6ZXrtHBjm2obRujhp55Vc7PVd+Kw4yf5rYzsS7atCGibeJdemv+ajjvmOCdxZSbU3fQS6DTUTghbzpww83oNzDZPjI/jiDm8r00ifzfnbZBZZvCgd1yQtwUAneNnHOPabEvjKgMskCwgqiS9s8RCz7ZyAbQ5nG4G3Y3ZECc9MWbSgGSYBEBuJeqXxQEyx84GxynA5Htmx6ZRt1vavhTQ7FzkQwvY8bg+mvJqDVbVcopz+6BtKtEUh+8wTqfOnqZqpLTV65HT4zhQln5ppofL8rHxI/JomQQLsgRgkh3i2KTmoFln1MHoG4OFnWvjY9LJrtdG29JUzRa2rqBGNdo42vjZd5x9TKIy0LZgLQPROo1mMZEM8d0cocSq2nFw//b2B/rLg8+SitwPZerRJOat0rIJGUcv3zFtYKLIfJstSWhbQBtZtMNobVaOVkqQ3M9loWX8zFlOo+qYHxZkKX8PIXxscTnXR4DHCoEZDII39A6J5rWyO66Vrf0aYEzDldV65PEn1TiiycGKo6stHm5R2i/ZtiKguWkkQArP9RCSxd9861WNR+VNCqfUQKDAg20XwEMuxgsu4neH0mHCjDayjblypKSteqdxID8jODd5wJGixm8AygqKEtsQuwvHwUR9mOOUkNQeRANYroDRYzmAbO1nzfZM4Qxm8eIH4JC7+X5vFPXHJNnxbTk55oaNPJu14N3S9mWAtr1DADACv55HitUwAV6YkI/4fQnjEI0MBiaaGsL6ztzp2rG2UuNQt5ZimYJjDjCJDo1nwaAQ1824GDB9SGVLCXUqw1m0g8laRjeyCOxvBmZb+PxnJpyB3k2kzjb7m1Nxbn91EG+Gna0PhARgz8DWmMdV4DxBbwKeO6A/3PxPPf72JzArBTXQ3mwsGqMWH8GFP2Otgu16LNhjw8PIIvH/a5zsGmwzrftaL/fEPIwmclhhbR/gYS3LziRWlHOGWLxl8NUhusIGCJ4VWMhBJHWI8rJe5qOd12pMp0/b+2B7/Nph1i762523swA2S2NuyPT54Hx8BZFCu7U0YLKxffLxf+r7p/0Q26hHY6B7xobdKmdVZplsP9LCqB1zgEIAPITqtYmxwbFKD6ctlb3jgP1MfhwH0BqdhKzqGSljkstosErsxGGAJAQgLIpnHrJRRJaIZDSd5f0WGDAOSUkTObgMlvWQZoSdQR7UD4NA4ENHYtvPL25fBmjbrx+1ztTQYpbFxPkTTEqcYY/Dp7dk/FqPVG4z0xf7diYJNUds06TJo+oUqh9GKBkv367FFqD5pFBelpZqORdWkuXwrQDaMS2QuBmMai/mkSNpQZf15jCNZOORROJ7AZ6Ttcd3bfDsvzxBIBtd283o0ALOeZxPltGO+KM3Ptbtr7xLE8q4qnDGxsIoDWOuishoDDLuFrBy1jjH9RntYDKSy7WFMbTZOWxD9hNFLXa6mqa4rxrYixp6Z5cy3zSDIqcEtoXAC/LH8SUCCCULQkXTXrX0e3iaQtLpupTEjKofPlLf+9Fp+t6356mMeR48G2fiWJZoNWg/fwWAthNbAk2FQ6v4dNMdD+vHZ59D/7MYktoDJ43nyz6GSWaRweECsXOLjAFhFVvlslFjZg58Jiz5m6lJP5InxORmiObl0H/GezZVlhMxtB5z2JZIcgOrRaiMr05jy7oSqFYI/gjSuQUGoB8nA1jwsis1795AzBDxHdtMug3KauftZ//8C6Bth8HdnZ/eoAVcADGkb9yOg4YowjTywdrEgqhetFUX5+7gqQFmbqRwCOtrqzSlxKO540Zq19GjARPXYs0lfVY9grQ2+5+JNZvZ7GwDkwHc0jYd25lxMJ7X2J9B7cZdseAdZwnkGqjN3jWwJTF1fGhHi1r2DVA5smCZHpi/QMs3detTMg6LkMpNgYTGkFxfRYCrCEnMt9VHvof5I7YWbT68JoS4Nxs3EzpD2xCg7b3d/iYqUhZSdtWFKrWcliIWmlGOJbQx8DDXBkozWwiVMRPWDQqzkHmvqKjSnnvuq7332EM7bre9Ro0ZwbxwNmdCWIhoPMcs5fqshtRC/l+2bVWTwwYAa4gLx67kt1tvvlUXXnCek5xSRIejpiKX6oj/l9pqRcKEAUMWlWkePffLxZKHwZs0F541EANIaAza2QIKInvFnozG0cxkdEWAlriUnjBYxhBYx3k3QLf7TzHRgx1/UNMAay0qLIVHb6mJNjmGRBt8k+SOacOAmoQxSWstpyxRipXGBSHx+A+B4+zvZZV5TDKyqJg3pQCDcdYWuvcj+EsxOVLYhykDI6cZAMi9ePIZetPFuJcWaKkYXpUJOKtSN9VbyiIfS4LQ3Aljtf3IkTxugsUL3WUtcA3kJUjtJMJooJx0gGyVXbpz/QZaA7exHVmoBWNSSoliWnqANXvPM06ltjD8VVq8rpN6yTf12rK16umKkmtDJJK5aSSCO5l6ylHMSZQMxKQJF8bRw81Fua/NaLITGivnLHiOyCSZz8ANgjbj2W0sGUlnrnphU1ZDLa5jIfeD3IaRTSqFgerc0Krujh4Ek3M0mKoi7OIx2nn2ThTwbquJFO9OnzZdYcu+tPXiCD3b1zZO4Gz20zT5lgXP5p3+d4pkzVFizIn+xPTaq6/p0l9epvWr1zDxfUSaqHuEr6yEoqlh4PwegilcpDEfcei0AlIqBQCMVOuMFqhDI+EJ1V2MpJlB7u2Mco+qWKAZG1Be7GoQdKSz2ZYOUJkYszktwtZPvgdQZPLxrg3QNgFD+yEGBlkBVj3HsgVpRzPpbcc1+8+ihHmqS1MAy4ID1n00DHiLUOfWLsG47VbYmE0A0Iz8AV7dpoZYmCYnrblL3gEyB0QKemmX5Qc0CRKFsrS5dSPF3OxrdYDjSfTZZni9thnd7HTdb8DkLULSuXnOSwH71iS10XZe9nXMDS7RzC9brGlCcFatPVBcomWdXVqyaIUeffMDevRhsrFfyloMcAkjMf+aMS9qucEEmZBW8FvKWJXRyjfKuPRyv5YqOgSjz8PHcG4INj/Fw31YJyUzZWyoLIXR8lki0HZrY9CZnK+8sUmnnX2WvnXAoWgaUlNx0I2vLi4rc0LmOca37nOpoDYvQ5tpzP/JtlUl9OcvwJL77aKy/DSe9B6afT96921qa2/RACCzqo9ioksV9MmwfU3HGFlvLEiCWrcsgxZl4q0TfD3U3M6jS52nXdUALhcSwp5kZb0onHMglc3ONpLfwGgZd5s6SW7BdrPRtkdElFKuZKU/g1J5M/A3A9o0BE23nPC7Q5kxwWaT2/jixuGsmcDGMWKfAY7dzfeozoc6lNa5EhrgPoMgI8j1Wu+JImzSIoI1NeRf11F1UkZ9HB00sE8JUCPSjR/vJ2jUFkhqfbZfm7IDiiBVk9xzMsBYmBjHn6rH1hxXR64I4f4RhJ3N/PABYI8ZxZzfNGGcVzv8c6R7QJ8iCduNqmQiWO6OzWx2XpjrrSInuYbF00CQpIoEpS4otUrMoyqkqo1Jr3HTCJMQiyNJ+wNn4Jx/NwPLtJaBl/Mai2IpsgwFFKpVw5PLwpgZ+I1lskY/G+HmW+H8raXEod85Sj8844caP3Fbh3EKEcRhbX62GZD/pwD+7CCbf/lfA7RdpL1MPaYZMHMGTZ889uyzuoWozwuPPaowTcETSDvL3LAcV5/t79jWAAnvthl2ZkR1gAT8oOqZDD/2dGCzgzKUb8w4Oo6kJfNbUMJ45i56rg3gTJqgBOeOfVlHg5ZuWA5jPey6Pm9yWNlUGikbYCKgU5GoHNQWBgewSpSsSR4mp5P0x1Y47U40SR+9p6sIhFhifxGZYo3xgCYlS1RGTjKdaeCUgT/fTWBSDdBMPceiLoKbLaBprLN0EKkdAEBGg8VgSlLY0usznVqQbcFhImWS/nvtfRH1Worlf3MrR5Vbd984CU7gygkhg12SiYAaJon5DHY9Fv4uJb+jDtCPJgzfwHsXj8ZL0cfEniBmHfwHVZTBegjQHIdj2jsOydhijvEmw5wYdZo0ZxbB4iECaHRqP57uBnyLDsy+VgI2w8aN170PPKwJ245z7saLLWdrhDNCPJmDi/u6WSpbEYTh5n+ybVVAf+mFmMTJEH7GiEqTC/Ernj1yw28uVSP01QgS6i0EapSPOXbl0EZh1CooVYObh9Nww5a+ady1OUyWamhdjLwABmsEOJipgInCwPVTiRIFOBFyaAumzhlwU/m1FfYINMFD48TxnS8C2qbIw2R6mCGmlpmDF2Y0rfHLWoBgj4KL4ImTTQlVB7sSKidvu9ZJtq8nob4kS+Ui9E4G0K/yxrScvAuhcgcsZZbPK+liPwYuZDy0XlHSIqdIOM4Jr+GczxKxDCrRWumJ6EJoLel3h+6vzlxEq8g481PB0paKDjJALDYg4Ehp02bW2D3IuJYDxFIqwR9bvEyvfroGVqRIY6g+GUHPizK0gx/BAQyVLCL7DU3Ql+xTK0ur1xVRMSkKEwhXjw5h/jFOyITPts8AzScOpciiyEJ9GstSQCOGcDiL+a6HShs3QMYiJC9jQC0sxiypvlHU37pYXpswferGjNZDTzypsSNGOZmXpmktw8+04VAtqZ3487Wln13If/OXrwTQZlJkYR7sEWHd5BNMnjgJaRXVAaNKtcOwMsc5ah+IOCZDMUGSYiRiezsplJgXOLiOfW2V1eaAodUd4eFoZoBtRBzaDY7Z7GUeZGkfIGkLgMk86zIctRqrMOmLIWUBqy2ML0hoA7SzLEhpZPmQR+FDXZJEA1PShm2YJ0Gp3hvWcKRvPUvMn0eysloiLFLL+W3kmYFJFu0/3a10Qo3QUw4niYYxPuOXWRRp7h9L2OkqOsZdoenJKq33xUi8H1AXJWAJtI81ZzQzLOJOaNSwYt29//4Aj5YBZJ/V98Au4HmaFnIcMsbBJKTx0vbg0GoACjEBWMt19VsLdcubFAVQ0ROgQQskITYz5hpapAapScKgk4QUxY4dwIFcmevUx4kN+C0xoroeTYPjp1zVGRHD0L8AGuFgdrQ5z9bD2nLJ66kgsahr3vJhWJdVZaVqae8mm9GikTYZaDfyT1bj1C8iN+PqG67TCfNOxJSzA9miwNPgeCadhyS0vXfOvVliO2/+m/9sVUAPXdgXz51ClBphUUSCy4bWLk3E6ZlEecp3x5eoEs/cR8Ahgg1nfdtaSCsswSYrg5rr7usCEDhi2KSmknKYKAXas6KdSayhzAnb2CKAfaDYEtSjOBx5wsc2DRZAQehrRF0xEjuhCKo7QT61UYQ28EbXmWR06CC+kUNXp1kIlK5pE+HYNi44Zs4Rkt+L5A5QPhQwItXME1PJHN9k7F5V41SLKfFG72plifhN89eqnmbpcRZRAMkeYJGFeU5fjDSAD6MtWt3TipnFtaIR8uRJhFHXtfSoG11LHjfZey8uexvHza+X5x3Jfp3aSM/rCnKi+xg746AtD8Ym3uxno+4sB9sKcwOs6jwL8bGVG3Tbq8vUCPW1dv0mnEGyGHFchwfLNNJboTG5cpWjJSyfOcUYeGiN1u1J6t3oGi3MtKmIZKR9rUck42ROLSb24HhyXogd52WfmVlhLcqa6yswi2KDuoZ5Iu8LrUGRsjkY+AqWQ5NBy63Bf/m4J68zL/2Ffnjm2aqhXM3uwR5b3m4ELQAALwxJREFUMdTTxM5kGLLX18LksAva4gbQLK0yS7Pt1t4e7UizlCp4jD3HNEAfJZxnnFTgyfciRTMAyIBjNmAhSsUcA2kcq9241QymAFqWwYkzgatStImiJW4DUsqHidFFuqGxBdD25CVbNQX5CzieA4xyEqaknf1KcdBqKTZIAtY+nkCbhG3wMuEZijE/IMW1hXNgFjIZSBukXBCVGkRyfyNVo6nhaj3u2qDXY2sdp2+/xBjV+8J6Uy2qpgBg78AIreOJAqVcR4hkHD+TTRNY1aFWBipNw+S1tH2d/tz9OimRNJCcOF733HQzx2IhkShUwPn76elnaB3NYY6mW+pZB86VP9INFUV2IVRYghwWJ+AB0Mzxtd+Nk7aHi4YIVZc2DNMi+nn88Oq7dMZ5l2jObjvrwRtu1r3PPq5upGaYNN49C8M0M1UOwxFUCRJ8JE5neXmZEhjbd7V+qNdzlAoUOrUPGW5jqRyKwK5AWpCGgFBhERTDcacAaQ6H3DZjq8L4ArZFGOMc0qbAnCUh57NccwZBY4W8a/j5IY+xu+r6v+jYY+bBdmFWAmjHFnS+vXX+2aoS+ksviRVnyTL2UB+blF+e/1Pde9tNmkb1xBRKrkbxWIZynMA8EbUAg2W2WB+ZdE4xJQfNcONJ1HjEcjJwOuJmzyIJSgGb27xzJEcaUMQxFxBkSHdC7HTVRMQoxncGYpaYj3A1kwTTJYkDVGxOKCZIEjumheMtwjbtAsRQwCyyKk0vbdS2vnpNJXFnTvkIrSDL6KKNL+qtlqWiIYOOoEyVhgbqIrr2qHsd3ffj2j5fA8ChFuNVThpmXyVlUCNGq5JMN+uzl0ZlxKFalyfadffy+VoVadfh847Tj396tqI93TiHtM5atUZX/vqX6ly7Tofvsb2O2WcXTR7ThJ1KoAQa1IJPyGfGA1MFte4HPFV0UjKHwUX73TVdce1+ysWavvNc/fWhB/DKevTM66/pigsuUWdPj2qITzaXVmr3bJOTdD8uXEV6aJnWkmjVB6344dIP9UhkEXnnaW3LIplKVNdMpijnqijjeY6YCC5Aa9LZbPkCGtKeDJAy7cVEmORPM0cJrjWN8DFqrjMXhPVIqIfi3zseIQ109myqlphA89gJIG3N7SsBtN24ebM+VLpZAxuXUw5/4jH0WlugSUjmMv5mD1Wvweb0AeoCtisClKc3kUpoqp/PYKac7zp9kDFJTO0W4837kPqbYAyMl6au1nEizUkxEyWCg9jFA3esr4Y5j/aEqBSAMmbBh9hJ02BmKUDeAEhSMBhjeBTyPjWTtbOnWRMbxqDuSbIh0rm6v01/Wvu6FvW0aaeSEdqNzptFnClbTr82auPeLLRqeb5PcbzGaneZti/UaGIxdBvpqtU8pL6yulYVhN8t4zAFo1BHbeOyZKeuXf6slmR7dfhx39EvzzhH7dTRIYM10NOlB+6+S48/9jhPGyjX1HHNOm2n6Zq6zVg1EGk0VW6d7F1QeAyEk/sQAUAvv/m+7nn+E72H2fGT887VyT+5gKbuMD600b387PN166P3kZAEdYgtPMpTrh2CDZoQqOHB9tV8TpUKzqqHhfeP+FL9teUdFeFATkAij2NcG9B4TrU9pWVZHBszdyxtIYPAsPyUqNUq2lIjAcwaQlo4Pws9Z5Tmgg6qZ6jjPP3cc3XRLy4mtdUYLSbUAI3k35rbVwJo88vN4vThiTNfvAp69b139MOf/kjtKxc6TcuLUFtVALoByqsYz8PNwLpZ/UP5yk4OA/dvDompNCv9Mc6zDVt6BTVq1VBd3xru1bASP04IKZ08GKeTz+PYsXnOawsgRUMNq4wJk63VgxmzkKywNvShJxXQD4qmaMaOc8g3KOFRCxmFyR6zPJG1uXb9ftXTeq+3RbuWj9OBfbU4WsWUNnXrvUCr1tHrbYDqlQx2MSKKFgRQFCzO4YFKfTfVrHoeqxweWU/rg3pSK7kuBqACz99D16UnE6t0zeLncOYKuvbXv9Guc/dQR1+vUz+JUaqXX3lFd917rz5dtIgn27LwoeUazEmEGWrgZUlZEZytlUQDW3m2dzfhbaukvujyX2veKaeoiIKIAIs5joP8+AMP6kQ+m1XeKD8FyksI20/LVmj78mbVULa2DbZ/OQIE9hEGyaU7Wj/S4x2fYJ9H4K/dmokmHUnrAqdGEMBa2N0EhEllC670R2kJwxgTJ4OTDqgHZ3kDjm4nEntDX04T6Un9GM8xr6E7kzm3AUxBR7Wivbbm9pUA+rMLBpAOLWGrl/tZ29Ghm268Vs8/9ZQ2rtmI+iJ1hgGxCGgt3T1LMCdALzAxJ46vYnoYa4DQxs4DoESreAICW047NhbpiFHQSAx+R5xyJP7QH0HeocbRxwgDuE0GmHiwNnKMT7DrI/ShavZU68RRu+vgktE0RCF7DtvcbY4ck2MB/POWP6xPEq3aMdis/RJN2kTlzWuhPjjWrsHSLgpkJ6JKD8rVateykfonjtV1kQU4dCltn67WgZ5RCtB7YkTdMA3j2SDmUKaQ5FZlE6+k1W/vUt3xyTPadvpM/fqKX6mmpo4G5wQ28AUs0NJDaVI3fsdzTz6tTz75SJ1tLYZ1szA2O07kkqDi09zPvHkn69gT52nq1Ok0v2GhIjyIo2iALIH3P35Xxx96uL6N9jmxZqp+3vY2DW3oRgRDMytZrlljJvMM8mqMNtpEIARqqED/8erH9UJ8Gdx8RrWozB1pc9vEvNjjNiwV2Go2g0hhA3SCRcIlUWZHGwIc8xak/ToWW57qoe1mz6Hp0FWaMHYUI4ogIhgTIgDlqFznW/y6lbavBtCGSHsxE5aRZ7kWlk/gRPYYhZ7ePr30wvP6+8MP0WlpkVPY6jQpgZe2pHbnd75uldMBeEvzgPuoqUvivYWR5js1hbXHiCJaPUPjUWLVMUCqKJxzGmdvUCFA/3FeS9lcieRdhuOZwtCZWDRcJzXvpG3cxerBaSvhsWQ1OI15pMoSX7+uXfc8yTYdmlMzXtvFw2qFanzR3aIWWmKVIfWPCm2jqfVNmolYs8T3AdJlGzrI6c3F9dPc22rr79Lc6snU/dVAl5FnXD/W6ds8wKquJAqIyaoNPO3pznVv6/H2hTrjrB/orB/+gLA9ahtzKYE28Zj9zX5ZChqsT0gc06Kzk4r3CJ1SGxqcVNNf/eF3euedt3X1NX/W6aedjHYiAGVRVFa+C3MsAh23avlinXTUUTowXaUfNm0PjRbVRWvmaynNF2ekKzSrUK9x8MNV9XUIlpSayH9ZhXS+ZM2zWk8QxgtTVQUNt/3YYVjhmDkU61oVv7Uw6KV5UGtPykk66iI620ubXjf2fIjazuNOPFHnnXc+Zh+0LVrYQG8BMHQwvw1C2vllK/3zlQJ60OIwE4AbZoB8JICb4+Zsg/dHnSs5sStWOF3cV6xdRCuuAXrjUeWNRB42rBE1Wq4XX3pG8194lpBuQrOQcgc34eHDYHTAD/dihqSofMiQ0GRJQXD3PDMFuo+FECOf4HXUchSVuEd4ir4/ag81A3IvUcJeOCnL+CtmMiySd0vfB3qsc6H29DVrWn+Z3lWbXnG1ooKzmlNEjkLjLG2HE9iBuWD0oMckLhrAz8TGcEjfbv9UV/d+DLPh1oGF4WpIseCg5qbVjsC2JBMP+R8iR7uejMLXXG26ZNnTFgWihdqzGj9qjApW+0gP5xSq2aSh2a3WTs2ptSSMX1dSizSVXnrrVZ3wnWOUojFNNSVgd91/v2aQ6EMZvNLWwwKTg3whLV++RN856CAdWUzRQf0MVRDpXF3p1ekfPkrtHn3q4o3aDmOqZOpoHHSin7AUYVJ0n4+s0Z2bPmLMOB6aI8C12+MwUDNcF+m9FFH0QptaIAploNKKcg0b0ag5c3fVmT84jUUy3hEqlmlnMWEzIW3SjfnfLON4v/W2rwbQ/+PrtWHC/tisll566WX99ne/0bLFC4mMxbRTbVizykhWAlAD2H0d2NyrcYLCfM0eh9bmSfH4NkrvEz61Y9q+1QkFhSMzpXykflq3u4Z5S3kqFjag2YLY0l6kyNr+9Vqe69XfuhdouLtUu7vr9XxyvRZ7BoimVWle0QR9s3y0w99CTDmhcstrMC4V3DmmjVVPRyKdeiPZpSs2vC1P0q29isdouK9KTUQZp2J+9LEAQ4DNAh39VIj8ee0beg3abOT2k3Xv88+oMU2hL/6AaZgQQVaXPaKNzUDAGnU2a2p+08036idnn63TJ+6px9d9QB+ACt10553adcb2mET4INiyuAJ64LHH9KPjT9JvZx6q44qn0CeDxzAT/PnAF9X33rxbHrTT3r4RGl9Sp/FjJqiJ9ltRMguTVUG90rNMN6+cr93jJXor1A9JmdMu2++ucePG4adgtlAAXNVcT4VJOZlz22jylMlqRPj8X2xfW0DbxHUhWX0wAuWoz+v+/Ffd8Ker1dW6SRPqSrVbpTVWJN/WyqBY+X04mu1kuhUwKQKoWmvT2g3VVM6D5oOE1uf3R7SaHIwZrgb9rHkvjSptVj+lYbhzpJfSeRTVXMojD5a7OnVR53yOk9f3NFr3u9drfTKi7SsadfmwXbWTt0Y9RO1SmDoFHCNzVi3zzcwgCwgMlXf1U7Uc7E7qhv4luj2zSsPSVK5EhtMIp1IzkNLFUIYW6UvghGWwQ7v7+/TbTU/ztIE27XLAnvrHnfc5AYoCxnIIXtue3mUVJF40lYNoBqirtU2nn3WGlrz8lu6fc7xeTKzTL97/h0ZO2lYXnneBjvrmt8nwkxYvxtw48mh5Ovp03Z6n0AASE4nq6RTarAhH9dGB1bps8QsqZfEfmG5UHWmfu0/aWaUtcS0F8P3DQnqIxbb+nde1PzV/N8dbtM3UyZr/7HzAHaGfHg4iXDZpgP8XGP6Xc35tAW1XOYCULWJC33rzbf3o5OMV5YHuU3n2xiSejjQeO2wAlzoKmHvg9NoI8blJn6wEWJapZ3ZqGlBWYB9vwPZ8nZyIQj6ky0bsp4NdY9RJGN66eVpeQhw1GiBxKcljG/7Y86Y+GWjRCDRDP7RVJ0+SPaR6oi4e+Q0y6dzqIhhDb26V4mxajw3LPHM6I/HTRLRF0EyMurGDW+gfYs1iftz5ut5KtmkH7Nc9XU0aPWo8yVZWOsY14HBZVK6G9M2LOv6p11uWOWVds2fvrPtuu1e1w+vVCYZLAbNZoBTPE6SCZuQen3t1vuYde5z2r5ugG0YeSPFoQLd2v69rP3xe6SqkJq0VimmQvuKdjxQglfY8pPi3G6Y7uRIsIyfXupLUPD+2+A9WPqEXPv2Y/njVOqppB3l5XHNNDCOBqp8cDmaKCqDTuv6h3dus/VhId/hbNe/E43XlNX+yGBRGhOMi2bT9n25fa0DDbTA4bv3msl/qyst/q/3Gl2tOLZlsOC3Wu6EX/rMHWy6GVPZgKAYJX+cBd5ac3y7MhyA9NFzwq6+Q2N6OgXfC6Dk6vGwKnGsx4V4RAiY/GfpvAI41RvOTl9KrYB0WQgVGHckVRwqf1DBTp1bPJJUzrE5SPOPY22HAa9XaPmLA5Jg5qZSO5wagnXa5LETL8V6HFCys74Z1ien7va+QIsoToSJ12r1xkqrq6PGGqi7C+XOjXVzY4Ivia/W7NS9CFfaTiehTU3MTfPJPNXeXuWrkd8d2YEQ6eObg4qWL9R2eA1jjD+sPMw7SniwWy6qz3O3FPCf78hUvaWmq26F6y/AfTpu2hw7F7Cmn7KmPRZonJ9oDH+xHM1kC12oq0s948U5tSPTrGP82GlU/QmMaRmkUTypdmO1wnq1yV3KBnmldoD2SdWQFdig1olYPXf+wdtx9OwQDZWjmvf4fb19vQCPlSOTQBT8/X9f/6Y86ZEqNZlfwER52GxKyD28+hp3oQW0GLZsMaZIk6JCnEiQK6K2L/Vq89Y/aYhpXNUZ/HL4vqpu/AUZyglRGBNFKsiDgFAHQtyUW6EXMAx+ApCRQR1ZO08/G7M7zwOnWSZi9CjB00UGojY6e43kQUZxTZjE5zIY288FEs2Ny8NMpiSL7bjUtwipbE3o616Jf973Hc038Ojk/SaPHjOQhkuUEaEgvxWHagPEziyrsM1c9obX0iT4406hX3G1a4OnSrJ121hGz91XD8CaKDNz65MMPdd8td0ClFen4ad/QGQ07qKeDvA2qecKwKaWYANmKEKVfAJcFXlNKMxeSv0qpRDcnzkURQD9PoKqmT2CcnJIsNGYJbMonxQkd8ehfVIXvsI+rWXtO3ZHR4UGY7W9rQd9GhXEKc4S6I0RAA4SxO8mqmzt7D11z0/UaPmb4/zGUB0//9QY01d4Wy/7zbXfp/HPP1hhs5r2G+dWEzu+EBaDRvxMFtDyPAuaHtewF2jjgUHSwAgW6Nr1A2mI0U6bzxx2m/Qjxbiwmr5oU1nKaBnaA6hSsRbAfwPGErfsyS1gIPDSHsTl78h46o2S64+hlCJR4oARjJB+5AJ8lApksSgNi6wFi5VBOwhBSynhya3Ljh4eNYR+k2H+A5HsfD3r/fewT/T26Qvv4Rmnf0jFONPOp2EqCM4SxeR6KVYD0kFviJyh0ZDnOZ75eH9Gx7v6+ZTRcJENp80YPJh0+fKZOqpmpiZWN9MuIqwTHsZ2FFiUwVQZTVELpVw91iuQGOm23YoxjjlZdyX6a86DJaG9O+utgvWIS/tAex2EdnR5etUA/WTofXr1BpWijpwstKq8u1q6TJ2kP2uAOH12nbvJmRGvk9tUdOmf+S5RZVeu5Z3FkcQTNlzAtZeNhL2cA7edXtH2tAW3BF5Q4WXf92m/33bXu0+VqhDJqxradSIaYZRNb+y7r65w1tgKKK2AcJ2xHsatICxnct9tp1F01Q6eOPRDpSRIPC8GyxiJIphz2boZV0QojcXf/R3q70KZyQuA/G/8NHVE3GcqP/tQcw5Lm08Zx8yoiChnG1LBaP/s7FsvgxH1uwoxhCZBh1ktDcNhwxWma7u2MUGsX1W87aeruJUROGoB1OorSf3nWlBGaPGIYTVZouwht+Gl7mz7YuFElPV6d2DBLc1LYwb6IEpTOmGlSTdLUJCKPtRQYREjjtA5NVtdI0BRnFTAxbpa7bC3MLBxtwRJznC0zjz+T9BUnvkQCJ0GeLBHLRF2YjD7yMMDdLza8rFs+fY/n2dRqY9c66h0bddGJh2sUudWZKgQF/bLd5JtTAgstGtAzbd36+e9v0zaTJ+jRf76A+kRbmfkBiWdntr55X6Wv+LUGdApHyEqiGCItXbhQ3ztuHo3+WgnNJjWV1q5l8KwEwQggIDENWexv0pohhyP167meCFI0pMub9ycAsg2dL2nXRcDFUkpaMR1C2N4xnlH4bmSd7o9+Qm/lmI4ctb3OrtneiVh6kVhWx2fV5s5DNlksliNi+SRmYtijLoaqxj+HZ1uFZJfyDyxKCikXJfAQWtWjlQQxrs0v03vpFkCX19H776Xv7jWHJ7lmyGXBTEHS1xBlS1A5/Ql02J+ff1ULPlylkyfM1Y/KpsMnc1+YTNayIEuKq4X/zdKy6huGyDmvSUTeOS8zp4zxNZrPFjHrjCEyr9LSByhEJjuugHM8QFP65s6CNhI5POjjv9EeokpL+nrIHRmuv+63hyrwW7zkXKznaGGefFBAm1SQ9hvCdMnQPPOdJat0xvV36eRzztUJp59NshQai1Rfi8ra825M431V29ca0AkkL/OF0wKkEdeWwXXJhRfr/r8/QBStl5IpkcNBGiQBEz+zBXHmaLgIzlySqNS6zgFNrh6hP075ntMsMUYbrHJ7MA4irIsH4xTI6Gvr7tAzkRV6LLZY+4+dph81zdZ4xG8MMJK97zzTBSHjSGFTp2ZeOI29N6vWLQHaYdZgREoJXlgzrn4kYm7hRr1Y2q/LOl4nzFyrc08+mu73pUx+ETY7aZeE/TfikGUIkFjehyVPZciiu+Kfz+jOZ9/Q43NOwDElfwPHz8NiMA7aci4sN/n/tXfe0VXV2R7/pjfSCCQkhAQIQgKEJkWQ5qBYAAVFqmJ9lkGfjoU1juioI6iMKKAzgzBYUBQZKVKkQ2iCFKVIkSSEElIgCSHJJT28zz7JRR6y5q33h6xhLX9Lc0lyc++55+yzf7t8v99dyee1ZWXDix9rJRgcK3Z+fuELN4SL47eJuT4cbEEIfEPkt44BaR2w9n3d36uz5uVm6Pc9+mp0y+bK8CrUMjq4q3cd0ansYqQJPDT+oYHq1raZg2oEkKA/TJuvXUfytX7b9wo16dwawhKuy28GfeGsWzOKkhbe0NyNpVzGDDdPtHbdWk3++1Qd/+koIYML2dxzIOeM0QFXj+6jJ9tyNtK6YVC1H47rpXua99LRkkJgjh4KRV6gEqRaIbFzBTiJA2cy9VXhfqX7FWlyu9s1POgalSLBW4KWSAUekEjGAeRYPFhryLXEXGOM1KoUXXTAdf+0HYDcT/XRvTPNZt90gExnjuo11y7Vo6s547lhDsLNNhXs3dG6MC2RL1ds0F68ZCmeOILWfM+41njBeho3Y7amtrlD7UAD1rc5JfxRBUbshQFbyFUL3LIX+9mo7d92gxsRwcBAduM5A30wMis1VnCOfKkUBXCD51O2tKQwm9tv1PrpVFdClMr88yd73iy/Bt769OulMO+91aNVnPq0a6FEOoHRoCQj0XB2iuKc9/2U+O4aN0UjH3hYL77yZ3yBHQ+75W8e2i5F7aq9RBd9xw8ccisX0ShZ+/b9pL179ygj85gKwHYUMkGpeUA4bI2mGvfyC4os9tSUNiMo0wFDpYngSegQSNMFZ4RBwBzPOUV9+qg+P8NMb7bZ2R2GqwHdxBoaHVVILVjMafeQhT22LMxwJztm3JfzzvY8Z1Yh5bOA84EqAIsSlnpaY0+t0M4gl754/AG1amXqoyiR2rZvFRVifjO6Q3tP6jBDKL/NygDknw8S8TjD7P0ppZVpbsfRSvYF5kl7vxKoZhGdTyP8ml6Iu1zm9tDOMWDAVpK03r+19A1TbmxxUzy1unlNAG10dsBwQogSIK3WiHLRiHora6OWHttNs8TfgapuST2o/m1a6b8HD1GP3teovCAdXDqUMhgnplFn0jRwutDpC9F9f/67Mij9rFqfAmmgtrVp4d9vIYddEZbboO1CGfzUXRpz5udZJs0TTDLLvaxNbN+lbPxWw4YNVReaBNPajdRP1IOjwW/YZCjDRdisbpsBcvr4Ca0oO6pvitN0T4OWeiH5VqocTNGiqhFBDdtw0+U0FRyD4e8uXU4Wf+kP67437+iJKn4FjOfZGZv0Tt4OTXrhPo2KSVAB4Hl/miDVJKimLeJLeGRhih/VFwPPG8rPAwBVal6h5mzdrukLV6tXQJxe7zRELVENZT9SEVWLAEqXPtThK/DC7uW+yexojYhrBm2Ga+19awT5knf4+RHb4plRkVMkd3cZoKpz7Frh7F7bS7P0+o/LdIKdLwsa1UO3dtfTg/sqsoTnQAII5nz4RESQnAbrFA4hjNfyRByH20ub0s/o91M+08sTJumeMSOcQ6rkg1n0dqXWf3QMbeWfcmrRVhozMRV2Z8fIrfJBBZo82zJqfkhFwbDRtslas+DuIYO1YfUGPX1NP93un6D0UGCieTBe8NCGJq2mWoGDU9bRY1pUkaHvqrP1fmRP9W2erCMgy86DNkqA3+ei9V4KjcsqHfbqttxe0B4tpr7ccqCVHKkXpbPS1JMacPIrxd+YoJn9bmKkXT2VgEQzFSZLKq3rZ3mCadqdKs5ykq16bNVWjUCFUdXUilet2aFHZi3S+M4DuPGS2cbx0JyBEOwowBjpeGw7Ercx2zHZ8TmGxHtYa99ATt6wQ/xgBvmRWPrkVyifrmcYuZvNETzHG0YzmNSS1S1FqRqTtkaNWqD+OegWeUdSBgRMtjinTCnfHdIePhPfqmtilF5/lB2QUqMfYUcq4o93jZ+m6/rdon9+NNO5VmbqFphcqfUfbdD/7iRYLk9AcOEpjhcnFClxFem6nj11LuO0Znd+WGGoLxUCTveCRuRVRJscdX3rH8dS41qS/p3mVBzk997qBO1qQtN+auNTn3ptEI0Hkh96ukzOc1q/gRBsffGaXnT2LBQ5C4bExg07C+MxYzIgkN18tpuY1kYQ/L5pRzdpRtEBfT11vGIjQKrRFSyje+lkr/bHGJAtuzdOwK7ZsHWnjh0/5oQLiZTymsbUV0LjKL319ffavv2I1vR4FLw2eh3Q3qtBLPnQUTwPnNVJLpxX+vnLeY7nnJX1MGo/QhxbtqsE26QuaukWipgHN16iQ3rlJrPwikmBGrTnc92eFKvxvXtonV+53ltIufHIcUVHh6t3Upyubxmpa1tEKRzkn035sk5ULljtlz/foEzvKK1btxJnw9AmlJRsvPOVWletQV96gsyg7WKlbErRg6DKQs/UaErrEQpiYpXhgT0teQKr6wvQKRfU+7sHV+k4W3+n7t2U3CpRi+C6FQFgegys8IO+SQCagpUDgdeG1Fst1yGFWmEcj2pkgRpex9ggbsO093bi6roDq6GsdoIdYHzeFsV3a67nRw1EnB1PR8xccRmDtj87x84wd/kGrf8+QzlAZvNpyJynhZ/cLAbB7ybauGWvlnb8L+hQviqill0Fz8mPensp0gmXC38sLjavbGpOJi7vYYVmlumfeFOytHzEynjnMWSrydujJd7BHiG6Y9eHCo5G1rZTnGau3oQmYSO9NuwWdezUCHUlcOnc1Db5i7iqdtciwSwpAl24YKs2Z1dr7erlTBJA1o29EHzUFVtXvUG7Ddl9xsa/8pLmzJytviHX6L6IznT1INiaMhCe0IvpUmUka6tLjuqTrJ0aO+EFvfzg086fHj4B4mziBK1ZvkJdqsL0x7aD1DY0wqEvMYIIEFQtTtqkD7y5eIHmnQ1A72ysvARbsBm6sdSttFd9qkjLj/+gF4u3629/eEy92zejzWCsDiJkEITuG8Htoe0gzN+b1KyxVSrOlDGCuFjLv92tlF37tO1Iqpo0bKIVvZ5UBDdLmTdeGYuttNIYZb/LLmLmALyxgbWK4Wn6UUsOIdyxykgVpUQ7aEdKoC78YZvhe3YRSMAT0zfrk4JtALhK1Co6SlMeGgVhmD+BO1kEWi8kKhZOI8cKy8eVeYIDZxcktn9vxV59vCVVi+fPVYukeAyaEOeyB/fr/PCqNmgzZvv/4lj21jsGaseq9Xqt22glVoSRXBHL4pmsU+ZDIlYK1mP+2f1aXHhACXHxSmzWVK9NncQ4sWjnDG84uFNvvv1X7Vm8TmMbdcKwb3H4gmVoT1QD6ClD99gueqgxxilNWQhvhmDbuhmniRHaxIBMGkAfZu9Ubs8QfTxqhMKBu3qTvBml3yobF1ZdyMFRMhyIhgvPOQuT18c/nJCGECE/m3CgXBOWp+vjVVs1veP9uiEsmtcAnkrCVWxEVcqbv1j2FvzOSAM29eoc3tQaQsEBDF6y+IZKhd1UFipZ+c/5IHZc5BnW3odNqId3zFFb5g9OH3GL/NAVcWG8Nv9k1+Es7difpkLIvEN6ttUNXVvzZuiWUByfteEnTfzXZi1ZskBt27bEoGt3uF8c36/0g6vaoC89J0WU7m66rb+ydh3QBz0giQJSNyFCb8pb5plBNSg6v1Lf+eTqxdOrmKF4lsYA8wZjY/TS83/S3aDXbFMuoGY9acpkzZz4jp7tfKtGNumoaJeFFDQkcDdG+g2kSlBmQ9mttMd7mOi6TecqZDR0GfH67sJ8fVSyU2PGDtBj/XszidZGZNZqWpgo5YVVZ9BmUeVeoSqjzZ+VekCRsNkjUTdy7A5PuI9ZMa98tlS9XHF6rt1NHKcN6ARiC76kBs0L58AvvCj/wEh9+GxYr0PlKqXObTe+DekxMFUlgpnuXcK6iPa5LSeprIRaFcS8GJj2j23+Um/366NBbZrrcHARTZ5t2n2IfioHFUJj6qauSXrg1h5KaIRyFOCtIHrcH2w8oEnzt2rJwnlq26HVbyHHxdfk//vvY8eO6eYhAxR6rFjvthlOdm8bPGUjU1YyIgDlsVCASAvLD2h+xQG4iNFKCg/XzB27IaR66qn7HtKzr46HesRoMcptb06fpOnv0jlL6KEnGndx2tJ5tKmrKPsFU11wJM4w5GpCDxfNGBc8vxro+tb2/sfZNG2pd1LLxj2q+ORI8CW0mXHPJTR3fG2Ld3+4CwZN+IASaS7dxfe+XKO1Ow45iWKX1k11c5fW6hIZrI92pitvJai9boMdb2iMl9M23oJE1bFI92vaIwbtDdvYn6StnPrymeJCHDZjIeD5lcNVrIZYa88xQ7ZWuj2alzbBzCpAW6kw2Udvm6vHundQbOP6mkzV6Czjmbu0jNWgPl3Uo008JTs8PdUTL86r7Tr+OI1pK/doRsohfbNgnhJonZcT4/8WctjJ/TfLwgxblyZC27dv19DRw9WpuoGeju7F9s2JJtwwgzYe41m2z5S8fYQbexQbE6g3E65Vu/AgrfQuIfE5pM0Zabpt0EC887uKj4l1DPTJp5/QLkA3z8T3RCahPVK6jIrjIjK5QeeBUBqXrxySbxW1WBelrzwqDnm0fT8/k6aIrpGa99TjKqXlHUBCWUXsiV/EoK3w6HwC4mWr4PJ58PTnqV5YDI3NA4ut0aeLNmnhpu+1/yTMlP7J2pKRRxmykx5M6uU814sbNp/8IICKhdWxL17mbYtJKENRYwqkieKim2ojL6xLmFtwGg5mXQuffMDq7LV/Dm6GPr8v5cJzVCge2b1IR+gf5tOWb1gvXC8MuBlqVyycsXxSPQgUPBcxXQqIwA8CCeo4L++s2qPlh/K1fPFXimrc0MHSkDFcsXXVhxwXJ4WzPpylp9EhHpPUX0Ph/gWQXJ3A00RQ423EtKeFXrmac2SNolGkeYmtMg4iaBGjj6FgQ1j11F827NaCfWnqMehWTZs8TS0bI1uQkaEHxoyU6+AJjUvsp6RSdJ5tokBpMSr9phddqUyvs8o4X6gfy3K5/Hhp4uzmcZF6/M4+6gvp1BuUHy0UYnCyKozAAP1myRZ5VFFDNizGeWrCHlVUoG0aLg3zIEgH/lUhonCgsbPnacHWvUqOiNX85GGqhwZgENDaEljYpmvnAKEuMRkzUKs/241iTHmr1lhVoxycuO0sbDKOEbudglVobNkDrRJGuREvc4BtdkxVEiPe3u7fmTFvISpEZ8KnxsWN6QULHqBUcQ1EBbRU4ChmB9TXlI0HIRwH6puVy9CQQb+Oj1r30s7r/9pfrnqDdp8ga8JMfP11TXjjDb3a/k4NK4rVURoqOd60oIn5ctGce/voEiUg1DLpXuCQMDTSM48gE2YKooQBXOAar/pavOO4ZmzcpmYd2um1mVN0fevu+mH7PjQvRioW/cH+AbGoLLkgzZYABz2tfCoOFf4I3aBE3z4hQcmxUWqBvkUCtdr4yBAYIfT1iJ+r0BDxQR2U0gChB3IzvJ/TFSIB87NEsrBI+bBbImGBe4DOO8Ws7bNIK4QBl/VDnf+ZudtUk+fS3C73wZrBIKlwFJGEVRMueEJsqHOx7tPhPBqs1gzWDxFFU9A3g7aSnSWR5IqXNWh6VCoGUx1hyQKdzB5bpmnUgOs0PDGecdSlygAKu+bgjzpADH6K31ulp1fzcN1/bUulMS/9+c9X6pbBd+qDGTO4eW0fqnuj/3Vkv943V7VBX+ydi5kY+6cXX9RXMz7WG51Gqh1yXLl4qDDYLGmoeE7IWsPgm0K9SmerW9t4hCFPypWXJ/+TGDRyAhkIyIRRsIoIbqqlP6Rr6oZVatGhg64fcodWg3hL2/uj0yCwponJx8a2iFT7xMZqHx2LJHBT6rTI9lrfHZ0+FwpNfmzldInJ8SsdPb9KjqMaTImz7dP9tPa1D97ZG+JuZQ5qSUyjysIjbs7MROO6mvknprTEeJ3qIl2DR16SC/h+0Sp91W2kPJEr8GdSJ5j+WrwJtfHLLafywi8chCChhtVknJIdNefaIfAYdZ37dHtos3JLHgMZnexNMvrArk/0vU6qWYNAncjhqHH65egMlkOoNUVWFzp9997YViM7J2vtkTN6f813euv99zVs8AAHZmBnwGz6Sq2r2qAvZkZkHM3QU889q9PLdujJjgMUHYg8bQkUKzAPLx/4QgeYb73wyRFKbp8A3xCPif60Rw4jk6FhlWPQNjMkg1h7P+r/O3NytfbAQcD3FQoNogrNVUyMDFPf5CQlNYtTq7jGCiPW9WTIuz9CKx7UYEFLOPof/hiIVWQr8VxWr7ZrWcGNVUaXkV4G9kKMSjXAxhIXnS1QIai2Kt4zClWlSSk7tOLgYUZy0GonlEiMCNHQDi3VNipUry7dSlfQT19cdzekXhQ/i3lhhHSoxfFweYN25xpmoG6DNYSgGbphWWxdatBEKE7L3IuqhU21Tak8qXu3fkwyicQa56eZbyO1VbRCCxGq57Ms1nfq1zNON4LC+8v8dQpMaK2Fq1exA1hownvQKbzc7uG8+a/w5ao1aLtYbqV3u2BpaQCM7h+jBhmlGtv8BgXCZq5Ai21i2tdKLc/WhAfu0sCezSB70hhxUXZDLiz9eI4OIVe79Si6G+kn9GNWNowPtKkbBDEHMUCJTVvoieT2ioNB7d+5GQaFIZxEiJ16bFoIrJMyZo/jsax2a8pMhlP2IvlzwPTE7w68lOM8j0Hbdm/LduEypMbKSxhMTDJ5zkiywRFaiDHP2ntYTUC53RnYWikeHFt5DnhvBCwh/aJhqiHw924+Fw7SDpUn+iK1NkmprQ4P7bzBxV/q3tNttM778zNs1ny180z379wGb0jBIipC3tB0bCKWYdF7r5+mdk3iGEAEnhw8bFdk3/3LQmB/++u9et8qtj2TvIijU1KzVBnVVCtTUtDnswTTPjMpob3hFVpXtUFbcmPGbCySXbt2aeCQ23VDQAs95I0qM2r70z0Pan7mZk14eLAeva2r8kDdhQIpLcp0ac7eg0o5nK4ff0plHne5IuNj0UoOUa/OzXVdciu1btiQkc50CCnFFRNCnGNoTwBt3gjY5dgvXhLfW8BFI8HzgZPnwfdVuLdqmhiVUJsMOE8RAqgEikeGXSYsKIe0WkKIUcBAo5q8Ajh7GD2J4vzUDM3Yuoe2eLj+6N1RMXj/Z/PXqU10Ew1t2F55PuXqGhBDBaSemjOxNTeEuBsCrnlny7pqgVm/tBinvoxNOe2f2vup1iNzXLaj2LrUoK2jalS1CpLIcow5BJBW3x/+qUgELg3AFEz9vZUPTR+ItI2YKTPTfw/1/GxNHtRTZ0kK3162WePfnoSa00he3cqTDsDUea8r8eXqNGi7OPxv3T+jXNn8lcXfLNPwoUM1BsmBx2Ku07zTe/RZ8R7d1LeDZsIOKS49qaygOC2cs0Tfbt+tgzmZ6oQ8be/kRCUj0dUyqSndQpsFiLcF0FNtjAtev9Ta2Binn3GdbD+2/82IYYsUEwkbptmLykUNpFh7nnNoPKXcH8zHiVPyRbDwJHK81n0LNUkzDLGQbTi2XgP4eNmak5GOrHCWWlZHaHDD7upTE6ktnif0Ss5a/aPdEA1p3BHwECELteMqOn/etPIr8KB2AuyG4T/nXNjDLxbbgeEEKRGznC8XQg9rDl1u2U1gH9F2kgo+jy9YmHHZm5RyKpXPXY1sQrBu8IojsUUWGIjtLHqKJahYLRh7m/waxuj52ctQMA3T7C8XKKZxpHPDOMd4uTf7FX52dRq0nQhOvF2UaidmlWZ/+qkefeQRPRN5vRIiovTOsTWqRyKz8L1XVZ9ZKLklpzR64r9UxJiL7h2SNGbAjUrg9xHEo8boPke1ovYiE2/ifC1+NO9lG7OZj1N/4sEuuLO44PT9HGSdFRm41iRaZIXm4axxgSZGyfHTqkIF1QWptF7jBsqionIW7304M1eroWRls4V7sq0n+UTpd4HxVA9jkNr10cqqn7S0YI/mdRiplpExqHnCBDe8Jp/XbuA6C609DDy0O1yoPbCfv1rt3TlRP//o//yXxfx243jQvocPy05wXn/L26u/7l9N8MAc8LAI3alWdBprFEbo9WHN98pn8NDiRwZQd47Vgh+OacrCtfpk3nz1+V0f57a5kgb9Px1iFZedLt+aAAAAAElFTkSuQmCC"
    },
    {
      "id": "std_m7",
      "name": "Burak",
      "surname": "Çelik",
      "number": "602",
      "gender": "male",
      "parentPhone": "05553332211",
      "notes": "Sınıf içi kurallara çok uyuyor.",
      "branch": "6/B",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    },
    {
      "id": "std_m8",
      "name": "Eda",
      "surname": "Öztürk",
      "number": "603",
      "gender": "female",
      "parentPhone": "05552221100",
      "notes": "Ders notları düzenli ve temiz.",
      "branch": "6/B",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    },
    {
      "id": "std_m9",
      "name": "Mert",
      "surname": "Aydın",
      "number": "604",
      "gender": "male",
      "parentPhone": "05551110099",
      "notes": "Satranç kulübünde aktif rol alıyor.",
      "branch": "6/B",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    }
  ],
  "homeworks": [
    {
      "id": "hw_1",
      "title": "Matematik - Kesirler Çalışması",
      "description": "Çalışma kağıdındaki ilk 10 soru çözülecektir.",
      "dueDate": "2026-08-26",
      "status": {
        "std_1": "completed",
        "std_2": "completed",
        "std_3": "incomplete",
        "std_4": "completed",
        "std_5": "missing"
      },
      "createdAt": "2026-08-21T23:08:45.942Z"
    },
    {
      "id": "hw_2",
      "title": "Türkçe - Kitap Özeti Çıkarma",
      "description": "Okunan son kitabın ana fikri yazılacaktır.",
      "dueDate": "2026-08-28",
      "status": {
        "std_1": "completed",
        "std_2": "completed",
        "std_3": "completed",
        "std_4": "excused",
        "std_5": "incomplete"
      },
      "createdAt": "2026-08-22T23:08:45.942Z"
    },
    {
      "id": "hw_3",
      "title": "Fen Bilimleri - Güneş Sistemi Projesi",
      "description": "Güneş sistemi gezegen maketi yapılacaktır.",
      "dueDate": "2026-08-30",
      "status": {
        "std_1": "incomplete",
        "std_2": "completed",
        "std_3": "completed",
        "std_4": "completed",
        "std_5": "completed"
      },
      "createdAt": "2026-08-20T23:08:45.942Z"
    },
    {
      "id": "hw_4",
      "title": "Sosyal Bilgiler - Ülkemizin Bölgeleri",
      "description": "Coğrafi bölgelerin özellikleri özetlenecektir.",
      "dueDate": "2026-09-02",
      "status": {
        "std_1": "missing",
        "std_2": "completed",
        "std_3": "completed",
        "std_4": "completed",
        "std_5": "completed"
      },
      "createdAt": "2026-08-19T23:08:45.942Z"
    },
    {
      "id": "hw_5",
      "title": "İngilizce - Vocabulary Quiz Hazırlığı",
      "description": "Ünite kelimeleri kartlara yazılıp çalışılacaktır.",
      "dueDate": "2026-09-04",
      "status": {
        "std_1": "excused",
        "std_2": "completed",
        "std_3": "completed",
        "std_4": "completed",
        "std_5": "completed"
      },
      "createdAt": "2026-08-18T23:08:45.942Z"
    },
    {
      "id": "hw_1788855361566_2o9lfce1z",
      "title": "Pazartesi Ödevi",
      "description": "",
      "dueDate": "2026-09-07",
      "branch": "all",
      "status": {
        "std_m7": "completed",
        "std_m8": "incomplete",
        "std_m9": "incomplete",
        "std_m3": "incomplete",
        "std_m2": "completed"
      },
      "createdAt": "2026-09-08T08:16:01.567Z"
    },
    {
      "id": "hw_1788855366549_ipw7s0qeu",
      "title": "Salı Ödevi",
      "description": "",
      "dueDate": "2026-09-08",
      "branch": "all",
      "status": {
        "std_m7": "completed",
        "std_m8": "incomplete",
        "std_m9": "missing",
        "std_m3": "excused",
        "std_m2": "completed"
      },
      "createdAt": "2026-09-08T08:16:06.549Z"
    }
  ],
  "books": {
    "library": [
      {
        "id": "book_1788466829880_orhbogzsq",
        "title": "deneme",
        "author": "sa",
        "pages": 99,
        "bookNo": "1",
        "createdAt": "2026-09-03T20:20:29.880Z"
      },
      {
        "id": "book_1788855321651_owuypmwwi",
        "title": "Küçük Prens",
        "author": "Antoine de Saint-Exupéry",
        "pages": 96,
        "bookNo": "101",
        "createdAt": "2026-09-08T08:15:21.651Z"
      },
      {
        "id": "book_1788855321652_g08jrjwnl",
        "title": "Şeker Portakalı",
        "author": "José Mauro de Vasconcelos",
        "pages": 182,
        "bookNo": "102",
        "createdAt": "2026-09-08T08:15:21.652Z"
      },
      {
        "id": "book_1788855321652_z6svldndu",
        "title": "Sol Ayağım",
        "author": "Christy Brown",
        "pages": 192,
        "bookNo": "103",
        "createdAt": "2026-09-08T08:15:21.652Z"
      },
      {
        "id": "book_1788855321653_7wvonkqg1",
        "title": "Define Adası",
        "author": "Robert Louis Stevenson",
        "pages": 224,
        "bookNo": "104",
        "createdAt": "2026-09-08T08:15:21.653Z"
      }
    ],
    "transactions": [
      {
        "id": "tx_default_ahmet",
        "studentId": "std_1",
        "bookId": "book_4",
        "borrowDate": "2026-08-20",
        "returnDate": null,
        "status": "reading"
      },
      {
        "id": "tx_1788466835103_sw1rzyo11",
        "studentId": "std_m7",
        "bookId": "book_1788466829880_orhbogzsq",
        "borrowDate": "2026-09-03",
        "returnDate": "2026-09-03",
        "status": "returned"
      },
      {
        "id": "tx_1788855333117_kcpbod7g6",
        "studentId": "std_m7",
        "bookId": "book_1788855321651_owuypmwwi",
        "borrowDate": "2026-09-08",
        "returnDate": null,
        "status": "reading"
      },
      {
        "id": "tx_1788855336384_a53bb6j07",
        "studentId": "std_m8",
        "bookId": "book_1788855321652_g08jrjwnl",
        "borrowDate": "2026-09-08",
        "returnDate": null,
        "status": "reading"
      }
    ]
  },
  "performance": [
    {
      "id": "perf_17884667749202liij",
      "studentId": "std_m7",
      "type": "positive",
      "point": 2,
      "reason": "Arkadaşlık / Yardımlaşma",
      "date": "2026-09-03T20:19:34.920Z",
      "weekId": "2026-W36"
    },
    {
      "id": "perf_17884668370044zbru",
      "studentId": "std_m7",
      "type": "positive",
      "point": 2,
      "reason": "Kitap Okuma Tamamlandı: deneme",
      "date": "2026-09-03T20:20:37.004Z",
      "weekId": "2026-W36"
    },
    {
      "id": "perf_1788855361568iyezm",
      "studentId": "std_m7",
      "type": "positive",
      "point": 4,
      "reason": "\"Pazartesi Ödevi\" Ödevi (Tam)",
      "date": "2026-09-08T08:16:01.569Z",
      "homeworkId": "hw_1788855361566_2o9lfce1z"
    },
    {
      "id": "perf_17888553624821r4l9",
      "studentId": "std_m8",
      "type": "positive",
      "point": 2,
      "reason": "\"Pazartesi Ödevi\" Ödevi (Yarım)",
      "date": "2026-09-08T08:16:02.482Z",
      "homeworkId": "hw_1788855361566_2o9lfce1z"
    },
    {
      "id": "perf_1788855363249voz0t",
      "studentId": "std_m9",
      "type": "positive",
      "point": 2,
      "reason": "\"Pazartesi Ödevi\" Ödevi (Yarım)",
      "date": "2026-09-08T08:16:03.249Z",
      "homeworkId": "hw_1788855361566_2o9lfce1z"
    },
    {
      "id": "perf_1788855364035v0f3g",
      "studentId": "std_m3",
      "type": "positive",
      "point": 2,
      "reason": "\"Pazartesi Ödevi\" Ödevi (Yarım)",
      "date": "2026-09-08T08:16:04.035Z",
      "homeworkId": "hw_1788855361566_2o9lfce1z"
    },
    {
      "id": "perf_178885536556606buw",
      "studentId": "std_m2",
      "type": "positive",
      "point": 4,
      "reason": "\"Pazartesi Ödevi\" Ödevi (Tam)",
      "date": "2026-09-08T08:16:05.566Z",
      "homeworkId": "hw_1788855361566_2o9lfce1z"
    },
    {
      "id": "perf_1788855366550c8phb",
      "studentId": "std_m7",
      "type": "positive",
      "point": 4,
      "reason": "\"Salı Ödevi\" Ödevi (Tam)",
      "date": "2026-09-08T08:16:06.550Z",
      "homeworkId": "hw_1788855366549_ipw7s0qeu"
    },
    {
      "id": "perf_1788855367415gnvo3",
      "studentId": "std_m8",
      "type": "positive",
      "point": 2,
      "reason": "\"Salı Ödevi\" Ödevi (Yarım)",
      "date": "2026-09-08T08:16:07.415Z",
      "homeworkId": "hw_1788855366549_ipw7s0qeu"
    },
    {
      "id": "perf_1788855368769y07oq",
      "studentId": "std_m9",
      "type": "development",
      "point": -4,
      "reason": "\"Salı Ödevi\" Ödevi (Yapılmadı)",
      "date": "2026-09-08T08:16:08.769Z",
      "homeworkId": "hw_1788855366549_ipw7s0qeu"
    },
    {
      "id": "perf_17888553712178muxi",
      "studentId": "std_m3",
      "type": "positive",
      "point": 0,
      "reason": "\"Salı Ödevi\" Ödevi (Muaf)",
      "date": "2026-09-08T08:16:11.217Z",
      "homeworkId": "hw_1788855366549_ipw7s0qeu"
    },
    {
      "id": "perf_1788855372817s6lun",
      "studentId": "std_m2",
      "type": "positive",
      "point": 4,
      "reason": "\"Salı Ödevi\" Ödevi (Tam)",
      "date": "2026-09-08T08:16:12.817Z",
      "homeworkId": "hw_1788855366549_ipw7s0qeu"
    },
    {
      "id": "perf_1788855418669eqvi4",
      "studentId": "std_m9",
      "type": "positive",
      "point": 10,
      "reason": "\"Deneme Sınavı 1\" Sınavı 1.liği",
      "date": "2026-09-08T08:16:58.669Z",
      "weekId": "2026-W35",
      "examId": "exam_dummy"
    },
    {
      "id": "perf_17888554186691yqtp",
      "studentId": "std_m8",
      "type": "positive",
      "point": 7,
      "reason": "\"Deneme Sınavı 1\" Sınavı 2.liği",
      "date": "2026-09-08T08:16:58.669Z",
      "weekId": "2026-W35",
      "examId": "exam_dummy"
    },
    {
      "id": "perf_1788855418669gac0k",
      "studentId": "std_m3",
      "type": "positive",
      "point": 4,
      "reason": "\"Deneme Sınavı 1\" Sınavı 3.liği",
      "date": "2026-09-08T08:16:58.669Z",
      "weekId": "2026-W35",
      "examId": "exam_dummy"
    }
  ],
  "weeklyEvaluations": [
    {
      "id": "exam_dummy",
      "weekId": "2026-W35",
      "examName": "Deneme Sınavı 1",
      "totalQuestions": 20,
      "duration": 40,
      "wrongAffects": false,
      "penaltyRate": 0,
      "examScores": {
        "std_m7": 50,
        "std_m8": 90,
        "std_m9": 100,
        "std_m3": 85,
        "std_m2": 45
      },
      "studentResults": {
        "std_m7": {
          "correct": 10,
          "blank": 8,
          "wrong": 2,
          "net": 10,
          "score": 50
        },
        "std_m8": {
          "correct": 18,
          "blank": 1,
          "wrong": 1,
          "net": 18,
          "score": 90
        },
        "std_m9": {
          "correct": 20,
          "blank": 0,
          "wrong": 0,
          "net": 20,
          "score": 100
        },
        "std_m3": {
          "correct": 17,
          "blank": 0,
          "wrong": 3,
          "net": 17,
          "score": 85
        },
        "std_m2": {
          "correct": 9,
          "blank": 0,
          "wrong": 11,
          "net": 9,
          "score": 45
        }
      },
      "notes": "",
      "createdAt": "2026-08-23T23:08:23.133Z",
      "updatedAt": "2026-09-08T08:16:58.668Z"
    }
  ],
  "tasks": [],
  "taskTestTemplates": [],
  "deletedTaskIds": [],
  "notebooks": [
    {
      "id": "notebook_1783807882134_2hrnzujhx",
      "title": "Matematik Defteri",
      "type": "grid",
      "content": "",
      "createdAt": "2026-07-11T22:11:22.134Z",
      "updatedAt": "2026-07-24T14:26:24.245Z",
      "topics": [
        {
          "id": "topic_default_notebook_1783807882134_2hrnzujhx",
          "title": "ılarlklklklklkklşlşlşk",
          "content": "<font color=\"#ef4444\">Tanım:</font>&nbsp;Bir sayının&nbsp;<div>lllşkljkghgddsAASSDFGHJKLKJHGFDSDFGHJKJGSDFGHJK</div><div><br></div><div>&nbsp;n n n n n</div><div><br></div>",
          "createdAt": "2026-07-11T22:11:22.134Z",
          "updatedAt": "2026-07-24T14:26:24.245Z"
        },
        {
          "id": "topic_1783807992934_4rs0a",
          "title": "Kesirler",
          "content": "<br>",
          "createdAt": "2026-07-11T22:13:12.934Z",
          "updatedAt": "2026-07-11T22:13:50.455Z"
        }
      ]
    }
  ],
  "homeworkSettings": {
    "completed": 4,
    "incomplete": 2,
    "missing": -4,
    "excused": 0
  },
  "weeklyExamSettings": {
    "topCount": 3,
    "rankPoints": {
      "1": 10,
      "2": 7,
      "3": 4
    }
  },
  "bookSettings": {
    "level1": {
      "onTimePoints": 2,
      "latePoints": 0,
      "limitDays": 10
    },
    "level2": {
      "onTimePoints": 4,
      "latePoints": 0,
      "limitDays": 20
    }
  },
  "performanceBehaviors": {
    "positive": [
      {
        "name": "Derse Katılım",
        "point": 1,
        "icon": "🌟"
      },
      {
        "name": "Arkadaşlık / Yardımlaşma",
        "point": 2,
        "icon": "🤝"
      },
      {
        "name": "Temiz ve Düzenli",
        "point": 1,
        "icon": "🧼"
      },
      {
        "name": "Kitap Okuma",
        "point": 2,
        "icon": "📚"
      },
      {
        "name": "Ödevini Tam Yapma",
        "point": 1,
        "icon": "✅"
      },
      {
        "name": "Görev Bilinci / Sorumluluk",
        "point": 2,
        "icon": "🎯"
      },
      {
        "name": "Örnek Davranış",
        "point": 3,
        "icon": "🏆"
      }
    ],
    "development": [
      {
        "name": "Sınıf Düzenini Bozma",
        "point": -1,
        "icon": "📣"
      },
      {
        "name": "Derse Geç Kalma",
        "point": -1,
        "icon": "⏰"
      },
      {
        "name": "Malzemelerini Getirmeme",
        "point": -1,
        "icon": "🎒"
      },
      {
        "name": "Ödevini Yapmama",
        "point": -1,
        "icon": "❌"
      },
      {
        "name": "Arkadaşlarına Saygısızlık",
        "point": -2,
        "icon": "⚠️"
      },
      {
        "name": "Hazırlıksız Gelme",
        "point": -1,
        "icon": "📝"
      }
    ]
  },
  "dutyRoster": null,
  "plans": [
    {
      "id": "plan_1788855738157_epkw51uxn",
      "title": "3/A - Matematik",
      "educationYear": "2025-2026",
      "className": "3/A",
      "courseName": "Matematik",
      "weeklySchedule": [
        {
          "id": "w_1_1788855738153_twfew",
          "month": "EYLÜL",
          "weekNumber": [
            1
          ],
          "weekLabel": "1. Hafta",
          "dateRange": "1 Eylül – 5 Eylül",
          "startDate": "2025-08-31",
          "endDate": "2025-09-04",
          "isoWeek": "2025-W36",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Dersle ilgili tanışma, oryantasyon. Doğal Sayılar: 4 basamaklı doğal sayıları okur ve yazar (M.4.1.1.1)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_2_1788855738154_g5d80",
          "month": "EYLÜL",
          "weekNumber": [
            2
          ],
          "weekLabel": "2. Hafta",
          "dateRange": "7 Eylül – 11 Eylül",
          "startDate": "2025-09-06",
          "endDate": "2025-09-10",
          "isoWeek": "2025-W36",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılar: 5 ve 6 basamaklı doğal sayıları okur ve yazar; basamak ve bölük kavramlarını açıklar (M.4.1.1.1, M.4.1.1.2)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_3_1788855738154_yx5hp",
          "month": "EYLÜL",
          "weekNumber": [
            3
          ],
          "weekLabel": "3. Hafta",
          "dateRange": "14 Eylül – 18 Eylül",
          "startDate": "2025-09-13",
          "endDate": "2025-09-17",
          "isoWeek": "2025-W37",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılar: Basamak değerleri toplamı olarak çözümler; en yakın onluğa veya yüzlüğe yuvarlar (M.4.1.1.3, M.4.1.1.4)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_4_1788855738154_liq07",
          "month": "EYLÜL",
          "weekNumber": [
            4
          ],
          "weekLabel": "4. Hafta",
          "dateRange": "21 Eylül – 25 Eylül",
          "startDate": "2025-09-20",
          "endDate": "2025-09-24",
          "isoWeek": "2025-W38",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılar: En çok 6 basamaklı doğal sayıları karşılaştırır ve sıralar; kuralı verilen sayı örüntülerini sürdürür (M.4.1.1.5, M.4.1.1.6)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_5_1788855738155_5u84c",
          "month": "EYLÜL",
          "weekNumber": [
            5
          ],
          "weekLabel": "5. Hafta",
          "dateRange": "28 Eylül – 2 Ekim",
          "startDate": "2025-09-27",
          "endDate": "2025-10-01",
          "isoWeek": "2025-W39",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılarla Toplama İşlemi: En çok 4 basamaklı doğal sayılarla eldesiz ve eldeli toplama işlemini yapar (M.4.1.2.1)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_6_1788855738155_gr7ld",
          "month": "EKIM",
          "weekNumber": [
            6
          ],
          "weekLabel": "6. Hafta",
          "dateRange": "5 Ekim – 9 Ekim",
          "startDate": "2025-10-04",
          "endDate": "2025-10-08",
          "isoWeek": "2025-W40",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılarla Çıkarma İşlemi: En çok 4 basamaklı doğal sayılarla onluk bozmayı gerektiren ve gerektirmeyen çıkarma işlemini yapar (M.4.1.3.1)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_7_1788855738155_3q2yd",
          "month": "EKIM",
          "weekNumber": [
            7
          ],
          "weekLabel": "7. Hafta",
          "dateRange": "12 Ekim – 16 Ekim",
          "startDate": "2025-10-11",
          "endDate": "2025-10-15",
          "isoWeek": "2025-W41",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Toplama ve Çıkarma İşlemleri: Zihinden toplama ve çıkarma yöntemlerini uygular; toplamı/farkı tahmin eder (M.4.1.2.2, M.4.1.3.2)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_8_1788855738155_c615l",
          "month": "EKIM",
          "weekNumber": [
            8
          ],
          "weekLabel": "8. Hafta",
          "dateRange": "19 Ekim – 23 Ekim",
          "startDate": "2025-10-18",
          "endDate": "2025-10-22",
          "isoWeek": "2025-W42",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Toplama ve Çıkarma Problemleri: Doğal sayılarla toplama ve çıkarma işlemini gerektiren problemleri çözer (M.4.1.2.3, M.4.1.3.3)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_9_1788855738155_8146u",
          "month": "EKIM",
          "weekNumber": [
            9
          ],
          "weekLabel": "9. Hafta",
          "dateRange": "26 Ekim – 30 Ekim",
          "startDate": "2025-10-25",
          "endDate": "2025-10-29",
          "isoWeek": "2025-W43",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılarla Çarpma İşlemi: Üç basamaklı doğal sayılarla iki basamaklı doğal sayıları çarpar (M.4.1.4.1)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_10_1788855738155_bt57z",
          "month": "KASIM",
          "weekNumber": [
            10
          ],
          "weekLabel": "10. Hafta",
          "dateRange": "2 Kasım – 6 Kasım",
          "startDate": "2025-11-01",
          "endDate": "2025-11-05",
          "isoWeek": "2025-W44",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılarla Çarpma İşlemi: 10 ve 100 ile kısa yoldan çarpma yapar; çarpma işleminde çarpanların yer değiştirme özelliğini gösterir (M.4.1.4.2, M.4.1.4.3)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_hol_1788855738155_6awom",
          "month": "KASIM",
          "weekNumber": [
            0
          ],
          "weekLabel": "11. Hafta",
          "dateRange": "09 Kasım - 13 Kasım",
          "startDate": "2025-11-08",
          "endDate": "2025-11-12",
          "isoWeek": "2025-W45",
          "classHours": 0,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": true,
          "isCompleted": false
        },
        {
          "id": "w_12_1788855738156_6sovf",
          "month": "KASIM",
          "weekNumber": [
            12
          ],
          "weekLabel": "12. Hafta",
          "dateRange": "16 Kasım – 20 Kasım",
          "startDate": "2025-11-15",
          "endDate": "2025-11-19",
          "isoWeek": "2025-W46",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılarla Bölme İşlemi: Üç basamaklı sayıları en çok iki basamaklı sayılara böler; sonu sıfırla biten sayıları kısa yoldan böler (M.4.1.5.1, M.4.1.5.2)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_13_1788855738156_cjom0",
          "month": "KASIM",
          "weekNumber": [
            13
          ],
          "weekLabel": "13. Hafta",
          "dateRange": "23 Kasım – 27 Kasım",
          "startDate": "2025-11-22",
          "endDate": "2025-11-26",
          "isoWeek": "2025-W47",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Doğal Sayılarla Bölme İşlemi: Bölme işleminde bölümün basamak sayısını işlem yapmadan tahmin eder; çarpma ve bölme arasındaki ilişkiyi fark eder (M.4.1.5.3, M.4.1.5.4)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_14_1788855738156_eq5vx",
          "month": "ARALIK",
          "weekNumber": [
            14
          ],
          "weekLabel": "14. Hafta",
          "dateRange": "30 Kasım – 4 Aralık",
          "startDate": "2025-11-29",
          "endDate": "2025-12-03",
          "isoWeek": "2025-W48",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Çarpma ve Bölme Problemleri: Doğal sayılarla çarpma ve bölme işlemlerini gerektiren problemleri çözer (M.4.1.4.4, M.4.1.5.5)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_15_1788855738156_xhefz",
          "month": "ARALIK",
          "weekNumber": [
            15
          ],
          "weekLabel": "15. Hafta",
          "dateRange": "7 Aralık – 11 Aralık",
          "startDate": "2025-12-06",
          "endDate": "2025-12-10",
          "isoWeek": "2025-W49",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Kesirler: Basit, bileşik ve tam sayılı kesirleri tanır, modellerle gösterir ve uygun sembollerle karşılaştırır (M.4.1.6.1, M.4.1.6.2)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_16_1788855738156_dafve",
          "month": "ARALIK",
          "weekNumber": [
            16
          ],
          "weekLabel": "16. Hafta",
          "dateRange": "14 Aralık – 18 Aralık",
          "startDate": "2025-12-13",
          "endDate": "2025-12-17",
          "isoWeek": "2025-W50",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Kesirlerle İşlemler: Bir çokluğun belirtilen basit kesir kadarını bulur; paydaları eşit kesirlerle toplama ve çıkarma işlemleri yapar (M.4.1.6.3, M.4.1.7.1)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_17_1788855738156_1vhia",
          "month": "ARALIK",
          "weekNumber": [
            17
          ],
          "weekLabel": "17. Hafta",
          "dateRange": "21 Aralık – 25 Aralık",
          "startDate": "2025-12-20",
          "endDate": "2025-12-24",
          "isoWeek": "2025-W51",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Kesir Problemleri: Paydaları eşit kesirlerle toplama ve çıkarma işlemini gerektiren problemleri çözer (M.4.1.7.2)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_18_1788855738157_vw33k",
          "month": "OCAK",
          "weekNumber": [
            18
          ],
          "weekLabel": "18. Hafta",
          "dateRange": "28 Aralık – 1 Ocak",
          "startDate": "2025-12-27",
          "endDate": "2025-12-31",
          "isoWeek": "2025-W52",
          "classHours": 5,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Zaman Ölçme: Saat, dakika, saniye ilişkisini açıklar; zaman ölçme birimlerinin kullanıldığı problemleri çözer (M.4.3.2.1, M.4.3.2.2). 1. Dönem Sonu Genel Değerlendirme."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        }
      ],
      "createdAt": "2026-09-08T08:22:18.157Z"
    },
    {
      "id": "plan_1788855962961_c9rpzo541",
      "title": "3/A - dorduncu_sinif_turkce_ders_plani",
      "educationYear": "2025-2026",
      "className": "3/A",
      "courseName": "dorduncu_sinif_turkce_ders_plani",
      "weeklySchedule": [
        {
          "id": "w_1_1788855962958_bgmzr",
          "month": "EYLÜL",
          "weekNumber": [
            1
          ],
          "weekLabel": "1. Hafta",
          "dateRange": "1 Eylül – 5 Eylül",
          "startDate": "2025-08-31",
          "endDate": "2025-09-04",
          "isoWeek": "2025-W36",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Dinleme/İzleme & Konuşma: Tanışma, iletişim kurma, görgü kurallarına uygun konuşma ve dinleme kurallarını uygular (T.4.1.1, T.4.2.1)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_2_1788855962959_lnjqn",
          "month": "EYLÜL",
          "weekNumber": [
            2
          ],
          "weekLabel": "2. Hafta",
          "dateRange": "7 Eylül – 11 Eylül",
          "startDate": "2025-09-06",
          "endDate": "2025-09-10",
          "isoWeek": "2025-W36",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Okuma: Noktalama işaretlerine dikkat ederek sesli ve sessiz okur; metindeki bilinmeyen kelimelerin anlamını tahmin eder (T.4.3.1, T.4.3.3)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_3_1788855962959_46z7z",
          "month": "EYLÜL",
          "weekNumber": [
            3
          ],
          "weekLabel": "3. Hafta",
          "dateRange": "14 Eylül – 18 Eylül",
          "startDate": "2025-09-13",
          "endDate": "2025-09-17",
          "isoWeek": "2025-W37",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Söz Varlığı: Sözlük ve atasözleri/deyimler sözlüğü kullanma becerisini geliştirir; eş anlamlı ve zıt anlamlı kelimeleri ayırt eder (T.4.3.5, T.4.3.6)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_4_1788855962959_6b12j",
          "month": "EYLÜL",
          "weekNumber": [
            4
          ],
          "weekLabel": "4. Hafta",
          "dateRange": "21 Eylül – 25 Eylül",
          "startDate": "2025-09-20",
          "endDate": "2025-09-24",
          "isoWeek": "2025-W38",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Anlama: Metinle ilgili soruları cevaplar ve metne farklı başlıklar önerir; metnin ana fikrini/ana duygusunu belirler (T.4.3.12, T.4.3.14)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_5_1788855962959_kai75",
          "month": "EYLÜL",
          "weekNumber": [
            5
          ],
          "weekLabel": "5. Hafta",
          "dateRange": "28 Eylül – 2 Ekim",
          "startDate": "2025-09-27",
          "endDate": "2025-10-01",
          "isoWeek": "2025-W39",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Yazma: Büyük harfleri ve noktalama işaretlerini (nokta, virgül, soru işareti, ünlem) uygun yerlerde kullanır (T.4.4.10, T.4.4.11)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_6_1788855962959_wrp8f",
          "month": "EKIM",
          "weekNumber": [
            6
          ],
          "weekLabel": "6. Hafta",
          "dateRange": "5 Ekim – 9 Ekim",
          "startDate": "2025-10-04",
          "endDate": "2025-10-08",
          "isoWeek": "2025-W40",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Okuma: Metindeki gerçek ve hayalî unsurları ayırt eder; olayları oluş sırasına göre sıralar (T.4.3.18, T.4.3.20)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_7_1788855962960_3xfw5",
          "month": "EKIM",
          "weekNumber": [
            7
          ],
          "weekLabel": "7. Hafta",
          "dateRange": "12 Ekim – 16 Ekim",
          "startDate": "2025-10-11",
          "endDate": "2025-10-15",
          "isoWeek": "2025-W41",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Dinleme/İzleme: Dinlediklerinde/izlediklerinde geçen olayların gelişimi ve sonucu hakkında tahminde bulunur (T.4.1.4)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_8_1788855962960_40ak7",
          "month": "EKIM",
          "weekNumber": [
            8
          ],
          "weekLabel": "8. Hafta",
          "dateRange": "19 Ekim – 23 Ekim",
          "startDate": "2025-10-18",
          "endDate": "2025-10-22",
          "isoWeek": "2025-W42",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Konuşma: Hazırlıksız konuşmalar yapar; konuşmalarında beden dilini etkili bir şekilde kullanır (T.4.2.2, T.4.2.4)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_9_1788855962960_7g1ae",
          "month": "EKIM",
          "weekNumber": [
            9
          ],
          "weekLabel": "9. Hafta",
          "dateRange": "26 Ekim – 30 Ekim",
          "startDate": "2025-10-25",
          "endDate": "2025-10-29",
          "isoWeek": "2025-W43",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Yazma: Bilgilendirici ve hikâye edici metinler yazar; metinlerinde bağlamına uygun bağlaçlar ve geçiş ifadeleri kullanır (T.4.4.1, T.4.4.4)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_10_1788855962960_je993",
          "month": "KASIM",
          "weekNumber": [
            10
          ],
          "weekLabel": "10. Hafta",
          "dateRange": "2 Kasım – 6 Kasım",
          "startDate": "2025-11-01",
          "endDate": "2025-11-05",
          "isoWeek": "2025-W44",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Dil Bilgisi / Okuma: Kök ve ek kavramını tanır; yapım eklerinin kelimenin anlamını nasıl değiştirdiğini fark eder (T.4.3.8)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_hol_1788855962960_ew06b",
          "month": "KASIM",
          "weekNumber": [
            0
          ],
          "weekLabel": "11. Hafta",
          "dateRange": "09 Kasım - 13 Kasım",
          "startDate": "2025-11-08",
          "endDate": "2025-11-12",
          "isoWeek": "2025-W45",
          "classHours": 0,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": true,
          "isCompleted": false
        },
        {
          "id": "w_12_1788855962960_08w1y",
          "month": "KASIM",
          "weekNumber": [
            12
          ],
          "weekLabel": "12. Hafta",
          "dateRange": "16 Kasım – 20 Kasım",
          "startDate": "2025-11-15",
          "endDate": "2025-11-19",
          "isoWeek": "2025-W46",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Okuma / Anlama: Metindeki sebep-sonuç ve karşılaştırma cümlelerini belirler (T.4.3.21, T.4.3.22)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_13_1788855962960_eocqc",
          "month": "KASIM",
          "weekNumber": [
            13
          ],
          "weekLabel": "13. Hafta",
          "dateRange": "23 Kasım – 27 Kasım",
          "startDate": "2025-11-22",
          "endDate": "2025-11-26",
          "isoWeek": "2025-W47",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Dinleme/İzleme: Dinlediği/izlediği metnin konusunu ve ana fikrini/ana duygusunu tespit eder (T.4.1.5, T.4.1.6)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_14_1788855962961_8xoge",
          "month": "ARALIK",
          "weekNumber": [
            14
          ],
          "weekLabel": "14. Hafta",
          "dateRange": "30 Kasım – 4 Aralık",
          "startDate": "2025-11-29",
          "endDate": "2025-12-03",
          "isoWeek": "2025-W48",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Görsel Okuma: Tablo, grafik ve sembollerin ifade ettiği anlamları okur; görselden hareketle metnin içeriğini tahmin eder (T.4.3.25, T.4.3.26)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_15_1788855962961_7cnkh",
          "month": "ARALIK",
          "weekNumber": [
            15
          ],
          "weekLabel": "15. Hafta",
          "dateRange": "7 Aralık – 11 Aralık",
          "startDate": "2025-12-06",
          "endDate": "2025-12-10",
          "isoWeek": "2025-W49",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Yazma: Şiir yazar; yazdıklarını yazım ve noktalama kuralları bakımından gözden geçirir ve düzeltir (T.4.4.3, T.4.4.12)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_16_1788855962961_04lti",
          "month": "ARALIK",
          "weekNumber": [
            16
          ],
          "weekLabel": "16. Hafta",
          "dateRange": "14 Aralık – 18 Aralık",
          "startDate": "2025-12-13",
          "endDate": "2025-12-17",
          "isoWeek": "2025-W50",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Söz Varlığı / Dil Bilgisi: Eş sesli (sesteş) kelimelerin farklı anlamlarını ayırt eder; cümle içinde doğru kullanır (T.4.3.7)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_17_1788855962961_nl9eb",
          "month": "ARALIK",
          "weekNumber": [
            17
          ],
          "weekLabel": "17. Hafta",
          "dateRange": "21 Aralık – 25 Aralık",
          "startDate": "2025-12-20",
          "endDate": "2025-12-24",
          "isoWeek": "2025-W51",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Konuşma / Sunum: İletişim araçlarını ve dijital kaynakları güvenli ve etkili kullanır; sınıfta kısa sunumlar yapar (T.4.2.5, T.4.2.6)."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        },
        {
          "id": "w_18_1788855962961_i8gb9",
          "month": "OCAK",
          "weekNumber": [
            18
          ],
          "weekLabel": "18. Hafta",
          "dateRange": "28 Aralık – 1 Ocak",
          "startDate": "2025-12-27",
          "endDate": "2025-12-31",
          "isoWeek": "2025-W52",
          "classHours": 8,
          "unitNo": null,
          "unitName": null,
          "learningOutcomes": [
            "Genel Değerlendirme: 1. Dönem boyunca öğrenilen okuma, yazma, dinleme ve konuşma kazanımlarının genel tekrarı ve değerlendirilmesi."
          ],
          "topics": [],
          "descriptions": [],
          "specialDays": null,
          "assessment": [],
          "isHoliday": false,
          "isCompleted": false
        }
      ],
      "createdAt": "2026-09-08T08:26:02.961Z"
    }
  ],
  "documents": [],
  "definedLessons": [
    {
      "id": "l_tur",
      "name": "Türkçe",
      "color": "#ef4444"
    },
    {
      "id": "l_mat",
      "name": "Matematik",
      "color": "#3b82f6"
    },
    {
      "id": "l_hay",
      "name": "Hayat Bilgisi",
      "color": "#10b981"
    },
    {
      "id": "l_fen",
      "name": "Fen Bilimleri",
      "color": "#22c55e"
    },
    {
      "id": "l_sos",
      "name": "Sosyal Bilgiler",
      "color": "#f97316"
    },
    {
      "id": "l_ing",
      "name": "İngilizce",
      "color": "#8b5cf6"
    },
    {
      "id": "l_bed",
      "name": "Beden Eğitimi",
      "color": "#14b8a6"
    },
    {
      "id": "l_muz",
      "name": "Müzik",
      "color": "#ec4899"
    },
    {
      "id": "l_gor",
      "name": "Görsel Sanatlar",
      "color": "#eab308"
    }
  ],
  "scheduleTimes": {
    "p1": {
      "start": "09:00",
      "end": "09:40"
    },
    "p2": {
      "start": "09:50",
      "end": "10:30"
    },
    "p3": {
      "start": "10:40",
      "end": "11:20"
    },
    "p4": {
      "start": "11:30",
      "end": "12:10"
    },
    "lunch": {
      "start": "12:10",
      "end": "13:00"
    },
    "p5": {
      "start": "13:00",
      "end": "13:40"
    },
    "p6": {
      "start": "13:50",
      "end": "14:30"
    },
    "p7": {
      "start": "14:40",
      "end": "15:20"
    }
  },
  "scheduleGrid": {
    "1-p1": "l_mat",
    "2-p1": "l_mat",
    "2-p2": "l_mat",
    "2-p3": "l_mat",
    "2-p4": "l_tur",
    "3-p1": "l_mat",
    "3-p2": "l_mat",
    "3-p3": "l_mat",
    "3-p4": "l_tur",
    "4-p1": "l_mat",
    "4-p2": "l_mat",
    "4-p3": "l_mat",
    "4-p4": "l_tur",
    "5-p1": "l_mat",
    "5-p2": "l_mat",
    "5-p3": "l_mat",
    "5-p4": "l_tur",
    "1-p2": "l_mat",
    "1-p3": "l_mat",
    "1-p4": "l_tur",
    "1-p5": "l_tur",
    "2-p5": "l_tur",
    "3-p5": "l_tur",
    "4-p5": "l_tur",
    "5-p5": "l_tur",
    "1-p6": "l_mat",
    "2-p6": "l_mat",
    "3-p6": "l_mat",
    "4-p6": "l_mat",
    "5-p6": "l_mat",
    "1-p7": "l_mat",
    "2-p7": "l_mat",
    "3-p7": "l_mat",
    "4-p7": "l_mat",
    "5-p7": "l_mat"
  },
  "examAnalysisExams": [],
  "examAnalysisGrades": [],
  "appLock": {
    "enabled": false,
    "passwordHash": null,
    "breakModeEnabled": false
  },
  "attendance": {},
  "reports": [
    {
      "id": "rep_1788856066340_ed71kju5u",
      "startDate": "2026-08-09",
      "endDate": "2026-09-08",
      "branch": "all",
      "criteria": {
        "books": true,
        "homeworks": true,
        "evaluations": true,
        "tasks": true,
        "attendance": true
      },
      "pageCount": 6,
      "createdAt": "2026-09-08T08:27:46.340Z"
    }
  ],
  "seatingPlans": {},
  "rawStudents": [
    {
      "id": "std_m2",
      "name": "Zeynep",
      "surname": "Demir",
      "number": "502",
      "gender": "female",
      "parentPhone": "05558887766",
      "notes": "Grup çalışmalarında liderlik yapıyor.",
      "branch": "5/A",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z"
    },
    {
      "id": "std_m3",
      "name": "Ömer",
      "surname": "Aslan",
      "number": "503",
      "gender": "male",
      "parentPhone": "05557776655",
      "notes": "Kitap okuma hızı çok yüksek.",
      "branch": "5/A",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    },
    {
      "id": "std_m7",
      "name": "Burak",
      "surname": "Çelik",
      "number": "602",
      "gender": "male",
      "parentPhone": "05553332211",
      "notes": "Sınıf içi kurallara çok uyuyor.",
      "branch": "6/B",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    },
    {
      "id": "std_m8",
      "name": "Eda",
      "surname": "Öztürk",
      "number": "603",
      "gender": "female",
      "parentPhone": "05552221100",
      "notes": "Ders notları düzenli ve temiz.",
      "branch": "6/B",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    },
    {
      "id": "std_m9",
      "name": "Mert",
      "surname": "Aydın",
      "number": "604",
      "gender": "male",
      "parentPhone": "05551110099",
      "notes": "Satranç kulübünde aktif rol alıyor.",
      "branch": "6/B",
      "schoolLevel": "middle",
      "createdAt": "2026-08-23T23:08:45.942Z",
      "photo": "data:image/png;base64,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"
    }
  ],
  "classLeaders": {}
};

function isMiddleStudentRecord(s) {
  if (!s) return true;
  return s.schoolLevel === 'middle' ||
    (s.schoolLevel !== 'primary' && s.branch && (['5', '6', '7', '8'].includes(s.branch.trim()[0]) || s.branch.trim().length > 0));
}

function wrapState(parsed, unfiltered = false) {
  if (!parsed) return null;

  const baseStudents = Array.isArray(parsed.rawStudents)
    ? parsed.rawStudents
    : (Array.isArray(parsed.students) ? parsed.students : []);

  restoreStudentPhotosToList(baseStudents);
  cacheStudentPhotosFromList(baseStudents);

  if (unfiltered) {
    if (parsed._isUnfilteredWrapped) {
      parsed.rawStudents = baseStudents;
      return parsed;
    }
    const stateObj = {
      ...parsed,
      rawStudents: baseStudents
    };
    Object.defineProperty(stateObj, '_isUnfilteredWrapped', {
      value: true,
      enumerable: false,
      configurable: true
    });
    Object.defineProperty(stateObj, 'students', {
      get() {
        return this.rawStudents;
      },
      set(value) {
        const nextList = Array.isArray(value) ? value : [];
        restoreStudentPhotosToList(nextList);
        cacheStudentPhotosFromList(nextList);
        this.rawStudents = nextList;
      },
      configurable: true,
      enumerable: true
    });
    return stateObj;
  }

  // unfiltered === false: Proxy ile tüm değişiklikleri doğrudan ana state (this.state) üzerinde çalıştır
  return new Proxy(parsed, {
    get(target, prop) {
      if (prop === 'students') {
        const rawList = Array.isArray(target.rawStudents)
          ? target.rawStudents
          : (Array.isArray(target.students) ? target.students : []);
        restoreStudentPhotosToList(rawList);
        const currentLevel = target.educationLevel || 'middle';
        return rawList.filter(s => {
          const isMiddle = isMiddleStudentRecord(s);
          return currentLevel === 'middle' ? isMiddle : !isMiddle;
        });
      }
      if (prop === 'rawStudents') {
        const rawList = Array.isArray(target.rawStudents)
          ? target.rawStudents
          : (Array.isArray(target.students) ? target.students : []);
        restoreStudentPhotosToList(rawList);
        return rawList;
      }
      return target[prop];
    },
    set(target, prop, value) {
      if (prop === 'students' || prop === 'rawStudents') {
        const nextList = Array.isArray(value) ? value : [];
        restoreStudentPhotosToList(nextList);
        cacheStudentPhotosFromList(nextList);
        target.rawStudents = nextList;
        return true;
      }
      target[prop] = value;
      return true;
    }
  });
}
window.wrapState = wrapState;

function isMiddleSchool() {
  const sm = window.stateManager;
  if (!sm) {
    try {
      const saved = localStorage.getItem('sinif_asistani_state_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.educationLevel === 'middle';
      }
    } catch (e) {}
    return false;
  }
  const state = sm.state || (sm.loadState ? sm.loadState(true) : null);
  return (state && state.educationLevel) ? state.educationLevel === 'middle' : false;
}
window.isMiddleSchool = isMiddleSchool;

const DEMO_TEST_IDS = new Set([
  'std_1', '101', '102', '103',
  'std_m1', 'std_m2', 'std_m3', 'std_m4', 'std_m5', 
  'std_m6', 'std_m7', 'std_m8', 'std_m9', 'std_m10'
]);
const DEMO_TEST_NORMALIZED = new Set([
  'ahmetyilmaz', 'ahmetyılmaz', 
  'candemir', 
  'zeynepkaya', 
  'ayseyilmaz', 'ayşeyılmaz',
  'hakanyildiz', 'hakanyıldız', 
  'zeynepdemir', 
  'omeraslan', 'ömeraslan', 
  'cerenyilmaz', 'cerenyılmaz', 
  'keremkaya', 
  'melissahin', 'melisşahin', 
  'burakcelik', 'burakçelik', 
  'edaozturk', 'edaöztürk',
  'mertaydin', 'mertaaydın',
  'selinkoc', 'selinkoç'
]);

function isDemoStudent(s) {
  if (!s) return false;
  if (s.id && DEMO_TEST_IDS.has(String(s.id))) return true;
  const norm = `${s.name || ''}${s.surname || ''}`.toLowerCase().replace(/[\s\.\-_]/g, '');
  if (DEMO_TEST_NORMALIZED.has(norm)) return true;
  if ((s.number === '101' && (s.name || '').toLowerCase().includes('ahmet')) ||
      (s.number === '103' && (s.name || '').toLowerCase().includes('can'))) {
    return true;
  }
  return false;
}
window.isDemoStudent = isDemoStudent;

function removeDemoStudentsIfOnlyDemoExist() {
  if (!window.stateManager || !window.stateManager.state) return false;
  const students = window.stateManager.state.students;
  if (!Array.isArray(students) || students.length === 0) return false;
  
  const hasRealStudents = students.some(s => !isDemoStudent(s));
  if (!hasRealStudents) {
    window.stateManager.state.students = [];
    return true;
  }
  return false;
}
window.removeDemoStudentsIfOnlyDemoExist = removeDemoStudentsIfOnlyDemoExist;

/**
 * Ödev kayıtlarını (state.homeworks) ve ödev performans puanlarını (state.performance)
 * birebir senkronize eder; mükerrer, yetim veya yanlış haftaya (weekId) atanmış
 * ödev puanlarını otomatik olarak temizler ve onarır.
 */
function reconcileHomeworkStateObject(stateObj) {
  if (!stateObj || typeof stateObj !== 'object') return false;
  if (!Array.isArray(stateObj.homeworks)) stateObj.homeworks = [];
  if (!Array.isArray(stateObj.performance)) stateObj.performance = [];

  let changed = false;
  const allStudents = Array.isArray(stateObj.rawStudents)
    ? stateObj.rawStudents
    : (Array.isArray(stateObj.students) ? stateObj.students : []);
  const validStudentIds = new Set(allStudents.map(s => String(s.id)));

  const resolveStuId = (rawKey) => {
    if (rawKey === undefined || rawKey === null || rawKey === '') return null;
    const keyStr = String(rawKey).trim();
    if (validStudentIds.has(keyStr)) return keyStr;
    if (allStudents.length > 0) {
      const byNum = allStudents.find(s => s && String(s.number || '').trim() === keyStr);
      if (byNum) return String(byNum.id);
      return null;
    }
    return keyStr;
  };

  // 0. 2026-W47 (16-20 Kasım 2026 Ara Tatil) haftasına sehven girilmiş ödevleri 9. Haftaya (09-13 Kasım 2026 / 2026-W46) çek
  const SHIFTED_W47_DATES = {
    '2026-11-16': '2026-11-09',
    '2026-11-17': '2026-11-10',
    '2026-11-18': '2026-11-11',
    '2026-11-19': '2026-11-12',
    '2026-11-20': '2026-11-13'
  };
  stateObj.homeworks.forEach(hw => {
    if (!hw) return;
    if (hw.id === 'hw_1794215592943_kmw9hdwx6' && hw.dueDate !== '2026-11-09') {
      hw.dueDate = '2026-11-09';
      changed = true;
    } else if (hw.id === 'hw_1794300513250_61v3cfube' && hw.dueDate !== '2026-11-10') {
      hw.dueDate = '2026-11-10';
      changed = true;
    } else if (hw.id === 'hw_1794300872754_gsjq138e9' && hw.dueDate !== '2026-11-11') {
      hw.dueDate = '2026-11-11';
      changed = true;
    } else if (hw.dueDate && SHIFTED_W47_DATES[hw.dueDate]) {
      hw.dueDate = SHIFTED_W47_DATES[hw.dueDate];
      changed = true;
    }
  });

  // 1. Aynı gün (ve ortaokulda aynı şube) için mükerrer oluşmuş ödev kayıtlarını birleştir
  const isPrimary = stateObj.educationLevel === 'primary';
  const hwByKey = new Map();
  const oldHwIdToCanonicalId = new Map();

  stateObj.homeworks.forEach(hw => {
    if (!hw || !hw.dueDate) {
      changed = true;
      return;
    }
    const branchKey = isPrimary ? '' : String(hw.branch || '').trim();
    const key = `${hw.dueDate}__${branchKey}`;

    const normStatus = {};
    if (hw.status && typeof hw.status === 'object') {
      for (const [rawStuId, stVal] of Object.entries(hw.status)) {
        if (!['completed', 'incomplete', 'missing', 'excused'].includes(stVal)) {
          changed = true;
          continue;
        }
        const resolvedId = resolveStuId(rawStuId);
        if (!resolvedId) {
          changed = true;
          continue;
        }
        if (resolvedId !== String(rawStuId)) {
          changed = true;
        }
        normStatus[resolvedId] = stVal;
      }
    }

    if (!hwByKey.has(key)) {
      hw.status = normStatus;
      if (isPrimary && hw.branch) {
        hw.branch = '';
        changed = true;
      }
      hwByKey.set(key, hw);
      oldHwIdToCanonicalId.set(String(hw.id), String(hw.id));
    } else {
      changed = true;
      const canonical = hwByKey.get(key);
      oldHwIdToCanonicalId.set(String(hw.id), String(canonical.id));
      Object.assign(canonical.status, normStatus);
      const isDefaultTitle = (t) => !t || /^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma|\d{4}-\d{2}-\d{2})\s+Ödevi$/i.test(String(t).trim());
      if (hw.title && (isDefaultTitle(canonical.title) && !isDefaultTitle(hw.title))) {
        canonical.title = hw.title;
      }
      if (hw.description && !canonical.description) {
        canonical.description = hw.description;
      }
    }
  });

  const dedupedHomeworks = Array.from(hwByKey.values());
  if (dedupedHomeworks.length !== stateObj.homeworks.length) {
    changed = true;
  }
  stateObj.homeworks = dedupedHomeworks;

  // 2. Performans tablosundaki ödev kayıtlarını state.homeworks ile birebir eşitle
  const isHwPerf = (p) => {
    if (!p) return false;
    if (p.homeworkId) return true;
    const r = typeof p.reason === 'string' ? p.reason.trim() : '';
    if (/" Ödevi \((Tam|Yarım|Yapılmadı|Muaf)\)$/.test(r)) return true;
    return false;
  };

  const existingHwPerfMeta = new Map();
  const oldHwPerfRecords = [];
  const nonHwPerfRecords = [];
  const seenExamRankPerfKeys = new Set();

  const isExamRankPerf = (p) => {
    if (!p) return false;
    if (p.examId) return true;
    const r = typeof p.reason === 'string' ? p.reason.trim() : '';
    return /"\s*Sınavı\s+\d+\.liği$/i.test(r);
  };

  stateObj.performance.forEach(p => {
    if (!p) {
      changed = true;
      return;
    }
    if (p.weekId === '2026-W47') {
      p.weekId = '2026-W46';
      changed = true;
    }
    if (isHwPerf(p)) {
      oldHwPerfRecords.push(p);
      const canHwId = p.homeworkId ? (oldHwIdToCanonicalId.get(String(p.homeworkId)) || String(p.homeworkId)) : '';
      const stuId = resolveStuId(p.studentId) || String(p.studentId || '');
      if (canHwId && stuId) {
        const mKey = `${canHwId}__${stuId}`;
        if (!existingHwPerfMeta.has(mKey)) {
          existingHwPerfMeta.set(mKey, { id: p.id, date: p.date });
        }
      }
    } else if (isExamRankPerf(p)) {
      const stuId = resolveStuId(p.studentId) || String(p.studentId || '');
      const examKey = `${p.examId || String(p.reason || '').trim()}__${stuId}`;
      if (seenExamRankPerfKeys.has(examKey)) {
        changed = true;
        return;
      }
      seenExamRankPerfKeys.add(examKey);
      nonHwPerfRecords.push(p);
    } else {
      nonHwPerfRecords.push(p);
    }
  });

  const hs = stateObj.homeworkSettings || { completed: 4, incomplete: 2, missing: -4, excused: 0 };
  const expectedHwPerfRecords = [];

  stateObj.homeworks.forEach(hw => {
    if (!hw || !hw.id || !hw.status || typeof hw.status !== 'object') return;
    const hwWeekId = (hw.dueDate && typeof getISOWeek === 'function') ? getISOWeek(hw.dueDate) : '';
    const dueIsoPrefix = String(hw.dueDate || '').slice(0, 10);

    for (const [stuId, status] of Object.entries(hw.status)) {
      let points = 0;
      let statusLabel = '';
      if (status === 'completed') {
        points = hs.completed !== undefined ? parseInt(hs.completed, 10) : 4;
        statusLabel = 'Tam';
      } else if (status === 'incomplete') {
        points = hs.incomplete !== undefined ? parseInt(hs.incomplete, 10) : 2;
        statusLabel = 'Yarım';
      } else if (status === 'missing') {
        points = hs.missing !== undefined ? parseInt(hs.missing, 10) : -4;
        statusLabel = 'Yapılmadı';
      } else if (status === 'excused') {
        points = hs.excused !== undefined ? parseInt(hs.excused, 10) : 0;
        statusLabel = 'Muaf';
      } else {
        continue;
      }

      const mKey = `${hw.id}__${stuId}`;
      const meta = existingHwPerfMeta.get(mKey);
      const expectedReason = `"${hw.title}" Ödevi (${statusLabel})`;
      const expectedType = points >= 0 ? 'positive' : 'development';
      const expectedId = `perf_hw_${hw.id}_${stuId}`;
      const metaDateStr = (meta && meta.date) ? String(meta.date) : '';
      const expectedDate = (metaDateStr && metaDateStr.slice(0, 10) === dueIsoPrefix)
        ? metaDateStr
        : (hw.dueDate ? new Date(hw.dueDate).toISOString() : new Date().toISOString());

      expectedHwPerfRecords.push({
        id: expectedId,
        studentId: String(stuId),
        type: expectedType,
        point: points,
        reason: expectedReason,
        date: expectedDate,
        weekId: hwWeekId || undefined,
        homeworkId: hw.id
      });
    }
  });

  if (oldHwPerfRecords.length !== expectedHwPerfRecords.length) {
    changed = true;
  } else {
    for (let i = 0; i < expectedHwPerfRecords.length; i++) {
      const exp = expectedHwPerfRecords[i];
      const cur = oldHwPerfRecords.find(
        p => String(p.homeworkId) === String(exp.homeworkId) && String(p.studentId) === String(exp.studentId)
      );
      if (
        !cur ||
        cur.point !== exp.point ||
        cur.type !== exp.type ||
        cur.reason !== exp.reason ||
        cur.weekId !== exp.weekId ||
        String(cur.date || '').slice(0, 10) !== String(exp.date || '').slice(0, 10) ||
        String(cur.studentId) !== String(exp.studentId)
      ) {
        changed = true;
        break;
      }
    }
  }

  if (changed) {
    stateObj.performance = [...nonHwPerfRecords, ...expectedHwPerfRecords];
  }
  return changed;
}
window.reconcileHomeworkStateObject = reconcileHomeworkStateObject;

class StateManager {
  constructor() {
    this._saveTimeout = null;
    this._pendingSaveReason = null;
    this._hydrationPromise = null;
    this.subscribers = [];

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.flushPendingSave();
      });
      window.addEventListener('pagehide', () => {
        this.flushPendingSave();
      });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') {
            this.flushPendingSave();
          }
        });
      }
    }

    const data = localStorage.getItem(STORAGE_KEY);
    this.state = this.loadState(true, true); // İlk açılışta senkron önbellekten yükle
    const hasRealDataEver = localStorage.getItem('sinif_asistani_has_real_data') === 'true';

    // Otomatik Sınav Puanlama Düzeltmesi (Standart Yarışma Sıralaması / Competition Ranking)
    if (this.state && !this.state._examCompetitionRankingFixed_v1077) {
      if (Array.isArray(this.state.weeklyEvaluations) && this.state.weeklyEvaluations.length > 0) {
        this.recalculateAllExamPoints();
      }
      this.state._examCompetitionRankingFixed_v1077 = true;
    }

    // Hafta Kodlarını Standartlaştırma ve Sınav Puanlarını Yenileme (v1.0.116)
    if (this.state && !this.state._weekIdNormalized_v1080) {
      if (Array.isArray(this.state.weeklyEvaluations)) {
        this.state.weeklyEvaluations.forEach(e => {
          if (e && e.weekId && typeof normalizeWeekId === 'function') {
            e.weekId = normalizeWeekId(e.weekId);
          }
        });
      }
      if (Array.isArray(this.state.performance)) {
        this.state.performance.forEach(p => {
          if (p && p.weekId && typeof normalizeWeekId === 'function') {
            p.weekId = normalizeWeekId(p.weekId);
          }
        });
      }
      if (Array.isArray(this.state.weeklyEvaluations) && this.state.weeklyEvaluations.length > 0) {
        this.recalculateAllExamPoints();
      }
      this.state._weekIdNormalized_v1080 = true;
    }

    // Otomatik Kitap İade Puanı Eşitlemesi (Eksik İade Puanlarını Tamamla)
    if (this.state && Array.isArray(this.state.books?.transactions)) {
      this.reconcileMissingBookPoints();
    }

    if (!data && !hasRealDataEver && (!window.__TAURI__)) {
      this.saveState('İlk kurulum veritabanı');
      this.loadDefaultStateFromServer();
    }

    // Her açılışta Masaüstü Yerel Disk + IndexedDB + Öğrenci Fotoğraf Deposunu karşılaştırıp en güncel ve eksiksiz haliyle birleştir
    this._isHydrated = false;
    this._saveLock = false;
    if (typeof window !== 'undefined') {
      this._hydrationPromise = this.hydrateFromAllStorages();
    } else {
      this._isHydrated = true;
    }
  }

  _hasNonDemoData(stateObj) {
    if (!stateObj || typeof stateObj !== 'object') return false;
    const stuList = Array.isArray(stateObj.rawStudents)
      ? stateObj.rawStudents
      : (Array.isArray(stateObj.students) ? stateObj.students : []);
    if (stuList.some(s => !isDemoStudent(s))) return true;
    if ((stateObj.weeklyEvaluations && stateObj.weeklyEvaluations.length > 0) ||
        (stateObj.examAnalysisExams && stateObj.examAnalysisExams.length > 0) ||
        (stateObj.plans && stateObj.plans.length > 0) ||
        (stateObj.documents && stateObj.documents.length > 0)) {
      return true;
    }
    return false;
  }

  _scoreStateRichness(stateObj) {
    if (!stateObj || typeof stateObj !== 'object') return 0;
    const stuList = Array.isArray(stateObj.rawStudents)
      ? stateObj.rawStudents
      : (Array.isArray(stateObj.students) ? stateObj.students : []);
    const realStuCount = stuList.filter(s => !isDemoStudent(s)).length;
    const photoCount = stuList.filter(s => s && s.photo && typeof s.photo === 'string' && s.photo.length > 50).length;
    const hwStatusCount = (stateObj.homeworks || []).reduce(
      (acc, hw) => acc + (hw && hw.status ? Object.keys(hw.status).length : 0),
      0
    );
    const perfCount = (stateObj.performance || []).length;
    const evalCount = (stateObj.weeklyEvaluations || []).length;
    const txCount = (stateObj.books && Array.isArray(stateObj.books.transactions)) ? stateObj.books.transactions.length : 0;
    const libCount = (stateObj.books && Array.isArray(stateObj.books.library)) ? stateObj.books.library.length : 0;
    const attCount = stateObj.attendance ? Object.keys(stateObj.attendance).length : 0;
    return (realStuCount * 1000) + (photoCount * 200) + (hwStatusCount * 25) + (perfCount * 5) + (evalCount * 200) + (txCount * 20) + (libCount * 10) + (attCount * 15);
  }

  _recordDeletedId(id) {
    if (!id || !this.state) return;
    if (!Array.isArray(this.state._deletedIds)) {
      this.state._deletedIds = [];
    }
    const idStr = String(id);
    if (!this.state._deletedIds.includes(idStr)) {
      this.state._deletedIds.push(idStr);
      if (this.state._deletedIds.length > 3000) {
        this.state._deletedIds = this.state._deletedIds.slice(-3000);
      }
    }
  }

  mergeStateObjects(primaryRaw, secondaryRaw) {
    if (!primaryRaw && !secondaryRaw) return null;
    if (!primaryRaw) return this._normalizeRawStateObject(secondaryRaw, false);
    if (!secondaryRaw) return this._normalizeRawStateObject(primaryRaw, false);

    const primary = this._normalizeRawStateObject(JSON.parse(JSON.stringify(primaryRaw)), false);
    const secondary = this._normalizeRawStateObject(JSON.parse(JSON.stringify(secondaryRaw)), false);
    if (!primary) return secondary;
    if (!secondary) return primary;

    const deletedSet = new Set([
      ...(Array.isArray(primary._deletedIds) ? primary._deletedIds.map(String) : []),
      ...(Array.isArray(secondary._deletedIds) ? secondary._deletedIds.map(String) : [])
    ]);
    primary._deletedIds = Array.from(deletedSet).slice(-3000);

    // 1. Öğrencileri birleştir ve fotoğrafları koru
    const priStudents = Array.isArray(primary.rawStudents) ? primary.rawStudents : (primary.students || []);
    const secStudents = Array.isArray(secondary.rawStudents) ? secondary.rawStudents : (secondary.students || []);
    const hasRealPri = priStudents.some(s => !isDemoStudent(s));
    const hasRealSec = secStudents.some(s => !isDemoStudent(s));
    const allowDemo = !hasRealPri && !hasRealSec;

    const mergedStuMap = new Map();
    const stuKey = (s) => String(s.id || `${s.branch || ''}_${s.number || ''}_${s.name || ''}`);

    priStudents.forEach(s => {
      if (!s) return;
      if (!allowDemo && isDemoStudent(s)) return;
      if (s.id && deletedSet.has(String(s.id))) return;
      mergedStuMap.set(stuKey(s), { ...s });
    });

    secStudents.forEach(s => {
      if (!s) return;
      if (!allowDemo && isDemoStudent(s)) return;
      if (s.id && deletedSet.has(String(s.id))) return;
      const k = stuKey(s);
      const existing = mergedStuMap.get(k) || Array.from(mergedStuMap.values()).find(
        ex => (s.id && String(ex.id) === String(s.id)) ||
              (s.number && String(ex.number) === String(s.number) && String(ex.branch || '') === String(s.branch || ''))
      );
      if (!existing) {
        mergedStuMap.set(k, { ...s });
      } else {
        if ((!existing.photo || existing.photo.length < 50) && s.photo && s.photo.length > 50) {
          existing.photo = s.photo;
        }
        if (!existing.parentPhone && s.parentPhone) existing.parentPhone = s.parentPhone;
        if (!existing.notes && s.notes) existing.notes = s.notes;
        if (!existing.gender || existing.gender === 'unspecified') {
          if (s.gender && s.gender !== 'unspecified') existing.gender = s.gender;
        }
      }
    });

    const mergedStudents = Array.from(mergedStuMap.values());
    restoreStudentPhotosToList(mergedStudents);
    cacheStudentPhotosFromList(mergedStudents);
    primary.students = mergedStudents;
    primary.rawStudents = mergedStudents;

    // 2. Ödevleri ve ödev durumlarını (hw.status) birleştir
    const hwMap = new Map();
    const isPrimaryLevel = primary.educationLevel === 'primary';
    const getHwMergeKey = (hw) => {
      const br = isPrimaryLevel ? '' : String(hw.branch || '').trim();
      return `${hw.dueDate || ''}__${br}`;
    };

    (secondary.homeworks || []).forEach(hw => {
      if (!hw || !hw.dueDate) return;
      if (hw.id && deletedSet.has(String(hw.id))) return;
      const k = getHwMergeKey(hw);
      hwMap.set(k, {
        ...hw,
        status: { ...(hw.status || {}) }
      });
    });

    (primary.homeworks || []).forEach(hw => {
      if (!hw || !hw.dueDate) return;
      if (hw.id && deletedSet.has(String(hw.id))) return;
      const k = getHwMergeKey(hw);
      if (!hwMap.has(k)) {
        hwMap.set(k, {
          ...hw,
          status: { ...(hw.status || {}) }
        });
      } else {
        const prev = hwMap.get(k);
        // Primary'deki (daha güncel kaynağın) durumları öncelikli olmak üzere eksik öğrenci durumlarını koru
        const combinedStatus = { ...(prev.status || {}), ...(hw.status || {}) };
        hwMap.set(k, {
          ...prev,
          ...hw,
          id: hw.id || prev.id,
          title: hw.title || prev.title,
          description: hw.description || prev.description,
          status: combinedStatus
        });
      }
    });
    primary.homeworks = Array.from(hwMap.values());

    // 3. Performans kayıtlarını birleştir (ödev dışı kayıtları koru, ödev puanlarını reconcile ile senkronla)
    const isHwPerfRecord = (p) => {
      if (!p) return false;
      if (p.homeworkId) return true;
      const r = typeof p.reason === 'string' ? p.reason.trim() : '';
      return /" Ödevi \((Tam|Yarım|Yapılmadı|Muaf)\)$/.test(r);
    };
    const isExamRankPerfRecord = (p) => {
      if (!p) return false;
      if (p.examId) return true;
      const r = typeof p.reason === 'string' ? p.reason.trim() : '';
      return /"\s*Sınavı\s+\d+\.liği$/i.test(r);
    };

    const perfMap = new Map();
    const getPerfKey = (p) => {
      if (isExamRankPerfRecord(p)) {
        return `exam__${p.examId || String(p.reason || '').trim()}__${p.studentId}`;
      }
      return String(p.id || `${p.studentId}_${p.date}_${p.reason}_${p.point}`);
    };
    [...(secondary.performance || []), ...(primary.performance || [])].forEach(p => {
      if (!p || isHwPerfRecord(p)) return;
      if (p.id && deletedSet.has(String(p.id))) return;
      if (p.weekId === '2026-W47') p.weekId = '2026-W46';
      perfMap.set(getPerfKey(p), p);
    });
    primary.performance = Array.from(perfMap.values());

    // 4. Haftalık değerlendirmeler / deneme sınavlarını birleştir
    const evalMap = new Map();
    [...(secondary.weeklyEvaluations || []), ...(primary.weeklyEvaluations || [])].forEach(we => {
      if (!we || !we.id) return;
      if (deletedSet.has(String(we.id))) return;
      const existing = evalMap.get(String(we.id));
      if (!existing) {
        evalMap.set(String(we.id), { ...we });
      } else {
        evalMap.set(String(we.id), {
          ...existing,
          ...we,
          examScores: { ...(existing.examScores || {}), ...(we.examScores || {}) },
          studentResults: { ...(existing.studentResults || {}), ...(we.studentResults || {}) }
        });
      }
    });
    primary.weeklyEvaluations = Array.from(evalMap.values());

    // 5. Kütüphane kitapları ve ödünç işlemlerini birleştir
    if (!primary.books) primary.books = { library: [], transactions: [] };
    const bookMap = new Map();
    [...((secondary.books && secondary.books.library) || []), ...((primary.books && primary.books.library) || [])].forEach(b => {
      if (!b || !b.id) return;
      if (deletedSet.has(String(b.id))) return;
      bookMap.set(String(b.id), { ...(bookMap.get(String(b.id)) || {}), ...b });
    });
    primary.books.library = Array.from(bookMap.values());

    const txMap = new Map();
    [...((secondary.books && secondary.books.transactions) || []), ...((primary.books && primary.books.transactions) || [])].forEach(t => {
      if (!t || !t.id) return;
      if (deletedSet.has(String(t.id))) return;
      const prev = txMap.get(String(t.id));
      if (!prev) {
        txMap.set(String(t.id), { ...t });
      } else {
        // Eğer bir kaynakta kitap 'returned' olmuşsa onu koru
        const status = (prev.status === 'returned' || t.status === 'returned') ? 'returned' : t.status;
        const returnDate = t.returnDate || prev.returnDate || null;
        txMap.set(String(t.id), { ...prev, ...t, status, returnDate });
      }
    });
    primary.books.transactions = Array.from(txMap.values());

    // 6. Yoklama (attendance) günlerini birleştir
    const mergedAttendance = { ...(secondary.attendance || {}) };
    for (const [dateKey, arr] of Object.entries(primary.attendance || {})) {
      if (Array.isArray(arr)) {
        const secArr = Array.isArray(mergedAttendance[dateKey]) ? mergedAttendance[dateKey] : [];
        mergedAttendance[dateKey] = Array.from(new Set([...secArr, ...arr]));
      }
    }
    primary.attendance = mergedAttendance;

    // 7. Görevler, Planlar, Evraklar, Raporlar, Katkılar, Sınav Analizleri
    const mergeByIdArray = (arrSec = [], arrPri = []) => {
      const m = new Map();
      [...(arrSec || []), ...(arrPri || [])].forEach(item => {
        if (!item) return;
        const k = String(item.id || JSON.stringify(item));
        if (item.id && deletedSet.has(String(item.id))) return;
        m.set(k, { ...(m.get(k) || {}), ...item });
      });
      return Array.from(m.values());
    };

    primary.tasks = mergeByIdArray(secondary.tasks, primary.tasks);
    primary.taskTestTemplates = mergeByIdArray(secondary.taskTestTemplates, primary.taskTestTemplates);
    primary.deletedTaskIds = Array.from(new Set([...(secondary.deletedTaskIds || []), ...(primary.deletedTaskIds || [])].map(String)));
    primary.plans = mergeByIdArray(secondary.plans, primary.plans);
    primary.documents = mergeByIdArray(secondary.documents, primary.documents);
    primary.reports = mergeByIdArray(secondary.reports, primary.reports);
    primary.examAnalysisExams = mergeByIdArray(secondary.examAnalysisExams, primary.examAnalysisExams);
    primary.examAnalysisGrades = mergeByIdArray(secondary.examAnalysisGrades, primary.examAnalysisGrades);
    primary.notebooks = mergeByIdArray(secondary.notebooks, primary.notebooks);

    // Katkılar (contributions)
    const contribMap = new Map();
    [...(secondary.contributions || []), ...(primary.contributions || [])].forEach(c => {
      if (!c || !c.id) return;
      if (deletedSet.has(String(c.id))) return;
      const prev = contribMap.get(String(c.id));
      if (!prev) {
        contribMap.set(String(c.id), { ...c, records: { ...(c.records || {}) } });
      } else {
        contribMap.set(String(c.id), {
          ...prev,
          ...c,
          records: { ...(prev.records || {}), ...(c.records || {}) }
        });
      }
    });
    primary.contributions = Array.from(contribMap.values());

    // Oturma planları ve ders programı
    primary.seatingPlans = { ...(secondary.seatingPlans || {}), ...(primary.seatingPlans || {}) };
    if (!primary.scheduleGrid || Object.keys(primary.scheduleGrid).length === 0) {
      if (secondary.scheduleGrid && Object.keys(secondary.scheduleGrid).length > 0) {
        primary.scheduleGrid = secondary.scheduleGrid;
      }
    }
    if (!primary.definedLessons && secondary.definedLessons) primary.definedLessons = secondary.definedLessons;
    if (!primary.scheduleTimes && secondary.scheduleTimes) primary.scheduleTimes = secondary.scheduleTimes;
    if (!primary.dutyRoster && secondary.dutyRoster) primary.dutyRoster = secondary.dutyRoster;

    // Öğretmen Ajandası kısayolları ve notları birleştir
    const scMap = new Map();
    (secondary.agendaShortcuts || []).forEach(s => { if (s && s.id) scMap.set(String(s.id), s); });
    (primary.agendaShortcuts || []).forEach(s => { if (s && s.id) scMap.set(String(s.id), s); });
    primary.agendaShortcuts = Array.from(scMap.values());

    const noteMap = new Map();
    (secondary.agendaNotes || []).forEach(n => { if (n && n.id) noteMap.set(String(n.id), n); });
    (primary.agendaNotes || []).forEach(n => { if (n && n.id) noteMap.set(String(n.id), n); });
    primary.agendaNotes = Array.from(noteMap.values());

    reconcileHomeworkStateObject(primary);
    primary._updatedAt = Math.max(Number(primary._updatedAt || 0), Number(secondary._updatedAt || 0), Date.now());
    return primary;
  }

  async hydrateFromAllStorages() {
    try {
      // 1. Önce IndexedDB öğrenci fotoğraf deposunu belleğe yükle
      await loadStudentPhotosFromIndexedDB();

      // 2. Masaüstü yerel disk ve IndexedDB ana veritabanlarını paralel oku
      const [nativeRaw, idbRaw] = await Promise.all([
        typeof loadDesktopNativeData === 'function' ? loadDesktopNativeData() : Promise.resolve(null),
        typeof loadStateFromIndexedDB === 'function' ? loadStateFromIndexedDB() : Promise.resolve(null)
      ]);

      const candidates = [];
      if (this.state) {
        candidates.push({ name: 'localStorage', data: this.state });
      }
      if (nativeRaw && typeof nativeRaw === 'object') {
        candidates.push({ name: 'desktopDisk', data: nativeRaw });
      }
      if (idbRaw && typeof idbRaw === 'object') {
        candidates.push({ name: 'indexedDB', data: idbRaw });
      }

      if (candidates.length > 0) {
        const anyRealData = candidates.some(c => this._hasNonDemoData(c.data));
        const usableCandidates = anyRealData
          ? candidates.filter(c => this._hasNonDemoData(c.data))
          : candidates;

        if (usableCandidates.length > 0) {
          // En güncel (_updatedAt) ve en zengin veri kaynağını birincil seç
          usableCandidates.sort((a, b) => {
            const timeA = Number(a.data._updatedAt || 0);
            const timeB = Number(b.data._updatedAt || 0);
            if (timeA !== timeB && (timeA > 0 || timeB > 0)) {
              return timeB - timeA;
            }
            return this._scoreStateRichness(b.data) - this._scoreStateRichness(a.data);
          });

          let merged = usableCandidates[0].data;
          for (let i = 1; i < usableCandidates.length; i++) {
            merged = this.mergeStateObjects(merged, usableCandidates[i].data);
          }

          const beforeScore = this._scoreStateRichness(this.state);
          const afterScore = this._scoreStateRichness(merged);
          const beforeTime = Number(this.state?._updatedAt || 0);
          const afterTime = Number(merged?._updatedAt || 0);

          const hwReconciled = reconcileHomeworkStateObject(merged);
          this.state = wrapState(merged, true);
          restoreStudentPhotosToList(this.state.rawStudents);
          cacheStudentPhotosFromList(this.state.rawStudents);

          let flagChanged = false;
          if (!this.state._examCompetitionRankingFixed_v1077) {
            if (Array.isArray(this.state.weeklyEvaluations) && this.state.weeklyEvaluations.length > 0) {
              this.recalculateAllExamPoints();
            }
            this.state._examCompetitionRankingFixed_v1077 = true;
            flagChanged = true;
          }

          if (!this.state._weekIdNormalized_v1080) {
            if (Array.isArray(this.state.weeklyEvaluations)) {
              this.state.weeklyEvaluations.forEach(e => {
                if (e && e.weekId && typeof normalizeWeekId === 'function') {
                  e.weekId = normalizeWeekId(e.weekId);
                }
              });
            }
            if (Array.isArray(this.state.performance)) {
              this.state.performance.forEach(p => {
                if (p && p.weekId && typeof normalizeWeekId === 'function') {
                  p.weekId = normalizeWeekId(p.weekId);
                }
              });
            }
            if (Array.isArray(this.state.weeklyEvaluations) && this.state.weeklyEvaluations.length > 0) {
              this.recalculateAllExamPoints();
            }
            this.state._weekIdNormalized_v1080 = true;
            flagChanged = true;
          }

          if (!this.state._w47HomeworkAndExamDedupFixed_v1082) {
            reconcileHomeworkStateObject(this.state);
            if (Array.isArray(this.state.weeklyEvaluations) && this.state.weeklyEvaluations.length > 0) {
              this.recalculateAllExamPoints();
            }
            this.state._w47HomeworkAndExamDedupFixed_v1082 = true;
            flagChanged = true;
          }

          // Soru havuzunu (quizQuestions) tüm aday kaynaklar ve legacy localStorage ile koru
          if (!Array.isArray(this.state.quizQuestions) || this.state.quizQuestions.length === 0) {
            const candidateWithQuiz = usableCandidates.find(c => c.data && Array.isArray(c.data.quizQuestions) && c.data.quizQuestions.length > 0);
            if (candidateWithQuiz) {
              this.state.quizQuestions = candidateWithQuiz.data.quizQuestions;
              flagChanged = true;
            } else {
              try {
                const legacyRaw = localStorage.getItem('tf_questions');
                if (legacyRaw) {
                  const legacyParsed = JSON.parse(legacyRaw);
                  if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
                    this.state.quizQuestions = legacyParsed;
                    flagChanged = true;
                  }
                }
              } catch (e) { /* ignore */ }
            }
          }

          // Bozuk NaN performans kayıtlarını temizle
          if (Array.isArray(this.state.performance)) {
            const cleanPerf = this.state.performance.filter(p => p && Number.isFinite(Number(p.point)));
            if (cleanPerf.length !== this.state.performance.length) {
              this.state.performance = cleanPerf;
              flagChanged = true;
            }
          }

          this._isHydrated = true;
          if (hwReconciled || flagChanged || afterScore !== beforeScore || afterTime > beforeTime || usableCandidates[0].name !== 'localStorage') {
            console.log(`[Veri Senkronizasyonu] Birincil kaynak: ${usableCandidates[0].name} ile tüm yerel depolar birleştirildi.`);
            this.saveState('Açılış çoklu depo senkronizasyonu', true);
            if (typeof document !== 'undefined') {
              document.dispatchEvent(new CustomEvent('stateChanged'));
            }
          }
          if (typeof window !== 'undefined' && typeof window.refreshQuizQuestions === 'function') {
            window.refreshQuizQuestions();
          }
        }
      }

      await this.healMissingStudentPhotos();
      this.reconcileMissingBookPoints();
      this._isHydrated = true;
      return this.state;
    } catch (err) {
      console.error('[Veri Senkronizasyonu] Açılış birleştirme hatası:', err);
      this._isHydrated = true;
      return this.state;
    }
  }

  async restoreStateFromObject(dataObj, reason = 'Yedekten Geri Yükleme', mergeWithCurrent = false) {
    if (!dataObj || typeof dataObj !== 'object') return false;
    try {
      // Geri yükleme öncesi mevcut durumu 'pre_restore' yedeği olarak sakla
      if (this.state && typeof saveStateToIndexedDB === 'function') {
        await saveStateToIndexedDB(this.state, 'Geri yükleme öncesi güvenlik yedeği', true);
      }

      if (dataObj._sinif_asistani_gemini_api_key) {
        try {
          localStorage.setItem('sinif_asistani_gemini_api_key', dataObj._sinif_asistani_gemini_api_key);
        } catch (e) {}
      }

      let targetState = null;
      if (mergeWithCurrent && this.state) {
        targetState = this.mergeStateObjects(dataObj, this.state);
      } else {
        targetState = this._normalizeRawStateObject(JSON.parse(JSON.stringify(dataObj)), false);
      }

      if (!targetState) return false;
      targetState._updatedAt = Date.now();
      targetState._revision = (Number(this.state?._revision || 0) + 1);

      this.state = wrapState(targetState, true);
      restoreStudentPhotosToList(this.state.rawStudents);
      cacheStudentPhotosFromList(this.state.rawStudents);

      await this.healMissingStudentPhotos();
      this.saveState(reason, true);
      if (typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent('stateChanged'));
      }
      return true;
    } catch (err) {
      console.error('[Yedek Geri Yükleme] Hata:', err);
      return false;
    }
  }

  async healMissingStudentPhotos() {
    if (!this.state || !Array.isArray(this.state.rawStudents)) return 0;
    restoreStudentPhotosToList(this.state.rawStudents);
    const missingStudents = this.state.rawStudents.filter(s => !s.photo || s.photo.length < 50);
    if (missingStudents.length === 0) return 0;

    try {
      await loadStudentPhotosFromIndexedDB();
      let restoredFromIdbStore = restoreStudentPhotosToList(this.state.rawStudents);

      let backups = [];
      if (typeof getDailyBackupsFromIndexedDB === 'function') {
        backups = await getDailyBackupsFromIndexedDB();
      }
      let nativeData = null;
      if (typeof loadDesktopNativeData === 'function') {
        nativeData = await loadDesktopNativeData();
      }

      const sources = [];
      if (nativeData && Array.isArray(nativeData.students)) sources.push(nativeData.students);
      if (Array.isArray(backups)) {
        for (const b of backups) {
          if (b && b.data && Array.isArray(b.data.students)) {
            sources.push(b.data.students);
          } else if (b && b.diskFileName && typeof loadDesktopBackupDataByFileName === 'function') {
            const diskData = await loadDesktopBackupDataByFileName(b.diskFileName);
            if (diskData && Array.isArray(diskData.students)) {
              sources.push(diskData.students);
            }
          }
        }
      }

      let healed = restoredFromIdbStore;
      for (const studentList of sources) {
        for (const s of studentList) {
          if (s && s.photo && typeof s.photo === 'string' && s.photo.length > 50) {
            const current = this.state.rawStudents.find(
              cs => String(cs.id) === String(s.id) || (s.number && String(cs.number) === String(s.number))
            );
            if (current && (!current.photo || current.photo.length < 50)) {
              current.photo = s.photo;
              healed++;
            }
          }
        }
        if (this.state.rawStudents.every(s => s.photo && s.photo.length > 50)) break;
      }

      if (healed > 0) {
        cacheStudentPhotosFromList(this.state.rawStudents);
        saveStudentPhotosToIndexedDB(this.state.rawStudents).catch(() => {});
        console.log(`[Fotoğraf Onarım] ${healed} öğrenci fotoğrafı yedeklerden başarıyla kurtarıldı.`);
        this.saveState('Kayıp öğrenci fotoğrafları yedekten kurtarıldı', true);
        if (typeof document !== 'undefined') {
          document.dispatchEvent(new CustomEvent('stateChanged'));
        }
      }
      return healed;
    } catch (err) {
      console.warn('[Fotoğraf Onarım] Hata:', err);
      return 0;
    }
  }

  async loadDefaultStateFromServer() {
    try {
      const response = await fetch('js/default_state.json');
      if (response.ok) {
        const defaultData = await response.json();
        if (defaultData && typeof defaultData === 'object') {
          const hasRealDataEver = localStorage.getItem('sinif_asistani_has_real_data') === 'true';
          if (hasRealDataEver && this._hasNonDemoData(this.state)) {
            return;
          }
          this.state = wrapState(this._normalizeRawStateObject(defaultData, true), true);
          this.saveState('Varsayılan sunucu verisi yüklendi', true);
          const event = new CustomEvent('stateChanged');
          document.dispatchEvent(event);
          console.log("Varsayılan veri başarıyla sunucudan yüklendi.");
        }
      }
    } catch (e) {
      console.error("Varsayılan sunucu verisi yükleme hatası:", e);
    }
  }

  _normalizeRawStateObject(parsed, allowStorageWrite = false) {
    if (!parsed || typeof parsed !== 'object') return null;
    if (Array.isArray(parsed.rawStudents) && (!Array.isArray(parsed.students) || parsed.students.length === 0)) {
      parsed.students = parsed.rawStudents;
    }

    // Otomatik Evrak Yükü Boşaltma: Eğer localStorage içinde ağır dosya içeriği kalmışsa IndexedDB'ye taşı ve localStorage'dan sil
    let hadBloatedDocs = false;
    if (parsed.documents && Array.isArray(parsed.documents)) {
      parsed.documents.forEach(d => {
        if (d.content || d.htmlContent) {
          hadBloatedDocs = true;
          if (d.id) {
            saveDocFileToIndexedDBHelper(d.id, d.content || '', d.htmlContent || '');
          }
          delete d.content;
          delete d.htmlContent;
        }
      });
    }
    if (hadBloatedDocs && allowStorageWrite) {
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        console.log("loadState: localStorage içerisindeki ağır evrak içerikleri temizlendi ve hafıza boşaltıldı.");
      } catch (cleanErr) {
        console.warn("loadState: Temizleme işlemi sırasında uyarı:", cleanErr);
      }
    }
    
    // Migration v4
    if (!localStorage.getItem('sinif_asistani_migration_v4')) {
      parsed.educationLevel = 'middle';
      if (!parsed.tasks || parsed.tasks.length === 0) {
        parsed.tasks = JSON.parse(JSON.stringify(DEFAULT_STATE.tasks));
      }
      if (parsed.books) {
        if (!parsed.books.transactions) parsed.books.transactions = [];
        const hasAhmetActive = parsed.books.transactions.some(t => t.studentId === 'std_1' && t.status === 'reading');
        if (!hasAhmetActive) {
          parsed.books.transactions.push({
            id: 'tx_default_ahmet',
            studentId: 'std_1',
            bookId: 'book_4',
            borrowDate: new Date(Date.now() - 86400000 * 3).toISOString().slice(0, 10),
            returnDate: null,
            status: 'reading'
          });
        }
      }
      if (!parsed.notebooks || parsed.notebooks.length === 0) {
        parsed.notebooks = JSON.parse(JSON.stringify(DEFAULT_STATE.notebooks));
      }
      if (parsed.homeworks) {
        const existingHwIds = new Set(parsed.homeworks.map(h => h.id));
        const newHws = JSON.parse(JSON.stringify(DEFAULT_STATE.homeworks)).filter(h => !existingHwIds.has(h.id));
        parsed.homeworks.push(...newHws);
      } else {
        parsed.homeworks = JSON.parse(JSON.stringify(DEFAULT_STATE.homeworks));
      }
      if (parsed.students) {
        parsed.students.forEach(s => {
          if (!s.schoolLevel) {
            const isMiddle = s.branch && ['5', '6', '7', '8'].includes(s.branch.trim()[0]);
            s.schoolLevel = isMiddle ? 'middle' : 'primary';
          }
        });
        const existingStudentIds = new Set(parsed.students.map(s => s.id));
        const middleTestStudents = JSON.parse(JSON.stringify(DEFAULT_STATE.students)).filter(s => s.schoolLevel === 'middle' && !existingStudentIds.has(s.id));
        parsed.students.push(...middleTestStudents);
      } else {
        parsed.students = JSON.parse(JSON.stringify(DEFAULT_STATE.students));
      }
      if (allowStorageWrite) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
      }
      try { localStorage.setItem('sinif_asistani_migration_v4', 'true'); } catch (e) {}
    }

    // Demo/Test Öğrencileri Temizliği
    if (parsed.students && Array.isArray(parsed.students)) {
      const hasRealStudents = parsed.students.some(s => !isDemoStudent(s));
      if (hasRealStudents) {
        const originalCount = parsed.students.length;
        parsed.students = parsed.students.filter(s => !isDemoStudent(s));
        if (parsed.students.length !== originalCount && allowStorageWrite) {
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
          console.log("loadState: Test/demo öğrencileri veritabanından başarıyla temizlendi.");
        }
      } else {
        const hasStd10 = parsed.students.some(s => s && (s.id === 'std_m10' || (s.name === 'Selin' && s.surname === 'Koç')));
        if (hasStd10 || parsed.students.length > 5) {
          const prevCount = parsed.students.length;
          parsed.students = parsed.students.filter(s => s && s.id !== 'std_m10' && !(s.name === 'Selin' && s.surname === 'Koç'));
          if (parsed.students.length > 5) {
            parsed.students = parsed.students.slice(0, 5);
          }
          if (parsed.homeworks && Array.isArray(parsed.homeworks)) {
            parsed.homeworks.forEach(hw => {
              if (hw && hw.status && hw.status['std_m10']) delete hw.status['std_m10'];
            });
          }
          if (parsed.performance && Array.isArray(parsed.performance)) {
            parsed.performance = parsed.performance.filter(p => p && p.studentId !== 'std_m10');
          }
          if (parsed.weeklyEvaluations && Array.isArray(parsed.weeklyEvaluations)) {
            parsed.weeklyEvaluations.forEach(we => {
              if (we && we.examScores && we.examScores['std_m10']) delete we.examScores['std_m10'];
              if (we && we.studentResults && we.studentResults['std_m10']) delete we.studentResults['std_m10'];
            });
          }
          if (parsed.exams && Array.isArray(parsed.exams)) {
            parsed.exams.forEach(ex => {
              if (ex && ex.examScores && ex.examScores['std_m10']) delete ex.examScores['std_m10'];
              if (ex && ex.studentResults && Array.isArray(ex.studentResults)) {
                ex.studentResults = ex.studentResults.filter(sr => sr && sr.studentId !== 'std_m10');
              }
            });
          }
          if (allowStorageWrite) {
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
          }
          console.log(`loadState: Demo 5 öğrenci kuralı uygulandı (${prevCount} -> ${parsed.students.length}), std_m10 temizlendi.`);
        }
      }

      const hasAnyMiddleBranch = parsed.students.some(s => s.branch && ['5', '6', '7', '8'].includes(s.branch.trim()[0]));
      if (!hasAnyMiddleBranch && parsed.educationLevel === 'middle' && parsed.students.length > 0) {
        parsed.educationLevel = 'primary';
        if (allowStorageWrite) {
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
        }
      }
    }

    // Fotoğrafları önbellekten tamamla ve önbelleği güncelle
    if (Array.isArray(parsed.students)) {
      restoreStudentPhotosToList(parsed.students);
      cacheStudentPhotosFromList(parsed.students);
    }

    // Sahipsiz Görev Kayıtlarını Temizleme
    if (parsed.tasks && Array.isArray(parsed.tasks)) {
      const validStudentIds = new Set((parsed.students || []).map(s => String(s.id)));
      const originalTasksCount = parsed.tasks.length;
      parsed.tasks = parsed.tasks.filter(t => t && t.studentId && validStudentIds.has(String(t.studentId)));
      if (parsed.tasks.length !== originalTasksCount && allowStorageWrite) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
      }
    }

    // Hızlı Menü Kitap Yıldızı Geçişi
    if (parsed.performance && Array.isArray(parsed.performance)) {
      let perfUpdated = false;
      parsed.performance.forEach(p => {
        if (p && p.reason === 'Kitap Okuma Puanı') {
          p.reason = 'Ders Kitabı Yıldızı';
          p.extraData = p.extraData || {};
          p.extraData.isBookStar = true;
          perfUpdated = true;
        }
      });
      if (perfUpdated && allowStorageWrite) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
      }
    }
    
    // Eğer veritabanı boşsa (0 öğrenci ve 0 kitap varsa), sadece İLK KURULUMDA demo verilerini yükle
    if ((!parsed.students || parsed.students.length === 0) && 
        (!parsed.books || !parsed.books.library || parsed.books.library.length === 0)) {
      const hasRealDataEver = localStorage.getItem('sinif_asistani_has_real_data') === 'true';
      if (!hasRealDataEver) {
        const seeded = JSON.parse(JSON.stringify(DEFAULT_STATE));
        if (allowStorageWrite) {
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded)); } catch (e) {}
        }
        return seeded;
      }
    }
    
    // Ensure all transaction IDs are unique (Migration)
    const transactions = (parsed.books && parsed.books.transactions) || [];
    const txIds = new Set();
    let hasDuplicateTx = false;
    transactions.forEach(t => {
      if (!t.id || txIds.has(t.id)) {
        t.id = 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        hasDuplicateTx = true;
      }
      txIds.add(t.id);
    });
    if (hasDuplicateTx && allowStorageWrite) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (e) {}
    }
    
    const hs = parsed.homeworkSettings || { completed: 4, incomplete: 2, missing: -4, excused: 0 };
    if (hs.excused === undefined) hs.excused = 0;
    
    let wes = parsed.weeklyExamSettings || { topCount: 3, rankPoints: { 1: 10, 2: 7, 3: 4 } };
    if (wes.topCount === undefined) {
      wes = {
        topCount: 3,
        rankPoints: {
          1: wes.first !== undefined ? wes.first : 10,
          2: wes.second !== undefined ? wes.second : 7,
          3: wes.third !== undefined ? wes.third : 4
        }
      };
    }
    
    const bs = parsed.bookSettings || {};
    if (!bs.level1) {
      bs.level1 = {
        onTimePoints: bs.level1Points !== undefined ? bs.level1Points : (bs.onTimePoints !== undefined ? bs.onTimePoints : 2),
        latePoints: bs.latePoints !== undefined ? bs.latePoints : 0,
        limitDays: bs.limitDays || 10
      };
    }
    if (!bs.level2) {
      bs.level2 = {
        onTimePoints: bs.level2Points !== undefined ? bs.level2Points : 4,
        latePoints: bs.latePoints !== undefined ? bs.latePoints : 0,
        limitDays: bs.limitDays ? Math.max(bs.limitDays, 15) : 20
      };
    }
    if (bs.level1.onTimePoints === undefined) bs.level1.onTimePoints = 2;
    if (bs.level1.latePoints === undefined) bs.level1.latePoints = 0;
    if (bs.level1.limitDays === undefined) bs.level1.limitDays = 10;
    if (bs.level2.onTimePoints === undefined) bs.level2.onTimePoints = 4;
    if (bs.level2.latePoints === undefined) bs.level2.latePoints = 0;
    if (bs.level2.limitDays === undefined) bs.level2.limitDays = 20;
    
    const pb = parsed.performanceBehaviors || {
      positive: [
        { name: 'Derse Katılım', point: 1, icon: '🌟' },
        { name: 'Arkadaşlık / Yardımlaşma', point: 2, icon: '🤝' },
        { name: 'Temiz ve Düzenli', point: 1, icon: '🧼' },
        { name: 'Kitap Okuma', point: 2, icon: '📚' },
        { name: 'Ödevini Tam Yapma', point: 1, icon: '✅' },
        { name: 'Görev Bilinci / Sorumluluk', point: 2, icon: '🎯' },
        { name: 'Örnek Davranış', point: 3, icon: '🏆' }
      ],
      development: [
        { name: 'Sınıf Düzenini Bozma', point: -1, icon: '📣' },
        { name: 'Derse Geç Kalma', point: -1, icon: '⏰' },
        { name: 'Malzemelerini Getirmeme', point: -1, icon: '🎒' },
        { name: 'Ödevini Yapmama', point: -1, icon: '❌' },
        { name: 'Arkadaşlarına Saygısızlık', point: -2, icon: '⚠️' },
        { name: 'Hazırlıksız Gelme', point: -1, icon: '📝' }
      ]
    };

    if (pb.positive) {
      pb.positive.forEach(b => {
        if (b.name === 'Kitap Okuma Öncüsü') {
          b.name = 'Kitap Okuma';
        }
      });
      pb.positive = pb.positive.filter(b => b.name !== 'Kitap Aferinleri');
    }

    const loaded = {
      _updatedAt: parsed._updatedAt || 0,
      _revision: parsed._revision || 0,
      _deletedIds: Array.isArray(parsed._deletedIds) ? parsed._deletedIds : [],
      _examCompetitionRankingFixed_v1077: parsed._examCompetitionRankingFixed_v1077 || false,
      _weekIdNormalized_v1080: parsed._weekIdNormalized_v1080 || false,
      educationLevel: parsed.educationLevel || 'middle',
      students: parsed.students || [],
      homeworks: parsed.homeworks || [],
      books: {
        library: (parsed.books && parsed.books.library) || [],
        transactions: (parsed.books && parsed.books.transactions) || []
      },
      performance: parsed.performance || [],
      weeklyEvaluations: parsed.weeklyEvaluations || [],
      tasks: parsed.tasks || [],
      taskTestTemplates: Array.isArray(parsed.taskTestTemplates) ? parsed.taskTestTemplates : [],
      deletedTaskIds: Array.isArray(parsed.deletedTaskIds) ? parsed.deletedTaskIds : [],
      notebooks: parsed.notebooks || [],
      homeworkSettings: hs,
      weeklyExamSettings: wes,
      bookSettings: bs,
      performanceBehaviors: pb,
      dutyRoster: parsed.dutyRoster || null,
      plans: parsed.plans || [],
      documents: parsed.documents || [],
      documentCategories: parsed.documentCategories || [],
      definedLessons: parsed.definedLessons || null,
      scheduleTimes: parsed.scheduleTimes || null,
      scheduleGrid: parsed.scheduleGrid || {},
      examAnalysisExams: parsed.examAnalysisExams || [],
      examAnalysisGrades: parsed.examAnalysisGrades || [],
      appLock: parsed.appLock || { enabled: false, passwordHash: null, breakModeEnabled: false },
      attendance: parsed.attendance || {},
      reports: parsed.reports || [],
      seatingPlans: parsed.seatingPlans || {},
      contributions: parsed.contributions || [],
      classLeaders: parsed.classLeaders || {},
      whatsappGroupLink: parsed.whatsappGroupLink || '',
      agendaShortcuts: Array.isArray(parsed.agendaShortcuts) ? parsed.agendaShortcuts : [],
      agendaNotes: Array.isArray(parsed.agendaNotes) ? parsed.agendaNotes : []
    };

    // Sınav ve performans hafta kodlarını ('W6', 'W4' vb.) standart ISO hafta formatına ('2026-W43' vb.) dönüştür
    if (Array.isArray(loaded.weeklyEvaluations)) {
      loaded.weeklyEvaluations.forEach(e => {
        if (e && e.weekId && typeof normalizeWeekId === 'function') {
          e.weekId = normalizeWeekId(e.weekId);
        }
      });
    }
    if (Array.isArray(loaded.performance)) {
      loaded.performance.forEach(p => {
        if (p && p.weekId && typeof normalizeWeekId === 'function') {
          p.weekId = normalizeWeekId(p.weekId);
        }
      });
    }

    // Görev kayıtlarını performans tablosuna bağlama (taskId senkronizasyonu)
    if (loaded.tasks && loaded.performance) {
      loaded.tasks.forEach(t => {
        if (t.performanceId) {
          const perf = loaded.performance.find(p => p.id === t.performanceId);
          if (perf && !perf.taskId) {
            perf.taskId = t.id;
          }
        } else if (t.status === 'completed' && t.studentId) {
          const perf = loaded.performance.find(p =>
            p.studentId === t.studentId &&
            p.reason &&
            (p.reason === `"${t.description}" Görevi Teslim Edildi` || p.reason.includes(t.description))
          );
          if (perf) {
            t.performanceId = perf.id;
            perf.taskId = t.id;
          }
        }
      });
    }

    // İade kaydı bulunmayan yetim 'Kitap Okuma Tamamlandı' kayıtlarını temizleme
    if (loaded.books && loaded.books.transactions && loaded.performance) {
      const studentsWithReturnedBooks = new Set(
        loaded.books.transactions
          .filter(t => t.status === 'returned')
          .map(t => t.studentId)
      );

      loaded.performance = loaded.performance.filter(p => {
        if (p.reason && p.reason.startsWith('Kitap Okuma Tamamlandı:')) {
          if (!studentsWithReturnedBooks.has(p.studentId)) {
            return false;
          }
          const titleMatch = p.reason.match(/Kitap Okuma Tamamlandı:\s*([^(\n\r]+)/);
          if (titleMatch) {
            const title = titleMatch[1].trim();
            const hasMatchingTx = loaded.books.transactions.some(t => {
              if (t.studentId !== p.studentId || t.status !== 'returned') return false;
              const b = (loaded.books.library || []).find(bk => bk.id === t.bookId);
              return b && b.title.trim().toLowerCase() === title.toLowerCase();
            });
            if (!hasMatchingTx) {
              return false;
            }
          }
        }
        return true;
      });
    }

    if (reconcileHomeworkStateObject(loaded) && allowStorageWrite) {
      try {
        parsed.homeworks = loaded.homeworks;
        parsed.performance = loaded.performance;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      } catch (hwSyncErr) {}
    }

    if (loaded.plans && Array.isArray(loaded.plans)) {
      let plansModified = false;
      loaded.plans.forEach(plan => {
        if (typeof window.normalizePlanSchedule === 'function') {
          if (window.normalizePlanSchedule(plan)) plansModified = true;
        }
      });
      if (plansModified && allowStorageWrite) {
        try {
          parsed.plans = loaded.plans;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        } catch (planSaveErr) {}
      }
    }

    return loaded;
  }

  loadState(unfiltered = false, forceFromStorage = false) {
    // KRİTİK ÇÖZÜM: Bellekte (this.state) canlı veri varken ASLA 250ms gecikmeli/5MB kotalı localStorage'dan eski/fotoğrafsız veriyi geri okuma!
    if (this.state && !forceFromStorage) {
      if (Array.isArray(this.state.rawStudents)) {
        restoreStudentPhotosToList(this.state.rawStudents);
      }
      return unfiltered ? this.state : wrapState(this.state, false);
    }

    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        const normalized = this._normalizeRawStateObject(parsed, true);
        if (normalized) {
          return wrapState(normalized, unfiltered);
        }
      }
    } catch (e) {
      console.error("Veri yüklenirken hata oluştu:", e);
    }
    const hasRealDataEver = localStorage.getItem('sinif_asistani_has_real_data') === 'true';
    if (hasRealDataEver && this.state && (this.state.rawStudents?.length > 0 || this.state.students?.length > 0)) {
      console.warn("loadState: LocalStorage boş veya okunamadı, ancak bellekteki gerçek veriler korunuyor.");
      return wrapState(this.state, unfiltered);
    }
    return wrapState(JSON.parse(JSON.stringify(DEFAULT_STATE)), unfiltered);
  }

  flushPendingSave() {
    if (this._saveTimeout) {
      clearTimeout(this._saveTimeout);
      this._saveTimeout = null;
      this.saveState(this._pendingSaveReason || 'Kapanış Kaydı', true);
    }
  }

  saveState(reason = 'Kayıt güncellendi', immediate = false) {
    if (this._saveLock) return false;

    // SaveGuard: Açılışta henüz masaüstü sabit diskinden veya IndexedDB'den veriler tam hydrate edilmediyse,
    // diskteki sağlam fotoğraflı verinin üzerine henüz yüklenmemiş eksik veriyi yazmayı engelle ve kuyruğa al!
    if (!this._isHydrated && typeof window !== 'undefined' && window.__TAURI__) {
      console.log(`[SaveGuard] Açılış senkronizasyonu bekleniyor, kayıt güvenle kuyruğa alındı: ${reason}`);
      if (this._hydrationPromise) {
        this._hydrationPromise.then(() => {
          this.saveState(reason, immediate);
        });
      }
      return true;
    }

    if (this.state) {
      this.state._updatedAt = Date.now();
      this.state._revision = (Number(this.state._revision || 0) + 1);
      if (Array.isArray(this.state.rawStudents)) {
        restoreStudentPhotosToList(this.state.rawStudents);
        cacheStudentPhotosFromList(this.state.rawStudents);
      }
    }

    // 0. Arayüz abonelerini anında bilgilendir (0ms - UI thread asla kilitlenmez ve loadState() anında güncel this.state'i döner)
    this.notify();

    if (this._saveTimeout) {
      clearTimeout(this._saveTimeout);
      this._saveTimeout = null;
    }

    const performDiskWrite = () => {
      this._saveTimeout = null;
      this._pendingSaveReason = null;
      try {
        if (!this.state) return;

        // 1. Doğrudan this.state.documents üzerindeki ağır ikili dosyaları temizle (IndexedDB'de saklanır)
        if (this.state.documents && Array.isArray(this.state.documents)) {
          this.state.documents.forEach(d => {
            if (d.content || d.htmlContent) {
              delete d.content;
              delete d.htmlContent;
            }
          });
        }

        // Öğrenci fotoğraflarının tam listesini hazırla ve bellek önbelleğinden eksik varsa tamamla
        const fullStudents = Array.isArray(this.state.rawStudents)
          ? this.state.rawStudents
          : (Array.isArray(this.state.students) ? this.state.students : []);
        restoreStudentPhotosToList(fullStudents);
        cacheStudentPhotosFromList(fullStudents);

        const toSave = {
          ...this.state,
          students: fullStudents,
          _updatedAt: this.state._updatedAt || Date.now(),
          _revision: this.state._revision || 1
        };
        delete toSave.rawStudents;

        if (toSave.documents && Array.isArray(toSave.documents)) {
          toSave.documents = toSave.documents.map(d => {
            if (d.content || d.htmlContent) {
              const { content, htmlContent, ...rest } = d;
              return rest;
            }
            return d;
          });
        }

        // Optik form taranması sonucu oluşabilecek ağır PDF/JPEG görsellerini temizle
        if (this.state.weeklyEvaluations && Array.isArray(this.state.weeklyEvaluations)) {
          this.state.weeklyEvaluations.forEach(we => {
            if (we && we.studentResults && typeof we.studentResults === 'object') {
              for (const sId in we.studentResults) {
                const sr = we.studentResults[sId];
                if (sr) {
                  if (sr.pdfDataUrl) delete sr.pdfDataUrl;
                  if (sr.thumbUrl && typeof sr.thumbUrl === 'string' && sr.thumbUrl.length > 25000) {
                    sr.thumbUrl = '';
                  }
                }
              }
            }
          });
        }

        if (toSave.weeklyEvaluations && Array.isArray(toSave.weeklyEvaluations)) {
          toSave.weeklyEvaluations = toSave.weeklyEvaluations.map(we => {
            if (we.studentResults && typeof we.studentResults === 'object') {
              const cleanedSR = {};
              for (const sId in we.studentResults) {
                const sr = we.studentResults[sId];
                if (sr) {
                  const { pdfDataUrl, ...restSr } = sr;
                  if (restSr.thumbUrl && typeof restSr.thumbUrl === 'string' && restSr.thumbUrl.length > 25000) {
                    restSr.thumbUrl = '';
                  }
                  cleanedSR[sId] = restSr;
                }
              }
              return { ...we, studentResults: cleanedSR };
            }
            return we;
          });
        }

        // Kullanıcının gerçek veritabanı olduğunu işaretle (ASLA otomatik demoya dönmeyi engeller)
        const hasRealData = (Array.isArray(toSave.students) && toSave.students.some(s => !isDemoStudent(s))) || 
                            (toSave.books && toSave.books.library && toSave.books.library.length > 0);
        if (hasRealData) {
          try {
            localStorage.setItem('sinif_asistani_has_real_data', 'true');
          } catch (e) {}
        }

        const jsonString = JSON.stringify(toSave);

        // 2. Birincil Kalıcı Depolama: IndexedDB (Kotası yüzlerce MB'tır + Öğrenci Fotoğrafları Özel Deposu + 2 Saatlik Dilim Yedekleri)
        if (typeof window !== 'undefined' && window.indexedDB && typeof saveStateToIndexedDB === 'function') {
          saveStateToIndexedDB(toSave, reason).catch(err => {
            console.warn('[IndexedDB] Kayıt uyarısı:', err);
          });
        }

        // 3. Masaüstü Yerel Disk Dosyası (Tauri Native File - Atomik yazım, sıfır kota limiti, 2 saatlik dilim yedekleri)
        if (typeof syncDesktopNativeData === 'function') {
          syncDesktopNativeData(jsonString, immediate);
        }

        // 4. Taşınabilir Flash Bellek Senkronizasyonu (varsa)
        if (typeof window.syncPortableDataToFlash === 'function') {
          window.syncPortableDataToFlash();
        }

        // 5. LocalStorage Senkron Önbellek Kaydı (Sadece önbellek; 5MB sınırına takılsa dahi fotoğraflar bellekte, IndexedDB'de ve Tauri diskte tam kalır)
        try {
          localStorage.setItem(STORAGE_KEY, jsonString);
        } catch (storageErr) {
          if (storageErr && (storageErr.name === 'QuotaExceededError' || storageErr.code === 22 || storageErr.number === -2147024882)) {
            try {
              const lightweight = { ...toSave };
              if (Array.isArray(lightweight.students)) {
                lightweight.students = lightweight.students.map(s => {
                  if (s.photo && typeof s.photo === 'string' && s.photo.length > 300) {
                    const { photo, ...rest } = s;
                    return rest;
                  }
                  return s;
                });
              }
              localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
            } catch (lightErr) {
              try {
                // Hâlâ 5MB üstündeyse yıllık plan içeriklerini sadece localStorage kopyasından hafiflet
                const ultraLight = {
                  ...toSave,
                  students: (toSave.students || []).map(({ photo, ...rest }) => rest),
                  plans: []
                };
                localStorage.setItem(STORAGE_KEY, JSON.stringify(ultraLight));
              } catch (ultraErr) {
                console.warn("saveState: LocalStorage 5MB sınırı dolu; verileriniz Masaüstü Disk ve IndexedDB'de %100 güvendedir.");
              }
            }
          } else {
            console.error("saveState depolama hatası:", storageErr);
          }
        }
      } catch (e) {
        console.error("Veri kaydedilirken hata oluştu:", e);
      }
    };

    if (immediate) {
      performDiskWrite();
    } else {
      this._pendingSaveReason = reason;
      this._saveTimeout = setTimeout(performDiskWrite, 180);
    }
    return true;
  }

  // Veritabanını Hafiflet, Yetim Kayıtları Temizle ve Hızlandır
  compactAndOptimizeDatabase() {
    try {
      const beforeStr = JSON.stringify(this.state);
      const beforeBytes = beforeStr.length;
      let removedPerf = 0;
      let removedThumbs = 0;
      let removedHwStatuses = 0;

      const validStudentIds = new Set((this.state.students || []).map(s => String(s.id)));

      // 1. Yetim / Mükerrer Performans Kayıtlarını Temizle
      if (Array.isArray(this.state.performance)) {
        const seenPerfKeys = new Set();
        const validPerfs = [];
        this.state.performance.forEach(p => {
          if (!p) return;
          const sId = String(p.studentId || '');
          if (!validStudentIds.has(sId)) {
            removedPerf++;
            return; // Yetim kayıt (öğrenci silinmiş)
          }
          const pKey = `${p.id || ''}_${sId}_${p.date || ''}_${p.reason || ''}_${p.point || 0}`;
          if (seenPerfKeys.has(pKey)) {
            removedPerf++;
            return; // Mükerrer kayıt
          }
          seenPerfKeys.add(pKey);
          validPerfs.push(p);
        });
        this.state.performance = validPerfs;
      }

      // 2. Optik Sınavlardaki Ağır Görsel ve Geçici Verileri Temizle
      if (Array.isArray(this.state.weeklyEvaluations)) {
        this.state.weeklyEvaluations.forEach(we => {
          if (we && we.studentResults && typeof we.studentResults === 'object') {
            for (const sId in we.studentResults) {
              const sr = we.studentResults[sId];
              if (sr) {
                if (sr.pdfDataUrl) { delete sr.pdfDataUrl; removedThumbs++; }
                if (sr.thumbUrl) { sr.thumbUrl = ''; removedThumbs++; }
              }
            }
          }
        });
      }

      // 3. Ödevlerdeki Silinmiş Öğrenci Durumlarını Temizle
      if (Array.isArray(this.state.homeworks)) {
        this.state.homeworks.forEach(hw => {
          if (hw && hw.status && typeof hw.status === 'object') {
            for (const sId in hw.status) {
              if (!validStudentIds.has(String(sId))) {
                delete hw.status[sId];
                removedHwStatuses++;
              }
            }
          }
        });
      }

      // 4. Kitaplık İşlemlerini Temizle
      if (this.state.books && Array.isArray(this.state.books.transactions)) {
        const validBookIds = new Set((this.state.books.library || []).map(b => String(b.id)));
        this.state.books.transactions = this.state.books.transactions.filter(t => {
          return validStudentIds.has(String(t.studentId)) && validBookIds.has(String(t.bookId));
        });
      }

      // 5. Değişiklikleri hemen diske yaz (immediate = true)
      this.saveState('Veritabanı Optimize Edildi', true);

      const afterStr = JSON.stringify(this.state);
      const afterBytes = afterStr.length;
      const savedBytes = Math.max(0, beforeBytes - afterBytes);
      const savedRatio = beforeBytes > 0 ? Math.round((savedBytes / beforeBytes) * 100) : 0;

      return {
        success: true,
        beforeKB: (beforeBytes / 1024).toFixed(1),
        afterKB: (afterBytes / 1024).toFixed(1),
        savedKB: (savedBytes / 1024).toFixed(1),
        savedRatio,
        removedPerf,
        removedThumbs,
        removedHwStatuses
      };
    } catch (e) {
      console.error("Optimize hatası:", e);
      return { success: false, error: e.message };
    }
  }

  recoverFromQuotaExceeded() {
    try {
      console.warn("--- ACİL DURUM DEPOLAMA BİLGİLENDİRMESİ ---");
      // Ana veritabanı IndexedDB ve Tauri dosyasında güvenle saklanmaktadır.
      if (typeof window !== 'undefined' && window.indexedDB && typeof saveStateToIndexedDB === 'function') {
        saveStateToIndexedDB(this.state, 'Acil Durum Kurtarma').catch(() => {});
      }
    } catch (err) {
      console.error("recoverFromQuotaExceeded:", err);
    }
  }

  subscribe(callback) {
    this.subscribers.push(callback);
    // Kayıt anında mevcut durumu da ilet
    callback(this.state);
    return () => {
      this.subscribers = this.subscribers.filter(sub => sub !== callback);
    };
  }

  notify() {
    this.subscribers.forEach(callback => callback(this.state));
  }

  // YEDEKLEME VE GERİ YÜKLEME
  exportData() {
    const exportPayload = {
      ...this.state,
      _sinif_asistani_gemini_api_key: localStorage.getItem('sinif_asistani_gemini_api_key') || ''
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    const dateStr = formatLocalDate();
    downloadAnchor.setAttribute("download", `sinif_asistani_yedek_${dateStr}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }

  importData(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed && typeof parsed === 'object') {
        if (parsed._sinif_asistani_gemini_api_key) {
          try {
            localStorage.setItem('sinif_asistani_gemini_api_key', parsed._sinif_asistani_gemini_api_key);
          } catch (e) {}
        }
        const normalized = this._normalizeRawStateObject(parsed, false);
        if (!normalized) return false;
        normalized._updatedAt = Date.now();
        normalized._revision = (Number(this.state?._revision || 0) + 1);
        this.state = wrapState(normalized, true);
        restoreStudentPhotosToList(this.state.rawStudents);
        cacheStudentPhotosFromList(this.state.rawStudents);
        this.saveState('Yedek dosyası yüklendi', true);
        this.notify();
        if (typeof document !== 'undefined') {
          document.dispatchEvent(new CustomEvent('stateChanged'));
        }
        if (typeof window.syncPortableDataToFlash === 'function') {
          window.syncPortableDataToFlash();
        }
        return true;
      }
    } catch (e) {
      console.error("Yedek yükleme hatası:", e);
    }
    return false;
  }

  setEducationLevel(level) {
    if (level === 'primary' || level === 'middle') {
      this.state.educationLevel = level;
      this.saveState();
      return true;
    }
    return false;
  }

  resetState() {
    const theme = localStorage.getItem('theme');
    localStorage.clear();
    if (theme) {
      localStorage.setItem('theme', theme);
    }
    _studentPhotoMemoryCache.clear();
    this.state = wrapState(JSON.parse(JSON.stringify(DEFAULT_STATE)), true);
  }

  // ÖĞRENCİ İŞLEMLERİ
  getStudents(unfiltered = false) {
    if (this.state && Array.isArray(this.state.rawStudents)) {
      restoreStudentPhotosToList(this.state.rawStudents);
    }
    if (unfiltered) {
      return (this.state && (this.state.rawStudents || this.state.students)) || [];
    }
    const state = this.loadState();
    return (state && state.students) ? state.students : ((this.state && this.state.students) || []);
  }

  getBranches() {
    const students = this.getStudents(true);
    const set = new Set();
    students.forEach(s => {
      const isMiddle = s.schoolLevel === 'middle' || (s.schoolLevel !== 'primary' && s.branch && s.branch.trim().length > 0);
      if (isMiddle && s.branch && s.branch.trim()) {
        set.add(s.branch.trim());
      }
    });
    if (set.size === 0) {
      ['5/A', '5/B', '6/A', '6/B', '7/A', '7/B', '8/A', '8/B'].forEach(b => set.add(b));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }

  getStudentById(studentId) {
    if (!studentId && studentId !== 0) return null;
    const students = this.getStudents(true);
    return students.find(s => String(s.id) === String(studentId)) || null;
  }

  addStudent(studentData) {
    // Demo limit kontrolü
    if (window.LicenseConfig && window.LicenseConfig.isDemo) {
      if (typeof removeDemoStudentsIfOnlyDemoExist === 'function') {
        removeDemoStudentsIfOnlyDemoExist();
      }
      if (this.state.students.length >= window.LicenseConfig.studentLimit) {
        if (window.showToast) {
          window.showToast(`Demo sürümünde en fazla ${window.LicenseConfig.studentLimit} öğrenci ekleyebilirsiniz!`, 'danger');
        } else {
          alert(`Demo sürümünde en fazla ${window.LicenseConfig.studentLimit} öğrenci ekleyebilirsiniz!`);
        }
        return null;
      }
    }
    const student = {
      id: 'std_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      name: studentData.name,
      surname: studentData.surname,
      number: studentData.number,
      gender: studentData.gender || 'unspecified',
      parentPhone: studentData.parentPhone || '',
      notes: studentData.notes || '',
      branch: studentData.branch || '',
      schoolLevel: studentData.schoolLevel || this.state.educationLevel,
      photo: studentData.photo || null,
      createdAt: new Date().toISOString()
    };
    this.state.students.push(student);
    cacheStudentPhotosFromList([student]);
    saveStudentPhotosToIndexedDB([student]).catch(() => {});
    this.saveState(`Öğrenci eklendi: ${student.name || ''}`);
    return student;
  }

  updateStudent(id, studentData) {
    const index = this.state.students.findIndex(s => String(s.id) === String(id));
    if (index !== -1) {
      const existing = this.state.students[index];
      const nextPhoto = (studentData.photo && typeof studentData.photo === 'string' && studentData.photo.length > 50)
        ? studentData.photo
        : (studentData.clearPhoto ? null : (existing.photo || _studentPhotoMemoryCache.get(String(id)) || null));

      this.state.students[index] = {
        ...existing,
        ...studentData,
        photo: nextPhoto
      };
      if (nextPhoto) {
        cacheStudentPhotosFromList([this.state.students[index]]);
        saveStudentPhotosToIndexedDB([this.state.students[index]]).catch(() => {});
      } else if (studentData.clearPhoto) {
        _studentPhotoMemoryCache.delete(String(id));
      }
      this.saveState(`Öğrenci güncellendi: ${this.state.students[index].name || ''}`);
      return true;
    }
    return false;
  }

  deleteStudent(id) {
    const idStr = String(id);
    this._recordDeletedId(idStr);
    _studentPhotoMemoryCache.delete(idStr);
    // Öğrenciyi sil
    this.state.students = this.state.students.filter(s => String(s.id) !== idStr);
    // Öğrenciye ait performans kayıtlarını sil
    this.state.performance = this.state.performance.filter(p => String(p.studentId) !== idStr);
    // Kitap transactions güncelle
    this.state.books.transactions = this.state.books.transactions.filter(t => String(t.studentId) !== idStr);
    // Ödevlerden bu öğrenciyi sil
    this.state.homeworks.forEach(hw => {
      if (hw.status) {
        delete hw.status[id];
        delete hw.status[idStr];
      }
    });
    // Görevlerden bu öğrenciyi sil
    if (this.state.tasks) {
      this.state.tasks = this.state.tasks.filter(t => String(t.studentId) !== idStr);
    }
    // Yoklamalardan bu öğrenciyi sil
    if (this.state.attendance) {
      for (const date in this.state.attendance) {
        if (Array.isArray(this.state.attendance[date])) {
          this.state.attendance[date] = this.state.attendance[date].filter(sid => String(sid) !== idStr);
        }
      }
    }
    // Katkı ve tedarik takiplerinden bu öğrenciyi sil
    if (this.state.contributions) {
      this.state.contributions.forEach(c => {
        if (c.records) {
          delete c.records[id];
          delete c.records[idStr];
        }
      });
    }
    this.saveState();
  }

  // YOKLAMA İŞLEMLERİ
  toggleAttendance(studentId, date = window.formatLocalDate()) {
    if (!this.state.attendance) {
      this.state.attendance = {};
    }
    if (!this.state.attendance[date]) {
      this.state.attendance[date] = [];
    }
    const index = this.state.attendance[date].indexOf(studentId);
    if (index === -1) {
      this.state.attendance[date].push(studentId);
    } else {
      this.state.attendance[date].splice(index, 1);
    }
    this.saveState();
  }

  isStudentAbsent(studentId, date = window.formatLocalDate()) {
    if (!this.state.attendance || !this.state.attendance[date]) return false;
    return this.state.attendance[date].includes(studentId);
  }

  getStudentAbsenceCount(studentId, startDateStr, endDateStr) {
    if (!this.state.attendance) return 0;
    let count = 0;
    for (const date in this.state.attendance) {
      if (date >= startDateStr && date <= endDateStr) {
        if (Array.isArray(this.state.attendance[date]) && this.state.attendance[date].includes(studentId)) {
          count++;
        }
      }
    }
    return count;
  }

  // PERFORMANS İŞLEMLERİ
  addPerformance(studentId, type, point, reason, weekId, extraData = {}) {
    const safePoint = parseInt(point, 10);
    const record = {
      id: 'perf_' + Date.now() + Math.random().toString(36).substr(2, 5),
      studentId,
      type: type || (safePoint < 0 ? 'development' : 'positive'), // 'positive' veya 'development'
      point: Number.isFinite(safePoint) ? safePoint : 0,
      reason: reason || 'Değerlendirme',
      date: new Date().toISOString(),
      weekId: weekId || (this.getSelectedWeek ? this.getSelectedWeek() : (window.getISOWeek ? window.getISOWeek() : 'week_1')),
      ...extraData
    };
    this.state.performance.push(record);
    this.saveState(`Puan eklendi: ${reason}`);
    return record;
  }

  addScore(studentId, point, reason = 'Değerlendirme', weekId = null) {
    const pts = parseInt(point, 10) || 0;
    const type = pts >= 0 ? 'positive' : 'development';
    const activeWeek = weekId || (this.getSelectedWeek ? this.getSelectedWeek() : (window.getISOWeek ? window.getISOWeek() : ''));
    return this.addPerformance(studentId, type, pts, reason, activeWeek);
  }

  addBatchPerformance(records) {
    if (!Array.isArray(records) || records.length === 0) return [];
    if (!this.state.performance) this.state.performance = [];
    const added = [];
    const nowIso = new Date().toISOString();
    const activeWeek = (this.getSelectedWeek ? this.getSelectedWeek() : (window.getISOWeek ? window.getISOWeek() : 'week_1'));

    records.forEach(r => {
      const record = {
        id: 'perf_' + Date.now() + Math.random().toString(36).substr(2, 5),
        studentId: r.studentId,
        type: r.type,
        point: parseInt(r.point),
        reason: r.reason,
        date: r.date || nowIso,
        weekId: r.weekId || activeWeek,
        ...(r.extraData || {})
      };
      this.state.performance.push(record);
      added.push(record);
    });

    this.saveState(`Toplu puan eklendi (${added.length} Öğrenci)`);
    return added;
  }

  deletePerformance(id) {
    this._recordDeletedId(id);
    this.state.performance = this.state.performance.filter(p => String(p.id) !== String(id));
    if (this.state.tasks) {
      const linkedTask = this.state.tasks.find(t => String(t.performanceId) === String(id));
      if (linkedTask) {
        linkedTask.status = 'active';
        linkedTask.completedDate = null;
        linkedTask.performanceId = null;
      }
    }
    this.saveState();
  }

  getStudentScore(studentId) {
    return this.state.performance
      .filter(p => p.studentId === studentId)
      .reduce((sum, p) => sum + p.point, 0);
  }

  getStudentWeeklyScore(studentId, weekId) {
    if (!weekId) weekId = (this.getSelectedWeek ? this.getSelectedWeek() : (window.getISOWeek ? window.getISOWeek() : ''));
    const targetWeekNorm = typeof normalizeWeekId === 'function' ? normalizeWeekId(weekId) : weekId;
    return this.state.performance
      .filter(p => {
        if (String(p.studentId) !== String(studentId)) return false;
        if (p.homeworkId) {
          if (!this.state.homeworks) return false;
          const hw = this.state.homeworks.find(h => h.id === p.homeworkId);
          if (!hw) return false;
          const hwWeekNorm = hw.dueDate ? (typeof normalizeWeekId === 'function' ? normalizeWeekId(window.getISOWeek(hw.dueDate)) : window.getISOWeek(hw.dueDate)) : '';
          return hwWeekNorm === targetWeekNorm;
        }
        if (p.taskId && this.state.tasks) {
          const task = this.state.tasks.find(t => t.id === p.taskId || t.performanceId === p.id);
          if (task && task.completedDate) {
            const taskWeekNorm = typeof normalizeWeekId === 'function' ? normalizeWeekId(window.getISOWeek(task.completedDate)) : window.getISOWeek(task.completedDate);
            return taskWeekNorm === targetWeekNorm;
          }
          if (task && task.dueDate) {
            const taskWeekNorm = typeof normalizeWeekId === 'function' ? normalizeWeekId(window.getISOWeek(task.dueDate)) : window.getISOWeek(task.dueDate);
            return taskWeekNorm === targetWeekNorm;
          }
        }
        if (p.weekId) {
          const pWeekNorm = typeof normalizeWeekId === 'function' ? normalizeWeekId(p.weekId) : p.weekId;
          if (pWeekNorm && targetWeekNorm && pWeekNorm === targetWeekNorm) return true;
          if (p.weekId === weekId) return true;
        }
        if (this.state.tasks) {
          const linkedTask = this.state.tasks.find(t => t.performanceId === p.id);
          if (linkedTask && linkedTask.completedDate) {
            const linkedWeekNorm = typeof normalizeWeekId === 'function' ? normalizeWeekId(window.getISOWeek(linkedTask.completedDate)) : window.getISOWeek(linkedTask.completedDate);
            return linkedWeekNorm === targetWeekNorm;
          }
        }
        const pDateWeekNorm = p.date ? (typeof normalizeWeekId === 'function' ? normalizeWeekId(window.getISOWeek(p.date)) : window.getISOWeek(p.date)) : '';
        return pDateWeekNorm === targetWeekNorm;
      })
      .reduce((sum, p) => sum + p.point, 0);
  }

  getStudentMonthlyScore(studentId, monthStr) {
    if (!monthStr) {
      const now = new Date();
      monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
    return this.state.performance
      .filter(p => {
        if (String(p.studentId) !== String(studentId)) return false;
        let rMonth = '';
        if (p.homeworkId) {
          if (!this.state.homeworks) return false;
          const hw = this.state.homeworks.find(h => h.id === p.homeworkId);
          if (!hw) return false;
          if (hw.dueDate) rMonth = hw.dueDate.substring(0, 7);
          return rMonth === monthStr;
        }
        if (p.taskId && this.state.tasks) {
          const task = this.state.tasks.find(t => t.id === p.taskId || t.performanceId === p.id);
          if (task && task.completedDate) rMonth = task.completedDate.substring(0, 7);
        }
        if (!rMonth && p.weekId) {
          const parts = p.weekId.split('-W');
          if (parts.length === 2) {
            const yr = parseInt(parts[0], 10);
            const wk = parseInt(parts[1], 10);
            const d = window.getDayInWeek ? window.getDayInWeek(yr, wk, 4) : null;
            if (d) rMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          }
        }
        if (!rMonth && this.state.tasks) {
          const linkedTask = this.state.tasks.find(t => t.performanceId === p.id);
          if (linkedTask && linkedTask.completedDate) rMonth = linkedTask.completedDate.substring(0, 7);
        }
        if (!rMonth && p.date) {
          rMonth = p.date.substring(0, 7);
        }
        return rMonth === monthStr;
      })
      .reduce((sum, p) => sum + p.point, 0);
  }


  // ÖDEV İŞLEMLERİ
  recalculateAllHomeworkPoints(shouldSave = false) {
    const changed = reconcileHomeworkStateObject(this.state);
    if (changed && shouldSave) {
      this.saveState('Ödev puanları senkronize edildi');
    }
    return changed;
  }

  reconcileHomeworkPerformance(shouldSave = false) {
    return this.recalculateAllHomeworkPoints(shouldSave);
  }

  addHomework(hwData) {
    const homework = {
      id: 'hw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      title: hwData.title,
      definition: hwData.definition || '',
      tasks: Array.isArray(hwData.tasks) ? hwData.tasks : [],
      description: hwData.description || '',
      dueDate: hwData.dueDate,
      branch: hwData.branch || '',
      status: {}, // Key: studentId, Value: 'completed' (yapıldı), 'incomplete' (eksik), 'missing' (yapılmadı), 'excused' (muaf)
      createdAt: new Date().toISOString()
    };
    this.state.homeworks.push(homework);
    this.saveState();
    return homework;
  }

  updateHomework(id, hwData) {
    const index = this.state.homeworks.findIndex(h => h.id === id);
    if (index !== -1) {
      const existing = this.state.homeworks[index];
      this.state.homeworks[index] = {
        ...existing,
        title: hwData.title,
        definition: hwData.definition !== undefined ? hwData.definition : (existing.definition || ''),
        tasks: hwData.tasks !== undefined ? (Array.isArray(hwData.tasks) ? hwData.tasks : []) : (existing.tasks || []),
        description: hwData.description || '',
        dueDate: hwData.dueDate
      };
      this.recalculateAllHomeworkPoints(false);
      this.saveState();
      return true;
    }
    return false;
  }

  deleteHomework(id) {
    this._recordDeletedId(id);
    this.state.homeworks = this.state.homeworks.filter(h => h.id !== id);
    // Ödeve ait tüm performans kayıtlarını sil
    this.state.performance = this.state.performance.filter(p => p.homeworkId !== id);
    this.recalculateAllHomeworkPoints(false);
    this.saveState();
  }

  // RAPOR İŞLEMLERİ
  addReport(report) {
    if (!this.state.reports) {
      this.state.reports = [];
    }
    this.state.reports.push(report);
    this.saveState();
  }

  deleteReport(id) {
    this._recordDeletedId(id);
    if (this.state.reports) {
      this.state.reports = this.state.reports.filter(r => r.id !== id);
      this.saveState();
    }
  }

  // OTURMA PLANI İŞLEMLERİ
  saveSeatingPlan(branch, planData) {
    if (!this.state.seatingPlans) {
      this.state.seatingPlans = {};
    }
    this.state.seatingPlans[branch] = planData;
    this.saveState();
  }

  clearSeatingPlan(branch) {
    if (this.state.seatingPlans) {
      delete this.state.seatingPlans[branch];
      this.saveState();
    }
  }

  getHomeworkSettings() {
    if (!this.state.homeworkSettings) {
      this.state.homeworkSettings = { completed: 4, incomplete: 2, missing: -4, excused: 0 };
    } else if (this.state.homeworkSettings.excused === undefined) {
      this.state.homeworkSettings.excused = 0;
    }
    return this.state.homeworkSettings;
  }

  getWhatsappGroupLink() {
    return this.state.whatsappGroupLink || '';
  }

  setWhatsappGroupLink(link) {
    this.state.whatsappGroupLink = link || '';
    this.saveState();
  }

  updateHomeworkSettings(settings) {
    this.state.homeworkSettings = {
      completed: settings.completed !== undefined ? parseInt(settings.completed) : 4,
      incomplete: settings.incomplete !== undefined ? parseInt(settings.incomplete) : 2,
      missing: settings.missing !== undefined ? parseInt(settings.missing) : -4,
      excused: settings.excused !== undefined ? parseInt(settings.excused) : 0
    };

    // Mevcut tüm ödev performans kayıtlarının puanlarını yeni ayarlara göre güncelle ve senkronize et
    this.recalculateAllHomeworkPoints(false);
    this.saveState();
  }

  updateHomeworkStatus(homeworkId, studentId, status) {
    const hw = this.state.homeworks.find(h => h.id === homeworkId);
    if (hw) {
      if (!hw.status) hw.status = {};
      if (status === 'none') {
        delete hw.status[studentId];
      } else {
        hw.status[studentId] = status;
      }

      // Önce bu ödev ve öğrenci için var olan performans kaydını sil
      this.state.performance = this.state.performance.filter(
        p => !(p.homeworkId === homeworkId && String(p.studentId) === String(studentId))
      );

      const settings = this.getHomeworkSettings();
      let points = 0;
      let statusLabel = '';
      let shouldAddRecord = false;

      if (status === 'completed') {
        points = settings.completed;
        statusLabel = 'Tam';
        shouldAddRecord = true;
      } else if (status === 'incomplete') {
        points = settings.incomplete;
        statusLabel = 'Yarım';
        shouldAddRecord = true;
      } else if (status === 'missing') {
        points = settings.missing;
        statusLabel = 'Yapılmadı';
        shouldAddRecord = true;
      } else if (status === 'excused') {
        points = settings.excused !== undefined ? settings.excused : 0;
        statusLabel = 'Muaf';
        shouldAddRecord = true;
      }

      if (shouldAddRecord) {
        const type = points >= 0 ? 'positive' : 'development';
        const hwWeekId = (hw.dueDate && typeof getISOWeek === 'function') ? getISOWeek(hw.dueDate) : undefined;
        const record = {
          id: `perf_hw_${homeworkId}_${studentId}`,
          studentId: String(studentId),
          type,
          point: points,
          reason: `"${hw.title}" Ödevi (${statusLabel})`,
          date: new Date().toISOString(),
          weekId: hwWeekId || undefined,
          homeworkId
        };
        this.state.performance.push(record);
      }

      this.saveState();
      return true;
    }
    return false;
  }

  getHomeworkRecord(studentId, dateStr) {
    if (!this.state.homeworks) this.state.homeworks = [];
    const student = this.getStudentById ? this.getStudentById(studentId) : null;
    const branch = student ? student.branch : '';

    const hw = this.state.homeworks.find(h => {
      const matchDate = h.dueDate === dateStr;
      const matchBranch = this.state.educationLevel === 'primary' || !branch || !h.branch || h.branch === branch || h.branch === 'all';
      return matchDate && matchBranch;
    });

    if (hw && hw.status) {
      const stStatus = hw.status[studentId] || hw.status[String(studentId)];
      if (stStatus) {
        return { status: stStatus, homeworkId: hw.id, homework: hw };
      }
    }
    return { status: 'none', homeworkId: hw ? hw.id : null, homework: hw };
  }

  saveHomeworkRecord(studentId, dateStr, status) {
    if (!this.state.homeworks) this.state.homeworks = [];
    const student = this.getStudentById ? this.getStudentById(studentId) : null;
    const branch = student ? student.branch : '';

    let hw = this.state.homeworks.find(h => {
      const matchDate = h.dueDate === dateStr;
      const matchBranch = this.state.educationLevel === 'primary' || !branch || !h.branch || h.branch === branch || h.branch === 'all';
      return matchDate && matchBranch;
    });

    if (!hw) {
      hw = this.addHomework({
        title: `${dateStr} Ödevi`,
        description: 'Günlük ödev kontrolü',
        dueDate: dateStr,
        branch: (this.state.educationLevel === 'middle' && branch) ? branch : ''
      });
    }

    this.updateHomeworkStatus(hw.id, studentId, status);
    return hw;
  }

  // KİTAP TAKİP İŞLEMLERİ
  getBooks(includeDeleted = false) {
    if (!this.state.books) this.state.books = { library: [], transactions: [] };
    if (!this.state.books.library) this.state.books.library = [];
    if (includeDeleted) return this.state.books.library;
    return this.state.books.library.filter(b => !b.isDeleted);
  }

  getBookTransactions() {
    if (!this.state.books) this.state.books = { library: [], transactions: [] };
    if (!this.state.books.transactions) this.state.books.transactions = [];
    return this.state.books.transactions;
  }

  addBook(bookData) {
    // Demo limit kontrolü (sadece aktif kitaplar sayılır)
    if (window.LicenseConfig && window.LicenseConfig.isDemo) {
      const activeBooksCount = (this.state.books.library || []).filter(b => !b.isDeleted).length;
      if (activeBooksCount >= window.LicenseConfig.bookLimit) {
        if (window.showToast) {
          window.showToast(`Demo sürümünde kitaplığa en fazla ${window.LicenseConfig.bookLimit} kitap ekleyebilirsiniz!`, 'danger');
        } else {
          alert(`Demo sürümünde kitaplığa en fazla ${window.LicenseConfig.bookLimit} kitap ekleyebilirsiniz!`);
        }
        return null;
      }
    }
    const book = {
      id: 'book_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      title: bookData.title,
      author: bookData.author || 'Bilinmiyor',
      pages: parseInt(bookData.pages) || 0,
      bookNo: bookData.bookNo || '',
      barcode: bookData.barcode ? String(bookData.barcode).trim() : '',
      level: bookData.level || 'seviye_1',
      createdAt: new Date().toISOString()
    };
    this.state.books.library.push(book);
    this.saveState();
    return book;
  }

  updateBook(id, bookData) {
    const book = this.state.books.library.find(b => b.id === id);
    if (book) {
      if (bookData.title !== undefined) book.title = bookData.title.trim();
      if (bookData.author !== undefined) book.author = bookData.author.trim();
      if (bookData.pages !== undefined) book.pages = parseInt(bookData.pages) || 0;
      if (bookData.bookNo !== undefined) book.bookNo = String(bookData.bookNo).trim();
      if (bookData.barcode !== undefined) book.barcode = String(bookData.barcode).trim();
      if (bookData.level !== undefined) book.level = bookData.level || 'seviye_1';
      this.saveState();
      return book;
    }
    return null;
  }

  deleteBook(id) {
    if (!this.state.books || !this.state.books.library) return;
    const book = this.state.books.library.find(b => b.id === id);
    if (!book) return;

    // Bu kitabı daha önce okumuş (iade etmiş) olan herhangi bir öğrenci var mı?
    const hasReadHistory = (this.state.books.transactions || []).some(t => t.bookId === id && t.status === 'returned');

    // Eğer şu an aktif olarak okuyan öğrenci varsa, aktif okuma kaydını kaldır
    this.state.books.transactions = (this.state.books.transactions || []).filter(t => !(t.bookId === id && t.status === 'reading'));

    if (hasReadHistory) {
      // Daha önce okuyan öğrenci var: Kitabı tamamen silme, arka planda gizle (arşivle)
      // Böylece kitaplıkta görünmez ancak okuyan öğrencilerin geçmişinde, karnesinde ve istatistiklerinde korunur
      book.isDeleted = true;
      book.deletedAt = new Date().toISOString();
    } else {
      // Bu kitabı okuyan hiçbir öğrenci yok: Kitap ve tüm işlem kayıtları tamamen sistemden silinir
      this.state.books.library = this.state.books.library.filter(b => b.id !== id);
      this.state.books.transactions = (this.state.books.transactions || []).filter(t => t.bookId !== id);
    }
    this.saveState();
  }

  deleteBooks(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return;
    if (!this.state.books || !this.state.books.library) return;

    ids.forEach(id => {
      const book = this.state.books.library.find(b => b.id === id);
      if (!book) return;

      const hasReadHistory = (this.state.books.transactions || []).some(t => t.bookId === id && t.status === 'returned');

      // Aktif okuma kaydı varsa kaldır
      this.state.books.transactions = (this.state.books.transactions || []).filter(t => !(t.bookId === id && t.status === 'reading'));

      if (hasReadHistory) {
        book.isDeleted = true;
        book.deletedAt = new Date().toISOString();
      } else {
        this.state.books.library = this.state.books.library.filter(b => b.id !== id);
        this.state.books.transactions = (this.state.books.transactions || []).filter(t => t.bookId !== id);
      }
    });

    this.saveState();
  }

  deleteAllBooks() {
    // Hem aktif hem de arka planda gizli/kullanım dışı kalan tüm kitapları ve tüm hareketleri kalıcı olarak temizler
    this.state.books.library = [];
    this.state.books.transactions = [];
    this.saveState();
  }

  updateBookQuestions(bookId, questions) {
    const book = this.state.books.library.find(b => b.id === bookId);
    if (book) {
      book.questions = questions;
      const ok = this.saveState();
      if (!ok) {
        return { success: false, message: 'Depolama alanı yetersiz olduğu için sorular kaydedilemedi.' };
      }
      return { success: true };
    }
    return { success: false, message: 'Kitap bulunamadı.' };
  }

  borrowBook(studentId, bookId, borrowDate, options = {}) {
    if (!this.state.books) this.state.books = { library: [], transactions: [] };
    if (!Array.isArray(this.state.books.transactions)) this.state.books.transactions = [];

    const effBorrowDate = borrowDate || formatLocalDate();

    // Aynı transactionId zaten varsa tekrar oluşturma
    if (options.transactionId) {
      const existingById = this.state.books.transactions.find(t => t && String(t.id) === String(options.transactionId));
      if (existingById) {
        return { success: true, transaction: existingById };
      }
    }

    // Önce bu kitabın şu an birinde olup olmadığını kontrol edelim
    const openTxs = this.state.books.transactions.filter(
      t => t && String(t.bookId) === String(bookId) && t.status === 'reading'
    );
    if (openTxs.length > 0) {
      if (options.force) {
        // Buluttan gelen yeni ödünç işleminde eski açık kalmış reading kayıtlarını kapat
        openTxs.forEach(t => {
          t.status = 'returned';
          if (!t.returnDate) t.returnDate = effBorrowDate;
        });
      } else {
        return { success: false, message: 'Bu kitap şu anda başka bir öğrencide.' };
      }
    }

    const transaction = {
      id: options.transactionId || ('tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)),
      studentId,
      bookId,
      borrowDate: effBorrowDate,
      returnDate: null,
      status: 'reading' // 'reading' (okuyor), 'returned' (teslim etti)
    };
    this.state.books.transactions.push(transaction);
    this.saveState();

    if (!options.fromCloud && typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.pushLiveBookTransaction === 'function') {
      window.CloudSync.pushLiveBookTransaction('borrow', studentId, bookId, transaction.id, {
        borrowDate: transaction.borrowDate
      });
    }

    return { success: true, transaction };
  }

  returnBook(transactionId, returnDate, options = {}) {
    if (!this.state.books || !Array.isArray(this.state.books.transactions)) return false;
    const tx = this.state.books.transactions.find(t => t && String(t.id) === String(transactionId));
    if (tx) {
      const effReturnDate = returnDate || formatLocalDate();
      tx.returnDate = effReturnDate;
      tx.status = 'returned';

      // Aynı kitap için önceden açık kalmış mükerrer reading kayıtları varsa onları da kapat
      this.state.books.transactions.forEach(other => {
        if (other && String(other.bookId) === String(tx.bookId) && other.status === 'reading') {
          other.status = 'returned';
          if (!other.returnDate) other.returnDate = effReturnDate;
        }
      });

      this.saveState();

      if (!options.fromCloud && typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.pushLiveBookTransaction === 'function') {
        window.CloudSync.pushLiveBookTransaction('return', tx.studentId, tx.bookId, tx.id, {
          returnDate: tx.returnDate,
          borrowDate: tx.borrowDate
        });
      }

      return true;
    }
    return false;
  }

  // Kitap İadesi İçin Performans Puanı Hesapla ve Ekle (Masaüstü ve El Terminali Entegrasyonu)
  awardBookReturnPoints(transactionOrId, returnDate = null, options = {}) {
    if (!this.state.books || !Array.isArray(this.state.books.transactions)) return null;

    let tx = null;
    if (typeof transactionOrId === 'object' && transactionOrId !== null) {
      tx = transactionOrId;
    } else {
      tx = this.state.books.transactions.find(t => String(t.id) === String(transactionOrId));
    }
    if (!tx || !tx.studentId || !tx.bookId) return null;

    const library = (this.state.books && Array.isArray(this.state.books.library)) ? this.state.books.library : [];
    const book = library.find(b => String(b.id) === String(tx.bookId));
    const bookTitle = (book && book.title) || options.bookTitle || 'Kitap';

    // Daha önce bu öğrenciye bu kitap için iade puanı verilmiş mi kontrol et (Mükerrer puanı önle)
    if (!Array.isArray(this.state.performance)) this.state.performance = [];
    const alreadyAwarded = this.state.performance.some(p => {
      if (String(p.studentId) !== String(tx.studentId)) return false;
      const r = (p.reason || '').toLowerCase();
      if (!r.includes('kitap okuma') && !r.includes('kitap teslim')) return false;
      if (p.extraData && p.extraData.transactionId && String(p.extraData.transactionId) === String(tx.id)) return true;
      return bookTitle && r.includes(bookTitle.toLowerCase());
    });

    if (alreadyAwarded) {
      return null;
    }

    const actualReturnDate = returnDate || tx.returnDate || formatLocalDate();
    const borrowDate = tx.borrowDate ? new Date(tx.borrowDate) : new Date(actualReturnDate);
    const retDateObj = new Date(actualReturnDate);
    const diffTime = Math.max(0, retDateObj.getTime() - borrowDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const bookSettings = this.getBookSettings();
    const isLevel2 = (book && book.level === 'seviye_2') || options.isLevel2;
    const lvlSettings = isLevel2 ? (bookSettings.level2 || {}) : (bookSettings.level1 || {});
    const limitDays = lvlSettings.limitDays || (isLevel2 ? 20 : 10);
    const isOnTime = diffDays <= limitDays;
    const points = isOnTime
      ? (lvlSettings.onTimePoints !== undefined ? lvlSettings.onTimePoints : (isLevel2 ? 4 : 2))
      : (lvlSettings.latePoints !== undefined ? lvlSettings.latePoints : 0);

    const levelLabel = isLevel2 ? '2. Seviye' : '1. Seviye';
    const timingLabel = isOnTime ? 'Zamanında' : 'Gecikmeli';
    const reason = `Kitap Okuma Tamamlandı: ${bookTitle}${isOnTime ? '' : ' (Gecikmeli)'}`;

    let targetWeek = options.weekId;
    if (!targetWeek && actualReturnDate && typeof window.getISOWeek === 'function') {
      try {
        targetWeek = window.getISOWeek(actualReturnDate);
      } catch (e) {}
    }
    if (!targetWeek) {
      targetWeek = (this.getSelectedWeek ? this.getSelectedWeek() : (window.getISOWeek ? window.getISOWeek() : 'week_1'));
    }

    const perfRecord = this.addPerformance(
      tx.studentId,
      points >= 0 ? 'positive' : 'development',
      points,
      reason,
      targetWeek,
      {
        transactionId: tx.id,
        bookId: tx.bookId,
        bookTitle: bookTitle,
        isLevel2,
        isOnTime,
        diffDays
      }
    );

    return {
      points,
      levelLabel,
      timingLabel,
      bookTitle,
      record: perfRecord
    };
  }

  // Terminalden iade edilip puanı henüz eklenmemiş kitapları tespit et ve puanlarını otomatik ver
  reconcileMissingBookPoints() {
    if (!this.state.books || !Array.isArray(this.state.books.transactions)) return 0;
    if (!Array.isArray(this.state.performance)) this.state.performance = [];

    const returnedTxs = this.state.books.transactions.filter(t => t.status === 'returned');
    let addedCount = 0;

    returnedTxs.forEach(tx => {
      const library = (this.state.books && Array.isArray(this.state.books.library)) ? this.state.books.library : [];
      const book = library.find(b => String(b.id) === String(tx.bookId));
      const bookTitle = (book && book.title) ? book.title.trim() : '';

      const alreadyAwarded = this.state.performance.some(p => {
        if (String(p.studentId) !== String(tx.studentId)) return false;
        const r = (p.reason || '').toLowerCase();
        if (!r.includes('kitap okuma') && !r.includes('kitap teslim')) return false;
        if (p.extraData && p.extraData.transactionId && String(p.extraData.transactionId) === String(tx.id)) return true;
        if (bookTitle && r.includes(bookTitle.toLowerCase())) return true;
        return false;
      });

      if (!alreadyAwarded) {
        const res = this.awardBookReturnPoints(tx, tx.returnDate || tx.borrowDate, {
          bookTitle: bookTitle || 'Kitap'
        });
        if (res) addedCount++;
      }
    });

    if (addedCount > 0) {
      this.saveState(`${addedCount} adet eksik kitap okuma puanı eşitlendi`);
      if (typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent('stateChanged'));
      }
      if (typeof window.renderDashboard === 'function') window.renderDashboard();
    }
    return addedCount;
  }

  cancelBorrow(transactionId) {
    const tx = (this.state.books.transactions || []).find(t => t.id === transactionId);
    if (tx) {
      const book = (this.state.books.library || []).find(b => b.id === tx.bookId);
      const bookTitle = book ? book.title : '';
      if (tx.studentId && bookTitle && Array.isArray(this.state.performance)) {
        this.state.performance = this.state.performance.filter(p => {
          if (p.studentId === tx.studentId && p.reason && p.reason.includes(`Kitap Okuma Tamamlandı: ${bookTitle}`)) {
            return false;
          }
          return true;
        });
      }
    }
    const initialLength = this.state.books.transactions.length;
    this.state.books.transactions = this.state.books.transactions.filter(t => t.id !== transactionId);
    if (this.state.books.transactions.length < initialLength) {
      this.saveState();
      return true;
    }
    return false;
  }

  // HAFTALIK DEĞERLENDİRME İŞLEMLERİ
  saveWeeklyEvaluation(weekId, examName, examScores, notes) {
    const index = this.state.weeklyEvaluations.findIndex(w => w.weekId === weekId);
    const evaluation = {
      weekId,
      examName,
      examScores, // key: studentId, value: number
      notes,
      updatedAt: new Date().toISOString()
    };

    if (index !== -1) {
      this.state.weeklyEvaluations[index] = evaluation;
    } else {
      this.state.weeklyEvaluations.push(evaluation);
    }

    // Bu haftaya ait eski sınav derece ödüllerini Dojo performans akışından temizle
    this.state.performance = this.state.performance.filter(p => p.weekId === weekId && !p.examId);

    // Yeni derece ödüllerini hesapla ve ekle
    const settings = this.getWeeklyExamSettings();
    const studentScoreList = [];
    const allStudents = Array.isArray(this.state.students) ? this.state.students : [];
    
    for (const stdId in examScores) {
      const val = parseFloat(examScores[stdId]);
      if (!isNaN(val) && val >= 0) {
        let resolvedStudentId = stdId;
        const matched = allStudents.find(s => s && (String(s.id) === String(stdId) || String(s.number) === String(stdId)));
        if (matched) resolvedStudentId = matched.id;
        studentScoreList.push({ studentId: resolvedStudentId, score: val });
      }
    }

    // Skorlara göre büyükten küçüğe sırala
    studentScoreList.sort((a, b) => b.score - a.score);

    // Standart yarışma sıralaması (Competition / 1224 Ranking):
    // Aynı puandakiler aynı dereceyi paylaşır, sonraki derece kişi sayısı kadar atlar (1, 2, 2, 2, 5, 6...)
    let currentRank = 1;
    for (let i = 0; i < studentScoreList.length; i++) {
      if (i > 0) {
        if (studentScoreList[i].score < studentScoreList[i - 1].score) {
          currentRank = i + 1;
        }
      }

      let rewardPoint = 0;
      let reasonLabel = '';

      if (currentRank <= settings.topCount) {
        rewardPoint = settings.rankPoints[currentRank] || 0;
        reasonLabel = `Haftalık Sınav ${currentRank}.liği (${examName || 'İsimsiz Sınav'})`;
      }

      if (rewardPoint > 0) {
        this.state.performance.push({
          id: 'perf_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5) + '_' + i,
          studentId: studentScoreList[i].studentId,
          type: 'positive',
          point: rewardPoint,
          reason: reasonLabel,
          date: new Date().toISOString(),
          weekId: weekId
        });
      }
    }

    this.saveState();
    return evaluation;
  }

  saveExam(examData, silent = false) {
    if (!examData || !examData.id) return null;

    if (!Array.isArray(this.state.weeklyEvaluations)) {
      this.state.weeklyEvaluations = [];
    }

    // Ağır optik form PDF/görsel verilerini temizle (hafızada ve depolamada 5MB kota koruması)
    if (examData.studentResults && typeof examData.studentResults === 'object') {
      for (const sId in examData.studentResults) {
        const sr = examData.studentResults[sId];
        if (sr) {
          if (sr.pdfDataUrl) delete sr.pdfDataUrl;
          if (sr.thumbUrl && typeof sr.thumbUrl === 'string' && sr.thumbUrl.length > 25000) {
            sr.thumbUrl = '';
          }
        }
      }
    }

    if (examData.weekId && typeof normalizeWeekId === 'function') {
      examData.weekId = normalizeWeekId(examData.weekId);
    }

    const index = this.state.weeklyEvaluations.findIndex(e => e && String(e.id) === String(examData.id));
    if (index !== -1) {
      this.state.weeklyEvaluations[index] = examData;
    } else {
      this.state.weeklyEvaluations.push(examData);
    }

    // Bu sınava ait eski derece ödüllerini Dojo performans akışından temizle
    if (Array.isArray(this.state.performance)) {
      this.state.performance = this.state.performance.filter(p => !p || String(p.examId) !== String(examData.id));
    } else {
      this.state.performance = [];
    }

    // Yeni derece ödüllerini hesapla ve ekle
    const settings = this.getWeeklyExamSettings();
    const scoreMap = {};
    const netMap = {};

    if (examData.examScores && typeof examData.examScores === 'object') {
      for (const stdId in examData.examScores) {
        const val = parseFloat(examData.examScores[stdId]);
        if (!isNaN(val) && val >= 0) {
          scoreMap[stdId] = val;
        }
      }
    }

    if (examData.studentResults && typeof examData.studentResults === 'object') {
      for (const stdId in examData.studentResults) {
        const sr = examData.studentResults[stdId];
        if (sr) {
          if (scoreMap[stdId] === undefined && sr.score !== undefined && sr.score !== null && sr.score !== '') {
            const val = parseFloat(sr.score);
            if (!isNaN(val) && val >= 0) scoreMap[stdId] = val;
          }
          if (sr.net !== undefined && sr.net !== null && sr.net !== '') {
            const nVal = parseFloat(sr.net);
            if (!isNaN(nVal)) netMap[stdId] = nVal;
          }
        }
      }
    }

    const allStudents = Array.isArray(this.state.students) ? this.state.students : [];
    if (typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.deduplicateExamResults === 'function') {
      window.CloudSync.deduplicateExamResults(examData, allStudents);
    }

    const dedupScoreByStudent = new Map();
    for (const stdId in scoreMap) {
      let resolvedStudentId = String(stdId);
      const matched = allStudents.find(s => s && (String(s.id) === String(stdId) || String(s.number) === String(stdId)));
      if (matched) resolvedStudentId = String(matched.id);

      const currentScore = scoreMap[stdId];
      const currentNet = netMap[stdId] !== undefined ? netMap[stdId] : 0;
      const prev = dedupScoreByStudent.get(resolvedStudentId);
      if (!prev || currentScore > prev.score) {
        dedupScoreByStudent.set(resolvedStudentId, {
          studentId: resolvedStudentId,
          score: currentScore,
          net: currentNet
        });
      }
    }
    const studentScoreList = Array.from(dedupScoreByStudent.values());

    // Skorlara göre büyükten küçüğe, eşitlikte nete göre sırala
    studentScoreList.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.net !== a.net) return b.net - a.net;
      return 0;
    });

    // Standart yarışma sıralaması (Competition / 1224 Ranking):
    // Aynı puandakiler aynı dereceyi paylaşır, sonraki derece kişi sayısı kadar atlar (1, 2, 2, 2, 5, 6...)
    let currentRank = 1;
    for (let i = 0; i < studentScoreList.length; i++) {
      if (i > 0) {
        if (studentScoreList[i].score < studentScoreList[i - 1].score) {
          currentRank = i + 1;
        }
      }

      let rewardPoint = 0;
      let reasonLabel = '';

      if (currentRank <= settings.topCount) {
        rewardPoint = settings.rankPoints[currentRank] || 0;
        reasonLabel = `"${examData.examName || 'Haftalık Sınav'}" Sınavı ${currentRank}.liği`;
      }

      if (rewardPoint > 0) {
        const normWeek = typeof normalizeWeekId === 'function' ? normalizeWeekId(examData.weekId) : examData.weekId;
        this.state.performance.push({
          id: examData.id
            ? `perf_exam_${examData.id}_${studentScoreList[i].studentId}`
            : ('perf_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5) + '_' + i),
          studentId: studentScoreList[i].studentId,
          type: 'positive',
          point: rewardPoint,
          reason: reasonLabel,
          date: examData.date || examData.updatedAt || new Date().toISOString(),
          weekId: normWeek || examData.weekId,
          examId: examData.id
        });
      }
    }

    if (!silent) {
      this.saveState('Sınav kaydedildi: ' + (examData.examName || examData.id));
      try {
        document.dispatchEvent(new CustomEvent('stateChanged'));
      } catch (_) {}
    }
    return examData;
  }

  deleteExam(examId) {
    if (!examId) return;
    if (!Array.isArray(this.state.weeklyEvaluations)) {
      this.state.weeklyEvaluations = [];
    }
    this.state.weeklyEvaluations = this.state.weeklyEvaluations.filter(e => e && String(e.id) !== String(examId));
    if (!Array.isArray(this.state.deletedExamIds)) {
      this.state.deletedExamIds = [];
    }
    if (!this.state.deletedExamIds.includes(String(examId))) {
      this.state.deletedExamIds.push(String(examId));
    }
    // Bu sınava ait ödülleri Dojo performans akışından da sil
    if (Array.isArray(this.state.performance)) {
      this.state.performance = this.state.performance.filter(p => !p || String(p.examId) !== String(examId));
    }
    this.saveState('Sınav silindi: ' + examId);
  }

  getWeeklyEvaluation(weekId) {
    return this.state.weeklyEvaluations.find(w => w.weekId === weekId) || null;
  }

  getWeeklyExamSettings() {
    if (!this.state.weeklyExamSettings) {
      this.state.weeklyExamSettings = { topCount: 3, rankPoints: { 1: 10, 2: 7, 3: 4 } };
    } else if (this.state.weeklyExamSettings.topCount === undefined) {
      const old = this.state.weeklyExamSettings;
      this.state.weeklyExamSettings = {
        topCount: 3,
        rankPoints: {
          1: old.first !== undefined ? old.first : 10,
          2: old.second !== undefined ? old.second : 7,
          3: old.third !== undefined ? old.third : 4
        }
      };
    }
    return this.state.weeklyExamSettings;
  }

  recalculateAllExamPoints() {
    if (!Array.isArray(this.state.weeklyEvaluations)) return;
    const settings = this.getWeeklyExamSettings();
    if (!Array.isArray(this.state.performance)) {
      this.state.performance = [];
    }

    // 1. Tüm sınavlara ait eski performans ödüllerini temizle
    this.state.performance = this.state.performance.filter(p => {
      if (!p) return false;
      if (p.examId) return false;
      const r = (p.reason || '').toLowerCase();
      if ((r.includes('sınav') || r.includes('değerlendirme')) && (r.includes('.liği') || r.includes('.lığı') || r.includes('derece'))) {
        return false;
      }
      return true;
    });

    const allStudents = Array.isArray(this.state.students) ? this.state.students : [];

    // 2. Her sınav için ödülleri baştan doğru standart yarışma sıralamasıyla (Competition Ranking) hesapla
    this.state.weeklyEvaluations.forEach(exam => {
      if (!exam) return;
      if (exam.weekId && typeof normalizeWeekId === 'function') {
        exam.weekId = normalizeWeekId(exam.weekId);
      }

      const scoreMap = {};
      const netMap = {};

      if (exam.examScores && typeof exam.examScores === 'object') {
        for (const stdId in exam.examScores) {
          const val = parseFloat(exam.examScores[stdId]);
          if (!isNaN(val) && val >= 0) scoreMap[stdId] = val;
        }
      }

      if (exam.studentResults && typeof exam.studentResults === 'object') {
        for (const stdId in exam.studentResults) {
          const sr = exam.studentResults[stdId];
          if (sr) {
            if (scoreMap[stdId] === undefined && sr.score !== undefined && sr.score !== null && sr.score !== '') {
              const val = parseFloat(sr.score);
              if (!isNaN(val) && val >= 0) scoreMap[stdId] = val;
            }
            if (sr.net !== undefined && sr.net !== null && sr.net !== '') {
              const nVal = parseFloat(sr.net);
              if (!isNaN(nVal)) netMap[stdId] = nVal;
            }
          }
        }
      }

      const dedupScoreByStudent = new Map();
      for (const stdId in scoreMap) {
        let resolvedStudentId = String(stdId);
        const matched = allStudents.find(s => s && (String(s.id) === String(stdId) || String(s.number) === String(stdId)));
        if (matched) resolvedStudentId = String(matched.id);

        const currentScore = scoreMap[stdId];
        const currentNet = netMap[stdId] !== undefined ? netMap[stdId] : 0;
        const prev = dedupScoreByStudent.get(resolvedStudentId);
        if (!prev || currentScore > prev.score) {
          dedupScoreByStudent.set(resolvedStudentId, {
            studentId: resolvedStudentId,
            score: currentScore,
            net: currentNet
          });
        }
      }
      const studentScoreList = Array.from(dedupScoreByStudent.values());

      studentScoreList.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.net !== a.net) return b.net - a.net;
        return 0;
      });

      let currentRank = 1;
      for (let i = 0; i < studentScoreList.length; i++) {
        if (i > 0) {
          if (studentScoreList[i].score < studentScoreList[i - 1].score) {
            currentRank = i + 1;
          }
        }

        let rewardPoint = 0;
        let reasonLabel = '';

        if (currentRank <= settings.topCount) {
          rewardPoint = settings.rankPoints[currentRank] || 0;
          reasonLabel = `"${exam.examName || 'Haftalık Sınav'}" Sınavı ${currentRank}.liği`;
        }

        if (rewardPoint > 0) {
          const normWeek = typeof normalizeWeekId === 'function' ? normalizeWeekId(exam.weekId) : exam.weekId;
          this.state.performance.push({
            id: exam.id
              ? `perf_exam_${exam.id}_${studentScoreList[i].studentId}`
              : ('perf_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5) + '_' + i),
            studentId: studentScoreList[i].studentId,
            type: 'positive',
            point: rewardPoint,
            reason: reasonLabel,
            date: exam.date || exam.updatedAt || new Date().toISOString(),
            weekId: normWeek || exam.weekId,
            examId: exam.id || undefined
          });
        }
      }
    });
  }

  updateWeeklyExamSettings(settings) {
    if (!settings) return;
    this.state.weeklyExamSettings = {
      topCount: parseInt(settings.topCount) || 3,
      rankPoints: settings.rankPoints || { 1: 10, 2: 7, 3: 4 }
    };

    // Geriye dönük tüm sınav ödüllerini yeni puanlara ve standart yarışma sıralamasına göre yeniden hesapla
    this.recalculateAllExamPoints();
    this.saveState('Sınav ödül puanı ayarları güncellendi');
  }

  getBookSettings() {
    if (!this.state.bookSettings) {
      this.state.bookSettings = {};
    }
    const bs = this.state.bookSettings;
    if (!bs.level1) {
      bs.level1 = {
        onTimePoints: bs.level1Points !== undefined ? bs.level1Points : (bs.onTimePoints !== undefined ? bs.onTimePoints : 2),
        latePoints: bs.latePoints !== undefined ? bs.latePoints : 0,
        limitDays: bs.limitDays || 10
      };
    }
    if (!bs.level2) {
      bs.level2 = {
        onTimePoints: bs.level2Points !== undefined ? bs.level2Points : 4,
        latePoints: bs.latePoints !== undefined ? bs.latePoints : 0,
        limitDays: bs.limitDays ? Math.max(bs.limitDays, 15) : 20
      };
    }
    if (bs.level1.onTimePoints === undefined) bs.level1.onTimePoints = 2;
    if (bs.level1.latePoints === undefined) bs.level1.latePoints = 0;
    if (bs.level1.limitDays === undefined) bs.level1.limitDays = 10;
    if (bs.level2.onTimePoints === undefined) bs.level2.onTimePoints = 4;
    if (bs.level2.latePoints === undefined) bs.level2.latePoints = 0;
    if (bs.level2.limitDays === undefined) bs.level2.limitDays = 20;

    // Backward compatibility aliases
    bs.limitDays = bs.level1.limitDays;
    bs.onTimePoints = bs.level1.onTimePoints;
    bs.latePoints = bs.level1.latePoints;

    return bs;
  }

  updateBookSettings(settings) {
    const l1 = settings.level1 || {};
    const l2 = settings.level2 || {};
    this.state.bookSettings = {
      level1: {
        onTimePoints: l1.onTimePoints !== undefined ? parseInt(l1.onTimePoints) : 2,
        latePoints: l1.latePoints !== undefined ? parseInt(l1.latePoints) : 0,
        limitDays: parseInt(l1.limitDays) || 10
      },
      level2: {
        onTimePoints: l2.onTimePoints !== undefined ? parseInt(l2.onTimePoints) : 4,
        latePoints: l2.latePoints !== undefined ? parseInt(l2.latePoints) : 0,
        limitDays: parseInt(l2.limitDays) || 20
      },
      limitDays: parseInt(l1.limitDays) || 10,
      onTimePoints: l1.onTimePoints !== undefined ? parseInt(l1.onTimePoints) : 2,
      latePoints: l1.latePoints !== undefined ? parseInt(l1.latePoints) : 0
    };
    this.saveState();
  }

  getPerformanceBehaviors() {
    if (!this.state.performanceBehaviors) {
      this.state.performanceBehaviors = {
        positive: [
          { name: 'Derse Katılım', point: 1, icon: '🌟' },
          { name: 'Arkadaşlık / Yardımlaşma', point: 2, icon: '🤝' },
          { name: 'Temiz ve Düzenli', point: 1, icon: '🧼' },
          { name: 'Kitap Okuma', point: 2, icon: '📚' },
          { name: 'Ödevini Tam Yapma', point: 1, icon: '✅' },
          { name: 'Görev Bilinci / Sorumluluk', point: 2, icon: '🎯' },
          { name: 'Örnek Davranış', point: 3, icon: '🏆' }
        ],
        development: [
          { name: 'Sınıf Düzenini Bozma', point: -1, icon: '📣' },
          { name: 'Derse Geç Kalma', point: -1, icon: '⏰' },
          { name: 'Malzemelerini Getirmeme', point: -1, icon: '🎒' },
          { name: 'Ödevini Yapmama', point: -1, icon: '❌' },
          { name: 'Arkadaşlarına Saygısızlık', point: -2, icon: '⚠️' },
          { name: 'Hazırlıksız Gelme', point: -1, icon: '📝' }
        ]
      };
    } else {
      let changed = false;
      if (this.state.performanceBehaviors.positive) {
        // Rename old behavior
        this.state.performanceBehaviors.positive.forEach(b => {
          if (b.name === 'Kitap Okuma Öncüsü') {
            b.name = 'Kitap Okuma';
            changed = true;
          }
        });

        // Remove Kitap Aferinleri if present
        if (this.state.performanceBehaviors.positive.some(b => b.name === 'Kitap Aferinleri')) {
          this.state.performanceBehaviors.positive = this.state.performanceBehaviors.positive.filter(b => b.name !== 'Kitap Aferinleri');
          changed = true;
        }
      }
      if (changed) {
        this.saveState();
      }
    }
    return this.state.performanceBehaviors;
  }

  updatePerformanceBehaviors(behaviors) {
    this.state.performanceBehaviors = behaviors;
    this.saveState();
  }

  // GÖREV İŞLEMLERİ (PROJE & OPTİK TEST GÖREVLERİ)
  normalizeTaskTestSubjects(subjectsInput, fallbackTitle = 'Görev Testi', fallbackTotalQ = 15) {
    let rawList = Array.isArray(subjectsInput) ? subjectsInput.filter(s => s && (parseInt(s.questionCount, 10) || 0) > 0) : [];
    if (rawList.length === 0) {
      rawList = [{ id: 'sub_0', name: fallbackTitle || 'Görev Testi', questionCount: Math.max(1, parseInt(fallbackTotalQ, 10) || 15) }];
    }
    // Her bir ders cebi maksimum 15 soru alır (Haftalık değerlendirme A5 kilitli baloncuk merkezlerini %100 korumak için).
    // 15 sorudan uzun tekil ders girilmişse otomatik olarak 15'er soruluk ardışık ceplere bölünür (2×A5 toplam maks 10 cep = 150 soru).
    const expanded = [];
    rawList.forEach((subj) => {
      const baseName = String(subj.name || fallbackTitle || 'Ders').trim() || 'Ders';
      let rem = Math.max(1, parseInt(subj.questionCount, 10) || 10);
      if (rem <= 15) {
        expanded.push({ name: baseName, questionCount: rem });
      } else {
        let part = 1;
        let startQ = 1;
        while (rem > 0 && expanded.length < 10) {
          const chunk = Math.min(15, rem);
          const endQ = startQ + chunk - 1;
          expanded.push({
            name: `${baseName} (${startQ}-${endQ})`,
            questionCount: chunk
          });
          rem -= chunk;
          startQ += chunk;
          part++;
        }
      }
    });
    return expanded.slice(0, 10).map((s, idx) => ({
      id: `sub_${idx}`,
      name: s.name,
      questionCount: Math.min(15, Math.max(1, parseInt(s.questionCount, 10) || 10))
    }));
  }

  saveTaskTestTemplate(templateData, silent = false) {
    if (!templateData) return null;
    if (!Array.isArray(this.state.taskTestTemplates)) {
      this.state.taskTestTemplates = [];
    }
    const nowIso = new Date().toISOString();
    const tplId = templateData.id || ('ttpl_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6));
    const subjects = this.normalizeTaskTestSubjects(
      templateData.subjects,
      templateData.title || 'Görev Testi',
      templateData.totalQuestions || 15
    );
    const totalQuestions = subjects.reduce((sum, s) => sum + (parseInt(s.questionCount, 10) || 0), 0);
    const choicesCount = [3, 4, 5].includes(parseInt(templateData.choicesCount, 10))
      ? parseInt(templateData.choicesCount, 10)
      : 4;

    const cleanKey = {};
    const rawKey = templateData.answerKey && typeof templateData.answerKey === 'object' ? templateData.answerKey : {};
    for (let q = 1; q <= totalQuestions; q++) {
      const val = String(rawKey[q] || '').trim().toUpperCase();
      if (['A', 'B', 'C', 'D', 'E'].includes(val)) {
        cleanKey[q] = val;
      }
    }

    const normalizedTpl = {
      id: tplId,
      title: String(templateData.title || 'Görev Testi').trim(),
      choicesCount,
      subjects,
      totalQuestions,
      answerKey: cleanKey,
      maxPoints: Math.max(1, parseInt(templateData.maxPoints, 10) || 10),
      dueDate: templateData.dueDate || '',
      createdAt: templateData.createdAt || nowIso,
      updatedAt: nowIso
    };

    const existingIdx = this.state.taskTestTemplates.findIndex(t => t && String(t.id) === String(tplId));
    if (existingIdx >= 0) {
      this.state.taskTestTemplates[existingIdx] = {
        ...this.state.taskTestTemplates[existingIdx],
        ...normalizedTpl
      };
    } else {
      this.state.taskTestTemplates.push(normalizedTpl);
    }

    // Şablon cevap anahtarı güncellendiyse bu şablona bağlı tamamlanmış görevlerin puanlarını yeniden hesapla
    if (Array.isArray(this.state.tasks)) {
      this.state.tasks.forEach(task => {
        if (task && task.taskType === 'test' && String(task.templateId) === String(tplId) && task.status === 'completed' && task.testResult && task.testResult.answers) {
          this.recalculateTaskTestEvaluation(task.id, true);
        }
      });
    }

    if (!silent) {
      this.saveState('Görev testi şablonu kaydedildi');
    }
    return normalizedTpl;
  }

  getTaskTestTemplate(templateId) {
    if (!templateId || !Array.isArray(this.state.taskTestTemplates)) return null;
    return this.state.taskTestTemplates.find(t => t && String(t.id) === String(templateId)) || null;
  }

  evaluateTaskTestAnswers(template, answersMap, maxTaskPoints) {
    if (!template) return null;
    const subjects = Array.isArray(template.subjects) && template.subjects.length > 0
      ? template.subjects
      : [{ id: 'sub_0', name: template.title || 'Görev Testi', questionCount: parseInt(template.totalQuestions, 10) || 20 }];
    const totalQuestions = subjects.reduce((sum, s) => sum + (parseInt(s.questionCount, 10) || 0), 0);
    const key = template.answerKey || {};
    const ans = answersMap && typeof answersMap === 'object' ? answersMap : {};

    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const cleanAnswers = {};

    for (let q = 1; q <= totalQuestions; q++) {
      const marked = String(ans[q] || '').trim().toUpperCase();
      const expected = String(key[q] || '').trim().toUpperCase();
      if (marked) {
        cleanAnswers[q] = marked;
        if (expected && marked === expected) {
          correct++;
        } else {
          wrong++;
        }
      } else {
        blank++;
      }
    }

    const successPercent = totalQuestions > 0 ? parseFloat(((correct / totalQuestions) * 100).toFixed(1)) : 0;
    const baseMaxPts = Math.max(0, parseInt(maxTaskPoints !== undefined ? maxTaskPoints : template.maxPoints, 10) || 0);
    const earnedPoints = Math.round(baseMaxPts * (successPercent / 100));

    return {
      correct,
      wrong,
      blank,
      totalQuestions,
      successPercent,
      earnedPoints,
      answers: cleanAnswers,
      scannedAt: new Date().toISOString()
    };
  }

  addTaskAssignment(studentId, description, points, dueDate, extra = {}) {
    const nowIso = new Date().toISOString();
    const pts = parseInt(points, 10) || 0;
    const assignment = {
      id: extra.id || ('task_asm_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)),
      studentId,
      description,
      points: pts,
      initialPoints: pts,
      dueDate,
      taskType: extra.taskType === 'test' ? 'test' : 'project',
      templateId: extra.templateId || null,
      groupId: extra.groupId || null,
      testResult: null,
      status: 'active', // 'active' (devam ediyor), 'completed' (teslim edildi)
      completedDate: null,
      performanceId: null,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    if (!this.state.tasks) {
      this.state.tasks = [];
    }
    this.state.tasks.push(assignment);
    if (!extra.silent) {
      this.saveState('Görev atandı');
    }
    return assignment;
  }

  addBulkTaskAssignments(studentIds, description, points, dueDate, options = {}) {
    const ids = Array.isArray(studentIds) ? studentIds.filter(Boolean) : [];
    if (ids.length === 0) return [];

    const taskType = options.taskType === 'test' ? 'test' : 'project';
    const groupId = options.groupId || ('tgrp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5));
    let templateId = options.templateId || null;

    if (taskType === 'test' && options.testConfig) {
      const savedTpl = this.saveTaskTestTemplate({
        ...options.testConfig,
        title: description,
        maxPoints: parseInt(points, 10) || 10,
        dueDate
      }, true);
      if (savedTpl) templateId = savedTpl.id;
    }

    const created = ids.map(sid => this.addTaskAssignment(sid, description, points, dueDate, {
      taskType,
      templateId,
      groupId,
      silent: true
    }));

    this.saveState(`${created.length} öğrenciye ${taskType === 'test' ? 'test görevi' : 'proje görevi'} atandı`);
    return created;
  }

  completeTaskAssignment(id, completedDate, customPoints, testResultInput = null) {
    if (!this.state.tasks) return false;
    const task = this.state.tasks.find(t => String(t.id) === String(id));
    if (task) {
      // Daha önce tamamlanmışsa eski performans puanını temizle (çift puan oluşmasını engelle)
      if (task.performanceId) {
        this.deletePerformance(task.performanceId);
      }
      if (Array.isArray(this.state.performance)) {
        this.state.performance = this.state.performance.filter(p => {
          if (task.performanceId && String(p.id) === String(task.performanceId)) return false;
          if (p.taskId && String(p.taskId) === String(task.id)) return false;
          if (p.extraData && p.extraData.taskId && String(p.extraData.taskId) === String(task.id)) return false;
          return true;
        });
      }

      task.status = 'completed';
      task.completedDate = completedDate || (window.formatLocalDate ? window.formatLocalDate() : new Date().toISOString().slice(0, 10));
      task.updatedAt = new Date().toISOString();
      task.revertedAt = null;

      // İlk belirlenen maksimum görev puanını sakla (geri alma ve yüzdelik hesap için)
      if (task.initialPoints === undefined || task.initialPoints === null) {
        task.initialPoints = task.points !== undefined ? task.points : 5;
      }

      let computedTestResult = null;
      if (task.taskType === 'test' && testResultInput) {
        const tpl = this.getTaskTestTemplate(task.templateId);
        if (tpl && testResultInput.answers) {
          computedTestResult = this.evaluateTaskTestAnswers(tpl, testResultInput.answers, task.initialPoints);
        } else {
          const totalQ = parseInt(testResultInput.totalQuestions, 10) || 1;
          const corr = parseInt(testResultInput.correct, 10) || 0;
          const wrg = parseInt(testResultInput.wrong, 10) || 0;
          const blk = parseInt(testResultInput.blank, 10) || Math.max(0, totalQ - corr - wrg);
          const pct = testResultInput.successPercent !== undefined
            ? parseFloat(testResultInput.successPercent)
            : parseFloat(((corr / totalQ) * 100).toFixed(1));
          computedTestResult = {
            correct: corr,
            wrong: wrg,
            blank: blk,
            totalQuestions: totalQ,
            successPercent: pct,
            earnedPoints: Math.round((task.initialPoints || 0) * (pct / 100)),
            answers: testResultInput.answers || {},
            scannedAt: testResultInput.scannedAt || new Date().toISOString()
          };
        }
      }

      // Nihai görev puanı: Öğretmen özel puan verdiyse o, yoksa test başarı yüzdesi puanı, yoksa görev puanı
      let finalPoints;
      if (customPoints !== undefined && customPoints !== null && !isNaN(parseInt(customPoints, 10))) {
        finalPoints = parseInt(customPoints, 10);
      } else if (computedTestResult) {
        finalPoints = computedTestResult.earnedPoints;
      } else {
        finalPoints = task.initialPoints !== undefined ? task.initialPoints : (task.points || 0);
      }

      if (computedTestResult) {
        computedTestResult.earnedPoints = finalPoints;
        // Kota koruması: Ağır görsel veya questionDetails asla saklanmaz
        delete computedTestResult.thumbUrl;
        delete computedTestResult.pdfDataUrl;
        delete computedTestResult.questionDetails;
        task.testResult = computedTestResult;
      }

      task.points = finalPoints;

      // Öğrencinin Dojo performans akışına görev puanı olarak ekle (Haftalık sınav ortalamalarına dahil edilmez!)
      const weekId = window.getISOWeek ? window.getISOWeek(task.completedDate) : '';
      const reasonSuffix = (task.taskType === 'test' && task.testResult)
        ? `"${task.description}" Test Görevi (%${task.testResult.successPercent} Başarı)`
        : `"${task.description}" Görevi Teslim Edildi`;

      const perfRecord = this.addPerformance(
        task.studentId,
        finalPoints >= 0 ? 'positive' : 'development',
        finalPoints,
        reasonSuffix,
        weekId,
        { taskId: task.id }
      );

      task.performanceId = perfRecord ? perfRecord.id : null;
      this.saveState('Görev tamamlandı');
      return true;
    }
    return false;
  }

  recalculateTaskTestEvaluation(taskId, silent = false) {
    if (!Array.isArray(this.state.tasks)) return null;
    const task = this.state.tasks.find(t => t && String(t.id) === String(taskId));
    if (!task || task.taskType !== 'test' || !task.testResult || !task.testResult.answers) return null;
    const tpl = this.getTaskTestTemplate(task.templateId);
    if (!tpl) return null;

    const maxPts = task.initialPoints !== undefined ? task.initialPoints : (tpl.maxPoints || task.points || 10);
    const updatedRes = this.evaluateTaskTestAnswers(tpl, task.testResult.answers, maxPts);
    if (!updatedRes) return null;

    task.testResult = updatedRes;
    task.points = updatedRes.earnedPoints;
    task.updatedAt = new Date().toISOString();

    if (task.status === 'completed') {
      if (Array.isArray(this.state.performance)) {
        const perf = this.state.performance.find(p =>
          p && ((task.performanceId && String(p.id) === String(task.performanceId)) || String(p.taskId) === String(task.id))
        );
        if (perf) {
          perf.point = updatedRes.earnedPoints;
          perf.type = updatedRes.earnedPoints >= 0 ? 'positive' : 'development';
          perf.reason = `"${task.description}" Test Görevi (%${updatedRes.successPercent} Başarı)`;
        }
      }
    }

    if (!silent) {
      this.saveState('Görev testi karnesi güncellendi');
    }
    return updatedRes;
  }

  updateTaskTestAnswer(taskId, globalQuestionNo, newLetter) {
    if (!Array.isArray(this.state.tasks)) return null;
    const task = this.state.tasks.find(t => t && String(t.id) === String(taskId));
    if (!task || task.taskType !== 'test') return null;
    if (!task.testResult) {
      task.testResult = { answers: {} };
    }
    if (!task.testResult.answers) {
      task.testResult.answers = {};
    }
    const qKey = String(globalQuestionNo);
    const cleanLetter = String(newLetter || '').trim().toUpperCase();
    if (!cleanLetter || cleanLetter === '-' || cleanLetter === 'BOŞ') {
      delete task.testResult.answers[qKey];
    } else {
      task.testResult.answers[qKey] = cleanLetter;
    }
    return this.recalculateTaskTestEvaluation(taskId, false);
  }

  undoTaskAssignmentCompletion(id) {
    if (!this.state.tasks) return false;
    const task = this.state.tasks.find(t => String(t.id) === String(id));
    if (task && task.status === 'completed') {
      if (task.performanceId) {
        this.deletePerformance(task.performanceId);
      }
      if (Array.isArray(this.state.performance)) {
        this.state.performance = this.state.performance.filter(p => {
          if (task.performanceId && String(p.id) === String(task.performanceId)) return false;
          if (p.taskId && String(p.taskId) === String(task.id)) return false;
          if (p.extraData && p.extraData.taskId && String(p.extraData.taskId) === String(task.id)) return false;
          return true;
        });
      }
      task.status = 'active';
      task.completedDate = null;
      task.performanceId = null;
      task.testResult = null;
      task.updatedAt = new Date().toISOString();
      task.revertedAt = task.updatedAt;
      if (task.initialPoints !== undefined) {
        task.points = task.initialPoints;
      }
      this.saveState('Görev teslimi geri alındı');
      return true;
    }
    return false;
  }

  deleteTaskAssignment(id) {
    if (!this.state.tasks) return;
    const task = this.state.tasks.find(t => String(t.id) === String(id));
    if (task) {
      if (!Array.isArray(this.state.deletedTaskIds)) {
        this.state.deletedTaskIds = [];
      }
      if (!this.state.deletedTaskIds.includes(String(task.id))) {
        this.state.deletedTaskIds.push(String(task.id));
      }
      if (task.performanceId) {
        this.deletePerformance(task.performanceId);
      }
      if (Array.isArray(this.state.performance)) {
        this.state.performance = this.state.performance.filter(p => {
          if (task.performanceId && String(p.id) === String(task.performanceId)) return false;
          if (p.taskId && String(p.taskId) === String(task.id)) return false;
          if (p.extraData && p.extraData.taskId && String(p.extraData.taskId) === String(task.id)) return false;
          return true;
        });
      }
      const tplId = task.templateId;
      this.state.tasks = this.state.tasks.filter(t => String(t.id) !== String(id));
      // Başka hiçbir görev bu şablonu kullanmıyorsa yetim şablonu temizle
      if (tplId && Array.isArray(this.state.taskTestTemplates)) {
        const stillUsed = this.state.tasks.some(t => t && String(t.templateId) === String(tplId));
        if (!stillUsed) {
          this.state.taskTestTemplates = this.state.taskTestTemplates.filter(tpl => tpl && String(tpl.id) !== String(tplId));
        }
      }
      this.saveState('Görev silindi');
    }
  }

  getSelectedWeek() {
    let selected = localStorage.getItem('selected_week');
    let lastSetReal = localStorage.getItem('last_set_real_week');
    const currentReal = window.getISOWeek();
    
    if (!selected) {
      selected = currentReal;
      lastSetReal = currentReal;
      localStorage.setItem('selected_week', selected);
      localStorage.setItem('last_set_real_week', lastSetReal);
      return selected;
    }
    
    if (!lastSetReal) {
      lastSetReal = currentReal;
      localStorage.setItem('last_set_real_week', lastSetReal);
    }
    
    // Check if real week has progressed
    if (currentReal !== lastSetReal) {
      const diff = this.getWeeksDiff(lastSetReal, currentReal);
      if (diff > 0) {
        if (selected === lastSetReal) {
          selected = currentReal;
        } else {
          selected = this.addWeeks(selected, diff);
        }
        localStorage.setItem('selected_week', selected);
      }
      localStorage.setItem('last_set_real_week', currentReal);
    }

    // Gelecek hafta emniyet kilidi:
    // Eğer seçili hafta gerçek takvim haftasının ilerisindeyse (örneğin sonraki haftanın ödevi planlanıp gelecekte unutulduysa),
    // haftalık performans ve sınav puanlarının sıfır görünmesini önlemek için güvenle geçerli gerçek haftaya eşitle.
    if (selected && currentReal && this.getWeeksDiff(currentReal, selected) > 0) {
      selected = currentReal;
      localStorage.setItem('selected_week', selected);
      localStorage.setItem('last_set_real_week', currentReal);
    }
    
    return selected;
  }

  setSelectedWeek(weekStr) {
    const currentReal = window.getISOWeek();
    localStorage.setItem('selected_week', weekStr);
    localStorage.setItem('last_set_real_week', currentReal);
    this.notify();
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
  }

  getWeeksDiff(weekStr1, weekStr2) {
    if (weekStr1 === weekStr2) return 0;
    const parts1 = weekStr1.split('-W');
    const parts2 = weekStr2.split('-W');
    if (parts1.length !== 2 || parts2.length !== 2) return 0;
    
    const y1 = parseInt(parts1[0]);
    const w1 = parseInt(parts1[1]);
    const y2 = parseInt(parts2[0]);
    const w2 = parseInt(parts2[1]);
    
    const d1 = window.getDayInWeek(y1, w1, 4);
    const d2 = window.getDayInWeek(y2, w2, 4);
    
    const diffTime = d2.getTime() - d1.getTime();
    return Math.round(diffTime / (7 * 24 * 60 * 60 * 1000));
  }

  addWeeks(weekStr, numWeeks) {
    const parts = weekStr.split('-W');
    if (parts.length !== 2) return weekStr;
    const year = parseInt(parts[0]);
    const week = parseInt(parts[1]);
    const date = window.getDayInWeek(year, week, 4);
    date.setDate(date.getDate() + (numWeeks * 7));
    return window.getISOWeek(date);
  }

  getDutyRoster() {
    return this.state.dutyRoster;
  }

  saveDutyRoster(rosterData) {
    this.state.dutyRoster = rosterData;
    this.saveState();
  }

  clearDutyRoster() {
    this.state.dutyRoster = null;
    this.saveState();
  }

  // PLAN TAKİP İŞLEMLERİ
  addPlan(planData) {
    // Demo limit kontrolü
    if (window.LicenseConfig && window.LicenseConfig.isDemo) {
      const currentPlans = this.state.plans || [];
      if (currentPlans.length >= window.LicenseConfig.planLimit) {
        if (window.showToast) {
          window.showToast(`Demo sürümünde en fazla ${window.LicenseConfig.planLimit} yıllık plan ekleyebilirsiniz!`, 'danger');
        } else {
          alert(`Demo sürümünde en fazla ${window.LicenseConfig.planLimit} yıllık plan ekleyebilirsiniz!`);
        }
        return null;
      }
    }
    const plan = {
      id: 'plan_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      title: planData.title || `${planData.className} - ${planData.courseName}`,
      educationYear: planData.educationYear || "2025-2026",
      className: planData.className || "3/A",
      courseName: planData.courseName || planData.title,
      weeklySchedule: planData.weeklySchedule || planData.weeks || [],
      createdAt: new Date().toISOString()
    };
    if (!this.state.plans) this.state.plans = [];
    this.state.plans.push(plan);
    this.saveState();
    return plan;
  }

  deletePlan(planId) {
    if (!this.state.plans) this.state.plans = [];
    this.state.plans = this.state.plans.filter(p => p.id !== planId);
    this.saveState();
  }

  toggleWeekCompleted(planId, weekIndex) {
    if (!this.state.plans) return false;
    const plan = this.state.plans.find(p => p.id === planId);
    if (plan) {
      const schedule = plan.weeklySchedule || plan.weeks || [];
      if (schedule && schedule[weekIndex]) {
        if (schedule[weekIndex].isCompleted !== undefined) {
          schedule[weekIndex].isCompleted = !schedule[weekIndex].isCompleted;
          schedule[weekIndex].completed = schedule[weekIndex].isCompleted;
        } else {
          schedule[weekIndex].completed = !schedule[weekIndex].completed;
          schedule[weekIndex].isCompleted = schedule[weekIndex].completed;
        }
        this.saveState();
        return true;
      }
    }
    return false;
  }

  updatePlanTitle(planId, newTitle) {
    if (!this.state.plans) return false;
    const plan = this.state.plans.find(p => p.id === planId);
    if (plan) {
      plan.title = newTitle;
      this.saveState();
      return true;
    }
    return false;
  }

  // GÜNLÜK PLAN İŞLEMLERİ (DAILY PLANS)
  getDailyPlans() {
    if (!this.state.dailyPlans) this.state.dailyPlans = [];
    return this.state.dailyPlans;
  }

  saveDailyPlan(planData) {
    if (!this.state.dailyPlans) this.state.dailyPlans = [];
    if (planData.id) {
      const idx = this.state.dailyPlans.findIndex(p => p.id === planData.id);
      if (idx !== -1) {
        this.state.dailyPlans[idx] = {
          ...this.state.dailyPlans[idx],
          ...planData,
          updatedAt: new Date().toISOString()
        };
        this.saveState();
        return this.state.dailyPlans[idx];
      }
    }
    const newPlan = {
      ...planData,
      id: planData.id || ('dp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 7)),
      createdAt: planData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.state.dailyPlans.unshift(newPlan);
    this.saveState();
    return newPlan;
  }

  deleteDailyPlan(planId) {
    if (!this.state.dailyPlans) this.state.dailyPlans = [];
    this.state.dailyPlans = this.state.dailyPlans.filter(p => p.id !== planId);
    this.saveState();
  }

  getDailyPlanById(planId) {
    if (!this.state.dailyPlans) this.state.dailyPlans = [];
    return this.state.dailyPlans.find(p => p.id === planId) || null;
  }

  // EVRAK İŞLEMLERİ (DOCUMENTS)
  getDocumentCategories() {
    if (!this.state.documentCategories) this.state.documentCategories = [];
    return this.state.documentCategories;
  }

  addDocumentCategory(name) {
    if (!this.state.documentCategories) this.state.documentCategories = [];
    const cleanName = (name || '').trim();
    if (!cleanName) return null;
    const cat = {
      id: 'doc_cat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      name: cleanName,
      createdAt: new Date().toISOString()
    };
    this.state.documentCategories.push(cat);
    this.saveState();
    return cat;
  }

  updateDocumentCategory(catId, newName) {
    if (!this.state.documentCategories) return false;
    const cat = this.state.documentCategories.find(c => c.id === catId);
    if (cat && (newName || '').trim()) {
      cat.name = newName.trim();
      this.saveState();
      return true;
    }
    return false;
  }

  deleteDocumentCategory(catId) {
    if (!this.state.documentCategories) return;
    this.state.documentCategories = this.state.documentCategories.filter(c => c.id !== catId);
    // İlgili sekmeye bağlı evrakları genel/kategorisiz yap (silme!)
    if (this.state.documents) {
      this.state.documents.forEach(doc => {
        if (doc.categoryId === catId) {
          doc.categoryId = null;
        }
      });
    }
    this.saveState();
  }

  moveDocumentToCategory(docId, targetCategoryId) {
    if (!this.state.documents) return false;
    const doc = this.state.documents.find(d => d.id === docId);
    if (doc) {
      doc.categoryId = targetCategoryId || null;
      this.saveState();
      return true;
    }
    return false;
  }

  addDocument(docData) {
    const doc = {
      id: docData.id || ('doc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)),
      title: docData.title,
      fileName: docData.fileName,
      fileSize: docData.fileSize,
      fileType: docData.fileType,
      categoryId: docData.categoryId || null,
      createdAt: docData.createdAt || new Date().toISOString()
    };
    if (!this.state.documents) this.state.documents = [];
    this.state.documents.push(doc);
    this.saveState();
    return doc;
  }

  deleteDocument(docId) {
    if (!this.state.documents) this.state.documents = [];
    this.state.documents = this.state.documents.filter(d => d.id !== docId);
    this.saveState();
  }

  updateDocumentTitle(docId, newTitle) {
    if (!this.state.documents) return false;
    const doc = this.state.documents.find(d => d.id === docId);
    if (doc) {
      doc.title = newTitle;
      this.saveState();
      return true;
    }
    return false;
  }

  // DERS PROGRAMI VE DERS TANIMLAMA İŞLEMLERİ
  getLessons() {
    if (!this.state.definedLessons) {
      this.state.definedLessons = JSON.parse(JSON.stringify(DEFAULT_STATE.definedLessons));
      this.saveState();
    }
    return this.state.definedLessons;
  }

  saveLesson(lessonData) {
    if (!this.state.definedLessons) {
      this.state.definedLessons = JSON.parse(JSON.stringify(DEFAULT_STATE.definedLessons));
    }
    if (lessonData.id) {
      // Düzenleme
      const index = this.state.definedLessons.findIndex(l => l.id === lessonData.id);
      if (index !== -1) {
        this.state.definedLessons[index] = { ...this.state.definedLessons[index], ...lessonData };
      }
    } else {
      // Ekleme
      const newLesson = {
        id: 'lesson_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: lessonData.name,
        color: lessonData.color || '#3b82f6'
      };
      this.state.definedLessons.push(newLesson);
    }
    this.saveState();
  }

  deleteLesson(lessonId) {
    if (!this.state.definedLessons) return;
    this.state.definedLessons = this.state.definedLessons.filter(l => l.id !== lessonId);
    
    // Ders programı ızgarasından da sil
    if (this.state.scheduleGrid) {
      for (const key in this.state.scheduleGrid) {
        if (this.state.scheduleGrid[key] === lessonId) {
          this.state.scheduleGrid[key] = '';
        }
      }
    }
    this.saveState();
  }

  getScheduleTimes() {
    if (!this.state.scheduleTimes) {
      this.state.scheduleTimes = JSON.parse(JSON.stringify(DEFAULT_STATE.scheduleTimes));
      this.saveState();
    } else {
      // Eksik periyotları (örn: p7) DEFAULT_STATE'ten doldur
      let updated = false;
      for (const key in DEFAULT_STATE.scheduleTimes) {
        if (!this.state.scheduleTimes[key]) {
          this.state.scheduleTimes[key] = JSON.parse(JSON.stringify(DEFAULT_STATE.scheduleTimes[key]));
          updated = true;
        }
      }
      if (updated) {
        this.saveState();
      }
    }
    return this.state.scheduleTimes;
  }

  saveScheduleTimes(timesData) {
    this.state.scheduleTimes = { ...this.getScheduleTimes(), ...timesData };
    this.saveState();
  }

  getScheduleGrid() {
    return this.state.scheduleGrid || {};
  }

  saveScheduleCell(day, period, lessonId) {
    if (!this.state.scheduleGrid) {
      this.state.scheduleGrid = {};
    }
    this.state.scheduleGrid[`${day}-${period}`] = lessonId;
    this.saveState();
  }

  clearScheduleGrid() {
    this.state.scheduleGrid = {};
    this.saveState();
  }

  // NOTEBOOKS CRUD
  getNotebooks(studentId = null) {
    if (!this.state.notebooks) {
      this.state.notebooks = [];
    }
    if (studentId) {
      return this.state.notebooks.filter(nb => nb.studentId === studentId);
    }
    return this.state.notebooks;
  }

  saveNotebook(notebookData) {
    if (!this.state.notebooks) {
      this.state.notebooks = [];
    }
    if (notebookData.id) {
      // Edit/Update
      const index = this.state.notebooks.findIndex(nb => nb.id === notebookData.id);
      if (index !== -1) {
        this.state.notebooks[index] = { 
          ...this.state.notebooks[index], 
          ...notebookData,
          updatedAt: new Date().toISOString()
        };
      }
    } else {
      // Demo sınır kontrolü
      if (window.LicenseConfig && window.LicenseConfig.isDemo) {
        if (this.state.notebooks.length >= window.LicenseConfig.notebookLimit) {
          if (window.showToast) {
            window.showToast(`Demo sürümünde en fazla ${window.LicenseConfig.notebookLimit} defter oluşturabilirsiniz!`, 'danger');
          } else {
            alert(`Demo sürümünde en fazla ${window.LicenseConfig.notebookLimit} defter oluşturabilirsiniz!`);
          }
          return null;
        }
      }
      // Create new
      const newNotebook = {
        id: 'notebook_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        title: notebookData.title || 'Yeni Defter',
        type: notebookData.type || 'lined',
        studentId: notebookData.studentId,
        content: notebookData.content || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this.state.notebooks.push(newNotebook);
      notebookData.id = newNotebook.id; // pass back the new ID
    }
    this.saveState();
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
    return notebookData;
  }

  deleteNotebook(notebookId) {
    if (!this.state.notebooks) return;
    this.state.notebooks = this.state.notebooks.filter(nb => nb.id !== notebookId);
    this.saveState();
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
  }

  // SINIF KATKI & TEDARİK TAKİBİ METODLARI (CONTRIBUTIONS)
  getContributions() {
    if (!this.state.contributions) this.state.contributions = [];
    return this.state.contributions;
  }

  addContribution(data) {
    if (!this.state.contributions) this.state.contributions = [];
    const item = {
      id: 'contrib_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      title: data.title || 'Yeni Takip',
      type: data.type || 'material', // 'material' | 'money'
      targetAmount: Number(data.targetAmount) || 0, // Kişi başı TL (eğer para ise)
      materialUnit: data.materialUnit || '1 Adet', // İstenen malzeme adı
      dueDate: data.dueDate || '',
      description: data.description || '',
      createdAt: new Date().toISOString(),
      records: data.records || {} // { [studentId]: { status: 'completed'|'partial'|'pending', paidAmount: 0, note: '', date: '' } }
    };
    this.state.contributions.push(item);
    this.saveState();
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
    return item;
  }

  updateContribution(id, data) {
    if (!this.state.contributions) return false;
    const item = this.state.contributions.find(c => c.id === id);
    if (item) {
      if (data.title !== undefined) item.title = data.title;
      if (data.type !== undefined) item.type = data.type;
      if (data.targetAmount !== undefined) item.targetAmount = Number(data.targetAmount) || 0;
      if (data.materialUnit !== undefined) item.materialUnit = data.materialUnit;
      if (data.dueDate !== undefined) item.dueDate = data.dueDate;
      if (data.description !== undefined) item.description = data.description;
      this.saveState();
      const event = new CustomEvent('stateChanged');
      document.dispatchEvent(event);
      return true;
    }
    return false;
  }

  deleteContribution(id) {
    if (!this.state.contributions) return;
    this.state.contributions = this.state.contributions.filter(c => c.id !== id);
    this.saveState();
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
  }

  updateContributionStudentStatus(contribId, studentId, statusData) {
    if (!this.state.contributions) return false;
    const item = this.state.contributions.find(c => c.id === contribId);
    if (item) {
      if (!item.records) item.records = {};
      item.records[studentId] = {
        status: statusData.status || 'pending', // 'completed' | 'partial' | 'pending'
        paidAmount: Number(statusData.paidAmount) || 0,
        note: statusData.note || '',
        date: statusData.date || new Date().toISOString().slice(0, 10)
      };
      this.saveState();
      const event = new CustomEvent('stateChanged');
      document.dispatchEvent(event);
      return true;
    }
    return false;
  }

  batchUpdateContributionStatus(contribId, studentIds, status, paidAmount = 0) {
    if (!this.state.contributions) return false;
    const item = this.state.contributions.find(c => c.id === contribId);
    if (item) {
      if (!item.records) item.records = {};
      const today = new Date().toISOString().slice(0, 10);
      studentIds.forEach(stdId => {
        item.records[stdId] = {
          status: status,
          paidAmount: status === 'completed' ? (item.type === 'money' ? item.targetAmount : 0) : paidAmount,
          note: (item.records[stdId] && item.records[stdId].note) || '',
          date: today
        };
      });
      this.saveState();
      const event = new CustomEvent('stateChanged');
      document.dispatchEvent(event);
      return true;
    }
    return false;
  }

  getClassLeaders(branch = 'all') {
    if (!this.state.classLeaders) {
      this.state.classLeaders = {};
    }
    const key = branch || 'all';
    const leaders = this.state.classLeaders[key] || { presidentId: null, vicePresidentId: null };
    const students = this.state.rawStudents || this.state.students || [];
    let changed = false;
    let pId = leaders.presidentId;
    let vpId = leaders.vicePresidentId;
    if (pId && !students.some(s => s.id === pId)) {
      pId = null;
      changed = true;
    }
    if (vpId && !students.some(s => s.id === vpId)) {
      vpId = null;
      changed = true;
    }
    if (changed) {
      this.state.classLeaders[key] = { presidentId: pId, vicePresidentId: vpId };
      this.saveState();
    }
    return { presidentId: pId, vicePresidentId: vpId };
  }

  setClassLeaders(branch = 'all', presidentId = null, vicePresidentId = null) {
    if (!this.state.classLeaders) {
      this.state.classLeaders = {};
    }
    const key = branch || 'all';
    this.state.classLeaders[key] = {
      presidentId: presidentId || null,
      vicePresidentId: vicePresidentId || null
    };
    this.saveState();
    const event = new CustomEvent('stateChanged');
    document.dispatchEvent(event);
    return true;
  }

  // Öğretmen Ajandası Kısayolları (Hafif referanslar - bulut kotasına dost)
  getAgendaShortcuts() {
    if (!this.state) return [];
    if (!Array.isArray(this.state.agendaShortcuts)) {
      this.state.agendaShortcuts = [];
    }
    return this.state.agendaShortcuts;
  }

  addAgendaShortcut(shortcut) {
    if (!this.state) return null;
    if (!Array.isArray(this.state.agendaShortcuts)) {
      this.state.agendaShortcuts = [];
    }
    const item = {
      id: shortcut.id || ('sc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      type: shortcut.type || 'tab', // 'notebook' | 'textbook' | 'plan' | 'document' | 'book' | 'tool' | 'url'
      targetId: shortcut.targetId || '',
      title: String(shortcut.title || '').trim(),
      subtitle: String(shortcut.subtitle || '').trim(),
      url: shortcut.url ? String(shortcut.url).trim() : '',
      color: shortcut.color || '#6366f1',
      icon: shortcut.icon || 'bookmark',
      createdAt: Date.now()
    };
    this.state.agendaShortcuts.push(item);
    this.saveState();
    document.dispatchEvent(new CustomEvent('stateChanged'));
    return item;
  }

  removeAgendaShortcut(shortcutId) {
    if (!this.state || !Array.isArray(this.state.agendaShortcuts)) return false;
    const before = this.state.agendaShortcuts.length;
    this.state.agendaShortcuts = this.state.agendaShortcuts.filter(s => String(s.id) !== String(shortcutId));
    if (this.state.agendaShortcuts.length !== before) {
      this.saveState();
      document.dispatchEvent(new CustomEvent('stateChanged'));
      return true;
    }
    return false;
  }

  // Öğretmen Ajandası Kişisel Notlar / Yapılacaklar
  getAgendaNotes() {
    if (!this.state) return [];
    if (!Array.isArray(this.state.agendaNotes)) {
      this.state.agendaNotes = [];
    }
    return this.state.agendaNotes;
  }

  addAgendaNote(text, color = '#fef08a') {
    const clean = String(text || '').trim();
    if (!clean || !this.state) return null;
    if (!Array.isArray(this.state.agendaNotes)) {
      this.state.agendaNotes = [];
    }
    const note = {
      id: 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      text: clean,
      color: color || '#fef08a',
      done: false,
      createdAt: Date.now()
    };
    this.state.agendaNotes.unshift(note);
    this.saveState();
    document.dispatchEvent(new CustomEvent('stateChanged'));
    return note;
  }

  toggleAgendaNote(noteId) {
    if (!this.state || !Array.isArray(this.state.agendaNotes)) return false;
    const note = this.state.agendaNotes.find(n => String(n.id) === String(noteId));
    if (!note) return false;
    note.done = !note.done;
    note.updatedAt = Date.now();
    this.saveState();
    document.dispatchEvent(new CustomEvent('stateChanged'));
    return true;
  }

  deleteAgendaNote(noteId) {
    if (!this.state || !Array.isArray(this.state.agendaNotes)) return false;
    const before = this.state.agendaNotes.length;
    this.state.agendaNotes = this.state.agendaNotes.filter(n => String(n.id) !== String(noteId));
    if (this.state.agendaNotes.length !== before) {
      this.saveState();
      document.dispatchEvent(new CustomEvent('stateChanged'));
      return true;
    }
    return false;
  }

  getTextbookPosition(pdfId, pdfName = '') {
    if (!this.state) return null;
    const map = this.state.textbookPositions;
    if (!map || typeof map !== 'object') return null;
    if (pdfId && map[pdfId] && typeof map[pdfId] === 'object') {
      return { ...map[pdfId] };
    }
    // Kitap farklı ID ile yeniden yüklendiyse veya başka cihazdan eşitlendiyse dosya adıyla eşleştir
    if (pdfName) {
      const normalized = String(pdfName).trim().toLowerCase();
      let best = null;
      for (const key of Object.keys(map)) {
        const item = map[key];
        if (item && item.name && String(item.name).trim().toLowerCase() === normalized) {
          if (!best || (Number(item.updatedAt) || 0) > (Number(best.updatedAt) || 0)) {
            best = item;
          }
        }
      }
      if (best) return { ...best };
    }
    return null;
  }

  setTextbookPosition(pdfId, posData, immediate = false) {
    if (!this.state || !pdfId || !posData || typeof posData !== 'object') return false;
    if (!this.state.textbookPositions || typeof this.state.textbookPositions !== 'object') {
      this.state.textbookPositions = {};
    }
    const page = Math.max(1, parseInt(posData.page, 10) || 1);
    const scrollRatio = Number.isFinite(Number(posData.scrollRatio))
      ? Math.max(0, Math.min(1, Number(posData.scrollRatio)))
      : 0;
    const scale = Number.isFinite(Number(posData.scale))
      ? Math.max(0.4, Math.min(4, Number(posData.scale)))
      : 1.25;
    const updatedAt = Number(posData.updatedAt) || Date.now();
    const existing = this.state.textbookPositions[pdfId];

    // Aynı değerler için gereksiz disk yazımını önle (immediate değilse)
    if (
      !immediate &&
      existing &&
      existing.page === page &&
      Math.abs((Number(existing.scrollRatio) || 0) - scrollRatio) < 0.003 &&
      Math.abs((Number(existing.scale) || 1.25) - scale) < 0.01
    ) {
      return true;
    }

    this.state.textbookPositions[pdfId] = {
      page,
      scrollRatio: Math.round(scrollRatio * 10000) / 10000,
      scale: Math.round(scale * 100) / 100,
      name: posData.name || (existing && existing.name) || '',
      updatedAt
    };

    // Not: Arayüzü yeniden çizmeye (notify) gerek kalmadan diske ve yerel yedeklere kalıcı yaz
    this.saveState('Ders kitabı son konum kaydı', immediate);
    return true;
  }

  deleteTextbookPosition(pdfId) {
    if (!this.state || !pdfId || !this.state.textbookPositions) return false;
    if (this.state.textbookPositions[pdfId]) {
      delete this.state.textbookPositions[pdfId];
      this.saveState('Ders kitabı konum kaydı silindi', false);
      return true;
    }
    return false;
  }

  getQuizQuestionsPool() {
    if (this.state && Array.isArray(this.state.quizQuestions) && this.state.quizQuestions.length > 0) {
      return this.state.quizQuestions;
    }
    try {
      const raw = localStorage.getItem('tf_questions');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          if (this.state) this.state.quizQuestions = parsed;
          return parsed;
        }
      }
    } catch (e) { /* ignore */ }
    return (this.state && Array.isArray(this.state.quizQuestions)) ? this.state.quizQuestions : [];
  }

  saveQuizQuestionsPool(questionsList) {
    const list = Array.isArray(questionsList) ? questionsList : [];
    if (this.state) {
      this.state.quizQuestions = list;
      this.saveState('Soru havuzu güncellendi', false);
    }
    try {
      localStorage.setItem('tf_questions', JSON.stringify(list));
    } catch (e) {
      // 5 MB localStorage kotası aşılırsa Tauri disk/IndexedDB kaydı yeterlidir; eski sıkışık localStorage anahtarını temizle
      try { localStorage.removeItem('tf_questions'); } catch (_) {}
    }
    return true;
  }
}

window.stateManager = new StateManager();
window.AppState = window.stateManager;
window.loadQuizQuestionsPool = () => window.stateManager.getQuizQuestionsPool();
window.saveQuizQuestionsPool = (list) => window.stateManager.saveQuizQuestionsPool(list);
})();

