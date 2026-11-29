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
];
