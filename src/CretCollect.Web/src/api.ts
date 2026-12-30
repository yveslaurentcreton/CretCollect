// The API of the service, and what it answers.

export type Kind = 'game' | 'film' | 'music' | 'book' | 'other';
export type FieldValue = string | number | string[];
export type FieldValues = Readonly<Record<string, FieldValue>>;

export interface Picture {
  id: string;
  width: number;
  height: number;
  // The one that tells the cover apart, and the one at its left side, where the spine begins.
  color: string;
  edge: string;
}

export interface Item {
  id: string;
  kind: Kind;
  title: string;
  barcode: string | null;
  picture: Picture | null;
  details: FieldValues;
  copy: FieldValues;
  addedAt: string;
  changedAt: string;
}

export interface Source {
  title: string;
  url: string;
}

export type QueueState = 'waiting' | 'searching' | 'ready' | 'check' | 'notFound' | 'failed' | 'kept' | 'removed';
export type Doubt = 'version' | 'details' | 'cover' | 'source';

export interface ProposedPicture {
  picture: Picture;
  match: 'same' | 'unclear' | 'different' | null;
  seen: string | null;
}

export interface ProposedVersion {
  name: string;
  code: string | null;
  query: string;
  isCurrent: boolean;
}

export interface Disagreement {
  field: string;
  isDoubt: boolean;
  options: { value: FieldValue; pages: number }[];
}

export interface Proposal {
  kind: Kind;
  title: string;
  barcode: string | null;
  details: FieldValues;
  pictures: ProposedPicture[];
  versions: ProposedVersion[];
  disagreements: Disagreement[];
  doubts: Doubt[];
  sources: Source[];
}

export interface Entry {
  id: string;
  position: number;
  text: string;
  barcode: string | null;
  kind: Kind | null;
  copy: FieldValues;
  state: QueueState;
  step: string | null;
  error: string | null;
  proposal: Proposal | null;
  itemId: string | null;
  enteredAt: string;
  changedAt: string;
}

export interface Pause {
  reason: 'unreachable' | 'noProvider' | 'maximumReached';
  until: string;
}

export interface About {
  name: string;
  version: string;
  currency: string;
  looksUp: boolean;
}

export interface LookupService {
  isOn: boolean;
  status: { version: string; lookupsToday: number; maximumPerDay: number; hasProvider: boolean } | null;
}

// A code as a device sends it. The device makes the id, so sending it again does no harm.
export interface Code {
  id: string;
  text: string;
  kind: Kind | null;
  copy: FieldValues;
}

// What a user filled in. An empty value removes it.
export interface ItemInput {
  kind?: Kind;
  title?: string;
  barcode?: string;
  pictureId?: string;
  details?: Record<string, FieldValue | null>;
  copy?: Record<string, FieldValue | null>;
}

export interface OneOfSeveral extends ItemInput {
  id: string;
}

export class ApiError extends Error {
  // By field, such as "title" or "details.platform".
  readonly fields: Readonly<Record<string, string[]>>;
  readonly status: number;

  constructor(status: number, fields: Record<string, string[]>) {
    super(`The service answered with status ${status}.`);
    this.status = status;
    this.fields = fields;
  }

  // Without an answer, or with one from something in between, it may work later.
  get isConnection(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

async function ask(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: { ...(body !== undefined && !(body instanceof Blob) && { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, {});
  }

  if (!response.ok && response.status !== 304) {
    const problem = (await response.json().catch(() => ({}))) as { errors?: Record<string, string[]> };
    throw new ApiError(response.status, problem.errors ?? {});
  }

  return response;
}

async function read<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await ask(method, path, body);
  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(0, {});
  }
}

export const api = {
  about: () => read<About>('GET', '/api/about'),
  lookupService: () => read<LookupService>('GET', '/api/lookup-service'),

  // Null when the collection is still the known version.
  items: async (version: string | null): Promise<{ version: string; items: Item[] } | null> => {
    const response = await ask('GET', '/api/items', undefined, version === null ? {} : { 'If-None-Match': `"${version}"` });
    return response.status === 304 ? null : ((await response.json()) as { version: string; items: Item[] });
  },
  addItem: (input: ItemInput) => read<Item>('POST', '/api/items', input),
  changeItem: (id: string, input: ItemInput) => read<Item>('PATCH', `/api/items/${id}`, input),
  changeItems: (items: OneOfSeveral[]) => read<Item[]>('PATCH', '/api/items', { items }),
  deleteItem: async (id: string) => void (await ask('DELETE', `/api/items/${id}`)),
  sources: (id: string) => read<Source[]>('GET', `/api/items/${id}/sources`),
  addPicture: (picture: Blob) => read<Picture>('POST', '/api/pictures', picture),

  // Each of these gives the list as it is afterwards.
  places: () => read<string[]>('GET', '/api/places'),
  addPlace: (name: string) => read<string[]>('POST', '/api/places', { name }),
  replacePlace: (name: string, by: string | null) => read<string[]>('POST', '/api/places/replace', { name, by }),

  queue: () => read<{ pause: Pause | null; entries: Entry[] }>('GET', '/api/queue'),
  enter: (codes: Code[]) => read<Entry[]>('POST', '/api/queue', { codes }),
  resume: async () => void (await ask('POST', '/api/queue/resume')),
  chooseVersion: (id: string, query: string) => read<Entry>('POST', `/api/queue/${id}/version`, { query }),
  searchAgain: (id: string, kind: Kind | null) => read<Entry>('POST', `/api/queue/${id}/again`, { kind }),
  keep: (id: string, input: ItemInput) => read<Item>('POST', `/api/queue/${id}/keep`, input),
  keepReady: (ids: string[]) => read<Item[]>('POST', '/api/queue/keep', { ids }),
  removeEntry: (id: string) => read<Entry>('DELETE', `/api/queue/${id}`),
  restoreEntry: (id: string) => read<Entry>('POST', `/api/queue/${id}/restore`),
};

export type PictureSize = 's' | 'l';

export const pictureUrl = (picture: Picture, size: PictureSize) => `/api/pictures/${picture.id}-${size}.webp`;
