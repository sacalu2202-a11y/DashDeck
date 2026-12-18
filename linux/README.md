# DashDeck pentru Linux

Aceeași interfață ca pe Windows (Electron), cu funcții native pentru Linux. Testat pe Linux Mint (Cinnamon, X11),
pe laptopul Asus X415EA.

## Instalare (o singură dată)

Deschide un terminal în folderul depozitului și rulează:

```bash
bash linux/Instaleaza-Linux.sh
```

Scriptul face totul singur. Dacă lipsește Node.js, îl descarcă în `~/.local/node`, fără sudo. Apoi descarcă
componentele, rulează testele, construiește `DashDeck.AppImage` în `~/Applications` și îl pune în meniu
(caută „DashDeck”). După o actualizare a codului (`git pull`) rulezi scriptul din nou.

Pornire automată la deschiderea laptopului: DashDeck → Setări → Pornire și ieșire → **Pornește odată cu calculatorul**.

Dezinstalare: `bash linux/Dezinstaleaza-Linux.sh` (setările rămân în `~/.config/xmb-launcher`).

Doar de probă, fără instalare: `bash linux/Porneste-DashDeck.sh` (sau `... --demo` pentru jocuri inventate).

## Ce face pe Linux

| Funcție | Cum |
|---|---|
| Aplicații | din meniul sistemului (fișiere `.desktop`, inclusiv Flatpak și Snap), cu pictogramele temei tale. Panourile de setări și aplicațiile Waydroid sunt sărite |
| Steam | jocurile instalate complet, cu coperți (`~/.local/share/Steam`, `~/.steam`, Flatpak); pornesc prin Steam |
| Revenire în launcher | când închizi aplicația (fereastra ei dispare) sau jocul Steam (procesele din folderul jocului se termină) |
| Joc curent → Închide | închide ferestrele aplicației / oprește procesele jocului |
| Volum | PipeWire (`wpctl`), rezervă PulseAudio (`pactl`); pauză/următoarea prin `playerctl` |
| WiFi | NetworkManager (`nmcli`); parola se trimite prin stdin, nu apare în lista de procese |
| Baterie | detectează laptopul din `/sys`; bateria se afișează ca pe Windows |
| Oprire, repornire, repaus | `systemctl` |
| Pornire automată | `~/.config/autostart/dashdeck.desktop` |
| Poze, muzică, video | folderele Imagini / Muzică / Video ale utilizatorului |
| Adaugă joc sau program | AppImage, script `.sh`, fișier `.desktop` sau orice executabil |

Nu există încă pe Linux: **panoul peste joc** (PS + ✕). Setările lui sunt ascunse.

## Controler

DS3/DS4 merg direct prin Bluetooth (driverul `hid-sony` din kernel), fără DS4Windows. Dacă butoanele par
inversate: Setări → Sistem → Debug → **Test de intrare** arată ce primește launcherul, iar „Simboluri butoane”
schimbă între PlayStation și Xbox.

Dacă Steam rulează, poate prelua controlerul (Steam Input). Atunci dezactivează Steam Input pentru controler
din setările Steam.

## Programe de sistem folosite

`wmctrl`, `playerctl`, `nmcli`, `gio`, `wpctl`. Pe Mint sunt de obicei deja instalate. Dacă lipsește ceva,
scriptul de instalare îți spune comanda exactă (`sudo apt install ...`).

## Pentru dezvoltatori

- Codul pentru Linux: `windows/src/linux.js` (comenzi de sistem) și `windows/src/lib/desktopfile.js`, `windows/src/lib/linuxsys.js`
  (parsere pure, testate). În `windows/main.js`, ramurile `IS_LINUX`.
- `cd windows && npm test` rulează și testele de Linux, fără Electron.
- `npm run dist:linux` construiește AppImage-ul în `windows/dist/`.
