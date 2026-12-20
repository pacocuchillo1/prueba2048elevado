import { RULES } from '../config.js';

/** Corazones: 'active' (cuenta como vida), 'empty' (perdido) o 'locked' (candado). */
export class Lives {
  constructor() {
    this.reset();
  }

  reset() {
    this.hearts = [...RULES.hearts];
  }

  get active() {
    return this.hearts.filter((heart) => heart === 'active').length;
  }

  get hasLocked() {
    return this.hearts.includes('locked');
  }

  /** Pierde el último corazón activo. Devuelve cuántos quedan. */
  lose() {
    const index = this.hearts.lastIndexOf('active');
    if (index >= RULES.hearts.length) this.hearts.pop(); // los extra desaparecen
    else if (index >= 0) this.hearts[index] = 'empty';
    return this.active;
  }

  /** Corazón de la ruleta: rellena uno perdido, abre el bloqueado o añade uno extra. */
  gain() {
    const index = this.hearts.findIndex((heart) => heart !== 'active');
    if (index >= 0) this.hearts[index] = 'active';
    else if (this.hearts.length < RULES.maxHearts) this.hearts.push('active');
    else return false;
    return true;
  }

  unlock() {
    const index = this.hearts.indexOf('locked');
    if (index < 0) return false;
    this.hearts[index] = 'active';
    return true;
  }
}
