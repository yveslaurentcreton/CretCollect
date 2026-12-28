# Privacy and security

## What leaves your network

CretCollect itself connects to one place: the CretProduct that you name. The app in your
browser talks to CretCollect only, and loads nothing from elsewhere. What the camera sees
is read on your device and never sent.

CretProduct asks your AI provider and opens the pages that it finds. They learn the
barcode, the kind and the title, but nothing about you or your copy.
[Its documentation](https://yveslaurentcreton.github.io/CretProduct/security/) says
exactly what goes where.

There is no telemetry and no check for updates.

The covers belong to their publishers. They are copied for your own use; ask them before
you publish one.

## Other websites

There is no sign-in, so a page that you open in the same browser could try to change your
collection. CretCollect refuses changes that a browser sends for another website. Set
[`AllowedHosts`](configuration.md) as well, so that a page elsewhere cannot give
CretCollect a name of its own.

## On your device

The app keeps your collection in the storage of the browser, also what you noted and
paid. Whoever can open your phone or browser can read it there. Removing the app, or the
data of the website, removes it from the device.

## What it does not do

- **It has no sign-in.** Everyone who reaches it can see and change your collection.
  Keep it on a network that you trust, or [put a sign-in in front](phone.md#an-address-with-https).
- **It does not encrypt its connection.** A reverse proxy with HTTPS does.

To report a vulnerability, see [SECURITY.md](../SECURITY.md).
