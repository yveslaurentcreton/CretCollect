import { lazy, Suspense, useEffect } from 'react';
import { enterScan } from './adding/scan';
import { showBarcode, readBarcode } from './barcode';
import { Bar, Gear } from './parts/Bar';
import { Link } from './parts/Link';
import { ToastBar } from './parts/ToastBar';
import { colorBrowser } from './paper';
import { usePreferences } from './preferences';
import { choosing, isAt, partOf, usePath } from './router';
import { listenToHandScanner } from './scanner/handScanner';
import { useIsWide } from './screen';
import { CollectionScreen } from './screens/CollectionScreen';
import { EditScreen } from './screens/EditScreen';
import { ItemScreen } from './screens/ItemScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { useStore } from './store/store';
import { useLanguage, useTexts } from './texts';
import { showToast } from './toasts';

// Fetched when they are needed. The service worker has them ready.
const AddScreen = lazy(() => import('./screens/AddScreen').then(({ AddScreen: component }) => ({ default: component })));
const ByHandScreen = lazy(() => import('./screens/ByHandScreen').then(({ ByHandScreen: component }) => ({ default: component })));
const SettingsScreen = lazy(() => import('./screens/SettingsScreen').then(({ SettingsScreen: component }) => ({ default: component })));

export function App() {
  const path = usePath();
  const { theme } = usePreferences();
  const language = useLanguage();
  const isWide = useIsWide();
  const isOnline = useStore((state) => state.isOnline);
  const t = useTexts();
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

  // One thing, to look at or to fill in, has the whole screen.
  const isFull = section === 'items' || (section === 'add' && id !== undefined);
  return (
    <div className={isFull ? 'app full' : 'app'}>
      {!isOnline && (
        <p className="offline" role="status">
          {t.offline}
        </p>
      )}
      <main>
        {/* Kept as it is while another screen is open, so going back is instant and in the same place. */}
        <div hidden={section !== ''}>
          <CollectionScreen />
        </div>
        <Suspense fallback={null}>
          <Screen section={section} id={id} isEditing={isEditing} />
        </Suspense>
      </main>
      {!isFull && <Bar section={section} />}
      {!isFull && isWide && <Gear isHere={section === 'settings'} />}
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
    case 'add':
      return id === undefined ? <AddScreen /> : id === 'new' ? <ByHandScreen /> : <ReviewScreen id={id} />;
    case 'settings':
      return <SettingsScreen part={id} />;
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

// Works on every screen, without a box to click in first.
function useHandScanner(): void {
  const t = useTexts();
  useEffect(
    () =>
      listenToHandScanner((text) => {
        const barcode = readBarcode(text);
        if (barcode === null) {
          showToast({ text: t.wrongBarcode, isProblem: true });
        } else if (enterScan(text) === 'new' && !isAt('/add')) {
          showToast({ text: `${showBarcode(barcode)}: ${t.addedToQueue}` });
        }
      }),
    [t],
  );
}
