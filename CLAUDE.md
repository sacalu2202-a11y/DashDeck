# DashDeck — context pentru Claude Code

Citește tot fișierul înainte să începi. Utilizatorul scrie în română și **nu e programator**: îi explici simplu, în română,
ce ai făcut și ce are de făcut el (comenzi exacte, copiabile). Vrea rezultate funcționale pe care să le testeze, nu teorie.
Pe Windows se pricepe bine; pe Linux și în terminal are puțină experiență.

## Ce este proiectul

DashDeck = launcher în stil meniu de consolă (XMB), controlat din controler. Trei platforme, o singură interfață.

```
windows/            Electron (Windows). SURSA interfeței: windows/src/renderer (index.html, app.js, style.css)
  main.js           procesul principal: scanare aplicații, pornire, WiFi, volum, overlay, browser integrat, IPC
  preload.js        puntea window.xmb (API-ul pe care îl vede interfața)
  preload-browser.js, src/browser/   browserul integrat (WebContentsView + bară transparentă)
  src/scanner.js    scanare Steam / Epic / Start / Store (Windows)
  src/lib/          module pure, testate (settings, library, categorize, palette, steamlib, vdf, system, media, i18n...)
  test/run-tests.js teste: `cd windows && npm test` (54 de teste, trebuie să treacă mereu)
  android/          puntea JS pentru Android (android-shim.js), browserul Android (browser/), make-assets.py
android/            proiect Android Studio (Kotlin + WebView). assets/ui este GENERAT — nu îl edita de mână
```

Interfața vorbește cu exteriorul doar prin `window.xmb` (vezi `windows/preload.js`). Pe Windows îl implementează
`main.js`; pe Android, `windows/android/android-shim.js` + `Bridge.kt`. **O platformă nouă = o implementare nouă a lui `window.xmb`.**

După orice schimbare în `windows/src/renderer` sau `windows/src/lib` (modulele folosite și pe Android):
`python3 windows/android/make-assets.py` regenerează `android/app/src/main/assets/ui`.

## Reguli de cod (importante)

- Textele din interfață sunt în română în `app.js`. **Fiecare text nou are nevoie de pereche engleză** în `windows/src/lib/i18n.js`
  (lista `PAIRS`; potrivirea e pe fragmente, cele lungi au prioritate). `npm test` pică dacă rămân diacritice netraduse.
  Atenție: același cuvânt românesc trebuie să aibă același sens în engleză peste tot (ex. „Continuă" = Continue, „Reia" = Resume).
- Comentariile și mesajele pentru utilizator în română.
- Cod specific platformei se pune în spatele `process.platform`; Windows trebuie să rămână neschimbat și testele verzi.
- Setări noi: `windows/src/lib/settings.js` (`DEFAULTS` + `sanitize`) și un test în `run-tests.js`.
- Nu schimba CSP-ul din `index.html` fără motiv (`default-src 'none'`).
- Modificările mari se fac în pași mici, cu test după fiecare. Nu rescrie în alt limbaj: s-a decis să rămână Electron.
- Nu adăuga DRM, efecte 3D sau vibrații (decizii deja luate).

## Misiunea: versiunea de Linux

Țintă: **laptop Asus X415EA cu Linux Mint (Cinnamon, X11), folosit ca TV box**, controler DS3 prin Bluetooth
(funcționează deja cu driverul `hid-sony`), în curând și tastatură air-mouse. Pe același laptop rulează și Waydroid
(Android TV), dar vrem o variantă nativă, mai rapidă și mai ușoară.

Abordare recomandată: același Electron, cu cod nou pentru Linux în `windows/main.js` (sau mutat într-un modul
`linux`/`platform` — decide după ce citești codul; un folder `linux/` la rădăcină poate conține scripturile de instalare/pornire).
Acum `main.js` are `DEMO = ... || process.platform !== 'win32'`: pe Linux pornește în mod demo (aplicații inventate). Trebuie
înlocuit cu implementări reale. Ce e legat de Windows și are nevoie de echivalent Linux:

| Funcție | Windows (acum) | Linux (de făcut) |
|---|---|---|
| Scanare aplicații | Start Menu, Store, Epic, Steam | fișiere `.desktop` (`/usr/share/applications`, `~/.local/share/applications`, Flatpak exports, Snap), Steam (`~/.steam/steam`, `~/.local/share/Steam`, `libraryfolders.vdf` — `steamlib.js` și `vdf.js` se pot reutiliza), opțional Heroic/Lutris |
| Pictograme | din exe / Store | `Icon=` din `.desktop`, căutare în teme (`hicolor`, tema curentă) |
| Pornire | `spawn`/`explorer.exe shell:AppsFolder` | `gio launch`/`gtk-launch`/`Exec=` cu câmpurile `%u %f` curățate |
| Revenire în launcher când se închide aplicația | PowerShell numără procese cu fereastră în folderul jocului (`gameclose.js`) | urmărește procesul/grupul de procese pornit; ferestre cu `xdotool`/`wmctrl` sau `/proc` |
| Volum | taste media prin PowerShell | `wpctl` (PipeWire) sau `pactl` |
| WiFi | `netsh` (`system.js`) | `nmcli` |
| Baterie / laptop | WMI | `/sys/class/power_supply` |
| Oprire / repornire / suspendare | `shutdown.exe` | `systemctl poweroff/reboot/suspend` |
| Pornire automată | registry / Startup | `~/.config/autostart/dashdeck.desktop` |
| Foldere media | foldere Windows | `xdg-user-dir PICTURES/MUSIC/VIDEOS` |
| Overlay în joc, panou PS-buton | script PowerShell XInput | la început se poate omite pe Linux (ascunde setările în `adaptLinux`, ca `adaptAndroid()` din `app.js`) |
| Browser integrat | WebContentsView | funcționează la fel pe Linux |
| Pachet | `electron-builder --win portable` | AppImage sau .deb (`electron-builder --linux`) |

Controlerul: interfața folosește Gamepad API din Chromium, deci DS3/DS4 ar trebui să meargă direct. Verifică maparea butoanelor
(`windows/src/lib/padkind.js`, setarea „Simboluri butoane").

Cum modifici interfața pentru Linux: urmează modelul `adaptAndroid()` din `app.js` (`state.platform === ...` ascunde rândurile
din Setări care nu se aplică). Platforma vine din `getState().platform`.

Ordinea sugerată: 1) pornește fără demo și scanează `.desktop`; 2) pornire aplicații + revenire în launcher; 3) volum, WiFi, baterie,
oprire; 4) kiosk/ecran complet + autostart la pornire; 5) ambalare (AppImage/.deb) și un `Instaleaza-Linux.sh` simplu; 6) teste noi în
`run-tests.js` pentru parserele noi (`.desktop`, `nmcli`, `wpctl`). Testele trebuie să poată rula pe Linux fără Electron.

## Android (pentru referință)

Proiect în `android/`: `MainActivity.kt` (WebView cu interfața), `Bridge.kt` (aplicații, lansare, baterie, rețea, setări de sistem,
poze/muzică/video prin `MediaStoreAccess.kt`), `BrowserActivity.kt` (browser: pagină web + bară DashDeck, cursor pe stick,
controler citit nativ). Detalii și pași de instalare în `android/README.md`. Nu s-a putut compila în mediul în care a fost scris:
orice schimbare Kotlin trebuie atent verificată și testată de utilizator în Android Studio.

## Stare

- Windows 1.0.0: stabil. Limitări cunoscute: WiFi pe rețele noi nu se conectează; overlay-ul poate pâlpâi în jocuri cu ecran complet exclusiv.
- Android 1.0.0: lansare aplicații, teme, browser, poze/muzică/video, asistent de prima pornire — testate de utilizator pe telefon și pe Android TV (Waydroid).
- Linux 1.0.0 (prima variantă): scanare `.desktop` + Steam, pictograme din temă, pornire prin `gio launch`, revenire în launcher
  (ferestre noi cu `wmctrl` / procese din folderul jocului Steam), volum `wpctl`/`playerctl`, WiFi `nmcli`, `systemctl`, autostart,
  AppImage + `linux/Instaleaza-Linux.sh`. Cod: `windows/src/linux.js`, `src/lib/desktopfile.js`, `src/lib/linuxsys.js`, ramurile `IS_LINUX`
  din `main.js`, `adaptLinux()` din `app.js`. Lipsește: panoul peste joc (overlay). De testat de utilizator: DS3 pe Bluetooth, jocuri Steam/Proton,
  conectare WiFi la o rețea nouă.
- Atenție Linux: Electron schimbă `XDG_CURRENT_DESKTOP` și adaugă `GDK_BACKEND`; `cleanEnv()` din `linux.js` le repune înainte de a porni
  aplicații (altfel unele nu pornesc). npm 12 + Node 26 nu dezarhivează Electron la `npm install`: `linux/_comun.sh` o face manual.
