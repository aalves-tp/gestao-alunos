(() => {
  
  const STORAGE_KEY = 'turmas-app-v1';
  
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
    
  };
  

  
  let state = loadState();
  
  let currentClassId = null;
  
  let currentStudentId = null;
  
  let draftStudents = [];
  
  let toastTimer;
  
  let syncFrame = null;
  
  let syncReady = false;
  
  let syncSaveTimer = null;
  

  
  function loadState() {
    
    try {
      
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"classes":[]}');
      
      if (saved && Array.isArray(saved.classes)) return saved;
      
    } catch (error) {
      
      console.error('Não foi possível ler os dados salvos.', error);
      
    }
    
    return { classes: [] };
    
  }
  

  
  function persistState() {
    
    try {
      
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      
      scheduleDriveSave();
      
      return true;
      
    } catch (error) {
      
      console.error('Não foi possível salvar os dados.', error);
      
      showToast('Não foi possível salvar. Verifique o espaço disponível.');
      
      return false;
      
    }
    
  }
  

  
  function scheduleDriveSave() {
    
    if (!syncReady || !syncFrame?.contentWindow) return;
    
    window.clearTimeout(syncSaveTimer);
    
    syncSaveTimer = window.setTimeout(() => {
      
      syncFrame.contentWindow.postMessage({ type: 'drive-save', data: state }, '*');
      
    }, 350);
    
  }
  

  
  function handleDriveMessage(event) {
    
    if (!syncFrame || event.source !== syncFrame.contentWindow) return;
    
    const message = event.data || {};
    
    if (message.type === 'drive-ready') {
      
      syncReady = true;
      
      syncFrame.contentWindow.postMessage({ type: 'drive-get' }, '*');
      
    } else if (message.type === 'drive-data') {
      
      if (message.data && Array.isArray(message.data.classes)) {
        
        state = message.data;
        
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        
        currentClassId = null;
        
        renderHome
























































































