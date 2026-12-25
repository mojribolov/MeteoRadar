package hr.rasodigital.rasoweather.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import android.os.Build
import android.util.AtomicFile
import android.util.Log
import android.widget.Toast
import androidx.work.Data as JobData
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit
import org.json.JSONArray
import org.json.JSONObject
import hr.rasodigital.rasoweather.R

internal const val REFRESH = "hr.rasodigital.rasoweather.widgets.REFRESH"
internal const val DEFAULT_STATION = "Zagreb-Maksimir"
internal fun Context.prefs() = getSharedPreferences("widget_config", Context.MODE_PRIVATE)
internal fun Context.cache() = getSharedPreferences("widget_data", Context.MODE_PRIVATE)

internal enum class Kind(val provider: Class<out WidgetSource>, val layout: Int) {
    SMALL(SmallProvider::class.java, R.layout.mr_small),
    CLOCK(ClockProvider::class.java, R.layout.mr_clock),
    FORECAST_CLOCK(ForecastClockProvider::class.java, R.layout.mr_forecastclock),
    DETAILS(DetailsProvider::class.java, R.layout.mr_details),
    OVERVIEW(OverviewProvider::class.java, R.layout.mr_overview),
    RADAR(RadarProvider::class.java, R.layout.mr_radar);

    val radar get() = this == RADAR || this == OVERVIEW
    val weather get() = this != RADAR
    val days get() = this == DETAILS || this == OVERVIEW || this == FORECAST_CLOCK
}

internal fun Context.regions(): Map<String, String> {
    val areas = JSONObject(resources.openRawResource(R.raw.mr_regions).bufferedReader().use { it.readText() })
    val out = mutableMapOf<String, String>()
    for (name in areas.keys()) {
        val stations = areas.getJSONArray(name)
        for (i in 0 until stations.length()) out[stations.getString(i)] = name
    }
    return out
}

internal fun Context.installed(): Map<Int, Kind> {
    val manager = AppWidgetManager.getInstance(this)
    return Kind.entries.flatMap { kind ->
        manager.getAppWidgetIds(ComponentName(this, kind.provider)).map { id -> id to kind }
    }.toMap()
}

internal fun schedule(c: Context, manual: Boolean = false) {
    val manager = WorkManager.getInstance(c)
    val ids = c.installed()
    if (ids.isEmpty()) {
        manager.cancelUniqueWork("meteo.periodic")
        manager.cancelUniqueWork("meteo.now")
        return
    }
    val minutes = if (ids.values.any { it.radar }) 15L else 30L
    val periodic = PeriodicWorkRequest.Builder(WidgetJob::class.java, minutes, TimeUnit.MINUTES)
        .setInitialDelay(minutes, TimeUnit.MINUTES).build()
    manager.enqueueUniquePeriodicWork("meteo.periodic", ExistingPeriodicWorkPolicy.UPDATE, periodic)
    val once = OneTimeWorkRequest.Builder(WidgetJob::class.java)
        .setInputData(JobData.Builder().putBoolean("manual", manual).build()).build()
    manager.enqueueUniqueWork("meteo.now", ExistingWorkPolicy.APPEND_OR_REPLACE, once)
}

open class WidgetSource : AppWidgetProvider() {
    override fun onUpdate(c: Context, manager: AppWidgetManager, ids: IntArray) = schedule(c)
    override fun onDisabled(c: Context) = schedule(c)
    override fun onAppWidgetOptionsChanged(c: Context, manager: AppWidgetManager, id: Int, options: Bundle) = schedule(c)
    override fun onDeleted(c: Context, ids: IntArray) {
        val prefs = c.prefs()
        val editor = prefs.edit()
        for (id in ids) prefs.all.keys.filter { it.startsWith("$id.") }.forEach { editor.remove(it) }
        editor.apply()
    }

    override fun onRestored(c: Context, oldIds: IntArray, newIds: IntArray) {
        val prefs = c.prefs()
        val editor = prefs.edit()
        for ((key, value) in restoredWidgetChanges(prefs.all, oldIds, newIds)) {
            when (value) {
                null -> editor.remove(key)
                is Boolean -> editor.putBoolean(key, value)
                is Int -> editor.putInt(key, value)
                is String -> editor.putString(key, value)
            }
        }
        editor.apply()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val manager = AppWidgetManager.getInstance(c)
            for (id in newIds) manager.updateAppWidgetOptions(id, Bundle().apply {
                putBoolean(AppWidgetManager.OPTION_APPWIDGET_RESTORE_COMPLETED, true)
            })
        }
        // AppWidgetProvider dispatches onUpdate immediately after onRestored.
    }

    override fun onReceive(c: Context, intent: Intent) {
        if (intent.action != REFRESH) {
            super.onReceive(c, intent)
            return
        }
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        if (id !in c.installed()) return
        val english = c.prefs().getBoolean("$id.en", false)
        val message = if (c.online()) {
            if (english) "Checking DHMZ radar…" else "Provjeravam radar DHMZ-a…"
        } else {
            if (english) "Offline · saved image" else "Bez veze · spremljena slika"
        }
        Toast.makeText(c, message, Toast.LENGTH_SHORT).show()
        schedule(c, manual = true)
    }
}

class SmallProvider : WidgetSource()
class ClockProvider : WidgetSource()
class ForecastClockProvider : WidgetSource()
class DetailsProvider : WidgetSource()
class OverviewProvider : WidgetSource()
class RadarProvider : WidgetSource()

private fun Context.online(): Boolean {
    val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    return cm.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
}

internal data class RadarFrame(val bitmap: Bitmap, val modified: Long, val fetched: Long)
private data class Download(val body: ByteArray, val modified: Long)

private fun download(feed: Feed): Download {
    val conn = URL(feed.url).openConnection() as HttpURLConnection
    try {
        conn.connectTimeout = 6500
        conn.readTimeout = 8000
        conn.useCaches = false
        conn.setRequestProperty("User-Agent", "RasoWeather/0.8.0 (Android widget; github.com/mojribolov/MeteoRadar)")
        require(conn.responseCode == 200)
        val max = if (feed == Feed.RADAR) 2_000_000 else 512_000
        val bytes = ByteArrayOutputStream()
        conn.inputStream.use { input ->
            val chunk = ByteArray(8192)
            while (true) {
                val n = input.read(chunk)
                if (n < 0) break
                require(bytes.size() + n <= max)
                bytes.write(chunk, 0, n)
            }
        }
        return Download(bytes.toByteArray(), conn.lastModified)
    } finally {
        conn.disconnect()
    }
}

// Keep the entire DHMZ frame (legend, timestamp and attribution). Downsample
// for the launcher binder limit. Do not equate HTTP Last-Modified with capture.
private fun thumbnail(bytes: ByteArray): Bitmap {
    // A partial response may still yield a bitmap. Require the final PNG chunk.
    require(bytes.size >= 12 && String(bytes, bytes.size - 8, 4, Charsets.US_ASCII) == "IEND")
    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
    require(opts.outMimeType == "image/png" && opts.outWidth in 300..2400 && opts.outHeight in 300..2400)
    opts.inJustDecodeBounds = false
    while (maxOf(opts.outWidth, opts.outHeight) / opts.inSampleSize.coerceAtLeast(1) > 480) {
        opts.inSampleSize = 2 * opts.inSampleSize.coerceAtLeast(1)
    }
    opts.inPreferredConfig = Bitmap.Config.RGB_565
    return requireNotNull(BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts))
}

private fun readRadar(file: AtomicFile) = runCatching {
    DataInputStream(file.openRead()).use { input ->
        val modified = input.readLong()
        val fetched = input.readLong()
        RadarFrame(thumbnail(input.readBytes()), modified, fetched)
    }
}.getOrNull()

private fun saveRadar(file: AtomicFile, item: Download, now: Long): RadarFrame {
    val frame = RadarFrame(thumbnail(item.body), item.modified, now)
    val stream = file.startWrite()
    try {
        val out = DataOutputStream(stream)
        out.writeLong(item.modified)
        out.writeLong(now)
        out.write(item.body)
        out.flush()
        file.finishWrite(stream)
    } catch (e: Exception) {
        file.failWrite(stream)
        throw e
    }
    return frame
}

// Store only the compact model summaries. One snapshot serves all widget IDs,
// including a widget switched to another station during the refresh interval.
private fun Data.weekSummary(): String {
    val days = JSONObject()
    for ((key, range) in forecast) {
        days.put(key, JSONArray().put(range.low).put(range.high).put(range.symbol?.code ?: 0))
    }
    return JSONObject().put("published", published).put("days", days).toString()
}

private fun readWeek(saved: String?, now: Long): Data? = runCatching {
    val item = JSONObject(saved ?: return null)
    val published = item.getLong("published")
    require(published in 1L..now + 5 * MINUTE)
    val days = item.getJSONObject("days")
    require(days.length() in 1..2048)
    val forecast = mutableMapOf<String, Temperatures>()
    for (key in days.keys()) {
        val values = days.getJSONArray(key)
        val low = values.getDouble(0)
        val high = values.getDouble(1)
        val code = values.getInt(2)
        require(low in -95.0..65.0 && high in low..65.0 && code in 0..42)
        forecast[key] = Temperatures(low, high, if (code == 0) null else WeatherSymbol(code, false))
    }
    Data(published = published, forecast = forecast)
}.getOrNull()

class WidgetJob(c: Context, params: WorkerParameters) : Worker(c, params) {
    // Periodic and user-initiated work share a lock and cache across all widget IDs.
    // No network constraint: offline runs must still mark old readings as stale.
    override fun doWork(): Result = synchronized(WidgetJob::class.java) {
        val c = applicationContext
        val widgets = c.installed()
        val kinds = widgets.values
        val feeds = mutableListOf<Feed>()
        if (kinds.any { it.weather }) feeds += Feed.CURRENT
        if (kinds.any { it.days || it == Kind.SMALL }) feeds += Feed.TODAY
        if (kinds.any { it.days }) feeds += listOf(Feed.TOMORROW, Feed.OUTLOOK)
        if (Kind.OVERVIEW in kinds) feeds += Feed.CAP
        val radarFile = AtomicFile(File(c.noBackupFilesDir, "widget-radar.dat"))
        if (kinds.any { it.radar }) feeds += Feed.RADAR

        val now = System.currentTimeMillis()
        val cache = c.cache()
        val connected = c.online()
        val manual = inputData.getBoolean("manual", false)
        val records = mutableMapOf<Feed, Data>()
        val failed = mutableSetOf<Feed>()
        // A four-day copy can also need the local model if the outlook is stale.
        val daily = widgets.filterValues { it.days }
        var model = if (daily.isEmpty()) null else readWeek(cache.getString("WEEK.summary", null), now)
        var frame = if (Feed.RADAR in feeds) readRadar(radarFile) else null
        for (feed in feeds.filterNot { it == Feed.RADAR }) {
            val saved = cache.getString(feed.name, null) ?: continue
            runCatching { parseFeed(feed, saved) }.getOrNull()?.let { records[feed] = it }
        }
        fun display(targets: Map<Int, Kind> = widgets) {
            val renderer = WidgetRenderer(c, records, frame, connected, failed, model)
            targets.forEach { (id, kind) ->
                try {
                    renderer.render(id, kind)
                } catch (e: Exception) {
                    Log.e("Rašo Weather", "Widget $kind", e)
                }
            }
        }
        // Configure, resize and offline changes must not wait on a remote server.
        display()
        if (!connected) return@synchronized Result.success()
        var attempted = false
        for (feed in feeds) {
            if (isStopped) return@synchronized Result.failure()
            val ttl = if (manual && feed == Feed.RADAR) 1L else feed.ttl
            val last = cache.getLong("$feed.fetched", 0L)
            val dayChanged = format("ddMMyy").format(java.util.Date(now)) != format("ddMMyy").format(java.util.Date(last))
            val loaded = if (feed == Feed.RADAR) frame != null else records.containsKey(feed)
            if (!loaded || now - last !in 0L until ttl * MINUTE || dayChanged) {
                attempted = true
                try {
                    val item = download(feed)
                    val editor = cache.edit()
                    if (feed == Feed.RADAR) {
                        require(item.modified <= now + 5 * MINUTE)
                        require(item.modified <= 0L || item.modified >= (frame?.modified ?: 0L))
                        frame = saveRadar(radarFile, item, now)
                    } else {
                        val xml = String(item.body, Charsets.UTF_8)
                        val fresh = parseFeed(feed, xml)
                        require(fresh.published >= (records[feed]?.published ?: 0L))
                        records[feed] = fresh
                        editor.putString(feed.name, xml)
                    }
                    editor.putLong("$feed.fetched", now).apply()
                } catch (e: Exception) {
                    Log.w("Rašo Weather", "$feed: ${e.javaClass.simpleName}")
                    failed += feed
                }
            }
        }
        if (attempted) display()
        // Publish the ordinary observations and radar before the larger optional
        // transfer. A failure never removes valid days or blocks other widgets.
        val lastAttempt = cache.getLong("WEEK.attempted", 0L)
        if (daily.isNotEmpty() && !isStopped && now - lastAttempt !in 0L until 180 * MINUTE) {
            cache.edit().putLong("WEEK.attempted", now).apply()
            try {
                val stations = c.regions().keys + records[Feed.CURRENT]?.stations.orEmpty().keys +
                    daily.keys.mapNotNull { c.prefs().getString("$it.station", null) }
                val next = downloadWeek(stations)
                require(next.forecast.isNotEmpty() && next.published >= (model?.published ?: 0L))
                cache.edit().putString("WEEK.summary", next.weekSummary())
                    .putLong("WEEK.fetched", System.currentTimeMillis()).putBoolean("WEEK.failed", false).apply()
                model = next
            } catch (e: Exception) {
                cache.edit().putBoolean("WEEK.failed", true).apply()
                Log.w("Rašo Weather", "Week: ${e.javaClass.simpleName}")
            }
            if (!isStopped) display(daily)
        }
        Result.success()
    }
}
