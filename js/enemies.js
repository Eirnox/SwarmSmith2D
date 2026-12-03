// enemies.js — Rustlings, their spit shots, gold motes, sparks, and the wave system.

const TAU = Math.PI * 2;

export const ENEMY_TYPES = {
  crawler: { name: 'crawler', r: 12, hp: 30,  speed: 80, bite: 10, reward: 6,  mass: 1,   sides: 3 },
  spitter: { name: 'spitter', r: 14, hp: 40,  speed: 60, bite: 6,  reward: 10, mass: 1.2, sides: 4, shoots: true },
  brute:   { name: 'brute',   r: 26, hp: 260, speed: 42, bite: 28, reward: 40, mass: 4,   sides: 6 },
};

// Reuses a dead object instead of making a new one (keeps phones smooth).
function pooled(list) {
  for (const o of list) if (!o.alive) return o;
  const o = { alive: false };
  list.push(o);
  return o;
}

export class EnemyManager {
  constructor(worldW, worldH) {
    this.W = worldW;
    this.H = worldH;
    this.enemies = [];
    this.bullets = [];
    this.motes = [];
    this.sparks = [];
    this.reset();
  }

  reset() {
    for (const list of [this.enemies, this.bullets, this.motes, this.sparks]) {
      for (const o of list) o.alive = false;
    }
    this.wave = 0;
    this.queue = [];
    this.waveActive = false;
    this.nextWaveTimer = 1.5;
    this.spawnTimer = 0;
  }

  aliveCount() {
    let c = 0;
    for (const e of this.enemies) if (e.alive) c++;
    return c;
  }

  startWave(game) {
    this.wave++;
    const n = this.wave;
    const q = [];
    for (let i = 0; i < 3 + n * 2; i++) q.push('crawler');
    for (let i = 0; i < Math.max(0, n - 1); i++) q.push('spitter');
    const brutes = n >= 3 ? Math.floor((n - 1) / 2) : 0;
    for (let i = 0; i < brutes; i++) q.push('brute');
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    this.queue = q;
    this.waveActive = true;
    this.spawnTimer = 0;
    game.banner('Wave ' + n);
  }

  spawn(typeName, core) {
    const T = ENEMY_TYPES[typeName];
    let x = 0, y = 0, tries = 0;
    do {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { x = Math.random() * this.W; y = 30; }
      else if (side === 1) { x = this.W - 30; y = Math.random() * this.H; }
      else if (side === 2) { x = Math.random() * this.W; y = this.H - 30; }
      else { x = 30; y = Math.random() * this.H; }
      tries++;
    } while (Math.hypot(x - core.x, y - core.y) < 450 && tries < 10);

    const scale = 1 + 0.12 * (this.wave - 1);
    const e = pooled(this.enemies);
    Object.assign(e, {
      alive: true, type: T, x, y, vx: 0, vy: 0,
      hp: T.hp * scale, maxHp: T.hp * scale,
      angle: 0, flash: 0, biteAcc: 0,
      fireTimer: 1.5 + Math.random() * 1.5,
      strafe: Math.random() < 0.5 ? -1 : 1,
    });
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const s = pooled(this.sparks);
      const a = Math.random() * TAU;
      const v = speed * (0.3 + Math.random() * 0.7);
      const life = 0.3 + Math.random() * 0.4;
      Object.assign(s, { alive: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color });
    }
  }

  kill(e, game) {
    e.alive = false;
    game.kills++;
    const T = e.type;
    const count = Math.max(2, Math.round(T.reward / 3));
    const value = Math.ceil(T.reward / count);
    for (let i = 0; i < count; i++) {
      const m = pooled(this.motes);
      const a = Math.random() * TAU;
      const v = 60 + Math.random() * 100;
      Object.assign(m, { alive: true, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, value, life: 15 });
    }
    this.burst(e.x, e.y, '#ff4d5e', 14, 220);
    game.shakeBy(T.name === 'brute' ? 6 : 2);
  }

  update(dt, swarm, game) {
    const core = swarm.core;
    const shape = swarm.shape;

    // Waves
    if (!this.waveActive) {
      this.nextWaveTimer -= dt;
      if (this.nextWaveTimer <= 0) this.startWave(game);
    } else if (this.queue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawn(this.queue.pop(), core);
        this.spawnTimer = 0.55;
      }
    } else if (this.aliveCount() === 0) {
      this.waveActive = false;
      this.nextWaveTimer = 3;
      const bonus = 10 + 5 * this.wave;
      swarm.add(bonus, core.x, core.y);
      game.banner('Wave ' + this.wave + ' cleared! +' + bonus + ' glints');
    }

    // Push enemies apart so they don't stack
    const list = this.enemies;
    for (let a = 0; a < list.length; a++) {
      const e = list[a];
      if (!e.alive) continue;
      for (let b = a + 1; b < list.length; b++) {
        const f = list[b];
        if (!f.alive) continue;
        const dx = f.x - e.x, dy = f.y - e.y;
        const min = e.type.r + f.type.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5 / d;
          e.x -= dx * push; e.y -= dy * push;
          f.x += dx * push; f.y += dy * push;
        }
      }
    }

    const svx = swarm.vx, svy = swarm.vy;
    const striking = swarm.striking;

    for (const e of list) {
      if (!e.alive) continue;
      const T = e.type;
      const dx = core.x - e.x, dy = core.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist, ny = dy / dist;
      e.angle = Math.atan2(dy, dx);

      // Decide where to go
      let wantX = nx, wantY = ny;
      if (T.shoots) {
        if (dist < 230) { wantX = -nx; wantY = -ny; }
        else if (dist < 330) { wantX = -ny * e.strafe; wantY = nx * e.strafe; }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dist < 520) {
          e.fireTimer = 2.2 + Math.random();
          const b = pooled(this.bullets);
          Object.assign(b, { alive: true, x: e.x + nx * T.r, y: e.y + ny * T.r, vx: nx * 260, vy: ny * 260, life: 3 });
        }
      }
      e.vx += (wantX * T.speed - e.vx) * 0.06;
      e.vy += (wantY * T.speed - e.vy) * 0.06;

      // Damage from glints touching this enemy
      let hits = 0, power = 0;
      const bonus = shape.speedBonus;
      swarm.forEachNear(e.x, e.y, T.r + 3, (i) => {
        hits++;
        power += bonus > 0 ? 1 + Math.hypot(svx[i], svy[i]) * bonus : 1;
      });
      if (hits > 0) {
        e.hp -= power * shape.dps * (striking ? 2.5 : 1) * dt;
        e.flash = 0.06;
        const kn = shape.knock * hits * (striking ? 3 : 1) * dt / T.mass;
        e.vx -= nx * kn;
        e.vy -= ny * kn;
      }

      const sp = Math.hypot(e.vx, e.vy);
      if (sp > 900) { e.vx *= 900 / sp; e.vy *= 900 / sp; }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < T.r) { e.x = T.r; e.vx = Math.abs(e.vx) * 0.5; }
      if (e.x > this.W - T.r) { e.x = this.W - T.r; e.vx = -Math.abs(e.vx) * 0.5; }
      if (e.y < T.r) { e.y = T.r; e.vy = Math.abs(e.vy) * 0.5; }
      if (e.y > this.H - T.r) { e.y = this.H - T.r; e.vy = -Math.abs(e.vy) * 0.5; }

      // Biting the core eats glints
      if (dist < T.r + core.r + 4) {
        e.biteAcc += T.bite * dt;
        while (e.biteAcc >= 1) { e.biteAcc -= 1; swarm.removeOne(); }
        game.hurt();
      }

      if (e.flash > 0) e.flash -= dt;
      if (e.hp <= 0) this.kill(e, game);
    }

    // Spit shots
    for (const b of this.bullets) {
      if (!b.alive) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > this.W || b.y > this.H) { b.alive = false; continue; }
      if (Math.hypot(b.x - core.x, b.y - core.y) < core.r + 5) {
        b.alive = false;
        for (let i = 0; i < 5; i++) swarm.removeOne();
        game.shakeBy(3);
        this.burst(b.x, b.y, '#ff4d5e', 8, 160);
        continue;
      }
      let hit = false;
      swarm.forEachNear(b.x, b.y, 5, () => { hit = true; return true; });
      if (hit) {
        b.alive = false;
        if (!shape.blocks) swarm.removeOne();
        this.burst(b.x, b.y, shape.blocks ? '#6bb8ff' : '#ff6b7a', 5, 120);
      }
    }

    // Gold motes fly to the core and become glints
    for (const m of this.motes) {
      if (!m.alive) continue;
      m.vx *= 0.94;
      m.vy *= 0.94;
      const dx = core.x - m.x, dy = core.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 150) {
        m.vx += dx / d * 900 * dt;
        m.vy += dy / d * 900 * dt;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt;
      if (d < core.r + 10) {
        m.alive = false;
        swarm.add(m.value, m.x, m.y);
      } else if (m.life <= 0) {
        m.alive = false;
      }
    }

    // Sparks
    for (const s of this.sparks) {
      if (!s.alive) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
      s.life -= dt;
      if (s.life <= 0) s.alive = false;
    }
  }

  draw(ctx, t) {
    // Motes (blink when about to vanish)
    ctx.fillStyle = '#ffcf4a';
    ctx.beginPath();
    for (const m of this.motes) {
      if (!m.alive) continue;
      if (m.life < 3 && Math.floor(t * 8) % 2 === 0) continue;
      ctx.moveTo(m.x + 3.5, m.y);
      ctx.arc(m.x, m.y, 3.5, 0, TAU);
    }
    ctx.fill();

    // Spit shots
    ctx.fillStyle = '#ff6b7a';
    ctx.beginPath();
    for (const b of this.bullets) {
      if (!b.alive) continue;
      ctx.moveTo(b.x + 5, b.y);
      ctx.arc(b.x, b.y, 5, 0, TAU);
    }
    ctx.fill();

    // Rustlings
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ff4d5e';
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const T = e.type;
      ctx.fillStyle = e.flash > 0 ? '#ff9aa5' : '#6e1420';
      ctx.beginPath();
      for (let k = 0; k < T.sides; k++) {
        const a = e.angle + k * TAU / T.sides;
        const px = e.x + Math.cos(a) * T.r, py = e.y + Math.sin(a) * T.r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (T.name === 'brute' && e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(e.x - 26, e.y - 40, 52, 6);
        ctx.fillStyle = '#ff4d5e';
        ctx.fillRect(e.x - 26, e.y - 40, 52 * Math.max(0, e.hp / e.maxHp), 6);
      }
    }

    // Sparks
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      if (!s.alive) continue;
      ctx.globalAlpha = s.life / s.max;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
