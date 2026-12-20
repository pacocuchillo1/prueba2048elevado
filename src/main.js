import { crazygames } from './platform/crazygamesSdk.js';
import { storage } from './platform/storage.js';
// Nada de esto lee datos al cargarse: se descarga mientras el SDK responde.
import './audio/AudioManager.js';
import './core/Game.js';
import './render/Renderer.js';
import './ui/Ui.js';

/**
 * Arranque. app.js se importa después de iniciar el SDK porque al cargarse lee
 * preferencias y progreso, y en v3 esos datos llegan con init().
 */
await crazygames.init();
crazygames.loadingStart();
storage.attach(crazygames.data);
const { start } = await import('./app.js');
await start();
