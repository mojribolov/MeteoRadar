# Povijest izmjena

## Rašo Weather 0.8.0, testna verzija od 25. prosinca 2026.

- Vlastiti naziv, ikona i zaseban paket omogućuju usporednu instalaciju s MeteoRadarom. Izvorni identifikator postaje i vrijeme mjerenja ostaju uz korisnikov odabir.
- Početni zaslon ima ilustrirani krajolik prilagođen vremenu i dobu dana te odvojene kartice za satnu prognozu, vjerojatnost oborine i smjer vjetra. Izbornik prikazuje omiljene postaje, temperaturu i vrijeme mjerenja.
- Na vremenskoj traci označen je zadnji radarski termin. Tipka za povratak na zadnje mjerenje dostupna je i pri pregledu satelita, povijesti i modela.
- Svih šest widgeta ima novi izgled i odvojene poveznice za otvaranje aplikacije. Pri postavljanju se može pregledati odabrana tema, prozirnost i raspored prognoze.
- Postojeći izvori vremena i uvjeti korištenja satelitske podloge EOX 2025 ostaju isti.

## 0.7.0, testna verzija od 24. prosinca 2026.

- Satelitska karta učitava mozaik EOX 2025. Godina, atribucija i uvjeti dostupni su na karti i u postavkama. Izdanje je za nekomercijalno testiranje.
- Sačuvani su odabir podloge, vremenska traka, animacija, postaje i šest Android widgeta. Provjeren je povratak nakon prekida veze.
- Dodani su zasebni alati za izradu i provjeru pločica Copernicus 2026 za Pulu. Jedan prolaz satelita može se pregledati bez prijave. Za tromjesečni je mozaik potvrđen katalog. Preuzimanje njegovih izvornih kanala zahtijeva autorizaciju. U APK nisu dodane lokalne pločice ni ključevi.

## 0.6.0, testna verzija od 24. prosinca 2026.

- U slojevima radara može se odabrati satelitska, standardna ili tamna karta. Odabir se čuva na uređaju. Na istom mjestu ostaju postaja, odabrano vrijeme i prozirnost oborine.
- Satelitska podloga koristi Sentinel-2 iz 2016. preko EOX-a. Pri najvećem povećanju više se ne rasteže NASA Blue Marble s razine 8 na 13. Granice NASA GIBS prikazuju se do svoje izvorne razine 9.
- Na gušćim zaslonima karta dohvaća detaljnije pločice. Standardna i tamna koriste iste slike. Pri štednji podataka ili na 2G vezi koristi se osnovna gustoća ako preglednik to može prepoznati.
- Provjere obuhvaćaju Hrvatsku, Istru, Pulu, prijelaz na standardnu podlogu nakon greške i povratak na spremljeni izbor. Esri nije uključen.

## 0.5.0, testna verzija od 24. prosinca 2026.

- Widgeti Sat i prognoza, Prognoza i Pregled imaju neovisan izbor četiri ili sedam dana. Vraćen je prikaz četiriju većih ikona ispod temperatura na widgetu sa satom. Svaka kopija pamti svoju postaju, broj dana i postavku animacije.
- Za 28 vremenskih simbola dodana su četiri kadra. Pokretač ih prikazuje lokalno, uz mogućnost statičnog prikaza.
- Karta prikazuje reljef, postaje DHMZ-a, animirane ikone i temperature, smjer vjetra, europski radar do 24 sata unatrag te odvojen prikaz satelita. U slojevima se može vratiti prikaz ulica.
- Vremenska traka razlikuje radarska mjerenja svakih 15 ili 30 minuta od satne prognoze DWD ICON-EU do 72 sata unaprijed. Dostupnost ovisi o izdanju i izvoru. Dodana je provjera boja službene legende, datuma i kartografskih podataka.

## 0.4.0, testna verzija od 24. prosinca 2026.

- Prognoza po danima i grafikon obuhvaćaju sedam datuma. Dodirom dana sa zvjezdicom prikazuju se termini DHMZ-ova modela koji određuju raspon temperatura. Kad podataka nema, dan ostaje na svojem mjestu.
- Sedam dana prikazuju i widgeti Sat i prognoza, Prognoza i Pregled. Novi skup vektorskih ikona razlikuje dnevne i noćne uvjete. Pregledi u izborniku koriste iste crteže.
- Uklonjen je stalni red s izvorom, vremenom mjerenja i područjem. Upozorenja o starim ili nedostupnim podacima prikazuju se uz naziv postaje. Radarska snimka zadržava svoju oznaku vremena.
- Aplikacija čita staru satnu predmemoriju i dopunjava je nakon povezivanja. Widgeti samostalno čitaju komprimirani XML i dijele lokalno spremljene dnevne raspone. Dodane su provjere prijelaza u novu godinu, nedostajućih termina, dostupnosti sedmog dana i prikaza svih šest widgeta.

## 0.3.0, testna verzija od 24. prosinca 2026.

- Interaktivni radar prikazuje stvarne europske kompozite OPERA na karti OpenStreetMap. Dodani su pomicanje i zumiranje, povratak na postaju, do devet termina, reprodukcija, prozirnost, legenda i prikaz bez donje navigacije. Nacionalni DHMZ GIF ostaje u zasebnom prikazu.
- Dodan je Android widget **Sat i prognoza 4×3**. Vrijeme i datum osvježava sustav, a mjerenja i regionalne prognoze dolaze iz DHMZ-a. Svih šest widgeta dobilo je zasebne prikaze u izborniku.
- Novi widget automatski bira najbližu dostupnu postaju uz dopuštenje. Ručno spremljena postaja ostaje pri ponovnom uređivanju. Prvi ulazak u Lokacije nakon nove instalacije također traži najbližu postaju. Ispravljen je oštećeni znak u nazivu postaje NP Plitvička jezera.
- Dodane su provjere stvarnih radarskih podataka, projekcije, komprimiranih piksela, pogrešaka pri učitavanju i automatskog odabira lokacije.

## 0.2.0, testna verzija od 24. prosinca 2026.

- Preuređen je početni zaslon. Zaglavlje ostaje vidljivo i nakon pomicanja prikazuje naziv postaje. Pretraga, omiljene postaje, dijeljenje mjerenja i prečac za radar nalaze se uz trenutačno vrijeme.
- Dodana je pomična traka za do 48 sati iz DHMZ-ovih meteograma. Dodir termina prikazuje prognozu, vjerojatnost oborine, smjer vjetra kad je dostupan i vrijeme objave. Izostavljaju se termini bez temperature. Uvedena je zasebna predmemorija prognoze za svako otvoreno mjesto.
- Dnevne prognoze prikazuju se u stupcima i na grafikonu regionalnih minimuma i maksimuma. Dodane su obližnje hrvatske postaje te izračun izlaska i zalaska Sunca i Mjeseca.
- Prikaz radara koristi cijelu širinu kartice. Animacija se može zaustaviti i nastaviti na Androidu i u preglednicima s podrškom za ImageDecoder. Zadržani su statični prikaz, povećanje i pomicanje slike. Boje svih pet Android widgeta i njihova izbornika prate novo sučelje.
- Dodani su testovi parsiranja meteograma, ponovljenog sata, predmemorije, udaljenosti, smjera vjetra i astronomskih termina. Proširene su provjere u pregledniku i dohvat s izvora uživo.

## 0.1.0, testna verzija od 23. prosinca 2026.

- Postavljena je aplikacija u Expou s TypeScriptom, zajedničkim sučeljem za Android i web te lokalnim dodatkom za Kotlin widgete.
- Dodan je dohvat deset DHMZ XML izvora. Svaki ima vlastiti rok osvježavanja, provjeru strukture i lokalnu kopiju zadnjeg uspješnog odgovora. Očuvane su vremenske oznake mjerenja i odvojene regionalne prognoze.
- Dodani su ručni odabir postaje, GPS uz privolu, omiljene lokacije, hrvatski i engleski, teme, jedinice i prikaz preko cijelog zaslona.
- Dodani su DHMZ-ov animirani kompozit, pregled zadnje slike, povećanje i pomicanje. Pripremljeno je sučelje za zasebne slojeve buduće interaktivne karte.
- Dodano je pet izvornih Android widgeta s odvojenim postavkama. WorkManager obavlja zajedničko osvježavanje. Otvaranje iz widgeta vodi do postaje ili animiranog radara.
- Dodane su naredbe za izgradnju APK-a i AAB-a, lokalni web pregled, izvoz datirane HTML kopije i automatske provjere. Android paket uključuje samo odabrane arhitekture.
- Nakon provjere bez mreže razdvojene su poruke za prazan uređaj i uređaj s prethodnim mjerenjima.
- [Provjeren je OPERA kompozit](docs/OPERA.md) za budući razvoj. Nisu dodani prognostički slojevi, plaćene usluge ili produkcijski poslužitelj.
