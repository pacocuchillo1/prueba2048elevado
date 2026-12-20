import { SHOWCASE } from '../src/core/showcase.js';
import { MISSIONS, WHEEL_PRIZES } from '../src/config.js';
import { Board } from '../src/core/Board.js';
import { Game } from '../src/core/Game.js';
import { Missions } from '../src/core/Missions.js';
import { PauseController } from '../src/core/PauseController.js';
import { InputController } from '../src/input/InputController.js';

const lines = [];
let failed = 0;

function test(name, fn) {
  try {
    fn();
    lines.push(`OK     ${name}`);
  } catch (error) {
    failed++;
    lines.push(`FALLO  ${name}\n       ${error.message}`);
  }
}
function equal(actual, expected) {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== b) throw new Error(`esperado ${b}, obtenido ${a}`);
}

/** Generador determinista (mulberry32). */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const E = [0, 0, 0, 0];
const row = (cells) => [...cells, ...E, ...E, ...E];
const moved = (cells, dir) => {
  const board = new Board();
  board.cells = cells;
  const result = board.move(dir);
  return { result, cells: board.cells };
};
/** Al mover a la izquierda solo queda un hueco; un 2 ahí lo deja bloqueado. */
const ALMOST_STUCK = [0, 8, 16, 32, 64, 128, 256, 512, 8, 16, 32, 64, 128, 256, 512, 1024];
const gameWithStuck = (...indexes) => {
  const game = new Game({ rng: () => 0.5 }); // 0.5 => siempre sale un 2
  game.start();
  game.boards.forEach((board) => (board.cells = row([0, 2, 0, 0])));
  indexes.forEach((i) => (game.boards[i].cells = [...ALMOST_STUCK]));
  return game;
};

test('2 2 2 2 se fusiona en 4 4, sin encadenar', () => {
  const { result, cells } = moved(row([2, 2, 2, 2]), 'left');
  equal(cells.slice(0, 4), [4, 4, 0, 0]);
  equal(result.gained, 8);
});
test('2 2 4 da 4 4: una ficha fusionada no repite', () => {
  equal(moved(row([2, 2, 4, 0]), 'left').cells.slice(0, 4), [4, 4, 0, 0]);
});
test('La fusión da prioridad a la pared de destino', () => {
  equal(moved(row([2, 2, 2, 0]), 'right').cells.slice(0, 4), [0, 0, 2, 4]);
});
test('Arriba y abajo recorren columnas', () => {
  const column = [2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0];
  equal(moved(column, 'up').cells.filter((_, i) => i % 4 === 0), [4, 4, 0, 0]);
  equal(moved(column, 'down').cells.filter((_, i) => i % 4 === 0), [0, 0, 4, 4]);
});
test('Un movimiento que no cambia nada devuelve null', () => {
  equal(moved(row([2, 4, 0, 0]), 'left').result, null);
});
test('canMove distingue lleno bloqueado de lleno con fusión', () => {
  const board = new Board();
  board.cells = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
  equal(board.canMove(), false);
  board.cells[15] = 4;
  equal(board.canMove(), true);
  // El final de una fila y el inicio de la siguiente no son vecinos.
  board.cells = [2, 4, 8, 16, 16, 8, 4, 2, 2, 4, 8, 16, 16, 8, 4, 2];
  board.cells[7] = 32;
  board.cells[8] = 32;
  equal(board.canMove(), false);
});
test('Un movimiento afecta a los 4 tableros y suma todo el score', () => {
  const game = new Game({ rng: seeded(1) });
  game.start();
  game.boards.forEach((board) => (board.cells = row([2, 2, 0, 0])));
  game.move('left');
  equal(game.score, 16);
  equal(game.best, 16);
  equal(game.boards.map((board) => board.cells.filter(Boolean).length), [2, 2, 2, 2]);
});
test('Los tableros que no cambian no generan ficha', () => {
  const game = new Game({ rng: seeded(1) });
  game.start();
  game.boards.forEach((board) => (board.cells = row([2, 0, 0, 0])));
  game.boards[2].cells = row([0, 2, 0, 0]);
  game.move('left');
  equal(game.boards.map((board) => board.cells.filter(Boolean).length), [1, 1, 2, 1]);
  equal(game.move('left') && game.boards[0].cells.filter(Boolean).length > 1, false);
});
test('Con 2 corazones: pierde uno y solo ese tablero se reinicia con 2 fichas', () => {
  const game = gameWithStuck(1);
  game.unlockHeart();
  let lost = null;
  game.on('boardLost', (event) => (lost = event));
  game.move('left');
  equal(lost.index, 1);
  equal(game.lives.hearts, ['active', 'empty']);
  equal(game.over, false);
  equal(game.boards[1].cells.filter(Boolean).length, 2);
  equal(game.boards[0].cells[0], 2);
});
test('Sin corazones de reserva: Game Over y no admite más movimientos', () => {
  const game = gameWithStuck(1);
  game.move('left');
  equal(game.lives.hearts, ['empty', 'locked']);
  equal(game.over, true);
  equal(game.move('right'), false);
  equal(game.unlockHeart(), false);
});
test('Dos tableros bloqueados a la vez cuestan dos corazones', () => {
  const game = gameWithStuck(0, 3);
  game.unlockHeart();
  game.move('left');
  equal(game.over, true);
  equal(game.lives.active, 0);
});
test('Reiniciar restaura vidas y score pero conserva el récord', () => {
  const game = gameWithStuck(1);
  game.boards[0].cells = row([2, 2, 0, 0]);
  game.move('left');
  game.start();
  equal([game.score, game.best, game.over, game.lives.hearts], [0, 4, false, ['active', 'locked']]);
});
test('La barra llena da una tirada y guarda el sobrante', () => {
  const game = new Game({ rng: () => 0.5 });
  game.start();
  game.boards.forEach((board) => (board.cells = row([256, 256, 0, 0])));
  game.boards[1].cells = row([2, 2, 0, 0]);
  game.boards[2].cells = row([2, 2, 0, 0]);
  game.boards[3].cells = row([2, 2, 0, 0]);
  game.move('left'); // 512 + 12 = 524
  equal([game.spins, game.energy, game.energyGoal], [1, 24, 750]);
});
test('La ruleta tiene 4 corazones, 3 x2, 2 x4, 3 fusiones y 1 ticket, sin iguales seguidos', () => {
  const count = (prize) => WHEEL_PRIZES.filter((other) => other === prize).length;
  equal(['heart', 'double', 'quad', 'fuse', 'ticket'].map(count), [4, 3, 2, 3, 1]);
  equal(WHEEL_PRIZES.some((prize, i) => prize === WHEEL_PRIZES.at(i - 1)), false);
});
/** Partida con una tirada ya hecha que ha caído en `prize`. */
const gameWithPrize = (prize) => {
  const game = new Game({ rng: () => 0.5 });
  game.start();
  game.pendingPrize = prize;
  return game;
};
test('Sin tiradas no se puede girar, y no se gira dos veces a la vez', () => {
  const game = new Game({ rng: () => 0.5 });
  game.start();
  equal(game.spin(), null);
  game.spins = 2;
  equal(game.spin(), 6);
  equal(game.spin(), null);
  game.claimPrize();
  equal([game.spinning, game.spins], [false, 1]);
});
test('x4 multiplica los puntos pero no la barra, y caduca', () => {
  const game = gameWithPrize('quad');
  game.claimPrize();
  game.boards.forEach((board) => (board.cells = row([2, 2, 0, 0])));
  game.move('left');
  equal([game.score, game.energy, game.boostMoves], [64, 16, 19]);
  game.boostMoves = 1;
  game.boards.forEach((board) => (board.cells = row([0, 2, 0, 0])));
  game.move('left');
  equal([game.multiplier, game.boostMoves], [1, 0]);
});
test('El corazón abre el bloqueado, luego añade uno extra y después es un x2', () => {
  const game = gameWithPrize('heart');
  for (const expected of [[2, 1], [3, 1], [3, 2]]) {
    game.pendingPrize = 'heart';
    game.claimPrize();
    equal([game.lives.active, game.multiplier], expected);
  }
  game.lives.lose();
  equal(game.lives.hearts, ['active', 'active']);
});
test('La fusión junta 4 parejas pequeñas del tablero más lleno y respeta la mayor', () => {
  const game = gameWithPrize('fuse');
  const crowded = [2, 4, 2, 4, 8, 16, 8, 16, 2, 64, 2, 64, 0, 0, 0, 0];
  game.boards[2].cells = [...crowded];
  let fused = null;
  game.on('fused', (event) => (fused = event));
  game.claimPrize();
  const total = (cells) => cells.reduce((sum, cell) => sum + cell, 0);
  equal([fused.index, fused.merges.length, game.score], [2, 4, 0]);
  equal(fused.cells.filter(Boolean).length, 8);
  equal(total(fused.cells), total(crowded));
  equal(fused.cells.filter((cell) => cell === 64).length, 2);
});
test('Las mejoras cambian barra, multiplicador, fusión y tiradas iniciales', () => {
  const levels = { energy: 3, boost: 2, fuse: 1, start: 1 };
  const game = new Game({ rng: () => 0.5, levelOf: (id) => levels[id] });
  game.start();
  equal([game.spins, game.energyGoal], [1, 380]);
  game.pendingPrize = 'double';
  game.claimPrize();
  equal(game.boostMoves, 30);
  let fused = null;
  game.on('fused', (event) => (fused = event));
  game.boards[2].cells = [2, 4, 2, 4, 8, 16, 8, 16, 2, 64, 2, 64, 32, 32, 0, 0];
  game.pendingPrize = 'fuse';
  game.claimPrize();
  equal(fused.merges.length, 5);
});
test('La barra nunca pasa de llena aunque baje la meta a mitad de partida', () => {
  const levels = { energy: 0 };
  const game = new Game({ levelOf: (id) => levels[id] ?? 0 });
  game.start();
  game.energy = 490;
  levels.energy = 3;
  equal(game.energyRatio, 1);
});
test('200 partidas aleatorias mantienen los invariantes', () => {
  const dirs = ['left', 'up', 'right', 'down'];
  for (let seed = 0; seed < 200; seed++) {
    const rng = seeded(seed);
    const game = new Game({ rng });
    game.start();
    if (seed % 2) game.unlockHeart();
    let turns = 0;
    while (!game.over && turns++ < 20000) {
      game.move(dirs[Math.floor(rng() * 4)]);
      if (game.spin() !== null) game.claimPrize();
      if (!game.over && !game.boards.every((board) => board.canMove())) {
        throw new Error(`semilla ${seed}: queda un tablero bloqueado sin resolver`);
      }
    }
    if (!game.over) throw new Error(`semilla ${seed}: la partida no termina`);
  }
});
test('La partida de muestra enseña todas las fichas y no toca el récord', () => {
  const game = new Game({ best: 50 });
  game.startWith(SHOWCASE);
  const seen = new Set(SHOWCASE.flat());
  for (let value = 2; value <= 65536; value *= 2) if (!seen.has(value)) throw new Error(`falta ${value}`);
  game.move('left');
  if (game.score <= 50 || game.over) throw new Error('debería haber fusiones y seguir viva');
  equal(game.best, 50);
  game.start();
  equal(game.ranked, true);
});
/** Hace perder la partida con un tablero lleno al que solo le queda un movimiento. */
function loseNext(game) {
  game.lives.hearts = ['active', 'locked'];
  game.boards[0].cells = [0, 8, 4, 16, 16, 8, 4, 8, 32, 64, 128, 256, 512, 1024, 2048, 4096];
  game.rng = game.boards[0].rng = () => 0.5;
  game.move('left');
}
test('Tras perder se vuelve 5 movimientos atrás, una sola vez por partida', () => {
  const game = new Game({ rng: seeded(3) });
  game.start();
  const states = [];
  while (states.length < 8) {
    states.push({ cells: game.boards.map((board) => [...board.cells]), score: game.score, energy: game.energy });
    if (!['left', 'down', 'right', 'up'].some((dir) => game.move(dir))) throw new Error('atascado');
  }
  equal(game.canRewind, false);
  loseNext(game);
  equal(game.over, true);
  equal(game.rewind(), true);
  // El movimiento que pierde es uno de los 5: se vuelve al principio del quinto por el final.
  const expected = states[states.length - 4];
  equal([game.over, game.score, game.energy], [false, expected.score, expected.energy]);
  equal(game.boards.map((board) => board.cells), expected.cells);
  equal(game.lives.active, 1);
  loseNext(game);
  equal([game.over, game.rewind()], [true, false]);
  game.start();
  equal(game.rewinds, 1);
});
test('Volver atrás no quita un corazón ya pagado', () => {
  const game = new Game({ rng: seeded(4) });
  game.start();
  game.move('left');
  game.move('down');
  game.unlockHeart();
  loseNext(game);
  game.rewind();
  equal(game.lives.hearts, ['active', 'active']);
});
/** Partida con una misión del cristal ya aceptada. */
const gameWithMission = (mission) => {
  const game = new Game({ rng: () => 0.5 });
  game.start();
  game.missions.current = { progress: 0, reward: 'spin', board: 0, ...mission, state: 'offer' };
  game.missions.accept();
  return game;
};
const pairsEverywhere = (game) => game.boards.forEach((board) => (board.cells = row([2, 2, 0, 0])));
test('El cristal propone una misión tras unos movimientos y, si se cambia, es de otro tipo', () => {
  const missions = new Missions(seeded(5));
  const still = [null, null, null, null];
  const states = Array.from({ length: MISSIONS.firstAfter }, () => missions.track(still, 0));
  equal(states.filter(Boolean), ['offer']);
  equal(states.at(-1), 'offer');
  const { kind } = missions.current;
  equal(missions.propose().kind === kind, false);
});
test('Cada tipo de misión cuenta lo suyo', () => {
  const progress = (mission) => {
    const game = gameWithMission(mission);
    pairsEverywhere(game);
    game.move('left');
    return game.missions.current.progress;
  };
  equal(progress({ kind: 'merge', goal: 20 }), 4);
  equal(progress({ kind: 'make', goal: 9, value: 4 }), 4);
  equal(progress({ kind: 'make', goal: 9, value: 8 }), 0);
  equal(progress({ kind: 'board', goal: 1, value: 4, board: 2 }), 1);
  equal(progress({ kind: 'combo', goal: 4 }), 4);
  equal(progress({ kind: 'combo', goal: 5 }), 0);
  equal(progress({ kind: 'score', goal: 300 }), 16);
});
test('La misión cumplida se cobra una sola vez y el cristal descansa', () => {
  const game = gameWithMission({ kind: 'merge', goal: 4 });
  equal(game.missions.claim(), null);
  pairsEverywhere(game);
  game.move('left');
  equal(game.missions.current.state, 'done');
  game.claimMission();
  game.claimMission();
  equal([game.spins, game.missions.current], [1, null]);
});
test('El premio de media barra se conserva al volver atrás', () => {
  const game = gameWithMission({ kind: 'merge', goal: 4, reward: 'energy' });
  pairsEverywhere(game);
  game.move('left');
  game.claimMission();
  equal(game.energy, 16 + 250);
  loseNext(game);
  game.rewind();
  equal(game.energy, 250);
});
test('Volver atrás no devuelve la tirada que ya dio un ticket', () => {
  const game = gameWithStuck();
  game.spins = 1;
  game.move('left');
  game.spins = 0;
  game.pendingPrize = 'ticket';
  game.claimPrize();
  loseNext(game);
  game.rewind();
  equal(game.spins, 0);
});
test('Un swipe mueve una vez, y si se soltó fuera de la ventana no mueve al volver', () => {
  const surface = document.createElement('div');
  const moves = [];
  new InputController([surface], { onMove: (dir) => moves.push(dir), isEnabled: () => true });
  const fire = (target, type, clientX, buttons) =>
    target.dispatchEvent(new PointerEvent(type, { pointerId: 1, button: 0, buttons, clientX, clientY: 0 }));
  fire(surface, 'pointerdown', 0, 1);
  fire(window, 'pointermove', 40, 1);
  fire(window, 'pointermove', 90, 1);
  fire(surface, 'pointerdown', 0, 1);
  fire(window, 'pointermove', -60, 0);
  fire(surface, 'pointerdown', 0, 1);
  fire(window, 'pointermove', -60, 1);
  equal(moves, ['right', 'left']);
});
test('La pausa exige que desaparezcan todos los motivos', () => {
  const pause = new PauseController();
  pause.set('ad', true);
  pause.set('modal', true);
  pause.set('modal', false);
  equal(pause.running, false);
  pause.set('ad', false);
  equal(pause.running, true);
});

const summary = failed ? `${failed} FALLOS` : `TODO OK (${lines.length} pruebas)`;
document.getElementById('out').textContent = `${summary}\n\n${lines.join('\n')}`;
