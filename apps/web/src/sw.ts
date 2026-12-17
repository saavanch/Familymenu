/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
declare const self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));
self.addEventListener('message', e => { if (e.data?.type === 'SKIP_WAITING') self.skipWaiting() });
// A new version takes over at once, so a broken old version can never keep a family stuck.
self.addEventListener('install', () => { self.skipWaiting() });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()) });

// Saturday reminder
self.addEventListener('push', e => {
  const d = (() => { try { return e.data?.json() } catch { return { title: 'Family Menu', body: e.data?.text() } } })() || {};
  e.waitUntil(self.registration.showNotification(d.title || 'Family Menu', { body: d.body || "Next week's menu is ready", icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || self.registration.scope } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => { const c = list.find(x => 'focus' in x); return c ? (c as WindowClient).focus() : self.clients.openWindow(e.notification.data?.url || self.registration.scope) }));
});
