/* eslint-disable no-undef */
/**
 * HealthMate AI — Service Worker xử lý Web Push / Firebase Cloud Messaging nền.
 * Hoạt động ngay cả khi người dùng đã đóng tab trình duyệt (khi trình duyệt/HĐH cho phép
 * dịch vụ đẩy nền và thiết bị có kết nối mạng).
 */

const CATEGORY_ROUTES = {
  water: '/water',
  eye_drop: '/eye-care',
  eye_rest: '/eye-care',
  medication: '/medication',
  activity: '/activity',
  sleep: '/sleep'
};

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { notification: { title: 'HealthMate AI', body: event.data.text() } };
    }
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || 'HealthMate AI';
  const body = notification.body || data.body || 'Bạn có một lịch chăm sóc sức khỏe cần thực hiện.';
  const category = data.category || 'water';
  const targetUrl = data.url || CATEGORY_ROUTES[category] || '/';
  const dedupTag = data.dedupKey || `hm_${category}_${Date.now()}`;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
      tag: dedupTag,
      renotify: false,
      requireInteraction: category === 'medication' || category === 'eye_drop',
      lang: 'vi',
      data: {
        url: targetUrl,
        category,
        reminderId: data.reminderId || ''
      }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.focus();
            if ('navigate' in client) {
              return client.navigate(targetUrl);
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
