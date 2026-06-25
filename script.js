const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Adjustable parameters at the top of the file
const BPM = 70; // cycles per minute for the lub-dub heartbeat
const PARTICLE_COUNT = 9000; // total particles forming the heart body
const GLOW_INTENSITY = 1.25; // overall luminescence multiplier
const HEARTBEAT_STRENGTH = 0.92; // how forceful the contraction pulses appear
const PARTICLE_SPREAD = 0.94; // how far particles can deviate from the base heart curve

const TWO_PI = Math.PI * 2;
const HEART_SCALE = 1.4; // large base scale for a cinematic heart
const EDGE_SPARKLE_COUNT = 230; // drifting particles along the rim
const STAR_DUST_COUNT = 180; // subtle halo particles outside the heart

const BEAT_SECOND_PHASE = 0.24; // second beat delay within each cycle
const BEAT_WIDTH1 = 0.075; // width of the first stronger beat
const BEAT_WIDTH2 = 0.1; // width of the second softer beat
const BEAT_AMPLITUDE1 = 1.0; // first beat amplitude
const BEAT_AMPLITUDE2 = 0.64; // second beat amplitude

// Physics tuning
const SPRING_STIFFNESS = 0.085; // spring force pulling particles to the heart shape
const DAMPING = 0.86; // velocity damping for smoother motion

let width = 0;
let height = 0;
let cx = 0;
let cy = 0;
let scale = 1;
let startTime = performance.now();

function resizeCanvas() {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  width = canvas.width = Math.floor(window.innerWidth * dpr);
  height = canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cx = window.innerWidth / 2;
  cy = window.innerHeight / 2;
  scale = Math.min(window.innerWidth, window.innerHeight) / 28 * HEART_SCALE;

  regenerateParticles();
  regenerateSparkles();
  regenerateStarDust();
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function heartPoint(t) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x, y };
}

function heartbeatEnvelope(phase) {
  const first = Math.exp(-Math.pow((phase - 0.0) / BEAT_WIDTH1, 2) * 8);
  const second = Math.exp(-Math.pow((phase - BEAT_SECOND_PHASE) / BEAT_WIDTH2, 2) * 8);
  return first * BEAT_AMPLITUDE1 + second * BEAT_AMPLITUDE2;
}

const particles = [];
function regenerateParticles() {
  particles.length = 0;

  let maxX = 0;
  const sampleSteps = 180;
  for (let i = 0; i < sampleSteps; i++) {
    const point = heartPoint((i / sampleSteps) * TWO_PI);
    maxX = Math.max(maxX, Math.abs(point.x));
  }

  while (particles.length < PARTICLE_COUNT) {
    const t = Math.random() * TWO_PI;
    const base = heartPoint(t);
    const radial = Math.pow(Math.random(), 1.9) * PARTICLE_SPREAD;
    const baseX = base.x * radial;
    const baseY = base.y * radial;

    const centerGap = Math.abs(baseX) < maxX * 0.08;
    if (centerGap && Math.random() > 0.17) continue;

    const px = cx + baseX * scale + (Math.random() - 0.5) * 8;
    const py = cy - baseY * scale + (Math.random() - 0.5) * 8;
    const size = (0.85 + Math.random() * 1.7) * (0.9 - radial * 0.18);
    const glow = 0.65 + Math.random() * 0.9;
    const drift = 0.18 + Math.random() * 0.42;

    particles.push({
      x: px,
      y: py,
      vx: (Math.random() - 0.5) * 0.7,
      vy: (Math.random() - 0.5) * 0.7,
      baseX,
      baseY,
      size,
      glow,
      drift,
      radial
    });
  }
}

const sparkles = [];
function regenerateSparkles() {
  sparkles.length = 0;
  for (let i = 0; i < EDGE_SPARKLE_COUNT; i++) {
    const t = Math.random() * TWO_PI;
    const point = heartPoint(t);
    const radius = 0.92 + Math.random() * 0.2;
    const px = cx + point.x * radius * scale;
    const py = cy - point.y * radius * scale;
    sparkles.push({
      x: px,
      y: py,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      size: 0.95 + Math.random() * 1.35,
      alpha: 0.35 + Math.random() * 0.5,
      drift: 0.18 + Math.random() * 0.28
    });
  }
}

const starDust = [];
function regenerateStarDust() {
  starDust.length = 0;
  for (let i = 0; i < STAR_DUST_COUNT; i++) {
    const angle = Math.random() * TWO_PI;
    const radius = Math.min(width, height) * (0.34 + Math.random() * 0.22);
    const px = cx + Math.cos(angle) * radius + (Math.random() - 0.5) * 38;
    const py = cy + Math.sin(angle) * radius + (Math.random() - 0.5) * 28;
    starDust.push({
      x: px,
      y: py,
      vx: (Math.random() - 0.5) * 0.12,
      vy: (Math.random() - 0.5) * 0.12,
      alpha: 0.04 + Math.random() * 0.24,
      phase: Math.random() * TWO_PI,
      size: 0.85 + Math.random() * 1.6,
      speed: 0.55 + Math.random() * 0.95
    });
  }
}

let lastTime = performance.now();

function cycleDuration(bpm) {
  return 60 / bpm;
}

function draw(now) {
  const dt = Math.min(0.04, (now - lastTime) / 1000);
  lastTime = now;

  const elapsed = (now - startTime) / 1000;
  const cycle = cycleDuration(BPM);
  const phase = (elapsed % cycle) / cycle;

  const beatForce = heartbeatEnvelope(phase);
  const beatNorm = Math.min(1, beatForce / (BEAT_AMPLITUDE1 + BEAT_AMPLITUDE2));
  const heartScale = 1 + beatNorm * 0.078 * HEARTBEAT_STRENGTH;
  const pulseAmplitude = 4.8 * HEARTBEAT_STRENGTH;
  const glowBoost = 1 + beatNorm * 0.36 * GLOW_INTENSITY;

  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = 'rgba(255,79,84,0.88)';

  const spreadNorm = 1 / Math.max(1, Math.min(width, height) * 0.5);

  for (let i = 0, n = particles.length; i < n; i++) {
    const pt = particles[i];
    const targetX = cx + pt.baseX * scale * heartScale;
    const targetY = cy - pt.baseY * scale * heartScale;

    pt.vx += (targetX - pt.x) * SPRING_STIFFNESS;
    pt.vy += (targetY - pt.y) * SPRING_STIFFNESS;

    const dx = pt.x - cx;
    const dy = pt.y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy) * spreadNorm;
    let localPhase = phase - dist * 0.22;
    if (localPhase < 0) localPhase += 1;
    const localBeat = heartbeatEnvelope(localPhase);
    const localBeatNorm = Math.min(1, localBeat / (BEAT_AMPLITUDE1 + BEAT_AMPLITUDE2));

    const outward = localBeatNorm * pulseAmplitude;
    const inv = Math.abs(dx) + Math.abs(dy) + 0.0001;
    pt.vx += (dx / inv) * outward * 0.017;
    pt.vy += (dy / inv) * outward * 0.017;

    pt.vx += (Math.random() - 0.5) * 0.046 * pt.drift;
    pt.vy += (Math.random() - 0.5) * 0.046 * pt.drift;

    pt.vx *= DAMPING;
    pt.vy *= DAMPING;
    pt.x += pt.vx;
    pt.y += pt.vy;

    const particleGlow = (0.88 + localBeatNorm * 1.22) * pt.glow * glowBoost;
    ctx.shadowBlur = 18 * particleGlow;
    ctx.fillStyle = `rgba(255,${118 + Math.round(pt.glow * 85)},${120 + Math.round(pt.glow * 72)},${0.34 * particleGlow})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.92 + localBeatNorm * 0.18), 0, TWO_PI);
    ctx.fill();
  }

  ctx.shadowColor = 'rgba(255,145,145,0.9)';
  const pulseWave = elapsed * 5.7;
  for (let i = 0, n = sparkles.length; i < n; i++) {
    const s = sparkles[i];
    const dx = s.x - cx;
    const dy = s.y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const wave = Math.sin(pulseWave + i * 0.54) * 0.2;

    s.vx += nx * wave * 0.021 + (Math.random() - 0.5) * 0.02;
    s.vy += ny * wave * 0.019 + (Math.random() - 0.5) * 0.02;
    s.vx *= 0.987;
    s.vy *= 0.987;
    s.x += s.vx;
    s.y += s.vy;

    const shine = 0.4 + Math.sin(elapsed * 3.4 + i) * 0.16;
    ctx.shadowBlur = 12 + GLOW_INTENSITY * shine * 6;
    ctx.fillStyle = `rgba(255,${160 + Math.round(shine * 60)},${150 + Math.round(shine * 42)},${s.alpha * 0.96})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * (1.1 + shine * 0.12), 0, TWO_PI);
    ctx.fill();
  }

  ctx.shadowColor = 'rgba(255,255,255,0.8)';
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0, n = starDust.length; i < n; i++) {
    const s = starDust[i];
    s.x += s.vx;
    s.y += s.vy;
    s.phase += 0.007 * s.speed;
    s.alpha = Math.max(0.02, Math.min(0.33, 0.08 + Math.sin(s.phase) * 0.09 + s.alpha * 0.08));

    ctx.shadowBlur = 4 + s.alpha * 9;
    ctx.fillStyle = `rgba(255,255,255,${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * (0.66 + s.alpha), 0, TWO_PI);
    ctx.fill();

    if (Math.random() < 0.0035) {
      ctx.shadowBlur = 12;
      ctx.fillStyle = `rgba(255,245,220,${Math.min(0.78, s.alpha + 0.22)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * 1.7, 0, TWO_PI);
      ctx.fill();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  const vignette = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.08, cx, cy, Math.max(width, height) * 0.9);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.27)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  requestAnimationFrame(draw);
}

requestAnimationFrame(draw);

window.heartParams = {
  BPM,
  GLOW_INTENSITY,
  HEARTBEAT_STRENGTH,
  PARTICLE_SPREAD,
  PARTICLE_COUNT
};

