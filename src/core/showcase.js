import { RULES } from '../config.js';

const SIZE = RULES.size ** 2;
const fill = (values) => [...values, ...new Array(SIZE - values.length).fill(0)];
const powers = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => 2 ** (from + i));
const pairs = (values) => values.flatMap((value) => [value, value]);

/**
 * Tableros para ver todas las fichas de un vistazo: arriba, de 2 a 256 y de 512 a 65536;
 * abajo, parejas listas para fusionar, hasta la más alta posible (131072).
 */
export const SHOWCASE = [
  fill(powers(1, 8)),
  fill(powers(9, 16)),
  fill(pairs(powers(1, 6))),
  fill(pairs([256, 512, 1024, 2048, 4096, 65536])),
];
