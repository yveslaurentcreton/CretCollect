import { useState, type CSSProperties } from 'react';
import { chooseVersion, keepEntry, removeEntry, searchAgain } from '../actions';
import { ApiError, type Doubt, type Entry, type FieldValue, type Kind, type ProposedPicture } from '../api';
import { looksLikeBarcode, showBarcode } from '../barcode';
import { detailsOf, kindOf, kinds, summaryOf } from '../fields';
import { setMoving } from '../moving';
import { Chips } from '../parts/Chips';
import { Cover } from '../parts/Cover';
import { CoverSheet } from '../parts/CoverSheet';
import { CopyFields, DetailFields, DetailList, showValue, type Changes, type ItemValues } from '../parts/Fields';
import { Icon } from '../parts/Icon';
import { Link } from '../parts/Link';
import { goBack, navigate } from '../router';
import { useEntry, useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';
import { SourceList, withChanges } from './ItemScreen';
import { isBusy, isProblem, stateOf } from './QueueScreen';

// What the user changed about an entry. It is remembered while the app is open, so stepping back loses nothing.
interface Draft {
  kind?: Kind;
  title?: string;
  barcode?: string;
  pictureId?: string;
  details: Changes;
  copy: Changes;
  // Questions that the user answered.
  settled: Doubt[];
}

const blank: Draft = { details: {}, copy: {}, settled: [] };
const drafts = new Map<string, Draft>();

export function ReviewScreen({ id }: { id: string }) {
  const t = useTexts();
  const entry = useEntry(id);
  const isLoaded = useStore((state) => state.isLoaded);
  if (entry === undefined) {
    return isLoaded ? (
      <div className="empty">
        <p>{t.gone}</p>
        <Link to="/queue" className="button">
          {t.queue}
        </Link>
      </div>
    ) : null;
  }

  return <Review key={id} entry={entry} />;
}

function Review({ entry }: { entry: Entry }) {
  const t = useTexts();
  const language = useLanguage();
  const [draft, setDraft] = useState<Draft>(drafts.get(entry.id) ?? blank);
  const [errors, setErrors] = useState<Readonly<Record<string, string[]>>>({});
  const [isChoosingCover, setIsChoosingCover] = useState(false);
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
  const picture = pictures.find((proposed) => proposed.picture.id === draft.pictureId)?.picture ?? (draft.pictureId === undefined ? (pictures[0]?.picture ?? null) : ownPicture(draft.pictureId));
  const open = (proposal?.doubts ?? []).filter((doubt) => !draft.settled.includes(doubt));
  const settle = (doubt: Doubt) => [...new Set([...draft.settled, doubt])];
  const season = detailsOf('film').find(({ key }) => key === 'season')?.name[language] ?? '';

  // What was filled in about the product belongs to the old answer; what was filled in about the copy stays.
  const ask = (again: () => Promise<void>) => {
    edit({ ...blank, copy: draft.copy });
    setIsEditing(false);
    void again();
  };

  const goOn = () => {
    if (next === undefined) {
      navigate('/queue', { replace: true, kind: 'back' });
    } else {
      setMoving(next.id);
      navigate(`/queue/${next.id}`, { replace: true, kind: 'forward' });
    }
  };

  const keep = async () => {
    const { kind: chosenKind, barcode, pictureId, details, copy } = draft;
    const kept = keepEntry(entry, {
      title: values.title,
      details,
      copy,
      ...(chosenKind && { kind: chosenKind }),
      ...(barcode !== undefined && { barcode }),
      ...(pictureId !== undefined && { pictureId }),
    });
    goOn();
    const result = await kept;
    if (result instanceof ApiError) {
      setErrors(result.fields);
      navigate(`/queue/${entry.id}`, { replace: true, kind: 'back' });
    } else {
      drafts.delete(entry.id);
    }
  };

  return (
    <article className="item review" style={{ '--glow': picture?.color ?? 'transparent' } as CSSProperties}>
      <header className="screen-top over">
        <button type="button" className="round" aria-label={t.back} onClick={() => goBack('/queue')}>
          <Icon name="back" />
        </button>
        <span className="found">{next && t.toCheck(next.left)}</span>
        <button
          type="button"
          className="round"
          aria-label={t.remove}
          onClick={() => {
            void removeEntry(entry);
            goOn();
          }}
        >
          <Icon name="remove" />
        </button>
      </header>
      <div className="stage">
        <button type="button" className="cover-button" aria-label={t.changeCover} onClick={() => setIsChoosingCover(true)}>
          {isUnknown && picture === null ? (
            <span className={isBusy(entry) ? 'waiting-cover busy' : 'waiting-cover'}>
              <Icon name={isUnknown && entry.kind === null ? 'scan' : kind} />
            </span>
          ) : (
            <Cover picture={picture} kind={kind} title={values.title} size="l" alt={values.title} isMoving />
          )}
        </button>
        {pictures.length > 1 && (
          <CoverChoice
            pictures={pictures}
            chosen={picture?.id ?? null}
            isQuestion={open.includes('cover')}
            onChoose={(pictureId) => edit({ pictureId, settled: settle('cover') })}
          />
        )}
      </div>
      <div className="sheet-like">
        <div className="heading">
          <h1 className={values.title === '' ? 'digits' : undefined}>{values.title || (entry.barcode === null ? entry.text : showBarcode(entry.barcode))}</h1>
          <p className="summary">{summaryOf(kind, values.details, season) || (isUnknown && entry.kind === null ? '' : kindOf(kind).name[language])}</p>
        </div>
        {isBusy(entry) && (
          <div className="progress">
            <p>{stateOf(entry, t)}</p>
            <p className="quiet-text">{t.stillLooking}</p>
          </div>
        )}
        {isProblem(entry) && (
          <section className="question">
            <h2>{entry.state === 'failed' ? t.failed : t.nothingFoundFor(entry.barcode === null ? entry.text : showBarcode(entry.barcode))}</h2>
            <p>{entry.error ?? t.fillIn}</p>
            <LookUpAs entry={entry} onAsk={(as) => ask(() => searchAgain(entry, as))} />
          </section>
        )}
        {open.includes('source') && (
          <section className="question">
            <h2>{t.isThisIt}</h2>
            <p>{t.isThisItHint}</p>
            <div className="chips">
              <button type="button" className="chip" onClick={() => edit({ settled: settle('source') })}>
                {t.yes}
              </button>
              <button type="button" className="chip" onClick={() => ask(() => searchAgain(entry, entry.kind))}>
                {t.lookAgain}
              </button>
            </div>
          </section>
        )}
        {proposal && proposal.versions.length > 1 && !isBusy(entry) && (
          <section className={open.includes('version') ? 'question' : 'part'}>
            <h2>{t.whichVersion}</h2>
            <p>{t.whichVersionHint}</p>
            <ul className="versions">
              {proposal.versions.map((version) => (
                <li key={version.query}>
                  <button
                    type="button"
                    aria-pressed={version.isCurrent && !open.includes('version')}
                    onClick={() => (version.isCurrent ? edit({ settled: settle('version') }) : ask(() => chooseVersion(entry, version.query)))}
                  >
                    <strong>{version.name}</strong>
                    {version.code && <span className="digits">{version.code}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {proposal && proposal.disagreements.some(({ isDoubt }) => isDoubt) && (
          <section className={open.includes('details') ? 'question' : 'part'}>
            <h2>{t.disagree}</h2>
            {proposal.disagreements
              .filter(({ isDoubt }) => isDoubt)
              .map((disagreement) => {
                const field = detailsOf(kind).find(({ key }) => key === disagreement.field);
                return field === undefined ? null : (
                  <div key={field.key} className="field">
                    <span className="label">{field.name[language]}</span>
                    <Chips
                      label={field.name[language]}
                      options={disagreement.options.map(({ value, pages }) => ({
                        value: String(value),
                        name: (
                          <>
                            {showValue(field, value, language)} <small>{t.pages(pages)}</small>
                          </>
                        ),
                      }))}
                      value={open.includes('details') && draft.details[field.key] === undefined ? null : String(values.details[field.key] ?? '')}
                      onChange={(value) => edit({ details: { ...draft.details, [field.key]: value as FieldValue }, settled: settle('details') })}
                    />
                  </div>
                );
              })}
          </section>
        )}
        <section className="part">
          <h2>{t.myCopy}</h2>
          <CopyFields kind={kind} values={withChanges(entry.copy, draft.copy)} onChange={(copy) => edit({ copy: { ...draft.copy, ...copy } })} errors={errors} />
        </section>
        {(!isUnknown || isEditing) && (
          <section className="part">
            <header>
              <h2>{t.details}</h2>
              {!isEditing && (
                <button type="button" className="quiet" onClick={() => setIsEditing(true)}>
                  <Icon name="edit" />
                  {t.edit}
                </button>
              )}
            </header>
            {isEditing ? (
              <DetailFields
                values={values}
                onChange={({ details, ...rest }) => edit({ ...rest, details: { ...draft.details, ...details } })}
                disagreements={proposal?.disagreements ?? []}
                errors={errors}
              />
            ) : (
              <DetailList kind={kind} details={values.details} barcode={values.barcode || null} />
            )}
          </section>
        )}
        {proposal && <SourceList sources={proposal.sources} />}
        {proposal && !isBusy(entry) && (
          <section className="part">
            <h2>{t.lookAgain}</h2>
            <LookUpAs entry={entry} onAsk={(as) => ask(() => searchAgain(entry, as))} />
          </section>
        )}
      </div>
      <footer className="bottom-actions">
        <button type="button" onClick={goOn}>
          {t.later}
        </button>
        <button type="button" className="primary" disabled={values.title === ''} onClick={() => void keep()}>
          <Icon name="check" />
          {t.keep}
        </button>
      </footer>
      {isChoosingCover && <CoverSheet hasPicture={picture !== null} onChoose={(pictureId) => edit({ pictureId, settled: settle('cover') })} onClose={() => setIsChoosingCover(false)} />}
    </article>
  );
}

// A photo that was just taken: its size is not known here, and not needed.
const ownPicture = (id: string) => (id === '' ? null : { id, width: 3, height: 4, color: '#808080' });

// The next one to look at: first what needs a choice, then what was not found.
function useNext(id: string): (Entry & { left: number }) | undefined {
  const entries = useStore((state) => state.entries);
  const others = [...entries.filter(({ state }) => state === 'check'), ...entries.filter(isProblem)].filter((entry) => entry.id !== id);
  return others[0] && { ...others[0], left: others.length };
}

function LookUpAs({ entry, onAsk }: { entry: Entry; onAsk: (kind: Kind | null) => void }) {
  const t = useTexts();
  const language = useLanguage();
  return (
    <div className="chips" role="group" aria-label={t.lookUpAs}>
      {kinds
        .filter(({ key }) => key !== 'other')
        .map(({ key, name }) => (
          <button key={key} type="button" className="chip" onClick={() => onAsk(key)}>
            <Icon name={key} />
            {name[language]}
          </button>
        ))}
      <button type="button" className="chip" onClick={() => onAsk(null)}>
        <Icon name="again" />
        {entry.kind === null ? t.lookAgain : t.anything}
      </button>
    </div>
  );
}

interface CoverChoiceProps {
  pictures: ProposedPicture[];
  chosen: string | null;
  isQuestion: boolean;
  onChoose: (pictureId: string) => void;
}

function CoverChoice({ pictures, chosen, isQuestion, onChoose }: CoverChoiceProps) {
  const t = useTexts();
  const shown = pictures.find(({ picture }) => picture.id === chosen);
  return (
    <div className={isQuestion ? 'cover-choice asks' : 'cover-choice'}>
      {isQuestion && <h2>{t.whichCover}</h2>}
      <div className="cover-row" role="group" aria-label={t.covers}>
        {pictures.map(({ picture, match, seen }, index) => (
          <button key={picture.id} type="button" aria-pressed={picture.id === chosen && !isQuestion} aria-label={[index + 1, match && t.coverMatch[match], seen].filter(Boolean).join(', ')} onClick={() => onChoose(picture.id)}>
            <Cover picture={picture} kind="other" title="" size="s" />
          </button>
        ))}
      </div>
      {shown?.match && shown.match !== 'same' && <p className="quiet-text">{t.coverMatch[shown.match]}</p>}
    </div>
  );
}
