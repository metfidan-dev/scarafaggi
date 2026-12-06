// Lingue del gioco: italiano e inglese.
//
// Nel codice i testi restano scritti in ITALIANO (sono anche le "chiavi"). Si traducono solo quando
// vengono MOSTRATI (menu, HUD, scritte in gioco): così nel co-op ognuno li legge nella sua lingua,
// anche quelli creati dall'host. tr('Ondata 3') -> 'Wave 3': le chiavi con {segnaposto} riconoscono
// anche i testi con numeri o nomi dentro, e i pezzi variabili si traducono a loro volta
// ('Si è aperta una nuova tana: Cucina!' -> 'A new hole opened: Kitchen!').
// Se manca una traduzione si vede l'italiano (e in sviluppo finisce in window.__lingua.mancanti).

const CHIAVE = 'scarafaggi.lingua';
export const LINGUE = { en: 'English', it: 'Italiano' };

let lingua = (() => {
  try {
    const salvata = localStorage.getItem(CHIAVE);
    if (salvata && LINGUE[salvata]) return salvata;
  } catch { /* niente localStorage: pazienza */ }
  // si parte in inglese, tranne chi ha il dispositivo in italiano
  return (navigator.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en';
})();

// ---------------- italiano -> inglese ----------------
const EN = {
  // menu
  'scarafaggi armati, tutti contro tutti': 'armed cockroaches, everyone against everyone',
  '📲 Per giocare a schermo intero: tocca ⋯ o Condividi ⬆️ e poi «Aggiungi alla schermata Home»':
    '📲 To play full screen: tap ⋯ or Share ⬆️, then "Add to Home Screen"',
  'Modalità:': 'Mode:',
  'Ambiente:': 'Map:',
  'Lingua:': 'Language:',
  'Ondate': 'Waves',
  'resisti a ondate sempre più toste; negozio tra un\'ondata e l\'altra': 'survive tougher and tougher waves; shop between waves',
  'Chiudi le tane': 'Close the Holes',
  'chiudi tutte le tane col C4 prima che gli scavatori ne aprano altre; negozio al frigo': 'blow every hole shut with C4 before the diggers open new ones; shop at the fridge',
  'Percorso': 'Bug Run',
  'di lato, a piattaforme: corri, salta in testa ai rivali e spara dritto fino alla zuccheriera': 'side-scrolling platforms: run, stomp on rivals and shoot straight ahead to the sugar bowl',
  '🏆 Record: {p} punti · arrivi {v} · più veloce {t}': '🏆 Best: {p} points · finishes {v} · fastest {t}',
  '🏆 Record: {p} punti · arrivi {v}': '🏆 Best: {p} points · finishes {v}',
  '🏆 Record: {p} punti · vittorie {v} · più veloce {t}': '🏆 Best: {p} points · wins {v} · fastest {t}',
  '🏆 Record: {p} punti · vittorie {v}': '🏆 Best: {p} points · wins {v}',
  '🏆 Record: {p} punti · ondata {o}': '🏆 Best: {p} points · wave {o}',
  '🐷 Salvadanaio: {n} monete': '🐷 Piggy bank: {n} coins',
  'Parti con:': 'Start with:',
  '▶ GIOCA': '▶ PLAY',
  '👥 Gioca con gli amici': '👥 Play with friends',
  '⭐ Potenziamenti': '⭐ Upgrades',
  '🔊 Audio sì': '🔊 Sound on',
  '🔇 Audio no': '🔇 Sound off',
  'PC: A/D o frecce corri · Spazio/W salta (tieni premuto per saltare più in alto) · J o clic spara · P pausa · M audio':
    'PC: A/D or arrows run · Space/W jump (hold to jump higher) · J or click shoot · P pause · M sound',
  'PC: WASD muovi · mouse mira e spara · Spazio granata · Q mina · F piazza C4 · G detona · E prendi/frigo · P pausa · M audio':
    'PC: WASD move · mouse aim & shoot · Space grenade · Q mine · F plant C4 · G detonate · E grab/fridge · P pause · M sound',
  // aspetto del proprio scarafaggio
  '🎨 Il tuo scarafaggio': '🎨 Your bug',
  'Colore della corazza e tipo: valgono da soli e con gli amici': 'Shell color and style: used solo and with friends',
  'Il tuo scarafaggio:': 'Your bug:',
  'Marrone': 'Brown',
  'Nero': 'Black',
  'Rosso': 'Red',
  'Dorato': 'Golden',
  'Verde': 'Green',
  'Blu': 'Blue',
  'Classico': 'Classic',
  'Tamarro': 'Flashy',
  'Diva': 'Diva',
  // potenziamenti
  'Salvadanaio: {n} monete · valgono per tutte le partite': 'Piggy bank: {n} coins · upgrades last for every game',
  '◀ Indietro': '◀ Back',
  'Corazza spessa': 'Thick shell',
  '+4 vita massima': '+4 max health',
  'Giubbotto di partenza': 'Starting vest',
  '+10 giubbotto all\'inizio': '+10 vest at the start',
  'Tasche piene': 'Full pockets',
  '+1 granata all\'inizio': '+1 grenade at the start',
  'Minatore': 'Miner',
  '+1 mina all\'inizio': '+1 mine at the start',
  'al massimo': 'maxed out',
  'Parti con: {arma}': 'Start with: {arma}',
  'sblocca come arma iniziale': 'unlock as starting weapon',
  'sbloccata': 'unlocked',
  // negozio
  '🧊 Il frigo-market': '🧊 The fridge market',
  '🛒 Negozio · ondata {n} superata': '🛒 Shop · wave {n} cleared',
  'Hai {n} monete': 'You have {n} coins',
  'Chiudi il frigo ▶': 'Close the fridge ▶',
  'Pronto per la prossima ondata ▶': 'Ready for the next wave ▶',
  'Prossima ondata ▶': 'Next wave ▶',
  'Il gioco non si ferma: gli altri stanno giocando!': 'The game doesn\'t stop: the others are still playing!',
  'Stimpack': 'Stimpack',
  '+{n} vita': '+{n} health',
  'vita già piena': 'health already full',
  'Giubbotto antiproiettile': 'Bulletproof vest',
  '+{n} protezione': '+{n} armor',
  'giubbotto al massimo': 'vest maxed out',
  'Munizioni': 'Ammo',
  '+{n} colpi per {arma}': '+{n} rounds for the {arma}',
  'la fionda non ne ha bisogno': 'the slingshot doesn\'t need any',
  'Granate': 'Grenades',
  '+{n} granate': '+{n} grenades',
  'tasche piene': 'pockets full',
  'Mine': 'Mines',
  '+{n} mine': '+{n} mines',
  '+{n} carica: chiude le tane': '+{n} charge: closes holes',
  '{n} colpi': '{n} rounds',
  'ce l\'hai già in mano': 'already in your hands',
  'Aiutante: {nome}': 'Sidekick: {nome}',
  'ti copre per {n} secondi col mitra': 'covers you for {n} seconds with a machine gun',
  'è già con te': 'already with you',
  // pausa
  '☰ Menu': '☰ Menu',
  '⏸ Pausa': '⏸ Paused',
  '▶ Riprendi': '▶ Resume',
  '🚪 Esci dalla partita': '🚪 Leave the game',
  '↻ Ricomincia': '↻ Restart',
  '☰ Menu principale': '☰ Main menu',
  // co-op
  'Fino a {n} giocatori insieme, sulla stessa casa': 'Up to {n} players together, in the same house',
  'Il tuo nome': 'Your name',
  'Come ti chiami?': 'What\'s your name?',
  '✨ Crea una partita': '✨ Create a game',
  'oppure entra con il codice di un amico': 'or join with a friend\'s code',
  'CODICE': 'CODE',
  '🚪 Entra': '🚪 Join',
  '📡 Collegamento…': '📡 Connecting…',
  'Annulla': 'Cancel',
  'Cerco il server…': 'Looking for the server…',
  'Sveglio il server (la prima volta può volerci fino a un minuto)… {s} s': 'Waking up the server (the first time it can take up to a minute)… {s} s',
  '👥 Sala d\'attesa': '👥 Lobby',
  'Codice della partita:': 'Game code:',
  '📤 Invita': '📤 Invite',
  'Vieni a schiacciare rivali con me su Lülü Bugs! Codice {c}': 'Come squash rivals with me in Lülü Bugs! Code {c}',
  'Link copiato! Incollalo su WhatsApp.': 'Link copied! Paste it into WhatsApp.',
  'Copia questo link:': 'Copy this link:',
  '{nome} (tu)': '{nome} (you)',
  'ha creato la partita': 'created the game',
  'pronto': 'ready',
  'Giocatori: {n} / {m}': 'Players: {n} / {m}',
  '▶ INIZIA': '▶ START',
  '🚪 Chiudi la partita': '🚪 Close the game',
  'Modalità: {m} · Ambiente: {a} · aspetta che chi ha creato la partita la faccia iniziare…': 'Mode: {m} · Map: {a} · waiting for the host to start the game…',
  '🚪 Esci': '🚪 Leave',
  'Il server non risponde. Riprova tra poco.': 'The server isn\'t responding. Try again in a moment.',
  'Non riesco a collegarmi al server.': 'Can\'t connect to the server.',
  'Collegamento perso.': 'Connection lost.',
  'Chi aveva creato la partita se n\'è andato.': 'The host has left the game.',
  'Partita non trovata: controlla il codice': 'Game not found: check the code',
  'La partita è piena': 'The game is full',
  // fine partita
  'ZUCCHERIERA RAGGIUNTA!': 'SUGAR BOWL REACHED!',
  'TUTTE LE TANE CHIUSE!': 'ALL HOLES CLOSED!',
  'TI HANNO SCHIACCIATO!': 'YOU GOT SQUASHED!',
  '🏆 NUOVO RECORD!': '🏆 NEW BEST!',
  'Punteggio': 'Score',
  'Tempo': 'Time',
  'Vite rimaste': 'Lives left',
  'Tane ancora aperte': 'Holes still open',
  'Ondata': 'Wave',
  'Rivali fatti fuori': 'Rivals taken out',
  'Briciole d\'oro': 'Golden crumbs',
  'Monete raccolte': 'Coins collected',
  'Nel salvadanaio': 'Into the piggy bank',
  '↻ Rigioca tutti insieme': '↻ Play again together',
  'Aspetta che chi ha creato la partita la faccia ripartire…': 'Waiting for the host to restart…',
  '↻ Rigioca': '↻ Play again',
  // ambienti e stanze
  'Appartamento': 'Apartment',
  'cucina, soggiorno, bagno, camera... la casa di tutti i giorni': 'kitchen, living room, bathroom, bedroom... an everyday home',
  'Pizzeria': 'Pizzeria',
  'sala, cucina col forno a legna, magazzino della farina e cortile sul retro': 'dining room, kitchen with a wood oven, flour storeroom and back yard',
  'Cantina': 'Basement',
  'botti, caldaia e un garage con l\'auto: è buio, si vede poco': 'barrels, a boiler and a garage with a car: it\'s dark, you can\'t see far',
  'Cucina': 'Kitchen',
  'Soggiorno': 'Living room',
  'Bagno': 'Bathroom',
  'Corridoio': 'Hallway',
  'Camera da letto': 'Bedroom',
  'Ingresso': 'Entrance',
  'Lavanderia': 'Laundry room',
  'Sala': 'Dining room',
  'Cucina della pizzeria': 'Pizzeria kitchen',
  'Magazzino': 'Storeroom',
  'Cortile': 'Back yard',
  'Scale': 'Stairs',
  'Cantina dei vini': 'Wine cellar',
  'Locale caldaia': 'Boiler room',
  'Ripostiglio': 'Storage room',
  'Garage': 'Garage',
  'La cucina': 'The Kitchen',
  'Il bagno': 'The Bathroom',
  'La pizzeria': 'The Pizzeria',
  'La cantina': 'The Cellar',
  'Il tetto': 'The Rooftop',
  'Livello:': 'Level:',
  'Livello': 'Level',
  'Livello {n}: {nome}': 'Level {n}: {nome}',
  '{n} · {nome}': '{n} · {nome}',
  '{n} · {nome} 🔒': '{n} · {nome} 🔒',
  '▶ Livello successivo': '▶ Next level',
  '🏆 Hai finito tutti i livelli!': '🏆 You beat every level!',
  // armi e personaggi
  'Fionda di briciole': 'Crumb slingshot',
  'Pistola': 'Pistol',
  'Mitra': 'Machine gun',
  'Lanciarazzi': 'Rocket launcher',
  'Pala': 'Shovel',
  'Spray anti-scarafaggi': 'Bug spray',
  'Cugino Rino': 'Cousin Rino',
  'Tu': 'You',
  // HUD
  '{n} punti': '{n} points',
  'Tane aperte: {n}': 'Open holes: {n}',
  '{t} · livello {l}': '{t} · level {l}',
  'Ondata {n}': 'Wave {n}',
  'rivali: {n}': 'rivals: {n}',
  '{n} [Spazio]': '{n} [Space]',
  '{n} [F] · {p} piazzate [G]': '{n} [F] · {p} planted [G]',
  // joypad
  '{n} [Y] · {p} piazzate [B]': '{n} [Y] · {p} planted [B]',
  'levetta sinistra per muoverti': 'left stick to move',
  'levetta destra mira · RT spara · RB corpo a corpo · LT granata · LB mina · X raccogli':
    'right stick aims · RT shoots · RB melee · LT grenade · LB mine · X grab',
  'levetta sinistra: corri · A: salta (tieni premuto per saltare più in alto) · X o RT: spara':
    'left stick: run · A: jump (hold to jump higher) · X or RT: shoot',
  'levetta destra mira · tieni RT per caricare · lascia per sparare': 'right stick aims · hold RT to charge · release to fire',
  'levetta sinistra cammina · A salta · LB/RB cambia arma': 'left stick walks · A jumps · LB/RB change weapon',
  'Prendi {arma}': 'Grab {arma}',
  'Apri il frigo 🛒': 'Open the fridge 🛒',
  '{n} rivali in arrivo': '{n} rivals incoming',
  'Ondata {n} superata!': 'Wave {n} cleared!',
  '+{b} punti · si apre il negozio': '+{b} points · the shop is opening',
  'TI HANNO STESO!': 'YOU GOT FLATTENED!',
  'torni in gioco tra {n} s, se resta in piedi qualcuno': 'you\'re back in {n} s, if someone is still standing',
  '{nome} arriva con la prossima ondata!': '{nome} arrives with the next wave!',
  '{nome} · torna tra {n}': '{nome} · back in {n}',
  'muoviti': 'move',
  'mira e spara': 'aim & shoot',
  'corri': 'run',
  'WASD o frecce per muoverti': 'WASD or arrows to move',
  'mouse per mirare · tasto sinistro spara · tasto destro corpo a corpo · Spazio granata · Q mina':
    'mouse to aim · left button shoots · right button melee · Space grenade · Q mine',
  'SALTA': 'JUMP',
  'SPARA': 'SHOOT',
  'A/D o frecce: corri · Spazio/W: salta (tieni premuto per saltare più in alto) · J o clic: spara':
    'A/D or arrows: run · Space/W: jump (hold to jump higher) · J or click: shoot',
  // avvisi delle tane
  'Uno scavatore va a scavare: {stanza}!': 'A digger is heading out to dig: {stanza}!',
  'da qualche parte': 'somewhere',
  'Tana chiusa! Ne restano {n}': 'Hole closed! {n} left',
  'Si è aperta una nuova tana: {stanza}!': 'A new hole opened: {stanza}!',
  // scritte in gioco
  'TANA CHIUSA!': 'HOLE CLOSED!',
  '+{n} colpi': '+{n} ammo',
  'Troppe mine a terra!': 'Too many mines down!',
  '{nome} è arrivato!': '{nome} joined!',
  '{nome} se n\'è andato': '{nome} left',
  '{nome} è tornato!': '{nome} is back!',
  'Munizioni finite!': 'Out of ammo!',
  '{nome}: "Arrivo cugino!"': '{nome}: "Coming, cousin!"',
  '{nome}: "Ciao cugino!"': '{nome}: "See ya, cousin!"',
  'SI RIPARTE DA QUI!': 'CHECKPOINT!',
  '+1 VITA!': '+1 LIFE!',
  'Vite: {n}': 'Lives: {n}',
  'ZUCCHERIERA!': 'SUGAR BOWL!',
  // scritte disegnate nel mondo
  'CASA': 'HOME',
  'BENVENUTI': 'WELCOME',
  'POMODORI': 'TOMATOES',
  'ATTREZZI': 'TOOLS',
  'NATALE': 'CHRISTMAS',
  'VECCHIE FOTO': 'OLD PHOTOS',
  'OGGI': 'TODAY',
  'BRICIOLE GRATIS': 'FREE CRUMBS',
  'W LE BRICIOLE': 'CRUMBS RULE',
  'ZONA ANTENNE': 'ANTENNA ZONE',
  'FARINA': 'FLOUR',
  'FIAMMIFERI': 'MATCHES',
  'ZUCCHERO': 'SUGAR',
  // antipatici e insetti (antipatici.js): nomi, schede di presentazione, battute
  'La Sciura': 'The Snooty Lady',
  'Il Viscido': 'The Slimeball',
  'Il Bullo del cantiere': 'The Site Bully',
  'Il Caporale': 'The Corporal',
  'Il Dottore losco': 'The Shady Doctor',
  "L'Infermiera furiosa": 'The Furious Nurse',
  'Il Riccone': 'The Fat Cat',
  'Mosche': 'Flies',
  'Formiche': 'Ants',
  'Ti stordisce a borsettate': 'Knocks you dizzy with her handbag',
  'Ti ruba le monete: fermalo prima che scappi!': 'Steals your coins: stop him before he gets away!',
  'Lancia scatoloni': 'Throws big boxes',
  'Urla e rende più veloci i rivali vicini': 'Yells and makes nearby rivals faster',
  'Cura gli altri rivali: abbattilo per primo!': 'Heals the other rivals: take him out first!',
  'Lancia cartelline. Se la ferisci si infuria': 'Throws clipboards. Hurt her and she gets furious',
  'Paga altri rivali. Pieno di soldi!': 'Pays other rivals to join. Loaded with cash!',
  'Ti ronzano intorno e mordono': 'They buzz around you and bite',
  'Si portano via le monete a terra': 'They carry off the coins on the floor',
  'SBAM!': 'WHAM!',
  'Prego?!': 'Excuse me?!',
  'Ma come si permette?': 'How dare you?',
  'Maleducato!': 'How rude!',
  'Che modi!': 'Such manners!',
  'GRAZIE CARO!': 'THANKS, DARLING!',
  'Offro io... coi tuoi!': "My treat... with yours!",
  'Ciao bello!': 'Bye, handsome!',
  'Al verde?! Pfff.': 'Broke?! Pfff.',
  'Torno quando sei ricco.': "I'll be back when you're rich.",
  "Se l'è svignata coi tuoi soldi!": 'He got away with your money!',
  'Soldi recuperati!': 'Money recovered!',
  'TIÈ!': 'TAKE THAT!',
  'PRENDI QUESTO!': 'CATCH!',
  'CONSEGNA A DOMICILIO!': 'HOME DELIVERY!',
  'MUOVERSI, LUMACHE!': 'MOVE IT, SLUGS!',
  'SVEGLIA!': 'WAKE UP!',
  'TUTTI ADDOSSO!': 'EVERYBODY, GET HIM!',
  'PIÙ VELOCI!': 'FASTER!',
  'NIENTE PAUSE!': 'NO BREAKS!',
  'Firmi qui.': 'Sign here.',
  'Come nuovo!': 'Good as new!',
  'Questa la paga la mutua.': 'Insurance covers this one.',
  '+CURA': '+HEAL',
  'Solo un pizzico!': 'Just a little pinch!',
  'Non fa male!': "This won't hurt!",
  'UFFA!': 'UGH!',
  'Il prossimo!': 'Next!',
  'Ecco i suoi referti!': 'Here are your results!',
  'ADESSO BASTA!': "THAT'S IT!",
  'NON SI FA!': 'NOT ALLOWED!',
  'MA IO TI...!': 'WHY, I OUGHTA...!',
  'PAGO IO!': "IT'S ON ME!",
  "C'è da lavorare, ragazzi!": 'Get to work, boys!',
  'Tenete il resto!': 'Keep the change!',
  'Moneta rubata!': 'Coin stolen!',
  'COMBO x{n}!': 'COMBO x{n}!',
  'COMBO x{n}': 'COMBO x{n}',
  // Sfida a turni (sfida.js, disegnoSfida.js)
  'Sfida a turni': 'Turn battle',
  'squadre di scarafaggi a turni su una torta che si sbriciola: mira, potenza e vento. Online con gli amici o a turno sullo stesso telefono':
    'cockroach squads taking turns on a crumbling cake: aim, power and wind. Online with friends or taking turns on the same phone',
  '▶ GIOCA: due squadre sullo stesso telefono, a turno · 👥 con gli amici: ognuno la sua squadra, online':
    '▶ PLAY: two teams on the same phone, taking turns · 👥 with friends: everyone gets a team, online',
  'PC: A/D cammina · Invio salta · mouse mira, tieni premuto il sinistro e lascia per sparare (o W/S e Spazio) · 1-7 o Q/E arma · P pausa':
    'PC: A/D walk · Enter jump · mouse aims, hold the left button and release to fire (or W/S and Space) · 1-7 or Q/E weapon · P pause',
  'Modalità: {m} · aspetta che chi ha creato la partita la faccia iniziare…': 'Mode: {m} · waiting for the host to start the game…',
  'Squadra Rossa': 'Red Team',
  'Squadra Blu': 'Blue Team',
  'Tocca a te!': 'Your turn!',
  'Tocca a {nome}': "{nome}'s turn",
  '{nome} va in campo': '{nome} steps up',
  '{nome} HA VINTO!': '{nome} WINS!',
  'HAI VINTO!': 'YOU WIN!',
  'PAREGGIO!': 'DRAW!',
  '↻ Rivincita': '↻ Rematch',
  'Granata': 'Grenade',
  'Fucile a pompa': 'Shotgun',
  'Mina': 'Mine',
  'Ciabatta dal cielo': 'Slipper strike',
  'CIABATTA IN ARRIVO!': 'INCOMING SLIPPER!',
  '{nome} è fuori!': '{nome} is out!',
  '{nome} è affondato!': '{nome} sank!',
  '{nome} si è ritirato!': '{nome} gave up!',
  'trascina col dito a destra per mirare: più lungo = più forte · lascia per sparare':
    'drag your finger on the right to aim: longer = stronger · let go to fire',
  'sinistra: cammina · SALTA per saltare': 'left side: walk · JUMP to jump',
  'mouse per mirare · tieni premuto il tasto sinistro per caricare · lascia per sparare':
    'mouse to aim · hold the left button to charge · release to fire',
  'A/D cammina · Invio salta · 1-7 o Q/E cambia arma': 'A/D walk · Enter jump · 1-7 or Q/E change weapon',
  // il boss (boss.js)
  'Sergente Sorcio': 'Sergeant Squeaks',
  'ARRIVA IL SERGENTE SORCIO!': 'SERGEANT SQUEAKS IS COMING!',
  'Il boss: tanta vita e attacchi tosti': 'The boss: lots of health, nasty attacks',
  'IL BOSS! Fallo sbattere contro un muro quando carica': 'THE BOSS! Make him hit a wall when he charges',
  'ATTENTI, VERMI!': 'LISTEN UP, MAGGOTS!',
  'CHI HA TOCCATO IL MIO FORMAGGIO?': 'WHO TOUCHED MY CHEESE?',
  'RAGAZZI, A ME!': 'BOYS, TO ME!',
  'RINFORZI!': 'BACKUP!',
  'TRAVOLGO TUTTO!': 'COMING THROUGH!',
  'LEVATEVI!': 'OUTTA MY WAY!',
  '...chi ha messo qui il muro?': '...who put this wall here?',
  'SBADABAM!': 'KA-BLAM!',
  'BOSS SCONFITTO!': 'BOSS DEFEATED!',
  // armi corpo a corpo (mischia.js)
  'Mazza chiodata': 'Spiked club',
  'Spada': 'Sword',
  'Spada laser': 'Laser sword',
  '[tasto destro]': '[right button]',
  'corpo a corpo: {n} di danno': 'melee: {n} damage',
  'corpo a corpo: {n} di danno, para i colpi': 'melee: {n} damage, blocks shots',
  "ce l'hai già": 'you already have it',
  'hai già di meglio': 'you already have better',
  'TAGLIATO IN DUE!': 'SLICED IN HALF!',
  'PARATO!': 'BLOCKED!',
};

// Uguali in tutte le lingue (nomi propri, tormentoni): non sono "traduzioni mancanti"
const UGUALI = new Set([
  'LÜLÜ BUGS', 'Lülü Bugs', 'LÜLÜLÜÜÜ!', 'LÜLÜLÜLÜ!', 'DÜKTUR YOKMU DÜKTUR!', 'LÜLÜ CREW', 'MOZZARELLA', 'FRAGILE',
  'MARGHERITA 5€', 'DIAVOLA 6€', 'C4', '+1 C4', 'BOOM', 'SPLAT!', 'Stimpack', 'Garage', 'Pizzeria', '×', 'JACKPOT!', 'BONK!',
]);

// ---------------- motore ----------------

let modelli = null;                   // chiavi con {segnaposto}, compilate in espressioni regolari
const maiuscole = new Map();          // 'PISTOLA' -> 'Pistola' (per i testi messi in maiuscolo)
const cache = new Map();
const mancanti = new Set();
if (typeof window !== 'undefined') window.__lingua = { mancanti, get lingua() { return lingua; } };

function compila() {
  modelli = [];
  for (const [it, en] of Object.entries(EN)) {
    maiuscole.set(it.toUpperCase(), it);
    if (!it.includes('{')) continue;
    const nomi = [];
    const re = it.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, (_, n) => { nomi.push(n); return '(.+?)'; });
    modelli.push({ re: new RegExp(`^${re}$`), nomi, en, lunghezza: it.length });
  }
  modelli.sort((a, b) => b.lunghezza - a.lunghezza);    // prima i più specifici
}

const giaTradotti = new Set();        // testi già usciti tradotti da tr(chiave, valori): non vanno ritradotti

function traduciEn(s) {
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  if (giaTradotti.has(s)) return s;
  if (UGUALI.has(s) || !/[a-zà-ü]{3,}/i.test(s)) return s;      // numeri, simboli, sigle corte
  if (!modelli) compila();
  const base = maiuscole.get(s) ?? (s.endsWith('!') ? maiuscole.get(s.slice(0, -1)) : undefined);
  if (base) return EN[base].toUpperCase() + (maiuscole.get(s) ? '' : '!');
  for (const m of modelli) {
    const x = m.re.exec(s);
    if (!x) continue;
    let out = m.en;
    m.nomi.forEach((n, i) => { out = out.replace(`{${n}}`, traduciEn(x[i + 1])); });
    return out;
  }
  mancanti.add(s);
  return s;
}

// tr(testo): il testo nella lingua scelta. tr(chiave, { valori }) riempie anche i segnaposto.
export function tr(s, valori) {
  if (s === undefined || s === null || typeof s !== 'string') return s;
  if (valori) {
    let out = lingua === 'en' ? (EN[s] ?? s) : s;
    for (const [k, v] of Object.entries(valori)) out = out.replace(`{${k}}`, typeof v === 'string' ? tr(v) : v);
    if (lingua === 'en') {
      if (giaTradotti.size > 2000) giaTradotti.clear();
      giaTradotti.add(out);
    }
    return out;
  }
  if (lingua === 'it') return s;
  let r = cache.get(s);
  if (r === undefined) {
    if (cache.size > 3000) cache.clear();
    r = traduciEn(s);
    cache.set(s, r);
  }
  return r;
}

export function linguaAttuale() {
  return lingua;
}

export function impostaLingua(l) {
  if (!LINGUE[l]) return;
  lingua = l;
  cache.clear();
  try { localStorage.setItem(CHIAVE, l); } catch { /* pazienza */ }
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

if (typeof document !== 'undefined') document.documentElement.lang = lingua;
