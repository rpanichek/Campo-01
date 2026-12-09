// Login Google e controle de acesso (Firebase Auth + Firestore), compartilhado por todas as páginas.
// Depende de: firebase-app-compat.js, firebase-auth-compat.js, firebase-firestore-compat.js,
// firebase-config.js e modulos.js (carregados antes deste arquivo).
(function () {
  'use strict';
  var M3E = window.M3E = window.M3E || {};
  M3E.versao = '14';

  var cfg = window.M3E_FIREBASE || {};
  M3E.configurado = !!(cfg.apiKey && cfg.projectId && window.firebase);
  var auth = null, db = null;

  if (M3E.configurado) {
    firebase.initializeApp(cfg);
    auth = firebase.auth();
    db = firebase.firestore();
    // Guarda o perfil no aparelho para abrir o app sem internet depois do primeiro acesso.
    try { db.enablePersistence({ synchronizeTabs: true }).catch(function () {}); } catch (e) {}
    auth.useDeviceLanguage();
  }
  M3E.auth = auth; M3E.db = db;

  /* ---------- Cache local do perfil (reserva para uso offline) ---------- */
  function chave(uid) { return 'm3e-perfil:' + uid; }
  function guardarPerfil(uid, p) {
    try { localStorage.setItem(chave(uid), JSON.stringify({ status: p.status, admin: !!p.admin, modulos: p.modulos || {}, nome: p.nome || '', email: p.email || '', ts: Date.now() })); } catch (e) {}
  }
  function lerPerfil(uid) {
    try { return JSON.parse(localStorage.getItem(chave(uid)) || 'null'); } catch (e) { return null; }
  }

  /* ---------- Níveis ---------- */
  var ordem = (window.M3E_NIVEIS || []).map(function (n) { return n.id; });
  M3E.nivel = function (perfil, moduloId) {
    if (!perfil || perfil.status !== 'ativo') return null;
    if (perfil.admin) return ordem[ordem.length - 1];
    var n = perfil.modulos && perfil.modulos[moduloId];
    return ordem.indexOf(n) >= 0 ? n : null;
  };
  M3E.temNivel = function (perfil, moduloId, minimo) {
    var n = M3E.nivel(perfil, moduloId);
    return !!n && ordem.indexOf(n) >= ordem.indexOf(minimo || ordem[0]);
  };

  /* ---------- Login ---------- */
  M3E.entrarGoogle = function () {
    var prov = new firebase.auth.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    return auth.signInWithPopup(prov).catch(function (e) {
      // Popup bloqueado (alguns navegadores/apps): tenta pelo redirecionamento.
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
        return auth.signInWithRedirect(prov);
      }
      throw e;
    });
  };
  M3E.sair = function () { return auth ? auth.signOut() : Promise.resolve(); };

  M3E.mensagemErro = function (e) {
    var c = (e && e.code) || '';
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return '';
    if (c === 'auth/network-request-failed') return 'Sem internet. O primeiro acesso precisa de conexão.';
    if (c === 'auth/unauthorized-domain') return 'Este endereço não está autorizado no Firebase (Authentication > Configurações > Domínios autorizados).';
    if (c === 'permission-denied') return 'Permissão negada pelo servidor.';
    return 'Não foi possível entrar (' + (c || (e && e.message) || 'erro') + ').';
  };

  /* ---------- Perfil do usuário ---------- */
  // Cria o cadastro "pendente" no primeiro acesso. Só o administrador libera o uso.
  function garantirCadastro(user) {
    var ref = db.collection('usuarios').doc(user.uid);
    return ref.get().then(function (s) {
      if (s.exists) return;
      return ref.set({
        email: user.email || '', nome: user.displayName || '', foto: user.photoURL || '',
        status: 'pendente', admin: false, modulos: {},
        criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
        ultimoAcesso: firebase.firestore.FieldValue.serverTimestamp()
      });
    });
  }
  var acessoMarcado = false;
  function marcarAcesso(user) {
    if (acessoMarcado || !navigator.onLine) return;
    acessoMarcado = true;
    db.collection('usuarios').doc(user.uid).update({
      nome: user.displayName || '', foto: user.photoURL || '',
      ultimoAcesso: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(function () {});
  }

  // Observa login + perfil e chama cb({ fase, user, perfil, erro }).
  // fases: semconfig, deslogado, carregando, pendente, bloqueado, ativo, erro
  M3E.observar = function (cb) {
    if (!M3E.configurado) { cb({ fase: 'semconfig' }); return function () {}; }
    var pararPerfil = null;
    var pararAuth = auth.onAuthStateChanged(function (user) {
      if (pararPerfil) { pararPerfil(); pararPerfil = null; }
      if (!user) { cb({ fase: 'deslogado' }); return; }
      cb({ fase: 'carregando', user: user });
      var ref = db.collection('usuarios').doc(user.uid);
      var iniciou = false;
      function escutar() {
        iniciou = true;
        pararPerfil = ref.onSnapshot(function (s) {
          if (!s.exists) { if (!s.metadata.fromCache) cb({ fase: 'erro', user: user, erro: 'Cadastro não encontrado.' }); return; }
          var p = s.data();
          guardarPerfil(user.uid, p);
          if (p.status === 'ativo') marcarAcesso(user);
          cb({ fase: p.status === 'ativo' ? 'ativo' : (p.status === 'bloqueado' ? 'bloqueado' : 'pendente'), user: user, perfil: p });
        }, function (e) {
          var c = lerPerfil(user.uid);
          if (c) cb({ fase: c.status === 'ativo' ? 'ativo' : (c.status === 'bloqueado' ? 'bloqueado' : 'pendente'), user: user, perfil: c });
          else cb({ fase: 'erro', user: user, erro: M3E.mensagemErro(e) });
        });
      }
      garantirCadastro(user).then(escutar, function (e) {
        // Sem internet: segue com o que estiver guardado no aparelho.
        var c = lerPerfil(user.uid);
        if (c) { cb({ fase: c.status === 'ativo' ? 'ativo' : (c.status === 'bloqueado' ? 'bloqueado' : 'pendente'), user: user, perfil: c }); if (!iniciou) escutar(); }
        else cb({ fase: 'erro', user: user, erro: navigator.onLine ? M3E.mensagemErro(e) : 'Sem internet. O primeiro acesso precisa de conexão.' });
      });
    });
    return function () { pararAuth(); if (pararPerfil) pararPerfil(); };
  };

  // Para páginas de módulo: resolve com { user, perfil, nivel } ou volta para a tela inicial.
  M3E.exigirModulo = function (moduloId, minimo) {
    return new Promise(function (ok) {
      var resolvido = false;
      M3E.observar(function (st) {
        if (st.fase === 'carregando') return;
        if (st.fase === 'ativo' && M3E.temNivel(st.perfil, moduloId, minimo)) {
          var info = { user: st.user, perfil: st.perfil, nivel: M3E.nivel(st.perfil, moduloId) };
          if (!resolvido) { resolvido = true; ok(info); }
          else document.dispatchEvent(new CustomEvent('m3e-perfil', { detail: info }));
          return;
        }
        // Sem login, sem permissão ou acesso retirado: volta para a tela inicial.
        location.replace('index.html');
      });
    });
  };
})();
