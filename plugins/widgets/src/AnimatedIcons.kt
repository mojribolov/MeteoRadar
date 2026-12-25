package hr.rasodigital.rasoweather.widgets

import hr.rasodigital.rasoweather.R

// Direct resource references also work with resource shrinking and without
// a Context. Missing conditions and unknown icons remain static.
internal fun iconFrames(base: Int): IntArray = when (base) {
    R.drawable.mr_cloud -> intArrayOf(base, R.drawable.mr_cloud_f1, R.drawable.mr_cloud_f2, R.drawable.mr_cloud_f3)
    R.drawable.mr_cloud_light -> intArrayOf(base, R.drawable.mr_cloud_light_f1, R.drawable.mr_cloud_light_f2, R.drawable.mr_cloud_light_f3)
    R.drawable.mr_downpour -> intArrayOf(base, R.drawable.mr_downpour_f1, R.drawable.mr_downpour_f2, R.drawable.mr_downpour_f3)
    R.drawable.mr_drizzle -> intArrayOf(base, R.drawable.mr_drizzle_f1, R.drawable.mr_drizzle_f2, R.drawable.mr_drizzle_f3)
    R.drawable.mr_mist -> intArrayOf(base, R.drawable.mr_mist_f1, R.drawable.mr_mist_f2, R.drawable.mr_mist_f3)
    R.drawable.mr_mist_clear -> intArrayOf(base, R.drawable.mr_mist_clear_f1, R.drawable.mr_mist_clear_f2, R.drawable.mr_mist_clear_f3)
    R.drawable.mr_mist_clear_night -> intArrayOf(base, R.drawable.mr_mist_clear_night_f1, R.drawable.mr_mist_clear_night_f2, R.drawable.mr_mist_clear_night_f3)
    R.drawable.mr_mist_rain -> intArrayOf(base, R.drawable.mr_mist_rain_f1, R.drawable.mr_mist_rain_f2, R.drawable.mr_mist_rain_f3)
    R.drawable.mr_mist_snow -> intArrayOf(base, R.drawable.mr_mist_snow_f1, R.drawable.mr_mist_snow_f2, R.drawable.mr_mist_snow_f3)
    R.drawable.mr_moon -> intArrayOf(base, R.drawable.mr_moon_f1, R.drawable.mr_moon_f2, R.drawable.mr_moon_f3)
    R.drawable.mr_mostly_clear -> intArrayOf(base, R.drawable.mr_mostly_clear_f1, R.drawable.mr_mostly_clear_f2, R.drawable.mr_mostly_clear_f3)
    R.drawable.mr_mostly_clear_night -> intArrayOf(base, R.drawable.mr_mostly_clear_night_f1, R.drawable.mr_mostly_clear_night_f2, R.drawable.mr_mostly_clear_night_f3)
    R.drawable.mr_mostly_cloudy -> intArrayOf(base, R.drawable.mr_mostly_cloudy_f1, R.drawable.mr_mostly_cloudy_f2, R.drawable.mr_mostly_cloudy_f3)
    R.drawable.mr_mostly_cloudy_night -> intArrayOf(base, R.drawable.mr_mostly_cloudy_night_f1, R.drawable.mr_mostly_cloudy_night_f2, R.drawable.mr_mostly_cloudy_night_f3)
    R.drawable.mr_partly -> intArrayOf(base, R.drawable.mr_partly_f1, R.drawable.mr_partly_f2, R.drawable.mr_partly_f3)
    R.drawable.mr_partly_night -> intArrayOf(base, R.drawable.mr_partly_night_f1, R.drawable.mr_partly_night_f2, R.drawable.mr_partly_night_f3)
    R.drawable.mr_rain -> intArrayOf(base, R.drawable.mr_rain_f1, R.drawable.mr_rain_f2, R.drawable.mr_rain_f3)
    R.drawable.mr_showers -> intArrayOf(base, R.drawable.mr_showers_f1, R.drawable.mr_showers_f2, R.drawable.mr_showers_f3)
    R.drawable.mr_showers_night -> intArrayOf(base, R.drawable.mr_showers_night_f1, R.drawable.mr_showers_night_f2, R.drawable.mr_showers_night_f3)
    R.drawable.mr_sleet -> intArrayOf(base, R.drawable.mr_sleet_f1, R.drawable.mr_sleet_f2, R.drawable.mr_sleet_f3)
    R.drawable.mr_snow -> intArrayOf(base, R.drawable.mr_snow_f1, R.drawable.mr_snow_f2, R.drawable.mr_snow_f3)
    R.drawable.mr_snow_showers -> intArrayOf(base, R.drawable.mr_snow_showers_f1, R.drawable.mr_snow_showers_f2, R.drawable.mr_snow_showers_f3)
    R.drawable.mr_snow_showers_night -> intArrayOf(base, R.drawable.mr_snow_showers_night_f1, R.drawable.mr_snow_showers_night_f2, R.drawable.mr_snow_showers_night_f3)
    R.drawable.mr_snow_storm -> intArrayOf(base, R.drawable.mr_snow_storm_f1, R.drawable.mr_snow_storm_f2, R.drawable.mr_snow_storm_f3)
    R.drawable.mr_storm -> intArrayOf(base, R.drawable.mr_storm_f1, R.drawable.mr_storm_f2, R.drawable.mr_storm_f3)
    R.drawable.mr_sun -> intArrayOf(base, R.drawable.mr_sun_f1, R.drawable.mr_sun_f2, R.drawable.mr_sun_f3)
    R.drawable.mr_thunder -> intArrayOf(base, R.drawable.mr_thunder_f1, R.drawable.mr_thunder_f2, R.drawable.mr_thunder_f3)
    R.drawable.mr_wind -> intArrayOf(base, R.drawable.mr_wind_f1, R.drawable.mr_wind_f2, R.drawable.mr_wind_f3)
    else -> intArrayOf(base, base, base, base)
}
