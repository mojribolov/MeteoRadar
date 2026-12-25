package hr.rasodigital.rasoweather.widgets

internal const val DEFAULT_DAYS = 7
internal fun widgetDays(value: Int) = if (value == 4) 4 else DEFAULT_DAYS

// Android can assign different IDs after a backup restore. Read one immutable
// snapshot for the whole batch so a swap of IDs doesn't overwrite either user.
internal fun restoredWidgetChanges(
    saved: Map<String, *>, oldIds: IntArray, newIds: IntArray
): Map<String, Any?> {
    val mapping = oldIds.zip(newIds).toMap()
    val changes = mutableMapOf<String, Any?>()
    val moved = mutableMapOf<String, Any>()
    for ((key, value) in saved) {
        val old = key.substringBefore('.').toIntOrNull() ?: continue
        val new = mapping[old] ?: continue
        if (value !is Boolean && value !is String && value !is Int) continue
        changes[key] = null
        moved["$new.${key.substringAfter('.')}"] = value
    }
    return changes + moved
}
