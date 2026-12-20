// Wanderslate offline helper (service worker).
// - App code (/_next/static) is kept as it loads, so saved pages can start without signal.
// - Trip pages and pictures are kept only when the traveller taps "Save for offline" (cache "wanderslate-trips").
// - Everything else always goes to the network. Nothing here runs for API writes or uploads.
const STATIC = "wanderslate-static-v1";
const TRIPS = "wanderslate-trips";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("wanderslate-static-") && name !== STATIC) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

/** Signed photo links change on every visit; the saved copy is found by its address without the signature. */
const isPicture = (url) =>
  /\.s3[.-][\w.-]*amazonaws\.com$/.test(url.hostname) || /^\/api\/(scenes|diaries)\/[^/]+\/map$/.test(url.pathname);

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const same = url.origin === self.location.origin;

  if (same && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // The site's own pictures (logo, icons, demo art): show the kept copy at once and refresh it in the background.
  if (same && request.destination === "image" && !url.pathname.startsWith("/api/")) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(request);
        const fresh = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => hit || Response.error());
        return hit || fresh;
      }),
    );
    return;
  }

  if (same && request.mode === "navigate") {
    // Network first; with no signal, the saved copy of this exact page (if the trip was saved).
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(url.pathname, { cacheName: TRIPS })) || offlinePage()),
    );
    return;
  }

  if (isPicture(url)) {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(request, { cacheName: TRIPS, ignoreSearch: true })) || Response.error()),
    );
  }
});

function offlinePage() {
  return new Response(
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Wanderslate</title>
<body style="font-family:system-ui;padding:2rem;max-width:32rem;margin:auto;background:#f6f4ee;color:#1d2b3a">
<h1>No signal</h1><p>This page wasn't saved for offline. Trips you saved with <b>Save for offline</b> still open:</p>
<ul id="saved"></ul><p><a href="/trips">My trips</a> (needs signal)</p>
<script>try{var l=JSON.parse(localStorage.getItem("wanderslate:offline-index")||"[]");var u=document.getElementById("saved");
l.forEach(function(t){var li=document.createElement("li");var a=document.createElement("a");a.href="/trips/"+encodeURIComponent(t.id);
a.textContent=t.title;li.appendChild(a);u.appendChild(li)});if(!l.length)u.outerHTML="<p><i>No trips saved yet.</i></p>"}catch(e){}</script></body>`,
    { status: 503, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}
