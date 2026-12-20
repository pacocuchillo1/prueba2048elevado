import { AudioManager } from './audio/AudioManager.js';
import { UPGRADES } from './config.js';
import { Game } from './core/Game.js';
import { PauseController } from './core/PauseController.js';
import { SHOWCASE } from './core/showcase.js';
import { InputController } from './input/InputController.js';
import { crazygames } from './platform/crazygamesSdk.js';
import { profile } from './platform/profile.js';
import { storage } from './platform/storage.js';
import { Renderer } from './render/Renderer.js';
import { applyTheme } from './render/theme.js';
import { Ui } from './ui/Ui.js';

const MAX_FRAME_MS = 50;

applyTheme(profile.theme);

/** Niveles de mejora en uso. Se releen en refreshUi: la barra los consulta en cada fotograma. */
let upgradeLevels = readUpgradeLevels();

const canvas = document.getElementById('game');
const game = new Game({ best: storage.get('bestScore', 0), levelOf: (id) => upgradeLevels[id] });
const pause = new PauseController();
const audio = new AudioManager();
audio.setTheme(profile.theme);
const renderer = new Renderer(canvas, document.getElementById('stage'), game);
const ui = new Ui({
  audio,
  pause,
  profile,
  tiles: renderer.tiles,
  onRestart: restart,
  onRewind: rewind,
  onUnlockHeart: unlockHeart,
  onSpin: spin,
  onBuyTheme: buyTheme,
  onUseTheme: useTheme,
  onBuyUpgrade: buyUpgrade,
  onTicketAd: earnTicket,
  onOpenGift: openGift,
  onCrystal: touchCrystal,
  onAcceptMission: () => game.missions.accept(),
  onChangeMission: () => game.missions.propose(),
  onLanguage: () => renderer.draw(),
});

let adPending = false;
let overShown = false;

const canPlay = () => pause.running && !game.over && !game.spinning && !renderer.isBlocking;

pause.set('loading', true);

// --- Partida ---
game.on('start', refreshUi);
game.on('best', ({ best }) => storage.set('bestScore', Math.max(best, storage.get('bestScore', 0))));
game.on('move', ({ gained }) => {
  if (gained) audio.merge(gained);
});
game.on('boardLost', () => audio.lost());
game.on('milestone', () => crazygames.happytime());
game.on('lives', refreshUi);
game.on('spins', ({ earned }) => {
  if (earned) {
    audio.spinReady();
    ui.toast('spinReady');
  }
  refreshUi();
});
game.on('prize', ({ prize }) => {
  if (prize === 'ticket') profile.addTickets(1);
  audio.prize();
  ui.toast(`prize_${prize}`, { moves: game.upgrade('boost') });
  refreshUi();
});
game.on('mission', ({ state, reward }) => {
  if (reward === 'ticket') profile.addTickets(1);
  if (state === 'done') audio.unlock();
  if (state === 'claimed') audio.prize();
  ui.toast(`mission_${reward ?? state}`);
  refreshUi();
});
game.on('over', () => {
  pause.set('over', true);
  refreshUi();
});

const input = new InputController([canvas, document.getElementById('btn-crystal')], { onMove: (dir) => game.move(dir), isEnabled: canPlay });

// Ctrl + , enseña todas las fichas. Solo en local: en el portal serviría para hacer trampas.
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.addEventListener('keydown', (event) => {
    if (event.key !== ',' || !(event.ctrlKey || event.metaKey) || !canPlay()) return;
    event.preventDefault();
    game.startWith(SHOWCASE);
  });
}

async function restart({ afterGameOver }) {
  if (afterGameOver) {
    pause.set('restarting', true);
    await crazygames.requestAd('midgame');
  }
  overShown = false;
  game.start();
  pause.set('over', false);
  pause.set('restarting', false);
}

/** Segunda oportunidad: un anuncio a cambio de volver unos movimientos atrás. */
async function rewind() {
  if (!(await watchRewarded()) || !game.rewind()) return false;
  overShown = false;
  audio.unlock();
  pause.set('over', false);
  return true;
}

/** Al tocar el cristal se enseña su misión o se cobra. Si está descansando, solo se ríe. */
function touchCrystal() {
  if (input.swiped || !canPlay()) return;
  renderer.crystal.giggle();
  const mission = game.missions.current;
  if (mission?.state === 'done') game.claimMission();
  else if (mission) ui.showMission(mission, (portrait) => renderer.paintPortrait(portrait));
  else audio.tick();
}

// --- Ruleta ---
function spin() {
  if (!canPlay()) return;
  const index = game.spin();
  if (index === null) return;
  renderer.wheel.spinTo(index, { onTick: () => audio.tick(), onStop: () => game.claimPrize() });
  refreshUi();
}

// --- Anuncios con recompensa ---
async function watchRewarded() {
  if (adPending) return false;
  adPending = true;
  refreshUi();
  const watched = await crazygames.requestAd('rewarded');
  adPending = false;
  if (!watched) ui.toast('adUnavailable');
  refreshUi();
  return watched;
}

async function unlockHeart() {
  if (!game.lives.hasLocked || game.over) return;
  if ((await watchRewarded()) && game.unlockHeart()) {
    audio.unlock();
    ui.closeHeartOffer();
  }
}

// --- Tienda ---
function buyTheme(id) {
  if (!profile.buyTheme(id)) return;
  audio.unlock();
  useTheme(id);
}

function openGift() {
  profile.openGift();
  audio.prize();
  refreshUi();
}

async function earnTicket() {
  if (!(await watchRewarded())) return;
  profile.addTickets(1);
  audio.unlock();
  ui.toast('ticketEarned');
  refreshUi();
}

function useTheme(id) {
  profile.theme = id;
  applyTheme(id);
  audio.setTheme(id);
  renderer.refreshTheme();
  refreshUi();
}

function buyUpgrade(id) {
  if (!profile.buyUpgrade(id)) return;
  audio.unlock();
  ui.toast('upgradeDone');
  refreshUi();
}

function readUpgradeLevels() {
  return Object.fromEntries(Object.keys(UPGRADES).map((id) => [id, profile.upgradeLevel(id)]));
}

function refreshUi() {
  upgradeLevels = readUpgradeLevels();
  ui.update({
    canUnlockHeart: game.lives.hasLocked && !game.over,
    adPending,
    adsAvailable: crazygames.adsAvailable,
    spins: game.over ? 0 : game.spins,
    spinning: game.spinning,
  });
}

// --- Pausa: foco, anuncios y modales ---
let wasRunning = false;
pause.on('change', () => {
  audio.setSuspended(pause.has('blur') || pause.has('ad'));
  ui.setPausedOverlay(pause.has('blur') && !pause.has('modal') && !pause.has('ad'));
  if (pause.running === wasRunning) return;
  wasRunning = pause.running;
  if (wasRunning) crazygames.gameplayStart();
  else crazygames.gameplayStop();
});

const resume = () => pause.set('blur', false);
window.addEventListener('blur', () => pause.set('blur', true));
window.addEventListener('focus', resume);
window.addEventListener('pointerdown', resume, { capture: true });
document.addEventListener('visibilitychange', () => pause.set('blur', document.hidden));

// --- Bucle ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(Math.max(now - last, 0), MAX_FRAME_MS);
  last = now;
  // Con la partida congelada no cambia nada en el canvas: lo que lo altere llama a draw().
  if (!pause.has('blur') && !pause.has('ad') && !pause.has('modal')) {
    renderer.update(dt);
    renderer.draw();
  }
  // El modal espera a que termine la animación del tablero perdido.
  if (game.over && !overShown && !renderer.isBlocking) {
    overShown = true;
    ui.showGameOver(game, { canRewind: game.canRewind && crazygames.adsAvailable });
  }
  requestAnimationFrame(frame);
}

export async function start() {
  crazygames.setAdHandlers({
    onAdOpen: () => pause.set('ad', true),
    onAdClose: () => pause.set('ad', false),
  });
  crazygames.watchMute((muted) => audio.setPlatformMuted(muted));
  await renderer.load();
  crazygames.loadingStop();
  game.start();
  renderer.draw();
  document.body.classList.add('ready');
  pause.set('loading', false);
  requestAnimationFrame(frame);
}
