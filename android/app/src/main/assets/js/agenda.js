(() => {
  // Öğretmen Ajandası Modülü (Dashboard -> Öğretmen Ajandası Sekmesi)
  let initialized = false;
  let toastFn = null;
  let selectedDate = new Date();
  let selectedLessonPeriod = null; // Tıklanan ders karesinin anahtarı (örn. 'p1'), null ise çekmece kapalı
  let lbPeriod = 'week'; // 'week' | 'month' | 'all'
  let lbCategory = 'points'; // 'points' | 'books' | 'homework' | 'exam'
  let liveInterval = null;
  let selectedShortcutColor = '#6366f1';
  let selectedNoteColor = '#fef08a';

  const DAY_NAMES_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const MONTH_NAMES_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  const TOOL_SHORTCUTS = [
    { id: 'timer', label: 'Ders Sayacı / Zamanlayıcı', icon: 'timer' },
    { id: 'quick-caller', label: 'Rastgele Öğrenci Seçici', icon: 'shuffle' },
    { id: 'attendance', label: 'Günlük Yoklama', icon: 'user-check' },
    { id: 'schedule', label: 'Haftalık Ders Programı', icon: 'calendar-clock' },
    { id: 'plans', label: 'Yıllık Planlar', icon: 'calendar-range' },
    { id: 'daily-plans', label: 'Günlük Planlar', icon: 'file-text' },
    { id: 'seating', label: 'Oturma Planı', icon: 'layout-grid' },
    { id: 'books', label: 'Sınıf Kitaplığı', icon: 'book-open' },
    { id: 'homework', label: 'Ödev Takibi', icon: 'clipboard-check' },
    { id: 'weekly', label: 'Haftalık Değerlendirme / Sınav', icon: 'file-spreadsheet' },
    { id: 'games', label: 'Sınıf Oyunları', icon: 'gamepad-2' },
    { id: 'reports', label: 'Raporlar ve Karneler', icon: 'bar-chart-3' }
  ];

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function toLocalISO(d) {
    if (typeof window.formatLocalDate === 'function') return window.formatLocalDate(d);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function normalizeIsoDateStr(rawDate) {
    if (!rawDate) return '';
    if (rawDate instanceof Date) {
      return isNaN(rawDate.getTime()) ? '' : toLocalISO(rawDate);
    }
    const s = String(rawDate).trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      if (s.includes('T')) {
        const d = new Date(s);
        if (!isNaN(d.getTime())) return toLocalISO(d);
      }
      return s.slice(0, 10);
    }
    const dmy = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    const parsed = new Date(s);
    return isNaN(parsed.getTime()) ? '' : toLocalISO(parsed);
  }

  function formatDateLongTR(d) {
    return `${d.getDate()} ${MONTH_NAMES_TR[d.getMonth()]} ${d.getFullYear()} ${DAY_NAMES_TR[d.getDay()]}`;
  }

  function normalizeTR(str) {
    return String(str || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-zçğıöşü0-9]/g, '')
      .trim();
  }

  function getActiveBranchFilter(state) {
    const isMiddle = state && state.educationLevel === 'middle';
    if (!isMiddle) return 'all';
    const sel = document.getElementById('dash-select-branch');
    return sel ? (sel.value || 'all') : 'all';
  }

  function getFilteredStudents(state) {
    const all = (state && Array.isArray(state.students)) ? state.students : [];
    const branch = getActiveBranchFilter(state);
    if (state.educationLevel !== 'middle' || branch === 'all') return all;
    return all.filter(s => s.branch === branch);
  }

  function renderAvatarHtml(student, cls) {
    if (student && student.photo) {
      return `<img src="${student.photo}" class="${cls}" alt="">`;
    }
    const initials = student ? `${(student.name || '')[0] || ''}${(student.surname || '')[0] || ''}`.toUpperCase() : '?';
    return `<span class="${cls}">${esc(initials || '?')}</span>`;
  }

  function parseMinutes(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return null;
    const parts = hhmm.split(':');
    if (parts.length < 2) return null;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  function getActivePeriods(state) {
    const isMiddle = state && state.educationLevel === 'middle';
    return isMiddle
      ? ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']
      : ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  }

  function formatPeriodNumber(pKey) {
    return String(pKey || '').replace(/^p/i, '');
  }

  // --- 0. ÜST BAND: TARİH, CANLI DERS, YOKLAMA, HIZLI ÖĞRENCİ ARAMA ---
  function renderHeroBar(state) {
    const dateEl = document.getElementById('agenda-hero-date');
    const weekEl = document.getElementById('agenda-hero-week');
    if (dateEl) dateEl.textContent = formatDateLongTR(selectedDate);

    const curWeek = typeof window.getISOWeek === 'function' ? window.getISOWeek(selectedDate) : '';
    if (weekEl) {
      weekEl.textContent = (curWeek && typeof window.formatWeekTR === 'function')
        ? window.formatWeekTR(curWeek, 'short')
        : (curWeek || 'Aktif Hafta');
    }

    updateLiveLessonIndicator(state);
    renderAttendanceSummary(state);
  }

  function updateLiveLessonIndicator(state) {
    const wrap = document.getElementById('agenda-live-lesson-status');
    const textEl = document.getElementById('agenda-live-lesson-text');
    if (!wrap || !textEl) return;

    const now = new Date();
    const jsDay = now.getDay(); // 0 Paz, 1 Pzt ... 6 Cmt
    wrap.classList.remove('is-live', 'is-break');

    if (jsDay === 0 || jsDay === 6) {
      textEl.textContent = 'Hafta sonu • İyi dinlenmeler!';
      return;
    }

    const times = (window.stateManager && typeof window.stateManager.getScheduleTimes === 'function')
      ? window.stateManager.getScheduleTimes()
      : (state.scheduleTimes || {});
    const grid = (window.stateManager && typeof window.stateManager.getScheduleGrid === 'function')
      ? window.stateManager.getScheduleGrid()
      : (state.scheduleGrid || {});
    const lessons = (window.stateManager && typeof window.stateManager.getLessons === 'function')
      ? window.stateManager.getLessons()
      : (state.definedLessons || []);
    const periods = getActivePeriods(state);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    let foundSlot = null;
    let nextSlot = null;

    for (const p of periods) {
      const slot = times[p];
      const start = slot ? parseMinutes(slot.start) : null;
      const end = slot ? parseMinutes(slot.end) : null;
      if (start === null || end === null) continue;

      const lessonId = grid[`${jsDay}-${p}`];
      const lessonObj = lessons.find(l => l.id === lessonId);
      const lessonName = lessonObj ? lessonObj.name : 'Boş Ders';

      if (nowMin >= start && nowMin < end) {
        foundSlot = { p, lessonName, rem: end - nowMin };
        break;
      }
      if (nowMin < start && !nextSlot) {
        nextSlot = { p, lessonName, rem: start - nowMin, startStr: slot.start };
      }
    }

    if (foundSlot) {
      wrap.classList.add('is-live');
      textEl.textContent = `Şu an ${formatPeriodNumber(foundSlot.p)}. Ders: ${foundSlot.lessonName} • Bitime ${foundSlot.rem} dk`;
      return;
    }

    // Öğle arası kontrolü
    const lunch = times.lunch;
    if (lunch) {
      const ls = parseMinutes(lunch.start);
      const le = parseMinutes(lunch.end);
      if (ls !== null && le !== null && nowMin >= ls && nowMin < le) {
        wrap.classList.add('is-break');
        textEl.textContent = `Öğle Arası • Ders başlamasına ${le - nowMin} dk`;
        return;
      }
    }

    if (nextSlot) {
      wrap.classList.add('is-break');
      textEl.textContent = `Teneffüs / Hazırlık • Sıradaki: ${formatPeriodNumber(nextSlot.p)}. Ders (${nextSlot.lessonName}) — ${nextSlot.rem} dk sonra`;
      return;
    }

    textEl.textContent = 'Bugünkü ders saatleri tamamlandı.';
  }

  function renderAttendanceSummary(state) {
    const pill = document.getElementById('agenda-attendance-pill');
    const txt = document.getElementById('agenda-attendance-summary');
    if (!pill || !txt) return;

    const students = getFilteredStudents(state);
    const todayStr = toLocalISO(new Date());
    const attendanceMap = state.attendance || {};
    const hasRecord = Object.prototype.hasOwnProperty.call(attendanceMap, todayStr);
    const absentIds = Array.isArray(attendanceMap[todayStr]) ? attendanceMap[todayStr].map(String) : [];

    pill.classList.remove('has-absent', 'all-present');

    if (students.length === 0) {
      txt.textContent = 'Öğrenci yok';
      return;
    }

    if (!hasRecord) {
      txt.textContent = `Yoklama Alınmadı (${students.length})`;
      return;
    }

    const absentStudents = students.filter(s => absentIds.includes(String(s.id)));
    const presentCount = students.length - absentStudents.length;

    if (absentStudents.length === 0) {
      pill.classList.add('all-present');
      txt.textContent = `Tam Mevcut (${presentCount}/${students.length})`;
    } else {
      pill.classList.add('has-absent');
      const names = absentStudents.slice(0, 2).map(s => s.name).join(', ');
      const extra = absentStudents.length > 2 ? ` +${absentStudents.length - 2}` : '';
      txt.textContent = `${presentCount}/${students.length} Mevcut • Yok: ${names}${extra}`;
    }
  }

  // --- 1. O GÜNÜN DERSLERİ: FİLM ŞERİDİ & TIKLA-GÖR KAZANIM ÇEKMECESİ ---
  function renderOutcomeDrawer(row) {
    const drawer = document.getElementById('agenda-outcome-drawer');
    if (!drawer) return;

    if (!row) {
      drawer.style.display = 'none';
      drawer.innerHTML = '';
      return;
    }

    const timeStr = (row.slot.start && row.slot.end) ? `${row.slot.start} - ${row.slot.end}` : '';
    const unitBadge = (row.plan && row.plan.unit) ? `<span class="agenda-lesson-unit">${esc(row.plan.unit)}</span>` : '';

    let outcomeHtml = '';
    if (row.plan) {
      if (row.plan.outcomes && row.plan.outcomes.length > 0) {
        outcomeHtml = `<ul class="agenda-lesson-outcomes">${row.plan.outcomes.map(o => `<li>${esc(o)}</li>`).join('')}</ul>`;
      } else if (row.plan.topics) {
        outcomeHtml = `<div class="agenda-lesson-empty-outcome">Konu: ${esc(row.plan.topics)}</div>`;
      } else {
        outcomeHtml = `<div class="agenda-lesson-empty-outcome">Bu hafta için planda kazanım metni girilmemiş.</div>`;
      }
    } else {
      outcomeHtml = `<div class="agenda-lesson-empty-outcome">Bu dersle eşleşen yıllık plan bulunamadı (Araçlar &gt; Yıllık Planlar'dan ekleyebilirsiniz).</div>`;
    }

    drawer.style.setProperty('--drawer-color', row.lesson.color || '#6366f1');
    drawer.innerHTML = `
      <div class="agenda-drawer-head">
        <div class="agenda-drawer-title">
          <span style="color: ${esc(row.lesson.color || '#6366f1')};">${esc(formatPeriodNumber(row.period))}. Ders</span>
          <span>•</span>
          <span>${esc(row.lesson.name)}</span>
          ${timeStr ? `<span style="font-size: 0.78rem; font-weight: 600; color: var(--text-muted);">(${esc(timeStr)})</span>` : ''}
          ${unitBadge}
        </div>
        <button type="button" class="agenda-drawer-close" id="agenda-drawer-close-btn" title="Kapat">
          <i data-lucide="x" style="width: 16px; height: 16px;"></i>
        </button>
      </div>
      ${outcomeHtml}
    `;
    drawer.style.display = 'block';

    const closeBtn = document.getElementById('agenda-drawer-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        selectedLessonPeriod = null;
        drawer.style.display = 'none';
        document.querySelectorAll('.agenda-film-frame.is-selected').forEach(el => el.classList.remove('is-selected'));
      });
    }
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function renderDailyLessons(state) {
    const container = document.getElementById('agenda-lessons-container');
    const drawer = document.getElementById('agenda-outcome-drawer');
    if (!container) return;

    const todayStr = toLocalISO(new Date());
    const selStr = toLocalISO(selectedDate);
    const isToday = todayStr === selStr;
    const jsDay = selectedDate.getDay(); // 0=Paz, 1..5=Hafta içi, 6=Cmt

    if (jsDay === 0 || jsDay === 6) {
      selectedLessonPeriod = null;
      if (drawer) drawer.style.display = 'none';
      container.innerHTML = `
        <div class="agenda-empty-box" style="width: 100%; flex-direction: row; justify-content: space-between; padding: 0.9rem 1.1rem;">
          <div style="display:flex;align-items:center;gap:0.65rem;text-align:left;">
            <i data-lucide="coffee" style="width: 22px; height: 22px; opacity: 0.7;"></i>
            <div>
              <strong>${DAY_NAMES_TR[jsDay]} günü için ders programı bulunmuyor.</strong>
              <div style="font-size:0.78rem;">Hafta içi günlerine geçerek ders akışını ve kazanımları inceleyebilirsiniz.</div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="agenda-jump-monday">
            Pazartesi'ye Git
          </button>
        </div>
      `;
      const jumpBtn = document.getElementById('agenda-jump-monday');
      if (jumpBtn) {
        jumpBtn.addEventListener('click', () => {
          const offset = jsDay === 6 ? 2 : 1;
          selectedDate = new Date(selectedDate.getTime());
          selectedDate.setDate(selectedDate.getDate() + offset);
          selectedLessonPeriod = null;
          const st = window.stateManager.loadState();
          renderHeroBar(st);
          renderDailyLessons(st);
          renderRoles(st);
          if (window.safeCreateIcons) window.safeCreateIcons();
        });
      }
      return;
    }

    const times = (window.stateManager && typeof window.stateManager.getScheduleTimes === 'function')
      ? window.stateManager.getScheduleTimes()
      : (state.scheduleTimes || {});
    const grid = (window.stateManager && typeof window.stateManager.getScheduleGrid === 'function')
      ? window.stateManager.getScheduleGrid()
      : (state.scheduleGrid || {});
    const lessons = (window.stateManager && typeof window.stateManager.getLessons === 'function')
      ? window.stateManager.getLessons()
      : (state.definedLessons || []);
    const periods = getActivePeriods(state);

    const weekCode = typeof window.getISOWeek === 'function' ? window.getISOWeek(selectedDate) : '';
    const planOutcomesList = (weekCode && typeof window.getAgendaPlanOutcomesForWeek === 'function')
      ? window.getAgendaPlanOutcomesForWeek(weekCode)
      : [];

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const rows = [];
    periods.forEach(p => {
      const lessonId = grid[`${jsDay}-${p}`];
      if (!lessonId) return;
      const lessonObj = lessons.find(l => l.id === lessonId);
      if (!lessonObj) return;
      const slot = times[p] || { start: '', end: '' };
      const startMin = parseMinutes(slot.start);
      const endMin = parseMinutes(slot.end);
      const isCurrent = isToday && startMin !== null && endMin !== null && nowMin >= startMin && nowMin < endMin;
      const isPast = isToday && endMin !== null && nowMin >= endMin;
      let progressPct = 0;
      let remMin = 0;
      if (isCurrent && endMin > startMin) {
        progressPct = Math.min(100, Math.max(4, Math.round(((nowMin - startMin) / (endMin - startMin)) * 100)));
        remMin = endMin - nowMin;
      }

      // Yıllık plan kazanımı eşleştir
      const normLesson = normalizeTR(lessonObj.name);
      const matchedPlan = planOutcomesList.find(pl => {
        const np = normalizeTR(pl.courseName);
        const nt = normalizeTR(pl.title);
        return (np && (np === normLesson || np.includes(normLesson) || normLesson.includes(np))) ||
               (nt && (nt === normLesson || nt.includes(normLesson) || normLesson.includes(nt)));
      });

      rows.push({
        period: p,
        periodNum: parseInt(formatPeriodNumber(p), 10) || 0,
        slot,
        lesson: lessonObj,
        isCurrent,
        isPast,
        progressPct,
        remMin,
        plan: matchedPlan || null
      });
    });

    if (rows.length === 0) {
      selectedLessonPeriod = null;
      if (drawer) drawer.style.display = 'none';
      container.innerHTML = `
        <div class="agenda-empty-box" style="width: 100%; flex-direction: row; justify-content: space-between; padding: 0.9rem 1.1rem;">
          <div style="display:flex;align-items:center;gap:0.65rem;text-align:left;">
            <i data-lucide="calendar-plus" style="width: 22px; height: 22px; opacity: 0.7;"></i>
            <div>
              <strong>${DAY_NAMES_TR[jsDay]} günü için tanımlı ders bulunamadı.</strong>
              <div style="font-size:0.78rem;">Araçlar &gt; Haftalık Ders Programı bölümünden derslerinizi tanımladığınızda burada zaman şeridi olarak görünür.</div>
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="agenda-goto-schedule">
            Ders Programını Düzenle
          </button>
        </div>
      `;
      const btn = document.getElementById('agenda-goto-schedule');
      if (btn) btn.addEventListener('click', () => openToolTarget('schedule'));
      return;
    }

    const lunch = times.lunch || null;
    const lunchStart = lunch ? parseMinutes(lunch.start) : null;
    const lunchEnd = lunch ? parseMinutes(lunch.end) : null;
    const isLunchNow = isToday && lunchStart !== null && lunchEnd !== null && nowMin >= lunchStart && nowMin < lunchEnd;
    let lunchInserted = false;

    container.innerHTML = '';
    let currentFrameEl = null;

    rows.forEach(r => {
      // 4. ders ile 5. ders arasına Öğle Arası kapsülü ekle
      if (!lunchInserted && r.periodNum >= 5 && lunch && lunch.start && lunch.end) {
        lunchInserted = true;
        const lunchEl = document.createElement('div');
        lunchEl.className = `agenda-film-lunch ${isLunchNow ? 'is-current' : ''}`;
        lunchEl.title = `Öğle Arası (${lunch.start} - ${lunch.end})`;
        lunchEl.innerHTML = `
          <span style="font-size: 1rem;">🍽️</span>
          <span>Öğle</span>
          <span style="font-size: 0.62rem; opacity: 0.85;">${esc(lunch.start)}</span>
        `;
        container.appendChild(lunchEl);
      }

      const timeStr = (r.slot.start && r.slot.end) ? `${r.slot.start} - ${r.slot.end}` : '';
      const isSelected = selectedLessonPeriod === r.period;

      let statusBadge = '';
      if (r.isCurrent) {
        statusBadge = `<span class="agenda-film-badge live">● ${r.remMin} dk</span>`;
      } else if (r.isPast) {
        statusBadge = `<span class="agenda-film-badge done">✓</span>`;
      }

      const frame = document.createElement('button');
      frame.type = 'button';
      frame.className = `agenda-film-frame ${r.isCurrent ? 'is-current' : ''} ${r.isPast ? 'is-past' : ''} ${isSelected ? 'is-selected' : ''}`;
      frame.style.setProperty('--lesson-color', r.lesson.color || '#6366f1');
      frame.setAttribute('data-period', r.period);
      frame.title = `${r.lesson.name} kazanımlarını görmek için tıklayın`;

      frame.innerHTML = `
        <div class="agenda-film-top">
          <span class="agenda-film-period">${esc(formatPeriodNumber(r.period))}. Ders</span>
          ${statusBadge}
        </div>
        <div class="agenda-film-name">${esc(r.lesson.name)}</div>
        <div class="agenda-film-hours">
          <span>${esc(timeStr)}</span>
          ${r.plan ? `<span class="agenda-film-hint">Kazanım ▾</span>` : ''}
        </div>
        ${r.isCurrent ? `<div class="agenda-film-progress"><div class="agenda-film-progress-bar" style="width: ${r.progressPct}%;"></div></div>` : ''}
      `;

      frame.addEventListener('click', () => {
        if (selectedLessonPeriod === r.period) {
          selectedLessonPeriod = null;
          frame.classList.remove('is-selected');
          renderOutcomeDrawer(null);
        } else {
          selectedLessonPeriod = r.period;
          container.querySelectorAll('.agenda-film-frame.is-selected').forEach(el => el.classList.remove('is-selected'));
          frame.classList.add('is-selected');
          renderOutcomeDrawer(r);
        }
      });

      if (r.isCurrent) currentFrameEl = frame;
      container.appendChild(frame);
    });

    // Seçili bir ders varsa çekmeceyi tazele, yoksa kapalı tut
    if (selectedLessonPeriod) {
      const selRow = rows.find(x => x.period === selectedLessonPeriod);
      renderOutcomeDrawer(selRow || null);
    } else if (drawer) {
      drawer.style.display = 'none';
    }

    // Aktif derse yumuşak odaklan
    if (currentFrameEl) {
      setTimeout(() => {
        try {
          currentFrameEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        } catch (e) {}
      }, 60);
    }
  }

  // --- 2. UYARILAR ---
  function renderAlerts(state) {
    const container = document.getElementById('agenda-alerts-container');
    const countEl = document.getElementById('agenda-alerts-count');
    if (!container) return;

    const students = getFilteredStudents(state);
    const studentMap = new Map(students.map(s => [String(s.id), s]));
    const alerts = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = toLocalISO(today);

    // A) Geciken Kitaplar
    const transactions = (state.books && Array.isArray(state.books.transactions)) ? state.books.transactions : [];
    const library = (state.books && Array.isArray(state.books.library)) ? state.books.library : [];
    const bookMap = new Map(library.map(b => [String(b.id), b]));
    const bookSettings = state.bookSettings || {};
    const defaultLimitDays = parseInt(bookSettings.maxBorrowDays || bookSettings.overdueDays || 14, 10) || 14;
    const pagesPerDay = parseFloat(bookSettings.pagesPerDay) || 0;

    let lateBooks = [];
    transactions.forEach(t => {
      if (t.status !== 'borrowed') return;
      const st = studentMap.get(String(t.studentId));
      if (!st) return;
      const borrowDate = t.borrowDate ? new Date(t.borrowDate) : null;
      if (!borrowDate || isNaN(borrowDate.getTime())) return;
      borrowDate.setHours(0, 0, 0, 0);
      const diffDays = Math.floor((today - borrowDate) / 86400000);
      const book = bookMap.get(String(t.bookId));
      let limit = defaultLimitDays;
      if (pagesPerDay > 0 && book && parseInt(book.pages, 10) > 0) {
        limit = Math.max(7, Math.ceil(parseInt(book.pages, 10) / pagesPerDay));
      }
      const overdue = diffDays - limit;
      if (overdue > 0) {
        lateBooks.push({
          studentName: `${st.name} ${st.surname}`,
          bookTitle: book ? book.title : 'Kitap',
          overdue
        });
      }
    });
    lateBooks.sort((a, b) => b.overdue - a.overdue);

    lateBooks.slice(0, 4).forEach(lb => {
      alerts.push({
        severity: 'danger',
        icon: '📚',
        title: `Geciken Kitap (${lb.overdue} gün): ${lb.studentName}`,
        desc: `"${lb.bookTitle}" teslim süresi geçti.`,
        action: () => { if (typeof window.switchTab === 'function') window.switchTab('books'); }
      });
    });
    if (lateBooks.length > 4) {
      alerts.push({
        severity: 'danger',
        icon: '📚',
        title: `+${lateBooks.length - 4} geciken kitap daha var`,
        desc: 'Tüm geciken kitapları görmek için Kitaplar sekmesine gidin.',
        action: () => { if (typeof window.switchTab === 'function') window.switchTab('books'); }
      });
    }

    // B) Yaklaşan ve Geçmiş Görevler
    const tasks = Array.isArray(state.tasks) ? state.tasks : [];
    tasks.forEach(t => {
      if (t.status !== 'active') return;
      const st = studentMap.get(String(t.studentId));
      if (!st) return;
      if (!t.dueDate) return;
      const due = new Date(t.dueDate + 'T00:00:00');
      if (isNaN(due.getTime())) return;
      const diffDays = Math.round((due - today) / 86400000);

      if (diffDays < 0) {
        alerts.push({
          severity: 'danger',
          icon: '⏰',
          title: `Geciken Görev (${Math.abs(diffDays)} gün): ${st.name} ${st.surname}`,
          desc: t.description || 'Görev teslim tarihi geçti.',
          action: () => { if (typeof window.switchTab === 'function') window.switchTab('tasks'); }
        });
      } else if (diffDays <= 3) {
        const whenTxt = diffDays === 0 ? 'Bugün son gün' : (diffDays === 1 ? 'Yarın son gün' : `${diffDays} gün kaldı`);
        alerts.push({
          severity: 'warning',
          icon: '📌',
          title: `Yaklaşan Görev (${whenTxt}): ${st.name} ${st.surname}`,
          desc: t.description || 'Görev teslimi yaklaşıyor.',
          action: () => { if (typeof window.switchTab === 'function') window.switchTab('tasks'); }
        });
      }
    });

    // C) Kontrol Bekleyen Güncel Ödevler (son 14 gün)
    const homeworks = Array.isArray(state.homeworks) ? state.homeworks : [];
    let pendingHwCount = 0;
    let latestPendingHwTitle = '';
    homeworks.forEach(hw => {
      const hwDateIso = normalizeIsoDateStr(hw && (hw.dueDate || hw.date));
      if (!hwDateIso) return;
      const hwDate = new Date(hwDateIso + 'T00:00:00');
      if (isNaN(hwDate.getTime())) return;
      const age = Math.floor((today - hwDate) / 86400000);
      if (age >= 0 && age <= 14) {
        const checkedCount = students.filter(s => {
          const stVal = hw.status ? (hw.status[s.id] ?? hw.status[String(s.id)]) : undefined;
          return stVal !== undefined && stVal !== '' && stVal !== 'none';
        }).length;
        if (students.length > 0 && checkedCount < students.length) {
          pendingHwCount++;
          if (!latestPendingHwTitle) latestPendingHwTitle = hw.title || hw.lesson || 'Ödev';
        }
      }
    });
    if (pendingHwCount > 0) {
      alerts.push({
        severity: 'warning',
        icon: '📝',
        title: `${pendingHwCount} ödevde kontrol bekleyen öğrenci var`,
        desc: `Örn: "${latestPendingHwTitle}" — Ödevler sekmesinden tamamlayabilirsiniz.`,
        action: () => { if (typeof window.switchTab === 'function') window.switchTab('homework'); }
      });
    }

    // D) Bugünkü Yoklama Alınmadıysa (Hafta İçi)
    const dow = today.getDay();
    const hasTodayAtt = state.attendance && Object.prototype.hasOwnProperty.call(state.attendance, todayStr);
    if (dow >= 1 && dow <= 5 && students.length > 0 && !hasTodayAtt) {
      alerts.push({
        severity: 'info',
        icon: '✅',
        title: 'Bugünkü yoklama henüz alınmadı',
        desc: 'Tek tıkla yoklama penceresini açıp hızlıca kaydedebilirsiniz.',
        action: () => { if (typeof window.openAttendanceModal === 'function') window.openAttendanceModal(); }
      });
    }

    if (countEl) {
      countEl.textContent = alerts.length > 0
        ? `${alerts.length} aktif bildirim`
        : 'Her şey yolunda';
    }

    if (alerts.length === 0) {
      container.innerHTML = `
        <div class="agenda-empty-box">
          <i data-lucide="check-circle-2" style="width: 28px; height: 28px; color: #10b981;"></i>
          <strong>Bekleyen acil uyarınız yok!</strong>
          <span>Geciken kitap, yaklaşan görev veya eksik yoklama bulunmuyor.</span>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    alerts.forEach(a => {
      const el = document.createElement('div');
      el.className = `agenda-alert-item severity-${a.severity}`;
      el.innerHTML = `
        <span class="agenda-alert-badge">${a.icon}</span>
        <div class="agenda-alert-content">
          <div class="agenda-alert-title">${esc(a.title)}</div>
          <div class="agenda-alert-desc">${esc(a.desc)}</div>
        </div>
      `;
      el.addEventListener('click', () => {
        if (typeof a.action === 'function') a.action();
      });
      container.appendChild(el);
    });
  }

  // --- 3. ÖĞRENCİ GÖREVLERİ (BAŞKAN, YARDIMCI, GÜNÜN NÖBETÇİLERİ) ---
  function renderRoles(state) {
    const container = document.getElementById('agenda-roles-container');
    if (!container) return;

    const students = state.students || [];
    const branchKey = getActiveBranchFilter(state);
    const leaders = (window.stateManager && typeof window.stateManager.getClassLeaders === 'function')
      ? window.stateManager.getClassLeaders(branchKey)
      : { presidentId: null, vicePresidentId: null };

    const pres = leaders.presidentId ? students.find(s => String(s.id) === String(leaders.presidentId)) : null;
    const vp = leaders.vicePresidentId ? students.find(s => String(s.id) === String(leaders.vicePresidentId)) : null;

    // Günün nöbetçileri (seçili tarih veya bugün)
    const roster = (window.stateManager && typeof window.stateManager.getDutyRoster === 'function')
      ? window.stateManager.getDutyRoster()
      : state.dutyRoster;
    const targetDateStr = toLocalISO(selectedDate);
    let dutyStudents = [];
    if (roster && Array.isArray(roster.assignments)) {
      const assign = roster.assignments.find(a => a && a.date === targetDateStr);
      if (assign) {
        const ids = Array.isArray(assign.studentIds)
          ? assign.studentIds
          : [assign.student1Id, assign.student2Id].filter(Boolean);
        dutyStudents = ids.map(id => students.find(s => String(s.id) === String(id))).filter(Boolean);
      }
    }

    const renderLeaderCard = (st, tag, emptyText) => {
      if (!st) {
        return `
          <div class="agenda-role-card" data-open-leaders="1">
            <span class="agenda-role-avatar">+</span>
            <div class="agenda-role-info">
              <span class="agenda-role-tag">${esc(tag)}</span>
              <span class="agenda-role-name" style="color: var(--text-muted); font-weight: 500;">${esc(emptyText)}</span>
            </div>
          </div>
        `;
      }
      return `
        <div class="agenda-role-card" data-student-id="${esc(st.id)}" title="Öğrenci detayını aç">
          ${renderAvatarHtml(st, 'agenda-role-avatar')}
          <div class="agenda-role-info">
            <span class="agenda-role-tag">${esc(tag)}</span>
            <span class="agenda-role-name">${esc(st.name)} ${esc(st.surname)}</span>
          </div>
        </div>
      `;
    };

    let dutyHtml = '';
    if (dutyStudents.length > 0) {
      dutyHtml = `
        <div class="agenda-leaders-grid">
          ${dutyStudents.map((st, idx) => `
            <div class="agenda-role-card duty" data-student-id="${esc(st.id)}" title="Öğrenci detayını aç">
              ${renderAvatarHtml(st, 'agenda-role-avatar')}
              <div class="agenda-role-info">
                <span class="agenda-role-tag" style="color: #0284c7;">Nöbetçi ${idx + 1}</span>
                <span class="agenda-role-name">${esc(st.name)} ${esc(st.surname)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      dutyHtml = `
        <div class="agenda-empty-box" style="padding: 0.9rem;">
          <span>${targetDateStr === toLocalISO(new Date()) ? 'Bugün' : formatDateLongTR(selectedDate)} için nöbetçi kaydı yok.</span>
          <button type="button" class="btn btn-secondary btn-sm" id="agenda-goto-duty" style="margin-top: 0.25rem;">
            Nöbet Listesini Aç
          </button>
        </div>
      `;
    }

    container.innerHTML = `
      <div>
        <div class="agenda-roles-sublabel">
          <span>👑 Sınıf Yönetimi</span>
        </div>
        <div class="agenda-leaders-grid">
          ${renderLeaderCard(pres, 'Sınıf Başkanı', 'Belirlemek için tıkla')}
          ${renderLeaderCard(vp, 'Başkan Yrd.', 'Belirlemek için tıkla')}
        </div>
      </div>

      <div>
        <div class="agenda-roles-sublabel">
          <span>🛡️ Günün Nöbetçi Öğrencileri</span>
          <span style="font-weight: 600; text-transform: none;">${selectedDate.getDate()} ${MONTH_NAMES_TR[selectedDate.getMonth()]}</span>
        </div>
        ${dutyHtml}
      </div>
    `;

    container.querySelectorAll('[data-open-leaders="1"]').forEach(el => {
      el.addEventListener('click', () => {
        if (typeof window.openClassLeadersModal === 'function') window.openClassLeadersModal();
      });
    });
    container.querySelectorAll('[data-student-id]').forEach(el => {
      el.addEventListener('click', () => {
        const sid = el.getAttribute('data-student-id');
        if (sid && typeof window.openStudentDetailModal === 'function') window.openStudentDetailModal(sid);
      });
    });
    const dutyBtn = document.getElementById('agenda-goto-duty');
    if (dutyBtn) {
      dutyBtn.addEventListener('click', () => {
        if (typeof window.switchTab === 'function') window.switchTab('tools');
      });
    }
  }

  // --- 4. BAŞARI TABLOSU ---
  function isInPeriod(dateStr, weekId) {
    if (lbPeriod === 'all') return true;
    const isoDate = normalizeIsoDateStr(dateStr);
    const now = new Date();
    if (lbPeriod === 'week') {
      const curWeek = typeof window.getISOWeek === 'function' ? window.getISOWeek(now) : '';
      const normCur = typeof window.normalizeWeekId === 'function' ? window.normalizeWeekId(curWeek) : curWeek;
      if (weekId) {
        const normW = typeof window.normalizeWeekId === 'function' ? window.normalizeWeekId(weekId) : weekId;
        return normW === normCur;
      }
      if (!isoDate) return false;
      const w = typeof window.getISOWeek === 'function' ? window.getISOWeek(isoDate) : '';
      const normW = typeof window.normalizeWeekId === 'function' ? window.normalizeWeekId(w) : w;
      return normW === normCur;
    }
    if (lbPeriod === 'month') {
      const yyyyMM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (isoDate) {
        return isoDate.startsWith(yyyyMM);
      }
      if (weekId) {
        const normW = typeof window.normalizeWeekId === 'function' ? window.normalizeWeekId(weekId) : String(weekId);
        const m = String(normW).match(/^(\d{4})-W(\d{1,2})$/i);
        if (m && typeof window.getDayInWeek === 'function') {
          const yr = parseInt(m[1], 10);
          const wk = parseInt(m[2], 10);
          const monIso = toLocalISO(window.getDayInWeek(yr, wk, 1));
          const sunIso = toLocalISO(window.getDayInWeek(yr, wk, 7));
          return monIso.startsWith(yyyyMM) || sunIso.startsWith(yyyyMM);
        }
      }
      return false;
    }
    return true;
  }

  function renderLeaderboard(state) {
    const container = document.getElementById('agenda-leaderboard-container');
    if (!container) return;

    const students = getFilteredStudents(state);
    if (students.length === 0) {
      container.innerHTML = `<div class="agenda-empty-box"><span>Sıralama için henüz öğrenci eklenmemiş.</span></div>`;
      return;
    }

    let ranked = [];

    if (lbCategory === 'points') {
      const perfs = Array.isArray(state.performance) ? state.performance : [];
      ranked = students.map(st => {
        let sum = 0;
        perfs.forEach(p => {
          if (String(p.studentId) !== String(st.id)) return;
          if (!isInPeriod(p.date, p.weekId)) return;
          sum += (parseFloat(p.point) || 0);
        });
        return { student: st, score: sum, label: `${sum} Puan`, meta: `No: ${st.number || '-'}` };
      }).filter(x => x.score > 0);
    } else if (lbCategory === 'books') {
      const txs = (state.books && Array.isArray(state.books.transactions)) ? state.books.transactions : [];
      const libMap = new Map(((state.books && state.books.library) || []).map(b => [String(b.id), b]));
      ranked = students.map(st => {
        let count = 0;
        let pages = 0;
        txs.forEach(t => {
          if (String(t.studentId) !== String(st.id) || t.status !== 'returned') return;
          const dStr = t.returnDate || t.borrowDate;
          if (!isInPeriod(dStr, null)) return;
          count++;
          const bk = libMap.get(String(t.bookId));
          if (bk && parseInt(bk.pages, 10) > 0) pages += parseInt(bk.pages, 10);
        });
        return {
          student: st,
          score: count * 10000 + pages,
          label: `${count} Kitap`,
          meta: pages > 0 ? `${pages} sayfa okudu` : `No: ${st.number || '-'}`
        };
      }).filter(x => x.score > 0);
    } else if (lbCategory === 'homework') {
      const hws = (Array.isArray(state.homeworks) ? state.homeworks : []).filter(h => h && isInPeriod(h.dueDate || h.date || h.createdAt, h.weekId));
      ranked = students.map(st => {
        let done = 0;
        let total = 0;
        hws.forEach(h => {
          const s = h.status ? (h.status[st.id] ?? h.status[String(st.id)]) : undefined;
          if (!s || s === 'none' || s === 'excused') return;
          total++;
          if (s === 'completed') done++;
        });
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        return {
          student: st,
          score: done > 0 ? (pct * 1000 + done) : 0,
          label: `%${pct}`,
          meta: `${done}/${total} ödev tamamlandı`
        };
      }).filter(x => x.score > 0);
    } else if (lbCategory === 'exam') {
      const exams = (Array.isArray(state.weeklyEvaluations) ? state.weeklyEvaluations : []).filter(e => e && isInPeriod(e.date || e.createdAt, e.weekId));
      ranked = students.map(st => {
        let sum = 0;
        let cnt = 0;
        exams.forEach(e => {
          const rawScore = (e.examScores && (e.examScores[st.id] ?? e.examScores[String(st.id)]))
            ?? (e.studentResults && ((e.studentResults[st.id] && e.studentResults[st.id].score) ?? (e.studentResults[String(st.id)] && e.studentResults[String(st.id)].score)));
          if (rawScore !== undefined && rawScore !== null && rawScore !== '') {
            const v = parseFloat(rawScore);
            if (!isNaN(v)) { sum += v; cnt++; }
          }
        });
        const avg = cnt > 0 ? Math.round(sum / cnt) : 0;
        return {
          student: st,
          score: cnt > 0 ? avg : 0,
          label: `${avg} Ort.`,
          meta: `${cnt} sınav değerlendirmesi`
        };
      }).filter(x => x.score > 0);
    }

    ranked.sort((a, b) => b.score - a.score || a.student.name.localeCompare(b.student.name, 'tr'));
    const top = ranked.slice(0, 5);

    if (top.length === 0) {
      container.innerHTML = `
        <div class="agenda-empty-box">
          <i data-lucide="trophy" style="width: 26px; height: 26px; opacity: 0.5;"></i>
          <span>Seçili dönem ve kategoride henüz veri oluşmamış.</span>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    top.forEach((item, idx) => {
      const rankCls = idx === 0 ? 'r1' : (idx === 1 ? 'r2' : (idx === 2 ? 'r3' : ''));
      const row = document.createElement('div');
      row.className = 'agenda-lb-row';
      row.innerHTML = `
        <span class="agenda-lb-rank ${rankCls}">${idx + 1}</span>
        ${renderAvatarHtml(item.student, 'agenda-lb-avatar')}
        <div class="agenda-lb-info">
          <div class="agenda-lb-name">${esc(item.student.name)} ${esc(item.student.surname)}</div>
          <div class="agenda-lb-meta">${esc(item.meta)}</div>
        </div>
        <span class="agenda-lb-value">${esc(item.label)}</span>
      `;
      row.addEventListener('click', () => {
        if (typeof window.openStudentDetailModal === 'function') {
          window.openStudentDetailModal(item.student.id);
        }
      });
      container.appendChild(row);
    });
  }

  // --- 5. KISAYOLLARIM ---
  function getShortcutIconByType(type, customIcon) {
    if (customIcon) return customIcon;
    switch (type) {
      case 'notebook': return 'book-text';
      case 'textbook': return 'book-open';
      case 'plan': return 'calendar-range';
      case 'document': return 'file-text';
      case 'url': return 'external-link';
      case 'tool': return 'wrench';
      default: return 'bookmark';
    }
  }

  function getShortcutSubtitleByType(type) {
    switch (type) {
      case 'notebook': return 'Defter';
      case 'textbook': return 'Ders Kitabı (PDF)';
      case 'plan': return 'Yıllık Plan';
      case 'document': return 'Belge';
      case 'url': return 'Web Bağlantısı';
      case 'tool': return 'Sınıf Aracı';
      default: return 'Kısayol';
    }
  }

  function openToolTarget(toolId) {
    switch (toolId) {
      case 'timer':
        if (typeof window.openTimerModal === 'function') window.openTimerModal();
        break;
      case 'quick-caller':
        if (typeof window.openQuickCallerModal === 'function') window.openQuickCallerModal();
        break;
      case 'attendance':
        if (typeof window.openAttendanceModal === 'function') window.openAttendanceModal();
        break;
      case 'schedule':
        if (typeof window.switchTab === 'function') window.switchTab('tools');
        setTimeout(() => { const b = document.getElementById('btn-launch-schedule'); if (b) b.click(); }, 80);
        break;
      case 'plans':
        if (typeof window.switchTab === 'function') window.switchTab('tools');
        setTimeout(() => { const b = document.getElementById('btn-launch-plans'); if (b) b.click(); }, 80);
        break;
      case 'daily-plans':
        if (typeof window.switchTab === 'function') window.switchTab('tools');
        setTimeout(() => { const b = document.getElementById('btn-launch-daily-plans'); if (b) b.click(); }, 80);
        break;
      case 'seating':
        if (typeof window.switchTab === 'function') window.switchTab('tools');
        setTimeout(() => { const b = document.getElementById('btn-launch-seating'); if (b) b.click(); }, 80);
        break;
      default:
        if (typeof window.switchTab === 'function') window.switchTab(toolId);
        break;
    }
  }

  function executeShortcut(sc) {
    if (!sc) return;
    if (sc.type === 'notebook') {
      if (typeof window.openNotebookById === 'function') {
        const ok = window.openNotebookById(sc.targetId);
        if (!ok && toastFn) toastFn('Bu defter artık mevcut değil.', 'warning');
      }
    } else if (sc.type === 'textbook') {
      if (typeof window.openTextbookById === 'function') {
        window.openTextbookById(sc.targetId);
      }
    } else if (sc.type === 'plan') {
      if (typeof window.switchTab === 'function') window.switchTab('tools');
      setTimeout(() => {
        if (typeof window.openPlansView === 'function') window.openPlansView();
        if (typeof window.showPlanDetail === 'function' && sc.targetId) {
          setTimeout(() => window.showPlanDetail(sc.targetId), 120);
        }
      }, 80);
    } else if (sc.type === 'document') {
      if (typeof window.openDocumentById === 'function') {
        const ok = window.openDocumentById(sc.targetId);
        if (!ok && toastFn) toastFn('Bu belge bulunamadı.', 'warning');
      }
    } else if (sc.type === 'tool') {
      openToolTarget(sc.targetId);
    } else if (sc.type === 'url') {
      const safeUrl = (sc.url && /^https?:\/\//i.test(sc.url)) ? sc.url : (`https://${sc.url || ''}`);
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    }
  }

  async function renderShortcuts() {
    const container = document.getElementById('agenda-shortcuts-container');
    if (!container) return;

    const shortcuts = (window.stateManager && typeof window.stateManager.getAgendaShortcuts === 'function')
      ? window.stateManager.getAgendaShortcuts()
      : [];

    if (shortcuts.length === 0) {
      container.innerHTML = `
        <div class="agenda-empty-box" style="grid-column: 1 / -1;">
          <i data-lucide="bookmark-plus" style="width: 28px; height: 28px; opacity: 0.6;"></i>
          <strong>Henüz kısayol eklemediniz.</strong>
          <span>Sık kullandığınız ders kitaplarını, defterleri, planları veya EBA/e-Okul bağlantılarını buraya sabitleyebilirsiniz.</span>
        </div>
      `;
      return;
    }

    // Defterler (Ders Materyalleri ile birebir aynı kapak renk sırası)
    const allNotebooks = (window.stateManager && typeof window.stateManager.getNotebooks === 'function')
      ? [...window.stateManager.getNotebooks()].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      : [];
    const coverColors = ['cover-indigo', 'cover-cyan', 'cover-emerald', 'cover-rose', 'cover-amber', 'cover-violet'];

    // Ders kitapları varsa kapaklarını IndexedDB'den çek
    const hasTextbooks = shortcuts.some(s => s.type === 'textbook');
    let textbookMap = new Map();
    if (hasTextbooks && typeof window.getTextbooksListForAgenda === 'function') {
      try {
        const pdfs = await window.getTextbooksListForAgenda();
        textbookMap = new Map((pdfs || []).map(p => [String(p.id), p]));
      } catch (e) {}
    }

    container.innerHTML = '';
    shortcuts.forEach(sc => {
      const bindDelete = (btn) => {
        if (!btn) return;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (window.stateManager) {
            window.stateManager.removeAgendaShortcut(sc.id);
            renderShortcuts();
            if (toastFn) toastFn('Kısayol kaldırıldı.', 'info');
          }
        });
      };

      // 1. DEFTER KISAYOLU — Ders Materyalleri 3D Defter Kapağı ile birebir aynı
      if (sc.type === 'notebook') {
        const nbIdx = allNotebooks.findIndex(n => String(n.id) === String(sc.targetId));
        const nb = nbIdx >= 0 ? allNotebooks[nbIdx] : null;
        const colorClass = coverColors[(nbIdx >= 0 ? nbIdx : 0) % coverColors.length];
        const typeText = nb && nb.type === 'grid' ? 'Kareli' : 'Çizgili';
        const topicsCount = nb && Array.isArray(nb.topics) ? nb.topics.length : 1;

        const card = document.createElement('div');
        card.className = `notebook-cover-card ${colorClass} agenda-sc-notebook`;
        card.title = sc.title || (nb ? nb.title : 'Defter');
        card.innerHTML = `
          <button type="button" class="agenda-sc-del-floating" title="Kısayolu Kaldır">
            <i data-lucide="x" style="width: 13px; height: 13px;"></i>
          </button>
          <div class="notebook-cover-label">
            <div class="notebook-cover-title">${esc(sc.title || (nb ? nb.title : 'Defter'))}</div>
            <div class="notebook-cover-meta">
              <i data-lucide="book-open" style="width: 11px; height: 11px;"></i>
              <span>${topicsCount} Konu • ${typeText}</span>
            </div>
          </div>
        `;
        bindDelete(card.querySelector('.agenda-sc-del-floating'));
        card.addEventListener('click', () => executeShortcut(sc));
        container.appendChild(card);
        return;
      }

      // 2. DERS KİTABI KISAYOLU — Ders Materyalleri Kitap Kapağı ile birebir aynı
      if (sc.type === 'textbook') {
        const pdf = textbookMap.get(String(sc.targetId)) || null;
        const savedPage = (pdf && pdf.savedPage) ? pdf.savedPage : 1;
        const displayTitle = sc.title || (pdf ? pdf.name : 'Ders Kitabı');
        const hasCover = !!(pdf && pdf.cover);

        const card = document.createElement('div');
        card.className = hasCover ? 'agenda-sc-textbook has-cover-only' : 'agenda-sc-textbook';
        card.title = `${displayTitle} (Sayfa ${savedPage})`;

        if (hasCover) {
          card.innerHTML = `
            <button type="button" class="agenda-sc-del-floating" title="Kısayolu Kaldır">
              <i data-lucide="x" style="width: 13px; height: 13px;"></i>
            </button>
            <img src="${pdf.cover}" alt="${esc(displayTitle)}" class="agenda-sc-book-cover-full">
            <span class="agenda-sc-book-page-pill">
              <i data-lucide="bookmark" style="width: 10px; height: 10px;"></i>
              <span>S.${savedPage}</span>
            </span>
          `;
        } else {
          card.innerHTML = `
            <button type="button" class="agenda-sc-del-floating" title="Kısayolu Kaldır">
              <i data-lucide="x" style="width: 13px; height: 13px;"></i>
            </button>
            <div class="agenda-sc-book-cover">
              <div class="agenda-sc-book-cover-fallback"><i data-lucide="file-text"></i></div>
            </div>
            <div class="agenda-sc-book-title">${esc(displayTitle)}</div>
            <div class="agenda-sc-book-page">
              <i data-lucide="bookmark" style="width: 11px; height: 11px;"></i>
              <span>Sayfa ${savedPage}</span>
            </div>
          `;
        }
        bindDelete(card.querySelector('.agenda-sc-del-floating'));
        card.addEventListener('click', () => executeShortcut(sc));
        container.appendChild(card);
        return;
      }

      // 3. DİĞER KISAYOLLAR (Plan, Belge, Araç, Web Linki)
      const card = document.createElement('div');
      card.className = 'agenda-shortcut-card';
      card.style.setProperty('--sc-color', sc.color || '#6366f1');
      const iconName = getShortcutIconByType(sc.type, sc.icon);
      const subText = sc.subtitle || getShortcutSubtitleByType(sc.type);

      card.innerHTML = `
        <div class="agenda-sc-top">
          <span class="agenda-sc-icon"><i data-lucide="${esc(iconName)}"></i></span>
          <button type="button" class="agenda-sc-del" title="Kısayolu Kaldır">
            <i data-lucide="x" style="width: 14px; height: 14px;"></i>
          </button>
        </div>
        <div class="agenda-sc-title">${esc(sc.title)}</div>
        <div class="agenda-sc-sub">${esc(subText)}</div>
      `;

      bindDelete(card.querySelector('.agenda-sc-del'));
      card.addEventListener('click', () => executeShortcut(sc));
      container.appendChild(card);
    });

    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  async function populateShortcutTargets(type) {
    const targetGroup = document.getElementById('agenda-sc-target-group');
    const targetSelect = document.getElementById('agenda-sc-target');
    const targetLabel = document.getElementById('agenda-sc-target-label');
    const urlGroup = document.getElementById('agenda-sc-url-group');
    const titleInput = document.getElementById('agenda-sc-title');
    if (!targetSelect) return;

    if (type === 'url') {
      if (targetGroup) targetGroup.style.display = 'none';
      if (urlGroup) urlGroup.style.display = 'block';
      return;
    }

    if (targetGroup) targetGroup.style.display = 'block';
    if (urlGroup) urlGroup.style.display = 'none';

    const state = window.stateManager ? window.stateManager.loadState() : {};
    let items = [];

    if (type === 'notebook') {
      if (targetLabel) targetLabel.textContent = 'Defter Seçin';
      items = (state.notebooks || []).map(nb => ({ id: nb.id, label: nb.title || nb.name || 'Defter' }));
    } else if (type === 'textbook') {
      if (targetLabel) targetLabel.textContent = 'Ders Kitabı (PDF) Seçin';
      targetSelect.innerHTML = '<option value="">Yükleniyor...</option>';
      const pdfs = (typeof window.getTextbooksListForAgenda === 'function')
        ? await window.getTextbooksListForAgenda()
        : [];
      items = pdfs.map(p => ({ id: p.id, label: p.name }));
    } else if (type === 'plan') {
      if (targetLabel) targetLabel.textContent = 'Yıllık Plan Seçin';
      items = (state.plans || []).map(p => ({ id: p.id, label: p.courseName || p.title || 'Plan' }));
    } else if (type === 'document') {
      if (targetLabel) targetLabel.textContent = 'Belge Seçin';
      items = (state.documents || []).map(d => ({ id: d.id, label: d.title || d.fileName || 'Belge' }));
    } else if (type === 'tool') {
      if (targetLabel) targetLabel.textContent = 'Araç veya Sayfa Seçin';
      items = TOOL_SHORTCUTS.map(t => ({ id: t.id, label: t.label }));
    }

    if (items.length === 0) {
      targetSelect.innerHTML = '<option value="">Bu kategoride kayıtlı öğe bulunamadı</option>';
    } else {
      targetSelect.innerHTML = items.map(it => `<option value="${esc(it.id)}">${esc(it.label)}</option>`).join('');
      if (titleInput && !titleInput.dataset.userEdited) {
        titleInput.value = items[0].label;
      }
    }
  }

  // --- 6. ÖĞRETMEN NOTLARI (İĞNELİ KAĞIT PANOSU) ---
  function renderNotes() {
    const container = document.getElementById('agenda-notes-container');
    if (!container) return;

    const notes = (window.stateManager && typeof window.stateManager.getAgendaNotes === 'function')
      ? window.stateManager.getAgendaNotes()
      : [];

    if (notes.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 0.35rem; padding: 1.4rem 0.75rem; color: var(--text-muted); font-size: 0.82rem;">
          <i data-lucide="sticky-note" style="width: 26px; height: 26px; opacity: 0.45;"></i>
          <span>Not panonuz şu an boş.</span>
          <span style="font-size: 0.76rem; opacity: 0.85;">Sağ üstteki <strong>+ Not Ekle</strong> butonuyla renkli not kağıtları iğneleyebilirsiniz.</span>
        </div>
      `;
      if (window.safeCreateIcons) window.safeCreateIcons();
      return;
    }

    const tilts = ['-1.3deg', '1.1deg', '-0.7deg', '1.4deg', '-1.1deg', '0.8deg'];
    container.innerHTML = '';

    notes.forEach((note, idx) => {
      const card = document.createElement('div');
      card.className = 'agenda-sticky-note';
      card.style.setProperty('--note-bg', note.color || '#fef08a');
      card.style.setProperty('--note-tilt', tilts[idx % tilts.length]);

      let dateLabel = '';
      if (note.createdAt) {
        const d = new Date(note.createdAt);
        if (!isNaN(d.getTime())) {
          dateLabel = `${d.getDate()} ${MONTH_NAMES_TR[d.getMonth()].slice(0, 3)}`;
        }
      }

      card.innerHTML = `
        <span class="agenda-note-pin" aria-hidden="true"></span>
        <button type="button" class="agenda-sticky-del" title="Not Kağıdını Sil">
          <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
        </button>
        <div class="agenda-sticky-text">${esc(note.text)}</div>
        ${dateLabel ? `<div class="agenda-sticky-date">${esc(dateLabel)}</div>` : ''}
      `;

      card.querySelector('.agenda-sticky-del').addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.stateManager) {
          window.stateManager.deleteAgendaNote(note.id);
          renderNotes();
          if (toastFn) toastFn('Not kağıdı silindi.', 'info');
        }
      });

      container.appendChild(card);
    });

    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  // --- HIZLI ÖĞRENCİ ARAMA ---
  function setupQuickStudentSearch() {
    const input = document.getElementById('agenda-student-search');
    const dropdown = document.getElementById('agenda-student-dropdown');
    if (!input || !dropdown) return;

    const updateDropdown = () => {
      const q = input.value.toLocaleLowerCase('tr-TR').trim();
      if (!q) {
        dropdown.style.display = 'none';
        return;
      }
      const state = window.stateManager ? window.stateManager.loadState() : {};
      const students = getFilteredStudents(state);
      const matches = students.filter(s => {
        const full = `${s.name} ${s.surname}`.toLocaleLowerCase('tr-TR');
        return full.includes(q) || String(s.number || '').includes(q);
      }).slice(0, 8);

      if (matches.length === 0) {
        dropdown.innerHTML = '<div style="padding:0.65rem;font-size:0.82rem;color:var(--text-muted);text-align:center;">Öğrenci bulunamadı.</div>';
      } else {
        dropdown.innerHTML = '';
        matches.forEach(st => {
          const item = document.createElement('div');
          item.className = 'agenda-student-opt';
          item.innerHTML = `
            ${renderAvatarHtml(st, 'agenda-student-opt-avatar')}
            <div style="min-width:0;flex:1;">
              <div style="font-size:0.85rem;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(st.name)} ${esc(st.surname)}</div>
              <div style="font-size:0.73rem;color:var(--text-muted);">No: ${esc(st.number || '-')}${st.branch ? ' • ' + esc(st.branch) : ''}</div>
            </div>
          `;
          item.addEventListener('click', () => {
            dropdown.style.display = 'none';
            input.value = '';
            if (typeof window.openStudentDetailModal === 'function') {
              window.openStudentDetailModal(st.id);
            }
          });
          dropdown.appendChild(item);
        });
      }
      dropdown.style.display = 'block';
    };

    input.addEventListener('input', updateDropdown);
    input.addEventListener('focus', updateDropdown);
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.agenda-quick-search-wrap')) {
        dropdown.style.display = 'none';
      }
    });
  }

  const AGENDA_LAYOUT_STORAGE_KEY = 'sinif_asistani_agenda_card_layout_v1';
  const DEFAULT_AGENDA_LAYOUT = {
    main: ['agenda-card-leaderboard', 'agenda-card-shortcuts'],
    side: ['agenda-card-roles', 'agenda-card-notes']
  };
  const ALL_AGENDA_CARD_IDS = [
    'agenda-card-leaderboard',
    'agenda-card-shortcuts',
    'agenda-card-roles',
    'agenda-card-notes'
  ];

  function loadAgendaCardLayout() {
    try {
      const raw = localStorage.getItem(AGENDA_LAYOUT_STORAGE_KEY);
      if (!raw) return { main: [...DEFAULT_AGENDA_LAYOUT.main], side: [...DEFAULT_AGENDA_LAYOUT.side] };
      const parsed = JSON.parse(raw);
      const used = new Set();
      const main = (Array.isArray(parsed.main) ? parsed.main : []).filter(id => {
        if (!ALL_AGENDA_CARD_IDS.includes(id) || used.has(id)) return false;
        used.add(id);
        return true;
      });
      const side = (Array.isArray(parsed.side) ? parsed.side : []).filter(id => {
        if (!ALL_AGENDA_CARD_IDS.includes(id) || used.has(id)) return false;
        used.add(id);
        return true;
      });
      ALL_AGENDA_CARD_IDS.forEach(id => {
        if (!used.has(id)) {
          if (DEFAULT_AGENDA_LAYOUT.main.includes(id)) main.push(id);
          else side.push(id);
        }
      });
      return { main, side };
    } catch (e) {
      return { main: [...DEFAULT_AGENDA_LAYOUT.main], side: [...DEFAULT_AGENDA_LAYOUT.side] };
    }
  }

  function applyAgendaCardLayout() {
    const colMain = document.getElementById('agenda-col-main');
    const colSide = document.getElementById('agenda-col-side');
    if (!colMain || !colSide) return;
    const layout = loadAgendaCardLayout();
    layout.main.forEach(id => {
      const el = document.getElementById(id);
      if (el) colMain.appendChild(el);
    });
    layout.side.forEach(id => {
      const el = document.getElementById(id);
      if (el) colSide.appendChild(el);
    });
  }

  function saveAgendaCardLayout() {
    const colMain = document.getElementById('agenda-col-main');
    const colSide = document.getElementById('agenda-col-side');
    if (!colMain || !colSide) return;
    const getIds = (col) => Array.from(col.children)
      .filter(el => el.classList && el.classList.contains('agenda-card') && ALL_AGENDA_CARD_IDS.includes(el.id))
      .map(el => el.id);
    try {
      localStorage.setItem(AGENDA_LAYOUT_STORAGE_KEY, JSON.stringify({
        main: getIds(colMain),
        side: getIds(colSide)
      }));
    } catch (e) {}
  }

  function setupAgendaCardDragAndDrop() {
    const colMain = document.getElementById('agenda-col-main');
    const colSide = document.getElementById('agenda-col-side');
    if (!colMain || !colSide) return;
    const columns = [colMain, colSide];
    let draggedCard = null;

    const clearVisualMarkers = () => {
      ALL_AGENDA_CARD_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('drag-over-top', 'drag-over-bottom');
      });
      columns.forEach(col => col.classList.remove('agenda-col-drop-active'));
    };

    ALL_AGENDA_CARD_IDS.forEach(id => {
      const card = document.getElementById(id);
      if (!card) return;

      card.addEventListener('pointerdown', (e) => {
        const inHandle = !!e.target.closest('.agenda-card-drag-handle');
        const inHeader = !!e.target.closest('.agenda-card-header');
        const inInteractive = !!e.target.closest('button, a, input, select, textarea, label');
        if ((inHandle || inHeader) && !inInteractive) {
          card.setAttribute('draggable', 'true');
        } else {
          card.removeAttribute('draggable');
        }
      });

      card.addEventListener('pointerup', () => {
        if (!card.classList.contains('is-dragging')) {
          card.removeAttribute('draggable');
        }
      });

      card.addEventListener('dragstart', (e) => {
        draggedCard = card;
        card.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', card.id);
        }
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('is-dragging');
        card.removeAttribute('draggable');
        draggedCard = null;
        clearVisualMarkers();
      });

      card.addEventListener('dragover', (e) => {
        if (!draggedCard || draggedCard === card) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        clearVisualMarkers();
        const rect = card.getBoundingClientRect();
        const isTop = (e.clientY - rect.top) < (rect.height / 2);
        card.classList.add(isTop ? 'drag-over-top' : 'drag-over-bottom');
      });

      card.addEventListener('dragleave', (e) => {
        if (!card.contains(e.relatedTarget)) {
          card.classList.remove('drag-over-top', 'drag-over-bottom');
        }
      });

      card.addEventListener('drop', (e) => {
        if (!draggedCard || draggedCard === card) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = card.getBoundingClientRect();
        const isTop = (e.clientY - rect.top) < (rect.height / 2);
        const parentCol = card.parentElement;
        if (parentCol) {
          if (isTop) {
            parentCol.insertBefore(draggedCard, card);
          } else {
            parentCol.insertBefore(draggedCard, card.nextSibling);
          }
          saveAgendaCardLayout();
          if (toastFn) toastFn('Ajanda kart düzeni kaydedildi.', 'success');
        }
        clearVisualMarkers();
      });
    });

    columns.forEach(col => {
      col.addEventListener('dragover', (e) => {
        if (!draggedCard) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        if (!e.target.closest('.agenda-card')) {
          clearVisualMarkers();
          col.classList.add('agenda-col-drop-active');
        }
      });

      col.addEventListener('dragleave', (e) => {
        if (!col.contains(e.relatedTarget)) {
          col.classList.remove('agenda-col-drop-active');
        }
      });

      col.addEventListener('drop', (e) => {
        if (!draggedCard) return;
        e.preventDefault();
        if (!e.target.closest('.agenda-card')) {
          col.appendChild(draggedCard);
          saveAgendaCardLayout();
          if (toastFn) toastFn('Ajanda kart düzeni kaydedildi.', 'success');
        }
        clearVisualMarkers();
      });
    });
  }

  // --- KURULUM VE OLAY DİNLEYİCİLERİ ---
  function setupTeacherAgenda(showToast) {
    toastFn = showToast;
    if (initialized) return;
    initialized = true;

    applyAgendaCardLayout();
    setupAgendaCardDragAndDrop();
    setupQuickStudentSearch();

    // Yoklama hapı
    const attPill = document.getElementById('agenda-attendance-pill');
    if (attPill) {
      attPill.addEventListener('click', () => {
        if (typeof window.openAttendanceModal === 'function') window.openAttendanceModal();
      });
    }

    // Gün değiştirme butonları
    const btnPrev = document.getElementById('agenda-btn-prev-day');
    const btnToday = document.getElementById('agenda-btn-today');
    const btnNext = document.getElementById('agenda-btn-next-day');
    const refreshDay = () => {
      selectedLessonPeriod = null;
      const st = window.stateManager.loadState();
      renderHeroBar(st);
      renderDailyLessons(st);
      renderRoles(st);
      if (window.safeCreateIcons) window.safeCreateIcons();
    };
    if (btnPrev) {
      btnPrev.addEventListener('click', () => {
        selectedDate = new Date(selectedDate.getTime());
        selectedDate.setDate(selectedDate.getDate() - 1);
        refreshDay();
      });
    }
    if (btnToday) {
      btnToday.addEventListener('click', () => {
        selectedDate = new Date();
        refreshDay();
      });
    }
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        selectedDate = new Date(selectedDate.getTime());
        selectedDate.setDate(selectedDate.getDate() + 1);
        refreshDay();
      });
    }

    // Başkan düzenle
    const btnEditLeaders = document.getElementById('agenda-btn-edit-leaders');
    if (btnEditLeaders) {
      btnEditLeaders.addEventListener('click', () => {
        if (typeof window.openClassLeadersModal === 'function') window.openClassLeadersModal();
      });
    }

    // Başarı tablosu dönem ve kategori butonları
    document.querySelectorAll('#agenda-lb-period-group .agenda-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        lbPeriod = btn.getAttribute('data-lb-period') || 'week';
        document.querySelectorAll('#agenda-lb-period-group .agenda-pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderLeaderboard(window.stateManager.loadState());
        if (window.safeCreateIcons) window.safeCreateIcons();
      });
    });

    document.querySelectorAll('#agenda-lb-cat-group .agenda-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        lbCategory = btn.getAttribute('data-lb-cat') || 'points';
        document.querySelectorAll('#agenda-lb-cat-group .agenda-cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderLeaderboard(window.stateManager.loadState());
        if (window.safeCreateIcons) window.safeCreateIcons();
      });
    });

    // Kısayol Ekleme Modalı
    const modalSc = document.getElementById('modal-agenda-shortcut');
    const formSc = document.getElementById('form-agenda-shortcut');
    const scType = document.getElementById('agenda-sc-type');
    const scTarget = document.getElementById('agenda-sc-target');
    const scTitle = document.getElementById('agenda-sc-title');
    const scUrl = document.getElementById('agenda-sc-url');
    const btnAddSc = document.getElementById('agenda-btn-add-shortcut');
    const btnCloseSc = document.getElementById('btn-close-agenda-shortcut');
    const btnCancelSc = document.getElementById('btn-cancel-agenda-shortcut');

    const closeScModal = () => { if (modalSc) modalSc.classList.remove('active'); };
    if (btnCloseSc) btnCloseSc.addEventListener('click', closeScModal);
    if (btnCancelSc) btnCancelSc.addEventListener('click', closeScModal);

    if (btnAddSc && modalSc) {
      btnAddSc.addEventListener('click', () => {
        if (formSc) formSc.reset();
        if (scTitle) delete scTitle.dataset.userEdited;
        selectedShortcutColor = '#6366f1';
        document.querySelectorAll('#agenda-sc-colors .agenda-color-dot').forEach((d, i) => d.classList.toggle('active', i === 0));
        populateShortcutTargets(scType ? scType.value : 'notebook');
        modalSc.classList.add('active');
        if (window.safeCreateIcons) window.safeCreateIcons();
      });
    }

    if (scType) {
      scType.addEventListener('change', () => {
        if (scTitle) {
          delete scTitle.dataset.userEdited;
          scTitle.value = '';
        }
        populateShortcutTargets(scType.value);
      });
    }

    if (scTarget) {
      scTarget.addEventListener('change', () => {
        const opt = scTarget.options[scTarget.selectedIndex];
        if (opt && opt.value && scTitle && !scTitle.dataset.userEdited) {
          scTitle.value = opt.textContent;
        }
      });
    }

    if (scTitle) {
      scTitle.addEventListener('input', () => {
        scTitle.dataset.userEdited = scTitle.value.trim() ? '1' : '';
      });
    }

    document.querySelectorAll('#agenda-sc-colors .agenda-color-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        selectedShortcutColor = dot.getAttribute('data-color') || '#6366f1';
        document.querySelectorAll('#agenda-sc-colors .agenda-color-dot').forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
      });
    });

    if (formSc) {
      formSc.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = scType ? scType.value : 'tool';
        const title = scTitle ? scTitle.value.trim() : '';
        const targetId = scTarget ? scTarget.value : '';
        const url = scUrl ? scUrl.value.trim() : '';

        if (!title) {
          if (toastFn) toastFn('Lütfen kısayol için bir başlık girin.', 'warning');
          return;
        }
        if (type === 'url' && !url) {
          if (toastFn) toastFn('Lütfen geçerli bir web adresi (URL) girin.', 'warning');
          return;
        }
        if (type !== 'url' && !targetId) {
          if (toastFn) toastFn('Lütfen listeden bir kaynak seçin.', 'warning');
          return;
        }

        let icon = getShortcutIconByType(type);
        if (type === 'tool') {
          const foundTool = TOOL_SHORTCUTS.find(t => t.id === targetId);
          if (foundTool) icon = foundTool.icon;
        }

        window.stateManager.addAgendaShortcut({
          type,
          targetId,
          url,
          title,
          subtitle: type === 'url' ? url.replace(/^https?:\/\//i, '').split('/')[0] : getShortcutSubtitleByType(type),
          color: selectedShortcutColor,
          icon
        });

        closeScModal();
        renderShortcuts();
        if (window.safeCreateIcons) window.safeCreateIcons();
        if (toastFn) toastFn('Kısayol ajandanıza eklendi.', 'success');
      });
    }

    // Öğretmen Notları Modalı (+ Not Ekle)
    const btnAddNote = document.getElementById('agenda-btn-add-note');
    const modalNote = document.getElementById('modal-agenda-note');
    const formNoteModal = document.getElementById('form-agenda-note-modal');
    const noteTextarea = document.getElementById('agenda-note-textarea');
    const btnCloseNote = document.getElementById('btn-close-agenda-note');
    const btnCancelNote = document.getElementById('btn-cancel-agenda-note');

    const closeNoteModal = () => { if (modalNote) modalNote.classList.remove('active'); };
    if (btnCloseNote) btnCloseNote.addEventListener('click', closeNoteModal);
    if (btnCancelNote) btnCancelNote.addEventListener('click', closeNoteModal);

    if (btnAddNote && modalNote) {
      btnAddNote.addEventListener('click', () => {
        if (formNoteModal) formNoteModal.reset();
        selectedNoteColor = '#fef08a';
        if (noteTextarea) noteTextarea.style.background = selectedNoteColor;
        document.querySelectorAll('#agenda-note-colors .agenda-color-dot').forEach((d, i) => d.classList.toggle('active', i === 0));
        modalNote.classList.add('active');
        if (noteTextarea) setTimeout(() => noteTextarea.focus(), 60);
        if (window.safeCreateIcons) window.safeCreateIcons();
      });
    }

    document.querySelectorAll('#agenda-note-colors .agenda-color-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        selectedNoteColor = dot.getAttribute('data-color') || '#fef08a';
        document.querySelectorAll('#agenda-note-colors .agenda-color-dot').forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
        if (noteTextarea) noteTextarea.style.background = selectedNoteColor;
      });
    });

    if (formNoteModal) {
      formNoteModal.addEventListener('submit', (e) => {
        e.preventDefault();
        const txt = noteTextarea ? noteTextarea.value.trim() : '';
        if (!txt) return;
        window.stateManager.addAgendaNote(txt, selectedNoteColor);
        closeNoteModal();
        renderNotes();
        if (toastFn) toastFn('Not kağıdı panoya iğnelendi.', 'success');
      });
    }

    // Canlı ders göstergesini ve film şeridi zaman çubuğunu dakikada bir tazele
    if (liveInterval) clearInterval(liveInterval);
    liveInterval = setInterval(() => {
      const root = document.getElementById('dash-general-section');
      if (root && root.style.display !== 'none' && window.stateManager) {
        const st = window.stateManager.loadState();
        updateLiveLessonIndicator(st);
        if (toLocalISO(selectedDate) === toLocalISO(new Date())) {
          renderDailyLessons(st);
        }
      }
    }, 60000);
  }

  function renderTeacherAgenda() {
    if (!window.stateManager) return;
    applyAgendaCardLayout();
    const state = window.stateManager.loadState();
    renderHeroBar(state);
    renderDailyLessons(state);
    renderRoles(state);
    renderLeaderboard(state);
    renderShortcuts();
    renderNotes();
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  window.setupTeacherAgenda = setupTeacherAgenda;
  window.renderTeacherAgenda = renderTeacherAgenda;
})();
