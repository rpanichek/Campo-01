// Login Google e controle de acesso (Firebase Auth + Firestore), compartilhado por todas as páginas.
// Depende de: firebase-app-compat.js, firebase-auth-compat.js, firebase-firestore-compat.js,
// firebase-config.js e modulos.js (carregados antes deste arquivo).
(function () {
  'use strict';
  var M3E = window.M3E = window.M3E || {};
  M3E.versao = '45';
  M3E.URL_SCRIPT = 'https://script.google.com/macros/s/AKfycbyIdnwmHeHO1Qx7dNNXernbNrh_ADPKYKC_CG8d6XqedUsE0YSRJVNjPnrXrewEojPyOw/exec';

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
  // confirmado: dados vindos do servidor (não do cache). Só assim o app exige completar o cadastro:
  // quem está sem internet com um perfil antigo guardado continua trabalhando.
  // ts: última confirmação pelo servidor (dados vindos do cache do aparelho não renovam a validade).
  function guardarPerfil(uid, p, confirmado) {
    try {
      var ant = lerPerfil(uid) || {};
      localStorage.setItem(chave(uid), JSON.stringify({ status: p.status, admin: !!p.admin, modulos: p.modulos || {}, nome: p.nome || '', email: p.email || '', foto: p.foto || '',
        telefone: p.telefone || '', precisaCadastro: confirmado ? !M3E.cadastroCompleto(p) : (!M3E.cadastroCompleto(p) && !!ant.precisaCadastro), ts: confirmado ? Date.now() : (ant.ts || Date.now()) }));
    } catch (e) {}
  }
  // Última pessoa que entrou neste aparelho: permite abrir as páginas sem esperar o login se restaurar.
  var CHAVE_ULTIMO = 'm3e-ultimo-uid';
  function ultimoUid() { try { return localStorage.getItem(CHAVE_ULTIMO) || ''; } catch (e) { return ''; } }
  function marcarUltimo(uid) { try { if (uid) localStorage.setItem(CHAVE_ULTIMO, uid); else localStorage.removeItem(CHAVE_ULTIMO); } catch (e) {} }
  function lerPerfil(uid) {
    try { return JSON.parse(localStorage.getItem(chave(uid)) || 'null'); } catch (e) { return null; }
  }
  // Perfil guardado que ainda vale sem confirmação do servidor: até 30 dias depois da última confirmação.
  var VALIDADE_OFFLINE = 30 * 86400000;
  var MSG_EXPIRADO = 'O acesso guardado neste aparelho expirou (mais de 30 dias sem conferir). Conecte-se à internet para confirmar seu acesso.';
  function perfilOffline(uid) {
    var p = lerPerfil(uid);
    return p && p.ts && Date.now() - p.ts < VALIDADE_OFFLINE ? p : null;
  }

  /* ---------- Cadastro (nome completo e telefone) ---------- */
  var RE_TEL = /^\([1-9][0-9]\) 9?[0-9]{4}-[0-9]{4}$/;
  M3E.formatarTelefone = function (v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2);
    d = d.slice(0, 11);
    if (d.length < 3) return d.length ? '(' + d : '';
    var ddd = d.slice(0, 2), r = d.slice(2), n = r.length > 8 ? 5 : 4;
    return '(' + ddd + ') ' + (r.length > n ? r.slice(0, n) + '-' + r.slice(n) : r);
  };
  M3E.telefoneValido = function (v) { return RE_TEL.test(String(v || '')); };
  M3E.nomeValido = function (v) { var s = String(v || '').replace(/\s+/g, ' ').trim(); return s.length >= 5 && s.length <= 120 && s.split(' ').length >= 2; };
  M3E.cadastroCompleto = function (p) { return !!p && M3E.telefoneValido(p.telefone) && M3E.nomeValido(p.nome); };
  // Avisa o script da planilha para atualizar a planilha de usuários (sem esperar resposta).
  M3E.avisarPlanilhaUsuarios = function () {
    if (!auth || !auth.currentUser || !navigator.onLine) return;
    auth.currentUser.getIdToken().then(function (tk) {
      return fetch(M3E.URL_SCRIPT, { method: 'POST', body: JSON.stringify({ acao: 'usuarios', token: tk }) });
    }).catch(function () {});
  };
  M3E.salvarCadastro = function (nome, telefone) {
    var u = auth && auth.currentUser;
    if (!u) return Promise.reject(new Error('Sem login.'));
    nome = String(nome || '').replace(/\s+/g, ' ').trim();
    telefone = M3E.formatarTelefone(telefone);
    if (!M3E.nomeValido(nome)) return Promise.reject(new Error('Informe o nome completo (nome e sobrenome).'));
    if (!M3E.telefoneValido(telefone)) return Promise.reject(new Error('Telefone inválido. Use DDD + número, ex.: (11) 98765-4321.'));
    return db.collection('usuarios').doc(u.uid).update({
      nome: nome, telefone: telefone, cadastroEm: firebase.firestore.FieldValue.serverTimestamp()
    }).then(function () { M3E.avisarPlanilhaUsuarios(); });
  };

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
  // Sair limpa o aparelho (pensado para celular compartilhado): relatórios, registros de equipamentos, rascunho,
  // perfil guardado e cache do banco. Se houver algo ainda não enviado, pede confirmação antes.
  // antes(): chamado só se a pessoa confirmar, antes do signOut (ex.: parar escutas do painel).
  var BANCOS_LOCAIS = ['m3e-relatorio', 'm3e-equip', 'm3e-km'];   // bancos dos módulos (IndexedDB, depósito 'kv')
  // Lê um banco do módulo sem criá-lo: se ele não existe, a criação é cancelada e a contagem é 0.
  // ler(depósito) faz os pedidos e devolve a função que calcula o total quando a leitura termina.
  function contarNoBanco(nome, ler) {
    return new Promise(function (ok) {
      try {
        var rq = indexedDB.open(nome);
        rq.onupgradeneeded = function () { try { rq.transaction.abort(); } catch (e) {} };
        rq.onerror = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); ok(0); };
        rq.onblocked = function () { ok(0); };
        rq.onsuccess = function () {
          var b = rq.result;
          try {
            var tx = b.transaction(['kv']), total = ler(tx.objectStore('kv'));
            tx.oncomplete = function () { var n = 0; try { n = total(); } catch (e) {} b.close(); ok(n); };
            tx.onerror = tx.onabort = function () { b.close(); ok(0); };
          } catch (e) { b.close(); ok(0); }
        };
      } catch (e) { ok(0); }
    });
  }
  function relatoriosPendentes() {
    return Promise.all([
      contarNoBanco('m3e-relatorio', function (st) {   // relatórios ainda não enviados ao Drive
        var qi = st.get('indice'), qk = st.getAllKeys ? st.getAllKeys() : null;
        return function () {
          var ind = qi.result || [], ids = {};
          ind.forEach(function (m) { ids[m.id] = 1; });
          var n = ind.filter(function (m) { return !m.drive || m.drive < m.salvoEm; }).length;
          // Relatório gravado que ficou fora da lista (falha ao atualizar a lista): também conta.
          ((qk && qk.result) || []).forEach(function (k) { if (typeof k === 'string' && k.indexOf('r:') === 0 && !ids[k.slice(2)]) n++; });
          return n;
        };
      }),
      contarNoBanco('m3e-equip', function (st) {   // fila de Equipamentos (registros ainda não enviados)
        var qf = st.get('fila');
        return function () { return Array.isArray(qf.result) ? qf.result.length : 0; };
      }),
      contarNoBanco('m3e-km', function (st) {   // fila do Controle KM (registros ainda não enviados)
        var qf = st.get('fila');
        return function () { return Array.isArray(qf.result) ? qf.result.length : 0; };
      })
    ]).then(function (r) { return { rel: r[0], eq: r[1], km: r[2] }; });
  }
  function limparAparelho() {
    var tarefas = [];
    BANCOS_LOCAIS.forEach(function (nome) {
      tarefas.push(new Promise(function (ok) {
        try { var rq = indexedDB.deleteDatabase(nome); rq.onsuccess = rq.onerror = rq.onblocked = function () { ok(); }; } catch (e) { ok(); }
      }));
    });
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('m3e-perfil:') === 0 || k === CHAVE_ULTIMO) localStorage.removeItem(k); });
    } catch (e) {}
    if (db) tarefas.push(db.terminate().then(function () { return db.clearPersistence(); }).catch(function () {}));
    return Promise.all(tarefas);
  }
  // Atributos de link "ver no mapa" na tela. No Android abre direto o app Google Maps (o link web, dentro do app
  // instalado, parava numa página do Google pedindo "upgrade"); sem o app instalado, cai no site do Maps.
  // Nos PDFs continua o link web (linkMaps de cada página).
  M3E.attrMapa = function (lat, lon) {
    var q = Number(lat).toFixed(7) + ',' + Number(lon).toFixed(7);
    var web = 'https://www.google.com/maps/search/?api=1&query=' + q;
    if (/Android/i.test(navigator.userAgent)) {
      return 'href="intent://maps.google.com/maps?q=' + q + '#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=' +
        encodeURIComponent(web) + ';end"';
    }
    return 'href="' + web + '" target="_blank" rel="noopener"';
  };

  // Janela de confirmação do próprio app (no lugar do confirm() do navegador, que mostra o endereço do site no topo).
  // Devolve Promise<boolean>. op: { ok: 'Texto do botão', cancelar: 'Cancelar', perigo: true (botão vermelho) }
  M3E.confirmar = function (texto, op) {
    op = op || {};
    return new Promise(function (fim) {
      var fundo = document.createElement('div'), caixa = document.createElement('div'), p = document.createElement('p'),
        barra = document.createElement('div'), bNao = document.createElement('button'), bSim = document.createElement('button');
      fundo.setAttribute('role', 'presentation');
      fundo.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(10,20,35,.55);display:flex;align-items:center;justify-content:center;padding:20px';
      caixa.setAttribute('role', 'alertdialog'); caixa.setAttribute('aria-modal', 'true');
      caixa.style.cssText = 'background:#fff;color:#1b2633;border-radius:14px;max-width:420px;width:100%;padding:20px 18px 14px;box-shadow:0 12px 40px rgba(0,0,0,.3);font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
      p.style.cssText = 'margin:0 0 16px;white-space:pre-line';
      p.textContent = texto;
      barra.style.cssText = 'display:flex;gap:10px;justify-content:flex-end';
      var base = 'border:0;border-radius:10px;padding:11px 16px;font:inherit;font-weight:700;cursor:pointer;min-width:96px';
      bNao.type = bSim.type = 'button';
      bNao.textContent = op.cancelar || 'Cancelar'; bNao.style.cssText = base + ';background:#eef1f5;color:#1b2633';
      bSim.textContent = op.ok || 'Confirmar'; bSim.style.cssText = base + ';color:#fff;background:' + (op.perigo ? '#c0392b' : '#0e6e6e');
      barra.appendChild(bNao); barra.appendChild(bSim); caixa.appendChild(p); caixa.appendChild(barra); fundo.appendChild(caixa);
      function fechar(v) { document.removeEventListener('keydown', tecla, true); fundo.remove(); fim(v); }
      function tecla(e) { if (e.key === 'Escape') { e.preventDefault(); fechar(false); } }
      bNao.addEventListener('click', function () { fechar(false); });
      bSim.addEventListener('click', function () { fechar(true); });
      fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(false); });
      document.addEventListener('keydown', tecla, true);
      document.body.appendChild(fundo); bSim.focus();
    });
  };

  M3E.sair = function (antes) {
    return relatoriosPendentes().then(function (p) {
      var partes = [];
      if (p.rel) partes.push(p.rel + (p.rel === 1 ? ' relatório que ainda não foi enviado ao Drive' : ' relatórios que ainda não foram enviados ao Drive'));
      if (p.eq) partes.push(p.eq + (p.eq === 1 ? ' registro de equipamentos que ainda não foi enviado' : ' registros de equipamentos que ainda não foram enviados'));
      if (p.km) partes.push(p.km + (p.km === 1 ? ' registro de KM de veículo que ainda não foi enviado' : ' registros de KM de veículos que ainda não foram enviados'));
      var pergunta = !partes.length ? Promise.resolve(true) : M3E.confirmar('Há ' + partes.join(' e ') + ' neste aparelho.\n\nAo sair, os dados do app são apagados deste aparelho e esses dados serão perdidos. ' +
        'Para não perder, toque em Cancelar, abra o módulo (Relatório de Campo, Equipamentos ou Controle KM) com internet e aguarde o envio.\n\nSair e apagar mesmo assim?', { ok: 'Sair e apagar', perigo: true });
      return pergunta.then(function (sim) { return sim ? sairJa(antes) : false; });
    });
  };
  function sairJa(antes) {
    if (antes) { try { antes(); } catch (e) {} }
    return (auth ? auth.signOut() : Promise.resolve()).then(limparAparelho).then(function () {
      location.reload();   // recomeça com o banco limpo
      return true;
    });
  }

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
      foto: user.photoURL || '',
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
    function faseDe(p, confirmado) {
      if (p.status === 'bloqueado') return 'bloqueado';
      if (!M3E.cadastroCompleto(p) && (confirmado || p.precisaCadastro)) return 'cadastro';
      return p.status === 'ativo' ? 'ativo' : 'pendente';
    }
    // Abertura imediata: com a última pessoa e o perfil guardados no aparelho, a página aparece na hora,
    // sem esperar o Firebase restaurar o login (o que leva de meio a alguns segundos em celulares).
    // Quando o login se confirma, tudo é conferido; se não houver login ou a pessoa for outra, a página se ajusta.
    var adiantado = ultimoUid(), perfilAdiantado = adiantado ? perfilOffline(adiantado) : null;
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
      var guardado = perfilOffline(user.uid);
      var jaMostrado = adiantado === user.uid; adiantado = '';
      if (guardado) {
        cb({ fase: faseDe(guardado), user: user, perfil: guardado, jaMostrado: jaMostrado });
      } else {
        cb({ fase: 'carregando', user: user });
      }
      function escutar() {
        iniciou = true;
        // includeMetadataChanges: sem isso, quando o servidor só confirma os dados que já vieram do cache do aparelho,
        // o Firestore não avisa de novo e a tela ficava presa em "Verificando acesso…" (1º login ou depois de Sair).
        pararPerfil = ref.onSnapshot({ includeMetadataChanges: true }, function (s) {
          if (s.metadata.hasPendingWrites) return;   // gravação local ainda não confirmada: a confirmação chega em seguida
          if (!s.exists) { if (!s.metadata.fromCache) cb({ fase: 'erro', user: user, erro: 'Cadastro não encontrado.' }); return; }
          var p = s.data(), conf = !s.metadata.fromCache;
          // Dados só do cache do aparelho e perfil guardado vencido (30 dias): com internet, espera o servidor;
          // sem internet, não libera o uso. Bloqueado continua bloqueado.
          if (!conf && p.status !== 'bloqueado' && !perfilOffline(user.uid)) {
            if (!navigator.onLine) cb({ fase: 'erro', user: user, erro: lerPerfil(user.uid) ? MSG_EXPIRADO : 'Sem internet. O primeiro acesso precisa de conexão.' });
            return;
          }
          guardarPerfil(user.uid, p, conf);
          if (p.status === 'ativo') marcarAcesso(user);
          var g = lerPerfil(user.uid) || p;
          cb({ fase: faseDe(conf ? p : Object.assign({}, p, { precisaCadastro: g.precisaCadastro }), conf), user: user, perfil: p });
        }, function (e) {
          var c = perfilOffline(user.uid);
          if (c) cb({ fase: faseDe(c), user: user, perfil: c });
          else cb({ fase: 'erro', user: user, erro: lerPerfil(user.uid) && !navigator.onLine ? MSG_EXPIRADO : M3E.mensagemErro(e) });
        });
      }
      if (guardado) { escutar(); return; }   // o cadastro já existe: dispensa a consulta extra
      garantirCadastro(user).then(escutar, function (e) {
        // Sem internet: segue com o que estiver guardado no aparelho.
        var c = perfilOffline(user.uid);
        if (c) { cb({ fase: faseDe(c), user: user, perfil: c }); if (!iniciou) escutar(); }
        else cb({ fase: 'erro', user: user, erro: navigator.onLine ? M3E.mensagemErro(e) : (lerPerfil(user.uid) ? MSG_EXPIRADO : 'Sem internet. O primeiro acesso precisa de conexão.') });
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
