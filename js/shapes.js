// shapes.js — each shape's stats, and where every glint should go to form it.

export const SHAPES = [
  { id: 'cloud',  name: 'Cloud',  key: '1', color: '#7dffc8', moveSpeed: 1.0,  dps: 3.0, knock: 6,  stiffness: 0.06, speedBonus: 0,     strikeTime: 0.45 },
  { id: 'blade',  name: 'Blade',  key: '2', color: '#ffd36b', moveSpeed: 0.95, dps: 0.7, knock: 10, stiffness: 0.16, speedBonus: 0.08,  strikeTime: 0.5  },
  { id: 'shield', name: 'Shield', key: '3', color: '#6bb8ff', moveSpeed: 0.6,  dps: 0.3, knock: 40, stiffness: 0.2,  speedBonus: 0,     strikeTime: 0.35, blocks: true },
  { id: 'fist',   name: 'Fist',   key: '4', color: '#ff9a55', moveSpeed: 0.85, dps: 0.8, knock: 30, stiffness: 0.14, speedBonus: 0.03,  strikeTime: 0.4  },
  { id: 'drill',  name: 'Drill',  key: '5', color: '#c78bff', moveSpeed: 0.7,  dps: 2.2, knock: 4,  stiffness: 0.18, speedBonus: 0,     strikeTime: 0.6  },
];

const GOLDEN = 2.399963; // golden angle: spreads points evenly in a circle

// Fills tx/ty with the target position for each of the n glints.
// s = strike progress from 0 to 1 (0 when not striking).
export function computeTargets(shape, n, cx, cy, aim, t, s, tx, ty) {
  const root = Math.sqrt(n);
  const p = s > 0 ? Math.sin(Math.PI * s) : 0;
  const ca = Math.cos(aim), sa = Math.sin(aim);

  switch (shape.id) {
    case 'cloud': {
      const R = (5 * root + 20) * (1 + 0.9 * p);
      const rot = t * 0.6;
      for (let i = 0; i < n; i++) {
        const r = R * Math.sqrt((i + 0.5) / n);
        const a = i * GOLDEN + rot;
        tx[i] = cx + Math.cos(a) * r;
        ty[i] = cy + Math.sin(a) * r;
      }
      break;
    }
    case 'blade': {
      const L = 50 + 5 * root;
      const ang = aim + (s > 0 ? Math.sin(s * Math.PI * 2) * 1.5 : 0);
      const c = Math.cos(ang), si = Math.sin(ang);
      const halfW = 3 + 0.08 * root;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        const d = 18 + f * L;
        const w = (((i * 7919) % 11) / 5 - 1) * halfW * (1 - 0.7 * f);
        tx[i] = cx + c * d - si * w;
        ty[i] = cy + si * d + c * w;
      }
      break;
    }
    case 'shield': {
      const D = 34 + root + 50 * p;
      const span = 1.3 + Math.min(0.9, n / 3000);
      const rows = 3 + Math.floor(root / 12);
      const perRow = Math.ceil(n / rows);
      for (let i = 0; i < n; i++) {
        const row = i % rows;
        const k = Math.floor(i / rows);
        const a = aim - span / 2 + span * (k + 0.5) / perRow;
        const r = D + row * 4;
        tx[i] = cx + Math.cos(a) * r;
        ty[i] = cy + Math.sin(a) * r;
      }
      break;
    }
    case 'fist': {
      const dist = 26 + 0.9 * root + 130 * p;
      const R = 0.85 * root + 6;
      const fx = cx + ca * dist, fy = cy + sa * dist;
      const rot = t * 2;
      for (let i = 0; i < n; i++) {
        const r = R * Math.sqrt((i + 0.5) / n);
        const a = i * GOLDEN + rot;
        tx[i] = fx + Math.cos(a) * r;
        ty[i] = fy + Math.sin(a) * r;
      }
      break;
    }
    case 'drill': {
      const L = 40 + 4 * root + 60 * p;
      const B = 6 + 0.45 * root;
      const spin = t * 14;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const f = 1 - Math.sqrt(1 - u); // more glints near the base
        const d = 16 + f * L;
        const w = B * (1 - f) * Math.sin(i * GOLDEN + spin);
        tx[i] = cx + ca * d - sa * w;
        ty[i] = cy + sa * d + ca * w;
      }
      break;
    }
  }
}
