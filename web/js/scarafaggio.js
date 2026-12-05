// Entità scarafaggio (giocatore E rivali): movimento, collisioni, vita/morte e animazioni
// (passo, sguardo, palpebre, noia). Il disegno è in disegnoScarafaggio.js.

import { CONFIG } from './config.js';
import { spingiFuori, spingiFuoriMuri } from './collisioni.js';
import { creaArma } from './armi.js';
import { nuovoUid } from './uid.js';

// opz: squadra ('giocatore'|'nemici'), vita, armatura (giubbotto), velocita, arma, costume,
//      comparsa (0 = esce dalla tana)
export function creaScarafaggio(x, y, opz = {}) {
  const G = CONFIG.giocatore;
  const vita = opz.vita ?? G.vita;
  return {
    uid: nuovoUid(),
    squadra: opz.squadra ?? 'giocatore',
    costume: opz.costume ?? { maglia: 'canottiera' },
    arma: creaArma(opz.arma ?? 'fionda'),
    velocitaMax: opz.velocita ?? G.velocita,
    vita, vitaMax: vita,
    armatura: opz.armatura ?? 0,
    armaturaMax: opz.armaturaMax ?? Math.max(opz.armatura ?? 0, G.armaturaMax),
    veleno: 0,                // secondi di veleno rimasti (spray)
    morto: false,
    tempoMorte: 0,
    lampo: 0,                 // >0 = appena colpito (lampeggia)
    comparsa: opz.comparsa ?? 1,
    mira: null,               // vettore unitario sul pavimento, o null se non mira
    x, y,                     // posizione dei PIEDI sul pavimento
    vx: 0, vy: 0,
    verso: 1,                 // 1 = guarda a destra, -1 = a sinistra
    fase: 0,                  // ciclo del passo
    tempo: Math.random() * 10, // sfasato: i rivali non si muovono tutti uguali
    velRel: 0,                // 0..1 rispetto alla velocità massima
    fermoDa: 0,               // secondi senza input
    palpebra: CONFIG.animazione.palpebraNormale,
    battito: 0,
    prossimoBattito: 1 + Math.random() * 3,
    sguardo: { x: 0, y: 0.3 },
    sguardoMira: { x: 0, y: 0.3 },
    prossimoSguardo: 1.2,
    grattata: 0,              // 0..1: quanto il braccio è sulla testa
  };
}

const avvicina = (a, b, k) => a + (b - a) * k;

// dir: movimento (lunghezza 0..1); mira: vettore unitario o null; fuoco: sta sparando
export function aggiornaScarafaggio(s, dt, dir, mira, fuoco, mondo) {
  const muri = mondo.mappa.muri;
  const G = CONFIG.giocatore;
  const r = s.raggio || G.raggio;            // gli insetti sono più piccoli
  s.tempo += dt;
  s.lampo = Math.max(0, s.lampo - dt);
  s.stordito = Math.max(0, (s.stordito || 0) - dt);
  s.borsettato = Math.max(0, (s.borsettato || 0) - dt);

  // Morto: scivola un po' per il colpo e basta (zampe all'aria nel disegno)
  if (s.morto) {
    s.tempoMorte += dt;
    s.mira = null;
    s.vx *= 0.9;
    s.vy *= 0.9;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    spingiFuoriMuri(s, r, muri);
    return;
  }
  // Sta ancora uscendo dalla tana
  if (s.comparsa < 1) s.comparsa = Math.min(1, s.comparsa + dt * 1.6);

  // Velocità che insegue quella voluta: un po' di inerzia, niente scatti
  const k = Math.min(1, G.accelerazione * dt);
  s.vx = avvicina(s.vx, dir.x * s.velocitaMax, k);
  s.vy = avvicina(s.vy, dir.y * s.velocitaMax, k);
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  // Oggetti e muri (i muri per ultimi: sono quelli che non si possono proprio attraversare)
  if (!s.vola) for (const o of mondo.ostacoli) spingiFuori(s, o, r);   // le mosche ci volano sopra
  spingiFuoriMuri(s, r, muri);

  // Verso: se mira, guarda verso il bersaglio (twin-stick), altrimenti dove cammina
  s.mira = mira;
  if (mira) {
    if (Math.abs(mira.x) > 0.15) s.verso = Math.sign(mira.x);
  } else if (Math.abs(s.vx) > 15) {
    s.verso = Math.sign(s.vx);
  }
  animaScarafaggio(s, dt, dir, mira, fuoco);
}

// Solo le animazioni (passo, sguardo, palpebre, noia): la usa anche il co-op per animare
// i personaggi di cui arriva solo la posizione. s.vx/s.vy = velocità attuale.
export function animaScarafaggio(s, dt, dir, mira, fuoco) {
  const A = CONFIG.animazione;
  const vel = Math.hypot(s.vx, s.vy);
  s.velRel = Math.min(1, vel / s.velocitaMax);
  s.fase += vel * A.passoPerPixel * dt;

  const intensita = Math.hypot(dir.x, dir.y);
  const inMoto = intensita > 0.05;
  s.fermoDa = inMoto || fuoco ? 0 : s.fermoDa + dt;

  // Sguardo: segue la mira, poi la direzione di marcia, da fermo si guarda intorno
  if (mira) {
    s.sguardoMira = { x: mira.x, y: mira.y };
    s.prossimoSguardo = 1.2;
  } else if (inMoto) {
    s.sguardoMira = { x: dir.x / intensita, y: dir.y / intensita };
    s.prossimoSguardo = 1.2;
  } else {
    s.prossimoSguardo -= dt;
    if (s.prossimoSguardo <= 0) {
      s.sguardoMira = Math.random() < 0.3
        ? { x: 0, y: 0.35 }                                   // fissa la camera, perplesso
        : { x: Math.random() * 2 - 1, y: Math.random() * 1.2 - 0.6 };
      s.prossimoSguardo = 1 + Math.random() * 2.5;
    }
  }
  const ks = Math.min(1, 10 * dt);
  s.sguardo.x = avvicina(s.sguardo.x, s.sguardoMira.x, ks);
  s.sguardo.y = avvicina(s.sguardo.y, s.sguardoMira.y, ks);

  // Palpebre: battito casuale + livello a seconda dell'umore
  s.prossimoBattito -= dt;
  if (s.prossimoBattito <= 0) {
    s.battito = A.durataBattito;
    s.prossimoBattito = 2 + Math.random() * 3.5;
  }
  s.battito = Math.max(0, s.battito - dt);
  const annoiato = s.fermoDa > A.noiaDopo;
  const sveglio = s.velRel > 0.7 || fuoco;
  const livello = annoiato ? A.palpebraAnnoiata : (sveglio ? A.palpebraSveglia : A.palpebraNormale);
  s.palpebra = avvicina(s.palpebra, livello, Math.min(1, 4 * dt));

  // Antenne con inerzia (molla smorzata): restano indietro quando parte, rimbalzano quando si ferma
  const lagVoluto = -s.vx * 0.045;
  s.antenneVel = (s.antenneVel || 0) + ((lagVoluto - (s.antenneLag || 0)) * 90 - (s.antenneVel || 0) * 9) * dt;
  s.antenneLag = Math.max(-18, Math.min(18, (s.antenneLag || 0) + s.antenneVel * dt));

  // Annoiato da un po': si gratta la testa
  const gratta = s.fermoDa > A.noiaDopo + 1.5 ? 1 : 0;
  s.grattata = avvicina(s.grattata, gratta, Math.min(1, 5 * dt));
}
