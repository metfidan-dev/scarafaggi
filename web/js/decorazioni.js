// Decorazioni animate dell'ambiente (solo estetica, nessuna fisica): file di formiche, mosche o
// falene che ronzano, gocce che cadono nelle pozzanghere, pulviscolo nei raggi di luce.
// Dipendono solo dal tempo: sono uguali per tutti i giocatori, senza bisogno di sincronizzarle.

// pseudo-casuale ripetibile per il pulviscolo
function generatore(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function formica(ctx, x, y, ang, tempo, briciola) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.8)';
  ctx.lineWidth = 0.8;
  const passo = Math.sin(tempo * 30 + x) * 1.2;
  for (const dx of [-1.5, 0, 1.5]) {                    // zampette
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx + passo, -3);
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx - passo, 3);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d120a';
  for (const [dx, r] of [[-3, 1.8], [0, 1.2], [2.8, 1.4]]) {
    ctx.beginPath();
    ctx.arc(dx, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (briciola) {
    ctx.fillStyle = '#e8c27a';
    ctx.fillRect(3.5, -2, 3, 3);
  }
  ctx.restore();
}

// Decorazioni a terra (sotto ai personaggi)
export function disegnaDecorazioniTerra(ctx, mappa, tempo, inquadrato) {
  const D = mappa.decorazioni;
  // lampadine che tremolano: la pozza di luce pulsa e ogni tanto "salta" per un attimo
  (D.tremolanti || []).forEach(([x, y, r, colore = '255, 210, 120'], i) => {
    if (!inquadrato(x, y)) return;
    const t = tempo + i * 3.1;
    const salto = (t * 0.9) % 6.3 < 0.18 ? 1 : 0;           // breve calo di corrente
    const v = 0.5 + 0.3 * Math.sin(t * 11) * Math.sin(t * 3.7) + 0.2 * Math.sin(t * 23);
    ctx.save();
    if (salto) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${colore}, ${0.05 + v * 0.09})`);
      g.addColorStop(1, `rgba(${colore}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  // file di formiche: metà vanno, metà tornano (con la briciola)
  for (const [x1, y1, x2, y2] of D.formiche || []) {
    if (!inquadrato((x1 + x2) / 2, (y1 + y2) / 2)) continue;
    const lungo = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const n = Math.max(6, Math.floor(lungo / 28));
    for (let i = 0; i < n; i++) {
      const andata = i % 2 === 0;
      let t = ((tempo * 18) / lungo + i / n) % 1;
      if (!andata) t = 1 - t;
      const ondulazione = Math.sin(t * 40 + i) * 3;
      const x = x1 + (x2 - x1) * t - Math.sin(ang) * (ondulazione + (andata ? -4 : 4));
      const y = y1 + (y2 - y1) * t + Math.cos(ang) * (ondulazione + (andata ? -4 : 4));
      formica(ctx, x, y, andata ? ang : ang + Math.PI, tempo, !andata && i % 4 === 1);
    }
  }
  // gocce: cadono dall'alto e fanno un cerchio nell'acqua
  for (const [x, y] of D.gocce || []) {
    if (!inquadrato(x, y)) continue;
    const ciclo = 1.7;
    const f = (tempo % ciclo) / ciclo;
    if (f < 0.45) {
      const h = 170 * (1 - (f / 0.45) ** 2);
      ctx.fillStyle = 'rgba(190, 225, 245, 0.9)';
      ctx.beginPath();
      ctx.ellipse(x, y - h, 2.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const g = (f - 0.45) / 0.55;
      ctx.strokeStyle = `rgba(220, 240, 255, ${0.7 * (1 - g)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + g * 30, (4 + g * 30) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (g < 0.5) {
        ctx.beginPath();
        ctx.ellipse(x, y, 2 + g * 14, (2 + g * 14) * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

// Decorazioni "in aria" (sopra a tutto): mosche/falene e pulviscolo nei raggi di luce
export function disegnaDecorazioniAria(ctx, mappa, tempo, inquadrato) {
  const D = mappa.decorazioni;
  (D.mosche || []).forEach(([cx, cy, r], i) => {
    if (!inquadrato(cx, cy)) return;
    const t = tempo + i * 7.3;
    const x = cx + Math.cos(t * 2.1) * r + Math.sin(t * 5.3) * r * 0.25;
    const y = cy + Math.sin(t * 2.7) * r * 0.5;
    const h = 75 + Math.sin(t * 1.7) * 25;
    ctx.fillStyle = 'rgba(30, 20, 10, 0.2)';                  // ombra a terra
    ctx.beginPath();
    ctx.ellipse(x, y, 4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(230, 240, 255, 0.55)';               // ali che vibrano
    const batti = Math.sin(t * 90) * 2;
    ctx.beginPath();
    ctx.ellipse(x - 2.5, y - h - 2 + batti * 0.3, 3, 1.6 + Math.abs(batti) * 0.3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(x + 2.5, y - h - 2 - batti * 0.3, 3, 1.6 + Math.abs(batti) * 0.3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1510';
    ctx.beginPath();
    ctx.ellipse(x, y - h, 2.6, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // vapore (caldaia) e fumo (forno): sbuffi che salgono, si allargano e svaniscono
  for (const [x, y, tipo] of D.vapore || []) {
    if (!inquadrato(x, y)) continue;
    const fumo = tipo === 'fumo';
    for (let i = 0; i < 6; i++) {
      const f = (tempo * (fumo ? 0.35 : 0.5) + i / 6) % 1;
      const h = 60 + f * 170;
      const r = 8 + f * 26;
      const dx = Math.sin(tempo * 0.8 + i * 1.9) * 10 * f;
      ctx.fillStyle = fumo ? `rgba(90, 80, 75, ${0.3 * (1 - f)})` : `rgba(235, 240, 245, ${0.28 * (1 - f)})`;
      ctx.beginPath();
      ctx.ellipse(x + dx, y - h, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // pulviscolo che fluttua nei fasci di luce delle finestre
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  mappa.luci.forEach(([nome, x1, x2, sposta, lungo], k) => {
    const s = mappa.stanze.find((st) => st.nome === nome);
    if (!s || !inquadrato((x1 + x2) / 2 + sposta / 2, s.y + lungo / 2)) return;
    const rnd = generatore(k * 97 + 5);
    for (let i = 0; i < 28; i++) {
      const u = rnd();
      const v0 = rnd();
      const fase = rnd() * 6;
      const v = (v0 + tempo * 0.015 * (0.5 + rnd())) % 1;
      const x = x1 + (x2 - x1) * u + sposta * v + Math.sin(tempo * 0.7 + fase) * 6;
      const y = s.y + lungo * v;
      const h = 40 + rnd() * 90 + Math.sin(tempo * 0.5 + fase) * 10;
      const luce = (1 - v) * (0.35 + 0.35 * Math.sin(tempo * 2 + fase));
      if (luce <= 0.02) continue;
      ctx.fillStyle = `rgba(255, 240, 200, ${luce})`;
      ctx.beginPath();
      ctx.arc(x, y - h, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}
