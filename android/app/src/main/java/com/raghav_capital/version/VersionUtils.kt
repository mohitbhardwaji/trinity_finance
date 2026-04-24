package com.raghav_capital.version

object VersionUtils {

  /** Same semantics as compareVersions in the app config: negative if v1 is older than v2, positive if newer, 0 if equal. */
  fun compareVersions(v1: String, v2: String): Int {
    val a = v1.split(".").map { it.toIntOrNull() ?: 0 }
    val b = v2.split(".").map { it.toIntOrNull() ?: 0 }
    val maxLen = maxOf(a.size, b.size)

    for (i in 0 until maxLen) {
      val diff = (a.getOrNull(i) ?: 0) - (b.getOrNull(i) ?: 0)
      if (diff != 0) return diff
    }
    return 0
  }

  fun isVersionLower(current: String, target: String): Boolean =
    compareVersions(current, target) < 0

  fun evaluate(clientVersion: String, config: VersionConfig): VersionDecision {
    val isBelowMin = compareVersions(clientVersion, config.minSupportedVersion) < 0
    val isBypassAllowed = config.maintenance.allowBypassVersions.contains(clientVersion)
    val maintenanceActive = config.maintenance.isEnabled && !isBypassAllowed

    if (maintenanceActive) {
      return VersionDecision.MaintenanceBlock(config.maintenance)
    }

    if (isBelowMin) {
      return VersionDecision.ForceUpdate(config.updateUrl)
    }

    if (isVersionLower(clientVersion, config.latestVersion)) {
      return VersionDecision.OptionalUpdate(config.updateUrl)
    }

    return VersionDecision.Allow
  }
}
