# dewcade art direction

> Current direction, quality continuation: the previous procedural640×360 room remains historical source. Active product art is the original generated attic kit in `art/quality/`, independently composited by `arcade/world.js`, with a viewport-sized world, four different physical cabinets, live screens, sleeping-cat decoration and responsive furniture placement. Three genuinely different perspective studies, sources, prompts, reproducible exports and critique criteria are recorded there. This is not a hand-drawn tile-map claim. Product aesthetic completion requires actual screen review, not passing tests.


Three original studies are rendered in `art/studies/contact-sheet.png`. They share an authored palette and cabinet construction but compare genuinely different spaces, lighting and layout. They are visual studies, not three implemented UI themes.

| Study | Warmth and identity | Interaction and mobile | Production and growth |
|---|---|---|---|
| **Attic workshop — selected** | Terracotta timber, faded woven rug, blue-green sofa, curtained window, records and a shared table. Warmest and most lived-in. A small arcade made by people, not a public amusement chain. | Four unobscured machines form one readable row. Best direct mapping to four accessible links. On narrow screens retain a legible game list or allow optional room exploration; never shrink text into the picture and call it usable. | One restrained furniture kit; easy to extend along a room edge. Highest immediate coherence with the requested cozy world. |
| Moonlit glasshouse | Garden arcade behind old greenhouse glazing. Cooler, quieter, distinct from rustic farm interiors. The broad moon and vines set a different mood. | Strong silhouettes, but cooler cabinet/background contrast is weaker. The dark upper wall leaves useful space, though vines can become visual noise. | Requires a separate glass and foliage kit; seasonal expansion easy. Less intimate and less warm than the chosen direction. |
| Record-shop aisle | Two rows around a central record bin, albums lining the walls. Strong independent-studio/music identity. | Genuine spatial exploration, but front machines visually crowd back machines. Cropping to mobile would hide parts of the album; weaker first-use clarity. | Useful reference for later listening areas. More arrangement variants and occlusion handling than V0 needs. |

Selection is a production judgment, not a claim of user testing. Independent visual critique remains a release task; this author’s comparison is not independent review.

## Rules used in the first product asset

- Front-facing cutaway; cabinet tops reveal a small consistent depth. Left/top light, right/bottom cast shadows.
- Authored integer pixel geometry at 640×360. No gradients, blur, glow, emoji, photographic textures or copied commercial assets.
- Timber supplies warmth; cabinet accent colors distinguish bitbybit (rose), ucuca (leaf), boop (teal), wiggle (ochre). Deep slate screens tie them together.
- Room is decoration. Window, sofa, records and plants have no implied navigation or unavailable features. Real interactive elements belong to the HTML accessibility tree.
- `dewcade` and the game names use lowercase authored pixel letterforms. Other small decorative captions are not essential navigation.
- Keep Jersey 15 from the existing licensed vendor directory for readable UI. Do not rasterize instructions, scores or controls into artwork.
- The soundtrack corner is a visual reference; no fabricated track or artist metadata appears in the image.

## Delivery and verification

Source: `tools/art-build.py`. Rebuild using Python 3 and Pillow. It exports SVG and optimized PNG from the same geometry, plus a contact sheet and manifest. Runtime downloads only one room representation. Exact sizes/hashes are in `assets/dewcade/manifest.json`; art is below 10 KB gzip at this checkpoint. Raster output has been opened and visually inspected. Browser integration, mobile interaction and performance require the application owner’s tests.

Coordinates in 640×360 space: bitbybit `(126,116,78,134)`, ucuca `(228,116,78,134)`, boop `(330,116,78,134)`, wiggle `(432,116,78,134)`. Percent positioning uses x/640, y/360, w/640, h/360. Visible labels and independent keyboard-focusable actions should accompany image hotspots. Preserve all four direct-play routes independently of room navigation.

## Refinement after independent critique

The orchestrator relayed independent criticism of repeated cabinet and plant shapes. The next export gives bitbybit a second colored control and worn side strip, ucuca a little instruction-card holder, boop paired speaker grilles, and wiggle a green service window. Two low ferns replace repeated upright plants on the left. A few floorboard repairs and restrained scuffs add age while preserving the same light direction, geometry, palette, hotspots and download budget. This is a refinement of the selected room, not a new feature system. The revised PNG was visually inspected; browser screenshots taken before this export show the prior decorative details.

## Independent review

A separate repository/product reviewer inspected all three studies and the runtime image. Attic was preferred for warmth and cabinet legibility; glasshouse was more original but cooler and costly; record shop connected strongly to the album concept but had more occlusion/crop risk. Reviewer explicitly described selected art as a credible first arcade, not final indie-game art. Requested cabinet hardware variety, plant silhouettes, contact shadows/wear, mobile 44px targets and reduced-motion-aware life. Hardware/plants/wear and mobile target refinements were applied. Final visual depth and living animation remain polish gates.
