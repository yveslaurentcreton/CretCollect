import { useRef, useState, type FormEvent } from 'react';
import { addPlace, renamePlace, replacePlace } from '../actions';
import { Icon } from '../parts/Icon';
import { Nav } from '../parts/Nav';
import { Sheet } from '../parts/Sheet';
import { findPlace, type Place } from '../places';
import { usePlaces } from '../store/usePlaces';
import { useTexts } from '../texts';
import { showToast } from '../toasts';

// The own places. Another name goes along to everything that stands there.
export function PlacesScreen() {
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
    <div className="settings">
      <Nav above="/settings" name={t.settings} />
      <h1 className="words">
        <span>{t.places}</span>
      </h1>
      <p className="quiet-text">{t.placesHint}</p>
      <ul className="places">
        {places.map((place) => (
          <li key={place.name}>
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
            <button type="button" className="symbol" aria-label={`${t.remove}: ${place.name}`} onClick={() => remove(place)}>
              <Icon name="close" />
            </button>
          </li>
        ))}
        <li>
          <form onSubmit={add}>
            <input ref={box} type="text" placeholder={t.newPlace} aria-label={t.newPlace} autoComplete="off" enterKeyHint="done" />
            <button type="submit" className="symbol" aria-label={t.addPlace}>
              <Icon name="plus" />
            </button>
          </form>
        </li>
      </ul>
      {question && <Question {...question} others={places.filter((place) => place !== question.place)} onClose={() => setQuestion(null)} />}
    </div>
  );
}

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
          <button type="button" onClick={(event) => event.currentTarget.closest('dialog')?.close()}>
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
      <p>{t.whereTo(place.count)}</p>
      <div className="options">
        {others.map(({ name }) => (
          <button key={name} type="button" onClick={(event) => answer(event.currentTarget, name)}>
            {name}
          </button>
        ))}
        <button type="button" onClick={(event) => answer(event.currentTarget, null)}>
          {t.noPlaceYet}
        </button>
      </div>
    </Sheet>
  );
}
