import { GIFT_THEME, UPGRADES } from '../config.js';
import { THEMES } from '../render/theme.js';
import { storage } from './storage.js';

const DEFAULT_THEME = 'aurora';
/** Temas retirados: quien los compró recibe su sustituto. */
const RENAMED = { sunset: 'christmas' };
const currentId = (id) => RENAMED[id] ?? id;

/**
 * Progreso permanente del jugador: tickets, temas y mejoras.
 * Se lee siempre del almacenamiento, sin copia en memoria: si el jugador inicia sesión a
 * mitad de partida, el SDK carga los datos de su cuenta y no se deben pisar con los viejos.
 */
export const profile = {
  get tickets() {
    return storage.get('tickets', 0);
  },
  addTickets(amount) {
    storage.set('tickets', this.tickets + amount);
  },
  owns(id) {
    return id === DEFAULT_THEME || storage.get('themes', []).some((owned) => currentId(owned) === id);
  },
  unlockTheme(id) {
    if (!this.owns(id)) storage.set('themes', [...storage.get('themes', []), id]);
  },
  /** Paga el tema con tickets. Devuelve false si no hay suficientes. */
  buyTheme(id) {
    const { price } = THEMES[id];
    if (this.owns(id) || this.tickets < price) return false;
    this.addTickets(-price);
    this.unlockTheme(id);
    return true;
  },
  /** Regalo de la tienda sin abrir. Se guarda cuál se abrió para poder ofrecer otro más adelante. */
  get hasGift() {
    return storage.get('gift', null) !== GIFT_THEME;
  },
  openGift() {
    this.unlockTheme(GIFT_THEME);
    storage.set('gift', GIFT_THEME);
  },
  /** Si los tickets alcanzan para algo que aún no se tiene. */
  get canBuy() {
    const prices = [
      ...Object.keys(THEMES).filter((id) => !this.owns(id)).map((id) => THEMES[id].price),
      ...Object.keys(UPGRADES).map((id) => this.upgradeCost(id) ?? Infinity),
    ];
    return this.tickets >= Math.min(...prices);
  },
  upgradeLevel(id) {
    return Math.min(storage.get('upgrades', {})[id] ?? 0, UPGRADES[id].costs.length);
  },
  /** Tickets del siguiente nivel, o null si ya está al máximo. */
  upgradeCost(id) {
    return UPGRADES[id].costs[this.upgradeLevel(id)] ?? null;
  },
  /** Sube un nivel. Devuelve false si está al máximo o faltan tickets. */
  buyUpgrade(id) {
    const cost = this.upgradeCost(id);
    if (cost === null || this.tickets < cost) return false;
    this.addTickets(-cost);
    storage.set('upgrades', { ...storage.get('upgrades', {}), [id]: this.upgradeLevel(id) + 1 });
    return true;
  },
  get theme() {
    const id = currentId(storage.get('theme', DEFAULT_THEME));
    return Object.hasOwn(THEMES, id) && this.owns(id) ? id : DEFAULT_THEME;
  },
  set theme(id) {
    storage.set('theme', id);
  },
};
