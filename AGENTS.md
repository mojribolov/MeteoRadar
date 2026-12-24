# Razvoj MeteoRadara

Komuniciraj na hrvatskom. Prije izmjena pregledaj aktivnu granu, git status, README.md, ROADMAP.md i docs/SOURCES.md. Sačuvaj tuđe izmjene.

- Aplikacija je React Native s Expom i TypeScriptom. App.tsx upravlja odabirom postaje, dozvolom, temom i navigacijom. Komponente su u src/ui, a izvori i validacija u src/data. Modul src/radar odvojen je od XML-a.
- Jedini trenutni pružatelj podataka je DHMZ. Sačuvaj atribuciju, stvarno vrijeme mjerenja, cjelovitu legendu i naziv postaje. Razlikuj izmjereno, prognozirano, zastarjelo i nepoznato. Praznu vrijednost nikad ne pretvaraj u nulu.
- Pri izmjeni izvora provjeri izvorne datoteke, vremenske zone i uvjete uporabe. Uskladi src/data, scripts/dhmz.cjs, Kotlin u plugins/widgets i testove. Važeća regija prognoze ne određuje područje CAP upozorenja.
- Za prognozu po satima koristi zasebni klijent u src/data/hourly.ts i odgovarajući meteogram. Ne računaj regionalne ekstreme iz nepotpunoga niza sati. Razredi vjetra u tom XML-u nisu brzine. U pregledniku provjeri pomicanje, odabir sata, dnevni grafikon i pauziranje radara. Za widgete zadrži regionalnu dnevnu prognozu bez dodatnog prijenosa meteograma.
- Ne spremaj GPS koordinate. Koristi samo lokaciju u prvom planu nakon korisnikova odabira. Widgeti samostalno čitaju podatke i ne traže lokaciju.
- Expo prebuild generira android i ios. Trajne Android izmjene napravi kroz plugins/withWidgets.js i plugins/widgets. Nemoj uključiti testne podatke, osobne postavke, potpisne ključeve ili gotove pakete u Git.
- Pokreni npm run check, npm test i npm run web:build. Za izmjene podataka dodaj npm run test:live. Za izmjene Androida izgradi APK pa provjeri pokretanje bez Metro poslužitelja, svih pet widgeta, rad bez veze i dubinske poveznice. Zabilježi što je provjereno na emulatoru, a što na uređaju.
- Ažuriraj dokumentaciju i spremi logičke cjeline u Git commitove. Rad na grani ne spajaj u main bez odobrenja. Bez izričite potvrde ne objavljuj aplikaciju, ne mijenjaj hosting ili produkciju i ne aktiviraj plaćene usluge.
