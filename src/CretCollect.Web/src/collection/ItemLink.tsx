import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import type { Item } from '../api';
import { Icon } from '../parts/Icon';
import { Link, type LinkProps } from '../parts/Link';
import { beginChoosing, choose, chooseUpTo, useChoice } from './chosen';

// A finger that stays for this long, within this distance, holds an item.
const heldAfter = 420;
const steady = 10;

let finger: { x: number; y: number; timer: ReturnType<typeof setTimeout> } | undefined;
// Letting go of what was held is not a press.
let wasHeld = false;

function letGo(): void {
  clearTimeout(finger?.timer);
  finger = undefined;
}

function hold(event: PointerEvent, act: () => void): void {
  letGo();
  wasHeld = false;
  if (event.pointerType === 'mouse' || !event.isPrimary) {
    return;
  }

  const timer = setTimeout(() => {
    letGo();
    wasHeld = true;
    navigator.vibrate?.(15);
    act();
  }, heldAfter);
  finger = { x: event.clientX, y: event.clientY, timer };
}

// Opens an item. Holding it begins to choose several, and then a press chooses one, and holding one or Shift all up to it.
export function ItemLink({ item, children, ...rest }: Omit<LinkProps, 'to'> & { item: Item }) {
  const isChosen = useChoice(item.id);
  const isChoosing = isChosen !== null;
  const press = (event: MouseEvent) => {
    if (wasHeld || isChoosing) {
      event.preventDefault();
      event.stopPropagation();
      if (!wasHeld) {
        (event.shiftKey ? chooseUpTo : choose)(item.id);
      }

      wasHeld = false;
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (isChoosing && event.key === ' ') {
      event.preventDefault();
      choose(item.id);
    }
  };
  return (
    <Link
      to={`/items/${item.id}`}
      {...rest}
      {...(isChoosing && { role: 'checkbox', 'aria-checked': isChosen })}
      draggable={false}
      onClickCapture={press}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => hold(event, () => (isChoosing ? chooseUpTo : beginChoosing)(item.id))}
      onPointerMove={(event) => finger && Math.hypot(event.clientX - finger.x, event.clientY - finger.y) > steady && letGo()}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      // A phone offers to open or share a link that is held.
      onContextMenu={(event) => (finger || wasHeld) && event.preventDefault()}
    >
      {children}
      {isChoosing && <i className="tick">{isChosen && <Icon name="check" isSmall />}</i>}
    </Link>
  );
}
