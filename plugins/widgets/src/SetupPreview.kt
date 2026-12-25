package hr.rasodigital.rasoweather.widgets

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.TextView
import hr.rasodigital.rasoweather.R
import kotlin.math.roundToInt

// Only inflated in the configuration activity. No sample values reach the live renderer.
internal class SetupPreview(context: Context, private val kind: Kind) : FrameLayout(context) {
    private fun px(dp: Int) = (dp * resources.displayMetrics.density).roundToInt()
    private var currentLayout = 0

    init {
        isSaveFromParentEnabled = false
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        val inset = px(9)
        setPadding(inset, inset, inset, inset)
    }

    private fun layoutFor(four: Boolean) = when (kind) {
        Kind.SMALL -> R.layout.mr_small_preview
        Kind.CLOCK -> R.layout.mr_clock_preview
        Kind.DETAILS -> if (four) R.layout.mr_details_4_preview else R.layout.mr_details_preview
        Kind.FORECAST_CLOCK -> if (four) R.layout.mr_forecastclock_4_preview else R.layout.mr_forecastclock_preview
        Kind.OVERVIEW -> if (four) R.layout.mr_overview_4_preview else R.layout.mr_overview_preview
        Kind.RADAR -> R.layout.mr_radar_preview
    }

    private fun tint(view: View, palette: WidgetPalette) {
        when (view) {
            is TextView -> view.setTextColor(when (view.id) {
                R.id.mr_wind, R.id.mr_radar_stamp -> palette.muted
                R.id.mr_temp -> palette.accent
                R.id.mr_brand, R.id.mr_day0, R.id.mr_range0 -> palette.sky
                R.id.mr_clock -> if (kind == Kind.CLOCK) palette.accent else palette.main
                R.id.mr_date -> if (kind == Kind.CLOCK) palette.muted else palette.sky
                R.id.mr_alerts -> palette.warning
                else -> palette.main
            })
            is ImageView -> when (view.id) {
                R.id.mr_bg -> view.setImageResource(palette.background)
                R.id.mr_setup -> view.setImageResource(palette.settings)
                R.id.mr_refresh -> view.setImageResource(palette.refresh)
            }
            is ViewGroup -> for (i in 0 until view.childCount) tint(view.getChildAt(i), palette)
        }
    }

    fun display(four: Boolean, theme: Int, transparency: Int) {
        val layout = layoutFor(four)
        if (currentLayout != layout) {
            val width = if (kind == Kind.SMALL) px(148) else ViewGroup.LayoutParams.MATCH_PARENT
            val height = when (kind) {
                Kind.CLOCK -> 66
                Kind.SMALL, Kind.DETAILS -> 148
                Kind.FORECAST_CLOCK, Kind.RADAR -> 222
                Kind.OVERVIEW -> 286
            }
            val content = LayoutInflater.from(context).inflate(layout, this, false)
            removeAllViews()
            addView(content, LayoutParams(width, px(height), Gravity.CENTER))
            currentLayout = layout
        }
        val palette = WidgetPalette(context, theme)
        val wallpaper = if (palette.dark) intArrayOf(Color.rgb(25, 30, 55), Color.rgb(64, 82, 119))
            else intArrayOf(Color.rgb(189, 217, 240), Color.rgb(252, 227, 191))
        background = GradientDrawable(GradientDrawable.Orientation.BL_TR, wallpaper).apply {
            cornerRadius = px(26).toFloat()
        }
        tint(getChildAt(0), palette)
        setTransparency(transparency)
    }

    fun setTransparency(percent: Int) {
        findViewById<ImageView>(R.id.mr_bg)?.imageAlpha = backgroundAlpha(percent)
    }
}
