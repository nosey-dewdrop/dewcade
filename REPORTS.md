# Verification and checkpoints

## Baseline — 2026-12-10

Environment actually available: local macOS ARM64, 8 CPU cores, 8 GiB RAM, approximately 22 GiB free disk (95% volume used). Node 26.5.0, Python 3.14, Chrome, Playwright caches, GitHub CLI and Vercel CLI available. This is not a newly provisioned VM. Existing user processes were left untouched. Three worker agents maximum; one browser test at a time.

Repositories: idkname at 270f9c4a7e8c0c720f4a4e49b7e51e31840a79bb; kelimezinciri at 95a10342a83a02d8166b1c1ee604fe959459408b. Both initially clean. Main implementation branch dewcade/v0. Original ucuca repository remains unchanged.

Baseline checks:
- bitbybit engine/difficulty/bot tests PASS. Randomized counts are not fixed acceptance metrics.
- SEO check PASS: 64 guide pages, 65 sitemap entries.
- Original two-context Chromium E2E PASS, including solo bot, difficulty, room, touch moves, prediction, swap, chat, fake media, live scores, AFK, spectator, game over/rematch, reconnect, public matchmaking and mutual render consent.
- ucuca 10/10 unit tests PASS and TypeScript noEmit PASS. No lint configuration exists.
- Both original live domains returned HTTP 200 via curl. Web search fetch could not render them.
- Original screenshots: evidence/baseline/. E2E uses local static client and existing relay with test isolation; not a physical-device or separate-network test.

Important inherited limitations: client-trusted scores, mixed legacy difficulty, STUN-only media, two active app seats despite relay allowing 16 guests, missing server message limits, stranger media render gating rather than transmission gating, no block/report UI. V0 is not complete until the relevant issues and all acceptance criteria have been verified.

## First arcade and game album — 2026-12-10

Original procedural pixel room selected from three distinct studies; independent reviewer favored attic warmth/readability over glasshouse uniqueness and record-shop music alignment. Cabinet hardware, plants and restrained wear refined after critique. Source generator, palette, hashes and provenance tracked. Artwork is original project artwork, not copied Stardew/Habbo assets. No Canva output was required; deterministic code-native pixel art was the efficient selected tool.

Implemented four lazy direct game routes, optional clickable world, Quick Play, original bitbybit DOM/motor and compatibility keys, pinned ucuca pure modules, boop moving-gate co-op/versus rally, wiggle shared garden. Audio manifest intentionally empty. Room bridge retains transport/media while suspending old game. Original 64 guides rebranded; sitemap now 69 URLs. New score prefix preserves legacy files and separates game/mode/difficulty, always unverified.

Verified before first code checkpoint:
- 30 new unit/contract/security/API tests pass (mocked Blob, DOM/transport doubles; no production score writes).
- Original engine and SEO checks pass.
- Desktop/mobile Chromium smoke: 30 checks pass, actual game inputs, no uncaught JS. evidence/v0/smoke-results.json.
- Two-context room switch: 13 checks pass across all four games, unchanged room/players/RTCPeerConnection, actual shared inputs/chat, fake audio energy and camera, suspended bitbybit locks. evidence/v0/room-switch-results.json.
- Static Python server cannot serve API handlers: observed /api/scores 404s are recorded, not counted as API integration success.
- Initial JS gzip sample: world shell ~6KB; bitbybit dependencies ~40KB. English ucuca dictionary initially 474KB gzip by itself, over 200KB initial JS goal; optimization under evaluation. Local ready-control timings recorded in smoke JSON do not establish real-network first-move or 60fps targets.

New room creation/leave/block and broader invitation preservation tests are follow-up gates. Production relay has not been replaced; rate-limit changes currently exist only in source/tests. STUN-only limitations and physical-network validation remain open.

## Together / performance hardening — 2026-12-10

Checkpoints pushed: `2f2e6d4` (lossless canonical dictionary export) and `fd7af64` (room lifecycle, consent, preview relay, direct routes and QA harnesses). Secure preview for fd7af64: https://idkname-9fxleyg7h-nosey-dewdrops-projects.vercel.app (Vercel account protection retained). Initial 138ea48 preview: https://idkname-amfmtyqgx-nosey-dewdrops-projects.vercel.app. Authenticated CLI confirmed route HTTP 200 and categorized scoreboard response; unauthenticated requests redirect to Vercel login.

Independent review led to actual fixes: late ucuca spectator synchronization; back-button history; lost Quick Play intent; async legacy-load render leak; room epoch reset; stale reconnect cancellation; offline solo invitation creation; bounded malformed state and message validation; ready/chat/reaction amplification throttles; immediate withdrawal of suspended live scores. 12,000 real engine snapshots (including clear animation states) passed boundary validation tests.

Dictionary export preserves the exact full canonical word and hint order. EN data gzip 251,856 bytes, TR 62,414; executable dictionary loaders remain tiny. Source parity and corrupt-data/retry tests pass. Historical mixed score files remain untouched; new shell rounds no longer append to old mixed local/API score streams. Legacy tables explicitly disclose mixed difficulty and unverified status. New category-specific result records remain unverified.

Performance: evidence/v0/performance.json and test/performance.mjs. Desktop Chromium, fresh contexts, 4x CPU slowdown, 10 Mbps down / 2 Mbps up, 40 ms latency. First verified actions: bitbybit 1.695s; ucuca EN 1.586s / TR 0.999s; boop 0.965s; wiggle 1.298s. World links ready 0.466s. Observed 5-second RAF cadence 59.4–60.0 FPS. JS gzip under 49KB on all tested routes; EN JS+dictionary still over 200KB. Direct routes do not fetch the room image. Twelve transitions retain only expected active render owner; world after transitions has zero RAF and three intentional session intervals (heartbeat, live, scores). This is not a full heap/listener leak proof, physical device benchmark, or CDN speed measurement.

Final original bitbybit E2E passes against hardened preview relay, including transmission-level stranger consent, old game behaviors, AFK, spectators, reconnect and matchmaking. The earlier failure expected a connection before mutual consent; that assertion was updated to test the new required no-transmission behavior, not removed. WebKit phone suite passes with actual QR pixel decoding, joining, touch input and no horizontal overflow; pad bottom654 in 390x664 viewport. Logs and screenshots: evidence/regression/. These remain simulated devices on one machine.

Music contract tests (5) pass: empty real manifest produces no fake tracks, playback only after click, no initial source/download, independent volume, safe track change and permission metadata validation. No actual recording supplied; no soundtrack playback on physical hardware claimed.

## V0 review candidate — source be1f235

Final combined unit/contract/security suite: **54/54 pass** (evidence/v0/unit-results.log). Original engine is included. Route generation (4), guide generation (64/69 sitemap URLs), canonical dictionary hashes and whitespace checks pass. Browser checks: 30 smoke, 6 invitation/preservation/history, 13 room-switch/media, 9 reporting/responsive/privacy, plus original E2E and WebKit phone suites. No actual reports were submitted; report tests intercept requests or mock Blob. Automated score POSTs are disabled to avoid filling real tables.

The duplicate ucuca snapshot race was a real defect: the captured trace shows a filled draft, two identical initial chain messages, then an empty submission. Pending canonical-word and round-ID handling now preserves newer drafts and clears only matching accepted submissions or intentional resets. Unit regression and final browser rerun pass. Before-fix evidence is retained with explicit filenames; final result JSON files are the current status.

Reporting is an extension of the existing private Blob store, not a new service. It records only room code, allowlisted reason, server time and unverified status. No chat, media, text explanation, usernames or IP logs. Public reads are unavailable. Reports require manual owner review in private Blob; no automatic moderation/identity system is claimed. Blocking closes the current peer and seals the host room; without persistent identities it does not ban a person across new rooms. Room/media controls remain visible while browsing the salon or records, so an active camera never loses its controls behind a hidden game.

### Milestone evidence

| Gate | Source checkpoint | Evidence |
|---|---|---|
| M0 baseline | 056b5fd | evidence/baseline; original engine/SEO/E2E; ucuca unit/type checks |
| M1 visible arcade | 138ea48 | three art studies, independent critique, desktop/mobile salon screenshots; first protected preview |
| M2 game album | 138ea48 | four direct routes; actual keyboard/touch/dictionary tests |
| M3 together | fd7af64, be1f235 | shared room/media, invitation/QR, reconnect, abuse controls, final room-switch logs |
| M4 polish | 2f2e6d4, be1f235 | dictionary compression, audio contracts, metadata, source art, mobile/English/Turkish |
| M5 review candidate | be1f235 | 54 tests, browser suites, measured performance, protected preview and pushed source |

### Remaining limits, not silently passed

- No physical iOS/Android device or independent-network test. WebKit/Chromium mobile profiles are lab simulations.
- STUN-only media may fail on restrictive NAT/firewalls. TURN researched but no paid service provisioned. Game networking remains separate.
- No actual soundtrack recording supplied; empty manifest and playback contract are ready, with no invented credits.
- English full dictionary data is ~252KB gzip; combined JS+data exceeds 200KB, while executable JS stays below budget. First action met the 5s lab goal.
- Scores are client-submitted and unverified; rate limits are not anti-cheat. No tickets/rewards economy exists.
- New API POST persistence is tested against mocked Blob; authenticated preview GET was checked against actual Blob. No synthetic live scores or reports were written.
- Repeated-switch RAF/timer inspection passed; a comprehensive physical-device heap/listener leak audit is not claimed.
- Working-name conflicts (especially boop and little orbit) are recorded in art/NAME_RESEARCH.md. Confirmed names unchanged; no trademark clearance claimed.
- Initial art passed comparative review and was refined; final aesthetic approval is subjective. Original soundtrack and real-user field measurements remain future inputs.

No V1/V2/V3 systems were implemented. Original ucuca checkout remains clean and both original production domains remain in place. This is a reviewable V0 preview candidate, not a production promotion or a claim that the limits above have disappeared.

Final protected-deployment browser check (be1f235): root and ucuca/boop/bitbybit routes returned200; real word, paddle and block inputs succeeded; no console/page errors. Only salon and fresh ucuca screenshots retained; no real scoreboard data retained. Temporary authentication cookie jar deleted. evidence/v0/preview-results.json records the exact deployment URL.

Follow-up source checkpoint 01e5052 stops archive/live score GET polling while bitbybit is suspended, while still sending the final withdrawal of an advertised live row. One focused production-function test passes (evidence/v0/suspended-polling.log), in addition to the54-test combined suite. The room heartbeat remains available for media/session continuity.

Final preview for source01e5052: https://idkname-j3a0sh4hb-nosey-dewdrops-projects.vercel.app . Vercel READY; authenticated download of app.js returned200 and exactly matched the local source hash (evidence/v0/final-deployment.json). Protection remains enabled. Both original production URLs returned200 after all previews. No production promotion occurred.

## Product quality correction: dewcade/world, 2026-12-10

The owner rejected the V0 look: "We are not building a website with pixel art. We are building a pixel art game world that happens to run on the web." This branch keeps all V0 infrastructure (rooms, invite/QR, media, registry, scores, lazy loading, tests) and rebuilds what players see and play.

What changed:
- **Studio kit:** one hue-shifted palette, hand-authored text-grid sprites (a different technique from the earlier rectangle generator), two bitmap fonts, integer device-pixel scaling, synthesized sound effects with one mute switch, shared pixel UI (wood-framed panels, key caps, plates, segmented choices) and shared title/pause/result cards with a character-art slot.
- **World:** the landing page is gone. The root is a full-screen 3/4 top-down room, Stardew-style: 16px tiles, rafters, four machines that each have their own silhouette, live attract screens, a visitor you click or walk with arrows, a cat you can pet, a rain window, a jukebox, light pools, and chalkboards showing real device scores. Phones get their own composed room. Clicking a machine walks the visitor there, zooms into the screen and fades into the game.
- **Shell:** in the room, keys are wooden signs hanging from the ceiling. On the stage there is one bar (back, game menu, room code, invite, sound, language) and the game runs inside its cabinet screen under a marquee. Native selects are replaced by a pixel game menu and segmented choices. The room bar and chat stay in the room while you are in a room. Records are a chalkboard wall. Invite from the room asks which machine first. Opening the game menu pauses play.
- **Games:** boop is a lily-pond rally with two critters, separate co-op (shared hearts, levels) and versus (turtle, bot difficulty), and the gate reworked from measured misses. wiggle is a cottage garden with two caterpillars, fruit, blooming stages, a together bonus and idle-partner steering. ucuca is a game now: fuse, vs-bot and free-chain modes, hearts, pause and results. Its 100-word cap is removed (per-move deltas of 143 bytes or less, chains up to 5,000), and keyboard-safe normalization plus an everyday-word allowlist cut false rejections (EN 11/251 → 0; TR 30/303 → 26, the rest need an upstream rule decision). bitbybit has pause with the bot, mode-card start screen, a room-aware lobby, a board that fills the screen in a small room, and no developer text.

Independent critique, round 1 (fresh agent, played every surface): PASS for room phone, boop and wiggle; FAIL for the rest. Every listed defect was assigned and fixed.

Round 2 (a new fresh agent): PASS for room desktop, room phone, the transition, all four games, and the pause and result screens. FAIL for records and invite/room. Fixed after round 2:
- Invite links now open the room's own game, and guests join through an arcade join card instead of bitbybit's form. There is one invite ticket.
- The chat is restyled as the room's walkie-talkie.
- Records show modes and levels in the player's language.
- There is one way to the jukebox.
- Nicknames no longer reuse character names.
- Bot and pause wording is clearer.
- The camera follows the visitor.
- A real defect found while checking: the CRT power-on scaled the game box, so a game mounted during it (e.g. boop entered in a room) measured a 3px box and kept a sliver canvas. The effect is now an overlay; the games are never transformed.

Still open from round 2: the friend's visitor does not appear in the shared room (needs a presence message), and the stage bar is still a bar rather than part of the cabinet.

Verification at `689f812`, rerun green at `57b6e4e`: unit/contract/security 72/72; engine and bot test; routes, SEO (64 guides, 69 sitemap URLs) and pinned ucuca core checks; browser smoke 30/30 (desktop and phone, real inputs, no page errors); room switch 13/13 (two contexts, fake media); report flow 9/9; invite preservation 6/6 (QR pixels decode); original two-browser e2e passes; throttled performance (4x CPU, 10 Mbps): first action room 0.7 s, bitbybit 1.5 s, ucuca 0.8 to 1.6 s, boop 1.6 s, wiggle 3.4 s (including the 2.2 s countdown); 12 switch cycles keep one engine. Before and after screenshots: `evidence/world/`. Preview (Vercel account protection): https://idkname-b4x5sqx5r-nosey-dewdrops-projects.vercel.app (source 57b6e4e). Production and `main` untouched.

Status, tracked separately:
- **Engineering completion:** the correction is implemented and all automated suites pass. It is not yet merged into `dewcade/v0`.
- **Product review readiness:** ready for the owner to play on the preview. The aesthetic verdict is hers. The independent critic is a proxy, not acceptance.
- **Public release readiness:** not ready. Still open: no physical iOS/Android or separate-network test, STUN-only media (TURN not provisioned), no real soundtrack files, the English dictionary at 252 KB gzip, and client-trusted scores.

## Arcade grows, and dewcade goes live (2026-12-10, late)

Damla's additions, in her words: photobooth ("photobooth nerde", then "şimdi başla"); invite a friend into the arcade itself ("arkadaşımı arcade çağırmak da olsun"); chess at the tea table ("masada satranç var satranç da oynayalım"); hamsilyon reworked into the arcade inside a fishbowl ("krillion ... onu da arcade ekle ... bir yere fanus koy", "estetiğini uydurmamız lazım arcadeimize"). Plus visual corrections: games fill the screen (the marquee, the thick frame and bitbybit's scenery are removed), bitbybit in rich living palettes (plum night is the default, her pick), record cards as per-game shrines, and no em dashes in visible text.

Built and verified:
- **Photobooth** (`games/booth`): countdown with pose prompts, a four-frame strip in game-themed pixel frames, an optional palette pixel filter, save as PNG. In a room both faces share each frame. No image leaves the device. Unit tests 8/8.
- **Chess** (`games/chess`): full rules (perft matches at the start position, Kiwipete and three more positions), a bot in a worker (hard ≤ 300 ms per move), room play with host validation. Unit tests 23/23.
- **hamsilyon** (`games/hamsi`, `api/hamsi`): the same rules and question bank in a fishbowl, with its own signed-token API (`HAMSILYON_SECRET` set in the dewcade Vercel project). The question bank is not publicly downloadable.
- **Shared arcade**: the room can stand in the arcade (`game: 'arcade'`). Each player sees the other's visitor and chat bubbles; the host taking the room back to the arcade brings everyone. Two-browser check passed (both visitors visible, the bubble shown).

Live: https://dewcade.noseydewdrop.com (Vercel project `dewcade`, production deployed from a clean worktree of committed `dewcade/world`). GitHub repo renamed to `nosey-dewdrop/dewcade`. The relay `dewcade-relay-preview` admits the dewcade origins. The old https://idkname.vercel.app (old bitbybit, project `idkname`) is untouched.

Verification at a9ca38f: unit 111/111, engine, routes (7), SEO (72 sitemap URLs), pinned ucuca core; browser smoke 30/30, room switch 13/13, report flow 9/9, invite 6/6. On the live domain: every route 200, chess/booth/hamsi load their start cards with no page errors, and the hamsi API answers.

Still open: physical phone and separate-network tests; TURN; real soundtrack files; the photobooth with real cameras in a real room; hard chess bot strength; resign in friend chess games.

## Playing together for real (2026-12-10, night)

Damla played with a friend on the live site. Fixed from that session and from a two-player playtest agent:
- A refused room switch left the world zoomed into a machine (the jukebox and hamsilyon were missing from the room's allowed games). It now zooms back out. Either player picks a machine or a game, and the host's client follows the guest's pick.
- In every game either player starts, restarts, picks the mode and pauses. The host's client stays authoritative and checks every request. A guest returning to the arcade brings the room along, and a guest whose host left is told so.
- hamsilyon in a room is a together dive: the same seven questions, the friend's diver at their own depth, answers revealed side by side, both scores at the end. Tokens and answers are not sent early.
- The jukebox is a synthesizer: a step sequencer (lead, bass, pad, drums), live recording, knobs, press to vinyl, a shelf with hearts, remix and report, and `api/tunes.js` on Blob. Audio timing held over two minutes with no drift.
- dew (the girl, Damla's look) hosts by default; a friend arriving by link comes as the boy. Looks are chosen per device and sent with presence.
- The chess captured-piece trays, the rookie level and helper assists, and a hamsilyon bank of 419 questions and 88,222 answers (generator in `tools/hamsi/`). Two names are blocked from any answer list.
- dewcade is on the portfolio: https://noseydewdrop.com/projects/dewcade/

Verification at 5c5ced0: unit 134/134, engine, browser smoke 30/30, room switch 13/13, report flow 9/9, invite 6/6, plus two-browser checks on the live domain (invite to the arcade, join, presence, chat bubble).
