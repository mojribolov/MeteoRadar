# Rašo Weather · Android widgeti

Nakon instalacije APK-a zadrži prst na praznom dijelu početnog zaslona, otvori widgete i potraži **Rašo Weather**. Odaberi jedan od šest prikaza. Oznaka „Primjer” u izborniku označava ilustraciju. Mjerenje, prognoza i stvarna radarska slika učitavaju se nakon postavljanja.

Rašo Weather se instalira zasebno. Ako je MeteoRadar već na istom telefonu, postojeći widgeti i njihove postavke ostaju uz tu aplikaciju. Za Rašo Weather dodaj nove widgete.

U postavkama widgeta pod odabirom teme prikazuje se označen primjer. Promijeni broj dana, temu ili prozirnost i provjeri izgled prije spremanja. Podaci služe samo za prikaz rasporeda. Prikaz je statičan i koristi oglednu pozadinu. Konačna veličina ovisi o pokretaču.

Pri dodavanju novog widgeta dopusti lokaciju za automatski odabir najbliže postaje. Provjeri naziv i udaljenost te dodirni **Spremi widget**. Možeš i ručno odabrati postaju. Nakon odbijanja dopuštenja ponovi traženje gumbom **Odaberi po lokaciji**. Pri ponovnom uređivanju zadržava se spremljena postaja.

Dodirni zupčanik za promjenu postaje, jezika, teme, mjernih jedinica i prozirnosti svake kopije zasebno. Za **Sat i prognoza** zadana je tamna tema s 55 % prozirnosti. Za bijele brojke izravno na tamnoj slici početnog zaslona postavi prozirnost na 100 %. Na svijetloj podlozi odaberi svijetlu temu s tamnim slovima.

| Widget | Što prikazuje |
| --- | --- |
| Vrijeme 2×2 | Temperaturu na postaji, ikonu i današnji prognozirani minimum i maksimum za naznačeno područje |
| Sat i vrijeme 4×1 | Sat i datum uređaja, postaju, temperaturu, ikonu i opis vremena |
| Sat i prognoza 4×3 | Velik sat, datum, naziv postaje, temperaturu i ikonu te 4 ili 7 dana s prognoziranim rasponima i simbolima vremena |
| Prognoza 4×2 | Mjerenje, ikonu, vlagu, brzinu vjetra i raspon temperature za 4 ili 7 dana |
| Pregled 4×4 | Mjerenje, 4 ili 7 dana, upozorenja za Hrvatsku i posljednju dostupnu sliku radara |
| Radar 4×3 | Nacionalni radar, vrijeme ažuriranja i gumb za ručno osvježavanje |

U postavkama pod **Trajanje prognoze** odaberi **4 dana** ili **7 dana** i pritisni **Spremi widget**. Postojeće kopije bez te postavke prikazuju sedam dana. Za oba prikaza istodobno dodaj isti widget još jednom. Četverodnevni sat ima veće ikone i pune nazive dana.

**Animirane ikone** uključene su pri prvom dodavanju. Svaka ikona vremena ima četiri lokalna vektorska kadra. Androidov [ViewFlipper](https://developer.android.com/reference/android/widget/ViewFlipper) mijenja ih unutar [RemoteViews](https://developer.android.com/reference/android/widget/RemoteViews). Trenutačni uvjeti mijenjaju kadar svake sekunde, a prognoza svakih 1,35 sekundi. Za tu izmjenu aplikacija ne traži podatke, alarme ni uslugu u pozadini. Prikaz pri odabiru widgeta ostaje statičan.

Ako je pri osvježavanju uključena štednja baterije ili je trajanje animacija na uređaju postavljeno na nulu, koristi se statični prikaz. Ista se postavka može odabrati ručno za svaku kopiju. Pokretač može zaustaviti prijelaze. Provjera rada u testnom pokretaču ne potvrđuje ponašanje svih verzija HyperOS-a.

Dodir na mjerenje otvara tu postaju u aplikaciji. Dodir na radarsku sliku otvara animaciju. Na widgetu Radar dodir naziva postaje vodi do mjerenja. Odabrana postaja ne mijenja područje nacionalne snimke. Stvarne dimenzije i mogućnosti promjene veličine ovise o pokretaču i mreži početnog zaslona.

## Izvori i prikaz vremena

Izvor: DHMZ. Widgeti samostalno čitaju [hrvatske postaje, tri prognoze i CAP](../../docs/SOURCES.md). Karte su izravno s [DHMZ-ova radara](https://meteo.hr/podaci.php?el=kompozit&param=radari&section=podaci_mjerenja). Widget smanjuje [najnoviji statični PNG](https://vrijeme.hr/kompozit-stat.png) sa skalom i izvornim oznakama. Vrijeme ažuriranja radara dolazi iz HTTP zaglavlja Last-Modified. Kad ga nema, oznaka „Preuzeto” prikazuje vrijeme dohvata. Termin samog mjerenja piše na slici. [Uvjeti korištenja DHMZ-a](https://meteo.hr/o_nama.php?section=naslovnica&param=uvjeti).

Datum i sat na oba widgeta sa satom prikazuje Androidov `TextClock` u vremenskoj zoni uređaja. Naziv dana u zaglavlju prati jezik uređaja. Sat se mijenja i bez interneta. Termini meteoroloških mjerenja, ažuriranja i prognoze odnose se na hrvatsko vrijeme. Nazivi dana u prognozi prate jezik widgeta.

Za danas i sutra prednost ima aktualna prognoza za Zagreb ili pripadajuću regiju. Sljedeća tri dana mogu pokrivati kopno ili Jadran. [Popis regija](../../src/data/regions.json) dijeli se s aplikacijom. Zvjezdica uz dan označava raspon temperatura u dostupnim terminima modela. Između tih termina može biti toplije ili hladnije. Za pregled termina otvori postaju u aplikaciji i dodirni dan. Prikazani su redom niža pa viša temperatura. [Pravila izračuna i podaci](../../docs/SOURCES.md#sedam-dana).

Stalni red s izvorom, vremenom mjerenja i regijom uklonjen je s vremenskih widgeta. Podaci o izvoru dostupni su u postavkama widgeta i aplikaciji. Vrijeme mjerenja dostupno je u aplikaciji i opisu za čitač zaslona. Zastarjelost i dostupnost podataka vidi se uz naziv postaje. Vrijeme u zaglavlju radara pripada samoj slici.

Dnevne ikone koriste parametar `vrijeme` iz regionalnih prognoza ili odgovarajući dnevni `simbol` modela. Simbol trenutačnog mjerenja dolazi iz `VrijemeZnak` ili, ako taj zapis nedostaje, iz opisa vremena. Vlastite ikone prate [DHMZ-ovu legendu](https://meteo.hr/prognoze.php?section=prognoze_model&param=meteoroloski_simboli). Crtica označava nedostupan podatak.

Upozorenja obuhvaćaju Hrvatsku. Prikazuje se jedno upozorenje najveće ozbiljnosti s područjem i brojem preostalih. Prije odluka o sigurnosti otvori [sva službena upozorenja](https://meteo.hr/naslovnica-upozorenja-zupanije.php?tab=upozorenja).

- Oznaka „Staro” pojavljuje se nakon dva sata od mjerenja ili 30 minuta od ažuriranja radara. Prognoze iz prethodnog dana ili preuzete prije više od 12 sati nose oznaku starosti. Rasponi se povezuju isključivo prema datumu.
- Upozorenja se smatraju starima nakon 30 minuta bez dohvata ili 48 sati od izdavanja poruke. Jučerašnja poruka bez važećih upozorenja ne potvrđuje današnje stanje.
- Bez veze prikazuje se zadnji ispravan zapis spremljen za widgete. Ako mjerenja ili slike nema, prikaz ostaje označen kao nedostupan. Kad Android odgodi pozadinski rad, oznake se preračunavaju pri sljedećem izvršavanju. Za provjeru termina dodirni postaju.

## Rad u pozadini i HyperOS

Widget traži lokaciju samo dok su njegove postavke otvorene. Prihvaća očitanje staro do dvije minute s prijavljenom nesigurnošću do 10 km. Traženje prestaje nakon 12 sekundi ili pri izlasku iz postavki. Najbliža postaja mora biti unutar 100 km. Prvo se uzimaju postaje iz zadnjeg dostupnog hrvatskog XML-a s koordinatama. Ako nema takvih zapisa, služi lokalni imenik postaja. Sprema se naziv postaje. Koordinate uređaja ne zapisuju se i odabrana se postaja tijekom putovanja ne mijenja automatski.

Svaki widget ima [zaseban prikaz u izborniku](https://developer.android.com/develop/ui/views/appwidgets/previews) preko `previewLayout` i vektorsku ilustraciju preko `previewImage`. Pokretači koji prikazuju samo `initialLayout` vide odgovarajući raspored s praznim mjerenjima. Koji će prikaz odabrati i koliko će zadržati stare sličice ovisi o pokretaču i verziji HyperOS-a.

Ako je instaliran widget s više dana, sve njegove kopije i ostali dnevni widgeti dijele jedan pokušaj dohvata meteograma u tri sata. U slučaju greške ostaje posljednji ispravan sažetak.

AndroidX WorkManager dijeli jedan redoviti zadatak među svim widgetima. Traženi razmak je 15 minuta ako barem jedan widget koristi radar, inače 30 minuta. Android raspoređuje stvarno vrijeme izvršavanja ovisno o uvjetima na uređaju. Ručni zahtjev za radar poštuje razmak od minute. Ne koriste se pozadinski GPS, stalno pokrenuta usluga ni precizni alarmi. [Androidova pravila ažuriranja](https://developer.android.com/develop/ui/compose/glance/glance-app-widget).

Na Xiaomi uređaju najprije probaj zadane postavke. Ako se vrijeme nakon duljeg mirovanja ne mijenja, provjeri dopušta li HyperOS aplikaciji prijenos podataka u pozadini. Xiaomi za takve slučajeve navodi [postavku baterije Bez ograničenja](https://www.mi.com/global/support/faq/details/KA-538010/). Neke verzije imaju i [Automatsko pokretanje u pozadini](https://www.mi.com/uk/support/faq/details/KA-507608/) pod dopuštenjima aplikacija. Pojedine stavke razlikuju se prema modelu. Promjene se mogu odraziti na potrošnju baterije.

### Provjera na telefonu

1. Provjeri šest različitih prikaza u izborniku. Dodaj po jednu kopiju svakog widgeta te dodatni mali widget s drugom postajom. Pri postavljanju dopusti ili odbij lokaciju, provjeri ručni odabir i ponovno otvori postavke. Promijeni jezik i prozirnost samo na drugom malom widgetu.
2. Promijeni širinu i visinu, tamnu temu sustava i veličinu teksta. Provjeri čitljivost na originalnom Xiaomi pokretaču.
3. Dodirni mjerenje, sliku i gumb za osvježavanje. Provjeri odgovaraju li otvoreni zaslon i postaja odabiru.
4. Nakon prvog uspješnog dohvata uključi način rada u zrakoplovu i dodirni osvježavanje. Provjeri zadržavanje stare snimke i vremena mjerenja. Vrati mrežu i ponovi dohvat.
5. Usporedi termine prije i nakon mirovanja, zatim ponovno pokreni uređaj. Provjeri ostaju li odabiri odvojeni. Izbriši sve widgete i provjeri prestaje li redoviti rad.
6. Na prikazu **Sat i prognoza** provjeri prijelaz u sljedeću minutu bez interneta. Usporedi sedam prognoza po datumu i području s aplikacijom. Provjeri prozirnost 0 %, 55 % i 100 %.

## Razvoj i provjere

Expo prilikom Android prebuilda pokreće [withWidgets.js](../withWidgets.js). Uključuje pružatelje widgeta, aktivnost za postavke, resurse i WorkManager. Mijenjaj izvore u ovoj mapi. Generirani sadržaj u Android projektu ponovno se stvara. Postavke i stvarni widgeti koriste `WidgetPalette.kt`, a `layouts.js` generira i prikaze s četiri dana za lokalni primjer u postavkama. Adrese `rasoweather://weather?station=Rijeka` i `rasoweather://radar` otvaraju odgovarajući zaslon u paketu `hr.rasodigital.rasoweather`. U Expo Go i web pregledu nema Android widgeta.

Za zasebnu provjeru parsera iz korijena projekta potrebni su Kotlin CLI 2.x i JDK. Ova provjera radi i bez mreže.

```sh
kotlinc plugins/widgets/src/WidgetData.kt plugins/widgets/tests/WidgetDataTest.kt -include-runtime -d /tmp/rasoweather-widget-test.jar
java -jar /tmp/rasoweather-widget-test.jar
```

Za dodatnu provjeru stvarnih XML datoteka proslijedi putanju mape kao argument iza naziva JAR-a. Očekivani nazivi odgovaraju izvornim adresama iz objekta Feed. Podaci za testove ostaju u mapi tests i ne ulaze u APK.

Provjera odabira najbliže postaje prihvaća i neobveznu putanju do datoteke `hrvatska_n.xml` iza naziva JAR-a.

```sh
kotlinc plugins/widgets/src/WidgetData.kt plugins/widgets/src/WidgetStations.kt plugins/widgets/tests/WidgetStationsTest.kt -include-runtime -d /tmp/rasoweather-stations.jar
java -jar /tmp/rasoweather-stations.jar
```

Za zasebnu provjeru sedmodnevnog modela možeš dodati putanju izvornog XML-a ili gzip datoteke iza naziva JAR-a.

```sh
kotlinc plugins/widgets/src/WidgetData.kt plugins/widgets/src/WidgetWeek.kt plugins/widgets/tests/WidgetWeekTest.kt -include-runtime -d /tmp/rasoweather-week.jar
java -jar /tmp/rasoweather-week.jar
```

Nakon Android prebuilda provjeri i stvorene XML resurse. Test provjerava veze na svih šest prikaza, odvojenost primjera od stvarnih vrijednosti te prikaze s četiri i sedam dana na sva tri widgeta s dnevnom prognozom.

```sh
node plugins/widgets/tests/WidgetLayoutsTest.cjs
node plugins/widgets/tests/IconFramesTest.cjs
```
