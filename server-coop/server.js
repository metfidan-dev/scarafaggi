// Server di collegamento per il co-op di Scarafaggi.
// Non conosce il gioco: gestisce le "stanze" (codice di 4 lettere) e passa i messaggi tra
// chi ha creato la partita (host, che calcola il gioco) e gli ospiti.
//
// Protocollo:
//   Messaggi di controllo (JSON)
//     client → server  { t: 'crea', dati }             crea una stanza, diventi host (id 0)
//                      { t: 'entra', codice, dati }    entri come ospite (id 1, 2, ...)
//                      { t: 'a', a: 'tutti'|id, d }    (host) messaggio agli ospiti (lento: viene riletto)
//                      { t: 'h', d }                   (ospite) messaggio all'host (idem)
//     server → client  { t: 'creata', codice, id }  { t: 'entrato', codice, id }
//                      { t: 'arrivato', id, dati }  { t: 'uscito', id }   (all'host)
//                      { t: 'chiusa' }  { t: 'errore', motivo }
//   Messaggi veloci (testo già pronto, il server NON lo rilegge: niente lavoro di CPU)
//     host → server    "A<dest>|<testo>"   dest = 'tutti' o id; <testo> va inoltrato così com'è
//     ospite → server  "H<json>"           arriva all'host come {"t":"d","da":<id>,"d":<json>}
//
// I messaggi sono compressi (permessage-deflate): il traffico scende di parecchio.
// GET /salute → "ok" (Render e il gioco lo usano per svegliare il server)
// GET /statistiche → partite, connessioni, traffico dall'avvio (JSON)

import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORTA = Number(process.env.PORT) || 8560;
const MAX_GIOCATORI = 5;                    // host + 4 amici
const LETTERE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';  // niente I e O (si confondono con 1 e 0)

const stanze = new Map();                   // codice → { host, ospiti: Map(id → ws), prossimoId }
const traffico = { inviatiChiusi: 0, ricevutiChiusi: 0, partiteTotali: 0, avvio: Date.now() };

function statistiche() {
  let inviati = traffico.inviatiChiusi;
  let ricevuti = traffico.ricevutiChiusi;
  for (const ws of wss.clients) {
    inviati += ws.presa?.bytesWritten || 0;
    ricevuti += ws.presa?.bytesRead || 0;
  }
  const ore = (Date.now() - traffico.avvio) / 3600000;
  return {
    partite: stanze.size,
    connessioni: wss.clients.size,
    partiteDallAvvio: traffico.partiteTotali,
    oreDallAvvio: Math.round(ore * 100) / 100,
    mbInviati: Math.round(inviati / 10485.76) / 100,
    mbRicevuti: Math.round(ricevuti / 10485.76) / 100,
  };
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url === '/salute') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  } else if (req.url === '/statistiche') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(statistiche()));
  } else {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Server co-op di Scarafaggi: ${stanze.size} partite in corso`);
  }
});

const wss = new WebSocketServer({
  server,
  maxPayload: 512 * 1024,
  perMessageDeflate: {
    zlibDeflateOptions: { level: 4 },       // buon compromesso tra compressione e CPU
    threshold: 200,                         // i messaggi piccoli (comandi) non si comprimono
    concurrencyLimit: 8,
  },
});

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

function controllo(ws, m) {
  const s = ws.stanza ? stanze.get(ws.stanza) : null;
  if (m.t === 'crea' && !ws.stanza) {
    const codice = nuovoCodice();
    stanze.set(codice, { host: ws, ospiti: new Map(), prossimoId: 1 });
    traffico.partiteTotali++;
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
    inoltraAgliOspiti(s, String(m.a), JSON.stringify({ t: 'd', d: m.d }));
  } else if (m.t === 'h' && s && !ws.host) {
    invia(s.host, { t: 'd', da: ws.id, d: m.d });
  }
  return undefined;
}

function inoltraAgliOspiti(s, dest, testo) {
  if (dest === 'tutti') for (const o of s.ospiti.values()) invia(o, testo);
  else invia(s.ospiti.get(Number(dest)), testo);
}

wss.on('connection', (ws, req) => {
  ws.vivo = true;
  ws.presa = req.socket;                    // per contare il traffico
  ws.on('pong', () => { ws.vivo = true; });

  ws.on('message', (dati) => {
    const testo = dati.toString();
    const s = ws.stanza ? stanze.get(ws.stanza) : null;
    // messaggi veloci: inoltrati senza rileggerli
    if (testo[0] === 'A') {
      if (!s || !ws.host) return;
      const barra = testo.indexOf('|');
      if (barra < 0) return;
      inoltraAgliOspiti(s, testo.slice(1, barra), testo.slice(barra + 1));
      return;
    }
    if (testo[0] === 'H') {
      if (!s || ws.host) return;
      invia(s.host, `{"t":"d","da":${ws.id},"d":${testo.slice(1)}}`);
      return;
    }
    let m;
    try { m = JSON.parse(testo); } catch { return; }
    controllo(ws, m);
  });

  ws.on('close', () => {
    traffico.inviatiChiusi += ws.presa?.bytesWritten || 0;
    traffico.ricevutiChiusi += ws.presa?.bytesRead || 0;
    ws.presa = null;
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
