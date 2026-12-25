package hr.rasodigital.rasoweather.widgets

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import javax.xml.parsers.DocumentBuilderFactory
import org.w3c.dom.Element

internal const val MINUTE = 60000L
internal fun format(pattern: String, locale: Locale = Locale.US) =
    SimpleDateFormat(pattern, locale).apply {
        isLenient = false
        timeZone = TimeZone.getTimeZone("Europe/Zagreb")
    }

internal fun localDate(days: Int = 0, now: Long = System.currentTimeMillis()): Date =
    Calendar.getInstance(TimeZone.getTimeZone("Europe/Zagreb")).apply {
        timeInMillis = now
        add(Calendar.DAY_OF_MONTH, days)
    }.time

internal data class Reading(
    val temperature: Double?, val humidity: Int?, val wind: Double?, val condition: String,
    val latitude: Double? = null, val longitude: Double? = null, val symbol: WeatherSymbol? = null
)
internal data class WeatherSymbol(val code: Int, val night: Boolean)
internal data class Temperatures(val low: Double, val high: Double, val symbol: WeatherSymbol? = null)
internal data class Alert(
    val language: String, val level: Int, val event: String, val area: String,
    val from: Long, val until: Long
)
internal data class Data(
    val published: Long,
    val stations: Map<String, Reading> = emptyMap(),
    val forecast: Map<String, Temperatures> = emptyMap(),
    val alerts: List<Alert> = emptyList()
)

internal enum class Feed(val url: String, val ttl: Long) {
    CURRENT("https://vrijeme.hr/hrvatska_n.xml", 25),
    TODAY("https://prognoza.hr/prognoza_danas.xml", 90),
    TOMORROW("https://prognoza.hr/prognoza_sutra.xml", 90),
    OUTLOOK("https://prognoza.hr/prognoza_izgledi.xml", 90),
    CAP("https://meteo.hr/upozorenja/cap_hr_today.xml", 15),
    RADAR("https://vrijeme.hr/kompozit-stat.png", 13)
}

private fun Element.nodes(name: String): List<Element> {
    val nodes = getElementsByTagName(name)
    return (0 until nodes.length).map { nodes.item(it) as Element }
}
private fun Element.value(name: String) = nodes(name).firstOrNull()?.textContent?.trim().orEmpty()
private fun String.real(low: Double, high: Double) = trim().toDoubleOrNull()?.takeIf { it in low..high }
private fun String.weatherSymbol(): WeatherSymbol? {
    val code = removeSuffix("n").toIntOrNull()?.takeIf { it in 1..42 } ?: return null
    return WeatherSymbol(code, endsWith("n"))
}
private fun Element.param(key: String) =
    nodes("param").firstOrNull { it.getAttribute("name") == key }?.getAttribute("value")?.trim().orEmpty()

// All feeds use UTF-8. Reject entities and external DTDs before Android's DOM parser.
// Network response size is capped separately. Never replace a good snapshot with an HTML error.
internal fun parseFeed(feed: Feed, xml: String, now: Long = System.currentTimeMillis()): Data {
    require(!xml.contains("<!DOCTYPE", true) && !xml.contains("<!ENTITY", true))
    val root = DocumentBuilderFactory.newInstance().apply {
        isExpandEntityReferences = false
        isValidating = false
    }.newDocumentBuilder().parse(xml.byteInputStream()).documentElement
    return when (feed) {
        Feed.CURRENT -> {
            require(root.tagName == "Hrvatska")
            val date = root.value("Datum").trimEnd('.')
            val time = format("dd.MM.yyyy H").parse("$date ${root.value("Termin")}")!!.time
            require(time <= now + 5 * MINUTE)
            val stations = root.nodes("Grad").associate { item ->
                // This station sometimes arrives with one invalid UTF-8 byte in an otherwise valid document.
                val station = item.value("GradIme").replace("NP Plitvi\uFFFDka jezera", "NP Plitvička jezera")
                station to Reading(
                    item.value("Temp").real(-80.0, 65.0),
                    item.value("Vlaga").toIntOrNull()?.takeIf {
                        it in 1..100 || (it == 0 && item.getAttribute("autom") != "1")
                    },
                    item.value("VjetarBrzina").real(0.0, 150.0),
                    item.value("Vrijeme").takeUnless { it == "-" }.orEmpty(),
                    item.value("Lat").real(42.0, 47.0),
                    item.value("Lon").real(13.0, 20.0),
                    item.value("VrijemeZnak").weatherSymbol()
                )
            }
            require(stations.isNotEmpty() && "" !in stations && stations.values.any { it.temperature != null })
            Data(published = time, stations = stations)
        }
        Feed.CAP -> {
            require(root.tagName == "alert" && root.value("status") == "Actual")
            require(root.value("scope") == "Public" && root.value("msgType") in listOf("Alert", "Update", "Cancel"))
            val time = format("yyyy-MM-dd HH:mm:ssXXX")
            fun epoch(raw: String) = time.parse(raw.replace('T', ' '))!!.time
            val sent = epoch(root.value("sent"))
            require(sent <= now + 5 * MINUTE)
            if (root.value("msgType") == "Cancel") return Data(published = sent)
            val alerts = root.nodes("info").flatMap { item ->
                val lang = item.value("language").take(2)
                if (lang != "hr" && lang != "en") return@flatMap emptyList()
                val event = item.value("event")
                val level = listOf("Minor", "Moderate", "Severe", "Extreme").indexOf(item.value("severity"))
                val from = epoch(item.value("onset").ifEmpty { item.value("effective").ifEmpty { root.value("sent") } })
                val until = epoch(item.value("expires"))
                require(event.isNotEmpty() && from < until)
                item.nodes("area").map { area ->
                    val name = area.value("areaDesc")
                    require(name.isNotEmpty())
                    Alert(lang, level, event, name, from, until)
                }
            }.sortedWith(compareByDescending<Alert> { it.level }.thenBy { it.from })
            require(root.nodes("info").isEmpty() || alerts.isNotEmpty())
            Data(published = sent, alerts = alerts)
        }
        Feed.RADAR -> error("Radar is a PNG")
        else -> {
            require(root.tagName == "VW")
            val section = root.nodes("section").first()
            val commonDate = if (feed == Feed.OUTLOOK) "" else section.param("datum")
            val ranges = mutableMapOf<String, Temperatures>()
            for (item in section.nodes("station")) {
                val key = item.getAttribute("name").removePrefix("hr.izgledi:").trimEnd { it.isDigit() }
                val day = item.param("datum").ifEmpty { commonDate }
                val low = item.param("Tmn").real(-80.0, 65.0) ?: continue
                val high = item.param("Tmx").real(-80.0, 65.0) ?: continue
                if (day.matches(Regex("[0-9]{6}")) && low <= high) {
                    ranges["$key/$day"] = Temperatures(low, high, item.param("vrijeme").weatherSymbol())
                }
            }
            require(ranges.isNotEmpty())
            val issueDate = root.value("datatime")
            require(issueDate.matches(Regex("[0-9]{6}")))
            val issued = format("ddMMyyyy").parse(issueDate.take(4) + "20" + issueDate.takeLast(2))!!.time
            require(issued <= now + 5 * MINUTE)
            Data(published = issued, forecast = ranges)
        }
    }
}
