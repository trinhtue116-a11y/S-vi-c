// Lưu sẵn mọi file của app để mở được khi không có mạng.
const CACHE = "so-viec-v4";
const FILES = ["./", "index.html", "app.js", "lich.html", "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Có mạng: lấy bản mới rồi cập nhật bộ nhớ. Không có mạng: dùng bản đã lưu.
// Trả file lịch .ics thật (Content-Type text/calendar) ngay trên máy, để Safari iPhone mở bảng "Thêm tất cả" vào app Lịch.
// Nội dung nằm trong link, không gửi lên máy chủ.
function icsFromQuery(url) {
  const raw = (url.searchParams.get("d") || "").replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(raw + "===".slice((raw.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const u = new URL(e.request.url);
  if (u.pathname.endsWith("/su-kien.ics")) {
    try {
      const ics = icsFromQuery(u);
      if (!ics.startsWith("BEGIN:VCALENDAR")) throw 0;
      e.respondWith(new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": "inline; filename=so-viec.ics", "Cache-Control": "no-store" } }));
    } catch { e.respondWith(new Response("Link lịch bị lỗi. Hãy quay lại app Sổ việc và bấm lại.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } })); }
    return;
  }
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./");
  }));
});
