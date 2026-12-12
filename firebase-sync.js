// ==================== ENHANCED FIREBASE SYNC BRIDGE ====================
// Synchronise les données entre l'app locale et Firestore en temps réel
// Supporte Android et iOS avec la même base de données
(function(){
  let errorTimeoutId = null;

  function showFirebaseError(message) {
    console.error(message);
    const render = () => {
      let overlay = document.getElementById('firebase-error-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'firebase-error-overlay';
        Object.assign(overlay.style, {
          position: 'fixed',
          left: '12px',
          right: '12px',
          top: '12px',
          zIndex: '99999',
          padding: '14px',
          borderRadius: '10px',
          backgroundColor: 'rgba(220, 20, 60, 0.95)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
          fontSize: '14px',
          lineHeight: '1.4',
          boxShadow: '0 0 20px rgba(0,0,0,0.4)',
          opacity: '1',
          transition: 'opacity 0.3s ease'
        });
        document.body.appendChild(overlay);
      }
      overlay.textContent = message;
      overlay.style.opacity = '1';

      if (errorTimeoutId) {
        clearTimeout(errorTimeoutId);
      }
      errorTimeoutId = setTimeout(() => {
        if (overlay.parentNode) {
          overlay.style.opacity = '0';
          setTimeout(() => {
            if (overlay.parentNode) {
              overlay.parentNode.removeChild(overlay);
            }
          }, 300);
        }
        errorTimeoutId = null;
      }, 5000);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => render(), { once: true });
    } else {
      render();
    }
  }

  window.addEventListener('error', (event) => {
    showFirebaseError('JS error: ' + (event.message || event.error || 'unknown'));
  });
  window.addEventListener('unhandledrejection', (event) => {
    showFirebaseError('Unhandled promise rejection: ' + (event.reason && event.reason.message ? event.reason.message : event.reason));
  });
  if (!window.firebaseConfig) {
    showFirebaseError('Firebase config not found. Copy firebase-config.example.js to firebase-config.js and fill values from a Firebase Web app.');
    return;
  }

  const missingFields = ['apiKey', 'authDomain', 'projectId', 'appId'].filter(field => !window.firebaseConfig[field]);
  if (missingFields.length) {
    showFirebaseError(`Firebase config incomplete: missing ${missingFields.join(', ')}. Use the web app config from Firebase Console.`);
    return;
  }

  if (typeof window.firebaseConfig.appId === 'string' && window.firebaseConfig.appId.includes(':android:')) {
    showFirebaseError('Firebase appId appears to be an Android app config. Please use Firebase Web app configuration for web/auth usage.');
    return;
  }

  const app = firebase.initializeApp(window.firebaseConfig);
  console.log('Firebase initialized', app.name, window.firebaseConfig.projectId);
  const auth = firebase.auth();
  const db = firebase.firestore();
  let currentUnsub = null;
  let isSyncing = false;
  let lastSyncTime = 0;
  let pendingCloudSave = null;
  let cloudSaveTimerId = null;
  let isSavingToCloud = false;

  // ==================== UI UPDATES ====================

  function updateAuthUI(user) {
    const authBtn = document.getElementById('authBtn');
    if (!authBtn) return;
    if (user) {
      authBtn.title = 'Connecté';
      authBtn.innerHTML = '<i class="fas fa-user-check"></i>';
      authBtn.style.color = '#4CAF50';
    } else {
      authBtn.title = 'Se connecter';
      authBtn.innerHTML = '<i class="fas fa-user"></i>';
      authBtn.style.color = 'inherit';
    }
  }

  // ==================== LOCAL STORAGE HELPERS ====================

  function getLocalData() {
    const savedData = localStorage.getItem('shoppingListData');
    if (!savedData) return null;
    try {
      return JSON.parse(savedData);
    } catch (e) {
      console.warn('Invalid local shopping data', e);
      return null;
    }
  }

  function getLocalLastUpdated() {
    return Number(localStorage.getItem('shoppingListLastUpdated')) || 0;
  }

  function saveLocalTimestamp(timestamp) {
    localStorage.setItem('shoppingListLastUpdated', timestamp.toString());
  }

  function normalizeData(data) {
    if (data === null || typeof data !== 'object') return data;
    if (Array.isArray(data)) return data.map(normalizeData);
    return Object.fromEntries(Object.keys(data).sort().map(key => [key, normalizeData(data[key])]));
  }

  // ==================== SYNC OPERATIONS ====

  async function pushLocalData(docRef) {
    if (isSyncing) return;
    isSyncing = true;
    try {
      const localData = getLocalData();
      if (!localData) {
        isSyncing = false;
        return;
      }
      const timestamp = Math.max(Date.now(), getLocalLastUpdated() + 1);
      saveLocalTimestamp(timestamp);
      await docRef.set({
        categories: localData.categories || [],
        recipes: localData.recipes || [],
        shoppingList: localData.shoppingList || {},
        lastUpdated: timestamp,
        syncedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      lastSyncTime = timestamp;
      console.log('✓ Données synchronisées vers le cloud');
    } catch (err) {
      console.error('Error pushing local data to cloud', err);
      if (err && err.code === 'permission-denied') {
        const projectId = (window.firebaseConfig && window.firebaseConfig.projectId) || 'inconnu';
        showFirebaseError(`Synchronisation impossible : les règles Firestore bloquent l'écriture sur la liste partagée. Projet utilisé : ${projectId}. Vérifiez que les règles sont publiées sur ce projet et que vous êtes connecté.`);
      }
    } finally {
      isSyncing = false;
    }
  }

  function showFirebaseNotice(message) {
    const render = () => {
      let overlay = document.getElementById('firebase-notice-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'firebase-notice-overlay';
        Object.assign(overlay.style, {
          position: 'fixed',
          left: '12px',
          right: '12px',
          bottom: '12px',
          zIndex: '99999',
          padding: '14px',
          borderRadius: '10px',
          backgroundColor: 'rgba(46, 204, 113, 0.95)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
          fontSize: '14px',
          lineHeight: '1.4',
          boxShadow: '0 0 20px rgba(0,0,0,0.4)'
        });
        document.body.appendChild(overlay);
      }
      overlay.textContent = message;
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 2500);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => render(), { once: true });
    } else {
      render();
    }
  }

  function applyRemoteData(data) {
    if (!data || typeof data !== 'object' || isSyncing) return;
    const local = {
      categories: data.categories || [],
      recipes: data.recipes || [],
      shoppingList: data.shoppingList || {}
    };
    try {
      const remoteUpdated = normalizeTimestamp(data.lastUpdated || Date.now());
      localStorage.setItem('shoppingListData', JSON.stringify(local));
      saveLocalTimestamp(remoteUpdated);
      lastSyncTime = remoteUpdated;
      window.dispatchEvent(new Event('app:remoteUpdate'));
      console.log('✓ Données synchronisées depuis le cloud');
      showFirebaseNotice('Mise à jour cloud reçue');
    } catch (e) {
      console.error('Failed to apply remote data', e);
    }
  }

  function getUserDocId(user) {
    if (!user) return null;
    return user.uid || (user.email ? user.email.toLowerCase() : null);
  }

  function getUserDocRef(user) {
    const docId = getUserDocId(user);
    if (!docId) return null;
    return db.collection('users').doc(docId);
  }

  function normalizeTimestamp(value) {
    if (value && typeof value.toMillis === 'function') {
      return value.toMillis();
    }
    return Number(value) || 0;
  }

  function isRemoteDataDifferent(remote) {
    const local = getLocalData() || { categories: [], recipes: [], shoppingList: {} };
    const remoteData = {
      categories: remote.categories || [],
      recipes: remote.recipes || [],
      shoppingList: remote.shoppingList || {}
    };
    return JSON.stringify(normalizeData(local)) !== JSON.stringify(normalizeData(remoteData));
  }

  function shouldApplyRemoteData(remote) {
    const localUpdated = getLocalLastUpdated();
    const remoteUpdated = normalizeTimestamp(remote.lastUpdated);
    const remoteDiffers = isRemoteDataDifferent(remote);
    return remoteDiffers && remoteUpdated > localUpdated && remoteUpdated !== lastSyncTime;
  }

  function startSync(user) {
    if (currentUnsub) currentUnsub();
    const docRef = getUserDocRef(user);
    if (!docRef) return;

    currentUnsub = docRef.onSnapshot(async snap => {
      if (!snap.exists) {
        console.log('Creating new user document...', getUserDocId(user));
        try {
          await pushLocalData(docRef);
        } catch (err) {
          console.error('Error initializing remote data', err);
        }
        return;
      }

      const remote = snap.data();
      if (!remote || !remote.lastUpdated) return;

      const localUpdated = getLocalLastUpdated();
      const remoteUpdated = normalizeTimestamp(remote.lastUpdated);
      const remoteDiffers = isRemoteDataDifferent(remote);
      console.log('Sync snapshot', { localUpdated, remoteUpdated, remoteDiffers, lastSyncTime, docId: getUserDocId(user) });

      if (shouldApplyRemoteData(remote)) {
        applyRemoteData(remote);
      } else if (!remoteDiffers && remoteUpdated !== lastSyncTime) {
        lastSyncTime = remoteUpdated;
      } else if (remoteUpdated < localUpdated) {
        try {
          await pushLocalData(docRef);
        } catch (err) {
          console.error('Error pushing newer local data', err);
        }
      }
    }, err => {
      console.error('Firestore listener error', err);
      if (err && err.code === 'permission-denied') {
        const projectId = (window.firebaseConfig && window.firebaseConfig.projectId) || 'inconnu';
        const uid = auth.currentUser && auth.currentUser.uid ? auth.currentUser.uid : 'aucun';
        showFirebaseError(`Synchronisation impossible : les règles Firestore bloquent la lecture de la liste de ${uid}. Projet utilisé : ${projectId}. Vérifiez que les règles sont publiées sur ce projet et que vous êtes connecté.`);
      }
    });
  }

  function stopSync() {
    if (currentUnsub) currentUnsub();
    currentUnsub = null;
    isSyncing = false;
  }

  function syncSaveToCloud(event) {
    const user = auth.currentUser;
    if (!user) return;

    const payload = event.detail && event.detail.payload;
    const lastUpdated = event.detail && event.detail.lastUpdated;
    if (!payload || !lastUpdated) return;

    pendingCloudSave = { payload, lastUpdated, userId: user.uid };
    if (cloudSaveTimerId) clearTimeout(cloudSaveTimerId);
    cloudSaveTimerId = setTimeout(() => {
      cloudSaveTimerId = null;
      void flushPendingCloudSave();
    }, 300);
  }

  async function flushPendingCloudSave() {
    if (isSavingToCloud || !pendingCloudSave) return;
    const pendingSave = pendingCloudSave;
    pendingCloudSave = null;
    const user = auth.currentUser;
    if (!user || user.uid !== pendingSave.userId) return;

    isSavingToCloud = true;
    try {
      const docRef = getUserDocRef(user);
      if (!docRef) return;
      await docRef.set({
        categories: pendingSave.payload.categories || [],
        recipes: pendingSave.payload.recipes || [],
        shoppingList: pendingSave.payload.shoppingList || {},
        lastUpdated: pendingSave.lastUpdated,
        syncedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      lastSyncTime = Math.max(lastSyncTime, pendingSave.lastUpdated);
      console.log('Sync pushed to Firestore', {
        user: getUserDocId(user),
        lastUpdated: pendingSave.lastUpdated
      });
    } catch (err) {
      console.error('Error syncing to Firestore', err);
      if (err && err.code === 'permission-denied') {
        const projectId = (window.firebaseConfig && window.firebaseConfig.projectId) || 'inconnu';
        showFirebaseError(`Synchronisation impossible : les règles Firestore bloquent l'écriture sur la liste partagée. Projet utilisé : ${projectId}. Vérifiez que les règles sont publiées sur ce projet et que vous êtes connecté.`);
      }
    } finally {
      isSavingToCloud = false;
      if (pendingCloudSave) void flushPendingCloudSave();
    }
  }

  // ==================== AUTH MODAL MANAGEMENT ====
  function openAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
      modal.classList.add('active');
      // Focus on email input for better UX
      const emailInput = document.getElementById('emailInput');
      if (emailInput) setTimeout(() => emailInput.focus(), 100);
    }
  }

  function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.classList.remove('active');
    // Clear inputs
    const emailInput = document.getElementById('emailInput');
    const passwordInput = document.getElementById('passwordInput');
    if (emailInput) emailInput.value = '';
    if (passwordInput) passwordInput.value = '';
  }

  // ==================== DOM READY & EVENT LISTENERS ====================
  function initializeAuthListeners() {
    const authBtn = document.getElementById('authBtn');
    const authModal = document.getElementById('authModal');
    const googleSignInBtn = document.getElementById('googleSignInBtn');
    const emailLoginBtn = document.getElementById('emailLoginBtn');
    const emailRegisterBtn = document.getElementById('emailRegisterBtn');
    const emailInput = document.getElementById('emailInput');
    const passwordInput = document.getElementById('passwordInput');

    if (authBtn) {
      const handleAuthBtnClick = () => {
        const user = auth.currentUser;
        if (user) {
          if (confirm('Déconnexion ?')) {
            auth.signOut()
              .then(() => console.log('User signed out'))
              .catch(err => console.error('Sign out error', err));
          }
          return;
        }
        console.log('Opening auth modal');
        openAuthModal();
      };
      authBtn.addEventListener('click', handleAuthBtnClick);
    }

    if (authModal) {
      authModal.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => closeAuthModal());
      });
      authModal.addEventListener('click', (e) => {
        if (e.target === authModal) closeAuthModal();
      });
    }

    if (googleSignInBtn) {
      googleSignInBtn.addEventListener('click', () => {
        const provider = new firebase.auth.GoogleAuthProvider();
        auth.signInWithPopup(provider)
          .then(() => {
            console.log('Google sign-in successful');
            closeAuthModal();
          })
          .catch(err => {
            showFirebaseError('Échec connexion Google : ' + err.message);
            console.error('Google sign-in error', err);
          });
      });
    }

    if (emailLoginBtn) {
      emailLoginBtn.addEventListener('click', () => {
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();
        if (!email || !password) {
          showFirebaseError('Entrez un email et un mot de passe.');
          return;
        }
        auth.signInWithEmailAndPassword(email, password)
          .then(() => {
            console.log('Email login successful');
            closeAuthModal();
          })
          .catch(err => {
            showFirebaseError('Échec de connexion : ' + err.message);
            console.error('Email login error', err);
          });
      });

      if (passwordInput) {
        passwordInput.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') emailLoginBtn.click();
        });
      }
    }

    if (emailRegisterBtn) {
      emailRegisterBtn.addEventListener('click', () => {
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();
        if (!email || !password) {
          showFirebaseError('Entrez un email et un mot de passe.');
          return;
        }
        if (password.length < 6) {
          showFirebaseError('Le mot de passe doit contenir au moins 6 caractères.');
          return;
        }
        auth.createUserWithEmailAndPassword(email, password)
          .then(() => {
            console.log('User registration successful');
            closeAuthModal();
          })
          .catch(err => {
            showFirebaseError('Échec de création : ' + err.message);
            console.error('User registration error', err);
          });
      });
    }

    auth.onAuthStateChanged(user => {
      updateAuthUI(user);
      if (user) {
        const docId = getUserDocId(user);
        console.log('User logged in', { docId });
        startSync(user);
      } else {
        console.log('User not logged in');
        stopSync();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeAuthListeners, { once: true });
  } else {
    initializeAuthListeners();
  }

  // ==================== APP EVENTS ====================

  // Listen for app save events and sync to cloud
  window.addEventListener('app:save', syncSaveToCloud);

  // Handle remote updates to refresh UI
  window.addEventListener('app:remoteUpdate', () => {
    console.log('Remote update received, app will refresh...');
  });

  // Export for console debugging
  window.firebaseSync = {
    startSync,
    stopSync,
    pushLocalData,
    applyRemoteData,
    getLocalData,
    getCurrentUser: () => auth.currentUser,
    signOut: () => auth.signOut()
  };
})();
