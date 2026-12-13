/* QueueFlow service worker: shows "order ready" push notifications. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "Your order is ready!", body: event.data ? event.data.text() : "" };
  }
  const options = {
    body: data.body || "Your order is ready for pickup.",
    tag: data.tag || "queueflow-order",
    renotify: true,
    icon: "/icon.svg",
    badge: "/icon.svg",
    data: { url: data.url || "/" },
  };
  if (data.vibrate) options.vibrate = [200, 100, 200, 100, 400];
  event.waitUntil(self.registration.showNotification(data.title || "Your order is ready!", options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.indexOf(url) !== -1 && "focus" in c) return c.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
