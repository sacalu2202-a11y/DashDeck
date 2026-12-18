'use strict';
// Traducere RO -> EN. Textele din cod sunt scrise in romana; pentru engleza se inlocuiesc
// expresiile de mai jos. Lista are doua feluri de intrari:
//  - WHOLE: cuvinte scurte, inlocuite doar cand tot textul e exact acela;
//  - fragmente: expresii mai lungi, inlocuite oriunde in text (textele din cod se lipesc din bucati).
// Numele jocurilor si ale fisierelor nu se traduc: nu apar in lista.
(function (root) {
  const PAIRS = [
    ['Meniu: ', 'Menu: '],
    // Android: fisiere, asistent
    ['Acces la fișiere', 'File access'], ['Permis · poze, muzică și video', 'Allowed · photos, music and video'], ['Nepermis · apasă ca să permiți', 'Not allowed · press to allow'],
    ['Accesul nu a fost permis. Îl poți activa din setările aplicației.', 'Access was not allowed. You can turn it on in the app settings.'], ['Acces permis ✓', 'Access allowed ✓'], ['Acces permis.', 'Access allowed.'],
    ['Permite accesul la fișiere', 'Allow access to files'], ['Apasă ✕ ca să apară pozele, muzica și filmele', 'Press ✕ to show your photos, music and videos'],
    ['Nu am găsit niciun controler. Conectează-l din setările Bluetooth ale dispozitivului și apasă orice buton. Poți continua și prin atingere.', 'No controller found. Connect it in the device Bluetooth settings and press any button. You can also continue by touch.'],
    ['Aplicații și jocuri', 'Apps and games'], ['Poze, muzică și video', 'Photos, music and video'],
    ['Ca să le poți răsfoi și reda aici, ', 'To browse and play them here, '], [' are nevoie de acces la fișierele de pe dispozitiv. ', ' needs access to the files on your device. '],
    ['Accesul e permis.', 'Access is allowed.'], ['Poți sări peste acest pas și le permiți mai târziu din Setări.', 'You can skip this step and allow it later in Settings.'],
    ['Sari peste', 'Skip'], ['Ecranul principal', 'Home screen'], ['Ecran principal', 'Home screen'], ['Alege ', 'Choose '], [' ca ecran de start', ' as the start screen'], [' ca ecran principal', ' as the home screen'],
    [' se deschide la butonul Home dacă îl alegi ca aplicație pentru ecranul de start. Poți face asta și mai târziu din Setări › Sistem.', ' opens with the Home button if you choose it as the home app. You can also do this later in Settings › System.'],
    ['Ce nu vrei să apară poți ascunde din △.', 'Anything you do not want to see can be hidden with △.'],
    // despre
    ['Despre ', 'About '], ['Launcher în stil consolă pentru Windows', 'Console-style launcher for Windows'],
    ['DashDeck este un launcher pentru Android, făcut ca să navighezi ușor cu controlerul. E gândit pentru televizoare și telefoane folosite ca o consolă: aplicațiile și jocurile sunt într-un meniu simplu, ca pe un televizor.', 'DashDeck is a launcher for Android, built to be easy to navigate with a controller. It is made for TVs and phones used like a console: apps and games live in one simple menu, like on a TV.'],
    ['Launcher în stil consolă pentru Android', 'Console-style launcher for Android'],
    ['DashDeck este un launcher pentru Windows, făcut ca să navighezi ușor cu controlerul. E gândit pentru oricine vrea să-și transforme PC-ul într-o consolă, fără mouse și tastatură: jocurile, programele, pozele, muzica și videoclipurile sunt într-un meniu simplu, ca pe un televizor.', 'DashDeck is a launcher for Windows, built to be easy to navigate with a controller. It is made for anyone who wants to turn a PC into a console, with no mouse or keyboard: games, apps, photos, music and videos live in one simple menu, like on a TV.'],
    ['Versiunea ', 'Version '], ['De ce există', 'Why it exists'], ['Povestea proiectului', 'The story of the project'],
    ['Proiectul a pornit din curiozitatea lui cimi de a vedea cât de bine poate programa Claude, după ce a văzut multe aplicații reușite făcute cu el. Cu timpul a devenit o idee prea faină ca să rămână o simplă probă, așa că a fost dus până la capăt și șlefuit.', 'The project started from cimi\'s curiosity about how well Claude can code, after seeing many good apps built with it. Over time it became too good an idea to stay a simple experiment, so it was taken all the way and polished.'],
    ['Cine l-a făcut', 'Who made it'], ['Scris de Claude, idei de cimi', 'Written by Claude, ideas by cimi'],
    ['Programul a fost scris de Claude (Anthropic), pe baza ideilor, a testelor și a părerilor lui cimi.', 'The program was written by Claude (Anthropic), based on the ideas, testing and feedback of cimi.'],
    [' · scris de Claude, idei de cimi', ' · written by Claude, ideas by cimi'],
    // animatii
    ['Animații', 'Animations'], ['Animații: ', 'Animations: '], ['Complete', 'Full'], ['Reduse', 'Reduced'], ['Oprite', 'Off'],
    // revenire dupa joc
    ['S-a închis „', 'Closed “'], ['”. Bine ai revenit.', '”. Welcome back.'],
    ['Revino la launcher după joc', 'Return to launcher after a game'],
    ['Pornit · când închizi jocul sau aplicația', 'On · when you close the game or app'],
    ['Launcherul revine după ce închizi jocul.', 'The launcher returns after you close the game.'],
    ['Launcherul nu mai revine singur.', "The launcher no longer returns on its own."],
    // panou in joc
    ['PS + ✕ sau △', 'PS + ✕ or △'], ['Guide + A sau Y', 'Guide + A or Y'],
    ['Panou în joc', 'In-game panel'], ['Cum apare panoul în joc', 'How the in-game panel appears'],
    ['Pornit · ', 'On · '], ['Oprit · ', 'Off · '], ['PS + ✕ sau △ · Ctrl+Shift+D', 'PS + ✕ or △ · Ctrl+Shift+D'], ['Guide + A sau Y · Ctrl+Shift+D', 'Guide + A or Y · Ctrl+Shift+D'],
    ['Suprapus peste joc', 'Over the game'], ['Aduce launcherul în față', 'Brings the launcher to the front'],
    ['Panou în joc pornit.', 'In-game panel on.'], ['Panou în joc oprit.', 'In-game panel off.'],
    ['Panoul aduce launcherul în față.', 'The panel brings the launcher to the front.'], ['Panoul apare peste joc.', 'The panel appears over the game.'],
    // panou rapid cu taburi
    ['Rapid', 'Quick'], ['Notițe', 'Notes'], ['Joc curent', 'Current game'], ['Notiță', 'Note'],
    ['Notiță nouă…', 'New note…'], ['Notiță nouă', 'New note'],
    ['Nu ai nicio notiță încă. Notițele sunt doar text și rămân pe acest calculator.', 'You have no notes yet. Notes are plain text and stay on this computer.'],
    ['Nu am putut salva notița.', "Couldn't save the note."], ['Prea multe notițe (maximum 50).', 'Too many notes (50 maximum).'],
    ['Scrie notița (cel mult 400 de caractere).', 'Write the note (400 characters at most).'], ['Notița e goală.', 'The note is empty.'],
    ['Notiță salvată.', 'Note saved.'], ['Editează…', 'Edit…'], ['Editează notița', 'Edit note'],
    ['Schimbă textul (cel mult 400 de caractere).', 'Change the text (400 characters at most).'],
    ['Șterge', 'Delete'], ['Notiță ștearsă.', 'Note deleted.'],
    ['se încarcă', 'charging'], ['Joc pornit: ', 'Game started: '], ['Pornit de ', 'Running for '],
    ['nu pot verifica dacă încă rulează', "can't tell if it's still running"],
    ['Niciun joc pornit din DashDeck.', 'No game started from DashDeck.'],
    ['Închide jocul…', 'Close the game…'], ['Închide panoul', 'Close panel'],
    ['Închide forțat jocul?', 'Force-close the game?'], ['Închide forțat', 'Force close'],
    ['Mod demo: jocul nu se închide.', "Demo mode: the game isn't closed."], ['Jocul a fost închis.', 'The game was closed.'],
    ['Nu am putut închide jocul.', "Couldn't close the game."],
    ['Se oprește imediat „', 'It will stop right away: “'], ['”. Progresul nesalvat se pierde.', '”. Unsaved progress is lost.'],
    // marime si margine
    ['Mărimea interfeței: ', 'Interface size: '], ['Mărimea interfeței', 'Interface size'], ['Foarte mare', 'Very large'], ['Uriașă', 'Huge'], ['Normală', 'Normal'], ['Mică', 'Small'], ['Mare', 'Large'],
    ['Margine de siguranță (TV)', 'Safe margin (TV)'], ['Margine de siguranță: ', 'Safe margin: '], ['Fără margine de siguranță.', 'No safe margin.'], ['Fără margine', 'No margin'], ['% de la margini', '% from the edges'],
    // aspect meniu
    ['Aspect meniu', 'Menu layout'], ['Nu am putut schimba aspectul.', "Couldn't change the layout."], ['Aspect: ', 'Layout: '],
    ['V3 · clasic, ca pe PS3', 'V3 · classic, PS3-style'], ['V4 · plăci orizontale, ca pe PS4', 'V4 · horizontal tiles, PS4-style'], ['V5 · plăci mari și titlu, ca pe PS5', 'V5 · large tiles and title, PS5-style'],
    ['Material · carduri colorate, stil Android', 'Material · colored cards, Android-style'], ['Glass · sticlă lichidă, translucid', 'Glass · liquid glass, translucent'],
    ['Pornește', 'Launch'], ['Redă', 'Play'],
    // categorii
    ['Setări', 'Settings'], ['Recente', 'Recent'], ['Poze: ', 'Photos: '], ['Muzică: ', 'Music: '], ['Video: ', 'Videos: '], ['valuri', 'waves'], ['Poze', 'Photos'], ['Muzică', 'Music'], ['Video', 'Videos'],
    ['Programe', 'Apps'], ['Media', 'Media'], ['Internet', 'Web'], ['Jocuri', 'Games'], ['Launchere', 'Launchers'],
    // tipuri
    ['Aplicație Windows', 'Windows app'], ['Adăugat de tine', 'Added by you'], ['Steam · neinstalat', 'Steam · not installed'],
    ['Neinstalat · ', 'Not installed · '], ['Nejucat', 'Unplayed'], [' min jucate', ' min played'], [' h jucate', ' h played'],
    // culori
    ['Albastru', 'Blue'], ['Turcoaz', 'Teal'], ['Verde', 'Green'], ['Galben', 'Yellow'], ['Portocaliu', 'Orange'],
    ['Roșu', 'Red'], ['Roz', 'Pink'], ['Violet', 'Purple'], ['Gri-albăstrui', 'Blue-grey'],
    ['Nu am putut schimba culoarea.', "Couldn't change the color."],
    ['Automat (', 'Automatic ('], ['din poza de fundal', 'from the wallpaper'], ['culoarea lunii', "this month's color"],
    ['Culoarea temei: automat.', 'Theme color: automatic.'], ['Culoarea temei: ', 'Theme color: '], ['Culoarea temei a fost schimbată.', 'Theme color changed.'],
    ['Culoarea temei', 'Theme color'], ['Culoare liberă…', 'Custom color…'], ['Culoare liberă', 'Custom color'], ['Culoare proprie', 'Custom color'],
    ['Culoarea pentru accente, valuri și fundal.', 'The color for accents, waves and background.'],
    ['Automat', 'Automatic'], ['Anulează', 'Cancel'], ['Gata', 'Done'],
    ['◀  Nuanță: ', '◀  Hue: '], ['◀  Intensitate: ', '◀  Saturation: '], ['Nuanță', 'Hue'], ['Intensitate', 'Saturation'],
    ['← → schimbă valoarea, ↑ ↓ trece între rânduri. Alege „Gata” ca să păstrezi culoarea.', '← → change the value, ↑ ↓ move between rows. Choose “Done” to keep the color.'],
    // setari
    ['Adaugă joc sau program', 'Add game or program'], ['Alege un fișier .exe de pe calculator', 'Choose an .exe file from this computer'],
    ['Rețea WiFi', 'WiFi network'], ['Minimizează launcherul în bara de activități', 'Minimize the launcher to the taskbar'],
    ['Mod desktop', 'Desktop mode'], ['Repaus', 'Sleep'], ['Pune calculatorul în repaus', 'Put the computer to sleep'],
    ['Repornește calculatorul', 'Restart the computer'], ['Repornire Windows', 'Restart Windows'],
    ['Oprește calculatorul', 'Shut down the computer'], ['Oprire Windows', 'Shut down Windows'],
    ['Ieșire din launcher', 'Quit launcher'], ['Închide aplicația', 'Close the app'],
    ['Pornește odată cu Windows: da', 'Start with Windows: yes'], ['Pornește odată cu Windows: nu', 'Start with Windows: no'],
    ['Pornește odată cu Windows', 'Start with Windows'],
    ['Imagine de fundal', 'Wallpaper'], ['Schimbă imaginea de fundal…', 'Change the wallpaper…'], ['Alege o imagine de fundal…', 'Choose a wallpaper…'],
    ['Schimbă imaginea', 'Change the image'], ['Alege o imagine (JPG sau PNG)', 'Choose an image (JPG or PNG)'],
    ['Șterge imaginea de fundal', 'Remove the wallpaper'], ['Revino la culoarea temei', 'Back to the theme color'],
    ['Deschis (apasă pentru închis)', 'Light (press for dark)'], ['Închis (apasă pentru deschis)', 'Dark (press for light)'],
    ['Aspect: deschis', 'Appearance: light'], ['Aspect: închis', 'Appearance: dark'], ['Aspect', 'Appearance'],
    ['Valuri animate', 'Animated waves'], ['Oprite (ajută dacă merge greu)', 'Off (helps if it runs slowly)'], ['Pornite', 'On'],
    ['Ecran complet', 'Fullscreen'], ['Ecran de bun venit', 'Welcome screen'], ['Activat la fiecare pornire', 'Shown at every start'],
    ['Ecran de repaus: oprit.', 'Screensaver: off.'], ['Ecran de repaus: ', 'Screensaver: '], ['Ecran de repaus', 'Screensaver'],
    ['Sunete', 'Sounds'], ['Activate', 'On'], ['Dezactivate', 'Off'], ['Simboluri butoane: ', 'Button icons: '], ['Simboluri butoane', 'Button icons'],
    ['Foldere media, rescanare, elemente ascunse', 'Media folders, rescan, hidden items'], ['Foldere media', 'Media folders'],
    ['Poze, muzică și video: alege folderele', 'Photos, music and video: choose folders'],
    ['Rescanează programele', 'Rescan programs'], ['Caută din nou jocuri și aplicații', 'Search again for games and apps'],
    ['Arată elementele ascunse', 'Show hidden items'], ['Nimic ascuns', 'Nothing hidden'], [' ascunse', ' hidden'],
    ['Integrare Steam', 'Steam integration'], ['Activată', 'On'], ['Dezactivată', 'Off'], [' · completează cheia și ID-ul', ' · fill in the key and ID'],
    ['Cheie API Steam', 'Steam API key'], ['Setată (••••', 'Set (••••'], [' · criptată', ' · encrypted'], ['Nesetată', 'Not set'],
    ['ID Steam (SteamID64)', 'Steam ID (SteamID64)'], ['ID Steam', 'Steam ID'], ['Nesetat', 'Not set'],
    ['Actualizează biblioteca Steam', 'Refresh Steam library'], ['Jocurile din cont apar la categoria Steam', 'Games from your account appear in the Steam category'],
    ['Asistent de configurare', 'Setup assistant'], ['Reia pașii de la prima pornire', 'Repeat the first-run steps'],
    ['Dezactivat (FPS, test de intrare, raport)', 'Off (FPS, input test, report)'], ['Activat', 'On'], ['Dezactivat', 'Off'],
    ['Contor FPS', 'FPS counter'], ['Pornit', 'On'], ['Oprit', 'Off'], ['Test de intrare', 'Input test'],
    ['Vezi ce butoane și axe primește launcherul', 'See which buttons and axes the launcher receives'],
    ['Informații sistem', 'System info'], ['Versiuni, placă video, scanare, controler', 'Versions, graphics card, scan, controller'],
    ['Jurnal de erori', 'Error log'], ['Ultimele erori ale aplicației', "The app's latest errors"],
    ['Salvează raport pe Desktop', 'Save report to Desktop'], ['Un fișier text pe care mi-l poți trimite', 'A text file you can send me'],
    ['Despre', 'About'], ['Laptop detectat', 'Laptop detected'], ['Calculator desktop', 'Desktop computer'], [' · mod demo', ' · demo mode'],
    ['Înapoi', 'Back'], ['Pornire și ieșire…', 'Start and exit…'], ['Pornire și ieșire', 'Start and exit'],
    ['Mod desktop, repaus, oprire, ieșire, pornire cu Windows', 'Desktop mode, sleep, shutdown, quit, start with Windows'],
    ['Deschis', 'Light'], ['Închis', 'Dark'], [' · valuri', ' · waves'], ['Ecrane', 'Screens'],
    ['Bun venit: da', 'Welcome: yes'], ['Bun venit: nu', 'Welcome: no'], [' · Repaus: ', ' · Screensaver: '],
    ['Sunete: da', 'Sounds: yes'], ['Sunete: nu', 'Sounds: no'], [' · Butoane: ', ' · Buttons: '], ['automat', 'automatic'], ['PlayStation', 'PlayStation'],
    ['Sunet și controler', 'Sound and controller'], ['Bibliotecă', 'Library'], ['Sistem', 'System'], ['Asistent, debug, despre', 'Assistant, debug, about'],
    ['Automat (după controler)', 'Automatic (by controller)'],
    [' secunde', ' seconds'], ['1 minut', '1 minute'], [' minute', ' minutes'],
    ['Limbă / Language', 'Language'],
    // meniuri generale
    ['Nimic aici încă', 'Nothing here yet'], ['Rescanează din Setări', 'Rescan from Settings'],
    ['Instalează în Steam', 'Install in Steam'], ['. Steam deschide fereastra de instalare; alegi acolo unde se pune jocul.', '. Steam opens its install window; choose where the game goes there.'],
    [' nu se instalează cu adevărat.', " isn't really installed."], ['Se actualizează biblioteca Steam…', 'Updating the Steam library…'],
    ['Se actualizează deja.', 'Already updating.'],
    [' jocuri în cont.', ' games in your account.'], ['Biblioteca Steam: ', 'Steam library: '],
    ['Nu am putut actualiza biblioteca Steam.', "Couldn't update the Steam library."], ['Nu am putut deschide Steam.', "Couldn't open Steam."],
    ['Steam: instalare ', 'Steam: installing '], ['Mod demo: ', 'Demo mode: '],
    ['Se pornește ', 'Starting '], [' nu se pornește cu adevărat.', " isn't really started."], ['Nu am putut porni elementul.', "Couldn't start the item."],
    [' era deja adăugat.', ' was already added.'], ['Adăugat: ', 'Added: '], [' (la Jocuri). Îl poți muta din △.', ' (to Games). You can move it with △.'],
    [' nu se execută.', " isn't really done."], ['Nu am putut face asta: ', "Couldn't do that: "],
    // retea
    ['Se verifică…', 'Checking…'], ['WiFi · ', 'WiFi · '], [' · semnal ', ' · signal '], [' · fără internet', ' · no internet'],
    ['Cablu (LAN)', 'Cable (LAN)'], ['Fără conexiune', 'No connection'], ['Caut rețele WiFi…', 'Searching for WiFi networks…'],
    ['Locația e oprită', 'Location is off'], ['Deschide setările Windows de locație', 'Open Windows location settings'],
    ['Windows cere serviciile de localizare pornite ca să poată căuta rețele WiFi. Pornește „Servicii de localizare” și „Permite aplicațiilor desktop să îți acceseze locația”, apoi revino aici.',
      'Windows needs location services turned on to search for WiFi networks. Turn on “Location services” and “Let desktop apps access your location”, then come back here.'],
    ['WiFi-ul este oprit. Pornește-l din Windows (Setări rapide → WiFi), apoi caută din nou.', 'WiFi is off. Turn it on in Windows (Quick settings → WiFi), then search again.'],
    ['Nu am putut căuta rețele.', "Couldn't search for networks."], ['Nu am găsit nicio rețea WiFi.', "Couldn't find any WiFi network."],
    ['Acest calculator nu are WiFi activ.', "This computer doesn't have active WiFi."],
    ['  ·  salvată', '  ·  saved'], ['  ·  deschisă', '  ·  open'], ['  ·  nesuportată', '  ·  unsupported'],
    ['Caută din nou', 'Search again'], ['Rețele WiFi…', 'WiFi networks…'], ['Rețele WiFi', 'WiFi networks'],
    ['Ești deja conectat la ', "You're already connected to "],
    ['Rețelele de firmă (Enterprise) nu se pot conecta din launcher. Folosește setările Windows.', "Enterprise networks can't be connected from the launcher. Use Windows settings."],
    ['Parola rețelei „', 'Network password “'], ['Scrie parola WiFi (între 8 și 63 de caractere). „?123” pentru cifre și simboluri, „Arată” ca să o verifici.',
      'Type the WiFi password (8 to 63 characters). “?123” for digits and symbols, “Show” to check it.'],
    ['Parola trebuie să aibă între 8 și 63 de caractere.', 'The password must be 8 to 63 characters long.'],
    ['Se conectează la ', 'Connecting to '], ['Mod demo: nu mă conectez cu adevărat.', "Demo mode: I'm not really connecting."],
    ['Conectat la ', 'Connected to '], ['Nu m-am putut conecta la „', "Couldn't connect to “"], ['”. Verifică parola și încearcă din nou.', '”. Check the password and try again.'],
    ['Nu m-am putut conecta.', "Couldn't connect."], ['Conectarea a eșuat.', 'Connecting failed.'],
    ['Windows nu a acceptat profilul rețelei. Încearcă din setările Windows și trimite-mi raportul de debug.', "Windows didn't accept the network profile. Try from Windows settings and send me the debug report."],
    ['Numele rețelei nu este valid.', 'The network name is not valid.'], ['Parola conține caractere nepermise.', 'The password contains disallowed characters.'],
    ['Rețea demo', 'Demo network'], ['Rețea: ', 'Network: '], [' · se încarcă', ' · charging'], ['Baterie: ', 'Battery: '], ['Baterie ', 'Battery '],
    // meniu rapid
    ['Meniu rapid', 'Quick menu'], ['Volum +', 'Volume +'], ['Volum −', 'Volume −'], ['Fără sunet / cu sunet', 'Mute / unmute'],
    ['Redare / pauză', 'Play / pause'], ['Piesa următoare', 'Next track'], ['Piesa anterioară', 'Previous track'],
    ['Volum', 'Volume'], ['Sunet', 'Sound'], ['Redare', 'Playback'], ['Piesa următoare', 'Next track'],
    // fundal, setari, mesaje
    ['Imagine setată. Culorile s-au adaptat.', 'Image set. The colors adapted.'], ['Imagine setată.', 'Image set.'], ['Fundal șters.', 'Wallpaper removed.'],
    ['Launcherul va porni odată cu Windows.', 'The launcher will start with Windows.'], ['Pornirea automată a fost oprită.', 'Automatic start was turned off.'],
    ['Nu am putut schimba setarea.', "Couldn't change the setting."], ['Valurile animate sunt pornite.', 'Animated waves are on.'], ['Valurile animate sunt oprite.', 'Animated waves are off.'],
    ['Ecranul de bun venit apare la fiecare pornire.', 'The welcome screen shows at every start.'], ['Ecranul de bun venit a fost oprit.', 'The welcome screen was turned off.'],
    ['PlayStation (✕ ○ □ △)', 'PlayStation (✕ ○ □ △)'], ['Xbox (A B X Y)', 'Xbox (A B X Y)'],
    ['Debug activat. Opțiunile apar sub el.', 'Debug on. The options appear below it.'], ['Debug dezactivat.', 'Debug off.'],
    [' FPS · cadru max ', ' FPS · max frame '], ['pornite (eco)', 'on (eco)'], ['Se face raportul…', 'Creating the report…'],
    ['Raport salvat: ', 'Report saved: '], ['Nu am putut salva raportul', "Couldn't save the report"],
    ['Apasă orice buton sau tastă. Ieși ținând ○ apăsat 1 secundă sau cu Esc.', 'Press any button or key. Exit by holding ○ for 1 second or with Esc.'],
    ['↑ ↓ derulare · ○ Închide', '↑ ↓ scroll · ○ Close'], ['Se încarcă…', 'Loading…'],
    ['Nicio eroare înregistrată. Dacă ceva nu merge, va apărea aici.', "No errors recorded. If something doesn't work, it will show up here."],
    [' · mapare: ', ' · mapping: '], ['necunoscută', 'unknown'], ['Controler: ', 'Controller: '],
    ['Niciun controler detectat. Apasă un buton de pe controler ca să fie văzut.', 'No controller detected. Press a button on the controller so it can be seen.'],
    ['Ultima tastă: ', 'Last key: '], ['buton ', 'button '], ['axa ', 'axis '], ['Spațiu', 'Space'], ['Arată', 'Show'], ['Ascunde', 'Hide'],
    // cautare
    ['Găsit: ', 'Found: '], ['). Apasă ✕ ca să-l pornești.', '). Press ✕ to launch it.'], ['Căutare', 'Search'],
    ['Scrie o parte din numele jocului sau programului. Nu contează diacriticele sau literele mari.', "Type part of the game or program name. Accents and capital letters don't matter."],
    ['Nu am găsit nimic pentru „', "Couldn't find anything for “"], ['Rezultate pentru „', 'Results for “'], [' (primele ', ' (first '],
    // steam
    ['Funcție experimentală', 'Experimental feature'], ['Am înțeles riscul, activează', 'I understand the risk, turn it on'],
    ['Cheia API Steam e ca o parolă: cine o găsește poate face cereri către Steam în numele contului tău, iar tu poți pierde date sau poți fi abuzat. ',
      'The Steam API key is like a password: whoever finds it can make requests to Steam in the name of your account, and you could lose data or be abused. '],
    ['Nu o da nimănui și nu o posta nicăieri. Dacă o pierzi, o ștergi și faci alta pe steamcommunity.com/dev/apikey. ',
      "Don't give it to anyone and don't post it anywhere. If you lose it, delete it and make another at steamcommunity.com/dev/apikey. "],
    ['Pe acest PC cheia se păstrează criptat, legată de contul tău de Windows.', 'On this PC the key is stored encrypted, tied to your Windows account.'],
    ['Integrarea Steam e activată. Adaugă cheia API și ID-ul.', 'Steam integration is on. Add the API key and the ID.'], ['Integrarea Steam a fost oprită.', 'Steam integration was turned off.'],
    ['Cheia are 32 de caractere (cifre și litere a–f). O obții gratuit de pe steamcommunity.com/dev/apikey. Lasă gol și apasă Enter ca să o ștergi.',
      'The key has 32 characters (digits and letters a–f). You get it for free at steamcommunity.com/dev/apikey. Leave it empty and press Enter to delete it.'],
    ['Cheia trebuie să aibă exact 32 de caractere (0-9, a-f).', 'The key must have exactly 32 characters (0-9, a-f).'],
    ['Cheia a fost salvată.', 'The key was saved.'], ['Cheia a fost ștearsă.', 'The key was deleted.'],
    ['Numărul din 17 cifre al contului tău (începe de obicei cu 7656119…). Îl găsești pe steamid.io, lipind adresa profilului tău. Lasă gol și apasă Enter ca să îl ștergi.',
      'The 17-digit number of your account (usually starts with 7656119…). You can find it on steamid.io by pasting your profile address. Leave it empty and press Enter to delete it.'],
    ['ID-ul trebuie să aibă exact 17 cifre.', 'The ID must have exactly 17 digits.'], ['ID-ul a fost salvat.', 'The ID was saved.'], ['ID-ul a fost șters.', 'The ID was deleted.'],
    ['Lipsește cheia API sau ID-ul Steam (Setări → Integrare Steam).', 'The API key or the Steam ID is missing (Settings → Steam integration).'],
    ['Steam a refuzat cheia API. Verific-o sau fă una nouă pe steamcommunity.com/dev/apikey.', 'Steam refused the API key. Check it or make a new one at steamcommunity.com/dev/apikey.'],
    ['Steam cere o pauză. Încearcă din nou peste câteva minute.', 'Steam asks for a pause. Try again in a few minutes.'],
    ['Nu văd jocurile. În Steam, profilul → Confidențialitate → „Detalii jocuri” trebuie să fie Public.', "I can't see the games. In Steam, your profile → Privacy → “Game details” must be Public."],
    ['Nu am putut contacta Steam. Verifică internetul.', "Couldn't reach Steam. Check your internet."],
    ['Steam a răspuns neașteptat. Încearcă din nou mai târziu.', 'Steam answered unexpectedly. Try again later.'],
    // scanare, detalii, coperti, foldere
    ['Se caută programe…', 'Searching for programs…'], ['Nu e nimic ascuns.', 'Nothing is hidden.'], ['Elementele ascunse au fost readuse.', 'The hidden items were restored.'],
    ['Tip: ', 'Type: '], ['Categorie: ', 'Category: '], ['Fișier: ', 'File: '], ['Timp jucat: ', 'Time played: '],
    ['Ultima pornire din launcher: ', 'Last launched from the launcher: '], ['Nu a fost pornit din launcher.', 'Not launched from the launcher yet.'],
    ['Are copertă personalizată.', 'Has a custom cover.'], ['Coperta a fost schimbată.', 'The cover was changed.'], ['Coperta a fost ștearsă.', 'The cover was removed.'],
    ['Nu am putut seta coperta.', "Couldn't set the cover."], ['Nu am putut salva coperta.', "Couldn't save the cover."], ['Imaginea e prea mare (maxim 15 MB).', 'The image is too large (15 MB max).'],
    ['Alege de unde ia launcherul pozele, muzica și filmele.', 'Choose where the launcher gets photos, music and movies.'],
    ['Alege alt folder…', 'Choose another folder…'], ['Folderul din Windows', 'The Windows folder'], ['folderul din Windows', 'the Windows folder'],
    ['Folderul standard din Windows.', 'The standard Windows folder.'], ['Se încarcă', 'Loading'],
    ['Pornește', 'Launch'], ['Deschide', 'Open'], ['Detalii', 'Details'], ['Ascunde din listă', 'Hide from list'],
    ['Ascuns. Îl poți readuce din Setări.', 'Hidden. You can bring it back from Settings.'], ['Mută în ', 'Move to '], ['Mutat în ', 'Moved to '],
    ['Schimbă coperta…', 'Change cover…'], ['Alege o copertă…', 'Choose a cover…'], ['Șterge coperta', 'Remove cover'],
    ['Elimină din launcher', 'Remove from launcher'], ['Eliminat din launcher.', 'Removed from the launcher.'],
    // media
    ['Nu am găsit fișiere', 'No files found'], ['Folderul nu există', "The folder doesn't exist"], ['Folder: ', 'Folder: '], ['În pauză', 'Paused'], ['Se redă acum', 'Playing now'],
    ['Pauză · ', 'Paused · '], ['Se redă · ', 'Playing · '], ['Reia', 'Resume'], ['Continuă', 'Continue'], ['Pauză', 'Pause'], ['Redă această piesă', 'Play this track'], ['Oprește muzica', 'Stop music'],
    ['Nu pot reda această piesă.', "Can't play this track."], ['Schimbă poza', 'Change photo'], ['Oprește slideshow', 'Stop slideshow'], ['Slideshow oprit.', 'Slideshow stopped.'],
    ['Slideshow pornit.', 'Slideshow started.'], ['Redă', 'Play'], ['Derulează 10 s', 'Seek 10 s'], ['Volum ', 'Volume '], ['Închide', 'Close'],
    ['Acest fișier video nu poate fi redat aici.', "This video file can't be played here."], ['Nu pot afișa această imagine.', "Can't show this image."],
    // asistent
    ['Bine ai venit la ', 'Welcome to '], ['Un launcher pentru jocuri și programe, cu meniu în stil consolă, pe care îl poți controla cu controlerul. Hai să-l pregătim în câțiva pași.',
      'A launcher for games and programs, with a console-style menu you can control with a controller. Let\'s set it up in a few steps.'],
    ['Începe', 'Start'], ['Controlerul tău', 'Your controller'], ['Controler găsit. Încearcă D-pad-ul sau stick-ul, apoi apasă ✕ ca să continui.', 'Controller found. Try the D-pad or the stick, then press ✕ to continue.'],
    ['Nu am găsit niciun controler. Pornește DS4Windows, conectează controlerul și apasă orice buton. Poți continua și cu tastatura (Enter).',
      'No controller found. Start DS4Windows, connect the controller and press any button. You can also continue with the keyboard (Enter).'],
    ['Alege cum arată. Le poți schimba oricând din Setări.', 'Choose how it looks. You can change these anytime in Settings.'],
    ['Jocuri și programe', 'Games and programs'], ['Vrei ca launcherul să se deschidă singur când pornești calculatorul?', 'Do you want the launcher to open by itself when you start the computer?'],
    ['Pornire cu Windows', 'Start with Windows'], ['Totul e gata', "You're all set"],
    ['Navighezi cu D-pad sau stick, ✕ selectează, ○ înapoi, △ opțiuni. Asistentul poate fi reluat oricând din Setări.', 'Navigate with the D-pad or stick: ✕ selects, ○ goes back, △ opens options. You can repeat this assistant anytime from Settings.'],
    ['Începe să folosești ', 'Start using '], ['Caut jocuri și programe… Poate dura câteva secunde.', 'Searching for games and programs… This may take a few seconds.'],
    ['Am găsit ', 'Found '], [' jocuri și ', ' games and '], [' programe. ', ' programs. '],
    ['Pozele, muzica și filmele se iau automat din folderele Windows. Ce lipsește poți adăuga din Setări.', 'Photos, music and movies are taken automatically from the Windows folders. You can add what is missing from Settings.'],
    ['Gata! Tot ce ai ales se poate schimba din Setări.', 'Done! Everything you chose can be changed in Settings.'], ['Gata. ', 'Done. '],
    // controler
    ['Controler conectat', 'Controller connected'], ['Controler neconectat', 'Controller disconnected'], ['Eroare la pornire: ', 'Startup error: '],
    // lansare
    ['Elementul nu mai există. Rescanează lista din Setări.', 'The item no longer exists. Rescan the list from Settings.'],
    ['Acțiune necunoscută', 'Unknown action'],
    ['Fișierul nu a fost găsit. Poate a fost mutat sau dezinstalat. Rescanează lista din Setări.', 'The file was not found. It may have been moved or uninstalled. Rescan the list from Settings.'],
    ['Programul cere drepturi de administrator. Pornește-l o dată manual din Windows, ca administrator.', 'The program needs administrator rights. Start it once manually from Windows, as administrator.'],
    ['Windows a refuzat accesul la acest program. Încearcă să-l pornești manual o dată.', 'Windows refused access to this program. Try starting it manually once.'],
    ['Nu am putut deschide Steam. Verifică dacă Steam este instalat și pornit.', "Couldn't open Steam. Check that Steam is installed and running."],
    ['Nu am putut deschide Epic Games Launcher. Verifică dacă este instalat.', "Couldn't open Epic Games Launcher. Check that it is installed."],
    ['Nu am putut porni aplicația din Windows. Încearcă să o pornești din meniul Start.', "Couldn't start the Windows app. Try starting it from the Start menu."],
    // ecran de bun venit + butoane statice
    ['Apasă PS sau Enter', 'Press PS or Enter'], ['sau ✕ / Start pe controler', 'or ✕ / Start on the controller'],
    ['✕ Selectează', '✕ Select'], ['○ Înapoi', '○ Back'], ['△ Opțiuni', '△ Options'], ['△ Sari peste', '△ Skip'], ['Select Meniu rapid', 'Select Quick menu'], ['Start Căutare', 'Start Search'],
    ['↑ secțiuni · ↓ conținut · ← → mută · L1/R1 secțiune', '↑ sections · ↓ content · ← → move · L1/R1 section'],
    ['← → categorii · ↑ ↓ elemente · L1/R1 salt', '← → categories · ↑ ↓ items · L1/R1 jump'],
    ['✕ Tastă · □ Șterge · △ Spațiu · L1/R1 Cursor · Start Gata · ○ Renunță · (tastatura fizică merge și ea: Enter / Esc)',
      '✕ Key · □ Delete · △ Space · L1/R1 Cursor · Start Done · ○ Cancel · (the physical keyboard works too: Enter / Esc)'],
    ['◀ ▶', '◀ ▶'], ['Schimbă poza', 'Change photo'], ['Selectează', 'Select'], ['Înapoi', 'Back'], ['Opțiuni', 'Options'],
    [' (se încarcă)', ' (charging)'],
    // Linux
    ['Aplicație', 'App'],
    ['Alege un program, AppImage sau fișier .desktop', 'Choose a program, AppImage or .desktop file'], ['Toate fișierele', 'All files'],
    ['Programe (AppImage, .sh, .desktop)', 'Programs (AppImage, .sh, .desktop)'], ['Repornire Linux', 'Restart Linux'], ['Oprire Linux', 'Shut down Linux'],
    ['Pornește odată cu calculatorul: ', 'Start with the computer: '], ['Pornește odată cu calculatorul', 'Start with the computer'],
    ['Mod desktop, repaus, oprire, ieșire, pornire automată', 'Desktop mode, sleep, shut down, exit, autostart'], ['Pornire automată', 'Autostart'],
    ['Launcher în stil consolă pentru Linux', 'Console-style launcher for Linux'],
    ['DashDeck este un launcher pentru Linux, făcut ca să navighezi ușor cu controlerul. E gândit pentru un laptop sau PC folosit ca TV box sau consolă: jocurile, aplicațiile, pozele, muzica și videoclipurile sunt într-un meniu simplu, ca pe un televizor.', 'DashDeck is a launcher for Linux, built to be easy to navigate with a controller. It is made for a laptop or PC used as a TV box or console: games, apps, photos, music and videos live in one simple menu, like on a TV.'],
    ['WiFi-ul este oprit. Pornește-l din pictograma de rețea din bara sistemului, apoi caută din nou.', 'WiFi is off. Turn it on from the network icon in the system panel, then search again.'],
    ['Launcherul va porni odată cu calculatorul.', 'The launcher will start with the computer.'],
    ['Pe acest PC cheia se păstrează criptat, în portofelul de parole al sistemului (dacă există).', 'On this PC the key is stored encrypted, in the system password keyring (if there is one).'],
    ['folderul standard', 'the standard folder'], ['Folderul standard al sistemului (Imagini, Muzică, Video).', 'The standard system folder (Pictures, Music, Videos).'], [': folderul standard.', ': the standard folder.'], ['Folderul standard', 'Standard folder'],
    ['Nu am găsit niciun controler. Conectează-l prin Bluetooth sau USB și apasă orice buton. Poți continua și cu tastatura (Enter).', 'No controller found. Connect it via Bluetooth or USB and press any button. You can also continue with the keyboard (Enter).'],
    ['Pozele, muzica și filmele se iau automat din folderele Imagini, Muzică și Video. Ce lipsește poți adăuga din Setări.', 'Photos, music and movies are taken automatically from the Pictures, Music and Videos folders. Anything missing can be added in Settings.'],
    ['Fișierul nu are drept de execuție. Clic dreapta pe el → Proprietăți → Permisiuni → „Permite executarea”.', 'The file is not executable. Right-click it → Properties → Permissions → “Allow executing”.'],
    ['Nu am putut deschide Steam. Verifică dacă Steam este instalat.', 'Could not open Steam. Check that Steam is installed.'],
    ['Nu am putut porni aplicația', 'Could not start the app'],
    ['Fișierul nu are drept de execuție.', 'The file is not executable.'],
    ['Alege jocul sau programul', 'Choose the game or program'], ['Programe (.exe, .lnk)', 'Programs (.exe, .lnk)'],
    ['Alege o imagine de fundal', 'Choose a wallpaper'], ['Imagini (JPG, PNG)', 'Images (JPG, PNG)'], ['Alege coperta', 'Choose the cover'],
    ['Imagini (JPG, PNG, WebP)', 'Images (JPG, PNG, WebP)'], ['Alege folderul', 'Choose the folder'],
    ['Pagina trebuie pornită prin aplicația Electron (npm start).', 'The page must be started through the Electron app (npm start).'],
    // titluri / attribute
    ['Rețea', 'Network'], ['Limbă', 'Language']
  ];

  const WHOLE = new Map();
  const FRAGS = [];
  for (const [ro, en] of PAIRS) {
    if (!WHOLE.has(ro)) WHOLE.set(ro, en);
    if (ro !== ro.trim() || ro.length >= 8 || /[ .:·]/.test(ro)) FRAGS.push([ro, en]);
  }
  // fragmente unice, cele mai lungi primele (la aceeasi pozitie castiga expresia cea mai lunga)
  const seen = new Set();
  const FRAG_LIST = FRAGS.filter(p => !seen.has(p[0]) && seen.add(p[0])).sort((a, b) => b[0].length - a[0].length);
  const FRAG_MAP = new Map(FRAG_LIST);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const FRAG_RE = new RegExp(FRAG_LIST.map(p => esc(p[0])).join('|'), 'g');

  const cache = new Map();
  function translate(text, lang) {
    if (lang !== 'en' || typeof text !== 'string' || !text) return text;
    if (WHOLE.has(text)) return WHOLE.get(text);
    if (cache.has(text)) return cache.get(text);
    let out = text.replace(FRAG_RE, m => FRAG_MAP.get(m));
    // texte lipite cu „ · ”: fiecare bucata ramasa se traduce separat (cuvinte scurte)
    if (out.indexOf(' · ') >= 0) out = out.split(' · ').map(part => (WHOLE.has(part) ? WHOLE.get(part) : part)).join(' · ');
    if (cache.size > 3000) cache.clear();
    cache.set(text, out);
    return out;
  }

  const locale = lang => (lang === 'en' ? 'en-GB' : 'ro-RO');
  const api = { translate, locale, LANGS: ['ro', 'en'], PAIRS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I18n = api;
})(typeof window !== 'undefined' ? window : this);
