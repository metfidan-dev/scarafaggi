// NPC: scarafaggi del quartiere che NON combattono, ognuno con la sua scenetta che si ripete.
// Personaggi originali ispirati agli shorts passati dall'utente (si AGGIUNGONO, non sostituiscono nessuno).
// I proiettili li attraversano; le esplosioni li stordiscono. Sono tutti in mondo.npc.
//
//  - Signora Pina (borsetta): chi le sta troppo vicino si becca un'occhiataccia e poi una BORSETTATA
//    (stordito; se sei tu lo schermo va in bianco e nero per un attimo). Utile anche contro i rivali!
//  - Tonino il marpione: ogni tanto va da Pina a fare il galante... e se la prende.
//  - Gino l'operaio: porta uno scatolone avanti e indietro; ogni tanto gli cade sul piede.
//  - Ugo il capocantiere: segue Gino e gli dà ordini.
//  - Dottor Lino: corre da chi è stordito o ferito (in co-op rianima chi è a terra) e poi esulta.

import { CONFIG } from './config.js';
import { creaScarafaggio, aggiornaScarafaggio } from './scarafaggio.js';
import { aggiungiTesto } from './testi.js';
import { suono } from './audio.js';
import { fumo } from './splatter.js';
import { lineaLibera } from './collisioni.js';

const FERMO = { x: 0, y: 0 };
const caso = (a, b) => a + Math.random() * (b - a);
const scegli = (l) => l[Math.floor(Math.random() * l.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const OGGETTI_IN_MANO = ['borsetta', 'scatola', 'cartellina', 'cassetta'];

export const TIPI_NPC = {
  signora: {
    nome: 'Signora Pina', velocita: 60, inMano: 'borsetta',
    costume: { maglia: 'nessuna', fiocco: '#d9342b', ciglia: true, collana: true },
  },
  marpione: {
    nome: 'Tonino', velocita: 75, inMano: null,
    costume: { maglia: 'nessuna', sorrisone: true, catenina: true },
  },
  operaio: {
    nome: 'Gino', velocita: 70, inMano: 'scatola',
    costume: { maglia: 'tuta', colore: '#3b4a6b', gilet: '#ff8a1e', cappellino: '#2f5fb3' },
  },
  capocantiere: {
    nome: 'Ugo', velocita: 60, inMano: 'cartellina',
    costume: { maglia: 'tuta', colore: '#5a5f66', gilet: '#c8ec2a', casco: true },
  },
  dottore: {
    nome: 'Dottor Lino', velocita: 170, inMano: 'cassetta',
    costume: { maglia: 'camice', stetoscopio: true, specchietto: true },
  },
};

// dati: [tipo, x, y, dx?, dy?] (dx, dy = percorso dell'operaio)
export function creaNpc(mappa) {
  return (mappa.npc || []).map(([tipo, x, y, dx = 0, dy = 0]) => {
    const T = TIPI_NPC[tipo];
    const n = creaScarafaggio(x, y, { squadra: 'npc', costume: { ...T.costume }, velocita: T.velocita });
    n.nome = T.nome;
    n.inMano = T.inMano;
    n.colpo = 0;                       // 0..1: borsettata in corso (animazione)
    n.espressione = null;              // 'arrabbiata' durante l'occhiataccia
    n.scatolaATerra = false;
    n.chino = false;                   // il dottore si china sul paziente
    n.tremito = 0;
    n.npc = {
      tipo, stato: 'giro', timer: caso(1, 3), casa: { x, y }, meta: null, bersaglio: null,
      attesa: 0, prossimo: caso(...(CONFIG.npc[tipo]?.ogni || [8, 14])),
      percorso: [{ x, y }, { x: x + dx, y: y + dy }], tappa: 1, curati: new Map(),
    };
    return n;
  });
}

// direzione verso un punto (lunghezza = frazione della velocità massima); FERMO se ci sei già
function verso(n, x, y, frazione = 1, vicino = 8) {
  const dx = x - n.x, dy = y - n.y;
  const d = Math.hypot(dx, dy);
  if (d < vicino) return FERMO;
  return { x: (dx / d) * frazione, y: (dy / d) * frazione };
}

function guarda(n, c) {
  const dx = c.x - n.x, dy = c.y - n.y;
  const d = Math.hypot(dx, dy) || 1;
  if (Math.abs(dx) > 4) n.verso = Math.sign(dx);
  n.sguardoMira = { x: dx / d, y: dy / d };
  n.prossimoSguardo = 1;
}

// gironzola piano vicino a casa
function gironzola(n, dt, raggio = 90) {
  const s = n.npc;
  s.timer -= dt;
  if (!s.meta || s.timer <= 0) {
    s.timer = caso(2.5, 5);
    s.meta = Math.random() < 0.4 ? null
      : { x: s.casa.x + caso(-raggio, raggio), y: s.casa.y + caso(-raggio * 0.6, raggio * 0.6) };
  }
  return s.meta ? verso(n, s.meta.x, s.meta.y, 0.45) : FERMO;
}

function parla(mondo, n, testo, colore = '#fff6dc') {
  aggiungiTesto(mondo, testo, n.x, n.y - 40, colore);
}

function esulta(mondo, n) {
  n.festa = CONFIG.festa.durata;
  suono('lululu', n);
  aggiungiTesto(mondo, 'LÜLÜLÜÜÜ!', n.x + n.verso * 75, n.y, '#ffe14d', undefined, true);
}

// ---------------- le scenette ----------------

function signora(n, mondo, dt) {
  const S = CONFIG.npc.signora;
  const s = n.npc;
  s.attesa = Math.max(0, s.attesa - dt);
  if (s.stato === 'occhiataccia') {
    guarda(n, s.bersaglio);
    s.timer -= dt;
    if (s.timer <= 0) {
      if (!s.bersaglio.morto && dist(n, s.bersaglio) < S.raggio * 1.7) { s.stato = 'borsettata'; s.timer = S.durataColpo; s.colpito = false; }
      else { s.stato = 'giro'; n.espressione = null; s.attesa = 1; }
    }
    return FERMO;
  }
  if (s.stato === 'borsettata') {
    guarda(n, s.bersaglio);
    s.timer -= dt;
    n.colpo = 1 - Math.max(0, s.timer) / S.durataColpo;
    if (n.colpo > 0.55 && !s.colpito) {
      s.colpito = true;
      borsettata(mondo, n, s.bersaglio);
    }
    if (s.timer <= 0) { s.stato = 'giro'; n.colpo = 0; n.espressione = null; s.attesa = S.pausa; }
    return FERMO;
  }
  // chi le sta troppo vicino? (giocatori, rivali, il marpione)
  if (s.attesa <= 0) {
    const vicini = [...mondo.giocatori, ...mondo.nemici, ...mondo.alleati, ...mondo.npc]
      .filter((c) => c !== n && !c.morto && c.comparsa >= 1 && !(c.stordito > 0) && c.npc?.tipo !== 'dottore'
        && dist(n, c) < S.raggio && lineaLibera(n.x, n.y, c.x, c.y, mondo.mappa.muri));
    if (vicini.length) {
      s.bersaglio = vicini.reduce((a, b) => (dist(n, a) < dist(n, b) ? a : b));
      s.stato = 'occhiataccia';
      s.timer = S.occhiataccia;
      n.espressione = 'arrabbiata';
      if (s.bersaglio === mondo.giocatore || s.bersaglio.umano) parla(mondo, n, scegli(['Prego?!', 'Ma come si permette?', 'Distanza!']), '#ffb0c8');
      return FERMO;
    }
  }
  return gironzola(n, dt, 60);
}

function borsettata(mondo, n, c) {
  const S = CONFIG.npc.signora;
  const dx = c.x - n.x, dy = c.y - n.y;
  const d = Math.hypot(dx, dy) || 1;
  c.vx += (dx / d) * S.spinta;
  c.vy += (dy / d) * S.spinta;
  c.stordito = S.stordimento;
  c.borsettato = 0.9;                              // (giocatori) schermo in bianco e nero
  if (c === mondo.giocatore) mondo.biancoNero = 0.9;
  aggiungiTesto(mondo, 'SBAM!', c.x, c.y - 20, '#ffffff');
  suono('borsettata', c);
}

function marpione(n, mondo, dt) {
  const s = n.npc;
  const pina = mondo.npc.find((x) => x.npc.tipo === 'signora');
  if (n.stordito > 0) { s.stato = 'ritirata'; return FERMO; }
  if (s.stato === 'ritirata') {
    const d = verso(n, s.casa.x, s.casa.y, 0.6, 14);
    if (d === FERMO) { s.stato = 'giro'; s.prossimo = caso(...CONFIG.npc.marpione.ogni); }
    return d;
  }
  if (s.stato === 'approccio' && pina) {
    const d = verso(n, pina.x + 30 * (n.x < pina.x ? -1 : 1), pina.y + 6, 0.6, 12);
    guarda(n, pina);
    if (d === FERMO) {
      s.stato = 'galante';
      s.timer = 3;
      parla(mondo, n, scegli(['EHI BELLA!', 'Ciao bambola!', 'Bella borsetta...']), '#ffe066');
      suono('fischio', n);
    }
    return d;
  }
  if (s.stato === 'galante') {
    if (pina) guarda(n, pina);
    s.timer -= dt;
    if (s.timer <= 0) s.stato = 'ritirata';
    return FERMO;
  }
  s.prossimo -= dt;
  if (s.prossimo <= 0 && pina && !(pina.stordito > 0)) { s.stato = 'approccio'; return FERMO; }
  // se passa un giocatore, lo saluta col sorrisone
  const g = mondo.giocatori.find((x) => !x.morto && dist(n, x) < 160);
  if (g) { guarda(n, g); return FERMO; }
  return gironzola(n, dt, 70);
}

function operaio(n, mondo, dt) {
  const s = n.npc;
  if (n.stordito > 0) return FERMO;
  if (s.stato === 'sforzo') {
    n.tremito = 1;
    s.timer -= dt;
    if (s.timer <= 0) {
      n.tremito = 0;
      n.inMano = null;
      n.scatolaATerra = true;
      n.stordito = 1.6;
      s.stato = 'raccogli';
      s.timer = 0.6;
      parla(mondo, n, 'AHIA! IL PIEDE!', '#ffb0a0');
      suono('ahia', n);
      const capo = mondo.npc.find((x) => x.npc.tipo === 'capocantiere');
      if (capo) aggiungiTesto(mondo, 'PIANO CON QUELLA!', capo.x, capo.y - 40, '#e9ff8a');
    }
    return FERMO;
  }
  if (s.stato === 'raccogli') {
    s.timer -= dt;
    if (s.timer <= 0) { n.inMano = 'scatola'; n.scatolaATerra = false; s.stato = 'giro'; s.prossimo = caso(...CONFIG.npc.operaio.ogni); }
    return FERMO;
  }
  s.prossimo -= dt;
  if (s.prossimo <= 0) {
    s.stato = 'sforzo';
    s.timer = 1.1;
    parla(mondo, n, 'UUUHH... PESA!', '#fff6dc');
    return FERMO;
  }
  // avanti e indietro con lo scatolone
  const t = s.percorso[s.tappa];
  const d = verso(n, t.x, t.y, 0.5, 12);
  if (d === FERMO) s.tappa = 1 - s.tappa;
  return d;
}

function capocantiere(n, mondo, dt) {
  const s = n.npc;
  if (n.stordito > 0) return FERMO;
  const gino = mondo.npc.find((x) => x.npc.tipo === 'operaio');
  if (!gino) return gironzola(n, dt);
  guarda(n, gino);
  s.prossimo -= dt;
  if (s.prossimo <= 0) {
    s.prossimo = caso(...CONFIG.npc.capocantiere.ogni);
    parla(mondo, n, scegli(['DAI CHE È LEGGERA!', 'Più a sinistra!', 'Io controllo, tu porti.', 'Pausa caffè tra 3 ore.']), '#e9ff8a');
  }
  const d = dist(n, gino);
  if (d > 120) return verso(n, gino.x, gino.y, 0.5);
  if (d < 70) return verso(n, n.x * 2 - gino.x, n.y * 2 - gino.y, 0.4);
  return FERMO;
}

function dottore(n, mondo, dt, coop) {
  const D = CONFIG.npc.dottore;
  const s = n.npc;
  if (n.stordito > 0) return FERMO;
  for (const [c, t] of s.curati) if (t - dt <= 0) s.curati.delete(c); else s.curati.set(c, t - dt);
  if (s.stato === 'cura') {
    const p = s.bersaglio;
    n.chino = true;
    guarda(n, p);
    s.timer -= dt;
    if (s.timer <= 0) {
      n.chino = false;
      if (p.morto && coop) p.rianimaQui = true;
      else if (p.morto) { /* da soli non si rianima */ }
      else {
        p.stordito = 0;
        if (p.vitaMax && p.vita < p.vitaMax && mondo.giocatori.includes(p)) {
          p.vita = Math.min(p.vitaMax, p.vita + D.cura);
          aggiungiTesto(mondo, `+${D.cura}`, p.x, p.y - 30, '#9cff8a');
        }
      }
      suono('cura', p);
      s.curati.set(p, D.attesaPaziente);
      s.stato = 'giro';
      s.attesa = 1.5;
      esulta(mondo, n);
    }
    return FERMO;
  }
  n.chino = false;
  if (s.stato === 'corsa') {
    const p = s.bersaglio;
    if (!pazienteValido(p, coop)) { s.stato = 'giro'; return FERMO; }
    const d = verso(n, p.x - 26 * Math.sign(p.x - n.x || 1), p.y + 4, 1, 10);
    if (d === FERMO || dist(n, p) < 36) {
      s.stato = 'cura';
      s.timer = D.durataCura;
      parla(mondo, n, scegli(['Faccia "aaah"!', 'Niente di rotto!', 'Respiri...']), '#bfe8ff');
    }
    return d;
  }
  s.attesa = Math.max(0, s.attesa - dt);
  if (s.attesa <= 0) {
    s.attesa = 0.4;
    const pazienti = [...mondo.giocatori, ...mondo.npc]
      .filter((c) => c !== n && pazienteValido(c, coop) && !s.curati.has(c) && dist(n, c) < D.vista
        && lineaLibera(n.x, n.y, c.x, c.y, mondo.mappa.muri));
    if (pazienti.length) {
      s.bersaglio = pazienti.reduce((a, b) => (dist(n, a) < dist(n, b) ? a : b));
      s.stato = 'corsa';
      parla(mondo, n, 'ARRIVO!', '#bfe8ff');
      return FERMO;
    }
  }
  return gironzola(n, dt, 80);
}

function pazienteValido(c, coop) {
  if (c.morto) return coop && c.umano;
  if (c.stordito > 0) return true;
  return !!c.umano && c.vita < c.vitaMax * CONFIG.npc.dottore.sogliaFerito;
}

const SCENETTE = { signora, marpione, operaio, capocantiere, dottore };

export function aggiornaNpc(mondo, dt, coop = false) {
  for (const n of mondo.npc) {
    n.festa = Math.max(0, (n.festa || 0) - dt);
    const dir = n.stordito > 0 ? FERMO : SCENETTE[n.npc.tipo](n, mondo, dt, coop);
    const versoPrima = n.verso;
    aggiornaScarafaggio(n, dt, dir, null, false, mondo);
    // fermi: restano girati verso chi stanno guardando
    if (dir === FERMO && n.sguardoMira && Math.abs(n.sguardoMira.x) > 0.2) n.verso = Math.sign(n.sguardoMira.x);
    else if (dir === FERMO) n.verso = versoPrima;
  }
}

// Esplosione vicina: storditi e spinti via (non si fanno male)
export function scuotiNpc(mondo, x, y, raggio) {
  for (const n of mondo.npc || []) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d > raggio + 20 || !lineaLibera(x, y, n.x, n.y, mondo.mappa.muri)) continue;
    n.stordito = CONFIG.stordimento.durata;
    const k = 220 * (1 - d / (raggio + 20));
    n.vx += ((n.x - x) / (d || 1)) * k;
    n.vy += ((n.y - y) / (d || 1)) * k;
    if (n.npc.tipo === 'operaio' && n.inMano) { n.inMano = null; n.scatolaATerra = true; n.npc.stato = 'raccogli'; n.npc.timer = 2; }
    fumo(mondo, n.x, n.y - 30, 4, 6, 0.8);
  }
}
