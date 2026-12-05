// Modalità "Percorso": piattaforme 2D viste di lato. Si corre, si salta e si spara solo in avanti.
// Logica pura (niente disegno né input): la usano main.js (via partita.js) e dev/percorso.html.
//
// Coordinate: x a destra, y in basso; ogni personaggio ha x = centro, y = PIEDI.
// Il livello è una griglia di caratteri (livelli.js); le collisioni sono rettangolo contro piastrelle,
// prima in orizzontale e poi in verticale.
//
// Comando: { x: -1..1, salta: tenuto, spara: tenuto }.

import { CONFIG } from './config.js';
import { LIVELLI } from './livelli.js';
import { creaScarafaggio, animaScarafaggio } from './scarafaggio.js';
import { creaArma } from './armi.js';
import { creaCamera } from './camera.js';
import { suono, impostaAscoltatore } from './audio.js';
import { aggiungiTesto, aggiornaTesti } from './testi.js';
import { festeggia, aggiornaFeste } from './festa.js';
import { costumePer } from './aspetto.js';

const SOLIDI = new Set(['#', 'B', '?', '!', 'x']);          // x = zolletta già colpita
const ENTITA = new Set(['o', 'h', 'r', 'p', 'm', 'u', 'M', 'S', 'C', 'F']);
const caso = (a, b) => a + Math.random() * (b - a);
const avvicina = (v, meta, passo) => (v < meta ? Math.min(meta, v + passo) : Math.max(meta, v - passo));
const COMANDO_FERMO = { x: 0, salta: false, spara: false };

// ---------------- livello ----------------

export function caricaLivello(dati) {
  const righe = dati.sezioni[0].length;
  const griglia = Array.from({ length: righe }, () => []);
  const entita = [];
  for (const sezione of dati.sezioni) {
    const larga = Math.max(...sezione.map((r) => r.length));
    const c0 = griglia[0].length;
    for (let r = 0; r < righe; r++) {
      const riga = (sezione[r] || '').padEnd(larga, ' ');
      for (let k = 0; k < larga; k++) {
        const ch = riga[k];
        if (ENTITA.has(ch)) { entita.push({ ch, c: c0 + k, r }); griglia[r].push(' '); } else griglia[r].push(ch);
      }
    }
  }
  return { griglia, righe, colonne: griglia[0].length, entita };
}

function tile(mappa, c, r) {
  if (r < 0 || r >= mappa.righe) return ' ';
  if (c < 0 || c >= mappa.colonne) return '#';              // bordi del livello: muro
  return mappa.griglia[r][c];
}
const solido = (mappa, c, r) => SOLIDI.has(tile(mappa, c, r));

// ---------------- creazione ----------------

const COSTUMI_RIVALI = {
  camminatore: () => ({ maglia: 'tuta', colore: ['#8a5a2b', '#b5651d'][Math.floor(Math.random() * 2)], casco: true }),
  pistolero: () => ({ maglia: 'tuta', colore: ['#2e6bd1', '#2f9e5b', '#d1792e'][Math.floor(Math.random() * 3)], cappellino: '#c0392b', occhiali: Math.random() < 0.5 }),
  mitragliere: () => ({ maglia: 'tuta', colore: ['#2b2b2f', '#7d3fc4'][Math.floor(Math.random() * 2)], occhiali: true, cappellino: '#1d1d22' }),
  saltatore: () => ({ maglia: 'tuta', colore: '#2f9e5b', cappellino: '#f1c40f' }),
};
const ARMA_RIVALE = { camminatore: 'pala', pistolero: 'pistola', mitragliere: 'mitra', saltatore: 'pala' };
const SPARANO = new Set(['pistolero', 'mitragliere']);

// diff = difficoltà del livello: { velocita, pausa, vita } (moltiplicatori e vita in più)
function creaRivale(tipo, x, y, diff = {}) {
  const R = CONFIG.percorso.rivali[tipo];
  const n = creaScarafaggio(x, y, {
    squadra: 'nemici', vita: R.vita + (diff.vita || 0), arma: ARMA_RIVALE[tipo], costume: COSTUMI_RIVALI[tipo](),
  });
  n.tipo = tipo;
  n.verso = -1;
  n.dir = -1;
  n.diff = { velocita: diff.velocita || 1, pausa: diff.pausa || 1 };
  n.timer = caso(...(R.pausa || R.ogni || [1, 2])) * n.diff.pausa;
  n.colpiRaffica = 0;
  n.mezza = CONFIG.percorso.ingombro.mezzaLarghezza;
  n.alto = CONFIG.percorso.ingombro.altezza;
  n.terra = false;
  return n;
}

export function nuovoPercorso(aiuti = { mosso: true, sparato: true }, profilo = null, indice = 0) {
  const P = CONFIG.percorso;
  const T = P.piastrella;
  indice = Math.max(0, Math.min(LIVELLI.length - 1, indice | 0));
  const dati = LIVELLI[indice];
  const lv = caricaLivello(dati);
  const mappa = {
    id: dati.id, nome: dati.nome, tema: dati.tema, numero: indice + 1,
    griglia: lv.griglia, righe: lv.righe, colonne: lv.colonne,
    larghezza: lv.colonne * T, altezza: lv.righe * T,
    latoCortoVisibile: P.latoCortoVisibile, anticipo: P.anticipo,
    urti: [],                                                  // zollette appena colpite (sobbalzano)
    piattaforme: [],                                           // piattaforme mobili (saponette, taglieri...)
  };
  const piedi = (e) => ({ x: e.c * T + T / 2, y: (e.r + 1) * T });
  const partenza = lv.entita.find((e) => e.ch === 'S');
  const p0 = partenza ? piedi(partenza) : { x: T * 2, y: T * (lv.righe - 2) };

  const g = creaScarafaggio(p0.x, p0.y, { costume: costumePer(profilo?.aspetto) });
  Object.assign(g, {
    id: 0, nome: 'Tu', umano: true, mezza: P.ingombro.mezzaLarghezza, alto: P.ingombro.altezza,
    cuori: P.cuori, vite: P.vite, briciole: 0, soldiRaccolti: 0, invulnerabile: 0,
    terra: false, coyote: 0, buffer: 0, saltaPrima: false, attesaSparo: 0, mostraArma: 0, supporto: null,
  });
  g.arma = creaArma('fionda');

  const mondo = {
    modalita: 'percorso', mappa,
    giocatori: [g], giocatore: g, nemici: [], alleati: [], npc: [], tane: [], mine: [], cariche: [],
    briciole: [], cuori: [], checkpoint: [], traguardo: null,
    proiettili: [], particelle: [], testi: [], uccisi: 0, scossa: 0, dolore: 0, biancoNero: 0,
  };
  const diff = dati.difficolta || {};
  const TIPO = { r: 'camminatore', p: 'pistolero', m: 'mitragliere', u: 'saltatore' };
  for (const e of lv.entita) {
    const p = piedi(e);
    if (e.ch === 'o') mondo.briciole.push({ x: p.x, y: e.r * T + T / 2, presa: false });
    else if (e.ch === 'h') mondo.cuori.push({ x: p.x, y: e.r * T + T / 2, preso: false });
    else if (TIPO[e.ch]) mondo.nemici.push(creaRivale(TIPO[e.ch], p.x, p.y, diff));
    else if (e.ch === 'C') mondo.checkpoint.push({ x: p.x, y: p.y, attivo: false });
    else if (e.ch === 'F') mondo.traguardo = { x: p.x, y: p.y };
    else if (e.ch === 'M') {
      // piattaforma mobile: il carattere ne segna il centro e l'altezza (la cima della riga);
      // una sì e una no partono sfasate, così due piattaforme vicine si "passano" il giocatore
      const k = mappa.piattaforme.length;
      mappa.piattaforme.push({
        x: e.c * T + T / 2, cx0: e.c * T + T / 2, y: e.r * T, w: P.piattaforma.larghezza * T,
        ampiezza: P.piattaforma.ampiezza * T, periodo: P.piattaforma.periodo, fase: (k % 2) * Math.PI, dx: 0,
      });
    }
  }

  return {
    modalita: 'percorso', coop: false, livello: indice, aiuti,
    prossimo: indice + 1 < LIVELLI.length ? indice + 1 : null,
    punteggio: 0, tempo: 0, finita: false, timerFine: 0, vittoria: false, timerVittoria: 0,
    negozioAperto: false, vicinoFrigo: false, armaVicina: null, stanza: null, bannerStanza: null,
    ondate: { numero: 0 }, tane: null, combo: { n: 0, timer: 0 },
    camera: creaCamera(), mondo, ripartenza: { ...p0 }, pulsanti: [],
  };
}

// Il fornello in colonna c è acceso adesso? (sfasati tra loro, così si può passare a tempo)
export function fuocoAttivo(c, tempo) {
  const F = CONFIG.percorso.fuoco;
  return ((tempo + c * 0.37) % F.periodo) < F.acceso;
}
export function fuocoInArrivo(c, tempo) {
  const F = CONFIG.percorso.fuoco;
  const t = (tempo + c * 0.37) % F.periodo;
  return t >= F.periodo - F.preavviso;
}

function aggiornaPiattaforme(stato) {
  for (const p of stato.mondo.mappa.piattaforme) {
    const x = p.cx0 + Math.sin((stato.tempo / p.periodo) * Math.PI * 2 + p.fase) * p.ampiezza;
    p.dx = x - p.x;
    p.x = x;
  }
}
// ---------------- fisica ----------------

// Muove un personaggio (x centro, y piedi, mezza, alto) contro le piastrelle.
// Ritorna { terra, muro, testa: {c, r} | null }
function muovi(e, dt, mappa) {
  const T = CONFIG.percorso.piastrella;
  const ris = { terra: false, muro: false, testa: null };
  // orizzontale
  e.x += e.vx * dt;
  const r0 = Math.floor((e.y - e.alto + 1) / T), r1 = Math.floor((e.y - 1) / T);
  if (e.vx !== 0) {
    const bordo = e.vx > 0 ? e.x + e.mezza : e.x - e.mezza;
    const c = Math.floor(bordo / T);
    for (let r = r0; r <= r1; r++) {
      if (!solido(mappa, c, r)) continue;
      e.x = e.vx > 0 ? c * T - e.mezza - 0.01 : (c + 1) * T + e.mezza + 0.01;
      e.vx = 0;
      ris.muro = true;
      break;
    }
  }
  // verticale
  const prima = e.y;
  e.y += e.vy * dt;
  const c0 = Math.floor((e.x - e.mezza + 1) / T), c1 = Math.floor((e.x + e.mezza - 1) / T);
  if (e.vy >= 0) {
    const r = Math.floor(e.y / T);
    for (let c = c0; c <= c1; c++) {
      const t = tile(mappa, c, r);
      // le mensole si attraversano da sotto: reggono solo se prima i piedi erano sopra
      if (SOLIDI.has(t) || (t === '=' && prima <= r * T + 0.5)) {
        e.y = r * T;
        e.vy = 0;
        ris.terra = true;
        break;
      }
    }
  } else {
    const r = Math.floor((e.y - e.alto) / T);
    let migliore = null;
    for (let c = c0; c <= c1; c++) {
      if (!solido(mappa, c, r)) continue;
      // la zolletta più vicina al centro della testa
      if (!migliore || Math.abs((c + 0.5) * T - e.x) < Math.abs((migliore.c + 0.5) * T - e.x)) migliore = { c, r };
    }
    if (migliore) {
      e.y = (r + 1) * T + e.alto;
      e.vy = 0;
      ris.testa = migliore;
    }
  }
  return ris;
}

// Animazione (passo, sguardo, palpebre, antenne) senza contare la velocità verticale
function anima(s, dt, dirX) {
  const vy = s.vy;
  s.vy = 0;
  s.tempo += dt;
  s.lampo = Math.max(0, s.lampo - dt);
  animaScarafaggio(s, dt, { x: dirX, y: 0 }, s.mira, !!s.mira);
  s.vy = vy;
  s.arma.rinculo = Math.max(0, s.arma.rinculo - dt * 6);
}

// ---------------- giocatore ----------------

function aggiornaGiocatore(stato, g, cmd, dt) {
  const P = CONFIG.percorso;
  const mondo = stato.mondo;
  const mappa = mondo.mappa;

  if (g.morto) {                                     // vola su e cade giù dallo schermo
    g.tempoMorte += dt;
    g.vy = Math.min(P.cadutaMax, g.vy + P.gravita * dt);
    g.y += g.vy * dt;
    g.tempo += dt;
    if (g.tempoMorte > 2) rinasci(stato, g);
    return;
  }

  // in piedi su una piattaforma mobile: ti porta con sé (finché non salti o non ne esci)
  if (g.supporto) {
    const p = g.supporto;
    if (g.vy >= 0 && Math.abs(g.x - p.x) <= p.w / 2 + g.mezza - 4) {
      g.x += p.dx;
      g.y = p.y;
    } else {
      g.supporto = null;
    }
  }

  // corsa
  const voluto = cmd.x * P.corsa;
  const passo = (g.terra ? (cmd.x ? P.accelTerra : P.frenata) : P.accelAria) * dt;
  g.vx = avvicina(g.vx, voluto, passo);
  if (cmd.x) g.verso = Math.sign(cmd.x);
  if (cmd.x) stato.aiuti.mosso = true;

  // salto: un attimo di tolleranza dal bordo (coyote) e salto "prenotato" poco prima di atterrare
  g.coyote = g.terra ? P.coyote : Math.max(0, g.coyote - dt);
  if (cmd.salta && !g.saltaPrima) g.buffer = P.bufferSalto;
  else g.buffer = Math.max(0, g.buffer - dt);
  if (g.buffer > 0 && g.coyote > 0) {
    g.vy = -P.saltoVelocita;
    g.buffer = 0;
    g.coyote = 0;
    g.terra = false;
    g.saltoTenuto = true;
    suono('salto', g);
  }
  if (!cmd.salta && g.saltoTenuto && g.vy < 0) {     // salto corto se molli
    g.vy = Math.max(g.vy, -P.saltoVelocita * P.taglioSalto);
    g.saltoTenuto = false;
  }
  if (g.vy >= 0) g.saltoTenuto = false;
  g.saltaPrima = cmd.salta;
  g.vy = Math.min(P.cadutaMax, g.vy + P.gravita * dt);

  const yPrima = g.y;
  const ris = muovi(g, dt, mappa);
  // atterraggio su una piattaforma mobile (si attraversano da sotto, reggono solo cadendoci sopra)
  g.supporto = null;
  if (!ris.terra && g.vy >= 0) {
    for (const p of mappa.piattaforme) {
      if (yPrima <= p.y + 1 && g.y >= p.y && Math.abs(g.x - p.x) <= p.w / 2 + g.mezza - 4) {
        g.y = p.y;
        g.vy = 0;
        ris.terra = true;
        g.supporto = p;
        break;
      }
    }
  }
  g.terra = ris.terra;
  if (ris.testa) colpisciZolletta(stato, ris.testa.c, ris.testa.r);
  if (g.x < g.mezza) { g.x = g.mezza; g.vx = 0; }

  // sparo: solo in avanti
  g.attesaSparo -= dt;
  if (cmd.spara && g.attesaSparo <= 0) {
    spara(mondo, g, true);
    g.attesaSparo = P.sparo.cadenza;
    g.mostraArma = 0.35;
    stato.aiuti.sparato = true;
  }
  g.mostraArma -= dt;
  g.mira = g.mostraArma > 0 ? { x: g.verso, y: 0 } : null;
  g.invulnerabile = Math.max(0, g.invulnerabile - dt);
  anima(g, dt, cmd.x);

  // puntine sotto i piedi
  const T = P.piastrella;
  const rp = Math.floor((g.y - 6) / T);
  for (const c of [Math.floor((g.x - g.mezza + 4) / T), Math.floor((g.x + g.mezza - 4) / T)]) {
    const t = tile(mappa, c, rp);
    // puntine e fornelli accesi: fanno male e ti fanno saltare via
    if ((t === '^' || (t === '*' && fuocoAttivo(c, stato.tempo))) && g.y > rp * T + T * 0.55) {
      ferisci(stato, g, g.x - g.verso * 10, true);
      break;
    }
  }
  // caduto nell'acqua (vasca, vino...): splash e vita persa
  const ra = Math.floor((g.y - 10) / T);
  if (tile(mappa, Math.floor(g.x / T), ra) === '~' && g.y > ra * T + 14) {
    for (let i = 0; i < 16; i++) {
      mondo.particelle.push({ tipo: 'goccia', x: g.x, y: ra * T + 6, vx: caso(-220, 220), vy: caso(-560, -220), vita: caso(0.5, 0.9), colore: '#9fd8f0', r: caso(2, 5) });
    }
    suono('splat', g);
    muori(stato, g, true);
    return;
  }
  // caduto in un buco
  if (g.y > mappa.altezza + 120) muori(stato, g, true);

  raccogli(stato, g);
}

function raccogli(stato, g) {
  const P = CONFIG.percorso;
  const mondo = stato.mondo;
  const cy = g.y - g.alto / 2;
  for (const b of mondo.briciole) {
    if (b.presa || Math.abs(b.x - g.x) > 34 || Math.abs(b.y - cy) > g.alto / 2 + 14) continue;
    b.presa = true;
    prendiBriciola(stato, g, b.x, b.y);
  }
  for (const h of mondo.cuori) {
    if (h.preso || Math.abs(h.x - g.x) > 36 || Math.abs(h.y - cy) > g.alto / 2 + 16) continue;
    h.preso = true;
    g.cuori = Math.min(P.cuoriMax, g.cuori + 1);
    aggiungiTesto(mondo, '+1 ♥', h.x, h.y + 40, '#ff8aa0');
    suono('cura', g);
  }
  for (const c of mondo.checkpoint) {
    if (c.attivo || g.x < c.x - 10) continue;
    c.attivo = true;
    stato.ripartenza = { x: c.x, y: c.y };
    aggiungiTesto(mondo, 'SI RIPARTE DA QUI!', c.x, c.y - 20, '#9cff8a');
    suono('ondata');
  }
  const f = mondo.traguardo;
  if (f && !stato.vittoria && Math.abs(g.x - f.x) < 50 && g.y > f.y - 140) vinci(stato, g);
}

function prendiBriciola(stato, g, x, y) {
  const P = CONFIG.percorso;
  g.briciole++;
  g.soldiRaccolti++;
  stato.punteggio += P.punti.briciola;
  suono('moneta', g);
  if (g.briciole % P.bricioleVita === 0) {
    g.vite++;
    aggiungiTesto(stato.mondo, '+1 VITA!', x, y + 40, '#ffe066');
  }
}

function colpisciZolletta(stato, c, r) {
  const mappa = stato.mondo.mappa;
  const T = CONFIG.percorso.piastrella;
  const t = tile(mappa, c, r);
  mappa.urti.push({ c, r, t: 0.18 });
  if (t === '?' || t === '!') {
    mappa.griglia[r][c] = 'x';
    const x = c * T + T / 2, y = r * T;
    if (t === '?') {
      // la briciola salta fuori e si prende da sola
      stato.mondo.particelle.push({ tipo: 'briciola', x, y: y - 10, vx: 0, vy: -520, vita: 0.55 });
      prendiBriciola(stato, stato.mondo.giocatore, x, y);
    } else {
      stato.mondo.cuori.push({ x, y: y - T / 2, preso: false });
      suono('aiutante');
    }
    suono('blocco');
  } else {
    suono('rimbalzo');
  }
}

function spara(mondo, s, amico) {
  const P = CONFIG.percorso;
  const v = amico ? P.sparo.velocita : (P.rivali[s.tipo] || P.rivali.pistolero).velocitaColpo;
  mondo.proiettili.push({
    x: s.x + s.verso * 40, y: s.y - 52, vx: s.verso * v,
    vita: amico ? P.sparo.durata : 1.6, amico, danno: P.sparo.danno,
  });
  s.arma.rinculo = 1;
  suono(amico ? 'fionda' : 'pistola', s);
}

function ferisci(stato, g, daX, puntine = false) {
  if (g.invulnerabile > 0 || g.morto || stato.vittoria) return;
  const mondo = stato.mondo;
  g.cuori--;
  g.invulnerabile = CONFIG.percorso.invulnerabile;
  g.lampo = 0.15;
  g.vx = Math.sign(g.x - daX || -g.verso) * 300;
  g.vy = puntine ? -720 : -420;
  mondo.dolore = 1;
  mondo.scossa = Math.max(mondo.scossa, 0.25);
  suono('ahi');
  schizzi(mondo, g.x, g.y - 50, 8);
  if (g.cuori <= 0) muori(stato, g, false);
}

function muori(stato, g, caduto) {
  if (g.morto) return;
  const mondo = stato.mondo;
  g.morto = true;
  g.tempoMorte = 0;
  g.vx = 0;
  g.vy = caduto ? 0 : -700;
  g.mira = null;
  suono('morte', g);
  suono('duktur', g, 0.3);
  aggiungiTesto(mondo, 'DÜKTUR YOKMU DÜKTUR!', g.x, Math.min(g.y, mondo.mappa.altezza - 40) - 10, '#ffffff', undefined, true);
}

function rinasci(stato, g) {
  g.vite--;
  if (g.vite <= 0) {
    g.vite = 0;
    stato.finita = true;
    return;
  }
  const P = CONFIG.percorso;
  Object.assign(g, {
    x: stato.ripartenza.x, y: stato.ripartenza.y, vx: 0, vy: 0, morto: false, tempoMorte: 0,
    cuori: P.cuori, invulnerabile: 2, terra: false, comparsa: 1, supporto: null,
  });
  aggiungiTesto(stato.mondo, `Vite: ${g.vite}`, g.x, g.y - 20, '#ffe066');
}

function vinci(stato, g) {
  const P = CONFIG.percorso;
  stato.vittoria = true;
  const bonusTempo = Math.max(0, Math.round(200 - stato.tempo)) * P.punti.tempoBonus;
  stato.punteggio += P.punti.traguardo + bonusTempo + g.vite * P.punti.vitaRimasta;
  aggiungiTesto(stato.mondo, 'ZUCCHERIERA!', g.x, g.y - 30, '#ffe066', undefined, true);
  suono('vittoria');
  g.attesaFesta = 0;
  festeggia(stato.mondo, g, 0.5);
}

function schizzi(mondo, x, y, n) {
  for (let i = 0; i < n; i++) {
    mondo.particelle.push({
      tipo: 'goccia', x, y, vx: caso(-260, 260), vy: caso(-420, -120), vita: caso(0.5, 0.9),
      colore: ['#b5d33a', '#d3e05a', '#8fae2c'][i % 3], r: caso(2, 4.5),
    });
  }
}

// ---------------- rivali ----------------

function aggiornaRivali(stato, dt) {
  const P = CONFIG.percorso;
  const T = P.piastrella;
  const mondo = stato.mondo;
  const mappa = mondo.mappa;
  const g = mondo.giocatore;
  for (const n of mondo.nemici) {
    if (n.morto) {
      n.tempoMorte += dt;
      n.vy = Math.min(P.cadutaMax, n.vy + P.gravita * dt);
      n.y += n.vy * dt;
      n.tempo += dt;
      continue;
    }
    // lontani dalla camera: fermi (si "svegliano" quando arrivi)
    if (Math.abs(n.x - g.x) > 1100) continue;
    let dirX = 0;
    const cammina = n.tipo === 'camminatore' || n.tipo === 'saltatore';
    if (cammina) {
      const R = P.rivali[n.tipo];
      n.vx = n.dir * R.velocita * n.diff.velocita;
      dirX = n.dir;
      // gira se davanti c'è un muro, il vuoto, l'acqua o un fornello
      const avanti = Math.floor((n.x + n.dir * (n.mezza + 4)) / T);
      const sotto = Math.floor((n.y + 4) / T);
      const piedi = Math.floor((n.y - 6) / T);
      if (n.terra && ((!solido(mappa, avanti, sotto) && tile(mappa, avanti, sotto) !== '=') || tile(mappa, avanti, piedi) === '*')) n.dir *= -1;
      // il saltatore ogni tanto fa un balzo (più difficile da schiacciare)
      if (n.tipo === 'saltatore' && n.terra) {
        n.timer -= dt;
        if (n.timer <= 0) {
          n.vy = -R.salto;
          n.timer = caso(R.ogni[0], R.ogni[1]) * n.diff.pausa;
        }
      }
    } else {
      const R = P.rivali[n.tipo];
      n.vx = 0;
      if (n.colpiRaffica > 0) {                        // mitragliere: raffica in corso
        n.timerRaffica -= dt;
        if (n.timerRaffica <= 0) {
          spara(mondo, n, false);
          n.colpiRaffica--;
          n.timerRaffica = R.intervallo;
        }
      } else if (!g.morto && Math.abs(g.x - n.x) < R.portata && Math.abs(g.y - n.y) < R.altezza) {
        n.verso = Math.sign(g.x - n.x) || n.verso;
        n.timer -= dt;
        n.mira = n.timer < R.avviso ? { x: n.verso, y: 0 } : null;      // alza l'arma: sta per sparare
        if (n.timer <= 0) {
          spara(mondo, n, false);
          if (R.raffica) { n.colpiRaffica = R.raffica - 1; n.timerRaffica = R.intervallo; }
          n.timer = caso(R.pausa[0], R.pausa[1]) * n.diff.pausa;
        }
      } else {
        n.mira = null;
      }
    }
    n.vy = Math.min(P.cadutaMax, n.vy + P.gravita * dt);
    const ris = muovi(n, dt, mappa);
    n.terra = ris.terra;
    if (ris.muro && cammina) n.dir *= -1;
    if (cammina) n.verso = n.dir;
    anima(n, dt, dirX);
    if (n.y > mappa.altezza + 200) n.morto = true;

    // contatto col giocatore: salto in testa = schiacciato, altrimenti ti fa male
    if (g.morto || stato.vittoria) continue;
    const sovrappone = Math.abs(g.x - n.x) < g.mezza + n.mezza - 2 && g.y > n.y - n.alto && g.y - g.alto < n.y;
    if (!sovrappone) continue;
    if (g.vy > 0 && g.y - n.y + n.alto < 26) {
      uccidiRivale(stato, n, true);
      g.vy = -P.rimbalzoSchiaccia * (g.saltaPrima ? 1.3 : 1);
      g.saltoTenuto = g.saltaPrima;
    } else {
      ferisci(stato, g, n.x);
    }
  }
  mondo.nemici = mondo.nemici.filter((n) => !(n.morto && n.tempoMorte > 2));
}

function uccidiRivale(stato, n, schiacciato) {
  const P = CONFIG.percorso;
  const mondo = stato.mondo;
  n.morto = true;
  n.tempoMorte = 0;
  n.vita = 0;
  n.mira = null;
  n.vy = schiacciato ? -200 : -520;
  n.vx = 0;
  mondo.uccisi++;
  stato.punteggio += schiacciato ? P.punti.schiacciato : P.punti.rivale;
  aggiungiTesto(mondo, schiacciato ? `SPLAT! +${P.punti.schiacciato}` : `+${P.punti.rivale}`, n.x, n.y - 40, '#ffe066');
  schizzi(mondo, n.x, n.y - 40, 14);
  suono('splat', n);
  suono('morte', n);
}

// ---------------- proiettili e particelle ----------------

function aggiornaProiettili(stato, dt) {
  const T = CONFIG.percorso.piastrella;
  const mondo = stato.mondo;
  const g = mondo.giocatore;
  mondo.proiettili = mondo.proiettili.filter((p) => {
    p.vita -= dt;
    p.x += p.vx * dt;
    if (p.vita <= 0) return false;
    if (solido(mondo.mappa, Math.floor(p.x / T), Math.floor(p.y / T))) {
      mondo.particelle.push({ tipo: 'scintilla', x: p.x, y: p.y, vx: -p.vx * 0.2, vy: -120, vita: 0.25 });
      return false;
    }
    if (p.amico) {
      for (const n of mondo.nemici) {
        if (n.morto || Math.abs(n.x - p.x) > n.mezza + 6 || p.y < n.y - n.alto || p.y > n.y) continue;
        n.vita -= p.danno;
        n.lampo = 0.12;
        n.vx += Math.sign(p.vx) * 40;
        schizzi(mondo, p.x, p.y, 4);
        if (n.vita <= 0) uccidiRivale(stato, n, false);
        else suono('splat', n);
        return false;
      }
    } else if (!g.morto && Math.abs(g.x - p.x) < g.mezza + 6 && p.y > g.y - g.alto && p.y < g.y) {
      ferisci(stato, g, p.x - p.vx);
      return false;
    }
    return true;
  });
  mondo.particelle = mondo.particelle.filter((q) => {
    q.vita -= dt;
    q.vy += 1600 * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    return q.vita > 0;
  });
  for (const u of mondo.mappa.urti) u.t -= dt;
  mondo.mappa.urti = mondo.mappa.urti.filter((u) => u.t > 0);
}

// ---------------- un passo di gioco ----------------

export function aggiornaPercorso(stato, comandi, dt) {
  const mondo = stato.mondo;
  const g = mondo.giocatore;
  const cmd = stato.vittoria || stato.finita ? COMANDO_FERMO : (comandi && 'x' in comandi ? comandi : COMANDO_FERMO);
  if (!stato.vittoria && !stato.finita) stato.tempo += dt;
  if (stato.finita) stato.timerFine += dt;
  aggiornaPiattaforme(stato);
  aggiornaGiocatore(stato, g, cmd, dt);
  aggiornaRivali(stato, dt);
  aggiornaProiettili(stato, dt);
  aggiornaTesti(mondo, dt);
  aggiornaFeste(mondo, dt);
  mondo.dolore = Math.max(0, mondo.dolore - dt * 2.5);
  stato.camera.scossa = Math.max(stato.camera.scossa, mondo.scossa);
  mondo.scossa = 0;
  impostaAscoltatore(g.x, g.y);
  if (stato.vittoria) {
    stato.timerVittoria += dt;
    if (stato.timerVittoria > 2.6) stato.finita = true;
  }
}

// Per il disegno: che piastrella c'è (e se è solida)
export { tile, solido };
