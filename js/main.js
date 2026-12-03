// main.js — starts the game, runs the loop, moves the camera, and draws everything.

import { input, initInput, getKeyMove } from './input.js';
import { SHAPES } from './shapes.js';
import { Swarm } from './swarm.js';
import { EnemyManager } from './enemies.js';

const GAME_NAME = 'Swarm Smith 2D'; // change the name here later
const WORLD_W = 2000, WORLD_H = 1400;
const START_GLINTS = 600;
const MIN_GLINTS = 30;
const STEP = 1 / 60; // fixed physics step: same speed on 60 Hz and 144 Hz screens

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const ui = {
  glints: $('hud-glints'), wave: $('hud-wave'), kills: $('hud-kills'),
  tip: $('tip'), banner: $('banner'), shapeBar: $('shape-bar'),
  strike: $('strike-btn'), overlay: $('overlay'), title: $('title'),
  overlayText: $('overlay-text'), play: $('play-btn'),
};

const swarm = new Swarm(WORLD_W, WORLD_H);
const enemies = new EnemyManager(WORLD_W, WORLD_H);

let bannerTimeout = null;
const game = {
  state: 'menu', time: 0, kills: 0, shake: 0, hurtTimer: 0, aim: 0,
  tipStep: 0, tipTimer: 0, moveTime: 0,
  banner(text) {
    ui.banner.textContent = text;
    ui.banner.classList.add('show');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => ui.banner.classList.remove('show'), 1800);
  },
  shakeBy(n) { this.shake = Math.min(12, this.shake + n); },
  hurt() { this.hurtTimer = 0.15; },
};

// ---------- Screen size and camera ----------
let W = 0, H = 0, dpr = 1, zoom = 1, camX = 0, camY = 0;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  zoom = Math.max(0.55, Math.min(1.2, Math.min(W, H * 16 / 9) / 1100));
}
window.addEventListener('resize', resize);
resize();

function updateCamera(snap) {
  const vw = W / zoom, vh = H / zoom;
  let tx = swarm.core.x - vw / 2;
  let ty = swarm.core.y - vh / 2;
  tx = vw > WORLD_W ? (WORLD_W - vw) / 2 : Math.max(-60, Math.min(WORLD_W - vw + 60, tx));
  ty = vh > WORLD_H ? (WORLD_H - vh) / 2 : Math.max(-60, Math.min(WORLD_H - vh + 60, ty));
  if (snap) { camX = tx; camY = ty; }
  else { camX += (tx - camX) * 0.12; camY += (ty - camY) * 0.12; }
}

// ---------- Buttons ----------
const shapeButtons = SHAPES.map((s, i) => {
  const b = document.createElement('button');
  b.className = 'shape-btn';
  b.style.setProperty('--c', s.color);
  b.innerHTML = '<span class="key">' + s.key + '</span>' + s.name;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); input.shapeQueued = i; });
  ui.shapeBar.appendChild(b);
  return b;
});
function updateShapeButtons() {
  shapeButtons.forEach((b, i) => b.classList.toggle('active', i === swarm.shapeIndex));
}
ui.strike.addEventListener('pointerdown', (e) => { e.preventDefault(); input.strikeQueued = true; });
ui.play.addEventListener('click', startGame);

// ---------- Tips (teach controls in-game) ----------
const TIPS = [
  'Move your mouse (or drag your finger, or use WASD / arrow keys) to steer the swarm.',
  'Press 1–5 or tap a shape button to reshape your swarm.',
  'Click, tap STRIKE, or press Space to attack.',
  'Destroy Rustlings. Their gold motes become new glints. Glints are your health!',
];
function showTip() {
  if (game.tipStep < TIPS.length) {
    ui.tip.textContent = TIPS[game.tipStep];
    ui.tip.classList.remove('hidden');
  } else {
    ui.tip.classList.add('hidden');
  }
}
function advanceTip(from) {
  if (game.tipStep === from) { game.tipStep++; game.tipTimer = 0; showTip(); }
}

// ---------- Game states ----------
function startGame() {
  ui.overlay.classList.add('hidden');
  swarm.reset(START_GLINTS);
  enemies.reset();
  game.state = 'play';
  game.time = 0; game.kills = 0; game.shake = 0; game.aim = 0;
  game.tipStep = 0; game.tipTimer = 0; game.moveTime = 0;
  input.strikeQueued = false;
  input.shapeQueued = -1;
  updateShapeButtons();
  updateCamera(true);
  showTip();
}

function gameOver() {
  game.state = 'over';
  ui.tip.classList.add('hidden');
  let best = 0;
  try {
    best = Number(localStorage.getItem('swarm_best_wave') || 0);
    if (enemies.wave > best) { best = enemies.wave; localStorage.setItem('swarm_best_wave', String(best)); }
  } catch (e) { /* storage blocked: ignore */ }
  ui.title.textContent = 'Swarm scattered';
  ui.overlayText.innerHTML = 'You reached <b>wave ' + enemies.wave + '</b> with <b>' + game.kills +
    '</b> kills.<br>Best wave: ' + best;
  ui.play.textContent = 'Play again';
  ui.overlay.classList.remove('hidden');
}

function showMenu() {
  document.title = GAME_NAME;
  ui.title.textContent = GAME_NAME;
  ui.overlayText.innerHTML = 'Command thousands of glints.<br>' +
    'Steer: mouse, drag, or WASD<br>Shapes: keys 1–5 or buttons<br>Strike: click, tap or Space';
  ui.play.textContent = 'Play';
  swarm.reset(START_GLINTS);
  enemies.reset();
  updateShapeButtons();
  updateCamera(true);
}

// ---------- Update ----------
function update(dt) {
  game.time += dt;

  if (input.shapeQueued >= 0) {
    const i = input.shapeQueued;
    input.shapeQueued = -1;
    if (i !== swarm.shapeIndex) {
      swarm.setShape(i);
      updateShapeButtons();
      if (i !== 0) advanceTip(1);
    }
  }
  if (input.strikeQueued) {
    input.strikeQueued = false;
    if (swarm.tryStrike()) advanceTip(2);
  }

  // Movement
  const core = swarm.core;
  let mx = 0, my = 0;
  let aimTarget = game.aim;
  const keys = getKeyMove();
  if (keys.x || keys.y) {
    const l = Math.hypot(keys.x, keys.y);
    mx = keys.x / l; my = keys.y / l;
    aimTarget = Math.atan2(my, mx);
  }
  if (input.pointerActive) {
    const wx = input.screenX / zoom + camX;
    const wy = input.screenY / zoom + camY;
    const dx = wx - core.x, dy = wy - core.y;
    const d = Math.hypot(dx, dy);
    if (!(keys.x || keys.y) && d > 8) {
      const f = Math.min(1, d / 120);
      mx = dx / d * f; my = dy / d * f;
    }
    if (d > 12) aimTarget = Math.atan2(dy, dx);
  }
  let diff = aimTarget - game.aim;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const turn = 10 * dt;
  game.aim += Math.max(-turn, Math.min(turn, diff));

  if (mx || my) {
    game.moveTime += dt;
    if (game.moveTime > 1.5) advanceTip(0);
  }

  swarm.update(dt, game.time, mx, my, game.aim);
  swarm.buildGrid();
  enemies.update(dt, swarm, game);

  if (game.tipStep === 3) {
    game.tipTimer += dt;
    if (game.tipTimer > 6) advanceTip(3);
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  if (game.hurtTimer > 0) game.hurtTimer -= dt;
  updateCamera(false);

  if (swarm.count < MIN_GLINTS) gameOver();
}

function menuUpdate(dt) {
  game.time += dt;
  swarm.update(dt, game.time, 0, 0, game.time * 0.5);
  updateCamera(false);
}

// ---------- Drawing ----------
function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0b0820';
  ctx.fillRect(0, 0, W, H);

  const sx = (Math.random() - 0.5) * game.shake;
  const sy = (Math.random() - 0.5) * game.shake;
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, (-camX * zoom + sx) * dpr, (-camY * zoom + sy) * dpr);

  // Floor
  ctx.fillStyle = '#120d33';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Grid lines (only the visible ones)
  const vw = W / zoom, vh = H / zoom;
  ctx.strokeStyle = 'rgba(160,140,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const top = Math.max(0, camY), bottom = Math.min(WORLD_H, camY + vh);
  const left = Math.max(0, camX), right = Math.min(WORLD_W, camX + vw);
  for (let x = Math.ceil(left / 80) * 80; x <= right; x += 80) { ctx.moveTo(x, top); ctx.lineTo(x, bottom); }
  for (let y = Math.ceil(top / 80) * 80; y <= bottom; y += 80) { ctx.moveTo(left, y); ctx.lineTo(right, y); }
  ctx.stroke();

  // Arena wall
  ctx.strokeStyle = '#5a46c8';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, WORLD_W, WORLD_H);

  enemies.draw(ctx, game.time);
  swarm.draw(ctx);

  // Red flash when hurt
  if (game.hurtTimer > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = 'rgba(255,60,80,0.12)';
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- HUD ----------
const hudCache = { g: -1, w: -1, k: -1 };
function updateHud() {
  if (hudCache.g !== swarm.count) {
    hudCache.g = swarm.count;
    ui.glints.textContent = swarm.count;
    ui.glints.classList.toggle('low', swarm.count < 150);
  }
  if (hudCache.w !== enemies.wave) { hudCache.w = enemies.wave; ui.wave.textContent = enemies.wave; }
  if (hudCache.k !== game.kills) { hudCache.k = game.kills; ui.kills.textContent = game.kills; }
}

// ---------- Main loop ----------
let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 6) {
    if (game.state === 'play') update(STEP);
    else if (game.state === 'menu') menuUpdate(STEP);
    acc -= STEP;
    steps++;
  }
  if (steps >= 6) acc = 0;
  render();
  updateHud();
}
document.addEventListener('visibilitychange', () => { last = performance.now(); acc = 0; });

initInput(canvas);
showMenu();
requestAnimationFrame(frame);
