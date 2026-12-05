// Proiettili. Ogni proiettile ha una posizione A TERRA (x, y) e un'altezza h:
// si disegna in (x, y - h) con l'ombra in (x, y). Così le collisioni con gli
// oggetti tengono conto di quanto sono alti.
// Tipi: 'briciola' (fionda), 'pallottola' (pistola, mitra), 'razzo' (esplode all'impatto o a fine corsa),
// 'nube' (spray: rallenta, si allarga, attraversa gli scarafaggi e li avvelena),
// 'scatola' (il Bullo: a parabola, p.parabola, stordisce) e 'cartellina' (l'Infermiera; p.biancoNero se è furiosa).

import { CONFIG } from './config.js';
import { dentroImpronta, primoMuro } from './collisioni.js';
import { aggiungiBriciole } from './particelle.js';
import { colpisci, avvelena } from './combattimento.js';
import { esplodi } from './esplosioni.js';
import { fumo } from './splatter.js';
import { nuovoUid } from './uid.js';
import { suono } from './audio.js';

const COLORI_BRICIOLA = ['#e8c27a', '#d9a95b', '#f0d49a', '#c98f45'];

// A = parametri dell'arma; tiratore = scarafaggio che ha sparato (non colpisce se stesso)
export function creaProiettile(A, x, y, h, dx, dy, tiratore) {
  const p = {
    uid: nuovoUid(),
    tipo: A.proiettile,
    x, y, h,
    vx: dx * A.velocita,
    vy: dy * A.velocita,
    vh: 0,
    vita: A.durata,
    danno: A.danno,
    raggio: A.raggio,
    esplosione: A.esplosione || null,
    tiratore,
    squadra: tiratore.squadra,
    colore: '#ffd96a',
    // posizione "precedente" per il controllo dei muri: al primo tick sono i piedi di chi spara,
    // così un colpo sparato attaccati a un muro non nasce già dall'altra parte
    px: tiratore.x,
    py: tiratore.y,
  };
  if (p.tipo === 'briciola') {
    // sagoma irregolare: ogni briciola è diversa
    p.punti = [];
    const n = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = A.raggio * (0.7 + Math.random() * 0.5);
      p.punti.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    p.rot = Math.random() * 6;
    p.vrot = (Math.random() * 2 - 1) * 12;
    p.colore = COLORI_BRICIOLA[Math.floor(Math.random() * COLORI_BRICIOLA.length)];
  }
  if (p.tipo === 'razzo') p.colore = '#9aa0a6';
  // scatoloni del Bullo e cartelline dell'Infermiera: girano in volo e si rompono in pezzetti
  if (p.tipo === 'scatola' || p.tipo === 'cartellina') {
    p.rot = Math.random() * 6;
    p.vrot = (Math.random() < 0.5 ? -1 : 1) * (p.tipo === 'scatola' ? 5 : 14);
    p.colore = p.tipo === 'scatola' ? '#c49a5e' : '#f4efe0';
  }
  if (p.tipo === 'nube') {
    p.colore = '#9be15d';
    p.colpiti = new Set();                 // ogni nube avvelena ognuno una volta sola
    p.durata = A.durata;
  }
  return p;
}

// Chi può essere colpito da p? (i nemici si colpiscono tra loro se c'è il fuoco amico)
function puoColpire(p, c) {
  if (c === p.tiratore || c.morto || c.comparsa < 1) return false;
  if (p.squadra !== c.squadra) return true;
  return c.squadra === 'nemici' && CONFIG.nemici.fuocoAmico;
}

// Fine del proiettile in (x, y): i razzi esplodono, gli altri si sbriciolano
function impatto(mondo, p, x, y, quante = 6) {
  if (p.esplosione) esplodi(mondo, x, y, p.esplosione, p.tiratore);
  else aggiungiBriciole(mondo, x, y, p.h, p.colore, quante);
}

// Nube dello spray: niente urti, avvelena chi tocca, sparisce sui muri o a fine corsa
function aggiornaNube(mondo, p, dt, bersagli) {
  const vx0 = p.px;
  const vy0 = p.py;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= 0.94;
  p.vy *= 0.94;
  p.vita -= dt;
  if (p.vita <= 0) return false;
  if (primoMuro(vx0, vy0, p.x, p.y, mondo.mappa.muri)) return false;
  p.px = p.x;
  p.py = p.y;
  const r = p.raggio * (1 + (1 - p.vita / p.durata) * 1.5);    // si allarga
  for (const c of bersagli) {
    if (p.colpiti.has(c) || !puoColpire(p, c)) continue;
    if (Math.hypot(p.x - c.x, p.y - c.y) < CONFIG.giocatore.raggio + r) {
      p.colpiti.add(c);
      avvelena(c, p.tiratore);
    }
  }
  return true;
}

export function aggiornaProiettili(mondo, dt) {
  const raggioCorpo = CONFIG.giocatore.raggio;
  const bersagli = [...mondo.giocatori, ...mondo.alleati, ...mondo.nemici];
  const muri = mondo.mappa.muri;

  mondo.proiettili = mondo.proiettili.filter((p) => {
    if (p.tipo === 'nube') return aggiornaNube(mondo, p, dt, bersagli);
    const vx0 = p.px;
    const vy0 = p.py;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += p.vrot * dt;
    p.vita -= dt;
    if (p.tipo === 'razzo') fumo(mondo, p.x, p.y, p.h, 1, 0.8);   // scia

    if (p.parabola) {
      // lanciato a parabola (scatolone): cade per la gravità e si sfascia a terra
      p.vh -= CONFIG.proiettili.gravita * dt;
      p.h += p.vh * dt;
      if (p.h <= 0) {
        impatto(mondo, p, p.x, p.y, 12);
        suono('scatolata', p);
        return false;
      }
    } else if (p.vita < 0) {
      // fine della spinta
      if (p.esplosione) { impatto(mondo, p, p.x, p.y); return false; }
      p.vh -= CONFIG.proiettili.gravita * dt;
      p.h += p.vh * dt;
      if (p.h <= 0) {
        aggiungiBriciole(mondo, p.x, p.y, 0, p.colore, 4, 60);
        return false;
      }
    }

    // muri: segmento dal punto di prima a quello di adesso (niente colpi che "saltano" il muro)
    const urto = primoMuro(vx0, vy0, p.x, p.y, muri);
    if (urto) {
      // un passo indietro (circa 6 pixel), fuori dal muro
      const lungo = Math.hypot(p.x - vx0, p.y - vy0) || 1;
      const t = Math.max(0, urto.t - 6 / lungo);
      impatto(mondo, p, vx0 + (p.x - vx0) * t, vy0 + (p.y - vy0) * t);
      return false;
    }
    p.px = p.x;
    p.py = p.y;

    // ostacoli più alti del proiettile
    for (const o of mondo.ostacoli) {
      if (p.h < o.altezza && dentroImpronta(p.x, p.y, o)) {
        o.colpito = 0.25;
        impatto(mondo, p, p.x, p.y);
        return false;
      }
    }

    // scarafaggi: i corpi sono alti, basta un cerchio a terra (lo scatolone colpisce solo quando scende)
    if (p.parabola && p.h > 75) return true;
    for (const c of bersagli) {
      if (!puoColpire(p, c)) continue;
      if (Math.hypot(p.x - c.x, p.y - c.y) < (c.raggio || raggioCorpo) + p.raggio) {
        if (p.esplosione) {
          impatto(mondo, p, p.x, p.y);
        } else {
          const danno = c.squadra === 'giocatore' ? p.danno * CONFIG.nemici.dannoSulGiocatore : p.danno;
          colpisci(mondo, c, danno, p.vx, p.vy, { autore: p.tiratore, spinta: p.spinta ?? 140 });
          if (p.stordimento && !c.morto) c.stordito = Math.max(c.stordito || 0, p.stordimento);
          // cartellina dell'Infermiera furiosa: per un attimo tutto in bianco e nero
          if (p.biancoNero && c.umano && !c.morto) {
            c.borsettato = 0.6;
            if (c === mondo.giocatore) mondo.biancoNero = 0.6;
          }
          if (p.tipo === 'scatola') { impatto(mondo, p, p.x, p.y, 12); suono('scatolata', p); }
        }
        return false;
      }
    }
    return true;
  });
}
