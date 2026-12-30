# Looking things up

CretCollect does not search the web itself. It asks
[CretProduct](https://yveslaurentcreton.github.io/CretProduct/), a separate service that
lets an AI search, checks what the pages say, and answers in one fixed form. The Compose
file starts both, or uses [one that you have already](installation.md#you-have-a-cretproduct-already).

## What it brings back

For every code: the title, the [fields](fields.md) that belong to its kind, covers to
choose from, and the pages where it was found. CretCollect copies all of that, with the
pictures, into its own storage. From then on your collection does not need CretProduct
any more.

What pages do not say stays empty. There is no guess.

## What it costs

Each new code asks your AI provider one to three questions. What CretProduct looked up
before, it answers from its own storage for free.

`Lookups__MaximumPerDay` of CretProduct limits the new ones in any 24 hours, and is 50 in
the Compose file. For a large collection, raise it for a while, or let the queue continue
the next day by itself. **Settings** shows how many are used.

## How fast

About twenty seconds per code. Up to four are looked up at the same time when CretProduct
allows it: raise `Lookups__MaximumAtOnce` of CretProduct from its standard 2 to 4.

## Without it

Write `CRETPRODUCT_ADDRESS=` and `CRETPRODUCT_COUNT=0` in the file `.env` beside
`compose.yaml`. You then fill in what you scan yourself.
