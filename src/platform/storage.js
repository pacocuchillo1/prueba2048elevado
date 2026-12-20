const PREFIX = '2048x4:';

/** Módulo de datos del SDK v3 cuando está disponible; si no, localStorage. */
let cloud = null;

/** Todo es tolerante a fallos: el almacenamiento puede estar bloqueado dentro de un iframe. */
export const storage = {
  /** Empieza a usar el guardado de CrazyGames y le traspasa lo que hubiera en localStorage. */
  attach(data) {
    if (!data) return;
    try {
      data.getItem(`${PREFIX}bestScore`); // lanza si el módulo no está activado en el portal
      cloud = data;
      const keys = Object.keys(localStorage).filter((key) => key.startsWith(PREFIX));
      for (const key of keys) {
        const legacy = localStorage.getItem(key);
        if (data.getItem(key) === null) data.setItem(key, legacy);
        // Solo se traspasa una vez: otra cuenta en este navegador no debe heredarlo.
        if (data.getItem(key) !== null) localStorage.removeItem(key);
      }
    } catch (error) {
      console.info('Guardado de CrazyGames no disponible:', error?.message ?? error);
    }
  },
  get(key, fallback) {
    try {
      const raw = (cloud ?? localStorage).getItem(PREFIX + key);
      return raw === null || raw === undefined ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      (cloud ?? localStorage).setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // Sin persistencia: la partida sigue funcionando.
    }
  },
};
