# Izvori podataka i obrada

**Izvor: DHMZ, Državni hidrometeorološki zavod.** Sve navedene adrese odgovorile su s HTTP 200 pri provjeri 23. prosinca 2026. oko 10.58 po zagrebačkom vremenu. Provjerena je struktura svih deset XML datoteka i animiranog GIF-a. Brojevi ispod opisuju tu provjeru i mogu se promijeniti.

## Dozvole i radar

[Službeni katalog XML podataka](https://meteo.hr/proizvodi.php?section=podaci&param=xml_korisnici) dopušta izravan pristup i preuzimanje navedenih XML datoteka uz navođenje DHMZ-a. Katalog upućuje na [Otvorenu dozvolu RH](https://data.gov.hr/otvorena-dozvola). MeteoRadar parsira službene vrijednosti, povezuje ih po nazivu postaje, preračunava mjerne jedinice te skraćuje opise i prevodi dio sučelja. DHMZ nije autor aplikacije.

GIF nije posebno naveden u katalogu XML-a. [Opći uvjeti DHMZ-a](https://meteo.hr/o_nama.php?section=naslovnica&param=uvjeti) dopuštaju ponovnu uporabu objavljenih podataka i informacija uz obveznu oznaku „Izvor: DHMZ”. Na toj stranici nema zasebne odredbe o GIF-u. Zadržati izvorni prikaz, legendu, vrijeme i atribuciju. Prije eventualne javne distribucije preko vlastitog poslužitelja ponovno provjeriti uvjete za slike i način preuzimanja.

[Animirani kompozit](https://vrijeme.hr/anim_kompozit.gif) pri provjeri je imao 720 × 751 piksela i 29 okvira, uključujući djelomične kadrove. [DHMZ-ov opis radara](https://meteo.hr/podaci.php?section=podaci_mjerenja&param=radari&el=kompozit&acto=anim) navodi mjerenja svakih pet minuta. Radar prikazuje procjenu intenziteta oborine pri tlu u mm/h. Vrijeme na snimci označava početak mjerenja. HTTP zaglavlje Last-Modified označava promjenu datoteke. Vrijeme preuzimanja opisuje samo osvježavanje lokalne kopije. Iz tih slika aplikacija ne predviđa kretanje oborine.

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
- Aplikacija čuva posljednji valjani XML i vrijeme preuzimanja zasebno za svaki izvor. Pogreška jednog izvora ne briše ostale podatke. Ako je pohrana onemogućena, preuzeti podaci ostaju u memoriji do zatvaranja.
- Pri automatskom osvježavanju između dohvata pojedinog izvora prolazi najmanje 10 minuta za CAP, 15 za hrvatske postaje, 30 za Europu i UV, 45 za današnju prognozu, a 60 za preostale XML datoteke. Ručno osvježavanje preskače taj razmak. Istodobno se izvršava do pet zahtjeva s rokom od deset sekundi po zahtjevu.
- Pragovi starosti su dva sata za Hrvatsku i UV, četiri sata za Europu, 15 sati za more, 26 sati za snijeg i 27 sati za oborinu. Termin više od pet minuta u budućnosti također je sumnjiv. Prognoze stare više od 12 sati od preuzimanja ili izdane prije današnjeg dana označene su zastarjelima. Istekli dani se izostavljaju.
- Upozorenja se smatraju nepouzdanima nakon 30 minuta bez novog dohvata, ako nema valjane poruke ili je poruka starija od 48 sati. Nakon ponoći stara poruka bez važećih upozorenja ne može potvrditi stanje novoga dana.
- Sat se za hrvatske postaje računa prema sadašnjem europskom pravilu ljetnog i zimskog vremena. U slučaju dvostrukog sata pri povratku na zimsko vrijeme lokalni zapis bez vremenske zone tumači se kao raniji od dva moguća termina.

Automatske provjere su u `tests/data.test.ts`. Mali XML primjeri u testovima nikad se ne učitavaju u aplikaciji.

## Ponovna provjera izvora

Nakon instalacije ovisnosti naredba `node --import tsx tests/data-live.ts` preuzima i parsira svih deset XML datoteka te provjerava zaglavlje, dimenzije i oznaku ponavljanja GIF-a. Broj uz izvor označava ukupan broj zapisa, pa CAP uključuje oba jezika. Skripta ispisuje pogreške po izvoru. Ne zapisuje datoteke. Za ručnu provjeru već preuzetih datoteka dodati putanju do mape na kraj naredbe. U razvojnim okruženjima s proxyjem Node 24 podržava dodatnu opciju `--use-env-proxy`.
