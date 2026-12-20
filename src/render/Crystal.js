import { LAYOUT } from '../config.js';
import { alpha, darken, lighten, mix } from './color.js';
import { drawFace } from './crystalFace.js';
import { glow, linear, setShadow } from './shapes.js';
import { theme } from './theme.js';

const { x, y, reach: REACH } = LAYOUT.crystal;
const TAU = Math.PI * 2;
const WAIST = 38;
const BULGE = 5;
const GLOW = REACH * 1.75;
const AREA = { x: -GLOW, y: -GLOW, w: GLOW * 2, h: GLOW * 2 };
const SPARK_AREA = { x: -30, y: -30, w: 60, h: 60 };
const SHARD_AREA = { x: -20, y: -20, w: 40, h: 40 };
const TIPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const WAISTS = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const STAR = starPath();
const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/** Duración de cada emoción, en ms. El dolor deja luego un rato de pena. */
const PAIN = 900;
const SORROW = 2600;
const JOY = 1900;
const WHIRL = 1100;
const GIGGLE = 900;
/** Cada cuánto lo recorre un reflejo y cuánto tarda en cruzarlo. */
const SHEEN = { every: 5200, lasts: 1100 };
const SLEEP_AFTER = 14000;
/** Movimientos de potenciador desde los que el brillo parpadea. */
const FADING_MOVES = 3;

/** Muelle amortiguado: da inercia a todo lo que hace el cristal. */
class Spring {
  value = 0;
  #velocity = 0;

  kick(force) {
    this.#velocity += force;
  }

  update(dt, target = 0) {
    const seconds = dt / 1000;
    this.#velocity += ((target - this.value) * 190 - this.#velocity * 11) * seconds;
    this.value += this.#velocity * seconds;
  }
}

/**
 * Criatura de cristal que une los 4 tableros. Respira, parpadea, acompaña los movimientos
 * con la mirada y reacciona a lo que pasa en la partida:
 *  x2 / x4        se tiñe del color del premio, con esquirlas en órbita
 *  vida perdida   se agrieta, tiembla y luego se recompone
 *  barra llena    salta y da una vuelta de alegría
 *  ruleta girando la mira; tablero casi lleno, se asusta; sin jugar, se duerme
 */
export class Crystal {
  #time = 0;
  #spin = 0;
  #pulse = 0;
  #hurt = 0;
  #joy = 0;
  #whirl = 0;
  #idle = 0;
  #blink = 0;
  #nextBlink = 2000;
  #mood = 'calm';
  #charge = 0;
  #fading = false;
  #glance = [0, 0];
  #nextGlance = 0;
  /** Cuánto se nota cada tinte, de 0 a 1. */
  #tints = { double: 0, quad: 0, hurt: 0 };
  #squash = new Spring();
  #leanX = new Spring();
  #leanY = new Spring();
  #lookX = new Spring();
  #lookY = new Spring();

  get mood() {
    return this.#mood;
  }

  reset() {
    this.#hurt = this.#joy = this.#whirl = this.#pulse = this.#idle = 0;
  }

  /** Destello breve. */
  pulse() {
    this.#pulse = 1;
    this.#squash.kick(2.2);
  }

  /** Acompaña un movimiento; `strength` (0 a 1) según lo que se haya fusionado. */
  nudge(dir, strength) {
    const [dx, dy] = DIRECTIONS[dir];
    this.#idle = 0;
    this.#glance = [dx, dy];
    this.#nextGlance = 900;
    this.#leanX.kick(dx * 110);
    this.#leanY.kick(dy * 110);
    this.#squash.kick(strength * 2.4);
    this.#pulse = Math.max(this.#pulse, strength * 0.6);
  }

  cheer() {
    this.#idle = 0;
    this.#joy = JOY;
    this.pulse();
  }

  /** Cosquillas: lo han tocado. */
  giggle() {
    this.#idle = 0;
    // Sin esperar al siguiente fotograma: puede abrirse un diálogo con su retrato.
    this.#mood = 'joy';
    this.#joy = Math.max(this.#joy, GIGGLE);
    this.#squash.kick(-3);
  }

  /** La alegría más grande: la barra se ha llenado. */
  celebrate() {
    this.cheer();
    this.#whirl = WHIRL;
  }

  wound() {
    this.#idle = 0;
    this.#joy = this.#whirl = 0;
    this.#hurt = PAIN + SORROW;
    this.#squash.kick(-4.5);
  }

  update(dt, game) {
    this.#time += dt;
    this.#idle += dt;
    const decay = (value, ms = dt) => Math.max(0, value - ms);
    this.#pulse = decay(this.#pulse, dt / 900);
    this.#hurt = decay(this.#hurt);
    this.#joy = decay(this.#joy);
    this.#whirl = decay(this.#whirl);
    this.#charge = game.energyRatio;
    this.#fading = game.boostMoves > 0 && game.boostMoves <= FADING_MOVES;
    this.#mood = this.#feel(game);

    const boosted = game.multiplier > 1;
    const ease = Math.min(1, dt * 0.006);
    const targets = {
      double: Number(game.multiplier === 2),
      quad: Number(game.multiplier === 4),
      hurt: Math.min(1, this.#hurt / SORROW),
    };
    for (const key of Object.keys(targets)) this.#tints[key] += (targets[key] - this.#tints[key]) * ease;
    this.#spin += (dt / 9000) * (1 + (boosted ? game.multiplier * 2 : 0) + this.#joy / 400);

    this.#updateGaze(dt, game);
    this.#squash.update(dt);
    this.#leanX.update(dt);
    this.#leanY.update(dt);
  }

  #feel(game) {
    if (this.#hurt > SORROW) return 'pain';
    if (this.#hurt || game.over) return 'sad';
    if (this.#joy) return 'joy';
    if (game.spinning) return 'excited';
    if (game.boards.some((board) => board.cells.filter((value) => !value).length < 2)) return 'worried';
    if (game.multiplier === 4) return 'fierce';
    if (game.multiplier === 2) return 'excited';
    return this.#idle > SLEEP_AFTER ? 'asleep' : 'calm';
  }

  #updateGaze(dt, game) {
    if ((this.#nextGlance -= dt) <= 0) {
      this.#nextGlance = 1200 + Math.random() * 2600;
      this.#glance = Math.random() < 0.45 ? [0, 0] : [Math.random() * 2 - 1, Math.random() * 1.4 - 0.7];
    }
    const [gx, gy] = game.spinning ? [-1, 0] : this.#glance; // la ruleta está a la izquierda
    this.#lookX.update(dt, gx);
    this.#lookY.update(dt, gy);

    if ((this.#nextBlink -= dt) <= 0) {
      this.#blink = 1;
      // A veces parpadea dos veces seguidas.
      this.#nextBlink = Math.random() < 0.2 ? 260 : 1800 + Math.random() * 3200;
    }
    this.#blink = Math.max(0, this.#blink - dt / 170);
  }

  draw(ctx, sprites) {
    const asleep = this.#mood === 'asleep';
    const breath = Math.sin(this.#time / (asleep ? 1500 : 900));
    const flicker = this.#fading ? 0.55 + 0.45 * Math.sin(this.#time / 90) : 1;
    const tints = { double: this.#tints.double * flicker, quad: this.#tints.quad * flicker, hurt: this.#tints.hurt };
    const boost = Math.max(tints.double, tints.quad);
    const shake = Math.max(0, this.#hurt - SORROW) / PAIN + tints.quad * 0.1 + (this.#mood === 'worried' ? 0.14 : 0);
    const whirl = 1 - this.#whirl / WHIRL;
    const jump = this.#whirl ? Math.sin(whirl * Math.PI) : 0;

    ctx.save();
    ctx.translate(
      x + this.#leanX.value + Math.sin(this.#time / 17) * shake * 9,
      y + this.#leanY.value + Math.cos(this.#time / 13) * shake * 6,
    );

    const light = (asleep ? 0.35 : 0.6) + breath * 0.12 + this.#charge * 0.2 + this.#pulse + boost * 0.2;
    this.#drawTinted(ctx, sprites, 'crystal-glow', tints, Math.min(1, light), (c, palette) => glow(c, 0, 0, GLOW, palette[1], 0.6));
    ctx.save();
    ctx.rotate(this.#spin);
    const rays = (asleep ? 0.12 : 0.3) + breath * 0.1 + this.#charge * 0.15 + this.#pulse + boost * 0.35;
    this.#drawTinted(ctx, sprites, 'crystal-rays', tints, Math.min(1, rays) * (1 - tints.hurt * 0.7), paintRays);
    ctx.restore();
    this.#drawShards(ctx, sprites, 'double', tints.double, 3);
    this.#drawShards(ctx, sprites, 'quad', tints.quad, 5);

    ctx.save();
    const size = 1 + breath * 0.018 + this.#pulse * 0.08 + jump * 0.25 + boost * 0.05 - tints.hurt * 0.1;
    const squash = Math.max(-0.35, Math.min(0.35, this.#squash.value));
    ctx.scale(size * (1 - squash * 0.6), size * (1 + squash));
    // Una vuelta entera que empieza y acaba despacio. La cara no gira, para que se lea.
    ctx.save();
    ctx.rotate(this.#leanX.value * 0.012 + (this.#whirl ? (whirl - Math.sin(whirl * TAU) / TAU) * TAU : 0));
    this.#drawTinted(ctx, sprites, 'crystal', tints, 1, paintStar);
    this.#drawSheen(ctx);
    if (theme.festive) sprites.draw(ctx, 'crystal-hat', AREA, paintHat);
    if (tints.hurt > 0.02) {
      ctx.globalAlpha = tints.hurt;
      sprites.draw(ctx, 'crystal-cracks', AREA, paintCracks);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    drawFace(ctx, this.#mood, {
      look: [this.#lookX.value, this.#lookY.value],
      blink: Math.sin(this.#blink * Math.PI),
      time: this.#time,
    });
    if (!asleep && !this.#whirl) this.#drawTwinkle(ctx, sprites);
    ctx.restore();
    ctx.restore();
  }

  /** Dibuja la pieza normal y, encima, la misma con los colores de cada estado. */
  #drawTinted(ctx, sprites, key, tints, opacity, paint) {
    ctx.globalAlpha = opacity;
    sprites.draw(ctx, key, AREA, (c) => paint(c, theme.crystal));
    for (const [state, amount] of Object.entries(tints)) {
      if (amount < 0.02) continue;
      ctx.globalAlpha = opacity * amount;
      sprites.draw(ctx, `${key}-${state}`, AREA, (c) => paint(c, statePalette(state)));
    }
    ctx.globalAlpha = 1;
  }

  /** Esquirlas en órbita: aparecen con el potenciador y vuelven al cuerpo cuando acaba. */
  #drawShards(ctx, sprites, state, amount, count) {
    if (amount < 0.02) return;
    for (let i = 0; i < count; i++) {
      const angle = this.#time / (state === 'quad' ? 520 : 850) + (i / count) * TAU;
      const radius = (74 + Math.sin(this.#time / 400 + i * 2) * 8) * amount;
      ctx.save();
      ctx.globalAlpha = amount;
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.rotate(angle * 2);
      sprites.draw(ctx, `shard-${state}`, SHARD_AREA, (c) => paintShard(c, statePalette(state)));
      ctx.restore();
    }
  }

  /** Reflejo que lo cruza en diagonal de vez en cuando. */
  #drawSheen(ctx) {
    const progress = (this.#time % SHEEN.every) / SHEEN.lasts;
    if (progress > 1) return;
    const at = (progress * 2 - 1) * REACH * 0.8;
    const [clear, white] = ['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, .75)'];
    ctx.save();
    ctx.clip(STAR);
    ctx.fillStyle = linear(ctx, at - 22, at - 22, at + 22, at + 22, [clear, white, clear]);
    ctx.fillRect(-REACH, -REACH, REACH * 2, REACH * 2);
    ctx.restore();
  }

  /** Destello que recorre las puntas. */
  #drawTwinkle(ctx, sprites) {
    const turn = (this.#time / 1700) % 4;
    const [tx, ty] = TIPS[Math.floor(turn)];
    const shine = Math.max(0.01, Math.sin((turn % 1) * Math.PI));
    ctx.save();
    ctx.translate(tx * REACH * 0.8, ty * REACH * 0.8);
    ctx.globalAlpha = shine * 0.9;
    ctx.scale(shine, shine);
    sprites.draw(ctx, 'spark', SPARK_AREA, paintSpark);
    ctx.restore();
  }
}

/** Mismos papeles que `theme.crystal`: [luz, principal, sombra, frío, rosado]. */
function statePalette(state) {
  const main = state === 'hurt' ? '#e0354f' : theme.slices[state][2];
  const deep = state === 'hurt' ? '#5a1830' : theme.slices[state][1];
  return [lighten(main, 0.75), main, deep, lighten(main, 0.45), mix(main, deep, 0.4)];
}

function paintShard(ctx, [light, main, deep]) {
  glow(ctx, 0, 0, 19, main, 0.8);
  triangle(ctx, [[0, -14], [6, 0], [0, 14]], deep);
  triangle(ctx, [[0, -14], [-6, 0], [0, 14]], light);
}

function paintRays(ctx, [light, main]) {
  for (let i = 0; i < 12; i++) {
    const length = GLOW * (i % 2 ? 0.95 : 0.68);
    ctx.save();
    ctx.rotate((i / 12) * TAU);
    ctx.fillStyle = linear(ctx, 0, 0, 0, -length, [alpha(light, 0.75), alpha(main, 0.2), alpha(main, 0)]);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(0, -length);
    ctx.lineTo(5, 0);
    ctx.fill();
    ctx.restore();
  }
}

/** Destello en cruz de unos 60 px. */
export function paintSpark(ctx) {
  glow(ctx, 0, 0, 16, '#ffffff', 0.8);
  ctx.fillStyle = '#ffffff';
  for (const [w, h] of [[2.2, 28], [28, 2.2]]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, TAU);
    ctx.fill();
  }
}

/** Gorro de Papá Noel en la punta de arriba. */
function paintHat(ctx) {
  ctx.save();
  ctx.translate(0, -66);
  ctx.rotate(-0.12);
  setShadow(ctx, 'rgba(0, 0, 0, .35)', 8, 3);
  ctx.beginPath();
  ctx.moveTo(-25, 0);
  ctx.bezierCurveTo(-20, -34, -8, -62, 14, -66);
  ctx.bezierCurveTo(36, -68, 46, -50, 48, -34);
  ctx.bezierCurveTo(38, -44, 28, -44, 22, -38);
  ctx.bezierCurveTo(25, -24, 26, -10, 25, 0);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, -25, 0, 30, -20, ['#ff5a5a', '#d81f35', '#9c1026']);
  ctx.fill();
  const fluff = (px, py, r) => {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  };
  ctx.fillStyle = '#ffffff';
  for (let px = -26; px <= 26; px += 8.6) fluff(px, 2 - Math.cos(px / 20) * 3, 8);
  fluff(49, -27, 11);
  ctx.restore();
}

/** Grietas que salen del centro hacia las puntas. */
function paintCracks(ctx) {
  const cracks = [
    [[8, -30], [2, -48], [11, -60], [3, -84]],
    [[30, 6], [46, -3], [60, 5], [80, -2]],
    [[-6, 32], [4, 50], [-5, 66], [1, 88]],
    [[-32, -5], [-50, 4], [-64, -4]],
    [[22, 22], [12, 36], [16, 46]],
  ];
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [color, width, shift] of [['rgba(255, 255, 255, .7)', 2, 1.6], ['#3a0a1c', 2.6, 0]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const points of cracks) {
      ctx.beginPath();
      points.forEach(([px, py]) => ctx.lineTo(px + shift, py + shift));
      ctx.stroke();
    }
  }
}

function triangle(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = fill;
  ctx.lineWidth = 0.8;
  ctx.fill();
  ctx.stroke();
}

/** Silueta: estrella de cuatro puntas con los lados algo abombados. */
function starPath() {
  const path = new Path2D();
  const points = TIPS.flatMap(([tx, ty], i) => [
    [tx * REACH, ty * REACH],
    [WAISTS[i][0] * WAIST, WAISTS[i][1] * WAIST],
  ]);
  path.moveTo(...points[0]);
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    const out = BULGE / Math.hypot(bx - ax, by - ay);
    path.quadraticCurveTo((ax + bx) / 2 + (by - ay) * out, (ay + by) / 2 - (bx - ax) * out, bx, by);
  });
  path.closePath();
  return path;
}

/** Filo interior: lo que queda de la silueta al restarle ella misma desplazada. */
function paintEdge(ctx, dx, dy, color) {
  const rest = new Path2D();
  rest.rect(-GLOW, -GLOW, GLOW * 2, GLOW * 2);
  rest.addPath(STAR, new DOMMatrix().translate(dx, dy));
  ctx.fillStyle = color;
  ctx.fill(rest, 'evenodd');
}

function paintStar(ctx, [light, main, deep, cool, rose]) {
  const violet = mix(rose, '#8f9bff', 0.55);
  /** Por punta, dos facetas: [color junto al centro, color en la punta]. */
  const facets = [
    [[light, main], [main, deep]],
    [[rose, cool], [violet, main]],
    [[cool, violet], [main, light]],
    [[deep, main], [light, main]],
  ];
  ctx.lineJoin = 'round';

  // Contorno oscuro con sombra: lo separa de las fichas en cualquier tema.
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .45)', 14, 5);
  ctx.strokeStyle = darken(deep, 0.4);
  ctx.lineWidth = 8;
  ctx.stroke(STAR);
  ctx.restore();
  ctx.fillStyle = linear(ctx, -50, -70, 50, 70, [light, main, deep]);
  ctx.fill(STAR);

  ctx.save();
  ctx.clip(STAR);
  TIPS.forEach(([tx, ty], i) => {
    const tip = [tx * REACH, ty * REACH];
    const middle = [tx * REACH * 0.6, ty * REACH * 0.6];
    [WAISTS[(i + 3) % 4], WAISTS[i]].forEach(([wx, wy], side) => {
      const waist = [wx * WAIST, wy * WAIST];
      const [near, far] = facets[i][side];
      triangle(ctx, [[0, 0], tip, waist], linear(ctx, ...waist, ...tip, [near, far, lighten(far, 0.55)]));
      // Faceta interior: refracta el color contrario.
      triangle(
        ctx,
        [[0, 0], middle, [waist[0] * 0.78, waist[1] * 0.78]],
        linear(ctx, 0, 0, ...middle, ['#ffffff', alpha(lighten(far, 0.45), 0.85), alpha(near, 0.55)]),
      );
    });
    // Arista de la punta. No llega al centro para no cruzar la cara.
    ctx.strokeStyle = linear(ctx, ...middle, ...tip, ['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, .9)']);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...middle);
    ctx.lineTo(...tip);
    ctx.stroke();
  });
  // Volumen: luz arriba a la izquierda, sombra abajo a la derecha.
  paintEdge(ctx, -7, -8, alpha(deep, 0.5));
  paintEdge(ctx, 6, 7, 'rgba(255, 255, 255, .35)');
  paintEdge(ctx, 2.5, 3, 'rgba(255, 255, 255, .7)');
  // Centro luminoso: sobre él se dibuja la cara.
  glow(ctx, 0, 0, 62, '#ffffff', 0.95);
  // Reflejos de vidrio: [x, y, ancho, alto, giro].
  ctx.fillStyle = 'rgba(255, 255, 255, .85)';
  for (const [px, py, ...shape] of [[-10, -68, 3, 13, 0.24], [-15, -49, 2.6, 4, 0.24], [-70, -9, 12, 2.8, -0.3], [9, 74, 2.2, 8, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(px, py, ...shape, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = linear(ctx, -60, -60, 60, 60, ['#ffffff', lighten(main, 0.6), main, lighten(cool, 0.4)]);
  ctx.lineWidth = 3;
  ctx.stroke(STAR);
}
