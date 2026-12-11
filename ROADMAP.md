# Delivery gates

- M0 baseline: source/history/feature review, unit tests and original browser suite recorded.
- M1 first visible arcade: three art studies, independent critique, selected runtime room, bitbybit direct path, browser evidence, preview.
- M2 game album: ucuca canonical integration, playable boop/wiggle, desktop/mobile control checks.
- M3 together: same-room switching, replay/reconnect/media, schema limits, categorized scores.
- M4 polish: audio intake, localization, SEO, accessibility, records, production asset quality.
- M5 release candidate: regression, independent security/code/art review, measured performance, preview and push, unresolved issues explicitly recorded.

V0 incomplete until all directive acceptance criteria hold. No V1/V2/V3 implementation before then. Later: V1 booth/photobooth/music sharing; V2 optional identity and server-verified tickets/collection; V3 avatar world and more games.

## Later: Damla's list (11 Dec 2026, "sonra yaparız")

In her order. Nothing here is started.

1. Many people in one arcade. Today the host's browser is the hub: 2 players, plus up to 12 watchers who are not drawn in the room (relay cap is 16 sockets). Plan: the room Durable Object owns positions; each client sends its position at most 8 times a second, the server sends one batched snapshot about 10 times a second, and clients interpolate (the existing peer easing). A room holds 20 to 30 people; when full, a second arcade instance opens.
2. Accounts, optional, so everyone keeps their avatar. Passwordless (email link or passkey); guest play stays open. On top of accounts: friends, sweethearts kept across devices, online status, and friend and sweetheart requests that arrive live. Data in Cloudflare D1, presence over one open connection per person.
3. Coins and drinks. Earn coins in games, spend them in the arcade (a shop), and drink a drink that shows on the avatar.
4. Voice and camera for groups: direct peer links work for 2 to 4 people; more needs a media server (Cloudflare Calls).
5. More cute things to hold and more variety in the wardrobe (she asked for "köpek, balon vs" and more of everything).
6. `dewpix`, a CLI that makes pixel assets without Claude: prompt to a local image model with a style LoRA trained on our own sprites, then snap to the real pixel grid, lock to the project palette, and print a PNG plus a text grid for `art.js`; the palette is a parameter so other projects can use it. In-game "prompt to item" uses a parts library and a small local model that only picks parts and colours. Damla: start in 1 to 2 days on the rented Mac, move to her new 64 GB Mac when it arrives. Measured 11 Dec: the rented Mac has 16 GB, Apple M6 with a 12-core GPU and only 11 GB free disk, but FLUX.2 klein 4B in 4-bit (4.3 GB, run with mflux) is already there for fablemimi's video work under a memory guard, so dewpix can start generating with it without freeing disk; training a style LoRA on it there is untested. The LoRA trained there for fablemimi was a text LoRA (mlx-lm, rank 16, 130 iterations on a base of about 2.7 GB in `~/tarot-depo`), not an image one; for 32 px items a small image model is enough, so a first style LoRA can be tried there too, while Flux-size training waits for the 64 GB Mac.

## Current checkpoint

M0–M4 implementation and lab checks are present; M5 review candidate source is be1f235. REPORTS.md maps each milestone to commits and actual evidence. Production has not been promoted. Remaining physical-network/media and field validation limits are explicitly listed there. Continue from this candidate; do not restart audit or begin V1 before acceptance of the V0 gates.
