package hr.rasodigital.rasoweather.widgets

import java.io.InputStream
import java.io.Reader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.zip.GZIPInputStream
import javax.xml.parsers.SAXParserFactory
import kotlin.math.abs
import org.xml.sax.Attributes
import org.xml.sax.InputSource
import org.xml.sax.SAXException
import org.xml.sax.helpers.DefaultHandler

// Match forecastPlace in src/data/hourly.ts. A nearby model town is never substituted.
private val modelPlaces = mapOf(
    "RC Bilogora" to "Bilogora",
    "RC Puntijarka" to "Puntijarka",
    "RC Gradište (kod Županje)" to "Gradište",
    "RC Osijek-Čepin" to "Osijek",
    "Parg-Čabar" to "Čabar",
    "Split-Marjan" to "Split",
    "Vukovar-Grabovo" to "Vukovar",
    "Crni Lug - NP Risnjak" to "NP Risnjak - Crni Lug"
)

internal fun modelPlace(station: String) = modelPlaces[station] ?: if (station.endsWith("-aerodrom"))
    "Zračna luka " + station.removeSuffix("-aerodrom") else station

private const val WEEK_LIMIT = 8_000_000
private const val WEEK_URL = "https://meteo.hr/7d_graf_i_simboli.xml"
private val issue = Regex("""(\d{1,2}\.\d{1,2}\.\d{4}\.)\s+u\s+(\d\d:[0-5]\d)\.?$""")
private val decimal = Regex("""[+-]?\d+(?:\.\d+)?""")
private val daylight = Regex("""\d{1,2}""")

// Reject DTDs/entities before handing the input to the platform parser. Read
// strict UTF-8 only, enforcing the limit on decompressed content, not HTTP bytes.
private class FeedReader(input: InputStream) : Reader() {
    private val source = java.io.InputStreamReader(input, Charsets.UTF_8.newDecoder())
    private var remaining = WEEK_LIMIT
    private var angle = false

    override fun read(target: CharArray, offset: Int, length: Int): Int {
        val n = source.read(target, offset, length)
        if (n <= 0) return n
        remaining -= n
        require(remaining >= 0)
        for (i in offset until offset + n) {
            require(!angle || target[i] != '!')
            angle = target[i] == '<'
        }
        return n
    }

    override fun close() = source.close()
}

private class DaySamples {
    private val hours = mutableSetOf<Int>()
    private var low = Double.POSITIVE_INFINITY
    private var high = Double.NEGATIVE_INFINITY
    private var closest: Int? = null
    private var symbol: WeatherSymbol? = null

    fun add(hour: Int, temperature: Double, code: Int?) {
        // Count distinct hours. Keep both readings from the repeated autumn hour
        // in the range, without counting an extra observation for day coverage.
        hours += hour
        low = minOf(low, temperature)
        high = maxOf(high, temperature)
        if (hour !in 11..15 || code == null) return
        val old = closest
        if (old == null || abs(hour - 13) < abs(old - 13) ||
            (abs(hour - 13) == abs(old - 13) && hour < old)) {
            closest = hour
            symbol = WeatherSymbol(code, false)
        }
    }

    fun range(): Temperatures? {
        if (hours.size < 3 || hours.none { it < 10 } || hours.none { it in 11..15 }) return null
        return Temperatures(low, high, symbol)
    }
}

// SAX keeps the national file off the heap. Only active widget locations and
// seven Croatian calendar dates can create a DaySamples object.
private class WeekHandler(stations: Set<String>, private val now: Long) : DefaultHandler() {
    private val places = stations.groupBy { modelPlace(it).uppercase(Locale.ROOT) }
    private val keys = (0..6).associate { offset ->
        val day = localDate(offset, now)
        format("dd.MM.yyyy.").format(day) to format("ddMMyy").format(day)
    }
    private val forecast = mutableMapOf<String, Temperatures>()
    private val days = mutableMapOf<String, DaySamples>()
    private val text = StringBuilder()
    private var names: List<String>? = null
    private var date: String? = null
    private var hour = -1
    private var temp: Double? = null
    private var code: Int? = null
    private var depth = 0
    private var reading = false
    private var issued = 0L
    private var sawPlace = false

    override fun resolveEntity(publicId: String?, systemId: String?): InputSource =
        throw SAXException("Unexpected external entity")

    override fun startElement(uri: String, localName: String, qName: String, attrs: Attributes) {
        depth++
        require(depth <= 4 && !reading)
        when (depth) {
            1 -> require(qName == "sedamdana")
            2 -> when (qName) {
                "izmjena" -> {
                    require(issued == 0L)
                    reading = true
                }
                "grad" -> {
                    val place = requireNotNull(attrs.getValue("ime"))
                    names = places[place.uppercase(Locale.ROOT)]
                    sawPlace = true
                }
            }
            3 -> if (names != null && qName == "dan") {
                date = keys[attrs.getValue("datum")]
                hour = attrs.getValue("sat")?.toIntOrNull() ?: -1
                temp = null
                code = null
            }
            4 -> reading = date != null && (qName == "t_2m" || qName == "simbol")
        }
        if (reading) text.setLength(0)
    }

    override fun characters(ch: CharArray, start: Int, length: Int) {
        if (!reading) return
        require(text.length + length <= 160)
        text.append(ch, start, length)
    }

    override fun endElement(uri: String, localName: String, qName: String) {
        if (reading) {
            val value = text.toString().trim()
            when (qName) {
                "izmjena" -> {
                    val fields = requireNotNull(issue.find(value)).groupValues
                    issued = format("dd.MM.yyyy. HH:mm").parse(fields[1] + " " + fields[2])!!.time
                    require(issued > 0L && issued <= now + 5 * MINUTE)
                }
                "t_2m" -> temp = value.takeIf { decimal.matches(it) }?.toDoubleOrNull()?.takeIf { it in -95.0..65.0 }
                "simbol" -> code = value.takeIf { daylight.matches(it) }?.toIntOrNull()?.takeIf { it in 1..42 }
            }
            reading = false
        } else if (depth == 3 && qName == "dan") {
            val key = date
            val value = temp
            if (key != null && value != null && hour in 0..23) {
                days.getOrPut(key) { DaySamples() }.add(hour, value, code)
            }
            date = null
        } else if (depth == 2 && qName == "grad") {
            names?.forEach { station ->
                for ((key, day) in days) {
                    val range = day.range() ?: continue
                    require(forecast.put("$station/$key", range) == null)
                }
            }
            days.clear()
            names = null
        }
        depth--
    }

    fun result(): Data {
        require(issued > 0 && sawPlace && depth == 0)
        return Data(published = issued, forecast = forecast)
    }
}

internal fun parseWeek(input: InputStream, stations: Set<String>, now: Long = System.currentTimeMillis()): Data {
    val handler = WeekHandler(stations, now)
    FeedReader(input).use { reader ->
        SAXParserFactory.newInstance().newSAXParser().parse(InputSource(reader), handler)
    }
    return handler.result()
}

internal fun downloadWeek(stations: Set<String>): Data {
    val conn = URL(WEEK_URL).openConnection() as HttpURLConnection
    try {
        conn.connectTimeout = 6500
        conn.readTimeout = 15000
        conn.useCaches = false
        conn.setRequestProperty("User-Agent", "RasoWeather/0.8.0 (Android widget; github.com/mojribolov/MeteoRadar)")
        conn.setRequestProperty("Accept-Encoding", "gzip")
        require(conn.responseCode == 200 && conn.contentLength <= WEEK_LIMIT)
        conn.inputStream.buffered().use { body ->
            val xml = when (conn.contentEncoding?.lowercase(Locale.ROOT)) {
                "gzip" -> GZIPInputStream(body, 16384)
                null, "", "identity" -> body
                else -> error("Unsupported model encoding")
            }
            return xml.use { parseWeek(it, stations) }
        }
    } finally {
        conn.disconnect()
    }
}
