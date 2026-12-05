// Crea le icone dell'app (web/icone/) da web/dev/icona.html con Edge headless. Server locale su 8550.
// uso: node video/crea_icone.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const CARTELLA = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'icone');
mkdirSync(CARTELLA, { recursive: true });
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORTA = 9352;
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORTA}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'edge-ico-'))}`, 'about:blank'], { stdio: 'ignore' });
try {
  let lista;
  for (let i = 0; i < 40; i++) { try { lista = await (await fetch(`http://127.0.0.1:${PORTA}/json/list`)).json(); break; } catch { await attendi(250); } }
  const ws = new WebSocket(lista.find((p) => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok) => ws.addEventListener('open', ok));
  let id = 0;
  const attese = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && attese.has(m.id)) { attese.get(m.id)(m); attese.delete(m.id); } });
  const invia = (method, params = {}) => new Promise((ok) => { const n = ++id; attese.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
  const valuta = async (espr) => (await invia('Runtime.evaluate', { expression: espr, returnByValue: true })).result?.result?.value;
  await invia('Page.navigate', { url: 'http://localhost:8550/dev/icona.html' });
  for (let i = 0; i < 40 && (await valuta('document.title')) !== 'pronto'; i++) await attendi(250);
  const file = {
    'icona-192.png': [192, false], 'icona-512.png': [512, false],
    'icona-maskable-512.png': [512, true], 'apple-touch-icon.png': [180, false], 'favicon-32.png': [32, false],
  };
  for (const [nome, [dim, mask]] of Object.entries(file)) {
    const dato = await valuta(`window.icona(${dim}, ${mask})`);
    writeFileSync(join(CARTELLA, nome), Buffer.from(dato.split(',')[1], 'base64'));
    console.log('scritta', nome);
  }
} catch (e) {
  console.log('FALLITO:', e.message);
} finally {
  edge.kill();
  process.exit(0);
}
