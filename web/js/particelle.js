// Particelle con altezza da terra (vista 3/4). Tipi:
//  briciola: frammenti che rimbalzano e svaniscono (colpi a vuoto, scintille)
//  succo:    gocce che toccando terra diventano macchie sul pavimento
//  arto:     zampe volanti che restano a terra dipinte sul pavimento
//  bossolo:  rimbalza una volta poi resta a terra dipinto
//  fumo:     sale e si allarga, niente gravità
//  fuoco:    fiammata breve, niente gravità

import { CONFIG } from './config.js';
import { macchia, dipingiArto, dipingiBossolo } from './splatter.js';

export function aggiungiBriciole(mondo, x, y, h, colore, n, forza = 120) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = forza * (0.3 + Math.random() * 0.7);
    const dur = 0.5 + Math.random() * 0.4;
    mondo.particelle.push({
      tipo: 'briciola', x, y, h,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.6,
      vh: 80 + Math.random() * 160,
      vita: dur, durata: dur,
      lato: 1.5 + Math.random() * 2,
      colore,
    });
  }
  const max = CONFIG.particelle.massimo;
  if (mondo.particelle.length > max) mondo.particelle.splice(0, mondo.particelle.length - max);
}

export function aggiornaParticelle(mondo, dt) {
  const g = CONFIG.particelle.gravita;
  mondo.particelle = mondo.particelle.filter((q) => {
    q.vita -= dt;
    if (q.vita <= 0) return false;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (q.rot !== undefined) q.rot += q.vrot * dt;

    if (q.tipo === 'fumo') {
      q.h += q.vh * dt;
      q.lato += 14 * dt;
      q.vx *= 0.97;
      q.vy *= 0.97;
      return true;
    }
    if (q.tipo === 'fuoco') {
      q.h += q.vh * dt;
      q.vx *= 0.9;
      q.vy *= 0.9;
      return true;
    }

    q.vh -= g * dt;
    q.h += q.vh * dt;
    if (q.h > 0) return true;

    // ha toccato terra
    q.h = 0;
    if (q.tipo === 'succo') {
      macchia(mondo, q.x, q.y, q.lato * 0.9, q.colore, 0.8);
      return false;
    }
    if (q.tipo === 'arto') {
      dipingiArto(mondo, q);
      return false;
    }
    if (q.tipo === 'bossolo') {
      if (q.rimbalzi++ < 1) {
        q.vh = -q.vh * 0.35;
        q.vx *= 0.5;
        q.vy *= 0.5;
        return true;
      }
      dipingiBossolo(mondo, q);
      return false;
    }
    // briciole: rimbalzo smorzato
    q.vh *= -0.3;
    q.vx *= 0.5;
    q.vy *= 0.5;
    return true;
  });
}
