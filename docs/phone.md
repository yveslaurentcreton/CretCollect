# On your phone

CretCollect is a website that behaves like an app: it goes on your home screen, uses the
camera, and opens without a connection. A browser allows those three only for an address
that starts with `https`. So first give CretCollect one.

Without it the app works in the browser of your phone. Instead of scanning you then
take a photo of a barcode, or type it.

## An address with HTTPS

Any reverse proxy will do: it forwards to port 8080 and passes the host name on. This
example uses [Caddy](https://caddyserver.com/), which gets its own certificates. Create
two files beside `compose.yaml`:

`compose.proxy.yaml`

```yaml
services:
  cretcollect:
    # Only the proxy reaches it now.
    ports: !reset []
    environment:
      AllowedHosts: collection.example.com

  caddy:
    image: caddy:2
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy:/data

volumes:
  caddy:
```

`Caddyfile`

```text
collection.example.com {
	reverse_proxy cretcollect:8080
}
```

Replace `collection.example.com` by your own name in both files. It has to lead to this
machine. Then start both, and open `https://` with your name:

```sh
docker compose --file compose.yaml --file compose.proxy.yaml up --detach --wait
```

CretCollect has no sign-in, so whoever reaches this address can change your collection.
Keep the name inside your own network. When it can be reached from the internet, put a
sign-in in front, such as Caddy's
[`basic_auth`](https://caddyserver.com/docs/caddyfile/directives/basic_auth).

For a name that exists on your own network only, add the line `tls internal` above
`reverse_proxy`. Caddy then signs the certificate itself, and your phone has to trust
[Caddy's root certificate](https://caddyserver.com/docs/running#local-https-with-docker)
first.

Away from home you reach the same address through a VPN to your network. And without one,
[the app still opens](#without-a-connection).

## On the home screen

| Phone | How |
| --- | --- |
| iPhone | Open the address in Safari, press **Share**, then **Add to Home Screen** |
| Android | Open the address in Chrome, open its menu, then **Install app** or **Add to Home screen** |

It then opens without the bars of the browser, and the camera asks for your permission
once more.

CretCollect needs Safari 17.5, Chrome 123, Edge 123 or Firefox 121, or newer. It speaks
English and Dutch, and follows the language and the light or dark setting of your phone.
You can set both under **Settings**.

## Without a connection

The app keeps your whole collection on the phone, with the covers that you have seen. So
in a shop you can look up whether you have something already.

You can go on scanning too. The codes wait on your phone, and are sent when the
connection is back. Changing an item needs a connection.
