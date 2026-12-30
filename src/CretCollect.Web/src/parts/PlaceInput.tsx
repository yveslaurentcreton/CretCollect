import { addPlace } from '../actions';
import { findPlace } from '../places';
import { usePlaces } from '../store/usePlaces';
import { useTexts } from '../texts';
import { Duo } from './Duo';
import { OneOf } from './OneOf';

interface PlaceInputProps {
  id: string;
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}

// One of the own places, or a new one.
export function PlaceInput({ id, label, value, onChange }: PlaceInputProps) {
  const t = useTexts();
  const places = usePlaces();

  // A place that was chosen a moment ago may not be in the list yet.
  const known = value === null || places.some(({ name }) => name === value) ? places : [...places, { name: value, count: 0 }];
  const add = (name: string) => {
    const place = findPlace(known, name);
    if (place === undefined) {
      void addPlace(name);
    }

    onChange(place?.name ?? name);
  };
  return <OneOf id={id} label={label} options={known.map(({ name }) => ({ value: name, name, icon: <Duo of="place" /> }))} value={value} onChange={onChange} none={t.noPlaceYet} adding={{ name: t.newPlace, onAdd: add }} />;
}
