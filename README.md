# Rašo Weather

Android aplikacija za mjerenja DHMZ-a, prognozu, upozorenja i interaktivni radar. Sučelje radi i u pregledniku. Nema registracije, oglasa ni komercijalnog API-ja.

**Izvor: DHMZ, Državni hidrometeorološki zavod.** Za interaktivni radar koriste se i EUMETNET OPERA, DWD ICON-EU, Meteosat, EOxCloudless 2025, NASA GIBS i OpenStreetMap. Rašo Weather je neovisna aplikacija. Za odluke o sigurnosti provjeri [službena upozorenja](https://meteo.hr/naslovnica-upozorenja-zupanije.php?tab=upozorenja). [Izvori i uvjeti](docs/SOURCES.md) objašnjavaju odakle dolaze vrijednosti, kakva im je vremenska oznaka i kako se označava zastarjelost.

## Rašo Weather 0.8.0

Aplikacija ima vlastitu ikonu i paket `hr.rasodigital.rasoweather`. Može ostati instalirana pokraj MeteoRadara 0.7.0. Svaka aplikacija ima zasebne postavke, dozvole, omiljene postaje, predmemoriju i widgete. Repozitorij i razvojna grana ostaju isti. Izvor prethodne aplikacije sačuvan je u [verziji 0.7.0](https://github.com/mojribolov/MeteoRadar/tree/39802a12dd10ae5d2ea244d88188590b3a61f92a).

| Prikaz | Kako ga koristiti |
| --- | --- |
| Po satima | Dodirni sat za detalje. Položaj sunca izračunava se za postaju kad su koordinate dostupne. |
| Oborine | Visina stupca prikazuje vjerojatnost po satu od 0 do 100 %. Crtica označava da nema podatka. Količina u mm tijekom posljednja 24 sata dostupna je među podacima postaje ako ju je DHMZ objavio. |
| Vjetar | Oznaka opisuje iz kojeg smjera vjetar dolazi. Strelica pokazuje kamo puše. Brzina na vrhu zaslona je izmjerena vrijednost. |
| Izbornik | Označi postaju zvjezdicom. U bočnom izborniku dodirni omiljenu postaju za brzu promjenu. |
| Radar | Dodirni tipku s vremenom zadnjeg mjerenja za povratak iz prognoze, satelita ili povijesti. Trokut označava termin na vremenskoj traci kad je vidljiv. |
| Android widgeti | Pregled u postavkama widgeta prikazuje označeni primjer izgleda. Promijeni broj dana, temu i prozirnost prije spremanja. |

## Na mobitelu

1. Instaliraj testni APK na Android s 64-bitnim ARM procesorom. Ako Android traži dopuštenje, odobri instalaciju samo aplikaciji iz koje otvaraš svoju provjerenu datoteku. Nakon instalacije dopuštenje možeš isključiti.
2. Prvi put otvori aplikaciju uz internetsku vezu. Početni odabir je Zagreb-Maksimir. Pri prvom otvaranju kartice **Lokacije** na novoj instalaciji možeš dopustiti automatski odabir najbliže postaje. Za ponovnu provjeru odaberi **Koristi moju lokaciju**. Postojeći ručni odabir se čuva. Za omiljene dodirni zvjezdicu.
3. Na početnom zaslonu uređaja otvori popis widgeta i potraži **Rašo Weather**. Postavke su zasebne za svaku kopiju. Na widgetu **Sat i prognoza 4×3** dodirni zupčanik pa odaberi **Trajanje prognoze**. Za usporedni prikaz dodaj ga dvaput i odaberi 4 dana na jednom, 7 na drugom. Isti izbor nude **Prognoza 4×2** i **Pregled 4×4**. Prekidač **Animirane ikone** vrijedi za tu kopiju. Za prikaz na vlastitoj pozadini odaberi 100 % prozirnosti. Upute za svih šest widgeta i napomene za Xiaomi potraži u [vodiču za widgete](plugins/widgets/README.md).
4. Povuci satnu prognozu ulijevo za sljedeće sate. Dodirni sat za detalje. Pod **Prognoza po danima** prikazuje se sedam datuma od danas. Dodirni dan za područje i opis prognoze ili za pojedinačne termine modela. Zvjezdica uz dan i isprekidana linija na grafikonu označavaju raspon dostupnih termina modela. Crtica označava da podatak nedostaje. Za grafikon, Sunce i Mjesec, obližnje postaje i ostala mjerenja pomakni stranicu prema dolje. Dodir na **Vrijeme** na otvorenom početnom zaslonu vraća te na vrh.
5. Tipka **Radar oborina** i kartica **Radar** otvaraju interaktivnu kartu. Pomakni kartu prstom, približi je s dva prsta ili tipkama + i −. Ciljnik vraća prikaz na postaju, a ikona slojeva otvara odabir karte, postavku prozirnosti i legendu. Pod **Podloga karte** odaberi **Satelitska**, **Standardna** ili **Tamna**. Aplikacija pamti odabir. Satelitska podloga prikazuje mozaik iz 2025. Za snimke oblaka koristi zasebnu tipku Meteosat. Strelicama ili povlačenjem klizača odaberi vrijeme. Žuta tipka pokreće i zaustavlja reprodukciju. Pod **Sada** plava traka vodi kroz mjerenja u koracima od 15 ili 30 minuta, a žuta kroz prognozu sljedeća dva puna sata. **−24 h** otvara dostupnu povijest. Odaberi **Danas**, **Sutra** ili drugi dostupan dan za satnu prognozu. Desno biraj vrijeme u gradovima, oborine, temperaturu, vjetar ili zasebne satelitske snimke. Kružna strelica osvježava prikaz. Vrijeme se odnosi na Zagreb.
6. Za izvorni radar Hrvatske odaberi **DHMZ GIF**. Koristi **Pauza** za zaustavljanje, **Pokreni** za nastavak i **Povećaj** za cijeli zaslon. Uvećanu snimku pomiči prstom. Tipke + i − mijenjaju mjerilo, a dodir postotka vraća izvorni prikaz. U preglednicima bez ImageDecodera GIF se prikazuje bez pauze.
7. Ikona dijeljenja priprema tekst s izmjerenim vrijednostima odabrane postaje i vremenom mjerenja. Izbor primatelja i slanje prepušteni su korisniku. U pregledniku bez sustavnog dijeljenja tekst se može kopirati.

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

Otvori [lokalni pregled](http://127.0.0.1:4173). Oba web načina prosljeđuju samo odobrene DHMZ adrese preko lokalne rute `/dhmz/`. Time se rješava ograničenje pristupa podacima s druge domene u pregledniku. Sam sadržaj mape `dist` bez te rute nema žive podatke. Interaktivna karta izravno traži podatke od MeteoGatea, EUMETSAT-a, DWD-a te odabranih pružatelja podloge. Nema instalacije na MyDataKnoxu.

Za prenosivu arhivsku verziju nakon web izgradnje pokreni `npm run archive`. Datoteka `build/RasoWeather.html` sadrži postojeći web paket i kopiju stvarnih odgovora u trenutku izvoza. Prikazuje datum arhive. Zastarijevanje i istek upozorenja ostaju uključeni, pa se s vremenom može prikazivati manje dana. Arhiva ne dohvaća novija mjerenja i prikazuje samo DHMZ GIF u kartici radara. Za prikaz komprimiranih meteograma potreban je preglednik s podrškom za DecompressionStream.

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

Nakon izgradnje na macOS-u ili Linuxu pokreni `node scripts/check-apk.cjs`. Putanju drugog APK-a možeš predati kao prvi argument. Potreban je `unzip` i Android Build Tools 36.0.0 iz Android SDK-a ili mapa s alatima koju određuje varijabla `ANDROID_BUILD_TOOLS`. Pokreni provjeru iz iste verzije projekta koja je korištena za izgradnju. Skripta uspoređuje ugrađenu kartu s kartom iz lokalnog izvornog koda. Provjerava valjanost potpisa, poravnanje, prisutnost paketa JavaScripta i nativnih biblioteka, naziv, identifikator, dozvole i registraciju widgeta. Za provjeru samog izdavača usporedi certifikat s prethodnom provjerenom verzijom iste aplikacije.

Alati za pripremu paketa koriste testni potpis iz generiranog projekta. Prije bilo kakve distribucije treba postaviti zaseban produkcijski ključ izvan repozitorija, provjeriti aktualne zahtjeve trgovine i potvrditi prava korištenja snimki za predviđeni način distribucije.

## Provjera testne verzije 0.8.0

Dana 25. prosinca 2026. prošlo je svih 48 testova, provjera TypeScripta i izvoz za web. Provjere uživo uključuju XML i GIF DHMZ-a, devet termina OPERA-e, 70 termina ICON-EU i osam termina Meteosata. Nakon isteka vremena pri prvom dohvatu Meteosata ponovljena provjera uspjela je. Broj dostupnih termina mijenja se tijekom dana.

Na webu su provjereni ručni odabir Pule, simulirana lokacija kod Zagreba, oba jezika, omiljene postaje, jedinice, satne kartice i sedmodnevna prognoza. Ispitani su i prekid veze, ponovno učitavanje bez mreže, povratak na posljednju snimku te pomicanje i zumiranje s dva prsta. U arhivskom HTML-u bez mreže provjeren je i prijelaz između dvije omiljene postaje nakon ponovnog otvaranja te pauziranje i nastavak GIF-a.

Za Android su provjereni generirani rasporedi i kadrovi animacije svih šest widgeta. Testni APK za ARM64 i x86_64 ima verziju 8, testni potpis v2 i 28 nativnih biblioteka s poravnanjem za stranice od 16 kB. Provjere obuhvaćaju i ugrađenu kartu, aktivnosti, dozvole i registraciju widgeta. Najstarija podržana verzija je Android 7.0 (API 24).

APK je instaliran na emulatoru Androida 9 (x86_64) i otvoren bez poslužitelja Metro. Android je registrirao svih šest widgeta. Poveznica `rasoweather://weather?station=Rijeka` otvorila je Rijeku. Pri prvom pokretanju bez veze s izvorom aplikacija je ponudila ponovni pokušaj i promjenu postaje, bez izmišljenih mjerenja.

U testnom Androidovu pokretaču provjerene su sličice svih šest vrsta widgeta i mogućnost vodoravnog i okomitog rastezanja. Nakon odbijanja dozvole za lokaciju postaje su odabrane ručno. Dvije kopije widgeta **Sat i prognoza 4×3** istodobno su prikazivale Bednju s četiri dana i Bjelovar sa sedam dana. Sat se ažurirao, a vrijednosti bez podataka bile su označene crticama i porukom „Nedostupno”. Dodir widgeta za Bjelovar pokrenuo je poveznicu `rasoweather://weather?station=Bjelovar`. Naziv dana uz datum prati jezik Androida, a tekst prognoze prati odabrani jezik widgeta.

Emulator nije imao pristup izvorima pa je dohvat stvarnih podataka provjeren u pregledniku i zasebnim testovima. Na fizičkom uređaju s HyperOS-om preostaju [provjere za Xiaomi](ROADMAP.md).

## Provjera testne verzije 0.7.0

Za prikaz **EOX 2025** otvori **Radar → Slojevi → Satelitska**. Nakon nadogradnje aplikacija pamti i prethodno odabranu standardnu ili tamnu kartu. Javni servis EOX za ovo godište dopušta nekomercijalno testiranje prije objave. Prije komercijalne uporabe treba promijeniti izvor ili pribaviti odgovarajuću licencu.

Prošlo je svih 48 testova, provjera TypeScripta i izvoz za web. U Chromiumu su provjereni stvarni izvori, dodiri, animacija, prekid i povratak veze te mjerila za Pulu, Istru i Hrvatsku. APK za ARM64 i x86_64 ima verziju 7, šest registriranih widgeta i isti testni certifikat kao 0.6.0. Provjereni su potpis, poravnanje i sadržaj ugrađene karte. Instalacija ove verzije na fizičkom uređaju i emulatoru još nije provjerena.

### Zasebna priprema za Copernicus 2026

[Izrez Pule iz jednog prolaza](tools/copernicus/SCENE.md) od 14. kolovoza dostupan je bez prijave. Izrađene su i provjerene 72 pločice. [Alat za tromjesečni mozaik](tools/copernicus/README.md) provjerava javni katalog i prihvaća ovlašteno preuzete datoteke. Podaci iz 2026. nisu u APK-u. Lokalni pregled koristi odvojenu konfiguraciju i ne mijenja podlogu aplikacije.

## Provjera testne verzije 0.6.0

Prošlo je 45 testova, provjera TypeScripta i izvoz za web. Provjereni su i izvori DHMZ, OPERA, ICON-EU i Meteosat. U Chromiumu su uspoređene pločice Pule, Istre i Hrvatske na različitim razinama povećanja. Promjenom podloge zadržani su položaj postaje, odabrani termin i prozirnost. Isprobani su gubitak veze, povratak sa zamjenske karte, spremanje odabira, zumiranje s dva prsta, pomicanje i animacija. Provjereni su i generirani rasporedi i ikone za svih šest Android widgeta. Prikaz na fizičkom Xiaomiju s HyperOS-om treba još provjeriti.

## Provjera testne verzije 0.5.0

Prošla su 42 automatizirana testa, provjera TypeScripta i izvoz za web. Provjere uživo obuhvatile su DHMZ, izvorne blokove OPERA-e, kataloge DWD-a i PNG paletu prognoze. U Chromiumu su isprobani povlačenje i povećavanje s dva prsta, vremenska traka, satelit, promjena podloge, izbor sutrašnjeg dana, prijelaz s mjerenja na prognozu i prekid veze.

U testnom Androidovu pokretaču na emulatoru Androida 9 provjerena je nadogradnja s 0.4.0 uz očuvane postaje. Na zaslonu su istodobno prikazane dvije kopije widgeta Sat i prognoza, Rijeka sa sedam i Zagreb-Maksimir s četiri dana. Provjerena je izmjena kadrova te statični prikaz nakon isključivanja animacija sustava i osvježavanja. Za potvrdu na fizičkom Xiaomi uređaju ostaje [popis provjera za HyperOS](ROADMAP.md).

## Provjera testne verzije 0.4.0

Na emulatoru Androida 9 provjerena je nadogradnja s 0.3.0 bez brisanja aplikacije. U testnom pokretaču ostalo je svih šest widgeta sa spremljenim postajama. Na widgetima za Rijeku i Zagreb-Maksimir nakon stvarnog dohvata pojavilo se svih sedam dana. Na svijetloj i tamnoj podlozi provjereno je učitavanje vektorskih ikona iz instaliranog paketa. Fizički uređaj s HyperOS-om još nije testiran.

U pregledniku je provjeren odabir sedmog dana sa stvarnim terminima za Zagreb-Maksimir, uključujući ponovno otvaranje sa spremljenom prognozom bez pristupa DHMZ-u. Pri provjeri 24. prosinca 2026. za 71 od 84 aktivne hrvatske postaje bilo je dostupno svih sedam dana. Broj postaja s mjerenjima i objavljeni termini mogu se promijeniti. Usporedba lokalnih modela u aplikaciji i widgetima za 57 postaja iz regionalnog imenika dala je iste temperature i simbole za 399 dana.

## Ranije provjere u 0.3.0

Na Androidu 9 u emulatoru provjereni su nadogradnja s verzije 0.2.0 i prikaz svih šest widgeta u testnom Androidovu pokretaču. Za simulirani položaj kod pulske zračne luke postavke su predložile Pula-aerodrom. Ručno spremljena Rijeka ostala je odabrana pri ponovnom otvaranju. Prikaz stvarnog kadra OPERA posebno je provjeren i na WebViewu 66. Prvo učitavanje može potrajati dok se preuzimaju podloga i radarski podaci.

U Chromiumu su provjereni povlačenje i zumiranje s dva prsta, pomicanje klizača i promjena kadra, prozirnost, animacija te rad s prekinutom vezom. Testovi koriste stvarne podatke, a prekid veze simulira se blokiranjem zahtjeva. Prikaz sličica u izborniku na fizičkom Xiaomi uređaju s HyperOS-om još treba potvrditi.

## Provjera i ograničenja

- `npm test` radi bez mreže. `npm run test:live` izravno provjerava 11 XML adresa i animirani GIF. `npm run check` generira kartu i provjerava TypeScript. Naredba `node --import tsx tests/map-live.ts` provjerava katalog OPERA i dekodiranje blokova za područje Zagreba. `node --import tsx tests/dwd-live.ts` provjerava stvarne PNG-ove prognoze i satelita. Nakon prebuilda pokreni `node plugins/widgets/tests/WidgetLayoutsTest.cjs` i `node plugins/widgets/tests/IconFramesTest.cjs`.
- Uz pokrenuti lokalni pregled, instaliraj Playwright za razvoj pomoću `npm install --no-save playwright`, zatim `npx playwright install chromium` i `node scripts/check-web.cjs`. Za provjeru gesta s jednim i dva prsta pokreni `node scripts/check-gestures.cjs`. Nakon `npm run map` pokreni `node scripts/check-basemaps.cjs` za stvarne pločice, provjeru mjerila, zamjenske karte i rada s prekidom veze. Taj test sam pokreće privremeni lokalni poslužitelj. Postojeći Chromium možeš odabrati varijablom CHROMIUM. Provjera koristi simuliranu GPS lokaciju i stvarne odgovore DHMZ-a, OPERA-e i DWD-a. Očekuje barem tri dostupne snimke, prognozu za sutra, meteogram za sedmi dan i aktivne postaje Pula-aerodrom i Zagreb-Maksimir.
- GPS ne šalje koordinate poslužitelju. Traži najbližu hrvatsku postaju do 100 km dok je aplikacija otvorena. Sprema se naziv postaje. Ručni odabir isključuje GPS. Neki gradovi nemaju zasebnu postaju.
- Temperatura na vrhu je mjerenje. Satna traka prikazuje do 48 sljedećih punih sati iz prognoze modela za mjesto koje ima odgovarajući meteogram. Dodir sata otkriva i vrijeme izrade. Prednost ima aktualna prognoza za Zagreb ili pripadajuću regiju, a zatim za kopno ili Jadran. Za ostale datume koriste se termini lokalnog modela ako postoje. Između objavljenih termina mogući su viši maksimum i niži minimum. Popis upozorenja odnosi se na Hrvatsku. Karta pokriva dio Europe za koji OPERA ima mjerenja. Prikazuje procjenu jačine oborine na mreži 2 km. Veće povećanje ne povećava preciznost. Sivo šrafirana područja nemaju podatke. Opažanja se obično objavljuju s odmakom. Za buduće sate DWD ICON-EU daje prognoziranu količinu po satu. Nema umjetnog pomicanja snimki radara. Za ulice i novije prometnice odaberi **Slojevi → Standardna**. Za usporedbu podloga pogledaj [provjeru oštrine](docs/OPERA.md#podloge-karte-u-070).
- Prognoza po satima dostupna je samo za postaje povezane s meteogramom. Izlazak i zalazak Sunca i Mjeseca izračunavaju se na uređaju prema datumu i koordinatama postaje. Obližnja mjerenja obuhvaćaju do četiri druge postaje unutar 100 km od odabrane.
- Jezik aplikacije može biti hrvatski ili engleski. Izvorni opis prognoze ostaje na hrvatskom. Europski XML nema GPS koordinate. Ostali izvori daju samo djelomičnu pokrivenost i ponegdje nemaju mjerenja.
- Spremljena mjerenja rade bez mreže nakon prvog uspješnog dohvata. Aplikacija i widgeti imaju odvojene predmemorije. Android može ukloniti spremljene radarske datoteke. Za otvaranje karte potreban je internet. Već učitani dijelovi radara OPERA ostaju u memoriji dok je karta otvorena. Ako je izvor nedostupan odaberi **DHMZ GIF**. Na Androidu je zadnji uspješno učitan GIF dostupan iz predmemorije dok ga sustav ne ukloni.
- [Opis radara OPERA](docs/OPERA.md) i [plan razvoja](ROADMAP.md) opisuju prikaz karte i moguće nadogradnje, [povijest izmjena](CHANGELOG.md) bilježi izvedene korake, a [upute za razvoj](AGENTS.md) služe za nastavak rada.
