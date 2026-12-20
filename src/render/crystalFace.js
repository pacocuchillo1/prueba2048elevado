const TAU = Math.PI * 2;
const INK = '#2a1440';
const IRIS = '#7a4fe0';
const EYE = { x: 17, y: -4, w: 7.6, h: 12 };
/** Con estos ánimos se le ponen los mofletes rosados. */
const BLUSHING = new Set(['calm', 'excited', 'joy', 'asleep']);
/** Cuánto se desplaza la cara entera y cuánto, además, los ojos. */
const TURN = 4;

/**
 * Expresiones: cómo dibujar un ojo (`side` es -1 el izquierdo y 1 el derecho) y la boca.
 * El ojo se pinta alrededor de (0, 0).
 */
const FACES = {
  calm: { eye: (ctx, side, blink) => openEye(ctx, 1, blink), mouth: (ctx) => curve(ctx, 5, 3) },
  excited: { eye: (ctx, side, blink) => openEye(ctx, 1.22, blink), mouth: (ctx) => openMouth(ctx, 7, 8) },
  fierce: {
    eye(ctx, side, blink) {
      openEye(ctx, 1.15, blink);
      brow(ctx, side, -0.45, -13);
    },
    mouth: (ctx) => openMouth(ctx, 9, 5),
  },
  worried: {
    eye(ctx, side, blink) {
      openEye(ctx, 0.85, blink);
      brow(ctx, side, 0.4, -16);
    },
    mouth: (ctx, time) => wavyMouth(ctx, time),
  },
  joy: { eye: (ctx) => curve(ctx, 8, -8), mouth: (ctx) => openMouth(ctx, 9, 11) },
  asleep: {
    eye: (ctx) => curve(ctx, 7, 4),
    mouth: (ctx, time) => oval(ctx, 2.5, 2 + Math.sin(time / 1500)),
  },
  sad: {
    eye(ctx, side, blink, time) {
      openEye(ctx, 0.9, blink);
      brow(ctx, side, 0.45, -16);
      if (side > 0) tear(ctx, (time / 1300) % 1);
    },
    mouth: (ctx) => curve(ctx, 6, -4),
  },
  pain: {
    eye(ctx, side) {
      ctx.beginPath();
      ctx.moveTo(side * 6, -7);
      ctx.lineTo(side * -6, 0);
      ctx.lineTo(side * 6, 7);
      ctx.stroke();
    },
    mouth: (ctx) => oval(ctx, 5, 6),
  },
};

/** Cara del cristal, centrada en (0, 0). `look` y `blink` van de -1 a 1 y de 0 a 1. */
export function drawFace(ctx, mood, { look: [lookX, lookY], blink, time }) {
  const { eye, mouth } = FACES[mood];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.lineWidth = 4;
  ctx.translate(lookX * TURN, lookY * TURN);
  if (BLUSHING.has(mood)) blush(ctx);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * EYE.x + lookX * 2, EYE.y + lookY * 2);
    eye(ctx, side, blink, time);
    ctx.restore();
  }
  ctx.translate(0, 13);
  ctx.lineWidth = 3.2;
  mouth(ctx, time);
  ctx.restore();
  if (mood === 'asleep') drawSnore(ctx, time);
}

function blush(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 92, 138, .42)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 28, 11, 6.5, 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function oval(ctx, w, h) {
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, TAU);
  ctx.fill();
}

function openEye(ctx, size, blink) {
  ctx.save();
  ctx.scale(size, size * Math.max(0.12, 1 - blink));
  oval(ctx, EYE.w, EYE.h);
  // Iris iluminado desde abajo.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = IRIS;
  ctx.translate(0, EYE.h * 0.75);
  oval(ctx, EYE.w * 0.8, EYE.h * 0.6);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.translate(-2.2, -4.6);
  oval(ctx, 3, 3.8);
  ctx.translate(4.6, 8.6);
  oval(ctx, 1.6, 2);
  ctx.restore();
}

/** Arco de `w` a cada lado: sonrisa si `bend` es positivo. */
function curve(ctx, w, bend) {
  ctx.beginPath();
  ctx.moveTo(-w, -bend / 2);
  ctx.quadraticCurveTo(0, bend * 1.5, w, -bend / 2);
  ctx.stroke();
}

function openMouth(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(-w, -2);
  ctx.quadraticCurveTo(0, 0, w, -2);
  ctx.quadraticCurveTo(w * 0.7, h, 0, h);
  ctx.quadraticCurveTo(-w * 0.7, h, -w, -2);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#ff6f91';
  ctx.translate(0, h);
  oval(ctx, w * 0.6, h * 0.45);
  ctx.restore();
}

function wavyMouth(ctx, time) {
  ctx.beginPath();
  for (let px = -7; px <= 7; px++) ctx.lineTo(px, Math.sin(px * 0.9 + time / 120) * 1.6);
  ctx.stroke();
}

/** Ceja: ángulo negativo, enfado; positivo, pena. */
function brow(ctx, side, angle, height) {
  ctx.save();
  ctx.translate(0, height);
  ctx.rotate(side * angle);
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.stroke();
  ctx.restore();
}

function tear(ctx, fall) {
  ctx.save();
  ctx.globalAlpha = 1 - fall ** 3;
  ctx.translate(4, 10 + fall * 26);
  ctx.fillStyle = '#4fb8ff';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.quadraticCurveTo(6, 2, 0, 4);
  ctx.quadraticCurveTo(-6, 2, 0, -8);
  ctx.fill();
  ctx.restore();
}

/** Zetas que suben mientras duerme. */
function drawSnore(ctx, time) {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (const offset of [0, 0.5]) {
    const rise = (time / 3200 + offset) % 1;
    const size = 4 + rise * 5;
    const [zx, zy] = [34 + rise * 24, -30 - rise * 52];
    ctx.globalAlpha = Math.sin(rise * Math.PI);
    ctx.beginPath();
    ctx.moveTo(zx - size, zy - size);
    ctx.lineTo(zx + size, zy - size);
    ctx.lineTo(zx - size, zy + size);
    ctx.lineTo(zx + size, zy + size);
    ctx.stroke();
  }
  ctx.restore();
}
