/**
 * Sınıf Asistanı — El Terminali: Raporlar & WhatsApp Sınıf Bülteni Modülü (companion-reports.js)
 * Öğretmenin tek dokunuşla "Günün Özeti" ve "Haftalık Sınıf Bülteni" oluşturup
 * WhatsApp sınıf gruplarında veya bireysel velilerle paylaşmasını sağlar.
 * 
 * KURAL: Haftalık bültende "Gelecek Hafta" bölümü yer almaz.
 */

(function(window) {
  'use strict';

  const STORAGE_KEY = 'sinif_asistani_data';

  const DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const MONTH_NAMES = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  function formatDateTurkish(dateObj) {
    const d = dateObj || new Date();
    const day = d.getDate();
    const month = MONTH_NAMES[d.getMonth()];
    const year = d.getFullYear();
    const dayName = DAY_NAMES[d.getDay()];
    return `${day} ${month} ${year} ${dayName}`;
  }

  function formatShortDate(dateObj) {
    const d = dateObj || new Date();
    const day = d.getDate();
    const month = MONTH_NAMES[d.getMonth()];
    return `${day} ${month}`;
  }

  function toLocalISO(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function normalizeWeekIdLocal(weekId) {
    if (typeof window.normalizeWeekId === 'function') {
      return window.normalizeWeekId(weekId);
    }
    return String(weekId || '').trim().toUpperCase();
  }

  // Akıllı tahta (dashboard.js) ile uyumlu Dojo (Davranış/Performans) sınıflandırması
  function isDojoPerformanceRecord(p, data) {
    if (!p || typeof p !== 'object') return false;
    const reason = p.reason || '';
    const reasonLower = reason.toLowerCase();

    if (p.homeworkId) return false;
    if (p.examId || reasonLower.includes('sınav') || reasonLower.includes('değerlendirme')) return false;

    const tasks = (data && Array.isArray(data.tasks)) ? data.tasks : [];
    const isTask = !!(
      p.taskId ||
      tasks.some(t => t.performanceId === p.id || (t.id && t.id === p.taskId)) ||
      reason.includes('Görevi Teslim Edildi') ||
      reason.includes('Görevi Tamamlandı') ||
      reasonLower.startsWith('görev:')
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

    if (reasonLower.includes('kitap okuma tamamlandı') || reasonLower.includes('kitap iade')) return false;

    return true;
  }

  function getISOWeekLocal(dateInput) {
    if (typeof window.getISOWeek === 'function') {
      return window.getISOWeek(dateInput);
    }
    const date = dateInput ? (dateInput instanceof Date ? dateInput : new Date(dateInput)) : new Date();
    if (isNaN(date.getTime())) return '';
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    const weekStr = weekNo < 10 ? '0' + weekNo : weekNo;
    return `${d.getUTCFullYear()}-W${weekStr}`;
  }

  function getWeekDateRange(dateObj) {
    const d = new Date(dateObj || new Date());
    const day = d.getDay();
    // Pazartesi'yi haftanın ilk günü yapalım (day 0: Pazar -> -6, day 1: Pzt -> 0)
    const diffToMonday = (day === 0 ? -6 : 1) - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMonday);
    
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return {
      monday,
      friday,
      sunday,
      rangeStr: `${monday.getDate()} ${MONTH_NAMES[monday.getMonth()]} - ${friday.getDate()} ${MONTH_NAMES[friday.getMonth()]} ${friday.getFullYear()}`
    };
  }

  const CompanionReports = {
    activeTab: 'daily', // 'daily' | 'weekly' | 'student'
    selectedStudentId: '',
    customNoteDaily: '',
    customNoteWeekly: 'Tüm öğrencilerimize ve desteklerini esirgemeyen değerli velilerimize teşekkür eder, keyifli ve dinlendirici bir hafta sonu dileriz! 🌿',
    customNoteStudent: '',
    customTopicsToday: '',

    getData() {
      if (window.Companion && typeof window.Companion.getData === 'function') {
        return window.Companion.getData();
      }
      try {
        const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('sinif_asistani_state_v3');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (window.CompanionOmr && window.CompanionOmr._memoryData && Array.isArray(window.CompanionOmr._memoryData.weeklyEvaluations)) {
            parsed.weeklyEvaluations = window.CompanionOmr._memoryData.weeklyEvaluations;
          }
          return parsed;
        }
      } catch (e) {}
      if (window.CompanionOmr && window.CompanionOmr._memoryData) {
        return window.CompanionOmr._memoryData;
      }
      return { students: [], performance: [], homeworks: [], books: { library: [], transactions: [] }, weeklyEvaluations: [] };
    },

    getActiveSection() {
      if (window.Companion && window.Companion.activeSection) {
        return window.Companion.activeSection;
      }
      return localStorage.getItem('sinif_companion_active_section') || '4-C';
    },

    getTeacherName() {
      if (window.Companion && window.Companion.profile && window.Companion.profile.name) {
        return window.Companion.profile.name;
      }
      try {
        const pRaw = localStorage.getItem('sinif_companion_profile');
        if (pRaw) {
          const parsed = JSON.parse(pRaw);
          if (parsed && parsed.name) return parsed.name;
        }
      } catch (e) {}
      return 'Sınıf Öğretmeni';
    },

    getStudentsForActiveSection() {
      const data = this.getData();
      const all = Array.isArray(data.students) ? data.students : [];
      const sec = this.getActiveSection().replace('/', '-').trim().toUpperCase();

      return all.filter(s => {
        const b = (s.branch || s.section || s.className || '').replace('/', '-').trim().toUpperCase();
        return !b || b === sec || b === 'ALL';
      }).sort((a, b) => {
        const numA = parseInt(a.number, 10) || 9999;
        const numB = parseInt(b.number, 10) || 9999;
        return numA - numB;
      });
    },

    // Akıllı Tahta (dashboard.js "Haftalık Puan Dağılımı ve Sıralama") ile %100 Birebir Puan Motoru
    computeDesktopAlignedScoreboard(data, students, targetIsoWeek) {
      const normTargetWeek = normalizeWeekIdLocal(targetIsoWeek);
      const perfList = Array.isArray(data.performance) ? data.performance : [];
      const tasks = Array.isArray(data.tasks) ? data.tasks : [];
      const hwList = Array.isArray(data.homeworks) ? data.homeworks : (Array.isArray(data.homework) ? data.homework : []);
      const exams = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations : [];

      const hwSettings = (data.homeworkSettings && typeof data.homeworkSettings === 'object')
        ? data.homeworkSettings
        : { completed: 4, incomplete: 2, missing: -4, excused: 0 };

      const examSettings = (data.weeklyExamSettings && typeof data.weeklyExamSettings === 'object')
        ? {
            topCount: data.weeklyExamSettings.topCount !== undefined ? parseInt(data.weeklyExamSettings.topCount, 10) : 3,
            rankPoints: data.weeklyExamSettings.rankPoints || { 1: 10, 2: 7, 3: 4 }
          }
        : { topCount: 3, rankPoints: { 1: 10, 2: 7, 3: 4 } };

      const resolveStu = (rawId, rawName, rawNo) => {
        const pId = String(rawId || '').trim();
        const pNum = String(rawNo || '').trim();
        const pName = String(rawName || '').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
        return students.find(s => {
          if (pId && String(s.id).trim() === pId) return true;
          if (pNum && pNum !== '-' && s.number && (String(s.number).trim() === pNum || (parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(pNum, 10)))) return true;
          if (!isNaN(parseInt(pId, 10)) && parseInt(pId, 10) > 0 && s.number && parseInt(s.number, 10) === parseInt(pId, 10)) return true;
          if (pName) {
            const full = `${s.name || ''} ${s.surname || ''}`.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
            if (full === pName) return true;
          }
          return false;
        }) || null;
      };

      const getRecordWeekNorm = (p) => {
        if (p.homeworkId) {
          const hw = hwList.find(h => h && String(h.id) === String(p.homeworkId));
          if (hw && hw.dueDate) return normalizeWeekIdLocal(getISOWeekLocal(hw.dueDate));
        }
        if (p.taskId) {
          const t = tasks.find(item => item && (String(item.id) === String(p.taskId) || String(item.performanceId) === String(p.id)));
          if (t && t.completedDate) return normalizeWeekIdLocal(getISOWeekLocal(t.completedDate));
        }
        if (p.weekId) return normalizeWeekIdLocal(p.weekId);
        const linkedTask = tasks.find(item => item && String(item.performanceId) === String(p.id));
        if (linkedTask && linkedTask.completedDate) return normalizeWeekIdLocal(getISOWeekLocal(linkedTask.completedDate));
        if (p.date) return normalizeWeekIdLocal(getISOWeekLocal(p.date));
        return '';
      };

      // Öğrenci bazlı haftalık ve genel puan kovaları
      const boardMap = new Map();
      students.forEach(s => {
        boardMap.set(String(s.id), {
          student: s,
          name: `${s.name || ''} ${s.surname || ''}`.trim(),
          weekly: { dojo: 0, book: 0, star: 0, task: 0, homework: 0, exam: 0, total: 0 },
          allTime: { dojo: 0, book: 0, star: 0, task: 0, homework: 0, exam: 0, total: 0 },
          seenWeeklyHwIds: new Set(),
          seenAllHwIds: new Set(),
          seenTaskIds: new Set(),
          seenExamIds: new Set()
        });
      });

      // 1. performance dizisindeki mevcut kayıtları işle (dashboard.js ile birebir kategori sırası)
      perfList.forEach(p => {
        if (!p) return;
        const sObj = resolveStu(p.studentId, p.studentName, p.studentNumber);
        if (!sObj) return;
        const entry = boardMap.get(String(sObj.id));
        if (!entry) return;

        const pt = Number(p.point) || 0;
        const reason = p.reason || '';
        const reasonLower = reason.toLocaleLowerCase('tr-TR');
        const recWeek = getRecordWeekNorm(p);
        const isCurrentWeek = !normTargetWeek || (recWeek === normTargetWeek);

        const isTask = !!(
          p.taskId ||
          tasks.some(t => t && (String(t.performanceId) === String(p.id) || (t.id && String(t.id) === String(p.taskId)))) ||
          reason.includes('Görevi Teslim Edildi') ||
          reason.includes('Görevi Tamamlandı') ||
          reason.includes('Test Görevi') ||
          (/görev/i.test(reason) && !reasonLower.includes('kitap okuma tamamlandı'))
        );

        const isStar = !!(
          (p.extraData && p.extraData.isBookStar) ||
          reasonLower.includes('yıldız') ||
          reason === 'Kitap Okuma Puanı' ||
          reasonLower.includes('kitap yıldızı') ||
          reasonLower.includes('ders kitabı')
        );

        const applyToBucket = (bucket, isWeeklyBucket) => {
          if (p.homeworkId) {
            const hKey = String(p.homeworkId);
            const seenSet = isWeeklyBucket ? entry.seenWeeklyHwIds : entry.seenAllHwIds;
            if (seenSet.has(hKey)) return;
            seenSet.add(hKey);
            bucket.homework += pt;
          } else if (p.examId || /sınav(ı)?\s+\d+\.liği/i.test(reason) || reasonLower.includes('sınav') || reasonLower.includes('değerlendirme')) {
            if (p.examId) entry.seenExamIds.add(String(p.examId));
            bucket.exam += pt;
          } else if (isTask) {
            if (p.taskId) entry.seenTaskIds.add(String(p.taskId));
            const linked = tasks.find(t => t && String(t.performanceId) === String(p.id));
            if (linked && linked.id) entry.seenTaskIds.add(String(linked.id));
            bucket.task += pt;
          } else if (isStar) {
            bucket.star += pt;
          } else if (reasonLower.includes('kitap')) {
            bucket.book += pt;
          } else {
            bucket.dojo += pt;
          }
        };

        applyToBucket(entry.allTime, false);
        if (isCurrentWeek) {
          applyToBucket(entry.weekly, true);
        }
      });

      // 2. MASTER_STATE içinde gönderilmeyen Ödev Puanlarını homeworks + homeworkSettings üzerinden dinamik tamamla
      const sec = this.getActiveSection();
      const normSec = String(sec || '').replace(/[\/\-\s]/g, '').toUpperCase();
      hwList.forEach(hw => {
        if (!hw || !hw.status || typeof hw.status !== 'object') return;
        const hBranch = String(hw.branch || '').replace(/[\/\-\s]/g, '').toUpperCase();
        if (hBranch && hBranch !== 'ALL' && normSec && hBranch !== normSec && data.educationLevel === 'middle') return;

        const hwWeek = hw.dueDate ? normalizeWeekIdLocal(getISOWeekLocal(hw.dueDate)) : '';
        const isCurrentWeek = !normTargetWeek || (hwWeek === normTargetWeek);
        const hwIdStr = String(hw.id || `${hw.dueDate}_${hw.title || ''}`);

        Object.entries(hw.status).forEach(([rawStuId, stVal]) => {
          const sObj = resolveStu(rawStuId, '', '');
          if (!sObj) return;
          const entry = boardMap.get(String(sObj.id));
          if (!entry) return;

          let pts = 0;
          let valid = false;
          if (stVal === 'completed') { pts = parseInt(hwSettings.completed, 10) || 4; valid = true; }
          else if (stVal === 'incomplete') { pts = parseInt(hwSettings.incomplete, 10) || 2; valid = true; }
          else if (stVal === 'missing') { pts = parseInt(hwSettings.missing, 10); if (isNaN(pts)) pts = -4; valid = true; }
          else if (stVal === 'excused') { pts = parseInt(hwSettings.excused, 10) || 0; valid = true; }
          if (!valid) return;

          if (!entry.seenAllHwIds.has(hwIdStr)) {
            entry.seenAllHwIds.add(hwIdStr);
            entry.allTime.homework += pts;
          }
          if (isCurrentWeek && !entry.seenWeeklyHwIds.has(hwIdStr)) {
            entry.seenWeeklyHwIds.add(hwIdStr);
            entry.weekly.homework += pts;
          }
        });
      });

      // 3. MASTER_STATE içinde gönderilmeyen Haftalık Sınav Derece Ödüllerini (1224 Yarışma Sıralaması) dinamik tamamla
      const allDataStudents = Array.isArray(data.students) ? data.students : students;
      exams.forEach(exam => {
        if (!exam || !exam.id) return;
        const examIdStr = String(exam.id);
        const examWeek = exam.weekId ? normalizeWeekIdLocal(exam.weekId) : (exam.date ? normalizeWeekIdLocal(getISOWeekLocal(exam.date)) : '');
        const isCurrentWeek = !normTargetWeek || (examWeek === normTargetWeek);

        const dedupByStu = new Map();
        const collectScore = (rawKey, scoreVal, netVal, resObj) => {
          const sNum = resObj ? (resObj.studentNo || resObj.studentNumber || '') : '';
          const sNam = resObj ? (resObj.studentName || '') : '';
          const matched = allDataStudents.find(s =>
            s && (
              String(s.id) === String(rawKey) ||
              (s.number && String(s.number).trim() === String(rawKey).trim()) ||
              (sNum && s.number && String(s.number).trim() === String(sNum).trim())
            )
          ) || resolveStu(rawKey, sNam, sNum);
          const resolvedId = matched ? String(matched.id) : String(rawKey);
          const sc = parseFloat(scoreVal);
          if (isNaN(sc) || sc < 0) return;
          const nt = (netVal !== undefined && netVal !== null && netVal !== '') ? (parseFloat(netVal) || 0) : 0;
          const prev = dedupByStu.get(resolvedId);
          if (!prev || sc > prev.score) {
            dedupByStu.set(resolvedId, { studentId: resolvedId, score: sc, net: nt });
          }
        };

        if (exam.examScores && typeof exam.examScores === 'object') {
          Object.entries(exam.examScores).forEach(([k, v]) => {
            const sr = exam.studentResults && exam.studentResults[k] ? exam.studentResults[k] : null;
            collectScore(k, v, sr ? sr.net : 0, sr);
          });
        }
        if (exam.studentResults && typeof exam.studentResults === 'object') {
          Object.entries(exam.studentResults).forEach(([k, sr]) => {
            if (sr && sr.score !== undefined && sr.score !== null && sr.score !== '') {
              collectScore(k, sr.score, sr.net, sr);
            }
          });
        }

        const scoreList = Array.from(dedupByStu.values());
        if (scoreList.length === 0) return;

        scoreList.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.net !== a.net) return b.net - a.net;
          return 0;
        });

        let currentRank = 1;
        for (let i = 0; i < scoreList.length; i++) {
          if (i > 0 && scoreList[i].score < scoreList[i - 1].score) {
            currentRank = i + 1;
          }
          if (currentRank <= examSettings.topCount) {
            const rewardPt = parseInt(examSettings.rankPoints[currentRank], 10) || 0;
            if (rewardPt > 0) {
              const entry = boardMap.get(String(scoreList[i].studentId));
              if (entry && !entry.seenExamIds.has(examIdStr)) {
                entry.allTime.exam += rewardPt;
                if (isCurrentWeek) {
                  entry.weekly.exam += rewardPt;
                }
              }
            }
          }
        }
      });

      // 4. Terminalde yeni okutulmuş ancak henüz performance kaydı oluşmamış tamamlanan görevleri ekle
      tasks.forEach(t => {
        if (!t || t.status !== 'completed' || !t.id) return;
        const entry = boardMap.get(String(t.studentId));
        if (!entry || entry.seenTaskIds.has(String(t.id))) return;
        const pts = parseInt(t.points, 10) || 0;
        const tWeek = t.completedDate ? normalizeWeekIdLocal(getISOWeekLocal(t.completedDate)) : '';
        entry.seenTaskIds.add(String(t.id));
        entry.allTime.task += pts;
        if (!normTargetWeek || tWeek === normTargetWeek) {
          entry.weekly.task += pts;
        }
      });

      // Toplamları hesapla ve masaüstü sıralama kuralıyla (Toplam Puan azalan, eşitlikte alfabetik) sırala
      const results = Array.from(boardMap.values());
      results.forEach(r => {
        r.weekly.total = r.weekly.dojo + r.weekly.book + r.weekly.star + r.weekly.task + r.weekly.homework + r.weekly.exam;
        r.allTime.total = r.allTime.dojo + r.allTime.book + r.allTime.star + r.allTime.task + r.allTime.homework + r.allTime.exam;
      });
      results.sort((a, b) => {
        if (b.weekly.total !== a.weekly.total) return b.weekly.total - a.weekly.total;
        return (a.student.name || '').localeCompare(b.student.name || '', 'tr');
      });

      return results;
    },

    init() {
      this.updateSectionLabel();
      this.populateStudentDropdown();
      this.setTab(this.activeTab || 'daily');
      // Puanlama ayarları (weeklyExamSettings / homeworkSettings) henüz eski önbellekte yoksa bir defalık sessizce çek
      const cached = this.getData();
      if ((!cached.weeklyExamSettings || !cached.homeworkSettings) && !this._syncedSettingsOnce && window.Companion && typeof window.Companion.pullMasterDataFromCloud === 'function') {
        this._syncedSettingsOnce = true;
        window.Companion.pullMasterDataFromCloud(true).then(() => {
          this.generateActiveReport();
        }).catch(() => {});
      }
      if (window.Companion && typeof window.Companion.renderIcons === 'function') {
        window.Companion.renderIcons();
      }
    },

    updateSectionLabel() {
      const sub = document.getElementById('reports-view-subtitle');
      if (sub) {
        sub.textContent = `${this.getActiveSection()} Şubesi • WhatsApp & Veli Bülteni`;
      }
    },

    populateStudentDropdown() {
      const select = document.getElementById('report-student-select');
      if (!select) return;

      const students = this.getStudentsForActiveSection();
      if (students.length === 0) {
        select.innerHTML = '<option value="">Öğrenci bulunamadı</option>';
        return;
      }

      select.innerHTML = students.map(s => {
        const no = s.number ? `#${s.number} ` : '';
        const name = `${s.name} ${s.surname || ''}`.trim();
        return `<option value="${s.id}">${no}${name}</option>`;
      }).join('');

      if (!this.selectedStudentId && students[0]) {
        this.selectedStudentId = String(students[0].id);
      }
      select.value = this.selectedStudentId;
    },

    setTab(tabName) {
      this.activeTab = tabName;

      // Tab butonları aktiflik durumu
      const tabs = ['daily', 'weekly', 'student'];
      tabs.forEach(t => {
        const btn = document.getElementById(`tab-report-${t}`);
        const panel = document.getElementById(`report-panel-${t}`);
        if (btn) btn.classList.toggle('active', t === tabName);
        if (panel) panel.style.display = (t === tabName) ? 'block' : 'none';
      });

      this.generateActiveReport();
    },

    onStudentSelectChange(val) {
      this.selectedStudentId = val;
      this.generateActiveReport();
    },

    onCustomInputChange() {
      const dailyTopics = document.getElementById('report-daily-topics');
      if (dailyTopics) this.customTopicsToday = dailyTopics.value;

      const dailyNote = document.getElementById('report-daily-note');
      if (dailyNote) this.customNoteDaily = dailyNote.value;

      const weeklyNote = document.getElementById('report-weekly-note');
      if (weeklyNote) this.customNoteWeekly = weeklyNote.value;

      const studentNote = document.getElementById('report-student-note');
      if (studentNote) this.customNoteStudent = studentNote.value;

      this.generateActiveReport();
    },

    generateActiveReport() {
      let text = '';
      if (this.activeTab === 'daily') {
        text = this.buildDailySummaryText();
      } else if (this.activeTab === 'weekly') {
        text = this.buildWeeklyBulletinText();
      } else if (this.activeTab === 'student') {
        text = this.buildStudentReportText();
      }

      const textarea = document.getElementById('report-preview-textarea');
      if (textarea) {
        textarea.value = text;
        this.updateCharCount(text);
      }
    },

    updateCharCount(text) {
      const countEl = document.getElementById('report-char-count');
      if (countEl) {
        const len = (text || '').length;
        const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
        countEl.textContent = `${len} karakter • ${words} kelime`;
      }
    },

    // -------------------------------------------------------------------------
    // 1. GÜNÜN ÖZETİ RAPOR METNİ
    // -------------------------------------------------------------------------
    buildDailySummaryText() {
      const sec = this.getActiveSection();
      const teacher = this.getTeacherName();
      const dateStr = formatDateTurkish(new Date());
      const now = new Date();
      const todayISO = toLocalISO(now); // YYYY-MM-DD (Yerel Saat)

      const data = this.getData();
      const students = this.getStudentsForActiveSection();
      const studentIdSet = new Set(students.map(s => String(s.id)));

      // 1. İşlenen Konular & Dersler
      let topicsText = this.customTopicsToday.trim();
      if (!topicsText) {
        // Schedule modülünden günün derslerini çekmeyi dene
        if (window.CompanionSchedule && typeof window.CompanionSchedule.getDayLessons === 'function') {
          const dayLessons = window.CompanionSchedule.getDayLessons(now.getDay());
          if (Array.isArray(dayLessons) && dayLessons.length > 0) {
            topicsText = dayLessons
              .filter(l => l && l.name)
              .map(l => `• ${l.name}${l.topic ? ': ' + l.topic : ''}`)
              .join('\n');
          }
        }
      }
      if (!topicsText) {
        topicsText = '• Günlük ders kazanımları ve sınıf içi etkinlikler tamamlandı.';
      }

      // 2. Ödev Durumu
      let hwText = '';
      const hwList = Array.isArray(data.homeworks) ? data.homeworks : (Array.isArray(data.homework) ? data.homework : []);
      // Bugüne ait veya en son eklenen ödevi bul
      const todayHw = hwList.find(h => {
        const matchSec = !h.branch || h.branch === sec || h.branch === 'all';
        return matchSec && (h.dueDate === todayISO || (h.createdAt && h.createdAt.slice(0, 10) === todayISO));
      }) || (hwList.length > 0 ? hwList[hwList.length - 1] : null);

      if (todayHw) {
        const statusMap = todayHw.status || {};
        let done = 0;
        let inc = 0;
        let missing = 0;
        students.forEach(s => {
          const st = statusMap[s.id];
          if (st === 'completed') done++;
          else if (st === 'incomplete') inc++;
          else if (st === 'missing') missing++;
        });

        hwText = `📝 *ÖDEV VE GÖREV TAKİBİ*\n• *${todayHw.title || 'Günlük Ödev'}:* ${done} Öğrenci Tamamladı ✅`;
        if (missing > 0) hwText += `, ${missing} Eksik ⚠️`;
        if (todayHw.description && todayHw.description !== 'El terminalinden günlük kontrol') {
          hwText += `\n📌 *Açıklama:* ${todayHw.description}`;
        }
      } else {
        hwText = '📝 *ÖDEV VE GÖREV TAKİBİ*\n• Günlük verilen görevlerin ve okuma ödevlerinin kontrolü yapıldı.';
      }

      // 3. Günün Yıldızları & Artı Alanlar
      const perfList = Array.isArray(data.performance) ? data.performance : [];
      const todayPositives = perfList.filter(p => {
        if (!studentIdSet.has(String(p.studentId))) return false;
        if (p.type !== 'positive') return false;
        const pDate = (p.date || '').slice(0, 10);
        return pDate === todayISO;
      });

      let starsText = '';
      if (todayPositives.length > 0) {
        // Öğrenci bazında grupla
        const studentPoints = {};
        todayPositives.forEach(p => {
          const sObj = students.find(s => String(s.id) === String(p.studentId));
          const name = sObj ? `${sObj.name} ${sObj.surname || ''}`.trim() : (p.studentName || 'Öğrenci');
          if (!studentPoints[name]) studentPoints[name] = { pts: 0, reasons: [] };
          studentPoints[name].pts += (parseInt(p.point, 10) || 1);
          if (p.reason && !studentPoints[name].reasons.includes(p.reason)) {
            studentPoints[name].reasons.push(p.reason);
          }
        });

        const sortedNames = Object.keys(studentPoints).sort((a, b) => studentPoints[b].pts - studentPoints[a].pts);
        const topNames = sortedNames.slice(0, 6);
        starsText = '🌟 *GÜNÜN YILDIZLARI & DERSE KATILIM*\n' + topNames.map(n => {
          const r = studentPoints[n].reasons.slice(0, 2).join(', ');
          return `✨ *${n}* (+${studentPoints[n].pts} Puan${r ? ' - ' + r : ''})`;
        }).join('\n');
      } else {
        starsText = '🌟 *GÜNÜN YILDIZLARI*\n✨ Bugün tüm öğrencilerimiz derslere gayret ve nezaketle katılım sağladı.';
      }

      // 4. Kitaplık & Okuma Durumu
      let booksText = '';
      const booksData = data.books || {};
      const txList = Array.isArray(booksData.transactions) ? booksData.transactions : [];
      const libList = Array.isArray(booksData.library) ? booksData.library : [];
      
      const todayBooks = txList.filter(t => {
        if (!studentIdSet.has(String(t.studentId))) return false;
        const bDate = (t.returnDate || t.borrowDate || '').slice(0, 10);
        return bDate === todayISO;
      });

      if (todayBooks.length > 0) {
        booksText = `📚 *KİTAPLIK KÖŞESİ*\n📖 Bugün ${todayBooks.length} öğrencimiz sınıf kütüphanesinden kitap teslim etti / yeni kitap ödünç aldı.`;
      } else {
        booksText = '📚 *KİTAPLIK KÖŞESİ*\n📖 Her gün en az 20 dakika ailece kitap okuma saatimizi unutmayalım.';
      }

      // 5. Öğretmen Hatırlatma / Duyuru
      let noteText = '';
      if (this.customNoteDaily && this.customNoteDaily.trim()) {
        noteText = `\n📢 *ÖĞRETMENİN NOTU / HATIRLATMA*\n${this.customNoteDaily.trim()}\n`;
      }

      // Raporun Derlenmesi
      return `📢 *${sec} ŞUBESİ — GÜNÜN ÖZETİ & BÜLTENİ*
📅 *Tarih:* ${dateStr}
👨‍🏫 *Öğretmen:* ${teacher}
━━━━━━━━━━━━━━━━━━━━

📌 *BUGÜN NE YAPTIK? (İŞLENEN DERSLER)*
${topicsText}

${hwText}

${starsText}

${booksText}
${noteText}
━━━━━━━━━━━━━━━━━━━━
🌱 *Sınıf Asistanı ile hazırlanmıştır.*`;
    },

    // -------------------------------------------------------------------------
    // 2. HAFTALIK SINIF BÜLTENİ RAPOR METNİ (KURAL: GELECEK HAFTA NE VAR KISMI YOK)
    // -------------------------------------------------------------------------
    buildWeeklyBulletinText() {
      const sec = this.getActiveSection();
      const teacher = this.getTeacherName();
      const now = new Date();
      const weekRange = getWeekDateRange(now);

      const data = this.getData();
      const students = this.getStudentsForActiveSection();
      const studentIdSet = new Set(students.map(s => String(s.id)));

      // Geçerli haftanın başlangıç ve bitiş tarihleri (Pazartesi - Pazar, Yerel Saat)
      const mondayIso = toLocalISO(weekRange.monday);
      const sundayIso = toLocalISO(weekRange.sunday);
      const currentIsoWeek = normalizeWeekIdLocal(getISOWeekLocal(now));
      const normSec = String(sec || '').replace(/[\/\-\s]/g, '').toUpperCase();

      // 1. HAFTANIN KİTAP KURTLARI (Yalnızca bu hafta okunup iade edilen kitaplar; halen okunmakta olan 'reading' kitaplar hariç)
      const booksData = data.books || {};
      const txList = Array.isArray(booksData.transactions) ? booksData.transactions : [];
      const libList = Array.isArray(booksData.library) ? booksData.library : [];
      
      const bookMap = {};
      libList.forEach(b => { bookMap[String(b.id)] = b; });

      const studentPages = {};
      let totalClassPages = 0;

      txList.forEach(t => {
        if (!t || !studentIdSet.has(String(t.studentId))) return;
        const retIso = (t.returnDate || t.returnedAt || '').slice(0, 10);
        const isReturned = t.status === 'returned' || (!!retIso && t.status !== 'reading');
        if (!isReturned || !retIso) return;
        if (retIso >= mondayIso && retIso <= sundayIso) {
          const sObj = students.find(s => String(s.id) === String(t.studentId));
          if (!sObj) return;
          const sName = `${sObj.name} ${sObj.surname || ''}`.trim();
          const book = bookMap[String(t.bookId)] || {};
          const pages = parseInt(book.pageCount || book.pages || book.page, 10) || 30;

          if (!studentPages[sName]) studentPages[sName] = { pages: 0, count: 0 };
          studentPages[sName].pages += pages;
          studentPages[sName].count += 1;
          totalClassPages += pages;
        }
      });

      let bookReportText = '';
      const sortedReaders = Object.keys(studentPages).sort((a, b) => studentPages[b].pages - studentPages[a].pages);
      if (sortedReaders.length > 0) {
        const topReaders = sortedReaders.slice(0, 4);
        const medals = ['🥇', '🥈', '🥉', '⭐'];
        bookReportText = '📚 *HAFTANIN KİTAP KURTLARI*\nBu hafta kütüphanemizden en çok sayfa okuyan parlayan yıldızlarımız:\n' +
          topReaders.map((n, i) => `${medals[i] || '⭐'} *${n}* — ${studentPages[n].pages} Sayfa (${studentPages[n].count} Kitap)`).join('\n') +
          `\n📖 *Sınıf Toplamı:* Bu hafta sınıfça toplam *${totalClassPages} sayfa* kitap okundu. Harikasınız! 👏`;
      } else {
        bookReportText = '📚 *HAFTANIN KİTAP KURTLARI*\n📖 Bu hafta kitap okuma gayretini sürdüren tüm öğrencilerimizi tebrik ediyoruz. Kitaplar en sadık dostumuzdur!';
      }

      // 2. HAFTANIN BAŞARI & PUAN ŞAMPİYONLARI (Masaüstü "Haftalık Puan Dağılımı ve Sıralama" Toplam Puanı ile %100 Birebir!)
      const scoreboard = this.computeDesktopAlignedScoreboard(data, students, currentIsoWeek);
      const positiveWeeklyLeaders = scoreboard.filter(r => r.weekly.total > 0);

      let behaviorReportText = '';
      if (positiveWeeklyLeaders.length > 0) {
        let champRank = 1;
        positiveWeeklyLeaders.forEach((r, idx) => {
          if (idx > 0 && r.weekly.total < positiveWeeklyLeaders[idx - 1].weekly.total) {
            champRank = idx + 1;
          }
          r.rank = champRank;
        });
        const topChampions = positiveWeeklyLeaders.filter(r => r.rank <= 5);
        const champMedals = { 1: '🥇', 2: '🥈', 3: '🥉' };
        behaviorReportText = '🏆 *HAFTANIN BAŞARI & PUAN ŞAMPİYONLARI*\nHafta boyunca ders içi performans, kitap okuma, ders kitabı yıldızı, görev, ödev ve sınavlardan en yüksek toplam puanı toplayan öğrencilerimiz:\n' +
          topChampions.map((r) => `${champMedals[r.rank] || '⭐'} *${r.name}* (+${r.weekly.total} Puan)`).join('\n');
      } else {
        behaviorReportText = '🏆 *HAFTANIN BAŞARI & PUAN ŞAMPİYONLARI*\n⭐ Hafta boyunca sınıf düzenine, derslere ve sorumluluklarına özen gösteren tüm öğrencilerimize teşekkür ederiz.';
      }

      // 3. HAFTANIN ÖDEV YILDIZLARI (Tüm öğrenciler kısaltmasız listelenir; yalnızca bu hafta teslim tarihli ödevler)
      const hwList = Array.isArray(data.homeworks) ? data.homeworks : (Array.isArray(data.homework) ? data.homework : []);
      const weeklyHw = hwList.filter(h => {
        const hBranch = String(h.branch || '').replace(/[\/\-\s]/g, '').toUpperCase();
        const matchSec = !hBranch || hBranch === normSec || hBranch === 'ALL';
        const dueIso = (h.dueDate || '').slice(0, 10);
        const createdIso = (h.createdAt || '').slice(0, 10);
        if (!matchSec) return false;
        if (dueIso) {
          return dueIso >= mondayIso && dueIso <= sundayIso;
        }
        return !!createdIso && createdIso >= mondayIso && createdIso <= sundayIso;
      });

      // Yalnızca kontrolü yapılmış (en az 1 öğrencisi işaretlenmiş) ödevleri değerlendirmeye al
      const checkedWeeklyHw = weeklyHw.filter(hw => {
        const stMap = hw.status || {};
        return Object.values(stMap).some(v => v === 'completed' || v === 'incomplete' || v === 'missing' || v === 'excused');
      });

      let hwReportText = '';
      if (checkedWeeklyHw.length > 0) {
        // Bu hafta kontrol edilen tüm ödevleri eksiksiz ('completed' veya 'excused', en az 1 'completed') yapan tüm öğrencileri bul
        const perfectStudents = [];
        students.forEach(s => {
          let allDone = true;
          let hasCompleted = false;
          checkedWeeklyHw.forEach(hw => {
            const st = (hw.status || {})[s.id];
            if (st === 'completed') {
              hasCompleted = true;
            } else if (st !== 'excused') {
              allDone = false;
            }
          });
          if (allDone && hasCompleted) {
            perfectStudents.push(`${s.name} ${s.surname || ''}`.trim());
          }
        });

        if (perfectStudents.length > 0) {
          const displayHwStars = perfectStudents.join(', ');
          hwReportText = `📝 *HAFTANIN ÖDEV YILDIZLARI*\nBu hafta verilen tüm görev ve ödevleri eksiksiz tamamlayan yıldızlarımız (${perfectStudents.length} Öğrenci):\n🎯 ${displayHwStars} 👏`;
        } else {
          hwReportText = `📝 *HAFTANIN ÖDEV TAKİBİ*\nBu hafta ${checkedWeeklyHw.length} adet ödev kontrolü gerçekleştirildi. Ödev sorumluluğuna özen gösteren öğrencilerimizi kutlarız.`;
        }
      } else {
        hwReportText = '📝 *HAFTANIN ÖDEV TAKİBİ*\nVerilen ödev ve çalışmaları düzenli yapan tüm öğrencilerimizi tebrik ederiz.';
      }

      // 4. HAFTALIK DEĞERLENDİRME & SINAV SONUÇLARI (Birden çok sınav varsa ayrı sınav başlıkları altında, ilk 5 öğrenci)
      let examReportText = '';
      const exams = Array.isArray(data.weeklyEvaluations) ? data.weeklyEvaluations : [];

      // Sadece bu şubeye ait ve içinde öğrenci sonucu bulunan sınavları ayıkla
      const extractExamParticipants = (exam) => {
        const list = [];
        const seenKeys = new Set();

        const addEntry = (rawId, resObj) => {
          if (!resObj || typeof resObj !== 'object') return;
          const sNo = String(resObj.studentNo || resObj.studentNumber || '').trim();
          const rawName = String(resObj.studentName || resObj.name || '').trim();
          const normRawName = rawName.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');

          const matchedStu = students.find(s =>
            String(s.id) === String(rawId) ||
            (resObj.studentId && String(s.id) === String(resObj.studentId)) ||
            (sNo && sNo !== '-' && String(s.number || '').trim() === sNo) ||
            (sNo && sNo !== '-' && parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(sNo, 10)) ||
            (!isNaN(parseInt(rawId, 10)) && parseInt(s.number, 10) > 0 && parseInt(s.number, 10) === parseInt(rawId, 10)) ||
            (normRawName && `${s.name || ''} ${s.surname || ''}`.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ') === normRawName)
          );

          // Eğer sınavda şube belirtilmemişse ve öğrenci bu şubeden değilse ve şube öğrencileri varsa kontrol et
          const dedupKey = matchedStu
            ? `stu_${matchedStu.id}`
            : (sNo && sNo !== '-' ? `no_${sNo}` : (normRawName ? `name_${normRawName}` : `id_${rawId}`));

          if (seenKeys.has(dedupKey)) return;
          seenKeys.add(dedupKey);

          const displayName = matchedStu
            ? `${matchedStu.name || ''} ${matchedStu.surname || ''}`.trim()
            : (rawName || `Öğrenci #${sNo || rawId}`);

          const score = parseFloat(resObj.score != null ? resObj.score : 0) || 0;
          const net = parseFloat(resObj.net != null ? resObj.net : (resObj.correct || 0)) || 0;
          const correct = parseInt(resObj.correct, 10) || 0;
          const wrong = parseInt(resObj.wrong, 10) || 0;
          const updatedIso = (resObj.updatedAt || resObj.date || '').slice(0, 10);

          list.push({
            name: displayName,
            score,
            net,
            correct,
            wrong,
            updatedIso,
            isClassStudent: !!matchedStu
          });
        };

        if (exam.studentResults && typeof exam.studentResults === 'object' && !Array.isArray(exam.studentResults)) {
          Object.entries(exam.studentResults).forEach(([k, v]) => addEntry(k, v));
        } else if (Array.isArray(exam.results) && exam.results.length > 0) {
          exam.results.forEach((r, idx) => addEntry(r.studentId || idx, r));
        } else if (exam.examScores && typeof exam.examScores === 'object') {
          Object.entries(exam.examScores).forEach(([k, v]) => {
            if (v && typeof v === 'object') addEntry(k, v);
            else addEntry(k, { studentId: k, score: parseFloat(v) || 0 });
          });
        }

        return list;
      };

      const candidateExams = [];
      exams.forEach(e => {
        if (!e || typeof e !== 'object') return;
        const eBranch = String(e.branch || e.section || e.className || '').replace(/[\/\-\s]/g, '').toUpperCase();
        const branchMatches = !eBranch || eBranch === normSec || eBranch === 'ALL';
        const participants = extractExamParticipants(e);
        if (participants.length === 0) return;

        // Şube eşleşiyorsa veya katılımcıların içinde bu şubenin öğrencileri varsa
        const hasClassStudents = participants.some(p => p.isClassStudent);
        if (!branchMatches && !hasClassStudents) return;

        const eDateIso = (e.date || '').slice(0, 10);
        const eCreatedIso = (e.createdAt || '').slice(0, 10);
        const normExamWeek = normalizeWeekIdLocal(e.weekId);

        // Sınavın weekId bilgisi varsa kesin hafta eşleşmesi kullan; yoksa tarih aralığını (Pzt-Paz) kontrol et
        let isThisWeek = false;
        if (normExamWeek && currentIsoWeek) {
          isThisWeek = normExamWeek === currentIsoWeek;
        } else if (eDateIso) {
          isThisWeek = eDateIso >= mondayIso && eDateIso <= sundayIso;
        } else if (eCreatedIso) {
          isThisWeek = eCreatedIso >= mondayIso && eCreatedIso <= sundayIso;
        }

        if (!isThisWeek) return;

        candidateExams.push({
          exam: e,
          title: (e.examName || e.title || e.name || 'Değerlendirme Sınavı').trim(),
          participants,
          isThisWeek: true
        });
      });

      // Yalnızca geçerli haftaya ait sınavları göster (eski haftaların sınavları kesinlikle eklenmez)
      const weeklyExams = candidateExams;

      if (weeklyExams.length > 0) {
        const examBlocks = weeklyExams.map(item => {
          const sorted = item.participants.slice().sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            if (b.net !== a.net) return b.net - a.net;
            return b.correct - a.correct;
          });

          // Standart yarışma sıralaması (1224): Eşit puanlı öğrenciler aynı sırayı paylaşır (ör. 4, 4 -> sonraki 6.)
          let currentExamRank = 1;
          sorted.forEach((stu, idx) => {
            if (idx > 0 && Math.abs((sorted[idx - 1].score || 0) - (stu.score || 0)) > 0.001) {
              currentExamRank = idx + 1;
            }
            stu.rank = currentExamRank;
          });

          const sumScore = sorted.reduce((acc, r) => acc + (r.score || 0), 0);
          const avgScore = Math.round(sumScore / sorted.length);
          const topRanked = sorted.filter(stu => stu.rank <= 5);
          const rankBadges = { 1: '🥇 1.', 2: '🥈 2.', 3: '🥉 3.', 4: '🏅 4.', 5: '🏅 5.' };

          const topFiveLines = topRanked.map((stu) => {
            const scoreStr = Number.isInteger(stu.score) ? stu.score : Math.round(stu.score * 10) / 10;
            const detailStr = (stu.correct > 0 || stu.wrong > 0) ? ` (${stu.correct}D / ${stu.wrong}Y)` : '';
            const badge = rankBadges[stu.rank] || `🏅 ${stu.rank}.`;
            return `${badge} *${stu.name}* — ${scoreStr} Puan${detailStr}`;
          }).join('\n');

          return `📊 *SINAV SONUÇLARI: ${item.title.toLocaleUpperCase('tr-TR')}*\n📈 *Katılım:* ${sorted.length} Öğrenci • *Sınıf Ortalaması:* ${avgScore} Puan\n🏆 *İlk 5 Derece Öğrencimiz:*\n${topFiveLines}`;
        });

        examReportText = '\n' + examBlocks.join('\n\n') + '\n';
      }

      // 5. Kapanış & Öğretmen Hafta Sonu Mesajı (KULLANICI KURALI: GELECEK HAFTA KISMI KESİNLİKLE YOK!)
      let closingText = this.customNoteWeekly.trim() || 'Tüm öğrencilerimize ve ailelerimize huzurlu, neşeli ve dinlendirici bir hafta sonu dileriz! 🌿';

      return `🏆 *${sec} ŞUBESİ — HAFTALIK GELİŞİM VE BAŞARI BÜLTENİ*
📅 *Hafta:* ${weekRange.rangeStr}
👨‍🏫 *Öğretmen:* ${teacher}
━━━━━━━━━━━━━━━━━━━━

${bookReportText}

${behaviorReportText}

${hwReportText}
${examReportText}
━━━━━━━━━━━━━━━━━━━━
🌱 *ÖĞRETMENİN HAFTA SONU MESAJI:*
${closingText}

✨ *Sınıf Asistanı ile hazırlanmıştır.*`;
    },

    // -------------------------------------------------------------------------
    // 3. BİREYSEL ÖĞRENCİ VELİ BİLGİLENDİRME RAPORU
    // -------------------------------------------------------------------------
    buildStudentReportText() {
      const sec = this.getActiveSection();
      const teacher = this.getTeacherName();
      const dateStr = formatDateTurkish(new Date());

      const data = this.getData();
      const students = this.getStudentsForActiveSection();
      const student = students.find(s => String(s.id) === String(this.selectedStudentId)) || students[0];

      if (!student) {
        return 'Seçili öğrenci bulunamadı. Lütfen listeden bir öğrenci seçin.';
      }

      const sFullName = `${student.name} ${student.surname || ''}`.trim();
      const sNo = student.number ? `#${student.number}` : '';

      // Masaüstü ile %100 uyumlu Haftalık ve Genel Toplam Puan Hesabı
      const currentIsoWeek = normalizeWeekIdLocal(getISOWeekLocal(new Date()));
      const scoreboard = this.computeDesktopAlignedScoreboard(data, students, currentIsoWeek);
      const stuBoard = scoreboard.find(r => String(r.student.id) === String(student.id));
      const weeklyTotalPts = stuBoard ? stuBoard.weekly.total : 0;
      const generalTotalPts = stuBoard ? stuBoard.allTime.total : 0;

      const perfList = Array.isArray(data.performance) ? data.performance : [];
      const sPerf = perfList.filter(p => String(p.studentId) === String(student.id) && isDojoPerformanceRecord(p, data));
      const recentReasons = [];
      sPerf.forEach(p => {
        if (p.reason && !recentReasons.includes(p.reason)) recentReasons.push(p.reason);
      });

      // Ödev Durumu (Son 3 ödev)
      const hwList = Array.isArray(data.homeworks) ? data.homeworks : (Array.isArray(data.homework) ? data.homework : []);
      const recentHw = hwList.slice(-3);
      let hwSummary = '';
      if (recentHw.length > 0) {
        hwSummary = recentHw.map(h => {
          const st = (h.status || {})[student.id] || 'unmarked';
          let stIcon = '⏳';
          let stText = 'Bekliyor';
          if (st === 'completed') { stIcon = '✅'; stText = 'Tam Yaptı'; }
          else if (st === 'incomplete') { stIcon = '⚠️'; stText = 'Eksik Yaptı'; }
          else if (st === 'missing') { stIcon = '❌'; stText = 'Yapmadı'; }
          else if (st === 'excused') { stIcon = '🔹'; stText = 'Muaf'; }
          return `• ${h.title || 'Ödev'}: ${stIcon} ${stText}`;
        }).join('\n');
      } else {
        hwSummary = '• Kayıtlı güncel ödev bulunmuyor.';
      }

      // Kitap Durumu
      const booksData = data.books || {};
      const txList = Array.isArray(booksData.transactions) ? booksData.transactions : [];
      const libList = Array.isArray(booksData.library) ? booksData.library : [];
      const activeTx = txList.find(t => String(t.studentId) === String(student.id) && t.status === 'reading');
      let bookText = 'Şu an kütüphaneden ödünç alınmış aktif bir kitap bulunmuyor.';
      if (activeTx) {
        const book = libList.find(b => String(b.id) === String(activeTx.bookId));
        if (book) {
          bookText = `📖 Şu an okuduğu kitap: *${book.title}* (${book.author || 'Yazar Belirtilmemiş'})`;
        }
      }

      let noteText = '';
      if (this.customNoteStudent && this.customNoteStudent.trim()) {
        noteText = `\n📢 *ÖĞRETMENİN ÖZEL NOTU:*\n${this.customNoteStudent.trim()}\n`;
      }

      return `📋 *${sec} — ÖĞRENCİ GELİŞİM VE DURUM BİLGİLENDİRMESİ*
👤 *Öğrenci:* ${sFullName} ${sNo}
📅 *Tarih:* ${dateStr}
👨‍🏫 *Öğretmen:* ${teacher}
━━━━━━━━━━━━━━━━━━━━

🌟 *PUAN VE DERSE KATILIM ÖZETİ*
• Bu Haftaki Toplam Puan: *${weeklyTotalPts >= 0 ? '+' + weeklyTotalPts : weeklyTotalPts} Puan*
• Genel Toplam Puan: *${generalTotalPts >= 0 ? '+' + generalTotalPts : generalTotalPts} Puan*
${recentReasons.length > 0 ? '• Öne Çıkan Gözlemler: ' + recentReasons.slice(0, 3).join(', ') : '• Ders içi tutumu olumlu ve yapıcı.'}

📝 *SON ÖDEV DURUMU*
${hwSummary}

📚 *KİTAP OKUMA DURUMU*
${bookText}
${noteText}
━━━━━━━━━━━━━━━━━━━━
Değerli velimiz, öğrencimizin gelişimini birlikte desteklediğiniz için teşekkür ederim. Saygılarımla. 🌿`;
    },

    // -------------------------------------------------------------------------
    // 4. PAYLAŞIM VE KOPYALAMA FONKSİYONLARI
    // -------------------------------------------------------------------------
    getPreviewText() {
      const textarea = document.getElementById('report-preview-textarea');
      return textarea ? textarea.value : '';
    },

    shareToWhatsApp() {
      const text = this.getPreviewText();
      if (!text || !text.trim()) {
        if (window.Companion) window.Companion.showToast('⚠️ Paylaşılacak rapor metni boş!');
        return;
      }

      if (window.Companion) window.Companion.vibrate(30);

      const encoded = encodeURIComponent(text);
      const appUrl = `whatsapp://send?text=${encoded}`;
      const webUrl = `https://api.whatsapp.com/send?text=${encoded}`;

      // 1. Android/Mobil WhatsApp uygulamasını tetikle
      try {
        window.location.href = appUrl;
      } catch (e) {
        window.open(webUrl, '_blank');
      }

      // Güvenlik ve masaüstü/tarayıcı yedeği
      setTimeout(() => {
        // Eğer uygulama açılmadıysa kullanıcıya alternatif sun
      }, 1500);

      if (window.Companion) {
        window.Companion.showToast('📲 WhatsApp açılıyor...');
      }
    },

    copyToClipboard() {
      const text = this.getPreviewText();
      if (!text || !text.trim()) {
        if (window.Companion) window.Companion.showToast('⚠️ Kopyalanacak metin boş!');
        return;
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          this.onCopySuccess();
        }).catch(() => {
          this.fallbackCopyText(text);
        });
      } else {
        this.fallbackCopyText(text);
      }
    },

    fallbackCopyText(text) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        this.onCopySuccess();
      } catch (err) {
        if (window.Companion) window.Companion.showToast('❌ Kopyalama başarısız oldu, lütfen elle seçin.');
      }
    },

    onCopySuccess() {
      if (window.Companion) {
        window.Companion.vibrate(40);
        window.Companion.showToast('✅ Rapor panoya kopyalandı! WhatsApp\'a yapıştırabilirsiniz.');
      }
    },

    shareNative() {
      const text = this.getPreviewText();
      if (!text || !text.trim()) return;

      if (navigator.share) {
        navigator.share({
          title: 'Sınıf Asistanı Raporu',
          text: text
        }).then(() => {
          if (window.Companion) window.Companion.showToast('✅ Paylaşıldı');
        }).catch(() => {});
      } else {
        this.copyToClipboard();
      }
    }
  };

  window.CompanionReports = CompanionReports;

})(window);
