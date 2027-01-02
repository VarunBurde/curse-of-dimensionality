# Asset credits

| Asset | Source | Licence |
|---|---|---|
| `audio/dialogue/*.mp3` | Original Ajita dialogue and narration generated with the ElevenLabs v4 Turbo stock voices, mixed for Web Audio | [ElevenLabs terms](https://elevenlabs.io/terms-of-use) |
| `audio/kite/*.mp3` | Original effects generated for Ajita with ElevenLabs Sound Effects v3, mixed for Web Audio | [ElevenLabs terms](https://elevenlabs.io/terms-of-use) |
| `characters/michelle.glb` (Mixamo "Ch03") | three.js examples (`examples/models/gltf/Michelle.glb`), originally Adobe Mixamo | Mixamo terms: royalty-free use in projects; not for redistribution as a standalone asset — changes: compressed (meshopt, WebP) in its own units, gloss map left out |
| `characters/xbot.glb` (animations: idle, walk, run…) | three.js examples (`examples/models/gltf/Xbot.glb`), originally Adobe Mixamo | Mixamo terms, as above — changes: compressed (meshopt) in its own units |
| `env/studio_small_09_1k.hdr` | Poly Haven, by Sergej Majboroda | CC0 |
| `textures/marble_01/*` | Poly Haven | CC0 |
| `textures/concrete_wall_008/*` | Poly Haven | CC0 |
| `models/desk_lamp_arm_01/*` | Poly Haven | CC0 |
| `models/rubber_duck_toy/*` | Poly Haven | CC0 |
| `textures/oak_veneer_01/*` | Poly Haven | CC0 |
| `statues/shiva.glb` — "1930.331 Nataraja, Shiva as the Lord of Dance" | Cleveland Museum of Art (Open Access), https://sketchfab.com/3d-models/1930331-nataraja-shiva-as-the-lord-of-dance-6862a3c673d4434a8dc39ced2a5b5720 | CC0 1.0 (optimised for web) |
| `statues/vishnu.glb` — "Ka.1639 Vishnu with Eight Arms" | Cleveland Museum of Art (https://sketchfab.com/clevelandart), https://sketchfab.com/3d-models/ka1639-vishnu-with-eight-arms-fcb8105839064999bd5efb44de4a1817 | CC BY 4.0 — changes: mesh/texture compression (meshopt, WebP), re-centred |
| `statues/hanuman.glb` — "Hanuman" | Francesco Coldesina (https://sketchfab.com/topfrank2013), https://sketchfab.com/3d-models/hanuman-692bf92d2103452a9c7c10c16d6cc69f | CC BY 4.0 — changes: mesh/texture compression (meshopt, WebP), re-centred |
| `statues/krishna.glb` — "Krishna, MUEC" | Giravolt (https://sketchfab.com/giravolt), https://sketchfab.com/3d-models/krishna-muec-002635095eb14f929d74333806ab47d2 | CC BY 4.0 — changes: rotated, simplified (450k→148k tris), compressed (meshopt, WebP) |
| `statues/brahma.glb` — "brahma statue" | KimtueKP (https://sketchfab.com/kimtuekp), https://sketchfab.com/3d-models/brahma-statue-c893e9e9e48847268e4eaca7b6661d7f | CC BY 4.0 — changes: scanned ground plane and floaters removed, simplified (234k→139k tris), compressed (meshopt, WebP) |
| `statues/ananta.glb` — "1987.14.1 Naga Finial" | Cleveland Museum of Art (Open Access), https://sketchfab.com/3d-models/1987141-naga-finial-67e041ad74ac4571bb8084783e9a7565 | CC0 1.0 (optimised for web) |
| `src/fonts/cinzel-dots-*.woff2` | Cinzel, by The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel) | SIL OFL 1.1 (`src/fonts/Cinzel-OFL.txt`) — changes: only ḌḤḶṀṂṄṆṚṢṬ and their small forms, made from Cinzel’s own letters and dot |
| `ascent/card.jpg` | The game's own title screen, as chats show it beside a link | As `ascent/ascent.webp` |


## Original character work

Ajita’s face, hair, costume and ornaments are generated as a skinned mesh in
`src/entities/Traveller.ts`. The hand geometry and skeleton come from the Ch03
model above. The retargeted motion clips are layered with procedural reaching,
blinking, jump and landing poses, and a simulated cloth sash. The villagers,
the swimmer on the thread and the illustrated paper creature are built in code.

## Link preview and app icons (`share/`)

`card.jpg` is the title artwork and wordmark (`ascent/`) with the game's own lettering (Cinzel, SIL Open Font License). The
icons are drawn for this game. Unfold's worlds, walls, scarf and music are drawn and synthesised in code.
