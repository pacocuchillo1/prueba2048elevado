import { ASSETS } from '../config.js';
import { t } from '../i18n/i18n.js';
import { paintScene } from '../render/scenes.js';
import { THEMES } from '../render/theme.js';
import { paintTile } from '../render/tilePainter.js';

const PREVIEW = { width: 400, height: 176, tile: 78, gap: 12, values: [2, 8, 32, 128] };
/** Trozo del decorado que se ve en la vista previa, en coordenadas de diseño. */
const VIEW = { left: 640, right: 1920, top: 330, bottom: 893 };

/** Tarjeta de un tema: vista previa y, según el caso, usarlo o comprarlo con tickets. */
export function createThemeCard(id, { onBuyTheme, onUseTheme }) {
  const theme = THEMES[id];
  const element = document.createElement('article');
  element.className = 'theme-card';
  element.innerHTML = `
    <canvas class="preview" width="${PREVIEW.width}" height="${PREVIEW.height}" aria-hidden="true"></canvas>
    <h4><span></span><svg class="icon"><use href="#i-check"/></svg></h4>
    <div class="buttons">
      <button class="use"></button>
      <button class="buy-ticket"><img class="ticket" src="${ASSETS.icons.path}ticket.svg" alt=""> ${theme.price}</button>
    </div>`;

  const $ = (selector) => element.querySelector(selector);
  $('.use').addEventListener('click', () => onUseTheme(id));
  $('.buy-ticket').addEventListener('click', () => onBuyTheme(id));

  let painted = false;
  return {
    id,
    element,
    /** Dibuja la vista previa con el decorado y las fichas reales. Solo la primera vez. */
    paint(textures) {
      if (painted) return;
      painted = true;
      paintPreview($('.preview').getContext('2d'), theme, textures);
    },
    update({ owned, active, tickets, busy }) {
      $('h4 span').textContent = t(`theme_${id}`);
      element.classList.toggle('active', active);
      $('.use').hidden = !owned;
      $('.use').disabled = active;
      $('.use').textContent = t(active ? 'inUse' : 'useTheme');
      $('.buy-ticket').hidden = owned;
      $('.buy-ticket').disabled = busy || tickets < theme.price;
      $('.buy-ticket').setAttribute('aria-label', `${theme.price} ${t(theme.price === 1 ? 'ticketOne' : 'ticketMany')}`);
    },
  };
}

/** Decorado y fichas de un tema en un canvas del tamaño de PREVIEW. */
export function paintPreview(ctx, theme, textures) {
  const { width, height, tile, gap, values } = PREVIEW;
  ctx.save();
  ctx.scale(width / (VIEW.right - VIEW.left), height / (VIEW.bottom - VIEW.top));
  ctx.translate(-VIEW.left, -VIEW.top);
  paintScene(ctx, VIEW, theme);
  ctx.restore();

  const row = values.length * tile + (values.length - 1) * gap;
  values.forEach((value, i) => {
    ctx.save();
    ctx.translate((width - row) / 2 + i * (tile + gap), (height - tile) / 2);
    paintTile(ctx, tile, value, theme, textures);
    ctx.restore();
  });
}
