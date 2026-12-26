// The archipelago, drawn to the real map of Indonesia: every island below
// is a coastline polygon in longitude/latitude, projected onto the chart
// (95°E–141°E, 6°N–11°S, near-equal degrees so shapes are true) so Sumatra runs NW–SE, Java lies long and thin
// along the south, Sulawesi keeps its K shape with three gulfs, Halmahera
// mirrors it, and Papua carries the Bird's Head in the east.

export const WORLD_W = 4200;
export const WORLD_H = 1750;

// Equirectangular projection of the Indonesian extent onto the chart.
export function ll(lon, lat) {
  return { x: (lon - 94.2) * 90, y: (7.0 - lat) * 92 };
}

function island(name, hue, seed, poly, label) {
  const pts = poly.map(([lon, lat]) => ll(lon, lat));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const c = ll(label[0], label[1]);
  let twice = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
    twice += pts[j].x * pts[i].y - pts[i].x * pts[j].y;
  return {
    area: Math.abs(twice) / 2,
    name, hue, seed, pts,
    x: (minX + maxX) / 2, y: (minY + maxY) / 2,
    rx: (maxX - minX) / 2, ry: (maxY - minY) / 2,
    minX, maxX, minY, maxY, labelX: c.x, labelY: c.y,
  };
}

export const ISLANDS = [
  // Sumatra: long diagonal NW–SE, Malacca coast NE, Barisan coast SW.
  island("Sumatra", 142, 23, [
    [95.25, 5.62], [96.9, 5.25], [97.85, 5.05], [98.65, 3.85], [99.75, 2.95],
    [100.95, 2.15], [101.45, 1.68], [102.25, 1.05], [103.45, -0.15],
    [104.05, -1.05], [103.85, -2.05], [104.85, -2.95], [105.75, -4.15],
    [105.85, -5.55], [105.35, -5.95], [104.55, -5.75], [103.65, -4.85],
    [102.25, -3.85], [101.15, -2.45], [100.35, -0.95], [99.05, 0.65],
    [98.75, 1.75], [97.55, 2.85], [96.15, 4.05], [95.35, 4.85],
  ], [101.6, 0.4]),
  island("Nias", 138, 101, [
    [97.15, 1.65], [97.75, 1.35], [97.85, 0.75], [97.45, 0.25], [97.05, 0.85],
  ], [97.45, 0.95]),
  island("Bangka", 132, 83, [
    [105.15, -1.55], [106.15, -1.75], [106.75, -2.45], [106.35, -3.25],
    [105.65, -3.05], [105.05, -2.25],
  ], [105.9, -2.4]),
  island("Belitung", 130, 103, [
    [107.65, -2.55], [108.25, -2.65], [108.15, -3.25], [107.55, -3.15],
  ], [107.9, -2.9]),
  // Java: long, thin, east–west along the south, north coast near-straight.
  island("Java", 128, 11, [
    [105.25, -6.75], [105.85, -6.05], [106.85, -6.05], [107.85, -6.55],
    [108.55, -6.65], [109.65, -6.85], [110.45, -6.92], [111.55, -6.85],
    [112.25, -6.95], [112.75, -7.18], [113.85, -7.45], [114.55, -7.62],
    [114.62, -8.05], [114.35, -8.42], [113.25, -8.28], [112.15, -8.18],
    [111.05, -8.05], [110.25, -7.98], [109.15, -7.72], [108.05, -7.68],
    [107.15, -7.55], [106.55, -6.98], [105.65, -7.05],
  ], [110.1, -7.45]),
  island("Madura", 96, 107, [
    [112.65, -7.05], [113.65, -6.85], [114.42, -6.92], [114.35, -7.12],
    [113.45, -7.15], [112.75, -7.22],
  ], [113.55, -7.0]),
  // Kalimantan: the Indonesian south of Borneo, border across the north.
  island("Kalimantan", 150, 37, [
    [109.05, 0.95], [109.35, 1.42], [110.15, 1.55], [110.95, 1.95],
    [111.95, 2.45], [112.95, 2.95], [114.05, 3.55], [115.25, 4.05],
    [116.55, 4.22], [117.88, 4.18], [117.65, 3.32], [117.48, 2.18],
    [117.55, 1.15], [117.45, 0.12], [116.82, -1.28], [116.05, -2.25],
    [114.92, -3.05], [114.58, -3.42], [113.85, -3.18], [112.95, -2.72],
    [111.85, -2.62], [110.95, -2.15], [109.98, -1.85], [109.32, -0.85],
    [109.22, -0.02],
  ], [113.6, 0.6]),
  // Sulawesi: the K — north arm to Manado, east arm, south-east arm,
  // with the gulfs of Tomini and Bone biting between them.
  island("Sulawesi", 118, 41, [
    [124.84, 1.47], [125.22, 1.42], [124.9, 0.95], [124.3, 0.75],
    [123.6, 0.35], [122.9, -0.15], [122.2, -0.55], [121.6, -0.95],
    [121.9, -1.15], [122.7, -0.85], [123.5, -0.95], [123.92, -1.32],
    [123.4, -1.95], [122.6, -2.35], [121.8, -2.65], [121.15, -3.1],
    [120.75, -2.8], [120.35, -3.15], [120.9, -3.75], [121.35, -4.0],
    [121.55, -4.7], [121.95, -5.5], [122.55, -5.35], [122.95, -4.55],
    [122.52, -3.97], [121.8, -3.35], [121.15, -3.1], [120.55, -4.35],
    [120.35, -5.0], [120.5, -5.65], [119.95, -5.62], [119.42, -5.14],
    [119.05, -4.15], [118.92, -3.28], [119.28, -2.05], [119.85, -0.92],
    [120.35, 0.35], [120.85, 1.08], [121.85, 0.92], [123.05, 0.58],
    [124.05, 0.95],
  ], [120.6, -1.9]),
  island("Buton", 110, 109, [
    [122.52, -4.88], [122.92, -5.02], [123.08, -5.38], [122.88, -5.74],
    [122.55, -5.62], [122.38, -5.22],
  ], [122.72, -5.35]),
  // Lesser Sunda chain, west to east, each its real size and place.
  island("Bali", 96, 53, [
    [114.42, -8.12], [115.05, -8.08], [115.68, -8.28], [115.58, -8.72],
    [115.18, -8.82], [114.62, -8.72], [114.38, -8.42],
  ], [115.05, -8.45]),
  island("Lombok", 88, 59, [
    [116.05, -8.28], [116.55, -8.32], [116.62, -8.82], [116.18, -8.92],
    [115.92, -8.62],
  ], [116.28, -8.6]),
  island("Sumbawa", 84, 89, [
    [116.85, -8.42], [117.85, -8.28], [118.72, -8.45], [119.05, -8.72],
    [118.35, -9.02], [117.35, -8.95], [116.92, -8.72],
  ], [117.95, -8.65]),
  island("Flores", 78, 61, [
    [119.85, -8.45], [120.85, -8.32], [121.85, -8.55], [122.85, -8.62],
    [122.95, -8.95], [121.85, -8.92], [120.75, -8.85], [119.95, -8.78],
  ], [121.4, -8.65]),
  island("Sumba", 72, 111, [
    [118.95, -9.25], [119.85, -9.18], [120.25, -9.55], [119.65, -9.85],
    [118.85, -9.68],
  ], [119.55, -9.5]),
  island("Timor", 64, 67, [
    [123.55, -10.05], [124.55, -9.85], [125.65, -9.35], [126.85, -8.85],
    [127.32, -8.42], [126.95, -8.95], [125.95, -9.85], [124.85, -10.28],
    [123.85, -10.38], [123.48, -10.25],
  ], [125.4, -9.7]),
  island("Wetar", 92, 97, [
    [126.05, -7.68], [126.85, -7.72], [126.75, -8.05], [126.05, -8.02],
  ], [126.4, -7.88]),
  // Maluku: Halmahera's K, Seram long and thin, Buru, Ambon, Morotai.
  island("Halmahera", 136, 71, [
    [127.72, 1.95], [128.05, 1.55], [127.95, 0.95], [128.35, 0.45],
    [128.92, -0.55], [128.45, -0.72], [128.05, -0.25], [127.95, -0.88],
    [127.42, -0.82], [127.55, -0.05], [127.28, 0.55], [127.42, 1.25],
    [127.55, 1.72],
  ], [127.85, 0.55]),
  island("Morotai", 140, 113, [
    [128.18, 2.52], [128.55, 2.42], [128.42, 1.98], [128.05, 2.08],
  ], [128.3, 2.25]),
  island("Ternate", 120, 115, [
    [127.28, 0.88], [127.48, 0.86], [127.45, 0.68], [127.3, 0.7],
  ], [127.38, 0.79]),
  island("Seram", 144, 73, [
    [128.15, -2.92], [129.25, -2.88], [130.55, -2.95], [130.92, -3.18],
    [130.25, -3.42], [129.05, -3.48], [128.35, -3.62], [128.05, -3.25],
  ], [129.5, -3.18]),
  island("Buru", 146, 117, [
    [126.35, -3.22], [127.05, -3.28], [127.12, -3.72], [126.45, -3.82],
    [126.25, -3.52],
  ], [126.7, -3.52]),
  island("Ambon", 124, 119, [
    [128.02, -3.62], [128.32, -3.6], [128.28, -3.82], [128.05, -3.8],
  ], [128.17, -3.72]),
  // Papua: Bird's Head west, Cenderawasih bay, long north coast to the
  // border, south coast back through Merauke and Timika.
  island("Papua", 152, 79, [
    [130.75, -0.92], [131.55, -0.72], [132.55, -0.55], [133.55, -0.72],
    [134.08, -0.88], [134.65, -1.85], [135.55, -3.32], [136.55, -2.85],
    [137.25, -1.95], [138.15, -1.75], [139.15, -2.05], [140.72, -2.55],
    [141.0, -2.68], [141.0, -8.12], [140.38, -8.48], [139.25, -7.85],
    [138.05, -6.95], [137.15, -5.85], [136.88, -4.58], [135.85, -4.35],
    [134.75, -4.05], [133.68, -3.68], [132.85, -3.15], [132.28, -2.92],
    [131.85, -2.25], [131.25, -1.55],
  ], [137.6, -4.1]),
  island("Biak", 148, 121, [
    [135.72, -0.92], [136.25, -0.95], [136.18, -1.22], [135.78, -1.18],
  ], [136.0, -1.06]),
  island("Aru", 138, 123, [
    [134.15, -5.85], [134.72, -5.95], [134.62, -6.85], [134.05, -6.72],
  ], [134.38, -6.35]),
  island("Tanimbar", 86, 127, [
    [131.05, -7.05], [131.55, -7.15], [131.48, -7.85], [131.02, -7.72],
  ], [131.28, -7.45]),
];

function port(name, lon, lat, cargo, color) {
  const p = ll(lon, lat);
  return { name, x: p.x, y: p.y, cargo, color };
}

export const PORTS = [
  port("Batavia", 106.85, -6.12, "batik cloth", "#e4572e"),
  port("Semarang", 110.42, -6.96, "teak timber", "#8a5a2b"),
  port("Surabaya", 112.74, -7.22, "rice sacks", "#e9c46a"),
  port("Palembang", 104.76, -2.98, "river pepper", "#606c38"),
  port("Banjarmasin", 114.59, -3.32, "diamonds", "#90e0ef"),
  port("Makassar", 119.43, -5.14, "sandalwood", "#bc6c25"),
  port("Denpasar", 115.22, -8.67, "coffee beans", "#6f4e37"),
  port("Kupang", 123.58, -10.18, "pearl shell", "#f1fa8c"),
  port("Ambon", 128.17, -3.7, "cloves", "#9d4edd"),
  port("Ternate", 127.38, 0.79, "nutmeg", "#ef476f"),
  port("Sorong", 131.25, -0.88, "bird plumes", "#06d6a0"),
];

function landmark(kind, name, lon, lat) {
  const p = ll(lon, lat);
  return { kind, name, x: p.x, y: p.y };
}

export const LANDMARKS = [
  landmark("temple", "Borobudur Temple", 110.2, -7.61),
  landmark("volcano", "Mount Merapi", 110.44, -7.54),
  landmark("lighthouse", "Anyer Lighthouse", 105.89, -6.07),
  landmark("volcano", "Mount Agung", 115.51, -8.34),
  landmark("falls", "Jungle Falls", 112.6, 0.4),
  landmark("banyan", "The Great Banyan", 120.9, -1.6),
  landmark("temple", "Prambanan Spires", 110.49, -7.75),
  landmark("crater", "Kelimutu Lakes", 121.82, -8.77),
  landmark("volcano", "Mount Gamalama", 127.38, 0.8),
  landmark("falls", "Birdhead Falls", 133.4, -1.3),
];

// Point-in-polygon against the real coastline.
function inPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) &&
        x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// True when a chart point stands on dry land (used for sailing and walking).
export function onLand(x, y) {
  for (const isl of ISLANDS) {
    if (x < isl.minX || x > isl.maxX || y < isl.minY || y > isl.maxY) continue;
    if (inPoly(isl.pts, x, y)) return isl;
  }
  return null;
}

// A point at `angle` from the island's centre, `scale` of the way to its
// real coast in that direction (farthest shore crossing, so arms count).
// Interior points are pulled back onto dry land across bays and gulfs.
export function islandPoint(isl, angle, scale = 1) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let best = 0;
  const pts = isl.pts;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j], b = pts[i];
    const ex = b.x - a.x, ey = b.y - a.y;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a.x - isl.x) * ey - (a.y - isl.y) * ex) / den;
    const u = ((a.x - isl.x) * dy - (a.y - isl.y) * dx) / den;
    if (t > best && u >= 0 && u <= 1) best = t;
  }
  if (!best) best = Math.max(isl.rx, isl.ry);
  let s = scale;
  let p = { x: isl.x + dx * best * s, y: isl.y + dy * best * s };
  if (scale < 1) {
    for (let k = 0; k < 14 && !inPoly(pts, p.x, p.y); k++) {
      s *= 0.82;
      p = { x: isl.x + dx * best * s, y: isl.y + dy * best * s };
    }
  }
  return p;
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
