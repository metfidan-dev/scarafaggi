// I dati degli ambienti (mappe). mappa.js li trasforma in una mappa giocabile.
// Coordinate in pixel di mondo; (0,0) = angolo in alto a sinistra.
//
// Per ogni ambiente:
//   nome, descrizione, larghezza, altezza
//   ambiente: { raggio, buio }      quanto si vede e quanto è scura la penombra
//   stanze: [{ nome, x, y, w, h, pavimento, tinta?, parete?, decoriMuro? }]
//           parete: stile dei muri che guardano la stanza (se manca, ricavato dal pavimento);
//           decoriMuro: cose alla base dei muri (prese, buchi del topo, quadri, lavagne, graffiti...)
//   muri(o, v, T, E, L, A): elenco di rettangoli, costruiti con o() = muro orizzontale e v() = verticale
//                           (porte = tratti lasciati liberi), T = spessore, E = spessore esterno
//   mobili: [[tipo, x, y, w, h]]    rettangoli che fanno da muro (gambe, frigo, forno, scaffali...)
//   ostacoli: [[tipo, x, y]]        oggetti rotondi (tappi, botti, sacchi...)
//   tappeti, ombre, luci (finestre), lampadine, tane, partenza, frigo (negozio)
//   decorazioni: { formiche: [[x1,y1,x2,y2]], mosche: [[x,y,raggio]], gocce: [[x,y]] }

// Le quattro gambe di un tavolo (o di una sedia) con il centro in (cx, cy)
function tavolo(cx, cy, mezzaL, mezzaA, lato = 24, tipo = 'gamba') {
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) =>
    [tipo, cx + sx * mezzaL - lato / 2, cy + sy * mezzaA - lato / 2, lato, lato]);
}

// ---------------------------------------------------------------------------------------------
// APPARTAMENTO
//  +-----------+----------+-----------+
//  |  Cucina   =Soggiorno |   Bagno   |
//  +---  -----+----  ----+----  -----+
//  |             Corridoio            |
//  +---  -----+----  ----+----  -----+
//  |  Camera   =Ingresso  = Lavanderia|
//  +-----------+----------+-----------+
const appartamento = {
  nome: 'Appartamento',
  descrizione: 'cucina, soggiorno, bagno, camera... la casa di tutti i giorni',
  larghezza: 2240,
  altezza: 1600,
  ambiente: { raggio: 560, buio: 0.8 },
  stanze: [
    { nome: 'Cucina', x: 0, y: 0, w: 800, h: 650, pavimento: 'scacchi', tinta: ['#ffd9a0', 0.05] },
    { nome: 'Soggiorno', x: 800, y: 0, w: 720, h: 650, pavimento: 'parquet' },
    { nome: 'Bagno', x: 1520, y: 0, w: 720, h: 650, pavimento: 'mosaico', tinta: ['#9fd8ff', 0.06] },
    { nome: 'Corridoio', x: 0, y: 650, w: 2240, h: 250, pavimento: 'corridoio' },
    { nome: 'Camera da letto', x: 0, y: 900, w: 1000, h: 700, pavimento: 'moquette', tinta: ['#6a4a9a', 0.05] },
    { nome: 'Ingresso', x: 1000, y: 900, w: 440, h: 700, pavimento: 'cotto' },
    { nome: 'Lavanderia', x: 1440, y: 900, w: 800, h: 700, pavimento: 'grigio', tinta: ['#bfe6ff', 0.04] },
  ],
  muri: (o, v, T, E, L, A) => [
    ...o(650, E, L - E, [[300, 430], [1080, 1260], [1780, 1900]], T),
    ...o(900, E, L - E, [[420, 550], [1120, 1320], [1700, 1830]], T),
    ...v(800, E, 650 - T / 2, [[250, 380]], T),
    ...v(1520, E, 650 - T / 2, [], T),
    ...v(1000, 900 + T / 2, A - E, [[1180, 1310]], T),
    ...v(1440, 900 + T / 2, A - E, [[1350, 1480]], T),
  ],
  mobili: [
    ...tavolo(423, 433, 110, 85, 26),                                     // tavolo della cucina
    ...tavolo(217, 422, 40, 35, 14, 'metallo'),                           // sedia
    ['frigorifero', 560, 26, 200, 64],
    ['water', 1660, 26, 120, 84],
    ['vasca', 2040, 26, 174, 270],
    ...tavolo(415, 1180, 260, 165, 30),                                   // letto
    ['lavatrice', 1900, 911, 240, 76],
  ],
  ostacoli: [
    ['tappo', 250, 220], ['tappo', 640, 470], ['bottone', 140, 540],
    ['bottone', 1000, 290], ['ditale', 1360, 450], ['piedino', 930, 150], ['piedino', 1270, 150],
    ['ditale', 1720, 240], ['tappo', 2060, 430],
    ['bottone', 300, 1150], ['tappo', 780, 1450], ['ditale', 200, 1470],
    ['tappo', 1230, 1100],
    ['ditale', 1660, 1160], ['bottone', 2000, 1290], ['tappo', 1880, 1500], ['calzino', 1640, 1420],
  ],
  tappeti: [
    { forma: 'rett', x: 880, y: 230, w: 560, h: 360, colore: '#9c3b34', bordo: '#e2b552', motivo: '#7d2b26' },
    { forma: 'rett', x: 1620, y: 140, w: 220, h: 120, colore: '#6fb7d6', bordo: '#d9f0f8', motivo: '#5aa3c2' },
    { forma: 'rett', x: 160, y: 715, w: 1920, h: 120, colore: '#5c3d6e', bordo: '#c9a55a', motivo: '#4a2f5a' },
    { forma: 'tondo', x: 800, y: 1190, r: 150, colore: '#d9c27a', bordo: '#a8853a', motivo: '#c4ab62' },
    { forma: 'rett', x: 1130, y: 1480, w: 190, h: 80, colore: '#8a6a3e', bordo: '#5e4526', motivo: '#7a5c33', scritta: 'CASA' },
  ],
  ombre: [
    { x: 286, y: 316, w: 274, h: 224, alfa: 0.22 },
    { x: 160, y: 370, w: 114, h: 94, alfa: 0.15 },
    { x: 880, y: 26, w: 440, h: 150, alfa: 0.35 },
    { x: 126, y: 986, w: 578, h: 388, alfa: 0.3 },
  ],
  luci: [['Cucina', 90, 290, 140, 420], ['Soggiorno', 1330, 1490, 130, 460], ['Camera da letto', 760, 960, 120, 380]],
  lampadine: [],
  sporco: 'casa',
  tane: [
    [100, 60], [470, 60], [900, 60], [1440, 530], [1600, 60], [1960, 420],
    [60, 760], [2180, 780], [60, 1000], [900, 1545], [1100, 1545], [1500, 1545], [2180, 1030],
  ],
  partenza: { x: 1120, y: 775 },
  frigo: { x: 660, y: 130 },
  // NPC (npc.js): [tipo, x, y, dx, dy] (dx, dy = dove l'operaio porta lo scatolone)
  npc: [
    ['signora', 1150, 470], ['marpione', 1360, 570],
    ['operaio', 1530, 1080, 330, 0], ['capocantiere', 1620, 1230],
    ['dottore', 1700, 780],
  ],
  decorazioni: {
    formiche: [[330, 560, 40, 610], [1180, 1560, 1440, 1240]],
    mosche: [[420, 420, 60], [2000, 1350, 50]],
    gocce: [[1960, 340]],
  },
};

// ---------------------------------------------------------------------------------------------
// PIZZERIA
//  +----------------+---------------+
//  |      Sala      =    Cucina     |   forno a legna e cella frigorifera in cucina
//  +----  ----  ----+-----  -------+
//  |            Corridoio            |
//  +---  ------+-- --+------  ------+
//  |  Magazzino | Bagno |  Cortile   |   cortile sul retro con cassonetto e bidoni
//  +------------+-------+-----------+
const pizzeria = {
  nome: 'Pizzeria',
  descrizione: 'sala, cucina col forno a legna, magazzino della farina e cortile sul retro',
  larghezza: 2080,
  altezza: 1480,
  ambiente: { raggio: 560, buio: 0.78 },
  stanze: [
    { nome: 'Sala', x: 0, y: 0, w: 1280, h: 760, pavimento: 'parquetScuro', tinta: ['#ffb070', 0.05], decoriMuro: ['lavagna', 'presa', 'cornice', 'crepa'] },
    { nome: 'Cucina della pizzeria', x: 1280, y: 0, w: 800, h: 760, pavimento: 'cucinaRossa', tinta: ['#ff9a60', 0.05] },
    { nome: 'Corridoio', x: 0, y: 760, w: 2080, h: 200, pavimento: 'cotto' },
    { nome: 'Magazzino', x: 0, y: 960, w: 860, h: 520, pavimento: 'cemento' },
    { nome: 'Bagno', x: 860, y: 960, w: 420, h: 520, pavimento: 'mosaico', tinta: ['#9fd8ff', 0.06] },
    { nome: 'Cortile', x: 1280, y: 960, w: 800, h: 520, pavimento: 'asfalto', tinta: ['#b8d0ff', 0.06], decoriMuro: ['graffito', 'griglia', 'umidita', 'crepa'] },
  ],
  muri: (o, v, T, E, L, A) => [
    ...o(760, E, L - E, [[380, 520], [900, 1040], [1520, 1660]], T),
    ...o(960, E, L - E, [[300, 440], [1000, 1140], [1600, 1760]], T),
    ...v(1280, E, 760 - T / 2, [[300, 440]], T),
    ...v(860, 960 + T / 2, A - E, [], T),
    ...v(1280, 960 + T / 2, A - E, [], T),
  ],
  mobili: [
    ...tavolo(280, 250, 90, 60), ...tavolo(900, 250, 90, 60), ...tavolo(590, 560, 90, 60),
    ...tavolo(280, 400, 26, 24, 12, 'metallo'),
    ['cella', 1320, 26, 260, 70],
    ['forno', 1700, 26, 300, 120],
    ['bancone', 1420, 360, 480, 60],
    ['scaffale', 40, 1000, 50, 300],
    ['cassa', 300, 1240, 100, 70, 'POMODORI'], ['cassa', 420, 1240, 100, 70, 'POMODORI'], ['cassa', 620, 1080, 100, 70, 'MOZZARELLA'],
    ['cassonetto', 1800, 990, 230, 100],
  ],
  ostacoli: [
    ['tappo', 120, 640], ['bottiglia', 640, 660], ['bottone', 1150, 650],
    ['tappo', 1500, 640], ['sacco', 1960, 600],
    ['sacco', 160, 1380], ['sacco', 280, 1420], ['sacco', 720, 1380],
    ['tappo', 1100, 1250],
    ['bidone', 1440, 1200], ['bidone', 1600, 1360], ['tappo', 1900, 1400],
  ],
  tappeti: [
    { forma: 'rett', x: 470, y: 690, w: 230, h: 60, colore: '#7a3b2b', bordo: '#d9a85a', motivo: '#62301f', scritta: 'BENVENUTI' },
    { forma: 'tondo', x: 1700, y: 1250, r: 60, colore: '#3d4148', bordo: '#2a2d31', motivo: '#4a4f55' },   // tombino
  ],
  ombre: [
    { x: 180, y: 180, w: 200, h: 140, alfa: 0.2 }, { x: 800, y: 180, w: 200, h: 140, alfa: 0.2 },
    { x: 490, y: 490, w: 200, h: 140, alfa: 0.2 }, { x: 1400, y: 340, w: 520, h: 110, alfa: 0.25 },
  ],
  luci: [['Sala', 120, 320, 120, 460], ['Sala', 760, 960, 120, 460], ['Cortile', 1330, 2030, 60, 480]],
  lampadine: [[1850, 200, 260, '#ff8a3d']],                  // il bagliore del forno
  sporco: 'pizzeria',
  tane: [
    [100, 60], [600, 60], [1150, 60], [1620, 140], [2030, 220], [1330, 620],
    [60, 860], [2020, 860], [160, 1050], [780, 1430], [1000, 1430], [1350, 1430], [2030, 1430], [1500, 1060],
  ],
  partenza: { x: 1040, y: 860 },
  frigo: { x: 1450, y: 140 },
  npc: [
    ['signora', 900, 420], ['marpione', 1120, 520],
    ['operaio', 1380, 1120, 340, 0], ['capocantiere', 1500, 1290],
    ['dottore', 1300, 860],
  ],
  decorazioni: {
    formiche: [[160, 1340, 40, 1120], [1900, 1100, 2040, 1300]],
    mosche: [[1900, 1100, 70], [1950, 1150, 50], [700, 300, 60]],
    gocce: [[1070, 1050]],
  },
};

// ---------------------------------------------------------------------------------------------
// CANTINA (più buia, si vede meno lontano)
//  +----------+-------------+-----------+
//  |  Scale   =    Vini     |  Caldaia  |
//  +---  ----+----  -------+----  -----+
//  |              Corridoio              |
//  +----  -------+------  ------  ------+
//  |  Ripostiglio =        Garage        |   sotto l'auto ci si può infilare
//  +--------------+----------------------+
const cantina = {
  nome: 'Cantina',
  descrizione: 'botti, caldaia e un garage con l\'auto: è buio, si vede poco',
  larghezza: 2200,
  altezza: 1600,
  ambiente: { raggio: 470, buio: 0.88 },
  stanze: [
    { nome: 'Scale', x: 0, y: 0, w: 640, h: 620, pavimento: 'pietra' },
    { nome: 'Cantina dei vini', x: 640, y: 0, w: 860, h: 620, pavimento: 'pietra', tinta: ['#7a3040', 0.05] },
    { nome: 'Locale caldaia', x: 1500, y: 0, w: 700, h: 620, pavimento: 'cemento', tinta: ['#ff8a3d', 0.04] },
    { nome: 'Corridoio', x: 0, y: 620, w: 2200, h: 220, pavimento: 'cemento' },
    { nome: 'Ripostiglio', x: 0, y: 840, w: 980, h: 760, pavimento: 'cemento' },
    { nome: 'Garage', x: 980, y: 840, w: 1220, h: 760, pavimento: 'asfalto', parete: 'intonaco', decoriMuro: ['graffito', 'griglia', 'crepa', 'umidita', 'presa'] },
  ],
  muri: (o, v, T, E, L, A) => [
    ...o(620, E, L - E, [[260, 400], [960, 1100], [1760, 1900]], T),
    ...o(840, E, L - E, [[380, 520], [1240, 1400], [1900, 2040]], T),
    ...v(640, E, 620 - T / 2, [[200, 330]], T),
    ...v(1500, E, 620 - T / 2, [], T),
    ...v(980, 840 + T / 2, A - E, [[1100, 1240]], T),
  ],
  mobili: [
    ['scala', 40, 26, 260, 170],
    ['scaffale', 760, 120, 320, 36], ['scaffale', 760, 380, 320, 36],
    ['caldaia', 1900, 26, 200, 120],
    ['cassa', 1560, 380, 110, 80, 'ATTREZZI'], ['cassa', 1560, 470, 110, 80],
    ['cassa', 100, 1000, 120, 90, 'NATALE'], ['cassa', 240, 1000, 120, 90, 'VECCHIE FOTO'], ['cassa', 100, 1400, 120, 90, 'FRAGILE'],
    ['scaffale', 760, 900, 40, 300],
    ['frigorifero', 520, 862, 200, 64],
    ['bancone', 2000, 862, 170, 60],
  ],
  ostacoli: [
    ['botte', 1220, 210], ['botte', 1390, 220], ['botte', 1300, 470],
    ['bottiglia', 900, 520], ['bottiglia', 960, 545], ['bottiglia', 1030, 515],
    ['barattolo', 1750, 300], ['barattolo', 1800, 340],
    ['sacco', 420, 1300], ['barattolo', 600, 1480], ['bottone', 300, 1250],
    ['ruota', 1320, 1080], ['ruota', 1780, 1080], ['ruota', 1320, 1300], ['ruota', 1780, 1300],
    ['bidone', 2100, 1500], ['bidone', 2010, 1530],
  ],
  tappeti: [
    { forma: 'tondo', x: 1550, y: 1190, r: 110, colore: '#141414', bordo: '#141414', motivo: '#141414', alfa: 0.55 },   // olio
    { forma: 'tondo', x: 1200, y: 1450, r: 60, colore: '#141414', bordo: '#141414', motivo: '#141414', alfa: 0.45 },
  ],
  ombre: [
    { x: 1270, y: 1040, w: 560, h: 300, alfa: 0.5 },          // sotto l'auto
    { x: 740, y: 100, w: 360, h: 340, alfa: 0.15 },
  ],
  luci: [['Cantina dei vini', 1300, 1380, 70, 300], ['Garage', 1500, 1720, 90, 520]],
  lampadine: [[320, 330, 230, '#ffd27a'], [1850, 330, 230, '#ffd27a'], [500, 1200, 250, '#ffd27a'], [1600, 1000, 220, '#ffd27a']],
  sporco: 'cantina',
  tane: [
    [400, 60], [560, 500], [700, 300], [1450, 60], [1560, 300], [2150, 250],
    [60, 700], [2150, 730], [60, 1100], [900, 1550], [1050, 1550], [2150, 1100], [1600, 1550],
  ],
  partenza: { x: 1100, y: 730 },
  frigo: { x: 620, y: 960 },
  npc: [
    ['signora', 900, 270], ['marpione', 1120, 330],
    ['operaio', 1100, 1480, 620, 0], ['capocantiere', 1450, 1550],
    ['dottore', 1700, 730],
  ],
  decorazioni: {
    formiche: [[300, 1250, 60, 1500], [1150, 300, 1450, 560]],
    mosche: [[320, 250, 45], [1850, 250, 45], [500, 1120, 50], [1600, 930, 40]],       // falene alle lampadine
    gocce: [[1950, 200], [1320, 560]],
  },
};

export const MAPPE = { appartamento, pizzeria, cantina };
