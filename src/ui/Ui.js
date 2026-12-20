import { formatNumber, getLanguage, setLanguage, t, translateDom } from '../i18n/i18n.js';
import { ASSETS, GIFT_THEME, RULES, UPGRADES } from '../config.js';
import { THEMES } from '../render/theme.js';
import { createThemeCard, paintPreview } from './themeCard.js';
import { createUpgradeCard } from './upgradeCard.js';

const $ = (id) => document.getElementById(id);
const TOAST_MS = 2600;
const OFFER_TICK_MS = 100;
/** Con este valor se cierra el fin de partida cuando lo decide el jugador. */
const ANSWERED = 'answered';
/** Lo que tarda en abrirse el regalo (ver @keyframes lid). */
const GIFT_OPEN_MS = 700;
/** Icono de cada premio de misión. */
const REWARD_ICONS = { energy: 'energy', spin: 'wheel', ticket: 'ticket' };

/** Botones y modales HTML. No conoce las reglas: solo avisa mediante callbacks. */
export class Ui {
  #toastTimer = 0;
  #state = {};
  #cards;
  #upgrades;
  /** Cuenta atrás de la oferta al perder: { timer, left } en ms, o null. */
  #offer = null;

  constructor({
    audio, pause, profile, tiles, onRestart, onRewind, onUnlockHeart, onSpin, onBuyTheme, onUseTheme,
    onBuyUpgrade, onTicketAd, onOpenGift, onCrystal, onAcceptMission, onChangeMission, onLanguage,
  }) {
    this.pause = pause;
    this.profile = profile;

    const dialogs = [...document.querySelectorAll('dialog')];
    for (const dialog of dialogs) {
      dialog.addEventListener('close', () => {
        const anyOpen = dialogs.some(({ open }) => open);
        pause.set('modal', anyOpen);
        // Al cerrarse, el navegador devuelve el foco al botón que la abrió y le dibuja su marco.
        if (!anyOpen) document.activeElement?.blur();
      });
      for (const button of dialog.querySelectorAll('[data-close]')) button.addEventListener('click', () => dialog.close());
    }
    // Del fin de partida solo se sale con sus botones. El gesto de volver de Android no se puede
    // cancelar siempre: si la cierra, se vuelve a abrir.
    $('dlg-over').addEventListener('close', ({ currentTarget: dialog }) => {
      if (dialog.returnValue !== ANSWERED) this.#open(dialog);
    });
    $('dlg-over').addEventListener('cancel', (event) => event.preventDefault());
    $('dlg-over').addEventListener('keydown', (event) => {
      if (event.key === 'Escape') event.preventDefault();
    });

    $('btn-settings').addEventListener('click', () => {
      this.#resetRestartButton();
      this.#open($('dlg-settings'));
    });
    $('btn-shop').addEventListener('click', () => {
      this.#cards.forEach((card) => card.paint(tiles.textures));
      this.#open($('dlg-shop'));
      if (profile.hasGift) this.#showGift();
    });
    $('gift-box').addEventListener('click', ({ currentTarget: box }) => {
      if (box.classList.contains('open')) return;
      box.classList.add('open');
      paintPreview($('gift-preview').getContext('2d'), THEMES[GIFT_THEME], tiles.textures);
      onOpenGift();
      setTimeout(() => {
        box.hidden = true;
        $('gift-content').hidden = false;
        $('btn-gift-use').focus();
      }, GIFT_OPEN_MS);
    });
    $('btn-gift-use').addEventListener('click', () => {
      onUseTheme(GIFT_THEME);
      $('dlg-gift').close();
      $('dlg-shop').close();
    });

    $('btn-crystal').addEventListener('click', onCrystal);
    $('btn-mission-accept').addEventListener('click', onAcceptMission);
    $('btn-mission-other').addEventListener('click', () => this.#fillMission(onChangeMission()));

    const tabs = [...document.querySelectorAll('#shop-tabs button')];
    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        for (const other of tabs) {
          other.setAttribute('aria-pressed', other === tab);
          $(other.dataset.section).hidden = other !== tab;
        }
      });
    }
    $('btn-spin').addEventListener('click', onSpin);
    $('btn-hub').addEventListener('click', onSpin);
    // El anuncio se ofrece en un diálogo: CrazyGames no permite pedirlo en plena partida.
    $('btn-heart').addEventListener('click', () => this.#open($('dlg-heart')));
    $('btn-heart-ad').addEventListener('click', onUnlockHeart);
    $('btn-ticket-ad').addEventListener('click', onTicketAd);
    $('btn-rewind').addEventListener('click', async () => {
      if (await onRewind()) {
        this.#endOffer();
        $('dlg-over').close(ANSWERED);
      }
    });
    $('btn-decline').addEventListener('click', () => this.#endOffer());
    $('btn-again').addEventListener('click', () => {
      $('dlg-over').close(ANSWERED);
      onRestart({ afterGameOver: true });
    });

    // Reiniciar pide una segunda pulsación para no perder la partida por error.
    $('btn-restart').addEventListener('click', ({ currentTarget: button }) => {
      if (button.classList.contains('confirm')) {
        $('dlg-settings').close();
        onRestart({ afterGameOver: false });
      } else {
        button.classList.add('confirm');
        this.#labelRestart('restartConfirm');
      }
    });

    $('set-sound').checked = !audio.muted;
    $('set-sound').addEventListener('change', ({ target }) => audio.setMuted(!target.checked));
    $('set-music').checked = audio.musicOn;
    $('set-music').addEventListener('change', ({ target }) => audio.setMusicOn(target.checked));
    const volume = $('set-volume');
    const showVolume = () => volume.style.setProperty('--level', volume.value);
    volume.value = audio.volume;
    showVolume();
    volume.addEventListener('input', () => {
      showVolume();
      audio.setVolume(Number(volume.value));
    });
    const languages = [...$('set-language').children];
    const showLanguage = () => {
      for (const button of languages) button.setAttribute('aria-pressed', button.dataset.language === getLanguage());
    };
    for (const button of languages) {
      button.addEventListener('click', () => {
        setLanguage(button.dataset.language);
        showLanguage();
        this.update();
        onLanguage();
      });
    }
    showLanguage();

    this.#cards = Object.keys(THEMES).map((id) => createThemeCard(id, { onBuyTheme, onUseTheme }));
    $('theme-list').append(...this.#cards.map(({ element }) => element));
    this.#upgrades = Object.keys(UPGRADES).map((id) => createUpgradeCard(id, { onBuyUpgrade }));
    $('upgrade-list').append(...this.#upgrades.map(({ element }) => element));
    translateDom();
  }

  /**
   * Refresca los botones. Solo hace falta pasar lo que cambia:
   * { canUnlockHeart, adPending, adsAvailable, spins, spinning }
   */
  update(changes) {
    const state = Object.assign(this.#state, changes);
    const { tickets } = this.profile;

    $('btn-heart').hidden = !state.canUnlockHeart;
    $('btn-heart-ad').disabled = state.adPending || !state.adsAvailable;

    const canSpin = state.spins > 0 && !state.spinning;
    const spinText = state.spins > 0 ? `${t('spin')} (${state.spins})` : t('fillBar');
    $('btn-spin').textContent = state.spinning ? t('spinning') : spinText;
    $('btn-spin').disabled = $('btn-hub').disabled = !canSpin;

    const { hasGift, canBuy } = this.profile;
    $('btn-shop').classList.toggle('shining', hasGift || canBuy);
    $('shop-tickets').textContent = hasGift ? '!' : tickets;
    $('shop-tickets').hidden = !hasGift && !tickets;
    $('tickets-count').textContent = `${formatNumber(tickets)} ${t(tickets === 1 ? 'ticketOne' : 'ticketMany')}`;
    $('btn-rewind').disabled = state.adPending || !state.adsAvailable;
    $('btn-decline').disabled = state.adPending;
    $('btn-ticket-ad').disabled = state.adPending || !state.adsAvailable;
    $('free-ticket-text').textContent = t(state.adsAvailable ? 'freeTicketText' : 'adsOff');
    if (!$('dlg-shop').open) return;
    for (const card of this.#cards) {
      card.update({
        owned: this.profile.owns(card.id),
        active: this.profile.theme === card.id,
        tickets,
        busy: state.adPending,
      });
    }
    for (const card of this.#upgrades) {
      card.update({ level: this.profile.upgradeLevel(card.id), cost: this.profile.upgradeCost(card.id), tickets });
    }
  }

  /** @param canRewind si se ofrece antes volver atrás, con cuenta regresiva */
  showGameOver({ score, best, isRecord }, { canRewind }) {
    $('over-score').textContent = formatNumber(score);
    $('over-best').textContent = formatNumber(best);
    $('over-record').hidden = !isRecord;
    $('over-offer').hidden = !canRewind;
    $('over-final').hidden = canRewind;
    $('dlg-over').returnValue = '';
    this.#open($('dlg-over'));
    if (canRewind) this.#startOffer();
  }

  /** El reloj se para mientras se ve el anuncio o la ventana no está a la vista. */
  #startOffer() {
    const total = RULES.rewind.offerSeconds * 1000;
    const show = () => {
      $('over-seconds').textContent = Math.ceil(this.#offer.left / 1000);
      $('over-ring').style.strokeDashoffset = 1 - this.#offer.left / total;
    };
    $('over-offer-text').textContent = t('rewindText', { moves: RULES.rewind.moves });
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const passed = now - last;
      last = now;
      if (this.#state.adPending || this.pause.has('blur')) return;
      this.#offer.left = Math.max(0, this.#offer.left - passed);
      show();
      if (!this.#offer.left) this.#endOffer();
    }, OFFER_TICK_MS);
    this.#offer = { timer, left: total };
    show();
  }

  #endOffer() {
    clearInterval(this.#offer?.timer);
    this.#offer = null;
    $('over-offer').hidden = true;
    $('over-final').hidden = false;
    $('btn-again').focus();
  }

  #showGift() {
    $('gift-box').classList.remove('open');
    $('gift-box').hidden = false;
    $('gift-content').hidden = true;
    this.#open($('dlg-gift'));
  }

  /** @param paintPortrait dibuja el cristal en el canvas que recibe */
  showMission(mission, paintPortrait) {
    this.#fillMission(mission);
    paintPortrait($('mission-portrait'));
    this.#open($('dlg-mission'));
  }

  #fillMission({ kind, goal, value, board, progress, reward, state }) {
    const active = state === 'active';
    $('mission-greeting').textContent = t(active ? 'missionActive' : 'missionOffer');
    $('mission-text').textContent = t(`mission_text_${kind}`, { goal: formatNumber(goal), value, board: t(`board_${board}`) });
    $('mission-progress').hidden = !active || goal === 1;
    $('mission-progress').style.setProperty('--level', progress / goal);
    $('mission-progress').textContent = `${formatNumber(progress)} / ${formatNumber(goal)}`;
    $('mission-reward-icon').src = `${ASSETS.icons.path}${REWARD_ICONS[reward]}.svg`;
    $('mission-reward').textContent = t(`reward_${reward}`);
    $('btn-mission-accept').textContent = t(active ? 'missionContinue' : 'missionAccept');
  }

  closeHeartOffer() {
    $('dlg-heart').close();
  }

  setPausedOverlay(visible) {
    $('pause').hidden = !visible;
  }

  toast(key, values) {
    const el = $('toast');
    // Un <dialog> modal tapa todo lo que no esté dentro de él. Sin diálogo, va bajo los corazones.
    ([...document.querySelectorAll('dialog[open]')].at(-1) ?? $('stage')).append(el);
    el.textContent = t(key, values);
    el.classList.add('visible');
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => el.classList.remove('visible'), TOAST_MS);
  }

  #open(dialog) {
    if (dialog.open) return;
    dialog.showModal();
    this.update();
    this.pause.set('modal', true);
  }

  #resetRestartButton() {
    $('btn-restart').classList.remove('confirm');
    this.#labelRestart('restart');
  }

  #labelRestart(key) {
    const label = $('btn-restart').querySelector('span');
    label.dataset.i18n = key;
    label.textContent = t(key);
  }
}
