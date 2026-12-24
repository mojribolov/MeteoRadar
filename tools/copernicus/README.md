# Satelitska podloga za Pulu iz tromjesečnog mozaika

Alat lokalno priprema statičnu kartu. Ne mijenja aplikaciju, ne otvara račun i ništa ne objavljuje. Oblačnost na vremenskoj traci Meteosata i radarska mjerenja zasebni su slojevi.

## Izvor i ograničenja

[Copernicus Data Space, STAC 33TVK](https://stac.dataspace.copernicus.eu/v1/collections/sentinel-2-global-mosaics/items/Sentinel-2_mosaic_2026_Q3_33TVK_0_0) za Pulu sadrži mozaik Sentinel-2 L3 od 1. srpnja do 30. rujna 2026., objavljen 21. listopada 2026. [Proizvod](https://dataspace.copernicus.eu/news/2023-11-28-quarterly-cloudless-sentinel-2-mosaics-available-data-collections-and-copernicus) kombinira više opažanja. Optička razlučivost ostaje 10 m. Pri izradi i prikazu navedi **Contains modified Copernicus Sentinel data (2026)** i [izvor](https://dataspace.copernicus.eu/terms-and-conditions).

Provjera 24. prosinca 2026. potvrdila je javni STAC zapis, raspored pločica i veličine datoteka. Za pristup pikselima preko OData potreban je ovlašteni pristup. Bez prijave je čitanje plavoga kanala vratilo HTTP 401. Stvarni pikseli tromjesečnog proizvoda u toj provjeri nisu preuzeti. Izrada JPEG-ova i provjera rupa u podacima testirane su sintetskim rasterima koji se brišu nakon testa.

## Priprema i provjera bez prijave

Iz korijena projekta uz Python 3.12 pokreni sljedeće naredbe.

```bash
python3 -m venv tools/copernicus/.venv
source tools/copernicus/.venv/bin/activate
python -m pip install -r tools/copernicus/requirements.txt
python tools/copernicus/tiles.py plan
python tools/copernicus/test_tiles.py -v
CHECK_STAC=1 python tools/copernicus/test_tiles.py -v
```

`plan` provjerava identitet proizvoda, razdoblje, projekciju i naziv svakog izvora prema službenom katalogu. Zadana granica u stupnjevima je `--bbox 13.79 44.82 13.93 44.92`, redom zapad, jug, istok i sjever. Za navedeni izrez u cijelosti u izvornu mrežu stane najviše 80 pločica.

| Razina | Geometrijski kandidati |
| --- | ---: |
| 0 do 10 | 0 |
| 11 | 2 |
| 12 | 6 |
| 13 | 16 |
| 14 | 56 |

Broj gotovih pločica ovisi o dostupnosti piksela. Uz pretpostavljenih 10 do 40 kB po JPEG-u, 80 pločica zauzelo bi oko 0,8 do 3,2 MB. Stvarna veličina po završetku piše u `jpegBytes`. Četiri ulaza prema STAC-u ukupno zauzimaju 420 437 408 bajtova. Cijeli ZIP proizvoda uključuje i druge datoteke pa je veći.

## Izrada

Jedna je mogućnost koristiti već raspakirani proizvod. Ulaz je izvorna mapa s točnim ID-om te neizmijenjenim datotekama `B04.tif`, `B03.tif`, `B02.tif` i `observations.tif`. Za provjeru metapodataka i dalje je potreban internet.

```bash
python tools/copernicus/tiles.py build \
  --input "$HOME/Downloads/Sentinel-2_mosaic_2026_Q3_33TVK_0_0" \
  --min-zoom 13 --max-zoom 14 --output /tmp/pula-2026-q3
```

Druga mogućnost koristi kratkotrajni [CDSE pristupni token](https://documentation.dataspace.copernicus.eu/APIs/Token.html) na računalu koje priprema pločice. U Bashu ga unesi u skriveni upit. Nikad ga ne stavljaj u aplikaciju, argumente procesa, datoteke ili Git. Alat ga šalje samo na unaprijed zadani HTTPS poslužitelj CDSE za preuzimanje izvornih kanala. Ne prati preusmjeravanja. Privremene izvorne datoteke uklanja po završetku.

```bash
(
  read -rsp 'CDSE pristupni token ' CDSE_TOKEN
  export CDSE_TOKEN
  python tools/copernicus/tiles.py build --output /tmp/pula-2026-q3
)
```

Odaberi samo jednu naredbu za isti izlaz. Izlazna mapa mora biti nova. Ako usluga zahtijeva drugačiju prijavu ili preusmjeravanje, preuzmi originalni ZIP preko ovlaštenog sučelja i upotrijebi prvu mogućnost.

## Ugradnja

Datoteke su oblika `{z}/{x}/{y}.jpg`, XYZ u EPSG:3857, 256 × 256 piksela. Ulazi se provjeravaju prema veličini, broju kanala, tipu, projekciji i položaju mreže. Za svaki izrez provjerava se maska svih RGB pojaseva i broj opažanja na izvornoj mreži, uključujući rub potreban za interpolaciju. Nedostaje li i jedan potreban piksel, pločica se preskače. Nakon reprojekcije primjenjuje se stalni faktor iz [primjera CDSE-a](https://documentation.dataspace.copernicus.eu/Data/Others/Sentinel2_Mosaic_access.html), bez pojedinačne prilagodbe kontrasta po pločici.

`manifest.json` sadrži izvor, razdoblje, traženo područje, mjerilo i popis dostupnih putanja u `tiles`. Za prikaz se osloni na popis, a ne na pravokutnik ili procjenu broja pločica. Van pokrivenosti ostavi postojeću podlogu. Za pregled države na manjim mjerilima trebalo bi obraditi susjedne granule istog tromjesečja. Ovaj je alat ograničen na jednu granulu i ne tvrdi da pokriva cijelu Hrvatsku.

## Lokalna provjera u radaru

Ako nemaš pristup mozaiku, [izradi stvarni izrez iz jednog prolaza](SCENE.md) bez prijave. Nakon `npm ci` iz korijena projekta otvori jednu od dviju pripremljenih mapa.

```bash
node scripts/copernicus-preview.cjs /tmp/pula-2026-08-14
# Ili nakon izrade tromjesečnog mozaika
node scripts/copernicus-preview.cjs /tmp/pula-2026-q3
```

Otvori [lokalni pregled](http://127.0.0.1:4174/) i zaustavi ga s Ctrl+C. Karta kreće na razini 13 u Puli. Poslužitelj sluša samo lokalno i poslužuje isključivo pločice navedene u manifestu. Ne prihvaća sintetske podatke. Rana provjera koristi isti kod karte kao aplikacija, sa zasebnom konfiguracijom u memoriji. Standardna karta i meteorološki slojevi i dalje koriste mrežu. U slučaju nedostupne pločice uključuje se standardna karta. Osvježi stranicu za povratak u Pulu, a po potrebi u slojevima odaberi satelitsku kartu.

Ova provjera ne pokreće Metro i ne mijenja generirani HTML aplikacije. U testnom APK-u koristi se isključivo EOX 2025 za satelitsku podlogu.
