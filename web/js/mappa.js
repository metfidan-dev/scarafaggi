// Pianta dell'appartamento: stanze, muri con le porte, oggetti giganti, tane dei rivali.
// Coordinate in pixel di mondo; (0,0) = angolo in alto a sinistra.
//
//  +-----------+----------+-----------+
//  |  Cucina   =Soggiorno |   Bagno   |      "=" porta tra cucina e soggiorno
//  +---  -----+----  ----+----  -----+
//  |             Corridoio            |
//  +---  -----+----  ----+----  -----+
//  |  Camera   =Ingresso  = Lavanderia|
//  +-----------+----------+-----------+

import { CONFIG } from './config.js';
import { creaPavimento } from './disegnoMappa.js';
import { creaGriglia } from './navigazione.js';

const LARGHEZZA = 2240;
const ALTEZZA = 1600;

const STANZE = [
  { nome: 'Cucina', x: 0, y: 0, w: 800, h: 650, pavimento: 'scacchi' },
  { nome: 'Soggiorno', x: 800, y: 0, w: 720, h: 650, pavimento: 'parquet' },
  { nome: 'Bagno', x: 1520, y: 0, w: 720, h: 650, pavimento: 'mosaico' },
  { nome: 'Corridoio', x: 0, y: 650, w: 2240, h: 250, pavimento: 'corridoio' },
  { nome: 'Camera da letto', x: 0, y: 900, w: 1000, h: 700, pavimento: 'moquette' },
  { nome: 'Ingresso', x: 1000, y: 900, w: 440, h: 700, pavimento: 'cotto' },
  { nome: 'Lavanderia', x: 1440, y: 900, w: 800, h: 700, pavimento: 'grigio' },
];

// Oggetti di casa giganti (per uno scarafaggio). altezza: i colpi passano sopra quelli bassi.
const OSTACOLI = [
  ['tappo', 250, 220], ['tappo', 640, 470], ['bottone', 140, 540],          // cucina
  ['bottone', 1000, 290], ['ditale', 1360, 450],                             // soggiorno
  ['piedino', 930, 150], ['piedino', 1270, 150],                             // piedini del divano
  ['ditale', 1720, 240], ['tappo', 2060, 430],                               // bagno
  ['bottone', 300, 1150], ['tappo', 780, 1450], ['ditale', 200, 1470],       // camera
  ['tappo', 1230, 1100],                                                     // ingresso
  ['ditale', 1660, 1160], ['bottone', 2000, 1290], ['tappo', 1880, 1500],    // lavanderia
  ['calzino', 1640, 1420],
];
const FORME = {
  tappo: { r: 36, altezza: 66 },
  bottone: { r: 34, altezza: 12 },
  ditale: { r: 28, altezza: 72 },
  piedino: { r: 14, altezza: 34 },
  calzino: { r: 42, altezza: 14 },
};

// Mobili ed elettrodomestici: rettangoli che si comportano come muri (bloccano movimento, colpi e
// vista). In scala scarafaggio sono enormi: se ne vede solo la base, che sale e sfuma verso l'alto.
// [tipo, x, y, w, h]
const MOBILI = [
  // cucina: gambe del tavolo, gambe della sedia, frigorifero
  ['gamba', 300, 330, 26, 26], ['gamba', 520, 330, 26, 26], ['gamba', 300, 500, 26, 26], ['gamba', 520, 500, 26, 26],
  ['metallo', 170, 380, 14, 14], ['metallo', 250, 380, 14, 14], ['metallo', 170, 450, 14, 14], ['metallo', 250, 450, 14, 14],
  ['frigorifero', 560, 26, 200, 64],
  // bagno: water e vasca
  ['water', 1660, 26, 120, 84],
  ['vasca', 2040, 26, 174, 270],
  // camera: gambe del letto
  ['gamba', 140, 1000, 30, 30], ['gamba', 660, 1000, 30, 30], ['gamba', 140, 1330, 30, 30], ['gamba', 660, 1330, 30, 30],
  // lavanderia: lavatrice
  ['lavatrice', 1900, 911, 240, 76],
];

// Decorazioni dipinte sul pavimento (non bloccano niente)
const TAPPETI = [
  { forma: 'rett', x: 880, y: 230, w: 560, h: 360, colore: '#9c3b34', bordo: '#e2b552', motivo: '#7d2b26' },  // soggiorno
  { forma: 'rett', x: 1620, y: 140, w: 220, h: 120, colore: '#6fb7d6', bordo: '#d9f0f8', motivo: '#5aa3c2' }, // tappetino bagno
  { forma: 'rett', x: 160, y: 715, w: 1920, h: 120, colore: '#5c3d6e', bordo: '#c9a55a', motivo: '#4a2f5a' }, // passatoia corridoio
  { forma: 'tondo', x: 800, y: 1190, r: 150, colore: '#d9c27a', bordo: '#a8853a', motivo: '#c4ab62' },         // camera
  { forma: 'rett', x: 1130, y: 1480, w: 190, h: 80, colore: '#8a6a3e', bordo: '#5e4526', motivo: '#7a5c33', scritta: 'CASA' }, // zerbino
];
// Ombre sotto i mobili (si entra "sotto" il tavolo, il letto, il divano)
const OMBRE = [
  { x: 286, y: 316, w: 274, h: 224, alfa: 0.22 },     // tavolo
  { x: 160, y: 370, w: 114, h: 94, alfa: 0.15 },      // sedia
  { x: 880, y: 26, w: 440, h: 150, alfa: 0.35 },      // divano
  { x: 126, y: 986, w: 578, h: 388, alfa: 0.3 },      // letto
];
// Luce delle finestre sul pavimento: [stanza, x1, x2 lungo il muro in alto, spostamento in basso, lunghezza]
const LUCI = [
  ['Cucina', 90, 290, 140, 420],
  ['Soggiorno', 1330, 1490, 130, 460],
  ['Camera da letto', 760, 960, 120, 380],
];

// Crepe da cui escono i rivali (vicino ai muri, in tutte le stanze)
const TANE = [
  [100, 60], [470, 60], [900, 60], [1440, 530], [1600, 60], [1960, 420],
  [60, 760], [2180, 780], [60, 1000], [900, 1545], [1100, 1545], [1500, 1545], [2180, 1030],
];

const PARTENZA = { x: 1120, y: 775 };
// Davanti al frigorifero (cucina): nella modalità "Chiudi le tane" è il negozio
const FRIGO = { x: 660, y: 130 };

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

function costruisciMuri() {
  const T = CONFIG.mappa.spessoreMuri;
  const E = T + 4;                                   // muri esterni un po' più spessi
  const L = LARGHEZZA, A = ALTEZZA;
  return [
    // perimetro
    ...orizzontale(E / 2, 0, L, [], E),
    ...orizzontale(A - E / 2, 0, L, [], E).map((m) => ({ ...m, piatto: true })),
    ...verticale(E / 2, E, A - E, [], E),
    ...verticale(L - E / 2, E, A - E, [], E),
    // tra le stanze in alto e il corridoio
    ...orizzontale(650, E, L - E, [[300, 430], [1080, 1260], [1780, 1900]], T),
    // tra il corridoio e le stanze in basso
    ...orizzontale(900, E, L - E, [[420, 550], [1120, 1320], [1700, 1830]], T),
    // divisori in alto: cucina|soggiorno (con porta), soggiorno|bagno
    ...verticale(800, E, 650 - T / 2, [[250, 380]], T),
    ...verticale(1520, E, 650 - T / 2, [], T),
    // divisori in basso: camera|ingresso, ingresso|lavanderia (entrambi con porta)
    ...verticale(1000, 900 + T / 2, A - E, [[1180, 1310]], T),
    ...verticale(1440, 900 + T / 2, A - E, [[1350, 1480]], T),
  ];
}

// Pezzi da disegnare: i muri orizzontali hanno la faccia verso la camera; quelli verticali
// sono spezzati in tratti (per ordinarli bene con i personaggi) e solo l'ultimo ha la faccia.
// Il muro esterno in basso è "piatto": si vede solo la cima, senza alzarsi sul pavimento.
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

export function creaMappa() {
  const muri = [
    ...costruisciMuri(),
    ...MOBILI.map(([mobile, x, y, w, h]) => ({ x, y, w, h, mobile })),
  ];
  const mappa = {
    larghezza: LARGHEZZA,
    altezza: ALTEZZA,
    stanze: STANZE,
    tappeti: TAPPETI,
    ombre: OMBRE,
    luci: LUCI,
    muri,
    pezzi: costruisciPezzi(muri),
    ostacoli: OSTACOLI.map(([tipo, x, y]) => ({ tipo, x, y, ...FORME[tipo], colpito: 0 })),
    tane: TANE.map(([x, y]) => ({ x, y })),
    partenza: { ...PARTENZA },
    frigo: { ...FRIGO },
  };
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
