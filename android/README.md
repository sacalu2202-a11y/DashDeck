# DashDeck TV (Android) – versiunea 1.0

Launcher Android cu aceeași interfață ca DashDeck (teme V3/V4/V5/Material/Glass, animații, controler).
Pornește aplicațiile instalate, ca pe o consolă. Are browser integrat (cursor pe stick, tastatură pe ecran),
poze, muzică și video din dispozitiv, asistent de prima pornire și funcționează ca ecran principal.
Steam nu e în versiunea de Android.

## Cum îl pornești (Android Studio)
1. Android Studio → **Open** → alege folderul `android` din depozit (cel cu `settings.gradle.kts`).
2. Așteaptă „Gradle sync" (prima dată descarcă ce îi trebuie; poate dura câteva minute).
   Dacă apare „Android Gradle Plugin Upgrade Assistant" sau „Update", apasă **Update / Upgrade** și lasă-l să facă singur.
3. Conectează telefonul cu cablu (Depanare USB pornită) și apasă **Run ▶**.
4. APK pentru alte dispozitive: **Build → Build Bundle(s)/APK(s) → Build APK(s)**. Fișierul apare în
   `app/build/outputs/apk/debug/app-debug.apk` și se instalează direct (e semnat cu cheia de test).
   Versiunea „release" (mai mică): meniul **Build → Select Build Variant** → `release`, apoi același pas;
   fișierul e în `app/build/outputs/apk/release/app-release.apk`.

## Ca ecran principal (launcher)
Setări Android → Aplicații → Aplicații implicite → **Aplicația Home** → DashDeck
(sau, când apeși Home, alege DashDeck → „Întotdeauna").

## Pe Waydroid (Android TV)
`adb connect <ip-ul-waydroid>` (vezi `waydroid status`), apoi `adb install app-debug.apk`.
Pe Waydroid launcherul se alege din setările imaginii Android TV.

## Controale
Aceleași ca în DashDeck: D-pad/stick = navigare, ✕/A = alege, ○/B = înapoi, △/Y = opțiuni,
L1/R1 = salt de categorie. Butonul Back din Android = ○. Home = înapoi la început.

## Dacă ceva nu merge
Copiază-mi textul erorilor din fereastra **Build** (jos) sau din **Logcat** și îl rezolv.
