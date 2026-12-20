import { LAYOUT } from '../config.js';
import { alpha, lighten } from './color.js';
import { paintScene } from './scenes.js';
import { glow, linear, setShadow, verticalGradient } from './shapes.js';
import { theme } from './theme.js';

const { panelWidth: PANEL } = LAYOUT;

/**
 * Decorado del tema y panel de cristal: una sola imagen del tamaño de la ventana.
 * @param view { width, height, scale, offsetX, offsetY, area } ver Renderer.resize
 */
export function paintBackdrop({ width, height, scale, offsetX, offsetY, area }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  paintScene(ctx, area, theme);
  if (theme.dark) paintVignette(ctx, area);
  paintPanel(ctx, area);
  return canvas;
}

/** Oscurece un poco las esquinas para llevar la vista a los tableros. */
function paintVignette(ctx, { left, right, top, bottom }) {
  const { x, y } = LAYOUT.crystal;
  const reach = Math.hypot(right - x, bottom - y);
  const shade = ctx.createRadialGradient(x, y, reach * 0.45, x, y, reach);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, .35)');
  ctx.fillStyle = shade;
  ctx.fillRect(left, top, right - left, bottom - top);
}

function paintPanel(ctx, { left, top, bottom }) {
  const width = PANEL - left;
  const height = bottom - top;
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .55)', 40);
  ctx.fillStyle = verticalGradient(ctx, top, bottom, theme.panel.map((color) => alpha(color, 0.9)));
  ctx.fillRect(left, top, width, height);
  ctx.restore();

  // Luz detrás de la ruleta y reflejos en diagonal.
  const { x, y, r } = LAYOUT.wheel;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, width, height);
  ctx.clip();
  glow(ctx, x, y, r * 1.7, lighten(theme.panel[0], 0.45), 0.35);
  ctx.fillStyle = linear(ctx, left, top, PANEL, top + 460, [
    'rgba(255, 255, 255, .1)', 'rgba(255, 255, 255, .02)', 'rgba(255, 255, 255, 0)',
  ]);
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(PANEL, top);
  ctx.lineTo(PANEL - 190, bottom);
  ctx.lineTo(left, bottom);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = verticalGradient(ctx, top, bottom, [alpha(theme.panelEdge, 0.4), lighten(theme.panelEdge, 0.4), alpha(theme.panelEdge, 0.4)]);
  ctx.fillRect(PANEL - 3, top, 3, height);
}
