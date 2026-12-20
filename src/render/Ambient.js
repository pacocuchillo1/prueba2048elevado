import { LAYOUT } from '../config.js';
import { alpha, lighten } from './color.js';
import { paintSpark } from './Crystal.js';
import { CONFETTI, noise } from './scenes.js';
import { glow, linear, roundRect } from './shapes.js';
import { snowflake } from './snow.js';
import { theme } from './theme.js';

const TAU = Math.PI * 2;
const COUNT = 34;
const MARGIN = 60;
const SPARK_AREA = { x: -30, y: -30, w: 60, h: 60 };
const DOT_AREA = { x: -16, y: -16, w: 32, h: 32 };

/**
 * Partículas que dan vida al fondo. No guardan estado: su posición se calcula con el
 * tiempo, así que cambiar de tema o de tamaño no necesita reiniciar nada.
 */
export class Ambient {
  #time = 0;

  update(dt) {
    this.#time += dt / 1000;
  }

  /** @param area límites visibles en coordenadas de diseño */
  draw(ctx, sprites, area) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(LAYOUT.panelWidth, area.top, area.right - LAYOUT.panelWidth, area.bottom - area.top);
    ctx.clip();
    KINDS[theme.ambient](ctx, sprites, area, this.#time);
    ctx.restore();
  }
}

/** Recorre las partículas, que cruzan la pantalla en vertical a velocidades distintas. */
function drift(ctx, area, time, { count = COUNT, speed, sway = 20 }, paint) {
  const width = area.right - LAYOUT.panelWidth;
  const height = area.bottom - area.top + MARGIN * 2;
  for (let i = 0; i < count; i++) {
    const pace = speed * (0.6 + noise(i + 20) * 0.9);
    const travelled = (((time * pace) / height + noise(i + 50)) % 1 + 1) % 1;
    ctx.save();
    ctx.translate(
      LAYOUT.panelWidth + noise(i) * width + Math.sin(time * 0.7 + i * 1.9) * sway,
      area.top - MARGIN + travelled * height,
    );
    paint(i, travelled);
    ctx.restore();
  }
}

const KINDS = {
  /** Estrellas que titilan y, de vez en cuando, una fugaz. */
  stars(ctx, sprites, area, time) {
    const width = area.right - LAYOUT.panelWidth;
    for (let i = 0; i < COUNT; i++) {
      const shine = Math.max(0, Math.sin(time * (0.5 + noise(i + 7)) + i * 2.4));
      if (shine < 0.05) continue;
      const size = shine * (0.25 + noise(i + 31) * 0.4);
      ctx.save();
      ctx.translate(LAYOUT.panelWidth + noise(i + 80) * width, area.top + noise(i + 130) * (area.bottom - area.top));
      ctx.scale(size, size);
      ctx.globalAlpha = shine;
      sprites.draw(ctx, 'spark', SPARK_AREA, paintSpark);
      ctx.restore();
    }
    const cycle = time / 7;
    const flight = (cycle % 1) * 7; // segundos desde que sale
    if (flight > 1) return;
    const turn = Math.floor(cycle);
    const x = LAYOUT.panelWidth + noise(turn) * width + flight * 620;
    const y = area.top + noise(turn + 5) * 300 + flight * 260;
    ctx.globalAlpha = Math.sin(flight * Math.PI);
    ctx.strokeStyle = linear(ctx, x - 170, y - 71, x, y, ['rgba(255, 255, 255, 0)', '#ffffff']);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 170, y - 71);
    ctx.lineTo(x, y);
    ctx.stroke();
  },

  bubbles(ctx, sprites, area, time) {
    drift(ctx, area, time, { speed: -55 }, (i) => {
      const r = 4 + noise(i + 11) ** 2 * 17;
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = 'rgba(190, 245, 255, .14)';
      ctx.strokeStyle = 'rgba(215, 250, 255, .8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.38, -r * 0.4, r * 0.2, 0, TAU);
      ctx.fill();
    });
  },

  /** Nieve a dos distancias: puntos lejanos y copos dibujados. */
  snow(ctx, sprites, area, time) {
    drift(ctx, area, time, { count: 80, speed: 62, sway: 34 }, (i) => {
      const near = i % 5 === 0;
      const size = 0.35 + noise(i + 15) * 0.75;
      ctx.globalAlpha = near ? 0.9 : 0.35 + noise(i + 3) * 0.5;
      ctx.scale(size, size);
      if (!near) {
        sprites.draw(ctx, 'ambient-dot', DOT_AREA, (c) => paintDot(c, '#dff1ff'));
        return;
      }
      ctx.rotate(time * 0.4 + i);
      sprites.draw(ctx, 'ambient-flake', DOT_AREA, (c) => snowflake(c, 14, '#ffffff'));
    });
  },

  sparks(ctx, sprites, area, time) {
    drift(ctx, area, time, { speed: -70, sway: 8 }, (i) => {
      const color = i % 2 ? 0 : 1;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(time * 3 + i * 2);
      sprites.draw(ctx, `ambient-neon-${color}`, DOT_AREA, (c) => paintDot(c, color ? '#00e5ff' : '#ff3fb4'));
    });
  },

  sprinkles(ctx, sprites, area, time) {
    drift(ctx, area, time, { speed: 42 }, (i) => {
      ctx.rotate(time * (noise(i + 4) - 0.5) * 2 + i);
      const color = CONFETTI[i % CONFETTI.length];
      ctx.fillStyle = color;
      roundRect(ctx, -14, -5, 28, 10, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, .55)';
      roundRect(ctx, -10, -3.5, 16, 3, 1.5);
      ctx.fill();
    });
  },

  squares(ctx, sprites, area, time) {
    drift(ctx, area, time, { count: 18, speed: -20, sway: 30 }, (i) => {
      ctx.rotate(Math.sin(time * 0.3 + i) * 0.5);
      const size = 22 + noise(i + 77) * 34;
      roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.2);
      ctx.fillStyle = alpha(i % 3 ? theme.panel[1] : theme.ui.accent, 0.28);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, .6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  },
};

function paintDot(ctx, color) {
  glow(ctx, 0, 0, 16, color, 0.9);
  ctx.fillStyle = lighten(color, 0.7);
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, TAU);
  ctx.fill();
}
