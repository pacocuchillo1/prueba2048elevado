/**
 * Portadas para CrazyGames, dibujadas con el arte del juego.
 * Abrir tools/covers.html?landscape, ?portrait o ?square y capturar el canvas. Con
 * ?portrait-1.35 sale a 1,35 veces su tamaño.
 */
import { LAYOUT } from '../src/config.js';
import { darken, lighten } from '../src/render/color.js';
import { Crystal, paintSpark } from '../src/render/Crystal.js';
import { numberPath } from '../src/render/digits.js';
import { noise, paintScene } from '../src/render/scenes.js';
import { glow, setShadow, verticalGradient } from '../src/render/shapes.js';
import { SpriteCache } from '../src/render/SpriteCache.js';
import { THEMES, applyTheme, tileColors } from '../src/render/theme.js';
import { paintTile } from '../src/render/tilePainter.js';

const TAU = Math.PI * 2;
/** Las medidas van en píxeles de la imagen. Fichas: [valor, x, y, lado, giro]. */
const COVERS = {
  landscape: {
    width: 1920, height: 1080,
    crystal: { x: 960, y: 335, size: 2.85 },
    title: { x: 960, y: 812, height: 358 },
    tiles: [[1024, 440, 270, 300, -0.2], [2048, 1480, 270, 300, 0.2], [128, 150, 500, 200, 0.22], [512, 1770, 500, 200, -0.22]],
  },
  portrait: {
    width: 800, height: 1200,
    crystal: { x: 400, y: 500, size: 2.95 },
    title: { x: 400, y: 985, height: 187 },
    tiles: [[1024, 150, 190, 215, -0.2], [2048, 650, 190, 215, 0.2], [128, 105, 765, 160, 0.22], [512, 695, 765, 160, -0.22]],
  },
  square: {
    width: 800, height: 800,
    crystal: { x: 400, y: 295, size: 2.45 },
    title: { x: 400, y: 660, height: 187 },
    tiles: [[1024, 128, 160, 190, -0.2], [2048, 672, 160, 190, 0.2], [128, 90, 455, 135, 0.22], [512, 710, 455, 135, -0.22]],
  },
};

const [name = 'landscape', zoom = 1] = location.search.slice(1).split('-').filter(Boolean);
const { width, height, crystal, title, tiles } = COVERS[name];
applyTheme('aurora');
const theme = THEMES.aurora;

const canvas = document.getElementById('cover');
canvas.width = width * zoom;
canvas.height = height * zoom;
const ctx = canvas.getContext('2d');
ctx.scale(zoom, zoom);

paintSky();
paintBurst();
paintSparks();
const textures = await loadTextures();
tiles.forEach(([value, ...place]) => paintFlyingTile(value, ...place));
paintCrystal();
paintTitle();
document.title = 'listo';

async function loadTextures() {
  const entries = ['galaxy', 'holo'].map(async (id) => {
    const image = new Image();
    image.src = `../Assets/Images/textures/${id}.png`;
    await image.decode();
    return [id, image];
  });
  return Object.fromEntries(await Promise.all(entries));
}

/** El cielo de Aurora, centrado en la zona de los tableros. */
function paintSky() {
  const scale = height / (name === 'portrait' ? 1300 : 1080);
  const half = width / scale / 2;
  const { x } = LAYOUT.crystal;
  const area = { left: x - half, right: x + half, top: 1080 - height / scale, bottom: 1080 };
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-area.left, -area.top);
  paintScene(ctx, area, theme);
  ctx.restore();
  // Más color que en la partida: en miniatura tiene que llamar la atención.
  ctx.save();
  ctx.globalCompositeOperation = 'color';
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = verticalGradient(ctx, 0, height, ['#3a1fd0', '#8a1fd8', '#d01f9a']);
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = verticalGradient(ctx, 0, height, ['#1c0f78', '#4a1290', '#7a1270']);
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** Rayos de luz que salen del cristal. */
function paintBurst() {
  const reach = Math.hypot(width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(crystal.x, crystal.y);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 0.62);
  light.addColorStop(0, 'rgba(255, 200, 90, .6)');
  light.addColorStop(0.45, 'rgba(255, 90, 200, .24)');
  light.addColorStop(1, 'rgba(150, 80, 255, 0)');
  ctx.fillStyle = light;
  for (let i = 0; i < 16; i++) {
    const at = ((i + 0.5) / 16) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach, at - 0.085, at + 0.085);
    ctx.fill();
  }
  glow(ctx, 0, 0, crystal.size * 230, '#ffc44d', 0.6);
  ctx.restore();
}

function paintFlyingTile(value, x, y, side, angle) {
  const { main } = tileColors(theme, Math.log2(value) - 1);
  const tile = document.createElement('canvas');
  tile.width = tile.height = side * 2;
  paintTile(tile.getContext('2d'), side * 2, value, theme, textures);
  ctx.save();
  ctx.translate(x, y);
  glow(ctx, 0, 0, side * 1.05, main, 0.7);
  ctx.rotate(angle);
  setShadow(ctx, 'rgba(5, 4, 20, .65)', side * 0.14, side * 0.08);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tile, -side / 2, -side / 2, side, side);
  ctx.restore();
}

/** El personaje del juego, emocionado y mirando al frente. */
function paintCrystal() {
  const { x, y } = LAYOUT.crystal;
  const actor = new Crystal();
  actor.update(1, { energyRatio: 1, boostMoves: 0, multiplier: 1, spinning: true, boards: [] });
  const sprites = new SpriteCache();
  sprites.reset(crystal.size * zoom);
  ctx.save();
  ctx.translate(crystal.x, crystal.y);
  ctx.scale(crystal.size, crystal.size);
  ctx.translate(-x, -y);
  actor.draw(ctx, sprites);
  ctx.restore();
}

/** «2048» en relieve dorado con el exponente en violeta. */
function paintTitle() {
  const main = numberPath(2048, title.height, width);
  const power = numberPath(4, title.height * 0.46, width);
  const unit = title.height / 100;
  ctx.save();
  // El exponente sobresale por la derecha: se compensa para que el conjunto quede centrado.
  ctx.translate(title.x - unit * 13, title.y);
  const shift = new DOMMatrix().translate(unit * 182, -unit * 36);
  const raised = new Path2D();
  raised.addPath(power.path, shift);

  const letters = [
    { path: main.path, top: -50, bottom: 50, colors: ['#fffbe6', '#ffe07a', '#ffb52e', '#ff8a1f'], side: '#8a2f12' },
    { path: raised, top: -59, bottom: -13, colors: ['#ffe6ff', '#f08bff', '#a64dff'], side: '#43128a' },
  ];
  ctx.lineJoin = 'round';
  // Silueta oscura común: separa el título de cualquier fondo.
  ctx.save();
  setShadow(ctx, 'rgba(255, 170, 60, .55)', unit * 16);
  ctx.strokeStyle = '#1a0f33';
  for (let depth = 11; depth >= 0; depth--) {
    ctx.save();
    if (depth < 11) ctx.shadowColor = 'transparent';
    ctx.translate(0, unit * depth);
    for (const { path } of letters) {
      ctx.lineWidth = unit * 17;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  ctx.restore();
  for (const { path, top, bottom, colors, side } of letters) {
    // El contorno separa el exponente del 8, que queda debajo.
    ctx.strokeStyle = '#1a0f33';
    ctx.lineWidth = unit * 17;
    ctx.stroke(path);
    // Canto en relieve.
    for (let depth = 9; depth > 0; depth -= 0.5) {
      ctx.save();
      ctx.translate(0, unit * depth);
      ctx.strokeStyle = ctx.fillStyle = darken(side, depth * 0.045);
      ctx.lineWidth = unit * 8;
      ctx.stroke(path);
      ctx.fill(path);
      ctx.restore();
    }
    ctx.fillStyle = ctx.strokeStyle = verticalGradient(ctx, unit * top, unit * bottom, colors);
    ctx.lineWidth = unit * 8;
    ctx.stroke(path);
    ctx.fill(path);
    // Reflejo de vidrio en la mitad de arriba.
    ctx.save();
    ctx.clip(path);
    const middle = unit * (top + (bottom - top) * 0.46);
    ctx.fillStyle = verticalGradient(ctx, unit * top, middle, ['rgba(255, 255, 255, .75)', 'rgba(255, 255, 255, .18)']);
    ctx.beginPath();
    ctx.moveTo(-width, unit * top * 2);
    ctx.lineTo(width, unit * top * 2);
    ctx.lineTo(width, middle - unit * 4);
    ctx.lineTo(-width, middle + unit * 4);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Destellos sueltos, siempre los mismos, por detrás de todo. */
function paintSparks() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const unit = Math.min(width, height) / 800;
  for (let i = 0; i < 34; i++) {
    const angle = noise(i) * TAU;
    const reach = (0.22 + noise(i + 60) * 0.42) * Math.max(width, height);
    const [x, y] = [crystal.x + Math.cos(angle) * reach, crystal.y + Math.sin(angle) * reach * 0.75];
    if (y > title.y - title.height * 0.8) continue;
    ctx.save();
    ctx.translate(x, y);
    const size = unit * (0.35 + noise(i + 120) * 0.9);
    ctx.scale(size, size);
    ctx.globalAlpha = 0.5 + noise(i + 200) * 0.5;
    glow(ctx, 0, 0, 26, i % 2 ? '#ffc44d' : lighten('#a64dff', 0.3), 0.8);
    paintSpark(ctx);
    ctx.restore();
  }
  ctx.restore();
}
