// Disegno delle armi corpo a corpo (mischia.js): impugnatura nell'origine, l'arma va verso +x.
//  - mazza chiodata: legno che si allarga, chiodi che spuntano, fascia di ferro
//  - spada: pomo, impugnatura, elsa, lama lucida con la scanalatura
//  - spada laser: l'impugnatura è una pila stilo (siamo in scala insetto), lama di luce fucsia
// Più la scia del fendente (colore per arma) e l'icona per il negozio/HUD.

export const LUNGHEZZA_MISCHIA = { mazza: 50, spada: 58, laser: 66 };
const SCIA = { mazza: '255, 220, 170', spada: '235, 245, 255', laser: '255, 80, 235' };

export function disegnaArmaMischia(ctx, tipo, x, y, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (tipo === 'mazza') mazza(ctx);
  else if (tipo === 'spada') spada(ctx);
  else laser(ctx);
  ctx.restore();
}

function mazza(ctx) {
  ctx.fillStyle = '#8a5a2e';
  ctx.strokeStyle = '#2a1407';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, -2.5);
  ctx.lineTo(18, -3);
  ctx.quadraticCurveTo(40, -9, 50, -7);
  ctx.quadraticCurveTo(53, 0, 50, 7);
  ctx.quadraticCurveTo(40, 9, 18, 3);
  ctx.lineTo(-6, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60, 30, 10, 0.5)';               // venature
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(22, -1);
  ctx.quadraticCurveTo(36, -3, 47, -2);
  ctx.moveTo(26, 3);
  ctx.quadraticCurveTo(38, 4, 46, 3);
  ctx.stroke();
  ctx.fillStyle = '#7d8590';                                 // fascia di ferro
  ctx.fillRect(14, -3.6, 4, 7.2);
  ctx.strokeStyle = '#c9ced3';                              // chiodi
  ctx.lineWidth = 1.6;
  for (const [cx, lato] of [[28, -1], [36, 1], [43, -1], [33, -1], [46, 1], [24, 1]]) {
    const yb = lato * (cx < 30 ? 5 : 7.5);
    ctx.beginPath();
    ctx.moveTo(cx, yb);
    ctx.lineTo(cx + 1.5, yb + lato * 5);
    ctx.stroke();
  }
  ctx.fillStyle = '#5e3214';                                 // impugnatura fasciata
  ctx.fillRect(-6, -2.8, 10, 5.6);
}

function spada(ctx) {
  ctx.fillStyle = '#c9a227';                                // pomo
  ctx.beginPath();
  ctx.arc(-4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3620';                                // impugnatura
  ctx.fillRect(-2, -2.2, 11, 4.4);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 0.8;
  for (const x of [1, 4, 7]) {
    ctx.beginPath();
    ctx.moveTo(x, -2.2);
    ctx.lineTo(x + 1.5, 2.2);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9a227';                                // elsa
  ctx.strokeStyle = '#6e5410';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(9, -9, 3.5, 18, 1.5);
  ctx.fill();
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -4, 0, 4);          // lama
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#c4ccd4');
  g.addColorStop(1, '#8a949e');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#2a1407';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(12.5, -3.6);
  ctx.lineTo(50, -3.2);
  ctx.lineTo(58, 0);
  ctx.lineTo(50, 3.2);
  ctx.lineTo(12.5, 3.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 100, 110, 0.7)';              // scanalatura
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(46, 0);
  ctx.stroke();
}

function laser(ctx) {
  // lama di luce: alone largo + nucleo bianco
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[13, 0.18], [8, 0.35], [5, 0.6]]) {
    ctx.strokeStyle = `rgba(255, 70, 230, ${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(64, 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#fff4fd';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(63, 0);
  ctx.stroke();
  // impugnatura: una pila stilo (corpo nero, testa dorata col polo +)
  ctx.fillStyle = '#1d1d22';
  ctx.strokeStyle = '#2a1407';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-5, -3.6, 15, 7.2, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d9a72a';
  ctx.fillRect(10, -3.6, 5, 7.2);
  ctx.strokeRect(10, -3.6, 5, 7.2);
  ctx.fillStyle = '#c9ced3';
  ctx.fillRect(15, -1.6, 2, 3.2);
  ctx.fillStyle = '#ff6ae6';                                // pulsante d'accensione
  ctx.fillRect(1, -4.6, 3, 1.4);
}

// Scia del fendente: arco dal punto di partenza a dove è arrivata l'arma
export function disegnaScia(ctx, tipo, cx, cy, r1, r2, da, a, forza) {
  if (forza <= 0) return;
  const passi = 8;
  ctx.save();
  if (tipo === 'laser') ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < passi; i++) {
    const k0 = i / passi, k1 = (i + 1) / passi;
    const b0 = da + (a - da) * k0, b1 = da + (a - da) * k1;
    ctx.fillStyle = `rgba(${SCIA[tipo]}, ${forza * 0.55 * k1})`;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(b0) * r1, cy + Math.sin(b0) * r1);
    ctx.lineTo(cx + Math.cos(b0) * r2, cy + Math.sin(b0) * r2);
    ctx.lineTo(cx + Math.cos(b1) * r2, cy + Math.sin(b1) * r2);
    ctx.lineTo(cx + Math.cos(b1) * r1, cy + Math.sin(b1) * r1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
