package hr.rasodigital.meteoradar.widgets

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Spinner
import android.widget.TextView
import java.text.Collator
import java.util.Locale

// The launcher can start configuration before the app or its JS runtime has ever run.
class WidgetSetup : Activity() {
    private val dp get() = resources.displayMetrics.density
    private fun px(value: Int) = (value * dp).toInt()
    private fun panel(color: String) = GradientDrawable().apply {
        setColor(Color.parseColor(color))
        cornerRadius = px(15).toFloat()
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        setResult(RESULT_CANCELED)
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        val provider = AppWidgetManager.getInstance(this).getAppWidgetInfo(id)?.provider
        if (provider == null || provider.packageName != packageName || Kind.entries.none { it.provider.name == provider.className }) {
            finish()
            return
        }
        val preferences = prefs()
        val en = preferences.getBoolean("$id.en", Locale.getDefault().language == "en")
        fun t(hr: String, english: String) = if (en) english else hr
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(px(22), px(34), px(22), px(32))
        }
        val scroll = ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#17141E"))
            addView(content)
            setOnApplyWindowInsetsListener { view, insets ->
                @Suppress("DEPRECATION")
                view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
                insets
            }
        }
        fun attach(view: View, height: Int = 0, margin: Int = 8) {
            content.addView(view, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, if (height == 0) ViewGroup.LayoutParams.WRAP_CONTENT else px(height)
            ).apply { topMargin = px(margin) })
        }
        fun text(value: String, size: Float = 14f) = TextView(this).apply {
            text = value
            textSize = size
            setTextColor(Color.parseColor(if (size > 18f) "#FFCF66" else "#DCD3F2"))
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            attach(this, margin = 19)
        }
        fun picker(values: List<String>, index: Int) = Spinner(this, Spinner.MODE_DIALOG).apply {
            adapter = ArrayAdapter(this@WidgetSetup, android.R.layout.simple_spinner_item, values)
                .apply { setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item) }
            setSelection(index.coerceAtLeast(0))
            background = panel("#2B2638")
            setPadding(px(9), 0, px(9), 0)
            attach(this, 52)
        }
        text("MeteoRadar", 28f)
        text(t("DHMZ postaja", "DHMZ station"))
        val selected = preferences.getString("$id.station", DEFAULT_STATION) ?: DEFAULT_STATION
        val live = cache().getString(Feed.CURRENT.name, null)?.let {
            runCatching { parseFeed(Feed.CURRENT, it).stations.keys }.getOrNull()
        }.orEmpty()
        val stations = (regions().keys + live + selected).sortedWith(Collator.getInstance(Locale.forLanguageTag("hr")))
        val station = picker(stations, stations.indexOf(selected))
        if (provider.className == RadarProvider::class.java.name) {
            text(t("Radar prikazuje cijelu Hrvatsku. Naziv postaje otvara lokalna mjerenja.",
                   "The radar covers Croatia. Tap the station name for local observations."))
        }
        text(t("Tema", "Theme"))
        val theme = picker(listOf(t("Automatska", "System"), t("Svijetla", "Light"), t("Tamna", "Dark")),
            preferences.getInt("$id.theme", 0))
        text(t("Jezik widgeta", "Widget language"))
        val language = picker(listOf("Hrvatski", "English"), if (en) 1 else 0)
        if (provider.className != RadarProvider::class.java.name) text(t("Jedinice", "Units"))
        val units = picker(listOf("°C · km/h", "°C · m/s", "°F · mph"), preferences.getInt("$id.units", 0))
        if (provider.className == RadarProvider::class.java.name) units.visibility = View.GONE
        val label = text("")
        val transparency = SeekBar(this).apply {
            max = 100
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(view: SeekBar, value: Int, user: Boolean) {
                    label.text = t("Prozirnost pozadine", "Background transparency") + " · $value%"
                }
                override fun onStartTrackingTouch(view: SeekBar) {}
                override fun onStopTrackingTouch(view: SeekBar) {}
            })
            label.text = t("Prozirnost pozadine", "Background transparency") + " · 0%"
            progress = preferences.getInt("$id.transparent", 6)
            attach(this, 42)
        }
        val save = Button(this).apply {
            text = t("Spremi widget", "Save widget")
            isAllCaps = false
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#201923"))
            background = panel("#FFCF66")
            setOnClickListener {
                preferences.edit()
                    .putString("$id.station", stations[station.selectedItemPosition])
                    .putInt("$id.theme", theme.selectedItemPosition)
                    .putBoolean("$id.en", language.selectedItemPosition == 1)
                    .putInt("$id.units", units.selectedItemPosition)
                    .putInt("$id.transparent", transparency.progress)
                    .apply()
                schedule(this@WidgetSetup)
                setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
                finish()
            }
        }
        attach(save, 52, 16)
        text("Izvor: DHMZ   ·   meteo.hr")
        setContentView(scroll)
    }
}
