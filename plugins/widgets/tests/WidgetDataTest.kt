package hr.rasodigital.rasoweather.widgets

import java.io.File

/**
 * JVM-only regression checks. Fragments are from DHMZ, 23 and 24 Dec 2026.
 * This directory is never copied into the Android app by the Expo plugin.
 */
fun main(args: Array<String>) {
    val now = format("dd.MM.yyyy H:mm").parse("23.12.2026 10:57")!!.time
    val current = """<Hrvatska>
        <DatumTermin><Datum>23.12.2026</Datum><Termin>10</Termin></DatumTermin>
        <Grad autom="0"><GradIme>Zagreb-Maksimir</GradIme><Podatci>
        <Temp>  5.1</Temp><Vlaga>99</Vlaga><Vrijeme>pretežno oblačno</Vrijeme>
        </Podatci></Grad>
        <Grad autom="1"><GradIme>Bosiljevo</GradIme><Podatci>
        <Temp>2.7</Temp><Vlaga>0</Vlaga><VjetarBrzina> 0.8</VjetarBrzina>
        </Podatci></Grad></Hrvatska>"""
    val snapshot = parseFeed(Feed.CURRENT, current, now)
    check(now - snapshot.published == 57 * MINUTE)
    check(snapshot.stations["Bosiljevo"]?.humidity == null)
    check(snapshot.stations["Bosiljevo"]?.wind == 0.8)
    check(snapshot.stations["Zagreb-Maksimir"]?.temperature == 5.1)
    check(snapshot.stations["Zagreb-Maksimir"]?.symbol == null)
    val morning = """<Hrvatska>
        <DatumTermin><Datum>24.12.2026</Datum><Termin>06</Termin></DatumTermin>
        <Grad autom="0"><GradIme>Bednja</GradIme><Lat>46.233</Lat><Lon>15.983 </Lon>
        <Podatci><Temp> -2.2</Temp><Vrijeme>pretežno vedro</Vrijeme>
        <VrijemeZnak>2n</VrijemeZnak></Podatci></Grad></Hrvatska>"""
    val next = format("dd.MM.yyyy H:mm").parse("24.12.2026 6:10")!!.time
    val bednja = parseFeed(Feed.CURRENT, morning, next).stations.getValue("Bednja")
    check(bednja.latitude == 46.233 && bednja.longitude == 15.983)
    check(bednja.symbol == WeatherSymbol(2, true))
    val bad = morning.replace("2n<", "43n<").replace("46.233", "90.0").replace("15.983", "-30.0")
    val invalid = parseFeed(Feed.CURRENT, bad, next).stations.getValue("Bednja")
    check(invalid.symbol == null && invalid.latitude == null && invalid.longitude == null)
    check(invalid.temperature == -2.2)

    val today = """<VW><metadata><datatime>231226</datatime></metadata>
        <section><param name="datum" value="231226"/>
        <station name="Zagreb"><param name="Tmn" value="3"/><param name="Tmx" value="8"/></station>
        </section></VW>"""
    val outlook = """<VW><metadata><datatime>231226</datatime></metadata><section>
        <station name="hr.izgledi:Kopno2"><param name="datum" value="251226"/>
        <param name="vrijeme" value="12"/>
        <param name="Tmn" value="3"/><param name="Tmx" value="9"/></station></section></VW>"""
    check(parseFeed(Feed.TODAY, today, now).forecast["Zagreb/231226"] == Temperatures(3.0, 8.0))
    check(parseFeed(Feed.OUTLOOK, outlook, now).forecast["Kopno/251226"] == Temperatures(3.0, 9.0, WeatherSymbol(12, false)))
    val unknown = outlook.replace("value=\"12\"", "value=\"-\"")
    check(parseFeed(Feed.OUTLOOK, unknown, now).forecast["Kopno/251226"] == Temperatures(3.0, 9.0))

    val cap = """<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
        <sent>2026-12-22T08:47:00+01:00</sent><status>Actual</status><msgType>Alert</msgType><scope>Public</scope>
        <info><language>hr</language><event>Žuto upozorenje za vjetar</event><severity>Moderate</severity>
        <onset>2026-12-23 15:00:00+01:00</onset><expires>2026-12-23 23:59:59+01:00</expires>
        <area><areaDesc>Kvarner i Kvarnerić</areaDesc></area></info></alert>"""
    val alert = parseFeed(Feed.CAP, cap, now).alerts.single()
    check(alert.area == "Kvarner i Kvarnerić" && alert.until > alert.from && alert.from > now)
    check(parseFeed(Feed.CAP, cap.replace(">Alert<", ">Cancel<"), now).alerts.isEmpty())
    check(runCatching { parseFeed(Feed.CAP, cap.replace("Public", "Private"), now) }.isFailure)
    check(runCatching { parseFeed(Feed.CURRENT, current, now - 120 * MINUTE) }.isFailure)
    for (feed in Feed.entries.filterNot { it == Feed.RADAR }) {
        for (error in listOf("<html/>", "<!DOCTYPE a>$current", "<Hrvatska/>")) {
            check(runCatching { parseFeed(feed, error, now) }.isFailure)
        }
        // Optionally check full local DHMZ downloads as well.
        args.firstOrNull()?.let { directory ->
            val file = File(directory, feed.url.substringAfterLast('/'))
            val result = parseFeed(feed, file.readText())
            println("$feed: ${result.stations.size} stations, ${result.forecast.size} forecasts, ${result.alerts.size} alerts")
        }
    }
    println("Widget parser OK")
}
