import { useSyncExternalStore } from 'react';

// Android's browsers offer to install the app through an event; an iPhone only has a menu for it.
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  offer = event as InstallEvent;
  listeners.forEach((listener) => listener());
});
window.addEventListener('appinstalled', () => {
  offer = null;
  listeners.forEach((listener) => listener());
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useInstallOffer = (): (() => void) | null => {
  const event = useSyncExternalStore(subscribe, () => offer);
  return event && (() => void event.prompt());
};

export const isInstalled = (): boolean => window.matchMedia('(display-mode: standalone)').matches;
