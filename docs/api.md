# From another system

Everything that the app does goes through one HTTP API, so your own programs can do it
too. The whole API is described at `/openapi/v1.json` of your own instance.

There is no key to call it. With a [sign-in in front](phone.md#an-address-with-https),
your program signs in there.

## Read the collection

```sh
curl http://localhost:8080/api/items
```

```jsonc
{
  "version": "1f3a9c20-14",
  "items": [
    {
      "id": "00000000-0000-0000-0000-000000000001",
      "kind": "game",
      "title": "Sky Harbour",
      "barcode": "9520000101015",
      "picture": { "id": "0123456789abcdef0123456789abcdef", "width": 600, "height": 851, "color": "#7a2f86", "edge": "#2b1746" },
      "details": { "platform": "PlayStation 2", "region": "PAL", "releaseDate": "2003-05-02" },
      "copy": { "completeness": "complete", "location": "Attic", "rating": 4 },
      "addedAt": "2026-12-28T10:00:00+00:00",
      "changedAt": "2026-12-28T10:00:00+00:00"
    }
  ]
}
```

`details` and `copy` hold the [fields](fields.md) that are filled in, by their key. The
`version` changes with every change. It is also the `ETag` of the answer: send it back as
`If-None-Match`, and an unchanged collection answers `304`.

A picture has two sizes: `/api/pictures/<id>-s.webp` and `/api/pictures/<id>-l.webp`. Its
`color` is the one that tells the cover apart, and `edge` the one at its left side, where
the spine of the box begins.

## Add and change

| Call | Does |
| --- | --- |
| `POST /api/items` | Adds an item: `kind`, `title`, and what else you know |
| `PATCH /api/items/{id}` | Changes only what you send. An empty value removes a field |
| `PATCH /api/items` | The same for several: `{ "items": [{ "id": "…", "copy": { "location": "Attic" } }] }`. All of them change, or none when a value does not fit |
| `DELETE /api/items/{id}` | Deletes it |
| `GET /api/places` | The [places](collection.md#your-places) to choose from. An item may have another one: its `location` is a text |
| `POST /api/places` | Adds one: `{ "name": "Attic" }` |
| `POST /api/places/replace` | Gives one another name, for all its items: `{ "name": "Attic", "by": "Loft" }`. With the name of another place they become one, and without `by` it goes away |
| `POST /api/pictures` | Stores the JPEG, PNG or WebP in the body and answers its `id`, for the `pictureId` of an item |
| `GET /api/export/collection.csv`, `.json` | The collection as a file |

A value that does not fit answers `400`, and `errors` names the field, such as
`details.releaseDate`.

## Put codes in the queue

```sh
curl -X POST http://localhost:8080/api/queue \
  -H 'Content-Type: application/json' \
  -d '{ "codes": [{ "id": "00000000-0000-0000-0000-000000000002", "text": "9520000101015", "kind": "game" }] }'
```

You make the `id` yourself, a new one for every code. Sending the same one again does
nothing, so you can safely repeat a call that failed.

`GET /api/queue` gives the entries. Their `state` is `waiting`, `searching`, `ready`,
`check`, `notFound` or `failed`, and `proposal` holds what was found.
`POST /api/queue/{id}/keep` makes an item of one, with your changes in the body or `{}`.

## Follow the changes

`GET /api/events` stays open and sends every change as it happens, as
[server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events):
`items`, `itemRemoved`, `places`, `entry` and `pause`.

New fields and new values of a list may appear in a later version; ignore what you do not
know.
