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

Naming rule: pieces are named `shape_vN` in lowercase English (e.g. `heart_v1`, `heart_v2`); a new take on the same shape gets the next number.

1. Create a folder `pieces/<slug>/` with an `index.html` (plus any CSS/JS it needs).
   Keep everything for that piece inside its own folder, and link back with
   `<a href="../../index.html">&larr; art o_o</a>`.
   Load `../../player.css` and `../../player.js` too, and call `addPlayer` (or `addReplay`
   for a piece that reacts live) so it gets the shared play bar.
2. Add one line to the `window.PIECES` array in `pieces.js`:

   ```js
   { slug: "heart_v2", title: "heart_v2", description: "One-line description." },
   ```

That's it — the gallery card is generated from that line.

## Private pieces

The public repository ignores `private/`. On the owner's Mac, this folder has its own local Git history and no remote. Use `git -C private status` to check it separately.

Private pieces live in `private/<slug>/` and are listed in `private/pieces.local.js` (`window.PRIVATE_PIECES`, same format as `pieces.js`). The same gallery shows them with a small "private" tag when the file exists, and simply shows the public pieces when it doesn't.

## Structure

```
index.html        gallery page
gallery.css       gallery styles
gallery.js        builds cards from pieces.js
pieces.js         the list of pieces (edit this to add one)
player.js         the play bar every piece shares: pause and jump to a moment
player.css        play bar styles
record-stage.js   the turntable, room, light and printing shared by record_v7 and later
record-kit.js     shapes, people, cars and trees for those pieces
record-stage.css  their page styles
pieces/heart_v1/  "I love you" words flowing along a heart
```

Plain HTML/CSS/JS only: no frameworks, no modules, no external resources.
