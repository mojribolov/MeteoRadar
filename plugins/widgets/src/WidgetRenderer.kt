package hr.rasodigital.meteoradar.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.util.Log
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
    private val failed: Set<Feed>,
    private val model: Data?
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

    private val animationsAllowed by lazy { context.canAnimateWidget() }

    fun render(id: Int, kind: Kind) {
        val station = prefs.getString("$id.station", DEFAULT_STATION) ?: DEFAULT_STATION
        val dayCount = if (kind.days) widgetDays(prefs.getInt("$id.days", DEFAULT_DAYS)) else 1
        val available = data[Feed.CURRENT]?.stations?.containsKey(station) == true ||
            (kind.days && (data[Feed.TODAY] != null || model != null))
        val moving = kind.weather && available && prefs.getBoolean("$id.animated", true) && animationsAllowed
        try {
            update(id, kind, station, dayCount, moving)
        } catch (failure: RuntimeException) {
            if (!moving) throw failure
            Log.w("MeteoRadar", "Falling back to static icons for $kind", failure)
            update(id, kind, station, dayCount, false)
        }
    }

    private fun update(id: Int, kind: Kind, station: String, dayCount: Int, moving: Boolean) {
        val views = RemoteViews(context.packageName, kind.layoutFor(dayCount, moving))
        val clockForecast = kind == Kind.FORECAST_CLOCK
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
            val suffix = if (units == 2 && reading?.temperature != null) "F" else ""
            val value = temp(reading?.temperature) + suffix
            text(R.id.mr_temp, value, if (clockForecast) main else accent)
            views.setContentDescription(R.id.mr_temp, "$value · $source $stamp")
            val (fallback, translated) = condition(reading?.condition.orEmpty(), measured)
            val icon = reading?.symbol?.let { symbolIcon(it) } ?: fallback
            val condition = if (en) translated else reading?.condition.orEmpty()
            currentIcon.bind(views, icon, condition.ifEmpty { symbolDescription(reading?.symbol, en) ?: missing }, moving)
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
            var old = false
            if (kind != Kind.CLOCK) {
                val region = regions[station].orEmpty()
                val broad = if (region.endsWith("Jadran")) "More" else "Kopno"
                val days = intArrayOf(R.id.mr_day0, R.id.mr_day1, R.id.mr_day2, R.id.mr_day3,
                    R.id.mr_day4, R.id.mr_day5, R.id.mr_day6)
                val ranges = intArrayOf(R.id.mr_range0, R.id.mr_range1, R.id.mr_range2, R.id.mr_range3,
                    R.id.mr_range4, R.id.mr_range5, R.id.mr_range6)
                val locale = if (en) Locale.ENGLISH else Locale.forLanguageTag("hr")
                val weekday = format(if (dayCount == 4) "EEEE" else "EEE", locale)
                val today = dayKey.format(Date(now))
                val savedWeek = context.cache().getBoolean("WEEK.failed", false)
                val modelOld = model == null || now - model.published !in -5 * MINUTE..720 * MINUTE
                for (n in 0 until dayCount) {
                    val day = localDate(n, now)
                    val date = dayKey.format(day)
                    // Match by date, including an outlook issued before midnight.
                    val areas = if (n < 2) listOf(region, broad) else listOf(broad)
                    val regional = if (region.isEmpty()) null else areas.firstNotNullOfOrNull { area ->
                        listOf(Feed.TODAY, Feed.TOMORROW, Feed.OUTLOOK).mapNotNull { feed ->
                            data[feed]?.forecast?.get("$area/$date")?.let { Triple(feed, area, it) }
                        }.maxByOrNull { data[it.first]?.published ?: 0L }
                    }
                    val feed = regional?.first
                    val issued = data[feed]?.published ?: 0L
                    val fetched = context.cache().getLong("$feed.fetched", 0L)
                    val regionalOld = today != dayKey.format(Date(issued)) || now - fetched !in 0L..720 * MINUTE
                    val sampled = if (kind.days) model?.forecast?.get("$station/$date") else null
                    val useModel = sampled != null && (regional == null || (regionalOld && !modelOld))
                    val range = if (useModel) sampled else regional?.third
                    val outdated = range != null && if (useModel) modelOld else regionalOld
                    old = old || outdated
                    val area = if (useModel) {
                        val place = modelPlace(station)
                        t("Raspon termina modela za $place", "Model time range for $place") +
                            if (savedWeek) " · $saved" else ""
                    } else regional?.second.orEmpty()
                    if (kind.days) {
                        val dayLabel = when (n) {
                            0 -> t("Danas", "Today")
                            1 -> t("Sutra", if (dayCount == 4) "Tomorrow" else "Tmrw")
                            else -> weekday.format(day).trimEnd('.').replaceFirstChar { it.titlecase(locale) }
                        }
                        text(days[n], dayLabel + if (useModel) "*" else "", if (outdated) warning else main)
                        val symbol = range?.symbol
                        forecastIcons[n].bind(views, symbolIcon(symbol), symbolDescription(symbol, en) ?: missing, moving)
                    }
                    val sep = if (dayCount == 4 || kind == Kind.SMALL || kind == Kind.OVERVIEW) " / " else "/"
                    val rangeText = range?.let { "${temp(it.low)}$sep${temp(it.high)}" } ?: "–"
                    text(ranges[n], rangeText, if (outdated) warning else main)
                    views.setContentDescription(ranges[n], if (range == null) missing else "$area · $rangeText")
                }
            }
            // No permanent metadata row. Only exceptional states share the station label.
            val status = when {
                note == missing || note == stale -> note
                old -> t("Stara prognoza", "Old forecast")
                else -> note
            }
            if (status.isNotEmpty()) text(R.id.mr_station, "$station · $status", warning)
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
            val attention = note in listOf(missing, stale, offline, saved)
            // Keep the frame update time next to the radar controls, without a footer.
            val caption = when {
                attention || radar?.modified == 0L -> "$note $stamp".trim()
                kind == Kind.OVERVIEW -> "Radar · $stamp"
                else -> stamp
            }
            text(R.id.mr_radar_stamp, caption, if (attention) warning else muted)
            views.setContentDescription(R.id.mr_radar_stamp, "Radar · $source · $note $stamp")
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

    // DHMZ legend 1–42, shared by regional forecasts and station symbols.
    // The "n" suffix takes priority over the clock, including near sunrise.
    private fun symbolIcon(symbol: WeatherSymbol?): Int {
        fun sky(day: Int, night: Int) = if (symbol?.night == true) night else day
        return when (symbol?.code) {
            1 -> sky(R.drawable.mr_sun, R.drawable.mr_moon)
            2 -> sky(R.drawable.mr_mostly_clear, R.drawable.mr_mostly_clear_night)
            3 -> sky(R.drawable.mr_partly, R.drawable.mr_partly_night)
            4 -> sky(R.drawable.mr_mostly_cloudy, R.drawable.mr_mostly_cloudy_night)
            5 -> R.drawable.mr_cloud_light
            6 -> R.drawable.mr_cloud
            8, 9 -> sky(R.drawable.mr_mist_clear, R.drawable.mr_mist_clear_night)
            7, 10, 11 -> R.drawable.mr_mist
            in 12..14 -> sky(R.drawable.mr_showers, R.drawable.mr_showers_night)
            15, 29 -> R.drawable.mr_thunder
            in 16..18, in 30..32 -> R.drawable.mr_storm
            in 19..21, in 33..35 -> R.drawable.mr_sleet
            in 22..24 -> sky(R.drawable.mr_snow_showers, R.drawable.mr_snow_showers_night)
            25 -> R.drawable.mr_snow_storm
            26 -> R.drawable.mr_drizzle
            27 -> R.drawable.mr_rain
            28 -> R.drawable.mr_downpour
            in 36..38 -> R.drawable.mr_snow
            39, 42 -> R.drawable.mr_mist_rain
            40, 41 -> R.drawable.mr_mist_snow
            else -> R.drawable.mr_none
        }
    }

    private fun symbolDescription(symbol: WeatherSymbol?, en: Boolean): String? {
        fun t(hr: String, english: String) = if (en) english else hr
        return when (symbol?.code) {
            1 -> t("Vedro", "Clear")
            2 -> t("Pretežno vedro", "Mostly clear")
            3 -> t("Umjereno oblačno", "Partly cloudy")
            4 -> t("Pretežno oblačno", "Mostly cloudy")
            5 -> t("Svijetla naoblaka", "Bright overcast")
            6 -> t("Oblačno", "Overcast")
            7, 11 -> t("Magla i oblaci", "Fog and clouds")
            8 -> t("Magla uz vedro nebo", "Fog with clear skies")
            9 -> t("Magla uz malo oblaka", "Fog and some clouds")
            10 -> t("Magla", "Fog")
            12, 26 -> t("Malo kiše", "Light rain")
            13, 27 -> t("Kiša", "Rain")
            14, 28 -> t("Obilnija kiša", "Heavier rain")
            15, 29 -> t("Moguća grmljavina", "Possible thunder")
            in 16..18, in 30..32 -> t("Kiša, moguća grmljavina", "Rain, possible thunder")
            in 19..21, in 33..35 -> t("Kiša i snijeg", "Rain and snow")
            22, 36 -> t("Malo snijega", "Light snow")
            23, 37 -> t("Snijeg", "Snow")
            24, 38 -> t("Obilniji snijeg", "Heavier snow")
            25 -> t("Snijeg, moguća grmljavina", "Snow, possible thunder")
            39 -> t("Magla i kiša", "Fog and rain")
            40 -> t("Magla i snijeg", "Fog and snow")
            41 -> t("Magla, moguć snijeg", "Fog, possible snow")
            42 -> t("Magla, moguća kiša", "Fog, possible rain")
            else -> null
        }
    }

    // Only used as an icon fallback when the station has no usable VrijemeZnak.
    private fun condition(raw: String, time: Long): Pair<Int, String> {
        val value = raw.lowercase(Locale.forLanguageTag("hr"))
        val snow = "snijeg" in value || "snjež" in value || "snijež" in value
        val rain = "kiš" in value || "pljus" in value || "rosulj" in value
        val fog = "magl" in value
        val thunder = "grmlj" in value || "oluja" in value
        fun bySky(code: Int): Int {
            val hour = format("HH").format(Date(time)).toInt()
            return symbolIcon(WeatherSymbol(code, night = hour !in 6..19))
        }
        return when {
            thunder && snow -> R.drawable.mr_snow_storm to "Thunder and snow"
            thunder && rain -> R.drawable.mr_storm to "Thunder and rain"
            thunder -> R.drawable.mr_thunder to "Thunderstorm"
            "susnjež" in value || (snow && rain) -> R.drawable.mr_sleet to "Rain and snow"
            fog && snow -> R.drawable.mr_mist_snow to "Fog and snow"
            fog && rain -> R.drawable.mr_mist_rain to "Fog and rain"
            snow -> R.drawable.mr_snow to "Snow"
            "rosulj" in value -> R.drawable.mr_drizzle to "Drizzle"
            rain -> R.drawable.mr_rain to "Rain"
            fog && ("vedr" in value || "vidljivo" in value) -> bySky(8) to "Fog with visible sky"
            fog -> R.drawable.mr_mist to "Fog"
            "malo oblač" in value || "pretežno vedro" in value -> bySky(2) to "Mostly clear"
            "umjereno oblač" in value || "djelom" in value -> bySky(3) to "Partly cloudy"
            "pretežno oblač" in value -> bySky(4) to "Mostly cloudy"
            "oblač" in value -> R.drawable.mr_cloud to "Cloudy"
            "vedro" in value || "sunč" in value -> bySky(1) to "Clear"
            "vjetar" in value || "vjetrovit" in value || "povjetarac" in value || "lahor" in value || "bura" in value ->
                R.drawable.mr_wind to if (value == "lahor") "Light air" else "Wind"
            else -> R.drawable.mr_none to raw
        }
    }
}
