# dewcade — world art production, quality continuation

Created 10 December 2026 on `dewcade/v0`, following the product-quality correction. These assets replace the first procedural cabinet family for the new world composition; original art and its reproducible tool remain intact.

## Three genuinely different directions

These are original generated studies, not screenshots or copied assets from reference games. They were produced in separate built-in image-generation calls and visually inspected.

| Direction | Composition and perspective | Warmth / originality / family | Interaction and mobile | Cost and extension |
|---|---|---|---|---|
| `attic-study.png` | Orthographic cutaway, wide horizontal rear wall, center rug, domestic peripheral spaces. Visible furniture tops; spatial depth without isometric occlusion. | Strongest intimacy: rain-blue windows, lamps, worn joinery, textile, tiny repair objects. Four different cabinet silhouettes can still share material craft. | Independent furniture can be rearranged into two rows on portrait screens. Large readable screen surfaces. Empty shell supports screen and atmospheric animation. | Separate room, cabinets, and runtime effects; economical extension without redrawing every interaction. Selected. |
| `courtyard-study.png` | True isometric diamond room, radial paved center, diagonally facing machines around perimeter. | Most distinct architectural identity; warm brick, mosaic and evening light. More public than intimate. | Foreground machine is much larger than rear; mobile crops cause occlusion and lose objects. Would require camera movement or a second composition. | More facing variants, depth sorting, and costly expanded walls. Useful future architectural vocabulary, not another implemented theme. |
| `station-study.png` | Strict side-on theatrical room, long platform, foreground rails, background fields through tall windows. | Strongest silhouettes and layered atmosphere. Railway departure/arrival metaphor is characterful but competes with the small personal arcade. | Excellent horizontal discovery; four full-size cabinets require scrolling on phones and hide immediate choices. | Natural parallax and linear expansion, but a substantially different navigation model. Not selected. |

The choice is a production judgement, not user testing. Independent browser critique and mobile verification remain necessary; an attractive background alone does not satisfy the world requirement.

## Reference research → implemented decisions

- [Stardew Valley media](https://www.stardewvalley.net/media/) and [saloon interior reference](https://stardewvalleywiki.com/File:Saloon_Interior.png): a place reads through furniture groups, borders, floor and useful negative space. Applied here as curtains/windows, a clear playable floor, textile softness, and peripheral domestic objects. No reference pixels were imported.
- [Eastward official media](https://eastwardgame.com/media/): official description identifies detailed environments and a combination of pixel artwork and lighting. Applied as distinct material wear, layered depth, cool exterior against warm lamps. Official page intermittently served a verification page during this session; do not claim a comprehensive playable inspection of Eastward. No game textures or lighting technology copied.
- [Littlewood official store](https://store.steampowered.com/app/894940/Littlewood/): town-building and furniture/structure placement make belonging spatial and legible. Applied as separate placeable furniture, readable silhouettes, and a room that can be recomposed. This V0 does not add town-building systems.
- The orchestrator's companion research covers Habbo's spatial room navigator, Sanalika's social room/mobile framing, Club Penguin's minigame locations, and Stardoll's full-screen room presentation. Their useful lesson for this art kit is that an object belongs to a place, while navigation remains an overlay inside that place. We do not claim to have logged into or played these services in this art task. Their copyrighted imagery is not included in sources or runtime.

## Runtime kit

`assets/dewcade/quality/room.webp` is an EMPTY 1536×1024 cutaway room, not a baked four-machine scene. Each cabinet is a separate RGBA sprite, independently placeable, focusable and animated by the world module:

- `bitbybit`: wide stepped rose wooden cabinet, dual controls, block mosaic.
- `ucuca`: sage letterwriter desk, paper stack, integrated task light, keyboard and drawer; different desk silhouette.
- `boop`: cream/teal rounded pod, paired rotary controllers, speaker grille.
- `wiggle`: amber glasshouse cabinet, foliage framing, carved snake lower body.

Each has an empty dark screen for a live mini-canvas. `manifest.json` records normalized screen rectangles and original source crop boxes. Native exports have common 258px width, variable height preserving aspect ratio. Use nearest-neighbor display scaling; avoid arbitrary CSS perspective/skew on the furniture. Screens should stay clipped inside their windows and avoid leaf overlap. Main world implementation owns interactions, animations, reduced motion, mobile re-layout, and accessibility.

Suggested desktop placement: cabinet center x22%,41%,60%,79%; floor contact around y69%. Mobile should use two rows of independently positioned cabinets, rather than shrinking the entire scene to fit. These coordinates are starting points for browser review, not fixed design approval.

## Source, export, size and provenance

- `source/room.png` and `source/machines.png` are original built-in image-generation output, retained without destructive edits.
- Separate studies retain the outputs of three original generation calls. No external commercial game assets, fonts or brand marks were supplied to the generator.
- `export.py` crops the four atlas quadrants, clears only alpha values 1–2/255 (generator left saturated red RGB under almost-transparent edge pixels), resizes with nearest-neighbor to a common width, and writes optimized PNG plus pixel-identical lossless WebP variants.
- Room uses WebP quality 88. This background includes detailed texture; it is not claimed to be a mathematically restricted 24-color hand-pixelled tile map. The generated kit is a deliberate art-quality improvement with authored compositing and interactions, not a claim of hand-drawn provenance.
- Run `python3 art/quality/export.py` from the repository. Requires Pillow; no API key or regeneration is needed. Generation is not deterministic, but exports from the checked-in source are.
- At initial export, room was ~295 KiB, all four lossless WebP machines ~369 KiB combined; corresponding PNG alternatives ~491 KiB combined. Direct play should not download the room/kit. Manifest holds exact byte sizes and SHA256 values.
- Project-original generated art, no third-party asset license obligations identified. This is a provenance record, not a guarantee of copyright registrability or trademark clearance.

## Generation prompts

Tool: built-in `image_gen.imagegen`, default built-in mode; no API CLI fallback. No external reference images. Prompt specifications preserved below; exact palette and composition constraints were the art contract.

### Attic study

Original indie pixel-art game environment study for dewcade, cozy attic arcade, orthographic top-down cutaway RPG perspective, horizontal walls and visible furniture tops, not an isometric diamond. Landscape 3:2, whole room fills image. Detailed crisp clustered pixels, no copied game assets. Timber rafters, terracotta and ochre wood, faded woven rug, rain-blue windows and linen curtains, climbing plants, stools, ceramic mugs, sofa, lamps, repair details. Four distinct machines: chunky double-control pink block cabinet, sage letter-writing desk console, rounded cream/teal paddle cabinet, ochre terrarium snake console. Loose shallow arc around rug, open center. No people, UI cards or labels. Palette ink #342b32, wood #9b624d, cream #f3dfb0, moss #739565, rose #c87578, amber #e9b85f. Restrained material shading, no neon/glassmorphism.

### Courtyard study

Original pixel indie arcade, isometric 2:1 diamond courtyard in repurposed brick conservatory, open roof, ivy, peach sky, circular paved garden with four distinct miniature kiosks at compass points. Sofas, stone steps, mosaic, lanterns, maintained objects. Architectural isometric game map on dark moss ground, consistent 2:1 projection, not front-facing. Crisp chunky clusters, restrained palette as above plus slate blue. Late-afternoon diagonal shadows. No characters, copied objects, labels or neon. Landscape 3:2.

### Station study

Original pixel indie arcade in disused countryside railway waiting room. Strict side-on side-scrolling perspective, three horizontal depth layers, no isometric/overhead floor. Wide 3:2. Four distinct machines on platform with walking space, high arched windows with blue dusk fields, vines, timber, bench and woven cushions, railway maps, lamps, tiled wall, wood platform, cup on stool. Foreground silhouettes, background parallax trees, deliberate clustered pixel art. No painting noise, copied assets, text, UI, people. Warm wood and moss, cream lantern light, coral and indigo dusk.

### Empty runtime room

Original premium cozy pixel-art attic arcade room shell, no machines, no characters. Landscape3:2 at1536×1024. Orthographic cutaway RPG, rear wall top quarter, floor from32% down, side walls extreme edges. Clean pixel clusters. Timber rafters, two curtained rain-blue windows, amber lamps, ivy corners, worn plank floor, faded woven rug at lower center. Sofa only far bottom-right, workbench far bottom-left. Continuous EMPTY floor x12–88%,y32–80% for four separate sprites. Peripheral books, wall pins, joinery. Door threshold bottom center. Warm/cool lighting, common palette. No words, UI or branding. Actual browser game-world stage, not framed website illustration.

### Machine atlas

Transparent original game sprite sheet, exactly four isolated sprites in2×2 grid with large gutters. Consistent front-facing slightly overhead orthographic furniture, visible tops/straight vertical sides, no isometric rotation. Top left rose dual-player wooden block cabinet, one empty dark screen, dual joysticks, block mosaic, stepped shoulders. Top right sage letterwriter desk with empty dark screen, little tiles, keyboard, paper stack, drawer and desk lamp. Bottom left rounded cream/teal egg-shaped paddle console, empty screen, rotary knobs and grille. Bottom right amber/moss terrarium snake cabinet, empty screen framed by glass/leaves, carved snake lower base. Flat dark screen interiors #233c43 for runtime canvases. Common palette, worn materials, upper-left highlight, no external glow, no text/logos/people/shared floor; true transparent alpha.

### Decorative cat animation

`source/cat.png` is a separate original transparent generation: exactly two frames of the same curled cream-and-ginger sleeping cat on moss woven cushion, side-by-side breathing out/in, front-facing slightly overhead furniture perspective, upper-left lighting, chunky warm pixel palette, no text/hearts/UI, no interactive-pet identity. Export aligns both cushion bases, crops to common 510×372 boxes, nearest-resizes each to96×70 and assembles a192×70 lossless WebP. Use a slow two-frame animation (~3s), pause for reduced motion/hidden world. Cat is decoration only, no backend, progression or pet controls.

## Game-board material iteration

Two additional original built-in generations bring the game playfields closer to the salon's physical material craft. They are decorative backgrounds, loaded only by the corresponding game. Gameplay, dynamic sprites, collision geometry and HUD are not baked into them.

- `garden-board.webp`: 736×576, open playfield `[48,48,640,480]`. Wood garden edging, small flowers and terracotta planters, watering can and seed tray at edges. Central lawn stays low contrast with restrained grass texture. No snake or food artwork is baked in.
- `boop-board.webp`: 720×420, open playfield `[26,26,668,368]`. Warm wood tabletop rim, brass screws, woven felt seam, modest floral inlay. Empty deep green-teal felt allows moving ball/paddles/gate and mode-specific marks to remain readable.

The generator's border dimensions were approximate. `export.py` uses deterministic nine-slice export from retained full-resolution source; source inner boxes are recorded in `manifest.json`. This keeps decorative objects outside the specified gameplay rectangles and preserves continuous empty playfields. Nearest-neighbor resizing followed by WebP quality90; initial sizes ~55KiB garden and ~53KiB boop. Both exports were visually opened after transformation.

### Garden board prompt specification

Original production pixel-art game board background, landscape736:576, straight overhead orthographic, no isometric tilt. Exact intended inner rectangle x48..688,y48..528 empty low-contrast moss lawn for32×24 gameplay. Absolutely no paths, stones, flowers, leaves, characters, creatures, snakes, pickups, letters, HUD or grid in that rectangle; very subtle low-contrast clustered grass only. Outer48px richly detailed aged wood fence, corner cream/rose flower beds, terracotta planters, miniature watering can and seed tray outside lawn, little screws and seams. Decoration must not protrude into center. Crisp clustered pixels, warm palette ink#342b32 wood#9b624d cream#f3dfb0 moss#739565 deep moss#3d5643 rose#c87578 amber#e9b85f, no blur or glow, no copied game assets, board fills canvas.

### Boop board prompt specification

Original premium pixel-art tabletop arcade court background, landscape720:420, overhead orthographic. Exact intended empty rectangle x26..694,y26..394 dark muted green-teal felt with subtle woven texture. No lines, centerline, circles, field markings, paddles, ball, gate, score, text, logos, icons or HUD. Outer26px detailed aged warm wood rim with brass corner screws, carved joinery, cream felt-edge stitching, worn rounded corners, small rose/moss inlay. Restrained clustered pixels and common warm palette, felt#304d49. Top-left highlight confined to rim. No neon, glow, blur or photographed materials. Board fills canvas with no margins.
