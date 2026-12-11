# Resume dewcade: product quality correction

Branch `dewcade/world` (pushed to origin) continues from the reviewed V0 checkpoint `83ae00b`. It is the product-quality correction of V0: the arcade is now a walkable pixel room and the four games run inside cabinet screens. `dewcade/v0` was left to a separate Codex session that was working in `~/damla_projects_2026/idkname` with uncommitted changes; do not reset or overwrite that checkout. Merging `dewcade/world` into `dewcade/v0` is the owner's call.

To work: `git fetch && git worktree add <dir> dewcade/world`, symlink `node_modules` from the main checkout, serve the folder with `python3 -m http.server <port> --bind 127.0.0.1`.

Read first: PROJECT.md, ROADMAP.md, ARCHITECTURE.md, REPORTS.md (section "Product quality correction"), CLAUDE.md (bitbybit decisions).

Where things are:
- `games/common/` shared studio kit: `pixel.js` (one palette, text-grid sprites, bitmap fonts, integer scaling), `sfx.js` (synthesized effects, one mute switch `dewcade-sfx`), `screens.js` (title/pause/result/message cards with a character-art slot, device bests).
- `arcade/world/` the room: tile-built 3/4 map, sprites, attract screens, visitor, cat, light, zoom transitions; separate phone map. API `mountWorld(host,{lang,onEnter,onAction})`.
- `arcade/app.js`, `arcade/style.css`, `arcade/ui.css`, `arcade/icons.js` the shell: hanging-sign keys in the room, one game bar on the stage, cabinet stage with marquee, game menu, room bar that stays in the room, chalkboard records, invite chooser and ticket.
- `games/boop`, `games/wiggle`, `games/ucuca` rebuilt games; bitbybit stays root `app.js`/`style.css`/`bitbybit.html` plus `arcade/bitbybit-skin.css`.

Checks: `node --test test/*.test.* games/ucuca/*.test.mjs`; `node test/engine.test.js`; `node tools/build-routes.mjs --check`; `node seo/build.js --check`; `UCUCA_SOURCE=~/damla_projects_2026/kelimezinciri node tools/sync-ucuca.mjs --check`. Browser (NODE_PATH with playwright-core from `../vocalprint/node_modules`, jsQR from `/tmp/dewcade-qa/node_modules`): `test/dewcade.mjs <base>`, `test/room-switch.mjs <base>`, `test/report-flow.mjs <base>`, `test/invite-preservation.mjs <base>`, `test/performance.mjs <base> <out.json>`, `test/e2e.js <base>/play/bitbybit/` (the root is now the room, not bitbybit).

Done 11 Dec 2026, all on production (dewcade.noseydewdrop.com, deployed from a clean worktree of the commit and checked live with two browsers): sweethearts (invite card, kiss within reach, a heart thrown from afar; `bf19ff0`, `6d36edd`), visitors who land on one spot step apart (`6d36edd`), the wardrobe with held things and a puppy (`96c655d`), jukebox WAV download and tap-to-change tempo and key (`0add891`), the photo as a tiny frame on the bookcase with a small polaroid (`f872b1d`), and the piano: C3 to C7, mouse, multi-touch, keyboard and pedal, played together in a room (`02d169f`, code in `games/piano/`). Avatar string `body.hair.colour.skin.outfit.item` lives in `dewcade-avatar-v1` and travels in `pos` as `av`; art in `arcade/world/art.js` (`AVATAR`, `avatarFrames`, `drawHeld`, `puppyFrames`).

Open next: Damla's order, waiting for her go: many people in one arcade (room Durable Object owns positions and fans out snapshots; today the host's browser is the hub, 2 players + up to 12 hidden watchers), then accounts (passwordless) with friends, sweethearts and online status, then coins from games spent on drinks. Older items: stage bar into the cabinet, physical phone and separate-network checks, TURN, real soundtrack files.
