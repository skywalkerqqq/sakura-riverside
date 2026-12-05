import * as THREE from './vendor/three.module.js';

/* ------------------------------------------------------------------ *
 *  Sakura Riverside — a procedural three.js spring scene
 * ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const isSmall = window.matchMedia('(max-width: 700px)').matches;

const canvasEl = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({
  canvas: canvasEl,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0xf2e6d6, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xf1e5d7, 0.0108);

const camera = new THREE.PerspectiveCamera(53, window.innerWidth / window.innerHeight, 0.08, 360);

const textureAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

/* ------------------------------------------------------------------ *
 *  deterministic helpers
 * ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash21(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x) {
  return Math.sin(x) * 0.5 + Math.sin(x * 2.17 + 1.7) * 0.3 + Math.sin(x * 4.03 + 4.2) * 0.2;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeInCubic(t) {
  return t * t * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/* ------------------------------------------------------------------ *
 *  canvas textures
 * ------------------------------------------------------------------ */

function makeCanvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function makeTexture(canvas, options = {}) {
  const {
    repeat = [1, 1],
    wrap = THREE.RepeatWrapping,
    colorSpace = THREE.SRGBColorSpace,
    anisotropy = textureAnisotropy,
  } = options;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = anisotropy;
  return tex;
}

function drawPaperGrain(ctx, w, h, strength = 0.05) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * strength;
    d[i] = clamp(d[i] + n, 0, 255);
    d[i + 1] = clamp(d[i + 1] + n, 0, 255);
    d[i + 2] = clamp(d[i + 2] + n, 0, 255);
  }
  ctx.putImageData(img, 0, 0);
}

const barkCanvas = makeCanvas(256, 512);
{
  const ctx = barkCanvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#8d6d5b');
  g.addColorStop(0.45, '#a98871');
  g.addColorStop(1, '#77594b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  const rand = mulberry32(9182);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const h = 18 + rand() * 120;
    const light = rand() > 0.55;
    ctx.strokeStyle = light ? `rgba(220,190,162,${0.08 + rand() * 0.14})` : `rgba(57,38,31,${0.09 + rand() * 0.16})`;
    ctx.lineWidth = 0.6 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 9, y + h * 0.3, x + (rand() - 0.5) * 15, y + h * 0.7, x + (rand() - 0.5) * 6, y + h);
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    ctx.fillStyle = `rgba(57,37,30,${0.18 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + rand() * 10, 7 + rand() * 20, rand(), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(205,177,151,0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + rand() * 12, 12 + rand() * 22, rand(), 0, Math.PI);
    ctx.stroke();
  }
  drawPaperGrain(ctx, 256, 512, 0.08);
}
const barkTexture = makeTexture(barkCanvas, { repeat: [1.2, 2.2] });

const woodCanvas = makeCanvas(512, 256);
{
  const ctx = woodCanvas.getContext('2d');
  ctx.fillStyle = '#9d7b5d';
  ctx.fillRect(0, 0, 512, 256);
  const rand = mulberry32(5151);
  for (let i = 0; i < 180; i++) {
    const y = rand() * 256;
    ctx.strokeStyle = rand() > 0.6 ? `rgba(228,199,164,${0.05 + rand() * 0.12})` : `rgba(76,50,37,${0.05 + rand() * 0.1})`;
    ctx.lineWidth = 0.5 + rand() * 1.7;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    for (let x = 0; x <= 522; x += 40) {
      ctx.lineTo(x, y + Math.sin(x * 0.021 + rand() * 0.2) * 3 + (rand() - 0.5) * 2.5);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = 55 + rand() * 400;
    const y = 40 + rand() * 170;
    ctx.strokeStyle = 'rgba(74,48,36,0.17)';
    ctx.lineWidth = 2;
    for (let r = 4; r < 20; r += 4) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.2, r * 0.72, 0.2, 0, TAU);
      ctx.stroke();
    }
  }
  drawPaperGrain(ctx, 512, 256, 0.04);
}
const woodTexture = makeTexture(woodCanvas, { repeat: [1.6, 0.62] });

const darkWoodCanvas = makeCanvas(256, 256);
{
  const ctx = darkWoodCanvas.getContext('2d');
  ctx.fillStyle = '#5c4335';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(7272);
  for (let i = 0; i < 130; i++) {
    const y = rand() * 256;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(126,94,70,0.18)' : 'rgba(31,20,16,0.18)';
    ctx.lineWidth = 0.8 + rand();
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x < 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.08 + i) * 1.6);
    ctx.stroke();
  }
  drawPaperGrain(ctx, 256, 256, 0.05);
}
const darkWoodTexture = makeTexture(darkWoodCanvas, { repeat: [1.4, 1.4] });

const roofCanvas = makeCanvas(256, 256);
{
  const ctx = roofCanvas.getContext('2d');
  ctx.fillStyle = '#54443b';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(8891);
  for (let row = 0; row < 9; row++) {
    const y = row * 30;
    for (let col = -1; col < 7; col++) {
      const x = col * 44 + (row % 2) * 22;
      ctx.fillStyle = `rgba(${58 + rand() * 22},${46 + rand() * 18},${39 + rand() * 12},0.72)`;
      ctx.fillRect(x, y, 43, 29);
      ctx.strokeStyle = 'rgba(27,20,18,0.34)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, 43, 29);
      ctx.strokeStyle = 'rgba(142,115,91,0.14)';
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.moveTo(x + 4 + k * 8, y + 3);
        ctx.lineTo(x + 2 + k * 8, y + 27);
        ctx.stroke();
      }
    }
  }
  drawPaperGrain(ctx, 256, 256, 0.06);
}
const roofTexture = makeTexture(roofCanvas, { repeat: [2, 1.5] });

const stoneCanvas = makeCanvas(256, 256);
{
  const ctx = stoneCanvas.getContext('2d');
  ctx.fillStyle = '#94938c';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(6534);
  for (let i = 0; i < 3400; i++) {
    const v = 90 + rand() * 100;
    ctx.fillStyle = `rgba(${v},${v + rand() * 5},${v - 5},${0.08 + rand() * 0.18})`;
    const r = 0.5 + rand() * 2.5;
    ctx.fillRect(rand() * 256, rand() * 256, r, r);
  }
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = `rgba(70,70,68,${0.08 + rand() * 0.12})`;
    ctx.lineWidth = 0.7 + rand();
    ctx.beginPath();
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 45);
    ctx.stroke();
  }
}
const stoneTexture = makeTexture(stoneCanvas, { repeat: [1.2, 1.2] });

const groundCanvas = makeCanvas(256, 256);
{
  const ctx = groundCanvas.getContext('2d');
  ctx.fillStyle = '#b8b09b';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(3344);
  for (let i = 0; i < 2800; i++) {
    const v = 90 + rand() * 110;
    ctx.fillStyle = `rgba(${v},${v + 6},${v - 8},${0.06 + rand() * 0.14})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2.5);
  }
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = `rgba(80,88,62,${0.08 + rand() * 0.18})`;
    ctx.lineWidth = 0.6 + rand();
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 6, y - 3 - rand() * 7);
    ctx.stroke();
  }
  drawPaperGrain(ctx, 256, 256, 0.05);
}
const groundTexture = makeTexture(groundCanvas, { repeat: [15, 15] });

const paperCanvas = makeCanvas(256, 256);
{
  const ctx = paperCanvas.getContext('2d');
  ctx.fillStyle = '#f6e8cf';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(4311);
  for (let i = 0; i < 500; i++) {
    ctx.strokeStyle = `rgba(191,157,119,${0.03 + rand() * 0.06})`;
    ctx.lineWidth = 0.5;
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 18, y + (rand() - 0.5) * 4);
    ctx.stroke();
  }
  for (let y = 20; y < 256; y += 30) {
    ctx.strokeStyle = 'rgba(171,127,87,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  drawPaperGrain(ctx, 256, 256, 0.06);
}
const lanternTexture = makeTexture(paperCanvas, { repeat: [1, 1] });

const shojiCanvas = makeCanvas(512, 512);
{
  const ctx = shojiCanvas.getContext('2d');
  ctx.fillStyle = '#f1e1c8';
  ctx.fillRect(0, 0, 512, 512);
  const rand = mulberry32(2107);
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = `rgba(190,157,121,${0.02 + rand() * 0.05})`;
    ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand() * 2);
  }
  ctx.strokeStyle = 'rgba(79,57,43,0.68)';
  ctx.lineWidth = 7;
  for (let i = 0; i <= 4; i++) {
    const p = 34 + i * 111;
    ctx.beginPath();
    ctx.moveTo(p, 34);
    ctx.lineTo(p, 478);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(34, p);
    ctx.lineTo(478, p);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(79,57,43,0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, 452, 452);
}
const shojiTexture = makeTexture(shojiCanvas, { repeat: [1, 1] });

const norenCanvas = makeCanvas(256, 256);
{
  const ctx = norenCanvas.getContext('2d');
  ctx.fillStyle = '#4f6572';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(6102);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(237,224,204,${0.02 + rand() * 0.04})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1, 1);
  }
  ctx.strokeStyle = 'rgba(235,225,207,0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 106, 42, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 106, 28, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(236,224,204,0.86)';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * TAU / 5;
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(a) * 15, 106 + Math.sin(a) * 15, 6, 10, a, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(235,225,207,0.66)';
  ctx.font = '14px serif';
  ctx.textAlign = 'center';
  ctx.fillText('春 水', 128, 195);
}
const norenTexture = makeTexture(norenCanvas, { repeat: [1, 1] });

const signCanvas = makeCanvas(192, 512);
{
  const ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#5b4435';
  ctx.fillRect(0, 0, 192, 512);
  const rand = mulberry32(7011);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(150,114,81,0.14)' : 'rgba(42,28,20,0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, rand() * 512);
    ctx.bezierCurveTo(60, rand() * 512, 120, rand() * 512, 192, rand() * 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(36,25,20,0.5)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 176, 496);
  ctx.fillStyle = '#e7d9c3';
  ctx.textAlign = 'center';
  ctx.font = '500 58px "Yu Mincho", "Hiragino Mincho ProN", serif';
  const chars = ['花', '見', '茶', '屋'];
  chars.forEach((ch, i) => ctx.fillText(ch, 96, 100 + i * 92));
  ctx.font = '16px serif';
  ctx.fillStyle = 'rgba(226,211,188,0.72)';
  ctx.fillText('SAKURA TEA', 96, 470);
}
const signTexture = makeTexture(signCanvas, { repeat: [1, 1] });

const noteTexture = (() => {
  const c = makeCanvas(256, 384);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1e3cc';
  ctx.fillRect(0, 0, 256, 384);
  const rand = mulberry32(4142);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = `rgba(150,120,92,${0.02 + rand() * 0.06})`;
    ctx.fillRect(rand() * 256, rand() * 384, 1, 1 + rand() * 2);
  }
  ctx.strokeStyle = 'rgba(121,90,73,0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 356);
  ctx.fillStyle = 'rgba(82,63,54,0.82)';
  ctx.textAlign = 'center';
  ctx.font = '34px "Yu Mincho", "Hiragino Mincho ProN", serif';
  ['春', 'の', '便', 'り'].forEach((ch, i) => ctx.fillText(ch, 128, 80 + i * 57));
  ctx.strokeStyle = 'rgba(164,69,80,0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 324, 20, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(164,69,80,0.9)';
  ctx.font = '18px serif';
  ctx.fillText('桜', 128, 331);
  ctx.strokeStyle = 'rgba(158,61,73,0.56)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 2);
  ctx.lineTo(128, 24);
  ctx.stroke();
  return makeTexture(c, { repeat: [1, 1] });
})();

const stripCanvas = makeCanvas(64, 256);
{
  const ctx = stripCanvas.getContext('2d');
  ctx.fillStyle = '#f4e8d3';
  ctx.fillRect(0, 0, 64, 256);
  ctx.strokeStyle = 'rgba(111,92,78,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(4, 4, 56, 248);
  ctx.fillStyle = 'rgba(89,74,65,0.54)';
  ctx.textAlign = 'center';
  ctx.font = '18px "Yu Mincho", serif';
  ['春', '風'].forEach((ch, i) => ctx.fillText(ch, 32, 86 + i * 44));
  ctx.strokeStyle = 'rgba(154,75,83,0.54)';
  ctx.beginPath();
  ctx.arc(32, 202, 10, 0, TAU);
  ctx.stroke();
}
const stripTexture = makeTexture(stripCanvas, { repeat: [1, 1] });

const glowCanvas = makeCanvas(128, 128);
{
  const ctx = glowCanvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,248,226,1)');
  g.addColorStop(0.12, 'rgba(255,236,196,0.88)');
  g.addColorStop(0.36, 'rgba(255,211,146,0.28)');
  g.addColorStop(1, 'rgba(255,200,130,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
}
const glowTexture = makeTexture(glowCanvas, { wrap: THREE.ClampToEdgeWrapping });

const moonCanvas = makeCanvas(256, 256);
{
  const ctx = moonCanvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 112);
  g.addColorStop(0, 'rgba(255,249,229,1)');
  g.addColorStop(0.35, 'rgba(250,239,216,0.98)');
  g.addColorStop(0.5, 'rgba(236,227,208,0.34)');
  g.addColorStop(0.72, 'rgba(214,214,202,0.10)');
  g.addColorStop(1, 'rgba(200,205,201,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(7742);
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = `rgba(197,186,161,${0.03 + rand() * 0.06})`;
    ctx.beginPath();
    ctx.arc(70 + rand() * 120, 70 + rand() * 120, 2 + rand() * 13, 0, TAU);
    ctx.fill();
  }
}
const moonTexture = makeTexture(moonCanvas, { wrap: THREE.ClampToEdgeWrapping });

function makeSilhouetteTexture(seed) {
  const c = makeCanvas(1024, 320);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  ctx.clearRect(0, 0, 1024, 320);
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(5px)';
  for (let i = 0; i < 34; i++) {
    const x = 60 + rand() * 904;
    const y = 74 + rand() * 96;
    const rx = 40 + rand() * 100;
    const ry = 25 + rand() * 55;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, `rgba(255,255,255,${0.2 + rand() * 0.2})`);
    g.addColorStop(0.65, `rgba(255,255,255,${0.1 + rand() * 0.1})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const x = 100 + rand() * 820;
    ctx.strokeStyle = `rgba(255,255,255,${0.24 + rand() * 0.16})`;
    ctx.lineWidth = 3 + rand() * 7;
    ctx.beginPath();
    ctx.moveTo(x, 300);
    ctx.bezierCurveTo(x + 35, 210, x - 45, 150, x + (rand() - 0.5) * 130, 70 + rand() * 60);
    ctx.stroke();
    for (let k = 0; k < 5; k++) {
      ctx.lineWidth = 1.5 + rand() * 2;
      ctx.beginPath();
      const y = 100 + rand() * 110;
      ctx.moveTo(x + (rand() - 0.5) * 40, y);
      ctx.lineTo(x + (rand() - 0.5) * 160, y - 15 - rand() * 55);
      ctx.stroke();
    }
  }
  ctx.filter = 'none';
  return makeTexture(c, { wrap: THREE.ClampToEdgeWrapping });
}

function makeGauzeTexture(seed) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(seed);
  ctx.clearRect(0, 0, 512, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(255,249,240,0.11)');
  g.addColorStop(0.3, 'rgba(255,248,237,0.38)');
  g.addColorStop(0.8, 'rgba(248,235,221,0.28)');
  g.addColorStop(1, 'rgba(248,235,221,0.04)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.015 + rand() * 0.025})`;
    ctx.fillRect(rand() * 512, rand() * 512, 1, 2 + rand() * 5);
  }
  for (let i = 0; i < 25; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.025 + rand() * 0.035})`;
    ctx.beginPath();
    const x = rand() * 512;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 30, 512);
    ctx.stroke();
  }
  const fade = ctx.createLinearGradient(0, 0, 512, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.12, 'rgba(0,0,0,0)');
  fade.addColorStop(0.88, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 512, 512);
  return makeTexture(c, { wrap: THREE.ClampToEdgeWrapping });
}

const silhouetteTextures = [
  makeSilhouetteTexture(113),
  makeSilhouetteTexture(287),
  makeSilhouetteTexture(449),
];
const gauzeTexture = makeGauzeTexture(931);

/* ------------------------------------------------------------------ *
 *  theme palettes
 * ------------------------------------------------------------------ */

const COLOR_KEYS = new Set([
  'fog', 'skyTop', 'skyMid', 'skyBottom', 'glow', 'waterDeep', 'waterShallow',
  'waterSky', 'waterDark', 'waterShore', 'waterGlint', 'dirColor', 'hemiSky',
  'hemiGround', 'silhouette', 'gauze', 'pointShopColor', 'pointTreeColor',
  'pointStringColor', 'pointBridgeColor', 'sunSpriteColor', 'moonSpriteColor',
]);

const THEME_DEFS = {
  day: {
    fog: 0xf1e5d7, fogDensity: 0.0106,
    skyTop: 0xd5e4e5, skyMid: 0xf5ecdf, skyBottom: 0xf2d7c4,
    glow: 0xffd9a7, glowStrength: 0.42,
    dirColor: 0xfff2d8, dirIntensity: 2.0, dirX: -29, dirY: 34, dirZ: 16,
    hemiSky: 0xe6f1ef, hemiGround: 0xcab6a2, hemiIntensity: 0.84,
    ambIntensity: 0.18,
    waterDeep: 0x2c5a5b, waterShallow: 0x7ba294, waterSky: 0xb7d2c8,
    waterDark: 0x38463d, waterShore: 0x8a8a62, waterGlint: 0xfff3d0,
    exposure: 1.02, night: 0.02,
    lantern: 1.1, windowGlow: 0.65, glowOpacity: 0.26, starOpacity: 0,
    moonOpacity: 0, sunOpacity: 0.36, sunSpriteColor: 0xffdfae,
    moonSpriteColor: 0xf8ecd4,
    silhouette: 0xdfc2c3, gauze: 0xf8ecdf,
    pointShopColor: 0xffd59a, pointShopI: 0.7,
    pointTreeColor: 0xffe0dc, pointTreeI: 0.12,
    pointStringColor: 0xffce8d, pointStringI: 0.32,
    pointBridgeColor: 0xffd7a0, pointBridgeI: 0.16,
  },
  dusk: {
    fog: 0xe7bcae, fogDensity: 0.0122,
    skyTop: 0xa392ae, skyMid: 0xedc1b3, skyBottom: 0xf3bca3,
    glow: 0xffb77d, glowStrength: 0.8,
    dirColor: 0xffb98b, dirIntensity: 1.45, dirX: -25, dirY: 9, dirZ: -10,
    hemiSky: 0xf2c7bc, hemiGround: 0x6b5053, hemiIntensity: 0.5,
    ambIntensity: 0.16,
    waterDeep: 0x3f5564, waterShallow: 0x9a7a76, waterSky: 0xf0b7a2,
    waterDark: 0x4b3f47, waterShore: 0x7d6757, waterGlint: 0xffbe8a,
    exposure: 1.02, night: 0.2,
    lantern: 2.3, windowGlow: 1.55, glowOpacity: 0.55, starOpacity: 0.05,
    moonOpacity: 0.08, sunOpacity: 0.64, sunSpriteColor: 0xffc089,
    moonSpriteColor: 0xf9e7ca,
    silhouette: 0xb48994, gauze: 0xf0d4c6,
    pointShopColor: 0xffbb7e, pointShopI: 4.8,
    pointTreeColor: 0xffc3b9, pointTreeI: 3.2,
    pointStringColor: 0xffb775, pointStringI: 2.6,
    pointBridgeColor: 0xffc583, pointBridgeI: 1.6,
  },
  night: {
    fog: 0x172339, fogDensity: 0.0148,
    skyTop: 0x071024, skyMid: 0x14233d, skyBottom: 0x2b3a50,
    glow: 0xa7bad7, glowStrength: 0.5,
    dirColor: 0xa8bce5, dirIntensity: 0.58, dirX: 28, dirY: 26, dirZ: -8,
    hemiSky: 0x2b426a, hemiGround: 0x111722, hemiIntensity: 0.5,
    ambIntensity: 0.16,
    waterDeep: 0x071a26, waterShallow: 0x18323c, waterSky: 0x2b4359,
    waterDark: 0x08131c, waterShore: 0x263b39, waterGlint: 0xffe1a2,
    exposure: 0.94, night: 1,
    lantern: 3.8, windowGlow: 2.2, glowOpacity: 0.92, starOpacity: 1,
    moonOpacity: 1, sunOpacity: 0, sunSpriteColor: 0xffd9a3,
    moonSpriteColor: 0xf8edd8,
    silhouette: 0x1c2739, gauze: 0x223148,
    pointShopColor: 0xffb86e, pointShopI: 12,
    pointTreeColor: 0xffb3c8, pointTreeI: 8,
    pointStringColor: 0xffab62, pointStringI: 6.5,
    pointBridgeColor: 0xffb066, pointBridgeI: 4.5,
  },
};

function materializeTheme(def) {
  const out = {};
  for (const [key, value] of Object.entries(def)) {
    out[key] = COLOR_KEYS.has(key) ? new THREE.Color(value) : value;
  }
  return out;
}

const theme = {
  current: materializeTheme(THEME_DEFS.day),
  from: materializeTheme(THEME_DEFS.day),
  target: materializeTheme(THEME_DEFS.day),
  startAt: 0,
  duration: 1.5,
  name: 'day',
};

function setTheme(name) {
  if (!THEME_DEFS[name]) return;
  theme.name = name;
  theme.from = materializeTheme(theme.current);
  theme.target = materializeTheme(THEME_DEFS[name]);
  theme.startAt = performance.now();
  document.body.dataset.theme = name;
  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeBtn === name);
  });
}

function updateTheme() {
  const c = theme.current;
  const from = theme.from;
  const to = theme.target;
  const k = clamp((performance.now() - theme.startAt) / (theme.duration * 1000), 0, 1);
  const alpha = k * k * (3 - 2 * k);
  for (const key of Object.keys(to)) {
    if (COLOR_KEYS.has(key)) c[key].copy(from[key]).lerp(to[key], alpha);
    else c[key] = lerp(from[key], to[key], alpha);
  }
  applyTheme(c);
}

/* ------------------------------------------------------------------ *
 *  sky, stars, moon, distant paper scenery
 * ------------------------------------------------------------------ */

const skyUniforms = {
  uTop: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uBottom: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uGlowDir: { value: new THREE.Vector3(-0.42, 0.24, -0.87).normalize() },
  uGlowStrength: { value: 0.4 },
  uTime: { value: 0 },
  uGrain: { value: 0.022 },
};

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(230, 40, 24),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      uniform vec3 uGlowDir;
      uniform float uGlowStrength;
      uniform float uTime;
      uniform float uGrain;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uMid, smoothstep(0.34, 0.62, h));
        col = mix(col, uTop, smoothstep(0.60, 0.96, h));

        float glow = pow(max(dot(d, normalize(uGlowDir)), 0.0), 9.0);
        col += uGlow * glow * uGlowStrength;

        float band = sin(h * 17.0 + sin(d.x * 4.0 + d.z * 3.0) * 0.8 + uTime * 0.004) * 0.5 + 0.5;
        col += uMid * band * 0.015;

        float grain = hash(gl_FragCoord.xy * 0.47 + floor(uTime * 0.05));
        col += (grain - 0.5) * uGrain;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
sky.position.set(0, 8, -18);
sky.frustumCulled = false;
sky.renderOrder = -1000;
scene.add(sky);

const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture,
  color: 0xffdfae,
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
  depthTest: true,
  fog: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
}));
sunSprite.position.set(-62, 25, -138);
sunSprite.scale.set(52, 52, 1);
sunSprite.renderOrder = -900;
scene.add(sunSprite);

const moonGroup = new THREE.Group();
moonGroup.position.set(6, 30, -155);
{
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: moonTexture,
    color: 0xf8edd8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  }));
  moon.scale.set(16, 16, 1);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xc5d1e8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  halo.scale.set(42, 42, 1);
  halo.position.z = -2;
  moonGroup.add(halo, moon);
  moonGroup.userData.moon = moon;
  moonGroup.userData.halo = halo;
}
moonGroup.renderOrder = -900;
scene.add(moonGroup);

const stars = (() => {
  const rand = mulberry32(30113);
  const count = isSmall ? 170 : 300;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const theta = rand() * TAU;
    const elev = (4 + rand() * 18) * (Math.PI / 180);
    const r = 190 + rand() * 24;
    positions[i * 3] = Math.cos(theta) * Math.cos(elev) * r;
    positions[i * 3 + 1] = Math.sin(elev) * r + 6;
    positions[i * 3 + 2] = Math.sin(theta) * Math.cos(elev) * r - 20;
    color.setHSL(0.55 + rand() * 0.12, 0.18 + rand() * 0.25, 0.8 + rand() * 0.18);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: isSmall ? 2.4 : 3,
    sizeAttenuation: false,
    map: glowTexture,
    transparent: true,
    opacity: 0,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    alphaTest: 0.05,
    toneMapped: false,
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = -890;
  scene.add(points);
  return points;
})();

const starSprites = [];
{
  const rand = mulberry32(8129);
  for (let i = 0; i < 22; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: new THREE.Color().setHSL(0.57 + rand() * 0.08, 0.16 + rand() * 0.2, 0.82 + rand() * 0.16),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const star = new THREE.Sprite(mat);
    star.position.set((rand() - 0.5) * 124, 20 + rand() * 38, -148 - rand() * 42);
    star.scale.setScalar(0.62 + rand() * 0.92);
    star.userData.phase = rand() * TAU;
    star.userData.opacityBase = 0.5 + rand() * 0.42;
    star.renderOrder = -889;
    scene.add(star);
    starSprites.push(star);
  }
}

const silhouetteMaterials = [];
const silhouettes = [];
[
  { z: -72, x: -11, y: 9.2, w: 72, h: 22, tint: 1, opacity: 0.6, texture: 0 },
  { z: -84, x: 18, y: 10.4, w: 88, h: 25, tint: 2, opacity: 0.5, texture: 1 },
  { z: -96, x: -20, y: 11.5, w: 104, h: 28, tint: 3, opacity: 0.42, texture: 2 },
].forEach((layer) => {
  const mat = new THREE.MeshBasicMaterial({
    map: silhouetteTextures[layer.texture],
    color: 0xdfc2c3,
    transparent: true,
    opacity: layer.opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(layer.w, layer.h), mat);
  mesh.position.set(layer.x, layer.y, layer.z);
  mesh.renderOrder = -800 + layer.tint;
  mesh.userData.baseOpacity = layer.opacity;
  scene.add(mesh);
  silhouetteMaterials.push(mat);
  silhouettes.push(mesh);
});

const gauzeMaterials = [];
const gauzePanels = [];
[
  { x: -17, z: -50, y: 8.4, w: 12, h: 16, ry: 0.2, texture: gauzeTexture, sway: 0.02 },
  { x: 19, z: -58, y: 9.2, w: 15, h: 18, ry: -0.16, texture: gauzeTexture, sway: 0.017 },
].forEach((panel, index) => {
  const mat = new THREE.MeshBasicMaterial({
    map: panel.texture,
    color: 0xf8ecdf,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(panel.w, panel.h, 12, 24), mat);
  mesh.position.set(panel.x, panel.y, panel.z);
  mesh.rotation.y = panel.ry;
  mesh.renderOrder = -600 + index;
  mesh.userData.phase = index * 1.7;
  mesh.userData.sway = panel.sway;
  mesh.userData.baseRy = panel.ry;
  mesh.userData.baseX = panel.x;
  scene.add(mesh);
  gauzeMaterials.push(mat);
  gauzePanels.push(mesh);
});

/* ------------------------------------------------------------------ *
 *  lights
 * ------------------------------------------------------------------ */

const hemiLight = new THREE.HemisphereLight(0xe6f1ef, 0xcab6a2, 0.92);
scene.add(hemiLight);

const ambientLight = new THREE.AmbientLight(0xfff1e3, 0.2);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfff2d8, 2.35);
dirLight.position.set(-29, 34, 16);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(isSmall ? 1024 : 2048, isSmall ? 1024 : 2048);
dirLight.shadow.camera.left = -34;
dirLight.shadow.camera.right = 34;
dirLight.shadow.camera.top = 34;
dirLight.shadow.camera.bottom = -22;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 105;
dirLight.shadow.bias = -0.0006;
dirLight.shadow.normalBias = 0.035;
dirLight.target.position.set(0, 0, -18);
scene.add(dirLight, dirLight.target);

const shopLight = new THREE.PointLight(0xffd59a, 0.7, 14, 2);
shopLight.position.set(-9.2, 2.6, 2.8);
scene.add(shopLight);

const treeLightLeft = new THREE.PointLight(0xffe0dc, 0.12, 20, 2);
treeLightLeft.position.set(-6.2, 6.2, -8);
scene.add(treeLightLeft);

const treeLightRight = new THREE.PointLight(0xffe0dc, 0.12, 20, 2);
treeLightRight.position.set(6.6, 6.4, -16);
scene.add(treeLightRight);

const stringLightLeft = new THREE.PointLight(0xffce8d, 0.32, 12, 2);
stringLightLeft.position.set(-7.2, 3.25, 8.5);
scene.add(stringLightLeft);

const bridgeLight = new THREE.PointLight(0xffd7a0, 0.16, 13, 2);
bridgeLight.position.set(-0.5, 2.8, -31);
scene.add(bridgeLight);

const waterLightAnchors = [
  { position: new THREE.Vector3(-7.2, 3.25, 8.5), color: new THREE.Color(0xffc985) },
  { position: new THREE.Vector3(-9.2, 2.6, 2.8), color: new THREE.Color(0xffc178) },
  { position: new THREE.Vector3(-0.5, 2.8, -31), color: new THREE.Color(0xffc78b) },
  { position: new THREE.Vector3(8.8, 2.0, 7.2), color: new THREE.Color(0xffd6a1) },
  { position: new THREE.Vector3(7.2, 4.8, -16), color: new THREE.Color(0xf6b9c9) },
  { position: new THREE.Vector3(-5.2, 4.8, -5.5), color: new THREE.Color(0xf4b9c4) },
];

/* ------------------------------------------------------------------ *
 *  river math
 * ------------------------------------------------------------------ */

function riverCenter(z) {
  return Math.sin((z + 20) * 0.035) * 2.0 + Math.sin(z * 0.11) * 0.3;
}

function riverHalfWidth(z) {
  const t = clamp((z + 60) / 80, 0, 1);
  return 3.3 + 5.9 * t + Math.sin(z * 0.07) * 0.35;
}

function groundOffsetY(offset) {
  const points = [
    [0, 0.055], [0.3, 0.15], [0.9, 0.23], [1.9, 0.33],
    [3.6, 0.42], [6.8, 0.49], [13, 0.54], [28, 0.58], [58, 0.6],
  ];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (offset <= b[0]) {
      const t = (offset - a[0]) / (b[0] - a[0]);
      return lerp(a[1], b[1], clamp(t, 0, 1));
    }
  }
  return 0.6;
}

function bankSurface(x, z) {
  const center = riverCenter(z);
  const half = riverHalfWidth(z);
  const side = x < center ? -1 : 1;
  const offset = Math.max(0.3, Math.abs(x - center) - half);
  return groundOffsetY(offset);
}

/* ------------------------------------------------------------------ *
 *  banks
 * ------------------------------------------------------------------ */

const bankMaterials = [];
const bankMeshes = [];

function buildBank(side) {
  const zStart = 30;
  const zEnd = -112;
  const dz = 1.4;
  const zRows = Math.floor((zStart - zEnd) / dz) + 1;
  const profile = [
    [0.02, 0.05, 0], [0.28, 0.15, 1], [0.88, 0.23, 2], [1.9, 0.33, 3],
    [3.6, 0.42, 4], [6.8, 0.49, 5], [13, 0.54, 6], [28, 0.58, 7], [58, 0.6, 8],
  ];
  const cols = profile.length;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const cWet = new THREE.Color(0x625f53);
  const cEarth = new THREE.Color(0x897966);
  const cMoss = new THREE.Color(0x6e7e60);
  const cMossLight = new THREE.Color(0x879071);
  const cGrass = new THREE.Color(0x798569);
  const tmp = new THREE.Color();

  for (let i = 0; i < zRows; i++) {
    const z = zStart - i * dz;
    const center = riverCenter(z);
    const half = riverHalfWidth(z) + Math.sin(z * 0.73) * 0.1 + Math.sin(z * 1.9 + 1.4) * 0.055;
    const edge = center + side * half;
    for (let j = 0; j < cols; j++) {
      const [offset, baseY, band] = profile[j];
      const x = edge + side * offset;
      const n = hash21(Math.floor(x * 2.1), Math.floor(z * 2.1));
      const y = baseY + (n - 0.5) * 0.035 + Math.sin(z * 0.26 + offset * 0.3) * 0.012;
      positions.push(x, y, z);
      uvs.push(x * 0.17, z * 0.17);

      const patch = hash21(Math.floor(x * 0.45) + 3.7, Math.floor(z * 0.5) - 2.1);
      const patch2 = hash21(Math.floor(x * 1.4) - 8.1, Math.floor(z * 1.2) + 9.3);
      if (band <= 1) {
        tmp.copy(cWet).lerp(cEarth, patch * 0.55);
      } else if (band <= 3) {
        tmp.copy(cEarth).lerp(cMoss, 0.4 + patch * 0.6);
      } else if (band <= 5) {
        tmp.copy(cMoss).lerp(cMossLight, patch * 0.7);
      } else {
        tmp.copy(cGrass).lerp(cMossLight, patch * 0.45);
      }
      tmp.multiplyScalar(0.83 + patch2 * 0.26);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let i = 0; i < zRows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = i * cols + j + 1;
      const c = (i + 1) * cols + j + 1;
      const d = (i + 1) * cols + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: groundTexture,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    color: 0xffffff,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);
  bankMaterials.push(mat);
  bankMeshes.push(mesh);
  return mesh;
}

buildBank(-1);
buildBank(1);

/* ------------------------------------------------------------------ *
 *  water
 * ------------------------------------------------------------------ */

const waterUniforms = {
  uTime: { value: 0 },
  uDeep: { value: new THREE.Color() },
  uShallow: { value: new THREE.Color() },
  uSky: { value: new THREE.Color() },
  uDark: { value: new THREE.Color() },
  uShore: { value: new THREE.Color() },
  uGlint: { value: new THREE.Color() },
  uFogColor: { value: new THREE.Color() },
  uFogDensity: { value: 0.0106 },
  uNight: { value: 0.02 },
  uLightPos: { value: waterLightAnchors.map((l) => l.position.clone()) },
  uLightColor: { value: waterLightAnchors.map((l) => l.color.clone()) },
  uGlowDir: { value: new THREE.Vector3(-0.42, 0.24, -0.87).normalize() },
  uGlowColor: { value: new THREE.Color(0xffd9a7) },
};

const waterGeo = new THREE.PlaneGeometry(120, 200, 120, 160);
waterGeo.rotateX(-Math.PI / 2);
const water = new THREE.Mesh(
  waterGeo,
  new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    toneMapped: true,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float wave = sin(wp.x * 0.54 + uTime * 0.8) * 0.018
                   + sin(wp.z * 0.83 - uTime * 1.15 + wp.x * 0.23) * 0.012
                   + sin(wp.x * 1.5 + wp.z * 1.1 + uTime * 1.8) * 0.005;
        wp.y += wave;
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform vec3 uDark;
      uniform vec3 uShore;
      uniform vec3 uGlint;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNight;
      uniform vec3 uLightPos[6];
      uniform vec3 uLightColor[6];
      uniform vec3 uGlowDir;
      uniform vec3 uGlowColor;
      varying vec3 vWorld;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;
        vec3 V = normalize(cameraPosition - vWorld);

        float nx = cos(p.x * 1.45 + t * 1.2 + sin(p.y * 0.9)) * 0.085
                 + cos(p.x * 3.1 - p.y * 1.4 + t * 1.7) * 0.026
                 + (noise(p * 2.1 + t * 0.16) - 0.5) * 0.075;
        float nz = cos(p.y * 1.72 - t * 0.92 + sin(p.x * 0.72)) * 0.075
                 + cos(p.y * 4.2 + p.x * 0.64 - t * 1.25) * 0.021
                 + (noise(p * 1.6 - t * 0.11 + 2.0) - 0.5) * 0.065;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        vec3 R = reflect(-V, N);
        float skyUp = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 skyRef = mix(uSky * 0.72, uSky * 1.03, smoothstep(0.15, 0.8, skyUp));
        float sunGlow = pow(max(dot(R, normalize(uGlowDir)), 0.0), 22.0);
        skyRef += uGlowColor * sunGlow * 0.16;

        float center = sin((vWorld.z + 20.0) * 0.035) * 2.0 + sin(vWorld.z * 0.11) * 0.3;
        float halfW = 3.3 + 5.9 * clamp((vWorld.z + 60.0) / 80.0, 0.0, 1.0) + sin(vWorld.z * 0.07) * 0.35;
        float shoreDist = max(0.0, halfW - abs(p.x - center));
        float shore = exp(-shoreDist * 0.58);
        float rippleLine = sin(vWorld.z * 2.35 + noise(vec2(vWorld.z * 1.4, p.x * 0.55)) * 3.1 + t * 0.5) * 0.5 + 0.5;
        vec3 treeRef = uDark * (0.58 + rippleLine * 0.38) + uShore * 0.11;
        vec3 refl = mix(skyRef, treeRef, shore * 0.7);

        float bridgeBand = smoothstep(4.8, 0.0, abs(vWorld.z + 32.5)) * smoothstep(8.0, 6.2, abs(p.x - center));
        refl = mix(refl, uDark * 0.66, bridgeBand * 0.5);

        float nearBank = exp(-shoreDist * 0.34);
        float broadTree = exp(-shoreDist * 0.2);
        float broken = smoothstep(0.38, 0.72, noise(vec2(p.x * 1.75 + 8.0, p.y * 0.24 - t * 0.06)));
        refl = mix(refl, uDark * (0.72 + rippleLine * 0.34), broadTree * 0.34);
        refl = mix(refl, uDark * (0.72 + rippleLine * 0.34), broken * nearBank * 0.58);
        refl = mix(refl, vec3(0.86, 0.62, 0.68), (1.0 - broken) * nearBank * 0.3);
        float bloomRef = smoothstep(0.42, 0.86, noise(vec2(p.x * 0.74 + 3.0, p.y * 0.17 + t * 0.03)));
        refl = mix(refl, vec3(0.58, 0.25, 0.31), bloomRef * nearBank * 0.3);

        vec3 base = mix(uDeep, uShallow, clamp(shore * 0.8 + 0.12, 0.0, 1.0));
        float reflWeight = 0.18 + fres * 0.36 + shore * 0.34;
        vec3 col = mix(base, refl, reflWeight);

        for (int i = 0; i < 6; i++) {
          vec2 d = p - uLightPos[i].xz;
          float streak = exp(-abs(d.x) * 2.5 - abs(d.y) * 0.15);
          float shimmer = 0.6 + 0.4 * sin(t * 2.6 + uLightPos[i].x * 2.2 + p.y * 1.4);
          col += uLightColor[i] * streak * shimmer * (0.05 + uNight * 0.18);
        }

        float rippleGlint = smoothstep(0.72, 1.0, sin(p.y * 2.7 + sin(p.x * 1.3 + t * 0.7) * 1.8 + t * 1.15) * 0.5 + 0.5);
        col += uGlint * rippleGlint * (0.04 - uNight * 0.018);
        float sparkle = smoothstep(0.955, 1.0, sin(p.x * 7.0 + t * 1.7) * sin(p.y * 5.4 - t * 1.3) * 0.5 + 0.5);
        col += uGlint * sparkle * (0.15 - uNight * 0.045);

        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dot(vWorld - cameraPosition, vWorld - cameraPosition));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
water.position.set(0, 0, -32);
water.renderOrder = 1;
scene.add(water);

/* ------------------------------------------------------------------ *
 *  apply theme
 * ------------------------------------------------------------------ */

function applyTheme(c) {
  scene.fog.color.copy(c.fog);
  scene.fog.density = c.fogDensity;
  renderer.toneMappingExposure = c.exposure;

  skyUniforms.uTop.value.copy(c.skyTop);
  skyUniforms.uMid.value.copy(c.skyMid);
  skyUniforms.uBottom.value.copy(c.skyBottom);
  skyUniforms.uGlow.value.copy(c.glow);
  skyUniforms.uGlowStrength.value = c.glowStrength;

  waterUniforms.uDeep.value.copy(c.waterDeep);
  waterUniforms.uShallow.value.copy(c.waterShallow);
  waterUniforms.uSky.value.copy(c.waterSky);
  waterUniforms.uDark.value.copy(c.waterDark);
  waterUniforms.uShore.value.copy(c.waterShore);
  waterUniforms.uGlint.value.copy(c.waterGlint);
  waterUniforms.uFogColor.value.copy(c.fog);
  waterUniforms.uFogDensity.value = c.fogDensity;
  waterUniforms.uNight.value = c.night;
  waterUniforms.uGlowColor.value.copy(c.glow);

  dirLight.color.copy(c.dirColor);
  dirLight.intensity = c.dirIntensity;
  dirLight.position.set(c.dirX, c.dirY, c.dirZ);
  hemiLight.color.copy(c.hemiSky);
  hemiLight.groundColor.copy(c.hemiGround);
  hemiLight.intensity = c.hemiIntensity;
  ambientLight.intensity = c.ambIntensity;

  shopLight.color.copy(c.pointShopColor);
  shopLight.intensity = c.pointShopI;
  treeLightLeft.color.copy(c.pointTreeColor);
  treeLightLeft.intensity = c.pointTreeI;
  treeLightRight.color.copy(c.pointTreeColor);
  treeLightRight.intensity = c.pointTreeI;
  stringLightLeft.color.copy(c.pointStringColor);
  stringLightLeft.intensity = c.pointStringI;
  bridgeLight.color.copy(c.pointBridgeColor);
  bridgeLight.intensity = c.pointBridgeI;

  sunSprite.material.color.copy(c.sunSpriteColor);
  sunSprite.material.opacity = c.sunOpacity;
  moonGroup.userData.moon.material.color.copy(c.moonSpriteColor);
  moonGroup.userData.moon.material.opacity = c.moonOpacity;
  moonGroup.userData.halo.material.opacity = c.moonOpacity * 0.34;
  stars.material.opacity = c.starOpacity;

  for (const mat of silhouetteMaterials) {
    mat.color.copy(c.silhouette);
  }
  for (const mat of gauzeMaterials) {
    mat.color.copy(c.gauze);
  }
  if (paperLanternMaterial) {
    paperLanternMaterial.emissiveIntensity = c.lantern;
  }
  if (glowPointsMaterial) glowPointsMaterial.opacity = c.glowOpacity;
  if (windowMaterial) windowMaterial.emissiveIntensity = c.windowGlow;
}

// These are populated during scene construction below.
let paperLanternMaterial = null;
let glowPointsMaterial = null;
let windowMaterial = null;

applyTheme(theme.current);

/* ------------------------------------------------------------------ *
 *  shoreline details
 * ------------------------------------------------------------------ */

const stoneGeometry = new THREE.DodecahedronGeometry(1, 0);
const stoneMaterial = new THREE.MeshStandardMaterial({
  map: stoneTexture,
  color: 0xaaa79c,
  roughness: 0.92,
  metalness: 0.01,
});
const stoneCount = isSmall ? 150 : 260;
const stones = new THREE.InstancedMesh(stoneGeometry, stoneMaterial, stoneCount);
stones.castShadow = true;
stones.receiveShadow = true;
{
  const rand = mulberry32(71003);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < stoneCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 27 - rand() * 118;
    const center = riverCenter(z);
    const half = riverHalfWidth(z) + Math.sin(z * 1.9) * 0.07;
    const offset = rand() * 1.35 - 0.28;
    const x = center + side * (half + offset);
    const baseY = groundOffsetY(Math.max(0.01, offset + 0.15));
    const scale = 0.11 + Math.pow(rand(), 2.2) * 0.45;
    dummy.position.set(x, baseY + scale * 0.18, z + (rand() - 0.5) * 0.5);
    dummy.rotation.set(rand() * TAU, rand() * TAU, rand() * TAU);
    dummy.scale.set(scale * (0.8 + rand() * 0.7), scale * (0.42 + rand() * 0.35), scale * (0.8 + rand() * 0.65));
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.1 + rand() * 0.04, 0.04 + rand() * 0.08, 0.52 + rand() * 0.18);
    stones.setColorAt(i, color);
  }
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
}
scene.add(stones);

function makeGrassGeometry() {
  const rand = mulberry32(55021);
  const positions = [];
  const indices = [];
  const blades = 7;
  let vi = 0;
  for (let i = 0; i < blades; i++) {
    const a = rand() * TAU;
    const bx = (rand() - 0.5) * 0.16;
    const bz = (rand() - 0.5) * 0.16;
    const h = 0.26 + rand() * 0.34;
    const w = 0.026 + rand() * 0.025;
    const bendX = Math.cos(a) * h * (0.22 + rand() * 0.25);
    const bendZ = Math.sin(a) * h * (0.22 + rand() * 0.25);
    const rx = Math.cos(a + Math.PI / 2) * w;
    const rz = Math.sin(a + Math.PI / 2) * w;
    positions.push(
      bx - rx, 0, bz - rz,
      bx + rx, 0, bz + rz,
      bx + bendX * 0.45 - rx * 0.4, h * 0.52, bz + bendZ * 0.45 - rz * 0.4,
      bx + bendX * 0.45 + rx * 0.4, h * 0.52, bz + bendZ * 0.45 + rz * 0.4,
      bx + bendX, h, bz + bendZ
    );
    indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2, vi + 2, vi + 3, vi + 4);
    vi += 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const grassGeometry = makeGrassGeometry();
const grassMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 1,
  metalness: 0,
  side: THREE.DoubleSide,
});
const grassCount = isSmall ? 170 : 340;
const grass = new THREE.InstancedMesh(grassGeometry, grassMaterial, grassCount);
grass.castShadow = false;
grass.receiveShadow = true;
{
  const rand = mulberry32(88231);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 28 - rand() * 116;
    const center = riverCenter(z);
    const offset = 0.45 + Math.pow(rand(), 1.35) * 7.2;
    const x = center + side * (riverHalfWidth(z) + offset);
    const y = groundOffsetY(offset) + 0.006;
    dummy.position.set(x, y, z);
    dummy.rotation.y = rand() * TAU;
    const s = 0.65 + rand() * 1.05;
    dummy.scale.set(s, s * (0.7 + rand() * 0.5), s);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.22 + rand() * 0.06, 0.16 + rand() * 0.16, 0.28 + rand() * 0.14);
    grass.setColorAt(i, color);
  }
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}
scene.add(grass);

/* ------------------------------------------------------------------ *
 *  petal geometry & materials
 * ------------------------------------------------------------------ */

function makePetalGeometry() {
  const w = 0.15;
  const h = 0.22;
  const positions = new Float32Array([
    -w * 0.5, -h * 0.5, 0.0,
    w * 0.5, -h * 0.5, 0.0,
    -w * 0.46, 0.02, 0.018,
    0.0, -h * 0.06, 0.03,
    w * 0.46, 0.02, 0.018,
    -w * 0.25, h * 0.5, 0.004,
    w * 0.25, h * 0.5, 0.004,
  ]);
  const uv = new Float32Array([
    0, 0, 1, 0, 0, 0.45, 0.5, 0.5, 1, 0.45, 0.3, 1, 0.7, 1,
  ]);
  const indices = [
    0, 1, 3, 0, 3, 2, 1, 4, 3, 2, 3, 5, 3, 4, 6, 3, 6, 5,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const petalGeometry = makePetalGeometry();
const petalMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.78,
  metalness: 0.0,
  side: THREE.DoubleSide,
  emissive: 0x2e171d,
  emissiveIntensity: 0.26,
});

const floatingPetalMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.88,
  metalness: 0.0,
  side: THREE.DoubleSide,
  emissive: 0xffc0c8,
  emissiveIntensity: 0.34,
  transparent: true,
  opacity: 0.96,
});

/* ------------------------------------------------------------------ *
 *  procedural cherry trees
 * ------------------------------------------------------------------ */

const treeSpecs = [
  { side: -1, z: 13.0, d: 1.25, h: 10.4, seed: 1101 },
  { side: -1, z: -6.2, d: 2.0, h: 10.9, seed: 1207 },
  { side: -1, z: -17.4, d: 1.5, h: 9.4, seed: 1319 },
  { side: -1, z: -27.0, d: 2.1, h: 10.8, seed: 1423 },
  { side: 1, z: 9.4, d: 1.2, h: 10.0, seed: 1523 },
  { side: 1, z: -3.2, d: 1.8, h: 10.4, seed: 1637 },
  { side: 1, z: -15.2, d: 1.5, h: 9.8, seed: 1741 },
  { side: 1, z: -26.4, d: 1.8, h: 10.9, seed: 1847 },
  { side: -1, z: -46.0, d: 1.4, h: 8.6, seed: 1951 },
  { side: -1, z: -62.0, d: 1.2, h: 7.4, seed: 2053 },
  { side: 1, z: -47.5, d: 1.5, h: 8.8, seed: 2159 },
  { side: 1, z: -65.0, d: 1.2, h: 7.5, seed: 2267 },
];

const trees = [];
const allTreeSegments = [];
const allTreeClusters = [];
const treeWindUniforms = {
  uTime: { value: 0 },
  uShake: { value: new Array(treeSpecs.length).fill(0) },
};

function flowerColor(rand) {
  const whiteish = rand() < 0.2;
  const hue = whiteish ? 0.08 + rand() * 0.035 : 0.948 + rand() * 0.032;
  const sat = whiteish ? 0.05 + rand() * 0.06 : 0.2 + rand() * 0.2;
  const light = whiteish ? 0.9 + rand() * 0.07 : 0.84 + rand() * 0.1;
  return new THREE.Color().setHSL(hue, sat, light);
}

function buildTree(spec, treeId) {
  const rand = mulberry32(spec.seed);
  const inward = -spec.side;
  const base = new THREE.Vector3(spec.x, spec.y, spec.z);
  const tree = {
    id: treeId,
    base,
    segments: [],
    anchors: [],
    noteCandidates: [],
    clusters: [],
    shake: 0,
  };
  const height = spec.h;
  const trunkSteps = isSmall ? 5 : 6;
  const trunkHeight = height * (0.33 + rand() * 0.032);
  const stepLen = trunkHeight / trunkSteps;
  let radius = 0.28 + rand() * 0.13;
  let p = base.clone();
  let dir = new THREE.Vector3(inward * 0.11 + (rand() - 0.5) * 0.1, 1, (rand() - 0.5) * 0.12).normalize();
  const midPoints = [];

  for (let s = 0; s < trunkSteps; s++) {
    dir.x += inward * 0.035 + (rand() - 0.5) * 0.036;
    dir.z += (rand() - 0.5) * 0.045;
    dir.y += (rand() - 0.5) * 0.022;
    dir.normalize();
    const a = p.clone();
    const b = p.clone().addScaledVector(dir, stepLen);
    tree.segments.push({ a, b, ra: radius, rb: radius * 0.94 });
    radius *= 0.94;
    p = b;
    midPoints.push(b.clone());
  }

  for (let i = 0; i < 4; i++) {
    const a = base.clone().add(new THREE.Vector3(0, 0.04, 0));
    const b = base.clone().add(new THREE.Vector3(
      (rand() - 0.5) * 1.25,
      0.28 + rand() * 0.24,
      (rand() - 0.5) * 1.25
    ));
    tree.segments.push({ a, b, ra: radius * 0.65, rb: radius * 0.22 });
  }

  function addAnchor(pos, size) {
    tree.anchors.push({ pos: pos.clone(), size });
  }

  function grow(start, branchDir, length, startRadius, depth) {
    const steps = depth === 1 ? 4 : 3;
    const segLen = length / steps;
    let current = start.clone();
    let d = branchDir.clone().normalize();
    let rr = startRadius;

    for (let s = 0; s < steps; s++) {
      const curl = (rand() - 0.5) * (depth === 1 ? 0.15 : 0.24);
      d.x += (rand() - 0.5) * 0.13 + inward * 0.018 + Math.sin(curl) * 0.07;
      d.z += (rand() - 0.5) * 0.15;
      d.y += depth >= 2 ? (rand() - 0.5) * 0.15 - 0.022 : (rand() - 0.5) * 0.09;
      const len = d.length();
      if (len < 0.001) d.set(inward, 0.2, 0);
      d.multiplyScalar(1 / d.length());
      const next = current.clone().addScaledVector(d, segLen);
      tree.segments.push({ a: current.clone(), b: next.clone(), ra: rr, rb: rr * 0.78 });
      if (depth >= 2 && s >= 1 && rand() < 0.45) {
        addAnchor(next, 0.55 + rand() * 0.35);
      }
      if (depth >= 2 && current.y > 3.2 && current.y < 5.3 && rand() < 0.028) {
        tree.noteCandidates.push(current.clone().add(new THREE.Vector3(0, -0.03, 0)));
      }
      current = next;
      rr *= 0.85;
    }

    if (depth < 3) {
      const heading = Math.atan2(d.z, d.x);
      const childCount = depth === 1 ? 3 : (rand() < 0.38 ? 3 : 2);
      for (let c = 0; c < childCount; c++) {
        const spread = depth === 1 ? 1.22 : 0.94;
        const angle = heading + (c - (childCount - 1) / 2) * spread + (rand() - 0.5) * 0.5;
        const up = depth === 1 ? 0.36 + rand() * 0.4 : 0.08 + rand() * 0.35;
        const nd = new THREE.Vector3(
          Math.cos(angle) * (0.72 + rand() * 0.36),
          up,
          Math.sin(angle) * (0.72 + rand() * 0.36)
        ).normalize();
        nd.x += inward * (0.075 + depth * 0.032);
        nd.normalize();
        grow(current.clone(), nd, length * (0.55 + rand() * 0.17), rr * 0.76, depth + 1);
      }
      if (depth === 2 && rand() < 0.65) addAnchor(current, 0.52 + rand() * 0.3);
    } else {
      addAnchor(current, 0.74 + rand() * 0.3);
      if (rand() < 0.75) {
        addAnchor(current.clone().add(new THREE.Vector3(
          (rand() - 0.5) * 1.3,
          (rand() - 0.25) * 0.55,
          (rand() - 0.5) * 1.25
        )), 0.6 + rand() * 0.3);
      }
      if (rand() < 0.3) {
        addAnchor(current.clone().add(new THREE.Vector3(
          (rand() - 0.5) * 1.1,
          (rand() - 0.5) * 0.65,
          (rand() - 0.5) * 1.1
        )), 0.52 + rand() * 0.26);
      }
    }
  }

  const boughCount = 3 + (rand() < 0.7 ? 1 : 0);
  for (let b = 0; b < boughCount; b++) {
    const angle = (b / boughCount) * TAU + rand() * 0.85 + (inward > 0 ? -0.22 : Math.PI + 0.22);
    const hx = Math.cos(angle) * (0.56 + rand() * 0.2) + inward * 0.62;
    const hz = Math.sin(angle) * (0.7 + rand() * 0.2);
    const nd = new THREE.Vector3(hx, 0.56 + rand() * 0.38, hz).normalize();
    grow(p.clone(), nd, height * (0.225 + rand() * 0.065), radius * 0.74, 1);
  }

  const lowerBoughs = 1 + (rand() < 0.55 ? 1 : 0);
  for (let b = 0; b < lowerBoughs; b++) {
    const idx = 2 + Math.floor(rand() * 3);
    const start = midPoints[Math.min(idx, midPoints.length - 1)];
    const angle = rand() * TAU;
    const nd = new THREE.Vector3(
      Math.cos(angle) * 0.85 + inward * 0.45,
      0.18 + rand() * 0.28,
      Math.sin(angle) * 0.9
    ).normalize();
    grow(start.clone(), nd, height * (0.16 + rand() * 0.05), radius * 0.42, 2);
  }

  for (const anchor of tree.anchors) {
    const n = 1 + (rand() < 0.55 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const spread = anchor.size * (0.45 + rand() * 0.7);
      const pos = anchor.pos.clone().add(new THREE.Vector3(
        (rand() - 0.5) * 2 * spread,
        (rand() - 0.48) * spread,
        (rand() - 0.5) * 2 * spread
      ));
      pos.y = Math.max(2.85, pos.y);
      const s = anchor.size * (0.72 + rand() * 0.5);
      tree.clusters.push({
        pos,
        quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * TAU, rand() * TAU, rand() * TAU)),
        scale: new THREE.Vector3(s * (0.92 + rand() * 0.22), s * (0.8 + rand() * 0.24), s * (0.92 + rand() * 0.22)),
        color: flowerColor(rand),
        phase: rand() * TAU,
      });
    }
  }

  return tree;
}

for (let i = 0; i < treeSpecs.length; i++) {
  const spec = treeSpecs[i];
  const z = spec.z;
  const center = riverCenter(z);
  const half = riverHalfWidth(z);
  spec.x = center + spec.side * (half + spec.d);
  spec.y = groundOffsetY(spec.d) + 0.01;
  const tree = buildTree(spec, i);
  trees.push(tree);
  allTreeSegments.push(...tree.segments.map((s) => ({ ...s, treeId: i })));
  allTreeClusters.push(...tree.clusters.map((c) => ({ ...c, treeId: i })));
}

function mergeColoredGeometries(parts) {
  let total = 0;
  for (const part of parts) total += part.geometry.attributes.position.count;
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let offset = 0;
  for (const part of parts) {
    const geo = part.geometry;
    const pos = geo.attributes.position.array;
    const nor = geo.attributes.normal.array;
    const col = part.colors;
    positions.set(pos, offset * 3);
    normals.set(nor, offset * 3);
    colors.set(col, offset * 3);
    offset += geo.attributes.position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

function colorizeGeometry(geo, rand, brightness = 1) {
  const count = geo.attributes.position.count;
  const pos = geo.attributes.position;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const shade = clamp((y + 0.9) / 1.7, 0, 1);
    const light = 0.52 + shade * 0.48;
    const jitter = 0.92 + rand() * 0.14;
    colors[i * 3] = clamp(light * 1.01 * brightness * jitter, 0, 1);
    colors[i * 3 + 1] = clamp(light * 0.925 * brightness * jitter, 0, 1);
    colors[i * 3 + 2] = clamp(light * 1.0 * brightness * jitter, 0, 1);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function makeBlossomClusterGeometry(seed) {
  const rand = mulberry32(seed);
  const parts = [];
  const blobs = [
    { pos: [0.02, 0.02, 0.02], scale: [0.78, 0.48, 0.68], detail: 2 },
    { pos: [-0.34, 0.04, 0.1], scale: [0.46, 0.33, 0.46], detail: 2 },
    { pos: [0.35, -0.05, -0.12], scale: [0.43, 0.32, 0.41], detail: 1 },
    { pos: [0.05, 0.22, -0.24], scale: [0.37, 0.27, 0.36], detail: 1 },
    { pos: [0.02, -0.16, 0.28], scale: [0.4, 0.24, 0.33], detail: 2 },
  ];

  for (const spec of blobs) {
    let geo = new THREE.IcosahedronGeometry(1, spec.detail);
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.9 + rand() * 0.2;
      pos.setXYZ(i, vx * n, vy * n, vz * n);
      const len = Math.hypot(vx, vy, vz) || 1;
      nor.setXYZ(i, vx / len, vy / len, vz / len);
    }
    geo.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...spec.pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * TAU, rand() * TAU, rand() * TAU)),
      new THREE.Vector3(...spec.scale)
    ));
    if (geo.index) geo = geo.toNonIndexed();
    const colors = new Float32Array(geo.attributes.position.count * 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const shade = clamp((y + 0.72) / 1.35, 0, 1);
      const light = 0.62 + shade * 0.38;
      colors[i * 3] = clamp(light * 1.0, 0, 1);
      colors[i * 3 + 1] = clamp(light * 0.885, 0, 1);
      colors[i * 3 + 2] = clamp(light * 0.965, 0, 1);
    }
    parts.push({ geometry: geo, colors });
  }

  for (let i = 0; i < 30; i++) {
    let geo = petalGeometry.clone();
    if (geo.index) geo = geo.toNonIndexed();
    const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    const radius = 0.52 + rand() * 0.62;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    const roll = new THREE.Quaternion().setFromAxisAngle(dir, rand() * TAU);
    q.premultiply(roll);
    const scale = 1 + rand() * 0.95;
    geo.applyMatrix4(new THREE.Matrix4().compose(
      dir.clone().multiplyScalar(radius).add(new THREE.Vector3((rand() - 0.5) * 0.18, (rand() - 0.5) * 0.18, (rand() - 0.5) * 0.18)),
      q,
      new THREE.Vector3(scale, scale * (0.8 + rand() * 0.4), scale)
    ));
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let j = 0; j < geo.attributes.position.count; j++) {
      const light = 0.94 + rand() * 0.06;
      colors[j * 3] = light;
      colors[j * 3 + 1] = light * (0.84 + rand() * 0.07);
      colors[j * 3 + 2] = light * (0.9 + rand() * 0.07);
    }
    parts.push({ geometry: geo, colors });
  }

  return mergeColoredGeometries(parts);
}

const blossomGeometry = makeBlossomClusterGeometry(77881);
const blossomMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  color: 0xffffff,
  roughness: 0.94,
  metalness: 0,
  side: THREE.DoubleSide,
  emissive: 0x3f2431,
  emissiveIntensity: 0.24,
});
blossomMaterial.customProgramCacheKey = () => 'sakura-canopy-wind';
blossomMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = treeWindUniforms.uTime;
  shader.uniforms.uShake = treeWindUniforms.uShake;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      uniform float uShake[${treeSpecs.length}];
      attribute float aTree;
      attribute float aPhase;`
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      int treeIndex = int(clamp(aTree + 0.5, 0.0, ${treeSpecs.length - 1}.0));
      float treeShake = uShake[treeIndex];
      float sway = sin(uTime * 1.18 + aPhase + position.x * 0.58 + position.z * 0.38);
      float flutter = sin(uTime * 2.27 + aPhase * 1.8 + position.y * 0.8);
      transformed.x += sway * 0.042 + flutter * 0.013 + treeShake * sin(uTime * 18.0 + aPhase) * 0.11;
      transformed.z += flutter * 0.032 + treeShake * cos(uTime * 15.3 + aPhase * 1.4) * 0.07;
      transformed.y += abs(sway) * 0.012 + treeShake * abs(sin(uTime * 14.0 + aPhase)) * 0.035;`
    );
};

const barkMaterial = new THREE.MeshStandardMaterial({
  map: barkTexture,
  bumpMap: barkTexture,
  bumpScale: 0.075,
  color: 0xffffff,
  roughness: 0.97,
  metalness: 0,
});

const branchGeometry = new THREE.CylinderGeometry(0.62, 1, 1, 7, 1, false);
const branchMesh = new THREE.InstancedMesh(branchGeometry, barkMaterial, allTreeSegments.length);
branchMesh.castShadow = true;
branchMesh.receiveShadow = true;
branchMesh.frustumCulled = false;
{
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < allTreeSegments.length; i++) {
    const seg = allTreeSegments[i];
    dir.subVectors(seg.b, seg.a);
    const length = dir.length();
    dir.multiplyScalar(1 / length);
    const radius = (seg.ra + seg.rb) * 0.5;
    dummy.position.copy(seg.a).add(seg.b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(up, dir);
    dummy.scale.set(radius, length, radius);
    dummy.updateMatrix();
    branchMesh.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.075 + hash21(i, 3.1) * 0.025, 0.1 + hash21(i, 7.7) * 0.1, 0.78 + hash21(i, 9.3) * 0.16);
    branchMesh.setColorAt(i, color);
  }
  branchMesh.instanceMatrix.needsUpdate = true;
  if (branchMesh.instanceColor) branchMesh.instanceColor.needsUpdate = true;
  branchMesh.computeBoundingSphere();
}
scene.add(branchMesh);

const blossomMesh = new THREE.InstancedMesh(blossomGeometry, blossomMaterial, allTreeClusters.length);
blossomMesh.castShadow = true;
blossomMesh.receiveShadow = true;
blossomMesh.frustumCulled = false;
{
  const dummy = new THREE.Object3D();
  const treeIds = new Float32Array(allTreeClusters.length);
  const phases = new Float32Array(allTreeClusters.length);
  for (let i = 0; i < allTreeClusters.length; i++) {
    const cluster = allTreeClusters[i];
    dummy.position.copy(cluster.pos);
    dummy.quaternion.copy(cluster.quat);
    dummy.scale.copy(cluster.scale);
    dummy.updateMatrix();
    blossomMesh.setMatrixAt(i, dummy.matrix);
    blossomMesh.setColorAt(i, cluster.color);
    treeIds[i] = cluster.treeId;
    phases[i] = cluster.phase;
  }
  blossomGeometry.setAttribute('aTree', new THREE.InstancedBufferAttribute(treeIds, 1));
  blossomGeometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  blossomMesh.instanceMatrix.needsUpdate = true;
  if (blossomMesh.instanceColor) blossomMesh.instanceColor.needsUpdate = true;
  blossomMesh.computeBoundingSphere();
}
scene.add(blossomMesh);

// Low-poly stand-in for the dense canopy geometry so ray picking stays cheap.
const canopyHitMesh = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 1),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  allTreeClusters.length
);
canopyHitMesh.frustumCulled = false;
{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < allTreeClusters.length; i++) {
    const cluster = allTreeClusters[i];
    dummy.position.copy(cluster.pos);
    dummy.quaternion.copy(cluster.quat);
    dummy.scale.copy(cluster.scale).multiplyScalar(1.06);
    dummy.updateMatrix();
    canopyHitMesh.setMatrixAt(i, dummy.matrix);
  }
  canopyHitMesh.instanceMatrix.needsUpdate = true;
  canopyHitMesh.computeBoundingSphere();
}
scene.add(canopyHitMesh);

const showerPetalPool = [];
for (const tree of trees) {
  for (const cluster of tree.clusters) showerPetalPool.push({ position: cluster.pos, treeId: tree.id });
}

/* ------------------------------------------------------------------ *
 *  shared architectural materials
 * ------------------------------------------------------------------ */

const woodMaterial = new THREE.MeshStandardMaterial({
  map: woodTexture,
  color: 0xf4e7d6,
  roughness: 0.82,
  metalness: 0,
});
const darkWoodMaterial = new THREE.MeshStandardMaterial({
  map: darkWoodTexture,
  color: 0xe7d3bf,
  roughness: 0.9,
  metalness: 0,
});
const bambooMaterial = new THREE.MeshStandardMaterial({
  color: 0x9d8d61,
  roughness: 0.72,
  metalness: 0,
});
const roofMaterial = new THREE.MeshStandardMaterial({
  map: roofTexture,
  color: 0xd8c5b3,
  roughness: 0.96,
  metalness: 0,
});
const structureStoneMaterial = new THREE.MeshStandardMaterial({
  map: stoneTexture,
  color: 0xb0aca2,
  roughness: 0.96,
  metalness: 0,
});
windowMaterial = new THREE.MeshStandardMaterial({
  map: shojiTexture,
  emissiveMap: shojiTexture,
  emissive: 0xffbf7a,
  emissiveIntensity: 0.65,
  color: 0xf6e8d4,
  roughness: 0.94,
  metalness: 0,
  side: THREE.DoubleSide,
});
const norenMaterial = new THREE.MeshStandardMaterial({
  map: norenTexture,
  color: 0xdfe4df,
  roughness: 0.95,
  metalness: 0,
  side: THREE.DoubleSide,
});
const ropeMaterial = new THREE.MeshStandardMaterial({
  color: 0x96424c,
  roughness: 0.88,
});
const tagMaterial = new THREE.MeshStandardMaterial({
  map: noteTexture,
  color: 0xf6ead8,
  roughness: 0.92,
  metalness: 0,
  side: THREE.DoubleSide,
});

const lanternProfile = [
  new THREE.Vector2(0.012, -0.2),
  new THREE.Vector2(0.105, -0.185),
  new THREE.Vector2(0.17, -0.09),
  new THREE.Vector2(0.195, 0.015),
  new THREE.Vector2(0.165, 0.125),
  new THREE.Vector2(0.095, 0.19),
  new THREE.Vector2(0.01, 0.21),
];
const lanternGeometry = new THREE.LatheGeometry(lanternProfile, 12);

paperLanternMaterial = new THREE.MeshStandardMaterial({
  map: lanternTexture,
  emissiveMap: lanternTexture,
  emissive: 0xffb15c,
  emissiveIntensity: 1.1,
  color: 0xfff0cf,
  roughness: 0.9,
  metalness: 0,
  side: THREE.DoubleSide,
});

const glowPositions = [];

function addGlowPoint(position, color = 0xffcf8d, scale = 1) {
  glowPositions.push({ position: position.clone(), color: new THREE.Color(color), scale });
}

function addBox(parent, size, material, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, radiusTop, radiusBottom, height, segments, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ *
 *  drifting & fallen petals
 * ------------------------------------------------------------------ */

const staticPetalCount = isSmall ? 420 : 760;
const bankPetals = new THREE.InstancedMesh(petalGeometry, petalMaterial, staticPetalCount);
bankPetals.castShadow = false;
bankPetals.receiveShadow = true;
const waterPetalCount = isSmall ? 170 : 300;
const waterPetals = new THREE.InstancedMesh(petalGeometry, petalMaterial, waterPetalCount);
waterPetals.castShadow = false;
waterPetals.receiveShadow = false;
{
  const rand = mulberry32(66201);
  const dummy = new THREE.Object3D();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const qFlat = new THREE.Quaternion().setFromUnitVectors(zAxis, up);
  const qRoll = new THREE.Quaternion();
  const color = new THREE.Color();

  for (let i = 0; i < staticPetalCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 28 - rand() * 108;
    const offset = 0.35 + Math.pow(rand(), 1.5) * 5.2;
    const x = riverCenter(z) + side * (riverHalfWidth(z) + offset);
    const y = groundOffsetY(offset) + 0.012 + rand() * 0.012;
    dummy.position.set(x, y, z);
    qRoll.setFromAxisAngle(up, rand() * TAU);
    dummy.quaternion.copy(qFlat).multiply(qRoll);
    dummy.rotateX((rand() - 0.5) * 0.16);
    const s = 0.58 + rand() * 0.7;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    bankPetals.setMatrixAt(i, dummy.matrix);
    color.copy(flowerColor(rand)).offsetHSL(0, -0.03, 0.02);
    bankPetals.setColorAt(i, color);
  }

  for (let i = 0; i < waterPetalCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 26 - rand() * 104;
    const half = riverHalfWidth(z);
    let inset;
    if (rand() < 0.18) {
      inset = 0.3 + rand() * half * 0.16;
    } else {
      inset = 0.3 + Math.pow(rand(), 1.8) * half * 0.58;
    }
    const x = riverCenter(z) + side * (half - inset);
    const y = 0.043 + rand() * 0.01;
    dummy.position.set(x, y, z);
    qRoll.setFromAxisAngle(up, rand() * TAU);
    dummy.quaternion.copy(qFlat).multiply(qRoll);
    const s = 0.54 + rand() * 0.7;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    waterPetals.setMatrixAt(i, dummy.matrix);
    color.copy(flowerColor(rand)).offsetHSL(0.006, 0.02, 0.015);
    waterPetals.setColorAt(i, color);
  }

  bankPetals.instanceMatrix.needsUpdate = true;
  waterPetals.instanceMatrix.needsUpdate = true;
  if (bankPetals.instanceColor) bankPetals.instanceColor.needsUpdate = true;
  if (waterPetals.instanceColor) waterPetals.instanceColor.needsUpdate = true;
  bankPetals.computeBoundingSphere();
  waterPetals.computeBoundingSphere();
}
scene.add(bankPetals, waterPetals);

const fallingPetalCount = isSmall ? 360 : 680;
const fallingPetals = new THREE.InstancedMesh(petalGeometry, floatingPetalMaterial, fallingPetalCount);
fallingPetals.frustumCulled = false;
fallingPetals.castShadow = false;
const fallingStates = [];
{
  const rand = mulberry32(37119);
  const color = new THREE.Color();
  for (let i = 0; i < fallingPetalCount; i++) {
    const state = {
      pos: new THREE.Vector3(),
      rot: new THREE.Euler(rand() * TAU, rand() * TAU, rand() * TAU),
      spin: new THREE.Vector3((rand() - 0.5) * 2.2, (rand() - 0.5) * 2.2, (rand() - 0.5) * 2.2),
      fall: 0.26 + rand() * 0.42,
      phase: rand() * TAU,
      sway: 0.08 + rand() * 0.18,
      scale: 0.56 + rand() * 0.72,
      rand,
    };
    respawnFallingPetal(state, true);
    fallingStates.push(state);
    color.copy(flowerColor(rand));
    fallingPetals.setColorAt(i, color);
  }
  if (fallingPetals.instanceColor) fallingPetals.instanceColor.needsUpdate = true;
}
scene.add(fallingPetals);

function respawnFallingPetal(state, initial = false) {
  const r = state.rand();
  if (r < 0.68) {
    state.pos.set(-13 + state.rand() * 26, initial ? 0.8 + state.rand() * 12 : 9 + state.rand() * 5, -22 + state.rand() * 48);
  } else {
    state.pos.set(-24 + state.rand() * 48, initial ? 0.8 + state.rand() * 12 : 9 + state.rand() * 6, -68 + state.rand() * 66);
  }
  state.rot.set(state.rand() * TAU, state.rand() * TAU, state.rand() * TAU);
}

/* ------------------------------------------------------------------ *
 *  transparent umbrella
 * ------------------------------------------------------------------ */

function makeUmbrellaDomeGeometry() {
  const segments = 30;
  const rings = 10;
  const R = 1.36;
  const H = 0.43;
  const positions = [];
  const indices = [];
  for (let i = 0; i <= rings; i++) {
    const r = (i / rings) * R;
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * TAU;
      const scallop = i === rings ? Math.sin(a * 12) * 0.025 : 0;
      positions.push(Math.cos(a) * r, H * (1 - Math.pow(r / R, 1.62)) + scallop, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j;
      const b = i * segments + (j + 1) % segments;
      const c = (i + 1) * segments + (j + 1) % segments;
      const d = (i + 1) * segments + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeUmbrella() {
  const group = new THREE.Group();
  const z = 7.2;
  const offset = 1.15;
  const x = riverCenter(z) - riverHalfWidth(z) - offset;
  const y = groundOffsetY(offset) + 0.02;
  group.position.set(x, y, z);
  group.rotation.order = 'YXZ';
  group.rotation.set(0.09, -0.28, -0.54);

  const clearMaterial = new THREE.MeshPhongMaterial({
    color: 0xe8f6f4,
    specular: 0xffffff,
    shininess: 150,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0xe9f2ef,
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.8,
  });
  const shaftMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9aa9b,
    roughness: 0.42,
    metalness: 0.25,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 1.55, 8), shaftMaterial);
  shaft.position.y = 0.81;
  shaft.castShadow = true;
  group.add(shaft);

  const canopyHolder = new THREE.Group();
  canopyHolder.position.y = 1.15;
  group.add(canopyHolder);
  const canopyGeo = makeUmbrellaDomeGeometry();
  const canopy = new THREE.Mesh(canopyGeo, clearMaterial);
  canopy.renderOrder = 2;
  canopy.userData.clickType = 'umbrella';
  canopyHolder.add(canopy);

  const rimPoints = [];
  for (let j = 0; j <= 120; j++) {
    const a = (j / 120) * TAU;
    rimPoints.push(new THREE.Vector3(Math.cos(a) * 1.36, Math.sin(a * 12) * 0.025, Math.sin(a) * 1.36));
  }
  const rim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPoints, true), 120, 0.008, 4, true),
    rimMaterial
  );
  canopyHolder.add(rim);

  const ribMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8e4e1,
    roughness: 0.3,
    metalness: 0.16,
    transparent: true,
    opacity: 0.9,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const r = (k / 8) * 1.36;
      const yy = 0.43 * (1 - Math.pow(r / 1.36, 1.62)) + (k === 8 ? Math.sin(a * 12) * 0.025 : 0);
      pts.push(new THREE.Vector3(Math.cos(a) * r, yy, Math.sin(a) * r));
    }
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.007, 4, false),
      ribMaterial
    );
    canopyHolder.add(rib);
  }

  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.16, 8), shaftMaterial);
  tip.position.y = 0.5;
  canopyHolder.add(tip);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.06, 0),
    new THREE.Vector3(0.01, 0.01, 0.04),
    new THREE.Vector3(0.06, -0.02, 0.11),
    new THREE.Vector3(0.15, 0.015, 0.16),
    new THREE.Vector3(0.2, 0.1, 0.14),
  ]);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 18, 0.026, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x7d5a45, roughness: 0.6 })
  );
  handle.castShadow = true;
  group.add(handle);

  const petalCount = isSmall ? 34 : 58;
  const pile = new THREE.InstancedMesh(petalGeometry, petalMaterial, petalCount);
  pile.castShadow = false;
  const pileStates = [];
  const rand = mulberry32(44019);
  const color = new THREE.Color();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const dummy = new THREE.Object3D();
  for (let i = 0; i < petalCount; i++) {
    const r = 0.16 + Math.pow(rand(), 0.72) * 1.04;
    const a = rand() * TAU;
    const yLocal = 0.43 * (1 - Math.pow(r / 1.36, 1.62)) + 0.025;
    const tangent = -0.43 * 1.62 / 1.36 * Math.pow(r / 1.36, 0.62);
    normal.set(-tangent * Math.cos(a), 1, -tangent * Math.sin(a)).normalize();
    q.setFromUnitVectors(zAxis, normal);
    qRoll.setFromAxisAngle(normal, rand() * TAU);
    const baseQuat = q.clone().premultiply(qRoll);
    const basePos = new THREE.Vector3(Math.cos(a) * r, yLocal, Math.sin(a) * r);
    const s = 0.58 + rand() * 0.64;
    const state = {
      basePos,
      baseQuat,
      scale: s,
      delay: rand() * 0.6,
      spin: (rand() - 0.5) * 5,
      radius: r,
      angle: a,
      mode: 'rest',
    };
    pileStates.push(state);
    dummy.position.copy(basePos);
    dummy.quaternion.copy(baseQuat);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    pile.setMatrixAt(i, dummy.matrix);
    color.copy(flowerColor(rand)).offsetHSL(0, 0.01, 0.03);
    pile.setColorAt(i, color);
  }
  pile.userData.states = pileStates;
  pile.userData.slideStart = -100;
  if (pile.instanceColor) pile.instanceColor.needsUpdate = true;
  canopyHolder.add(pile);

  group.userData.hit = canopy;
  group.userData.pile = pile;
  group.userData.canopyHolder = canopyHolder;
  group.userData.petalPile = pileStates;
  scene.add(group);
  return group;
}

const umbrella = makeUmbrella();

function updateUmbrellaPile(time) {
  const pile = umbrella.userData.pile;
  const states = umbrella.userData.petalPile;
  const start = pile.userData.slideStart;
  const dummy = new THREE.Object3D();
  let changed = false;
  let active = false;
  for (let i = 0; i < states.length; i++) {
    const state = states[i];
    if (start > -10) {
      const elapsed = time - start - state.delay;
      if (elapsed > 0) {
        if (elapsed < 1.25) {
          active = true;
          const t = clamp(elapsed / 1.25, 0, 1);
          const outward = new THREE.Vector3(Math.cos(state.angle), 0, Math.sin(state.angle));
          dummy.position.copy(state.basePos)
            .addScaledVector(outward, t * (0.5 + state.radius * 0.62))
            .add(new THREE.Vector3(0, -t * t * (0.58 + state.radius * 0.3), 0));
          qTmp.setFromAxisAngle(outward, t * 2.7 + state.spin * t);
          dummy.quaternion.copy(state.baseQuat).multiply(qTmp);
          dummy.scale.setScalar(state.scale * (1 - smoothstep(0.82, 1, t)));
          dummy.updateMatrix();
          pile.setMatrixAt(i, dummy.matrix);
          changed = true;
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          pile.setMatrixAt(i, dummy.matrix);
          changed = true;
        }
      } else {
        active = true;
      }
    }
    if (state.mode === 'regrow') {
      const elapsed = time - pile.userData.regrowStart - state.delay * 0.4;
      if (elapsed > 0) {
        const t = clamp(elapsed / 0.7, 0, 1);
        dummy.position.copy(state.basePos);
        dummy.quaternion.copy(state.baseQuat);
        dummy.scale.setScalar(state.scale * easeOutCubic(t));
        dummy.updateMatrix();
        pile.setMatrixAt(i, dummy.matrix);
        changed = true;
        if (t < 1) active = true;
        else state.mode = 'rest';
      } else {
        active = true;
      }
    }
  }
  if (start > -10 && !active && pile.userData.regrowStart === undefined) {
    pile.userData.regrowStart = time + 5.5;
  }
  if (pile.userData.regrowStart !== undefined && time >= pile.userData.regrowStart) {
    for (const state of states) state.mode = 'regrow';
    pile.userData.regrowStart = undefined;
    pile.userData.slideStart = -100;
    pile.instanceMatrix.needsUpdate = true;
  }
  if (changed) pile.instanceMatrix.needsUpdate = true;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

const qTmp = new THREE.Quaternion();

/* ------------------------------------------------------------------ *
 *  teahouse
 * ------------------------------------------------------------------ */

const norenPivots = [];

function buildShop() {
  const z = 2.6;
  const edge = riverCenter(z) - riverHalfWidth(z);
  const gx = edge - 2.9;
  const gy = groundOffsetY(2.9) + 0.014;
  const group = new THREE.Group();
  group.position.set(gx, gy, z);
  group.rotation.y = -0.025;

  addBox(group, [4.55, 0.34, 5.85], structureStoneMaterial, 0, 0.17, 0, 0, 0, 0, false);
  addBox(group, [4.3, 0.14, 5.6], woodMaterial, 0, 0.39, 0, 0, 0, 0, false);
  addBox(group, [4.28, 0.08, 5.55], woodMaterial, 0, 0.5, 0, 0, 0, 0, false);

  const postPositions = [
    [1.92, 2.58], [1.92, -2.58], [-1.92, 2.58], [-1.92, -2.58],
    [1.92, 0.2], [-1.92, 0.2],
  ];
  for (const [x, pz] of postPositions) {
    addCylinder(group, 0.075, 0.092, 2.68, 8, darkWoodMaterial, x, 1.9, pz);
  }

  addBox(group, [4.18, 0.16, 0.17], darkWoodMaterial, 0, 3.23, 2.58);
  addBox(group, [4.18, 0.16, 0.17], darkWoodMaterial, 0, 3.23, -2.58);
  addBox(group, [0.16, 0.16, 5.4], darkWoodMaterial, 1.9, 3.23, 0);
  addBox(group, [0.16, 0.16, 5.4], darkWoodMaterial, -1.9, 3.23, 0);
  addBox(group, [4.2, 0.12, 0.13], darkWoodMaterial, 0, 2.53, 2.58);
  addBox(group, [4.2, 0.12, 0.13], darkWoodMaterial, 0, 2.53, -2.58);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.28), windowMaterial);
  backWall.position.set(-1.94, 1.66, 0);
  backWall.rotation.y = Math.PI / 2;
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 2.28), windowMaterial);
  leftWall.position.set(0, 1.66, 2.54);
  leftWall.receiveShadow = true;
  group.add(leftWall);
  const rightWall = leftWall.clone();
  rightWall.position.z = -2.54;
  group.add(rightWall);

  for (let i = -1; i <= 1; i++) {
    addBox(group, [0.08, 2.3, 0.08], darkWoodMaterial, -1.93, 1.66, i * 1.25);
    addBox(group, [3.76, 0.07, 0.07], darkWoodMaterial, 0, 2.18, 2.54);
    addBox(group, [3.76, 0.07, 0.07], darkWoodMaterial, 0, 1.16, 2.54);
    addBox(group, [3.76, 0.07, 0.07], darkWoodMaterial, 0, 2.18, -2.54);
  }

  addBox(group, [0.72, 1.03, 4.78], darkWoodMaterial, 1.52, 1.02, 0);
  addBox(group, [0.92, 0.1, 5.0], woodMaterial, 1.52, 1.58, 0);
  addBox(group, [0.09, 0.07, 4.8], darkWoodMaterial, 2.0, 1.52, 0);

  addBox(group, [0.5, 1.35, 4.4], woodMaterial, -1.55, 1.15, 0);
  addBox(group, [0.62, 0.07, 4.5], darkWoodMaterial, -1.55, 1.86, 0);
  addBox(group, [0.62, 0.07, 4.5], darkWoodMaterial, -1.55, 1.25, 0);

  const jarMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x8895a0, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xd7c6aa, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x9e6f63, roughness: 0.62 }),
    new THREE.MeshStandardMaterial({ color: 0xc8ae83, roughness: 0.7 }),
  ];
  const rand = mulberry32(6381);
  for (let i = 0; i < 8; i++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 + rand() * 0.03, 0.065 + rand() * 0.025, 0.16 + rand() * 0.14, 10),
      jarMaterials[Math.floor(rand() * jarMaterials.length)]
    );
    jar.position.set(-1.54 + (rand() - 0.5) * 0.14, 1.93 + rand() * 0.03, -1.85 + rand() * 3.7);
    jar.castShadow = true;
    group.add(jar);
  }

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.23, 0.035, 24),
    new THREE.MeshStandardMaterial({ color: 0xd9d0bf, roughness: 0.65 })
  );
  plate.position.set(1.52, 1.66, -1.2);
  plate.castShadow = true;
  group.add(plate);
  const dangoMaterials = [
    new THREE.MeshStandardMaterial({ color: 0xe8c9bd, roughness: 0.6 }),
    new THREE.MeshStandardMaterial({ color: 0xd9e2c4, roughness: 0.6 }),
    new THREE.MeshStandardMaterial({ color: 0xf0e4d0, roughness: 0.6 }),
  ];
  for (let i = 0; i < 3; i++) {
    const dango = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), dangoMaterials[i]);
    dango.position.set(1.43 + i * 0.1, 1.72, -1.24 + i * 0.03);
    dango.castShadow = true;
    group.add(dango);
  }

  const roofAngle = 0.215;
  addBox(group, [3.08, 0.12, 6.42], roofMaterial, 1.48, 3.52, 0, 0, 0, -roofAngle);
  addBox(group, [3.08, 0.12, 6.42], roofMaterial, -1.48, 3.52, 0, 0, 0, roofAngle);
  addCylinder(group, 0.09, 0.09, 6.7, 8, darkWoodMaterial, 0, 3.86, 0, Math.PI / 2, 0, 0);
  for (let i = -2.5; i <= 2.5; i += 0.62) {
    addBox(group, [0.08, 0.08, 0.5], darkWoodMaterial, 2.78, 3.21, i, 0, 0, -0.17, false);
    addBox(group, [0.08, 0.08, 0.5], darkWoodMaterial, -2.78, 3.21, i, 0, 0, 0.17, false);
  }

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.86, 0);
  gableShape.lineTo(2.86, 0);
  gableShape.lineTo(0, 1.02);
  gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);
  const gableMat = new THREE.MeshStandardMaterial({
    map: darkWoodTexture,
    color: 0xd5c1ad,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  const gableFront = new THREE.Mesh(gableGeo, gableMat);
  gableFront.position.set(0, 2.98, 2.57);
  gableFront.castShadow = true;
  group.add(gableFront);
  const gableBack = new THREE.Mesh(gableGeo, gableMat);
  gableBack.position.set(0, 2.98, -2.57);
  gableBack.castShadow = true;
  group.add(gableBack);

  const beamMat = darkWoodMaterial;
  addBox(group, [0.12, 0.12, 0.7], beamMat, 2.23, 2.82, 1.78, 0, 0.2, 0);
  addBox(group, [0.12, 0.12, 0.7], beamMat, 2.23, 2.82, -1.78, 0, -0.2, 0);

  for (let i = -1; i <= 1; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(2.12, 2.63, i * 0.92);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.78), norenMaterial);
    cloth.rotation.y = Math.PI / 2;
    cloth.position.y = -0.39;
    cloth.castShadow = true;
    pivot.add(cloth);
    pivot.userData.phase = i * 0.9 + rand() * 0.5;
    group.add(pivot);
    norenPivots.push(pivot);
  }

  addBox(group, [0.11, 1.58, 0.44], darkWoodMaterial, 2.22, 1.83, 2.24);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 1.4),
    new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.9 })
  );
  sign.position.set(2.29, 1.84, 2.24);
  sign.rotation.y = Math.PI / 2;
  sign.castShadow = true;
  group.add(sign);

  for (const lz of [-1.72, 1.72]) {
    const lamp = new THREE.Mesh(lanternGeometry, paperLanternMaterial);
    lamp.scale.setScalar(0.78);
    lamp.position.set(2.22, 2.52, lz);
    lamp.castShadow = false;
    group.add(lamp);
    const capTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.035, 10),
      darkWoodMaterial
    );
    capTop.position.set(2.22, 2.69, lz);
    group.add(capTop);
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.19, 4),
      darkWoodMaterial
    );
    wire.position.set(2.22, 2.8, lz);
    group.add(wire);
    group.updateMatrixWorld(true);
    addGlowPoint(group.localToWorld(new THREE.Vector3(2.22, 2.5, lz)), 0xffc27e, 1.1);
  }

  const interiorLight = new THREE.PointLight(0xffbd7a, 0, 5.5, 2);
  interiorLight.position.set(0.2, 2.2, 0);
  group.add(interiorLight);
  group.userData.interiorLight = interiorLight;

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(4.9, 4.0, 6.15),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  );
  hit.position.set(0, 1.8, 0);
  hit.userData.clickType = 'shop';
  group.add(hit);
  group.userData.hit = hit;

  scene.add(group);
  return group;
}

const shop = buildShop();

/* ------------------------------------------------------------------ *
 *  riverside dock & covered boat
 * ------------------------------------------------------------------ */

const boatBob = { group: null, baseY: 0, phase: 0 };

function buildDock() {
  const z = 5.0;
  const center = riverCenter(z);
  const edge = center + riverHalfWidth(z);
  const group = new THREE.Group();
  group.position.set(edge + 0.22, 0.0, z);

  const deckY = 0.62;
  addBox(group, [4.7, 0.14, 2.5], woodMaterial, -2.28, deckY, 0, 0, 0, 0);

  const plankRand = mulberry32(3921);
  for (let i = 0; i < 16; i++) {
    addBox(group, [0.26, 0.035, 2.42], woodMaterial, -4.46 + i * 0.29, deckY + 0.085, 0, 0, 0, (plankRand() - 0.5) * 0.025, false);
  }

  for (const x of [-0.35, -4.2]) {
    for (const pz of [-1.02, 1.02]) {
      addCylinder(group, 0.085, 0.105, 1.55, 8, darkWoodMaterial, x, 0.08, pz);
      addCylinder(group, 0.06, 0.06, 0.18, 8, darkWoodMaterial, x, 0.78, pz);
    }
  }
  addBox(group, [0.14, 0.14, 2.6], darkWoodMaterial, -4.25, 0.52, 0, 0, 0, 0, false);
  addBox(group, [0.14, 0.14, 2.6], darkWoodMaterial, -0.3, 0.52, 0, 0, 0, 0, false);

  addBox(group, [0.15, 0.15, 0.55], ropeMaterial, -0.32, 0.8, 1.35, 0, 0, 0);
  addCylinder(group, 0.1, 0.13, 0.9, 8, darkWoodMaterial, -0.55, 0.55, 1.36);
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.25, 0.8, 1.36),
    new THREE.Vector3(-1.0, 0.36, 1.4),
    new THREE.Vector3(-1.8, 0.18, 1.2),
    new THREE.Vector3(-2.6, 0.24, 0.9),
  ]);
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(ropeCurve, 20, 0.012, 4, false),
    ropeMaterial
  );
  group.add(rope);

  scene.add(group);
  return { group, edge };
}

const dock = buildDock();

function buildBoat() {
  const group = new THREE.Group();
  const z = 8.2;
  const x = riverCenter(z) + riverHalfWidth(z) - 2.4;
  group.position.set(x, 0.03, z);
  group.rotation.y = 0.07;

  const lengthSegments = 28;
  const widthSegments = 8;
  const L = 4.5;
  const W = 0.82;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= lengthSegments; i++) {
    const t = i / lengthSegments;
    const pz = (t - 0.5) * L;
    const envelope = Math.pow(Math.sin(Math.PI * t), 0.62);
    const halfW = 0.07 + W * envelope;
    const rise = Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.17;
    for (let j = 0; j <= widthSegments; j++) {
      const u = (j / widthSegments) * 2 - 1;
      const px = u * halfW;
      const py = -0.22 + 0.34 * Math.pow(Math.abs(u), 2.25) + rise - 0.06 * Math.pow(Math.abs(u), 5);
      positions.push(px, py, pz);
      uvs.push(j / widthSegments, t);
    }
  }
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < widthSegments; j++) {
      const a = i * (widthSegments + 1) + j;
      const b = a + 1;
      const c = a + widthSegments + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();
  const hullMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0xc9a884,
    roughness: 0.86,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  for (const side of [-1, 1]) {
    const gunwale = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.1, 0.14, -2.1),
      new THREE.Vector3(side * 0.56, 0.11, -1.25),
      new THREE.Vector3(side * 0.8, 0.11, 0),
      new THREE.Vector3(side * 0.56, 0.12, 1.28),
      new THREE.Vector3(side * 0.1, 0.17, 2.12),
    ]);
    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(gunwale, 30, 0.035, 5, false),
      darkWoodMaterial
    );
    rail.castShadow = true;
    group.add(rail);
  }

  addBox(group, [1.48, 0.055, 0.42], woodMaterial, 0, 0.02, -0.45, 0.03, 0, 0);
  addBox(group, [1.42, 0.045, 0.3], woodMaterial, 0, 0.05, 1.24, -0.04, 0, 0);

  const canopyZ = 0.0;
  const canopyHalf = 1.02;
  const canopyW = 0.7;
  const canopyPositions = [];
  const canopyIndices = [];
  const canopySegs = 20;
  for (let i = 0; i <= canopySegs; i++) {
    const t = i / canopySegs;
    const pz = canopyZ + (t - 0.5) * canopyHalf * 2;
    for (let j = 0; j <= 8; j++) {
      const u = (j / 8) * 2 - 1;
      const px = u * canopyW;
      const py = 0.86 + Math.cos(u * Math.PI / 2) * 0.44;
      canopyPositions.push(px, py, pz);
    }
  }
  for (let i = 0; i < canopySegs; i++) {
    for (let j = 0; j < 8; j++) {
      const a = i * 9 + j;
      const b = a + 1;
      const c = a + 9;
      const d = c + 1;
      canopyIndices.push(a, c, b, b, c, d);
    }
  }
  const canopyGeo = new THREE.BufferGeometry();
  canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(canopyPositions, 3));
  canopyGeo.setIndex(canopyIndices);
  canopyGeo.computeVertexNormals();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x8e7d60,
    roughness: 0.98,
    metalness: 0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  for (let i = -1; i <= 1; i++) {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.71, 0.87, i * 0.82),
      new THREE.Vector3(-0.4, 1.23, i * 0.82),
      new THREE.Vector3(0, 1.32, i * 0.82),
      new THREE.Vector3(0.4, 1.23, i * 0.82),
      new THREE.Vector3(0.71, 0.87, i * 0.82),
    ]);
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(ribCurve, 16, 0.012, 4, false),
      bambooMaterial
    );
    group.add(rib);
  }
  for (const px of [-0.67, 0.67]) {
    for (const pz of [-0.86, 0.86]) {
      addCylinder(group, 0.018, 0.022, 0.94, 5, bambooMaterial, px, 0.44, pz);
    }
  }

  const oar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 2.1, 6),
    woodMaterial
  );
  oar.position.set(-0.54, 0.32, -0.6);
  oar.rotation.set(0.18, 0.2, -0.8);
  oar.castShadow = true;
  group.add(oar);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.03, 0.48), woodMaterial);
  blade.position.set(-1.15, 0.75, 0.18);
  blade.rotation.set(0.18, 0.2, -0.8);
  group.add(blade);

  const bowLantern = new THREE.Mesh(lanternGeometry, paperLanternMaterial);
  bowLantern.scale.setScalar(0.7);
  bowLantern.position.set(0, 0.72, -1.7);
  group.add(bowLantern);
  const bowPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.7, 5), bambooMaterial);
  bowPole.position.set(0, 0.35, -1.73);
  group.add(bowPole);
  group.updateMatrixWorld(true);
  addGlowPoint(group.localToWorld(new THREE.Vector3(0, 0.72, -1.7)), 0xffc078, 0.95);

  const canopyPetals = new THREE.InstancedMesh(petalGeometry, petalMaterial, 18);
  {
    const rand = mulberry32(9281);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < 18; i++) {
      const u = (rand() - 0.5) * 1.2;
      dummy.position.set(u, 1.17 + Math.cos(u * 1.4) * 0.14, (rand() - 0.5) * 1.7);
      dummy.rotation.set(-Math.PI / 2 + (rand() - 0.5) * 0.5, rand() * TAU, 0);
      dummy.scale.setScalar(0.55 + rand() * 0.4);
      dummy.updateMatrix();
      canopyPetals.setMatrixAt(i, dummy.matrix);
      color.copy(flowerColor(rand));
      canopyPetals.setColorAt(i, color);
    }
    if (canopyPetals.instanceColor) canopyPetals.instanceColor.needsUpdate = true;
  }
  group.add(canopyPetals);

  scene.add(group);
  boatBob.group = group;
  boatBob.baseY = group.position.y;
  boatBob.phase = 0.8;
  return group;
}

buildBoat();

/* ------------------------------------------------------------------ *
 *  old wooden bridge
 * ------------------------------------------------------------------ */

const bridgeGlow = { lights: [] };

function buildBridge() {
  const z = -32.5;
  const center = riverCenter(z);
  const group = new THREE.Group();
  group.position.set(center, 0, z);

  const span = 14.6;
  const halfSpan = span / 2;
  const segments = 26;
  const archHeight = 1.45;
  const deckBase = 0.72;

  function deckY(x) {
    return deckBase + Math.cos((x / halfSpan) * Math.PI / 2) * archHeight;
  }

  const plankGeo = new THREE.BoxGeometry(span / segments + 0.04, 0.09, 2.45);
  for (let i = 0; i < segments; i++) {
    const x = -halfSpan + (i + 0.5) * (span / segments);
    const dx = -halfSpan + (i + 1) * (span / segments);
    const y1 = deckY(x);
    const y2 = deckY(dx);
    const slope = Math.atan2(y2 - y1, span / segments);
    const plank = new THREE.Mesh(plankGeo, woodMaterial);
    plank.position.set(x, (y1 + y2) * 0.5, 0);
    plank.rotation.z = slope;
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  for (const side of [-1, 1]) {
    const railPointsTop = [];
    const railPointsMid = [];
    for (let i = 0; i <= 16; i++) {
      const x = -halfSpan + (i / 16) * span;
      const y = deckY(x);
      railPointsTop.push(new THREE.Vector3(x, y + 0.92, side * 1.16));
      railPointsMid.push(new THREE.Vector3(x, y + 0.54, side * 1.16));
    }
    for (const [pts, radius] of [[railPointsTop, 0.037], [railPointsMid, 0.022]]) {
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, radius, 5, false),
        darkWoodMaterial
      );
      rail.castShadow = true;
      group.add(rail);
    }
    for (let i = 0; i <= 9; i++) {
      const x = -halfSpan + (i / 9) * span;
      const y = deckY(x);
      addCylinder(group, 0.05, 0.07, 0.98, 6, darkWoodMaterial, x, y + 0.46, side * 1.16);
    }
  }

  for (const x of [-3.35, 3.35]) {
    const pierY = deckY(x) - 0.05;
    for (const pz of [-0.86, 0.86]) {
      const pier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, pierY + 0.3, 8),
        structureStoneMaterial
      );
      pier.position.set(x, pierY / 2 - 0.12, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);
      addBox(group, [0.55, 0.12, 0.55], structureStoneMaterial, x, pierY + 0.04, pz);
    }
    addBox(group, [0.15, 0.13, 2.05], darkWoodMaterial, x, pierY - 0.02, 0, 0, 0, 0, false);
    addBox(group, [0.55, 0.15, 2.1], darkWoodMaterial, x, pierY + 0.08, 0);
  }

  for (const x of [-halfSpan - 0.2, halfSpan + 0.2]) {
    addBox(group, [0.65, 0.08, 2.9], woodMaterial, x, 0.72, 0, 0, 0, 0, false);
    addCylinder(group, 0.05, 0.075, 1.0, 6, darkWoodMaterial, x, 1.2, 1.2);
    addCylinder(group, 0.05, 0.075, 1.0, 6, darkWoodMaterial, x, 1.2, -1.2);
  }

  for (const lx of [-5.9, 5.9]) {
    const y = deckY(lx);
    const lamp = new THREE.Mesh(lanternGeometry, paperLanternMaterial);
    lamp.scale.setScalar(0.62);
    lamp.position.set(lx, y + 1.18, 1.16);
    group.add(lamp);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4), darkWoodMaterial);
    wire.position.set(lx, y + 1.42, 1.16);
    group.add(wire);
    group.updateMatrixWorld(true);
    addGlowPoint(group.localToWorld(new THREE.Vector3(lx, y + 1.18, 1.16)), 0xffbd72, 0.75);
  }

  scene.add(group);
  bridgeGlow.lights.push(group);
  return group;
}

const bridge = buildBridge();

/* ------------------------------------------------------------------ *
 *  lantern strings & little paper strips
 * ------------------------------------------------------------------ */

const paperStrips = [];
const lanternInstances = [];
const lanternWirePoints = [];
const wireMaterial = new THREE.LineBasicMaterial({
  color: 0xcbb7a3,
  transparent: true,
  opacity: 0.58,
  depthWrite: false,
});
const poleGeometry = new THREE.CylinderGeometry(0.045, 0.07, 1, 7);
const poleMaterial = new THREE.MeshStandardMaterial({
  map: darkWoodTexture,
  color: 0xbca68f,
  roughness: 0.92,
  metalness: 0,
});
const stringSpecs = [
  { side: -1, z0: 18.5, z1: 9.8, offset: 1.05, height: 3.55, sag: 0.56, n: 8 },
  { side: -1, z0: 7.2, z1: -3.2, offset: 0.72, height: 3.42, sag: 0.52, n: 8 },
  { side: -1, z0: -10.2, z1: -21.2, offset: 1.02, height: 3.48, sag: 0.56, n: 8 },
  { side: -1, z0: -40.8, z1: -51.5, offset: 0.95, height: 3.32, sag: 0.45, n: 7 },
  { side: 1, z0: 17.0, z1: 6.8, offset: 0.9, height: 3.52, sag: 0.52, n: 8 },
  { side: 1, z0: 1.2, z1: -9.2, offset: 0.82, height: 3.4, sag: 0.5, n: 8 },
  { side: 1, z0: -17.2, z1: -27.4, offset: 1.02, height: 3.46, sag: 0.5, n: 8 },
  { side: 1, z0: -41.0, z1: -52.0, offset: 0.95, height: 3.3, sag: 0.45, n: 7 },
];
const stripMaterials = [
  new THREE.MeshStandardMaterial({ map: stripTexture, color: 0xf8edd9, side: THREE.DoubleSide, roughness: 0.94 }),
  new THREE.MeshStandardMaterial({ map: stripTexture, color: 0xc8d9df, side: THREE.DoubleSide, roughness: 0.94 }),
  new THREE.MeshStandardMaterial({ map: stripTexture, color: 0xefcfca, side: THREE.DoubleSide, roughness: 0.94 }),
];
const wirePositions = [];

for (const spec of stringSpecs) {
  const points = [];
  const endA = new THREE.Vector3(
    riverCenter(spec.z0) + spec.side * (riverHalfWidth(spec.z0) + spec.offset),
    0,
    spec.z0
  );
  const endB = new THREE.Vector3(
    riverCenter(spec.z1) + spec.side * (riverHalfWidth(spec.z1) + spec.offset),
    0,
    spec.z1
  );
  const groundA = groundOffsetY(spec.offset);
  const groundB = groundOffsetY(spec.offset);
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const x = lerp(endA.x, endB.x, t) + Math.sin(t * Math.PI) * spec.side * -0.08;
    const z = lerp(endA.z, endB.z, t);
    const y = groundA + spec.height - Math.sin(t * Math.PI) * spec.sag;
    points.push(new THREE.Vector3(x, y, z));
  }
  const wireGeo = new THREE.BufferGeometry().setFromPoints(points);
  const wire = new THREE.Line(wireGeo, wireMaterial);
  scene.add(wire);

  for (const [end, ground] of [[endA, groundA], [endB, groundB]]) {
    const pole = new THREE.Mesh(poleGeometry, poleMaterial);
    const top = ground + spec.height;
    pole.scale.y = top - ground;
    pole.position.set(end.x, ground + (top - ground) * 0.5, end.z);
    pole.castShadow = true;
    scene.add(pole);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.08, 7), darkWoodMaterial);
    cap.position.set(end.x, top + 0.02, end.z);
    cap.castShadow = true;
    scene.add(cap);
  }

  const lanternCount = spec.n;
  for (let i = 0; i < lanternCount; i++) {
    const t = (i + 1) / (lanternCount + 1);
    const idx = Math.round(t * 30);
    const p = points[Math.max(0, Math.min(30, idx))];
    const lanternPos = p.clone().add(new THREE.Vector3(0, -0.34, 0));
    lanternInstances.push({
      position: lanternPos,
      color: flowerColor(mulberry32(882 + i * 31)).lerp(new THREE.Color(0xffddaa), 0.25),
    });
    lanternWirePoints.push(p.x, p.y, p.z, lanternPos.x, lanternPos.y + 0.19, lanternPos.z);
    addGlowPoint(lanternPos, 0xffc582, 0.82);

    if ((i + 1) % 2 === 0 && paperStrips.length < 36) {
      const stripT = t + 0.055;
      const stripIdx = Math.min(30, Math.round(stripT * 30));
      const sp = points[stripIdx];
      const pivot = new THREE.Group();
      pivot.position.copy(sp);
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.085, 0.3),
        stripMaterials[paperStrips.length % stripMaterials.length]
      );
      strip.position.y = -0.16;
      strip.castShadow = true;
      pivot.add(strip);
      pivot.userData.phase = paperStrips.length * 1.13 + spec.z0 * 0.08;
      scene.add(pivot);
      paperStrips.push(pivot);
    }
  }
}

const lanternMesh = new THREE.InstancedMesh(lanternGeometry, paperLanternMaterial, lanternInstances.length);
lanternMesh.castShadow = false;
lanternMesh.receiveShadow = true;
{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < lanternInstances.length; i++) {
    const item = lanternInstances[i];
    dummy.position.copy(item.position);
    dummy.rotation.set(0, hash21(i, 2.3) * 0.4, 0);
    const s = 0.82 + hash21(i, 4.5) * 0.26;
    dummy.scale.set(s, s * (0.88 + hash21(i, 6.7) * 0.18), s);
    dummy.updateMatrix();
    lanternMesh.setMatrixAt(i, dummy.matrix);
    lanternMesh.setColorAt(i, item.color);
  }
  lanternMesh.instanceMatrix.needsUpdate = true;
  if (lanternMesh.instanceColor) lanternMesh.instanceColor.needsUpdate = true;
}
scene.add(lanternMesh);

const wireGeoAll = new THREE.BufferGeometry();
wireGeoAll.setAttribute('position', new THREE.Float32BufferAttribute(lanternWirePoints, 3));
const hangingWires = new THREE.LineSegments(wireGeoAll, wireMaterial);
scene.add(hangingWires);

/* ------------------------------------------------------------------ *
 *  red cord notes
 * ------------------------------------------------------------------ */

const notes = [];
const noteTexts = [
  {
    poem: '春風に\nのせて届けよ\n遠き人',
    copy: '愿这阵春风，把未说出口的话，轻轻带到你身边。',
  },
  {
    poem: '花の影\n水にゆれて\n夢のあと',
    copy: '花影在水面摇晃，像一场醒来后仍有余温的梦。',
  },
  {
    poem: 'また会う日\n桜はかならず\n咲くと言う',
    copy: '等到重逢的那天，樱花一定会再开。',
  },
];

function chooseNoteAnchors() {
  const candidates = [];
  for (const tree of trees.slice(0, 8)) {
    for (const p of tree.noteCandidates) {
      if (p.y > 3.25 && p.y < 5.15 && p.z > -27 && p.z < 21) {
        candidates.push({ position: p.clone(), tree: tree.id });
      }
    }
  }
  candidates.sort((a, b) => b.position.z - a.position.z);
  const chosen = [];
  const pools = [
    candidates.filter((c) => c.position.z > 3),
    candidates.filter((c) => c.position.z <= 3 && c.position.z > -12),
    candidates.filter((c) => c.position.z <= -12),
  ];
  for (const pool of pools) {
    if (pool.length) {
      chosen.push(pool[Math.floor(pool.length * 0.32)]);
    }
  }
  if (chosen.length < 3) {
    const fallbackZ = [10, -2, -14];
    for (let i = chosen.length; i < 3; i++) {
      const z = fallbackZ[i];
      const baseX = riverCenter(z) - riverHalfWidth(z) - 1.8;
      chosen.push({
        position: new THREE.Vector3(baseX + 1.0, 3.6 + i * 0.18, z),
        tree: Math.min(i, trees.length - 1),
      });
    }
  }
  return chosen.slice(0, 3);
}

const noteAnchors = chooseNoteAnchors();
const cameraInitial = new THREE.Vector3(1.4, 2.1, 21);
for (let i = 0; i < noteAnchors.length; i++) {
  const anchor = noteAnchors[i];
  const pivot = new THREE.Group();
  pivot.position.copy(anchor.position);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.64, 4), ropeMaterial);
  cord.position.y = -0.32;
  pivot.add(cord);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), ropeMaterial);
  bead.position.y = -0.63;
  pivot.add(bead);
  const cardGroup = new THREE.Group();
  cardGroup.position.y = -0.64;
  const yaw = Math.atan2(cameraInitial.x - anchor.position.x, cameraInitial.z - anchor.position.z);
  cardGroup.rotation.y = yaw;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.5), tagMaterial);
  card.position.y = -0.25;
  card.castShadow = true;
  card.receiveShadow = true;
  card.userData.clickType = 'note';
  card.userData.noteIndex = i;
  cardGroup.add(card);
  const hit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 1.05),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  );
  hit.position.y = -0.25;
  hit.userData.clickType = 'note';
  hit.userData.noteIndex = i;
  cardGroup.add(hit);
  pivot.add(cardGroup);
  pivot.userData.phase = i * 1.7;
  pivot.userData.baseRot = {
    z: (hash21(i, 9.1) - 0.5) * 0.08,
    x: (hash21(i, 3.7) - 0.5) * 0.06,
  };
  scene.add(pivot);
  notes.push({ pivot, card, hit, index: i });
}

/* ------------------------------------------------------------------ *
 *  warm glow sprites
 * ------------------------------------------------------------------ */

glowPointsMaterial = new THREE.PointsMaterial({
  size: 0.62,
  sizeAttenuation: true,
  map: glowTexture,
  transparent: true,
  opacity: theme.current.glowOpacity,
  vertexColors: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  alphaTest: 0.02,
  toneMapped: false,
});
{
  const positions = new Float32Array(glowPositions.length * 3);
  const colors = new Float32Array(glowPositions.length * 3);
  for (let i = 0; i < glowPositions.length; i++) {
    const item = glowPositions[i];
    positions[i * 3] = item.position.x;
    positions[i * 3 + 1] = item.position.y;
    positions[i * 3 + 2] = item.position.z;
    const intensity = item.scale * 0.8;
    colors[i * 3] = item.color.r * intensity;
    colors[i * 3 + 1] = item.color.g * intensity;
    colors[i * 3 + 2] = item.color.b * intensity;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geo, glowPointsMaterial);
  points.renderOrder = 8;
  points.frustumCulled = false;
  scene.add(points);
}

/* ------------------------------------------------------------------ *
 *  rain & spreading ripple rings
 * ------------------------------------------------------------------ */

const rippleCount = isSmall ? 62 : 112;
const rippleGeoBase = new THREE.PlaneGeometry(2, 2);
rippleGeoBase.rotateX(-Math.PI / 2);
const rippleGeometry = new THREE.InstancedBufferGeometry();
rippleGeometry.index = rippleGeoBase.index;
rippleGeometry.attributes.position = rippleGeoBase.attributes.position;
rippleGeometry.attributes.uv = rippleGeoBase.attributes.uv;
const rippleOffsets = new Float32Array(rippleCount * 3);
const rippleBirths = new Float32Array(rippleCount).fill(-1000);
const rippleScales = new Float32Array(rippleCount);
for (let i = 0; i < rippleCount; i++) {
  rippleOffsets[i * 3 + 1] = 0.055;
  rippleScales[i] = 0.6 + Math.random() * 0.7;
}
rippleGeometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(rippleOffsets, 3));
rippleGeometry.setAttribute('aBirth', new THREE.InstancedBufferAttribute(rippleBirths, 1));
rippleGeometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(rippleScales, 1));
rippleGeometry.instanceCount = rippleCount;

const rippleMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uOpacity: { value: 0.8 },
    uColor: { value: new THREE.Color(0xdceceb) },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
  vertexShader: /* glsl */`
    uniform float uTime;
    attribute vec3 aOffset;
    attribute float aBirth;
    attribute float aScale;
    varying vec2 vUv;
    varying float vFade;
    void main() {
      vUv = uv;
      float age = max(0.0, uTime - aBirth);
      float t = clamp(age / 1.5, 0.0, 1.0);
      float radius = (0.1 + t * 0.98) * aScale;
      vec3 p = position * radius + aOffset;
      vFade = pow(1.0 - t, 1.5);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;
    varying float vFade;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float ring = smoothstep(0.74, 0.88, r) * (1.0 - smoothstep(0.91, 0.99, r));
      float inner = smoothstep(0.36, 0.45, r) * (1.0 - smoothstep(0.47, 0.55, r)) * 0.34;
      float a = (ring + inner) * vFade * uOpacity;
      if (a < 0.004) discard;
      gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
    }
  `,
});
const rippleMesh = new THREE.Mesh(rippleGeometry, rippleMaterial);
rippleMesh.frustumCulled = false;
rippleMesh.renderOrder = 6;
scene.add(rippleMesh);

let rippleCursor = 0;
function spawnRipple(x, z, scale = 0.8, time = 0) {
  const idx = rippleCursor % rippleCount;
  rippleCursor++;
  rippleOffsets[idx * 3] = x;
  rippleOffsets[idx * 3 + 1] = 0.06;
  rippleOffsets[idx * 3 + 2] = z;
  rippleBirths[idx] = time;
  rippleScales[idx] = scale;
  rippleGeometry.attributes.aOffset.needsUpdate = true;
  rippleGeometry.attributes.aBirth.needsUpdate = true;
  rippleGeometry.attributes.aScale.needsUpdate = true;
}

function isOverWater(x, z) {
  return z > -112 && z < 28 && Math.abs(x - riverCenter(z)) < riverHalfWidth(z) - 0.08;
}

const rainCount = isSmall ? 250 : 500;
const rainDrops = [];
const rainPositions = new Float32Array(rainCount * 6);
{
  const rand = mulberry32(11831);
  for (let i = 0; i < rainCount; i++) {
    rainDrops.push({
      x: -26 + rand() * 52,
      y: rand() * 17,
      z: -60 + rand() * 90,
      speed: 11 + rand() * 12,
      length: 0.25 + rand() * 0.65,
      drift: 0.08 + rand() * 0.15,
      seed: rand(),
    });
  }
}
const rainGeometry = new THREE.BufferGeometry();
rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainMaterial = new THREE.LineBasicMaterial({
  color: 0xdce9ed,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  toneMapped: false,
});
const rainMesh = new THREE.LineSegments(rainGeometry, rainMaterial);
rainMesh.frustumCulled = false;
rainMesh.visible = false;
rainMesh.renderOrder = 7;
scene.add(rainMesh);

let rainTarget = 0;
let rainLevel = 0;

function updateRain(dt, time, uiDt = dt) {
  rainLevel = damp(rainLevel, rainTarget, 2.8, uiDt);
  rainMesh.visible = rainLevel > 0.012;
  rainMaterial.opacity = 0.29 * rainLevel;
  if (!rainMesh.visible) return;
  const positions = rainGeometry.attributes.position.array;
  for (let i = 0; i < rainCount; i++) {
    const drop = rainDrops[i];
    drop.y -= drop.speed * dt;
    drop.x += drop.drift * dt;
    if (drop.y < 0.02) {
      if (isOverWater(drop.x, drop.z) && drop.seed > 0.58) {
        spawnRipple(drop.x, drop.z, 0.42 + drop.seed * 0.55, time);
      }
      drop.y = 12 + Math.random() * 7;
      drop.x = -26 + Math.random() * 52;
      drop.z = -60 + Math.random() * 90;
      drop.speed = 11 + Math.random() * 12;
    }
    const o = i * 6;
    positions[o] = drop.x;
    positions[o + 1] = drop.y;
    positions[o + 2] = drop.z;
    positions[o + 3] = drop.x + 0.12;
    positions[o + 4] = drop.y - drop.length;
    positions[o + 5] = drop.z + 0.06;
  }
  rainGeometry.attributes.position.needsUpdate = true;
}

/* ------------------------------------------------------------------ *
 *  reusable burst petals
 * ------------------------------------------------------------------ */

const burstCount = isSmall ? 150 : 270;
const burstMesh = new THREE.InstancedMesh(petalGeometry, floatingPetalMaterial, burstCount);
burstMesh.frustumCulled = false;
burstMesh.castShadow = false;
const burstStates = [];
let burstCursor = 0;
{
  const rand = mulberry32(25411);
  const color = new THREE.Color();
  const dummy = new THREE.Object3D();
  dummy.scale.setScalar(0.0001);
  dummy.updateMatrix();
  for (let i = 0; i < burstCount; i++) {
    burstMesh.setMatrixAt(i, dummy.matrix);
    color.copy(flowerColor(rand));
    burstMesh.setColorAt(i, color);
    burstStates.push({
      active: false,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      rotation: new THREE.Euler(),
      spin: new THREE.Vector3(),
      life: 0,
      maxLife: 2,
      scale: 1,
    });
  }
  if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;
}
scene.add(burstMesh);

function emitBurst(origin, count, options = {}) {
  const spread = options.spread ?? 1.1;
  const strength = options.strength ?? 1;
  const upward = options.upward ?? 0.6;
  for (let n = 0; n < count; n++) {
    const idx = burstCursor % burstCount;
    burstCursor++;
    const state = burstStates[idx];
    state.active = true;
    state.life = 0;
    state.maxLife = 1.7 + Math.random() * 1.3;
    state.position.copy(origin).add(new THREE.Vector3(
      (Math.random() - 0.5) * spread * 2.2,
      (Math.random() - 0.5) * spread * 1.2,
      (Math.random() - 0.5) * spread * 2.2
    ));
    const angle = Math.random() * TAU;
    const speed = (0.2 + Math.random() * 0.7) * strength;
    state.velocity.set(
      Math.cos(angle) * speed,
      (0.15 + Math.random() * upward) * strength,
      Math.sin(angle) * speed
    );
    state.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
    state.spin.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    state.scale = 0.62 + Math.random() * 0.75;
  }
}

function updateBursts(dt) {
  const dummy = new THREE.Object3D();
  let any = false;
  for (let i = 0; i < burstStates.length; i++) {
    const state = burstStates[i];
    if (!state.active) continue;
    any = true;
    state.life += dt;
    const t = state.life / state.maxLife;
    if (t >= 1) {
      state.active = false;
      dummy.position.set(0, -30, 0);
      dummy.scale.setScalar(0.0001);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      burstMesh.setMatrixAt(i, dummy.matrix);
      continue;
    }
    state.velocity.y -= 1.15 * dt;
    state.velocity.multiplyScalar(1 - dt * 0.28);
    state.position.addScaledVector(state.velocity, dt);
    state.rotation.x += state.spin.x * dt;
    state.rotation.y += state.spin.y * dt;
    state.rotation.z += state.spin.z * dt;
    dummy.position.copy(state.position);
    dummy.rotation.copy(state.rotation);
    dummy.scale.setScalar(state.scale * (1 - smoothstep(0.82, 1, t)));
    dummy.updateMatrix();
    burstMesh.setMatrixAt(i, dummy.matrix);
  }
  if (any) burstMesh.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------------ *
 *  floating wish lanterns
 * ------------------------------------------------------------------ */

const wishShadeMaterials = {
  peace: new THREE.MeshStandardMaterial({
    map: lanternTexture,
    emissiveMap: lanternTexture,
    emissive: 0xffb45f,
    emissiveIntensity: 2.4,
    color: 0xffe4b0,
    roughness: 0.86,
    side: THREE.DoubleSide,
  }),
  bond: new THREE.MeshStandardMaterial({
    map: lanternTexture,
    emissiveMap: lanternTexture,
    emissive: 0xff9f8e,
    emissiveIntensity: 2.3,
    color: 0xf7c6ce,
    roughness: 0.86,
    side: THREE.DoubleSide,
  }),
  spring: new THREE.MeshStandardMaterial({
    map: lanternTexture,
    emissiveMap: lanternTexture,
    emissive: 0xffc57d,
    emissiveIntensity: 2.2,
    color: 0xffe9c8,
    roughness: 0.86,
    side: THREE.DoubleSide,
  }),
};
const wishLabels = {
  peace: '平安',
  bond: '良縁',
  spring: '春待',
};
const wishTagMaterials = {};
for (const [key, label] of Object.entries(wishLabels)) {
  const c = makeCanvas(128, 200);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6ead4';
  ctx.fillRect(0, 0, 128, 200);
  ctx.strokeStyle = 'rgba(130,92,73,0.38)';
  ctx.strokeRect(7, 7, 114, 186);
  ctx.fillStyle = 'rgba(91,69,57,0.78)';
  ctx.textAlign = 'center';
  ctx.font = '36px "Yu Mincho", "Hiragino Mincho ProN", serif';
  ctx.fillText(label[0], 64, 85);
  ctx.fillText(label[1], 64, 135);
  ctx.fillStyle = 'rgba(155,74,82,0.7)';
  ctx.font = '16px serif';
  ctx.fillText('願', 64, 176);
  wishTagMaterials[key] = new THREE.MeshStandardMaterial({
    map: makeTexture(c, { wrap: THREE.ClampToEdgeWrapping }),
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
}

const wishLanterns = [];
const wishLanternsGroup = new THREE.Group();
scene.add(wishLanternsGroup);

function buildWishLantern() {
  const group = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.38, 0.06, 20), woodMaterial);
  tray.position.y = 0.045;
  tray.castShadow = true;
  group.add(tray);
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 5, 24), darkWoodMaterial);
  trayRim.rotation.x = Math.PI / 2;
  trayRim.position.y = 0.08;
  group.add(trayRim);

  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.335, 0.48, 4, 1, true), wishShadeMaterials.peace);
  shade.position.y = 0.36;
  shade.rotation.y = Math.PI / 4;
  group.add(shade);

  for (const rx of [-0.28, 0.28]) {
    for (const rz of [-0.28, 0.28]) {
      addCylinder(group, 0.013, 0.016, 0.56, 5, bambooMaterial, rx, 0.37, rz);
    }
  }
  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.011, 4, 4), bambooMaterial);
  topRim.rotation.x = Math.PI / 2;
  topRim.rotation.z = Math.PI / 4;
  topRim.position.y = 0.63;
  group.add(topRim);
  const bottomRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.011, 4, 4), bambooMaterial);
  bottomRim.rotation.x = Math.PI / 2;
  bottomRim.rotation.z = Math.PI / 4;
  bottomRim.position.y = 0.13;
  group.add(bottomRim);

  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.06, 0.13, 10),
    new THREE.MeshStandardMaterial({ color: 0xf0d9ab, roughness: 0.78, emissive: 0xff9c42, emissiveIntensity: 0.4 })
  );
  candle.position.y = 0.17;
  group.add(candle);

  const flame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffa749,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  flame.scale.set(0.22, 0.34, 1);
  flame.position.y = 0.28;
  group.add(flame);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffb363,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  glow.scale.set(1.7, 1.7, 1);
  glow.position.y = 0.36;
  group.add(glow);

  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.26), wishTagMaterials.peace);
  tag.position.set(0.37, 0.41, 0);
  tag.rotation.y = 0.15;
  group.add(tag);
  const tagString = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.13, 4), ropeMaterial);
  tagString.position.set(0.34, 0.55, 0);
  tagString.rotation.z = -0.08;
  group.add(tagString);

  group.visible = false;
  wishLanternsGroup.add(group);
  return { group, shade, tag, glow, flame, state: null };
}

for (let i = 0; i < 4; i++) {
  const lantern = buildWishLantern();
  lantern.state = { active: false, z: 0, speed: 0, phase: 0, wish: 'peace', age: 0, rippleTimer: 0 };
  wishLanterns.push(lantern);
}

function releaseWishLantern(wish) {
  let lantern = wishLanterns.find((l) => !l.state.active);
  if (!lantern) {
    lantern = wishLanterns.reduce((oldest, l) => (l.state.age > oldest.state.age ? l : oldest), wishLanterns[0]);
  }
  lantern.shade.material = wishShadeMaterials[wish] || wishShadeMaterials.peace;
  lantern.tag.material = wishTagMaterials[wish] || wishTagMaterials.peace;
  const state = lantern.state;
  state.active = true;
  state.z = 5.35;
  state.speed = 0.76 + Math.random() * 0.16;
  state.phase = Math.random() * TAU;
  state.wish = wish;
  state.age = 0;
  state.rippleTimer = 0.8;
  lantern.group.position.set(
    riverCenter(state.z) - riverHalfWidth(state.z) * 0.74,
    0.08,
    state.z
  );
  lantern.group.visible = true;
  lantern.group.scale.setScalar(0.9);
  spawnRipple(lantern.group.position.x, state.z, 0.55, elapsedTime);
  emitBurst(new THREE.Vector3(lantern.group.position.x, 0.5, state.z), 22, { spread: 0.75, strength: 0.55, upward: 0.8 });
  showToast('愿灯已放流 · 缓缓漂向桥下');
}

function updateWishLanterns(dt, time) {
  for (const lantern of wishLanterns) {
    const state = lantern.state;
    if (!state.active) continue;
    state.age += dt;
    state.z -= state.speed * dt;
    const center = riverCenter(state.z);
    const half = riverHalfWidth(state.z);
    const nearBridge = clamp((state.z + 32.5) / 38, 0, 1);
    const lane = lerp(0.24, 0.74, nearBridge);
    const x = center - half * lane + Math.sin(time * 0.5 + state.phase) * 0.07;
    const fadeIn = smoothstep(0, 0.3, state.age);
    const visibility = smoothstep(-84, -72, state.z);
    const scale = (0.9 + fadeIn * 0.1) * visibility;
    lantern.group.position.set(x, 0.09 + Math.sin(time * 1.2 + state.phase) * 0.022, state.z);
    lantern.group.rotation.y = Math.sin(time * 0.34 + state.phase) * 0.15 + Math.cos((state.z + 4) * 0.04) * 0.1;
    lantern.group.rotation.z = Math.sin(time * 1.05 + state.phase) * 0.018;
    lantern.group.scale.setScalar(Math.max(0.001, scale));

    const glowBase = 0.35 + theme.current.glowOpacity * 0.4;
    lantern.glow.material.opacity = glowBase * fadeIn * visibility;
    lantern.flame.material.opacity = (0.78 + Math.sin(time * 8 + state.phase) * 0.12) * fadeIn * visibility;

    state.rippleTimer -= dt;
    if (state.rippleTimer <= 0 && state.z > -35) {
      spawnRipple(x, state.z, 0.34, time);
      state.rippleTimer = 1.4 + Math.random() * 1.4;
    }

    if (state.z < -83) {
      state.active = false;
      lantern.group.visible = false;
    }
  }
}

/* ------------------------------------------------------------------ *
 *  main clock & camera controls
 * ------------------------------------------------------------------ */

const clock = new THREE.Clock();
let elapsedTime = 0;

const orbit = {
  target: new THREE.Vector3(1.1, 0.55, -7.5),
  radius: 28.5,
  desiredRadius: 28.5,
  theta: 0.035,
  desiredTheta: 0.035,
  phi: 1.5,
  desiredPhi: 1.5,
  minTheta: -0.38,
  maxTheta: 0.38,
  minPhi: 0.38,
  maxPhi: 1.53,
  minRadius: 10.5,
  maxRadius: 34,
};

function updateCamera(dt) {
  orbit.radius = damp(orbit.radius, orbit.desiredRadius, 6, dt);
  orbit.theta = damp(orbit.theta, orbit.desiredTheta, 7, dt);
  orbit.phi = damp(orbit.phi, orbit.desiredPhi, 7, dt);
  const sinPhi = Math.sin(orbit.phi);
  const x = orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta);
  const y = orbit.target.y + orbit.radius * Math.cos(orbit.phi);
  const z = orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta);
  camera.position.set(x, Math.max(0.85, y), z);
  camera.lookAt(orbit.target);
}

updateCamera(0.016);

/* ------------------------------------------------------------------ *
 *  spring postcard — a small second scene with a real 3D seal
 * ------------------------------------------------------------------ */

const POSTCARD = {
  w: 1200,
  h: 750,
  cardW: 3.2,
  cardH: 2.0,
  postmarkPx: 300,
  postmarkX: 958,
  postmarkY: 596,
};

function drawPostcardArt() {
  const { w, h } = POSTCARD;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = mulberry32(20260405);
  const serif = '"Songti SC", "STSong", "SimSun", "Yu Mincho", "MS Mincho", serif';
  const sans = '"Avenir Next", "Helvetica Neue", "Segoe UI", sans-serif';

  ctx.fillStyle = '#f7efe2';
  ctx.fillRect(0, 0, w, h);

  const warm = ctx.createRadialGradient(w * 0.68, h * 0.34, 30, w * 0.68, h * 0.34, w * 0.74);
  warm.addColorStop(0, 'rgba(255, 246, 233, 0.95)');
  warm.addColorStop(0.55, 'rgba(250, 235, 220, 0.45)');
  warm.addColorStop(1, 'rgba(237, 220, 203, 0.5)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 2600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(120, 88, 74, 0.045)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, 0.7 + rand() * 1.2, 0.7 + rand() * 1.2);
  }

  ctx.strokeStyle = 'rgba(133, 74, 84, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(30, 30, w - 60, h - 60);
  ctx.strokeStyle = 'rgba(133, 74, 84, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(41, 41, w - 82, h - 82);

  // header
  ctx.fillStyle = 'rgba(126, 70, 79, 0.86)';
  ctx.font = `500 11px ${sans}`;
  ctx.letterSpacing = '5px';
  ctx.fillText('SPRING POSTCARD', 82, 92);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = '#4d3f40';
  ctx.font = `600 54px ${serif}`;
  ctx.fillText('樱花落下的河畔', 78, 158);

  ctx.fillStyle = 'rgba(126, 70, 79, 0.82)';
  ctx.font = `400 21px ${serif}`;
  ctx.letterSpacing = '7px';
  ctx.fillText('桜の舞う川辺', 82, 196);
  ctx.letterSpacing = '0px';

  ctx.strokeStyle = 'rgba(133, 74, 84, 0.38)';
  ctx.beginPath();
  ctx.moveTo(82, 220);
  ctx.lineTo(300, 220);
  ctx.stroke();

  ctx.fillStyle = 'rgba(90, 74, 72, 0.78)';
  ctx.font = `400 14px ${serif}`;
  ctx.fillText('一川春水，半岸花影。', 82, 248);

  // pale spring wash behind the miniature
  ctx.save();
  const sky = ctx.createLinearGradient(0, 255, 0, 500);
  sky.addColorStop(0, 'rgba(250, 218, 214, 0.5)');
  sky.addColorStop(0.55, 'rgba(250, 233, 221, 0.28)');
  sky.addColorStop(1, 'rgba(228, 237, 232, 0.12)');
  ctx.fillStyle = sky;
  ctx.fillRect(64, 258, w - 128, 300);

  ctx.filter = 'blur(16px)';
  for (let i = 0; i < 16; i++) {
    const x = 90 + rand() * 740;
    const y = 300 + rand() * 150;
    const r = 32 + rand() * 68;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(247, 196, 199, ${0.16 + rand() * 0.2})`);
    g.addColorStop(1, 'rgba(247, 196, 199, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();

  // distant blossom masses — layered petal clusters rather than flat blobs
  const blossomMass = (cx, cy, rx, ry, density = 80) => {
    ctx.save();
    ctx.translate(cx, cy);
    const wash = ctx.createRadialGradient(0, 0, 6, 0, 0, Math.max(rx, ry));
    wash.addColorStop(0, 'rgba(240, 184, 192, 0.78)');
    wash.addColorStop(0.55, 'rgba(242, 192, 198, 0.4)');
    wash.addColorStop(1, 'rgba(242, 192, 198, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.scale(1, ry / rx);
    for (let i = 0; i < density; i++) {
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * rx;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const s = 4 + rand() * 12;
      const tone = rand();
      ctx.fillStyle = tone < 0.26
        ? 'rgba(253, 243, 237, 0.92)'
        : tone < 0.66
          ? 'rgba(246, 207, 210, 0.88)'
          : 'rgba(228, 171, 183, 0.8)';
      ctx.beginPath();
      ctx.arc(x, y, s, 0, TAU);
      ctx.fill();
      if (tone > 0.62) {
        ctx.fillStyle = 'rgba(151, 103, 117, 0.24)';
        ctx.beginPath();
        ctx.arc(x + s * 0.2, y + s * 0.24, s * 0.38, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  };
  blossomMass(176, 336, 176, 112, 150);
  blossomMass(322, 314, 118, 84, 95);
  blossomMass(1006, 332, 178, 116, 155);
  blossomMass(862, 312, 112, 82, 95);
  blossomMass(704, 332, 92, 52, 55);

  // branches
  ctx.strokeStyle = 'rgba(83, 59, 52, 0.68)';
  ctx.lineCap = 'round';
  const branch = (pts, width) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  branch([[92, 432], [142, 396], [188, 372], [248, 350]], 5.4);
  branch([[188, 372], [230, 330], [262, 302]], 2.2);
  branch([[248, 350], [304, 326], [348, 322]], 1.6);
  branch([[1088, 430], [1032, 392], [986, 364], [936, 350]], 5);
  branch([[986, 364], [940, 328], [914, 304]], 2);
  branch([[1002, 350], [976, 326]], 1.4);

  // little foreground blossom sprigs
  blossomMass(258, 318, 54, 42, 26);
  blossomMass(336, 318, 40, 30, 18);
  blossomMass(930, 328, 50, 38, 24);
  blossomMass(990, 320, 58, 40, 26);


  // river — wide in front, narrowing into the distance
  const river = new Path2D();
  river.moveTo(232, 604);
  river.bezierCurveTo(330, 548, 372, 470, 430, 406);
  river.lineTo(774, 406);
  river.bezierCurveTo(832, 470, 892, 548, 1038, 604);
  river.bezierCurveTo(840, 638, 430, 638, 232, 604);
  river.closePath();
  const water = ctx.createLinearGradient(0, 400, 0, 635);
  water.addColorStop(0, '#c9d8d8');
  water.addColorStop(0.4, '#b6cdcf');
  water.addColorStop(1, '#9fbcc2');
  ctx.fillStyle = water;
  ctx.fill(river);

  ctx.save();
  ctx.clip(river);
  ctx.filter = 'blur(3px)';
  for (let i = 0; i < 26; i++) {
    const y = 424 + rand() * 198;
    const width = 24 + rand() * 130;
    const x = 350 + rand() * 520;
    ctx.strokeStyle = `rgba(250, 247, 239, ${0.1 + rand() * 0.22})`;
    ctx.lineWidth = 1 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x - width / 2, y);
    ctx.quadraticCurveTo(x, y + (rand() - 0.5) * 5, x + width / 2, y);
    ctx.stroke();
  }
  const reflect = ctx.createLinearGradient(0, 430, 0, 635);
  reflect.addColorStop(0, 'rgba(246, 205, 204, 0.5)');
  reflect.addColorStop(0.5, 'rgba(243, 205, 203, 0.18)');
  reflect.addColorStop(1, 'rgba(235, 197, 197, 0)');
  ctx.fillStyle = reflect;
  ctx.fillRect(300, 400, 640, 240);
  ctx.restore();

  // bridge
  ctx.strokeStyle = 'rgba(110, 78, 63, 0.9)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(622, 421);
  ctx.quadraticCurveTo(700, 360, 780, 358);
  ctx.quadraticCurveTo(858, 357, 936, 421);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(94, 68, 57, 0.66)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(624, 404);
  ctx.quadraticCurveTo(700, 340, 780, 338);
  ctx.quadraticCurveTo(856, 338, 934, 404);
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = lerp(636, 922, t);
    const y = 420 - Math.sin(t * Math.PI) * 58;
    ctx.strokeStyle = 'rgba(112, 79, 63, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 16);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(88, 64, 55, 0.8)';
  ctx.lineWidth = 4;
  for (const x of [660, 900]) {
    ctx.beginPath();
    ctx.moveTo(x, 432);
    ctx.lineTo(x - 3, 500);
    ctx.stroke();
  }

  // foreground shore
  ctx.fillStyle = 'rgba(224, 207, 187, 0.9)';
  ctx.beginPath();
  ctx.moveTo(64, 608);
  ctx.bezierCurveTo(220, 586, 300, 622, 430, 640);
  ctx.lineTo(64, 640);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1136, 606);
  ctx.bezierCurveTo(1000, 588, 920, 624, 790, 640);
  ctx.lineTo(1136, 640);
  ctx.closePath();
  ctx.fill();

  // petals over the illustration
  for (let i = 0; i < 32; i++) {
    const x = 90 + rand() * 1000;
    const y = 300 + rand() * 330;
    const s = 1.6 + rand() * 3.4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * TAU);
    ctx.fillStyle = `rgba(245, 203, 205, ${0.3 + rand() * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.62, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // postmark-free writing area
  ctx.fillStyle = 'rgba(126, 70, 79, 0.55)';
  ctx.font = `400 11px ${sans}`;
  ctx.letterSpacing = '3px';
  ctx.fillText('A NOTE FROM THE RIVERBANK', 80, 682);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = 'rgba(80, 66, 64, 0.76)';
  ctx.font = `400 17px ${serif}`;
  ctx.fillText('二〇二六年 · 春', 80, 710);

  // vertical side line
  ctx.save();
  ctx.translate(1144, 232);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(126, 70, 79, 0.6)';
  ctx.font = `400 13px ${serif}`;
  ctx.letterSpacing = '6px';
  ctx.fillText('春をほどく', 0, 0);
  ctx.restore();

  // small corner seal
  ctx.fillStyle = 'rgba(155, 68, 80, 0.86)';
  ctx.fillRect(1080, 660, 34, 34);
  ctx.fillStyle = 'rgba(252, 243, 231, 0.94)';
  ctx.font = `600 19px ${serif}`;
  ctx.fillText('桜', 1088, 685);

  return c;
}

function drawPostmarkArt() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const serif = '"Songti SC", "STSong", "SimSun", "Yu Mincho", "MS Mincho", serif';
  const ink = 'rgba(139, 63, 75, 0.92)';
  const rand = mulberry32(7781);

  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.07);

  ctx.strokeStyle = ink;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, 206, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 184, 0, TAU);
  ctx.stroke();

  const arcText = (text, radius, center, spread, sizePx) => {
    ctx.save();
    ctx.font = `500 ${sizePx}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const chars = [...text];
    for (let i = 0; i < chars.length; i++) {
      const a = center + (i / (chars.length - 1) - 0.5) * spread;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -radius);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };
  arcText('SAKURA RIVERSIDE', 160, -Math.PI / 2, 2.35, 20);
  arcText('2026 · SPRING', 160, Math.PI / 2, 1.95, 19);

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-118, 0);
  ctx.lineTo(-42, 0);
  ctx.moveTo(42, 0);
  ctx.lineTo(118, 0);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 108px ${serif}`;
  ctx.fillText('桜', 0, -6);
  ctx.font = `400 17px ${serif}`;
  ctx.letterSpacing = '5px';
  ctx.fillText('春の便り', 0, 68);
  ctx.letterSpacing = '0px';

  for (let i = 0; i < 130; i++) {
    const a = rand() * TAU;
    const r = 30 + rand() * 180;
    ctx.fillStyle = `rgba(139, 63, 75, ${0.05 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 0.5 + rand() * 1.6, 0, TAU);
    ctx.fill();
  }

  return c;
}

function drawSealFaceArt() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const serif = '"Songti SC", "STSong", "SimSun", "Yu Mincho", "MS Mincho", serif';
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#a63f4d';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 241, 233, 0.82)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 99, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 244, 235, 0.96)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 104px ${serif}`;
  ctx.fillText('桜', 128, 118);
  ctx.font = `400 22px ${serif}`;
  ctx.letterSpacing = '7px';
  ctx.fillText('春', 128, 190);
  return c;
}

const postcard = {
  initialized: false,
  active: false,
  time: 0,
  startAt: 0,
  stamped: false,
  finished: false,
  stage: document.getElementById('postcardStage'),
  statusEl: document.getElementById('postcardStatus'),
  saveBtn: document.getElementById('savePostcard'),
  renderer: null,
  scene: null,
  camera: null,
  stamp: null,
  postmark: null,
  impactRing: null,
  cardCanvas: null,
  postmarkCanvas: null,
  petals: null,
  petalStates: [],
  table: null,
};

function buildPostcardScene() {
  if (postcard.initialized) return;
  postcard.initialized = true;

  const stage = postcard.stage;
  const loading = stage.querySelector('.postcard-loading');
  if (loading) loading.remove();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  postcard.renderer = renderer;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc9b09b, 6.5, 13);
  postcard.scene = scene;

  const camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.1, 40);
  camera.position.set(0, 2.62, 2.62);
  camera.lookAt(0.02, 0.02, 0.05);
  postcard.camera = camera;

  const hemi = new THREE.HemisphereLight(0xfff6e9, 0x76594d, 1.15);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xfff4e8, 0.38);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xfff2df, 2.45);
  key.position.set(2.6, 5.2, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(isSmall ? 1024 : 1536, isSmall ? 1024 : 1536);
  key.shadow.camera.left = -4.2;
  key.shadow.camera.right = 4.2;
  key.shadow.camera.top = 4.2;
  key.shadow.camera.bottom = -4.2;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 14;
  key.shadow.bias = -0.0008;
  scene.add(key);
  const rim = new THREE.PointLight(0xffb984, 12, 8, 2);
  rim.position.set(-2.8, 2.2, 1.4);
  scene.add(rim);

  // table cloth
  const tableCanvas = makeCanvas(512, 512);
  const tctx = tableCanvas.getContext('2d');
  const grad = tctx.createRadialGradient(256, 226, 30, 256, 256, 330);
  grad.addColorStop(0, '#ddc6ad');
  grad.addColorStop(0.55, '#c9ac92');
  grad.addColorStop(1, '#a1806d');
  tctx.fillStyle = grad;
  tctx.fillRect(0, 0, 512, 512);
  const tr = mulberry32(9120);
  for (let i = 0; i < 5200; i++) {
    tctx.fillStyle = tr() < 0.5 ? 'rgba(255, 246, 230, 0.06)' : 'rgba(83, 57, 44, 0.05)';
    tctx.fillRect(tr() * 512, tr() * 512, 1 + tr() * 2, 1 + tr() * 2);
  }
  const tableTexture = new THREE.CanvasTexture(tableCanvas);
  tableTexture.colorSpace = THREE.SRGBColorSpace;
  tableTexture.anisotropy = textureAnisotropy;
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15),
    new THREE.MeshStandardMaterial({ map: tableTexture, roughness: 1, metalness: 0 })
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.026;
  table.receiveShadow = true;
  scene.add(table);
  postcard.table = table;

  // postcard body
  postcard.cardCanvas = drawPostcardArt();
  postcard.postmarkCanvas = drawPostmarkArt();
  const cardTexture = new THREE.CanvasTexture(postcard.cardCanvas);
  cardTexture.colorSpace = THREE.SRGBColorSpace;
  cardTexture.anisotropy = textureAnisotropy;

  const cardGroup = new THREE.Group();
  cardGroup.rotation.x = -0.012;
  scene.add(cardGroup);

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(POSTCARD.cardW + 0.05, 0.025, POSTCARD.cardH + 0.05),
    new THREE.MeshStandardMaterial({ color: 0xe9dcc8, roughness: 0.94 })
  );
  backing.position.y = -0.012;
  backing.castShadow = true;
  backing.receiveShadow = true;
  cardGroup.add(backing);

  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(POSTCARD.cardW, POSTCARD.cardH),
    new THREE.MeshStandardMaterial({ map: cardTexture, roughness: 0.94, metalness: 0 })
  );
  card.rotation.x = -Math.PI / 2;
  card.position.y = 0.003;
  card.receiveShadow = true;
  cardGroup.add(card);
  postcard.card = card;

  const postmarkTexture = new THREE.CanvasTexture(postcard.postmarkCanvas);
  postmarkTexture.colorSpace = THREE.SRGBColorSpace;
  postmarkTexture.anisotropy = textureAnisotropy;
  const postmark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.78),
    new THREE.MeshBasicMaterial({
      map: postmarkTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    })
  );
  postmark.rotation.x = -Math.PI / 2;
  postmark.rotation.z = -0.07;
  postmark.position.set(
    (POSTCARD.postmarkX / POSTCARD.w - 0.5) * POSTCARD.cardW,
    0.005,
    (POSTCARD.postmarkY / POSTCARD.h - 0.5) * POSTCARD.cardH
  );
  postmark.visible = false;
  cardGroup.add(postmark);
  postcard.postmark = postmark;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.38, 48),
    new THREE.MeshBasicMaterial({
      color: 0xa44652,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(postmark.position);
  ring.position.y = 0.007;
  ring.visible = false;
  cardGroup.add(ring);
  postcard.impactRing = ring;

  // seal
  const sealCanvas = drawSealFaceArt();
  const sealTexture = new THREE.CanvasTexture(sealCanvas);
  sealTexture.colorSpace = THREE.SRGBColorSpace;
  sealTexture.anisotropy = textureAnisotropy;

  const stamp = new THREE.Group();
  const stampWood = new THREE.MeshStandardMaterial({
    color: 0x76543e,
    map: woodTexture,
    roughness: 0.58,
    metalness: 0.05,
  });
  const lacquer = new THREE.MeshStandardMaterial({
    color: 0x8e3845,
    roughness: 0.34,
    metalness: 0.16,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.13, 36), stampWood);
  base.position.y = 0.065;
  base.castShadow = true;
  stamp.add(base);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.015, 8, 40), lacquer);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.132;
  stamp.add(band);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.098, 0.36, 22), stampWood);
  neck.position.y = 0.31;
  neck.castShadow = true;
  stamp.add(neck);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 22), lacquer);
  collar.position.y = 0.155;
  stamp.add(collar);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.098, 20, 14), lacquer);
  knob.scale.y = 0.82;
  knob.position.y = 0.505;
  knob.castShadow = true;
  stamp.add(knob);
  const sealFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.205, 40),
    new THREE.MeshStandardMaterial({ map: sealTexture, roughness: 0.72, metalness: 0 })
  );
  sealFace.rotation.x = Math.PI / 2;
  sealFace.position.y = 0.002;
  stamp.add(sealFace);

  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 32),
    new THREE.MeshBasicMaterial({
      color: 0x4f3228,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.004;
  contact.visible = false;
  cardGroup.add(contact);
  postcard.contact = contact;

  stamp.position.set(1.28, 1.18, 0.72);
  stamp.rotation.set(0.03, -0.24, 0.1);
  scene.add(stamp);
  postcard.stamp = stamp;

  // petals resting on the table, plus a few drifting
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xf3c4c8,
    roughness: 0.9,
    side: THREE.DoubleSide,
    emissive: 0x2c161d,
    emissiveIntensity: 0.16,
  });
  const petals = new THREE.InstancedMesh(petalGeometry, petalMat, 18);
  petals.frustumCulled = false;
  petals.receiveShadow = true;
  postcard.petalStates = [];
  const prand = mulberry32(44120);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 18; i++) {
    const floating = i >= 12;
    const state = floating
      ? {
          floating: true,
          pos: new THREE.Vector3(-1.8 + prand() * 3.6, 0.7 + prand() * 1.6, -0.9 + prand() * 1.9),
          speed: 0.12 + prand() * 0.14,
          phase: prand() * TAU,
          spin: (prand() - 0.5) * 1.6,
          scale: 0.16 + prand() * 0.1,
        }
      : {
          floating: false,
          pos: new THREE.Vector3(-2.2 + prand() * 4.4, 0.003, -1.45 + prand() * 2.9),
          speed: 0,
          phase: prand() * TAU,
          spin: 0,
          scale: 0.16 + prand() * 0.12,
          rotY: prand() * TAU,
        };
    postcard.petalStates.push(state);
    dummy.position.copy(state.pos);
    dummy.rotation.set(state.floating ? 0.4 : -Math.PI / 2, state.rotY || 0, state.floating ? 0.2 : 0);
    dummy.scale.setScalar(state.scale);
    dummy.updateMatrix();
    petals.setMatrixAt(i, dummy.matrix);
  }
  petals.instanceMatrix.needsUpdate = true;
  scene.add(petals);
  postcard.petals = petals;

  resizePostcard();
}

function resizePostcard() {
  if (!postcard.renderer) return;
  const stage = postcard.stage;
  const width = Math.max(320, stage.clientWidth);
  const height = Math.max(220, stage.clientHeight);
  postcard.renderer.setSize(width, height, false);
  postcard.camera.aspect = width / height;
  postcard.camera.updateProjectionMatrix();
}

function resetPostcard() {
  postcard.time = 0;
  postcard.startAt = performance.now();
  postcard.stamped = false;
  postcard.finished = false;
  postcard.saveBtn.disabled = true;
  postcard.statusEl.textContent = '印章落下的那一刻，春天就被记住了。';
  if (postcard.postmark) {
    postcard.postmark.visible = false;
    postcard.postmark.material.opacity = 0;
    postcard.postmark.scale.setScalar(1);
  }
  if (postcard.impactRing) {
    postcard.impactRing.visible = false;
    postcard.impactRing.material.opacity = 0;
  }
  if (postcard.contact) postcard.contact.visible = false;
  if (postcard.stamp) {
    postcard.stamp.position.set(1.28, 1.18, 0.72);
    postcard.stamp.rotation.set(0.03, -0.24, 0.1);
    postcard.stamp.scale.set(1, 1, 1);
  }
}

function openPostcard() {
  openModal('postcardModal');
  buildPostcardScene();
  resetPostcard();
  postcard.active = true;
  requestAnimationFrame(() => {
    resizePostcard();
    postcard.renderer.render(postcard.scene, postcard.camera);
  });
}

function closePostcard() {
  postcard.active = false;
}

function updatePostcard(dt, time) {
  if (!postcard.active || !postcard.renderer) return;
  postcard.time = (performance.now() - postcard.startAt) / 1000;
  const t = postcard.time;
  const stamp = postcard.stamp;
  const pressTime = 0.95;

  if (t < pressTime) {
    const k = easeInCubic(clamp(t / pressTime, 0, 1));
    stamp.position.set(lerp(1.28, 0.955, k), lerp(1.18, 0.018, k), lerp(0.72, 0.6, k));
    stamp.rotation.set(lerp(0.03, 0.0, k), lerp(-0.24, 0.0, k), lerp(0.1, 0.0, k));
    stamp.scale.set(1, 1, 1);
  } else if (!postcard.stamped) {
    postcard.stamped = true;
    stamp.position.set(0.955, 0.018, 0.6);
    stamp.rotation.set(0, 0, 0);
    postcard.postmark.visible = true;
    postcard.impactRing.visible = true;
    postcard.contact.visible = true;
    postcard.statusEl.textContent = '印章落下 · 春意被轻轻按进纸里……';
    const p = postcard.postmark.position;
    emitBurst(new THREE.Vector3(p.x, 0.16, p.z), 16, { spread: 0.32, strength: 0.24, upward: 0.45 });
  }

  if (t >= pressTime) {
    const pressed = t - pressTime;
    const fade = clamp(pressed / 0.16, 0, 1);
    postcard.postmark.material.opacity = fade * 0.94;
    postcard.postmark.scale.setScalar(lerp(1.12, 1, smoothstep(0, 1, fade)));
    postcard.contact.material.opacity = 0.24 * (1 - clamp(pressed / 0.45, 0, 1));
    if (pressed > 0.45) postcard.contact.visible = false;

    if (postcard.impactRing.visible) {
      const rk = clamp(pressed / 0.55, 0, 1);
      postcard.impactRing.scale.setScalar(lerp(0.55, 1.65, rk));
      postcard.impactRing.material.opacity = (1 - rk) * 0.32;
      if (rk >= 1) postcard.impactRing.visible = false;
    }

    if (t >= 1.9) {
      const lift = clamp((t - 1.9) / 0.95, 0, 1);
      const e = easeOutCubic(lift);
      stamp.position.set(lerp(0.955, 1.22, e), lerp(0.018, 1.05, e), lerp(0.6, 0.82, e));
      stamp.rotation.set(lerp(0, 0.04, e), lerp(0, -0.3, e), lerp(0, 0.12, e));
      if (!postcard.finished && lift >= 0.98) {
        postcard.finished = true;
        postcard.saveBtn.disabled = false;
        postcard.statusEl.textContent = '邮戳已落在右下角 · 可以保存这张春日明信片了。';
        showToast('春日明信片已经盖好邮戳');
      }
    }
  }

  // gentle petal drift inside the postcard scene
  if (postcard.petals) {
    const dummy = new THREE.Object3D();
    let changed = false;
    for (let i = 0; i < postcard.petalStates.length; i++) {
      const s = postcard.petalStates[i];
      if (!s.floating) continue;
      s.pos.y -= s.speed * dt;
      s.pos.x += Math.sin(time * 0.6 + s.phase) * 0.055 * dt;
      s.pos.z += Math.cos(time * 0.45 + s.phase) * 0.04 * dt;
      if (s.pos.y < 0.01) {
        s.pos.y = 1.5 + Math.random() * 0.9;
        s.pos.x = -1.8 + Math.random() * 3.6;
        s.pos.z = -0.9 + Math.random() * 1.9;
      }
      dummy.position.copy(s.pos);
      dummy.rotation.set(time * 0.9 + s.phase, s.spin + time * 0.4, Math.sin(time * 1.1 + s.phase) * 0.7);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      postcard.petals.setMatrixAt(i, dummy.matrix);
      changed = true;
    }
    if (changed) postcard.petals.instanceMatrix.needsUpdate = true;
  }

  postcard.renderer.render(postcard.scene, postcard.camera);
}

function savePostcard() {
  if (!postcard.stamped || !postcard.cardCanvas) return;
  const out = makeCanvas(POSTCARD.w, POSTCARD.h);
  const ctx = out.getContext('2d');
  ctx.drawImage(postcard.cardCanvas, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.translate(POSTCARD.postmarkX, POSTCARD.postmarkY);
  ctx.rotate(-0.07);
  ctx.drawImage(
    postcard.postmarkCanvas,
    -POSTCARD.postmarkPx / 2,
    -POSTCARD.postmarkPx / 2,
    POSTCARD.postmarkPx,
    POSTCARD.postmarkPx
  );
  ctx.restore();

  out.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sakura-riverside-postcard.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('明信片已保存为图片');
  }, 'image/png');
}

postcard.saveBtn.addEventListener('click', savePostcard);
window.addEventListener('resize', () => {
  if (postcard.active) resizePostcard();
});

/* ------------------------------------------------------------------ *
 *  page chrome & dialogs
 * ------------------------------------------------------------------ */

let toastTimer = 0;
function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), 2800);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('is-open');
  el.setAttribute('aria-hidden', 'false');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('is-open');
  el.setAttribute('aria-hidden', 'true');
  if (id === 'postcardModal') closePostcard();
}

document.querySelectorAll('[data-close]').forEach((el) => {
  el.addEventListener('click', () => closeModal(el.dataset.close));
});

window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('.modal.is-open').forEach((el) => closeModal(el.id));
});

document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
  btn.addEventListener('click', () => setTheme(btn.dataset.themeBtn));
});

const rainToggle = document.getElementById('rainToggle');
rainToggle.addEventListener('click', () => {
  rainTarget = rainTarget > 0.5 ? 0 : 1;
  const on = rainTarget > 0.5;
  rainToggle.classList.toggle('is-on', on);
  rainToggle.setAttribute('aria-pressed', String(on));
  showToast(on ? '樱雨落下 · 水面泛起细密的涟漪' : '雨停了，只剩花瓣慢慢飘落');
});

document.getElementById('postcardBtn').addEventListener('click', openPostcard);

document.querySelectorAll('.wish-option').forEach((btn) => {
  btn.addEventListener('click', () => {
    closeModal('wishModal');
    releaseWishLantern(btn.dataset.wish);
  });
});

/* ------------------------------------------------------------------ *
 *  picking & orbit controls
 * ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const noteHitMeshes = notes.map((note) => note.hit);
const directTargets = [umbrella.userData.hit, shop.userData.hit, ...noteHitMeshes];

function pickAt(clientX, clientY) {
  const rect = canvasEl.getBoundingClientRect();
  pointerNdc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointerNdc, camera);
  const direct = raycaster.intersectObjects(directTargets, false);
  if (direct.length) {
    const item = direct[0].object;
    return { hit: direct[0], type: item.userData.clickType, noteIndex: item.userData.noteIndex };
  }
  const canopy = raycaster.intersectObject(canopyHitMesh, false);
  if (canopy.length) {
    return { hit: canopy[0], type: 'canopy', instanceId: canopy[0].instanceId };
  }
  return null;
}

function shakeTree(treeId, point) {
  if (treeId === undefined) return;
  treeWindUniforms.uShake.value[treeId] = 1.25;
  emitBurst(point, isSmall ? 16 : 24, { spread: 0.9, strength: 0.9, upward: 0.7 });
  const tree = trees[treeId];
  if (tree) {
    for (let i = 0; i < 3; i++) {
      const cluster = tree.clusters[Math.floor(Math.random() * tree.clusters.length)];
      if (!cluster) break;
      emitBurst(cluster.pos, 8, { spread: 0.6, strength: 0.65, upward: 0.8 });
    }
  }
  showToast('花冠轻颤，落下一阵花雨');
}

function handlePick(result) {
  if (!result) return;
  if (result.type === 'canopy') {
    const cluster = allTreeClusters[result.instanceId];
    shakeTree(cluster ? cluster.treeId : 0, result.hit.point);
    return;
  }
  if (result.type === 'umbrella') {
    const pile = umbrella.userData.pile;
    if (pile.userData.slideStart > -10) {
      showToast('伞上的花瓣刚刚滑落，等春风再送一些来吧');
      return;
    }
    pile.userData.slideStart = elapsedTime;
    pile.userData.regrowStart = undefined;
    const p = new THREE.Vector3(0, 1.32, 0);
    umbrella.localToWorld(p);
    emitBurst(p, isSmall ? 22 : 34, { spread: 1.15, strength: 0.62, upward: 0.35 });
    showToast('伞面上的花瓣顺着风，滑落到水边');
    return;
  }
  if (result.type === 'shop') {
    openModal('wishModal');
    return;
  }
  if (result.type === 'note') {
    const data = noteTexts[result.noteIndex] || noteTexts[0];
    document.getElementById('notePoem').textContent = data.poem;
    document.getElementById('noteCopy').textContent = data.copy;
    openModal('noteModal');
  }
}

const pointerMap = new Map();
let dragDistance = 0;
let pressStart = 0;
let pinchDistance = 0;

canvasEl.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  canvasEl.setPointerCapture(event.pointerId);
  pointerMap.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointerMap.size === 1) {
    dragDistance = 0;
    pressStart = performance.now();
  } else if (pointerMap.size === 2) {
    const [a, b] = [...pointerMap.values()];
    pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    dragDistance = 999;
  }
});

canvasEl.addEventListener('pointermove', (event) => {
  if (!pointerMap.has(event.pointerId)) {
    if (event.pointerType === 'mouse') updateHover(event.clientX, event.clientY);
    return;
  }
  const prev = pointerMap.get(event.pointerId);
  const dx = event.clientX - prev.x;
  const dy = event.clientY - prev.y;
  prev.x = event.clientX;
  prev.y = event.clientY;

  if (pointerMap.size === 1) {
    dragDistance += Math.abs(dx) + Math.abs(dy);
    if (dragDistance > 6) canvasEl.classList.add('is-dragging');
    orbit.desiredTheta = clamp(orbit.desiredTheta - dx * 0.0021, orbit.minTheta, orbit.maxTheta);
    orbit.desiredPhi = clamp(orbit.desiredPhi - dy * 0.0017, orbit.minPhi, orbit.maxPhi);
  } else if (pointerMap.size === 2) {
    canvasEl.classList.add('is-dragging');
    const [a, b] = [...pointerMap.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDistance > 0 && distance > 0) {
      orbit.desiredRadius = clamp(orbit.desiredRadius * (pinchDistance / distance), orbit.minRadius, orbit.maxRadius);
    }
    pinchDistance = distance;
    orbit.desiredTheta = clamp(orbit.desiredTheta - dx * 0.0012, orbit.minTheta, orbit.maxTheta);
    orbit.desiredPhi = clamp(orbit.desiredPhi - dy * 0.0011, orbit.minPhi, orbit.maxPhi);
  }
});

function endPointer(event) {
  if (!pointerMap.has(event.pointerId)) return;
  const wasSingle = pointerMap.size === 1;
  pointerMap.delete(event.pointerId);
  if (canvasEl.hasPointerCapture(event.pointerId)) canvasEl.releasePointerCapture(event.pointerId);
  if (pointerMap.size === 0) {
    canvasEl.classList.remove('is-dragging');
  } else {
    dragDistance = 999;
    pinchDistance = 0;
  }
  if (wasSingle && dragDistance < 7 && performance.now() - pressStart < 650) {
    handlePick(pickAt(event.clientX, event.clientY));
  }
}

canvasEl.addEventListener('pointerup', endPointer);
canvasEl.addEventListener('pointercancel', endPointer);

let lastHoverAt = 0;
function updateHover(clientX, clientY) {
  const now = performance.now();
  if (now - lastHoverAt < 85) return;
  lastHoverAt = now;
  const rect = canvasEl.getBoundingClientRect();
  pointerNdc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(directTargets, false);
  canvasEl.classList.toggle('is-pointing', hits.length > 0);
}

canvasEl.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    orbit.desiredRadius = clamp(
      orbit.desiredRadius * Math.exp(event.deltaY * 0.0011),
      orbit.minRadius,
      orbit.maxRadius
    );
  },
  { passive: false }
);

canvasEl.addEventListener('contextmenu', (event) => event.preventDefault());

/* ------------------------------------------------------------------ *
 *  per-frame animation helpers
 * ------------------------------------------------------------------ */

const fallingDummy = new THREE.Object3D();

function updateFallingPetals(dt, time) {
  for (let i = 0; i < fallingStates.length; i++) {
    const state = fallingStates[i];
    state.pos.y -= state.fall * dt;
    state.pos.x += Math.sin(time * 0.72 + state.phase) * state.sway * dt;
    state.pos.z += Math.cos(time * 0.51 + state.phase * 1.4) * state.sway * 0.62 * dt;
    state.rot.x += state.spin.x * dt;
    state.rot.y += state.spin.y * dt;
    state.rot.z += state.spin.z * dt;
    if (state.pos.y < 0.03) {
      respawnFallingPetal(state);
    }
    fallingDummy.position.copy(state.pos);
    fallingDummy.rotation.copy(state.rot);
    fallingDummy.scale.setScalar(state.scale);
    fallingDummy.updateMatrix();
    fallingPetals.setMatrixAt(i, fallingDummy.matrix);
  }
  fallingPetals.instanceMatrix.needsUpdate = true;
}

function updateAmbientMotion(dt, time) {
  for (const strip of paperStrips) {
    const phase = strip.userData.phase || 0;
    strip.rotation.z = Math.sin(time * 1.45 + phase) * 0.14;
    strip.rotation.x = Math.sin(time * 1.05 + phase * 1.7) * 0.09;
  }
  for (const pivot of norenPivots) {
    const phase = pivot.userData.phase || 0;
    pivot.rotation.z = Math.sin(time * 1.35 + phase) * 0.1;
    pivot.rotation.y = Math.sin(time * 0.9 + phase) * 0.045;
  }
  for (const note of notes) {
    const phase = note.pivot.userData.phase || 0;
    const base = note.pivot.userData.baseRot || { z: 0, x: 0 };
    note.pivot.rotation.z = base.z + Math.sin(time * 1.6 + phase) * 0.055;
    note.pivot.rotation.x = base.x + Math.sin(time * 1.15 + phase * 1.6) * 0.042;
  }
  for (const panel of gauzePanels) {
    const phase = panel.userData.phase || 0;
    panel.rotation.y = panel.userData.baseRy + Math.sin(time * 0.42 + phase) * 0.035;
    panel.rotation.z = Math.sin(time * 0.35 + phase * 1.4) * 0.018;
    panel.position.x = panel.userData.baseX + Math.sin(time * 0.31 + phase) * 0.22;
  }
  const starGlow = theme.current.starOpacity;
  for (const star of starSprites) {
    const phase = star.userData.phase;
    star.material.opacity = starGlow * star.userData.opacityBase * (0.72 + Math.sin(time * 1.6 + phase) * 0.28);
  }
  if (boatBob.group) {
    boatBob.group.position.y = boatBob.baseY + Math.sin(time * 0.78 + boatBob.phase) * 0.026;
    boatBob.group.rotation.z = Math.sin(time * 0.62 + 0.4) * 0.011;
    boatBob.group.rotation.x = Math.cos(time * 0.47 + boatBob.phase) * 0.006;
  }
  for (let i = 0; i < treeWindUniforms.uShake.value.length; i++) {
    treeWindUniforms.uShake.value[i] = damp(treeWindUniforms.uShake.value[i], 0, 1.7, dt);
  }
}

/* ------------------------------------------------------------------ *
 *  main loop
 * ------------------------------------------------------------------ */

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  const uiDt = Math.min(rawDt, 0.25);
  elapsedTime += dt;

  updateTheme();
  updateCamera(uiDt);
  updateFallingPetals(dt, elapsedTime);
  updateBursts(dt);
  updateWishLanterns(dt, elapsedTime);
  updateUmbrellaPile(elapsedTime);
  updateRain(dt, elapsedTime, uiDt);
  updateAmbientMotion(dt, elapsedTime);

  treeWindUniforms.uTime.value = elapsedTime;
  waterUniforms.uTime.value = elapsedTime;
  skyUniforms.uTime.value = elapsedTime;
  rippleMaterial.uniforms.uTime.value = elapsedTime;
  rippleMaterial.uniforms.uOpacity.value = 0.55 + rainLevel * 0.35;

  renderer.render(scene, camera);
  updatePostcard(dt, elapsedTime);

  if (firstFrame) {
    firstFrame = false;
    requestAnimationFrame(() => document.body.classList.add('is-ready'));
  }
}

animate();


