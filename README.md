# MeteoRadar

Android aplikacija za mjerenja DHMZ-a, prognozu, upozorenja i animirani radar. Sučelje radi i u pregledniku. Nema registracije, oglasa ni komercijalnog API-ja.

**Izvor: DHMZ, Državni hidrometeorološki zavod.** MeteoRadar je neovisna aplikacija. Za odluke o sigurnosti provjeri [službena upozorenja](https://meteo.hr/naslovnica-upozorenja-zupanije.php?tab=upozorenja). [Izvori i uvjeti](docs/SOURCES.md) objašnjavaju odakle dolaze vrijednosti, kakva im je vremenska oznaka i kako se označava zastarjelost.

## Na mobitelu

1. Instaliraj testni APK na Android s 64-bitnim ARM procesorom. Ako Android traži dopuštenje, odobri instalaciju samo aplikaciji iz koje otvaraš svoju provjerenu datoteku. Nakon instalacije dopuštenje možeš isključiti.
2. Prvi put otvori aplikaciju uz internetsku vezu. Početni odabir je Zagreb-Maksimir. Pod **Lokacije** pronađi postaju ili odaberi **Koristi moju lokaciju**. Za omiljene dodirni zvjezdicu.
3. Na početnom zaslonu uređaja otvori popis widgeta i potraži **MeteoRadar**. Postavke su zasebne za svaku kopiju. Upute za svih pet veličina i napomene za Xiaomi potraži u [vodiču za widgete](plugins/widgets/README.md).
4. Povuci satnu prognozu ulijevo za sljedeće sate. Dodirni sat za detalje ili dan za službeni opis, ako postoji. Za grafikon, Sunce i Mjesec, obližnje postaje i ostala mjerenja pomakni stranicu prema dolje. Dodir na **Vrijeme** na otvorenom početnom zaslonu vraća te na vrh.
5. Bijela tipka **Radar oborina** otvara animaciju DHMZ-a. Odaberi **Pauza** za zaustavljanje, **Pokreni** za nastavak i **Povećaj** za cijeli zaslon. Uvećanu snimku pomiči prstom. Tipke + i − mijenjaju mjerilo, a dodir postotka vraća izvorni prikaz. U preglednicima bez ImageDecodera GIF se prikazuje bez pauze.
6. Ikona dijeljenja priprema tekst s izmjerenim vrijednostima odabrane postaje i vremenom mjerenja. Izbor primatelja i slanje prepušteni su korisniku. U pregledniku bez sustavnog dijeljenja tekst se može kopirati.

Instalirani testni APK sadrži aplikacijski kod i ne traži pokrenut Metro, računalo ili korisnički račun. To je testna verzija s razvojnim potpisom. Nemoj je slati u trgovinu. Za zamjenu ranije verzije s drugim potpisom Android može zahtijevati deinstalaciju koja briše lokalne postavke i widgete.

## Razvoj u oblaku

Otvori granu `feature/meteoradar-android` u povezanom razvojnom okruženju. Isti se postupak može pokrenuti iz preglednika na mobitelu dok je Mac ugašen. Trajna kopija koda je Git repozitorij. Ne oslanjaj se na sadržaj privremene radne mape.

Za web i provjere preporuka je Node.js 22 LTS ili 24, npm i Git. Koristi se Expo SDK 54, React Native 0.81.5, React 19.1 i TypeScript. Nisu potrebne tajne ni datoteka .env.

```bash
git clone --branch feature/meteoradar-android https://github.com/mojribolov/MeteoRadar.git
cd MeteoRadar
npm ci
npm run check
npm test
npm run web
```

Otvori adresu koju ispiše Expo. Za pristup s mobitela koristi privatni pregled porta razvojnog okruženja ako je dostupan. Web GPS traži siguran kontekst, u pravilu HTTPS ili localhost, i dopuštenje preglednika. Ne izlaži razvojni poslužitelj javno.

Za provjeru optimizirane verzije bez Metro poslužitelja pokreni sljedeće naredbe.

```bash
npm run web:build
npm run preview
```

Otvori [lokalni pregled](http://127.0.0.1:4173). Oba web načina prosljeđuju samo odobrene DHMZ adrese preko lokalne rute `/dhmz/`. Time se rješava ograničenje pristupa podacima s druge domene u pregledniku. Sam sadržaj mape `dist` bez te rute nema žive podatke. Nema instalacije na MyDataKnoxu.

Za prenosivu arhivsku verziju nakon web izgradnje pokreni `npm run archive`. Datoteka `build/MeteoRadar.html` sadrži postojeći web paket i kopiju stvarnih odgovora u trenutku izvoza. Prikazuje datum arhive. Zastarijevanje i istek upozorenja ostaju uključeni, pa se s vremenom može prikazivati manje dana. Arhiva ne dohvaća novija mjerenja. Za prikaz komprimiranih meteograma potreban je preglednik s podrškom za DecompressionStream.

## Android izgradnja

Potreban je JDK 17, Android SDK s platformom 36, Build Tools 35 i 36, NDK 27.1.12297006 te CMake 3.22.1. Postavi JAVA_HOME i ANDROID_HOME prema instalaciji. Prije izgradnje instaliraj sve pakete s `npm ci`, uključujući razvojne ovisnosti.

| Naredba | Rezultat |
| --- | --- |
| `npm run android` | Razvojna instalacija na priključeni uređaj ili emulator |
| `npm run apk` | Samostalni Android APK za arm64-v8a |
| `ABIS=arm64-v8a,x86_64 npm run apk` | Isti APK za mobitel i x86_64 emulator |
| `npm run aab` | Testni bundle, bez produkcijskog potpisa |
| `npm run ios` | Lokalna iOS izgradnja na macOS-u s Xcodeom, još neprovjerena |

APK nastaje u `android/app/build/outputs/apk/release/app-release.apk`, a AAB u `android/app/build/outputs/bundle/release/app-release.aab`. Expo prebuild izrađuje direktorij Androida i uključuje Kotlin widgete pomoću lokalnog dodatka. Izvorne izmjene radi u `plugins/widgets`. Za provjeru widgeta instaliraj izgrađeni APK. Expo Go i preglednik ne registriraju widgete na početnom zaslonu Androida.

Alati za pripremu paketa koriste testni potpis iz generiranog projekta. Prije bilo kakve distribucije treba postaviti zaseban produkcijski ključ izvan repozitorija, provjeriti aktualne zahtjeve trgovine i potvrditi prava korištenja snimki za predviđeni način distribucije.

## Provjera i ograničenja

- `npm test` radi bez mreže. `npm run test:live` izravno provjerava 11 XML adresa i animirani GIF. `npm run check` provjerava TypeScript.
- Uz pokrenuti lokalni pregled, instaliraj Playwright za razvoj pomoću `npm install --no-save playwright`, zatim `npx playwright install chromium` i `node scripts/check-web.cjs`. Postojeći Chromium možeš odabrati varijablom CHROMIUM. Provjera koristi simuliranu GPS lokaciju i stvarne DHMZ odgovore. Očekuje prognozu za sutra i aktivne postaje Pula-aerodrom i Zagreb-Maksimir.
- GPS ne šalje koordinate poslužitelju. Traži najbližu hrvatsku postaju do 100 km dok je aplikacija otvorena. Sprema se naziv postaje. Ručni odabir isključuje GPS. Neki gradovi nemaju zasebnu postaju.
- Temperatura na vrhu je mjerenje. Satna traka prikazuje do 48 sljedećih punih sati iz prognoze modela za mjesto koje ima odgovarajući meteogram. Dodir sata otkriva i vrijeme izrade. Raspon za dan pripada prognozi za naznačeno područje. Prognoze od trećeg do petog dana obuhvaćaju kopno ili Jadran. Popis upozorenja odnosi se na Hrvatsku. Radar prikazuje snimljene oborine nad Hrvatskom i okolicom.
- Prognoza po satima dostupna je samo za postaje povezane s meteogramom. Izlazak i zalazak Sunca i Mjeseca izračunavaju se na uređaju prema datumu i koordinatama postaje. Obližnja mjerenja obuhvaćaju do četiri druge postaje unutar 100 km od odabrane.
- Jezik aplikacije može biti hrvatski ili engleski. Izvorni opis prognoze ostaje na hrvatskom. Europski XML nema GPS koordinate. Ostali izvori daju samo djelomičnu pokrivenost i ponegdje nemaju mjerenja.
- Spremljena mjerenja rade bez mreže nakon prvog uspješnog dohvata. Aplikacija i widgeti imaju odvojene predmemorije. Android može ukloniti spremljene radarske datoteke. Preglednik čuva radarsku sliku samo dok je stranica otvorena.
- [Plan razvoja](ROADMAP.md) uključuje OPERA i MapLibre, [povijest izmjena](CHANGELOG.md) bilježi izvedene korake, a [upute za razvoj](AGENTS.md) služe za nastavak rada.
