package hr.rasodigital.rasoweather.widgets

import java.io.File
import java.util.zip.GZIPInputStream

// JVM-only tests. Synthetic boundary cases are not bundled in the Android app.
fun main(args: Array<String>) {
    val now = format("dd.MM.yyyy HH:mm").parse("27.12.2026 10:00")!!.time
    val issue = "27.12.2026. u 04:23."
    val header = "<sedamdana><izmjena run='00'>Zadnja izmjena $issue</izmjena>"
    fun row(hour: Int, temp: String, symbol: String = "2n", date: String = "02.01.2027.") =
        "<dan datum='$date' sat='$hour'><t_2m>$temp</t_2m><simbol>$symbol</simbol></dan>"
    fun city(name: String, rows: String) = "<grad ime='$name'>$rows</grad>"
    val four = row(1, "0") + row(7, "-5") + row(13, "4", "3") + row(19, "0")
    val place = "Pula-aerodrom"
    val station = "$place/020127"
    fun document(rows: String) = header + city("ZRAČNA LUKA PULA", rows) +
        city("PULA", four) + city("SPLIT", four) + "</sedamdana>"
    fun read(text: String) = parseWeek(text.byteInputStream(), setOf(place), now)
    val data = read(document(four))
    check(data.published == format("dd.MM.yyyy HH:mm").parse("27.12.2026 04:23")!!.time)
    check(data.forecast == mapOf(station to Temperatures(-5.0, 4.0, WeatherSymbol(3, false))))
    check(parseWeek(document(four).byteInputStream(), setOf("Split-Marjan"), now)
        .forecast.getValue("Split-Marjan/020127") == data.forecast.getValue(station))
    check(read(document(four).replace("ZRAČNA LUKA PULA", "PULA 2")).forecast.isEmpty())
    check(read(document(four.replace("02.01.2027.", "03.01.2027."))).forecast.isEmpty())
    val morning = row(7, "0")
    val midday = row(13, "2", "6")
    val evening = row(19, "3")
    for (incomplete in listOf(
        morning + midday, morning + morning + midday, midday + row(14, "1") + evening,
        morning + row(16, "4") + evening, morning + row(13, "-") + evening,
        morning + row(13, "72") + evening, morning + row(13, "NaN") + evening
    )) check(read(document(incomplete)).forecast.isEmpty())

    val nearest = morning + row(11, "3", "7") + row(12, "3", "4") + row(13, "3", "2n") + row(14, "3", "5")
    check(read(document(nearest)).forecast[station]?.symbol == WeatherSymbol(4, false))
    check(read(document(nearest + midday)).forecast[station]?.symbol == WeatherSymbol(6, false))
    for (unknown in listOf("0", "43", "1n", "-")) {
        check(read(document(morning + row(13, "1", unknown) + evening))
            .forecast[station] == Temperatures(0.0, 3.0, null))
    }

    val xml = document(four)
    for (bad in listOf(
        "<html/>", xml.dropLast(1), "<!DOCTYPE sedamdana>$xml", xml.replace(issue, "x"),
        xml.replace(issue, "27.12.2026. u 10:06."), xml.replace("SPLIT", "ZRAČNA LUKA PULA")
    )) check(runCatching { read(bad) }.isFailure)

    // Optional real download, plain XML or .gz. The local date is the verification date.
    args.firstOrNull()?.let { file ->
        val stations = setOf("Zagreb-Maksimir", "Pula-aerodrom", "RC Bilogora", "Split-Marjan")
        val bytes = File(file).inputStream()
        val sample = parseWeek(if (file.endsWith(".gz")) GZIPInputStream(bytes) else bytes, stations)
        check(sample.forecast.isNotEmpty())
        check(sample.forecast.keys.all { it.substringBeforeLast('/') in stations })
        println("Model ${sample.published}, ${sample.forecast.size} day ranges for ${stations.size} selected stations")
    }
    println("Widget week OK")
}
