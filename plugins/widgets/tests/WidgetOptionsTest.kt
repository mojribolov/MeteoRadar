package hr.rasodigital.rasoweather.widgets

// No Android runtime required. Two copies of the same provider must not share
// selections, even if Android remaps both widget IDs in one restore operation.
fun main() {
    check(widgetDays(DEFAULT_DAYS) == 7)
    check(widgetDays(4) == 4 && widgetDays(7) == 7)
    check(listOf(-1, 0, 3, 5, 6, 8).all { widgetDays(it) == 7 })

    val saved = mapOf<String, Any>(
        "1.station" to "Zagreb-Maksimir", "1.days" to 4, "1.animated" to true,
        "2.station" to "Split-Marjan", "2.days" to 7, "2.animated" to false,
        "2.theme" to 2, "2.transparent" to 55, "2.units" to 2, "2.en" to true,
        "12.station" to "Pula-aerodrom", "widgetLocationAsked" to true
    )
    val swapped = restoredWidgetChanges(saved, intArrayOf(1, 2), intArrayOf(2, 1))
    check(swapped["1.days"] == 7 && swapped["1.animated"] == false)
    check(swapped["2.days"] == 4 && swapped["2.animated"] == true)
    check(swapped["2.station"] == "Zagreb-Maksimir" && swapped["1.station"] == "Split-Marjan")
    check(swapped["1.theme"] == 2 && swapped["1.transparent"] == 55)
    check(swapped["1.units"] == 2 && swapped["1.en"] == true)
    check("12.station" !in swapped && "widgetLocationAsked" !in swapped)
    check(swapped.containsKey("2.en") && swapped["2.en"] == null)
    val moved = restoredWidgetChanges(saved, intArrayOf(1), intArrayOf(10))
    check(moved["10.days"] == 4 && moved["10.animated"] == true)
    check(moved.containsKey("1.days") && moved["1.days"] == null)
    check("2.station" !in moved && "12.station" !in moved)
    check(restoredWidgetChanges(saved, intArrayOf(), intArrayOf()).isEmpty())
    println("Widget options OK")
}
