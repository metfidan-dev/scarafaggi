// Come i rivali trovano la strada tra le stanze: griglia di celle libere + "campo di flusso"
// (distanza a passi dal giocatore, calcolata in ampiezza). Ogni rivale scende verso la cella
// vicina più vicina al giocatore.

import { CONFIG } from './config.js';
import { cerchioTocca, dentroImpronta } from './collisioni.js';

export function creaGriglia(mappa) {
  const cella = CONFIG.mappa.cellaNavigazione;
  const colonne = Math.ceil(mappa.larghezza / cella);
  const righe = Math.ceil(mappa.altezza / cella);
  const libera = new Uint8Array(colonne * righe);
  const raggio = CONFIG.giocatore.raggio + 2;
  for (let r = 0; r < righe; r++) {
    for (let k = 0; k < colonne; k++) {
      const x = (k + 0.5) * cella;
      const y = (r + 0.5) * cella;
      const occupata = mappa.muri.some((m) => cerchioTocca(x, y, raggio, m))
        || mappa.ostacoli.some((o) => dentroImpronta(x, y, o, raggio * 0.6));
      libera[r * colonne + k] = occupata ? 0 : 1;
    }
  }
  return {
    cella, colonne, righe, libera,
    dist: new Int32Array(colonne * righe).fill(-1),
    coda: new Int32Array(colonne * righe),
  };
}

function indice(g, x, y) {
  const k = Math.max(0, Math.min(g.colonne - 1, Math.floor(x / g.cella)));
  const r = Math.max(0, Math.min(g.righe - 1, Math.floor(y / g.cella)));
  return r * g.colonne + k;
}

// Un campo di distanze in più (es. verso il punto dove scava uno scavatore)
export function creaCampo(g) {
  return new Int32Array(g.colonne * g.righe).fill(-1);
}

// Distanze a passi da (x, y) verso tutte le celle raggiungibili (in g.dist, o nel campo indicato)
export function calcolaFlusso(g, x, y, dist = g.dist) {
  calcolaFlussoMulti(g, [{ x, y }], dist);
}

// Come sopra ma da più punti insieme (co-op: i rivali vanno verso il giocatore più vicino)
export function calcolaFlussoMulti(g, punti, dist = g.dist) {
  const { colonne, righe, libera, coda } = g;
  dist.fill(-1);
  let testa = 0;
  let fine = 0;
  for (const p of punti) {
    const inizio = indice(g, p.x, p.y);
    if (dist[inizio] === 0) continue;
    dist[inizio] = 0;
    coda[fine++] = inizio;
  }
  while (testa < fine) {
    const i = coda[testa++];
    const k = i % colonne;
    const r = (i - k) / colonne;
    const d = dist[i] + 1;
    if (k > 0 && libera[i - 1] && dist[i - 1] < 0) { dist[i - 1] = d; coda[fine++] = i - 1; }
    if (k < colonne - 1 && libera[i + 1] && dist[i + 1] < 0) { dist[i + 1] = d; coda[fine++] = i + 1; }
    if (r > 0 && libera[i - colonne] && dist[i - colonne] < 0) { dist[i - colonne] = d; coda[fine++] = i - colonne; }
    if (r < righe - 1 && libera[i + colonne] && dist[i + colonne] < 0) { dist[i + colonne] = d; coda[fine++] = i + colonne; }
  }
}

// Una cella libera a caso (per i nuovi scavi)
export function cellaLiberaCasuale(g) {
  for (let tentativi = 0; tentativi < 200; tentativi++) {
    const i = Math.floor(Math.random() * g.libera.length);
    if (!g.libera[i]) continue;
    // anche le 8 vicine libere: niente scavi attaccati ai muri
    const k = i % g.colonne;
    const r = (i - k) / g.colonne;
    let ok = true;
    for (let dr = -1; dr <= 1 && ok; dr++) {
      for (let dk = -1; dk <= 1 && ok; dk++) {
        const kk = k + dk, rr = r + dr;
        if (kk < 0 || rr < 0 || kk >= g.colonne || rr >= g.righe || !g.libera[rr * g.colonne + kk]) ok = false;
      }
    }
    if (ok) return { x: (k + 0.5) * g.cella, y: (r + 0.5) * g.cella };
  }
  return null;
}

// Direzione (vettore unitario) verso l'origine del campo seguendo il flusso, o null se non c'è strada
export function direzioneFlusso(g, x, y, dist = g.dist) {
  const { colonne, righe, libera, cella } = g;
  const i = indice(g, x, y);
  const k = i % colonne;
  const r = (i - k) / colonne;
  let migliore = -1;
  let dMin = dist[i] >= 0 ? dist[i] : Infinity;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dk = -1; dk <= 1; dk++) {
      if (!dr && !dk) continue;
      const kk = k + dk;
      const rr = r + dr;
      if (kk < 0 || rr < 0 || kk >= colonne || rr >= righe) continue;
      // in diagonale solo se non si taglia uno spigolo
      if (dr && dk && (!libera[r * colonne + kk] || !libera[rr * colonne + k])) continue;
      const j = rr * colonne + kk;
      if (dist[j] >= 0 && dist[j] < dMin) { dMin = dist[j]; migliore = j; }
    }
  }
  if (migliore < 0) return null;
  const tx = ((migliore % colonne) + 0.5) * cella;
  const ty = (Math.floor(migliore / colonne) + 0.5) * cella;
  const d = Math.hypot(tx - x, ty - y) || 1;
  return { x: (tx - x) / d, y: (ty - y) / d };
}
