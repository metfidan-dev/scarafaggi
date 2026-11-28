// Disegno delle armi in coordinate locali: l'arma punta verso +x, impugnatura in (0,0).
// Per ogni arma: dove vanno la mano sinistra (sostegno) e la destra (grilletto/elastico).

export const SCALA_ARMA = 1.5;

function stella(ctx, x, y, r) {             // vampata allo sparo
  ctx.fillStyle = '#ffcf40';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff6c0';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function fionda(ctx, tensione) {
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(5, 0);
  ctx.lineTo(15, -8);
  ctx.moveTo(5, 0);
  ctx.lineTo(15, 8);
  ctx.strokeStyle = '#3a200c';                // contorno scuro: si stacca dal corpo
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#a8703a';
  ctx.lineWidth = 3.6;
  ctx.stroke();
  const tiro = -2 - 10 * tensione;
  ctx.strokeStyle = '#d94f3d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(15, -8);
  ctx.lineTo(tiro, 0);
  ctx.lineTo(15, 8);
  ctx.stroke();
  if (tensione > 0.6) {
    ctx.fillStyle = '#e8c27a';
    ctx.beginPath();
    ctx.ellipse(tiro, 0, 3, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function pistola(ctx, tensione, rinculo) {
  const rc = -rinculo * 2;                    // il carrello arretra
  ctx.fillStyle = '#3d4148';
  ctx.strokeStyle = '#141519';
  ctx.lineWidth = 1.2;
  ctx.beginPath();                            // impugnatura
  ctx.moveTo(-5, -1);
  ctx.lineTo(1, -1);
  ctx.lineTo(0, 8);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();                            // ponticello
  ctx.arc(3, 0.5, 2.5, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();                            // carrello
  ctx.roundRect(-6 + rc, -5, 19, 5, 1);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.moveTo(-4 + rc, -4);
  ctx.lineTo(11 + rc, -4);
  ctx.stroke();
  if (rinculo > 0.7) stella(ctx, 16, -2.5, 5);
}

function mitra(ctx, tensione, rinculo) {
  const rc = -rinculo * 1.5;
  ctx.save();
  ctx.translate(rc, 0);
  ctx.fillStyle = '#2f3237';
  ctx.strokeStyle = '#111215';
  ctx.lineWidth = 1.2;
  const pezzi = [
    () => ctx.roundRect(-17, -4, 8, 4.5, 1),      // calcio
    () => ctx.roundRect(-10, -5.5, 26, 6.5, 1.5), // corpo
    () => ctx.rect(16, -4, 10, 2.5),              // canna
  ];
  for (const p of pezzi) {
    ctx.beginPath();
    p();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();                            // caricatore curvo
  ctx.moveTo(2, 1);
  ctx.lineTo(7, 1);
  ctx.lineTo(5, 11);
  ctx.lineTo(0, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();                            // impugnatura
  ctx.moveTo(-6, 1);
  ctx.lineTo(-2, 1);
  ctx.lineTo(-3, 7);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-8, -4.5);
  ctx.lineTo(14, -4.5);
  ctx.stroke();
  ctx.restore();
  if (rinculo > 0.6) stella(ctx, 28 + rc, -2.8, 6);
}

// Tubo verde oliva sulla spalla; il razzo si vede in punta quando è carico (tensione = 1)
function lanciarazzi(ctx, tensione, rinculo) {
  const rc = -rinculo * 3;
  ctx.save();
  ctx.translate(rc, 0);
  if (tensione > 0.95) {                       // razzo pronto in punta
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(22, -6.5);
    ctx.lineTo(28, -3.5);
    ctx.lineTo(22, -0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#5b6b3a';
  ctx.strokeStyle = '#1f2810';
  ctx.lineWidth = 1.2;
  ctx.beginPath();                             // tubo
  ctx.roundRect(-16, -7, 39, 7, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#46532c';                   // bocche più larghe
  ctx.fillRect(-18, -8, 4, 9);
  ctx.fillRect(20, -8, 4, 9);
  ctx.fillStyle = '#2f3237';                   // impugnatura e mirino
  ctx.fillRect(-3, 0, 4, 6);
  ctx.fillRect(6, 0, 3, 5);
  ctx.fillRect(2, -11, 5, 4);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(-13, -6);
  ctx.lineTo(19, -6);
  ctx.stroke();
  ctx.restore();
  if (rinculo > 0.6) {                         // vampata dietro (è un tubo aperto!)
    ctx.fillStyle = 'rgba(255, 200, 90, 0.8)';
    ctx.beginPath();
    ctx.ellipse(-24 + rc, -3.5, 7 * rinculo, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Bomboletta di insetticida (ironia: uno scarafaggio che la usa contro altri scarafaggi)
function spray(ctx, tensione, rinculo) {
  ctx.fillStyle = '#f2c230';                   // corpo giallo
  ctx.strokeStyle = '#5a3a0a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-8, -6, 20, 12, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d9342b';                   // fascia con teschio-scarafaggio stilizzato
  ctx.fillRect(-3, -6, 7, 12);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0.5, -0.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-0.5, 1, 2, 2.5);
  ctx.fillStyle = '#c9ccd1';                   // tappo ed erogatore
  ctx.fillRect(12, -4, 4, 8);
  ctx.fillStyle = '#3d4148';
  ctx.fillRect(16, -1.5, 3, 3);
  if (rinculo > 0.3) {                         // sbuffo
    ctx.fillStyle = 'rgba(190, 240, 130, 0.7)';
    ctx.beginPath();
    ctx.ellipse(24, 0, 6 * rinculo, 4 * rinculo, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Pala dello scavatore: manico di legno lungo e lama di metallo
function pala(ctx, tensione, rinculo) {
  ctx.save();
  ctx.translate(rinculo * 6, 0);                // la palata spinge in avanti
  ctx.strokeStyle = '#6e4522';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(22, 0);
  ctx.stroke();
  ctx.fillStyle = '#3e240f';                    // impugnatura a T
  ctx.fillRect(-14, -3.5, 3, 7);
  ctx.fillStyle = '#9aa0a6';                    // lama
  ctx.strokeStyle = '#4a4f55';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(21, -5);
  ctx.lineTo(31, -6);
  ctx.quadraticCurveTo(38, 0, 31, 6);
  ctx.lineTo(21, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(107, 74, 43, 0.8)';     // terra sulla lama
  ctx.beginPath();
  ctx.ellipse(30, 2, 4, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// manoSx/manoDx in coordinate locali dell'arma (prima della scala)
export const ARMI_DISEGNO = {
  fionda: { disegna: fionda, manoSx: () => [0, 0], manoDx: (t) => [-2 - 10 * t, 0] },
  pistola: { disegna: pistola, manoSx: () => [3, 3], manoDx: () => [-3, 5] },
  mitra: { disegna: mitra, manoSx: () => [10, 2], manoDx: () => [-5, 5] },
  lanciarazzi: { disegna: lanciarazzi, manoSx: () => [7, 3], manoDx: () => [-2, 4] },
  spray: { disegna: spray, manoSx: () => [6, 5], manoDx: () => [-5, 4] },
  pala: { disegna: pala, manoSx: () => [12, 0], manoDx: () => [-8, 0] },
};

export function disegnaArma(ctx, tipo, x, y, ang, tensione = 1, rinculo = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(SCALA_ARMA, SCALA_ARMA);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ARMI_DISEGNO[tipo].disegna(ctx, tensione, rinculo);
  ctx.restore();
}
