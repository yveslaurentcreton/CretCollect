import { useState, type ReactNode } from 'react';
import { keepReady, resumeQueue } from '../actions';
import { Icon } from '../parts/Icon';
import { Progress } from '../parts/Progress';
import { Rows } from '../parts/Rows';
import { useStore } from '../store/store';
import { useTexts } from '../texts';
import { groupsOf } from './entries';
import { CodeRow, EntryRow } from './EntryRow';

// Whoever scans a whole shelf sees the last ones, and what needs them stays near.
const mostBusy = 3;

// The queue, by what has to happen.
export function Waiting() {
  const t = useTexts();
  const entries = useStore((state) => state.entries);
  const outbox = useStore((state) => state.outbox);
  const looksUp = useStore((state) => state.about?.looksUp ?? true);
  const [hasAll, setHasAll] = useState(false);
  const { busy, check, problem, ready } = groupsOf(entries);
  const underWay = [...outbox.toReversed().map((code) => <CodeRow key={code.id} code={code} />), ...busy.map((entry) => <EntryRow key={entry.id} entry={entry} />)];
  const shown = hasAll ? underWay : underWay.slice(0, mostBusy);
  return (
    <div className="waiting">
      {looksUp ? <PauseNotice /> : <Notice text={t.notLookingUp} />}
      {entries.length + outbox.length === 0 && (
        <section className="panel nothing-waits">
          <Progress isDone />
          <h2>{t.queueEmptyTitle}</h2>
          <p className="quiet-text">{t.queueEmptyText}</p>
        </section>
      )}
      {underWay.length > 0 && (
        <Rows title={t.groups.busy} count={underWay.length}>
          {shown}
          {shown.length < underWay.length && (
            <li>
              <button type="button" className="plain" onClick={() => setHasAll(true)}>
                {t.showAll(underWay.length)}
              </button>
            </li>
          )}
        </Rows>
      )}
      {check.length > 0 && (
        <Rows title={t.groups.check} count={check.length}>
          {check.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </Rows>
      )}
      {problem.length > 0 && (
        <Rows title={t.groups.problem} count={problem.length}>
          {problem.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </Rows>
      )}
      {ready.length > 0 && (
        <Rows
          title={t.groups.ready}
          count={ready.length}
          action={
            <button type="button" className="main slim" onClick={() => void keepReady(ready)}>
              {t.keepReady(ready.length)}
            </button>
          }
        >
          {ready.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </Rows>
      )}
    </div>
  );
}

function PauseNotice() {
  const t = useTexts();
  const pause = useStore((state) => state.pause);
  return pause === null ? null : (
    <Notice text={t.pauses[pause.reason]}>
      <button type="button" className="tool" onClick={() => void resumeQueue()}>
        {t.tryNow}
      </button>
    </Notice>
  );
}

function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="panel notice">
      <Icon name="notice" />
      <p>{text}</p>
      {children}
    </div>
  );
}
