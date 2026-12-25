package hr.rasodigital.rasoweather.widgets

import java.io.File

// Run with WidgetData.kt and WidgetStations.kt. Optionally pass hrvatska_n.xml.
fun main(args: Array<String>) {
    val offline = WidgetStations(emptyMap())
    check(offline.nearest(44.875, 13.85)?.name == "Pula-aerodrom")
    check(offline.nearest(43.51, 16.44)?.name == "Split-Marjan")
    check(offline.nearest(45.34, 14.43)?.name == "Rijeka")
    check(offline.nearest(45.82, 16.03)?.name == "Zagreb-Maksimir")
    check(offline.nearest(51.5, 0.1) == null)
    check(offline.nearest(Double.NaN, 16.0) == null)
    check(offline.nearest(45.0, 376.0) == null)

    // The latest available station list takes priority over the bundled directory.
    val reading = Reading(null, null, null, "", latitude = 45.822, longitude = 16.034)
    val single = WidgetStations(mapOf("Zagreb-Maksimir" to reading))
    check(single.nearest(45.822, 16.034) == StationMatch("Zagreb-Maksimir", 0.0))
    check(single.nearest(45.822 - 0.899, 16.034)!!.km in 99.9..100.0)
    check(single.nearest(45.822 - 0.900, 16.034) == null)
    check(single.nearest(43.51, 16.44) == null)
    val missing = WidgetStations(mapOf("Zagreb-Maksimir" to reading.copy(latitude = null)))
    check(missing.nearest(43.51, 16.44)?.name == "Split-Marjan")

    args.firstOrNull()?.let { path ->
        val readings = parseFeed(Feed.CURRENT, File(path).readText()).stations
        val live = WidgetStations(readings)
        check(live.names.isNotEmpty())
        for ((name, value) in readings) {
            val lat = value.latitude ?: continue
            val lon = value.longitude ?: continue
            check(name in live.names && live.nearest(lat, lon)?.km == 0.0) { name }
        }
        println("DHMZ stations checked: ${live.names.size}")
    }
    println("Widget stations OK")
}
