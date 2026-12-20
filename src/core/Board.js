import { RULES } from '../config.js';

const N = RULES.size;

/** Para cada dirección, las 4 líneas de índices empezando por la pared de destino. */
const LINES = Object.fromEntries(
  Object.entries({
    left: (line, i) => line * N + i,
    right: (line, i) => line * N + (N - 1 - i),
    up: (line, i) => i * N + line,
    down: (line, i) => (N - 1 - i) * N + line,
  }).map(([dir, index]) => [
    dir,
    Array.from({ length: N }, (_, line) => Array.from({ length: N }, (_, i) => index(line, i))),
  ]),
);

const neighbours = (index) => [
  ...(index % N > 0 ? [index - 1] : []),
  ...(index % N < N - 1 ? [index + 1] : []),
  ...(index >= N ? [index - N] : []),
  ...(index < N * (N - 1) ? [index + N] : []),
];

/** Un tablero 4x4. `cells` es una lista plana de 16 valores (0 = vacía). */
export class Board {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.cells = new Array(N * N).fill(0);
  }

  reset() {
    this.cells = new Array(N * N).fill(0);
    for (let i = 0; i < RULES.startTiles; i++) this.spawn();
  }

  /** Añade un 2 (o un 4) en una celda libre. Devuelve su índice, o -1 si no cabe. */
  spawn() {
    const free = this.cells.flatMap((value, index) => (value ? [] : [index]));
    if (!free.length) return -1;
    const index = free[Math.floor(this.rng() * free.length)];
    this.cells[index] = this.rng() < RULES.fourChance ? 4 : 2;
    return index;
  }

  /**
   * Desplaza y fusiona. Devuelve null si nada se mueve; si no,
   * { gained, slides: [{ value, from, to }], merges: [índice] }.
   */
  move(dir) {
    const next = new Array(N * N).fill(0);
    const slides = [];
    const merges = [];
    let gained = 0;

    for (const line of LINES[dir]) {
      let slot = 0;
      let canMerge = false;
      for (const from of line) {
        const value = this.cells[from];
        if (!value) continue;
        if (canMerge && next[line[slot - 1]] === value) {
          const to = line[slot - 1];
          next[to] = value * 2;
          gained += value * 2;
          merges.push(to);
          slides.push({ value, from, to });
          canMerge = false; // una ficha fusionada no vuelve a fusionarse en el mismo turno
        } else {
          const to = line[slot++];
          next[to] = value;
          slides.push({ value, from, to });
          canMerge = true;
        }
      }
    }

    if (slides.every(({ from, to }) => from === to)) return null;
    this.cells = next;
    return { gained, slides, merges };
  }

  /**
   * Junta hasta `maxPairs` parejas de fichas iguales, estén donde estén: primero las más
   * pequeñas y, entre ellas, las aisladas. Nunca toca la ficha más alta del tablero.
   * Devuelve null si no hay parejas; si no, { slides, merges } como `move`.
   */
  fuseClutter(maxPairs) {
    const { cells, highest } = this;
    const touches = (index, value) => neighbours(index).some((other) => cells[other] === value);
    const next = [...cells];
    const moved = new Map();
    const values = [...new Set(cells)].filter((v) => v && v < highest).sort((a, b) => a - b);

    for (const value of values) {
      const spots = cells
        .flatMap((cell, index) => (cell === value ? [index] : []))
        .sort((a, b) => touches(a, value) - touches(b, value));
      while (spots.length > 1 && moved.size < maxPairs) {
        const pair = spots.splice(0, 2);
        // La ficha resultante se queda donde pueda volver a fusionarse.
        if (touches(pair[0], value * 2)) pair.reverse();
        const [from, to] = pair;
        next[from] = 0;
        next[to] = value * 2;
        moved.set(from, to);
      }
    }
    if (!moved.size) return null;

    const slides = cells
      .flatMap((value, from) => (value ? [{ value, from, to: moved.get(from) ?? from }] : []))
      .sort((a, b) => moved.has(a.from) - moved.has(b.from)); // las que viajan, por encima
    this.cells = next;
    return { slides, merges: [...moved.values()] };
  }

  canMove() {
    return this.cells.some((value, i) => {
      if (!value) return true;
      const hasRight = i % N < N - 1;
      const hasBelow = i < N * (N - 1);
      return (hasRight && this.cells[i + 1] === value) || (hasBelow && this.cells[i + N] === value);
    });
  }

  get highest() {
    return Math.max(...this.cells);
  }
}
