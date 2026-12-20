import { lighten } from './color.js';
import { CONFETTI } from './scenes.js';
import { roundRect, setText } from './shapes.js';
import { theme } from './theme.js';

const TAU = Math.PI * 2;
const MAX_ITEMS = 450;
const TRAIL = 7;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const between = (min, max) => min + Math.random() * (max - min);

/**
 * Efectos pasajeros por encima de todo: chispas, anillos, textos, confeti y orbes.
 * Cada uno es { paint, delay, age, life, ... } y desaparece al cumplir su `life` (ms).
 */
export class Effects {
  #items = [];

  clear() {
    this.#items = [];
  }

  update(dt) {
    for (const item of this.#items) {
      if (item.delay > 0) {
        item.delay -= dt;
        continue;
      }
      item.age += dt;
      if (item.vx !== undefined) {
        const step = dt / 1000;
        item.vy += (item.gravity ?? 0) * step;
        const drag = Math.exp(-(item.drag ?? 0) * step);
        item.vx *= drag;
        item.vy *= drag;
        item.x += item.vx * step;
        item.y += item.vy * step;
      }
      if (item.age >= item.life) item.onEnd?.();
    }
    this.#items = this.#items.filter(({ age, life }) => age < life);
  }

  draw(ctx) {
    for (const item of this.#items) {
      if (item.delay > 0) continue;
      ctx.save();
      item.paint(ctx, item, item.age / item.life);
      ctx.restore();
    }
  }

  /** Chispas en todas direcciones, desde `radius` para no tapar lo que hay en el centro. `power` de 0 a 1 da más cantidad, tamaño y alcance. */
  burst(x, y, color, { power = 0.5, delay = 0, radius = 46 } = {}) {
    const count = Math.round(3 + power * 18);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + between(-0.3, 0.3);
      const speed = between(130, 260 + power * 420);
      this.#add({
        paint: paintSparkle, delay, color,
        x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        drag: 3.2, gravity: 260, size: between(3, 5 + power * 5), life: between(360, 560 + power * 320),
      });
    }
  }

  ring(x, y, color, { delay = 0, reach = 110 } = {}) {
    this.#add({ paint: paintRing, x, y, color, reach, delay, life: 480 });
  }

  label(x, y, text, color, { delay = 0, size = 44 } = {}) {
    this.#add({ paint: paintLabel, x, y, text, color, size, delay, vx: 0, vy: -95, drag: 1.6, life: 950 });
  }

  /** Bola de luz que viaja en arco. Al llegar llama a `onEnd`. */
  orb(from, to, color, { delay = 0, life = 620, size = 9, bend = 0.22, onEnd } = {}) {
    if (reducedMotion.matches) {
      onEnd?.();
      return;
    }
    const side = Math.random() < 0.5 ? -bend : bend;
    const control = {
      x: (from.x + to.x) / 2 - (to.y - from.y) * side,
      y: (from.y + to.y) / 2 + (to.x - from.x) * side,
    };
    this.#add({ paint: paintOrb, from, to, control, color, size, delay, life, onEnd });
  }

  confetti(x, y, count = 70) {
    for (let i = 0; i < count; i++) {
      const angle = between(-Math.PI * 0.95, -Math.PI * 0.05);
      const speed = between(250, 900);
      this.#add({
        paint: paintConfetti, x, y, delay: 0, color: CONFETTI[i % CONFETTI.length],
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        drag: 1.9, gravity: 950, size: between(9, 17), spin: between(-9, 9), life: between(1100, 2000),
      });
    }
  }

  #add(item) {
    if (reducedMotion.matches || this.#items.length >= MAX_ITEMS) return;
    this.#items.push({ age: 0, ...item });
  }
}

/** Sobre fondos oscuros las luces se suman; sobre claros, se quemarían. */
function lightMode(ctx) {
  if (theme.dark) ctx.globalCompositeOperation = 'lighter';
}

function paintSparkle(ctx, { x, y, color, size }, t) {
  lightMode(ctx);
  const r = size * (1 - t);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.dark ? lighten(color, 0.3) : color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function paintRing(ctx, { x, y, color, reach }, t) {
  lightMode(ctx);
  ctx.globalAlpha = (1 - t) ** 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 14 * (1 - t) + 1;
  ctx.beginPath();
  ctx.arc(x, y, reach * (1 - (1 - t) ** 3), 0, TAU);
  ctx.stroke();
}

function paintLabel(ctx, { x, y, text, color, size }, t) {
  const scale = t < 0.18 ? 0.5 + (t / 0.18) * 0.65 : 1.15 - Math.min(1, (t - 0.18) / 0.12) * 0.15;
  ctx.globalAlpha = t > 0.6 ? (1 - t) / 0.4 : 1;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  setText(ctx, text, { size, weight: 700 });
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.24;
  ctx.strokeStyle = 'rgba(15, 12, 30, .8)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = lighten(color, 0.45);
  ctx.fillText(text, 0, 0);
}

function paintOrb(ctx, { from, to, control, color, size }, t) {
  lightMode(ctx);
  for (let i = TRAIL; i >= 0; i--) {
    const raw = t - i * 0.032;
    if (raw < 0) continue;
    const p = raw * raw * (3 - 2 * raw);
    const q = 1 - p;
    const x = q * q * from.x + 2 * q * p * control.x + p * p * to.x;
    const y = q * q * from.y + 2 * q * p * control.y + p * p * to.y;
    const fade = 1 - i / (TRAIL + 1);
    ctx.globalAlpha = fade * (i ? 0.45 : 1);
    ctx.fillStyle = i ? color : lighten(color, 0.65);
    ctx.beginPath();
    ctx.arc(x, y, size * (0.35 + fade * 0.65), 0, TAU);
    ctx.fill();
  }
}

function paintConfetti(ctx, { x, y, color, size, spin, age }, t) {
  ctx.globalAlpha = Math.min(1, (1 - t) * 3);
  ctx.translate(x, y);
  ctx.rotate((spin * age) / 1000);
  // Al voltear, el papel se ve de canto.
  ctx.scale(1, Math.cos((age / 1000) * spin * 1.7));
  ctx.fillStyle = color;
  roundRect(ctx, -size / 2, -size / 3.4, size, size / 1.7, 2);
  ctx.fill();
}
