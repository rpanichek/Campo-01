// Login Google e controle de acesso (Firebase Auth + Firestore), compartilhado por todas as páginas.
// Depende de: firebase-app-compat.js, firebase-auth-compat.js, firebase-firestore-compat.js,
// firebase-config.js e modulos.js (carregados antes deste arquivo).
(function () {
  'use strict';
  var M3E = window.M3E = window.M3E || {};
  M3E.versao = '26';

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
    try { localStorage.setItem(chave(uid), JSON.stringify({ status: p.status, admin: !!p.admin, modulos: p.modulos || {}, nome: p.nome || '', email: p.email || '', foto: p.foto || '', ts: Date.now() })); } catch (e) {}
  }
  // Última pessoa que entrou neste aparelho: permite abrir as páginas sem esperar o login se restaurar.
  var CHAVE_ULTIMO = 'm3e-ultimo-uid';
  function ultimoUid() { try { return localStorage.getItem(CHAVE_ULTIMO) || ''; } catch (e) { return ''; } }
  function marcarUltimo(uid) { try { if (uid) localStorage.setItem(CHAVE_ULTIMO, uid); else localStorage.removeItem(CHAVE_ULTIMO); } catch (e) {} }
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
  // Sair limpa o aparelho (pensado para celular compartilhado): relatórios, rascunho, perfil guardado e
  // cache do banco. Se houver relatórios ainda não enviados ao Drive, pede confirmação antes.
  // antes(): chamado só se a pessoa confirmar, antes do signOut (ex.: parar escutas do painel).
  function relatoriosPendentes() {
    return new Promise(function (ok) {
      try {
        var rq = indexedDB.open('m3e-relatorio', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };   // mesmo formato do Relatório
        rq.onerror = function () { ok(0); };
        rq.onsuccess = function () {
          var b = rq.result;
          try {
            var tx = b.transaction(['kv']), qi = tx.objectStore('kv').get('indice');
            tx.oncomplete = function () {
              var n = (qi.result || []).filter(function (m) { return !m.drive || m.drive < m.salvoEm; }).length;
              b.close(); ok(n);
            };
            tx.onerror = tx.onabort = function () { b.close(); ok(0); };
          } catch (e) { b.close(); ok(0); }
        };
      } catch (e) { ok(0); }
    });
  }
  function limparAparelho() {
    var tarefas = [];
    tarefas.push(new Promise(function (ok) {
      try { var rq = indexedDB.deleteDatabase('m3e-relatorio'); rq.onsuccess = rq.onerror = rq.onblocked = function () { ok(); }; } catch (e) { ok(); }
    }));
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('m3e-perfil:') === 0 || k === CHAVE_ULTIMO) localStorage.removeItem(k); });
    } catch (e) {}
    if (db) tarefas.push(db.terminate().then(function () { return db.clearPersistence(); }).catch(function () {}));
    return Promise.all(tarefas);
  }
  M3E.sair = function (antes) {
    return relatoriosPendentes().then(function (n) {
      if (n && !window.confirm('Há ' + n + (n === 1 ? ' relatório que ainda não foi enviado' : ' relatórios que ainda não foram enviados') +
        ' ao Drive neste aparelho.\n\nAo sair, os dados do app são apagados deste aparelho e esses relatórios serão perdidos. ' +
        'Para não perder, toque em Cancelar, abra o Relatório de Campo com internet e aguarde o envio.\n\nSair e apagar mesmo assim?')) return false;
      if (antes) { try { antes(); } catch (e) {} }
      return (auth ? auth.signOut() : Promise.resolve()).then(limparAparelho).then(function () {
        location.reload();   // recomeça com o banco limpo
        return true;
      });
    });
  };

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
  // "Último acesso" no cadastro: no máximo uma gravação a cada 6 horas por aparelho (antes era a cada página aberta).
  var acessoMarcado = false, INTERVALO_ACESSO = 6 * 3600000;
  function marcarAcesso(user) {
    if (acessoMarcado || !navigator.onLine) return;
    acessoMarcado = true;
    var k = 'm3e-acesso:' + user.uid;
    try { if (Date.now() - (+localStorage.getItem(k) || 0) < INTERVALO_ACESSO) return; localStorage.setItem(k, String(Date.now())); } catch (e) {}
    db.collection('usuarios').doc(user.uid).update({
      nome: user.displayName || '', foto: user.photoURL || '',
      ultimoAcesso: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(function () {});
  }

  // Resolve quando o login do Firebase é confirmado (para o que precisa do token: Drive, listas, administração).
  var loginOk = function () {};
  M3E.loginPronto = new Promise(function (ok) { loginOk = ok; });

  // Observa login + perfil e chama cb({ fase, user, perfil, erro }).
  // adiantado: true na chamada imediata feita com os dados guardados, antes de o login se confirmar.
  // fases: semconfig, deslogado, carregando, pendente, bloqueado, ativo, erro
  M3E.observar = function (cb) {
    if (!M3E.configurado) { cb({ fase: 'semconfig' }); return function () {}; }
    var pararPerfil = null;
    function faseDe(p) { return p.status === 'ativo' ? 'ativo' : (p.status === 'bloqueado' ? 'bloqueado' : 'pendente'); }
    // Abertura imediata: com a última pessoa e o perfil guardados no aparelho, a página aparece na hora,
    // sem esperar o Firebase restaurar o login (o que leva de meio a alguns segundos em celulares).
    // Quando o login se confirma, tudo é conferido; se não houver login ou a pessoa for outra, a página se ajusta.
    var adiantado = ultimoUid(), perfilAdiantado = adiantado ? lerPerfil(adiantado) : null;
    if (perfilAdiantado) {
      cb({ fase: faseDe(perfilAdiantado), perfil: perfilAdiantado, adiantado: true,
        user: { uid: adiantado, email: perfilAdiantado.email || '', displayName: perfilAdiantado.nome || '', photoURL: perfilAdiantado.foto || '' } });
    } else adiantado = '';
    var pararAuth = auth.onAuthStateChanged(function (user) {
      if (pararPerfil) { pararPerfil(); pararPerfil = null; }
      if (!user) { marcarUltimo(''); adiantado = ''; cb({ fase: 'deslogado' }); return; }
      marcarUltimo(user.uid); loginOk(user);
      var ref = db.collection('usuarios').doc(user.uid);
      var iniciou = false;
      // Já entrou antes neste aparelho: abre na hora com o perfil guardado e confere com o servidor em
      // segundo plano (a escuta abaixo). Se o acesso tiver mudado, a página se ajusta ou volta ao início.
      var guardado = lerPerfil(user.uid);
      var jaMostrado = adiantado === user.uid; adiantado = '';
      if (guardado) {
        cb({ fase: faseDe(guardado), user: user, perfil: guardado, jaMostrado: jaMostrado });
      } else {
        cb({ fase: 'carregando', user: user });
      }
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
      if (guardado) { escutar(); return; }   // o cadastro já existe: dispensa a consulta extra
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
