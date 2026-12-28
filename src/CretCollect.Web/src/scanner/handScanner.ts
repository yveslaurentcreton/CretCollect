import { looksLikeBarcode } from '../barcode';

// A hand scanner behaves like a keyboard that types very fast and ends with Enter. On any screen, without clicking in a
// box first, what it types goes to the queue.

const fastestTyping = 60;

export function listenToHandScanner(onCode: (code: string) => void): () => void {
  let typed = '';
  let last = 0;
  const onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey || target.matches('input, textarea, select, [contenteditable]')) {
      typed = '';
      return;
    }

    if (event.timeStamp - last > fastestTyping) {
      typed = '';
    }

    last = event.timeStamp;
    if (event.key === 'Enter') {
      if (looksLikeBarcode(typed)) {
        event.preventDefault();
        event.stopPropagation();
        onCode(typed);
      }

      typed = '';
    } else if (/^[\dXx]$/.test(event.key)) {
      typed += event.key;
    }
  };
  // Before anything else, so that the Enter of a scanner does not press the button that has the focus.
  document.addEventListener('keydown', onKey, { capture: true });
  return () => document.removeEventListener('keydown', onKey, { capture: true });
}
