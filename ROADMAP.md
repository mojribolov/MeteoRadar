# Sljedeći koraci

## Provjera na Xiaomi uređaju

- Nadograditi 0.1.0 na 0.2.0 bez uklanjanja aplikacije. Provjeriti da su odabrana postaja, jezik i postavke widgeta zadržani.
- Pomaknuti prognozu preko ponoći. Provjeriti datum, detalje sata i odvojeni prikaz regionalne prognoze, uključujući tamnu temu i povećani font. Provjeriti pauzu i nastavak radara prije i nakon promjene orijentacije. Prelaskom na puni zaslon na Androidu GIF može krenuti od prvog kadra.
- Za postaje bez meteograma zadržati jasnu poruku. Ako se proširi pretraga na mjesta bez meteorološke postaje, odvojiti lokaciju modela od mjesta mjerenja.


- Instalirati testni APK na Xiaomi 15 Ultra. Provjeriti obje teme, četiri kartice i povratak iz postavki nakon odbijene ili približne lokacije.
- Dodati svih pet widgeta pa drugu kopiju malog widgeta s drugom postajom. Promijeniti veličinu i prozirnost. Usporediti vrijeme, mjerne jedinice, lokacije i klik na radar s podacima u aplikaciji.
- Provjeriti rad bez veze i nakon ponovnog pokretanja. Pratiti vrijeme osvježavanja nekoliko sati uz zaključan zaslon i uštedu baterije. Zabilježiti verziju HyperOS-a, veličinu mreže i eventualna kašnjenja. [Upute](plugins/widgets/README.md)
- Provjeriti mjerenja preko stvarne mobilne mreže, Wi-Fi-ja i IPv6. Usporediti nekoliko stanica s meteo.hr za isti termin.

## Interaktivna karta Hrvatske i Europe

[EUMETNET OPERA](https://www.eumetnet.eu/observations/weather-radar-network/) nudi kompozite preko [MeteoGate ORD](https://eumetnet.github.io/openradardata-documentation/2-ORD-API-discovering-and-accessing-data/). Dokumentacija navodi 24-satnu predmemoriju i kompozite u formatima ODIM HDF5 i Cloud Optimized GeoTIFF pod CC BY 4.0. Za podatke pojedinih radara provjeriti iznimke u metapodacima.

[Provjera stvarne OPERA datoteke](docs/OPERA.md) potvrdila je da se sve 64 provjerene postaje nalaze unutar mreže. Za ponavljanje pokusa treba čitati [metapodatke kompozita](https://api.meteogate.eu/eu-eumetnet-weather-radar/collections/observations/locations/0-20010-0-OPERA) za nedavni UTC interval, method=comp i standard_name=RATE. RATE označava procjenu trenutačne jačine kiše. ACRR predstavlja akumulaciju, a DBZH reflektivnost. Za svaki kadar provjeriti jedinice, projekciju, oznake nedostajućih piksela, pokrivenost i kašnjenje. Prazan odgovor ne znači da je suho.

1. Na razvojnom računalu izmjeriti veličinu, vrijeme obrade i pokrivenost Hrvatske. Pripremiti malu količinu prozirnih rasterskih pločica za točno određene termine. Zadržati izvor, oznaku licence i opis prerade.
2. Spojiti sučelje RadarLayers iz src/radar/source.ts na MapLibre. Omogućiti pomicanje, zumiranje, lokaciju uz privolu, vremensku traku, pauzu, pokretanje i promjenu prozirnosti. Osigurati dopušten besplatni izvor osnovne karte prije ugradnje.
3. Ograničiti broj unaprijed učitanih kadrova i osvježavati samo vidljivo područje. Zaustaviti animaciju u pozadini. Prikazati rupe u pokrivenosti i vrijeme stvarnog mjerenja. Zadržati DHMZ GIF za slučaj pogreške.

OPERA je izvor opažanja. Prognozirano kretanje oborine čeka zaseban izvor ili model s provjerenom kvalitetom i jasno označenim početkom prognoze.

## Opcija za MyDataKnox

Mobilna verzija izravno dohvaća službene izvore. Ako se pokažu česti prekidi ili mnogo istih zahtjeva, prvo testirati mali PHP servis na izdvojenoj razvojnoj adresi. Za poznate nazive koristiti zatvoren popis HTTPS izvora, vremenska ograničenja, granicu veličine, zaključavanje po izvoru, provjeru sadržaja i atomsku zamjenu. Vraćati izvorno vrijeme, ETag, vrijeme posljednjeg uspjeha i oznaku zastarjelosti. Ne primati proizvoljne URL-ove ni GPS. Dovoljno je zadržati posljednju ispravnu kopiju svake datoteke.

Prostor od 50 GB ne govori koliko su procesorskog vremena, prometa i pozadinskih procesa dopušteni. Posebno provjeriti podršku za cron i geografske biblioteke prije obrade europskih podataka. Poslužitelj nije postavljen.

## Nakon provjera

- Obavijesti uključiti samo na traženje, po područjima i razini opasnosti. Za CAP primijeniti identifier, references, update, cancel i expires kako ne bi bilo duplikata ili isteklih poruka. Push zahtijeva odvojenu odluku o infrastrukturi, dozvolama i zaštiti uređajnih tokena.
- Provjeriti iOS izgradnju na macOS-u, dozvole, animaciju i spremanje. Za iOS widgete koristiti WidgetKit.
- Prije javne objave provjeriti radni naziv, licencu za način distribucije slika, pristupačnost, privatnost, potpis, politike trgovine i aktualne verzije SDK-a. Objavu posebno odobrava vlasnik.
