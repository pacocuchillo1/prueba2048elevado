import { MISSIONS, RULES, upgradeValue, WHEEL_PRIZES } from '../config.js';
import { Board } from './Board.js';
import { Emitter } from './Emitter.js';
import { Lives } from './Lives.js';
import { Missions } from './Missions.js';

/**
 * Estado completo de una partida, sin saber nada de render ni de plataforma.
 *
 * Eventos:
 *  start      sin datos
 *  move       { dir, results: [null | { gained, slides, merges, spawned, cells }], gained }
 *  boardLost  { index, freshCells }   freshCells es null si ya no quedan vidas
 *  milestone  { value }
 *  best       { best }
 *  lives      sin datos
 *  spins      { earned }   earned es true si se acaba de ganar una tirada
 *  fused      { index, slides, merges, cells }
 *  prize      { prize }    premio aplicado: heart, double, quad, fuse o ticket
 *  mission    { state, reward }   state es offer, done o claimed; reward, solo al cobrar
 *  over       sin datos
 *  rewind     sin datos   se ha vuelto atrás tras perder
 */
export class Game extends Emitter {
  #levelOf;
  /** Cómo estaba todo antes de cada uno de los últimos movimientos, del más antiguo al último. */
  #history = [];

  /** @param levelOf función que da el nivel comprado de una mejora (ver UPGRADES) */
  constructor({ rng = Math.random, best = 0, levelOf = () => 0 } = {}) {
    super();
    this.#levelOf = levelOf;
    this.rng = rng;
    this.boards = Array.from({ length: RULES.boards }, () => new Board(rng));
    this.lives = new Lives();
    this.missions = new Missions(rng);
    this.best = best;
    this.score = 0;
    this.over = false;
    this.isRecord = false;
    /** Solo las partidas normales pueden batir el récord. */
    this.ranked = true;
    this.#resetBonuses();
  }

  start() {
    this.score = 0;
    this.over = false;
    this.isRecord = false;
    this.ranked = true;
    this.nextMilestone = RULES.celebrateFrom;
    this.#resetBonuses();
    this.lives.reset();
    this.missions.reset();
    this.boards.forEach((board) => board.reset());
    this.emit('start');
    this.emit('lives');
  }

  /** Partida de muestra, sin récord ni celebraciones: tableros ya colocados. */
  startWith(boards) {
    this.start();
    this.ranked = false;
    this.nextMilestone = Infinity;
    this.boards.forEach((board, i) => (board.cells = [...boards[i]]));
    this.emit('start');
  }

  /** Aplica el movimiento a los 4 tableros. Solo generan ficha los que han cambiado. */
  move(dir) {
    if (this.over) return false;

    const before = this.#snapshot();
    const results = this.boards.map((board) => {
      const result = board.move(dir);
      if (!result) return null;
      const spawned = board.spawn();
      return { ...result, spawned, cells: [...board.cells] };
    });
    if (results.every((result) => !result)) return false;

    const base = results.reduce((sum, result) => sum + (result?.gained ?? 0), 0);
    this.#remember(before);
    const gained = base * this.multiplier;
    this.#addScore(gained);
    if (this.boostMoves && --this.boostMoves === 0) this.multiplier = 1;
    this.emit('move', { dir, results, gained });
    this.#addEnergy(base);
    this.#checkMilestone();
    const state = this.missions.track(results, gained);
    if (state) this.emit('mission', { state });
    this.#resolveStuckBoards();
    return true;
  }

  unlockHeart() {
    if (this.over || !this.lives.unlock()) return false;
    // El corazón ya está pagado: volver atrás no lo puede quitar.
    for (const past of this.#history) past.hearts = past.hearts.map((heart) => (heart === 'locked' ? 'active' : heart));
    this.emit('lives');
    return true;
  }

  /** Cuánto de la barra está lleno, de 0 a 1. */
  get energyRatio() {
    // Una mejora comprada a mitad de partida puede dejar la meta por debajo de lo acumulado.
    return Math.min(this.energy / this.energyGoal, 1);
  }

  get energyGoal() {
    const { first, step, max } = RULES.energy;
    const goal = Math.min(first + step * this.spinsEarned, max);
    return Math.round(goal * (1 - this.upgrade('energy') / 100));
  }

  /** Valor actual de una mejora. */
  upgrade(id) {
    return upgradeValue(id, this.#levelOf(id));
  }

  get spinning() {
    return this.pendingPrize !== null;
  }

  /** Gasta una tirada y devuelve el segmento ganador, que se cobra con `claimPrize`. */
  spin() {
    if (this.over || this.spinning || !this.spins) return null;
    this.spins--;
    const index = Math.floor(this.rng() * WHEEL_PRIZES.length);
    this.pendingPrize = WHEEL_PRIZES[index];
    this.emit('spins', { earned: false });
    return index;
  }

  /** Aplica el premio pendiente. Si no sirviera de nada, se cambia por un x2. */
  claimPrize() {
    if (!this.spinning) return;
    let prize = this.pendingPrize;
    this.pendingPrize = null;
    if (prize === 'heart' && !this.lives.gain()) prize = 'double';
    if (prize === 'fuse' && !this.#fuseFullestBoard()) prize = 'double';
    if (prize === 'heart') this.emit('lives');
    if (prize === 'double') this.#boost(2);
    if (prize === 'quad') this.#boost(4);
    // El ticket ya es del jugador: volver atrás no puede devolver también la tirada.
    if (prize === 'ticket') for (const past of this.#history) past.spins = Math.max(0, past.spins - 1);
    this.emit('prize', { prize });
  }

  /** Cobra la misión cumplida. El ticket lo guarda quien escuche el evento. */
  claimMission() {
    const reward = this.missions.claim();
    if (!reward) return;
    this.emit('mission', { state: 'claimed', reward });
    // Igual que el corazón pagado, el premio sobrevive a la vuelta atrás.
    if (reward === 'energy') {
      const points = Math.round(this.energyGoal * MISSIONS.energyShare);
      for (const past of this.#history) past.energy += points;
      this.#addEnergy(points);
    }
    if (reward === 'spin') {
      for (const past of this.#history) past.spins++;
      this.spins++;
      this.emit('spins', { earned: false });
    }
  }

  #resetBonuses() {
    this.#history = [];
    this.rewinds = RULES.rewind.uses;
    this.energy = 0;
    this.spins = this.upgrade('start');
    this.spinsEarned = 0;
    this.multiplier = 1;
    this.boostMoves = 0;
    this.pendingPrize = null;
  }

  /** Tras perder, si queda alguna vuelta atrás y hay adónde volver. */
  get canRewind() {
    return this.over && this.rewinds > 0 && this.#history.length > 0;
  }

  /** Deshace los últimos movimientos. El récord logrado se queda. */
  rewind() {
    if (!this.canRewind) return false;
    const { cells, hearts, ...rest } = this.#history[0];
    this.boards.forEach((board, i) => (board.cells = cells[i]));
    this.lives.hearts = hearts;
    Object.assign(this, rest);
    this.#history = [];
    this.rewinds--;
    this.over = false;
    this.emit('rewind');
    this.emit('lives');
    return true;
  }

  #snapshot() {
    const { score, nextMilestone, energy, spins, spinsEarned, multiplier, boostMoves } = this;
    return {
      cells: this.boards.map((board) => [...board.cells]),
      hearts: [...this.lives.hearts],
      score, nextMilestone, energy, spins, spinsEarned, multiplier, boostMoves,
    };
  }

  #remember(snapshot) {
    this.#history.push(snapshot);
    if (this.#history.length > RULES.rewind.moves) this.#history.shift();
  }

  /** La barra cuenta puntos sin multiplicar: si no, un x4 regalaría tiradas en cadena. */
  #addEnergy(points) {
    this.energy += points;
    let earned = false;
    while (this.energy >= this.energyGoal) {
      this.energy -= this.energyGoal;
      this.spinsEarned++;
      this.spins++;
      earned = true;
    }
    if (earned) this.emit('spins', { earned });
  }

  /** Si ya hay uno activo, se queda el mayor y se suman los movimientos. */
  #boost(multiplier) {
    this.multiplier = Math.max(this.multiplier, multiplier);
    this.boostMoves += this.upgrade('boost');
  }

  /** Ayuda solo al tablero más lleno que tenga alguna pareja. No da puntos. */
  #fuseFullestBoard() {
    const filled = (board) => board.cells.filter(Boolean).length;
    const order = [...this.boards.entries()].sort(([, a], [, b]) => filled(b) - filled(a));
    for (const [index, board] of order) {
      const result = board.fuseClutter(this.upgrade('fuse'));
      if (!result) continue;
      this.emit('fused', { index, ...result, cells: [...board.cells] });
      return true;
    }
    return false;
  }

  #addScore(points) {
    this.score += points;
    if (!this.ranked || this.score <= this.best) return;
    this.best = this.score;
    this.isRecord = true;
    this.emit('best', { best: this.best });
  }

  #checkMilestone() {
    const highest = Math.max(...this.boards.map((board) => board.highest));
    if (highest < this.nextMilestone) return;
    this.nextMilestone = highest * 2;
    this.emit('milestone', { value: highest });
  }

  /** Cada tablero bloqueado cuesta un corazón, aunque caigan varios en el mismo turno. */
  #resolveStuckBoards() {
    for (const [index, board] of this.boards.entries()) {
      if (board.canMove()) continue;
      const alive = this.lives.lose() > 0;
      if (alive) board.reset();
      this.emit('boardLost', { index, freshCells: alive ? [...board.cells] : null });
      this.emit('lives');
      if (!alive) {
        this.over = true;
        this.emit('over');
        return;
      }
    }
  }
}
