// Negozio tra le ondate (soldi della partita) e potenziamenti permanenti (salvadanaio).
// Qui solo la logica: cosa si può comprare, a che prezzo, e cosa succede. L'aspetto è in interfaccia.js.

import { CONFIG } from './config.js';
import { creaArma } from './armi.js';
import { creaAlleato } from './alleati.js';
import { salvaProfilo } from './salvataggio.js';
import { suono } from './audio.js';

// ---------------- negozio tra le ondate ----------------

// Ritorna [{ id, nome, descrizione, prezzo, icona, disponibile, motivo }]
// g = chi compra (di solito il giocatore di questo schermo; nel co-op l'host compra per gli ospiti)
export function vociNegozio(stato, g = stato.mondo.giocatore) {
  const N = CONFIG.negozio;
  const voci = [];
  const aggiungi = (id, nome, descrizione, prezzo, icona, ok = true, motivo = '') =>
    voci.push({ id, nome, descrizione, prezzo, icona, disponibile: ok && g.soldi >= prezzo, motivo: ok ? '' : motivo });

  aggiungi('stimpack', 'Stimpack', `+${CONFIG.stimpack.cura} vita`, N.stimpack, 'stimpack',
    g.vita < g.vitaMax, 'vita già piena');
  aggiungi('giubbotto', 'Giubbotto antiproiettile', `+${N.giubbotto.punti} protezione`, N.giubbotto.prezzo, 'giubbotto',
    g.armatura < g.armaturaMax, 'giubbotto al massimo');
  const inMano = CONFIG.armi[g.arma.tipo];
  aggiungi('munizioni', 'Munizioni', `+${(inMano.munizioniScatola || 0) * 2} colpi per ${inMano.nome}`, N.munizioni, 'munizioni',
    g.arma.tipo !== 'fionda', 'la fionda non ne ha bisogno');
  aggiungi('granate', 'Granate', `+${N.granate.quante} granate`, N.granate.prezzo, 'granate',
    g.granate < CONFIG.granate.massimo, 'tasche piene');
  aggiungi('mine', 'Mine', `+${N.mine.quante} mine`, N.mine.prezzo, 'mine',
    g.mine < CONFIG.mine.massimo, 'tasche piene');
  if (stato.modalita === 'tane') {
    aggiungi('c4', 'C4', `+${N.c4.quante} carica: chiude le tane`, N.c4.prezzo, 'c4',
      g.c4 < CONFIG.c4.massimo, 'tasche piene');
  }
  for (const [tipo, prezzo] of Object.entries(N.armi)) {
    const A = CONFIG.armi[tipo];
    aggiungi(`arma:${tipo}`, A.nome, `${A.colpi} colpi`, prezzo, `arma:${tipo}`,
      g.arma.tipo !== tipo, 'ce l\'hai già in mano');
  }
  // armi corpo a corpo: restano per tutta la partita (si usano col tasto destro / pulsante)
  for (const [tipo, prezzo] of Object.entries(N.mischia)) {
    const M = CONFIG.mischia[tipo];
    const giaPresa = g.mischia === tipo || (tipo === 'spada' && g.mischia === 'laser');
    aggiungi(`mischia:${tipo}`, M.nome, `corpo a corpo: ${M.danno} di danno${M.respinge ? ', para i colpi' : ''}`, prezzo,
      `mischia:${tipo}`, !giaPresa, g.mischia === tipo ? 'ce l\'hai già' : 'hai già di meglio');
  }
  const attivo = stato.mondo.alleati.some((a) => !a.morto) || stato.aiutanteInArrivo;
  aggiungi('aiutante', `Aiutante: ${CONFIG.alleato.nome}`, `ti copre per ${CONFIG.alleato.durata} secondi col mitra`,
    N.aiutante, 'aiutante', !attivo, 'è già con te');
  return voci;
}

// L'aiutante comprato arriva all'inizio dell'ondata successiva (così non spreca tempo in pausa)
export function compra(stato, id, g = stato.mondo.giocatore) {
  const voce = vociNegozio(stato, g).find((v) => v.id === id);
  if (!voce || !voce.disponibile) return false;
  const N = CONFIG.negozio;
  g.soldi -= voce.prezzo;

  if (id === 'stimpack') g.vita = Math.min(g.vitaMax, g.vita + CONFIG.stimpack.cura);
  else if (id === 'giubbotto') g.armatura = Math.min(g.armaturaMax, g.armatura + N.giubbotto.punti);
  else if (id === 'munizioni') g.arma.colpi += (CONFIG.armi[g.arma.tipo].munizioniScatola || 0) * 2;
  else if (id === 'granate') g.granate = Math.min(CONFIG.granate.massimo, g.granate + N.granate.quante);
  else if (id === 'mine') g.mine = Math.min(CONFIG.mine.massimo, g.mine + N.mine.quante);
  else if (id === 'c4') g.c4 = Math.min(CONFIG.c4.massimo, g.c4 + N.c4.quante);
  // l'aiutante: con le ondate arriva all'ondata dopo; nella modalità tane arriva subito
  else if (id === 'aiutante') { if (stato.modalita === 'tane') creaAlleato(stato.mondo, g); else stato.aiutanteInArrivo = g; }
  else if (id.startsWith('arma:')) g.arma = creaArma(id.slice(5));
  else if (id.startsWith('mischia:')) g.mischia = id.slice(8);
  if (g === stato.mondo.giocatore) suono('acquisto');
  return true;
}

// chiamata da partita.js quando parte l'ondata
export function consegnaAiutante(stato) {
  if (!stato.aiutanteInArrivo) return;
  const padrone = stato.aiutanteInArrivo;
  stato.aiutanteInArrivo = null;
  creaAlleato(stato.mondo, padrone);
}

// ---------------- potenziamenti permanenti ----------------

export function vociPotenziamenti(profilo) {
  const P = CONFIG.potenziamenti;
  const voci = [];
  for (const chiave of ['vita', 'giubbotto', 'granate', 'mine']) {
    const p = P[chiave];
    const livello = profilo.livelli[chiave];
    const max = livello >= p.costi.length;
    const prezzo = max ? 0 : p.costi[livello];
    voci.push({
      id: `liv:${chiave}`, nome: p.nome, descrizione: p.descrizione, icona: chiave,
      livello, livelli: p.costi.length, prezzo,
      disponibile: !max && profilo.salvadanaio >= prezzo, motivo: max ? 'al massimo' : '',
    });
  }
  for (const [tipo, prezzo] of Object.entries(P.armiIniziali)) {
    const sbloccata = profilo.armiSbloccate.includes(tipo);
    voci.push({
      id: `arma:${tipo}`, nome: `Parti con: ${CONFIG.armi[tipo].nome}`, descrizione: 'sblocca come arma iniziale',
      icona: `arma:${tipo}`, prezzo: sbloccata ? 0 : prezzo,
      disponibile: !sbloccata && profilo.salvadanaio >= prezzo, motivo: sbloccata ? 'sbloccata' : '',
    });
  }
  return voci;
}

export function compraPotenziamento(profilo, id) {
  const voce = vociPotenziamenti(profilo).find((v) => v.id === id);
  if (!voce || !voce.disponibile) return false;
  profilo.salvadanaio -= voce.prezzo;
  if (id.startsWith('liv:')) profilo.livelli[id.slice(4)]++;
  else if (id.startsWith('arma:')) {
    const tipo = id.slice(5);
    profilo.armiSbloccate.push(tipo);
    profilo.armaIniziale = tipo;               // appena sbloccata, la scegli subito
  }
  salvaProfilo(profilo);
  suono('acquisto');
  return true;
}

// Applica i potenziamenti al giocatore di una nuova partita
export function applicaPotenziamenti(g, profilo) {
  const P = CONFIG.potenziamenti;
  const L = profilo.livelli;
  g.vitaMax += L.vita * P.vita.valore;
  g.vita = g.vitaMax;
  g.armatura = Math.min(g.armaturaMax, L.giubbotto * P.giubbotto.valore);
  g.granate += L.granate * P.granate.valore;
  g.mine += L.mine * P.mine.valore;
  if (profilo.armaIniziale !== 'fionda' && profilo.armiSbloccate.includes(profilo.armaIniziale)) {
    g.arma = creaArma(profilo.armaIniziale);
  }
}
