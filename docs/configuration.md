# Configuration

Set these as environment variables of the container `cretcollect`. Those of CretProduct
are in [its documentation](https://yveslaurentcreton.github.io/CretProduct/configuration/).

| Variable | Default | Meaning |
| --- | --- | --- |
| `AllowedHosts` | `*` | Host names or IP addresses under which CretCollect answers, separated by `;`. Name yours, so that a web page elsewhere cannot reach it through a name of its own |
| `Lookups__Address` | none; the Compose file takes it from [`CRETPRODUCT_ADDRESS`](installation.md#you-have-a-cretproduct-already) | Where [CretProduct](lookups.md) answers, such as `http://cretproduct:8080` |
| `Lookups__AtOnce` | `4` | Codes that are looked up at the same time, from 1 to 10 |
| `Collection__Currency` | `EUR` | The currency of what you paid, in three capital letters |
| `Data__Directory` | `/data` in the container | Where everything is stored |

A value that is not allowed stops the container at its start; the log says which one.

The language, the light or dark look, the sound and the kinds that are in sight are
settings of each device, in the app.

## Port and volume

The container listens on port `8080`, with plain HTTP. `/health` answers `Healthy` when
CretCollect runs.

The volume `/data` holds the database `collection.db` and the folder `pictures`.
CretCollect writes nothing else but temporary files in `/tmp`, so the rest of the file
system can be read-only. It runs as the user `1654`.

Run one instance on one volume: a second one on the same data would not see the changes
of the first.
