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

Open next: the friend's visitor in the shared room (presence), the stage bar into the cabinet (both from critique round 2 in REPORTS.md), physical phone and separate-network checks, TURN, real soundtrack files. Production is untouched.
