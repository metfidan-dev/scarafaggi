// Gira lo short: apre dev/regista.html a 1080x1920 in Edge headless, salva i fotogrammi JPEG e le due tracce WAV.
// uso: node gira_short.mjs <cartella-uscita> [lingua en|it] [video trailer|tane] [primo] [ultimo]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const OUT = process.argv[2];
const LINGUA = process.argv[3] || 'en';
const VIDEO = process.argv[4] || 'trailer';
const PRIMO = process.argv[5] !== undefined ? +process.argv[5] : 0;
const ULTIMO = process.argv[6] !== undefined ? +process.argv[6] : Infinity;
mkdirSync(join(OUT, 'f'), { recursive: true });
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORTA = 9351;
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  `--remote-debugging-port=${PORTA}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'edge-reg-'))}`,
  '--window-size=1080,1920', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
try {
  let lista;
  for (let i = 0; i < 40; i++) { try { lista = await (await fetch(`http://127.0.0.1:${PORTA}/json/list`)).json(); break; } catch { await attendi(250); } }
  const ws = new WebSocket(lista.find((p) => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok) => ws.addEventListener('open', ok));
  let id = 0;
  const attese = new Map();
  const errori = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && attese.has(m.id)) { attese.get(m.id)(m); attese.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errori.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errori.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const invia = (method, params = {}) => new Promise((ok) => { const n = ++id; attese.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
  const valuta = async (espr, promessa = false) => {
    const r = await invia('Runtime.evaluate', { expression: espr, returnByValue: true, awaitPromise: promessa });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  await invia('Runtime.enable');
  await invia('Page.enable');
  await invia('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
  await invia('Page.navigate', { url: `http://localhost:8550/dev/regista.html?lingua=${LINGUA}&video=${VIDEO}` });
  for (let i = 0; i < 60 && (await valuta('document.title')) !== 'pronto'; i++) await attendi(250);
  if ((await valuta('document.title')) !== 'pronto') throw new Error('pagina non pronta: ' + errori.join(' | '));
  const info = await valuta('JSON.stringify(window.regista.info())');
  const n = await valuta('window.regista.fotogrammi');
  console.log('info', info, 'fotogrammi', n);
  const fine = Math.min(n - 1, ULTIMO);
  for (let f = 0; f <= fine; f++) {
    const dato = await valuta(`window.regista.fotogramma(${f})`);
    if (f >= PRIMO) writeFileSync(join(OUT, 'f', `${String(f).padStart(4, '0')}.jpg`), Buffer.from(dato.split(',')[1], 'base64'));
    if (f % 60 === 0) console.log('fotogramma', f);
  }
  if (ULTIMO === Infinity) {
    const a = await valuta('window.regista.audio()', true);
    writeFileSync(join(OUT, 'suoni.wav'), Buffer.from(a.suoni, 'base64'));
    writeFileSync(join(OUT, 'musica.wav'), Buffer.from(a.musica, 'base64'));
    console.log('suoni registrati:', a.eventi);
  }
  console.log('ERRORI:', errori.length ? errori.join('\n') : 'nessuno');
} catch (e) {
  console.log('FALLITO:', e.message);
} finally {
  edge.kill();
  process.exit(0);
}
