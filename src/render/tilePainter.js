import { alpha, darken, lighten, mix } from './color.js';
import { numberPath } from './digits.js';
import { linear, roundRect, verticalGradient } from './shapes.js';
import { snowCap, snowflake } from './snow.js';
import { tileColors } from './theme.js';

/** Proporciones de Assets/SVG/tiles.svg: marco exterior, cara interior y línea que los separa. */
const OUTER_RADIUS = 0.154;
const INSET = 0.07;
const FACE = 1 - INSET * 2;
const FACE_RADIUS = 0.133;
const LINE = 0.017;
/** Alto del número según cuántas cifras tiene. */
const NUMBER_HEIGHT = [0, 0.43, 0.39, 0.33, 0.26, 0.21, 0.175];

const TEXTURES = { 1024: 'galaxy', 2048: 'holo', 4096: 'gold' };
const RAINBOW = ['#ff5a5a', '#ffd84d', '#5dff9b', '#4dd2ff', '#b15cff', '#ff5ad1'];

/**
 * Dibuja una ficha de `size` píxeles con la esquina en (0, 0). Todas comparten el diseño de
 * tiles.svg y cada tema lo fabrica en su material (`theme.tiles.material`).
 * @param textures imágenes de las fichas 1024, 2048 y 4096; si falta alguna, usa su color
 */
export function paintTile(ctx, size, value, theme, textures = {}) {
  const colors = tileColors(theme, Math.log2(value) - 1);
  const material = MATERIALS[theme.tiles.material];
  ctx.save();
  ctx.scale(size, size); // a partir de aquí, la ficha mide 1
  (material.frame ?? paintFrame)(ctx, colors, value);

  ctx.save();
  facePath(ctx);
  ctx.shadowColor = alpha(colors.shade, 0.6);
  ctx.shadowBlur = size * 0.045;
  ctx.shadowOffsetY = size * 0.018;
  ctx.fillStyle = (material.face ?? sheen)(ctx, colors);
  ctx.fill();
  ctx.restore();

  ctx.save();
  facePath(ctx);
  ctx.clip();
  const texture = textures[TEXTURES[value]];
  if (texture) {
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = material.textureAlpha ?? 1;
    ctx.drawImage(texture, INSET, INSET, FACE, FACE);
    ctx.globalAlpha = 1;
  }
  material.detail?.(ctx, colors, value);
  ctx.restore();

  (material.line ?? paintLine)(ctx, colors, size);
  (material.number ?? paintNumber)(ctx, colors, value, size);
  ctx.restore();
}

function facePath(ctx) {
  roundRect(ctx, INSET, INSET, FACE, FACE, FACE_RADIUS);
}

/** Brillo diagonal del original: claro en las esquinas y color puro en el centro. */
function sheen(ctx, { light, main }) {
  return linear(ctx, 0.1, 0.1, 0.9, 0.9, [light, mix(light, main, 0.55), main, mix(light, main, 0.45), light]);
}

function paintFrame(ctx, { light, main }, value) {
  roundRect(ctx, 0, 0, 1, 1, OUTER_RADIUS);
  ctx.fillStyle = value === 2048
    ? linear(ctx, 0, 0, 1, 1, RAINBOW)
    : linear(ctx, 0, 0, 1, 1, [lighten(light, 0.35), mix(light, main, 0.5), lighten(light, 0.2)]);
  ctx.fill();
  const edge = 0.012;
  roundRect(ctx, edge / 2, edge / 2, 1 - edge, 1 - edge, OUTER_RADIUS);
  ctx.strokeStyle = verticalGradient(ctx, 0, 1, [lighten(light, 0.75), alpha(darken(main, 0.25), 0.7)]);
  ctx.lineWidth = edge;
  ctx.stroke();
}

function paintLine(ctx, { light }) {
  facePath(ctx);
  ctx.strokeStyle = lighten(light, 0.45);
  ctx.lineWidth = LINE;
  ctx.stroke();
}

function drawNumber(ctx, value, paint) {
  const height = NUMBER_HEIGHT[String(value).length];
  ctx.save();
  ctx.translate(0.5, 0.5);
  const number = numberPath(value, height, FACE * 0.86);
  ctx.lineJoin = 'round';
  paint(number.path, number.height / 2);
  ctx.restore();
}

/** Número claro teñido del color de la ficha, con canto oscuro para que siempre se lea. */
function paintNumber(ctx, { light, shade }, value, size) {
  drawNumber(ctx, value, (path, half) => {
    ctx.save();
    ctx.shadowColor = alpha(shade, 0.75);
    ctx.shadowBlur = size * 0.035;
    ctx.shadowOffsetY = size * 0.02;
    ctx.strokeStyle = alpha(shade, 0.55);
    ctx.lineWidth = 0.028;
    ctx.stroke(path);
    ctx.restore();
    ctx.fillStyle = verticalGradient(ctx, -half, half, ['#ffffff', '#ffffff', lighten(light, 0.68)]);
    ctx.fill(path);
  });
}

/** Reflejo curvo en la mitad superior. */
function gloss(ctx, strength) {
  ctx.fillStyle = verticalGradient(ctx, 0, 0.5, [`rgba(255, 255, 255, ${strength})`, 'rgba(255, 255, 255, .03)']);
  ctx.beginPath();
  ctx.ellipse(0.42, 0.04, 0.82, 0.4, -0.08, 0, Math.PI * 2);
  ctx.fill();
}

const MATERIALS = {
  /** Clásico: el original tal cual. */
  flat: {},

  /** Aurora: cristal tallado, con un destello en el canto superior. */
  crystal: {
    detail(ctx, { main }) {
      ctx.fillStyle = verticalGradient(ctx, 0.5, 1, [alpha(main, 0), alpha(darken(main, 0.35), 0.5)]);
      ctx.fillRect(0, 0.5, 1, 0.5);
      gloss(ctx, 0.34);
    },
  },

  /** Neón: vidrio negro; la línea interior y el número son tubos encendidos. */
  neon: {
    textureAlpha: 0.5,
    frame(ctx, { main }, value) {
      roundRect(ctx, 0, 0, 1, 1, OUTER_RADIUS);
      const tint = (color) => mix('#0c0718', color, 0.42);
      ctx.fillStyle = linear(ctx, 0, 0, 1, 1, value === 2048 ? RAINBOW.map(tint) : [tint(main), '#0c0718', tint(main)]);
      ctx.fill();
    },
    face: (ctx, { main }) => linear(ctx, 0.1, 0.1, 0.9, 0.9, [mix('#0a0514', main, 0.3), '#0a0514', mix('#0a0514', main, 0.4)]),
    detail(ctx) {
      ctx.fillStyle = 'rgba(0, 0, 0, .28)'; // líneas de pantalla antigua
      for (let y = INSET; y < 1; y += 0.04) ctx.fillRect(0, y, 1, 0.014);
    },
    line(ctx, { main }, size) {
      ctx.save();
      facePath(ctx);
      ctx.shadowColor = main;
      ctx.strokeStyle = main;
      ctx.lineWidth = 0.034;
      for (const blur of [0.1, 0.05]) {
        ctx.shadowBlur = size * blur;
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = lighten(main, 0.75);
      ctx.lineWidth = 0.011;
      ctx.stroke();
    },
    number(ctx, { main }, value, size) {
      drawNumber(ctx, value, (path) => {
        ctx.shadowColor = main;
        ctx.fillStyle = lighten(main, 0.78);
        for (const blur of [0.2, 0.08]) {
          ctx.shadowBlur = size * blur;
          ctx.fill(path);
        }
      });
    },
  },

  /** Océano: agua dentro de la ficha, con superficie ondulada y burbujas. */
  water: {
    textureAlpha: 0.85,
    detail(ctx, { light, main }, value) {
      const phase = Math.log2(value) * 1.7;
      for (const [level, height, color] of [[0.36, 0.035, alpha(darken(main, 0.25), 0.34)], [0.6, 0.03, alpha(darken(main, 0.4), 0.38)]]) {
        ctx.beginPath();
        ctx.moveTo(0, 1);
        for (let x = 0; x <= 1.001; x += 0.05) ctx.lineTo(x, level + Math.sin(x * 8 + phase + level * 9) * height);
        ctx.lineTo(1, 1);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.strokeStyle = alpha(lighten(light, 0.6), 0.75);
      ctx.lineWidth = 0.009;
      for (const [x, y, r] of [[0.17, 0.79, 0.034], [0.24, 0.68, 0.017], [0.83, 0.74, 0.026], [0.77, 0.85, 0.014], [0.85, 0.24, 0.02]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      gloss(ctx, 0.3);
    },
  },

  /** Caramelo: rayas de bastón y baño de azúcar brillante. */
  candy: {
    textureAlpha: 0.75,
    detail(ctx) {
      ctx.fillStyle = 'rgba(255, 255, 255, .2)';
      for (let x = -1; x < 1; x += 0.24) {
        ctx.beginPath();
        ctx.moveTo(x, 1);
        ctx.lineTo(x + 0.11, 1);
        ctx.lineTo(x + 1.11, 0);
        ctx.lineTo(x + 1, 0);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, .9)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      ctx.moveTo(0.135, 0.27);
      ctx.quadraticCurveTo(0.145, 0.15, 0.27, 0.14);
      ctx.stroke();
    },
  },

  /** Navidad: papel de regalo con copos, lazo en cruz y nieve encima. */
  gift: {
    textureAlpha: 0.85,
    detail(ctx, { light, main }, value) {
      const seed = Math.log2(value);
      for (const [x, y, r, turn] of [[0.2, 0.36, 0.06, 0.2], [0.8, 0.3, 0.075, 0.6], [0.18, 0.78, 0.075, 0.9], [0.8, 0.8, 0.06, 0.1]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn + seed);
        snowflake(ctx, r, alpha(lighten(light, 0.5), 0.6));
        ctx.restore();
      }
      ctx.fillStyle = linear(ctx, 0.43, 0, 0.57, 0, [alpha(darken(main, 0.35), 0.45), alpha(lighten(light, 0.4), 0.5), alpha(darken(main, 0.35), 0.45)]);
      ctx.fillRect(0.43, 0, 0.14, 1);
      ctx.fillStyle = verticalGradient(ctx, 0.43, 0.57, [alpha(darken(main, 0.35), 0.45), alpha(lighten(light, 0.4), 0.5), alpha(darken(main, 0.35), 0.45)]);
      ctx.fillRect(0, 0.43, 1, 0.14);
      gloss(ctx, 0.22);
    },
    line(ctx, colors, size) {
      paintLine(ctx, colors);
      ctx.save();
      ctx.shadowColor = 'rgba(0, 20, 50, .45)';
      ctx.shadowBlur = size * 0.02;
      ctx.shadowOffsetY = size * 0.012;
      snowCap(ctx, 0.07, 0.055, 0.86, 0.12, colors.main.charCodeAt(2));
      ctx.restore();
    },
  },
};
