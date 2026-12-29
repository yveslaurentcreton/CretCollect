<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="website/src/assets/mark-dark.svg">
    <img src="website/src/assets/mark-light.svg" width="80" height="80" alt="CretCollect logo">
  </picture>
</p>

<h1 align="center">CretCollect</h1>

<p align="center"><strong>Your games, films, music and books in one collection, on your own server.</strong></p>

<p align="center">
  <a href="https://github.com/yveslaurentcreton/CretCollect/releases/latest"><img src="https://img.shields.io/github/v/release/yveslaurentcreton/CretCollect?label=release&amp;color=c98a12" alt="Latest release"></a>
  <a href="https://github.com/yveslaurentcreton/CretCollect/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/yveslaurentcreton/CretCollect/release.yml?branch=main&amp;label=checks" alt="Status of the checks on main"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-5f5f69" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="https://yveslaurentcreton.github.io/CretCollect/"><strong>Read the documentation →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://yveslaurentcreton.github.io/CretCollect/installation/">Installation</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/yveslaurentcreton/CretCollect/releases">Releases</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="website/src/assets/screens/collection-wide-dark.webp">
    <img src="website/src/assets/screens/collection-wide-light.webp" width="820" alt="The covers of a collection of games, films, music and books, from edge to edge">
  </picture>
</p>

Walk along a shelf with your phone and scan box after box. An AI of your choice looks everything up meanwhile. Afterwards you go through the queue, choose where something is in doubt, and keep the rest with one press.

- **One collection for all of it.** Games, films and series, albums and books, each with [its own fields](https://yveslaurentcreton.github.io/CretCollect/fields/), and those of your copy: complete or loose, its condition, its place.
- **An app on your phone.** On the home screen, with the camera, and [readable without a connection](https://yveslaurentcreton.github.io/CretCollect/phone/#without-a-connection).
- **As it stands at home.** Look at the covers, at a list, or at [a shelf with the spines](https://yveslaurentcreton.github.io/CretCollect/collection/#on-the-shelf) in the proportions of the real boxes.
- **You decide what is doubtful.** Several versions, covers or values are [there to choose from](https://yveslaurentcreton.github.io/CretCollect/queue/#when-something-is-in-doubt).
- **Yours.** Everything is stored on your own server, with the covers. No account, no telemetry.

## Get started

CretCollect is one Linux container, with [CretProduct](https://github.com/yveslaurentcreton/CretProduct) beside it to look things up. On a machine with Docker and its Compose plugin:

<!-- x-release-please-start-version -->

```sh
mkdir cretcollect && cd cretcollect
curl -fsSLO https://raw.githubusercontent.com/yveslaurentcreton/CretCollect/v0.1.0/compose.yaml
docker compose up --detach --wait
```

<!-- x-release-please-end -->

Open <http://localhost:8081> to connect an AI, and <http://localhost:8080> for your collection. [Installation](https://yveslaurentcreton.github.io/CretCollect/installation/) explains each step, and [On your phone](https://yveslaurentcreton.github.io/CretCollect/phone/) gives it the address with HTTPS that a camera asks for.

CretCollect is in early development.

## Documentation

**[The documentation site](https://yveslaurentcreton.github.io/CretCollect/)** covers installing, scanning, using and looking after CretCollect. Its pages are written in [`docs/`](docs/README.md).

[Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [License](LICENSE): MIT
