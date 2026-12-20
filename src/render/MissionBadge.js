import { LAYOUT } from '../config.js';
import { darken, lighten } from './color.js';
import { drawText, glow, setShadow, verticalGradient } from './shapes.js';
import { theme } from './theme.js';

const { x, y, reach } = LAYOUT.crystal;
const TAU = Math.PI * 2;
const R = 25;
const AREA = { x: -50, y: -50, w: 100, h: 100 };

/** Medalla bajo el cristal: avisa de una misión nueva, enseña lo que falta o que ya está lista. */
export class MissionBadge {
  #time = 0;

  update(dt) {
    this.#time += dt;
  }

  draw(ctx, sprites, mission) {
    if (!mission) return;
    const active = mission.state === 'active';
    const beat = active ? 0 : Math.sin(this.#time / 190);
    ctx.save();
    ctx.translate(x, y + reach + R - 1 - Math.max(0, beat) * 5);
    ctx.scale(1 + beat * 0.07, 1 + beat * 0.07);
    sprites.draw(ctx, `mission-${mission.state}`, AREA, (c) => paintMedal(c, mission.state));
    if (active) {
      paintProgress(ctx, mission.progress / mission.goal);
      drawText(ctx, summary(mission), 0, 1, { size: 21, weight: 800, maxWidth: 33, color: '#ffffff' });
    }
    ctx.restore();
  }
}

/** Lo más útil de cada misión en dos o tres cifras. */
function summary({ kind, goal, value, progress }) {
  if (kind === 'board') return String(value);
  if (kind === 'combo') return `×${goal}`;
  if (kind === 'score') return `${Math.floor((progress / goal) * 100)}%`;
  return String(goal - progress);
}

function paintProgress(ctx, ratio) {
  if (!ratio) return;
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = theme.ui.accent;
  ctx.beginPath();
  ctx.arc(0, 0, R - 3, -TAU / 4, -TAU / 4 + ratio * TAU);
  ctx.stroke();
}

function paintMedal(ctx, state) {
  const main = { offer: theme.ui.accent, active: '#3a3f63', done: '#2fbf6b' }[state];
  const disc = (radius, fill) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  if (state !== 'active') glow(ctx, 0, 0, 48, main, 0.8);
  ctx.save();
  setShadow(ctx, 'rgba(0, 0, 0, .45)', 8, 3);
  disc(R, verticalGradient(ctx, -R, R, ['#ffffff', lighten(main, 0.5), darken(main, 0.25)]));
  ctx.restore();
  disc(R - 4, verticalGradient(ctx, -R, R, [lighten(main, 0.25), main, darken(main, 0.35)]));
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (state === 'active') {
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0, 0, 0, .45)';
    ctx.arc(0, 0, R - 3, 0, TAU);
  } else if (state === 'offer') {
    ctx.lineWidth = 6;
    ctx.strokeStyle = theme.ui.onAccent;
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 2);
    ctx.moveTo(0, 11);
    ctx.lineTo(0, 11.1);
  } else {
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.moveTo(-9, 1);
    ctx.lineTo(-2, 8);
    ctx.lineTo(10, -7);
  }
  ctx.stroke();
}
