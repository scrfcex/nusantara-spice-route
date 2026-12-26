// Painterly chart rendering: gradient sea, layered island coasts, towns,
// landmarks, the dashed spice route, minimap and the full-screen chart.
import { ISLANDS, PORTS, LANDMARKS, WORLD_W, WORLD_H, islandPoint, onLand } from "./world.js";

function seeded(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

export function drawSea(ctx, cam, w, h, t, night) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (night > 0.5) { g.addColorStop(0, "#0a2e4a"); g.addColorStop(1, "#061e33"); }
  else { g.addColorStop(0, "#1b7f9e"); g.addColorStop(0.55, "#14708f"); g.addColorStop(1, "#0d5a7d"); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // drifting wave arcs on a world grid
  ctx.strokeStyle = night > 0.5 ? "rgba(160,210,240,.20)" : "rgba(210,245,255,.35)";
  ctx.lineWidth = 2; ctx.lineCap = "round";
  const step = 130;
  const x0 = Math.floor(cam.x / step) * step, y0 = Math.floor(cam.y / step) * step;
  for (let gx = x0; gx < cam.x + w + step; gx += step)
    for (let gy = y0; gy < cam.y + h + step; gy += step) {
      const r = seeded(gx * 7 + gy * 13)();
      if (r < 0.35) continue;
      const sx = gx - cam.x + r * 60, sy = gy - cam.y + ((r * 97) % 1) * 60;
      const sway = Math.sin(t * 0.0016 + gx * 0.01 + gy * 0.013) * 5;
      ctx.beginPath(); ctx.arc(sx + sway, sy, 13 + r * 10, Math.PI * 1.12, Math.PI * 1.72); ctx.stroke();
    }
  // sun glitter path
  if (night <= 0.5) {
    ctx.fillStyle = "rgba(255,236,170,.10)";
    ctx.beginPath(); ctx.ellipse(w * 0.72, h * 0.3, w * 0.34, h * 0.55, 0.4, 0, 7); ctx.fill();
  }
}

function coastPath(ctx, isl, cam, scale) {
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const p = islandPoint(isl, (i / 56) * Math.PI * 2, scale);
    const sx = p.x - cam.x, sy = p.y - cam.y;
    i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
  }
  ctx.closePath();
}

export function drawIsland(ctx, isl, cam, t) {
  if (isl.x + isl.rx * 1.5 < cam.x || isl.y + isl.ry * 1.5 < cam.y ||
      isl.x - isl.rx * 1.5 > cam.x + 1400 || isl.y - isl.ry * 1.5 > cam.y + 900) return;
  // shallow reef rings
  for (const [scale, col] of [[1.22, "rgba(94,209,196,.35)"], [1.12, "rgba(140,225,205,.45)"], [1.05, "rgba(190,240,215,.55)"]]) {
    coastPath(ctx, isl, cam, scale); ctx.fillStyle = col; ctx.fill();
  }
  // animated foam edge
  coastPath(ctx, isl, cam, 1.015 + Math.sin(t * 0.002 + isl.seed) * 0.004);
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 3; ctx.stroke();
  // sand, then jungle interior in two greens
  coastPath(ctx, isl, cam, 1); ctx.fillStyle = "#ecd29a"; ctx.fill();
  coastPath(ctx, isl, cam, 0.94); ctx.fillStyle = `hsl(${isl.hue} 42% 34%)`; ctx.fill();
  coastPath(ctx, isl, cam, 0.78); ctx.fillStyle = `hsl(${isl.hue} 46% 40%)`; ctx.fill();
  // tree canopy dots, denser toward the middle
  const rnd = seeded(isl.seed * 977);
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.88;
    const p = islandPoint(isl, a, rr);
    const sx = p.x - cam.x, sy = p.y - cam.y;
    if (sx < -20 || sy < -20 || sx > 1420 || sy > 920) continue;
    const rad = 5 + rnd() * 9;
    ctx.fillStyle = `hsl(${isl.hue + rnd() * 26 - 13} 48% ${26 + rnd() * 18}%)`;
    ctx.beginPath(); ctx.arc(sx, sy, rad, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,255,220,.14)";
    ctx.beginPath(); ctx.arc(sx - rad * 0.3, sy - rad * 0.35, rad * 0.45, 0, 7); ctx.fill();
  }
  // island name on the chart
  ctx.font = "italic 600 21px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(20,50,30,.55)";
  ctx.fillText(isl.name.toUpperCase(), isl.x - cam.x, isl.y - cam.y + isl.ry * 0.55);
}

export function drawLandmark(ctx, lm, cam, t) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  if (x < -160 || y < -160 || x > 1440 || y > 960) return;
  ctx.save(); ctx.translate(x, y);
  if (lm.kind === "volcano") {
    ctx.fillStyle = "#5b4a68";
    ctx.beginPath(); ctx.moveTo(-86, 34); ctx.lineTo(-14, -72); ctx.lineTo(16, -72); ctx.lineTo(88, 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7a6488";
    ctx.beginPath(); ctx.moveTo(-14, -72); ctx.lineTo(16, -72); ctx.lineTo(44, -6); ctx.lineTo(2, 34); ctx.lineTo(-30, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff7b3f"; ctx.beginPath(); ctx.ellipse(1, -70, 17, 6, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.00022 + i * 0.25) % 1;
      ctx.fillStyle = `rgba(240,240,245,${0.5 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(6 + ph * 46, -84 - ph * 74, 10 + ph * 22, 0, 7); ctx.fill();
    }
  } else if (lm.kind === "temple") {
    const tiers = [[92, 30], [72, 22], [52, 14], [34, 6]];
    tiers.forEach(([w2, yy], i) => {
      ctx.fillStyle = i % 2 ? "#8d8577" : "#a39a86";
      ctx.fillRect(-w2 / 2, yy - 16, w2, 17);
      for (let b = -2; b <= 2; b++) {
        ctx.fillStyle = "#6f675a";
        ctx.beginPath(); ctx.arc(b * w2 * 0.19, yy - 18, 6.5, Math.PI, 0); ctx.fill();
      }
    });
    ctx.fillStyle = "#57503f";
    ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(0, -58); ctx.lineTo(9, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(0, -62, 4, 0, 7); ctx.fill();
  } else if (lm.kind === "lighthouse") {
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#e63946" : "#f4f1de"; ctx.fillRect(-11 + i, -64 + i * 19, 22 - i * 2, 19); }
    ctx.fillStyle = "#22223b"; ctx.fillRect(-13, -76, 26, 13);
    const sweep = Math.sin(t * 0.0009) * 0.7;
    const beam = ctx.createLinearGradient(0, -70, Math.sin(sweep) * 260, -70 + Math.cos(sweep) * 60);
    beam.addColorStop(0, "rgba(255,240,170,.5)"); beam.addColorStop(1, "rgba(255,240,170,0)");
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(0, -70);
    ctx.lineTo(Math.sin(sweep) * 270 - 34, -52); ctx.lineTo(Math.sin(sweep) * 270 + 34, -92);
    ctx.closePath(); ctx.fill();
  } else if (lm.kind === "falls") {
    ctx.fillStyle = "#4a6741";
    ctx.beginPath(); ctx.moveTo(-58, 36); ctx.lineTo(-20, -58); ctx.lineTo(34, -58); ctx.lineTo(62, 36); ctx.closePath(); ctx.fill();
    const fg = ctx.createLinearGradient(0, -56, 0, 40);
    fg.addColorStop(0, "#dff6ff"); fg.addColorStop(1, "#7fd4f2");
    ctx.fillStyle = fg; ctx.fillRect(-7, -56, 15, 92);
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-12 + i * 7, 40 + Math.sin(t * 0.01 + i) * 2.5, 6, 0, 7); ctx.fill(); }
  } else if (lm.kind === "banyan") {
    ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 9; ctx.lineCap = "round";
    for (const dx of [-26, -9, 8, 25]) { ctx.beginPath(); ctx.moveTo(dx * 0.4, 38); ctx.quadraticCurveTo(dx, 0, dx * 1.7, -34); ctx.stroke(); }
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      ctx.fillStyle = `hsl(${118 + (i % 5) * 7} 45% ${28 + (i % 4) * 6}%)`;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 52, -52 + Math.sin(a) * 26, 30, 0, 7); ctx.fill();
    }
  } else if (lm.kind === "crater") {
    ctx.fillStyle = "#6b5849";
    ctx.beginPath(); ctx.moveTo(-92, 32); ctx.lineTo(-30, -44); ctx.lineTo(38, -44); ctx.lineTo(94, 32); ctx.closePath(); ctx.fill();
    const cols = ["#2ec4b6", "#4361ee", "#9d4edd"];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(-34 + i * 34, -30 + (i % 2) * 9, 21, 8, 0, 0, 7); ctx.fill();
    });
  }
  ctx.restore();
  ctx.font = "600 15px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(6,40,58,.85)";
  const tw = ctx.measureText(lm.name).width;
  ctx.fillRect(x - tw / 2 - 7, y + 42, tw + 14, 21);
  ctx.fillStyle = "#ffe9b8"; ctx.fillText(lm.name, x, y + 57);
}

export function drawPort(ctx, port, cam, t, isTarget) {
  const x = port.x - cam.x, y = port.y - cam.y;
  if (x < -220 || y < -220 || x > 1500 || y > 1020) return;
  const rnd = seeded(port.x * 3 + port.y);
  // town houses with terracotta roofs clustered behind the dock
  for (let i = 0; i < 40; i++) {
    const hx = x + (rnd() - 0.5) * 250, hy = y + (rnd() - 0.5) * 190;
    if (!onLand(hx + cam.x, hy + cam.y)) continue;
    const hw = 20 + rnd() * 16, hh = 15 + rnd() * 12;
    ctx.fillStyle = ["#f2e3c6", "#e8d3ae", "#dfc49a"][i % 3];
    ctx.fillRect(hx - hw / 2, hy - hh, hw, hh);
    ctx.fillStyle = ["#b5442c", "#c8552f", "#9c3d24"][i % 3];
    ctx.beginPath(); ctx.moveTo(hx - hw / 2 - 4, hy - hh); ctx.lineTo(hx, hy - hh - 13); ctx.lineTo(hx + hw / 2 + 4, hy - hh); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(70,45,20,.8)"; ctx.fillRect(hx - 3, hy - 10, 6, 10);
  }
  // warehouse + crates on the quay
  ctx.fillStyle = "#7c5a36"; ctx.fillRect(x - 52, y - 6, 104, 30);
  ctx.fillStyle = "#5e4226";
  ctx.beginPath(); ctx.moveTo(x - 60, y - 6); ctx.lineTo(x, y - 40); ctx.lineTo(x + 60, y - 6); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = port.color; ctx.globalAlpha = 0.9;
    ctx.fillRect(x - 44 + i * 14, y + 28 + (i % 2) * 9, 12, 12);
  }
  ctx.globalAlpha = 1;
  // wooden pier reaching toward open sea (first direction that is water)
  let seaA = -Math.PI / 2;
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2;
    if (!onLand(port.x + Math.cos(a) * 150, port.y + Math.sin(a) * 150)) { seaA = a; break; }
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(seaA);
  ctx.fillStyle = "#8a6844"; ctx.fillRect(6, -9, 92, 18);
  ctx.strokeStyle = "rgba(60,40,20,.6)"; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(14 + i * 15, -9); ctx.lineTo(14 + i * 15, 9); ctx.stroke(); }
  ctx.restore();
  // target beacon
  if (isTarget) {
    const pulse = 26 + Math.sin(t * 0.005) * 8;
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y - 70, pulse, 0, 7); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.moveTo(x, y - 128 + Math.sin(t * 0.006) * 7);
    ctx.lineTo(x - 13, y - 152 + Math.sin(t * 0.006) * 7); ctx.lineTo(x + 13, y - 152 + Math.sin(t * 0.006) * 7);
    ctx.closePath(); ctx.fill();
  }
  // name plate
  ctx.font = "700 19px Georgia, serif"; ctx.textAlign = "center";
  const label = `${port.name} · ${port.cargo}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = "rgba(6,40,58,.88)"; ctx.fillRect(x - tw / 2 - 10, y + 138, tw + 20, 27);
  ctx.fillStyle = "#fff3d6"; ctx.fillText(label, x, y + 157);
}

export function drawRoute(ctx, from, to, cam, t) {
  const ax = from.x - cam.x, ay = from.y - cam.y - 60;
  const bx = to.x - cam.x, by = to.y - cam.y - 60;
  const mx = (ax + bx) / 2, my = Math.min(ay, by) - Math.hypot(bx - ax, by - ay) * 0.16;
  ctx.save();
  ctx.strokeStyle = "rgba(255,209,102,.95)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.setLineDash([16, 13]); ctx.lineDashOffset = -t * 0.045;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(ax, ay, 7, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawBoat(ctx, boat, cam, t) {
  const x = boat.x - cam.x, y = boat.y - cam.y + Math.sin(t * 0.003) * 2.5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(boat.angle);
  // wake
  ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 3;
  if (Math.abs(boat.speed) > 0.4) {
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-34 - Math.abs(boat.speed) * 26, -13 - Math.abs(boat.speed) * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-34 - Math.abs(boat.speed) * 26, 13 + Math.abs(boat.speed) * 4); ctx.stroke();
  }
  // hull of a pinisi schooner
  ctx.fillStyle = "#6e4525";
  ctx.beginPath();
  ctx.moveTo(46, 0); ctx.quadraticCurveTo(28, 17, -8, 18); ctx.lineTo(-38, 12);
  ctx.quadraticCurveTo(-46, 0, -38, -12); ctx.lineTo(-8, -18);
  ctx.quadraticCurveTo(28, -17, 46, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8a5a33";
  ctx.beginPath(); ctx.ellipse(2, 0, 34, 12.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#a4713f"; ctx.fillRect(-30, -8, 20, 16);
  // two masts, tan sails bellied by the wind
  for (const [mx, s] of [[14, 1], [-16, 0.78]]) {
    ctx.strokeStyle = "#4a3220"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, -64 * s); ctx.stroke();
    const belly = 15 * s + Math.sin(t * 0.004 + mx) * 2.5;
    ctx.fillStyle = "#f6ead2";
    ctx.beginPath();
    ctx.moveTo(mx, -62 * s);
    ctx.quadraticCurveTo(mx + belly + 16 * s, -34 * s, mx + 4, -8 * s);
    ctx.quadraticCurveTo(mx + belly * 0.4, -34 * s, mx, -62 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(150,115,70,.55)"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = "#e4572e";
    ctx.beginPath(); ctx.moveTo(mx, -64 * s); ctx.lineTo(mx + 17 * s, -59 * s); ctx.lineTo(mx, -54 * s); ctx.closePath(); ctx.fill();
  }
  // the captain on deck
  drawSailor(ctx, -26, 2, t, boat.walkPhase);
  ctx.restore();
}

export function drawSailor(ctx, x, y, t, phase = 0) {
  const bob = Math.abs(Math.sin(phase)) * 2.2;
  ctx.save(); ctx.translate(x, y - bob);
  ctx.strokeStyle = "#33305e"; ctx.lineWidth = 4.6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(Math.sin(phase) * 7, 19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-Math.sin(phase) * 7, 19); ctx.stroke();
  ctx.fillStyle = "#c0392b"; ctx.fillRect(-6, -8, 12, 17);
  ctx.fillStyle = "#f0c297"; ctx.beginPath(); ctx.arc(0, -14, 6.4, 0, 7); ctx.fill();
  ctx.fillStyle = "#e9c46a";
  ctx.beginPath(); ctx.ellipse(0, -18, 11, 3.6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -19, 6, Math.PI, 0); ctx.fill();
  ctx.restore();
}

export function drawClouds(ctx, cam, w, h, t) {
  for (let i = 0; i < 9; i++) {
    const rnd = seeded(i * 31 + 7);
    const cx = ((rnd() * (WORLD_W + 600) + t * 0.012) % (WORLD_W + 600)) - 300 - cam.x;
    const cy = rnd() * WORLD_H - cam.y;
    if (cx < -260 || cy < -160 || cx > w + 260 || cy > h + 160) continue;
    ctx.fillStyle = "rgba(8,50,70,.16)";
    for (let b = 0; b < 5; b++) { ctx.beginPath(); ctx.ellipse(cx + b * 44 - 80, cy + 26 + (b % 2) * 12, 62, 20, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.88)";
    for (let b = 0; b < 5; b++) { ctx.beginPath(); ctx.ellipse(cx + b * 44 - 80, cy + (b % 2) * 12, 58, 21, 0, 0, 7); ctx.fill(); }
  }
}

export function drawMinimap(ctx, state, w) {
  const mw = 252, mh = 156, mx = w - mw - 16, my = 14;
  ctx.fillStyle = "rgba(243,228,190,.94)"; ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 3; ctx.strokeRect(mx, my, mw, mh);
  const sx = mw / WORLD_W, sy = mh / WORLD_H;
  for (const isl of ISLANDS) {
    ctx.fillStyle = `hsl(${isl.hue} 40% 38%)`;
    ctx.beginPath(); ctx.ellipse(mx + isl.x * sx, my + isl.y * sy, isl.rx * sx, isl.ry * sy, isl.tilt || 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "#c8552f"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(mx + state.questFrom.x * sx, my + state.questFrom.y * sy);
  ctx.lineTo(mx + state.questTo.x * sx, my + state.questTo.y * sy); ctx.stroke();
  ctx.setLineDash([]);
  for (const p of PORTS) {
    ctx.fillStyle = p === state.questTo ? "#e63946" : "#5e4226";
    ctx.beginPath(); ctx.arc(mx + p.x * sx, my + p.y * sy, p === state.questTo ? 4.4 : 2.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#123c69";
  ctx.beginPath(); ctx.arc(mx + state.boat.x * sx, my + state.boat.y * sy, 4.6, 0, 7); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.font = "700 12px Georgia, serif"; ctx.textAlign = "left"; ctx.fillStyle = "#5e4226";
  ctx.fillText("SPICE CHART", mx + 8, my + 16);
}

export function drawChart(ctx, state, w, h) {
  ctx.fillStyle = "rgba(4,26,40,.72)"; ctx.fillRect(0, 0, w, h);
  const cw = Math.min(w - 90, 1120), ch = cw * WORLD_H / WORLD_W;
  const cx = (w - cw) / 2, cy = (h - ch) / 2;
  ctx.fillStyle = "#f3e4be"; ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 5; ctx.strokeRect(cx, cy, cw, ch);
  const sx = cw / WORLD_W, sy = ch / WORLD_H;
  ctx.strokeStyle = "rgba(138,104,68,.35)"; ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(cx + cw * i / 8, cy); ctx.lineTo(cx + cw * i / 8, cy + ch); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy + ch * i / 8); ctx.lineTo(cx + cw, cy + ch * i / 8); ctx.stroke();
  }
  for (const isl of ISLANDS) {
    ctx.fillStyle = `hsl(${isl.hue} 42% 40%)`;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = islandPoint(isl, i / 40 * Math.PI * 2, 1);
      const px = cx + p.x * sx, py = cy + p.y * sy;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.font = "italic 600 14px Georgia, serif"; ctx.textAlign = "center"; ctx.fillStyle = "#3d5a34";
    ctx.fillText(isl.name, cx + isl.x * sx, cy + isl.y * sy);
  }
  ctx.strokeStyle = "#c8552f"; ctx.lineWidth = 3.4; ctx.setLineDash([11, 9]);
  ctx.beginPath();
  ctx.moveTo(cx + state.questFrom.x * sx, cy + state.questFrom.y * sy);
  ctx.quadraticCurveTo(cx + (state.questFrom.x + state.questTo.x) / 2 * sx,
    cy + Math.min(state.questFrom.y, state.questTo.y) * sy - 46,
    cx + state.questTo.x * sx, cy + state.questTo.y * sy);
  ctx.stroke(); ctx.setLineDash([]);
  ctx.font = "700 15px Georgia, serif";
  for (const p of PORTS) {
    ctx.fillStyle = p === state.questTo ? "#e63946" : "#5e4226";
    ctx.beginPath(); ctx.arc(cx + p.x * sx, cy + p.y * sy, p === state.questTo ? 6 : 4, 0, 7); ctx.fill();
    ctx.fillStyle = "#4a3520"; ctx.fillText(p.name, cx + p.x * sx, cy + p.y * sy - 10);
  }
  ctx.fillStyle = "#123c69";
  ctx.beginPath(); ctx.arc(cx + state.boat.x * sx, cy + state.boat.y * sy, 7, 0, 7); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.4; ctx.stroke();
  // compass rose
  const rx = cx + cw - 74, ry = cy + 74;
  ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(rx, ry, 42, 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, len = i % 2 ? 26 : 42;
    ctx.fillStyle = i === 0 ? "#c8552f" : "#8a6844";
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(a - 0.12) * 8, ry + Math.sin(a - 0.12) * 8);
    ctx.lineTo(rx + Math.cos(a) * len, ry + Math.sin(a) * len);
    ctx.lineTo(rx + Math.cos(a + 0.12) * 8, ry + Math.sin(a + 0.12) * 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.font = "700 17px Georgia, serif"; ctx.fillStyle = "#5e4226";
  ctx.fillText("N", rx, ry - 50);
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("NUSANTARA — THE SPICE ROUTE", cx + cw / 2, cy + 34);
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillText("M to close the chart", cx + cw / 2, cy + ch - 16);
}

export function drawHud(ctx, state, w) {
  // slim quest banner, top-left
  ctx.fillStyle = "rgba(6,40,58,.88)";
  const text = `⚓ ${state.quest.text}`;
  ctx.font = "700 19px Georgia, serif";
  const tw = Math.min(ctx.measureText(text).width + 30, w - 310);
  ctx.beginPath(); ctx.roundRect(14, 14, tw, 58, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,.8)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#fff3d6"; ctx.textAlign = "left";
  ctx.fillText(text, 30, 40, tw - 28);
  ctx.font = "15px Georgia, serif"; ctx.fillStyle = "#ffd166";
  const dist = Math.round(Math.hypot(state.questTo.x - state.boat.x, state.questTo.y - state.boat.y) / 10);
  ctx.fillText(`Cargo: ${state.cargo}   ·   ${state.questTo.name} ${dist} leagues   ·   ${state.gold} gold   ·   Day ${state.day}`, 30, 63, tw - 28);
  if (state.toast && performance.now() < state.toastUntil) {
    ctx.font = "700 24px Georgia, serif"; ctx.textAlign = "center";
    const ttw = ctx.measureText(state.toast).width + 44;
    ctx.fillStyle = "rgba(6,40,58,.92)";
    ctx.beginPath(); ctx.roundRect((w - ttw) / 2, 88, ttw, 46, 14); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.stroke();
    ctx.fillStyle = "#ffe9b8"; ctx.fillText(state.toast, w / 2, 119);
  }
  if (state.prompt) {
    ctx.font = "700 19px Georgia, serif"; ctx.textAlign = "center";
    const ptw = ctx.measureText(state.prompt).width + 40;
    ctx.fillStyle = "rgba(6,40,58,.9)";
    ctx.beginPath(); ctx.roundRect((w - ptw) / 2, 700, ptw, 42, 12); ctx.fill();
    ctx.fillStyle = "#fff3d6"; ctx.fillText(state.prompt, w / 2, 728);
  }
}

export { LANDMARKS, PORTS };
