import { LAYOUT } from '../config.js';
import { alpha, darken, lighten, mix } from './color.js';
import { drawIcon } from './icons.js';
import { glow, linear, roundRect, setShadow, verticalGradient } from './shapes.js';
import { theme } from './theme.js';

const { x, y, w, h, badge: BADGE, base: BASE } = LAYOUT.energyBar;
const TAU = Math.PI * 2;
const PAD = 7;
const INNER = { x: x + PAD, w: w - PAD * 2 };
const MIDDLE = x + w / 2;
/** Recorrido del nivel: entre la gota de la base y la medalla. */
const FULL = BADGE.y + BADGE.r + 14;
const EMPTY = BASE.y - BASE.r - 4;
const LIQUID_BOTTOM = BASE.y + BASE.r;
const FILL_SPEED = 0.006; // fracción de la distancia por ms
const BUBBLES = 12;
const TICKS = 20;
const AREA = { x: MIDDLE - 85, y: BADGE.y - 85, w: 170, h: BASE.y - BADGE.y + 170 };
const BADGE_AREA = { x: -90, y: -90, w: 180, h: 180 };
const LIGHT_AREA = { x: -70, y: -70, w: 140, h: 140 };

/** Tubo de cristal que se llena al puntuar. Al llegar a la medalla da una tirada. */
export class EnergyBar {
  /** Progreso mostrado: tiradas ganadas + fracción. Persigue al real. */
  #shown = 0;
  #flash = 0;
  #time = 0;
  /** Oleaje: crece cuando entra energía. */
  #slosh = 0;
  #ready = false;

  /** `game` para arrancar ya en su nivel, sin animar la subida. */
  reset(game) {
    this.#shown = game ? game.spinsEarned + game.energyRatio : 0;
    this.#flash = 0;
    this.#slosh = 0;
  }

  /** Nivel actual: adonde vuelan las chispas de las fusiones. */
  get head() {
    return { x: MIDDLE, y: EMPTY - (EMPTY - FULL) * (this.#shown % 1) };
  }

  update(dt, game) {
    this.#time += dt;
    this.#ready = game.spins > 0 && !game.over;
    const before = Math.floor(this.#shown);
    const target = game.spinsEarned + game.energyRatio;
    const step = (target - this.#shown) * Math.min(1, dt * FILL_SPEED);
    this.#shown += step;
    if (target - this.#shown < 0.0005) this.#shown = target;
    this.#slosh = Math.min(1, this.#slosh * Math.exp(-dt / 700) + step * 8);
    if (Math.floor(this.#shown) > before) this.#flash = 1;
    this.#flash = Math.max(0, this.#flash - dt / 900);
  }

  draw(ctx, sprites) {
    const level = this.head.y;
    sprites.draw(ctx, 'energy-track', AREA, paintTrack);
    const fill = verticalGradient(ctx, EMPTY, FULL, theme.energy);
    this.#drawGlow(ctx, fill, level);

    ctx.save();
    vesselPath(ctx);
    ctx.clip();
    this.#drawLiquid(ctx, fill, level);
    if (this.#flash) {
      ctx.globalAlpha = this.#flash;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(AREA.x, AREA.y, AREA.w, AREA.h);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(MIDDLE, level);
    ctx.globalAlpha = 0.65 + 0.2 * Math.sin(this.#time / 300) + this.#slosh * 0.15;
    sprites.draw(ctx, 'energy-light', LIGHT_AREA, (c) => glow(c, 0, 0, 62, '#ffffff', 0.6));
    ctx.restore();
    sprites.draw(ctx, 'energy-glass', AREA, paintGlass);
    this.#drawBadge(ctx, sprites);
  }

  #drawGlow(ctx, fill, level) {
    ctx.save();
    ctx.fillStyle = fill;
    for (const [spread, opacity] of [[4, 0.2], [10, 0.1], [17, 0.06]]) {
      ctx.globalAlpha = opacity * (1 + this.#flash * 2);
      ctx.beginPath();
      ctx.roundRect(x - spread, level - spread, w + spread * 2, BASE.y - level + spread, w / 2);
      ctx.arc(MIDDLE, BASE.y, BASE.r + spread, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Plasma con olas en la superficie, vetas de luz que suben y burbujas. */
  #drawLiquid(ctx, fill, level) {
    const height = LIQUID_BOTTOM - level;
    const wave = (px, phase) => Math.sin(px * 0.16 + this.#time / 210 + phase) * (2 + this.#slosh * 8);
    const surface = (offset, phase) => {
      ctx.beginPath();
      ctx.moveTo(AREA.x, LIQUID_BOTTOM);
      for (let px = -BASE.r; px <= BASE.r; px += 4) ctx.lineTo(MIDDLE + px, level + offset + wave(px, phase));
      ctx.lineTo(AREA.x + AREA.w, LIQUID_BOTTOM);
      ctx.closePath();
    };
    ctx.fillStyle = fill;
    ctx.globalAlpha = 0.5;
    surface(-5, 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    surface(0, 0);
    ctx.fill();
    ctx.clip();

    ctx.lineWidth = 5;
    for (const [i, opacity] of [0.28, 0.18].entries()) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
      ctx.beginPath();
      for (let py = level; py < LIQUID_BOTTOM; py += 12) {
        ctx.lineTo(MIDDLE + Math.sin(py / (46 + i * 17) + this.#time / (620 + i * 260) + i * 2) * 10, py);
      }
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, .75)';
    for (let i = 0; i < BUBBLES; i++) {
      const rise = (this.#time / (4200 + i * 530) + i * 0.37) % 1;
      ctx.beginPath();
      ctx.arc(MIDDLE + Math.sin(rise * 22 + i * 2) * 9, LIQUID_BOTTOM - rise * height, 1.6 + (i % 3), 0, TAU);
      ctx.fill();
    }
    // Filo brillante de la superficie.
    ctx.fillStyle = 'rgba(255, 255, 255, .85)';
    ctx.beginPath();
    ctx.ellipse(MIDDLE, level + 3 + wave(0, 0) * 0.5, INNER.w / 2, 3.5, 0, 0, TAU);
    ctx.fill();
  }

  /** Meta de la barra: la ruleta se enciende al acercarse y se agita al conseguirla. */
  #drawBadge(ctx, sprites) {
    const near = Math.max(0, (this.#shown % 1) - 0.6) / 0.4;
    ctx.save();
    ctx.translate(MIDDLE, BADGE.y);
    ctx.globalAlpha = Math.min(1, near * 0.6 + this.#flash + (this.#ready ? 0.55 + 0.2 * Math.sin(this.#time / 250) : 0));
    sprites.draw(ctx, 'energy-badge-glow', BADGE_AREA, (c) => glow(c, 0, 0, 88, theme.ui.accent, 0.9));
    ctx.globalAlpha = 1;
    const scale = 1 + this.#flash * 0.2 + (this.#ready ? 0.03 * Math.sin(this.#time / 220) : 0);
    ctx.scale(scale, scale);
    sprites.draw(ctx, 'energy-badge', BADGE_AREA, paintBadge);
    ctx.rotate(Math.sin(this.#flash * 26) * this.#flash * 0.35);
    ctx.globalAlpha = this.#ready ? 1 : 0.5 + near * 0.4;
    sprites.draw(ctx, 'energy-wheel', BADGE_AREA, (c) => drawIcon(c, 'wheel', BADGE.r * 1.42));
    ctx.restore();
  }
}

/** Interior del cristal: tubo y gota unidos. */
function vesselPath(ctx) {
  ctx.beginPath();
  ctx.rect(INNER.x, y, INNER.w, BASE.y - y);
  ctx.arc(MIDDLE, BASE.y, BASE.r - PAD, 0, TAU);
}

function paintTrack(ctx) {
  const { frameEdge: edge, energyTrack: track } = theme;
  const metal = linear(ctx, MIDDLE - BASE.r, 0, MIDDLE + BASE.r, 0, [lighten(edge, 0.5), edge, darken(edge, 0.35), lighten(edge, 0.15)]);
  // Dos veces: la primera deja la sombra de ambas piezas y la segunda borra la de la unión.
  for (const shadow of [true, false]) {
    ctx.save();
    if (shadow) setShadow(ctx, 'rgba(0, 0, 0, .5)', 18, 6);
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.rect(x, y, w, BASE.y - y);
    ctx.arc(MIDDLE, BASE.y, BASE.r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  vesselPath(ctx);
  ctx.fillStyle = linear(ctx, INNER.x, 0, INNER.x + INNER.w, 0, [darken(track, 0.5), darken(track, 0.15), mix(track, edge, 0.35)]);
  ctx.fill();
}

/** Escala grabada y reflejos: van por encima del líquido. */
function paintGlass(ctx) {
  for (let i = 1; i < TICKS; i++) {
    const major = i % 5 === 0;
    const at = EMPTY - ((EMPTY - FULL) * i) / TICKS;
    ctx.fillStyle = `rgba(255, 255, 255, ${major ? 0.6 : 0.28})`;
    ctx.fillRect(INNER.x + INNER.w - (major ? 16 : 9), at - 1, major ? 16 : 9, major ? 3 : 2);
  }
  ctx.fillStyle = linear(ctx, INNER.x, 0, INNER.x + INNER.w, 0, ['rgba(0, 0, 0, .2)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, .3)']);
  ctx.fillRect(INNER.x, y, INNER.w, BASE.y - BASE.r - y + 8);
  roundRect(ctx, INNER.x + 5, FULL, 5, EMPTY - FULL - 6, 2.5);
  ctx.fillStyle = verticalGradient(ctx, FULL, EMPTY, ['rgba(255, 255, 255, .65)', 'rgba(255, 255, 255, .25)', 'rgba(255, 255, 255, .5)']);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, .5)';
  ctx.beginPath();
  ctx.ellipse(MIDDLE - 10, BASE.y - 12, 9, 5.5, -0.7, 0, TAU);
  ctx.fill();

  // Abrazaderas metálicas.
  const gold = theme.wheelLine;
  for (const at of [FULL - 12, EMPTY - 2]) {
    ctx.save();
    setShadow(ctx, 'rgba(0, 0, 0, .45)', 6, 3);
    roundRect(ctx, x - 5, at, w + 10, 13, 6);
    ctx.fillStyle = linear(ctx, x - 5, 0, x + w + 5, 0, [darken(gold, 0.3), lighten(gold, 0.6), gold, darken(gold, 0.4)]);
    ctx.fill();
    ctx.restore();
  }
}

function paintBadge(ctx) {
  const gold = theme.wheelLine;
  const { r } = BADGE;
  const disc = (radius, fill) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .55)', 16, 5);
  disc(r, linear(ctx, -r, -r, r, r, [lighten(gold, 0.65), gold, darken(gold, 0.45), gold]));
  ctx.restore();
  disc(r - 6, verticalGradient(ctx, -r, r, [darken(theme.energyTrack, 0.5), theme.energyTrack]));
  ctx.strokeStyle = alpha(theme.ui.accent, 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();
}
