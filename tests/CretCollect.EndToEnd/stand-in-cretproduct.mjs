// Stands in for CretProduct: answers like it, about the things of sample/catalogue.mjs, without asking any AI.
//
//   node tests/CretCollect.EndToEnd/stand-in-cretproduct.mjs
//
// PORT (18200), HOST (127.0.0.1) and DELAY (how long a lookup takes, 2500 milliseconds) can be set. A test changes how
// it behaves with POST /control: { "mode": "normal" | "away" | "maximumReached" | "noProvider", "delay": 100 }.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { catalogue } from './sample/catalogue.mjs';

const port = Number(process.env.PORT ?? 18200);
const settings = { mode: 'normal', delay: Number(process.env.DELAY ?? 2500) };
const lookups = new Map();
const steps = ['identify', 'check', 'cover'];
let used = 12;

const sources = [
  { id: 1, url: 'https://northwind.example/', title: 'Northwind Shop', kind: 'shop', code: 'seen' },
  { id: 2, url: 'https://collectors.example/', title: 'The Collectors Index | Everything about every edition, version, region and barcode of games, films, albums and books', kind: 'database', code: 'seen' },
  { id: 3, url: 'https://archive.example/', title: 'Fabrikam Archive', kind: 'database', code: 'reported' },
];

const same = (left, right) => left.toLowerCase() === right.toLowerCase();
const versionFor = (entry, query) => entry.versions?.find(({ code }) => same(code, query));
const findEntry = (query) => catalogue.find((entry) => entry.barcode === query || same(entry.title, query) || (entry.code && same(entry.code, query)) || versionFor(entry, query));

function documentOf(id, query, entry) {
  const version = versionFor(entry, query);
  const isUndecided = entry.versions !== undefined && version === undefined;
  const attributes = { ...entry.attributes, ...(version && { boxLanguage: version.boxLanguage }) };
  const covers = [
    { cover: version?.cover ?? entry.cover, match: entry.coverMatch === undefined ? 'same' : entry.coverMatch, seen: entry.coverSeen ?? 'Front of the box' },
    ...(entry.otherCovers ?? []),
  ];
  return {
    id,
    status: isUndecided || entry.coverMatch === 'unclear' ? 'uncertain' : 'found',
    query,
    fromStorage: false,
    progress: null,
    doubts: isUndecided ? ['severalMatches'] : [],
    error: null,
    product: {
      id: randomUUID(),
      type: entry.type,
      name: entry.type === 'general' ? entry.title : `${entry.title} (${attributes.platform ?? attributes.artist ?? attributes.author ?? attributes.medium})`,
      brand: entry.maker,
      model: entry.title,
      mpn: version?.code ?? entry.code,
      eans: [entry.barcode],
    },
    versions: (entry.versions ?? []).map(({ name, code }) => ({ name, mpn: code, ean: entry.barcode, query: code, productId: null })),
    attributes: Object.entries(attributes).map(([key, value]) => {
      const others = entry.disputes?.[key] ?? [];
      return {
        key,
        value,
        unit: key === 'runtime' ? 'min' : null,
        certainty: value === null ? null : others.length > 0 ? 'disputed' : 'confirmed',
        sources: value === null ? [] : [1, 2],
        deviations: others.map((other) => ({ value: other, sources: [3] })),
      };
    }),
    images: covers.map(({ cover, match, seen }) => ({
      url: `/api/images/${cover}.webp`,
      width: 600,
      height: 850,
      source: 2,
      view: match === null ? null : 'front',
      version: match,
      seen,
      chosen: false,
    })),
    sources: sources.map((source) => ({ ...source, url: `${source.url}${encodeURIComponent(entry.title.toLowerCase().replaceAll(' ', '-'))}` })),
    run: { provider: 'Stand-in', model: 'none', finishedAt: new Date().toISOString(), durationMs: settings.delay, usage: { inputTokens: 0, outputTokens: 0, searches: 0 } },
  };
}

function read(lookup) {
  const elapsed = Date.now() - lookup.startedAt;
  const nothing = { product: null, versions: [], attributes: [], images: [], sources: [], doubts: [], error: null, run: null, fromStorage: false };
  if (elapsed >= lookup.delay) {
    return lookup.entry ? documentOf(lookup.id, lookup.query, lookup.entry) : { ...nothing, id: lookup.id, status: 'notFound', query: lookup.query, progress: null };
  }

  const step = steps[Math.floor((elapsed / lookup.delay) * steps.length)];
  const known = step === 'cover' && lookup.entry ? { ...documentOf(lookup.id, lookup.query, lookup.entry), images: [] } : { ...nothing, id: lookup.id, query: lookup.query };
  return { ...known, status: 'running', progress: { step, searches: 2 } };
}

const send = (response, status, body) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString() || '{}');
}

async function answer(request, response) {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/control') {
    return send(response, 200, Object.assign(settings, await readBody(request)));
  }

  if (settings.mode === 'away') {
    return request.socket.destroy();
  }

  if (request.method === 'POST' && pathname === '/api/lookups') {
    if (settings.mode !== 'normal') {
      return send(response, settings.mode === 'maximumReached' ? 429 : 409, { title: settings.mode });
    }

    const { query } = await readBody(request);
    const lookup = { id: randomUUID(), query, entry: findEntry(query), startedAt: Date.now(), delay: settings.delay };
    lookups.set(lookup.id, lookup);
    used += 1;
    return send(response, 202, read(lookup));
  }

  if (pathname.startsWith('/api/lookups/')) {
    const lookup = lookups.get(pathname.split('/').at(-1));
    return lookup ? send(response, 200, read(lookup)) : send(response, 404, {});
  }

  if (pathname.startsWith('/api/images/') && /^[a-z-]+\.webp$/.test(pathname.split('/').at(-1))) {
    return response.writeHead(200, { 'Content-Type': 'image/webp' }).end(readFileSync(new URL(`./sample/covers/${pathname.split('/').at(-1)}`, import.meta.url)));
  }

  switch (pathname) {
    case '/api/about':
      return send(response, 200, { name: 'CretProduct', version: '0.2.0', lookupsToday: used, maximumPerDay: 100, providerKinds: ['openAi'] });
    case '/api/providers':
      return send(response, 200, settings.mode === 'noProvider' ? [] : [{ name: 'Stand-in' }]);
    default:
      return send(response, 404, {});
  }
}

createServer((request, response) => {
  answer(request, response).catch((error) => send(response, 500, { title: String(error) }));
}).listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`Stand-in for CretProduct on port ${port}.`));
