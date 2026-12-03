// swarm.js — the player's core and thousands of glints, plus a fast lookup grid.

import { SHAPES, computeTargets } from './shapes.js';

export const MAX_GLINTS = 3000;
const CELL = 32;
const TAU = Math.PI * 2;

export class Swarm {
  constructor(worldW, worldH) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.x = new Float32Array(MAX_GLINTS);
    this.y = new Float32Array(MAX_GLINTS);
    this.vx = new Float32Array(MAX_GLINTS);
    this.vy = new Float32Array(MAX_GLINTS);
    this.tx = new Float32Array(MAX_GLINTS);
    this.ty = new Float32Array(MAX_GLINTS);
    this.count = 0;

    this.shapeIndex = 0;
    this.shape = SHAPES[0];
    this.core = { x: worldW / 2, y: worldH / 2, vx: 0, vy: 0, r: 14 };
    this.aim = 0;
    this.strikeTime = -1;
    this.cooldown = 0;

    this.cols = Math.ceil(worldW / CELL);
    this.rows = Math.ceil(worldH / CELL);
    this.cellStart = new Int32Array(this.cols * this.rows + 1);
    this.cellFill = new Int32Array(this.cols * this.rows);
    this.sorted = new Int32Array(MAX_GLINTS);
  }

  reset(n) {
    this.count = 0;
    this.core.x = this.worldW / 2;
    this.core.y = this.worldH / 2;
    this.core.vx = 0;
    this.core.vy = 0;
    this.setShape(0);
    this.strikeTime = -1;
    this.cooldown = 0;
    this.add(n, this.core.x, this.core.y);
  }

  add(n, px, py) {
    const start = this.count;
    const end = Math.min(MAX_GLINTS, start + n);
    for (let i = start; i < end; i++) {
      const a = Math.random() * TAU;
      const sp = Math.random() * 3;
      this.x[i] = px + Math.cos(a) * 4;
      this.y[i] = py + Math.sin(a) * 4;
      this.vx[i] = Math.cos(a) * sp;
      this.vy[i] = Math.sin(a) * sp;
    }
    this.count = end;
    return end - start;
  }

  removeOne() {
    if (this.count > 0) this.count--;
  }

  setShape(i) {
    if (i >= 0 && i < SHAPES.length) {
      this.shapeIndex = i;
      this.shape = SHAPES[i];
    }
  }

  tryStrike() {
    if (this.cooldown <= 0) {
      this.strikeTime = 0;
      this.cooldown = this.shape.strikeTime + 0.25;
      return true;
    }
    return false;
  }

  get striking() {
    return this.strikeTime >= 0;
  }

  get strikePhase() {
    return this.strikeTime >= 0 ? this.strikeTime / this.shape.strikeTime : 0;
  }

  update(dt, t, moveX, moveY, aim) {
    const core = this.core;
    const shape = this.shape;

    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.strikeTime >= 0) {
      this.strikeTime += dt;
      if (this.strikeTime >= shape.strikeTime) this.strikeTime = -1;
    }

    // Move the core
    const maxSpeed = 280 * shape.moveSpeed;
    core.vx += (moveX * maxSpeed - core.vx) * 0.15;
    core.vy += (moveY * maxSpeed - core.vy) * 0.15;
    core.x += core.vx * dt;
    core.y += core.vy * dt;
    core.x = Math.max(20, Math.min(this.worldW - 20, core.x));
    core.y = Math.max(20, Math.min(this.worldH - 20, core.y));
    this.aim = aim;

    // Pull every glint toward its spot in the shape
    const n = this.count;
    computeTargets(shape, n, core.x, core.y, aim, t, this.strikePhase, this.tx, this.ty);
    const k = shape.stiffness;
    const damp = 0.84;
    const x = this.x, y = this.y, vx = this.vx, vy = this.vy, tx = this.tx, ty = this.ty;
    for (let i = 0; i < n; i++) {
      vx[i] = vx[i] * damp + (tx[i] - x[i]) * k + (Math.random() - 0.5) * 0.25;
      vy[i] = vy[i] * damp + (ty[i] - y[i]) * k + (Math.random() - 0.5) * 0.25;
      x[i] += vx[i];
      y[i] += vy[i];
    }
  }

  // Sorts glints into grid cells so enemies only check nearby glints.
  buildGrid() {
    const cols = this.cols, rows = this.rows;
    const fill = this.cellFill, start = this.cellStart, sorted = this.sorted;
    const n = this.count;
    fill.fill(0);
    for (let i = 0; i < n; i++) {
      fill[this.cellIndex(this.x[i], this.y[i])]++;
    }
    start[0] = 0;
    for (let c = 0; c < cols * rows; c++) {
      start[c + 1] = start[c] + fill[c];
      fill[c] = 0;
    }
    for (let i = 0; i < n; i++) {
      const c = this.cellIndex(this.x[i], this.y[i]);
      sorted[start[c] + fill[c]] = i;
      fill[c]++;
    }
  }

  cellIndex(px, py) {
    let cx = Math.floor(px / CELL);
    let cy = Math.floor(py / CELL);
    if (cx < 0) cx = 0; else if (cx >= this.cols) cx = this.cols - 1;
    if (cy < 0) cy = 0; else if (cy >= this.rows) cy = this.rows - 1;
    return cy * this.cols + cx;
  }

  // Calls fn(i) for each glint within r of (px, py). If fn returns true, it stops.
  forEachNear(px, py, r, fn) {
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor((px - r) / CELL));
    const x1 = Math.min(this.cols - 1, Math.floor((px + r) / CELL));
    const y0 = Math.max(0, Math.floor((py - r) / CELL));
    const y1 = Math.min(this.rows - 1, Math.floor((py + r) / CELL));
    const start = this.cellStart, sorted = this.sorted;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = cy * this.cols + cx;
        for (let k = start[c]; k < start[c + 1]; k++) {
          const i = sorted[k];
          if (i >= this.count) continue;
          const dx = this.x[i] - px, dy = this.y[i] - py;
          if (dx * dx + dy * dy <= r2 && fn(i) === true) return;
        }
      }
    }
  }

  draw(ctx) {
    const n = this.count;
    const core = this.core;

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = this.shape.color;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      ctx.rect(this.x[i] - 1.2, this.y[i] - 1.2, 2.4, 2.4);
    }
    ctx.fill();

    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(core.x, core.y, core.r * 2.4, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(core.x, core.y, core.r * 0.6, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = this.cooldown > 0 ? 'rgba(255,255,255,0.25)' : this.shape.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(core.x, core.y, core.r, 0, TAU);
    ctx.stroke();
  }
}
