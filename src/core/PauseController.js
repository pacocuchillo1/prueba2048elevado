import { Emitter } from './Emitter.js';

/**
 * El juego corre solo cuando no queda ningún motivo de pausa activo, de modo que
 * cerrar un modal no reanuda la partida si, por ejemplo, sigue abierto un anuncio.
 * Emite `change` cada vez que cambia un motivo.
 */
export class PauseController extends Emitter {
  #reasons = new Set();

  get running() {
    return this.#reasons.size === 0;
  }

  has(reason) {
    return this.#reasons.has(reason);
  }

  set(reason, active) {
    if (this.#reasons.has(reason) === active) return;
    if (active) this.#reasons.add(reason);
    else this.#reasons.delete(reason);
    this.emit('change');
  }
}
