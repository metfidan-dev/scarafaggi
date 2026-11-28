// Collegamento al server del co-op (WebSocket).
// In locale (PC o rete di casa) usa ws://<stesso host>:8560; online il server su Render.
// Si può forzare un server con ?server=wss://... nell'indirizzo.

import { CONFIG } from './config.js';

const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

export function indirizzoServer() {
  const forzato = new URLSearchParams(location.search).get('server');
  if (forzato) return forzato;
  const h = location.hostname;
  const locale = h === 'localhost' || h === '127.0.0.1'
    || /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  return locale ? `ws://${h}:${CONFIG.coop.portaLocale}` : CONFIG.coop.server;
}

// Il server gratuito di Render dorme dopo 15 minuti senza giocatori: lo si sveglia chiamando
// /salute finché risponde (può volerci quasi un minuto). alProgresso(secondi) per la schermata.
export async function svegliaServer(url, alProgresso) {
  const salute = `${url.replace(/^ws/, 'http')}/salute`;
  const inizio = Date.now();
  while (Date.now() - inizio < 90000) {
    try {
      const r = await fetch(salute, { cache: 'no-store' });
      if (r.ok) return true;
    } catch {
      // ancora addormentato o irraggiungibile: si riprova
    }
    alProgresso?.(Math.round((Date.now() - inizio) / 1000));
    await attendi(2000);
  }
  return false;
}

// Ritorna { pronto (Promise), invia(msg), chiudi(), suMessaggio(fn), suChiusura(fn) }
export function connetti(url) {
  const ws = new WebSocket(url);
  let alMessaggio = () => {};
  let allaChiusura = () => {};
  let chiusoDaMe = false;
  const pronto = new Promise((ok, ko) => {
    ws.addEventListener('open', () => ok());
    ws.addEventListener('error', () => ko(new Error('connessione fallita')));
  });
  ws.addEventListener('message', (e) => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    alMessaggio(m);
  });
  ws.addEventListener('close', () => { if (!chiusoDaMe) allaChiusura(); });
  return {
    pronto,
    invia: (msg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); },
    // messaggi veloci già pronti (vedi protocollo in server-coop/server.js)
    agliOspiti: (dest, d) => { if (ws.readyState === WebSocket.OPEN) ws.send(`A${dest}|${JSON.stringify({ t: 'd', d })}`); },
    allHost: (d) => { if (ws.readyState === WebSocket.OPEN) ws.send(`H${JSON.stringify(d)}`); },
    chiudi: () => { chiusoDaMe = true; ws.close(); },
    suMessaggio: (fn) => { alMessaggio = fn; },
    suChiusura: (fn) => { allaChiusura = fn; },
    get bufferizzati() { return ws.bufferedAmount; },
  };
}
