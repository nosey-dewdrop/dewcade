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

## Product-quality continuation — 2026-12-10 (from83ae00b)

The previous checkpoint is a technical foundation, not a finished V0 product. Engineering completion, product review readiness and public release readiness are now tracked separately. No V1–V3 systems added; production domains/main unchanged.

Implemented first quality pass: original generated attic shell + independently composited, physically distinct cabinet sprites; live attract displays; responsive two-row phone composition; optional world with inset HUD and reduced-motion support; one shared game dock; ucuca letter desk/feedback/long-chain bounds; boop felt arena/character paddles/serve breathing room/co-op gate vs open competitive court; wiggle original garden perimeter/fruit/connected character bodies; synthesized original effects with a separate volume control; scoped bitbybit cabinet/HUD/viewport fit.

Actual inspection rejected initial sparse garden, crowded mobile navigation, tiny bitbybit board and website-like world toolbar. Iteration2 addresses those concrete faults. Evidence lives in `evidence/quality/` (before, world iterations, game iterations, word-studio, integrated). Art kit source/export/provenance and three distinct studies are in `art/quality/`; runtime manifest in `assets/dewcade/quality/manifest.json`. Generated artwork is not described as hand-drawn. No protected reference assets imported.

Verified so far:59unit tests passed; engine random/bot tests passed; canonical ucuca digest/export check passed;64guide/69route sitemap check passed; integrated desktop+390px Chromium smoke30checks passed (real controls, actual pieces/word acceptance/paddle/snake movement, repeated switches, no overflow or uncaught JS errors). These browser profiles are not physical-device tests. Room/media regression, manual bitbybit pause, fresh performance and protected preview still being completed at this checkpoint.

Scores for changed boop/wiggle rules use gameVersion2 with isolated `results/v2/` keys; old `results/v1/` remains readable and untouched. ucuca's100-word cap was adapter/API policy, not canonical rule; now up to1000 submitted words subject to12500UTF8-byte state bound, with latest100 rendered and full bounded chain retained. Both active-player limit and canonical dictionary coverage gaps remain explicit. Roots-only dictionary rejects some legitimate forms/modern words; no divergent hand-edited export was introduced.

Environment rechecked: local8GB Apple Mac, not VM. Parallels Windows entry invalid; no usable VM verified. At most3 specialist production lines and one sequential browser process; no heavy local models installed. Existing user processes untouched.

### Integration corrections after3a04bdf

Read-only independent integration review found and corrected direct-route SSR hiding (new aria-label invalidated the exact-string builder), room safety controls hidden on records, and stale legacy language after changing language from another game. Boop/wiggle manual-pause and language-state preservation fixes are being added and tested. These are reported as found bugs, not masked as successful tests.

Explicit bitbybit manual pause now uses a validated optional boolean in existing host snapshots, separate from connection/AFK pause. Both players see a pause panel; only host can resume. Chat remains active, and resume cannot bypass a disconnected partner. Five real two-context browser assertions passed, including390×664 guest-panel fit, with no page errors; source test `test/manual-pause-browser.cjs`, artifacts under `evidence/quality/word-studio/`. Mock-camera room-switch regression13checks passed across all four games with the same connection retained; no physical or cross-network claim.

Actual boop/wiggle game-over and rematch play-through passed using normal inputs/canvas observation and local result recording. Initial test tried to wrap the frozen session API and failed as a harness mistake; corrected test does not mutate gameplay state. Outcomes: boop16returns/0lives, wiggle1bite, both rematch score0. `evidence/quality/game-endings/` retains screens and report.

### Final quality verification and readiness

- Three meaningful game-art iterations: original sparse procedural court/plot → framed garden and character bodies → original generated material backdrops matching the room, with dynamic characters/ball/gates/food still independently rendered. Backdrops53–55KiB each, lazy by game. Cross-studio screenshot critique drove changes; this was not an external human preference study.
- Final integrated desktop/390px smoke30checks passed after backdrops. Manual-pause5checks, persistent room/media13checks, world/input/sound/layout12checks each in Chromium and WebKit passed. WebKit profiles are browser emulation, not physical Safari devices.
- New live continuity browser checks confirm language updates without replacing either canvas, paused state retained through tab interaction, hidden legacy language synchronized, and visible safety controls on records. Headless Chromium did NOT report `document.hidden` during bring-to-front; actual hidden-state resume logic is verified by adapter lifecycle unit tests, not falsely claimed as an observed browser visibility event.
- Performance: `performance.json` retains a contended run (TR ucuca5807ms fails5s). `performance-final.json` repeats with no concurrent test workload: complete world art decoded861ms; bitbybit first real drop1715ms; ucuca valid word EN1747ms/TR1007ms; boop input1065ms; wiggle input1320ms.4×CPU,10Mbps,40ms latency, cold contexts, local server. JS gzip10–52KiB, EN dictionary separately251856bytes/TR62414bytes. All final sample RAF cadence60fps; this is scheduler/lab sampling, not device guarantees.12switches retained exactly the expected active game owner; returning world leaves only its scenery RAF plus owned persistent legacy service intervals. No claim of zero total timers.
- Tests caught and fixed an overlapping sound drawer with no touch-close control; panel now has explicit close and Escape, and wraps at320px. A WebKit asset-isolation assertion initially classified the new boop backdrop as room art; the filter was corrected to distinguish game-only art, then passed.

Engineering: validated checkpoint with four playable games and persistent shared session. Product: substantially revised world/game identity, ready for actual product review; aesthetic approval is not inferred from automated checks. Public release: NOT signed off. Still missing physical devices/different networks, TURN coverage, actual approved soundtrack recordings. Canonical dictionary still roots-only with known omissions (e.g. internet, çevrimiçi and inflected forms); active room participation remains two players. These are documented limitations; future V1–V3 roadmap remains unchanged.

Final small-screen correction: connected-room actions moved into an always reachable native-details room drawer, with compact invite label; this restores board space instead of wrapping safety buttons into multiple toolbar rows. Records/world retain the drawer. Repeated pause5checks and report-drawer9checks passed, including320px layout, reachable media controls, mocked minimal report payload, disconnect and sealed-room behavior.66unit tests passed for the integrated mechanics/API/lifecycle changes. No real report was sent.

### Preview checkpoint —44087b3

https://idkname-fhalhp1ks-nosey-dewdrops-projects.vercel.app — READY, protected preview (not production). Authenticated browser verified7checks: complete world, exact deployed-shell/source match, four independent game routes and actual inputs,390px layout. No page errors. Version2boop score GET returned200 with correctly separated unverified category. Screenshots/metadata in `evidence/quality/preview/`; no player data or bypass credentials committed. Both existing production addresses returned200. Commits3a04bdf,01a91ce,44087b3 pushed to dewcade/v0; main unchanged.
