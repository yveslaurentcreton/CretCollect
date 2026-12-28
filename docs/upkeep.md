# Backup, restore and upgrade

## What to keep

Your collection is in the volume `collection`: the items and the pictures. The volume
`lookups` belongs to CretProduct. Without a backup of that one you enter its provider
again, and what it looked up before costs a new lookup.

## Back up

Stop CretCollect, so that nothing is written, copy the volume and start it again:

```sh
docker compose stop cretcollect
docker run --rm --volume cretcollect_collection:/data:ro --volume "$PWD:/backup" busybox \
  sh -c "umask 077 && tar -czf /backup/collection.tar.gz -C /data . && chown $(id -u):$(id -g) /backup/collection.tar.gz"
docker compose start cretcollect
```

The file is yours, and nobody else can read it.

## Restore

On a machine with the same `compose.yaml`, before the first start or after
`docker compose down --volumes`:

```sh
docker compose create
docker run --rm --volume cretcollect_collection:/data --volume "$PWD:/backup:ro" busybox \
  sh -c 'tar -xzf /backup/collection.tar.gz -C /data && chown -R 1654:1654 /data'
docker compose up --detach --wait
```

## Upgrade

The [releases](https://github.com/yveslaurentcreton/CretCollect/releases) say what
changed. Every release has its own version tag, which never moves, and there is no tag
`latest`: you decide when you upgrade.

1. Make a backup.
2. Put the new version behind `image:` in your Compose file.
3. Run `docker compose up --detach --wait`.

CretCollect adapts its database when it starts. An older version cannot read a newer
database: to go back, restore the backup.

An app that is open says when there is a new version, and **Reload** takes it.
