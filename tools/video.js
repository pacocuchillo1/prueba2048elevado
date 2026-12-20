/**
 * Vídeos de muestra para CrazyGames: una partida real jugada por un bot, dibujada
 * fotograma a fotograma, que abre con la portada. Lo lanza tools/video.sh; abierto a mano
 * (tools/video.html?landscape o ?portrait) solo se ve.
 */
import { DESIGN, LAYOUT, TIMING, WHEEL_PRIZES } from '../src/config.js';
import { Board } from '../src/core/Board.js';
import { Game } from '../src/core/Game.js';
import { buildMp4 } from './mp4.js';

const [name = 'landscape', port] = location.search.slice(1).split('-').filter(Boolean);
const FPS = 60;
const DURATION = 19500;
/** La portada se queda quieta y luego se abre hacia la partida. */
const COVER = { hold: 600, open: 600 };
const FIRST_MOVE = 1500;
const MOVE_EVERY = 330;
const SEEDS = 600;
/** Se graba a más resolución y se reduce: los bordes quedan limpios también al acercarse. */
const OVERSAMPLE = 1.5;

/** El vertical no es un recorte: se recoloca el juego entero. */
const FORMATS = {
  landscape: {
    width: 1920, height: 1080, cover: 'landscape',
    layout: { hearts: { ...LAYOUT.hearts, y: 915 } },
    wheelShot: { x: 480, y: 530, zoom: 1.45 },
  },
  portrait: {
    width: 1080, height: 1620, cover: 'portrait-1.35',
    layout: {
      panelWidth: 0,
      boards: [{ x: 33, y: 590 }, { x: 556, y: 590 }, { x: 33, y: 1105 }, { x: 556, y: 1105 }],
      crystal: { ...LAYOUT.crystal, x: 540, y: 1093 },
      wheel: { x: 284, y: 288, r: 256 },
      energyBar: { x: 572, y: 80, w: 44, h: 420, badge: { y: 62, r: 46 }, base: { y: 530, r: 36 } },
      scoreBox: { x: 660, y: 34, w: 384, h: 117 },
      bestBox: { x: 661, y: 218, w: 383, h: 117 },
      hearts: { x: 852, y: 452, gap: 150, size: 136 },
    },
    wheelShot: { x: 400, y: 420, zoom: 1.3 },
  },
};
const format = FORMATS[name];
const { width, height } = format;

// Los módulos de dibujo copian estas medidas al cargarse: hay que cambiarlas antes.
Object.assign(DESIGN, { width, height });
Object.assign(LAYOUT, format.layout);
Object.assign(window, { innerWidth: width, innerHeight: height, devicePixelRatio: OVERSAMPLE });
const { Renderer } = await import('../src/render/Renderer.js');
const { applyTheme, theme } = await import('../src/render/theme.js');

/** Partida avanzada, para que haya fichas altas desde el principio. */
const START = {
  boards: [
    [1024, 512, 256, 64, 8, 32, 64, 32, 2, 16, 0, 4, 0, 2, 0, 0],
    [512, 256, 64, 32, 4, 16, 64, 16, 0, 2, 8, 0, 0, 0, 2, 0],
    [256, 128, 32, 8, 2, 64, 32, 8, 4, 0, 2, 0, 0, 0, 0, 2],
    [512, 128, 64, 16, 128, 32, 8, 2, 0, 16, 4, 0, 2, 0, 0, 0],
  ],
  score: 21480,
  best: 38216,
  spinsEarned: 4,
  energy: 420,
};
/** Temas que desfilan tras la ruleta; el último coincide con la gran fusión. */
const THEME_TOUR = ['neon', 'ocean', 'candy', 'aurora'];

const out = document.getElementById('out');
out.width = width;
out.height = height;
const ctx = out.getContext('2d', { alpha: false });
ctx.imageSmoothingQuality = 'high';

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const clamp = (value) => Math.min(1, Math.max(0, value));

/** Azar repetible (mulberry32). */
function seeded(seed) {
  let state = seed * 7919;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// --- Bot ---
const CORNER = [12, 8, 5, 3, 7, 4, 2.5, 1.5, 3, 1.5, 1, 0.5, 1, 0.5, 0.2, 0];
const rate = (cells) => cells.reduce((sum, value, i) => sum + (value ? Math.log2(value) ** 2 * CORNER[i] * 0.02 : 4), 0);
const scratch = new Board();

/** Mejor suma posible de los cuatro tableros mirando `depth` movimientos por delante. */
function lookAhead(boards, depth) {
  let best = { value: -Infinity, dir: null };
  for (const dir of ['left', 'up', 'right', 'down']) {
    let value = dir === 'down' ? -6 : 0;
    let moved = false;
    const next = boards.map((cells) => {
      scratch.cells = cells;
      const result = scratch.move(dir);
      if (!result) return cells;
      moved = true;
      for (const index of result.merges) value += Math.log2(scratch.cells[index]);
      return scratch.cells;
    });
    if (!moved) continue;
    value += depth ? lookAhead(next, depth - 1).value * 0.9 : next.reduce((sum, cells) => sum + rate(cells), 0);
    if (value > best.value) best = { value, dir };
  }
  return best;
}

function createGame(seed) {
  const game = new Game({ rng: seeded(seed), best: START.best });
  return game;
}

function setUp(game) {
  const { boards, ...state } = START;
  game.startWith(boards);
  Object.assign(game, state, { ranked: true, nextMilestone: 2048 });
}

/** Hace que la próxima tirada salga x4: es uno de los premios posibles. */
function spinQuad(game) {
  const { rng } = game;
  game.rng = () => (WHEEL_PRIZES.indexOf('quad') + 0.5) / WHEEL_PRIZES.length;
  const index = game.spin();
  game.rng = rng;
  return index;
}

/** Juega sin dibujar y apunta qué pasa y cuándo. `score` dice lo vistosa que queda. */
function rehearse(seed) {
  const game = createGame(seed);
  setUp(game);
  const acts = [];
  let score = 0;
  let spinAt = 0;
  let bigAt = 0;
  let time = FIRST_MOVE;
  game.on('boardLost', () => (score -= 1000));
  game.on('milestone', () => (bigAt = time));
  game.on('move', ({ results }) => {
    for (const result of results) {
      for (const index of result?.merges ?? []) score += Math.max(0, Math.log2(result.cells[index]) - 5) ** 1.5;
    }
  });
  while (time < DURATION - 150) {
    if (game.spins && !spinAt) {
      spinAt = time + 700;
      acts.push({ time: spinAt, type: 'spin' });
      spinQuad(game);
      game.claimPrize();
      time = spinAt + TIMING.spin + 900;
      continue;
    }
    const { dir } = lookAhead(game.boards.map(({ cells }) => cells), 2);
    if (!dir || game.over) break;
    acts.push({ time, type: 'move', dir });
    game.move(dir);
    time += MOVE_EVERY + (acts.length % 3) * 25;
  }
  // La ruleta, pronto; el 2048, como final.
  if (!spinAt || spinAt > 6500) score -= 500;
  score -= bigAt ? Math.abs(bigAt - (DURATION - 2000)) / 40 : 600;
  return { seed, acts, score, spinAt, bigAt };
}

function bestRehearsal() {
  let best = rehearse(1);
  for (let seed = 2; seed <= SEEDS; seed++) {
    const take = rehearse(seed);
    if (take.score > best.score) best = take;
  }
  return best;
}

// --- Rodaje ---
async function loadCover() {
  const frame = document.createElement('iframe');
  frame.src = `tools/covers.html?${format.cover}`;
  document.body.append(frame);
  while (frame.contentDocument?.title !== 'listo') await new Promise((done) => setTimeout(done, 50));
  return frame.contentDocument.getElementById('cover');
}

/** Encuadre en cada instante: se acerca a la ruleta mientras gira. */
function cameraAt(time, spinAt) {
  const { x, y, zoom } = format.wheelShot;
  const t = easeInOut(clamp((time - spinAt + 350) / 700)) - easeInOut(clamp((time - spinAt - TIMING.spin - 450) / 600));
  const scale = 1 + (zoom - 1) * t;
  return {
    scale,
    x: clamp((x * scale - width / 2) / (width * (scale - 1) || 1)) * width * (scale - 1),
    y: clamp((y * scale - height / 2) / (height * (scale - 1) || 1)) * height * (scale - 1),
  };
}

/** Lo anterior queda fuera de un círculo que crece: cambia el tema o se abre la portada. */
function paintReveal(before, progress, { x, y }, color) {
  const radius = easeInOut(progress) * Math.hypot(width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip('evenodd');
  ctx.drawImage(before, 0, 0, width, height);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.shadowColor = color;
  ctx.shadowBlur = 50;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

async function shoot(onFrame) {
  Math.random = seeded(5);
  const [cover, take] = [await loadCover(), bestRehearsal()];
  applyTheme('aurora');
  const game = createGame(take.seed);
  const canvas = document.getElementById('game');
  const renderer = new Renderer(canvas, document.getElementById('stage'), game);
  await renderer.load();
  setUp(game);
  renderer.hud.reset(game);
  renderer.energyBar.reset(game);

  const tourFrom = take.spinAt + TIMING.spin + 1700;
  const tourStep = (take.bigAt - 900 - tourFrom) / (THEME_TOUR.length - 1);
  const changes = THEME_TOUR.map((id, i) => ({ id, time: tourFrom + tourStep * i }));
  const before = document.createElement('canvas');
  before.width = width;
  before.height = height;
  let changedAt = -Infinity;
  const acts = [...take.acts];
  const dt = 1000 / FPS;

  for (let i = 0; i < (DURATION / 1000) * FPS; i++) {
    const time = i * dt;
    while (acts.length && acts[0].time <= time) {
      const act = acts.shift();
      if (act.type === 'move') game.move(act.dir);
      else renderer.wheel.spinTo(spinQuad(game), { onTick() {}, onStop: () => game.claimPrize() });
    }
    if (changes.length && changes[0].time <= time) {
      before.getContext('2d').drawImage(out, 0, 0);
      applyTheme(changes.shift().id);
      renderer.refreshTheme();
      changedAt = time;
    }
    renderer.update(dt);
    renderer.draw();

    const camera = cameraAt(time, take.spinAt);
    ctx.drawImage(canvas, -camera.x, -camera.y, width * camera.scale, height * camera.scale);
    if (time < COVER.hold) ctx.drawImage(cover, 0, 0, width, height);
    else if (time < COVER.hold + COVER.open) paintReveal(cover, (time - COVER.hold) / COVER.open, { x: width / 2, y: height * 0.4 }, '#ffc44d');
    else if (time - changedAt < 600) paintReveal(before, (time - changedAt) / 600, LAYOUT.crystal, theme.ui.accent);
    await onFrame(i);
    if (i % 120 === 0) console.log(`Fotograma ${i}`);
  }
  return take;
}

async function record() {
  const samples = [];
  let config;
  let failure;
  const encoder = new VideoEncoder({
    output(chunk, meta) {
      config ??= meta.decoderConfig;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === 'key' });
    },
    error: (error) => (failure = error),
  });
  encoder.configure({
    codec: 'avc1.64002a', width, height, framerate: FPS, bitrate: 16e6, hardwareAcceleration: 'prefer-software', avc: { format: 'avc' },
  });
  const take = await shoot(async (i) => {
    const frame = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    encoder.encode(frame, { keyFrame: i % FPS === 0 });
    frame.close();
    while (encoder.encodeQueueSize > 4) await new Promise((done) => setTimeout(done, 2));
    if (failure) throw failure;
  });
  await encoder.flush();
  const { acts, ...facts } = take;
  console.log(JSON.stringify({ ...facts, moves: acts.length, frames: samples.length, color: config.colorSpace }));
  return buildMp4({ width, height, fps: FPS, samples, config });
}

const send = (path, body) => fetch(`http://localhost:${port}/${path}`, { method: 'POST', mode: 'no-cors', body });

if (port) {
  try {
    await send('video', await record());
  } catch (error) {
    await send('error', String(error.stack ?? error));
  }
} else {
  await shoot(() => new Promise(requestAnimationFrame));
}
