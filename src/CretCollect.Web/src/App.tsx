import { lazy, Suspense, useEffect } from 'react';
import { enterCode, findKnown } from './actions';
import { showBarcode, readBarcode } from './barcode';
import { Count } from './parts/Count';
import { Link } from './parts/Link';
import { Mark } from './parts/Mark';
import { ToastBar } from './parts/ToastBar';
import { colorBrowser } from './paper';
import { preferences, usePreferences } from './preferences';
import { choosing, partOf, usePath } from './router';
import { listenToHandScanner } from './scanner/handScanner';
import { prepareSound, signalKnown, signalNew } from './scanner/signals';
import { CollectionScreen } from './screens/CollectionScreen';
import { EditScreen } from './screens/EditScreen';
import { ItemScreen } from './screens/ItemScreen';
import { QueueScreen } from './screens/QueueScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { useStore } from './store/store';
import { useLanguage, useTexts } from './texts';
import { showToast } from './toasts';

// Fetched when they are needed. The service worker has them ready.
const ScanScreen = lazy(() => import('./screens/ScanScreen').then(({ ScanScreen: component }) => ({ default: component })));
const SettingsScreen = lazy(() => import('./screens/SettingsScreen').then(({ SettingsScreen: component }) => ({ default: component })));
const PlacesScreen = lazy(() => import('./screens/PlacesScreen').then(({ PlacesScreen: component }) => ({ default: component })));
const AddScreen = lazy(() => import('./screens/AddScreen').then(({ AddScreen: component }) => ({ default: component })));

export function App() {
  const path = usePath();
  const { theme } = usePreferences();
  const language = useLanguage();
  const section = path === choosing ? '' : (partOf(path, 0) ?? '');
  const id = partOf(path, 1);
  const isEditing = partOf(path, 2) === 'edit';

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (theme === null) {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = theme;
    }

    colorBrowser();
  }, [theme]);
  useHandScanner();

  // A phone gives the whole screen to an item and to what is filled in. A larger screen has room for the bar.
  const isFull = section === 'items' || section === 'add' || section === 'settings' || (section === 'queue' && id !== undefined);
  return (
    <div className={isFull ? 'app full' : 'app'}>
      <Bar section={section} />
      <main>
        {/* Kept as it is while another screen is open, so going back is instant and in the same place. */}
        <div hidden={section !== ''}>
          <CollectionScreen />
        </div>
        <Suspense fallback={null}>
          <Screen section={section} id={id} isEditing={isEditing} />
        </Suspense>
      </main>
      <ToastBar />
    </div>
  );
}

function Screen({ section, id, isEditing }: { section: string; id: string | undefined; isEditing: boolean }) {
  const t = useTexts();
  switch (section) {
    case '':
      return null;
    case 'items':
      return isEditing ? <EditScreen key={id} id={id ?? ''} /> : <ItemScreen id={id ?? ''} />;
    case 'queue':
      return id === undefined ? <QueueScreen /> : <ReviewScreen id={id} />;
    case 'scan':
      return <ScanScreen />;
    case 'add':
      return <AddScreen />;
    case 'settings':
      return id === 'places' ? <PlacesScreen /> : <SettingsScreen />;
    default:
      return (
        <div className="empty">
          <p>{t.notFoundPage}</p>
          <Link to="/" className="main">
            {t.collection}
          </Link>
        </div>
      );
  }
}

function Bar({ section }: { section: string }) {
  const t = useTexts();
  const waiting = useStore((state) => state.entries.length + state.outbox.length);
  const isOnline = useStore((state) => state.isOnline);
  const needsYou = useStore((state) => state.entries.some(({ state: entry }) => entry === 'check' || entry === 'notFound' || entry === 'failed'));
  const isHere = (name: string) => (section === name ? 'page' : undefined);
  return (
    <nav className="bar">
      <Mark />
      <Link to="/" aria-current={isHere('') ?? isHere('items')}>
        {t.collection}
      </Link>
      <Link to="/scan" className="main" aria-current={isHere('scan')} onLeave={prepareSound}>
        {t.scan}
      </Link>
      <Link to="/queue" aria-current={isHere('queue')} data-asks={needsYou || undefined}>
        {t.queue}
        {waiting > 0 && <Count value={waiting} />}
      </Link>
      <Link to="/settings" className="only-wide" aria-current={isHere('settings')}>
        {t.settings}
      </Link>
      {!isOnline && (
        <p className="offline" role="status">
          {t.offline}
        </p>
      )}
    </nav>
  );
}

// Works on every screen except the scan screen, which has a box and a camera of its own.
function useHandScanner(): void {
  const t = useTexts();
  useEffect(
    () =>
      listenToHandScanner((text) => {
        const barcode = readBarcode(text);
        const { item, queuedId } = findKnown(text);
        if (barcode === null) {
          showToast({ text: t.wrongBarcode, isProblem: true });
        } else if (item || queuedId) {
          signalKnown();
          showToast({ text: item ? `${item.title}: ${t.alreadyOwned}` : t.alreadyQueued, action: { name: t.addAnother, run: () => void enterCode(text, preferences().scanKind) } });
        } else {
          enterCode(text, preferences().scanKind);
          signalNew();
          showToast({ text: `${showBarcode(barcode)}: ${t.addedToQueue}` });
        }
      }),
    [t],
  );
}
