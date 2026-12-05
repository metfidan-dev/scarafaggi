// Danni (giubbotto prima della vita), veleno, morte con splatter e spinte tra personaggi.

import { CONFIG } from './config.js';
import { schizzo, spiaccica } from './splatter.js';
import { aggiungiBriciole } from './particelle.js';
import { suono } from './audio.js';
import { aggiungiTesto } from './testi.js';

// (dx, dy) = direzione del colpo.
// opz: spinta (contraccolpo), esplosivo (morte "esagerata"), ignoraArmatura (veleno),
//      silenzioso (niente schizzi né suoni: tick del veleno), autore (chi ha colpito)
export function colpisci(mondo, c, danno, dx, dy, opz = {}) {
  if (c.morto) return;
  // taglio: colpo corpo a corpo (mischia.js): se muore viene tagliato in due con questa inclinazione
  const { spinta = 140, esplosivo = false, ignoraArmatura = false, silenzioso = false, autore = null, taglio } = opz;
  // curva d'ingresso: i rivali delle prime ondate fanno meno male ai giocatori
  if (c.squadra === 'giocatore' && autore?.squadra === 'nemici' && autore.moltDanno) danno *= autore.moltDanno;
  if (c.umano && danno > 0) c.senzaColpi = 0;           // (rigenerazione) appena colpito

  // il giubbotto assorbe per primo
  if (!ignoraArmatura && c.armatura > 0) {
    const assorbito = Math.min(c.armatura, danno);
    c.armatura -= assorbito;
    danno -= assorbito;
    aggiungiBriciole(mondo, c.x, c.y, 55, '#9fb3c8', 4, 120);   // scintille sul giubbotto
    if (!silenzioso) suono('clang', c);
  }

  const v = Math.hypot(dx, dy) || 1;
  c.vx += (dx / v) * spinta;
  c.vy += (dy / v) * spinta;
  if (danno <= 0) { c.lampo = 0.06; return; }

  c.vita -= danno;
  c.lampo = silenzioso ? 0.04 : 0.12;
  if (!silenzioso) {
    schizzo(mondo, c.x, c.y, 50, dx, dy, CONFIG.splatter.goccePerColpo);
    if (c === mondo.giocatore) {                // feedback solo per chi gioca su questo schermo
      suono('ahi');
      mondo.scossa = Math.max(mondo.scossa, 0.15);
      mondo.dolore = 1;                         // bordo rosso sullo schermo
    } else {
      suono('splat', c);
    }
  }
  // sopravvissuto a un'esplosione: stordito (occhi a spirale)
  if (esplosivo && c.vita > 0) c.stordito = CONFIG.stordimento.durata;
  if (c.vita <= 0) {
    c.vita = 0;
    c.morto = true;
    c.tempoMorte = 0;
    c.mortoEsplosione = esplosivo;             // occhi a spirale invece della X
    if (taglio !== undefined && !c.umano) {
      c.tagliato = taglio;                     // diviso in due (render.js)
      schizzo(mondo, c.x, c.y, 55, dx, dy, CONFIG.splatter.goccePerMorte);
      aggiungiTesto(mondo, 'TAGLIATO IN DUE!', c.x, c.y - 60, '#ffe14d');
    }
    spiaccica(mondo, c, esplosivo);
    suono('morte', c);
    // un giocatore che muore chiede disperato del dottore
    if (c.umano) {
      suono('duktur', c, 0.3);
      aggiungiTesto(mondo, 'DÜKTUR YOKMU DÜKTUR!', c.x, c.y - 10, '#ffffff', undefined, true);
    }
    if (c.squadra === 'nemici') {
      mondo.uccisioni.push({ tipo: c.tipoNemico, x: c.x, y: c.y, daGiocatore: autore?.squadra === 'giocatore' });
    }
  }
}

// Avvelena (lo spray): il timer si rinnova a ogni nube che ti tocca
export function avvelena(c, autore) {
  if (c.morto) return;
  c.veleno = CONFIG.veleno.durata;
  c.velenoAutore = autore;
}

// Veleno in corso: danni a scatti, ignora il giubbotto, colpi di tosse verdi
export function aggiornaVeleno(mondo, lista, dt) {
  const V = CONFIG.veleno;
  for (const c of lista) {
    if (!c.veleno || c.morto) continue;
    c.veleno = Math.max(0, c.veleno - dt);
    c.tickVeleno = (c.tickVeleno || 0) + dt;
    if (c.tickVeleno >= V.ogni) {
      c.tickVeleno = 0;
      aggiungiBriciole(mondo, c.x, c.y, 90, '#9be15d', 3, 50);
      colpisci(mondo, c, V.dps * V.ogni, 0, 0, {
        spinta: 0, ignoraArmatura: true, silenzioso: true, autore: c.velenoAutore,
      });
    }
  }
}

// Gli scarafaggi vivi non si compenetrano: si spingono a vicenda
// (le mosche volano: non spingono nessuno; gli insetti piccoli ingombrano meno)
export function separaPersonaggi(lista) {
  const R = CONFIG.giocatore.raggio;
  for (let i = 0; i < lista.length; i++) {
    const a = lista[i];
    if (a.morto || a.vola) continue;
    for (let j = i + 1; j < lista.length; j++) {
      const b = lista[j];
      if (b.morto || b.vola) continue;
      const minimo = ((a.raggio || R) + (b.raggio || R)) * 0.8;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= minimo || d === 0) continue;
      const spinta = (minimo - d) / 2;
      a.x -= (dx / d) * spinta;
      a.y -= (dy / d) * spinta;
      b.x += (dx / d) * spinta;
      b.y += (dy / d) * spinta;
    }
  }
}
