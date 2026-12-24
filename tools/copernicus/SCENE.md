# Pula iz jednog prolaza satelita 14. kolovoza 2026.

Alat `scene.py` koristi [Sentinel-2A L2A, 33TVK](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_33TVK_20260814_1_L2A) od 14. kolovoza 2026. u 10:08 UTC. [Tromjesečni mozaik](README.md) zaseban je proizvod razine L3. Datum iz ovog primjera vrijedi za jedan prolaz. Udio oblaka od 0,003852 % iz kataloga odnosi se na cijeli prizor.

Nakon [instalacije ovisnosti](README.md#priprema-i-provjera-bez-prijave) iz korijena projekta pokreni naredbu s novom izlaznom mapom.

```bash
python tools/copernicus/scene.py --output /tmp/pula-2026-08-14
```

[Earth Search i javni COG](https://registry.opendata.aws/sentinel-2-l2a-cogs/) dostupni su bez prijave. Rasterio čita samo dio datoteke `TCI.tif` u prirodnim bojama pomoću HTTP Range zahtjeva. Alat provjerava datum, izvor, kanale i mrežu od 10 m. Izvoz se prekida ako izrez nije pokriven ili nedostaju podaci.

Za granice 13,79° do 13,93° E i 44,82° do 44,92° N alat zapisuje cijele XYZ pločice koje presijecaju izrez. Izlaz sadrži 16 pločica na z13 i 56 na z14 u formatu JPEG 256 × 256, EPSG:3857, te `manifest.json`. Zumiranje iznad razlučivosti snimke ne daje nove detalje. Program ne prenosi podatke na hosting.

Uz prikaz navedi **Contains modified Copernicus Sentinel data (2026)** i [izvorne uvjete](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). Obrada obuhvaća izrez, promjenu projekcije, bilinearnu interpolaciju i JPEG kompresiju.

## Izvanmrežni pregled

Iz korijena projekta s instaliranim ovisnostima pokreni naredbu za novu izlaznu datoteku.

```bash
node tools/copernicus/export.cjs /tmp/pula-2026-08-14 /tmp/Pula-Sentinel-2-2026-08-14.html
```

HTML uključuje Leaflet, licencu i sve pločice razine 14 za lokalno zumiranje i pomicanje. Otvori datoteku u pregledniku. Sadržaj je ograničen na područje snimke. Taj prikaz nema trenutne meteorološke podatke. Za provjeru uz OPERA-u koristi [lokalni pregled radara](README.md#lokalna-provjera-u-radaru).
