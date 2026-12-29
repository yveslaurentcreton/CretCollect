import type { ReactNode } from 'react';
import { keepEntry, keepReady, removeEntry, resumeQueue } from '../actions';
import type { Code, Entry } from '../api';
import { showBarcode } from '../barcode';
import { kindOf } from '../fields';
import { setMoving, useIsMoving } from '../moving';
import { Count } from '../parts/Count';
import { Cover } from '../parts/Cover';
import { anyFrame } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { useStore } from '../store/store';
import { useLanguage, useSummaryOf, useTexts } from '../texts';

export const isBusy = ({ state }: Entry) => state === 'waiting' || state === 'searching';
export const isProblem = ({ state }: Entry) => state === 'notFound' || state === 'failed';

export function QueueScreen() {
  const t = useTexts();
  const entries = useStore((state) => state.entries);
  const outbox = useStore((state) => state.outbox);
  const looksUp = useStore((state) => state.about?.looksUp ?? true);
  const check = entries.filter(({ state }) => state === 'check');
  const ready = entries.filter(({ state }) => state === 'ready');
  const problems = entries.filter(isProblem);
  const busy = entries.filter(isBusy);
  if (entries.length + outbox.length === 0) {
    return (
      <div className="empty">
        <h1>{t.queueEmptyTitle}</h1>
        <p>{t.queueEmptyText}</p>
        <Link to="/scan" className="main">
          {t.scan}
        </Link>
      </div>
    );
  }

  return (
    <div className="queue">
      <h1 className="words">
        <span>
          {t.queue}
          <Count value={entries.length + outbox.length} />
        </span>
      </h1>
      {looksUp ? <PauseNotice /> : <p className="notice">{t.notLookingUp}</p>}
      {ready.length > 0 && (
        <button type="button" className="main keep-all" onClick={() => void keepReady(ready)}>
          {t.keepReady(ready.length)}
        </button>
      )}
      <Group name={t.groups.check} count={check.length}>
        {check.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </Group>
      <Group name={t.groups.problem} count={problems.length}>
        {problems.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </Group>
      <Group name={t.groups.ready} count={ready.length}>
        {ready.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </Group>
      <Group name={t.groups.busy} count={busy.length + outbox.length}>
        {busy.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
        {outbox.map((code) => (
          <CodeRow key={code.id} code={code} />
        ))}
      </Group>
    </div>
  );
}

function PauseNotice() {
  const t = useTexts();
  const pause = useStore((state) => state.pause);
  return pause === null ? null : (
    <div className="notice">
      <p>{t.pauses[pause.reason]}</p>
      <button type="button" className="soft" onClick={() => void resumeQueue()}>
        {t.tryNow}
      </button>
    </div>
  );
}

function Group({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  return count === 0 ? null : (
    <section>
      <h2>
        {name}
        <Count value={count} />
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const t = useTexts();
  const language = useLanguage();
  const summaryOf = useSummaryOf();
  const isMoving = useIsMoving(entry.id);
  const { proposal } = entry;
  const code = entry.barcode === null ? entry.text : showBarcode(entry.barcode);
  return (
    <li className="row" data-state={entry.state}>
      <Link to={`/queue/${entry.id}`} onLeave={() => setMoving(entry.id)}>
        <EntryCover entry={entry} isMoving={isMoving} />
        <span className="caption">
          <strong className={proposal ? undefined : 'digits'}>{proposal?.title ?? code}</strong>
          <small>{proposal ? summaryOf(proposal) : entry.kind ? kindOf(entry.kind).name[language] : ''}</small>
          <small className="state">{entry.state === 'check' ? <mark>{stateOf(entry, t)}</mark> : stateOf(entry, t)}</small>
        </span>
      </Link>
      {entry.state === 'ready' && (
        <button type="button" className="symbol" aria-label={`${t.keep}: ${proposal?.title ?? code}`} onClick={() => void keepEntry(entry, {})}>
          <Icon name="check" />
        </button>
      )}
      {(isProblem(entry) || entry.state === 'waiting') && (
        <button type="button" className="symbol" aria-label={`${t.remove}: ${code}`} onClick={() => void removeEntry(entry)}>
          <Icon name="close" />
        </button>
      )}
    </li>
  );
}

// An empty place, until the cover is known.
export function EntryCover({ entry, isMoving = false }: { entry: Entry | undefined; isMoving?: boolean }) {
  const found = entry?.proposal?.pictures[0];
  return found ? <Cover picture={found.picture} title="" size="s" frame={anyFrame} isMoving={isMoving} /> : <span className={entry === undefined || isBusy(entry) ? 'cover place busy' : 'cover place'} />;
}

export function stateOf(entry: Entry, t: ReturnType<typeof useTexts>): string {
  switch (entry.state) {
    case 'waiting':
      return t.waiting;
    case 'searching':
      return `${t.steps[entry.step ?? 'identify'] ?? t.groups.busy}…`;
    case 'check':
      return entry.proposal?.doubts.map((doubt) => t.doubts[doubt]).join(' · ') ?? '';
    case 'notFound':
      return t.notFound;
    case 'failed':
      return t.failed;
    default:
      return '';
  }
}

function CodeRow({ code }: { code: Code }) {
  const t = useTexts();
  return (
    <li className="row" data-state="unsent">
      <span>
        <span className="cover place" />
        <span className="caption">
          <strong className="digits">{code.text}</strong>
          <small className="state">{t.notSent}</small>
        </span>
      </span>
    </li>
  );
}
