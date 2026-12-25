package hr.rasodigital.rasoweather.widgets

import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

internal data class StationMatch(val name: String, val km: Double)

// Mirror nearestStation in src/data/select.ts. The launcher can start setup
// before the first widget refresh, even without network access.
internal class WidgetStations(readings: Map<String, Reading>) {
    private val points = readings.mapNotNull { (name, reading) ->
        val lat = reading.latitude
        val lon = reading.longitude
        if (lat != null && lon != null) name to (lat to lon) else null
    }.toMap().ifEmpty { directory }

    val names get() = points.keys

    fun nearest(latitude: Double, longitude: Double): StationMatch? {
        if (latitude !in -90.0..90.0 || longitude !in -180.0..180.0) return null
        val rad = Math.PI / 180
        var nearest: StationMatch? = null
        for ((name, point) in points) {
            val (lat, lon) = point
            val x = sin((lat - latitude) * rad / 2)
            val y = sin((lon - longitude) * rad / 2)
            val a = x * x + cos(latitude * rad) * cos(lat * rad) * y * y
            val km = 12742 * asin(sqrt(a.coerceIn(0.0, 1.0)))
            if (km < (nearest?.km ?: 100.0)) nearest = StationMatch(name, km)
        }
        return nearest
    }
}

// Izvor: DHMZ, https://vrijeme.hr/hrvatska_n.xml, 24.12.2026. 06 h.
// Only station names and coordinates. No observations or user locations.
private val directory = mapOf(
    "Bednja" to (46.233 to 15.983),
    "Bjelovar" to (45.910 to 16.869),
    "Bosiljevo" to (45.419 to 15.287),
    "Crikvenica" to (45.173 to 14.689),
    "Crni Lug - NP Risnjak" to (45.421 to 14.692),
    "Daruvar" to (45.592 to 17.210),
    "Dubrovnik" to (42.645 to 18.085),
    "Dubrovnik-aerodrom" to (42.563 to 18.270),
    "Gospić" to (44.551 to 15.373),
    "Hrvatska Kostajnica" to (45.230 to 16.544),
    "Hvar" to (43.171 to 16.437),
    "Karlovac" to (45.494 to 15.565),
    "Knin" to (44.041 to 16.207),
    "Koprivnica" to (46.169 to 16.814),
    "Krapina" to (46.138 to 15.888),
    "Križevci" to (46.029 to 16.554),
    "Kutjevo" to (45.424 to 17.876),
    "Lastovo" to (42.768 to 16.900),
    "Ličko Lešće" to (44.81 to 15.311),
    "Makarska" to (43.288 to 17.020),
    "Mali Lošinj" to (44.533 to 14.472),
    "Mali Lošinj - Ćunski" to (44.565 to 14.437),
    "Malinska" to (45.126 to 14.527),
    "Monte Kope" to (44.812 to 13.873),
    "NP Plitvička jezera" to (44.881 to 15.620),
    "Ogulin" to (45.263 to 15.222),
    "Opatija" to (45.341 to 14.313),
    "Otočac" to (44.868 to 15.227),
    "Parg-Čabar" to (45.594 to 14.631),
    "Pazin" to (45.241 to 13.945),
    "Plaški" to (45.079 to 15.358),
    "Ploče" to (43.048 to 17.443),
    "Porer - svjetionik" to (44.758 to 13.890),
    "Požega" to (45.343 to 17.703),
    "Prevlaka" to (42.393 to 18.531),
    "Pula-aerodrom" to (44.896 to 13.932),
    "RC Bilogora" to (45.884 to 17.200),
    "RC Gorice (kod Nove Gradiške)" to (45.224 to 17.278),
    "RC Gradište (kod Županje)" to (45.159 to 18.704),
    "RC Osijek-Čepin" to (45.503 to 18.561),
    "RC Puntijarka" to (45.908 to 15.968),
    "Rab" to (44.756 to 14.769),
    "Rašćane" to (43.284 to 17.195),
    "Rijeka" to (45.337 to 14.443),
    "Rijeka-aerodrom" to (45.224 to 14.582),
    "Senj" to (44.993 to 14.903),
    "Sisak" to (45.499 to 16.367),
    "Slavonski Brod" to (45.159 to 17.995),
    "Split-Marjan" to (43.508 to 16.426),
    "Split-aerodrom" to (43.539 to 16.301),
    "Sv. Ivan na pučini - svjetionik" to (45.043 to 13.614),
    "Varaždin" to (46.283 to 16.364),
    "Virovitica" to (45.860 to 17.390),
    "Vukovar-Grabovo" to (45.355 to 19.001),
    "Zadar" to (44.130 to 15.206),
    "Zadar-aerodrom" to (44.097 to 15.363),
    "Zagreb-Maksimir" to (45.822 to 16.034),
    "Zagreb-aerodrom" to (45.729 to 16.054),
    "Zavižan" to (44.815 to 14.975),
    "Šibenik" to (43.728 to 15.906),
    "Štrigova" to (46.494 to 16.299),
    "Živogošće" to (43.17 to 17.179),
)
