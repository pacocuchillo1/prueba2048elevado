/**
 * Pruebas de estilo para la portada, dibujadas con el arte del juego.
 * Abrir tools/coverStyles.html?mundos, ?minimal, ?neon, ?comic o
 * ?fusion (esta, también ?fusion-portrait y ?fusion-square).
 */
import { LAYOUT } from '../src/config.js';
import { alpha, darken, lighten } from '../src/render/color.js';
import { Crystal } from '../src/render/Crystal.js';
import { numberPath } from '../src/render/digits.js';
import { noise, paintScene } from '../src/render/scenes.js';
import { glow, linear, roundRect, setShadow, verticalGradient } from '../src/render/shapes.js';
import { SpriteCache } from '../src/render/SpriteCache.js';
import { THEMES, applyTheme } from '../src/render/theme.js';
import { paintTile } from '../src/render/tilePainter.js';

const TAU = Math.PI * 2;
const [style = 'fusion', format = 'landscape'] = location.search.slice(1).split('-').filter(Boolean);
const [W, H] = { landscape: [1920, 1080], portrait: [800, 1200], square: [800, 800] }[format];
const INK = '#1a0f33';
const canvas = document.getElementById('cover');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const textures = {};
for (const id of ['galaxy', 'holo', 'gold']) {
  textures[id] = new Image();
  textures[id].src = `../Assets/Images/textures/${id}.png`;
  await textures[id].decode();
}

/** Estado de partida que provoca cada ánimo del cristal. */
const full = { cells: [2] };
const MOODS = {
  excited: { multiplier: 1, spinning: true, boards: [] },
  worried: { multiplier: 1, spinning: false, boards: [full] },
  fierce: { multiplier: 4, spinning: false, boards: [] },
};

function crystal(px, py, size, mood, { angle = 0, flat = false } = {}) {
  const { x, y } = LAYOUT.crystal;
  const actor = new Crystal();
  // Un instante basta para la cara; con más, el ánimo también teñiría el cuerpo.
  actor.update(1, { energyRatio: 1, boostMoves: 9, ...MOODS[mood] });
  const sprites = new SpriteCache();
  sprites.reset(size);
  // En los estilos planos sobran el halo y los rayos.
  const layers = {
    draw: (target, key, ...rest) => flat && /glow|rays/.test(key) ? undefined : sprites.draw(target, key, ...rest),
  };
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.translate(-x, -y);
  actor.draw(ctx, layers);
  ctx.restore();
}

/** Ficha en el material de un tema. `color` hace falta para el 0, que no existe en el juego. */
function tile(themeId, value, x, y, side, angle, { color, outline } = {}) {
  const base = THEMES[themeId];
  const look = color ? { ...base, tiles: { ...base.tiles, colors: { [Math.log2(value) - 1]: color } } } : base;
  const image = document.createElement('canvas');
  image.width = image.height = side;
  paintTile(image.getContext('2d'), side, value, look, textures);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (outline) {
    const pad = outline / 2;
    roundRect(ctx, -side / 2 - pad, -side / 2 - pad, side + outline, side + outline, side * 0.154 + pad);
    ctx.fillStyle = INK;
    ctx.fill();
  } else {
    setShadow(ctx, 'rgba(5, 4, 20, .6)', side * 0.13, side * 0.07);
  }
  ctx.drawImage(image, -side / 2, -side / 2);
  ctx.restore();
}

/** Título en dos trazos, 2048 y el exponente. `paint` recibe cada uno con sus límites. */
function title(x, y, height, paint) {
  const unit = height / 100;
  const raised = new Path2D();
  raised.addPath(numberPath(4, height * 0.46, W).path, new DOMMatrix().translate(unit * 184, -unit * 36));
  ctx.save();
  ctx.translate(x - unit * 13, y);
  ctx.lineJoin = 'round';
  paint([{ path: numberPath(2048, height, W).path, top: -height / 2, bottom: height / 2 }, { path: raised, top: -unit * 59, bottom: -unit * 13 }], unit);
  ctx.restore();
}

function scene(themeId, area, box) {
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.scale(box.w / (area.right - area.left), box.h / (area.bottom - area.top));
  ctx.translate(-area.left, -area.top);
  paintScene(ctx, area, THEMES[themeId]);
  ctx.restore();
}

/** Colocación de la fusión en cada tamaño. Fichas: [valor, x, y, lado, giro]. */
const FUSION = {
  landscape: {
    star: { x: 960, y: 330, size: 2.75 }, burst: 470, name: { x: 960, y: 812, height: 330 },
    tiles: [[1024, 300, 330, 290, -0.2], [2048, 1620, 330, 290, 0.2]],
  },
  portrait: {
    star: { x: 400, y: 530, size: 2.75 }, burst: 425, name: { x: 400, y: 1000, height: 176 },
    tiles: [[1024, 150, 165, 205, -0.2], [2048, 650, 165, 205, 0.2]],
  },
  square: {
    star: { x: 400, y: 300, size: 2.3 }, burst: 355, name: { x: 400, y: 660, height: 176 },
    tiles: [[1024, 122, 130, 170, -0.2], [2048, 678, 130, 170, 0.2]],
  },
};

const STYLES = {
  /** Cuatro mundos en franjas: cada cifra es una ficha de un tema del juego. */
  mundos() {
    const lean = 130;
    const strips = [
      { id: 'neon', value: 2, color: '#00e5ff' },
      { id: 'candy', value: 0, color: '#ff5fa8' },
      { id: 'ocean', value: 4, color: '#1fb6c9' },
      { id: 'christmas', value: 8, color: '#d8332f' },
    ];
    const step = W / 4;
    const edge = (i, y) => i * step + (i % 4 ? lean * (0.5 - y / H) : 0);
    strips.forEach(({ id }, i) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(edge(i, 0), 0);
      ctx.lineTo(edge(i + 1, 0), 0);
      ctx.lineTo(edge(i + 1, H), H);
      ctx.lineTo(edge(i, H), H);
      ctx.clip();
      scene(id, { left: 800, right: 1760, top: 0, bottom: 1080 }, { x: i * step - 240, y: 0, w: 960, h: H });
      ctx.restore();
    });
    for (let i = 1; i < 4; i++) {
      ctx.save();
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 30;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(edge(i, -20), -20);
      ctx.lineTo(edge(i, H + 20), H + 20);
      ctx.stroke();
      ctx.restore();
    }
    strips.forEach(({ id, value, color }, i) => {
      tile(id, value, (i + 0.5) * step + [-8, 0, 0, -14][i], 380 + (i % 2 ? 26 : -14), 425, [-0.07, 0.05, -0.04, 0.06][i], { color });
    });
    // El exponente, también en ficha.
    tile('aurora', 4, 1800, 128, 190, 0.16, { color: '#a640ff' });
    glow(ctx, W / 2, 830, 420, '#fff0b8', 0.5);
    crystal(W / 2, 800, 2.35, 'excited', { flat: true });
  },

  /** Plano y limpio: un color, sombra larga y el cristal asomado al 0. */
  minimal() {
    ctx.fillStyle = '#ff5a4e';
    ctx.fillRect(0, 0, W, H);
    // Fichas gigantes tono sobre tono.
    for (const [x, y, side, angle, color] of [[150, 130, 520, 0.3, '#ff6d58'], [1780, 960, 620, 0.3, '#ff6d58'], [1650, 60, 300, 0.3, '#f24b48'], [330, 1040, 330, 0.3, '#f24b48']]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      roundRect(ctx, -side / 2, -side / 2, side, side, side * 0.17);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }
    title(W / 2, 560, 425, ([main, power], unit) => {
      const solid = (path, color) => {
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = unit * 5;
        ctx.stroke(path);
        ctx.fill(path);
      };
      // Sombra larga en diagonal.
      for (let d = 900; d > 0; d -= 3) {
        ctx.save();
        ctx.translate(d, d);
        solid(main.path, '#d93a3c');
        solid(power.path, '#d93a3c');
        ctx.restore();
      }
      solid(main.path, '#fff8ec');
      ctx.strokeStyle = '#ff5a4e';
      ctx.lineWidth = unit * 13;
      ctx.stroke(power.path);
      solid(power.path, '#ffd23f');
    });
    crystal(690, 560, 1.5, 'excited', { flat: true });
  },

  /** Rótulo de neón sobre un atardecer sintético. */
  neon() {
    applyTheme('neon');
    scene('neon', { left: 320, right: 2240, top: 0, bottom: 1080 }, { x: 0, y: 0, w: W, h: H });
    ctx.fillStyle = verticalGradient(ctx, 0, H, ['rgba(40, 0, 90, .25)', 'rgba(10, 0, 40, .1)', 'rgba(8, 0, 30, .55)']);
    ctx.fillRect(0, 0, W, H);
    tile('neon', 4096, 250, 270, 270, -0.16);
    tile('neon', 1024, 1670, 270, 270, 0.16);
    tile('neon', 64, 520, 150, 150, 0.14);
    tile('neon', 32, 1400, 150, 150, -0.14);
    crystal(W / 2, 290, 2.35, 'excited');
    const tubes = (reflection) => title(W / 2, 750, 340, (parts, unit) => {
      parts.forEach(({ path }, i) => {
        const color = ['#ff2fa8', '#00e5ff'][i];
        ctx.save();
        if (!reflection) {
          ctx.strokeStyle = ctx.fillStyle = '#12041f';
          ctx.lineWidth = unit * 15;
          ctx.stroke(path);
          ctx.fillStyle = alpha(darken(color, 0.72), 1);
          ctx.fill(path);
        }
        ctx.shadowColor = color;
        for (const [blur, width] of [[70, 9], [34, 8], [12, 7]]) {
          ctx.shadowBlur = blur;
          ctx.strokeStyle = color;
          ctx.lineWidth = unit * width;
          ctx.stroke(path);
        }
        ctx.shadowBlur = 0;
        ctx.strokeStyle = lighten(color, 0.82);
        ctx.lineWidth = unit * 2.8;
        ctx.stroke(path);
        ctx.restore();
      });
    });
    // Reflejo en la pista.
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.translate(0, 1935);
    ctx.scale(1, -1);
    tubes(true);
    ctx.restore();
    tubes(false);
  },

  /** Viñeta de acción: líneas de velocidad, trama de puntos y el cristal lanzado. */
  comic() {
    const [cx, cy] = [1400, 455];
    ctx.fillStyle = linear(ctx, 0, 0, W, H, ['#00c2e8', '#0a6bf0']);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#5fe4ff';
    for (let i = 0; i < 26; i++) {
      const at = ((i + noise(i) * 0.6) / 26) * TAU;
      const half = 0.03 + noise(i + 40) * 0.045;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 2300, at - half, at + half);
      ctx.fill();
    }
    // Trama de puntos que crece hacia la esquina.
    ctx.fillStyle = 'rgba(8, 30, 130, .5)';
    for (let row = 0; row < 40; row++) {
      for (let col = 0; col < 70; col++) {
        const [x, y] = [col * 30 + (row % 2) * 15, row * 28];
        const r = 15 * ((y / H) * 0.75 + (1 - x / W) * 0.55 - 0.45);
        if (r < 1) continue;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
    // Estallido en picos.
    for (const [grow, color] of [[26, INK], [0, '#ffffff'], [-38, '#ffe234']]) {
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const reach = (i % 2 ? 445 : 600 + noise(i) * 120) + grow;
        const at = (i / 36) * TAU;
        ctx.lineTo(cx + Math.cos(at) * reach * 1.12, cy + Math.sin(at) * reach * 0.9);
      }
      ctx.closePath();
      ctx.lineJoin = 'miter';
      ctx.fillStyle = color;
      ctx.fill();
    }
    tile('classic', 512, 1765, 190, 235, 0.3, { outline: 20 });
    tile('classic', 64, 885, 175, 200, -0.3, { outline: 20 });
    tile('classic', 2048, 1755, 865, 260, -0.2, { outline: 20 });
    tile('classic', 16, 215, 190, 170, -0.22, { outline: 20 });
    tile('classic', 8, 520, 235, 130, 0.25, { outline: 18 });
    crystal(cx, cy - 5, 3.8, 'fierce', { angle: 0.12, flat: true });
    ctx.save();
    ctx.translate(W * 0.335, 835);
    ctx.transform(1, -0.07, -0.12, 1, 0, 0);
    title(0, 0, 305, (parts, unit) => {
      parts.forEach(({ path, top, bottom }, i) => {
        ctx.strokeStyle = INK;
        ctx.lineWidth = unit * 22;
        for (let d = 14; d >= 0; d--) {
          ctx.save();
          ctx.translate(unit * d * 0.9, unit * d * 0.9);
          ctx.stroke(path);
          ctx.restore();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = unit * 11;
        ctx.stroke(path);
        ctx.fillStyle = ctx.strokeStyle = linear(ctx, 0, top, 0, bottom, i ? ['#ffe234', '#ffb800'] : ['#ff7a1f', '#ff1f52']);
        ctx.lineWidth = unit * 4;
        ctx.stroke(path);
        ctx.fill(path);
      });
    });
    ctx.restore();
  },

  /** Fusión: violeta y cristal de la original, limpieza de la minimalista y tinta de la de cómic. */
  fusion() {
    const { star, name, burst, tiles } = FUSION[format];
    ctx.fillStyle = '#5b21d6';
    ctx.fillRect(0, 0, W, H);
    // Pocos rayos, anchos y planos.
    ctx.fillStyle = '#6d31ec';
    for (let i = 0; i < 12; i++) {
      const at = ((i + 0.5) / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(star.x, star.y);
      ctx.arc(star.x, star.y, 2300, at - 0.13, at + 0.13);
      ctx.fill();
    }
    // Trama de puntos solo en las esquinas de abajo.
    ctx.fillStyle = '#3f10a8';
    const dot = 30;
    for (let row = 0; row * dot * 0.87 < H + dot; row++) {
      for (let col = 0; col * dot < W + dot; col++) {
        const [x, y] = [col * dot + (row % 2) * dot * 0.5, row * dot * 0.87];
        const side = Math.abs(x - W / 2) / (W / 2);
        const r = dot * 0.52 * (side * 0.75 + (y / H) * 1.1 - 0.95);
        if (r < 1) continue;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
    // Estallido: pocos picos, para que la silueta se lea en pequeño.
    ctx.lineJoin = 'miter';
    for (const [grow, color] of [[0.065, INK], [0, '#ffffff'], [-0.07, '#ff4f8b']]) {
      ctx.beginPath();
      for (let i = 0; i < 28; i++) {
        const reach = burst * ((i % 2 ? 0.76 : 1 + noise(i + 3) * 0.14) + grow);
        const at = ((i + 0.5) / 28) * TAU;
        ctx.lineTo(star.x + Math.cos(at) * reach * 1.1, star.y + Math.sin(at) * reach);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    for (const [value, x, y, side, angle] of tiles) tile('aurora', value, x, y, side, angle, { outline: side * 0.085 });
    crystal(star.x, star.y, star.size, 'fierce', { angle: 0.08, flat: true });

    ctx.save();
    ctx.translate(name.x, name.y);
    ctx.transform(1, -0.045, -0.07, 1, 0, 0);
    title(0, 0, name.height, (parts, unit) => {
      // Sombra larga y plana.
      ctx.strokeStyle = '#3a0d9c';
      ctx.lineWidth = unit * 20;
      for (let d = 0; d < unit * 160; d += 4) {
        ctx.save();
        ctx.translate(d, d);
        parts.forEach(({ path }) => ctx.stroke(path));
        ctx.restore();
      }
      parts.forEach(({ path, top, bottom }, i) => {
        ctx.strokeStyle = INK;
        ctx.lineWidth = unit * 20;
        for (let d = 12; d >= 0; d--) {
          ctx.save();
          ctx.translate(unit * d * 0.5, unit * d);
          ctx.stroke(path);
          ctx.restore();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = unit * 11;
        ctx.stroke(path);
        ctx.fillStyle = ctx.strokeStyle = linear(ctx, 0, top, 0, bottom, i ? ['#ff8fc0', '#ff2f7d'] : ['#ffe45c', '#ffb52e', '#ff8a1f']);
        ctx.lineWidth = unit * 4;
        ctx.stroke(path);
        ctx.fill(path);
      });
    });
    ctx.restore();
  },
};

applyTheme('aurora');
STYLES[style]();
