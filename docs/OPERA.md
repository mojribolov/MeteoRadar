# Provjera europskog radara OPERA

Dana 23. prosinca 2026. provjereni su javni [ORD API](https://eumetnet.github.io/openradardata-documentation/2-ORD-API-discovering-and-accessing-data/) i jedna stvarna datoteka OPERA NIMBUS. Ova provjera služi budućem razvoju. Aplikacija zasad prikazuje samo mjerenja DHMZ-a.

## Rezultat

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

**Izvor je EUMETNET OPERA.** I odgovor i [službena dokumentacija](https://eumetnet.github.io/openradardata-documentation/1-ORD-API-overview/) za kompozite navode [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Za prerađenu kartu treba označiti reprojekciju, bojanje i druge promjene. Sirove datoteke nisu u repozitoriju. Za prijedlog integracije pogledaj [plan razvoja](../ROADMAP.md).
