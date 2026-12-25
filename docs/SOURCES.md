# Izvori podataka i obrada

**Izvor: DHMZ, Državni hidrometeorološki zavod.** Prvih deset XML datoteka i animirani GIF provjereni su 23. prosinca 2026. oko 10.58 po zagrebačkom vremenu. Ponovljena provjera 24. prosinca uključila je i XML s meteogramima. Svih dvanaest adresa odgovorilo je s HTTP 200. Brojevi ispod opisuju tu provjeru i mogu se promijeniti.

## Prikaz satnih podataka od 0.8.0

Kartice na početnom zaslonu koriste isti DHMZ meteogram. `vjerojatnost` je postotak od 0 do 100. Crtica označava nedostupnu vrijednost. Iz `vjetar` se prikazuju smjer i tišina, bez pretvaranja kategorije u brzinu. Prikaz krajolika ilustracija je uvjeta na postaji. Radarske snimke imaju vlastito vrijeme i izvor.

## Dozvole i radar

[Službeni katalog XML podataka](https://meteo.hr/proizvodi.php?section=podaci&param=xml_korisnici) dopušta izravan pristup i preuzimanje navedenih XML datoteka uz navođenje DHMZ-a. Katalog upućuje na [Otvorenu dozvolu RH](https://data.gov.hr/otvorena-dozvola). Rašo Weather parsira službene vrijednosti, povezuje ih po nazivu postaje, preračunava mjerne jedinice te skraćuje opise i prevodi dio sučelja. DHMZ nije autor aplikacije.

GIF nije posebno naveden u katalogu XML-a. [Opći uvjeti DHMZ-a](https://meteo.hr/o_nama.php?section=naslovnica&param=uvjeti) dopuštaju ponovnu uporabu objavljenih podataka i informacija uz obveznu oznaku „Izvor: DHMZ”. Na toj stranici nema zasebne odredbe o GIF-u. Zadržati izvorni prikaz, legendu, vrijeme i atribuciju. Prije eventualne javne distribucije preko vlastitog poslužitelja ponovno provjeriti uvjete za slike i način preuzimanja.

[Animirani kompozit](https://vrijeme.hr/anim_kompozit.gif) pri provjeri je imao 720 × 751 piksela i 29 okvira, uključujući djelomične kadrove. [DHMZ-ov opis radara](https://meteo.hr/podaci.php?section=podaci_mjerenja&param=radari&el=kompozit&acto=anim) navodi mjerenja svakih pet minuta. Radar prikazuje procjenu intenziteta oborine pri tlu u mm/h. Vrijeme na snimci označava početak mjerenja. HTTP zaglavlje Last-Modified označava promjenu datoteke. Vrijeme preuzimanja opisuje samo osvježavanje lokalne kopije. Iz tih slika aplikacija ne predviđa kretanje oborine.

## Interaktivna karta

| Sloj | Izvor i značenje |
| --- | --- |
| Satelitska podloga | [EOxCloudless 2025](https://cloudless.eox.at/) iz snimaka Sentinel-2. Statičan mozaik, bez trenutačne naoblake. Do razine 9 granice iz [NASA Worldview / GIBS](https://www.earthdata.nasa.gov/data/tools/worldview), Reference Features na temelju OSM-a. |
| Standardna i tamna podloga | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Tamna inačica mijenja boje istih pločica samo u prikazu. |
| Mjerenje | EUMETNET OPERA pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rašo Weather mijenja projekciju, izrezuje vidljivo područje i boji slike prema mm/h. Do 24 sata dostupne povijesti. |
| Prognoza oborina | [Deutscher Wetterdienst](https://www.dwd.de/copyright), ICON-EU TOTPREC01H pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Količina u mm tijekom sata koji završava odabranim terminom. Prikaz grupira izvorne razrede i mijenja boje. |
| Satelit | [EUMETSAT](https://www.eumetsat.int/) preko DWD-a. Točno određeni otvoreni trosatni proizvod Meteosat RGB/IR iz kataloga WMS. Aplikacija traži izrez za odabrani termin i mijenja prozirnost. |
| Vrijeme u gradovima | DHMZ, izvorno vrijeme hrvatske postaje prikazano je zasebno. Za prognozu se vežu samo termini meteograma koji se podudaraju s odabranim satom. Lokacija na karti je postaja koja predstavlja odgovarajuće mjesto. Za buduće sate vjetar ima smjer bez brzine. |

Pojedini slojevi imaju različite vremenske oznake i pokrivenost. Na karti se za prethodne sate ne ponavljaju današnja mjerenja. [Tehnički opis i provjere](OPERA.md) navode izvore, pravila, preračunavanje, pragove i promet. Widgeti i statični prikaz na početnom zaslonu ostaju na DHMZ-u.

### Uvjeti za kartografske podloge

Provjereno 24. prosinca 2026.

- EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025). [Licenca CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). [EOX](https://cloudless.eox.at/documentation/faq) dopušta nekomercijalno testiranje prije objave. Za komercijalne aplikacije javni WMTS iz 2025. nije dopušten. U testnom APK-u nema paketa pločica. Karte se dohvaćaju za vidljivi dio zaslona uz HTTP predmemoriju i bez jamstva dostupnosti. Izdanje 2016. u ranijem APK-u imalo je druge uvjete.
- Contains modified Copernicus Sentinel data (2026). [Uvjeti Sentinel](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). Samo za odvojeni lokalni pregled. [Jedan prolaz](../tools/copernicus/SCENE.md) i [tromjesečni mozaik](../tools/copernicus/README.md) zasebni su proizvodi. Izrez i promjena projekcije ne mijenjaju datum snimanja. Podloga ne daje informacije o trenutnim oborinama.
- [Pravila OpenStreetMapa](https://operations.osmfoundation.org/policies/tiles/) traže vidljivu atribuciju, prepoznatljivu aplikaciju i poštovanje HTTP predmemorije. Web šalje podrijetlo stranice, Android ima svoj User-Agent. Nema masovnog preuzimanja, predohvata regija ili paketa za rad bez veze. Poslužitelj iz adrese pločice može zaključiti približno područje pregleda.
- [Esri World Imagery za Leaflet](https://developers.arcgis.com/esri-leaflet/maps/raster-tile-basemaps/display-multiple-basemap-layers/) razmotren je za prikaz detaljnijih satelitskih i zračnih snimaka u WebViewu. Službeni način traži račun i autorizirani pristup. U otvorenim bibliotekama treba osigurati [oznaku Esrija i autora podataka](https://developers.arcgis.com/documentation/mapping-and-location-services/mapping/basemaps/introduction-basemap-styles-service/), uključujući izvore za vidljivo područje. Za ArcGIS Location Platform [cijena po pločicama](https://developers.arcgis.com/rest/basemap-styles/) uključuje dva milijuna pločica mjesečno bez naknade, zatim 0,15 USD za tisuću pločica. Druge licence i obračun po sesijama imaju zasebne uvjete. Ne koristimo nezaštićeni URL kao zamjenu za licencu. Nema integracije, ključa, registracije ni naplate.

## Mjerenja

| Podaci | XML struktura | Obrada |
| --- | --- | --- |
| [Hrvatska](https://vrijeme.hr/hrvatska_n.xml) | Hrvatska → DatumTermin, Grad → GradIme, Lat, Lon, Podatci | 64 postaje. Lokalno vrijeme u Hrvatskoj. Temperatura u °C, vlaga u %, tlak u hPa, vjetar u m/s. |
| [Europa](https://vrijeme.hr/europa_n.xml) | Europa → DatumTermin, Grad → GradIme, Podatci | 57 gradova. Termin u UTC. Nema koordinata za GPS odabir. |
| [Oborina](https://vrijeme.hr/oborina.xml) | dnevna_oborina → datumtermin, grad → ime, kolicina | Ukupno mm tijekom 24 sata do naznačenog termina. Nula označava tragove ispod 0,1 mm. |
| [UV indeks](https://vrijeme.hr/uvi.xml) | UV_indeks → Datum, Podatci → Postaja, Termin | Posljednja dostupna vrijednost za istu postaju. Tijekom provjere samo tri postaje s očitanjem. |
| [Temperatura mora](https://vrijeme.hr/more_n.xml) | Temperature_mora → Datum, Podatci → Postaja, Termin | Prvi red sadrži sate, a svaki sljedeći red očitanja u °C. Prazni stupci čuvaju redoslijed. |
| [Visina snijega](https://vrijeme.hr/snijeg_n.xml) | visine_snijega → naslov, grad → ime, snijeg | Visina u cm. Datum i sat su u naslovu. Izostanak postaje ne tumači se kao 0 cm. |

Usporedba službenih tablica za [Hrvatsku](https://meteo.hr/podaci.php?section=podaci_vrijeme&param=hrvatska1_n), [Europu](https://meteo.hr/podaci.php?section=podaci_vrijeme&param=europa_n) i [oborinu](https://meteo.hr/podaci.php?section=podaci_vrijeme&param=oborina) potvrđuje navedene jedinice i termine. Zvjezdica uz tlak označava mjerenje na visini postaje. Nula za relativnu vlagu na automatskoj postaji označena je kao nepouzdana tijekom obrade. DHMZ ne navodi je li riječ o pogrešci senzora. Nula za temperaturu, brzinu vjetra i UV ostaje valjano očitanje.

GPS odabir koristi udaljenost po velikoj kružnici do najbliže hrvatske postaje unutar 100 km. Granica je odluka aplikacije kako udaljene lokacije ne bi dobile podatke iz Hrvatske. Aplikacija ne šalje GPS koordinate DHMZ-u. Dodatna mjerenja vežu se samo na točno podudaranje imena, uz uklanjanje zvjezdice na kraju oznake postaje. Nisu nužno iz istog sata kao temperatura zraka.

## Prognoza po satima i danima

[Meteogrami DHMZ-a](https://meteo.hr/7d_graf_i_simboli.xml) navedeni su u službenom katalogu XML-a pod Otvorenom dozvolom. Provjera 24. prosinca 2026. u 6.10 po zagrebačkom vremenu potvrdila je 323 prognostičke lokacije. Među njima su i lokacije bez postaje za trenutačna mjerenja. Aplikacija polazi od postaje. Za 23 od 24 hrvatske postaje s jutarnjim mjerenjima pronađen je odgovarajući meteogram.

Prema [opisu DHMZ-a](https://meteo.hr/prognoze.php?param=7d&section=prognoze_model), riječ je o automatskoj prognozi. Za prva 72 sata koristi se ALADIN-HR uz dodatne prilagodbe. Lokalna prognoza može se razlikovati od regionalne koju daje prognostičar. Regionalni minimum i maksimum preuzimaju se zasebno. Satni prikaz ne predviđa putanju oborina na radaru.

- Korijenski element `sedamdana` sadrži vrijeme izmjene u `izmjena` te po jedan `grad` za svako mjesto. Iz naziva postaje bira se točno ime ili jedno od dogovorenih imena u `src/data/hourly.ts`. Za postaju Split-Marjan prikazuje se prognoza za Split, a za Pula-aerodrom prognoza za Zračnu luku Pula. Ne odabire se proizvoljno obližnje mjesto. Europska mjerenja nisu povezana s hrvatskim meteogramima.
- Pojedini element `dan` označava termin. Atributi `datum` i `sat` odnose se na lokalno vrijeme u Hrvatskoj. Atribut `leadtime` označava koliko je sati prošlo od početka modela. Razlikuje dva jesenska termina u 2 sata. Od prva 72 sata modela prikazuje se do 48 sljedećih punih sati. Izostavljaju se termini bez valjane temperature. Kasniji razmaci od tri ili šest sati ne nadopunjavaju se izmišljenim vrijednostima.
- `t_2m` je temperatura zraka u °C na visini od dva metra. Broj u polju `simbol` odgovara [službenoj legendi](https://meteo.hr/prognoze.php?param=meteoroloski_simboli&section=prognoze_model). Nastavak `n` označava noć. `vjerojatnost` označava vjerojatnost oborine u postocima za taj termin. `vjetar` daje smjer i razred jačine. Primjerice, NE2 označava sjeveroistočni vjetar umjerene jačine. Broj se ne prikazuje kao brzina u m/s. C0 označava tišinu.
- XML je pri provjeri zauzimao oko 6,6 MB nakon raspakiravanja. Poslužitelj podržava gzip. Aplikacija u zasebnom zahtjevu preuzima zajedničku datoteku za cijelu Hrvatsku. U XML stablo pretvara samo odabranu lokaciju. Na uređaju trajno sprema samo obrađene termine posjećenih lokacija. Promjena postaje ne zahtijeva novi prijenos dok se koristi ista datoteka. U arhivskom HTML-u datoteka je komprimirana i za njezin prikaz potreban je preglednik s podrškom za DecompressionStream.
- Automatska provjera radi u prvom planu jednom na sat, poslije pogreške nakon pet minuta. Ručno osvježavanje preskače razmak. Granica je 20 sekundi po zahtjevu. Satna traka izostavlja prošle termine, a prognozu stariju od 12 sati od objavljene izmjene označava zastarjelom. U slučaju gubitka mreže koristi posljednju spremljenu prognozu za isti naziv. Stare predmemorije bez kasnijih termina aplikacija dopunjava pri sljedećem uspješnom dohvaćanju.

### Sedam dana

Datum na prvom mjestu je današnji datum u Hrvatskoj. Nakon njega slijedi šest kalendarskih dana. Na svježoj regionalnoj prognozi koriste se izravno objavljeni Tmn i Tmx. Ako je ona nedostupna ili zastarjela, za odgovarajuće mjesto može se prikazati raspon valjanih temperatura modela. Stara regionalna prognoza ima prednost pred starim modelom. Zastarjelost se prikazuje posebno. Nema nadomještanja podacima iz drugog mjesta ili dana.

U izdanju od 24. prosinca 2026. u 04:23 svaka od 323 lokacije imala je 102 termina do 168. sata modela. Do 78. sata razmak je bio jedan sat, zatim tri sata do 132. sata, pa šest do 168. sata. Satna traka zadržava prva 72 sata kao izvor, a za dnevne raspone uzimaju se svi objavljeni termini odabranog datuma. Za raspon su potrebna najmanje tri termina, od kojih je barem jedan prije 10 sati i jedan od 11 do 15 sati. Dnevna ikona dolazi iz dnevnog termina najbližeg 13 sati u tom intervalu.

Zvjezdica označava raspon objavljenih termina. Ekstremi između termina ostaju nepoznati. Dodir na takav dan u aplikaciji otvara pojedinačne temperature i simbole te vrijeme izmjene. Isprekidana crta razlikuje taj raspon na grafikonu. Za datum bez dovoljno podataka prikazuje se crtica i prekida linija grafikona.

Dnevni widgeti zasebno čitaju komprimirani meteogram najviše jednom u tri sata, uz jedan zajednički zahtjev. Obrada se odvija tijekom čitanja XML-a. U trajnu pohranu ulaze sažeci po datumu i postaji, bez izvornog XML-a. Mjerenje, upozorenja i radar mogu se prikazati i kad meteogram ne stigne.

## Podaci o postaji

Koordinate u hrvatskom XML-u služe za izbor do četiri druge postaje unutar 100 km od odabrane. Udaljenost se računa po velikoj kružnici. Navedena udaljenost odnosi se na dvije postaje, a korisnikove koordinate ostaju izvan izračuna.

[SunCalc 1.9.0](https://github.com/mourner/suncalc) lokalno procjenjuje izlazak i zalazak Sunca i Mjeseca na koordinatama postaje, bez utjecaja reljefa. Za hrvatski datum uzimaju se odgovarajući mjesečevi događaji iz dvaju UTC dana. Postotak označava osvijetljeni dio Mjeseca u 12 sati UTC. To su astronomske procjene odvojene od mjerenja DHMZ-a. Tekst licence nalazi se u postavkama. Europske postaje bez koordinata nemaju taj prikaz.

## Prognoza i upozorenja

| Podaci | XML struktura i ograničenja |
| --- | --- |
| [Danas](https://prognoza.hr/prognoza_danas.xml) i [sutra](https://prognoza.hr/prognoza_sutra.xml) | VW → section → station, param. Datum vrijedi za cijelu sekciju. Sedam područja i zaseban Zagreb. Parametri Tmn i Tmx su prognozirani minimum i maksimum u °C. |
| [Izgledi za tri dana](https://prognoza.hr/prognoza_izgledi.xml) | Svaki station ima datum u formatu DDMMGG. Pri provjeri su dostupne tri vrijednosti za kopno i tri za Jadran. |
| [Upozorenja za danas](https://meteo.hr/upozorenja/cap_hr_today.xml) | CAP 1.2 → alert → info → area. Pri provjeri pet upozorenja na hrvatskom i pet na engleskom. Prikazati upozorenja za Hrvatsku uz naziv područja te početak i istek. |

Datoteka `src/data/regions.json` povezuje postaje s regionalnim prognozama. Raspored je urednička odluka aplikacije i ne određuje granice CAP upozorenja. Nova, nepoznata postaja ostaje bez prognoze do provjere pripadnosti regiji. Zagreb ima vlastitu prognozu za danas i sutra. Ostali popratni tekstovi uglavnom opisuju Hrvatsku u cjelini. [Službena legenda](https://meteo.hr/prognoze.php?section=prognoze_model&param=meteoroloski_simboli) daje značenja kodova vremena od 1 do 42.

DHMZ objavljuje i [izmjerene najniže](https://vrijeme.hr/tn.xml) te [izmjerene najviše](https://vrijeme.hr/tx.xml) temperature. Pri provjeri minimum se odnosio na 23. prosinca u 7 sati, a maksimum na 22. prosinca u 19 sati. Te se datoteke ne kombiniraju u današnji prognozirani raspon.

Prikaz CAP-a uključuje javna stvarna upozorenja kojima valjanost još nije istekla, uključujući ona s kasnijim početkom istoga dana. Vrijeme se računa iz pomaka u zapisu. Prazan ili nedostupan odgovor ne potvrđuje da je sigurno. Za odluke o sigurnosti provjeriti [službena upozorenja](https://meteo.hr/naslovnica-upozorenja-zupanije.php?tab=upozorenja).

## Preuzimanje i lokalna pohrana aplikacije

- Izvorni klijent preuzima XML preko HTTPS-a. Za lokalni web pregled poslužitelj prosljeđuje samo unaprijed popisane adrese preko putanje `/dhmz/`. Tijekom provjere na odgovorima nije bilo zaglavlja Access-Control-Allow-Origin.
- Za izvornih deset XML izvora aplikacija zasebno čuva posljednji valjani XML i vrijeme preuzimanja. Meteogrami imaju zasebnu predmemoriju opisanu iznad. Pogreška jednog izvora ne briše ostale podatke. Ako je pohrana onemogućena, preuzeti podaci ostaju u memoriji do zatvaranja.
- Pri automatskom osvježavanju između dohvata pojedinog izvora prolazi najmanje 10 minuta za CAP, 15 za hrvatske postaje, 30 za Europu i UV, 45 za današnju prognozu, a 60 za preostale XML datoteke. Ručno osvježavanje preskače taj razmak. Istodobno se izvršava do pet zahtjeva s rokom od deset sekundi po zahtjevu.
- Pragovi starosti su dva sata za Hrvatsku i UV, četiri sata za Europu, 15 sati za more, 26 sati za snijeg i 27 sati za oborinu. Termin više od pet minuta u budućnosti također je sumnjiv. Prognoze stare više od 12 sati od preuzimanja ili izdane prije današnjeg dana označene su zastarjelima. Istekli dani se izostavljaju.
- Upozorenja se smatraju nepouzdanima nakon 30 minuta bez novog dohvata, ako nema valjane poruke ili je poruka starija od 48 sati. Nakon ponoći stara poruka bez važećih upozorenja ne može potvrditi stanje novoga dana.
- Sat se za hrvatske postaje računa prema sadašnjem europskom pravilu ljetnog i zimskog vremena. U slučaju dvostrukog sata pri povratku na zimsko vrijeme lokalni zapis bez vremenske zone tumači se kao raniji od dva moguća termina.

Automatske provjere su u `tests/data.test.ts` i `tests/hourly.test.ts`. Mali XML primjeri u testovima nikad se ne učitavaju u aplikaciji.

## Ponovna provjera izvora

Nakon instalacije ovisnosti naredba `node --import tsx tests/data-live.ts` preuzima i parsira jedanaest XML datoteka te provjerava zaglavlje, dimenzije i oznaku ponavljanja GIF-a. Broj uz izvor označava ukupan broj zapisa, pa CAP uključuje oba jezika. Skripta ispisuje pogreške po izvoru. Ne zapisuje datoteke. Za ručnu provjeru već preuzetih datoteka dodati putanju do mape na kraj naredbe. U razvojnim okruženjima s proxyjem Node 24 podržava dodatnu opciju `--use-env-proxy`.
