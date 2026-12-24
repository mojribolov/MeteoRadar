# Provjera europskog radara OPERA

Dana 23. prosinca 2026. provjereni su javni [ORD API](https://eumetnet.github.io/openradardata-documentation/2-ORD-API-discovering-and-accessing-data/) i jedna stvarna datoteka OPERA NIMBUS. Slijedi zapis o izvornoj provjeri ODIM-a i o GeoTIFF-u koji aplikacija koristi od 0.3.0.

## Slojevi i vremenska traka od 0.5.0

- **Sada** prikazuje do dva sata posljednjih mjerenja OPERA i dostupne buduće termine unutar sljedeća dva sata. **−24 h** traži katalog za posljednja 24 sata. Odabir 30 minuta kreće od zadnje snimke prema starijima i preskače termine koji nedostaju. Kartica svakog dana grupira samo buduće termine prema vremenu u Zagrebu. Razmak na traci predstavlja po jedan raspoloživi kadar. Mjerenje i prognoza imaju različite jedinice i korake.
- Za [katalog ICON-EU](https://maps.dwd.de/geoserver/dwd/Icon-eu_reg00625_fd_sl_TOTPREC01H/wms?service=WMS&request=GetCapabilities&version=1.3.0) provjeravaju se naziv proizvoda, razdoblje, satni korak, izdanje i projekcija. Mreža je 0,0625 stupnjeva. Prikaz se zaustavlja na zadnjem dostupnom terminu, najkasnije 78 sati od izdanja i 72 sata od trenutačnog vremena. Izdanja starija od 12 sati odbacuju se. Upit GetMap sadrži vrijeme, DIM_REFERENCE_TIME i granice vidljivog izreza u EPSG:3857. [Izvorna legenda](https://maps.dwd.de/geoserver/wms?request=GetLegendGraphic&service=WMS&format=image/png&version=1.1.1&layer=dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H) služi za provjeru palete. U aplikaciji prikazujemo osam razreda. Donji pragovi u milimetrima za jedan sat iznose 0,1 / 2 / 5 / 10 / 15 / 20 / 30 / 60. Razredi se spajaju po cijelim intervalima. Nepoznata boja zaustavlja prikaz.
- [Katalog Meteosata](https://maps.dwd.de/geoserver/dwd/Satellite_meteosat_1km_euat_rgb_day_hrv_and_night_ir108_3h/wms?service=WMS&request=GetCapabilities&version=1.3.0) daje odvojene RGB i infracrvene prizore ovisno o dobu dana. Koristi se objavljeni korak od tri sata, samo za prošle termine. Zadnja snimka starija od četiri sata posebno je označena. Ne prenosi se na buduće termine.
- Provjera 24. prosinca 2026. obuhvatila je povijest OPERA-e, 72 termina modela, osam satelitskih termina i slike za područje Hrvatske. Povremeno je DWD vratio HTTP 503. Za privremene pogreške 502, 503 i 504 bez Retry-After klijent jednom ponovno pokušava unutar istog vremenskog ograničenja. Ako snimka nedostaje, uklanja se prethodna slika. U memoriji ostaje najviše 40 komprimiranih PNG-ova do ukupno 6 MB te ograničen broj blokova OPERA-e.
- [NASA GIBS](https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml) služi kao podloga. U slučaju nedostupnosti reljefa koristi se OpenStreetMap. Odabir podloge ne utječe na meteorološke podatke. Poslužitelji dobivaju izrez karte ili identifikatore pločica, iz kojih je moguće zaključiti približno područje pregleda. Položaj uređaja ne ulazi u te zahtjeve.
- Za provjeru pokreni `npm test`, `node --import tsx tests/map-live.ts` i `node --import tsx tests/dwd-live.ts`. Za obje mrežne provjere potreban je pristup službenim izvorima.

## Interaktivna karta u 0.3.0

Aplikacija za posljednjih 165 minuta traži RATE iz formata GeoTIFF. Izvor je [EUMETNET OPERA](https://eumetnet.github.io/openradardata-documentation/2-ORD-API-discovering-and-accessing-data/) pod [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). MeteoRadar mijenja projekciju, odabire vidljivo područje i boji piksele. [Opis proizvoda NIMBUS](https://www.eumetnet.eu/wp-content/uploads/2024/06/NIMBUS_datasheet_composites_1.0_13062024.pdf) potvrđuje mrežu od 2 km, termin svakih 15 minuta i jačinu oborine u mm/h.

U provjeri 24. prosinca 2026. dohvaćeno je devet stvarnih termina. GeoTIFF od 05.30 UTC zauzimao je 1 827 948 bajtova. Za prikaz Zagreba širine 393 i visine 670 piksela na razini 8 trebala su 243 728 bajta podataka iz datoteke. Pročitani su zaglavlje od 8 192 bajta i dva bloka od 195 695 i 39 841 bajta. Podloga i katalog nisu uračunati. Veličina ovisi o snimci i mjerilu.

- `src/radar/map/opera.ts` prihvaća samo prepoznate poveznice sa službenog poslužitelja u odgovoru CoverageJSON. Termin mora postojati u vremenskoj osi i odgovarati nazivu datoteke te sadržaju metapodataka GDAL. Zadržava se devet zadnjih dostupnih termina, bez nadomještanja nedostajućih. Automatska provjera ide svakih pet minuta dok je karta otvorena u prvom planu. Ako je posljednji kadar stariji od 45 minuta, označava se zastarjelim.
- Zahtjevi HTTP Range dohvaćaju potrebne blokove 512 × 512. Pri čitanju se provjeravaju veličina, projekcija, oznake i kompresija. Prvi kanal je RATE, drugi je pokazatelj kvalitete. Vrijednost NaN ovog proizvoda znači ispod praga detekcije. Kod −9 999 000 i područja izvan mreže označeni su sivom šrafurom. Ispod 0,01 mm/h sloj je proziran. Greška dohvata skriva nevaljani kadar.
- `src/radar/map/projection.ts` po koordinatama središta piksela pretvara Web Mercator u elipsoidnu Lambertovu azimutalnu ekvivalentnu projekciju s ishodištem 55° N i 10° E, WGS84. Odabire izvorni piksel bez interpolacije. Rezultati za Zagreb, Pulu, Dubrovnik i kutove mreže uspoređeni su s PROJ-om.
- Leaflet i Pako dolaze u aplikaciji. Izgradnja ih spaja u lokalni HTML za WebView i preglednik bez udaljenih skripti. [OpenStreetMap](https://www.openstreetmap.org/copyright) služi kao podloga. Poštuju se [pravila za pločice](https://operations.osmfoundation.org/policies/tiles/), oznaka autora, identifikacija aplikacije i HTTP predmemorija. Podloga se ne preuzima za izvanmrežnu uporabu. Dobavljač vidi tražene pločice pa može zaključiti približno područje pregleda. Položaj markera je javna postaja. Koordinate uređaja ne šalju se u zahtjevima.
- Pokreni `npm run check`, `npm test` i `node --import tsx tests/map-live.ts`. Za provjeru uživo potrebna je mreža. Za ručnu provjeru zamijeni format u primjeru niže s `format=GeoTIFF` i unesi aktualno vrijeme.

## Provjera ODIM-a

Za upit s parametrom standard_name=RATE i formatom ODIM API je odgovorio s HTTP 200. CoverageJSON je sadržavao poveznice na tri europska kompozita s terminima 09.30, 09.45 i 10.00 UTC. Za analizu je preuzet posljednji, OPERA@20261223T1000@0@RATE.h5. Veličina je bila 1 524 625 bajtova.

| Svojstvo provjerene datoteke | Vrijednost |
| --- | --- |
| Proizvod | OPERA NIMBUS instantaneous rain rate composite |
| Format | ODIM HDF5, H5rad 2.4 |
| Mreža | 1 900 × 2 200 piksela, 2 km po osi |
| Projekcija | Lambertova azimutalna ekvivalentna, WGS84 |
| gain i offset | 1 i 0 |
| nodata | −9 999 000, nema podatka |
| undetect | −8 888 000, odjek ispod praga detekcije |

Koordinate svih 64 hrvatskih DHMZ postaja iz provjerenog XML-a transformirane su u projekciju datoteke preko pyproj. Sve su pale u mrežu. Na 63 lokacije vrijednost odgovarajućeg piksela bila je ispod praga detekcije, na jednoj je bio brojčani podatak. Nijedna provjerena točka nije imala oznaku nodata. Jedan termin ne potvrđuje neprekidnu pokrivenost cijele države.

**Zamka u metapodacima** je oznaka % u parametrima CoverageJSON odgovora, čiji niz ranges sadrži nule. Za kartu treba preuzeti binarne datoteke iz links s vrstom application/x-odim. Značenje i jedinicu provjeriti prema dokumentaciji proizvoda i ODIM-u prije izrade legende. Izravno čitanje niza ranges kao vrijednosti oborine dalo bi pogrešan prikaz.

## Ponavljanje provjere

Zamijeni razdoblje novim intervalom u UTC-u unutar posljednja 24 sata. Stare poveznice mogu prestati raditi. Primjer vraća metapodatke i adrese datoteka.

```bash
curl -GsS 'https://api.meteogate.eu/eu-eumetnet-weather-radar/collections/observations/locations/0-20010-0-OPERA' \
  --data-urlencode 'datetime=2026-12-23T09:22Z/2026-12-23T10:02Z' \
  --data-urlencode 'standard_name=RATE' \
  --data-urlencode 'f=CoverageJSON' \
  --data-urlencode 'format=ODIM'
```

U HDF5 datoteci provjeri putanje /what, /where, /dataset1/what, /dataset1/data1/what i /dataset1/data1/data. Matrica kreće od gornjega lijevog kuta. Za svaku novu datoteku pročitaj projekciju, mjerilo i kodove iz njezinih atributa.

**Izvor je EUMETNET OPERA.** I odgovor i [službena dokumentacija](https://eumetnet.github.io/openradardata-documentation/1-ORD-API-overview/) za kompozite navode [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Za prerađenu kartu treba označiti reprojekciju, bojanje i druge promjene. Sirove datoteke nisu u repozitoriju.
