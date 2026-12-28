import { preferences } from './preferences';
import { languageOf, textsIn } from './texts';
import { showToast } from './toasts';

// Keeps the app on the device, so that it opens at once and without a connection. Browsers allow this only over https,
// and on the machine itself.
export function keepOnDevice(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
    return;
  }

  navigator.serviceWorker
    .register('/sw.js')
    .then((registration) => {
      const offerWaiting = () => {
        // Without a worker at work this is the first visit, and there is nothing to replace.
        if (registration.waiting !== null && navigator.serviceWorker.controller !== null) {
          offerReload(registration.waiting);
        }
      };
      offerWaiting();
      registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', offerWaiting));

      // An app on the home screen may stay open for weeks.
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void registration.update().catch(() => undefined));
    })
    .catch(() => undefined);
}

function offerReload(waiting: ServiceWorker): void {
  const texts = textsIn(languageOf(preferences()));
  showToast({
    text: texts.updated,
    action: {
      name: texts.reload,
      run: () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
        waiting.postMessage('takeOver');
      },
    },
  });
}
