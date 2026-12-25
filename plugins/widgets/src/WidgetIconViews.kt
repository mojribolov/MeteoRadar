package hr.rasodigital.rasoweather.widgets

import android.content.Context
import android.os.PowerManager
import android.provider.Settings
import android.widget.RemoteViews
import hr.rasodigital.rasoweather.R

// Pick a separate layout when motion is disabled. A hidden ViewFlipper would
// otherwise keep its handler attached even behind a static image.
internal fun Kind.layoutFor(days: Int, moving: Boolean): Int {
    if (days == 4) return when (this) {
        Kind.FORECAST_CLOCK -> if (moving) R.layout.mr_forecastclock_4_motion else R.layout.mr_forecastclock_4
        Kind.DETAILS -> if (moving) R.layout.mr_details_4_motion else R.layout.mr_details_4
        Kind.OVERVIEW -> if (moving) R.layout.mr_overview_4_motion else R.layout.mr_overview_4
        else -> layout
    }
    if (!moving) return layout
    return when (this) {
        Kind.SMALL -> R.layout.mr_small_motion
        Kind.CLOCK -> R.layout.mr_clock_motion
        Kind.FORECAST_CLOCK -> R.layout.mr_forecastclock_motion
        Kind.DETAILS -> R.layout.mr_details_motion
        Kind.OVERVIEW -> R.layout.mr_overview_motion
        Kind.RADAR -> layout
    }
}

internal fun Context.canAnimateWidget(): Boolean = runCatching {
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    power.isPowerSaveMode.not() &&
        Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f
}.getOrDefault(false)

// The static layout and the first frame have the same ID. If an OEM launcher
// suppresses flipping it still shows the correct condition from the first frame.
internal class IconSlot(private val container: Int, private vararg val frames: Int) {
    fun bind(views: RemoteViews, icon: Int, label: String, moving: Boolean) {
        if (moving) {
            val resources = iconFrames(icon)
            frames.forEachIndexed { index, image -> views.setImageViewResource(image, resources[index]) }
            views.setContentDescription(container, label)
        } else {
            views.setImageViewResource(frames.first(), icon)
            views.setContentDescription(frames.first(), label)
        }
    }
}

internal val currentIcon = IconSlot(R.id.mr_icon_motion, R.id.mr_icon, R.id.mr_icon_f1, R.id.mr_icon_f2, R.id.mr_icon_f3)
internal val forecastIcons = arrayOf(
    IconSlot(R.id.mr_symbol0_motion, R.id.mr_symbol0, R.id.mr_symbol0_f1, R.id.mr_symbol0_f2, R.id.mr_symbol0_f3),
    IconSlot(R.id.mr_symbol1_motion, R.id.mr_symbol1, R.id.mr_symbol1_f1, R.id.mr_symbol1_f2, R.id.mr_symbol1_f3),
    IconSlot(R.id.mr_symbol2_motion, R.id.mr_symbol2, R.id.mr_symbol2_f1, R.id.mr_symbol2_f2, R.id.mr_symbol2_f3),
    IconSlot(R.id.mr_symbol3_motion, R.id.mr_symbol3, R.id.mr_symbol3_f1, R.id.mr_symbol3_f2, R.id.mr_symbol3_f3),
    IconSlot(R.id.mr_symbol4_motion, R.id.mr_symbol4, R.id.mr_symbol4_f1, R.id.mr_symbol4_f2, R.id.mr_symbol4_f3),
    IconSlot(R.id.mr_symbol5_motion, R.id.mr_symbol5, R.id.mr_symbol5_f1, R.id.mr_symbol5_f2, R.id.mr_symbol5_f3),
    IconSlot(R.id.mr_symbol6_motion, R.id.mr_symbol6, R.id.mr_symbol6_f1, R.id.mr_symbol6_f2, R.id.mr_symbol6_f3)
)
