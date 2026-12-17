(() => {
  const STORAGE_KEY = 'turmas-app-v1';
  const BACKUP_KEY = 'turmas-app-backup-v1';
  const DRIVE_SYNC_URL = 'https://script.google.com/macros/s/AKfycbxcJODIiBZ3TVX2h_oiI-4rMlbZEmC5w_7zKGH_bUmp_rVbeZmGkDz_P2czNqHAUU5S/exec';
  const avatarColors = [
    ['#e7efff', '#2860d5'],
    ['#e8f7ef', '#25855b'],
    ['#fff0e5', '#c56b24'],
    ['#f5eaff', '#8053bb'],
    ['#ffe9ee', '#c54e68'],
  ];

  const elements = {
    homeScreen: document.querySelector('#home-screen'),
    classScreen: document.querySelector('#class-screen'),
    classList: document.querySelector('#class-list'),
    emptyState: document.querySelector('#empty-state'),
    classTitle: document.querySelector('#class-title'),
    studentList: document.querySelector('#student-list'),
    studentCount: document.querySelector('#student-count'),
    studentEmptyState: document.querySelector('#student-empty-state'),
    classDialog: document.querySelector('#class-dialog'),
    classForm: document.querySelector('#class-form'),
    className: document.querySelector('#class-name'),
    draftStudentName: document.querySelector('#draft-student-name'),
    draftStudentCount: document.querySelector('#draft-student-count'),
    draftStudentList: document.querySelector('#draft-student-list'),
    addStudentDialog: document.querySelector('#add-student-dialog'),
    addStudentForm: document.querySelector('#add-student-form'),
    newStudentName: document.querySelector('#new-student-name'),
    studentDialog: document.querySelector('#student-dialog'),
    studentForm: document.querySelector('#student-form'),
    studentDialogTitle: document.querySelector('#student-dialog-title'),
    studentEvaluation: document.querySelector('#student-evaluation'),
    studentProject: document.querySelector('#student-project'),
    studentExam: document.querySelector('#student-exam'),
    confirmDialog: document.querySelector('#confirm-dialog'),
    toast: document.querySelector('#toast'),
    syncLog: document.querySelector('#sync-log'),
    forceDriveDownload: document.querySelector('#force-drive-download'),
  };

  const localFallbackState = loadState();
  let state = { classes: [] };
  let currentClassId = null;
  let currentStudentId = null;
  let draftStudents = [];
  let toastTimer;
  let syncFrame = null;
  let syncReady = false;
  let syncLoaded = false;
  let syncSaveTimer = null;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"classes":[]}');
      if (saved && Array.isArray(saved.classes) && saved.classes.length) return saved;
      const backup = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null');
      if (backup && Array.isArray(backup.classes) && backup.classes.length) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(backup));
        return backup;
      }
      if (saved && Array.isArray(saved.classes)) return saved;
    } catch (error) {
      console.error('Não foi possível ler os dados salvos.', error);
    }
    return { classes: [] };
  }

  function persistState() {
    try {
      const serialized = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, serialized);
      localStorage.setItem(BACKUP_KEY, serialized);
      scheduleDriveSave();
      return true;
    } catch (error) {
      console.error('Não foi possível salvar os dados.', error);
      showToast('Não foi possível salvar. Verifique o espaço disponível.');
      return false;
    }
  }

  function scheduleDriveSave() {
    if (!syncReady || !syncLoaded || !syncFrame?.contentWindow) return;
    window.clearTimeout(syncSaveTimer);
    syncSaveTimer = window.setTimeout(() => {
      syncFrame.contentWindow.postMessage({ type: 'drive-save', data: state }, '*');
    }, 350);
  }

  function addSyncLog(message, type = 'info') {
    if (!elements.syncLog) return;
    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const item = document.createElement('li');
    item.className = type;
    item.textContent = `${time} — ${message}`;
    elements.syncLog.prepend(item);
    while (elements.syncLog.children.length > 4) elements.syncLog.lastElementChild.remove();
  }

  function forceDriveDownload() {
    if (!syncFrame) return;
    syncReady = false;
    syncLoaded = false;
    addSyncLog('Solicitação de download enviada…');
    syncFrame.src = `${DRIVE_SYNC_URL}?download=${Date.now()}`;
  }

  function handleDriveMessage(event) {
    if (!syncFrame || event.source !== syncFrame.contentWindow) return;
    const message = event.data || {};
    if (message.type === 'drive-ready') {
      syncReady = true;
      addSyncLog('Conexão com o Drive estabelecida.');
      syncFrame.contentWindow.postMessage({ type: 'drive-get' }, '*');
    } else if (message.type === 'drive-data') {
      syncLoaded = true;
      const remoteData = message.data && Array.isArray(message.data.classes) ? message.data : null;
      if (remoteData && remoteData.classes.length) {
        state = remoteData;
        const serialized = JSON.stringify(state);
        localStorage.setItem(STORAGE_KEY, serialized);
        localStorage.setItem(BACKUP_KEY, serialized);
        currentClassId = null;
        renderHome();
        addSyncLog(`Download concluído com sucesso (${remoteData.classes.length} turma(s)).`, 'success');
        showToast('Dados carregados do Google Drive.');
      } else {
        // O Drive é a fonte única: Drive vazio significa estado vazio em todas as janelas.
        state = { classes: [] };
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(BACKUP_KEY);
        currentClassId = null;
        renderHome();
        addSyncLog('Download concluído: o Drive está vazio.', 'success');
        showToast('Nenhum dado salvo no Google Drive.');
      }
    } else if (message.type === 'drive-saved') {
      addSyncLog('Salvamento concluído com sucesso.', 'success');
      showToast('Dados salvos no Google Drive.');
    } else if (message.type === 'drive-error') {
      syncLoaded = false;
      console.error('Sincronização com o Drive:', message.message);
      if (localFallbackState.classes.length) {
        state = localFallbackState;
        renderHome();
      }
      addSyncLog(`Erro de sincronização: ${message.message || 'Drive indisponível.'}`, 'error');
      showToast('Drive indisponível; tentando novamente ao abrir o app.');
    }
  }

  function initDriveSync() {
    syncFrame = document.createElement('iframe');
    syncFrame.title = 'Sincronização segura com o Google Drive';
    syncFrame.src = DRIVE_SYNC_URL;
    syncFrame.hidden = true;
    document.body.appendChild(syncFrame);
    window.addEventListener('message', handleDriveMessage);
  }

  function makeId() {
    return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function makeStudent(name) {
    return { id: makeId(), name, evaluation: '', project: false, exam: false };
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add('visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => elements.toast.classList.remove('visible'), 2600);
  }

  function renderHome() {
    elements.homeScreen.hidden = false;
    elements.classScreen.hidden = true;
    elements.emptyState.hidden = state.classes.length !== 0;
    elements.classList.innerHTML = state.classes.map((classroom) => `
      <button class="class-card" type="button" data-class-id="${escapeHtml(classroom.id)}">
        <span class="class-card-main">
          <span class="class-card-name">${escapeHtml(classroom.name)}</span>
          <span class="class-card-meta">${classroom.students.length} ${classroom.students.length === 1 ? 'aluno' : 'alunos'}</span>
        </span>
        <span class="class-card-trailing">
          <span class="class-card-count">${classroom.students.length}</span>
          <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
        </span>
      </button>
    `).join('');
  }

  function getCurrentClass() {
    return state.classes.find((classroom) => classroom.id === currentClassId);
  }

  function renderClass() {
    const classroom = getCurrentClass();
    if (!classroom) {
      currentClassId = null;
      renderHome();
      return;
    }

    elements.homeScreen.hidden = true;
    elements.classScreen.hidden = false;
    elements.classTitle.textContent = classroom.name;
    elements.studentCount.textContent = `${classroom.students.length} ${classroom.students.length === 1 ? 'aluno' : 'alunos'}`;
    elements.studentEmptyState.hidden = classroom.students.length !== 0;
    elements.studentList.innerHTML = classroom.students.map((student, index) => {
      const [background, foreground] = avatarColors[index % avatarColors.length];
      const initials = student.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('pt-BR');
      const completed = [student.project, student.exam].filter(Boolean).length;
      const status = student.evaluation.trim()
        ? `${completed}/2 etapas concluídas · avaliação registrada`
        : completed ? `${completed}/2 etapas concluídas` : 'Toque para registrar uma avaliação';
      return `
        <article class="student-card">
          <button class="student-open" type="button" data-student-id="${escapeHtml(student.id)}" aria-label="Abrir acompanhamento de ${escapeHtml(student.name)}">
            <span class="avatar" style="--avatar-bg:${background};--avatar-fg:${foreground}" aria-hidden="true">${escapeHtml(initials)}</span>
            <span class="student-info">
              <span class="student-name">${escapeHtml(student.name)}</span>
              <span class="student-status">${status}</span>
            </span>
          </button>
          <button class="remove-student" type="button" data-remove-student="${escapeHtml(student.id)}" aria-label="Remover ${escapeHtml(student.name)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>
          </button>
        </article>
      `;
    }).join('');
  }

  function openClassDialog() {
    draftStudents = [];
    elements.classForm.reset();
    renderDraftStudents();
    elements.classDialog.showModal();
    window.setTimeout(() => elements.className.focus(), 80);
  }

  function renderDraftStudents() {
    elements.draftStudentCount.textContent = String(draftStudents.length);
    elements.draftStudentList.innerHTML = draftStudents.map((student, index) => `
      <li class="draft-student">
        <span>${escapeHtml(student.name)}</span>
        <button type="button" data-remove-draft="${index}" aria-label="Remover ${escapeHtml(student.name)}">Remover</button>
      </li>
    `).join('');
  }

  function addStudentToDraft() {
    const name = elements.draftStudentName.value.trim();
    if (!name) {
      elements.draftStudentName.focus();
      return;
    }
    draftStudents.push(makeStudent(name));
    elements.draftStudentName.value = '';
    renderDraftStudents();
    elements.draftStudentName.focus();
  }

  function openStudentDialog(studentId) {
    const classroom = getCurrentClass();
    const student = classroom?.students.find((entry) => entry.id === studentId);
    if (!student) return;
    currentStudentId = student.id;
    elements.studentDialogTitle.textContent = student.name;
    elements.studentEvaluation.value = student.evaluation || '';
    elements.studentProject.checked = Boolean(student.project);
    elements.studentExam.checked = Boolean(student.exam);
    elements.studentDialog.showModal();
  }

  document.querySelector('#create-class-button').addEventListener('click', openClassDialog);
  elements.forceDriveDownload?.addEventListener('click', forceDriveDownload);
  document.querySelector('[data-action="create-class"]').addEventListener('click', openClassDialog);
  document.querySelector('#back-button').addEventListener('click', renderHome);
  document.querySelector('#add-student-button').addEventListener('click', () => {
    elements.addStudentForm.reset();
    elements.addStudentDialog.showModal();
    window.setTimeout(() => elements.newStudentName.focus(), 80);
  });
  elements.addStudentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = elements.newStudentName.value.trim();
    const classroom = getCurrentClass();
    if (!name || !classroom) return;
    const student = makeStudent(name);
    classroom.students.push(student);
    if (persistState()) {
      elements.addStudentDialog.close();
      renderClass();
      showToast('Aluno adicionado.');
    } else {
      classroom.students.pop();
    }
  });
  document.querySelector('#add-draft-student').addEventListener('click', addStudentToDraft);
  elements.draftStudentName.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addStudentToDraft();
    }
  });
  elements.draftStudentList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-draft]');
    if (!button) return;
    draftStudents.splice(Number(button.dataset.removeDraft), 1);
    renderDraftStudents();
  });
  elements.classForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = elements.className.value.trim();
    if (!name) {
      elements.className.focus();
      return;
    }
    const classroom = { id: makeId(), name, students: draftStudents };
    state.classes.push(classroom);
    if (!persistState()) {
      state.classes.pop();
      return;
    }
    elements.classDialog.close();
    currentClassId = classroom.id;
    renderClass();
    showToast('Turma criada com sucesso.');
  });

  elements.classList.addEventListener('click', (event) => {
    const card = event.target.closest('[data-class-id]');
    if (!card) return;
    currentClassId = card.dataset.classId;
    renderClass();
  });
  elements.studentList.addEventListener('click', (event) => {
    const removeButton = event.target.closest('[data-remove-student]');
    if (removeButton) {
      const classroom = getCurrentClass();
      if (!classroom) return;
      const student = classroom.students.find((entry) => entry.id === removeButton.dataset.removeStudent);
      if (!student) return;
      const studentIndex = classroom.students.indexOf(student);
      classroom.students.splice(studentIndex, 1);
      if (persistState()) {
        renderClass();
        showToast('Aluno removido.');
      } else {
        classroom.students.splice(studentIndex, 0, student);
      }
      return;
    }
    const studentButton = event.target.closest('[data-student-id]');
    if (studentButton) openStudentDialog(studentButton.dataset.studentId);
  });
  elements.studentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const student = getCurrentClass()?.students.find((entry) => entry.id === currentStudentId);
    if (!student) return;
    const previousValues = {
      evaluation: student.evaluation,
      project: student.project,
      exam: student.exam,
    };
    student.evaluation = elements.studentEvaluation.value.trim();
    student.project = elements.studentProject.checked;
    student.exam = elements.studentExam.checked;
    if (persistState()) {
      elements.studentDialog.close();
      renderClass();
      showToast('Avaliação salva.');
    } else {
      Object.assign(student, previousValues);
    }
  });

  document.querySelector('#class-menu-button').addEventListener('click', () => elements.confirmDialog.showModal());
  document.querySelector('#confirm-delete').addEventListener('click', (event) => {
    event.preventDefault();
    const classroom = getCurrentClass();
    if (!classroom) return;
    const deletedIndex = state.classes.findIndex((entry) => entry.id === classroom.id);
    state.classes.splice(deletedIndex, 1);
    if (!persistState()) {
      state.classes.splice(deletedIndex, 0, classroom);
      return;
    }
    elements.confirmDialog.close();
    currentClassId = null;
    renderHome();
    showToast('Turma removida.');
  });

  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog').close());
  });
  [elements.classDialog, elements.addStudentDialog, elements.studentDialog, elements.confirmDialog].forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && elements.confirmDialog.open) elements.confirmDialog.close();
  });

  initDriveSync();
  renderHome();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((error) => {
        console.error('Não foi possível habilitar o modo offline.', error);
      });
    });
  }
})();
