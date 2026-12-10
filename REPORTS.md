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
