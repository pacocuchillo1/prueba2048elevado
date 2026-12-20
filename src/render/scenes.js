import { LAYOUT } from '../config.js';
import { alpha, darken, hsl, lighten, mix } from './color.js';
import { glow, roundRect, verticalGradient } from './shapes.js';
import { paintSpark } from './Crystal.js';

const TAU = Math.PI * 2;
/** Los decorados se centran en la zona de los tableros. */
const CENTER_X = LAYOUT.crystal.x;

/** Pseudoaleatorio fijo en [0, 1): el decorado no cambia al redimensionar. */
export const noise = (n) => {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * Pinta a baja resolución y amplía con suavizado: desenfoque barato que, a diferencia de
 * ctx.filter, funciona en todos los navegadores.
 */
function soft(ctx, { left, top, right, bottom }, grain, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.ceil((right - left) / grain));
  canvas.height = Math.max(2, Math.ceil((bottom - top) / grain));
  const small = canvas.getContext('2d');
  small.scale(canvas.width / (right - left), canvas.height / (bottom - top));
  small.translate(-left, -top);
  paint(small);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, left, top, right - left, bottom - top);
}

function stars(ctx, { left, top, right, bottom }, count, color) {
  for (let i = 0; i < count; i++) {
    const x = left + noise(i) * (right - left);
    const y = top + noise(i + 500) * (bottom - top);
    ctx.globalAlpha = 0.15 + noise(i + 900) * 0.55;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + noise(i + 300) ** 3 * 2.2, 0, TAU);
    ctx.fill();
    if (i % 24) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.45, 0.45);
    paintSpark(ctx);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Silueta ondulada que llega hasta el borde inferior. */
function ridge(ctx, { left, right, bottom }, base, height, seed, fill) {
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  for (let x = left; x <= right + 12; x += 12) {
    const wave = Math.sin(x * 0.004 + seed) * 0.5 + Math.sin(x * 0.0097 + seed * 2.3) * 0.3 + Math.sin(x * 0.023 + seed * 5) * 0.12;
    ctx.lineTo(x, base - wave * height);
  }
  ctx.lineTo(right + 12, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Cortinas de luz con estrías verticales sobre un cielo estrellado. */
function aurora(ctx, area) {
  stars(ctx, area, 260, '#ffffff');
  const curtains = [
    { y: 420, amp: 110, tall: 520, color: '#25e0a2', seed: 0.6, strength: 0.85 },
    { y: 760, amp: 90, tall: 480, color: '#9a4dff', seed: 2.1, strength: 0.9 },
    { y: 1010, amp: 70, tall: 420, color: '#ff4fbd', seed: 4.4, strength: 0.6 },
    { y: 250, amp: 60, tall: 360, color: '#5b7cff', seed: 5.6, strength: 0.7 },
  ];
  ctx.globalCompositeOperation = 'lighter';
  soft(ctx, area, 7, (c) => {
    c.globalCompositeOperation = 'lighter';
    for (const { y, amp, tall, color, seed, strength } of curtains) {
      for (let x = area.left; x < area.right; x += 8) {
        const foot = y + Math.sin(x * 0.0042 + seed) * amp + Math.sin(x * 0.011 + seed * 3) * amp * 0.3;
        const streak = 0.4 + 0.35 * Math.sin(x * 0.031 + seed * 7) + 0.25 * Math.sin(x * 0.083 + seed);
        const veil = 0.5 + 0.5 * Math.sin(x * 0.0035 + seed * 4);
        const power = strength * Math.max(0.06, streak) * veil;
        const light = c.createLinearGradient(0, foot - tall, 0, foot + 30);
        light.addColorStop(0, alpha(color, 0));
        light.addColorStop(0.75, alpha(color, power * 0.55));
        light.addColorStop(0.94, alpha(lighten(color, 0.3), power));
        light.addColorStop(1, alpha(color, 0));
        c.fillStyle = light;
        c.fillRect(x, foot - tall, 8, tall + 30);
      }
    }
  });
  ctx.globalCompositeOperation = 'source-over';
  ridge(ctx, area, 1030, 60, 1.3, 'rgba(10, 11, 24, .55)');
  ridge(ctx, area, 1075, 46, 3.9, 'rgba(8, 9, 19, .8)');
}

/** Sol a franjas sobre una rejilla en perspectiva. */
function synthwave(ctx, area, theme) {
  const { left, right, bottom } = area;
  const horizon = 640;
  stars(ctx, { ...area, bottom: horizon }, 170, '#bfe9ff');

  const radius = 330;
  glow(ctx, CENTER_X, horizon - 90, radius * 2, '#ff2fa8', 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER_X, horizon - 90, radius, 0, TAU);
  ctx.clip();
  // Las franjas son huecos: se recorta todo menos ellas.
  ctx.beginPath();
  ctx.rect(CENTER_X - radius, horizon - 90 - radius, radius * 2, radius * 2);
  for (let i = 0; i < 8; i++) ctx.rect(CENTER_X - radius, horizon - 30 - i * 44, radius * 2, 17 - i * 2);
  ctx.clip('evenodd');
  ctx.fillStyle = verticalGradient(ctx, horizon - 90 - radius, horizon, ['#ffe36b', '#ff7a5c', '#ff2fa8']);
  ctx.fillRect(CENTER_X - radius, horizon - 90 - radius, radius * 2, radius + 90);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, horizon, right - left, bottom - horizon);
  ctx.clip();
  ctx.fillStyle = verticalGradient(ctx, horizon, bottom, ['#3a0b4d', theme.background[1]]);
  ctx.fillRect(left, horizon, right - left, bottom - horizon);
  for (const [width, opacity] of [[7, 0.16], [2, 0.85]]) {
    ctx.strokeStyle = alpha('#ff3fb4', opacity);
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = -34; i <= 34; i++) {
      ctx.moveTo(CENTER_X + i * 42, horizon);
      ctx.lineTo(CENTER_X + i * 300, horizon + 620);
    }
    for (let i = 0; i < 16; i++) {
      const y = horizon + 3 * 1.46 ** i;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = verticalGradient(ctx, horizon - 40, horizon + 40, [alpha('#00e5ff', 0), alpha('#9ff6ff', 0.8), alpha('#00e5ff', 0)]);
  ctx.fillRect(left, horizon - 40, right - left, 80);
}

/** Haces de luz desde la superficie, dunas y algas. */
function ocean(ctx, area) {
  const { left, right, top, bottom } = area;
  ctx.globalCompositeOperation = 'lighter';
  soft(ctx, area, 8, (c) => {
    for (let i = 0; i < 15; i++) {
      const x = 560 + i * 110 + noise(i) * 70;
      const width = 24 + noise(i + 40) * 70;
      const drift = (x - CENTER_X) * 0.45;
      c.fillStyle = verticalGradient(c, top, top + 950, [alpha('#b8fbff', 0.34), alpha('#4fd8f0', 0.12), alpha('#4fd8f0', 0)]);
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(x + width, top);
      c.lineTo(x + width * 2.4 + drift, top + 950);
      c.lineTo(x - width + drift, top + 950);
      c.fill();
    }
  });
  ctx.globalCompositeOperation = 'source-over';

  ridge(ctx, area, 905, 95, 0.8, alpha('#0a4668', 0.75));
  ridge(ctx, area, 985, 70, 2.9, '#073552');
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = left + noise(i + 70) * (right - left);
    const tall = 60 + noise(i + 200) * 170;
    ctx.strokeStyle = alpha(mix('#0f8a7a', '#0a4a66', noise(i + 320)), 0.85);
    ctx.lineWidth = 7 + noise(i) * 7;
    ctx.beginPath();
    ctx.moveTo(x, bottom + 10);
    ctx.bezierCurveTo(x - 26, bottom - tall * 0.4, x + 30, bottom - tall * 0.7, x + (noise(i + 9) - 0.5) * 50, bottom - tall);
    ctx.stroke();
  }
  ridge(ctx, area, 1058, 40, 5.2, '#052a43');
}

/** Rayos de piruleta y nubes de algodón. */
function candy(ctx, area) {
  const { left, right, top, bottom } = area;
  const reach = Math.hypot(right - left, bottom - top);
  for (let i = 0; i < 28; i++) {
    const start = ((i + 0.5) / 28) * TAU; // ningún rayo acaba en horizontal
    ctx.fillStyle = i % 2 ? alpha('#ff9fd0', 0.32) : alpha('#ffffff', 0.45);
    ctx.beginPath();
    ctx.moveTo(CENTER_X, 540);
    ctx.arc(CENTER_X, 540, reach, start, start + TAU / 28);
    ctx.fill();
  }
  const cloud = (x, y, size, color) => {
    for (const [dx, dy, r] of [[-1, 0.1, 0.55], [-0.4, -0.3, 0.7], [0.35, -0.15, 0.8], [1, 0.12, 0.5], [0, 0.3, 0.9]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + dx * size, y + dy * size, r * size, 0, TAU);
      ctx.fill();
    }
  };
  for (let x = left - 60; x < right + 200; x += 170) {
    const wobble = noise(x) * 40;
    cloud(x + 60, bottom - 15 + wobble * 0.4, 120, '#ffc4e2');
    cloud(x, bottom + 45 + wobble, 125, '#ffffff');
    cloud(x + 30, top - 70 - wobble, 120, '#d9ccff');
    cloud(x - 50, top - 105 - wobble, 120, '#ffffff');
  }
}

/** Noche de Navidad: luna, sierra nevada, abetos con luces y una guirnalda arriba. */
function christmas(ctx, area) {
  const { left, right, top, bottom } = area;
  stars(ctx, { ...area, bottom: 700 }, 170, '#ffffff');
  // La luna va en la franja libre entre el panel y los tableros.
  glow(ctx, 706, 250, 300, '#fff3c9', 0.45);
  ctx.fillStyle = verticalGradient(ctx, 200, 300, ['#fffdf0', '#ffe9b0']);
  ctx.beginPath();
  ctx.arc(706, 250, 48, 0, TAU);
  ctx.fill();

  ridge(ctx, area, 770, 170, 1.4, verticalGradient(ctx, 600, 900, ['#6f9cc4', '#2c527d']));
  pines(ctx, area, 800, 0.62, '#1d4560', 34, 11);
  ridge(ctx, area, 890, 95, 3.6, verticalGradient(ctx, 800, 1000, ['#a9cbe6', '#4f7fae']));
  pines(ctx, area, 930, 1, '#125044', 19, 41, true);
  ridge(ctx, area, 1000, 55, 5.1, verticalGradient(ctx, 940, 1080, ['#f4faff', '#a5c8e6']));

  // Guirnalda de luces entre los bordes.
  const span = 330;
  const sag = (x) => top + 16 + Math.abs(Math.sin(((x - left) / span) * Math.PI)) * 46;
  ctx.strokeStyle = '#0c2f28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = left; x <= right; x += 10) ctx.lineTo(x, sag(x));
  ctx.stroke();
  for (let i = 0, x = left + 25; x < right; x += 55, i++) bulb(ctx, x, sag(x) + 11, 9, i);
}

const BULBS = ['#ff4a4a', '#ffd24a', '#4ade80', '#5cb8ff', '#ff8ad0'];

function bulb(ctx, x, y, r, i) {
  const color = BULBS[i % BULBS.length];
  glow(ctx, x, y, r * 4, color, 0.6);
  ctx.fillStyle = lighten(color, 0.35);
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.8, r * 1.15, 0, 0, TAU);
  ctx.fill();
}

/** Fila de abetos nevados. Con `lights`, además, bolas de colores y estrella. */
function pines(ctx, { left, right }, base, scale, color, count, seed, lights = false) {
  for (let i = 0; i < count; i++) {
    const x = left + ((i + noise(i + seed)) / count) * (right - left);
    const size = scale * (130 + noise(i + seed * 3) * 110);
    const y = base + noise(i + seed * 7) * 40;
    ctx.fillStyle = '#4a2f22';
    ctx.fillRect(x - size * 0.05, y - 6, size * 0.1, size * 0.16);
    for (let layer = 0; layer < 4; layer++) {
      const half = size * (0.42 - layer * 0.085);
      const foot = y - size * layer * 0.27;
      const tip = foot - size * 0.46;
      ctx.beginPath();
      ctx.moveTo(x, tip);
      ctx.quadraticCurveTo(x + half * 0.35, foot - size * 0.12, x + half, foot);
      ctx.quadraticCurveTo(x, foot + size * 0.09, x - half, foot);
      ctx.quadraticCurveTo(x - half * 0.35, foot - size * 0.12, x, tip);
      ctx.fillStyle = verticalGradient(ctx, tip, foot + 10, [lighten(color, 0.28), color, darken(color, 0.3)]);
      ctx.fill();
      ctx.strokeStyle = alpha('#eaf6ff', 0.8);
      ctx.lineWidth = size * 0.03;
      ctx.beginPath();
      ctx.moveTo(x - half, foot);
      ctx.quadraticCurveTo(x - half * 0.35, foot - size * 0.12, x, tip);
      ctx.stroke();
      if (!lights) continue;
      for (let n = 0; n < 4 - layer; n++) {
        const px = x + (noise(i * 31 + layer * 7 + n) - 0.5) * half * 1.5;
        bulb(ctx, px, foot - size * 0.03, size * 0.024, i + layer + n);
      }
    }
    if (lights) {
      ctx.save();
      ctx.translate(x, y - size * 1.28);
      ctx.scale(size / 190, size / 190);
      glow(ctx, 0, 0, 30, '#ffe08a', 0.9);
      paintSpark(ctx);
      ctx.restore();
    }
  }
}

/** Papel con fichas en relieve. */
function paper(ctx, { left, right, top, bottom }, theme) {
  const step = 150;
  const ink = theme.panel[1];
  for (let row = 0, y = top - step; y < bottom + step; y += step, row++) {
    for (let x = left - step + (row % 2) * step * 0.5; x < right + step; x += step) {
      const tone = noise(x * 0.37 + y * 0.91);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.2);
      roundRect(ctx, -58, -58, 116, 116, 20);
      ctx.fillStyle = alpha(tone > 0.82 ? theme.ui.accent : ink, 0.07 + tone * 0.1);
      ctx.fill();
      ctx.strokeStyle = verticalGradient(ctx, -58, 58, ['rgba(255, 255, 255, .7)', alpha(darken(ink, 0.2), 0.16)]);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }
}

const SCENES = { aurora, synthwave, ocean, candy, christmas, paper };

/** Decorado completo del tema dado en el área visible, en coordenadas de diseño. */
export function paintScene(ctx, area, theme) {
  const { left, right, top, bottom } = area;
  ctx.fillStyle = verticalGradient(ctx, top, bottom, theme.background);
  ctx.fillRect(left, top, right - left, bottom - top);
  for (const [x, y, r, color] of theme.lights) {
    glow(ctx, x, y, r, color.slice(0, 7), parseInt(color.slice(7), 16) / 255);
  }
  ctx.save();
  SCENES[theme.scene](ctx, area, theme);
  ctx.restore();
}

/** Colores alegres para confeti y virutas. */
export const CONFETTI = Array.from({ length: 8 }, (_, i) => hsl(i * 45 + 10, 92, 64));
