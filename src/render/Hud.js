import { LAYOUT } from '../config.js';
import { formatNumber, t } from '../i18n/i18n.js';
import { alpha, darken, lighten } from './color.js';
import { drawIcon } from './icons.js';
import { drawAd, drawText, glow, heartPath, linear, roundRect, setShadow, verticalGradient } from './shapes.js';
import { snowCap } from './snow.js';
import { theme } from './theme.js';

const { hearts: HEARTS, scoreBox: SCORE, bestBox: BEST } = LAYOUT;
const HEART_AREA = { x: -95, y: -95, w: 190, h: 190 };
const COUNT_SPEED = 0.012; // fracción de la distancia por ms

/** Centro del corazón `i` cuando hay `count`. */
export function heartCenter(i, count) {
  // Con tres corazones se juntan para no pisar los botones laterales.
  const gap = count > 2 ? HEARTS.gap * 0.9 : HEARTS.gap;
  return { x: HEARTS.x + (i - (count - 1) / 2) * gap, y: HEARTS.y };
}

/** Marcadores y corazones del panel izquierdo. Los botones son HTML (ver index.html). */
export class Hud {
  #time = 0;
  #score = 0;
  #best = 0;
  #bump = 0;

  reset({ score, best }) {
    this.#score = score;
    this.#best = best;
    this.#bump = 0;
  }

  /** Agranda un instante los puntos. `strength` va de 0 a 1. */
  bumpScore(strength) {
    this.#bump = Math.max(this.#bump, strength);
  }

  /** Los marcadores cuentan hasta el valor real en vez de saltar. */
  update(dt, { score, best }) {
    this.#time += dt;
    this.#bump *= Math.exp(-dt / 120);
    const approach = (shown, target) => {
      const next = shown + (target - shown) * Math.min(1, dt * COUNT_SPEED);
      return Math.abs(target - next) < 1 ? target : next;
    };
    this.#score = approach(this.#score, score);
    this.#best = approach(this.#best, best);
  }

  draw(ctx, sprites, game) {
    this.#drawScore(ctx, sprites, SCORE, t('score'), this.#score, 1 + this.#bump * 0.13);
    this.#drawScore(ctx, sprites, BEST, t('best'), this.#best);
    if (game.boostMoves) this.#drawBoost(ctx, sprites, game);

    const { hearts } = game.lives;
    hearts.forEach((state, i) => {
      const { x, y } = heartCenter(i, hearts.length);
      ctx.save();
      ctx.translate(x, y);
      if (state === 'active') {
        // Latido, más rápido si solo queda uno.
        const beat = (this.#time / (game.lives.active === 1 ? 1100 : 1600) + i * 0.12) % 1;
        const pump = 1 + Math.max(0, Math.sin(beat * 16) * Math.exp(-beat * 7)) * 0.1;
        ctx.scale(pump, pump);
      }
      sprites.draw(ctx, `heart-${state}`, HEART_AREA, (c) => paintHeart(c, state));
      ctx.restore();
    });
  }

  #drawScore(ctx, sprites, box, label, value, scale = 1) {
    const { x, y, w, h } = box;
    sprites.draw(ctx, `score-${x}`, { x: x - 25, y: y - 25, w: w + 50, h: h + 55 }, (c) => paintBox(c, box));
    drawText(ctx, label, x + w / 2, y + 32, { size: 22, color: theme.boxLabel, weight: 700, spacing: 3 });
    ctx.save();
    ctx.translate(x + w / 2, y + 78);
    ctx.scale(scale, scale);
    const text = formatNumber(Math.round(value));
    const font = { size: 55, weight: 800, maxWidth: w - 32 };
    drawText(ctx, text, 0, 3, { ...font, color: 'rgba(0, 0, 0, .35)' });
    drawText(ctx, text, 0, 0, { ...font, color: theme.text });
    ctx.restore();
  }

  /** Multiplicador activo y movimientos que le quedan, bajo los puntos. */
  #drawBoost(ctx, sprites, { multiplier, boostMoves }) {
    const middle = SCORE.x + SCORE.w / 2;
    const top = SCORE.y + SCORE.h - 10;
    const area = { x: middle - 115, y: top - 30, w: 230, h: 105 };
    const pulse = 1 + 0.03 * Math.sin(this.#time / 260);
    ctx.save();
    ctx.translate(middle, top + 22);
    ctx.scale(pulse, pulse);
    ctx.translate(-middle, -top - 22);
    sprites.draw(ctx, `boost-${multiplier}`, area, (c) => paintBoost(c, middle, top, multiplier));
    drawText(ctx, `×${multiplier}`, middle - 42, top + 23, { size: 32, color: '#ffffff', weight: 700 });
    drawText(ctx, `${boostMoves} →`, middle + 34, top + 23, { size: 24, color: '#ffffff' });
    ctx.restore();
  }
}

function paintBoost(ctx, middle, top, multiplier) {
  const [inner, outer, icon] = theme.slices[multiplier === 4 ? 'quad' : 'double'];
  roundRect(ctx, middle - 84, top, 168, 45, 22.5);
  ctx.save();
  setShadow(ctx, alpha(icon, 0.7), 22);
  ctx.fillStyle = verticalGradient(ctx, top, top + 45, [lighten(outer, 0.25), outer, inner]);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = lighten(icon, 0.4);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, .3)';
  ctx.fillRect(middle - 4, top + 11, 2, 23);
}

/** Placa de cristal con destellos en los cantos, como en la maqueta. */
function paintBox(ctx, { x, y, w, h }) {
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .4)', 20, 7);
  ctx.fillStyle = verticalGradient(ctx, y, y + h, [lighten(theme.box[0], 0.08), ...theme.box]);
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = verticalGradient(ctx, y, y + h * 0.5, ['rgba(255, 255, 255, .2)', 'rgba(255, 255, 255, .02)']);
  ctx.beginPath();
  ctx.ellipse(x + w * 0.4, y - 6, w * 0.8, h * 0.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, x + w / 2, y + h + 12, 110, theme.boxEdge, 0.35);
  ctx.restore();

  roundRect(ctx, x, y, w, h, 20);
  ctx.lineWidth = 3;
  ctx.strokeStyle = alpha(theme.boxEdge, 0.45);
  ctx.stroke();
  const faint = alpha(theme.boxEdge, 0);
  ctx.fillStyle = linear(ctx, x + 30, 0, x + w - 30, 0, [faint, lighten(theme.boxEdge, 0.6), faint]);
  for (const edge of [y, y + h]) ctx.fillRect(x + 30, edge - 1.5, w - 60, 3);
  if (theme.festive) snowCap(ctx, x + 10, y + 2, w - 20, 15, x);
}

function paintHeart(ctx, state) {
  if (state !== 'active') {
    paintHollowHeart(ctx, state === 'locked');
    return;
  }
  glow(ctx, 0, 0, 95, theme.heartGlow, 0.55);
  setShadow(ctx, 'rgba(0, 0, 0, .4)', 12, 5);
  drawIcon(ctx, 'heart', HEARTS.size);
}

/** Hueco del corazón: mismo marco que el lleno, con los colores apagados del tema. El bloqueado se abre con un anuncio. */
function paintHollowHeart(ctx, locked) {
  const idle = theme.heartIdle;
  const unit = HEARTS.size / 128;
  ctx.lineJoin = 'round';
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .35)', 8, 3);
  heartPath(ctx, HEARTS.size);
  ctx.strokeStyle = verticalGradient(ctx, -50, 50, [lighten(idle, 0.45), idle, darken(idle, 0.25)]);
  ctx.lineWidth = 14 * unit;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = verticalGradient(ctx, -50, 50, [darken(idle, 0.65), darken(idle, 0.45)]);
  ctx.fill();
  if (!locked) return;
  ctx.translate(0, -6);
  setShadow(ctx, 'rgba(0, 0, 0, .5)', 5, 3);
  drawAd(ctx, 36, theme.ui.accent, theme.ui.onAccent);
}
