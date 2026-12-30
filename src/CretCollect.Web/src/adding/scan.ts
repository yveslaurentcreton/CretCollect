import { enterCode, findKnown } from '../actions';
import { signalKnown, signalNew } from '../scanner/signals';
import { preferences } from '../preferences';
import { languageOf, textsIn } from '../texts';
import { hideToast, showToast } from '../toasts';

export type Outcome = 'new' | 'known';

const add = (text: string): void => {
  enterCode(text, preferences().scanKind);
  signalNew();
};

// What was scanned or typed goes into the queue. What is there already, or in the collection, is told instead, with the
// choice to add another one of it.
export function enterScan(text: string): Outcome {
  const { item, queuedId } = findKnown(text);
  if (item === undefined && queuedId === undefined) {
    add(text);
    return 'new';
  }

  const t = textsIn(languageOf(preferences()));
  const place = item?.copy.location;
  signalKnown();
  showToast({
    text: item ? `${item.title}: ${t.alreadyOwned}` : t.alreadyQueued,
    more: typeof place === 'string' ? place : undefined,
    action: {
      name: t.addAnother,
      run: () => {
        hideToast();
        add(text);
      },
    },
  });
  return 'known';
}
