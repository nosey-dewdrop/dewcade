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
