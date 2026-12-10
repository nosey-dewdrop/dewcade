# Resume dewcade V0

> **Current status:** product-quality continuation after user correction, not finished V0. Latest product source `44087b3` is pushed. Protected preview: https://idkname-fhalhp1ks-nosey-dewdrops-projects.vercel.app . Latest active details are in the bottom continuation section and REPORTS. The older technical RC below is historical context, not current product sign-off.


Worktree: /Users/damummyphus/damla_projects_2026/idkname, branch dewcade/v0. Original local folder /Users/damummyphus/idkname is not this repository. Do not operate on the home-directory Git repository.

Read PROJECT.md, ARCHITECTURE.md, REPORTS.md, ART_DIRECTION.md and original CLAUDE.md. Source ucuca unchanged under sibling kelimezinciri. Do not restart audit.

Local development server during this session: 127.0.0.1:18765. Existing user port 8765 was occupied and left untouched. Stop only owned processes.

Implementation in progress; no V0 completion claim. Verify shared room switching, media transmission consent, categorized scores, bridge lifecycle and new game adapters before release. Browser checks use Google Chrome executable and playwright-core from sibling vocalprint/node_modules. Physical device / separate-network checks still not done.

Latest implementation checkpoint fd7af64 is pushed. Dictionary optimization checkpoint 2f2e6d4 precedes it. Preview currently https://idkname-9fxleyg7h-nosey-dewdrops-projects.vercel.app (account protected). Hardened relay is separately deployed at https://dewcade-relay-preview.damummyphus.workers.dev, original relay untouched. Tests now use that preview by default via net.js. Final evidence/report commit follows QA; consult git log for newest SHA.

Commands: node tools/build-routes.mjs --check; node seo/build.js --check; node tools/sync-ucuca.mjs --check; node --test test/*.test.* games/ucuca/*.test.mjs; node test/engine.test.js. Browser tests require sibling vocalprint/node_modules playwright-core. jsqr installed only /tmp/dewcade-qa/node_modules for pixel QR tests. Never replace package type globally: legacy API and engine are CommonJS, arcade has its own module boundary.

Final source checkpoint: 01e5052 (after be1f235 reporting/draft preservation). 54 combined tests plus1 polling test pass. Original E2E, WebKit phone/QR, all shared-room/invite/report flows and authenticated deployed browser check passed; consult final REPORTS.md. The last code change only gates hidden-game score polling, with a focused regression test. Do not mistake historical failure screenshots for current results; final *-results.json files state pass. All test browsers closed.

Final preview URL: https://idkname-j3a0sh4hb-nosey-dewdrops-projects.vercel.app (Vercel login may be required). Source01e5052 is deployed and its app.js hash verified. Browser evidence from be1f235 differs only by the later, tested hidden-score polling guard. Reports/evidence checkpoint is the newest Git commit. Original ucuca repository remains unchanged. Local development server is shut down at handoff; restart with `python3 -m http.server 18765 --bind 127.0.0.1`.

### Active product-quality correction (2026-12-10)

User rejected83ae00b as finished product: technical foundation retained, product-quality continuation active. Read latest REPORTS section plus `art/quality/README.md` and `REFERENCE_DECISIONS.md`. New world uses `arcade/world.{js,css}`, original generated multi-layer art kit (no imported reference assets), one dock, independent live displays. `tools/build-routes.mjs` regenerates direct HTML. Don't revert to room.svg or marketing hero/card list. Current local server18765 is a task-owned Python process;8765 remains unrelated. New boop/wiggle score version2 isolated. Current continuation is NOT final V0 completion; soundtrack recordings, physical/network tests and remaining product critique are independent readiness concerns.

Latest quality work:66unit checks passed; Chromium and WebKit world coverage, actual game endings/rematches, persistent media/game switching, explicit bitbybit pause, state-preserving language and versioned scores verified. Final performance sample in `evidence/quality/performance-final.json`; earlier contended sample retained. Current room safety controls live in `#room-menu` (native details), not permanently expanded in stage-nav; tests must open the drawer as a user does. Explicit sound close is `#music-close`. Game background art lives beside room kit but is NOT room imagery; direct-play resource tests distinguish `boop-board`/`garden-board` from cabinets/room. Video `evidence/quality/video/arcade-to-boop.webm`. The only deliberate continuous RAF on world is its scenery; engines are stopped. Run tests serially when measuring performance on8GB Mac.

### Deployed quality checkpoint

- Runtime source:44087b3 (previous:3a04bdf,01a91ce).
- Preview:https://idkname-fhalhp1ks-nosey-dewdrops-projects.vercel.app (existing Vercel access protection retained).
- Deployment dpl_CRC8F7ZtVwyB2ajRzap8RQjQ9fEe. Protected browser verification passed7checks, source hash matched, no page errors. APIv2 GET200 verified without retaining player data or submitting scores/reports. Both old production origins returned200; neither deployed/renamed.
- Preview screenshots+verification:`evidence/quality/preview/`. Screenshot API scores were mocked empty solely to avoid retaining real player names; API contract checked separately. Authorization cookies were temporary and removed.
- Product-quality review remains distinct from engineering checks/public launch. Do not call V0 complete simply because this checkpoint passes tests. Next product decisions should be based on these actual screens and play, not another repeat repository audit.
