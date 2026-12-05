// Livelli della modalità "Percorso" (piattaforme 2D, vista di lato).
// Ogni livello è fatto di SEZIONI affiancate da sinistra a destra; ogni sezione è un elenco di righe
// (dall'alto in basso) di caratteri, uno per piastrella (CONFIG.percorso.piastrella pixel):
//
//   ' ' vuoto           '#' mobile/pavimento (solido)      '=' mensola (ci si sale da sotto)
//   'B' scatola di fiammiferi (solida)                       '?' zolletta di zucchero: colpiscila di
//   '!' zolletta con dentro un cuore                             testa e ne esce una briciola d'oro
//   'o' briciola d'oro   'h' cuore   '^' puntine da disegno (fanno male)
//   'r' rivale che cammina avanti e indietro    'p' rivale con la pistola (sta fermo e spara)
//   'S' partenza   'C' punto di ripartenza (tappo con la bandierina)   'F' traguardo (la zuccheriera)
//
// I personaggi (S, r, p, C, F) si mettono nella riga subito SOPRA al pavimento: ci stanno in piedi.
//
// Dal livello 2 in poi:
//   '~' acqua (vasca, vino): ci cadi = vita persa          'M' piattaforma mobile (va avanti e indietro)
//   '*' fornello: a tempo si accende e scotta               'm' rivale col mitra (raffiche da 3)
//   'u' rivale saltatore (saltella: più difficile da schiacciare)
// difficolta: { velocita, pausa, vita } = moltiplicatori per i rivali (più veloci, sparano più spesso) e vita in più.
//
// Aiuti per scrivere le sezioni senza contare gli spazi (12 righe x 20 colonne, pavimento nelle righe 10-11):
//   R([col, 'testo'], ...) = una riga con i testi messi a quelle colonne
//   S({ riga: R(...) }, buchi, traguardo) = una sezione; buchi = [[da, a, ' ' o '~']] nel pavimento;
//   traguardo = true mette il muro di fondo nell'ultima colonna

const LARGA = 20;
const R = (...pezzi) => {
  const a = Array(LARGA).fill(' ');
  for (const [c, s] of pezzi) for (let i = 0; i < s.length; i++) a[c + i] = s[i];
  return a.join('');
};
const S = (righe, buchi = [], traguardo = false) => {
  const suolo = Array(LARGA).fill('#');
  for (const [da, a, ch = ' '] of buchi) for (let c = da; c <= a; c++) suolo[c] = ch;
  const out = [];
  for (let r = 0; r < 12; r++) {
    let riga = r >= 10 ? suolo.join('') : (righe[r] || ' '.repeat(LARGA));
    if (traguardo && r < 10) riga = riga.slice(0, LARGA - 1) + '#';
    out.push(riga);
  }
  return out;
};

export const LIVELLI = [
  {
    id: 'cucina',
    nome: 'La cucina',
    tema: 'cucina',
    sezioni: [
      // 1. partenza: si impara a correre e saltare
      [
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '         o o o      ',
        '                    ',
        '        =====       ',
        '  S             r   ',
        '####################',
        '####################',
      ],
      // 2. zollette da colpire, scatole da saltare, il primo pistolero
      [
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '      ?   ?         ',
        '                    ',
        '   oo          oo   ',
        '                    ',
        '   BB    p     BB   ',
        '####################',
        '####################',
      ],
      // 3. il primo buco (con una mensola sopra)
      [
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '          o o       ',
        '        =====       ',
        '                    ',
        '     r              ',
        '##########   #######',
        '##########   #######',
      ],
      // 4. tappeto di puntine: si passa sulle mensole a scala
      [
        '                    ',
        '                    ',
        '                    ',
        '                o   ',
        '              ===   ',
        '                    ',
        '          ===       ',
        '                    ',
        '      ===           ',
        '   ^^^^^^^^^^^^^    ',
        '####################',
        '####################',
      ],
      // 5. punto di ripartenza e due pistoleri dietro le scatole
      [
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '    o o o           ',
        '                    ',
        '                    ',
        ' C     B  p    B  p ',
        '####################',
        '####################',
      ],
      // 6. buco grande da attraversare sulle mensole
      [
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '    ?     !         ',
        '                    ',
        '         o   o      ',
        '        ===   ===   ',
        '  r                 ',
        '#######        #####',
        '#######        #####',
      ],
      // 7. corsa finale, un cuore in alto
      [
        '                    ',
        '                    ',
        '                    ',
        '                    ',
        '         h          ',
        '        ===         ',
        '                    ',
        '                    ',
        '    ===       ===   ',
        '  r    r     p      ',
        '####################',
        '####################',
      ],
      // 8. la zuccheriera: traguardo
      [
        '                   #',
        '                   #',
        '                   #',
        '                   #',
        '                   #',
        '                   #',
        '  o o o o          #',
        '                   #',
        '                   #',
        '              F    #',
        '####################',
        '####################',
      ],
    ],
  },

  // ---------------- 2. IL BAGNO: acqua della vasca, saponette che galleggiano, il mitragliere ----------------
  {
    id: 'bagno',
    nome: 'Il bagno',
    tema: 'bagno',
    difficolta: { velocita: 1.1, pausa: 0.9 },
    sezioni: [
      S({ 6: R([9, 'o o o']), 8: R([8, '=====']), 9: R([2, 'S'], [15, 'r']) }),
      // prima pozza d'acqua: si salta
      S({ 7: R([8, 'o o']), 9: R([4, 'r'], [15, 'p']) }, [[7, 9, '~']]),
      // vasca larga: si passa sulla saponetta che va avanti e indietro
      S({ 6: R([8, 'o'], [12, 'o']), 9: R([9, 'M']) }, [[4, 14, '~']]),
      // ripartenza, mensole e il primo mitragliere
      S({ 5: R([13, 'o o']), 6: R([12, '====']), 8: R([6, '===']), 9: R([1, 'C'], [5, 'B'], [10, 'm'], [17, 'r']) }),
      // due saponette sfasate: si passa dall'una all'altra
      S({ 6: R([4, 'o o'], [13, 'o o']), 9: R([5, 'M'], [13, 'M']) }, [[2, 17, '~']]),
      // isolotti tra le pozze
      S({ 7: R([10, 'o']), 8: R([9, '===']), 9: R([3, 'p'], [10, 'r'], [16, 'r']) }, [[6, 8, '~'], [12, 14, '~']]),
      // scaletta di mensole sopra al mitragliere
      S({ 3: R([15, 'o']), 4: R([13, '====']), 6: R([8, '====']), 8: R([4, '====']), 9: R([2, 'r'], [10, 'm'], [17, 'B']) }),
      S({ 6: R([2, 'o o o o']), 9: R([14, 'F']) }, [], true),
    ],
  },

  // ---------------- 3. LA PIZZERIA: fornelli a tempo e rivali saltatori ----------------
  {
    id: 'pizzeria',
    nome: 'La pizzeria',
    tema: 'pizzeria',
    difficolta: { velocita: 1.2, pausa: 0.85 },
    sezioni: [
      S({ 6: R([9, 'o o o']), 8: R([8, '=====']), 9: R([2, 'S'], [13, 'u']) }),
      // i primi fornelli: si passano quando sono spenti (o si saltano)
      S({ 7: R([5, 'o'], [10, 'o']), 9: R([4, '*'], [9, '*'], [15, 'p']) }),
      // due buchi con un isolotto
      S({ 6: R([9, 'o o']), 7: R([8, '====']), 9: R([2, 'u']) }, [[5, 7], [10, 12]]),
      // ripartenza: fornelli sotto le mensole
      S({ 6: R([10, '===']), 8: R([5, '==='], [15, '===']), 9: R([1, 'C'], [5, '***'], [10, 'm'], [14, '***']) }),
      // la pala della pizza fa da ponte sul buco
      S({ 6: R([8, 'o'], [12, 'o']), 9: R([9, 'M']) }, [[4, 14]]),
      // saltatori e pistoleri dietro le scatole
      S({ 7: R([4, 'o o o o o o']), 9: R([2, 'u'], [6, 'B'], [8, 'p'], [11, 'u'], [16, 'B'], [17, 'p']) }),
      // campo di fornelli: si passa sopra le mensole
      S({ 6: R([4, 'o'], [11, 'o']), 8: R([3, '==='], [10, '===']), 9: R([3, '***'], [10, '***'], [17, '**']) }),
      S({ 6: R([2, 'o o o o']), 9: R([14, 'F']) }, [], true),
    ],
  },

  // ---------------- 4. LA CANTINA: buia, tutto insieme, rivali più tosti ----------------
  {
    id: 'cantina',
    nome: 'La cantina',
    tema: 'cantina',
    difficolta: { velocita: 1.3, pausa: 0.75, vita: 1 },
    sezioni: [
      S({ 6: R([9, 'o o o']), 8: R([8, '=====']), 9: R([2, 'S'], [10, 'u'], [16, 'p']) }),
      S({ 7: R([5, 'o'], [14, 'o']), 9: R([3, 'u'], [9, 'p'], [16, 'r']) }, [[5, 7], [11, 13]]),
      // ripartenza e due mitraglieri dietro le casse
      S({ 6: R([5, 'o o o']), 9: R([1, 'C'], [5, 'B'], [8, 'm'], [13, 'B'], [16, 'm']) }),
      // due tavole sfasate sopra il vino
      S({ 6: R([4, 'o o'], [13, 'o o']), 9: R([5, 'M'], [13, 'M']) }, [[2, 17, '~']]),
      // saltatori tra i fornelli
      S({ 7: R([3, 'o'], [7, 'o'], [11, 'o'], [15, 'o']), 9: R([2, 'u'], [5, '*'], [8, 'u'], [11, '*'], [14, 'u'], [17, '*']) }),
      // si sale: in cima alla mensola c'è un mitragliere
      S({ 3: R([16, 'o']), 4: R([14, '====']), 5: R([9, 'm']), 6: R([7, '=====']), 8: R([3, '====']), 9: R([2, 'r'], [14, 'r']) }),
      // seconda ripartenza e fuoco incrociato
      S({ 7: R([9, '===']), 9: R([1, 'C'], [5, 'p'], [10, 'B'], [15, 'p']) }),
      // tavola mobile sul buco, fornelli all'arrivo
      S({ 6: R([9, 'o o']), 9: R([9, 'M'], [16, '**']) }, [[4, 14]]),
      S({ 6: R([2, 'o o o o']), 9: R([14, 'F']) }, [], true),
    ],
  },

  // ---------------- 5. IL TETTO DI NOTTE: il gran finale ----------------
  {
    id: 'tetto',
    nome: 'Il tetto',
    tema: 'tetto',
    difficolta: { velocita: 1.4, pausa: 0.65, vita: 1 },
    sezioni: [
      S({ 6: R([8, 'o o o']), 8: R([7, '=====']), 9: R([2, 'S'], [11, 'u'], [16, 'r']) }),
      // buchi tra le tegole e saltatori
      S({ 9: R([3, 'u'], [10, 'u'], [16, 'u']) }, [[6, 7], [12, 13]]),
      // mitragliere dietro il comignolo, pistolero sulla grondaia
      S({ 5: R([12, 'p']), 6: R([10, '=====']), 9: R([4, 'B'], [8, 'm'], [16, 'B']) }),
      // due tegole volanti sopra il vuoto
      S({ 6: R([4, 'o o'], [13, 'o o']), 9: R([5, 'M'], [13, 'M']) }, [[2, 17]]),
      // prima ripartenza
      S({ 9: R([1, 'C'], [4, 'u'], [7, '*'], [10, 'r'], [13, '*'], [16, 'u']) }),
      // sotto c'è il vuoto: si passa solo dalle grondaie (con un mitragliere a metà)
      S({ 3: R([17, 'o']), 4: R([14, '====']), 5: R([10, 'm']), 6: R([8, '=====']), 8: R([4, '===']) }, [[3, 16]]),
      // una tegola volante; dall'altra parte ti aspetta un pistolero (davanti, così lo vedi)
      S({ 9: R([2, 'r'], [9, 'M'], [18, 'p']) }, [[5, 14]]),
      // seconda ripartenza: fornelli, mitraglieri e un saltatore
      S({ 7: R([6, '==='], [14, '===']), 9: R([1, 'C'], [4, 'm'], [6, '***'], [11, 'u'], [14, '***'], [19, 'm']) }),
      // corsa finale tra i buchi
      S({ 6: R([3, 'o'], [6, 'o'], [9, 'o'], [12, 'o'], [15, 'o']), 9: R([2, 'u'], [7, 'u'], [11, 'u'], [17, 'u']) }, [[5, 6], [12, 13]]),
      S({ 4: R([8, 'h']), 5: R([7, '===']), 9: R([14, 'F']) }, [], true),
    ],
  },
];
