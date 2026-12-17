(() => {
  const STORAGE_KEY = 'turmas-app-v1';
  const BACKUP_KEY = 'turmas-app-backup-v1';
  const PENDING_KEY = 'turmas-app-pending';
  const SYNCED_KEY = 'turmas-app-synced';
  const SAFETY_KEY = 'turmas-app-before-sync';
  const DRIVE_SYNC_URL = 'https://script.google.com/macros/s/AKfycbxcJODIiBZ3TVX2h_oiI-4rMlbZEmC5w_7zKGH_bUmp_rVbeZmGkDz_P2czNqHAUU5S/exec';
  const avatarColors = [
    ['#e7efff', '#2860d5'], ['#e8f7ef', '#25855b'], ['#fff0e5', '#c56b24'],
    ['#f5eaff', '#8053bb'], ['#ffe9ee', '#c54e68'],
  ];
  const $ = (selector) => document.querySelector(selector);
  const elements = {
    homeScreen: $('#home-screen'), classScreen: $('#class-screen'), classList: $('#class-list'), emptyState: $('#empty-state'),
    classTitle: $('#class-title'), studentList: $('#student-list'), studentCount: $('#student-count'), studentEmptyState: $('#student-empty-state'),
    classDialog: $('#class-dialog'), classForm: $('#class-form'), className: $('#class-name'), draftStudentName: $('#draft-student-name'),
    draftStudentCount: $('#draft-student-count'), draftStudentList: $('#draft-student-list'),
    addStudentDialog: $('#add-student-dialog'), addStudentForm: $('#add-student-form'), newStudentName: $('#new-student-name'),
    studentDialog: $('#student-dialog'), studentForm: $('#student-form'), studentDialogTitle: $('#student-dialog-title'),
    studentEvaluation: $('#student-evaluation'), studentProject: $('#student-project'), studentExam: $('#student-exam'),
    confirmDialog: $('#confirm-dialog'), toast: $('#toast'), syncLog: $('#sync-log'), forceDriveDownload: $('#force-drive-download'),
  };
  let state = loadState();
  let currentClassId = null; let currentStudentId = null; let draftStudents = []; let toastTimer;

  /* ---------- Armazenamento local ---------- */
  function isData(value) { return Boolean(value) && Array.isArray(value.classes); }
  function readJson(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
  function loadState() {
    const saved = readJson(STORAGE_KEY); if (isData(saved)) return saved;
    const backup = readJson(BACKUP_KEY); return isData(backup) ? backup : { classes: [] };
  }
  function writeLocal() {
    const serialized = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serialized); localStorage.setItem(BACKUP_KEY, serialized);
  }
  function persistState() {
    try { writeLocal(); localStorage.setItem(PENDING_KEY, '1'); }
    catch (error) { console.error(error); showToast('Não foi possível salvar. Verifique o espaço disponível.'); return false; }
    window.setTimeout(pushToDrive, 150);
    return true;
  }
  const hasPending = () => localStorage.getItem(PENDING_KEY) === '1';

  /* ---------- Sincronização com o Drive ---------- */
  let syncFrame = null; let peer = null; let peerOrigin = '*';
  let loaded = false; let inFlight = null; let saveTimeout = null; let connectTimeout = null; let announce = true;

  function addSyncLog(message, type = 'info') {
    if (!elements.syncLog) return;
    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const item = document.createElement('li'); item.className = type; item.textContent = `${time} — ${message}`;
    elements.syncLog.prepend(item);
    while (elements.syncLog.children.length > 4) elements.syncLog.lastElementChild.remove();
  }
  function notify(message, type) { addSyncLog(message, type); showToast(message); }
  function send(message) { if (peer) peer.postMessage(message, peerOrigin); }

  function connect() {
    window.clearTimeout(connectTimeout); window.clearTimeout(saveTimeout);
    peer = null; loaded = false; inFlight = null; announce = true;
    addSyncLog('Conectando ao Drive…');
    syncFrame.src = `${DRIVE_SYNC_URL}?t=${Date.now()}`;
    connectTimeout = window.setTimeout(() => {
      if (!loaded) notify('Drive não respondeu. Os dados continuam salvos neste aparelho.', 'error');
    }, 20000);
  }

  function pushToDrive() {
    if (!loaded || !peer || inFlight !== null || !hasPending()) return;
    inFlight = JSON.stringify(state);
    notify('Sobrescrevendo o arquivo no Drive…');
    send({ type: 'drive-save', data: state });
    saveTimeout = window.setTimeout(() => { notify('O Drive não confirmou o salvamento. Tentando de novo…', 'error'); connect(); }, 20000);
  }

  // O Apps Script responde de um quadro interno: confere se ele está dentro do nosso iframe
  function isFromSync(event) {
    if (!/^https:\/\/([a-z0-9-]+\.)*(google|googleusercontent)\.com$/.test(event.origin)) return false;
    let frame = event.source;
    for (let depth = 0; frame && depth < 5; depth += 1) {
      if (frame === syncFrame.contentWindow) return true;
      if (frame === frame.parent) break;
      frame = frame.parent;
    }
    return false;
  }

  // Na primeira sincronização, junta o que está no aparelho com o que está no Drive
  function mergeData(remote, local) {
    const result = JSON.parse(JSON.stringify(remote));
    local.classes.forEach((classroom) => {
      const match = result.classes.find((entry) => entry.id === classroom.id);
      if (!match) { result.classes.push(classroom); return; }
      classroom.students.forEach((student) => { if (!match.students.some((entry) => entry.id === student.id)) match.students.push(student); });
    });
    return result;
  }

  function refreshScreen() { if (currentClassId) renderClass(); else renderHome(); }

  function receiveData(raw) {
    let remote = raw;
    if (typeof remote === 'string') { try { remote = JSON.parse(remote); } catch { remote = null; } }
    const firstSync = localStorage.getItem(SYNCED_KEY) !== '1';
    const wasLoaded = loaded; loaded = true; window.clearTimeout(connectTimeout);
    if (inFlight !== null) return;

    let changed = false; let needsSave = false;
    if (!isData(remote)) needsSave = state.classes.length > 0;
    else if (firstSync) {
      const merged = mergeData(remote, state);
      changed = JSON.stringify(merged) !== JSON.stringify(state);
      needsSave = JSON.stringify(merged) !== JSON.stringify(remote);
      if (changed) { localStorage.setItem(SAFETY_KEY, JSON.stringify(state)); state = merged; }
    } else if (hasPending()) needsSave = true;
    else if (JSON.stringify(remote) !== JSON.stringify(state)) {
      localStorage.setItem(SAFETY_KEY, JSON.stringify(state)); state = remote; changed = true;
    }

    writeLocal(); localStorage.setItem(SYNCED_KEY, '1');
    if (changed) refreshScreen();
    if (changed || announce || !wasLoaded) notify(`✓ Conteúdo baixado do Drive (${isData(remote) ? remote.classes.length : 0} turma(s)).`, 'success');
    announce = false;
    if (needsSave) localStorage.setItem(PENDING_KEY, '1');
    pushToDrive();
  }

  function handleDriveMessage(event) {
    const message = event.data || {};
    if (typeof message.type !== 'string' || !message.type.startsWith('drive-') || !isFromSync(event)) return;
    if (message.type === 'drive-ready') {
      peer = event.source; peerOrigin = event.origin === 'null' ? '*' : event.origin;
      send({ type: 'drive-get' });
    } else if (message.type === 'drive-data') {
      receiveData(message.data);
    } else if (message.type === 'drive-saved' && inFlight !== null) {
      window.clearTimeout(saveTimeout);
      const changedMeanwhile = inFlight !== JSON.stringify(state); inFlight = null;
      if (!changedMeanwhile) localStorage.removeItem(PENDING_KEY);
      notify('✓ Arquivo sobrescrito no Drive.', 'success');
      pushToDrive();
    } else if (message.type === 'drive-error') {
      window.clearTimeout(saveTimeout); inFlight = null;
      notify(`Erro de sincronização: ${message.message || 'Drive indisponível.'}`, 'error');
    }
  }

  function initDriveSync() {
    syncFrame = document.createElement('iframe'); syncFrame.title = 'Sincronização com o Google Drive'; syncFrame.hidden = true;
    window.addEventListener('message', handleDriveMessage);
    document.body.appendChild(syncFrame); connect();
    const check = () => {
      if (document.visibilityState !== 'visible' || inFlight !== null) return;
      if (!loaded) return;
      if (hasPending()) pushToDrive(); else send({ type: 'drive-get' });
    };
    window.setInterval(check, 5000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (loaded) check(); else connect(); } });
    window.addEventListener('online', connect);
  }

  function forceDriveDownload() {
    if (!loaded) { connect(); return; }
    announce = true; addSyncLog('Baixando do Drive…');
    if (hasPending()) pushToDrive(); else send({ type: 'drive-get' });
  }

  /* ---------- Interface ---------- */
  function makeId() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
  function makeStudent(name) { return { id: makeId(), name, evaluation: '', project: false, exam: false }; }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]); }
  function showToast(message) { elements.toast.textContent = message; elements.toast.classList.add('visible'); window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => elements.toast.classList.remove('visible'), 2600); }
  function renderHome() {
    currentClassId = null;
    elements.homeScreen.hidden = false; elements.classScreen.hidden = true; elements.emptyState.hidden = state.classes.length !== 0;
    elements.classList.innerHTML = state.classes.map((classroom) => `<button class="class-card" type="button" data-class-id="${escapeHtml(classroom.id)}"><span class="class-card-main"><span class="class-card-name">${escapeHtml(classroom.name)}</span><span class="class-card-meta">${classroom.students.length} ${classroom.students.length === 1 ? 'aluno' : 'alunos'}</span></span><span class="class-card-trailing"><span class="class-card-count">${classroom.students.length}</span><svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></span></button>`).join('');
  }
  function getCurrentClass() { return state.classes.find((classroom) => classroom.id === currentClassId); }
  function renderClass() {
    const classroom = getCurrentClass(); if (!classroom) { renderHome(); return; }
    elements.homeScreen.hidden = true; elements.classScreen.hidden = false; elements.classTitle.textContent = classroom.name;
    elements.studentCount.textContent = `${classroom.students.length} ${classroom.students.length === 1 ? 'aluno' : 'alunos'}`; elements.studentEmptyState.hidden = classroom.students.length !== 0;
    elements.studentList.innerHTML = classroom.students.map((student, index) => { const [background, foreground] = avatarColors[index % avatarColors.length]; const initials = student.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('pt-BR'); const completed = [student.project, student.exam].filter(Boolean).length; const status = student.evaluation.trim() ? `${completed}/2 etapas concluídas · avaliação registrada` : completed ? `${completed}/2 etapas concluídas` : 'Toque para registrar uma avaliação'; return `<article class="student-card"><button class="student-open" type="button" data-student-id="${escapeHtml(student.id)}" aria-label="Abrir acompanhamento de ${escapeHtml(student.name)}"><span class="avatar" style="--avatar-bg:${background};--avatar-fg:${foreground}" aria-hidden="true">${escapeHtml(initials)}</span><span class="student-info"><span class="student-name">${escapeHtml(student.name)}</span><span class="student-status">${status}</span></span></button><button class="remove-student" type="button" data-remove-student="${escapeHtml(student.id)}" aria-label="Remover ${escapeHtml(student.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg></button></article>`; }).join('');
  }
  function openClassDialog() { draftStudents = []; elements.classForm.reset(); renderDraftStudents(); elements.classDialog.showModal(); window.setTimeout(() => elements.className.focus(), 80); }
  function renderDraftStudents() { elements.draftStudentCount.textContent = String(draftStudents.length); elements.draftStudentList.innerHTML = draftStudents.map((student, index) => `<li class="draft-student"><span>${escapeHtml(student.name)}</span><button type="button" data-remove-draft="${index}" aria-label="Remover ${escapeHtml(student.name)}">Remover</button></li>`).join(''); }
  function addStudentToDraft() { const name = elements.draftStudentName.value.trim(); if (!name) { elements.draftStudentName.focus(); return; } draftStudents.push(makeStudent(name)); elements.draftStudentName.value = ''; renderDraftStudents(); elements.draftStudentName.focus(); }
  function openStudentDialog(studentId) { const student = getCurrentClass()?.students.find((entry) => entry.id === studentId); if (!student) return; currentStudentId = student.id; elements.studentDialogTitle.textContent = student.name; elements.studentEvaluation.value = student.evaluation || ''; elements.studentProject.checked = Boolean(student.project); elements.studentExam.checked = Boolean(student.exam); elements.studentDialog.showModal(); }

  $('#create-class-button').addEventListener('click', openClassDialog);
  $('[data-action="create-class"]').addEventListener('click', openClassDialog);
  elements.forceDriveDownload?.addEventListener('click', forceDriveDownload);
  $('#back-button').addEventListener('click', renderHome);
  $('#add-student-button').addEventListener('click', () => { elements.addStudentForm.reset(); elements.addStudentDialog.showModal(); window.setTimeout(() => elements.newStudentName.focus(), 80); });
  elements.addStudentForm.addEventListener('submit', (event) => { event.preventDefault(); const name = elements.newStudentName.value.trim(); const classroom = getCurrentClass(); if (!name || !classroom) return; classroom.students.push(makeStudent(name)); if (persistState()) { elements.addStudentDialog.close(); renderClass(); } else classroom.students.pop(); });
  $('#add-draft-student').addEventListener('click', addStudentToDraft);
  elements.draftStudentName.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); addStudentToDraft(); } });
  elements.draftStudentList.addEventListener('click', (event) => { const button = event.target.closest('[data-remove-draft]'); if (!button) return; draftStudents.splice(Number(button.dataset.removeDraft), 1); renderDraftStudents(); });
  elements.classForm.addEventListener('submit', (event) => { event.preventDefault(); const name = elements.className.value.trim(); if (!name) { elements.className.focus(); return; } const classroom = { id: makeId(), name, students: draftStudents }; state.classes.push(classroom); if (!persistState()) { state.classes.pop(); return; } elements.classDialog.close(); currentClassId = classroom.id; renderClass(); });
  elements.classList.addEventListener('click', (event) => { const card = event.target.closest('[data-class-id]'); if (!card) return; currentClassId = card.dataset.classId; renderClass(); });
  elements.studentList.addEventListener('click', (event) => { const removeButton = event.target.closest('[data-remove-student]'); if (removeButton) { const classroom = getCurrentClass(); if (!classroom) return; const index = classroom.students.findIndex((entry) => entry.id === removeButton.dataset.removeStudent); if (index < 0) return; const [student] = classroom.students.splice(index, 1); if (persistState()) renderClass(); else classroom.students.splice(index, 0, student); return; } const studentButton = event.target.closest('[data-student-id]'); if (studentButton) openStudentDialog(studentButton.dataset.studentId); });
  elements.studentForm.addEventListener('submit', (event) => { event.preventDefault(); const student = getCurrentClass()?.students.find((entry) => entry.id === currentStudentId); if (!student) return; const previous = { evaluation: student.evaluation, project: student.project, exam: student.exam }; student.evaluation = elements.studentEvaluation.value.trim(); student.project = elements.studentProject.checked; student.exam = elements.studentExam.checked; if (persistState()) { elements.studentDialog.close(); renderClass(); } else Object.assign(student, previous); });
  $('#class-menu-button').addEventListener('click', () => elements.confirmDialog.showModal());
  $('#confirm-delete').addEventListener('click', (event) => { event.preventDefault(); const index = state.classes.findIndex((entry) => entry.id === currentClassId); if (index < 0) return; const [classroom] = state.classes.splice(index, 1); if (!persistState()) { state.classes.splice(index, 0, classroom); return; } elements.confirmDialog.close(); renderHome(); });
  document.querySelectorAll('[data-close-dialog]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
  [elements.classDialog, elements.addStudentDialog, elements.studentDialog, elements.confirmDialog].forEach((dialog) => dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); }));

  renderHome(); initDriveSync();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch((error) => console.error('Não foi possível habilitar o modo offline.', error)));
})();
