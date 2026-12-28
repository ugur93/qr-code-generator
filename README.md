# QR code generator

A free, open-source QR code generator. No login, no tracking, no expiry: codes are made in your browser.

- Links, any text, Wi-Fi, contact cards, email, phone, WhatsApp, calendar events and map locations
- Many codes at once from a list, in one ZIP file
- 17 shapes, from hearts and cats to houses and cups, plus any letter, number or your own silhouette picture
- Animated GIFs: shimmer, heartbeat and flowing colours
- Your logo in the centre, and a frame with your own caption
- Gradients, corner colours, dot styles and transparent backgrounds
- A built-in scan check that warns you about hard-to-read designs
- Saved designs and recent downloads, kept only in your browser
- PNG and SVG downloads, and PDF sheets of codes to print and cut out
- A scanner that reads QR codes with your camera or from a photo
- Dark mode
- English and Turkish
- Works offline and installs like an app (on iPhone: Share, then Add to Home Screen)

## Run it

Open `index.html` in a browser. There is nothing to install or build. Offline use and installing need it to be hosted.

## Host it free on GitHub Pages

In the repository, open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

## Changing it

After you edit a `.js` or `.css` file, raise every `?v=` number in `index.html`, so browsers don't mix old and new files.

## How shapes work

The real, square code sits inside the shape, and decorative dots fill the rest. Always test a code with your phone before printing it.

## Credits

- `qrcode.js`: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licence
- `jsQR.js`: [jsQR](https://github.com/cozmo/jsQR), Apache 2.0 licence (`LICENSE-jsQR.txt`)
- `onest-*.woff2`: the Onest typeface, SIL Open Font License (`LICENSE-Onest.txt`)

Everything else is under the MIT licence (`LICENSE`).
