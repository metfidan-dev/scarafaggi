// Dati che restano tra una partita e l'altra (localStorage del browser):
// salvadanaio, livelli dei potenziamenti, armi iniziali sbloccate e scelta, record.

const CHIAVE = 'scarafaggi.profilo.v1';

function vuoto() {
  return {
    salvadanaio: 0,
    livelli: { vita: 0, giubbotto: 0, granate: 0, mine: 0 },
    armiSbloccate: ['fionda'],
    armaIniziale: 'fionda',
    modalita: 'ondate',                      // ultima modalità scelta nel menu
    mappa: 'appartamento',                   // ultimo ambiente scelto
    record: { punteggio: 0, ondata: 0, uccisi: 0 },
    recordTane: { punteggio: 0, vittorie: 0, tempoMigliore: 0 },
    recordPercorso: { punteggio: 0, vittorie: 0, tempoMigliore: 0 },
    livelloPercorso: 0,                      // livello del Percorso scelto (0 = il primo)
    percorsoSbloccati: 1,                    // quanti livelli si possono giocare (si sbloccano finendo il precedente)
    aspetto: { colore: 'marrone', tipo: 'classico' },   // il proprio scarafaggio (aspetto.js)
    partite: 0,
  };
}

export function caricaProfilo() {
  try {
    const dati = JSON.parse(localStorage.getItem(CHIAVE));
    if (!dati) return vuoto();
    // unisce con i valori predefiniti (campi aggiunti in versioni successive)
    const base = vuoto();
    return {
      ...base,
      ...dati,
      livelli: { ...base.livelli, ...dati.livelli },
      record: { ...base.record, ...dati.record },
      recordTane: { ...base.recordTane, ...dati.recordTane },
      recordPercorso: { ...base.recordPercorso, ...dati.recordPercorso },
      aspetto: { ...base.aspetto, ...dati.aspetto },
    };
  } catch {
    return vuoto();
  }
}

export function salvaProfilo(profilo) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(profilo));
  } catch {
    // memoria piena o navigazione privata: pazienza, si gioca lo stesso
  }
}
