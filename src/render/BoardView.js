import { LAYOUT, RULES, TIMING } from '../config.js';
import { alpha, darken, lighten } from './color.js';
import { glow, roundRect, setShadow, verticalGradient } from './shapes.js';
import { snowCap } from './snow.js';
import { theme, tileColors } from './theme.js';

const { size: SIZE, border: BORDER, radius: RADIUS, tileInset: INSET } = LAYOUT.board;
const N = RULES.size;
const PITCH = (SIZE - BORDER * 2) / N;

export const TILE_SIZE = PITCH - INSET * 2;
const TILE_RADIUS = TILE_SIZE * 0.17;
/** Desde esta ficha, un halo del color de la ficha respira por detrás. */
const HALO_FROM = 256;

const FRAME_AREA = { x: -35, y: -35, w: SIZE + 70, h: SIZE + 70 };
const SHADOW_AREA = { x: -TILE_SIZE, y: -TILE_SIZE, w: TILE_SIZE * 2, h: TILE_SIZE * 2 };
const HALO_AREA = { x: -TILE_SIZE, y: -TILE_SIZE, w: TILE_SIZE * 2, h: TILE_SIZE * 2 };

const easeOut = (t) => 1 - (1 - t) ** 3;
/** Se pasa un poco del tamaño final y vuelve. */
const easeBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Centro de una celda respecto a la esquina del tablero. */
export const cellCenter = (index) => ({
  x: BORDER + ((index % N) + 0.5) * PITCH,
  y: BORDER + (Math.floor(index / N) + 0.5) * PITCH,
});

/** Bandeja de cristal con las celdas hundidas. */
function paintFrame(ctx, lost) {
  const edge = lost ? theme.danger : theme.frameEdge;
  ctx.save();
  setShadow(ctx, lost ? alpha(theme.danger, 0.8) : 'rgba(0, 0, 0, .5)', 28, lost ? 0 : 8);
  ctx.fillStyle = verticalGradient(ctx, 0, SIZE, theme.frame.map((color) => alpha(color, 0.9)));
  roundRect(ctx, 0, 0, SIZE, SIZE, RADIUS);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = verticalGradient(ctx, 0, SIZE, [lighten(edge, 0.35), edge, darken(edge, 0.25)]);
  ctx.lineWidth = lost ? 8 : 4;
  ctx.stroke();
  // Filo interior de luz.
  roundRect(ctx, 4, 4, SIZE - 8, SIZE - 8, RADIUS - 4);
  ctx.strokeStyle = verticalGradient(ctx, 0, SIZE, ['rgba(255, 255, 255, .28)', 'rgba(255, 255, 255, 0)', 'rgba(0, 0, 0, .18)']);
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 0; i < N * N; i++) {
    const { x, y } = cellCenter(i);
    const left = x - TILE_SIZE / 2;
    const top = y - TILE_SIZE / 2;
    roundRect(ctx, left, top, TILE_SIZE, TILE_SIZE, TILE_RADIUS);
    ctx.fillStyle = verticalGradient(ctx, top, top + TILE_SIZE, [darken(theme.cell, 0.2), theme.cell, lighten(theme.cell, 0.04)]);
    ctx.fill();
    ctx.strokeStyle = verticalGradient(ctx, top, top + TILE_SIZE, ['rgba(0, 0, 0, .32)', 'rgba(0, 0, 0, 0)', 'rgba(255, 255, 255, .16)']);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (theme.festive) snowCap(ctx, 14, 2, SIZE - 28, 17, lost ? 3 : 1);
}

function paintTileShadow(ctx) {
  const half = TILE_SIZE / 2;
  setShadow(ctx, 'rgba(0, 0, 0, .55)', 12, 6);
  ctx.fillStyle = '#000000';
  roundRect(ctx, -half + 3, -half + 3, TILE_SIZE - 6, TILE_SIZE - 6, TILE_RADIUS);
  ctx.fill();
}

/**
 * Dibuja un tablero y su cola de animaciones. La lógica ya está resuelta cuando llega
 * aquí, así que un movimiento nuevo puede sustituir la cola en cualquier momento.
 */
export class BoardView {
  #cells = [];
  #phases = [];
  #time = 0;
  #clock = 0;

  constructor({ x, y }, tiles, sprites) {
    this.x = x;
    this.y = y;
    this.tiles = tiles;
    this.sprites = sprites;
  }

  /** Mientras se muestra un tablero perdido no se aceptan movimientos. */
  get isBlocking() {
    return this.#phases.some((phase) => phase.type === 'lost');
  }

  showFresh(cells) {
    this.#play([this.#popAll(cells)], cells);
  }

  showMove({ slides, merges, spawned, cells }) {
    const pops = new Map(merges.map((index) => [index, 'merge']));
    pops.set(spawned, 'spawn');
    this.#play(
      [
        { type: 'slide', slides, duration: TIMING.slide },
        { type: 'pop', cells, pops, duration: TIMING.pop },
      ],
      cells,
    );
  }

  /** Premio de fusión: como un movimiento, pero más lento y sin ficha nueva. */
  showFused({ slides, merges, cells }) {
    const pops = new Map(merges.map((index) => [index, 'merge']));
    this.#play(
      [
        { type: 'slide', slides, duration: TIMING.fuse },
        { type: 'pop', cells, pops, duration: TIMING.pop },
      ],
      cells,
    );
  }

  /** Se encadena tras el movimiento que bloqueó el tablero. */
  showLost(freshCells) {
    this.#phases.push({ type: 'lost', cells: this.#cells, duration: TIMING.lost });
    if (!freshCells) return;
    this.#phases.push(this.#popAll(freshCells));
    this.#cells = freshCells;
  }

  update(dt) {
    this.#clock += dt;
    this.#time += dt;
    while (this.#phases.length && this.#time >= this.#phases[0].duration) {
      this.#time -= this.#phases.shift().duration;
    }
    // En reposo no se acumula tiempo: se lo saltaría la próxima animación que se encadene.
    if (!this.#phases.length) this.#time = 0;
  }

  draw(ctx) {
    const phase = this.#phases[0];
    const progress = phase ? this.#time / phase.duration : 1;
    const lost = phase?.type === 'lost';

    ctx.save();
    ctx.translate(this.x, this.y);
    if (lost) ctx.translate(Math.sin(progress * 60) * 9 * Math.max(0, 1 - progress * 2), 0);
    this.sprites.draw(ctx, lost ? 'board-lost' : 'board', FRAME_AREA, (c) => paintFrame(c, lost));

    if (phase?.type === 'slide') this.#drawSlides(ctx, phase.slides, easeOut(progress));
    else if (phase?.type === 'pop') this.#drawCells(ctx, phase.cells, phase.pops, progress);
    else if (lost) this.#drawLost(ctx, phase.cells, progress);
    else this.#drawCells(ctx, this.#cells);
    ctx.restore();
  }

  #play(phases, cells) {
    this.#phases = phases;
    this.#cells = cells;
    this.#time = 0;
  }

  #popAll(cells) {
    const pops = new Map(cells.flatMap((value, index) => (value ? [[index, 'spawn']] : [])));
    return { type: 'pop', cells, pops, duration: TIMING.pop };
  }

  #drawSlides(ctx, slides, t) {
    for (const { value, from, to } of slides) {
      const a = cellCenter(from);
      const b = cellCenter(to);
      this.#drawTile(ctx, value, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    }
  }

  #drawCells(ctx, cells, pops, t = 1) {
    const popped = [];
    cells.forEach((value, index) => {
      if (!value) return;
      if (pops?.has(index)) popped.push([value, index]);
      else this.#drawTile(ctx, value, cellCenter(index).x, cellCenter(index).y);
    });
    // Las que crecen, por encima de sus vecinas.
    for (const [value, index] of popped) {
      const { x, y } = cellCenter(index);
      const merged = pops.get(index) === 'merge';
      const scale = merged ? 1 + Math.sin(t * Math.PI) * 0.17 : Math.max(0, easeBack(t));
      this.#drawTile(ctx, value, x, y, { scale, flash: merged ? 1 - t : 0 });
    }
  }

  /** El tablero tiembla para que se vea qué ha pasado y las fichas se caen. */
  #drawLost(ctx, cells, t) {
    const fall = Math.max(0, (t - 0.45) / 0.55);
    ctx.save();
    roundRect(ctx, 0, 0, SIZE, SIZE, RADIUS);
    ctx.clip();
    cells.forEach((value, index) => {
      if (!value) return;
      const { x, y } = cellCenter(index);
      const own = Math.max(0, fall * 1.4 - ((index * 7) % 16) * 0.025);
      this.#drawTile(ctx, value, x, y + own * own * SIZE * 1.3, { angle: own * (index % 2 ? 1 : -1) * 0.9 });
    });
    ctx.fillStyle = alpha(theme.danger, 0.4 * (1 - t));
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.restore();
  }

  #drawTile(ctx, value, x, y, { scale = 1, angle = 0, flash = 0 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (scale !== 1) ctx.scale(scale, scale);
    if (value >= HALO_FROM) {
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.#clock / 480 + x);
      this.sprites.draw(ctx, `halo-${value}`, HALO_AREA, (c) =>
        glow(c, 0, 0, TILE_SIZE * 0.95, tileColors(theme, Math.log2(value) - 1).light, 1));
      ctx.globalAlpha = 1;
    }
    this.sprites.draw(ctx, 'tile-shadow', SHADOW_AREA, paintTileShadow);
    ctx.drawImage(this.tiles.get(value), -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
    if (flash) {
      ctx.globalAlpha = flash * 0.65;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE, TILE_RADIUS);
      ctx.fill();
    }
    ctx.restore();
  }
}
