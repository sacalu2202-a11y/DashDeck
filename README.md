# DashDeck

Launcher pentru jocuri și programe, în stil meniu de consolă (categorii pe orizontală, elemente pe verticală),
controlat din controler. Ideea: transformi un calculator, un telefon sau un TV box într-o consolă, fără mouse și tastatură.

De ce există: un experiment de a vedea cât de departe se poate ajunge construind o aplicație întreagă cu Claude.

## Ce conține depozitul

| Folder | Ce este | Stare |
|---|---|---|
| [`windows/`](windows) | DashDeck pentru Windows (Electron). Interfața, browserul integrat, teste. | Versiunea 1.0.0, funcționează |
| [`android/`](android) | DashDeck TV pentru Android și Android TV (WebView + Kotlin). Aceeași interfață. | Versiunea 1.0.0, funcționează pe telefon și pe Android TV (Waydroid) |
| [`linux/`](linux) | Scripturile de instalare pentru Linux (Linux Mint). Codul e în `windows/` (același Electron). | Versiunea 1.0.0, prima variantă |
| [`docs/`](docs) | Note de proiect | |

Interfața (HTML/CSS/JS) e **aceeași** peste tot: trăiește în `windows/src/renderer`, iar versiunea de Android o copiază
cu `python3 windows/android/make-assets.py`.

## Funcții

- Teme (V3, V4, V5, Material, Glass), scalare a interfeței și margine de siguranță pentru TV, animații, ecran de bun venit.
- Navigare completă din controler (DS4/DS3, Xbox, 8BitDo), tastatură și mouse.
- Browser integrat, cu cursor pe stick și tastatură pe ecran (fără DRM).
- Poze, muzică și video în launcher.
- Windows: scanează Steam, Epic, Start și Microsoft Store; panou rapid, overlay în joc, revenire în launcher după ce închizi jocul.
- Linux: aplicațiile din meniu (.desktop, Flatpak, Snap) și Steam, revenire în launcher, volum, WiFi, oprire, pornire automată.
- Android: pornește aplicațiile instalate, funcționează ca ecran principal (launcher), asistent de prima pornire cu permisiuni.

## Cum pornești

- **Windows:** vezi [`windows/README.md`](windows/README.md) (dublu click pe `Porneste-DashDeck.bat`; testare cu `npm test` în `windows/`).
- **Android:** vezi [`android/README.md`](android/README.md) (Android Studio → Open → folderul `android`).
- **Linux:** vezi [`linux/README.md`](linux/README.md) (`bash linux/Instaleaza-Linux.sh`, apoi DashDeck din meniu).

## Lucrul cu Claude Code

Fișierul [`CLAUDE.md`](CLAUDE.md) conține tot contextul de care are nevoie Claude Code ca să continue proiectul
(arhitectură, reguli, ce trebuie făcut pentru Linux). Deschide un terminal în folderul depozitului și rulează `claude`.
