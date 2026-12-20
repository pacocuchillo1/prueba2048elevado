import { ASSETS, UPGRADES, upgradeValue } from '../config.js';
import { t } from '../i18n/i18n.js';

/** Tarjeta de una mejora: qué hace, su nivel y el botón para subirla con tickets. */
export function createUpgradeCard(id, { onBuyUpgrade }) {
  const { costs, icon } = UPGRADES[id];
  const { path } = ASSETS.icons;
  const element = document.createElement('article');
  element.className = 'upgrade-card';
  element.innerHTML = `
    <img class="upgrade-icon" src="${path}${icon}.svg" alt="">
    <div>
      <h4></h4>
      <p class="text"></p>
      <p class="effect"><span class="pips" aria-hidden="true">${'<i></i>'.repeat(costs.length)}</span><span class="value"></span></p>
    </div>
    <div class="buttons"><button><span></span><b><img class="ticket" src="${path}ticket.svg" alt=""><span></span></b></button></div>`;

  const $ = (selector) => element.querySelector(selector);
  $('button').addEventListener('click', () => onBuyUpgrade(id));
  const valueAt = (level) => t(`upgrade_${id}_value`, { value: upgradeValue(id, level) });

  return {
    id,
    element,
    /** @param {{ level: number, cost: number | null, tickets: number }} state */
    update({ level, cost, tickets }) {
      const maxed = cost === null;
      element.classList.toggle('maxed', maxed);
      $('h4').textContent = t(`upgrade_${id}`);
      $('.text').textContent = t(`upgrade_${id}_text`);
      element.querySelectorAll('.pips i').forEach((pip, i) => pip.classList.toggle('on', i < level));
      $('.value').textContent = [
        // Un efecto que parte de 0 no tiene «antes» que enseñar.
        ...(upgradeValue(id, level) ? [valueAt(level)] : []),
        ...(maxed ? [] : [valueAt(level + 1)]),
      ].join(' → ');
      $('button').disabled = maxed || tickets < cost;
      $('button > span').textContent = t(maxed ? 'upgradeMax' : 'upgradeBuy');
      $('b').hidden = maxed;
      $('b span').textContent = cost ?? '';
      $('button').setAttribute(
        'aria-label',
        maxed ? t('upgradeMax') : `${t('upgradeBuy')} ${t(`upgrade_${id}`)}: ${cost} ${t(cost === 1 ? 'ticketOne' : 'ticketMany')}`,
      );
    },
  };
}
