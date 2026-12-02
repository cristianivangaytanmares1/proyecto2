"use strict";
const CACHE_NAME = "studyflow-v11-single-row-upsert";
const APP_FILES = [
  "./", "./index.html", "./manifest.json", "./css/styles.css",
  "./js/database.js", "./js/app.js", "./js/enhancements.js",
  "./js/install.js", "./js/api.js", "./js/sync.js",
  "./js/auth-sync.js", "./js/supabase-config.js",
  "./assets/icons/icon-192.png", "./assets/icons/icon-512.png"
];
const NETWORK_FIRST = /\.(?:html|css|js)$/i;

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("studyflow-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response.ok) (await caches.open(CACHE_NAME)).put("./index.html", response.clone());
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match("./index.html"));
      }
    })());
    return;
  }
  if (NETWORK_FIRST.test(url.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response.ok) (await caches.open(CACHE_NAME)).put(request, response.clone());
        return response;
      } catch {
        return (await caches.match(request)) || fetch(request);
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE_NAME)).put(request, response.clone());
    return response;
  })());
});
