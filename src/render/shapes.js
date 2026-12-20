import { alpha } from './color.js';
import { theme } from './theme.js';

/** Degradado lineal con los colores repartidos por igual. */
export function linear(ctx, x0, y0, x1, y1, colors) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

export const verticalGradient = (ctx, top, bottom, colors) => linear(ctx, 0, top, 0, bottom, colors);

/** Sombra en unidades de diseño: el canvas no le aplica la escala por su cuenta. */
export function setShadow(ctx, color, blur, offsetY = 0) {
  const scale = ctx.getTransform().a;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * scale;
  ctx.shadowOffsetY = offsetY * scale;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Contorno del corazón de Assets/SVG/icons, en la misma escala que `drawIcon(ctx, 'heart', size)`. */
export function heartPath(ctx, size) {
  const curve = (...points) => ctx.bezierCurveTo(...points.map((value) => (value * size) / 128));
  ctx.beginPath();
  ctx.moveTo(0, (-27.7 * size) / 128);
  curve(9.86, -45.27, 29.57, -45.27, 39.42, -36.49);
  curve(49.28, -27.7, 49.28, -10.16, 39.42, 7.4);
  curve(32.52, 20.57, 14.78, 33.73, 0, 42.51);
  curve(-14.78, 33.73, -32.52, 20.57, -39.42, 7.4);
  curve(-49.28, -10.16, -49.28, -27.7, -39.42, -36.49);
  curve(-29.57, -45.27, -9.86, -45.27, 0, -27.7);
  ctx.closePath();
}

/** Símbolo de anuncio (pantalla con «play») centrado en (0, 0): el mismo icono que llevan los botones. */
export function drawAd(ctx, size, color, hole) {
  const s = size / 40;
  ctx.fillStyle = color;
  roundRect(ctx, -20 * s, -14.5 * s, 40 * s, 29 * s, 7 * s);
  ctx.fill();
  setShadow(ctx, 'transparent', 0);
  ctx.fillStyle = ctx.strokeStyle = hole;
  ctx.lineWidth = 3 * s;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-4 * s, -6 * s);
  ctx.lineTo(6.5 * s, 0);
  ctx.lineTo(-4 * s, 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Candado centrado en (0, 0). */
export function drawLock(ctx, size, color, hole) {
  const s = size / 40;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(-9 * s, 0);
  ctx.lineTo(-9 * s, -8 * s);
  ctx.arc(0, -8 * s, 9 * s, Math.PI, 0);
  ctx.lineTo(9 * s, 0);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, -15 * s, -3 * s, 30 * s, 23 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = hole;
  ctx.beginPath();
  ctx.arc(0, 8 * s, 4 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** Prepara la fuente para un texto centrado, encogiéndolo si no cabe en `maxWidth`. */
export function setText(ctx, text, { size, weight = 700, maxWidth = Infinity, spacing = 0 }) {
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${theme.font}`;
  const { width } = ctx.measureText(text);
  if (width > maxWidth) ctx.font = `${weight} ${(size * maxWidth) / width}px ${theme.font}`;
}

export function drawText(ctx, text, x, y, { color, ...font }) {
  setText(ctx, text, font);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Foco de luz circular que se apaga hacia el borde. */
export function glow(ctx, x, y, radius, color, strength = 1) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, alpha(color, strength));
  light.addColorStop(0.4, alpha(color, strength * 0.35));
  light.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
