import { MISSIONS, RULES } from '../config.js';

const KINDS = Object.keys(MISSIONS.kinds);

/** Cuánto avanza cada tipo con un movimiento. `merges` es [{ board, value }]. */
const STEPS = {
  merge: (mission, merges) => merges.length,
  make: ({ value }, merges) => merges.filter((merge) => merge.value === value).length,
  board: ({ value, board }, merges) => merges.filter((merge) => merge.board === board && merge.value === value).length,
  combo: ({ goal }, merges) => (merges.length >= goal ? goal : 0),
  score: (mission, merges, gained) => gained,
};

/**
 * Encargos del cristal, de uno en uno. El actual es null mientras descansa, o
 * { kind, goal, value, board, progress, reward, state } con estado 'offer', 'active' o 'done'.
 */
export class Missions {
  #rng;
  #rest;
  #completed;
  #lastKind;

  constructor(rng) {
    this.#rng = rng;
    this.reset();
  }

  reset() {
    this.current = null;
    this.#rest = MISSIONS.firstAfter;
    this.#completed = 0;
    this.#lastKind = null;
  }

  /** Propone, y devuelve, una misión de un tipo distinto al de la anterior. */
  propose() {
    const options = KINDS.filter((kind) => kind !== this.#lastKind);
    const kind = options[Math.floor(this.#rng() * options.length)];
    const levels = MISSIONS.kinds[kind];
    this.#lastKind = kind;
    this.current = {
      kind,
      ...levels[Math.min(this.#completed, levels.length - 1)],
      board: Math.floor(this.#rng() * RULES.boards),
      progress: 0,
      reward: MISSIONS.rewards[this.#completed % MISSIONS.rewards.length],
      state: 'offer',
    };
    return this.current;
  }

  accept() {
    if (this.current?.state === 'offer') this.current.state = 'active';
  }

  /** Anota un movimiento. Devuelve el nuevo estado si ha cambiado. */
  track(results, gained) {
    const mission = this.current;
    if (!mission) {
      if (--this.#rest > 0) return null;
      return this.propose().state;
    }
    if (mission.state !== 'active') return null;
    const merges = results.flatMap((result, board) =>
      (result?.merges ?? []).map((index) => ({ board, value: result.cells[index] })));
    mission.progress = Math.min(mission.goal, mission.progress + STEPS[mission.kind](mission, merges, gained));
    if (mission.progress < mission.goal) return null;
    mission.state = 'done';
    return mission.state;
  }

  /** Cierra la misión cumplida y devuelve su premio, o null si no hay nada que cobrar. */
  claim() {
    if (this.current?.state !== 'done') return null;
    const { reward } = this.current;
    this.current = null;
    this.#completed++;
    this.#rest = MISSIONS.restMoves;
    return reward;
  }
}
