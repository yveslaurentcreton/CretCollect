// Runs beside the app: serves it from the device, with the pictures that were seen before. The data stays out of it;
// the app keeps that itself, because it knows when it changed.

declare const self: ServiceWorkerGlobalScope;

// Makes this file a module, so that its names stay its own.
export {};

// Filled in by the build: the files of this version, and a name for them.
declare const appFiles: string[];
declare const appVersion: string;

const app = `app-${appVersion}`;
const pictures = 'pictures';
const page = '/index.html';
const pictureRoute = '/api/pictures/';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(app).then((cache) => cache.addAll(appFiles.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('app-') && name !== app).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// The app asks for this when the user presses "Reload".
self.addEventListener('message', ({ data }) => {
  if (data === 'takeOver') {
    void self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) {
    return;
  }

  if (pathname.startsWith(pictureRoute)) {
    event.respondWith(fromDevice(pictures, request, request));
  } else if (request.mode === 'navigate' && !pathname.startsWith('/api/') && !pathname.startsWith('/openapi/')) {
    event.respondWith(fromDevice(app, page, request));
  } else if (appFiles.includes(pathname)) {
    event.respondWith(fromDevice(app, pathname, request));
  }
});

// Nothing here ever changes under the same name, except the page, which belongs to its version.
async function fromDevice(name: string, key: RequestInfo, request: Request): Promise<Response> {
  const cache = await caches.open(name);
  const known = await cache.match(key);
  if (known !== undefined) {
    return known;
  }

  const response = await fetch(request);
  if (response.ok && name === pictures) {
    await cache.put(key, response.clone());
  }

  return response;
}
