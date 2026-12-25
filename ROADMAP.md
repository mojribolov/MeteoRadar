# Rašo Weather · sljedeći koraci

## Copernicus 2026 nakon lokalne provjere Pule

- Usporediti luku i rub grada u lokalnom prikazu snimke od 14. kolovoza i u EOX-u 2025 na istoj razini zumiranja. Godište samo po sebi ne povećava razlučivost.
- Za širenje na Istru provjeriti oblačnost, sjene, boje mora i spojeve susjednih snimaka. Za usporedbu s tromjesečnim proizvodom potreban je ovlašteni pristup podacima ili izvorne datoteke. Dosad su potvrđeni metapodaci za tromjesečje i stvarne pločice jednog prolaza.
- Prije odluke o posluživanju izmjeriti veličinu za cijelu Istru, broj zahtjeva po pomicanju i mjesečni promet. Testirati nepotpunu pokrivenost i prijelaz na standardnu kartu. Bez potvrde ne mijenjati hosting. Prije komercijalne uporabe zamijeniti javni EOX 2025 ili ugovoriti licencu uz prethodno odobrenje.

## Provjera na Xiaomi uređaju

- Dodati dvije kopije **Sat i prognoza** s 4 i 7 dana. Provjeriti da se ikone pomiču i nakon zaključavanja i otključavanja, a da se na jednoj kopiji mogu isključiti. Usporediti ponašanje vidljivog widgeta uz uključenu i isključenu štednju baterije nakon osvježavanja.

- Za **Prognozu 4×2** i **Pregled 4×4** provjeriti stane li sedam ikona, uključujući temperature ispod nule, stupnjeve Fahrenheita i duga imena postaja. Provjeriti da nema starog donjeg retka i da se vidi upozorenje kad mjerenje zastari.
- Provjeriti pokrivenost postaja bez odgovarajućeg meteograma. Prije povezivanja dvaju različitih naziva potvrditi identitet mjesta u izvoru. U slučaju nedostupnog dana ostaviti prazninu na grafikonu.

- Instalirati Rašo Weather uz MeteoRadar i potvrditi da svaki widget otvara svoju aplikaciju. Provjeriti prikaz nove ikone i naziva sa slovom š. Ispitati upotrebu bočnog izbornika za promjenu omiljene postaje.
- Usporediti satne vjerojatnosti s DHMZ-om te na zaslonu uređaja provjeriti ikone kod dugih naziva i povećanog fonta.
- Pomaknuti prognozu preko ponoći. Provjeriti datum, detalje sata i odvojeni prikaz regionalne prognoze, uključujući tamnu temu i povećani font. Provjeriti pauzu i nastavak radara prije i nakon promjene orijentacije. Prelaskom na puni zaslon na Androidu GIF može krenuti od prvog kadra.
- Za postaje bez meteograma zadržati jasnu poruku. Ako se proširi pretraga na mjesta bez meteorološke postaje, odvojiti lokaciju modela od mjesta mjerenja.
- Instalirati testni APK na Xiaomi 15 Ultra. Provjeriti obje teme, četiri kartice i povratak iz postavki nakon odbijene ili približne lokacije.
- Dodati svih šest widgeta pa drugu kopiju malog widgeta s drugom postajom. Promijeniti veličinu i prozirnost. Usporediti vrijeme, mjerne jedinice, lokacije i klik na radar s podacima u aplikaciji.
- Provjeriti rad bez veze i nakon ponovnog pokretanja. Pratiti vrijeme osvježavanja nekoliko sati uz zaključan zaslon i uštedu baterije. Zabilježiti verziju HyperOS-a, veličinu mreže i eventualna kašnjenja. [Upute](plugins/widgets/README.md)
- Provjeriti mjerenja preko stvarne mobilne mreže, Wi-Fi-ja i IPv6. Usporediti nekoliko stanica s meteo.hr za isti termin.
- U izborniku widgeta provjeriti šest različitih prikaza, osobito nakon nadogradnje. Na novom widgetu testirati automatski izbor, približnu lokaciju, odbijeno dopuštenje i ručni odabir. Na prikazu **Sat i prognoza** provjeriti čitljivost svih sedam dana na mreži 4×3 pri 55 % i 100 % prozirnosti.

## Interaktivna karta Hrvatske i Europe

U 0.3.0 ugrađena je [OPERA](docs/OPERA.md) s Leafletom. Na Xiaomi uređaju provjeriti povećavanje s dva prsta, pomicanje tijekom animacije, vremensku traku, okretanje zaslona te brzinu prve reprodukcije preko mobilne mreže. Provjeriti da zatvaranje karte prekida dohvat i da se DHMZ GIF može ponovno otvoriti bez veze.

- Mjeriti potrošnju radne memorije pri prikazu cijele Europe. Razmotriti manje pregledne razine COG-a za udaljena mjerila nakon provjere načina uzorkovanja i kvalitete.
- U 0.8.0 na Xiaomi 15 Ultra usporediti Pulu na razinama 8, 11 i 13 sa širom slikom Istre i Hrvatske. Usporediti satelitsku, standardnu i tamnu podlogu. Nakon promjene podloge provjeriti postaju, vremensku traku, boje oborina, prozirnost i spremljeni odabir nakon izlaska. Ponoviti uz uključenu štednju podataka i izmjeriti mrežni promet na stvarnom WebViewu.
- Prije šire distribucije provjeriti promet prema javnim servisima EOX i OSM. Za novije snimke ili Esri ponovno provjeriti prava, naplatu i odobrenje vlasnika. Za eventualni prelazak na izvorni MapLibre zadržati razdvojen dohvat OPERA-e, oznake nedostupnosti i ispravnu atribuciju.
- U 0.5.0 provjeriti prijelaz s OPERA-e na DWD ICON-EU preko ponoći. Mjeriti koliko traje dohvat kadra na mobilnoj mreži i koliko često izvor privremeno odbija zahtjev. Provjeriti prikaz satelita i izbor standardne karte u slojevima.

## Opcija za MyDataKnox

Mobilna verzija izravno dohvaća službene izvore. Ako se pokažu česti prekidi ili mnogo istih zahtjeva, prvo testirati mali PHP servis na izdvojenoj razvojnoj adresi. Za poznate nazive koristiti zatvoren popis HTTPS izvora, vremenska ograničenja, granicu veličine, zaključavanje po izvoru, provjeru sadržaja i atomsku zamjenu. Vraćati izvorno vrijeme, ETag, vrijeme posljednjeg uspjeha i oznaku zastarjelosti. Ne primati proizvoljne URL-ove ni GPS. Dovoljno je zadržati posljednju ispravnu kopiju svake datoteke.

Prostor od 50 GB ne govori koliko su procesorskog vremena, prometa i pozadinskih procesa dopušteni. Posebno provjeriti podršku za cron i geografske biblioteke prije obrade europskih podataka. Poslužitelj nije postavljen.

## Nakon provjera

- Obavijesti uključiti samo na traženje, po područjima i razini opasnosti. Za CAP primijeniti identifier, references, update, cancel i expires kako ne bi bilo duplikata ili isteklih poruka. Push zahtijeva odvojenu odluku o infrastrukturi, dozvolama i zaštiti uređajnih tokena.
- Provjeriti iOS izgradnju na macOS-u, dozvole, animaciju i spremanje. Za iOS widgete koristiti WidgetKit.
- Prije javne objave provjeriti radni naziv, licencu za način distribucije slika, pristupačnost, privatnost, potpis, politike trgovine i aktualne verzije SDK-a. Objavu posebno odobrava vlasnik.
