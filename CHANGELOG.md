# Povijest izmjena

## 0.1.0, testna verzija od 23. prosinca 2026.

- Postavljena je aplikacija u Expou s TypeScriptom, zajedničkim sučeljem za Android i web te lokalnim dodatkom za Kotlin widgete.
- Dodan je dohvat deset DHMZ XML izvora. Svaki ima vlastiti rok osvježavanja, provjeru strukture i lokalnu kopiju zadnjeg uspješnog odgovora. Očuvane su vremenske oznake mjerenja i odvojene regionalne prognoze.
- Dodani su ručni odabir postaje, GPS uz privolu, omiljene lokacije, hrvatski i engleski, teme, jedinice i prikaz preko cijelog zaslona.
- Dodani su DHMZ-ov animirani kompozit, pregled zadnje slike, povećanje i pomicanje. Pripremljeno je sučelje za zasebne slojeve buduće interaktivne karte.
- Dodano je pet izvornih Android widgeta s odvojenim postavkama. WorkManager obavlja zajedničko osvježavanje. Otvaranje iz widgeta vodi do postaje ili animiranog radara.
- Dodane su naredbe za izgradnju APK-a i AAB-a, lokalni web pregled, izvoz datirane HTML kopije i automatske provjere. Android paket uključuje samo odabrane arhitekture.
- Nakon provjere bez mreže razdvojene su poruke za prazan uređaj i uređaj s prethodnim mjerenjima.
- [Provjeren je OPERA kompozit](docs/OPERA.md) za budući razvoj. Nisu dodani prognostički slojevi, plaćene usluge ili produkcijski poslužitelj.
