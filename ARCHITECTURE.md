# V0 architecture

> Quality continuation: the shell now owns one shared in-game dock and a separate optional world renderer. Attract-screen drawing is scenery (12fps drawing, one RAF scheduler) stopped outside the world/hidden tabs; direct pages skip room imagery. `results/v2/` isolates new boop/wiggle rules from previous unverified v1 records. ucuca retains canonical rules but supports up to1000 submitted words under12500UTF8 bytes and renders only latest100. Explicit bitbybit manual pause is separate from AFK/disconnection and host-authoritative.


Preserve: static vanilla JS / Canvas block engine, bot, websocket relay, WebRTC, original Blob records, QR, guide generation; Expo/native ucuca remains its own application.

Polish: names, accessibility, warm art, scoped game UI, independent metadata.

Extend: lightweight lazy game registry, same-document game lifecycle, room-owned selection and epoch-scoped messages, result metadata and local records, soundtrack manifest.

Fix: server input limits, null messages, stale game packets, simulation/render cleanup, score category boundaries, media consent, malformed local records.

Replace: no framework, repository, backend or domain replacement authorized or justified.

The world does not load game JS. bitbybit DOM and dependencies load only on demand from bitbybit.html. It stays mounted after use because it owns the inherited room and media connection; DewSession suspends its simulation, RAF, demo and held input during another game. Other adapters own their listeners and RAF and release them on destroy. Host selection carries a game and monotonically increasing epoch. Only the active game's adapter handles payloads, with game-specific schema checks.

ucuca pure modules are deterministic exports pinned to upstream commit; tools/sync-ucuca.mjs verifies hashes. No hand-edited duplicate rule set. Dictionaries import only in ucuca. Original ucuca origin's local records cannot be read from a different origin and have not been migrated.

Room supports the existing two active participants plus spectators in this increment. Relay capacity is not advertised as implemented remote player capacity. ucuca's canonical local pass-and-play plans must not be mistaken for online six-player implementation.

Audio tracks are empty until permissioned recordings arrive. No music is downloaded at entry. Music, bitbybit effects and microphone are separate controls.

## Preview isolation

V0 preview uses `dewcade-relay-preview.damummyphus.workers.dev` with its own Room/Lobby Durable Objects, defined in relay/wrangler.preview.jsonc. Original `idkname-relay` and its active rooms are untouched. New relay source limits and protocol checks are deployed only to this preview worker. Initial deployed worker version c342770d-bc0b-4184-b540-7acb4a4039c5. HTTP health response requires an allowed browser Origin by design.

## Media connectivity boundary

Existing media uses STUN and direct WebRTC. Symmetric NAT, restrictive firewalls and UDP-blocking networks may need TURN; game messages still use WebSocket relay independently. Reference: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Protocols. and https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity.

Cloudflare Realtime TURN is a candidate because it avoids running another VM. Its current FAQ reports a 1,000 GB free tier; usage pricing and allowance must be checked when enabling: https://developers.cloudflare.com/realtime/turn/faq/ and https://developers.cloudflare.com/realtime/sfu/platform/pricing/. No TURN service, paid plan or credentials were provisioned. A proper integration needs server-generated expiring credentials, usage caps, and separate-network testing; never embed a long-lived TURN secret in the client. Direct failure remains explicitly reported by the existing UI.

Product counters are device-local aggregates (direct/world entry, invite action, game switch, result) in dewcade-measures-v1. They contain no user IDs, names, messages or per-event history and are never transmitted. They do not provide cross-user retention or a global analytics dashboard. Browser performance evidence is test data, not user metrics.

Reports use the same private Blob service under reports/v0/. They are structured, unverified room-code/reason/time records with no public GET endpoint or automatically captured personal content. Owner review is manual. Blocking is session-scoped; no cross-room identity ban is claimed. Legacy mixed score records are read-only from the shell; new results use isolated category prefixes.
