/**
 * Sınıf Asistanı — Kartlı Canlı Quiz (Wayground Modu) Akıllı Tahta Modülü
 * Yalnızca 4 şıklı çoktan seçmeli (test) soruları destekler.
 * Bireysel ve Grup halinde oynama + Telefon kamerasından canlı çoklu kart okuma.
 */
(function (window) {
  'use strict';

  const GROUP_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
  const SAVED_GROUPS_KEY = 'live_quiz_saved_groups';

  let session = {
    id: null,
    active: false,
    phase: 'setup', // 'setup' | 'question' | 'revealed' | 'summary'
    mode: 'individual', // 'individual' | 'group'
    groupRule: 'captain', // 'captain' | 'all'
    category: 'all',
    durationSec: 30,
    timeLeft: 30,
    timerInterval: null,
    questions: [],
    currentIndex: 0,
    students: [], // [{ id, name, cardId }]
    groups: [], // [{ id, name, color, memberIds: [], captainId, score }]
    activeGroupId: null,
    showQuickAddQuestion: false,
    quickAddImageData: '',
    scoresByStudent: {}, // { studentId: number }
    currentAnswers: {}, // { cardId: 'A'|'B'|'C'|'D' }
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
    try {
      const raw = localStorage.getItem('tf_questions');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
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

  function saveQuickMcQuestion({ category, text, options, answerIdx, image }) {
    const list = loadAllStoredQuestions();
    const nextId = list.length > 0 ? Math.max(...list.map(q => parseInt(q.id, 10) || 0)) + 1 : 1;
    list.push({
      id: nextId,
      type: 'mc',
      category: (category || 'Genel').trim() || 'Genel',
      text: text.trim(),
      options: options.map(o => o.trim()),
      answer: parseInt(answerIdx, 10) || 0,
      explanation: '',
      image: image || ''
    });
    localStorage.setItem('tf_questions', JSON.stringify(list));
    if (typeof window.reloadQuizQuestions === 'function') {
      window.reloadQuizQuestions();
    }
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

  function getMcCategories() {
    const all = getMcQuestions('all');
    const set = new Set(all.map(q => q.category || 'Genel'));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }

  function loadClassStudents() {
    const state = window.stateManager ? window.stateManager.loadState() : {};
    const raw = Array.isArray(state.students) ? state.students : [];
    const sorted = [...raw].sort((a, b) =>
      `${a.name || ''} ${a.surname || ''}`.localeCompare(`${b.name || ''} ${b.surname || ''}`, 'tr')
    );
    // Her öğrenciye 1..N arası deterministik kart ID'si ver (1..255)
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

  function loadSavedGroupsConfig() {
    try {
      const raw = localStorage.getItem(SAVED_GROUPS_KEY) || localStorage.getItem('treasure_saved_groups');
      if (!raw) {
        showToast('Kayıtlı grup düzeni bulunamadı.', 'warning');
        return;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length < 2) {
        showToast('Geçerli kayıtlı grup düzeni yok.', 'warning');
        return;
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
      render();
      showToast('Kayıtlı gruplar yüklendi.', 'success');
    } catch (e) {
      showToast('Grup yükleme hatası.', 'danger');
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

  function openModal() {
    const modal = document.getElementById('modal-live-paper-quiz');
    if (!modal) return;
    session.students = loadClassStudents();
    if (session.groups.length === 0 && session.students.length > 0) {
      buildBalancedGroups(4);
    }
    session.phase = 'setup';
    session.active = false;
    stopTimer();
    modal.classList.add('active');
    render();
  }

  function closeModal() {
    stopTimer();
    if (session.active) {
      session.active = false;
      session.phase = 'setup';
      syncSessionToTerminal();
    }
    const modal = document.getElementById('modal-live-paper-quiz');
    if (modal) modal.classList.remove('active');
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
      showToast('Seçilen kategoride 4 şıklı çoktan seçmeli (test) soru bulunamadı.', 'warning');
      return;
    }
    if (session.students.length === 0) {
      showToast('Sınıfta kayıtlı öğrenci bulunamadı.', 'warning');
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
      syncSessionToTerminal();
      render();
    }
  }

  function awardSessionPoints() {
    if (session.pointsAwarded || !window.stateManager) return;
    const reason = `Kartlı Canlı Quiz (${session.category === 'all' ? 'Karma Test' : session.category})`;

    if (session.mode === 'individual') {
      let count = 0;
      session.students.forEach(s => {
        const pts = session.scoresByStudent[s.id] || 0;
        if (pts > 0) {
          window.stateManager.addPerformance(s.id, Math.min(20, Math.round(pts / 2)), reason);
          count++;
        }
      });
      showToast(`${count} öğrenciye quiz puanı işlendi!`, 'success');
    } else {
      const sorted = [...session.groups].sort((a, b) => b.score - a.score);
      const topGroup = sorted[0];
      if (topGroup && topGroup.score > 0) {
        topGroup.memberIds.forEach(sid => {
          window.stateManager.addPerformance(sid, 5, `${reason} — Kazanan: ${topGroup.name}`);
        });
        showToast(`Kazanan "${topGroup.name}" üyelerine +5 puan eklendi!`, 'success');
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

    if (updated) render();
  }

  function render() {
    const body = document.getElementById('lq-modal-body');
    if (!body) return;

    if (session.phase === 'setup') {
      renderSetup(body);
    } else if (session.phase === 'question' || session.phase === 'revealed') {
      renderBoard(body);
    } else if (session.phase === 'summary') {
      renderSummary(body);
    }

    if (window.safeCreateIcons) window.safeCreateIcons();
  }

  function renderSetup(body) {
    const categories = getMcCategories();
    const mcCount = getMcQuestions(session.category).length;

    let groupHtml = '';
    if (session.mode === 'group') {
      const assignedIds = new Set();
      session.groups.forEach(g => g.memberIds.forEach(id => assignedIds.add(id)));
      const unassignedStudents = session.students.filter(s => !assignedIds.has(s.id));
      if (!session.activeGroupId && session.groups[0]) session.activeGroupId = session.groups[0].id;

      groupHtml = `
        <div class="glass-card" style="padding: 1rem; border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 0.75rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
            <strong style="font-size: 0.92rem;">👥 Grup Kurulumu &amp; Üye Dağıtımı</strong>
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: center;">
              <select id="lq-group-count" class="form-control" style="width: auto; padding: 0.3rem 0.5rem; font-size: 0.82rem;">
                ${[2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${session.groups.length === n ? 'selected' : ''}>${n} Grup</option>`).join('')}
              </select>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-auto-groups">🎲 Dengeli Dağıt</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-clear-groups">🧹 Temizle</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-load-groups">📂 Yükle</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-save-groups">💾 Kaydet</button>
            </div>
          </div>

          <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; font-size: 0.82rem;">
            <label style="display: inline-flex; align-items: center; gap: 5px; cursor: pointer;">
              <input type="radio" name="lq-group-rule" value="captain" ${session.groupRule === 'captain' ? 'checked' : ''}>
              <span><strong>Grup Kaptanı Tek Kart:</strong> Her grup kaptanının (⭐) kartı okunur (en hızlı tarama)</span>
            </label>
            <label style="display: inline-flex; align-items: center; gap: 5px; cursor: pointer;">
              <input type="radio" name="lq-group-rule" value="all" ${session.groupRule === 'all' ? 'checked' : ''}>
              <span><strong>Tüm Üyeler Kart Kaldırır:</strong> Her doğru üye gruba +10 puan kazandırır</span>
            </label>
          </div>

          <div style="font-size: 0.75rem; color: var(--text-muted);">
            İpucu: Bir grubu hedef seçmek için kartına tıklayın; üyenin yanındaki <strong>×</strong> ile gruptan çıkarıp aşağıdaki <strong>Atanmamış Öğrenciler</strong> havuzundan istediğiniz gruba tıklayarak ekleyebilirsiniz.
          </div>

          <div class="lq-groups-grid">
            ${session.groups.map(g => {
              const isTarget = session.activeGroupId === g.id;
              return `
              <div class="lq-group-box ${isTarget ? 'is-target' : ''}" data-lq-select-group="${esc(g.id)}" style="border-top: 3px solid ${g.color}; ${isTarget ? 'box-shadow: 0 0 0 2px var(--primary);' : ''}">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
                  <input type="text" class="lq-group-name-input" data-lq-rename-group="${esc(g.id)}" value="${esc(g.name)}" style="font-size: 0.85rem; font-weight: 800; color: ${g.color}; background: transparent; border: none; border-bottom: 1px dashed transparent; width: 120px; padding: 1px 2px;" />
                  <span style="font-size: 0.72rem; color: var(--text-muted);">${g.memberIds.length} Kişi ${isTarget ? '• Hedef' : ''}</span>
                </div>
                <div style="position: relative;">
                  <input type="text" class="form-control lq-group-quick-search" data-lq-search-group="${esc(g.id)}" placeholder="🔍 İsim veya no ile öğrenci ekle..." style="font-size: 0.76rem; padding: 0.28rem 0.5rem; height: auto;" autocomplete="off" />
                  <div class="lq-group-search-results" data-lq-search-results="${esc(g.id)}" style="display: none;"></div>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                  ${g.memberIds.length === 0 ? `<span style="font-size: 0.74rem; color: var(--text-muted); font-style: italic;">Üye yok (eklemek için grubu seçip öğrenciye tıklayın)</span>` : ''}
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
            <div style="padding: 0.6rem 0.75rem; border-radius: 8px; border: 1px dashed var(--border-color); background: var(--bg-card, var(--bg-primary));">
              <div style="font-size: 0.76rem; font-weight: 700; color: var(--text-secondary); margin-bottom: 0.4rem;">
                Atanmamış Öğrenciler (${unassignedStudents.length}) — Seçili gruba eklemek için öğrenciye tıklayın:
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
    }

    const quickAddHtml = session.showQuickAddQuestion ? `
      <div class="glass-card" style="padding: 0.9rem 1rem; border: 1.5px solid var(--primary); display: flex; flex-direction: column; gap: 0.6rem;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <strong style="font-size: 0.88rem; color: var(--primary);">✍️ Hızlı Çoktan Seçmeli Soru Ekle</strong>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-close-quick-add">Kapat</button>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 0.6rem;">
          <input type="text" id="lq-qa-cat" class="form-control" placeholder="Kategori / Konu (Örn: Matematik)" value="${esc(session.category !== 'all' ? session.category : 'Genel')}">
          <input type="text" id="lq-qa-text" class="form-control" placeholder="Soru metnini yazın...">
        </div>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem;">
          <input type="text" id="lq-qa-opt-0" class="form-control" placeholder="A) Seçeneği">
          <input type="text" id="lq-qa-opt-1" class="form-control" placeholder="B) Seçeneği">
          <input type="text" id="lq-qa-opt-2" class="form-control" placeholder="C) Seçeneği">
          <input type="text" id="lq-qa-opt-3" class="form-control" placeholder="D) Seçeneği">
        </div>
        <div style="display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap;">
          <label class="btn btn-secondary btn-sm" style="cursor: pointer; display: inline-flex; align-items: center; gap: 5px; margin: 0;">
            🖼️ Resim Ekle (İsteğe Bağlı)
            <input type="file" id="lq-qa-image-file" accept="image/*" style="display: none;">
          </label>
          ${session.quickAddImageData ? `
            <div style="display: inline-flex; align-items: center; gap: 6px;">
              <img src="${session.quickAddImageData}" alt="Soru görseli" style="height: 42px; border-radius: 6px; border: 1px solid var(--border-color); object-fit: cover;">
              <button type="button" class="btn btn-danger btn-sm" id="btn-lq-qa-clear-img" style="padding: 2px 7px; font-size: 0.72rem;">✕ Kaldır</button>
            </div>
          ` : `<span style="font-size: 0.75rem; color: var(--text-muted);">Soruda görsel göstermek için resim seçebilirsiniz.</span>`}
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.84rem;">
            <strong>Doğru Cevap:</strong>
            <select id="lq-qa-answer" class="form-control" style="width: auto; padding: 0.25rem 0.6rem;">
              <option value="0">A</option>
              <option value="1">B</option>
              <option value="2">C</option>
              <option value="3">D</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-lq-save-quick-add">➕ Soruyu Havuza Ekle</button>
        </div>
      </div>
    ` : '';

    body.innerHTML = `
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
              <span style="font-size: 0.78rem; color: var(--text-muted);">Öğrenciler gruplara ayrılır; takım puanı üzerinden yarışılır.</span>
            </div>
          </button>
        </div>
      </div>

      ${groupHtml}

      <div class="glass-card" style="padding: 1rem; border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 0.8rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
          <strong style="font-size: 0.9rem;">2. Çoktan Seçmeli Test Havuzu</strong>
          <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-toggle-quick-add">✍️ Hızlı Soru Ekle</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-lq-open-ai-gen" style="background: linear-gradient(135deg, rgba(139,92,246,0.16), rgba(6,182,212,0.16)); border-color: rgba(139,92,246,0.4);">✨ Yapay Zeka ile Üret</button>
          </div>
        </div>

        ${quickAddHtml}

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.85rem; align-items: end;">
          <div>
            <label style="font-weight: 700; font-size: 0.82rem; display: block; margin-bottom: 0.3rem;">Test Paketi</label>
            <select id="lq-category-select" class="form-control">
              <option value="all" ${session.category === 'all' ? 'selected' : ''}>Tüm Çoktan Seçmeli Sorular (${getMcQuestions('all').length} soru)</option>
              ${categories.map(cat => `<option value="${esc(cat)}" ${session.category === cat ? 'selected' : ''}>${esc(cat)} (${getMcQuestions(cat).length} soru)</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-weight: 700; font-size: 0.82rem; display: block; margin-bottom: 0.3rem;">Soru Süresi</label>
            <select id="lq-duration-select" class="form-control">
              ${[15, 20, 30, 45, 60, 0].map(sec => `<option value="${sec}" ${session.durationSec === sec ? 'selected' : ''}>${sec === 0 ? 'Süresiz' : sec + ' saniye'}</option>`).join('')}
            </select>
          </div>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary" id="btn-lq-print-cards" title="Öğrenci başına 4 yönlü A/B/C/D kartlarını A4'e yazdır">
              🖨️ Kartları Yazdır (${session.students.length})
            </button>
            <button type="button" class="btn btn-primary" id="btn-lq-start-session" ${mcCount === 0 ? 'disabled' : ''} style="flex: 1; font-weight: 800;">
              🚀 Quizi Başlat (${mcCount} Soru)
            </button>
          </div>
        </div>
      </div>
    `;

    body.querySelector('#btn-lq-mode-ind')?.addEventListener('click', () => { session.mode = 'individual'; render(); });
    body.querySelector('#btn-lq-mode-grp')?.addEventListener('click', () => { session.mode = 'group'; render(); });

    body.querySelector('#lq-group-count')?.addEventListener('change', (e) => {
      buildBalancedGroups(e.target.value);
      render();
    });
    body.querySelector('#btn-lq-auto-groups')?.addEventListener('click', () => {
      const cnt = body.querySelector('#lq-group-count')?.value || session.groups.length || 4;
      buildBalancedGroups(cnt);
      render();
    });
    body.querySelector('#btn-lq-clear-groups')?.addEventListener('click', clearGroupsMembers);
    body.querySelector('#btn-lq-save-groups')?.addEventListener('click', saveGroupsConfig);
    body.querySelector('#btn-lq-load-groups')?.addEventListener('click', loadSavedGroupsConfig);

    body.querySelectorAll('input[name="lq-group-rule"]').forEach(r => {
      r.addEventListener('change', (e) => { session.groupRule = e.target.value; });
    });

    body.querySelectorAll('[data-lq-select-group]').forEach(box => {
      box.addEventListener('click', (e) => {
        if (e.target.closest('input, button, [data-lq-cap], [data-lq-remove]')) return;
        session.activeGroupId = box.getAttribute('data-lq-select-group');
        render();
      });
    });

    body.querySelectorAll('[data-lq-rename-group]').forEach(inp => {
      inp.addEventListener('input', () => {
        const gid = inp.getAttribute('data-lq-rename-group');
        const grp = session.groups.find(g => g.id === gid);
        if (grp) grp.name = inp.value;
      });
    });

    body.querySelectorAll('[data-lq-cap]').forEach(el => {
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

    body.querySelectorAll('[data-lq-remove]').forEach(btn => {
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

    body.querySelectorAll('[data-lq-assign]').forEach(btn => {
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

    // Grup içi hızlı öğrenci arama & tıklayınca gruba ekleme
    body.querySelectorAll('[data-lq-search-group]').forEach(inp => {
      const gid = inp.getAttribute('data-lq-search-group');
      const resBox = body.querySelector(`[data-lq-search-results="${CSS.escape(gid)}"]`);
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

    body.querySelector('#lq-qa-image-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      session.quickAddImageData = await compressQuizImageFile(file);
      render();
    });
    body.querySelector('#btn-lq-qa-clear-img')?.addEventListener('click', () => {
      session.quickAddImageData = '';
      render();
    });

    body.querySelector('#btn-lq-toggle-quick-add')?.addEventListener('click', () => {
      session.showQuickAddQuestion = !session.showQuickAddQuestion;
      render();
    });
    body.querySelector('#btn-lq-close-quick-add')?.addEventListener('click', () => {
      session.showQuickAddQuestion = false;
      session.quickAddImageData = '';
      render();
    });
    body.querySelector('#btn-lq-save-quick-add')?.addEventListener('click', () => {
      const cat = body.querySelector('#lq-qa-cat')?.value || 'Genel';
      const txt = body.querySelector('#lq-qa-text')?.value.trim() || '';
      const opts = [0, 1, 2, 3].map(i => body.querySelector(`#lq-qa-opt-${i}`)?.value.trim() || '');
      const ans = body.querySelector('#lq-qa-answer')?.value || '0';
      if (!txt || opts.some(o => !o)) {
        showToast('Lütfen soru metnini ve 4 şıkkı (A, B, C, D) eksiksiz doldurun.', 'warning');
        return;
      }
      saveQuickMcQuestion({
        category: cat,
        text: txt,
        options: opts,
        answerIdx: ans,
        image: session.quickAddImageData || ''
      });
      session.category = cat.trim() || 'Genel';
      session.showQuickAddQuestion = false;
      session.quickAddImageData = '';
      showToast('Çoktan seçmeli soru havuza eklendi!', 'success');
      render();
    });

    body.querySelector('#btn-lq-open-ai-gen')?.addEventListener('click', () => {
      if (typeof window.openQuizAIGeneratorModal === 'function') {
        window.openQuizAIGeneratorModal();
        const aiModal = document.getElementById('modal-quiz-ai-generator');
        if (aiModal && !aiModal.dataset.lqRefreshBound) {
          aiModal.dataset.lqRefreshBound = '1';
          const observer = new MutationObserver(() => {
            if (!aiModal.classList.contains('active')) {
              const lqModal = document.getElementById('modal-live-paper-quiz');
              if (lqModal && lqModal.classList.contains('active') && session.phase === 'setup') {
                render();
              }
            }
          });
          observer.observe(aiModal, { attributes: true, attributeFilter: ['class'] });
        }
      } else {
        showToast('Yapay Zeka soru üretici modülü yüklenemedi.', 'warning');
      }
    });

    body.querySelector('#lq-category-select')?.addEventListener('change', (e) => {
      session.category = e.target.value;
      render();
    });
    body.querySelector('#lq-duration-select')?.addEventListener('change', (e) => {
      session.durationSec = parseInt(e.target.value, 10) || 0;
    });
    body.querySelector('#btn-lq-print-cards')?.addEventListener('click', printStudentCards);
    body.querySelector('#btn-lq-start-session')?.addEventListener('click', startQuiz);
  }

  function renderBoard(body) {
    const q = session.questions[session.currentIndex];
    const letters = ['A', 'B', 'C', 'D'];
    const correctLetter = letters[parseInt(q.correctIndex, 10)] || 'A';
    const isRevealed = session.phase === 'revealed';

    // Şık dağılımı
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

    body.innerHTML = `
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
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span style="font-size: 0.85rem; font-weight: 800; color: var(--primary);">📡 Okunan: ${scannedCount} / ${totalCount}</span>
          ${!isRevealed
            ? `<button type="button" class="btn btn-success btn-sm" id="btn-lq-reveal" style="font-weight: 800;">👁️ Cevabı Aç</button>`
            : `<button type="button" class="btn btn-primary btn-sm" id="btn-lq-next" style="font-weight: 800;">${session.currentIndex + 1 < session.questions.length ? '➡️ Sonraki Soru' : '🏁 Sonuçları Gör'}</button>`
          }
        </div>
      </div>

      <div class="lq-question-box">
        ${q.image ? `<div style="margin-bottom: 0.75rem;"><img src="${esc(q.image)}" alt="Soru görseli" style="max-height: 220px; max-width: 100%; border-radius: 10px; object-fit: contain; border: 1px solid var(--border-color);"></div>` : ''}
        <div>${esc(q.question)}</div>
      </div>

      <div class="lq-options-grid">
        ${q.options.map((opt, idx) => {
          const ltr = letters[idx];
          const isCorr = ltr === correctLetter;
          const extraCls = isRevealed ? (isCorr ? 'is-correct' : 'is-dimmed') : '';
          return `
            <div class="lq-option-card lq-opt-${ltr} ${extraCls}">
              <span class="lq-option-letter">${ltr}</span>
              <span style="flex: 1;">${esc(opt)}</span>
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

    body.querySelector('#btn-lq-reveal')?.addEventListener('click', revealAnswer);
    body.querySelector('#btn-lq-next')?.addEventListener('click', nextQuestion);
  }

  function renderSummary(body) {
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

    body.innerHTML = `
      <div style="text-align: center;">
        <h2 style="margin: 0 0 0.25rem 0;">🏆 Canlı Quiz Tamamlandı!</h2>
        <p style="margin: 0; color: var(--text-muted); font-size: 0.88rem;">${session.questions.length} soru tamamlandı.</p>
      </div>
      <div style="display: flex; flex-direction: column; gap: 0.5rem; max-height: 46vh; overflow-y: auto;">
        ${rowsHtml}
      </div>
      <div style="display: flex; justify-content: center; gap: 0.65rem; flex-wrap: wrap;">
        <button type="button" class="btn btn-success" id="btn-lq-award-points" ${session.pointsAwarded ? 'disabled' : ''}>
          ${session.pointsAwarded ? '✅ Puanlar İşlendi' : '🏆 Puanları Öğrencilere İşle'}
        </button>
        <button type="button" class="btn btn-primary" id="btn-lq-back-setup">🔄 Yeni Quiz Kur</button>
      </div>
    `;

    body.querySelector('#btn-lq-award-points')?.addEventListener('click', awardSessionPoints);
    body.querySelector('#btn-lq-back-setup')?.addEventListener('click', () => {
      session.phase = 'setup';
      render();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-start-live-paper-quiz')?.addEventListener('click', openModal);
    document.getElementById('btn-close-live-paper-quiz')?.addEventListener('click', closeModal);
    document.getElementById('btn-lq-fullscreen')?.addEventListener('click', () => {
      const content = document.querySelector('#modal-live-paper-quiz .lq-modal-content');
      if (content) content.classList.toggle('lq-fullscreen');
    });
  });

  window.LivePaperQuiz = {
    openModal,
    closeModal,
    handleRemoteScan
  };
})(window);
