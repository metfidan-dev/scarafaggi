// Aspetto del proprio scarafaggio (scelto nel menu o nella sala d'attesa del co-op):
// colore della corazza + tipo (vestiti e accessori). Solo estetica: nessun tipo è più forte.
// profilo.aspetto = { colore, tipo }; viaggia nel co-op ed è controllato con aspettoValido().

// Palette della corazza: sostituisce i colori "marroni" di disegnoScarafaggio.js (COL)
export const COLORI_CORAZZA = {
  marrone: {
    nome: 'Marrone', campione: '#8a4b22',
    corpo: '#8a4b22', corpoLuce: '#c27a3c', corpoOmbra: '#4f2810', testa: '#7e4220', palpebra: '#80431f',
    ala: '#6e3818', alaLuce: '#a9612e', zampa: '#5e3214', zampaLuce: '#8a5226', antenna: '#3a1c0a',
    pronotoA: '#9a5528', pronotoB: '#5a2d12', scuro: '#5a2d12',
  },
  nero: {
    nome: 'Nero', campione: '#3a2a22',
    corpo: '#3a2a22', corpoLuce: '#7a6252', corpoOmbra: '#140c08', testa: '#35261e', palpebra: '#3c2c24',
    ala: '#2a1d17', alaLuce: '#5e4a3e', zampa: '#2a1e18', zampaLuce: '#5a463c', antenna: '#140c08',
    pronotoA: '#4a382e', pronotoB: '#1c120c', scuro: '#1c120c',
  },
  rosso: {
    nome: 'Rosso', campione: '#9a3422',
    corpo: '#9a3422', corpoLuce: '#d8684a', corpoOmbra: '#4e140a', testa: '#8a2e1e', palpebra: '#8e3020',
    ala: '#7a2616', alaLuce: '#bc4c30', zampa: '#5e1e12', zampaLuce: '#9a3a24', antenna: '#3a0e06',
    pronotoA: '#a8402a', pronotoB: '#5a1a0e', scuro: '#5a1a0e',
  },
  dorato: {
    nome: 'Dorato', campione: '#c08a2a',
    corpo: '#b8862e', corpoLuce: '#f0c86a', corpoOmbra: '#6a4810', testa: '#a87828', palpebra: '#aa7a2a',
    ala: '#9a6c1e', alaLuce: '#dcae4e', zampa: '#7a5418', zampaLuce: '#b8862e', antenna: '#4a300a',
    pronotoA: '#c8963a', pronotoB: '#7a5414', scuro: '#6a4810',
  },
  verde: {
    nome: 'Verde', campione: '#4f7a2e',
    corpo: '#4f7a2e', corpoLuce: '#8ab85a', corpoOmbra: '#223a10', testa: '#466e28', palpebra: '#4a7028',
    ala: '#3c5e22', alaLuce: '#6e9a44', zampa: '#2e4a1a', zampaLuce: '#58803a', antenna: '#16260a',
    pronotoA: '#5a8a34', pronotoB: '#2a4414', scuro: '#2a4414',
  },
  blu: {
    nome: 'Blu', campione: '#2e5a9a',
    corpo: '#2e5a9a', corpoLuce: '#6a9ad8', corpoOmbra: '#122a4e', testa: '#2a5290', palpebra: '#2c5492',
    ala: '#24487c', alaLuce: '#4e7cba', zampa: '#1c3660', zampaLuce: '#3e6aa6', antenna: '#0c1a30',
    pronotoA: '#3a6aa8', pronotoB: '#163058', scuro: '#163058',
  },
};

// Tipi: vestiti e accessori. maglia = colore della maglia (nel co-op uno diverso per giocatore)
export const TIPI_SCARAFAGGIO = {
  classico: { nome: 'Classico', costume: (maglia) => ({ maglia: 'canottiera', colore: maglia }) },
  tamarro: {
    nome: 'Tamarro',
    costume: (maglia) => ({ maglia: 'tuta', colore: maglia && maglia !== '#eee7d7' ? maglia : '#2e6bd1', cappellino: '#1d1d22', occhiali: true, catenina: true }),
  },
  diva: { nome: 'Diva', costume: (maglia) => ({ maglia: 'canottiera', colore: maglia, fiocco: '#d9342b', ciglia: true, collana: true }) },
};

export const ASPETTO_BASE = { colore: 'marrone', tipo: 'classico' };

// Dati arrivati dalla rete o da un vecchio salvataggio: solo valori conosciuti
export function aspettoValido(a) {
  return {
    colore: COLORI_CORAZZA[a?.colore] ? a.colore : ASPETTO_BASE.colore,
    tipo: TIPI_SCARAFAGGIO[a?.tipo] ? a.tipo : ASPETTO_BASE.tipo,
  };
}

// Il costume da dare a creaScarafaggio(): vestiti del tipo + colore della corazza (costume.tinta)
export function costumePer(aspetto, coloreMaglia) {
  const a = aspettoValido(aspetto);
  return { ...TIPI_SCARAFAGGIO[a.tipo].costume(coloreMaglia), tinta: a.colore };
}
