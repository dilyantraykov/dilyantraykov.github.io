/**
 * Client-side 1080×1920 shareable PNG card generator (Instagram Stories / Viber / Messenger).
 */
import { CONFIG } from './config.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawMiniBanitsa(ctx, cx, cy, r) {
  // Tray rim
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.fillStyle = '#4e392e';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#2a1c15';
  ctx.stroke();

  // Golden banitsa base
  const grad = ctx.createRadialGradient(cx - 25, cy - 25, 10, cx, cy, r);
  grad.addColorStop(0, '#f7d797');
  grad.addColorStop(0.55, '#df9f44');
  grad.addColorStop(1, '#a96218');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Spiral phyllo rings
  ctx.strokeStyle = 'rgba(126, 67, 18, 0.45)';
  ctx.lineWidth = 4;
  [28, 52, 76, 98].forEach((ring) => {
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Slice lines (8 slices)
  ctx.strokeStyle = 'rgba(110, 56, 14, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

export async function generateShareCard(fortune) {
  // Wait for web fonts so Cyrillic display & handwritten fonts render nicely
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Warm festive background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fff7e6');
  bg.addColorStop(0.55, '#f8e6c6');
  bg.addColorStop(1, '#efd3a2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative snowflakes / stars
  ctx.fillStyle = 'rgba(179, 115, 34, 0.16)';
  ctx.font = '56px Rubik, sans-serif';
  const ornaments = [
    ['❄', 120, 180],
    ['✦', 930, 240],
    ['❄', 920, 1520],
    ['✦', 140, 1580],
    ['❄', 180, 700],
    ['✦', 900, 680],
  ];
  for (const [ch, x, y] of ornaments) {
    ctx.fillText(ch, x, y);
  }

  // Outer festive border frame
  drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 42);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(179, 115, 34, 0.45)';
  ctx.stroke();

  // 2. Top banitsa emblem
  drawMiniBanitsa(ctx, W / 2, 290, 112);

  // 3. Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2d5a3d';
  ctx.font = '600 32px Rubik, sans-serif';
  ctx.fillText('🌿  НОВОГОДИШНА ТРАДИЦИЯ С ОБРАТЕН ЗНАК  🌿', W / 2, 485);

  ctx.fillStyle = '#3a2318';
  ctx.font = '800 76px "Playfair Display", Georgia, serif';
  ctx.fillText(`Баница с НЕкъсмети ${CONFIG.targetYear}`, W / 2, 578);

  // 4. Central folded paper fortune slip
  const cardX = 104;
  const cardY = 670;
  const cardW = W - 208;
  const cardH = 820;

  // Soft shadow behind paper slip
  ctx.save();
  ctx.shadowColor = 'rgba(58, 35, 24, 0.18)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  const slipGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  slipGrad.addColorStop(0, '#fffdf7');
  slipGrad.addColorStop(1, '#fbf0d4');
  ctx.fillStyle = slipGrad;
  ctx.fill();
  ctx.restore();

  // Dashed golden border
  ctx.save();
  drawRoundedRect(ctx, cardX + 20, cardY + 20, cardW - 40, cardH - 40, 24);
  ctx.setLineDash([14, 10]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(179, 115, 34, 0.55)';
  ctx.stroke();
  ctx.restore();

  // Subtle horizontal fold crease
  ctx.strokeStyle = 'rgba(179, 115, 34, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 44, cardY + cardH / 2);
  ctx.lineTo(cardX + cardW - 44, cardY + cardH / 2);
  ctx.stroke();

  // Tilted red "НЕКЪСМЕТ" rubber stamp
  ctx.save();
  ctx.translate(cardX + cardW - 185, cardY + 110);
  ctx.rotate(0.11);
  drawRoundedRect(ctx, -125, -34, 250, 66, 12);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#9e3b28';
  ctx.stroke();
  ctx.fillStyle = '#9e3b28';
  ctx.font = '800 32px Rubik, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('НЕКЪСМЕТ', 0, 11);
  ctx.restore();

  // Slip label
  ctx.textAlign = 'left';
  ctx.fillStyle = '#705344';
  ctx.font = '600 30px Rubik, sans-serif';
  ctx.fillText('МОЯТ НЕКЪСМЕТ:', cardX + 64, cardY + 115);

  // Fortune text (auto-sized & wrapped)
  const textLen = fortune.text.length;
  const fontSize = textLen > 140 ? 54 : textLen > 90 ? 64 : 74;
  const lineHeight = Math.round(fontSize * 1.32);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a2318';
  ctx.font = `400 ${fontSize}px "Marck Script", Georgia, serif`;

  const lines = wrapText(ctx, `„${fortune.text}“`, cardW - 140);
  const totalTextHeight = lines.length * lineHeight;
  let textStartY = cardY + (cardH - totalTextHeight) / 2 + fontSize * 0.72;
  if (fortune.author) textStartY -= 26;

  lines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, textStartY + idx * lineHeight);
  });

  // Optional author credit
  if (fortune.author) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#705344';
    ctx.font = 'italic 500 32px Rubik, sans-serif';
    ctx.fillText(`— Предложено от ${fortune.author}`, cardX + cardW - 68, cardY + cardH - 64);
  }

  // 5. Footer CTA & watermark
  ctx.textAlign = 'center';
  ctx.fillStyle = '#705344';
  ctx.font = '500 34px Rubik, sans-serif';
  ctx.fillText('Изтегли своето парче баница на:', W / 2, 1650);

  // Pill badge for URL
  drawRoundedRect(ctx, W / 2 - 280, 1688, 560, 84, 42);
  ctx.fillStyle = '#9e3b28';
  ctx.fill();

  ctx.fillStyle = '#fff8ec';
  ctx.font = '700 38px Rubik, sans-serif';
  ctx.fillText(CONFIG.siteDisplayUrl, W / 2, 1743);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const dataUrl = canvas.toDataURL('image/png');
  return { blob, dataUrl };
}
