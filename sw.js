/* Service worker: deixa o app instalável, abre offline a "casca" e trata clique nas notificações. */
var CACHE = 'treinos-v34';
var ARQUIVOS = ['./', 'index.html', 'css/estilo.css', 'js/config.js', 'js/api.js', 'js/app.js', 'js/comunidade.js', 'js/admin.js', 'js/aluno.js', 'img/icone.svg', 'img/icone-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Rede primeiro (sempre a versão mais nova); cache só se estiver sem internet. Só arquivos do próprio site.
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok && r.type === 'basic') {
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
    }
    return r;
  }).catch(function () {
    return caches.match(e.request).then(function (r) { return r || Response.error(); });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var alvo = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
    for (var i = 0; i < lista.length; i++) {
      if ('focus' in lista[i]) { lista[i].navigate(alvo).catch(function () {}); return lista[i].focus(); }
    }
    return self.clients.openWindow(alvo);
  }));
});
