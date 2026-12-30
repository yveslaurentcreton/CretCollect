# Troubleshooting

| What you see | What to do |
| --- | --- |
| "A browser gives the camera only to an address that starts with https" | [Give CretCollect such an address](phone.md#an-address-with-https), or take a photo of the barcode |
| "The camera was refused" | Allow the camera for this address in the settings of the browser. On an iPhone: **Settings**, **Apps**, **Safari**, **Camera** |
| The camera does not read a code | Hold it a little further away, so that the picture is sharp, and straight. Use **Light** in the dark. A curved or damaged code goes in by **Type** |
| "This is not a valid barcode" | The last digit does not fit the others, so one is mistyped |
| "CretProduct does not answer" | See whether it runs with `docker compose ps`. With [one of your own](installation.md#you-have-a-cretproduct-already), see whether its address is right |
| Everything stays "Waiting for a connection" | The phone does not reach CretCollect. The codes are safe on the phone |
| A wrong title or cover | Open the entry, and press the right kind under **Look up again**, at the bottom |
| Pressing something says "This was not saved" behind a proxy | The proxy has to pass the host name on. Without it, CretCollect takes the change for one of [another website](security.md#other-websites) |
| The start stops with an error about a setting | The log names the [setting](configuration.md) and what is allowed: `docker compose logs cretcollect` |

Nothing of this helps? [Open an issue](https://github.com/yveslaurentcreton/CretCollect/issues)
with the version from **Settings** and the last lines of `docker compose logs cretcollect`.
