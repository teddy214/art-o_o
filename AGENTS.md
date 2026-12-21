# art o_o

Codex and Claude Code share these rules. The gallery shows continuously moving,
glowing artwork drawn with letters and shapes on dark backgrounds. Target Mac
browsers and iPhone Safari.

## Before editing

- Never work in this folder at the same time as the other agent.
- Run `git status` first. If `private/.git` exists, also run `git -C private status`.
  If either repository has uncommitted changes, leave them untouched, report
  them to the user, and stop.
- Read `README.md` and the relevant code. Follow existing conventions, preserve
  the gallery and existing pieces, and avoid unrequested features or large refactors.
- Use English for comments, filenames, identifiers, documentation, and commit
  messages. Communicate with the user and report results in Korean.

## Gallery and pieces

- The root `index.html`, `gallery.css`, and `gallery.js` render the gallery.
- Use lowercase English names in the form `shape_vN`. Start at `heart_v1` and
  increment the version for another take on the same shape, such as `heart_v2`.
- Keep each public piece in `pieces/<slug>/` with its own `index.html`, CSS, and
  JavaScript. Link back to `../../index.html`. Register one entry in
  `window.PIECES` in `pieces.js` with `slug`, matching `title`, and a short `description`.
- Keep replicas of real brands or logos and all personal materials, including
  photos, exclusively under `private/`. Store private pieces in `private/<slug>/`
  and register them only in `private/pieces.local.js` using `window.PRIVATE_PIECES`
  with the same entry format. Keep the public gallery working without that file.
  Keep `private/` ignored by the public repository. Never add it to the public
  index, even as a submodule. Never publish private files.
- Treat reference photos as blueprints. Draw the requested shape from scratch
  in code. Never display the supplied photo as the artwork.

## Implementation and verification

- Use plain HTML, CSS, and JavaScript only. No frameworks, npm, build tools,
  external libraries, or CDNs. Ask before installing any new tool.
- Double-clicking `index.html` must work over `file://`. Use relative paths and
  classic script tags. Avoid ES modules and loading files with `fetch`.
- Fit the artwork automatically on resize and rotation. Prefer `transform` and
  `opacity` for lightweight animation.
- Before committing a piece, check gallery navigation, local loading, and the
  browser console for errors. Watch the animation for clipping at 390×844,
  844×390, and 1440×900. Report any unperformed checks as unverified.

## Git and reporting

- Commit each verified piece with its gallery entry in the owning repository.
  Use the root repository for public work. For private work, verify that
  `git -C private rev-parse --show-toplevel` points to the private directory,
  then use `git -C private` for staging and committing. Keep it local only.
- Commit verified revisions separately so earlier versions can be recovered.
  Use a branch in the owning repository for experimental redesigns.
- Never push, connect a remote, configure GitHub Pages, run `git reset --hard`,
  or rewrite history.
- Report in Korean using these sections in order:
  1. **Implemented** — summarize completed work.
  2. **Files Changed** — list affected paths.
  3. **Verification** — separate verified and unverified checks (확인 / 미확인).
  4. **Git** — give the commit hash and message, and confirm no push.
  5. **Manual Check** — describe any remaining manual checks.
  6. **Next** — suggest next steps only.
