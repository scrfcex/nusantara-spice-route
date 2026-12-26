// The archipelago: one hand-placed open world, 4200 x 2600 chart units.
// Islands carry a port town, a landmark and the cargo they trade, so the
// route the player sails is always a story: load spice here, sell it there.

export const WORLD_W = 4200;
export const WORLD_H = 2600;

export const ISLANDS = [
  { name: "Java",        x: 1050, y: 1750, rx: 760, ry: 300, hue: 128, seed: 11 },
  { name: "Sumatra",     x: 430,  y: 780,  rx: 300, ry: 620, hue: 142, seed: 23, tilt: -0.5 },
  { name: "Borneo",      x: 1750, y: 820,  rx: 620, ry: 520, hue: 150, seed: 37 },
  { name: "Sulawesi",    x: 2720, y: 980,  rx: 430, ry: 430, hue: 118, seed: 41 },
  { name: "Bali",        x: 2050, y: 1980, rx: 250, ry: 170, hue: 96,  seed: 53 },
  { name: "Lombok",      x: 2480, y: 2020, rx: 210, ry: 160, hue: 88,  seed: 59 },
  { name: "Flores",      x: 3050, y: 2050, rx: 420, ry: 150, hue: 78,  seed: 61 },
  { name: "Timor",       x: 3720, y: 2180, rx: 360, ry: 170, hue: 64,  seed: 67, tilt: 0.35 },
  { name: "Halmahera",   x: 3560, y: 620,  rx: 300, ry: 380, hue: 136, seed: 71 },
  { name: "Seram",       x: 3380, y: 1250, rx: 380, ry: 190, hue: 144, seed: 73 },
  { name: "Papua",       x: 3980, y: 1150, rx: 330, ry: 520, hue: 152, seed: 79 },
  { name: "Bangka",      x: 980,  y: 1080, rx: 150, ry: 210, hue: 132, seed: 83 },
  { name: "Sumbawa",     x: 2780, y: 1980, rx: 180, ry: 130, hue: 84,  seed: 89 },
  { name: "Wetar",       x: 3380, y: 1850, rx: 170, ry: 110, hue: 92,  seed: 97 },
];

export const PORTS = [
  { name: "Batavia",    x: 760,  y: 1420, cargo: "batik cloth",  color: "#e4572e" },
  { name: "Semarang",   x: 1180, y: 1410, cargo: "teak timber",  color: "#8a5a2b" },
  { name: "Surabaya",   x: 1600, y: 1460, cargo: "rice sacks",   color: "#e9c46a" },
  { name: "Palembang",  x: 700,  y: 1080, cargo: "river pepper", color: "#606c38" },
  { name: "Banjarmasin",x: 1720, y: 1330, cargo: "diamonds",     color: "#90e0ef" },
  { name: "Makassar",   x: 2620, y: 1400, cargo: "sandalwood",   color: "#bc6c25" },
  { name: "Denpasar",   x: 1980, y: 1820, cargo: "coffee beans", color: "#6f4e37" },
  { name: "Kupang",     x: 3560, y: 2000, cargo: "pearl shell",  color: "#f1fa8c" },
  { name: "Ambon",      x: 3300, y: 1430, cargo: "cloves",       color: "#9d4edd" },
  { name: "Ternate",    x: 3420, y: 430,  cargo: "nutmeg",       color: "#ef476f" },
  { name: "Sorong",     x: 3780, y: 760,  cargo: "bird plumes",  color: "#06d6a0" },
];

export const LANDMARKS = [
  { kind: "temple",    name: "Borobudur Temple", x: 1120, y: 1720 },
  { kind: "volcano",   name: "Mount Merapi",     x: 1330, y: 1680 },
  { kind: "lighthouse",name: "Anyer Lighthouse", x: 560,  y: 1560 },
  { kind: "volcano",   name: "Mount Agung",      x: 2120, y: 1960 },
  { kind: "falls",     name: "Jungle Falls",     x: 1820, y: 760 },
  { kind: "banyan",    name: "The Great Banyan", x: 2780, y: 920 },
  { kind: "temple",    name: "Prambanan Spires", x: 1240, y: 1820 },
  { kind: "crater",    name: "Kelimutu Lakes",   x: 3120, y: 2030 },
  { kind: "volcano",   name: "Mount Gamalama",   x: 3480, y: 560 },
  { kind: "falls",     name: "Birdhead Falls",   x: 3920, y: 980 },
];

// A deterministic wiggle so every island coast is irregular but stable.
export function coastRadius(island, angle) {
  const s = island.seed;
  return 1
    + 0.16 * Math.sin(angle * 3 + s)
    + 0.10 * Math.sin(angle * 5 + s * 2.7)
    + 0.06 * Math.sin(angle * 9 + s * 5.1);
}

export function islandPoint(island, angle, scale = 1) {
  const r = coastRadius(island, angle) * scale;
  const tilt = island.tilt || 0;
  const lx = Math.cos(angle) * island.rx * r;
  const ly = Math.sin(angle) * island.ry * r;
  return {
    x: island.x + lx * Math.cos(tilt) - ly * Math.sin(tilt),
    y: island.y + lx * Math.sin(tilt) + ly * Math.cos(tilt),
  };
}

// True when a chart point stands on dry land (used for sailing and walking).
export function onLand(x, y) {
  for (const isl of ISLANDS) {
    const tilt = isl.tilt || 0;
    const dx = x - isl.x, dy = y - isl.y;
    const lx = dx * Math.cos(-tilt) - dy * Math.sin(-tilt);
    const ly = dx * Math.sin(-tilt) + dy * Math.cos(-tilt);
    const a = Math.atan2(ly / isl.ry, lx / isl.rx);
    const r = coastRadius(isl, a);
    if ((lx / (isl.rx * r)) ** 2 + (ly / (isl.ry * r)) ** 2 < 1) return isl;
  }
  return null;
}

export function nearestPort(x, y) {
  let best = null, bestD = Infinity;
  for (const p of PORTS) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { port: best, dist: bestD };
}

// The spice-route quest chain: each leg loads one cargo and sells it far away.
export const QUESTS = [
  { from: "Batavia",    to: "Makassar",  text: "Carry batik cloth east to Makassar" },
  { from: "Makassar",   to: "Ambon",     text: "Sail sandalwood to the clove isles of Ambon" },
  { from: "Ambon",      to: "Ternate",   text: "Take cloves north to nutmeg-rich Ternate" },
  { from: "Ternate",    to: "Surabaya",  text: "Bring precious nutmeg home to Surabaya" },
  { from: "Surabaya",   to: "Kupang",    text: "Run rice sacks to far Kupang" },
  { from: "Kupang",     to: "Denpasar",  text: "Trade pearl shell for Bali coffee" },
  { from: "Denpasar",   to: "Batavia",   text: "Close the ring: coffee for Batavia" },
];
