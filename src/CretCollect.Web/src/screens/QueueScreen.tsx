import type { ReactNode } from 'react';
import { keepEntry, keepReady, removeEntry, resumeQueue } from '../actions';
import type { Code, Entry, Kind } from '../api';
import { showBarcode } from '../barcode';
import { detailsOf, kindOf, summaryOf } from '../fields';
import { setMoving, useIsMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { anyFrame } from '../parts/fit';
import { Icon, iconOfKind } from '../parts/Icon';
import { Link } from '../parts/Link';
import { useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';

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
        <Icon name="queue" />
        <h1>{t.queueEmptyTitle}</h1>
        <p>{t.queueEmptyText}</p>
        <Link to="/scan" className="button primary">
          <Icon name="scan" />
          {t.scan}
        </Link>
      </div>
    );
  }

  return (
    <div className="queue">
      <header className="screen-top">
        <h1>{t.queue}</h1>
      </header>
      {looksUp ? <PauseNotice /> : <p className="notice">{t.notLookingUp}</p>}
      {ready.length > 0 && (
        <div className="keep-all">
          <button type="button" className="primary" onClick={() => void keepReady(ready)}>
            <Icon name="check" />
            {t.keepReady(ready.length)}
          </button>
        </div>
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
      <button type="button" onClick={() => void resumeQueue()}>
        {t.tryNow}
      </button>
    </div>
  );
}

function Group({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  return count === 0 ? null : (
    <section>
      <h2>
        {name} <small>{count}</small>
      </h2>
      <ul className="rows">{children}</ul>
    </section>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const t = useTexts();
  const language = useLanguage();
  const isMoving = useIsMoving(entry.id);
  const { proposal } = entry;
  const kind: Kind = proposal?.kind ?? entry.kind ?? 'other';
  const season = detailsOf('film').find(({ key }) => key === 'season')?.name[language] ?? '';
  const code = entry.barcode === null ? entry.text : showBarcode(entry.barcode);
  return (
    <li className="row" data-state={entry.state}>
      <Link to={`/queue/${entry.id}`} onLeave={() => setMoving(entry.id)}>
        <span className="thumb">
          {proposal?.pictures[0] ? (
            <Cover picture={proposal.pictures[0].picture} kind={kind} title="" size="s" frame={anyFrame} isMoving={isMoving} />
          ) : (
            <span className={isBusy(entry) ? 'waiting-cover busy' : 'waiting-cover'}>
              <Icon name={iconOfKind(proposal?.kind ?? entry.kind)} />
            </span>
          )}
        </span>
        <span className="caption">
          <strong className={proposal ? undefined : 'digits'}>{proposal?.title ?? code}</strong>
          <small>{proposal ? summaryOf(proposal.kind, proposal.details, season) : entry.kind ? kindOf(entry.kind).name[language] : ''}</small>
          <small className="state">{stateOf(entry, t)}</small>
        </span>
      </Link>
      {entry.state === 'ready' && (
        <button type="button" className="round keep" aria-label={`${t.keep}: ${proposal?.title ?? code}`} onClick={() => void keepEntry(entry, {})}>
          <Icon name="check" />
        </button>
      )}
      {(isProblem(entry) || entry.state === 'waiting') && (
        <button type="button" className="round" aria-label={`${t.remove}: ${code}`} onClick={() => void removeEntry(entry)}>
          <Icon name="close" />
        </button>
      )}
    </li>
  );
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
        <span className="thumb">
          <span className="waiting-cover">
            <Icon name="offline" />
          </span>
        </span>
        <span className="caption">
          <strong className="digits">{code.text}</strong>
          <small className="state">{t.notSent}</small>
        </span>
      </span>
    </li>
  );
}

