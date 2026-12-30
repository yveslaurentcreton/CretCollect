import { useState, type ReactNode } from 'react';
import { chooseVersion, keepEntry, removeEntry, searchAgain } from '../actions';
import { isBusy, isProblem, toLookAt } from '../adding/entries';
import { stateOf } from '../adding/EntryRow';
import { ApiError, type Doubt, type Entry, type FieldValue, type Kind, type Picture, type ProposedPicture } from '../api';
import { looksLikeBarcode, showBarcode } from '../barcode';
import { noChanges, type ItemChanges } from '../editing';
import { copyOf, detailsOf, kindOf, kinds, only, withChanges } from '../fields';
import { setMoving } from '../moving';
import { usePaper } from '../paper';
import { Count } from '../parts/Count';
import { Cover } from '../parts/Cover';
import { CoverButton } from '../parts/CoverSheet';
import { Duo } from '../parts/Duo';
import { Facts } from '../parts/Facts';
import { CopyFields, DetailFields, showValue, type ItemValues } from '../parts/Fields';
import { Form } from '../parts/Form';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { Options } from '../parts/Options';
import { Progress } from '../parts/Progress';
import { navigate } from '../router';
import { useEntry, useStore } from '../store/store';
import { useLanguage, useSummaryOf, useTexts } from '../texts';
import { SourceList } from './ItemScreen';

// What the user changed about an entry. It is remembered while the app is open, so stepping back loses nothing.
interface Draft extends ItemChanges {
  // Questions that the user answered.
  settled: Doubt[];
}

const blank: Draft = { ...noChanges, settled: [] };
const drafts = new Map<string, Draft>();

export function ReviewScreen({ id }: { id: string }) {
  const t = useTexts();
  const entry = useEntry(id);
  const isLoaded = useStore((state) => state.isLoaded);
  if (entry === undefined) {
    return isLoaded ? (
      <div className="empty">
        <p>{t.gone}</p>
        <Link to="/add" className="main">
          {t.add}
        </Link>
      </div>
    ) : null;
  }

  return <Review key={id} entry={entry} />;
}

function Review({ entry }: { entry: Entry }) {
  const t = useTexts();
  const language = useLanguage();
  const summaryOf = useSummaryOf();
  const [draft, setDraft] = useState<Draft>(drafts.get(entry.id) ?? blank);
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  const { proposal } = entry;
  const isUnknown = proposal === null;
  const [isEditing, setIsEditing] = useState(isUnknown && !isBusy(entry));
  const next = useNext(entry.id);

  const edit = (change: Partial<Draft>) => {
    const changed = { ...draft, ...change };
    drafts.set(entry.id, changed);
    setDraft(changed);
    setErrors({});
  };
  const kind = draft.kind ?? proposal?.kind ?? entry.kind ?? 'other';
  const values: ItemValues = {
    kind,
    title: draft.title ?? proposal?.title ?? (looksLikeBarcode(entry.text) ? '' : entry.text),
    barcode: draft.barcode ?? proposal?.barcode ?? entry.barcode ?? '',
    details: withChanges(proposal?.details ?? {}, draft.details),
  };
  const pictures = proposal?.pictures ?? [];
  const picture = draft.picture === undefined ? (pictures[0]?.picture ?? null) : draft.picture;
  usePaper(picture?.color, 'pale');
  const open = (proposal?.doubts ?? []).filter((doubt) => !draft.settled.includes(doubt));
  const settle = (doubt: Doubt) => [...new Set([...draft.settled, doubt])];
  const chooseCover = (chosen: Picture | null) => edit({ picture: chosen, settled: settle('cover') });
  const code = entry.barcode === null ? entry.text : showBarcode(entry.barcode);

  // What was filled in about the product belongs to the old answer; what was filled in about the copy stays.
  const ask = (again: () => Promise<void>) => {
    edit({ ...blank, copy: draft.copy });
    setIsEditing(false);
    void again();
  };

  const goOn = () => {
    if (next === undefined) {
      navigate('/add', { replace: true });
    } else {
      setMoving(next.id);
      navigate(`/add/${next.id}`, { replace: true });
    }
  };

  const keep = async () => {
    const { kind: chosenKind, barcode } = draft;
    const kept = keepEntry(entry, {
      title: values.title,
      details: only(detailsOf(kind), draft.details),
      copy: only(copyOf(kind), draft.copy),
      ...(chosenKind && { kind: chosenKind }),
      ...(barcode !== undefined && { barcode }),
      ...(draft.picture !== undefined && { pictureId: draft.picture?.id ?? '' }),
    });
    goOn();
    const result = await kept;
    if (result instanceof ApiError) {
      setErrors(result.fields);
      navigate(`/add/${entry.id}`, { replace: true });
    } else {
      drafts.delete(entry.id);
    }
  };

  const doubtful = proposal?.disagreements.filter(({ isDoubt }) => isDoubt) ?? [];
  const about = summaryOf(values) || (isUnknown && entry.kind === null ? '' : kindOf(kind).name[language]);
  const label = (
    <p className="label">
      {about && <span>{about}</span>}
      {next && <span>{t.toCheck(next.left)}</span>}
    </p>
  );
  return (
    <Form
      above="/add"
      name={t.add}
      title={values.title || code}
      cover={isUnknown && picture === null && isBusy(entry) ? <span className="cover place busy" /> : <CoverButton picture={picture} onChoose={chooseCover}>{label}</CoverButton>}
      aside={
        <button
          type="button"
          className="tool square"
          aria-label={t.remove}
          title={t.remove}
          onClick={() => {
            void removeEntry(entry);
            goOn();
          }}
        >
          <Icon name="trash" />
        </button>
      }
      wayOut={{ name: t.later, run: goOn }}
      nextStep={{ name: t.keep, run: () => void keep(), isOff: values.title === '' }}
    >
      {isBusy(entry) && (
        <section className="panel">
          <h2>
            <Progress />
            {stateOf(entry, t)}
          </h2>
          <p className="quiet-text">{t.stillLooking}</p>
        </section>
      )}
      {isProblem(entry) && (
        <Question isOpen title={entry.state === 'failed' ? t.failed : t.nothingFoundFor(code)} hint={entry.error ?? t.fillIn}>
          <LookUpAs entry={entry} onAsk={(as) => ask(() => searchAgain(entry, as))} />
        </Question>
      )}
      {pictures.length > 1 && <CoverChoice pictures={pictures} chosen={picture?.id ?? null} isOpen={open.includes('cover')} onChoose={chooseCover} />}
      {open.includes('source') && (
        <Question isOpen title={t.isThisIt} hint={t.isThisItHint}>
          <div className="ways">
            <button type="button" className="tool" onClick={() => edit({ settled: settle('source') })}>
              <Icon name="check" isSmall />
              {t.yes}
            </button>
            <button type="button" className="tool" onClick={() => ask(() => searchAgain(entry, entry.kind))}>
              {t.lookAgain}
            </button>
          </div>
        </Question>
      )}
      {proposal && proposal.versions.length > 1 && !isBusy(entry) && (
        <Question isOpen={open.includes('version')} title={t.whichVersion} hint={t.whichVersionHint}>
          <Options
            label={t.whichVersion}
            options={proposal.versions.map(({ query, name, code: printed }) => ({ value: query, name, note: printed && <span className="digits">{printed}</span> }))}
            value={open.includes('version') ? null : (proposal.versions.find(({ isCurrent }) => isCurrent)?.query ?? null)}
            onPick={(query) => (proposal.versions.find((version) => version.query === query)?.isCurrent ? edit({ settled: settle('version') }) : ask(() => chooseVersion(entry, query)))}
          />
        </Question>
      )}
      {doubtful.length > 0 && (
        <Question isOpen={open.includes('details')} title={t.disagree}>
          {doubtful.map((disagreement) => {
            const field = detailsOf(kind).find(({ key }) => key === disagreement.field);
            return field === undefined ? null : (
              <div key={field.key} className="field long">
                <span className="label">{field.name[language]}</span>
                <Options
                  label={field.name[language]}
                  options={disagreement.options.map(({ value, pages }) => ({ value: String(value), name: showValue(field, value, language), note: t.pages(pages) }))}
                  value={open.includes('details') && draft.details[field.key] === undefined ? null : String(values.details[field.key] ?? '')}
                  onPick={(value) => edit({ details: { ...draft.details, [field.key]: value as FieldValue }, settled: settle('details') })}
                />
              </div>
            );
          })}
        </Question>
      )}
      <section className="panel">
        <h2>{t.myCopy}</h2>
        <CopyFields kind={kind} values={withChanges(entry.copy, draft.copy)} onChange={(copy) => edit({ copy: { ...draft.copy, ...copy } })} errors={errors} />
      </section>
      {(!isUnknown || isEditing) && (
        <section className="panel">
          <header>
            <h2>{t.details}</h2>
            {!isEditing && (
              <button type="button" className="tool" onClick={() => setIsEditing(true)}>
                <Icon name="pencil" />
                {t.edit}
              </button>
            )}
          </header>
          {isEditing ? (
            <DetailFields values={values} onChange={({ details, ...rest }) => edit({ ...rest, details: { ...draft.details, ...details } })} disagreements={proposal?.disagreements ?? []} errors={errors} />
          ) : (
            <Facts fields={detailsOf(kind)} values={values.details} barcode={values.barcode} />
          )}
        </section>
      )}
      {proposal && <SourceList sources={proposal.sources} />}
      {proposal && !isBusy(entry) && (
        <section className="panel">
          <h2>{t.lookAgain}</h2>
          <LookUpAs entry={entry} onAsk={(as) => ask(() => searchAgain(entry, as))} />
        </section>
      )}
    </Form>
  );
}

// The next one to look at, and how many there are.
function useNext(id: string): (Entry & { left: number }) | undefined {
  const others = toLookAt(useStore((state) => state.entries)).filter((entry) => entry.id !== id);
  return others[0] && { ...others[0], left: others.length };
}

// Edged with gold for as long as it has no answer.
function Question({ isOpen, title, hint, children }: { isOpen: boolean; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={isOpen ? 'panel asks' : 'panel'}>
      <h2>{title}</h2>
      {hint && <p className="quiet-text">{hint}</p>}
      {children}
    </section>
  );
}

function LookUpAs({ entry, onAsk }: { entry: Entry; onAsk: (kind: Kind | null) => void }) {
  const t = useTexts();
  const language = useLanguage();
  return (
    <div className="ways" role="group" aria-label={t.lookUpAs}>
      {kinds
        .filter(({ key }) => key !== 'other')
        .map(({ key, name }) => (
          <button key={key} type="button" className="tool" onClick={() => onAsk(key)}>
            <Duo of={key} />
            {name[language]}
          </button>
        ))}
      <button type="button" className="tool" onClick={() => onAsk(null)}>
        <Duo of="all" />
        {entry.kind === null ? t.lookAgain : t.anything}
      </button>
    </div>
  );
}

interface CoverChoiceProps {
  pictures: ProposedPicture[];
  chosen: string | null;
  isOpen: boolean;
  onChoose: (picture: Picture) => void;
}

function CoverChoice({ pictures, chosen, isOpen, onChoose }: CoverChoiceProps) {
  const t = useTexts();
  const shown = pictures.find(({ picture }) => picture.id === chosen);
  return (
    <section className={isOpen ? 'panel asks' : 'panel'}>
      <h2>
        {isOpen ? (
          t.whichCover
        ) : (
          <>
            {t.covers}
            <Count value={pictures.length} />
          </>
        )}
      </h2>
      <div className="cover-row" role="group" aria-label={t.covers}>
        {pictures.map(({ picture, match, seen }, index) => {
          const isChosen = picture.id === chosen && !isOpen;
          return (
            <button key={picture.id} type="button" aria-pressed={isChosen} aria-label={[index + 1, match && t.coverMatch[match], seen].filter(Boolean).join(', ')} onClick={() => onChoose(picture)}>
              <Cover picture={picture} title="" size="s" />
              <i className="tick">{isChosen && <Icon name="check" isSmall />}</i>
            </button>
          );
        })}
      </div>
      {shown?.match && shown.match !== 'same' && <p className="quiet-text">{t.coverMatch[shown.match]}</p>}
    </section>
  );
}
