# Razvoj MeteoRadara

Komuniciraj na hrvatskom. Prije izmjena pregledaj aktivnu granu, git status, README.md, ROADMAP.md i docs/SOURCES.md. Sačuvaj tuđe izmjene.

- Aplikacija je React Native s Expom i TypeScriptom. App.tsx upravlja odabirom postaje, dozvolom, temom i navigacijom. Komponente su u src/ui, a izvori i validacija u src/data. Modul src/radar odvojen je od XML-a.
- Podaci su iz DHMZ-a, a interaktivna karta koristi EUMETNET OPERA uz OpenStreetMap. Sačuvaj atribuciju, stvarno vrijeme mjerenja, cjelovitu legendu i naziv postaje. Razlikuj izmjereno, prognozirano, zastarjelo i nepoznato. Praznu vrijednost nikad ne pretvaraj u nulu.
- Pri izmjeni izvora provjeri izvorne datoteke, vremenske zone i uvjete uporabe. Uskladi src/data, scripts/dhmz.cjs, Kotlin u plugins/widgets i testove. Važeća regija prognoze ne određuje područje CAP upozorenja.
- Za prognozu po satima koristi zasebni klijent u src/data/hourly.ts i odgovarajući meteogram. Ne računaj regionalne ekstreme iz nepotpunoga niza sati. Razredi vjetra u tom XML-u nisu brzine. U pregledniku provjeri pomicanje, odabir sata, dnevni grafikon i pauziranje radara. Za widgete zadrži regionalnu dnevnu prognozu bez dodatnog prijenosa meteograma.
- Ne spremaj GPS koordinate. Lokaciju provjeravaj uz dopuštenje samo u prvom planu. Novo postavljanje widgeta bira postaju prema lokaciji, uređivanje čuva spremljeni naziv. Pozadinsko osvježavanje ne traži lokaciju.
- Kod za kartu je u src/radar/map. Metro i npm run check pokreću scripts/map.cjs. Za promjene tijekom rada Metroa pokreni npm run map. Nemoj uređivati ni slati map.generated.ts. Za stvarne podatke pokreni node --import tsx tests/map-live.ts. Provjeri položaj postaje, geste, navigaciju po vremenu, nedostupne snimke i povratak na GIF. Za widgete provjeri node plugins/widgets/tests/WidgetLayoutsTest.cjs nakon prebuilda.
- Expo prebuild generira android i ios. Trajne Android izmjene napravi kroz plugins/withWidgets.js i plugins/widgets. Nemoj uključiti testne podatke, osobne postavke, potpisne ključeve ili gotove pakete u Git.
- Pokreni npm run check, npm test i npm run web:build. Za izmjene podataka dodaj npm run test:live. Za izmjene Androida izgradi APK pa provjeri pokretanje bez Metro poslužitelja, svih šest widgeta, rad bez veze i dubinske poveznice. Zabilježi što je provjereno na emulatoru, a što na uređaju.
- Ažuriraj dokumentaciju i spremi logičke cjeline u Git commitove. Rad na grani ne spajaj u main bez odobrenja. Bez izričite potvrde ne objavljuj aplikaciju, ne mijenjaj hosting ili produkciju i ne aktiviraj plaćene usluge.
