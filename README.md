# art o_o

A small gallery of glowing, ever-moving pictures drawn with letters on a dark background.

## Open locally

Double-click `index.html`. It works straight from `file://` — no server, build step, or install needed.

## Check on an iPhone (same Wi-Fi)

1. In this folder, start a simple server:

   ```bash
   python3 -m http.server 8000
   ```

2. Find your Mac's IP address:

   ```bash
   ipconfig getifaddr en0
   ```

3. On the iPhone, open Safari and go to `http://<Mac IP>:8000`.

## Add a new piece

1. Create a folder `pieces/<slug>/` with an `index.html` (plus any CSS/JS it needs).
   Keep everything for that piece inside its own folder, and link back with
   `<a href="../../index.html">&larr; art o_o</a>`.
2. Add one line to the `window.PIECES` array in `pieces.js`:

   ```js
   { slug: "<slug>", title: "Piece title", description: "One-line description." },
   ```

That's it — the gallery card is generated from that line.

## Structure

```
index.html        gallery page
gallery.css       gallery styles
gallery.js        builds cards from pieces.js
pieces.js         the list of pieces (edit this to add one)
pieces/heart/     "I love you" glowing heart
```

Plain HTML/CSS/JS only: no frameworks, no modules, no external resources.
