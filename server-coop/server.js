// Server di collegamento per il co-op di Scarafaggi.
// Non conosce il gioco: gestisce le "stanze" (codice di 4 lettere) e passa i messaggi tra
// chi ha creato la partita (host, che calcola il gioco) e gli ospiti.
//
// Protocollo (JSON):
//   client → server   { t: 'crea', dati }                 crea una stanza, diventi host (id 0)
//                     { t: 'entra', codice, dati }        entri come ospite (id 1, 2, ...)
//                     { t: 'a', a: 'tutti' | id, d }      (host) messaggio agli ospiti
//                     { t: 'h', d }                       (ospite) messaggio all'host
//   server → client   { t: 'creata', codice, id }  { t: 'entrato', codice, id }
//                     { t: 'arrivato', id, dati }  { t: 'uscito', id }   (all'host)
//                     { t: 'd', d, da? }           messaggio inoltrato
//                     { t: 'chiusa' }              l'host se n'è andato
//                     { t: 'errore', motivo }
// GET /salute risponde "ok" (Render lo usa per sapere se il server è vivo; il gioco lo chiama per svegliarlo).

import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORTA = Number(process.env.PORT) || 8560;
const MAX_GIOCATORI = 5;                    // host + 4 amici
const LETTERE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';  // niente I e O (si confondono con 1 e 0)

const stanze = new Map();                   // codice → { host, ospiti: Map(id → ws), prossimoId }

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url === '/salute') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`Server co-op di Scarafaggi: ${stanze.size} partite in corso`);
});

const wss = new WebSocketServer({ server, maxPayload: 512 * 1024 });

function invia(ws, msg) {
  if (ws && ws.readyState === ws.OPEN) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
}

function nuovoCodice() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERE[Math.floor(Math.random() * LETTERE.length)];
    if (!stanze.has(c)) return c;
  }
}

wss.on('connection', (ws) => {
  ws.vivo = true;
  ws.on('pong', () => { ws.vivo = true; });

  ws.on('message', (grezzo) => {
    let m;
    try { m = JSON.parse(grezzo); } catch { return; }
    const s = ws.stanza ? stanze.get(ws.stanza) : null;

    if (m.t === 'crea' && !ws.stanza) {
      const codice = nuovoCodice();
      stanze.set(codice, { host: ws, ospiti: new Map(), prossimoId: 1 });
      ws.stanza = codice;
      ws.id = 0;
      ws.host = true;
      invia(ws, { t: 'creata', codice, id: 0 });
      console.log(`stanza ${codice} creata (${stanze.size} in tutto)`);
    } else if (m.t === 'entra' && !ws.stanza) {
      const codice = String(m.codice || '').toUpperCase().trim();
      const stanza = stanze.get(codice);
      if (!stanza) return invia(ws, { t: 'errore', motivo: 'Partita non trovata: controlla il codice' });
      if (stanza.ospiti.size >= MAX_GIOCATORI - 1) return invia(ws, { t: 'errore', motivo: 'La partita è piena' });
      const id = stanza.prossimoId++;
      stanza.ospiti.set(id, ws);
      ws.stanza = codice;
      ws.id = id;
      invia(ws, { t: 'entrato', codice, id });
      invia(stanza.host, { t: 'arrivato', id, dati: m.dati || {} });
    } else if (m.t === 'a' && s && ws.host) {
      // dall'host agli ospiti: si serializza una volta sola anche se va a tutti
      const testo = JSON.stringify({ t: 'd', d: m.d });
      if (m.a === 'tutti') for (const o of s.ospiti.values()) invia(o, testo);
      else invia(s.ospiti.get(m.a), testo);
    } else if (m.t === 'h' && s && !ws.host) {
      invia(s.host, { t: 'd', da: ws.id, d: m.d });
    }
  });

  ws.on('close', () => {
    const s = ws.stanza ? stanze.get(ws.stanza) : null;
    if (!s) return;
    if (ws.host) {
      for (const o of s.ospiti.values()) invia(o, { t: 'chiusa' });
      stanze.delete(ws.stanza);
      console.log(`stanza ${ws.stanza} chiusa`);
    } else {
      s.ospiti.delete(ws.id);
      invia(s.host, { t: 'uscito', id: ws.id });
    }
  });
});

// Controllo periodico: chi non risponde al ping viene scollegato (connessioni "zombie")
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.vivo) { ws.terminate(); continue; }
    ws.vivo = false;
    ws.ping();
  }
}, 25000);

server.listen(PORTA, () => console.log(`Server co-op in ascolto sulla porta ${PORTA}`));
