import { useRef, useState, type FormEvent } from 'react';
import { addPlace, renamePlace, replacePlace } from '../actions';
import { Duo } from '../parts/Duo';
import { Icon } from '../parts/Icon';
import { Options } from '../parts/Options';
import { Rows } from '../parts/Rows';
import { Sheet } from '../parts/Sheet';
import { findPlace, type Place } from '../places';
import { usePlaces } from '../store/usePlaces';
import { useTexts } from '../texts';
import { showToast } from '../toasts';

// The own places. Another name goes along to everything that stands there.
export function PlaceSettings({ title }: { title?: string }) {
  const t = useTexts();
  const places = usePlaces();
  // What has to be asked first: where things go when their place goes away, or whether two places become one.
  const [question, setQuestion] = useState<{ place: Place; into?: Place } | null>(null);
  const box = useRef<HTMLInputElement>(null);

  const add = (event: FormEvent) => {
    event.preventDefault();
    const name = box.current?.value.trim() ?? '';
    if (box.current === null || name === '') {
      return;
    }

    const known = findPlace(places, name);
    if (known === undefined) {
      void addPlace(name);
    } else {
      showToast({ text: t.placeExists(known.name) });
    }

    box.current.value = '';
    box.current.focus();
  };
  const rename = async (place: Place, input: HTMLInputElement) => {
    const name = input.value.trim();
    const into = findPlace(places.filter((other) => other !== place), name);
    const isNew = name !== '' && name !== place.name;
    if (isNew && into) {
      setQuestion({ place, into });
    }

    if (!isNew || into || !(await renamePlace(place, name))) {
      input.value = place.name;
    }
  };
  const remove = (place: Place) => {
    if (place.count === 0) {
      void replacePlace(place, null);
    } else {
      setQuestion({ place });
    }
  };
  return (
    <>
      <Rows {...(title !== undefined && { title })}>
        {places.map((place) => (
          <li key={place.name}>
            <Duo of="place" />
            <input
              type="text"
              defaultValue={place.name}
              aria-label={t.nameOf(place.name)}
              autoComplete="off"
              enterKeyHint="done"
              onBlur={(event) => void rename(place, event.target)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  // Or the same key would press the first button of the question that this may bring.
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
            />
            <small>{t.itemsThere(place.count)}</small>
            <button type="button" className="plain square" aria-label={`${t.remove}: ${place.name}`} title={t.remove} onClick={() => remove(place)}>
              <Icon name="trash" />
            </button>
          </li>
        ))}
        <li>
          <form onSubmit={add}>
            <Duo of="place" />
            <input ref={box} type="text" placeholder={t.newPlace} aria-label={t.newPlace} autoComplete="off" enterKeyHint="done" />
            <button type="submit" className="plain square" aria-label={t.addPlace} title={t.addPlace}>
              <Icon name="plus" />
            </button>
          </form>
        </li>
      </Rows>
      <p className="hint">{t.placesHint}</p>
      {question && <Question {...question} others={places.filter((place) => place !== question.place)} onClose={() => setQuestion(null)} />}
    </>
  );
}

const nowhere = '';

function Question({ place, into, others, onClose }: { place: Place; into?: Place; others: Place[]; onClose: () => void }) {
  const t = useTexts();
  const answer = (button: HTMLButtonElement, by: string | null) => {
    button.closest('dialog')?.close();
    void replacePlace(place, by);
  };
  if (into) {
    return (
      <Sheet title={t.mergeTitle(place.name, into.name)} onClose={onClose}>
        <p>{t.mergeText(place.count, into.name)}</p>
        <footer className="actions">
          <button type="button" className="plain" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
            {t.cancel}
          </button>
          <button type="button" className="main" onClick={(event) => answer(event.currentTarget, into.name)}>
            {t.merge}
          </button>
        </footer>
      </Sheet>
    );
  }

  return (
    <Sheet title={t.deleteTitle(place.name)} onClose={onClose}>
      <p className="quiet-text">{t.whereTo(place.count)}</p>
      <Options
        label={t.whereTo(place.count)}
        options={[...others.map(({ name }) => ({ value: name, name, icon: <Duo of="place" /> })), { value: nowhere, name: t.noPlaceYet, icon: <Icon name="close" /> }]}
        value={null}
        onPick={(name, button) => answer(button, name === nowhere ? null : name)}
      />
    </Sheet>
  );
}
