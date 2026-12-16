/**
 * Sınıf Asistanı — Öğretmen El Terminali: Canlı Kamera Optik & QR Okuyucu (companion-omr.js)
 * %100 Çevrim Dışı, HTML5 Canvas, Web Audio API, OmrEngine, jsQR, Çoklu Ders & Masaüstü Canlı Eşitleme.
 */

(function(window) {
  'use strict';

  const STORAGE_KEY = 'sinif_asistani_data';
  const OMR_SETTINGS_KEY = 'sinif_companion_omr_settings';

  // Hafta & Tarih Yardımcıları (Desktop & Mobile Uyumlu ISO Formatı)
  function getISOWeekSafe(dateInput) {
    if (typeof window.getISOWeek === 'function' && window.getISOWeek !== getISOWeekSafe) {
      return window.getISOWeek(dateInput);
    }
    let date = dateInput ? (dateInput instanceof Date ? dateInput : new Date(dateInput)) : new Date();
    if (isNaN(date.getTime())) return '';
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    const weekStr = weekNo < 10 ? '0' + weekNo : weekNo;
    return `${d.getUTCFullYear()}-W${weekStr}`;
  }

  function getSchoolOpeningMondaySafe(year) {
    if (typeof window.getSchoolOpeningMonday === 'function' && window.getSchoolOpeningMonday !== getSchoolOpeningMondaySafe) {
      return window.getSchoolOpeningMonday(year);
    }
    const sept1 = new Date(year, 8, 1);
    const dayOfSept1 = sept1.getDay() || 7;
    const firstMondayDate = 1 + ((8 - dayOfSept1) % 7);
    const openingDate = firstMondayDate < 8 ? firstMondayDate + 7 : firstMondayDate;
    return new Date(year, 8, openingDate);
  }

  function normalizeWeekIdSafe(weekId, defaultYear = null) {
    if (typeof window.normalizeWeekId === 'function' && window.normalizeWeekId !== normalizeWeekIdSafe) {
      return window.normalizeWeekId(weekId, defaultYear);
    }
    if (!weekId) return '';
    const str = String(weekId).trim();
    if (/^\d{4}-W\d{2}$/i.test(str)) return str.toUpperCase();
    const m = str.match(/^W?(\d{1,2})$/i);
    if (m) {
      const academicWeekNo = parseInt(m[1], 10);
      if (academicWeekNo >= 1 && academicWeekNo <= 52) {
        let startYear = defaultYear;
        if (!startYear) {
          const now = new Date();
          startYear = (now.getMonth() >= 8) ? now.getFullYear() : (now.getFullYear() - 1);
        }
        const opening = getSchoolOpeningMondaySafe(startYear);
        const targetMonday = new Date(opening.getTime() + (academicWeekNo - 1) * 7 * 86400000);
        return getISOWeekSafe(targetMonday);
      }
    }
    return str;
  }
  if (!window.normalizeWeekId) window.normalizeWeekId = normalizeWeekIdSafe;
  if (!window.getISOWeek) window.getISOWeek = getISOWeekSafe;

  // MEB Resmi Tatil ve Ara Tatil Takvimi (Masaüstü state.js ile birebir uyumlu)
  const MEB_HOLIDAY_SCHEDULE_FALLBACK = {
    '2026-W47': {
      type: 'midterm_break',
      name: '1. Dönem Ara Tatili',
      shortLabel: '1. Ara Tatil',
      dateRange: '16 Kas - 20 Kas',
      isHoliday: true,
      isBreak: true
    },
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
    '2027-W10': {
      type: 'midterm_break',
      name: '2. Dönem Ara Tatili',
      shortLabel: '2. Ara Tatil',
      dateRange: '08 Mar - 12 Mar',
      isHoliday: true,
      isBreak: true
    }
  };
  if (!window.MEB_HOLIDAY_SCHEDULE) window.MEB_HOLIDAY_SCHEDULE = MEB_HOLIDAY_SCHEDULE_FALLBACK;

  function getDayInWeekSafe(year, week, dayIndex) {
    if (typeof window.getDayInWeek === 'function' && window.getDayInWeek !== getDayInWeekSafe) {
      return window.getDayInWeek(year, week, dayIndex);
    }
    const jan4 = new Date(year, 0, 4);
    const dayOfJan4 = jan4.getDay() || 7;
    const week1Start = new Date(jan4.getTime());
    week1Start.setDate(jan4.getDate() - dayOfJan4 + 1);
    const targetDay = new Date(week1Start.getTime());
    targetDay.setDate(week1Start.getDate() + (week - 1) * 7 + (dayIndex - 1));
    return targetDay;
  }
  if (!window.getDayInWeek) window.getDayInWeek = getDayInWeekSafe;

  function getEducationWeekInfoSafe(weekId) {
    if (typeof window.getEducationWeekInfo === 'function' && window.getEducationWeekInfo !== getEducationWeekInfoSafe) {
      return window.getEducationWeekInfo(weekId);
    }
    if (!weekId) return null;
    const normalized = normalizeWeekIdSafe(weekId);
    const parts = normalized.split('-W');
    if (parts.length !== 2) return null;

    const year = parseInt(parts[0], 10);
    const isoWeekNo = parseInt(parts[1], 10);
    const monday = getDayInWeekSafe(year, isoWeekNo, 1);
    const friday = getDayInWeekSafe(year, isoWeekNo, 5);
    const sunday = getDayInWeekSafe(year, isoWeekNo, 7);
    if (isNaN(monday.getTime())) return null;

    const mMonth = monday.getMonth();
    const startAcademicYear = mMonth >= 8 ? monday.getFullYear() : monday.getFullYear() - 1;
    const academicYearStr = `${startAcademicYear}-${startAcademicYear + 1}`;
    const openingMonday = getSchoolOpeningMondaySafe(startAcademicYear);

    const diffTime = monday.getTime() - openingMonday.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    const diffWeeks = Math.floor(diffDays / 7);

    const monthsTR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    const d1 = String(monday.getDate()).padStart(2, '0');
    const m1 = monthsTR[monday.getMonth()];
    const d2 = String(friday.getDate()).padStart(2, '0');
    const m2 = monthsTR[friday.getMonth()];
    const dateRange = `${d1} ${m1} - ${d2} ${m2}`;

    const holidayMap = window.MEB_HOLIDAY_SCHEDULE || MEB_HOLIDAY_SCHEDULE_FALLBACK;
    const holiday = holidayMap[normalized];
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

    let academicWeekNo = 0;
    if (monday.getTime() >= openingMonday.getTime()) {
      for (let d = new Date(openingMonday.getTime()); d.getTime() <= monday.getTime(); d.setDate(d.getDate() + 7)) {
        const dIso = getISOWeekSafe(d);
        if (!holidayMap[dIso]) {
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
  if (!window.getEducationWeekInfo) window.getEducationWeekInfo = getEducationWeekInfoSafe;

  function formatWeekTRSafe(weekId, formatType) {
    if (typeof window.formatWeekTR === 'function' && window.formatWeekTR !== formatWeekTRSafe) {
      return window.formatWeekTR(weekId, formatType);
    }
    if (!weekId) return '';
    const info = getEducationWeekInfoSafe(weekId);
    if (!info) {
      const parts = String(weekId).split('-W');
      return parts.length === 2 ? `${parts[0]} Yılı, ${parts[1]}. Hafta` : String(weekId);
    }
    if (formatType === 'short') return info.shortLabel;
    if (formatType === 'full') return info.fullLabel;
    if (formatType === 'dates') return info.dateRange;
    return info.label;
  }
  if (!window.formatWeekTR) window.formatWeekTR = formatWeekTRSafe;

  // Masaüstü populateDesktopExamWeekSelect ile birebir aynı MEB hafta seçici doldurucu
  function populateCompanionExamWeekSelect(weekSelect, targetWeekId) {
    if (!weekSelect) return;
    weekSelect.innerHTML = '';

    const rawTarget = targetWeekId || getISOWeekSafe(new Date());
    const targetIso = normalizeWeekIdSafe(rawTarget) || getISOWeekSafe(new Date());
    const currInfo = getEducationWeekInfoSafe(targetIso);
    const now = new Date();
    const startYear = currInfo
      ? parseInt(currInfo.academicYear.split('-')[0], 10)
      : (now.getMonth() >= 8 ? now.getFullYear() : (now.getFullYear() - 1));
    const opening = getSchoolOpeningMondaySafe(startYear);

    const legacyWeekNum = /^W?\d{1,2}$/i.test(String(rawTarget || '').trim())
      ? parseInt(String(rawTarget).replace(/^W/i, ''), 10)
      : null;

    let matched = false;
    for (let k = 1; k <= 40; k++) {
      const monday = new Date(opening.getTime() + (k - 1) * 7 * 86400000);
      const isoWeek = getISOWeekSafe(monday);
      const inf = getEducationWeekInfoSafe(isoWeek);
      if (inf && inf.isMergedContinuation) continue;

      const opt = document.createElement('option');
      opt.value = isoWeek;
      opt.textContent = inf ? inf.label : `${k}. Hafta`;

      const isMatch = (isoWeek === targetIso) ||
        (legacyWeekNum !== null && inf && inf.academicWeekNo === legacyWeekNum);
      if (isMatch) {
        opt.selected = true;
        matched = true;
      }
      weekSelect.appendChild(opt);
    }

    if (!matched && targetIso) {
      const opt = document.createElement('option');
      opt.value = targetIso;
      opt.textContent = formatWeekTRSafe(targetIso);
      opt.selected = true;
      weekSelect.insertBefore(opt, weekSelect.firstChild);
    } else if (!weekSelect.value && weekSelect.options.length > 0) {
      weekSelect.selectedIndex = 0;
    }
  }

  // Ses Sentezleyicileri (Web Audio API - Çevrim Dışı & Sıfır Bağımlılık)
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSuccessBeep() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch (e) {}
  }

  function playCelebrationChime() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.25, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.09 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.38);
      });
    } catch (e) {}
  }

  function playNoticeBeep() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(550, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (e) {}
  }

  // CompanionOmr Çekirdek Nesnesi
  const CompanionOmr = {
    viewState: 'list', // 'list' (2-kolonlu sınavlar) | 'detail' (sınav içeriği, okunan öğrenciler & QR)
    activeExam: null,
    isRanked: false, // Puan üstünlüğü sıralaması uygulandı mı?
    activeStream: null,
    isScanningLoop: false,
    isProcessingFrame: false,
    isTorchOn: false,
    autoAdvance: false,
    scanCooldownUntil: 0,
    currentSensitivity: 'normal',
    activeCardResult: null,
    autoAdvanceTimer: null,
    taskScanSession: null,
    lastTaskThumbs: {},

    // Sınav Oluşturma Sihirbazı Durumu
    wizardType: 'single', // 'single' | 'multi'
    wizardSubjects: [
      { id: 'sub_0', name: 'Türkçe', questionCount: 10 },
      { id: 'sub_1', name: 'Matematik', questionCount: 10 }
    ],
    wizardChoicesCount: 4,
    wizardKey: {},
    wizardActiveSubjId: 'sub_0',

    // Modülü Başlat
    init() {
      this.loadSettings();
      this.ensureActiveExam();
      this.renderHub();
    },

    loadSettings() {
      try {
        const raw = localStorage.getItem(OMR_SETTINGS_KEY);
        if (raw) {
          const s = JSON.parse(raw);
          this.autoAdvance = !!s.autoAdvance;
          this.currentSensitivity = s.sensitivity || 'normal';
        }
      } catch (e) {}
    },

    saveSettings() {
      try {
        localStorage.setItem(OMR_SETTINGS_KEY, JSON.stringify({
          autoAdvance: this.autoAdvance,
          sensitivity: this.currentSensitivity
        }));
      } catch (e) {}
    },

    // Aktif Verileri Çek
    getData() {
      try {
        let raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && ((Array.isArray(parsed.students) && parsed.students.length > 0) || (Array.isArray(parsed.weeklyEvaluations) && parsed.weeklyEvaluations.length > 0))) {
            this._memoryData = parsed;
            return parsed;
          }
        }
        if (this._memoryData && typeof this._memoryData === 'object') {
          return this._memoryData;
        }
        // Ana mobil ve masaüstü veritabanı yedeği (sinif_asistani_state_v3)
        const v3Raw = localStorage.getItem('sinif_asistani_state_v3');
        if (v3Raw) {
          const v3 = JSON.parse(v3Raw);
          if (v3 && typeof v3 === 'object') return v3;
        }
      } catch (e) {
        if (this._memoryData && typeof this._memoryData === 'object') {
          return this._memoryData;
        }
      }
      return { students: [], weeklyEvaluations: [] };
    },

    // Ağır Görsel Verilerini (thumbUrl, questionDetails) RAM Belleğe Alıp localStorage'ı Koru (5MB Kota Kalkanı)
    stripHeavyExamVisuals(data) {
      if (!data || !Array.isArray(data.weeklyEvaluations)) return;
      this.scannedCardImages = this.scannedCardImages || {};
      data.weeklyEvaluations.forEach(ex => {
        if (!ex || typeof ex !== 'object') return;
        if (ex.pdfDataUrl) delete ex.pdfDataUrl;
        if (ex.studentResults && typeof ex.studentResults === 'object') {
          Object.keys(ex.studentResults).forEach(stuKey => {
            const r = ex.studentResults[stuKey];
            if (!r || typeof r !== 'object') return;
            if (r.thumbUrl) {
              this.scannedCardImages[stuKey] = r.thumbUrl;
              delete r.thumbUrl;
            }
            if (r.questionDetails) {
              delete r.questionDetails;
            }
          });
        }
      });
    },

    saveData(data) {
      if (!data || typeof data !== 'object') return;
      this.stripHeavyExamVisuals(data);
      this._memoryData = data;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {
        console.warn('localStorage kota sınırına ulaşıldı, önbellek temizlenip yeniden deneniyor:', e);
        try {
          localStorage.removeItem('sinif_asistani_state_v3');
          if (Array.isArray(data.students)) {
            data.students.forEach(s => {
              if (s && s.photo && s.photo.length > 50000) {
                delete s.photo;
              }
            });
          }
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (retryErr) {
          console.error('State kaydetme hatası (bellek üzerinden devam ediliyor):', retryErr);
        }
      }
    },

    // Sınıf Öğrenci Listesini Al
    getActiveStudents() {
      if (this.activeExam && Array.isArray(this.activeExam.classStudents) && this.activeExam.classStudents.length > 0) {
        return this.activeExam.classStudents;
      }

      const data = this.getData();
      let students = Array.isArray(data.students) && data.students.length > 0 ? data.students : [];
      if (students.length === 0) {
        try {
          const v3 = JSON.parse(localStorage.getItem('sinif_asistani_state_v3') || '{}');
          if (Array.isArray(v3.students) && v3.students.length > 0) {
            students = v3.students;
          }
        } catch (e) {}
      }

      if (students.length === 0 && typeof window !== 'undefined') {
        if (window.stateManager?.state?.students?.length > 0) {
          students = window.stateManager.state.students;
        } else if (window.Companion && typeof window.Companion.getData === 'function') {
          const cd = window.Companion.getData();
          if (Array.isArray(cd.students) && cd.students.length > 0) students = cd.students;
        }
      }
      const activeSection = (this.activeExam && this.activeExam.branch) || (window.Companion && window.Companion.activeSection) || '';

      if (students.length > 0) {
        if (!activeSection) return students;
        const filtered = students.filter(s => {
          if (!s.branch && !s.section && !s.className) return true;
          const b = String(s.branch || s.section || s.className || '').trim().toUpperCase();
          const target = activeSection.trim().toUpperCase();
          const normB = b.replace(/[\/\-\s]/g, '');
          const normT = target.replace(/[\/\-\s]/g, '');
          return normB === normT || b === target;
        });
        if (filtered.length > 0) return filtered;
        return students;
      }

      return [];
    },

    // Sınav içindeki çift öğrenci kayıtlarını (ID + Okul No veya İsim tekrarı) tekilleştir
    deduplicateExamStudentResults(exam) {
      if (!exam || typeof exam !== 'object') return false;
      const students = this.getActiveStudents();
      const beforeKeys = Object.keys(exam.studentResults || {});

      if (window.CloudSync && typeof window.CloudSync.deduplicateExamResults === 'function') {
        window.CloudSync.deduplicateExamResults(exam, students);
      }

      if (exam.studentResults && typeof exam.studentResults === 'object') {
        const cleanResults = {};
        const cleanScores = {};
        const byStudentKey = new Map();

        Object.keys(exam.studentResults).forEach(rawKey => {
          const res = exam.studentResults[rawKey];
          if (!res || typeof res !== 'object') return;

          const sNo = String(res.studentNo || res.studentNumber || '').trim();
          const sName = String(res.studentName || '').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');

          const matchedStu = students.find(s =>
            String(s.id) === String(rawKey) ||
            (res.studentId && String(s.id) === String(res.studentId)) ||
            (sNo && sNo !== '-' && String(s.number || '').trim() === sNo) ||
            (sNo && sNo !== '-' && parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(sNo, 10)) ||
            (!isNaN(parseInt(rawKey, 10)) && parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(rawKey, 10)) ||
            (sName && `${s.name || ''} ${s.surname || ''}`.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ') === sName)
          );

          const canonicalId = matchedStu ? String(matchedStu.id) : String(res.studentId || rawKey);
          const isGenericName = !sName || sName === 'öğrenci' || sName.startsWith('öğrenci ') || sName.startsWith('form ') || sName.startsWith('eşleştirilemedi');
          const dedupGroupKey = matchedStu
            ? `stu_${matchedStu.id}`
            : (sNo && sNo !== '-' ? `no_${parseInt(sNo, 10) || sNo}` : (!isGenericName ? `name_${sName}` : `id_${canonicalId}`));

          if (res.thumbUrl) {
            this.scannedCardImages = this.scannedCardImages || {};
            this.scannedCardImages[canonicalId] = res.thumbUrl;
          }

          const enrichedRes = {
            ...res,
            studentId: canonicalId,
            studentName: matchedStu ? `${matchedStu.name || ''} ${matchedStu.surname || ''}`.trim() : (res.studentName || 'Öğrenci'),
            studentNo: matchedStu && matchedStu.number ? matchedStu.number : (res.studentNo || res.studentNumber || '-')
          };
          delete enrichedRes.thumbUrl;
          delete enrichedRes.questionDetails;

          const existing = byStudentKey.get(dedupGroupKey);
          if (!existing) {
            byStudentKey.set(dedupGroupKey, { canonicalId, res: enrichedRes });
          } else {
            const oldTime = new Date(existing.res.updatedAt || 0).getTime() || 0;
            const newTime = new Date(enrichedRes.updatedAt || 0).getTime() || 0;
            const preferNew = (newTime > oldTime) ||
              (newTime === oldTime && String(rawKey) === String(canonicalId));
            if (preferNew) {
              byStudentKey.set(dedupGroupKey, { canonicalId, res: enrichedRes });
            }
          }
        });

        byStudentKey.forEach(({ canonicalId, res }) => {
          cleanResults[canonicalId] = res;
          if (res.score !== undefined) {
            cleanScores[canonicalId] = res.score;
          } else if (exam.examScores && exam.examScores[canonicalId] !== undefined) {
            cleanScores[canonicalId] = exam.examScores[canonicalId];
          }
        });

        exam.studentResults = cleanResults;
        exam.examScores = cleanScores;
      }

      const afterKeys = Object.keys(exam.studentResults || {});
      return beforeKeys.length !== afterKeys.length || beforeKeys.some((k, idx) => k !== afterKeys[idx]);
    },

    // Aktif Sınavı Güvenle Sağla
    ensureActiveExam() {
      const data = this.getData();
      const exams = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations : [];
      if (exams.length > 0) {
        let lastId = null;
        try {
          lastId = localStorage.getItem('companion_last_active_exam_id');
        } catch(e) {}

        let matched = null;
        if (this.activeExam) {
          matched = exams.find(e => String(e.id) === String(this.activeExam.id));
        }
        if (!matched && lastId) {
          matched = exams.find(e => String(e.id) === String(lastId));
        }
        // Eğer eşleşme yoksa, çoklu dersli (Ai5 vb.) veya en son oluşturulan sınava öncelik ver
        this.activeExam = matched || exams.find(e => e.isMultiSubject && Array.isArray(e.subjects) && e.subjects.length > 0) || exams[0];
        if (this.activeExam) {
          try {
            localStorage.setItem('companion_last_active_exam_id', this.activeExam.id);
          } catch(e) {}
        }
      }
    },

    // ==========================================================================
    // EKRAN VE GÖRÜNÜM GEÇİŞLERİ
    // ==========================================================================

    openExam(examId) {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId));
      if (exam) {
        this.scanContext = 'exam';
        this.activeTaskScanId = null;
        this.activeExam = exam;
        try {
          localStorage.setItem('companion_last_active_exam_id', exam.id);
        } catch(e) {}
        this.viewState = 'detail';
        this.isRanked = false; // Yeni açıldığında varsayılan okuma sırası
        this.renderHub();
        if (window.Companion) window.Companion.vibrate(15);
      }
    },

    backToExamsList() {
      this.scanContext = 'exam';
      this.activeTaskScanId = null;
      this.viewState = 'list';
      this.isRanked = false;
      this.renderHub();
      if (window.Companion) window.Companion.vibrate(15);
    },

    switchOmrSectionTab(tabName) {
      this.omrSectionTab = tabName === 'task_tests' ? 'task_tests' : 'exams';
      this.scanContext = this.omrSectionTab === 'task_tests' ? 'task_test' : 'exam';
      this.activeTaskScanId = null;
      if (this.omrSectionTab === 'task_tests') {
        this.viewState = 'list';
      }
      this.renderHub();
      if (window.Companion) window.Companion.vibrate(15);
    },

    setTaskTestsFilter(filterVal) {
      this.taskTestsFilter = filterVal === 'completed' ? 'completed' : 'pending';
      this.renderHub();
      if (window.Companion) window.Companion.vibrate(12);
    },

    getSectionTaskTestsData() {
      const data = this.getData();
      const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
      const templates = Array.isArray(data.taskTestTemplates) ? data.taskTestTemplates : [];
      const tplMap = new Map(templates.filter(t => t && t.id).map(t => [String(t.id), t]));
      const activeStudents = this.getActiveStudents();
      const activeStudentIdSet = new Set(activeStudents.map(s => String(s.id)));
      const allStudents = Array.isArray(data.students) ? data.students : activeStudents;
      const stuMap = new Map(allStudents.filter(s => s && s.id).map(s => [String(s.id), s]));

      const testTasks = allTasks.filter(t => {
        if (!t || t.taskType !== 'test') return false;
        if (activeStudentIdSet.size > 0 && !activeStudentIdSet.has(String(t.studentId))) return false;
        return stuMap.has(String(t.studentId));
      });

      const pending = testTasks.filter(t => t.status !== 'completed');
      const completed = testTasks.filter(t => t.status === 'completed');
      return { data, testTasks, pending, completed, tplMap, stuMap, activeStudents, allStudents };
    },

    renderOmrModeTabsHTML(examsCount, pendingTasksCount, completedTasksCount) {
      const curTab = this.omrSectionTab === 'task_tests' ? 'task_tests' : 'exams';
      const totalTaskTests = pendingTasksCount + completedTasksCount;
      const badgeText = pendingTasksCount > 0 ? `${pendingTasksCount} Bekleyen` : `${totalTaskTests}`;
      return `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: rgba(15, 23, 42, 0.55); padding: 4px; border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.1); margin-bottom: 12px;">
          <button type="button" onclick="window.CompanionOmr.switchOmrSectionTab('exams')" style="border: none; border-radius: 9px; padding: 8px 10px; font-size: 12px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; background: ${curTab === 'exams' ? 'linear-gradient(135deg, #4f46e5, #6366f1)' : 'transparent'}; color: ${curTab === 'exams' ? '#ffffff' : '#cbd5e1'};">
            <span>📊 Haftalık Sınavlar (${examsCount})</span>
          </button>
          <button type="button" onclick="window.CompanionOmr.switchOmrSectionTab('task_tests')" style="border: none; border-radius: 9px; padding: 8px 10px; font-size: 12px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; background: ${curTab === 'task_tests' ? 'linear-gradient(135deg, #059669, #10b981)' : 'transparent'}; color: ${curTab === 'task_tests' ? '#ffffff' : '#cbd5e1'};">
            <span>🎯 Görev Testleri (${badgeText})</span>
          </button>
        </div>
      `;
    },

    renderHub() {
      const container = document.getElementById('view-omr');
      if (!container) return;

      if (this.omrSectionTab === 'task_tests') {
        this.renderTaskTestsHubView(container);
      } else if (this.viewState === 'detail' && this.activeExam) {
        this.renderExamDetailView(container);
      } else {
        this.renderExamsListView(container);
      }

      if (window.Companion) window.Companion.renderIcons();
    },

    // ==========================================================================
    // 1. SINAVLAR LİSTESİ (2 KOLONLU KART IZGARASI)
    // ==========================================================================

    renderExamsListView(container) {
      const data = this.getData();
      const exams = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations : [];
      let anyDeduped = false;
      exams.forEach(ex => {
        if (this.deduplicateExamStudentResults(ex)) anyDeduped = true;
      });
      if (anyDeduped) this.saveData(data);
      const students = this.getActiveStudents();
      const totalStudents = students.length || 1;
      const taskStats = this.getSectionTaskTestsData();

      container.innerHTML = `
        <!-- Üst Gezinme Barı -->
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <button type="button" class="c-icon-btn" onclick="window.Companion.showView('dashboard')">
              <i data-lucide="arrow-left" style="width: 20px; height: 20px;"></i>
            </button>
            <div>
              <h2 style="font-size: 18px; font-weight: 800; color: #ffffff; line-height: 1.2;">Optik Okuyucu</h2>
              <span style="font-size: 11px; color: #93c5fd;">${exams.length} Sınav • ${taskStats.testTasks.length} Görev Testi</span>
            </div>
          </div>
          <button type="button" class="c-btn-primary" style="padding: 7px 12px; font-size: 12.5px; gap: 6px; background: linear-gradient(135deg, #4f46e5, #6366f1);" onclick="window.CompanionOmr.openCreateExamModal()">
            <i data-lucide="plus" style="width: 16px; height: 16px;"></i>
            <span>Yeni Sınav</span>
          </button>
        </div>

        ${this.renderOmrModeTabsHTML(exams.length, taskStats.pending.length, taskStats.completed.length)}

        <!-- Bilgi Rozeti -->
        <div class="c-behavior-tip-box" style="margin-bottom: 14px;">
          <i data-lucide="sparkles" style="width: 16px; height: 16px; color: #fbbf24; flex-shrink: 0;"></i>
          <span>Bir sınava tıklayarak detayını açın ve en alttaki QR simgesiyle formları okutun.</span>
        </div>

        <!-- 2 Kolonlu Sınav Kartları Izgarası -->
        ${exams.length === 0 ? `
          <div class="c-setup-card" style="text-align: center; padding: 36px 16px; margin-top: 10px;">
            <div class="c-card-icon-wrap primary" style="width: 54px; height: 54px; margin: 0 auto 12px;">
              <i data-lucide="file-plus" style="width: 26px; height: 26px;"></i>
            </div>
            <h3 style="font-size: 15px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">Henüz Sınav Bulunmuyor</h3>
            <p style="font-size: 12px; color: #64748b; margin-bottom: 16px;">
              Masaüstünden hazırladığınız sınavları çekebilir veya hemen yeni bir sınav oluşturabilirsiniz.
            </p>
            <button type="button" class="c-btn-primary" style="margin: 0 auto;" onclick="window.CompanionOmr.openCreateExamModal()">
              <i data-lucide="plus" style="width: 16px; height: 16px;"></i>
              <span>Sınav Oluşturma Sihirbazı</span>
            </button>
          </div>
        ` : `
          <div class="c-exam-grid-2col">
            ${exams.map(exam => {
              const scannedCount = Object.keys(exam.studentResults || {}).length;
              const isMulti = !!(exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0);
              const weekLabel = exam.weekId ? (typeof window.formatWeekTR === 'function' ? window.formatWeekTR(exam.weekId, 'compact') : `${exam.weekId}. Hafta`) : 'Genel';
              const metaText = isMulti 
                ? `📚 ${exam.subjects.length} Ders • ${exam.totalQuestions || 40}S` 
                : `📄 ${exam.totalQuestions || 20} Soru • ${exam.choicesCount || 4} Şık`;

              return `
                <div class="c-exam-card-mini" onclick="window.CompanionOmr.openExam('${exam.id}')">
                  <div>
                    <div class="c-exam-card-header">
                      <span class="c-exam-week-tag">${weekLabel}</span>
                      <div style="display: flex; gap: 2px;" onclick="event.stopPropagation();">
                        <button type="button" class="c-icon-btn" style="width: 24px; height: 24px; padding: 0; background: transparent;" title="Optik Form Yazdır" onclick="window.CompanionOmr.openMobileOpticalPrintModal('${exam.id}')">
                          <i data-lucide="printer" style="width: 13px; height: 13px; color: #10b981;"></i>
                        </button>
                        <button type="button" class="c-icon-btn" style="width: 24px; height: 24px; padding: 0; background: transparent;" title="Optik Form ve Cevap Anahtarını Düzenle" onclick="window.CompanionOmr.openExamSettingsModal('${exam.id}')">
                          <i data-lucide="sliders-horizontal" style="width: 13px; height: 13px; color: #6366f1;"></i>
                        </button>
                        <button type="button" class="c-icon-btn" style="width: 24px; height: 24px; padding: 0; background: transparent;" title="Sınavı Sil" onclick="window.CompanionOmr.promptDeleteExam('${exam.id}')">
                          <i data-lucide="trash-2" style="width: 13px; height: 13px; color: #94a3b8;"></i>
                        </button>
                      </div>
                    </div>
                    <div class="c-exam-card-title">${exam.examName}</div>
                    <div class="c-exam-meta-pill">${metaText}</div>
                  </div>
                  <div class="c-exam-card-footer">
                    <span class="c-exam-scanned-badge ${scannedCount === 0 ? 'empty' : ''}">
                      <i data-lucide="users" style="width: 11px; height: 11px;"></i>
                      <span>${scannedCount} / ${totalStudents}</span>
                    </span>
                    <i data-lucide="chevron-right" style="width: 14px; height: 14px; color: #94a3b8;"></i>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      `;
    },

    // ==========================================================================
    // 2. SINAV DETAY VE OKUMA EKRANI (EN ALTTA QR VE KAYDET BUTONLARI)
    // ==========================================================================

    renderExamDetailView(container) {
      const exam = this.activeExam;
      if (this.deduplicateExamStudentResults(exam)) {
        const data = this.getData();
        const idx = (data.weeklyEvaluations || []).findIndex(e => String(e.id) === String(exam.id));
        if (idx >= 0) {
          data.weeklyEvaluations[idx] = exam;
          this.saveData(data);
        }
      }
      const students = this.getActiveStudents();
      const studentResults = exam.studentResults || {};
      const scannedKeys = Object.keys(studentResults);
      const totalStudents = students.length || 1;
      const scannedCount = scannedKeys.length;
      const percent = Math.min(100, Math.round((scannedCount / totalStudents) * 100));

      const isMulti = !!(exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0);
      const weekLabel = exam.weekId ? (typeof window.formatWeekTR === 'function' ? window.formatWeekTR(exam.weekId, 'compact') : `${exam.weekId}. Hafta`) : 'Genel';
      const penaltyText = exam.wrongAffects ? `Net Hesabı (${exam.penaltyRate || 4}Y=1D)` : 'Net Hesabı Yok';

      // Öğrenci listesini hazırla
      let studentListItems = scannedKeys.map(stuId => {
        const res = studentResults[stuId];
        const sNo = String(res.studentNo || res.studentNumber || '').trim();
        const stu = students.find(s =>
          String(s.id) === String(stuId) ||
          (sNo && sNo !== '-' && String(s.number || '').trim() === sNo) ||
          (sNo && sNo !== '-' && parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(sNo, 10))
        ) || { name: res.studentName || 'Öğrenci', surname: '', number: res.studentNo || '-' };
        return {
          studentId: stuId,
          stu: stu,
          res: res,
          score: Number(res.score || 0),
          net: Number(res.net || 0),
          time: new Date(res.updatedAt || 0).getTime()
        };
      });

      // Sıralama Mantığı:
      // Puan Üstünlüğü (isRanked === true) -> Masaüstü ile birebir aynı: puan (azalan), net (azalan), ad (A-Z)
      // Eşit puanlı öğrencilere aynı başarı sırası verilir (Standart yarışma sıralaması: 1, 1, 3...)
      // Okunma Sırası (isRanked === false) -> En son okunan en üstte
      if (this.isRanked) {
        studentListItems.sort((a, b) => {
          if (Math.abs(b.score - a.score) > 0.001) return b.score - a.score;
          if (Math.abs(b.net - a.net) > 0.001) return b.net - a.net;
          const nameA = `${a.stu.name || ''} ${a.stu.surname || ''}`.trim();
          const nameB = `${b.stu.name || ''} ${b.stu.surname || ''}`.trim();
          return nameA.localeCompare(nameB, 'tr');
        });
        let currentRank = 1;
        studentListItems.forEach((item, idx) => {
          if (idx > 0 && (studentListItems[idx - 1].score - item.score) > 0.001) {
            currentRank = idx + 1;
          }
          item.rank = currentRank;
        });
      } else {
        studentListItems.sort((a, b) => b.time - a.time);
      }

      container.innerHTML = `
        <!-- Üst Bar: Geri Dönüş ve Sınav Başlığı -->
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <button type="button" class="c-icon-btn" onclick="window.CompanionOmr.backToExamsList()">
              <i data-lucide="arrow-left" style="width: 20px; height: 20px;"></i>
            </button>
            <div>
              <h2 style="font-size: 17px; font-weight: 800; color: #ffffff; line-height: 1.2;">${exam.examName}</h2>
              <span style="font-size: 11px; color: #93c5fd;">${weekLabel} • ${exam.totalQuestions} Soru ${isMulti ? '• Çok Dersli' : ''}</span>
            </div>
          </div>
          <div style="display: flex; gap: 6px;">
            <button type="button" class="c-icon-btn" title="Optik Form Yazdır" onclick="window.CompanionOmr.openMobileOpticalPrintModal('${exam.id}')">
              <i data-lucide="printer" style="width: 18px; height: 18px; color: #34d399;"></i>
            </button>
            <button type="button" class="c-icon-btn" title="Optik Form & Cevap Anahtarını Düzenle" onclick="window.CompanionOmr.openExamSettingsModal('${exam.id}')">
              <i data-lucide="sliders-horizontal" style="width: 18px; height: 18px; color: #93c5fd;"></i>
            </button>
          </div>
        </div>

        <!-- Sınav Detay Bilgi Kartı -->
        <div class="c-exam-detail-header-card">
          <div class="c-exam-detail-pills">
            <span class="c-detail-pill primary">${exam.totalQuestions} Soru</span>
            <span class="c-detail-pill">${exam.choicesCount || 4} Şıklı</span>
            <span class="c-detail-pill">⏱️ ${exam.duration || 40} Dk</span>
            <span class="c-detail-pill">${penaltyText}</span>
          </div>

          ${isMulti ? `
            <div style="display: flex; gap: 5px; flex-wrap: wrap; margin-bottom: 8px;">
              ${exam.subjects.map(s => `
                <span class="c-subject-pill active" style="font-size: 10.5px; padding: 2px 7px;">
                  📚 ${s.name} (${s.questionCount}S)
                </span>
              `).join('')}
            </div>
          ` : ''}

          <!-- İlerleme Çubuğu -->
          <div style="display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 700; margin-bottom: 4px;">
            <span style="color: #475569;">Okuma Durumu</span>
            <span style="color: #4f46e5;">${scannedCount} / ${totalStudents} Öğrenci (%${percent})</span>
          </div>
          <div class="c-omr-progress-bar" style="height: 8px; border-radius: 999px;">
            <div class="c-omr-progress-fill" style="width: ${percent}%;"></div>
          </div>

          <!-- Hızlı Optik Müdahale & Yazdırma Çubuğu -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid #e2e8f0;">
            <button type="button" class="c-btn-secondary" style="font-size: 11px; padding: 7px 8px; justify-content: center; font-weight: 700; color: #4f46e5; border-color: #c7d2fe; background: #eef2ff;" onclick="window.CompanionOmr.openExamSettingsModal('${exam.id}')">
              <i data-lucide="sliders-horizontal" style="width: 14px; height: 14px;"></i>
              <span>Optik & Anahtar</span>
            </button>
            <button type="button" class="c-btn-secondary" style="font-size: 11px; padding: 7px 8px; justify-content: center; font-weight: 700; color: #059669; border-color: #a7f3d0; background: #ecfdf5;" onclick="window.CompanionOmr.openMobileOpticalPrintModal('${exam.id}')">
              <i data-lucide="printer" style="width: 14px; height: 14px;"></i>
              <span>Optik Form Yazdır</span>
            </button>
          </div>
        </div>

        <!-- Taranan Öğrenciler Başlığı ve Sıralama Seçicisi -->
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 10px; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <span style="font-size: 14px; font-weight: 800; color: #ffffff;">Taranan Öğrenciler (${scannedCount})</span>
            <div style="display: inline-flex; align-items: center; background: rgba(15, 23, 42, 0.45); border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 999px; padding: 2px; gap: 2px;">
              <button type="button" onclick="window.CompanionOmr.setScannedSortMode('time')" style="border: none; cursor: pointer; font-size: 10.5px; font-weight: 800; padding: 3px 8px; border-radius: 999px; transition: all 0.15s; background: ${!this.isRanked ? 'rgba(255, 255, 255, 0.22)' : 'transparent'}; color: ${!this.isRanked ? '#ffffff' : '#cbd5e1'};">
                Okunma
              </button>
              <button type="button" onclick="window.CompanionOmr.setScannedSortMode('score')" style="border: none; cursor: pointer; font-size: 10.5px; font-weight: 800; padding: 3px 8px; border-radius: 999px; transition: all 0.15s; background: ${this.isRanked ? '#fbbf24' : 'transparent'}; color: ${this.isRanked ? '#78350f' : '#cbd5e1'};">
                🏆 Puan
              </button>
            </div>
          </div>
          ${scannedCount > 0 ? `
            <button type="button" class="c-btn-secondary" style="padding: 3px 8px; font-size: 11px; color: #ef4444;" onclick="window.CompanionOmr.clearAllResults()">
              Temizle
            </button>
          ` : ''}
        </div>

        <!-- Taranan Öğrenciler Listesi -->
        <div class="c-scanned-list-wrap">
          ${scannedCount === 0 ? `
            <div class="c-setup-card" style="text-align: center; padding: 30px 16px;">
              <i data-lucide="qr-code" style="width: 36px; height: 36px; color: #94a3b8; margin: 0 auto 8px;"></i>
              <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">Henüz Form Okunmadı</div>
              <div style="font-size: 11.5px; color: #64748b; line-height: 1.4;">
                Öğrencilerin optik formlarını veya QR kodlarını okutmak için aşağıdaki <strong>QR / Form Tara</strong> butonuna dokunun.
              </div>
            </div>
          ` : `
            ${studentListItems.map((item, index) => {
              const { studentId, stu, res, score, net } = item;
              const rankNum = this.isRanked ? (item.rank || (index + 1)) : (index + 1);
              let rankBadgeClass = '';
              let rankText = `#${rankNum}`;

              if (this.isRanked) {
                if (rankNum === 1) { rankBadgeClass = 'gold'; rankText = '🥇'; }
                else if (rankNum === 2) { rankBadgeClass = 'silver'; rankText = '🥈'; }
                else if (rankNum === 3) { rankBadgeClass = 'bronze'; rankText = '🥉'; }
                else if (rankNum <= 5) { rankBadgeClass = 'top5'; rankText = `🎖️ ${rankNum}.`; }
              }

              const fullNameWords = `${stu.name || ''} ${stu.surname || ''}`.trim().split(/\s+/).filter(Boolean);
              const initials = fullNameWords.length > 1
                ? (fullNameWords[0][0] + fullNameWords[fullNameWords.length - 1][0])
                : ((stu.name || 'Ö')[0] || 'Ö');
              
              // Çok dersli özet
              let subSummaryText = `No: ${stu.number || '-'} • ${res.correct || 0}D ${res.wrong || 0}Y ${res.blank || 0}B`;
              if (res.subjectBreakdown && Object.keys(res.subjectBreakdown).length > 0) {
                const subSummaries = Object.values(res.subjectBreakdown).map(sb => `${sb.subjectName || 'Ders'}: ${sb.correct || 0}D`).join(' • ');
                subSummaryText += ` • <span style="color: #4f46e5;">${subSummaries}</span>`;
              }

              return `
                <div class="c-student-scan-card ${this.isRanked && rankNum <= 5 ? `rank-${rankNum}` : ''}">
                  <div class="c-student-scan-info">
                    ${this.isRanked ? `
                      <div class="c-rank-badge-item ${rankBadgeClass}">${rankText}</div>
                    ` : `
                      <div class="c-scan-card-avatar">${initials.toUpperCase()}</div>
                    `}
                    <div class="c-scan-card-details">
                      <div class="c-scan-card-name">${stu.name} ${stu.surname || ''}</div>
                      <div class="c-scan-card-sub">${subSummaryText}</div>
                    </div>
                  </div>
                  <div class="c-student-scan-score-box">
                    <div class="c-scan-card-score">${score.toFixed(1)} P</div>
                    <div class="c-scan-card-net">${net.toFixed(1)} Net</div>
                  </div>
                  <div style="display: flex; gap: 4px; align-items: center; flex-shrink: 0;">
                    <button type="button" class="c-icon-btn" style="width: 28px; height: 28px; background: rgba(99, 102, 241, 0.15); border: 1px solid rgba(99, 102, 241, 0.35);" title="Optik Form Görseli ve Noktaları Gör" onclick="window.CompanionOmr.openOpticalPreviewModal('${studentId}')">
                      <i data-lucide="eye" style="width: 14px; height: 14px; color: #818cf8;"></i>
                    </button>
                    <button type="button" class="c-icon-btn" style="width: 28px; height: 28px;" title="Sil" onclick="window.CompanionOmr.deleteResult('${studentId}')">
                      <i data-lucide="trash-2" style="width: 14px; height: 14px; color: #94a3b8;"></i>
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          `}
        </div>

        <!-- Sabit Alt Eylem Çubuğu: Masaüstüne Gönder & Akıllı / Canlı Tara -->
        <div class="c-omr-sticky-actions">
          <button type="button" class="c-btn-save-results" onclick="window.CompanionOmr.sendResultsToDesktop()" style="background: linear-gradient(135deg, #059669, #10b981); box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35); flex: 1.25; justify-content: center;" title="Okunan tüm optik sonuçları masaüstüne aktar">
            <i data-lucide="cloud-upload" style="width: 18px; height: 18px;"></i>
            <span>Masaüstüne Gönder${scannedCount > 0 ? ` (${scannedCount})` : ''}</span>
          </button>

          <div style="display: flex; gap: 6px; flex: 1.3;">
            <button type="button" class="c-btn-qr-scan-bottom" style="flex: 1;" onclick="window.CompanionOmr.openCamera()" title="Google Akıllı Belge Tarayıcı (CamScanner Kalitesinde)">
              <i data-lucide="sparkles" style="width: 20px; height: 20px; color: #a5b4fc;"></i>
              <span>Akıllı Tara</span>
            </button>
            <button type="button" class="c-icon-btn" style="width: 48px; height: 48px; background: rgba(30, 41, 59, 0.85); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" onclick="window.CompanionOmr.openLiveCamera()" title="Canlı Kamera Vizörü">
              <i data-lucide="camera" style="width: 20px; height: 20px; color: #94a3b8;"></i>
            </button>
          </div>
        </div>
      `;
    },

    // ==========================================================================
    // SONUÇLARI TOPLU OLARAK MASAÜSTÜNE GÖNDER VE SIRALAMA OLUŞTUR
    // ==========================================================================

    async sendResultsToDesktop() {
      if (!this.activeExam) return;

      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.activeExam.id));
      if (!exam) return;

      this.deduplicateExamStudentResults(exam);

      const studentResults = exam.studentResults || {};
      const count = Object.keys(studentResults).length;

      if (count === 0) {
        if (window.Companion) {
          window.Companion.vibrate([40, 40]);
          window.Companion.showToast('⚠️ Henüz taranmış öğrenci sonucu bulunmuyor.');
        } else {
          alert('Henüz taranmış öğrenci sonucu bulunmuyor.');
        }
        return;
      }

      if (window.Companion && typeof window.Companion.showToast === 'function') {
        window.Companion.showToast('🚀 Sonuçlar masaüstüne aktarılıyor...');
      }

      // Puan üstünlüğüne göre bayrağı aç
      this.isRanked = true;

      // Yerel hafızaya kaydet
      exam.updatedAt = new Date().toISOString();
      this.saveData(data);
      this.activeExam = exam;

      // Kutlama sesi & titreşim
      playCelebrationChime();
      if (window.Companion) window.Companion.vibrate([30, 40, 50, 60]);

      // Buluta ve masaüstüne TEK BİR PAKETTE toplu olarak fırlat!
      if (window.CloudSync) {
        try {
          await window.CloudSync.pushExam(exam);
          if (typeof window.CloudSync.pushLiveExamResults === 'function') {
            await window.CloudSync.pushLiveExamResults(exam, 'terminal');
          }
        } catch (e) {
          console.error('Masaüstüne toplu optik gönderim hatası:', e);
        }
      }

      // Ekranı güncelle (puan üstünlüğü madalyalarıyla listelenir)
      this.renderHub();

      if (window.Companion) {
        window.Companion.showToast(`✅ ${count} öğrencinin sınav sonucu masaüstüne aktarıldı!`, 'success');
      }
    },

    // Geriye dönük uyumluluk
    async saveAndRankResults() {
      return this.sendResultsToDesktop();
    },

    // ==========================================================================
    // 3. SINAV OLUŞTURMA SİHİRBAZI MODAL YÖNETİMİ
    // ==========================================================================

    openCreateExamModal() {
      const modal = document.getElementById('companion-exam-wizard-modal');
      if (!modal) return;

      // Durumu sıfırla
      this.wizardType = 'single';
      this.wizardChoicesCount = 4;
      this.wizardKey = {};
      this.wizardSubjects = [
        { id: 'sub_0', name: 'Türkçe', questionCount: 10 },
        { id: 'sub_1', name: 'Matematik', questionCount: 10 }
      ];
      this.wizardActiveSubjId = 'sub_0';

      // Sınıf Öğretmeni mi kontrol et: Eğer sınıf öğretmeni ise şube sorulmaz!
      const isClassTeacher = (window.Companion && typeof window.Companion.isClassTeacher === 'function' && window.Companion.isClassTeacher()) ||
                             (window.Companion && window.Companion.profile && (window.Companion.profile.isClassTeacher || (window.Companion.profile.branch && window.Companion.profile.branch.includes('Sınıf Öğretmeni')))) ||
                             (this.getData().educationLevel === 'primary');

      const branchGroup = document.getElementById('wizard-branch-group');
      const branchWeekRow = document.getElementById('wizard-branch-week-row');

      if (isClassTeacher) {
        if (branchGroup) branchGroup.style.display = 'none';
        if (branchWeekRow) branchWeekRow.style.gridTemplateColumns = '1fr';
      } else {
        if (branchGroup) branchGroup.style.display = 'block';
        if (branchWeekRow) branchWeekRow.style.gridTemplateColumns = '1fr 1.5fr';

        // Şube Seçicisini Doldur (Sadece Branş Öğretmenleri İçin)
        const sectionSelect = document.getElementById('wizard-exam-section');
        if (sectionSelect) {
          const sections = (window.Companion && window.Companion.profile && window.Companion.profile.sections) || ['5-A', '6-A', '7-A', '8-A'];
          sectionSelect.innerHTML = sections.map(s => `
            <option value="${s}" ${s === (window.Companion && window.Companion.activeSection) ? 'selected' : ''}>${s} Şubesi</option>
          `).join('');
        }
      }

      // Hafta Seçicisini Doldur (Masaüstü ile birebir MEB Eğitim Haftası + Tatil Eşleşmesi)
      const weekSelect = document.getElementById('wizard-exam-week');
      if (weekSelect) {
        populateCompanionExamWeekSelect(weekSelect, getISOWeekSafe(new Date()));
      }

      // Mevcut Sınavdan Çoğaltma Seçicisini Doldur
      const cloneSection = document.getElementById('wizard-clone-section');
      const cloneSelect = document.getElementById('wizard-clone-exam');
      const cloneKeyRow = document.getElementById('wizard-clone-key-row');
      const cloneKeyCheck = document.getElementById('wizard-clone-answer-key');
      if (cloneKeyRow) cloneKeyRow.style.display = 'none';
      if (cloneKeyCheck) cloneKeyCheck.checked = false;

      if (cloneSelect) {
        const allExams = Array.isArray(this.getData().weeklyEvaluations) ? this.getData().weeklyEvaluations : [];
        if (allExams.length === 0) {
          if (cloneSection) cloneSection.style.display = 'none';
        } else {
          if (cloneSection) cloneSection.style.display = 'block';
          cloneSelect.innerHTML = '<option value="">— Sıfırdan Yeni Sınav Oluştur —</option>' +
            allExams.map(ex => {
              const isM = !!(ex.isMultiSubject && Array.isArray(ex.subjects) && ex.subjects.length > 0);
              const qInfo = isM ? `${ex.subjects.length} Ders / ${ex.totalQuestions || 40}S` : `${ex.totalQuestions || 20} Soru`;
              const wLabel = ex.weekId ? formatWeekTRSafe(ex.weekId, 'short') : '';
              const meta = [wLabel, qInfo].filter(Boolean).join(' • ');
              const safeName = String(ex.examName || 'İsimsiz Sınav').replace(/</g, '&lt;').replace(/>/g, '&gt;');
              return `<option value="${ex.id}">${safeName} (${meta})</option>`;
            }).join('');
          cloneSelect.value = '';
        }
      }

      // Form elemanlarını sıfırla
      const nameInput = document.getElementById('wizard-exam-name');
      if (nameInput) nameInput.value = '';

      const durInput = document.getElementById('wizard-exam-duration');
      if (durInput) durInput.value = 40;

      const wrongAffCheck = document.getElementById('wizard-wrong-affects');
      if (wrongAffCheck) wrongAffCheck.checked = false;
      const penaltyRow = document.getElementById('wizard-penalty-row');
      if (penaltyRow) penaltyRow.style.display = 'none';

      // Tip ve Soru Sayısı
      this.wizardSelectType('single');
      this.wizardSelectChoicesCount(4);

      modal.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    // Taranan öğrenciler listesinde sıralama modunu değiştir (Okunma Sırası / Puan Üstünlüğü)
    setScannedSortMode(mode) {
      this.isRanked = (mode === 'score');
      this.renderHub();
    },

    // Mevcut sınavın cevap anahtarını sihirbaza kopyala
    wizardApplyClonedAnswerKey(sourceExam) {
      this.wizardKey = {};
      if (!sourceExam) return;
      const srcKey = sourceExam.answerKey || {};
      const isMulti = !!(sourceExam.isMultiSubject && Array.isArray(sourceExam.subjects) && sourceExam.subjects.length > 0);
      if (isMulti) {
        let cumulative = 0;
        this.wizardSubjects.forEach((subj, idx) => {
          const origSubj = sourceExam.subjects[idx] || {};
          const origSubjKey = origSubj.answerKey || {};
          for (let qi = 1; qi <= subj.questionCount; qi++) {
            const globalQ = cumulative + qi;
            const ans = origSubjKey[qi] ||
              srcKey[`${origSubj.id}_${qi}`] ||
              srcKey[`${origSubj.name}_${qi}`] ||
              srcKey[globalQ];
            if (ans) {
              this.wizardKey[`${subj.id}_${qi}`] = ans;
              this.wizardKey[`${subj.name}_${qi}`] = ans;
              this.wizardKey[globalQ] = ans;
            }
          }
          cumulative += subj.questionCount;
        });
      } else {
        const totalQ = sourceExam.totalQuestions || 20;
        for (let q = 1; q <= totalQ; q++) {
          if (srcKey[q]) this.wizardKey[q] = srcKey[q];
        }
      }
    },

    // Sihirbazda mevcut bir sınavı şablon olarak çek
    wizardCloneFromExam(examId) {
      const cloneKeyRow = document.getElementById('wizard-clone-key-row');
      const cloneKeyCheck = document.getElementById('wizard-clone-answer-key');

      if (!examId) {
        if (cloneKeyRow) cloneKeyRow.style.display = 'none';
        if (cloneKeyCheck) cloneKeyCheck.checked = false;
        this.wizardKey = {};
        this.wizardRenderAnswerKeyGrid();
        return;
      }

      const allExams = Array.isArray(this.getData().weeklyEvaluations) ? this.getData().weeklyEvaluations : [];
      const src = allExams.find(e => String(e.id) === String(examId));
      if (!src) return;

      // 1. Yeni sınav adı (pratik yeniden adlandırma için odaklanıp seçili gelir)
      const nameInput = document.getElementById('wizard-exam-name');
      if (nameInput) {
        nameInput.value = `${src.examName || 'Sınav'} (Kopya)`;
      }

      // 2. Süre ve Şube
      const durInput = document.getElementById('wizard-exam-duration');
      if (durInput) durInput.value = src.duration || 40;

      const sectionSelect = document.getElementById('wizard-exam-section');
      if (sectionSelect && src.branch) {
        const hasOpt = Array.from(sectionSelect.options).some(o => o.value === src.branch);
        if (hasOpt) sectionSelect.value = src.branch;
      }

      // 3. Net Hesabı ayarları
      const wrongAffCheck = document.getElementById('wizard-wrong-affects');
      const penaltyRow = document.getElementById('wizard-penalty-row');
      const penaltySelect = document.getElementById('wizard-penalty-rate');
      if (wrongAffCheck) wrongAffCheck.checked = !!src.wrongAffects;
      if (penaltyRow) penaltyRow.style.display = src.wrongAffects ? 'block' : 'none';
      if (penaltySelect && src.penaltyRate) {
        penaltySelect.value = String(src.penaltyRate);
      }

      // 4. Tek Ders / Çoklu Ders yapısı
      const isMulti = !!(src.isMultiSubject && Array.isArray(src.subjects) && src.subjects.length > 0);
      if (isMulti) {
        this.wizardSubjects = src.subjects.map((s, idx) => ({
          id: s.id || `sub_${idx}`,
          name: s.name || `Ders ${idx + 1}`,
          questionCount: parseInt(s.questionCount, 10) || 10
        }));
        this.wizardActiveSubjId = this.wizardSubjects[0] ? this.wizardSubjects[0].id : 'sub_0';
        this.wizardSelectType('multi');
      } else {
        const qInput = document.getElementById('wizard-exam-questions');
        if (qInput) qInput.value = src.totalQuestions || 20;
        this.wizardSelectType('single');
      }

      // 5. Şık sayısı
      this.wizardSelectChoicesCount(src.choicesCount || 4);

      // 6. Cevap anahtarı kutucuğunu göster (varsayılan boş, işaretliyse kopyala)
      if (cloneKeyRow) cloneKeyRow.style.display = 'block';
      if (cloneKeyCheck && cloneKeyCheck.checked) {
        this.wizardApplyClonedAnswerKey(src);
      } else {
        this.wizardKey = {};
      }
      this.wizardRenderAnswerKeyGrid();

      if (window.Companion && typeof window.Companion.showToast === 'function') {
        window.Companion.showToast('Sınav nitelikleri aktarıldı. Yeni sınav adını yazıp kaydedebilirsiniz.', 'info');
      }
      if (nameInput) {
        setTimeout(() => {
          nameInput.focus();
          nameInput.select();
        }, 60);
      }
    },

    // "Cevap anahtarını da kopyala" kutucuğu değiştiğinde
    wizardOnToggleCloneKey(checked) {
      const cloneSelect = document.getElementById('wizard-clone-exam');
      const examId = cloneSelect ? cloneSelect.value : '';
      if (!checked || !examId) {
        this.wizardKey = {};
        this.wizardRenderAnswerKeyGrid();
        return;
      }
      const allExams = Array.isArray(this.getData().weeklyEvaluations) ? this.getData().weeklyEvaluations : [];
      const src = allExams.find(e => String(e.id) === String(examId));
      if (src) {
        this.wizardApplyClonedAnswerKey(src);
        this.wizardRenderAnswerKeyGrid();
      }
    },

    closeCreateExamModal() {
      const modal = document.getElementById('companion-exam-wizard-modal');
      if (modal) modal.style.display = 'none';
    },

    wizardSelectType(type) {
      this.wizardType = type;
      const singlePill = document.getElementById('wizard-type-single');
      const multiPill = document.getElementById('wizard-type-multi');
      const singleGroup = document.getElementById('wizard-single-q-group');
      const multiContainer = document.getElementById('wizard-multi-container');

      if (type === 'multi') {
        singlePill && singlePill.classList.remove('active');
        multiPill && multiPill.classList.add('active');
        if (singleGroup) singleGroup.style.display = 'none';
        if (multiContainer) multiContainer.style.display = 'block';
        this.wizardRenderSubjectsUI();
      } else {
        singlePill && singlePill.classList.add('active');
        multiPill && multiPill.classList.remove('active');
        if (singleGroup) singleGroup.style.display = 'block';
        if (multiContainer) multiContainer.style.display = 'none';
      }

      this.wizardRenderAnswerKeyGrid();
    },

    wizardOnSingleQChange(val) {
      this.wizardRenderAnswerKeyGrid();
    },

    wizardSelectChoicesCount(count) {
      this.wizardChoicesCount = count;
      [3, 4, 5].forEach(c => {
        const pill = document.getElementById(`wizard-pill-opt-${c}`);
        if (pill) pill.classList.toggle('active', c === count);
      });
      this.wizardRenderAnswerKeyGrid();
    },

    // Çoklu Ders Şablonları
    wizardApplyPreset(key) {
      if (key === 'ilkokul_4') {
        this.wizardSubjects = [
          { id: 'sub_0', name: 'Türkçe', questionCount: 10 },
          { id: 'sub_1', name: 'Matematik', questionCount: 10 },
          { id: 'sub_2', name: 'Fen Bilimleri', questionCount: 10 },
          { id: 'sub_3', name: 'Sosyal Bilgiler', questionCount: 10 }
        ];
      } else if (key === 'lgs_sozel') {
        this.wizardSubjects = [
          { id: 'sub_0', name: 'Türkçe', questionCount: 20 },
          { id: 'sub_1', name: 'T.C. İnkılap Tarihi', questionCount: 10 },
          { id: 'sub_2', name: 'Din Kültürü', questionCount: 10 },
          { id: 'sub_3', name: 'İngilizce', questionCount: 10 }
        ];
      } else if (key === 'lgs_sayisal') {
        this.wizardSubjects = [
          { id: 'sub_0', name: 'Matematik', questionCount: 20 },
          { id: 'sub_1', name: 'Fen Bilimleri', questionCount: 20 }
        ];
      } else if (key === 'lgs_tam') {
        this.wizardSubjects = [
          { id: 'sub_0', name: 'Türkçe', questionCount: 20 },
          { id: 'sub_1', name: 'Matematik', questionCount: 20 },
          { id: 'sub_2', name: 'Fen Bilimleri', questionCount: 20 },
          { id: 'sub_3', name: 'T.C. İnkılap Tarihi', questionCount: 10 },
          { id: 'sub_4', name: 'Din Kültürü', questionCount: 10 },
          { id: 'sub_5', name: 'İngilizce', questionCount: 10 }
        ];
      }
      this.wizardActiveSubjId = this.wizardSubjects[0].id;
      this.wizardRenderSubjectsUI();
      this.wizardRenderAnswerKeyGrid();
    },

    wizardAddSubject() {
      const newId = 'sub_' + Date.now();
      this.wizardSubjects.push({ id: newId, name: 'Yeni Ders', questionCount: 10 });
      this.wizardActiveSubjId = newId;
      this.wizardRenderSubjectsUI();
      this.wizardRenderAnswerKeyGrid();
    },

    wizardRemoveSubject(subjId) {
      if (this.wizardSubjects.length <= 1) {
        if (window.Companion) window.Companion.showToast('En az 1 ders bulunmalıdır.');
        return;
      }
      this.wizardSubjects = this.wizardSubjects.filter(s => s.id !== subjId);
      this.wizardActiveSubjId = this.wizardSubjects[0].id;
      this.wizardRenderSubjectsUI();
      this.wizardRenderAnswerKeyGrid();
    },

    wizardUpdateSubject(subjId, field, val) {
      const s = this.wizardSubjects.find(x => x.id === subjId);
      if (s) {
        if (field === 'questionCount') s.questionCount = Math.max(1, parseInt(val, 10) || 1);
        else s.name = String(val).trim() || 'Ders';
      }
      this.wizardRenderSubjectsUI(false);
      this.wizardRenderAnswerKeyGrid();
    },

    wizardRenderSubjectsUI(rebuild = true) {
      const container = document.getElementById('wizard-subjects-list');
      const badge = document.getElementById('wizard-multi-total-badge');
      const total = this.wizardSubjects.reduce((sum, s) => sum + (parseInt(s.questionCount, 10) || 0), 0);

      if (badge) badge.textContent = `Toplam: ${total} Soru`;
      if (!container || !rebuild) return;

      container.innerHTML = this.wizardSubjects.map((subj, idx) => `
        <div style="display: flex; align-items: center; gap: 6px; background: #ffffff; padding: 6px 8px; border-radius: 8px; border: 1px solid #e2e8f0;">
          <span style="font-size: 11px; font-weight: 800; color: #94a3b8; min-width: 16px;">${idx + 1}.</span>
          <input type="text" class="c-input" value="${subj.name}" placeholder="Ders Adı" style="flex: 1; height: 30px; font-size: 12px; padding: 4px 8px;" onchange="window.CompanionOmr.wizardUpdateSubject('${subj.id}', 'name', this.value)" />
          <input type="number" class="c-input" min="1" max="50" value="${subj.questionCount}" style="width: 60px; height: 30px; font-size: 12px; padding: 4px 6px; text-align: center;" onchange="window.CompanionOmr.wizardUpdateSubject('${subj.id}', 'questionCount', this.value)" />
          <button type="button" class="c-icon-btn" style="width: 28px; height: 28px; padding: 0; color: #ef4444;" onclick="window.CompanionOmr.wizardRemoveSubject('${subj.id}')">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
          </button>
        </div>
      `).join('');

      if (window.Companion) window.Companion.renderIcons();
    },

    wizardRenderAnswerKeyGrid() {
      const grid = document.getElementById('wizard-answer-key-grid');
      const tabs = document.getElementById('wizard-key-subj-tabs');
      if (!grid) return;

      const choicesCount = this.wizardChoicesCount || 4;
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, choicesCount);

      if (this.wizardType === 'multi') {
        const subjects = this.wizardSubjects || [];
        if (!this.wizardActiveSubjId) {
          this.wizardActiveSubjId = subjects[0] ? subjects[0].id : 'ALL';
        }

        if (tabs) {
          tabs.style.display = 'flex';
          const allPill = `
            <button type="button" class="c-subject-pill ${this.wizardActiveSubjId === 'ALL' ? 'active' : ''}" style="cursor: pointer;" onclick="window.CompanionOmr.wizardSelectSubjTab('ALL')">
              📋 Tüm Dersler
            </button>
          `;
          tabs.innerHTML = allPill + subjects.map(s => `
            <button type="button" class="c-subject-pill ${s.id === this.wizardActiveSubjId ? 'active' : ''}" style="cursor: pointer;" onclick="window.CompanionOmr.wizardSelectSubjTab('${s.id}')">
              📚 ${s.name} (${s.questionCount}S)
            </button>
          `).join('');
        }

        const targetSubjects = this.wizardActiveSubjId === 'ALL'
          ? subjects
          : [subjects.find(s => s.id === this.wizardActiveSubjId) || subjects[0]].filter(Boolean);

        if (targetSubjects.length === 0) return;

        let html = '';
        targetSubjects.forEach(subj => {
          let cumulativeOffset = 0;
          for (const s of subjects) {
            if (s.id === subj.id) break;
            cumulativeOffset += (parseInt(s.questionCount, 10) || 0);
          }
          const count = parseInt(subj.questionCount, 10) || 10;
          html += `
            <div style="grid-column: 1 / -1; background: #eef2ff; border: 1px solid #c7d2fe; padding: 6px 10px; border-radius: 8px; margin: 6px 0 4px; font-weight: 800; font-size: 12px; color: #4338ca; display: flex; justify-content: space-between; align-items: center;">
              <span>📚 ${subj.name}</span>
              <span style="font-size: 11px; color: #4f46e5;">1 - ${count}. Sorular</span>
            </div>
          `;
          for (let q = 1; q <= count; q++) {
            const globalQ = cumulativeOffset + q;
            const key = `${subj.id}_${q}`;
            const sel = this.wizardKey[key] || this.wizardKey[`${subj.name}_${q}`] || this.wizardKey[globalQ] || '';
            html += `
              <div class="c-ak-row">
                <span class="c-ak-q-num">S.${q}</span>
                <div class="c-ak-bubbles">
                  ${letters.map(letter => `
                    <button type="button" class="c-ak-bubble-btn ${sel === letter ? 'active' : ''}" onclick="window.CompanionOmr.wizardSetAnswer('${key}', '${letter}')">
                      ${letter}
                    </button>
                  `).join('')}
                </div>
              </div>
            `;
          }
        });
        grid.innerHTML = html;
      } else {
        if (tabs) tabs.style.display = 'none';
        const qInput = document.getElementById('wizard-exam-questions');
        const count = parseInt(qInput ? qInput.value : 20, 10) || 20;

        grid.innerHTML = Array.from({ length: count }, (_, i) => i + 1).map(q => {
          const sel = this.wizardKey[q] || '';
          return `
            <div class="c-ak-row">
              <span class="c-ak-q-num">S.${q}</span>
              <div class="c-ak-bubbles">
                ${letters.map(letter => `
                  <button type="button" class="c-ak-bubble-btn ${sel === letter ? 'active' : ''}" onclick="window.CompanionOmr.wizardSetAnswer(${q}, '${letter}')">
                    ${letter}
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('');
      }
    },

    wizardSelectSubjTab(subjId) {
      this.wizardActiveSubjId = subjId;
      this.wizardRenderAnswerKeyGrid();
    },

    wizardSetAnswer(qKey, letter) {
      if (this.wizardType === 'multi') {
        const subjects = this.wizardSubjects || [];
        const currentSubj = subjects.find(s => String(qKey).startsWith(s.id + '_')) || subjects.find(s => s.id === this.wizardActiveSubjId);
        if (currentSubj) {
          let cumulativeOffset = 0;
          for (const s of subjects) {
            if (s.id === currentSubj.id) break;
            cumulativeOffset += (parseInt(s.questionCount, 10) || 0);
          }
          const m = String(qKey).match(/_(\d+)$/);
          const qNum = m ? parseInt(m[1], 10) : parseInt(qKey, 10);
          if (qNum) {
            const globalQ = cumulativeOffset + qNum;
            const idKey = `${currentSubj.id}_${qNum}`;
            const nameKey = `${currentSubj.name}_${qNum}`;
            const existing = this.wizardKey[idKey] || this.wizardKey[nameKey] || this.wizardKey[globalQ] || '';
            if (existing === letter) {
              delete this.wizardKey[idKey];
              delete this.wizardKey[nameKey];
              delete this.wizardKey[globalQ];
            } else {
              this.wizardKey[idKey] = letter;
              this.wizardKey[nameKey] = letter;
              this.wizardKey[globalQ] = letter;
            }
          }
        }
      } else {
        if (this.wizardKey[qKey] === letter) {
          delete this.wizardKey[qKey];
        } else {
          this.wizardKey[qKey] = letter;
        }
      }

      this.wizardRenderAnswerKeyGrid();
      if (window.Companion) window.Companion.vibrate(10);
    },

    wizardFillSampleKey() {
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, this.wizardChoicesCount || 4);
      if (this.wizardType === 'multi') {
        let globalCursor = 1;
        this.wizardSubjects.forEach(s => {
          for (let q = 1; q <= s.questionCount; q++) {
            const ans = letters[(globalCursor * 3) % letters.length];
            this.wizardKey[`${s.id}_${q}`] = ans;
            this.wizardKey[`${s.name}_${q}`] = ans;
            this.wizardKey[globalCursor] = ans;
            globalCursor++;
          }
        });
      } else {
        const qInput = document.getElementById('wizard-exam-questions');
        const count = parseInt(qInput ? qInput.value : 20, 10) || 20;
        for (let q = 1; q <= count; q++) {
          this.wizardKey[q] = letters[(q * 3) % letters.length];
        }
      }
      this.wizardRenderAnswerKeyGrid();
      if (window.Companion) window.Companion.showToast('Örnek cevap anahtarı dolduruldu.');
    },

    wizardClearKey() {
      this.wizardKey = {};
      this.wizardRenderAnswerKeyGrid();
      if (window.Companion) window.Companion.showToast('Cevap anahtarı temizlendi.');
    },

    wizardToggleTextBox() {
      const box = document.getElementById('wizard-key-text-box');
      if (box) box.style.display = (box.style.display === 'none') ? 'block' : 'none';
    },

    wizardApplyTextKey() {
      const txtInput = document.getElementById('wizard-key-text-input');
      const text = txtInput ? txtInput.value.trim().toUpperCase() : '';
      if (!text) return;

      const pairs = text.match(/(\d+)\s*[:.\-\s]\s*([A-E])/gi) || text.match(/(\d+)([A-E])/gi);
      if (pairs) {
        let currentSubjIdx = 0;
        let prevQ = 0;
        const subjects = this.wizardSubjects || [];

        pairs.forEach(p => {
          const m = p.match(/(\d+)[^A-E]*([A-E])/i);
          if (m) {
            const q = parseInt(m[1], 10);
            const ans = m[2].toUpperCase();
            if (this.wizardType === 'multi' && subjects.length > 0) {
              if (this.wizardActiveSubjId && this.wizardActiveSubjId !== 'ALL') {
                const activeSubj = subjects.find(s => s.id === this.wizardActiveSubjId) || subjects[0];
                let cumulativeOffset = 0;
                for (const s of subjects) {
                  if (s.id === activeSubj.id) break;
                  cumulativeOffset += (parseInt(s.questionCount, 10) || 0);
                }
                if (q >= 1 && q <= (parseInt(activeSubj.questionCount, 10) || 20)) {
                  const globalQ = cumulativeOffset + q;
                  this.wizardKey[`${activeSubj.id}_${q}`] = ans;
                  if (activeSubj.name) this.wizardKey[`${activeSubj.name}_${q}`] = ans;
                  this.wizardKey[globalQ] = ans;
                }
              } else {
                // 'ALL' görünümündeyken her ders 1'den başlayarak girilmişse (1..15, 1..15) veya ardışık (1..30) girilmişse akıllı eşle
                if (q === 1 && prevQ > 1 && currentSubjIdx < subjects.length - 1) {
                  currentSubjIdx++;
                }
                const curSubj = subjects[currentSubjIdx];
                if (curSubj && q <= (parseInt(curSubj.questionCount, 10) || 10)) {
                  let cumulativeOffset = 0;
                  for (let i = 0; i < currentSubjIdx; i++) {
                    cumulativeOffset += (parseInt(subjects[i].questionCount, 10) || 0);
                  }
                  const globalQ = cumulativeOffset + q;
                  this.wizardKey[`${curSubj.id}_${q}`] = ans;
                  if (curSubj.name) this.wizardKey[`${curSubj.name}_${q}`] = ans;
                  this.wizardKey[globalQ] = ans;
                  prevQ = q;
                } else {
                  // Global soru numarası (örn. 16..30) olarak girilmişse ilgili dersi bul
                  let cum = 0;
                  for (const s of subjects) {
                    const cnt = parseInt(s.questionCount, 10) || 0;
                    if (q > cum && q <= cum + cnt) {
                      const subjQ = q - cum;
                      this.wizardKey[`${s.id}_${subjQ}`] = ans;
                      if (s.name) this.wizardKey[`${s.name}_${subjQ}`] = ans;
                      this.wizardKey[q] = ans;
                      break;
                    }
                    cum += cnt;
                  }
                }
              }
            } else {
              this.wizardKey[q] = ans;
            }
          }
        });
      }
      this.wizardRenderAnswerKeyGrid();
      document.getElementById('wizard-key-text-box').style.display = 'none';
      if (window.Companion) window.Companion.showToast('Cevap anahtarı uygulandı.');
    },

    // Sınav Oluştur ve Masaüstüne Gönder
    async submitCreateExamForm() {
      const nameInput = document.getElementById('wizard-exam-name');
      const name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        if (window.Companion) window.Companion.showToast('Lütfen sınav adını girin.');
        return;
      }

      const isClassTeacher = (window.Companion && typeof window.Companion.isClassTeacher === 'function' && window.Companion.isClassTeacher()) ||
                             (window.Companion && window.Companion.profile && (window.Companion.profile.isClassTeacher || (window.Companion.profile.branch && window.Companion.profile.branch.includes('Sınıf Öğretmeni')))) ||
                             (this.getData().educationLevel === 'primary');

      let branch = '';
      if (isClassTeacher) {
        branch = (window.Companion && window.Companion.activeSection) || (window.Companion && window.Companion.profile && window.Companion.profile.sections && window.Companion.profile.sections[0]) || '';
      } else {
        const sectionSelect = document.getElementById('wizard-exam-section');
        branch = sectionSelect ? sectionSelect.value : '5-A';
      }

      const weekSelect = document.getElementById('wizard-exam-week');
      const week = weekSelect && weekSelect.value ? normalizeWeekIdSafe(weekSelect.value) : normalizeWeekIdSafe('W4');

      const durInput = document.getElementById('wizard-exam-duration');
      const duration = parseInt(durInput ? durInput.value : 40, 10) || 40;

      const wrongAffCheck = document.getElementById('wizard-wrong-affects');
      const wrongAffects = wrongAffCheck ? wrongAffCheck.checked : false;

      const penaltySelect = document.getElementById('wizard-penalty-rate');
      const penaltyRate = wrongAffects ? (parseInt(penaltySelect ? penaltySelect.value : 4, 10) || 4) : 0;

      const isMulti = this.wizardType === 'multi';
      let totalQ = 20;
      let subjects = [];

      if (isMulti) {
        subjects = this.wizardSubjects.map(s => ({
          id: s.id,
          name: s.name,
          questionCount: s.questionCount,
          answerKey: {}
        }));
        totalQ = subjects.reduce((sum, s) => sum + s.questionCount, 0);

        // Ders içi cevap anahtarlarını da eşle
        let cumulative = 0;
        subjects.forEach(s => {
          s.answerKey = {};
          for (let qi = 1; qi <= s.questionCount; qi++) {
            const globalQ = cumulative + qi;
            const val = this.wizardKey[`${s.id}_${qi}`] || this.wizardKey[`${s.name}_${qi}`] || this.wizardKey[globalQ];
            if (val) {
              s.answerKey[qi] = val;
              this.wizardKey[`${s.id}_${qi}`] = val;
              this.wizardKey[`${s.name}_${qi}`] = val;
              this.wizardKey[globalQ] = val;
            }
          }
          cumulative += s.questionCount;
        });
      } else {
        const qInput = document.getElementById('wizard-exam-questions');
        totalQ = parseInt(qInput ? qInput.value : 20, 10) || 20;
      }

      const newExam = {
        id: 'exam_' + Date.now(),
        weekId: week,
        examName: name,
        isMultiSubject: isMulti,
        subjects: isMulti ? subjects : [],
        totalQuestions: totalQ,
        duration: duration,
        wrongAffects: wrongAffects,
        penaltyRate: penaltyRate,
        branch: branch,
        hasOpticalForm: true,
        choicesCount: this.wizardChoicesCount || 4,
        answerKey: { ...this.wizardKey },
        examScores: {},
        studentResults: {},
        notes: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // 1. Yerel hafızaya kaydet
      const data = this.getData();
      if (!Array.isArray(data.weeklyEvaluations)) data.weeklyEvaluations = [];
      data.weeklyEvaluations.unshift(newExam);
      this.saveData(data);

      this.activeExam = newExam;

      // 2. Modalı kapat
      this.closeCreateExamModal();

      // 3. Buluta ve Masaüstüne Canlı Olarak Fırlat!
      if (window.CloudSync) {
        window.CloudSync.pushExam(newExam).catch(() => {});
        if (typeof window.CloudSync.pushLiveExamCreated === 'function') {
          window.CloudSync.pushLiveExamCreated(newExam, 'terminal').catch(() => {});
        }
      }

      playSuccessBeep();
      if (window.Companion) {
        window.Companion.showToast('✅ Sınav başarıyla oluşturuldu ve masaüstüne gönderildi!');
      }

      // 4. Doğrudan oluşturulan sınavın detayına git
      this.openExam(newExam.id);
    },

    promptDeleteExam(examId) {
      const data = this.getData();
      const target = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId));
      const examName = target ? (target.examName || 'Bu sınavı') : 'Bu sınavı';

      if (!confirm(`"${examName}" sınavını silmek istediğinize emin misiniz?`)) return;

      data.weeklyEvaluations = (data.weeklyEvaluations || []).filter(e => String(e.id) !== String(examId));
      if (!Array.isArray(data.deletedExamIds)) data.deletedExamIds = [];
      if (!data.deletedExamIds.includes(String(examId))) data.deletedExamIds.push(String(examId));
      this.saveData(data);

      if (this.activeExam && String(this.activeExam.id) === String(examId)) {
        this.activeExam = null;
        this.viewState = 'list';
      }
      this.renderHub();

      // Buluta & Masaüstüne Canlı Olarak Silme Olayı Gönder
      if (window.CloudSync && typeof window.CloudSync.pushLiveExamDeleted === 'function') {
        window.CloudSync.pushLiveExamDeleted(examId, examName, 'terminal').catch(() => {});
      }

      if (window.Companion) window.Companion.showToast(`"${examName}" silindi ve masaüstünden kaldırıldı.`);
    },

    // Masaüstünden Canlı Gelen Sınav Ekleme/Güncelleme Olayını Uygula
    handleRemoteExamUpsert(examData, eventType) {
      if (!examData || !examData.id) return;
      const data = this.getData();
      if (!Array.isArray(data.weeklyEvaluations)) data.weeklyEvaluations = [];
      if (Array.isArray(data.deletedExamIds)) {
        data.deletedExamIds = data.deletedExamIds.filter(id => String(id) !== String(examData.id));
      }

      const existingIdx = data.weeklyEvaluations.findIndex(e => String(e.id) === String(examData.id));
      if (existingIdx >= 0) {
        if (window.CloudSync && typeof window.CloudSync.mergeExamObjects === 'function') {
          data.weeklyEvaluations[existingIdx] = window.CloudSync.mergeExamObjects(data.weeklyEvaluations[existingIdx], examData);
        } else {
          data.weeklyEvaluations[existingIdx] = {
            ...data.weeklyEvaluations[existingIdx],
            ...examData,
            updatedAt: new Date().toISOString()
          };
        }
        this.deduplicateExamStudentResults(data.weeklyEvaluations[existingIdx]);
      } else {
        this.deduplicateExamStudentResults(examData);
        data.weeklyEvaluations.unshift(examData);
      }
      this.saveData(data);

      if (this.activeExam && String(this.activeExam.id) === String(examData.id)) {
        const refreshed = data.weeklyEvaluations.find(e => String(e.id) === String(examData.id));
        if (refreshed) this.activeExam = refreshed;
      }

      this.renderHub();
      playSuccessBeep();
      if (window.Companion) {
        window.Companion.showToast(`🖥️ Masaüstünden Canlı: "${examData.examName || 'Sınav'}" eşitlendi.`);
      }
    },

    // Masaüstünden Canlı Gelen Sınav Silme Olayını Uygula
    handleRemoteExamDeleted(examId, examName) {
      if (!examId) return;
      const data = this.getData();
      if (!Array.isArray(data.weeklyEvaluations)) data.weeklyEvaluations = [];

      data.weeklyEvaluations = data.weeklyEvaluations.filter(e => String(e.id) !== String(examId));
      if (!Array.isArray(data.deletedExamIds)) data.deletedExamIds = [];
      if (!data.deletedExamIds.includes(String(examId))) data.deletedExamIds.push(String(examId));
      this.saveData(data);

      if (this.activeExam && String(this.activeExam.id) === String(examId)) {
        this.activeExam = null;
        this.viewState = 'list';
      }

      this.renderHub();
      if (window.Companion) {
        window.Companion.showToast(`🖥️ Masaüstünden: "${examName || 'Sınav'}" silindi.`);
      }
    },

    // Masaüstünden Canlı Gelen Tek Öğrenci Optik Sonuç Silme Olayını Uygula
    handleRemoteResultDeleted(examId, studentId, studentNo) {
      if (!examId || !studentId) return;
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId));
      if (exam && exam.studentResults) {
        delete exam.studentResults[studentId];
        if (studentNo) delete exam.studentResults[String(studentNo)];
        if (exam.examScores) {
          delete exam.examScores[studentId];
          if (studentNo) delete exam.examScores[String(studentNo)];
        }
        if (!Array.isArray(exam.deletedStudentIds)) exam.deletedStudentIds = [];
        if (!exam.deletedStudentIds.includes(String(studentId))) exam.deletedStudentIds.push(String(studentId));
        if (studentNo && !exam.deletedStudentIds.includes(String(studentNo))) exam.deletedStudentIds.push(String(studentNo));

        this.saveData(data);
        if (this.activeExam && String(this.activeExam.id) === String(examId)) {
          this.activeExam = exam;
        }
        this.renderHub();
      }
    },

    // Masaüstünden Canlı Gelen Tüm Optik Sonuçları Sıfırlama Olayını Uygula
    handleRemoteAllResultsCleared(examId) {
      if (!examId) return;
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId));
      if (exam) {
        exam.studentResults = {};
        exam.examScores = {};
        exam.allResultsCleared = true;
        this.saveData(data);
        if (this.activeExam && String(this.activeExam.id) === String(examId)) {
          this.activeExam = exam;
        }
        this.renderHub();
      }
    },

    // ==========================================================================
    // AKILLI BELGE TARAYICI (GOOGLE ML KIT) & CANLI KAMERA VİZÖR YÖNETİMİ
    // ==========================================================================

    async openCamera() {
      // Android ortamında Google Document Scanner destekleniyorsa doğrudan akıllı tarayıcıyı başlat
      if (window.AndroidBridge && typeof window.AndroidBridge.startDocumentScan === 'function') {
        window.AndroidBridge.startDocumentScan(50);
        return;
      }
      return this.openLiveCamera();
    },

    startDocumentScan(limit = 50) {
      if (window.AndroidBridge && typeof window.AndroidBridge.startDocumentScan === 'function') {
        window.AndroidBridge.startDocumentScan(limit);
        return true;
      }
      this.openLiveCamera();
      return false;
    },

    async openLiveCamera() {
      const modal = document.getElementById('companion-omr-camera-modal');
      const video = document.getElementById('omr-camera-video');
      const examNameTag = document.getElementById('omr-camera-exam-name');

      if (examNameTag && this.activeExam) {
        examNameTag.textContent = this.activeExam.examName;
      }

      if (modal) modal.style.display = 'flex';
      this.updateAutoAdvanceButtonUI();

      // Kağıt boyutu açılır menüsünü sınav verisine veya varsayılan değere ayarla
      const formatSelect = document.getElementById('omr-paper-format-select');
      if (this.activeExam && this.activeExam.perPage) {
        this.currentPaperFormat = parseInt(this.activeExam.perPage, 10) || 2;
      } else if (!this.currentPaperFormat) {
        this.currentPaperFormat = 2; // Varsayılan: A5 Yarım Sayfa (Kesilmiş)
      }
      if (formatSelect) {
        formatSelect.value = String(this.currentPaperFormat);
      }
      this.applyGuideBoxFormat(this.currentPaperFormat);

      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.requestCameraPermission === 'function') {
          window.AndroidBridge.requestCameraPermission();
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          },
          audio: false
        }).catch(() => {
          return navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: false
          });
        }).catch(() => {
          return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        });

        this.activeStream = stream;
        video.srcObject = stream;
        video.setAttribute('playsinline', '');
        video.setAttribute('autoplay', '');
        video.muted = true;
        await video.play();

        this.isScanningLoop = true;
        this.startLiveLoop();
        if (window.Companion) window.Companion.renderIcons();
      } catch (err) {
        console.error('Kamera başlatılamadı:', err);
        if (window.Companion) {
          window.Companion.showToast('Kamera açılamadı. Lütfen kamera izni verin.');
        }
        this.closeCamera();
      }
    },

    closeCamera(preserveTaskSession = false) {
      this.isScanningLoop = false;
      this.hideResultHud();
      if (this.autoAdvanceTimer) {
        clearTimeout(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
      }

      if (this.activeStream) {
        this.activeStream.getTracks().forEach(t => t.stop());
        this.activeStream = null;
      }

      const video = document.getElementById('omr-camera-video');
      if (video) video.srcObject = null;

      const modal = document.getElementById('companion-omr-camera-modal');
      if (modal) modal.style.display = 'none';

      const taskBanner = document.getElementById('omr-task-step-banner');
      if (taskBanner) taskBanner.style.display = 'none';
      if (this.scanContext === 'task_test' && this.taskScanSession && !preserveTaskSession) {
        if (this.taskScanSession.mode === 'batch' && Array.isArray(this.taskScanSession.batchItems) && this.taskScanSession.batchItems.length > 0) {
          this.resetCurrentBatchStudentSlot();
          this.taskScanSession.stage = 'batch_ready';
          this.showTaskBatchStudentReadyOverlay(null);
        } else {
          this.clearTaskScanSession();
        }
      }

      this.isTorchOn = false;
      const torchBtn = document.getElementById('omr-torch-btn');
      if (torchBtn) torchBtn.classList.remove('active');

      this.renderHub();
    },

    async toggleTorch() {
      if (!this.activeStream) return;
      const track = this.activeStream.getVideoTracks()[0];
      if (!track) return;

      try {
        const capabilities = track.getCapabilities ? track.getCapabilities() : {};
        if (!capabilities.torch) {
          if (window.Companion) window.Companion.showToast('Cihaz feneri desteklemiyor.');
          return;
        }
        this.isTorchOn = !this.isTorchOn;
        await track.applyConstraints({ advanced: [{ torch: this.isTorchOn }] });
        const torchBtn = document.getElementById('omr-torch-btn');
        if (torchBtn) torchBtn.classList.toggle('active', this.isTorchOn);
      } catch (e) {}
    },

    toggleAutoAdvance() {
      this.autoAdvance = !this.autoAdvance;
      this.saveSettings();
      this.updateAutoAdvanceButtonUI();
      if (window.Companion) {
        window.Companion.vibrate(20);
        window.Companion.showToast(this.autoAdvance ? 'Seri Okuma Açık' : 'Seri Okuma Kapalı');
      }
    },

    updateAutoAdvanceButtonUI() {
      const btn = document.getElementById('omr-auto-advance-btn');
      if (btn) btn.classList.toggle('active', this.autoAdvance);
    },

    // Vizör (Kılavuz Çerçeve) Bounding Box'ını Video Çözünürlüğüne Dönüştür
    getGuideBoxVideoBounds(video, guideBox) {
      if (!video || !guideBox || !video.videoWidth || !video.videoHeight) return null;
      const vRect = video.getBoundingClientRect();
      const gRect = guideBox.getBoundingClientRect();
      if (vRect.width <= 0 || vRect.height <= 0) return null;

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const elemW = vRect.width;
      const elemH = vRect.height;

      const scale = Math.max(elemW / vw, elemH / vh);
      const dispW = vw * scale;
      const dispH = vh * scale;

      const offsetX = (elemW - dispW) / 2;
      const offsetY = (elemH - dispH) / 2;

      const gRelLeft = (gRect.left - vRect.left) - offsetX;
      const gRelTop = (gRect.top - vRect.top) - offsetY;
      const gRelRight = gRelLeft + gRect.width;
      const gRelBottom = gRelTop + gRect.height;

      const canvasMinX = gRelLeft / scale;
      const canvasMaxX = gRelRight / scale;
      const canvasMinY = gRelTop / scale;
      const canvasMaxY = gRelBottom / scale;

      const marginX = (canvasMaxX - canvasMinX) * 0.25;
      const marginY = (canvasMaxY - canvasMinY) * 0.25;

      return {
        minX: Math.max(0, Math.round(canvasMinX - marginX)),
        maxX: Math.min(vw, Math.round(canvasMaxX + marginX)),
        minY: Math.max(0, Math.round(canvasMinY - marginY)),
        maxY: Math.min(vh, Math.round(canvasMaxY + marginY))
      };
    },

    setPaperFormat(val) {
      this.currentPaperFormat = parseInt(val, 10) || 2;
      this.applyGuideBoxFormat(this.currentPaperFormat);
      const label = this.currentPaperFormat === 1 ? 'A4 (Tam Sayfa)' : (this.currentPaperFormat === 4 ? 'A6 (Çeyrek Sayfa - Kesilmiş)' : 'A5 (Yarım Sayfa - Kesilmiş)');
      if (window.Companion) window.Companion.showToast(`Kağıt Formatı: ${label}`);
    },

    applyGuideBoxFormat(format) {
      const guideBox = document.getElementById('omr-guide-box');
      if (!guideBox) return;
      if (format === 1) {
        // A4 (Tam Sayfa - Dikey)
        guideBox.style.width = '82vw';
        guideBox.style.height = 'calc(82vw * 1.414)';
        guideBox.style.maxWidth = '380px';
        guideBox.style.maxHeight = '537px';
      } else if (format === 4) {
        // A6 (Çeyrek Sayfa - Yatay)
        guideBox.style.width = '88vw';
        guideBox.style.height = 'calc(88vw / 1.414)';
        guideBox.style.maxWidth = '460px';
        guideBox.style.maxHeight = '325px';
      } else {
        // A5 (Yarım Sayfa - Yatay Kesilmiş Kart)
        guideBox.style.width = '90vw';
        guideBox.style.height = 'calc(90vw / 1.414)';
        guideBox.style.maxWidth = '480px';
        guideBox.style.maxHeight = '340px';
      }
    },

    // Canlı Kamera Hafif Döngüsü (jsQR + OMR Otomatik Tetikleme)
    startLiveLoop() {
      const video = document.getElementById('omr-camera-video');
      const guideBox = document.getElementById('omr-guide-box');
      const statusPill = document.getElementById('omr-status-pill');
      const statusText = document.getElementById('omr-status-text');

      const fastCanvas = document.createElement('canvas');
      fastCanvas.width = 960;
      fastCanvas.height = 720;
      const fCtx = fastCanvas.getContext('2d', { willReadFrequently: true });

      const subQrCanvas = document.createElement('canvas');
      subQrCanvas.width = 440;
      subQrCanvas.height = 360;
      const subQrCtx = subQrCanvas.getContext('2d', { willReadFrequently: true });

      const loop = async () => {
        if (!this.isScanningLoop) return;

        const now = Date.now();
        if (this.isProcessingFrame || now < this.scanCooldownUntil) {
          requestAnimationFrame(() => setTimeout(loop, 200));
          return;
        }

        if (video && video.readyState >= 2 && !video.paused) {
          try {
            const vw = video.videoWidth || 960;
            const vh = video.videoHeight || 720;
            const fw = 720;
            const fh = Math.max(400, Math.min(1280, Math.round(fw * (vh / Math.max(1, vw)))));
            if (fastCanvas.width !== fw || fastCanvas.height !== fh) {
              fastCanvas.width = fw;
              fastCanvas.height = fh;
            }
            fCtx.drawImage(video, 0, 0, fw, fh);
            const imgData = fCtx.getImageData(0, 0, fw, fh);

            // 0. ArUco Belirteç Doğrulaması (0 ms, 1:1 Oranlı Masif Geometrik Matris)
            let detectedAruco = null;
            if (window.OmrEngine && typeof window.OmrEngine.scanArucoInGrayscale === 'function') {
              const totalPx = fw * fh;
              const grayFrame = new Uint8Array(totalPx);
              const d = imgData.data;
              for (let i = 0; i < totalPx; i++) {
                const i4 = i * 4;
                grayFrame[i] = Math.round(d[i4] * 0.299 + d[i4 + 1] * 0.587 + d[i4 + 2] * 0.114);
              }
              const activeStus = typeof this.getActiveStudents === 'function' ? this.getActiveStudents() : [];
              const validNums = Array.isArray(activeStus) ? activeStus.map(s => String(s?.number ?? s?.no ?? '').trim()).filter(Boolean) : null;
              const aRes = window.OmrEngine.scanArucoInGrayscale(grayFrame, fw, fh, Math.round(fw * 0.45), fw, 0, Math.round(fh * 0.55), validNums);
              if (aRes && aRes.success) {
                detectedAruco = aRes;
              }
            }

            // 1. QR Kod Doğrulaması (jsQR)
            let detectedQr = null;
            if (!detectedAruco && typeof window.jsQR === 'function') {
              detectedQr = window.jsQR(imgData.data, fw, fh, { inversionAttempts: 'attemptBoth' });

              // 2. Eğer tam karede bulunamadıysa, rozetin bulunduğu sağ üst çeyreği tam video çözünürlüğünde tara
              if (!detectedQr && video.videoWidth > 0 && subQrCtx) {
                const cropW = Math.round(vw * 0.45);
                const cropH = Math.round(vh * 0.45);
                const cropX = Math.max(0, vw - cropW);
                const cropY = 0;
                subQrCtx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, 440, 360);
                const subData = subQrCtx.getImageData(0, 0, 440, 360);
                detectedQr = window.jsQR(subData.data, 440, 360, { inversionAttempts: 'attemptBoth' });
              }
            }

            if (detectedAruco || (detectedQr && detectedQr.data)) {
              guideBox && guideBox.classList.add('locked');
              statusPill && statusPill.classList.add('success');
              if (statusText) statusText.textContent = detectedAruco ? `🎯 ArUco No:${detectedAruco.studentNumber} Algılandı • Okunuyor...` : '🎯 Form / QR Algılandı • Okunuyor...';

              await this.executeFullFrameScan(detectedQr, detectedAruco);
            } else {
              guideBox && guideBox.classList.remove('locked');
              statusPill && statusPill.classList.remove('success');
              if (statusText) statusText.textContent = 'Optik formu kılavuza oturtun';
            }
          } catch (err) {}
        }

        if (this.isScanningLoop) {
          setTimeout(loop, 220);
        }
      };

      setTimeout(loop, 300);
    },

    async executeFullFrameScan(liveQr = null, liveAruco = null) {
      const video = document.getElementById('omr-camera-video');
      if (!video || video.videoWidth === 0 || this.isProcessingFrame) return;

      this.isProcessingFrame = true;

      try {
        const fullCanvas = document.createElement('canvas');
        fullCanvas.width = video.videoWidth;
        fullCanvas.height = video.videoHeight;
        const ctx = fullCanvas.getContext('2d');
        ctx.drawImage(video, 0, 0, fullCanvas.width, fullCanvas.height);

        const guideBox = document.getElementById('omr-guide-box');
        const bounds = this.getGuideBoxVideoBounds(video, guideBox);
        await this.processImageCanvas(fullCanvas, bounds, liveQr, liveAruco);
      } catch (e) {
        console.error('Tam tarama hatası:', e);
        this.isProcessingFrame = false;
      }
    },

    async captureManual() {
      if (window.Companion) window.Companion.vibrate(25);
      const video = document.getElementById('omr-camera-video');
      if (!video || video.videoWidth === 0) return;

      const guideBox = document.getElementById('omr-guide-box');
      const statusPill = document.getElementById('omr-status-pill');
      const statusText = document.getElementById('omr-status-text');

      guideBox && guideBox.classList.add('locked');
      statusPill && statusPill.classList.add('success');
      if (statusText) statusText.textContent = '📸 Analiz Ediliyor...';

      this.isProcessingFrame = true;
      try {
        const fullCanvas = document.createElement('canvas');
        fullCanvas.width = video.videoWidth;
        fullCanvas.height = video.videoHeight;
        const ctx = fullCanvas.getContext('2d');
        ctx.drawImage(video, 0, 0, fullCanvas.width, fullCanvas.height);

        const bounds = this.getGuideBoxVideoBounds(video, guideBox);
        await this.processImageCanvas(fullCanvas, bounds, null);
      } catch (e) {
        console.error('Manuel çekim hatası:', e);
        this.isProcessingFrame = false;
        guideBox && guideBox.classList.remove('locked');
        statusPill && statusPill.classList.remove('success');
        if (statusText) statusText.textContent = 'Optik formu kılavuza oturtun';
        if (window.Companion) window.Companion.showToast('Görüntü okunamadı: Formu kılavuza oturtup tekrar deneyin.');
      }
    },

    async handleFileSelect(event) {
      const files = event.target.files ? Array.from(event.target.files) : [];
      if (files.length === 0) return;

      if (files.length > 1) {
        this.closeCamera();
        const dataUrls = [];
        for (const f of files) {
          try {
            const url = await new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onload = (e) => resolve(e.target.result);
              r.onerror = (err) => reject(err);
              r.readAsDataURL(f);
            });
            if (url) dataUrls.push(url);
          } catch (e) {}
        }
        event.target.value = '';
        if (dataUrls.length > 0) {
          await this.onDocumentScanSuccess(dataUrls);
        }
        return;
      }

      const file = files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = async () => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);

          if (window.Companion) window.Companion.showToast('Fotoğraf taranıyor...');
          await this.processImageCanvas(c, null, null);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
      event.target.value = '';
    },

    // Beyaz Zeminli Taramalarda (Örn: Test Kitabı Üzerinde A5) Kayıpsız A5 İzolasyon Yardımcıları
    findAllConcentricSquareCandidates(gray, w, h) {
      if (!gray || w < 40 || h < 40) return [];

      const gx = 10;
      const gy = 10;
      const cellW = Math.max(1, Math.floor(w / gx));
      const cellH = Math.max(1, Math.floor(h / gy));
      const gridTh1 = [];
      const gridTh2 = [];

      for (let j = 0; j < gy; j++) {
        const r1 = [];
        const r2 = [];
        const y0 = j * cellH;
        const y1 = (j === gy - 1) ? h : Math.min(h, (j + 1) * cellH);
        for (let i = 0; i < gx; i++) {
          const x0 = i * cellW;
          const x1 = (i === gx - 1) ? w : Math.min(w, (i + 1) * cellW);
          const vals = [];
          let sum = 0;
          for (let yy = y0; yy < y1; yy += 4) {
            const off = yy * w;
            for (let xx = x0; xx < x1; xx += 4) {
              const v = gray[off + xx];
              vals.push(v);
              sum += v;
            }
          }
          if (vals.length > 0) {
            vals.sort((a, b) => a - b);
            const p75 = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.75))];
            const avg = sum / vals.length;
            r1.push(Math.max(55, Math.min(205, Math.round(p75 * 0.78))));
            r2.push(Math.max(55, Math.min(195, Math.round(avg * 0.72))));
          } else {
            r1.push(150);
            r2.push(140);
          }
        }
        gridTh1.push(r1);
        gridTh2.push(r2);
      }

      const minDim = Math.min(w, h);
      const minS = Math.max(10, Math.round(minDim * 0.012));
      const maxS = Math.max(24, Math.round(minDim * 0.09));
      const raw = [];

      const thresholdsList = [gridTh1, gridTh2];
      for (let ti = 0; ti < thresholdsList.length; ti++) {
        const gridTh = thresholdsList[ti];
        for (let y = 4; y < h - 4; y += 2) {
          const off = y * w;
          const gj = Math.min(gy - 1, Math.floor(y / cellH));
          const rowTh = gridTh[gj];

          // Yatay siyah/beyaz koşu uzunluğu kodlaması (Run-Length Encoding)
          const runs = [];
          let x = 0;
          while (x < w) {
            const th0 = rowTh[Math.min(gx - 1, Math.floor(x / cellW))];
            const dark = gray[off + x] < th0;
            const sx = x;
            x++;
            while (x < w) {
              const thCur = rowTh[Math.min(gx - 1, Math.floor(x / cellW))];
              if ((gray[off + x] < thCur) !== dark) break;
              x++;
            }
            runs.push({ dark, sx, len: x - sx });
          }

          for (let k = 0; k <= runs.length - 5; k++) {
            const r0 = runs[k];
            const r1 = runs[k + 1];
            const r2 = runs[k + 2];
            const r3 = runs[k + 3];
            const r4 = runs[k + 4];
            if (!(r0.dark && !r1.dark && r2.dark && !r3.dark && r4.dark)) continue;

            const b1 = r0.len, w1 = r1.len, b2 = r2.len, w2 = r3.len, b3 = r4.len;
            const S = b1 + w1 + b2 + w2 + b3;
            if (S < minS || S > maxS) continue;
            if (b2 < 0.20 * S || b2 > 0.62 * S) continue;
            if (b1 > 0.36 * S || b3 > 0.36 * S || w1 > 0.36 * S || w2 > 0.36 * S) continue;
            if (Math.max(b1, b3) > Math.min(b1, b3) * 3.5 + 2) continue;
            if (Math.max(w1, w2) > Math.min(w1, w2) * 3.5 + 2) continue;

            const cx = Math.round(r0.sx + S * 0.5);
            if (cx < 2 || cx >= w - 2) continue;
            const th = rowTh[Math.min(gx - 1, Math.floor(cx / cellW))];
            if (gray[off + cx] >= th) continue;

            // Dikey kesit doğrulaması (B:W:B:W:B)
            let yt = y;
            while (yt > 0 && gray[(yt - 1) * w + cx] < th && (y - yt) < maxS) yt--;
            let yb = y;
            while (yb < h - 1 && gray[(yb + 1) * w + cx] < th && (yb - y) < maxS) yb++;
            const vb2 = yb - yt + 1;
            if (vb2 < 2 || vb2 > maxS * 0.7) continue;

            let yw1 = yt - 1;
            while (yw1 >= 0 && gray[yw1 * w + cx] >= th && (yt - yw1) < maxS) yw1--;
            const vw1 = yt - 1 - yw1;

            let yb1 = yw1;
            while (yb1 >= 0 && gray[yb1 * w + cx] < th && (yw1 - yb1) < maxS) yb1--;
            const vb1 = yw1 - yb1;

            let yw2 = yb + 1;
            while (yw2 < h && gray[yw2 * w + cx] >= th && (yw2 - yb) < maxS) yw2++;
            const vw2 = yw2 - 1 - yb;

            let yb3 = yw2;
            while (yb3 < h && gray[yb3 * w + cx] < th && (yb3 - yw2) < maxS) yb3++;
            const vb3 = yb3 - yw2;

            if (vw1 < 1 || vw2 < 1 || vb1 < 1 || vb3 < 1) continue;
            const Sy = vb1 + vw1 + vb2 + vw2 + vb3;
            if (Sy < minS || Sy > maxS) continue;
            const ratio = Sy / S;
            if (ratio < 0.65 || ratio > 1.55) continue;
            if (vb2 < 0.20 * Sy || vb2 > 0.62 * Sy) continue;

            const cy = Math.round(((yb1 + 1) + (yb3 - 1)) * 0.5);
            const rad = Math.round((S + Sy) * 0.25);
            if (cx - rad < 0 || cx + rad >= w || cy - rad < 0 || cy + rad >= h) continue;

            // Eşmerkezli kare kontrast skoru
            const rCore = Math.max(2, Math.round(rad * 0.35));
            const rRing = Math.max(rCore + 1, Math.round(rad * 0.68));
            let cs = 0, cc = 0, rs = 0, rc = 0, os = 0, oc = 0;

            for (let dy = -rad; dy <= rad; dy += 2) {
              const py = cy + dy;
              const pOff = py * w;
              for (let dx = -rad; dx <= rad; dx += 2) {
                const lum = gray[pOff + (cx + dx)];
                const dSq = Math.max(Math.abs(dx), Math.abs(dy));
                if (dSq <= rCore) {
                  cs += lum; cc++;
                } else if (dSq <= rRing) {
                  rs += lum; rc++;
                } else {
                  os += lum; oc++;
                }
              }
            }

            if (cc > 0 && rc > 0 && oc > 0) {
              const cLum = cs / cc;
              const rLum = rs / rc;
              const oLum = os / oc;
              const c1 = rLum - cLum;
              const c2 = rLum - oLum;
              if (c1 > 18 && c2 > 10) {
                const rMid = Math.round((rCore + rRing) * 0.5);
                const wT = gray[(cy - rMid) * w + cx];
                const wB = gray[(cy + rMid) * w + cx];
                const wL = gray[cy * w + (cx - rMid)];
                const wR = gray[cy * w + (cx + rMid)];
                if (Math.min(wT, wB, wL, wR) - cLum >= 12) {
                  raw.push({ x: cx, y: cy, size: (S + Sy) * 0.5, score: c1 * 0.5 + c2 * 0.5 });
                }
              }
            }
          }
        }
      }

      raw.sort((a, b) => b.score - a.score);
      const clusters = [];
      for (let i = 0; i < raw.length; i++) {
        const cand = raw[i];
        let merged = false;
        for (let j = 0; j < clusters.length; j++) {
          const cl = clusters[j];
          if (Math.hypot(cand.x - cl.x, cand.y - cl.y) < Math.max(12, cl.size * 0.75)) {
            merged = true;
            break;
          }
        }
        if (!merged) {
          clusters.push(cand);
          if (clusters.length >= 32) break;
        }
      }

      return clusters;
    },

    selectBestA5AnchorQuad(candidates, gray, w, h) {
      if (!Array.isArray(candidates) || candidates.length < 3 || !gray) return null;
      const minDim = Math.min(w, h);

      const evaluateQuad = (pts4, avgSize, minSize, maxSize, avgAnchorScore, isComplete4) => {
        if (maxSize / Math.max(1, minSize) > 1.60) return null;
        if (avgAnchorScore < (isComplete4 ? 42 : 50)) return null;

        let mx = 0, my = 0;
        for (let i = 0; i < 4; i++) {
          mx += pts4[i].x;
          my += pts4[i].y;
        }
        mx /= 4;
        my /= 4;

        // Saat yönünde (ekran koordinatlarında artan atan2) sırala
        const ordered = [...pts4].sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx));

        const edges = [];
        for (let i = 0; i < 4; i++) {
          const p0 = ordered[i];
          const p1 = ordered[(i + 1) % 4];
          edges.push(Math.hypot(p1.x - p0.x, p1.y - p0.y));
        }

        const maxE02 = Math.max(edges[0], edges[2], 1);
        const maxE13 = Math.max(edges[1], edges[3], 1);
        if (Math.abs(edges[0] - edges[2]) / maxE02 > 0.20) return null;
        if (Math.abs(edges[1] - edges[3]) / maxE13 > 0.20) return null;

        // Tüm 4 köşede ~90 derece dik açı kontrolü
        for (let i = 0; i < 4; i++) {
          const prev = ordered[(i + 3) % 4];
          const cur = ordered[i];
          const next = ordered[(i + 1) % 4];
          const vx1 = prev.x - cur.x, vy1 = prev.y - cur.y;
          const vx2 = next.x - cur.x, vy2 = next.y - cur.y;
          const d1 = Math.hypot(vx1, vy1);
          const d2 = Math.hypot(vx2, vy2);
          if (d1 < 10 || d2 < 10) return null;
          const cosA = (vx1 * vx2 + vy1 * vy2) / (d1 * d2);
          if (Math.abs(cosA) > 0.28) return null;
        }

        const pairA = (edges[0] + edges[2]) * 0.5;
        const pairB = (edges[1] + edges[3]) * 0.5;
        const longPairIs02 = pairA >= pairB;
        const cardW = longPairIs02 ? pairA : pairB;
        const cardH = longPairIs02 ? pairB : pairA;
        if (cardH < 10) return null;

        const aspect = cardW / cardH;
        if (aspect < 1.22 || aspect > 1.82) return null;
        if (cardW < minDim * 0.28 || cardH < minDim * 0.18) return null;

        const sizeRatio = avgSize / cardW;
        if (sizeRatio < 0.015 || sizeRatio > 0.068) return null;

        // Uzun kenar çifti indeksleri: (0->1 & 2->3) veya (1->2 & 3->0)
        const candEdgeA = longPairIs02 ? [ordered[0], ordered[1]] : [ordered[1], ordered[2]];
        const candEdgeB = longPairIs02 ? [ordered[2], ordered[3]] : [ordered[3], ordered[0]];
        const edgeVecDx = candEdgeA[1].x - candEdgeA[0].x;
        const edgeVecDy = candEdgeA[1].y - candEdgeA[0].y;
        const isHorizontal = Math.abs(edgeVecDx) >= Math.abs(edgeVecDy);

        let tl, tr, br, bl;
        let isRotated90 = false;

        if (isHorizontal) {
          // Yatay A5: üst uzun kenarı seç (daha küçük ortalama y)
          const midYA = (candEdgeA[0].y + candEdgeA[1].y) * 0.5;
          const midYB = (candEdgeB[0].y + candEdgeB[1].y) * 0.5;
          const topEdge = (midYA <= midYB) ? candEdgeA : candEdgeB;
          const botEdge = (midYA <= midYB) ? candEdgeB : candEdgeA;
          if (topEdge[0].x <= topEdge[1].x) {
            tl = topEdge[0]; tr = topEdge[1];
          } else {
            tl = topEdge[1]; tr = topEdge[0];
          }
          if (botEdge[0].x <= botEdge[1].x) {
            bl = botEdge[0]; br = botEdge[1];
          } else {
            bl = botEdge[1]; br = botEdge[0];
          }
        } else {
          // 90 derece dikey dönmüş A5: uzun ekseni yukarıdan aşağıya hizala (tl->tr uzun kenar, tl->bl saat yönünde sağa/dik)
          isRotated90 = true;
          const idxStart = longPairIs02 ? 0 : 1;
          const e1Start = ordered[idxStart];
          const e1End = ordered[(idxStart + 1) % 4];
          const e2Start = ordered[(idxStart + 2) % 4];
          const e2End = ordered[(idxStart + 3) % 4];
          // Saat yönünde sıralamada e1Start -> e1End -> e2Start -> e2End şeklindedir.
          // Hangi uzun kenar daha soldaysa veya daha dikey aşağı gidiyorsa ona göre tutarlı bir başlangıç seç:
          if (e1End.y >= e1Start.y) {
            // tl=e1Start, tr=e1End, br=e2Start, bl=e2End -> saat yönünde iç bölge (tl->tr aşağı, tr->br sola/sağa)
            // Not: (tr-tl) x (bl-tl) pozitif (ekran koordinatında saat yönü) olması için ordered sırasını koru:
            tl = e1Start; tr = e1End; br = e2Start; bl = e2End;
          } else {
            tl = e2Start; tr = e2End; br = e1Start; bl = e1End;
          }
        }

        // İç kağıt parlaklık doğrulaması (5x5 bilineer örnekleme)
        const uvCoords = [0.2, 0.35, 0.5, 0.65, 0.8];
        let lumSum = 0;
        let lumCnt = 0;
        for (let ui = 0; ui < uvCoords.length; ui++) {
          const u = uvCoords[ui];
          for (let vi = 0; vi < uvCoords.length; vi++) {
            const v = uvCoords[vi];
            const px = Math.round((1 - u) * (1 - v) * tl.x + u * (1 - v) * tr.x + u * v * br.x + (1 - u) * v * bl.x);
            const py = Math.round((1 - u) * (1 - v) * tl.y + u * (1 - v) * tr.y + u * v * br.y + (1 - u) * v * bl.y);
            if (px >= 0 && px < w && py >= 0 && py < h) {
              lumSum += gray[py * w + px];
              lumCnt++;
            }
          }
        }
        if (lumCnt < 15 || (lumSum / lumCnt) < 125) return null;

        const score = avgAnchorScore
          + (isComplete4 ? 40 : 0)
          + 30 * Math.max(0, 1 - Math.abs(aspect - 1.492) / 0.35)
          + 20 * Math.max(0, 1 - Math.abs(sizeRatio - 0.031) / 0.035);

        return {
          tl, tr, br, bl,
          cardW, cardH,
          aspect,
          isRotated90,
          isComplete4,
          score
        };
      };

      let bestQuad = null;

      // 1. Öncelik: 4'lü çapa kombinasyonları (en yüksek skorlu ilk 24 aday)
      const n4 = Math.min(candidates.length, 24);
      for (let i = 0; i < n4; i++) {
        const a = candidates[i];
        for (let j = i + 1; j < n4; j++) {
          const b = candidates[j];
          const min2 = Math.min(a.size, b.size);
          const max2 = Math.max(a.size, b.size);
          if (max2 / Math.max(1, min2) > 1.60) continue;
          for (let k = j + 1; k < n4; k++) {
            const c = candidates[k];
            const min3 = Math.min(min2, c.size);
            const max3 = Math.max(max2, c.size);
            if (max3 / Math.max(1, min3) > 1.60) continue;
            for (let l = k + 1; l < n4; l++) {
              const d = candidates[l];
              const min4 = Math.min(min3, d.size);
              const max4 = Math.max(max3, d.size);
              if (max4 / Math.max(1, min4) > 1.60) continue;
              const avgS = (a.size + b.size + c.size + d.size) * 0.25;
              const avgSc = (a.score + b.score + c.score + d.score) * 0.25;
              const q = evaluateQuad([a, b, c, d], avgS, min4, max4, avgSc, true);
              if (q && (!bestQuad || q.score > bestQuad.score)) {
                bestQuad = q;
              }
            }
          }
        }
      }

      if (bestQuad) return bestQuad;

      // 2. Yedek: 3 çapa + paralelkenar ile 4. köşe tamamlama (en yüksek skorlu ilk 20 aday)
      const n3 = Math.min(candidates.length, 20);
      for (let i = 0; i < n3; i++) {
        const p0 = candidates[i];
        for (let j = i + 1; j < n3; j++) {
          const p1 = candidates[j];
          const min2 = Math.min(p0.size, p1.size);
          const max2 = Math.max(p0.size, p1.size);
          if (max2 / Math.max(1, min2) > 1.50) continue;
          for (let k = j + 1; k < n3; k++) {
            const p2 = candidates[k];
            const min3 = Math.min(min2, p2.size);
            const max3 = Math.max(max2, p2.size);
            if (max3 / Math.max(1, min3) > 1.50) continue;
            const avgSc = (p0.score + p1.score + p2.score) / 3;
            if (avgSc < 50) continue;
            const avgS = (p0.size + p1.size + p2.size) / 3;

            const tri = [p0, p1, p2];
            for (let v = 0; v < 3; v++) {
              const A = tri[v];
              const B = tri[(v + 1) % 3];
              const C = tri[(v + 2) % 3];
              const vx1 = B.x - A.x, vy1 = B.y - A.y;
              const vx2 = C.x - A.x, vy2 = C.y - A.y;
              const d1 = Math.hypot(vx1, vy1);
              const d2 = Math.hypot(vx2, vy2);
              if (d1 < 20 || d2 < 20) continue;
              const cosA = (vx1 * vx2 + vy1 * vy2) / (d1 * d2);
              if (Math.abs(cosA) > 0.24) continue;

              const D = { x: B.x + C.x - A.x, y: B.y + C.y - A.y };
              if (D.x < -0.04 * w || D.x > 1.04 * w || D.y < -0.04 * h || D.y > 1.04 * h) continue;

              const q = evaluateQuad([A, B, C, D], avgS, min3, max3, avgSc, false);
              if (q && (!bestQuad || q.score > bestQuad.score)) {
                bestQuad = q;
              }
            }
          }
        }
      }

      return bestQuad;
    },

    isolateA5FormCanvas(srcCanvas, perPage = 2) {
      if (!srcCanvas || !srcCanvas.width || !srcCanvas.height || parseInt(perPage, 10) !== 2) {
        return { canvas: srcCanvas, cropped: false };
      }

      const srcW = srcCanvas.width;
      const srcH = srcCanvas.height;
      const MAX_WORK_DIM = 900;
      let workW = srcW;
      let workH = srcH;
      if (workW > MAX_WORK_DIM || workH > MAX_WORK_DIM) {
        if (workW > workH) {
          workH = Math.round((workH * MAX_WORK_DIM) / workW);
          workW = MAX_WORK_DIM;
        } else {
          workW = Math.round((workW * MAX_WORK_DIM) / workH);
          workH = MAX_WORK_DIM;
        }
      }
      if (workW < 40 || workH < 40) {
        return { canvas: srcCanvas, cropped: false };
      }

      const workCanvas = document.createElement('canvas');
      workCanvas.width = workW;
      workCanvas.height = workH;
      let quad = null;

      try {
        const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
        if (!wCtx) return { canvas: srcCanvas, cropped: false };
        wCtx.drawImage(srcCanvas, 0, 0, workW, workH);
        const wData = wCtx.getImageData(0, 0, workW, workH).data;
        const total = workW * workH;
        const gray = new Uint8Array(total);
        for (let i = 0, p = 0; i < wData.length; i += 4, p++) {
          gray[p] = (wData[i] * 77 + wData[i + 1] * 150 + wData[i + 2] * 29) >> 8;
        }

        // Normal tam kadraj A5 taramaları için hızlı geçiş (mevcut akışa sıfır dokunuş)
        const srcAspect = workW / Math.max(1, workH);
        if (srcAspect >= 1.18 && srcAspect <= 1.72 && window.OmrEngine && typeof window.OmrEngine.findConcentricTargetAnchor === 'function') {
          const qW = Math.round(workW * 0.16);
          const qH = Math.round(workH * 0.18);
          const rOpt = Math.max(6, Math.round(workW * 0.013));
          const radii = [rOpt, Math.max(6, rOpt - 2), rOpt + 2];
          const findQuadAnchor = (x1, x2, y1, y2) => {
            let best = null;
            for (let ri = 0; ri < radii.length; ri++) {
              const cand = window.OmrEngine.findConcentricTargetAnchor(gray, workW, workH, x1, x2, y1, y2, radii[ri]);
              if (cand && cand.score >= 35 && (!best || cand.score > best.score)) {
                best = cand;
              }
            }
            return best;
          };

          const tlA = findQuadAnchor(0, qW, 0, qH);
          const trA = findQuadAnchor(Math.max(Math.round(workW * 0.84), workW - qW), workW, 0, qH);
          const brMinX = trA ? Math.max(trA.x - Math.round(workW * 0.08), Math.round(workW * 0.84)) : Math.max(Math.round(workW * 0.84), workW - qW);
          const brA = findQuadAnchor(brMinX, workW, Math.max(Math.round(workH * 0.80), workH - qH), workH);
          const blA = findQuadAnchor(0, qW, Math.max(Math.round(workH * 0.80), workH - qH), workH);

          const foundCnt = (tlA ? 1 : 0) + (trA ? 1 : 0) + (brA ? 1 : 0) + (blA ? 1 : 0);
          if (foundCnt >= 3) {
            let tl = tlA ? { x: tlA.x, y: tlA.y } : null;
            let tr = trA ? { x: trA.x, y: trA.y } : null;
            let br = brA ? { x: brA.x, y: brA.y } : null;
            let bl = blA ? { x: blA.x, y: blA.y } : null;
            if (!tl) tl = { x: tr.x + bl.x - br.x, y: tr.y + bl.y - br.y };
            else if (!tr) tr = { x: tl.x + br.x - bl.x, y: tl.y + br.y - bl.y };
            else if (!br) br = { x: tr.x + bl.x - tl.x, y: tr.y + bl.y - tl.y };
            else if (!bl) bl = { x: tl.x + br.x - tr.x, y: tl.y + br.y - tr.y };

            if (tl.x <= 0.22 * workW && tl.y <= 0.24 * workH
              && tr.x >= 0.78 * workW && tr.y <= 0.24 * workH
              && bl.x <= 0.22 * workW && bl.y >= 0.76 * workH
              && br.x >= 0.78 * workW && br.y >= 0.76 * workH
              && (tr.x - tl.x) >= 0.65 * workW
              && (bl.y - tl.y) >= 0.60 * workH) {
              return { canvas: srcCanvas, cropped: false };
            }
          }
        }

        const candidates = this.findAllConcentricSquareCandidates(gray, workW, workH);
        quad = this.selectBestA5AnchorQuad(candidates, gray, workW, workH);
      } finally {
        workCanvas.width = 0;
        workCanvas.height = 0;
      }

      if (!quad) {
        return { canvas: srcCanvas, cropped: false };
      }

      const scaleX = srcW / workW;
      const scaleY = srcH / workH;
      const tl = { x: quad.tl.x * scaleX, y: quad.tl.y * scaleY };
      const tr = { x: quad.tr.x * scaleX, y: quad.tr.y * scaleY };
      const br = { x: quad.br.x * scaleX, y: quad.br.y * scaleY };
      const bl = { x: quad.bl.x * scaleX, y: quad.bl.y * scaleY };

      const cardW = 0.5 * (Math.hypot(tr.x - tl.x, tr.y - tl.y) + Math.hypot(br.x - bl.x, br.y - bl.y));
      const cardH = 0.5 * (Math.hypot(bl.x - tl.x, bl.y - tl.y) + Math.hypot(br.x - tr.x, br.y - tr.y));
      const angle = Math.atan2(tr.y - tl.y, tr.x - tl.x);
      const marginX = Math.round(cardW * 0.055);
      const marginY = Math.round(cardH * 0.060);

      // 1. Kayıpsız eksen hizalı kırpma yolu (<= 8 derece eğim)
      if (!quad.isRotated90 && Math.abs(angle) <= (8 * Math.PI / 180)) {
        const minX = Math.floor(Math.min(tl.x, bl.x) - marginX);
        const maxX = Math.ceil(Math.max(tr.x, br.x) + marginX);
        const minY = Math.floor(Math.min(tl.y, tr.y) - marginY);
        const maxY = Math.ceil(Math.max(bl.y, br.y) + marginY);
        const cropW = maxX - minX;
        const cropH = maxY - minY;

        if (cropW >= 80 && cropH >= 60) {
          const mTLx = tl.x - minX, mTLy = tl.y - minY;
          const mTRx = tr.x - minX, mTRy = tr.y - minY;
          const mBRx = br.x - minX, mBRy = br.y - minY;
          const mBLx = bl.x - minX, mBLy = bl.y - minY;

          const anchorsInsideOuterQuads =
            mTLx <= 0.14 * cropW && mTLy <= 0.16 * cropH &&
            mTRx >= 0.86 * cropW && mTRy <= 0.16 * cropH &&
            mBLx <= 0.14 * cropW && mBLy >= 0.84 * cropH &&
            mBRx >= 0.86 * cropW && mBRy >= 0.84 * cropH;

          if (anchorsInsideOuterQuads) {
            const outCanvas = document.createElement('canvas');
            outCanvas.width = cropW;
            outCanvas.height = cropH;
            const oCtx = outCanvas.getContext('2d');
            if (oCtx) {
              oCtx.fillStyle = '#ffffff';
              oCtx.fillRect(0, 0, cropW, cropH);
              const sx0 = Math.max(0, minX);
              const sy0 = Math.max(0, minY);
              const sx1 = Math.min(srcW, maxX);
              const sy1 = Math.min(srcH, maxY);
              const sw = sx1 - sx0;
              const sh = sy1 - sy0;
              if (sw > 0 && sh > 0) {
                oCtx.drawImage(srcCanvas, sx0, sy0, sw, sh, sx0 - minX, sy0 - minY, sw, sh);
                return { canvas: outCanvas, cropped: true };
              }
            }
            outCanvas.width = 0;
            outCanvas.height = 0;
          }
        }
      }

      // 2. Rijit döndürme + kırpma yolu (90 derece dönük veya >8 derece eğimli kağıtlar)
      const outW = Math.max(80, Math.round(cardW + 2 * marginX));
      const outH = Math.max(60, Math.round(cardH + 2 * marginY));
      const cx = (tl.x + tr.x + br.x + bl.x) * 0.25;
      const cy = (tl.y + tr.y + br.y + bl.y) * 0.25;

      let outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const rCtx = outCanvas.getContext('2d');
      if (!rCtx) {
        outCanvas.width = 0;
        outCanvas.height = 0;
        return { canvas: srcCanvas, cropped: false };
      }
      rCtx.fillStyle = '#ffffff';
      rCtx.fillRect(0, 0, outW, outH);
      rCtx.save();
      rCtx.translate(outW * 0.5, outH * 0.5);
      rCtx.rotate(-angle);
      rCtx.drawImage(srcCanvas, -cx, -cy);
      rCtx.restore();

      // 90 derece dikey dönmüş çekimlerde 180 derece yön kontrolü (ArUco sağ üstte mi, sol altta mı?)
      if (quad.isRotated90 && window.OmrEngine && typeof window.OmrEngine.scanArucoInGrayscale === 'function') {
        const probeW = Math.min(900, outW);
        const probeH = Math.max(60, Math.round(outH * (probeW / outW)));
        const pCanvas = document.createElement('canvas');
        pCanvas.width = probeW;
        pCanvas.height = probeH;
        let flip180 = false;
        try {
          const pCtx = pCanvas.getContext('2d', { willReadFrequently: true });
          if (pCtx) {
            pCtx.drawImage(outCanvas, 0, 0, probeW, probeH);
            const pData = pCtx.getImageData(0, 0, probeW, probeH).data;
            const pGray = new Uint8Array(probeW * probeH);
            for (let i = 0, p = 0; i < pData.length; i += 4, p++) {
              pGray[p] = (pData[i] * 77 + pData[i + 1] * 150 + pData[i + 2] * 29) >> 8;
            }
            const topRightAruco = window.OmrEngine.scanArucoInGrayscale(
              pGray, probeW, probeH,
              Math.round(probeW * 0.68), Math.round(probeW * 0.98),
              0, Math.round(probeH * 0.30)
            );
            if (!topRightAruco || !topRightAruco.success) {
              const botLeftAruco = window.OmrEngine.scanArucoInGrayscale(
                pGray, probeW, probeH,
                Math.round(probeW * 0.02), Math.round(probeW * 0.32),
                Math.round(probeH * 0.70), probeH
              );
              if (botLeftAruco && botLeftAruco.success) {
                flip180 = true;
              }
            }
          }
        } finally {
          pCanvas.width = 0;
          pCanvas.height = 0;
        }

        if (flip180) {
          const flippedCanvas = document.createElement('canvas');
          flippedCanvas.width = outW;
          flippedCanvas.height = outH;
          const fCtx = flippedCanvas.getContext('2d');
          if (fCtx) {
            fCtx.fillStyle = '#ffffff';
            fCtx.fillRect(0, 0, outW, outH);
            fCtx.save();
            fCtx.translate(outW * 0.5, outH * 0.5);
            fCtx.rotate(Math.PI);
            fCtx.drawImage(outCanvas, -outW * 0.5, -outH * 0.5);
            fCtx.restore();
            outCanvas.width = 0;
            outCanvas.height = 0;
            outCanvas = flippedCanvas;
          } else {
            flippedCanvas.width = 0;
            flippedCanvas.height = 0;
          }
        }
      }

      return { canvas: outCanvas, cropped: true };
    },

    // Görüntü Analizi (OMREngine, ArUco ve QR Kod Okuma)
    async processImageCanvas(canvas, bounds = null, liveQr = null, liveAruco = null, isBatchScan = false) {
      if (this.scanContext === 'task_test' || this.omrSectionTab === 'task_tests') {
        return await this.processTaskTestImageCanvas(canvas, bounds, liveQr, liveAruco, isBatchScan);
      }

      const students = this.getActiveStudents();
      const exam = this.activeExam;

      if (!exam) {
        this.isProcessingFrame = false;
        return null;
      }

      const data = this.getData();
      const allExams = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations : [];

      let scanResult = null;
      if (window.OmrEngine && typeof window.OmrEngine.scanDocumentPage === 'function') {
        const effectivePerPage = parseInt(this.currentPaperFormat || (exam && exam.perPage), 10) || 2;
        let scanInputCanvas = canvas;
        if (!bounds && effectivePerPage === 2 && typeof this.isolateA5FormCanvas === 'function') {
          const isolated = this.isolateA5FormCanvas(canvas, effectivePerPage);
          if (isolated && isolated.canvas && isolated.canvas !== canvas) {
            scanInputCanvas = isolated.canvas;
          }
        }
        try {
          scanResult = await window.OmrEngine.scanDocumentPage(scanInputCanvas, exam, students, {
            isDoubleForm: false,
            perPage: effectivePerPage,
            sensitivity: this.currentSensitivity,
            bounds: bounds,
            isMobileCamera: true,
            allExams: allExams,
            liveDetectedQr: liveQr,
            liveAruco: liveAruco
          });
        } finally {
          if (scanInputCanvas && scanInputCanvas !== canvas) {
            scanInputCanvas.width = 0;
            scanInputCanvas.height = 0;
          }
        }
      }

      if (scanResult && scanResult.success && Array.isArray(scanResult.cards) && scanResult.cards.length > 0) {
        // Otomatik Sınav Eşleme Kontrolü: Fiziksel form farklı bir sınava (ör. Ai5 çoklu ders) aitse
        if (scanResult.cards[0] && scanResult.cards[0].autoSwitchedExam) {
          const sw = scanResult.cards[0].autoSwitchedExam;
          this.activeExam = sw;
          try {
            localStorage.setItem('companion_last_active_exam_id', sw.id);
          } catch(e) {}
          const examTag = document.getElementById('omr-camera-exam-name');
          if (examTag) examTag.textContent = sw.examName;
          if (window.Companion) {
            window.Companion.showToast(`🎯 Form '${sw.examName}' (${sw.isMultiSubject ? sw.subjects.length + ' Ders' : 'Tek Ders'}) ile eşleştirildi!`, 'info');
          }
        }

        const currentActiveExam = this.activeExam || exam;
        const activeRoster = this.getActiveStudents();
        const globalStudents = Array.isArray(data.students) ? data.students : [];
        const savedResults = [];

        scanResult.cards.forEach((card, cIdx) => {
          let matched = card.matched || card.candidate || null;
          if (!matched) {
            const rawNo = String(card.arucoStudentNumber || card.rawStudentNo || '').trim();
            const rawInt = parseInt(rawNo, 10);
            if (rawNo && rawNo !== '-' && rawNo !== '0') {
              const matchFn = (s) => {
                if (!s) return false;
                const sn = String(s.number ?? s.no ?? s.studentNo ?? '').trim();
                return sn && (sn === rawNo || (rawInt > 0 && parseInt(sn, 10) === rawInt));
              };
              matched = activeRoster.find(matchFn) || students.find(matchFn) || globalStudents.find(matchFn) || null;
            }
          }
          if (!matched && activeRoster.length === 1) {
            matched = activeRoster[0];
          }
          const stuName = matched ? `${matched.name} ${matched.surname || ''}`.trim() : (card.studentName || card.rawStudentName || (scanResult.cards.length > 1 ? `Form #${cIdx + 1}` : 'Öğrenci'));
          const stuNo = matched ? (matched.number || matched.no || '-') : (card.studentNo || card.rawStudentNo || '-');
          const stuId = matched ? matched.id : (card.studentId || ('temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5) + '_' + cIdx));

          const cardResult = {
            studentId: stuId,
            studentName: stuName,
            studentNo: stuNo,
            correct: card.correctCount,
            wrong: card.wrongCount,
            blank: card.blankCount,
            net: card.net,
            score: card.score,
            answers: card.answers,
            questionDetails: card.questionDetails,
            subjectBreakdown: card.subjectBreakdown || {},
            thumbUrl: card.thumbUrl
          };

          this.saveExamResult(currentActiveExam.id, stuId, cardResult);
          savedResults.push(cardResult);
        });

        this.activeCardResult = savedResults[0];
        if (!isBatchScan) {
          playSuccessBeep();
          if (window.Companion) window.Companion.vibrate([40, 30, 40]);
        }

        if (savedResults.length > 1 && !isBatchScan) {
          const names = savedResults.map(r => r.studentName).join(', ');
          if (window.Companion) window.Companion.showToast(`✅ ${savedResults.length} Öğrenci Formu Okundu: ${names}`, 'success');
        }

        const modal = document.getElementById('companion-omr-camera-modal');
        const isModalOpen = modal && modal.style.display !== 'none';
        if (isModalOpen) {
          this.showResultHud(this.activeCardResult);
        } else if (!isBatchScan) {
          const r = this.activeCardResult;
          if (window.Companion) {
            window.Companion.showToast(`✅ ${r.studentName}: ${r.score} Puan (${r.correct}D ${r.wrong}Y ${r.blank}B)`, 'success');
          }
          this.renderHub();
        }

        const isUnmatched = this.activeCardResult.isUnmatched || 
                            !this.activeCardResult.studentId || 
                            (this.activeCardResult.studentId.startsWith('temp_') && (!this.activeCardResult.studentNo || this.activeCardResult.studentNo === '-')) || 
                            !this.activeCardResult.studentNo || 
                            this.activeCardResult.studentNo === '-' || 
                            this.activeCardResult.studentName === 'Öğrenci' || 
                            (typeof this.activeCardResult.studentName === 'string' && (this.activeCardResult.studentName.startsWith('Öğrenci #') || this.activeCardResult.studentName.includes('Eşleştirilemedi')));

        if (isUnmatched && !isBatchScan) {
          this.openStudentPickerModal();
        }

        if (this.autoAdvance && !isUnmatched && isModalOpen) {
          const nextBtnText = document.getElementById('omr-btn-next-text');
          let count = 2;
          if (nextBtnText) nextBtnText.textContent = `Sonraki Form (${count})`;
          this.autoAdvanceTimer = setInterval(() => {
            count--;
            if (count > 0) {
              if (nextBtnText) nextBtnText.textContent = `Sonraki Form (${count})`;
            } else {
              clearInterval(this.autoAdvanceTimer);
              this.autoAdvanceTimer = null;
              this.acceptResultAndNext();
            }
          }, 700);
        }
        return savedResults;
      } else {
        if (!isBatchScan) {
          playNoticeBeep();
          const guideBox = document.getElementById('omr-guide-box');
          const statusPill = document.getElementById('omr-status-pill');
          const statusText = document.getElementById('omr-status-text');
          guideBox && guideBox.classList.remove('locked');
          statusPill && statusPill.classList.remove('success');
          if (statusText) statusText.textContent = 'Optik formu kılavuza oturtun';
          if (window.Companion) {
            window.Companion.vibrate(50);
            window.Companion.showToast('Optik form algılanamadı.');
          }
        }
        this.isProcessingFrame = false;
        this.scanCooldownUntil = Date.now() + 1500;
        return null;
      }
    },

    // Tarayıcı Ana İş Parçacığına Nefes Aldır (Ekranın Donmadan Boyanmasını Sağlar)
    yieldToUiPaint(delayMs = 24) {
      return new Promise(resolve => {
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => setTimeout(resolve, delayMs));
        } else {
          setTimeout(resolve, delayMs);
        }
      });
    },

    formatDurationSec(totalSec) {
      const sec = Math.max(0, Math.round(totalSec || 0));
      if (sec < 60) return `${sec} sn`;
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m} dk ${s < 10 ? '0' + s : s} sn`;
    },

    isCardResultUnmatched(res) {
      if (!res) return true;
      return !!(
        res.isUnmatched ||
        !res.studentId ||
        (String(res.studentId).startsWith('temp_') && (!res.studentNo || res.studentNo === '-')) ||
        !res.studentNo ||
        res.studentNo === '-' ||
        res.studentName === 'Öğrenci' ||
        (typeof res.studentName === 'string' && (res.studentName.startsWith('Öğrenci #') || res.studentName.startsWith('Form #') || res.studentName.includes('Eşleştirilemedi')))
      );
    },

    openBatchEvalModal(totalSheets) {
      if (this._batchEvalTimer) {
        clearInterval(this._batchEvalTimer);
        this._batchEvalTimer = null;
      }
      if (this._batchAutoCloseTimer) {
        clearTimeout(this._batchAutoCloseTimer);
        this._batchAutoCloseTimer = null;
      }

      let modal = document.getElementById('companion-omr-batch-progress-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'companion-omr-batch-progress-modal';
        modal.className = 'c-omr-batch-modal-overlay';
        document.body.appendChild(modal);
      }

      const examName = (this.activeExam && this.activeExam.examName) ? this.activeExam.examName : 'Optik Sınav';
      const examSub = this.activeExam
        ? (this.activeExam.isMultiSubject
            ? `${(this.activeExam.subjects || []).length} Ders • ${this.activeExam.totalQuestions || 32} Soru`
            : `${this.activeExam.totalQuestions || 20} Soru`)
        : '';

      modal.innerHTML = `
        <div class="c-omr-batch-modal-card">
          <!-- Üst Başlık -->
          <div class="c-omr-batch-header">
            <div class="c-omr-batch-pulse-icon" id="omr-batch-header-icon">📑</div>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 16px; font-weight: 800; color: #ffffff; line-height: 1.25;" id="omr-batch-main-title">
                Optik Kağıtlar Değerlendiriliyor
              </div>
              <div style="font-size: 11.5px; color: #93c5fd; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px;">
                ${examName}${examSub ? ` • ${examSub}` : ''}
              </div>
            </div>
          </div>

          <!-- İlerleme Çubuğu ve Sayaçlar -->
          <div style="background: rgba(15, 23, 42, 0.55); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 14px; padding: 12px 14px;">
            <div style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px;">
              <span id="omr-batch-counter-label" style="font-size: 13.5px; font-weight: 800; color: #e2e8f0;">
                1 / ${totalSheets} Optik Kağıt
              </span>
              <span id="omr-batch-percent-label" style="font-size: 16px; font-weight: 900; color: #38bdf8;">
                %0
              </span>
            </div>

            <progress
              id="omr-batch-progress-el"
              class="c-omr-batch-progress-el"
              value="0"
              max="${Math.max(1, totalSheets)}"
              aria-labelledby="omr-batch-counter-label"
            ></progress>

            <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 8px; font-size: 11px; color: #94a3b8; font-weight: 600;">
              <span id="omr-batch-elapsed-text">⏱️ Geçen süre: 0 sn</span>
              <span id="omr-batch-eta-text">⏳ Kalan: Hesaplanıyor...</span>
            </div>
          </div>

          <!-- Anlık Adım Açıklama Kutusu (Polite Live Region) -->
          <div class="c-omr-batch-step-box" role="status" aria-live="polite">
            <div style="display: flex; align-items: center; gap: 8px;">
              <div class="c-omr-batch-spinner" id="omr-batch-step-spinner"></div>
              <span id="omr-batch-step-title" style="font-size: 12.5px; font-weight: 800; color: #c7d2fe;">
                Adım 1 / ${totalSheets}: Optik kağıtlar hazırlanıyor...
              </span>
            </div>
            <div id="omr-batch-step-desc" style="font-size: 11.5px; color: #cbd5e1; line-height: 1.4; padding-left: 24px;">
              Taranan ${totalSheets} adet optik kağıt sırayla okunup puanlanacak. Lütfen bekleyin...
            </div>
          </div>

          <!-- 3'lü Canlı Özet İstatistikleri -->
          <div class="c-omr-batch-stats-grid">
            <div class="c-omr-batch-stat-pill">
              <span style="font-size: 10px; color: #94a3b8; font-weight: 700;">İŞLENEN KAĞIT</span>
              <span id="omr-batch-stat-sheets" style="font-size: 14px; font-weight: 900; color: #f8fafc;">0 / ${totalSheets}</span>
            </div>
            <div class="c-omr-batch-stat-pill">
              <span style="font-size: 10px; color: #6ee7b7; font-weight: 700;">OKUNAN ÖĞRENCİ</span>
              <span id="omr-batch-stat-students" style="font-size: 14px; font-weight: 900; color: #10b981;">0</span>
            </div>
            <div class="c-omr-batch-stat-pill">
              <span style="font-size: 10px; color: #fcd34d; font-weight: 700;">DİKKAT / UYARI</span>
              <span id="omr-batch-stat-warnings" style="font-size: 14px; font-weight: 900; color: #fbbf24;">0</span>
            </div>
          </div>

          <!-- Canlı Adım Adım Okunan Öğrenciler Akışı -->
          <div style="display: flex; flex-direction: column; gap: 5px; flex: 1; min-height: 0;">
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 800; color: #94a3b8; padding: 0 2px;">
              <span>CANLI DEĞERLENDİRME AKIŞI</span>
              <span id="omr-batch-feed-sub">Adım adım güncellenir</span>
            </div>
            <div class="c-omr-batch-feed-wrap" id="omr-batch-feed-list"></div>
          </div>

          <!-- Alt Kapat / Sonuçları Gör Butonu (Tamamlandığında Aktifleşir) -->
          <button
            type="button"
            id="omr-batch-done-btn"
            class="c-btn-primary"
            style="display: none; width: 100%; height: 44px; justify-content: center; font-size: 14px; font-weight: 800; border-radius: 12px; background: linear-gradient(135deg, #059669, #10b981);"
            onclick="window.CompanionOmr.closeBatchEvalModal()"
          >
            <span>✅ Sonuçları Görüntüle</span>
          </button>
        </div>
      `;

      modal.style.display = 'flex';

      this._batchStartTime = Date.now();
      this._batchCompletedSheets = 0;
      this._batchTotalSheets = totalSheets;

      this._batchEvalTimer = setInterval(() => {
        const elapsedSec = Math.floor((Date.now() - this._batchStartTime) / 1000);
        const elapsedEl = document.getElementById('omr-batch-elapsed-text');
        if (elapsedEl) {
          elapsedEl.textContent = `⏱️ Geçen süre: ${this.formatDurationSec(elapsedSec)}`;
        }
        const etaEl = document.getElementById('omr-batch-eta-text');
        if (etaEl && this._batchCompletedSheets > 0 && this._batchCompletedSheets < this._batchTotalSheets) {
          const avgMs = (Date.now() - this._batchStartTime) / this._batchCompletedSheets;
          const remSheets = this._batchTotalSheets - this._batchCompletedSheets;
          const remSec = Math.max(1, Math.ceil((avgMs * remSheets) / 1000));
          etaEl.textContent = `⏳ Kalan: ~${this.formatDurationSec(remSec)}`;
        }
      }, 1000);
    },

    updateBatchEvalProgress({ stepNum, total, progressValue, stepTitle, stepDesc, processedSheets, readStudents, warnings }) {
      const counterEl = document.getElementById('omr-batch-counter-label');
      const pctEl = document.getElementById('omr-batch-percent-label');
      const progEl = document.getElementById('omr-batch-progress-el');
      const titleEl = document.getElementById('omr-batch-step-title');
      const descEl = document.getElementById('omr-batch-step-desc');
      const statSheetsEl = document.getElementById('omr-batch-stat-sheets');
      const statStudentsEl = document.getElementById('omr-batch-stat-students');
      const statWarnEl = document.getElementById('omr-batch-stat-warnings');
      const etaEl = document.getElementById('omr-batch-eta-text');

      const safeTotal = Math.max(1, total);
      const val = Math.min(safeTotal, Math.max(0, progressValue));
      const pct = Math.min(100, Math.round((val / safeTotal) * 100));

      if (counterEl && stepNum !== undefined) {
        counterEl.textContent = `${Math.min(stepNum, safeTotal)} / ${safeTotal} Optik Kağıt`;
      }
      if (pctEl) pctEl.textContent = `%${pct}`;
      if (progEl) {
        progEl.max = safeTotal;
        progEl.value = val;
      }
      if (titleEl && stepTitle) titleEl.textContent = stepTitle;
      if (descEl && stepDesc) descEl.textContent = stepDesc;
      if (statSheetsEl && processedSheets !== undefined) statSheetsEl.textContent = `${processedSheets} / ${safeTotal}`;
      if (statStudentsEl && readStudents !== undefined) statStudentsEl.textContent = String(readStudents);
      if (statWarnEl && warnings !== undefined) statWarnEl.textContent = String(warnings);

      if (processedSheets !== undefined) {
        this._batchCompletedSheets = processedSheets;
        if (etaEl) {
          if (processedSheets >= safeTotal) {
            etaEl.textContent = '✅ Tamamlandı';
          } else if (processedSheets > 0) {
            const avgMs = (Date.now() - (this._batchStartTime || Date.now())) / processedSheets;
            const remSec = Math.max(1, Math.ceil((avgMs * (safeTotal - processedSheets)) / 1000));
            etaEl.textContent = `⏳ Kalan: ~${this.formatDurationSec(remSec)}`;
          }
        }
      }
    },

    setBatchFeedActiveRow(stepNum, total, statusText) {
      const list = document.getElementById('omr-batch-feed-list');
      if (!list) return;
      let row = document.getElementById(`omr-batch-row-${stepNum}`);
      if (!row) {
        row = document.createElement('div');
        row.id = `omr-batch-row-${stepNum}`;
        row.className = 'c-omr-batch-feed-item active-scan';
        list.prepend(row);
      }
      row.className = 'c-omr-batch-feed-item active-scan';
      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
          <div class="c-omr-batch-spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>
          <div style="min-width: 0;">
            <div style="font-weight: 800; color: #e0e7ff; font-size: 12px;">
              #${stepNum}. Optik Kağıt (${stepNum}/${total})
            </div>
            <div style="font-size: 11px; color: #a5b4fc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${statusText}
            </div>
          </div>
        </div>
        <span style="font-size: 10.5px; font-weight: 800; color: #818cf8; background: rgba(99, 102, 241, 0.2); padding: 3px 7px; border-radius: 999px; flex-shrink: 0;">
          Okunuyor...
        </span>
      `;
    },

    resolveBatchFeedRow(stepNum, cardResults, errText = null) {
      const list = document.getElementById('omr-batch-feed-list');
      if (!list) return;
      let row = document.getElementById(`omr-batch-row-${stepNum}`);
      if (!row) {
        row = document.createElement('div');
        row.id = `omr-batch-row-${stepNum}`;
        list.prepend(row);
      }

      if (Array.isArray(cardResults) && cardResults.length > 0) {
        const first = cardResults[0];
        const unmatched = cardResults.some(r => this.isCardResultUnmatched(r));
        row.className = `c-omr-batch-feed-item ${unmatched ? 'warn-scan' : 'success-scan'}`;

        if (cardResults.length === 1) {
          const scoreStr = Number(first.score || 0).toFixed(1);
          const netStr = Number(first.net || 0).toFixed(1);
          const stuTitle = unmatched
            ? `⚠️ ${first.studentName || 'Öğrenci Eşleşmedi'}`
            : `✅ ${first.studentName}`;
          const subLine = `Kağıt #${stepNum} • No: ${first.studentNo || '-'} • ${first.correct || 0}D ${first.wrong || 0}Y ${first.blank || 0}B`;

          row.innerHTML = `
            <div style="min-width: 0; flex: 1;">
              <div style="font-weight: 800; color: ${unmatched ? '#fde68a' : '#f8fafc'}; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${stuTitle}
              </div>
              <div style="font-size: 10.5px; color: #94a3b8;">
                ${subLine}
              </div>
            </div>
            <div style="text-align: right; flex-shrink: 0;">
              <div style="font-size: 12.5px; font-weight: 900; color: #34d399;">${scoreStr} P</div>
              <div style="font-size: 10px; font-weight: 700; color: #93c5fd;">${netStr} Net</div>
            </div>
          `;
        } else {
          const names = cardResults.map(r => `${r.studentName} (${Number(r.score || 0).toFixed(0)}P)`).join(', ');
          row.innerHTML = `
            <div style="min-width: 0; flex: 1;">
              <div style="font-weight: 800; color: #f8fafc; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ✅ Kağıt #${stepNum}: ${cardResults.length} Form Okundu
              </div>
              <div style="font-size: 10.5px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${names}
              </div>
            </div>
            <span style="font-size: 11px; font-weight: 800; color: #34d399; flex-shrink: 0;">+${cardResults.length} Öğrenci</span>
          `;
        }
      } else {
        row.className = 'c-omr-batch-feed-item error-scan';
        row.innerHTML = `
          <div style="min-width: 0; flex: 1;">
            <div style="font-weight: 800; color: #fca5a5; font-size: 12px;">
              ⚠️ Kağıt #${stepNum} — Optik Form Algılanamadı
            </div>
            <div style="font-size: 10.5px; color: #94a3b8;">
              ${errText || 'Köşe referansları bulunamadı, lütfen bu kağıdı tekli kamerayla okutun.'}
            </div>
          </div>
          <span style="font-size: 10.5px; font-weight: 800; color: #f87171; flex-shrink: 0;">Atlandı</span>
        `;
      }
    },

    finishBatchEvalModal(totalSheets, readStudentsCount, warningsCount) {
      if (this._batchEvalTimer) {
        clearInterval(this._batchEvalTimer);
        this._batchEvalTimer = null;
      }

      const iconEl = document.getElementById('omr-batch-header-icon');
      const mainTitleEl = document.getElementById('omr-batch-main-title');
      const spinnerEl = document.getElementById('omr-batch-step-spinner');
      const stepTitleEl = document.getElementById('omr-batch-step-title');
      const stepDescEl = document.getElementById('omr-batch-step-desc');
      const doneBtn = document.getElementById('omr-batch-done-btn');
      const elapsedSec = Math.max(1, Math.round((Date.now() - (this._batchStartTime || Date.now())) / 1000));
      const elapsedEl = document.getElementById('omr-batch-elapsed-text');

      if (iconEl) {
        iconEl.classList.add('done');
        iconEl.textContent = '✅';
      }
      if (mainTitleEl) {
        mainTitleEl.textContent = 'Değerlendirme Tamamlandı!';
      }
      if (spinnerEl) {
        spinnerEl.style.display = 'none';
      }
      if (elapsedEl) {
        elapsedEl.textContent = `⏱️ Toplam süre: ${this.formatDurationSec(elapsedSec)}`;
      }

      this.updateBatchEvalProgress({
        stepNum: totalSheets,
        total: totalSheets,
        progressValue: totalSheets,
        stepTitle: `🎉 ${totalSheets} / ${totalSheets} Kağıt Değerlendirildi (${readStudentsCount} Öğrenci)`,
        stepDesc: warningsCount > 0
          ? `${readStudentsCount} öğrenci puanlandı. ${warningsCount} kağıtta eşleşme/okuma uyarısı var, listeden kontrol edebilirsiniz.`
          : `Tüm optik kağıtlar başarıyla okundu ve öğrenci puanları hesaplandı.`,
        processedSheets: totalSheets,
        readStudents: readStudentsCount,
        warnings: warningsCount
      });

      if (stepTitleEl) stepTitleEl.style.color = '#6ee7b7';
      if (stepDescEl) stepDescEl.style.paddingLeft = '0';

      if (doneBtn) {
        doneBtn.style.display = 'flex';
        doneBtn.innerHTML = `<span>✅ Sonuçları Gör (${readStudentsCount} Öğrenci)</span>`;
      }

      // Kullanıcı hemen kapatmazsa kısa süre sonra otomatik kapatıp listeyi göster
      const autoCloseDelay = totalSheets > 3 ? 2200 : 1100;
      this._batchAutoCloseTimer = setTimeout(() => {
        this.closeBatchEvalModal();
      }, autoCloseDelay);
    },

    closeBatchEvalModal() {
      if (this._batchEvalTimer) {
        clearInterval(this._batchEvalTimer);
        this._batchEvalTimer = null;
      }
      if (this._batchAutoCloseTimer) {
        clearTimeout(this._batchAutoCloseTimer);
        this._batchAutoCloseTimer = null;
      }
      const modal = document.getElementById('companion-omr-batch-progress-modal');
      if (modal) modal.style.display = 'none';
      this.renderHub();
    },

    // Google ML Kit Belge Tarayıcı Başarılı Döndüğünde Çağrılır
    async onDocumentScanSuccess(urls, base64List) {
      if (this.scanContext === 'task_test' || this.taskScanSession) {
        return await this.onTaskDocumentScanSuccess(urls, base64List);
      }

      const items = (Array.isArray(urls) && urls.length > 0) ? urls : (Array.isArray(base64List) ? base64List : []);
      if (!items || items.length === 0) {
        if (window.Companion) window.Companion.showToast('Taranan belge bulunamadı.');
        return;
      }

      let readCardsCount = 0;
      let warningsCount = 0;
      const total = items.length;
      const isBatch = total > 1;

      // Adım adım ilerleme modalını hemen aç ve ilk boyama için ana iş parçacığına nefes aldır
      this.openBatchEvalModal(total);
      await this.yieldToUiPaint(30);

      for (let i = 0; i < total; i++) {
        const stepNum = i + 1;
        const src = items[i];

        // ADIM A: Görselin Yüklenmesi ve Hazırlanması
        this.setBatchFeedActiveRow(stepNum, total, 'Görsel belleğe yükleniyor ve hazırlanıyor...');
        this.updateBatchEvalProgress({
          stepNum,
          total,
          progressValue: i + 0.2,
          stepTitle: `Adım ${stepNum} / ${total}: ${stepNum}. Optik Kağıt Hazırlanıyor`,
          stepDesc: `${stepNum}. sıradaki optik kağıt görüntüsü işlenmek üzere hazırlanıyor...`,
          processedSheets: i,
          readStudents: readCardsCount,
          warnings: warningsCount
        });
        await this.yieldToUiPaint(20);

        try {
          const img = await new Promise((resolve, reject) => {
            const im = new Image();
            im.crossOrigin = 'anonymous';
            im.onload = () => resolve(im);
            im.onerror = (e) => reject(e);
            im.src = src;
          });

          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);

          // ADIM B: Köşe Hizalama, ArUco Öğrenci Kimliği ve Şıkların Okunması
          this.setBatchFeedActiveRow(stepNum, total, 'Köşe hizalama, ArUco öğrenci no ve şıklar okunuyor...');
          this.updateBatchEvalProgress({
            stepNum,
            total,
            progressValue: i + 0.55,
            stepTitle: `Adım ${stepNum} / ${total}: ${stepNum}. Optik Kağıt Değerlendiriliyor...`,
            stepDesc: `ArUco öğrenci kimliği, cevap anahtarı ve işaretlenen şıklar analiz ediliyor...`,
            processedSheets: i,
            readStudents: readCardsCount,
            warnings: warningsCount
          });
          await this.yieldToUiPaint(25);

          const cardResults = await this.processImageCanvas(canvas, null, null, null, isBatch);

          // Android WebView RAM şişmesini önlemek için geçici canvas belleğini serbest bırak
          canvas.width = 0;
          canvas.height = 0;

          // ADIM C: Okunan Öğrenci Sonucunun Bildirilmesi
          if (Array.isArray(cardResults) && cardResults.length > 0) {
            readCardsCount += cardResults.length;
            const hasUnmatched = cardResults.some(r => this.isCardResultUnmatched(r));
            if (hasUnmatched) warningsCount++;

            this.resolveBatchFeedRow(stepNum, cardResults);
            const first = cardResults[0];
            this.updateBatchEvalProgress({
              stepNum,
              total,
              progressValue: stepNum,
              stepTitle: `✅ ${stepNum} / ${total}. Kağıt Okundu: ${first.studentName}`,
              stepDesc: `No: ${first.studentNo || '-'} • ${Number(first.score || 0).toFixed(1)} Puan (${first.correct || 0} Doğru, ${first.wrong || 0} Yanlış, ${first.blank || 0} Boş)`,
              processedSheets: stepNum,
              readStudents: readCardsCount,
              warnings: warningsCount
            });

            if (window.Companion && typeof window.Companion.vibrate === 'function') {
              window.Companion.vibrate(12);
            }
          } else {
            warningsCount++;
            this.resolveBatchFeedRow(stepNum, null, 'Optik form köşe referansları algılanamadı.');
            this.updateBatchEvalProgress({
              stepNum,
              total,
              progressValue: stepNum,
              stepTitle: `⚠️ ${stepNum} / ${total}. Kağıt Okunamadı`,
              stepDesc: `${stepNum}. kağıtta optik form köşeleri algılanamadı, sıradaki kağıda geçiliyor...`,
              processedSheets: stepNum,
              readStudents: readCardsCount,
              warnings: warningsCount
            });
          }
        } catch (err) {
          console.error(`Belge #${stepNum} işlenirken hata:`, err);
          warningsCount++;
          this.resolveBatchFeedRow(stepNum, null, 'Görsel okunurken beklenmeyen bir hata oluştu.');
          this.updateBatchEvalProgress({
            stepNum,
            total,
            progressValue: stepNum,
            stepTitle: `⚠️ ${stepNum} / ${total}. Kağıtta Hata Oluştu`,
            stepDesc: `${stepNum}. kağıt atlandı, sıradaki kağıda geçiliyor...`,
            processedSheets: stepNum,
            readStudents: readCardsCount,
            warnings: warningsCount
          });
        }

        await this.yieldToUiPaint(25);
      }

      if (readCardsCount > 0) {
        playSuccessBeep();
      } else {
        playNoticeBeep();
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
        window.AndroidBridge.vibrate(60);
      }

      this.finishBatchEvalModal(total, readCardsCount, warningsCount);

      const totalInExam = (this.activeExam && this.activeExam.studentResults) ? Object.keys(this.activeExam.studentResults).length : readCardsCount;
      if (window.Companion) {
        window.Companion.showToast(`✅ ${readCardsCount} optik form değerlendirildi (Toplam: ${totalInExam} Öğrenci)`, 'success');
      }
      this.renderHub();
    },

    // Google ML Kit Belge Tarayıcı İptal Edildiğinde / Hata Aldığında Çağrılır
    onDocumentScanFailed(errorMsg) {
      console.log('Document scan failed/cancelled:', errorMsg);
      if (this.taskScanSession) {
        if (this.taskScanSession.mode === 'batch' && Array.isArray(this.taskScanSession.batchItems) && this.taskScanSession.batchItems.length > 0) {
          this.resetCurrentBatchStudentSlot();
          this.taskScanSession.stage = 'batch_ready';
          this.showTaskBatchStudentReadyOverlay(null);
        } else {
          this.clearTaskScanSession();
        }
      }
      if (window.Companion) {
        window.Companion.showToast(errorMsg || 'Belge tarama iptal edildi.');
      }
    },

    async onTaskDocumentScanSuccess(urls, base64List) {
      const items = (Array.isArray(urls) && urls.length > 0) ? urls : (Array.isArray(base64List) ? base64List : []);
      if (!items || items.length === 0) {
        this.clearTaskScanSession();
        if (window.Companion) window.Companion.showToast('Taranan belge bulunamadı.');
        return;
      }

      const src = items[0];
      const sess = this.taskScanSession;
      this.showTaskProcessingOverlay(sess ? (sess.currentPart || 1) : 1, sess, src);
      if (typeof this.yieldToUiPaint === 'function') {
        await this.yieldToUiPaint(25);
      }

      try {
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => resolve(im);
          im.onerror = (e) => reject(e);
          im.src = src;
        });

        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        canvas.getContext('2d').drawImage(img, 0, 0);

        await this.processTaskTestImageCanvas(canvas, null, null, null, false);
        canvas.width = 0;
        canvas.height = 0;
      } catch (err) {
        console.error('Görev testi belge okuma hatası:', err);
        this.isProcessingFrame = false;
        if (this.taskScanSession && !this.taskScanSession.useLiveCamera) {
          this.showTaskScanRetryOverlay(
            'Optik Form İşlenemedi',
            'Taranan A5 form okunamadı, lütfen tekrar tarayın.',
            this.taskScanSession.currentPart || 1
          );
        } else if (window.Companion) {
          window.Companion.showToast('⚠️ Taranan A5 form işlenemedi, lütfen tekrar deneyin.');
        }
      }
    },

    showResultHud(res) {
      const hud = document.getElementById('omr-result-hud');
      if (!hud) return;

      const avatar = document.getElementById('omr-hud-avatar');
      const name = document.getElementById('omr-hud-student-name');
      const no = document.getElementById('omr-hud-student-no');
      const score = document.getElementById('omr-hud-score-val');
      const correct = document.getElementById('omr-hud-correct');
      const wrong = document.getElementById('omr-hud-wrong');
      const blank = document.getElementById('omr-hud-blank');
      const net = document.getElementById('omr-hud-net');
      const nextBtnText = document.getElementById('omr-btn-next-text');

      if (avatar) avatar.textContent = (res.studentName || 'Ö')[0].toUpperCase();
      if (name) name.textContent = res.studentName;
      if (no) no.textContent = `No: ${res.studentNo}`;
      if (score) score.textContent = Number(res.score || 0).toFixed(1);
      if (correct) correct.textContent = res.correct;
      if (wrong) wrong.textContent = res.wrong;
      if (blank) blank.textContent = res.blank;
      if (net) net.textContent = Number(res.net || 0).toFixed(1);
      if (nextBtnText) nextBtnText.textContent = 'Kaydet & Sonraki Form';

      const examNameElem = document.getElementById('omr-hud-exam-name');
      const examTypeElem = document.getElementById('omr-hud-exam-type');
      if (this.activeExam) {
        if (examNameElem) examNameElem.textContent = this.activeExam.examName || 'Sınav';
        if (examTypeElem) {
          examTypeElem.textContent = this.activeExam.isMultiSubject 
            ? `📚 ${(this.activeExam.subjects || []).length} Ders • ${this.activeExam.totalQuestions || 32}S` 
            : `📄 ${this.activeExam.totalQuestions || 20} Soru`;
        }
      }

      // Eşleşmeyen Öğrenci Uyarısı
      const isUnmatched = res.isUnmatched || 
                          !res.studentId || 
                          res.studentId.startsWith('temp_') || 
                          !res.studentNo || 
                          res.studentNo === '-' || 
                          res.studentName === 'Öğrenci' || 
                          (typeof res.studentName === 'string' && (res.studentName.startsWith('Öğrenci #') || res.studentName.includes('Eşleştirilemedi')));
      const unmatchedAlert = document.getElementById('omr-unmatched-alert');
      if (unmatchedAlert) {
        unmatchedAlert.style.display = isUnmatched ? 'flex' : 'none';
      }

      // Çoklu Ders Kartları
      const subjGrid = document.getElementById('omr-hud-subjects-grid');
      if (subjGrid) {
        if (res.subjectBreakdown && Object.keys(res.subjectBreakdown).length > 0) {
          subjGrid.style.display = 'grid';
          subjGrid.innerHTML = Object.keys(res.subjectBreakdown).map(k => {
            const sb = res.subjectBreakdown[k];
            return `
              <div class="c-hud-subj-card">
                <div class="c-hud-subj-title">${sb.subjectName || k}</div>
                <div class="c-hud-subj-stats">
                  <span>${sb.correct || 0}D ${sb.wrong || 0}Y</span>
                  <span class="net">${Number(sb.net || 0).toFixed(1)} Net</span>
                </div>
              </div>
            `;
          }).join('');
        } else {
          subjGrid.style.display = 'none';
        }
      }

      hud.classList.add('show');
    },

    hideResultHud() {
      const hud = document.getElementById('omr-result-hud');
      if (hud) hud.classList.remove('show');
    },

    openStudentPickerModal() {
      if (this.autoAdvanceTimer) {
        clearInterval(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
      }
      const modal = document.getElementById('omr-student-picker-modal');
      if (!modal) return;
      const searchInput = document.getElementById('omr-student-search-input');
      if (searchInput) {
        searchInput.value = '';
        setTimeout(() => { try { searchInput.focus(); } catch(e) {} }, 150);
      }
      this.renderStudentPickerList('');
      modal.style.display = 'flex';
      requestAnimationFrame(() => modal.classList.add('active'));
      if (window.Companion) window.Companion.renderIcons();
    },

    closeStudentPickerModal() {
      const modal = document.getElementById('omr-student-picker-modal');
      if (modal) {
        modal.classList.remove('active');
        setTimeout(() => { modal.style.display = 'none'; }, 200);
      }
    },

    filterStudentPicker(searchTerm) {
      this.renderStudentPickerList(searchTerm);
    },

    renderStudentPickerList(filter = '') {
      const listEl = document.getElementById('omr-student-picker-list');
      if (!listEl) return;

      const students = this.getActiveStudents();
      const term = (filter || '').trim().toLowerCase();

      const filtered = students.filter(s => {
        if (!term) return true;
        const fullName = `${s.name} ${s.surname || ''}`.toLowerCase();
        const no = String(s.number || '');
        return fullName.includes(term) || no.includes(term);
      }).sort((a, b) => {
        const noA = parseInt(a.number, 10) || 0;
        const noB = parseInt(b.number, 10) || 0;
        return noA - noB;
      });

      if (filtered.length === 0) {
        listEl.innerHTML = '<div style="text-align: center; padding: 24px 0; color: #94a3b8; font-size: 13px;">Eşleşen öğrenci bulunamadı</div>';
        return;
      }

      listEl.innerHTML = filtered.map(s => {
        const initials = ((s.name ? s.name[0] : '') + (s.surname ? s.surname[0] : '')).toUpperCase() || 'Ö';
        const isCurrent = this.activeCardResult && String(this.activeCardResult.studentId) === String(s.id);
        return `
          <div class="c-student-scan-card ${isCurrent ? 'active' : ''}" style="cursor: pointer; padding: 10px 14px;" onclick="window.CompanionOmr.assignStudent('${s.id}')">
            <div class="c-student-scan-info">
              <div class="c-scan-card-avatar" style="${isCurrent ? 'background: #4f46e5; color: #fff;' : ''}">${initials}</div>
              <div class="c-scan-card-details">
                <div class="c-scan-card-name" style="font-size: 14px; font-weight: 800;">${s.name} ${s.surname || ''}</div>
                <div class="c-scan-card-sub" style="font-size: 12px; color: #64748b;">No: ${s.number || '-'}</div>
              </div>
            </div>
            <button type="button" class="c-btn-secondary" style="font-size: 11px; padding: 4px 10px; font-weight: 700; pointer-events: none;">
              Seç
            </button>
          </div>
        `;
      }).join('');
    },

    assignStudent(studentId) {
      if (!this.activeCardResult || !this.activeExam) return;
      const students = this.getActiveStudents();
      const stu = students.find(s => String(s.id) === String(studentId));
      if (!stu) return;

      const oldStudentId = this.activeCardResult.studentId;
      const newStudentId = stu.id;

      // Eski geçici kaydı temizle
      if (oldStudentId && oldStudentId !== newStudentId) {
        const data = this.getData();
        const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.activeExam.id));
        if (exam && exam.studentResults) {
          delete exam.studentResults[oldStudentId];
          if (exam.examScores) delete exam.examScores[oldStudentId];
          this.saveData(data);
          this.activeExam = exam;
        }
      }

      this.activeCardResult.studentId = newStudentId;
      this.activeCardResult.studentName = `${stu.name} ${stu.surname || ''}`.trim();
      this.activeCardResult.studentNo = stu.number || '-';

      this.saveExamResult(this.activeExam.id, newStudentId, this.activeCardResult);
      this.showResultHud(this.activeCardResult);

      // Optik inceleme modalı (Optiği Gör) açıksa anlık güncelle
      const optTitle = document.getElementById('opt-inspect-title');
      const optMeta = document.getElementById('opt-inspect-meta');
      const optAvatar = document.getElementById('opt-inspect-avatar');
      if (optTitle) optTitle.textContent = this.activeCardResult.studentName;
      if (optMeta) optMeta.textContent = `No: ${this.activeCardResult.studentNo} • Puan: ${Number(this.activeCardResult.score || 0).toFixed(1)} • ${this.activeCardResult.correct || 0}D ${this.activeCardResult.wrong || 0}Y ${this.activeCardResult.blank || 0}B`;
      if (optAvatar) optAvatar.textContent = (this.activeCardResult.studentName || 'Ö')[0].toUpperCase();

      this.closeStudentPickerModal();

      if (window.Companion) {
        window.Companion.showToast(`✅ ${this.activeCardResult.studentName} başarıyla eşleştirildi!`, 'success');
        window.Companion.vibrate(30);
      }
    },

    acceptResultAndNext() {
      if (this.autoAdvanceTimer) {
        clearInterval(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
      }
      this.hideResultHud();
      this.activeCardResult = null;
      this.isProcessingFrame = false;
      this.scanCooldownUntil = Date.now() + 1200;
      if (window.Companion) window.Companion.vibrate(15);
    },

    retryScan() {
      if (this.autoAdvanceTimer) {
        clearInterval(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
      }
      this.hideResultHud();
      this.activeCardResult = null;
      this.isProcessingFrame = false;
      this.scanCooldownUntil = Date.now() + 500;
    },

    saveExamResult(examId, studentId, res) {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId));
      if (!exam) return;

      if (!exam.studentResults) exam.studentResults = {};
      if (!exam.examScores) exam.examScores = {};

      // Aynı öğrencinin okul numarası veya farklı bir ID ile kaydedilmiş eski girdilerini temizle
      const students = this.getActiveStudents();
      const sNoStr = String(res.studentNo || res.studentNumber || '').trim();
      const matchedStu = students.find(s =>
        String(s.id) === String(studentId) ||
        (sNoStr && sNoStr !== '-' && String(s.number || '').trim() === sNoStr) ||
        (sNoStr && sNoStr !== '-' && parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(sNoStr, 10))
      );
      const canonicalStudentId = matchedStu ? String(matchedStu.id) : String(studentId);
      const canonicalName = matchedStu ? `${matchedStu.name || ''} ${matchedStu.surname || ''}`.trim() : res.studentName;
      const canonicalNo = matchedStu && matchedStu.number ? matchedStu.number : res.studentNo;

      let prevThumb = null;
      const normCanonName = (canonicalName || '').trim().toLocaleLowerCase('tr-TR');
      const isGenericCanonName = !normCanonName || normCanonName === 'öğrenci' || normCanonName.startsWith('öğrenci ') || normCanonName.startsWith('form ') || normCanonName.startsWith('eşleştirilemedi');

      Object.keys(exam.studentResults).forEach(k => {
        const existingRes = exam.studentResults[k];
        if (!existingRes) return;
        const kNo = String(existingRes.studentNo || existingRes.studentNumber || '').trim();
        const existingNormName = (existingRes.studentName || '').trim().toLocaleLowerCase('tr-TR');
        const isSameStudent =
          String(k) === canonicalStudentId ||
          String(k) === String(studentId) ||
          (canonicalNo && canonicalNo !== '-' && (String(k) === String(canonicalNo) || kNo === String(canonicalNo))) ||
          (!isGenericCanonName && existingNormName && existingNormName === normCanonName);
        if (isSameStudent) {
          if (existingRes.thumbUrl && !prevThumb) prevThumb = existingRes.thumbUrl;
          if (String(k) !== canonicalStudentId) {
            delete exam.studentResults[k];
            if (exam.examScores) delete exam.examScores[k];
          }
        }
      });

      const finalThumb = res.thumbUrl || prevThumb || null;
      if (finalThumb) {
        this.scannedCardImages = this.scannedCardImages || {};
        this.scannedCardImages[canonicalStudentId] = finalThumb;
        try {
          sessionStorage.setItem('omr_thumb_' + canonicalStudentId, finalThumb);
        } catch (e) {}
      }

      // Ağır base64 thumbUrl verisi localStorage'ın 5 MB sınırını doldurmaması için
      // yalnızca RAM'de (scannedCardImages) tutulur, studentResults içine gömülmez!
      exam.studentResults[canonicalStudentId] = {
        studentId: canonicalStudentId,
        studentName: canonicalName,
        studentNo: canonicalNo,
        correct: res.correct,
        wrong: res.wrong,
        blank: res.blank,
        net: res.net,
        score: res.score,
        answers: res.answers,
        subjectBreakdown: res.subjectBreakdown || {},
        updatedAt: new Date().toISOString()
      };
      exam.examScores[canonicalStudentId] = res.score;
      this.deduplicateExamStudentResults(exam);
      exam.allResultsCleared = false;
      if (Array.isArray(exam.deletedStudentIds)) {
        exam.deletedStudentIds = exam.deletedStudentIds.filter(id => id !== canonicalStudentId && id !== String(studentId) && (!canonicalNo || id !== String(canonicalNo)));
      }
      exam.updatedAt = new Date().toISOString();

      this.saveData(data);
      this.activeExam = exam;

      // Not: Toplu gönderim mimarisi gereği her kart okumasında masaüstünü kilitlememek
      // ve ağ kotasını tüketmemek için sonuçlar yerelde güvenle biriktirilir.
      // Öğretmen alt çubuktaki "Masaüstüne Gönder" butonuna bastığında tüm sınıf tek seferde aktarılır.
    },

    deleteResult(studentId) {
      if (!confirm('Bu öğrencinin okuma sonucunu silmek istediğinize emin misiniz?')) return;
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.activeExam.id));
      if (exam && exam.studentResults) {
        const res = exam.studentResults[studentId] || {};
        const studentName = res.studentName || '';
        const studentNo = res.studentNo || res.studentNumber || '';

        delete exam.studentResults[studentId];
        if (studentNo) delete exam.studentResults[String(studentNo)];
        if (exam.examScores) {
          delete exam.examScores[studentId];
          if (studentNo) delete exam.examScores[String(studentNo)];
        }

        if (!Array.isArray(exam.deletedStudentIds)) exam.deletedStudentIds = [];
        if (!exam.deletedStudentIds.includes(String(studentId))) exam.deletedStudentIds.push(String(studentId));
        if (studentNo && !exam.deletedStudentIds.includes(String(studentNo))) exam.deletedStudentIds.push(String(studentNo));

        exam.updatedAt = new Date().toISOString();
        this.saveData(data);
        this.activeExam = exam;
        this.renderHub();
        if (window.Companion) window.Companion.showToast('Sonuç silindi.');

        if (window.CloudSync) {
          if (typeof window.CloudSync.pushLiveOmrDelete === 'function') {
            window.CloudSync.pushLiveOmrDelete(exam.id, exam.examName, studentId, studentName, studentNo);
          }
          window.CloudSync.pushExam(exam).catch(() => {});
        }
      }
    },

    clearAllResults() {
      if (!confirm('Bu sınavdaki tüm okuma sonuçlarını sıfırlamak istediğinize emin misiniz?')) return;
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.activeExam.id));
      if (exam) {
        exam.studentResults = {};
        exam.examScores = {};
        exam.allResultsCleared = true;
        exam.updatedAt = new Date().toISOString();
        this.saveData(data);
        this.activeExam = exam;
        this.isRanked = false;
        this.renderHub();
        if (window.Companion) window.Companion.showToast('Tüm sonuçlar temizlendi.');

        if (window.CloudSync) {
          if (typeof window.CloudSync.pushLiveOmrClearAll === 'function') {
            window.CloudSync.pushLiveOmrClearAll(exam.id, exam.examName);
          }
          window.CloudSync.pushExam(exam).catch(() => {});
        }
      }
    },

    // ==========================================================================
    // CEVAP ANAHTARI GÖRÜNTÜLEYİCİ & DÜZENLEYİCİ
    // ==========================================================================

    openKeyEditor(examId) {
      const data = this.getData();
      const exam = (examId && (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId))) || this.activeExam;
      if (!exam) return;
      this.activeExam = exam;

      let modal = document.getElementById('companion-key-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'companion-key-modal';
        modal.className = 'c-key-editor-modal';
        document.body.appendChild(modal);
      }

      const totalQ = exam.totalQuestions || 32;
      const choices = ['A', 'B', 'C', 'D', 'E'].slice(0, exam.choicesCount || 4);
      const key = { ...(exam.answerKey || {}) };
      const isMulti = !!(exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0);

      let bodyHtml = '';

      if (isMulti) {
        let qCursor = 1;
        exam.subjects.forEach(subj => {
          bodyHtml += `
            <div style="background: var(--c-bg); padding: 8px 12px; border-radius: 8px; margin: 12px 0 6px; font-weight: 800; font-size: 13px; color: var(--c-primary); display: flex; justify-content: space-between;">
              <span>📚 ${subj.name}</span>
              <span style="font-size: 11px; opacity: 0.8;">(1 - ${subj.questionCount}. Sorular)</span>
            </div>
          `;
          for (let qi = 1; qi <= subj.questionCount; qi++) {
            const currentQ = qCursor++;
            const activeOpt = key[`${subj.id}_${qi}`] || key[`${subj.name}_${qi}`] || (subj.answerKey && subj.answerKey[qi]) || key[currentQ] || '';
            bodyHtml += `
              <div class="c-key-q-row">
                <span class="c-key-q-num">S.${qi}</span>
                <div class="c-key-opt-btns">
                  ${choices.map(opt => `
                    <button type="button" 
                            class="c-key-opt-btn ${activeOpt === opt ? 'active' : ''}" 
                            data-q="${currentQ}" 
                            data-opt="${opt}"
                            onclick="window.CompanionOmr.toggleKeyOption(${currentQ}, '${opt}')">
                      ${opt}
                    </button>
                  `).join('')}
                </div>
              </div>
            `;
          }
        });
      } else {
        bodyHtml = Array.from({ length: totalQ }, (_, i) => i + 1).map(q => {
          const activeOpt = key[q] || '';
          return `
            <div class="c-key-q-row">
              <span class="c-key-q-num">S.${q}</span>
              <div class="c-key-opt-btns">
                ${choices.map(opt => `
                  <button type="button" 
                          class="c-key-opt-btn ${activeOpt === opt ? 'active' : ''}" 
                          data-q="${q}" 
                          data-opt="${opt}"
                          onclick="window.CompanionOmr.toggleKeyOption(${q}, '${opt}')">
                    ${opt}
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('');
      }

      modal.innerHTML = `
        <div class="c-key-editor-sheet">
          <div class="c-key-editor-header">
            <div>
              <h3 style="font-size: 16px; font-weight: 800;">Cevap Anahtarı</h3>
              <span style="font-size: 11px; color: var(--c-text-muted);">${exam.examName} (${totalQ} Soru)</span>
            </div>
            <button class="c-icon-btn" onclick="document.getElementById('companion-key-modal').style.display='none'">
              <i data-lucide="x" style="width: 20px; height: 20px;"></i>
            </button>
          </div>

          <div class="c-key-editor-body" id="companion-key-body">
            ${bodyHtml}
          </div>

          <div style="padding: 16px 20px; border-top: 1px solid var(--c-border); background: var(--c-surface);">
            <button type="button" class="c-btn-primary" onclick="window.CompanionOmr.saveKeyEditor()">
              <i data-lucide="check" style="width: 18px; height: 18px;"></i>
              <span>Cevap Anahtarını Kaydet</span>
            </button>
          </div>
        </div>
      `;

      modal.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    toggleKeyOption(q, opt) {
      if (!this.activeExam) return;
      if (!this.activeExam.answerKey) this.activeExam.answerKey = {};

      let current = this.activeExam.answerKey[q];
      if (this.activeExam.isMultiSubject && Array.isArray(this.activeExam.subjects)) {
        let cumulative = 0;
        for (const s of this.activeExam.subjects) {
          const count = s.questionCount || 0;
          if (q > cumulative && q <= cumulative + count) {
            const subjQ = q - cumulative;
            current = this.activeExam.answerKey[`${s.id}_${subjQ}`] || this.activeExam.answerKey[`${s.name}_${subjQ}`] || (s.answerKey && s.answerKey[subjQ]) || current;
            break;
          }
          cumulative += count;
        }
      }

      const isSetting = (current !== opt);
      if (isSetting) {
        this.activeExam.answerKey[q] = opt;
      } else {
        delete this.activeExam.answerKey[q];
      }

      // Çoklu dersli ise ilgili branşın s.answerKey ve id_q / name_q anahtarlarını da güncelle
      if (this.activeExam.isMultiSubject && Array.isArray(this.activeExam.subjects)) {
        let cumulative = 0;
        for (const s of this.activeExam.subjects) {
          const count = s.questionCount || 0;
          if (q > cumulative && q <= cumulative + count) {
            const subjQ = q - cumulative;
            if (!s.answerKey) s.answerKey = {};
            if (isSetting) {
              s.answerKey[subjQ] = opt;
              this.activeExam.answerKey[`${s.id}_${subjQ}`] = opt;
              this.activeExam.answerKey[`${s.name}_${subjQ}`] = opt;
            } else {
              delete s.answerKey[subjQ];
              delete this.activeExam.answerKey[`${s.id}_${subjQ}`];
              delete this.activeExam.answerKey[`${s.name}_${subjQ}`];
            }
            break;
          }
          cumulative += count;
        }
      }

      const row = document.querySelector(`.c-key-opt-btn[data-q="${q}"][data-opt="${opt}"]`);
      if (row && row.parentElement) {
        row.parentElement.querySelectorAll('.c-key-opt-btn').forEach(btn => {
          btn.classList.toggle('active', isSetting && btn.getAttribute('data-opt') === opt);
        });
      }

      if (window.Companion) window.Companion.vibrate(10);
    },

    saveKeyEditor() {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.activeExam.id));
      let rescoredCount = 0;
      if (exam) {
        exam.answerKey = { ...(this.activeExam.answerKey || {}) };
        if (this.activeExam.isMultiSubject && Array.isArray(this.activeExam.subjects)) {
          exam.subjects = this.activeExam.subjects;
        }
        exam.hasOpticalForm = true;
        exam.updatedAt = new Date().toISOString();
        rescoredCount = this.recalculateExamResults(exam);
        this.saveData(data);
        this.activeExam = exam;
        if (window.CloudSync) {
          window.CloudSync.pushExam(exam).catch(() => {});
          if (typeof window.CloudSync.pushLiveExamResults === 'function') {
            window.CloudSync.pushLiveExamResults(exam, 'terminal').catch(() => {});
          }
        }
      }

      const modal = document.getElementById('companion-key-modal');
      if (modal) modal.style.display = 'none';

      this.renderHub();
      if (window.Companion) {
        const msg = rescoredCount > 0
          ? `✅ Cevap anahtarı kaydedildi ve masaüstüne gönderildi! (${rescoredCount} öğrenci yeniden puanlandı)`
          : '✅ Cevap anahtarı kaydedildi ve masaüstüne gönderildi!';
        window.Companion.showToast(msg, 'success');
      }
    },

    // ==========================================================================
    // OPTİK FORM VE CEVAP ANAHTARI MÜDAHALE (KAYITLI / MASAÜSTÜ SINAVLAR)
    // ==========================================================================

    openExamSettingsModal(examId) {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId)) || this.activeExam;
      if (!exam) return;

      const modal = document.getElementById('companion-exam-settings-modal');
      if (!modal) return;

      const isMulti = !!((exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0) || (Array.isArray(exam.subjects) && exam.subjects.length > 1));
      const clonedSubjects = isMulti ? JSON.parse(JSON.stringify(exam.subjects)).map((s, idx) => ({
        ...s,
        id: s.id || `sub_${idx}`,
        name: s.name || `Ders ${idx + 1}`,
        questionCount: parseInt(s.questionCount, 10) || 10
      })) : [];

      const initialKey = { ...(exam.answerKey || {}) };
      if (isMulti) {
        let cum = 0;
        clonedSubjects.forEach(s => {
          const count = parseInt(s.questionCount, 10) || 10;
          for (let qi = 1; qi <= count; qi++) {
            const globalQ = cum + qi;
            const val = initialKey[`${s.id}_${qi}`] || initialKey[`${s.name}_${qi}`] || (s.answerKey && s.answerKey[qi]) || initialKey[globalQ] || '';
            if (val) {
              initialKey[`${s.id}_${qi}`] = val;
              initialKey[`${s.name}_${qi}`] = val;
              initialKey[globalQ] = val;
            }
          }
          cum += count;
        });
      }

      this.settingsState = {
        examId: exam.id,
        examName: exam.examName || '',
        branch: exam.branch || '',
        weekId: exam.weekId || 'W4',
        duration: exam.duration || 40,
        wrongAffects: !!exam.wrongAffects,
        penaltyRate: exam.penaltyRate || 4,
        choicesCount: exam.choicesCount || 4,
        isMultiSubject: isMulti,
        subjects: clonedSubjects,
        activeSubjId: isMulti ? (clonedSubjects[0]?.id || 'ALL') : null,
        totalQuestions: exam.totalQuestions || 20,
        answerKey: initialKey
      };

      const idInput = document.getElementById('settings-exam-id');
      if (idInput) idInput.value = exam.id;

      const nameInput = document.getElementById('settings-exam-name');
      if (nameInput) nameInput.value = this.settingsState.examName;

      const durInput = document.getElementById('settings-exam-duration');
      if (durInput) durInput.value = this.settingsState.duration;

      // Şube ve Hafta
      const isClassTeacher = (window.Companion && typeof window.Companion.isClassTeacher === 'function' && window.Companion.isClassTeacher()) ||
                             (window.Companion && window.Companion.profile && (window.Companion.profile.isClassTeacher || (window.Companion.profile.branch && window.Companion.profile.branch.includes('Sınıf Öğretmeni')))) ||
                             (this.getData().educationLevel === 'primary');

      const branchGroup = document.getElementById('settings-branch-group');
      const branchWeekRow = document.getElementById('settings-branch-week-row');

      if (isClassTeacher) {
        if (branchGroup) branchGroup.style.display = 'none';
        if (branchWeekRow) branchWeekRow.style.gridTemplateColumns = '1fr';
      } else {
        if (branchGroup) branchGroup.style.display = 'block';
        if (branchWeekRow) branchWeekRow.style.gridTemplateColumns = '1fr 1.5fr';

        const sectionSelect = document.getElementById('settings-exam-section');
        if (sectionSelect) {
          const sections = (window.Companion && window.Companion.profile && window.Companion.profile.sections) || ['5-A', '6-A', '7-A', '8-A'];
          sectionSelect.innerHTML = sections.map(s => `
            <option value="${s}" ${s === this.settingsState.branch ? 'selected' : ''}>${s} Şubesi</option>
          `).join('');
        }
      }

      const weekSelect = document.getElementById('settings-exam-week');
      if (weekSelect) {
        populateCompanionExamWeekSelect(weekSelect, this.settingsState.weekId);
      }

      // Soru Sayısı ve Branşlar
      const singleGroup = document.getElementById('settings-single-q-group');
      const multiContainer = document.getElementById('settings-multi-container');
      const qInput = document.getElementById('settings-exam-questions');

      if (isMulti) {
        if (singleGroup) singleGroup.style.display = 'none';
        if (multiContainer) multiContainer.style.display = 'block';
        this.settingsRenderSubjectsUI();
      } else {
        if (singleGroup) singleGroup.style.display = 'block';
        if (multiContainer) multiContainer.style.display = 'none';
        if (qInput) qInput.value = this.settingsState.totalQuestions;
      }

      // Net Hesabı
      const wrongAffCheck = document.getElementById('settings-wrong-affects');
      if (wrongAffCheck) wrongAffCheck.checked = this.settingsState.wrongAffects;
      const penaltyRow = document.getElementById('settings-penalty-row');
      if (penaltyRow) penaltyRow.style.display = this.settingsState.wrongAffects ? 'block' : 'none';
      const penaltySelect = document.getElementById('settings-penalty-rate');
      if (penaltySelect) penaltySelect.value = String(this.settingsState.penaltyRate || 4);

      // Şık Sayısı
      this.settingsSelectChoicesCount(this.settingsState.choicesCount);

      // Taranan öğrenci varsa uyarı göster
      const scannedNotice = document.getElementById('settings-recalculate-notice');
      const scannedCount = Object.keys(exam.studentResults || {}).length;
      if (scannedNotice) scannedNotice.style.display = scannedCount > 0 ? 'block' : 'none';

      // Alt Başlık
      const subTitle = document.getElementById('settings-modal-subtitle');
      if (subTitle) subTitle.textContent = `${exam.examName} (${isMulti ? 'Çok Branşlı' : `${this.settingsState.totalQuestions} Soru`})`;

      modal.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    closeExamSettingsModal() {
      const modal = document.getElementById('companion-exam-settings-modal');
      if (modal) modal.style.display = 'none';
    },

    settingsSelectChoicesCount(count) {
      if (!this.settingsState) return;
      this.settingsState.choicesCount = count;
      [3, 4, 5].forEach(c => {
        const pill = document.getElementById(`settings-pill-opt-${c}`);
        if (pill) pill.classList.toggle('active', c === count);
      });
      this.settingsRenderAnswerKeyGrid();
    },

    settingsOnSingleQChange(val) {
      if (!this.settingsState) return;
      this.settingsState.totalQuestions = Math.max(1, parseInt(val, 10) || 1);
      this.settingsRenderAnswerKeyGrid();
    },

    settingsAddSubject() {
      if (!this.settingsState) return;
      const newId = 'sub_' + Date.now();
      if (!Array.isArray(this.settingsState.subjects)) this.settingsState.subjects = [];
      this.settingsState.subjects.push({ id: newId, name: 'Yeni Ders', questionCount: 10 });
      this.settingsState.activeSubjId = newId;
      this.settingsRenderSubjectsUI();
      this.settingsRenderAnswerKeyGrid();
    },

    settingsRemoveSubject(subjId) {
      if (!this.settingsState || !Array.isArray(this.settingsState.subjects)) return;
      if (this.settingsState.subjects.length <= 1) {
        if (window.Companion) window.Companion.showToast('En az 1 ders bulunmalıdır.');
        return;
      }
      this.settingsState.subjects = this.settingsState.subjects.filter(s => s.id !== subjId);
      this.settingsState.activeSubjId = this.settingsState.subjects[0].id;
      this.settingsRenderSubjectsUI();
      this.settingsRenderAnswerKeyGrid();
    },

    settingsUpdateSubject(subjId, field, val) {
      if (!this.settingsState || !Array.isArray(this.settingsState.subjects)) return;
      const s = this.settingsState.subjects.find(x => x.id === subjId);
      if (s) {
        if (field === 'questionCount') s.questionCount = Math.max(1, parseInt(val, 10) || 1);
        else s.name = String(val).trim() || 'Ders';
      }
      this.settingsRenderSubjectsUI(false);
      this.settingsRenderAnswerKeyGrid();
    },

    settingsRenderSubjectsUI(rebuild = true) {
      if (!this.settingsState) return;
      const container = document.getElementById('settings-subjects-list');
      const badge = document.getElementById('settings-multi-total-badge');
      const total = (this.settingsState.subjects || []).reduce((sum, s) => sum + (parseInt(s.questionCount, 10) || 0), 0);

      if (badge) badge.textContent = `Toplam: ${total} Soru`;
      if (!container || !rebuild) return;

      container.innerHTML = (this.settingsState.subjects || []).map((subj, idx) => `
        <div style="display: flex; align-items: center; gap: 6px; background: #ffffff; padding: 6px 8px; border-radius: 8px; border: 1px solid #e2e8f0;">
          <span style="font-size: 11px; font-weight: 800; color: #94a3b8; min-width: 16px;">${idx + 1}.</span>
          <input type="text" class="c-input" value="${subj.name}" placeholder="Ders Adı" style="flex: 1; height: 30px; font-size: 12px; padding: 4px 8px;" onchange="window.CompanionOmr.settingsUpdateSubject('${subj.id}', 'name', this.value)" />
          <input type="number" class="c-input" min="1" max="50" value="${subj.questionCount}" style="width: 60px; height: 30px; font-size: 12px; padding: 4px 6px; text-align: center;" onchange="window.CompanionOmr.settingsUpdateSubject('${subj.id}', 'questionCount', this.value)" />
          <button type="button" class="c-icon-btn" style="width: 28px; height: 28px; padding: 0; color: #ef4444;" onclick="window.CompanionOmr.settingsRemoveSubject('${subj.id}')">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
          </button>
        </div>
      `).join('');

      if (window.Companion) window.Companion.renderIcons();
    },

    settingsRenderAnswerKeyGrid() {
      if (!this.settingsState) return;
      const grid = document.getElementById('settings-answer-key-grid');
      const tabs = document.getElementById('settings-key-subj-tabs');
      if (!grid) return;

      const choicesCount = this.settingsState.choicesCount || 4;
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, choicesCount);

      if (this.settingsState.isMultiSubject) {
        const subjects = this.settingsState.subjects || [];
        if (!this.settingsState.activeSubjId) {
          this.settingsState.activeSubjId = subjects[0] ? subjects[0].id : 'ALL';
        }

        if (tabs) {
          tabs.style.display = 'flex';
          const allPill = `
            <button type="button" class="c-subject-pill ${this.settingsState.activeSubjId === 'ALL' ? 'active' : ''}" style="cursor: pointer;" onclick="window.CompanionOmr.settingsSelectSubjTab('ALL')">
              📋 Tüm Dersler
            </button>
          `;
          tabs.innerHTML = allPill + subjects.map(s => `
            <button type="button" class="c-subject-pill ${s.id === this.settingsState.activeSubjId ? 'active' : ''}" style="cursor: pointer;" onclick="window.CompanionOmr.settingsSelectSubjTab('${s.id}')">
              📚 ${s.name} (${s.questionCount}S)
            </button>
          `).join('');
        }

        const targetSubjects = this.settingsState.activeSubjId === 'ALL'
          ? subjects
          : [subjects.find(s => s.id === this.settingsState.activeSubjId) || subjects[0]].filter(Boolean);

        if (targetSubjects.length === 0) return;

        let html = '';
        targetSubjects.forEach(subj => {
          let cumulativeOffset = 0;
          for (const s of subjects) {
            if (s.id === subj.id) break;
            cumulativeOffset += (parseInt(s.questionCount, 10) || 0);
          }

          const count = parseInt(subj.questionCount, 10) || 10;
          html += `
            <div style="grid-column: 1 / -1; background: #eef2ff; border: 1px solid #c7d2fe; padding: 6px 10px; border-radius: 8px; margin: 6px 0 4px; font-weight: 800; font-size: 12px; color: #4338ca; display: flex; justify-content: space-between; align-items: center;">
              <span>📚 ${subj.name}</span>
              <span style="font-size: 11px; color: #4f46e5;">1 - ${count}. Sorular</span>
            </div>
          `;
          for (let q = 1; q <= count; q++) {
            const globalQ = cumulativeOffset + q;
            const key = `${subj.id}_${q}`;
            const sel = this.settingsState.answerKey[key] || this.settingsState.answerKey[`${subj.name}_${q}`] || (subj.answerKey && subj.answerKey[q]) || this.settingsState.answerKey[globalQ] || '';
            html += `
              <div class="c-ak-row">
                <span class="c-ak-q-num">S.${q}</span>
                <div class="c-ak-bubbles">
                  ${letters.map(letter => `
                    <button type="button" class="c-ak-bubble-btn ${sel === letter ? 'active' : ''}" onclick="window.CompanionOmr.settingsSetAnswer('${key}', '${letter}')">
                      ${letter}
                    </button>
                  `).join('')}
                </div>
              </div>
            `;
          }
        });
        grid.innerHTML = html;
      } else {
        if (tabs) tabs.style.display = 'none';
        const count = this.settingsState.totalQuestions || 20;

        grid.innerHTML = Array.from({ length: count }, (_, i) => i + 1).map(q => {
          const sel = this.settingsState.answerKey[q] || '';
          return `
            <div class="c-ak-row">
              <span class="c-ak-q-num">S.${q}</span>
              <div class="c-ak-bubbles">
                ${letters.map(letter => `
                  <button type="button" class="c-ak-bubble-btn ${sel === letter ? 'active' : ''}" onclick="window.CompanionOmr.settingsSetAnswer(${q}, '${letter}')">
                    ${letter}
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('');
      }
    },

    settingsSelectSubjTab(subjId) {
      if (!this.settingsState) return;
      this.settingsState.activeSubjId = subjId;
      this.settingsRenderAnswerKeyGrid();
    },

    settingsSetAnswer(qKey, letter) {
      if (!this.settingsState) return;

      if (this.settingsState.isMultiSubject) {
        const subjects = this.settingsState.subjects || [];
        const currentSubj = subjects.find(s => String(qKey).startsWith(s.id + '_')) || subjects.find(s => s.id === this.settingsState.activeSubjId);
        if (currentSubj) {
          let cumulativeOffset = 0;
          for (const s of subjects) {
            if (s.id === currentSubj.id) break;
            cumulativeOffset += (parseInt(s.questionCount, 10) || 0);
          }
          const m = String(qKey).match(/_(\d+)$/);
          const qNum = m ? parseInt(m[1], 10) : parseInt(qKey, 10);
          if (qNum) {
            const globalQ = cumulativeOffset + qNum;
            const idKey = `${currentSubj.id}_${qNum}`;
            const nameKey = `${currentSubj.name}_${qNum}`;
            const existing = this.settingsState.answerKey[idKey] || this.settingsState.answerKey[nameKey] || (currentSubj.answerKey && currentSubj.answerKey[qNum]) || this.settingsState.answerKey[globalQ] || '';
            if (existing === letter) {
              delete this.settingsState.answerKey[idKey];
              delete this.settingsState.answerKey[nameKey];
              delete this.settingsState.answerKey[globalQ];
              if (currentSubj.answerKey) delete currentSubj.answerKey[qNum];
            } else {
              this.settingsState.answerKey[idKey] = letter;
              this.settingsState.answerKey[nameKey] = letter;
              this.settingsState.answerKey[globalQ] = letter;
              if (!currentSubj.answerKey) currentSubj.answerKey = {};
              currentSubj.answerKey[qNum] = letter;
            }
          }
        }
      } else {
        if (this.settingsState.answerKey[qKey] === letter) {
          delete this.settingsState.answerKey[qKey];
        } else {
          this.settingsState.answerKey[qKey] = letter;
        }
      }

      this.settingsRenderAnswerKeyGrid();
      if (window.Companion) window.Companion.vibrate(10);
    },

    settingsFillSampleKey() {
      if (!this.settingsState) return;
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, this.settingsState.choicesCount || 4);
      if (this.settingsState.isMultiSubject) {
        let globalCursor = 1;
        (this.settingsState.subjects || []).forEach(s => {
          for (let q = 1; q <= s.questionCount; q++) {
            const ans = letters[(globalCursor * 3) % letters.length];
            this.settingsState.answerKey[`${s.id}_${q}`] = ans;
            this.settingsState.answerKey[`${s.name}_${q}`] = ans;
            this.settingsState.answerKey[globalCursor] = ans;
            globalCursor++;
          }
        });
      } else {
        const count = this.settingsState.totalQuestions || 20;
        for (let q = 1; q <= count; q++) {
          this.settingsState.answerKey[q] = letters[(q * 3) % letters.length];
        }
      }
      this.settingsRenderAnswerKeyGrid();
      if (window.Companion) window.Companion.showToast('Örnek cevap anahtarı dolduruldu.');
    },

    settingsClearKey() {
      if (!this.settingsState) return;
      this.settingsState.answerKey = {};
      this.settingsRenderAnswerKeyGrid();
      if (window.Companion) window.Companion.showToast('Cevap anahtarı temizlendi.');
    },

    settingsToggleTextBox() {
      const box = document.getElementById('settings-key-text-box');
      if (box) box.style.display = (box.style.display === 'none') ? 'block' : 'none';
    },

    settingsApplyTextKey() {
      if (!this.settingsState) return;
      const txtInput = document.getElementById('settings-key-text-input');
      const text = txtInput ? txtInput.value.trim().toUpperCase() : '';
      if (!text) return;

      const pairs = text.match(/(\d+)\s*[:.\-\s]\s*([A-E])/gi) || text.match(/(\d+)([A-E])/gi);
      if (pairs) {
        let currentSubjIdx = 0;
        let prevQ = 0;
        const subjects = this.settingsState.subjects || [];

        pairs.forEach(p => {
          const m = p.match(/(\d+)[^A-E]*([A-E])/i);
          if (m) {
            const q = parseInt(m[1], 10);
            const ans = m[2].toUpperCase();
            if (this.settingsState.isMultiSubject && subjects.length > 0) {
              if (this.settingsState.activeSubjId && this.settingsState.activeSubjId !== 'ALL') {
                const activeSubj = subjects.find(s => s.id === this.settingsState.activeSubjId) || subjects[0];
                let cumulativeOffset = 0;
                for (const s of subjects) {
                  if (s.id === activeSubj.id) break;
                  cumulativeOffset += (parseInt(s.questionCount, 10) || 0);
                }
                if (q >= 1 && q <= (parseInt(activeSubj.questionCount, 10) || 20)) {
                  const globalQ = cumulativeOffset + q;
                  this.settingsState.answerKey[`${activeSubj.id}_${q}`] = ans;
                  if (activeSubj.name) this.settingsState.answerKey[`${activeSubj.name}_${q}`] = ans;
                  this.settingsState.answerKey[globalQ] = ans;
                  if (!activeSubj.answerKey) activeSubj.answerKey = {};
                  activeSubj.answerKey[q] = ans;
                }
              } else {
                if (q === 1 && prevQ > 1 && currentSubjIdx < subjects.length - 1) {
                  currentSubjIdx++;
                }
                const curSubj = subjects[currentSubjIdx];
                if (curSubj && q <= (parseInt(curSubj.questionCount, 10) || 10)) {
                  let cumulativeOffset = 0;
                  for (let i = 0; i < currentSubjIdx; i++) {
                    cumulativeOffset += (parseInt(subjects[i].questionCount, 10) || 0);
                  }
                  const globalQ = cumulativeOffset + q;
                  this.settingsState.answerKey[`${curSubj.id}_${q}`] = ans;
                  if (curSubj.name) this.settingsState.answerKey[`${curSubj.name}_${q}`] = ans;
                  this.settingsState.answerKey[globalQ] = ans;
                  if (!curSubj.answerKey) curSubj.answerKey = {};
                  curSubj.answerKey[q] = ans;
                  prevQ = q;
                } else {
                  let cum = 0;
                  for (const s of subjects) {
                    const cnt = parseInt(s.questionCount, 10) || 0;
                    if (q > cum && q <= cum + cnt) {
                      const subjQ = q - cum;
                      this.settingsState.answerKey[`${s.id}_${subjQ}`] = ans;
                      if (s.name) this.settingsState.answerKey[`${s.name}_${subjQ}`] = ans;
                      this.settingsState.answerKey[q] = ans;
                      if (!s.answerKey) s.answerKey = {};
                      s.answerKey[subjQ] = ans;
                      break;
                    }
                    cum += cnt;
                  }
                }
              }
            } else {
              this.settingsState.answerKey[q] = ans;
            }
          }
        });
      }
      this.settingsRenderAnswerKeyGrid();
      const box = document.getElementById('settings-key-text-box');
      if (box) box.style.display = 'none';
      if (window.Companion) window.Companion.showToast('Cevap anahtarı uygulandı.');
    },

    async submitExamSettingsForm() {
      if (!this.settingsState) return;
      const nameInput = document.getElementById('settings-exam-name');
      const name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        if (window.Companion) window.Companion.showToast('Lütfen sınav adını girin.');
        return;
      }

      const durInput = document.getElementById('settings-exam-duration');
      const duration = parseInt(durInput ? durInput.value : 40, 10) || 40;

      const sectionSelect = document.getElementById('settings-exam-section');
      const branch = sectionSelect && sectionSelect.value ? sectionSelect.value : this.settingsState.branch;

      const weekSelect = document.getElementById('settings-exam-week');
      const week = normalizeWeekIdSafe(weekSelect && weekSelect.value ? weekSelect.value : this.settingsState.weekId);

      const wrongAffCheck = document.getElementById('settings-wrong-affects');
      const wrongAffects = wrongAffCheck ? wrongAffCheck.checked : false;

      const penaltySelect = document.getElementById('settings-penalty-rate');
      const penaltyRate = wrongAffects ? (parseInt(penaltySelect ? penaltySelect.value : 4, 10) || 4) : 0;

      const isMulti = this.settingsState.isMultiSubject;
      let totalQ = 20;
      let subjects = [];
      const cleanAnswerKey = {};

      if (isMulti) {
        subjects = (this.settingsState.subjects || []).map(s => ({
          id: s.id,
          name: s.name,
          questionCount: parseInt(s.questionCount, 10) || 10,
          answerKey: {}
        }));
        totalQ = subjects.reduce((sum, s) => sum + s.questionCount, 0);

        let cumulative = 0;
        subjects.forEach(s => {
          s.answerKey = {};
          for (let qi = 1; qi <= s.questionCount; qi++) {
            const globalQ = cumulative + qi;
            const val = this.settingsState.answerKey[`${s.id}_${qi}`] || this.settingsState.answerKey[`${s.name}_${qi}`] || this.settingsState.answerKey[globalQ];
            if (val) {
              s.answerKey[qi] = val;
              cleanAnswerKey[`${s.id}_${qi}`] = val;
              cleanAnswerKey[`${s.name}_${qi}`] = val;
              cleanAnswerKey[globalQ] = val;
            }
          }
          cumulative += s.questionCount;
        });
      } else {
        const qInput = document.getElementById('settings-exam-questions');
        totalQ = parseInt(qInput ? qInput.value : (this.settingsState.totalQuestions || 20), 10) || 20;
        for (let q = 1; q <= totalQ; q++) {
          const val = this.settingsState.answerKey[q] || this.settingsState.answerKey[String(q)];
          if (val) cleanAnswerKey[q] = val;
        }
      }

      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.settingsState.examId));
      if (!exam) {
        if (window.Companion) window.Companion.showToast('Sınav bulunamadı.');
        return;
      }

      // Bilgileri güncelle
      exam.examName = name;
      exam.duration = duration;
      if (branch) exam.branch = branch;
      if (week) exam.weekId = week;
      exam.wrongAffects = wrongAffects;
      exam.penaltyRate = penaltyRate;
      exam.choicesCount = this.settingsState.choicesCount || 4;
      exam.totalQuestions = totalQ;
      exam.isMultiSubject = isMulti;
      if (isMulti) exam.subjects = subjects;
      exam.hasOpticalForm = true;
      exam.answerKey = cleanAnswerKey;
      exam.updatedAt = new Date().toISOString();

      // Önceden taranmış öğrenci sonuçlarını otomatik yeniden puanla!
      const rescoredCount = this.recalculateExamResults(exam);

      // Veritabanına kaydet
      this.saveData(data);
      this.activeExam = exam;

      // Buluta fırlat
      if (window.CloudSync) {
        window.CloudSync.pushExam(exam).catch(() => {});
        window.CloudSync.pushLiveExamResults(exam, 'terminal').catch(() => {});
      }

      this.closeExamSettingsModal();
      this.renderHub();

      const toastMsg = rescoredCount > 0 
        ? `✅ Optik form ve cevap anahtarı güncellendi! (${rescoredCount} öğrenci yeniden puanlandı)`
        : `✅ Sınav ve cevap anahtarı başarıyla güncellendi!`;
      if (window.Companion) window.Companion.showToast(toastMsg, 'success');
    },

    recalculateExamResults(exam) {
      if (!exam || !exam.studentResults) return 0;
      const studentIds = Object.keys(exam.studentResults);
      if (studentIds.length === 0) return 0;

      const totalQ = exam.totalQuestions || 20;
      const penaltyRate = exam.wrongAffects ? (exam.penaltyRate || 4) : 0;
      const answerKey = exam.answerKey || {};
      const isMulti = !!(exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0);

      if (!exam.examScores) exam.examScores = {};

      studentIds.forEach(stuId => {
        const res = exam.studentResults[stuId];
        if (!res) return;
        const answers = res.answers || {};

        let correctCount = 0;
        let wrongCount = 0;
        let blankCount = 0;
        const questionDetails = [];
        const subjectBreakdown = {};

        if (isMulti) {
          let cumulativeOffset = 0;
          exam.subjects.forEach(subj => {
            let sCorrect = 0;
            let sWrong = 0;
            let sBlank = 0;
            const count = subj.questionCount || 10;

            for (let qi = 1; qi <= count; qi++) {
              const globalQ = cumulativeOffset + qi;
              const marked = answers[globalQ] || answers[`${subj.id}_${qi}`] || answers[`${subj.name}_${qi}`] || '';
              const correctAns = answerKey[globalQ] || answerKey[`${subj.id}_${qi}`] || answerKey[`${subj.name}_${qi}`] || (subj.answerKey && subj.answerKey[qi]) || '';

              const qd = {
                q: globalQ,
                subjId: subj.id,
                subjName: subj.name,
                subjQ: qi,
                marked: marked,
                keyAnswer: correctAns
              };

              if (!marked) {
                blankCount++;
                sBlank++;
                qd.isBlank = true;
                qd.isCorrect = false;
              } else if (correctAns && marked === correctAns) {
                correctCount++;
                sCorrect++;
                qd.isBlank = false;
                qd.isCorrect = true;
              } else {
                wrongCount++;
                sWrong++;
                qd.isBlank = false;
                qd.isCorrect = false;
              }
              questionDetails.push(qd);
            }

            const sNet = penaltyRate > 0 ? (sCorrect - (sWrong / penaltyRate)) : sCorrect;
            const sScore = count > 0 ? parseFloat(((Math.max(0, sNet) / count) * 100).toFixed(1)) : 0;

            subjectBreakdown[subj.id] = {
              subjectId: subj.id,
              subjectName: subj.name,
              totalQuestions: count,
              correct: sCorrect,
              wrong: sWrong,
              blank: sBlank,
              net: Math.max(0, parseFloat(sNet.toFixed(2))),
              score: sScore
            };

            cumulativeOffset += count;
          });
        } else {
          for (let q = 1; q <= totalQ; q++) {
            const marked = answers[q] || '';
            const correctAns = answerKey[q] || '';
            const qd = {
              q: q,
              marked: marked,
              keyAnswer: correctAns
            };

            if (!marked) {
              blankCount++;
              qd.isBlank = true;
              qd.isCorrect = false;
            } else if (correctAns && marked === correctAns) {
              correctCount++;
              qd.isBlank = false;
              qd.isCorrect = true;
            } else {
              wrongCount++;
              qd.isBlank = false;
              qd.isCorrect = false;
            }
            questionDetails.push(qd);
          }
        }

        let net = penaltyRate > 0 ? (correctCount - (wrongCount / penaltyRate)) : correctCount;
        net = Math.max(0, parseFloat(net.toFixed(2)));
        const score = totalQ > 0 ? parseFloat(((net / totalQ) * 100).toFixed(1)) : 0;

        res.correct = correctCount;
        res.wrong = wrongCount;
        res.blank = blankCount;
        res.net = net;
        res.score = score;
        res.questionDetails = questionDetails;
        if (isMulti) res.subjectBreakdown = subjectBreakdown;
        res.updatedAt = new Date().toISOString();

        exam.examScores[stuId] = score;
      });

      return studentIds.length;
    },

    // ==========================================================================
    // MOBİL OPTİK FORM YAZDIRMA (TELEFONDAN YAZICIYA GÖNDERME)
    // ==========================================================================

    openMobileOpticalPrintModal(examId) {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId)) || this.activeExam;
      if (!exam) return;

      const isMulti = exam && !!exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0;
      const maxSubjQ = isMulti ? Math.max(...exam.subjects.map(s => parseInt(s.questionCount, 10) || 0)) : (parseInt(exam.totalQuestions, 10) || 20);
      const totalQ = parseInt(exam.totalQuestions, 10) || 20;
      const requiresSinglePage = maxSubjQ > 20 || (!isMulti && totalQ > 40);

      this.mprintRequiresSinglePage = requiresSinglePage;
      this.mprintExam = exam;
      this.mprintType = 'named';

      const modal = document.getElementById('companion-optical-print-modal');
      if (!modal) return;

      const badge = document.getElementById('mprint-exam-title-badge');
      if (badge) {
        badge.textContent = `${exam.examName} (${totalQ} Soru${requiresSinglePage ? ' • A4 Tam Sayfa Zorunlu' : ''})`;
      }

      const pill1 = document.getElementById('mprint-perpage-1');
      const pill2 = document.getElementById('mprint-perpage-2');
      const pill4 = document.getElementById('mprint-perpage-4');

      if (requiresSinglePage) {
        if (pill2) { pill2.classList.add('disabled'); pill2.style.opacity = '0.35'; pill2.style.pointerEvents = 'none'; pill2.title = 'Soru sayısı > 20 olduğu için A4 Tam Sayfa gereklidir'; }
        if (pill4) { pill4.classList.add('disabled'); pill4.style.opacity = '0.35'; pill4.style.pointerEvents = 'none'; pill4.title = 'Soru sayısı > 20 olduğu için A4 Tam Sayfa gereklidir'; }
        this.mprintSetPerPage(1);
      } else {
        if (pill2) { pill2.classList.remove('disabled'); pill2.style.opacity = '1'; pill2.style.pointerEvents = 'auto'; pill2.title = ''; }
        if (pill4) { pill4.classList.remove('disabled'); pill4.style.opacity = '1'; pill4.style.pointerEvents = 'auto'; pill4.title = ''; }
        this.mprintSetPerPage(2);
      }

      this.mprintSetType('named');

      const studentsListEl = document.getElementById('mprint-students-list');
      const students = this.getActiveStudents();

      if (studentsListEl) {
        if (students.length === 0) {
          studentsListEl.innerHTML = `<div style="font-size: 11.5px; color: #64748b; padding: 8px; text-align: center;">Bu şubede kayıtlı öğrenci bulunmuyor.</div>`;
        } else {
          studentsListEl.innerHTML = students.map((s, idx) => `
            <label style="display: flex; align-items: center; justify-content: space-between; background: #ffffff; padding: 6px 10px; border-radius: 8px; border: 1px solid #e2e8f0; cursor: pointer;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" class="mprint-stu-cb" value="${s.id}" data-index="${idx + 1}" checked onchange="window.CompanionOmr.mprintUpdateSummary()" style="width: 16px; height: 16px; cursor: pointer;" />
                <span style="font-size: 12px; font-weight: 700; color: #1e293b;">${s.number ? s.number + ' - ' : ''}${s.name} ${s.surname || ''}</span>
              </div>
              <span style="font-size: 10.5px; color: #64748b; font-family: monospace;">ID:#${idx + 1}</span>
            </label>
          `).join('');
        }
      }

      this.mprintUpdateSummary();
      modal.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    closeMobileOpticalPrintModal() {
      const modal = document.getElementById('companion-optical-print-modal');
      if (modal) modal.style.display = 'none';
    },

    mprintSetType(type) {
      this.mprintType = type;
      const namedBtn = document.getElementById('mprint-type-named');
      const blankBtn = document.getElementById('mprint-type-blank');
      const stuGroup = document.getElementById('mprint-students-group');
      const blankGroup = document.getElementById('mprint-blank-count-group');

      if (type === 'blank') {
        namedBtn && namedBtn.classList.remove('active');
        blankBtn && blankBtn.classList.add('active');
        if (stuGroup) stuGroup.style.display = 'none';
        if (blankGroup) blankGroup.style.display = 'block';
      } else {
        namedBtn && namedBtn.classList.add('active');
        blankBtn && blankBtn.classList.remove('active');
        if (stuGroup) stuGroup.style.display = 'block';
        if (blankGroup) blankGroup.style.display = 'none';
      }

      this.mprintUpdateSummary();
    },

    mprintSetPerPage(perPage) {
      if (this.mprintRequiresSinglePage && perPage !== 1) {
        if (window.Companion && window.Companion.showToast) {
          window.Companion.showToast('Bu sınavda soru sayısı (Ders başına > 20) fazla olduğu için yalnızca A4 Tam Sayfa kullanılabilir.', 'warning');
        }
        return;
      }
      this.mprintPerPage = perPage;
      [1, 2, 4].forEach(p => {
        const pill = document.getElementById(`mprint-perpage-${p}`);
        if (pill) pill.classList.toggle('active', p === perPage);
      });
      this.mprintUpdateSummary();
    },

    mprintToggleAllStudents(select) {
      const cbs = document.querySelectorAll('.mprint-stu-cb');
      cbs.forEach(cb => { cb.checked = select; });
      this.mprintUpdateSummary();
    },

    mprintUpdateSummary() {
      const summaryText = document.getElementById('mprint-summary-text');
      if (!summaryText) return;

      const perPage = this.mprintPerPage || 2;
      let formCount = 0;

      if (this.mprintType === 'blank') {
        const blankInput = document.getElementById('mprint-blank-count');
        formCount = parseInt(blankInput ? blankInput.value : 10, 10) || 10;
      } else {
        formCount = document.querySelectorAll('.mprint-stu-cb:checked').length;
      }

      const pageCount = Math.ceil(formCount / perPage);
      summaryText.textContent = `Toplam ${formCount} adet optik form (${pageCount} sayfa A4 kağıt) yazdırılacak.`;
    },

    generateOpticalBinaryIdSVG(options) {
      const { studentIndex = 0, studentId = '', studentNo = '' } = options || {};
      const effectiveNo = (studentNo && studentNo !== '......' && studentNo !== '-') ? studentNo : (studentIndex > 0 ? String(studentIndex) : '0');
      const num = parseInt(effectiveNo, 10) || 0;

      let arucoSvg = '';
      if (window.OmrEngine && typeof window.OmrEngine.generateArucoSVG === 'function') {
        arucoSvg = window.OmrEngine.generateArucoSVG(num, 46);
      } else {
        const totalSize = 56;
        let rects = `<rect x="0" y="0" width="${totalSize}" height="${totalSize}" fill="#000000" /><rect x="8" y="8" width="40" height="40" fill="#ffffff" />`;
        arucoSvg = `<svg viewBox="0 0 ${totalSize} ${totalSize}" width="46" height="46" shape-rendering="crispEdges" style="display: block;">${rects}</svg>`;
      }

      const isNamed = studentNo && studentNo !== '......' && studentNo !== '-';
      const caption = isNamed ? `NO:${studentNo}` : (studentIndex > 0 ? `ID:#${studentIndex}` : 'ID:---');

      return `
        <div class="omr-id-badge omr-aruco-badge" title="Öğrenci ArUco Kimlik Kodu: ${caption}">
          <div class="omr-binary-strip-wrap" style="background: #ffffff; padding: 2px 5px; display: flex; flex-direction: column; align-items: center; border: 2px solid #000000; border-radius: 6px; box-sizing: border-box;">
            <div style="font-size: 0.48rem; font-weight: 800; color: #000000; letter-spacing: 0.4px; margin-bottom: 1px; text-transform: uppercase;">KİMLİK KODU</div>
            <div style="width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; overflow: hidden;">
              ${arucoSvg}
            </div>
            <div class="omr-id-caption" style="font-size: 0.60rem; font-weight: 800; font-family: monospace; color: #000000; margin-top: 1px; line-height: 1;">
              ${caption}
            </div>
          </div>
        </div>
      `;
    },

    renderCornerAnchorSVG(posClass) {
      return `<svg class="omr-anchor ${posClass}" viewBox="0 0 24 24" width="22" height="22" shape-rendering="crispEdges" style="position: absolute; z-index: 10; display: block;">
        <rect x="0" y="0" width="24" height="24" fill="#000000" rx="3" />
        <rect x="3.5" y="3.5" width="17" height="17" fill="#ffffff" rx="2" />
        <rect x="7" y="7" width="10" height="10" fill="#000000" rx="1" />
      </svg>`;
    },

    generateSingleOpticalCardHTML(options) {
      const {
        examName = 'Haftalık Değerlendirme',
        studentName = '................................',
        studentNo = '......',
        studentId = '',
        studentIndex = 0,
        examId = '',
        totalQuestions = 20,
        letters = ['A', 'B', 'C', 'D'],
        perPage = 2,
        isMultiSubject = false,
        subjects = []
      } = options;

      const qrBadgeHtml = this.generateOpticalBinaryIdSVG({
        studentIndex,
        studentId,
        studentNo,
        examId: examId || '',
        perPage: perPage || 2
      });

      // 5 SABİT DERS CEBİ MİMARİSİ:
      // 1 ders seçilirse belirlenen 1. ders cebine (Slot 0) eklenir ve diğer 4 ders cebi boş kalır.
      // Çoklu ders seçilirse her ders sırasıyla kendi sabit cebine (Slot 0..4) yerleşir.
      const effectiveSubjects = (isMultiSubject && Array.isArray(subjects) && subjects.length > 0)
        ? subjects
        : [{ id: 'sub_0', name: examName || 'Ders', questionCount: totalQuestions || 10 }];

      const maxSubjQ = Math.max(...effectiveSubjects.map(s => s.questionCount || 0));
      const isCompact = maxSubjQ > 20;

      const maxSlots = 5;
      let subjectsHtml = '';
      for (let sIdx = 0; sIdx < maxSlots; sIdx++) {
        const subj = effectiveSubjects[sIdx];
        if (subj) {
          let rowsHtml = '';
          const count = subj.questionCount || 10;
          for (let q = 1; q <= count; q++) {
            rowsHtml += `
              <div class="omr-q-row" data-subj="${subj.id}" data-q="${q}">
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
                <span class="omr-subject-name" title="${subj.name}">${subj.name}</span>
                <span class="omr-subject-badge">${count} Soru</span>
              </div>
              <div class="omr-subject-rows">
                ${rowsHtml}
              </div>
            </div>
          `;
        } else {
          // Boş yuva: Tam aynı 18.8% genişlikte boş alan (sayfa dengesini ve koordinatları korur)
          subjectsHtml += `
            <div class="omr-subject-block omr-slot-empty" style="visibility: hidden; border: none; background: transparent;">
            </div>
          `;
        }
      }

      const subjSubtitle = (isMultiSubject && effectiveSubjects.length > 0)
        ? `<small style="font-size: 0.68rem; font-weight: 700; opacity: 0.85; margin-left: 6px;">(${effectiveSubjects.map(s => s.name).join(' • ')})</small>`
        : '';

      return `
        <div class="omr-card omr-multi ${isCompact ? 'compact-rows' : ''}">
          <!-- 4 Köşe Referans Çapası (CamScanner & Tarayıcı Uyumlu Vektör Çapa) -->
          ${this.renderCornerAnchorSVG('omr-anchor-tl')}
          ${this.renderCornerAnchorSVG('omr-anchor-tr')}
          ${this.renderCornerAnchorSVG('omr-anchor-bl')}
          ${this.renderCornerAnchorSVG('omr-anchor-br')}

          <div class="omr-card-header">
            <div class="omr-header-main">
              <div class="omr-header-title">
                ${examName}
                ${subjSubtitle}
              </div>
              <div class="omr-student-info">
                <div><strong>Öğrenci:</strong> ${studentName}</div>
                <div><strong>No:</strong> ${studentNo}</div>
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
            <span>* Her ders için 1'den başlayan soruları kurşun kalemle doldurunuz.</span>
            <span>SINIF ASİSTANI</span>
          </div>
        </div>
      `;
    },

    buildMobileOpticalPrintDocument(pagesHtml, examTitle = 'Optik_Form') {
      return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${examTitle}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 4mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #000000 !important;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    }
    .omr-print-page {
      display: block;
      page-break-after: always;
      break-after: page;
      page-break-inside: avoid;
      break-inside: avoid;
      width: 100%;
      box-sizing: border-box;
      padding: 1mm 2mm;
      margin: 0 auto;
      background: #ffffff;
      overflow: hidden;
    }
    .omr-print-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .omr-print-page.omr-per-page-1 {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      height: 274mm;
      max-height: 276mm;
    }
    .omr-print-page.omr-per-page-1 .omr-card {
      height: 266mm;
      max-height: 268mm;
      max-width: 100%;
      margin: 0 auto;
      padding: 14px 18px;
    }
    .omr-print-page.omr-per-page-2 {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4mm;
      height: 260mm;
      max-height: 262mm;
      padding: 1mm 2mm;
    }
    .omr-print-page.omr-per-page-2 .omr-card {
      height: 128mm;
      max-height: 128mm;
      max-width: 100%;
      margin: 0;
      padding: 6px 10px;
    }
    .omr-print-page.omr-per-page-2 .omr-card.omr-multi {
      height: 128mm;
      max-height: 128mm;
      padding: 4px 8px;
    }
    .omr-print-page.omr-per-page-4 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: 128mm 128mm;
      gap: 3mm;
      height: 262mm;
      max-height: 264mm;
    }
    .omr-print-page.omr-per-page-4 .omr-card {
      height: 128mm;
      max-height: 128mm;
      max-width: 100%;
      margin: 0;
      padding: 6px 8px;
    }
    .omr-card {
      position: relative;
      background: #ffffff;
      color: #000000;
      border: 1.5px solid #000000;
      border-radius: 6px;
      box-sizing: border-box;
      width: 100%;
      user-select: none;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-inside: avoid;
      break-inside: avoid;
      overflow: hidden;
    }
    .omr-anchor {
      position: absolute;
      width: 22px;
      height: 22px;
      display: block;
      box-sizing: border-box;
      z-index: 10;
    }
    .omr-anchor-tl { top: 6px; left: 6px; }
    .omr-anchor-tr { top: 6px; right: 6px; }
    .omr-anchor-bl { bottom: 6px; left: 6px; }
    .omr-anchor-br { bottom: 6px; right: 6px; }
    .omr-card-header {
      margin: 2px 26px 4px 26px;
      border-bottom: 2px solid #000000;
      padding-bottom: 4px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .omr-header-main {
      flex: 1;
      min-width: 0;
    }
    .omr-header-title {
      font-size: 0.88rem;
      font-weight: 900;
      text-align: left;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #000000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .omr-student-info {
      display: flex;
      gap: 16px;
      margin-top: 3px;
      font-size: 0.8rem;
      color: #000000;
      font-weight: 700;
    }
    .omr-id-badge {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
    }
    .omr-aruco-badge svg {
      width: 46px !important;
      height: 46px !important;
      display: block;
    }
    .omr-per-page-2 .omr-aruco-badge svg {
      width: 44px !important;
      height: 44px !important;
    }
    .omr-per-page-4 .omr-aruco-badge svg {
      width: 38px !important;
      height: 38px !important;
    }
    .omr-card-body {
      margin: 4px 14px;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      box-sizing: border-box;
    }
    .omr-multi-subjects-grid {
      display: flex;
      width: 100%;
      height: 100%;
      justify-content: space-between;
      gap: 6px;
      box-sizing: border-box;
    }
    .omr-multi-subjects-grid.cols-5 .omr-subject-block,
    .omr-multi-subjects-grid.fixed-5-slots .omr-subject-block {
      width: 18.8%;
      flex: 0 0 18.8%;
    }
    .omr-subject-block {
      display: flex;
      flex-direction: column;
      border: 1.2px solid #000000;
      border-radius: 4px;
      padding: 3px 4px;
      box-sizing: border-box;
      background: #ffffff;
      flex: 1;
      min-width: 0;
      overflow: hidden;
    }
    .omr-subject-header {
      border-bottom: 1.5px solid #000000;
      padding-bottom: 2px;
      margin-bottom: 4px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }
    .omr-subject-name {
      font-size: 0.72rem;
      font-weight: 900;
      color: #000000;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .omr-subject-badge {
      font-size: 0.58rem;
      font-weight: 800;
      color: #000000;
      background: #e2e8f0;
      padding: 1px 4px;
      border-radius: 3px;
      white-space: nowrap;
    }
    .omr-subject-rows {
      display: flex;
      flex-direction: column;
      justify-content: flex-start !important;
      align-items: stretch;
      flex: 1;
      gap: 2px;
      box-sizing: border-box;
    }
    .omr-q-row {
      display: flex;
      width: 100%;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      height: 20px !important;
      min-height: 20px !important;
      box-sizing: border-box;
    }
    .omr-q-num {
      width: 22%;
      font-size: 0.74rem;
      font-weight: 800;
      text-align: right;
      color: #000000;
      box-sizing: border-box;
      padding-right: 4px;
    }
    .omr-q-bubbles {
      width: 78%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-sizing: border-box;
    }
    .omr-bubble {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 1.6px solid #000000 !important;
      background: #ffffff !important;
      color: #000000 !important;
      font-size: 0.66rem;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      box-sizing: border-box;
    }
    .omr-card-footer {
      margin: 4px 24px 2px 24px;
      border-top: 1px dashed #64748b;
      padding-top: 3px;
      display: flex;
      justify-content: space-between;
      font-size: 0.62rem;
      color: #475569;
      font-weight: 600;
    }
    /* 2-per-page (A5 İkili Form) milimetrik kalibrasyon kuralları */
    .omr-per-page-2 .omr-card-header {
      margin: 2px 22px 3px 22px !important;
      padding-bottom: 2px !important;
    }
    .omr-per-page-2 .omr-header-title {
      font-size: 0.80rem !important;
    }
    .omr-per-page-2 .omr-student-info {
      font-size: 0.72rem !important;
      gap: 12px !important;
      margin-top: 2px !important;
    }
    .omr-per-page-2 .omr-card-body {
      margin: 2px 10px !important;
      padding: 1px 0 !important;
    }
    .omr-per-page-2 .omr-q-row {
      gap: 4px !important;
    }
    .omr-per-page-2 .omr-q-num {
      font-size: 0.70rem !important;
      padding-right: 3px !important;
    }
    .omr-per-page-2 .omr-card.omr-multi {
      padding: 4px 8px !important;
    }
    .omr-per-page-2 .omr-card.omr-multi .omr-subject-block {
      padding: 2px 3px !important;
    }
    .omr-per-page-2 .omr-card.omr-multi .omr-subject-header {
      padding-bottom: 1px !important;
      margin-bottom: 2px !important;
    }
    .omr-per-page-2 .omr-card.omr-multi .omr-subject-name {
      font-size: 0.66rem !important;
    }
    .omr-per-page-2 .omr-card.omr-multi .omr-subject-badge {
      font-size: 0.54rem !important;
      padding: 0 3px !important;
    }
    .omr-per-page-2 .omr-card.omr-multi .omr-bubble {
      width: 14.5px !important;
      height: 14.5px !important;
      font-size: 0.55rem !important;
      border-width: 1.4px !important;
    }
    .omr-per-page-2 .omr-card-footer {
      margin: 2px 22px 2px 22px !important;
      padding-top: 2px !important;
      font-size: 0.58rem !important;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
    },

    executeMobileOpticalPrint() {
      const exam = this.mprintExam || this.activeExam;
      if (!exam) return;

      const formType = this.mprintType || 'named';
      const perPage = this.mprintPerPage || 2;
      const allStudents = this.getActiveStudents();

      let targetStudents = [];
      if (formType === 'named') {
        const checkedBoxes = Array.from(document.querySelectorAll('.mprint-stu-cb:checked'));
        if (checkedBoxes.length === 0) {
          if (window.Companion) window.Companion.showToast('Lütfen en az bir öğrenci seçin.');
          return;
        }
        checkedBoxes.forEach(cb => {
          const s = allStudents.find(st => String(st.id) === String(cb.value));
          if (s) {
            const canonicalIdx = allStudents.indexOf(s) + 1;
            targetStudents.push({
              studentIndex: canonicalIdx,
              studentId: s.id,
              studentNo: s.number || '',
              studentName: `${s.name} ${s.surname || ''}`.trim()
            });
          }
        });
      } else {
        const blankCountInput = document.getElementById('mprint-blank-count');
        const count = Math.max(1, parseInt(blankCountInput ? blankCountInput.value : 10, 10) || 10);
        for (let i = 1; i <= count; i++) {
          targetStudents.push({
            studentIndex: 0,
            studentId: '',
            studentNo: '......',
            studentName: '................................'
          });
        }
      }

      const choicesCount = exam.choicesCount || 4;
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, choicesCount);
      const totalQuestions = exam.totalQuestions || 20;
      const isMultiSubject = !!(exam.isMultiSubject && Array.isArray(exam.subjects) && exam.subjects.length > 0);
      const subjects = exam.subjects || [];

      let pagesHtml = '';
      const totalPages = Math.ceil(targetStudents.length / perPage);

      for (let p = 0; p < totalPages; p++) {
        const pageStudents = targetStudents.slice(p * perPage, (p + 1) * perPage);
        let pageCardsHtml = '';

        pageStudents.forEach(stu => {
          pageCardsHtml += this.generateSingleOpticalCardHTML({
            examName: exam.examName || 'Haftalık Değerlendirme',
            studentName: stu.studentName,
            studentNo: stu.studentNo,
            studentId: stu.studentId,
            studentIndex: stu.studentIndex,
            examId: exam.id,
            totalQuestions: totalQuestions,
            letters: letters,
            perPage: perPage,
            isMultiSubject: isMultiSubject,
            subjects: subjects
          });
        });

        const remainingSlots = perPage - pageStudents.length;
        for (let r = 0; r < remainingSlots; r++) {
          pageCardsHtml += `<div class="omr-card omr-card-placeholder" style="visibility: hidden; border: 1.5px dashed transparent;"></div>`;
        }

        pagesHtml += `<div class="omr-print-page omr-per-page-${perPage}">${pageCardsHtml}</div>`;
      }

      const fullPrintHtml = this.buildMobileOpticalPrintDocument(pagesHtml, exam.examName || 'Optik_Form');

      this.closeMobileOpticalPrintModal();

      // Android Native Yazıcı Kontrolü
      if (window.AndroidBridge && typeof window.AndroidBridge.printHtml === 'function') {
        try {
          window.AndroidBridge.printHtml(fullPrintHtml, exam.examName || 'Optik_Form');
          if (window.Companion) window.Companion.showToast('Yazıcı ekranına yönlendiriliyor...', 'success');
          return;
        } catch (e) {
          console.warn('AndroidBridge.printHtml hatası, iframe fallback kullanılıyor:', e);
        }
      }

      // Mobil Tarayıcı / PWA / Web Fallback
      let printFrame = document.getElementById('mobile-omr-print-frame');
      if (!printFrame) {
        printFrame = document.createElement('iframe');
        printFrame.id = 'mobile-omr-print-frame';
        printFrame.style.position = 'fixed';
        printFrame.style.right = '0';
        printFrame.style.bottom = '0';
        printFrame.style.width = '0';
        printFrame.style.height = '0';
        printFrame.style.border = '0';
        printFrame.style.visibility = 'hidden';
        document.body.appendChild(printFrame);
      }

      const frameDoc = printFrame.contentDocument || printFrame.contentWindow.document;
      frameDoc.open();
      frameDoc.write(fullPrintHtml);
      frameDoc.close();

      setTimeout(() => {
        try {
          printFrame.contentWindow.focus();
          printFrame.contentWindow.print();
        } catch (err) {
          console.error('Yazdırma tetiklenemedi:', err);
          const win = window.open('', '_blank');
          if (win) {
            win.document.write(fullPrintHtml);
            win.document.close();
            win.focus();
            setTimeout(() => win.print(), 350);
          }
        }
      }, 400);

      if (window.Companion) window.Companion.showToast('Yazdırma sayfası hazırlandı!', 'success');
    },

    // ==========================================================================
    // OPTİK FORM VE İŞARETLEME NOKTALARI TEŞHİS & ÖNİZLEME MOTORU
    // ==========================================================================
    inspectZoomLevel: 1.0,
    inspectCurrentImageUrl: '',

    viewActiveCardPreview() {
      if (!this.activeCardResult) {
        if (window.Companion) window.Companion.showToast('Görüntülenecek optik form bulunamadı.', 'warning');
        return;
      }
      this.openOpticalInspectModalWithData(this.activeCardResult);
    },

    openOpticalPreviewModal(studentId) {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(this.activeExam.id));
      const res = (exam && exam.studentResults && exam.studentResults[studentId]) || {};
      let cachedImg = (this.scannedCardImages && this.scannedCardImages[studentId]) || res.thumbUrl;
      if (!cachedImg) {
        try {
          cachedImg = sessionStorage.getItem('omr_thumb_' + studentId);
        } catch (e) {}
      }

      if (!cachedImg) {
        if (window.Companion) window.Companion.showToast('Bu öğrenci için taranmış form görseli bulunamadı.', 'warning');
        return;
      }

      this.openOpticalInspectModalWithData({
        studentName: res.studentName || 'Öğrenci',
        studentNo: res.studentNo || '-',
        score: res.score || 0,
        correct: res.correct || 0,
        wrong: res.wrong || 0,
        blank: res.blank || 0,
        thumbUrl: cachedImg
      });
    },

    openOpticalInspectModalWithData(data) {
      const modal = document.getElementById('companion-optical-inspect-modal');
      if (!modal) return;

      const titleEl = document.getElementById('opt-inspect-title');
      const metaEl = document.getElementById('opt-inspect-meta');
      const avatarEl = document.getElementById('opt-inspect-avatar');
      const imgEl = document.getElementById('opt-inspect-img');

      if (titleEl) titleEl.textContent = data.studentName || 'Öğrenci Formu';
      if (metaEl) metaEl.textContent = `No: ${data.studentNo || '-'} • Puan: ${Number(data.score || 0).toFixed(1)} • ${data.correct || 0}D ${data.wrong || 0}Y ${data.blank || 0}B`;
      if (avatarEl) avatarEl.textContent = (data.studentName || 'Ö')[0].toUpperCase();

      this.inspectCurrentImageUrl = data.thumbUrl || '';
      if (imgEl) {
        imgEl.src = data.thumbUrl || '';
        this.resetInspectZoom();
      }

      modal.style.display = 'flex';
      this.setupInspectTouch();
      if (window.Companion) window.Companion.renderIcons();
    },

    setupInspectTouch() {
      const container = document.getElementById('opt-inspect-container');
      if (!container || container._touchBound) return;
      container._touchBound = true;

      let initialDist = 0;
      let initialZoom = 1.0;
      let lastTap = 0;

      container.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          initialDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          initialZoom = this.inspectZoomLevel || 1.0;
        } else if (e.touches.length === 1) {
          const now = Date.now();
          if (now - lastTap < 300) {
            // Çift dokunma: %100 ve %220 arasında geçiş
            if (this.inspectZoomLevel > 1.1) {
              this.resetInspectZoom();
            } else {
              this.inspectZoomLevel = 2.2;
              this.applyInspectZoom();
            }
          }
          lastTap = now;
        }
      }, { passive: true });

      container.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && initialDist > 0) {
          const currentDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const scale = currentDist / initialDist;
          const newZoom = Math.max(0.6, Math.min(3.5, initialZoom * scale));
          this.inspectZoomLevel = parseFloat(newZoom.toFixed(2));
          this.applyInspectZoom();
        }
      }, { passive: true });

      container.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) {
          initialDist = 0;
        }
      }, { passive: true });
    },

    closeOpticalInspectModal() {
      const modal = document.getElementById('companion-optical-inspect-modal');
      if (modal) modal.style.display = 'none';
      const imgEl = document.getElementById('opt-inspect-img');
      if (imgEl) imgEl.src = '';
      this.inspectCurrentImageUrl = '';
    },

    zoomInspect(delta) {
      this.inspectZoomLevel = Math.max(0.5, Math.min(3.5, parseFloat(((this.inspectZoomLevel || 1.0) + delta).toFixed(2))));
      this.applyInspectZoom();
    },

    resetInspectZoom() {
      this.inspectZoomLevel = 1.0;
      this.applyInspectZoom();
    },

    applyInspectZoom() {
      const wrapper = document.getElementById('opt-inspect-img-wrapper') || document.getElementById('opt-inspect-img');
      const levelEl = document.getElementById('opt-inspect-zoom-level');
      if (wrapper) {
        wrapper.style.transform = `scale(${this.inspectZoomLevel})`;
        if (this.inspectZoomLevel > 1) {
          wrapper.style.cursor = 'grab';
        } else {
          wrapper.style.cursor = 'default';
        }
      }
      if (levelEl) {
        levelEl.textContent = `%${Math.round(this.inspectZoomLevel * 100)}`;
      }
    },

    downloadInspectImage() {
      if (!this.inspectCurrentImageUrl) {
        if (window.Companion) window.Companion.showToast('İndirilecek görsel yok.', 'warning');
        return;
      }
      try {
        const link = document.createElement('a');
        const filename = `Optik_${(document.getElementById('opt-inspect-title')?.textContent || 'Form').replace(/\s+/g, '_')}_${Date.now()}.jpg`;
        link.href = this.inspectCurrentImageUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (window.Companion) window.Companion.showToast('Görsel indirildi.', 'success');
      } catch (e) {
        window.open(this.inspectCurrentImageUrl, '_blank');
      }
    },

    openExamPickerModal() {
      const data = this.getData();
      const exams = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations : [];
      let picker = document.getElementById('omr-quick-exam-picker-modal');
      if (!picker) {
        picker = document.createElement('div');
        picker.id = 'omr-quick-exam-picker-modal';
        picker.className = 'c-modal-overlay';
        picker.style.cssText = 'display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.75); backdrop-filter: blur(8px); z-index: 10005; align-items: center; justify-content: center; padding: 20px;';
        picker.onclick = (e) => { if (e.target === picker) this.closeExamPickerModal(); };
        document.body.appendChild(picker);
      }
      picker.innerHTML = `
        <div class="c-modal-card" style="max-width: 350px; width: 100%; border-radius: 20px; padding: 20px; background: #0f172a; border: 1px solid rgba(255,255,255,0.15); box-shadow: 0 20px 40px rgba(0,0,0,0.6); color: #fff;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 16px;">📚</span>
              <h3 style="font-size: 15px; font-weight: 800; margin: 0; color: #fff;">Sınav Seçimi</h3>
            </div>
            <button type="button" class="c-icon-btn" onclick="window.CompanionOmr.closeExamPickerModal()" style="color: #94a3b8; background: transparent; border: none; font-size: 18px; cursor: pointer; padding: 4px;">✕</button>
          </div>
          <p style="font-size: 11px; color: #94a3b8; margin: 0 0 12px 0;">Tarayacağınız optik forma ait doğru sınavı seçin:</p>
          <div style="display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto;">
            ${exams.map(e => {
              const isSelected = this.activeExam && String(this.activeExam.id) === String(e.id);
              const info = e.isMultiSubject 
                ? `📚 ${(e.subjects || []).length} Ders • ${e.totalQuestions || 32} Soru` 
                : `📄 ${e.totalQuestions || 20} Soru • ${e.choicesCount || 4} Şık`;
              return `
                <div onclick="window.CompanionOmr.quickSelectExam('${e.id}')" style="padding: 12px 14px; border-radius: 12px; background: ${isSelected ? 'rgba(99, 102, 241, 0.25)' : 'rgba(30, 41, 59, 0.85)'}; border: 1.5px solid ${isSelected ? '#6366f1' : 'rgba(255,255,255,0.1)'}; cursor: pointer; display: flex; justify-content: space-between; align-items: center;">
                  <div>
                    <div style="font-size: 13.5px; font-weight: 800; color: #fff; margin-bottom: 2px;">${e.examName}</div>
                    <div style="font-size: 11px; color: ${isSelected ? '#a5b4fc' : '#94a3b8'};">${info}</div>
                  </div>
                  ${isSelected ? '<span style="font-size: 16px; color: #10b981; font-weight: 900;">✓</span>' : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      picker.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    closeExamPickerModal() {
      const picker = document.getElementById('omr-quick-exam-picker-modal');
      if (picker) picker.style.display = 'none';
    },

    quickSelectExam(examId) {
      const data = this.getData();
      const exam = (data.weeklyEvaluations || []).find(e => String(e.id) === String(examId));
      if (exam) {
        this.scanContext = 'exam';
        this.activeExam = exam;
        try {
          localStorage.setItem('companion_last_active_exam_id', exam.id);
        } catch(e) {}
        const examNameTag = document.getElementById('omr-camera-exam-name');
        if (examNameTag) examNameTag.textContent = exam.examName;
        this.closeExamPickerModal();
        if (window.Companion) {
          window.Companion.showToast(`🎯 Sınav seçildi: ${exam.examName} (${exam.isMultiSubject ? exam.subjects.length + ' Ders' : 'Tek Ders'})`);
        }
      }
    },

    // ==========================================================================
    // GÖREV TESTLERİ OPTİK OKUMA & MOBİL SINAV KARNESİ (ORTALAMAYA DAHİL EDİLMEZ)
    // ==========================================================================

    escapeHtmlSafe(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },

    formatDateShortTR(dateStr) {
      if (!dateStr) return '-';
      const p = String(dateStr).slice(0, 10).split('-');
      return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : dateStr;
    },

    evaluateTaskAnswersLocal(tpl, answersMap, maxTaskPoints) {
      const pockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
        ? tpl.subjects
        : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: parseInt(tpl.totalQuestions, 10) || 20 }];
      const totalQuestions = pockets.reduce((s, p) => s + (parseInt(p.questionCount, 10) || 10), 0);
      const key = tpl.answerKey || {};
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
          if (expected && marked === expected) correct++;
          else wrong++;
        } else {
          blank++;
        }
      }

      const successPercent = totalQuestions > 0 ? parseFloat(((correct / totalQuestions) * 100).toFixed(1)) : 0;
      const maxPts = Math.max(0, parseInt(maxTaskPoints !== undefined ? maxTaskPoints : tpl.maxPoints, 10) || 0);
      const earnedPoints = Math.round(maxPts * (successPercent / 100));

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
    },

    renderTaskTestsHubView(container) {
      const { data, testTasks, pending, completed, tplMap, stuMap } = this.getSectionTaskTestsData();
      const examsCount = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations.length : 0;
      const filterMode = this.taskTestsFilter === 'completed' ? 'completed' : 'pending';
      const listToShow = filterMode === 'completed'
        ? [...completed].sort((a, b) => String(b.completedDate || b.updatedAt || '').localeCompare(String(a.completedDate || a.updatedAt || '')))
        : [...pending].sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));

      container.innerHTML = `
        <!-- Üst Gezinme Barı -->
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <button type="button" class="c-icon-btn" onclick="window.Companion.showView('dashboard')">
              <i data-lucide="arrow-left" style="width: 20px; height: 20px;"></i>
            </button>
            <div>
              <h2 style="font-size: 18px; font-weight: 800; color: #ffffff; line-height: 1.2;">Görev Testi Optik</h2>
              <span style="font-size: 11px; color: #6ee7b7;">${pending.length} Bekleyen • ${completed.length} Okutulan</span>
            </div>
          </div>
          <button type="button" class="c-icon-btn" title="Masaüstünden Görevleri Çek" onclick="window.Companion.handleRefreshButton()">
            <i data-lucide="refresh-cw" style="width: 17px; height: 17px;"></i>
          </button>
        </div>

        ${this.renderOmrModeTabsHTML(examsCount, pending.length, completed.length)}

        <!-- Ortalamadan İzolasyon Bilgi Kutusu -->
        <div class="c-behavior-tip-box" style="margin-bottom: 12px; border-color: rgba(16, 185, 129, 0.35); background: rgba(16, 185, 129, 0.12);">
          <i data-lucide="shield-check" style="width: 16px; height: 16px; color: #34d399; flex-shrink: 0;"></i>
          <span>Görev testleri haftalık sınav ortalamasına katılmaz; doğru yüzdesine göre doğrudan <strong>görev puanı</strong> kazandırır.</span>
        </div>

        <!-- Alt Filtre: Bekleyenler vs Okutulanlar & Karneler -->
        <div style="display: flex; gap: 6px; margin-bottom: 12px;">
          <button type="button" onclick="window.CompanionOmr.setTaskTestsFilter('pending')" style="flex: 1; padding: 7px 10px; border-radius: 10px; font-size: 12px; font-weight: 800; cursor: pointer; border: 1px solid ${filterMode === 'pending' ? '#10b981' : 'rgba(255,255,255,0.12)'}; background: ${filterMode === 'pending' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(15, 23, 42, 0.45)'}; color: ${filterMode === 'pending' ? '#a7f3d0' : '#94a3b8'};">
            ⏳ Bekleyenler (${pending.length})
          </button>
          <button type="button" onclick="window.CompanionOmr.setTaskTestsFilter('completed')" style="flex: 1; padding: 7px 10px; border-radius: 10px; font-size: 12px; font-weight: 800; cursor: pointer; border: 1px solid ${filterMode === 'completed' ? '#6366f1' : 'rgba(255,255,255,0.12)'}; background: ${filterMode === 'completed' ? 'rgba(99, 102, 241, 0.25)' : 'rgba(15, 23, 42, 0.45)'}; color: ${filterMode === 'completed' ? '#c7d2fe' : '#94a3b8'};">
            📊 Okutulanlar / Karneler (${completed.length})
          </button>
        </div>

        ${filterMode === 'completed' && listToShow.length > 0 ? `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; padding: 8px 10px; border-radius: 10px; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.28);">
            <span style="font-size: 11.5px; font-weight: 700; color: #fca5a5;">${listToShow.length} okutulan optik</span>
            <button type="button" onclick="window.CompanionOmr.clearAllTaskTestResults()" style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.45); background: rgba(239, 68, 68, 0.16); color: #fecaca; font-size: 11.5px; font-weight: 800; cursor: pointer;">
              <i data-lucide="rotate-ccw" style="width: 13px; height: 13px;"></i>
              <span>Tümünü Sil ve Bekleyenlere Gönder</span>
            </button>
          </div>
        ` : ''}

        <!-- Görev Testleri Listesi -->
        <div style="display: flex; flex-direction: column; gap: 10px; padding-bottom: 84px;">
          ${testTasks.length === 0 ? `
            <div class="c-setup-card" style="text-align: center; padding: 32px 16px;">
              <div class="c-card-icon-wrap primary" style="width: 52px; height: 52px; margin: 0 auto 10px; background: rgba(16, 185, 129, 0.15); color: #10b981;">
                <i data-lucide="clipboard-check" style="width: 26px; height: 26px;"></i>
              </div>
              <h3 style="font-size: 15px; font-weight: 800; color: var(--c-text-primary, #0f172a); margin-bottom: 4px;">Henüz Test Görevi Yok</h3>
              <p style="font-size: 12px; color: #64748b; margin-bottom: 14px;">
                Masaüstündeki <strong>Görevler</strong> menüsünden öğrencilere "Test Görevi (Optik Formlu)" tanımlayıp yenile butonuna dokunun.
              </p>
              <button type="button" class="c-btn-primary" style="margin: 0 auto; background: linear-gradient(135deg, #059669, #10b981);" onclick="window.Companion.handleRefreshButton()">
                <i data-lucide="download-cloud" style="width: 16px; height: 16px;"></i>
                <span>Masaüstünden Görevleri Eşitle</span>
              </button>
            </div>
          ` : (listToShow.length === 0 ? `
            <div class="c-setup-card" style="text-align: center; padding: 26px 16px;">
              <p style="font-size: 12.5px; color: #64748b; margin: 0; font-weight: 700;">
                ${filterMode === 'pending' ? '🎉 Bekleyen okutulmamış görev testi kalmadı!' : 'Henüz okutulmuş görev testi bulunmuyor.'}
              </p>
            </div>
          ` : listToShow.map(task => {
            const stu = stuMap.get(String(task.studentId)) || { name: 'Öğrenci', surname: '', number: '-' };
            const tpl = tplMap.get(String(task.templateId));
            const pocketCnt = tpl && Array.isArray(tpl.subjects) ? tpl.subjects.length : 1;
            const totalQ = tpl ? tpl.totalQuestions : (task.testResult?.totalQuestions || 20);
            const maxPts = task.initialPoints !== undefined ? task.initialPoints : (tpl?.maxPoints || task.points || 10);
            const tr = task.testResult || null;

            if (task.status === 'completed') {
              const hasTestRes = !!(tr && typeof tr === 'object');
              return `
                <div class="c-setup-card" style="padding: 12px 14px; ${hasTestRes ? 'cursor: pointer;' : ''}" ${hasTestRes ? `onclick="window.CompanionOmr.openMobileTaskReportModal('${this.escapeHtmlSafe(task.id)}')"` : ''}>
                  <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                    <div style="min-width: 0; flex: 1;">
                      <div style="font-size: 14px; font-weight: 800; color: var(--c-text-primary, #0f172a);">
                        ${this.escapeHtmlSafe(stu.name)} ${this.escapeHtmlSafe(stu.surname)}
                        <span style="font-size: 11px; font-weight: 700; color: #64748b;">(No: ${this.escapeHtmlSafe(stu.number || '-')}${stu.branch ? ' • ' + this.escapeHtmlSafe(stu.branch) : ''})</span>
                      </div>
                      <div style="font-size: 12px; font-weight: 700; color: #4f46e5; margin-top: 2px;">${this.escapeHtmlSafe(task.description)}</div>
                    </div>
                    <span style="background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; font-size: 12px; font-weight: 900; padding: 3px 8px; border-radius: 8px; white-space: nowrap;">
                      +${task.points} / ${maxPts} Puan
                    </span>
                  </div>
                  <div style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed rgba(148,163,184,0.35); display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11.5px; flex-wrap: wrap;">
                    <span>
                      ${hasTestRes
                        ? `<strong style="color:#059669;">✓ ${tr.correct}D</strong> • <strong style="color:#dc2626;">✗ ${tr.wrong}Y</strong> • <span style="color:#64748b;">${tr.blank}B</span> <strong style="color:#4f46e5; margin-left: 4px;">(%${tr.successPercent})</strong>`
                        : `<span style="color:#059669; font-weight:700;">✓ Manuel Teslim Alındı</span>`}
                    </span>
                    <div style="display: flex; align-items: center; gap: 8px; margin-left: auto;">
                      ${hasTestRes ? `
                        <span style="font-weight: 800; color: #4f46e5; display: inline-flex; align-items: center; gap: 4px;">
                          <i data-lucide="file-check-2" style="width: 13px; height: 13px;"></i> Sınav Karnesi
                        </span>
                      ` : ''}
                      <button type="button" title="Okunan optiği sil ve Bekleyenler sekmesine gönder" onclick="event.stopPropagation(); window.CompanionOmr.deleteTaskTestResult('${this.escapeHtmlSafe(task.id)}')" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 7px; border: 1px solid rgba(239, 68, 68, 0.35); background: rgba(239, 68, 68, 0.12); color: #ef4444; font-size: 11px; font-weight: 800; cursor: pointer;">
                        <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i>
                        <span>Bekleyenlere Al</span>
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }

            return `
              <div class="c-setup-card" style="padding: 12px 14px; cursor: pointer;" onclick="window.CompanionOmr.startTaskScanSession('${this.escapeHtmlSafe(task.id)}', false)">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                  <div style="min-width: 0; flex: 1;">
                    <div style="font-size: 14px; font-weight: 800; color: var(--c-text-primary, #0f172a);">
                      ${this.escapeHtmlSafe(stu.name)} ${this.escapeHtmlSafe(stu.surname)}
                      <span style="font-size: 11px; font-weight: 700; color: #64748b;">(No: ${this.escapeHtmlSafe(stu.number || '-')}${stu.branch ? ' • ' + this.escapeHtmlSafe(stu.branch) : ''})</span>
                    </div>
                    <div style="font-size: 12px; font-weight: 700; color: #059669; margin-top: 2px;">${this.escapeHtmlSafe(task.description)}</div>
                    <div style="font-size: 11px; color: #64748b; margin-top: 3px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                      <span>📚 ${pocketCnt} Cep • ${totalQ} Soru • Maks: <strong>+${maxPts}P</strong> • Son: ${this.escapeHtmlSafe(this.formatDateShortTR(task.dueDate))}</span>
                      <span style="background: ${pocketCnt > 5 ? 'rgba(245,158,11,0.16)' : 'rgba(16,185,129,0.14)'}; color: ${pocketCnt > 5 ? '#d97706' : '#059669'}; font-weight: 800; font-size: 10px; padding: 1px 6px; border-radius: 6px;">
                        ${pocketCnt > 5 ? '📑 2 A5 (Bölüm 1 + 2)' : '📄 1 A5 (Tek Okuma)'}
                      </span>
                    </div>
                  </div>
                  <div style="display: flex; gap: 5px; flex-shrink: 0;">
                    <button type="button" class="c-btn-secondary" style="padding: 7px 8px; font-size: 11px;" title="A5 Görev Optik Formu Yazdır" onclick="event.stopPropagation(); window.CompanionOmr.printMobileTaskOpticalForm('${this.escapeHtmlSafe(task.id)}')">
                      <i data-lucide="printer" style="width: 14px; height: 14px; color: #059669;"></i>
                    </button>
                    <button type="button" class="c-btn-secondary" style="padding: 7px 8px; font-size: 11px;" title="Canlı Kamera ile Oku" onclick="event.stopPropagation(); window.CompanionOmr.startTaskScanSession('${this.escapeHtmlSafe(task.id)}', true)">
                      <i data-lucide="camera" style="width: 14px; height: 14px; color: #6366f1;"></i>
                    </button>
                    <button type="button" class="c-btn-primary" style="padding: 7px 10px; font-size: 11.5px; gap: 4px; background: linear-gradient(135deg, #059669, #10b981);" onclick="event.stopPropagation(); window.CompanionOmr.startTaskScanSession('${this.escapeHtmlSafe(task.id)}', false)">
                      <i data-lucide="scan-line" style="width: 14px; height: 14px;"></i>
                      <span>Tara</span>
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join(''))}
        </div>

        <!-- Sabit Alt Eylem Çubuğu: Masaüstüne Gönder & Akıllı Görev Formu Tara -->
        <div class="c-omr-sticky-actions">
          <button type="button" class="c-btn-save-results" onclick="window.CompanionOmr.sendTaskTestResultsToDesktop()" style="background: linear-gradient(135deg, #059669, #10b981); box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35); flex: 1.25; justify-content: center;">
            <i data-lucide="cloud-upload" style="width: 18px; height: 18px;"></i>
            <span>Masaüstüne Gönder${completed.length > 0 ? ` (${completed.length})` : ''}</span>
          </button>

          <div style="display: flex; gap: 6px; flex: 1.3;">
            <button type="button" class="c-btn-qr-scan-bottom" style="flex: 1;" onclick="window.CompanionOmr.startTaskScanSession(null, false)" title="ArUco ile öğrenciyi otomatik tanıyan A5 Görev Tarayıcı">
              <i data-lucide="sparkles" style="width: 20px; height: 20px; color: #6ee7b7;"></i>
              <span>Akıllı Tara</span>
            </button>
            <button type="button" class="c-icon-btn" style="width: 48px; height: 48px; background: rgba(30, 41, 59, 0.85); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" onclick="window.CompanionOmr.startTaskScanSession(null, true)" title="Canlı Kamera Vizörü (A5)">
              <i data-lucide="camera" style="width: 20px; height: 20px; color: #94a3b8;"></i>
            </button>
          </div>
        </div>
      `;
    },

    clearTaskScanSession() {
      if (this.taskScanSession) {
        if (this.taskScanSession.transitionTimer) {
          clearTimeout(this.taskScanSession.transitionTimer);
          this.taskScanSession.transitionTimer = null;
        }
        if (this.taskScanSession.countdownInterval) {
          clearInterval(this.taskScanSession.countdownInterval);
          this.taskScanSession.countdownInterval = null;
        }
        if (this.taskScanSession.evalTimer) {
          clearTimeout(this.taskScanSession.evalTimer);
          this.taskScanSession.evalTimer = null;
        }
      }
      this.taskScanSession = null;
      this.activeTaskScanId = null;
      this.isProcessingFrame = false;
      const overlay = document.getElementById('companion-task-scan-overlay');
      if (overlay) overlay.style.display = 'none';
      const banner = document.getElementById('omr-task-step-banner');
      if (banner) banner.style.display = 'none';
    },

    resetCurrentBatchStudentSlot() {
      const sess = this.taskScanSession;
      if (!sess) return;
      if (sess.transitionTimer) {
        clearTimeout(sess.transitionTimer);
        sess.transitionTimer = null;
      }
      if (sess.countdownInterval) {
        clearInterval(sess.countdownInterval);
        sess.countdownInterval = null;
      }
      sess.taskId = null;
      sess.studentId = null;
      sess.studentName = '';
      sess.studentNo = '';
      sess.templateId = null;
      sess.taskDescription = '';
      sess.totalParts = null;
      sess.pocketsCount = 0;
      sess.currentPart = 1;
      sess.part1Answers = {};
      sess.part1ThumbUrl = null;
      sess.part1MarkedCount = 0;
      sess.part1TotalQ = 0;
      sess.part2Answers = {};
      sess.part2ThumbUrl = null;
      this.activeTaskScanId = null;
      this.isProcessingFrame = false;
    },

    updateTaskCameraStepBanner(titleText, subText) {
      const cameraModal = document.getElementById('companion-omr-camera-modal');
      if (!cameraModal) return;
      const wrap = cameraModal.querySelector('.c-scanner-video-wrap') || cameraModal;
      let banner = document.getElementById('omr-task-step-banner');
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'omr-task-step-banner';
        banner.style.cssText = 'position: absolute; top: 102px; left: 50%; transform: translateX(-50%); z-index: 25; background: rgba(5, 150, 105, 0.94); color: #ffffff; border: 1.5px solid #a7f3d0; border-radius: 12px; padding: 7px 14px; text-align: center; box-shadow: 0 6px 18px rgba(0,0,0,0.45); max-width: 90%; pointer-events: none;';
        wrap.appendChild(banner);
      }
      banner.innerHTML = `
        <div style="font-size: 13px; font-weight: 900; letter-spacing: 0.2px;">${this.escapeHtmlSafe(titleText)}</div>
        ${subText ? `<div style="font-size: 11px; font-weight: 700; color: #d1fae5; margin-top: 2px;">${this.escapeHtmlSafe(subText)}</div>` : ''}
      `;
      banner.style.display = 'block';
    },

    openTaskTestScanner(targetTaskId = null, forceLiveCamera = false) {
      return this.startTaskScanSession(targetTaskId, forceLiveCamera);
    },

    startTaskScanSession(taskId = null, forceLiveCamera = false) {
      const { testTasks, tplMap, stuMap } = this.getSectionTaskTestsData();
      if (testTasks.length === 0) {
        if (window.Companion) window.Companion.showToast('⚠️ Okutulacak görev testi bulunamadı. Önce masaüstünden eşitleyin.');
        return;
      }

      this.clearTaskScanSession();
      this.scanContext = 'task_test';
      this.currentPaperFormat = 2; // Görev testlerinde daima mevcut hatasız A5 formatı kullanılır!

      if (taskId) {
        const task = testTasks.find(t => String(t.id) === String(taskId));
        const tpl = task ? tplMap.get(String(task.templateId)) : null;
        if (!task || !tpl) {
          if (window.Companion) window.Companion.showToast('⚠️ Görev veya cevap anahtarı şablonu bulunamadı.');
          return;
        }
        const stu = stuMap.get(String(task.studentId)) || {};
        const allPockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
          ? tpl.subjects
          : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 15 }];
        const totalParts = allPockets.length > 5 ? 2 : 1;
        const topTotalQ = allPockets.slice(0, 5).reduce((s, p) => s + Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)), 0);

        this.activeTaskScanId = task.id;
        this.taskScanSession = {
          mode: 'single',
          stage: 'scanning',
          taskId: task.id,
          studentId: String(task.studentId),
          studentName: `${stu.name || ''} ${stu.surname || ''}`.trim() || 'Öğrenci',
          studentNo: stu.number || '-',
          templateId: tpl.id,
          taskDescription: task.description,
          totalParts,
          pocketsCount: allPockets.length,
          currentPart: 1,
          useLiveCamera: !!forceLiveCamera,
          part1Answers: {},
          part1ThumbUrl: null,
          part1MarkedCount: 0,
          part1TotalQ: topTotalQ,
          part2Answers: {},
          part2ThumbUrl: null,
          pendingSingleItem: null,
          batchItems: [],
          evaluatedTaskIds: [],
          transitionTimer: null,
          countdownInterval: null,
          evalTimer: null
        };
      } else {
        this.activeTaskScanId = null;
        this.taskScanSession = {
          mode: 'batch',
          stage: 'scanning',
          taskId: null,
          studentId: null,
          studentName: '',
          studentNo: '',
          templateId: null,
          taskDescription: '',
          totalParts: null,
          pocketsCount: 0,
          currentPart: 1,
          useLiveCamera: !!forceLiveCamera,
          part1Answers: {},
          part1ThumbUrl: null,
          part1MarkedCount: 0,
          part1TotalQ: 0,
          part2Answers: {},
          part2ThumbUrl: null,
          pendingSingleItem: null,
          batchItems: [],
          evaluatedTaskIds: [],
          transitionTimer: null,
          countdownInterval: null,
          evalTimer: null
        };
      }

      this.launchTaskScanPart(1);
    },

    launchTaskScanPart(partNum) {
      const sess = this.taskScanSession;
      if (!sess) return;
      sess.currentPart = partNum;
      if (sess.transitionTimer) {
        clearTimeout(sess.transitionTimer);
        sess.transitionTimer = null;
      }
      if (sess.countdownInterval) {
        clearInterval(sess.countdownInterval);
        sess.countdownInterval = null;
      }

      const isMulti = sess.totalParts === 2;
      const stepLabel = isMulti
        ? (partNum === 1 ? '📄 1. Bölümü Okutun (Cepler 1–5)' : `📄 2. Bölümü Okutun (Cepler 6–${sess.pocketsCount || 10})`)
        : '📄 A5 Görev Optik Formunu Okutun';
      const subLabel = sess.studentName ? `${sess.studentName} • ${sess.taskDescription}` : 'ArUco ile öğrenci otomatik tanınacak';

      if (!sess.useLiveCamera && window.AndroidBridge && typeof window.AndroidBridge.startDocumentScan === 'function') {
        this.showTaskProcessingOverlay(partNum, sess, null);
        window.AndroidBridge.startDocumentScan(1);
        return;
      }

      const overlay = document.getElementById('companion-task-scan-overlay');
      if (overlay) overlay.style.display = 'none';

      const cameraModal = document.getElementById('companion-omr-camera-modal');
      const isAlreadyOpen = cameraModal && cameraModal.style.display !== 'none' && this.activeStream;
      const applyCameraTaskUI = () => {
        this.currentPaperFormat = 2;
        const formatSelect = document.getElementById('omr-paper-format-select');
        if (formatSelect) formatSelect.value = '2';
        this.applyGuideBoxFormat(2);

        const examNameTag = document.getElementById('omr-camera-exam-name');
        if (examNameTag) {
          const shortTitle = isMulti ? `${partNum}/2 BÖLÜM` : 'A5 GÖREV';
          examNameTag.textContent = sess.studentName ? `🎯 ${shortTitle} • ${sess.studentName}` : `🎯 ${shortTitle}`;
        }

        const guideBox = document.getElementById('omr-guide-box');
        const statusPill = document.getElementById('omr-status-pill');
        const statusText = document.getElementById('omr-status-text');
        if (guideBox) guideBox.classList.remove('locked');
        if (statusPill) statusPill.classList.remove('success');
        if (statusText) statusText.textContent = stepLabel;

        this.updateTaskCameraStepBanner(stepLabel, subLabel);
        this.isProcessingFrame = false;
        this.scanCooldownUntil = Date.now() + 350;
      };

      if (isAlreadyOpen) {
        playNoticeBeep();
        if (window.Companion) window.Companion.showToast(stepLabel, 'info');
        applyCameraTaskUI();
        return;
      }

      this.openLiveCamera().then(() => {
        applyCameraTaskUI();
      });
    },

    ensureTaskScanOverlayElement() {
      if (!document.getElementById('companion-task-eval-anim-styles')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'companion-task-eval-anim-styles';
        styleEl.textContent = `
          @keyframes taskEvalSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          @keyframes taskEvalScanBar {
            0%, 100% { transform: translateY(-16px); opacity: 0.45; }
            50% { transform: translateY(16px); opacity: 1; }
          }
          @keyframes taskEvalPulse {
            0%, 100% { transform: scale(1); opacity: 0.9; }
            50% { transform: scale(1.06); opacity: 1; }
          }
          @keyframes taskEvalProgress {
            0% { width: 8%; }
            55% { width: 72%; }
            100% { width: 96%; }
          }
        `;
        document.head.appendChild(styleEl);
      }

      let overlay = document.getElementById('companion-task-scan-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'companion-task-scan-overlay';
        overlay.style.cssText = 'position: fixed; inset: 0; z-index: 9800; background: rgba(2, 6, 23, 0.94); backdrop-filter: blur(8px); display: none; flex-direction: column; padding: 14px; color: #f8fafc; overflow-y: auto;';
        document.body.appendChild(overlay);
      }
      return overlay;
    },

    showTaskProcessingOverlay(partNum = 1, sess = null, previewSrc = null) {
      const overlay = this.ensureTaskScanOverlayElement();
      const isMulti = sess && sess.totalParts === 2;
      const partTitle = isMulti
        ? `${partNum}. Kısım Optik ${previewSrc ? 'Okunuyor...' : 'Kamerası Hazırlanıyor...'}`
        : (previewSrc ? 'Optik Form Okunuyor...' : 'Optik Tarayıcı Açılıyor...');
      const subText = previewSrc
        ? 'Kağıt düzleştirildi, şıklar okunuyor — lütfen bekleyin...'
        : (sess && sess.studentName ? `${sess.studentName} • ${sess.taskDescription || ''}` : 'ArUco kimlik ve optik alan hazırlanıyor...');

      overlay.innerHTML = `
        <div style="max-width: 520px; width: 100%; margin: ${previewSrc ? '0 auto' : 'auto'}; display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px;">
          <div style="background: rgba(15, 23, 42, 0.92); border: 1.5px solid rgba(16, 185, 129, 0.45); border-radius: 16px; padding: 14px 16px; display: flex; align-items: center; gap: 12px; box-shadow: 0 12px 30px rgba(0,0,0,0.45);">
            <div style="width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(16, 185, 129, 0.2); border-top-color: #10b981; border-right-color: #6366f1; animation: taskEvalSpin 0.9s linear infinite; flex-shrink: 0;"></div>
            <div style="min-width: 0; flex: 1;">
              <div style="font-size: 14.5px; font-weight: 900; color: #ffffff;">${this.escapeHtmlSafe(partTitle)}</div>
              <div style="font-size: 11.5px; color: #a7f3d0; margin-top: 2px;">${this.escapeHtmlSafe(subText)}</div>
            </div>
          </div>
          ${previewSrc ? `
            <div style="background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px; padding: 8px; text-align: center;">
              <img src="${previewSrc}" alt="Taranan Optik Form" style="width: 100%; max-height: 56vh; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto;" />
            </div>
          ` : ''}
        </div>
      `;
      overlay.style.display = 'flex';
      overlay.scrollTop = 0;
      if (window.Companion) window.Companion.renderIcons();
    },

    showTaskScanRetryOverlay(titleText, detailText, retryPartNum = 1) {
      const overlay = this.ensureTaskScanOverlayElement();
      const sess = this.taskScanSession;
      overlay.innerHTML = `
        <div style="max-width: 460px; width: 100%; margin: auto; background: rgba(15, 23, 42, 0.96); border: 1.5px solid rgba(239, 68, 68, 0.55); border-radius: 18px; padding: 20px 16px; display: flex; flex-direction: column; gap: 14px; text-align: center; box-shadow: 0 18px 40px rgba(0,0,0,0.55);">
          <div style="width: 48px; height: 48px; margin: 0 auto; border-radius: 14px; background: rgba(239, 68, 68, 0.16); border: 1px solid rgba(248, 113, 113, 0.45); display: flex; align-items: center; justify-content: center; color: #fca5a5;">
            <i data-lucide="alert-triangle" style="width: 24px; height: 24px;"></i>
          </div>
          <div>
            <div style="font-size: 16px; font-weight: 900; color: #ffffff;">${this.escapeHtmlSafe(titleText || 'Okuma Tamamlanamadı')}</div>
            <div style="font-size: 12.5px; color: #cbd5e1; margin-top: 5px; line-height: 1.45;">${this.escapeHtmlSafe(detailText || 'Lütfen kağıdı düz tutup tekrar tarayın.')}</div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 8px;">
            <button type="button" id="btn-task-retry-scan-overlay" class="c-btn-primary" style="width: 100%; justify-content: center; padding: 12px; font-size: 13.5px; font-weight: 900; background: linear-gradient(135deg, #059669, #10b981);">
              🔄 Tekrar Tara
            </button>
            <button type="button" id="btn-task-cancel-retry-overlay" class="c-btn-secondary" style="width: 100%; justify-content: center; color: #fca5a5;">
              İptal
            </button>
          </div>
        </div>
      `;
      overlay.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();

      const retryBtn = document.getElementById('btn-task-retry-scan-overlay');
      if (retryBtn) {
        retryBtn.onclick = () => {
          if (!this.taskScanSession) return;
          this.launchTaskScanPart(retryPartNum);
        };
      }
      const cancelBtn = document.getElementById('btn-task-cancel-retry-overlay');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          if (sess && sess.mode === 'batch' && Array.isArray(sess.batchItems) && sess.batchItems.length > 0) {
            this.resetCurrentBatchStudentSlot();
            sess.stage = 'batch_ready';
            this.showTaskBatchStudentReadyOverlay(null);
          } else {
            this.clearTaskScanSession();
          }
        };
      }
    },

    showTaskPartPreviewOverlay(sess, thumbUrl, markedCount, totalSliceQ) {
      const overlay = this.ensureTaskScanOverlayElement();
      sess.stage = 'part1_countdown';
      let remainSec = 5;
      const totalWaitSec = 5;
      const isBatch = sess.mode === 'batch';
      const queuedCount = Array.isArray(sess.batchItems) ? sess.batchItems.length : 0;

      overlay.innerHTML = `
        <div style="max-width: 520px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px;">
          <!-- Üst Kısım: 2. Kağıt Hazırlık Mesajı + 5 Saniye Geri Sayım -->
          <div id="task-scan-countdown-box" style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(217, 119, 6, 0.24)); border: 1.5px solid #f59e0b; border-radius: 14px; padding: 12px 14px; box-shadow: 0 8px 22px rgba(0,0,0,0.35);">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px;">
              <div style="min-width: 0; flex: 1;">
                <div style="font-size: 11px; font-weight: 800; color: #fde68a; text-transform: uppercase; letter-spacing: 0.3px;">
                  ⏳ 2. KISIM İÇİN HAZIRLANIN
                </div>
                <div id="task-scan-countdown-text" style="font-size: 13.5px; font-weight: 900; color: #ffffff; margin-top: 2px;">
                  Kağıdın 2. kısmını hazırlayın • ${remainSec} saniye sonra kamera otomatik açılacak
                </div>
                <div style="font-size: 11px; color: #fef3c7; margin-top: 2px;">
                  2. A5 yüzü (Cepler 6–${sess.pocketsCount || 10})
                </div>
              </div>
              <div id="task-scan-countdown-badge" style="width: 46px; height: 46px; border-radius: 12px; background: rgba(15, 23, 42, 0.78); border: 2px solid #fbbf24; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 900; color: #fde68a; flex-shrink: 0;">
                ${remainSec}
              </div>
            </div>
            <div style="margin-top: 9px; height: 6px; border-radius: 99px; background: rgba(15, 23, 42, 0.6); overflow: hidden;">
              <div id="task-scan-countdown-bar" style="height: 100%; width: 100%; background: linear-gradient(90deg, #fbbf24, #10b981); transition: width 0.9s linear;"></div>
            </div>
          </div>

          <!-- Eşleşen Öğrenci Bilgisi -->
          <div style="background: rgba(16, 185, 129, 0.16); border: 1.5px solid #10b981; border-radius: 14px; padding: 12px 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
              <div style="font-size: 11.5px; font-weight: 800; color: #6ee7b7; text-transform: uppercase;">✅ 1. Bölüm Okundu (1 / 2)</div>
              ${isBatch ? `<span style="font-size: 10.5px; font-weight: 800; background: rgba(99, 102, 241, 0.28); color: #c7d2fe; border: 1px solid rgba(129, 140, 248, 0.45); padding: 2px 8px; border-radius: 999px;">Toplu Okuma • Kuyruk: ${queuedCount}</span>` : ''}
            </div>
            <div style="font-size: 16px; font-weight: 900; color: #ffffff; margin-top: 3px;">
              ${isBatch ? 'Eşleşen Öğrenci: ' : ''}${this.escapeHtmlSafe(sess.studentName)}
              <span style="font-size: 12px; font-weight: 700; color: #cbd5e1;">(No: ${this.escapeHtmlSafe(sess.studentNo)})</span>
            </div>
            <div style="font-size: 12px; color: #d1fae5; margin-top: 3px;">${markedCount} / ${totalSliceQ} soru işaretli algılandı • ${this.escapeHtmlSafe(sess.taskDescription)}</div>
          </div>

          <!-- Taranan 1. Yüz Görseli -->
          <div style="position: relative; background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px; padding: 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: 700; color: #94a3b8; margin-bottom: 6px; padding-right: 64px;">1. Yüz Taranan Optik Görseli</div>
            <button type="button" id="btn-task-delete-part1-overlay" title="1. Kısmı Sil ve Yeniden Okut" style="position: absolute; top: 10px; right: 10px; z-index: 5; display: inline-flex; align-items: center; gap: 5px; padding: 7px 11px; border-radius: 999px; border: 1.5px solid rgba(248, 113, 113, 0.85); background: rgba(185, 28, 28, 0.92); color: #ffffff; font-size: 12px; font-weight: 800; box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45); cursor: pointer;">
              <i data-lucide="trash-2" style="width: 15px; height: 15px;"></i>
              <span>Sil</span>
            </button>
            ${thumbUrl
              ? `<img src="${thumbUrl}" alt="Taranan 1. Bölüm Optik" style="width: 100%; max-height: 46vh; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto;" />`
              : '<div style="padding: 28px; color: #94a3b8; font-size: 13px;">Taranan 1. yüz optik önizlemesi hazır</div>'}
          </div>

          <!-- Hızlı Kontrol Butonları -->
          <div style="display: flex; flex-direction: column; gap: 8px;">
            <button type="button" id="btn-task-open-part2-now" class="c-btn-primary" style="width: 100%; justify-content: center; background: linear-gradient(135deg, #059669, #10b981);">
              📷 Hazırım, 2. Yüzü Şimdi Tara
            </button>
            <div style="display: flex; gap: 8px;">
              <button type="button" id="btn-task-retry-part1" class="c-btn-secondary" style="flex: 1; justify-content: center;">🔄 1. Bölümü Tekrar Oku</button>
              <button type="button" id="btn-task-cancel-session" class="c-btn-secondary" style="flex: 0.7; justify-content: center; color: #fca5a5;">İptal</button>
            </div>
          </div>
        </div>
      `;
      overlay.style.display = 'flex';
      overlay.scrollTop = 0;
      if (window.Companion) window.Companion.renderIcons();

      const restartPart1 = () => {
        if (!this.taskScanSession) return;
        if (this.taskScanSession.transitionTimer) {
          clearTimeout(this.taskScanSession.transitionTimer);
          this.taskScanSession.transitionTimer = null;
        }
        if (this.taskScanSession.countdownInterval) {
          clearInterval(this.taskScanSession.countdownInterval);
          this.taskScanSession.countdownInterval = null;
        }
        if (this.taskScanSession.mode === 'batch') {
          this.resetCurrentBatchStudentSlot();
        } else {
          this.taskScanSession.part1Answers = {};
          this.taskScanSession.part1ThumbUrl = null;
          this.taskScanSession.part1MarkedCount = 0;
        }
        if (window.Companion) {
          window.Companion.vibrate(20);
          window.Companion.showToast('🗑️ 1. kısım silindi, yeniden okutma başlatılıyor...');
        }
        this.launchTaskScanPart(1);
      };

      const openPart2Btn = document.getElementById('btn-task-open-part2-now');
      if (openPart2Btn) {
        openPart2Btn.onclick = () => {
          if (!this.taskScanSession) return;
          this.launchTaskScanPart(2);
        };
      }
      const deletePart1Btn = document.getElementById('btn-task-delete-part1-overlay');
      if (deletePart1Btn) {
        deletePart1Btn.onclick = restartPart1;
      }
      const retryBtn = document.getElementById('btn-task-retry-part1');
      if (retryBtn) {
        retryBtn.onclick = restartPart1;
      }
      const cancelBtn = document.getElementById('btn-task-cancel-session');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          const isCamOpen = document.getElementById('companion-omr-camera-modal')?.style.display !== 'none';
          if (this.taskScanSession && this.taskScanSession.mode === 'batch' && Array.isArray(this.taskScanSession.batchItems) && this.taskScanSession.batchItems.length > 0) {
            if (isCamOpen) this.closeCamera(true);
            this.resetCurrentBatchStudentSlot();
            this.taskScanSession.stage = 'batch_ready';
            this.showTaskBatchStudentReadyOverlay(null);
          } else {
            this.clearTaskScanSession();
            if (isCamOpen) this.closeCamera();
          }
        };
      }

      sess.countdownInterval = setInterval(() => {
        remainSec--;
        const cdEl = document.getElementById('task-scan-countdown-text');
        const badgeEl = document.getElementById('task-scan-countdown-badge');
        const barEl = document.getElementById('task-scan-countdown-bar');
        if (badgeEl) badgeEl.textContent = remainSec > 0 ? String(remainSec) : '0';
        if (barEl) barEl.style.width = `${Math.max(0, (remainSec / totalWaitSec) * 100)}%`;
        if (cdEl) {
          if (remainSec > 0) {
            cdEl.textContent = `Kağıdın 2. kısmını hazırlayın • ${remainSec} saniye sonra kamera otomatik açılacak`;
          } else {
            cdEl.textContent = `📄 Şimdi 2. Bölümü Okutun! (Cepler 6–${sess.pocketsCount || 10})`;
          }
        }
      }, 1000);

      sess.transitionTimer = setTimeout(() => {
        if (!this.taskScanSession) return;
        this.launchTaskScanPart(2);
      }, 5000);
    },

    showTaskSingleReadyOverlay(item) {
      const overlay = this.ensureTaskScanOverlayElement();
      const sess = this.taskScanSession;
      if (!sess || !item) return;
      sess.stage = 'single_ready';

      const bothPartsHtml = item.totalParts === 2 ? `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div style="position: relative; background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px; padding: 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: 800; color: #93c5fd; margin-bottom: 6px; padding-right: 28px;">1. Kısım (Cepler 1–5)</div>
            <button type="button" id="btn-task-del-single-p1" title="1. Kısmı Sil ve Yeniden Okut" style="position: absolute; top: 6px; right: 6px; z-index: 5; width: 26px; height: 26px; border-radius: 999px; border: 1px solid rgba(248, 113, 113, 0.75); background: rgba(185, 28, 28, 0.9); color: #ffffff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">
              <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
            </button>
            ${item.part1ThumbUrl
              ? `<img src="${item.part1ThumbUrl}" alt="1. Kısım Optik" style="width: 100%; max-height: 36vh; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto;" />`
              : '<div style="padding: 20px; color: #94a3b8; font-size: 12px;">1. Kısım Hazır</div>'}
          </div>
          <div style="position: relative; background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px; padding: 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: 800; color: #6ee7b7; margin-bottom: 6px; padding-right: 28px;">2. Kısım (Cepler 6–${sess.pocketsCount || 10})</div>
            <button type="button" id="btn-task-del-single-p2" title="2. Kısmı Sil ve Yeniden Okut" style="position: absolute; top: 6px; right: 6px; z-index: 5; width: 26px; height: 26px; border-radius: 999px; border: 1px solid rgba(248, 113, 113, 0.75); background: rgba(185, 28, 28, 0.9); color: #ffffff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">
              <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
            </button>
            ${item.part2ThumbUrl
              ? `<img src="${item.part2ThumbUrl}" alt="2. Kısım Optik" style="width: 100%; max-height: 36vh; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto;" />`
              : '<div style="padding: 20px; color: #94a3b8; font-size: 12px;">2. Kısım Hazır</div>'}
          </div>
        </div>
      ` : `
        <div style="position: relative; background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px; padding: 8px; text-align: center;">
          <div style="font-size: 11px; font-weight: 800; color: #6ee7b7; margin-bottom: 6px; padding-right: 54px;">Taranan Optik Form</div>
          <button type="button" id="btn-task-del-single-p1" title="Optiği Sil ve Yeniden Okut" style="position: absolute; top: 8px; right: 8px; z-index: 5; display: inline-flex; align-items: center; gap: 4px; padding: 5px 9px; border-radius: 999px; border: 1px solid rgba(248, 113, 113, 0.8); background: rgba(185, 28, 28, 0.9); color: #ffffff; font-size: 11px; font-weight: 800; cursor: pointer;">
            <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
            <span>Sil</span>
          </button>
          ${item.part1ThumbUrl
            ? `<img src="${item.part1ThumbUrl}" alt="Taranan Optik" style="width: 100%; max-height: 44vh; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto;" />`
            : '<div style="padding: 24px; color: #94a3b8; font-size: 12px;">Optik Görseli Hazır</div>'}
        </div>
      `;

      overlay.innerHTML = `
        <div style="max-width: 560px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px;">
          <div style="background: rgba(16, 185, 129, 0.16); border: 1.5px solid #10b981; border-radius: 14px; padding: 12px 14px;">
            <div style="font-size: 11.5px; font-weight: 800; color: #6ee7b7; text-transform: uppercase;">
              ✅ Tarama Tamamlandı (${item.totalParts === 2 ? '2 / 2 Bölüm' : '1 / 1 Bölüm'})
            </div>
            <div style="font-size: 16px; font-weight: 900; color: #ffffff; margin-top: 2px;">
              ${this.escapeHtmlSafe(item.studentName)} <span style="font-size: 12px; font-weight: 700; color: #cbd5e1;">(No: ${this.escapeHtmlSafe(item.studentNo)})</span>
            </div>
            <div style="font-size: 12px; color: #d1fae5; margin-top: 2px;">${this.escapeHtmlSafe(item.taskDescription)} • Üst Sınır: +${item.maxPts} Puan</div>
          </div>

          ${bothPartsHtml}

          <button type="button" id="btn-task-start-single-eval" class="c-btn-primary" style="width: 100%; padding: 13px 16px; font-size: 14.5px; font-weight: 900; justify-content: center; background: linear-gradient(135deg, #059669, #10b981); box-shadow: 0 8px 20px rgba(16, 185, 129, 0.35);">
            ⚡ Optikleri Değerlendir
          </button>

          <div style="display: flex; gap: 8px;">
            <button type="button" id="btn-task-rescan-single" class="c-btn-secondary" style="flex: 1; justify-content: center;">🔄 Yeniden Tara</button>
            <button type="button" id="btn-task-cancel-single-ready" class="c-btn-secondary" style="flex: 0.7; justify-content: center; color: #fca5a5;">İptal</button>
          </div>
        </div>
      `;
      overlay.style.display = 'flex';
      overlay.scrollTop = 0;
      if (window.Companion) window.Companion.renderIcons();

      const evalBtn = document.getElementById('btn-task-start-single-eval');
      if (evalBtn) evalBtn.onclick = () => this.startSingleTaskEvaluation();

      const delP1Btn = document.getElementById('btn-task-del-single-p1');
      if (delP1Btn) {
        delP1Btn.onclick = () => {
          const useLive = !!(this.taskScanSession && this.taskScanSession.useLiveCamera);
          this.startTaskScanSession(item.taskId, useLive);
        };
      }

      const delP2Btn = document.getElementById('btn-task-del-single-p2');
      if (delP2Btn) {
        delP2Btn.onclick = () => {
          if (!this.taskScanSession) return;
          this.taskScanSession.part2Answers = {};
          this.taskScanSession.part2ThumbUrl = null;
          this.taskScanSession.pendingSingleItem = null;
          this.launchTaskScanPart(2);
        };
      }

      const rescanBtn = document.getElementById('btn-task-rescan-single');
      if (rescanBtn) {
        rescanBtn.onclick = () => {
          const useLive = !!(this.taskScanSession && this.taskScanSession.useLiveCamera);
          this.startTaskScanSession(item.taskId, useLive);
        };
      }

      const cancelBtn = document.getElementById('btn-task-cancel-single-ready');
      if (cancelBtn) cancelBtn.onclick = () => this.clearTaskScanSession();
    },

    showTaskBatchStudentReadyOverlay(lastItem = null) {
      const overlay = this.ensureTaskScanOverlayElement();
      const sess = this.taskScanSession;
      if (!sess) return;
      sess.stage = 'batch_ready';
      const items = Array.isArray(sess.batchItems) ? sess.batchItems : [];
      const shownItem = lastItem || (items.length > 0 ? items[items.length - 1] : null);

      const previewHtml = shownItem ? (shownItem.totalParts === 2 ? `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div style="background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 10px; padding: 6px; text-align: center;">
            <div style="font-size: 10.5px; font-weight: 800; color: #93c5fd; margin-bottom: 4px;">1. Yüz</div>
            ${shownItem.part1ThumbUrl
              ? `<img src="${shownItem.part1ThumbUrl}" alt="1. Yüz" style="width: 100%; max-height: 28vh; object-fit: contain; border-radius: 6px; display: block; margin: 0 auto;" />`
              : '<div style="padding: 16px; color: #94a3b8; font-size: 11px;">Hazır</div>'}
          </div>
          <div style="background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 10px; padding: 6px; text-align: center;">
            <div style="font-size: 10.5px; font-weight: 800; color: #6ee7b7; margin-bottom: 4px;">2. Yüz</div>
            ${shownItem.part2ThumbUrl
              ? `<img src="${shownItem.part2ThumbUrl}" alt="2. Yüz" style="width: 100%; max-height: 28vh; object-fit: contain; border-radius: 6px; display: block; margin: 0 auto;" />`
              : '<div style="padding: 16px; color: #94a3b8; font-size: 11px;">Hazır</div>'}
          </div>
        </div>
      ` : `
        <div style="background: #0f172a; border: 1px solid rgba(255,255,255,0.14); border-radius: 10px; padding: 6px; text-align: center;">
          ${shownItem.part1ThumbUrl
            ? `<img src="${shownItem.part1ThumbUrl}" alt="Taranan Optik" style="width: 100%; max-height: 30vh; object-fit: contain; border-radius: 6px; display: block; margin: 0 auto;" />`
            : '<div style="padding: 16px; color: #94a3b8; font-size: 11px;">Optik Hazır</div>'}
        </div>
      `) : '';

      overlay.innerHTML = `
        <div style="max-width: 560px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; padding-bottom: 18px;">
          <div style="background: rgba(16, 185, 129, 0.16); border: 1.5px solid #10b981; border-radius: 14px; padding: 12px 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
              <div style="font-size: 11.5px; font-weight: 800; color: #6ee7b7; text-transform: uppercase;">
                ${shownItem ? '✅ Öğrenci Formu Okundu' : '📋 Toplu Okuma Kuyruğu'}
              </div>
              <span style="font-size: 11px; font-weight: 900; background: #064e3b; color: #a7f3d0; border: 1px solid #34d399; padding: 2px 8px; border-radius: 999px;">
                ${items.length} Öğrenci Hazır
              </span>
            </div>
            ${shownItem ? `
              <div style="font-size: 16px; font-weight: 900; color: #ffffff; margin-top: 3px;">
                ${this.escapeHtmlSafe(shownItem.studentName)} <span style="font-size: 12px; font-weight: 700; color: #cbd5e1;">(No: ${this.escapeHtmlSafe(shownItem.studentNo)})</span>
              </div>
              <div style="font-size: 12px; color: #d1fae5; margin-top: 2px;">${this.escapeHtmlSafe(shownItem.taskDescription)} • ${shownItem.totalParts === 2 ? '2 Yüz Tamamlandı' : 'Tek Yüz Tamamlandı'}</div>
            ` : `
              <div style="font-size: 13px; color: #d1fae5; margin-top: 4px;">Yeni öğrenci okuyabilir veya okumayı sonlandırıp değerlendirmeyi başlatabilirsiniz.</div>
            `}
          </div>

          ${previewHtml}

          <div style="background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px 12px;">
            <div style="font-size: 11.5px; font-weight: 800; color: #cbd5e1; margin-bottom: 8px;">Okutulan Öğrenciler (${items.length})</div>
            <div style="display: flex; flex-direction: column; gap: 6px; max-height: 180px; overflow-y: auto;">
              ${items.map((it, idx) => `
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; background: rgba(30, 41, 59, 0.75); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 6px 10px;">
                  <div style="min-width: 0; font-size: 12.5px; font-weight: 700; color: #f8fafc; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    ${idx + 1}. ${this.escapeHtmlSafe(it.studentName)} <span style="font-size: 11px; color: #94a3b8;">(No: ${this.escapeHtmlSafe(it.studentNo)})</span>
                  </div>
                  <button type="button" onclick="window.CompanionOmr.removeTaskBatchItem('${this.escapeHtmlSafe(it.taskId)}')" title="Listeden Çıkar" style="border: none; background: rgba(239, 68, 68, 0.16); color: #fca5a5; border-radius: 6px; padding: 3px 7px; font-size: 11px; font-weight: 800; cursor: pointer;">✕</button>
                </div>
              `).join('')}
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 8px;">
            <button type="button" id="btn-task-batch-next-student" class="c-btn-primary" style="width: 100%; padding: 12px 16px; font-size: 14px; font-weight: 900; justify-content: center; background: linear-gradient(135deg, #4f46e5, #6366f1);">
              ➕ Yeni Öğrenci Oku
            </button>
            <button type="button" id="btn-task-batch-finish-eval" class="c-btn-primary" style="width: 100%; padding: 12px 16px; font-size: 14px; font-weight: 900; justify-content: center; background: linear-gradient(135deg, #059669, #10b981);" ${items.length === 0 ? 'disabled' : ''}>
              ⚡ Okumayı Sonlandır (${items.length} Öğrenci)
            </button>
            <button type="button" id="btn-task-batch-cancel" class="c-btn-secondary" style="width: 100%; justify-content: center; color: #fca5a5;">
              Oturumu İptal Et
            </button>
          </div>
        </div>
      `;
      overlay.style.display = 'flex';
      overlay.scrollTop = 0;

      const nextBtn = document.getElementById('btn-task-batch-next-student');
      if (nextBtn) nextBtn.onclick = () => this.continueTaskBatchNextStudent();

      const finishBtn = document.getElementById('btn-task-batch-finish-eval');
      if (finishBtn) finishBtn.onclick = () => this.startBatchTaskEvaluation();

      const cancelBtn = document.getElementById('btn-task-batch-cancel');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          if (items.length > 0 && !confirm(`Okutulan ${items.length} öğrencinin verisi değerlendirilmeden iptal edilecek. Emin misiniz?`)) {
            return;
          }
          this.clearTaskScanSession();
        };
      }
    },

    continueTaskBatchNextStudent() {
      const sess = this.taskScanSession;
      if (!sess) return;
      this.resetCurrentBatchStudentSlot();
      sess.stage = 'scanning';
      this.launchTaskScanPart(1);
    },

    removeTaskBatchItem(taskId) {
      const sess = this.taskScanSession;
      if (!sess || !Array.isArray(sess.batchItems)) return;
      sess.batchItems = sess.batchItems.filter(it => String(it.taskId) !== String(taskId));
      if (sess.batchItems.length === 0) {
        this.continueTaskBatchNextStudent();
        return;
      }
      this.showTaskBatchStudentReadyOverlay(null);
    },

    showTaskEvaluatingOverlay(titleText, subText, studentNames = []) {
      const overlay = this.ensureTaskScanOverlayElement();
      const namesPreview = Array.isArray(studentNames) && studentNames.length > 0
        ? studentNames.slice(0, 5).map(n => this.escapeHtmlSafe(n)).join(' • ') + (studentNames.length > 5 ? ` (+${studentNames.length - 5})` : '')
        : '';

      overlay.innerHTML = `
        <div style="max-width: 440px; width: 100%; margin: auto; background: rgba(15, 23, 42, 0.92); border: 1.5px solid rgba(16, 185, 129, 0.45); border-radius: 20px; padding: 28px 20px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.55);">
          <div style="position: relative; width: 84px; height: 84px; margin: 0 auto 18px; display: flex; align-items: center; justify-content: center;">
            <div style="position: absolute; inset: 0; border-radius: 50%; border: 3px solid rgba(16, 185, 129, 0.2); border-top-color: #10b981; border-right-color: #6366f1; animation: taskEvalSpin 1s linear infinite;"></div>
            <div style="width: 52px; height: 62px; border-radius: 8px; background: rgba(30, 41, 59, 0.95); border: 1.5px solid rgba(148, 163, 184, 0.4); position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: center; gap: 6px; padding: 8px; animation: taskEvalPulse 1.4s ease-in-out infinite;">
              <div style="height: 4px; width: 70%; border-radius: 99px; background: rgba(148, 163, 184, 0.45);"></div>
              <div style="height: 4px; width: 90%; border-radius: 99px; background: rgba(148, 163, 184, 0.35);"></div>
              <div style="height: 4px; width: 80%; border-radius: 99px; background: rgba(148, 163, 184, 0.35);"></div>
              <div style="position: absolute; left: 2px; right: 2px; top: 50%; height: 2.5px; background: #34d399; box-shadow: 0 0 8px #10b981; animation: taskEvalScanBar 1.1s ease-in-out infinite;"></div>
            </div>
          </div>

          <div style="font-size: 18px; font-weight: 900; color: #ffffff;">${this.escapeHtmlSafe(titleText || 'Değerlendirme yapılıyor...')}</div>
          <div style="font-size: 12.5px; color: #a7f3d0; margin-top: 6px;">${this.escapeHtmlSafe(subText || 'Cevap anahtarı ile eşleştiriliyor...')}</div>
          ${namesPreview ? `<div style="font-size: 11px; color: #94a3b8; margin-top: 8px;">${namesPreview}</div>` : ''}

          <div style="margin-top: 18px; height: 7px; border-radius: 99px; background: rgba(255,255,255,0.1); overflow: hidden;">
            <div id="task-eval-progress-fill" style="height: 100%; background: linear-gradient(90deg, #10b981, #6366f1); animation: taskEvalProgress 1.25s ease-out forwards;"></div>
          </div>
        </div>
      `;
      overlay.style.display = 'flex';
    },

    commitScannedTaskItemToState(item, data, tplMap) {
      if (!item || !data || !Array.isArray(data.tasks)) return null;
      const targetTask = data.tasks.find(t => t && String(t.id) === String(item.taskId));
      const tpl = tplMap.get(String(item.templateId));
      if (!targetTask || !tpl) return null;

      const evalRes = this.evaluateTaskAnswersLocal(tpl, item.combinedAnswers, item.maxPts);
      const todayIso = new Date().toISOString().slice(0, 10);

      targetTask.status = 'completed';
      targetTask.completedDate = todayIso;
      targetTask.initialPoints = item.maxPts;
      targetTask.points = evalRes.earnedPoints;
      targetTask.testResult = evalRes;
      targetTask.updatedAt = new Date().toISOString();
      targetTask.revertedAt = null;

      this.lastTaskThumbs[targetTask.id] = {
        part1: item.part1ThumbUrl || null,
        part2: item.part2ThumbUrl || null
      };

      return { task: targetTask, evalRes };
    },

    startSingleTaskEvaluation() {
      const sess = this.taskScanSession;
      const item = sess && sess.pendingSingleItem;
      if (!sess || !item) return;

      sess.stage = 'evaluating';
      this.showTaskEvaluatingOverlay('Değerlendirme yapılıyor...', `${item.studentName} optik formu analiz ediliyor...`);

      if (sess.evalTimer) clearTimeout(sess.evalTimer);
      sess.evalTimer = setTimeout(() => {
        if (!this.taskScanSession) return;
        const data = this.getData();
        const templates = Array.isArray(data.taskTestTemplates) ? data.taskTestTemplates : [];
        const tplMap = new Map(templates.filter(t => t && t.id).map(t => [String(t.id), t]));
        const committed = this.commitScannedTaskItemToState(item, data, tplMap);
        if (!committed) {
          this.clearTaskScanSession();
          if (window.Companion) window.Companion.showToast('⚠️ Değerlendirme sırasında görev verisi bulunamadı.');
          return;
        }
        this.saveData(data);

        playCelebrationChime();
        if (window.Companion) window.Companion.vibrate([40, 30, 50]);

        const overlay = document.getElementById('companion-task-scan-overlay');
        if (overlay) overlay.style.display = 'none';

        this.clearTaskScanSession();
        this.taskTestsFilter = 'completed';
        this.renderHub();
        this.openMobileTaskReportModal(item.taskId, { fromScanFlow: true });
      }, 1200);
    },

    startBatchTaskEvaluation() {
      const sess = this.taskScanSession;
      const items = sess && Array.isArray(sess.batchItems) ? sess.batchItems : [];
      if (!sess || items.length === 0) {
        if (window.Companion) window.Companion.showToast('⚠️ Değerlendirilecek okutulmuş öğrenci bulunmuyor.');
        return;
      }

      sess.stage = 'evaluating';
      this.showTaskEvaluatingOverlay(
        'Değerlendirme yapılıyor...',
        `${items.length} öğrencinin optik formları analiz ediliyor...`,
        items.map(i => i.studentName)
      );

      if (sess.evalTimer) clearTimeout(sess.evalTimer);
      sess.evalTimer = setTimeout(() => {
        if (!this.taskScanSession) return;
        const data = this.getData();
        const templates = Array.isArray(data.taskTestTemplates) ? data.taskTestTemplates : [];
        const tplMap = new Map(templates.filter(t => t && t.id).map(t => [String(t.id), t]));

        const evaluatedIds = [];
        items.forEach(item => {
          const committed = this.commitScannedTaskItemToState(item, data, tplMap);
          if (committed && committed.task) {
            evaluatedIds.push(String(committed.task.id));
          }
        });
        this.saveData(data);

        this.taskScanSession.evaluatedTaskIds = evaluatedIds;
        this.taskScanSession.stage = 'batch_results';

        playCelebrationChime();
        if (window.Companion) window.Companion.vibrate([40, 30, 50]);

        this.taskTestsFilter = 'completed';
        this.renderHub();
        this.showTaskBatchResultsOverlay();
      }, 1350);
    },

    showTaskBatchResultsOverlay() {
      const sess = this.taskScanSession;
      if (!sess) return;
      const taskIds = Array.isArray(sess.evaluatedTaskIds) ? sess.evaluatedTaskIds : [];
      const data = this.getData();
      const tasksMap = new Map((Array.isArray(data.tasks) ? data.tasks : []).filter(t => t && t.id).map(t => [String(t.id), t]));
      const stuMap = new Map((Array.isArray(data.students) ? data.students : []).filter(s => s && s.id).map(s => [String(s.id), s]));
      const tplMap = new Map((Array.isArray(data.taskTestTemplates) ? data.taskTestTemplates : []).filter(t => t && t.id).map(t => [String(t.id), t]));

      const rows = taskIds.map(id => {
        const task = tasksMap.get(String(id));
        if (!task || !task.testResult) return null;
        const stu = stuMap.get(String(task.studentId)) || {};
        const tpl = tplMap.get(String(task.templateId));
        const maxPts = task.initialPoints !== undefined ? task.initialPoints : (tpl?.maxPoints || task.points || 10);
        return { task, stu, tr: task.testResult, maxPts };
      }).filter(Boolean);

      const overlay = this.ensureTaskScanOverlayElement();
      sess.stage = 'batch_results';

      overlay.innerHTML = `
        <div style="max-width: 580px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; padding-bottom: 20px;">
          <div style="background: rgba(16, 185, 129, 0.16); border: 1.5px solid #10b981; border-radius: 14px; padding: 12px 14px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <div>
              <div style="font-size: 11.5px; font-weight: 800; color: #6ee7b7; text-transform: uppercase;">🎉 Toplu Değerlendirme Tamamlandı</div>
              <div style="font-size: 15.5px; font-weight: 900; color: #ffffff; margin-top: 2px;">${rows.length} Öğrenci Değerlendirildi</div>
              <div style="font-size: 11px; color: #d1fae5; margin-top: 2px;">Karnesini açmak için öğrenci adına dokunabilirsiniz.</div>
            </div>
            <button type="button" onclick="window.CompanionOmr.clearTaskScanSession()" class="c-icon-btn" title="Kapat">
              <i data-lucide="x" style="width: 18px; height: 18px;"></i>
            </button>
          </div>

          <div style="display: flex; flex-direction: column; gap: 9px;">
            ${rows.map(({ task, stu, tr, maxPts }) => {
              const stuName = `${stu.name || ''} ${stu.surname || ''}`.trim() || 'Öğrenci';
              const curPts = parseInt(task.points, 10) || 0;
              return `
                <div style="background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 11px 12px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <button type="button" onclick="window.CompanionOmr.openMobileTaskReportModal('${this.escapeHtmlSafe(task.id)}', { fromBatchOverlay: true })" style="border: none; background: transparent; padding: 0; text-align: left; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; min-width: 0;">
                      <span style="font-size: 14px; font-weight: 900; color: #f8fafc; text-decoration: underline; text-decoration-color: rgba(110, 231, 183, 0.55); text-underline-offset: 3px;">${this.escapeHtmlSafe(stuName)}</span>
                      <span style="font-size: 11px; color: #94a3b8;">(No: ${this.escapeHtmlSafe(stu.number || '-')})</span>
                      <span style="font-size: 10.5px; font-weight: 800; color: #93c5fd;">Karne ›</span>
                    </button>
                    <div style="font-size: 12px; white-space: nowrap;">
                      <strong style="color:#34d399;">${tr.correct}D</strong> • <strong style="color:#f87171;">${tr.wrong}Y</strong> • <span style="color:#94a3b8;">${tr.blank}B</span>
                      <strong style="color:#a5b4fc; margin-left: 4px;">(%${tr.successPercent})</strong>
                    </div>
                  </div>

                  <div style="margin-top: 9px; padding-top: 8px; border-top: 1px dashed rgba(148,163,184,0.22); display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <span style="font-size: 11px; color: #cbd5e1; font-weight: 700;">Oransal Görev Puanı (Üst Sınır: ${maxPts})</span>
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <button type="button" onclick="window.CompanionOmr.adjustMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', -1)" style="width: 30px; height: 30px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.22); background: rgba(30, 41, 59, 0.9); color: #ffffff; font-size: 16px; font-weight: 900; cursor: pointer;">-</button>
                      <input type="number" id="batch-task-pts-${this.escapeHtmlSafe(task.id)}" min="0" step="1" value="${curPts}" oninput="window.CompanionOmr.setMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', this.value, { skipRerender: true })" onchange="window.CompanionOmr.setMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', this.value)" style="width: 58px; height: 30px; border-radius: 8px; border: 1.5px solid #10b981; background: rgba(15, 23, 42, 0.95); color: #6ee7b7; text-align: center; font-size: 14px; font-weight: 900;" />
                      <button type="button" onclick="window.CompanionOmr.adjustMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', 1)" style="width: 30px; height: 30px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.22); background: rgba(30, 41, 59, 0.9); color: #ffffff; font-size: 16px; font-weight: 900; cursor: pointer;">+</button>
                      <span style="font-size: 11.5px; color: #94a3b8; font-weight: 700;">/ ${maxPts}</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 4px;">
            <button type="button" onclick="window.CompanionOmr.sendBatchTaskTestResultsToDesktop()" class="c-btn-primary" style="width: 100%; padding: 13px 16px; font-size: 14px; font-weight: 900; justify-content: center; background: linear-gradient(135deg, #059669, #10b981); box-shadow: 0 8px 20px rgba(16, 185, 129, 0.35);">
              🚀 Değerlendirmeyi Masaüstü Bilgisayara Gönder (${rows.length})
            </button>
            <button type="button" onclick="window.CompanionOmr.clearTaskScanSession()" class="c-btn-secondary" style="width: 100%; justify-content: center;">
              Kapat
            </button>
          </div>
        </div>
      `;
      overlay.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    extractHalfAnswersToGlobal(card, virtualExam, globalOffset, targetMap) {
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
    },

    buildVirtualTaskHalfExam(tpl, pocketsSlice, globalOffset) {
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
    },

    async processTaskTestImageCanvas(canvas, bounds = null, liveQr = null, liveAruco = null, isBatchScan = false) {
      if (!window.OmrEngine || typeof window.OmrEngine.scanDocumentPage !== 'function') {
        this.isProcessingFrame = false;
        return null;
      }

      // Bounds verilmişse (Canlı vizör) ilgili A5 alanını kırp; Belge Tarayıcı zaten tek A5 görsel verir.
      let workCanvas = canvas;
      if (bounds && typeof bounds.minX === 'number') {
        const bw = Math.max(1, bounds.maxX - bounds.minX);
        const bh = Math.max(1, bounds.maxY - bounds.minY);
        const c = document.createElement('canvas');
        c.width = bw;
        c.height = bh;
        c.getContext('2d').drawImage(canvas, bounds.minX, bounds.minY, bw, bh, 0, 0, bw, bh);
        workCanvas = c;
      } else if (typeof this.isolateA5FormCanvas === 'function') {
        const isolated = this.isolateA5FormCanvas(canvas, 2);
        if (isolated && isolated.canvas && isolated.canvas !== canvas) {
          workCanvas = isolated.canvas;
        }
      }

      const data = this.getData();
      const allStudents = Array.isArray(data.students) ? data.students : [];
      const activeRoster = this.getActiveStudents();
      const roster = activeRoster.length > 0 ? activeRoster : allStudents;
      const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
      const templates = Array.isArray(data.taskTestTemplates) ? data.taskTestTemplates : [];
      const tplMap = new Map(templates.filter(t => t && t.id).map(t => [String(t.id), t]));

      if (!this.taskScanSession) {
        this.taskScanSession = {
          mode: this.activeTaskScanId ? 'single' : 'batch',
          stage: 'scanning',
          taskId: this.activeTaskScanId || null,
          studentId: null,
          studentName: '',
          studentNo: '',
          templateId: null,
          taskDescription: '',
          totalParts: null,
          pocketsCount: 0,
          currentPart: 1,
          useLiveCamera: !!bounds,
          part1Answers: {},
          part1ThumbUrl: null,
          part1MarkedCount: 0,
          part1TotalQ: 0,
          part2Answers: {},
          part2ThumbUrl: null,
          pendingSingleItem: null,
          batchItems: [],
          evaluatedTaskIds: [],
          transitionTimer: null,
          countdownInterval: null,
          evalTimer: null
        };
      }
      const sess = this.taskScanSession;
      const effectiveTargetTaskId = sess.taskId || this.activeTaskScanId || null;

      // 1. Hedef görev seçili mi kontrol et, değilse ArUco'dan öğrenciyi tanı ve aktif test görevini bul
      let targetTask = effectiveTargetTaskId
        ? allTasks.find(t => t && String(t.id) === String(effectiveTargetTaskId) && t.taskType === 'test')
        : null;

      let detectedStudent = null;
      if (!targetTask) {
        const probeExam = {
          id: 'probe_task_mobile',
          examName: 'Görev',
          choicesCount: 4,
          perPage: 2,
          isMultiSubject: true,
          subjects: [{ id: 'sub_0', name: 'Ders', questionCount: 5 }],
          totalQuestions: 5,
          answerKey: {}
        };
        const probeRes = await window.OmrEngine.scanDocumentPage(workCanvas, probeExam, roster, {
          isDoubleForm: false,
          perPage: 2,
          sensitivity: this.currentSensitivity,
          isMobileCamera: true,
          liveDetectedQr: liveQr,
          liveAruco: liveAruco
        });
        const pCard = probeRes && probeRes.success && Array.isArray(probeRes.cards) ? probeRes.cards[0] : null;
        if (pCard) {
          detectedStudent = pCard.matched || null;
          if (!detectedStudent && (pCard.arucoStudentNumber || pCard.rawStudentNo)) {
            const rawNo = String(pCard.arucoStudentNumber || pCard.rawStudentNo).trim();
            const rawInt = parseInt(rawNo, 10);
            if (rawNo && rawNo !== '-' && rawNo !== '0') {
              detectedStudent = allStudents.find(s => s && (String(s.number || '').trim() === rawNo || (rawInt > 0 && parseInt(s.number, 10) === rawInt))) || null;
            }
          }
        }

        if (!detectedStudent) {
          if (workCanvas !== canvas) { workCanvas.width = 0; workCanvas.height = 0; }
          if (!isBatchScan && window.Companion) {
            playNoticeBeep();
            window.Companion.showToast('⚠️ Öğrenci ArUco kimlik kodu okunamadı.');
          }
          this.isProcessingFrame = false;
          this.scanCooldownUntil = Date.now() + 1200;
          if (!isBatchScan && !sess.useLiveCamera) {
            this.showTaskScanRetryOverlay('Öğrenci Kimliği Okunamadı', 'ArUco kimlik kodu algılanamadı. Formu düz tutup tekrar tarayın.', sess.currentPart || 1);
          }
          return null;
        }

        const stuTestTasks = allTasks.filter(t => t && t.taskType === 'test' && String(t.studentId) === String(detectedStudent.id));
        const activeStuTasks = stuTestTasks.filter(t => t.status !== 'completed');
        const batchQueuedIds = new Set((sess.batchItems || []).map(it => String(it.taskId)));
        const unqueuedActive = activeStuTasks.filter(t => !batchQueuedIds.has(String(t.id)));
        targetTask = unqueuedActive[0] || activeStuTasks[0] || stuTestTasks[0] || null;

        if (!targetTask) {
          if (workCanvas !== canvas) { workCanvas.width = 0; workCanvas.height = 0; }
          if (!isBatchScan && window.Companion) {
            playNoticeBeep();
            window.Companion.showToast(`⚠️ ${detectedStudent.name} ${detectedStudent.surname} adına tanımlı test görevi yok.`);
          }
          this.isProcessingFrame = false;
          this.scanCooldownUntil = Date.now() + 1500;
          if (!isBatchScan && !sess.useLiveCamera) {
            this.showTaskScanRetryOverlay('Test Görevi Bulunamadı', `${detectedStudent.name} ${detectedStudent.surname} adına tanımlı test görevi yok.`, 1);
          }
          return null;
        }

        sess.taskId = targetTask.id;
        this.activeTaskScanId = targetTask.id;
      } else {
        detectedStudent = allStudents.find(s => s && String(s.id) === String(targetTask.studentId)) || null;
      }

      const tpl = tplMap.get(String(targetTask.templateId));
      if (!tpl) {
        if (workCanvas !== canvas) { workCanvas.width = 0; workCanvas.height = 0; }
        if (!isBatchScan && window.Companion) window.Companion.showToast('⚠️ Görev cevap anahtarı şablonu bulunamadı.');
        this.isProcessingFrame = false;
        if (!isBatchScan && !sess.useLiveCamera) {
          this.showTaskScanRetryOverlay('Cevap Anahtarı Eksik', 'Görev cevap anahtarı şablonu bulunamadı.', 1);
        }
        return null;
      }

      const allPockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
        ? tpl.subjects
        : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 15 }];
      const topPockets = allPockets.slice(0, 5);
      const bottomPockets = allPockets.slice(5, 10);
      const totalParts = bottomPockets.length > 0 ? 2 : 1;
      const topTotalQ = topPockets.reduce((s, p) => s + Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)), 0);

      sess.totalParts = totalParts;
      sess.pocketsCount = allPockets.length;
      sess.templateId = tpl.id;
      sess.taskDescription = targetTask.description;
      sess.part1TotalQ = topTotalQ;
      sess.studentId = detectedStudent ? String(detectedStudent.id) : String(targetTask.studentId);
      sess.studentName = detectedStudent ? `${detectedStudent.name} ${detectedStudent.surname || ''}`.trim() : 'Öğrenci';
      sess.studentNo = detectedStudent ? (detectedStudent.number || '-') : '-';

      const currentPart = (totalParts === 2 && sess.currentPart === 2) ? 2 : 1;
      const pocketsSlice = currentPart === 2 ? bottomPockets : topPockets;
      const globalOffset = currentPart === 2 ? topTotalQ : 0;

      // 2. Mevcut hatasız A5 OMR motoruyla tek A5 kartı tara
      const virtualExam = this.buildVirtualTaskHalfExam(tpl, pocketsSlice, globalOffset);
      const scanRes = await window.OmrEngine.scanDocumentPage(workCanvas, virtualExam, roster, {
        isDoubleForm: false,
        perPage: 2,
        sensitivity: this.currentSensitivity,
        isMobileCamera: true,
        liveDetectedQr: liveQr,
        liveAruco: liveAruco
      });
      if (workCanvas !== canvas) { workCanvas.width = 0; workCanvas.height = 0; }

      const card = scanRes && scanRes.success && Array.isArray(scanRes.cards) ? scanRes.cards[0] : null;
      if (!card) {
        if (!isBatchScan && window.Companion) {
          playNoticeBeep();
          window.Companion.showToast(`${currentPart}. bölüm optik form köşe referansları algılanamadı.`);
        }
        this.isProcessingFrame = false;
        this.scanCooldownUntil = Date.now() + 1200;
        if (!isBatchScan && !sess.useLiveCamera) {
          this.showTaskScanRetryOverlay(`${currentPart}. Bölüm Algılanamadı`, 'Optik form köşe referansları net algılanamadı. Lütfen tekrar tarayın.', currentPart);
        }
        return null;
      }

      // Belirli bir öğrencinin kartından okutuluyorsa ArUco kimlik uyuşmazlığını engelle
      if (effectiveTargetTaskId && card.matched && detectedStudent && String(card.matched.id) !== String(detectedStudent.id)) {
        if (!isBatchScan && window.Companion) {
          playNoticeBeep();
          window.Companion.showToast(`⚠️ Bu form ${card.matched.name} ${card.matched.surname} adına ait! Beklenen: ${detectedStudent.name}`);
        }
        this.isProcessingFrame = false;
        this.scanCooldownUntil = Date.now() + 1800;
        if (!isBatchScan && !sess.useLiveCamera) {
          this.showTaskScanRetryOverlay('Farklı Öğrenci Formu', `Bu form ${card.matched.name} ${card.matched.surname} adına ait. Beklenen: ${detectedStudent.name}`, currentPart);
        }
        return null;
      }

      // 3. Çoklu ders cevap anahtarlarını (sub_X_Q) doğru global soru numarasına aktar
      const partAnswers = {};
      const markedCount = this.extractHalfAnswersToGlobal(card, virtualExam, globalOffset, partAnswers);

      // 4A. 2 A5 parçalı testin henüz 1. bölümü okunduysa: değerlendirmeye geçme, taranan optiği 2 sn göster ve 2. bölümü aç!
      if (totalParts === 2 && currentPart === 1) {
        sess.part1Answers = partAnswers;
        sess.part1ThumbUrl = card.thumbUrl || null;
        sess.part1MarkedCount = markedCount;

        playSuccessBeep();
        if (window.Companion) window.Companion.vibrate([40, 30, 40]);

        this.isProcessingFrame = true;
        this.showTaskPartPreviewOverlay(sess, card.thumbUrl, markedCount, topTotalQ);
        return null;
      }

      // 4B. Tek A5 (totalParts === 1) veya 2. Bölüm tamamlandıysa:
      // Tekil modda: taranan kağıtları göster ve "Değerlendirmeye Başla" adımına geç.
      // Toplu (Akıllı Tara) modda: öğrenciyi kuyruğa ekle ve "Yeni Öğrenci Oku / Okumayı Sonlandır" adımına geç.
      const combinedAnswers = totalParts === 2
        ? { ...(sess.part1Answers || {}), ...partAnswers }
        : partAnswers;

      const maxPts = targetTask.initialPoints !== undefined ? targetTask.initialPoints : (tpl.maxPoints || targetTask.points || 10);
      const stuName = detectedStudent ? `${detectedStudent.name} ${detectedStudent.surname || ''}`.trim() : (card.studentName || 'Öğrenci');
      const stuNo = detectedStudent ? (detectedStudent.number || '-') : (card.studentNo || '-');
      const stuId = detectedStudent ? String(detectedStudent.id) : String(targetTask.studentId);

      const scannedItem = {
        taskId: targetTask.id,
        templateId: tpl.id,
        studentId: stuId,
        studentName: stuName,
        studentNo: stuNo,
        taskDescription: targetTask.description,
        maxPts,
        totalParts,
        combinedAnswers,
        part1ThumbUrl: (totalParts === 2 && sess.part1ThumbUrl) ? sess.part1ThumbUrl : (card.thumbUrl || null),
        part2ThumbUrl: totalParts === 2 ? (card.thumbUrl || null) : null
      };

      playSuccessBeep();
      if (window.Companion) window.Companion.vibrate([40, 30, 50]);

      const cameraModal = document.getElementById('companion-omr-camera-modal');
      const isCameraOpen = cameraModal && cameraModal.style.display !== 'none';
      if (isCameraOpen) {
        this.closeCamera(true);
      }
      this.isProcessingFrame = false;

      if (sess.mode === 'batch') {
        if (!Array.isArray(sess.batchItems)) sess.batchItems = [];
        const existingIdx = sess.batchItems.findIndex(it => String(it.taskId) === String(scannedItem.taskId));
        if (existingIdx >= 0) {
          sess.batchItems[existingIdx] = scannedItem;
        } else {
          sess.batchItems.push(scannedItem);
        }
        this.resetCurrentBatchStudentSlot();
        this.showTaskBatchStudentReadyOverlay(scannedItem);
        return null;
      }

      sess.pendingSingleItem = scannedItem;
      this.showTaskSingleReadyOverlay(scannedItem);
      return null;
    },

    async sendTaskTestResultsToDesktop() {
      const { completed, stuMap } = this.getSectionTaskTestsData();
      const validCompleted = completed.filter(t => t && t.testResult && t.testResult.answers);

      if (validCompleted.length === 0) {
        if (window.Companion) {
          window.Companion.vibrate([40, 40]);
          window.Companion.showToast('⚠️ Henüz okutulmuş görev testi sonucu bulunmuyor.');
        }
        return;
      }

      if (window.Companion) {
        window.Companion.showToast('🚀 Görev testi sonuçları masaüstüne aktarılıyor...');
      }

      const payloadList = validCompleted.map(t => {
        const stu = stuMap.get(String(t.studentId)) || {};
        return {
          taskId: t.id,
          templateId: t.templateId || null,
          studentId: t.studentId,
          studentNo: stu.number || '',
          studentName: `${stu.name || ''} ${stu.surname || ''}`.trim(),
          completedDate: t.completedDate || new Date().toISOString().slice(0, 10),
          earnedPoints: t.points,
          testResult: t.testResult
        };
      });

      if (window.CloudSync && typeof window.CloudSync.pushLiveTaskTestResults === 'function') {
        try {
          await window.CloudSync.pushLiveTaskTestResults(payloadList, 'terminal');
          playCelebrationChime();
          if (window.Companion) {
            window.Companion.vibrate([30, 40, 50]);
            window.Companion.showToast(`✅ ${payloadList.length} öğrencinin görev testi puanı masaüstüne aktarıldı!`, 'success');
          }
        } catch (err) {
          console.error('Görev testi gönderim hatası:', err);
          if (window.Companion) window.Companion.showToast('Aktarım sırasında hata oluştu.');
        }
      }
    },

    handleRemoteTaskTestResults(resultsList) {
      if (!Array.isArray(resultsList) || resultsList.length === 0) return;
      const data = this.getData();
      if (!Array.isArray(data.tasks)) return;
      let changed = false;
      resultsList.forEach(r => {
        if (!r || !r.taskId) return;
        const t = data.tasks.find(item => item && String(item.id) === String(r.taskId));
        if (t) {
          t.status = 'completed';
          t.completedDate = r.completedDate || new Date().toISOString().slice(0, 10);
          if (r.earnedPoints !== undefined) t.points = parseInt(r.earnedPoints, 10);
          if (r.testResult) t.testResult = r.testResult;
          t.updatedAt = new Date().toISOString();
          t.revertedAt = null;
          changed = true;
        }
      });
      if (changed) {
        this.saveData(data);
        if (this.omrSectionTab === 'task_tests') this.renderHub();
      }
    },

    deleteTaskTestResult(taskId) {
      const data = this.getData();
      if (!Array.isArray(data.tasks)) return;
      const task = data.tasks.find(t => t && String(t.id) === String(taskId));
      if (!task || task.taskType !== 'test' || task.status !== 'completed') return;

      const stu = (data.students || []).find(s => s && String(s.id) === String(task.studentId));
      const tpl = (data.taskTestTemplates || []).find(item => item && String(item.id) === String(task.templateId));
      const stuLabel = stu ? `${stu.name || ''} ${stu.surname || ''}`.trim() : 'Öğrenci';

      if (!confirm(`"${stuLabel}" öğrencisinin okunan görev testi optiğini silip Bekleyenler sekmesine göndermek istediğinize emin misiniz?`)) {
        return;
      }

      const nowIso = new Date().toISOString();
      const restoredPts = (task.initialPoints !== undefined && task.initialPoints !== null)
        ? task.initialPoints
        : (tpl && tpl.maxPoints !== undefined ? tpl.maxPoints : task.points);

      task.status = 'active';
      task.completedDate = null;
      task.performanceId = null;
      task.testResult = null;
      if (restoredPts !== undefined && restoredPts !== null) {
        task.points = restoredPts;
      }
      task.updatedAt = nowIso;
      task.revertedAt = nowIso;

      if (this.lastTaskThumbs && this.lastTaskThumbs[task.id]) {
        delete this.lastTaskThumbs[task.id];
      }

      this.saveData(data);
      this.closeMobileTaskReportModal();
      this.renderHub();

      if (window.Companion) {
        window.Companion.vibrate([25, 30]);
        window.Companion.showToast(`↩️ ${stuLabel} optiği silindi ve Bekleyenler sekmesine gönderildi.`);
      }

      if (window.CloudSync && typeof window.CloudSync.pushLiveTaskTestReset === 'function') {
        window.CloudSync.pushLiveTaskTestReset([{
          taskId: task.id,
          templateId: task.templateId || null,
          studentId: task.studentId,
          studentNo: stu ? (stu.number || '') : '',
          studentName: stuLabel
        }], 'terminal').catch(() => {});
      }
    },

    clearAllTaskTestResults() {
      const { data, completed, tplMap, stuMap } = this.getSectionTaskTestsData();
      if (!completed || completed.length === 0) return;

      if (!confirm(`Okutulanlar sekmesindeki ${completed.length} öğrencinin görev testi optiğini silip tümünü Bekleyenler sekmesine göndermek istediğinize emin misiniz?`)) {
        return;
      }

      const nowIso = new Date().toISOString();
      const resetPayloadList = [];

      completed.forEach(task => {
        if (!task) return;
        const tpl = tplMap.get(String(task.templateId));
        const stu = stuMap.get(String(task.studentId));
        const stuLabel = stu ? `${stu.name || ''} ${stu.surname || ''}`.trim() : 'Öğrenci';
        const restoredPts = (task.initialPoints !== undefined && task.initialPoints !== null)
          ? task.initialPoints
          : (tpl && tpl.maxPoints !== undefined ? tpl.maxPoints : task.points);

        task.status = 'active';
        task.completedDate = null;
        task.performanceId = null;
        task.testResult = null;
        if (restoredPts !== undefined && restoredPts !== null) {
          task.points = restoredPts;
        }
        task.updatedAt = nowIso;
        task.revertedAt = nowIso;

        if (this.lastTaskThumbs && this.lastTaskThumbs[task.id]) {
          delete this.lastTaskThumbs[task.id];
        }

        resetPayloadList.push({
          taskId: task.id,
          templateId: task.templateId || null,
          studentId: task.studentId,
          studentNo: stu ? (stu.number || '') : '',
          studentName: stuLabel
        });
      });

      this.saveData(data);
      this.closeMobileTaskReportModal();
      this.taskTestsFilter = 'pending';
      this.renderHub();

      if (window.Companion) {
        window.Companion.vibrate([30, 35]);
        window.Companion.showToast(`↩️ ${resetPayloadList.length} öğrencinin optiği silindi ve Bekleyenler sekmesine gönderildi.`);
      }

      if (window.CloudSync && typeof window.CloudSync.pushLiveTaskTestReset === 'function' && resetPayloadList.length > 0) {
        window.CloudSync.pushLiveTaskTestReset(resetPayloadList, 'terminal').catch(() => {});
      }
    },

    handleRemoteTaskTestReset(tasksList) {
      if (!Array.isArray(tasksList) || tasksList.length === 0) return;
      const data = this.getData();
      if (!Array.isArray(data.tasks)) return;

      const tplMap = new Map((Array.isArray(data.taskTestTemplates) ? data.taskTestTemplates : []).filter(t => t && t.id).map(t => [String(t.id), t]));
      const nowIso = new Date().toISOString();
      let changed = false;
      let closeActiveModal = false;

      tasksList.forEach(r => {
        if (!r || !r.taskId) return;
        let t = data.tasks.find(item => item && String(item.id) === String(r.taskId));
        if (!t && r.templateId && r.studentId) {
          t = data.tasks.find(item =>
            item && String(item.templateId) === String(r.templateId) && String(item.studentId) === String(r.studentId)
          );
        }
        if (t && t.taskType === 'test') {
          const tpl = tplMap.get(String(t.templateId));
          const restoredPts = (t.initialPoints !== undefined && t.initialPoints !== null)
            ? t.initialPoints
            : (tpl && tpl.maxPoints !== undefined ? tpl.maxPoints : t.points);

          t.status = 'active';
          t.completedDate = null;
          t.performanceId = null;
          t.testResult = null;
          if (restoredPts !== undefined && restoredPts !== null) {
            t.points = restoredPts;
          }
          t.updatedAt = nowIso;
          t.revertedAt = nowIso;

          if (this.lastTaskThumbs && this.lastTaskThumbs[t.id]) {
            delete this.lastTaskThumbs[t.id];
          }
          if (this.activeMobileReportTaskId && String(this.activeMobileReportTaskId) === String(t.id)) {
            closeActiveModal = true;
          }
          changed = true;
        }
      });

      if (changed) {
        this.saveData(data);
        if (closeActiveModal) this.closeMobileTaskReportModal();
        if (this.omrSectionTab === 'task_tests') this.renderHub();
      }
    },

    printMobileTaskOpticalForm(taskId) {
      const { testTasks, tplMap, stuMap, allStudents } = this.getSectionTaskTestsData();
      const task = testTasks.find(t => String(t.id) === String(taskId));
      const tpl = task ? tplMap.get(String(task.templateId)) : null;
      const stu = task ? stuMap.get(String(task.studentId)) : null;
      if (!task || !tpl || !stu) {
        if (window.Companion) window.Companion.showToast('Form verisi bulunamadı.');
        return;
      }

      const sorted = [...allStudents].sort((a, b) => `${a.name || ''} ${a.surname || ''}`.localeCompare(`${b.name || ''} ${b.surname || ''}`, 'tr'));
      const canonicalIdx = sorted.findIndex(s => String(s.id) === String(stu.id)) + 1;
      const fullName = `${stu.name || ''} ${stu.surname || ''}`.trim();
      const letters = ['A', 'B', 'C', 'D', 'E'].slice(0, tpl.choicesCount || 4);
      const allPockets = Array.isArray(tpl.subjects) && tpl.subjects.length > 0
        ? tpl.subjects
        : [{ id: 'sub_0', name: tpl.title || 'Görev Testi', questionCount: tpl.totalQuestions || 20 }];

      const topPockets = allPockets.slice(0, 5);
      const bottomPockets = allPockets.slice(5, 10);

      const topCard = this.generateSingleOpticalCardHTML({
        examName: `[GÖREV${bottomPockets.length > 0 ? ' 1/2' : ''}] ${tpl.title || task.description}`,
        studentName: fullName,
        studentNo: stu.number || '',
        studentId: stu.id || '',
        studentIndex: canonicalIdx,
        examId: tpl.id,
        totalQuestions: topPockets.reduce((s, p) => s + Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)), 0),
        letters,
        perPage: 2,
        isMultiSubject: true,
        subjects: topPockets.map(p => ({ ...p, questionCount: Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)) }))
      });

      const bottomCard = bottomPockets.length > 0
        ? this.generateSingleOpticalCardHTML({
            examName: `[GÖREV 2/2] ${tpl.title || task.description}`,
            studentName: fullName,
            studentNo: stu.number || '',
            studentId: stu.id || '',
            studentIndex: canonicalIdx,
            examId: tpl.id,
            totalQuestions: bottomPockets.reduce((s, p) => s + Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)), 0),
            letters,
            perPage: 2,
            isMultiSubject: true,
            subjects: bottomPockets.map(p => ({ ...p, questionCount: Math.min(15, Math.max(1, parseInt(p.questionCount, 10) || 10)) }))
          })
        : `<div style="height: 128mm; max-height: 128mm; width: 100%; border: 1.2px dashed #94a3b8; border-radius: 6px; padding: 10px 14px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; color: #475569;"><div style="font-size: 12px; font-weight: 700;">📝 ÖĞRENCİ ÇÖZÜM &amp; GÖREV NOT ALANI (${this.escapeHtmlSafe(fullName)} • No: ${this.escapeHtmlSafe(stu.number || '-')})</div><div style="font-size: 10px; text-align: right;">Sınıf Asistanı • Görev Testi A5 Formu</div></div>`;

      const pageHtml = `<div class="omr-print-page omr-per-page-2">${topCard}${bottomCard}</div>`;
      const docHtml = this.buildMobileOpticalPrintDocument(pageHtml, `Gorev_Optik_${fullName}`);

      if (window.AndroidBridge && typeof window.AndroidBridge.printHtml === 'function') {
        window.AndroidBridge.printHtml(docHtml, `Gorev_Optik_${fullName}`);
        return;
      }
      const win = window.open('', '_blank');
      if (win) {
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        setTimeout(() => { win.focus(); win.print(); }, 250);
      }
    },

    buildMobileTaskReportData(taskId) {
      const data = this.getData();
      const task = (data.tasks || []).find(t => t && String(t.id) === String(taskId));
      if (!task || task.taskType !== 'test') return null;
      const tpl = (data.taskTestTemplates || []).find(item => item && String(item.id) === String(task.templateId));
      const stu = (data.students || []).find(s => s && String(s.id) === String(task.studentId));
      if (!tpl || !stu) return null;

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
        let pC = 0, pW = 0, pB = 0;
        const items = [];
        for (let lq = 1; lq <= qCount; lq++) {
          const marked = String(answers[globalQ] || '').trim().toUpperCase();
          const expected = String(key[globalQ] || '').trim().toUpperCase();
          let status = 'blank';
          if (!marked) { pB++; totalBlank++; }
          else if (expected && marked === expected) { pC++; totalCorrect++; status = 'correct'; }
          else { pW++; totalWrong++; status = 'wrong'; }
          items.push({ globalQ, localQ: lq, marked, expected, status });
          globalQ++;
        }
        return {
          index: idx + 1,
          name: p.name || `Bölüm ${idx + 1}`,
          questionCount: qCount,
          correct: pC,
          wrong: pW,
          blank: pB,
          percent: qCount > 0 ? Math.round((pC / qCount) * 100) : 0,
          items
        };
      });

      const totalQuestions = globalQ - 1;
      const successPercent = totalQuestions > 0 ? parseFloat(((totalCorrect / totalQuestions) * 100).toFixed(1)) : 0;
      return {
        data,
        task,
        tpl,
        stu,
        maxPts,
        earnedPoints: task.points || 0,
        totalQuestions,
        totalCorrect,
        totalWrong,
        totalBlank,
        successPercent,
        pocketAnalyses
      };
    },

    openMobileTaskReportModal(taskId, opts = null) {
      const rep = this.buildMobileTaskReportData(taskId);
      if (!rep) {
        if (window.Companion) window.Companion.showToast('Karne verisi bulunamadı.');
        return;
      }
      this.activeMobileReportTaskId = taskId;
      if (opts !== null) {
        this.activeMobileReportOptions = opts || {};
      }
      const reportOpts = this.activeMobileReportOptions || {};

      let modal = document.getElementById('companion-task-report-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'companion-task-report-modal';
        modal.style.cssText = 'position: fixed; inset: 0; z-index: 9900; background: rgba(2, 6, 23, 0.82); backdrop-filter: blur(6px); display: flex; flex-direction: column; justify-content: flex-end;';
        document.body.appendChild(modal);
      } else {
        modal.style.zIndex = '9900';
      }

      const { stu, task, maxPts, earnedPoints, totalQuestions, totalCorrect, totalWrong, totalBlank, successPercent, pocketAnalyses } = rep;

      modal.innerHTML = `
        <div style="background: #0f172a; color: #f8fafc; border-top-left-radius: 20px; border-top-right-radius: 20px; border-top: 1px solid rgba(255,255,255,0.14); max-height: 92vh; display: flex; flex-direction: column; overflow: hidden;">
          <!-- Başlık -->
          <div style="padding: 14px 16px; border-bottom: 1px solid rgba(255,255,255,0.1); display: flex; justify-content: space-between; align-items: center;">
            <div style="min-width: 0;">
              <div style="font-size: 11px; color: #6ee7b7; font-weight: 800; text-transform: uppercase;">GÖREV TESTİ SINAV KARNESİ</div>
              <div style="font-size: 16px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${this.escapeHtmlSafe(stu.name)} ${this.escapeHtmlSafe(stu.surname)} (No: ${this.escapeHtmlSafe(stu.number || '-')})
              </div>
            </div>
            <button type="button" class="c-icon-btn" onclick="window.CompanionOmr.closeMobileTaskReportModal()">
              <i data-lucide="x" style="width: 20px; height: 20px;"></i>
            </button>
          </div>

          <!-- İçerik -->
          <div style="padding: 14px 16px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 12px;">
            <!-- Puan & Başarı Yüzdesi Kartı -->
            <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 12px; padding: 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
              <div>
                <div style="font-size: 13px; font-weight: 800; color: #ffffff;">${this.escapeHtmlSafe(task.description)}</div>
                <div style="font-size: 11.5px; color: #a7f3d0; margin-top: 3px;">
                  ${totalQuestions} Soru: <strong>${totalCorrect}D</strong> • <strong>${totalWrong}Y</strong> • ${totalBlank}B → <strong>%${successPercent} Başarı</strong>
                </div>
              </div>
              <div style="background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(16, 185, 129, 0.35); padding: 6px 10px; border-radius: 10px; text-align: center; min-width: 64px;">
                <div id="mobile-task-report-score-badge" style="font-size: 15px; font-weight: 900; color: #34d399;">+${earnedPoints}/${maxPts}</div>
                <div style="font-size: 9px; color: #94a3b8; font-weight: 700;">GÖREV P.</div>
              </div>
            </div>

            <!-- Ders Cepleri Özeti -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              ${pocketAnalyses.map(pa => `
                <div style="background: rgba(30, 41, 59, 0.75); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 8px 10px;">
                  <div style="display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 800; margin-bottom: 4px;">
                    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${pa.index}. ${this.escapeHtmlSafe(pa.name)}</span>
                    <span style="color: #93c5fd;">%${pa.percent}</span>
                  </div>
                  <div style="height: 5px; background: rgba(255,255,255,0.1); border-radius: 99px; overflow: hidden; margin-bottom: 4px;">
                    <div style="height: 100%; width: ${pa.percent}%; background: ${pa.percent >= 75 ? '#10b981' : (pa.percent >= 50 ? '#f59e0b' : '#ef4444')};"></div>
                  </div>
                  <div style="font-size: 10.5px; color: #cbd5e1;">
                    <span style="color:#34d399; font-weight:700;">${pa.correct}D</span> • <span style="color:#f87171; font-weight:700;">${pa.wrong}Y</span> • ${pa.blank}B
                  </div>
                </div>
              `).join('')}
            </div>

            <!-- Soru Bazlı Doğru/Yanlış Çipleri -->
            <div style="font-size: 11px; color: #94a3b8;">💡 Şık kutusuna dokunarak işaretlenen şıkkı düzeltebilirsiniz:</div>
            ${pocketAnalyses.map(pa => `
              <div style="background: rgba(30, 41, 59, 0.55); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 10px;">
                <div style="font-size: 12px; font-weight: 800; color: #e2e8f0; margin-bottom: 6px;">${pa.index}. ${this.escapeHtmlSafe(pa.name)}</div>
                <div style="display: flex; flex-wrap: wrap; gap: 5px;">
                  ${pa.items.map(it => {
                    const bg = it.status === 'correct' ? 'rgba(16,185,129,0.2)' : (it.status === 'wrong' ? 'rgba(239,68,68,0.22)' : 'rgba(148,163,184,0.14)');
                    const brd = it.status === 'correct' ? '#10b981' : (it.status === 'wrong' ? '#ef4444' : 'rgba(255,255,255,0.15)');
                    const col = it.status === 'correct' ? '#6ee7b7' : (it.status === 'wrong' ? '#fca5a5' : '#cbd5e1');
                    const txt = it.status === 'correct'
                      ? `${it.localQ}.${it.marked}✓`
                      : (it.status === 'wrong' ? `${it.localQ}.${it.marked}✗(D:${it.expected})` : `${it.localQ}.-(D:${it.expected})`);
                    return `<button type="button" onclick="window.CompanionOmr.cycleMobileTaskQuestionAnswer('${this.escapeHtmlSafe(task.id)}', ${it.globalQ})" style="padding: 4px 7px; border-radius: 6px; border: 1px solid ${brd}; background: ${bg}; color: ${col}; font-size: 11px; font-weight: 800;">${this.escapeHtmlSafe(txt)}</button>`;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Alt Puan Düzenleme Kutusu & Masaüstüne Gönderme Aksiyonları -->
          <div style="padding: 12px 16px; border-top: 1px solid rgba(255,255,255,0.12); background: rgba(15, 23, 42, 0.98); display: flex; flex-direction: column; gap: 9px;">
            <div style="background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 12px; padding: 9px 11px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
              <div>
                <div style="font-size: 11.5px; font-weight: 800; color: #e2e8f0;">Oransal Görev Puanı</div>
                <div style="font-size: 10.5px; color: #94a3b8;">Üst Sınır: ${maxPts} Puan • %${successPercent} Başarı</div>
              </div>
              <div style="display: flex; align-items: center; gap: 6px;">
                <button type="button" onclick="window.CompanionOmr.adjustMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', -1)" style="width: 32px; height: 32px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.22); background: rgba(15, 23, 42, 0.9); color: #ffffff; font-size: 17px; font-weight: 900; cursor: pointer;">-</button>
                <input type="number" id="mobile-task-report-points-input" min="0" step="1" value="${earnedPoints}" oninput="window.CompanionOmr.setMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', this.value, { skipRerender: true })" onchange="window.CompanionOmr.setMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', this.value)" style="width: 62px; height: 32px; border-radius: 8px; border: 1.5px solid #10b981; background: rgba(2, 6, 23, 0.85); color: #6ee7b7; text-align: center; font-size: 15px; font-weight: 900;" />
                <button type="button" onclick="window.CompanionOmr.adjustMobileTaskPoints('${this.escapeHtmlSafe(task.id)}', 1)" style="width: 32px; height: 32px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.22); background: rgba(15, 23, 42, 0.9); color: #ffffff; font-size: 17px; font-weight: 900; cursor: pointer;">+</button>
                <span style="font-size: 11.5px; color: #94a3b8; font-weight: 700;">/ ${maxPts}</span>
              </div>
            </div>

            ${reportOpts.fromBatchOverlay ? `
              <button type="button" class="c-btn-primary" style="width: 100%; justify-content: center; gap: 6px; padding: 11px 14px; font-size: 13px; font-weight: 900; background: linear-gradient(135deg, #4f46e5, #6366f1);" onclick="window.CompanionOmr.closeMobileTaskReportModal()">
                ⬅️ Toplu Sonuç Listesine Dön
              </button>
            ` : `
              <button type="button" class="c-btn-primary" style="width: 100%; justify-content: center; gap: 6px; padding: 11px 14px; font-size: 13px; font-weight: 900; background: linear-gradient(135deg, #059669, #10b981); box-shadow: 0 6px 16px rgba(16, 185, 129, 0.3);" onclick="window.CompanionOmr.sendSingleTaskTestResultToDesktop('${this.escapeHtmlSafe(task.id)}')">
                <i data-lucide="cloud-upload" style="width: 16px; height: 16px;"></i>
                <span>Değerlendirmeyi Masaüstüne Gönder</span>
              </button>
            `}

            <div style="display: flex; gap: 6px;">
              <button type="button" class="c-btn-secondary" style="flex: 1; justify-content: center; gap: 5px; font-size: 11.5px; padding: 8px;" onclick="window.CompanionOmr.printMobileTaskReportCard('${this.escapeHtmlSafe(task.id)}')">
                <i data-lucide="printer" style="width: 14px; height: 14px;"></i>
                <span>Karne Yazdır</span>
              </button>
              <button type="button" class="c-btn-secondary" style="flex: 1; justify-content: center; gap: 5px; font-size: 11.5px; padding: 8px; color: #86efac; border-color: rgba(16, 185, 129, 0.35);" onclick="window.CompanionOmr.shareMobileTaskReportWhatsApp('${this.escapeHtmlSafe(task.id)}')">
                <i data-lucide="share-2" style="width: 14px; height: 14px;"></i>
                <span>Paylaş</span>
              </button>
              <button type="button" onclick="window.CompanionOmr.deleteTaskTestResult('${this.escapeHtmlSafe(task.id)}')" style="flex: 0.9; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 8px; border-radius: 10px; border: 1px solid rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.14); color: #fca5a5; font-size: 11.5px; font-weight: 800; cursor: pointer;">
                <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
                <span>Optiği Sil</span>
              </button>
            </div>
          </div>
        </div>
      `;

      modal.style.display = 'flex';
      if (window.Companion) window.Companion.renderIcons();
    },

    closeMobileTaskReportModal() {
      const modal = document.getElementById('companion-task-report-modal');
      if (modal) modal.style.display = 'none';
    },

    setMobileTaskPoints(taskId, rawVal, options = {}) {
      const parsed = parseInt(rawVal, 10);
      if (isNaN(parsed)) {
        if (options && options.skipRerender) return;
      }
      const data = this.getData();
      const task = (data.tasks || []).find(t => t && String(t.id) === String(taskId));
      if (!task) return;
      const tpl = (data.taskTestTemplates || []).find(item => item && String(item.id) === String(task.templateId));
      const maxPts = task.initialPoints !== undefined ? task.initialPoints : (tpl?.maxPoints || task.points || 10);
      const nextPts = isNaN(parsed) ? 0 : Math.max(0, parsed);

      task.points = nextPts;
      if (task.testResult) task.testResult.earnedPoints = nextPts;
      task.updatedAt = new Date().toISOString();
      this.saveData(data);

      const badge = document.getElementById('mobile-task-report-score-badge');
      if (badge && String(this.activeMobileReportTaskId) === String(taskId)) {
        badge.textContent = `+${nextPts}/${maxPts}`;
      }
      const batchInput = document.getElementById(`batch-task-pts-${taskId}`);
      if (batchInput && document.activeElement !== batchInput) {
        batchInput.value = String(nextPts);
      }
      const reportInput = document.getElementById('mobile-task-report-points-input');
      if (reportInput && document.activeElement !== reportInput) {
        reportInput.value = String(nextPts);
      }

      if (!options || !options.skipRerender) {
        const reportModal = document.getElementById('companion-task-report-modal');
        if (reportModal && reportModal.style.display !== 'none' && String(this.activeMobileReportTaskId) === String(taskId)) {
          this.openMobileTaskReportModal(taskId);
        }
        if (this.taskScanSession && this.taskScanSession.stage === 'batch_results') {
          this.showTaskBatchResultsOverlay();
        }
      }
      this.renderHub();
    },

    adjustMobileTaskPoints(taskId, delta) {
      const data = this.getData();
      const task = (data.tasks || []).find(t => t && String(t.id) === String(taskId));
      if (!task) return;
      const nextPts = Math.max(0, (parseInt(task.points, 10) || 0) + delta);
      this.setMobileTaskPoints(taskId, nextPts);
    },

    async sendSingleTaskTestResultToDesktop(taskId) {
      const inputEl = document.getElementById('mobile-task-report-points-input');
      if (inputEl && inputEl.value !== '') {
        this.setMobileTaskPoints(taskId, inputEl.value, { skipRerender: true });
      }

      const data = this.getData();
      const task = (data.tasks || []).find(t => t && String(t.id) === String(taskId));
      if (!task || !task.testResult || !task.testResult.answers) {
        if (window.Companion) window.Companion.showToast('⚠️ Gönderilecek değerlendirme sonucu bulunamadı.');
        return;
      }
      const stu = (data.students || []).find(s => s && String(s.id) === String(task.studentId)) || {};
      const stuName = `${stu.name || ''} ${stu.surname || ''}`.trim() || 'Öğrenci';
      const payload = {
        taskId: task.id,
        templateId: task.templateId || null,
        studentId: task.studentId,
        studentNo: stu.number || '',
        studentName: stuName,
        completedDate: task.completedDate || new Date().toISOString().slice(0, 10),
        earnedPoints: task.points,
        testResult: task.testResult
      };

      if (!window.CloudSync || !window.CloudSync.syncCode || typeof window.CloudSync.pushLiveTaskTestResults !== 'function') {
        this.closeMobileTaskReportModal();
        this.clearTaskScanSession();
        this.taskTestsFilter = 'completed';
        this.renderHub();
        if (window.Companion) {
          window.Companion.showToast('⚠️ Masaüstü eşleştirme kodu bağlı değil; sonuç cihazda kaydedildi.');
        }
        return;
      }

      try {
        if (window.Companion) window.Companion.showToast('🚀 Değerlendirme masaüstüne gönderiliyor...');
        await window.CloudSync.pushLiveTaskTestResults([payload], 'terminal');
        playCelebrationChime();
        if (window.Companion) {
          window.Companion.vibrate([30, 40, 50]);
          window.Companion.showToast(`✅ ${stuName} değerlendirmesi masaüstüne gönderildi (Teslim Edilenler)!`, 'success');
        }
        this.closeMobileTaskReportModal();
        this.clearTaskScanSession();
        this.taskTestsFilter = 'completed';
        this.renderHub();
      } catch (err) {
        console.error('Tekil görev testi gönderim hatası:', err);
        if (window.Companion) window.Companion.showToast('Aktarım sırasında hata oluştu.');
      }
    },

    async sendBatchTaskTestResultsToDesktop() {
      const sess = this.taskScanSession;
      const taskIds = sess && Array.isArray(sess.evaluatedTaskIds) ? sess.evaluatedTaskIds : [];
      taskIds.forEach(id => {
        const inputEl = document.getElementById(`batch-task-pts-${id}`);
        if (inputEl && inputEl.value !== '') {
          this.setMobileTaskPoints(id, inputEl.value, { skipRerender: true });
        }
      });

      const data = this.getData();
      const tasksMap = new Map((Array.isArray(data.tasks) ? data.tasks : []).filter(t => t && t.id).map(t => [String(t.id), t]));
      const stuMap = new Map((Array.isArray(data.students) ? data.students : []).filter(s => s && s.id).map(s => [String(s.id), s]));

      const payloadList = taskIds.map(id => {
        const t = tasksMap.get(String(id));
        if (!t || !t.testResult || !t.testResult.answers) return null;
        const stu = stuMap.get(String(t.studentId)) || {};
        return {
          taskId: t.id,
          templateId: t.templateId || null,
          studentId: t.studentId,
          studentNo: stu.number || '',
          studentName: `${stu.name || ''} ${stu.surname || ''}`.trim(),
          completedDate: t.completedDate || new Date().toISOString().slice(0, 10),
          earnedPoints: t.points,
          testResult: t.testResult
        };
      }).filter(Boolean);

      if (payloadList.length === 0) {
        if (window.Companion) window.Companion.showToast('⚠️ Gönderilecek öğrenci değerlendirmesi bulunmuyor.');
        return;
      }

      if (!window.CloudSync || !window.CloudSync.syncCode || typeof window.CloudSync.pushLiveTaskTestResults !== 'function') {
        this.clearTaskScanSession();
        this.taskTestsFilter = 'completed';
        this.renderHub();
        if (window.Companion) {
          window.Companion.showToast('⚠️ Masaüstü eşleştirme kodu bağlı değil; sonuçlar cihazda kaydedildi.');
        }
        return;
      }

      try {
        if (window.Companion) window.Companion.showToast(`🚀 ${payloadList.length} öğrencinin değerlendirmesi masaüstüne gönderiliyor...`);
        await window.CloudSync.pushLiveTaskTestResults(payloadList, 'terminal');
        playCelebrationChime();
        if (window.Companion) {
          window.Companion.vibrate([30, 40, 50]);
          window.Companion.showToast(`✅ ${payloadList.length} öğrencinin değerlendirmesi masaüstüne gönderildi (Teslim Edilenler)!`, 'success');
        }
        this.clearTaskScanSession();
        this.taskTestsFilter = 'completed';
        this.renderHub();
      } catch (err) {
        console.error('Toplu görev testi gönderim hatası:', err);
        if (window.Companion) window.Companion.showToast('Aktarım sırasında hata oluştu.');
      }
    },

    cycleMobileTaskQuestionAnswer(taskId, globalQ) {
      const rep = this.buildMobileTaskReportData(taskId);
      if (!rep) return;
      const { data, task, tpl, maxPts } = rep;
      const letters = ['', ...['A', 'B', 'C', 'D', 'E'].slice(0, tpl.choicesCount || 4)];
      if (!task.testResult) task.testResult = { answers: {} };
      if (!task.testResult.answers) task.testResult.answers = {};
      const cur = String(task.testResult.answers[globalQ] || '').toUpperCase();
      const next = letters[(letters.indexOf(cur) + 1) % letters.length];
      if (!next) delete task.testResult.answers[globalQ];
      else task.testResult.answers[globalQ] = next;

      const evalRes = this.evaluateTaskAnswersLocal(tpl, task.testResult.answers, maxPts);
      task.testResult = evalRes;
      task.points = evalRes.earnedPoints;
      task.updatedAt = new Date().toISOString();
      this.saveData(data);
      this.openMobileTaskReportModal(taskId);
      if (this.taskScanSession && this.taskScanSession.stage === 'batch_results') {
        this.showTaskBatchResultsOverlay();
      }
      this.renderHub();
    },

    shareMobileTaskReportWhatsApp(taskId) {
      const rep = this.buildMobileTaskReportData(taskId);
      if (!rep) return;
      const { stu, task, maxPts, earnedPoints, totalQuestions, totalCorrect, totalWrong, totalBlank, successPercent, pocketAnalyses } = rep;

      const lines = [
        `📊 *GÖREV TESTİ SINAV KARNESİ*`,
        `👤 *Öğrenci:* ${stu.name} ${stu.surname} (No: ${stu.number || '-'})`,
        `📝 *Görev:* ${task.description}`,
        `✅ *Sonuç:* ${totalQuestions} Soruda ${totalCorrect} Doğru, ${totalWrong} Yanlış, ${totalBlank} Boş (%${successPercent} Başarı)`,
        `🌟 *Kazanılan Görev Puanı:* +${earnedPoints} / ${maxPts} Puan`,
        ``
      ];

      pocketAnalyses.forEach(pa => {
        const wrongList = pa.items
          .filter(it => it.status !== 'correct')
          .map(it => it.status === 'wrong' ? `S${it.localQ}(${it.marked}→${it.expected})` : `S${it.localQ}(Boş→${it.expected})`)
          .join(', ');
        lines.push(`📚 *${pa.name}:* ${pa.correct}D ${pa.wrong}Y ${pa.blank}B (%${pa.percent})${wrongList ? `\n   🔍 Hatalı/Boş: ${wrongList}` : ''}`);
      });

      const text = lines.join('\n');
      if (navigator.share) {
        navigator.share({ title: `${stu.name} Görev Karnesi`, text }).catch(() => {});
        return;
      }
      const phone = String(stu.parentPhone || '').replace(/\D/g, '');
      const waPhone = phone.length === 10 ? '90' + phone : (phone.startsWith('0') && phone.length === 11 ? '9' + phone : phone);
      const url = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
    },

    printMobileTaskReportCard(taskId) {
      const rep = this.buildMobileTaskReportData(taskId);
      if (!rep) return;
      const { stu, task, maxPts, earnedPoints, totalQuestions, totalCorrect, totalWrong, totalBlank, successPercent, pocketAnalyses } = rep;
      const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Görev Karnesi</title>
      <style>
        @page { size: A4 portrait; margin: 8mm; }
        body { font-family: system-ui, sans-serif; color: #0f172a; margin: 0; padding: 0; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12px; }
        th, td { border: 1px solid #94a3b8; padding: 6px 8px; }
        th { background: #f1f5f9; }
      </style></head><body>
        <div style="border: 2px solid #0f172a; border-radius: 8px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center;">
          <div>
            <div style="font-size: 11px; font-weight: 800; color: #475569;">SINIF ASİSTANI • GÖREV TESTİ SINAV KARNESİ</div>
            <div style="font-size: 18px; font-weight: 900;">${this.escapeHtmlSafe(stu.name)} ${this.escapeHtmlSafe(stu.surname)} (No: ${this.escapeHtmlSafe(stu.number || '-')})</div>
            <div style="font-size: 13px; font-weight: 700;">${this.escapeHtmlSafe(task.description)}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 12px; font-weight: 800;">Başarı: %${successPercent}</div>
            <div style="font-size: 20px; font-weight: 900; color: #059669;">+${earnedPoints} / ${maxPts} Puan</div>
            <div style="font-size: 11px;">${totalQuestions}S: ${totalCorrect}D • ${totalWrong}Y • ${totalBlank}B</div>
          </div>
        </div>
        <table>
          <thead><tr><th style="text-align:left;">Ders / Bölüm</th><th>Soru</th><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Başarı %</th></tr></thead>
          <tbody>
            ${pocketAnalyses.map(pa => `<tr><td><strong>${pa.index}. ${this.escapeHtmlSafe(pa.name)}</strong></td><td align="center">${pa.questionCount}</td><td align="center">${pa.correct}</td><td align="center">${pa.wrong}</td><td align="center">${pa.blank}</td><td align="center"><strong>%${pa.percent}</strong></td></tr>`).join('')}
          </tbody>
        </table>
        ${pocketAnalyses.map(pa => `
          <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; margin-bottom: 8px;">
            <div style="font-size: 12px; font-weight: 800; margin-bottom: 5px;">${pa.index}. ${this.escapeHtmlSafe(pa.name)}</div>
            <div style="display: flex; flex-wrap: wrap; gap: 4px;">
              ${pa.items.map(it => `<span style="font-size: 10.5px; font-weight: 700; padding: 2px 5px; border-radius: 4px; border: 1px solid #cbd5e1; background: ${it.status === 'correct' ? '#dcfce7' : (it.status === 'wrong' ? '#fee2e2' : '#f8fafc')};">${it.localQ}:${it.marked || '-'}${it.status === 'correct' ? '✓' : `(${it.expected})`}</span>`).join('')}
            </div>
          </div>
        `).join('')}
      </body></html>`;

      if (window.AndroidBridge && typeof window.AndroidBridge.printHtml === 'function') {
        window.AndroidBridge.printHtml(html, `Gorev_Karnesi_${stu.name}`);
        return;
      }
      const win = window.open('', '_blank');
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        setTimeout(() => { win.focus(); win.print(); }, 250);
      }
    }
  };

  window.CompanionOmr = CompanionOmr;

  // Android Donanım Geri Tuşu Entegrasyonu (Geriye Dönük Uyumluluk Fallback)
  if (!window.handleAndroidBack) {
    window.handleAndroidBack = function() {
      const examPickerModal = document.getElementById('omr-quick-exam-picker-modal');
      if (examPickerModal && examPickerModal.style.display !== 'none') {
        CompanionOmr.closeExamPickerModal();
        return true;
      }

      const inspectModal = document.getElementById('companion-optical-inspect-modal');
      if (inspectModal && inspectModal.style.display !== 'none') {
        CompanionOmr.closeOpticalInspectModal();
        return true;
      }

      const pickerModal = document.getElementById('omr-student-picker-modal');
      if (pickerModal && pickerModal.style.display !== 'none') {
        CompanionOmr.closeStudentPickerModal();
        return true;
      }

      const printModal = document.getElementById('companion-optical-print-modal');
      if (printModal && printModal.style.display !== 'none') {
        CompanionOmr.closeMobileOpticalPrintModal();
        return true;
      }

      const wizardModal = document.getElementById('companion-exam-wizard-modal');
      if (wizardModal && wizardModal.style.display !== 'none') {
        CompanionOmr.closeCreateExamModal();
        return true;
      }

      const settingsModal = document.getElementById('companion-settings-modal');
      if (settingsModal && settingsModal.style.display !== 'none') {
        if (window.Companion && typeof window.Companion.closeSettingsModal === 'function') {
          window.Companion.closeSettingsModal();
        } else {
          settingsModal.style.display = 'none';
        }
        return true;
      }

      const taskReportModal = document.getElementById('companion-task-report-modal');
      if (taskReportModal && taskReportModal.style.display !== 'none') {
        CompanionOmr.closeMobileTaskReportModal();
        return true;
      }

      const taskScanOverlay = document.getElementById('companion-task-scan-overlay');
      if (taskScanOverlay && taskScanOverlay.style.display !== 'none') {
        CompanionOmr.clearTaskScanSession();
        return true;
      }

      const cameraModal = document.getElementById('companion-omr-camera-modal');
      if (cameraModal && cameraModal.style.display !== 'none') {
        CompanionOmr.closeCamera();
        return true;
      }

      if (CompanionOmr.viewState === 'detail') {
        CompanionOmr.backToExamsList();
        return true;
      }

      return false;
    };
  }

})(window);
