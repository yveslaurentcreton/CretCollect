# Installation

CretCollect is one Linux container for `amd64` and `arm64`, with one volume. Beside it
runs [CretProduct](https://yveslaurentcreton.github.io/CretProduct/), which looks up
what you scan with an AI of your choice. You need Docker with its Compose plugin.

## Start it

<!-- x-release-please-start-version -->

```sh
mkdir cretcollect && cd cretcollect
curl -fsSLO https://raw.githubusercontent.com/yveslaurentcreton/CretCollect/v0.1.0/compose.yaml
docker compose up --detach --wait
```

<!-- x-release-please-end -->

The last command returns when both answer. The Compose file runs them with a read-only
file system, without Linux capabilities and as a user without root rights. Only your own
machine reaches them; [On your phone](phone.md) shows how to share CretCollect.

## Connect an AI

Open CretProduct at <http://localhost:8081>, choose **Providers** and add one: an
address that speaks OpenAI's Responses API, or Claude through its API.
[Its documentation](https://yveslaurentcreton.github.io/CretProduct/providers/) says
what to fill in. To use your own ChatGPT subscription, take
[its variant with Codex](https://yveslaurentcreton.github.io/CretProduct/installation/#with-codex).

Without a provider everything works except looking things up. What you scan waits in the
queue until there is one.

## Scan the first box

1. Open CretCollect at <http://localhost:8080> and press **Scan**.
2. Hold a barcode in front of the camera of your computer, or press **Type** and enter
   it.
3. Open the **Queue**. After about twenty seconds the title, the cover and the details
   are there. Press the check mark to add it to your collection.

Next: [put it on your phone](phone.md), or read more about [scanning](scanning.md).

## You have a CretProduct already

Leave the service `cretproduct` and the volume `lookups` out of `compose.yaml`, and give
the address of your own one:

```yaml
    environment:
      Lookups__Address: http://products.example.com:8080
```

## Remove it

`docker compose down` stops both and keeps their data.
`docker compose down --volumes` removes the data as well: your collection with its
pictures, and what CretProduct looked up.
