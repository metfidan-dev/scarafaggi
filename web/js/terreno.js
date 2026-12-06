// Terreno distruttibile della Sfida a turni, visto di lato.
// Si disegna una volta su una tela grande quanto il mondo (la torta a strati, il cupcake, i biscotti...)
// e da quella tela si ricava la "maschera" del solido (celle da 2 pixel): così ciò che si vede e ciò che
// si tocca coincidono. Le esplosioni scavano un cerchio sia nella tela (con l'orlo bruciacchiato) sia
// nella maschera. Tutto parte da un "seme": stesso seme = stessa mappa (l'host lo manda agli ospiti).

const CELLA = 2;

// numeri pseudo-casuali ripetibili (mulberry32)
export function generatore(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function creaTerreno(seme, L, A) {
  const tela = document.createElement('canvas');
  tela.width = L;
  tela.height = A;
  const ctx = tela.getContext('2d', { willReadFrequently: true });
  const rnd = generatore(seme);
  const decori = torta(ctx, rnd, L, A);
  // maschera del solido dal canale alfa (il pixel al centro di ogni cella)
  const colonne = Math.ceil(L / CELLA), righe = Math.ceil(A / CELLA);
  const solido = new Uint8Array(colonne * righe);
  const dati = ctx.getImageData(0, 0, L, A).data;
  for (let r = 0; r < righe; r++) {
    const y = Math.min(A - 1, r * CELLA + 1);
    for (let c = 0; c < colonne; c++) {
      const x = Math.min(L - 1, c * CELLA + 1);
      solido[r * colonne + c] = dati[(y * L + x) * 4 + 3] > 140 ? 1 : 0;
    }
  }
  return { L, A, colonne, righe, solido, tela, ctx, decori, versione: 0 };
}

export function eSolido(t, x, y) {
  if (x < 0 || y < 0 || x >= t.L || y >= t.A) return false;
  return t.solido[((y / CELLA) | 0) * t.colonne + ((x / CELLA) | 0)] === 1;
}

// Scava un cerchio (esplosione): maschera + tela, con l'orlo bruciacchiato sul terreno che resta
export function scava(t, x, y, r) {
  const c0 = Math.max(0, Math.floor((x - r) / CELLA)), c1 = Math.min(t.colonne - 1, Math.ceil((x + r) / CELLA));
  const r0 = Math.max(0, Math.floor((y - r) / CELLA)), r1 = Math.min(t.righe - 1, Math.ceil((y + r) / CELLA));
  for (let rr = r0; rr <= r1; rr++) {
    for (let cc = c0; cc <= c1; cc++) {
      const dx = cc * CELLA + 1 - x, dy = rr * CELLA + 1 - y;
      if (dx * dx + dy * dy <= r * r) t.solido[rr * t.colonne + cc] = 0;
    }
  }
  const ctx = t.ctx;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';               // solo dove c'è ancora terreno
  const g = ctx.createRadialGradient(x, y, r * 0.8, x, y, r + 9);
  g.addColorStop(0, 'rgba(40, 20, 8, 0.75)');
  g.addColorStop(1, 'rgba(40, 20, 8, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r + 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  t.versione++;
}

// Direzione "verso fuori" dal terreno vicino a (x, y): per far rimbalzare le granate
export function normale(t, x, y) {
  let nx = 0, ny = 0;
  for (let dy = -8; dy <= 8; dy += 2) {
    for (let dx = -8; dx <= 8; dx += 2) {
      if (eSolido(t, x + dx, y + dy)) { nx -= dx; ny -= dy; }
    }
  }
  const m = Math.hypot(nx, ny);
  return m > 0 ? { x: nx / m, y: ny / m } : { x: 0, y: -1 };
}

// Prima riga solida scendendo dall'alto nella colonna x (o null)
export function superficie(t, x, da = 0) {
  for (let y = Math.max(0, da); y < t.A; y += CELLA) if (eSolido(t, x, y)) return y;
  return null;
}

// ---------------- la mappa: "La torta" ----------------
// Una torta a strati gigante su un piatto (in scala insetto), un cupcake a sinistra, una pila di biscotti
// a destra, biscotti wafer sospesi (più livelli), candeline e una ciliegina. Sotto: il lavello pieno d'acqua.
function torta(ctx, rnd, L, A) {
  const caso = (a, b) => a + rnd() * (b - a);
  // piatto
  const piatto = { x0: 430, x1: 2170, y: 1300 };
  ctx.fillStyle = '#e9eef2';
  ctx.beginPath();
  ctx.roundRect(piatto.x0, piatto.y, piatto.x1 - piatto.x0, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#9fc1d8';
  ctx.fillRect(piatto.x0 + 14, piatto.y + 6, piatto.x1 - piatto.x0 - 28, 4);

  // torta grande: profilo della glassa ondulato, con un paio di "morsi"
  const x0 = 520, x1 = 2080, base = piatto.y;
  const f1 = caso(0.004, 0.007), f2 = caso(0.011, 0.016), p1 = caso(0, 6), p2 = caso(0, 6);
  const morsi = [[caso(700, 1100), caso(60, 90)], [caso(1500, 1900), caso(50, 80)]];
  const cima = (x) => {
    let y = 880 + Math.sin(x * f1 + p1) * 55 + Math.sin(x * f2 + p2) * 22;
    for (const [mx, mr] of morsi) {
      const d = Math.abs(x - mx);
      if (d < mr) y += Math.sqrt(mr * mr - d * d) * 0.7;
    }
    const bordo = Math.min(x - x0, x1 - x);                    // spigoli arrotondati
    if (bordo < 40) y += (40 - bordo) * (40 - bordo) / 40;
    return y;
  };
  const corpo = new Path2D();
  corpo.moveTo(x0, base);
  for (let x = x0; x <= x1; x += 8) corpo.lineTo(x, cima(x));
  corpo.lineTo(x1, base);
  corpo.closePath();
  // pan di spagna
  const g = ctx.createLinearGradient(0, 820, 0, base);
  g.addColorStop(0, '#f6cf7c');
  g.addColorStop(1, '#d9a24a');
  ctx.fillStyle = g;
  ctx.fill(corpo);
  ctx.save();
  ctx.clip(corpo);
  // buchetti dell'impasto
  ctx.fillStyle = 'rgba(160, 100, 30, 0.35)';
  for (let i = 0; i < 900; i++) {
    ctx.beginPath();
    ctx.ellipse(caso(x0, x1), caso(840, base), caso(1.5, 4), caso(1, 3), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // strati di crema (alternati: panna e cioccolato) e di marmellata
  const strati = [[985, 24, '#fff4dc', '#e8d6b0'], [1080, 18, '#7a3e1d', '#5a2a12'], [1170, 24, '#fff4dc', '#e8d6b0'], [1245, 14, '#c8323a', '#9a1f28']];
  for (const [y, h, c1, c2] of strati) {
    const gs = ctx.createLinearGradient(0, y, 0, y + h);
    gs.addColorStop(0, c1);
    gs.addColorStop(1, c2);
    ctx.fillStyle = gs;
    ctx.beginPath();
    ctx.moveTo(x0 - 5, y);
    for (let x = x0; x <= x1 + 10; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.05) * 2.5);
    ctx.lineTo(x1 + 5, y + h);
    for (let x = x1; x >= x0 - 10; x -= 20) ctx.lineTo(x, y + h + Math.sin(x * 0.07) * 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // glassa rosa con le colature
  ctx.strokeStyle = '#f49ac1';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let x = x0 + 4; x <= x1 - 4; x += 8) ctx.lineTo(x, cima(x) + 6);
  ctx.stroke();
  ctx.fillStyle = '#f49ac1';
  for (let x = x0 + 30; x < x1 - 30; x += caso(40, 90)) {
    const y = cima(x) + 12, h = caso(14, 46), w = caso(7, 13);
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x - w * 0.6, y + h);
    ctx.arc(x, y + h, w * 0.6, Math.PI, 0, true);
    ctx.lineTo(x + w, y);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';                 // riflesso sulla glassa
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = x0 + 10; x <= x1 - 10; x += 8) ctx.lineTo(x, cima(x) + 1);
  ctx.stroke();
  // codette colorate sulla glassa
  const codette = ['#ffe14d', '#7ec8ff', '#9cff8a', '#ffffff', '#c58cff'];
  for (let i = 0; i < 140; i++) {
    const x = caso(x0 + 10, x1 - 10), y = cima(x) + caso(2, 12);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(caso(0, Math.PI));
    ctx.fillStyle = codette[i % codette.length];
    ctx.fillRect(-3, -1, 6, 2.2);
    ctx.restore();
  }

  // cupcake a sinistra: pirottino a righe e crema a spirale
  const cx = 250, cb = 1330;
  ctx.fillStyle = '#7ec8ff';
  ctx.beginPath();
  ctx.moveTo(cx - 120, cb - 170);
  ctx.lineTo(cx + 120, cb - 170);
  ctx.lineTo(cx + 92, cb);
  ctx.lineTo(cx - 92, cb);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 90, 140, 0.45)';
  ctx.lineWidth = 6;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 22, cb - 170);
    ctx.lineTo(cx + i * 17, cb);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff1f6';
  for (const [dy, r] of [[-200, 128], [-262, 100], [-312, 68], [-345, 34]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cb + dy, r, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(240, 180, 200, 0.6)';
  for (const [dy, r] of [[-188, 120], [-250, 94], [-300, 62]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cb + dy, r, 12, 0, 0, Math.PI);
    ctx.fill();
  }

  // pila di biscotti rotondi a destra
  const bx = 2330;
  for (let i = 0; i < 5; i++) {
    const y = 1310 - i * 44;
    const gb = ctx.createLinearGradient(0, y - 22, 0, y + 22);
    gb.addColorStop(0, '#e3a75a');
    gb.addColorStop(1, '#a86a2a');
    ctx.fillStyle = gb;
    ctx.beginPath();
    ctx.roundRect(bx - 130 + caso(-10, 10), y - 22, 260, 44, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(90, 45, 10, 0.5)';
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.arc(bx - 100 + k * 33, y - 4 + caso(-6, 6), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // biscotti wafer sospesi (si sale e si scende tra i livelli)
  const wafer = [];
  for (const [xm, ym] of [[caso(760, 900), caso(610, 690)], [caso(1260, 1400), caso(560, 640)], [caso(1750, 1880), caso(620, 700)]]) {
    const w = caso(170, 230), h = 30;
    wafer.push([xm, ym, w]);
    ctx.fillStyle = '#e9b86a';
    ctx.beginPath();
    ctx.roundRect(xm - w / 2, ym - h / 2, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 95, 30, 0.6)';
    ctx.lineWidth = 2;
    for (let x = xm - w / 2 + 10; x < xm + w / 2; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, ym - h / 2 + 3);
      ctx.lineTo(x, ym + h / 2 - 3);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff4dc';                                     // crema in mezzo
    ctx.fillRect(xm - w / 2, ym - 2, w, 5);
  }

  // candeline sulla torta (la fiamma la disegna il render: non è terreno)
  const candeline = [];
  for (const xc of [caso(650, 800), caso(1980, 2040)]) {
    const yc = cima(xc);
    candeline.push([xc, yc - 120]);
    ctx.fillStyle = '#fdf6e3';
    ctx.fillRect(xc - 9, yc - 120, 18, 126);
    ctx.fillStyle = '#ff6b8a';
    for (let y = yc - 112; y < yc; y += 22) {
      ctx.beginPath();
      ctx.moveTo(xc - 9, y);
      ctx.lineTo(xc + 9, y - 9);
      ctx.lineTo(xc + 9, y);
      ctx.lineTo(xc - 9, y + 9);
      ctx.closePath();
      ctx.fill();
    }
  }
  // ciliegina
  const xk = caso(1180, 1380), yk = cima(xk) - 26;
  const gk = ctx.createRadialGradient(xk - 9, yk - 9, 3, xk, yk, 30);
  gk.addColorStop(0, '#ff6b6b');
  gk.addColorStop(1, '#a3121c');
  ctx.fillStyle = gk;
  ctx.beginPath();
  ctx.arc(xk, yk, 30, 0, Math.PI * 2);
  ctx.fill();
  return { candeline, ciliegina: [xk, yk], picciolo: [xk, yk - 30] };
}
