# Nusantara — Sail the Spice Route

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/scrfcex/nusantara-spice-route/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/scrfcex/nusantara-spice-route/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An open-world sailing game across the Indonesian archipelago, built for
[make.fun](https://make.fun) — competition
`best-open-world-game-20261224-0000`.

Captain a pinisi schooner in full 3D (three.js) across Indonesia drawn to
the real map — Sumatra running NW–SE, Java long and thin along the south,
Kalimantan, K-shaped Sulawesi, the Lesser Sunda chain, Halmahera, Seram and
Papua with its Bird's Head, each island extruded from its true coastline
polygon with jungle, hills, beaches and cliff coasts. Sail in third-person
chase view (TPP) astern of the ship — lofted hull, curved batik-trimmed gaff
sails, rigging, crew, lanterns and a foam wake — or step ashore and walk
the port towns in third person. Eleven port towns trade eleven
cargoes — batik, teak, cloves, nutmeg, diamonds — and the spice-route quest
chain sends you island to island along a dashed golden route: load in one
port, dock in the next, walk its streets on foot, get paid, sail on.

The scene is lit by a full day/night cycle with ACES tone mapping, soft
shadows and a warm sea-bounce fill; every surface wears a procedural
canvas texture with bump relief — batik mega-mendung sails, planked hull
and deck, timber-framed plaster port houses with porches, shutters and
lit windows around market stalls and plazas, strata cliffs, foam-lapped
shores, layered jungle canopies and soft billboard clouds. The ocean is
a Gerstner-swell shader with fbm detail normals, fresnel sky reflection,
subsurface turquoise crests, sun/moon glitter and foam lace. Every port
is lived in: vendors haggle with customers at the market stalls, porters
haul crates between pier and plaza, a fisherman casts off the pier end,
neighbours chat under festival bunting, an elder rests on a bench, kids
chase each other past pecking chickens and a cooking fire, chimney smoke
drifts over flower-potted porches, picket fences and laundry lines, and
jukung outriggers bob at anchor while one sails the harbour. Houses vary
with joglo roof tiers, warung signs, stilts and glowing porch lanterns;
the jungle is leaf-textured three-blob canopies on branched trunks and
curved palms with arched fronds and coconuts. The captain, crew and
townsfolk are fully modelled figures — faces, hair (sanggul buns for the
women), beards, jointed limbs and layered clothes.

Landmarks dot the world: Borobudur and Prambanan temples, smoking Merapi,
Agung and Gamalama volcanoes, the Anyer lighthouse sweeping its beam,
jungle waterfalls, the Great Banyan and Kelimutu's three coloured crater
lakes. Day turns to lantern-lit night as you sail; the parchment minimap and
the full-screen chart (M) always show where the route leads.

## Play

Open `game/index.html` in a desktop browser — static files only, no build
step, no network requests; three.js is vendored in `game/vendor/` and every
texture is generated procedurally at runtime.

- **WASD / arrows** — sail the schooner, walk ashore
- **Shift** — full sail / hurry
- **E** — dock at a port, board the boat again
- **Mouse drag / wheel** — orbit and zoom the TPP camera
- **Space** — anchor
- **M** — open the spice chart
