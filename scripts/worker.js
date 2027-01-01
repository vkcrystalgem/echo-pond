// Activate fresh assets without reloading a timed game. Its cues are already decoded.
const scope = self.registration.scope
const prefix = 'echo-pond:' + scope + ':'
const cacheName = prefix + version
const assets = new Set(files.map(file => new URL(file, scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith(prefix) && name !== cacheName)
    .map(name => caches.delete(name)))))
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    url.search = ''
    if (url.href === scope) url.pathname += 'index.html'
  }
  if (!assets.has(url.href)) return
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(url.href)) ?? fetch(request)))
})
