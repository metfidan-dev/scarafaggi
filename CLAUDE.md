# Progetto: Lülü Bugs, videogioco demenziale con scarafaggi (mobile)

Nome del gioco (DECISO con l'utente il 2026-12-05): **Lülü Bugs** (prima "Scarafaggi"). Cambiato solo dove
lo vede il giocatore (titolo, menu, inviti, graffito); cartella, repository, codice, chiavi di salvataggio
(`scarafaggi.*`) e server `scarafaggi-coop` restano col vecchio nome per non rompere link e salvataggi.

Lingue (richiesta utente 2026-12-05: "almeno tutto in inglese"): il gioco è bilingue, `web/js/lingua.js`.
Si parte in inglese, in italiano se il dispositivo è in italiano; scelta nel menu (🌐), ricordata.
REGOLA: nel codice i testi si scrivono in ITALIANO e si traducono solo quando si MOSTRANO, con `tr()`
(già dentro `el()`/`bottone()` di interfaccia.js, `testo()` di hud.js, `disegnaTesti`, joystick,
suggerimenti, `scritta()` del Percorso). Chiavi con segnaposto: `'Ondata {n} superata!'` riconosce
`'Ondata 3 superata!'`. Ogni NUOVO testo visibile va aggiunto al dizionario `EN` di lingua.js; i testi
senza traduzione finiscono in `window.__lingua.mancanti` (controllarli con una prova in inglese).

Statistiche visite: GoatCounter (scelto dall'utente), script in web/index.html, sito `met92.goatcounter.com`.
Senza cookie. Eventi da main.js `contaEvento()`: `partita-<modalita>`, `coop-<modalita>-<n>giocatori`,
`coop-entrato-con-codice`. Nei link degli shorts usare `?ref=nome-short` per sapere da dove arriva la gente.

Aspetto del proprio scarafaggio (richiesta utente 2026-12-05): `web/js/aspetto.js`. `profilo.aspetto = { colore, tipo }`:
6 colori della corazza (`COLORI_CORAZZA`: palette che disegnoScarafaggio.js copia in `COL` a ogni personaggio, i
rivali restano marroni) e 3 tipi (`TIPI_SCARAFAGGIO`: Classico, Tamarro, Diva), solo estetici. Si sceglie nel menu
(🎨), nella schermata co-op e nella sala d'attesa (anche il nome, dal vivo: ospite -> host `{k:'aspetto'}`,
host -> tutti nella lobby). Nel co-op la maglia resta del colore del giocatore (`CONFIG.coop.colori`).

## Idea
Gioco comico e splatter in stile cartoon, giocabile da mobile (touch).
Il giocatore è uno scarafaggio armato in un appartamento contro umani, ciabatte,
insetticidi e aspirapolvere. Tono: umorismo assurdo, dialoghi parlati in stile "scarafaggio che si
comporta da persona" (ispirato alla tendenza virale turca, ma con personaggi 100% originali).

## Modalità di gioco
Nel menu si sceglie tra due modalità top-down (stesso motore, `stato.modalita`):
- **Ondate** (`'ondate'`): ondate sempre più toste, negozio tra un'ondata e l'altra.
- **Chiudi le tane** (`'tane'`, DECISO con l'utente come SECONDA modalità): all'inizio 6 tane aperte che sputano
  rivali di continuo (più in fretta se ti avvicini); ogni 30-45 s uno SCAVATORE (casco giallo, pala) va a scavarne
  una nuova in un punto a caso (avviso + minimappa); le tane si chiudono col C4 piazzato vicino (F/pulsante) e fatto
  esplodere a distanza (G/pulsante "BOOM"); il C4 fa male anche a te. Negozio fisso al FRIGO in cucina (E /
  "Apri il frigo"), da soli la partita si ferma mentre compri. Vinci chiudendo l'ultima tana.
- **Co-op online (FATTO):** "Gioca con gli amici" → crea partita (codice di 4 lettere + link ?stanza=CODICE)
  o entra col codice; fino a 5 giocatori (tu + 4); vale per entrambe le modalità. Architettura:
  - `server-coop/server.js` (Node + `ws`): solo stanze e inoltro messaggi, non conosce il gioco. Su Render come
    secondo servizio `scarafaggi-coop`; in locale porta 8560 (il client lo usa da solo su localhost/LAN).
  - L'HOST (chi crea) esegue partita.js con tutti i giocatori (`mondo.giocatori`) e manda 10 istantanee/s
    (`sincro.js: creaIstantanea`). Gli OSPITI mandano i comandi 15 volte/s (`preparaInput`), disegnano una
    "vista" con la stessa forma di `stato` (`creaVista/applicaIstantanea/aggiornaVista`): movimenti fluidi
    (proiezione in avanti con la velocità svx/svy), effetti ricavati dai cambiamenti (colpi, morti, esplosioni,
    scritte), il proprio scarafaggio previsto localmente e corretto con l'ack dell'host.
  - Ottimizzazioni di banda (misurate: 2 giocatori ~4 MB/ora, 5 giocatori ~21 MB/ora sul server): posizioni
    intere; campi che cambiano poco (B, MI, CA, T, O) mandati solo se cambiano (`memoria` dell'host, ripasso
    ogni 1,5 s, `azzeraMemoria` quando entra qualcuno); liste vuote omesse; messaggi veloci `A<dest>|...`
    (host→ospiti) e `H...` (ospite→host) inoltrati dal server senza JSON.parse; compressione permessage-deflate.
    `GET /statistiche` sul server: partite, connessioni, MB inviati/ricevuti.
  - Ogni giocatore ha soldi/inventario suoi; punteggio di squadra; chi muore rinasce dopo 8 s accanto a un
    compagno; fine quando cadete tutti. Il negozio delle ondate riparte quando tutti sono pronti (max 40 s);
    nel co-op il gioco non si ferma mai (pausa = solo menu). Se l'host chiude l'app la partita si ferma.
  - Test: `node` + Edge headless via DevTools Protocol con due schede (host e ospite); `window.__scarafaggi`
    espone lo stato in sola lettura per i test.

- **Percorso** (`'percorso'`, richiesta utente: "percorso 2D stile platformer, niente mira: avanzare, saltare,
  sparare"): piattaforme di lato, solo da soli per ora (non compare nella lobby co-op). Genere platformer ma
  tutto ORIGINALE (scarafaggi, cucina in scala insetto: mobili col piano di marmo, mensole, scatole di
  fiammiferi, zollette di zucchero da colpire di testa, puntine da disegno, briciole d'oro, checkpoint =
  tappo con bandierina, traguardo = zuccheriera). Rivali: camminatore (casco, pala: lo schiacci saltandoci
  sopra) e pistolero (alza la pistola prima di sparare). 3 cuori, 3 vite, +1 vita ogni 50 briciole.
  File: `percorso.js` (logica pura, fisica a piastrelle, coyote time e salto prenotato, salto variabile),
  `livelli.js` (livelli a SEZIONI di righe di caratteri, legenda in cima al file), `disegnoPercorso.js`
  (sfondo a parallasse, piastrelle, HUD, pulsanti touch SALTA/SPARA). Parametri in `CONFIG.percorso`.
  partita.js/render.js passano la mano a questi file quando `modalita === 'percorso'`; main.js ha
  `comandoPercorso()` (A/D o frecce, Spazio/W salta, J/X/clic spara; touch: joystick + metà destra =
  SALTA, pulsante SPARA) e il record `profilo.recordPercorso`. Test: `web/dev/percorso.html` (bot che
  corre, salta e spara; `?livello=N&t=SECONDI&immortale=1&touch=1&x=..`, registra dove muore).
  5 LIVELLI con difficoltà crescente (richiesta utente 2026-12-05): 1 La cucina, 2 Il bagno (acqua `~`, saponette
  mobili `M`, mitragliere `m`), 3 La pizzeria (fornelli a tempo `*`, saltatore `u`), 4 La cantina (buia, tutto
  insieme), 5 Il tetto di notte (finale). `difficolta` per livello (velocità, pause, vita dei rivali). Temi grafici in
  `TEMI` di disegnoPercorso.js. Livelli scritti con gli aiuti `R()`/`S()` di livelli.js. Sblocco progressivo:
  `profilo.percorsoSbloccati`, scelta `profilo.livelloPercorso`, pulsante "Livello successivo" a fine livello.
  Verificato col bot che tutti e 5 si possono finire.

- **Sfida a turni** (`'turni'`, passo 1 FATTO 2026-12-06, richiesta utente: "stile worms a turni uno contro l'altro
  in una mappa a più livelli che cambia con le esplosioni", ONLINE con un amico da subito, "servono più armi").
  Genere artiglieria a turni ma tutto originale. File: `terreno.js` (mappa "La torta": torta a strati su un piatto,
  cupcake, pila di biscotti, wafer sospesi, candeline, ciliegina, sotto l'acqua del lavello; tela grande quanto il
  mondo + maschera del solido a celle di 2 px ricavata dall'alfa; `scava` per i crateri; tutto da un SEME),
  `sfida.js` (logica pura: squadre, turni inizio→gioco→ritirata→attesa, vento, fisica degli scarafaggi a pixel:
  passi su gradini, cadute con danno, spinte delle esplosioni, acqua = fuori; 7 armi: lanciarazzi, granata a
  rimbalzo, fucile a pompa 2 colpi, mitra a raffica, mazza chiodata che spedisce in volo, mina, ciabatta dal cielo;
  scorte per squadra in `CONFIG.turni.armi`; EVENTI numerati per l'online), `disegnoSfida.js` (cucina sullo
  sfondo, freccia di mira lunga quanto la potenza, nomi e vita, HUD con turno/tempo/vento/squadre/barra armi/SALTA),
  `sincroSfida.js` (host → istantanee ~12/s + eventi una volta sola; l'ospite ricrea la torta dal seme e rigioca
  gli eventi; comandi dell'ospite solo nel suo turno). partita.js/render.js passano la mano quando `modalita === 'turni'`.
  Da soli: due squadre sullo stesso telefono, a turno. Con gli amici (lobby co-op): una squadra per giocatore,
  non si entra a partita iniziata, chi esce si ritira (`ritiraSquadra`). Comandi: PC A/D, Invio salta, mouse mira
  + sinistro tenuto/lasciato (o W/S + Spazio), 1-7 o Q/E arma; telefono joystick a sinistra, trascina il dito a
  destra (verso dove sparare, più lungo = più forte), pulsanti armi e SALTA. Parametri in `CONFIG.turni`.
  Prove: `dev/sfida.html?t=300&seme=42&armi=granata,mazza&ferma=fine|esplosione|mira` (due bot, con
  `puntoDiCaduta` per mirare). Prossimi passi: casse dal cielo, morte improvvisa, più mappe, avversario computer.

Modalità originarie del progetto:
1. **Top-down tutti contro tutti** (tempo reale, twin-stick): è il PRIMO prototipo, segue il piano qui sotto.
2. **A turni stile artiglieria** (genere "Worms-like", ma meccaniche e grafica nostre): terreno 2D di profilo
   distruttibile, mira con angolo/potenza, vento, squadre di scarafaggi. Si fa DOPO, riusando
   scarafaggi, armi, splatter e audio della modalità 1.

## Regole sul contenuto (importante)
- Personaggi, nomi, design e storie ORIGINALI. Nessun personaggio, marchio, serie, film o musica esistente.
- Nessuna persona reale (volti, voci, nomi) e nessun riferimento a politici o celebrità.
- Splatter cartoonesco: schizzi di succo giallo/verde, arti che volano, niente sangue realistico o gore crudo.
- Nessun contenuto offensivo verso gruppi etnici o nazionalità (la tendenza nasce da un insulto riabilitato: qui lo evitiamo del tutto).
- Video/immagini di riferimento passati dall'utente: solo per tono e stile, mai da copiare.
- **Trillo "LÜLÜLÜLÜ!" (DECISO con l'utente: è il marchio di questi video, va usato):** è un verso di FESTA
  dopo un colpo andato a segno (tana chiusa, più rivali fatti fuori da un'esplosione, ondata superata,
  vittoria). Mai come urlo nel momento in cui si lancia/innesca una bomba, niente valigie/aerei che
  esplodono: evitare l'accostamento "mediorientale = bomba". Suono sintetizzato, non preso dai video.
  Deve suonare COME NEI VIDEO (correzione dell'utente), NON come il trillo acuto e velocissimo delle donne:
  voce ~450-500 Hz, 3-4 "lü" lenti (~8 al secondo, arco del tono + colpo di lingua), poi "üüüü" tenuta
  ~0,35 s a ~395 Hz che cala alla fine; ~1 s in tutto (profilo misurato sullo short, vedi `trillo()` in audio.js).

## Stile visivo (dal video di riferimento dell'utente, solo come ispirazione)
- Scarafaggi antropomorfi IN PIEDI sulle zampe posteriori, gesticolano con quelle anteriori.
- Faccia = metà della comicità: occhi enormi e sporgenti con palpebre pesanti a mezz'asta (aria
  assonnata/tonta), denti radi o sporgenti, sopracciglia espressive.
- Antenne lunghissime e sottili che ondeggiano; corazza marrone lucida; ali come un mantello sulla schiena.
- Vestiti umani che raccontano il personaggio (camici, pantofole, cuffie, uniformi): i nostri costumi
  sono originali, NON copiare i personaggi del video (paziente in camicia di forza, infermiera, medico).
- Ambienti domestici/quotidiani in scala insetto con oggetti umani riconoscibili.
- Umorismo: mini-sketch con situazione assurda e battuta finale, reazioni impassibili.
- **Inquadratura modalità top-down: vista 3/4 (DECISO).** Pavimento visto dall'alto, personaggi disegnati
  in piedi e rivolti verso la camera (faccia sempre visibile). Per mirare il personaggio si specchia
  destra/sinistra e ruota solo l'arma. Ordinare il disegno per y (chi è più in basso sta davanti).

## Piattaforma e stack (CONFERMATO)
- Target: mobile, touch, sia in VERTICALE sia in ORIZZONTALE (richiesta utente). Lo zoom della camera
  si basa sul lato corto dello schermo (`CONFIG.camera.latoCortoVisibile`), così i due orientamenti si vedono uguali.
  Nessun blocco di orientamento. Su PC si gioca con tastiera e mouse.
- HTML5 Canvas + JavaScript vanilla (moduli ES), giocabile dal browser del telefono (PWA).
  Eventuale impacchettamento in app con Capacitor in un secondo momento.
- Server statico locale: `server.py` (Python stdlib), porta 8550, raggiungibile dalla Wi-Fi.
  Prima volta: `consenti_firewall.ps1` (amministratore) per aprire la porta al telefono.
- Nessuna dipendenza pesante all'inizio. Asset placeholder (forme geometriche/emoji) finché la meccanica non funziona.

## Struttura
- `web/index.html` — pagina, canvas e contenitore `#interfaccia` dei menu.
- `web/css/stile.css` — schermo intero, niente scroll/zoom + stile cartoon dei menu.
- Difficoltà (richiesta utente "troppo difficile già dall'inizio"): `CONFIG.facilita` = curva d'ingresso.
  Le prime ondate / i primi livelli delle tane hanno rivali che fanno metà danno, mirano peggio, aspettano
  di più e sono meno numerosi; la difficoltà piena arriva dopo `rampa` ondate (`quantoFacile`/`conFacilita`
  in nemici.js, `n.moltDanno` applicato in combattimento.js). Più `giocatore.rigenera` (vita che torna
  piano fino al 60% se non ti colpiscono per 5 s).
- `web/js/config.js` — TUTTI i parametri di bilanciamento e debug (mappa, visione, armi, granate, mine,
  nemici e loro crescita, ondate, bottino, negozio e prezzi, potenziamenti, aiutante, punteggio, splatter, audio...).
- `web/js/main.js` — avvio e modalità (menu → gioco ⇄ pausa/negozio → fine); traduce touch/mouse/tastiera
  in "comandi" per partita.js; pulsanti dell'HUD; salvadanaio e record a fine partita.
- `web/js/interfaccia.js` — menu in HTML: menu iniziale, potenziamenti, negozio, pausa, fine partita.
- `web/js/negozio.js` — logica di negozio tra le ondate, potenziamenti permanenti, applicazione a inizio partita.
- `web/js/salvataggio.js` — profilo permanente in localStorage (salvadanaio, livelli, armi sbloccate, record).
- `web/js/mine.js` — mine: piazzamento, innesco (rivali o esplosioni vicine), disegno.
- `web/js/tane.js` — modalità "Chiudi le tane": tane iniziali, comparse, scavatori, livello, vittoria.
- `web/js/sincro.js` — co-op: istantanee dell'host, vista dell'ospite, previsione del movimento.
- `web/js/rete.js` — co-op: indirizzo del server, risveglio (/salute), connessione WebSocket.
- `web/js/uid.js` — numeri identificativi degli oggetti (per riconoscerli tra un'istantanea e l'altra).
- `server-coop/` — server di collegamento del co-op (Node.js, `npm install`, `node server.js`).
- `web/js/c4.js` — C4: piazzamento, detonazione a distanza a catena, chiusura delle tane, disegno.
- `web/js/alleati.js` — aiutante "Cugino Rino": ti segue e spara ai rivali per un po'.
- `web/js/festa.js` — trillo di festa "LÜLÜLÜLÜ!" (`festeggia`, `festeggiaTutti`, `aggiornaFeste`): suono
  `lululu` in audio.js, bocca spalancata con lingua che vibra e saltelli nel disegno, scritta grande.
  Pausa minima tra due trilli in `CONFIG.festa`. Nel co-op passa come bit nel campo "lampo" delle istantanee
  (1 colpito, 2 stordito, 4 festa, 8 morto per esplosione).
- Stordimento: chi sopravvive a un'esplosione resta `CONFIG.stordimento.durata` s con occhi a spirale e
  stelline (i rivali intanto non si muovono né sparano); chi muore per un'esplosione ha gli occhi a spirale.
- `web/js/npc.js` — NPC del quartiere, che non combattono. **TOLTI DALLE MAPPE su richiesta dell'utente
  ("voglio solo nemici nella mappa"): nessuna mappa ha più `npc`, il codice resta pronto per riusare
  costumi e scenette (es. come nuovi tipi di nemici).** I personaggi degli shorts si AGGIUNGONO sempre,
  mai al posto o addosso a quelli esistenti. Le scenette scritte:
  Signora Pina (fiocco, ciglia, perle, borsetta: occhiataccia + BORSETTATA a chi le sta troppo vicino, anche
  ai rivali; se colpisce te lo schermo va in bianco e nero), Tonino il marpione (sorrisone a denti radi:
  va da Pina col fischio "EHI BELLA!" e se la prende), Gino l'operaio (gilet arancione, scatolone che gli
  cade sul piede), Ugo il capocantiere (gilet giallo, casco, cartellina, dà ordini), Dottor Lino (camice,
  specchietto, cassetta: cura storditi e feriti, in co-op rianima chi è a terra, poi fa il LÜLÜLÜÜÜ).
  Posizioni in `mappe.js` (`npc: [[tipo, x, y, dx, dy]]`), parametri in `CONFIG.npc`. Co-op: campo `NP`.
- Pareti per stanza (disegnoMappa.js `PARETI`): carta a righe, lilla, damascata, piastrelle (bianche,
  azzurre, pizzeria con fascia rossa), mattoni rossi/grigi, intonaco scrostato, pietra, perline. Con decori
  alla base (`DECORI_MURO`: prese, buchi del topo con occhietti, griglie, cavi, crepe, umidità, quadri
  caduti, lavagna del menù, graffiti, ragnatele) e tubi. Ogni faccia di muro è disegnata UNA volta su una
  tela a parte (p.tela). `stanza.parete` / `stanza.decoriMuro` in mappe.js per cambiarle.
- `web/js/partita.js` — TUTTA la logica di una partita (`nuovaPartita()`, `aggiornaPartita(stato, comandi, dt)`),
  indipendente da schermo e input: la usano sia il gioco sia `dev/simulazione.html`.
- `web/js/ciclo.js` — game loop a passo fisso.
- `web/js/schermo.js` — canvas, ridimensionamento, devicePixelRatio. Zona sicura (`schermo.sicura`, da CSS env(),
  rimisurata a ogni rotazione): gli HUD si disegnano con `dentroZonaSicura()` (sposta il disegno e i pulsanti
  toccabili), così notch e barra in basso non coprono niente anche in orizzontale.
- iPhone e schermo intero (richiesta utente 2026-12-05): Safari su iPhone NON permette lo schermo intero alle
  pagine (Android sì, al primo tocco). Si ottiene con "Aggiungi alla schermata Home": `web/manifest.webmanifest`
  (display fullscreen, start_url `/?ref=app` → su GoatCounter si vede chi gioca dall'icona), meta apple-* in
  index.html, icone in `web/icone/` (create da `web/dev/icona.html` con `node video/crea_icone.mjs`).
  Nel menu, solo su iPhone/iPad da Safari, un avviso spiega come fare (si chiude con ×, `scarafaggi.avvisoHome`).
- `web/js/input.js` — tocchi/puntatori e tastiera (`tasti` tenuti, `appenaPremuti` una tantum) e joypad
  (Gamepad API standard, pensato per Edge sulla Xbox: `leggiPad()` a ogni passo, `pad` con levette/grilletti/tenuti,
  `appenaPad`, `ultimoTipo = 'pad'`). Comandi: levetta sx muove; ondate/tane levetta dx mira, RT spara, RB corpo a
  corpo, LT granata, LB mina, X prendi/frigo, Y C4, B detona; Percorso A salta, X/RT spara; turni A salta, LB/RB
  arma, levetta dx mira, RT tenuto carica e lasciato spara; Menu = pausa (B riprende).
- `web/js/joypadMenu.js` — menu col joypad: croce/levetta spostano la selezione tra i pulsanti (`.pad-scelto`),
  A preme, B "◀ Indietro"; a ogni nuova schermata si parte dal pulsante principale.
- `web/js/joystick.js` — joystick virtuale flottante.
- `web/js/mappe.js` — DATI degli ambienti (`MAPPE`): Appartamento, Pizzeria (2080×1480),
  Cantina (2200×1600, buia: `ambiente.raggio` 470, `buio` 0.88). Per ognuno: stanze con pavimento e tinta,
  muri, mobili `[tipo,x,y,w,h,etichetta?]`, ostacoli, tappeti, ombre, luci, lampadine, sporco, tane, partenza,
  frigo (= negozio della modalità tane), decorazioni. L'ambiente si sceglie nel menu (anteprima sullo sfondo)
  e nella lobby co-op dall'host (`mappa` nel messaggio 'inizia'); ricordato nel profilo.
- `web/js/mappa.js` — `creaMappa(id)`: costruisce muri con porte, pezzi da disegnare, ostacoli (`FORME`),
  pavimento pre-disegnato e griglia di navigazione a partire da mappe.js.
- `web/js/decorazioni.js` — animazioni d'ambiente che dipendono solo dal tempo (formiche, gocce con cerchi,
  mosche/falene, pulviscolo nei raggi di luce): niente da sincronizzare nel co-op.
- `web/js/disegnoMappa.js` — pavimenti pre-disegnati su un canvas (con tappeti, briciole, polvere, pozzanghera,
  luce delle finestre; ci si dipingono anche le macchie), pezzi di muro e mobili in 3/4, prese, tane.
  Alta definizione: pavimento a `CONFIG.mappa.dettaglioPavimento` (1,6×, max 9 Mpx; `tela.scala`, render.js
  ne tiene conto; le macchie usano coordinate di mondo), piastrelle smussate/scheggiate, parquet con venature
  e nodi, luce per stanza (angoli più scuri), ombre morbide sotto mobili e oggetti, `OGGETTINI`/minutaglia
  per tipo di pavimento (riso, pastina, graffette, monetine, elastici, capelli, cotton fioc, scontrini,
  foglie, viti, dadi, fiammiferi), fiamme animate nel forno. decorazioni.js: `vapore` e `tremolanti`.
- `web/js/collisioni.js` — impronte ellittiche degli oggetti + muri rettangolari (intersezioni, linea di vista,
  spinta fuori dai muri).
- `web/js/navigazione.js` — griglia + campo di flusso: come i rivali trovano la strada tra le stanze.
- `web/js/visione.js` — poligono di visibilità (i muri bloccano la vista) e strato di penombra.
- `web/js/scarafaggio.js` — entità scarafaggio, sia giocatore sia rivali (squadra, vita/morte, comparsa
  dalla tana, movimento, animazioni: passo, sguardo, palpebre, noia).
- `web/js/disegnoScarafaggio.js` — disegno procedurale (vista 3/4): costumi (canottiera, tuta, cappellino,
  occhiali, elmetto), armi impugnate, lampeggio quando colpito, morte a zampe all'aria con occhi a X.
- `web/js/disegnoArmi.js` — disegno di fionda/pistola/mitra/lanciarazzi + punti dove vanno le mani.
- `web/js/nemici.js` — rivali: costume casuale, comportamento (strada tra le stanze se non ti vedono;
  distanza, giro laterale e raffiche se ti vedono), bottino.
- `web/js/antipatici.js` — nemici speciali (antipatici dagli shorts + mosche e formiche): mosse, battute, comparse.
- `web/js/disegnoInsetti.js` — disegno di mosche (volano, ombra a terra) e formiche.
- `web/js/boss.js` / `web/js/disegnoTopo.js` — il boss Sergente Sorcio: arrivo, attacchi, disegno.
- `web/js/mischia.js` / `web/js/disegnoMischia.js` — armi corpo a corpo (mazza chiodata, spada, spada laser).
- Prove: `dev/simulazione.html?mischia=laser` (il bot usa il corpo a corpo), `&ferma=taglio|fendente`, `&zoom=2.5`;
  `dev/galleria.html?tagli=1` (rivali tagliati in due a istanti diversi).
- `web/js/ondate.js` — pausa → combattimento → ondata superata; tane lontane e fuori dalla tua vista.
- `web/js/bottino.js` — monete, armi, munizioni, granate a terra; raccolta e scambio arma.
- `web/js/combattimento.js` — danni (con splatter e suoni), morte, separazione tra personaggi.
- `web/js/esplosioni.js` — esplosioni (danno col raggio, i muri riparano) e granate (rimbalzi, miccia).
- `web/js/splatter.js` — gocce di succo, macchie dipinte sul pavimento, arti volanti, bossoli, fumo, fiamme.
- `web/js/particelle.js` — fisica delle particelle; quando toccano terra diventano macchie/arti/bossoli dipinti.
- `web/js/audio.js` — suoni sintetizzati (Web Audio), volume con la distanza, muto (M / icona). Unica
  eccezione: le FRASI parlate in `web/audio/` (mp3, caricate al primo tocco): "Düktur yokmu düktur!"
  (`duktur1/2.mp3`, richiesta dell'utente) quando muore un giocatore, con la scritta grande. Generate in
  locale con una voce DI SERIE di XTTS-v2 (venv di Audiolibri, `speaker=` "Abrahan Mack" / "Dionisio Schuyler",
  `language="tr"`), alzate ×1,18 con ffmpeg; MAI copiare/clonare l'audio degli shorts.
- `web/js/testi.js` — scritte volanti ("+1", "MITRA!").
- `web/js/hud.js` — vita, soldi, arma/colpi, granate, ondata, nome della stanza, banner, pulsanti toccabili
  (`stato.pulsanti`: granata, audio, prendi), schermata finale.
- `web/js/camera.js` — camera che segue il giocatore, zoom, scossa dello schermo, conversione schermo→mondo.
- `web/js/armi.js` — cadenza, rinculo, bossoli, suoni, creazione proiettili (parametri in CONFIG.armi).
- `web/js/proiettili.js` — briciole, pallottole, razzi: posizione a terra + altezza h; collisioni con muri
  (a segmento, niente colpi che saltano il muro), oggetti, scarafaggi.
- `web/js/disegnoOggetti.js` — disegno di oggetti, proiettili, granate, esplosioni, particelle.
- `web/js/render.js` — ordine di disegno: pavimento → elementi ordinati per y (muri compresi) → penombra → interfaccia.
- `web/dev/simulazione.html` — STRUMENTO DI SVILUPPO: partita accelerata con un bot sulla logica vera
  (`?t=SECONDI&immortale=1&posa=1&granate=1&touch=1&perf=1&x=..&y=..&arma=..&mappa=..&giocatori=N&peso=1`
  `&ondataRivali=N&ferma=festa|stordito`), stampa gli eventi e
  disegna il fotogramma finale. Negli screenshot headless il canvas va copiato in un'immagine (la pagina lo
  fa già), altrimenti esce nero; per leggere il log usare `--dump-dom`.

- `web/dev/regista.html` + `video/gira_short.mjs` — STRUMENTO: gira uno YouTube Short verticale 1080×1920 a 30 fps
  col gioco vero (scene a copione: granata + LÜLÜLÜÜÜ, Percorso nel bagno, morte con DÜKTUR, chiusura con
  lulubugs.online; didascalie `?lingua=en|it`). Due copioni: `?video=trailer` (quello sopra) e `?video=tane`
  (Chiudi le tane: tana che sputa rivali, C4 piazzato e fatto esplodere, scavatore che apre una tana nuova, ultime
  due tane chiuse = vittoria) e `?video=boss` (spada laser che taglia in due tre rivali, mazza chiodata, arriva il
  Sergente Sorcio e spazza col mitragliatore, carica contro il muro + BONK, tre fendenti, BOSS SCONFITTO) e `?video=turni` (Sfida a turni sulla torta, seme 42:
  razzo al primo istante e splash nel lavello, ciabatta dal cielo, mazzata giù dalla torta, razzo finale + vittoria;
  `mappa.margine` allargato perché la camera segua chi vola oltre il bordo) e `?video=joypad` (novità del controller:
  razzo con RT al primo istante, granata LT, spada laser RB, Percorso A/X, turni RT caricato; un joypad schematico
  in basso a sinistra accende i tasti premuti: ogni scena mette in `this.pad` { accesi, sx, dx }, `yPad` per spostarlo) e `?video=tutte` (giro di tutte le modalità, ~30 s: razzo nelle ondate, boss, C4 sulle tane,
  Percorso nel bagno, turni con splash e ciabatta; riusa le scene degli altri copioni con didascalie sue) e `?video=storia` (mini-film con fumetti: "ah… too easy",
  arriva il boss, "OH SH—" e scappa, torna col lanciarazzi, "…too easy."; ogni scena ha `fumetti(st, t)` →
  [{ chi, testo, da, a, tipo }] e `narrazione(t)` per il riquadro giallo) e `?video=pro` (storia a fumetti sulla torta: "il mio amico dice
  di essere un PRO", trick shot in alto che gli ricade addosso, "PRO, huh? 🤣"). Ogni scena: `crea`, `comando`, `didascalia`, opzionali `inquadra` (punto da tenere
  al centro) e `yDidascalia`. Senza tane aperte scatta la vittoria: nelle scene se ne lascia una lontana.
  I suoni si registrano con l'istante (`registraSuoni` in audio.js) e
  si producono offline (`renderizzaSuoni`), più una base musicale sintetizzata originale. Uso (server su 8550):
  `node video/gira_short.mjs <cartella> en|it trailer|tane|boss|turni|joypad|tutte|storia|pro`, poi ffmpeg (fotogrammi f/%04d.jpg + suoni.wav + musica.wav ×0,45,
  `loudnorm=I=-14`). Gli mp4 in `video/` non vanno nel repository (.gitignore).
- `web/dev/galleria.html` — STRUMENTO DI SVILUPPO: tutti i personaggi (rivali, pose, NPC) ingranditi
  (`?scala=2.6&tempo=1.3`) per controllare i dettagli del disegno. Stile "alta definizione" deciso con
  l'utente: tutto a codice, contorno a inchiostro (`COL.inchiostro`), arti a tre toni (`arto()`), riflessi
  (`riflesso()`), antenne affusolate con inerzia (`s.antenneLag`).

Regola 3/4: ogni cosa ha una posizione A TERRA (x, y) e si ordina per y; ciò che vola ha anche un'altezza h
e si disegna in (x, y - h) con l'ombra in (x, y). Un proiettile colpisce un oggetto solo se h < altezza dell'oggetto.
Muri: rettangoli a terra; si disegnano con la cima spostata in su di `CONFIG.mappa.altezzaMuri` e la faccia sud
(carta da parati) verso la camera; ordinati per il loro bordo in basso, così coprono chi sta subito dietro.

## Controlli touch
- Joystick virtuale a sinistra: movimento.
- Joystick/zona a destra: mira e fuoco (auto-fuoco quando si trascina).
- Pulsanti granata e mina (a destra, sopra la zona di mira) con i numeri rimasti.
- Pulsante pausa in alto a sinistra.
- Pulsante "Prendi <ARMA>" (in basso al centro) quando sei sopra un'arma diversa dalla tua.
- Icona altoparlante in alto a destra: audio sì/no (ricordato in localStorage).
- In futuro: abilità speciale (es. "Bomboletta spray") con cooldown.

## Controlli PC (per provare velocemente, deciso con l'utente)
- WASD / frecce: movimento. Mouse: mira, tasto sinistro tenuto: fuoco. E: prendi l'arma a terra.
  Spazio: granata verso il mouse. Q: mina. Tasto destro (o R): arma corpo a corpo. P/Esc: pausa. M: audio sì/no. Invio: rigioca dalla fine partita.
- Il mouse NON attiva i joystick virtuali; lo schermo intero automatico scatta solo al primo tocco touch.

## Meccaniche principali
- **Mappa a stanze (richiesta utente, passo 5):** appartamento con Cucina, Soggiorno, Bagno, Corridoio,
  Camera da letto, Ingresso, Lavanderia, collegati da porte; ogni stanza ha il suo pavimento; il nome
  compare quando ci entri. Muri in vista 3/4 che bloccano movimento, colpi e vista.
- **Visione limitata (DECISO con l'utente):** vedi solo lungo la linea di vista entro un raggio; fuori è
  penombra e i rivali/colpi non si vedono (le esplosioni fanno luce). I rivali ti cercano tra le stanze.
- **Esplosivi (richiesta utente):** lanciarazzi (arma del bombarolo, la lascia cadere) e granate (pulsante /
  Spazio, si trovano nel bottino). Danno col raggio, i muri riparano, le tue esplosioni ti fanno metà danno.
- Ondate di nemici sempre più numerosi, con boss ogni N ondate.
- **Armi vere + armi stupide (richiesta utente):** i rivali usano armi vere in stile cartoon (pistola, mitra)
  e le lasciano cadere alla morte; il giocatore le raccoglie e le usa contro di loro. Le armi raccolte hanno
  colpi limitati: finiti si torna alla fionda di briciole (infinita). Restano in programma anche armi
  stupide (lanciafiamme ad accendino, bazooka a bomboletta spray).
- **Bottino (richiesta utente):** i rivali lasciano monete (sempre), a volte la loro arma, oppure munizioni
  per l'arma che hai in mano. Raccolta passandoci sopra; con un'arma DIVERSA in mano niente scambio
  automatico ma il pulsante "Prendi" / tasto E (l'arma vecchia resta a terra con i suoi colpi).
- **Soldi (DECISO: "entrambi"):** negozio TRA LE ONDATE con i soldi della partita (stimpack, giubbotto,
  munizioni, granate, mine, armi, aiutante); in più metà dei soldi raccolti va nel SALVADANAIO permanente,
  che nel menu iniziale si spende in potenziamenti (vita, giubbotto/granate/mine di partenza, armi iniziali).
- **Armi corpo a corpo (FATTO 2026-12-05, richiesta utente: "mazza chiodata, spada, spada laser col tasto destro;
  chi muore per l'arma corpo a corpo viene diviso in due"):** `web/js/mischia.js` (fendente: colpisce i rivali dentro
  portata e arco davanti, `CONFIG.mischia`), disegno in `disegnoMischia.js` (la spada laser ha per impugnatura una
  pila stilo, lama fucsia: niente look da film) e `bracciaMischia` in disegnoScarafaggio.js. Tutti partono con la
  MAZZA CHIODATA (botta + stordimento); SPADA e SPADA LASER (para/distrugge i colpi dei rivali) si comprano al
  negozio (`CONFIG.negozio.mischia`) e restano per la partita (`g.mischia`). Comandi: tasto destro tenuto o R (PC),
  pulsante tondo sopra la granata (telefono; nelle tane più su, sopra C4/detonatore). Chi muore per un fendente:
  `colpisci(..., { taglio })` → `c.tagliato` → render.js `disegnaTagliato` lo disegna in due metà (quella sopra
  scivola lungo il taglio e cade, succo sulla sezione); vale anche per insetti e boss, non per i giocatori.
  Co-op: comando `ms`, righe G con tipo/fendente/angolo/lato, bit 32/64 = tagliato.
- **Mine, stimpack, giubbotto (richiesta utente):** mine piazzabili che scoppiano sotto i rivali (anche a catena);
  stimpack lasciati dai rivali (più spesso se sei ferito); il giubbotto assorbe i danni prima della vita.
- **Rivali sempre più tosti:** più vita e mira migliore a ogni ondata; dall'ondata 4 alcuni hanno il giubbotto.
- **Spray anti-scarafaggi:** nube che avvelena, attraversa i rivali e ignora i giubbotti.
- **Aiutante "Cugino Rino":** comprato al negozio, arriva con l'ondata successiva e ti copre per 60 secondi.
- **Punteggio:** punti per ogni rivale (di più per i tipi forti), combo se uccidi in fretta, bonus a fine ondata;
  record salvato.
- Power-up: briciole sante, caffè corretto (velocità), pantofola corazzata (scudo).
- Splatter (FATTO): gocce di succo giallo-verde che diventano macchie persistenti sul pavimento, zampe che
  volano e restano a terra, bossoli, bruciature delle esplosioni, scossa dello schermo.
- Suoni (FATTO): tutti sintetizzati in audio.js, nessun file; i suoni dei rivali calano con la distanza.
- Punteggio con combo e frasi comiche a schermo.

## Nemici
- **Scarafaggi rivali armati (DECISO, passo 4):** bande in tuta con strisce, cappellino e occhiali da sole
  casuali. Escono da crepe nel pavimento (tane), stanno a distanza, girano di lato, sparano a raffiche e si
  colpiscono anche tra loro (fuoco amico: tutti contro tutti). Tipi: teppista (pistola), mitragliere (mitra,
  più resistente, sempre più frequente nelle ondate avanzate), bombarolo (lanciarazzi, elmetto, dall'ondata 3).
- **Antipatici e insetti (FATTO 2026-12-05, richiesta utente "vai con i prossimi personaggi... mosche? formiche?"):**
  `web/js/antipatici.js` (comportamenti, battute, comparse), parametri in `CONFIG.nemici.tipi` (`speciale: true`)
  e `CONFIG.speciali` (da quale ondata/livello, probabilità, limiti, gruppi). Sono i personaggi degli shorts resi
  ANTIPATICI, come tipi di nemici IN PIÙ (i rivali di sempre restano). Niente armi da fuoco, ognuno ha la sua mossa:
  la Sciura (borsettata: stordisce + bianco e nero), il Viscido (ti sfila fino a 6 monete e scappa: se sparisce sono
  perse, se lo abbatti le lascia; toglie anche da `soldiRaccolti`), il Bullo del cantiere (scatoloni a parabola,
  proiettile `scatola` con `p.parabola`), il Caporale (megafono: `furia` ai rivali vicini = +40% velocità, meno pause),
  il Dottore losco (cura i rivali feriti con la siringa, se lo tocchi punge e avvelena), l'Infermiera furiosa
  (cartelline a raffica, proiettile `cartellina`; ferita si infuria: raffiche lunghe e colpi in bianco e nero),
  il Riccone (paga 2 teppisti che escono subito dalla tana, max 3 volte; JACKPOT di monete). Insetti in gruppo
  (`generaRivali`, escono sfasati con `comparsa` negativa): mosche (`vola`: ignorano ostacoli e mine, non spingono,
  ronzano intorno e picchiano giù) e formiche (in fila: prendono le monete a terra e le portano nella tana
  del gruppo, `n.carica`; senza monete mordono). Disegno: costumi nuovi in disegnoScarafaggio.js (occhialiFronte,
  ciuffo, stuzzicadenti, ghigno, monociglio, vena, occhiaie, cuffietta, sigaro, maglie `divisa`/`completo`, `sporco`,
  oggetti in mano scatolaLancio/megafono/siringa/cartelline/mazzetta), insetti in `disegnoInsetti.js`. La prima volta
  che ne vedi uno, una scheda in alto dice chi è (render.js `presentaNuovi`); nome sopra la testa quando sono vicini.
  Co-op: le righe N hanno in più `colpo` e un numero di bit (`bitSpeciale` in sincro.js); i suoni delle battute gli
  ospiti li ricavano dalle scritte (`SUONI_FRASI`). ATTENZIONE: in `CONFIG.nemici.tipi` la chiave `raggio` è la
  GRANDEZZA fisica (insetti piccoli); per altre distanze usare altri nomi (es. `raggioUrlo`).
  Prova: `dev/simulazione.html?speciali=sciura,mosca&pacifista=1&fermo=1&unaTana=1&soldi=30&monete=5&lingua=en`
  (`debugSpeciali=1` stampa posizioni e stato), galleria `dev/galleria.html?da=13`.
- **Boss (FATTO 2026-12-05, richiesta utente: "un topo rambo... molto molto più difficile da uccidere"):** il
  SERGENTE SORCIO, topo commando ORIGINALE (non Rambo: bandana, cinturone, sigaro, cicatrice), `web/js/boss.js` +
  `disegnoTopo.js`, parametri `CONFIG.nemici.tipi.topo` e `CONFIG.boss`. Arriva a caso dall'ondata 5 (mai due ondate
  di fila, sicuro dopo 3 senza; a un punto a caso dell'ondata) o a un nuovo livello delle tane dal 3; allarme +
  banner/avviso; vita 140 (+10%/ondata, +50% per ogni giocatore in più). Attacchi a turno: spazzata col mitra,
  carica col "!" di preavviso (se sbatte contro un muro resta stordito 1,4 s), 3 granate, rinforzi sotto 2/3 e 1/3;
  sotto 1/3 infuriato. Le esplosioni lo stordiscono al massimo 0,35 s. Barra della vita in basso al centro (hud.js).
  Da morto: tante monete, stimpack, granate, "BOSS SCONFITTO!" e festa. Co-op: bit 128 carica, 256 preavviso.
  Disegno (rifatto con l'utente il 2026-12-05, approvato): DI FRONTE alla camera come gli altri personaggi (di
  profilo le braccia non tornavano mai), mitragliatrice a CANNE ROTANTI orizzontale davanti alle anche con due
  maniglie sopra; ogni braccio scende dalla sua spalla (gomito in fuori) al pugno sulla maniglia dalla sua parte:
  le braccia non si incrociano e non attraversano l'arma. L'arma si inclina poco con la mira (solo disegno).
  Anteprima: `dev/boss.html?scala=2.4&pose=normale,mira,...&confronto=1`.
- Più avanti come nemici speciali/boss: Ciabatta volante, Spruzzino insetticida (a distanza),
  Aspirapolvere (carica e risucchia), Boss: Ciabatta Gigante.

## Piano di sviluppo incrementale (modalità top-down)
Procedere un passo alla volta. Ogni passo deve essere completo, funzionante e testabile prima di passare al successivo.
Alla fine di ogni passo: breve riepilogo e attendi conferma.

1. Scheletro: pagina HTML + canvas a schermo intero, game loop, viewport mobile. ← FATTO
2. Giocatore: sprite placeholder, movimento con joystick virtuale touch. ← FATTO (scarafaggio procedurale
   in canottiera, joystick flottante a sinistra + WASD/frecce su PC, stanza con muro e camera)
3. Sparo: mira/fuoco con secondo joystick, proiettili, collisioni base. ← FATTO (fionda di briciole,
   joystick destro con auto-fuoco / mouse + tasto sinistro, ostacoli tappo-bottone-ditale)
4. Nemici: un tipo base, spawn a ondate, vita e morte. ← FATTO (due tipi di rivali armati, ondate, pistola
   e mitra, bottino monete/armi/munizioni, scambio arma, HUD minimo e schermata finale con riavvio)
5. Splatter: particelle, macchie sul pavimento, effetti sonori semplici. ← FATTO (più, su richiesta: mappa a
   stanze con visione limitata, rivali che trovano la strada, lanciarazzi + bombarolo, granate, esplosioni)
6. HUD: vita, punteggio, numero ondata, schermata game over e riavvio. ← FATTO (vita + giubbotto, punteggio e
   combo, icona arma, inventario, pausa, menu iniziale, fine partita con record; più negozio, potenziamenti,
   mine, stimpack, spray, aiutante, rivali che crescono, ambientazione con mobili giganti)
7. Armi e power-up: almeno 3 armi e 3 power-up.
8. Nemici extra e primo boss.
9. Umorismo: frasi a schermo, dialoghi, nomi stupidi.
10. Rifinitura: salvataggio punteggio massimo (localStorage), PWA installabile, ottimizzazione mobile.

## Convenzioni
- Codice pulito, commentato brevemente, file separati per logica (input, entità, rendering, audio).
- Parametri di bilanciamento in un unico file di configurazione (`web/js/config.js`).
- Rispondere in italiano; commenti nel codice in italiano.
- Prima di grandi scelte (stack, struttura), chiedere conferma.

## Prossimo passo
Online su https://scarafaggi.onrender.com (Render, sito statico da `web/`) e server co-op su
https://scarafaggi-coop.onrender.com: entrambi si aggiornano a ogni push su github.com/metfidan-dev/scarafaggi.
Valutate le alternative a Render (Cloudflare Pages + Durable Objects, Oracle Always Free, VPS Hetzner):
per ora si resta su Render; se il traffico cresce, la prima scelta è Cloudflare (serve riscrivere server.js).
Poi passo 7 (power-up temporanei), 8 (boss), 9 (umorismo), 10 (PWA + favicon).
Antipatici e insetti FATTI (2026-12-05) nelle modalità top-down; possibili seguiti: metterli anche nel Percorso,
regolarne la difficoltà dopo le prove dell'utente (tutto in `CONFIG.nemici.tipi` e `CONFIG.speciali`).
