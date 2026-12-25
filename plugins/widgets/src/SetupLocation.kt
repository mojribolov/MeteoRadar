package hr.rasodigital.rasoweather.widgets

import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock

// Single foreground lookup, scoped to WidgetSetup.onResume / onPause.
// LocationManager works without a Google Play Services dependency.
internal class SetupLocation(context: Context) {
    private val manager = context.getSystemService(LocationManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private var listener: LocationListener? = null

    fun cancel() {
        handler.removeCallbacksAndMessages(null)
        listener?.let { runCatching { manager?.removeUpdates(it) } }
        listener = null
    }

    private fun usable(fix: Location): Boolean {
        val age = SystemClock.elapsedRealtimeNanos() - fix.elapsedRealtimeNanos
        return age in 0L..120_000_000_000L && fix.hasAccuracy() && fix.accuracy in 0f..10_000f &&
            fix.latitude in -90.0..90.0 && fix.longitude in -180.0..180.0
    }

    // WidgetSetup checks foreground permission immediately before calling.
    // Providers and permissions may still change while the activity is open.
    @SuppressLint("MissingPermission")
    fun start(complete: (Location?) -> Unit) {
        cancel()
        val service = manager ?: return complete(null)
        val providers = buildList {
            add(LocationManager.NETWORK_PROVIDER)
            add(LocationManager.GPS_PROVIDER)
            if (Build.VERSION.SDK_INT >= 31) add(LocationManager.FUSED_PROVIDER)
        }.filter { runCatching { service.isProviderEnabled(it) }.getOrDefault(false) }
        val recent = providers.mapNotNull { provider ->
            runCatching { service.getLastKnownLocation(provider) }.getOrNull()?.takeIf(::usable)
        }.minByOrNull { it.accuracy }
        if (recent != null) return complete(recent)

        val request = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                if (listener !== this || !usable(location)) return
                cancel()
                complete(location)
            }
            @Deprecated("Needed on Android 7–10")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
            override fun onProviderEnabled(provider: String) {}
            override fun onProviderDisabled(provider: String) {}
        }
        listener = request
        var waiting = false
        for (provider in providers) {
            runCatching {
                service.requestLocationUpdates(provider, 1000L, 0f, request, Looper.getMainLooper())
                waiting = true
            }
        }
        if (waiting) {
            handler.postDelayed({
                cancel()
                complete(null)
            }, 12_000L)
        } else {
            cancel()
            complete(null)
        }
    }
}
