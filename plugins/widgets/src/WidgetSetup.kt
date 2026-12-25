package hr.rasodigital.rasoweather.widgets

import android.Manifest.permission.ACCESS_COARSE_LOCATION
import android.Manifest.permission.ACCESS_FINE_LOCATION
import android.app.Activity
import android.app.AlertDialog
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Switch
import java.text.Collator
import java.util.Locale
import kotlin.math.roundToInt

// The launcher can start configuration before the app or its JS runtime has ever run.
class WidgetSetup : Activity() {
    private val dp get() = resources.displayMetrics.density
    private fun px(value: Int) = (value * dp).roundToInt()
    private fun panel(color: String) = GradientDrawable().apply {
        setColor(Color.parseColor(color))
        cornerRadius = px(15).toFloat()
    }
    private var english = false
    private fun t(hr: String, en: String) = if (english) en else hr
    private val lookup by lazy { SetupLocation(this) }
    private lateinit var directory: WidgetStations
    private lateinit var stations: List<String>
    private lateinit var station: Button
    private lateinit var status: TextView
    private lateinit var locate: Button
    private lateinit var save: Button
    private lateinit var theme: Button
    private lateinit var language: Button
    private lateinit var units: Button
    private lateinit var forecastLength: Button
    private lateinit var animated: Switch
    private lateinit var transparency: SeekBar
    private var selected: String? = null
    private var pendingLookup = false
    private var waitingPermission = false
    private var resumed = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        setResult(RESULT_CANCELED)
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        val provider = AppWidgetManager.getInstance(this).getAppWidgetInfo(id)?.provider
        if (provider == null || provider.packageName != packageName || Kind.entries.none { it.provider.name == provider.className }) {
            finish()
            return
        }
        val kind = Kind.entries.first { it.provider.name == provider.className }
        val clock = kind == Kind.FORECAST_CLOCK
        val radar = kind == Kind.RADAR
        val preferences = prefs()
        english = preferences.getBoolean("$id.en", false)
        selected = state?.getString("station") ?: preferences.getString("$id.station", null)
        pendingLookup = state?.getBoolean("pending") ?: (selected == null)
        waitingPermission = state?.getBoolean("permission") ?: false
        val readings = cache().getString(Feed.CURRENT.name, null)?.let {
            runCatching { parseFeed(Feed.CURRENT, it).stations }.getOrNull()
        }.orEmpty()
        directory = WidgetStations(readings)
        stations = (regions().keys + readings.keys + directory.names + listOfNotNull(selected))
            .sortedWith(Collator.getInstance(Locale.forLanguageTag("hr")))

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0A1C32"))
            setOnApplyWindowInsetsListener { view, insets ->
                @Suppress("DEPRECATION")
                view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
                insets
            }
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(px(20), px(18), px(20), px(18))
        }
        root.addView(ScrollView(this).apply { addView(content) },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        fun attach(view: View, margin: Int = 6) {
            content.addView(view, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = px(margin) })
        }
        fun label(value: String, margin: Int = 15) = TextView(this).apply {
            text = value
            textSize = 14f
            setTextColor(Color.parseColor("#C6DFF1"))
            attach(this, margin)
        }
        fun button(title: String) = Button(this).apply {
            text = title
            textSize = 16f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            isAllCaps = false
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            minHeight = px(48)
            background = panel("#122F4C")
            setPadding(px(16), px(10), px(16), px(10))
        }
        fun picker(title: String, values: List<String>, index: Int, onChoice: (String) -> Unit = {}): Button {
            label(title)
            return button(values.getOrNull(index) ?: t("Odaberi postaju", "Select station")).apply {
                tag = index
                gravity = Gravity.CENTER_VERTICAL or Gravity.START
                setCompoundDrawablesWithIntrinsicBounds(0, 0, android.R.drawable.arrow_down_float, 0)
                compoundDrawablePadding = px(6)
                setOnClickListener {
                    AlertDialog.Builder(this@WidgetSetup).setTitle(title)
                        .setSingleChoiceItems(values.toTypedArray(), tag as Int) { dialog, position ->
                            tag = position
                            text = values[position]
                            onChoice(values[position])
                            dialog.dismiss()
                        }.setNegativeButton(android.R.string.cancel, null).show()
                }
                attach(this)
            }
        }

        label("Rašo Weather", 0).apply {
            textSize = 24f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(Color.WHITE)
            val icon = applicationInfo.loadIcon(packageManager)
            icon.setBounds(0, 0, px(38), px(38))
            setCompoundDrawables(icon, null, null, null)
            compoundDrawablePadding = px(10)
        }
        station = picker(t("DHMZ postaja", "DHMZ station"), stations, stations.indexOf(selected)) { name ->
            // Manual selection always wins, even if a fix arrives late.
            lookup.cancel()
            pendingLookup = false
            selected = name
            showStatus(t("Ručni odabir", "Manual selection"))
        }
        status = label("", 8).apply {
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            setTextColor(Color.parseColor("#80DFFF"))
        }
        locate = button(t("Odaberi po lokaciji", "Use my location")).apply {
            background = panel("#185180")
            setOnClickListener {
                pendingLookup = true
                findStation(explicit = true)
            }
            attach(this, 10)
        }
        if (radar) label(t("Radar prikazuje cijelu Hrvatsku. Dodir naziva postaje otvara lokalna mjerenja.",
            "The radar covers Croatia. Tap the station name for local observations."))
        val preview = SetupPreview(this, kind)
        fun refreshPreview() {
            if (!::theme.isInitialized || !::transparency.isInitialized) return
            preview.display(kind.days && forecastLength.tag == 0, theme.tag as Int, transparency.progress)
        }
        if (kind.days) {
            val stored = preferences.getInt("$id.days", DEFAULT_DAYS)
            val days = widgetDays(state?.getInt("days", stored) ?: stored)
            forecastLength = picker(t("Trajanje prognoze", "Forecast length"),
                listOf(t("4 dana", "4 days"), t("7 dana", "7 days")), if (days == 4) 0 else 1) { refreshPreview() }
            label(t("Za oba prikaza dodaj ovaj widget dvaput i odaberi različit broj dana.",
                "For both views, add this widget twice and select a different number of days for each."), 6)
        }
        if (kind.weather) {
            val stored = preferences.getBoolean("$id.animated", true)
            animated = Switch(this).apply {
                text = t("Animirane ikone", "Animated icons")
                textSize = 16f
                setTextColor(Color.WHITE)
                minHeight = px(48)
                setPadding(px(16), px(8), px(16), px(8))
                background = panel("#122F4C")
                thumbTintList = ColorStateList(
                    arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                    intArrayOf(Color.parseColor("#FFD058"), Color.parseColor("#C6DFF1"))
                )
                isChecked = state?.getBoolean("animated", stored) ?: stored
                attach(this, 15)
            }
        }
        theme = picker(t("Tema", "Theme"), listOf(t("Automatska", "System"), t("Svijetla", "Light"), t("Tamna", "Dark")),
            state?.getInt("theme") ?: preferences.getInt("$id.theme", if (clock) 2 else 0)) { refreshPreview() }
        label(t("Primjer izgleda · ogledni podaci", "Layout preview · sample data"))
        attach(preview)
        val alpha = label("")
        transparency = SeekBar(this).apply {
            max = 100
            progressTintList = ColorStateList.valueOf(Color.parseColor("#80DFFF"))
            thumbTintList = progressTintList
            minimumHeight = px(44)
            fun describe(value: Int) {
                alpha.text = t("Prozirnost pozadine", "Background transparency") + " · $value%"
                contentDescription = alpha.text
                preview.setTransparency(value)
            }
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(view: SeekBar, value: Int, user: Boolean) = describe(value)
                override fun onStartTrackingTouch(view: SeekBar) {}
                override fun onStopTrackingTouch(view: SeekBar) {}
            })
            progress = state?.getInt("alpha") ?: preferences.getInt("$id.transparent", if (clock) 55 else 6)
            describe(progress)
            attach(this)
        }
        refreshPreview()
        if (clock) label(t("Za potpuno prozirnu pozadinu postavi 100 %.",
            "Set 100% for a fully transparent background."), 0)
        language = picker(t("Jezik widgeta", "Widget language"), listOf("Hrvatski", "English"),
            state?.getInt("language") ?: if (english) 1 else 0)
        if (!radar) {
            units = picker(t("Jedinice", "Units"), listOf("°C · km/h", "°C · m/s", "°F · mph"),
                state?.getInt("units") ?: preferences.getInt("$id.units", 0))
        }
        if (kind.days) {
            label(t("Temperature su prikazane od najniže do najviše. Zvjezdica označava raspon dostupnih termina modela za mjesto. Ostali dani prikazuju regionalnu prognozu.",
                "Temperatures are shown as low / high. An asterisk marks the range of available local model times. Other days show the regional forecast."))
        }
        label(t("Izvor: DHMZ", "Source: DHMZ") + "   ·   meteo.hr")
        save = button(t("Spremi widget", "Save widget")).apply {
            setTextColor(Color.parseColor("#0A1C32"))
            background = panel("#FFD058")
            minHeight = px(52)
            setOnClickListener {
                val name = selected ?: return@setOnClickListener
                preferences.edit()
                    .putString("$id.station", name)
                    .putInt("$id.theme", theme.tag as Int)
                    .putBoolean("$id.en", language.tag == 1)
                    .putInt("$id.units", if (radar) 0 else units.tag as Int)
                    .putInt("$id.transparent", transparency.progress)
                    .also { editor ->
                        if (kind.days) editor.putInt("$id.days", if (forecastLength.tag == 0) 4 else DEFAULT_DAYS)
                        if (kind.weather) editor.putBoolean("$id.animated", animated.isChecked)
                    }.apply()
                schedule(this@WidgetSetup)
                setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
                finish()
            }
        }
        root.addView(save, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            .apply { setMargins(px(20), px(8), px(20), px(14)) })
        setContentView(root)
        showStatus(if (selected == null) manualHint() else t("Odabir vrijedi samo za ovaj widget.",
            "This choice only applies to this widget."))
    }

    private fun manualHint() = t("Postaju možeš odabrati i ručno.", "You can also select a station manually.")
    private fun showStatus(message: String) {
        status.text = message
        locate.isEnabled = !pendingLookup
        locate.alpha = if (locate.isEnabled) 1f else .55f
        save.isEnabled = selected != null && !pendingLookup
        save.alpha = if (save.isEnabled) 1f else .45f
    }

    private fun permitted() = checkSelfPermission(ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
        checkSelfPermission(ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

    private fun denied() {
        pendingLookup = false
        showStatus(t("Lokacija nije dopuštena. Dopuštenje možeš uključiti u postavkama aplikacije.",
            "Location permission is off. You can enable it in app settings.") + " " + manualHint())
    }

    private fun findStation(explicit: Boolean = false) {
        if (!resumed || !pendingLookup || waitingPermission) return
        showStatus(t("Tražim najbližu postaju. Sprema se samo naziv postaje.",
            "Finding the nearest station. Only the station name is saved."))
        if (!permitted()) {
            val asked = prefs().getBoolean("widgetLocationAsked", false) ||
                shouldShowRequestPermissionRationale(ACCESS_COARSE_LOCATION)
            if (asked && !explicit) return denied()
            prefs().edit().putBoolean("widgetLocationAsked", true).apply()
            waitingPermission = true
            requestPermissions(arrayOf(ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION), 10)
            return
        }
        lookup.start { fix ->
            pendingLookup = false
            val match = fix?.let { directory.nearest(it.latitude, it.longitude) }
            when {
                fix == null -> showStatus(t("Lokacija nije dostupna. Uključi lokaciju i pokušaj ponovno.",
                    "Location unavailable. Enable location and try again.") + " " + manualHint())
                match == null -> showStatus(t("Nema postaje DHMZ-a unutar 100 km.",
                    "No DHMZ station within 100 km.") + " " + manualHint())
                else -> {
                    selected = match.name
                    station.text = match.name
                    station.tag = stations.indexOf(match.name)
                    val km = if (match.km < 1) "< 1" else "≈ " + match.km.roundToInt()
                    showStatus(t("Najbliža postaja", "Nearest station") + " · $km km. " +
                        t("Sprema se samo naziv postaje.", "Only the station name is saved."))
                }
            }
        }
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (code != 10 || !waitingPermission) return
        waitingPermission = false
        if (permitted()) findStation() else denied()
    }

    override fun onResume() {
        super.onResume()
        resumed = true
        if (pendingLookup) findStation()
    }

    override fun onPause() {
        resumed = false
        if (pendingLookup) lookup.cancel()
        super.onPause()
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        if (!::save.isInitialized) return
        out.putString("station", selected)
        out.putBoolean("pending", pendingLookup)
        out.putBoolean("permission", waitingPermission)
        out.putInt("theme", theme.tag as Int)
        out.putInt("language", language.tag as Int)
        if (::units.isInitialized) out.putInt("units", units.tag as Int)
        if (::forecastLength.isInitialized) out.putInt("days", if (forecastLength.tag == 0) 4 else DEFAULT_DAYS)
        if (::animated.isInitialized) out.putBoolean("animated", animated.isChecked)
        out.putInt("alpha", transparency.progress)
    }
}
