# Android widgeti

Nakon instalacije APK-a zadrži prst na praznom dijelu početnog zaslona, otvori widgete i potraži **MeteoRadar**. Svaku postavljenu kopiju podešavaš zasebno. Dodirni ikonu klizača i odaberi postaju, jezik, temu, mjerne jedinice i prozirnost pozadine. Prozirnost od 100 % uklanja pozadinu pa čitljivost ovisi o pozadinskoj slici telefona.

| Widget | Što prikazuje |
| --- | --- |
| Vrijeme 2×2 | Temperaturu na postaji, ikonu i današnji prognozirani minimum i maksimum za naznačeno područje |
| Sat i vrijeme 4×1 | Sat i datum uređaja, postaju, temperaturu i opis vremena |
| Prognoza 4×2 | Mjerenje, ikonu, vlagu, brzinu vjetra i raspon temperature za četiri dana |
| Pregled 4×4 | Mjerenje, četiri dana, upozorenja za Hrvatsku i posljednju dostupnu sliku radara |
| Radar 4×3 | Nacionalni radar, vrijeme ažuriranja i gumb za ručno osvježavanje |

Dodir na mjerenje otvara tu postaju u aplikaciji. Dodir na radarsku sliku otvara animaciju. Na widgetu Radar dodir naziva postaje vodi do mjerenja. Odabrana postaja ne mijenja područje nacionalne snimke. Stvarne dimenzije i mogućnosti promjene veličine ovise o pokretaču i mreži početnog zaslona.

## Izvori i prikaz vremena

Izvor: DHMZ. Widgeti samostalno čitaju [hrvatske postaje, tri prognoze i CAP](../../docs/SOURCES.md). Karte su izravno s [DHMZ-ova radara](https://meteo.hr/podaci.php?el=kompozit&param=radari&section=podaci_mjerenja). Widget smanjuje [najnoviji statični PNG](https://vrijeme.hr/kompozit-stat.png) sa skalom i izvornim oznakama. Vrijeme uz oznaku „Ažurirano” dolazi iz HTTP zaglavlja Last-Modified. Kad ga nema, oznaka „Preuzeto” prikazuje vrijeme dohvata. Termin samog mjerenja piše na slici. [Uvjeti korištenja DHMZ-a](https://meteo.hr/o_nama.php?section=naslovnica&param=uvjeti).

Termini mjerenja i ažuriranja prikazani su po hrvatskom vremenu. Sat na vodoravnom widgetu koristi lokalno vrijeme uređaja. Prva dva dana prognoze odnose se na Zagreb ili naznačenu regiju. Sljedeća dva dana pokrivaju kopno ili Jadran. Pridruživanje postaja regijama dijeli se s aplikacijom u [regions.json](../../src/data/regions.json). Za nepoznatu regiju raspon ostaje prazan. Upozorenja obuhvaćaju Hrvatsku. Prikazuje se jedno upozorenje najveće ozbiljnosti s područjem i brojem preostalih. Prije odluka o sigurnosti otvori [sva službena upozorenja](https://meteo.hr/naslovnica-upozorenja-zupanije.php?tab=upozorenja).

- Oznaka „Staro” pojavljuje se nakon dva sata od mjerenja ili 30 minuta od ažuriranja radara. Prognoze iz prethodnog dana ili preuzete prije više od 12 sati nose oznaku starosti. Rasponi se povezuju isključivo prema datumu.
- Upozorenja se smatraju starima nakon 30 minuta bez dohvata ili 48 sati od izdavanja poruke. Jučerašnja poruka bez važećih upozorenja ne potvrđuje današnje stanje.
- Bez veze prikazuje se zadnji ispravan zapis spremljen za widgete. Ako mjerenja ili slike nema, prikaz ostaje označen kao nedostupan. Kad Android odgodi pozadinski rad, oznake se preračunavaju pri sljedećem izvršavanju. Za procjenu svježine pogledaj i sam termin.

## Rad u pozadini i HyperOS

AndroidX WorkManager dijeli jedan redoviti zadatak među svim widgetima. Traženi razmak je 15 minuta ako barem jedan widget koristi radar, inače 30 minuta. Android raspoređuje stvarno vrijeme izvršavanja ovisno o uvjetima na uređaju. Ručni zahtjev za radar poštuje razmak od minute. Ne koriste se pozadinski GPS, stalno pokrenuta usluga ni precizni alarmi. [Androidova pravila ažuriranja](https://developer.android.com/develop/ui/compose/glance/glance-app-widget).

Na Xiaomi uređaju najprije probaj zadane postavke. Ako se vrijeme nakon duljeg mirovanja ne mijenja, provjeri dopušta li HyperOS aplikaciji prijenos podataka u pozadini. Xiaomi za takve slučajeve navodi [postavku baterije Bez ograničenja](https://www.mi.com/global/support/faq/details/KA-538010/). Neke verzije imaju i [Automatsko pokretanje u pozadini](https://www.mi.com/uk/support/faq/details/KA-507608/) pod dopuštenjima aplikacija. Pojedine stavke razlikuju se prema modelu. Promjene se mogu odraziti na potrošnju baterije.

### Provjera na telefonu

1. Dodaj po jednu kopiju svakog widgeta te dodatni mali widget s drugom postajom. Promijeni jezik i prozirnost samo na drugom malom widgetu.
2. Promijeni širinu i visinu, tamnu temu sustava i veličinu teksta. Provjeri čitljivost na originalnom Xiaomi pokretaču.
3. Dodirni mjerenje, sliku i gumb za osvježavanje. Provjeri odgovaraju li otvoreni zaslon i postaja odabiru.
4. Nakon prvog uspješnog dohvata uključi način rada u zrakoplovu i dodirni osvježavanje. Provjeri zadržavanje stare snimke i vremena mjerenja. Vrati mrežu i ponovi dohvat.
5. Usporedi termine prije i nakon mirovanja, zatim ponovno pokreni uređaj. Provjeri ostaju li odabiri odvojeni. Izbriši sve widgete i provjeri prestaje li redoviti rad.

## Razvoj i provjere

Expo prilikom Android prebuilda pokreće [withWidgets.js](../withWidgets.js). Uključuje pružatelje widgeta, aktivnost za postavke, resurse i WorkManager. Mijenjaj izvore u ovoj mapi. Generirani sadržaj u Android projektu ponovno se stvara. U Expo Go i web pregledu nema Android widgeta.

Za zasebnu provjeru parsera iz korijena projekta potrebni su Kotlin CLI 2.x i JDK. Ova provjera radi i bez mreže.

```sh
kotlinc plugins/widgets/src/WidgetData.kt plugins/widgets/tests/WidgetDataTest.kt -include-runtime -d /tmp/meteoradar-widget-test.jar
java -jar /tmp/meteoradar-widget-test.jar
```

Za dodatnu provjeru stvarnih XML datoteka proslijedi putanju mape kao argument iza naziva JAR-a. Očekivani nazivi odgovaraju izvornim adresama iz objekta Feed. Primjeri za testove ostaju u mapi tests i ne ulaze u APK.
