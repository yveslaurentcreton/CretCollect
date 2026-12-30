import { useId, useMemo, useState } from 'react';
import type { FieldValue } from '../api';
import { optionsOf, plain } from '../collection/browse';
import { readDate, showDate, today } from '../dates';
import type { Field, Language } from '../fields';
import { getState } from '../store/store';
import { useLanguage, useTexts } from '../texts';
import { Choices } from './Choices';
import { Icon } from './Icon';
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

// Two of these fit beside each other.
const isShort = ({ form }: Field): boolean => form === 'text' || form === 'number' || form === 'date' || form === 'price';

// The ones that would have an empty place beside them.
export function findAlone(fields: readonly Field[]): Set<string> {
  const alone = new Set<string>();
  let isHalfway = false;
  fields.forEach((field, index) => {
    const next = fields[index + 1];
    if (!isShort(field)) {
      isHalfway = false;
    } else if (isHalfway) {
      isHalfway = false;
    } else if (next !== undefined && isShort(next)) {
      isHalfway = true;
    } else {
      alone.add(field.key);
    }
  });
  return alone;
}

export function FieldInput(props: FieldInputProps) {
  const { field, error, isAlone = false, note } = props;
  const language = useLanguage();
  const id = useId();
  const isGroup = field.form === 'choice' || field.form === 'rating' || field.form === 'place';
  const name = [field.name[language], note].filter(Boolean).join(' · ');
  return (
    <div className={isShort(field) && !isAlone ? 'field' : 'field long'}>
      {isGroup ? <span className="label">{name}</span> : <label htmlFor={id}>{name}</label>}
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
      return <PlaceInput label={field.name[language]} value={typeof value === 'string' ? value : null} onChange={onChange} />;
    case 'list':
      return <ListInput {...props} />;
    case 'date':
      return <DateInput key={String(value)} {...props} />;
    case 'longText':
      return <textarea key={String(value)} id={id} rows={2} defaultValue={String(value ?? '')} onBlur={(event) => sendText(event.target.value, value, onChange)} />;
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

function Suggestions({ names, onPick }: { names: string[]; onPick: (name: string) => void }) {
  return names.length === 0 ? null : (
    <div className="suggestions">
      {names.map((name) => (
        // Before the box loses the focus, which would close this list first.
        <button key={name} type="button" className="choice" tabIndex={-1} onPointerDown={(event) => event.preventDefault()} onClick={() => onPick(name)}>
          {name}
        </button>
      ))}
    </div>
  );
}

function TextInput({ field, value, onChange, offered = [], id }: ControlProps) {
  const [text, setText] = useState(String(value ?? ''));
  const [isOpen, setIsOpen] = useState(false);
  const isTyping = text !== String(value ?? '');
  const names = useSuggestions(field, isTyping ? text : '', isOpen, [text]);
  const all = [...new Set([...offered.map(String).filter((name) => name !== text), ...names])];
  const pick = (name: string) => {
    setText(name);
    setIsOpen(false);
    onChange(name);
  };
  return (
    <>
      <input
        id={id}
        type="text"
        value={text}
        autoComplete="off"
        enterKeyHint="done"
        onFocus={() => setIsOpen(true)}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          setIsOpen(false);
          sendText(text, value, onChange);
        }}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      {isOpen && <Suggestions names={all} onPick={pick} />}
    </>
  );
}

function ListInput({ field, value, onChange, id }: ControlProps) {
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
  return (
    <>
      <div className="list-input">
        {chosen.map((name) => (
          <button key={name} type="button" className="choice" aria-label={`${t.remove}: ${name}`} onClick={() => onChange(chosen.filter((other) => other !== name))}>
            {name}
            <Icon name="close" />
          </button>
        ))}
        <input
          id={id}
          type="text"
          value={text}
          autoComplete="off"
          enterKeyHint="done"
          placeholder={t.addValue}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => (event.target.value.endsWith(',') ? add(event.target.value) : setText(event.target.value))}
          onBlur={() => {
            setIsOpen(false);
            add(text);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add(text);
            } else if (event.key === 'Backspace' && text === '' && chosen.length > 0) {
              onChange(chosen.slice(0, -1));
            }
          }}
        />
      </div>
      {isOpen && <Suggestions names={names} onPick={add} />}
    </>
  );
}

function NumberInput({ field, value, onChange, id }: ControlProps) {
  const isPrice = field.form === 'price';
  return (
    <span className="with-unit">
      <input
        id={id}
        type="text"
        inputMode={isPrice ? 'decimal' : 'numeric'}
        autoComplete="off"
        enterKeyHint="done"
        defaultValue={value === undefined ? '' : isPrice ? Number(value).toFixed(2) : String(value)}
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
      {field.unit && <span>{field.unit}</span>}
      {isPrice && <span>{getState().about?.currency}</span>}
    </span>
  );
}

function DateInput({ field, value, onChange, id, language }: ControlProps) {
  const [isWrong, setIsWrong] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const t = useTexts();
  const shown = value === undefined ? '' : showDate(String(value), language);
  const isAboutNow = field.key === 'boughtOn' || field.key === 'finishedOn';
  return (
    <>
      <input
        id={id}
        type="text"
        defaultValue={shown}
        placeholder={t.dateHint}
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
            event.target.value = date === null ? '' : showDate(date, language);
            if ((date ?? undefined) !== value) {
              onChange(date);
            }
          }
        }}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      {isWrong && <p className="error">{t.wrongDate}</p>}
      {isOpen && isAboutNow && (
        <div className="suggestions">
          <button type="button" className="choice" tabIndex={-1} onPointerDown={(event) => event.preventDefault()} onClick={() => onChange(today())}>
            {t.today}
          </button>
        </div>
      )}
    </>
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
