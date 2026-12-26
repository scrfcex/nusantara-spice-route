// Nusantara — Sail the Spice Route, in real 3D.
// A third-person open-world sailing game across the Indonesian archipelago:
// every island is extruded from its true coastline polygon (world.js), the
// pinisi is a lofted hull under curved gaff sails, and the chase camera
// rides astern as you run the spice-route quest chain port to port.
import * as THREE from "../vendor/three.module.min.js";
import { ISLANDS, PORTS, LANDMARKS, QUESTS, WORLD_W, WORLD_H, onLand, nearestPort } from "./world.js";

// ---- world <-> scene mapping: chart units -> metres, north = -Z ----------
const S = 0.1;
const w2x = (x) => (x - WORLD_W / 2) * S;
const w2z = (y) => (y - WORLD_H / 2) * S;
const islandH = (isl) => 0.55 + Math.min(1.5, Math.sqrt(isl.area) / 420);

// Deterministic RNG so the archipelago is the same every voyage.
let seed = 20261226;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + rnd() * (b - a);

// ---- renderer / scene ------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById("stage").appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa8d8ea, 110, 560);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1600);
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 420;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.06;
sun.shadow.radius = 4;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfeaff, 0x35684a, 1.0);
scene.add(hemi);
// warm bounce fill from the sea/sky opposite the sun — lifts shadow sides
const fill = new THREE.DirectionalLight(0x9fd0e8, 0.55);
scene.add(fill, fill.target);

// ---- procedural canvas textures --------------------------------------------
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const speckle = (g, w, h, n, cols, rMin, rMax) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[(rnd() * cols.length) | 0];
    g.globalAlpha = rr(0.25, 0.8);
    g.beginPath(); g.arc(rnd() * w, rnd() * h, rr(rMin, rMax), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
};
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#3d7a38"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 5200, ["#2c612c", "#4c8f42", "#5da24e", "#386f35", "#74b45c", "#2a5527"], 1, 5);
  g.lineWidth = 1.4;
  for (let i = 0; i < 2600; i++) { // individual blades / leaf clusters
    const x = rnd() * w, y = rnd() * h;
    g.strokeStyle = ["#57a04b", "#6fb95e", "#2f6b31", "#87c46e"][(rnd() * 4) | 0];
    g.globalAlpha = rr(0.35, 0.9);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-3, 3), y - rr(4, 10)); g.stroke();
  }
  g.globalAlpha = 1;
}, 0.14, 0.14);
const sandTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#e6cf9a"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1500, ["#d9bd7f", "#f2e0b2", "#cbb276"], 0.6, 2.2);
}, 0.2, 0.2);
const cliffTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#6f6a58"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 26) { // sedimentary strata
    g.fillStyle = ["#7a7460", "#655f4e", "#837b66", "#5d6a52"][(y / 26) % 4];
    g.globalAlpha = 0.55; g.fillRect(0, y + rr(-4, 4), w, rr(10, 24));
  }
  g.globalAlpha = 1;
  speckle(g, w, h, 5200, ["#575341", "#8a8268", "#4e7a44", "#978d70", "#67785a", "#3f5c38"], 2, 9);
  g.strokeStyle = "rgba(45,42,32,.65)"; g.lineWidth = 2;
  for (let i = 0; i < 60; i++) { g.beginPath(); const x = rnd() * w;
    g.moveTo(x, rnd() * h * 0.4); g.lineTo(x + rr(-22, 22), h * rr(0.6, 1)); g.stroke(); }
  for (let i = 0; i < 500; i++) { // mossy ledges
    g.fillStyle = ["#4e7a44", "#5d8a4c", "#3d6838"][(rnd() * 3) | 0];
    g.globalAlpha = rr(0.3, 0.75);
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(6, 26), rr(2, 6), 0, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}, 0.65, 0.65);
const woodTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#7c4f2a"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) {
    g.fillStyle = ["#86582f", "#744824", "#8f6136"][(y / 32) % 3]; g.fillRect(0, y, w, 30);
    g.fillStyle = "rgba(40,22,8,.85)"; g.fillRect(0, y + 30, w, 2);
    g.strokeStyle = "rgba(60,36,14,.5)";
    for (let i = 0; i < 5; i++) {
      g.beginPath(); const gy = y + rr(4, 26);
      g.moveTo(0, gy); g.bezierCurveTo(w * 0.3, gy + rr(-3, 3), w * 0.7, gy + rr(-3, 3), w, gy); g.stroke();
    }
  }
  for (let i = 0; i < 26; i++) { // knots
    const x = rnd() * w, y = rnd() * h;
    g.strokeStyle = "rgba(45,26,10,.8)"; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, rr(3, 7), rr(2, 4), 0, 0, 7); g.stroke();
    g.fillStyle = "#3c2410"; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill();
  }
}, 2, 1);
const deckTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#a97a48"; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 24) {
    g.fillStyle = ["#b58552", "#9c6f3f", "#ad7f4c"][(x / 24) % 3]; g.fillRect(x, 0, 22, h);
    g.fillStyle = "rgba(50,30,10,.8)"; g.fillRect(x + 22, 0, 2, h);
  }
  speckle(g, w, h, 900, ["#8a6238", "#c09a66"], 0.6, 2);
  g.fillStyle = "rgba(35,22,12,.9)";
  for (let x = 12; x < w; x += 24) for (let y = 18; y < h; y += 64) {
    g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill();
  }
}, 3, 3);
const sailTex = canvasTex(512, 512, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#fff6e0"); grad.addColorStop(0.55, "#f3e5c3"); grad.addColorStop(1, "#e8d5ab");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(150,120,70,.45)"; g.lineWidth = 2;
  for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 86) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  speckle(g, w, h, 900, ["#e2cfa2", "#fffaf0"], 1, 3);
  // mega-mendung batik cloud arcs drifting across the cloth
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5; i++) {
    const cx = 40 + i * 108 + (row % 2) * 46, cy = 52 + row * 92;
    for (let k = 3; k >= 1; k--) {
      g.strokeStyle = ["rgba(46,90,110,.34)", "rgba(70,125,140,.30)", "rgba(120,165,165,.26)"][k - 1];
      g.lineWidth = 7;
      g.beginPath(); g.arc(cx, cy, 13 + k * 11, Math.PI * 0.95, Math.PI * 2.05); g.stroke();
    }
  }
  g.strokeStyle = "rgba(120,90,50,.55)"; g.lineWidth = 1.6; g.setLineDash([7, 6]);
  for (let x = 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.setLineDash([]);
  g.fillStyle = "#8e2f32"; g.fillRect(0, h - 58, w, 58);
  g.fillStyle = "#d9a441"; g.fillRect(0, h - 66, w, 6);
  g.fillStyle = "#f4d58a";
  for (let x = 26; x < w; x += 52) for (const [dx, dy] of [[0, -14], [14, 0], [0, 14], [-14, 0]]) {
    g.beginPath(); g.arc(x + dx, h - 29 + dy, 7, 0, 7); g.fill();
  }
  g.strokeStyle = "#b3542e"; g.lineWidth = 7;
  g.beginPath(); g.arc(w / 2, h * 0.38, 62, 0, 7); g.stroke();
  g.fillStyle = "#d98a3d"; g.beginPath(); g.arc(w / 2, h * 0.38, 34, 0, 7); g.fill();
  g.strokeStyle = "#b3542e"; g.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    g.beginPath();
    g.moveTo(w / 2 + Math.cos(a) * 74, h * 0.38 + Math.sin(a) * 74);
    g.lineTo(w / 2 + Math.cos(a) * 96, h * 0.38 + Math.sin(a) * 96);
    g.stroke();
  }
});
const roofTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#8d4028"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 22) for (let x = -11; x < w + 11; x += 22) {
    const ox = x + ((y / 22) % 2) * 11;
    const grad = g.createLinearGradient(ox, y, ox + 22, y);
    grad.addColorStop(0, "#7c3822"); grad.addColorStop(0.45, "#b85c38");
    grad.addColorStop(0.72, "#c96a40"); grad.addColorStop(1, "#74331e");
    g.fillStyle = grad;
    g.beginPath(); g.arc(ox + 11, y + 22, 12, Math.PI, 0); g.fill();
    g.strokeStyle = "rgba(60,26,12,.65)"; g.lineWidth = 2;
    g.beginPath(); g.arc(ox + 11, y + 22, 12, Math.PI, 0); g.stroke();
  }
  speckle(g, w, h, 500, ["#6e5a44", "#5d7a52"], 1, 3);
}, 2, 2);
const plasterTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#f0e2c4"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 1600, ["#e2d0aa", "#f7ecd2", "#d5bf92"], 1, 4);
  g.strokeStyle = "rgba(120,95,60,.35)"; g.lineWidth = 3;
  g.strokeRect(3, 3, w - 6, h - 6);
}, 1, 1);
const stoneTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#8d8a80"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) {
    g.fillStyle = ["#97938a", "#7f7c72", "#8a877d"][(x / 64 + y / 32) % 3];
    g.fillRect(x + ((y / 32) % 2) * 32 - 32, y, 60, 28);
  }
  speckle(g, w, h, 800, ["#6f6c62", "#a5a198", "#5d7a52"], 1, 3);
}, 2, 2);
const sarongTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#274b63"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = y % 64 ? "#31597a" : "#1f3f56"; g.fillRect(0, y, w, 16); }
  g.strokeStyle = "rgba(217,164,65,.85)"; g.lineWidth = 3;
  for (let x = 16; x < w; x += 42) for (let y = 16; y < h; y += 42) {
    g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 13, y); g.lineTo(x, y + 13); g.lineTo(x - 13, y);
    g.closePath(); g.stroke();
    g.fillStyle = "#c96a40"; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
  }
  speckle(g, w, h, 500, ["#3d6a8a", "#18344a"], 1, 2.5);
}, 2, 1);
const awningTex = canvasTex(256, 128, (g, w, h) => {
  for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? "#f2e3c2" : "#a83c32"; g.fillRect(x, 0, 32, h); }
  speckle(g, w, h, 600, ["#d8c49a", "#8e2f32"], 1, 3);
  g.fillStyle = "rgba(70,40,20,.35)"; g.fillRect(0, h - 8, w, 8);
}, 1, 1);
const leafTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#2e6b34"; g.fillRect(0, 0, w, h);
  // thousands of little leaf ellipses in layered greens — canopy close-up
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI, len = rr(5, 13);
    g.fillStyle = ["#1f5228", "#357a3c", "#478f45", "#5da24e", "#2c612c", "#74b45c", "#8fbf62"][(rnd() * 7) | 0];
    g.globalAlpha = rr(0.5, 1);
    g.beginPath();
    g.ellipse(x, y, len, len * 0.38, a, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  speckle(g, w, h, 700, ["#173d1e", "#a8d47e"], 0.8, 2.4);
}, 3, 3);
const barkTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#5d4028"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) {
    const x = rnd() * w;
    g.strokeStyle = ["#4a3018", "#70522f", "#3c2812", "#85643c"][(rnd() * 4) | 0];
    g.lineWidth = rr(1.5, 4.5); g.globalAlpha = rr(0.4, 0.9);
    g.beginPath(); g.moveTo(x, -10);
    g.bezierCurveTo(x + rr(-9, 9), h * 0.33, x + rr(-9, 9), h * 0.66, x + rr(-6, 6), h + 10);
    g.stroke();
  }
  g.globalAlpha = 1;
  speckle(g, w, h, 500, ["#2e1e0e", "#8a6a42"], 0.8, 2.6);
}, 1, 2);
const glowTex = canvasTex(128, 128, (g, w, h) => {
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
});

// ---- sky dome + ocean -------------------------------------------------------
const skyUni = {
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uNight: { value: 0 },
  uDusk: { value: 0 },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 32, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: skyUni,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uSunDir; uniform float uNight; uniform float uDusk;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        float h = clamp(vDir.y, -0.08, 1.0);
        vec3 day = mix(vec3(0.84,0.93,0.97), vec3(0.10,0.42,0.80), pow(max(h,0.0), 0.48));
        vec3 dusk = mix(vec3(1.05,0.58,0.28), vec3(0.22,0.30,0.62), pow(max(h,0.0), 0.42));
        vec3 night = mix(vec3(0.13,0.20,0.38), vec3(0.02,0.04,0.13), pow(max(h,0.0), 0.55));
        vec3 col = mix(day, dusk, uDusk);
        col = mix(col, night, uNight);
        float sd = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += vec3(1.0,0.78,0.45) * pow(sd, 260.0) * 2.0 * (1.0-uNight);
        col += vec3(1.0,0.62,0.30) * pow(sd, 24.0) * 0.55 * (0.35 + uDusk);
        col += vec3(1.0,0.50,0.22) * pow(sd, 5.0) * 0.42 * uDusk;
        col += vec3(1.0,0.72,0.45) * exp(-abs(vDir.y) * 9.0) * 0.30 * uDusk; // horizon afterglow
        col += vec3(0.9,0.95,1.0) * pow(max(dot(normalize(vDir), normalize(vec3(-uSunDir.x, abs(uSunDir.y)+0.35, -uSunDir.z))),0.0), 900.0) * 1.4 * uNight;
        vec3 cell = floor(normalize(vDir) * 220.0);
        float star = step(0.9978, hash(cell)) * uNight * smoothstep(0.03, 0.25, vDir.y);
        col += vec3(star);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(sky);

const oceanUni = {
  uTime: { value: 0 },
  uSunDir: skyUni.uSunDir,
  uNight: skyUni.uNight,
  uDusk: skyUni.uDusk,
  uCam: { value: new THREE.Vector3() },
};
const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(1500, 900, 160, 96),
  new THREE.ShaderMaterial({
    uniforms: oceanUni,
    vertexShader: `
      varying vec3 vWorld; varying float vCrest; uniform float uTime;
      // three Gerstner-ish swells: horizontal pinch + vertical lift
      vec3 gerstner(vec2 p, vec2 dir, float steep, float len, float speed, inout vec3 tang, inout vec3 binorm){
        float k = 6.28318 / len;
        float f = k * (dot(dir, p) - speed * uTime);
        float a = steep / k;
        tang += vec3(-dir.x*dir.x*steep*sin(f), dir.x*steep*cos(f), -dir.x*dir.y*steep*sin(f));
        binorm += vec3(-dir.x*dir.y*steep*sin(f), dir.y*steep*cos(f), -dir.y*dir.y*steep*sin(f));
        return vec3(dir.x*a*cos(f), a*sin(f), dir.y*a*cos(f));
      }
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 tang = vec3(1.0,0.0,0.0), binorm = vec3(0.0,0.0,1.0);
        vec3 disp = vec3(0.0);
        disp += gerstner(wp.xz, normalize(vec2(1.0,0.35)), 0.10, 26.0, 1.15, tang, binorm);
        disp += gerstner(wp.xz, normalize(vec2(-0.55,1.0)), 0.075, 14.0, 1.45, tang, binorm);
        disp += gerstner(wp.xz, normalize(vec2(0.8,-0.6)), 0.05, 7.5, 1.9, tang, binorm);
        wp.xyz += disp;
        vCrest = clamp(disp.y * 2.4 + 0.5, 0.0, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      varying vec3 vWorld; varying float vCrest;
      uniform float uTime; uniform vec3 uSunDir; uniform float uNight; uniform float uDusk; uniform vec3 uCam;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++){ v += a * noise(p); p = rot * p * 2.03 + 11.7; a *= 0.5; }
        return v;
      }
      // detail normal from scrolling fbm, three scales, no sin-grid
      vec3 detailNormal(vec2 p){
        float e = 0.22;
        vec2 flow = vec2(uTime*0.55, uTime*0.34);
        float hC = fbm(p*0.55 + flow) * 0.9 + fbm(p*1.7 - flow*1.6) * 0.45 + fbm(p*4.6 + flow*2.6) * 0.18;
        float hX = fbm((p+vec2(e,0.0))*0.55 + flow) * 0.9 + fbm((p+vec2(e,0.0))*1.7 - flow*1.6) * 0.45
                 + fbm((p+vec2(e,0.0))*4.6 + flow*2.6) * 0.18;
        float hZ = fbm((p+vec2(0.0,e))*0.55 + flow) * 0.9 + fbm((p+vec2(0.0,e))*1.7 - flow*1.6) * 0.45
                 + fbm((p+vec2(0.0,e))*4.6 + flow*2.6) * 0.18;
        return normalize(vec3((hC-hX)*1.15, 1.0, (hC-hZ)*1.15));
      }
      void main(){
        vec2 p = vWorld.xz;
        vec3 n = detailNormal(p);
        vec3 viewDir = normalize(uCam - vWorld);
        float ndv = max(dot(viewDir, n), 0.0);
        float fres = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);
        // body colour: deep teal -> tropical turquoise on crests (subsurface feel)
        vec3 deep = mix(vec3(0.012,0.16,0.27), vec3(0.008,0.045,0.11), uNight);
        vec3 shallow = mix(vec3(0.05,0.52,0.55), vec3(0.03,0.15,0.26), uNight);
        vec3 crestCol = mix(vec3(0.16,0.72,0.68), vec3(0.06,0.24,0.34), uNight);
        float bodyMix = clamp(fbm(p*0.08 + uTime*0.05)*0.75 + vCrest*0.45, 0.0, 1.0);
        vec3 col = mix(deep, shallow, bodyMix);
        float sunFacing = pow(max(dot(viewDir, -normalize(uSunDir)), 0.0), 3.0);
        col = mix(col, crestCol, vCrest * vCrest * (0.25 + 0.55*sunFacing) * (1.0-uNight*0.7));
        // sky reflection tinted by reflected ray height
        vec3 refl = reflect(-viewDir, n);
        vec3 skyRef = mix(vec3(0.62,0.80,0.90), vec3(0.16,0.38,0.68), clamp(refl.y*1.6, 0.0, 1.0));
        skyRef = mix(skyRef, vec3(0.08,0.13,0.30), uNight);
        skyRef = mix(skyRef, vec3(1.0,0.55,0.30), uDusk * pow(max(dot(refl, normalize(uSunDir)),0.0), 3.0) * 0.9 + uDusk*0.18);
        col = mix(col, skyRef, clamp(fres*1.25, 0.0, 0.92));
        // sun glitter path: tight spec + broad sheen, broken by detail noise
        vec3 hv = normalize(viewDir + normalize(uSunDir));
        float ndh = max(dot(n, hv), 0.0);
        float glitter = pow(ndh, 620.0) * 3.2 + pow(ndh, 90.0) * 0.35;
        glitter *= 0.65 + 0.7 * noise(p*3.4 + uTime*1.3);
        vec3 sunCol = mix(vec3(1.0,0.86,0.60), vec3(1.0,0.55,0.28), uDusk);
        col += sunCol * glitter * (1.0 - uNight*0.82);
        col += vec3(0.75,0.85,1.0) * pow(ndh, 420.0) * 1.1 * uNight; // moon glitter
        // foam: fbm lace on crests only, soft edges
        float foamN = fbm(p*1.35 - vec2(uTime*0.42, uTime*0.2));
        float foam = smoothstep(0.72, 0.92, vCrest*0.62 + foamN*0.55) * smoothstep(0.45, 0.75, foamN);
        col = mix(col, vec3(0.93,0.98,1.0), foam * 0.42 * (1.0-uNight*0.5));
        float dist = length(uCam - vWorld);
        float fogF = smoothstep(110.0, 560.0, dist);
        vec3 fogCol = mix(vec3(0.62,0.83,0.91), vec3(0.05,0.09,0.20), uNight);
        fogCol = mix(fogCol, vec3(0.98,0.62,0.42), uDusk*0.55);
        gl_FragColor = vec4(mix(col, fogCol, fogF), 1.0);
      }`,
  })
);
ocean.rotation.x = -Math.PI / 2;
ocean.position.y = 0;
scene.add(ocean);

// ---- islands: extruded true coastlines --------------------------------------
const grassMats = [0xffffff, 0xe8f2d8, 0xd4e8c0, 0xf2ecd2].map((c) =>
  new THREE.MeshStandardMaterial({ map: grassTex, bumpMap: grassTex, bumpScale: 0.6,
    color: c, roughness: 0.95, flatShading: true }));
const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, bumpMap: sandTex, bumpScale: 0.35, roughness: 1 });
const cliffMat = new THREE.MeshStandardMaterial({ map: cliffTex, bumpMap: cliffTex, bumpScale: 1.4,
  roughness: 1, flatShading: true });
const foamMat = new THREE.MeshStandardMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.38,
  roughness: 0.35, depthWrite: false });

function islandShape(isl, scale = 1) {
  const shape = new THREE.Shape();
  isl.pts.forEach((p, i) => {
    const x = w2x(isl.x + (p.x - isl.x) * scale);
    const z = w2z(isl.y + (p.y - isl.y) * scale);
    if (i === 0) shape.moveTo(x, z); else shape.lineTo(x, z);
  });
  shape.closePath();
  return shape;
}
function extrudeIsland(isl, scale, height, bevel, mats) {
  const geo = new THREE.ExtrudeGeometry(islandShape(isl, scale), {
    depth: height, bevelEnabled: bevel > 0, bevelThickness: bevel,
    bevelSize: bevel * 1.4, bevelSegments: 2, steps: 1,
  });
  geo.rotateX(Math.PI / 2); // shape Y -> world Z, extrusion -> down
  const mesh = new THREE.Mesh(geo, mats);
  mesh.position.y = height + bevel;
  mesh.receiveShadow = true; mesh.castShadow = true;
  return mesh;
}
const worldGroup = new THREE.Group();
scene.add(worldGroup);
for (const isl of ISLANDS) {
  const h = islandH(isl);
  isl.h3 = h + 0.75;
  // lapping foam ring, sand shelf just offshore, then the green island
  const foam = extrudeIsland(isl, 1.115, 0.07, 0.16, [foamMat, foamMat]);
  foam.castShadow = false;
  worldGroup.add(foam);
  worldGroup.add(extrudeIsland(isl, 1.06, 0.26, 0.3, [sandMat, sandMat]));
  worldGroup.add(extrudeIsland(isl, 1.0, h, 0.75,
    [grassMats[(isl.seed + isl.name.length) % grassMats.length], cliffMat]));
  // a darker jungle heartland raised a little, following the same coast
  if (isl.area > 9000) {
    const inner = extrudeIsland(isl, 0.68, h + 0.5, 0.7,
      [grassMats[(isl.seed + 1) % grassMats.length], cliffMat]);
    worldGroup.add(inner);
  }
}
const groundY = (wx, wy) => {
  const isl = onLand(wx, wy);
  return isl ? isl.h3 : 0;
};

// merge simple geometries into one (for instanced branches / palm fronds)
function mergeGeos(geos) {
  let total = 0;
  const parts = geos.map((g) => { const n = g.index ? g.toNonIndexed() : g; total += n.attributes.position.count; return n; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return out;
}
const xform = (geo, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => {
  geo.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(s, s, s)));
  return geo;
};

// ---- jungle: instanced trees + hills ----------------------------------------
{
  const spots = [];
  let guard = 0;
  while (spots.length < 3400 && guard++ < 60000) {
    const wx = rr(80, WORLD_W - 80), wy = rr(60, WORLD_H - 60);
    const isl = onLand(wx, wy);
    if (!isl) continue;
    if (PORTS.some((p) => Math.hypot(p.x - wx, p.y - wy) < 58)) continue;
    spots.push({ wx, wy, isl });
  }
  // trunk with root flare + three angled branches reaching into the canopy
  const trunkGeo = mergeGeos([
    xform(new THREE.CylinderGeometry(0.085, 0.19, 1.25, 7), 0, 0.62, 0),
    xform(new THREE.CylinderGeometry(0.24, 0.34, 0.3, 7), 0, 0.1, 0),
    xform(new THREE.CylinderGeometry(0.035, 0.07, 0.85, 5), 0.26, 1.32, 0.05, 0, 0, -0.72),
    xform(new THREE.CylinderGeometry(0.03, 0.06, 0.8, 5), -0.24, 1.36, -0.08, 0.25, 0, 0.78),
    xform(new THREE.CylinderGeometry(0.028, 0.055, 0.75, 5), 0.02, 1.42, 0.26, 0.8, 0, 0.1),
  ]);
  const lumpy = (geo, amt) => {
    const cp = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < cp.count; i++) {
      v.fromBufferAttribute(cp, i);
      const n = Math.sin(v.x * 12.3 + v.y * 7.7) * Math.cos(v.z * 10.1 - v.y * 5.3)
        + 0.6 * Math.sin(v.z * 17.1 + v.x * 9.4);
      v.multiplyScalar(1 + n * amt);
      cp.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  };
  // canopy = three overlapping leaf-textured blobs, not one lollipop ball
  const blob = (r, x, y, z, sy) => {
    const g = lumpy(new THREE.IcosahedronGeometry(r, 1), 0.13);
    g.scale(1, sy, 1); g.translate(x, y, z);
    return g;
  };
  const canopyGeo = mergeGeos([
    blob(0.74, 0, 1.72, 0, 0.86),
    blob(0.52, 0.52, 1.42, 0.2, 0.8),
    blob(0.47, -0.5, 1.48, -0.18, 0.82),
  ]);
  const crownGeo = mergeGeos([
    blob(0.46, 0.16, 2.32, 0.08, 0.72),
    blob(0.34, -0.34, 2.12, -0.24, 0.7),
  ]);
  // palm: curved segmented trunk + 10 arched frond strips + coconut cluster
  const palmTrunkGeo = mergeGeos([0, 1, 2, 3].map((i) =>
    xform(new THREE.CylinderGeometry(0.075 - i * 0.008, 0.09 - i * 0.008, 0.62, 6),
      i * i * 0.045, 0.3 + i * 0.56, 0, 0, 0, -i * 0.09)));
  const frond = (a, tilt, len) => {
    const g = new THREE.PlaneGeometry(len, 0.2, 6, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / len + 0.5; // 0 base -> 1 tip
      p.setY(i, p.getY(i) * (1 - u * 0.85) - u * u * 0.85); // taper + droop
      p.setX(i, p.getX(i) + len / 2);
    }
    g.computeVertexNormals();
    return xform(g, 0.42, 2.32, 0, 0, a, tilt);
  };
  const palmGeo = mergeGeos([
    ...Array.from({ length: 10 }, (_, i) => frond(i / 10 * Math.PI * 2 + 0.3, rr(-0.12, 0.3), rr(1.25, 1.55))),
    xform(new THREE.SphereGeometry(0.13, 8, 6), 0.36, 2.18, 0.12),
    xform(new THREE.SphereGeometry(0.12, 8, 6), 0.5, 2.16, -0.1),
    xform(new THREE.SphereGeometry(0.11, 8, 6), 0.44, 2.08, 0.02),
  ]);
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, bumpMap: leafTex,
    bumpScale: 0.9, roughness: 0.95, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo,
    new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: barkTex, bumpScale: 0.7, roughness: 1 }), spots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, leafMat, spots.length);
  const palms = new THREE.InstancedMesh(palmGeo,
    new THREE.MeshStandardMaterial({ map: leafTex, color: 0xbfe8b0, roughness: 0.9,
      flatShading: true, side: THREE.DoubleSide }), spots.length);
  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo,
    new THREE.MeshStandardMaterial({ map: barkTex, color: 0xcbb59a, roughness: 1 }), spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const col = new THREE.Color();
  let palmCount = 0;
  spots.forEach((sp, i) => {
    const s = rr(0.55, 1.15);
    e.set(rr(-0.06, 0.06), rnd() * Math.PI * 2, rr(-0.06, 0.06)); q.setFromEuler(e);
    const y = sp.isl.h3 - 0.15 + (sp.isl.area > 9000 && rnd() < 0.4 ? 0.8 : 0);
    m.compose(new THREE.Vector3(w2x(sp.wx), y, w2z(sp.wy)), q, new THREE.Vector3(s, s * rr(0.9, 1.35), s));
    if (rnd() < 0.3) {
      palms.setMatrixAt(palmCount, m);
      palmTrunks.setMatrixAt(palmCount++, m);
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      trunks.setMatrixAt(i, zero);
      canopies.setMatrixAt(i, zero);
      crowns.setMatrixAt(i, zero);
    } else {
      trunks.setMatrixAt(i, m);
      canopies.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      // instance tint multiplies the leaf texture: keep it bright, vary hue
      col.setHSL(0.26 + rnd() * 0.1, rr(0.35, 0.6), rr(0.62, 0.92));
      canopies.setColorAt(i, col);
      crowns.setColorAt(i, col.clone().offsetHSL(0.02, 0.05, 0.14)); // sunlit top layer
    }
  });
  palms.count = palmCount;
  palmTrunks.count = palmCount;
  for (const im of [trunks, canopies, crowns, palms, palmTrunks]) {
    im.castShadow = true; im.receiveShadow = true; worldGroup.add(im);
  }
  // rolling hills in the interiors
  const hillGeo = new THREE.SphereGeometry(1, 10, 7);
  const hills = new THREE.InstancedMesh(hillGeo,
    new THREE.MeshStandardMaterial({ color: 0x4a7d40, roughness: 1, flatShading: true }), 260);
  let hi = 0; guard = 0;
  while (hi < 260 && guard++ < 20000) {
    const wx = rr(80, WORLD_W - 80), wy = rr(60, WORLD_H - 60);
    const isl = onLand(wx, wy);
    if (!isl || isl.area < 5000) continue;
    const r = rr(2.5, 6.5);
    m.compose(new THREE.Vector3(w2x(wx), isl.h3 - r * 0.55, w2z(wy)),
      new THREE.Quaternion(), new THREE.Vector3(r, r * rr(0.32, 0.5), r * rr(0.7, 1)));
    hills.setMatrixAt(hi++, m);
  }
  hills.count = hi; hills.receiveShadow = true; hills.castShadow = true;
  worldGroup.add(hills);
  // undergrowth bushes + shoreline boulders for ground-level detail
  const bushGeo = new THREE.IcosahedronGeometry(0.42, 1);
  bushGeo.scale(1, 0.62, 1); bushGeo.translate(0, 0.24, 0);
  const bushes = new THREE.InstancedMesh(bushGeo,
    new THREE.MeshStandardMaterial({ map: leafTex, bumpMap: leafTex, bumpScale: 0.7,
      roughness: 1, flatShading: true }), 1100);
  let bi = 0; guard = 0;
  while (bi < 1100 && guard++ < 40000) {
    const wx = rr(80, WORLD_W - 80), wy = rr(60, WORLD_H - 60);
    const isl = onLand(wx, wy);
    if (!isl) continue;
    const s2 = rr(0.6, 1.7);
    m.compose(new THREE.Vector3(w2x(wx), isl.h3 - 0.08, w2z(wy)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 7, 0)),
      new THREE.Vector3(s2, s2 * rr(0.7, 1.1), s2));
    bushes.setMatrixAt(bi, m);
    bushes.setColorAt(bi, col.setHSL(0.27 + rnd() * 0.09, rr(0.4, 0.65), rr(0.55, 0.9)));
    bi++;
  }
  bushes.count = bi; bushes.castShadow = bushes.receiveShadow = true;
  worldGroup.add(bushes);
  const rockGeo = new THREE.IcosahedronGeometry(0.55, 1);
  rockGeo.scale(1, 0.66, 0.85);
  const rocks = new THREE.InstancedMesh(rockGeo,
    new THREE.MeshStandardMaterial({ map: cliffTex, bumpMap: cliffTex, bumpScale: 0.8,
      roughness: 1, flatShading: true }), 480);
  let ri = 0; guard = 0;
  while (ri < 480 && guard++ < 60000) {
    const wx = rr(80, WORLD_W - 80), wy = rr(60, WORLD_H - 60);
    if (onLand(wx, wy)) continue;
    // keep only true shoreline: water here, land within a short step
    let nearLand = false;
    for (let a = 0; a < 8 && !nearLand; a++)
      nearLand = !!onLand(wx + Math.cos(a * 0.785) * 34, wy + Math.sin(a * 0.785) * 34);
    if (!nearLand) continue;
    const s2 = rr(0.5, 1.9);
    m.compose(new THREE.Vector3(w2x(wx), rr(-0.18, 0.22), w2z(wy)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.3, 0.3), rnd() * 7, rr(-0.3, 0.3))),
      new THREE.Vector3(s2, s2, s2));
    rocks.setMatrixAt(ri, m);
    rocks.setColorAt(ri, col.setHSL(0.1, rr(0.08, 0.22), rr(0.32, 0.5)));
    ri++;
  }
  rocks.count = ri; rocks.castShadow = rocks.receiveShadow = true;
  worldGroup.add(rocks);
}

// ---- port towns, piers, landmarks -------------------------------------------
const stallSpots = [], houseSpots = []; // remembered for the living-town pass
const wallCols = [0xf2e3c2, 0xe8d3ae, 0xf6ead2, 0xe3c39a, 0xd9e2d0, 0xf0d8c8, 0xe6dcc8, 0xd8c8a8];
{
  // towns laid out as two loose rings around each port, fronts facing the
  // plaza/pier — reads as a settlement, not scattered boxes
  const houses = [];
  for (const port of PORTS) {
    let placed = 0, guard = 0;
    while (placed < 22 && guard++ < 1400) {
      const ring = placed < 9 ? rr(34, 62) : rr(68, 128);
      const a = rnd() * Math.PI * 2;
      const wx = port.x + Math.cos(a) * ring, wy = port.y + Math.sin(a) * ring;
      if (!onLand(wx, wy)) continue;
      if (houses.some((h) => Math.hypot(h.wx - wx, h.wy - wy) < 42)) continue;
      const dx = w2x(port.x) - w2x(wx), dz = w2z(port.y) - w2z(wy);
      houses.push({ wx, wy, rot: Math.atan2(dx, dz) + rr(-0.28, 0.28),
        s: rr(0.95, 1.45), sy: rr(0.9, 1.3), tone: rnd(), port });
      houseSpots.push(houses[houses.length - 1]);
      placed++;
    }
  }
  const N = houses.length;
  const wallGeo = new THREE.BoxGeometry(1.9, 1.35, 1.55); wallGeo.translate(0, 0.88, 0);
  // gabled roof, lower pitch + deep overhang so walls/windows actually show
  const roofGeo = (() => {
    const hw = 1.18, hd = 1.02, y0 = 1.5, y1 = 2.18;
    const A = [-hw, y0, -hd], B = [hw, y0, -hd], C = [hw, y0, hd], D = [-hw, y0, hd];
    const E = [-hw, y1, 0], F = [hw, y1, 0];
    const quads = [[A, B, F, E], [C, D, E, F]];
    const tris = [[D, A, E], [B, C, F]];
    const pos = [], uv = [];
    const push = (v, u, w) => { pos.push(...v); uv.push(u, w); };
    for (const [a, b, c, d] of quads) {
      push(a, 0, 0); push(b, 2.4, 0); push(c, 2.4, 1);
      push(a, 0, 0); push(c, 2.4, 1); push(d, 0, 1);
    }
    for (const [a, b, c] of tris) { push(a, 0, 0); push(b, 1, 0); push(c, 0.5, 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  })();
  const timberMat = new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.6, roughness: 0.95 });
  const darkTimber = new THREE.MeshStandardMaterial({ color: 0x4a2e16, map: woodTex, roughness: 0.95 });
  const stoneMat2 = new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneTex, bumpScale: 0.8, roughness: 1 });
  const walls = new THREE.InstancedMesh(wallGeo,
    new THREE.MeshStandardMaterial({ map: plasterTex, bumpMap: plasterTex, bumpScale: 0.3, roughness: 0.92 }), N);
  const roofs = new THREE.InstancedMesh(roofGeo,
    new THREE.MeshStandardMaterial({ map: roofTex, bumpMap: roofTex, bumpScale: 0.55,
      roughness: 0.95, flatShading: true, side: THREE.DoubleSide }), N);
  const foundGeo = new THREE.BoxGeometry(2.15, 0.42, 1.8); foundGeo.translate(0, 0.16, 0);
  const foundations = new THREE.InstancedMesh(foundGeo, stoneMat2, N);
  // timber frame: 4 corner posts + front/back top beams (6 per house)
  const postGeo = new THREE.BoxGeometry(0.13, 1.42, 0.13); postGeo.translate(0, 0.9, 0);
  const beamGeo = new THREE.BoxGeometry(2.0, 0.13, 0.13);
  const posts = new THREE.InstancedMesh(postGeo, darkTimber, N * 4);
  const beams = new THREE.InstancedMesh(beamGeo, darkTimber, N * 2);
  // porch: deck, slanted awning roof, 2 posts, steps
  const porchDeckGeo = new THREE.BoxGeometry(1.7, 0.14, 0.85);
  const porchDecks = new THREE.InstancedMesh(porchDeckGeo, timberMat, N);
  const porchRoofGeo = new THREE.BoxGeometry(1.95, 0.07, 1.05);
  const porchRoofs = new THREE.InstancedMesh(porchRoofGeo,
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.9 }), N);
  const porchPostGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.05, 6);
  const porchPosts = new THREE.InstancedMesh(porchPostGeo, darkTimber, N * 2);
  const stepGeo = new THREE.BoxGeometry(0.8, 0.13, 0.34);
  const steps = new THREE.InstancedMesh(stepGeo, stoneMat2, N);
  // ridge cap + chimney
  const ridgeGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.5, 7);
  ridgeGeo.rotateZ(Math.PI / 2);
  const ridges = new THREE.InstancedMesh(ridgeGeo,
    new THREE.MeshStandardMaterial({ color: 0x6e3420, roughness: 0.95 }), N);
  const chimGeo = new THREE.BoxGeometry(0.26, 0.62, 0.26);
  const chimneys = new THREE.InstancedMesh(chimGeo, stoneMat2, N);
  // windows with frames + shutters (4 windows, 8 shutters per house)
  const frameGeo = new THREE.BoxGeometry(0.44, 0.56, 0.06);
  const frames = new THREE.InstancedMesh(frameGeo, darkTimber, N * 4);
  const winGeo = new THREE.PlaneGeometry(0.32, 0.44);
  const windows = new THREE.InstancedMesh(winGeo,
    new THREE.MeshStandardMaterial({ color: 0x2c3844, emissive: 0xffb84d, emissiveIntensity: 0.5,
      roughness: 0.25, metalness: 0.15 }), N * 4);
  const shutGeo = new THREE.BoxGeometry(0.17, 0.52, 0.04);
  const shutters = new THREE.InstancedMesh(shutGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), N * 8);
  const doorGeo = new THREE.BoxGeometry(0.5, 1.02, 0.07);
  const doors = new THREE.InstancedMesh(doorGeo, timberMat, N);
  const knobGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const knobs = new THREE.InstancedMesh(knobGeo,
    new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.7, roughness: 0.35 }), N);
  // yard clutter: crates + barrels by the porch
  const crateGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  const yardCrates = new THREE.InstancedMesh(crateGeo, timberMat, N);
  const barrelGeo = new THREE.CylinderGeometry(0.2, 0.23, 0.52, 10);
  const yardBarrels = new THREE.InstancedMesh(barrelGeo, timberMat, N);
  const shutCols = [0x2e7d6b, 0x38618a, 0xa83c32, 0xd9a441, 0x5d7a52];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  const local = new THREE.Matrix4(), off = new THREE.Matrix4();
  const eul = new THREE.Euler();
  // lived-in extras: flower pots, porch lanterns, fences, laundry, paths,
  // warung signs, joglo roof tiers, stilts — instanced like the rest
  const potGeo = new THREE.CylinderGeometry(0.13, 0.1, 0.2, 8);
  const pots = new THREE.InstancedMesh(potGeo,
    new THREE.MeshStandardMaterial({ color: 0xa85a38, roughness: 0.95 }), N * 2);
  const bloomGeo = new THREE.IcosahedronGeometry(0.16, 1);
  bloomGeo.scale(1, 0.75, 1);
  const blooms = new THREE.InstancedMesh(bloomGeo,
    new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.95, flatShading: true }), N * 2);
  const lanternGeo = new THREE.SphereGeometry(0.11, 10, 8);
  lanternGeo.scale(1, 1.25, 1);
  const porchLanterns = new THREE.InstancedMesh(lanternGeo,
    new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa63d,
      emissiveIntensity: 1.6, roughness: 0.6 }), N);
  const picketGeo = new THREE.BoxGeometry(0.07, 0.55, 0.05);
  const pickets = new THREE.InstancedMesh(picketGeo, darkTimber, N * 8);
  const railGeo = new THREE.BoxGeometry(1.9, 0.06, 0.05);
  const rails = new THREE.InstancedMesh(railGeo, darkTimber, N * 2);
  const clothGeo = new THREE.PlaneGeometry(0.58, 0.44, 4, 2);
  { const p = clothGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.05);
    clothGeo.computeVertexNormals(); }
  const laundry = new THREE.InstancedMesh(clothGeo,
    new THREE.MeshStandardMaterial({ map: sarongTex, roughness: 0.95, side: THREE.DoubleSide }), N);
  const pathGeo = new THREE.CylinderGeometry(0.34, 0.4, 0.07, 9);
  const pathStones = new THREE.InstancedMesh(pathGeo, stoneMat2, N * 3);
  const signGeo = new THREE.BoxGeometry(0.95, 0.42, 0.06);
  const signs = new THREE.InstancedMesh(signGeo,
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.85 }), N);
  const jogloRoofs = new THREE.InstancedMesh(roofGeo,
    new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.95, flatShading: true,
      side: THREE.DoubleSide }), N);
  const stiltGeo = new THREE.CylinderGeometry(0.07, 0.08, 0.9, 6);
  const stilts = new THREE.InstancedMesh(stiltGeo, darkTimber, N * 4);
  const bloomCols = [0xd95a7a, 0xe8a13d, 0xc94f4f, 0xe8e0f0, 0xd97ab0];
  const clothCols = [0xe8e3d5, 0x7ab0c9, 0xd98a7a, 0x9ac98a, 0xe8cf8a, 0xb08ac9];
  const signCols = [0x2e7d6b, 0xa83c32, 0x38618a, 0xd9a441];
  const setLocal = (mesh, idx, x, y, z, ry = 0, rx = 0, rz = 0, sc = 1) => {
    eul.set(rx, ry, rz);
    off.compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(eul), new THREE.Vector3(sc, sc, sc));
    local.multiplyMatrices(m, off);
    mesh.setMatrixAt(idx, local);
  };
  houses.forEach((hs, i) => {
    q.setFromEuler(new THREE.Euler(0, hs.rot, 0));
    m.compose(new THREE.Vector3(w2x(hs.wx), groundY(hs.wx, hs.wy) - 0.22, w2z(hs.wy)),
      q, new THREE.Vector3(hs.s, hs.s * hs.sy, hs.s));
    walls.setMatrixAt(i, m); roofs.setMatrixAt(i, m);
    foundations.setMatrixAt(i, m);
    walls.setColorAt(i, col.set(wallCols[i % wallCols.length]));
    // desaturated terracotta / thatch / slate mix instead of uniform red
    if (hs.tone < 0.62) roofs.setColorAt(i, col.setHSL(0.045 + hs.tone * 0.02, 0.42, 0.4 + hs.tone * 0.14));
    else if (hs.tone < 0.85) roofs.setColorAt(i, col.setHSL(0.1, 0.38, 0.34 + hs.tone * 0.1));
    else roofs.setColorAt(i, col.setHSL(0.58, 0.16, 0.36));
    [[-0.92, -0.74], [0.92, -0.74], [-0.92, 0.74], [0.92, 0.74]].forEach(([sx, sz], k) =>
      setLocal(posts, i * 4 + k, sx, 0, sz));
    setLocal(beams, i * 2, 0, 1.56, 0.76);
    setLocal(beams, i * 2 + 1, 0, 1.56, -0.76);
    // porch on the front (+Z) face
    setLocal(porchDecks, i, 0, 0.34, 1.18);
    setLocal(porchRoofs, i, 0, 1.62, 1.22, 0, 0.32);
    setLocal(porchPosts, i * 2, -0.78, 0.92, 1.55);
    setLocal(porchPosts, i * 2 + 1, 0.78, 0.92, 1.55);
    setLocal(steps, i, 0, 0.12, 1.78);
    setLocal(ridges, i, 0, 2.2, 0);
    setLocal(chimneys, i, 0.62, 1.98, -0.3);
    // windows: 2 front flanking door, 1 back, 1 side
    const winPos = [[-0.58, 1.0, 0.79, 0], [0.58, 1.0, 0.79, 0],
                    [0, 1.0, -0.79, Math.PI], [0.96, 1.0, 0, Math.PI / 2]];
    winPos.forEach(([x, y, z, ry], k) => {
      setLocal(frames, i * 4 + k, x, y, z, ry);
      const fx = Math.sin(ry) * 0.045, fz = Math.cos(ry) * 0.045;
      setLocal(windows, i * 4 + k, x + fx, y, z + fz, ry);
      for (const side of [-1, 1]) {
        const ox = Math.cos(ry) * side * 0.32, oz = -Math.sin(ry) * side * 0.32;
        setLocal(shutters, i * 8 + k * 2 + (side + 1) / 2,
          x + ox + fx * 0.6, y, z + oz + fz * 0.6, ry);
        shutters.setColorAt(i * 8 + k * 2 + (side + 1) / 2,
          col.set(shutCols[i % shutCols.length]));
      }
    });
    setLocal(doors, i, 0, 0.88, 0.79);
    setLocal(knobs, i, 0.17, 0.88, 0.86);
    setLocal(yardCrates, i, -1.25, 0.42, 1.15, hs.tone * 2);
    setLocal(yardBarrels, i, 1.28, 0.47, 1.05);
    // flower pots flanking the porch steps, blooms in bright colours
    for (const side of [-1, 1]) {
      const k = i * 2 + (side + 1) / 2;
      setLocal(pots, k, side * 0.72, 0.32, 1.72);
      setLocal(blooms, k, side * 0.72, 0.55, 1.72, hs.tone * 5);
      blooms.setColorAt(k, col.set(bloomCols[(i + (side > 0 ? 2 : 0)) % bloomCols.length]));
    }
    // glowing porch lantern hanging from the awning corner
    setLocal(porchLanterns, i, 0.82, 1.32, 1.58);
    // picket fence + rails across the front yard, gap at the path
    for (let k = 0; k < 8; k++) {
      const fx = -1.75 + k * 0.5;
      setLocal(pickets, i * 8 + k, fx, 0.3, 2.35, 0, 0, (k % 3 - 1) * 0.04,
        Math.abs(fx) < 0.3 ? 0.001 : 1);
    }
    setLocal(rails, i * 2, -1.05, 0.42, 2.35);
    setLocal(rails, i * 2 + 1, 1.05, 0.42, 2.35);
    // laundry cloth on a side line (some houses), path stones to the door
    setLocal(laundry, i, 1.55, 1.05, 0.35, Math.PI / 2 + hs.tone, 0, 0.06,
      hs.tone > 0.35 ? 1 : 0.001);
    laundry.setColorAt(i, col.set(clothCols[i % clothCols.length]));
    for (let k = 0; k < 3; k++)
      setLocal(pathStones, i * 3 + k, (k % 2 ? 0.14 : -0.12), 0.06, 2.05 + k * 0.62, hs.tone * 3 + k);
    // warung sign on some houses, joglo second roof tier on others
    setLocal(signs, i, -1.15, 1.5, 1.62, 0.15, 0, 0, hs.tone < 0.3 ? 1 : 0.001);
    signs.setColorAt(i, col.set(signCols[i % signCols.length]));
    setLocal(jogloRoofs, i, 0, 1.06, 0, 0, 0, 0, hs.tone >= 0.62 ? 0.52 : 0.001);
    jogloRoofs.setColorAt(i, col.setHSL(0.05, 0.45, 0.38));
    // stilts under the foundation corners (coastal stilt-house look)
    [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]].forEach(([sx, sz], k) =>
      setLocal(stilts, i * 4 + k, sx, -0.25, sz));
  });
  for (const mesh of [walls, roofs, foundations, posts, beams, porchDecks, porchRoofs,
                      porchPosts, ridges, chimneys, frames, shutters, doors,
                      yardCrates, yardBarrels, pots, blooms, pickets, rails,
                      laundry, signs, jogloRoofs, stilts]) {
    mesh.castShadow = true; mesh.receiveShadow = true;
  }
  worldGroup.add(walls, roofs, foundations, posts, beams, porchDecks, porchRoofs,
    porchPosts, steps, ridges, chimneys, frames, windows, shutters, doors, knobs,
    yardCrates, yardBarrels, pots, blooms, porchLanterns, pickets, rails,
    laundry, pathStones, signs, jogloRoofs, stilts);

  // market stalls + plaza at each port: striped awnings, fruit/spice piles
  const stallMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.95 });
  const fruitCols = [0xd98a3d, 0xa83c32, 0x7a9a3d, 0xd9a441, 0x8e2f5a];
  for (const port of PORTS) {
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.22, 22),
      new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneTex, bumpScale: 0.5, roughness: 1 }));
    plaza.position.set(w2x(port.x), groundY(port.x, port.y) - 0.28, w2z(port.y));
    plaza.receiveShadow = true;
    worldGroup.add(plaza);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2 + port.x * 0.01;
      const sx = port.x + Math.cos(a) * 42, sy = port.y + Math.sin(a) * 42;
      if (!onLand(sx, sy)) continue;
      const stall = new THREE.Group();
      stall.position.set(w2x(sx), groundY(sx, sy) - 0.15, w2z(sy));
      stall.rotation.y = Math.atan2(w2x(port.x) - w2x(sx), w2z(port.y) - w2z(sy));
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.0), stallMat);
      counter.position.y = 0.45; counter.castShadow = counter.receiveShadow = true;
      stall.add(counter);
      for (const px of [-1.0, 1.0]) for (const pz of [-0.45, 0.45]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 6), stallMat);
        post.position.set(px, 1.05, pz); post.castShadow = true;
        stall.add(post);
      }
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.5),
        new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.9 }));
      canopy.position.y = 2.15; canopy.rotation.x = 0.16; canopy.castShadow = true;
      stall.add(canopy);
      for (let f = 0; f < 3; f++) {
        const pile = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8),
          new THREE.MeshStandardMaterial({ color: fruitCols[(k + f) % fruitCols.length], roughness: 0.65 }));
        pile.scale.y = 0.62;
        pile.position.set(-0.7 + f * 0.7, 0.98, 0.1);
        pile.castShadow = true;
        stall.add(pile);
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.26, 9), stallMat);
        basket.position.set(-0.7 + f * 0.7, 0.86, 0.1);
        stall.add(basket);
      }
      worldGroup.add(stall);
      stallSpots.push({ x: sx, y: sy, port, rot: stall.rotation.y });
    }
  }

  // piers reaching into open water + a beacon at each port
  const pierMat = new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.7, roughness: 1 });
  for (const port of PORTS) {
    let bestA = 0, bestScore = -1;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      let water = 0;
      for (let d = 20; d <= 200; d += 10)
        if (!onLand(port.x + Math.cos(a) * d, port.y + Math.sin(a) * d)) water += (210 - d) / 10;
        else water -= 6;
      if (onLand(port.x - Math.cos(a) * 60, port.y - Math.sin(a) * 60)) water += 16;
      if (onLand(port.x - Math.cos(a) * 115, port.y - Math.sin(a) * 115)) water += 16;
      if (water > bestScore) { bestScore = water; bestA = a; }
    }
    port.pierAngle = bestA;
    const pier = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15, 0.28, 2.4), pierMat);
    deck.position.y = 0.85; deck.castShadow = deck.receiveShadow = true;
    pier.add(deck);
    for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.7, 6), pierMat);
      post.position.set(-6.6 + i * 2.2, 0.1, side * 1.05);
      pier.add(post);
    }
    for (let i = 0; i < 5; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85),
        new THREE.MeshStandardMaterial({ map: deckTex, roughness: 1 }));
      crate.position.set(rr(-6, 6), 1.42, rr(-0.7, 0.7));
      crate.rotation.y = rnd() * 1.2; crate.castShadow = true;
      pier.add(crate);
    }
    const px = port.x + Math.cos(bestA) * 95, py = port.y + Math.sin(bestA) * 95;
    pier.position.set(w2x(px), 0, w2z(py));
    pier.rotation.y = -bestA;
    worldGroup.add(pier);
    port.dockX = px; port.dockY = py;
  }
}

const smokePuffs = [];
function volcano(x, y, hgt, r) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, hgt, 18, 4),
    new THREE.MeshStandardMaterial({ color: 0x5d6b52, roughness: 1, flatShading: true }));
  cone.position.y = hgt / 2; cone.castShadow = cone.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, hgt * 0.3, 14),
    new THREE.MeshStandardMaterial({ color: 0x6e625a, roughness: 1, flatShading: true }));
  cap.position.y = hgt * 0.86; cap.castShadow = true;
  g.add(cone, cap);
  g.position.set(w2x(x), groundY(x, y) - 0.4, w2z(y));
  worldGroup.add(g);
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xe8ecec, transparent: true, opacity: 0.32, depthWrite: false }));
    sp.position.copy(g.position).add(new THREE.Vector3(0, hgt + 1, 0));
    sp.scale.setScalar(3);
    sp.userData = { base: g.position.clone(), top: hgt, phase: i / 7 };
    smokePuffs.push(sp); scene.add(sp);
  }
  return g;
}
function temple(x, y, spires) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1, flatShading: true });
  if (spires) {
    for (const [dx, dz, hh] of [[0, 0, 7.5], [-3.4, 1.5, 5.4], [3.4, 1.5, 5.4], [-1.8, -3, 4.2], [1.8, -3, 4.2]]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4), stone);
      base.position.set(dx, 0.8, dz);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.35, hh, 6), stone);
      spire.position.set(dx, 1.6 + hh / 2, dz);
      base.castShadow = spire.castShadow = true;
      g.add(base, spire);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const s = 11 - i * 1.9;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(s, 0.85, s), stone);
      tier.position.y = 0.42 + i * 0.85;
      tier.castShadow = tier.receiveShadow = true;
      g.add(tier);
    }
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.72, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), stone);
      bell.position.set(Math.cos(a) * 3.1, 4.35, Math.sin(a) * 3.1);
      bell.castShadow = true;
      g.add(bell);
    }
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 10), stone);
    crown.position.y = 5.9; crown.castShadow = true;
    g.add(crown);
  }
  g.scale.setScalar(0.62);
  g.position.set(w2x(x), groundY(x, y) - 0.15, w2z(y));
  worldGroup.add(g);
}
let lighthouseBeam = null;
for (const lm of LANDMARKS) {
  if (lm.kind === "volcano") volcano(lm.x, lm.y, lm.name.includes("Agung") ? 6.2 : 5.2, lm.name.includes("Agung") ? 4.8 : 4.2);
  else if (lm.kind === "temple") temple(lm.x, lm.y, lm.name.includes("Prambanan"));
  else if (lm.kind === "lighthouse") {
    const g = new THREE.Group();
    const stripeTex = canvasTex(64, 256, (c, w, h) => {
      for (let y = 0; y < h; y += 42) { c.fillStyle = (y / 42) % 2 ? "#c8433c" : "#f4efe2"; c.fillRect(0, y, w, 42); }
    });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.6, 11, 12),
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.8 }));
    tower.position.y = 5.5; tower.castShadow = true;
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.6 }));
    lampRoom.position.y = 11.6;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    lamp.position.y = 11.6;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x8e2f32, roughness: 0.9 }));
    roof.position.y = 13.1;
    lighthouseBeam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 42, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffedb5, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    lighthouseBeam.rotation.z = Math.PI / 2;
    lighthouseBeam.position.set(21, 11.6, 0);
    const beamPivot = new THREE.Group();
    beamPivot.add(lighthouseBeam);
    g.add(tower, lampRoom, lamp, roof, beamPivot);
    g.position.set(w2x(lm.x), Math.max(0.4, groundY(lm.x, lm.y) - 0.3), w2z(lm.y));
    g.userData.beamPivot = beamPivot;
    worldGroup.add(g);
    lighthouseBeam = beamPivot;
  } else if (lm.kind === "crater") {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5, 4, 16),
      new THREE.MeshStandardMaterial({ color: 0x55684c, roughness: 1, flatShading: true }));
    cone.position.y = 2; cone.castShadow = true;
    g.add(cone);
    [0x2ec4b6, 0x1d7874, 0x7a4a2b].forEach((c, i) => {
      const lake = new THREE.Mesh(new THREE.CircleGeometry(1.7 - i * 0.25, 18),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.1 }));
      lake.rotation.x = -Math.PI / 2;
      lake.position.set((i - 1) * 1.5, 3.95 - Math.abs(i - 1) * 0.35, (i % 2) * 1.1 - 0.55);
      g.add(lake);
    });
    g.position.set(w2x(lm.x), groundY(lm.x, lm.y) - 0.4, w2z(lm.y));
    worldGroup.add(g);
  } else if (lm.kind === "banyan") {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.9, 6.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x5d4630, roughness: 1 }));
    trunk.position.y = 3.25; trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 7; i++) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(rr(2.6, 4.2), 1),
        new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.32, 0.55, rr(0.22, 0.32)),
          roughness: 1, flatShading: true }));
      const a = i / 7 * Math.PI * 2;
      blob.position.set(Math.cos(a) * 3.4, 7.6 + rr(-0.8, 1.2), Math.sin(a) * 3.4);
      blob.castShadow = true;
      g.add(blob);
    }
    g.position.set(w2x(lm.x), groundY(lm.x, lm.y) - 0.2, w2z(lm.y));
    worldGroup.add(g);
  } else if (lm.kind === "falls") {
    const g = new THREE.Group();
    const cliff = new THREE.Mesh(new THREE.ConeGeometry(4.5, 5.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x4e6b4a, roughness: 1, flatShading: true }));
    cliff.position.y = 2.75; cliff.castShadow = true;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5),
      new THREE.MeshBasicMaterial({ color: 0xcfeef7, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    fall.position.set(0, 2.5, 3.3); fall.rotation.x = 0.32;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 18),
      new THREE.MeshStandardMaterial({ color: 0x2a9db8, roughness: 0.2 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.25, 4.6);
    g.add(cliff, fall, pool);
    g.position.set(w2x(lm.x), groundY(lm.x, lm.y) - 0.3, w2z(lm.y));
    worldGroup.add(g);
  }
}

// clouds + birds
const cloudGroup = new THREE.Group(); scene.add(cloudGroup);
const cloudMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff,
  transparent: true, opacity: 0.5, depthWrite: false });
{
  for (let c = 0; c < 28; c++) {
    const cx = rr(-250, 250), cz = rr(-140, 140), cy = rr(48, 78);
    const n = 3 + (rnd() * 3 | 0);
    for (let k = 0; k < n; k++) {
      const sp = new THREE.Sprite(cloudMat);
      const r = rr(8, 17);
      sp.position.set(cx + rr(-13, 13), cy + rr(-2.2, 2.6), cz + rr(-4, 4));
      sp.scale.set(r * rr(1.5, 2.3), r * 0.52, 1);
      cloudGroup.add(sp);
    }
  }
}
const birds = new THREE.Group(); scene.add(birds);
const birdWings = [];
for (let i = 0; i < 9; i++) {
  const b = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x22303c, side: THREE.DoubleSide });
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.2), mat);
  wl.position.x = -0.42;
  const wr = wl.clone(); wr.position.x = 0.42;
  const pl = new THREE.Group(); pl.add(wl);
  const pr = new THREE.Group(); pr.add(wr);
  b.add(pl, pr);
  b.userData = { pl, pr, phase: rnd() * 7, r: rr(24, 44), h: rr(16, 26), sp: rr(0.12, 0.2) };
  birdWings.push(b); birds.add(b);
}

// ---- the pinisi: lofted hull, curved gaff sails, crew, lanterns -------------
function hullGeometry() {
  const L = 10.5, segL = 22, segA = 12;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segL; i++) {
    const t = i / segL;                       // 0 stern -> 1 bow
    const x = (t - 0.46) * L;
    const taper = Math.sin(Math.min(1, 0.16 + t * 0.94) * Math.PI * 0.62);
    const halfW = 1.55 * Math.pow(taper, 0.72) * (t > 0.92 ? (1 - (t - 0.92) * 7.5) : 1);
    const deckY = 1.18 + Math.pow(Math.abs(t - 0.44) * 1.9, 2.4) * 0.85;
    const keelY = -0.85 + Math.pow(Math.max(0, t - 0.72) * 2.6, 2) * 0.9
                       + Math.pow(Math.max(0, 0.14 - t) * 3.2, 2) * 0.55;
    for (let j = 0; j <= segA; j++) {
      const phi = j / segA * Math.PI;
      const z = Math.cos(phi) * Math.max(0.06, halfW);
      const y = deckY - Math.sin(phi) * (deckY - keelY);
      pos.push(x, y, z); uv.push(t * 4, j / segA);
    }
  }
  for (let i = 0; i < segL; i++) for (let j = 0; j < segA; j++) {
    const a = i * (segA + 1) + j, b = a + segA + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
function sailMesh(wBot, wTop, hgt, bulge) {
  const geo = new THREE.PlaneGeometry(1, 1, 14, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
    const wdt = wBot + (wTop - wBot) * v;
    p.setXYZ(i, (u - 0.5) * wdt + v * wdt * 0.16, v * hgt,
      Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * bulge);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: sailTex, bumpMap: sailTex, bumpScale: 0.35, side: THREE.DoubleSide,
    roughness: 0.82, emissive: 0xffe2b0, emissiveMap: sailTex, emissiveIntensity: 0.14 }));
  mesh.castShadow = true;
  return mesh;
}
const _matCache = new Map();
const cachedMat = (color, roughness = 0.9, extra = {}) => {
  const key = color + "|" + roughness + "|" + (extra.map ? "map" : "");
  if (!_matCache.has(key))
    _matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, ...extra }));
  return _matCache.get(key);
};
function figure(shirt, skin = 0x9a6a44, hat = null, opts = {}) {
  // proper little person: face, hair, jointed arms/legs, layered clothes.
  // Faces +X. armL/armR/legL/legR are shoulder/hip pivots for walk swing.
  // opts: { female, elder } vary hair, skirt and posture.
  const g = new THREE.Group();
  const isCaptain = hat === "captain";
  const isFemale = !!opts.female && !isCaptain;
  const skinMat = cachedMat(skin, 0.62);
  const shirtMat = cachedMat(shirt, 0.88);
  const darkMat = cachedMat(0x2c1c10, 0.85);
  const goldMat = cachedMat(0xd9a441, 0.35, { metalness: 0.65 });
  const hairMat = cachedMat(opts.elder ? 0xb8b0a4 : 0x1e140c, 0.95);
  const add = (geo, mat, x, y, z, parent = g) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  // legs: hip pivots, trousers + boots (sarong over the top for crew/villagers)
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0, 0.86, side * 0.13);
    leg.name = side < 0 ? "legL" : "legR";
    const thigh = add(new THREE.CapsuleGeometry(0.105, 0.34, 3, 8),
      new THREE.MeshStandardMaterial({ color: isCaptain ? 0x3d3a4a : 0x5a4632, roughness: 0.95 }),
      0, -0.26, 0, leg);
    thigh.scale.z = 0.85;
    add(new THREE.CapsuleGeometry(0.085, 0.3, 3, 8), skinMat, 0, -0.62, 0, leg);
    const boot = add(new THREE.BoxGeometry(0.3, 0.12, 0.16), darkMat, 0.07, -0.82, 0, leg);
    boot.geometry.translate(0, 0, 0);
    g.add(leg);
  }
  if (!isCaptain) { // batik sarong wrap (longer skirt for women)
    const sarong = add(new THREE.CylinderGeometry(0.3, isFemale ? 0.47 : 0.4,
      isFemale ? 0.88 : 0.62, 12, 1, true),
      new THREE.MeshStandardMaterial({ map: sarongTex, bumpMap: sarongTex, bumpScale: 0.3,
        roughness: 0.92, side: THREE.DoubleSide }), 0, isFemale ? 0.5 : 0.62, 0);
    sarong.scale.z = 0.82;
    if (isFemale) { // kebaya sash across the chest
      const kebaya = add(new THREE.TorusGeometry(0.26, 0.055, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xe8cf8a, roughness: 0.85 }), 0.02, 1.3, 0);
      kebaya.rotation.x = Math.PI / 2; kebaya.rotation.z = -0.7; kebaya.scale.set(1, 0.82, 0.72);
    }
  }
  // torso: tapered jacket, chest panel, collar, coat skirt for the captain
  const torso = add(new THREE.CylinderGeometry(0.27, 0.21, 0.62, 12), shirtMat, 0, 1.14, 0);
  torso.scale.z = 0.78;
  const chest = add(new THREE.SphereGeometry(0.27, 14, 10), shirtMat, 0.02, 1.38, 0);
  chest.scale.set(0.82, 0.72, 0.95);
  const panel = add(new THREE.BoxGeometry(0.06, 0.5, 0.2),
    new THREE.MeshStandardMaterial({ color: isCaptain ? 0xf2e3c2 : shirt, roughness: 0.9 }), 0.22, 1.16, 0);
  panel.rotation.z = -0.06;
  if (isCaptain) {
    const skirt = add(new THREE.CylinderGeometry(0.26, 0.42, 0.55, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.92, side: THREE.DoubleSide }), -0.04, 0.72, 0);
    skirt.scale.z = 0.8;
    for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.035, 8, 6), goldMat, 0.27, 1.34 - i * 0.16, 0.09);
    for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.035, 8, 6), goldMat, 0.27, 1.34 - i * 0.16, -0.09);
  }
  const collar = add(new THREE.TorusGeometry(0.15, 0.05, 8, 16),
    new THREE.MeshStandardMaterial({ color: isCaptain ? 0xd9a441 : 0xf2e3c2, roughness: 0.8 }), 0, 1.5, 0);
  collar.rotation.x = Math.PI / 2; collar.scale.z = 0.8;
  // sash + belt + buckle
  const sash = add(new THREE.TorusGeometry(0.25, 0.07, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xb3542e, roughness: 0.85 }), 0, 1.02, 0);
  sash.rotation.x = Math.PI / 2; sash.rotation.z = 0.45; sash.scale.set(1, 0.82, 0.72);
  const belt = add(new THREE.CylinderGeometry(0.26, 0.27, 0.13, 12),
    new THREE.MeshStandardMaterial({ color: 0x4a2e16, roughness: 0.8 }), 0, 0.9, 0);
  belt.scale.z = 0.8;
  add(new THREE.BoxGeometry(0.05, 0.1, 0.14), goldMat, 0.26, 0.9, 0);
  // arms: shoulder pivots, upper arm in sleeve, forearm skin, hand
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.42, side * 0.3);
    arm.name = side < 0 ? "armL" : "armR";
    arm.rotation.x = side * 0.16;
    const shoulder = add(new THREE.SphereGeometry(0.13, 10, 8), shirtMat, 0, 0, 0, arm);
    if (isCaptain) { // gold epaulette
      const ep = add(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 10), goldMat, 0, 0.09, side * 0.03, arm);
      ep.rotation.x = side * 0.25;
    }
    const upper = add(new THREE.CapsuleGeometry(0.09, 0.3, 3, 8), shirtMat, 0, -0.24, side * 0.03, arm);
    upper.rotation.x = side * 0.1;
    const fore = add(new THREE.CapsuleGeometry(0.065, 0.3, 3, 8), skinMat, 0.05, -0.58, side * 0.07, arm);
    fore.rotation.z = -0.22;
    const cuff = add(new THREE.TorusGeometry(0.085, 0.03, 7, 12),
      new THREE.MeshStandardMaterial({ color: 0xf2e3c2, roughness: 0.9 }), 0.01, -0.44, side * 0.05, arm);
    cuff.rotation.x = Math.PI / 2;
    const hand = add(new THREE.SphereGeometry(0.075, 10, 8), skinMat, 0.13, -0.82, side * 0.09, arm);
    hand.scale.set(1.25, 0.75, 0.9); // flattened palm, not a ball
    g.add(arm);
  }
  // neck + head with a face
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10), skinMat, 0, 1.56, 0);
  const headG = new THREE.Group();
  headG.position.y = 1.78;
  headG.name = "head";
  if (opts.elder) headG.rotation.z = -0.14; // gentle stoop
  g.add(headG);
  const skull = add(new THREE.SphereGeometry(0.2, 18, 14), skinMat, 0, 0, 0, headG);
  skull.scale.set(0.94, 1.08, 0.9);
  const jaw = add(new THREE.SphereGeometry(0.16, 14, 10), skinMat, 0.05, -0.13, 0, headG);
  jaw.scale.set(0.9, 0.75, 0.82);
  add(new THREE.ConeGeometry(0.045, 0.13, 8), skinMat, 0.22, -0.03, 0, headG)
    .rotation.z = -Math.PI / 2; // nose
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.05, 8, 6), skinMat, -0.02, -0.02, side * 0.2, headG); // ears
    const eyeW = add(new THREE.SphereGeometry(0.03, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), 0.172, 0.045, side * 0.078, headG);
    eyeW.scale.set(0.5, 0.85, 1);
    add(new THREE.SphereGeometry(0.016, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x140e08, roughness: 0.3 }), 0.188, 0.045, side * 0.078, headG);
    const brow = add(new THREE.BoxGeometry(0.025, 0.02, 0.08), hairMat, 0.18, 0.11, side * 0.078, headG);
    brow.rotation.x = side * 0.15;
    if (isFemale) { // soft cheek blush
      const cheek = add(new THREE.SphereGeometry(0.045, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xd98a7a, roughness: 0.8 }), 0.155, -0.06, side * 0.11, headG);
      cheek.scale.set(0.35, 0.7, 1);
    }
  }
  const mouth = add(new THREE.TorusGeometry(0.055, 0.014, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x7a4632, roughness: 0.7 }), 0.185, -0.14, 0, headG);
  mouth.rotation.set(0, Math.PI / 2, Math.PI);
  if (isCaptain) { // beard
    const beard = add(new THREE.SphereGeometry(0.145, 14, 10), hairMat, 0.09, -0.17, 0, headG);
    beard.scale.set(0.8, 0.85, 0.85);
    const chin = add(new THREE.ConeGeometry(0.085, 0.22, 10), hairMat, 0.11, -0.32, 0, headG);
    chin.rotation.z = 0.25;
  }
  // hair cap under any hat
  const hair = add(new THREE.SphereGeometry(0.228, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat, -0.015, 0.035, 0, headG);
  hair.scale.set(0.96, 1.05, 0.92);
  hair.rotation.z = 0.18;
  if (isFemale) { // sanggul bun + hair falling down the back
    add(new THREE.SphereGeometry(0.11, 12, 9), hairMat, -0.17, 0.14, 0, headG);
    const fall = add(new THREE.CapsuleGeometry(0.13, 0.34, 4, 10), hairMat, -0.17, -0.22, 0, headG);
    fall.scale.z = 0.75;
    add(new THREE.SphereGeometry(0.035, 8, 6), goldMat, -0.2, 0.24, 0.07, headG); // hairpin
  }
  if (hat === "captain") { // peaked cap
    const cap = add(new THREE.CylinderGeometry(0.2, 0.23, 0.17, 14),
      new THREE.MeshStandardMaterial({ color: 0x27324a, roughness: 0.8 }), 0, 0.24, 0, headG);
    const peak = add(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 14, 1, false, -0.7, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x1a2233, roughness: 0.6 }), 0.08, 0.16, 0, headG);
    peak.rotation.y = Math.PI / 2;
    const band = add(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 14), goldMat, 0, 0.17, 0, headG);
    add(new THREE.SphereGeometry(0.045, 8, 6), goldMat, 0.22, 0.22, 0, headG);
  } else if (hat === "straw") { // woven cone hat with band
    const brim = add(new THREE.ConeGeometry(0.44, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: 0xd9b96a, roughness: 1, side: THREE.DoubleSide }), 0, 0.24, 0, headG);
    const band = add(new THREE.TorusGeometry(0.2, 0.035, 7, 16),
      new THREE.MeshStandardMaterial({ color: 0xa83c32, roughness: 0.85 }), 0, 0.17, 0, headG);
    band.rotation.x = Math.PI / 2;
  } else { // iket headcloth: wrap + knot
    const wrap = add(new THREE.TorusGeometry(0.2, 0.085, 9, 18),
      new THREE.MeshStandardMaterial({ map: sarongTex, roughness: 0.92 }), 0, 0.16, 0, headG);
    wrap.rotation.x = Math.PI / 2 - 0.22; wrap.scale.z = 0.9;
    add(new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshStandardMaterial({ map: sarongTex, roughness: 0.92 }), -0.16, 0.3, 0.1, headG);
  }
  g.scale.setScalar(1.12);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

const ship = new THREE.Group(); scene.add(ship);
const sailGroup = new THREE.Group(); ship.add(sailGroup);
let flagMesh, lanternLights = [], lanternGlows = [];
{
  const hull = new THREE.Mesh(hullGeometry(),
    new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.9,
      roughness: 0.78, side: THREE.DoubleSide }));
  hull.castShadow = hull.receiveShadow = true;
  ship.add(hull);
  // painted waterline stripe + gold trim rail
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40),
    new THREE.MeshStandardMaterial({ color: 0x8e2f32, roughness: 0.7 }));
  stripe.scale.set(5.1, 0.5, 1.62); stripe.rotation.x = Math.PI / 2; stripe.position.y = 0.42;
  ship.add(stripe);
  const deckShape = new THREE.Shape();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, x = (t - 0.46) * 10.5;
    const taper = Math.sin(Math.min(1, 0.16 + t * 0.94) * Math.PI * 0.62);
    const halfW = 1.5 * Math.pow(taper, 0.72) * (t > 0.92 ? (1 - (t - 0.92) * 7.5) : 1);
    if (i === 0) deckShape.moveTo(x, halfW); else deckShape.lineTo(x, halfW);
  }
  for (let i = 24; i >= 0; i--) {
    const t = i / 24, x = (t - 0.46) * 10.5;
    const taper = Math.sin(Math.min(1, 0.16 + t * 0.94) * Math.PI * 0.62);
    const halfW = 1.5 * Math.pow(taper, 0.72) * (t > 0.92 ? (1 - (t - 0.92) * 7.5) : 1);
    deckShape.lineTo(x, -halfW);
  }
  const deckGeo = new THREE.ShapeGeometry(deckShape);
  deckGeo.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo,
    new THREE.MeshStandardMaterial({ map: deckTex, bumpMap: deckTex, bumpScale: 0.55,
      roughness: 0.92, side: THREE.DoubleSide }));
  deck.position.y = 1.22; deck.receiveShadow = true;
  ship.add(deck);
  // stern castle with name board
  const castle = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.15, 2.55),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }));
  castle.position.set(-3.55, 1.78, 0); castle.castShadow = castle.receiveShadow = true;
  ship.add(castle);
  const nameTex = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = "#4a2e16"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#d9a441"; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#ffe9b8"; g.font = "700 58px Georgia, serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("N U S A N T A R A", w / 2, h / 2 + 2);
  });
  const nameBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.62),
    new THREE.MeshStandardMaterial({ map: nameTex, roughness: 0.8 }));
  nameBoard.position.set(-4.82, 1.85, 0); nameBoard.rotation.y = -Math.PI / 2;
  ship.add(nameBoard);
  for (let i = 0; i < 4; i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    win.position.set(-4.81, 1.28, -0.84 + i * 0.56); win.rotation.y = -Math.PI / 2;
    ship.add(win);
  }
  // bowsprit + figurehead
  const sprit = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.6, 7),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }));
  sprit.position.set(6.3, 2.15, 0); sprit.rotation.z = -1.12; sprit.castShadow = true;
  ship.add(sprit);
  const fig = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.45, metalness: 0.55 }));
  fig.position.set(5.55, 1.75, 0); fig.rotation.z = -1.25;
  ship.add(fig);
  // masts, gaff sails, booms
  const mastMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
  const rigPts = [];
  const addRig = (a, b) => rigPts.push(a.x, a.y, a.z, b.x, b.y, b.z);
  const masts = [
    { x: 1.9, h: 11.6, sailW: 5.6, sailH: 7.4 },
    { x: -1.7, h: 10.2, sailW: 5.0, sailH: 6.6 },
  ];
  for (const ms of masts) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, ms.h, 8), mastMat);
    mast.position.set(ms.x, 1.2 + ms.h / 2, 0); mast.castShadow = true;
    sailGroup.add(mast);
    const sail = sailMesh(ms.sailW, ms.sailW * 0.72, ms.sailH, 0.85);
    sail.position.set(ms.x - ms.sailW / 2 + 0.35, 2.5, 0);
    sail.rotation.y = Math.PI / 2;
    sailGroup.add(sail);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, ms.sailW + 0.5, 7), mastMat);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(ms.x - ms.sailW / 2 + 0.3, 2.42, 0);
    sailGroup.add(boom);
    const gaff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, ms.sailW * 0.8, 7), mastMat);
    gaff.rotation.z = Math.PI / 2 - 0.24;
    gaff.position.set(ms.x - ms.sailW * 0.34, 2.5 + ms.sailH + 0.35, 0);
    sailGroup.add(gaff);
    const top = new THREE.Vector3(ms.x, 1.2 + ms.h, 0);
    addRig(top, new THREE.Vector3(7.6, 3.1, 0));
    addRig(top, new THREE.Vector3(-4.9, 2.6, 0));
    addRig(top, new THREE.Vector3(ms.x - 0.4, 1.5, 1.55));
    addRig(top, new THREE.Vector3(ms.x - 0.4, 1.5, -1.55));
    addRig(new THREE.Vector3(ms.x - ms.sailW - 0.1, 2.5, 0), new THREE.Vector3(-4.7, 1.6, 0.9));
    addRig(new THREE.Vector3(ms.x - ms.sailW - 0.1, 2.5, 0), new THREE.Vector3(-4.7, 1.6, -0.9));
  }
  // triangular jib to the bowsprit
  const jibGeo = new THREE.BufferGeometry();
  const jibPts = [];
  const jibSeg = 10;
  for (let i = 0; i <= jibSeg; i++) for (let j = 0; j <= jibSeg - i; j++) {
    const u = i / jibSeg, v = j / jibSeg;
    const x = 1.9 + u * 5.4, y = 12.3 - u * 8.6 - v * (1 - u) * 8.4;
    jibPts.push(x, y, Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.5);
  }
  const jibIdx = [];
  const rowStart = (i) => i * (jibSeg + 1) - i * (i - 1) / 2;
  for (let i = 0; i < jibSeg; i++) for (let j = 0; j < jibSeg - i; j++) {
    const a = rowStart(i) + j, b = rowStart(i + 1) + j;
    jibIdx.push(a, b, a + 1);
    if (j < jibSeg - i - 1) jibIdx.push(a + 1, b, b + 1);
  }
  jibGeo.setAttribute("position", new THREE.Float32BufferAttribute(jibPts, 3));
  const jibUv = [];
  for (let i = 0; i <= jibSeg; i++) for (let j = 0; j <= jibSeg - i; j++) jibUv.push(i / jibSeg, j / jibSeg);
  jibGeo.setAttribute("uv", new THREE.Float32BufferAttribute(jibUv, 2));
  jibGeo.setIndex(jibIdx); jibGeo.computeVertexNormals();
  const jib = new THREE.Mesh(jibGeo, new THREE.MeshStandardMaterial({
    map: sailTex, bumpMap: sailTex, bumpScale: 0.3, side: THREE.DoubleSide,
    roughness: 0.82, emissive: 0xffe2b0, emissiveMap: sailTex, emissiveIntensity: 0.12 }));
  jib.castShadow = true;
  sailGroup.add(jib);
  const rigGeo = new THREE.BufferGeometry();
  rigGeo.setAttribute("position", new THREE.Float32BufferAttribute(rigPts, 3));
  sailGroup.add(new THREE.LineSegments(rigGeo,
    new THREE.LineBasicMaterial({ color: 0x2a2118, transparent: true, opacity: 0.85 })));
  // red-white flag, waved in the vertex loop
  const flagTex = canvasTex(128, 80, (g, w, h) => {
    g.fillStyle = "#d62828"; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = "#ffffff"; g.fillRect(0, h / 2, w, h / 2);
  });
  flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0, 12, 6),
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.9 }));
  flagMesh.position.set(-2.55, 11.15, 0);
  ship.add(flagMesh);
  // cargo, barrels, ship's wheel, crew
  for (let i = 0; i < 6; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 1 }));
    crate.position.set(rr(-0.6, 3.6), 1.62, rr(-0.95, 0.95));
    crate.rotation.y = rnd(); crate.castShadow = true;
    ship.add(crate);
  }
  for (let i = 0; i < 4; i++) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.85, 11),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.95 }));
    barrel.position.set(rr(-2.8, 0.4), 1.65, (i % 2 ? 1 : -1) * rr(0.7, 1.05));
    barrel.castShadow = true;
    ship.add(barrel);
  }
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 20),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }));
  wheel.position.set(-2.15, 2.15, 0); wheel.rotation.y = Math.PI / 2;
  ship.add(wheel);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.45, 5), mastMat);
    spoke.position.copy(wheel.position);
    spoke.rotation.x = i / 6 * Math.PI;
    ship.add(spoke);
  }
  const captain = figure(0x27324a, 0x9a6a44, "captain");
  captain.position.set(-2.75, 1.24, 0); captain.rotation.y = Math.PI / 2;
  ship.add(captain);
  ship.userData.captain = captain;
  const crewCols = [0xb3542e, 0x2e7d6b, 0xd9a441, 0x7a4a8e];
  ship.userData.crew = [];
  crewCols.forEach((c, i) => {
    const f = figure(c, [0x8a5a38, 0xa8744c, 0x7c4f30, 0x9a6a44][i], i % 2 ? "straw" : null);
    f.position.set([3.4, 0.6, -0.9, 4.3][i], 1.24, [0.6, -0.95, 1.0, -0.5][i]);
    f.rotation.y = rr(-1, 1) + Math.PI / 2;
    f.userData.phase = i * 1.7;
    ship.userData.crew.push(f);
    ship.add(f);
  });
  // deck rail posts + rope, cabin roof, spice sacks, rope coils
  {
    const railMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
    const ropePts = [];
    for (const side of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= 14; i++) {
        const t2 = 0.06 + i / 14 * 0.86;
        const x = (t2 - 0.46) * 10.5;
        const taper = Math.sin(Math.min(1, 0.16 + t2 * 0.94) * Math.PI * 0.62);
        const halfW = 1.48 * Math.pow(taper, 0.72) * (t2 > 0.92 ? (1 - (t2 - 0.92) * 7.5) : 1);
        const deckY = 1.2 + Math.pow(Math.abs(t2 - 0.44) * 1.9, 2.4) * 0.85;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 6), railMat);
        post.position.set(x, deckY + 0.3, side * halfW);
        post.castShadow = true;
        ship.add(post);
        const top = new THREE.Vector3(x, deckY + 0.6, side * halfW);
        if (prev) ropePts.push(prev.x, prev.y, prev.z, top.x, top.y - 0.05, top.z,
                               prev.x, prev.y - 0.05, prev.z, top.x, top.y, top.z);
        prev = top;
      }
    }
    const ropeGeo = new THREE.BufferGeometry();
    ropeGeo.setAttribute("position", new THREE.Float32BufferAttribute(ropePts, 3));
    ship.add(new THREE.LineSegments(ropeGeo,
      new THREE.LineBasicMaterial({ color: 0x8a6a42, transparent: true, opacity: 0.95 })));
    const cabinRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 2.7, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: roofTex, bumpMap: roofTex, bumpScale: 0.4,
        roughness: 0.95, side: THREE.DoubleSide }));
    cabinRoof.rotation.z = Math.PI / 2; cabinRoof.rotation.y = Math.PI / 2;
    cabinRoof.scale.set(1, 1, 0.34);
    cabinRoof.position.set(-3.55, 2.32, 0); cabinRoof.castShadow = true;
    ship.add(cabinRoof);
    const sackCols = [0xc8a86a, 0xa87c4c, 0x8e5a34, 0xd8bc82];
    for (let i = 0; i < 7; i++) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9),
        new THREE.MeshStandardMaterial({ color: sackCols[i % 4], roughness: 1 }));
      sack.scale.set(1, 0.72, 0.9);
      sack.position.set(rr(-1.4, 3.2), 1.5, (i % 2 ? 1 : -1) * rr(0.55, 1.0));
      sack.castShadow = sack.receiveShadow = true;
      ship.add(sack);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 14),
        new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 }));
      tie.rotation.x = Math.PI / 2;
      tie.position.copy(sack.position); tie.position.y += 0.3;
      ship.add(tie);
    }
    for (const [cx, cz] of [[4.6, 0.7], [-0.4, -1.05], [1.2, 1.05]]) {
      for (let k = 0; k < 3; k++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.34 - k * 0.05, 0.07, 7, 20),
          new THREE.MeshStandardMaterial({ color: 0x9a7a4e, roughness: 1 }));
        coil.rotation.x = Math.PI / 2;
        coil.position.set(cx, 1.3 + k * 0.11, cz);
        coil.castShadow = true;
        ship.add(coil);
      }
    }
  }
  // lanterns (lit at night)
  for (const [lx, ly, lz] of [[-4.95, 2.9, 1.25], [-4.95, 2.9, -1.25], [5.4, 2.4, 0]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), mastMat);
    post.position.set(lx, ly - 0.55, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    bulb.position.set(lx, ly, lz);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffbe5a,
      transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(lx, ly, lz); glow.scale.setScalar(3.4);
    const light = new THREE.PointLight(0xffb84d, 0, 26, 1.6);
    light.position.set(lx, ly + 0.3, lz);
    ship.add(post, bulb, glow, light);
    lanternGlows.push(glow); lanternLights.push(light);
  }
}
// wake + bow foam
const wakeUni = { uTime: oceanUni.uTime, uStrength: { value: 0 } };
const wake = new THREE.Mesh(new THREE.PlaneGeometry(26, 5.4, 1, 1),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: wakeUni,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uStrength;
      void main(){
        float along = vUv.x;
        float spread = mix(0.06, 0.5, along);
        float lane = smoothstep(spread, 0.0, abs(vUv.y - 0.5));
        float churn = 0.55 + 0.45 * sin(along*46.0 - uTime*7.0 + sin(vUv.y*22.0)*2.0);
        float a = lane * churn * (1.0-along) * uStrength * 0.75;
        gl_FragColor = vec4(vec3(0.92,0.98,1.0), a);
      }`,
  }));
wake.rotation.x = -Math.PI / 2;
scene.add(wake);
const foamSprites = [];
for (let i = 0; i < 10; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xeaf7ff,
    transparent: true, opacity: 0, depthWrite: false }));
  sp.userData.phase = i / 10;
  foamSprites.push(sp); scene.add(sp);
}
// the captain ashore (TPP on foot)
const walkerFig = figure(0x27324a, 0x9a6a44, "captain");
walkerFig.visible = false;
scene.add(walkerFig);
// ---- living towns: people with jobs, harbour boats, smoke, bunting ------
// Every port gets vendors haggling at stalls, customers, a porter hauling
// crates pier<->plaza, a fisherman, chatting neighbours, a seated elder,
// kids chasing each other, chickens, jukung boats bobbing at the pier,
// chimney + cooking smoke, festival bunting and lantern poles.
const npcs = [];
const harbourBoats = [];
const townSmoke = [];
const chickens = [];
const buntingFlags = [];
{
  const npcCols = [0xb3542e, 0x2e7d6b, 0xd9a441, 0x7a4a8e, 0x38618a, 0xa83c32, 0x5d7a52, 0xc96a8a];
  const npcSkins = [0x8a5a38, 0xa8744c, 0x7c4f30, 0x9a6a44, 0x8f623e];
  const pick = (arr) => arr[(rnd() * arr.length) | 0];
  const makeNpc = (role, wx, wy, extra = {}) => {
    const female = rnd() < 0.45;
    const f = figure(pick(npcCols), pick(npcSkins),
      female ? null : (rnd() < 0.5 ? "straw" : null),
      { female, elder: !!extra.elder });
    f.scale.multiplyScalar(extra.child ? rr(0.6, 0.72) : rr(0.92, 1.05));
    f.userData = { role, cx: wx, cy: wy, r: rr(8, 30),
      sp: rr(0.05, 0.13) * (rnd() < 0.5 ? -1 : 1), phase: rnd() * 9, ...extra };
    npcs.push(f);
    scene.add(f);
    return f;
  };
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.6, roughness: 0.95 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a2e16, map: woodTex, roughness: 0.95 });

  for (const port of PORTS) {
    const stalls = stallSpots.filter((s) => s.port === port);
    // vendors behind their counters, customers haggling in front
    stalls.slice(0, 2).forEach((s, i) => {
      const dirx = Math.cos(Math.atan2(port.y - s.y, port.x - s.x));
      const diry = Math.sin(Math.atan2(port.y - s.y, port.x - s.x));
      makeNpc("vendor", s.x - dirx * 16, s.y - diry * 16,
        { face: Math.atan2(diry, dirx) });
      if (i === 0) makeNpc("customer", s.x + dirx * 20, s.y + diry * 20,
        { face: Math.atan2(-diry, -dirx) });
      if (i === 1) makeNpc("customer", s.x + dirx * 22 + 8, s.y + diry * 22,
        { face: Math.atan2(-diry, -dirx) });
    });
    // porter hauling a crate between pier and plaza
    const porter = makeNpc("porter", port.x, port.y,
      { ax: port.x, ay: port.y, bx: port.dockX, by: port.dockY });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 1 }));
    crate.position.set(-0.05, 1.72, 0.34); crate.rotation.z = 0.12;
    crate.castShadow = true;
    porter.add(crate);
    // fisherman at the pier end with a rod
    const fisher = makeNpc("fisher", port.dockX, port.dockY,
      { face: port.pierAngle, pier: true });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 2.6, 5), darkWood);
    rod.position.set(0.85, 1.55, 0.25); rod.rotation.z = -1.05;
    fisher.add(rod);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.7, 3),
      new THREE.MeshBasicMaterial({ color: 0xe8f2f2, transparent: true, opacity: 0.7 }));
    line.position.set(2.05, 0.75, 0.25);
    fisher.add(line);
    // chatting neighbours + seated elder on a bench + kids + wanderers
    const chatA = rnd() * Math.PI * 2;
    const chx = port.x + Math.cos(chatA) * 34, chy = port.y + Math.sin(chatA) * 34;
    if (onLand(chx, chy)) {
      makeNpc("chat", chx, chy, { face: chatA + Math.PI / 2 });
      makeNpc("chat", chx + Math.cos(chatA + Math.PI / 2) * 15,
        chy + Math.sin(chatA + Math.PI / 2) * 15, { face: chatA - Math.PI / 2 });
    }
    const benchA = rnd() * Math.PI * 2;
    const bx = port.x + Math.cos(benchA) * 26, by = port.y + Math.sin(benchA) * 26;
    if (onLand(bx, by)) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.55), woodMat);
      seat.position.y = 0.52; seat.castShadow = seat.receiveShadow = true;
      bench.add(seat);
      for (const sx of [-0.8, 0.8]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.5), darkWood);
        leg.position.set(sx, 0.26, 0); bench.add(leg);
      }
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.09), woodMat);
      back.position.set(0, 0.95, -0.28); back.rotation.x = -0.16; back.castShadow = true;
      bench.add(back);
      bench.position.set(w2x(bx), groundY(bx, by) - 0.14, w2z(by));
      bench.rotation.y = -benchA + Math.PI / 2;
      scene.add(bench);
      makeNpc("seated", bx, by, { face: benchA + Math.PI, elder: true });
    }
    makeNpc("kid", port.x, port.y, { child: true, r: rr(26, 40), sp: rr(0.22, 0.3) });
    makeNpc("kid", port.x, port.y, { child: true, r: rr(26, 40), sp: rr(0.22, 0.3) });
    let placed = 0, guard = 0;
    while (placed < 3 && guard++ < 300) {
      const a = rnd() * Math.PI * 2, d = rr(16, 78);
      const wx = port.x + Math.cos(a) * d, wy = port.y + Math.sin(a) * d;
      if (!onLand(wx, wy)) continue;
      makeNpc("wander", wx, wy);
      placed++;
    }
    // chickens pecking around the plaza
    for (let i = 0; i < 5; i++) {
      const a = rnd() * Math.PI * 2, d = rr(14, 55);
      const wx = port.x + Math.cos(a) * d, wy = port.y + Math.sin(a) * d;
      if (!onLand(wx, wy)) continue;
      const hen = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: pick([0xf2ead8, 0xb3542e, 0x8a6a4a, 0x3a3a3a]), roughness: 0.95 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), bodyMat);
      body.scale.set(1.25, 0.95, 0.9); body.position.y = 0.24; body.castShadow = true;
      hen.add(body);
      const headG = new THREE.Group(); headG.position.set(0.18, 0.4, 0); headG.name = "henHead";
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 9, 7), bodyMat);
      headG.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6),
        new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.8 }));
      beak.rotation.z = -Math.PI / 2; beak.position.x = 0.12; headG.add(beak);
      const comb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 5),
        new THREE.MeshStandardMaterial({ color: 0xc93a32, roughness: 0.8 }));
      comb.scale.set(1, 0.8, 0.4); comb.position.y = 0.09; headG.add(comb);
      hen.add(headG);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 7), bodyMat);
      tail.position.set(-0.2, 0.38, 0); tail.rotation.z = 0.9; hen.add(tail);
      hen.userData = { cx: wx, cy: wy, r: rr(6, 18), sp: rr(0.06, 0.14) * (rnd() < 0.5 ? -1 : 1),
        phase: rnd() * 9 };
      chickens.push(hen);
      scene.add(hen);
    }
    // jukung outrigger boats bobbing by the pier, one under sail
    for (let i = 0; i < 3; i++) {
      const boat = new THREE.Group();
      const hullM = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 3.4, 4, 10),
        new THREE.MeshStandardMaterial({ map: woodTex, color: pick([0xffffff, 0x9fd0e8, 0xe8b08a]),
          roughness: 0.85 }));
      hullM.scale.set(1, 0.62, 0.55); hullM.rotation.z = Math.PI / 2;
      hullM.position.y = 0.18; hullM.castShadow = true;
      boat.add(hullM);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 24),
        new THREE.MeshStandardMaterial({ color: pick([0xa83c32, 0x2e7d6b, 0x38618a]), roughness: 0.8 }));
      rim.scale.set(2.05, 0.5, 1); rim.rotation.x = Math.PI / 2; rim.position.y = 0.42;
      boat.add(rim);
      for (const px of [-1.1, 1.1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), darkWood);
        pole.rotation.x = Math.PI / 2; pole.position.set(px, 0.45, 0.9);
        boat.add(pole);
      }
      const float_ = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 2.6, 3, 8), woodMat);
      float_.rotation.z = Math.PI / 2; float_.position.set(0, 0.1, 2.05);
      boat.add(float_);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 3.1, 6), darkWood);
      mast.position.set(0.2, 1.9, 0); mast.castShadow = true;
      boat.add(mast);
      const sailShape = new THREE.Shape();
      sailShape.moveTo(0, 0); sailShape.lineTo(0, 2.7); sailShape.lineTo(-1.9, 0.25); sailShape.closePath();
      const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
        new THREE.MeshStandardMaterial({ map: sailTex, side: THREE.DoubleSide, roughness: 0.9 }));
      sail.position.set(0.24, 0.55, 0); sail.castShadow = true;
      boat.add(sail);
      const ang = port.pierAngle + rr(-0.9, 0.9);
      const dist = rr(150, 260);
      const wx = port.x + Math.cos(ang) * dist, wy = port.y + Math.sin(ang) * dist;
      boat.userData = { cx: wx, cy: wy, port, phase: rnd() * 9,
        sail: i === 2, r: rr(120, 200), sp: rr(0.02, 0.035) };
      harbourBoats.push(boat);
      scene.add(boat);
    }
    // chimney smoke over a few roofs + a cooking fire by the plaza
    const portHouses = houseSpots.filter((h) => h.port === port);
    portHouses.slice(0, 6).forEach((h, i) => {
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex,
          color: 0xf0ece2, transparent: true, opacity: 0.22, depthWrite: false }));
        sp.userData = { wx: h.wx, wy: h.wy, top: groundY(h.wx, h.wy) + 2.6 * h.s,
          phase: (i * 3 + k) / 18, scale: 0.8 };
        townSmoke.push(sp); scene.add(sp);
      }
    });
    const fireA = rnd() * Math.PI * 2;
    const fx2 = port.x + Math.cos(fireA) * 30, fy2 = port.y + Math.sin(fireA) * 30;
    if (onLand(fx2, fy2)) {
      const fire = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0),
          new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1, flatShading: true }));
        stone.position.set(Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55);
        fire.add(stone);
      }
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9),
        new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.55, metalness: 0.4 }));
      pot.scale.y = 0.8; pot.position.y = 0.42; pot.castShadow = true;
      fire.add(pot);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex,
        color: 0xff9a3d, transparent: true, opacity: 0.85, depthWrite: false,
        blending: THREE.AdditiveBlending }));
      flame.scale.set(0.9, 1.2, 1); flame.position.y = 0.35; flame.name = "flame";
      fire.add(flame);
      fire.position.set(w2x(fx2), groundY(fx2, fy2) - 0.12, w2z(fy2));
      fire.userData = { cx: fx2, cy: fy2 };
      scene.add(fire);
      harbourBoats.push(fire); // reuse culling list (static, phase-less)
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex,
          color: 0xe8e2d5, transparent: true, opacity: 0.3, depthWrite: false }));
        sp.userData = { wx: fx2, wy: fy2, top: groundY(fx2, fy2) + 0.9,
          phase: k / 4, scale: 0.55 };
        townSmoke.push(sp); scene.add(sp);
      }
      const cook = makeNpc("cook", fx2 + 9, fy2, { face: Math.atan2(fy2 - fy2, fx2 - (fx2 + 9)) });
      cook.userData.cx = fx2 + 9;
    }
    // festival bunting + lantern poles around the plaza
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const a0 = sIdx / 3 * Math.PI * 2 + port.x * 0.01;
      const p0 = [port.x + Math.cos(a0) * 48, port.y + Math.sin(a0) * 48];
      const p1 = [port.x + Math.cos(a0 + 2.1) * 48, port.y + Math.sin(a0 + 2.1) * 48];
      if (!onLand(p0[0], p0[1]) || !onLand(p1[0], p1[1])) continue;
      for (const [px, py] of [p0, p1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 6), darkWood);
        pole.position.set(w2x(px), groundY(px, py) + 2.1, w2z(py));
        pole.castShadow = true;
        scene.add(pole);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa63d,
            emissiveIntensity: 1.4, roughness: 0.6 }));
        lamp.scale.y = 1.25;
        lamp.position.set(w2x(px), groundY(px, py) + 4.35, w2z(py));
        scene.add(lamp);
      }
      const y0 = groundY(p0[0], p0[1]) + 4.5, y1 = groundY(p1[0], p1[1]) + 4.5;
      const flagCols = [0xc93a32, 0xe8a13d, 0x2e7d6b, 0x38618a, 0xe8e3d5, 0xd95a7a];
      for (let k = 1; k < 12; k++) {
        const u = k / 12;
        const wx = p0[0] + (p1[0] - p0[0]) * u, wy = p0[1] + (p1[1] - p0[1]) * u;
        const sag = Math.sin(u * Math.PI) * 0.85;
        const tri = new THREE.Shape();
        tri.moveTo(-0.3, 0); tri.lineTo(0.3, 0); tri.lineTo(0, -0.62); tri.closePath();
        const flag = new THREE.Mesh(new THREE.ShapeGeometry(tri),
          new THREE.MeshStandardMaterial({ color: flagCols[k % flagCols.length],
            side: THREE.DoubleSide, roughness: 0.9 }));
        flag.position.set(w2x(wx), y0 + (y1 - y0) * u - sag, w2z(wy));
        flag.rotation.y = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        flag.userData = { cx: port.x, cy: port.y, phase: k * 0.7 + sIdx };
        buntingFlags.push(flag);
        scene.add(flag);
      }
      // the string itself
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        pts.push(new THREE.Vector3(
          w2x(p0[0] + (p1[0] - p0[0]) * u),
          y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 0.85,
          w2z(p0[1] + (p1[1] - p0[1]) * u)));
      }
      const string = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x4a3826 }));
      scene.add(string);
    }
    // big shade banyan at the plaza edge
    const treeA = rnd() * Math.PI * 2;
    const tx = port.x + Math.cos(treeA) * 44, ty = port.y + Math.sin(treeA) * 44;
    if (onLand(tx, ty)) {
      const tree = new THREE.Group();
      const trunkM = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.75, 3.4, 9),
        new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: barkTex, bumpScale: 0.7, roughness: 1 }));
      trunkM.position.y = 1.7; trunkM.castShadow = true;
      tree.add(trunkM);
      for (let i = 0; i < 5; i++) { // aerial roots
        const a = i / 5 * Math.PI * 2;
        const root = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 2.6, 6),
          trunkM.material);
        root.position.set(Math.cos(a) * 1.5, 1.3, Math.sin(a) * 1.5);
        root.rotation.z = Math.cos(a) * 0.22; root.rotation.x = -Math.sin(a) * 0.22;
        tree.add(root);
      }
      const leafM = new THREE.MeshStandardMaterial({ map: leafTex, bumpMap: leafTex,
        bumpScale: 0.9, roughness: 0.95, flatShading: true });
      for (const [ox, oy, oz, r] of [[0, 4.6, 0, 2.5], [1.9, 3.9, 0.7, 1.7],
                                     [-1.8, 4.0, -0.6, 1.8], [0.4, 3.8, 1.9, 1.6],
                                     [-0.5, 3.9, -1.9, 1.65], [0.2, 5.6, -0.3, 1.7]]) {
        const blobM = new THREE.Mesh(lumpyGeo(r), leafM);
        blobM.position.set(ox, oy, oz);
        blobM.scale.y = 0.78;
        blobM.castShadow = true;
        tree.add(blobM);
      }
      tree.position.set(w2x(tx), groundY(tx, ty) - 0.15, w2z(ty));
      scene.add(tree);
    }
  }
}
function lumpyGeo(r) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const cp = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < cp.count; i++) {
    v.fromBufferAttribute(cp, i);
    v.multiplyScalar(1 + Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3) * 0.14);
    cp.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// quest beacon over the destination port
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.0, 46, 18, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
scene.add(beacon);
const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.22, 8, 36),
  new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85 }));
beaconRing.rotation.x = Math.PI / 2;
scene.add(beaconRing);

// ---- game state -------------------------------------------------------------
const portByName = (name) => PORTS.find((p) => p.name === name);
const state = {
  boat: { x: 1126, y: 1170, angle: 0.12, speed: 0 },
  walker: { x: 1126, y: 1230, phase: 0, heading: -Math.PI / 2 },
  mode: "sail", questIndex: 0, cargo: "batik cloth", gold: 40,
  day: 1, clock: 0.32, chart: false, toastUntil: 0, delivered: 0,
};
state.quest = QUESTS[0];
state.questFrom = portByName(state.quest.from);
state.questTo = portByName(state.quest.to);

const $ = (id) => document.getElementById(id);
function toast(text) {
  $("toast").textContent = text;
  $("toast").style.opacity = 1;
  state.toastUntil = performance.now() + 4200;
}
function loadQuest(index) {
  state.questIndex = index % QUESTS.length;
  state.quest = QUESTS[state.questIndex];
  state.questFrom = portByName(state.quest.from);
  state.questTo = portByName(state.quest.to);
  state.cargo = state.questFrom.cargo;
  beacon.position.set(w2x(state.questTo.x), 23, w2z(state.questTo.y));
  beaconRing.position.set(w2x(state.questTo.x), 1.2, w2z(state.questTo.y));
}
loadQuest(0);

const keys = new Set();
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === "m") { state.chart = !state.chart; $("chart").style.display = state.chart ? "block" : "none"; if (state.chart) drawChart(); }
  if (k === "e") interact();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

// mouse orbit around the chase camera
let orbitYaw = 0, orbitPitch = 0, camDist = 25, dragging = false, lastMX = 0, lastMY = 0;
renderer.domElement.addEventListener("pointerdown", (e) => { dragging = true; lastMX = e.clientX; lastMY = e.clientY; });
addEventListener("pointerup", () => { dragging = false; });
addEventListener("pointermove", (e) => {
  if (!dragging) return;
  orbitYaw -= (e.clientX - lastMX) * 0.005;
  orbitPitch = Math.max(-0.12, Math.min(0.65, orbitPitch + (e.clientY - lastMY) * 0.004));
  lastMX = e.clientX; lastMY = e.clientY;
});
addEventListener("wheel", (e) => { camDist = Math.max(13, Math.min(46, camDist + e.deltaY * 0.02)); });

function interact() {
  if (state.mode === "sail") {
    const { port, dist } = nearestPort(state.boat.x, state.boat.y);
    if (dist < 260) {
      state.mode = "walk";
      for (let r = 0; r <= 190; r += 16) {
        let placed = false;
        for (let i = 0; i < 16 && !placed; i++) {
          const a = i / 16 * Math.PI * 2;
          const wx = port.x + Math.cos(a) * r, wy = port.y + Math.sin(a) * r;
          if (onLand(wx, wy)) { state.walker.x = wx; state.walker.y = wy; placed = true; }
        }
        if (placed) break;
      }
      state.boat.x = port.dockX + Math.cos(port.pierAngle) * 85;
      state.boat.y = port.dockY + Math.sin(port.pierAngle) * 85;
      if (onLand(state.boat.x, state.boat.y)) { state.boat.x = port.dockX; state.boat.y = port.dockY; }
      state.boat.angle = port.pierAngle + Math.PI / 2;
      state.boat.speed = 0;
      walkerFig.visible = true;
      if (ship.userData.captain) ship.userData.captain.visible = false;
      arrive(port);
    }
  } else if (Math.hypot(state.walker.x - state.boat.x, state.walker.y - state.boat.y) < 300) {
    state.mode = "sail";
    walkerFig.visible = false;
    if (ship.userData.captain) ship.userData.captain.visible = true;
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
  } else toast(`Welcome to ${port.name}, home of ${port.cargo}.`);
}

function update(dt) {
  const prevClock = state.clock;
  state.clock = (state.clock + dt / 240000) % 1;
  if (state.clock < prevClock) state.day++;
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
    else state.boat.speed *= 0.4;
    state.boat.x = Math.max(60, Math.min(WORLD_W - 60, state.boat.x));
    state.boat.y = Math.max(60, Math.min(WORLD_H - 60, state.boat.y));
  } else {
    const sp = (keys.has("shift") ? 0.34 : 0.21) * dt;
    let mx = (right ? 1 : 0) - (left ? 1 : 0);
    let my = (down ? 1 : 0) - (up ? 1 : 0);
    if (mx || my) {
      const len = Math.hypot(mx, my); mx /= len; my /= len;
      const nx = state.walker.x + mx * sp, ny = state.walker.y + my * sp;
      if (onLand(nx, ny)) { state.walker.x = nx; state.walker.y = ny; }
      state.walker.phase += dt * 0.016;
      state.walker.heading = Math.atan2(my, mx);
    }
  }
}

// ---- HUD: minimap + full chart, drawn from the true coastlines --------------
function drawMapCanvas(cv, full) {
  const g = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#f4e3ba"); grad.addColorStop(1, "#e8d09e");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(140,105,55,.35)"; g.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    g.beginPath(); g.moveTo(W * i / 8, 0); g.lineTo(W * i / 8, H); g.stroke();
    g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke();
  }
  const px = (x) => x / WORLD_W * W, py = (y) => y / WORLD_H * H;
  for (const isl of ISLANDS) {
    g.beginPath();
    isl.pts.forEach((p, i) => i === 0 ? g.moveTo(px(p.x), py(p.y)) : g.lineTo(px(p.x), py(p.y)));
    g.closePath();
    g.fillStyle = `hsl(${isl.hue} 42% 38%)`; g.fill();
    g.strokeStyle = "#7a5c2e"; g.lineWidth = full ? 1.6 : 0.8; g.stroke();
    if (full && isl.area > 26000) {
      g.fillStyle = "#4a3418"; g.font = "700 21px Georgia, serif"; g.textAlign = "center";
      g.fillText(isl.name.toUpperCase(), px(isl.labelX), py(isl.labelY));
    }
  }
  // dashed golden route
  g.strokeStyle = "#c0392b"; g.lineWidth = full ? 3 : 1.6; g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(px(state.questFrom.x), py(state.questFrom.y));
  g.quadraticCurveTo(px((state.questFrom.x + state.questTo.x) / 2),
    py((state.questFrom.y + state.questTo.y) / 2) - (full ? 60 : 12),
    px(state.questTo.x), py(state.questTo.y));
  g.stroke(); g.setLineDash([]);
  for (const port of PORTS) {
    g.fillStyle = port === state.questTo ? "#c0392b" : "#8a5a2b";
    g.beginPath(); g.arc(px(port.x), py(port.y), full ? 6 : 3, 0, 7); g.fill();
    if (full) {
      g.fillStyle = "#4a3418"; g.font = "700 17px Georgia, serif"; g.textAlign = "left";
      g.fillText(port.name, px(port.x) + 9, py(port.y) + 5);
    }
  }
  const focus = state.mode === "sail" ? state.boat : state.walker;
  g.save();
  g.translate(px(focus.x), py(focus.y));
  g.rotate(state.boat.angle);
  g.fillStyle = "#123a5c";
  g.beginPath(); g.moveTo(full ? 13 : 7, 0); g.lineTo(full ? -9 : -5, full ? 6 : 3.4);
  g.lineTo(full ? -9 : -5, full ? -6 : -3.4); g.closePath(); g.fill();
  g.restore();
  if (full) {
    g.fillStyle = "#4a3418"; g.font = "700 40px Georgia, serif"; g.textAlign = "center";
    g.fillText("✦  THE SPICE CHART  ✦", W / 2, 52);
    g.font = "italic 20px Georgia, serif";
    g.fillText(state.quest.text, W / 2, H - 30);
    g.strokeStyle = "#7a5c2e"; g.lineWidth = 5; g.strokeRect(10, 10, W - 20, H - 20);
  }
}
function drawChart() { drawMapCanvas($("chart"), true); }
let mapTick = 0;
function updateHud() {
  $("quest-text").textContent = state.quest.text;
  $("quest-meta").textContent =
    `Cargo: ${state.cargo} · Day ${state.day} · ${state.gold} gold`;
  let prompt = "";
  if (state.mode === "sail") {
    const { port, dist } = nearestPort(state.boat.x, state.boat.y);
    if (dist < 260) prompt = `E — dock at ${port.name}`;
  } else if (Math.hypot(state.walker.x - state.boat.x, state.walker.y - state.boat.y) < 300)
    prompt = "E — board the pinisi and sail";
  else prompt = "Explore the town — the pier is by the water";
  $("prompt").textContent = prompt;
  $("prompt").style.display = prompt ? "block" : "none";
  if (performance.now() > state.toastUntil) $("toast").style.opacity = 0;
  // compass strip
  const headingDeg = ((state.boat.angle * 180 / Math.PI) + 90 + 360) % 360;
  if (!$("compass-strip").dataset.built) {
    $("compass-strip").dataset.built = "1";
    const pts = ["N","NE","E","SE","S","SW","W","NW"];
    $("compass-strip").innerHTML = [...pts, ...pts, ...pts]
      .map((p) => `<span style="display:inline-block;width:70px;text-align:center">${p}</span>`).join("");
  }
  $("compass-strip").style.transform =
    `translateX(${150 - 35 - 560 - (headingDeg / 45) * 70}px)`;
  if (++mapTick % 6 === 0) drawMapCanvas($("minimap"), false);
}

// ---- environment / camera / animation ---------------------------------------
function nightAmount() {
  const c = state.clock;
  if (c > 0.78 || c < 0.08) return 1;
  if (c > 0.68) return (c - 0.68) / 0.1;
  if (c < 0.18) return 1 - (c - 0.08) / 0.1;
  return 0;
}
const camPos = new THREE.Vector3(0, 16, 30);
const camLook = new THREE.Vector3();
let camInit = false;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(50, now - (animate.last || now));
  animate.last = now;
  const t = now / 1000;
  if (!shot) update(dt);
  oceanUni.uTime.value = t;

  // sun path + day/night grading
  const sunA = (state.clock - 0.25) * Math.PI * 2;
  const sunDir = new THREE.Vector3(Math.cos(sunA) * 0.72, Math.sin(sunA), 0.42).normalize();
  const night = nightAmount();
  const dusk = Math.max(0, 1 - Math.abs(Math.sin(sunA)) * 3.2) * (1 - night);
  skyUni.uSunDir.value.copy(sunDir);
  skyUni.uNight.value = night;
  skyUni.uDusk.value = dusk;
  const focus = state.mode === "sail" ? state.boat : state.walker;
  const fx = w2x(focus.x), fz = w2z(focus.y);
  sun.position.set(fx + sunDir.x * 190, Math.max(14, sunDir.y * 190), fz + sunDir.z * 190);
  sun.target.position.set(fx, 0, fz);
  sun.intensity = 3.0 * (1 - night * 0.78) * (0.6 + 0.4 * Math.max(0, Math.sin(sunA)));
  sun.color.setHSL(0.1 - dusk * 0.05, 0.8, 0.74 - dusk * 0.15);
  hemi.intensity = 1.02 - night * 0.48;
  hemi.color.setHSL(0.56, 0.65, 0.82 - night * 0.42 - dusk * 0.12);
  fill.position.set(fx - sunDir.x * 160, 90, fz - sunDir.z * 160);
  fill.target.position.set(fx, 0, fz);
  fill.intensity = 0.55 * (1 - night * 0.55) + dusk * 0.22;
  fill.color.setHSL(0.55 - dusk * 0.42, 0.6, 0.68);
  scene.fog.color.setRGB(0.62, 0.83, 0.91).lerp(new THREE.Color(0.05, 0.09, 0.20), night)
    .lerp(new THREE.Color(0.98, 0.62, 0.42), dusk * 0.5);
  renderer.toneMappingExposure = 1.24 - night * 0.16 + dusk * 0.05;

  // ship pose: bob, roll, pitch, sail sway
  const b = state.boat;
  ship.position.set(w2x(b.x), Math.sin(t * 1.15) * 0.13 + Math.sin(t * 0.7 + 1.3) * 0.08, w2z(b.y));
  ship.rotation.y = -b.angle;
  ship.rotation.z = Math.sin(t * 0.9) * 0.022 + (keys.has("a") ? 0.03 : 0) - (keys.has("d") ? 0.03 : 0);
  ship.rotation.x = Math.sin(t * 0.75 + 0.6) * 0.014 - Math.abs(b.speed) * 0.004;
  sailGroup.rotation.y = Math.sin(t * 0.5) * 0.045;
  // flag wave
  {
    const p = flagMesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.sin(x * 4.2 - t * 9) * 0.13 * (x + 0.85) / 1.7);
    }
    p.needsUpdate = true;
  }
  for (const glow of lanternGlows) glow.material.opacity = night * (0.75 + Math.sin(t * 7 + glow.position.x) * 0.15);
  for (const light of lanternLights) light.intensity = night * 34;
  if (lighthouseBeam) {
    lighthouseBeam.rotation.y = t * 0.45;
    lighthouseBeam.children[0].material.opacity = night * 0.2;
  }
  // wake trails astern, foam churns at the bow
  const fwd = new THREE.Vector3(Math.cos(b.angle), 0, Math.sin(b.angle));
  wake.position.copy(ship.position).addScaledVector(fwd, -16.5);
  wake.position.y = 0.14;
  wake.rotation.z = -b.angle;
  wakeUni.uStrength.value += ((Math.abs(b.speed) > 0.4 ? Math.min(1, Math.abs(b.speed) / 3.4) : 0)
    - wakeUni.uStrength.value) * 0.05;
  foamSprites.forEach((sp, i) => {
    const ph = (t * 0.55 + sp.userData.phase) % 1;
    const back = -4.5 - ph * 13;
    const side = Math.sin(i * 2.4) * (0.7 + ph * 2.4);
    sp.position.copy(ship.position)
      .addScaledVector(fwd, back)
      .add(new THREE.Vector3(-fwd.z * side, 0.35, fwd.x * side));
    sp.scale.setScalar(1.6 + ph * 4.6);
    sp.material.opacity = wakeUni.uStrength.value * (1 - ph) * 0.4;
  });
  // walker pose + limb swing
  if (state.mode === "walk") {
    const w = state.walker;
    walkerFig.position.set(w2x(w.x), groundY(w.x, w.y) - 0.12 + Math.abs(Math.sin(w.phase)) * 0.09, w2z(w.y));
    walkerFig.rotation.y = -w.heading + Math.PI / 2;
    const swing = Math.sin(w.phase) * 0.65;
    const armL = walkerFig.getObjectByName("armL"), armR = walkerFig.getObjectByName("armR");
    if (armL) armL.rotation.z = swing;
    if (armR) armR.rotation.z = -swing;
    const legL = walkerFig.getObjectByName("legL"), legR = walkerFig.getObjectByName("legR");
    if (legL) legL.rotation.z = -swing * 0.85;
    if (legR) legR.rotation.z = swing * 0.85;
  }
  // townsfolk live their roles; crew sway at their stations
  for (const npc of npcs) {
    const u = npc.userData;
    // distance culling: only towns near the player pay the draw calls
    npc.visible = Math.hypot(u.cx - focus.x, u.cy - focus.y) < 950;
    if (!npc.visible) continue;
    const aL = npc.getObjectByName("armL"), aR = npc.getObjectByName("armR");
    const lL = npc.getObjectByName("legL"), lR = npc.getObjectByName("legR");
    const head = npc.getObjectByName("head");
    const walkPose = (speed, amp = 0.55) => {
      const sw = Math.sin(t * speed + u.phase) * amp;
      if (aL) aL.rotation.z = sw;
      if (aR) aR.rotation.z = -sw;
      if (lL) lL.rotation.z = -sw * 0.85;
      if (lR) lR.rotation.z = sw * 0.85;
      return Math.abs(Math.sin(t * speed + u.phase)) * 0.07;
    };
    if (u.role === "wander" || u.role === "kid") {
      const a = u.phase + t * u.sp;
      const wx = u.cx + Math.cos(a) * u.r, wy = u.cy + Math.sin(a) * u.r;
      if (!onLand(wx, wy)) continue;
      const bob = walkPose(u.role === "kid" ? 9.5 : 5.2, u.role === "kid" ? 0.8 : 0.55);
      npc.position.set(w2x(wx), groundY(wx, wy) - 0.14 + bob, w2z(wy));
      npc.rotation.y = -Math.atan2(Math.cos(a) * Math.sign(u.sp), -Math.sin(a) * Math.sign(u.sp)) + Math.PI / 2;
      if (head) head.rotation.y = Math.sin(t * 0.7 + u.phase) * 0.35;
    } else if (u.role === "porter") {
      // ping-pong pier <-> plaza, crate on shoulder, one arm steadying it
      const cyc = (t * 0.045 + u.phase) % 2;
      const u01 = cyc < 1 ? cyc : 2 - cyc;
      const wx = u.ax + (u.bx - u.ax) * u01, wy = u.ay + (u.by - u.ay) * u01;
      const dir = cyc < 1 ? 1 : -1;
      const bob = walkPose(6.4, 0.4);
      npc.position.set(w2x(wx), (onLand(wx, wy) ? groundY(wx, wy) - 0.14 : 0.99) + bob, w2z(wy));
      npc.rotation.y = -Math.atan2((u.by - u.ay) * dir, (u.bx - u.ax) * dir) + Math.PI / 2;
      if (aR) aR.rotation.z = 2.5; // arm up holding the crate
      npc.rotation.z = 0.06;
    } else if (u.role === "seated") {
      npc.position.set(w2x(u.cx), groundY(u.cx, u.cy) + 0.18, w2z(u.cy));
      npc.rotation.y = -u.face + Math.PI / 2;
      if (lL) lL.rotation.z = 1.35;
      if (lR) lR.rotation.z = 1.35;
      if (aL) aL.rotation.z = 0.5 + Math.sin(t * 0.9 + u.phase) * 0.08;
      if (aR) aR.rotation.z = 0.5 - Math.sin(t * 0.9 + u.phase) * 0.08;
      if (head) head.rotation.y = Math.sin(t * 0.4 + u.phase) * 0.5;
    } else {
      // standing roles: vendor / customer / chat / fisher / cook
      const gy = u.pier ? 0.99 : groundY(u.cx, u.cy) - 0.14;
      npc.position.set(w2x(u.cx), gy + Math.sin(t * 1.8 + u.phase) * 0.015, w2z(u.cy));
      npc.rotation.y = -u.face + Math.PI / 2;
      if (lL) lL.rotation.z = 0.05;
      if (lR) lR.rotation.z = -0.05;
      const talk = Math.sin(t * 2.6 + u.phase) * 0.5 + Math.sin(t * 5.1 + u.phase * 2) * 0.22;
      if (u.role === "vendor") {
        if (aR) aR.rotation.z = 0.9 + talk * 0.45; // beckoning / showing goods
        if (aL) aL.rotation.z = 0.35 + Math.sin(t * 1.7 + u.phase) * 0.18;
      } else if (u.role === "customer") {
        if (aR) aR.rotation.z = 0.75 + Math.max(0, talk) * 0.5; // pointing, haggling
        if (aL) aL.rotation.z = 0.15;
      } else if (u.role === "chat") {
        if (aL) aL.rotation.z = 0.55 + talk * 0.4;
        if (aR) aR.rotation.z = 0.55 - talk * 0.4;
      } else if (u.role === "fisher") {
        if (aL) aL.rotation.z = 0.85;
        if (aR) aR.rotation.z = 0.95 + Math.sin(t * 0.8 + u.phase) * 0.07;
      } else if (u.role === "cook") {
        if (aR) aR.rotation.z = 0.8 + Math.sin(t * 3.4 + u.phase) * 0.3; // stirring
        if (aL) aL.rotation.z = 0.3;
      }
      if (head) {
        head.rotation.y = Math.sin(t * 0.9 + u.phase) * 0.28;
        head.rotation.z = Math.sin(t * 2.2 + u.phase) * 0.06; // nodding along
      }
    }
  }
  // harbour boats bob at anchor; one sails a slow circle; fires flicker
  for (const boat of harbourBoats) {
    const u = boat.userData;
    const cx = u.cx ?? u.port?.x ?? 0, cy = u.cy ?? u.port?.y ?? 0;
    boat.visible = Math.hypot(cx - focus.x, cy - focus.y) < 1100;
    if (!boat.visible) continue;
    const flame = boat.getObjectByName("flame");
    if (flame) {
      flame.material.opacity = 0.65 + Math.sin(t * 11 + cx) * 0.2;
      flame.scale.set(0.85 + Math.sin(t * 9 + cy) * 0.12, 1.15 + Math.sin(t * 13) * 0.18, 1);
      continue;
    }
    if (u.sail) {
      const a = u.phase + t * u.sp;
      const wx = u.port.x + Math.cos(a) * u.r, wy = u.port.y + Math.sin(a) * u.r;
      if (!onLand(wx, wy)) {
        boat.position.set(w2x(wx), Math.sin(t * 1.3 + u.phase) * 0.12, w2z(wy));
        boat.rotation.y = -a - Math.PI / 2;
        boat.rotation.z = Math.sin(t * 1.1 + u.phase) * 0.05;
      }
    } else {
      boat.position.set(w2x(u.cx), Math.sin(t * 1.25 + u.phase) * 0.13, w2z(u.cy));
      boat.rotation.y = u.phase;
      boat.rotation.z = Math.sin(t * 0.95 + u.phase) * 0.045;
      boat.rotation.x = Math.sin(t * 0.8 + u.phase * 2) * 0.03;
    }
  }
  // chimney + cooking smoke drifts up and sideways
  for (const puff of townSmoke) {
    const u = puff.userData;
    puff.visible = Math.hypot(u.wx - focus.x, u.wy - focus.y) < 950;
    if (!puff.visible) continue;
    const ph = (t * 0.09 + u.phase) % 1;
    puff.position.set(w2x(u.wx) + ph * 2.2, u.top + ph * 3.4, w2z(u.wy) + ph * 0.8);
    puff.scale.setScalar((0.7 + ph * 2.4) * u.scale);
    puff.material.opacity = 0.26 * (1 - ph) * Math.min(1, ph * 6);
  }
  // chickens peck and scratch around the plaza
  for (const hen of chickens) {
    const u = hen.userData;
    hen.visible = Math.hypot(u.cx - focus.x, u.cy - focus.y) < 950;
    if (!hen.visible) continue;
    const a = u.phase + t * u.sp;
    const wx = u.cx + Math.cos(a) * u.r, wy = u.cy + Math.sin(a) * u.r;
    if (!onLand(wx, wy)) continue;
    hen.position.set(w2x(wx), groundY(wx, wy) - 0.12, w2z(wy));
    hen.rotation.y = -Math.atan2(Math.cos(a) * Math.sign(u.sp), -Math.sin(a) * Math.sign(u.sp)) + Math.PI / 2;
    const head = hen.getObjectByName("henHead");
    if (head) head.rotation.z = Math.max(0, Math.sin(t * 3.2 + u.phase * 3)) * -0.85; // peck
  }
  // bunting flags flutter
  for (const flag of buntingFlags) {
    const u = flag.userData;
    flag.visible = Math.hypot(u.cx - focus.x, u.cy - focus.y) < 950;
    if (flag.visible) flag.rotation.x = Math.sin(t * 3.4 + u.phase) * 0.28;
  }
  if (ship.userData.crew) for (const f of ship.userData.crew) {
    const sw = Math.sin(t * 1.6 + f.userData.phase) * 0.18;
    const aL = f.getObjectByName("armL"), aR = f.getObjectByName("armR");
    if (aL) aL.rotation.z = sw;
    if (aR) aR.rotation.z = -sw * 0.7;
    f.position.y = 1.24 + Math.sin(t * 1.15 + f.userData.phase) * 0.03;
  }
  // beacon pulse, smoke, clouds, birds
  beacon.material.opacity = 0.07 + Math.sin(t * 2.2) * 0.03;
  beaconRing.scale.setScalar(1 + Math.sin(t * 2.2) * 0.14);
  beaconRing.position.y = 1.2 + Math.sin(t * 1.6) * 0.4;
  for (const puff of smokePuffs) {
    const ph = (t * 0.07 + puff.userData.phase) % 1;
    puff.position.copy(puff.userData.base).add(
      new THREE.Vector3(ph * 7, puff.userData.top + 1 + ph * 9, ph * 2.5));
    puff.scale.setScalar(3 + ph * 9);
    puff.material.opacity = 0.3 * (1 - ph);
  }
  cloudGroup.position.x = ((t * 0.55) % 90) - 45;
  cloudMat.opacity = 0.5 - night * 0.3;
  cloudMat.color.setScalar(1 - night * 0.78).lerp(new THREE.Color(1, 0.66, 0.5), dusk * 0.7);
  for (const bird of birdWings) {
    const u = bird.userData;
    const a = t * u.sp + u.phase;
    bird.position.set(fx + Math.cos(a) * u.r, u.h + Math.sin(t * 0.9 + u.phase) * 1.4, fz + Math.sin(a) * u.r);
    bird.rotation.y = -a;
    const flap = Math.sin(t * 9 + u.phase * 5) * 0.75;
    u.pl.rotation.z = flap; u.pr.rotation.z = -flap;
  }

  // TPP chase camera (ship astern / captain over-shoulder), mouse orbit
  const heading = state.mode === "sail" ? b.angle : state.walker.heading;
  const dist = state.mode === "sail" ? camDist : Math.min(camDist, 15);
  const camA = heading + Math.PI + orbitYaw;
  const camH = (state.mode === "sail" ? 8.5 : 4.6) + orbitPitch * dist;
  const desired = new THREE.Vector3(
    fx + Math.cos(camA) * dist, camH, fz + Math.sin(camA) * dist);
  if (!camInit) { camPos.copy(desired); camInit = true; }
  camPos.lerp(desired, shot ? 1 : 0.055);
  camera.position.copy(camPos);
  const lookTarget = new THREE.Vector3(
    fx + Math.cos(heading) * (state.mode === "sail" ? 11 : 5),
    state.mode === "sail" ? 3.4 : 2.2,
    fz + Math.sin(heading) * (state.mode === "sail" ? 11 : 5));
  camLook.lerp(lookTarget, shot ? 1 : 0.09);
  camera.lookAt(camLook);
  oceanUni.uCam.value.copy(camera.position);
  sky.position.copy(camera.position);

  updateHud();
  renderer.render(scene, camera);
}

// ---- screenshot presets: real game states posed for the dossier -------------
const shot = new URLSearchParams(location.search).get("shot");
if (shot === "cover" || shot === "tpp") {
  // TPP hero: pinisi running NE past Bali at golden hour, Agung ahead.
  state.boat.x = 1985; state.boat.y = 1585; state.boat.angle = -0.38; state.boat.speed = 3.4;
  state.clock = 0.698; loadQuest(6); state.gold = 520; state.day = 5;
  orbitYaw = 0.52; camDist = 24;
} else if (shot === "chart") {
  state.boat.x = 1512; state.boat.y = 1122; state.boat.angle = 0.2;
  state.chart = true; $("chart").style.display = "block";
  loadQuest(1); drawChart();
} else if (shot === "port") {
  // TPP on foot in Makassar, town and moored pinisi in frame.
  const port = portByName("Makassar");
  state.mode = "walk";
  state.walker.x = port.x + 55; state.walker.y = port.y + 30;
  state.walker.heading = Math.atan2(-0.55, -0.84);
  state.boat.x = port.dockX + Math.cos(port.pierAngle) * 150;
  state.boat.y = port.dockY + Math.sin(port.pierAngle) * 150;
  state.boat.angle = port.pierAngle + Math.PI / 2;
  walkerFig.visible = true;
  if (ship.userData.captain) ship.userData.captain.visible = false;
  state.clock = 0.4; loadQuest(1); state.gold = 220;
  toast("Delivered batik cloth to Makassar — +90 gold!");
  camDist = 8; orbitYaw = 0.55;
} else if (shot === "night") {
  // TPP moonlit run north to Ternate, Gamalama and Halmahera ahead.
  state.boat.x = 2815; state.boat.y = 790; state.boat.angle = -1.05; state.boat.speed = 3;
  state.clock = 0.86; loadQuest(2); state.gold = 410; state.day = 3;
  orbitYaw = -0.3; camDist = 22.5;
}
drawMapCanvas($("minimap"), false);
requestAnimationFrame(animate);
