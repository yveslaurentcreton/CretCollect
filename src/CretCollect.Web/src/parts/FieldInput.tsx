import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import type { FieldValue } from '../api';
import { optionsOf, plain } from '../collection/browse';
import { readDate, showDate, today } from '../dates';
import type { Field, Language } from '../fields';
import { getState } from '../store/store';
import { useLanguage, useTexts } from '../texts';
import { Choices } from './Choices';
import { Icon } from './Icon';
import { List, stepIn } from './List';
import { PlaceInput } from './PlaceInput';

interface FieldInputProps {
  field: Field;
  value: FieldValue | undefined;
  onChange: (value: FieldValue | null) => void;
  // Values that pages gave, to press instead of typing.
  offered?: FieldValue[];
  error?: string | undefined;
  // Over the whole width, though half of it would do.
  isAlone?: boolean;
  // Beside the name.
  note?: string | undefined;
}

export function FieldInput(props: FieldInputProps) {
  const { field, error, isAlone = false, note } = props;
  const language = useLanguage();
  const id = useId();
  const name = [field.name[language], note].filter(Boolean).join(' · ');
  return (
    <div className={isAlone ? 'field long' : 'field'} data-form={field.form}>
      {field.form === 'choice' || field.form === 'rating' ? <span className="label">{name}</span> : <label htmlFor={id}>{name}</label>}
      <Control {...props} id={id} language={language} />
      {error && <p className="error">{error}</p>}
    </div>
  );
}

interface ControlProps extends FieldInputProps {
  id: string;
  language: Language;
}

function Control(props: ControlProps) {
  const { field, value, onChange, id, language } = props;
  switch (field.form) {
    case 'choice':
      return (
        <Choices
          label={field.name[language]}
          options={(field.choices ?? []).map((choice) => ({ value: choice.key, name: choice.name[language] }))}
          value={typeof value === 'string' ? value : null}
          onChange={onChange}
          canClear
        />
      );
    case 'rating':
      return <Rating {...props} />;
    case 'place':
      return <PlaceInput id={id} label={field.name[language]} value={typeof value === 'string' ? value : null} onChange={onChange} />;
    case 'list':
      return <ListInput {...props} />;
    case 'date':
      return <DateInput key={String(value)} {...props} />;
    case 'longText':
      return <textarea key={String(value)} id={id} className="box" rows={2} defaultValue={String(value ?? '')} onBlur={(event) => sendText(event.target.value, value, onChange)} />;
    case 'number':
    case 'price':
      return <NumberInput key={String(value)} {...props} />;
    default:
      return <TextInput key={String(value)} {...props} />;
  }
}

function sendText(text: string, before: FieldValue | undefined, onChange: (value: FieldValue | null) => void): void {
  if (text.trim() !== String(before ?? '')) {
    onChange(text.trim() || null);
  }
}

// What was used before in this field goes first, then what fields.json proposes.
function useSuggestions(field: Field, typed: string, isOpen: boolean, except: readonly string[]): string[] {
  const known = useMemo(() => (isOpen ? [...new Set([...optionsOf(getState().items, field.key).map(({ value }) => value), ...(field.suggestions ?? [])])] : []), [field, isOpen]);
  const wanted = plain(typed.trim());
  return known.filter((name) => !except.includes(name) && plain(name).includes(wanted) && plain(name) !== wanted).slice(0, 12);
}

interface Offer {
  names: readonly string[];
  // What the box needs to lead through them, and the list itself.
  box: { role: 'combobox'; 'aria-expanded': boolean; 'aria-controls': string; 'aria-activedescendant': string | undefined };
  // Whether the key was for the list.
  hears: (event: KeyboardEvent) => boolean;
  list: React.ReactNode;
}

// Names to choose from while someone writes. The arrow keys go through them, and Enter takes one.
function useOffer(label: string, names: readonly string[], isOpen: boolean, onPick: (name: string) => void, close: () => void): Offer {
  const id = useId();
  const [active, setActive] = useState(-1);
  const isShown = isOpen && names.length > 0;
  const at = isShown && active < names.length ? active : -1;
  const pick = (name: string) => {
    setActive(-1);
    onPick(name);
  };
  const hears = (event: KeyboardEvent): boolean => {
    const step = isShown ? stepIn(event.key, at, names.length) : null;
    const chosen = names[at];
    if (step !== null) {
      setActive(step);
    } else if (isShown && event.key === 'Escape') {
      close();
    } else if (event.key === 'Enter' && chosen !== undefined) {
      pick(chosen);
    } else {
      return false;
    }

    event.preventDefault();
    return true;
  };
  return {
    names,
    box: { role: 'combobox', 'aria-expanded': isShown, 'aria-controls': id, 'aria-activedescendant': at >= 0 ? `${id}-${at}` : undefined },
    hears,
    list: isShown && <List id={id} label={label} options={names.map((name) => ({ value: name, name }))} value={null} active={at} onPick={pick} />,
  };
}

function TextInput({ field, value, onChange, offered = [], id, language }: ControlProps) {
  const [text, setText] = useState(String(value ?? ''));
  const [isOpen, setIsOpen] = useState(false);
  const isTyping = text !== String(value ?? '');
  const known = useSuggestions(field, isTyping ? text : '', isOpen, [text]);
  const names = [...new Set([...offered.map(String).filter((name) => name !== text), ...known])];
  const pick = (name: string) => {
    setText(name);
    setIsOpen(false);
    onChange(name);
  };
  const offer = useOffer(field.name[language], names, isOpen, pick, () => setIsOpen(false));
  return (
    <div className="offers">
      <input
        id={id}
        type="text"
        className="box"
        {...offer.box}
        value={text}
        autoComplete="off"
        enterKeyHint="done"
        onFocus={() => setIsOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setIsOpen(true);
        }}
        onBlur={() => {
          setIsOpen(false);
          sendText(text, value, onChange);
        }}
        onKeyDown={(event) => !offer.hears(event) && event.key === 'Enter' && event.currentTarget.blur()}
      />
      {offer.list}
    </div>
  );
}

function ListInput({ field, value, onChange, id, language }: ControlProps) {
  const [text, setText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const t = useTexts();
  const chosen = Array.isArray(value) ? value : [];
  const names = useSuggestions(field, text, isOpen, chosen);
  const add = (typed: string) => {
    const added = typed
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part !== '' && !chosen.includes(part));
    setText('');
    if (added.length > 0) {
      onChange([...chosen, ...added]);
    }
  };
  const offer = useOffer(field.name[language], names, isOpen, add, () => setIsOpen(false));
  return (
    <div className="offers">
      <div className="box list-input">
        {chosen.map((name) => (
          <button key={name} type="button" className="tag" aria-label={`${t.remove}: ${name}`} onClick={() => onChange(chosen.filter((other) => other !== name))}>
            <span>{name}</span>
            <Icon name="close" isSmall />
          </button>
        ))}
        <input
          id={id}
          type="text"
          {...offer.box}
          value={text}
          autoComplete="off"
          enterKeyHint="done"
          placeholder={chosen.length === 0 ? undefined : t.addValue}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setIsOpen(true);
            if (event.target.value.endsWith(',')) {
              add(event.target.value);
            } else {
              setText(event.target.value);
            }
          }}
          onBlur={() => {
            setIsOpen(false);
            add(text);
          }}
          onKeyDown={(event) => {
            if (offer.hears(event)) {
              return;
            }

            if (event.key === 'Enter') {
              event.preventDefault();
              add(text);
            } else if (event.key === 'Backspace' && text === '' && chosen.length > 0) {
              onChange(chosen.slice(0, -1));
            }
          }}
        />
      </div>
      {offer.list}
    </div>
  );
}

function NumberInput({ field, value, onChange, id, language }: ControlProps) {
  const isPrice = field.form === 'price';
  const unit = isPrice ? getState().about?.currency : field.unit;
  return (
    <span className="box with-unit">
      <input
        id={id}
        type="text"
        inputMode={isPrice ? 'decimal' : 'numeric'}
        autoComplete="off"
        enterKeyHint="done"
        defaultValue={value === undefined ? '' : isPrice ? Number(value).toLocaleString(language, { minimumFractionDigits: 2, useGrouping: false }) : String(value)}
        onBlur={(event) => {
          const text = event.target.value.trim().replace(',', '.');
          const number = Number(text);
          if (text === '') {
            onChange(null);
          } else if (Number.isFinite(number) && number >= 0) {
            onChange(isPrice ? Math.round(number * 100) / 100 : Math.round(number));
          } else {
            event.target.value = String(value ?? '');
          }
        }}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      {unit && <span>{unit}</span>}
    </span>
  );
}

function DateInput({ field, value, onChange, id, language }: ControlProps) {
  const [isWrong, setIsWrong] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const t = useTexts();

  // Half of a phone has no room for a long month.
  const show = (date: string) => showDate(date, language, true);
  const isAboutNow = field.key === 'boughtOn' || field.key === 'finishedOn';
  const offer = useOffer(field.name[language], isAboutNow ? [t.today] : [], isOpen, () => onChange(today()), () => setIsOpen(false));
  return (
    <div className="offers">
      <input
        id={id}
        type="text"
        className="box"
        defaultValue={value === undefined ? '' : show(String(value))}
        placeholder={isOpen ? t.dateHint : undefined}
        autoComplete="off"
        enterKeyHint="done"
        aria-invalid={isWrong}
        onFocus={(event) => {
          setIsOpen(true);
          event.target.value = value === undefined ? '' : String(value).split('-').toReversed().join('-');
          event.target.select();
        }}
        onBlur={(event) => {
          setIsOpen(false);
          const text = event.target.value.trim();
          const date = readDate(text);
          setIsWrong(text !== '' && date === null);
          if (text === '' || date !== null) {
            event.target.value = date === null ? '' : show(date);
            if ((date ?? undefined) !== value) {
              onChange(date);
            }
          }
        }}
        onKeyDown={(event) => !offer.hears(event) && event.key === 'Enter' && event.currentTarget.blur()}
      />
      {isWrong && <p className="error">{t.wrongDate}</p>}
      {offer.list}
    </div>
  );
}

function Rating({ field, value, onChange, language }: ControlProps) {
  const t = useTexts();
  return (
    <div className="rating" role="group" aria-label={field.name[language]}>
      {[1, 2, 3, 4, 5].map((stars) => (
        <button key={stars} type="button" aria-label={t.stars(stars)} aria-pressed={stars <= Number(value ?? 0)} onClick={() => onChange(stars === value ? null : stars)}>
          <Icon name="star" />
        </button>
      ))}
    </div>
  );
}
