import { Duo } from '../parts/Duo';
import { Head } from '../parts/Head';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Rows } from '../parts/Rows';
import { useIsWide } from '../screen';
import { AppearanceSettings } from '../settings/Appearance';
import { KindSettings } from '../settings/Kinds';
import { PlaceSettings } from '../settings/Places';
import { DataSettings, LookupSettings, PhoneSettings } from '../settings/Service';
import { useStore } from '../store/store';
import { usePlaces } from '../store/usePlaces';
import { useLanguage, useTexts } from '../texts';

const documentation = 'https://yveslaurentcreton.github.io/CretCollect/';

// How the app works on this device, and what it is connected to. A phone shows all of it below each other; a larger screen
// one part at a time.
export function SettingsScreen({ part }: { part: string | undefined }) {
  const t = useTexts();
  const isWide = useIsWide();
  if (isWide) {
    return <WideSettings part={part} />;
  }

  if (part === 'places') {
    return (
      <div className="settings">
        <Head above="/settings" name={t.settings} title={t.places} />
        <PlaceSettings />
      </div>
    );
  }

  return (
    <div className="settings">
      <h1 className="title">{t.settings}</h1>
      <KindSettings />
      <AppearanceSettings />
      <PlacesLink />
      <LookupSettings />
      <PhoneSettings />
      <DataSettings />
      <About />
    </div>
  );
}

function PlacesLink() {
  const t = useTexts();
  const places = usePlaces();
  return (
    <Rows title={t.places}>
      <li>
        <Link to="/settings/places">
          <Duo of="place" />
          <span>{t.managePlaces}</span>
          {places.length > 0 && <small>{places.length}</small>}
          <Icon name="open" isSmall />
        </Link>
      </li>
    </Rows>
  );
}

function WideSettings({ part }: { part: string | undefined }) {
  const t = useTexts();
  const parts = [
    { key: 'navigation', name: t.navigation, screen: <KindSettings /> },
    { key: 'look', name: t.look, screen: <AppearanceSettings /> },
    { key: 'places', name: t.places, screen: <PlaceSettings title={t.places} /> },
    { key: 'lookups', name: t.lookups, screen: <LookupSettings /> },
    { key: 'phone', name: t.onYourPhone, screen: <PhoneSettings /> },
    { key: 'data', name: t.download, screen: <DataSettings /> },
  ];
  const open = parts.find(({ key }) => key === part) ?? parts[0];
  return (
    <div className="settings">
      <h1 className="title">{t.settings}</h1>
      <nav aria-label={t.settings}>
        {parts.map(({ key, name }) => (
          <Link key={key} to={`/settings/${key}`} isInstead aria-current={key === open?.key ? 'page' : undefined}>
            {name}
          </Link>
        ))}
        <About />
      </nav>
      <div>{open?.screen}</div>
    </div>
  );
}

function About() {
  const t = useTexts();
  const language = useLanguage();
  const about = useStore((state) => state.about);
  return (
    <p className="hint">
      {about && `${about.name} ${about.version} · `}
      <a href={documentation} target="_blank" rel="noreferrer" lang={language}>
        {t.documentation}
      </a>
    </p>
  );
}
