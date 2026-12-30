import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent } from 'react';
import { plain } from '../collection/browse';
import { useTexts } from '../texts';
import { Icon } from './Icon';
import { List, stepIn, type Option } from './List';

interface OneOfProps {
  id: string;
  label: string;
  options: readonly Option[];
  value: string | null;
  onChange: (value: string | null) => void;
  // How choosing nothing is called, where that is a choice.
  none?: string;
  // For a list that someone adds to while choosing from it.
  adding?: { name: string; onAdd: (name: string) => void };
}

const nothing = '';

// One out of a list. While someone writes a new one, only those that fit are left, so that nobody makes one twice.
export function OneOf({ id, label, options, value, onChange, none, adding }: OneOfProps) {
  const t = useTexts();
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(-1);
  const frame = useRef<HTMLDivElement>(null);
  const list = useId();
  const chosen = options.find((option) => option.value === value);
  const isWriting = text.trim() !== '';
  const fitting = options.filter(({ name }) => plain(name).includes(plain(text.trim())));
  const shown = none === undefined || chosen === undefined || isWriting ? fitting : [...fitting, { value: nothing, name: none, icon: <Icon name="close" /> }];

  const open = () => {
    setActive(chosen === undefined ? -1 : options.indexOf(chosen));
    setIsOpen(true);
  };
  const close = () => {
    setText('');
    setIsOpen(false);
  };
  const pick = (next: string | undefined) => {
    close();
    if (next !== undefined && next !== value) {
      onChange(next === nothing ? null : next);
    }
  };

  // What was written counts, also for whoever goes on without confirming it.
  const leave = () => {
    close();
    if (isWriting) {
      adding?.onAdd(text.trim());
    }
  };
  const leaveNow = useEffectEvent(leave);
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const onPointerDown = ({ target }: PointerEvent) => !frame.current?.contains(target as Node) && leaveNow();
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = stepIn(event.key, active, shown.length);
    if (step !== null) {
      event.preventDefault();
      if (isOpen) {
        setActive(step);
      } else {
        open();
      }
    } else if (isOpen && event.key === 'Escape') {
      // Or a window around it would close as well.
      event.preventDefault();
      close();
    } else if (isOpen && (event.key === 'Enter' || (event.key === ' ' && event.target instanceof HTMLButtonElement))) {
      event.preventDefault();
      if (active >= 0) {
        pick(shown[active]?.value);
      } else {
        leave();
      }
    }
  };
  return (
    <div
      ref={frame}
      className="offers"
      onKeyDown={onKeyDown}
      onBlur={({ relatedTarget }) => isOpen && relatedTarget !== null && !frame.current?.contains(relatedTarget) && leave()}
    >
      <button type="button" id={id} className="box" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={list} aria-activedescendant={isOpen && active >= 0 ? `${list}-${active}` : undefined} onClick={isOpen ? leave : open}>
        {chosen?.icon}
        <span className={chosen === undefined ? 'open' : undefined}>{chosen?.name ?? t.choosePlaceholder}</span>
        <Icon name="down" isSmall />
      </button>
      {isOpen && (
        <List id={list} label={label} options={shown} value={value} active={active} onPick={pick}>
          {adding && (
            <label className="add-one">
              <Icon name="plus" />
              <input
                type="text"
                value={text}
                placeholder={adding.name}
                aria-label={adding.name}
                autoComplete="off"
                enterKeyHint="done"
                onChange={(event) => {
                  setText(event.target.value);
                  setActive(-1);
                }}
                // A phone that puts its keyboard away says so with this alone.
                onBlur={({ relatedTarget }) => relatedTarget === null && document.hasFocus() && leave()}
              />
            </label>
          )}
        </List>
      )}
    </div>
  );
}
