/**
 * Sınıf Asistanı — Kartlı Canlı Quiz (Wayground Modu) Tam Sayfa Modülü
 * Bilgi Yarışması düzeniyle uyumlu 4 sekme:
 *   1. Yarışma Alanı (Bireysel/Grup & Paket Seçimi + Canlı Tahta Ekranı)
 *   2. Soru Havuzu (Bilgi Yarışması çoktan seçmeli havuzu + AI + Hızlı Soru Ekle)
 *   3. Yarışma Ayarları (Soru Başına Süre + Grup Kurulumu & Hızlı Üye Arama)
 *   4. Skor Tablosu (Bireysel ve Grup Puan Sıralaması)
 */
(function (window) {
  'use strict';

  const GROUP_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
  const SAVED_GROUPS_KEY = 'live_quiz_saved_groups';
  const SETTINGS_KEY = 'live_quiz_settings';
  const LEADERBOARD_KEY = 'live_quiz_leaderboard';

  function loadStoredSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        durationSec: parsed.durationSec !== undefined ? parseInt(parsed.durationSec, 10) : 30,
        groupRule: parsed.groupRule === 'all' ? 'all' : 'captain',
        awardWinnerPoints: parsed.awardWinnerPoints !== undefined ? Boolean(parsed.awardWinnerPoints) : true,
        winnerPointsAmount: parsed.winnerPointsAmount !== undefined ? Math.max(1, Math.min(100, parseInt(parsed.winnerPointsAmount, 10) || 5)) : 5,
        awardIndividualPoints: parsed.awardIndividualPoints !== undefined ? Boolean(parsed.awardIndividualPoints) : true,
        individualTopCount: parsed.individualTopCount !== undefined ? Math.max(1, Math.min(30, parseInt(parsed.individualTopCount, 10) || 3)) : 3,
        individualPointsAmount: parsed.individualPointsAmount !== undefined ? Math.max(1, Math.min(100, parseInt(parsed.individualPointsAmount, 10) || 5)) : 5
      };
    } catch (e) {
      return {
        durationSec: 30,
        groupRule: 'captain',
        awardWinnerPoints: true,
        winnerPointsAmount: 5,
        awardIndividualPoints: true,
        individualTopCount: 3,
        individualPointsAmount: 5
      };
    }
  }

  function persistSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        durationSec: session.durationSec,
        groupRule: session.groupRule,
        awardWinnerPoints: session.awardWinnerPoints,
        winnerPointsAmount: session.winnerPointsAmount,
        awardIndividualPoints: session.awardIndividualPoints,
        individualTopCount: session.individualTopCount,
        individualPointsAmount: session.individualPointsAmount
      }));
    } catch (e) { /* ignore */ }
  }

  function loadLeaderboard() {
    try {
      const raw = localStorage.getItem(LEADERBOARD_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        return {
          students: parsed.students || {},
          groups: parsed.groups || {}
        };
      }
    } catch (e) { /* ignore */ }
    return { students: {}, groups: {} };
  }

  function saveLeaderboard(lb) {
    try {
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(lb));
    } catch (e) { /* ignore */ }
  }

  const initSettings = loadStoredSettings();

  let session = {
    id: null,
    active: false,
    activeSubTab: 'play', // 'play' | 'pool' | 'settings' | 'leaderboard'
    phase: 'setup', // 'setup' | 'question' | 'revealed' | 'summary'
    mode: 'individual', // 'individual' | 'group'
    groupRule: initSettings.groupRule,
    awardWinnerPoints: initSettings.awardWinnerPoints,
    winnerPointsAmount: initSettings.winnerPointsAmount,
    awardIndividualPoints: initSettings.awardIndividualPoints,
    individualTopCount: initSettings.individualTopCount,
    individualPointsAmount: initSettings.individualPointsAmount,
    category: 'all',
    poolFilterCategory: 'all',
    durationSec: initSettings.durationSec,
    timeLeft: initSettings.durationSec,
    timerInterval: null,
    questions: [],
    currentIndex: 0,
    students: [],
    groups: [],
    activeGroupId: null,
    showQuickAddQuestion: false,
    showImportPanel: false,
    quickAddImageData: '',
    quickAddOptionImages: ['', '', '', ''],
    quickAddDraft: { text: '', options: ['', '', '', ''], answer: '0' },
    editingQuestionId: null,
    renamingPackName: null,
    expandedPoolPacks: new Set(),
    selectedPoolPacks: new Set(),
    scoresByStudent: {},
    currentAnswers: {},
    pointsAwarded: false
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, type = 'info') {
    if (window.showToast) window.showToast(msg, type);
  }

  function loadAllStoredQuestions() {
    if (typeof window.loadQuizQuestionsPool === 'function') {
      return window.loadQuizQuestionsPool();
    }
    try {
      const raw = localStorage.getItem('tf_questions');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function persistAllStoredQuestions(list) {
    if (typeof window.saveQuizQuestionsPool === 'function') {
      window.saveQuizQuestionsPool(list);
    } else {
      localStorage.setItem('tf_questions', JSON.stringify(list));
    }
    if (typeof window.reloadQuizQuestions === 'function') {
      window.reloadQuizQuestions();
    }
    if (typeof window.refreshQuizQuestions === 'function') {
      window.refreshQuizQuestions();
    }
  }

  function getMcQuestions(category = 'all') {
    const list = loadAllStoredQuestions();
    return list
      .filter(q => {
        if (!q || (q.type !== 'mc' && q.type !== 'multiple')) return false;
        if (!Array.isArray(q.options) || q.options.length !== 4) return false;
        if (category !== 'all' && (q.category || 'Genel') !== category) return false;
        return true;
      })
      .map(q => ({
        ...q,
        question: q.text || q.question || '',
        correctIndex: q.answer !== undefined ? parseInt(q.answer, 10) : (parseInt(q.correctIndex, 10) || 0)
      }));
  }

  function getMcCategories() {
    const all = getMcQuestions('all');
    const set = new Set(all.map(q => q.category || 'Genel'));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }

  function saveQuickMcQuestion({ category, text, options, answerIdx, image, optionImages }) {
    const list = loadAllStoredQuestions();
    const nextId = list.length > 0 ? Math.max(...list.map(q => parseInt(q.id, 10) || 0)) + 1 : 1;
    list.push({
      id: nextId,
      type: 'mc',
      category: (category || 'Genel').trim() || 'Genel',
      text: text.trim(),
      options: options.map(o => o.trim()),
      optionImages: Array.isArray(optionImages) ? optionImages : ['', '', '', ''],
      answer: parseInt(answerIdx, 10) || 0,
      explanation: '',
      image: image || ''
    });
    persistAllStoredQuestions(list);
  }

  function deleteQuestionById(qId) {
    const list = loadAllStoredQuestions().filter(q => String(q.id) !== String(qId));
    persistAllStoredQuestions(list);
  }

  function updateMcQuestion(qId, { category, text, options, optionImages, answerIdx, image }) {
    const list = loadAllStoredQuestions();
    const idx = list.findIndex(q => q && String(q.id) === String(qId));
    if (idx === -1) return false;
    list[idx] = {
      ...list[idx],
      type: 'mc',
      category: (category || 'Genel').trim() || 'Genel',
      text: text.trim(),
      options: options.map(o => o.trim()),
      optionImages: Array.isArray(optionImages) ? optionImages : ['', '', '', ''],
      answer: parseInt(answerIdx, 10) || 0,
      image: image || ''
    };
    persistAllStoredQuestions(list);
    return true;
  }

  function renameQuestionPack(oldName, newName) {
    const cleanOld = String(oldName || '').trim();
    const cleanNew = String(newName || '').trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return false;
    const list = loadAllStoredQuestions();
    let changed = false;
    list.forEach(q => {
      if (q && (q.category || 'Genel') === cleanOld) {
        q.category = cleanNew;
        changed = true;
      }
    });
    if (changed) {
      persistAllStoredQuestions(list);
    }
    return changed;
  }

  function deleteQuestionPacks(packNames) {
    const targetSet = new Set((Array.isArray(packNames) ? packNames : [packNames]).map(n => String(n || '').trim()));
    if (targetSet.size === 0) return 0;
    const list = loadAllStoredQuestions();
    const filtered = list.filter(q => {
      if (!q) return false;
      const cat = String(q.category || 'Genel').trim() || 'Genel';
      return !targetSet.has(cat);
    });
    const removedCount = list.length - filtered.length;
    if (removedCount > 0) {
      persistAllStoredQuestions(filtered);
    }
    return removedCount;
  }

  function importMcQuestionsFromText(fileName, rawText) {
    const existing = loadAllStoredQuestions();
    let startId = existing.length > 0 ? Math.max(...existing.map(q => parseInt(q.id, 10) || 0)) + 1 : 1;
    const isJson = /\.json$/i.test(fileName) || rawText.trim().startsWith('[') || rawText.trim().startsWith('{');
    const added = [];
    let skippedNonMc = 0;

    if (isJson) {
      let data = JSON.parse(rawText);
      if (data && !Array.isArray(data) && Array.isArray(data.questions)) data = data.questions;
      if (!Array.isArray(data)) throw new Error('JSON dosyası bir soru dizisi olmalıdır.');
      data.forEach(item => {
        if (!item) return;
        const qText = String(item.text || item.question || '').trim();
        const qType = String(item.type || '').toLowerCase();
        const opts = Array.isArray(item.options) ? item.options.map(o => String(o ?? '').trim()) : [];
        if (!qText || (qType !== 'mc' && qType !== 'multiple') || opts.length !== 4) {
          skippedNonMc++;
          return;
        }
        const ansRaw = item.answer !== undefined ? item.answer : item.correctIndex;
        const ans = Math.max(0, Math.min(3, parseInt(ansRaw, 10) || 0));
        added.push({
          id: startId++,
          type: 'mc',
          category: String(item.category || 'Genel').trim() || 'Genel',
          text: qText,
          options: opts,
          optionImages: Array.isArray(item.optionImages) ? item.optionImages.slice(0, 4) : ['', '', '', ''],
          answer: ans,
          explanation: item.explanation ? String(item.explanation).trim() : '',
          image: item.image ? String(item.image).trim() : ''
        });
      });
    } else {
      const lines = rawText.split('\n');
      const delimiter = (lines[0] && !lines[0].includes(';') && lines[0].includes(',')) ? ',' : ';';
      const cleanCell = cell => {
        if (!cell) return '';
        let c = cell.trim();
        if (c.startsWith('"') && c.endsWith('"')) c = c.slice(1, -1);
        return c.replace(/""/g, '"');
      };
      lines.forEach((line, idx) => {
        if (idx === 0 && (line.toLowerCase().includes('soru') || line.toLowerCase().includes('cevap') || line.toLowerCase().includes('tip'))) return;
        if (!line.trim()) return;
        const parts = line.split(delimiter);
        if (parts.length < 3) return;
        const qType = cleanCell(parts[0]).toLowerCase();
        if (qType !== 'mc' && qType !== 'multiple') {
          skippedNonMc++;
          return;
        }
        const category = cleanCell(parts[1]) || 'Genel';
        const qText = cleanCell(parts[2]);
        const ans = Math.max(0, Math.min(3, parseInt(cleanCell(parts[3]), 10) || 0));
        const explanation = parts[4] ? cleanCell(parts[4]) : '';
        const imageVal = parts[5] ? cleanCell(parts[5]) : '';
        const opts = parts[6] ? cleanCell(parts[6]).split('|').map(o => o.trim()) : [];
        if (!qText || opts.length !== 4) {
          skippedNonMc++;
          return;
        }
        added.push({
          id: startId++,
          type: 'mc',
          category,
          text: qText,
          options: opts,
          optionImages: ['', '', '', ''],
          answer: ans,
          explanation,
          image: imageVal
        });
      });
    }

    if (added.length === 0) {
      showToast('Dosyada Kartlı Canlı Quiz uyumlu 4 şıklı çoktan seçmeli soru bulunamadı.', 'warning');
      return 0;
    }

    persistAllStoredQuestions([...existing, ...added]);
    const firstCat = added[0].category || 'Genel';
    session.poolFilterCategory = firstCat;
    session.category = firstCat;
    session.expandedPoolPacks.add(firstCat);
    session.showImportPanel = false;
    const skipNote = skippedNonMc > 0 ? ` (${skippedNonMc} adet çoktan seçmeli olmayan soru atlandı)` : '';
    showToast(`${added.length} adet çoktan seçmeli soru Kartlı Canlı Quiz havuzuna aktarıldı!${skipNote}`, 'success');
    return added.length;
  }

  function compressQuizImageFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const src = ev.target && ev.target.result ? String(ev.target.result) : '';
        if (!src) return resolve('');
        const img = new Image();
        img.onload = () => {
          const maxW = 900;
          const maxH = 600;
          let w = img.width;
          let h = img.height;
          if (w > maxW || h > maxH) {
            const ratio = Math.min(maxW / w, maxH / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => resolve(src);
        img.src = src;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  function loadClassStudents() {
    const state = window.stateManager ? window.stateManager.loadState() : {};
    const raw = Array.isArray(state.students) ? state.students : [];
    const sorted = [...raw].sort((a, b) =>
      `${a.name || ''} ${a.surname || ''}`.localeCompare(`${b.name || ''} ${b.surname || ''}`, 'tr')
    );
    return sorted.map((s, idx) => ({
      id: String(s.id),
      name: `${s.name || ''} ${s.surname || ''}`.trim() || `Öğrenci ${idx + 1}`,
      number: s.number || '',
      gender: s.gender || '',
      cardId: idx + 1
    }));
  }

  function buildBalancedGroups(count) {
    const n = Math.max(2, Math.min(8, parseInt(count, 10) || 4));
    const students = session.students;
    const groups = Array.from({ length: n }, (_, i) => ({
      id: `grp_${i + 1}`,
      name: `${i + 1}. Grup`,
      color: GROUP_COLORS[i % GROUP_COLORS.length],
      memberIds: [],
      captainId: null,
      score: 0
    }));

    const females = students.filter(s => s.gender === 'K' || s.gender === 'F');
    const males = students.filter(s => s.gender === 'E' || s.gender === 'M');
    const others = students.filter(s => s.gender !== 'K' && s.gender !== 'F' && s.gender !== 'E' && s.gender !== 'M');

    const ordered = [...females, ...males, ...others];
    ordered.forEach((stu, idx) => {
      const g = groups[idx % n];
      g.memberIds.push(stu.id);
      if (!g.captainId) g.captainId = stu.id;
    });

    session.groups = groups;
    session.activeGroupId = groups[0] ? groups[0].id : null;
  }

  function clearGroupsMembers() {
    if (session.groups.length === 0) buildBalancedGroups(4);
    session.groups.forEach(g => {
      g.memberIds = [];
      g.captainId = null;
    });
    if (!session.activeGroupId && session.groups[0]) {
      session.activeGroupId = session.groups[0].id;
    }
    render();
  }

  function saveGroupsConfig() {
    try {
      localStorage.setItem(SAVED_GROUPS_KEY, JSON.stringify(session.groups));
      showToast('Grup düzeni kaydedildi.', 'success');
    } catch (e) {
      showToast('Grup düzeni kaydedilemedi.', 'warning');
    }
  }

  function loadSavedGroupsConfig(silent = false) {
    try {
      const raw = localStorage.getItem(SAVED_GROUPS_KEY) || localStorage.getItem('treasure_saved_groups');
      if (!raw) {
        if (!silent) showToast('Kayıtlı grup düzeni bulunamadı.', 'warning');
        return false;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length < 2) {
        if (!silent) showToast('Geçerli kayıtlı grup düzeni yok.', 'warning');
        return false;
      }
      const validIds = new Set(session.students.map(s => s.id));
      session.groups = parsed.map((g, i) => {
        const mIds = Array.isArray(g.memberIds)
          ? g.memberIds.map(String).filter(id => validIds.has(id))
          : (Array.isArray(g.students) ? g.students.map(s => String(s.id || s)).filter(id => validIds.has(id)) : []);
        return {
          id: g.id || `grp_${i + 1}`,
          name: g.name || `${i + 1}. Grup`,
          color: g.color || GROUP_COLORS[i % GROUP_COLORS.length],
          memberIds: mIds,
          captainId: g.captainId && mIds.includes(String(g.captainId)) ? String(g.captainId) : (mIds[0] || null),
          score: 0
        };
      });
      session.activeGroupId = session.groups[0] ? session.groups[0].id : null;
      if (!silent) {
        render();
        showToast('Kayıtlı gruplar yüklendi.', 'success');
      }
      return true;
    } catch (e) {
      if (!silent) showToast('Grup yükleme hatası.', 'danger');
      return false;
    }
  }

  function syncSessionToTerminal() {
    if (!window.CloudSync || typeof window.CloudSync.pushLiveQuizSession !== 'function') return;

    const currentQ = session.questions[session.currentIndex] || null;
    let participants = [];
    if (session.mode === 'group') {
      if (session.groupRule === 'captain') {
        participants = session.groups.map(g => {
          const cap = session.students.find(s => s.id === g.captainId) || session.students.find(s => g.memberIds.includes(s.id));
          return {
            id: g.id,
            name: g.name,
            cardId: cap ? cap.cardId : 0,
            groupId: g.id
          };
        }).filter(p => p.cardId > 0);
      } else {
        participants = session.students.map(s => {
          const grp = session.groups.find(g => g.memberIds.includes(s.id));
          return {
            id: s.id,
            name: `${s.name}${grp ? ' (' + grp.name + ')' : ''}`,
            cardId: s.cardId,
            groupId: grp ? grp.id : null
          };
        });
      }
    } else {
      participants = session.students.map(s => ({
        id: s.id,
        name: s.name,
        cardId: s.cardId,
        groupId: null
      }));
    }

    window.CloudSync.pushLiveQuizSession({
      sessionId: session.id,
      active: session.active,
      phase: session.phase,
      mode: session.mode,
      groupRule: session.groupRule,
      questionIndex: session.currentIndex,
      totalQuestions: session.questions.length,
      questionText: currentQ ? currentQ.question : '',
      participants
    });
  }

  function openView() {
    const landing = document.getElementById('games-landing-view');
    const view = document.getElementById('games-live-quiz-view');
    if (!view) return;

    session.students = loadClassStudents();
    if (session.groups.length === 0 && session.students.length > 0) {
      if (!loadSavedGroupsConfig(true)) {
        buildBalancedGroups(4);
      }
    }
    session.phase = 'setup';
    session.active = false;
    stopTimer();

    if (landing) landing.style.display = 'none';
    view.style.display = 'block';
    switchSubTab('play');
  }

  function closeView() {
    if (session.active) {
      if (!confirm('Devam eden bir canlı quiz var. Çıkmak istediğinize emin misiniz?')) return;
    }
    stopTimer();
    if (session.active) {
      session.active = false;
      session.phase = 'setup';
      syncSessionToTerminal();
    }
    const landing = document.getElementById('games-landing-view');
    const view = document.getElementById('games-live-quiz-view');
    if (view) {
      view.classList.remove('lq-fullscreen');
      view.style.display = 'none';
    }
    if (landing) landing.style.display = 'block';
    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function switchSubTab(tabKey) {
    session.activeSubTab = tabKey;
    const navMap = {
      play: document.getElementById('lq-nav-play'),
      pool: document.getElementById('lq-nav-pool'),
      settings: document.getElementById('lq-nav-settings'),
      leaderboard: document.getElementById('lq-nav-leaderboard')
    };
    const panelMap = {
      play: document.getElementById('lq-tab-play'),
      pool: document.getElementById('lq-tab-pool'),
      settings: document.getElementById('lq-tab-settings'),
      leaderboard: document.getElementById('lq-tab-leaderboard')
    };

    Object.entries(navMap).forEach(([k, btn]) => {
      if (btn) btn.classList.toggle('active', k === tabKey);
    });
    Object.entries(panelMap).forEach(([k, panel]) => {
      if (panel) panel.style.display = k === tabKey ? 'flex' : 'none';
    });

    render();
  }

  function stopTimer() {
    if (session.timerInterval) {
      clearInterval(session.timerInterval);
      session.timerInterval = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (session.durationSec <= 0) return;
    session.timeLeft = session.durationSec;
    session.timerInterval = setInterval(() => {
      session.timeLeft--;
      const el = document.getElementById('lq-timer-badge');
      if (el) el.textContent = session.timeLeft > 0 ? `⏱️ ${session.timeLeft} sn` : '⏰ Süre Doldu!';
      if (session.timeLeft <= 0) {
        stopTimer();
      }
    }, 1000);
  }

  function printStudentCards() {
    if (!window.LiveQuizCards) return;
    const students = loadClassStudents();
    if (students.length === 0) {
      showToast('Kart yazdırmak için önce öğrenci ekleyin.', 'warning');
      return;
    }
    const area = document.getElementById('live-quiz-cards-print-area');
    if (!area) return;

    let html = '';
    for (let i = 0; i < students.length; i += 2) {
      const slice = students.slice(i, i + 2);
      html += `<div class="lq-print-page">`;
      slice.forEach(s => {
        html += window.LiveQuizCards.generatePrintableQuizCardHTML(s.cardId, s.name);
      });
      html += `</div>`;
    }
    area.innerHTML = html;
    document.body.classList.add('print-live-quiz-cards');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('print-live-quiz-cards');
      }, 400);
    }, 150);
  }

  function startQuiz() {
    const qs = getMcQuestions(session.category);
    if (qs.length === 0) {
      showToast('Seçilen pakette 4 şıklı çoktan seçmeli soru bulunamadı. Soru Havuzu sekmesinden soru ekleyebilirsiniz.', 'warning');
      return;
    }
    if (session.students.length === 0) {
      showToast('Sınıfta kayıtlı öğrenci bulunamadı.', 'warning');
      return;
    }
    if (session.mode === 'group' && session.groups.every(g => g.memberIds.length === 0)) {
      showToast('Grup modunda başlatmak için Yarışma Ayarları sekmesinden gruplara üye atayın.', 'warning');
      switchSubTab('settings');
      return;
    }

    session.id = 'lq_' + Date.now();
    session.active = true;
    session.phase = 'question';
    session.questions = qs;
    session.currentIndex = 0;
    session.scoresByStudent = {};
    session.students.forEach(s => { session.scoresByStudent[s.id] = 0; });
    session.groups.forEach(g => { g.score = 0; });
    session.currentAnswers = {};
    session.pointsAwarded = false;

    startTimer();
    syncSessionToTerminal();
    render();
  }

  function recordScoresToLeaderboard() {
    const lb = loadLeaderboard();
    if (session.mode === 'individual') {
      session.students.forEach(s => {
        const pts = session.scoresByStudent[s.id] || 0;
        if (pts > 0) {
          if (!lb.students[s.id]) lb.students[s.id] = { name: s.name, score: 0, games: 0 };
          lb.students[s.id].name = s.name;
          lb.students[s.id].score += pts;
          lb.students[s.id].games += 1;
        }
      });
    } else {
      session.groups.forEach(g => {
        if (g.score > 0) {
          if (!lb.groups[g.name]) lb.groups[g.name] = { name: g.name, color: g.color, score: 0, games: 0 };
          lb.groups[g.name].score += g.score;
          lb.groups[g.name].games += 1;
        }
      });
    }
    saveLeaderboard(lb);
  }

  function revealAnswer() {
    stopTimer();
    if (session.phase !== 'question') return;
    session.phase = 'revealed';

    const q = session.questions[session.currentIndex];
    const letters = ['A', 'B', 'C', 'D'];
    const correctLetter = letters[parseInt(q.correctIndex, 10)] || 'A';

    if (session.mode === 'individual') {
      session.students.forEach(s => {
        if (session.currentAnswers[s.cardId] === correctLetter) {
          session.scoresByStudent[s.id] = (session.scoresByStudent[s.id] || 0) + 10;
        }
      });
    } else if (session.groupRule === 'captain') {
      session.groups.forEach(g => {
        const cap = session.students.find(s => s.id === g.captainId) || session.students.find(s => g.memberIds.includes(s.id));
        if (cap && session.currentAnswers[cap.cardId] === correctLetter) {
          g.score += 10;
        }
      });
    } else {
      session.groups.forEach(g => {
        let correctMembers = 0;
        g.memberIds.forEach(sid => {
          const stu = session.students.find(s => s.id === sid);
          if (stu && session.currentAnswers[stu.cardId] === correctLetter) {
            correctMembers++;
            session.scoresByStudent[sid] = (session.scoresByStudent[sid] || 0) + 10;
          }
        });
        g.score += correctMembers * 10;
      });
    }

    syncSessionToTerminal();
    render();
  }

  function nextQuestion() {
    if (session.currentIndex + 1 < session.questions.length) {
      session.currentIndex++;
      session.phase = 'question';
      session.currentAnswers = {};
      startTimer();
      syncSessionToTerminal();
      render();
    } else {
      session.phase = 'summary';
      session.active = false;
      stopTimer();
      recordScoresToLeaderboard();
      syncSessionToTerminal();
      render();
    }
  }

  function awardSessionPoints() {
    if (session.pointsAwarded || !window.stateManager) return;
    const reason = `Kartlı Canlı Quiz (${session.category === 'all' ? 'Karma Test' : session.category})`;

    if (session.mode === 'individual') {
      if (!session.awardIndividualPoints) return;
      const topN = Math.max(1, parseInt(session.individualTopCount, 10) || 3);
      const ptsAmt = Math.max(1, parseInt(session.individualPointsAmount, 10) || 5);
      const ranked = [...session.students]
        .map(s => ({ ...s, score: session.scoresByStudent[s.id] || 0 }))
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, topN);

      ranked.forEach((s, idx) => {
        window.stateManager.addPerformance(s.id, 'positive', ptsAmt, `${reason} — ${idx + 1}. Sıra`);
      });
      showToast(`İlk ${ranked.length} öğrenciye +${ptsAmt} quiz puanı işlendi!`, 'success');
    } else {
      if (!session.awardWinnerPoints) return;
      const ptsAmt = Math.max(1, parseInt(session.winnerPointsAmount, 10) || 5);
      const sorted = [...session.groups].sort((a, b) => b.score - a.score);
      const topGroup = sorted[0];
      if (topGroup && topGroup.score > 0) {
        topGroup.memberIds.forEach(sid => {
          window.stateManager.addPerformance(sid, 'positive', ptsAmt, `${reason} — Kazanan: ${topGroup.name}`);
        });
        showToast(`Kazanan "${topGroup.name}" grubundaki ${topGroup.memberIds.length} üyeye ayrı ayrı +${ptsAmt} puan eklendi!`, 'success');
      }
    }
    session.pointsAwarded = true;
    document.dispatchEvent(new CustomEvent('stateChanged'));
    render();
  }

  function handleRemoteScan(payload) {
    if (!session.active || session.phase !== 'question') return;
    if (!payload || !Array.isArray(payload.answers)) return;
    if (payload.sessionId && session.id && payload.sessionId !== session.id) return;
    if (typeof payload.questionIndex === 'number' && payload.questionIndex !== session.currentIndex) return;

    let updated = false;
    payload.answers.forEach(item => {
      const cid = parseInt(item.cardId, 10);
      const ans = String(item.answer || '').toUpperCase();
      if (cid > 0 && ['A', 'B', 'C', 'D'].includes(ans)) {
        if (session.currentAnswers[cid] !== ans) {
          session.currentAnswers[cid] = ans;
          updated = true;
        }
      }
    });

    if (updated && session.activeSubTab === 'play') render();
  }

  function render() {
    if (session.activeSubTab === 'play') renderPlayTab();
    else if (session.activeSubTab === 'pool') renderPoolTab();
    else if (session.activeSubTab === 'settings') renderSettingsTab();
    else if (session.activeSubTab === 'leaderboard') renderLeaderboardTab();

    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  // -------------------------------------------------------------------------
  // SEKME 1: YARIŞMA ALANI
  // -------------------------------------------------------------------------
  function renderPlayTab() {
    const panel = document.getElementById('lq-tab-play');
    if (!panel) return;

    if (session.phase === 'question' || session.phase === 'revealed') {
      renderBoard(panel);
      return;
    }
    if (session.phase === 'summary') {
      renderSummary(panel);
      return;
    }

    const categories = getMcCategories();
    const mcCount = getMcQuestions(session.category).length;
    const assignedCount = new Set(session.groups.flatMap(g => g.memberIds)).size;

    panel.innerHTML = `
      <div class="glass-card" style="padding: 1.25rem; display: flex; flex-direction: column; gap: 1rem;">
        <div>
          <h3 style="margin: 0 0 0.25rem 0; color: var(--primary);">Yarışma Alanı</h3>
          <p style="margin: 0; font-size: 0.86rem; color: var(--text-secondary);">Oyun modunu ve çoktan seçmeli soru paketini seçip yarışmayı başlatın. Süre ve grup düzenlemelerini <strong>Yarışma Ayarları</strong> sekmesinden yapabilirsiniz.</p>
        </div>

        <div>
          <label style="font-weight: 700; font-size: 0.88rem; display: block; margin-bottom: 0.5rem;">1. Oyun Modunu Seçin</label>
          <div class="lq-mode-grid">
            <button type="button" class="lq-mode-card ${session.mode === 'individual' ? 'active' : ''}" id="btn-lq-mode-ind">
              <span style="font-size: 1.5rem;">👤</span>
              <div>
                <strong style="display: block; font-size: 0.95rem;">Bireysel Yarışma</strong>
                <span style="font-size: 0.78rem; color: var(--text-muted);">Her öğrenci kendi kartını kaldırır; bireysel skor tutulur.</span>
              </div>
            </button>
            <button type="button" class="lq-mode-card ${session.mode === 'group' ? 'active' : ''}" id="btn-lq-mode-grp">
              <span style="font-size: 1.5rem;">👥</span>
              <div>
                <strong style="display: block; font-size: 0.95rem;">Grup Yarışması</strong>
                <span style="font-size: 0.78rem; color: var(--text-muted);">${session.groups.length} grup (${assignedCount} öğrenci atanmış) • ${session.groupRule === 'captain' ? 'Kaptan Tek Kart' : 'Tüm Üyeler Kart'}</span>
              </div>
            </button>
          </div>
          ${session.mode === 'group' ? `
            <div style="margin-top: 0.6rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; padding: 0.6rem 0.85rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-color);">
              <span style="font-size: 0.82rem; color: var(--text-secondary);">
                <strong>Aktif Gruplar:</strong> ${session.groups.map(g => `${esc(g.name)} (${g.memberIds.length})`).join(' • ')}
              </span>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-goto-settings">⚙️ Grupları Düzenle</button>
            </div>
          ` : ''}
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.85rem; align-items: end; padding-top: 0.5rem; border-top: 1px solid var(--border-color);">
          <div>
            <label style="font-weight: 700; font-size: 0.86rem; display: block; margin-bottom: 0.35rem;">2. Soru Paketi Seçin (Yalnızca Çoktan Seçmeli)</label>
            <select id="lq-category-select" class="form-control">
              <option value="all" ${session.category === 'all' ? 'selected' : ''}>Tüm Çoktan Seçmeli Sorular (${getMcQuestions('all').length} soru)</option>
              ${categories.map(cat => `<option value="${esc(cat)}" ${session.category === cat ? 'selected' : ''}>${esc(cat)} (${getMcQuestions(cat).length} soru)</option>`).join('')}
            </select>
          </div>
          <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
            <span class="badge" style="padding: 0.5rem 0.75rem; font-size: 0.82rem;">⏱️ Süre: ${session.durationSec === 0 ? 'Süresiz' : session.durationSec + ' sn'}</span>
            ${mcCount === 0 ? `<button type="button" class="btn btn-secondary" id="btn-lq-goto-pool">➕ Soru Havuzundan Ekle</button>` : ''}
            <button type="button" class="btn btn-primary" id="btn-lq-start-session" ${mcCount === 0 ? 'disabled' : ''} style="flex: 1; font-weight: 800; min-height: 42px;">
              🚀 Yarışmayı Başlat (${mcCount} Soru)
            </button>
          </div>
        </div>
      </div>
    `;

    panel.querySelector('#btn-lq-mode-ind')?.addEventListener('click', () => { session.mode = 'individual'; render(); });
    panel.querySelector('#btn-lq-mode-grp')?.addEventListener('click', () => { session.mode = 'group'; render(); });
    panel.querySelector('#btn-lq-goto-settings')?.addEventListener('click', () => switchSubTab('settings'));
    panel.querySelector('#btn-lq-goto-pool')?.addEventListener('click', () => switchSubTab('pool'));
    panel.querySelector('#lq-category-select')?.addEventListener('change', (e) => {
      session.category = e.target.value;
      render();
    });
    panel.querySelector('#btn-lq-start-session')?.addEventListener('click', startQuiz);
  }

  // -------------------------------------------------------------------------
  // SEKME 2: SORU HAVUZU (Bilgi Yarışması ile aynı yapı, yalnızca Ç.S.)
  // -------------------------------------------------------------------------
  function renderPoolTab() {
    const panel = document.getElementById('lq-tab-pool');
    if (!panel) return;

    const existingCats = getMcCategories();
    const editCat = session.editingQuestionId && session.quickAddDraft.category ? session.quickAddDraft.category : '';
    const defaultCat = editCat || ((session.poolFilterCategory && session.poolFilterCategory !== 'all') ? session.poolFilterCategory : '');
    const isNewCat = !defaultCat || !existingCats.includes(defaultCat);
    const filteredQuestions = getMcQuestions(session.poolFilterCategory);
    const letters = ['A', 'B', 'C', 'D'];
    const isEditingQ = Boolean(session.editingQuestionId);

    const quickAddHtml = session.showQuickAddQuestion ? `
      <div id="lq-quick-add-box" class="glass-card" style="padding: 1rem 1.2rem; border: 1.5px solid var(--primary); display: flex; flex-direction: column; gap: 0.65rem;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <strong style="font-size: 0.92rem; color: var(--primary);">${isEditingQ ? '✏️ Soruyu Düzenle' : '✍️ Hızlı Çoktan Seçmeli Soru Ekle'}</strong>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-close-quick-add">Kapat</button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.5rem;">
          <select id="lq-qa-cat-select" class="form-control">
            <option value="__new__" ${isNewCat ? 'selected' : ''}>➕ Yeni Soru Paketi Oluştur...</option>
            ${existingCats.map(c => `<option value="${esc(c)}" ${defaultCat === c ? 'selected' : ''}>📁 ${esc(c)}</option>`).join('')}
          </select>
          <input type="text" id="lq-qa-cat" class="form-control" placeholder="Yeni paket adı (Örn: Kesirler Testi)" value="${esc(defaultCat || '')}" style="${isNewCat ? '' : 'display:none;'}">
        </div>
        <input type="text" id="lq-qa-text" class="form-control" placeholder="Soru metnini yazın..." value="${esc(session.quickAddDraft.text || '')}">
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.55rem;">
          ${[0, 1, 2, 3].map(oi => {
            const optImg = session.quickAddOptionImages[oi] || '';
            const optTxt = (session.quickAddDraft.options && session.quickAddDraft.options[oi]) || '';
            return `
              <div style="display: flex; flex-direction: column; gap: 4px; padding: 0.45rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-color);">
                ${optImg ? `
                  <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <strong style="font-size: 0.85rem;">${letters[oi]})</strong>
                      <img src="${optImg}" alt="${letters[oi]} görseli" style="height: 48px; max-width: 140px; border-radius: 6px; border: 1px solid var(--border-color); object-fit: contain; background: #fff;">
                    </div>
                    <button type="button" class="btn btn-danger btn-sm" data-lq-opt-clear="${oi}" style="padding: 3px 8px; font-size: 0.72rem;">✕ Kaldır</button>
                  </div>
                ` : `
                  <div style="display: flex; align-items: center; gap: 4px;">
                    <input type="text" id="lq-qa-opt-${oi}" class="form-control" placeholder="${letters[oi]}) Metin veya sağdan 🖼️ görsel..." value="${esc(optTxt)}" style="flex: 1;">
                    <label class="btn btn-secondary btn-sm" title="${letters[oi]} şıkkına görsel ekle (metin yerine geçer)" style="cursor: pointer; padding: 0.35rem 0.5rem; margin: 0; flex-shrink: 0;">
                      🖼️
                      <input type="file" data-lq-opt-img="${oi}" accept="image/*" style="display: none;">
                    </label>
                  </div>
                `}
              </div>
            `;
          }).join('')}
        </div>
        <div style="display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap;">
          <label class="btn btn-secondary btn-sm" style="cursor: pointer; display: inline-flex; align-items: center; gap: 5px; margin: 0;">
            🖼️ Resim Ekle (İsteğe Bağlı)
            <input type="file" id="lq-qa-image-file" accept="image/*" style="display: none;">
          </label>
          ${session.quickAddImageData ? `
            <div style="display: inline-flex; align-items: center; gap: 6px;">
              <img src="${session.quickAddImageData}" alt="Soru görseli" style="height: 44px; border-radius: 6px; border: 1px solid var(--border-color); object-fit: cover;">
              <button type="button" class="btn btn-danger btn-sm" id="btn-lq-qa-clear-img" style="padding: 2px 7px; font-size: 0.72rem;">✕ Kaldır</button>
            </div>
          ` : `<span style="font-size: 0.75rem; color: var(--text-muted);">Soruda görsel göstermek için resim seçebilirsiniz.</span>`}
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.84rem;">
            <strong>Doğru Cevap:</strong>
            <select id="lq-qa-answer" class="form-control" style="width: auto; padding: 0.25rem 0.6rem;">
              <option value="0" ${session.quickAddDraft.answer === '0' ? 'selected' : ''}>A</option>
              <option value="1" ${session.quickAddDraft.answer === '1' ? 'selected' : ''}>B</option>
              <option value="2" ${session.quickAddDraft.answer === '2' ? 'selected' : ''}>C</option>
              <option value="3" ${session.quickAddDraft.answer === '3' ? 'selected' : ''}>D</option>
            </select>
          </div>
          <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
            ${!isEditingQ ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-lq-save-quick-add-next">➕ Ekle &amp; Yeni Soru</button>` : ''}
            <button type="button" class="btn btn-primary btn-sm" id="btn-lq-save-quick-add">${isEditingQ ? '✅ Değişiklikleri Kaydet' : '✅ Havuza Ekle'}</button>
          </div>
        </div>
      </div>
    ` : '';

    panel.innerHTML = `
      <div class="glass-card" style="padding: 1.25rem; display: flex; flex-direction: column; gap: 1rem;">
        <div>
          <h3 style="margin: 0 0 0.25rem 0; color: var(--primary);">➕ Soru Hazırlama Yöntemi</h3>
          <p style="margin: 0; font-size: 0.86rem; color: var(--text-secondary);">Kartlı Canlı Quiz yalnızca 4 şıklı çoktan seçmeli soruları kullanır; sorular Bilgi Yarışması havuzu ile ortaktır.</p>
        </div>

        <div class="quiz-methods-grid">
          <div class="quiz-method-hero-card quiz-hero-ai" id="btn-lq-pool-ai" style="cursor: pointer;">
            <div class="quiz-hero-badge">TAVSİYE EDİLEN</div>
            <div class="quiz-hero-icon-box" style="background: linear-gradient(135deg, #8b5cf6, #06b6d4);">
              <i data-lucide="sparkles" style="width: 28px; height: 28px; color: white;"></i>
            </div>
            <h4 class="quiz-hero-title">✨ Yapay Zeka ile Üret</h4>
            <p class="quiz-hero-desc">Sınıf seviyesi, ders ve konunuza göre yalnızca 4 şıklı çoktan seçmeli test paketi üretin.</p>
            <button type="button" class="btn btn-ai-glow" style="width: 100%; justify-content: center; margin-top: auto;">Yapay Zeka ile Başla</button>
          </div>

          <div class="quiz-method-hero-card quiz-hero-manual" id="btn-lq-pool-quick" style="cursor: pointer;">
            <div class="quiz-hero-badge" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">RESİMLİ &amp; HIZLI</div>
            <div class="quiz-hero-icon-box" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">
              <i data-lucide="edit-3" style="width: 28px; height: 28px;"></i>
            </div>
            <h4 class="quiz-hero-title">✍️ Manuel Soru Ekle</h4>
            <p class="quiz-hero-desc">Yeni veya mevcut bir pakete görselli çoktan seçmeli soruları hızlıca ekleyin.</p>
            <button type="button" class="btn btn-secondary" style="width: 100%; justify-content: center; margin-top: auto;">Soru Formunu Aç</button>
          </div>

          <div class="quiz-method-hero-card quiz-hero-import" id="btn-lq-pool-open-main" style="cursor: pointer;">
            <div class="quiz-hero-badge" style="background: rgba(59, 130, 246, 0.15); color: #3b82f6;">TOPLU AKTARIM</div>
            <div class="quiz-hero-icon-box" style="background: rgba(59, 130, 246, 0.15); color: #3b82f6;">
              <i data-lucide="upload-cloud" style="width: 28px; height: 28px;"></i>
            </div>
            <h4 class="quiz-hero-title">📁 JSON / CSV Aktar</h4>
            <p class="quiz-hero-desc">Hazırladığınız JSON veya CSV dosyasındaki 4 şıklı soruları doğrudan buraya aktarın.</p>
            <button type="button" class="btn btn-secondary" style="width: 100%; justify-content: center; margin-top: auto;">Dosyadan Yükle</button>
          </div>
        </div>
      </div>

      ${session.showImportPanel ? `
        <div class="glass-card" style="padding: 1rem 1.2rem; border: 1.5px solid #3b82f6; display: flex; flex-direction: column; gap: 0.65rem;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <strong style="font-size: 0.92rem; color: #3b82f6;">📁 Dosyadan Çoktan Seçmeli Soru Yükle (JSON / CSV)</strong>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-close-import">Kapat</button>
          </div>
          <label id="lq-import-dropzone" style="border: 2px dashed var(--border-color); border-radius: 12px; padding: 1.5rem; text-align: center; cursor: pointer; background: var(--bg-secondary); display: flex; flex-direction: column; align-items: center; gap: 0.5rem;">
            <i data-lucide="upload-cloud" style="width: 32px; height: 32px; color: #3b82f6;"></i>
            <span style="font-weight: 700; font-size: 0.9rem;">JSON veya CSV dosyasını seçmek için tıklayın (veya sürükleyin)</span>
            <span style="font-size: 0.76rem; color: var(--text-muted);">Yalnızca 4 şıklı çoktan seçmeli (mc) sorular görsel ve şık resimleriyle birlikte aktarılır.</span>
            <input type="file" id="lq-import-file-input" accept=".json,.csv,application/json,text/csv" style="display: none;">
          </label>
        </div>
      ` : ''}

      ${quickAddHtml}

      <div class="glass-card" style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
          <h4 style="margin: 0;">📚 Soru Paketleri (${existingCats.length} Paket • ${getMcQuestions('all').length} Soru)</h4>
          <div style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;">
            ${existingCats.length > 0 ? `
              <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-select-all-packs">
                ${session.selectedPoolPacks.size === existingCats.length ? '☐ Seçimi Temizle' : '☑️ Tümünü Seç'}
              </button>
              ${session.selectedPoolPacks.size > 0 ? `
                <button type="button" class="btn btn-danger btn-sm" id="btn-lq-delete-selected-packs">
                  🗑️ Seçilileri Sil (${session.selectedPoolPacks.size})
                </button>
              ` : ''}
            ` : ''}
            <select id="lq-pool-filter-cat" class="form-control" style="width: auto; min-width: 200px;">
              <option value="all" ${session.poolFilterCategory === 'all' ? 'selected' : ''}>Tüm Paketler (${existingCats.length})</option>
              ${existingCats.map(c => `<option value="${esc(c)}" ${session.poolFilterCategory === c ? 'selected' : ''}>${esc(c)} (${getMcQuestions(c).length} soru)</option>`).join('')}
            </select>
          </div>
        </div>

        ${(() => {
          const catsToShow = session.poolFilterCategory === 'all'
            ? existingCats
            : existingCats.filter(c => c === session.poolFilterCategory);
          if (catsToShow.length === 0) {
            return `
              <div style="text-align: center; padding: 2rem; color: var(--text-muted);">
                Henüz 4 şıklı çoktan seçmeli soru paketi yok. Yukarıdan Yapay Zeka, Manuel Soru Ekle veya JSON/CSV Aktar ile oluşturabilirsiniz.
              </div>
            `;
          }
          return `
            <div style="display: flex; flex-direction: column; gap: 0.65rem;">
              ${catsToShow.map(catName => {
                const packQs = getMcQuestions(catName);
                const isExpanded = session.expandedPoolPacks.has(catName);
                const isRenamingThis = session.renamingPackName === catName;
                const isPackChecked = session.selectedPoolPacks.has(catName);
                return `
                  <div style="border: 1.5px solid ${isExpanded ? 'var(--primary)' : 'var(--border-color)'}; border-radius: 12px; background: var(--bg-secondary); overflow: hidden;">
                    <div data-lq-toggle-pack="${esc(catName)}" style="display: flex; align-items: center; justify-content: space-between; gap: 0.65rem; padding: 0.85rem 1rem; cursor: pointer; flex-wrap: wrap;">
                      <div style="display: flex; align-items: center; gap: 0.6rem; min-width: 0; flex: 1;">
                        <input type="checkbox" data-lq-select-pack="${esc(catName)}" ${isPackChecked ? 'checked' : ''} style="width: 17px; height: 17px; cursor: pointer; flex-shrink: 0;" title="Toplu silme için seç">
                        <span style="font-size: 1.15rem;">📁</span>
                        <strong style="font-size: 0.96rem; color: var(--text-primary);">${esc(catName)}</strong>
                        <span class="badge badge-primary" style="font-size: 0.72rem; font-weight: 800;">${packQs.length} Soru</span>
                      </div>
                      <div style="display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0;">
                        <button type="button" class="btn btn-secondary btn-sm" data-lq-add-to-pack="${esc(catName)}" title="Bu pakete soru ekle">➕ Soru Ekle</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-lq-export-pack="${esc(catName)}" title="Bu paketi JSON olarak indir">⬇️ İndir</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-lq-rename-pack-btn="${esc(catName)}" title="Paket adını değiştir">✏️ Adını Değiştir</button>
                        <button type="button" class="btn btn-danger btn-sm" data-lq-delete-pack="${esc(catName)}" title="Bu paketi sil">🗑️</button>
                        <span style="display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; background: var(--bg-card, var(--bg-primary)); border: 1px solid var(--border-color); transform: rotate(${isExpanded ? '180deg' : '0deg'}); transition: transform 0.15s ease;">
                          <i data-lucide="chevron-down" style="width: 15px; height: 15px;"></i>
                        </span>
                      </div>
                    </div>

                    ${isRenamingThis ? `
                      <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; padding: 0.65rem 1rem; border-top: 1px solid var(--border-color); background: var(--bg-card, var(--bg-primary));">
                        <input type="text" id="lq-rename-pack-input" class="form-control" value="${esc(catName)}" placeholder="Yeni paket adı..." style="flex: 1; min-width: 200px;">
                        <button type="button" class="btn btn-primary btn-sm" data-lq-rename-pack-save="${esc(catName)}">✅ Kaydet</button>
                        <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-rename-pack-cancel">İptal</button>
                      </div>
                    ` : ''}

                    ${isExpanded ? `
                      <div style="display: flex; flex-direction: column; gap: 0.5rem; padding: 0.75rem 1rem; border-top: 1px solid var(--border-color); background: var(--bg-card, var(--bg-primary)); max-height: 420px; overflow-y: auto;">
                        ${packQs.map((q, idx) => `
                          <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; padding: 0.7rem 0.85rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-color);">
                            <div style="flex: 1; min-width: 0;">
                              <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.25rem;">
                                <span class="badge badge-primary" style="font-size: 0.7rem;">#${idx + 1}</span>
                                ${q.image ? `<span class="badge" style="font-size: 0.7rem; background: rgba(16,185,129,0.14); color: #059669;">🖼️ Görselli</span>` : ''}
                              </div>
                              <div style="font-weight: 700; font-size: 0.88rem; margin-bottom: 0.35rem;">${esc(q.question)}</div>
                              <div style="display: flex; flex-wrap: wrap; gap: 0.4rem; font-size: 0.78rem;">
                                ${q.options.map((opt, oi) => {
                                  const optImg = Array.isArray(q.optionImages) ? q.optionImages[oi] : '';
                                  return `
                                    <span style="display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px; ${oi === q.correctIndex ? 'background: rgba(16,185,129,0.16); color: #059669; font-weight: 800; border: 1px solid rgba(16,185,129,0.4);' : 'background: var(--bg-card, var(--bg-primary)); color: var(--text-secondary);'}">
                                      ${letters[oi]}) ${optImg ? `<img src="${esc(optImg)}" style="height: 22px; border-radius: 3px; object-fit: cover;">` : ''}${esc(opt)}
                                    </span>
                                  `;
                                }).join('')}
                              </div>
                            </div>
                            <div style="display: flex; gap: 0.35rem; flex-shrink: 0;">
                              <button type="button" class="btn btn-secondary btn-sm" data-lq-edit-q="${esc(q.id)}" title="Soruyu Düzenle">
                                <i data-lucide="pencil" style="width: 14px; height: 14px;"></i>
                              </button>
                              <button type="button" class="btn btn-danger btn-sm" data-lq-del-q="${esc(q.id)}" title="Soruyu Sil">
                                <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                              </button>
                            </div>
                          </div>
                        `).join('')}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `;
        })()}
      </div>
    `;

    panel.querySelector('#btn-lq-pool-ai')?.addEventListener('click', () => {
      if (typeof window.openQuizAIGeneratorModal === 'function') {
        window.openQuizAIGeneratorModal({ onlyMc: true });
        const aiModal = document.getElementById('modal-quiz-ai-generator');
        if (aiModal && !aiModal.dataset.lqRefreshBound) {
          aiModal.dataset.lqRefreshBound = '1';
          const observer = new MutationObserver(() => {
            if (!aiModal.classList.contains('active')) {
              const lqView = document.getElementById('games-live-quiz-view');
              if (lqView && lqView.style.display !== 'none') render();
            }
          });
          observer.observe(aiModal, { attributes: true, attributeFilter: ['class'] });
        }
      }
    });

    panel.querySelector('#btn-lq-pool-quick')?.addEventListener('click', () => {
      session.editingQuestionId = null;
      session.quickAddImageData = '';
      session.quickAddOptionImages = ['', '', '', ''];
      session.quickAddDraft = { text: '', options: ['', '', '', ''], answer: '0' };
      session.showQuickAddQuestion = true;
      render();
    });

    panel.querySelector('#btn-lq-pool-open-main')?.addEventListener('click', () => {
      session.showImportPanel = !session.showImportPanel;
      session.showQuickAddQuestion = false;
      render();
    });

    panel.querySelector('#btn-lq-close-import')?.addEventListener('click', () => {
      session.showImportPanel = false;
      render();
    });

    const handleImportFile = (file) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          importMcQuestionsFromText(file.name, String(ev.target.result || ''));
          render();
        } catch (err) {
          showToast('Dosya okunurken hata oluştu: ' + err.message, 'danger');
        }
      };
      reader.readAsText(file, 'UTF-8');
    };

    panel.querySelector('#lq-import-file-input')?.addEventListener('change', (e) => {
      handleImportFile(e.target.files && e.target.files[0]);
    });

    const dropzone = panel.querySelector('#lq-import-dropzone');
    if (dropzone) {
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.style.borderColor = '#3b82f6';
      });
      dropzone.addEventListener('dragleave', () => {
        dropzone.style.borderColor = 'var(--border-color)';
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.style.borderColor = 'var(--border-color)';
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleImportFile(e.dataTransfer.files[0]);
        }
      });
    }

    panel.querySelector('#btn-lq-close-quick-add')?.addEventListener('click', () => {
      session.showQuickAddQuestion = false;
      session.editingQuestionId = null;
      session.quickAddImageData = '';
      session.quickAddOptionImages = ['', '', '', ''];
      session.quickAddDraft = { text: '', options: ['', '', '', ''], answer: '0' };
      render();
    });

    const syncQuickDraftFromDom = () => {
      session.quickAddDraft.text = panel.querySelector('#lq-qa-text')?.value || '';
      session.quickAddDraft.options = [0, 1, 2, 3].map(i => {
        const inp = panel.querySelector(`#lq-qa-opt-${i}`);
        return inp ? inp.value : (session.quickAddDraft.options[i] || '');
      });
      session.quickAddDraft.answer = panel.querySelector('#lq-qa-answer')?.value || '0';
    };

    panel.querySelector('#lq-qa-text')?.addEventListener('input', syncQuickDraftFromDom);
    panel.querySelector('#lq-qa-answer')?.addEventListener('change', syncQuickDraftFromDom);
    [0, 1, 2, 3].forEach(i => {
      panel.querySelector(`#lq-qa-opt-${i}`)?.addEventListener('input', syncQuickDraftFromDom);
    });

    panel.querySelector('#lq-qa-cat-select')?.addEventListener('change', (e) => {
      const catInput = panel.querySelector('#lq-qa-cat');
      if (!catInput) return;
      if (e.target.value === '__new__') {
        catInput.style.display = '';
        catInput.value = '';
        catInput.focus();
      } else {
        catInput.style.display = 'none';
        catInput.value = e.target.value;
      }
    });

    panel.querySelector('#lq-qa-image-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      syncQuickDraftFromDom();
      session.quickAddImageData = await compressQuizImageFile(file);
      render();
    });
    panel.querySelector('#btn-lq-qa-clear-img')?.addEventListener('click', () => {
      syncQuickDraftFromDom();
      session.quickAddImageData = '';
      render();
    });

    panel.querySelectorAll('[data-lq-opt-img]').forEach(inp => {
      inp.addEventListener('change', async (e) => {
        const idx = parseInt(inp.getAttribute('data-lq-opt-img'), 10);
        const file = e.target.files && e.target.files[0];
        if (!file || isNaN(idx)) return;
        syncQuickDraftFromDom();
        session.quickAddOptionImages[idx] = await compressQuizImageFile(file);
        render();
      });
    });

    panel.querySelectorAll('[data-lq-opt-clear]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-lq-opt-clear'), 10);
        if (isNaN(idx)) return;
        syncQuickDraftFromDom();
        session.quickAddOptionImages[idx] = '';
        render();
      });
    });

    const handleQuickSave = (keepOpen) => {
      const catSelect = panel.querySelector('#lq-qa-cat-select');
      const catInput = panel.querySelector('#lq-qa-cat');
      const rawCat = (catSelect && catSelect.value !== '__new__')
        ? catSelect.value
        : (catInput ? catInput.value.trim() : '');
      const cat = rawCat || 'Genel';
      const txt = panel.querySelector('#lq-qa-text')?.value.trim() || '';
      const optImgs = session.quickAddOptionImages.slice(0, 4);
      const opts = [0, 1, 2, 3].map(i => {
        if (optImgs[i]) return '';
        return panel.querySelector(`#lq-qa-opt-${i}`)?.value.trim() || '';
      });
      const ans = panel.querySelector('#lq-qa-answer')?.value || '0';
      const hasInvalidOpt = opts.some((o, i) => !o && !optImgs[i]);
      if (!txt || hasInvalidOpt) {
        showToast('Lütfen soru metnini girin ve 4 şıkkın her biri için metin yazın veya görsel ekleyin.', 'warning');
        return;
      }
      if (session.editingQuestionId) {
        updateMcQuestion(session.editingQuestionId, {
          category: cat,
          text: txt,
          options: opts,
          optionImages: optImgs,
          answerIdx: ans,
          image: session.quickAddImageData || ''
        });
        showToast('Soru güncellendi!', 'success');
      } else {
        saveQuickMcQuestion({
          category: cat,
          text: txt,
          options: opts,
          optionImages: optImgs,
          answerIdx: ans,
          image: session.quickAddImageData || ''
        });
        showToast(`"${cat}" paketine soru eklendi!`, 'success');
      }
      session.category = cat;
      session.poolFilterCategory = cat;
      session.expandedPoolPacks.add(cat);
      session.editingQuestionId = null;
      session.showQuickAddQuestion = Boolean(keepOpen);
      session.quickAddImageData = '';
      session.quickAddOptionImages = ['', '', '', ''];
      session.quickAddDraft = { text: '', options: ['', '', '', ''], answer: '0' };
      render();
    };

    panel.querySelector('#btn-lq-save-quick-add')?.addEventListener('click', () => handleQuickSave(false));
    panel.querySelector('#btn-lq-save-quick-add-next')?.addEventListener('click', () => handleQuickSave(true));

    panel.querySelector('#lq-pool-filter-cat')?.addEventListener('change', (e) => {
      session.poolFilterCategory = e.target.value;
      session.renamingPackName = null;
      if (e.target.value !== 'all') {
        session.expandedPoolPacks.add(e.target.value);
      }
      render();
    });

    panel.querySelectorAll('[data-lq-toggle-pack]').forEach(hdr => {
      hdr.addEventListener('click', (e) => {
        if (e.target.closest('button, input')) return;
        const catName = hdr.getAttribute('data-lq-toggle-pack');
        if (session.expandedPoolPacks.has(catName)) {
          session.expandedPoolPacks.delete(catName);
        } else {
          session.expandedPoolPacks.add(catName);
        }
        render();
      });
    });

    panel.querySelectorAll('[data-lq-select-pack]').forEach(chk => {
      chk.addEventListener('click', (e) => e.stopPropagation());
      chk.addEventListener('change', () => {
        const catName = chk.getAttribute('data-lq-select-pack');
        if (chk.checked) session.selectedPoolPacks.add(catName);
        else session.selectedPoolPacks.delete(catName);
        render();
      });
    });

    panel.querySelector('#btn-lq-select-all-packs')?.addEventListener('click', () => {
      if (session.selectedPoolPacks.size === existingCats.length) {
        session.selectedPoolPacks.clear();
      } else {
        existingCats.forEach(c => session.selectedPoolPacks.add(c));
      }
      render();
    });

    panel.querySelector('#btn-lq-delete-selected-packs')?.addEventListener('click', () => {
      const selected = Array.from(session.selectedPoolPacks);
      if (selected.length === 0) return;
      if (confirm(`Seçili ${selected.length} soru paketini ve içindeki tüm soruları silmek istediğinize emin misiniz?`)) {
        const removed = deleteQuestionPacks(selected);
        selected.forEach(c => {
          session.selectedPoolPacks.delete(c);
          session.expandedPoolPacks.delete(c);
          if (session.category === c) session.category = 'all';
          if (session.poolFilterCategory === c) session.poolFilterCategory = 'all';
        });
        showToast(`${selected.length} paket (${removed} soru) silindi.`, 'info');
        render();
      }
    });

    panel.querySelectorAll('[data-lq-delete-pack]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const catName = btn.getAttribute('data-lq-delete-pack');
        if (confirm(`"${catName}" paketindeki tüm soruları silmek istediğinize emin misiniz?`)) {
          const removed = deleteQuestionPacks([catName]);
          session.selectedPoolPacks.delete(catName);
          session.expandedPoolPacks.delete(catName);
          if (session.category === catName) session.category = 'all';
          if (session.poolFilterCategory === catName) session.poolFilterCategory = 'all';
          showToast(`"${catName}" paketi (${removed} soru) silindi.`, 'info');
          render();
        }
      });
    });

    panel.querySelectorAll('[data-lq-add-to-pack]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const catName = btn.getAttribute('data-lq-add-to-pack');
        session.poolFilterCategory = catName;
        session.editingQuestionId = null;
        session.quickAddImageData = '';
        session.quickAddOptionImages = ['', '', '', ''];
        session.quickAddDraft = { category: catName, text: '', options: ['', '', '', ''], answer: '0' };
        session.showQuickAddQuestion = true;
        session.showImportPanel = false;
        render();
        setTimeout(() => document.getElementById('lq-quick-add-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      });
    });

    panel.querySelectorAll('[data-lq-export-pack]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const catName = btn.getAttribute('data-lq-export-pack');
        const packQs = getMcQuestions(catName);
        if (packQs.length === 0) return;
        const exportData = packQs.map(q => ({
          type: 'mc',
          category: q.category || catName,
          text: q.question || q.text || '',
          answer: q.correctIndex !== undefined ? q.correctIndex : (q.answer || 0),
          options: q.options || ['', '', '', ''],
          optionImages: Array.isArray(q.optionImages) ? q.optionImages : undefined,
          explanation: q.explanation || '',
          image: q.image || ''
        }));
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const slug = catName.toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, '_').replace(/^_+|_+$/g, '') || 'paket';
        a.href = url;
        a.download = `canli_quiz_${slug}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast(`"${catName}" paketi (${exportData.length} soru) indirildi.`, 'success');
      });
    });

    panel.querySelectorAll('[data-lq-rename-pack-btn]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const catName = btn.getAttribute('data-lq-rename-pack-btn');
        session.renamingPackName = (session.renamingPackName === catName) ? null : catName;
        render();
        setTimeout(() => panel.querySelector('#lq-rename-pack-input')?.focus(), 30);
      });
    });

    panel.querySelector('#btn-lq-rename-pack-cancel')?.addEventListener('click', () => {
      session.renamingPackName = null;
      render();
    });

    panel.querySelectorAll('[data-lq-rename-pack-save]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oldName = btn.getAttribute('data-lq-rename-pack-save');
        const newName = panel.querySelector('#lq-rename-pack-input')?.value.trim() || '';
        if (!newName) {
          showToast('Lütfen geçerli bir paket adı girin.', 'warning');
          return;
        }
        if (newName !== oldName) {
          renameQuestionPack(oldName, newName);
          if (session.category === oldName) session.category = newName;
          if (session.poolFilterCategory === oldName) session.poolFilterCategory = newName;
          if (session.expandedPoolPacks.has(oldName)) {
            session.expandedPoolPacks.delete(oldName);
            session.expandedPoolPacks.add(newName);
          }
          showToast(`Paket adı "${newName}" olarak güncellendi.`, 'success');
        }
        session.renamingPackName = null;
        render();
      });
    });

    panel.querySelectorAll('[data-lq-edit-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qId = btn.getAttribute('data-lq-edit-q');
        const targetQ = filteredQuestions.find(item => String(item.id) === String(qId));
        if (!targetQ) return;
        session.editingQuestionId = targetQ.id;
        session.showQuickAddQuestion = true;
        session.quickAddImageData = targetQ.image || '';
        session.quickAddOptionImages = Array.isArray(targetQ.optionImages)
          ? [0, 1, 2, 3].map(i => targetQ.optionImages[i] || '')
          : ['', '', '', ''];
        session.quickAddDraft = {
          category: targetQ.category || 'Genel',
          text: targetQ.question || '',
          options: [0, 1, 2, 3].map(i => (targetQ.options && targetQ.options[i]) || ''),
          answer: String(targetQ.correctIndex || 0)
        };
        render();
        setTimeout(() => {
          document.getElementById('lq-quick-add-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 40);
      });
    });

    panel.querySelectorAll('[data-lq-del-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qId = btn.getAttribute('data-lq-del-q');
        if (confirm('Bu soruyu soru havuzundan silmek istediğinize emin misiniz?')) {
          deleteQuestionById(qId);
          showToast('Soru silindi.', 'info');
          render();
        }
      });
    });
  }

  // -------------------------------------------------------------------------
  // SEKME 3: YARIŞMA AYARLARI (Soru Süresi + Grup Kurulumu)
  // -------------------------------------------------------------------------
  function renderSettingsTab() {
    const panel = document.getElementById('lq-tab-settings');
    if (!panel) return;

    const assignedIds = new Set();
    session.groups.forEach(g => g.memberIds.forEach(id => assignedIds.add(id)));
    const unassignedStudents = session.students.filter(s => !assignedIds.has(s.id));
    if (!session.activeGroupId && session.groups[0]) session.activeGroupId = session.groups[0].id;

    panel.innerHTML = `
      <div class="glass-card" style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem;">
        <h3 style="margin: 0; color: var(--primary);">⏱️ Süre &amp; Genel Yarışma Ayarları</h3>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; align-items: end;">
          <div>
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Soru Başına Süre</label>
            <select id="lq-settings-duration" class="form-control">
              ${[15, 20, 30, 45, 60, 0].map(sec => `<option value="${sec}" ${session.durationSec === sec ? 'selected' : ''}>${sec === 0 ? 'Süresiz' : sec + ' saniye'}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Grup Cevaplama Kuralı</label>
            <select id="lq-settings-group-rule" class="form-control">
              <option value="captain" ${session.groupRule === 'captain' ? 'selected' : ''}>Grup Kaptanı Tek Kart (En Hızlı Tarama)</option>
              <option value="all" ${session.groupRule === 'all' ? 'selected' : ''}>Tüm Üyeler Kart Kaldırır (Üye Başına +10 Puan)</option>
            </select>
          </div>
          <div>
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Grup Yarışmasında Kazanan Gruba Puan Verilsin mi?</label>
            <select id="lq-settings-award-enabled" class="form-control">
              <option value="yes" ${session.awardWinnerPoints ? 'selected' : ''}>Evet, Tüm Üyelere Ayrı Ayrı Puan Verilsin</option>
              <option value="no" ${!session.awardWinnerPoints ? 'selected' : ''}>Hayır, Puan Verilmesin</option>
            </select>
          </div>
          <div id="lq-settings-points-wrap" style="${session.awardWinnerPoints ? '' : 'display: none;'}">
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Kazanan Grup Üyelerine Verilecek Puan</label>
            <input type="number" id="lq-settings-award-amount" class="form-control" min="1" max="100" value="${session.winnerPointsAmount}">
          </div>
          <div>
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Bireysel Yarışmada Puan Verilsin mi?</label>
            <select id="lq-settings-ind-award-enabled" class="form-control">
              <option value="yes" ${session.awardIndividualPoints ? 'selected' : ''}>Evet, Dereceye Girenlere Puan Verilsin</option>
              <option value="no" ${!session.awardIndividualPoints ? 'selected' : ''}>Hayır, Puan Verilmesin</option>
            </select>
          </div>
          <div id="lq-settings-ind-top-wrap" style="${session.awardIndividualPoints ? '' : 'display: none;'}">
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Bireyselde İlk Kaç Öğrenciye Puan Verilsin?</label>
            <input type="number" id="lq-settings-ind-top" class="form-control" min="1" max="30" value="${session.individualTopCount}">
          </div>
          <div id="lq-settings-ind-amt-wrap" style="${session.awardIndividualPoints ? '' : 'display: none;'}">
            <label style="font-weight: 700; font-size: 0.84rem; display: block; margin-bottom: 0.35rem;">Bireyselde Kaçar Puan Verilsin?</label>
            <input type="number" id="lq-settings-ind-amount" class="form-control" min="1" max="100" value="${session.individualPointsAmount}">
          </div>
        </div>
      </div>

      <div class="glass-card" style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.85rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
          <h3 style="margin: 0; color: var(--primary);">👥 Grup Kurulumu &amp; Üye Dağıtımı</h3>
          <div style="display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: center;">
            <select id="lq-group-count" class="form-control" style="width: auto; padding: 0.3rem 0.5rem; font-size: 0.82rem;">
              ${[2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${session.groups.length === n ? 'selected' : ''}>${n} Grup</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-auto-groups">🎲 Dengeli Dağıt</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-clear-groups">🧹 Temizle</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-load-groups">📂 Kayıtlı Yükle</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-save-groups">💾 Kaydet</button>
          </div>
        </div>

        <p style="margin: 0; font-size: 0.78rem; color: var(--text-muted);">
          Her grubun arama kutusuna öğrencinin isminden birkaç harf yazıp tıklayarak doğrudan ekleyebilirsiniz. Üye etiketindeki <strong>⭐</strong> kaptanı belirler, <strong>×</strong> gruptan çıkarır.
        </p>

        <div class="lq-groups-grid">
          ${session.groups.map(g => {
            const isTarget = session.activeGroupId === g.id;
            return `
            <div class="lq-group-box ${isTarget ? 'is-target' : ''}" data-lq-select-group="${esc(g.id)}" style="border-top: 3px solid ${g.color}; ${isTarget ? 'box-shadow: 0 0 0 2px var(--primary);' : ''}">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
                <input type="text" class="lq-group-name-input" data-lq-rename-group="${esc(g.id)}" value="${esc(g.name)}" style="font-size: 0.88rem; font-weight: 800; color: ${g.color}; background: transparent; border: none; border-bottom: 1px dashed transparent; width: 130px; padding: 1px 2px;" />
                <span style="font-size: 0.72rem; color: var(--text-muted);">${g.memberIds.length} Kişi ${isTarget ? '• Hedef' : ''}</span>
              </div>
              <div style="position: relative;">
                <input type="text" class="form-control lq-group-quick-search" data-lq-search-group="${esc(g.id)}" placeholder="🔍 İsim veya no ile öğrenci ekle..." style="font-size: 0.76rem; padding: 0.28rem 0.5rem; height: auto;" autocomplete="off" />
                <div class="lq-group-search-results" data-lq-search-results="${esc(g.id)}" style="display: none;"></div>
              </div>
              <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                ${g.memberIds.length === 0 ? `<span style="font-size: 0.74rem; color: var(--text-muted); font-style: italic;">Üye yok</span>` : ''}
                ${g.memberIds.map(sid => {
                  const stu = session.students.find(s => s.id === sid);
                  if (!stu) return '';
                  const isCap = g.captainId === sid;
                  return `
                    <span class="lq-group-member-pill ${isCap ? 'captain' : ''}">
                      <span data-lq-cap="${esc(g.id)}:${esc(sid)}" title="Kaptan yap">${isCap ? '⭐ ' : ''}#${stu.cardId} ${esc(stu.name)}</span>
                      <button type="button" data-lq-remove="${esc(g.id)}:${esc(sid)}" title="Gruptan çıkar" style="border: none; background: transparent; color: var(--danger); font-weight: 800; cursor: pointer; padding: 0 2px; line-height: 1;">×</button>
                    </span>
                  `;
                }).join('')}
              </div>
            </div>
          `;
          }).join('')}
        </div>

        ${unassignedStudents.length > 0 ? `
          <div style="padding: 0.65rem 0.8rem; border-radius: 8px; border: 1px dashed var(--border-color); background: var(--bg-card, var(--bg-primary));">
            <div style="font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); margin-bottom: 0.45rem;">
              Atanmamış Öğrenciler (${unassignedStudents.length}) — Seçili gruba eklemek için tıklayın:
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 5px;">
              ${unassignedStudents.map(s => `
                <button type="button" class="lq-group-member-pill" data-lq-assign="${esc(s.id)}" style="cursor: pointer;">
                  + #${s.cardId} ${esc(s.name)}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    panel.querySelector('#lq-settings-duration')?.addEventListener('change', (e) => {
      session.durationSec = parseInt(e.target.value, 10) || 0;
      persistSettings();
      showToast('Soru süresi kaydedildi.', 'success');
    });
    panel.querySelector('#lq-settings-group-rule')?.addEventListener('change', (e) => {
      session.groupRule = e.target.value === 'all' ? 'all' : 'captain';
      persistSettings();
      showToast('Grup cevaplama kuralı kaydedildi.', 'success');
    });
    panel.querySelector('#lq-settings-award-enabled')?.addEventListener('change', (e) => {
      session.awardWinnerPoints = e.target.value === 'yes';
      persistSettings();
      render();
      showToast(session.awardWinnerPoints ? 'Yarışma sonu puan verme açıldı.' : 'Yarışma sonu puan verme kapatıldı.', 'info');
    });
    panel.querySelector('#lq-settings-award-amount')?.addEventListener('change', (e) => {
      const val = Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 5));
      session.winnerPointsAmount = val;
      e.target.value = val;
      persistSettings();
      showToast(`Kazanan grup üyelerine verilecek puan +${val} olarak ayarlandı.`, 'success');
    });
    panel.querySelector('#lq-settings-ind-award-enabled')?.addEventListener('change', (e) => {
      session.awardIndividualPoints = e.target.value === 'yes';
      persistSettings();
      render();
      showToast(session.awardIndividualPoints ? 'Bireysel yarışma puanlama açıldı.' : 'Bireysel yarışma puanlama kapatıldı.', 'info');
    });
    panel.querySelector('#lq-settings-ind-top')?.addEventListener('change', (e) => {
      const val = Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 3));
      session.individualTopCount = val;
      e.target.value = val;
      persistSettings();
      showToast(`Bireyselde ilk ${val} öğrenciye puan verilecek.`, 'success');
    });
    panel.querySelector('#lq-settings-ind-amount')?.addEventListener('change', (e) => {
      const val = Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 5));
      session.individualPointsAmount = val;
      e.target.value = val;
      persistSettings();
      showToast(`Bireyselde verilecek puan +${val} olarak ayarlandı.`, 'success');
    });

    panel.querySelector('#lq-group-count')?.addEventListener('change', (e) => {
      buildBalancedGroups(e.target.value);
      render();
    });
    panel.querySelector('#btn-lq-auto-groups')?.addEventListener('click', () => {
      const cnt = panel.querySelector('#lq-group-count')?.value || session.groups.length || 4;
      buildBalancedGroups(cnt);
      render();
    });
    panel.querySelector('#btn-lq-clear-groups')?.addEventListener('click', clearGroupsMembers);
    panel.querySelector('#btn-lq-save-groups')?.addEventListener('click', saveGroupsConfig);
    panel.querySelector('#btn-lq-load-groups')?.addEventListener('click', () => loadSavedGroupsConfig(false));

    panel.querySelectorAll('[data-lq-select-group]').forEach(box => {
      box.addEventListener('click', (e) => {
        if (e.target.closest('input, button, [data-lq-cap], [data-lq-remove]')) return;
        session.activeGroupId = box.getAttribute('data-lq-select-group');
        render();
      });
    });

    panel.querySelectorAll('[data-lq-rename-group]').forEach(inp => {
      inp.addEventListener('input', () => {
        const gid = inp.getAttribute('data-lq-rename-group');
        const grp = session.groups.find(g => g.id === gid);
        if (grp) grp.name = inp.value;
      });
    });

    panel.querySelectorAll('[data-lq-cap]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const [gid, sid] = el.getAttribute('data-lq-cap').split(':');
        const grp = session.groups.find(g => g.id === gid);
        if (grp) {
          grp.captainId = sid;
          render();
        }
      });
    });

    panel.querySelectorAll('[data-lq-remove]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const [gid, sid] = btn.getAttribute('data-lq-remove').split(':');
        const grp = session.groups.find(g => g.id === gid);
        if (grp) {
          grp.memberIds = grp.memberIds.filter(id => id !== sid);
          if (grp.captainId === sid) grp.captainId = grp.memberIds[0] || null;
          render();
        }
      });
    });

    panel.querySelectorAll('[data-lq-assign]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-lq-assign');
        const target = session.groups.find(g => g.id === session.activeGroupId) || session.groups[0];
        if (target && sid && !target.memberIds.includes(sid)) {
          target.memberIds.push(sid);
          if (!target.captainId) target.captainId = sid;
          render();
        }
      });
    });

    panel.querySelectorAll('[data-lq-search-group]').forEach(inp => {
      const gid = inp.getAttribute('data-lq-search-group');
      const resBox = panel.querySelector(`[data-lq-search-results="${CSS.escape(gid)}"]`);
      if (!resBox) return;

      const updateSearchDropdown = () => {
        const q = inp.value.toLocaleLowerCase('tr-TR').trim();
        if (!q) {
          resBox.style.display = 'none';
          resBox.innerHTML = '';
          return;
        }
        const targetGrp = session.groups.find(g => g.id === gid);
        const matches = session.students.filter(s => {
          if (targetGrp && targetGrp.memberIds.includes(s.id)) return false;
          const haystack = `${s.name} ${s.number || ''} ${s.cardId}`.toLocaleLowerCase('tr-TR');
          return haystack.includes(q);
        }).slice(0, 8);

        if (matches.length === 0) {
          resBox.innerHTML = `<div style="padding: 6px 8px; font-size: 0.74rem; color: var(--text-muted);">Eşleşen öğrenci yok</div>`;
          resBox.style.display = 'block';
          return;
        }

        resBox.innerHTML = matches.map(s => {
          const curGrp = session.groups.find(g => g.memberIds.includes(s.id));
          return `
            <button type="button" class="lq-group-search-item" data-lq-quick-pick="${esc(gid)}:${esc(s.id)}">
              <span>#${s.cardId} ${esc(s.name)}</span>
              <span style="font-size: 0.7rem; color: var(--text-muted);">${curGrp ? `${esc(curGrp.name)}'den taşı` : '+ Ekle'}</span>
            </button>
          `;
        }).join('');
        resBox.style.display = 'block';

        resBox.querySelectorAll('[data-lq-quick-pick]').forEach(pickBtn => {
          pickBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const [targetGid, sid] = pickBtn.getAttribute('data-lq-quick-pick').split(':');
            session.groups.forEach(g => {
              if (g.id !== targetGid && g.memberIds.includes(sid)) {
                g.memberIds = g.memberIds.filter(id => id !== sid);
                if (g.captainId === sid) g.captainId = g.memberIds[0] || null;
              }
            });
            const tgt = session.groups.find(g => g.id === targetGid);
            if (tgt && !tgt.memberIds.includes(sid)) {
              tgt.memberIds.push(sid);
              if (!tgt.captainId) tgt.captainId = sid;
              session.activeGroupId = tgt.id;
            }
            render();
          });
        });
      };

      inp.addEventListener('input', updateSearchDropdown);
      inp.addEventListener('click', (e) => e.stopPropagation());
    });
  }

  // -------------------------------------------------------------------------
  // SEKME 4: SKOR TABLOSU
  // -------------------------------------------------------------------------
  function renderLeaderboardTab() {
    const panel = document.getElementById('lq-tab-leaderboard');
    if (!panel) return;

    const lb = loadLeaderboard();
    const stuRows = Object.values(lb.students || {}).sort((a, b) => b.score - a.score);
    const grpRows = Object.values(lb.groups || {}).sort((a, b) => b.score - a.score);

    panel.innerHTML = `
      <div class="glass-card" style="padding: 1.25rem; display: flex; flex-direction: column; gap: 1rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
          <div>
            <h3 style="margin: 0 0 0.2rem 0; color: var(--primary);">🏆 Kartlı Canlı Quiz Skor Tablosu</h3>
            <p style="margin: 0; font-size: 0.84rem; color: var(--text-muted);">Tamamlanan canlı quiz oturumlarından biriken bireysel ve grup puanları</p>
          </div>
          <button type="button" class="btn btn-danger btn-sm" id="btn-lq-reset-lb">🧹 Skorları Sıfırla</button>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem;">
          <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 12px; padding: 1rem;">
            <h4 style="margin: 0 0 0.65rem 0;">👤 Bireysel Sıralama</h4>
            ${stuRows.length === 0 ? `<p style="color: var(--text-muted); font-size: 0.84rem; margin: 0;">Henüz bireysel skor kaydı yok.</p>` : `
              <div style="display: flex; flex-direction: column; gap: 0.4rem; max-height: 360px; overflow-y: auto;">
                ${stuRows.map((r, i) => `
                  <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.45rem 0.65rem; border-radius: 8px; background: var(--bg-card, var(--bg-primary));">
                    <span><strong>${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `${i + 1}.`))}</strong> ${esc(r.name)}</span>
                    <span class="badge badge-primary" style="font-weight: 800;">${r.score} Puan</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 12px; padding: 1rem;">
            <h4 style="margin: 0 0 0.65rem 0;">👥 Grup Sıralaması</h4>
            ${grpRows.length === 0 ? `<p style="color: var(--text-muted); font-size: 0.84rem; margin: 0;">Henüz grup skor kaydı yok.</p>` : `
              <div style="display: flex; flex-direction: column; gap: 0.4rem; max-height: 360px; overflow-y: auto;">
                ${grpRows.map((r, i) => `
                  <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.45rem 0.65rem; border-radius: 8px; background: var(--bg-card, var(--bg-primary)); border-left: 3px solid ${r.color || 'var(--primary)'};">
                    <span><strong>${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `${i + 1}.`))}</strong> ${esc(r.name)}</span>
                    <span class="badge badge-primary" style="font-weight: 800;">${r.score} Puan</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    `;

    panel.querySelector('#btn-lq-reset-lb')?.addEventListener('click', () => {
      if (confirm('Kartlı Canlı Quiz skor tablosunu sıfırlamak istediğinize emin misiniz?')) {
        saveLeaderboard({ students: {}, groups: {} });
        render();
        showToast('Skor tablosu sıfırlandı.', 'info');
      }
    });
  }

  // -------------------------------------------------------------------------
  // CANLI TAHTA SORU & SONUÇ EKRANLARI (Yarışma Alanı içinde)
  // -------------------------------------------------------------------------
  function renderBoard(panel) {
    const q = session.questions[session.currentIndex];
    const letters = ['A', 'B', 'C', 'D'];
    const correctLetter = letters[parseInt(q.correctIndex, 10)] || 'A';
    const isRevealed = session.phase === 'revealed';

    const counts = { A: 0, B: 0, C: 0, D: 0 };
    Object.values(session.currentAnswers).forEach(ans => {
      if (counts[ans] !== undefined) counts[ans]++;
    });

    let rosterHtml = '';
    let scannedCount = 0;
    let totalCount = 0;

    if (session.mode === 'group' && session.groupRule === 'captain') {
      totalCount = session.groups.length;
      rosterHtml = session.groups.map(g => {
        const cap = session.students.find(s => s.id === g.captainId) || session.students.find(s => g.memberIds.includes(s.id));
        const ans = cap ? session.currentAnswers[cap.cardId] : null;
        if (ans) scannedCount++;
        let cls = ans ? 'scanned' : '';
        if (isRevealed && ans) cls = (ans === correctLetter) ? 'correct' : 'wrong';
        return `<span class="lq-roster-pill ${cls}" style="border-left: 3px solid ${g.color};">${esc(g.name)} ${ans ? (isRevealed ? `(${ans})` : '✓') : ''}</span>`;
      }).join('');
    } else {
      totalCount = session.students.length;
      rosterHtml = session.students.map(s => {
        const ans = session.currentAnswers[s.cardId];
        if (ans) scannedCount++;
        let cls = ans ? 'scanned' : '';
        if (isRevealed && ans) cls = (ans === correctLetter) ? 'correct' : 'wrong';
        return `<span class="lq-roster-pill ${cls}">#${s.cardId} ${esc(s.name)} ${ans ? (isRevealed ? `(${ans})` : '✓') : ''}</span>`;
      }).join('');
    }

    panel.innerHTML = `
      <div class="lq-board-topbar">
        <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
          <span class="badge badge-primary" style="font-weight: 800;">Soru ${session.currentIndex + 1} / ${session.questions.length}</span>
          <span class="badge" style="background: rgba(16,185,129,0.14); color: #059669; font-weight: 700;">
            ${session.mode === 'group' ? '👥 Grup Modu' : '👤 Bireysel Mod'}
          </span>
          <span id="lq-timer-badge" class="badge" style="font-weight: 800;">
            ${session.durationSec === 0 ? '∞ Süresiz' : (session.timeLeft > 0 ? `⏱️ ${session.timeLeft} sn` : '⏰ Süre Doldu!')}
          </span>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
          <span style="font-size: 0.85rem; font-weight: 800; color: var(--primary);">📡 Okunan: ${scannedCount} / ${totalCount}</span>
          ${!isRevealed
            ? `<button type="button" class="btn btn-success btn-sm" id="btn-lq-reveal" style="font-weight: 800;">👁️ Cevabı Aç</button>`
            : `<button type="button" class="btn btn-primary btn-sm" id="btn-lq-next" style="font-weight: 800;">${session.currentIndex + 1 < session.questions.length ? '➡️ Sonraki Soru' : '🏁 Sonuçları Gör'}</button>`
          }
          <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-abort">⏹️ Bitir</button>
        </div>
      </div>

      <div class="lq-question-box">
        ${q.image ? `<div style="margin-bottom: 0.85rem;"><img src="${esc(q.image)}" alt="Soru görseli" style="max-height: 280px; max-width: 100%; border-radius: 10px; object-fit: contain; border: 1px solid var(--border-color);"></div>` : ''}
        <div>${esc(q.question)}</div>
      </div>

      <div class="lq-options-grid">
        ${q.options.map((opt, idx) => {
          const ltr = letters[idx];
          const isCorr = ltr === correctLetter;
          const extraCls = isRevealed ? (isCorr ? 'is-correct' : 'is-dimmed') : '';
          const optImg = Array.isArray(q.optionImages) ? q.optionImages[idx] : '';
          return `
            <div class="lq-option-card lq-opt-${ltr} ${extraCls}">
              <span class="lq-option-letter">${ltr}</span>
              <div style="flex: 1; display: flex; align-items: center; gap: 0.65rem; min-width: 0;">
                ${optImg ? `<img src="${esc(optImg)}" alt="${ltr} görseli" style="max-height: 130px; max-width: 200px; border-radius: 8px; object-fit: contain; background: #fff; border: 1px solid var(--border-color);">` : ''}
                ${opt ? `<span>${esc(opt)}</span>` : ''}
              </div>
              ${isRevealed ? `<span class="badge" style="font-weight: 800;">${counts[ltr]} kişi</span>` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <div class="glass-card" style="padding: 0.75rem 0.9rem; border: 1px solid var(--border-color);">
        <div style="font-size: 0.76rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.45rem;">
          ${isRevealed ? 'Sınıf Cevap Dağılımı:' : 'Telefon Kamerasından Gelen Canlı Okumalar (Şıklar gizli tutulur):'}
        </div>
        <div class="lq-scan-roster">${rosterHtml}</div>
      </div>
    `;

    panel.querySelector('#btn-lq-reveal')?.addEventListener('click', revealAnswer);
    panel.querySelector('#btn-lq-next')?.addEventListener('click', nextQuestion);
    panel.querySelector('#btn-lq-abort')?.addEventListener('click', () => {
      if (confirm('Yarışmayı sonlandırmak istediğinize emin misiniz?')) {
        stopTimer();
        session.active = false;
        session.phase = 'setup';
        syncSessionToTerminal();
        render();
      }
    });
  }

  function renderSummary(panel) {
    let rowsHtml = '';
    if (session.mode === 'group') {
      const sorted = [...session.groups].sort((a, b) => b.score - a.score);
      rowsHtml = sorted.map((g, i) => `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; border-radius: 10px; background: var(--bg-secondary); border-left: 4px solid ${g.color};">
          <div style="display: flex; align-items: center; gap: 0.65rem;">
            <strong style="font-size: 1.1rem;">${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `${i + 1}.`))}</strong>
            <strong>${esc(g.name)}</strong>
          </div>
          <span class="badge badge-primary" style="font-size: 0.9rem; font-weight: 800;">${g.score} Puan</span>
        </div>
      `).join('');
    } else {
      const sorted = [...session.students]
        .map(s => ({ ...s, score: session.scoresByStudent[s.id] || 0 }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 15);
      rowsHtml = sorted.map((s, i) => `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.6rem 0.9rem; border-radius: 10px; background: var(--bg-secondary);">
          <div style="display: flex; align-items: center; gap: 0.55rem;">
            <strong>${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `${i + 1}.`))}</strong>
            <span>#${s.cardId} ${esc(s.name)}</span>
          </div>
          <span class="badge badge-primary" style="font-weight: 800;">${s.score} Puan</span>
        </div>
      `).join('');
    }

    const canAwardThisMode = session.mode === 'group' ? session.awardWinnerPoints : session.awardIndividualPoints;
    const awardBtnLabel = session.mode === 'group'
      ? `🏆 Kazanan Grubun Her Üyesine +${session.winnerPointsAmount} Puan İşle`
      : `🏆 İlk ${session.individualTopCount} Öğrenciye +${session.individualPointsAmount} Puan İşle`;

    panel.innerHTML = `
      <div class="glass-card" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
        <div style="text-align: center;">
          <h2 style="margin: 0 0 0.25rem 0;">🏆 Canlı Quiz Tamamlandı!</h2>
          <p style="margin: 0; color: var(--text-muted); font-size: 0.88rem;">${session.questions.length} soru tamamlandı.</p>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.5rem; max-height: 46vh; overflow-y: auto;">
          ${rowsHtml}
        </div>
        <div style="display: flex; justify-content: center; gap: 0.65rem; flex-wrap: wrap;">
          ${canAwardThisMode ? `
            <button type="button" class="btn btn-success" id="btn-lq-award-points" ${session.pointsAwarded ? 'disabled' : ''}>
              ${session.pointsAwarded ? '✅ Puanlar İşlendi' : awardBtnLabel}
            </button>
          ` : `
            <span class="badge" style="padding: 0.5rem 0.85rem; font-size: 0.82rem; color: var(--text-muted);">ℹ️ Yarışma ayarlarında puan verme kapalı</span>
          `}
          <button type="button" class="btn btn-primary" id="btn-lq-back-setup">🔄 Yeni Quiz Kur</button>
        </div>
      </div>
    `;

    panel.querySelector('#btn-lq-award-points')?.addEventListener('click', awardSessionPoints);
    panel.querySelector('#btn-lq-back-setup')?.addEventListener('click', () => {
      session.phase = 'setup';
      render();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-start-live-paper-quiz')?.addEventListener('click', openView);
    document.getElementById('btn-back-to-games-from-live-quiz')?.addEventListener('click', closeView);
    document.getElementById('btn-lq-header-print-cards')?.addEventListener('click', printStudentCards);
    document.getElementById('btn-lq-header-fullscreen')?.addEventListener('click', () => {
      const view = document.getElementById('games-live-quiz-view');
      if (view) view.classList.toggle('lq-fullscreen');
    });

    document.getElementById('lq-nav-play')?.addEventListener('click', () => switchSubTab('play'));
    document.getElementById('lq-nav-pool')?.addEventListener('click', () => switchSubTab('pool'));
    document.getElementById('lq-nav-settings')?.addEventListener('click', () => switchSubTab('settings'));
    document.getElementById('lq-nav-leaderboard')?.addEventListener('click', () => switchSubTab('leaderboard'));

    window.addEventListener('beforeunload', () => {
      if (session.active) {
        session.active = false;
        session.phase = 'setup';
        syncSessionToTerminal();
      }
    });
  });

  window.LivePaperQuiz = {
    openModal: openView,
    openView,
    closeView,
    handleRemoteScan,
    isActive: () => Boolean(session.active)
  };
})(window);
