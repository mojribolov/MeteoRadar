package hr.rasodigital.rasoweather.widgets

import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import hr.rasodigital.rasoweather.R

// Apply the same Android theme to the launcher and the configuration preview.
internal class WidgetPalette(context: Context, theme: Int) {
    val dark = when (theme) {
        1 -> false
        2 -> true
        else -> context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    }
    private fun color(night: String, day: String) = Color.parseColor(if (dark) night else day)
    val main = color("#F7FBFF", "#0A1C32")
    val muted = color("#C6DFF1", "#3A536D")
    val sky = color("#80DFFF", "#145778")
    val accent = color("#FFD058", "#185180")
    val warning = color("#FFD3A1", "#903800")
    val background = if (dark) R.drawable.mr_dark else R.drawable.mr_light
    val settings = if (dark) R.drawable.mr_settings else R.drawable.mr_settings_ink
    val refresh = if (dark) R.drawable.mr_refresh else R.drawable.mr_refresh_ink
}

internal fun backgroundAlpha(percent: Int) = 255 * (100 - percent.coerceIn(0, 100)) / 100
