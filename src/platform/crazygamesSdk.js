const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const LOAD_TIMEOUT = 4000;
/** Fuera de CrazyGames, init() tarda 7 s en rendirse y responder 'disabled'. */
const INIT_TIMEOUT = 8000;
/** Lo que se espera a que un anuncio arranque: sin respuesta, no puede dejar la partida bloqueada. */
const AD_START_TIMEOUT = { midgame: 8000, rewarded: 20000 };

const isLocalHost = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);

/**
 * Envoltorio del SDK v3 de CrazyGames. Ningún método lanza excepciones:
 *  - 'local': el SDK muestra anuncios de prueba; sin red, se simulan como vistos.
 *  - 'disabled' (otro dominio, bloqueador, sin red): todo es no-op y no hay anuncios.
 *  - 'crazygames': llamadas reales.
 */
class CrazyGamesSdk {
  environment = isLocalHost ? 'local' : 'disabled';
  #sdk = null;
  #adOpen = false;
  #adsBlocked = false;
  #onAdOpen = () => {};
  #onAdClose = () => {};

  /** En v3 hay que inicializar el SDK y esperarlo antes de usar cualquier módulo. */
  async init() {
    try {
      await loadScript(SDK_URL);
      const sdk = window.CrazyGames.SDK;
      await withTimeout(sdk.init(), INIT_TIMEOUT);
      this.environment = sdk.environment;
      if (this.environment === 'local' || this.environment === 'crazygames') this.#sdk = sdk;
    } catch (error) {
      this.environment = isLocalHost ? 'local' : 'disabled';
      console.info('CrazyGames SDK no disponible:', error?.message ?? error);
    }
    this.#detectAdblock();
  }

  /** Módulo de datos (misma forma que localStorage), o null si no hay SDK. */
  get data() {
    return this.#sdk?.data ?? null;
  }

  /** false cuando ya se sabe que no habrá anuncios: no hay que ofrecerlos. */
  get adsAvailable() {
    return this.environment !== 'disabled' && !this.#adsBlocked;
  }

  /** Los callbacks envuelven cualquier anuncio: pausar y silenciar / reanudar. */
  setAdHandlers({ onAdOpen, onAdClose }) {
    this.#onAdOpen = onAdOpen;
    this.#onAdClose = onAdClose;
  }

  /** Avisa ahora y en cada cambio de si la plataforma exige silencio. */
  watchMute(listener) {
    try {
      const game = this.#sdk?.game;
      listener(Boolean(game?.settings?.muteAudio));
      game?.addSettingsChangeListener((settings) => listener(Boolean(settings?.muteAudio)));
    } catch {
      // Sin ajustes de plataforma mandan los del jugador.
    }
  }

  loadingStart() {
    this.#call('loadingStart');
  }

  loadingStop() {
    this.#call('loadingStop');
  }

  gameplayStart() {
    this.#call('gameplayStart');
  }

  gameplayStop() {
    this.#call('gameplayStop');
  }

  happytime() {
    this.#call('happytime');
  }

  /**
   * Pide un anuncio. Nunca rechaza: se resuelve con true solo si se ha visto entero.
   * @param {'midgame' | 'rewarded'} type
   * @returns {Promise<boolean>}
   */
  requestAd(type) {
    if (this.#adOpen) return Promise.resolve(false);
    if (!this.#sdk) return Promise.resolve(this.environment === 'local');

    this.#adOpen = true;
    return new Promise((resolve) => {
      let started = false;
      let settled = false;
      const finish = (watched) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.#adOpen = false;
        if (started) this.#onAdClose();
        resolve(watched);
      };
      const timer = setTimeout(() => {
        if (!started) finish(false);
      }, AD_START_TIMEOUT[type]);

      try {
        this.#sdk.ad.requestAd(type, {
          adStarted: () => {
            started = true;
            // Aunque arranque después del timeout, hay que cerrar la pausa cuando termine.
            settled = false;
            this.#adOpen = true;
            this.#onAdOpen();
          },
          adFinished: () => finish(true),
          // v3 siempre informa con { code, message }.
          adError: (error) => {
            if (error?.code === 'adsDisabled' || error?.code === 'adblock') this.#adsBlocked = true;
            finish(false);
          },
        });
      } catch {
        finish(false);
      }
    });
  }

  async #detectAdblock() {
    try {
      if (await this.#sdk?.ad.hasAdblock()) this.#adsBlocked = true;
    } catch {
      // Si no se puede saber, se decide al pedir el anuncio.
    }
  }

  #call(method) {
    if (!this.#sdk) return;
    try {
      // Puede devolver una promesa que se rechace; no debe afectar al juego.
      Promise.resolve(this.#sdk.game[method]()).catch(() => {});
    } catch {
      // no-op
    }
  }
}

function loadScript(src) {
  const loaded = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error('no se pudo descargar'));
    document.head.append(script);
  });
  return withTimeout(loaded, LOAD_TIMEOUT);
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export const crazygames = new CrazyGamesSdk();
