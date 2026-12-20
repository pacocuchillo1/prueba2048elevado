import { DESIGN, LAYOUT, TIMING } from '../config.js';
import { Ambient } from './Ambient.js';
import { paintBackdrop } from './Backdrop.js';
import { BoardView, cellCenter, TILE_SIZE } from './BoardView.js';
import { Crystal } from './Crystal.js';
import { Effects } from './Effects.js';
import { EnergyBar } from './EnergyBar.js';
import { heartCenter, Hud } from './Hud.js';
import { loadIcons } from './icons.js';
import { MissionBadge } from './MissionBadge.js';
import { SpriteCache } from './SpriteCache.js';
import { theme, tileColors } from './theme.js';
import { TileSprites } from './TileSprites.js';
import { Wheel } from './Wheel.js';

const MAX_DPR = 3;
/** Repintarlo todo cuesta: al arrastrar el borde de la ventana se espera a que pare. */
const RESIZE_DELAY = 80;
/** Desde estas fichas, la fusión añade un anillo y muestra los puntos. */
const RING_FROM = 64;
const LABEL_FROM = 128;

const { wheel: WHEEL, crystal: CRYSTAL } = LAYOUT;
const WHEEL_TOP = { x: WHEEL.x, y: WHEEL.y - WHEEL.r * 0.7 };
const SHOP_CENTER = { x: 550, y: 954 };
/** Lado, en unidades de diseño, de lo que abarca el retrato del cristal. */
const PORTRAIT = 290;

/**
 * El canvas ocupa toda la ventana y el diseño 16:9 se centra dentro. Fuera de 16:9 no
 * aparecen franjas negras: el panel y el fondo se prolongan hasta el borde.
 */
export class Renderer {
  #ctx;
  #backdrop;
  #cache = new SpriteCache();
  /** { width, height, scale, offsetX, offsetY } en px físicos y `area` visible en diseño. */
  #view;
  #hearts = 0;

  constructor(canvas, stage, game) {
    this.canvas = canvas;
    this.stage = stage;
    this.game = game;
    this.#ctx = canvas.getContext('2d', { alpha: false });
    this.tiles = new TileSprites();
    this.boards = LAYOUT.boards.map((position) => new BoardView(position, this.tiles, this.#cache));
    this.ambient = new Ambient();
    this.crystal = new Crystal();
    this.missionBadge = new MissionBadge();
    this.energyBar = new EnergyBar();
    this.wheel = new Wheel();
    this.hud = new Hud();
    this.effects = new Effects();
    this.#listen(game);

    let timer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.resize(), RESIZE_DELAY);
    });
  }

  /** Carga las imágenes y pinta por primera vez. */
  async load() {
    await Promise.all([this.tiles.load(), loadIcons()]);
    this.resize();
  }

  get isBlocking() {
    return this.boards.some((view) => view.isBlocking);
  }

  resize() {
    const { innerWidth: width, innerHeight: height } = window;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const cssScale = Math.min(width / DESIGN.width, height / DESIGN.height);
    const left = (width - DESIGN.width * cssScale) / 2;
    const top = (height - DESIGN.height * cssScale) / 2;

    // Un iframe oculto puede medir 0: el canvas necesita al menos un píxel.
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    const scale = Math.max(cssScale * dpr, 0.01);
    const [offsetX, offsetY] = [left * dpr, top * dpr];
    this.#view = {
      width: this.canvas.width,
      height: this.canvas.height,
      scale,
      offsetX,
      offsetY,
      area: {
        left: -offsetX / scale,
        top: -offsetY / scale,
        right: (this.canvas.width - offsetX) / scale,
        bottom: (this.canvas.height - offsetY) / scale,
      },
    };
    this.tiles.setPixelSize(TILE_SIZE * scale);

    // Los botones HTML usan las mismas unidades de diseño mediante --u.
    this.stage.style.setProperty('--u', `${cssScale}px`);
    this.stage.style.left = `${left}px`;
    this.stage.style.top = `${top}px`;
    this.refreshTheme();
  }

  /** Redibuja todo lo que depende del tema o del tamaño. */
  refreshTheme() {
    this.tiles.clear();
    this.#cache.reset(this.#view.scale);
    this.#backdrop = paintBackdrop(this.#view);
    this.draw();
  }

  update(dt) {
    this.ambient.update(dt);
    this.boards.forEach((view) => view.update(dt));
    this.crystal.update(dt, this.game);
    this.missionBadge.update(dt);
    this.energyBar.update(dt, this.game);
    this.wheel.update(dt);
    this.hud.update(dt, this.game);
    this.effects.update(dt);
  }

  draw() {
    const ctx = this.#ctx;
    const { scale, offsetX, offsetY, area } = this.#view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.#backdrop, 0, 0);

    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    this.ambient.draw(ctx, this.#cache, area);
    this.boards.forEach((view) => view.draw(ctx));
    this.crystal.draw(ctx, this.#cache);
    if (!this.game.over) this.missionBadge.draw(ctx, this.#cache, this.game.missions.current);
    this.energyBar.draw(ctx, this.#cache);
    this.wheel.draw(ctx, this.#cache, { ready: this.game.spins > 0 && !this.game.over });
    this.hud.draw(ctx, this.#cache, this.game);
    this.effects.draw(ctx);
  }

  /** Retrato del cristal, tal como está ahora, para los diálogos. */
  paintPortrait(canvas) {
    const scale = canvas.width / PORTRAIT;
    const cache = new SpriteCache();
    cache.reset(scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - CRYSTAL.x * scale, canvas.height / 2 - CRYSTAL.y * scale);
    this.crystal.draw(ctx, cache);
  }

  // --- Reacciones a la partida ---

  #listen(game) {
    game.on('start', () => {
      this.wheel.reset();
      this.energyBar.reset();
      this.crystal.reset();
      this.hud.reset(game);
      this.effects.clear();
      this.#hearts = game.lives.active;
      this.boards.forEach((view, i) => view.showFresh([...game.boards[i].cells]));
    });
    game.on('move', ({ dir, results, gained }) => {
      this.crystal.nudge(dir, gained ? Math.min(1, Math.log2(gained) / 11) : 0);
      this.#showMove(results, gained);
    });
    game.on('fused', (result) => this.#showFused(result));
    game.on('spins', ({ earned }) => earned && this.#showSpinEarned());
    game.on('prize', ({ prize }) => this.#showPrize(prize));
    game.on('boardLost', ({ index, freshCells }) => this.#showBoardLost(index, freshCells));
    game.on('rewind', () => this.#showRewind(game));
    game.on('milestone', () => this.crystal.cheer());
    game.on('mission', ({ state, reward }) => this.#showMission(state, reward));
    game.on('lives', () => this.#showLives(game.lives));
  }

  #cellPosition(board, index) {
    const { x, y } = cellCenter(index);
    return { x: LAYOUT.boards[board].x + x, y: LAYOUT.boards[board].y + y };
  }

  #showMove(results, gained) {
    if (!gained) {
      results.forEach((result, i) => result && this.boards[i].showMove(result));
      return;
    }
    const base = results.reduce((sum, result) => sum + (result?.gained ?? 0), 0);
    const multiplier = gained / base;
    const delay = TIMING.slide;

    results.forEach((result, board) => {
      if (!result) return;
      this.boards[board].showMove(result);
      let top = null;
      for (const index of result.merges) {
        const value = result.cells[index];
        const level = Math.log2(value) - 1;
        const color = tileColors(theme, level).light;
        const at = this.#cellPosition(board, index);
        this.effects.burst(at.x, at.y, color, { power: Math.min(level / 9, 1), delay });
        if (value >= RING_FROM) this.effects.ring(at.x, at.y, color, { delay, reach: 70 + level * 9 });
        if (value >= LABEL_FROM) this.effects.label(at.x, at.y - 30, `+${value * multiplier}`, color, { delay });
        if (!top || value > top.value) top = { value, at, color };
      }
      // La energía de la mejor fusión de cada tablero viaja a la barra.
      if (top) this.effects.orb(top.at, this.energyBar.head, top.color, { delay, size: 6 + Math.log2(top.value) * 0.7 });
    });
    this.hud.bumpScore(Math.min(1, Math.log2(gained) / 10));
  }

  #showFused(result) {
    this.boards[result.index].showFused(result);
    this.crystal.pulse();
    for (const index of result.merges) {
      const at = this.#cellPosition(result.index, index);
      const color = theme.slices.fuse[2];
      this.effects.orb(CRYSTAL, at, color, { life: TIMING.fuse, size: 12 });
      this.effects.ring(at.x, at.y, color, { delay: TIMING.fuse });
      this.effects.burst(at.x, at.y, color, { power: 0.8, delay: TIMING.fuse });
    }
  }

  /** Vuelta atrás: los tableros reaparecen y el cristal se recupera. */
  #showRewind(game) {
    this.effects.clear();
    this.energyBar.reset(game);
    this.crystal.reset();
    this.crystal.celebrate();
    this.boards.forEach((view, i) => view.showFresh([...game.boards[i].cells]));
    for (const reach of [160, 260, 380]) this.effects.ring(CRYSTAL.x, CRYSTAL.y, theme.crystal[1], { reach, delay: reach });
  }

  /** Al cristal también le duele: del tablero perdido le llega el golpe. */
  #showBoardLost(index, freshCells) {
    this.boards[index].showLost(freshCells);
    this.crystal.wound();
    this.effects.burst(CRYSTAL.x, CRYSTAL.y, theme.danger, { power: 1 });
    this.effects.ring(CRYSTAL.x, CRYSTAL.y, theme.danger, { reach: 190 });
  }

  /** La barra se vacía en la ruleta. */
  #showSpinEarned() {
    this.crystal.celebrate();
    this.effects.ring(CRYSTAL.x, CRYSTAL.y, theme.crystal[1], { reach: 210 });
    this.effects.burst(CRYSTAL.x, CRYSTAL.y, theme.crystal[1], { power: 1 });
    const { x, y, w, h } = LAYOUT.energyBar;
    for (let i = 0; i < 12; i++) {
      const color = theme.energy[i % theme.energy.length];
      const from = { x: x + w / 2, y: y + h * (0.08 + (i / 12) * 0.8) };
      const last = i === 11;
      this.effects.orb(from, WHEEL, color, {
        delay: 200 + i * 45,
        life: 800,
        size: 11,
        bend: 0.12,
        onEnd: last ? () => this.effects.ring(WHEEL.x, WHEEL.y, theme.ui.accent, { reach: WHEEL.r * 1.2 }) : undefined,
      });
    }
  }

  #showPrize(prize) {
    this.crystal.cheer();
    this.effects.confetti(WHEEL_TOP.x, WHEEL_TOP.y);
    const color = theme.slices[prize][2];
    this.effects.ring(WHEEL_TOP.x, WHEEL_TOP.y, color, { reach: 170 });
    const target = { double: CRYSTAL, quad: CRYSTAL, ticket: SHOP_CENTER }[prize];
    if (!target) return;
    for (let i = 0; i < 5; i++) this.effects.orb(WHEEL_TOP, target, color, { delay: 150 + i * 70, life: 700, size: 12 });
    this.effects.burst(target.x, target.y, color, { power: 1, delay: 950 });
    this.effects.ring(target.x, target.y, color, { delay: 950, reach: 130 });
  }

  #showMission(state, reward) {
    const color = theme.crystal[1];
    if (state === 'offer') this.crystal.pulse();
    else this.crystal.celebrate();
    this.effects.ring(CRYSTAL.x, CRYSTAL.y, color, { reach: 190 });
    if (!reward) return;
    const target = { energy: this.energyBar.head, spin: WHEEL, ticket: SHOP_CENTER }[reward];
    for (let i = 0; i < 6; i++) this.effects.orb(CRYSTAL, target, color, { delay: i * 70, life: 700, size: 12 });
    this.effects.burst(CRYSTAL.x, CRYSTAL.y, color, { power: 1 });
    this.effects.ring(target.x, target.y, color, { delay: 850, reach: 130 });
  }

  /** Estalla el corazón que se pierde y brilla el que se gana. */
  #showLives({ active, hearts }) {
    const before = this.#hearts;
    this.#hearts = active;
    if (active === before) return;
    const { x, y } = heartCenter(Math.min(active, before), hearts.length);
    this.effects.burst(x, y, theme.heart[active > before ? 0 : 1], { power: 1 });
    this.effects.ring(x, y, theme.heartGlow, { reach: 120 });
  }
}
