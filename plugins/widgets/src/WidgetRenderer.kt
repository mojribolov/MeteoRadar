package hr.rasodigital.meteoradar.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.widget.RemoteViews
import hr.rasodigital.meteoradar.MainActivity
import hr.rasodigital.meteoradar.R
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

internal class WidgetRenderer(
    private val context: Context,
    private val data: Map<Feed, Data>,
    private val radar: RadarFrame?,
    private val online: Boolean,
    private val failed: Set<Feed>
) {
    private val prefs = context.prefs()
    private val regions = context.regions()
    private val now = System.currentTimeMillis()
    private val dayKey = format("ddMMyy")
    private val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

    private fun open(path: String, id: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("meteoradar://$path")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        return PendingIntent.getActivity(context, id, intent, flags)
    }

    private fun timestamp(epoch: Long): String {
        if (epoch <= 0L) return "?"
        val date = Date(epoch)
        val pattern = if (dayKey.format(Date(now)) == dayKey.format(date)) "HH:mm" else "dd.MM. HH:mm"
        return format(pattern).format(date)
    }

    fun render(id: Int, kind: Kind) {
        val views = RemoteViews(context.packageName, kind.layout)
        val clockForecast = kind == Kind.FORECAST_CLOCK
        val station = prefs.getString("$id.station", DEFAULT_STATION) ?: DEFAULT_STATION
        val en = prefs.getBoolean("$id.en", false)
        val units = prefs.getInt("$id.units", 0)
        val dark = when (prefs.getInt("$id.theme", if (clockForecast) 2 else 0)) {
            1 -> false
            2 -> true
            else -> context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        }
        fun t(hr: String, english: String) = if (en) english else hr
        fun color(d: String, l: String) = Color.parseColor(if (dark) d else l)
        val main = color("#F5FBFF", "#102F45")
        val muted = color("#C3E3F3", "#385B70")
        val accent = color("#FFCB35", "#08648C")
        val warning = color("#FFCE8C", "#903800")
        val source = t("Izvor: DHMZ", "Source: DHMZ")
        val stale = t("Staro", "Old")
        val offline = t("Bez mreže", "Offline")
        val saved = t("Spremljeno", "Saved")
        val missing = t("Nedostupno", "Unavailable")
        fun text(view: Int, value: String, ink: Int = main) {
            views.setTextViewText(view, value)
            views.setTextColor(view, ink)
        }
        fun temp(v: Double?) = v?.let { ((if (units == 2) it * 1.8 + 32 else it).roundToInt()).toString() + "°" } ?: "–"
        val current = data[Feed.CURRENT]
        val reading = current?.stations?.get(station)
        val setup = Intent(context, WidgetSetup::class.java).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
        views.setOnClickPendingIntent(R.id.mr_setup, PendingIntent.getActivity(context, id, setup, flags))
        views.setContentDescription(R.id.mr_setup, t("Postavke widgeta", "Widget settings"))
        views.setImageViewResource(R.id.mr_bg, if (dark) R.drawable.mr_dark else R.drawable.mr_light)
        val transparency = prefs.getInt("$id.transparent", if (clockForecast) 55 else 6)
        views.setInt(R.id.mr_bg, "setImageAlpha", 255 * (100 - transparency) / 100)
        val weatherIntent = open("weather?station=${Uri.encode(station)}", id)
        val radarIntent = open("radar", id)
        views.setOnClickPendingIntent(R.id.mr_root, if (kind == Kind.RADAR) radarIntent else weatherIntent)
        text(R.id.mr_station, if (kind == Kind.RADAR) "Radar HR  ·  $station" else station)
        if (kind == Kind.CLOCK || clockForecast) {
            views.setTextColor(R.id.mr_clock, if (clockForecast) main else accent)
            views.setTextColor(R.id.mr_date, if (clockForecast) main else muted)
            if (clockForecast) views.setTextColor(R.id.mr_brand, main)
        }

        if (kind.weather) {
            val measured = current?.published ?: 0L
            val note = when {
                reading == null -> missing
                now - measured !in -5 * MINUTE..120 * MINUTE -> stale
                !online -> offline
                Feed.CURRENT in failed -> saved
                else -> ""
            }
            val stamp = if (reading != null) timestamp(measured) else ""
            text(R.id.mr_stamp, "$source  $note $stamp".trim(), if (note.isBlank()) muted else warning)
            val suffix = if (units == 2 && reading?.temperature != null) "F" else ""
            text(R.id.mr_temp, temp(reading?.temperature) + suffix, if (clockForecast) main else accent)
            val (fallback, translated) = condition(reading?.condition.orEmpty(), measured)
            val icon = reading?.symbol?.let { symbolIcon(it) } ?: fallback
            val condition = if (en) translated else reading?.condition.orEmpty()
            if (kind != Kind.CLOCK) {
                views.setImageViewResource(R.id.mr_icon, icon)
                views.setContentDescription(R.id.mr_icon, condition.ifEmpty { missing })
            }
            if (kind != Kind.SMALL && !clockForecast) text(R.id.mr_condition, condition.ifEmpty { "–" })
            if (kind.days && !clockForecast) {
                val wind = reading?.wind?.let {
                    when (units) {
                        1 -> "$it m/s"
                        2 -> "${(it * 2.23694).roundToInt()} mph"
                        else -> "${(it * 3.6).roundToInt()} km/h"
                    }
                } ?: "–"
                val humidity = reading?.humidity?.let { "$it%" } ?: "–"
                text(R.id.mr_wind, t("Vlaga ", "Humidity ") + "$humidity · $wind", muted)
            }
            if (kind != Kind.CLOCK) {
                val region = regions[station].orEmpty()
                val coast = region.endsWith("Jadran")
                val broad = if (coast) "More" else "Kopno"
                val area = when (region) {
                    "sredisnja" -> t("Sred. HR", "Central HR")
                    "istocna" -> t("Ist. HR", "East HR")
                    "gorska" -> t("Gorska HR", "Highlands")
                    "unutrasnjost Dalmacije" -> t("Dal. zagora", "Dalmatian hinterland")
                    "sjeverni Jadran" -> t("Sjev. Jadran", "N. Adriatic")
                    "srednji Jadran" -> t("Sr. Jadran", "Mid Adriatic")
                    "juzni Jadran" -> t("Juž. Jadran", "S. Adriatic")
                    else -> region.ifEmpty { "–" }
                }
                val longRange = if (coast) t("Jadran", "Coast") else t("Kopno", "Inland")
                val forecasts = listOf(Feed.TODAY, Feed.TOMORROW, Feed.OUTLOOK, Feed.OUTLOOK)
                val dayIds = intArrayOf(R.id.mr_day0, R.id.mr_day1, R.id.mr_day2, R.id.mr_day3)
                val rangeIds = intArrayOf(R.id.mr_range0, R.id.mr_range1, R.id.mr_range2, R.id.mr_range3)
                val iconIds = intArrayOf(R.id.mr_symbol0, R.id.mr_symbol1, R.id.mr_symbol2, R.id.mr_symbol3)
                val locale = if (en) Locale.ENGLISH else Locale.forLanguageTag("hr")
                var old = false
                for (n in 0 until if (kind.days) 4 else 1) {
                    val day = localDate(n, now)
                    val key = if (n < 2) region else broad
                    val dateKey = "$key/${dayKey.format(day)}"
                    // After midnight yesterday's "tomorrow" can still cover today's
                    // date. Keep the area and date exact, and flag the older issue.
                    val feed = listOf(forecasts[n], Feed.TOMORROW, Feed.TODAY).filter {
                        data[it]?.forecast?.containsKey(dateKey) == true
                    }.maxByOrNull { data[it]?.published ?: 0L } ?: forecasts[n]
                    val range = if (region.isNotEmpty()) data[feed]?.forecast?.get(dateKey) else null
                    val fetched = context.cache().getLong("$feed.fetched", 0L)
                    val issued = data[feed]?.published ?: 0L
                    val issuedToday = dayKey.format(Date(issued)) == dayKey.format(Date(now))
                    if (range != null && (!issuedToday || now - fetched !in 0L..720 * MINUTE || feed in failed)) old = true
                    if (kind.days) {
                        val dayLabel = when (n) {
                            0 -> t("Danas", "Today")
                            1 -> t("Sutra", "Tomorrow")
                            else -> format(if (clockForecast) "EEEE" else "EEE", locale).format(day)
                        }
                        text(dayIds[n], if (clockForecast && !en) dayLabel.lowercase(locale) else dayLabel,
                            if (clockForecast) main else muted)
                        if (clockForecast) {
                            val symbol = range?.symbol
                            views.setImageViewResource(iconIds[n], symbolIcon(symbol))
                            views.setContentDescription(iconIds[n], symbolDescription(symbol, en) ?: missing)
                        }
                    }
                    val rangeText = range?.let { "${temp(it.low)} / ${temp(it.high)}" } ?: "–"
                    text(rangeIds[n], rangeText)
                }
                val heading = if (old) t("Stara prognoza", "Old forecast") else t("Prognoza", "Forecast")
                val areas = if (kind.days && region.isNotEmpty()) "1–2 $area    3–4 $longRange" else area
                text(R.id.mr_region, "$heading · $areas", if (old) warning else muted)
            }
        }

        if (kind == Kind.OVERVIEW) {
            val lastCap = context.cache().getLong("CAP.fetched", 0L)
            val cap = data[Feed.CAP]
            val tomorrow = format("ddMMyy").parse(dayKey.format(localDate(1, now)))!!.time
            val allAlerts = cap?.alerts.orEmpty().filter { it.until > now && it.from < tomorrow }
            val alerts = allAlerts.filter { it.language == t("hr", "en") }.ifEmpty { allAlerts }
            val headline = when {
                cap == null -> t("Upozorenja za HR nedostupna", "Croatia alerts unavailable")
                now - lastCap !in 0L..30 * MINUTE || now - cap.published !in -5 * MINUTE..2880 * MINUTE ||
                    (alerts.isEmpty() && dayKey.format(Date(cap.published)) != dayKey.format(Date(now))) ->
                    t("Upozorenja za HR zastarjela", "Croatia alerts out of date")
                alerts.isEmpty() -> t("HR · Provjeri upozorenja", "HR · Check alerts")
                else -> {
                    val alert = alerts.first()
                    val more = if (alerts.size > 1) " +${alerts.size - 1}" else ""
                    "HR · ${alert.event} · ${alert.area}$more"
                }
            }
            text(R.id.mr_alerts, if (cap != null && (Feed.CAP in failed || !online)) "$saved · $headline" else headline, warning)
            views.setOnClickPendingIntent(R.id.mr_alerts, weatherIntent)
        }

        if (kind.radar) {
            views.setOnClickPendingIntent(R.id.mr_map, radarIntent)
            views.setContentDescription(R.id.mr_map, t("Animirani radar", "Animated radar"))
            if (radar != null) views.setImageViewBitmap(R.id.mr_map, radar.bitmap)
            else views.setImageViewResource(R.id.mr_map, R.drawable.mr_no_radar)
            val prefix = if (kind == Kind.RADAR) source else "Radar"
            val updated = radar?.let { if (it.modified > 0) it.modified else it.fetched } ?: 0L
            val note = when {
                radar == null -> missing
                now - updated !in -5 * MINUTE..30 * MINUTE -> stale
                !online -> offline
                Feed.RADAR in failed -> saved
                radar.modified > 0L -> t("Ažurirano", "Updated")
                else -> t("Preuzeto", "Fetched")
            }
            val stamp = if (radar != null) timestamp(updated) else ""
            text(R.id.mr_radar_stamp, "$prefix · $note $stamp", if (note in listOf(missing, stale, offline, saved)) warning else muted)
            if (kind == Kind.RADAR) {
                views.setOnClickPendingIntent(R.id.mr_station, weatherIntent)
                val refresh = Intent(context, RadarProvider::class.java).apply {
                    action = REFRESH
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                }
                views.setOnClickPendingIntent(R.id.mr_refresh, PendingIntent.getBroadcast(context, id, refresh, flags))
                views.setContentDescription(R.id.mr_refresh, t("Osvježi radar", "Refresh radar"))
            }
        }
        AppWidgetManager.getInstance(context).updateAppWidget(id, views)
    }

    // Same DHMZ legend as src/data/conditions.ts. Never infer a daily symbol from temperatures.
    private fun symbolIcon(symbol: WeatherSymbol?): Int = when (symbol?.code) {
        1 -> if (symbol.night) R.drawable.mr_moon else R.drawable.mr_sun
        2, 3 -> if (symbol.night) R.drawable.mr_partly_night else R.drawable.mr_partly
        4, 5, 6 -> R.drawable.mr_cloud
        in 7..11 -> R.drawable.mr_mist
        in 12..14, in 26..28, 39, 42 -> R.drawable.mr_rain
        in 15..18, 25, in 29..32 -> R.drawable.mr_storm
        in 19..21, in 33..35 -> R.drawable.mr_sleet
        in 22..24, in 36..38, 40, 41 -> R.drawable.mr_snow
        else -> R.drawable.mr_none
    }

    private fun symbolDescription(symbol: WeatherSymbol?, en: Boolean): String? {
        fun t(hr: String, english: String) = if (en) english else hr
        return when (symbol?.code) {
            1 -> t("Vedro", "Clear")
            2 -> t("Pretežno vedro", "Mostly clear")
            3 -> t("Umjereno oblačno", "Partly cloudy")
            4 -> t("Pretežno oblačno", "Mostly cloudy")
            5, 6 -> t("Oblačno", "Cloudy")
            in 7..11 -> t("Magla", "Fog")
            in 12..14, in 26..28 -> t("Kiša", "Rain")
            15, 29 -> t("Moguća grmljavina", "Possible thunder")
            in 16..18, in 30..32 -> t("Kiša, moguća grmljavina", "Rain, possible thunder")
            in 19..21, in 33..35 -> t("Kiša i snijeg", "Rain and snow")
            in 22..24, in 36..38 -> t("Snijeg", "Snow")
            25 -> t("Snijeg, moguća grmljavina", "Snow, possible thunder")
            39 -> t("Magla i kiša", "Fog and rain")
            40 -> t("Magla i snijeg", "Fog and snow")
            41 -> t("Magla, moguć snijeg", "Fog, possible snow")
            42 -> t("Magla, moguća kiša", "Fog, possible rain")
            else -> null
        }
    }

    private fun condition(raw: String, time: Long): Pair<Int, String> {
        val value = raw.lowercase(Locale.forLanguageTag("hr"))
        return when {
            "grmlj" in value || "oluja" in value -> R.drawable.mr_storm to "Thunderstorm"
            "snijeg" in value || "susnjež" in value -> R.drawable.mr_snow to "Snow"
            "kiš" in value || "pljus" in value || "rosulj" in value -> R.drawable.mr_rain to "Rain"
            "magl" in value || "sumagli" in value -> R.drawable.mr_mist to "Fog"
            "oblač" in value -> R.drawable.mr_cloud to when (value) {
                "umjereno oblačno" -> "Partly cloudy"
                "pretežno oblačno" -> "Mostly cloudy"
                else -> "Cloudy"
            }
            "vedro" in value || "sunč" in value -> {
                val hour = format("HH").format(Date(time)).toInt()
                val icon = if (hour !in 6..19) R.drawable.mr_moon else R.drawable.mr_sun
                icon to if ("pretežno" in value) "Mostly clear" else "Clear"
            }
            "vjetar" in value || "povjetarac" in value || "lahor" in value || "bura" in value ->
                R.drawable.mr_wind to if (value == "lahor") "Light air" else "Wind"
            else -> R.drawable.mr_none to raw
        }
    }
}
