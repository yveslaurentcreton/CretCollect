import { lazy, Suspense, useEffect } from 'react';
import { enterCode, findKnown } from './actions';
import { showBarcode, readBarcode } from './barcode';
import { Icon, type IconName } from './parts/Icon';
import { Link } from './parts/Link';
import { Mark } from './parts/Mark';
import { ToastBar } from './parts/ToastBar';
import { preferences, usePreferences } from './preferences';
import { partOf, usePath } from './router';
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
const AddScreen = lazy(() => import('./screens/AddScreen').then(({ AddScreen: component }) => ({ default: component })));

export function App() {
  const path = usePath();
  const { theme } = usePreferences();
  const language = useLanguage();
  const section = partOf(path, 0) ?? '';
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
  }, [theme]);
  useHandScanner();

  const isScanning = section === 'scan';
  return (
    <div className="app" data-section={section || 'collection'}>
      {!isScanning && <Navigation section={section} />}
      <main>
        <OfflineNotice />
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
      return isEditing ? <EditScreen key={id} id={id ?? ''} /> : <ItemScreen key={id} id={id ?? ''} />;
    case 'queue':
      return id === undefined ? <QueueScreen /> : <ReviewScreen id={id} />;
    case 'scan':
      return <ScanScreen />;
    case 'add':
      return <AddScreen />;
    case 'settings':
      return <SettingsScreen />;
    default:
      return (
        <div className="empty">
          <p>{t.notFoundPage}</p>
          <Link to="/" className="button">
            {t.collection}
          </Link>
        </div>
      );
  }
}

function Navigation({ section }: { section: string }) {
  const t = useTexts();
  const waiting = useStore((state) => state.entries.length + state.outbox.length);
  const needsYou = useStore((state) => state.entries.some(({ state: entry }) => entry === 'check' || entry === 'notFound' || entry === 'failed'));
  const link = (to: string, name: string, icon: IconName, isCurrent: boolean) => (
    <Link to={to} aria-current={isCurrent ? 'page' : undefined}>
      <Icon name={icon} />
      <span>{name}</span>
    </Link>
  );
  return (
    <nav className="tabs">
      <strong className="brand">
        <Mark />
        CretCollect
      </strong>
      {link('/', t.collection, 'collection', section === '' || section === 'items')}
      <Link to="/scan" className="scan-tab" onLeave={prepareSound}>
        <Icon name="scan" />
        <span>{t.scan}</span>
      </Link>
      <Link to="/queue" aria-current={section === 'queue' ? 'page' : undefined}>
        <span className="with-badge">
          <Icon name="queue" />
          {waiting > 0 && (
            <span className="badge" data-asks={needsYou || undefined}>
              {waiting}
            </span>
          )}
        </span>
        <span>{t.queue}</span>
      </Link>
      <span className="only-wide">{link('/settings', t.settings, 'settings', section === 'settings')}</span>
    </nav>
  );
}

function OfflineNotice() {
  const t = useTexts();
  const isOnline = useStore((state) => state.isOnline);
  return isOnline ? null : (
    <p className="offline" role="status">
      <Icon name="offline" />
      {t.offline}
    </p>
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
