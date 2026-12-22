/**
 * Offline copy of the app
 *
 * The page and the printer list come from the network whenever there is one,
 * so an update shows at once. Everything else has a version in its address and
 * never changes, so it comes from the copy kept here.
 *
 * PRECACHE has to match what the app loads, versions included: change it with
 * them. tests/27-offline.spec.ts compares the two.
 */

const PAGE = './';
const PRINTERS = 'printers.json';

const PRECACHE = [
  'app.js?v=181',
  'ble.js?v=105',
  'canvas.js?v=123',
  'constants.js?v=106',
  'draft.js?v=1',
  'elements.js?v=102',
  'feedback.js?v=1',
  'handles.js?v=101',
  'icons.js?v=1',
  'print-offset.js?v=1',
  'print-run.js?v=1',
  'printer.js?v=136',
  'share.js?v=2',
  'backup.js?v=1',
  'qr-content.js?v=1',
  'starters.js?v=2',
  'storage.js?v=101',
  'templates.js?v=105',
  'units.js?v=3',
  'usb.js?v=102',
  'utils/bindings.js?v=104',
  'utils/errors.js?v=101',
  'utils/validation.js?v=104',

  'vendor/fonts.css?v=1',
  'vendor/tailwind-3.4.17.js',
  'vendor/jsbarcode-3.11.5.js',
  'vendor/qrcode-1.5.1.js',
  'vendor/jspdf-4.2.1.js',
  'vendor/pdf-6.5.438/pdf.min.mjs',
  'vendor/pdf-6.5.438/pdf.worker.min.mjs',
  'vendor/pdf-6.5.438/jbig2.wasm',
  'vendor/pdf-6.5.438/openjpeg.wasm',
  'vendor/pdf-6.5.438/qcms_bg.wasm',
  // Western European alphabets. The others are kept once they have been used
  'vendor/fonts/inter_v21_UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2',
  'vendor/fonts/inter_v21_UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa25L7SUc.woff2',
  'vendor/fonts/lato_v25_S6u9w4BMUTPHh6UVSwaPGR_p.woff2',
  'vendor/fonts/lato_v25_S6u9w4BMUTPHh6UVSwiPGQ.woff2',
  'vendor/fonts/lato_v25_S6uyw4BMUTPHjx4wXg.woff2',
  'vendor/fonts/lato_v25_S6uyw4BMUTPHjxAwXjeu.woff2',
  'vendor/fonts/merriweather_v33_u-4e0qyriQwlOrhSvowK_l5UcA6zuSYEqOzpPe3HOZJ5eX1WtLaQwmYiSeqkJ-mFqA.woff2',
  'vendor/fonts/merriweather_v33_u-4e0qyriQwlOrhSvowK_l5UcA6zuSYEqOzpPe3HOZJ5eX1WtLaQwmYiSeqqJ-k.woff2',
  'vendor/fonts/montserrat_v31_JTUSjIg1_i6t8kCHKm459Wdhyzbi.woff2',
  'vendor/fonts/montserrat_v31_JTUSjIg1_i6t8kCHKm459Wlhyw.woff2',
  'vendor/fonts/opensans_v44_memvYaGs126MiZpBA-UvWbX2vVnXBbObj2OVTS-muw.woff2',
  'vendor/fonts/opensans_v44_memvYaGs126MiZpBA-UvWbX2vVnXBbObj2OVTSGmu1aB.woff2',
  'vendor/fonts/oswald_v57_TK3IWkUHHAIjg75cFRf3bXL8LICs1_Fv40pKlN4NNSeSASz7FmlWHYg.woff2',
  'vendor/fonts/oswald_v57_TK3IWkUHHAIjg75cFRf3bXL8LICs1_Fv40pKlN4NNSeSASz7FmlYHYjedg.woff2',
  'vendor/fonts/playfairdisplay_v40_nuFiD-vYSZviVYUb_rj3ij__anPXDTLYgFE_.woff2',
  'vendor/fonts/playfairdisplay_v40_nuFiD-vYSZviVYUb_rj3ij__anPXDTzYgA.woff2',
  'vendor/fonts/roboto_v51_KFO7CnqEu92Fr1ME7kSn66aGLdTylUAMa3KUBGEe.woff2',
  'vendor/fonts/roboto_v51_KFO7CnqEu92Fr1ME7kSn66aGLdTylUAMa3yUBA.woff2',
  'vendor/fonts/robotomono_v31_L0x5DF4xlVMF-BfR8bXMIjhFq3-OXg.woff2',
  'vendor/fonts/robotomono_v31_L0x5DF4xlVMF-BfR8bXMIjhLq38.woff2',
  'vendor/fonts/sourcecodepro_v32_HI_SiYsKILxRpg3hIP6sJ7fM7PqlM-vWjMY.woff2',
  'vendor/fonts/sourcecodepro_v32_HI_SiYsKILxRpg3hIP6sJ7fM7PqlPevW.woff2',

  'manifest.webmanifest',
  'icons/icon-192.png',
];

const CACHE_PREFIX = 'labelforge-';

/** One cache per version of the list, so versions are never mixed */
function cacheName() {
  let hash = 0;
  for (const c of PRECACHE.join()) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return CACHE_PREFIX + hash.toString(36);
}

const CACHE = cacheName();
const resolve = path => new URL(path, self.registration.scope).href;
const KEPT = new Set(PRECACHE.map(resolve));

/** Whether a page belongs to the scripts kept here. A newer one brings its own worker */
const matchesKept = html => html.includes(`src="${PRECACHE[0]}"`);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([
      ...PRECACHE.map(resolve),
      ...[PAGE, PRINTERS].map(path => new Request(resolve(path), { cache: 'reload' })),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE);
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

/** The network's answer, or the kept copy if it fails or takes too long */
async function networkFirst(event, key, usable) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(key);

  const fresh = fetch(event.request);
  event.waitUntil(fresh.then(async (response) => {
    const copy = response.clone();
    if (response.ok && await usable(response.clone())) await cache.put(key, copy);
  }).catch(() => { /* offline: the kept copy stays */ }));
  if (!kept) return fresh;

  const tooSlow = new Promise(done => setTimeout(() => done(kept), 4000));
  return Promise.race([fresh.then(r => (r.ok ? r : kept)).catch(() => kept), tooSlow]);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const page = resolve(PAGE);
  const address = url.origin + url.pathname;

  if (request.mode === 'navigate') {
    if (address === page || address === resolve('index.html')) {
      event.respondWith(networkFirst(event, page, async r => matchesKept(await r.text())));
    }
  } else if (address === resolve(PRINTERS)) {
    event.respondWith(networkFirst(event, address, async () => true));
  } else if (KEPT.has(url.href) || address.startsWith(resolve('vendor/fonts/'))) {
    event.respondWith(cacheFirst(request));
  }
});
