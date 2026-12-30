import { useState, type ReactNode } from 'react';
import type { Item, Kind } from '../api';
import { copyOf, detailsOf, kindOf } from '../fields';
import { Duo } from '../parts/Duo';
import { showValue } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { Sheet } from '../parts/Sheet';
import { useLanguage, useTexts } from '../texts';
import { optionsOf, type Filters } from './browse';

interface FilterSheetProps {
  items: readonly Item[];
  kind: Kind | null;
  filters: Filters;
  count: number;
  onChange: (filters: Filters) => void;
  // The kinds to choose from, when they do not stand at the top of the collection.
  kinds: { key: Kind; count: number }[];
  onKind: (kind: Kind | null) => void;
  onClose: () => void;
}

// Without a kind only what every kind has, because the others mean something different in each.
const sharedFilters = new Set(['location', 'condition', 'tags']);

export function FilterSheet({ items, kind, filters, count, onChange, kinds, onKind, onClose }: FilterSheetProps) {
  const t = useTexts();
  const language = useLanguage();
  const fields = kind === null ? copyOf('other').filter(({ key }) => sharedFilters.has(key)) : [...detailsOf(kind), ...copyOf(kind)].filter(({ filter }) => filter);
  const toggle = (key: string, value: string) => {
    const chosen = filters[key] ?? [];
    onChange({ ...filters, [key]: chosen.includes(value) ? chosen.filter((other) => other !== value) : [...chosen, value] });
  };
  const groups = fields.map((field) => ({ field, options: optionsOf(items, field.key) })).filter(({ options }) => options.length > 0);
  return (
    <Sheet title={t.filter} onClose={onClose}>
      {kinds.length > 0 && (
        <FilterGroup name={t.kind}>
          {kinds.map((one) => (
            <FilterChoice key={one.key} icon={<Duo of={one.key} />} name={kindOf(one.key).plural[language]} count={one.count} isChosen={one.key === kind} onPress={() => onKind(one.key === kind ? null : one.key)} />
          ))}
        </FilterGroup>
      )}
      {groups.length === 0 && kinds.length === 0 && <p className="quiet-text">{t.nothingToFilter}</p>}
      {groups.map(({ field, options }) => (
        <FilterGroup key={field.key} name={field.name[language]}>
          {options.map(({ value, count: number }) => (
            <FilterChoice key={value} name={showValue(field, value, language)} count={number} isChosen={(filters[field.key] ?? []).includes(value)} onPress={() => toggle(field.key, value)} />
          ))}
        </FilterGroup>
      ))}
      <footer className="actions">
        <button
          type="button"
          className="plain"
          onClick={() => {
            onChange({});
            if (kinds.length > 0) {
              onKind(null);
            }
          }}
        >
          {t.clearFilters}
        </button>
        <button type="button" className="main" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
          {t.showResults(count)}
        </button>
      </footer>
    </Sheet>
  );
}

interface FilterChoiceProps {
  icon?: ReactNode;
  name: string;
  count: number;
  isChosen: boolean;
  onPress: () => void;
}

// Several of these can be on, so they carry a mark of their own.
function FilterChoice({ icon, name, count, isChosen, onPress }: FilterChoiceProps) {
  return (
    <button type="button" aria-pressed={isChosen} onClick={onPress}>
      {isChosen ? <Icon name="check" isSmall /> : icon}
      <span>{name}</span> <small>{count}</small>
    </button>
  );
}

const shownOptions = 10;

function FilterGroup({ name, children }: { name: string; children: ReactNode[] }) {
  const t = useTexts();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <section>
      <h3>{name}</h3>
      <div className="several-of" role="group" aria-label={name}>
        {isOpen ? children : children.slice(0, shownOptions)}
        {children.length > shownOptions && !isOpen && (
          <button type="button" onClick={() => setIsOpen(true)}>
            {t.more}
            <Icon name="down" isSmall />
          </button>
        )}
      </div>
    </section>
  );
}
