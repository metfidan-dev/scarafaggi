// Ondate: pausa → combattimento (i rivali escono dalle tane uno alla volta) →
// ondata superata (riepilogo soldi, un po' di vita) → pausa → ondata successiva.

import { CONFIG } from './config.js';
import { conFacilita } from './nemici.js';
import { scegliSpeciale, generaRivali } from './antipatici.js';
import { preparaBossOndata, controllaBossOndata } from './boss.js';
import { lineaLibera } from './collisioni.js';
import { suono } from './audio.js';
import { festeggiaTutti } from './festa.js';

export function creaOndate() {
  return {
    numero: 0,
    fase: 'pausa',
    timer: CONFIG.ondate.primaPausa,
    daGenerare: 0,
    prossima: 0,
    banner: null,              // { titolo, sotto, vita, durata }
  };
}

function banner(o, titolo, sotto, durata = 2.2) {
  o.banner = { titolo, sotto, vita: durata, durata };
}

// Sceglie una tana lontana dai giocatori e fuori dalla loro vista (se nessuna va bene, la più lontana)
export function scegliTana(mondo) {
  const vivi = mondo.giocatori.filter((g) => !g.morto);
  const muri = mondo.mappa.muri;
  const dist = (t) => Math.min(...vivi.map((g) => Math.hypot(t.x - g.x, t.y - g.y)));
  const vista = (t) => vivi.some((g) => Math.hypot(t.x - g.x, t.y - g.y) < mondo.mappa.ambiente.raggio
    && lineaLibera(g.x, g.y, t.x, t.y, muri));
  const buone = mondo.tane.filter((t) => dist(t) > CONFIG.ondate.distanzaMinimaComparsa && !vista(t));
  if (buone.length) return buone[Math.floor(Math.random() * buone.length)];
  return mondo.tane.reduce((a, b) => (dist(a) > dist(b) ? a : b));
}

// Tipo di rivale in base all'ondata (o al livello, nella modalità "Chiudi le tane")
export function scegliTipo(numero) {
  const O = CONFIG.ondate;
  const quotaMitra = Math.min(O.quotaMitraMax, (numero - 1) * O.quotaMitraPerOndata);
  const quotaBombe = numero < O.bombaroliDa ? 0
    : Math.min(O.quotaBombaroliMax, (numero - O.bombaroliDa + 1) * O.quotaBombaroliPerOndata);
  const r = Math.random();
  if (r < quotaBombe) return 'bombarolo';
  if (r < quotaBombe + quotaMitra) return 'mitragliere';
  return 'teppista';
}

export function aggiornaOndate(stato, dt) {
  const O = CONFIG.ondate;
  const o = stato.ondate;
  const mondo = stato.mondo;

  if (o.banner) {
    o.banner.vita -= dt;
    if (o.banner.vita <= 0) o.banner = null;
  }
  if (mondo.giocatori.every((g) => g.morto)) return;

  // ondata superata: un attimo per raccogliere le monete, poi si apre il negozio (main.js mette in pausa)
  if (o.fase === 'superata') {
    o.timer -= dt;
    if (o.timer <= 0) {
      o.fase = 'negozio';
      stato.negozioAperto = true;
    }
    return;
  }
  if (o.fase === 'negozio') return;

  if (o.fase === 'pausa') {
    o.timer -= dt;
    if (o.timer <= 0) {
      o.numero++;
      o.fase = 'combattimento';
      o.daGenerare = O.base + (o.numero - 1) * O.incremento;
      o.totale = o.daGenerare;
      o.prossima = 0.5;
      banner(o, `Ondata ${o.numero}`, `${o.totale} rivali in arrivo`);
      suono('ondata');
      preparaBossOndata(o);                    // arriverà il boss in questa ondata? (boss.js)
    }
    return;
  }

  // combattimento (gli insetti non contano per il limite di rivali insieme: sono piccoli e in gruppo)
  const vivi = mondo.nemici.filter((n) => !n.morto).length;
  const viviGrossi = mondo.nemici.filter((n) => !n.morto && !n.insetto).length;
  o.prossima -= dt;
  const F = CONFIG.facilita;
  const maxInsieme = Math.round(conFacilita(o.numero, O.maxInsieme, F.maxInsieme));
  if (o.daGenerare > 0 && o.prossima <= 0 && viviGrossi < maxInsieme) {
    const t = scegliTana(mondo);
    // ogni tanto, al posto di un rivale normale, un antipatico o un gruppo di insetti (antipatici.js)
    const tipo = scegliSpeciale(o.numero, mondo) || scegliTipo(o.numero);
    mondo.nemici.push(...generaRivali(tipo, t.x, t.y, o.numero));
    o.daGenerare--;
    o.prossima = conFacilita(o.numero, O.intervalloComparsa, F.intervallo);
  }
  controllaBossOndata(stato);
  if (o.daGenerare === 0 && vivi === 0) {
    for (const g of mondo.giocatori) {
      if (!g.morto) g.vita = Math.min(g.vitaMax, g.vita + CONFIG.giocatore.curaFineOndata);
    }
    const bonus = CONFIG.punteggio.bonusOndata * o.numero;
    stato.punteggio += bonus;
    o.fase = 'superata';
    o.timer = O.attesaNegozio;
    banner(o, `Ondata ${o.numero} superata!`, `+${bonus} punti · si apre il negozio`, 2.5);
    suono('vittoria');
    festeggiaTutti(mondo, 0.55);
  }
}

// Chiusura del negozio: breve pausa e poi l'ondata successiva
export function chiudiNegozio(stato) {
  stato.negozioAperto = false;
  stato.ondate.fase = 'pausa';
  stato.ondate.timer = CONFIG.ondate.pausaTra;
}

// Rivali ancora da battere nell'ondata in corso (per l'HUD)
export function rivaliRimasti(stato) {
  return stato.ondate.daGenerare + stato.mondo.nemici.filter((n) => !n.morto).length;
}
