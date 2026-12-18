# DashDeck

DashDeck este un launcher pentru jocuri și programe, în stil meniu de consolă (categorii pe orizontală, elemente pe verticală), cu navigare completă din controler (DS4 sau DS3 prin DS4Windows), imagine de fundal proprie și culori care se adaptează la imagine, ca la Material You.

## Cum îl pornești (Windows)

Cel mai simplu: instalează Node.js (pasul 1), dezarhivează folderul, apoi dă dublu click pe `Porneste-DashDeck.bat`. La prima pornire descarcă singur componentele (câteva minute). `Porneste-DashDeck-DEMO.bat` pornește cu jocuri inventate, ca să vezi cum arată.

Dacă preferi linia de comandă, pașii sunt:

1. Instalează Node.js (versiunea LTS) de pe https://nodejs.org și repornește calculatorul dacă îți cere.
2. Dezarhivează folderul `xmb-launcher` undeva (de exemplu `C:\xmb-launcher`).
3. Deschide folderul în Explorer, scrie `cmd` în bara de adrese de sus și apasă Enter. Se deschide o fereastră neagră în folderul corect.
4. Scrie `npm install` și apasă Enter. Durează câteva minute (descarcă Electron).
5. Scrie `npm start` și apasă Enter. Launcherul pornește pe tot ecranul.

Vrei doar să vezi cum arată, cu jocuri inventate? Rulează `npm run demo`.

Ca să-l închizi: Setări → Ieșire din launcher, sau Alt+F4. F11 comută între ecran complet și fereastră.

## Controler (DS4 / DS3)

Pornește DS4Windows și conectează controlerul înainte de launcher. DS4Windows îl prezintă ca Xbox 360, iar launcherul îl recunoaște direct.

| Buton | Acțiune |
|---|---|
| D-pad sau stick stânga | Navigare (ține apăsat pentru repetare) |
| ✕ | Selectează / pornește |
| ○ | Înapoi la primul element din listă |
| △ | Opțiuni (pornește, ascunde, mută în altă categorie) |
| L1 / R1 | Salt de 5 elemente |

Tastatură: săgeți, Enter, Esc, F2 (opțiuni), PageUp/PageDown, plus orice literă ca să sari la primul element care începe cu ea. Mouse: click și rotiță.

Dacă controlerul nu răspunde: fereastra launcherului trebuie să fie cea activă (Chromium citește controlerele doar de la fereastra în prim-plan). Dacă Steam rulează, el poate prelua controlerul pentru propria configurare; închide Steam sau dezactivează Steam Input pentru controler în setările Steam.

## Ce face

- Scanează automat Steam (toate bibliotecile, cu copertele jocurilor), Epic Games, programele din meniul Start și aplicațiile din Microsoft Store. Le împarte în Jocuri, Programe, Media, Internet și Launchere după nume.
- Scanarea rulează în fundal la fiecare pornire. Lista salvată se vede imediat.
- Din △ poți ascunde un element sau îl poți muta în altă categorie. Setări → „Arată elementele ascunse" le readuce.
- Detectează dacă ești pe laptop. Dacă da, arată bateria și reduce animația valurilor cât timp nu e la încărcat.
- Setări → Imagine de fundal: alegi un JPG sau PNG. Culorile interfeței se calculează din imaginea aleasă. Fără imagine, culoarea se schimbă în funcție de luna din an.
- Aspect închis sau deschis.
- Setări → Adaugă joc sau program: alegi un `.exe` (sau o scurtătură `.lnk`) de pe calculator și apare la Jocuri. Din △ îl poți muta în altă categorie sau elimina.
- Setări → Mod desktop: minimizează launcherul în bara de activități. Îl redeschizi din bară (click pe pictogramă).
- **Recente**: ultimele elemente pornite din launcher (apare după prima pornire).
- **Poze, Muzică, Video**: se deschid direct în launcher, din folderele Poze, Muzică și Video ale Windows (inclusiv subfoldere).
  - Poze: ✕ deschide pe tot ecranul, ◀ ▶ schimbă poza, ○ închide.
  - Muzică: ✕ pornește piesa și muzica continuă cât navighezi prin launcher; bara „Se redă" apare sus. △ (sau F2) pe o piesă: pauză, următoarea, anterioara, oprire.
  - Video: ✕ pauză, ◀ ▶ derulează 10 secunde, L1/R1 un minut, ▲ ▼ volum, ○ închide. Muzica se pune pe pauză cât rulează filmul și reîncepe după.
- Setări → Pornește odată cu Windows: launcherul se deschide singur la pornirea calculatorului.
- **Prima pornire:** un asistent cu 6 pași (controler, aspect și fundal, scanare, pornire cu Windows). Se arată o singură dată; îl reiei din Setări → Asistent de configurare. △ sare peste.
- **Bara de sus:** iconițe pentru controler (tăiat când nu e conectat), baterie cu nivel și fulger la încărcat (roșie sub 20%), plus data și ora.
- **Browser (Internet → Browser):** fereastră separată, cu pagină de start. Stick stânga = cursor, ✕/A = click, stick dreapta sau ▲▼ = derulare, ○/B sau L1 = înapoi, R1 = înainte, □/X = tastatură pe ecran, △/Y = bara de adresă, L2/R2 = mărire/micșorare, Start = pagina de start, Select = închide (și revii în launcher). Fără DRM: Netflix și similare nu merg.
- **Controale clare:** în Poze și Video apare o bară cu butoanele disponibile și, la video, progresul. Dispar după 3 secunde (rămân pe pauză). În Poze, △ pornește slideshow-ul.

### Numele proiectului
Numele „DashDeck” apare în `APP_NAME` (începutul lui `src/renderer/app.js`, textul din asistent și din ecranul de bun venit), în `<title>` din `src/renderer/index.html` și în `package.json`. Folderul de date a rămas `%APPDATA%\xmb-launcher`, ca să nu se piardă setările.
- Setări → Oprire și repornire: Repaus, Repornește, Oprește. Meniul pornește pe „Anulează", ca să nu apeși din greșeală.

Setările și lista salvată sunt în `%APPDATA%\xmb-launcher`.

## Limitări cunoscute

- Poze, muzică și video citesc doar folderele standard din Windows. Formate: poze JPG, PNG, GIF, WebP, BMP; muzică MP3, FLAC, OGG, WAV, M4A, AAC; video MP4, WebM, MKV, MOV. Unele fișiere MKV sau cu codecuri rare s-ar putea să nu ruleze; atunci launcherul afișează un mesaj.
- Pornirea odată cu Windows depinde de folderul în care e launcherul. Dacă îl muți, oprește și repornește opțiunea din Setări.

- GOG, EA App și Ubisoft Connect nu au scanare proprie. Jocurile lor apar doar dacă au scurtătură în meniul Start (atunci apar la Programe și le poți muta la Jocuri din △).
- Nivelul bateriei controlerului nu se poate afișa: Gamepad API nu îl oferă.
- La pornirea unui joc, launcherul se minimizează (când e pe tot ecranul). Te întorci la el cu Alt+Tab.
- Imaginile de fundal acceptate sunt JPG și PNG.
- Categorisirea se face după liste de nume cunoscute (în `src/lib/categorize.js`). Un program necunoscut ajunge la Programe.

## Pentru dezvoltatori

- `npm test` rulează testele pentru scanner, parsere, paletă și setări (fără Electron).
- `npm run dist` construiește un `.exe` portabil în `dist/` (necesită electron-builder, instalat de `npm install`).
- `npm start -- --dev` permite Ctrl+Shift+I pentru unelte de depanare; `--laptop` simulează un laptop.

Structura: `main.js` (fereastra, scanarea, pornirea programelor), `preload.js` (legătura sigură cu interfața), `src/scanner.js`, `src/lib/*` (logică testabilă), `src/renderer/*` (interfața).

## Construirea fisierului .exe (versiunea 1.0.0)

1. Instaleaza Node.js (daca nu e deja instalat).
2. Dubla-click pe `Construieste-DashDeck-exe.bat` (instaleaza pachetele la prima rulare, apoi construieste).
3. Rezultatul este in folderul `dist`: `DashDeck-1.0.0-portabil.exe`. E un singur fisier, fara instalare; il poti muta oriunde.

Note:
- Windows SmartScreen poate avertiza la prima pornire („Windows a protejat PC-ul”), fiindca fisierul nu e semnat digital. Apesi „Mai multe informatii” → „Rulează oricum”.
- Setarile raman in `%APPDATA%\xmb-launcher`, deci nu se pierd intre versiuni.
- „Pornește odată cu Windows” indica spre exe-ul portabil; daca il muti, opreste si reporneste optiunea din Setari.
