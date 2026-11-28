// Armi: cadenza di fuoco, rinculo, munizioni, bossoli, suoni e creazione dei proiettili.
// I parametri di ogni arma stanno in CONFIG.armi.

import { CONFIG } from './config.js';
import { creaProiettile } from './proiettili.js';
import { aggiungiBriciole } from './particelle.js';
import { bossolo, fumo } from './splatter.js';
import { suono } from './audio.js';

export function creaArma(tipo, colpi) {
  return { tipo, attesa: 0, rinculo: 0, colpi: colpi ?? CONFIG.armi[tipo].colpi };
}

// s = chi spara (scarafaggio con .mira). imprecisione = radianti in più (nemici).
// Ritorna true se in questo tick ha sparato.
export function aggiornaArma(arma, s, fuoco, mondo, dt, imprecisione = 0) {
  const A = CONFIG.armi[arma.tipo];
  arma.attesa = Math.max(0, arma.attesa - dt);
  arma.rinculo = Math.max(0, arma.rinculo - dt * 6);
  if (!fuoco || !s.mira || arma.attesa > 0 || arma.colpi <= 0) return false;

  arma.attesa = A.cadenza;
  arma.rinculo = 1;
  arma.colpi -= 1;
  const ang = Math.atan2(s.mira.y, s.mira.x) + (Math.random() * 2 - 1) * (A.dispersione + imprecisione);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const x = s.x + dx * A.bocca;
  const y = s.y + dy * A.bocca;
  const h = CONFIG.mira.altezzaSparo;
  const p = creaProiettile(A, x, y, h, dx, dy, s);
  mondo.proiettili.push(p);
  if (A.proiettile === 'razzo') fumo(mondo, x, y, h, 5, 1.4);                // vampata di fumo
  else if (A.proiettile !== 'nube') aggiungiBriciole(mondo, x, y, h, p.colore, 2, 50);  // polverina / scintille
  if (A.bossoli) bossolo(mondo, s.x + dx * 14, s.y + dy * 14, h - 4, s.verso);
  // lo spray è continuo: un "pssst" ogni tanto invece che a ogni nube
  if (A.proiettile !== 'nube' || (arma.sbuffi = (arma.sbuffi || 0) + 1) % 4 === 1) suono(arma.tipo, s);
  return true;
}
