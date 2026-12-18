// Service worker: guarda o app no aparelho para funcionar sem internet.
// Ao alterar qualquer arquivo do app, aumente a versão abaixo.
const VERSAO = 'm3e-v43';
// O nome do cache inclui o endereço (escopo) do app, para a versão de teste (/teste/)
// e a oficial não apagarem o cache uma da outra.
const CACHE = VERSAO + '@' + self.registration.scope;
const ARQUIVOS = [
  './',
  './index.html',
  './relatorio.html',
  './equipamentos.html',
  './km.html',
  './acesso.js',
  './modulos.js',
  './firebase-config.js',
  './jspdf.umd.min.js',
  './manifest.webmanifest',
  './logo-m3e.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];
// SDK do Firebase (login e banco), servido pelo CDN do Google e guardado aqui para uso offline.
const FIREBASE = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
];

self.addEventListener('install', (e) => {
  // cache: 'reload' ignora o cache HTTP do GitHub Pages (10 min) e baixa sempre a versão mais nova.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ARQUIVOS.concat(FIREBASE).map((u) => fetch(u, { cache: 'reload', mode: 'cors' }).then((r) => {
        if (!r.ok) throw new Error('Falha ao baixar ' + u);
        return c.put(u, r);
      }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  const escopo = '@' + self.registration.scope;
  // Caches antigos sem escopo (até a versão 12) pertenciam ao app oficial; a versão de teste não mexe neles.
  const limparLegado = !/\/teste\/$/.test(self.registration.scope);
  e.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== CACHE && (k.endsWith(escopo) || (limparLegado && k.startsWith('m3e-relatorio-v')))).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Login Google e Firestore vão direto para a rede; de outros endereços, só o SDK do Firebase vem do cache.
  if (new URL(e.request.url).origin !== self.location.origin && FIREBASE.indexOf(e.request.url) < 0) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true, cacheName: CACHE }).then((hit) => hit || fetch(e.request))
  );
});
