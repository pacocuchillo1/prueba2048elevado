import { darken, lighten } from './color.js';

/** Colores de las fichas 2, 4, 8… 512 de Assets/SVG/tiles.svg. */
const ORIGINAL = ['#a9a9ad', '#d8bd86', '#ffb61e', '#ff7f1f', '#ff1f52', '#b01cff', '#3c1cff', '#1fb4ff', '#16d95a'];
/** De 1024 en adelante son especiales y mantienen su color en todos los temas. */
const SPECIAL = ['#9a3dff', '#c9a8e8', '#c18318', '#1fb98a', '#8f4dff', '#8d94b5', '#a8671a'];

/**
 * Temas visuales. `BASE` es Aurora; los demás solo declaran lo que cambian.
 * `tiles` describe las fichas: color de cada una y material con el que se dibujan (tilePainter.js).
 * `ui` pasa a variables CSS para los botones y modales HTML.
 */
const BASE = {
  /** Tickets que cuesta. */
  price: 0,
  font: '"Segoe UI Variable Display", ui-rounded, "SF Pro Rounded", Inter, "Segoe UI", system-ui, Roboto, sans-serif',
  background: ['#1f2136', '#181a2b'],
  /** Decorado estático (scenes.js) y partículas de ambiente (Ambient.js). */
  scene: 'aurora',
  ambient: 'stars',
  festive: false,
  /** En fondos claros las luces aditivas se quemarían. */
  dark: true,
  /** Manchas de luz: [x, y, radio, color], en coordenadas de diseño. */
  lights: [
    [1230, 60, 560, '#8a3fd055'], [1290, 560, 520, '#1fae9a44'],
    [760, 900, 520, '#a03cc84d'], [1880, 260, 460, '#a03cc83d'], [1700, 1000, 520, '#2f6fd033'],
  ],
  panel: ['#3b3d55', '#25273c'],
  panelEdge: '#5b5e7c',
  box: ['#4a4e6a', '#32354e'],
  boxEdge: '#8fb4da',
  boxLabel: '#c9cde2',
  text: '#ffffff',
  frame: ['#2d3048', '#24263b'],
  frameEdge: '#565a7a',
  cell: '#3d4059',
  wheel: ['#4c5068', '#2a2c40'],
  wheelLine: '#d9b877',
  wheelHub: ['#4a4d66', '#23253a'],
  /** Cada premio: [centro, borde, icono]. */
  slices: {
    heart: ['#8c1f44', '#dc4266', '#ff5a6e'],
    double: ['#143f70', '#2a80c4', '#6fd0ff'],
    quad: ['#481f88', '#8a48dc', '#e08bff'],
    fuse: ['#0f5f4a', '#24a476', '#8ff0cc'],
    ticket: ['#8a5c14', '#e4aa3a', '#ffe2a0'],
  },
  energy: ['#ff4f8b', '#a64dff', '#5b7cff', '#5ff08a'],
  energyTrack: '#23253a',
  heart: ['#ff7a70', '#e0192f'],
  heartGlow: '#ff3048',
  heartIdle: '#6a6d88',
  danger: '#ff3d63',
  crystal: ['#fff3c9', '#ffc44d', '#e79a35', '#8fe3e0', '#f2a9d8'],
  tiles: { material: 'crystal', colors: ORIGINAL },
  ui: { ink: '#f2f3fa', paper: '#2c2e45', line: '#5b5e7c', soft: '#41445f', accent: '#ffc44d', onAccent: '#2a1d00' },
};

export const THEMES = {
  aurora: BASE,
  classic: {
    ...BASE,
    price: 1,
    scene: 'paper',
    ambient: 'squares',
    dark: false,
    tiles: { material: 'flat', colors: ORIGINAL },
    background: ['#f3efe8', '#e6e0d5'],
    lights: [],
    panel: ['#cfc5b8', '#bbada0'],
    panelEdge: '#a89a8b',
    box: ['#8f8173', '#7b6e61'],
    boxEdge: '#b5a798',
    boxLabel: '#efe7dc',
    frame: ['#bbada0', '#b0a193'],
    frameEdge: '#9f9081',
    cell: '#cdc1b4',
    wheel: ['#8f8173', '#6f6357'],
    wheelLine: '#f3e3c3',
    wheelHub: ['#8f8173', '#6f6357'],
    energyTrack: '#a89a8b',
    heartIdle: '#8f8173',
    ui: { ink: '#4d443b', paper: '#f6f2ea', line: '#bbada0', soft: '#e2d9cc', accent: '#f2a64a', onAccent: '#3a2200' },
  },
  neon: {
    ...BASE,
    price: 1,
    scene: 'synthwave',
    ambient: 'sparks',
    background: ['#0a0614', '#05030c'],
    lights: [[1280, 1150, 900, '#ff1f9c40'], [1280, -80, 700, '#00d9ff33']],
    panel: ['#150d26', '#0b0717'],
    panelEdge: '#ff2fa8',
    box: ['#1c1233', '#120b22'],
    boxEdge: '#00e5ff',
    boxLabel: '#8fefff',
    frame: ['#120b22', '#0d0819'],
    frameEdge: '#7a35ff',
    cell: '#1e1436',
    wheel: ['#2a1a4a', '#120b22'],
    wheelLine: '#00e5ff',
    wheelHub: ['#2a1a4a', '#120b22'],
    energyTrack: '#120b22',
    energy: ['#ff2fa8', '#a033ff', '#00b7ff', '#00ffc8'],
    tiles: { material: 'neon', colors: ['#8fa8e0', '#00e5ff', '#00ffa8', '#b8ff2e', '#ffe600', '#ff8a00', '#ff2f6e', '#ff2fe0', '#9a4dff'] },
    ui: { ink: '#f3eaff', paper: '#150d26', line: '#7a35ff', soft: '#291a49', accent: '#00e5ff', onAccent: '#00262b' },
  },
  ocean: {
    ...BASE,
    price: 1,
    scene: 'ocean',
    ambient: 'bubbles',
    background: ['#0d4a6b', '#06253f'],
    lights: [[1280, -60, 800, '#5ff0ff4d'], [800, 1000, 560, '#1fd0a833'], [1850, 900, 520, '#2f7fff40']],
    panel: ['#12577a', '#093553'],
    panelEdge: '#4fb6d4',
    box: ['#1d6f93', '#114d6e'],
    boxEdge: '#8fe9ff',
    boxLabel: '#c4f2ff',
    frame: ['#0d4564', '#09334e'],
    frameEdge: '#3f9cbd',
    cell: '#16597a',
    wheel: ['#2a7fa3', '#0d3f5c'],
    wheelHub: ['#2a7fa3', '#0d3f5c'],
    energyTrack: '#093553',
    energy: ['#2f6bff', '#1fa8ff', '#1fe0d0', '#c8ffe0'],
    heartIdle: '#4f8fab',
    tiles: { material: 'water', colors: ['#7fa9ba', '#35b9a6', '#1290a6', '#1c8fe0', '#2257d8', '#5a3fd0', '#ff7f5c', '#f2416b', '#f0b429'] },
    ui: { ink: '#eafaff', paper: '#0d4564', line: '#4fb6d4', soft: '#1b6284', accent: '#5ff0d8', onAccent: '#00332c' },
  },
  candy: {
    ...BASE,
    price: 1,
    scene: 'candy',
    ambient: 'sprinkles',
    dark: false,
    background: ['#ffe9f3', '#e6e4ff'],
    lights: [[1200, 80, 600, '#ffffff99'], [1800, 900, 600, '#b8f0ff80'], [760, 980, 500, '#ffd6a880']],
    panel: ['#ffc9df', '#e3b6f2'],
    panelEdge: '#ffffff',
    box: ['#d877b4', '#b565c9'],
    boxEdge: '#ffffff',
    boxLabel: '#fff0f8',
    frame: ['#d9a0d8', '#c08fdc'],
    frameEdge: '#ffffff',
    cell: '#ecc9ee',
    wheel: ['#f7a6cf', '#b565c9'],
    wheelLine: '#ffffff',
    wheelHub: ['#e58fc6', '#a45abf'],
    energyTrack: '#cda0de',
    energy: ['#ff6fae', '#ffb36b', '#ffe066', '#7fe8b0'],
    heartIdle: '#a96bb8',
    tiles: { material: 'candy', colors: ['#ff8ac2', '#ff9e5e', '#f7c52b', '#78cf52', '#2fc4ad', '#459ff5', '#8f6bf5', '#d64df0', '#f53d74'] },
    ui: { ink: '#5a2a63', paper: '#fff4fa', line: '#e29ad0', soft: '#f8dcee', accent: '#ff8fc0', onAccent: '#45102a' },
  },
  christmas: {
    ...BASE,
    price: 1,
    scene: 'christmas',
    ambient: 'snow',
    /** Nieve sobre los bordes y gorro para el cristal. */
    festive: true,
    background: ['#0b1d42', '#2f6494'],
    lights: [[760, 300, 620, '#2f6fd040'], [1850, 420, 560, '#2fae9a33']],
    panel: ['#1d6148', '#0c3829'],
    panelEdge: '#e8c36a',
    box: ['#b3283c', '#7c1428'],
    boxEdge: '#ffd98a',
    boxLabel: '#ffe3d6',
    frame: ['#1c3f68', '#142e50'],
    frameEdge: '#8fbfe2',
    cell: '#2a527d',
    wheel: ['#b3283c', '#6d1023'],
    wheelLine: '#f2cb6c',
    wheelHub: ['#b3283c', '#7c1428'],
    energyTrack: '#123050',
    energy: ['#1fae62', '#9be04a', '#ffd24a', '#ff4a4a'],
    heartIdle: '#4d8a72',
    tiles: { material: 'gift', colors: ['#7f9db5', '#3f9e6a', '#e0a526', '#d8432f', '#b81f45', '#2f7fd0', '#7a45c9', '#12805a', '#e0559a'] },
    ui: { ink: '#fff6e8', paper: '#14503a', line: '#e8c36a', soft: '#1f6b4f', accent: '#ffcf5c', onAccent: '#3a1a00' },
  },
};

/** Tema activo. Se modifica en el sitio para que todo el render lea siempre el actual. */
export const theme = { ...BASE };

export function applyTheme(id) {
  Object.assign(theme, THEMES[id]);
  const { style } = document.documentElement;
  for (const [name, value] of Object.entries(theme.ui)) style.setProperty(`--${name}`, value);
  style.setProperty('--backdrop', theme.background[1]);
  style.setProperty('--trim', theme.wheelLine);
  style.setProperty('--font', theme.font);
}

/** Colores de la ficha número `index` (0 = 2): puro, claro y sombra. */
export function tileColors({ tiles }, index) {
  const { colors } = tiles;
  const main = colors[index] ?? SPECIAL[(index - colors.length) % SPECIAL.length];
  return { main, light: lighten(main, 0.42), shade: darken(main, 0.62) };
}
