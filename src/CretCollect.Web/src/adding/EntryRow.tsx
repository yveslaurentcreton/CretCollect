import { keepEntry, removeEntry } from '../actions';
import type { Code, Entry } from '../api';
import { showBarcode } from '../barcode';
import { kindOf } from '../fields';
import { setMoving, useIsMoving } from '../moving';
import { Cover } from '../parts/Cover';
import { anyFrame } from '../parts/fit';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Progress } from '../parts/Progress';
import { useLanguage, useSummaryOf, useTexts } from '../texts';
import { isBusy, isProblem } from './entries';

export function EntryRow({ entry }: { entry: Entry }) {
  const t = useTexts();
  const language = useLanguage();
  const summaryOf = useSummaryOf();
  const isMoving = useIsMoving(entry.id);
  const { proposal, state } = entry;
  const code = entry.barcode === null ? entry.text : showBarcode(entry.barcode);
  const title = proposal?.title ?? code;
  const picture = proposal?.pictures[0]?.picture;
  const summary = proposal ? summaryOf(proposal) : entry.kind ? kindOf(entry.kind).name[language] : '';
  return (
    <li className="row" data-state={state}>
      <Link to={`/add/${entry.id}`} onLeave={() => setMoving(entry.id)}>
        {picture ? <Cover picture={picture} title="" size="s" frame={anyFrame} isMoving={isMoving} /> : <span className={isBusy(entry) ? 'cover place busy' : 'cover place'} />}
        <span className="caption">
          <strong className={proposal ? undefined : 'digits'}>{title}</strong>
          {(summary || state === 'ready') && (
            <small>
              {state === 'ready' && <Progress isDone />}
              {summary}
            </small>
          )}
          {state === 'check' ? (
            <mark>{stateOf(entry, t)}</mark>
          ) : (
            stateOf(entry, t) && (
              <small className="state">
                {isBusy(entry) && <Progress />}
                {stateOf(entry, t)}
              </small>
            )
          )}
        </span>
        {state === 'check' && (
          <span className="tool square" aria-hidden="true">
            <Icon name="open" />
          </span>
        )}
      </Link>
      {state === 'ready' && (
        <button type="button" className="tool square" aria-label={`${t.keep}: ${title}`} title={t.keep} onClick={() => void keepEntry(entry, {})}>
          <Icon name="plus" />
        </button>
      )}
      {(isProblem(entry) || state === 'waiting') && (
        <button type="button" className="tool square" aria-label={`${t.remove}: ${code}`} title={t.remove} onClick={() => void removeEntry(entry)}>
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

// What the service does not have yet.
export function CodeRow({ code }: { code: Code }) {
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
