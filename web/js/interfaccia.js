// Menu in HTML sopra al canvas: menu iniziale, potenziamenti permanenti, negozio tra le ondate,
// pausa e fine partita. Le icone sono disegnate con le stesse funzioni del gioco.

import { CONFIG } from './config.js';
import { vociNegozio, compra, vociPotenziamenti, compraPotenziamento } from './negozio.js';
import { salvaProfilo } from './salvataggio.js';
import { audioAttivo, alternaAudio, sbloccaAudio } from './audio.js';
import { disegnaArma } from './disegnoArmi.js';
import { disegnaArmaMischia } from './disegnoMischia.js';
import { disegnaStimpack, disegnaFormaGranata, disegnaIconaMina } from './disegnoOggetti.js';
import { creaScarafaggio } from './scarafaggio.js';
import { disegnaScarafaggio } from './disegnoScarafaggio.js';
import { disegnaIconaC4 } from './c4.js';
import { ELENCO_MAPPE } from './mappa.js';
import { tr, LINGUE, linguaAttuale, impostaLingua } from './lingua.js';
import { COLORI_CORAZZA, TIPI_SCARAFAGGIO, aspettoValido, costumePer } from './aspetto.js';
import { LIVELLI } from './livelli.js';
import { suIOS, comeApp } from './schermo.js';

const MODALITA = {
  ondate: { nome: 'Ondate', spiega: 'resisti a ondate sempre più toste; negozio tra un\'ondata e l\'altra' },
  tane: { nome: 'Chiudi le tane', spiega: 'chiudi tutte le tane col C4 prima che gli scavatori ne aprano altre; negozio al frigo' },
  // soloDaSoli: non compare nella lobby del co-op
  percorso: { nome: 'Percorso', spiega: 'di lato, a piattaforme: corri, salta in testa ai rivali e spara dritto fino alla zuccheriera', soloDaSoli: true },
  // senzaAmbiente: ha la sua mappa (la torta), non si sceglie l'ambiente né l'arma di partenza
  turni: { nome: 'Sfida a turni', spiega: 'squadre di scarafaggi a turni su una torta che si sbriciola: mira, potenza e vento. Online con gli amici o a turno sullo stesso telefono', senzaAmbiente: true },
};

// ---------- icone ----------

function tela(w, h) {
  const c = document.createElement('canvas');
  const r = Math.min(window.devicePixelRatio || 1, 2);
  c.width = w * r;
  c.height = h * r;
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  const ctx = c.getContext('2d');
  ctx.scale(r, r);
  return { c, ctx };
}

function disegnaScarafaggioIcona(ctx, x, y, scala, costume, arma) {
  const s = creaScarafaggio(0, 0, { costume, arma });
  s.sguardo = { x: 0.3, y: 0.3 };
  s.tempo = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scala, scala);
  disegnaScarafaggio(ctx, s);
  ctx.restore();
}

// Anteprima di uno scarafaggio con un certo aspetto (colore della corazza + tipo)
function anteprimaAspetto(aspetto, maglia, w = 80, h = 104, scala = 0.62) {
  const { c, ctx } = tela(w, h);
  disegnaScarafaggioIcona(ctx, w / 2, h - 6, scala, costumePer(aspetto, maglia), 'fionda');
  return c;
}

function icona(id) {
  const { c, ctx } = tela(60, 46);
  if (id === 'stimpack') disegnaStimpack(ctx, 30, 24, 1.7);
  else if (id === 'munizioni') {
    ctx.fillStyle = '#5d6b2f';
    ctx.strokeStyle = '#2c3313';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(14, 22, 32, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8c547';
    for (const dx of [20, 28, 36]) {
      ctx.beginPath();
      ctx.roundRect(dx - 2, 10, 5, 12, 2.5);
      ctx.fill();
    }
  } else if (id === 'granate') {
    ctx.save();
    ctx.scale(1.6, 1.6);
    disegnaFormaGranata(ctx, 14, 16, -0.3);
    disegnaFormaGranata(ctx, 24, 16, 0.3);
    ctx.restore();
  } else if (id === 'mine') disegnaIconaMina(ctx, 30, 28, 1.6);
  else if (id === 'c4') disegnaIconaC4(ctx, 30, 28, 1.5);
  else if (id === 'giubbotto') {
    ctx.fillStyle = '#4f5d6e';
    ctx.strokeStyle = '#2b333d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 8); ctx.lineTo(25, 8); ctx.lineTo(30, 16); ctx.lineTo(35, 8); ctx.lineTo(42, 8);
    ctx.lineTo(46, 16); ctx.lineTo(44, 40); ctx.lineTo(16, 40); ctx.lineTo(14, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3e4a58';
    ctx.fillRect(19, 26, 8, 7);
    ctx.fillRect(33, 26, 8, 7);
    ctx.fillStyle = '#7a8796';
    ctx.fillRect(19, 19, 22, 3);
  } else if (id === 'vita') {
    ctx.fillStyle = '#e0533d';
    ctx.beginPath();
    ctx.moveTo(30, 38);
    ctx.bezierCurveTo(8, 22, 18, 4, 30, 15);
    ctx.bezierCurveTo(42, 4, 52, 22, 30, 38);
    ctx.fill();
  } else if (id === 'aiutante') {
    disegnaScarafaggioIcona(ctx, 30, 45, 0.27, { maglia: 'camicia', colore: '#e8574a', fiori: '#ffe066' }, 'mitra');
  } else if (id.startsWith('arma:')) {
    disegnaArma(ctx, id.slice(5), 24, 26, 0, 1, 0);
  } else if (id.startsWith('mischia:')) {
    disegnaArmaMischia(ctx, id.slice(8), 9, 44, -0.65);
  }
  return c;
}

// ---------- costruzione ----------

// i testi si scrivono in italiano e si mostrano nella lingua scelta (lingua.js)
function el(tag, classe, testo) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo !== undefined) e.textContent = tr(String(testo));
  return e;
}

// iPhone da Safari: lo schermo intero non esiste per le pagine web, si ottiene aggiungendo il gioco alla Home
// (manifest.webmanifest + meta apple-*). L'avviso si chiude con la × e non torna più.
const CHIAVE_AVVISO_HOME = 'scarafaggi.avvisoHome';
function avvisoSchermataHome() {
  if (!suIOS || comeApp || localStorage.getItem(CHIAVE_AVVISO_HOME)) return null;
  const box = el('div', 'avviso-home');
  box.append(el('span', '', '📲 Per giocare a schermo intero: tocca ⋯ o Condividi ⬆️ e poi «Aggiungi alla schermata Home»'));
  const chiudi = el('button', 'chiudi', '×');
  chiudi.addEventListener('click', (e) => {
    e.stopPropagation();
    localStorage.setItem(CHIAVE_AVVISO_HOME, '1');
    box.remove();
  });
  box.append(chiudi);
  return box;
}

function bottone(testo, azione, classe = '') {
  const b = el('button', `bottone ${classe}`, testo);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    sbloccaAudio();
    azione();
  });
  return b;
}

// azioni: { gioca, riprendi, ricomincia, menu, chiudiNegozio }
export function creaInterfaccia(radice, azioni) {
  let corrente = null;
  let profilo = null;
  let stato = null;

  function apri(contenuto) {
    radice.replaceChildren(contenuto);
    radice.classList.add('visibile');
  }

  function chiudi() {
    radice.classList.remove('visibile');
    radice.replaceChildren();
    corrente = null;
  }

  // chip per scegliere l'ambiente + la sua descrizione
  function sceltaAmbiente(attuale, scegli) {
    const box = el('div', '');
    const riga = el('div', 'scelta');
    riga.append(el('span', 'etichetta', 'Ambiente:'));
    for (const m of ELENCO_MAPPE) {
      riga.append(bottone(m.nome, () => scegli(m.id), `chip ${attuale === m.id ? 'scelto' : ''}`));
    }
    const desc = ELENCO_MAPPE.find((m) => m.id === attuale)?.descrizione || '';
    box.append(riga, el('p', 'sottotitolo', desc));
    return box;
  }

  // ---- aspetto del proprio scarafaggio: nome (facoltativo), colore della corazza, tipo ----
  let bozzaNome = null;          // il nome che si sta scrivendo (sopravvive ai ridisegni della sala d'attesa)
  function editorAspetto({ conNome = false, maglia } = {}) {
    const a = aspettoValido(profilo.aspetto);
    const scegli = (nuovo) => {
      azioni.cambiaAspetto?.(undefined, nuovo);
      if (corrente !== 'lobby') ridisegna();         // in sala d'attesa ridisegna già main.js
    };
    const box = el('div', 'aspetto');
    box.append(anteprimaAspetto(a, maglia));
    if (conNome) {
      const nome = el('input', 'campo');
      nome.placeholder = tr('Il tuo nome');
      nome.maxLength = 14;
      nome.value = bozzaNome ?? profilo.nome ?? '';
      nome.addEventListener('input', () => { bozzaNome = nome.value; });
      nome.addEventListener('change', () => { bozzaNome = null; azioni.cambiaAspetto?.(nome.value, null); });
      if (bozzaNome !== null) setTimeout(() => { nome.focus(); nome.setSelectionRange(nome.value.length, nome.value.length); }, 0);
      box.append(nome);
    }
    const colori = el('div', 'scelta');
    for (const [id, C] of Object.entries(COLORI_CORAZZA)) {
      const b = el('button', `campione ${a.colore === id ? 'scelto' : ''}`);
      b.style.background = C.campione;
      b.title = tr(C.nome);
      b.setAttribute('aria-label', tr(C.nome));
      b.addEventListener('click', (e) => { e.stopPropagation(); sbloccaAudio(); scegli({ ...a, colore: id }); });
      colori.append(b);
    }
    const tipi = el('div', 'scelta');
    for (const [id, T] of Object.entries(TIPI_SCARAFAGGIO)) {
      tipi.append(bottone(T.nome, () => scegli({ ...a, tipo: id }), `chip ${a.tipo === id ? 'scelto' : ''}`));
    }
    box.append(colori, tipi);
    return box;
  }

  function aspetto() {
    const s = el('div', 'schermata stretta');
    s.append(el('h2', '', '🎨 Il tuo scarafaggio'), el('p', 'sottotitolo', 'Colore della corazza e tipo: valgono da soli e con gli amici'));
    s.append(editorAspetto({ conNome: true }));
    const a = el('div', 'azioni');
    a.append(bottone('◀ Indietro', () => mostra('menu')));
    s.append(a);
    return s;
  }

  function rigaAudio() {
    return bottone(audioAttivo() ? '🔊 Audio sì' : '🔇 Audio no', () => { alternaAudio(); ridisegna(); }, 'piccolo');
  }

  // ---- menu iniziale ----
  function menu() {
    const s = el('div', 'schermata menu');
    const { c, ctx } = tela(120, 150);
    disegnaScarafaggioIcona(ctx, 60, 142, 0.95, costumePer(profilo.aspetto), profilo.armaIniziale);
    c.className = 'eroe';
    s.append(c, el('h1', '', 'LÜLÜ BUGS'), el('p', 'sottotitolo', 'scarafaggi armati, tutti contro tutti'));
    const avviso = avvisoSchermataHome();
    if (avviso) s.append(avviso);

    // scelta della modalità
    const sceltaModo = el('div', 'scelta');
    sceltaModo.append(el('span', 'etichetta', 'Modalità:'));
    for (const [id, m] of Object.entries(MODALITA)) {
      sceltaModo.append(bottone(m.nome, () => {
        profilo.modalita = id;
        salvaProfilo(profilo);
        azioni.anteprima?.(profilo.mappa);         // sullo sfondo si vede subito la nuova modalità
        ridisegna();
      }, `chip ${profilo.modalita === id ? 'scelto' : ''}`));
    }
    s.append(sceltaModo, el('p', 'sottotitolo', (MODALITA[profilo.modalita] || MODALITA.ondate).spiega));
    const percorso = profilo.modalita === 'percorso';
    const turni = profilo.modalita === 'turni';

    // scelta dell'ambiente (il Percorso ha i suoi livelli, la Sfida a turni la sua torta)
    if (!percorso && !turni) {
      s.append(sceltaAmbiente(profilo.mappa, (id) => {
        profilo.mappa = id;
        salvaProfilo(profilo);
        azioni.anteprima?.(id);
        ridisegna();
      }));
    }

    // Percorso: scelta del livello (si sbloccano finendo il precedente)
    if (percorso) {
      const sceltaLiv = el('div', 'scelta');
      sceltaLiv.append(el('span', 'etichetta', 'Livello:'));
      const sbloccati = profilo.percorsoSbloccati || 1;
      LIVELLI.forEach((L, i) => {
        const chiuso = i >= sbloccati;
        const b = bottone(chiuso ? '{n} · {nome} 🔒' : '{n} · {nome}', () => {
          profilo.livelloPercorso = i;
          salvaProfilo(profilo);
          azioni.anteprima?.(profilo.mappa);
          ridisegna();
        }, `chip ${Math.min(profilo.livelloPercorso || 0, sbloccati - 1) === i ? 'scelto' : ''}`);
        b.textContent = tr(chiuso ? '{n} · {nome} 🔒' : '{n} · {nome}', { n: i + 1, nome: L.nome });
        b.disabled = chiuso;
        sceltaLiv.append(b);
      });
      s.append(sceltaLiv);
    }

    const info = el('div', 'info');
    if (turni) {
      info.append(el('div', '', '▶ GIOCA: due squadre sullo stesso telefono, a turno · 👥 con gli amici: ognuno la sua squadra, online'));
    } else if (percorso) {
      const r = profilo.recordPercorso;
      const tempo = r.tempoMigliore ? ` · più veloce ${Math.floor(r.tempoMigliore / 60)}:${String(Math.floor(r.tempoMigliore % 60)).padStart(2, '0')}` : '';
      info.append(el('div', '', `🏆 Record: ${r.punteggio} punti · arrivi ${r.vittorie}${tempo}`));
    } else if (profilo.modalita === 'tane') {
      const r = profilo.recordTane;
      const tempo = r.tempoMigliore ? ` · più veloce ${Math.floor(r.tempoMigliore / 60)}:${String(Math.floor(r.tempoMigliore % 60)).padStart(2, '0')}` : '';
      info.append(el('div', '', `🏆 Record: ${r.punteggio} punti · vittorie ${r.vittorie}${tempo}`));
    } else {
      const r = profilo.record;
      info.append(el('div', '', `🏆 Record: ${r.punteggio} punti · ondata ${r.ondata}`));
    }
    info.append(el('div', '', `🐷 Salvadanaio: ${profilo.salvadanaio} monete`));
    s.append(info);

    // scelta dell'arma iniziale (tra quelle sbloccate; nel Percorso si spara sempre con la fionda)
    if (!percorso && !turni) {
      const scelta = el('div', 'scelta');
      scelta.append(el('span', 'etichetta', 'Parti con:'));
      for (const tipo of profilo.armiSbloccate) {
        const b = bottone(CONFIG.armi[tipo].nome, () => {
          profilo.armaIniziale = tipo;
          salvaProfilo(profilo);
          ridisegna();
        }, `chip ${profilo.armaIniziale === tipo ? 'scelto' : ''}`);
        scelta.append(b);
      }
      s.append(scelta);
    }

    const azioniMenu = el('div', 'azioni');
    azioniMenu.append(
      bottone('▶ GIOCA', azioni.gioca, 'grande'),
      bottone('👥 Gioca con gli amici', () => mostra('coop', {})),
      bottone('🎨 Il tuo scarafaggio', () => mostra('aspetto')),
      bottone('⭐ Potenziamenti', () => mostra('potenziamenti')),
      rigaAudio(),
    );
    // lingua (si ricorda; il mondo si ridisegna con le scritte nella nuova lingua)
    const sceltaLingua = el('div', 'scelta');
    sceltaLingua.append(el('span', 'etichetta', '🌐'));
    for (const [id, nome] of Object.entries(LINGUE)) {
      const b = bottone('', () => {
        impostaLingua(id);
        azioni.anteprima?.(profilo.mappa);
        ridisegna();
      }, `chip ${linguaAttuale() === id ? 'scelto' : ''}`);
      b.textContent = nome;
      sceltaLingua.append(b);
    }
    s.append(sceltaLingua);
    s.append(azioniMenu, el('p', 'comandi', percorso
      ? 'PC: A/D o frecce corri · Spazio/W salta (tieni premuto per saltare più in alto) · J o clic spara · P pausa · M audio'
      : turni
        ? 'PC: A/D cammina · Invio salta · mouse mira, tieni premuto il sinistro e lascia per sparare (o W/S e Spazio) · 1-7 o Q/E arma · P pausa'
        : 'PC: WASD muovi · mouse mira e spara · Spazio granata · Q mina · F piazza C4 · G detona · E prendi/frigo · P pausa · M audio'));
    return s;
  }

  // ---- potenziamenti permanenti ----
  function potenziamenti() {
    const s = el('div', 'schermata');
    s.append(el('h2', '', '⭐ Potenziamenti'), el('p', 'sottotitolo', `Salvadanaio: ${profilo.salvadanaio} monete · valgono per tutte le partite`));
    const lista = el('div', 'lista');
    for (const v of vociPotenziamenti(profilo)) {
      const riga = el('div', 'voce');
      const testoV = el('div', 'testo');
      testoV.append(el('strong', '', v.nome), el('span', '', v.descrizione));
      if (v.livelli) testoV.append(el('span', 'livello', '●'.repeat(v.livello) + '○'.repeat(v.livelli - v.livello)));
      const b = v.motivo
        ? el('span', 'motivo', v.motivo)
        : bottone(`${v.prezzo} 🪙`, () => { compraPotenziamento(profilo, v.id); ridisegna(); }, 'prezzo');
      if (!v.motivo && !v.disponibile) b.disabled = true;
      riga.append(icona(v.icona.startsWith('arma:') ? v.icona : v.icona), testoV, b);
      lista.append(riga);
    }
    s.append(lista, el('div', 'azioni'));
    s.lastChild.append(bottone('◀ Indietro', () => mostra('menu')));
    return s;
  }

  // ---- negozio tra le ondate ----
  function negozio() {
    const s = el('div', 'schermata');
    const alFrigo = stato.modalita === 'tane';
    s.append(
      el('h2', '', alFrigo ? '🧊 Il frigo-market' : `🛒 Negozio · ondata ${stato.ondate.numero} superata`),
      el('p', 'sottotitolo', `Hai ${stato.mondo.giocatore.soldi} monete`),
    );
    const lista = el('div', 'lista');
    for (const v of vociNegozio(stato)) {
      const riga = el('div', `voce ${v.motivo ? 'spenta' : ''}`);
      const testoV = el('div', 'testo');
      testoV.append(el('strong', '', v.nome), el('span', '', v.motivo || v.descrizione));
      // nel co-op l'ospite chiede all'host di comprare (azioni.compra); da soli si compra subito
      const b = bottone(`${v.prezzo} 🪙`, () => {
        if (azioni.compra) azioni.compra(v.id); else compra(stato, v.id);
        ridisegna();
      }, 'prezzo');
      b.disabled = !v.disponibile;
      riga.append(icona(v.icona), testoV, b);
      lista.append(riga);
    }
    const azioniN = el('div', 'azioni');
    const chiusura = alFrigo ? 'Chiudi il frigo ▶' : stato.coop ? 'Pronto per la prossima ondata ▶' : 'Prossima ondata ▶';
    azioniN.append(bottone(chiusura, azioni.chiudiNegozio, 'grande'));
    if (stato.coop) s.append(el('p', 'sottotitolo', 'Il gioco non si ferma: gli altri stanno giocando!'));
    s.append(lista, azioniN);
    return s;
  }

  // ---- pausa (nel co-op il gioco va avanti: è solo un menu) ----
  function pausa() {
    const s = el('div', 'schermata stretta');
    s.append(el('h2', '', stato?.coop ? '☰ Menu' : '⏸ Pausa'));
    if (stato?.coop) s.append(el('p', 'sottotitolo', 'Il gioco non si ferma: gli altri stanno giocando!'));
    const a = el('div', 'azioni colonna');
    a.append(bottone('▶ Riprendi', azioni.riprendi, 'grande'));
    if (stato?.coop) a.append(bottone('🚪 Esci dalla partita', azioni.esciCoop));
    else a.append(bottone('↻ Ricomincia', azioni.ricomincia), bottone('☰ Menu principale', azioni.menu));
    a.append(rigaAudio());
    s.append(a);
    return s;
  }

  // ---- co-op: crea o entra ----
  function coop(dati) {
    const s = el('div', 'schermata stretta');
    s.append(el('h2', '', '👥 Gioca con gli amici'), el('p', 'sottotitolo', `Fino a ${CONFIG.coop.maxGiocatori} giocatori insieme, sulla stessa casa`));
    if (dati.errore) s.append(el('p', 'errore', dati.errore));
    const nome = el('input', 'campo');
    nome.placeholder = tr('Il tuo nome');
    nome.maxLength = 14;
    nome.value = profilo.nome || '';
    // quello che si scrive resta anche se la schermata si ridisegna (es. scegliendo un colore)
    nome.addEventListener('input', () => { profilo.nome = nome.value; });
    const leggiNome = () => {
      const n = nome.value.trim().slice(0, 14) || 'Scarafaggio';
      profilo.nome = n;
      salvaProfilo(profilo);
      return n;
    };
    s.append(el('label', 'etichetta-campo', 'Come ti chiami?'), nome, editorAspetto());

    const a = el('div', 'azioni colonna');
    a.append(bottone('✨ Crea una partita', () => azioni.creaCoop(leggiNome()), 'grande'));
    s.append(a);

    s.append(el('p', 'sottotitolo separatore', 'oppure entra con il codice di un amico'));
    const codice = el('input', 'campo codice');
    codice.placeholder = tr('CODICE');
    codice.maxLength = 4;
    codice.value = dati.codice || '';
    codice.autocapitalize = 'characters';
    codice.addEventListener('input', () => { codice.value = codice.value.toUpperCase().replace(/[^A-Z]/g, ''); dati.codice = codice.value; });
    const b = el('div', 'azioni colonna');
    b.append(codice, bottone('🚪 Entra', () => {
      if (codice.value.length === 4) azioni.entraCoop(codice.value, leggiNome());
      else codice.focus();
    }, 'grande'), bottone('◀ Indietro', () => mostra('menu')));
    s.append(b);
    if (dati.codice) setTimeout(() => (nome.value ? null : nome.focus()), 50);
    return s;
  }

  function collegamento(dati) {
    const s = el('div', 'schermata stretta');
    s.append(el('h2', '', '📡 Collegamento…'), el('p', 'sottotitolo', dati.testo || ''));
    s.append(el('div', 'rotella'));
    const a = el('div', 'azioni');
    a.append(bottone('Annulla', azioni.esciCoop));
    s.append(a);
    return s;
  }

  // ---- co-op: sala d'attesa ----
  function lobby(dati) {
    const s = el('div', 'schermata stretta');
    s.append(el('h2', '', '👥 Sala d\'attesa'));
    s.append(el('p', 'sottotitolo', 'Codice della partita:'), el('div', 'codice-grande', dati.codice));
    const link = `${location.origin}${location.pathname}?stanza=${dati.codice}`;
    const condividi = el('div', 'azioni');
    condividi.append(bottone('📤 Invita', async () => {
      const testo = tr('Vieni a schiacciare rivali con me su Lülü Bugs! Codice {c}', { c: dati.codice });
      if (navigator.share) {
        try { await navigator.share({ title: 'Lülü Bugs', text: testo, url: link }); } catch { /* annullato */ }
      } else {
        try { await navigator.clipboard.writeText(link); alert(tr('Link copiato! Incollalo su WhatsApp.')); } catch { prompt(tr('Copia questo link:'), link); }
      }
    }));
    s.append(condividi);

    // il mio scarafaggio: nome, colore e tipo si cambiano qui e gli altri li vedono subito
    const mioIndice = Math.max(0, dati.giocatori.findIndex((g) => g.id === dati.mioId));
    s.append(el('p', 'sottotitolo', 'Il tuo scarafaggio:'),
      editorAspetto({ conNome: true, maglia: CONFIG.coop.colori[mioIndice % CONFIG.coop.colori.length] }));

    const lista = el('div', 'lista');
    dati.giocatori.forEach((g, i) => {
      const riga = el('div', 'voce giocatore');
      const pallino = el('span', 'pallino');
      const maglia = CONFIG.coop.colori[i % CONFIG.coop.colori.length];
      pallino.style.background = maglia;
      const testoV = el('div', 'testo');
      testoV.append(el('strong', '', g.nome + (g.id === dati.mioId ? ' (tu)' : '')), el('span', '', g.id === 0 ? 'ha creato la partita' : 'pronto'));
      riga.append(pallino, anteprimaAspetto(g.aspetto, maglia, 40, 52, 0.31), testoV, el('span', ''));
      lista.append(riga);
    });
    s.append(el('p', 'sottotitolo', `Giocatori: ${dati.giocatori.length} / ${CONFIG.coop.maxGiocatori}`), lista);

    if (dati.host) {
      const sceltaModo = el('div', 'scelta');
      sceltaModo.append(el('span', 'etichetta', 'Modalità:'));
      for (const [id, m] of Object.entries(MODALITA)) {
        if (m.soloDaSoli) continue;
        sceltaModo.append(bottone(m.nome, () => azioni.modalitaCoop(id), `chip ${dati.modalita === id ? 'scelto' : ''}`));
      }
      s.append(sceltaModo);
      if (!MODALITA[dati.modalita]?.senzaAmbiente) s.append(sceltaAmbiente(dati.mappa || 'appartamento', (id) => azioni.mappaCoop(id)));
      else s.append(el('p', 'sottotitolo', MODALITA[dati.modalita].spiega));
      const a = el('div', 'azioni colonna');
      a.append(bottone('▶ INIZIA', azioni.iniziaCoop, 'grande'), bottone('🚪 Chiudi la partita', azioni.esciCoop));
      s.append(a);
    } else {
      const ambiente = ELENCO_MAPPE.find((m) => m.id === dati.mappa)?.nome || '';
      s.append(el('p', 'sottotitolo', MODALITA[dati.modalita]?.senzaAmbiente
        ? `Modalità: ${MODALITA[dati.modalita].nome} · aspetta che chi ha creato la partita la faccia iniziare…`
        : `Modalità: ${MODALITA[dati.modalita]?.nome || ''} · Ambiente: ${ambiente} · aspetta che chi ha creato la partita la faccia iniziare…`));
      const a = el('div', 'azioni');
      a.append(bottone('🚪 Esci', azioni.esciCoop));
      s.append(a);
    }
    return s;
  }

  // ---- fine partita ----
  function fine(dati) {
    const s = el('div', 'schermata stretta');
    if (dati.modalita === 'turni') {
      // Sfida a turni: chi ha vinto
      const titolo = !dati.vincitore ? el('h1', '', 'PAREGGIO!')
        : dati.stessoTelefono || dati.vittoria ? el('h1', '', '') : el('h1', 'rosso', '');
      if (dati.vincitore) {
        titolo.textContent = dati.stessoTelefono
          ? tr('{nome} HA VINTO!', { nome: dati.vincitore })
          : dati.vittoria ? tr('HAI VINTO!') : tr('{nome} HA VINTO!', { nome: dati.vincitore });
      }
      s.append(titolo);
      if (dati.vittoria && !dati.stessoTelefono) s.append(el('p', 'record', 'LÜLÜLÜLÜ!'));
      const a = el('div', 'azioni');
      if (dati.coop && dati.host) a.append(bottone('↻ Rivincita', azioni.ricomincia, 'grande'), bottone('🚪 Chiudi la partita', azioni.esciCoop));
      else if (dati.coop) {
        s.append(el('p', 'sottotitolo', 'Aspetta che chi ha creato la partita la faccia ripartire…'));
        a.append(bottone('🚪 Esci', azioni.esciCoop));
      } else a.append(bottone('↻ Rivincita', azioni.ricomincia, 'grande'), bottone('☰ Menu', azioni.menu));
      s.append(a);
      return s;
    }
    const titoloVittoria = dati.modalita === 'percorso' ? 'ZUCCHERIERA RAGGIUNTA!' : 'TUTTE LE TANE CHIUSE!';
    s.append(dati.vittoria
      ? el('h1', '', titoloVittoria)
      : el('h1', 'rosso', 'TI HANNO SCHIACCIATO!'));
    if (dati.nuovoRecord) s.append(el('p', 'record', '🏆 NUOVO RECORD!'));
    const t = el('div', 'tabella');
    const righe = [['Punteggio', dati.punteggio]];
    if (dati.modalita === 'percorso') {
      righe.push(['Livello', tr('{n} · {nome}', { n: dati.livello, nome: dati.nomeLivello })]);
      righe.push(['Tempo', `${Math.floor(dati.tempo / 60)}:${String(Math.floor(dati.tempo % 60)).padStart(2, '0')}`]);
      righe.push(['Vite rimaste', dati.vite]);
    } else if (dati.modalita === 'tane') {
      righe.push(['Tempo', `${Math.floor(dati.tempo / 60)}:${String(Math.floor(dati.tempo % 60)).padStart(2, '0')}`]);
      righe.push(['Tane ancora aperte', dati.taneAperte]);
    } else {
      righe.push(['Ondata', dati.ondata]);
    }
    righe.push(['Rivali fatti fuori', dati.uccisi],
      [dati.modalita === 'percorso' ? "Briciole d'oro" : 'Monete raccolte', dati.soldiRaccolti], ['Nel salvadanaio', `+${dati.salvato}`]);
    for (const [k, v] of righe) {
      t.append(el('span', '', k), el('strong', '', String(v)));
    }
    s.append(t);
    const a = el('div', 'azioni');
    if (dati.coop && dati.host) {
      a.append(bottone('↻ Rigioca tutti insieme', azioni.ricomincia, 'grande'), bottone('🚪 Chiudi la partita', azioni.esciCoop));
    } else if (dati.coop) {
      s.append(el('p', 'sottotitolo', 'Aspetta che chi ha creato la partita la faccia ripartire…'));
      a.append(bottone('🚪 Esci', azioni.esciCoop));
    } else if (dati.modalita === 'percorso' && dati.prossimo !== null && dati.prossimo !== undefined) {
      a.append(bottone('▶ Livello successivo', azioni.prossimoLivello, 'grande'), bottone('↻ Rigioca', azioni.ricomincia), bottone('☰ Menu', azioni.menu));
    } else {
      if (dati.modalita === 'percorso' && dati.vittoria) s.append(el('p', 'record', '🏆 Hai finito tutti i livelli!'));
      a.append(bottone('↻ Rigioca', azioni.ricomincia, 'grande'), bottone('☰ Menu', azioni.menu));
    }
    s.append(a);
    return s;
  }

  let datiCorrenti = null;
  const SCHERMATE = { menu, potenziamenti, negozio, pausa, fine, coop, collegamento, lobby, aspetto };

  function mostra(nome, dati) {
    corrente = nome;
    if (dati !== undefined) datiCorrenti = dati;
    apri(SCHERMATE[nome](datiCorrenti));
  }

  function ridisegna() {
    if (corrente) {
      const scroll = radice.firstChild?.scrollTop || 0;
      mostra(corrente);
      if (radice.firstChild) radice.firstChild.scrollTop = scroll;
    }
  }

  return {
    mostra,
    chiudi,
    aggiorna: ridisegna,
    aperta: () => corrente,
    imposta: (p, s) => { profilo = p; stato = s; },
  };
}
