import { LAYOUT, TIMING, WHEEL_PRIZES } from '../config.js';
import { alpha, darken, lighten, mix } from './color.js';
import { drawIcon } from './icons.js';
import { drawLock, glow, linear, roundRect, setShadow, verticalGradient } from './shapes.js';
import { theme } from './theme.js';

const TAU = Math.PI * 2;
const SLICE = TAU / WHEEL_PRIZES.length;
const { x: X, y: Y, r: R } = LAYOUT.wheel;
/** Radio del disco que gira; el resto, hasta R, es el aro con bombillas. */
const DISC = R - 28;
const HUB = 54;
const BULBS = 26;
const BULB_RING = R - 14;
const TURNS = 6;
const WIN_MS = 2600;
const AREA = { x: -R - 40, y: -R - 40, w: R * 2 + 80, h: R * 2 + 100 };
const AURA_AREA = { x: -R * 1.25, y: -R * 1.25, w: R * 2.5, h: R * 2.5 };
const DISC_AREA = { x: -DISC, y: -DISC, w: DISC * 2, h: DISC * 2 };
const BULB_AREA = { x: -22, y: -22, w: 44, h: 44 };
const HUB_AREA = { x: -HUB - 25, y: -HUB - 25, w: HUB * 2 + 50, h: HUB * 2 + 50 };
const POINTER_AREA = { x: -45, y: -35, w: 90, h: 110 };

/** Símbolo de cada premio y su tamaño: todos dejan aire a los lados del segmento. */
const ICONS = {
  heart: ['heart-plus', 74],
  double: ['x2', 71],
  quad: ['x4', 71],
  fuse: ['fuse', 74],
  ticket: ['ticket', 78],
};
/** Distancia del centro a los símbolos: cuanto más fuera, más ancho es el segmento. */
const ICON_RING = DISC * 0.785;

export class Wheel {
  #angle = 0;
  #spin = null;
  #win = null;
  #time = 0;
  /** Cuánto empujan los topes a la aguja, de 0 a 1. */
  #flick = 0;

  reset() {
    this.#spin = null;
    this.#win = null;
  }

  /** Gira hasta que el segmento `index` quede bajo la aguja. */
  spinTo(index, { onTick, onStop }) {
    const from = this.#angle % TAU;
    // Se para en un punto cualquiera del segmento, lejos de los bordes.
    const jitter = (Math.random() - 0.5) * SLICE * 0.6;
    this.#win = null;
    this.#spin = { index, from, to: TAU * TURNS - index * SLICE + jitter, elapsed: 0, onTick, onStop };
  }

  update(dt) {
    this.#time += dt;
    this.#flick *= Math.exp(-dt / 70);
    if (this.#win && (this.#win.left -= dt) <= 0) this.#win = null;
    if (!this.#spin) return;

    const { index, from, to, onTick, onStop } = this.#spin;
    const t = Math.min((this.#spin.elapsed += dt) / TIMING.spin, 1);
    // Redondear cambia justo en la frontera entre dos segmentos: ahí está el tope.
    const before = Math.round(this.#angle / SLICE);
    this.#angle = from + (to - from) * (1 - (1 - t) ** 3.4);
    if (Math.round(this.#angle / SLICE) !== before) {
      this.#flick = 1;
      onTick();
    }
    if (t < 1) return;
    this.#spin = null;
    this.#win = { index, left: WIN_MS };
    onStop();
  }

  /** @param {{ ready: boolean }} state `ready` si hay alguna tirada disponible */
  draw(ctx, sprites, { ready }) {
    const spinning = this.#spin !== null;
    ctx.save();
    ctx.translate(X, Y);
    if (ready || spinning || this.#win) {
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(this.#time / 320);
      sprites.draw(ctx, 'wheel-aura', AURA_AREA, (c) => glow(c, 0, 0, R * 1.25, theme.ui.accent, 0.7));
      ctx.globalAlpha = 1;
    }
    sprites.draw(ctx, 'wheel-base', AREA, paintBase);
    this.#drawBulbs(ctx, sprites, { ready, spinning });

    ctx.save();
    ctx.rotate(this.#angle);
    sprites.draw(ctx, 'wheel-disc', DISC_AREA, paintDisc);
    if (this.#win) this.#drawWin(ctx);
    ctx.restore();
    sprites.draw(ctx, 'wheel-gloss', DISC_AREA, paintGloss);

    const active = ready || spinning;
    ctx.save();
    if (ready && !spinning) {
      const beat = 1 + 0.04 * Math.sin(this.#time / 220);
      ctx.scale(beat, beat);
    }
    sprites.draw(ctx, active ? 'wheel-hub-on' : 'wheel-hub', HUB_AREA, (c) => paintHub(c, active));
    ctx.restore();

    ctx.translate(0, -R + 2);
    ctx.rotate(-this.#flick * 0.42);
    sprites.draw(ctx, 'wheel-pointer', POINTER_AREA, paintPointer);
    ctx.restore();
  }

  /** Se apaga el resto del disco y late el premio. */
  #drawWin(ctx) {
    ctx.globalAlpha = 0.5 * Math.min(1, this.#win.left / 400);
    ctx.fillStyle = '#000000';
    slicePath(ctx, this.#win.index, true);
    ctx.fill();
    ctx.globalAlpha *= 0.2 + 0.2 * Math.sin(this.#time / 90);
    ctx.fillStyle = '#ffffff';
    slicePath(ctx, this.#win.index);
    ctx.fill();
  }

  #drawBulbs(ctx, sprites, { ready, spinning }) {
    const step = Math.floor(this.#time / (spinning ? 60 : 420));
    for (let i = 0; i < BULBS; i++) {
      let on = ready && (i + step) % 2 === 0;
      if (spinning) on = (i + step) % 4 < 2;
      if (this.#win) on = Math.floor(this.#time / 160) % 2 === 0;
      const angle = ((i + 0.5) / BULBS) * TAU;
      ctx.save();
      ctx.translate(Math.cos(angle) * BULB_RING, Math.sin(angle) * BULB_RING);
      sprites.draw(ctx, on ? 'bulb-on' : 'bulb-off', BULB_AREA, (c) => paintBulb(c, on));
      ctx.restore();
    }
  }
}

/** Contorno de un segmento o, con `rest`, de todos los demás. */
function slicePath(ctx, index, rest = false) {
  const start = (index - 0.5) * SLICE - TAU / 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  if (rest) ctx.arc(0, 0, DISC, start + SLICE, start + TAU);
  else ctx.arc(0, 0, DISC, start, start + SLICE);
  ctx.closePath();
}

function circle(ctx, radius) {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
}

/** Soporte y aro metálico: no giran. */
function paintBase(ctx) {
  const [top, bottom] = theme.wheel;
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .45)', 16, 6);
  ctx.beginPath();
  ctx.moveTo(-62, R - 24);
  ctx.lineTo(62, R - 24);
  ctx.lineTo(109, R + 25);
  ctx.lineTo(-109, R + 25);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -109, 0, 109, 0, [darken(bottom, 0.2), top, darken(bottom, 0.2)]);
  ctx.fill();
  roundRect(ctx, -122, R + 20, 244, 10, 5);
  ctx.fillStyle = verticalGradient(ctx, R + 20, R + 30, [lighten(top, 0.35), bottom]);
  ctx.fill();
  ctx.restore();

  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .55)', 28, 10);
  circle(ctx, R);
  ctx.fillStyle = linear(ctx, -R, -R, R, R, [lighten(top, 0.35), top, bottom, darken(bottom, 0.3), top]);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = verticalGradient(ctx, -R, R, [lighten(top, 0.55), alpha(top, 0.2), darken(bottom, 0.4)]);
  ctx.lineWidth = 3;
  circle(ctx, R - 1.5);
  ctx.stroke();

  // Canal donde van las bombillas.
  ctx.strokeStyle = alpha(darken(bottom, 0.45), 0.75);
  ctx.lineWidth = 15;
  circle(ctx, BULB_RING);
  ctx.stroke();

  // Junta dorada entre aro y disco.
  const gold = theme.wheelLine;
  ctx.strokeStyle = linear(ctx, -DISC, -DISC, DISC, DISC, [lighten(gold, 0.6), gold, darken(gold, 0.4), gold, lighten(gold, 0.4)]);
  ctx.lineWidth = 8;
  circle(ctx, DISC + 3);
  ctx.stroke();
}

function paintDisc(ctx) {
  WHEEL_PRIZES.forEach((prize, i) => {
    const [inner, outer, icon] = theme.slices[prize];
    const fill = ctx.createRadialGradient(0, 0, HUB * 0.8, 0, 0, DISC);
    fill.addColorStop(0, mix(inner, outer, 0.5));
    fill.addColorStop(0.5, mix(inner, outer, 0.65));
    fill.addColorStop(0.92, lighten(outer, 0.1));
    fill.addColorStop(1, darken(outer, 0.2));
    slicePath(ctx, i);
    ctx.fillStyle = fill;
    ctx.fill();

    // Luz interior en los bordes, como un vidrio de color.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = alpha(icon, 0.3);
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(i * SLICE);
    ctx.translate(0, -ICON_RING);
    setShadow(ctx, 'rgba(0, 0, 0, .45)', 9, 4);
    drawIcon(ctx, ...ICONS[prize]);
    ctx.restore();
  });

  // Radios metálicos.
  const gold = theme.wheelLine;
  ctx.fillStyle = linear(ctx, -2, 0, 2, 0, [lighten(gold, 0.5), darken(gold, 0.3)]);
  for (let i = 0; i < WHEEL_PRIZES.length; i++) {
    ctx.save();
    ctx.rotate((i + 0.5) * SLICE);
    ctx.fillRect(-1.5, -DISC, 3, DISC - HUB);
    ctx.restore();
  }
}

/** Reflejo del cristal que cubre el disco. No gira con él. */
function paintGloss(ctx) {
  circle(ctx, DISC);
  ctx.clip();
  const edge = ctx.createRadialGradient(0, 0, DISC * 0.8, 0, 0, DISC);
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(0, 0, 0, .2)');
  ctx.fillStyle = edge;
  ctx.fillRect(-DISC, -DISC, DISC * 2, DISC * 2);
  ctx.fillStyle = verticalGradient(ctx, -DISC, 0, ['rgba(255, 255, 255, .2)', 'rgba(255, 255, 255, .02)']);
  ctx.beginPath();
  ctx.ellipse(-DISC * 0.12, -DISC * 0.72, DISC * 0.95, DISC * 0.58, -0.16, 0, TAU);
  ctx.fill();
}

function paintBulb(ctx, on) {
  const warm = theme.ui.accent;
  if (on) glow(ctx, 0, 0, 22, warm, 0.9);
  const light = ctx.createRadialGradient(-2, -2, 0, 0, 0, 6);
  light.addColorStop(0, on ? '#ffffff' : lighten(theme.wheel[0], 0.4));
  light.addColorStop(1, on ? lighten(warm, 0.3) : darken(theme.wheel[0], 0.15));
  ctx.fillStyle = light;
  circle(ctx, 6);
  ctx.fill();
}

/** Centro: candado sin tiradas; botón encendido cuando se puede girar. */
function paintHub(ctx, active) {
  const { accent, onAccent } = theme.ui;
  const gold = theme.wheelLine;
  const [top, bottom] = active ? [lighten(accent, 0.3), darken(accent, 0.12)] : theme.wheelHub.map((color) => mix(color, gold, 0.2));
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .6)', 18, 5);
  ctx.fillStyle = linear(ctx, -HUB, -HUB, HUB, HUB, [lighten(gold, 0.65), gold, darken(gold, 0.45), gold]);
  circle(ctx, HUB);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = verticalGradient(ctx, -HUB, HUB, [darken(bottom, 0.35), bottom]);
  circle(ctx, HUB - 7);
  ctx.fill();
  ctx.fillStyle = verticalGradient(ctx, -HUB, HUB, [top, bottom]);
  circle(ctx, HUB - 10);
  ctx.fill();

  ctx.fillStyle = verticalGradient(ctx, -HUB, 0, ['rgba(255, 255, 255, .4)', 'rgba(255, 255, 255, .03)']);
  ctx.beginPath();
  ctx.ellipse(0, -HUB * 0.36, HUB * 0.66, HUB * 0.4, 0, 0, TAU);
  ctx.fill();

  if (!active) {
    setShadow(ctx, 'rgba(0, 0, 0, .6)', 5, 3);
    drawLock(ctx, 54, '#e3e6f2', bottom);
    return;
  }
  drawSpinArrows(ctx, onAccent);
}

/** Dos flechas que se persiguen: media vuelta de una es la otra, así que el centro es exacto. */
function drawSpinArrows(ctx, color) {
  const radius = 21;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 7.5;
  ctx.lineJoin = 'round';
  for (const turn of [0, TAU / 2]) {
    ctx.save();
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.arc(0, 0, radius, TAU * 0.54, TAU * 0.86);
    ctx.stroke();
    ctx.rotate(TAU * 0.86);
    ctx.beginPath();
    ctx.moveTo(radius - 12, -1);
    ctx.lineTo(radius + 12, -1);
    ctx.lineTo(radius, 15);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function pointerPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-23, -14);
  ctx.lineTo(23, -14);
  ctx.lineTo(0, 46);
  ctx.closePath();
}

/** Aguja de metal facetada, con el eje en (0, 0). */
function paintPointer(ctx) {
  ctx.lineJoin = 'round';
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .6)', 12, 5);
  pointerPath(ctx);
  ctx.fillStyle = '#c9cede';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = linear(ctx, -23, 0, 0, 0, ['#ffffff', '#c3c9dc']);
  ctx.fillRect(-23, -14, 23, 60);
  ctx.fillStyle = linear(ctx, 0, 0, 23, 0, ['#9298b2', '#5f6580']);
  ctx.fillRect(0, -14, 23, 60);
  ctx.restore();
  pointerPath(ctx);
  ctx.strokeStyle = '#f4f6ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}
