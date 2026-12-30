# Contributing to CretCollect

CretCollect is an MIT-licensed project in early development. Open an issue to
discuss a change before you start on it.

## Run it from source

You need the .NET SDK of [`global.json`](global.json) and the Node.js version of
[`.nvmrc`](src/CretCollect.Web/.nvmrc). Nothing asks an AI: a stand-in for CretProduct
answers with things that do not exist. In three terminals:

```sh
node tests/CretCollect.EndToEnd/stand-in-cretproduct.mjs   # answers in the place of CretProduct
dotnet run --project src/CretCollect.Api                   # the API on http://localhost:5290
npm --prefix src/CretCollect.Web install && npm --prefix src/CretCollect.Web run dev
```

The last one gives the address of the app. Enter a barcode from
[`catalogue.mjs`](tests/CretCollect.EndToEnd/sample/catalogue.mjs), such as
`9520000101015`.

## Where things are

| Folder | Holds |
| --- | --- |
| `src/CretCollect.Api/Collection` | Items, the fields with their rules, and the export |
| `src/CretCollect.Api/Queue` | Entries, the worker that has them looked up, and keeping them |
| `src/CretCollect.Api/Places` | The places that a user listed, and giving one another name |
| `src/CretCollect.Api/Lookups` | The client of CretProduct |
| `src/CretCollect.Api/Pictures`, `Live`, `Data` | Pictures and their sizes; changes for open screens; the database |
| `src/CretCollect.Web/src/screens` | The screens of the app, built from `parts`, `adding` and `settings` |
| `src/CretCollect.Web/src/styles` | How it looks. The colours are in `tokens.css`, the corners and letters at the top of `base.css` |
| `src/CretCollect.Web/src/collection`, `shelf` | Searching, sorting and selecting; showing it as covers, a list or spines |
| `src/CretCollect.Web/src/scanner` | The camera and the barcode reader |
| `src/CretCollect.Web/src/store` | What the device remembers, and keeping it equal to the service |
| `docs`, `website` | The documentation and the site that is made from it |

A field is one entry in
[`fields.json`](src/CretCollect.Api/Collection/fields.json), with its name in every
language. The service, the app and the documentation read it from there. The texts of the
app are in `src/CretCollect.Web/src/texts`, a file per language; a text that is missing in
one of them does not compile.

## Test it

```sh
dotnet test --solution CretCollect.slnx
dotnet format --verify-no-changes
npm --prefix src/CretCollect.Web run lint
npm --prefix src/CretCollect.Web run typecheck
npm --prefix src/CretCollect.Web test
```

The end-to-end tests drive the built image through a browser that acts as a phone, with
barcodes in front of its camera: Chromium as an Android phone, and WebKit as an iPhone.

```sh
docker build --tag cretcollect:e2e .
npm --prefix tests/CretCollect.EndToEnd ci
npm --prefix tests/CretCollect.EndToEnd exec -- playwright install --with-deps chromium webkit
npm --prefix tests/CretCollect.EndToEnd test
```

On a machine without the libraries that WebKit needs, add `-- --project phone` to the last
command. It leaves the iPhone out. Three tests run at the same time; a larger machine can
take more with `CRETCOLLECT_E2E_WORKERS=5`.

After a change of a field, write its page of the documentation again with
`UPDATE_DOCS=1 dotnet test --solution CretCollect.slnx`. After a change of a screen that
the site shows, take its photo again with
`npm --prefix tests/CretCollect.EndToEnd run photos`.

## Changes

- Work on a branch named after its kind, such as `feat/wish-list` or
  `fix/empty-cover`, and open a pull request into `main`. It is merged as one commit
  when its checks pass.
- Give the pull request a title in the form of
  [Conventional Commits](https://www.conventionalcommits.org): `feat: …`, `fix: …`,
  `docs: …`, `test: …`, `ci: …` or `chore: …`. It becomes a line of the release
  notes, so say what changes for a user.
- Everything in the repository is written in English, except the translations of the app.

## Documentation and its site

The documentation is written in [`docs/`](docs/README.md), and the
[documentation site](https://yveslaurentcreton.github.io/CretCollect/) is made from
those files: `docs/` is its only source. A new page goes into `docs/` and into the
index `docs/README.md`, which also gives the site its navigation. The site, with its
landing page, is in `website/`. From there:

```sh
npm ci             # install exactly what package-lock.json lists
npm test           # test its scripts
npm run build      # make the pages from docs/ and build the site into dist/
npm run check      # check every link of the build, and that no page loads anything from another host
npm run preview    # serve the build at http://127.0.0.1:4321/CretCollect/
```

Describe what the released version does, and nothing that is only planned. Try every
command and example before you write it down.

## Sample data

The product and everything published with it hold no private data: no name of a real
company, person, account, host or domain, no key, and nothing from anyone's collection.
This holds for code, tests, documentation, screenshots, commit messages, branch names and
pull request texts. The author's name as copyright holder is the only exception. Public
names that the app itself needs, such as platforms, formats and languages, are allowed.

Use only these sample values:

| For | Sample values |
| --- | --- |
| Companies | Contoso, Fabrikam and Northwind |
| Titles | Those of [`catalogue.mjs`](tests/CretCollect.EndToEnd/sample/catalogue.mjs), such as Sky Harbour. Their covers are drawn by `draw-covers.mjs` beside it |
| Barcodes | Those that start with `952`, which GS1 reserves for examples, and for books `979-9`, which belongs to no country |
| People | Alex Example, Robin Sample |
| Mail addresses and host names | names under `example.com`, `example.org` and `*.example` |
| Ids | zero-padded GUIDs, such as `00000000-0000-0000-0000-000000000001` |

[`scripts/check-private-data.mjs`](scripts/check-private-data.mjs) checks the tracked
files and, with `--commits`, the commit messages.
[`scripts/private-data-samples.json`](scripts/private-data-samples.json) lists every
value it allows, with its reason. It reads the tracked files, so `git add` new files
first:

```sh
node scripts/check-private-data.mjs --commits origin/main..HEAD
```

A maintainer adds `--terms <file>` with a private list of real names, kept outside the
repository. The check reports the place and the number of a term, never the term
itself.

## Releases

Releases are prepared by [Release Please](https://github.com/googleapis/release-please)
from the Conventional Commits on `main`: it keeps a pull request open with the next
version and its release notes. Merging that pull request, after the checks of `main`
pass, creates the tag `v<version>`, the GitHub release, the image
`ghcr.io/yveslaurentcreton/cretcollect:<version>` for `linux/amd64` and `linux/arm64`,
and the documentation site. The version comes from `.release-please-manifest.json` only;
do not edit it, `CHANGELOG.md` or a version number by hand.

## Security

Read [`SECURITY.md`](SECURITY.md) to report a vulnerability privately.
