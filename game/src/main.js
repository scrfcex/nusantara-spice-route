// Nusantara — Sail the Spice Route. An open-world sailing game: cross a
// whole archipelago by pinisi schooner, dock at eleven ports, walk their
// towns on foot, and run the spice-route quest chain island to island.
import { PORTS, LANDMARKS, QUESTS, WORLD_W, WORLD_H, onLand, nearestPort } from "./world.js";
import {
  drawSea, drawIsland, drawLandmark, drawPort, drawRoute, drawBoat,
  drawSailor, drawClouds, drawMinimap, drawChart, drawHud,
} from "./render.js";
import { ISLANDS } from "./world.js";

const canvas = document.getElementById("sea");
const ctx = canvas.getContext("2d");
const W = 1280, H = 800;
canvas.width = W; canvas.height = H;

const portByName = (name) => PORTS.find((p) => p.name === name);

const state = {
  boat: { x: 760, y: 1280, angle: -Math.PI / 2, speed: 0, walkPhase: 0 },
  walker: { x: 760, y: 1460, phase: 0, facing: 1 },
  mode: "sail",           // "sail" on the schooner, "walk" ashore in a port town
  questIndex: 0,
  cargo: "batik cloth",
  gold: 40,
  day: 1,
  clock: 0.32,            // fraction of the day; dusk and night follow
  chart: false,
  toast: "", toastUntil: 0,
  prompt: "",
  delivered: 0,
};
state.quest = QUESTS[0];
state.questFrom = portByName(state.quest.from);
state.questTo = portByName(state.quest.to);

const keys = new Set();
addEventListener("keydown", (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === "m") state.chart = !state.chart;
  if (e.key.toLowerCase() === "e") interact();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

function toast(text) {
  state.toast = text;
  state.toastUntil = performance.now() + 4200;
}

function loadQuest(index) {
  state.questIndex = index % QUESTS.length;
  state.quest = QUESTS[state.questIndex];
  state.questFrom = portByName(state.quest.from);
  state.questTo = portByName(state.quest.to);
  state.cargo = state.questFrom.cargo;
}

// Docking and boarding: E near a pier steps ashore; E near the boat re-boards.
function interact() {
  if (state.mode === "sail") {
    const { port, dist } = nearestPort(state.boat.x, state.boat.y);
    if (dist < 190) {
      state.mode = "walk";
      state.walker.x = port.x; state.walker.y = port.y + 60;
      state.boat.x = port.x; state.boat.y = port.y - 120; state.boat.speed = 0;
      arrive(port);
    }
  } else if (Math.hypot(state.walker.x - state.boat.x, state.walker.y - state.boat.y) < 210) {
    state.mode = "sail";
    toast("Sails up! The monsoon wind is fair.");
  }
}

function arrive(port) {
  if (port === state.questTo) {
    const pay = 90 + state.questIndex * 35;
    state.gold += pay; state.delivered++;
    toast(`Delivered ${state.cargo} to ${port.name} — +${pay} gold!`);
    loadQuest(state.questIndex + 1);
    if (state.delivered === QUESTS.length) toast("The full spice ring sailed — Admiral of Nusantara!");
  } else {
    toast(`Welcome to ${port.name}, home of ${port.cargo}.`);
  }
}

function update(dt) {
  state.clock = (state.clock + dt / 240000) % 1;
  if (state.clock < dt / 240000) state.day++;
  const up = keys.has("w") || keys.has("arrowup");
  const down = keys.has("s") || keys.has("arrowdown");
  const left = keys.has("a") || keys.has("arrowleft");
  const right = keys.has("d") || keys.has("arrowright");

  if (state.mode === "sail") {
    const full = keys.has("shift");
    const target = up ? (full ? 5.6 : 3.4) : down ? -1.4 : 0;
    state.boat.speed += (target - state.boat.speed) * Math.min(1, dt * 0.0016);
    if (keys.has(" ")) state.boat.speed *= 0.92;
    if (left) state.boat.angle -= dt * 0.0019 * (0.5 + Math.abs(state.boat.speed) * 0.22);
    if (right) state.boat.angle += dt * 0.0019 * (0.5 + Math.abs(state.boat.speed) * 0.22);
    const nx = state.boat.x + Math.cos(state.boat.angle) * state.boat.speed * dt * 0.06;
    const ny = state.boat.y + Math.sin(state.boat.angle) * state.boat.speed * dt * 0.06;
    if (!onLand(nx, ny)) { state.boat.x = nx; state.boat.y = ny; }
    else state.boat.speed *= 0.4; // shoal water: the hull scrapes and slows
    state.boat.x = Math.max(60, Math.min(WORLD_W - 60, state.boat.x));
    state.boat.y = Math.max(60, Math.min(WORLD_H - 60, state.boat.y));
    state.boat.walkPhase += dt * 0.004;
    const { port, dist } = nearestPort(state.boat.x, state.boat.y);
    state.prompt = dist < 190 ? `E — dock at ${port.name}` : "";
  } else {
    const sp = (keys.has("shift") ? 0.34 : 0.21) * dt;
    let mx = (right ? 1 : 0) - (left ? 1 : 0);
    let my = (down ? 1 : 0) - (up ? 1 : 0);
    if (mx || my) {
      const len = Math.hypot(mx, my); mx /= len; my /= len;
      const nx = state.walker.x + mx * sp, ny = state.walker.y + my * sp;
      if (onLand(nx, ny)) { state.walker.x = nx; state.walker.y = ny; }
      state.walker.phase += dt * 0.016;
      if (mx) state.walker.facing = Math.sign(mx);
    }
    const near = Math.hypot(state.walker.x - state.boat.x, state.walker.y - state.boat.y) < 210;
    state.prompt = near ? "E — board the pinisi and sail" : "Explore the town — the pier is north";
  }
}

function camera() {
  const focus = state.mode === "sail" ? state.boat : state.walker;
  return {
    x: Math.max(0, Math.min(WORLD_W - W, focus.x - W / 2)),
    y: Math.max(0, Math.min(WORLD_H - H, focus.y - H / 2)),
  };
}

function nightAmount() {
  const c = state.clock;
  if (c > 0.78 || c < 0.08) return 1;
  if (c > 0.68) return (c - 0.68) / 0.1;
  if (c < 0.18) return 1 - (c - 0.08) / 0.1;
  return 0;
}

function draw(t) {
  const cam = camera();
  const night = nightAmount();
  drawSea(ctx, cam, W, H, t, night);
  drawRoute(ctx, state.questFrom, state.questTo, cam, t);
  for (const isl of ISLANDS) drawIsland(ctx, isl, cam, t);
  for (const lm of LANDMARKS) drawLandmark(ctx, lm, cam, t);
  for (const port of PORTS) drawPort(ctx, port, cam, t, port === state.questTo);
  drawBoat(ctx, state.boat, cam, t);
  if (state.mode === "walk") {
    ctx.save();
    ctx.translate(state.walker.x - cam.x, state.walker.y - cam.y);
    ctx.scale(state.walker.facing * 1.5, 1.5);
    drawSailor(ctx, 0, 0, t, state.walker.phase);
    ctx.restore();
    ctx.font = "700 15px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(6,40,58,.85)";
    ctx.fillRect(state.walker.x - cam.x - 34, state.walker.y - cam.y - 62, 68, 21);
    ctx.fillStyle = "#ffe9b8";
    ctx.fillText("Captain", state.walker.x - cam.x, state.walker.y - cam.y - 47);
  }
  drawClouds(ctx, cam, W, H, t);
  if (night > 0) {
    ctx.fillStyle = `rgba(6,18,48,${night * 0.42})`; ctx.fillRect(0, 0, W, H);
    // lantern glow around the boat at night
    const bx = state.boat.x - cam.x, by = state.boat.y - cam.y;
    const glow = ctx.createRadialGradient(bx, by, 8, bx, by, 190);
    glow.addColorStop(0, `rgba(255,196,86,${night * 0.5})`);
    glow.addColorStop(1, "rgba(255,196,86,0)");
    ctx.fillStyle = glow; ctx.fillRect(bx - 200, by - 200, 400, 400);
    ctx.fillStyle = "#fff8e0";
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173) % W, sy = (i * 97) % (H * 0.5);
      ctx.globalAlpha = night * (0.4 + (i % 5) * 0.12);
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }
  drawHud(ctx, state, W);
  drawMinimap(ctx, state, W);
  if (state.chart) drawChart(ctx, state, W, H);
}

// Screenshot presets: real game states, posed for the dossier cover shots.
const shot = new URLSearchParams(location.search).get("shot");
if (shot === "cover") {
  state.boat.x = 2060; state.boat.y = 1440; state.boat.angle = -0.18; state.boat.speed = 3;
  loadQuest(0); state.gold = 130;
} else if (shot === "chart") {
  state.boat.x = 1900; state.boat.y = 1250; state.chart = true; loadQuest(1);
} else if (shot === "port") {
  state.mode = "walk";
  state.boat.x = 2620; state.boat.y = 1490; state.boat.angle = Math.PI / 2;
  state.walker.x = 2570; state.walker.y = 1360; state.walker.phase = 2;
  loadQuest(0); state.gold = 220;
  toast("Delivered batik cloth to Makassar — +90 gold!");
} else if (shot === "night") {
  state.boat.x = 3180; state.boat.y = 560; state.boat.angle = -0.9; state.boat.speed = 3;
  state.clock = 0.86; loadQuest(2); state.gold = 410; state.day = 3;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  if (!shot) update(dt);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
