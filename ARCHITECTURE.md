# V0 architecture

Preserve: static vanilla JS / Canvas block engine, bot, websocket relay, WebRTC, original Blob records, QR, guide generation; Expo/native ucuca remains its own application.

Polish: names, accessibility, warm art, scoped game UI, independent metadata.

Extend: lightweight lazy game registry, same-document game lifecycle, room-owned selection and epoch-scoped messages, result metadata and local records, soundtrack manifest.

Fix: server input limits, null messages, stale game packets, simulation/render cleanup, score category boundaries, media consent, malformed local records.

Replace: no framework, repository, backend or domain replacement authorized or justified.

The world does not load game JS. bitbybit DOM and dependencies load only on demand from bitbybit.html. It stays mounted after use because it owns the inherited room and media connection; DewSession suspends its simulation, RAF, demo and held input during another game. Other adapters own their listeners and RAF and release them on destroy. Host selection carries a game and monotonically increasing epoch. Only the active game's adapter handles payloads, with game-specific schema checks.

ucuca pure modules are deterministic exports pinned to upstream commit; tools/sync-ucuca.mjs verifies hashes. No hand-edited duplicate rule set. Dictionaries import only in ucuca. Original ucuca origin's local records cannot be read from a different origin and have not been migrated.

Room supports the existing two active participants plus spectators in this increment. Relay capacity is not advertised as implemented remote player capacity. ucuca's canonical local pass-and-play plans must not be mistaken for online six-player implementation.

Audio tracks are empty until permissioned recordings arrive. No music is downloaded at entry. Music, bitbybit effects and microphone are separate controls.
