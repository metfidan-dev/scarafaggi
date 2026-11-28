// Costruisce una mappa giocabile a partire dai dati di un ambiente (mappe.js):
// muri con le porte, mobili, oggetti, tane, pavimento pre-disegnato e griglia per la navigazione.

import { CONFIG } from './config.js';
import { creaPavimento, PARETE_DA_PAVIMENTO } from './disegnoMappa.js';
import { creaGriglia } from './navigazione.js';
import { MAPPE } from './mappe.js';

// Forme degli oggetti rotondi: raggio dell'impronta a terra e altezza (i colpi passano sopra quelli bassi)
const FORME = {
  tappo: { r: 36, altezza: 66 },
  bottone: { r: 34, altezza: 12 },
  ditale: { r: 28, altezza: 72 },
  piedino: { r: 14, altezza: 34 },
  calzino: { r: 42, altezza: 14 },
  botte: { r: 58, altezza: 150 },
  sacco: { r: 40, altezza: 60 },
  bidone: { r: 36, altezza: 110 },
  bottiglia: { r: 16, altezza: 120 },
  ruota: { r: 46, altezza: 130 },
  barattolo: { r: 26, altezza: 50 },
};

// Muro orizzontale lungo y, da x1 a x2, con le porte [[da, a], ...] lasciate libere
function orizzontale(y, x1, x2, porte, T) {
  const pezzi = [];
  let x = x1;
  for (const [a, b] of [...porte, [x2, x2]]) {
    if (a > x) pezzi.push({ x, y: y - T / 2, w: a - x, h: T });
    x = b;
  }
  return pezzi;
}

function verticale(x, y1, y2, porte, T) {
  const pezzi = [];
  let y = y1;
  for (const [a, b] of [...porte, [y2, y2]]) {
    if (a > y) pezzi.push({ x: x - T / 2, y, w: T, h: a - y });
    y = b;
  }
  return pezzi;
}

function costruisciMuri(dati) {
  const T = CONFIG.mappa.spessoreMuri;
  const E = T + 4;                                   // muri esterni un po' più spessi
  const L = dati.larghezza, A = dati.altezza;
  return [
    // perimetro (quello in basso è "piatto": non si alza sul pavimento)
    ...orizzontale(E / 2, 0, L, [], E),
    ...orizzontale(A - E / 2, 0, L, [], E).map((m) => ({ ...m, piatto: true })),
    ...verticale(E / 2, E, A - E, [], E),
    ...verticale(L - E / 2, E, A - E, [], E),
    // muri interni dell'ambiente
    ...dati.muri(orizzontale, verticale, T, E, L, A),
  ];
}

// Pezzi da disegnare: i muri orizzontali hanno la faccia verso la camera; quelli verticali
// sono spezzati in tratti (per ordinarli bene con i personaggi) e solo l'ultimo ha la faccia.
function costruisciPezzi(muri) {
  const pezzi = [];
  for (const m of muri) {
    if (m.mobile) {
      pezzi.push({ ...m, faccia: true });
    } else if (m.piatto) {
      pezzi.push({ ...m, faccia: false });
    } else if (m.w >= m.h) {
      pezzi.push({ ...m, faccia: true });
    } else {
      for (let y = m.y; y < m.y + m.h; y += 40) {
        const h = Math.min(40, m.y + m.h - y);
        pezzi.push({ x: m.x, y, w: m.w, h, faccia: y + h >= m.y + m.h });
      }
    }
  }
  return pezzi;
}

// La faccia di un muro guarda la stanza sotto: un segmento per ogni stanza che tocca, con la sua parete
function segmentiParete(stanze, p) {
  const y = p.y + p.h + 8;
  const segmenti = [];
  for (const s of stanze) {
    if (y < s.y || y >= s.y + s.h) continue;
    const x1 = Math.max(p.x, s.x), x2 = Math.min(p.x + p.w, s.x + s.w);
    if (x2 <= x1) continue;
    segmenti.push({
      x1: x1 - p.x, x2: x2 - p.x,
      parete: s.parete || PARETE_DA_PAVIMENTO[s.pavimento] || 'carta',
      decori: s.decoriMuro,
    });
  }
  return segmenti.length ? segmenti.sort((a, b) => a.x1 - b.x1) : null;
}

export const ELENCO_MAPPE = Object.entries(MAPPE).map(([id, m]) => ({ id, nome: m.nome, descrizione: m.descrizione }));

export function creaMappa(id = 'appartamento') {
  const dati = MAPPE[id] || MAPPE.appartamento;
  const muri = [
    ...costruisciMuri(dati),
    ...dati.mobili.map(([mobile, x, y, w, h, etichetta]) => ({ x, y, w, h, mobile, etichetta })),
  ];
  const mappa = {
    id: MAPPE[id] ? id : 'appartamento',
    nome: dati.nome,
    larghezza: dati.larghezza,
    altezza: dati.altezza,
    ambiente: { raggio: CONFIG.visione.raggio, buio: CONFIG.visione.buio, ...dati.ambiente },
    stanze: dati.stanze,
    tappeti: dati.tappeti,
    ombre: dati.ombre,
    luci: dati.luci,
    lampadine: dati.lampadine || [],
    sporco: dati.sporco,
    decorazioni: dati.decorazioni || {},
    muri,
    pezzi: costruisciPezzi(muri),
    ostacoli: dati.ostacoli.map(([tipo, x, y]) => ({ tipo, x, y, ...FORME[tipo], colpito: 0 })),
    tane: dati.tane.map(([x, y]) => ({ x, y })),
    partenza: { ...dati.partenza },
    npc: dati.npc || [],
    frigo: { ...dati.frigo },
  };
  for (const p of mappa.pezzi) {
    if (p.faccia && !p.mobile && !p.piatto) p.segmenti = segmentiParete(dati.stanze, p);
  }
  // pavimento pre-disegnato: ci finiscono sopra anche le macchie di succo (restano per tutta la partita)
  mappa.pavimento = creaPavimento(mappa);
  mappa.ctxPavimento = mappa.pavimento.getContext('2d');
  mappa.griglia = creaGriglia(mappa);
  return mappa;
}

// Gli oggetti colpiti tremano per un attimo
export function aggiornaOstacoli(ostacoli, dt) {
  for (const o of ostacoli) o.colpito = Math.max(0, o.colpito - dt);
}

export function stanzaDi(mappa, x, y) {
  return mappa.stanze.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) || null;
}
