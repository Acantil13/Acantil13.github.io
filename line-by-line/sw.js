// Line by Line's service worker (12 Dec 2026): lets the installed app open with no internet.
// The browser runs this file in the background, between the game and the web.
//
// The game's own files: always fetched fresh when there's internet (so an update shows up at once),
// with the last copy kept here for when there isn't. The map library and the font from the web:
// kept once and reused. The map pictures themselves are left alone (the map provider's rules), so
// with no internet the map is blank but the stations, lines and trains all still work.

const CACHE = "linebyline-v1"; // change the number to throw every kept copy away
const KEEP_FROM_WEB = ["https://cdnjs.cloudflare.com/", "https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for(const name of await caches.keys()) if(name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET") return;
  if(new URL(req.url).origin === self.location.origin) e.respondWith(freshFirst(req));
  else if(KEEP_FROM_WEB.some(start => req.url.startsWith(start))) e.respondWith(keptFirst(req));
});

// The game's files: from the web if it answers, else the copy kept last time
async function freshFirst(req){
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if(res.ok) cache.put(req, res.clone()).catch(() => {}); // a full disk just means no offline copy
    return res;
  } catch(err){
    const kept = await cache.match(req, {ignoreSearch: true}); // style.css?v=... matches an older ?v=
    if(kept) return kept;
    throw err;
  }
}

// The map library and the font: the kept copy if there is one, else fetch it once and keep it
async function keptFirst(req){
  const cache = await caches.open(CACHE);
  const kept = await cache.match(req);
  if(kept) return kept;
  const res = await fetch(req);
  if(res.ok || res.type === "opaque") cache.put(req, res.clone()).catch(() => {});
  return res;
}
