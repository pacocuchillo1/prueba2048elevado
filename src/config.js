/** Todas las medidas están en el espacio de diseño de 1920x1080. */
export const DESIGN = { width: 1920, height: 1080 };

export const RULES = {
  size: 4,
  boards: 4,
  startTiles: 2,
  fourChance: 0.1,
  /** Estado inicial de los corazones, de izquierda a derecha. */
  hearts: ['active', 'locked'],
  /** Con los dos llenos, la ruleta aún puede dar uno extra. */
  maxHearts: 3,
  /** Desde esta ficha, cada nuevo récord de la partida lanza `happytime`. */
  celebrateFrom: 2048,
  /** Puntos que llenan la barra: cada tirada cuesta un poco más que la anterior. */
  energy: { first: 500, step: 250, max: 3000 },
  /** Al morir se puede volver `moves` atrás viendo un anuncio, `uses` veces por partida. */
  rewind: { moves: 5, uses: 1, offerSeconds: 5 },
};

/**
 * Mejoras permanentes de la tienda. `costs` son los tickets de cada nivel; el efecto vale
 * `base` sin comprar nada y sube `step` por nivel.
 */
export const UPGRADES = {
  /** % menos de puntos para llenar la barra. */
  energy: { costs: [1, 1, 2], base: 0, step: 8, icon: 'energy' },
  /** Movimientos que dura cada multiplicador. */
  boost: { costs: [1, 1, 2], base: 20, step: 5, icon: 'hourglass' },
  /** Parejas que junta como mucho el premio de fusión, en un solo tablero. */
  fuse: { costs: [1, 1, 2], base: 4, step: 1, icon: 'fuse' },
  /** Tiradas con las que empieza cada partida. */
  start: { costs: [2], base: 0, step: 1, icon: 'wheel' },
};

export const upgradeValue = (id, level) => UPGRADES[id].base + UPGRADES[id].step * level;

export const LAYOUT = {
  panelWidth: 640,
  board: { size: 491, border: 11, radius: 28, tileInset: 4 },
  /** Esquina superior izquierda de cada tablero. */
  boards: [
    { x: 773, y: 37 },
    { x: 1296, y: 37 },
    { x: 773, y: 552 },
    { x: 1296, y: 552 },
  ],
  crystal: { x: 1280, y: 540, reach: 112 },
  scoreBox: { x: 45, y: 72, w: 252, h: 117 },
  bestBox: { x: 343, y: 72, w: 252, h: 117 },
  wheel: { x: 320, y: 520, r: 268 },
  hearts: { x: 320, y: 954, gap: 130, size: 124 },
  /** `badge`: medalla de la ruleta que corona la barra. `base`: gota de cristal de abajo. */
  energyBar: { x: 1829, y: 112, w: 44, h: 890, badge: { y: 84, r: 46 }, base: { y: 1006, r: 36 } },
};

/** Duraciones en milisegundos. */
export const TIMING = { slide: 100, pop: 190, lost: 1150, fuse: 420, spin: 4200 };

/**
 * Segmentos de la ruleta en sentido horario desde arriba, todos con la misma probabilidad:
 * 4 corazones, 3 x2, 2 x4, 3 de fusión y 1 ticket.
 */
export const WHEEL_PRIZES = [
  'heart', 'double', 'ticket', 'quad', 'fuse', 'heart', 'double',
  'heart', 'fuse', 'heart', 'quad', 'fuse', 'double',
];

/** Tema que regala la tienda la primera vez que se entra. */
export const GIFT_THEME = 'christmas';

/**
 * Misiones del cristal. Los plazos son en movimientos. Cada tipo tiene tres dificultades:
 * una más por misión cumplida en la partida. Los premios rotan en ese orden.
 */
export const MISSIONS = {
  firstAfter: 30,
  restMoves: 60,
  rewards: ['energy', 'spin', 'ticket'],
  /** Parte de la barra que llena el premio `energy`. */
  energyShare: 0.5,
  kinds: {
    /** Fusionar `goal` parejas. */
    merge: [{ goal: 35 }, { goal: 65 }, { goal: 110 }],
    /** Crear `goal` fichas de `value`. */
    make: [{ goal: 3, value: 32 }, { goal: 3, value: 64 }, { goal: 4, value: 64 }],
    /** Crear una ficha de `value` en un tablero concreto. */
    board: [{ goal: 1, value: 32 }, { goal: 1, value: 64 }, { goal: 1, value: 64 }],
    /** Fusionar `goal` parejas en un solo movimiento. */
    combo: [{ goal: 5 }, { goal: 6 }, { goal: 7 }],
    /** Sumar `goal` puntos. */
    score: [{ goal: 400 }, { goal: 900 }, { goal: 1500 }],
  },
};

/**
 * Las rutas distinguen mayúsculas en la mayoría de servidores web:
 * deben coincidir exactamente con las carpetas reales.
 */
export const ASSETS = {
  /** Interior de las fichas 1024, 2048 y 4096, extraído de Assets/SVG/tiles.svg. */
  textures: {
    galaxy: 'Assets/Images/textures/galaxy.png',
    holo: 'Assets/Images/textures/holo.png',
    gold: 'Assets/Images/textures/gold.png',
  },
  /** Símbolos de la ruleta y el panel (Assets/SVG/icons). */
  icons: { path: 'Assets/SVG/icons/', names: ['heart', 'heart-plus', 'x2', 'x4', 'fuse', 'ticket', 'wheel'] },
};
