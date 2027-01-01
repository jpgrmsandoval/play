// Copyright (c) 2026 jpgrms. All rights reserved.
// The service worker of the installed web game (CLAUDE.md §51 step 5):
// plays offline. tools/site.ts fills in VERSION (a hash of every file)
// and FILES (everything the game loads) and puts this beside index.html.
//
// - install: every file into the cache "battle-tank-masters-<VERSION>",
//   fetched past the HTTP cache (GitHub Pages keeps files 10 minutes);
//   one failed file fails the install and the old version stays.
// - fetch: from that cache first (pages get the cached index.html),
//   the network only for what isn't in it.
// - activate: deletes this game's older caches only - other games on
//   the same site keep theirs.
// - a new version waits until every window of the game is closed,
//   unless the page asks it to take over (app.ts: only while nothing
//   has been played or typed yet).

const VERSION = "5.1.4-6d3a07ba60bf";
const FILES = [
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "index.html",
  "js/main.js",
  "js/persistence/data_store.js",
  "js/persistence/highscores.js",
  "js/persistence/sha256.js",
  "js/platform/app.js",
  "js/platform/canvas_target.js",
  "js/platform/input.js",
  "js/platform/pending.js",
  "js/platform/storage.js",
  "js/render/card.js",
  "js/render/draw.js",
  "js/render/emblem.js",
  "js/render/emblem_blobs.js",
  "js/render/entities.js",
  "js/render/floor_table.js",
  "js/render/font.js",
  "js/render/font_metrics.js",
  "js/render/frame.js",
  "js/render/hits.js",
  "js/render/level.js",
  "js/render/menu_background.js",
  "js/render/menu_widget.js",
  "js/render/overlays.js",
  "js/render/pyrandom.js",
  "js/render/raster.js",
  "js/render/screens.js",
  "js/render/sidebar.js",
  "js/render/sprite.js",
  "js/render/surface.js",
  "js/render/target.js",
  "js/sim/bullet.js",
  "js/sim/config.js",
  "js/sim/controls.js",
  "js/sim/enemy.js",
  "js/sim/enums.js",
  "js/sim/frame.js",
  "js/sim/game.js",
  "js/sim/level.js",
  "js/sim/pickup.js",
  "js/sim/player.js",
  "js/sim/pymath.js",
  "js/sim/random.js",
  "js/sim/rect.js",
  "js/sim/rng.js",
  "manifest.webmanifest"
];
const PREFIX = "battle-tank-masters-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = req.mode === "navigate"
        ? await c.match(new URL("index.html", self.registration.scope).href)
        : await c.match(req, { ignoreSearch: true });
      return hit ?? fetch(req);
    }),
  );
});
