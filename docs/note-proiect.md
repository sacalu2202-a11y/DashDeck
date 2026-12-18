# DashDeck 1.0.0 – note de proiect

**Ce e:** launcher pentru Windows în stil consolă (Electron), controlat cu controlerul (DS4/DS3 prin DS4Windows, Xbox/8BitDo). Idee: folosești un PC ca pe o consolă, fără mouse și tastatură.

**Funcții principale:** teme V3/V4/V5/Material/Glass, scalare UI + margine TV, panou rapid (Rapid / Notițe / Joc curent), overlay în joc (PS+✕/△, Guide+A/Y, Ctrl+Shift+D), revenire în launcher după închiderea jocului, animații (Complete/Reduse/Oprite), ecran de bun venit tematic, browser integrat cu cursor pe stick și tastatură pe ecran, foto/muzică/video în launcher.

**Decizii:** rămâne pe Electron (nicio problemă de performanță măsurată); fără explorer.exe închis; fără efecte 3D și vibrații; fără DRM în browser.

**Limitări cunoscute:** WiFi pe rețele noi nu se conectează; overlay-ul poate pâlpâi în jocuri cu ecran complet exclusiv; revenirea în launcher folosește folderul aplicației (nu merge pentru jocuri pornite prin lansatoare din alt folder – se poate opri din Setări).

**Idei viitoare:** DashDeck TV (Android TV / Linux cu Waydroid), portare Linux.

**Cum rulezi:** dezarhivezi `DashDeck-1.0.0-cod-sursa.zip`, apoi `Porneste-DashDeck.bat` (sau `Construieste-DashDeck-exe.bat` pentru .exe). Teste: `npm test`.
